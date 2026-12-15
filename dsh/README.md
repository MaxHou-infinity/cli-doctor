# CLI Doctor for DeepSeek Harness（左侧边栏插件）

把 CLI Doctor 装进 DSH 的左侧边栏：点一下「一键诊断当前状态」，就在面板里看到本机 CLI 工具链的版本现状、
依赖耦合和升级风险；再打开**行动方案**，就知道下一步先做什么、哪些工具可以更新、哪些必须先核验。
诊断调用仓库根目录的只读检查器 `bin/check.js --json --no-update`，**不执行任何升级**。

- 插件包名：`dsh-cli-doctor`
- 侧边栏入口 id：`cli-doctor`（顺序 30，在 Plugins、Schedules 之后）
- 运行面：Host 半体（`src/host/index.js`，注册 `/api/cli-doctor/*`、`cli_doctor_report` 工具与 `cli-doctor.summary` prompt 段）
  + 浏览器半体（`lib/client.js`，注册 `sidebar.panellist` / `main` / `shell.overlay` / `plugins.row.config` 四个 seat）
- 运行时依赖：client bundle 仍只 require `react` / `react/jsx-runtime`；Host 多一个**可选**普通依赖
  `@deepseek-ai/schemastery`（缺失时自动不导出 Config schema，插件照常加载）
- 契约：`CONTRACT.md` v3（随包发布；含 2026-11-06 / 2026-12-06 两批增补；**本版新增 §v3.1–§v3.3 行动方案**）
- 与 Codex 侧栏插件互不影响：本目录自包含，不改动 `plugin.json`、`mcp.json`、`codex-server.js`、
  `dashboard/**` 等任何 Codex 适配文件

## v0.5.0：决策简报与行动方案

- **下一步（决策简报）**：只要面板有报告，汇总区下方就有一行明确判断：先处理阻塞项 / 可开始更新已核验工具 /
  有项目需要人工核验 / 目标版本待核验 / 无待处理项，并给出各桶数量。它只重排同一份报告，不隐藏原始明细。
- **行动方案**：按钮「查看行动方案」展开四段只读清单：**先处理阻塞项 → 可安全更新 → 需人工核验 →
  目标版本待核验**，下面附依赖风险与「执行后复验」。每项显示生态、版本、判断和原因；只有建议更新的工具才
  展示命令，且仅限安全分组。阻塞/待核验条目的命令不会出现在方案里——即便原始报告带着 `upgrade_cmd`。
- **复制行动方案**：方案顶部可一键复制完整 Markdown（含数据时间、模式与降级/过期/快速档警示、四段分组、
  依赖风险、复验指引、只读声明），走与报告相同的剪贴板 seam 与只读 textarea 降级。方案展开状态跨面板切换保留。
- **诚实的边界**：快速档、过期结果、降级记录和受保护的降级 run 都带醒目的数据警示；不把不完整数据包装成
  升级结论。所有新增文案均有 zh/en 两套字典（见「多语言」）。
- **Agent 也能看下一步**：`cli_doctor_report` 新增可选 `includePlan: true`，返回四组工具名与完整计数，
  每组至多 30 条（超出时 `truncated:true`）；**只含工具名、不含升级命令**。默认不传参时输出与 0.4.0 相同。

## v0.5.1：DSH 0.3 Desktop 认证适配

DSH 0.3.0 起，Desktop 壳转发面板请求时会删掉 `Origin` / `Sec-Fetch-Site` 并注入进程内的
`dsh-desktop-session` cookie（不再是 Web 版使用的 `dsh-auth-*`）。插件的同源围栏同时接受这两种
Desktop 转发标记（`dsh-desktop-session` 必须为精确的非空 cookie 名），因此侧栏里的诊断请求不再被
误判为「面板未获得本机授权」。真实凭证仍由 DSH Host connection authentication 在插件路由之前验证；
loopback socket / loopback Host / 同源 Origin 检查保持不变。0.5.0 的其余行为不变。

## v2 行为

- **结果缓存**：诊断结果由 Host 保存为快照（含 checkedAt / mode / elapsedMs / 摘要），
  写入 `<dataDir>/state.json`；Host 重启后 `GET /snapshot` 仍能恢复上次结果，面板打开即显示。
