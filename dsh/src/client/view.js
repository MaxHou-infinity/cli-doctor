/**
 * Pure view model for the CLI Doctor panel.
 *
 * The status/recommendation semantics started as a deliberate port of the
 * repository's `dashboard/app.js` (`candidateBelowCurrent` / `statusFor` /
 * `recommendationFor` / the five summary counters), rewritten as side-effect-free
 * helpers so the React panel and the unit tests share exactly one implementation.
 * The dashboard file itself is never imported by the DSH plugin.
 *
 * v0.3 fixes the dependency-layer semantics (CONTRACT.md §v2.3): dependency
 * entries carry no `outdated` flag, so v1 rendered them as「有可用更新」while the
 * recommendation said「无法判断」for the same card. Dependencies now expose a
 * single honest state —「候选更新 · 待核验」— and the summary gains dependency-level
 * `conflictCount`/`uncertainCount` without changing the five tool-only counters.
 *
 * Everything here is defensive: the only input contract is CONTRACT.md §4, and
 * any missing/null/unknown field must degrade to a readable label instead of
 * throwing.
 *
 * v0.4 makes every label dictionary-driven (CONTRACT.md §v2.17): each function
 * that produces text takes an optional trailing `dict` — a flat dictionary
 * object or a translate function such as the platform's `locale.bind(ns)` — and
 * defaults to the built-in Chinese dictionary, so the pure functions stay pure
 * and the unit tests can assert English output. Tone tokens, counter field names
 * and the `kind` identity constants never change with the locale.
 *
 * @module dsh-cli-doctor/client/view
 */
import { ZH, toTranslate } from './locale.js';

/** Ecosystem blocks, in the order the contract fixes. */
export const MANAGERS = [
  { key: 'homebrew', title: ZH['manager.homebrew'] },
  { key: 'npm_global', title: ZH['manager.npm_global'] },
  { key: 'python_pip', title: ZH['manager.python_pip'] },
  { key: 'rust_bun_uv', title: ZH['manager.rust_bun_uv'] },
  { key: 'self_updating', title: ZH['manager.self_updating'] },
];

/**
 * Item kind identity constants, matching the dashboard's `kind` argument.
 *
 * These are machine identities (they address `data-dsh-cli-doctor-row` and the
 * `kind` argument of the predicates below), never display copy: use
 * {@link kindLabel} for the visible tag.
 */
export const KIND_TOOL = ZH['kind.tool'];
export const KIND_DEP = ZH['kind.dep'];

/** Status tag for a dependency that has a candidate version but no `outdated` flag. */
export const DEP_CANDIDATE_LABEL = ZH['status.depCandidate'];

/** Recommendation label for the same dependency entry. */
export const DEP_REVIEW_LABEL = ZH['rec.depReview'];

/** The five summary counters, in display order (tool layer only, per v1 §3.4). */
export const SUMMARY_FIELDS = [
  ['toolCount', ZH['summary.toolCount']],
  ['updateCount', ZH['summary.updateCount']],
  ['recommendedCount', ZH['summary.recommendedCount']],
  ['reviewCount', ZH['summary.reviewCount']],
  ['unknownCount', ZH['summary.unknownCount']],
];

/** The two dependency-risk cells added by CONTRACT.md §v2.3 (rendered only when N > 0). */
export const DEP_RISK_FIELDS = [
  ['conflictCount', ZH['depRisk.conflictCount']],
  ['uncertainCount', ZH['depRisk.uncertainCount']],
];

/** Human labels for the check modes (CONTRACT.md §v2.2). */
export const MODE_LABELS = {
  full: ZH['mode.full'],
  fast: ZH['mode.fast'],
};

/**
 * Localized ecosystem title for one block key.
 *
 * @param key - one of the {@link MANAGERS} keys.
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns the display title, never empty.
 */
export function managerTitle(key, dict) {
  const t = toTranslate(dict);
  return t(`manager.${key}`);
}

/**
 * Localized label for one item kind.
 *
 * @param kind - KIND_TOOL or KIND_DEP.
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns the display label, never empty.
 */
export function kindLabel(kind, dict) {
  const t = toTranslate(dict);
  return kind === KIND_DEP ? t('kind.dep') : t('kind.tool');
}

/**
 * Localized label for one summary counter field.
 *
 * @param field - summary counter field (`toolCount`, `updateCount`, ...).
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns the display label, never empty.
 */
export function summaryLabel(field, dict) {
  const t = toTranslate(dict);
  const found = SUMMARY_FIELDS.find(([name]) => name === field);
  return found ? t(`summary.${field}`) : String(field ?? '');
}

/**
 * Localized label for one dependency-risk cell field.
 *
 * @param field - `conflictCount` or `uncertainCount`.
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns the display label, never empty.
 */
