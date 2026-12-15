#!/usr/bin/env node
/**
 * Independent contract check for the pure view layer (`dsh/src/client/view.js`).
 *
 * This file is imported directly (it has no dependencies), so it verifies the
 * status/recommendation semantics and the malformed-input tolerance of CONTRACT
 * §3.4/§4 **and the v2 dependency semantics of CONTRACT §v2.3** without going
 * through the panel or the author's tests:
 *
 *   - tool-layer status/recommendation semantics are unchanged from v1;
 *   - a dependency whose `outdated` field was never reported is
 *     「候选更新 · 待核验」, never 「有可用更新」, and its recommendation is
 *     「依赖更新需人工核验」 — the v1 「有可用更新」+「无法判断」pair must be gone;
 *   - `summarize()` keeps the five tool-layer counters and adds the v2
 *     dependency counters (`depCount`, `conflictCount`, `uncertainCount`).
 *
 * Usage: node dsh/test/e2e/view-contract.mjs
 */

import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const VIEW_PATH = path.resolve(HERE, '..', '..', 'src', 'client', 'view.js')

const view = await import(pathToFileURL(VIEW_PATH).href)
const reportModule = await import(pathToFileURL(path.resolve(HERE, '..', '..', 'src', 'client', 'report.js')).href)
const clipboardModule = await import(pathToFileURL(path.resolve(HERE, '..', '..', 'src', 'client', 'clipboard.js')).href)
const clientLocale = await import(pathToFileURL(path.resolve(HERE, '..', '..', 'src', 'client', 'locale.js')).href)
const clientApi = await import(pathToFileURL(path.resolve(HERE, '..', '..', 'src', 'client', 'api.js')).href)
const clientPlan = await import(pathToFileURL(path.resolve(HERE, '..', '..', 'src', 'client', 'plan.js')).href)
const { buildMarkdownReport, buildJsonReport } = reportModule
const { copyText, COPY_FEEDBACK_MS, CLIPBOARD_UNAVAILABLE_TEXT, CLIPBOARD_FAILED_TEXT } = clipboardModule

let pass = 0
let fail = 0
const failures = []

function ok(label, detail = '') {
  pass += 1
  process.stdout.write(`PASS: ${label}${detail ? ` (${detail})` : ''}\n`)
}

function bad(label, detail = '') {
  fail += 1
  failures.push(`${label}${detail ? `: ${detail}` : ''}`)
  process.stdout.write(`FAIL: ${label}${detail ? `: ${detail}` : ''}\n`)
}

function truthy(label, value, detail = '') {
  if (value) ok(label, detail)
  else bad(label, detail)
}

function eq(label, expected, actual) {
  if (Object.is(expected, actual)) ok(label, String(actual))
  else bad(label, `expected ${JSON.stringify(expected)} actual ${JSON.stringify(actual)}`)
}

function noThrow(label, fn) {
  try {
    const value = fn()
    ok(label, typeof value === 'object' ? 'returned an object' : String(value))
    return value
  } catch (error) {
    bad(label, `threw ${error && error.message ? error.message : String(error)}`)
    return undefined
  }
}

/** statusFor/recommendationFor return `[label, tone, ...]`; tolerate a bare label too. */
function labelOf(result) {
  return Array.isArray(result) ? result[0] : result
}

function toneOf(result) {
  return Array.isArray(result) ? result[1] : undefined
}

const TOOL = view.KIND_TOOL
const DEP = view.KIND_DEP

process.stdout.write(`---- view.js loaded from ${VIEW_PATH} ----\n`)

/* ------------------------------------------------------------- statusFor --- */

process.stdout.write('\n---- statusFor ----\n')
const statusCases = [
  ['candidate below current -> 版本线异常', { current: '2.0.0', latest: '1.9.0', outdated: true }, TOOL, '版本线异常'],
  ['explicit outdated true -> 有可用更新', { current: '1.0.0', latest: '2.0.0', outdated: true }, TOOL, '有可用更新'],
  ['outdated null -> 目标待核验', { current: '1.0.0', latest: '2.0.0', outdated: null }, TOOL, '目标待核验'],
  ['missing latest -> 目标待核验', { current: '1.0.0', latest: null, outdated: false }, TOOL, '目标待核验'],
  ['outdated false with latest -> 未检出更新', { current: '1.0.0', latest: '1.0.0', outdated: false }, TOOL, '未检出更新'],
  ['empty item -> 目标待核验', {}, TOOL, '目标待核验'],
  // v2 dependency semantics (CONTRACT §v2.3): "any latest" alone no longer
  // promotes a dependency to 有可用更新.
  ['dependency without outdated -> 候选更新 · 待核验', { current: '1.0.0', latest: '1.1.0', outdated: null }, DEP, '候选更新 · 待核验'],
  ['dependency with latest but no outdated field -> 候选更新 · 待核验', { current: '1.0.0', latest: '1.1.0' }, DEP, '候选更新 · 待核验'],
  ['dependency with outdated true -> 有可用更新', { current: '1.0.0', latest: '1.1.0', outdated: true }, DEP, '有可用更新'],
  ['dependency with no target -> 目标待核验', { current: '1.0.0', latest: null, outdated: null }, DEP, '目标待核验'],
]
for (const [label, item, kind, expected] of statusCases) {
  const result = noThrow(`statusFor ${label}`, () => view.statusFor(item, kind))
  eq(`statusFor ${label}`, expected, labelOf(result))
}

eq('dependency 候选更新 carries the review tone', 'review', toneOf(view.statusFor(statusCases[6][1], DEP)))
eq('dependency 有可用更新 keeps the update tone', 'update', toneOf(view.statusFor(statusCases[8][1], DEP)))

/* ----------------------------------------------------- recommendationFor --- */

process.stdout.write('\n---- recommendationFor ----\n')
const recCases = [
  ['candidate below current -> 暂不建议', { current: '2.0.0', latest: '1.9.0', outdated: true }, TOOL, '暂不建议'],
  ['no target version -> 无法判断', { current: '1.0.0', latest: null, outdated: null }, TOOL, '无法判断'],
  ['outdated false -> 无需更新', { current: '1.0.0', latest: '1.0.0', outdated: false }, TOOL, '无需更新'],
  ['impact unchecked -> 影响待核验', { current: '1.0.0', latest: '2.0.0', outdated: true }, TOOL, '影响待核验'],
  ['declared conflicts -> 暂不建议', { current: '1.0.0', latest: '2.0.0', outdated: true, impact: { checked: true, conflicts: [{ name: 'x' }] } }, TOOL, '暂不建议'],
  ['clean impact -> 建议更新', { current: '1.0.0', latest: '2.0.0', outdated: true, impact: { checked: true, dependents: [], indirect: [], conflicts: [], uncertain: [] } }, TOOL, '建议更新'],
  // v2: a dependency without an outdated verdict never says 无法判断. Impact
  // state keeps its precedence (unchecked impact is stronger advice), and the
  // plain manual-review label is the clean-impact fallback.
  ['dependency without outdated + unchecked impact -> 影响待核验', { current: '1.0.0', latest: '1.1.0', outdated: null }, DEP, '影响待核验'],
  ['dependency without outdated + clean checked impact -> 依赖更新需人工核验', { current: '1.0.0', latest: '1.1.0', outdated: null, impact: { checked: true, dependents: [], indirect: [], conflicts: [], uncertain: [] } }, DEP, '依赖更新需人工核验'],
  ['dependency no target -> 无法判断', { current: '1.0.0', latest: null, outdated: null }, DEP, '无法判断'],
]
for (const [label, item, kind, expected] of recCases) {
  const result = noThrow(`recommendationFor ${label}`, () => view.recommendationFor(item, kind))
  eq(`recommendationFor ${label}`, expected, labelOf(result))
}

