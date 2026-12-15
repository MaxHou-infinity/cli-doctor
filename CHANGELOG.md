# CLI Doctor 更新记录

从 0.2.0 起，Agent Skill、CLI 和 Codex 侧栏插件采用同一版本号，分别记录在 `SKILL.md`、`package.json` 和 `plugin.json` 中。DSH 侧栏插件（`dsh/`）同样按仓库统一版本号发布。

## 0.5.1

修复 **DSH Desktop 0.3.0 侧栏插件请求被拒绝**的问题：界面显示「检查未完成：请求被拒绝：面板未获得本机授权，请从本机 DSH 界面重试。」

- **根因**：DSH 0.3.0 的 Desktop 请求认证改用进程内的 `dsh-desktop-session` cookie（由 Electron 主进程注入；转发时会删除 `Origin` 与 `Sec-Fetch-Site`，也不再携带 `dsh-auth-*` cookie）。插件的 loopback fence 只接受 `dsh-auth-*` 作为 Desktop 转发标记，于是把真实桌面面板的 `/health`、`/snapshot`、`POST /check` 都判成 `403 forbidden`。
- **修复**：`carriesBrowserAuthCookie` 现在接受**精确且非空**的 `dsh-desktop-session` cookie，与 `dsh-auth-*` 同等作为 Desktop 转发标记；`x-dsh-desktop-session`、`dsh-desktop-session-extra`、空值等近似名仍拒绝。loopback socket、loopback Host 与同源 Origin 检查不变；凭证真实性仍由 DSH Host 的 connection authentication 在插件前校验。
- **回归**：Host 单测新增 GET `/health` 与 POST `/check` 带上 `dsh-desktop-session` 标记的通过用例，并新增近似名/空值拒绝用例；真实 DSH **0.3.0-rc.2 Desktop** 侧栏面板复验诊断从「诊断失败」恢复为「诊断完成」（101 工具 / 64 有更新 / 29 建议更新）。
- 四处版本联动到 **0.5.1**；其余行为与 0.5.0 一致。

## 0.5.0

DSH 侧栏插件 **0.5.0「行动方案」**：把「看到了报告」推进到「知道下一步做什么」。依然保持全程只读：只生成判断、方案与可复制的命令，不执行升级，也不提供自动执行入口。

### 行动导向

- **下一步（Decision Brief）**：有报告时在汇总区下方显示一行判断：先处理阻塞项 / 可开始更新已核验工具 / 有项目需要人工核验 / 目标版本待核验 / 无待处理项，并给出阻塞、可安全更新、人工核验、目标待核验的分组计数。它不隐藏原始报告，只是把同一套 `recommendationFor` / `statusFor` 语义重新组织成决策入口。
- **只读行动方案**：一键展开四段行动清单（阻塞项 → 可安全更新 → 需人工核验 → 目标版本待核验），加依赖风险摘要与执行后复验提醒。按生态标注、显示版本与原因；只有满足既有 `showCommand` 规则的工具才展示命令与「复制命令」。安全条目可按生态查看，阻塞/待核验条目绝不导出命令。
- **复制行动方案**：把同一份方案导出为 AI 友好 Markdown（含数据时间、模式、降级/过期/快速档警示、四段分组、依赖风险、复验指引与只读声明）。复用剪贴板降级文本框，不发起任何网络请求。展开状态随 client store 跨挂载保留，dispose 时复位。
- **诚实的数据边界**：快速档、过期快照、降级记录或受保护的降级 run 会在方案内显示警示；不会把不完整数据包装成升级结论。所有新增固定文案均进入 zh/en 双语字典，UI locale 可实时切换。

### Agent 侧

- `cli_doctor_report` 新增可选参数 `includePlan: true`（默认 false，保持旧调用完全兼容）：返回 `plan.counts`（blocked / safe / review / unknown / dependencyRisks）及每组至多 30 个工具名；超出时 `truncated: true`，计数仍为全量。`plan` **只含工具名、不含升级命令**，工具描述明确要求需要命令时让用户打开面板复制。
- 仍为只读工具：`includePlan` 不触发诊断、不 spawn、不写盘、不执行升级；不传参数时输出与 0.4.0 相同。
- `/health.capabilities` 无需新增键；`tool` / `prompt` 不变，`cli_doctor_report` 的既有参数与字段保持向后兼容。