export function depRiskLabel(field, dict) {
  const t = toTranslate(dict);
  const found = DEP_RISK_FIELDS.find(([name]) => name === field);
  return found ? t(`depRisk.${field}`) : String(field ?? '');
}

/** Leading `1.2.3`-style version head, or null when the value carries none. */
function versionHead(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const match = String(value).match(/^\d+(?:\.\d+){1,3}/);
  return match ? match[0] : null;
}

/** Array view of a possibly missing/foreign field. */
function asArray(value) {
  return Array.isArray(value) ? value : [];
}

/** Plain-object view of a possibly missing/foreign record. */
function asRecord(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

/** Whether `impact` is a real object that the Host marked as checked. */
function isImpactChecked(item) {
  const tool = asRecord(item);
  return tool.impact != null && typeof tool.impact === 'object' && tool.impact.checked === true;
}

/**
 * True when the reported target version sorts below the installed one, i.e. the
 * repository "latest" candidate is not a real upgrade. Verbatim port of the
 * dashboard comparison.
 *
 * @param item - one report entry (may be null).
 * @returns whether the candidate line sits below the current version.
 */
export function candidateBelowCurrent(item) {
  const tool = asRecord(item);
  const current = versionHead(tool.current);
  const latest = versionHead(tool.latest);
  if (!current || !latest) return false;
  const left = current.split('.').map(Number);
  const right = latest.split('.').map(Number);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    if ((right[i] || 0) !== (left[i] || 0)) return (right[i] || 0) < (left[i] || 0);
  }
  return false;
}

/**
 * Status tag for one entry: `[label, tone]`.
 *
 * Tools keep the dashboard port (an explicit `outdated === true` outranks a
 * missing `latest`). Dependencies have no `outdated` field in the report shape,
 * so v1's "any `latest` means an update" branch produced a state tag that
 * contradicted the recommendation; v2 maps the dependency layer to
 * {@link DEP_CANDIDATE_LABEL} instead (CONTRACT.md §v2.3).
 *
 * @param item - one report entry (may be null).
 * @param kind - KIND_TOOL or KIND_DEP.
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns tuple of the visible label and its tone token.
 */
export function statusFor(item, kind, dict) {
  const t = toTranslate(dict);
  const tool = asRecord(item);
  if (candidateBelowCurrent(tool)) return [t('status.anomaly'), 'anomaly'];
  if (kind === KIND_DEP) {
    if (tool.outdated === true) return [t('status.update'), 'update'];
    if (tool.outdated === false) return tool.latest ? [t('status.steady'), 'steady'] : [t('status.unknown'), 'unknown'];
    if (tool.latest) return [t('status.depCandidate'), 'review'];
    return [t('status.unknown'), 'unknown'];
  }
  if (tool.outdated === true) return [t('status.update'), 'update'];
  if (tool.outdated == null || !tool.latest) return [t('status.unknown'), 'unknown'];
  return [t('status.steady'), 'steady'];
}

/**
 * Upgrade recommendation for one entry: `[label, tone, explanation]`.
 *
 * Tools keep the dashboard port, check order included: version-line anomaly,
 * unknown target, no update, unfinished impact check, declared conflicts,
 * uncertain dependencies, operational review, big-jump / dependents review, and
 * finally the "safe to update" advice. Dependencies without `outdated` are never
 * reported as a plain "updated"; they resolve to {@link DEP_REVIEW_LABEL} or a
 * more specific review/blocked branch, so the pair「有可用更新 + 无法判断」cannot
 * appear on the same card (CONTRACT.md §v2.3).
 *
 * @param item - one report entry (may be null).
 * @param kind - KIND_TOOL or KIND_DEP.
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns tuple of label, tone token and the one-sentence rationale.
 */
