/**
 * Report export builders (CONTRACT.md §v2.8).
 *
 * Pure functions only — no React, no DOM — so the panel can copy a report and
 * the unit tests can prove the exported text without rendering anything:
 *
 * - {@link buildMarkdownReport} produces the AI-friendly Markdown export: an
 *   overview of the check, the five summary counters plus dependency risk, the
 *   actionable tool details per ecosystem (status/recommendation/command/impact
 *   summary/note), dependency conflicts and unverified dependencies, the
 *   already-up-to-date tool names, skipped/degraded notes, the status semantics
 *   and the read-only policy.
 * - {@link buildJsonReport} is the untouched `check.js` report, pretty-printed.
 *
 * The read-only boundary is part of the exported text: commands are shown for
 * human review only, and the document never instructs the reader (or an agent)
 * to execute an upgrade. The plugin has no execution path at all.
 *
 * Every fixed sentence comes from the injected dictionary (CONTRACT.md §v2.17);
 * the report body `check.js` produces (`scope`, `note`, `operational_review`)
 * stays verbatim. `meta.dict` accepts a flat dictionary object or a translate
 * function such as the platform's `locale.bind(ns)`, and defaults to `zh`.
 *
 * @module dsh-cli-doctor/client/report
 */
import { toTranslate } from './locale.js';
import {
  KIND_TOOL,
  SUMMARY_FIELDS,
  depRiskLabel,
  formatDuration,
  formatScope,
  formatTimestamp,
  degradedManagerLabel,
  groupReport,
  modeCaveat,
  modeLabel,
  normalizeDegraded,
  recommendationFor,
  relativeTime,
  skippedChecks,
  statusFor,
  summarize,
  summaryLabel,
} from './view.js';