### 兼容与工程

- 在 DSH **0.3.0-rc.2**（当前桌面运行时）与 0.2.2-rc.5 上验证；引擎声明保持 `>=0.2.0-rc.2`，不引入任何 `@deepseek-ai/dsh*` peer 依赖。
- 新增 `dsh/src/client/plan.js`（纯函数、无 React/DOM/网络），并补齐单测、DOM（jsdom）与真实 DSH e2e 覆盖；`CONTRACT.md` 增加 §v3.1（行动方案）与 §v3.2（Agent 计划投影）。
- 根 README 的版本说明从过期的 0.3.0 更新到 0.5.0；插件展示描述与中英文 locale 元数据同步提及行动方案。

## 0.4.0

DSH 侧栏插件第二批（N1–N7）与第一批收尾（M1–M4）合并发布；四个版本号（根 `package.json` / `SKILL.md` / `plugin.json` / `dsh/package.json`）统一为 **0.4.0**。CLI 与 Codex 侧栏插件的行为随上游共享检查器同步改善，版本记录同此段。

### 第二批（N1–N7）

- **Agent 只读工具（N1）**：Host 以可选注入注册 `cli_doctor_report`（只读摘要：`available/checkedAt/ageMs/stale/mode/summary/degraded/degradedRun/hint`，可选 `includeDetails` 附带 ≤50 条可行动工具名）。工具**绝不触发诊断、不写盘、不 spawn、不执行升级**；无快照/过期时返回 `hint` 请在面板点「一键诊断」。同时注册 `systemPrompt` 摘要段 `cli-doctor.summary`（order 500，≤400 字符，无快照为空串）；`/health.capabilities` 增 `tool`/`prompt`。服务缺失时静默不注册，`apply` 照常加载。
- **侧栏徽标（N2）**：`sidebar.panellist` 行内自绘徽标，挂载时**一次性** `GET /snapshot`（`full:false`，不拉 150 KB 报告）并订阅模块 store；无快照/过期/`updateCount === 0` 不显示，>99 显示 `99+`，降级时仍显示并带 `data-degraded="true"`；`label` 保持静态 `CLI Doctor`，徽标 `aria-hidden`；**零定时器**，dispose 清理订阅。
- **面板工具栏（N3）**：常驻工具栏——搜索（name/current/latest/upgrade_cmd/note/impact.scope，150 ms 防抖，`/` 聚焦、`Esc` 清空）、生态/状态多选、「只看可行动」、依赖层开关、排序（严重度/名称）、密度（紧凑/标准）、「复制全部建议命令」、fast 入口；紧凑行（约 48 px）按需展开；筛选/排序/密度/展开集合全部进 store，跨挂载保留。
- **命令复制（N3）**：行内「复制命令」仅在 `showCommand` 成立时出现；「复制全部建议命令」**只含 `recommended` 项**并附来源注释；复用剪贴板 seam 与只读 textarea 降级。
- **历史 diff（N3）**：「与上次相比」区块展示新增可更新 / 已解决 / 新增依赖冲突（读取 `/history?limit=2`），无上次记录时隐藏。
- **完成通知（N4）**：注册 `shell.overlay`（id `cli-doctor.notify`，order 60）；仅在手动/过期自动检查完成且存在可行动项时出现（fast 结果不弹），含计数 +「查看看板」（切面板并聚焦）+「忽略」，信息级 20 s 自动消失；默认 click-through，可见卡片声明 `data-window-drag-exclude`；dispose 移除注册与定时器。
- **UI locale 化（N5）**：client 可选接入 `ctx.get('locale')`，注册 `cliDoctor` 命名空间的 zh/en 两套字典（321 键对齐）；面板、徽标 title、通知、配置页、导出报告固定句与请求失败文案全部字典驱动；服务缺失/注册被拒时回退内置中文（不出现裸 key、不空白）。`view.js`/`report.js`/`api.js` 纯函数接受可注入字典，默认 zh。
- **Config schema + 配置页（N6）**：Host 用 top-level await + 动态 `import('@deepseek-ai/schemastery')` 导出 `Config`（六个已实现键，默认值与 `resolveConfig` 一致）；**import 失败时插件仍能加载**并退回 `resolveConfig`。`dsh/package.json` 新增普通依赖 `@deepseek-ai/schemastery ~3.19.0`（非 peer，不触发跨版本闸门）；本地 `link:` 安装需先在 `dsh/` 执行 `npm install`。Client 注册 `plugins.row.config`（key `dsh-cli-doctor#cli-doctor`），用 `ctx.configForms.get('cli-doctor')` 读写，支持 `view:'summary'|'page'`；无 schema/不可用/不可写/加载中一律只读说明且不渲染控件。
- **fast 入口（N7）**：工具栏「快速检查（不联网比对版本）」→ `POST /check?mode=fast&force=1`；结果显式标注 `快速档` 与 caveat，不作为升级结论。

