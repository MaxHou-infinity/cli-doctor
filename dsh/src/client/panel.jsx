/**
 * The CLI Doctor main panel.
 *
 * Renders the read-only diagnosis produced by the Host half (CONTRACT.md §2,
 * §v2.1) as the two layers the contract asks for — tool layer and dependency
 * layer — per ecosystem, in the fixed block order, with the dashboard's five
 * summary counters (tool layer only) on top plus the dependency-risk cells added
 * by CONTRACT.md §v2.3.
 *
 * v0.3 keeps every rendering guarantee from v1 §3.4 (five counters, five blocks,
 * both layers, tolerant rendering of missing/null fields, read-only footer, the
 * single `data-dsh-cli-doctor-scroll` container and the fill-the-slot height
 * contract) and adds the workflow that makes the panel a state hub rather than a
 * one-shot report page:
 *
 * - state lives in the module store (`./store.js`), so it survives unmount;
 * - mount bootstraps health → snapshot → (stale-gate) one automatic full check;
 * - a running check can be cancelled, and a failure keeps the previous report;
 * - freshness and staleness are visible in the header;
 * - semantic colours come from `--dsw-alias-*` tokens with the v1 hex as a
 *   fallback, and `aria-live` only announces phase transitions (never the 1 s
 *   wait ticker).
 *
 * Constraints honoured here: inline styles only (no CSS file, no DOM injection,
 * no global stylesheet), `type="button"` on every button, and no timer of our
 * own — the store owns the single 1 s ticker and clears it when a run ends.
 *
 * @module dsh-cli-doctor/client/panel
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { errorMessage } from './api.js';
import { useTranslate } from './use-translate.js';
import {
  bootstrap,
  cancelCurrentCheck,
  clearToolbarFilters,
  retryBootstrap,
  runCheck,
  setDensity,
  setOnlyActionable,
  setPlanOpen,
  setSearchQuery,
  setSortBy,
  setSummaryFilter,
  toggleEcosystem,
  toggleExpanded,
  toggleIncludeDependencies,
  toggleStatus,
  useStore,
} from './store.js';
import { COPY_FEEDBACK_MS, copyText } from './clipboard.js';
import { PLAN_BUCKETS, buildActionPlan, buildActionPlanMarkdown } from './plan.js';
import { buildJsonReport, buildMarkdownReport, buildRecommendedCommands } from './report.js';
import {
  DEP_RISK_FIELDS,
  KIND_DEP,
  KIND_TOOL,
  MANAGERS,
  STATUS_FILTER_FIELDS,
  SUMMARY_FIELDS,
  candidateBelowCurrent,
  degradedBannerEntries,
  degradedEntriesForBlock,
  degradedManagerLabel,
  depRiskLabel,
  filterDepItems,
  filterToolItems,
  formatDuration,
  formatScope,
  formatTimestamp,
  historyDiff,
  impactView,
  isStale,
  kindLabel,
  managerTitle,
  modeCaveat,
  modeLabel,
  normalizeDegraded,
  normalizeDegradedRun,
  recommendationFor,
  relativeTime,
  skippedChecks,
  sortToolItems,
  statusFor,
  summarize,
  summaryLabel,
  timestampAgeMs,
} from './view.js';

/** Package version injected by scripts/build-client.mjs; null outside a build. */
const BUILD_VERSION = typeof __CLI_DOCTOR_VERSION__ === 'string' && __CLI_DOCTOR_VERSION__ ? __CLI_DOCTOR_VERSION__ : null;

/**
 * Semantic accents. Each value is a platform theme token with the v1 hex kept as
 * the fallback, so a shell that has not defined the token (or a future rename)
 * still renders the old colour instead of breaking (CONTRACT.md §v2.3, design
 * appendix E). `TONES` is never a bare hex.
 */
const TONES = {
  anomaly: 'var(--dsw-alias-state-warn-primary, #b45309)',
  update: 'var(--dsw-alias-brand-primary, #2563eb)',
  steady: 'inherit',
  unknown: 'var(--dsw-alias-state-warn-primary, #a16207)',
  recommended: 'var(--dsw-alias-state-success-primary, #047857)',
  review: 'var(--dsw-alias-state-warn-primary, #b45309)',
  blocked: 'var(--dsw-alias-state-error-primary, #b91c1c)',
};

/**
 * Phase ids; the visible label comes from `panel.state.<id>` in the dictionary
 * (CONTRACT.md §v2.17).
 */
const STATE_IDS = ['idle', 'running', 'done', 'error'];

/** Run reasons; the wait line prefix comes from `panel.run.<reason>`. */
const RUN_REASON_IDS = ['auto', 'attached', 'manual', 'retry', 'fast'];

/** Copy fallback kinds; the visible label comes from `copy.kind.<id>`. */
const COPY_KIND_IDS = ['markdown', 'json', 'commands', 'command', 'plan'];

const MUTED = 'var(--dsw-alias-label-secondary, rgba(127,127,127,0.9))';
const HAIRLINE = '1px solid var(--dsw-alias-border-l1, rgba(127,127,127,0.28))';
const CARD_BG = 'var(--dsw-alias-bg-layer-1, transparent)';
const WARN_COLOR = 'var(--dsw-alias-state-warn-primary, #b45309)';
const DANGER_COLOR = 'var(--dsw-alias-state-error-primary, #b91c1c)';

