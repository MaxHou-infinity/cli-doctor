window.__ModuleLoader__.load({ id: "dsh-cli-doctor", factory: (require) => {
	var module = { exports: {} };
	var exports = module.exports;
	var __defProp = Object.defineProperty;
	var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
	var __getOwnPropNames = Object.getOwnPropertyNames;
	var __hasOwnProp = Object.prototype.hasOwnProperty;
	var __export = (target, all) => {
	  for (var name in all)
	    __defProp(target, name, { get: all[name], enumerable: true });
	};
	var __copyProps = (to, from, except, desc) => {
	  if (from && typeof from === "object" || typeof from === "function") {
	    for (let key of __getOwnPropNames(from))
	      if (!__hasOwnProp.call(to, key) && key !== except)
	        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
	  }
	  return to;
	};
	var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

	// src/client/index.jsx
	var index_exports = {};
	__export(index_exports, {
	  AUTO_DISMISS_MS: () => AUTO_DISMISS_MS,
	  BADGE_MAX: () => BADGE_MAX,
	  CONFIG_ENTRY_ID: () => CONFIG_ENTRY_ID,
	  CONFIG_FIELDS: () => CONFIG_FIELDS,
	  CONFIG_KEY: () => CONFIG_KEY,
	  CONFIG_SEAT: () => CONFIG_SEAT,
	  CliDoctorConfigPage: () => CliDoctorConfigPage,
	  CliDoctorIcon: () => CliDoctorIcon,
	  CliDoctorOverlay: () => CliDoctorOverlay,
	  CliDoctorPanel: () => CliDoctorPanel,
	  EN: () => EN,
	  LOCALE_IDS: () => LOCALE_IDS,
	  LOCALE_NAMESPACE: () => LOCALE_NAMESPACE,
	  OVERLAY_ID: () => OVERLAY_ID,
	  OVERLAY_LABEL: () => OVERLAY_LABEL,
	  OVERLAY_ORDER: () => OVERLAY_ORDER,
	  OVERLAY_SEAT: () => OVERLAY_SEAT,
	  OVERLAY_TEXT: () => OVERLAY_TEXT,
	  PANEL_ID: () => PANEL_ID,
	  PANEL_LABEL: () => PANEL_LABEL,
	  PANEL_ORDER: () => PANEL_ORDER,
	  ZH: () => ZH,
	  actionableCount: () => actionableCount,
	  activeBadgeSubscriptions: () => activeBadgeSubscriptions,
	  apply: () => apply,
	  badgeFromSnapshot: () => badgeFromSnapshot,
	  badgeFromState: () => badgeFromState,
	  buildConfigOps: () => buildConfigOps,
	  completionNotice: () => completionNotice,
	  createTranslate: () => createTranslate,
	  dismissNotice: () => dismissNotice,
	  fieldValue: () => fieldValue,
	  formatBadgeCount: () => formatBadgeCount,
	  getConfigForm: () => getConfigForm,
	  getLocaleRevision: () => getLocaleRevision,
	  getNotice: () => getNotice,
	  getTranslate: () => getTranslate,
	  hasLocaleService: () => hasLocaleService,
	  inject: () => inject,
	  parseFieldInput: () => parseFieldInput,
	  readConfigState: () => readConfigState,
	  resetLocaleRuntime: () => resetLocaleRuntime,
	  resetNotice: () => resetNotice,
	  resolveConfigForm: () => resolveConfigForm,
	  saveConfigOps: () => saveConfigOps,
	  setConfigForm: () => setConfigForm,
	  setLocaleRuntime: () => setLocaleRuntime,
	  setNoticeClock: () => setNoticeClock,
	  showNotice: () => showNotice,
	  store: () => store,
	  subscribeConfigForm: () => subscribeConfigForm,
	  subscribeLocale: () => subscribeLocale,
	  subscribeNotice: () => subscribeNotice,
	  toTranslate: () => toTranslate,
	  watchCompletions: () => watchCompletions
	});
	module.exports = __toCommonJS(index_exports);

	// src/client/icon.jsx
	var import_react3 = require("react");

	// src/client/locale.js
	var LOCALE_NAMESPACE = "cliDoctor";
	var LOCALE_IDS = ["zh", "en"];
	var ZH = {
	  // ---- ecosystems, layers, summary counters ----
	  "manager.homebrew": "Homebrew",
	  "manager.npm_global": "npm 全局",
	  "manager.python_pip": "Python / pip",
	  "manager.rust_bun_uv": "Rust / Bun / uv",
	  "manager.self_updating": "独立更新工具",
	  "kind.tool": "工具",
	  "kind.dep": "依赖",
	  "summary.toolCount": "已发现工具",
	  "summary.updateCount": "有可用更新",
	  "summary.recommendedCount": "建议更新",
	  "summary.reviewCount": "需核验或暂缓",
	  "summary.unknownCount": "目标待核验",
	  "depRisk.conflictCount": "依赖冲突",
	  "depRisk.uncertainCount": "依赖待核验",
	  // ---- status tags ----
	  "status.anomaly": "版本线异常",
	  "status.update": "有可用更新",
	  "status.steady": "未检出更新",
	  "status.unknown": "目标待核验",
	  "status.depCandidate": "候选更新 · 待核验",
	  // ---- recommendation labels ----
	  "rec.blocked": "暂不建议",
	  "rec.unknown": "无法判断",
	  "rec.impactPending": "影响待核验",
	  "rec.manualReview": "需人工核验",
	  "rec.depReview": "依赖更新需人工核验",
	  "rec.noUpdate": "无需更新",
	  "rec.compat": "需兼容验证",
	  "rec.recommended": "建议更新",
	  // ---- recommendation rationales ----
	  "rec.why.anomaly": "候选版本低于已装版本，先核对发布频道和版本线。",
	  "rec.why.unknown": "尚无可靠目标版本，无法判断升级影响。",
	  "rec.why.depImpactPending": "依赖关系没有完成检查，不能仅凭候选版本就建议升级。",
	  "rec.why.toolImpactPending": "依赖关系没有完成检查，不能仅凭新版本就建议升级。",
	  "rec.why.conflicts": "目标版本不满足 {count} 个已安装项目的声明约束。",
	  "rec.why.uncertain": "存在无法确认的可选依赖、版本约束或安装方式。",
	  "rec.why.depReview": "依赖条目没有过期标记，无法确认是否确需升级；升级前请对照上层工具的版本约束。",
	  "rec.why.noUpdate": "本次未检出新版本。",
	  "rec.why.sharedDep": "共享依赖被其他已安装项目使用，应结合上层工具一起升级。",
	  "rec.why.majorJumpDependents": "跨大版本且有已安装项目直接或间接依赖它；版本约束通过仍不能证明 API 兼容。",
	  "rec.why.majorJump": "未发现已装项目的声明依赖冲突；大版本自身的命令、配置和项目用法仍需核验。",
	  "rec.why.dependents": "有其他已安装工具依赖它；当前尚未模拟目标版的安装与运行。",
	  "rec.why.recommendedDependents": "{scope}内的已装项目未发现目标版本约束冲突。请留意工具自身的配置和运行方式。",
	  "rec.why.recommended": "{scope}内未发现其他已装项目声明依赖此工具。",
	  "rec.why.recommendedMajor": "这是大版本更新，执行前仍应核对自身配置变化。",
	  "rec.scope.python": "当前 Python 环境",
	  "rec.scope.checked": "已检查的安装范围",
	  // ---- dependency impact rows ----
	  "impact.unknownDep": "未知依赖",
	  "impact.conflictSuffix": " · 与目标版本冲突",
	  "impact.indirectSuffix": " · 间接依赖",
	  "impact.uncertainSuffix": " · {reason}",
	  "impact.uncertainFallback": "待核验",
	  // ---- degraded visibility (CONTRACT.md §v2.9) ----
	  "degraded.reason.latest-unchecked": "未联网核对最新版本",
	  "degraded.reason.dependency-unchecked": "依赖关系未检查",
	  "degraded.reason.empty-coverage": "未发现工具或依赖",
	  "degraded.reason.skipped": "跳过检查",
	  "degraded.reason.unknown": "未完成核对",
	  "degraded.manager.unknown": "未知生态",
	  // ---- formatting ----
	  "format.localeTag": "zh-CN",
	  "format.timeUnknown": "时间未知",
	  "format.durationUnknown": "耗时未知",
	  "format.ms": "{value} 毫秒",
	  "format.seconds": "{value} 秒",
	  "format.minutes": "{minutes} 分 {seconds} 秒",
	  "format.justNow": "刚刚",
	  "format.minutesAgo": "{count} 分钟前",
	  "format.hoursAgo": "{count} 小时前",
	  "format.daysAgo": "{count} 天前",
	  "format.scopeUnknown": "未标注",
	  "format.valueUnknown": "未核验",
	  "mode.full": "全量档",
	  "mode.fast": "快速档",
	  "mode.caveat.fast": "快速档：npm 全局 / Python / Rust / Bun / uv 未比对最新版本，本结果不能作为升级结论。",
	  // ---- panel chrome ----
	  "panel.title": "CLI Doctor",
	  "panel.version": "插件版本 {version}",
	  "panel.versionUnknown": "未知",
	  "panel.state.idle": "空闲",
	  "panel.state.running": "诊断中",
	  "panel.state.done": "诊断完成",
	  "panel.state.error": "诊断失败",
	  "panel.stateLine": "当前状态：{state}",
	  "panel.freshness.last": "上次诊断 {age}",
	  "panel.freshness.expiredSuffix": " · 数据已过期",
	  "panel.freshness.loading": "正在读取上次诊断…",
	  "panel.freshness.none": "尚未诊断",
	  "panel.run.auto": "数据已过期或尚未诊断，正在自动做一次只读诊断（可取消）。",
	  "panel.run.attached": "已连接本机正在进行的诊断，等待结果。",
	  "panel.run.manual": "正在检查，联网查询可能需要几分钟…",
	  "panel.run.retry": "正在重新检查，联网查询可能需要几分钟…",
	  "panel.run.fast": "正在做快速检查（不联网比对版本）…",
	  "panel.waitLine": "{reason} 已等待 {waited}",
	  "panel.cancellingSuffix": " · 正在取消…",
	  "panel.primary": "一键诊断当前状态",
	  "panel.cancel": "取消",
	  "panel.cancelling": "取消中…",
	  "panel.retry": "重试",
	  "panel.retryConnect": "重试连接",
	  "panel.errorPrefix": "检查未完成：{message}",
	  "panel.notice.cancelled": "已取消",
	  "panel.notice.cancelledFull": "已取消。上次结果（如有）仍显示在下方。",
	  "panel.notice.cancelFailed": "取消失败：{detail}",
	  "panel.bootError": "未能连接诊断服务（Host 半体可能未加载或版本过旧）。",
	  "panel.readingSnapshot": "正在读取上次诊断结果…",
	  "panel.preparing": "正在准备诊断面板…",
	  "panel.autoHint.done": "本次打开已自动检查过一次，结果缓存在本机；点击「一键诊断当前状态」可再检查一次。",
	  "panel.autoHint.first": "首次打开会自动做一次只读诊断，结果缓存在本机；随时可以取消。",
	  "panel.autoHint.off": "首次打开不会自动检查。点击「一键诊断当前状态」运行一次只读诊断；结果缓存在本机。",
	  "panel.footer": "只读检查：本插件只读取本机工具与依赖的版本信息，未执行任何升级；结果缓存在本机，过期后重新诊断。",
	  "panel.expired": "数据已过期（上次诊断 {age}），建议重新诊断。",
	  "panel.degradedRun": "最近一次检查已降级，当前显示的是上一次完整结果",
	  "panel.degradedRun.at": "（降级检查：{age}）",
	  "panel.meta.generated": "生成时间：{value}",
	  "panel.meta.scope": "范围：{value}",
	  "panel.meta.elapsed": "耗时：{value}",
	  "panel.meta.mode": "检查档位：{value}",
	  "panel.meta.checkedAt": "检查时间：{value}（{age}）",
	  "panel.skipped": "未检查：{items}",
	  "panel.skippedSeparator": "；",
	  // ---- summary bar + filters ----
	  "panel.summary.aria": "汇总计数，点击卡片可筛选工具列表",
	  "panel.risk.note": "依赖层风险（不计入上方工具计数）",
	  "panel.risk.degraded": "不含未核对生态",
	  "panel.risk.degradedAlone": "依赖冲突 / 待核验统计不含未核对生态。",
	  "panel.filter.active": "正在按「{label}」筛选工具：只显示匹配的工具卡，依赖层已隐藏（依赖计数仍见上方汇总）。",
	  "panel.filter.clear": "清除筛选",
	  "panel.filter.emptySummary": "没有符合「{label}」筛选的工具。",
	  "panel.filter.emptySearch": "没有匹配「{query}」的工具。",
	  "panel.filter.emptyGeneric": "没有符合当前筛选条件的工具。",
	  "panel.filter.noTools": "没有发现可展示的 CLI 工具。请查看终端环境与 PATH。",
	  // ---- degraded banner ----
	  "panel.degraded.title": "降级提示：本次检查有 {count} 项核对未完成",
	  "panel.degraded.note": "该生态未联网核对，不计入冲突/待核验结论。",
	  "panel.degraded.entry": "{manager}：{reason}（{detail}）",
	  "panel.degraded.entryNoDetail": "{manager}：{reason}",
	  "panel.degraded.blockTag": "降级 · {count} 项未核对",
	  // ---- ecosystem blocks + cards ----
	  "panel.block.matchCount": "匹配 {matched} / 共 {total} 个工具",
	  "panel.block.counts": "{tools} 个工具",
	  "panel.block.countsWithDeps": "{tools} 个工具 / {deps} 个依赖",
	  "panel.block.updates": "有可用更新 {count}",
	  "panel.block.toolLayer": "工具类",
	  "panel.block.noTools": "本生态未发现工具。",
	  "panel.block.depLayer": "依赖包类 · 查看 {count} 个依赖",
	  "panel.card.unknownTool": "未知工具",
	  "panel.card.current": "当前版本",
	  "panel.card.latest": "目标版本",
	  "panel.card.advice": "升级建议 · {label}",
	  "panel.card.repoCandidate": "仓库 latest 候选：{value}",
	  "panel.card.versionLineNote": "版本线提示：{value}",
	  "panel.card.manualCommand": "手动命令",
	  "panel.impact.unchecked": "依赖检查：未完成或该生态暂不支持。",
	  "panel.impact.summary": "直接依赖 {dependents} 个 · 间接依赖 {indirect} 个",
	  "panel.impact.summaryUncertain": " · 待核验 {uncertain} 项",
	  "panel.impact.checked": "已检查：{scope}。未扫描其他项目目录或虚拟环境。",
	  "panel.impact.scopeUnknown": "范围未标注",
	  "panel.impact.none": "未发现已装项目声明依赖此工具。",
	  "panel.row.copyCommand": "复制命令",
	  "panel.row.copyCommandAria": "复制命令：{name}",
	  "panel.row.expand": "展开",
	  "panel.row.collapse": "收起",
	  // ---- toolbar (CONTRACT.md §v2.15) ----
	  "panel.toolbar.aria": "搜索、筛选、排序与检查入口",
	  "panel.toolbar.searchPlaceholder": "搜索名称 / 版本 / 命令 / 备注 / 影响范围（/ 聚焦，Esc 清空）",
	  "panel.toolbar.searchAria": "搜索工具与依赖",
	  "panel.toolbar.onlyActionable": "只看可行动",
	  "panel.toolbar.depLayer": "依赖层",
	  "panel.toolbar.sort": "排序",
	  "panel.toolbar.sortAria": "排序方式",
	  "panel.toolbar.sortSeverity": "按严重度",
	  "panel.toolbar.sortName": "按名称",
	  "panel.toolbar.density": "密度",
	  "panel.toolbar.densityCompact": "紧凑",
	  "panel.toolbar.densityStandard": "标准",
	  "panel.toolbar.copyAll": "复制全部建议命令",
	  "panel.toolbar.fast": "快速检查（不联网比对版本）",
	  "panel.toolbar.fastTitle": "不联网比对版本，只核对已装清单；快速档结果不能作为升级结论",
	  "panel.toolbar.ecosystem": "生态",
	  "panel.toolbar.status": "状态",
	  // ---- history diff ----
	  "panel.diff.title": "与上次相比",
	  "panel.diff.previous": "（上次：{age}）",
	  "panel.diff.newUpdates": "新增可更新 {count}",
	  "panel.diff.resolvedUpdates": "已解决 {count}",
	  "panel.diff.newConflicts": "新增依赖冲突 {count}",
	  "panel.diff.resolvedConflicts": "依赖冲突减少 {count}",
	  "panel.diff.unchanged": "与上次相比没有变化。",
	  // ---- copy actions (CONTRACT.md §v2.8) ----
	  "copy.markdown": "复制报告",
	  "copy.markdownAria": "复制 Markdown 诊断报告（可直接粘贴给 AI）",
	  "copy.json": "复制原始 JSON",
	  "copy.jsonAria": "复制原始 JSON 诊断报告",
	  "copy.ok": "已复制",
	  "copy.unavailable": "当前环境不支持剪贴板写入，请在下方文本框手动复制。",
	  "copy.failed": "剪贴板写入失败，请在下方文本框手动复制。",
	  "copy.failedDetail": "（{detail}）",
	  "copy.noRecommended": "没有可复制的建议更新命令（只复制「建议更新」项）。",
	  "copy.kind.markdown": "Markdown 报告",
	  "copy.kind.json": "原始 JSON",
	  "copy.kind.commands": "建议更新命令",
	  "copy.kind.command": "升级命令",
	  "copy.kind.plan": "行动方案",
	  "copy.kind.text": "文本",
	  "copy.fallbackHint": "下方是{kind}全文，可全选手动复制（只读，不会修改报告）。",
	  "copy.fallbackAria": "手动复制诊断报告",
	  "copy.close": "关闭",
	  // ---- shell badge + completion notice ----
	  "badge.title": "{count} 项有可用更新",
	  "badge.titleDegraded": "{count} 项有可用更新（本次检查有未核对项）",
	  "overlay.label": "CLI Doctor 通知",
	  "overlay.summary": "诊断完成",
	  "overlay.count": "{count} 项有可用更新",
	  "overlay.open": "查看看板",
	  "overlay.dismiss": "忽略",
	  // ---- request failures ----
	  "error.noFetch": "当前环境不支持 fetch，无法连接诊断服务。",
	  "error.network": "无法连接诊断服务：{detail}",
	  "error.malformed": "诊断服务返回的数据无法识别（report 缺失或不是对象）。",
	  "error.malformedCancel": "取消请求返回的数据无法识别。",
	  "error.host.forbidden": "请求被拒绝：面板未获得本机授权，请从本机 DSH 界面重试。",
	  "error.host.method": "诊断服务不接受该请求方法。",
	  "error.host.not-found": "未找到诊断服务：Host 半体可能没有加载。",
	  "error.host.busy": "已有一次诊断正在进行中，请稍候再试。",
	  "error.host.cancelled": "诊断已取消。",
	  "error.host.timeout": "诊断超时（超过 Host 允许的最长时间仍未结束），请稍后重试。",
	  "error.host.output-too-large": "诊断输出超过安全上限，已被中止。",
	  "error.host.invalid-json": "诊断返回的内容不是合法 JSON，无法解析。",
	  "error.host.spawn-error": "无法启动诊断子进程（check.js 可能缺失或不可执行）。",
	  "error.exit": "诊断进程以退出码 {code} 结束。",
	  "error.signal": "诊断进程被信号 {signal} 终止。",
	  "error.hostCode": "诊断失败：{code}",
	  "error.http.internal": "诊断服务内部错误，请查看 DSH 日志后重试。",
	  "error.http.status": "诊断请求失败（HTTP {status}）。",
	  "error.http.generic": "诊断请求失败。",
	  // ---- exported report (CONTRACT.md §v2.8) ----
	  "report.title": "# CLI Doctor 诊断报告",
	  "report.readOnlyBanner": "> 本插件只做只读检查，不执行、也不代为执行任何升级动作；插件不提供自动执行入口，命令仅供人工核对。",
	  "report.section.basics": "## 基本信息",
	  "report.section.summary": "## 汇总计数",
	  "report.section.actionable": "## 可行动工具明细",
	  "report.section.dependencies": "## 依赖冲突与待核验",
	  "report.section.steady": "## 已是最新工具",
	  "report.section.skipped": "## 未检查项与降级说明",
	  "report.section.semantics": "## 状态与建议语义",
	  "report.section.readOnly": "## 只读说明",
	  "report.section.source": "## 数据来源",
	  "report.field.pluginVersion": "插件版本：{value}",
	  "report.field.generatedAt": "生成时间：{value}",
	  "report.field.checkedAt": "检查时间：{value}",
	  "report.field.checkedAtWithAge": "检查时间：{value}（{age}）",
	  "report.field.mode": "检查模式：{value}",
	  "report.field.elapsed": "耗时：{value}",
	  "report.field.scope": "检查范围：{value}",
	  "report.field.dataState": "数据状态：{value}",
	  "report.field.modeCaveat": "模式提示：{value}",
	  "report.field.degraded": "降级项：{count}（{managers}）",
	  "report.dataState.stale": "已过期（上次检查距今可能已不准确，建议重新诊断）",
	  "report.dataState.fresh": "有效（来自最近一次成功检查）",
	  "report.value.unknown": "未标注",
	  "report.value.timeUnknown": "时间未知",
	  "report.value.unverified": "未核验",
	  "report.value.targetUnknown": "目标待核验",
	  "report.value.unknownTool": "未知工具",
	  "report.value.unknownDep": "未知依赖",
	  "report.summary.header": "| 指标 | 数量 |",
	  "report.summary.divider": "| --- | ---: |",
	  "report.summary.depCount": "依赖包",
	  "report.summary.note": "> 前五项只统计工具层，与面板顶部计数一致；依赖数字单独统计。",
	  "report.detail.current": "当前版本：{value}",
	  "report.detail.latest": "目标版本：{value}",
	  "report.detail.status": "状态：{value}",
	  "report.detail.recommendation": "建议：{value}",
	  "report.detail.recommendationWhy": "建议：{value} — {why}",
	  "report.detail.command": "升级命令（本插件不执行，仅供人工核对）：`{command}`",
	  "report.detail.versionLine": "版本线提示：{value}",
	  "report.detail.impact": "依赖影响：{value}",
	  "report.detail.note": "备注：{value}",
	  "report.impact.unchecked": "依赖检查：未完成或该生态暂不支持。",
	  "report.impact.summary": "直接依赖 {dependents} 个 · 间接依赖 {indirect} 个 · 待核验 {uncertain} 项；范围：{scope}。",
	  "report.actionable.none": "本次未发现需要处理的可行动工具。",
	  "report.dep.conflicts": "### 依赖冲突（{count} 条）",
	  "report.dep.uncertain": "### 依赖待核验（{count} 条）",
	  "report.dep.conflictLine": "{name}（{versions}）：{target}",
	  "report.dep.conflictTarget": "{name} · {requirement}",
	  "report.dep.uncertainTarget": "{name} · {requirement} · {reason}",
	  "report.dep.uncertainTargetPlain": "{name} · {reason}",
	  "report.listSeparator": "、",
	  "report.dep.noConflicts": "未发现依赖冲突。",
	  "report.dep.noUncertain": "未发现待核验依赖。",
	  "report.dep.reasonFallback": "待核验",
	  "report.steady.line": "{title}（{count}）：{names}",
	  "report.steady.none": "未发现已是最新的工具。",
	  "report.skipped.line": "未检查：{value}",
	  "report.degraded.heading": "### 降级项（{count}）",
	  "report.degraded.line": "{manager}：{reason} — {detail}",
	  "report.degraded.lineNoDetail": "{manager}：{reason}",
	  "report.degraded.note": "> 该生态未联网核对，不计入依赖冲突/待核验结论。",
	  "report.degraded.none": "本次未报告跳过项或降级项。",
	  "report.semantics.update": "有可用更新：存在可比较的候选新版本（或需进一步核验），不代表可以直接升级。",
	  "report.semantics.recommended": "建议更新：依赖影响检查完成且未发现声明冲突，命令仍需人工在终端决定是否执行。",
	  "report.semantics.review": "需核验或暂缓：存在未确认的可选依赖、版本约束冲突、大版本跨越或未完成的依赖检查。",
	  "report.semantics.unknown": "目标待核验：缺少可靠的目标版本，无法判断是否需要升级。",
	  "report.semantics.anomaly": "版本线异常：候选版本低于已装版本，应先核对发布频道和版本线。",
	  "report.semantics.depCandidate": "候选更新 · 待核验：依赖条目没有过期标记，只能作为候选更新看待。",
	  "report.readOnly.policy": "插件只读取本机 CLI 工具与依赖的版本信息，不执行、不代为执行任何升级动作，也不提供自动执行入口。",
	  "report.readOnly.commands": "升级命令只用于人工核对；是否执行、何时执行由用户自行决定。",
	  "report.source.data": "数据来源：本机 CLI Doctor 只读检查（`check.js --json --no-update`），未扫描其他项目目录或虚拟环境。",
	  "report.source.times": "检查时间：{checkedAt}；报告生成时间：{generatedAt}。",
	  "report.commands.comment": "# {title} · {name}（升级建议 · 建议更新；本插件不执行，仅供人工核对）",
	  // ---- Plugins page configuration (CONTRACT.md §v2.18) ----
	  "config.title": "CLI Doctor 配置",
	  "config.summary": "只读体检的缓存、过期自动复查与检查超时设置。",
	  "config.loading": "正在读取配置…",
	  "config.noSchema": "此插件当前没有可写的配置表单：Host 半体没有提供 Config schema（可选的 schemastery 依赖可能未安装），因此这里只显示说明。",
	  "config.unavailable": "未能从 Host 读到本插件的配置（命名空间不可用），因此这里只显示说明。",
	  "config.notWritable": "当前 profile 不接受配置写入，因此这里只显示说明。",
	  "config.noForm": "此运行环境没有提供配置表单服务，因此这里只显示说明。",
	  "config.readOnlyHint": "配置项：autoCheck、staleAfterHours、keepHistory、checkTimeoutMs、pypiIndex、pipTimeoutMs；可在 cordis.patch.yml 的 cli-doctor 行里修改。",
	  "config.save": "保存",
	  "config.saving": "保存中…",
	  "config.saved": "已保存",
	  "config.saveFailed": "保存失败，请重试。",
	  "config.discard": "还原修改",
	  "config.invalid": "有字段的值无效，请修正后再保存。",
	  "config.field.autoCheck": "过期后自动复查",
	  "config.field.autoCheck.desc": "结果超过 staleAfterHours 后，打开面板时自动做一次只读诊断。",
	  "config.field.staleAfterHours": "过期时长（小时）",
	  "config.field.staleAfterHours.desc": "缓存结果的有效期；超过后视为过期。",
	  "config.field.keepHistory": "保留历史条数",
	  "config.field.keepHistory.desc": "本机保留的最近几次检查摘要数量。",
	  "config.field.checkTimeoutMs": "单次检查超时（毫秒）",
	  "config.field.checkTimeoutMs.desc": "超过该时长后 Host 会中止本次诊断。",
	  "config.field.pypiIndex": "pip 索引地址",
	  "config.field.pypiIndex.desc": "留空使用默认源；填写后为 check.js 追加 --pypi-index。",
	  "config.field.pipTimeoutMs": "pip 比对超时（毫秒）",
	  "config.field.pipTimeoutMs.desc": "透传给 check.js 的 CLICHR_PIP_TIMEOUT_MS。",
	  // ---- action plan (CONTRACT.md §v3.1) ----
	  "plan.title": "CLI Doctor 行动方案",
	  "plan.brief.title": "下一步",
	  "plan.brief.headline.blocked": "先处理 {count} 个阻塞项",
	  "plan.brief.detail.blocked": "先核对「暂不建议」的原因，再考虑其它更新。",
	  "plan.brief.headline.safe": "可开始更新 {count} 个已核验工具",
	  "plan.brief.detail.safe": "从行动方案查看依据与命令；命令仅供人工核对。",
	  "plan.brief.headline.review": "有 {count} 项需要人工核验",
	  "plan.brief.detail.review": "先看原因，再决定是否更新。",
	  "plan.brief.headline.unknown": "有 {count} 项目标版本待核验",
	  "plan.brief.detail.unknown": "这次结果不能判断是否应升级。",
	  "plan.brief.headline.done": "未发现需要处理的升级项",
	  "plan.brief.detail.done": "保留这份结果，过期后再复查即可。",
	  "plan.brief.blocked": "阻塞项",
	  "plan.brief.safe": "可安全更新",
	  "plan.brief.review": "人工核验",
	  "plan.brief.unknown": "目标待核验",
	  "plan.open": "查看行动方案",
	  "plan.close": "收起行动方案",
	  "plan.copy": "复制行动方案",
	  "plan.section.withCount": "{title} · {count}",
	  "plan.section.blocked": "先处理阻塞项",
	  "plan.section.safe": "可安全更新的工具",
	  "plan.section.review": "需人工核验",
	  "plan.section.unknown": "目标版本待核验",
	  "plan.section.dependencies": "依赖风险",
	  "plan.section.verify": "执行后复验",
	  "plan.hint.blocked": "这些项暂不建议直接更新；先核对原因。",
	  "plan.hint.safe": "仅在完整检查且数据有效时按需人工执行；本插件不执行任何命令。",
	  "plan.hint.review": "先确认兼容性、依赖影响或缺失信息，再决定是否升级。",
	  "plan.hint.unknown": "没有可靠的最新版本，不构成升级建议。",
	  "plan.empty.blocked": "本次没有阻塞项。",
	  "plan.empty.safe": "本次没有已核验可直接更新的工具。",
	  "plan.empty.review": "本次没有需要人工核验的工具。",
	  "plan.empty.unknown": "本次没有目标待核验的工具。",
	  "plan.emptyAll": "本次未发现需要处理的升级项。",
	  "plan.noCommand": "报告未提供升级命令，请到对应工具的官方渠道确认。",
	  "plan.dependencies.none": "未发现依赖冲突或待核验项。",
	  "plan.dependencies.summary": "依赖风险 {count} 项（冲突 {conflicts} / 待核验 {uncertain}）",
	  "plan.dependencies.line": "{name}（{manager}）：冲突 {conflicts} · 待核验 {uncertain}",
	  "plan.verify.body": "执行你确认过的命令后，回到面板点击「重新诊断」，确认更新是否完成、是否出现新变化。",
	  "plan.disclaimer": "只读方案：本插件不会执行任何升级，也不验证命令在你机器上的实际结果。",
	  "plan.trust.fast": "快速档结果不完整，不能作为升级依据；请先运行完整检查。",
	  "plan.trust.stale": "结果已过期，请重新诊断后再使用这份方案。",
	  "plan.trust.degraded": "有 {count} 项降级记录；未联网核对的生态不计入结论。",
	  "plan.trust.degradedRun": "最近一次检查已降级，当前显示的是之前的结果。",
	  "plan.md.readOnly": "只读方案：本插件不会执行任何升级；下面的命令仅供你在终端人工核对与执行。",
	  "plan.md.heading.blocked": "## 先处理阻塞项（{count}）",
	  "plan.md.heading.safe": "## 可安全更新的工具（{count}）",
	  "plan.md.heading.review": "## 需人工核验（{count}）",
	  "plan.md.heading.unknown": "## 目标版本待核验（{count}）",
	  "plan.md.item": "- **{name}** · {manager}：{current} → {latest}",
	  "plan.md.reason": "判断：{label} — {why}",
	  "plan.md.command": "命令（仅人工核对）：`{command}`",
	  "plan.md.checkedAt": "检查时间：{value}（{age}）",
	  "plan.md.elapsed": "耗时：{value}",
	  "plan.md.summary": "阻塞 {blocked} · 可安全更新 {safe} · 人工核验 {review} · 目标待核验 {unknown}",
	  "plan.md.degradedManager": "降级：{manager} / {reason}"
	};
	var EN = {
	  "manager.homebrew": "Homebrew",
	  "manager.npm_global": "npm global",
	  "manager.python_pip": "Python / pip",
	  "manager.rust_bun_uv": "Rust / Bun / uv",
	  "manager.self_updating": "Self-updating tools",
	  "kind.tool": "Tool",
	  "kind.dep": "Dependency",
	  "summary.toolCount": "Tools found",
	  "summary.updateCount": "Updates available",
	  "summary.recommendedCount": "Recommended",
	  "summary.reviewCount": "Needs review or hold",
	  "summary.unknownCount": "Target unverified",
	  "depRisk.conflictCount": "Dependency conflicts",
	  "depRisk.uncertainCount": "Dependencies to verify",
	  "status.anomaly": "Version-line anomaly",
	  "status.update": "Update available",
	  "status.steady": "No update found",
	  "status.unknown": "Target unverified",
	  "status.depCandidate": "Candidate update · unverified",
	  "rec.blocked": "Hold",
	  "rec.unknown": "Cannot tell",
	  "rec.impactPending": "Impact unverified",
	  "rec.manualReview": "Manual review needed",
	  "rec.depReview": "Dependency update needs manual review",
	  "rec.noUpdate": "No update needed",
	  "rec.compat": "Compatibility check needed",
	  "rec.recommended": "Recommended",
	  "rec.why.anomaly": "The candidate version is below the installed one; check the release channel and version line first.",
	  "rec.why.unknown": "There is no reliable target version, so the upgrade impact cannot be judged.",
	  "rec.why.depImpactPending": "The dependency check did not finish, so a candidate version alone cannot justify an upgrade.",
	  "rec.why.toolImpactPending": "The dependency check did not finish, so a new version alone cannot justify an upgrade.",
	  "rec.why.conflicts": "The target version violates the declared constraints of {count} installed projects.",
	  "rec.why.uncertain": "There are optional dependencies, version constraints or install methods that could not be confirmed.",
	  "rec.why.depReview": "A dependency entry carries no outdated flag, so it cannot be confirmed as needed; compare it with the parent tool constraints before upgrading.",
	  "rec.why.noUpdate": "No new version was found this time.",
	  "rec.why.sharedDep": "This shared dependency is used by other installed projects; upgrade it together with the parent tool.",
	  "rec.why.majorJumpDependents": "It is a major jump and installed projects depend on it directly or indirectly; passing version constraints does not prove API compatibility.",
	  "rec.why.majorJump": "No declared dependency conflicts were found; the major version’s own commands, configuration and project usage still need checking.",
	  "rec.why.dependents": "Other installed tools depend on it; installing and running the target version has not been simulated.",
	  "rec.why.recommendedDependents": "No target-version constraint conflicts among the installed projects in {scope}. Watch the tool’s own configuration and runtime behaviour.",
	  "rec.why.recommended": "No other installed project in {scope} declares a dependency on this tool.",
	  "rec.why.recommendedMajor": "This is a major version update; check its own configuration changes before acting.",
	  "rec.scope.python": "the current Python environment",
	  "rec.scope.checked": "the checked install scope",
	  "impact.unknownDep": "Unknown dependency",
	  "impact.conflictSuffix": " · conflicts with the target version",
	  "impact.indirectSuffix": " · indirect dependency",
	  "impact.uncertainSuffix": " · {reason}",
	  "impact.uncertainFallback": "to verify",
	  "degraded.reason.latest-unchecked": "Latest versions not checked online",
	  "degraded.reason.dependency-unchecked": "Dependencies not checked",
	  "degraded.reason.empty-coverage": "No tools or dependencies found",
	  "degraded.reason.skipped": "Check skipped",
	  "degraded.reason.unknown": "Verification incomplete",
	  "degraded.manager.unknown": "Unknown ecosystem",
	  "format.localeTag": "en-US",
	  "format.timeUnknown": "Time unknown",
	  "format.durationUnknown": "Duration unknown",
	  "format.ms": "{value} ms",
	  "format.seconds": "{value} s",
	  "format.minutes": "{minutes} min {seconds} s",
	  "format.justNow": "just now",
	  "format.minutesAgo": "{count} min ago",
	  "format.hoursAgo": "{count} h ago",
	  "format.daysAgo": "{count} d ago",
	  "format.scopeUnknown": "Not stated",
	  "format.valueUnknown": "Not verified",
	  "mode.full": "Full",
	  "mode.fast": "Fast",
	  "mode.caveat.fast": "Fast mode: npm global / Python / Rust / Bun / uv latest versions were not compared, so this result is not an upgrade conclusion.",
	  "panel.title": "CLI Doctor",
	  "panel.version": "Plugin version {version}",
	  "panel.versionUnknown": "unknown",
	  "panel.state.idle": "Idle",
	  "panel.state.running": "Diagnosing",
	  "panel.state.done": "Diagnosis complete",
	  "panel.state.error": "Diagnosis failed",
	  "panel.stateLine": "Current state: {state}",
	  "panel.freshness.last": "Last diagnosis {age}",
	  "panel.freshness.expiredSuffix": " · data expired",
	  "panel.freshness.loading": "Reading the last diagnosis…",
	  "panel.freshness.none": "Not diagnosed yet",
	  "panel.run.auto": "The data is expired or missing, so one read-only diagnosis is running automatically (cancellable).",
	  "panel.run.attached": "Attached to the diagnosis already running on this machine; waiting for the result.",
	  "panel.run.manual": "Checking; the online lookups can take a few minutes…",
	  "panel.run.retry": "Checking again; the online lookups can take a few minutes…",
	  "panel.run.fast": "Running a fast check (no online version comparison)…",
	  "panel.waitLine": "{reason} Waited {waited}",
	  "panel.cancellingSuffix": " · cancelling…",
	  "panel.primary": "Diagnose current state",
	  "panel.cancel": "Cancel",
	  "panel.cancelling": "Cancelling…",
	  "panel.retry": "Retry",
	  "panel.retryConnect": "Retry connection",
	  "panel.errorPrefix": "The check did not finish: {message}",
	  "panel.notice.cancelled": "Cancelled",
	  "panel.notice.cancelledFull": "Cancelled. The previous result (if any) is still shown below.",
	  "panel.notice.cancelFailed": "Could not cancel: {detail}",
	  "panel.bootError": "Could not reach the diagnosis service (the Host half may be missing or too old).",
	  "panel.readingSnapshot": "Reading the last diagnosis result…",
	  "panel.preparing": "Preparing the diagnosis panel…",
	  "panel.autoHint.done": "One automatic check already ran in this session and the result is cached locally; press “Diagnose current state” to check again.",
	  "panel.autoHint.first": "The first open runs one read-only diagnosis automatically and caches it locally; you can cancel it any time.",
	  "panel.autoHint.off": "No automatic check on first open. Press “Diagnose current state” to run one read-only diagnosis; the result is cached locally.",
	  "panel.footer": "Read-only check: this plugin only reads the versions of local tools and dependencies and never runs an upgrade; results are cached locally and re-checked once expired.",
	  "panel.expired": "The data is expired (last diagnosis {age}); run a new diagnosis.",
	  "panel.degradedRun": "The latest check was degraded, so what you see is the previous complete result",
	  "panel.degradedRun.at": " (degraded check: {age})",
	  "panel.meta.generated": "Generated: {value}",
	  "panel.meta.scope": "Scope: {value}",
	  "panel.meta.elapsed": "Duration: {value}",
	  "panel.meta.mode": "Mode: {value}",
	  "panel.meta.checkedAt": "Checked: {value} ({age})",
	  "panel.skipped": "Not checked: {items}",
	  "panel.skippedSeparator": "; ",
	  "panel.summary.aria": "Summary counters; press a card to filter the tool list",
	  "panel.risk.note": "Dependency-layer risk (not counted in the tool counters above)",
	  "panel.risk.degraded": "excluding unchecked ecosystems",
	  "panel.risk.degradedAlone": "Dependency conflict / to-verify counts exclude unchecked ecosystems.",
	  "panel.filter.active": "Filtering tools by “{label}”: only matching tool cards are shown and the dependency layer is hidden (dependency counters stay in the summary above).",
	  "panel.filter.clear": "Clear filter",
	  "panel.filter.emptySummary": "No tool matches the “{label}” filter.",
	  "panel.filter.emptySearch": "No tool matches “{query}”.",
	  "panel.filter.emptyGeneric": "No tool matches the current filters.",
	  "panel.filter.noTools": "No CLI tool to show. Check the terminal environment and PATH.",
	  "panel.degraded.title": "Degraded: {count} checks in this run did not complete",
	  "panel.degraded.note": "That ecosystem was not verified online, so it is excluded from the conflict / to-verify conclusions.",
	  "panel.degraded.entry": "{manager}: {reason} ({detail})",
	  "panel.degraded.entryNoDetail": "{manager}: {reason}",
	  "panel.degraded.blockTag": "Degraded · {count} unchecked",
	  "panel.block.matchCount": "Matching {matched} / {total} tools",
	  "panel.block.counts": "{tools} tools",
	  "panel.block.countsWithDeps": "{tools} tools / {deps} dependencies",
	  "panel.block.updates": "Updates available {count}",
	  "panel.block.toolLayer": "Tools",
	  "panel.block.noTools": "No tool found in this ecosystem.",
	  "panel.block.depLayer": "Dependencies · view {count}",
	  "panel.card.unknownTool": "Unknown tool",
	  "panel.card.current": "Current version",
	  "panel.card.latest": "Target version",
	  "panel.card.advice": "Upgrade advice · {label}",
	  "panel.card.repoCandidate": "Repository latest candidate: {value}",
	  "panel.card.versionLineNote": "Version-line note: {value}",
	  "panel.card.manualCommand": "Manual command",
	  "panel.impact.unchecked": "Dependency check: not finished, or not supported for this ecosystem.",
	  "panel.impact.summary": "{dependents} direct · {indirect} indirect dependencies",
	  "panel.impact.summaryUncertain": " · {uncertain} to verify",
	  "panel.impact.checked": "Checked: {scope}. No other project directory or virtual environment was scanned.",
	  "panel.impact.scopeUnknown": "scope not stated",
	  "panel.impact.none": "No installed project declares a dependency on this tool.",
	  "panel.row.copyCommand": "Copy command",
	  "panel.row.copyCommandAria": "Copy command: {name}",
	  "panel.row.expand": "Expand",
	  "panel.row.collapse": "Collapse",
	  "panel.toolbar.aria": "Search, filters, sorting and check entries",
	  "panel.toolbar.searchPlaceholder": "Search name / version / command / note / impact scope (/ to focus, Esc to clear)",
	  "panel.toolbar.searchAria": "Search tools and dependencies",
	  "panel.toolbar.onlyActionable": "Actionable only",
	  "panel.toolbar.depLayer": "Dependency layer",
	  "panel.toolbar.sort": "Sort",
	  "panel.toolbar.sortAria": "Sort order",
	  "panel.toolbar.sortSeverity": "By severity",
	  "panel.toolbar.sortName": "By name",
	  "panel.toolbar.density": "Density",
	  "panel.toolbar.densityCompact": "Compact",
	  "panel.toolbar.densityStandard": "Standard",
	  "panel.toolbar.copyAll": "Copy all recommended commands",
	  "panel.toolbar.fast": "Fast check (no online version comparison)",
	  "panel.toolbar.fastTitle": "Compares only the installed inventory without going online; a fast result is not an upgrade conclusion",
	  "panel.toolbar.ecosystem": "Ecosystem",
	  "panel.toolbar.status": "Status",
	  "panel.diff.title": "Compared with last time",
	  "panel.diff.previous": " (previous: {age})",
	  "panel.diff.newUpdates": "New updates {count}",
	  "panel.diff.resolvedUpdates": "Resolved {count}",
	  "panel.diff.newConflicts": "New dependency conflicts {count}",
	  "panel.diff.resolvedConflicts": "Fewer dependency conflicts {count}",
	  "panel.diff.unchanged": "No change since the last check.",
	  "copy.markdown": "Copy report",
	  "copy.markdownAria": "Copy the Markdown diagnosis report (ready to paste into an AI chat)",
	  "copy.json": "Copy raw JSON",
	  "copy.jsonAria": "Copy the raw JSON diagnosis report",
	  "copy.ok": "Copied",
	  "copy.unavailable": "This environment cannot write to the clipboard; copy manually from the text box below.",
	  "copy.failed": "Writing to the clipboard failed; copy manually from the text box below.",
	  "copy.failedDetail": " ({detail})",
	  "copy.noRecommended": "There is no recommended update command to copy (only “Recommended” entries are copied).",
	  "copy.kind.markdown": "Markdown report",
	  "copy.kind.json": "raw JSON",
	  "copy.kind.commands": "recommended update commands",
	  "copy.kind.command": "upgrade command",
	  "copy.kind.plan": "action plan",
	  "copy.kind.text": "text",
	  "copy.fallbackHint": "Below is the full {kind}; select it all and copy manually (read-only, the report is not modified).",
	  "copy.fallbackAria": "Copy the diagnosis report manually",
	  "copy.close": "Close",
	  "badge.title": "{count} updates available",
	  "badge.titleDegraded": "{count} updates available (this run has unchecked items)",
	  "overlay.label": "CLI Doctor notice",
	  "overlay.summary": "Diagnosis complete",
	  "overlay.count": "{count} updates available",
	  "overlay.open": "Open panel",
	  "overlay.dismiss": "Dismiss",
	  "error.noFetch": "This environment has no fetch, so the diagnosis service cannot be reached.",
	  "error.network": "Could not reach the diagnosis service: {detail}",
	  "error.malformed": "The diagnosis service returned data that cannot be recognized (report missing or not an object).",
	  "error.malformedCancel": "The cancel response could not be recognized.",
	  "error.host.forbidden": "The request was refused: the panel has no local authorization, retry from the local DSH window.",
	  "error.host.method": "The diagnosis service does not accept this request method.",
	  "error.host.not-found": "Diagnosis service not found: the Host half may not be loaded.",
	  "error.host.busy": "A diagnosis is already running; try again later.",
	  "error.host.cancelled": "The diagnosis was cancelled.",
	  "error.host.timeout": "The diagnosis timed out (it exceeded the longest time the Host allows); try again later.",
	  "error.host.output-too-large": "The diagnosis output exceeded the safety limit and was aborted.",
	  "error.host.invalid-json": "The diagnosis returned content that is not valid JSON and cannot be parsed.",
	  "error.host.spawn-error": "The diagnosis subprocess could not be started (check.js may be missing or not executable).",
	  "error.exit": "The diagnosis process ended with exit code {code}.",
	  "error.signal": "The diagnosis process was terminated by signal {signal}.",
	  "error.hostCode": "Diagnosis failed: {code}",
	  "error.http.internal": "The diagnosis service hit an internal error; check the DSH log and retry.",
	  "error.http.status": "The diagnosis request failed (HTTP {status}).",
	  "error.http.generic": "The diagnosis request failed.",
	  "report.title": "# CLI Doctor diagnosis report",
	  "report.readOnlyBanner": "> This plugin only performs read-only checks; it never runs an upgrade on your behalf and offers no automatic execution entry — commands are for human review only.",
	  "report.section.basics": "## Basics",
	  "report.section.summary": "## Summary counters",
	  "report.section.actionable": "## Actionable tool details",
	  "report.section.dependencies": "## Dependency conflicts and unverified dependencies",
	  "report.section.steady": "## Already up to date",
	  "report.section.skipped": "## Unchecked items and degradation",
	  "report.section.semantics": "## Status and recommendation semantics",
	  "report.section.readOnly": "## Read-only policy",
	  "report.section.source": "## Data source",
	  "report.field.pluginVersion": "Plugin version: {value}",
	  "report.field.generatedAt": "Generated: {value}",
	  "report.field.checkedAt": "Checked: {value}",
	  "report.field.checkedAtWithAge": "Checked: {value} ({age})",
	  "report.field.mode": "Mode: {value}",
	  "report.field.elapsed": "Duration: {value}",
	  "report.field.scope": "Scope: {value}",
	  "report.field.dataState": "Data state: {value}",
	  "report.field.modeCaveat": "Mode note: {value}",
	  "report.field.degraded": "Degraded: {count} ({managers})",
	  "report.dataState.stale": "Expired (the last check may no longer be accurate; run a new diagnosis)",
	  "report.dataState.fresh": "Valid (from the latest successful check)",
	  "report.value.unknown": "Not stated",
	  "report.value.timeUnknown": "Time unknown",
	  "report.value.unverified": "Not verified",
	  "report.value.targetUnknown": "Target unverified",
	  "report.value.unknownTool": "Unknown tool",
	  "report.value.unknownDep": "Unknown dependency",
	  "report.summary.header": "| Metric | Count |",
	  "report.summary.divider": "| --- | ---: |",
	  "report.summary.depCount": "Dependency packages",
	  "report.summary.note": "> The first five rows count the tool layer only, matching the counters at the top of the panel; dependency numbers are counted separately.",
	  "report.detail.current": "Current version: {value}",
	  "report.detail.latest": "Target version: {value}",
	  "report.detail.status": "Status: {value}",
	  "report.detail.recommendation": "Recommendation: {value}",
	  "report.detail.recommendationWhy": "Recommendation: {value} — {why}",
	  "report.detail.command": "Upgrade command (this plugin never runs it, for human review only): `{command}`",
	  "report.detail.versionLine": "Version-line note: {value}",
	  "report.detail.impact": "Dependency impact: {value}",
	  "report.detail.note": "Note: {value}",
	  "report.impact.unchecked": "Dependency check: not finished, or not supported for this ecosystem.",
	  "report.impact.summary": "{dependents} direct · {indirect} indirect dependencies · {uncertain} to verify; scope: {scope}.",
	  "report.actionable.none": "No actionable tool was found in this run.",
	  "report.dep.conflicts": "### Dependency conflicts ({count})",
	  "report.dep.uncertain": "### Dependencies to verify ({count})",
	  "report.dep.conflictLine": "{name} ({versions}): {target}",
	  "report.dep.conflictTarget": "{name} · {requirement}",
	  "report.dep.uncertainTarget": "{name} · {requirement} · {reason}",
	  "report.dep.uncertainTargetPlain": "{name} · {reason}",
	  "report.listSeparator": ", ",
	  "report.dep.noConflicts": "No dependency conflict was found.",
	  "report.dep.noUncertain": "No dependency to verify was found.",
	  "report.dep.reasonFallback": "to verify",
	  "report.steady.line": "{title} ({count}): {names}",
	  "report.steady.none": "No tool is already up to date.",
	  "report.skipped.line": "Not checked: {value}",
	  "report.degraded.heading": "### Degraded ({count})",
	  "report.degraded.line": "{manager}: {reason} — {detail}",
	  "report.degraded.lineNoDetail": "{manager}: {reason}",
	  "report.degraded.note": "> That ecosystem was not verified online, so it is excluded from the dependency conflict / to-verify conclusions.",
	  "report.degraded.none": "This run reported no skipped or degraded item.",
	  "report.semantics.update": "Update available: a comparable candidate version exists (or needs further verification); it does not mean it can be upgraded directly.",
	  "report.semantics.recommended": "Recommended: the dependency impact check finished with no declared conflict; whether to run the command is still a human decision in the terminal.",
	  "report.semantics.review": "Needs review or hold: there are unconfirmed optional dependencies, version constraint conflicts, a major jump or an unfinished dependency check.",
	  "report.semantics.unknown": "Target unverified: no reliable target version, so it cannot be judged whether an upgrade is needed.",
	  "report.semantics.anomaly": "Version-line anomaly: the candidate version is below the installed one; check the release channel and version line first.",
	  "report.semantics.depCandidate": "Candidate update · unverified: a dependency entry carries no outdated flag, so it can only be treated as a candidate update.",
	  "report.readOnly.policy": "The plugin only reads the versions of local CLI tools and dependencies; it never runs an upgrade on your behalf and offers no automatic execution entry.",
	  "report.readOnly.commands": "Upgrade commands are for human review only; whether and when to run them is the user’s decision.",
	  "report.source.data": "Data source: the local CLI Doctor read-only check (`check.js --json --no-update`); no other project directory or virtual environment was scanned.",
	  "report.source.times": "Checked: {checkedAt}; report generated: {generatedAt}.",
	  "report.commands.comment": "# {title} · {name} (upgrade advice · Recommended; this plugin never runs it, for human review only)",
	  "config.title": "CLI Doctor settings",
	  "config.summary": "Cache, expired auto-recheck and check timeout settings for the read-only audit.",
	  "config.loading": "Reading the configuration…",
	  "config.noSchema": "This plugin has no writable configuration form right now: the Host half provides no Config schema (the optional schemastery dependency may be missing), so only this note is shown.",
	  "config.unavailable": "The plugin configuration could not be read from the Host (namespace unavailable), so only this note is shown.",
	  "config.notWritable": "This profile does not accept configuration writes, so only this note is shown.",
	  "config.noForm": "This runtime provides no configuration form service, so only this note is shown.",
	  "config.readOnlyHint": "Configuration keys: autoCheck, staleAfterHours, keepHistory, checkTimeoutMs, pypiIndex, pipTimeoutMs — edit them on the cli-doctor row of cordis.patch.yml.",
	  "config.save": "Save",
	  "config.saving": "Saving…",
	  "config.saved": "Saved",
	  "config.saveFailed": "Saving failed; try again.",
	  "config.discard": "Discard changes",
	  "config.invalid": "One field holds an invalid value; fix it before saving.",
	  "config.field.autoCheck": "Recheck when expired",
	  "config.field.autoCheck.desc": "Run one read-only diagnosis when the panel opens and the result is older than staleAfterHours.",
	  "config.field.staleAfterHours": "Expiry (hours)",
	  "config.field.staleAfterHours.desc": "How long a cached result stays valid before it counts as expired.",
	  "config.field.keepHistory": "History entries kept",
	  "config.field.keepHistory.desc": "How many recent check summaries stay on this machine.",
	  "config.field.checkTimeoutMs": "Check timeout (ms)",
	  "config.field.checkTimeoutMs.desc": "The Host aborts a diagnosis that runs longer than this.",
	  "config.field.pypiIndex": "pip index URL",
	  "config.field.pypiIndex.desc": "Leave empty for the default index; a value is passed to check.js as --pypi-index.",
	  "config.field.pipTimeoutMs": "pip comparison timeout (ms)",
	  "config.field.pipTimeoutMs.desc": "Forwarded to check.js as CLICHR_PIP_TIMEOUT_MS.",
	  "plan.title": "CLI Doctor action plan",
	  "plan.brief.title": "Next step",
	  "plan.brief.headline.blocked": "Resolve {count} blocker(s) first",
	  "plan.brief.detail.blocked": "Review why these are on hold before considering other updates.",
	  "plan.brief.headline.safe": "You can start updating {count} verified tool(s)",
	  "plan.brief.detail.safe": "Open the action plan for the reasons and commands; commands are for manual review only.",
	  "plan.brief.headline.review": "{count} item(s) need manual review",
	  "plan.brief.detail.review": "Read the reasons before deciding whether to update.",
	  "plan.brief.headline.unknown": "{count} target version(s) still need verification",
	  "plan.brief.detail.unknown": "This result cannot tell whether an update is appropriate.",
	  "plan.brief.headline.done": "No updates need action",
	  "plan.brief.detail.done": "Keep this result and check again when it gets stale.",
	  "plan.brief.blocked": "Blockers",
	  "plan.brief.safe": "Safe to update",
	  "plan.brief.review": "Manual review",
	  "plan.brief.unknown": "Target unverified",
	  "plan.open": "Open action plan",
	  "plan.close": "Hide action plan",
	  "plan.copy": "Copy action plan",
	  "plan.section.withCount": "{title} · {count}",
	  "plan.section.blocked": "Resolve blockers first",
	  "plan.section.safe": "Tools safe to update",
	  "plan.section.review": "Needs manual review",
	  "plan.section.unknown": "Target version unverified",
	  "plan.section.dependencies": "Dependency risks",
	  "plan.section.verify": "Verify after acting",
	  "plan.hint.blocked": "These are on hold; review the reason before updating.",
	  "plan.hint.safe": "Run only what you have verified on a complete, fresh check; this plugin executes nothing.",
	  "plan.hint.review": "Confirm compatibility, dependency impact or missing information before deciding.",
	  "plan.hint.unknown": "There is no reliable latest version, so this is not an update recommendation.",
	  "plan.empty.blocked": "No blockers in this check.",
	  "plan.empty.safe": "No verified tool updates in this check.",
	  "plan.empty.review": "No tools need manual review in this check.",
	  "plan.empty.unknown": "No tools have an unverified target in this check.",
	  "plan.emptyAll": "This check found no updates that need action.",
	  "plan.noCommand": "The report provides no upgrade command; check the tool’s official channel.",
	  "plan.dependencies.none": "No dependency conflicts or unverified dependencies found.",
	  "plan.dependencies.summary": "Dependency risks: {count} (conflicts {conflicts} / unverified {uncertain})",
	  "plan.dependencies.line": "{name} ({manager}): conflicts {conflicts} · unverified {uncertain}",
	  "plan.verify.body": "After running the commands you approve, return to the panel and choose “Run diagnosis again” to confirm what changed.",
	  "plan.disclaimer": "Read-only plan: this plugin executes no upgrades and does not verify how a command behaves on your machine.",
	  "plan.trust.fast": "A fast check is incomplete and is not a basis for upgrades; run a full check first.",
	  "plan.trust.stale": "This result is stale; run diagnosis again before using the plan.",
	  "plan.trust.degraded": "{count} degraded record(s): ecosystems that were not checked online are excluded from the conclusions.",
	  "plan.trust.degradedRun": "The latest check was degraded; this is the earlier result.",
	  "plan.md.readOnly": "Read-only plan: this plugin executes no upgrades; the commands below are for manual review and use in your terminal.",
	  "plan.md.heading.blocked": "## Resolve blockers first ({count})",
	  "plan.md.heading.safe": "## Tools safe to update ({count})",
	  "plan.md.heading.review": "## Needs manual review ({count})",
	  "plan.md.heading.unknown": "## Target version unverified ({count})",
	  "plan.md.item": "- **{name}** · {manager}: {current} → {latest}",
	  "plan.md.reason": "Assessment: {label} — {why}",
	  "plan.md.command": "Command (manual review only): `{command}`",
	  "plan.md.checkedAt": "Checked: {value} ({age})",
	  "plan.md.elapsed": "Elapsed: {value}",
	  "plan.md.summary": "Blocked {blocked} · Safe to update {safe} · Manual review {review} · Target unverified {unknown}",
	  "plan.md.degradedManager": "Degraded: {manager} / {reason}"
	};
	function interpolate(template, params) {
	  if (!params || typeof params !== "object") return template;
	  return template.replace(/\{(\w+)\}/g, (match, name) => Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match);
	}
	function createTranslate(dict) {
	  const table = dict && typeof dict === "object" && !Array.isArray(dict) ? dict : null;
	  return (key, params) => {
	    const id = typeof key === "string" ? key : String(key ?? "");
	    const own = table && Object.prototype.hasOwnProperty.call(table, id) && typeof table[id] === "string" && table[id] ? table[id] : null;
	    const fallback = Object.prototype.hasOwnProperty.call(ZH, id) ? ZH[id] : null;
	    const template = own ?? fallback ?? id;
	    return interpolate(template, params);
	  };
	}
	var translateCache = /* @__PURE__ */ new WeakMap();
	var zhTranslate = createTranslate(ZH);
	var enTranslate = createTranslate(EN);
	function toTranslate(dict) {
	  if (typeof dict === "function") return dict;
	  if (!dict || typeof dict !== "object") return zhTranslate;
	  let translate = translateCache.get(dict);
	  if (!translate) {
	    translate = createTranslate(dict);
	    translateCache.set(dict, translate);
	  }
	  return translate;
	}
	var activeTranslate = zhTranslate;
	var activeFace = null;
	var faceUnsubscribe = null;
	var revision = 0;
	var listeners = /* @__PURE__ */ new Set();
	function notify() {
	  revision += 1;
	  for (const listener of [...listeners]) {
	    try {
	      listener();
	    } catch {
	    }
	  }
	}
	function detachFace() {
	  if (typeof faceUnsubscribe === "function") {
	    try {
	      faceUnsubscribe();
	    } catch {
	    }
	  }
	  faceUnsubscribe = null;
	}
	function setLocaleRuntime(runtime) {
	  detachFace();
	  const source = runtime && typeof runtime === "object" ? runtime : null;
	  activeTranslate = source && typeof source.translate === "function" ? source.translate : zhTranslate;
	  activeFace = source && source.face && typeof source.face.subscribe === "function" ? source.face : null;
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
	function resetLocaleRuntime() {
	  return setLocaleRuntime(null);
	}
	function getTranslate() {
	  return activeTranslate;
	}
	function getLocaleRevision() {
	  return revision;
	}
	function subscribeLocale(listener) {
	  if (typeof listener !== "function") return () => {
	  };
	  listeners.add(listener);
	  return () => listeners.delete(listener);
	}
	function hasLocaleService() {
	  return activeFace !== null;
	}

	// src/client/api.js
	var CHECK_ENDPOINT = "/api/cli-doctor/check";
	var HEALTH_ENDPOINT = "/api/cli-doctor/health";
	var SNAPSHOT_ENDPOINT = "/api/cli-doctor/snapshot";
	var STATUS_ENDPOINT = "/api/cli-doctor/status";
	var HISTORY_ENDPOINT = "/api/cli-doctor/history";
	var CANCEL_ENDPOINT = "/api/cli-doctor/check/cancel";
	var CliDoctorRequestError = class extends Error {
	  /**
	   * @param message - user-facing reason.
	   * @param options - `code` (machine branch), `status` (HTTP status if any),
	   *   `hostCode` (the Host's own `error` short code, verbatim), `variant`
	   *   (`check` | `cancel`, for the two malformed-payload sentences) and `detail`
	   *   (the underlying transport text, for the network sentence).
	   */
	  constructor(message, options = {}) {
	    super(message);
	    this.name = "CliDoctorRequestError";
	    this.code = options.code || "error";
	    this.status = typeof options.status === "number" ? options.status : null;
	    this.hostCode = typeof options.hostCode === "string" && options.hostCode ? options.hostCode : null;
	    this.variant = typeof options.variant === "string" && options.variant ? options.variant : null;
	    this.detail = typeof options.detail === "string" && options.detail ? options.detail : null;
	  }
	};
	function resolveFetch(override) {
	  if (typeof override === "function") return override;
	  const impl = globalThis.fetch;
	  if (typeof impl !== "function") {
	    throw new CliDoctorRequestError(ZH["error.noFetch"], { code: "no-fetch" });
	  }
	  return impl;
	}
	async function readJson(response) {
	  if (!response || typeof response.json !== "function") return null;
	  try {
	    const payload = await response.json();
	    return payload && typeof payload === "object" ? payload : null;
	  } catch {
	    return null;
	  }
	}
	function errorText(error) {
	  if (error && typeof error.message === "string" && error.message) return error.message;
	  return String(error);
	}
	var HOST_ERROR_TEXT = {
	  forbidden: ZH["error.host.forbidden"],
	  method: ZH["error.host.method"],
	  "not-found": ZH["error.host.not-found"],
	  busy: ZH["error.host.busy"],
	  cancelled: ZH["error.host.cancelled"],
	  timeout: ZH["error.host.timeout"],
	  "output-too-large": ZH["error.host.output-too-large"],
	  "invalid-json": ZH["error.host.invalid-json"],
	  "spawn-error": ZH["error.host.spawn-error"]
	};
	function failureMessage(status, reason, dict) {
	  const t = toTranslate(dict);
	  const code = typeof reason === "string" ? reason.trim() : "";
	  if (code && Object.prototype.hasOwnProperty.call(HOST_ERROR_TEXT, code)) return t(`error.host.${code}`);
	  if (/^exit-\d+$/.test(code)) return t("error.exit", { code: code.slice("exit-".length) });
	  if (/^signal-[A-Za-z0-9]+$/.test(code)) return t("error.signal", { signal: code.slice("signal-".length) });
	  if (code) return t("error.hostCode", { code });
	  if (status === 409) return t("error.host.busy");
	  if (status === 403) return t("error.host.forbidden");
	  if (status === 404) return t("error.host.not-found");
	  if (status === 405) return t("error.host.method");
	  if (status >= 500) return t("error.http.internal");
	  if (status > 0) return t("error.http.status", { status });
	  return t("error.http.generic");
	}
	function errorMessage(error, dict) {
	  const t = toTranslate(dict);
	  const record = error && typeof error === "object" ? error : null;
	  if (!record) return String(error ?? "");
	  const code = typeof record.code === "string" ? record.code : null;
	  const status = typeof record.status === "number" && Number.isFinite(record.status) ? record.status : 0;
	  const hostCode = typeof record.hostCode === "string" && record.hostCode ? record.hostCode : null;
	  if (code === "host" || code === "http" || hostCode) return failureMessage(status, hostCode, t);
	  if (code === "network") return t("error.network", { detail: record.detail || record.message || "" });
	  if (code === "no-fetch") return t("error.noFetch");
	  if (code === "malformed") return record.variant === "cancel" ? t("error.malformedCancel") : t("error.malformed");
	  if (typeof record.message === "string" && record.message) return record.message;
	  return String(record);
	}
	function failureCode(status, reason) {
	  const code = typeof reason === "string" ? reason.trim() : "";
	  if (code === "cancelled") return "cancelled";
	  if (status === 409 || code === "busy") return "busy";
	  return code ? "host" : "http";
	}
	function envelopeError(payload, status) {
	  const reason = payload ? payload.error : null;
	  return new CliDoctorRequestError(failureMessage(status, reason), {
	    code: failureCode(status, reason),
	    status,
	    hostCode: typeof reason === "string" ? reason : null
	  });
	}
	function finiteNumber(value) {
	  return typeof value === "number" && Number.isFinite(value) ? value : null;
	}
	async function checkStatus(options = {}) {
	  const send = resolveFetch(options.fetch);
	  const params = [];
	  if (options.mode === "fast" || options.mode === "full") params.push(`mode=${options.mode}`);
	  if (options.force === 0 || options.force === false) params.push("force=0");
	  else if (options.force === 1 || options.force === true) params.push("force=1");
	  const url = params.length ? `${CHECK_ENDPOINT}?${params.join("&")}` : CHECK_ENDPOINT;
	  let response;
	  try {
	    response = await send(url, {
	      method: "POST",
	      headers: { Accept: "application/json" },
	      signal: options.signal
	    });
	  } catch (error) {
	    if (error && error.name === "AbortError") throw error;
	    throw new CliDoctorRequestError(ZH["error.network"].replace("{detail}", errorText(error)), {
	      code: "network",
	      detail: errorText(error)
	    });
	  }
	  const payload = await readJson(response);
	  const status = response && typeof response.status === "number" ? response.status : 0;
	  if (response && response.ok === false) throw envelopeError(payload, status);
	  if (payload && payload.ok === false) throw envelopeError(payload, status);
	  const report = payload ? payload.report : null;
	  if (!report || typeof report !== "object" || Array.isArray(report)) {
	    throw new CliDoctorRequestError(ZH["error.malformed"], { code: "malformed", status, variant: "check" });
	  }
	  return {
	    report,
	    checkedAt: payload && typeof payload.checkedAt === "string" ? payload.checkedAt : null,
	    mode: payload && typeof payload.mode === "string" && payload.mode ? payload.mode : null,
	    elapsedMs: payload ? finiteNumber(payload.elapsedMs) : null,
	    cache: payload && typeof payload.cache === "string" && payload.cache ? payload.cache : null,
	    shared: Boolean(payload && payload.shared === true),
	    degraded: payload && Array.isArray(payload.degraded) ? payload.degraded : [],
	    degradedCount: payload ? finiteNumber(payload.degradedCount) : null
	  };
	}
	async function fetchSnapshot(options = {}) {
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
	      method: "GET",
	      headers: { Accept: "application/json" },
	      signal: options.signal
	    });
	    if (response && response.ok === false) return null;
	    const payload = await readJson(response);
	    if (!payload || payload.ok === false) return null;
	    const snapshot = payload.snapshot && typeof payload.snapshot === "object" && !Array.isArray(payload.snapshot) ? payload.snapshot : null;
	    const cache = payload.cache && typeof payload.cache === "object" ? payload.cache : null;
	    const degradedRun = payload.degradedRun && typeof payload.degradedRun === "object" && !Array.isArray(payload.degradedRun) ? payload.degradedRun : null;
	    return {
	      snapshot,
	      busy: payload.busy === true,
	      cache: cache ? {
	        ttlMs: finiteNumber(cache.ttlMs),
	        autoCheck: cache.autoCheck !== false
	      } : null,
	      degradedRun
	    };
	  } catch {
	    return null;
	  }
	}
	async function fetchStatus(options = {}) {
	  let send;
	  try {
	    send = resolveFetch(options.fetch);
	  } catch {
	    return null;
	  }
	  try {
	    const response = await send(STATUS_ENDPOINT, {
	      method: "GET",
	      headers: { Accept: "application/json" },
	      signal: options.signal
	    });
	    if (response && response.ok === false) return null;
	    const payload = await readJson(response);
	    if (!payload || payload.ok === false) return null;
	    const running = payload.running && typeof payload.running === "object" && !Array.isArray(payload.running) ? payload.running : null;
	    const lastCheck = payload.lastCheck && typeof payload.lastCheck === "object" ? payload.lastCheck : null;
	    const cache = payload.cache && typeof payload.cache === "object" ? payload.cache : null;
	    return {
	      busy: payload.busy === true,
	      running,
	      lastCheck,
	      cache
	    };
	  } catch {
	    return null;
	  }
	}
	async function fetchHistory(options = {}) {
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
	      method: "GET",
	      headers: { Accept: "application/json" },
	      signal: options.signal
	    });
	    if (response && response.ok === false) return null;
	    const payload = await readJson(response);
	    if (!payload || payload.ok === false) return null;
	    const entries = Array.isArray(payload.entries) ? payload.entries.filter((entry) => entry && typeof entry === "object" && !Array.isArray(entry)) : [];
	    return { entries };
	  } catch {
	    return null;
	  }
	}
	async function cancelCheck(options = {}) {
	  const send = resolveFetch(options.fetch);
	  let response;
	  try {
	    response = await send(CANCEL_ENDPOINT, {
	      method: "POST",
	      headers: { Accept: "application/json" },
	      signal: options.signal
	    });
	  } catch (error) {
	    if (error && error.name === "AbortError") throw error;
	    throw new CliDoctorRequestError(ZH["error.network"].replace("{detail}", errorText(error)), {
	      code: "network",
	      detail: errorText(error)
	    });
	  }
	  const payload = await readJson(response);
	  const status = response && typeof response.status === "number" ? response.status : 0;
	  if (response && response.ok === false) throw envelopeError(payload, status);
	  if (payload && payload.ok === false) throw envelopeError(payload, status);
	  if (!payload) {
	    throw new CliDoctorRequestError(ZH["error.malformedCancel"], { code: "malformed", status, variant: "cancel" });
	  }
	  return { cancelled: payload.cancelled === true };
	}
	async function fetchHealth(options = {}) {
	  let send;
	  try {
	    send = resolveFetch(options.fetch);
	  } catch {
	    return null;
	  }
	  try {
	    const response = await send(HEALTH_ENDPOINT, {
	      method: "GET",
	      headers: { Accept: "application/json" },
	      signal: options.signal
	    });
	    const payload = await readJson(response);
	    if (!payload) return null;
	    return {
	      ok: payload.ok === true,
	      version: typeof payload.version === "string" && payload.version ? payload.version : null,
	      busy: payload.busy === true
	    };
	  } catch {
	    return null;
	  }
	}

	// src/client/store.js
	var import_react = require("react");

	// src/client/view.js
	var MANAGERS = [
	  { key: "homebrew", title: ZH["manager.homebrew"] },
	  { key: "npm_global", title: ZH["manager.npm_global"] },
	  { key: "python_pip", title: ZH["manager.python_pip"] },
	  { key: "rust_bun_uv", title: ZH["manager.rust_bun_uv"] },
	  { key: "self_updating", title: ZH["manager.self_updating"] }
	];
	var KIND_TOOL = ZH["kind.tool"];
	var KIND_DEP = ZH["kind.dep"];
	var DEP_CANDIDATE_LABEL = ZH["status.depCandidate"];
	var DEP_REVIEW_LABEL = ZH["rec.depReview"];
	var SUMMARY_FIELDS = [
	  ["toolCount", ZH["summary.toolCount"]],
	  ["updateCount", ZH["summary.updateCount"]],
	  ["recommendedCount", ZH["summary.recommendedCount"]],
	  ["reviewCount", ZH["summary.reviewCount"]],
	  ["unknownCount", ZH["summary.unknownCount"]]
	];
	var DEP_RISK_FIELDS = [
	  ["conflictCount", ZH["depRisk.conflictCount"]],
	  ["uncertainCount", ZH["depRisk.uncertainCount"]]
	];
	var MODE_LABELS = {
	  full: ZH["mode.full"],
	  fast: ZH["mode.fast"]
	};
	function managerTitle(key, dict) {
	  const t = toTranslate(dict);
	  return t(`manager.${key}`);
	}
	function kindLabel(kind, dict) {
	  const t = toTranslate(dict);
	  return kind === KIND_DEP ? t("kind.dep") : t("kind.tool");
	}
	function summaryLabel(field, dict) {
	  const t = toTranslate(dict);
	  const found = SUMMARY_FIELDS.find(([name]) => name === field);
	  return found ? t(`summary.${field}`) : String(field ?? "");
	}
	function depRiskLabel(field, dict) {
	  const t = toTranslate(dict);
	  const found = DEP_RISK_FIELDS.find(([name]) => name === field);
	  return found ? t(`depRisk.${field}`) : String(field ?? "");
	}
	function versionHead(value) {
	  if (typeof value !== "string" && typeof value !== "number") return null;
	  const match = String(value).match(/^\d+(?:\.\d+){1,3}/);
	  return match ? match[0] : null;
	}
	function asArray(value) {
	  return Array.isArray(value) ? value : [];
	}
	function asRecord(value) {
	  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
	}
	function isImpactChecked(item) {
	  const tool = asRecord(item);
	  return tool.impact != null && typeof tool.impact === "object" && tool.impact.checked === true;
	}
	function candidateBelowCurrent(item) {
	  const tool = asRecord(item);
	  const current = versionHead(tool.current);
	  const latest = versionHead(tool.latest);
	  if (!current || !latest) return false;
	  const left = current.split(".").map(Number);
	  const right = latest.split(".").map(Number);
	  for (let i = 0; i < Math.max(left.length, right.length); i++) {
	    if ((right[i] || 0) !== (left[i] || 0)) return (right[i] || 0) < (left[i] || 0);
	  }
	  return false;
	}
	function statusFor(item, kind, dict) {
	  const t = toTranslate(dict);
	  const tool = asRecord(item);
	  if (candidateBelowCurrent(tool)) return [t("status.anomaly"), "anomaly"];
	  if (kind === KIND_DEP) {
	    if (tool.outdated === true) return [t("status.update"), "update"];
	    if (tool.outdated === false) return tool.latest ? [t("status.steady"), "steady"] : [t("status.unknown"), "unknown"];
	    if (tool.latest) return [t("status.depCandidate"), "review"];
	    return [t("status.unknown"), "unknown"];
	  }
	  if (tool.outdated === true) return [t("status.update"), "update"];
	  if (tool.outdated == null || !tool.latest) return [t("status.unknown"), "unknown"];
	  return [t("status.steady"), "steady"];
	}
	function recommendationFor(item, kind, dict) {
	  const t = toTranslate(dict);
	  const tool = asRecord(item);
	  const impact = asRecord(tool.impact);
	  const checked = isImpactChecked(tool);
	  const dependents = asArray(impact.dependents).length;
	  const indirect = asArray(impact.indirect).length;
	  const conflicts = asArray(impact.conflicts).length;
	  const uncertain = asArray(impact.uncertain).length;
	  const scope = typeof impact.scope === "string" ? impact.scope : "";
	  const pythonScope = scope.startsWith("当前 Python");
	  if (candidateBelowCurrent(tool)) return [t("rec.blocked"), "blocked", t("rec.why.anomaly")];
	  if (kind === KIND_DEP && tool.outdated == null) {
	    if (!tool.latest) return [t("rec.unknown"), "unknown", t("rec.why.unknown")];
	    if (!checked) return [t("rec.impactPending"), "review", t("rec.why.depImpactPending")];
	    if (conflicts) return [t("rec.blocked"), "blocked", t("rec.why.conflicts", { count: conflicts })];
	    if (uncertain) return [t("rec.manualReview"), "review", t("rec.why.uncertain")];
	    return [t("rec.depReview"), "review", t("rec.why.depReview")];
	  }
	  if (tool.outdated == null || !tool.latest) return [t("rec.unknown"), "unknown", t("rec.why.unknown")];
	  if (tool.outdated === false) return [t("rec.noUpdate"), "steady", t("rec.why.noUpdate")];
	  if (!checked) return [t("rec.impactPending"), "review", t("rec.why.toolImpactPending")];
	  if (conflicts) return [t("rec.blocked"), "blocked", t("rec.why.conflicts", { count: conflicts })];
	  if (uncertain) return [t("rec.manualReview"), "review", t("rec.why.uncertain")];
	  if (impact.operational_review) return [t("rec.compat"), "review", String(impact.operational_review)];
	  if (kind === KIND_DEP && (dependents || indirect)) return [t("rec.manualReview"), "review", t("rec.why.sharedDep")];
	  if (tool.major_jump && (dependents || indirect)) return [t("rec.compat"), "review", t("rec.why.majorJumpDependents")];
	  if (tool.major_jump) return [t("rec.compat"), "review", t("rec.why.majorJump")];
	  if ((dependents || indirect) && !pythonScope) return [t("rec.compat"), "review", t("rec.why.dependents")];
	  const scopeLabel = pythonScope ? t("rec.scope.python") : t("rec.scope.checked");
	  return [t("rec.recommended"), "recommended", dependents || indirect ? t("rec.why.recommendedDependents", { scope: scopeLabel }) : `${t("rec.why.recommended", { scope: scopeLabel })}${tool.major_jump ? t("rec.why.recommendedMajor") : ""}`];
	}
	function impactView(item, dict) {
	  const t = toTranslate(dict);
	  const tool = asRecord(item);
	  const impact = asRecord(tool.impact);
	  const counts = {
	    dependents: asArray(impact.dependents).length,
	    indirect: asArray(impact.indirect).length,
	    uncertain: asArray(impact.uncertain).length
	  };
	  if (!isImpactChecked(tool)) {
	    return { checked: false, scope: null, counts, entries: [], hasEntries: false };
	  }
	  const conflictKeys = new Set(asArray(impact.conflicts).map((entry) => asRecord(entry)).map((entry) => `${entry.name}\0${entry.requirement}`));
	  const entries = [];
	  for (const raw of asArray(impact.dependents)) {
	    const entry = asRecord(raw);
	    const conflict = conflictKeys.has(`${entry.name}\0${entry.requirement}`);
	    entries.push({
	      tone: conflict ? "conflict" : "plain",
	      text: `${entry.name ?? t("impact.unknownDep")}${entry.version ? ` ${entry.version}` : ""}${entry.requirement ? ` · ${entry.requirement}` : ""}${conflict ? t("impact.conflictSuffix") : ""}`
	    });
	  }
	  for (const raw of asArray(impact.indirect)) {
	    const entry = asRecord(raw);
	    entries.push({ tone: "indirect", text: `${entry.name ?? t("impact.unknownDep")}${entry.version ? ` ${entry.version}` : ""}${t("impact.indirectSuffix")}` });
	  }
	  for (const raw of asArray(impact.uncertain)) {
	    const entry = asRecord(raw);
	    entries.push({
	      tone: "uncertain",
	      text: `${entry.name ?? t("impact.unknownDep")}${entry.requirement ? ` · ${entry.requirement}` : ""}${t("impact.uncertainSuffix", { reason: entry.reason || t("impact.uncertainFallback") })}`
	    });
	  }
	  return {
	    checked: true,
	    scope: typeof impact.scope === "string" && impact.scope ? impact.scope : null,
	    counts,
	    entries,
	    hasEntries: entries.length > 0
	  };
	}
	function toolMatchesSummaryFilter(item, field, dict) {
	  switch (field) {
	    case "updateCount":
	      return ["update", "review"].includes(statusFor(item, KIND_TOOL, dict)[1]);
	    case "unknownCount":
	      return ["unknown", "anomaly"].includes(statusFor(item, KIND_TOOL, dict)[1]);
	    case "recommendedCount":
	      return recommendationFor(item, KIND_TOOL, dict)[1] === "recommended";
	    case "reviewCount":
	      return ["review", "blocked"].includes(recommendationFor(item, KIND_TOOL, dict)[1]);
	    case "toolCount":
	    default:
	      return true;
	  }
	}
	function groupReport(report, dict) {
	  const t = toTranslate(dict);
	  const managers = asRecord(asRecord(report).managers);
	  const blocks = [];
	  for (const spec of MANAGERS) {
	    const manager = managers[spec.key];
	    if (!manager || typeof manager !== "object") continue;
	    const tools = asArray(manager.tools);
	    const deps = asArray(manager.deps);
	    if (!tools.length && !deps.length) continue;
	    let updateCount = 0;
	    for (const tool of tools) {
	      if (toolMatchesSummaryFilter(tool, "updateCount", t)) updateCount += 1;
	    }
	    blocks.push({ key: spec.key, title: managerTitle(spec.key, t), tools, deps, updateCount });
	  }
	  return blocks;
	}
	function summarize(report, dict) {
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
	      for (const field of ["updateCount", "unknownCount", "recommendedCount", "reviewCount"]) {
	        if (!toolMatchesSummaryFilter(tool, field, t)) continue;
	        if (field === "updateCount") updateCount += 1;
	        else if (field === "unknownCount") unknownCount += 1;
	        else if (field === "recommendedCount") recommendedCount += 1;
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
	function skippedChecks(report) {
	  return asArray(asRecord(report).skipped).filter((entry) => typeof entry === "string" && entry);
	}
	var DEGRADED_REASON_LABELS = {
	  "latest-unchecked": ZH["degraded.reason.latest-unchecked"],
	  "dependency-unchecked": ZH["degraded.reason.dependency-unchecked"],
	  "empty-coverage": ZH["degraded.reason.empty-coverage"],
	  skipped: ZH["degraded.reason.skipped"],
	  unknown: ZH["degraded.reason.unknown"]
	};
	var MANAGER_ALIASES = {
	  homebrew: ["homebrew", "brew"],
	  npm_global: ["npmglobal", "npm", "npm全局"],
	  python_pip: ["pythonpip", "python", "pip"],
	  rust_bun_uv: ["rustbunuv", "rust", "bun", "uv"],
	  self_updating: ["selfupdating", "selfupdate", "独立更新工具", "独立更新"]
	};
	function managerToken(value) {
	  if (typeof value !== "string" || !value) return "";
	  return value.toLowerCase().replace(/\s+/g, "").replace(/[^a-z0-9\u4e00-\u9fa5]/g, "");
	}
	function degradedText(value) {
	  if (typeof value === "string" && value) return value;
	  if (typeof value === "number" && Number.isFinite(value)) return String(value);
	  return null;
	}
	function degradedReasonLabel(reason, dict) {
	  const t = toTranslate(dict);
	  if (typeof reason !== "string" || !reason) return t("degraded.reason.unknown");
	  return Object.prototype.hasOwnProperty.call(DEGRADED_REASON_LABELS, reason) ? t(`degraded.reason.${reason}`) : reason;
	}
	function degradedManagerMatches(manager, blockKey) {
	  const token = managerToken(manager);
	  if (!token) return false;
	  const spec = MANAGERS.find((entrySpec) => entrySpec.key === blockKey);
	  if (!spec) return false;
	  const candidates = [
	    ...MANAGER_ALIASES[blockKey] || [],
	    managerToken(spec.title),
	    managerToken(blockKey)
	  ].filter(Boolean);
	  return candidates.some((candidate) => token === candidate || token.includes(candidate) || candidate.includes(token));
	}
	function degradedManagerLabel(manager, dict) {
	  const t = toTranslate(dict);
	  for (const spec of MANAGERS) {
	    if (degradedManagerMatches(manager, spec.key)) return managerTitle(spec.key, t);
	  }
	  if (manager === "unknown") return t("degraded.manager.unknown");
	  if (typeof manager === "string" && manager) return manager;
	  return t("degraded.manager.unknown");
	}
	function normalizeDegradedEntry(entry, dict) {
	  const t = toTranslate(dict);
	  if (entry == null) return null;
	  if (typeof entry === "string" && entry) {
	    return {
	      manager: "unknown",
	      reason: "skipped",
	      reasonLabel: t("degraded.reason.skipped"),
	      detail: entry
	    };
	  }
	  if (typeof entry !== "object" || Array.isArray(entry)) return null;
	  const manager = degradedText(entry.manager) || "unknown";
	  const reason = degradedText(entry.reason) || "unknown";
	  const detail = degradedText(entry.detail) || degradedText(entry.message) || degradedText(entry.detailText) || "";
	  return { manager, reason, reasonLabel: degradedReasonLabel(reason, t), detail };
	}
	function normalizeDegraded(value, dict) {
	  const t = toTranslate(dict);
	  const entries = [];
	  const seen = /* @__PURE__ */ new Set();
	  for (const raw of asArray(value)) {
	    const entry = normalizeDegradedEntry(raw, t);
	    if (!entry) continue;
	    const key = `${entry.manager}\0${entry.reason}\0${entry.detail}`;
	    if (seen.has(key)) continue;
	    seen.add(key);
	    entries.push(entry);
	  }
	  return entries;
	}
	function skippedManagerOf(text) {
	  if (typeof text !== "string" || !text) return "unknown";
	  const head = text.split(/[:：]/)[0].trim();
	  if (!head || head === text.trim()) return "unknown";
	  return head;
	}
	function degradedBannerEntries(report, extraDegraded, dict) {
	  const t = toTranslate(dict);
	  const merged = normalizeDegraded([...normalizeDegraded(extraDegraded, t), ...normalizeDegraded(asRecord(report).degraded, t)], t);
	  for (const text of skippedChecks(report)) {
	    const covered = merged.some((entry) => entry.reason === "skipped" && entry.detail && (entry.detail === text || entry.detail.includes(text) || text.includes(entry.detail)));
	    if (covered) continue;
	    merged.push({
	      manager: skippedManagerOf(text),
	      reason: "skipped",
	      reasonLabel: t("degraded.reason.skipped"),
	      detail: text
	    });
	  }
	  return normalizeDegraded(merged, t);
	}
	function degradedEntriesForBlock(entries, block) {
	  const key = block && typeof block === "object" ? block.key : null;
	  if (!key) return [];
	  return asArray(entries).filter((entry) => entry && degradedManagerMatches(entry.manager, key));
	}
	function normalizeDegradedRun(value, dict) {
	  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
	  const record = asRecord(value);
	  const degraded = normalizeDegraded(record.degraded, dict);
	  const checkedAt = typeof record.checkedAt === "string" && record.checkedAt ? record.checkedAt : null;
	  if (!degraded.length && !checkedAt) return null;
	  return {
	    checkedAt,
	    degraded,
	    mode: typeof record.mode === "string" && record.mode ? record.mode : null,
	    elapsedMs: typeof record.elapsedMs === "number" && Number.isFinite(record.elapsedMs) ? record.elapsedMs : null
	  };
	}
	function formatTimestamp(value, dict) {
	  const t = toTranslate(dict);
	  if (value == null || value === "") return t("format.timeUnknown");
	  const date = new Date(value);
	  if (Number.isNaN(date.getTime())) return t("format.timeUnknown");
	  try {
	    return date.toLocaleString(t("format.localeTag"));
	  } catch {
	    return date.toISOString();
	  }
	}
	function formatDuration(ms, dict) {
	  const t = toTranslate(dict);
	  if (ms == null || ms === "") return t("format.durationUnknown");
	  const value = Number(ms);
	  if (!Number.isFinite(value) || value < 0) return t("format.durationUnknown");
	  if (value < 1e3) return t("format.ms", { value: Math.round(value) });
	  const seconds = value / 1e3;
	  if (seconds < 60) return t("format.seconds", { value: seconds.toFixed(1) });
	  const minutes = Math.floor(seconds / 60);
	  const rest = Math.round(seconds - minutes * 60);
	  return t("format.minutes", { minutes, seconds: rest });
	}
	function relativeTime(value, now = Date.now(), dict) {
	  const t = toTranslate(dict);
	  if (value == null || value === "") return t("format.timeUnknown");
	  const date = new Date(value);
	  if (Number.isNaN(date.getTime())) return t("format.timeUnknown");
	  const nowMs = Number(now);
	  if (!Number.isFinite(nowMs)) return t("format.timeUnknown");
	  const diff = nowMs - date.getTime();
	  if (diff <= 45 * 1e3) return t("format.justNow");
	  const minutes = Math.floor(diff / 6e4);
	  if (minutes < 60) return t("format.minutesAgo", { count: Math.max(1, minutes) });
	  const hours = Math.floor(minutes / 60);
	  if (hours < 24) return t("format.hoursAgo", { count: hours });
	  return t("format.daysAgo", { count: Math.floor(hours / 24) });
	}
	function timestampAgeMs(value, now = Date.now()) {
	  if (value == null || value === "") return null;
	  const time = new Date(value).getTime();
	  if (Number.isNaN(time)) return null;
	  return Math.max(0, Number(now) - time);
	}
	function isStale(ageMs, ttlMs) {
	  return typeof ageMs === "number" && Number.isFinite(ageMs) && typeof ttlMs === "number" && Number.isFinite(ttlMs) && ttlMs > 0 && ageMs > ttlMs;
	}
	function formatScope(report, dict) {
	  const t = toTranslate(dict);
	  const scope = asRecord(report).scope;
	  return typeof scope === "string" && scope ? scope : t("format.scopeUnknown");
	}
	function modeLabel(mode, dict) {
	  const t = toTranslate(dict);
	  if (!Object.prototype.hasOwnProperty.call(MODE_LABELS, mode)) return null;
	  return t(`mode.${mode}`);
	}
	function modeCaveat(mode, dict) {
	  const t = toTranslate(dict);
	  if (mode !== "fast") return null;
	  return t("mode.caveat.fast");
	}
	var STATUS_FILTER_FIELDS = SUMMARY_FIELDS.filter(([field]) => field !== "toolCount");
	var SORT_SEVERITY = "severity";
	var SORT_NAME = "name";
	function searchNeedle(query) {
	  return typeof query === "string" ? query.trim().toLowerCase() : "";
	}
	function searchableText(value) {
	  if (typeof value === "string") return value;
	  if (typeof value === "number" && Number.isFinite(value)) return String(value);
	  return null;
	}
	function toolMatchesSearch(item, query) {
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
	var RECOMMENDATION_RANKS = { blocked: 0, review: 1, recommended: 2, unknown: 3, steady: 4 };
	function toolSeverityRank(item, dict) {
	  const t = toTranslate(dict);
	  const [, recommendationTone] = recommendationFor(item, KIND_TOOL, t);
	  const [, statusTone] = statusFor(item, KIND_TOOL, t);
	  if (statusTone === "anomaly") return 0;
	  if (typeof RECOMMENDATION_RANKS[recommendationTone] === "number") return RECOMMENDATION_RANKS[recommendationTone];
	  return RECOMMENDATION_RANKS.unknown;
	}
	function sortableName(item) {
	  const name = asRecord(item).name;
	  if (typeof name === "string" && name) return name;
	  if (typeof name === "number" && Number.isFinite(name)) return String(name);
	  return "";
	}
	function sortToolItems(tools, sortBy = SORT_SEVERITY, dict) {
	  const t = toTranslate(dict);
	  const list = asArray(tools).slice();
	  const byName = (a, b) => sortableName(a).localeCompare(sortableName(b), "en", { numeric: true, sensitivity: "base" });
	  if (sortBy === SORT_NAME) return list.sort(byName);
	  return list.sort((a, b) => toolSeverityRank(a, t) - toolSeverityRank(b, t) || byName(a, b));
	}
	function isActionableTool(item, dict) {
	  return statusFor(item, KIND_TOOL, dict)[1] !== "steady";
	}
	function filterToolItems(tools, options = {}) {
	  const settings = asRecord(options);
	  const t = toTranslate(settings.dict);
	  const summaryFilter = typeof settings.summaryFilter === "string" ? settings.summaryFilter : null;
	  const statuses = asArray(settings.statuses).filter((field) => typeof field === "string");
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
	function filterDepItems(deps, options = {}) {
	  const searchQuery = asRecord(options).searchQuery;
	  return asArray(deps).filter((dep) => toolMatchesSearch(dep, searchQuery));
	}
	function historyCounter(summary, field) {
	  const value = asRecord(summary)[field];
	  return typeof value === "number" && Number.isFinite(value) ? value : 0;
	}
	function historyDiff(entries, checkedAt) {
	  const list = asArray(entries).filter((entry) => entry && typeof entry === "object" && !Array.isArray(entry));
	  if (list.length < 2) return null;
	  let currentIndex = 0;
	  if (typeof checkedAt === "string" && checkedAt) {
	    const found = list.findIndex((entry) => entry.checkedAt === checkedAt);
	    if (found >= 0) currentIndex = found;
	  }
	  const current = list[currentIndex];
	  const previous = list[currentIndex + 1];
	  if (!previous) return null;
	  const currentSummary = asRecord(current.summary);
	  const previousSummary = asRecord(previous.summary);
	  const newUpdates = Math.max(0, historyCounter(currentSummary, "updateCount") - historyCounter(previousSummary, "updateCount"));
	  const resolvedUpdates = Math.max(0, historyCounter(previousSummary, "updateCount") - historyCounter(currentSummary, "updateCount"));
	  const newConflicts = Math.max(0, historyCounter(currentSummary, "conflictCount") - historyCounter(previousSummary, "conflictCount"));
	  const resolvedConflicts = Math.max(0, historyCounter(previousSummary, "conflictCount") - historyCounter(currentSummary, "conflictCount"));
	  return {
	    previousCheckedAt: typeof previous.checkedAt === "string" ? previous.checkedAt : null,
	    currentCheckedAt: typeof current.checkedAt === "string" ? current.checkedAt : null,
	    newUpdates,
	    resolvedUpdates,
	    newConflicts,
	    resolvedConflicts,
	    changed: newUpdates + resolvedUpdates + newConflicts + resolvedConflicts > 0
	  };
	}

	// src/client/store.js
	var DEFAULT_TTL_MS = 12 * 60 * 60 * 1e3;
	var WAIT_TICK_MS = 1e3;
	var INITIAL_STATE = {
	  phase: "idle",
	  report: null,
	  checkedAt: null,
	  mode: null,
	  elapsedMs: null,
	  error: null,
	  autoStarted: false,
	  version: null,
	  busy: false,
	  bootstrapped: false,
	  bootstrapping: false,
	  bootError: null,
	  ttlMs: DEFAULT_TTL_MS,
	  autoCheck: true,
	  stale: false,
	  snapshotAgeMs: null,
	  waitedMs: 0,
	  startedAt: null,
	  runReason: null,
	  notice: null,
	  cancelling: false,
	  attached: false,
	  // Active summary-card filter (CONTRACT.md §v2.8); null = show everything.
	  summaryFilter: null,
	  // Degraded-run visibility (CONTRACT.md §v2.9): normalized entries for the
	  // displayed report, the Host's degradedCount, and the degradedRun that means
	  // "the cached snapshot is the previous complete result".
	  degraded: [],
	  degradedCount: 0,
	  degradedRun: null,
	  // Toolbar state (CONTRACT.md §v2.15). The search text stored here is the
	  // debounced/committed value; the panel owns the input buffer.
	  searchQuery: "",
	  ecosystems: [],
	  statuses: [],
	  includeDependencies: true,
	  sortBy: "severity",
	  density: "compact",
	  expandedKeys: [],
	  onlyActionable: false,
	  // Recent run summaries for the 「与上次相比」 diff (newest first, optional).
	  history: [],
	  // Whether the decision-first action plan is expanded (CONTRACT.md §v3.1).
	  planOpen: false
	};
	var state = { ...INITIAL_STATE };
	var listeners2 = /* @__PURE__ */ new Set();
	var bootstrapPromise = null;
	var runPromise = null;
	var waitTimer = null;
	var generation = 0;
	function isCurrent(gen) {
	  return gen === generation;
	}
	function isFiniteNumber(value) {
	  return typeof value === "number" && Number.isFinite(value);
	}
	function ageOfTimestamp(value, now = Date.now()) {
	  if (typeof value !== "string" || !value) return null;
	  const time = new Date(value).getTime();
	  if (Number.isNaN(time)) return null;
	  return Math.max(0, now - time);
	}
	function getState() {
	  return state;
	}
	function subscribe(listener) {
	  if (typeof listener !== "function") return () => {
	  };
	  listeners2.add(listener);
	  return () => listeners2.delete(listener);
	}
	function setState(patch) {
	  if (!patch || typeof patch !== "object") return state;
	  state = { ...state, ...patch };
	  for (const listener of [...listeners2]) {
	    try {
	      listener();
	    } catch {
	    }
	  }
	  return state;
	}
	function stopWaitTimer() {
	  if (waitTimer !== null) {
	    clearInterval(waitTimer);
	    waitTimer = null;
	  }
	}
	function startWaitTimer() {
	  stopWaitTimer();
	  waitTimer = setInterval(() => {
	    if (state.phase !== "running" || !isFiniteNumber(state.startedAt)) return;
	    setState({ waitedMs: Math.max(0, Date.now() - state.startedAt) });
	  }, WAIT_TICK_MS);
	  if (waitTimer && typeof waitTimer.unref === "function") waitTimer.unref();
	}
	function resetStore() {
	  generation += 1;
	  stopWaitTimer();
	  bootstrapPromise = null;
	  runPromise = null;
	  state = { ...INITIAL_STATE };
	  for (const listener of [...listeners2]) {
	    try {
	      listener();
	    } catch {
	    }
	  }
	}
	function useStore() {
	  if (typeof import_react.useSyncExternalStore === "function") {
	    return (0, import_react.useSyncExternalStore)(subscribe, getState);
	  }
	  const [snapshot, setSnapshot] = (0, import_react.useState)(getState);
	  (0, import_react.useEffect)(() => subscribe(() => setSnapshot(getState())), []);
	  return snapshot;
	}
	function startRun(options = {}) {
	  if (state.phase === "running") return runPromise || Promise.resolve(state);
	  const reason = typeof options.reason === "string" ? options.reason : "manual";
	  const mode = options.mode === "fast" ? "fast" : "full";
	  const force = options.force === 0 ? 0 : 1;
	  const presetElapsedMs = isFiniteNumber(options.presetElapsedMs) ? Math.max(0, options.presetElapsedMs) : 0;
	  const startedAt = Date.now() - presetElapsedMs;
	  const runGeneration = generation;
	  stopWaitTimer();
	  setState({
	    phase: "running",
	    error: null,
	    notice: null,
	    cancelling: false,
	    attached: reason === "attached",
	    mode,
	    runReason: reason,
	    startedAt,
	    waitedMs: presetElapsedMs
	  });
	  startWaitTimer();
	  const job = (async () => {
	    try {
	      const result = await checkStatus({ mode, force });
	      if (!isCurrent(runGeneration)) return state;
	      const checkedAt = result.checkedAt || (/* @__PURE__ */ new Date()).toISOString();
	      const runDegraded = normalizeDegraded(
	        result.degraded && result.degraded.length ? result.degraded : result.report && result.report.degraded
	      );
	      const runDegradedCount = isFiniteNumber(result.degradedCount) ? Math.max(0, result.degradedCount) : runDegraded.length;
	      setState({
	        phase: "done",
	        report: result.report,
	        checkedAt,
	        degraded: runDegraded,
	        degradedCount: runDegradedCount,
	        degradedRun: null,
	        elapsedMs: result.elapsedMs,
	        mode: result.mode || mode,
	        busy: false,
	        stale: false,
	        snapshotAgeMs: 0,
	        attached: result.cache === "attached" || result.shared === true,
	        error: null,
	        runReason: null,
	        waitedMs: 0,
	        startedAt: null
	      });
	      void refreshHistory(runGeneration);
	      return state;
	    } catch (error) {
	      if (!isCurrent(runGeneration)) return state;
	      const code = error && typeof error.code === "string" ? error.code : null;
	      if (code === "cancelled") {
	        setState({
	          phase: "idle",
	          busy: false,
	          cancelling: false,
	          attached: false,
	          runReason: null,
	          error: null,
	          startedAt: null,
	          waitedMs: 0,
	          notice: { id: Date.now(), kind: "cancelled", text: "已取消", detail: null }
	        });
	        return state;
	      }
	      setState({
	        phase: "error",
	        busy: false,
	        cancelling: false,
	        attached: false,
	        runReason: null,
	        startedAt: null,
	        waitedMs: 0,
	        error: {
	          message: error && typeof error.message === "string" && error.message ? error.message : String(error),
	          code,
	          status: error && isFiniteNumber(error.status) ? error.status : null,
	          // Machine fields the panel re-words for the active locale
	          // (CONTRACT.md §v2.17); `message` stays the built-in Chinese sentence.
	          hostCode: error && typeof error.hostCode === "string" ? error.hostCode : null,
	          variant: error && typeof error.variant === "string" ? error.variant : null,
	          detail: error && typeof error.detail === "string" ? error.detail : null
	        }
	      });
	      return state;
	    } finally {
	      if (isCurrent(runGeneration)) {
	        stopWaitTimer();
	        if (runPromise === job) runPromise = null;
	      }
	    }
	  })();
	  runPromise = job;
	  return job;
	}
	function setSummaryFilter(field) {
	  const next = field && field !== "toolCount" && field !== state.summaryFilter ? field : null;
	  setState({ summaryFilter: next });
	  return next;
	}
	function setSearchQuery(query) {
	  setState({ searchQuery: typeof query === "string" ? query : "" });
	}
	function toggleEcosystem(key) {
	  if (typeof key !== "string" || !key) return;
	  const next = state.ecosystems.includes(key) ? state.ecosystems.filter((entry) => entry !== key) : [...state.ecosystems, key];
	  setState({ ecosystems: next });
	}
	function toggleStatus(field) {
	  if (typeof field !== "string" || !field || field === "toolCount") return;
	  const next = state.statuses.includes(field) ? state.statuses.filter((entry) => entry !== field) : [...state.statuses, field];
	  setState({ statuses: next });
	}
	function toggleIncludeDependencies() {
	  setState({ includeDependencies: !state.includeDependencies });
	}
	function setSortBy(sortBy) {
	  setState({ sortBy: sortBy === "name" ? "name" : "severity" });
	}
	function setDensity(density) {
	  setState({ density: density === "standard" ? "standard" : "compact" });
	}
	function toggleExpanded(key) {
	  if (typeof key !== "string" || !key) return;
	  const next = state.expandedKeys.includes(key) ? state.expandedKeys.filter((entry) => entry !== key) : [...state.expandedKeys, key];
	  setState({ expandedKeys: next });
	}
	function setOnlyActionable(value) {
	  setState({ onlyActionable: value === true });
	}
	function setPlanOpen(value) {
	  setState({ planOpen: value === true });
	}
	function clearToolbarFilters() {
	  setState({ searchQuery: "", ecosystems: [], statuses: [], onlyActionable: false });
	}
	function runCheck(options = {}) {
	  return startRun({ reason: "manual", mode: "full", force: 1, ...options });
	}
	async function cancelCurrentCheck() {
	  if (state.phase !== "running" || state.cancelling) return false;
	  const cancelGeneration = generation;
	  setState({ cancelling: true });
	  try {
	    const result = await cancelCheck();
	    if (!isCurrent(cancelGeneration)) return false;
	    if (!result || result.cancelled !== true) {
	      setState({ cancelling: false });
	      return false;
	    }
	    return true;
	  } catch (error) {
	    if (!isCurrent(cancelGeneration)) return false;
	    const detail = error && typeof error.message === "string" && error.message ? error.message : String(error);
	    setState({
	      cancelling: false,
	      notice: {
	        id: Date.now(),
	        kind: "error",
	        text: `取消失败：${detail}`,
	        detail
	      }
	    });
	    return false;
	  }
	}
	async function refreshHistory(gen) {
	  const payload = await fetchHistory({ limit: 2 });
	  if (!isCurrent(gen)) return;
	  if (payload) setState({ history: payload.entries });
	}
	function bootstrap() {
	  if (state.bootstrapped) return Promise.resolve(state);
	  if (bootstrapPromise) return bootstrapPromise;
	  const bootGeneration = generation;
	  setState({ bootstrapping: true, bootError: null });
	  const promise = (async () => {
	    try {
	      return await runBootstrap(bootGeneration);
	    } finally {
	      if (isCurrent(bootGeneration)) setState({ bootstrapped: true, bootstrapping: false });
	      if (bootstrapPromise === promise) bootstrapPromise = null;
	    }
	  })();
	  bootstrapPromise = promise;
	  return promise;
	}
	async function runBootstrap(gen) {
	  const health = await fetchHealth();
	  if (!isCurrent(gen)) return state;
	  if (health) setState({ version: health.version, busy: health.busy === true });
	  const payload = await fetchSnapshot();
	  if (!isCurrent(gen)) return state;
	  const snapshot = payload && payload.snapshot && typeof payload.snapshot === "object" ? payload.snapshot : null;
	  const cache = payload && payload.cache && typeof payload.cache === "object" ? payload.cache : null;
	  const ttlMs = cache && isFiniteNumber(cache.ttlMs) && cache.ttlMs > 0 ? cache.ttlMs : state.ttlMs;
	  const autoCheck = !(cache && cache.autoCheck === false);
	  setState({ ttlMs, autoCheck });
	  if (!health && !payload) {
	    setState({
	      bootError: {
	        code: "boot",
	        message: "未能连接诊断服务（Host 半体可能未加载或版本过旧）。"
	      }
	    });
	    return state;
	  }
	  void refreshHistory(gen);
	  if (snapshot && snapshot.report && typeof snapshot.report === "object" && !state.report) {
	    const checkedAt = typeof snapshot.checkedAt === "string" && snapshot.checkedAt ? snapshot.checkedAt : null;
	    const ageMs2 = isFiniteNumber(snapshot.ageMs) ? Math.max(0, snapshot.ageMs) : ageOfTimestamp(checkedAt);
	    const summary = snapshot.summary && typeof snapshot.summary === "object" ? snapshot.summary : null;
	    const summaryDegraded = normalizeDegraded(summary && summary.degraded);
	    const reportDegraded = summaryDegraded.length ? summaryDegraded : normalizeDegraded(snapshot.report.degraded);
	    const hostDegradedCount = summary && isFiniteNumber(summary.degradedCount) ? Math.max(0, summary.degradedCount) : null;
	    const degradedCount = Math.max(hostDegradedCount === null ? 0 : hostDegradedCount, reportDegraded.length);
	    setState({
	      phase: "done",
	      report: snapshot.report,
	      checkedAt,
	      mode: typeof snapshot.mode === "string" && snapshot.mode ? snapshot.mode : null,
	      elapsedMs: isFiniteNumber(snapshot.elapsedMs) ? snapshot.elapsedMs : null,
	      snapshotAgeMs: ageMs2,
	      stale: snapshot.stale === true || ageMs2 !== null && ageMs2 > ttlMs,
	      degraded: reportDegraded,
	      degradedCount,
	      degradedRun: normalizeDegradedRun(payload && payload.degradedRun)
	    });
	  } else if (snapshot && !state.report) {
	    const checkedAt = typeof snapshot.checkedAt === "string" && snapshot.checkedAt ? snapshot.checkedAt : null;
	    const ageMs2 = isFiniteNumber(snapshot.ageMs) ? Math.max(0, snapshot.ageMs) : ageOfTimestamp(checkedAt);
	    const summary = snapshot.summary && typeof snapshot.summary === "object" ? snapshot.summary : null;
	    const degraded = normalizeDegraded(summary && summary.degraded);
	    const hostDegradedCount = summary && isFiniteNumber(summary.degradedCount) ? Math.max(0, summary.degradedCount) : null;
	    setState({
	      snapshotAgeMs: ageMs2 !== null ? ageMs2 : state.snapshotAgeMs,
	      stale: ageMs2 !== null ? ageMs2 > ttlMs : state.stale,
	      degraded,
	      degradedCount: Math.max(hostDegradedCount === null ? 0 : hostDegradedCount, degraded.length),
	      degradedRun: normalizeDegradedRun(payload && payload.degradedRun)
	    });
	  } else if (payload) {
	    setState({ degradedRun: normalizeDegradedRun(payload.degradedRun) });
	  }
	  if (state.phase === "running") return state;
	  const busy = health && health.busy === true || payload && payload.busy === true;
	  if (busy) {
	    const status = await fetchStatus();
	    if (!isCurrent(gen)) return state;
	    const running = status && status.running && typeof status.running === "object" ? status.running : null;
	    const mode = running && running.mode === "fast" ? "fast" : "full";
	    const elapsedMs = running && isFiniteNumber(running.elapsedMs) ? running.elapsedMs : 0;
	    startRun({ reason: "attached", mode, force: 1, presetElapsedMs: Math.max(0, elapsedMs) });
	    return state;
	  }
	  const ageMs = state.snapshotAgeMs !== null ? state.snapshotAgeMs : ageOfTimestamp(state.checkedAt);
	  const missingOrStale = !state.report || ageMs !== null && ageMs > ttlMs;
	  if (autoCheck && !state.autoStarted && missingOrStale) {
	    setState({ autoStarted: true });
	    startRun({ reason: "auto", mode: "full", force: 1 });
	  }
	  return state;
	}
	function retryBootstrap() {
	  setState({ bootstrapped: false, bootError: null });
	  return bootstrap();
	}

	// src/client/use-translate.js
	var import_react2 = require("react");
	function useTranslate() {
	  if (typeof import_react2.useSyncExternalStore === "function") {
	    (0, import_react2.useSyncExternalStore)(subscribeLocale, getLocaleRevision, getLocaleRevision);
	    return getTranslate();
	  }
	  const [, setRevision] = (0, import_react2.useState)(getLocaleRevision);
	  (0, import_react2.useEffect)(() => subscribeLocale(() => setRevision(getLocaleRevision())), []);
	  return getTranslate();
	}

	// src/client/icon.jsx
	var import_jsx_runtime = require("react/jsx-runtime");
	var BADGE_MAX = 99;
	var liveBadgeSubscriptions = 0;
	function activeBadgeSubscriptions() {
	  return liveBadgeSubscriptions;
	}
	function finiteCount(value) {
	  const count = Number(value);
	  if (!Number.isFinite(count) || count < 0) return null;
	  return Math.floor(count);
	}
	function degradedFlag(count, entries) {
	  const numeric = Number(count);
	  if (Number.isFinite(numeric) && numeric > 0) return true;
	  return Array.isArray(entries) && entries.length > 0;
	}
	function asRecord2(value) {
	  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
	}
	function hasReport(state2) {
	  return asRecord2(asRecord2(state2) && state2.report) !== null;
	}
	function formatBadgeCount(count) {
	  const value = finiteCount(count);
	  if (value === null) return null;
	  return value > BADGE_MAX ? `${BADGE_MAX}+` : String(value);
	}
	function makeBadge(count, degraded) {
	  const text = formatBadgeCount(count);
	  if (text === null) return null;
	  return { count: finiteCount(count), text, degraded: degraded === true };
	}
	function badgeFromSnapshot(payload) {
	  const snapshot = asRecord2(asRecord2(payload) && payload.snapshot);
	  if (!snapshot || snapshot.stale === true) return null;
	  const summary = asRecord2(snapshot.summary);
	  if (!summary || summary.stale === true) return null;
	  const count = finiteCount(summary.updateCount);
	  if (count === null || count === 0) return null;
	  return makeBadge(count, degradedFlag(summary.degradedCount, summary.degraded));
	}
	function badgeFromState(state2) {
	  const record = asRecord2(state2);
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
	function useBadge() {
	  const [badge, setBadge] = (0, import_react3.useState)(() => hasReport(getState()) ? badgeFromState(getState()) : null);
	  (0, import_react3.useEffect)(() => {
	    let alive = true;
	    let probed = false;
	    let probedBadge = null;
	    const resolve = () => {
	      const state2 = getState();
	      if (hasReport(state2)) return badgeFromState(state2);
	      return probed ? probedBadge : null;
	    };
	    const publish = () => {
	      if (alive) setBadge(resolve());
	    };
	    liveBadgeSubscriptions += 1;
	    const unsubscribe = subscribe(publish);
	    publish();
	    fetchSnapshot({ full: false }).then(
	      (payload) => {
	        probed = true;
	        probedBadge = badgeFromSnapshot(payload);
	        publish();
	      },
	      () => {
	        probed = true;
	        publish();
	      }
	    );
	    return () => {
	      alive = false;
	      liveBadgeSubscriptions -= 1;
	      unsubscribe();
	    };
	  }, []);
	  return badge;
	}
	var BADGE_STYLE = {
	  position: "absolute",
	  top: "-4px",
	  right: "-6px",
	  minWidth: "16px",
	  height: "16px",
	  padding: "0 4px",
	  boxSizing: "border-box",
	  borderRadius: "8px",
	  display: "inline-flex",
	  alignItems: "center",
	  justifyContent: "center",
	  fontFamily: "inherit",
	  fontSize: "10px",
	  fontWeight: 600,
	  lineHeight: "16px",
	  fontVariantNumeric: "tabular-nums",
	  whiteSpace: "nowrap",
	  color: "var(--dsw-alias-label-primary-foreground, inherit)",
	  background: "var(--dsw-alias-brand-primary, #2563eb)",
	  // The row is shell-owned: never let the badge swallow a click or a tooltip.
	  pointerEvents: "none"
	};
	var BADGE_DEGRADED_STYLE = {
	  background: "var(--dsw-alias-state-warn-primary, #b45309)"
	};
	function CliDoctorIcon({ size = 16, active = false } = {}) {
	  const edge = Number.isFinite(Number(size)) && Number(size) > 0 ? Number(size) : 16;
	  const t = useTranslate();
	  const badge = useBadge();
	  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
	    "span",
	    {
	      "data-dsh-cli-doctor-icon": "",
	      style: { position: "relative", display: "inline-flex", width: edge, height: edge, flex: "none" },
	      children: [
	        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
	          "svg",
	          {
	            "data-dsh-panel-entry": "cli-doctor",
	            viewBox: "0 0 16 16",
	            width: edge,
	            height: edge,
	            fill: "none",
	            stroke: "currentColor",
	            strokeWidth: active ? 1.6 : 1.3,
	            strokeLinecap: "round",
	            strokeLinejoin: "round",
	            "aria-hidden": "true",
	            focusable: "false",
	            children: [
	              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "1.75", y: "2.25", width: "12.5", height: "11.5", rx: "2" }),
	              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4.5 6.25l2 1.75-2 1.75" }),
	              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M8.5 10.25h3" })
	            ]
	          }
	        ),
	        badge ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
	          "span",
	          {
	            "data-dsh-cli-doctor-badge": "",
	            "data-degraded": badge.degraded ? "true" : void 0,
	            "aria-hidden": "true",
	            title: badge.degraded ? t("badge.titleDegraded", { count: badge.count }) : t("badge.title", { count: badge.count }),
	            style: badge.degraded ? { ...BADGE_STYLE, ...BADGE_DEGRADED_STYLE } : BADGE_STYLE,
	            children: badge.text
	          }
	        ) : null
	      ]
	    }
	  );
	}

	// src/client/panel.jsx
	var import_react4 = require("react");

	// src/client/clipboard.js
	var COPY_FEEDBACK_MS = 2e3;
	function errorText2(error) {
	  if (error && typeof error.message === "string" && error.message) return error.message;
	  return String(error);
	}
	function resolveClipboard(override) {
	  if (override !== void 0) return override;
	  try {
	    if (typeof navigator !== "undefined" && navigator && navigator.clipboard) return navigator.clipboard;
	  } catch {
	  }
	  return null;
	}
	async function copyText(text, options = {}) {
	  const value = typeof text === "string" ? text : String(text ?? "");
	  const clipboard = resolveClipboard(options && options.clipboard);
	  if (!clipboard || typeof clipboard.writeText !== "function") {
	    return { ok: false, reason: "unavailable", message: null };
	  }
	  try {
	    await clipboard.writeText(value);
	    return { ok: true, reason: null, message: null };
	  } catch (error) {
	    return { ok: false, reason: "failed", message: errorText2(error) };
	  }
	}

	// src/client/plan.js
	var PLAN_BUCKETS = ["blocked", "safe", "review", "unknown"];
	function bucketForTone(tone) {
	  if (tone === "blocked") return "blocked";
	  if (tone === "recommended") return "safe";
	  if (tone === "review") return "review";
	  if (tone === "unknown") return "unknown";
	  return null;
	}
	function textOf(value) {
	  if (typeof value === "string" && value) return value;
	  if (typeof value === "number" && Number.isFinite(value)) return String(value);
	  return "";
	}
	function nextKey(seen, manager, name) {
	  const base = `${manager}:${name || "unknown-tool"}`;
	  const occurrence = seen.get(base) || 0;
	  seen.set(base, occurrence + 1);
	  return occurrence === 0 ? base : `${base}#${occurrence + 1}`;
	}
	function buildActionPlan(report, dict) {
	  const t = toTranslate(dict);
	  const buckets = { blocked: [], safe: [], review: [], unknown: [] };
	  const seen = /* @__PURE__ */ new Map();
	  for (const block of groupReport(report, t)) {
	    for (const tool of block.tools) {
	      const [statusLabel, statusTone] = statusFor(tool, KIND_TOOL, t);
	      const [recommendation, recommendationTone, rationale] = recommendationFor(tool, KIND_TOOL, t);
	      const bucket = bucketForTone(recommendationTone);
	      if (!bucket) continue;
	      const name = textOf(tool && tool.name) || t("panel.card.unknownTool");
	      const command = textOf(tool && tool.upgrade_cmd);
	      const showCommand = Boolean(command) && tool.outdated === true && !candidateBelowCurrent(tool) && recommendationTone !== "blocked";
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
	        majorJump: Boolean(tool && tool.major_jump === true)
	      });
	    }
	  }
	  const dependencyRisks = [];
	  const depSeen = /* @__PURE__ */ new Map();
	  for (const block of groupReport(report, t)) {
	    for (const dep of block.deps) {
	      const impact = dep && typeof dep.impact === "object" && !Array.isArray(dep.impact) ? dep.impact : {};
	      const conflicts = Array.isArray(impact.conflicts) ? impact.conflicts.length : 0;
	      const uncertain = Array.isArray(impact.uncertain) ? impact.uncertain.length : 0;
	      if (!conflicts && !uncertain) continue;
	      const depName = textOf(dep && dep.name) || t("report.value.unknownDep");
	      dependencyRisks.push({
	        key: nextKey(depSeen, `${block.key}:dep`, depName),
	        manager: block.key,
	        name: depName,
	        current: textOf(dep && dep.current),
	        latest: textOf(dep && dep.latest),
	        conflicts,
	        uncertain
	      });
	    }
	  }
	  const counts = {
	    blocked: buckets.blocked.length,
	    safe: buckets.safe.length,
	    review: buckets.review.length,
	    unknown: buckets.unknown.length,
	    total: buckets.blocked.length + buckets.safe.length + buckets.review.length + buckets.unknown.length
	  };
	  let primary = "done";
	  if (counts.blocked > 0) primary = "blocked";
	  else if (counts.safe > 0) primary = "safe";
	  else if (counts.review > 0) primary = "review";
	  else if (counts.unknown > 0) primary = "unknown";
	  return {
	    buckets,
	    counts,
	    primary,
	    dependencyRisks,
	    dependencyRiskCount: dependencyRisks.length,
	    conflictCount: dependencyRisks.filter((entry) => entry.conflicts > 0).length,
	    uncertainCount: dependencyRisks.filter((entry) => entry.uncertain > 0).length
	  };
	}
	function headline(plan, t) {
	  const primary = PLAN_BUCKETS.includes(plan.primary) ? plan.primary : "done";
	  const count = primary === "done" ? 0 : plan.counts[primary];
	  return {
	    headline: t(`plan.brief.headline.${primary}`, { count }),
	    detail: t(`plan.brief.detail.${primary}`)
	  };
	}
	function buildActionPlanMarkdown(report, meta = {}) {
	  const safeMeta = meta && typeof meta === "object" ? meta : {};
	  const t = toTranslate(safeMeta.dict);
	  const plan = buildActionPlan(report, t);
	  const now = typeof safeMeta.now === "number" && Number.isFinite(safeMeta.now) ? safeMeta.now : Date.now();
	  const mode = textOf(safeMeta.mode);
	  const checkedAt = textOf(safeMeta.checkedAt) || textOf(report && report.generated_at);
	  const degraded = normalizeDegraded([
	    ...Array.isArray(safeMeta.degraded) ? safeMeta.degraded : [],
	    ...report && Array.isArray(report.degraded) ? report.degraded : []
	  ], t);
	  const lines = [];
	  lines.push(`# ${t("plan.title")}`, "", t("plan.md.readOnly"), "");
	  lines.push(`- ${t("report.field.pluginVersion", { value: textOf(safeMeta.pluginVersion) || t("report.value.unknown") })}`);
	  if (checkedAt) {
	    lines.push(`- ${t("plan.md.checkedAt", {
	      value: formatTimestamp(checkedAt, t),
	      age: relativeTime(checkedAt, now, t)
	    })}`);
	  }
	  if (mode) lines.push(`- ${t("report.field.mode", { value: modeLabel(mode, t) || t("report.value.unknown") })}`);
	  if (Number.isFinite(safeMeta.elapsedMs)) {
	    lines.push(`- ${t("plan.md.elapsed", { value: formatDuration(safeMeta.elapsedMs, t) })}`);
	  }
	  lines.push("");
	  if (mode === "fast") lines.push(`> ${t("plan.trust.fast")}`, "");
	  if (safeMeta.stale === true) lines.push(`> ${t("plan.trust.stale")}`, "");
	  if (degraded.length) {
	    lines.push(`> ${t("plan.trust.degraded", { count: degraded.length })}`, "");
	    for (const entry of degraded) {
	      const detail = entry.detail ? ` — ${entry.detail}` : "";
	      lines.push(`> - ${t("plan.md.degradedManager", {
	        manager: degradedManagerLabel(entry.manager, t),
	        reason: entry.reasonLabel
	      })}${detail}`);
	    }
	    lines.push("");
	  }
	  if (safeMeta.degradedRun) lines.push(`> ${t("plan.trust.degradedRun")}`, "");
	  const summary = headline(plan, t);
	  lines.push(`## ${t("plan.brief.title")}`, "", `**${summary.headline}** ${summary.detail}`, "");
	  lines.push(t("plan.md.summary", {
	    blocked: plan.counts.blocked,
	    safe: plan.counts.safe,
	    review: plan.counts.review,
	    unknown: plan.counts.unknown
	  }), "");
	  const sections = [
	    ["blocked", "plan.md.heading.blocked", "plan.hint.blocked", "plan.empty.blocked"],
	    ["safe", "plan.md.heading.safe", "plan.hint.safe", "plan.empty.safe"],
	    ["review", "plan.md.heading.review", "plan.hint.review", "plan.empty.review"],
	    ["unknown", "plan.md.heading.unknown", "plan.hint.unknown", "plan.empty.unknown"]
	  ];
	  for (const [bucket, headingKey, hintKey, emptyKey] of sections) {
	    const entries = plan.buckets[bucket];
	    lines.push(t(headingKey, { count: entries.length }), "", t(hintKey), "");
	    if (!entries.length) {
	      lines.push(`- ${t(emptyKey)}`, "");
	      continue;
	    }
	    for (const entry of entries) {
	      lines.push(t("plan.md.item", {
	        name: entry.name,
	        manager: managerTitle(entry.manager, t),
	        current: entry.current || t("report.value.unverified"),
	        latest: entry.latest || t("report.value.targetUnknown")
	      }));
	      lines.push(`  - ${t("plan.md.reason", { label: entry.recommendation, why: entry.rationale })}`);
	      if (bucket === "safe" && entry.showCommand) {
	        lines.push(`  - ${t("plan.md.command", { command: entry.command })}`);
	      }
	    }
	    lines.push("");
	  }
	  lines.push(`## ${t("plan.section.dependencies")}`, "");
	  if (!plan.dependencyRiskCount) {
	    lines.push(`- ${t("plan.dependencies.none")}`, "");
	  } else {
	    lines.push(t("plan.dependencies.summary", {
	      count: plan.dependencyRiskCount,
	      conflicts: plan.conflictCount,
	      uncertain: plan.uncertainCount
	    }), "");
	    for (const entry of plan.dependencyRisks) {
	      lines.push(t("plan.dependencies.line", {
	        name: entry.name,
	        manager: managerTitle(entry.manager, t),
	        conflicts: entry.conflicts,
	        uncertain: entry.uncertain
	      }));
	    }
	    lines.push("");
	  }
	  lines.push(`## ${t("plan.section.verify")}`, "", t("plan.verify.body"), "");
	  lines.push(t("plan.disclaimer"), "");
	  lines.push(t("report.source.data"), "");
	  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n")}`;
	}

	// src/client/report.js
	function textOf2(value) {
	  if (typeof value === "string" && value) return value;
	  if (typeof value === "number" && Number.isFinite(value)) return String(value);
	  return null;
	}
	function versionLine(item, t) {
	  const current = textOf2(item && item.current) || t("report.value.unverified");
	  const latest = textOf2(item && item.latest) || t("report.value.targetUnknown");
	  return `${current} → ${latest}`;
	}
	function impactSummary(item, t) {
	  const tool = item && typeof item === "object" ? item : {};
	  const impact = tool.impact && typeof tool.impact === "object" ? tool.impact : null;
	  if (!impact || impact.checked !== true) return t("report.impact.unchecked");
	  const dependents = Array.isArray(impact.dependents) ? impact.dependents.length : 0;
	  const indirect = Array.isArray(impact.indirect) ? impact.indirect.length : 0;
	  const uncertain = Array.isArray(impact.uncertain) ? impact.uncertain.length : 0;
	  const scope = textOf2(impact.scope) || t("report.value.unknown");
	  return t("report.impact.summary", { dependents, indirect, uncertain, scope });
	}
	function toolDetailLines(item, t) {
	  const [status] = statusFor(item, KIND_TOOL, t);
	  const [recommendation, , explanation] = recommendationFor(item, KIND_TOOL, t);
	  const lines = [
	    `- ${t("report.detail.current", { value: textOf2(item && item.current) || t("report.value.unverified") })}`,
	    `- ${t("report.detail.latest", { value: textOf2(item && item.latest) || t("report.value.targetUnknown") })}`,
	    `- ${t("report.detail.status", { value: status })}`,
	    `- ${explanation ? t("report.detail.recommendationWhy", { value: recommendation, why: explanation }) : t("report.detail.recommendation", { value: recommendation })}`
	  ];
	  const command = textOf2(item && item.upgrade_cmd);
	  if (command) lines.push(`- ${t("report.detail.command", { command })}`);
	  const anomaly = textOf2(item && item.version_line_anomaly);
	  if (anomaly && anomaly !== "true" && anomaly !== "false") lines.push(`- ${t("report.detail.versionLine", { value: anomaly })}`);
	  lines.push(`- ${t("report.detail.impact", { value: impactSummary(item, t) })}`);
	  const note = textOf2(item && item.note);
	  if (note) lines.push(`- ${t("report.detail.note", { value: note })}`);
	  return lines;
	}
	function buildMarkdownReport(report, meta = {}) {
	  const safeReport = report && typeof report === "object" ? report : {};
	  const safeMeta = meta && typeof meta === "object" ? meta : {};
	  const t = toTranslate(safeMeta.dict);
	  const now = typeof safeMeta.now === "number" && Number.isFinite(safeMeta.now) ? safeMeta.now : Date.now();
	  const counts = summarize(safeReport, t);
	  const checkedAt = textOf2(safeMeta.checkedAt) || textOf2(safeReport.generated_at);
	  const mode = textOf2(safeMeta.mode);
	  const elapsedMs = Number.isFinite(safeMeta.elapsedMs) ? safeMeta.elapsedMs : Number.isFinite(safeReport.elapsed_ms) ? safeReport.elapsed_ms : null;
	  const pluginVersion = textOf2(safeMeta.pluginVersion);
	  const stale = safeMeta.stale === true;
	  const degraded = normalizeDegraded([
	    ...Array.isArray(safeMeta.degraded) ? safeMeta.degraded : [],
	    ...Array.isArray(safeReport.degraded) ? safeReport.degraded : []
	  ], t);
	  const blocks = groupReport(safeReport, t);
	  const lines = [];
	  lines.push(t("report.title"), "");
	  lines.push(t("report.readOnlyBanner"), "");
	  lines.push(t("report.section.basics"), "");
	  lines.push(`- ${t("report.field.pluginVersion", { value: pluginVersion || t("report.value.unknown") })}`);
	  lines.push(`- ${t("report.field.generatedAt", { value: formatTimestamp(safeReport.generated_at, t) })}`);
	  lines.push(`- ${checkedAt ? t("report.field.checkedAtWithAge", { value: formatTimestamp(checkedAt, t), age: relativeTime(checkedAt, now, t) }) : t("report.field.checkedAt", { value: t("report.value.timeUnknown") })}`);
	  lines.push(`- ${t("report.field.mode", { value: modeLabel(mode, t) || t("report.value.unknown") })}`);
	  lines.push(`- ${t("report.field.elapsed", { value: formatDuration(elapsedMs, t) })}`);
	  lines.push(`- ${t("report.field.scope", { value: formatScope(safeReport, t) })}`);
	  lines.push(`- ${t("report.field.dataState", { value: stale ? t("report.dataState.stale") : t("report.dataState.fresh") })}`);
	  if (modeCaveat(mode, t)) lines.push(`- ${t("report.field.modeCaveat", { value: modeCaveat(mode, t) })}`);
	  if (degraded.length) {
	    const managers = degraded.map((entry) => degradedManagerLabel(entry.manager, t));
	    lines.push(`- ${t("report.field.degraded", { count: degraded.length, managers: [...new Set(managers)].join(t("report.listSeparator")) })}`);
	  }
	  lines.push("");
	  lines.push(t("report.section.summary"), "");
	  lines.push(t("report.summary.header"), t("report.summary.divider"));
	  for (const [field] of SUMMARY_FIELDS) lines.push(`| ${summaryLabel(field, t)} | ${counts[field]} |`);
	  lines.push(`| ${t("report.summary.depCount")} | ${counts.depCount} |`);
	  lines.push(`| ${depRiskLabel("conflictCount", t)} | ${counts.conflictCount} |`);
	  lines.push(`| ${depRiskLabel("uncertainCount", t)} | ${counts.uncertainCount} |`);
	  lines.push("", t("report.summary.note"), "");
	  lines.push(t("report.section.actionable"), "");
	  let actionableCount2 = 0;
	  for (const block of blocks) {
	    const actionable = block.tools.filter((tool) => statusFor(tool, KIND_TOOL, t)[1] !== "steady");
	    if (!actionable.length) continue;
	    lines.push(`### ${block.title}`, "");
	    for (const tool of actionable) {
	      actionableCount2 += 1;
	      const name = textOf2(tool && tool.name) || t("report.value.unknownTool");
	      lines.push(`#### ${name}`, "");
	      for (const line of toolDetailLines(tool, t)) lines.push(line);
	      lines.push("");
	    }
	  }
	  if (!actionableCount2) lines.push(`- ${t("report.actionable.none")}`, "");
	  lines.push(t("report.section.dependencies"), "");
	  const conflictLines = [];
	  const uncertainLines = [];
	  for (const block of blocks) {
	    for (const dep of block.deps) {
	      const name = textOf2(dep && dep.name) || t("report.value.unknownDep");
	      const impact = dep && dep.impact && typeof dep.impact === "object" ? dep.impact : {};
	      for (const entry of Array.isArray(impact.conflicts) ? impact.conflicts : []) {
	        const target = entry && typeof entry === "object" ? entry : {};
	        const conflictName = textOf2(target.name) || t("report.value.unknownDep");
	        const requirement = textOf2(target.requirement);
	        conflictLines.push(`- ${t("report.dep.conflictLine", {
	          name,
	          versions: versionLine(dep, t),
	          target: requirement ? t("report.dep.conflictTarget", { name: conflictName, requirement }) : conflictName
	        })}`);
	      }
	      for (const entry of Array.isArray(impact.uncertain) ? impact.uncertain : []) {
	        const target = entry && typeof entry === "object" ? entry : {};
	        const uncertainName = textOf2(target.name) || t("report.value.unknownDep");
	        const requirement = textOf2(target.requirement);
	        const reason = textOf2(target.reason) || t("report.dep.reasonFallback");
	        uncertainLines.push(`- ${t("report.dep.conflictLine", {
	          name,
	          versions: versionLine(dep, t),
	          target: requirement ? t("report.dep.uncertainTarget", { name: uncertainName, requirement, reason }) : t("report.dep.uncertainTargetPlain", { name: uncertainName, reason })
	        })}`);
	      }
	    }
	  }
	  lines.push(t("report.dep.conflicts", { count: conflictLines.length }), "");
	  if (conflictLines.length) lines.push(...conflictLines);
	  else lines.push(`- ${t("report.dep.noConflicts")}`);
	  lines.push("");
	  lines.push(t("report.dep.uncertain", { count: uncertainLines.length }), "");
	  if (uncertainLines.length) lines.push(...uncertainLines);
	  else lines.push(`- ${t("report.dep.noUncertain")}`);
	  lines.push("");
	  lines.push(t("report.section.steady"), "");
	  let steadyCount = 0;
	  for (const block of blocks) {
	    const steady = block.tools.filter((tool) => statusFor(tool, KIND_TOOL, t)[1] === "steady").map((tool) => textOf2(tool && tool.name)).filter(Boolean);
	    if (!steady.length) continue;
	    steadyCount += steady.length;
	    lines.push(`- ${t("report.steady.line", { title: block.title, count: steady.length, names: steady.join(t("report.listSeparator")) })}`);
	  }
	  if (!steadyCount) lines.push(`- ${t("report.steady.none")}`);
	  lines.push("");
	  lines.push(t("report.section.skipped"), "");
	  const skipped = skippedChecks(safeReport);
	  if (skipped.length) {
	    for (const entry of skipped) lines.push(`- ${t("report.skipped.line", { value: entry })}`);
	  }
	  if (degraded.length) {
	    lines.push(t("report.degraded.heading", { count: degraded.length }), "");
	    for (const entry of degraded) {
	      const manager = degradedManagerLabel(entry.manager, t);
	      lines.push(`- ${entry.detail ? t("report.degraded.line", { manager, reason: entry.reasonLabel, detail: entry.detail }) : t("report.degraded.lineNoDetail", { manager, reason: entry.reasonLabel })}`);
	    }
	    lines.push("", t("report.degraded.note"), "");
	  }
	  if (!skipped.length && !degraded.length) lines.push(`- ${t("report.degraded.none")}`);
	  lines.push("");
	  lines.push(t("report.section.semantics"), "");
	  lines.push(`- ${t("report.semantics.update")}`);
	  lines.push(`- ${t("report.semantics.recommended")}`);
	  lines.push(`- ${t("report.semantics.review")}`);
	  lines.push(`- ${t("report.semantics.unknown")}`);
	  lines.push(`- ${t("report.semantics.anomaly")}`);
	  lines.push(`- ${t("report.semantics.depCandidate")}`);
	  lines.push("");
	  lines.push(t("report.section.readOnly"), "");
	  lines.push(`- ${t("report.readOnly.policy")}`);
	  lines.push(`- ${t("report.readOnly.commands")}`);
	  lines.push("");
	  lines.push(t("report.section.source"), "");
	  lines.push(`- ${t("report.source.data")}`);
	  lines.push(`- ${t("report.source.times", {
	    checkedAt: checkedAt ? formatTimestamp(checkedAt, t) : t("report.value.timeUnknown"),
	    generatedAt: formatTimestamp(safeReport.generated_at, t)
	  })}`);
	  lines.push("");
	  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n")}`;
	}
	function buildRecommendedCommands(report, dict) {
	  const t = toTranslate(dict);
	  const lines = [];
	  for (const block of groupReport(report, t)) {
	    for (const tool of block.tools) {
	      if (recommendationFor(tool, KIND_TOOL, t)[1] !== "recommended") continue;
	      const command = textOf2(tool && tool.upgrade_cmd);
	      if (!command) continue;
	      const name = textOf2(tool && tool.name) || t("report.value.unknownTool");
	      lines.push(t("report.commands.comment", { title: block.title, name }));
	      lines.push(command);
	    }
	  }
	  return lines.join("\n");
	}
	function buildJsonReport(report) {
	  return JSON.stringify(report ?? null, null, 2);
	}

	// src/client/panel.jsx
	var import_jsx_runtime2 = require("react/jsx-runtime");
	var BUILD_VERSION = "0.5.1" ? "0.5.1" : null;
	var TONES = {
	  anomaly: "var(--dsw-alias-state-warn-primary, #b45309)",
	  update: "var(--dsw-alias-brand-primary, #2563eb)",
	  steady: "inherit",
	  unknown: "var(--dsw-alias-state-warn-primary, #a16207)",
	  recommended: "var(--dsw-alias-state-success-primary, #047857)",
	  review: "var(--dsw-alias-state-warn-primary, #b45309)",
	  blocked: "var(--dsw-alias-state-error-primary, #b91c1c)"
	};
	var STATE_IDS = ["idle", "running", "done", "error"];
	var RUN_REASON_IDS = ["auto", "attached", "manual", "retry", "fast"];
	var COPY_KIND_IDS = ["markdown", "json", "commands", "command", "plan"];
	var MUTED = "var(--dsw-alias-label-secondary, rgba(127,127,127,0.9))";
	var HAIRLINE = "1px solid var(--dsw-alias-border-l1, rgba(127,127,127,0.28))";
	var CARD_BG = "var(--dsw-alias-bg-layer-1, transparent)";
	var WARN_COLOR = "var(--dsw-alias-state-warn-primary, #b45309)";
	var DANGER_COLOR = "var(--dsw-alias-state-error-primary, #b91c1c)";
	var S = {
	  // The main slot's occupant must fill the center column itself: the shell's
	  // column is `display:flex; overflow:hidden`, so a panel that only grows with
	  // its content is clipped and can never show a scrollbar. `flex: 1 1 auto` is
	  // kept alongside `height: 100%` so the panel fills the remaining space no
	  // matter how the parent resolves its own height.
	  root: {
	    boxSizing: "border-box",
	    display: "flex",
	    flexDirection: "column",
	    flex: "1 1 auto",
	    height: "100%",
	    minHeight: 0,
	    minWidth: 0,
	    gap: "12px",
	    padding: "16px",
	    width: "100%",
	    color: "var(--dsw-alias-label-primary, inherit)",
	    background: "var(--dsw-alias-bg-base, transparent)",
	    fontSize: "13px",
	    lineHeight: 1.55,
	    fontFamily: "inherit"
	  },
	  header: {
	    flexShrink: 0,
	    display: "flex",
	    flexWrap: "wrap",
	    alignItems: "center",
	    justifyContent: "space-between",
	    gap: "10px",
	    paddingBottom: "10px",
	    borderBottom: HAIRLINE,
	    position: "relative"
	  },
	  headerMain: { display: "flex", alignItems: "baseline", gap: "8px", minWidth: "160px", flexWrap: "wrap" },
	  // The only scroll container: everything below the fixed header lives here so
	  // a long report can always be scrolled to its last card. `minHeight: 0` is
	  // what lets a flex child actually shrink and scroll instead of overflowing.
	  body: {
	    flex: "1 1 auto",
	    minHeight: 0,
	    minWidth: 0,
	    display: "flex",
	    flexDirection: "column",
	    gap: "12px",
	    paddingRight: "8px",
	    overflowY: "auto",
	    overflowX: "hidden",
	    overscrollBehavior: "contain"
	  },
	  title: { margin: 0, fontSize: "16px", fontWeight: 600 },
	  version: { color: MUTED, fontSize: "12px" },
	  freshness: { color: MUTED, fontSize: "12px" },
	  headerActions: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" },
	  state: { color: MUTED, fontSize: "12px" },
	  button: {
	    padding: "6px 14px",
	    borderRadius: "6px",
	    border: HAIRLINE,
	    background: "transparent",
	    color: "inherit",
	    fontSize: "13px",
	    fontFamily: "inherit",
	    cursor: "pointer"
	  },
	  buttonBusy: { cursor: "progress", opacity: 0.65 },
	  dangerButton: {
	    padding: "6px 14px",
	    borderRadius: "6px",
	    border: `1px solid ${DANGER_COLOR}`,
	    background: "transparent",
	    color: DANGER_COLOR,
	    fontSize: "13px",
	    fontFamily: "inherit",
	    cursor: "pointer"
	  },
	  progress: { color: MUTED, fontSize: "12px", margin: 0 },
	  alert: {
	    border: `1px solid ${DANGER_COLOR}`,
	    borderRadius: "6px",
	    padding: "10px 12px",
	    color: DANGER_COLOR,
	    display: "flex",
	    flexWrap: "wrap",
	    alignItems: "center",
	    gap: "10px"
	  },
	  warnBanner: {
	    border: `1px solid ${WARN_COLOR}`,
	    borderRadius: "6px",
	    padding: "8px 12px",
	    color: WARN_COLOR,
	    fontSize: "12px",
	    display: "flex",
	    flexWrap: "wrap",
	    alignItems: "center",
	    gap: "10px"
	  },
	  notice: {
	    border: HAIRLINE,
	    borderRadius: "6px",
	    padding: "8px 12px",
	    color: MUTED,
	    fontSize: "12px",
	    margin: 0
	  },
	  hint: { color: MUTED, margin: 0 },
	  summary: {
	    display: "flex",
	    flexWrap: "wrap",
	    gap: "8px"
	  },
	  summaryCell: {
	    flex: "1 1 110px",
	    border: HAIRLINE,
	    borderRadius: "6px",
	    padding: "8px 10px",
	    display: "flex",
	    flexDirection: "column",
	    gap: "2px"
	  },
	  summaryValue: { fontSize: "18px", fontWeight: 600 },
	  summaryLabel: { color: MUTED, fontSize: "12px" },
	  riskBar: {
	    display: "flex",
	    flexWrap: "wrap",
	    alignItems: "center",
	    gap: "8px"
	  },
	  riskCell: {
	    display: "flex",
	    alignItems: "baseline",
	    gap: "6px",
	    border: `1px solid ${DANGER_COLOR}`,
	    borderRadius: "6px",
	    padding: "4px 10px",
	    color: DANGER_COLOR,
	    fontSize: "12px"
	  },
	  riskValue: { fontSize: "14px", fontWeight: 600 },
	  riskNote: { color: MUTED, fontSize: "11px" },
	  riskAnnot: { color: WARN_COLOR, fontSize: "11px", margin: 0 },
	  degradedBanner: {
	    border: `1px solid ${WARN_COLOR}`,
	    borderRadius: "6px",
	    padding: "8px 12px",
	    display: "flex",
	    flexDirection: "column",
	    gap: "4px",
	    fontSize: "12px"
	  },
	  degradedTitle: { margin: 0, fontWeight: 600, color: WARN_COLOR },
	  degradedNote: { margin: 0, color: MUTED },
	  degradedList: { margin: 0, paddingLeft: "18px", display: "flex", flexDirection: "column", gap: "2px" },
	  degradedTag: {
	    border: `1px solid ${WARN_COLOR}`,
	    borderRadius: "999px",
	    padding: "1px 9px",
	    fontSize: "11px",
	    color: WARN_COLOR,
	    whiteSpace: "nowrap"
	  },
	  degradedRun: {
	    border: `1px solid ${WARN_COLOR}`,
	    borderRadius: "6px",
	    padding: "8px 12px",
	    color: WARN_COLOR,
	    fontSize: "12px",
	    margin: 0
	  },
	  meta: { color: MUTED, fontSize: "12px", display: "flex", flexWrap: "wrap", gap: "12px", margin: 0 },
	  modeNote: {
	    color: WARN_COLOR,
	    fontSize: "12px",
	    margin: 0
	  },
	  expired: {
	    color: WARN_COLOR,
	    fontSize: "12px",
	    margin: 0,
	    border: `1px solid ${WARN_COLOR}`,
	    borderRadius: "6px",
	    padding: "6px 10px"
	  },
	  skipped: { color: MUTED, fontSize: "12px", margin: 0 },
	  section: { border: HAIRLINE, borderRadius: "8px", padding: "12px", background: CARD_BG },
	  sectionHead: { display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "10px", marginBottom: "6px" },
	  sectionTitle: { margin: 0, fontSize: "14px", fontWeight: 600 },
	  sectionCount: { color: MUTED, fontSize: "12px" },
	  layerLabel: { fontSize: "12px", color: MUTED, margin: "6px 0 4px" },
	  cards: { display: "flex", flexDirection: "column", gap: "8px" },
	  card: { border: HAIRLINE, borderRadius: "6px", padding: "10px", display: "flex", flexDirection: "column", gap: "6px", background: CARD_BG },
	  cardHead: { display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "8px" },
	  identity: { display: "flex", alignItems: "baseline", gap: "8px" },
	  kind: { color: MUTED, fontSize: "11px", border: HAIRLINE, borderRadius: "4px", padding: "0 5px" },
	  name: { margin: 0, fontSize: "13px", fontWeight: 600 },
	  tag: { border: HAIRLINE, borderRadius: "999px", padding: "1px 9px", fontSize: "12px", whiteSpace: "nowrap" },
	  versions: { display: "flex", flexWrap: "wrap", gap: "16px" },
	  field: { display: "flex", flexDirection: "column", gap: "1px" },
	  fieldLabel: { color: MUTED, fontSize: "11px" },
	  fieldValue: { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "12px" },
	  recommendation: { display: "flex", flexDirection: "column", gap: "2px" },
	  recommendationLabel: { fontSize: "12px", fontWeight: 600 },
	  advice: { margin: 0, fontSize: "12px", color: MUTED },
	  impactScope: { margin: 0, fontSize: "12px", color: MUTED },
	  impactNone: { margin: 0, fontSize: "12px", color: MUTED },
	  details: { fontSize: "12px" },
	  detailsSummary: { cursor: "pointer", color: MUTED },
	  list: { margin: "6px 0 0", paddingLeft: "18px", display: "flex", flexDirection: "column", gap: "2px" },
	  note: { margin: 0, fontSize: "12px", color: MUTED },
	  command: { display: "flex", flexDirection: "column", gap: "1px" },
	  code: {
	    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
	    fontSize: "12px",
	    border: HAIRLINE,
	    borderRadius: "4px",
	    padding: "3px 6px",
	    wordBreak: "break-all",
	    background: "transparent"
	  },
	  deps: { marginTop: "6px" },
	  // ---- toolbar + compact rows + history diff (CONTRACT.md §v2.15) ----
	  toolbar: {
	    display: "flex",
	    flexDirection: "column",
	    gap: "8px",
	    border: HAIRLINE,
	    borderRadius: "8px",
	    padding: "10px 12px",
	    background: CARD_BG
	  },
	  toolbarRow: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" },
	  toolbarLabel: { color: MUTED, fontSize: "11px" },
	  search: {
	    flex: "1 1 220px",
	    minWidth: "160px",
	    padding: "6px 10px",
	    borderRadius: "6px",
	    border: HAIRLINE,
	    background: "transparent",
	    color: "inherit",
	    fontSize: "12px",
	    fontFamily: "inherit"
	  },
	  chip: {
	    padding: "4px 10px",
	    borderRadius: "999px",
	    border: HAIRLINE,
	    background: "transparent",
	    color: MUTED,
	    fontSize: "12px",
	    cursor: "pointer",
	    fontFamily: "inherit"
	  },
	  chipActive: {
	    border: "1px solid var(--dsw-alias-brand-primary, #2563eb)",
	    color: "var(--dsw-alias-brand-primary, #2563eb)",
	    background: "var(--dsw-alias-bg-layer-2, transparent)"
	  },
	  select: {
	    padding: "5px 8px",
	    borderRadius: "6px",
	    border: HAIRLINE,
	    background: "transparent",
	    color: "inherit",
	    fontSize: "12px",
	    fontFamily: "inherit"
	  },
	  row: {
	    border: HAIRLINE,
	    borderRadius: "6px",
	    padding: "6px 10px",
	    background: CARD_BG,
	    display: "flex",
	    flexDirection: "column",
	    gap: "4px",
	    minHeight: "48px",
	    boxSizing: "border-box"
	  },
	  rowMain: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", minWidth: 0 },
	  rowName: { margin: 0, fontSize: "13px", fontWeight: 600 },
	  rowVersions: { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "12px", color: MUTED },
	  rowRec: { fontSize: "12px", fontWeight: 600 },
	  rowActions: { display: "flex", alignItems: "center", gap: "8px", marginLeft: "auto" },
	  linkButton: {
	    border: "none",
	    background: "transparent",
	    color: "var(--dsw-alias-brand-primary, #2563eb)",
	    fontSize: "12px",
	    cursor: "pointer",
	    fontFamily: "inherit",
	    padding: "2px 4px"
	  },
	  rowDetail: { display: "flex", flexDirection: "column", gap: "6px", borderTop: HAIRLINE, paddingTop: "8px" },
	  diffBox: { border: HAIRLINE, borderRadius: "8px", padding: "10px 12px", display: "flex", flexDirection: "column", gap: "6px" },
	  diffTitle: { margin: 0, fontSize: "12px", fontWeight: 600 },
	  diffChips: { display: "flex", flexWrap: "wrap", gap: "8px" },
	  diffChip: { border: HAIRLINE, borderRadius: "999px", padding: "2px 9px", fontSize: "12px" },
	  diffUp: { color: WARN_COLOR },
	  diffDown: { color: "var(--dsw-alias-state-success-primary, #047857)" },
	  diffNote: { margin: 0, fontSize: "12px", color: MUTED },
	  brief: {
	    border: `1px solid var(--dsw-alias-brand-primary, #2563eb)`,
	    borderRadius: "8px",
	    padding: "12px",
	    background: CARD_BG,
	    display: "flex",
	    flexWrap: "wrap",
	    alignItems: "center",
	    justifyContent: "space-between",
	    gap: "10px"
	  },
	  briefMain: { display: "flex", flexDirection: "column", gap: "4px", minWidth: "220px", flex: "1 1 320px" },
	  briefEyebrow: { margin: 0, fontSize: "11px", color: MUTED, fontWeight: 600, letterSpacing: "0.04em" },
	  briefHeadline: { margin: 0, fontSize: "15px", fontWeight: 600 },
	  briefDetail: { margin: 0, fontSize: "12px", color: MUTED },
	  briefChips: { display: "flex", flexWrap: "wrap", gap: "6px", margin: 0, padding: 0, listStyle: "none" },
	  briefChip: { border: HAIRLINE, borderRadius: "999px", padding: "2px 8px", fontSize: "12px" },
	  briefActions: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" },
	  plan: {
	    border: HAIRLINE,
	    borderRadius: "8px",
	    padding: "12px",
	    background: CARD_BG,
	    display: "flex",
	    flexDirection: "column",
	    gap: "10px"
	  },
	  planHead: { display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px" },
	  planTitle: { margin: 0, fontSize: "14px", fontWeight: 600 },
	  planSection: { borderTop: HAIRLINE, paddingTop: "10px", display: "flex", flexDirection: "column", gap: "6px" },
	  planSectionTitle: { margin: 0, fontSize: "13px", fontWeight: 600 },
	  planHint: { margin: 0, fontSize: "12px", color: MUTED },
	  planList: { margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: "8px" },
	  planItem: { border: HAIRLINE, borderRadius: "6px", padding: "8px 10px", display: "flex", flexDirection: "column", gap: "4px" },
	  planItemHead: { display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "8px" },
	  planName: { fontSize: "13px", fontWeight: 600 },
	  planMeta: { fontSize: "12px", color: MUTED },
	  planVersions: { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "12px", color: MUTED },
	  planReason: { margin: 0, fontSize: "12px" },
	  planCommandRow: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" },
	  planCode: {
	    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
	    fontSize: "12px",
	    padding: "3px 6px",
	    border: HAIRLINE,
	    borderRadius: "4px",
	    overflowWrap: "anywhere"
	  },
	  planWarn: {
	    border: `1px solid ${WARN_COLOR}`,
	    borderRadius: "6px",
	    padding: "8px 10px",
	    color: WARN_COLOR,
	    fontSize: "12px",
	    margin: 0
	  },
	  planVerify: { margin: 0, fontSize: "12px", color: MUTED },
	  footer: { color: MUTED, fontSize: "12px", margin: 0, borderTop: HAIRLINE, paddingTop: "8px" },
	  empty: { color: MUTED, margin: 0 },
	  // Visually hidden live region: it only exists so phase changes (and one-shot
	  // notices) are announced; the 1 s wait ticker never writes here.
	  summaryButton: {
	    flex: "1 1 110px",
	    border: HAIRLINE,
	    borderRadius: "6px",
	    padding: "8px 10px",
	    display: "flex",
	    flexDirection: "column",
	    gap: "2px",
	    textAlign: "left",
	    font: "inherit",
	    color: "inherit",
	    background: "transparent",
	    cursor: "pointer"
	  },
	  summaryCellActive: {
	    border: "1px solid var(--dsw-alias-brand-primary, #2563eb)",
	    color: "var(--dsw-alias-brand-primary, #2563eb)",
	    background: "var(--dsw-alias-bg-layer-2, transparent)"
	  },
	  filterNote: {
	    display: "flex",
	    flexWrap: "wrap",
	    alignItems: "center",
	    gap: "10px",
	    margin: 0,
	    color: MUTED,
	    fontSize: "12px",
	    border: HAIRLINE,
	    borderRadius: "6px",
	    padding: "8px 12px"
	  },
	  emptyState: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px" },
	  copyFeedback: { margin: 0, fontSize: "12px", color: "var(--dsw-alias-state-success-primary, #047857)" },
	  copyFeedbackError: { margin: 0, fontSize: "12px", color: DANGER_COLOR },
	  copyPanel: {
	    border: HAIRLINE,
	    borderRadius: "6px",
	    padding: "10px 12px",
	    display: "flex",
	    flexDirection: "column",
	    gap: "8px"
	  },
	  copyHint: { margin: 0, fontSize: "12px", color: MUTED },
	  copyArea: {
	    width: "100%",
	    boxSizing: "border-box",
	    minHeight: "160px",
	    resize: "vertical",
	    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
	    fontSize: "12px",
	    lineHeight: 1.5,
	    border: HAIRLINE,
	    borderRadius: "6px",
	    padding: "8px",
	    background: "transparent",
	    color: "inherit"
	  },
	  copyActions: { display: "flex", flexWrap: "wrap", gap: "8px" },
	  copyPrimary: {
	    padding: "6px 14px",
	    borderRadius: "6px",
	    border: "1px solid var(--dsw-alias-brand-primary, #2563eb)",
	    background: "transparent",
	    color: "var(--dsw-alias-brand-primary, #2563eb)",
	    fontSize: "13px",
	    fontFamily: "inherit",
	    cursor: "pointer"
	  },
	  srOnly: {
	    position: "absolute",
	    width: "1px",
	    height: "1px",
	    padding: 0,
	    margin: "-1px",
	    overflow: "hidden",
	    clip: "rect(0 0 0 0)",
	    whiteSpace: "nowrap",
	    border: 0
	  }
	};
	function displayVersion(value, t) {
	  if (typeof value === "string" && value) return value;
	  if (typeof value === "number" && Number.isFinite(value)) return String(value);
	  return t("format.valueUnknown");
	}
	function noteText(value) {
	  if (typeof value === "string" && value) return value;
	  if (typeof value === "number" && Number.isFinite(value)) return String(value);
	  return null;
	}
	function Tag({ label, tone }) {
	  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { ...S.tag, color: TONES[tone] || "inherit" }, children: label });
	}
	function Field({ label, value }) {
	  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { style: S.field, children: [
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.fieldLabel, children: label }),
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.fieldValue, children: value })
	  ] });
	}
	function ImpactBlock({ impact, t }) {
	  if (!impact.checked) return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.impactScope, children: t("panel.impact.unchecked") });
	  const { counts } = impact;
	  const hasConflict = impact.entries.some((entry) => entry.tone === "conflict");
	  const summary = `${t("panel.impact.summary", { dependents: counts.dependents, indirect: counts.indirect })}${counts.uncertain ? t("panel.impact.summaryUncertain", { uncertain: counts.uncertain }) : ""}`;
	  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { children: [
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.impactScope, children: t("panel.impact.checked", { scope: impact.scope || t("panel.impact.scopeUnknown") }) }),
	    impact.hasEntries ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("details", { style: S.details, open: hasConflict, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("summary", { style: S.detailsSummary, children: summary }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("ul", { style: S.list, children: impact.entries.map((entry, index) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	        "li",
	        {
	          style: entry.tone === "conflict" ? { color: TONES.blocked } : entry.tone === "uncertain" ? { color: TONES.review } : void 0,
	          children: entry.text
	        },
	        `${index}-${entry.text}`
	      )) })
	    ] }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.impactNone, children: t("panel.impact.none") })
	  ] });
	}
	function commandInfo(item, t) {
	  const tool = item && typeof item === "object" ? item : {};
	  const command = noteText(tool.upgrade_cmd);
	  const anomaly = candidateBelowCurrent(tool);
	  const recommendationTone = recommendationFor(tool, KIND_TOOL, t)[1];
	  const showCommand = Boolean(command) && tool.outdated === true && !anomaly && recommendationTone !== "blocked";
	  return { command, showCommand };
	}
	function ToolCard({ item, kind, t }) {
	  const tool = item && typeof item === "object" ? item : {};
	  const [status, tone] = statusFor(tool, kind, t);
	  const [recommendation, recommendationTone, explanation] = recommendationFor(tool, kind, t);
	  const impact = impactView(tool, t);
	  const anomaly = candidateBelowCurrent(tool);
	  const name = noteText(tool.name) || t("panel.card.unknownTool");
	  const latest = displayVersion(tool.latest, t);
	  const { command, showCommand } = commandInfo(tool, t);
	  const note = noteText(tool.note);
	  const versionLineNote = noteText(tool.version_line_anomaly);
	  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("article", { style: S.card, children: [
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.cardHead, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.identity, children: [
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.kind, children: kindLabel(kind, t) }),
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h4", { style: S.name, children: name })
	      ] }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Tag, { label: status, tone })
	    ] }),
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.versions, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Field, { label: t("panel.card.current"), value: displayVersion(tool.current, t) }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Field, { label: t("panel.card.latest"), value: latest })
	    ] }),
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { ...S.recommendation, color: TONES[recommendationTone] || "inherit" }, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.recommendationLabel, children: t("panel.card.advice", { label: recommendation }) }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.advice, children: explanation })
	    ] }),
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ImpactBlock, { impact, t }),
	    anomaly ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.note, children: t("panel.card.repoCandidate", { value: latest }) }) : null,
	    versionLineNote ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.note, children: t("panel.card.versionLineNote", { value: versionLineNote }) }) : null,
	    note ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.note, children: note }) : null,
	    showCommand ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.command, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.fieldLabel, children: t("panel.card.manualCommand") }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("code", { style: S.code, children: command })
	    ] }) : null
	  ] });
	}
	function rowKeyFor(blockKey, kind, item, index) {
	  const name = item && typeof item === "object" && typeof item.name === "string" && item.name ? item.name : `#${index}`;
	  return `${blockKey}|${kind}|${name}`;
	}
	function ToolRow({ item, kind, expanded, onToggle, onCopyCommand, t }) {
	  const tool = item && typeof item === "object" ? item : {};
	  const [status, tone] = statusFor(tool, kind, t);
	  const [recommendation, recommendationTone, explanation] = recommendationFor(tool, kind, t);
	  const impact = impactView(tool, t);
	  const anomaly = candidateBelowCurrent(tool);
	  const name = noteText(tool.name) || t("panel.card.unknownTool");
	  const { command, showCommand } = kind === KIND_TOOL ? commandInfo(tool, t) : { command: null, showCommand: false };
	  const note = noteText(tool.note);
	  const versionLineNote = noteText(tool.version_line_anomaly);
	  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("article", { style: S.row, "data-dsh-cli-doctor-row": kind, "data-dsh-cli-doctor-key": rowKeyFor("", kind, tool, 0).slice(3), children: [
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.rowMain, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.kind, children: kindLabel(kind, t) }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h4", { style: S.rowName, children: name }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.rowVersions, children: `${displayVersion(tool.current, t)} → ${displayVersion(tool.latest, t)}` }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Tag, { label: status, tone }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { ...S.rowRec, color: TONES[recommendationTone] || "inherit" }, children: recommendation }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { style: S.rowActions, children: [
	        showCommand ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	          "button",
	          {
	            type: "button",
	            style: S.linkButton,
	            onClick: () => onCopyCommand(command),
	            "aria-label": t("panel.row.copyCommandAria", { name }),
	            children: t("panel.row.copyCommand")
	          }
	        ) : null,
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	          "button",
	          {
	            type: "button",
	            style: S.linkButton,
	            "aria-expanded": expanded ? "true" : "false",
	            onClick: onToggle,
	            children: expanded ? t("panel.row.collapse") : t("panel.row.expand")
	          }
	        )
	      ] })
	    ] }),
	    expanded ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.rowDetail, "data-dsh-cli-doctor-detail": "", children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: { ...S.recommendation, color: TONES[recommendationTone] || "inherit" }, children: [
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.recommendationLabel, children: t("panel.card.advice", { label: recommendation }) }),
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.advice, children: explanation })
	      ] }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ImpactBlock, { impact, t }),
	      anomaly ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.note, children: t("panel.card.repoCandidate", { value: displayVersion(tool.latest, t) }) }) : null,
	      versionLineNote ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.note, children: t("panel.card.versionLineNote", { value: versionLineNote }) }) : null,
	      note ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.note, children: note }) : null,
	      showCommand ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.command, children: [
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.fieldLabel, children: t("panel.card.manualCommand") }),
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("code", { style: S.code, children: command })
	      ] }) : null
	    ] }) : null
	  ] });
	}
	function Toolbar({ toolbar, actions, searchRef, running, t }) {
	  const filterCount = toolbar.ecosystems.length + toolbar.statuses.length + (toolbar.onlyActionable ? 1 : 0) + (toolbar.searchQuery.trim() ? 1 : 0) + (toolbar.includeDependencies ? 0 : 1);
	  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.toolbar, "data-dsh-cli-doctor-toolbar": "", "data-dsh-cli-doctor-search-value": toolbar.searchInput, role: "group", "aria-label": t("panel.toolbar.aria"), children: [
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.toolbarRow, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	        "input",
	        {
	          ref: searchRef,
	          type: "search",
	          value: toolbar.searchInput,
	          onInput: (event) => actions.onSearchInput(event.target.value),
	          placeholder: t("panel.toolbar.searchPlaceholder"),
	          "aria-label": t("panel.toolbar.searchAria"),
	          style: S.search,
	          "data-dsh-cli-doctor-search": ""
	        }
	      ),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	        "button",
	        {
	          type: "button",
	          "aria-pressed": toolbar.onlyActionable ? "true" : "false",
	          style: toolbar.onlyActionable ? { ...S.chip, ...S.chipActive } : S.chip,
	          onClick: actions.onToggleActionable,
	          children: t("panel.toolbar.onlyActionable")
	        }
	      ),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	        "button",
	        {
	          type: "button",
	          "aria-pressed": toolbar.includeDependencies ? "true" : "false",
	          style: toolbar.includeDependencies ? { ...S.chip, ...S.chipActive } : S.chip,
	          onClick: actions.onToggleDependencies,
	          children: t("panel.toolbar.depLayer")
	        }
	      ),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.toolbarLabel, children: t("panel.toolbar.sort") }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("select", { value: toolbar.sortBy, onChange: (event) => actions.onSort(event.target.value), "aria-label": t("panel.toolbar.sortAria"), style: S.select, children: [
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: "severity", children: t("panel.toolbar.sortSeverity") }),
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: "name", children: t("panel.toolbar.sortName") })
	      ] }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.toolbarLabel, children: t("panel.toolbar.density") }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	        "button",
	        {
	          type: "button",
	          "aria-pressed": toolbar.density === "compact" ? "true" : "false",
	          style: toolbar.density === "compact" ? { ...S.chip, ...S.chipActive } : S.chip,
	          onClick: () => actions.onDensity("compact"),
	          children: t("panel.toolbar.densityCompact")
	        }
	      ),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	        "button",
	        {
	          type: "button",
	          "aria-pressed": toolbar.density === "standard" ? "true" : "false",
	          style: toolbar.density === "standard" ? { ...S.chip, ...S.chipActive } : S.chip,
	          onClick: () => actions.onDensity("standard"),
	          children: t("panel.toolbar.densityStandard")
	        }
	      ),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", style: S.button, onClick: actions.onCopyAllCommands, children: t("panel.toolbar.copyAll") }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	        "button",
	        {
	          type: "button",
	          style: running ? { ...S.button, ...S.buttonBusy } : S.button,
	          onClick: actions.onFastCheck,
	          disabled: running,
	          title: t("panel.toolbar.fastTitle"),
	          children: t("panel.toolbar.fast")
	        }
	      )
	    ] }),
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.toolbarRow, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.toolbarLabel, children: t("panel.toolbar.ecosystem") }),
	      MANAGERS.map((spec) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	        "button",
	        {
	          type: "button",
	          "aria-pressed": toolbar.ecosystems.includes(spec.key) ? "true" : "false",
	          style: toolbar.ecosystems.includes(spec.key) ? { ...S.chip, ...S.chipActive } : S.chip,
	          onClick: () => actions.onToggleEcosystem(spec.key),
	          children: managerTitle(spec.key, t)
	        },
	        spec.key
	      )),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.toolbarLabel, children: t("panel.toolbar.status") }),
	      STATUS_FILTER_FIELDS.map(([field]) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	        "button",
	        {
	          type: "button",
	          "aria-pressed": toolbar.statuses.includes(field) ? "true" : "false",
	          style: toolbar.statuses.includes(field) ? { ...S.chip, ...S.chipActive } : S.chip,
	          onClick: () => actions.onToggleStatus(field),
	          children: summaryLabel(field, t)
	        },
	        field
	      )),
	      filterCount > 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", style: S.button, onClick: actions.onClearFilters, children: t("panel.filter.clear") }) : null
	    ] })
	  ] });
	}
	function HistoryDiff({ diff, t }) {
	  if (!diff) return null;
	  const chips = [];
	  if (diff.newUpdates > 0) chips.push({ key: "newUpdates", tone: S.diffUp, text: t("panel.diff.newUpdates", { count: diff.newUpdates }) });
	  if (diff.resolvedUpdates > 0) chips.push({ key: "resolvedUpdates", tone: S.diffDown, text: t("panel.diff.resolvedUpdates", { count: diff.resolvedUpdates }) });
	  if (diff.newConflicts > 0) chips.push({ key: "newConflicts", tone: S.diffUp, text: t("panel.diff.newConflicts", { count: diff.newConflicts }) });
	  if (diff.resolvedConflicts > 0) chips.push({ key: "resolvedConflicts", tone: S.diffDown, text: t("panel.diff.resolvedConflicts", { count: diff.resolvedConflicts }) });
	  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.diffBox, "data-dsh-cli-doctor-diff": "", role: "status", children: [
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.diffTitle, children: `${t("panel.diff.title")}${diff.previousCheckedAt ? t("panel.diff.previous", { age: relativeTime(diff.previousCheckedAt, Date.now(), t) }) : ""}` }),
	    chips.length ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: S.diffChips, children: chips.map((chip) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { ...S.diffChip, ...chip.tone }, children: chip.text }, chip.key)) }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.diffNote, children: t("panel.diff.unchanged") })
	  ] });
	}
	function SummaryBar({ counts, filter, onSelect, degradedCount = 0, t }) {
	  const hasRisk = DEP_RISK_FIELDS.some(([field]) => counts[field] > 0);
	  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: S.summary, role: "group", "aria-label": t("panel.summary.aria"), children: SUMMARY_FIELDS.map(([field]) => {
	      const active = field === "toolCount" ? filter === null : filter === field;
	      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
	        "button",
	        {
	          type: "button",
	          "aria-pressed": active ? "true" : "false",
	          style: active ? { ...S.summaryButton, ...S.summaryCellActive } : S.summaryButton,
	          onClick: () => onSelect(field),
	          children: [
	            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("strong", { style: S.summaryValue, children: counts[field] }),
	            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.summaryLabel, children: summaryLabel(field, t) })
	          ]
	        },
	        field
	      );
	    }) }),
	    hasRisk ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.riskBar, children: [
	      DEP_RISK_FIELDS.filter(([field]) => counts[field] > 0).map(([field]) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.riskCell, children: [
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("strong", { style: S.riskValue, children: counts[field] }),
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: depRiskLabel(field, t) })
	      ] }, field)),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.riskNote, children: t("panel.risk.note") }),
	      degradedCount > 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.riskAnnot, "data-dsh-cli-doctor-degraded-risk": "", children: t("panel.risk.degraded") }) : null
	    ] }) : null,
	    degradedCount > 0 && !hasRisk ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.riskAnnot, "data-dsh-cli-doctor-degraded-risk": "", children: t("panel.risk.degradedAlone") }) : null
	  ] });
	}
	function EcosystemBlock({ block, filterActive, degradedEntries = [], density, expandedKeys, onToggleRow, onCopyCommand, t }) {
	  const compact = density !== "standard";
	  const renderEntry = (item, kind, index) => {
	    const key = rowKeyFor(block.key, kind, item, index);
	    if (!compact) return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ToolCard, { item, kind, t }, key);
	    return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	      ToolRow,
	      {
	        item,
	        kind,
	        expanded: expandedKeys.includes(key),
	        onToggle: () => onToggleRow(key),
	        onCopyCommand,
	        t
	      },
	      key
	    );
	  };
	  const depLayerLabel = t("panel.block.depLayer", { count: block.deps.length });
	  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("section", { style: S.section, children: [
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.sectionHead, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h3", { style: S.sectionTitle, children: block.title }),
	      filterActive ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.sectionCount, children: t("panel.block.matchCount", { matched: block.tools.length, total: block.totalToolCount }) }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.sectionCount, children: block.deps.length ? t("panel.block.countsWithDeps", { tools: block.tools.length, deps: block.deps.length }) : t("panel.block.counts", { tools: block.tools.length }) }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { ...S.sectionCount, color: "inherit" }, children: t("panel.block.updates", { count: block.updateCount }) }),
	      degradedEntries.length ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	        "span",
	        {
	          style: S.degradedTag,
	          "data-dsh-cli-doctor-degraded-block": block.key,
	          title: degradedEntries.map((entry) => t("panel.degraded.entryNoDetail", {
	            manager: degradedManagerLabel(entry.manager, t),
	            reason: entry.reasonLabel
	          })).join(t("panel.skippedSeparator")),
	          children: t("panel.degraded.blockTag", { count: degradedEntries.length })
	        }
	      ) : null
	    ] }),
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.layerLabel, children: t("panel.block.toolLayer") }),
	    block.tools.length ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: S.cards, children: block.tools.map((item, index) => renderEntry(item, KIND_TOOL, index)) }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.empty, children: t("panel.block.noTools") }),
	    block.deps.length ? compact ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.layerLabel, children: depLayerLabel }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: S.cards, children: block.deps.map((item, index) => renderEntry(item, KIND_DEP, index)) })
	    ] }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("details", { style: S.deps, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("summary", { style: S.detailsSummary, children: depLayerLabel }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { ...S.cards, marginTop: "8px" }, children: block.deps.map((item, index) => renderEntry(item, KIND_DEP, index)) })
	    ] }) : null
	  ] });
	}
	function ModeNote({ mode, t }) {
	  const caveat = modeCaveat(mode, t);
	  if (!caveat) return null;
	  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.modeNote, children: caveat });
	}
	function DecisionBrief({ plan, open, onToggle, t }) {
	  if (!plan) return null;
	  const primary = PLAN_BUCKETS.includes(plan.primary) ? plan.primary : "done";
	  const count = primary === "done" ? 0 : plan.counts[primary];
	  const present = PLAN_BUCKETS.filter((bucket) => plan.counts[bucket] > 0);
	  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.brief, "data-dsh-cli-doctor-brief": "", role: "region", "aria-label": t("plan.brief.title"), children: [
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.briefMain, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.briefEyebrow, children: t("plan.brief.title") }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { role: "heading", "aria-level": "3", style: S.briefHeadline, children: t(`plan.brief.headline.${primary}`, { count }) }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.briefDetail, children: t(`plan.brief.detail.${primary}`) }),
	      present.length ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("ul", { style: S.briefChips, children: present.map((bucket) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("li", { style: S.briefChip, "data-dsh-cli-doctor-brief-chip": bucket, children: `${t(`plan.brief.${bucket}`)} ${plan.counts[bucket]}` }, bucket)) }) : null
	    ] }),
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: S.briefActions, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	      "button",
	      {
	        type: "button",
	        style: S.copyPrimary,
	        "aria-expanded": open ? "true" : "false",
	        onClick: onToggle,
	        children: open ? t("plan.close") : t("plan.open")
	      }
	    ) })
	  ] });
	}
	function ActionPlanEntry({ entry, bucket, t, onCopyCommand }) {
	  const tone = TONES[entry.recommendationTone] || "inherit";
	  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("li", { style: S.planItem, "data-dsh-cli-doctor-plan-entry": bucket, "data-dsh-cli-doctor-plan-key": entry.key, children: [
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.planItemHead, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("strong", { style: S.planName, children: entry.name }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.planMeta, children: managerTitle(entry.manager, t) }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.planVersions, children: `${entry.current || t("report.value.unverified")} → ${entry.latest || t("report.value.targetUnknown")}` }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { ...S.planMeta, color: tone, fontWeight: 600 }, children: entry.recommendation })
	    ] }),
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: { ...S.planReason, color: tone }, children: entry.rationale }),
	    bucket === "safe" && entry.showCommand ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.planCommandRow, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("code", { style: S.planCode, children: entry.command }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	        "button",
	        {
	          type: "button",
	          style: S.linkButton,
	          onClick: () => onCopyCommand(entry.command),
	          "aria-label": t("panel.row.copyCommandAria", { name: entry.name }),
	          children: t("panel.row.copyCommand")
	        }
	      )
	    ] }) : null,
	    bucket === "safe" && !entry.showCommand ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.planMeta, children: t("plan.noCommand") }) : null
	  ] });
	}
	function ActionPlan({
	  plan,
	  open,
	  mode,
	  stale,
	  degradedCount = 0,
	  degradedRun,
	  onCopy,
	  onCopyCommand,
	  t
	}) {
	  if (!open) return null;
	  const sections = [
	    ["blocked", "plan.section.blocked", "plan.hint.blocked", "plan.empty.blocked"],
	    ["safe", "plan.section.safe", "plan.hint.safe", "plan.empty.safe"],
	    ["review", "plan.section.review", "plan.hint.review", "plan.empty.review"],
	    ["unknown", "plan.section.unknown", "plan.hint.unknown", "plan.empty.unknown"]
	  ];
	  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.plan, "data-dsh-cli-doctor-plan": "", role: "region", "aria-label": t("plan.title"), children: [
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.planHead, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { role: "heading", "aria-level": "3", style: S.planTitle, children: t("plan.title") }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", style: S.button, onClick: onCopy, children: t("plan.copy") })
	    ] }),
	    mode === "fast" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.planWarn, role: "note", children: t("plan.trust.fast") }) : null,
	    stale ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.planWarn, role: "note", children: t("plan.trust.stale") }) : null,
	    degradedCount > 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.planWarn, role: "note", children: t("plan.trust.degraded", { count: degradedCount }) }) : null,
	    degradedRun ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.planWarn, role: "note", children: t("plan.trust.degradedRun") }) : null,
	    plan.counts.total === 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.planHint, children: t("plan.emptyAll") }) : null,
	    sections.map(([bucket, titleKey, hintKey, emptyKey]) => {
	      const entries = plan.buckets[bucket];
	      return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.planSection, "data-dsh-cli-doctor-plan-section": bucket, children: [
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { role: "heading", "aria-level": "4", style: S.planSectionTitle, children: t("plan.section.withCount", { title: t(titleKey), count: entries.length }) }),
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.planHint, children: t(hintKey) }),
	        entries.length ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("ul", { style: S.planList, children: entries.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	          ActionPlanEntry,
	          {
	            entry,
	            bucket,
	            t,
	            onCopyCommand
	          },
	          entry.key
	        )) }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.planHint, children: t(emptyKey) })
	      ] }, bucket);
	    }),
	    plan.dependencyRiskCount > 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.planSection, "data-dsh-cli-doctor-plan-section": "dependencies", children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { role: "heading", "aria-level": "4", style: S.planSectionTitle, children: t("plan.section.dependencies") }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.planHint, children: t("plan.dependencies.summary", {
	        count: plan.dependencyRiskCount,
	        conflicts: plan.conflictCount,
	        uncertain: plan.uncertainCount
	      }) }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("ul", { style: S.planList, children: plan.dependencyRisks.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("li", { style: S.planHint, "data-dsh-cli-doctor-plan-dependency": entry.key, children: t("plan.dependencies.line", {
	        name: entry.name,
	        manager: managerTitle(entry.manager, t),
	        conflicts: entry.conflicts,
	        uncertain: entry.uncertain
	      }) }, entry.key)) })
	    ] }) : null,
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.planSection, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { role: "heading", "aria-level": "4", style: S.planSectionTitle, children: t("plan.section.verify") }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.planVerify, children: t("plan.verify.body") }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.planHint, children: t("plan.disclaimer") })
	    ] })
	  ] });
	}
	function CliDoctorPanel() {
	  const t = useTranslate();
	  const state2 = useStore();
	  const {
	    phase,
	    report,
	    checkedAt,
	    mode,
	    error,
	    waitedMs,
	    version,
	    bootstrapping,
	    bootstrapped,
	    bootError,
	    autoCheck,
	    autoStarted,
	    stale,
	    snapshotAgeMs,
	    ttlMs,
	    notice: notice2,
	    cancelling,
	    runReason,
	    summaryFilter,
	    degraded,
	    degradedCount,
	    degradedRun,
	    searchQuery,
	    ecosystems,
	    statuses,
	    includeDependencies,
	    sortBy,
	    density,
	    expandedKeys,
	    onlyActionable,
	    history,
	    planOpen
	  } = state2;
	  const [copyFeedback, setCopyFeedback] = (0, import_react4.useState)(null);
	  const [copyFallback, setCopyFallback] = (0, import_react4.useState)(null);
	  const [searchInput, setSearchInput] = (0, import_react4.useState)(state2.searchQuery || "");
	  const mountedRef = (0, import_react4.useRef)(true);
	  const searchRef = (0, import_react4.useRef)(null);
	  const searchStateRef = (0, import_react4.useRef)({ buffer: "", committed: "" });
	  (0, import_react4.useEffect)(() => {
	    void bootstrap();
	  }, []);
	  (0, import_react4.useEffect)(() => {
	    mountedRef.current = true;
	    return () => {
	      mountedRef.current = false;
	    };
	  }, []);
	  (0, import_react4.useEffect)(() => {
	    setSearchInput(state2.searchQuery || "");
	  }, [state2.searchQuery]);
	  (0, import_react4.useEffect)(() => {
	    if (searchInput === (state2.searchQuery || "")) return void 0;
	    const timer2 = setTimeout(() => setSearchQuery(searchInput), 150);
	    return () => clearTimeout(timer2);
	  }, [searchInput, state2.searchQuery]);
	  searchStateRef.current = { buffer: searchInput, committed: state2.searchQuery || "" };
	  (0, import_react4.useEffect)(() => {
	    if (typeof document === "undefined" || !document || typeof document.addEventListener !== "function") return void 0;
	    const onKeyDown = (event) => {
	      const target = event.target;
	      const tag = target && typeof target.tagName === "string" ? target.tagName.toUpperCase() : "";
	      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || Boolean(target && target.isContentEditable);
	      if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
	        event.preventDefault();
	        if (searchRef.current && typeof searchRef.current.focus === "function") searchRef.current.focus();
	        return;
	      }
	      if (event.key === "Escape") {
	        const { buffer, committed } = searchStateRef.current;
	        if (buffer || committed) {
	          setSearchInput("");
	          setSearchQuery("");
	        }
	      }
	    };
	    document.addEventListener("keydown", onKeyDown);
	    return () => document.removeEventListener("keydown", onKeyDown);
	  }, []);
	  (0, import_react4.useEffect)(() => {
	    if (!copyFeedback || copyFeedback.kind !== "ok") return void 0;
	    const timer2 = setTimeout(() => setCopyFeedback(null), COPY_FEEDBACK_MS);
	    return () => clearTimeout(timer2);
	  }, [copyFeedback]);
	  const counts = (0, import_react4.useMemo)(() => summarize(report, t), [report, t]);
	  const plan = (0, import_react4.useMemo)(() => buildActionPlan(report, t), [report, t]);
	  const skipped = (0, import_react4.useMemo)(() => skippedChecks(report), [report]);
	  const blocks = (0, import_react4.useMemo)(() => {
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
	  const filterLabel = (0, import_react4.useMemo)(() => SUMMARY_FIELDS.some(([field]) => field === summaryFilter) ? summaryLabel(summaryFilter, t) : null, [summaryFilter, t]);
	  const filterActive = Boolean(summaryFilter) || ecosystems.length > 0 || statuses.length > 0 || searchQuery.trim() !== "" || onlyActionable;
	  const degradedEntries = (0, import_react4.useMemo)(() => normalizeDegraded(degraded, t), [degraded, t]);
	  const degradedBanner = (0, import_react4.useMemo)(() => degradedBannerEntries(report, degradedEntries, t), [report, degradedEntries, t]);
	  const degradedByBlock = (0, import_react4.useMemo)(() => {
	    const map = {};
	    for (const block of counts.blocks) map[block.key] = degradedEntriesForBlock(degradedEntries, block);
	    return map;
	  }, [counts.blocks, degradedEntries]);
	  const degradedRunNotice = (0, import_react4.useMemo)(() => normalizeDegradedRun(degradedRun, t), [degradedRun, t]);
	  const diff = (0, import_react4.useMemo)(() => historyDiff(history, checkedAt), [history, checkedAt]);
	  const running = phase === "running";
	  const stateLabel = t(`panel.state.${STATE_IDS.includes(phase) ? phase : "idle"}`);
	  const effectiveCheckedAt = checkedAt || (report && typeof report.generated_at === "string" ? report.generated_at : null);
	  const ageMs = snapshotAgeMs !== null ? snapshotAgeMs : timestampAgeMs(effectiveCheckedAt);
	  const expired = Boolean(report) && (stale === true || isStale(ageMs, ttlMs));
	  const freshness = report ? `${t("panel.freshness.last", { age: relativeTime(effectiveCheckedAt, Date.now(), t) })}${expired ? t("panel.freshness.expiredSuffix") : ""}` : bootstrapping ? t("panel.freshness.loading") : t("panel.freshness.none");
	  const waitPrefix = t(`panel.run.${RUN_REASON_IDS.includes(runReason) ? runReason : "manual"}`);
	  const noticeText = notice2 ? notice2.kind === "cancelled" ? t("panel.notice.cancelledFull") : notice2.kind === "error" ? t("panel.notice.cancelFailed", { detail: notice2.detail || notice2.text }) : notice2.text : null;
	  const announcement = noticeText || t("panel.stateLine", { state: stateLabel });
	  const showAutoHint = !report && !running && bootstrapped && !bootError && phase === "idle";
	  const autoHintText = autoCheck ? autoStarted ? t("panel.autoHint.done") : t("panel.autoHint.first") : t("panel.autoHint.off");
	  const copyMeta = {
	    pluginVersion: version || BUILD_VERSION || null,
	    checkedAt,
	    mode,
	    elapsedMs: report && Number.isFinite(report.elapsed_ms) ? report.elapsed_ms : null,
	    stale: expired,
	    degraded,
	    now: Date.now(),
	    dict: t
	  };
	  const copyWithText = async (text, kind) => {
	    const result = await copyText(text);
	    if (!mountedRef.current) return result;
	    if (result.ok) {
	      setCopyFallback(null);
	      setCopyFeedback({ id: Date.now(), kind: "ok", message: t("copy.ok") });
	      return result;
	    }
	    const reason = result.reason === "unavailable" ? t("copy.unavailable") : `${t("copy.failed")}${result.message ? t("copy.failedDetail", { detail: result.message }) : ""}`;
	    setCopyFeedback({ id: Date.now(), kind: "error", message: reason });
	    setCopyFallback({ id: Date.now(), kind, text });
	    return result;
	  };
	  const onCopy = async (kind) => {
	    if (!report) return;
	    const text = kind === "json" ? buildJsonReport(report) : buildMarkdownReport(report, copyMeta);
	    await copyWithText(text, kind);
	  };
	  const onCopyPlan = () => {
	    if (!report) return;
	    const text = buildActionPlanMarkdown(report, {
	      ...copyMeta,
	      degradedRun: degradedRunNotice || null
	    });
	    void copyWithText(text, "plan");
	  };
	  const onCopyCommand = (command) => {
	    if (typeof command === "string" && command) void copyWithText(command, "command");
	  };
	  const onCopyAllCommands = () => {
	    const text = buildRecommendedCommands(report, t);
	    if (!text) {
	      setCopyFallback(null);
	      setCopyFeedback({ id: Date.now(), kind: "error", message: t("copy.noRecommended") });
	      return;
	    }
	    void copyWithText(text, "commands");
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
	      setSearchInput("");
	    },
	    onCopyAllCommands,
	    onFastCheck: () => {
	      void runCheck({ reason: "fast", mode: "fast", force: 1 });
	    }
	  };
	  const clearAllFilters = () => {
	    clearToolbarFilters();
	    setSummaryFilter("toolCount");
	    setSearchInput("");
	  };
	  const emptyFilterText = summaryFilter ? t("panel.filter.emptySummary", { label: filterLabel || summaryFilter }) : searchQuery.trim() ? t("panel.filter.emptySearch", { query: searchQuery.trim() }) : t("panel.filter.emptyGeneric");
	  const toolbarPayload = {
	    searchInput,
	    searchQuery,
	    ecosystems,
	    statuses,
	    includeDependencies,
	    sortBy,
	    density,
	    onlyActionable
	  };
	  const onPrimary = () => {
	    void runCheck({ reason: "manual", force: 1 });
	  };
	  const onCancel = () => {
	    void cancelCurrentCheck();
	  };
	  const onRetryBootstrap = () => {
	    void retryBootstrap();
	  };
	  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.root, "data-dsh-cli-doctor": "", children: [
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("header", { style: S.header, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.headerMain, children: [
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h2", { style: S.title, children: t("panel.title") }),
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.version, children: t("panel.version", { version: version || BUILD_VERSION || t("panel.versionUnknown") }) })
	      ] }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.headerActions, children: [
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.freshness, children: freshness }),
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: S.state, children: t("panel.stateLine", { state: stateLabel }) }),
	        report ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
	          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	            "button",
	            {
	              type: "button",
	              style: S.copyPrimary,
	              onClick: () => void onCopy("markdown"),
	              "aria-label": t("copy.markdownAria"),
	              children: t("copy.markdown")
	            }
	          ),
	          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	            "button",
	            {
	              type: "button",
	              style: S.button,
	              onClick: () => void onCopy("json"),
	              "aria-label": t("copy.jsonAria"),
	              children: t("copy.json")
	            }
	          ),
	          copyFeedback ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	            "span",
	            {
	              "data-dsh-cli-doctor-copy-feedback": "",
	              style: copyFeedback.kind === "ok" ? S.copyFeedback : S.copyFeedbackError,
	              role: "status",
	              "aria-live": "polite",
	              children: copyFeedback.message
	            }
	          ) : null
	        ] }) : null,
	        running ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	          "button",
	          {
	            type: "button",
	            style: cancelling ? { ...S.dangerButton, ...S.buttonBusy } : S.dangerButton,
	            onClick: onCancel,
	            disabled: cancelling,
	            children: cancelling ? t("panel.cancelling") : t("panel.cancel")
	          }
	        ) : null,
	        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	          "button",
	          {
	            type: "button",
	            style: running ? { ...S.button, ...S.buttonBusy } : S.button,
	            onClick: onPrimary,
	            disabled: running,
	            children: t("panel.primary")
	          }
	        )
	      ] }),
	      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { role: "status", "aria-live": "polite", "aria-atomic": "true", style: S.srOnly, children: announcement })
	    ] }),
	    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
	      "div",
	      {
	        style: S.body,
	        "data-dsh-cli-doctor-scroll": "",
	        "aria-busy": running ? "true" : "false",
	        children: [
	          bootError ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.warnBanner, role: "status", children: [
	            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: bootError.code === "boot" ? t("panel.bootError") : bootError.message }),
	            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", style: S.button, onClick: onRetryBootstrap, children: t("panel.retryConnect") })
	          ] }) : null,
	          running ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.progress, "aria-live": "off", children: `${t("panel.waitLine", { reason: waitPrefix, waited: formatDuration(waitedMs, t) })}${cancelling ? t("panel.cancellingSuffix") : ""}` }) : null,
	          noticeText ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: notice2.kind === "error" ? S.warnBanner : S.notice, role: "status", children: noticeText }) : null,
	          degradedRunNotice ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.degradedRun, role: "status", "data-dsh-cli-doctor-degraded-run": "", children: `${t("panel.degradedRun")}${degradedRunNotice.checkedAt ? t("panel.degradedRun.at", { age: relativeTime(degradedRunNotice.checkedAt, Date.now(), t) }) : ""}。` }) : null,
	          copyFallback ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.copyPanel, "data-dsh-cli-doctor-copy": "", children: [
	            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.copyHint, children: `${copyFeedback ? `${copyFeedback.message} ` : ""}${t("copy.fallbackHint", {
	              kind: COPY_KIND_IDS.includes(copyFallback.kind) ? t(`copy.kind.${copyFallback.kind}`) : t("copy.kind.text")
	            })}` }),
	            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	              "textarea",
	              {
	                style: S.copyArea,
	                readOnly: true,
	                value: copyFallback.text,
	                "aria-label": t("copy.fallbackAria"),
	                rows: 10,
	                onFocus: (event) => {
	                  try {
	                    event.currentTarget.select();
	                  } catch {
	                  }
	                }
	              }
	            ),
	            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: S.copyActions, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", style: S.button, onClick: () => setCopyFallback(null), children: t("copy.close") }) })
	          ] }) : null,
	          phase === "error" && error ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.alert, role: "alert", children: [
	            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: t("panel.errorPrefix", { message: errorMessage(error, t) }) }),
	            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", style: S.button, onClick: onPrimary, children: t("panel.retry") })
	          ] }) : null,
	          !report && bootstrapping ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.hint, children: t("panel.readingSnapshot") }) : null,
	          !report && !running && !bootstrapping && !bootstrapped ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.hint, children: t("panel.preparing") }) : null,
	          showAutoHint ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.hint, children: autoHintText }) : null,
	          report ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
	            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(SummaryBar, { counts, filter: summaryFilter, onSelect: setSummaryFilter, degradedCount, t }),
	            degradedCount > 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.degradedBanner, role: "status", "data-dsh-cli-doctor-degraded": "", children: [
	              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.degradedTitle, children: t("panel.degraded.title", { count: degradedCount }) }),
	              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.degradedNote, children: t("panel.degraded.note") }),
	              degradedBanner.length ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("ul", { style: S.degradedList, children: degradedBanner.map((entry, index) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("li", { children: entry.detail ? t("panel.degraded.entry", {
	                manager: degradedManagerLabel(entry.manager, t),
	                reason: entry.reasonLabel,
	                detail: entry.detail
	              }) : t("panel.degraded.entryNoDetail", {
	                manager: degradedManagerLabel(entry.manager, t),
	                reason: entry.reasonLabel
	              }) }, `${index}-${entry.manager}-${entry.reason}`)) }) : null
	            ] }) : null,
	            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	              DecisionBrief,
	              {
	                plan,
	                open: planOpen,
	                onToggle: () => setPlanOpen(!planOpen),
	                t
	              }
	            ),
	            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	              ActionPlan,
	              {
	                plan,
	                open: planOpen,
	                mode,
	                stale: expired,
	                degradedCount,
	                degradedRun: degradedRunNotice,
	                onCopy: onCopyPlan,
	                onCopyCommand,
	                t
	              }
	            ),
	            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Toolbar, { toolbar: toolbarPayload, actions: toolbarActions, searchRef, running, t }),
	            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ModeNote, { mode, t }),
	            expired ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.expired, role: "status", children: t("panel.expired", { age: relativeTime(effectiveCheckedAt, Date.now(), t) }) }) : null,
	            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("p", { style: S.meta, children: [
	              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: t("panel.meta.generated", { value: formatTimestamp(report.generated_at, t) }) }),
	              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: t("panel.meta.scope", { value: formatScope(report, t) }) }),
	              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: t("panel.meta.elapsed", { value: formatDuration(report.elapsed_ms, t) }) }),
	              modeLabel(mode, t) ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: t("panel.meta.mode", { value: modeLabel(mode, t) }) }) : null,
	              checkedAt ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: t("panel.meta.checkedAt", { value: formatTimestamp(checkedAt, t), age: relativeTime(checkedAt, Date.now(), t) }) }) : null
	            ] }),
	            skipped.length ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.skipped, children: t("panel.skipped", { items: skipped.join(t("panel.skippedSeparator")) }) }) : null,
	            summaryFilter ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.filterNote, role: "status", children: [
	              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: t("panel.filter.active", { label: filterLabel || summaryFilter }) }),
	              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", style: S.button, onClick: () => setSummaryFilter(summaryFilter), children: t("panel.filter.clear") })
	            ] }) : null,
	            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(HistoryDiff, { diff, t }),
	            blocks.length ? blocks.map((block) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
	              EcosystemBlock,
	              {
	                block,
	                filterActive,
	                degradedEntries: degradedByBlock[block.key] || [],
	                density,
	                expandedKeys,
	                onToggleRow: toggleExpanded,
	                onCopyCommand,
	                t
	              },
	              block.key
	            )) : /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { style: S.emptyState, children: [
	              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.empty, children: filterActive ? emptyFilterText : t("panel.filter.noTools") }),
	              filterActive ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", style: S.button, onClick: clearAllFilters, children: t("panel.filter.clear") }) : null
	            ] }),
	            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { style: S.footer, children: t("panel.footer") })
	          ] }) : null
	        ]
	      }
	    )
	  ] });
	}

	// src/client/overlay.jsx
	var import_react5 = require("react");
	var import_jsx_runtime3 = require("react/jsx-runtime");
	var OVERLAY_SEAT = "shell.overlay";
	var OVERLAY_ID = "cli-doctor.notify";
	var OVERLAY_ORDER = 60;
	var OVERLAY_LABEL = "CLI Doctor 通知";
	var AUTO_DISMISS_MS = 2e4;
	var OVERLAY_TEXT = {
	  summary: "诊断完成",
	  count: (count) => `${count} 项有可用更新`,
	  open: "查看看板",
	  dismiss: "忽略"
	};
	var DEFAULT_CLOCK = {
	  setTimeout: (callback, delay) => setTimeout(callback, delay),
	  clearTimeout: (handle) => clearTimeout(handle)
	};
	var clock = DEFAULT_CLOCK;
	var notice = null;
	var timer = null;
	var sequence = 0;
	var listeners3 = /* @__PURE__ */ new Set();
	function setNoticeClock(next) {
	  clock = next && typeof next.setTimeout === "function" && typeof next.clearTimeout === "function" ? next : DEFAULT_CLOCK;
	  return clock;
	}
	function getNotice() {
	  return notice;
	}
	function subscribeNotice(listener) {
	  if (typeof listener !== "function") return () => {
	  };
	  listeners3.add(listener);
	  return () => listeners3.delete(listener);
	}
	function emit() {
	  for (const listener of [...listeners3]) {
	    try {
	      listener();
	    } catch {
	    }
	  }
	}
	function clearTimer() {
	  if (timer === null) return;
	  try {
	    clock.clearTimeout(timer);
	  } catch {
	  }
	  timer = null;
	}
	function showNotice(candidate) {
	  if (!candidate || typeof candidate !== "object") return null;
	  sequence += 1;
	  notice = {
	    id: sequence,
	    count: candidate.count,
	    checkedAt: typeof candidate.checkedAt === "string" && candidate.checkedAt ? candidate.checkedAt : null,
	    mode: typeof candidate.mode === "string" && candidate.mode ? candidate.mode : null
	  };
	  clearTimer();
	  timer = clock.setTimeout(() => {
	    timer = null;
	    dismissNotice();
	  }, AUTO_DISMISS_MS);
	  if (timer && typeof timer.unref === "function") timer.unref();
	  emit();
	  return notice;
	}
	function dismissNotice() {
	  const had = notice !== null;
	  clearTimer();
	  notice = null;
	  if (had) emit();
	  return had;
	}
	function resetNotice() {
	  clearTimer();
	  notice = null;
	  emit();
	}
	function actionableCount(state2) {
	  const record = state2 && typeof state2 === "object" ? state2 : null;
	  const report = record && record.report;
	  if (!report || typeof report !== "object" || Array.isArray(report)) return 0;
	  try {
	    const count = Number(summarize(report).updateCount);
	    return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
	  } catch {
	    return 0;
	  }
	}
	function completionNotice(previous, next) {
	  if (!previous || typeof previous !== "object" || !next || typeof next !== "object") return null;
	  if (previous.phase !== "running" || next.phase !== "done") return null;
	  if (next.mode === "fast") return null;
	  const count = actionableCount(next);
	  if (count <= 0) return null;
	  return {
	    count,
	    checkedAt: typeof next.checkedAt === "string" && next.checkedAt ? next.checkedAt : null,
	    mode: typeof next.mode === "string" && next.mode ? next.mode : null
	  };
	}
	function watchCompletions(store2) {
	  if (!store2 || typeof store2.getState !== "function" || typeof store2.subscribe !== "function") return () => {
	  };
	  let previous = store2.getState();
	  return store2.subscribe(() => {
	    const next = store2.getState();
	    const candidate = completionNotice(previous, next);
	    previous = next;
	    if (candidate) showNotice(candidate);
	  });
	}
	var openPanelHandler = null;
	function setOpenPanelHandler(handler) {
	  openPanelHandler = typeof handler === "function" ? handler : null;
	}
	function requestOpenPanel() {
	  if (!openPanelHandler) return false;
	  try {
	    return openPanelHandler() !== false;
	  } catch {
	    return false;
	  }
	}
	var CARD_STYLE = {
	  position: "fixed",
	  top: "40px",
	  left: "50%",
	  transform: "translateX(-50%)",
	  zIndex: 1100,
	  display: "flex",
	  alignItems: "center",
	  gap: "12px",
	  maxWidth: "min(640px, calc(100vw - 48px))",
	  padding: "12px 16px",
	  borderRadius: "var(--dsw-radius-lg, 12px)",
	  border: "1px solid var(--dsw-alias-border-l1, transparent)",
	  background: "var(--dsw-alias-toast-bg, var(--dsw-alias-bg-layer-2, transparent))",
	  color: "var(--dsw-alias-toast-label, var(--dsw-alias-label-primary, inherit))",
	  boxShadow: "var(--dsw-shadow-lv3, none)",
	  fontFamily: "inherit",
	  fontSize: "14px",
	  lineHeight: "22px",
	  pointerEvents: "auto"
	};
	var TEXT_STYLE = { minWidth: 0 };
	var ACTIONS_STYLE = { display: "inline-flex", alignItems: "center", gap: "8px", flex: "none" };
	var BUTTON_STYLE = {
	  padding: "4px 10px",
	  borderRadius: "var(--dsw-radius-sm, 6px)",
	  fontFamily: "inherit",
	  fontSize: "13px",
	  lineHeight: "18px",
	  cursor: "pointer",
	  pointerEvents: "auto"
	};
	var PRIMARY_BUTTON_STYLE = {
	  ...BUTTON_STYLE,
	  border: "1px solid var(--dsw-alias-brand-primary, #2563eb)",
	  color: "var(--dsw-alias-brand-primary, #2563eb)",
	  background: "var(--dsw-alias-bg-layer-2, transparent)"
	};
	var QUIET_BUTTON_STYLE = {
	  ...BUTTON_STYLE,
	  border: "1px solid var(--dsw-alias-border-l2, transparent)",
	  color: "var(--dsw-alias-label-secondary, inherit)",
	  background: "transparent"
	};
	function CliDoctorOverlay() {
	  const t = useTranslate();
	  const [current, setCurrent] = (0, import_react5.useState)(getNotice);
	  (0, import_react5.useEffect)(() => subscribeNotice(() => setCurrent(getNotice())), []);
	  if (!current) return null;
	  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
	    "div",
	    {
	      "data-dsh-cli-doctor-overlay": "notice",
	      "data-window-drag-exclude": "true",
	      role: "status",
	      "aria-live": "polite",
	      style: CARD_STYLE,
	      children: [
	        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { style: TEXT_STYLE, children: [
	          t("overlay.summary"),
	          " · ",
	          t("overlay.count", { count: current.count })
	        ] }),
	        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { style: ACTIONS_STYLE, children: [
	          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
	            "button",
	            {
	              type: "button",
	              "data-dsh-cli-doctor-overlay-open": "",
	              style: PRIMARY_BUTTON_STYLE,
	              onClick: () => {
	                requestOpenPanel();
	                dismissNotice();
	              },
	              children: t("overlay.open")
	            }
	          ),
	          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
	            "button",
	            {
	              type: "button",
	              "data-dsh-cli-doctor-overlay-dismiss": "",
	              style: QUIET_BUTTON_STYLE,
	              onClick: () => {
	                dismissNotice();
	              },
	              children: t("overlay.dismiss")
	            }
	          )
	        ] })
	      ]
	    }
	  );
	}

	// src/client/config-page.jsx
	var import_react6 = require("react");
	var import_jsx_runtime4 = require("react/jsx-runtime");
	var CONFIG_SEAT = "plugins.row.config";
	var CONFIG_KEY = "dsh-cli-doctor#cli-doctor";
	var CONFIG_ENTRY_ID = "cli-doctor";
	var CONFIG_FIELDS = [
	  { key: "autoCheck", type: "boolean", fallback: true },
	  { key: "staleAfterHours", type: "number", fallback: 12, min: 0 },
	  { key: "keepHistory", type: "number", fallback: 20, min: 0 },
	  { key: "checkTimeoutMs", type: "number", fallback: 9e5, min: 0 },
	  { key: "pypiIndex", type: "string", fallback: "" },
	  { key: "pipTimeoutMs", type: "number", fallback: 9e4, min: 0 }
	];
	var activeForm = null;
	var formListeners = /* @__PURE__ */ new Set();
	function notifyForm() {
	  for (const listener of [...formListeners]) {
	    try {
	      listener();
	    } catch {
	    }
	  }
	}
	function setConfigForm(form) {
	  activeForm = form && typeof form === "object" && typeof form.getSnapshot === "function" ? form : null;
	  notifyForm();
	  return activeForm;
	}
	function getConfigForm() {
	  return activeForm;
	}
	function resetConfigForm() {
	  return setConfigForm(null);
	}
	function subscribeConfigForm(listener) {
	  if (typeof listener !== "function") return () => {
	  };
	  formListeners.add(listener);
	  return () => formListeners.delete(listener);
	}
	function resolveConfigForm(ctx) {
	  if (!ctx || typeof ctx.get !== "function") return null;
	  let forms = null;
	  try {
	    forms = ctx.get("configForms");
	  } catch {
	    return null;
	  }
	  if (!forms || typeof forms.get !== "function") return null;
	  try {
	    const form = forms.get(CONFIG_ENTRY_ID);
	    return form && typeof form.getSnapshot === "function" ? form : null;
	  } catch {
	    return null;
	  }
	}
	function asRecord3(value) {
	  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
	}
	function readConfigState(form, snapshotOverride) {
	  const record = asRecord3(form);
	  if (!record) {
	    return { form: null, snapshot: null, status: "unavailable", value: null, writable: false, revision: void 0, reason: "noForm" };
	  }
	  const snapshot = asRecord3(snapshotOverride) || asRecord3(typeof record.getSnapshot === "function" ? record.getSnapshot() : record.state) || {};
	  const status = typeof snapshot.status === "string" ? snapshot.status : "loading";
	  const value = asRecord3(snapshot.value);
	  const writable = snapshot.writable !== false;
	  const revision2 = typeof snapshot.revision === "number" && Number.isFinite(snapshot.revision) ? snapshot.revision : void 0;
	  let reason = null;
	  if (status === "loading") reason = "loading";
	  else if (status === "unavailable" || !value) reason = "unavailable";
	  else if (!writable) reason = "notWritable";
	  return { form: record, snapshot, status, value, writable, revision: revision2, reason };
	}
	function fieldValue(value, field) {
	  const record = asRecord3(value);
	  const raw = record ? record[field.key] : void 0;
	  if (field.type === "boolean") return typeof raw === "boolean" ? raw : field.fallback;
	  if (field.type === "number") {
	    const numeric = Number(raw);
	    return Number.isFinite(numeric) ? numeric : field.fallback;
	  }
	  return typeof raw === "string" ? raw : field.fallback;
	}
	function parseFieldInput(field, raw) {
	  if (field.type === "boolean") return { ok: true, value: raw === true || raw === "true" };
	  if (field.type === "number") {
	    const text = typeof raw === "number" ? String(raw) : String(raw ?? "").trim();
	    if (!text) return { ok: false };
	    const numeric = Number(text);
	    if (!Number.isFinite(numeric)) return { ok: false };
	    if (typeof field.min === "number" && numeric < field.min) return { ok: false };
	    return { ok: true, value: numeric };
	  }
	  return { ok: true, value: typeof raw === "string" ? raw : String(raw ?? "") };
	}
	function buildConfigOps(edits) {
	  const record = asRecord3(edits) || {};
	  const ops = [];
	  const invalid = [];
	  for (const field of CONFIG_FIELDS) {
	    if (!Object.prototype.hasOwnProperty.call(record, field.key)) continue;
	    const parsed = parseFieldInput(field, record[field.key]);
	    if (!parsed.ok) {
	      invalid.push(field.key);
	      continue;
	    }
	    ops.push({ op: "set", path: [field.key], value: parsed.value });
	  }
	  return invalid.length ? { ok: false, ops: [], invalid } : { ok: true, ops, invalid: [] };
	}
	async function saveConfigOps(form, ops, revision2) {
	  const record = asRecord3(form);
	  if (!record || !Array.isArray(ops) || !ops.length) return true;
	  try {
	    if (typeof record.mutate === "function") {
	      return await record.mutate(ops, revision2) === true;
	    }
	    if (typeof record.set === "function") {
	      let accepted = true;
	      for (const op of ops) {
	        const result = await record.set(op.path[0], op.value);
	        if (result !== true) accepted = false;
	      }
	      return accepted;
	    }
	    return false;
	  } catch {
	    return false;
	  }
	}
	var HAIRLINE2 = "1px solid var(--dsw-alias-border-l1, rgba(127,127,127,0.28))";
	var MUTED2 = "var(--dsw-alias-label-secondary, rgba(127,127,127,0.9))";
	var DANGER = "var(--dsw-alias-state-error-primary, #b91c1c)";
	var SUCCESS = "var(--dsw-alias-state-success-primary, #047857)";
	var S2 = {
	  page: {
	    display: "flex",
	    flexDirection: "column",
	    gap: "12px",
	    fontSize: "13px",
	    lineHeight: 1.55,
	    fontFamily: "inherit",
	    color: "var(--dsw-alias-label-primary, inherit)"
	  },
	  title: { margin: 0, fontSize: "14px", fontWeight: 600 },
	  summary: { margin: 0, color: MUTED2, fontSize: "12px" },
	  note: { margin: 0, color: MUTED2, fontSize: "12px" },
	  warn: { margin: 0, color: DANGER, fontSize: "12px" },
	  ok: { margin: 0, color: SUCCESS, fontSize: "12px" },
	  rows: { display: "flex", flexDirection: "column", gap: "10px" },
	  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", border: HAIRLINE2, borderRadius: "6px", padding: "8px 10px" },
	  rowText: { display: "flex", flexDirection: "column", gap: "2px", flex: "1 1 220px", minWidth: 0 },
	  label: { fontSize: "13px", fontWeight: 600 },
	  description: { margin: 0, color: MUTED2, fontSize: "12px" },
	  input: {
	    padding: "5px 8px",
	    borderRadius: "6px",
	    border: HAIRLINE2,
	    background: "transparent",
	    color: "inherit",
	    fontSize: "12px",
	    fontFamily: "inherit",
	    minWidth: "120px"
	  },
	  checkbox: { width: "16px", height: "16px", cursor: "pointer" },
	  actions: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" },
	  button: {
	    padding: "6px 14px",
	    borderRadius: "6px",
	    border: HAIRLINE2,
	    background: "transparent",
	    color: "inherit",
	    fontSize: "13px",
	    fontFamily: "inherit",
	    cursor: "pointer"
	  },
	  primary: {
	    padding: "6px 14px",
	    borderRadius: "6px",
	    border: "1px solid var(--dsw-alias-brand-primary, #2563eb)",
	    background: "transparent",
	    color: "var(--dsw-alias-brand-primary, #2563eb)",
	    fontSize: "13px",
	    fontFamily: "inherit",
	    cursor: "pointer"
	  },
	  disabled: { cursor: "progress", opacity: 0.65 }
	};
	function useFormSnapshot(form) {
	  const pair = (0, import_react6.useMemo)(() => ({
	    subscribe: (listener) => {
	      if (!form || typeof form.subscribe !== "function") return () => {
	      };
	      try {
	        return form.subscribe(listener) || (() => {
	        });
	      } catch {
	        return () => {
	        };
	      }
	    },
	    getSnapshot: () => {
	      if (!form) return null;
	      if (typeof form.getSnapshot === "function") {
	        try {
	          return form.getSnapshot();
	        } catch {
	          return null;
	        }
	      }
	      return form.state || null;
	    }
	  }), [form]);
	  if (typeof import_react6.useSyncExternalStore === "function") {
	    return (0, import_react6.useSyncExternalStore)(pair.subscribe, pair.getSnapshot, pair.getSnapshot);
	  }
	  const [snapshot, setSnapshot] = (0, import_react6.useState)(pair.getSnapshot);
	  (0, import_react6.useEffect)(() => pair.subscribe(() => setSnapshot(pair.getSnapshot())), [pair]);
	  return snapshot;
	}
	function FieldRow({ field, value, onChange, t, disabled }) {
	  const id = `cli-doctor-config-${field.key}`;
	  const label = t(`config.field.${field.key}`);
	  const description = t(`config.field.${field.key}.desc`);
	  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: S2.row, "data-dsh-cli-doctor-config-field": field.key, children: [
	    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: S2.rowText, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("label", { style: S2.label, htmlFor: id, children: label }),
	      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { style: S2.description, children: description })
	    ] }),
	    field.type === "boolean" ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
	      "input",
	      {
	        id,
	        type: "checkbox",
	        style: S2.checkbox,
	        checked: value === true,
	        disabled,
	        onChange: (event) => onChange(field.key, event.target.checked)
	      }
	    ) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
	      "input",
	      {
	        id,
	        type: field.type === "number" ? "number" : "text",
	        style: S2.input,
	        value: typeof value === "string" || typeof value === "number" ? String(value) : "",
	        disabled,
	        onChange: (event) => onChange(field.key, event.target.value)
	      }
	    )
	  ] });
	}
	function CliDoctorConfigPage(props) {
	  const t = useTranslate();
	  const ownerProps = props && typeof props === "object" ? props : {};
	  const view = ownerProps.view === "summary" ? "summary" : "page";
	  const [installed, setInstalled] = (0, import_react6.useState)(getConfigForm);
	  const form = installed || (ownerProps.form && typeof ownerProps.form === "object" ? ownerProps.form : null);
	  const snapshot = useFormSnapshot(form);
	  const state2 = readConfigState(form, snapshot);
	  const [edits, setEdits] = (0, import_react6.useState)({});
	  const [saving, setSaving] = (0, import_react6.useState)(false);
	  const [result, setResult] = (0, import_react6.useState)(null);
	  (0, import_react6.useEffect)(() => subscribeConfigForm(() => {
	    setInstalled(getConfigForm());
	    setEdits({});
	    setResult(null);
	  }), []);
	  if (view === "summary") return t("config.summary");
	  const reason = state2.reason;
	  if (reason) {
	    const message = reason === "loading" ? t("config.loading") : reason === "notWritable" ? t("config.notWritable") : reason === "noForm" ? t("config.noForm") : t("config.unavailable");
	    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: S2.page, "data-dsh-cli-doctor-config": "", "data-dsh-cli-doctor-config-readonly": reason, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("h3", { style: S2.title, children: t("config.title") }),
	      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { style: S2.summary, children: t("config.summary") }),
	      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { style: S2.note, role: "status", children: message }),
	      reason === "unavailable" ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { style: S2.note, children: t("config.noSchema") }) : null,
	      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { style: S2.note, children: t("config.readOnlyHint") })
	    ] });
	  }
	  const baseValue = state2.value;
	  const revision2 = state2.revision;
	  const staged = Object.keys(edits).length > 0;
	  const plan = buildConfigOps(edits);
	  const invalid = !plan.ok;
	  const onChange = (key, raw) => {
	    setResult(null);
	    setEdits((previous) => ({ ...previous, [key]: raw }));
	  };
	  const onDiscard = () => {
	    setEdits({});
	    setResult(null);
	  };
	  const onSave = async () => {
	    if (invalid || saving) return;
	    setSaving(true);
	    setResult(null);
	    const accepted = await saveConfigOps(form, plan.ops, revision2);
	    setSaving(false);
	    setResult(accepted ? "saved" : "failed");
	    if (accepted) setEdits({});
	  };
	  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: S2.page, "data-dsh-cli-doctor-config": "", children: [
	    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("h3", { style: S2.title, children: t("config.title") }),
	    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { style: S2.summary, children: t("config.summary") }),
	    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: S2.rows, children: CONFIG_FIELDS.map((field) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
	      FieldRow,
	      {
	        field,
	        t,
	        disabled: saving,
	        value: Object.prototype.hasOwnProperty.call(edits, field.key) ? edits[field.key] : fieldValue(baseValue, field),
	        onChange
	      },
	      field.key
	    )) }),
	    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: S2.actions, children: [
	      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
	        "button",
	        {
	          type: "button",
	          style: saving ? { ...S2.primary, ...S2.disabled } : S2.primary,
	          onClick: () => void onSave(),
	          disabled: saving || invalid || !staged,
	          "data-dsh-cli-doctor-config-save": "",
	          children: saving ? t("config.saving") : t("config.save")
	        }
	      ),
	      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
	        "button",
	        {
	          type: "button",
	          style: S2.button,
	          onClick: onDiscard,
	          disabled: saving || !staged,
	          "data-dsh-cli-doctor-config-discard": "",
	          children: t("config.discard")
	        }
	      ),
	      invalid ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: S2.warn, role: "status", children: t("config.invalid") }) : null,
	      result === "saved" ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: S2.ok, role: "status", children: t("config.saved") }) : null,
	      result === "failed" ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: S2.warn, role: "status", children: t("config.saveFailed") }) : null
	    ] })
	  ] });
	}

	// src/client/index.jsx
	var PANEL_ID = "cli-doctor";
	var PANEL_ORDER = 30;
	var PANEL_LABEL = "CLI Doctor";
	var inject = ["slots"];
	var MISSING_SLOTS = "cli-doctor: client slot service unavailable; panel not registered";
	var FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
	function warn(message) {
	  if (typeof console !== "undefined" && typeof console.warn === "function") console.warn(message);
	}
	function errorText3(error) {
	  return error && typeof error.message === "string" && error.message ? error.message : String(error);
	}
	function focusPanel() {
	  if (typeof document === "undefined" || typeof document.querySelector !== "function") return false;
	  let root = null;
	  try {
	    root = document.querySelector("[data-dsh-cli-doctor]");
	  } catch {
	    root = null;
	  }
	  if (!root) return false;
	  let target = root;
	  try {
	    target = root.querySelector(FOCUSABLE) || root;
	  } catch {
	    target = root;
	  }
	  try {
	    target.focus({ preventScroll: true });
	    return true;
	  } catch {
	    return false;
	  }
	}
	function openPanel(ctx) {
	  let selected = false;
	  try {
	    const layout = ctx && typeof ctx.get === "function" ? ctx.get("layout") : null;
	    if (layout && typeof layout.selectPanel === "function") {
	      layout.selectPanel(PANEL_ID);
	      selected = true;
	    }
	  } catch (error) {
	    warn(`cli-doctor: could not select the panel: ${errorText3(error)}`);
	  }
	  focusPanel();
	  return selected;
	}
	function wireLocale(ctx) {
	  const disposers = [];
	  let locale = null;
	  try {
	    locale = ctx && typeof ctx.get === "function" ? ctx.get("locale") : null;
	  } catch (error) {
	    warn(`cli-doctor: could not read the locale service: ${errorText3(error)}`);
	    locale = null;
	  }
	  if (!locale || typeof locale.register !== "function" || typeof locale.bind !== "function") {
	    return disposers;
	  }
	  const dictionaries = { zh: ZH, en: EN };
	  for (const id of LOCALE_IDS) {
	    try {
	      const dispose = locale.register(LOCALE_NAMESPACE, id, dictionaries[id]);
	      if (typeof dispose === "function") disposers.push(dispose);
	    } catch (error) {
	      warn(`cli-doctor: could not register the ${id} dictionary: ${errorText3(error)}`);
	    }
	  }
	  try {
	    const bound = locale.bind(LOCALE_NAMESPACE);
	    const translate = (key, params) => {
	      let value;
	      try {
	        value = bound(key, params);
	      } catch {
	        return zhTranslate(key, params);
	      }
	      return typeof value === "string" && value && value !== key ? value : zhTranslate(key, params);
	    };
	    setLocaleRuntime({ translate, face: locale });
	  } catch (error) {
	    warn(`cli-doctor: could not bind the locale namespace: ${errorText3(error)}`);
	    setLocaleRuntime(null);
	  }
	  return disposers;
	}
	function apply(ctx) {
	  const slots = ctx && ctx.slots;
	  if (!slots || typeof slots.inject !== "function" || typeof slots.register !== "function") {
	    warn(MISSING_SLOTS);
	    return () => {
	    };
	  }
	  const disposers = [];
	  let disposed = false;
	  let stopWatching = () => {
	  };
	  for (const dispose of wireLocale(ctx)) disposers.push(dispose);
	  const configForm = resolveConfigForm(ctx);
	  if (configForm) setConfigForm(configForm);
	  const disposeAll = () => {
	    if (disposed) return;
	    disposed = true;
	    for (const dispose of disposers.splice(0)) {
	      try {
	        if (typeof dispose === "function") dispose();
	      } catch (error) {
	        warn(`cli-doctor: disposal failed: ${errorText3(error)}`);
	      }
	    }
	    try {
	      stopWatching();
	    } catch (error) {
	      warn(`cli-doctor: could not release the completion watcher: ${errorText3(error)}`);
	    }
	    stopWatching = () => {
	    };
	    setOpenPanelHandler(null);
	    resetNotice();
	    resetStore();
	    resetConfigForm();
	    resetLocaleRuntime();
	  };
	  const register = (seat, options, component) => {
	    try {
	      const dispose = slots.inject(seat, () => slots.register(options, component));
	      if (typeof dispose === "function") disposers.push(dispose);
	    } catch (error) {
	      warn(`cli-doctor: could not register "${seat}": ${errorText3(error)}`);
	    }
	  };
	  register("sidebar.panellist", { name: "sidebar.panellist", id: PANEL_ID, order: PANEL_ORDER, label: PANEL_LABEL }, CliDoctorIcon);
	  register("main", { name: "main", key: PANEL_ID }, CliDoctorPanel);
	  register(OVERLAY_SEAT, { name: OVERLAY_SEAT, id: OVERLAY_ID, order: OVERLAY_ORDER, label: OVERLAY_LABEL }, CliDoctorOverlay);
	  register(CONFIG_SEAT, { name: CONFIG_SEAT, key: CONFIG_KEY }, CliDoctorConfigPage);
	  setOpenPanelHandler(() => openPanel(ctx));
	  stopWatching = watchCompletions({ getState, subscribe });
	  if (typeof ctx.effect === "function") {
	    try {
	      ctx.effect(() => disposeAll, "cli-doctor: slots");
	    } catch {
	    }
	  }
	  return disposeAll;
	}
	var store = { getState, setState, subscribe, startRun, runCheck, resetStore };
	return module.exports;
} });