eq('dependency manual review carries the review tone', 'review', toneOf(view.recommendationFor(recCases[7][1], DEP)))

/* ----------------------------------------------- dependency consistency ---- */

process.stdout.write('\n---- dependency semantics must never contradict themselves ----\n')
const depItems = [
  { name: 'dep-null-outdated', current: '1.0.0', latest: '1.1.0', outdated: null },
  { name: 'dep-missing-outdated', current: '1.0.0', latest: '1.1.0' },
  { name: 'dep-true', current: '1.0.0', latest: '1.1.0', outdated: true },
  { name: 'dep-false', current: '1.0.0', latest: '1.0.0', outdated: false },
  { name: 'dep-no-latest', current: '1.0.0', latest: null, outdated: null },
  { name: 'dep-below-current', current: '2.0.0', latest: '1.0.0', outdated: true },
  { name: 'dep-clean-impact', current: '1.0.0', latest: '1.1.0', outdated: null, impact: { checked: true, dependents: [], indirect: [], conflicts: [], uncertain: [] } },
]
for (const item of depItems) {
  const status = view.statusFor(item, DEP)
  const recommendation = view.recommendationFor(item, DEP)
  const statusLabel = labelOf(status)
  const recLabel = labelOf(recommendation)
  if (statusLabel === '有可用更新' && recLabel === '无法判断') {
    bad(`v1 contradiction gone for ${item.name}`, 'still renders 有可用更新 + 无法判断')
  } else {
    ok(`v1 contradiction gone for ${item.name}`, `${statusLabel} / ${recLabel}`)
  }
  if (item.outdated == null && item.latest) {
    if (String(statusLabel).includes('候选更新')) ok(`${item.name} is labelled 候选更新`)
    else bad(`${item.name} is not labelled 候选更新: ${statusLabel}`)
    eq(`${item.name} never says 无法判断`, false, recLabel === '无法判断')
    eq(`${item.name} never promises a safe update`, false, recLabel === '建议更新')
  }
  if (item.name === 'dep-clean-impact') {
    eq('clean-impact dependency advice', '依赖更新需人工核验', recLabel)
  }
  if (item.outdated === true && !view.candidateBelowCurrent(item)) eq(`${item.name} keeps 有可用更新`, '有可用更新', statusLabel)
  if (item.outdated === true && view.candidateBelowCurrent(item)) eq(`${item.name} stays a version-line anomaly`, '版本线异常', statusLabel)
  if (item.latest && item.latest !== null && item.outdated !== true && item.outdated != null) {
    eq(`${item.name} no longer claims 有可用更新 without a verdict`, false, statusLabel === '有可用更新')
  }
}

/* ------------------------------------------------------- groupReport/misc --- */

process.stdout.write('\n---- grouping and counters ----\n')

const goodReport = {
  generated_at: '2026-10-13T07:00:00.000Z',
  scope: '本机 CLI 工具与依赖包版本现状（只读检查）',
  elapsed_ms: 1234,
  skipped: ['brew services'],
  managers: {
    homebrew: {
      tools: [
        { name: 'a', current: '1.0.0', latest: '2.0.0', outdated: true, impact: { checked: true, conflicts: [], dependents: [], indirect: [] } },
        { name: 'b', current: '1.0.0', latest: null, outdated: null },
      ],
      deps: [
        {
          name: 'd1',
          current: '1.0.0',
          latest: '1.1.0',
          outdated: null,
          impact: { checked: true, dependents: [], indirect: [], conflicts: [{ name: 'a', requirement: '<2' }], uncertain: [] },
        },
        {
          name: 'd2',
          current: '1.0.0',
          latest: '1.1.0',
          outdated: null,
          impact: { checked: true, dependents: [], indirect: [], conflicts: [], uncertain: [{ name: 'a' }] },
        },
      ],
    },
    npm_global: { tools: [], deps: [] },
    python_pip: { tools: [{ name: 'c', current: '3.0.0', latest: '2.0.0', outdated: true }], deps: [] },
    rust_bun_uv: { tools: [], deps: [] },
    self_updating: { tools: [], deps: [] },
  },
}

const blocks = noThrow('groupReport(goodReport)', () => view.groupReport(goodReport)) ?? []
eq('groupReport keeps contract order and skips empty managers', 'homebrew,python_pip', blocks.map((block) => block.key).join(','))
eq('groupReport keeps both layers', true, Array.isArray(blocks[0]?.tools) && Array.isArray(blocks[0]?.deps))

const summary = noThrow('summarize(goodReport)', () => view.summarize(goodReport)) ?? {}
const summaryDetail = JSON.stringify(summary).slice(0, 400)
eq('toolCount counts tools only', 3, summary.toolCount)
eq('unknownCount counts 目标待核验/版本线异常 tools', 2, summary.unknownCount)
eq('recommendedCount counts 建议更新 tools', 1, summary.recommendedCount)
eq('reviewCount counts 需核验或暂缓 tools', 1, summary.reviewCount)
// v2 counters (CONTRACT §v2.2/§v2.3): dependency layer is counted separately and
// never changes the five tool-layer counters above.
eq('depCount counts the dependency layer', 2, summary.depCount)
eq('conflictCount counts dependency conflicts', 1, summary.conflictCount)
eq('uncertainCount counts dependency uncertain entries', 1, summary.uncertainCount)
for (const key of ['toolCount', 'updateCount', 'recommendedCount', 'reviewCount', 'unknownCount', 'depCount', 'conflictCount', 'uncertainCount']) {
  eq(`summary.${key} is a finite number`, true, typeof summary[key] === 'number' && Number.isFinite(summary[key]))
}
if (Array.isArray(view.SUMMARY_FIELDS)) {
  eq('SUMMARY_FIELDS still lists the five tool counters in order',
    'toolCount,updateCount,recommendedCount,reviewCount,unknownCount',
    view.SUMMARY_FIELDS.map((entry) => (Array.isArray(entry) ? entry[0] : entry)).join(','))
} else {
  bad('SUMMARY_FIELDS missing', 'view.SUMMARY_FIELDS is not an array')
}
eq('DEP_RISK_FIELDS lists the two dependency cells',
  'conflictCount,uncertainCount',
  (view.DEP_RISK_FIELDS || []).map((entry) => entry[0]).join(','))
