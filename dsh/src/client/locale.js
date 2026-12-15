/**
 * UI copy dictionaries and the client-side locale runtime (CONTRACT.md §v2.17).
 *
 * Every visible string this plugin renders — panel chrome, status and
 * recommendation labels, degraded banners, the completion notice, the badge
 * title, the exported report's fixed sentences and the request-failure copy —
 * lives in one flat dictionary per locale, keyed by a dotted id. Pure modules
 * (`view.js`, `report.js`, `api.js`) take an optional dictionary (or translate
 * function) and default to {@link ZH}; React components read the active
 * translate function through the module runtime below.
 *
 * The runtime is deliberately optional: `apply()` wires it to the platform's
 * `locale` service when the client exposes one (`ctx.get('locale')` →
 * `register(ns, locale, dict)` + `bind(ns)`), and leaves it on the built-in
 * Chinese dictionary otherwise. A runtime without the service therefore renders
 * exactly the copy this plugin shipped before — never a blank string and never a
 * thrown error.
 *
 * Lookup order for one key: the injected dictionary, then the built-in `zh`
 * dictionary, then the key itself (so a missing translation degrades to readable
 * Chinese rather than to nothing). `{name}` placeholders are interpolated from
 * the params object, matching the platform translate function's contract.
 *
 * @module dsh-cli-doctor/client/locale
 */

/** Namespace this plugin registers its dictionaries under. */
export const LOCALE_NAMESPACE = 'cliDoctor';

/** The two baseline locales this plugin ships (CONTRACT.md §v2.17). */
export const LOCALE_IDS = ['zh', 'en'];

/**
 * Built-in Chinese dictionary — the copy this plugin renders when no locale
 * service is available, and the fallback for any key a translation misses.
 *
 * @type {Record<string, string>}
 */