export function recommendationFor(item, kind, dict) {
  const t = toTranslate(dict);
  const tool = asRecord(item);
  const impact = asRecord(tool.impact);
  const checked = isImpactChecked(tool);
  const dependents = asArray(impact.dependents).length;
  const indirect = asArray(impact.indirect).length;
  const conflicts = asArray(impact.conflicts).length;
  const uncertain = asArray(impact.uncertain).length;
  const scope = typeof impact.scope === 'string' ? impact.scope : '';
  const pythonScope = scope.startsWith('当前 Python');

  if (candidateBelowCurrent(tool)) return [t('rec.blocked'), 'blocked', t('rec.why.anomaly')];
  if (kind === KIND_DEP && tool.outdated == null) {
    if (!tool.latest) return [t('rec.unknown'), 'unknown', t('rec.why.unknown')];
    if (!checked) return [t('rec.impactPending'), 'review', t('rec.why.depImpactPending')];
    if (conflicts) return [t('rec.blocked'), 'blocked', t('rec.why.conflicts', { count: conflicts })];
    if (uncertain) return [t('rec.manualReview'), 'review', t('rec.why.uncertain')];
    return [t('rec.depReview'), 'review', t('rec.why.depReview')];
  }
  if (tool.outdated == null || !tool.latest) return [t('rec.unknown'), 'unknown', t('rec.why.unknown')];
  if (tool.outdated === false) return [t('rec.noUpdate'), 'steady', t('rec.why.noUpdate')];
  if (!checked) return [t('rec.impactPending'), 'review', t('rec.why.toolImpactPending')];
  if (conflicts) return [t('rec.blocked'), 'blocked', t('rec.why.conflicts', { count: conflicts })];
  if (uncertain) return [t('rec.manualReview'), 'review', t('rec.why.uncertain')];
  if (impact.operational_review) return [t('rec.compat'), 'review', String(impact.operational_review)];
  if (kind === KIND_DEP && (dependents || indirect)) return [t('rec.manualReview'), 'review', t('rec.why.sharedDep')];
  if (tool.major_jump && (dependents || indirect)) return [t('rec.compat'), 'review', t('rec.why.majorJumpDependents')];
  if (tool.major_jump) return [t('rec.compat'), 'review', t('rec.why.majorJump')];
  if ((dependents || indirect) && !pythonScope) return [t('rec.compat'), 'review', t('rec.why.dependents')];
  const scopeLabel = pythonScope ? t('rec.scope.python') : t('rec.scope.checked');
  return [t('rec.recommended'), 'recommended', (dependents || indirect)
    ? t('rec.why.recommendedDependents', { scope: scopeLabel })
    : `${t('rec.why.recommended', { scope: scopeLabel })}${tool.major_jump ? t('rec.why.recommendedMajor') : ''}`];
}

/**
 * Impact block for one entry, as plain data (the dashboard builds DOM here).
 *
 * @param item - one report entry (may be null).
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns `{checked, scope, counts, entries, hasEntries}`; `entries` carries
 *   `{text, tone}` where tone is `conflict`, `indirect`, `uncertain` or `plain`.
 */
export function impactView(item, dict) {
  const t = toTranslate(dict);
  const tool = asRecord(item);
  const impact = asRecord(tool.impact);
  const counts = {
    dependents: asArray(impact.dependents).length,
    indirect: asArray(impact.indirect).length,
    uncertain: asArray(impact.uncertain).length,
  };
  if (!isImpactChecked(tool)) {
    return { checked: false, scope: null, counts, entries: [], hasEntries: false };
  }
  const conflictKeys = new Set(asArray(impact.conflicts)
    .map((entry) => asRecord(entry))
    .map((entry) => `${entry.name}\u0000${entry.requirement}`));
  const entries = [];
  for (const raw of asArray(impact.dependents)) {
    const entry = asRecord(raw);
    const conflict = conflictKeys.has(`${entry.name}\u0000${entry.requirement}`);
    entries.push({
      tone: conflict ? 'conflict' : 'plain',
      text: `${entry.name ?? t('impact.unknownDep')}${entry.version ? ` ${entry.version}` : ''}${entry.requirement ? ` · ${entry.requirement}` : ''}${conflict ? t('impact.conflictSuffix') : ''}`,
    });
  }
  for (const raw of asArray(impact.indirect)) {
    const entry = asRecord(raw);
    entries.push({ tone: 'indirect', text: `${entry.name ?? t('impact.unknownDep')}${entry.version ? ` ${entry.version}` : ''}${t('impact.indirectSuffix')}` });
  }
  for (const raw of asArray(impact.uncertain)) {
    const entry = asRecord(raw);
    entries.push({
      tone: 'uncertain',
      text: `${entry.name ?? t('impact.unknownDep')}${entry.requirement ? ` · ${entry.requirement}` : ''}${t('impact.uncertainSuffix', { reason: entry.reason || t('impact.uncertainFallback') })}`,
    });
  }
  return {
    checked: true,
    scope: typeof impact.scope === 'string' && impact.scope ? impact.scope : null,
    counts,
    entries,
    hasEntries: entries.length > 0,
  };
}

/**
 * Tool-layer predicate shared by the five summary counters and the summary-card
 * filter (CONTRACT.md §v2.8).
 *
 * This single function is what guarantees that a card's number equals the number
 * of tools that card filters to: {@link summarize} counts with it and the panel
 * filters with it. Conditions must not be duplicated anywhere else.
 *
 * @param item - one tool entry (anything; null tolerated).
 * @param field - summary counter field (`toolCount` clears the filter).
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns whether the tool belongs to that summary bucket.
 */