- **过期自动检查**：打开面板时，若没有快照或快照超过 `staleAfterHours`（默认 12 h）且
  `autoCheck` 为真，客户端自动触发**一次**可取消的 full 诊断；同一次面板生命周期内只自动触发一次。
  设置环境变量 `CLI_DOCTOR_AUTO_CHECK=0` 可关闭该行为（`/snapshot.cache.autoCheck` 会如实透出）。
- **可取消**：诊断进行中面板出现「取消」按钮，调用 `POST /api/cli-doctor/check/cancel`；
  Host 向检查器进程组发 SIGTERM，5 s 后 SIGKILL（Windows 用 `taskkill /T /F`），
  所有等待该次运行的请求收到 `500 {"error":"cancelled"}`，且**取消不会覆盖已有快照**。
- **两档检查**：`?mode=full`（默认，`--json --no-update`，约 60–70 s）与
  `?mode=fast`（`--json --fast --no-update`，约 9–11 s；npm/pip/rust 的 latest 为 null），
  响应与面板都会标注 mode，fast 结果不会被当成最终升级结论。
- **共享请求（不再是 409）**：已有诊断在跑时，新的 `POST /check` 会 attach 到同一次运行，
  两个请求都返回 200、`checkedAt` 相同、只 spawn 一个检查器进程（`cache:"attached"`、`shared:true`）。
- **历史**：每次成功诊断只保存摘要（≤ 1 KB），`GET /history?limit=N`（默认 20，上限 100）返回新→旧列表。
- **降级可见性（M1）**：没联网核对到的生态不再显示成「0 冲突 / 0 待核验」而是明确标注降级：
  Host 在 summary/lastCheck/history 与 `/snapshot.degradedRun` 带 `degraded`/`degradedCount`；
  面板顶部出现降级条、受影响生态分块头带降级标记、依赖风险区标注「不含未核对生态」；
  **降级 run 不覆盖上一份健康快照**，而是在顶部提示「最近一次检查已降级，当前显示的是上一次完整结果」。
  Markdown 导出含「降级项」明细；`skipped` 原因会作为降级项展示且不与「未检查」行重复。
- **快速失败（M2）**：pip 镜像不可达时先做 ≤8 s 索引预检，跳过两次长超时尝试，直接
  `latest_checked=false` 并在 `skipped` 写入「Python/pip: 索引不可达（…），未核对最新版本」；
  整体从约 10 分钟降到 ≤90 s。pip 单次尝试超时可用 `pipTimeoutMs` 配置（默认 90000 ms）。
- **展示元数据（M4）**：随包发布 `locale/zh.json`、`locale/en.json` 与 `icon.svg`，
  Plugins 页可读取 `meta.title`/`meta.description` 与插件图标（详见下文「展示元数据」）。
- **Agent 只读工具（N1）**：Host 注册 `cli_doctor_report` 工具与 `cli-doctor.summary` prompt 摘要段
  （可选注入；服务缺失时静默不注册）。工具只读最近快照，**绝不触发诊断/不执行升级/不写盘**；
  `/health.capabilities` 用 `tool`/`prompt` 如实反映是否注册（详见下文「Agent 工具与 prompt 摘要」）。
- **侧栏徽标（N2）**：CLI Doctor 行内显示「有可用更新」计数徽标，挂载时**一次性**读快照、**无定时器**；
  >99 显示 `99+`，降级时带 `data-degraded` 标记，`updateCount === 0` 不显示。
- **完成通知（N4）**：一次手动/过期自动检查完成且存在可行动项时，窗口右上浮层出现计数通知
  （「查看看板」/「忽略」，20 s 自动消失，click-through 且声明 `data-window-drag-exclude`）；
  fast 结果不弹、无检查完成不弹。
- **只读边界（永久）**：只检查、只生成建议命令供用户自行复制执行；**不执行升级、不接管包管理器、
  不提供「交给 Agent 执行升级」入口**。面板的升级命令只能复制，插件不会运行它。
- **主题与可访问性**：状态色使用 `var(--dsw-alias-*, 回退值)` 主题 token；自动检查/取消用
  `aria-busy` / `aria-live` 表达；结果区仍是唯一滚动容器（`data-dsh-cli-doctor-scroll`），表头固定。

## 面板操作（第二批-1）

### 复制诊断报告（Markdown / JSON）给 AI

诊断完成后，面板表头出现两个动作：

