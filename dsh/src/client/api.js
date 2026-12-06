/**
 * HTTP client for the CLI Doctor Host half.
 *
 * Both halves of the contract meet here: the Host mounts a prefix route under
 * `/api/cli-doctor` (CONTRACT.md §2, §v2.1) and this module is the only place
 * the browser half talks to it (CONTRACT.md §1 §3.4). Requests are same-origin
 * relative paths, so the desktop shell's panel-forwarding (which rewrites the
 * origin but keeps the path) works unchanged.
 *
 * v2 adds the read-only state routes — `/snapshot`, `/status`, `/check/cancel` —
 * and the `mode`/`force` query flags on `/check`. All calls stay read-only: the
 * client never asks the Host to execute an upgrade.
 *
 * Errors are normalized into `CliDoctorRequestError` with a `code` the panel can
 * branch on (`cancelled`, `busy`, `http`, `network`, `malformed`, `no-fetch`,
 * `host`) and a human-readable `message` it can render directly. The message is
 * produced through the injected dictionary (CONTRACT.md §v2.17), and
 * {@link errorMessage} re-derives it for the active locale from the machine
 * fields the error carries (`code`, `status`, `hostCode`, `variant`, `detail`).
 *
 * @module dsh-cli-doctor/client/api
 */
import { ZH, toTranslate } from './locale.js';

/** Route that runs a read-only diagnosis. */
export const CHECK_ENDPOINT = '/api/cli-doctor/check';
/** Route that reports plugin version and busy state. */
export const HEALTH_ENDPOINT = '/api/cli-doctor/health';
/** Route that returns the cached last diagnosis (summary, full report on demand). */
export const SNAPSHOT_ENDPOINT = '/api/cli-doctor/snapshot';
/** Route that reports the in-flight run and the cache policy. */
export const STATUS_ENDPOINT = '/api/cli-doctor/status';
/** Route that returns the recent run summaries (newest first; CONTRACT.md §v2.1). */
export const HISTORY_ENDPOINT = '/api/cli-doctor/history';
/** Route that cancels the in-flight run. */
export const CANCEL_ENDPOINT = '/api/cli-doctor/check/cancel';

/** Normalized request failure surfaced to the panel. */
export class CliDoctorRequestError extends Error {
  /**
   * @param message - user-facing reason.
   * @param options - `code` (machine branch), `status` (HTTP status if any),
   *   `hostCode` (the Host's own `error` short code, verbatim), `variant`
   *   (`check` | `cancel`, for the two malformed-payload sentences) and `detail`
   *   (the underlying transport text, for the network sentence).
   */
  constructor(message, options = {}) {
    super(message);
    this.name = 'CliDoctorRequestError';
    this.code = options.code || 'error';
    this.status = typeof options.status === 'number' ? options.status : null;
    this.hostCode = typeof options.hostCode === 'string' && options.hostCode ? options.hostCode : null;
    this.variant = typeof options.variant === 'string' && options.variant ? options.variant : null;
    this.detail = typeof options.detail === 'string' && options.detail ? options.detail : null;
  }
}

/** The fetch implementation to use: an explicit override, else the global one. */
function resolveFetch(override) {
  if (typeof override === 'function') return override;
  const impl = globalThis.fetch;
  if (typeof impl !== 'function') {
    throw new CliDoctorRequestError(ZH['error.noFetch'], { code: 'no-fetch' });
  }
  return impl;
}

/** Best-effort JSON body read; a body that is not JSON becomes null. */
async function readJson(response) {
  if (!response || typeof response.json !== 'function') return null;
  try {
    const payload = await response.json();
    return payload && typeof payload === 'object' ? payload : null;
  } catch {
    return null;
  }
}

/** Short readable form of an arbitrary thrown value. */
function errorText(error) {
  if (error && typeof error.message === 'string' && error.message) return error.message;
  return String(error);
}

/**
 * Readable copy for the Host's stable short error codes (Lead-provided table,
 * CONTRACT.md §2 does not enumerate them; §v2.1 adds `cancelled`).
 *
 * The values are the built-in Chinese dictionary's `error.host.*` entries, so
 * the table and the dictionary can never drift apart.
 */