export function toolMatchesSummaryFilter(item, field, dict) {
  switch (field) {
    case 'updateCount':
      return ['update', 'review'].includes(statusFor(item, KIND_TOOL, dict)[1]);
    case 'unknownCount':
      return ['unknown', 'anomaly'].includes(statusFor(item, KIND_TOOL, dict)[1]);
    case 'recommendedCount':
      return recommendationFor(item, KIND_TOOL, dict)[1] === 'recommended';
    case 'reviewCount':
      return ['review', 'blocked'].includes(recommendationFor(item, KIND_TOOL, dict)[1]);
    case 'toolCount':
    default:
      return true;
  }
}

/**
 * Group a report into the five ordered ecosystem blocks, each with its tool and
 * dependency layers. Managers the report does not carry, or that hold nothing,
 * are skipped exactly like the dashboard's `renderReport`.
 *
 * @param report - the Host report (anything; null tolerated).
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns blocks `{key, title, tools, deps, updateCount}`; `updateCount`
 *   counts tools whose status tone is `update`, so the per-block badges sum to
 *   the top-level 「有可用更新」 counter (dashboard parity: tools only).
 */
export function groupReport(report, dict) {
  const t = toTranslate(dict);
  const managers = asRecord(asRecord(report).managers);
  const blocks = [];
  for (const spec of MANAGERS) {
    const manager = managers[spec.key];
    if (!manager || typeof manager !== 'object') continue;
    const tools = asArray(manager.tools);
    const deps = asArray(manager.deps);
    if (!tools.length && !deps.length) continue;
    let updateCount = 0;
    for (const tool of tools) {
      if (toolMatchesSummaryFilter(tool, 'updateCount', t)) updateCount += 1;
    }
    blocks.push({ key: spec.key, title: managerTitle(spec.key, t), tools, deps, updateCount });
  }
  return blocks;
}

/**
 * The five dashboard counters (tool layer only), counted through
 * {@link toolMatchesSummaryFilter} so the summary cards and the card-triggered
 * filter can never drift apart (CONTRACT.md §v2.8). Plus dependency-layer totals:
 * `depCount`, `conflictCount` (deps whose `impact.conflicts` is non-empty) and
 * `uncertainCount` (deps whose `impact.uncertain` is non-empty). The dependency
 * numbers are additive and do not change the v1 counter semantics
 * (CONTRACT.md §v2.2/§v2.3).
 *
 * @param report - the Host report (anything; null tolerated).
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns counters and `blocks`.
 */
export function summarize(report, dict) {
  const t = toTranslate(dict);
  let toolCount = 0;
  let updateCount = 0;
  let unknownCount = 0;
  let recommendedCount = 0;
  let reviewCount = 0;
  let depCount = 0;
  let conflictCount = 0;
  let uncertainCount = 0;
  const blocks = groupReport(report, t);
  for (const block of blocks) {
    for (const tool of block.tools) {
      toolCount += 1;
      for (const field of ['updateCount', 'unknownCount', 'recommendedCount', 'reviewCount']) {
        if (!toolMatchesSummaryFilter(tool, field, t)) continue;
        if (field === 'updateCount') updateCount += 1;
        else if (field === 'unknownCount') unknownCount += 1;
        else if (field === 'recommendedCount') recommendedCount += 1;
        else reviewCount += 1;
      }
    }
    for (const dep of block.deps) {
      depCount += 1;
      const impact = asRecord(asRecord(dep).impact);
      if (asArray(impact.conflicts).length) conflictCount += 1;
      if (asArray(impact.uncertain).length) uncertainCount += 1;
    }
  }
  return { toolCount, updateCount, unknownCount, recommendedCount, reviewCount, depCount, conflictCount, uncertainCount, blocks };
}

/** Skipped-check labels from the report, as a flat string array. */
export function skippedChecks(report) {
  return asArray(asRecord(report).skipped).filter((entry) => typeof entry === 'string' && entry);
}

/* ------------------------------------------------------------- degraded -- */

/**
 * Human labels for the Host's `degraded[].reason` values (CONTRACT.md §v2.9).
 * Unknown reasons are rendered verbatim; the labels are presentation only.
 */
export const DEGRADED_REASON_LABELS = {
  'latest-unchecked': ZH['degraded.reason.latest-unchecked'],
  'dependency-unchecked': ZH['degraded.reason.dependency-unchecked'],
  'empty-coverage': ZH['degraded.reason.empty-coverage'],
  skipped: ZH['degraded.reason.skipped'],
  unknown: ZH['degraded.reason.unknown'],
};

/** Ecosystem aliases used to match `degraded[].manager` to a report block key. */
const MANAGER_ALIASES = {
  homebrew: ['homebrew', 'brew'],
  npm_global: ['npmglobal', 'npm', 'npm全局'],
  python_pip: ['pythonpip', 'python', 'pip'],
  rust_bun_uv: ['rustbunuv', 'rust', 'bun', 'uv'],
  self_updating: ['selfupdating', 'selfupdate', '独立更新工具', '独立更新'],
};