export const ZH = {
  // ---- ecosystems, layers, summary counters ----
  'manager.homebrew': 'Homebrew',
  'manager.npm_global': 'npm 全局',
  'manager.python_pip': 'Python / pip',
  'manager.rust_bun_uv': 'Rust / Bun / uv',
  'manager.self_updating': '独立更新工具',
  'kind.tool': '工具',
  'kind.dep': '依赖',
  'summary.toolCount': '已发现工具',
  'summary.updateCount': '有可用更新',
  'summary.recommendedCount': '建议更新',
  'summary.reviewCount': '需核验或暂缓',
  'summary.unknownCount': '目标待核验',
  'depRisk.conflictCount': '依赖冲突',
  'depRisk.uncertainCount': '依赖待核验',

  // ---- status tags ----
  'status.anomaly': '版本线异常',
  'status.update': '有可用更新',
  'status.steady': '未检出更新',
  'status.unknown': '目标待核验',
  'status.depCandidate': '候选更新 · 待核验',

  // ---- recommendation labels ----
  'rec.blocked': '暂不建议',
  'rec.unknown': '无法判断',
  'rec.impactPending': '影响待核验',
  'rec.manualReview': '需人工核验',
  'rec.depReview': '依赖更新需人工核验',
  'rec.noUpdate': '无需更新',
  'rec.compat': '需兼容验证',
  'rec.recommended': '建议更新',

  // ---- recommendation rationales ----
  'rec.why.anomaly': '候选版本低于已装版本，先核对发布频道和版本线。',
  'rec.why.unknown': '尚无可靠目标版本，无法判断升级影响。',
  'rec.why.depImpactPending': '依赖关系没有完成检查，不能仅凭候选版本就建议升级。',
  'rec.why.toolImpactPending': '依赖关系没有完成检查，不能仅凭新版本就建议升级。',
  'rec.why.conflicts': '目标版本不满足 {count} 个已安装项目的声明约束。',
  'rec.why.uncertain': '存在无法确认的可选依赖、版本约束或安装方式。',
  'rec.why.depReview': '依赖条目没有过期标记，无法确认是否确需升级；升级前请对照上层工具的版本约束。',
  'rec.why.noUpdate': '本次未检出新版本。',
  'rec.why.sharedDep': '共享依赖被其他已安装项目使用，应结合上层工具一起升级。',
  'rec.why.majorJumpDependents': '跨大版本且有已安装项目直接或间接依赖它；版本约束通过仍不能证明 API 兼容。',
  'rec.why.majorJump': '未发现已装项目的声明依赖冲突；大版本自身的命令、配置和项目用法仍需核验。',
  'rec.why.dependents': '有其他已安装工具依赖它；当前尚未模拟目标版的安装与运行。',
  'rec.why.recommendedDependents': '{scope}内的已装项目未发现目标版本约束冲突。请留意工具自身的配置和运行方式。',
  'rec.why.recommended': '{scope}内未发现其他已装项目声明依赖此工具。',
  'rec.why.recommendedMajor': '这是大版本更新，执行前仍应核对自身配置变化。',
  'rec.scope.python': '当前 Python 环境',
  'rec.scope.checked': '已检查的安装范围',

  // ---- dependency impact rows ----
  'impact.unknownDep': '未知依赖',
  'impact.conflictSuffix': ' · 与目标版本冲突',
  'impact.indirectSuffix': ' · 间接依赖',
  'impact.uncertainSuffix': ' · {reason}',
  'impact.uncertainFallback': '待核验',

  // ---- degraded visibility (CONTRACT.md §v2.9) ----
  'degraded.reason.latest-unchecked': '未联网核对最新版本',
  'degraded.reason.dependency-unchecked': '依赖关系未检查',
  'degraded.reason.empty-coverage': '未发现工具或依赖',
  'degraded.reason.skipped': '跳过检查',
  'degraded.reason.unknown': '未完成核对',
  'degraded.manager.unknown': '未知生态',

  // ---- formatting ----
  'format.localeTag': 'zh-CN',
  'format.timeUnknown': '时间未知',
  'format.durationUnknown': '耗时未知',
  'format.ms': '{value} 毫秒',
  'format.seconds': '{value} 秒',
  'format.minutes': '{minutes} 分 {seconds} 秒',
  'format.justNow': '刚刚',
  'format.minutesAgo': '{count} 分钟前',
  'format.hoursAgo': '{count} 小时前',
  'format.daysAgo': '{count} 天前',
  'format.scopeUnknown': '未标注',
  'format.valueUnknown': '未核验',
  'mode.full': '全量档',
  'mode.fast': '快速档',
  'mode.caveat.fast': '快速档：npm 全局 / Python / Rust / Bun / uv 未比对最新版本，本结果不能作为升级结论。',

  // ---- panel chrome ----
  'panel.title': 'CLI Doctor',
  'panel.version': '插件版本 {version}',
  'panel.versionUnknown': '未知',
  'panel.state.idle': '空闲',
  'panel.state.running': '诊断中',
  'panel.state.done': '诊断完成',
  'panel.state.error': '诊断失败',
  'panel.stateLine': '当前状态：{state}',
  'panel.freshness.last': '上次诊断 {age}',
  'panel.freshness.expiredSuffix': ' · 数据已过期',
  'panel.freshness.loading': '正在读取上次诊断…',
  'panel.freshness.none': '尚未诊断',
  'panel.run.auto': '数据已过期或尚未诊断，正在自动做一次只读诊断（可取消）。',
  'panel.run.attached': '已连接本机正在进行的诊断，等待结果。',
  'panel.run.manual': '正在检查，联网查询可能需要几分钟…',
  'panel.run.retry': '正在重新检查，联网查询可能需要几分钟…',
  'panel.run.fast': '正在做快速检查（不联网比对版本）…',
  'panel.waitLine': '{reason} 已等待 {waited}',
  'panel.cancellingSuffix': ' · 正在取消…',
  'panel.primary': '一键诊断当前状态',
  'panel.cancel': '取消',
  'panel.cancelling': '取消中…',
  'panel.retry': '重试',
  'panel.retryConnect': '重试连接',
  'panel.errorPrefix': '检查未完成：{message}',
  'panel.notice.cancelled': '已取消',
  'panel.notice.cancelledFull': '已取消。上次结果（如有）仍显示在下方。',
  'panel.notice.cancelFailed': '取消失败：{detail}',
  'panel.bootError': '未能连接诊断服务（Host 半体可能未加载或版本过旧）。',
  'panel.readingSnapshot': '正在读取上次诊断结果…',
  'panel.preparing': '正在准备诊断面板…',
  'panel.autoHint.done': '本次打开已自动检查过一次，结果缓存在本机；点击「一键诊断当前状态」可再检查一次。',
  'panel.autoHint.first': '首次打开会自动做一次只读诊断，结果缓存在本机；随时可以取消。',
  'panel.autoHint.off': '首次打开不会自动检查。点击「一键诊断当前状态」运行一次只读诊断；结果缓存在本机。',
  'panel.footer': '只读检查：本插件只读取本机工具与依赖的版本信息，未执行任何升级；结果缓存在本机，过期后重新诊断。',
  'panel.expired': '数据已过期（上次诊断 {age}），建议重新诊断。',
  'panel.degradedRun': '最近一次检查已降级，当前显示的是上一次完整结果',
  'panel.degradedRun.at': '（降级检查：{age}）',
  'panel.meta.generated': '生成时间：{value}',
  'panel.meta.scope': '范围：{value}',
  'panel.meta.elapsed': '耗时：{value}',
  'panel.meta.mode': '检查档位：{value}',
  'panel.meta.checkedAt': '检查时间：{value}（{age}）',
  'panel.skipped': '未检查：{items}',
  'panel.skippedSeparator': '；',

  // ---- summary bar + filters ----
  'panel.summary.aria': '汇总计数，点击卡片可筛选工具列表',
  'panel.risk.note': '依赖层风险（不计入上方工具计数）',
  'panel.risk.degraded': '不含未核对生态',
  'panel.risk.degradedAlone': '依赖冲突 / 待核验统计不含未核对生态。',
  'panel.filter.active': '正在按「{label}」筛选工具：只显示匹配的工具卡，依赖层已隐藏（依赖计数仍见上方汇总）。',
  'panel.filter.clear': '清除筛选',
  'panel.filter.emptySummary': '没有符合「{label}」筛选的工具。',
  'panel.filter.emptySearch': '没有匹配「{query}」的工具。',
  'panel.filter.emptyGeneric': '没有符合当前筛选条件的工具。',
  'panel.filter.noTools': '没有发现可展示的 CLI 工具。请查看终端环境与 PATH。',

  // ---- degraded banner ----
  'panel.degraded.title': '降级提示：本次检查有 {count} 项核对未完成',
  'panel.degraded.note': '该生态未联网核对，不计入冲突/待核验结论。',
  'panel.degraded.entry': '{manager}：{reason}（{detail}）',
  'panel.degraded.entryNoDetail': '{manager}：{reason}',
  'panel.degraded.blockTag': '降级 · {count} 项未核对',

  // ---- ecosystem blocks + cards ----
  'panel.block.matchCount': '匹配 {matched} / 共 {total} 个工具',
  'panel.block.counts': '{tools} 个工具',
  'panel.block.countsWithDeps': '{tools} 个工具 / {deps} 个依赖',
  'panel.block.updates': '有可用更新 {count}',
  'panel.block.toolLayer': '工具类',
  'panel.block.noTools': '本生态未发现工具。',
  'panel.block.depLayer': '依赖包类 · 查看 {count} 个依赖',
  'panel.card.unknownTool': '未知工具',
  'panel.card.current': '当前版本',
  'panel.card.latest': '目标版本',
  'panel.card.advice': '升级建议 · {label}',
  'panel.card.repoCandidate': '仓库 latest 候选：{value}',
  'panel.card.versionLineNote': '版本线提示：{value}',
  'panel.card.manualCommand': '手动命令',
  'panel.impact.unchecked': '依赖检查：未完成或该生态暂不支持。',
  'panel.impact.summary': '直接依赖 {dependents} 个 · 间接依赖 {indirect} 个',
  'panel.impact.summaryUncertain': ' · 待核验 {uncertain} 项',
  'panel.impact.checked': '已检查：{scope}。未扫描其他项目目录或虚拟环境。',
  'panel.impact.scopeUnknown': '范围未标注',
  'panel.impact.none': '未发现已装项目声明依赖此工具。',
  'panel.row.copyCommand': '复制命令',
  'panel.row.copyCommandAria': '复制命令：{name}',
  'panel.row.expand': '展开',
  'panel.row.collapse': '收起',

  // ---- toolbar (CONTRACT.md §v2.15) ----
  'panel.toolbar.aria': '搜索、筛选、排序与检查入口',
  'panel.toolbar.searchPlaceholder': '搜索名称 / 版本 / 命令 / 备注 / 影响范围（/ 聚焦，Esc 清空）',
  'panel.toolbar.searchAria': '搜索工具与依赖',
  'panel.toolbar.onlyActionable': '只看可行动',
  'panel.toolbar.depLayer': '依赖层',
  'panel.toolbar.sort': '排序',
  'panel.toolbar.sortAria': '排序方式',
  'panel.toolbar.sortSeverity': '按严重度',
  'panel.toolbar.sortName': '按名称',
  'panel.toolbar.density': '密度',
  'panel.toolbar.densityCompact': '紧凑',
  'panel.toolbar.densityStandard': '标准',
  'panel.toolbar.copyAll': '复制全部建议命令',
  'panel.toolbar.fast': '快速检查（不联网比对版本）',
  'panel.toolbar.fastTitle': '不联网比对版本，只核对已装清单；快速档结果不能作为升级结论',
  'panel.toolbar.ecosystem': '生态',
  'panel.toolbar.status': '状态',

  // ---- history diff ----
  'panel.diff.title': '与上次相比',
  'panel.diff.previous': '（上次：{age}）',
  'panel.diff.newUpdates': '新增可更新 {count}',
  'panel.diff.resolvedUpdates': '已解决 {count}',
  'panel.diff.newConflicts': '新增依赖冲突 {count}',
  'panel.diff.resolvedConflicts': '依赖冲突减少 {count}',
  'panel.diff.unchanged': '与上次相比没有变化。',

  // ---- copy actions (CONTRACT.md §v2.8) ----
  'copy.markdown': '复制报告',
  'copy.markdownAria': '复制 Markdown 诊断报告（可直接粘贴给 AI）',
  'copy.json': '复制原始 JSON',
  'copy.jsonAria': '复制原始 JSON 诊断报告',
  'copy.ok': '已复制',
  'copy.unavailable': '当前环境不支持剪贴板写入，请在下方文本框手动复制。',
  'copy.failed': '剪贴板写入失败，请在下方文本框手动复制。',
  'copy.failedDetail': '（{detail}）',
  'copy.noRecommended': '没有可复制的建议更新命令（只复制「建议更新」项）。',
  'copy.kind.markdown': 'Markdown 报告',
  'copy.kind.json': '原始 JSON',
  'copy.kind.commands': '建议更新命令',
  'copy.kind.command': '升级命令',
  'copy.kind.plan': '行动方案',
  'copy.kind.text': '文本',
  'copy.fallbackHint': '下方是{kind}全文，可全选手动复制（只读，不会修改报告）。',
  'copy.fallbackAria': '手动复制诊断报告',
  'copy.close': '关闭',

  // ---- shell badge + completion notice ----
  'badge.title': '{count} 项有可用更新',
  'badge.titleDegraded': '{count} 项有可用更新（本次检查有未核对项）',
  'overlay.label': 'CLI Doctor 通知',
  'overlay.summary': '诊断完成',
  'overlay.count': '{count} 项有可用更新',
  'overlay.open': '查看看板',
  'overlay.dismiss': '忽略',

  // ---- request failures ----
  'error.noFetch': '当前环境不支持 fetch，无法连接诊断服务。',
  'error.network': '无法连接诊断服务：{detail}',
  'error.malformed': '诊断服务返回的数据无法识别（report 缺失或不是对象）。',
  'error.malformedCancel': '取消请求返回的数据无法识别。',
  'error.host.forbidden': '请求被拒绝：面板未获得本机授权，请从本机 DSH 界面重试。',
  'error.host.method': '诊断服务不接受该请求方法。',
  'error.host.not-found': '未找到诊断服务：Host 半体可能没有加载。',
  'error.host.busy': '已有一次诊断正在进行中，请稍候再试。',
  'error.host.cancelled': '诊断已取消。',
  'error.host.timeout': '诊断超时（超过 Host 允许的最长时间仍未结束），请稍后重试。',
  'error.host.output-too-large': '诊断输出超过安全上限，已被中止。',
  'error.host.invalid-json': '诊断返回的内容不是合法 JSON，无法解析。',
  'error.host.spawn-error': '无法启动诊断子进程（check.js 可能缺失或不可执行）。',
  'error.exit': '诊断进程以退出码 {code} 结束。',
  'error.signal': '诊断进程被信号 {signal} 终止。',
  'error.hostCode': '诊断失败：{code}',
  'error.http.internal': '诊断服务内部错误，请查看 DSH 日志后重试。',
  'error.http.status': '诊断请求失败（HTTP {status}）。',
  'error.http.generic': '诊断请求失败。',

  // ---- exported report (CONTRACT.md §v2.8) ----
  'report.title': '# CLI Doctor 诊断报告',
  'report.readOnlyBanner': '> 本插件只做只读检查，不执行、也不代为执行任何升级动作；插件不提供自动执行入口，命令仅供人工核对。',
  'report.section.basics': '## 基本信息',
  'report.section.summary': '## 汇总计数',
  'report.section.actionable': '## 可行动工具明细',
  'report.section.dependencies': '## 依赖冲突与待核验',
  'report.section.steady': '## 已是最新工具',
  'report.section.skipped': '## 未检查项与降级说明',
  'report.section.semantics': '## 状态与建议语义',
  'report.section.readOnly': '## 只读说明',
  'report.section.source': '## 数据来源',
  'report.field.pluginVersion': '插件版本：{value}',
  'report.field.generatedAt': '生成时间：{value}',
  'report.field.checkedAt': '检查时间：{value}',
  'report.field.checkedAtWithAge': '检查时间：{value}（{age}）',
  'report.field.mode': '检查模式：{value}',
  'report.field.elapsed': '耗时：{value}',
  'report.field.scope': '检查范围：{value}',
  'report.field.dataState': '数据状态：{value}',
  'report.field.modeCaveat': '模式提示：{value}',
  'report.field.degraded': '降级项：{count}（{managers}）',
  'report.dataState.stale': '已过期（上次检查距今可能已不准确，建议重新诊断）',
  'report.dataState.fresh': '有效（来自最近一次成功检查）',
  'report.value.unknown': '未标注',
  'report.value.timeUnknown': '时间未知',
  'report.value.unverified': '未核验',
  'report.value.targetUnknown': '目标待核验',
  'report.value.unknownTool': '未知工具',
  'report.value.unknownDep': '未知依赖',
  'report.summary.header': '| 指标 | 数量 |',
  'report.summary.divider': '| --- | ---: |',
  'report.summary.depCount': '依赖包',
  'report.summary.note': '> 前五项只统计工具层，与面板顶部计数一致；依赖数字单独统计。',
  'report.detail.current': '当前版本：{value}',
  'report.detail.latest': '目标版本：{value}',
  'report.detail.status': '状态：{value}',
  'report.detail.recommendation': '建议：{value}',
  'report.detail.recommendationWhy': '建议：{value} — {why}',
  'report.detail.command': '升级命令（本插件不执行，仅供人工核对）：`{command}`',
  'report.detail.versionLine': '版本线提示：{value}',
  'report.detail.impact': '依赖影响：{value}',
  'report.detail.note': '备注：{value}',
  'report.impact.unchecked': '依赖检查：未完成或该生态暂不支持。',
  'report.impact.summary': '直接依赖 {dependents} 个 · 间接依赖 {indirect} 个 · 待核验 {uncertain} 项；范围：{scope}。',
  'report.actionable.none': '本次未发现需要处理的可行动工具。',
  'report.dep.conflicts': '### 依赖冲突（{count} 条）',
  'report.dep.uncertain': '### 依赖待核验（{count} 条）',
  'report.dep.conflictLine': '{name}（{versions}）：{target}',
  'report.dep.conflictTarget': '{name} · {requirement}',
  'report.dep.uncertainTarget': '{name} · {requirement} · {reason}',
  'report.dep.uncertainTargetPlain': '{name} · {reason}',
  'report.listSeparator': '、',
  'report.dep.noConflicts': '未发现依赖冲突。',
  'report.dep.noUncertain': '未发现待核验依赖。',
  'report.dep.reasonFallback': '待核验',
  'report.steady.line': '{title}（{count}）：{names}',
  'report.steady.none': '未发现已是最新的工具。',
  'report.skipped.line': '未检查：{value}',
  'report.degraded.heading': '### 降级项（{count}）',
  'report.degraded.line': '{manager}：{reason} — {detail}',
  'report.degraded.lineNoDetail': '{manager}：{reason}',
  'report.degraded.note': '> 该生态未联网核对，不计入依赖冲突/待核验结论。',
  'report.degraded.none': '本次未报告跳过项或降级项。',
  'report.semantics.update': '有可用更新：存在可比较的候选新版本（或需进一步核验），不代表可以直接升级。',
  'report.semantics.recommended': '建议更新：依赖影响检查完成且未发现声明冲突，命令仍需人工在终端决定是否执行。',
  'report.semantics.review': '需核验或暂缓：存在未确认的可选依赖、版本约束冲突、大版本跨越或未完成的依赖检查。',
  'report.semantics.unknown': '目标待核验：缺少可靠的目标版本，无法判断是否需要升级。',
  'report.semantics.anomaly': '版本线异常：候选版本低于已装版本，应先核对发布频道和版本线。',
  'report.semantics.depCandidate': '候选更新 · 待核验：依赖条目没有过期标记，只能作为候选更新看待。',
  'report.readOnly.policy': '插件只读取本机 CLI 工具与依赖的版本信息，不执行、不代为执行任何升级动作，也不提供自动执行入口。',
  'report.readOnly.commands': '升级命令只用于人工核对；是否执行、何时执行由用户自行决定。',
  'report.source.data': '数据来源：本机 CLI Doctor 只读检查（`check.js --json --no-update`），未扫描其他项目目录或虚拟环境。',
  'report.source.times': '检查时间：{checkedAt}；报告生成时间：{generatedAt}。',
  'report.commands.comment': '# {title} · {name}（升级建议 · 建议更新；本插件不执行，仅供人工核对）',

  // ---- Plugins page configuration (CONTRACT.md §v2.18) ----
  'config.title': 'CLI Doctor 配置',
  'config.summary': '只读体检的缓存、过期自动复查与检查超时设置。',
  'config.loading': '正在读取配置…',
  'config.noSchema': '此插件当前没有可写的配置表单：Host 半体没有提供 Config schema（可选的 schemastery 依赖可能未安装），因此这里只显示说明。',
  'config.unavailable': '未能从 Host 读到本插件的配置（命名空间不可用），因此这里只显示说明。',
  'config.notWritable': '当前 profile 不接受配置写入，因此这里只显示说明。',
  'config.noForm': '此运行环境没有提供配置表单服务，因此这里只显示说明。',
  'config.readOnlyHint': '配置项：autoCheck、staleAfterHours、keepHistory、checkTimeoutMs、pypiIndex、pipTimeoutMs；可在 cordis.patch.yml 的 cli-doctor 行里修改。',
  'config.save': '保存',
  'config.saving': '保存中…',
  'config.saved': '已保存',
  'config.saveFailed': '保存失败，请重试。',
  'config.discard': '还原修改',
  'config.invalid': '有字段的值无效，请修正后再保存。',
  'config.field.autoCheck': '过期后自动复查',
  'config.field.autoCheck.desc': '结果超过 staleAfterHours 后，打开面板时自动做一次只读诊断。',
  'config.field.staleAfterHours': '过期时长（小时）',
  'config.field.staleAfterHours.desc': '缓存结果的有效期；超过后视为过期。',
  'config.field.keepHistory': '保留历史条数',
  'config.field.keepHistory.desc': '本机保留的最近几次检查摘要数量。',
  'config.field.checkTimeoutMs': '单次检查超时（毫秒）',
  'config.field.checkTimeoutMs.desc': '超过该时长后 Host 会中止本次诊断。',
  'config.field.pypiIndex': 'pip 索引地址',
  'config.field.pypiIndex.desc': '留空使用默认源；填写后为 check.js 追加 --pypi-index。',
  'config.field.pipTimeoutMs': 'pip 比对超时（毫秒）',
  'config.field.pipTimeoutMs.desc': '透传给 check.js 的 CLICHR_PIP_TIMEOUT_MS。',

  // ---- action plan (CONTRACT.md §v3.1) ----
  'plan.title': 'CLI Doctor 行动方案',
  'plan.brief.title': '下一步',
  'plan.brief.headline.blocked': '先处理 {count} 个阻塞项',
  'plan.brief.detail.blocked': '先核对「暂不建议」的原因，再考虑其它更新。',
  'plan.brief.headline.safe': '可开始更新 {count} 个已核验工具',
  'plan.brief.detail.safe': '从行动方案查看依据与命令；命令仅供人工核对。',
  'plan.brief.headline.review': '有 {count} 项需要人工核验',
  'plan.brief.detail.review': '先看原因，再决定是否更新。',
  'plan.brief.headline.unknown': '有 {count} 项目标版本待核验',
  'plan.brief.detail.unknown': '这次结果不能判断是否应升级。',
  'plan.brief.headline.done': '未发现需要处理的升级项',
  'plan.brief.detail.done': '保留这份结果，过期后再复查即可。',
  'plan.brief.blocked': '阻塞项',
  'plan.brief.safe': '可安全更新',
  'plan.brief.review': '人工核验',
  'plan.brief.unknown': '目标待核验',
  'plan.open': '查看行动方案',
  'plan.close': '收起行动方案',
  'plan.copy': '复制行动方案',
  'plan.section.withCount': '{title} · {count}',
  'plan.section.blocked': '先处理阻塞项',
  'plan.section.safe': '可安全更新的工具',
  'plan.section.review': '需人工核验',
  'plan.section.unknown': '目标版本待核验',
  'plan.section.dependencies': '依赖风险',
  'plan.section.verify': '执行后复验',
  'plan.hint.blocked': '这些项暂不建议直接更新；先核对原因。',
  'plan.hint.safe': '仅在完整检查且数据有效时按需人工执行；本插件不执行任何命令。',
  'plan.hint.review': '先确认兼容性、依赖影响或缺失信息，再决定是否升级。',
  'plan.hint.unknown': '没有可靠的最新版本，不构成升级建议。',
  'plan.empty.blocked': '本次没有阻塞项。',
  'plan.empty.safe': '本次没有已核验可直接更新的工具。',
  'plan.empty.review': '本次没有需要人工核验的工具。',
  'plan.empty.unknown': '本次没有目标待核验的工具。',
  'plan.emptyAll': '本次未发现需要处理的升级项。',
  'plan.noCommand': '报告未提供升级命令，请到对应工具的官方渠道确认。',
  'plan.dependencies.none': '未发现依赖冲突或待核验项。',
  'plan.dependencies.summary': '依赖风险 {count} 项（冲突 {conflicts} / 待核验 {uncertain}）',
  'plan.dependencies.line': '{name}（{manager}）：冲突 {conflicts} · 待核验 {uncertain}',
  'plan.verify.body': '执行你确认过的命令后，回到面板点击「重新诊断」，确认更新是否完成、是否出现新变化。',
  'plan.disclaimer': '只读方案：本插件不会执行任何升级，也不验证命令在你机器上的实际结果。',
  'plan.trust.fast': '快速档结果不完整，不能作为升级依据；请先运行完整检查。',
  'plan.trust.stale': '结果已过期，请重新诊断后再使用这份方案。',
  'plan.trust.degraded': '有 {count} 项降级记录；未联网核对的生态不计入结论。',
  'plan.trust.degradedRun': '最近一次检查已降级，当前显示的是之前的结果。',
  'plan.md.readOnly': '只读方案：本插件不会执行任何升级；下面的命令仅供你在终端人工核对与执行。',
  'plan.md.heading.blocked': '## 先处理阻塞项（{count}）',
  'plan.md.heading.safe': '## 可安全更新的工具（{count}）',
  'plan.md.heading.review': '## 需人工核验（{count}）',
  'plan.md.heading.unknown': '## 目标版本待核验（{count}）',
  'plan.md.item': '- **{name}** · {manager}：{current} → {latest}',
  'plan.md.reason': '判断：{label} — {why}',
  'plan.md.command': '命令（仅人工核对）：`{command}`',
  'plan.md.checkedAt': '检查时间：{value}（{age}）',
  'plan.md.elapsed': '耗时：{value}',
  'plan.md.summary': '阻塞 {blocked} · 可安全更新 {safe} · 人工核验 {review} · 目标待核验 {unknown}',
  'plan.md.degradedManager': '降级：{manager} / {reason}',
};

