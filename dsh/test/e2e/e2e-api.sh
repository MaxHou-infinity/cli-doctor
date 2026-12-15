#!/usr/bin/env bash
# cli-doctor DSH plugin: real end-to-end verification against a scratch profile.
#
#   bash dsh/test/e2e/e2e-api.sh [--fresh] [--no-check] [--port N]
#
# Updated for CONTRACT v2 (2026-11-06) and v2.9/v2.10 (2026-12-06):
#   * a plugin-added run never answers 409: overlapping POSTs attach the same
#     run and both settle with the same `checkedAt` (one child spawn);
#   * `GET /snapshot[?full=1]`, `GET /status`, `GET /history`, `POST /check/cancel`;
#   * `?mode=fast|full` selects the checker arguments and is echoed as `mode`;
#   * `force=0` serves a fresh cached snapshot (`cache:'hit'`), default reruns;
#   * state survives a Host restart through `<dataDir>/state.json`, a corrupt
#     file is ignored, and a failed write never changes a response;
#   * M1 (v2.9): every summary/lastCheck carries `degraded`/`degradedCount`; a
#     degraded run never overwrites a healthy snapshot (`/snapshot.degradedRun`,
#     history still records it); `/status.running` exposes `phase`/`stage` from
#     the checker's own stderr markers;
#   * M2 (v2.10): `pypiIndex`/`pipTimeoutMs` reach the child argv/env, and the
#     vendored checker fails fast (<= 90 s) on an unreachable pip index while
#     recording the `skipped` reason;
#   * N1/N6 (v2.13/v2.18, 2026-12-06 second batch): `/health.capabilities`
#     advertises `tool`/`prompt`; the host-surfaces harness loads the real Host
#     module, calls `cli_doctor_report.execute` (read-only, never spawns),
#     checks the `cli-doctor.summary` prompt section and the exported Config
#     schema, and proves the plugin still loads without schemastery;
#   * the v1 fence / 405 / 404 / boot-manifest assertions are all kept.
#
# Two servers are booted so the matrix stays fast and deterministic:
#   A. "contract server" — CLI_DOCTOR_CHECK_PATH points at a stub checker that
#      logs argv/env/spawn count and sleeps a configurable delay. All HTTP
#      contract checks (attach, cache, cancel, persistence, corruption) run here.
#   B. "real server" — no seam; one REAL full diagnosis (~70 s) plus a restart
#      proving the real snapshot is persisted.
#
# Everything runs inside this repository: DSH_HOME defaults to ./.dsh-test and
# the user's real ~/.dsh is refused by lib.sh. The test writes its state under
# $DSH_HOME/storages/cli-doctor and removes it before the matrix starts.
#
# Evidence for every request is kept in $LOGDIR (headers, body, status, stderr).

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib.sh"

FRESH=0
RUN_CHECK=1
while [ $# -gt 0 ]; do
  case "$1" in
    --fresh) FRESH=1 ;;
    --no-check) RUN_CHECK=0 ;;
    --port) shift; PORT="$1"; BASE_URL="http://127.0.0.1:$PORT" ;;
    *) printf 'unknown flag: %s\n' "$1" >&2; exit 2 ;;
  esac
  shift
done

SERVER_PID=""
SERVER_LOG=""

cleanup() {
  stop_server
  cleanup_pids
}
trap cleanup EXIT INT TERM

hdr "cli-doctor e2e v2  $(date -Iseconds)"
say "repo       : $REPO_ROOT"
say "package    : $PKG_DIR"
say "DSH_HOME   : $DSH_HOME"
say "profile    : $PROFILE"
say "port       : $PORT"
say "logdir     : $LOGDIR"

stop_server() {
  if [ -n "$SERVER_PID" ]; then
    say "stopping web server pid=$SERVER_PID"
    kill "$SERVER_PID" 2>/dev/null || true
    local i=0
    while kill -0 "$SERVER_PID" 2>/dev/null && [ "$i" -lt 40 ]; do sleep 0.5; i=$((i + 1)); done
    kill -9 "$SERVER_PID" 2>/dev/null || true
    SERVER_PID=""
  fi
}

start_server() { # label [env assignments...]
  local label="$1"; shift
  local log="$LOGDIR/server-$label.log"
  SERVER_LOG="$log"
  say "running: env $* $DSH_BIN --profile $PROFILE --port $PORT --no-open  (log: server-$label.log)"
  env "$@" "$DSH_BIN" --profile "$PROFILE" --port "$PORT" --no-open >"$log" 2>&1 &
  SERVER_PID=$!
  say "server pid=$SERVER_PID label=$label"
  if ! wait_for_url "$BASE_URL/" 240; then
    bad "web server ($label) never answered on $BASE_URL within 240s"
    say "--- server-$label.log (tail) ---"
    tail -40 "$log"
    return 1
  fi
  ok "web server ($label) answered on $BASE_URL"
  say "  server banner: $(grep -m1 -o 'dsh web: [^ ]*' "$log" || echo '(no banner line)')"
  exchange_browser_session "$log" || say "  auth: continuing without a browser session (pre-auth runtime?)"
  return 0
}

# ---------------------------------------------------------------- preflight
hdr "0. preflight"
export npm_config_store_dir="${npm_config_store_dir:-$REPO_ROOT/.pnpm-store}"
if command -v "$DSH_BIN" >/dev/null 2>&1; then
  ok "dsh CLI found: $(command -v "$DSH_BIN")"
else
  bad "dsh CLI not on PATH"
  summary "e2e-api" || true
  exit 1
fi
DSH_VERSION="$("$DSH_BIN" --version 2>&1 | tail -1)"
say "dsh version: $DSH_VERSION"
PKG_VERSION="$(node -e 'process.stdout.write(String(require(process.argv[1]).version))' "$PKG_DIR/package.json" 2>/dev/null)"
say "plugin version: ${PKG_VERSION:-<unknown>}"

MISSING=0
for f in package.json src/host/index.js src/client/store.js lib/client.js bin/check.js \
  scripts/build-client.mjs scripts/sync-shared.mjs cordis.patch.yml; do
  if [ -e "$PKG_DIR/$f" ]; then
    ok "package artifact present: dsh/$f"
  else
    skip "package artifact missing (author work not finished?): dsh/$f"
    MISSING=1
  fi
done
if [ "$MISSING" -ne 0 ]; then
  say "preflight incomplete: cannot run the end-to-end matrix yet."
  summary "e2e-api" || true
  exit 3
fi

# N6 (v2.18): @deepseek-ai/schemastery is a normal dependency (not a peer), and
# a local `link:` install needs `npm install` in dsh/ before the Config schema
# can be projected. The no-schemastery path is covered by the host harness.
assert_file "host agent-surface harness present" "$E2E_DIR/host-surfaces.mjs"
assert_file "@deepseek-ai/schemastery is installed in dsh/node_modules" "$PKG_DIR/node_modules/@deepseek-ai/schemastery/package.json"
DEP_DECL="$(node -e '
  const p = require(process.argv[1]);
  const declared = p.dependencies && p.dependencies["@deepseek-ai/schemastery"];
  process.stdout.write(declared === undefined ? "<missing>" : String(declared));
' "$PKG_DIR/package.json")"
say "dsh/package.json dependency @deepseek-ai/schemastery: $DEP_DECL"
assert_eq "package.json declares @deepseek-ai/schemastery as a normal dependency" "~3.19.0" "$DEP_DECL"
PEER_DECL="$(node -e '
  const p = require(process.argv[1]);
  process.stdout.write(Object.keys(p.peerDependencies || {}).filter((name) => name.startsWith("@deepseek-ai/dsh")).join(","));
' "$PKG_DIR/package.json")"
assert_eq "no @deepseek-ai/dsh peer dependencies are declared" "" "$PEER_DECL"
SCHEMA_VERSION="$(node -e 'process.stdout.write(String(require(process.argv[1]).version))' "$PKG_DIR/node_modules/@deepseek-ai/schemastery/package.json")"
say "installed @deepseek-ai/schemastery version: $SCHEMA_VERSION"