eq('skippedChecks drops non-strings', 1, view.skippedChecks({ skipped: ['a', 42, null, ''] }).length)
process.stdout.write(`  summarize() detail: ${summaryDetail}…\n`)

/* --------------------------------------------------- malformed tolerance --- */

process.stdout.write('\n---- malformed reports must never throw ----\n')
const malformed = [
  ['null', null],
  ['undefined', undefined],
  ['empty object', {}],
  ['managers null', { managers: null }],
  ['managers array', { managers: [] }],
  ['manager tools null / deps string', { managers: { homebrew: { tools: null, deps: 'nope' } } }],
  ['tool entries are primitives', { managers: { homebrew: { tools: [null, 1, 'x', []], deps: [{}] } } }],
  ['impact is a string', { managers: { npm_global: { tools: [{ name: 'x', current: '1.0.0', latest: '2.0.0', outdated: true, impact: 'broken' }], deps: [] } } }],
  ['impact arrays hold primitives', { managers: { python_pip: { tools: [{ name: 7, current: {}, latest: [], outdated: 'yes', impact: { checked: true, dependents: [1, null], conflicts: ['x'], uncertain: [{}], indirect: [2] } }], deps: [] } } }],
  ['dependency entries are primitives', { managers: { homebrew: { tools: [], deps: [null, 3, 'dep', []] } } }],
  ['dependency impact arrays hold primitives', { managers: { homebrew: { tools: [], deps: [{ name: 'd', current: '1', latest: '2', outdated: null, impact: { checked: true, conflicts: [null, 1], uncertain: ['x', {}] } }] } } }],
  ['skipped is an object', { skipped: { a: 1 } }],
  ['weird versions', { managers: { rust_bun_uv: { tools: [{ name: 'v', current: 'v1.2.3-beta', latest: 'not-a-version', outdated: true }], deps: [] } } }],
]

for (const [label, report] of malformed) {
  const result = noThrow(`summarize tolerates ${label}`, () => view.summarize(report))
  if (result !== undefined) {
    const numeric = ['toolCount', 'updateCount', 'recommendedCount', 'reviewCount', 'unknownCount', 'depCount', 'conflictCount', 'uncertainCount']
      .every((key) => typeof result[key] === 'number' && Number.isFinite(result[key]))
    eq(`counters are finite numbers for ${label}`, true, numeric)
  }
  noThrow(`groupReport tolerates ${label}`, () => view.groupReport(report))
  noThrow(`dependency status tolerates ${label}`, () => view.statusFor(report?.managers?.homebrew?.deps?.[0], DEP))
}

/* ------------------------------------------------------- display helpers --- */

process.stdout.write('\n---- display helpers stay readable ----\n')
for (const value of [null, undefined, '', 'garbage', 42, {}, '2026-10-13T07:00:00.000Z']) {
  const text = noThrow(`formatTimestamp(${JSON.stringify(value)})`, () => view.formatTimestamp(value))
  eq(`formatTimestamp(${JSON.stringify(value)}) is a non-empty string`, true, typeof text === 'string' && text.length > 0)
}
for (const value of [null, undefined, '', -1, 'x', 0, 999, 61000]) {
  const text = noThrow(`formatDuration(${JSON.stringify(value)})`, () => view.formatDuration(value))
  eq(`formatDuration(${JSON.stringify(value)}) is a non-empty string`, true, typeof text === 'string' && text.length > 0)
}
for (const value of [null, {}, { scope: 7 }, { scope: 'x' }]) {
  const text = noThrow(`formatScope(${JSON.stringify(value)})`, () => view.formatScope(value))
  eq(`formatScope(${JSON.stringify(value)}) is a non-empty string`, true, typeof text === 'string' && text.length > 0)
}
/* ----------------------------------- v2 freshness helpers (CONTRACT §v2.3) --- */

process.stdout.write('\n---- v2 freshness / mode helpers ----\n')
eq('dependency status label constant', '候选更新 · 待核验', view.DEP_CANDIDATE_LABEL)
eq('dependency review label constant', '依赖更新需人工核验', view.DEP_REVIEW_LABEL)
eq('dependency risk fields', 'conflictCount:依赖冲突,uncertainCount:依赖待核验',
  (view.DEP_RISK_FIELDS || []).map((entry) => (Array.isArray(entry) ? entry.join(':') : entry)).join(','))
for (const [label, value, expected] of [
  ['刚刚', new Date(Date.now() - 5 * 1000).toISOString(), '刚刚'],
  ['minutes ago', new Date(Date.now() - 5 * 60 * 1000).toISOString(), '分钟前'],
  ['hours ago', new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(), '小时前'],
  ['days ago', new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), '天前'],
]) {
  const text = noThrow(`relativeTime(${label})`, () => view.relativeTime(value))
  truthy(`relativeTime renders ${label}`, typeof text === 'string' && text.includes(expected), String(text))
}
eq('relativeTime tolerates garbage', '时间未知', view.relativeTime('not-a-date'))
eq('relativeTime tolerates null', '时间未知', view.relativeTime(null))
eq('timestampAgeMs returns a number for an ISO timestamp', true,
  typeof view.timestampAgeMs(new Date(Date.now() - 1000).toISOString()) === 'number')
eq('timestampAgeMs returns null for garbage', null, view.timestampAgeMs('garbage'))
eq('isStale: age below ttl', false, view.isStale(1000, 12 * 60 * 60 * 1000))
eq('isStale: age above ttl', true, view.isStale(13 * 60 * 60 * 1000, 12 * 60 * 60 * 1000))
eq('isStale: missing values are not stale', false, view.isStale(null, null))
eq('modeLabel(full)', '全量档', view.modeLabel('full'))
eq('modeLabel(fast)', '快速档', view.modeLabel('fast'))
eq('modeLabel(unknown) is null', null, view.modeLabel('what'))
eq('modeCaveat(full) is null', null, view.modeCaveat('full'))
truthy('modeCaveat(fast) explains the missing comparisons', typeof view.modeCaveat('fast') === 'string' && view.modeCaveat('fast').includes('快速档'), String(view.modeCaveat('fast')))


/* ------------------------------------------- 汇总卡片筛选判定（CONTRACT §v2.8） --- */

process.stdout.write('\n---- summary-card filter parity (v2.8) ----\n')