/**
 * English dictionary. Same key set as {@link ZH}; keys missing here fall back to
 * the Chinese copy instead of rendering blank.
 *
 * @type {Record<string, string>}
 */
export const EN = {
  'manager.homebrew': 'Homebrew',
  'manager.npm_global': 'npm global',
  'manager.python_pip': 'Python / pip',
  'manager.rust_bun_uv': 'Rust / Bun / uv',
  'manager.self_updating': 'Self-updating tools',
  'kind.tool': 'Tool',
  'kind.dep': 'Dependency',
  'summary.toolCount': 'Tools found',
  'summary.updateCount': 'Updates available',
  'summary.recommendedCount': 'Recommended',
  'summary.reviewCount': 'Needs review or hold',
  'summary.unknownCount': 'Target unverified',
  'depRisk.conflictCount': 'Dependency conflicts',
  'depRisk.uncertainCount': 'Dependencies to verify',

  'status.anomaly': 'Version-line anomaly',
  'status.update': 'Update available',
  'status.steady': 'No update found',
  'status.unknown': 'Target unverified',
  'status.depCandidate': 'Candidate update · unverified',

  'rec.blocked': 'Hold',
  'rec.unknown': 'Cannot tell',
  'rec.impactPending': 'Impact unverified',
  'rec.manualReview': 'Manual review needed',
  'rec.depReview': 'Dependency update needs manual review',
  'rec.noUpdate': 'No update needed',
  'rec.compat': 'Compatibility check needed',
  'rec.recommended': 'Recommended',

  'rec.why.anomaly': 'The candidate version is below the installed one; check the release channel and version line first.',
  'rec.why.unknown': 'There is no reliable target version, so the upgrade impact cannot be judged.',
  'rec.why.depImpactPending': 'The dependency check did not finish, so a candidate version alone cannot justify an upgrade.',
  'rec.why.toolImpactPending': 'The dependency check did not finish, so a new version alone cannot justify an upgrade.',
  'rec.why.conflicts': 'The target version violates the declared constraints of {count} installed projects.',
  'rec.why.uncertain': 'There are optional dependencies, version constraints or install methods that could not be confirmed.',
  'rec.why.depReview': 'A dependency entry carries no outdated flag, so it cannot be confirmed as needed; compare it with the parent tool constraints before upgrading.',
  'rec.why.noUpdate': 'No new version was found this time.',
  'rec.why.sharedDep': 'This shared dependency is used by other installed projects; upgrade it together with the parent tool.',
  'rec.why.majorJumpDependents': 'It is a major jump and installed projects depend on it directly or indirectly; passing version constraints does not prove API compatibility.',
  'rec.why.majorJump': 'No declared dependency conflicts were found; the major version’s own commands, configuration and project usage still need checking.',
  'rec.why.dependents': 'Other installed tools depend on it; installing and running the target version has not been simulated.',
  'rec.why.recommendedDependents': 'No target-version constraint conflicts among the installed projects in {scope}. Watch the tool’s own configuration and runtime behaviour.',
  'rec.why.recommended': 'No other installed project in {scope} declares a dependency on this tool.',
  'rec.why.recommendedMajor': 'This is a major version update; check its own configuration changes before acting.',
  'rec.scope.python': 'the current Python environment',
  'rec.scope.checked': 'the checked install scope',

  'impact.unknownDep': 'Unknown dependency',
  'impact.conflictSuffix': ' · conflicts with the target version',
  'impact.indirectSuffix': ' · indirect dependency',
  'impact.uncertainSuffix': ' · {reason}',
  'impact.uncertainFallback': 'to verify',

  'degraded.reason.latest-unchecked': 'Latest versions not checked online',
  'degraded.reason.dependency-unchecked': 'Dependencies not checked',
  'degraded.reason.empty-coverage': 'No tools or dependencies found',
  'degraded.reason.skipped': 'Check skipped',
  'degraded.reason.unknown': 'Verification incomplete',
  'degraded.manager.unknown': 'Unknown ecosystem',

  'format.localeTag': 'en-US',
  'format.timeUnknown': 'Time unknown',
  'format.durationUnknown': 'Duration unknown',
  'format.ms': '{value} ms',
  'format.seconds': '{value} s',
  'format.minutes': '{minutes} min {seconds} s',
  'format.justNow': 'just now',
  'format.minutesAgo': '{count} min ago',
  'format.hoursAgo': '{count} h ago',
  'format.daysAgo': '{count} d ago',
  'format.scopeUnknown': 'Not stated',
  'format.valueUnknown': 'Not verified',
  'mode.full': 'Full',
  'mode.fast': 'Fast',
  'mode.caveat.fast': 'Fast mode: npm global / Python / Rust / Bun / uv latest versions were not compared, so this result is not an upgrade conclusion.',

  'panel.title': 'CLI Doctor',
  'panel.version': 'Plugin version {version}',
  'panel.versionUnknown': 'unknown',
  'panel.state.idle': 'Idle',
  'panel.state.running': 'Diagnosing',
  'panel.state.done': 'Diagnosis complete',
  'panel.state.error': 'Diagnosis failed',
  'panel.stateLine': 'Current state: {state}',
  'panel.freshness.last': 'Last diagnosis {age}',
  'panel.freshness.expiredSuffix': ' · data expired',
  'panel.freshness.loading': 'Reading the last diagnosis…',
  'panel.freshness.none': 'Not diagnosed yet',
  'panel.run.auto': 'The data is expired or missing, so one read-only diagnosis is running automatically (cancellable).',
  'panel.run.attached': 'Attached to the diagnosis already running on this machine; waiting for the result.',
  'panel.run.manual': 'Checking; the online lookups can take a few minutes…',
  'panel.run.retry': 'Checking again; the online lookups can take a few minutes…',
  'panel.run.fast': 'Running a fast check (no online version comparison)…',
  'panel.waitLine': '{reason} Waited {waited}',
  'panel.cancellingSuffix': ' · cancelling…',
  'panel.primary': 'Diagnose current state',
  'panel.cancel': 'Cancel',
  'panel.cancelling': 'Cancelling…',
  'panel.retry': 'Retry',
  'panel.retryConnect': 'Retry connection',
  'panel.errorPrefix': 'The check did not finish: {message}',
  'panel.notice.cancelled': 'Cancelled',
  'panel.notice.cancelledFull': 'Cancelled. The previous result (if any) is still shown below.',
  'panel.notice.cancelFailed': 'Could not cancel: {detail}',
  'panel.bootError': 'Could not reach the diagnosis service (the Host half may be missing or too old).',
  'panel.readingSnapshot': 'Reading the last diagnosis result…',
  'panel.preparing': 'Preparing the diagnosis panel…',
  'panel.autoHint.done': 'One automatic check already ran in this session and the result is cached locally; press “Diagnose current state” to check again.',
  'panel.autoHint.first': 'The first open runs one read-only diagnosis automatically and caches it locally; you can cancel it any time.',
  'panel.autoHint.off': 'No automatic check on first open. Press “Diagnose current state” to run one read-only diagnosis; the result is cached locally.',
  'panel.footer': 'Read-only check: this plugin only reads the versions of local tools and dependencies and never runs an upgrade; results are cached locally and re-checked once expired.',
  'panel.expired': 'The data is expired (last diagnosis {age}); run a new diagnosis.',
  'panel.degradedRun': 'The latest check was degraded, so what you see is the previous complete result',
  'panel.degradedRun.at': ' (degraded check: {age})',
  'panel.meta.generated': 'Generated: {value}',
  'panel.meta.scope': 'Scope: {value}',
  'panel.meta.elapsed': 'Duration: {value}',
  'panel.meta.mode': 'Mode: {value}',
  'panel.meta.checkedAt': 'Checked: {value} ({age})',
  'panel.skipped': 'Not checked: {items}',
  'panel.skippedSeparator': '; ',

  'panel.summary.aria': 'Summary counters; press a card to filter the tool list',
  'panel.risk.note': 'Dependency-layer risk (not counted in the tool counters above)',
  'panel.risk.degraded': 'excluding unchecked ecosystems',
  'panel.risk.degradedAlone': 'Dependency conflict / to-verify counts exclude unchecked ecosystems.',
  'panel.filter.active': 'Filtering tools by “{label}”: only matching tool cards are shown and the dependency layer is hidden (dependency counters stay in the summary above).',
  'panel.filter.clear': 'Clear filter',
  'panel.filter.emptySummary': 'No tool matches the “{label}” filter.',
  'panel.filter.emptySearch': 'No tool matches “{query}”.',
  'panel.filter.emptyGeneric': 'No tool matches the current filters.',
  'panel.filter.noTools': 'No CLI tool to show. Check the terminal environment and PATH.',

  'panel.degraded.title': 'Degraded: {count} checks in this run did not complete',
  'panel.degraded.note': 'That ecosystem was not verified online, so it is excluded from the conflict / to-verify conclusions.',
  'panel.degraded.entry': '{manager}: {reason} ({detail})',
  'panel.degraded.entryNoDetail': '{manager}: {reason}',
  'panel.degraded.blockTag': 'Degraded · {count} unchecked',

  'panel.block.matchCount': 'Matching {matched} / {total} tools',
  'panel.block.counts': '{tools} tools',
  'panel.block.countsWithDeps': '{tools} tools / {deps} dependencies',
  'panel.block.updates': 'Updates available {count}',
  'panel.block.toolLayer': 'Tools',
  'panel.block.noTools': 'No tool found in this ecosystem.',
  'panel.block.depLayer': 'Dependencies · view {count}',
  'panel.card.unknownTool': 'Unknown tool',
  'panel.card.current': 'Current version',
  'panel.card.latest': 'Target version',
  'panel.card.advice': 'Upgrade advice · {label}',
  'panel.card.repoCandidate': 'Repository latest candidate: {value}',
  'panel.card.versionLineNote': 'Version-line note: {value}',
  'panel.card.manualCommand': 'Manual command',
  'panel.impact.unchecked': 'Dependency check: not finished, or not supported for this ecosystem.',
  'panel.impact.summary': '{dependents} direct · {indirect} indirect dependencies',
  'panel.impact.summaryUncertain': ' · {uncertain} to verify',
  'panel.impact.checked': 'Checked: {scope}. No other project directory or virtual environment was scanned.',
  'panel.impact.scopeUnknown': 'scope not stated',
  'panel.impact.none': 'No installed project declares a dependency on this tool.',
  'panel.row.copyCommand': 'Copy command',
  'panel.row.copyCommandAria': 'Copy command: {name}',
  'panel.row.expand': 'Expand',
  'panel.row.collapse': 'Collapse',

  'panel.toolbar.aria': 'Search, filters, sorting and check entries',
  'panel.toolbar.searchPlaceholder': 'Search name / version / command / note / impact scope (/ to focus, Esc to clear)',
  'panel.toolbar.searchAria': 'Search tools and dependencies',
  'panel.toolbar.onlyActionable': 'Actionable only',
  'panel.toolbar.depLayer': 'Dependency layer',
  'panel.toolbar.sort': 'Sort',
  'panel.toolbar.sortAria': 'Sort order',
  'panel.toolbar.sortSeverity': 'By severity',
  'panel.toolbar.sortName': 'By name',
  'panel.toolbar.density': 'Density',
  'panel.toolbar.densityCompact': 'Compact',
  'panel.toolbar.densityStandard': 'Standard',
  'panel.toolbar.copyAll': 'Copy all recommended commands',
  'panel.toolbar.fast': 'Fast check (no online version comparison)',
  'panel.toolbar.fastTitle': 'Compares only the installed inventory without going online; a fast result is not an upgrade conclusion',
  'panel.toolbar.ecosystem': 'Ecosystem',
  'panel.toolbar.status': 'Status',

  'panel.diff.title': 'Compared with last time',
  'panel.diff.previous': ' (previous: {age})',
  'panel.diff.newUpdates': 'New updates {count}',
  'panel.diff.resolvedUpdates': 'Resolved {count}',
  'panel.diff.newConflicts': 'New dependency conflicts {count}',
  'panel.diff.resolvedConflicts': 'Fewer dependency conflicts {count}',
  'panel.diff.unchanged': 'No change since the last check.',

  'copy.markdown': 'Copy report',
  'copy.markdownAria': 'Copy the Markdown diagnosis report (ready to paste into an AI chat)',
  'copy.json': 'Copy raw JSON',
  'copy.jsonAria': 'Copy the raw JSON diagnosis report',
  'copy.ok': 'Copied',
  'copy.unavailable': 'This environment cannot write to the clipboard; copy manually from the text box below.',
  'copy.failed': 'Writing to the clipboard failed; copy manually from the text box below.',
  'copy.failedDetail': ' ({detail})',
  'copy.noRecommended': 'There is no recommended update command to copy (only “Recommended” entries are copied).',
  'copy.kind.markdown': 'Markdown report',
  'copy.kind.json': 'raw JSON',
  'copy.kind.commands': 'recommended update commands',
  'copy.kind.command': 'upgrade command',
  'copy.kind.plan': 'action plan',
  'copy.kind.text': 'text',
  'copy.fallbackHint': 'Below is the full {kind}; select it all and copy manually (read-only, the report is not modified).',
  'copy.fallbackAria': 'Copy the diagnosis report manually',
  'copy.close': 'Close',

  'badge.title': '{count} updates available',
  'badge.titleDegraded': '{count} updates available (this run has unchecked items)',
  'overlay.label': 'CLI Doctor notice',
  'overlay.summary': 'Diagnosis complete',
  'overlay.count': '{count} updates available',
  'overlay.open': 'Open panel',
  'overlay.dismiss': 'Dismiss',

  'error.noFetch': 'This environment has no fetch, so the diagnosis service cannot be reached.',
  'error.network': 'Could not reach the diagnosis service: {detail}',
  'error.malformed': 'The diagnosis service returned data that cannot be recognized (report missing or not an object).',
  'error.malformedCancel': 'The cancel response could not be recognized.',
  'error.host.forbidden': 'The request was refused: the panel has no local authorization, retry from the local DSH window.',
  'error.host.method': 'The diagnosis service does not accept this request method.',
  'error.host.not-found': 'Diagnosis service not found: the Host half may not be loaded.',
  'error.host.busy': 'A diagnosis is already running; try again later.',
  'error.host.cancelled': 'The diagnosis was cancelled.',
  'error.host.timeout': 'The diagnosis timed out (it exceeded the longest time the Host allows); try again later.',
  'error.host.output-too-large': 'The diagnosis output exceeded the safety limit and was aborted.',
  'error.host.invalid-json': 'The diagnosis returned content that is not valid JSON and cannot be parsed.',
  'error.host.spawn-error': 'The diagnosis subprocess could not be started (check.js may be missing or not executable).',
  'error.exit': 'The diagnosis process ended with exit code {code}.',
  'error.signal': 'The diagnosis process was terminated by signal {signal}.',
  'error.hostCode': 'Diagnosis failed: {code}',
  'error.http.internal': 'The diagnosis service hit an internal error; check the DSH log and retry.',
  'error.http.status': 'The diagnosis request failed (HTTP {status}).',
  'error.http.generic': 'The diagnosis request failed.',

  'report.title': '# CLI Doctor diagnosis report',
  'report.readOnlyBanner': '> This plugin only performs read-only checks; it never runs an upgrade on your behalf and offers no automatic execution entry — commands are for human review only.',
  'report.section.basics': '## Basics',
  'report.section.summary': '## Summary counters',
  'report.section.actionable': '## Actionable tool details',
  'report.section.dependencies': '## Dependency conflicts and unverified dependencies',
  'report.section.steady': '## Already up to date',
  'report.section.skipped': '## Unchecked items and degradation',
  'report.section.semantics': '## Status and recommendation semantics',
  'report.section.readOnly': '## Read-only policy',
  'report.section.source': '## Data source',
  'report.field.pluginVersion': 'Plugin version: {value}',
  'report.field.generatedAt': 'Generated: {value}',
  'report.field.checkedAt': 'Checked: {value}',
  'report.field.checkedAtWithAge': 'Checked: {value} ({age})',
  'report.field.mode': 'Mode: {value}',
  'report.field.elapsed': 'Duration: {value}',
  'report.field.scope': 'Scope: {value}',
  'report.field.dataState': 'Data state: {value}',
  'report.field.modeCaveat': 'Mode note: {value}',
  'report.field.degraded': 'Degraded: {count} ({managers})',
  'report.dataState.stale': 'Expired (the last check may no longer be accurate; run a new diagnosis)',
  'report.dataState.fresh': 'Valid (from the latest successful check)',
  'report.value.unknown': 'Not stated',
  'report.value.timeUnknown': 'Time unknown',
  'report.value.unverified': 'Not verified',
  'report.value.targetUnknown': 'Target unverified',
  'report.value.unknownTool': 'Unknown tool',
  'report.value.unknownDep': 'Unknown dependency',
  'report.summary.header': '| Metric | Count |',
  'report.summary.divider': '| --- | ---: |',
  'report.summary.depCount': 'Dependency packages',
  'report.summary.note': '> The first five rows count the tool layer only, matching the counters at the top of the panel; dependency numbers are counted separately.',
  'report.detail.current': 'Current version: {value}',
  'report.detail.latest': 'Target version: {value}',
  'report.detail.status': 'Status: {value}',
  'report.detail.recommendation': 'Recommendation: {value}',
  'report.detail.recommendationWhy': 'Recommendation: {value} — {why}',
  'report.detail.command': 'Upgrade command (this plugin never runs it, for human review only): `{command}`',
  'report.detail.versionLine': 'Version-line note: {value}',
  'report.detail.impact': 'Dependency impact: {value}',
  'report.detail.note': 'Note: {value}',
  'report.impact.unchecked': 'Dependency check: not finished, or not supported for this ecosystem.',
  'report.impact.summary': '{dependents} direct · {indirect} indirect dependencies · {uncertain} to verify; scope: {scope}.',
  'report.actionable.none': 'No actionable tool was found in this run.',
  'report.dep.conflicts': '### Dependency conflicts ({count})',
  'report.dep.uncertain': '### Dependencies to verify ({count})',
  'report.dep.conflictLine': '{name} ({versions}): {target}',
  'report.dep.conflictTarget': '{name} · {requirement}',
  'report.dep.uncertainTarget': '{name} · {requirement} · {reason}',
  'report.dep.uncertainTargetPlain': '{name} · {reason}',
  'report.listSeparator': ', ',
  'report.dep.noConflicts': 'No dependency conflict was found.',
  'report.dep.noUncertain': 'No dependency to verify was found.',
  'report.dep.reasonFallback': 'to verify',
  'report.steady.line': '{title} ({count}): {names}',
  'report.steady.none': 'No tool is already up to date.',
  'report.skipped.line': 'Not checked: {value}',
  'report.degraded.heading': '### Degraded ({count})',
  'report.degraded.line': '{manager}: {reason} — {detail}',
  'report.degraded.lineNoDetail': '{manager}: {reason}',
  'report.degraded.note': '> That ecosystem was not verified online, so it is excluded from the dependency conflict / to-verify conclusions.',
  'report.degraded.none': 'This run reported no skipped or degraded item.',
  'report.semantics.update': 'Update available: a comparable candidate version exists (or needs further verification); it does not mean it can be upgraded directly.',
  'report.semantics.recommended': 'Recommended: the dependency impact check finished with no declared conflict; whether to run the command is still a human decision in the terminal.',
  'report.semantics.review': 'Needs review or hold: there are unconfirmed optional dependencies, version constraint conflicts, a major jump or an unfinished dependency check.',
  'report.semantics.unknown': 'Target unverified: no reliable target version, so it cannot be judged whether an upgrade is needed.',
  'report.semantics.anomaly': 'Version-line anomaly: the candidate version is below the installed one; check the release channel and version line first.',
  'report.semantics.depCandidate': 'Candidate update · unverified: a dependency entry carries no outdated flag, so it can only be treated as a candidate update.',
  'report.readOnly.policy': 'The plugin only reads the versions of local CLI tools and dependencies; it never runs an upgrade on your behalf and offers no automatic execution entry.',
  'report.readOnly.commands': 'Upgrade commands are for human review only; whether and when to run them is the user’s decision.',
  'report.source.data': 'Data source: the local CLI Doctor read-only check (`check.js --json --no-update`); no other project directory or virtual environment was scanned.',
  'report.source.times': 'Checked: {checkedAt}; report generated: {generatedAt}.',
  'report.commands.comment': '# {title} · {name} (upgrade advice · Recommended; this plugin never runs it, for human review only)',

  'config.title': 'CLI Doctor settings',
  'config.summary': 'Cache, expired auto-recheck and check timeout settings for the read-only audit.',
  'config.loading': 'Reading the configuration…',
  'config.noSchema': 'This plugin has no writable configuration form right now: the Host half provides no Config schema (the optional schemastery dependency may be missing), so only this note is shown.',
  'config.unavailable': 'The plugin configuration could not be read from the Host (namespace unavailable), so only this note is shown.',
  'config.notWritable': 'This profile does not accept configuration writes, so only this note is shown.',
  'config.noForm': 'This runtime provides no configuration form service, so only this note is shown.',
  'config.readOnlyHint': 'Configuration keys: autoCheck, staleAfterHours, keepHistory, checkTimeoutMs, pypiIndex, pipTimeoutMs — edit them on the cli-doctor row of cordis.patch.yml.',
  'config.save': 'Save',
  'config.saving': 'Saving…',
  'config.saved': 'Saved',
  'config.saveFailed': 'Saving failed; try again.',
  'config.discard': 'Discard changes',
  'config.invalid': 'One field holds an invalid value; fix it before saving.',
  'config.field.autoCheck': 'Recheck when expired',
  'config.field.autoCheck.desc': 'Run one read-only diagnosis when the panel opens and the result is older than staleAfterHours.',
  'config.field.staleAfterHours': 'Expiry (hours)',
  'config.field.staleAfterHours.desc': 'How long a cached result stays valid before it counts as expired.',
  'config.field.keepHistory': 'History entries kept',
  'config.field.keepHistory.desc': 'How many recent check summaries stay on this machine.',
  'config.field.checkTimeoutMs': 'Check timeout (ms)',
  'config.field.checkTimeoutMs.desc': 'The Host aborts a diagnosis that runs longer than this.',
  'config.field.pypiIndex': 'pip index URL',
  'config.field.pypiIndex.desc': 'Leave empty for the default index; a value is passed to check.js as --pypi-index.',
  'config.field.pipTimeoutMs': 'pip comparison timeout (ms)',
  'config.field.pipTimeoutMs.desc': 'Forwarded to check.js as CLICHR_PIP_TIMEOUT_MS.',

  'plan.title': 'CLI Doctor action plan',
  'plan.brief.title': 'Next step',
  'plan.brief.headline.blocked': 'Resolve {count} blocker(s) first',
  'plan.brief.detail.blocked': 'Review why these are on hold before considering other updates.',
  'plan.brief.headline.safe': 'You can start updating {count} verified tool(s)',
  'plan.brief.detail.safe': 'Open the action plan for the reasons and commands; commands are for manual review only.',
  'plan.brief.headline.review': '{count} item(s) need manual review',
  'plan.brief.detail.review': 'Read the reasons before deciding whether to update.',
  'plan.brief.headline.unknown': '{count} target version(s) still need verification',
  'plan.brief.detail.unknown': 'This result cannot tell whether an update is appropriate.',
  'plan.brief.headline.done': 'No updates need action',
  'plan.brief.detail.done': 'Keep this result and check again when it gets stale.',
  'plan.brief.blocked': 'Blockers',
  'plan.brief.safe': 'Safe to update',
  'plan.brief.review': 'Manual review',
  'plan.brief.unknown': 'Target unverified',
  'plan.open': 'Open action plan',
  'plan.close': 'Hide action plan',
  'plan.copy': 'Copy action plan',
  'plan.section.withCount': '{title} · {count}',
  'plan.section.blocked': 'Resolve blockers first',
  'plan.section.safe': 'Tools safe to update',
  'plan.section.review': 'Needs manual review',
  'plan.section.unknown': 'Target version unverified',
  'plan.section.dependencies': 'Dependency risks',
  'plan.section.verify': 'Verify after acting',
  'plan.hint.blocked': 'These are on hold; review the reason before updating.',
  'plan.hint.safe': 'Run only what you have verified on a complete, fresh check; this plugin executes nothing.',
  'plan.hint.review': 'Confirm compatibility, dependency impact or missing information before deciding.',
  'plan.hint.unknown': 'There is no reliable latest version, so this is not an update recommendation.',
  'plan.empty.blocked': 'No blockers in this check.',
  'plan.empty.safe': 'No verified tool updates in this check.',
  'plan.empty.review': 'No tools need manual review in this check.',
  'plan.empty.unknown': 'No tools have an unverified target in this check.',
  'plan.emptyAll': 'This check found no updates that need action.',
  'plan.noCommand': 'The report provides no upgrade command; check the tool’s official channel.',
  'plan.dependencies.none': 'No dependency conflicts or unverified dependencies found.',
  'plan.dependencies.summary': 'Dependency risks: {count} (conflicts {conflicts} / unverified {uncertain})',
  'plan.dependencies.line': '{name} ({manager}): conflicts {conflicts} · unverified {uncertain}',
  'plan.verify.body': 'After running the commands you approve, return to the panel and choose “Run diagnosis again” to confirm what changed.',
  'plan.disclaimer': 'Read-only plan: this plugin executes no upgrades and does not verify how a command behaves on your machine.',
  'plan.trust.fast': 'A fast check is incomplete and is not a basis for upgrades; run a full check first.',
  'plan.trust.stale': 'This result is stale; run diagnosis again before using the plan.',
  'plan.trust.degraded': '{count} degraded record(s): ecosystems that were not checked online are excluded from the conclusions.',
  'plan.trust.degradedRun': 'The latest check was degraded; this is the earlier result.',
  'plan.md.readOnly': 'Read-only plan: this plugin executes no upgrades; the commands below are for manual review and use in your terminal.',
  'plan.md.heading.blocked': '## Resolve blockers first ({count})',
  'plan.md.heading.safe': '## Tools safe to update ({count})',
  'plan.md.heading.review': '## Needs manual review ({count})',
  'plan.md.heading.unknown': '## Target version unverified ({count})',
  'plan.md.item': '- **{name}** · {manager}: {current} → {latest}',
  'plan.md.reason': 'Assessment: {label} — {why}',
  'plan.md.command': 'Command (manual review only): `{command}`',
  'plan.md.checkedAt': 'Checked: {value} ({age})',
  'plan.md.elapsed': 'Elapsed: {value}',
  'plan.md.summary': 'Blocked {blocked} · Safe to update {safe} · Manual review {review} · Target unverified {unknown}',
  'plan.md.degradedManager': 'Degraded: {manager} / {reason}',
};

