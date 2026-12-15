/**
 * Read-only action plan for CLI Doctor (CONTRACT.md §v3.1).
 *
 * A report is an inventory; an action plan is a decision aid. This module
 * collapses the same tool-level recommendation semantics the panel renders
 * into four buckets (blocked, safe, review, unknown), surfaces dependency
 * risks separately, and formats a copyable Markdown plan.
 *
 * Everything here is pure and dictionary-driven: no React, no DOM, no network
 * and no mutation of the report. The plan never executes, offers to execute or
 * validates an upgrade command — commands are printed for human review only.
 *
 * @module dsh-cli-doctor/client/plan
 */
import { toTranslate } from './locale.js';
import {
  KIND_TOOL,
  candidateBelowCurrent,
  degradedManagerLabel,
  formatDuration,
  formatTimestamp,
  groupReport,
  managerTitle,
  modeLabel,
  normalizeDegraded,
  recommendationFor,
  relativeTime,
  statusFor,
} from './view.js';

/** Buckets in the order the panel and exported plan present them. */
export const PLAN_BUCKETS = ['blocked', 'safe', 'review', 'unknown'];

/** Map a recommendation tone onto its action-plan bucket, or null for steady. */
function bucketForTone(tone) {
  if (tone === 'blocked') return 'blocked';
  if (tone === 'recommended') return 'safe';
  if (tone === 'review') return 'review';
  if (tone === 'unknown') return 'unknown';
  return null;
}