/** Text of a possibly missing field, or null. */
function textOf(value) {
  if (typeof value === 'string' && value) return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

/** `current → latest` version line, or a placeholder. */
function versionLine(item, t) {
  const current = textOf(item && item.current) || t('report.value.unverified');
  const latest = textOf(item && item.latest) || t('report.value.targetUnknown');
  return `${current} → ${latest}`;
}

/** One-line dependency impact summary for a tool/dep entry. */
function impactSummary(item, t) {
  const tool = item && typeof item === 'object' ? item : {};
  const impact = tool.impact && typeof tool.impact === 'object' ? tool.impact : null;
  if (!impact || impact.checked !== true) return t('report.impact.unchecked');
  const dependents = Array.isArray(impact.dependents) ? impact.dependents.length : 0;
  const indirect = Array.isArray(impact.indirect) ? impact.indirect.length : 0;
  const uncertain = Array.isArray(impact.uncertain) ? impact.uncertain.length : 0;
  const scope = textOf(impact.scope) || t('report.value.unknown');
  return t('report.impact.summary', { dependents, indirect, uncertain, scope });
}

/** Appended lines for one tool in the actionable section. */
function toolDetailLines(item, t) {
  const [status] = statusFor(item, KIND_TOOL, t);
  const [recommendation, , explanation] = recommendationFor(item, KIND_TOOL, t);
  const lines = [
    `- ${t('report.detail.current', { value: textOf(item && item.current) || t('report.value.unverified') })}`,
    `- ${t('report.detail.latest', { value: textOf(item && item.latest) || t('report.value.targetUnknown') })}`,
    `- ${t('report.detail.status', { value: status })}`,
    `- ${explanation
      ? t('report.detail.recommendationWhy', { value: recommendation, why: explanation })
      : t('report.detail.recommendation', { value: recommendation })}`,
  ];
  const command = textOf(item && item.upgrade_cmd);
  if (command) lines.push(`- ${t('report.detail.command', { command })}`);
  const anomaly = textOf(item && item.version_line_anomaly);
  if (anomaly && anomaly !== 'true' && anomaly !== 'false') lines.push(`- ${t('report.detail.versionLine', { value: anomaly })}`);
  lines.push(`- ${t('report.detail.impact', { value: impactSummary(item, t) })}`);
  const note = textOf(item && item.note);
  if (note) lines.push(`- ${t('report.detail.note', { value: note })}`);
  return lines;
}

/**
 * Build the AI-friendly Markdown export of one diagnosis report.
 *
 * @param report - the Host report (CONTRACT.md §4; missing/null tolerated).
 * @param meta - panel-side context: `pluginVersion`, `checkedAt`, `mode`,
 *   `elapsedMs`, `stale`, the Host's `degraded` entries, an optional `now`
 *   epoch (for deterministic relative-time text in tests) and an optional `dict`
 *   (dictionary or translate function; defaults to `zh`). Omitted fields fall
 *   back to the report.
 * @returns the Markdown document.
 */
export function buildMarkdownReport(report, meta = {}) {
  const safeReport = report && typeof report === 'object' ? report : {};
  const safeMeta = meta && typeof meta === 'object' ? meta : {};
  const t = toTranslate(safeMeta.dict);
  const now = typeof safeMeta.now === 'number' && Number.isFinite(safeMeta.now) ? safeMeta.now : Date.now();
  const counts = summarize(safeReport, t);
  const checkedAt = textOf(safeMeta.checkedAt) || textOf(safeReport.generated_at);
  const mode = textOf(safeMeta.mode);
  const elapsedMs = Number.isFinite(safeMeta.elapsedMs)
    ? safeMeta.elapsedMs
    : (Number.isFinite(safeReport.elapsed_ms) ? safeReport.elapsed_ms : null);
  const pluginVersion = textOf(safeMeta.pluginVersion);
  const stale = safeMeta.stale === true;
  // The Host carries `degraded` on the check response / snapshot summary, while
  // older shapes nested it in the report; accept both and dedupe (§v2.9).
  const degraded = normalizeDegraded([
    ...(Array.isArray(safeMeta.degraded) ? safeMeta.degraded : []),
    ...(Array.isArray(safeReport.degraded) ? safeReport.degraded : []),
  ], t);
  const blocks = groupReport(safeReport, t);
  const lines = [];

  lines.push(t('report.title'), '');
  lines.push(t('report.readOnlyBanner'), '');

  lines.push(t('report.section.basics'), '');
  lines.push(`- ${t('report.field.pluginVersion', { value: pluginVersion || t('report.value.unknown') })}`);
  lines.push(`- ${t('report.field.generatedAt', { value: formatTimestamp(safeReport.generated_at, t) })}`);
  lines.push(`- ${checkedAt
    ? t('report.field.checkedAtWithAge', { value: formatTimestamp(checkedAt, t), age: relativeTime(checkedAt, now, t) })
    : t('report.field.checkedAt', { value: t('report.value.timeUnknown') })}`);
  lines.push(`- ${t('report.field.mode', { value: modeLabel(mode, t) || t('report.value.unknown') })}`);
  lines.push(`- ${t('report.field.elapsed', { value: formatDuration(elapsedMs, t) })}`);
  lines.push(`- ${t('report.field.scope', { value: formatScope(safeReport, t) })}`);
  lines.push(`- ${t('report.field.dataState', { value: stale ? t('report.dataState.stale') : t('report.dataState.fresh') })}`);
  if (modeCaveat(mode, t)) lines.push(`- ${t('report.field.modeCaveat', { value: modeCaveat(mode, t) })}`);
  if (degraded.length) {
    const managers = degraded.map((entry) => degradedManagerLabel(entry.manager, t));
    lines.push(`- ${t('report.field.degraded', { count: degraded.length, managers: [...new Set(managers)].join(t('report.listSeparator')) })}`);
  }
  lines.push('');

  lines.push(t('report.section.summary'), '');
  lines.push(t('report.summary.header'), t('report.summary.divider'));
  for (const [field] of SUMMARY_FIELDS) lines.push(`| ${summaryLabel(field, t)} | ${counts[field]} |`);
  lines.push(`| ${t('report.summary.depCount')} | ${counts.depCount} |`);
  lines.push(`| ${depRiskLabel('conflictCount', t)} | ${counts.conflictCount} |`);
  lines.push(`| ${depRiskLabel('uncertainCount', t)} | ${counts.uncertainCount} |`);
  lines.push('', t('report.summary.note'), '');

  lines.push(t('report.section.actionable'), '');
  let actionableCount = 0;
  for (const block of blocks) {
    const actionable = block.tools.filter((tool) => statusFor(tool, KIND_TOOL, t)[1] !== 'steady');
    if (!actionable.length) continue;
    lines.push(`### ${block.title}`, '');
    for (const tool of actionable) {
      actionableCount += 1;
      const name = textOf(tool && tool.name) || t('report.value.unknownTool');
      lines.push(`#### ${name}`, '');
      for (const line of toolDetailLines(tool, t)) lines.push(line);
      lines.push('');
    }
  }
  if (!actionableCount) lines.push(`- ${t('report.actionable.none')}`, '');

  lines.push(t('report.section.dependencies'), '');
  const conflictLines = [];
  const uncertainLines = [];
  for (const block of blocks) {
    for (const dep of block.deps) {
      const name = textOf(dep && dep.name) || t('report.value.unknownDep');
      const impact = dep && dep.impact && typeof dep.impact === 'object' ? dep.impact : {};
      for (const entry of Array.isArray(impact.conflicts) ? impact.conflicts : []) {
        const target = entry && typeof entry === 'object' ? entry : {};
        const conflictName = textOf(target.name) || t('report.value.unknownDep');
        const requirement = textOf(target.requirement);
        conflictLines.push(`- ${t('report.dep.conflictLine', {
          name,
          versions: versionLine(dep, t),
          target: requirement ? t('report.dep.conflictTarget', { name: conflictName, requirement }) : conflictName,
        })}`);
      }
      for (const entry of Array.isArray(impact.uncertain) ? impact.uncertain : []) {
        const target = entry && typeof entry === 'object' ? entry : {};
        const uncertainName = textOf(target.name) || t('report.value.unknownDep');
        const requirement = textOf(target.requirement);
        const reason = textOf(target.reason) || t('report.dep.reasonFallback');
        uncertainLines.push(`- ${t('report.dep.conflictLine', {
          name,
          versions: versionLine(dep, t),
          target: requirement
            ? t('report.dep.uncertainTarget', { name: uncertainName, requirement, reason })
            : t('report.dep.uncertainTargetPlain', { name: uncertainName, reason }),
        })}`);
      }
    }
  }
  lines.push(t('report.dep.conflicts', { count: conflictLines.length }), '');
  if (conflictLines.length) lines.push(...conflictLines);
  else lines.push(`- ${t('report.dep.noConflicts')}`);
  lines.push('');
  lines.push(t('report.dep.uncertain', { count: uncertainLines.length }), '');
  if (uncertainLines.length) lines.push(...uncertainLines);
  else lines.push(`- ${t('report.dep.noUncertain')}`);
  lines.push('');

  lines.push(t('report.section.steady'), '');
  let steadyCount = 0;
  for (const block of blocks) {
    const steady = block.tools
      .filter((tool) => statusFor(tool, KIND_TOOL, t)[1] === 'steady')
      .map((tool) => textOf(tool && tool.name))
      .filter(Boolean);
    if (!steady.length) continue;
    steadyCount += steady.length;
    lines.push(`- ${t('report.steady.line', { title: block.title, count: steady.length, names: steady.join(t('report.listSeparator')) })}`);
  }
  if (!steadyCount) lines.push(`- ${t('report.steady.none')}`);
  lines.push('');

  lines.push(t('report.section.skipped'), '');
  const skipped = skippedChecks(safeReport);
  if (skipped.length) {
    for (const entry of skipped) lines.push(`- ${t('report.skipped.line', { value: entry })}`);
  }
  if (degraded.length) {
    lines.push(t('report.degraded.heading', { count: degraded.length }), '');
    for (const entry of degraded) {
      const manager = degradedManagerLabel(entry.manager, t);
      lines.push(`- ${entry.detail
        ? t('report.degraded.line', { manager, reason: entry.reasonLabel, detail: entry.detail })
        : t('report.degraded.lineNoDetail', { manager, reason: entry.reasonLabel })}`);
    }
    lines.push('', t('report.degraded.note'), '');
  }
  if (!skipped.length && !degraded.length) lines.push(`- ${t('report.degraded.none')}`);
  lines.push('');

  lines.push(t('report.section.semantics'), '');
  lines.push(`- ${t('report.semantics.update')}`);
  lines.push(`- ${t('report.semantics.recommended')}`);
  lines.push(`- ${t('report.semantics.review')}`);
  lines.push(`- ${t('report.semantics.unknown')}`);
  lines.push(`- ${t('report.semantics.anomaly')}`);
  lines.push(`- ${t('report.semantics.depCandidate')}`);
  lines.push('');

  lines.push(t('report.section.readOnly'), '');
  lines.push(`- ${t('report.readOnly.policy')}`);
  lines.push(`- ${t('report.readOnly.commands')}`);
  lines.push('');

  lines.push(t('report.section.source'), '');
  lines.push(`- ${t('report.source.data')}`);
  lines.push(`- ${t('report.source.times', {
    checkedAt: checkedAt ? formatTimestamp(checkedAt, t) : t('report.value.timeUnknown'),
    generatedAt: formatTimestamp(safeReport.generated_at, t),
  })}`);
  lines.push('');

  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n')}`;
}

/**
 * Build the toolbar's 「复制全部建议命令」 clipboard text (CONTRACT.md §v2.15).
 *
 * Only entries whose recommendation tone is `recommended` are included — never
 * `review`/`blocked` tools — and every command carries a source comment so the
 * paste target stays auditable. Commands are for human review only; the plugin
 * never executes them.
 *
 * @param report - the Host report (anything; null tolerated).
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns the clipboard text, or '' when there is nothing safe to copy.
 */
export function buildRecommendedCommands(report, dict) {
  const t = toTranslate(dict);
  const lines = [];
  for (const block of groupReport(report, t)) {
    for (const tool of block.tools) {
      if (recommendationFor(tool, KIND_TOOL, t)[1] !== 'recommended') continue;
      const command = textOf(tool && tool.upgrade_cmd);
      if (!command) continue;
      const name = textOf(tool && tool.name) || t('report.value.unknownTool');
      lines.push(t('report.commands.comment', { title: block.title, name }));
      lines.push(command);
    }
  }
  return lines.join('\n');
}

/**
 * Build the untouched, pretty-printed JSON export of one report.
 *
 * @param report - the Host report (anything; `null` stringifies as `null`).
 * @returns the exact `check.js` JSON with two-space indentation.
 */
export function buildJsonReport(report) {
  return JSON.stringify(report ?? null, null, 2);
}