# ------------------------------------------------------------- profile setup
hdr "1. scratch profile + plugin add"
if [ "$FRESH" -eq 1 ]; then
  TARGET="$DSH_HOME/profiles/$PROFILE"
  case "$TARGET" in
    "$DSH_HOME"/profiles/*) rm -rf "$TARGET"; say "removed $TARGET (--fresh)" ;;
    *) bad "--fresh refused: unsafe path $TARGET" ;;
  esac
fi

# A brand-new profile created by `dsh plugin add` only carries @deepseek-ai/dsh-base,
# so `dsh --profile <name> web` starts a process that never binds a port (verified:
# 30s alive, no listener, empty log). The profile must be initialized from the
# shipped `web` template so that `@deepseek-ai/dsh-web-app` is in its bundle list.
if [ ! -d "$DSH_HOME/profiles/$PROFILE" ] || ! grep -q '"@deepseek-ai/dsh-web-app"' "$DSH_HOME/profiles/$PROFILE/package.json" 2>/dev/null; then
  TARGET="$DSH_HOME/profiles/$PROFILE"
  case "$TARGET" in
    "$DSH_HOME"/profiles/*) rm -rf "$TARGET" ;;
    *) bad "profile init refused: unsafe path $TARGET" ;;
  esac
  say "initializing profile '$PROFILE' from the shipped web template"
  "$DSH_BIN" --profile "$PROFILE" --from-default-profile web --dump-config \
    >"$LOGDIR/profile-init.yml" 2>&1
  INIT_RC=$?
  say "profile init exit=$INIT_RC"
  assert_eq "profile init exit code" "0" "$INIT_RC"
  assert_contains "profile carries the web app bundle" '"@deepseek-ai/dsh-web-app"' \
    "$DSH_HOME/profiles/$PROFILE/package.json"
else
  ok "profile '$PROFILE' already carries @deepseek-ai/dsh-web-app"
fi

say "running: $DSH_BIN plugin --profile $PROFILE add $PKG_DIR"
"$DSH_BIN" plugin --profile "$PROFILE" add "$PKG_DIR" >"$LOGDIR/plugin-add.log" 2>&1
ADD_RC=$?
say "plugin add exit=$ADD_RC"
tail -25 "$LOGDIR/plugin-add.log" | tee -a "$LOGDIR/run.log" >/dev/null
say "--- plugin-add.log (tail) ---"
tail -25 "$LOGDIR/plugin-add.log"
assert_eq "plugin add exit code" "0" "$ADD_RC"

if grep -qF "dsh-cli-doctor" "$DSH_HOME/profiles/$PROFILE/package.json" 2>/dev/null; then
  ok "profile package.json lists dsh-cli-doctor"
else
  bad "profile package.json does not list dsh-cli-doctor"
fi

hdr "2. dump-config"
"$DSH_BIN" --profile "$PROFILE" --dump-config >"$LOGDIR/dump-config.yml" 2>"$LOGDIR/dump-config.err"
DUMP_RC=$?
say "dump-config exit=$DUMP_RC"
head -40 "$LOGDIR/dump-config.yml"
say "--- cli-doctor rows ---"
grep -n -A2 -B2 "cli-doctor" "$LOGDIR/dump-config.yml" || say "(no cli-doctor row found)"
assert_eq "dump-config exit code" "0" "$DUMP_RC"
assert_contains "dump-config has id: cli-doctor" "id: cli-doctor" "$LOGDIR/dump-config.yml"
assert_contains "dump-config has name: dsh-cli-doctor" "name: dsh-cli-doctor" "$LOGDIR/dump-config.yml"
for key in autoCheck staleAfterHours keepHistory checkTimeoutMs; do
  if grep -qE "^[[:space:]]*$key:" "$LOGDIR/dump-config.yml"; then
    ok "dump-config carries v2 config key: $key"
  else
    skip "dump-config has no v2 config key: $key (cordis.patch.yml default block not updated?)"
  fi
done

# ------------------------------------- host agent surfaces + Config schema
hdr "2b. host agent surfaces: cli_doctor_report, prompt summary, Config schema (N1/N6)"
HOST_SURFACES="$E2E_DIR/host-surfaces.mjs"
node "$HOST_SURFACES" >"$LOGDIR/host-surfaces.log" 2>&1
HS_RC=$?
say "host-surfaces exit=$HS_RC"
tail -8 "$LOGDIR/host-surfaces.log"
assert_eq "host surfaces harness exit code" "0" "$HS_RC"
for needle in \
  "PASS: apply registers exactly one agent tool" \
  "PASS: tool name" \
  "PASS: tool parameters forbid unknown keys" \
  "PASS: execute never spawns a diagnosis" \
  "PASS: prompt section name" \
  "PASS: prompt is empty before the first diagnosis" \
  "PASS: prompt line stays within 400 characters" \
  "PASS: capabilities.tool is true while registered" \
  "PASS: capabilities.prompt is true while registered" \
  "PASS: capabilities.tool is false when absent" \
  "PASS: capabilities.prompt is false when absent" \
  "PASS: the module still loads without schemastery" \
  "PASS: no Config is exported without schemastery"; do
  assert_contains "host surfaces: $needle" "$needle" "$LOGDIR/host-surfaces.log"
done
assert_not_contains "host surfaces harness reports no failure" "FAIL:" "$LOGDIR/host-surfaces.log"

# The live agent Inspect provider (Config.listConfigs) is not reachable from a
# child-process e2e run; its CLI projection, `--dump-config-schema`, carries the
# same per-entry JSON Schema. The cli-doctor entry must show the six-key Config
# schema with the resolveConfig defaults (CONTRACT §v2.18).
"$DSH_BIN" --profile "$PROFILE" --dump-config-schema >"$LOGDIR/dump-config-schema.json" 2>"$LOGDIR/dump-config-schema.err"
SCHEMA_RC=$?
say "dump-config-schema exit=$SCHEMA_RC (platform carrier warnings may keep it non-zero)"
say "dump-config-schema stderr tail: $(tail -3 "$LOGDIR/dump-config-schema.err" | tr '\n' ' ')"
assert_valid_json "dump-config-schema emits a JSON document" "$LOGDIR/dump-config-schema.json"
node -e '
  const fs = require("node:fs");
  const schema = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  const defs = schema.$defs && typeof schema.$defs === "object" ? schema.$defs : {};
  // The loader names each projected Config schema definition after a counter
  // (e.g. $defs.config109), so find it by shape instead of by name: the six
  // declared keys with the resolveConfig defaults.
  let entrySchema = null;
  const looksLikeCliDoctor = (candidate) => {
    const props = candidate && candidate.properties;
    return Boolean(props && props.autoCheck && props.staleAfterHours && props.keepHistory
      && props.checkTimeoutMs && props.pypiIndex && props.pipTimeoutMs);
  };
  for (const definition of Object.values(defs)) {
    if (!definition || typeof definition !== "object") continue;
    const branches = [
      definition,
      ...(Array.isArray(definition.anyOf) ? definition.anyOf : []),
      ...(Array.isArray(definition.allOf) ? definition.allOf : []),
    ];
    for (const branch of branches) {
      if (looksLikeCliDoctor(branch)) { entrySchema = branch; break; }
    }
    if (entrySchema) break;
  }
  if (!entrySchema) {
    // Fallback: walk the whole document for a config schema with those keys.
    const walk = (node) => {
      if (entrySchema || node === null || typeof node !== "object") return;
      if (looksLikeCliDoctor(node)) { entrySchema = node; return; }
      for (const value of Object.values(node)) walk(value);
    };
    walk(schema);
  }
  const verdict = { found: entrySchema !== null, keys: "", autoCheckDefault: null, staleAfterHoursDefault: null, pipTimeoutMsDefault: null };
  if (entrySchema) {
    const props = entrySchema.properties;
    verdict.keys = Object.keys(props).sort().join(",");
    verdict.autoCheckDefault = props.autoCheck && props.autoCheck.default !== undefined ? props.autoCheck.default : null;
    verdict.staleAfterHoursDefault = props.staleAfterHours ? props.staleAfterHours.default : null;
    verdict.pipTimeoutMsDefault = props.pipTimeoutMs ? props.pipTimeoutMs.default : null;
  }
  fs.writeFileSync(process.argv[2], JSON.stringify(verdict, null, 2));
' "$LOGDIR/dump-config-schema.json" "$LOGDIR/host-config-schema.json"
assert_json "the loader projects a cli-doctor Config schema" "$LOGDIR/host-config-schema.json" "found" "true"
assert_json "the schema declares exactly the implemented keys" "$LOGDIR/host-config-schema.json" "keys" "autoCheck,checkTimeoutMs,keepHistory,pipTimeoutMs,pypiIndex,staleAfterHours"
assert_json "the schema default autoCheck" "$LOGDIR/host-config-schema.json" "autoCheckDefault" "true"
assert_json "the schema default staleAfterHours" "$LOGDIR/host-config-schema.json" "staleAfterHoursDefault" "12"
assert_json "the schema default pipTimeoutMs" "$LOGDIR/host-config-schema.json" "pipTimeoutMsDefault" "90000"

# ------------------------------------------------------- contract fixtures
hdr "3. contract fixtures (stub checker + canned report)"
# The seam is read when the plugin is applied: CLI_DOCTOR_CHECK_PATH names a
# Node script the Host spawns exactly like the real one. The stub records every
# spawn (argv + env hygiene) and sleeps for the delay in E2E_DELAY_FILE so the
# attach/cancel/status paths are deterministic instead of 70 s apiece.
CONTRACT_STUB="$LOGDIR/contract-check.cjs"
FAKE_REPORT="$LOGDIR/fake-report.json"
SPAWN_LOG="$LOGDIR/contract-spawns.jsonl"
DELAY_FILE="$LOGDIR/delay-ms"
: >"$SPAWN_LOG"
printf '1200' >"$DELAY_FILE"

cat >"$FAKE_REPORT" <<'JSON'
{
  "generated_at": "2026-11-06T00:00:00.000Z",
  "scope": "本机 CLI 工具与依赖包版本现状（只读检查）",
  "elapsed_ms": 1234,
  "skipped": [],
  "managers": {
    "homebrew": {
      "tools": [
        { "name": "stub-tool-a", "current": "1.0.0", "latest": "2.0.0", "outdated": true, "upgrade_cmd": "brew upgrade stub-tool-a", "impact": { "checked": true, "dependents": [], "indirect": [], "conflicts": [], "uncertain": [] } },
        { "name": "stub-tool-b", "current": "1.0.0", "latest": null, "outdated": null }
      ],
      "deps": [
        { "name": "stub-dep-a", "current": "1.0.0", "latest": "1.1.0", "outdated": null, "impact": { "checked": true, "dependents": [], "indirect": [], "conflicts": [{ "name": "stub-tool-a", "requirement": "<1.1" }], "uncertain": [] } },
        { "name": "stub-dep-b", "current": "2.0.0", "latest": "2.1.0", "outdated": null, "impact": { "checked": true, "dependents": [], "indirect": [], "conflicts": [], "uncertain": [{ "name": "stub-tool-a" }] } }
      ]
    },
    "npm_global": {
      "tools": [
        { "name": "stub-npm-tool", "current": "1.0.0", "latest": "1.1.0", "outdated": true }
      ],
      "deps": []
    },
    "python_pip": {
      "tools": [
        { "name": "stub-pip-tool", "current": "2.0.0", "latest": "2.1.0", "outdated": true }
      ],
      "deps": []
    },
    "rust_bun_uv": {
      "tools": [
        { "name": "stub-uv", "current": "0.4.0", "latest": "0.5.0", "outdated": true }
      ],
      "deps": []
    },
    "self_updating": {
      "tools": [
        { "name": "stub-self", "current": "1.0.0", "latest": "2.0.0", "outdated": true }
      ],
      "deps": []
    }
  }
}
JSON

HEALTHY_REPORT_BACKUP="$LOGDIR/report-healthy.backup.json"
DEGRADED_REPORT="$LOGDIR/report-degraded.json"
STAGE_FILE="$LOGDIR/stub-stages.txt"
: >"$STAGE_FILE"
cp "$FAKE_REPORT" "$HEALTHY_REPORT_BACKUP"

# M1 degraded fixture: python_pip reports no latest comparison and no dependency
# check while its skipped reason explains the unreachable index. degradeReport()
# therefore yields exactly three entries: latest-unchecked, dependency-unchecked
# and skipped. The other managers keep one healthy tool each so no incidental
# `empty-coverage` entries appear.
cat >"$DEGRADED_REPORT" <<'JSON'
{
  "generated_at": "2026-12-06T00:00:00.000Z",
  "scope": "本机 CLI 工具与依赖包版本现状（只读检查）",
  "elapsed_ms": 19000,
  "skipped": ["Python/pip: 索引不可达（http://127.0.0.1:9/simple），未核对最新版本"],
  "managers": {
    "homebrew": {
      "tools": [
        { "name": "stub-tool-a", "current": "1.0.0", "latest": "2.0.0", "outdated": true, "upgrade_cmd": "brew upgrade stub-tool-a", "impact": { "checked": true, "dependents": [], "indirect": [], "conflicts": [], "uncertain": [] } }
      ],
      "deps": []
    },
    "npm_global": {
      "tools": [
        { "name": "stub-npm-tool", "current": "1.0.0", "latest": "1.1.0", "outdated": true }
      ],
      "deps": []
    },
    "python_pip": {
      "latest_checked": false,
      "dependency_checked": false,
      "mirror_used": "https://pypi.tuna.tsinghua.edu.cn/simple",
      "tools": [],
      "deps": []
    },
    "rust_bun_uv": {
      "tools": [
        { "name": "stub-uv", "current": "0.4.0", "latest": "0.5.0", "outdated": true }
      ],
      "deps": []
    },
    "self_updating": {
      "tools": [
        { "name": "stub-self", "current": "1.0.0", "latest": "2.0.0", "outdated": true }
      ],
      "deps": []
    }
  }
}
JSON

cat >"$CONTRACT_STUB" <<'EOF'
'use strict'
// Contract stub: reads its canned report/delay/stage markers from files so a
// test can swap behaviour without restarting the Host. Emits the same stderr
// marker lines the real checker emits, so /status.phase and /status.stage can
// be asserted deterministically.
const fs = require('node:fs')
const argv = process.argv.slice(2)
const envKeys = [
  'HOMEBREW_NO_AUTO_UPDATE',
  'HOMEBREW_NO_ANALYTICS',
  'PIP_DISABLE_PIP_VERSION_CHECK',
  'NO_COLOR',
  'CLICHR_PIP_TIMEOUT_MS',
]
function readDelay() {
  try {
    const parsed = Number(fs.readFileSync(process.env.E2E_DELAY_FILE, 'utf8').trim())
    if (Number.isFinite(parsed) && parsed >= 0) return parsed
  } catch { /* default delay */ }
  return 1200
}
function readStageLines() {
  try {
    return fs.readFileSync(process.env.E2E_STAGE_FILE, 'utf8')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
  } catch { return [] }
}
const delay = readDelay()
const stageLines = readStageLines()
if (typeof process.env.E2E_SPAWN_LOG === 'string' && process.env.E2E_SPAWN_LOG) {
  fs.appendFileSync(process.env.E2E_SPAWN_LOG, JSON.stringify({
    pid: process.pid,
    argv,
    env: Object.fromEntries(envKeys.map((key) => [key, process.env[key] ?? null])),
    stageLines,
    at: Date.now(),
  }) + '\n')
}
const report = fs.readFileSync(process.env.E2E_FAKE_REPORT, 'utf8')
const STAGE_STEP_MS = 700
let stageIndex = 0
function next() {
  if (stageIndex < stageLines.length) {
    process.stderr.write(stageLines[stageIndex] + '\n')
    stageIndex += 1
    setTimeout(next, STAGE_STEP_MS)
    return
  }
  const remaining = Math.max(0, delay - stageLines.length * STAGE_STEP_MS)
  setTimeout(() => {
    process.stdout.write(report)
    process.exit(0)
  }, remaining)
}
next()
EOF