/** Tools covering every summary bucket, for the filter/count equality proof. */
const FILTER_REPORT = {
  generated_at: '2026-11-06T00:00:00.000Z',
  scope: '本机 CLI 工具与依赖包版本现状（只读检查）',
  elapsed_ms: 1234,
  skipped: ['brew services'],
  managers: {
    homebrew: {
      tools: [
        { name: 'update-tool', current: '1.0.0', latest: '1.1.0', outdated: true },
        { name: 'steady-tool', current: '2.0.0', latest: '2.0.0', outdated: false },
        { name: 'unknown-tool', current: '3.0.0', latest: null, outdated: null },
        { name: 'anomaly-tool', current: '5.0.0', latest: '4.0.0', outdated: true },
      ],
      deps: [{ name: 'dep-a', current: '1.0.0', latest: '1.1.0', outdated: null }],
    },
    npm_global: {
      tools: [
        { name: 'recommended-tool', current: '1.0.0', latest: '2.0.0', outdated: true, impact: { checked: true, dependents: [], indirect: [], conflicts: [], uncertain: [] } },
        { name: 'review-tool', current: '1.0.0', latest: '2.0.0', outdated: true },
        { name: 'blocked-tool', current: '1.0.0', latest: '2.0.0', outdated: true, impact: { checked: true, conflicts: [{ name: 'x' }], dependents: [], indirect: [], uncertain: [] } },
      ],
      deps: [],
    },
    python_pip: { tools: [], deps: [] },
    rust_bun_uv: { tools: [], deps: [] },
    self_updating: { tools: [], deps: [] },
  },
}
const filterFields = ['toolCount', 'updateCount', 'recommendedCount', 'reviewCount', 'unknownCount']
eq('toolMatchesSummaryFilter is exported', 'function', typeof view.toolMatchesSummaryFilter)
const filterSummary = view.summarize(FILTER_REPORT)
const allFilterTools = FILTER_REPORT.managers.homebrew.tools.concat(
  FILTER_REPORT.managers.npm_global.tools,
  FILTER_REPORT.managers.python_pip.tools,
  FILTER_REPORT.managers.rust_bun_uv.tools,
  FILTER_REPORT.managers.self_updating.tools,
)
eq('fixture tool total', 7, allFilterTools.length)
eq('fixture toolCount', 7, filterSummary.toolCount)
for (const field of filterFields) {
  const selected = allFilterTools.filter((item) => view.toolMatchesSummaryFilter(item, field))
  eq(`filter(${field}) tool count === summarize().${field}`, filterSummary[field], selected.length)
}
// Hard-coded expected buckets prove the semantic mapping, not just self-consistency.
eq('hard-coded updateCount bucket', 4, view.summarize(FILTER_REPORT).updateCount)
eq('hard-coded recommendedCount bucket', 1, view.summarize(FILTER_REPORT).recommendedCount)
eq('hard-coded reviewCount bucket', 4, view.summarize(FILTER_REPORT).reviewCount)
eq('hard-coded unknownCount bucket', 2, view.summarize(FILTER_REPORT).unknownCount)
eq('updateCount bucket includes update-tool', true, view.toolMatchesSummaryFilter(allFilterTools.find((t) => t.name === 'update-tool'), 'updateCount'))
for (const name of ['steady-tool', 'unknown-tool', 'anomaly-tool']) {
  eq(`updateCount bucket excludes ${name}`, false, view.toolMatchesSummaryFilter(allFilterTools.find((tool) => tool.name === name), 'updateCount'))
}
eq('recommendedCount bucket selects only recommended-tool', true, view.toolMatchesSummaryFilter(allFilterTools.find((t) => t.name === 'recommended-tool'), 'recommendedCount'))
eq('recommendedCount bucket excludes review-tool', false, view.toolMatchesSummaryFilter(allFilterTools.find((t) => t.name === 'review-tool'), 'recommendedCount'))
eq('reviewCount bucket includes review-tool', true, view.toolMatchesSummaryFilter(allFilterTools.find((t) => t.name === 'review-tool'), 'reviewCount'))
eq('reviewCount bucket includes blocked-tool', true, view.toolMatchesSummaryFilter(allFilterTools.find((t) => t.name === 'blocked-tool'), 'reviewCount'))
eq('unknownCount bucket includes anomaly-tool', true, view.toolMatchesSummaryFilter(allFilterTools.find((t) => t.name === 'anomaly-tool'), 'unknownCount'))
eq('toolCount (clear) selects every tool', true, view.toolMatchesSummaryFilter(allFilterTools.find((t) => t.name === 'steady-tool'), 'toolCount'))
eq('toolMatchesSummaryFilter tolerates garbage', true, view.toolMatchesSummaryFilter(null, 'toolCount'))
for (const field of filterFields) {
  const blockParity = view.groupReport(FILTER_REPORT)
    .every((block) => block.tools.filter((item) => view.toolMatchesSummaryFilter(item, field)).length !== undefined)
  eq(`groupReport filter parity is computable for ${field}`, true, blockParity)
}
const updateBucketPerBlock = view.groupReport(FILTER_REPORT).map((block) => block.updateCount)
const filterBucketPerBlock = view.groupReport(FILTER_REPORT).map(
  (block) => block.tools.filter((item) => view.toolMatchesSummaryFilter(item, 'updateCount')).length,
)
eq('groupBlock.updateCount uses the same judgment', filterBucketPerBlock.join(','), updateBucketPerBlock.join(','))

/* ------------------------------- Markdown / JSON report builders (v2.8) --- */