| 动作 | 内容 |
|---|---|
| **复制报告**（主） | AI 友好的 Markdown：标题、基本信息（插件版本 / 生成时间 / 检查时间 / 档位 / 耗时 / 范围 / 数据状态）、汇总计数（含依赖冲突与待核验）、按生态的**可行动工具明细**（当前/目标版本、状态、建议、升级命令、依赖影响摘要、备注）、依赖冲突与待核验明细、已是最新工具、跳过/降级说明、状态语义、只读说明、数据来源 |
| **复制原始 JSON**（次） | `check.js` 原始报告 `JSON.stringify(report, null, 2)`，不加工，可直接交给脚本或 AI 解析 |

- 复制成功后表头显示「已复制」，约 2 秒后自动消失；复制**不发网络请求、不修改报告**。
- Markdown 里升级命令一律标注「本插件不执行，仅供人工核对」，文档中没有任何执行升级的诱导。
- 剪贴板不可用或被拒绝时**不报错**：面板内会出现只读 `<textarea>`（带「关闭」按钮），
  可直接全选手动复制同一份 Markdown / JSON；提示会说明是「不支持剪贴板写入」还是「写入失败」。
- 复制暂无独立快捷键（使用 `⌘C`/`Ctrl+C` 手动复制文本框内容）；降级文本框出现时会自动聚焦并全选。

### 点击汇总卡片即时筛选

- 顶部 5 个汇总格是 `<button type="button" aria-pressed>`：**已发现工具**（= 全部）、**有可用更新**、
  **建议更新**、**需核验或暂缓**、**目标待核验**。
- 点击非全量卡片后，下方工具列表按与汇总计数**完全相同的判定函数**过滤；卡片数字始终是全局口径，
  不随筛选变化。活动卡 `aria-pressed="true"` 并有主题 token 的选中样式。
- 筛选生效时：只渲染匹配的工具卡；没有匹配的生态分块自动隐藏；**依赖层隐藏**并显示一行说明
  （依赖计数仍在顶部汇总）；分块头显示「匹配 N / 共 M 个工具」；空结果显示「没有符合…筛选的工具」
  并提供**清除筛选**按钮。
- 清除方式（三选一）：再次点击当前活动卡、点击筛选说明行/空结果里的「清除筛选」、点击「已发现工具」。
- 筛选状态保存在 client store，**切到其它侧栏页再回来仍保留**；插件卸载/重载时重置。
- 键盘可直接操作（`Tab` 聚焦、`Enter`/`Space` 激活）；无专用快捷键。

## 一次性安装（推荐：直接让 DSH agent 装）

在 DSH 任意对话里粘贴下面整段。它会让 agent 用 `plugin_manager` 把插件装进当前 profile，
核对启用状态，并告诉你是否需要重启。安装会写入 profile 目录，因此会请求一次批准。

```text
请在这台电脑上安装或更新 DeepSeek Harness 的 CLI Doctor 左侧边栏插件。唯一可信来源是 npm 包
dsh-cli-doctor（源码与工程契约在 https://github.com/MaxHou-infinity/cli-doctor 的 dsh/ 目录）。
我要的是 DSH 侧边栏插件，不是同仓库的 Codex 插件，也不是 Agent Skill。

请按顺序执行并报告每一步结果：
1. 先用 plugin_manager 的 list_bundles 确认当前 profile 与是否已安装 dsh-cli-doctor；用 list_plugins 核对
   是否已启用、fiber 阶段是否为 active。
2. 未安装时用 install_bundle 安装；已安装且来源正确时先 remove_bundle 再安装（DSH 插件不自动更新）。
   安装需要写入 profile 目录，请让我批准。不要手工改写 profile 的 cordis.patch.yml。
3. 安装后核对 list_bundles：该 bundle 的 enabled 为真、rows 含 cli-doctor 行、error 为空。若返回
   incompatible-version，不要用 set_version_exemption 放行，先把 peers 与运行时版本告诉我。
4. 若返回 restart-required（或该 profile 未启用热重载），告诉我需要重启 DSH；重启后从左侧栏
   CLI Doctor 入口打开面板，点「一键诊断当前状态」。
5. 报告实际安装版本、是否启用、是否需要重启，以及后续如何更新。不要升级我电脑上的 Homebrew、npm、
   Python 或其他被诊断工具，不要运行 curl | sh。任何命令失败就停下并报告具体原因。
```