/** Interpolate `{name}` placeholders from `params`; unknown names stay as-is. */
function interpolate(template, params) {
  if (!params || typeof params !== 'object') return template;
  return template.replace(/\{(\w+)\}/g, (match, name) => (
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match
  ));
}

/**
 * Build a translate function over one dictionary, falling back to {@link ZH}.
 *
 * @param dict - flat dictionary (anything; non-objects fall back to `ZH`).
 * @returns `(key, params?) => string`, never empty for a known key.
 */
export function createTranslate(dict) {
  const table = dict && typeof dict === 'object' && !Array.isArray(dict) ? dict : null;
  return (key, params) => {
    const id = typeof key === 'string' ? key : String(key ?? '');
    const own = table && Object.prototype.hasOwnProperty.call(table, id) && typeof table[id] === 'string' && table[id]
      ? table[id]
      : null;
    const fallback = Object.prototype.hasOwnProperty.call(ZH, id) ? ZH[id] : null;
    const template = own ?? fallback ?? id;
    return interpolate(template, params);
  };
}

/** Cache of translate functions per dictionary object, so identity is stable. */
const translateCache = new WeakMap();

/** The translate function over the built-in Chinese dictionary. */
export const zhTranslate = createTranslate(ZH);

/** The translate function over the built-in English dictionary (tests, tooling). */
export const enTranslate = createTranslate(EN);