process.stdout.write('\n---- report export builders (v2.8) ----\n')
const EXPORT_REPORT = {
  generated_at: '2026-11-06T00:00:00.000Z',
  scope: '本机 CLI 工具与依赖包版本现状（只读检查）',
  elapsed_ms: 1234,
  skipped: ['brew services'],
  degraded: [{ manager: 'python_pip', message: 'PATH 缺少 pip' }],
  managers: {
    homebrew: {
      tools: [
        {
          name: 'ripgrep',
          current: '14.0.0',
          latest: '14.1.1',
          outdated: true,
          upgrade_cmd: 'brew upgrade ripgrep',
          note: '先看 release notes',
          impact: { checked: true, scope: '已安装 Homebrew formula', dependents: [], indirect: [], conflicts: [], uncertain: [] },
        },
        { name: 'steady-tool', current: '2.0.0', latest: '2.0.0', outdated: false },
        { name: 'unknown-tool', current: '3.0.0', latest: null, outdated: null },
      ],
      deps: [
        {
          name: 'openssl@3',
          current: '3.0.0',
          latest: '3.1.0',
          outdated: null,
          impact: { checked: true, dependents: [], indirect: [], conflicts: [{ name: 'ripgrep', requirement: '<3.1' }], uncertain: [{ name: 'curl', requirement: '>=1', reason: '可选依赖' }] },
        },
      ],
    },
    npm_global: { tools: [], deps: [] },
    python_pip: { tools: [], deps: [] },
    rust_bun_uv: { tools: [], deps: [] },
    self_updating: { tools: [], deps: [] },
  },
}
const meta = { pluginVersion: '0.2.0', checkedAt: '2026-11-06T00:01:00.000Z', mode: 'fast', elapsedMs: 1234, stale: false, now: Date.parse('2026-11-06T00:02:00.000Z') }
const markdown = noThrow('buildMarkdownReport(EXPORT_REPORT)', () => buildMarkdownReport(EXPORT_REPORT, meta)) ?? ''
for (const [label, needle] of [
  ['title', '# CLI Doctor 诊断报告'],
  ['basic info section', '## 基本信息'],
  ['plugin version meta', '插件版本：0.2.0'],
  ['generated meta', '生成时间：'],
  ['checked meta', '检查时间：'],
  ['mode meta', '检查模式：快速档'],
  ['elapsed meta', '耗时：1.2 秒'],
  ['scope meta', '检查范围：'],
  ['summary section', '## 汇总计数'],
  ['tool counter row', '| 已发现工具 | 3 |'],
  ['dep counter row', '| 依赖包 | 1 |'],
  ['conflict counter row', '| 依赖冲突 | 1 |'],
  ['uncertain counter row', '| 依赖待核验 | 1 |'],
  ['actionable section', '## 可行动工具明细'],
  ['actionable tool name', '#### ripgrep'],
  ['current version row', '- 当前版本：14.0.0'],
  ['target version row', '- 目标版本：14.1.1'],
  ['status row', '- 状态：有可用更新'],
  ['recommendation row', '- 建议：建议更新'],
  ['upgrade command row', '- 升级命令（本插件不执行，仅供人工核对）：`brew upgrade ripgrep`'],
  ['impact summary row', '- 依赖影响：'],
  ['note row', '- 备注：先看 release notes'],
  ['dependency section', '## 依赖冲突与待核验'],
  ['dependency conflict detail', 'openssl@3'],
  ['dependency conflict requirement', 'ripgrep · <3.1'],
  ['dependency uncertain detail', 'curl'],
  ['steady section', '## 已是最新工具'],
  ['steady tool name', 'steady-tool'],
  ['skipped section', '## 未检查项与降级说明'],
  ['skipped check', '未检查：brew services'],
  ['degraded section for report-level entries', '### 降级项（1）'],
  ['degraded entry for report-level entries', '- Python / pip：未完成核对 — PATH 缺少 pip'],
  ['semantics section', '## 状态与建议语义'],
  ['read-only section', '## 只读说明'],
  ['source section', '## 数据来源'],
  ['source data note', 'check.js --json --no-update'],
]) {
  if (markdown.includes(needle)) ok(`markdown contains ${label}`)
  else bad(`markdown is missing ${label}`, `looked for ${JSON.stringify(needle)}`)
}
for (const forbidden of ['请运行', '请执行', '建议执行', '立即执行', '自动执行升级']) {
  if (new RegExp(forbidden).test(markdown)) bad(`markdown must not induce execution`, `found ${JSON.stringify(forbidden)}`)
  else ok(`markdown does not induce execution (${forbidden})`)
}
truthy('markdown explains the read-only boundary', markdown.includes('不执行') && markdown.includes('只读'), '')
truthy('markdown is deterministic for the same input+now', buildMarkdownReport(EXPORT_REPORT, meta) === markdown, '')
noThrow('buildMarkdownReport tolerates null', () => buildMarkdownReport(null))
noThrow('buildMarkdownReport tolerates undefined', () => buildMarkdownReport(undefined))
noThrow('buildMarkdownReport tolerates garbage', () => buildMarkdownReport('broken'))
noThrow('buildMarkdownReport tolerates garbage meta', () => buildMarkdownReport(EXPORT_REPORT, { mode: 7, elapsedMs: 'x', stale: 'yes' }))

const jsonText = noThrow('buildJsonReport(EXPORT_REPORT)', () => buildJsonReport(EXPORT_REPORT)) ?? ''
eq('JSON export is pretty-printed check.js JSON', JSON.stringify(EXPORT_REPORT, null, 2), jsonText)
eq('JSON export parses back to the original report', true, JSON.stringify(JSON.parse(jsonText)) === JSON.stringify(EXPORT_REPORT))
eq('JSON export of null is "null"', 'null', buildJsonReport(null))

/* --------------------------------------- clipboard seam (CONTRACT v2.8) --- */

process.stdout.write('\n---- clipboard seam (v2.8) ----\n')
eq('copy feedback window is 2s', 2000, COPY_FEEDBACK_MS)
let copied = null
const okCopy = await copyText('# CLI Doctor', { clipboard: { writeText: async (value) => { copied = value } } })
eq('copyText success ok', true, okCopy.ok)
eq('copyText success reason', null, okCopy.reason)
eq('copyText wrote the exact text', '# CLI Doctor', copied)
const failedCopy = await copyText('x', { clipboard: { writeText: async () => { throw new Error('denied') } } })
eq('copyText failure ok', false, failedCopy.ok)
eq('copyText failure reason', 'failed', failedCopy.reason)
truthy('copyText failure carries the message', String(failedCopy.message).includes('denied'), String(failedCopy.message))
eq('copyText unavailable (null seam)', 'unavailable', (await copyText('x', { clipboard: null })).reason)
eq('copyText unavailable (no writeText)', 'unavailable', (await copyText('x', { clipboard: {} })).reason)
eq('unavailable copy text is readable', true, CLIPBOARD_UNAVAILABLE_TEXT.includes('不支持剪贴板'))
eq('failed copy text is readable', true, CLIPBOARD_FAILED_TEXT.includes('剪贴板写入失败'))
let neverThrew = true
try { await copyText(null, { clipboard: null }); await copyText(undefined, { clipboard: { writeText: async () => {} } }) } catch { neverThrew = false }
eq('copyText never throws', true, neverThrew)


/* ------------------------------------- M1 degraded display helpers (v2.9) --- */

process.stdout.write('\n---- degraded display helpers (v2.9) ----\n')
eq('DEGRADED_REASON_LABELS has the five host reasons',
  'latest-unchecked,dependency-unchecked,empty-coverage,skipped,unknown',
  Object.keys(view.DEGRADED_REASON_LABELS || {}).join(','))
eq('latest-unchecked label', '未联网核对最新版本', view.degradedReasonLabel('latest-unchecked'))
eq('dependency-unchecked label', '依赖关系未检查', view.degradedReasonLabel('dependency-unchecked'))
eq('empty-coverage label', '未发现工具或依赖', view.degradedReasonLabel('empty-coverage'))
eq('skipped label', '跳过检查', view.degradedReasonLabel('skipped'))
eq('unknown reason renders verbatim', 'a-new-reason', view.degradedReasonLabel('a-new-reason'))
eq('missing reason falls back', '未完成核对', view.degradedReasonLabel(null))
eq('python_pip manager label', 'Python / pip', view.degradedManagerLabel('python_pip'))
eq('skipped-prefix manager label', 'Python / pip', view.degradedManagerLabel('Python/pip'))
eq('homebrew manager label', 'Homebrew', view.degradedManagerLabel('homebrew'))
eq('unknown manager label', '未知生态', view.degradedManagerLabel('unknown'))
eq('missing manager label', '未知生态', view.degradedManagerLabel(null))
eq('degradedManagerMatches python_pip', true, view.degradedManagerMatches('Python/pip', 'python_pip'))
eq('degradedManagerMatches npm', true, view.degradedManagerMatches('npm', 'npm_global'))
eq('degradedManagerMatches rust', true, view.degradedManagerMatches('Rust', 'rust_bun_uv'))
eq('degradedManagerMatches rejects foreign', false, view.degradedManagerMatches('python_pip', 'homebrew'))