### 第一批收尾（M1–M4）

- **降级可见性（M1）**：Host 新增纯函数 `degradeReport(report)`，把「未联网核对」显式暴露为
  `degraded:[{manager,reason,detail}]` 与 `degradedCount`（`latest-unchecked` / `dependency-unchecked` /
  `empty-coverage` / `skipped`），出现在 `/snapshot`、`/health.lastCheck`、`/status.lastCheck`、
  `/history[].summary` 与 `POST /check`；**降级 run 不再覆盖健康快照**（保留上一份完整结果并记
  `degradedRun`/`lastDegraded`，仍照常写入历史、重启可恢复）；`/status.running` 新增
  `phase`/`stage`（由检查器 stderr 标记推导，不伪造百分比）。面板新增降级条、受影响生态分块标记、
  依赖风险区「不含未核对生态」标注、`degradedRun` 顶部提示；Markdown 导出补齐「降级项」明细。
- **快速失败与配置（M2）**：上游共享 `bin/check.js`（Skill / CLI / Codex / DSH 四端）在 pip outdated
  前做 ≤8 s 索引可达性预检，不可达时跳过两次长超时尝试并写入
  `skipped`（「<生态>: <原因>，未核对最新版本」）；pip 单次超时改为可配置
  `CLICHR_PIP_TIMEOUT_MS`（默认 90000 ms）。实测不可达索引从 626 s 降到 19 s，正常路径 20 s。
  插件侧新增 `pypiIndex`（追加 `--pypi-index`）与 `pipTimeoutMs`（默认 90000）配置键。
- **展示元数据（M4）**：`package.json` 增加 `exports["./locale/*.json"]`、`exports["./icon"]` 与
  `files: locale`；新增 `locale/zh.json`、`locale/en.json`（`meta.title`/`meta.description`，与只读、
  缓存、过期自动检查、可取消、复制报告、汇总卡筛选等实际能力一致）与 `icon.svg`，供 Plugins 页读取。
- **工程**：e2e 在 DSH **0.2.2-rc.5**（desktop 与 PATH 均 rc.5）上全量重跑；`lib/client.js` 的
  sha256 写成 `build-repro.sh` 的默认 `EXPECTED_CLIENT_SHA256`（消除 artifact-identity unverified）；
  `bin/` 纳入「共享评审」护栏（根 npm test + Codex smoke + dsh/bin parity 全绿并打印 diff stat）；
  新增 `npm pack --dry-run` 打包清单断言与 v2.11 元数据断言；目录收录只做只读核对并产出 PR 草稿。
- **第二批工程**：e2e 新增 Host 端到端 harness（真实 Host 模块 + 假 Cordis 上下文：工具 execute 只读语义、
  prompt 段长度/空快照、有/无 schemastery 两条加载路径）、`--dump-config-schema` 的 Config schema 投影断言、
  页签工具栏/命令复制/历史 diff/fast/locale en/徽标/通知/配置页的 jsdom 断言，以及 `injected seats` 四席位
  （`sidebar.panellist` / `main` / `shell.overlay` / `plugins.row.config`）与 `EXPECTED_CLIENT_SHA256` 更新。

## 0.3.0

DSH 侧栏插件（`dsh/`）升级到工程契约 v2：从"一次性报告页"升级为"常驻诊断中枢"。CLI 与 Codex 侧栏插件的行为不变，仅随仓库统一版本号。