/** Lowercased, punctuation-free manager token (`Python / pip` -> `pythonpip`). */
function managerToken(value) {
  if (typeof value !== 'string' || !value) return '';
  return value
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[^a-z0-9\u4e00-\u9fa5]/g, '');
}

/** Text of a possibly missing degraded field, or null. */
function degradedText(value) {
  if (typeof value === 'string' && value) return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

/**
 * Readable label for the Host's degraded reason code.
 *
 * @param reason - reason code (`latest-unchecked`, `skipped`, ...).
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns the label, the raw reason for unknown codes, or `未完成核对`.
 */
export function degradedReasonLabel(reason, dict) {
  const t = toTranslate(dict);
  if (typeof reason !== 'string' || !reason) return t('degraded.reason.unknown');
  return Object.prototype.hasOwnProperty.call(DEGRADED_REASON_LABELS, reason)
    ? t(`degraded.reason.${reason}`)
    : reason;
}

/**
 * Whether a Host `degraded[].manager` value refers to one ecosystem block.
 *
 * The Host emits report keys (`python_pip`) for most reasons, but skipped
 * entries carry the ecosystem name before the colon (`Python/pip: ...`), so the
 * match is tolerant over keys, titles and a small alias table.
 *
 * @param manager - the degraded manager value (anything).
 * @param blockKey - one of the MANAGERS keys.
 * @returns whether the block is affected.
 */
export function degradedManagerMatches(manager, blockKey) {
  const token = managerToken(manager);
  if (!token) return false;
  const spec = MANAGERS.find((entrySpec) => entrySpec.key === blockKey);
  if (!spec) return false;
  const candidates = [
    ...(MANAGER_ALIASES[blockKey] || []),
    managerToken(spec.title),
    managerToken(blockKey),
  ].filter(Boolean);
  return candidates.some((candidate) => token === candidate || token.includes(candidate) || candidate.includes(token));
}

/**
 * Readable ecosystem label for a Host `degraded[].manager` value.
 *
 * @param manager - the degraded manager value (anything).
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns the report block title when it matches, else the raw value/未知生态.
 */
export function degradedManagerLabel(manager, dict) {
  const t = toTranslate(dict);
  for (const spec of MANAGERS) {
    if (degradedManagerMatches(manager, spec.key)) return managerTitle(spec.key, t);
  }
  if (manager === 'unknown') return t('degraded.manager.unknown');
  if (typeof manager === 'string' && manager) return manager;
  return t('degraded.manager.unknown');
}

/**
 * Normalize one Host degraded entry (anything) into a display record.
 *
 * @param entry - string or `{manager, reason, detail}` (missing/torn tolerated).
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns `{manager, reason, reasonLabel, detail}` or null when unusable.
 */
export function normalizeDegradedEntry(entry, dict) {
  const t = toTranslate(dict);
  if (entry == null) return null;
  if (typeof entry === 'string' && entry) {
    return {
      manager: 'unknown',
      reason: 'skipped',
      reasonLabel: t('degraded.reason.skipped'),
      detail: entry,
    };
  }
  if (typeof entry !== 'object' || Array.isArray(entry)) return null;
  const manager = degradedText(entry.manager) || 'unknown';
  const reason = degradedText(entry.reason) || 'unknown';
  const detail = degradedText(entry.detail) || degradedText(entry.message) || degradedText(entry.detailText) || '';
  return { manager, reason, reasonLabel: degradedReasonLabel(reason, t), detail };
}

/**
 * Normalize a Host degraded array, dropping unusable entries and duplicates.
 *
 * @param value - the Host `degraded` field (any type).
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns normalized entries, never null.
 */
export function normalizeDegraded(value, dict) {
  const t = toTranslate(dict);
  const entries = [];
  const seen = new Set();
  for (const raw of asArray(value)) {
    const entry = normalizeDegradedEntry(raw, t);
    if (!entry) continue;
    const key = `${entry.manager}\u0000${entry.reason}\u0000${entry.detail}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push(entry);
  }
  return entries;
}

/** The ecosystem name before the first colon in a skipped line, or unknown. */
function skippedManagerOf(text) {
  if (typeof text !== 'string' || !text) return 'unknown';
  const head = text.split(/[:：]/)[0].trim();
  if (!head || head === text.trim()) return 'unknown';
  return head;
}

/**
 * Entries for the panel's degraded banner (CONTRACT.md §v2.9).
 *
 * Host-provided `degraded` entries are used as-is; a report's `skipped` lines
 * are also surfaced as `skipped` entries, deduplicated against Host entries that
 * already describe the same line (the panel keeps its separate 「未检查」 line).
 *
 * @param report - the Host report (anything; null tolerated).
 * @param extraDegraded - the Host degraded array from the response/summary.
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns normalized, deduplicated entries.
 */
export function degradedBannerEntries(report, extraDegraded, dict) {
  const t = toTranslate(dict);
  const merged = normalizeDegraded([...normalizeDegraded(extraDegraded, t), ...normalizeDegraded(asRecord(report).degraded, t)], t);
  for (const text of skippedChecks(report)) {
    const covered = merged.some((entry) => entry.reason === 'skipped'
      && entry.detail
      && (entry.detail === text || entry.detail.includes(text) || text.includes(entry.detail)));
    if (covered) continue;
    merged.push({
      manager: skippedManagerOf(text),
      reason: 'skipped',
      reasonLabel: t('degraded.reason.skipped'),
      detail: text,
    });
  }
  return normalizeDegraded(merged, t);
}

/**
 * The degraded entries that affect one ecosystem block.
 *
 * @param entries - normalized entries (anything; null tolerated).
 * @param block - a block from {@link groupReport}.
 * @returns the entries whose manager matches that block.
 */
export function degradedEntriesForBlock(entries, block) {
  const key = block && typeof block === 'object' ? block.key : null;
  if (!key) return [];
  return asArray(entries).filter((entry) => entry && degradedManagerMatches(entry.manager, key));
}

/**
 * Normalize `/snapshot.degradedRun` (CONTRACT.md §v2.9).
 *
 * @param value - `{checkedAt, degraded}` or anything.
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns `{checkedAt, degraded, mode, elapsedMs}` or null.
 */
export function normalizeDegradedRun(value, dict) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = asRecord(value);
  const degraded = normalizeDegraded(record.degraded, dict);
  const checkedAt = typeof record.checkedAt === 'string' && record.checkedAt ? record.checkedAt : null;
  if (!degraded.length && !checkedAt) return null;
  return {
    checkedAt,
    degraded,
    mode: typeof record.mode === 'string' && record.mode ? record.mode : null,
    elapsedMs: typeof record.elapsedMs === 'number' && Number.isFinite(record.elapsedMs) ? record.elapsedMs : null,
  };
}

/**
 * Localized report timestamp, or a stable placeholder for missing/bad input.
 *
 * @param value - ISO-ish timestamp.
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns display string, never empty.
 */
export function formatTimestamp(value, dict) {
  const t = toTranslate(dict);
  if (value == null || value === '') return t('format.timeUnknown');
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return t('format.timeUnknown');
  try {
    return date.toLocaleString(t('format.localeTag'));
  } catch {
    return date.toISOString();
  }
}

/**
 * Human duration for `elapsed_ms` / the live wait counter.
 *
 * @param ms - milliseconds (anything; null tolerated).
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns display string, never empty.
 */
export function formatDuration(ms, dict) {
  const t = toTranslate(dict);
  if (ms == null || ms === '') return t('format.durationUnknown');
  const value = Number(ms);
  if (!Number.isFinite(value) || value < 0) return t('format.durationUnknown');
  if (value < 1000) return t('format.ms', { value: Math.round(value) });
  const seconds = value / 1000;
  if (seconds < 60) return t('format.seconds', { value: seconds.toFixed(1) });
  const minutes = Math.floor(seconds / 60);
  const rest = Math.round(seconds - minutes * 60);
  return t('format.minutes', { minutes, seconds: rest });
}

/**
 * Relative freshness label for the last diagnosis (CONTRACT.md §v2.3).
 *
 * @param value - ISO timestamp (or anything; null tolerated).
 * @param now - epoch milliseconds to compare against (defaults to `Date.now()`).
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns `刚刚` / `N 分钟前` / `N 小时前` / `N 天前` / `时间未知`.
 */
export function relativeTime(value, now = Date.now(), dict) {
  const t = toTranslate(dict);
  if (value == null || value === '') return t('format.timeUnknown');
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return t('format.timeUnknown');
  const nowMs = Number(now);
  if (!Number.isFinite(nowMs)) return t('format.timeUnknown');
  const diff = nowMs - date.getTime();
  if (diff <= 45 * 1000) return t('format.justNow');
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return t('format.minutesAgo', { count: Math.max(1, minutes) });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t('format.hoursAgo', { count: hours });
  return t('format.daysAgo', { count: Math.floor(hours / 24) });
}

/**
 * Age of a timestamp in milliseconds, or null when unknown.
 *
 * @param value - ISO timestamp.
 * @param now - epoch milliseconds (defaults to `Date.now()`).
 * @returns non-negative milliseconds or null.
 */
export function timestampAgeMs(value, now = Date.now()) {
  if (value == null || value === '') return null;
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return null;
  return Math.max(0, Number(now) - time);
}

/**
 * Whether a snapshot age exceeds the Host's TTL.
 *
 * @param ageMs - snapshot age in milliseconds (null tolerated).
 * @param ttlMs - cache TTL in milliseconds (null tolerated).
 * @returns whether the data should be treated as stale.
 */
export function isStale(ageMs, ttlMs) {
  return typeof ageMs === 'number' && Number.isFinite(ageMs)
    && typeof ttlMs === 'number' && Number.isFinite(ttlMs)
    && ttlMs > 0
    && ageMs > ttlMs;
}

/**
 * Report scope, or a placeholder.
 *
 * @param report - the Host report.
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns display string, never empty.
 */
export function formatScope(report, dict) {
  const t = toTranslate(dict);
  const scope = asRecord(report).scope;
  return typeof scope === 'string' && scope ? scope : t('format.scopeUnknown');
}

/**
 * Human label for a check mode.
 *
 * @param mode - `full`, `fast` or anything.
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns `全量档` / `快速档` / null.
 */
export function modeLabel(mode, dict) {
  const t = toTranslate(dict);
  if (!Object.prototype.hasOwnProperty.call(MODE_LABELS, mode)) return null;
  return t(`mode.${mode}`);
}

/**
 * Caveat that must accompany a `fast` result (CONTRACT.md §v2.2: the UI must not
 * present a fast run as a complete update verdict).
 *
 * @param mode - check mode.
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns the caveat sentence, or null for full mode.
 */
export function modeCaveat(mode, dict) {
  const t = toTranslate(dict);
  if (mode !== 'fast') return null;
  return t('mode.caveat.fast');
}

/* ---------------------------------------------------- toolbar (v2.15) -- */

/** Status counters exposed as toolbar status multi-select chips (tool layer only). */
export const STATUS_FILTER_FIELDS = SUMMARY_FIELDS.filter(([field]) => field !== 'toolCount');

/** Toolbar density values (CONTRACT.md §v2.15). */
export const DENSITY_COMPACT = 'compact';
export const DENSITY_STANDARD = 'standard';

/** Toolbar sort values. */
export const SORT_SEVERITY = 'severity';
export const SORT_NAME = 'name';

/** Normalized search needle: trimmed, lowercase, empty when not a string. */
function searchNeedle(query) {
  return typeof query === 'string' ? query.trim().toLowerCase() : '';
}

/** Text of a primitive field for searching (null when not displayable). */
function searchableText(value) {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

/**
 * Toolbar search predicate (CONTRACT.md §v2.15).
 *
 * Matches `name`, `current`, `latest`, `upgrade_cmd`, `note` and
 * `impact.scope`, case-insensitively. An empty query matches everything.
 *
 * @param item - one report entry (anything; null tolerated).
 * @param query - the search text (anything).
 * @returns whether the entry matches.
 */
export function toolMatchesSearch(item, query) {
  const needle = searchNeedle(query);
  if (!needle) return true;
  const tool = asRecord(item);
  const impact = asRecord(tool.impact);
  const fields = [tool.name, tool.current, tool.latest, tool.upgrade_cmd, tool.note, impact.scope];
  return fields.some((value) => {
    const text = searchableText(value);
    return text !== null && text.toLowerCase().includes(needle);
  });
}

/** Recommendation severity ranks used by the toolbar's severity sort. */
const RECOMMENDATION_RANKS = { blocked: 0, review: 1, recommended: 2, unknown: 3, steady: 4 };

/**
 * Severity rank for one tool: lower is more urgent.
 *
 * @param item - one tool entry (anything; null tolerated).
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns 0 (blocked) … 4 (steady).
 */
export function toolSeverityRank(item, dict) {
  const t = toTranslate(dict);
  const [, recommendationTone] = recommendationFor(item, KIND_TOOL, t);
  const [, statusTone] = statusFor(item, KIND_TOOL, t);
  if (statusTone === 'anomaly') return 0;
  if (typeof RECOMMENDATION_RANKS[recommendationTone] === 'number') return RECOMMENDATION_RANKS[recommendationTone];
  return RECOMMENDATION_RANKS.unknown;
}

/** Display name of an entry for name sorting. */
function sortableName(item) {
  const name = asRecord(item).name;
  if (typeof name === 'string' && name) return name;
  if (typeof name === 'number' && Number.isFinite(name)) return String(name);
  return '';
}

/**
 * Sort a tool list for the toolbar (severity or name); stable output.
 *
 * @param tools - tool entries (anything).
 * @param sortBy - SORT_SEVERITY (default) or SORT_NAME.
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns a new sorted array.
 */
export function sortToolItems(tools, sortBy = SORT_SEVERITY, dict) {
  const t = toTranslate(dict);
  const list = asArray(tools).slice();
  const byName = (a, b) => sortableName(a).localeCompare(sortableName(b), 'en', { numeric: true, sensitivity: 'base' });
  if (sortBy === SORT_NAME) return list.sort(byName);
  return list.sort((a, b) => toolSeverityRank(a, t) - toolSeverityRank(b, t) || byName(a, b));
}

/**
 * Whether a tool still needs a human decision (toolbar 「只看可行动」).
 *
 * @param item - one tool entry.
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns true for update/review/anomaly/unknown statuses, false for steady.
 */
export function isActionableTool(item, dict) {
  return statusFor(item, KIND_TOOL, dict)[1] !== 'steady';
}

/**
 * Compose the toolbar filters for the tool layer (CONTRACT.md §v2.15).
 *
 * Conditions are ANDed: summary card bucket, status multi-select (OR inside),
 * 「只看可行动」 and the debounced search. Sorting is applied separately by
 * {@link sortToolItems} so the same pipeline can be asserted in isolation.
 *
 * @param tools - tool entries (anything).
 * @param options - `summaryFilter`, `statuses`, `searchQuery`, `onlyActionable`
 *   and `dict` (dictionary or translate function; defaults to `zh`).
 * @returns filtered tools in their original order.
 */
export function filterToolItems(tools, options = {}) {
  const settings = asRecord(options);
  const t = toTranslate(settings.dict);
  const summaryFilter = typeof settings.summaryFilter === 'string' ? settings.summaryFilter : null;
  const statuses = asArray(settings.statuses).filter((field) => typeof field === 'string');
  const searchQuery = settings.searchQuery;
  const onlyActionable = settings.onlyActionable === true;
  return asArray(tools).filter((tool) => {
    if (summaryFilter && !toolMatchesSummaryFilter(tool, summaryFilter, t)) return false;
    if (statuses.length && !statuses.some((field) => toolMatchesSummaryFilter(tool, field, t))) return false;
    if (onlyActionable && !isActionableTool(tool, t)) return false;
    if (!toolMatchesSearch(tool, searchQuery)) return false;
    return true;
  });
}

/**
 * Compose the toolbar search for the dependency layer.
 *
 * Status counters are tool-only, so dependencies are narrowed by the search
 * only; visibility is controlled by the toolbar's dependency-layer toggle.
 *
 * @param deps - dependency entries (anything).
 * @param options - `searchQuery`.
 * @returns filtered deps in their original order.
 */
export function filterDepItems(deps, options = {}) {
  const searchQuery = asRecord(options).searchQuery;
  return asArray(deps).filter((dep) => toolMatchesSearch(dep, searchQuery));
}

/** Numeric history counter or 0. */
function historyCounter(summary, field) {
  const value = asRecord(summary)[field];
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/**
 * Compare the displayed diagnosis with the previous history entry
 * (CONTRACT.md §v2.15 「与上次相比」).
 *
 * @param entries - `/history.entries` (newest first; anything).
 * @param checkedAt - the displayed report's `checkedAt`, used to find its entry
 *   when the snapshot is older than the newest run (degraded-run protection).
 * @returns `{previousCheckedAt, currentCheckedAt, newUpdates, resolvedUpdates,
 *   newConflicts, resolvedConflicts, changed}` or null when there is no
 *   previous record.
 */
export function historyDiff(entries, checkedAt) {
  const list = asArray(entries).filter((entry) => entry && typeof entry === 'object' && !Array.isArray(entry));
  if (list.length < 2) return null;
  let currentIndex = 0;
  if (typeof checkedAt === 'string' && checkedAt) {
    const found = list.findIndex((entry) => entry.checkedAt === checkedAt);
    if (found >= 0) currentIndex = found;
  }
  const current = list[currentIndex];
  const previous = list[currentIndex + 1];
  if (!previous) return null;
  const currentSummary = asRecord(current.summary);
  const previousSummary = asRecord(previous.summary);
  const newUpdates = Math.max(0, historyCounter(currentSummary, 'updateCount') - historyCounter(previousSummary, 'updateCount'));
  const resolvedUpdates = Math.max(0, historyCounter(previousSummary, 'updateCount') - historyCounter(currentSummary, 'updateCount'));
  const newConflicts = Math.max(0, historyCounter(currentSummary, 'conflictCount') - historyCounter(previousSummary, 'conflictCount'));
  const resolvedConflicts = Math.max(0, historyCounter(previousSummary, 'conflictCount') - historyCounter(currentSummary, 'conflictCount'));
  return {
    previousCheckedAt: typeof previous.checkedAt === 'string' ? previous.checkedAt : null,
    currentCheckedAt: typeof current.checkedAt === 'string' ? current.checkedAt : null,
    newUpdates,
    resolvedUpdates,
    newConflicts,
    resolvedConflicts,
    changed: newUpdates + resolvedUpdates + newConflicts + resolvedConflicts > 0,
  };
}