const normalizedDegraded = view.normalizeDegraded([
  { manager: 'python_pip', reason: 'latest-unchecked', detail: '未核对最新版本（镜像：x）' },
  { manager: 'python_pip', reason: 'latest-unchecked', detail: '未核对最新版本（镜像：x）' },
  'brew services',
  null,
  42,
  ['array'],
  { manager: 7, reason: 8, detail: {} },
])
eq('normalizeDegraded drops junk but keeps a plain skipped string', 3, normalizedDegraded.length)
eq('dedupe keeps one copy of the same entry', 1,
  normalizedDegraded.filter((entry) => entry.reason === 'latest-unchecked').length)
eq('plain string becomes an unknown skipped entry', 'unknown',
  normalizedDegraded.find((entry) => entry.detail === 'brew services')?.manager)
eq('known reason is localized', '未联网核对最新版本', normalizedDegraded[0].reasonLabel)
eq('normalizeDegraded tolerates null', 0, view.normalizeDegraded(null).length)
eq('normalizeDegraded tolerates an object', 0, view.normalizeDegraded({ manager: 'x' }).length)

eq('normalizeDegradedRun tolerates junk', null, view.normalizeDegradedRun('broken'))
const normalizedRun = view.normalizeDegradedRun({
  checkedAt: '2026-12-06T00:00:00.000Z',
  mode: 'full',
  elapsedMs: 19000,
  degraded: [{ manager: 'python_pip', reason: 'latest-unchecked', detail: 'x' }],
})
eq('normalizeDegradedRun keeps checkedAt', '2026-12-06T00:00:00.000Z', normalizedRun?.checkedAt)
eq('normalizeDegradedRun keeps mode', 'full', normalizedRun?.mode)
eq('normalizeDegradedRun keeps elapsedMs', 19000, normalizedRun?.elapsedMs)
eq('normalizeDegradedRun normalizes the degraded list', 1, normalizedRun?.degraded.length)

const { degraded: _legacyDegraded, ...EXPORT_REPORT_NO_DEGRADED } = EXPORT_REPORT
const DEDUPE_SKIPPED = 'Homebrew: brew outdated 失败，未核对最新版本'
const dedupeReport = { ...EXPORT_REPORT_NO_DEGRADED, skipped: ['brew services', DEDUPE_SKIPPED] }
const bannerEntries = view.degradedBannerEntries(dedupeReport, [
  { manager: 'homebrew', reason: 'skipped', detail: DEDUPE_SKIPPED },
])
eq('banner dedupes the host skipped entry against report.skipped', 1,
  bannerEntries.filter((entry) => entry.detail === DEDUPE_SKIPPED).length)
eq('banner still adds a skipped line the host did not repeat', true,
  bannerEntries.some((entry) => entry.detail === 'brew services'))
eq('banner merges host degraded entries and skipped lines', 2, bannerEntries.length)
const pythonBlock = { key: 'python_pip', title: 'Python / pip' }
const homebrewBlock = { key: 'homebrew', title: 'Homebrew' }
const blockEntries = view.degradedEntriesForBlock([
  { manager: 'Python/pip', reason: 'latest-unchecked', detail: 'a' },
  { manager: 'python_pip', reason: 'dependency-unchecked', detail: 'b' },
  { manager: 'homebrew', reason: 'skipped', detail: 'c' },
], pythonBlock)
eq('degradedEntriesForBlock matches both manager spellings', 2, blockEntries.length)
eq('degradedEntriesForBlock matches the homebrew block', 1,
  view.degradedEntriesForBlock([
    { manager: 'Python/pip', reason: 'latest-unchecked', detail: 'a' },
    { manager: 'homebrew', reason: 'skipped', detail: 'c' },
  ], homebrewBlock).length)
eq('degradedEntriesForBlock tolerates junk', 0, view.degradedEntriesForBlock(null, null).length)

// Markdown export carries the degradation section (§v2.9 + §v2.8 export).
const DEGRADED_LIST = [
  { manager: 'python_pip', reason: 'latest-unchecked', detail: '未核对最新版本（主源或镜像不可达：https://pypi.tuna.tsinghua.edu.cn/simple）' },
  { manager: 'homebrew', reason: 'dependency-unchecked', detail: '依赖影响检查未完成（dependency_checked=false）' },
  { manager: 'unknown', reason: 'skipped', detail: 'brew services' },
]
const degradedMarkdown = buildMarkdownReport(EXPORT_REPORT_NO_DEGRADED, {
  pluginVersion: '0.2.0',
  checkedAt: '2026-12-06T00:01:00.000Z',
  mode: 'fast',
  elapsedMs: 19000,
  stale: false,
  now: Date.parse('2026-12-06T00:02:00.000Z'),
  degraded: DEGRADED_LIST,
})
for (const [label, needle] of [
  ['meta degraded summary', '- 降级项：3（Python / pip、Homebrew、未知生态）'],
  ['degraded section', '### 降级项（3）'],
  ['degraded python entry', '- Python / pip：未联网核对最新版本 — 未核对最新版本（主源或镜像不可达：https://pypi.tuna.tsinghua.edu.cn/simple）'],
  ['degraded homebrew entry', '- Homebrew：依赖关系未检查 — 依赖影响检查未完成（dependency_checked=false）'],
  ['degraded skipped entry', '- 未知生态：跳过检查 — brew services'],
  ['degraded caveat', '> 该生态未联网核对，不计入依赖冲突/待核验结论。'],
]) {
  if (degradedMarkdown.includes(needle)) ok(`degraded markdown contains ${label}`)
  else bad(`degraded markdown is missing ${label}`, `looked for ${JSON.stringify(needle)}`)
}
truthy('degraded markdown still contains the read-only policy',
  degradedMarkdown.includes('## 只读说明') && degradedMarkdown.includes('不执行'), '')
for (const forbidden of ['请运行', '请执行', '建议执行', '立即执行']) {
  if (new RegExp(forbidden).test(degradedMarkdown)) bad('degraded markdown must not induce execution', `found ${forbidden}`)
  else ok(`degraded markdown does not induce execution (${forbidden})`)
}
const nestedDegraded = buildMarkdownReport({ ...EXPORT_REPORT_NO_DEGRADED, degraded: [DEGRADED_LIST[0]] }, {})
eq('markdown accepts report-level degraded too', true, nestedDegraded.includes('### 降级项（1）'))


/* ------------------- v2.15 toolbar + v2.17 locale pure helpers --------------- */