export const HOST_ERROR_TEXT = {
  forbidden: ZH['error.host.forbidden'],
  method: ZH['error.host.method'],
  'not-found': ZH['error.host.not-found'],
  busy: ZH['error.host.busy'],
  cancelled: ZH['error.host.cancelled'],
  timeout: ZH['error.host.timeout'],
  'output-too-large': ZH['error.host.output-too-large'],
  'invalid-json': ZH['error.host.invalid-json'],
  'spawn-error': ZH['error.host.spawn-error'],
};

/**
 * Map an HTTP failure onto a readable sentence.
 *
 * The Host's `error` code wins over the HTTP status; a code this plugin does not
 * know is shown verbatim instead of being swallowed. With no code at all the
 * status decides.
 *
 * @param status - HTTP status (0 when unknown).
 * @param reason - the Host's `error` field, when present.
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns user-facing message.
 */
export function failureMessage(status, reason, dict) {
  const t = toTranslate(dict);
  const code = typeof reason === 'string' ? reason.trim() : '';
  if (code && Object.prototype.hasOwnProperty.call(HOST_ERROR_TEXT, code)) return t(`error.host.${code}`);
  if (/^exit-\d+$/.test(code)) return t('error.exit', { code: code.slice('exit-'.length) });
  if (/^signal-[A-Za-z0-9]+$/.test(code)) return t('error.signal', { signal: code.slice('signal-'.length) });
  if (code) return t('error.hostCode', { code });
  if (status === 409) return t('error.host.busy');
  if (status === 403) return t('error.host.forbidden');
  if (status === 404) return t('error.host.not-found');
  if (status === 405) return t('error.host.method');
  if (status >= 500) return t('error.http.internal');
  if (status > 0) return t('error.http.status', { status });
  return t('error.http.generic');
}

/**
 * Re-derive one normalized failure's sentence for the active locale.
 *
 * The panel renders this instead of the message captured when the request
 * failed, so a language switch re-words an error that is already on screen.
 * Anything this plugin cannot re-derive falls back to the captured message.
 *
 * @param error - a `CliDoctorRequestError`, a store error record, or anything.
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns user-facing message, never empty.
 */
export function errorMessage(error, dict) {
  const t = toTranslate(dict);
  const record = error && typeof error === 'object' ? error : null;
  if (!record) return String(error ?? '');
  const code = typeof record.code === 'string' ? record.code : null;
  const status = typeof record.status === 'number' && Number.isFinite(record.status) ? record.status : 0;
  const hostCode = typeof record.hostCode === 'string' && record.hostCode ? record.hostCode : null;
  if (code === 'host' || code === 'http' || hostCode) return failureMessage(status, hostCode, t);
  if (code === 'network') return t('error.network', { detail: record.detail || record.message || '' });
  if (code === 'no-fetch') return t('error.noFetch');
  if (code === 'malformed') return record.variant === 'cancel' ? t('error.malformedCancel') : t('error.malformed');
  if (typeof record.message === 'string' && record.message) return record.message;
  return String(record);
}

/** Machine branch for a failure: `cancelled`/`busy`/`host`/`http`. */
function failureCode(status, reason) {
  const code = typeof reason === 'string' ? reason.trim() : '';
  if (code === 'cancelled') return 'cancelled';
  if (status === 409 || code === 'busy') return 'busy';
  return code ? 'host' : 'http';
}

/** `{ok:false,error}` envelope failure, normalized. */
function envelopeError(payload, status) {
  const reason = payload ? payload.error : null;
  return new CliDoctorRequestError(failureMessage(status, reason), {
    code: failureCode(status, reason),
    status,
    hostCode: typeof reason === 'string' ? reason : null,
  });
}
/** Finite positive number or null. */
function finiteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Run one diagnosis.
 *
 * @param options - `signal` (AbortSignal), `fetch` (test/override seam), `mode`
 *   (`full`|`fast`, CONTRACT.md §v2.1; omitted = Host default) and `force`
 *   (`0` reuses a fresh Host snapshot, `1` always runs; omitted = Host default).
 * @returns `{report, checkedAt, mode, elapsedMs, cache, shared, degraded,
 *   degradedCount}` with the Host's check.js JSON plus its degraded metadata
 *   (CONTRACT.md §v2.9).
 * @throws {CliDoctorRequestError} normalized failure; `AbortError` is rethrown
 *   untouched.
 */