- **诊断状态常驻**：Host 新增结果快照、历史摘要与落盘持久化（`<DSH_HOME>/storages/cli-doctor/state.json`，tmp + fsync + rename 原子写），重启/切页后面板可立即恢复上次结果（保留诊断状态）。
- **过期自动检查**：打开面板时若没有快照或快照超过 `staleAfterHours`（默认 12 小时），自动执行一次可取消的完整诊断；环境变量 `CLI_DOCTOR_AUTO_CHECK=0` 可关闭。
- **并发请求共享同一次运行**：不再返回 409；并发/多客户端请求 attach 到同一次诊断，拿到同一份结果，同一时刻只 spawn 一个检查器子进程。
- **可取消**：新增 `POST /api/cli-doctor/check/cancel`，终止走进程组 SIGTERM → 5 秒后 SIGKILL；取消不会覆盖已有快照，`busy` 在子进程真正退出后才复位。
- **新路由**：`GET /snapshot[?full=1]`、`GET /status`、`GET /history`；`POST /check` 支持 `mode=fast|full` 与 `force=0` 缓存命中；`/health` 增加 `capabilities` 与 `lastCheck`；失败响应附带 `detail` 与 `elapsedMs`。
- **一键复制诊断报告**：面板可复制 AI 友好的 Markdown 报告（基本信息、汇总计数、按生态的可行动工具明细与升级命令、依赖冲突/待核验、已是最新列表、只读说明、数据来源）或原始 JSON；剪贴板不可用/被拒绝时降级为面板内只读文本框手动复制。
- **汇总卡片即时筛选**：顶部 5 个计数卡片可点击筛选下方工具列表，再次点击同卡、点「清除筛选」或点「已发现工具」均可恢复；筛选时依赖层隐藏并给出说明，筛选状态跨切页保留，且筛选判定与计数复用同一纯函数。
- **依赖语义与主题修正**：依赖条目不再同时显示「有可用更新 + 无法判断」；新增依赖冲突/待核验统计；状态色改用 DSH 主题 token，修正 aria-live / aria-busy 与相对时间/过期提示。
- **工程**：契约升级到 v2（`dsh/CONTRACT.md`）；单元测试 76 → 143；e2e 9 阶段 788 条断言（desktop 运行时 0.2.2-rc.1 + PATH dsh 0.2.1-rc.5）；只读边界保持不变（不执行升级、不提供"交给 Agent 执行"入口）。

## 0.2.0

- 新增 Codex 侧栏诊断页，按生态展示工具卡片和“一键诊断当前状态”按钮。
- 区分“有可用更新”与“是否建议升级”，展示已安装包声明的直接、间接依赖与版本约束冲突。
- 新增 Python 依赖约束检查；可选依赖启用状态和大版本兼容性无法确认时，明确要求核验。
- 提供 Git marketplace 分发与 README 安装、更新共用提示词；安装副本不再依赖开发者电脑路径。
- 统一 Skill、CLI、插件版本为 0.2.0，保留只读检查和手动决定升级的行为。
- 新增 DeepSeek Harness 左侧边栏插件 `dsh-cli-doctor`（`dsh/` 目录）：Host 半体注册只读诊断前缀路由
  `/api/cli-doctor/*`，浏览器半体注册 `sidebar.panellist` 入口与主面板；提供一句话安装提示词。
  它完全自包含于 `dsh/`，不修改 Codex 插件、MCP 入口和 `dashboard/` 的既有实现。
- DSH 侧栏插件按**预构建**方式分发（`lib/client.js` 与 vendored `bin/` 随包发布），安装时不执行任何
  构建脚本；新增 `npm run verify` 发布门禁（四处版本号联动检查 + 构建 + 单元测试 + `bin/` 副本 sha256 校验）。

依赖诊断不扫描其他项目目录、虚拟环境或 lockfile，也不验证运行时 API 兼容性。安装或更新 Codex 插件后需重启 Codex；DSH 插件同样不做热更新，升级需卸载后重装，`desktop` profile 安装后通常需要重启应用。提示词更新按需执行，不提供后台更新通知。

## 0.1.0

此项记录早期 Codex 插件的独立版本；当时 Skill 与 CLI 版本为 0.1.4。

- 提供可从 Codex Git marketplace 安装的侧栏插件入口。
- 在侧栏展示现有 CLI Doctor 生态卡片，并通过本地 MCP 运行只读诊断。
- 将页面和诊断程序随插件一起安装，移除对开发者电脑绝对路径的依赖。