/**
 * Normalize an injected dictionary or translate function.
 *
 * Pure modules accept either: a flat dictionary object (the built-in `ZH` by
 * default) or a translate function such as the platform's `locale.bind(ns)`.
 *
 * @param dict - dictionary object, translate function, or anything else.
 * @returns a stable translate function.
 */
export function toTranslate(dict) {
  if (typeof dict === 'function') return dict;
  if (!dict || typeof dict !== 'object') return zhTranslate;
  let translate = translateCache.get(dict);
  if (!translate) {
    translate = createTranslate(dict);
    translateCache.set(dict, translate);
  }
  return translate;
}

/* ------------------------------------------------------------- runtime -- */

let activeTranslate = zhTranslate;
let activeFace = null;
let faceUnsubscribe = null;
let revision = 0;
const listeners = new Set();

/** Notify every subscriber; one broken subscriber must not strand the rest. */
function notify() {
  revision += 1;
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch {
      /* ignore */
    }
  }
}

/** Release the previous face subscription, if any. */
function detachFace() {
  if (typeof faceUnsubscribe === 'function') {
    try {
      faceUnsubscribe();
    } catch {
      /* a disposed face must not break the runtime */
    }
  }
  faceUnsubscribe = null;
}

/**
 * Point the runtime at a locale source, or back at the built-in dictionary.
 *
 * @param runtime - `{translate, face}` (`translate` = `locale.bind(ns)`,
 *   `face` = the locale service itself with `getSnapshot`/`subscribe`), or null
 *   to restore the built-in Chinese fallback.
 * @returns the translate function now in effect.
 */
export function setLocaleRuntime(runtime) {
  detachFace();
  const source = runtime && typeof runtime === 'object' ? runtime : null;
  activeTranslate = source && typeof source.translate === 'function' ? source.translate : zhTranslate;
  activeFace = source && source.face && typeof source.face.subscribe === 'function' ? source.face : null;
  if (activeFace) {
    try {
      faceUnsubscribe = activeFace.subscribe(notify);
    } catch {
      faceUnsubscribe = null;
    }
  }
  notify();
  return activeTranslate;
}

/** Restore the built-in Chinese fallback (the plugin disposer calls this). */
export function resetLocaleRuntime() {
  return setLocaleRuntime(null);
}

/** The translate function the components must render with right now. */
export function getTranslate() {
  return activeTranslate;
}

/** Monotonic counter that changes whenever the active translate source changes. */
export function getLocaleRevision() {
  return revision;
}

/**
 * Subscribe to runtime changes (a dictionary registration or a locale switch).
 *
 * @param listener - called after every change.
 * @returns the unsubscribe function.
 */
export function subscribeLocale(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether a real locale service currently backs the runtime. */
export function hasLocaleService() {
  return activeFace !== null;
}