export async function checkStatus(options = {}) {
  const send = resolveFetch(options.fetch);
  const params = [];
  if (options.mode === 'fast' || options.mode === 'full') params.push(`mode=${options.mode}`);
  if (options.force === 0 || options.force === false) params.push('force=0');
  else if (options.force === 1 || options.force === true) params.push('force=1');
  const url = params.length ? `${CHECK_ENDPOINT}?${params.join('&')}` : CHECK_ENDPOINT;
  let response;
  try {
    response = await send(url, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      signal: options.signal,
    });
  } catch (error) {
    if (error && error.name === 'AbortError') throw error;
    throw new CliDoctorRequestError(ZH['error.network'].replace('{detail}', errorText(error)), {
      code: 'network',
      detail: errorText(error),
    });
  }
  const payload = await readJson(response);
  const status = response && typeof response.status === 'number' ? response.status : 0;
  if (response && response.ok === false) throw envelopeError(payload, status);
  if (payload && payload.ok === false) throw envelopeError(payload, status);
  const report = payload ? payload.report : null;
  if (!report || typeof report !== 'object' || Array.isArray(report)) {
    throw new CliDoctorRequestError(ZH['error.malformed'], { code: 'malformed', status, variant: 'check' });
  }
  return {
    report,
    checkedAt: payload && typeof payload.checkedAt === 'string' ? payload.checkedAt : null,
    mode: payload && typeof payload.mode === 'string' && payload.mode ? payload.mode : null,
    elapsedMs: payload ? finiteNumber(payload.elapsedMs) : null,
    cache: payload && typeof payload.cache === 'string' && payload.cache ? payload.cache : null,
    shared: Boolean(payload && payload.shared === true),
    degraded: payload && Array.isArray(payload.degraded) ? payload.degraded : [],
    degradedCount: payload ? finiteNumber(payload.degradedCount) : null,
  };
}

/**
 * Read the cached last diagnosis. Never throws: a panel must render even when
 * the Host half is missing.
 *
 * `options.full` decides whether the 150 KB report body rides along
 * (CONTRACT.md §v2.14): the panel asks for `full=1` (the default, so the panel
 * behaviour is unchanged), while the sidebar badge probes the summary only —
 * plain `GET /snapshot`, no `full=1`.
 *
 * @param options - `full` (default `true`), `signal` and `fetch` seams.
 * @returns `{snapshot, busy, cache, degradedRun}` or null when unavailable. The
 *   snapshot body (including `summary.degraded`/`summary.degradedCount`) is
 *   returned untouched, and `degradedRun` mirrors CONTRACT.md §v2.9.
 */
export async function fetchSnapshot(options = {}) {
  let send;
  try {
    send = resolveFetch(options.fetch);
  } catch {
    return null;
  }
  const full = !(options && options.full === false);
  const url = full ? `${SNAPSHOT_ENDPOINT}?full=1` : SNAPSHOT_ENDPOINT;
  try {
    const response = await send(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: options.signal,
    });
    if (response && response.ok === false) return null;
    const payload = await readJson(response);
    if (!payload || payload.ok === false) return null;
    const snapshot = payload.snapshot && typeof payload.snapshot === 'object' && !Array.isArray(payload.snapshot)
      ? payload.snapshot
      : null;
    const cache = payload.cache && typeof payload.cache === 'object' ? payload.cache : null;
    const degradedRun = payload.degradedRun && typeof payload.degradedRun === 'object' && !Array.isArray(payload.degradedRun)
      ? payload.degradedRun
      : null;
    return {
      snapshot,
      busy: payload.busy === true,
      cache: cache
        ? {
          ttlMs: finiteNumber(cache.ttlMs),
          autoCheck: cache.autoCheck !== false,
        }
        : null,
      degradedRun,
    };
  } catch {
    return null;
  }
}