/** Text of a possibly missing field, or ''. */
function textOf(value) {
  if (typeof value === 'string' && value) return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

/** Stable, collision-free key for one tool entry in the plan. */
function nextKey(seen, manager, name) {
  const base = `${manager}:${name || 'unknown-tool'}`;
  const occurrence = seen.get(base) || 0;
  seen.set(base, occurrence + 1);
  return occurrence === 0 ? base : `${base}#${occurrence + 1}`;
}

/**
 * Derive the decision-first view of one report.
 *
 * Tools are bucketed by the *same* `recommendationFor` / `statusFor` semantics
 * used by the cards, summary cards and filters. A `steady` tool is not an
 * action and is omitted. Safe entries only advertise a copyable command when
 * it satisfies the v1 command-visibility rule. Dependency rows are never
 * promoted to update commands; only their conflict/uncertainty counts are
 * surfaced as risks.
 *
 * @param report - the Host report (anything; null tolerated).
 * @param dict - dictionary or translate function (defaults to `zh`).
 * @returns `{buckets, counts, primary, dependencyRisks, conflictCount,
 *   uncertainCount, dependencyRiskCount}`.
 */
export function buildActionPlan(report, dict) {
  const t = toTranslate(dict);
  const buckets = { blocked: [], safe: [], review: [], unknown: [] };
  const seen = new Map();

  for (const block of groupReport(report, t)) {
    for (const tool of block.tools) {
      const [statusLabel, statusTone] = statusFor(tool, KIND_TOOL, t);
      const [recommendation, recommendationTone, rationale] = recommendationFor(tool, KIND_TOOL, t);
      const bucket = bucketForTone(recommendationTone);
      if (!bucket) continue;

      const name = textOf(tool && tool.name) || t('panel.card.unknownTool');
      const command = textOf(tool && tool.upgrade_cmd);
      const showCommand = Boolean(command)
        && tool.outdated === true
        && !candidateBelowCurrent(tool)
        && recommendationTone !== 'blocked';

      buckets[bucket].push({
        key: nextKey(seen, block.key, name),
        manager: block.key,
        name,
        current: textOf(tool && tool.current),
        latest: textOf(tool && tool.latest),
        status: statusLabel,
        statusTone,
        recommendation,
        recommendationTone,
        rationale,
        command,
        showCommand,
        majorJump: Boolean(tool && tool.major_jump === true),
      });
    }
  }

  const dependencyRisks = [];
  const depSeen = new Map();
  for (const block of groupReport(report, t)) {
    for (const dep of block.deps) {
      const impact = dep && typeof dep.impact === 'object' && !Array.isArray(dep.impact) ? dep.impact : {};
      const conflicts = Array.isArray(impact.conflicts) ? impact.conflicts.length : 0;
      const uncertain = Array.isArray(impact.uncertain) ? impact.uncertain.length : 0;
      if (!conflicts && !uncertain) continue;
      const depName = textOf(dep && dep.name) || t('report.value.unknownDep');
      dependencyRisks.push({
        key: nextKey(depSeen, `${block.key}:dep`, depName),
        manager: block.key,
        name: depName,
        current: textOf(dep && dep.current),
        latest: textOf(dep && dep.latest),
        conflicts,
        uncertain,
      });
    }
  }

  const counts = {
    blocked: buckets.blocked.length,
    safe: buckets.safe.length,
    review: buckets.review.length,
    unknown: buckets.unknown.length,
    total: buckets.blocked.length + buckets.safe.length + buckets.review.length + buckets.unknown.length,
  };
  let primary = 'done';
  if (counts.blocked > 0) primary = 'blocked';
  else if (counts.safe > 0) primary = 'safe';
  else if (counts.review > 0) primary = 'review';
  else if (counts.unknown > 0) primary = 'unknown';

  return {
    buckets,
    counts,
    primary,
    dependencyRisks,
    dependencyRiskCount: dependencyRisks.length,
    conflictCount: dependencyRisks.filter((entry) => entry.conflicts > 0).length,
    uncertainCount: dependencyRisks.filter((entry) => entry.uncertain > 0).length,
  };
}

/** Human label for a bucket count line in the exported plan. */
function headline(plan, t) {
  const primary = PLAN_BUCKETS.includes(plan.primary) ? plan.primary : 'done';
  const count = primary === 'done' ? 0 : plan.counts[primary];
  return {
    headline: t(`plan.brief.headline.${primary}`, { count }),
    detail: t(`plan.brief.detail.${primary}`),
  };
}

/**
 * Format the actionable Markdown plan (CONTRACT.md §v3.1).
 *
 * It is self-contained: scope, trust warnings (fast/stale/degraded), the four
 * action buckets, dependency risks, verification guidance and the read-only
 * policy. Commands are shown only for safe tools that pass the command
 * visibility rule, each with an explicit "manual review" label.
 *
 * @param report - the Host report (anything; null tolerated).
 * @param meta - `checkedAt`, `mode`, `elapsedMs`, `stale`, `degraded`,
 *   `degradedRun`, `pluginVersion`, optional `now` and `dict`.
 * @returns the Markdown document.
 */
export function buildActionPlanMarkdown(report, meta = {}) {
  const safeMeta = meta && typeof meta === 'object' ? meta : {};
  const t = toTranslate(safeMeta.dict);
  const plan = buildActionPlan(report, t);
  const now = typeof safeMeta.now === 'number' && Number.isFinite(safeMeta.now) ? safeMeta.now : Date.now();
  const mode = textOf(safeMeta.mode);
  const checkedAt = textOf(safeMeta.checkedAt) || textOf(report && report.generated_at);
  const degraded = normalizeDegraded([
    ...(Array.isArray(safeMeta.degraded) ? safeMeta.degraded : []),
    ...(report && Array.isArray(report.degraded) ? report.degraded : []),
  ], t);
  const lines = [];

  lines.push(`# ${t('plan.title')}`, '', t('plan.md.readOnly'), '');
  lines.push(`- ${t('report.field.pluginVersion', { value: textOf(safeMeta.pluginVersion) || t('report.value.unknown') })}`);
  if (checkedAt) {
    lines.push(`- ${t('plan.md.checkedAt', {
      value: formatTimestamp(checkedAt, t),
      age: relativeTime(checkedAt, now, t),
    })}`);
  }
  if (mode) lines.push(`- ${t('report.field.mode', { value: modeLabel(mode, t) || t('report.value.unknown') })}`);
  if (Number.isFinite(safeMeta.elapsedMs)) {
    lines.push(`- ${t('plan.md.elapsed', { value: formatDuration(safeMeta.elapsedMs, t) })}`);
  }
  lines.push('');

  if (mode === 'fast') lines.push(`> ${t('plan.trust.fast')}`, '');
  if (safeMeta.stale === true) lines.push(`> ${t('plan.trust.stale')}`, '');
  if (degraded.length) {
    lines.push(`> ${t('plan.trust.degraded', { count: degraded.length })}`, '');
    for (const entry of degraded) {
      const detail = entry.detail ? ` — ${entry.detail}` : '';
      lines.push(`> - ${t('plan.md.degradedManager', {
        manager: degradedManagerLabel(entry.manager, t),
        reason: entry.reasonLabel,
      })}${detail}`);
    }
    lines.push('');
  }
  if (safeMeta.degradedRun) lines.push(`> ${t('plan.trust.degradedRun')}`, '');

  const summary = headline(plan, t);
  lines.push(`## ${t('plan.brief.title')}`, '', `**${summary.headline}** ${summary.detail}`, '');
  lines.push(t('plan.md.summary', {
    blocked: plan.counts.blocked,
    safe: plan.counts.safe,
    review: plan.counts.review,
    unknown: plan.counts.unknown,
  }), '');

  const sections = [
    ['blocked', 'plan.md.heading.blocked', 'plan.hint.blocked', 'plan.empty.blocked'],
    ['safe', 'plan.md.heading.safe', 'plan.hint.safe', 'plan.empty.safe'],
    ['review', 'plan.md.heading.review', 'plan.hint.review', 'plan.empty.review'],
    ['unknown', 'plan.md.heading.unknown', 'plan.hint.unknown', 'plan.empty.unknown'],
  ];
  for (const [bucket, headingKey, hintKey, emptyKey] of sections) {
    const entries = plan.buckets[bucket];
    lines.push(t(headingKey, { count: entries.length }), '', t(hintKey), '');
    if (!entries.length) {
      lines.push(`- ${t(emptyKey)}`, '');
      continue;
    }
    for (const entry of entries) {
      lines.push(t('plan.md.item', {
        name: entry.name,
        manager: managerTitle(entry.manager, t),
        current: entry.current || t('report.value.unverified'),
        latest: entry.latest || t('report.value.targetUnknown'),
      }));
      lines.push(`  - ${t('plan.md.reason', { label: entry.recommendation, why: entry.rationale })}`);
      if (bucket === 'safe' && entry.showCommand) {
        lines.push(`  - ${t('plan.md.command', { command: entry.command })}`);
      }
    }
    lines.push('');
  }

  lines.push(`## ${t('plan.section.dependencies')}`, '');
  if (!plan.dependencyRiskCount) {
    lines.push(`- ${t('plan.dependencies.none')}`, '');
  } else {
    lines.push(t('plan.dependencies.summary', {
      count: plan.dependencyRiskCount,
      conflicts: plan.conflictCount,
      uncertain: plan.uncertainCount,
    }), '');
    for (const entry of plan.dependencyRisks) {
      lines.push(t('plan.dependencies.line', {
        name: entry.name,
        manager: managerTitle(entry.manager, t),
        conflicts: entry.conflicts,
        uncertain: entry.uncertain,
      }));
    }
    lines.push('');
  }

  lines.push(`## ${t('plan.section.verify')}`, '', t('plan.verify.body'), '');
  lines.push(t('plan.disclaimer'), '');
  lines.push(t('report.source.data'), '');
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n')}`;
}