## 其它安装方式

| 方式 | 操作 |
|---|---|
| npm（推荐） | `dsh plugin --profile <profile> add dsh-cli-doctor`；或左侧栏 **Plugins** → **Add plugin** → 填 `dsh-cli-doctor` |
| 本地路径（开发用） | 左侧栏 **Plugins** → **Add plugin** → 填本目录绝对路径；或 `dsh plugin --profile <profile> add <本目录绝对路径>`。首次使用先 `cd dsh && npm install`，否则配置页没有 Config schema（插件仍可用） |
| Git | **可用**（见下）：`dsh plugin --profile <profile> add "github:MaxHou-infinity/cli-doctor"` |

### Git 安装（仓库根与 dsh/ 子目录等价）

仓库根 `package.json` 已声明 `dsh.bundle` → `./dsh/cordis.patch.yml`（commit `79b7ba9`），
因此 Git 安装可以直接用**仓库根**，不必非要子目录；两种写法注册的都是同一个 profile 层：

```bash
# 方式 A：仓库根（推荐；根 package.json 已声明 dsh.bundle）
dsh plugin --profile <profile> add "github:MaxHou-infinity/cli-doctor"

# 方式 B：只装 dsh/ 子目录（等价）
dsh plugin --profile <profile> add "github:MaxHou-infinity/cli-doctor#path:/dsh"
```

安装后验证（两条命令都应成功）：

```bash
# 1) 该行确实进入了组合树
dsh --profile <profile> --dump-config | grep -A3 "id: cli-doctor"

# 2) 启动后侧栏出现 CLI Doctor；或先看 Host 健康路由（端口以启动横幅为准）
curl -sS -H 'sec-fetch-site: same-origin' http://127.0.0.1:<port>/api/cli-doctor/health
```

说明：根 `package.json` 是 CLI 包、`dsh/package.json` 是 DSH 插件包，二者都声明了 `dsh.bundle`；
从 Git 安装拿到的是仓库根，DSH 会按根清单注册为 profile 层。npm 包则是**预构建**发布
（`lib/client.js` 与 `bin/` 都已提交），安装时不会触发构建脚本，不需要 pnpm 的 `allowBuilds` 批准。

`desktop` profile 由 DeepSeek Harness Desktop 应用持有：装它请优先用界面里的 Plugins 页或让 agent 安装；
用 CLI 时建议先退出应用，装完再启动。

## 安装后怎么验证

1. 左侧栏出现 **CLI Doctor** 图标（Plugins、Schedules 之后）。
2. 打开面板 → 若 Host 已有快照，立即显示上次结果（含「上次诊断 X 前」）；没有快照时按 v2 规则自动跑一次
   full 诊断（可取消），也可以手动点「一键诊断当前状态」/「重新诊断」。
3. 诊断中按钮进入 loading，出现「取消」；取消后保留上次快照（若没有则回到空态）。
4. 面板底部固定显示「只读检查，未执行任何升级」；没有任何升级动作发生。
5. 若上次检查有生态未联网核对，面板顶部会显示降级条（受影响生态 + 原因）；此时显示的可能是上一次
   完整快照，并带「最近一次检查已降级」提示。
6. 面板上方出现工具栏（搜索/筛选/排序/密度/命令复制/fast）；结果默认紧凑行，点「展开」看详情。
7. 侧栏图标在 `updateCount > 0` 时显示数字徽标；Agent 会话可通过 `cli_doctor_report` 读取同一份只读摘要。
8. 需要重启才能生效时，插件管理器会明确返回 `restart-required`。

## Host 接口（CONTRACT v2.1）

所有 `/api/cli-doctor/*` 路由都受 v1 §2 访问围栏约束（回环 socket + 回环 Host/同源 Origin +
浏览器同源标记，否则 `403 forbidden`）；方法不符返回 `405 method`，未知子路径返回 `404 not-found`。

