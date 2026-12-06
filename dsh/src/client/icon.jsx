/**
 * The sidebar glyph for the CLI Doctor panel row, with the N2 badge.
 *
 * The shell owns the row box, label, tooltip and highlight; this component draws
 * only the glyph plus its own badge, at the size and selection state the shell
 * passes down (CONTRACT.md §3.3). `data-dsh-panel-entry` marks the one glyph DOM
 * node the plugin owns inside the shell-owned row, following the convention the
 * shipped panels use.
 *
 * Badge data (CONTRACT.md §v2.14) comes from exactly two sources:
 *
 *   1. one `GET /snapshot` per mount — **no timer, no polling**;
 *   2. the module store, so a diagnosis the panel finishes updates the badge.
 *
 * The badge is decorative: the same count is readable in the panel's summary
 * area, so it is `aria-hidden` and the row `label` stays the static
 * `CLI Doctor`.
 *
 * @module dsh-cli-doctor/client/icon
 */
import { useEffect, useState } from 'react';
import { fetchSnapshot } from './api.js';
import { getState, subscribe } from './store.js';
import { useTranslate } from './use-translate.js';
import { summarize } from './view.js';

/** Largest count printed verbatim; anything above shows `99+`. */
export const BADGE_MAX = 99;

/** Live badge subscriptions; 0 once every mounted icon has been cleaned up. */
let liveBadgeSubscriptions = 0;

/**
 * How many badge subscriptions are currently live.
 *
 * Diagnostics seam for the tests and for HMR debugging: the icon subscribes to
 * the store inside an effect, so this drops back to 0 when the shell unmounts
 * the row (which is what disposing the plugin registration does).
 *
 * @returns the number of mounted icons still subscribed to the store.
 */
export function activeBadgeSubscriptions() {
  return liveBadgeSubscriptions;
}

/** A finite, non-negative integer, or null. */
function finiteCount(value) {
  const count = Number(value);
  if (!Number.isFinite(count) || count < 0) return null;
  return Math.floor(count);
}

/** Whether a summary/state reports any degraded ecosystem. */
function degradedFlag(count, entries) {
  const numeric = Number(count);
  if (Number.isFinite(numeric) && numeric > 0) return true;
  return Array.isArray(entries) && entries.length > 0;
}