process.stdout.write('\n---- v2.15 toolbar helpers (search/sort/filter/diff) ----\n')
const SEARCH_TOOLS = [
  {
    name: 'ripgrep', current: '14.0.0', latest: '14.1.1', outdated: true,
    upgrade_cmd: 'brew upgrade ripgrep', note: 'fast grep',
    impact: { checked: true, scope: 'Homebrew 依赖', dependents: [], indirect: [], conflicts: [], uncertain: [] },
  },
  { name: 'pip', current: '24.0', latest: null, outdated: null },
  {
    name: 'blocked-tool', current: '1.0.0', latest: '2.0.0', outdated: true,
    upgrade_cmd: 'brew upgrade blocked-tool',
    impact: { checked: true, scope: 'proj', dependents: [], indirect: [], conflicts: [{ name: 'x', requirement: '<2' }], uncertain: [] },
  },
  { name: 'aaa-steady', current: '2.0.0', latest: '2.0.0', outdated: false },
]
eq('search: empty query matches everything', true, SEARCH_TOOLS.every((tool) => view.toolMatchesSearch(tool, '')))
eq('search: bare whitespace matches everything', true, view.toolMatchesSearch(SEARCH_TOOLS[0], '   '))
eq('search: name is case-insensitive', true, view.toolMatchesSearch(SEARCH_TOOLS[0], 'RIPGREP'))
eq('search: current version matches', true, view.toolMatchesSearch(SEARCH_TOOLS[0], '14.0'))
eq('search: latest version matches', true, view.toolMatchesSearch(SEARCH_TOOLS[0], '14.1'))
eq('search: upgrade command matches', true, view.toolMatchesSearch(SEARCH_TOOLS[0], 'brew upgrade'))
eq('search: note matches', true, view.toolMatchesSearch(SEARCH_TOOLS[0], 'grep'))
eq('search: impact scope matches', true, view.toolMatchesSearch(SEARCH_TOOLS[0], 'homebrew'))
eq('search: no match is false', false, view.toolMatchesSearch(SEARCH_TOOLS[0], 'zzz-not-there'))
eq('search: junk tool is tolerated', false, view.toolMatchesSearch(null, 'x'))

eq('severity rank: blocked is most urgent', 0, view.toolSeverityRank(SEARCH_TOOLS[2]))
eq('severity rank: recommended tool', 2, view.toolSeverityRank(SEARCH_TOOLS[0]))
eq('severity rank: unknown target', 3, view.toolSeverityRank(SEARCH_TOOLS[1]))
eq('severity rank: steady last', 4, view.toolSeverityRank(SEARCH_TOOLS[3]))
const byName = view.sortToolItems(SEARCH_TOOLS, view.SORT_NAME)
eq('name sort orders alphabetically', 'aaa-steady,blocked-tool,pip,ripgrep', byName.map((tool) => tool.name).join(','))
const bySeverity = view.sortToolItems(SEARCH_TOOLS, view.SORT_SEVERITY)
eq('severity sort puts the blocked tool first', 'blocked-tool', bySeverity[0].name)
eq('sort is stable and does not mutate the input', 'ripgrep', SEARCH_TOOLS[0].name)
eq('actionable: steady tool is not actionable', false, view.isActionableTool(SEARCH_TOOLS[3]))
eq('actionable: blocked tool is actionable', true, view.isActionableTool(SEARCH_TOOLS[2]))
eq('filter: search narrows the tool layer', 'pip',
  view.filterToolItems(SEARCH_TOOLS, { searchQuery: 'pip' }).map((tool) => tool.name).join(','))
eq('filter: only-actionable drops steady tools', 3, view.filterToolItems(SEARCH_TOOLS, { onlyActionable: true }).length)
eq('filter: status multi-select applies', 'ripgrep,blocked-tool',
  view.filterToolItems(SEARCH_TOOLS, { statuses: ['updateCount'] }).map((tool) => tool.name).join(','))
eq('filter: summary-card bucket applies', 'blocked-tool',
  view.filterToolItems(SEARCH_TOOLS, { summaryFilter: 'reviewCount' }).map((tool) => tool.name ?? '').join(','))
eq('filter: conditions are ANDed', 0, view.filterToolItems(SEARCH_TOOLS, { searchQuery: 'aaa-steady', onlyActionable: true }).length)
const DEP_SEARCH = [
  { name: 'openssl@3', current: '3.0.0', latest: '3.1.0' },
  { name: 'ca-certificates', current: '2024-01', latest: '2024-02' },
]
eq('dependency search matches name', 1, view.filterDepItems(DEP_SEARCH, { searchQuery: 'openssl' }).length)
eq('dependency search matches version', 1, view.filterDepItems(DEP_SEARCH, { searchQuery: '2024-02' }).length)
eq('dependency search with empty query keeps both', 2, view.filterDepItems(DEP_SEARCH, { searchQuery: '' }).length)

const HISTORY_PAIR = [
  { checkedAt: '2026-12-06T02:00:00.000Z', summary: { updateCount: 4, conflictCount: 1 } },
  { checkedAt: '2026-12-06T00:00:00.000Z', summary: { updateCount: 2, conflictCount: 0 } },
]
const diffPair = view.historyDiff(HISTORY_PAIR, HISTORY_PAIR[0].checkedAt)
eq('history diff: new updates', 2, diffPair?.newUpdates)
eq('history diff: resolved updates', 0, diffPair?.resolvedUpdates)
eq('history diff: new conflicts', 1, diffPair?.newConflicts)
eq('history diff: previous checkedAt', HISTORY_PAIR[1].checkedAt, diffPair?.previousCheckedAt)
eq('history diff: changed flag', true, diffPair?.changed)
eq('history diff: no previous record is null', null, view.historyDiff([HISTORY_PAIR[0]], HISTORY_PAIR[0].checkedAt))
eq('history diff: empty history is null', null, view.historyDiff([], null))
const reversed = view.historyDiff([
  { checkedAt: 'b', summary: { updateCount: 1, conflictCount: 0 } },
  { checkedAt: 'a', summary: { updateCount: 3, conflictCount: 2 } },
], 'b')
eq('history diff: resolved updates counted from the newer side', 2, reversed?.resolvedUpdates)
eq('history diff: resolved conflicts counted too', 2, reversed?.resolvedConflicts)

process.stdout.write('\n---- v2.17 locale dictionaries + English output ----\n')
const ZH = clientLocale.ZH
const EN = clientLocale.EN
const zhKeys = Object.keys(ZH).sort()
const enKeys = Object.keys(EN).sort()
eq('locale: dictionaries cover the whole UI', true, zhKeys.length >= 300, String(zhKeys.length))
eq('locale: en translates exactly the zh keys', JSON.stringify(zhKeys), JSON.stringify(enKeys))
eq('locale: no blank zh value', 0, zhKeys.filter((key) => typeof ZH[key] !== 'string' || ZH[key].trim() === '').length)
eq('locale: no blank en value', 0, enKeys.filter((key) => typeof EN[key] !== 'string' || EN[key].trim() === '').length)
eq('locale: namespace is cliDoctor', 'cliDoctor', clientLocale.LOCALE_NAMESPACE)
eq('locale: two baseline locales', 'zh,en', clientLocale.LOCALE_IDS.join(','))
const tEn = clientLocale.createTranslate(EN)
eq('locale: en translate interpolates', '3 updates available', tEn('overlay.count', { count: 3 }))
eq('locale: unknown key shows the key', 'totally.unknown', tEn('totally.unknown'))
const partial = clientLocale.createTranslate({ 'summary.updateCount': 'Updates' })
eq('locale: a missing en key falls back to zh', ZH['summary.toolCount'], partial('summary.toolCount'))
eq('locale: toTranslate(null) is the built-in zh translator', clientLocale.zhTranslate, clientLocale.toTranslate(null))