| 方法 | 路径 | 说明 |
|---|---|---|
| GET/HEAD | `/api/cli-doctor/health` | `{ok, version, busy, capabilities:{snapshot,history,cancel,tool,prompt}, lastCheck\|null}`；`lastCheck` 含 `checkedAt/mode/ageMs/degraded/degradedCount`；`tool`/`prompt` 表示 Agent 工具与 prompt 段是否已注册 |
| GET/HEAD | `/api/cli-doctor/snapshot[?full=1]` | `{ok, snapshot:{checkedAt,mode,elapsedMs,ageMs,stale,summary,report?}\|null, busy, cache:{ttlMs,autoCheck}, degradedRun}`；`summary` 含 `degraded/degradedCount`；`full=1` 才带完整报告，无缓存时 `snapshot:null`（不是 404）；`degradedRun:{checkedAt,degraded}\|null` 表示被保护下来的降级 run |
| GET/HEAD | `/api/cli-doctor/status` | `{ok, busy, running:{startedAt,elapsedMs,mode,waiters,phase,stage}\|null, lastCheck, cache:{ttlMs}}`；`phase` ∈ `running/brew-update/pip-outdated/pip-mirror-fallback`，`stage` 为最近一条检查器 stderr 标记（≤120 字符，不伪造百分比） |
| GET/HEAD | `/api/cli-doctor/history[?limit=N]` | `{ok, entries:[{checkedAt,mode,elapsedMs,summary}]}`，新→旧；`summary` 含 `degraded/degradedCount` |
| POST | `/api/cli-doctor/check[?mode=fast\|full][&force=0]` | `{ok, report, checkedAt, mode, elapsedMs, degraded, degradedCount, cache:'fresh'\|'hit'\|'attached', shared}`；默认 `force=1` 每次重跑，`force=0` 命中外缓存；响应始终返回**本次**真实 report 与 degraded |
| POST | `/api/cli-doctor/check/cancel` | `{ok, cancelled:<bool>}`；无运行中诊断时返回 `false` |

Host 配置（`cordis.patch.yml` 默认块，代码内 `resolveConfig` 兜底）：
`autoCheck:true`、`staleAfterHours:12`、`keepHistory:20`、`checkTimeoutMs:900000`、
`pypiIndex`（可选，非空时为 check.js 追加 `--pypi-index <url>`，例如清华镜像）、
`pipTimeoutMs:90000`（pip 单次尝试超时，透传为子进程 env `CLICHR_PIP_TIMEOUT_MS`）；
运行数据落在 `config.dataDir || ($DSH_HOME || ~/.dsh)/storages/cli-doctor/state.json`（原子写，0700/0600）。

Host 还导出可选的 `Config`（`@deepseek-ai/schemastery`）：只声明上面这六个**已实现**键，
默认值与 `resolveConfig` 一致，供 DSH 的配置面板/Inspect 投影；依赖缺失时导入失败、`Config` 为
`undefined`，插件与所有路由照常工作（配置页显示只读说明）。

## 降级可见性（未联网核对）

如果某个生态因为断网、镜像不可达或检查超时而没有完成联网核对，插件不会把它当成「0 问题」：

- **Host 判定**：`degradeReport(report)` 产出 `degraded:[{manager,reason,detail}]`，reason 为
  `latest-unchecked`（未核对最新版本，detail 优先带实际使用的镜像）、`dependency-unchecked`
  （依赖影响未检查）、`empty-coverage`（命中了生态但没有任何覆盖且未说明原因）、`skipped`
  （检查器明确写了跳过原因）。`summary` 因此新增 `degraded` 与 `degradedCount`，出现在
  `/snapshot`、`/health.lastCheck`、`/status.lastCheck`、`/history[].summary` 与 `POST /check`。
- **快照保护**：一次降级 run **不会覆盖**上一份健康快照，而是记录为 `degradedRun` 并照常写入历史；
  面板顶部提示「最近一次检查已降级，当前显示的是上一次完整结果」。没有健康快照可保护时，
  降级结果照常成为当前快照。
- **面板表达**：顶部降级条（受影响生态 + 原因 + 「该生态未联网核对，不计入冲突/待核验结论」）、
  受影响生态分块头的「降级 · N 项未核对」标记、依赖风险区的「不含未核对生态」标注；
  「未检查：…」提示行保留，同一条 skipped 原因不会在降级条里重复出现。
- **快速失败**：pip 镜像不可达时先做 ≤8 s 可达性预检，直接跳过两次长超时尝试并写入
  `skipped`（统一措辞「<生态>: <原因>，未核对最新版本」），一次检查从约 10 分钟降到 ≤90 s；
  `/status.running.phase/stage` 可看到 `brew-update → pip-outdated → pip-mirror-fallback` 的真实阶段标记。