/** Plain-object view of a possibly missing/foreign record. */
function asRecord(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

/** Whether a store state carries a report the badge can summarize. */
function hasReport(state) {
  return asRecord(asRecord(state) && state.report) !== null;
}

/**
 * The text a count renders as (`99+` above {@link BADGE_MAX}).
 *
 * @param count - the raw counter.
 * @returns the badge text, or null when the count is not usable.
 */
export function formatBadgeCount(count) {
  const value = finiteCount(count);
  if (value === null) return null;
  return value > BADGE_MAX ? `${BADGE_MAX}+` : String(value);
}

/** Build the badge model, or null when it must stay hidden. */
function makeBadge(count, degraded) {
  const text = formatBadgeCount(count);
  if (text === null) return null;
  return { count: finiteCount(count), text, degraded: degraded === true };
}

/**
 * Badge model for one `GET /snapshot` payload.
 *
 * Hidden when there is no snapshot, when the Host reports it as stale, or when
 * `summary.updateCount` is `0` — a `0` badge is noise, not information
 * (CONTRACT.md §v2.14). Otherwise the Host's own `summary.updateCount` is shown
 * and a degraded run is flagged instead of suppressed.
 *
 * @param payload - the `fetchSnapshot()` result (null tolerated).
 * @returns `{count, text, degraded}` or null when the badge stays hidden.
 */
export function badgeFromSnapshot(payload) {
  const snapshot = asRecord(asRecord(payload) && payload.snapshot);
  if (!snapshot || snapshot.stale === true) return null;
  const summary = asRecord(snapshot.summary);
  if (!summary || summary.stale === true) return null;
  const count = finiteCount(summary.updateCount);
  if (count === null || count === 0) return null;
  return makeBadge(count, degradedFlag(summary.degradedCount, summary.degraded));
}

/**
 * Badge model for one store state.
 *
 * Uses the same `summarize()` counter the panel's 「有可用更新」 card shows, so
 * the badge and the panel can never disagree. A zero count stays hidden, exactly
 * like the snapshot probe (CONTRACT.md §v2.14).
 *
 * @param state - a store state (null tolerated).
 * @returns `{count, text, degraded}` or null when the badge stays hidden.
 */
export function badgeFromState(state) {
  const record = asRecord(state);
  if (!record || !hasReport(record) || record.stale === true) return null;
  let count = null;
  try {
    count = finiteCount(summarize(record.report).updateCount);
  } catch {
    count = null;
  }
  if (count === null || count === 0) return null;
  return makeBadge(count, degradedFlag(record.degradedCount, record.degraded));
}

/**
 * Subscribe to the store and probe the snapshot once.
 *
 * The store wins whenever it holds a report — including its own stale verdict,
 * so a stale store never falls back to an older probe — and the one-shot probe
 * only covers the case where the panel has never been opened.
 *
 * @returns the badge model, or null while hidden.
 */
function useBadge() {
  const [badge, setBadge] = useState(() => (hasReport(getState()) ? badgeFromState(getState()) : null));

  useEffect(() => {
    let alive = true;
    let probed = false;
    let probedBadge = null;

    const resolve = () => {
      const state = getState();
      if (hasReport(state)) return badgeFromState(state);
      return probed ? probedBadge : null;
    };
    const publish = () => {
      if (alive) setBadge(resolve());
    };

    liveBadgeSubscriptions += 1;
    const unsubscribe = subscribe(publish);
    publish();

    // One-shot probe: a single GET /snapshot per mount, never polled, and
    // summary-only (`full: false` → no `?full=1`), so mounting the row never
    // pulls the 150 KB report body (CONTRACT.md §v2.14).
    fetchSnapshot({ full: false }).then(
      (payload) => {
        probed = true;
        probedBadge = badgeFromSnapshot(payload);
        publish();
      },
      () => {
        probed = true;
        publish();
      },
    );

    return () => {
      alive = false;
      liveBadgeSubscriptions -= 1;
      unsubscribe();
    };
  }, []);

  return badge;
}

/** Badge geometry; colours come from `--dsw-alias-*` tokens only. */
const BADGE_STYLE = {
  position: 'absolute',
  top: '-4px',
  right: '-6px',
  minWidth: '16px',
  height: '16px',
  padding: '0 4px',
  boxSizing: 'border-box',
  borderRadius: '8px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontFamily: 'inherit',
  fontSize: '10px',
  fontWeight: 600,
  lineHeight: '16px',
  fontVariantNumeric: 'tabular-nums',
  whiteSpace: 'nowrap',
  color: 'var(--dsw-alias-label-primary-foreground, inherit)',
  background: 'var(--dsw-alias-brand-primary, #2563eb)',
  // The row is shell-owned: never let the badge swallow a click or a tooltip.
  pointerEvents: 'none',
};

/** A degraded run keeps its count but reads as "incomplete" (CONTRACT.md §v2.9). */
const BADGE_DEGRADED_STYLE = {
  background: 'var(--dsw-alias-state-warn-primary, #b45309)',
};

/**
 * @param props - the shell's icon share: square edge and selection state.
 * @returns the decorative stethoscope-on-terminal glyph, with its badge.
 */
export function CliDoctorIcon({ size = 16, active = false } = {}) {
  const edge = Number.isFinite(Number(size)) && Number(size) > 0 ? Number(size) : 16;
  const t = useTranslate();
  const badge = useBadge();
  return (
    <span
      data-dsh-cli-doctor-icon=""
      style={{ position: 'relative', display: 'inline-flex', width: edge, height: edge, flex: 'none' }}
    >
      <svg
        data-dsh-panel-entry="cli-doctor"
        viewBox="0 0 16 16"
        width={edge}
        height={edge}
        fill="none"
        stroke="currentColor"
        strokeWidth={active ? 1.6 : 1.3}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <rect x="1.75" y="2.25" width="12.5" height="11.5" rx="2" />
        <path d="M4.5 6.25l2 1.75-2 1.75" />
        <path d="M8.5 10.25h3" />
      </svg>
      {badge ? (
        <span
          data-dsh-cli-doctor-badge=""
          data-degraded={badge.degraded ? 'true' : undefined}
          aria-hidden="true"
          title={badge.degraded
            ? t('badge.titleDegraded', { count: badge.count })
            : t('badge.title', { count: badge.count })}
          style={badge.degraded ? { ...BADGE_STYLE, ...BADGE_DEGRADED_STYLE } : BADGE_STYLE}
        >
          {badge.text}
        </span>
      ) : null}
    </span>
  );
}