/**
 * Read the in-flight run and cache policy (`GET /status`). Never throws.
 *
 * @param options - `signal` and `fetch` seams.
 * @returns `{busy, running, lastCheck, cache}` or null when unavailable.
 */
export async function fetchStatus(options = {}) {
  let send;
  try {
    send = resolveFetch(options.fetch);
  } catch {
    return null;
  }
  try {
    const response = await send(STATUS_ENDPOINT, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: options.signal,
    });
    if (response && response.ok === false) return null;
    const payload = await readJson(response);
    if (!payload || payload.ok === false) return null;
    const running = payload.running && typeof payload.running === 'object' && !Array.isArray(payload.running)
      ? payload.running
      : null;
    const lastCheck = payload.lastCheck && typeof payload.lastCheck === 'object' ? payload.lastCheck : null;
    const cache = payload.cache && typeof payload.cache === 'object' ? payload.cache : null;
    return {
      busy: payload.busy === true,
      running,
      lastCheck,
      cache,
    };
  } catch {
    return null;
  }
}

/**
 * Read the recent run summaries (`GET /history?limit=N`, CONTRACT.md §v2.1).
 * Never throws: the history diff is optional and must not block the panel.
 *
 * @param options - `limit` (defaults to 2), `signal` and `fetch` seams.
 * @returns `{entries}` (newest first) or null when unavailable.
 */
export async function fetchHistory(options = {}) {
  let send;
  try {
    send = resolveFetch(options.fetch);
  } catch {
    return null;
  }
  try {
    const requested = finiteNumber(options.limit);
    const limit = requested === null ? 2 : Math.max(1, Math.min(100, Math.floor(requested)));
    const response = await send(`${HISTORY_ENDPOINT}?limit=${limit}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: options.signal,
    });
    if (response && response.ok === false) return null;
    const payload = await readJson(response);
    if (!payload || payload.ok === false) return null;
    const entries = Array.isArray(payload.entries)
      ? payload.entries.filter((entry) => entry && typeof entry === 'object' && !Array.isArray(entry))
      : [];
    return { entries };
  } catch {
    return null;
  }
}

/**
 * Cancel the in-flight run (`POST /check/cancel`, CONTRACT.md §v2.1). A Host
 * without the route (older version) fails with a normalized `not-found` error;
 * the store reports that instead of pretending the run stopped.
 *
 * @param options - `signal` and `fetch` seams.
 * @returns `{cancelled}` — false when the Host had nothing to cancel.
 * @throws {CliDoctorRequestError} normalized failure.
 */
export async function cancelCheck(options = {}) {
  const send = resolveFetch(options.fetch);
  let response;
  try {
    response = await send(CANCEL_ENDPOINT, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      signal: options.signal,
    });
  } catch (error) {
    if (error && error.name === 'AbortError') throw error;
    throw new CliDoctorRequestError(ZH['error.network'].replace('{detail}', errorText(error)), {
      code: 'network',
      detail: errorText(error),
    });
  }
  const payload = await readJson(response);
  const status = response && typeof response.status === 'number' ? response.status : 0;
  if (response && response.ok === false) throw envelopeError(payload, status);
  if (payload && payload.ok === false) throw envelopeError(payload, status);
  if (!payload) {
    throw new CliDoctorRequestError(ZH['error.malformedCancel'], { code: 'malformed', status, variant: 'cancel' });
  }
  return { cancelled: payload.cancelled === true };
}

/**
 * Read the Host's health/version info. Never throws: the panel must render even
 * when the Host half is missing or the request fails.
 *
 * @param options - `signal` (AbortSignal) and `fetch` (test/override seam).
 * @returns `{ok, version, busy}` or null when unavailable.
 */
export async function fetchHealth(options = {}) {
  let send;
  try {
    send = resolveFetch(options.fetch);
  } catch {
    return null;
  }
  try {
    const response = await send(HEALTH_ENDPOINT, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: options.signal,
    });
    const payload = await readJson(response);
    if (!payload) return null;
    return {
      ok: payload.ok === true,
      version: typeof payload.version === 'string' && payload.version ? payload.version : null,
      busy: payload.busy === true,
    };
  } catch {
    return null;
  }
}