- **导出**：Markdown 报告在「未检查项与降级说明」下新增「降级项（N）」明细，并注明未核对生态不计入结论。

## 展示元数据（Plugins 页）

插件包随附展示元数据，DSH 的 Plugins 页据此显示标题、描述与图标：

| 文件 / 字段 | 内容 |
|---|---|
| `dsh/package.json` → `exports["./locale/*.json"]` | `./locale/*.json`（zh/en 两套） |
| `dsh/package.json` → `exports["./icon"]` | `./icon.svg` |
| `dsh/package.json` → `files` | 含 `locale` 与 `icon.svg`（随 npm 包发布） |
| `locale/zh.json` / `locale/en.json` | `meta.title`（`CLI Doctor`）与 `meta.description`（与当前能力一致的只读说明；英文 sentence case） |
| `icon.svg` | 单色终端图标，≤256 KiB |

未设置 `meta.detail`，详情沿用本 README。`npm pack --dry-run` 会核对 locale/icon 确实进入发布包；
安装时无需构建。修改 `meta.description` 时必须与实际能力一致（插件只读、缓存、过期自动检查、
可取消、复制报告、汇总卡筛选、行动方案），不得写未实现的功能。

## Agent 工具与 prompt 摘要（N1）

Host 通过平台的可选服务注册两个 Agent 面：

| 面 | 内容 |
|---|---|
| 工具名 | `cli_doctor_report`（只读） |
| 参数 | JSON Schema `{includeDetails?: boolean, includePlan?: boolean}`，`additionalProperties:false` |
| 输出 | `{available, checkedAt, ageMs, stale, mode, summary, degraded, degradedRun, hint}`；`includeDetails:true` 时另带 `actionables: string[]`（≤50 条）；`includePlan:true` 时另带 `plan`（见下） |
| 行为 | 只读最近一次快照/落盘状态；**不触发诊断、不 spawn 子进程、不写盘、不执行升级**；无快照/过期返回 `hint` 让用户在面板点「一键诊断」 |
| prompt 段 | `cli-doctor.summary`，order `500`，≤400 字符（时间/档位/五计数/依赖冲突与待核验/过期判定）；无快照返回空串 |
| 能力披露 | `GET /api/cli-doctor/health` → `capabilities.tool` / `capabilities.prompt`（注册成功为 `true`） |

`includePlan:true` 的 `plan` 形状：`{counts:{blocked,safe,review,unknown,dependencyRisks}, blocked:string[],
safe:string[], review:string[], unknown:string[], truncated:boolean}`。四个数组每组最多 30 个工具名并按 `#2`
区分同名项，`counts` 始终是完整计数；工具名只用于指出优先级，**不包含升级命令**。无快照时返回全零空 plan；
未传 `includePlan` 时没有 `plan` 键。需要命令时请让用户打开面板的「查看行动方案」或使用「复制命令」。

服务缺失（例如非 Agent profile）时插件不注册、也不报错。工具描述与输出文本始终写明只读与不执行升级。

## 侧栏徽标与完成通知（N2 / N4）

- **徽标**：由 `sidebar.panellist` 行内的图标组件自绘；数据来自挂载时**一次** `GET /snapshot`
  （`full:false`，只取摘要）加模块 store 订阅（面板完成检查后自动更新）。无快照、`stale`、
  或 `updateCount === 0` 时不显示；>99 显示 `99+`；降级时保留计数并加 `data-degraded="true"`。
  徽标 `aria-hidden`（计数在面板汇总区有可读文本），行 `label` 仍为静态 `CLI Doctor`；**没有任何定时器**，
  dispose 时退订。
- **通知**：注册 `shell.overlay` 一项（id `cli-doctor.notify`，order 60）。仅在**检查从运行中变成完成**、
  有可行动项且不是 fast 结果时出现；内容为「诊断完成 · N 项有可用更新」+「查看看板」（切面板并聚焦）
  +「忽略」。信息级 20 s 自动消失；默认 click-through，仅卡片自身接收指针事件；卡片可见元素声明
  `data-window-drag-exclude`（macOS 窗口拖动区不被遮挡）。dispose 移除注册并清掉定时器。