eq('en view: status label', 'Update available', view.statusFor({ outdated: true, latest: '2.0.0' }, TOOL, EN)[0])
eq('en view: recommendation label', 'Recommended', view.recommendationFor(SEARCH_TOOLS[0], TOOL, EN)[0])
eq('en view: manager title', 'npm global', view.managerTitle('npm_global', EN))
eq('en view: kind label', 'Dependency', view.kindLabel(DEP, EN))
eq('en view: summary label', 'Updates available', view.summaryLabel('updateCount', EN))
eq('en view: dependency risk label', 'Dependency conflicts', view.depRiskLabel('conflictCount', EN))
eq('en view: mode label', 'Fast', view.modeLabel('fast', EN))
eq('en view: fast caveat', true, /not an upgrade conclusion/.test(view.modeCaveat('fast', EN)))
eq('en view: full mode has no caveat', null, view.modeCaveat('full', EN))
eq('en view: degraded reason label', 'Latest versions not checked online', view.degradedReasonLabel('latest-unchecked', EN))
eq('en view: degraded manager label', 'Unknown ecosystem', view.degradedManagerLabel('unknown', EN))
const nowMs = Date.parse('2026-12-06T12:00:00.000Z')
eq('en view: relative time', '5 min ago', view.relativeTime('2026-12-06T11:55:00.000Z', nowMs, EN))
eq('en view: duration', '12.3 s', view.formatDuration(12345, EN))
eq('en view: scope fallback', 'Not stated', view.formatScope({}, EN))

const enMarkdown = buildMarkdownReport(EXPORT_REPORT, {
  pluginVersion: '0.4.0',
  checkedAt: '2026-12-06T00:01:00.000Z',
  mode: 'full',
  elapsedMs: 1234,
  now: Date.parse('2026-12-06T00:02:00.000Z'),
  dict: EN,
})
truthy('en markdown: English title', enMarkdown.startsWith('# CLI Doctor diagnosis report'), enMarkdown.slice(0, 80))
truthy('en markdown: plugin version line', enMarkdown.includes('Plugin version: 0.4.0'))
truthy('en markdown: English read-only policy', enMarkdown.includes('## Read-only policy') && enMarkdown.includes('never runs'))
truthy('en markdown: no Chinese section leaked', !enMarkdown.includes('## 基本信息') && !enMarkdown.includes('## 只读说明'))
eq('en markdown: no execution induction', false, /请运行|请执行|立即升级|交给 ?Agent/.test(enMarkdown))

const COMMAND_FIXTURE = {
  managers: {
    homebrew: {
      tools: [
        {
          name: 'alpha-rec', current: '1.0.0', latest: '1.1.0', outdated: true,
          upgrade_cmd: 'brew upgrade alpha-rec',
          impact: { checked: true, scope: 'Homebrew', dependents: [], indirect: [], conflicts: [], uncertain: [] },
        },
        {
          name: 'beta-blocked', current: '1.0.0', latest: '2.0.0', outdated: true,
          upgrade_cmd: 'brew upgrade beta-blocked',
          impact: { checked: true, scope: 'Homebrew', dependents: [], indirect: [], conflicts: [{ name: 'x', requirement: '<2' }], uncertain: [] },
        },
      ],
      deps: [],
    },
  },
}
eq('batch commands: only recommended, with a source comment', '# Homebrew · alpha-rec（升级建议 · 建议更新；本插件不执行，仅供人工核对）\nbrew upgrade alpha-rec',
  reportModule.buildRecommendedCommands(COMMAND_FIXTURE))
eq('batch commands: en dictionary keeps the recommended-only rule', '# Homebrew · alpha-rec (upgrade advice · Recommended; this plugin never runs it, for human review only)\nbrew upgrade alpha-rec',
  reportModule.buildRecommendedCommands(COMMAND_FIXTURE, EN))

eq('api: en timeout failure copy',
  'The diagnosis timed out (it exceeded the longest time the Host allows); try again later.',
  clientApi.failureMessage(500, 'timeout', EN))
eq('api: zh timeout failure copy',
  '诊断超时（超过 Host 允许的最长时间仍未结束），请稍后重试。',
  clientApi.failureMessage(500, 'timeout', ZH))
eq('api: en forbidden copy follows the dictionary',
  EN['error.host.forbidden'], clientApi.failureMessage(403, 'forbidden', EN))
truthy('api: en and zh failure copy differ', clientApi.failureMessage(500, 'timeout', EN) !== clientApi.failureMessage(500, 'timeout', ZH))

/* ---------------------------------------------------------- action plan --- */

process.stdout.write('\n---- action plan (CONTRACT v3.1) ----\n')
const plan = clientPlan.buildActionPlan(COMMAND_FIXTURE, ZH)
eq('plan: recommended tools go to the safe bucket', 'alpha-rec', plan.buckets.safe.map((entry) => entry.name).join(','))
eq('plan: blocked tools go to the blocked bucket', 'beta-blocked', plan.buckets.blocked.map((entry) => entry.name).join(','))
eq('plan: counts expose all four buckets and total', '1,1,0,0,2', [plan.counts.blocked, plan.counts.safe, plan.counts.review, plan.counts.unknown, plan.counts.total].join(','))
eq('plan: the primary next step is blocked', 'blocked', plan.primary)
eq('plan: only a safe recommended command is copyable', true, plan.buckets.safe[0]?.showCommand)
eq('plan: a blocked tool never exposes a command', false, plan.buckets.blocked[0]?.showCommand)
const planMarkdown = clientPlan.buildActionPlanMarkdown(COMMAND_FIXTURE, {
  pluginVersion: '0.5.0', checkedAt: '2026-12-15T00:00:00.000Z', mode: 'full', elapsedMs: 1234,
})
truthy('plan Markdown: title and read-only boundary', planMarkdown.startsWith('# CLI Doctor 行动方案') && planMarkdown.includes('只读方案'))
truthy('plan Markdown: safe command is kept with a manual-review label', planMarkdown.includes('`brew upgrade alpha-rec`') && planMarkdown.includes('命令（仅人工核对）'))
truthy('plan Markdown: blocked command is never exported', !planMarkdown.includes('brew upgrade beta-blocked'))
truthy('plan Markdown: includes dependency-risk and verification sections', planMarkdown.includes('## 依赖风险') && planMarkdown.includes('## 执行后复验'))
const fastPlan = clientPlan.buildActionPlanMarkdown(COMMAND_FIXTURE, { mode: 'fast', dict: EN })
truthy('plan Markdown: English fast-mode warning', fastPlan.startsWith('# CLI Doctor action plan') && fastPlan.includes('A fast check is incomplete'))
truthy('plan Markdown: no execution induction', !/请运行|请执行|立即升级|交给 ?Agent/.test(planMarkdown))

/* -------------------------------------------------------------- summary --- */

process.stdout.write(`\n---- view-contract: pass=${pass} fail=${fail} ----\n`)
if (fail > 0) {
  for (const entry of failures) process.stdout.write(`  - ${entry}\n`)
  process.exit(1)
}