# One env array for every contract-server boot: the stub seam + its control
# files + auto-check isolation. Kept in one place so new phases cannot drift.
CONTRACT_SERVER_ENV=(
  "CLI_DOCTOR_CHECK_PATH=$CONTRACT_STUB"
  "E2E_SPAWN_LOG=$SPAWN_LOG"
  "E2E_FAKE_REPORT=$FAKE_REPORT"
  "E2E_DELAY_FILE=$DELAY_FILE"
  "E2E_STAGE_FILE=$STAGE_FILE"
  "CLI_DOCTOR_AUTO_CHECK=0"
)

STATE_DIR="$DSH_HOME/storages/cli-doctor"
case "$STATE_DIR" in
  "$DSH_HOME"/storages/*) rm -rf "$STATE_DIR"; say "cleaned previous state dir: $STATE_DIR" ;;
  *) bad "refusing to remove unsafe state path $STATE_DIR"; summary "e2e-api" || true; exit 2 ;;
esac

set_stub_report() { # source-file
  cp "$1" "$FAKE_REPORT"
  say "stub report -> $(basename "$1")"
}

spawn_count() {
  if [ -s "$SPAWN_LOG" ]; then wc -l <"$SPAWN_LOG" | tr -d ' '; else printf '0'; fi
}

spawn_last_field() { # dotted expression evaluated against the last spawn record
  node -e '
    const fs = require("node:fs");
    const file = process.argv[1];
    const expr = process.argv[2];
    const lines = fs.readFileSync(file, "utf8").split("\n").filter(Boolean);
    if (lines.length === 0) { process.stdout.write(""); process.exit(0); }
    const record = JSON.parse(lines[lines.length - 1]);
    const value = expr.split(".").reduce((current, key) => (current == null ? current : current[key]), record);
    if (value === undefined || value === null) process.stdout.write("");
    else if (typeof value === "object") process.stdout.write(JSON.stringify(value));
    else process.stdout.write(String(value));
  ' "$SPAWN_LOG" "$1"
}

wait_busy() { # wanted tries
  local wanted="$1" tries="${2:-60}" i=0 busy=""
  while [ "$i" -lt "$tries" ]; do
    curl -sS --max-time 5 -b "$E2E_COOKIE_JAR" -H 'sec-fetch-site: same-origin' -o "$LOGDIR/status-poll.body" \
      "$BASE_URL/api/cli-doctor/status" 2>/dev/null || true
    busy="$(json_get "$LOGDIR/status-poll.body" "busy" 2>/dev/null)"
    [ "$busy" = "$wanted" ] && return 0
    sleep 0.5
    i=$((i + 1))
  done
  return 1
}

BG_PID=""
bg_post() { # label path -- starts curl in the BACKGROUND and stores its pid in BG_PID
  local label="$1" path="$2"
  curl -sS --max-time 600 -b "$E2E_COOKIE_JAR" -X POST -H 'sec-fetch-site: same-origin' \
    -o "$LOGDIR/$label.body" -w '%{http_code}' >"$LOGDIR/$label.status" 2>"$LOGDIR/$label.err" \
    "$BASE_URL$path" &
  BG_PID=$!
}

checked_at_now() { json_get "$LOGDIR/snapshot.body" "snapshot.checkedAt"; }

# --------------------------------------- upstream checker fast-fail (M2) ---
hdr "3b. upstream checker: unreachable pip index fails fast with a skipped reason"
UPSTREAM_INDEX="http://127.0.0.1:9/simple"
UPSTREAM_JSON="$LOGDIR/upstream-fastfail.json"
UPSTREAM_ERR="$LOGDIR/upstream-fastfail.err"
UPSTREAM_START="$(date +%s)"
node "$PKG_DIR/bin/check.js" --json --no-update --pypi-index "$UPSTREAM_INDEX" \
  >"$UPSTREAM_JSON" 2>"$UPSTREAM_ERR" &
UPSTREAM_PID=$!
UPSTREAM_TIMEOUT=150
while kill -0 "$UPSTREAM_PID" 2>/dev/null; do
  UPSTREAM_NOW="$(date +%s)"
  if [ "$((UPSTREAM_NOW - UPSTREAM_START))" -ge "$UPSTREAM_TIMEOUT" ]; then
    kill -9 "$UPSTREAM_PID" 2>/dev/null || true
    bad "upstream checker did not finish within ${UPSTREAM_TIMEOUT}s"
    break
  fi
  sleep 1
done
wait "$UPSTREAM_PID" 2>/dev/null
UPSTREAM_RC=$?
UPSTREAM_ELAPSED="$(( $(date +%s) - UPSTREAM_START ))"
say "  upstream checker exit=$UPSTREAM_RC elapsed=${UPSTREAM_ELAPSED}s bytes=$(wc -c <"$UPSTREAM_JSON" | tr -d ' ')"
say "  upstream stderr tail: $(tail -c 300 "$UPSTREAM_ERR")"
assert_eq "upstream checker exit code" "0" "$UPSTREAM_RC"
assert_valid_json "upstream checker prints valid JSON" "$UPSTREAM_JSON"
assert_json "unreachable pip index leaves latest_checked=false" "$UPSTREAM_JSON" "managers.python_pip.latest_checked" "false"
assert_contains "upstream skipped reason names the ecosystem" "Python/pip" "$UPSTREAM_JSON"
assert_contains "upstream skipped reason names the unreachable index" "127.0.0.1:9" "$UPSTREAM_JSON"
assert_contains "upstream skipped reason uses the M2 wording" "未核对最新版本" "$UPSTREAM_JSON"
for manager in homebrew npm_global python_pip rust_bun_uv self_updating; do
  assert_contains "upstream report keeps the five manager shapes ($manager)" "\"$manager\"" "$UPSTREAM_JSON"
done
if [ "$UPSTREAM_ELAPSED" -le 90 ]; then
  ok "the unreachable-index path returns within 90 s (${UPSTREAM_ELAPSED}s, CONTRACT v2.10)"
else
  bad "the unreachable-index path took ${UPSTREAM_ELAPSED}s (>90 s, CONTRACT v2.10)"
fi

# ------------------------------------------------------- A. contract server
hdr "4. boot contract server (stub checker, auto-check isolated off)"
start_server contract "${CONTRACT_SERVER_ENV[@]}" || { summary "e2e-api" || true; exit 1; }

hdr "5. GET /health (v2 capabilities + lastCheck)"
CODE="$(req health GET /api/cli-doctor/health -H 'sec-fetch-site: same-origin')"
say "  body: $(cat "$LOGDIR/health.body")"
assert_eq "health status" "200" "$CODE"
assert_valid_json "health body is valid JSON" "$LOGDIR/health.body"
assert_json "health ok" "$LOGDIR/health.body" "ok" "true"
assert_json "health version" "$LOGDIR/health.body" "version" "${PKG_VERSION:-0.2.0}"
assert_json "health busy" "$LOGDIR/health.body" "busy" "false"
assert_json "health advertises snapshot capability" "$LOGDIR/health.body" "capabilities.snapshot" "true"
assert_json "health advertises history capability" "$LOGDIR/health.body" "capabilities.history" "true"
assert_json "health advertises cancel capability" "$LOGDIR/health.body" "capabilities.cancel" "true"
assert_json "health advertises the agent tool capability" "$LOGDIR/health.body" "capabilities.tool" "true"
assert_json "health advertises the prompt-summary capability" "$LOGDIR/health.body" "capabilities.prompt" "true"
assert_json "health lastCheck is null before any run" "$LOGDIR/health.body" "lastCheck" "null"
assert_matches "health content-type is JSON" "content-type: application/json" "$LOGDIR/health.headers"
assert_matches "health cache-control no-store" "cache-control: no-store" "$LOGDIR/health.headers"

CODE="$(req health-head HEAD /api/cli-doctor/health -H 'sec-fetch-site: same-origin')"
assert_eq "HEAD health status" "200" "$CODE"

hdr "6. GET /snapshot with no cache -> 200 snapshot:null (not 404)"
CODE="$(req snapshot-empty GET /api/cli-doctor/snapshot -H 'sec-fetch-site: same-origin')"
say "  body: $(cat "$LOGDIR/snapshot-empty.body")"
assert_eq "empty snapshot status" "200" "$CODE"
assert_json "empty snapshot is null" "$LOGDIR/snapshot-empty.body" "snapshot" "null"
assert_json "empty snapshot reports busy=false" "$LOGDIR/snapshot-empty.body" "busy" "false"
assert_json "empty snapshot exposes cache ttl" "$LOGDIR/snapshot-empty.body" "cache.ttlMs" "43200000"
assert_json "empty snapshot exposes autoCheck=false from the env seam" "$LOGDIR/snapshot-empty.body" "cache.autoCheck" "false"

CODE="$(req snapshot-empty-full GET '/api/cli-doctor/snapshot?full=1' -H 'sec-fetch-site: same-origin')"
assert_eq "empty snapshot?full=1 status" "200" "$CODE"
assert_json "empty snapshot?full=1 is null too" "$LOGDIR/snapshot-empty-full.body" "snapshot" "null"

CODE="$(req snapshot-head HEAD /api/cli-doctor/snapshot -H 'sec-fetch-site: same-origin')"
assert_eq "HEAD snapshot status" "200" "$CODE"

hdr "7. GET /status when idle"
CODE="$(req status-idle GET /api/cli-doctor/status -H 'sec-fetch-site: same-origin')"
say "  body: $(cat "$LOGDIR/status-idle.body")"
assert_eq "idle status status" "200" "$CODE"
assert_json "idle status busy" "$LOGDIR/status-idle.body" "busy" "false"
assert_json "idle status running is null" "$LOGDIR/status-idle.body" "running" "null"
assert_json "idle status lastCheck is null" "$LOGDIR/status-idle.body" "lastCheck" "null"
assert_json "idle status exposes cache ttlMs" "$LOGDIR/status-idle.body" "cache.ttlMs" "43200000"

hdr "8. GET /history when empty"
CODE="$(req history-empty GET /api/cli-doctor/history -H 'sec-fetch-site: same-origin')"
say "  body: $(cat "$LOGDIR/history-empty.body")"
assert_eq "empty history status" "200" "$CODE"
assert_json "empty history ok" "$LOGDIR/history-empty.body" "ok" "true"
assert_json "empty history entries" "$LOGDIR/history-empty.body" "entries" "[]"

# ------------------------------------------------------------- fence matrix
hdr "9. access fence on the v2 routes"
if [ "${E2E_AUTH_GATE:-0}" = "1" ]; then
  # DSH 0.3+ rejects unauthenticated requests before the plugin route. The
  # plugin's own no-marker fence is still asserted with an authenticated
  # session in 9b/9c (and remains covered by the Host unit tests).
  CODE="$(req check-bare POST /api/cli-doctor/check --no-auth)"
  say "  body: $(cat "$LOGDIR/check-bare.body")"
  assert_eq "Host auth gate rejects unauthenticated POST check" "401" "$CODE"
  for route in snapshot status history; do
    CODE="$(req "fence-$route-bare" GET "/api/cli-doctor/$route" --no-auth)"
    assert_eq "Host auth gate rejects unauthenticated GET /$route" "401" "$CODE"
  done
  CODE="$(req cancel-bare POST /api/cli-doctor/check/cancel --no-auth)"
  assert_eq "Host auth gate rejects unauthenticated POST /check/cancel" "401" "$CODE"
  CODE="$(req health-bare GET /api/cli-doctor/health --no-auth)"
  assert_eq "Host auth gate rejects unauthenticated GET health" "401" "$CODE"
else
  CODE="$(req check-bare POST /api/cli-doctor/check --no-auth)"
  say "  body: $(cat "$LOGDIR/check-bare.body")"
  assert_eq "bare POST check status" "403" "$CODE"
  assert_json "bare POST check error" "$LOGDIR/check-bare.body" "error" "forbidden"

  for route in snapshot status history; do
    CODE="$(req "fence-$route-bare" GET "/api/cli-doctor/$route" --no-auth)"
    assert_eq "bare GET /$route status" "403" "$CODE"
    assert_json "bare GET /$route error" "$LOGDIR/fence-$route-bare.body" "error" "forbidden"
  done

  CODE="$(req cancel-bare POST /api/cli-doctor/check/cancel --no-auth)"
  assert_eq "bare POST /check/cancel status" "403" "$CODE"

  CODE="$(req health-bare GET /api/cli-doctor/health --no-auth)"
  assert_eq "bare GET health status" "403" "$CODE"
  assert_json "bare GET health error" "$LOGDIR/health-bare.body" "error" "forbidden"
fi

hdr "9b. access fence: all three accepted browser markers"
CODE="$(req health-marker-secfetch GET /api/cli-doctor/health -H 'sec-fetch-site: same-origin')"
assert_eq "sec-fetch-site: same-origin -> 200" "200" "$CODE"
CODE="$(req health-marker-origin GET /api/cli-doctor/health -H "Origin: $BASE_URL")"
assert_eq "same-origin Origin header -> 200" "200" "$CODE"
CODE="$(req health-marker-cookie GET /api/cli-doctor/health -H 'Cookie: dsh-auth-e2e=1')"
assert_eq "dsh-auth-* cookie -> 200" "200" "$CODE"

hdr "9c. access fence: rejected markers"
CODE="$(req check-badorigin POST /api/cli-doctor/check -H 'Origin: http://evil.example')"
assert_eq "cross-origin POST status" "403" "$CODE"
CODE="$(req snapshot-badorigin GET /api/cli-doctor/snapshot -H 'Origin: http://evil.example')"
assert_eq "cross-origin GET /snapshot status" "403" "$CODE"
CODE="$(req check-badhost POST /api/cli-doctor/check -H 'Host: evil.example')"
assert_eq "foreign Host status" "403" "$CODE"

# --------------------------------------------------------- method/path guard
hdr "10. method and path guards (v1 semantics, all v2 routes)"
CODE="$(req health-delete DELETE /api/cli-doctor/health -H 'sec-fetch-site: same-origin')"
assert_eq "DELETE health status" "405" "$CODE"
assert_json "DELETE health error" "$LOGDIR/health-delete.body" "error" "method"

CODE="$(req snapshot-post POST /api/cli-doctor/snapshot -H 'sec-fetch-site: same-origin')"
assert_eq "POST /snapshot status" "405" "$CODE"
assert_json "POST /snapshot error" "$LOGDIR/snapshot-post.body" "error" "method"
CODE="$(req status-post POST /api/cli-doctor/status -H 'sec-fetch-site: same-origin')"
assert_eq "POST /status status" "405" "$CODE"
CODE="$(req history-post POST /api/cli-doctor/history -H 'sec-fetch-site: same-origin')"
assert_eq "POST /history status" "405" "$CODE"
CODE="$(req cancel-get GET /api/cli-doctor/check/cancel -H 'sec-fetch-site: same-origin')"
assert_eq "GET /check/cancel status" "405" "$CODE"
assert_json "GET /check/cancel error" "$LOGDIR/cancel-get.body" "error" "method"

CODE="$(req unknown-subpath GET /api/cli-doctor/nope -H 'sec-fetch-site: same-origin')"
assert_eq "unknown subpath status" "404" "$CODE"
assert_json "unknown subpath error" "$LOGDIR/unknown-subpath.body" "error" "not-found"

CODE="$(req prefix-root GET /api/cli-doctor -H 'sec-fetch-site: same-origin')"
assert_eq "prefix root (/api/cli-doctor) status" "404" "$CODE"

CODE="$(req check-get GET /api/cli-doctor/check)"
assert_eq "GET on /check is 405 even without a marker" "405" "$CODE"
assert_json "GET on /check error" "$LOGDIR/check-get.body" "error" "method"

# ------------------------------------------------------------- fast/full ---
hdr "11. POST /check?mode=fast (fake checker; spawn argv + env hygiene)"
SPAWNS_BEFORE="$(spawn_count)"
CODE="$(req check-fast POST '/api/cli-doctor/check?mode=fast' -H 'sec-fetch-site: same-origin')"
say "  body head: $(head -c 300 "$LOGDIR/check-fast.body")"
assert_eq "fast check status" "200" "$CODE"
assert_valid_json "fast check body is valid JSON" "$LOGDIR/check-fast.body"
assert_json "fast check ok" "$LOGDIR/check-fast.body" "ok" "true"
assert_json "fast check mode" "$LOGDIR/check-fast.body" "mode" "fast"
assert_json "fast check cache is fresh" "$LOGDIR/check-fast.body" "cache" "fresh"
assert_json "fast check shared is false" "$LOGDIR/check-fast.body" "shared" "false"
assert_contains "fast check has checkedAt" "checkedAt" "$LOGDIR/check-fast.body"
assert_contains "fast check has elapsedMs" "elapsedMs" "$LOGDIR/check-fast.body"
assert_contains "fast check carries the report" "stub-tool-a" "$LOGDIR/check-fast.body"
assert_eq "fast check spawned exactly one child" "$((SPAWNS_BEFORE + 1))" "$(spawn_count)"
CHECKED_AT_1="$(json_get "$LOGDIR/check-fast.body" "checkedAt")"
say "  checkedAt=$CHECKED_AT_1"

say "  spawn argv: $(spawn_last_field 'argv')"
SPAWN_ARGV="$(spawn_last_field 'argv')"
case "$SPAWN_ARGV" in
  *--fast*) ok "fast mode passed --fast to the checker" ;;
  *) bad "fast mode did not pass --fast to the checker: $SPAWN_ARGV" ;;
esac
case "$SPAWN_ARGV" in
  *--json*) ok "checker always receives --json" ;;
  *) bad "checker did not receive --json: $SPAWN_ARGV" ;;
esac
case "$SPAWN_ARGV" in
  *--no-update*) ok "checker receives --no-update" ;;
  *) bad "checker did not receive --no-update: $SPAWN_ARGV" ;;
esac
for key in HOMEBREW_NO_AUTO_UPDATE HOMEBREW_NO_ANALYTICS PIP_DISABLE_PIP_VERSION_CHECK NO_COLOR; do
  value="$(spawn_last_field "env.$key")"
  if [ -n "$value" ]; then ok "spawn env carries $key=$value"; else bad "spawn env is missing $key"; fi
done
# v2.10 default pip timeout is exported even when the plugin config omits it.
assert_eq "spawn env carries the default CLICHR_PIP_TIMEOUT_MS" "90000" "$(spawn_last_field 'env.CLICHR_PIP_TIMEOUT_MS')"
case "$SPAWN_ARGV" in
  *--pypi-index*) bad "default config must not pass --pypi-index: $SPAWN_ARGV" ;;
  *) ok "default config does not pass --pypi-index" ;;
esac
# v2.9: a complete report is not degraded.
assert_json "fast check reports degradedCount 0 for a complete report" "$LOGDIR/check-fast.body" "degradedCount" "0"
assert_json "fast check degraded list is empty for a complete report" "$LOGDIR/check-fast.body" "degraded" "[]"

hdr "12. snapshot after the first run (summary vs full=1)"
CODE="$(req snapshot GET /api/cli-doctor/snapshot -H 'sec-fetch-site: same-origin')"
say "  body: $(head -c 500 "$LOGDIR/snapshot.body")"
assert_eq "snapshot status" "200" "$CODE"
assert_json "snapshot ok" "$LOGDIR/snapshot.body" "ok" "true"
assert_json "snapshot busy" "$LOGDIR/snapshot.body" "busy" "false"
assert_json "snapshot checkedAt" "$LOGDIR/snapshot.body" "snapshot.checkedAt" "$CHECKED_AT_1"
assert_json "snapshot mode" "$LOGDIR/snapshot.body" "snapshot.mode" "fast"
assert_contains "snapshot exposes ageMs" "ageMs" "$LOGDIR/snapshot.body"
assert_contains "snapshot exposes stale flag" "stale" "$LOGDIR/snapshot.body"
assert_contains "snapshot carries a summary" "toolCount" "$LOGDIR/snapshot.body"
if [ -z "$(json_get "$LOGDIR/snapshot.body" "snapshot.report")" ]; then
  ok "default snapshot summary omits the full report"
else
  bad "default /snapshot carries the full report (should require ?full=1)"
fi
assert_json "summary toolCount counts the tool layer" "$LOGDIR/snapshot.body" "snapshot.summary.toolCount" "6"
assert_json "summary depCount counts the dep layer" "$LOGDIR/snapshot.body" "snapshot.summary.depCount" "2"
assert_json "summary conflictCount counts dep conflicts" "$LOGDIR/snapshot.body" "snapshot.summary.conflictCount" "1"
assert_json "summary uncertainCount counts dep uncertain" "$LOGDIR/snapshot.body" "snapshot.summary.uncertainCount" "1"
assert_json "summary mode is echoed" "$LOGDIR/snapshot.body" "snapshot.summary.mode" "fast"
assert_json "summary checkedAt is echoed" "$LOGDIR/snapshot.body" "snapshot.summary.checkedAt" "$CHECKED_AT_1"
# v2.9 degradation fields are present everywhere the summary is exposed.
assert_json "summary carries degradedCount 0" "$LOGDIR/snapshot.body" "snapshot.summary.degradedCount" "0"
assert_json "summary carries an empty degraded list" "$LOGDIR/snapshot.body" "snapshot.summary.degraded" "[]"
assert_json "a complete snapshot has no degradedRun" "$LOGDIR/snapshot.body" "degradedRun" "null"

CODE="$(req snapshot-full GET '/api/cli-doctor/snapshot?full=1' -H 'sec-fetch-site: same-origin')"
assert_eq "snapshot?full=1 status" "200" "$CODE"
assert_contains "snapshot?full=1 carries the complete report" "stub-tool-a" "$LOGDIR/snapshot-full.body"
assert_contains "snapshot?full=1 report has managers" "managers" "$LOGDIR/snapshot-full.body"

hdr "13. /status and /history after the first run"
CODE="$(req status-after GET /api/cli-doctor/status -H 'sec-fetch-site: same-origin')"
say "  body: $(cat "$LOGDIR/status-after.body")"
assert_eq "status after run status" "200" "$CODE"
assert_json "status busy after run" "$LOGDIR/status-after.body" "busy" "false"
assert_json "status lastCheck.checkedAt" "$LOGDIR/status-after.body" "lastCheck.checkedAt" "$CHECKED_AT_1"
assert_json "status lastCheck.mode" "$LOGDIR/status-after.body" "lastCheck.mode" "fast"
assert_contains "status lastCheck exposes ageMs" "ageMs" "$LOGDIR/status-after.body"
assert_json "status lastCheck carries degradedCount" "$LOGDIR/status-after.body" "lastCheck.degradedCount" "0"
assert_json "status lastCheck carries degraded" "$LOGDIR/status-after.body" "lastCheck.degraded" "[]"

CODE="$(req history-one GET /api/cli-doctor/history -H 'sec-fetch-site: same-origin')"
say "  body: $(cat "$LOGDIR/history-one.body")"
assert_eq "history after run status" "200" "$CODE"
assert_json "history has one entry" "$LOGDIR/history-one.body" "entries.0.checkedAt" "$CHECKED_AT_1"
assert_json "history entry records the mode" "$LOGDIR/history-one.body" "entries.0.mode" "fast"
assert_json "history summary carries degradedCount" "$LOGDIR/history-one.body" "entries.0.summary.degradedCount" "0"
assert_json "history summary carries degraded" "$LOGDIR/history-one.body" "entries.0.summary.degraded" "[]"
assert_contains "history entries only carry the summary (no report)" "summary" "$LOGDIR/history-one.body"
assert_not_contains "history entries omit the full report" "stub-tool-a" "$LOGDIR/history-one.body"

CODE="$(req history-limit GET '/api/cli-doctor/history?limit=1' -H 'sec-fetch-site: same-origin')"
assert_eq "history?limit=1 status" "200" "$CODE"
HISTORY_LEN="$(node -e '
  const fs = require("node:fs");
  const body = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  process.stdout.write(String(Array.isArray(body.entries) ? body.entries.length : -1));
' "$LOGDIR/history-limit.body")"
assert_eq "history?limit=1 returns one page entry" "1" "$HISTORY_LEN"
CODE="$(req history-badlimit GET '/api/cli-doctor/history?limit=9999' -H 'sec-fetch-site: same-origin')"
assert_eq "history caps an oversized limit without failing" "200" "$CODE"

hdr "14. cache semantics: force=0 hit, default force=1 reruns"
SPAWNS_BEFORE="$(spawn_count)"
CODE="$(req check-cache-hit POST '/api/cli-doctor/check?mode=fast&force=0' -H 'sec-fetch-site: same-origin')"
assert_eq "force=0 status" "200" "$CODE"
assert_json "force=0 is served from cache" "$LOGDIR/check-cache-hit.body" "cache" "hit"
assert_json "force=0 keeps the original checkedAt" "$LOGDIR/check-cache-hit.body" "checkedAt" "$CHECKED_AT_1"
assert_eq "force=0 did not spawn a child" "$SPAWNS_BEFORE" "$(spawn_count)"

CODE="$(req check-force-default POST '/api/cli-doctor/check?mode=fast' -H 'sec-fetch-site: same-origin')"
assert_eq "default force re-runs" "200" "$CODE"
assert_json "default force is fresh" "$LOGDIR/check-force-default.body" "cache" "fresh"
assert_eq "default force spawned exactly one child" "$((SPAWNS_BEFORE + 1))" "$(spawn_count)"
CHECKED_AT_2="$(json_get "$LOGDIR/check-force-default.body" "checkedAt")"
if [ "$CHECKED_AT_1" != "$CHECKED_AT_2" ]; then ok "a rerun advances checkedAt"; else bad "rerun reused checkedAt=$CHECKED_AT_1"; fi

hdr "15. POST /check?mode=full (stub) — mode is echoed, no --fast"
CODE="$(req check-full-stub POST '/api/cli-doctor/check?mode=full' -H 'sec-fetch-site: same-origin')"
assert_eq "full(stub) status" "200" "$CODE"
assert_json "full(stub) mode" "$LOGDIR/check-full-stub.body" "mode" "full"
SPAWN_ARGV="$(spawn_last_field 'argv')"
case "$SPAWN_ARGV" in
  *--fast*) bad "full mode passed --fast to the checker: $SPAWN_ARGV" ;;
  *) ok "full mode does not pass --fast" ;;
esac

# ------------------------------------------------------- concurrency/attach
hdr "16. concurrent POSTs attach one run: both 200, same checkedAt, one spawn"
printf '3000' >"$DELAY_FILE"
SPAWNS_BEFORE="$(spawn_count)"
bg_post attach-a '/api/cli-doctor/check?mode=fast'
PID_A="$BG_PID"
sleep 0.8
bg_post attach-b '/api/cli-doctor/check?mode=fast'
PID_B="$BG_PID"
wait "$PID_A" 2>/dev/null; wait "$PID_B" 2>/dev/null
CODE_A="$(cat "$LOGDIR/attach-a.status")"
CODE_B="$(cat "$LOGDIR/attach-b.status")"
say "  concurrent statuses: a=$CODE_A b=$CODE_B"
assert_eq "concurrent request A is 200" "200" "$CODE_A"
assert_eq "concurrent request B is 200" "200" "$CODE_B"
assert_eq "concurrent requests spawned exactly one child" "$((SPAWNS_BEFORE + 1))" "$(spawn_count)"
ATTACH_AT_A="$(json_get "$LOGDIR/attach-a.body" "checkedAt")"
ATTACH_AT_B="$(json_get "$LOGDIR/attach-b.body" "checkedAt")"
assert_eq "both requests observed the same checkedAt" "$ATTACH_AT_A" "$ATTACH_AT_B"
CACHE_A="$(json_get "$LOGDIR/attach-a.body" "cache")"
CACHE_B="$(json_get "$LOGDIR/attach-b.body" "cache")"
say "  cache tags: a=$CACHE_A b=$CACHE_B shared=$(json_get "$LOGDIR/attach-b.body" "shared")"
if { [ "$CACHE_A" = "fresh" ] && [ "$CACHE_B" = "attached" ]; } || { [ "$CACHE_A" = "attached" ] && [ "$CACHE_B" = "fresh" ]; }; then
  ok "one request is fresh and the other is attached"
else
  bad "expected one fresh + one attached, got a=$CACHE_A b=$CACHE_B"
fi
ATTACHED_FILE="$LOGDIR/attach-a.body"
[ "$CACHE_A" = "attached" ] && ATTACHED_FILE="$LOGDIR/attach-a.body" || ATTACHED_FILE="$LOGDIR/attach-b.body"
assert_json "the attached request is marked shared" "$ATTACHED_FILE" "shared" "true"
assert_not_contains "the attached request carries no error payload" '"error"' "$ATTACHED_FILE"

hdr "16b. /status and /health report the run while it is in flight"
printf '60000' >"$DELAY_FILE"
bg_post run-a '/api/cli-doctor/check?mode=full'
PID_RUN="$BG_PID"
if wait_busy true 30; then
  ok "status flips to busy while a run is in flight"
  curl -sS --max-time 5 -b "$E2E_COOKIE_JAR" -H 'sec-fetch-site: same-origin' -o "$LOGDIR/status-running.body" \
    "$BASE_URL/api/cli-doctor/status"
  say "  running status: $(cat "$LOGDIR/status-running.body")"
  assert_json "running status has a running object" "$LOGDIR/status-running.body" "running.mode" "full"
  assert_contains "running status exposes startedAt" "startedAt" "$LOGDIR/status-running.body"
  assert_contains "running status exposes elapsedMs" "elapsedMs" "$LOGDIR/status-running.body"
  assert_contains "running status exposes waiters" "waiters" "$LOGDIR/status-running.body"
  CODE="$(req health-busy GET /api/cli-doctor/health -H 'sec-fetch-site: same-origin')"
  assert_json "health busy flag follows the run" "$LOGDIR/health-busy.body" "busy" "true"
else
  bad "status never reported busy while a run was in flight"
fi

# ------------------------------------------------------------------ cancel
hdr "17. POST /check/cancel cancels the in-flight run"
SNAPSHOT_BEFORE_CANCEL="$(curl -sS --max-time 5 -b "$E2E_COOKIE_JAR" -H 'sec-fetch-site: same-origin' "$BASE_URL/api/cli-doctor/snapshot" | node -e '
  let raw = ""; process.stdin.on("data", (chunk) => { raw += chunk }); process.stdin.on("end", () => {
    const body = JSON.parse(raw);
    process.stdout.write(body.snapshot ? body.snapshot.checkedAt : "");
  });
')"
say "  snapshot before cancel: ${SNAPSHOT_BEFORE_CANCEL:-<none>}"
CODE="$(req cancel POST /api/cli-doctor/check/cancel -H 'sec-fetch-site: same-origin')"
say "  body: $(cat "$LOGDIR/cancel.body")"
assert_eq "cancel status" "200" "$CODE"
assert_json "cancel ok" "$LOGDIR/cancel.body" "ok" "true"
assert_json "cancel reports true for a running check" "$LOGDIR/cancel.body" "cancelled" "true"
wait "$PID_RUN" 2>/dev/null
CODE_RUN="$(cat "$LOGDIR/run-a.status")"
say "  cancelled waiter status: $CODE_RUN body=$(head -c 200 "$LOGDIR/run-a.body")"
assert_eq "a cancelled waiter receives 500" "500" "$CODE_RUN"
assert_json "the waiter error code is cancelled" "$LOGDIR/run-a.body" "error" "cancelled"
assert_json "the waiter ok flag is false" "$LOGDIR/run-a.body" "ok" "false"
if wait_busy false 60; then ok "busy is released only after the child closed"; else bad "busy never returned to false after cancel"; fi
curl -sS --max-time 5 -b "$E2E_COOKIE_JAR" -H 'sec-fetch-site: same-origin' -o "$LOGDIR/snapshot-after-cancel.body" \
  "$BASE_URL/api/cli-doctor/snapshot"
SNAPSHOT_AFTER_CANCEL="$(json_get "$LOGDIR/snapshot-after-cancel.body" "snapshot.checkedAt")"
assert_eq "a cancelled run does not overwrite the snapshot" "$SNAPSHOT_BEFORE_CANCEL" "$SNAPSHOT_AFTER_CANCEL"
CODE="$(req cancel-idle POST /api/cli-doctor/check/cancel -H 'sec-fetch-site: same-origin')"
assert_eq "cancel when idle status" "200" "$CODE"
assert_json "cancel when idle reports false" "$LOGDIR/cancel-idle.body" "cancelled" "false"


# ------------------------------------------------ M1 degraded visibility ---
hdr "17b. degraded run: visibility + healthy-snapshot protection"
HEALTHY_SNAPSHOT_AT="$SNAPSHOT_BEFORE_CANCEL"
say "  healthy snapshot before the degraded run: ${HEALTHY_SNAPSHOT_AT:-<none>}"
set_stub_report "$DEGRADED_REPORT"
printf '800' >"$DELAY_FILE"
CODE="$(req check-degraded POST '/api/cli-doctor/check?mode=fast' -H 'sec-fetch-site: same-origin')"
say "  body head: $(head -c 400 "$LOGDIR/check-degraded.body")"
assert_eq "degraded check status" "200" "$CODE"
assert_valid_json "degraded check body is valid JSON" "$LOGDIR/check-degraded.body"
assert_json "degraded check ok" "$LOGDIR/check-degraded.body" "ok" "true"
assert_json "degraded check reports degradedCount 3" "$LOGDIR/check-degraded.body" "degradedCount" "3"
assert_json "degraded check is a fresh run" "$LOGDIR/check-degraded.body" "cache" "fresh"
DEGRADED_AT="$(json_get "$LOGDIR/check-degraded.body" "checkedAt")"
DEGRADED_REASONS="$(node -e '
  const fs = require("node:fs");
  const body = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  process.stdout.write((Array.isArray(body.degraded) ? body.degraded : []).map((entry) => entry && entry.reason).join(","));
' "$LOGDIR/check-degraded.body")"
assert_eq "degraded reasons are latest-unchecked/dependency-unchecked/skipped" "latest-unchecked,dependency-unchecked,skipped" "$DEGRADED_REASONS"
assert_contains "degraded detail carries the mirror actually used" "pypi.tuna.tsinghua.edu.cn" "$LOGDIR/check-degraded.body"
assert_contains "degraded detail carries the skipped reason" "索引不可达" "$LOGDIR/check-degraded.body"
assert_contains "degraded skipped line carries the M2 wording" "未核对最新版本" "$LOGDIR/check-degraded.body"

CODE="$(req snapshot-protected GET /api/cli-doctor/snapshot -H 'sec-fetch-site: same-origin')"
say "  protected snapshot: $(head -c 400 "$LOGDIR/snapshot-protected.body")"
assert_eq "protected snapshot status" "200" "$CODE"
assert_json "the healthy snapshot is NOT overwritten by the degraded run" "$LOGDIR/snapshot-protected.body" "snapshot.checkedAt" "$HEALTHY_SNAPSHOT_AT"
assert_json "the protected snapshot still reports degradedCount 0" "$LOGDIR/snapshot-protected.body" "snapshot.summary.degradedCount" "0"
assert_json "the protected snapshot exposes degradedRun.checkedAt" "$LOGDIR/snapshot-protected.body" "degradedRun.checkedAt" "$DEGRADED_AT"
DEGRADED_RUN_LEN="$(node -e '
  const fs = require("node:fs");
  const body = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  process.stdout.write(String(Array.isArray(body.degradedRun && body.degradedRun.degraded) ? body.degradedRun.degraded.length : -1));
' "$LOGDIR/snapshot-protected.body")"
assert_eq "degradedRun carries the three degraded entries" "3" "$DEGRADED_RUN_LEN"

CODE="$(req health-after-degraded GET /api/cli-doctor/health -H 'sec-fetch-site: same-origin')"
assert_json "health.lastCheck describes the protected healthy snapshot" "$LOGDIR/health-after-degraded.body" "lastCheck.checkedAt" "$HEALTHY_SNAPSHOT_AT"
assert_json "health.lastCheck carries degradedCount 0" "$LOGDIR/health-after-degraded.body" "lastCheck.degradedCount" "0"
CODE="$(req status-after-degraded GET /api/cli-doctor/status -H 'sec-fetch-site: same-origin')"
assert_json "status.lastCheck describes the protected healthy snapshot" "$LOGDIR/status-after-degraded.body" "lastCheck.checkedAt" "$HEALTHY_SNAPSHOT_AT"
assert_json "status.lastCheck carries degraded" "$LOGDIR/status-after-degraded.body" "lastCheck.degraded" "[]"

CODE="$(req history-after-degraded GET /api/cli-doctor/history -H 'sec-fetch-site: same-origin')"
say "  history entries: $(node -e '
  const fs = require("node:fs");
  const body = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  process.stdout.write((body.entries || []).slice(0, 3).map((entry) => `${entry.mode}:${entry.summary && entry.summary.degradedCount}`).join(" "));
' "$LOGDIR/history-after-degraded.body")"
assert_json "history still records the degraded run" "$LOGDIR/history-after-degraded.body" "entries.0.checkedAt" "$DEGRADED_AT"
assert_json "history summary of the degraded run carries degradedCount 3" "$LOGDIR/history-after-degraded.body" "entries.0.summary.degradedCount" "3"
HISTORY_DEGRADED_LEN="$(node -e '
  const fs = require("node:fs");
  const body = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  const entry = (body.entries || [])[0] || {};
  process.stdout.write(String(Array.isArray(entry.summary && entry.summary.degraded) ? entry.summary.degraded.length : -1));
' "$LOGDIR/history-after-degraded.body")"
assert_eq "history degraded entry carries the degraded list" "3" "$HISTORY_DEGRADED_LEN"
set_stub_report "$HEALTHY_REPORT_BACKUP"

hdr "17c. no healthy snapshot: degraded replaces; healthy replaces; restart keeps lastDegraded"
stop_server
case "$STATE_DIR" in
  "$DSH_HOME"/storages/*) rm -rf "$STATE_DIR"; say "cleaned state dir for the fresh matrix: $STATE_DIR" ;;
  *) bad "refusing to remove unsafe state path $STATE_DIR"; summary "e2e-api" || true; exit 2 ;;
esac
start_server contract-degraded-fresh "${CONTRACT_SERVER_ENV[@]}" || { summary "e2e-api" || true; exit 1; }
printf '800' >"$DELAY_FILE"

set_stub_report "$DEGRADED_REPORT"
CODE="$(req check-degraded-first POST '/api/cli-doctor/check?mode=fast' -H 'sec-fetch-site: same-origin')"
assert_eq "first degraded run status" "200" "$CODE"
FIRST_DEGRADED_AT="$(json_get "$LOGDIR/check-degraded-first.body" "checkedAt")"
CODE="$(req snapshot-after-first-degraded GET /api/cli-doctor/snapshot -H 'sec-fetch-site: same-origin')"
assert_json "with no healthy snapshot, the degraded run replaces it" "$LOGDIR/snapshot-after-first-degraded.body" "snapshot.checkedAt" "$FIRST_DEGRADED_AT"
assert_json "the degraded snapshot carries degradedCount 3" "$LOGDIR/snapshot-after-first-degraded.body" "snapshot.summary.degradedCount" "3"
assert_json "a replacing degraded run is not a protected degradedRun" "$LOGDIR/snapshot-after-first-degraded.body" "degradedRun" "null"

set_stub_report "$HEALTHY_REPORT_BACKUP"
CODE="$(req check-healthy-after-degraded POST '/api/cli-doctor/check?mode=fast' -H 'sec-fetch-site: same-origin')"
assert_eq "healthy run after a degraded snapshot status" "200" "$CODE"
HEALTHY_AT_2="$(json_get "$LOGDIR/check-healthy-after-degraded.body" "checkedAt")"
CODE="$(req snapshot-after-healthy GET /api/cli-doctor/snapshot -H 'sec-fetch-site: same-origin')"
assert_json "a healthy run replaces the degraded snapshot" "$LOGDIR/snapshot-after-healthy.body" "snapshot.checkedAt" "$HEALTHY_AT_2"
assert_json "the healthy snapshot reports degradedCount 0" "$LOGDIR/snapshot-after-healthy.body" "snapshot.summary.degradedCount" "0"
assert_json "a healthy run clears degradedRun" "$LOGDIR/snapshot-after-healthy.body" "degradedRun" "null"

set_stub_report "$DEGRADED_REPORT"
CODE="$(req check-degraded-protected POST '/api/cli-doctor/check?mode=fast' -H 'sec-fetch-site: same-origin')"
assert_eq "later degraded run status" "200" "$CODE"
PROTECTED_AT="$(json_get "$LOGDIR/check-degraded-protected.body" "checkedAt")"
CODE="$(req snapshot-protected-2 GET /api/cli-doctor/snapshot -H 'sec-fetch-site: same-origin')"
assert_json "the later degraded run keeps the healthy snapshot" "$LOGDIR/snapshot-protected-2.body" "snapshot.checkedAt" "$HEALTHY_AT_2"
assert_json "protected snapshot stays healthy (second matrix)" "$LOGDIR/snapshot-protected-2.body" "snapshot.summary.degradedCount" "0"
assert_json "protected degradedRun records the later run" "$LOGDIR/snapshot-protected-2.body" "degradedRun.checkedAt" "$PROTECTED_AT"

stop_server
start_server contract-degraded-restart "${CONTRACT_SERVER_ENV[@]}" || { summary "e2e-api" || true; exit 1; }
CODE="$(req snapshot-after-degraded-restart GET /api/cli-doctor/snapshot -H 'sec-fetch-site: same-origin')"
assert_json "the protected healthy snapshot survives a restart" "$LOGDIR/snapshot-after-degraded-restart.body" "snapshot.checkedAt" "$HEALTHY_AT_2"
assert_json "the restored healthy snapshot stays healthy" "$LOGDIR/snapshot-after-degraded-restart.body" "snapshot.summary.degradedCount" "0"
assert_json "lastDegraded/degradedRun survives a restart" "$LOGDIR/snapshot-after-degraded-restart.body" "degradedRun.checkedAt" "$PROTECTED_AT"
STATE_FILE="$STATE_DIR/state.json"
assert_contains "state.json persists lastDegraded" "lastDegraded" "$STATE_FILE"
assert_contains "state.json keeps schemaVersion 1" '"schemaVersion":1' "$STATE_FILE"
set_stub_report "$HEALTHY_REPORT_BACKUP"

hdr "17d. /status.running phase/stage from the checker's stderr markers"
: >"$STAGE_FILE"
printf '2500' >"$DELAY_FILE"
bg_post phase-default '/api/cli-doctor/check?mode=full'
PID_PHASE="$BG_PID"
sleep 0.6
curl -sS --max-time 3 -b "$E2E_COOKIE_JAR" -H 'sec-fetch-site: same-origin' -o "$LOGDIR/status-phase-default.body" \
  "$BASE_URL/api/cli-doctor/status" 2>/dev/null || true
say "  default running status: $(cat "$LOGDIR/status-phase-default.body")"
assert_json "a run without markers reports phase running" "$LOGDIR/status-phase-default.body" "running.phase" "running"
assert_json "a run without markers has no stage yet" "$LOGDIR/status-phase-default.body" "running.stage" "null"
wait "$PID_PHASE" 2>/dev/null || true
if wait_busy false 30; then ok "the marker test run finished cleanly"; else bad "the marker test run stayed busy"; fi

printf '%s\n' \
  '[brew] 刷新 formula 索引（可能 30~90s）...' \
  '[pip] 正在比对已装包与镜像上的最新版本（241+ 包，需 1~3 分钟）...' \
  '[pip] 主源失败，切换清华镜像重试...' >"$STAGE_FILE"
printf '6000' >"$DELAY_FILE"
bg_post phase-markers '/api/cli-doctor/check?mode=full'
PID_PHASE="$BG_PID"
SEEN_PHASES=""
LAST_MIRROR_STAGE=""
POLLS=0
while [ "$POLLS" -lt 120 ]; do
  curl -sS --max-time 3 -b "$E2E_COOKIE_JAR" -H 'sec-fetch-site: same-origin' -o "$LOGDIR/status-phase-poll.body" \
    "$BASE_URL/api/cli-doctor/status" 2>/dev/null || true
  PHASE_NOW="$(json_get "$LOGDIR/status-phase-poll.body" "running.phase" 2>/dev/null)"
  STAGE_NOW="$(json_get "$LOGDIR/status-phase-poll.body" "running.stage" 2>/dev/null)"
  if [ -n "$PHASE_NOW" ] && [ "$PHASE_NOW" != "null" ]; then
    cp "$LOGDIR/status-phase-poll.body" "$LOGDIR/status-phase-running.body"
  fi
  if [ -n "$PHASE_NOW" ] && [ "$PHASE_NOW" != "null" ]; then
    case ",$SEEN_PHASES," in
      *",$PHASE_NOW,"*) ;;
      *) SEEN_PHASES="${SEEN_PHASES:+$SEEN_PHASES,}$PHASE_NOW" ;;
    esac
    if [ "$PHASE_NOW" = "pip-mirror-fallback" ] && [ -n "$STAGE_NOW" ]; then
      LAST_MIRROR_STAGE="$STAGE_NOW"
    fi
    if [ -n "$STAGE_NOW" ]; then
      STAGE_LEN="$(printf '%s' "$STAGE_NOW" | wc -c | tr -d ' ')"
      if [ "$STAGE_LEN" -gt 120 ]; then
        bad "stage text exceeds 120 characters ($STAGE_LEN)"
        break
      fi
    fi
  fi
  kill -0 "$PID_PHASE" 2>/dev/null || break
  sleep 0.15
  POLLS=$((POLLS + 1))
done
wait "$PID_PHASE" 2>/dev/null || true
say "  phases observed: ${SEEN_PHASES:-none}"
for want in brew-update pip-outdated pip-mirror-fallback; do
  case ",$SEEN_PHASES," in
    *",$want,"*) ok "phase $want was observed while running" ;;
    *) bad "phase $want was never observed (saw: ${SEEN_PHASES:-none})" ;;
  esac
done
assert_eq "the stage text is the latest stderr marker" '[pip] 主源失败，切换清华镜像重试...' "$LAST_MIRROR_STAGE"
assert_file "a running /status body was captured during the marker run" "$LOGDIR/status-phase-running.body"
assert_contains "the running status exposes phase" '"phase"' "$LOGDIR/status-phase-running.body"
assert_contains "the running status exposes stage" '"stage"' "$LOGDIR/status-phase-running.body"
NO_PERCENT="$(node -e '
  const fs = require("node:fs");
  const body = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  const running = body.running && typeof body.running === "object" ? body.running : {};
  const fabricated = Object.keys(running).some((key) => /percent|percentage|progress|pct/i.test(key));
  process.stdout.write(String(fabricated));
' "$LOGDIR/status-phase-running.body")"
assert_eq "the running object exposes no fabricated percentage" "false" "$NO_PERCENT"
: >"$STAGE_FILE"
printf '1200' >"$DELAY_FILE"

hdr "17e. pypiIndex / pipTimeoutMs reach the checker argv + env"
stop_server
PROFILE_PATCH="$DSH_HOME/profiles/$PROFILE/cordis.patch.yml"
case "$PROFILE_PATCH" in
  "$DSH_HOME"/profiles/*) : ;;
  *) bad "unsafe profile patch path: $PROFILE_PATCH"; summary "e2e-api" || true; exit 2 ;;
esac
cp "$PROFILE_PATCH" "$LOGDIR/cordis.patch.backup"
cat >"$PROFILE_PATCH" <<'YAML'
- id: cli-doctor
  config:
    autoCheck: true
    staleAfterHours: 12
    keepHistory: 20
    checkTimeoutMs: 900000
    pypiIndex: http://127.0.0.1:9/simple
    pipTimeoutMs: 23456
YAML
set_stub_report "$HEALTHY_REPORT_BACKUP"
printf '800' >"$DELAY_FILE"
if ! start_server contract-config "${CONTRACT_SERVER_ENV[@]}"; then
  cp "$LOGDIR/cordis.patch.backup" "$PROFILE_PATCH"
  summary "e2e-api" || true
  exit 1
fi
CODE="$(req check-config POST '/api/cli-doctor/check?mode=fast' -H 'sec-fetch-site: same-origin')"
assert_eq "configured run status" "200" "$CODE"
assert_json "configured run ok" "$LOGDIR/check-config.body" "ok" "true"
CFG_ARGV="$(spawn_last_field 'argv')"
say "  configured argv: $CFG_ARGV"
case "$CFG_ARGV" in
  *'--pypi-index'*) ok "pypiIndex reaches the checker argv" ;;
  *) bad "pypiIndex missing from the checker argv: $CFG_ARGV" ;;
esac
case "$CFG_ARGV" in
  *'http://127.0.0.1:9/simple'*) ok "the configured pypi index value is passed" ;;
  *) bad "configured pypi index value missing from argv: $CFG_ARGV" ;;
esac
assert_eq "configured pipTimeoutMs reaches the child env" "23456" "$(spawn_last_field 'env.CLICHR_PIP_TIMEOUT_MS')"
cp "$LOGDIR/cordis.patch.backup" "$PROFILE_PATCH"
say "restored the scratch profile patch (the running server keeps the applied config)"

# ------------------------------------------------------------ persistence --
printf '1200' >"$DELAY_FILE"
hdr "18. persistence + corrupt-file tolerance + write-failure containment"
CODE="$(req snapshot-pre-persist GET /api/cli-doctor/snapshot -H 'sec-fetch-site: same-origin')"
PERSIST_CHECKED_AT="$(json_get "$LOGDIR/snapshot-pre-persist.body" "snapshot.checkedAt")"
say "  snapshot that must survive a restart: $PERSIST_CHECKED_AT"
STATE_FILE="$STATE_DIR/state.json"
if [ -f "$STATE_FILE" ]; then
  ok "state.json was written: $STATE_FILE ($(wc -c <"$STATE_FILE" | tr -d ' ') bytes)"
else
  bad "state.json missing after successful runs: $STATE_FILE"
fi
assert_eq "state schemaVersion" "1" "$(json_get "$STATE_FILE" "schemaVersion" 2>/dev/null)"
assert_contains "state persists the snapshot" "checkedAt" "$STATE_FILE"
assert_contains "state persists the history" "history" "$STATE_FILE"
if stat -f '%Lp' "$STATE_DIR" >/dev/null 2>&1; then
  assert_eq "state directory is 0700" "700" "$(stat -f '%Lp' "$STATE_DIR")"
  if [ -f "$STATE_FILE" ]; then
    assert_eq "state file is 0600" "600" "$(stat -f '%Lp' "$STATE_FILE")"
  fi
else
  skip "stat -f unavailable; directory/file mode not checked"
fi

stop_server
start_server contract-restart "${CONTRACT_SERVER_ENV[@]}" || { summary "e2e-api" || true; exit 1; }
CODE="$(req snapshot-restored GET /api/cli-doctor/snapshot -H 'sec-fetch-site: same-origin')"
assert_eq "snapshot after restart status" "200" "$CODE"
assert_json "snapshot survives a restart" "$LOGDIR/snapshot-restored.body" "snapshot.checkedAt" "$PERSIST_CHECKED_AT"
CODE="$(req history-restored GET /api/cli-doctor/history -H 'sec-fetch-site: same-origin')"
HISTORY_RESTORED_LEN="$(node -e '
  const fs = require("node:fs");
  const body = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  process.stdout.write(String(Array.isArray(body.entries) ? body.entries.length : -1));
' "$LOGDIR/history-restored.body")"
if [ "$HISTORY_RESTORED_LEN" -ge 1 ] 2>/dev/null; then
  ok "history survives a restart ($HISTORY_RESTORED_LEN entries)"
else
  bad "history did not survive the restart (entries=$HISTORY_RESTORED_LEN)"
fi

stop_server
say "corrupting $STATE_FILE to prove load tolerance"
printf '{ this is not json' >"$STATE_FILE"
start_server contract-corrupt "${CONTRACT_SERVER_ENV[@]}" || { summary "e2e-api" || true; exit 1; }
CODE="$(req health-corrupt GET /api/cli-doctor/health -H 'sec-fetch-site: same-origin')"
assert_eq "health survives a corrupt state file" "200" "$CODE"
CODE="$(req snapshot-corrupt GET /api/cli-doctor/snapshot -H 'sec-fetch-site: same-origin')"
assert_eq "snapshot survives a corrupt state file" "200" "$CODE"
assert_json "a corrupt state file is ignored, not fatal" "$LOGDIR/snapshot-corrupt.body" "snapshot" "null"

if chmod 500 "$STATE_DIR" 2>/dev/null; then
  CODE="$(req check-writefail POST '/api/cli-doctor/check?mode=fast' -H 'sec-fetch-site: same-origin')"
  assert_eq "a failed state write never changes the response" "200" "$CODE"
  assert_json "the in-memory snapshot still lands when the write fails" "$LOGDIR/check-writefail.body" "ok" "true"
  chmod 700 "$STATE_DIR" 2>/dev/null || true
else
  skip "could not chmod the state dir; write-failure containment not exercised"
fi
stop_server
rm -rf "$STATE_DIR"
STATE_FILE="$STATE_DIR/state.json"

# --------------------------------------------------------------- real run ---
if [ "$RUN_CHECK" -eq 1 ]; then
  hdr "19. real server: one REAL full diagnosis (no seam)"
  start_server real || { summary "e2e-api" || true; exit 1; }
  CODE="$(req health-real GET /api/cli-doctor/health -H 'sec-fetch-site: same-origin')"
  assert_eq "real health status" "200" "$CODE"
  assert_json "real health advertises the v2 capabilities" "$LOGDIR/health-real.body" "capabilities.snapshot" "true"
  CODE="$(req snapshot-real-empty GET /api/cli-doctor/snapshot -H 'sec-fetch-site: same-origin')"
  assert_eq "real server starts with an empty cache after cleanup" "200" "$CODE"
  assert_json "real server empty snapshot" "$LOGDIR/snapshot-real-empty.body" "snapshot" "null"
  assert_json "real server defaults autoCheck to true (env seam unset)" "$LOGDIR/snapshot-real-empty.body" "cache.autoCheck" "true"

  START_MS="$(node -e 'process.stdout.write(String(Date.now()))')"
  CODE="$(req check-real POST '/api/cli-doctor/check?mode=full' -H 'sec-fetch-site: same-origin')"
  END_MS="$(node -e 'process.stdout.write(String(Date.now()))')"
  say "  elapsed: $(( (END_MS - START_MS) / 1000 ))s"
  say "  body head: $(head -c 400 "$LOGDIR/check-real.body")"
  assert_eq "POST real check status" "200" "$CODE"
  assert_valid_json "real check body is valid JSON" "$LOGDIR/check-real.body"
  assert_json "real check ok" "$LOGDIR/check-real.body" "ok" "true"
  assert_json "real check mode" "$LOGDIR/check-real.body" "mode" "full"
  assert_contains "real check has checkedAt" "checkedAt" "$LOGDIR/check-real.body"
  assert_contains "real check has elapsedMs" "elapsedMs" "$LOGDIR/check-real.body"
  MANAGER_VERDICT="$(node -e '
    const fs = require("node:fs");
    const report = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    const want = ["homebrew", "npm_global", "python_pip", "rust_bun_uv", "self_updating"];
    const managers = report?.report?.managers;
    if (managers === undefined || managers === null) { console.log("BAD managers-missing"); process.exit(0); }
    const problems = [];
    for (const key of want) {
      const value = managers[key];
      if (value === undefined) problems.push(key + ":missing");
      else if (!Array.isArray(value.tools) || !Array.isArray(value.deps)) problems.push(key + ":bad-shape");
    }
    const extra = Object.keys(managers).filter((key) => !want.includes(key));
    console.log(problems.length > 0 ? "BAD " + problems.join(",") : "OK" + (extra.length > 0 ? " extra=" + extra.join(",") : ""));
  ' "$LOGDIR/check-real.body")"
  say "  managers verdict: $MANAGER_VERDICT"
  if [ "${MANAGER_VERDICT#OK}" != "$MANAGER_VERDICT" ]; then
    ok "report.managers has all five ecosystems with tools[]/deps[]"
  else
    bad "report.managers malformed: $MANAGER_VERDICT"
  fi
  say "  report.generated_at: $(json_get "$LOGDIR/check-real.body" "report.generated_at")"
  say "  report.scope: $(json_get "$LOGDIR/check-real.body" "report.scope")"
  say "  report.elapsed_ms: $(json_get "$LOGDIR/check-real.body" "report.elapsed_ms")"
  REAL_CHECKED_AT="$(json_get "$LOGDIR/check-real.body" "checkedAt")"
  assert_contains "the real check response carries degraded metadata" "degraded" "$LOGDIR/check-real.body"
  REAL_DEGRADED_COUNT="$(json_get "$LOGDIR/check-real.body" "degradedCount")"
  REAL_DEGRADED_LEN="$(node -e '
    const fs = require("node:fs");
    const body = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    process.stdout.write(String(Array.isArray(body.degraded) ? body.degraded.length : -1));
  ' "$LOGDIR/check-real.body")"
  if node -e 'const v = Number(process.argv[1]); process.exit(Number.isInteger(v) && v >= 0 ? 0 : 1)' "$REAL_DEGRADED_COUNT"; then
    ok "the real check reports an integer degradedCount (${REAL_DEGRADED_COUNT})"
  else
    bad "the real check degradedCount is not an integer: ${REAL_DEGRADED_COUNT}"
  fi
  assert_eq "the real degraded array matches degradedCount" "$REAL_DEGRADED_COUNT" "$REAL_DEGRADED_LEN"
  REAL_ELAPSED_MS="$(json_get "$LOGDIR/check-real.body" "elapsedMs")"
  if node -e 'const value = Number(process.argv[1]); process.exit(Number.isFinite(value) && value >= 1000 ? 0 : 1)' "$REAL_ELAPSED_MS"; then
    ok "real check reports a realistic elapsedMs (${REAL_ELAPSED_MS} ms)"
  else
    bad "real check elapsedMs is not realistic: ${REAL_ELAPSED_MS}"
  fi
  assert_json "real check is served fresh" "$LOGDIR/check-real.body" "cache" "fresh"
  assert_json "real check is not a shared attach" "$LOGDIR/check-real.body" "shared" "false"

  hdr "19b. real snapshot persists across a restart"
  stop_server
  start_server real-restart || { summary "e2e-api" || true; exit 1; }
  CODE="$(req snapshot-real-restored GET /api/cli-doctor/snapshot -H 'sec-fetch-site: same-origin')"
  assert_eq "real snapshot after restart status" "200" "$CODE"
  assert_json "the real snapshot survives a restart" "$LOGDIR/snapshot-real-restored.body" "snapshot.checkedAt" "$REAL_CHECKED_AT"
  assert_json "the restored real snapshot keeps mode=full" "$LOGDIR/snapshot-real-restored.body" "snapshot.mode" "full"
  assert_json "the restored real snapshot keeps its degradedCount" "$LOGDIR/snapshot-real-restored.body" "snapshot.summary.degradedCount" "$REAL_DEGRADED_COUNT"
  assert_contains "the real snapshot response carries the degradedRun key" '"degradedRun"' "$LOGDIR/snapshot-real-restored.body"
  CODE="$(req snapshot-real-full GET '/api/cli-doctor/snapshot?full=1' -H 'sec-fetch-site: same-origin')"
  assert_contains "the restored real snapshot carries the full report" "managers" "$LOGDIR/snapshot-real-full.body"
else
  skip "real full diagnosis skipped by --no-check"
  if [ -z "$SERVER_PID" ]; then
    start_server bundle || { summary "e2e-api" || true; exit 1; }
  fi
fi

# -------------------------------------------------- client bundle evidence --
hdr "20. client bundle: proven through the boot manifest, not a bare URL"
CODE="$(req client-bundle-bare GET /plugins/dsh-cli-doctor/client.js)"
say "  (informational) bare /plugins/dsh-cli-doctor/client.js = $CODE"

TOKEN="$(grep -h -m1 -o 'token=[A-Za-z0-9_-]*' "$SERVER_LOG" 2>/dev/null | head -1 | cut -d= -f2)"
if [ -z "$TOKEN" ]; then
  bad "no launch token found in the server banners; cannot fetch the boot manifest"
else
  ok "launch token found in the server banner"
  COOKIE_JAR="$LOGDIR/cookies.txt"
  EXCHANGE="$(curl -sS -c "$COOKIE_JAR" -o /dev/null -D "$LOGDIR/token-exchange.headers" \
    -w '%{http_code}' "$BASE_URL/?token=$TOKEN" 2>"$LOGDIR/token-exchange.err")" || EXCHANGE="000"
  say "  token exchange status: $EXCHANGE"
  assert_eq "token exchange is a 303 cookie handoff" "303" "$EXCHANGE"

  BOOT="$(curl -sS -b "$COOKIE_JAR" -o "$LOGDIR/boot.html" -D "$LOGDIR/boot.headers" \
    -w '%{http_code}' "$BASE_URL/" 2>"$LOGDIR/boot.err")" || BOOT="000"
  say "  boot index status: $BOOT ($(wc -c <"$LOGDIR/boot.html" | tr -d ' ') bytes)"
  assert_eq "authenticated index is 200" "200" "$BOOT"

  COMBO_REF="$(node -e '
    const fs = require("node:fs");
    const html = fs.readFileSync(process.argv[1], "utf8");
    const match = html.match(/(?:href|src)="([^"]*dsh-cli-doctor\/client\.js[^"]*)"/);
    if (!match) { console.error("no dsh-cli-doctor/client.js reference in the boot manifest"); process.exit(1); }
    process.stdout.write(match[1].replaceAll("&amp;", "&"));
  ' "$LOGDIR/boot.html" 2>"$LOGDIR/combo-extract.err")"
  if [ -z "$COMBO_REF" ]; then
    bad "boot manifest does not preload dsh-cli-doctor/client.js: $(cat "$LOGDIR/combo-extract.err")"
  else
    ok "boot manifest preloads dsh-cli-doctor/client.js"
    say "  combo reference: $(printf '%s' "$COMBO_REF" | head -c 200)…"
    case "$COMBO_REF" in
      /*) COMBO_PATH="$COMBO_REF" ;;
      *) COMBO_PATH="/$COMBO_REF" ;;
    esac
    CODE="$(req client-bundle GET "$COMBO_PATH" -b "$COOKIE_JAR")"
    say "  combo size: $(wc -c <"$LOGDIR/client-bundle.body" | tr -d ' ') bytes"
    assert_eq "combo bundle status" "200" "$CODE"
    assert_contains "bundle opens with the loader shell" 'window.__ModuleLoader__.load({ id: "dsh-cli-doctor", factory: (require) => {' "$LOGDIR/client-bundle.body"
    assert_contains "bundle registers sidebar.panellist" "sidebar.panellist" "$LOGDIR/client-bundle.body"
    assert_contains "bundle carries the panel id" '"cli-doctor"' "$LOGDIR/client-bundle.body"
    assert_contains "bundle carries the check route" "/api/cli-doctor/check" "$LOGDIR/client-bundle.body"
    # v2 client surface (CONTRACT v2.3): the shipped bytes must carry the
    # snapshot/status/cancel wiring, not only the v1 check route.
    assert_contains "bundle carries the snapshot route" "/api/cli-doctor/snapshot" "$LOGDIR/client-bundle.body"
    assert_contains "bundle carries the status route" "/api/cli-doctor/status" "$LOGDIR/client-bundle.body"
    assert_contains "bundle carries the cancel route" "/api/cli-doctor/check/cancel" "$LOGDIR/client-bundle.body"

    # UI-1 (task-5/task-6): the bytes the GUI actually receives must carry the
    # scrolling layout, not just the on-disk artifact.
    say "  artifact sha256 on disk: $(shasum -a 256 "$PKG_DIR/lib/client.js" | cut -d' ' -f1)"
    assert_contains "served bytes carry root height" 'height: "100%"' "$LOGDIR/client-bundle.body"
    assert_contains "served bytes carry root flex" 'flex: "1 1 auto"' "$LOGDIR/client-bundle.body"
    assert_contains "served bytes carry the scroll container" 'data-dsh-cli-doctor-scroll' "$LOGDIR/client-bundle.body"
    assert_contains "served bytes carry overflowY" 'overflowY: "auto"' "$LOGDIR/client-bundle.body"
    assert_contains "served bytes carry overscrollBehavior" 'overscrollBehavior: "contain"' "$LOGDIR/client-bundle.body"
    assert_contains "served bytes pin the header" 'flexShrink: 0' "$LOGDIR/client-bundle.body"
    # v2 theme tokens replace hard-coded semantic colors (CONTRACT v2.3).
    assert_contains "served bytes use a theme token for state colors" "var(--dsw-alias-" "$LOGDIR/client-bundle.body"
    # v2.8 batch-2 surface: report copy + summary-card filter (strings are inlined
    # into the shipped bundle, so the GUI really receives them).
    assert_contains "served bytes carry the report copy action" "复制报告" "$LOGDIR/client-bundle.body"
    assert_contains "served bytes carry the raw JSON copy action" "复制原始 JSON" "$LOGDIR/client-bundle.body"
    assert_contains "served bytes carry the copy fallback marker" "data-dsh-cli-doctor-copy" "$LOGDIR/client-bundle.body"
    assert_contains "served bytes carry the copy feedback marker" "data-dsh-cli-doctor-copy-feedback" "$LOGDIR/client-bundle.body"
    assert_contains "served bytes carry the summary filter clear action" "清除筛选" "$LOGDIR/client-bundle.body"
    assert_contains "served bytes carry the filter match header" "匹配 " "$LOGDIR/client-bundle.body"
    assert_contains "served bytes carry aria-pressed summary cards" "aria-pressed" "$LOGDIR/client-bundle.body"
    # v2.9 batch (M1) surface: degraded banner/blocks/risk/degradedRun + export.
    assert_contains "served bytes carry the degraded banner marker" "data-dsh-cli-doctor-degraded" "$LOGDIR/client-bundle.body"
    assert_contains "served bytes carry the degraded block marker" "data-dsh-cli-doctor-degraded-block" "$LOGDIR/client-bundle.body"
    assert_contains "served bytes carry the degraded risk annotation" "data-dsh-cli-doctor-degraded-risk" "$LOGDIR/client-bundle.body"
    assert_contains "served bytes carry the degraded-run notice" "data-dsh-cli-doctor-degraded-run" "$LOGDIR/client-bundle.body"
    assert_contains "served bytes carry the degraded banner copy" "降级提示" "$LOGDIR/client-bundle.body"
    assert_contains "served bytes carry the degraded-run copy" "最近一次检查已降级" "$LOGDIR/client-bundle.body"
    assert_contains "served bytes carry the degradation caveat" "不含未核对生态" "$LOGDIR/client-bundle.body"
    assert_contains "served bytes carry the Markdown degraded section" "### 降级项（" "$LOGDIR/client-bundle.body"
  fi
fi

hdr "21. server log warnings"
for LOG in "$LOGDIR"/server-*.log; do
  say "--- $LOG (tail 10) ---"
  tail -10 "$LOG"
done
if grep -qiE "unhandled|uncaught|exception" "$LOGDIR"/server-*.log; then
  bad "a server log contains unhandled/uncaught/exception"
else
  ok "no server log contains unhandled/uncaught/exception markers"
fi

summary "e2e-api"