## 面板第二批：工具栏 / 紧凑行 / 命令复制 / 历史 diff / fast 入口（N3 / N7）

- **工具栏**（有结果时常驻，位于汇总区之下）：搜索（匹配 name/current/latest/upgrade_cmd/note/impact.scope，
  150 ms 防抖；`/` 聚焦、`Esc` 清空）、生态多选、状态多选（复用汇总卡判定）、「只看可行动」、
  依赖层开关、排序（严重度 / 名称）、密度（紧凑 / 标准）、「复制全部建议命令」、fast 入口。
- **紧凑行**（默认，约 48 px）：按需展开详情；密度切换标准卡片。筛选/排序/密度/展开集合都保存在
  client store，切页再回仍保留（插件卸载/重载时重置）。
- **命令复制**：行内「复制命令」只在存在可执行建议命令时出现；「复制全部建议命令」**只含
  `recommended` 项**并在每条命令前附来源注释（`# 生态 · 工具（…本插件不执行，仅供人工核对）`）。
  复用与复制报告相同的剪贴板 seam 与只读 textarea 降级。
- **历史 diff**：「与上次相比」区块显示新增可更新 / 已解决 / 新增依赖冲突（读 `/history?limit=2`）；
  只有一条历史记录时隐藏。
- **fast 入口**：「快速检查（不联网比对版本）」→ `POST /check?mode=fast&force=1`；结果显式显示
  「快速档」与 caveat，**不得作为升级结论**。

## 多语言（N5）

- client 可选接入平台 `locale` 服务（`ctx.get('locale')`），注册命名空间 `cliDoctor` 的 `zh` / `en`
  两套扁平字典（键集完全对齐）。
- 面板、徽标 title、完成通知、配置页、导出报告固定句、请求失败文案全部字典驱动；报告正文
  （`scope` / `note` / `operational_review`）仍由 `check.js` 以中文产出，不在 UI locale 范围。
- 平台没有 locale 服务（或命名空间注册被拒）时回退内置中文，**不会出现裸 key 或空白**。

## 配置 schema 与配置页（N6）

- Host 导出 `Config`（`@deepseek-ai/schemastery`，**普通 dependency** 而非 peer）：仅声明
  `autoCheck` / `staleAfterHours` / `keepHistory` / `checkTimeoutMs` / `pypiIndex` / `pipTimeoutMs`
  六个已实现键，默认值与 `resolveConfig` 一致。`dsh --profile <p> --dump-config-schema` 可看到投影。
- `import('@deepseek-ai/schemastery')` 失败（离线、裁剪安装、未来加载器）时插件**照常加载**，
  配置页显示只读说明。
- 本地 `link:`/Git 安装拿到的是源码目录：如要让配置表单出现，需先在 `dsh/` 执行一次
  `npm install`（安装普通依赖；不会写回版本、也不触发发布构建）；不装也能用，只是没有 schema。
- client 注册 `plugins.row.config`（key `dsh-cli-doctor#cli-doctor`），用 `ctx.configForms.get('cli-doctor')`
  读写，支持 `view:'summary'`（一行为说明）与 `'page'`（自绘控件 + 保存）；无 schema / 不可用 /
  不可写 / 加载中一律只读说明且不渲染控件。

## 开发

```bash
cd dsh
npm run verify    # 版本联动检查 + 构建（含 bin/ sha 校验）+ 单元测试
npm run build     # 同步 bin/ 副本 + 构建 lib/client.js
npm test          # Host / Parity / Client 单元测试
npm run check:versions  # 断言 package.json / SKILL.md / plugin.json / dsh/package.json 版本一致
```

端到端全量验证（9 个阶段，含真实 DSH profile 与真实浏览器；不会碰 `~/.dsh`）：

```bash
bash dsh/test/e2e/run-all.sh --port 19390
# build-repro · loader · view-contract · panel-behavior · purity-negative ·
# codex-decouple · e2e-api(v2) · failure-paths · real browser layout
# 没装 Chrome 的机器会自动 skip 浏览器阶段，不会误报失败
```

- `e2e-api` 是唯一跑真实诊断（约 70 s）的阶段；其余 v2 路由/并发/取消/持久化断言由一个
  `CLI_DOCTOR_CHECK_PATH` stub 检查器驱动，秒级完成。