const S = {
  // The main slot's occupant must fill the center column itself: the shell's
  // column is `display:flex; overflow:hidden`, so a panel that only grows with
  // its content is clipped and can never show a scrollbar. `flex: 1 1 auto` is
  // kept alongside `height: 100%` so the panel fills the remaining space no
  // matter how the parent resolves its own height.
  root: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    flex: '1 1 auto',
    height: '100%',
    minHeight: 0,
    minWidth: 0,
    gap: '12px',
    padding: '16px',
    width: '100%',
    color: 'var(--dsw-alias-label-primary, inherit)',
    background: 'var(--dsw-alias-bg-base, transparent)',
    fontSize: '13px',
    lineHeight: 1.55,
    fontFamily: 'inherit',
  },
  header: {
    flexShrink: 0,
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    paddingBottom: '10px',
    borderBottom: HAIRLINE,
    position: 'relative',
  },
  headerMain: { display: 'flex', alignItems: 'baseline', gap: '8px', minWidth: '160px', flexWrap: 'wrap' },
  // The only scroll container: everything below the fixed header lives here so
  // a long report can always be scrolled to its last card. `minHeight: 0` is
  // what lets a flex child actually shrink and scroll instead of overflowing.
  body: {
    flex: '1 1 auto',
    minHeight: 0,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    paddingRight: '8px',
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
  },
  title: { margin: 0, fontSize: '16px', fontWeight: 600 },
  version: { color: MUTED, fontSize: '12px' },
  freshness: { color: MUTED, fontSize: '12px' },
  headerActions: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' },
  state: { color: MUTED, fontSize: '12px' },
  button: {
    padding: '6px 14px',
    borderRadius: '6px',
    border: HAIRLINE,
    background: 'transparent',
    color: 'inherit',
    fontSize: '13px',
    fontFamily: 'inherit',
    cursor: 'pointer',
  },
  buttonBusy: { cursor: 'progress', opacity: 0.65 },
  dangerButton: {
    padding: '6px 14px',
    borderRadius: '6px',
    border: `1px solid ${DANGER_COLOR}`,
    background: 'transparent',
    color: DANGER_COLOR,
    fontSize: '13px',
    fontFamily: 'inherit',
    cursor: 'pointer',
  },
  progress: { color: MUTED, fontSize: '12px', margin: 0 },
  alert: {
    border: `1px solid ${DANGER_COLOR}`,
    borderRadius: '6px',
    padding: '10px 12px',
    color: DANGER_COLOR,
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '10px',
  },
  warnBanner: {
    border: `1px solid ${WARN_COLOR}`,
    borderRadius: '6px',
    padding: '8px 12px',
    color: WARN_COLOR,
    fontSize: '12px',
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '10px',
  },
  notice: {
    border: HAIRLINE,
    borderRadius: '6px',
    padding: '8px 12px',
    color: MUTED,
    fontSize: '12px',
    margin: 0,
  },
  hint: { color: MUTED, margin: 0 },
  summary: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
  },
  summaryCell: {
    flex: '1 1 110px',
    border: HAIRLINE,
    borderRadius: '6px',
    padding: '8px 10px',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  summaryValue: { fontSize: '18px', fontWeight: 600 },
  summaryLabel: { color: MUTED, fontSize: '12px' },
  riskBar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '8px',
  },
  riskCell: {
    display: 'flex',
    alignItems: 'baseline',
    gap: '6px',
    border: `1px solid ${DANGER_COLOR}`,
    borderRadius: '6px',
    padding: '4px 10px',
    color: DANGER_COLOR,
    fontSize: '12px',
  },
  riskValue: { fontSize: '14px', fontWeight: 600 },
  riskNote: { color: MUTED, fontSize: '11px' },
  riskAnnot: { color: WARN_COLOR, fontSize: '11px', margin: 0 },
  degradedBanner: {
    border: `1px solid ${WARN_COLOR}`,
    borderRadius: '6px',
    padding: '8px 12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    fontSize: '12px',
  },
  degradedTitle: { margin: 0, fontWeight: 600, color: WARN_COLOR },
  degradedNote: { margin: 0, color: MUTED },
  degradedList: { margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '2px' },
  degradedTag: {
    border: `1px solid ${WARN_COLOR}`,
    borderRadius: '999px',
    padding: '1px 9px',
    fontSize: '11px',
    color: WARN_COLOR,
    whiteSpace: 'nowrap',
  },
  degradedRun: {
    border: `1px solid ${WARN_COLOR}`,
    borderRadius: '6px',
    padding: '8px 12px',
    color: WARN_COLOR,
    fontSize: '12px',
    margin: 0,
  },
  meta: { color: MUTED, fontSize: '12px', display: 'flex', flexWrap: 'wrap', gap: '12px', margin: 0 },
  modeNote: {
    color: WARN_COLOR,
    fontSize: '12px',
    margin: 0,
  },
  expired: {
    color: WARN_COLOR,
    fontSize: '12px',
    margin: 0,
    border: `1px solid ${WARN_COLOR}`,
    borderRadius: '6px',
    padding: '6px 10px',
  },
  skipped: { color: MUTED, fontSize: '12px', margin: 0 },
  section: { border: HAIRLINE, borderRadius: '8px', padding: '12px', background: CARD_BG },
  sectionHead: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '10px', marginBottom: '6px' },
  sectionTitle: { margin: 0, fontSize: '14px', fontWeight: 600 },
  sectionCount: { color: MUTED, fontSize: '12px' },
  layerLabel: { fontSize: '12px', color: MUTED, margin: '6px 0 4px' },
  cards: { display: 'flex', flexDirection: 'column', gap: '8px' },
  card: { border: HAIRLINE, borderRadius: '6px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '6px', background: CARD_BG },
  cardHead: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px' },
  identity: { display: 'flex', alignItems: 'baseline', gap: '8px' },
  kind: { color: MUTED, fontSize: '11px', border: HAIRLINE, borderRadius: '4px', padding: '0 5px' },
  name: { margin: 0, fontSize: '13px', fontWeight: 600 },
  tag: { border: HAIRLINE, borderRadius: '999px', padding: '1px 9px', fontSize: '12px', whiteSpace: 'nowrap' },
  versions: { display: 'flex', flexWrap: 'wrap', gap: '16px' },
  field: { display: 'flex', flexDirection: 'column', gap: '1px' },
  fieldLabel: { color: MUTED, fontSize: '11px' },
  fieldValue: { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '12px' },
  recommendation: { display: 'flex', flexDirection: 'column', gap: '2px' },
  recommendationLabel: { fontSize: '12px', fontWeight: 600 },
  advice: { margin: 0, fontSize: '12px', color: MUTED },
  impactScope: { margin: 0, fontSize: '12px', color: MUTED },
  impactNone: { margin: 0, fontSize: '12px', color: MUTED },
  details: { fontSize: '12px' },
  detailsSummary: { cursor: 'pointer', color: MUTED },
  list: { margin: '6px 0 0', paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '2px' },
  note: { margin: 0, fontSize: '12px', color: MUTED },
  command: { display: 'flex', flexDirection: 'column', gap: '1px' },
  code: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: '12px',
    border: HAIRLINE,
    borderRadius: '4px',
    padding: '3px 6px',
    wordBreak: 'break-all',
    background: 'transparent',
  },
  deps: { marginTop: '6px' },
  // ---- toolbar + compact rows + history diff (CONTRACT.md §v2.15) ----
  toolbar: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    border: HAIRLINE,
    borderRadius: '8px',
    padding: '10px 12px',
    background: CARD_BG,
  },
  toolbarRow: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' },
  toolbarLabel: { color: MUTED, fontSize: '11px' },
  search: {
    flex: '1 1 220px',
    minWidth: '160px',
    padding: '6px 10px',
    borderRadius: '6px',
    border: HAIRLINE,
    background: 'transparent',
    color: 'inherit',
    fontSize: '12px',
    fontFamily: 'inherit',
  },
  chip: {
    padding: '4px 10px',
    borderRadius: '999px',
    border: HAIRLINE,
    background: 'transparent',
    color: MUTED,
    fontSize: '12px',
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  chipActive: {
    border: '1px solid var(--dsw-alias-brand-primary, #2563eb)',
    color: 'var(--dsw-alias-brand-primary, #2563eb)',
    background: 'var(--dsw-alias-bg-layer-2, transparent)',
  },
  select: {
    padding: '5px 8px',
    borderRadius: '6px',
    border: HAIRLINE,
    background: 'transparent',
    color: 'inherit',
    fontSize: '12px',
    fontFamily: 'inherit',
  },
  row: {
    border: HAIRLINE,
    borderRadius: '6px',
    padding: '6px 10px',
    background: CARD_BG,
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    minHeight: '48px',
    boxSizing: 'border-box',
  },
  rowMain: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', minWidth: 0 },
  rowName: { margin: 0, fontSize: '13px', fontWeight: 600 },
  rowVersions: { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '12px', color: MUTED },
  rowRec: { fontSize: '12px', fontWeight: 600 },
  rowActions: { display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' },
  linkButton: {
    border: 'none',
    background: 'transparent',
    color: 'var(--dsw-alias-brand-primary, #2563eb)',
    fontSize: '12px',
    cursor: 'pointer',
    fontFamily: 'inherit',
    padding: '2px 4px',
  },
  rowDetail: { display: 'flex', flexDirection: 'column', gap: '6px', borderTop: HAIRLINE, paddingTop: '8px' },
  diffBox: { border: HAIRLINE, borderRadius: '8px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '6px' },
  diffTitle: { margin: 0, fontSize: '12px', fontWeight: 600 },
  diffChips: { display: 'flex', flexWrap: 'wrap', gap: '8px' },
  diffChip: { border: HAIRLINE, borderRadius: '999px', padding: '2px 9px', fontSize: '12px' },
  diffUp: { color: WARN_COLOR },
  diffDown: { color: 'var(--dsw-alias-state-success-primary, #047857)' },
  diffNote: { margin: 0, fontSize: '12px', color: MUTED },
  brief: {
    border: `1px solid var(--dsw-alias-brand-primary, #2563eb)`,
    borderRadius: '8px',
    padding: '12px',
    background: CARD_BG,
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
  },
  briefMain: { display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '220px', flex: '1 1 320px' },
  briefEyebrow: { margin: 0, fontSize: '11px', color: MUTED, fontWeight: 600, letterSpacing: '0.04em' },
  briefHeadline: { margin: 0, fontSize: '15px', fontWeight: 600 },
  briefDetail: { margin: 0, fontSize: '12px', color: MUTED },
  briefChips: { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: 0, padding: 0, listStyle: 'none' },
  briefChip: { border: HAIRLINE, borderRadius: '999px', padding: '2px 8px', fontSize: '12px' },
  briefActions: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' },
  plan: {
    border: HAIRLINE,
    borderRadius: '8px',
    padding: '12px',
    background: CARD_BG,
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  planHead: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' },
  planTitle: { margin: 0, fontSize: '14px', fontWeight: 600 },
  planSection: { borderTop: HAIRLINE, paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' },
  planSectionTitle: { margin: 0, fontSize: '13px', fontWeight: 600 },
  planHint: { margin: 0, fontSize: '12px', color: MUTED },
  planList: { margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '8px' },
  planItem: { border: HAIRLINE, borderRadius: '6px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '4px' },
  planItemHead: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '8px' },
  planName: { fontSize: '13px', fontWeight: 600 },
  planMeta: { fontSize: '12px', color: MUTED },
  planVersions: { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '12px', color: MUTED },
  planReason: { margin: 0, fontSize: '12px' },
  planCommandRow: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' },
  planCode: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: '12px',
    padding: '3px 6px',
    border: HAIRLINE,
    borderRadius: '4px',
    overflowWrap: 'anywhere',
  },
  planWarn: {
    border: `1px solid ${WARN_COLOR}`,
    borderRadius: '6px',
    padding: '8px 10px',
    color: WARN_COLOR,
    fontSize: '12px',
    margin: 0,
  },
  planVerify: { margin: 0, fontSize: '12px', color: MUTED },
  footer: { color: MUTED, fontSize: '12px', margin: 0, borderTop: HAIRLINE, paddingTop: '8px' },
  empty: { color: MUTED, margin: 0 },
  // Visually hidden live region: it only exists so phase changes (and one-shot
  // notices) are announced; the 1 s wait ticker never writes here.
  summaryButton: {
    flex: '1 1 110px',
    border: HAIRLINE,
    borderRadius: '6px',
    padding: '8px 10px',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    textAlign: 'left',
    font: 'inherit',
    color: 'inherit',
    background: 'transparent',
    cursor: 'pointer',
  },
  summaryCellActive: {
    border: '1px solid var(--dsw-alias-brand-primary, #2563eb)',
    color: 'var(--dsw-alias-brand-primary, #2563eb)',
    background: 'var(--dsw-alias-bg-layer-2, transparent)',
  },
  filterNote: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '10px',
    margin: 0,
    color: MUTED,
    fontSize: '12px',
    border: HAIRLINE,
    borderRadius: '6px',
    padding: '8px 12px',
  },
  emptyState: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' },
  copyFeedback: { margin: 0, fontSize: '12px', color: 'var(--dsw-alias-state-success-primary, #047857)' },
  copyFeedbackError: { margin: 0, fontSize: '12px', color: DANGER_COLOR },
  copyPanel: {
    border: HAIRLINE,
    borderRadius: '6px',
    padding: '10px 12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  copyHint: { margin: 0, fontSize: '12px', color: MUTED },
  copyArea: {
    width: '100%',
    boxSizing: 'border-box',
    minHeight: '160px',
    resize: 'vertical',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: '12px',
    lineHeight: 1.5,
    border: HAIRLINE,
    borderRadius: '6px',
    padding: '8px',
    background: 'transparent',
    color: 'inherit',
  },
  copyActions: { display: 'flex', flexWrap: 'wrap', gap: '8px' },
  copyPrimary: {
    padding: '6px 14px',
    borderRadius: '6px',
    border: '1px solid var(--dsw-alias-brand-primary, #2563eb)',
    background: 'transparent',
    color: 'var(--dsw-alias-brand-primary, #2563eb)',
    fontSize: '13px',
    fontFamily: 'inherit',
    cursor: 'pointer',
  },
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    padding: 0,
    margin: '-1px',
    overflow: 'hidden',
    clip: 'rect(0 0 0 0)',
    whiteSpace: 'nowrap',
    border: 0,
  },
};

/** Version field text: the value as-is, or a placeholder. */
function displayVersion(value, t) {
  if (typeof value === 'string' && value) return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return t('format.valueUnknown');
}

/** Text of an arbitrary note-ish field, or null. */
function noteText(value) {
  if (typeof value === 'string' && value) return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

/** `[label, tone]` status pill. */
function Tag({ label, tone }) {
  return <span style={{ ...S.tag, color: TONES[tone] || 'inherit' }}>{label}</span>;
}

/** Label + monospace value pair. */
function Field({ label, value }) {
  return (
    <span style={S.field}>
      <span style={S.fieldLabel}>{label}</span>
      <span style={S.fieldValue}>{value}</span>
    </span>
  );
}

/** Dependency-impact block for one entry, mirroring the dashboard's disclosure. */
function ImpactBlock({ impact, t }) {
  if (!impact.checked) return <p style={S.impactScope}>{t('panel.impact.unchecked')}</p>;
  const { counts } = impact;
  const hasConflict = impact.entries.some((entry) => entry.tone === 'conflict');
  const summary = `${t('panel.impact.summary', { dependents: counts.dependents, indirect: counts.indirect })}${counts.uncertain ? t('panel.impact.summaryUncertain', { uncertain: counts.uncertain }) : ''}`;
  return (
    <div>
      <p style={S.impactScope}>{t('panel.impact.checked', { scope: impact.scope || t('panel.impact.scopeUnknown') })}</p>
      {impact.hasEntries ? (
        <details style={S.details} open={hasConflict}>
          <summary style={S.detailsSummary}>{summary}</summary>
          <ul style={S.list}>
            {impact.entries.map((entry, index) => (
              <li
                key={`${index}-${entry.text}`}
                style={entry.tone === 'conflict' ? { color: TONES.blocked } : entry.tone === 'uncertain' ? { color: TONES.review } : undefined}
              >
                {entry.text}
              </li>
            ))}
          </ul>
        </details>
      ) : (
        <p style={S.impactNone}>{t('panel.impact.none')}</p>
      )}
    </div>
  );
}

/** Whether an entry may show its upgrade command (the v1 §3.4 rule, shared by cards and rows). */
function commandInfo(item, t) {
  const tool = item && typeof item === 'object' ? item : {};
  const command = noteText(tool.upgrade_cmd);
  const anomaly = candidateBelowCurrent(tool);
  const recommendationTone = recommendationFor(tool, KIND_TOOL, t)[1];
  const showCommand = Boolean(command) && tool.outdated === true && !anomaly && recommendationTone !== 'blocked';
  return { command, showCommand };
}

/** One tool/dependency card (standard density). */
function ToolCard({ item, kind, t }) {
  const tool = item && typeof item === 'object' ? item : {};
  const [status, tone] = statusFor(tool, kind, t);
  const [recommendation, recommendationTone, explanation] = recommendationFor(tool, kind, t);
  const impact = impactView(tool, t);
  const anomaly = candidateBelowCurrent(tool);
  const name = noteText(tool.name) || t('panel.card.unknownTool');
  const latest = displayVersion(tool.latest, t);
  const { command, showCommand } = commandInfo(tool, t);
  const note = noteText(tool.note);
  const versionLineNote = noteText(tool.version_line_anomaly);
  return (
    <article style={S.card}>
      <div style={S.cardHead}>
        <div style={S.identity}>
          <span style={S.kind}>{kindLabel(kind, t)}</span>
          <h4 style={S.name}>{name}</h4>
        </div>
        <Tag label={status} tone={tone} />
      </div>
      <div style={S.versions}>
        <Field label={t('panel.card.current')} value={displayVersion(tool.current, t)} />
        <Field label={t('panel.card.latest')} value={latest} />
      </div>
      <div style={{ ...S.recommendation, color: TONES[recommendationTone] || 'inherit' }}>
        <span style={S.recommendationLabel}>{t('panel.card.advice', { label: recommendation })}</span>
        <p style={S.advice}>{explanation}</p>
      </div>
      <ImpactBlock impact={impact} t={t} />
      {anomaly ? <p style={S.note}>{t('panel.card.repoCandidate', { value: latest })}</p> : null}
      {versionLineNote ? <p style={S.note}>{t('panel.card.versionLineNote', { value: versionLineNote })}</p> : null}
      {note ? <p style={S.note}>{note}</p> : null}
      {showCommand ? (
        <div style={S.command}>
          <span style={S.fieldLabel}>{t('panel.card.manualCommand')}</span>
          <code style={S.code}>{command}</code>
        </div>
      ) : null}
    </article>
  );
}

/**
 * Stable expansion key for one compact row: ecosystem + kind + entry name.
 * Names are unique in practice; the index only matters for torn reports.
 *
 * @param blockKey - ecosystem key.
 * @param kind - KIND_TOOL / KIND_DEP.
 * @param item - the report entry.
 * @param index - index within the rendered layer.
 * @returns the store key for the expanded set.
 */
function rowKeyFor(blockKey, kind, item, index) {
  const name = item && typeof item === 'object' && typeof item.name === 'string' && item.name ? item.name : `#${index}`;
  return `${blockKey}|${kind}|${name}`;
}

/**
 * One compact row (~48 px, CONTRACT.md §v2.15): identity, versions, status,
 * recommendation and the row actions; the full detail block renders only when
 * the row is expanded.
 */
function ToolRow({ item, kind, expanded, onToggle, onCopyCommand, t }) {
  const tool = item && typeof item === 'object' ? item : {};
  const [status, tone] = statusFor(tool, kind, t);
  const [recommendation, recommendationTone, explanation] = recommendationFor(tool, kind, t);
  const impact = impactView(tool, t);
  const anomaly = candidateBelowCurrent(tool);
  const name = noteText(tool.name) || t('panel.card.unknownTool');
  const { command, showCommand } = kind === KIND_TOOL ? commandInfo(tool, t) : { command: null, showCommand: false };
  const note = noteText(tool.note);
  const versionLineNote = noteText(tool.version_line_anomaly);
  return (
    <article style={S.row} data-dsh-cli-doctor-row={kind} data-dsh-cli-doctor-key={rowKeyFor('', kind, tool, 0).slice(3)}>
      <div style={S.rowMain}>
        <span style={S.kind}>{kindLabel(kind, t)}</span>
        <h4 style={S.rowName}>{name}</h4>
        <span style={S.rowVersions}>{`${displayVersion(tool.current, t)} → ${displayVersion(tool.latest, t)}`}</span>
        <Tag label={status} tone={tone} />
        <span style={{ ...S.rowRec, color: TONES[recommendationTone] || 'inherit' }}>{recommendation}</span>
        <span style={S.rowActions}>
          {showCommand ? (
            <button
              type="button"
              style={S.linkButton}
              onClick={() => onCopyCommand(command)}
              aria-label={t('panel.row.copyCommandAria', { name })}
            >
              {t('panel.row.copyCommand')}
            </button>
          ) : null}
          <button
            type="button"
            style={S.linkButton}
            aria-expanded={expanded ? 'true' : 'false'}
            onClick={onToggle}
          >
            {expanded ? t('panel.row.collapse') : t('panel.row.expand')}
          </button>
        </span>
      </div>
      {expanded ? (
        <div style={S.rowDetail} data-dsh-cli-doctor-detail="">
          <div style={{ ...S.recommendation, color: TONES[recommendationTone] || 'inherit' }}>
            <span style={S.recommendationLabel}>{t('panel.card.advice', { label: recommendation })}</span>
            <p style={S.advice}>{explanation}</p>
          </div>
          <ImpactBlock impact={impact} t={t} />
          {anomaly ? <p style={S.note}>{t('panel.card.repoCandidate', { value: displayVersion(tool.latest, t) })}</p> : null}
          {versionLineNote ? <p style={S.note}>{t('panel.card.versionLineNote', { value: versionLineNote })}</p> : null}
          {note ? <p style={S.note}>{note}</p> : null}
          {showCommand ? (
            <div style={S.command}>
              <span style={S.fieldLabel}>{t('panel.card.manualCommand')}</span>
              <code style={S.code}>{command}</code>
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

/**
 * The persistent toolbar under the summary area (CONTRACT.md §v2.15):
 * debounced search, ecosystem/status multi-select, actionable shortcut,
 * dependency-layer toggle, sort/density switches, batch command copy and the
 * non-networking fast-check entry.
 */
function Toolbar({ toolbar, actions, searchRef, running, t }) {
  const filterCount = toolbar.ecosystems.length
    + toolbar.statuses.length
    + (toolbar.onlyActionable ? 1 : 0)
    + (toolbar.searchQuery.trim() ? 1 : 0)
    + (toolbar.includeDependencies ? 0 : 1);
  return (
    <div style={S.toolbar} data-dsh-cli-doctor-toolbar="" data-dsh-cli-doctor-search-value={toolbar.searchInput} role="group" aria-label={t('panel.toolbar.aria')}>
      <div style={S.toolbarRow}>
        <input
          ref={searchRef}
          type="search"
          value={toolbar.searchInput}
          onInput={(event) => actions.onSearchInput(event.target.value)}
          placeholder={t('panel.toolbar.searchPlaceholder')}
          aria-label={t('panel.toolbar.searchAria')}
          style={S.search}
          data-dsh-cli-doctor-search=""
        />
        <button
          type="button"
          aria-pressed={toolbar.onlyActionable ? 'true' : 'false'}
          style={toolbar.onlyActionable ? { ...S.chip, ...S.chipActive } : S.chip}
          onClick={actions.onToggleActionable}
        >
          {t('panel.toolbar.onlyActionable')}
        </button>
        <button
          type="button"
          aria-pressed={toolbar.includeDependencies ? 'true' : 'false'}
          style={toolbar.includeDependencies ? { ...S.chip, ...S.chipActive } : S.chip}
          onClick={actions.onToggleDependencies}
        >
          {t('panel.toolbar.depLayer')}
        </button>
        <span style={S.toolbarLabel}>{t('panel.toolbar.sort')}</span>
        <select value={toolbar.sortBy} onChange={(event) => actions.onSort(event.target.value)} aria-label={t('panel.toolbar.sortAria')} style={S.select}>
          <option value="severity">{t('panel.toolbar.sortSeverity')}</option>
          <option value="name">{t('panel.toolbar.sortName')}</option>
        </select>
        <span style={S.toolbarLabel}>{t('panel.toolbar.density')}</span>
        <button
          type="button"
          aria-pressed={toolbar.density === 'compact' ? 'true' : 'false'}
          style={toolbar.density === 'compact' ? { ...S.chip, ...S.chipActive } : S.chip}
          onClick={() => actions.onDensity('compact')}
        >
          {t('panel.toolbar.densityCompact')}
        </button>
        <button
          type="button"
          aria-pressed={toolbar.density === 'standard' ? 'true' : 'false'}
          style={toolbar.density === 'standard' ? { ...S.chip, ...S.chipActive } : S.chip}
          onClick={() => actions.onDensity('standard')}
        >
          {t('panel.toolbar.densityStandard')}
        </button>
        <button type="button" style={S.button} onClick={actions.onCopyAllCommands}>
          {t('panel.toolbar.copyAll')}
        </button>
        <button
          type="button"
          style={running ? { ...S.button, ...S.buttonBusy } : S.button}
          onClick={actions.onFastCheck}
          disabled={running}
          title={t('panel.toolbar.fastTitle')}
        >
          {t('panel.toolbar.fast')}
        </button>
      </div>
      <div style={S.toolbarRow}>
        <span style={S.toolbarLabel}>{t('panel.toolbar.ecosystem')}</span>
        {MANAGERS.map((spec) => (
          <button
            key={spec.key}
            type="button"
            aria-pressed={toolbar.ecosystems.includes(spec.key) ? 'true' : 'false'}
            style={toolbar.ecosystems.includes(spec.key) ? { ...S.chip, ...S.chipActive } : S.chip}
            onClick={() => actions.onToggleEcosystem(spec.key)}
          >
            {managerTitle(spec.key, t)}
          </button>
        ))}
        <span style={S.toolbarLabel}>{t('panel.toolbar.status')}</span>
        {STATUS_FILTER_FIELDS.map(([field]) => (
          <button
            key={field}
            type="button"
            aria-pressed={toolbar.statuses.includes(field) ? 'true' : 'false'}
            style={toolbar.statuses.includes(field) ? { ...S.chip, ...S.chipActive } : S.chip}
            onClick={() => actions.onToggleStatus(field)}
          >
            {summaryLabel(field, t)}
          </button>
        ))}
        {filterCount > 0 ? (
          <button type="button" style={S.button} onClick={actions.onClearFilters}>
            {t('panel.filter.clear')}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/**
 * The 「与上次相比」 block (CONTRACT.md §v2.15): deltas against the previous
 * history entry. Rendered only when a previous record exists.
 */
function HistoryDiff({ diff, t }) {
  if (!diff) return null;
  const chips = [];
  if (diff.newUpdates > 0) chips.push({ key: 'newUpdates', tone: S.diffUp, text: t('panel.diff.newUpdates', { count: diff.newUpdates }) });
  if (diff.resolvedUpdates > 0) chips.push({ key: 'resolvedUpdates', tone: S.diffDown, text: t('panel.diff.resolvedUpdates', { count: diff.resolvedUpdates }) });
  if (diff.newConflicts > 0) chips.push({ key: 'newConflicts', tone: S.diffUp, text: t('panel.diff.newConflicts', { count: diff.newConflicts }) });
  if (diff.resolvedConflicts > 0) chips.push({ key: 'resolvedConflicts', tone: S.diffDown, text: t('panel.diff.resolvedConflicts', { count: diff.resolvedConflicts }) });
  return (
    <div style={S.diffBox} data-dsh-cli-doctor-diff="" role="status">
      <p style={S.diffTitle}>
        {`${t('panel.diff.title')}${diff.previousCheckedAt ? t('panel.diff.previous', { age: relativeTime(diff.previousCheckedAt, Date.now(), t) }) : ''}`}
      </p>
      {chips.length ? (
        <div style={S.diffChips}>
          {chips.map((chip) => (
            <span key={chip.key} style={{ ...S.diffChip, ...chip.tone }}>{chip.text}</span>
          ))}
        </div>
      ) : (
        <p style={S.diffNote}>{t('panel.diff.unchanged')}</p>
      )}
    </div>
  );
}

/**
 * The five dashboard counters (tool layer) plus the dependency-risk cells.
 *
 * Every counter is a `<button aria-pressed>` that toggles the summary-card filter
 * (CONTRACT.md §v2.8); the risk cells stay read-only because dependencies are
 * hidden while a tool filter is active. Risk cells render only when non-zero.
 */
function SummaryBar({ counts, filter, onSelect, degradedCount = 0, t }) {
  const hasRisk = DEP_RISK_FIELDS.some(([field]) => counts[field] > 0);
  return (
    <>
      <div style={S.summary} role="group" aria-label={t('panel.summary.aria')}>
        {SUMMARY_FIELDS.map(([field]) => {
          const active = field === 'toolCount' ? filter === null : filter === field;
          return (
            <button
              key={field}
              type="button"
              aria-pressed={active ? 'true' : 'false'}
              style={active ? { ...S.summaryButton, ...S.summaryCellActive } : S.summaryButton}
              onClick={() => onSelect(field)}
            >
              <strong style={S.summaryValue}>{counts[field]}</strong>
              <span style={S.summaryLabel}>{summaryLabel(field, t)}</span>
            </button>
          );
        })}
      </div>
      {hasRisk ? (
        <div style={S.riskBar}>
          {DEP_RISK_FIELDS.filter(([field]) => counts[field] > 0).map(([field]) => (
            <div key={field} style={S.riskCell}>
              <strong style={S.riskValue}>{counts[field]}</strong>
              <span>{depRiskLabel(field, t)}</span>
            </div>
          ))}
          <span style={S.riskNote}>{t('panel.risk.note')}</span>
          {degradedCount > 0 ? (
            <span style={S.riskAnnot} data-dsh-cli-doctor-degraded-risk="">
              {t('panel.risk.degraded')}
            </span>
          ) : null}
        </div>
      ) : null}
      {degradedCount > 0 && !hasRisk ? (
        <p style={S.riskAnnot} data-dsh-cli-doctor-degraded-risk="">
          {t('panel.risk.degradedAlone')}
        </p>
      ) : null}
    </>
  );
}

/**
 * One ecosystem block: tool layer on top, dependency layer below. Grouping stays
 * per ecosystem (CONTRACT.md §v2.15); the toolbar's density decides between
 * compact rows and the standard cards, and the summary-card filter (v2.8) can
 * narrow the tool layer while hiding the dependency layer.
 */
function EcosystemBlock({ block, filterActive, degradedEntries = [], density, expandedKeys, onToggleRow, onCopyCommand, t }) {
  const compact = density !== 'standard';
  const renderEntry = (item, kind, index) => {
    const key = rowKeyFor(block.key, kind, item, index);
    if (!compact) return <ToolCard key={key} item={item} kind={kind} t={t} />;
    return (
      <ToolRow
        key={key}
        item={item}
        kind={kind}
        expanded={expandedKeys.includes(key)}
        onToggle={() => onToggleRow(key)}
        onCopyCommand={onCopyCommand}
        t={t}
      />
    );
  };
  const depLayerLabel = t('panel.block.depLayer', { count: block.deps.length });
  return (
    <section style={S.section}>
      <div style={S.sectionHead}>
        <h3 style={S.sectionTitle}>{block.title}</h3>
        {filterActive ? (
          <span style={S.sectionCount}>{t('panel.block.matchCount', { matched: block.tools.length, total: block.totalToolCount })}</span>
        ) : (
          <span style={S.sectionCount}>
            {block.deps.length
              ? t('panel.block.countsWithDeps', { tools: block.tools.length, deps: block.deps.length })
              : t('panel.block.counts', { tools: block.tools.length })}
          </span>
        )}
        <span style={{ ...S.sectionCount, color: 'inherit' }}>{t('panel.block.updates', { count: block.updateCount })}</span>
        {degradedEntries.length ? (
          <span
            style={S.degradedTag}
            data-dsh-cli-doctor-degraded-block={block.key}
            title={degradedEntries.map((entry) => t('panel.degraded.entryNoDetail', {
              manager: degradedManagerLabel(entry.manager, t),
              reason: entry.reasonLabel,
            })).join(t('panel.skippedSeparator'))}
          >
            {t('panel.degraded.blockTag', { count: degradedEntries.length })}
          </span>
        ) : null}
      </div>
      <p style={S.layerLabel}>{t('panel.block.toolLayer')}</p>
      {block.tools.length ? (
        <div style={S.cards}>
          {block.tools.map((item, index) => renderEntry(item, KIND_TOOL, index))}
        </div>
      ) : (
        <p style={S.empty}>{t('panel.block.noTools')}</p>
      )}
      {block.deps.length ? (
        compact ? (
          <>
            <p style={S.layerLabel}>{depLayerLabel}</p>
            <div style={S.cards}>{block.deps.map((item, index) => renderEntry(item, KIND_DEP, index))}</div>
          </>
        ) : (
          <details style={S.deps}>
            <summary style={S.detailsSummary}>{depLayerLabel}</summary>
            <div style={{ ...S.cards, marginTop: '8px' }}>{block.deps.map((item, index) => renderEntry(item, KIND_DEP, index))}</div>
          </details>
        )
      ) : null}
    </section>
  );
}

/**
 * The check-mode caveat, rendered with a warning tone so a `fast` run is never
 * mistaken for a complete update verdict (CONTRACT.md §v2.2).
 */
function ModeNote({ mode, t }) {
  const caveat = modeCaveat(mode, t);
  if (!caveat) return null;
  return <p style={S.modeNote}>{caveat}</p>;
}

/**
 * Decision-first summary: one plain-language next step plus the bucket counts.
 * It does not hide or filter the report; opening the plan only reveals the
 * structured interpretation of the same data (CONTRACT.md §v3.1).
 */
function DecisionBrief({ plan, open, onToggle, t }) {
  if (!plan) return null;
  const primary = PLAN_BUCKETS.includes(plan.primary) ? plan.primary : 'done';
  const count = primary === 'done' ? 0 : plan.counts[primary];
  const present = PLAN_BUCKETS.filter((bucket) => plan.counts[bucket] > 0);
  return (
    <div style={S.brief} data-dsh-cli-doctor-brief="" role="region" aria-label={t('plan.brief.title')}>
      <div style={S.briefMain}>
        <p style={S.briefEyebrow}>{t('plan.brief.title')}</p>
        <div role="heading" aria-level="3" style={S.briefHeadline}>
          {t(`plan.brief.headline.${primary}`, { count })}
        </div>
        <p style={S.briefDetail}>{t(`plan.brief.detail.${primary}`)}</p>
        {present.length ? (
          <ul style={S.briefChips}>
            {present.map((bucket) => (
              <li key={bucket} style={S.briefChip} data-dsh-cli-doctor-brief-chip={bucket}>
                {`${t(`plan.brief.${bucket}`)} ${plan.counts[bucket]}`}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div style={S.briefActions}>
        <button
          type="button"
          style={S.copyPrimary}
          aria-expanded={open ? 'true' : 'false'}
          onClick={onToggle}
        >
          {open ? t('plan.close') : t('plan.open')}
        </button>
      </div>
    </div>
  );
}

/** One tool entry inside an action-plan bucket. */
function ActionPlanEntry({ entry, bucket, t, onCopyCommand }) {
  const tone = TONES[entry.recommendationTone] || 'inherit';
  return (
    <li style={S.planItem} data-dsh-cli-doctor-plan-entry={bucket} data-dsh-cli-doctor-plan-key={entry.key}>
      <div style={S.planItemHead}>
        <strong style={S.planName}>{entry.name}</strong>
        <span style={S.planMeta}>{managerTitle(entry.manager, t)}</span>
        <span style={S.planVersions}>{`${entry.current || t('report.value.unverified')} → ${entry.latest || t('report.value.targetUnknown')}`}</span>
        <span style={{ ...S.planMeta, color: tone, fontWeight: 600 }}>{entry.recommendation}</span>
      </div>
      <p style={{ ...S.planReason, color: tone }}>{entry.rationale}</p>
      {bucket === 'safe' && entry.showCommand ? (
        <div style={S.planCommandRow}>
          <code style={S.planCode}>{entry.command}</code>
          <button
            type="button"
            style={S.linkButton}
            onClick={() => onCopyCommand(entry.command)}
            aria-label={t('panel.row.copyCommandAria', { name: entry.name })}
          >
            {t('panel.row.copyCommand')}
          </button>
        </div>
      ) : null}
      {bucket === 'safe' && !entry.showCommand ? <p style={S.planMeta}>{t('plan.noCommand')}</p> : null}
    </li>
  );
}

/**
 * The expandable read-only action plan (CONTRACT.md §v3.1). It is derived from
 * the same report shown above, keeps the existing empty/loading/error structure
 * untouched, and never invokes host commands — the one copy action goes through
 * the same clipboard seam as the report and command copy.
 */
function ActionPlan({
  plan, open, mode, stale, degradedCount = 0, degradedRun, onCopy, onCopyCommand, t,
}) {
  if (!open) return null;
  const sections = [
    ['blocked', 'plan.section.blocked', 'plan.hint.blocked', 'plan.empty.blocked'],
    ['safe', 'plan.section.safe', 'plan.hint.safe', 'plan.empty.safe'],
    ['review', 'plan.section.review', 'plan.hint.review', 'plan.empty.review'],
    ['unknown', 'plan.section.unknown', 'plan.hint.unknown', 'plan.empty.unknown'],
  ];
  return (
    <div style={S.plan} data-dsh-cli-doctor-plan="" role="region" aria-label={t('plan.title')}>
      <div style={S.planHead}>
        <div role="heading" aria-level="3" style={S.planTitle}>{t('plan.title')}</div>
        <button type="button" style={S.button} onClick={onCopy}>{t('plan.copy')}</button>
      </div>
      {mode === 'fast' ? <p style={S.planWarn} role="note">{t('plan.trust.fast')}</p> : null}
      {stale ? <p style={S.planWarn} role="note">{t('plan.trust.stale')}</p> : null}
      {degradedCount > 0 ? (
        <p style={S.planWarn} role="note">{t('plan.trust.degraded', { count: degradedCount })}</p>
      ) : null}
      {degradedRun ? <p style={S.planWarn} role="note">{t('plan.trust.degradedRun')}</p> : null}
      {plan.counts.total === 0 ? <p style={S.planHint}>{t('plan.emptyAll')}</p> : null}
      {sections.map(([bucket, titleKey, hintKey, emptyKey]) => {
        const entries = plan.buckets[bucket];
        return (
          <div key={bucket} style={S.planSection} data-dsh-cli-doctor-plan-section={bucket}>
            <div role="heading" aria-level="4" style={S.planSectionTitle}>
              {t('plan.section.withCount', { title: t(titleKey), count: entries.length })}
            </div>
            <p style={S.planHint}>{t(hintKey)}</p>
            {entries.length ? (
              <ul style={S.planList}>
                {entries.map((entry) => (
                  <ActionPlanEntry
                    key={entry.key}
                    entry={entry}
                    bucket={bucket}
                    t={t}
                    onCopyCommand={onCopyCommand}
                  />
                ))}
              </ul>
            ) : (
              <p style={S.planHint}>{t(emptyKey)}</p>
            )}
          </div>
        );
      })}
      {plan.dependencyRiskCount > 0 ? (
        <div style={S.planSection} data-dsh-cli-doctor-plan-section="dependencies">
          <div role="heading" aria-level="4" style={S.planSectionTitle}>{t('plan.section.dependencies')}</div>
          <p style={S.planHint}>
            {t('plan.dependencies.summary', {
              count: plan.dependencyRiskCount,
              conflicts: plan.conflictCount,
              uncertain: plan.uncertainCount,
            })}
          </p>
          <ul style={S.planList}>
            {plan.dependencyRisks.map((entry) => (
              <li key={entry.key} style={S.planHint} data-dsh-cli-doctor-plan-dependency={entry.key}>
                {t('plan.dependencies.line', {
                  name: entry.name,
                  manager: managerTitle(entry.manager, t),
                  conflicts: entry.conflicts,
                  uncertain: entry.uncertain,
                })}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div style={S.planSection}>
        <div role="heading" aria-level="4" style={S.planSectionTitle}>{t('plan.section.verify')}</div>
        <p style={S.planVerify}>{t('plan.verify.body')}</p>
        <p style={S.planHint}>{t('plan.disclaimer')}</p>
      </div>
    </div>
  );
}

/**
 * The main-slot page. Takes no props: state and the mount bootstrap come from
 * the module store, so switching panels away and back preserves the report.
 *
 * @returns the diagnosis panel.
 */
export function CliDoctorPanel() {
  const t = useTranslate();
  const state = useStore();
  const {
    phase, report, checkedAt, mode, error, waitedMs, version,
    bootstrapping, bootstrapped, bootError, autoCheck, autoStarted, stale, snapshotAgeMs, ttlMs,
    notice, cancelling, runReason, summaryFilter,
    degraded, degradedCount, degradedRun,
    searchQuery, ecosystems, statuses, includeDependencies, sortBy, density, expandedKeys, onlyActionable, history,
    planOpen,
  } = state;

  const [copyFeedback, setCopyFeedback] = useState(null);
  const [copyFallback, setCopyFallback] = useState(null);
  const [searchInput, setSearchInput] = useState(state.searchQuery || '');
  const mountedRef = useRef(true);
  const searchRef = useRef(null);
  const searchStateRef = useRef({ buffer: '', committed: '' });

  useEffect(() => {
    void bootstrap();
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Keep the input buffer in sync when the store query is cleared elsewhere
  // (e.g. 「清除筛选」 or a fresh plugin instance).
  useEffect(() => {
    setSearchInput(state.searchQuery || '');
  }, [state.searchQuery]);

  // 150 ms debounce before the query reaches the store (CONTRACT.md §v2.15).
  useEffect(() => {
    if (searchInput === (state.searchQuery || '')) return undefined;
    const timer = setTimeout(() => setSearchQuery(searchInput), 150);
    return () => clearTimeout(timer);
  }, [searchInput, state.searchQuery]);

  // Current search values for the once-attached keyboard listener.
  searchStateRef.current = { buffer: searchInput, committed: state.searchQuery || '' };

  // `/` focuses the search box; Esc clears the current query (v2.15). The
  // listener is attached once and reads the ref, so it cannot go stale.
  useEffect(() => {
    // Listen on the document: every real keydown bubbles through it, and it is
    // the DOM global the panel can always reach (the loader shell does not
    // promise a `window` binding to plugin factories).
    if (typeof document === 'undefined' || !document || typeof document.addEventListener !== 'function') return undefined;
    const onKeyDown = (event) => {
      const target = event.target;
      const tag = target && typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target && target.isContentEditable);
      if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        if (searchRef.current && typeof searchRef.current.focus === 'function') searchRef.current.focus();
        return;
      }
      if (event.key === 'Escape') {
        const { buffer, committed } = searchStateRef.current;
        if (buffer || committed) {
          setSearchInput('');
          setSearchQuery('');
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  // The "已复制" confirmation lives for COPY_FEEDBACK_MS; failure text stays
  // until the next copy attempt or the fallback panel is closed.
  useEffect(() => {
    if (!copyFeedback || copyFeedback.kind !== 'ok') return undefined;
    const timer = setTimeout(() => setCopyFeedback(null), COPY_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [copyFeedback]);

  const counts = useMemo(() => summarize(report, t), [report, t]);
  const plan = useMemo(() => buildActionPlan(report, t), [report, t]);
  const skipped = useMemo(() => skippedChecks(report), [report]);
  // Toolbar + summary-card filter pipeline (CONTRACT.md §v2.15): ecosystem,
  // status, actionable and search compose; sorting applies inside each block so
  // the ecosystem grouping is preserved.
  const blocks = useMemo(() => {
    const toolOptions = { summaryFilter, statuses, searchQuery, onlyActionable, dict: t };
    const result = [];
    for (const block of counts.blocks) {
      if (ecosystems.length && !ecosystems.includes(block.key)) continue;
      const tools = sortToolItems(filterToolItems(block.tools, toolOptions), sortBy, t);
      const deps = summaryFilter || !includeDependencies ? [] : filterDepItems(block.deps, { searchQuery });
      if (!tools.length && !deps.length) continue;
      result.push({ ...block, tools, deps, totalToolCount: block.tools.length });
    }
    return result;
  }, [counts.blocks, summaryFilter, statuses, searchQuery, onlyActionable, ecosystems, includeDependencies, sortBy, t]);
  const filterLabel = useMemo(() => (
    SUMMARY_FIELDS.some(([field]) => field === summaryFilter) ? summaryLabel(summaryFilter, t) : null
  ), [summaryFilter, t]);
  const filterActive = Boolean(summaryFilter)
    || ecosystems.length > 0
    || statuses.length > 0
    || searchQuery.trim() !== ''
    || onlyActionable;
  // CONTRACT.md §v2.9: degraded entries for the banner (Host entries + the
  // report's skipped lines, deduplicated) and the per-ecosystem marks. The store
  // keeps the Host shape; the labels are re-derived for the active locale here.
  const degradedEntries = useMemo(() => normalizeDegraded(degraded, t), [degraded, t]);
  const degradedBanner = useMemo(() => degradedBannerEntries(report, degradedEntries, t), [report, degradedEntries, t]);
  const degradedByBlock = useMemo(() => {
    const map = {};
    for (const block of counts.blocks) map[block.key] = degradedEntriesForBlock(degradedEntries, block);
    return map;
  }, [counts.blocks, degradedEntries]);
  const degradedRunNotice = useMemo(() => normalizeDegradedRun(degradedRun, t), [degradedRun, t]);
  // CONTRACT.md §v2.15 「与上次相比」: hidden when the Host has no previous record.
  const diff = useMemo(() => historyDiff(history, checkedAt), [history, checkedAt]);
  const running = phase === 'running';
  const stateLabel = t(`panel.state.${STATE_IDS.includes(phase) ? phase : 'idle'}`);
  const effectiveCheckedAt = checkedAt || (report && typeof report.generated_at === 'string' ? report.generated_at : null);
  const ageMs = snapshotAgeMs !== null ? snapshotAgeMs : timestampAgeMs(effectiveCheckedAt);
  const expired = Boolean(report) && (stale === true || isStale(ageMs, ttlMs));
  const freshness = report
    ? `${t('panel.freshness.last', { age: relativeTime(effectiveCheckedAt, Date.now(), t) })}${expired ? t('panel.freshness.expiredSuffix') : ''}`
    : bootstrapping
      ? t('panel.freshness.loading')
      : t('panel.freshness.none');
  const waitPrefix = t(`panel.run.${RUN_REASON_IDS.includes(runReason) ? runReason : 'manual'}`);
  const noticeText = notice
    ? (notice.kind === 'cancelled'
      ? t('panel.notice.cancelledFull')
      : notice.kind === 'error'
        ? t('panel.notice.cancelFailed', { detail: notice.detail || notice.text })
        : notice.text)
    : null;
  const announcement = noticeText || t('panel.stateLine', { state: stateLabel });
  const showAutoHint = !report && !running && bootstrapped && !bootError && phase === 'idle';
  const autoHintText = autoCheck
    ? (autoStarted ? t('panel.autoHint.done') : t('panel.autoHint.first'))
    : t('panel.autoHint.off');

  const copyMeta = {
    pluginVersion: version || BUILD_VERSION || null,
    checkedAt,
    mode,
    elapsedMs: report && Number.isFinite(report.elapsed_ms) ? report.elapsed_ms : null,
    stale: expired,
    degraded,
    now: Date.now(),
    dict: t,
  };
  /** Shared clipboard path: success feedback, or the in-panel textarea fallback. */
  const copyWithText = async (text, kind) => {
    const result = await copyText(text);
    if (!mountedRef.current) return result;
    if (result.ok) {
      setCopyFallback(null);
      setCopyFeedback({ id: Date.now(), kind: 'ok', message: t('copy.ok') });
      return result;
    }
    const reason = result.reason === 'unavailable'
      ? t('copy.unavailable')
      : `${t('copy.failed')}${result.message ? t('copy.failedDetail', { detail: result.message }) : ''}`;
    setCopyFeedback({ id: Date.now(), kind: 'error', message: reason });
    setCopyFallback({ id: Date.now(), kind, text });
    return result;
  };
  const onCopy = async (kind) => {
    if (!report) return;
    // A copy must never mutate the report or touch the network (v2.8).
    const text = kind === 'json' ? buildJsonReport(report) : buildMarkdownReport(report, copyMeta);
    await copyWithText(text, kind);
  };
  /** Copy the decision-first Markdown plan through the same clipboard seam. */
  const onCopyPlan = () => {
    if (!report) return;
    const text = buildActionPlanMarkdown(report, {
      ...copyMeta,
      degradedRun: degradedRunNotice || null,
    });
    void copyWithText(text, 'plan');
  };
  /** Row-level 「复制命令」 (v2.15). */
  const onCopyCommand = (command) => {
    if (typeof command === 'string' && command) void copyWithText(command, 'command');
  };
  /** Toolbar 「复制全部建议命令」: only `recommended` entries (v2.15). */
  const onCopyAllCommands = () => {
    const text = buildRecommendedCommands(report, t);
    if (!text) {
      setCopyFallback(null);
      setCopyFeedback({ id: Date.now(), kind: 'error', message: t('copy.noRecommended') });
      return;
    }
    void copyWithText(text, 'commands');
  };
  const toolbarActions = {
    onSearchInput: setSearchInput,
    onToggleActionable: () => setOnlyActionable(!onlyActionable),
    onToggleDependencies: () => toggleIncludeDependencies(),
    onSort: (value) => setSortBy(value),
    onDensity: (value) => setDensity(value),
    onToggleEcosystem: (key) => toggleEcosystem(key),
    onToggleStatus: (field) => toggleStatus(field),
    onClearFilters: () => {
      clearToolbarFilters();
      setSearchInput('');
    },
    onCopyAllCommands,
    onFastCheck: () => {
      void runCheck({ reason: 'fast', mode: 'fast', force: 1 });
    },
  };
  const clearAllFilters = () => {
    clearToolbarFilters();
    setSummaryFilter('toolCount');
    setSearchInput('');
  };
  const emptyFilterText = summaryFilter
    ? t('panel.filter.emptySummary', { label: filterLabel || summaryFilter })
    : searchQuery.trim()
      ? t('panel.filter.emptySearch', { query: searchQuery.trim() })
      : t('panel.filter.emptyGeneric');
  const toolbarPayload = {
    searchInput,
    searchQuery,
    ecosystems,
    statuses,
    includeDependencies,
    sortBy,
    density,
    onlyActionable,
  };
  const onPrimary = () => {
    void runCheck({ reason: 'manual', force: 1 });
  };
  const onCancel = () => {
    void cancelCurrentCheck();
  };
  const onRetryBootstrap = () => {
    void retryBootstrap();
  };

  return (
    <div style={S.root} data-dsh-cli-doctor="">
      <header style={S.header}>
        <div style={S.headerMain}>
          <h2 style={S.title}>{t('panel.title')}</h2>
          <span style={S.version}>{t('panel.version', { version: version || BUILD_VERSION || t('panel.versionUnknown') })}</span>
        </div>
        <div style={S.headerActions}>
          <span style={S.freshness}>{freshness}</span>
          <span style={S.state}>{t('panel.stateLine', { state: stateLabel })}</span>
          {report ? (
            <>
              <button
                type="button"
                style={S.copyPrimary}
                onClick={() => void onCopy('markdown')}
                aria-label={t('copy.markdownAria')}
              >
                {t('copy.markdown')}
              </button>
              <button
                type="button"
                style={S.button}
                onClick={() => void onCopy('json')}
                aria-label={t('copy.jsonAria')}
              >
                {t('copy.json')}
              </button>
              {copyFeedback ? (
                <span
                  data-dsh-cli-doctor-copy-feedback=""
                  style={copyFeedback.kind === 'ok' ? S.copyFeedback : S.copyFeedbackError}
                  role="status"
                  aria-live="polite"
                >
                  {copyFeedback.message}
                </span>
              ) : null}
            </>
          ) : null}
          {running ? (
            <button
              type="button"
              style={cancelling ? { ...S.dangerButton, ...S.buttonBusy } : S.dangerButton}
              onClick={onCancel}
              disabled={cancelling}
            >
              {cancelling ? t('panel.cancelling') : t('panel.cancel')}
            </button>
          ) : null}
          <button
            type="button"
            style={running ? { ...S.button, ...S.buttonBusy } : S.button}
            onClick={onPrimary}
            disabled={running}
          >
            {t('panel.primary')}
          </button>
        </div>
        {/* Phase-only live region: the 1 s wait ticker never writes here. */}
        <span role="status" aria-live="polite" aria-atomic="true" style={S.srOnly}>{announcement}</span>
      </header>

      <div
        style={S.body}
        data-dsh-cli-doctor-scroll=""
        aria-busy={running ? 'true' : 'false'}
      >
        {bootError ? (
          <div style={S.warnBanner} role="status">
            <span>{bootError.code === 'boot' ? t('panel.bootError') : bootError.message}</span>
            <button type="button" style={S.button} onClick={onRetryBootstrap}>
              {t('panel.retryConnect')}
            </button>
          </div>
        ) : null}

        {running ? (
          <p style={S.progress} aria-live="off">
            {`${t('panel.waitLine', { reason: waitPrefix, waited: formatDuration(waitedMs, t) })}${cancelling ? t('panel.cancellingSuffix') : ''}`}
          </p>
        ) : null}

        {noticeText ? (
          <p style={notice.kind === 'error' ? S.warnBanner : S.notice} role="status">
            {noticeText}
          </p>
        ) : null}

        {degradedRunNotice ? (
          <p style={S.degradedRun} role="status" data-dsh-cli-doctor-degraded-run="">
            {`${t('panel.degradedRun')}${degradedRunNotice.checkedAt ? t('panel.degradedRun.at', { age: relativeTime(degradedRunNotice.checkedAt, Date.now(), t) }) : ''}。`}
          </p>
        ) : null}

        {copyFallback ? (
          <div style={S.copyPanel} data-dsh-cli-doctor-copy="">
            <p style={S.copyHint}>
              {`${copyFeedback ? `${copyFeedback.message} ` : ''}${t('copy.fallbackHint', {
                kind: COPY_KIND_IDS.includes(copyFallback.kind) ? t(`copy.kind.${copyFallback.kind}`) : t('copy.kind.text'),
              })}`}
            </p>
            <textarea
              style={S.copyArea}
              readOnly
              value={copyFallback.text}
              aria-label={t('copy.fallbackAria')}
              rows={10}
              onFocus={(event) => {
                try {
                  event.currentTarget.select();
                } catch {
                  /* jsdom and some shells do not implement select(); manual copy still works. */
                }
              }}
            />
            <div style={S.copyActions}>
              <button type="button" style={S.button} onClick={() => setCopyFallback(null)}>
                {t('copy.close')}
              </button>
            </div>
          </div>
        ) : null}

        {phase === 'error' && error ? (
          <div style={S.alert} role="alert">
            <span>{t('panel.errorPrefix', { message: errorMessage(error, t) })}</span>
            <button type="button" style={S.button} onClick={onPrimary}>
              {t('panel.retry')}
            </button>
          </div>
        ) : null}

        {!report && bootstrapping ? <p style={S.hint}>{t('panel.readingSnapshot')}</p> : null}
        {!report && !running && !bootstrapping && !bootstrapped ? <p style={S.hint}>{t('panel.preparing')}</p> : null}

        {showAutoHint ? <p style={S.hint}>{autoHintText}</p> : null}

        {report ? (
          <>
            <SummaryBar counts={counts} filter={summaryFilter} onSelect={setSummaryFilter} degradedCount={degradedCount} t={t} />
            {degradedCount > 0 ? (
              <div style={S.degradedBanner} role="status" data-dsh-cli-doctor-degraded="">
                <p style={S.degradedTitle}>{t('panel.degraded.title', { count: degradedCount })}</p>
                <p style={S.degradedNote}>{t('panel.degraded.note')}</p>
                {degradedBanner.length ? (
                  <ul style={S.degradedList}>
                    {degradedBanner.map((entry, index) => (
                      <li key={`${index}-${entry.manager}-${entry.reason}`}>
                        {entry.detail
                          ? t('panel.degraded.entry', {
                            manager: degradedManagerLabel(entry.manager, t),
                            reason: entry.reasonLabel,
                            detail: entry.detail,
                          })
                          : t('panel.degraded.entryNoDetail', {
                            manager: degradedManagerLabel(entry.manager, t),
                            reason: entry.reasonLabel,
                          })}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
            <DecisionBrief
              plan={plan}
              open={planOpen}
              onToggle={() => setPlanOpen(!planOpen)}
              t={t}
            />
            <ActionPlan
              plan={plan}
              open={planOpen}
              mode={mode}
              stale={expired}
              degradedCount={degradedCount}
              degradedRun={degradedRunNotice}
              onCopy={onCopyPlan}
              onCopyCommand={onCopyCommand}
              t={t}
            />
            <Toolbar toolbar={toolbarPayload} actions={toolbarActions} searchRef={searchRef} running={running} t={t} />
            <ModeNote mode={mode} t={t} />
            {expired ? (
              <p style={S.expired} role="status">
                {t('panel.expired', { age: relativeTime(effectiveCheckedAt, Date.now(), t) })}
              </p>
            ) : null}
            <p style={S.meta}>
              <span>{t('panel.meta.generated', { value: formatTimestamp(report.generated_at, t) })}</span>
              <span>{t('panel.meta.scope', { value: formatScope(report, t) })}</span>
              <span>{t('panel.meta.elapsed', { value: formatDuration(report.elapsed_ms, t) })}</span>
              {modeLabel(mode, t) ? <span>{t('panel.meta.mode', { value: modeLabel(mode, t) })}</span> : null}
              {checkedAt ? (
                <span>{t('panel.meta.checkedAt', { value: formatTimestamp(checkedAt, t), age: relativeTime(checkedAt, Date.now(), t) })}</span>
              ) : null}
            </p>
            {skipped.length ? <p style={S.skipped}>{t('panel.skipped', { items: skipped.join(t('panel.skippedSeparator')) })}</p> : null}
            {summaryFilter ? (
              <div style={S.filterNote} role="status">
                <span>{t('panel.filter.active', { label: filterLabel || summaryFilter })}</span>
                <button type="button" style={S.button} onClick={() => setSummaryFilter(summaryFilter)}>
                  {t('panel.filter.clear')}
                </button>
              </div>
            ) : null}
            <HistoryDiff diff={diff} t={t} />
            {blocks.length ? (
              blocks.map((block) => (
                <EcosystemBlock
                  key={block.key}
                  block={block}
                  filterActive={filterActive}
                  degradedEntries={degradedByBlock[block.key] || []}
                  density={density}
                  expandedKeys={expandedKeys}
                  onToggleRow={toggleExpanded}
                  onCopyCommand={onCopyCommand}
                  t={t}
                />
              ))
            ) : (
              <div style={S.emptyState}>
                <p style={S.empty}>
                  {filterActive ? emptyFilterText : t('panel.filter.noTools')}
                </p>
                {filterActive ? (
                  <button type="button" style={S.button} onClick={clearAllFilters}>
                    {t('panel.filter.clear')}
                  </button>
                ) : null}
              </div>
            )}
            <p style={S.footer}>{t('panel.footer')}</p>
          </>
        ) : null}
      </div>
    </div>
  );
}