- 浏览器阶段用 `CLI_DOCTOR_AUTO_CHECK=0` 启动 Host，优先复用 `e2e-api` 落盘的快照；
  缓存为空时才点按钮跑真实诊断。
- 单独跑某个阶段：

```bash
bash dsh/test/e2e/e2e-api.sh --port 19390          # v2 HTTP 矩阵 + 真实诊断
bash dsh/test/e2e/e2e-failure-paths.sh --port 19392 # 结构化失败语义
bash dsh/test/e2e/e2e-browser-layout.sh --port 19394 # 真实 Chrome 布局探针
node dsh/test/e2e/panel-behavior.mjs                # jsdom 面板行为
node dsh/test/e2e/view-contract.mjs                 # 纯视图语义
bash dsh/test/e2e/run-all.sh --port 19390 --skip-e2e # 只跑不需要 dsh 的阶段
```

手工验证真实组合（**绝不使用 `~/.dsh`**）：

```bash
export DSH_HOME=<repo>/.dsh-test
export npm_config_store_dir=<repo>/.pnpm-store
dsh plugin --profile <scratch> add <repo>/dsh
dsh --profile <scratch> --dump-config | grep -A2 cli-doctor
```

工程契约、接口与不变量见 [CONTRACT.md](CONTRACT.md)，历史验证证据与 harness 变更记录见
[test/e2e/REPORT.md](test/e2e/REPORT.md)。

## 发布清单（每次发新版）

```bash
# 1. 四处版本号一起改（仓库约定：同版本）
#    package.json · SKILL.md · plugin.json · dsh/package.json
cd dsh && npm run check:versions      # 必须 ok

# 2. 构建 + 单测；bin/ 副本会做 sha256 校验
npm run verify

# 3. 端到端（真实 profile + 真实浏览器；不碰 ~/.dsh）
bash test/e2e/run-all.sh --port 19390 # 必须 ALL STAGES PASSED

# 4. 检查真正会被发布的文件（不含 scripts/、test/；含 CONTRACT.md / locale / icon）
npm pack --dry-run

# 4b. 确认构建产物身份：build-repro 的 EXPECTED_CLIENT_SHA256 与本机 lib/client.js 一致
shasum -a 256 lib/client.js

# 5. 发布（预构建产物已提交，安装方不需要跑构建脚本）
npm publish

# 6. 发布后复验两条安装路径：npm 与 Git（仓库根）
dsh plugin --profile <scratch> add dsh-cli-doctor
dsh plugin --profile <scratch2> add "github:MaxHou-infinity/cli-doctor"
```

更新根 `CHANGELOG.md`（CLI Doctor 的 Skill / CLI / Codex 插件 / DSH 插件共用一个版本记录）。
本版（0.5.0）继承 0.4.0 的可选 schemastery 普通依赖；发布预构建包不需要单独 `npm install`。
真实 profile 验证在 DSH 0.3.0-rc.2 与 0.2.2-rc.5 上分别跑过（见 `test/e2e/REPORT.md`）。

## 社区目录收录

社区目录**不**按 npm 关键词自动收录（早期 README 的说法有误，已更正）。实际走 GitHub 仓库：

- 仓库需带 GitHub topic `dsh-plugin`（本仓库已有）；
- 仓库里**任意** `package.json` 声明 `dsh.bundle` 即可，monorepo 子目录算数（CI 会遍历整棵树）；
  根 `package.json` 也声明了一份 `dsh.bundle` 指向 `./dsh/cordis.patch.yml`，这样只读仓库根的扫描器也能识别；
- 本版已做只读核对并备好 PR 草稿（版本指向 0.4.0）：`.review/catalog-pr-draft.md`（未向第三方仓库提交）。
- **awesome-dsh-plugin 是人工 PR 收录**：一个文件 `data/plugins/MaxHou-infinity__cli-doctor.yml`
  （`url` / `name` / `category` / `description.en` 必填），合并后 dshmarket、dshmarketplace、
  dshget 等派生目录会跟随更新；README 由脚本生成，不要手工编辑。

唯一按 npm 关键词自动收录的是 LivXue 的 dsh-plugin-shop（全量 npm 复制源扫描），
自助诊断：`curl -s https://LivXue.github.io/dsh-plugin-shop/v1/report.md | grep '| MaxHou-infinity/cli-doctor |'`。
