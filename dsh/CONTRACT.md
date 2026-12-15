# dsh-cli-doctor 工程契约（v1，冻结；**v2 增补见文末，优先级更高**）

本文件是本次开发的唯一接口事实来源。**任何偏离都必须先回报 Lead，不得自行改契约。**

## 0. 目标与非目标

目标：把 cli-doctor 做成一个可在 DSH 左侧边栏使用、并能安装进 `desktop` profile 的 bundle 插件，
诊断逻辑复用仓库既有的 `bin/check.js`（只读、不升级）。

非目标 / 硬约束（越界即失败）：

- **禁止修改**以下 Codex 适配路径的任何文件：`plugin.json`、`mcp.json`、`codex-server.js`、
  `codex-bridge.js`、`dashboard/**`、`.agents/**`、`SKILL.md`、`bin/**`、根 `package.json`、
  `test/**`（根目录的 test）。
- DSH 侧所有代码必须自包含在 `dsh/` 内；不得从 `dashboard/app.js` import，也不得让 DSH 运行时
  依赖仓库根路径以外的文件（`dsh/bin/**` 是构建期复制出来的副本）。
- 不执行任何升级动作；插件只做只读检查。

## 1. 包与运行面

| 项 | 值 |
|---|---|
| 包目录 | `dsh/` |
| 包名 | `dsh-cli-doctor` |
| 版本 | `0.2.0`（与根 package.json / SKILL.md / plugin.json 对齐） |
| 类型 | ESM（`"type": "module"`） |
| Host 半体 | `dsh/src/host/index.js`（手写、直接提交、**无构建步骤**） |
| Client 半体 | 源码 `dsh/src/client/**` → 构建产物 `dsh/lib/client.js`（提交） |
| patch | `dsh/cordis.patch.yml`（Lead 已写好，勿改） |
| 运行时依赖 | **零**。devDependencies 只用于构建/测试，不进 profile |

`package.json` 与 `cordis.patch.yml` 由 **Lead 独占**，teammate 不要写这两个文件（需要变更就发消息）。

关键点：**不要声明任何 `@deepseek-ai/dsh*` 的 peerDependencies**。DSH 装载前会用
`peerDependencies` 与运行时单版本（本机 `0.2.0-rc.2`）做兼容闸门；完全不声明即不构成约束，
这是本插件跨版本最稳的策略。Host/Client 半体也不要在运行时 import 任何 `@deepseek-ai/*` 值。

## 2. Host 半体契约（`dsh/src/host/index.js`）

Cordis 函数插件，零 import（只用 `node:` 内置模块）：

```js
export const name = 'cli-doctor'
export const inject = ['webServer']
export function apply(ctx, config) { /* 注册路由 */ }
```

路由一律通过 `ctx.webServer.register({ kind, path, handler })` 注册（返回 disposer），
用 `ctx.effect(() => register(...), 'cli-doctor: routes')` 绑定到 fiber 生命周期。

| 方法 | 路径 | 行为 |
|---|---|---|
| `GET`/`HEAD` | `/api/cli-doctor/health` | `200 {"ok":true,"version":"<包版本>","busy":<bool>}` |
| `POST` | `/api/cli-doctor/check` | 运行诊断，成功 `200 {"ok":true,"report":<check.js JSON>,"checkedAt":"<ISO>"}`；并发时 `409 {"ok":false,"error":"busy"}`；失败 `500 {"ok":false,"error":"<原因>"}` |
| 其它方法 | 上述路径 | `405 {"ok":false,"error":"method"}`
| 其它子路径 | `/api/cli-doctor/*` | `404 {"ok":false,"error":"not-found"}` |

实现要求：

1. **注册前缀路由** `{ kind: 'prefix', path: '/api/cli-doctor' }`。
2. **访问围栏（必须）**，任一不满足返回 `403 {"ok":false,"error":"forbidden"}`：
   - 连接必须是回环（`req.socket.remoteAddress` 属于 `127.0.0.0/8`、`::1`、`::ffff:127.0.0.1`）；
   - `Host` 头必须是回环主机名（`127.0.0.1`、`localhost`、`[::1]`），`Origin`（若有）必须与 Host 同源；
   - 浏览器同源标记：`sec-fetch-site: same-origin` **或** 存在 `Origin` 头 **或** `Cookie` 里存在
     `dsh-auth-` 前缀的会话 cookie。三条都没有则拒绝。
     说明：DSH Desktop shell 从 `dsh-app://app/` 提供 Web GUI，并由 shell 转发面板的 fetch，
     **转发时会删掉 `Origin` 与 `sec-fetch-site`，但会带上 Host 的 `dsh-auth-*` cookie**。
     只认前两条标记会导致面板在桌面端 403，所以 cookie 分支是必需的（参照社区成熟实现
     `@linxin666/dsh-client-ui-task-board/src/host-routes.ts`）。
3. **单飞**：同一时刻只允许一个诊断在跑，第二个请求立即 `409 busy`。
4. **子进程**：`spawn(process.execPath, [checkPath, '--json', '--no-update'], { cwd: <包根>, env: process.env })`，
   其中 `checkPath = path.join(<包根>, 'bin', 'check.js')`，包根 = `fileURLToPath(import.meta.url)` 上溯两级
   （`src/host/index.js` → 包根）。超时 8 分钟（SIGTERM + 拒绝），stdout 上限 24 MiB。
5. **失败语义**：非零退出、超时、超限、JSON 解析失败都要转成结构化错误，写日志到 `process.stderr`，
   绝不能让异常冒泡成未处理 rejection（webserver 会把 handler 异常变成 400）。
6. 响应一律 `Content-Type: application/json; charset=utf-8` + `Cache-Control: no-store`。
7. 需要解析请求体时设定上限（本插件 `POST` 无 body，可直接忽略/丢弃）。

## 3. Client 半体契约

### 3.1 产物封装（`dsh/lib/client.js`）

必须与原样协议一致（照抄已验证插件的外壳，不要自创）：

```js
window.__ModuleLoader__.load({
  id: "dsh-cli-doctor",
  factory: (require) => { /* esbuild 的 CJS 产物；结尾 return module.exports */ }
});
```

`id` 必须等于包名 `dsh-cli-doctor`（构建脚本自动取 `package.json.name`）。

### 3.2 模块纯度

浏览器模块表只提供：`react`、`react/jsx-runtime`、`react-dom`、`react-dom/client`、
`@deepseek-ai/cordis`、`@deepseek-ai/dsh-client-store`、`@deepseek-ai/dsh-client-ui-slots`、
`@deepseek-ai/dsh-client-ui-primitives`、`@deepseek-ai/dsh-client-ui-dockkit`。

本插件只允许 `require('react')` 与 `require('react/jsx-runtime')`。构建脚本必须做纯度检查：
产物里所有 `require("…")` 的字面量必须落在 `{react, react/jsx-runtime}` 内，否则构建失败。

### 3.3 导出与注册

```js
export const inject = ['slots']
export function apply(ctx) { /* 注册两个 slot，返回/绑定 disposer */ }
```

- 侧边栏入口：`ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist', id: 'cli-doctor', order: 30, label: 'CLI Doctor' }, CliDoctorIcon))`
- 主面板：`ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main', key: 'cli-doctor' }, CliDoctorPanel))`
- `sidebar.panellist` 是 root scope 的 **list** slot（注册字段：`id` 必填，`order`、`label` 可选）；
  `main` 是 root scope 的 **keyed** slot（`key` 必填）。`slots.inject` 是等待声明后再注册，
  两个注册都必须可 dispose（把 disposer 交给 `ctx.effect` 或 `apply` 返回值）。
- 面板组件不带 props；图标组件接收 `{ size, active }`。

### 3.4 面板行为（对齐现有 dashboard 语义，代码独立实现）

- 顶栏：标题、插件版本、当前状态（空闲/诊断中/完成/失败）、主按钮 **「一键诊断当前状态」**。
- 首次打开不自动诊断；只有点击按钮才 `POST /api/cli-doctor/check`（桌面 shell 会转发到 Host）。
  可在挂载时 `GET /api/cli-doctor/health` 取版本，失败不影响面板渲染。
- 诊断可能持续数分钟：按钮进入 loading 并禁用，显示已等待时间；失败显示可读原因 + 重试。
- 结果按 **工具类 / 依赖包类** 两层、按 `homebrew`、`npm_global`、`python_pip`、`rust_bun_uv`、
  `self_updating` 顺序分块渲染；每块显示数量与「有可用更新」数。
- 每个条目至少展示：名称、当前版本、最新版本、升级命令、状态标签。
  状态语义照 `dashboard/app.js` 的 `statusFor` / `recommendationFor` 移植为**纯函数**放在
  `dsh/src/client/view.js` 并单测：
  - `outdated === null || !latest` → 「目标待核验」（unknown）
  - `candidateBelowCurrent` → 「暂不建议」
  - `impact?.checked === false` → 「影响待核验」
  - `impact.conflicts?.length` → 「暂不建议」
  - 其余 → 「建议更新」
- 顶部汇总计数与 `dashboard/app.js` 一致：已发现工具 / 有可用更新 / 建议更新 / 需核验或暂缓 / 目标待核验。
- 报告头显示 `generated_at`、`scope`、`elapsed_ms`；底部固定提示：只读检查、未执行任何升级。
- `skipped` 非空时列出被跳过的检查项。
- 样式：**只用内联 style**，不引入 CSS 文件、不做 DOM 注入、不吃任何全局样式表；
  浅色/深色都用中性色（透明背景 + 继承文字色），避免与主题冲突。
- 可访问性：按钮 `type="button"`、loading 用 `aria-busy`、错误用 `role="alert"`。
- 组件卸载/`dispose` 后不得有残留定时器或未决 setState。

## 4. 报告数据形状（`bin/check.js --json --fast` 实测）

```
{
  generated_at: string, scope: string, elapsed_ms: number, skipped: string[],
  managers: {
    homebrew:      { tools: Item[], deps: Item[] },
    npm_global:    { tools: Item[], deps: Item[] },
    python_pip:    { tools: Item[], deps: Item[] },
    rust_bun_uv:   { tools: Item[], deps: Item[] },
    self_updating: { tools: Item[], deps: Item[] }
  }
}
```

`Item`：`name`、`current`、`latest`（可能 null，也可能形如 `"1.0.0"` 或带 compare 结果）、
`outdated`（bool|null）、`upgrade_cmd`（可能 null）、可选 `note`、可选 `major_jump`、可选
`version_line_anomaly`、可选 `impact: { checked, scope, dependents[], conflicts[], uncertain[], indirect[],
operational_review }`。**渲染必须对未知字段/null 宽容**：任何字段缺失都不能让面板崩。

## 5. 构建与同步

- `node scripts/sync-shared.mjs`：把 `../bin/check.js`、`../bin/python_dependency_audit.py`
  复制到 `dsh/bin/`，并校验 sha256 与源一致；源文件缺失或哈希不符要显式失败。
  **同时生成并维护 `dsh/bin/package.json`，内容精确为 `{"type":"commonjs"}`**：本包 `"type": "module"`，
  没有这个 CJS 边界声明，Node 会把 `bin/check.js` 当 ESM 解析并在 `require` 处直接报错
  （真实故障：`POST /api/cli-doctor/check` 返回 500 `exit-1`）。该文件由脚本生成、需提交，
  并在 stray 检查与 parity 测试中显式放行/断言。
- `node scripts/build-client.mjs`：用 esbuild（devDependency，已装好）把 `src/client/index.jsx`
  打成 `format: 'cjs'`、`platform: 'browser'`、`external: ['react','react/jsx-runtime']`，
  再包 §3.1 外壳，写入 `lib/client.js`；随后跑纯度检查。构建必须**只**写 `lib/client.js`。
- `npm run build` = `sync:shared` + `build:client`。产物 `dsh/lib/client.js` 与 `dsh/bin/**` 需要提交。

## 6. 测试与验收

每个 teammate 必须让自己的测试可独立运行：

- Host：`node --test test/host.test.mjs`（用假 `ctx`/假 `req,res` 覆盖：路由注册与 dispose、
  围栏 4 种拒绝与 1 种放行、405/404、单飞 409、子进程成功/失败/超时路径）。
- Parity：`node --test test/parity.test.mjs`（`dsh/bin/**` 与 `../bin/**` 字节一致 +
  `bin/package.json` 的 CJS 边界声明 + **真实子进程**跑 `node bin/check.js --version` 断言 exit 0）。
  最后这条是 DEFECT-1 的回归门禁：注入式 spawn 测试无法覆盖"vendored 脚本能否被 Node 真正加载"，
  必须留一个不经注入的真实子进程用例。
- Client：`node --test test/client.test.mjs`（jsdom + 假 `window.__ModuleLoader__` 工厂执行
  `lib/client.js`，断言 `inject/apply`、两个 slot 注册参数、命令式渲染面板后能找到
  「一键诊断当前状态」按钮，以及 `view.js` 纯函数分支）。
- E2E（verifier 独占）：真实 `DSH_HOME=.dsh-test` + 真实 profile + 真实 `dsh` 启动。

统一命令：`cd dsh && npm run build && npm test`。

## 7. 环境事实（已由 Lead 实测）

- 运行时 `dsh` CLI：`/opt/homebrew/bin/dsh`，版本 `0.2.0-rc.2`。
- Host 路由服务键：`webServer`，`register({kind,path,handler})` → disposer；匹配规则
  精确 → 最长前缀 → fallback，`/api` 前缀由 dsh-client-connection 占用，本插件用更长的
  `/api/cli-doctor` 前缀，不会被它吞掉。
- 目标 profile：`desktop`（本机 GUI 正在运行的那个，`$DSH_HOME/profiles/desktop`）。
- **禁止**直接写用户的 `~/.dsh`：本地端到端验证一律用 `DSH_HOME=<workspace>/.dsh-test`。
  当前会话的文件沙箱是 workspace-write，写 `~/.dsh` 会 EPERM。
- esbuild 的 postinstall 被 pnpm 拦了，但运行时能自己找到平台包，**可以正常用**，不要去 approve builds。

---

## v2 增补（2026-11-06）— 从"报告页"到"诊断中枢"

> **优先级**：本增补优先于正文 v1 条款；v1 未提及处继续有效。
> **不变的红线**：插件只读、不执行任何升级、不提供"交给 Agent 执行升级"的入口；不声明 `@deepseek-ai/dsh*` peerDependencies；client bundle 白名单仍只有 `react`、`react/jsx-runtime`。
> 背景与设计依据见仓库根 `dsh-cli-doctor-optimization-design.md`、`.review/*.md`。

### v2.1 新增/变更 Host 路由（全部受 v1 §2 围栏、405/404 语义约束）

| 方法 | 路径 | 响应 |
|---|---|---|
| GET/HEAD | `/api/cli-doctor/health` | `200 {ok, version, busy, capabilities:{snapshot:true,history:true,cancel:true}, lastCheck:{checkedAt,mode,ageMs}\|null}` |
| GET/HEAD | `/api/cli-doctor/snapshot[?full=1]` | `200 {ok:true, snapshot:{checkedAt,mode,elapsedMs,ageMs,stale,summary,report?}\|null, busy, cache:{ttlMs,autoCheck}}`；`?full=1` 才带完整 report |
| GET/HEAD | `/api/cli-doctor/status` | `200 {ok:true, busy, running:{startedAt,elapsedMs,mode,waiters}\|null, lastCheck:{checkedAt,mode,ageMs}\|null, cache:{ttlMs}}` |
| GET/HEAD | `/api/cli-doctor/history[?limit=N]` | `200 {ok:true, entries:[{checkedAt,mode,elapsedMs,summary}]}`（新→旧，默认 20，上限 100） |
| POST | `/api/cli-doctor/check[?mode=fast\|full][&force=0]` | `200 {ok:true, report, checkedAt, mode, elapsedMs, cache:'fresh'\|'hit'\|'attached', shared}` |
| POST | `/api/cli-doctor/check/cancel` | `200 {ok:true, cancelled:<bool>}` |

- **不再返回 409 busy**：已有诊断在跑时，新请求 attach 同一次 run，等它结束后返回同一份结果（`cache:'attached'`，`shared:true`）。同一时刻仍只 spawn 一个子进程。
- `force=0` 且快照未过期（`ageMs < ttlMs`）时直接返回缓存（`cache:'hit'`）；默认 `force=1`（保留 v0.2 每次点击必跑的行为）。
- 取消：向子进程发 SIGTERM，5 s 后 SIGKILL（POSIX 用 detached + 进程组，Windows 用 `taskkill /T /F`）；所有在当前 run 上等待的请求收到 `500 {ok:false,error:'cancelled'}`；`busy` 必须在子进程真正 close 后才复位。
- 错误码新增 `cancelled`；其余沿用 v1（`forbidden` / `method` / `not-found` / `timeout` / `output-too-large` / `invalid-json` / `spawn-error` / `exit-N` / `signal-X`）。诊断失败（`POST /check` 的 500）响应体为 `{ok:false, error:<code>, detail?:<string≤2KB stderr 尾>, elapsedMs?:<number>}`。
- 无快照时 `/snapshot` 返回 `200 {ok:true, snapshot:null, ...}`（不是 404）。

### v2.2 Host 状态、持久化与配置

- 内存态：`snapshot = {report, checkedAt, mode, elapsedMs}`；`history = [{checkedAt, mode, elapsedMs, summary}]`（≤ `keepHistory` 条，只存摘要）。
- `summary` 形状（≤ 1 KB）：`{toolCount, depCount, updateCount, recommendedCount, reviewCount, unknownCount, conflictCount, uncertainCount, generatedAt, checkedAt, mode, stale}`；其中 `conflictCount`/`uncertainCount` 统计**依赖层** `impact.conflicts` / `impact.uncertain` 非空的条目数（补充 v1 只统计工具层的口径，不改变 v1 五个计数语义）。
- **落盘**：`<dataDir>/state.json`，`dataDir = config.dataDir || ($DSH_HOME || ~/.dsh)/storages/cli-doctor`；形状 `{schemaVersion:1, snapshot:{report,checkedAt,mode,elapsedMs}, history:[...]}`。
  - 读取失败/JSON 损坏：忽略并从空状态启动，**不得抛错**；写失败只写日志，不得影响响应。
  - 原子写：同目录临时文件 + `fsync` + `rename`；目录 `0700`、文件 `0600`。
  - 测试必须注入临时 `dataDir`（或 `persist:false`），**禁止写用户真实 `~/.dsh`**；`apply()` 加载不得阻塞超过 50 ms。
- Host 不自带定时器：自动检查由 client 在打开面板时按 stale-gate 触发；Host 只负责快照/TTL/共享请求。
- 子进程：`mode=full → ['--json','--no-update']`；`mode=fast → ['--json','--fast','--no-update']`；响应必须带 `mode`，面板对 fast 结果必须显式标注（v0.3.0 客户端默认只用 full）。
- spawn env：`{...process.env, HOMEBREW_NO_AUTO_UPDATE:'1', HOMEBREW_NO_ANALYTICS:'1', PIP_DISABLE_PIP_VERSION_CHECK:'1', NO_COLOR:'1'}`（用户已有值时以用户值优先；测试断言）。
- 配置键（`cordis.patch.yml` 默认块，代码内 `resolveConfig` 兜底）：`autoCheck:true`、`staleAfterHours:12`、`keepHistory:20`、`checkTimeoutMs:900000`（现有 8 min 小于最坏路径 >13 min）；测试 seam 保留 `checkPath/execPath/spawn/timeoutMs/maxOutputBytes/logger/dataDir/persist`。
- 环境变量 seam（仅测试/集成隔离）：`CLI_DOCTOR_CHECK_PATH`（v1 已有）、`CLI_DOCTOR_AUTO_CHECK=0|1`（默认 1，透出到 `/snapshot.cache.autoCheck`，客户端据此决定是否自动触发）。

### v2.3 客户端行为（v0.3.0 第一批）

- 新增模块级 store（`dsh/src/client/store.js`）：`{phase:'idle'|'running'|'done'|'error', report, checkedAt, mode, error, autoStarted}`；订阅用 `useSyncExternalStore`（无则退化为 `useState/useEffect`），`dispose` 时 reset。
- **覆盖 v1 §3.4:141**：组件卸载**不再 abort 在途请求**，状态保留在 store 中跨挂载存活；取消只能由用户点"取消"（调 `POST /check/cancel`）。
- 挂载引导（顺序固定）：
  1. `GET /health` → version / busy；
  2. `GET /snapshot?full=1` → 有快照立即渲染（phase='done'），记录 `cache.ttlMs/autoCheck`；无快照进入空态；
  3. `autoCheck` 为真且（无快照 或 `ageMs > ttlMs`）时自动 `POST /check`（full）一次；同一 store 生命周期只自动触发一次；若已有 run 则靠 attach 共享；
  4. running 时 1 s 刷新等待时长；可取消。
- 结果渲染保留 v1 §3.4 全部要求（五计数、五生态分块、工具/依赖两层、未知字段容错、只读 footer、唯一滚动容器 `data-dsh-cli-doctor-scroll`），并新增：
  - 顶部相对时间与过期提示（"上次诊断 X 前 / 数据已过期"）；
  - **依赖语义修复**：依赖条目无 `outdated` 时，状态显示「候选更新 · 待核验」（review 色），建议显示「依赖更新需人工核验」；不得再出现「有可用更新」+「无法判断」并存；
  - 汇总计数保持工具层口径，另增「依赖冲突 N / 依赖待核验 N」两格（N>0 才渲染）；
  - 自动检查/取消用 `aria-busy` 与 `aria-live` 正确表达（只在 phase 变化播报，禁止每秒刷屏）；
  - 状态色改为 `var(--dsw-alias-*, 回退值)`（映射见设计文档附录 E），不得新增硬编码语义色；
  - 仍只 require `react` / `react/jsx-runtime`，纯度门禁不变。

### v2.4 模块基线（0.2.2-rc.1 实测，替代 v1 §3.2 的 9 项清单）

浏览器 `staticModules` 实为 11 项：`react`、`react/jsx-runtime`、`react-dom`、`react-dom/client`、`@deepseek-ai/cordis`、`zod`、`@tanstack/react-virtual`、`@deepseek-ai/dsh-client-store`、`@deepseek-ai/dsh-client-ui-slots`、`@deepseek-ai/dsh-client-ui-primitives`、`@deepseek-ai/dsh-client-ui-dockkit`。
本插件构建白名单 **仍只开 `react` 与 `react/jsx-runtime`**，v0.3.0 不新增；`dsh.client.inject` 暂保留现状（v0.4 清理）。

### v2.5 测试与验收（v0.3.0 第一批）

- `cd dsh && npm test` 全绿；新增覆盖：并发共享同一 run、缓存命中/强制刷新、取消、快照与持久化往返、损坏文件容错、TTL 语义、依赖语义一致性、自动检查只触发一次、切页状态恢复、fast/full 参数与 env 注入。
- e2e：更新 `e2e-api`（并发 200 + snapshot/status/cancel/persistence）、`view-contract`、`panel-behavior`；使用 `DSH_HOME=<repo>/.dsh-test`，不碰 `~/.dsh`；在当前运行时（desktop 0.2.2-rc.1 / PATH dsh 0.2.1-rc.5）跑通。
- README：修正 Git 安装自相矛盾；补"结果缓存 / 过期自动检查 / 可取消 / 只读边界（不执行升级、不提供 Agent 执行）"。

### v2.6 环境事实补充

- desktop 运行时 **0.2.2-rc.1** 在 `app.asar` 内；PATH 上 `dsh` 为 **0.2.1-rc.5**；`~/.dsh/profiles/node_modules/@deepseek-ai/*` 多为指向 0.2.1-rc.5 的链接（部分断链）。平台 API 取证以 0.2.2-rc.1 为准。
- 本地 e2e 一律 `DSH_HOME=<workspace>/.dsh-test`。

### v2.7 第一批范围（2026-11-06 定稿）

- **Host**：共享请求（去 409）、内存快照、`/snapshot`、`/status`、`/history`、`/check/cancel`、落盘持久化、env 卫生、TTL 暴露。
- **Client**：模块 store、挂载引导与自动检查、取消、快照恢复、依赖语义修复、主题 token、过期提示。
- **不做（后续批次）**：工具栏搜索/筛选/排序、紧凑行（第二批）；徽标/通知/agent 工具/prompt 命令（第三批）；配置表单（后置，已决定暂不做）；"交给 Agent 执行升级"（**永久不做**）。

### v2.8 面板操作（2026-11-06 第二批-1：复制报告 + 汇总卡片筛选）

#### 复制诊断报告（只读导出）

- 面板在已有报告时提供两个复制动作：
  - 主按钮「复制报告」：复制 **AI 友好的 Markdown**，由纯函数 `buildMarkdownReport(report, meta)` 生成（必须可单测，不依赖 React/DOM）。
  - 次按钮「复制原始 JSON」：复制 `JSON.stringify(report, null, 2)`（check.js 原始报告，不加工）。
- Markdown 报告必须包含：标题；生成时间 / 检查时间 / 模式 / 耗时 / 范围 / 插件版本；汇总计数（含依赖冲突/待核验）；按生态分组的**可行动工具**明细（名称/当前/目标/状态/建议/升级命令/依赖影响摘要/note）；依赖**冲突与待核验**明细；已是最新工具的名称列表；`skipped`/降级说明；只读策略与状态语义说明；数据来源。不得出现任何执行升级的指令或"请运行"式诱导。
- 剪贴板：优先 `navigator.clipboard.writeText`；不可用或失败时**不得抛错、不得注入全局样式/DOM**，改为在面板内渲染只读 `<textarea>`（React 渲染，内联样式）显示同一文本供手动复制，并给出可读提示。
- 复制成功后 2 秒内显示「已复制」反馈（`aria-live="polite"`）；失败显示可读原因。复制动作不发网络请求、不改变报告。
- 现有剪贴板不可用的降级路径必须可单测（注入 clipboard seam）。

#### 汇总卡片即时筛选

- 顶部 5 个汇总格改为 `<button type="button" aria-pressed>`；点击后以**同一判定函数**过滤下方工具列表，再次点击或点「清除筛选」取消：
  - 已发现工具 → 全部（清除筛选）；
  - 有可用更新 → `statusFor(item,'工具')[1] ∈ {update, review}`；
  - 建议更新 → `recommendationFor(item,'工具')[1] === 'recommended'`；
  - 需核验或暂缓 → `recommendationFor(item,'工具')[1] ∈ {review, blocked}`；
  - 目标待核验 → `statusFor(item,'工具')[1] ∈ {unknown, anomaly}`。
  判定必须与 `summarize()` 五计数复用同一纯函数（禁止复制条件），保证卡片数字与筛选结果一致。
- 筛选状态进 client store，跨挂载保留，`dispose` 时重置。
- 筛选生效时：只渲染匹配的工具卡；无匹配的生态分块隐藏；依赖层隐藏并显示一行说明（依赖计数仍在汇总/分块头）；分块头显示「匹配 N / 共 M」；空结果提供清除入口。
- 卡片计数保持全局口径（不随筛选变化）；活动卡 `aria-pressed="true"` 且有可见选中样式（使用主题 token，不新增硬编码色）。
- 纯函数（判定 + Markdown 生成）放在 client 模块内，必须由 `node --test test/client.test.mjs` 覆盖；JSX 与 DOM 只做接线。

### v2.9 降级可见性（2026-12-06，M1）

**背景（实测）**：2026-12-05 的真实检查耗时 626 s，`python_pip.latest_checked=false`、`deps=0`，但 `skipped` 为空且无人生产 `degraded`；面板因此显示「依赖冲突 0 / 待核验 0 / 目标待核验 66」，比实际更"干净"。

- Host 新增纯函数 `degradeReport(report)`（必须可单测），产出 `degraded: [{manager, reason, detail}]`：
  - `manager.latest_checked === false` → `reason:'latest-unchecked'`；`detail` 优先带 `mirror_used`（例：`主源与镜像均超时：https://pypi.tuna.tsinghua.edu.cn/simple`）。
  - `manager.dependency_checked === false`（当前仅 `python_pip` 有该字段）→ `reason:'dependency-unchecked'`。
  - manager 存在但 `tools` 与 `deps` 皆空、且 `skipped` 未提及该 manager → `reason:'empty-coverage'`。
  - `report.skipped` 非空 → 每个条目一条 `reason:'skipped'`（`manager` 取条目冒号前的生态名，缺失时为 `unknown`）。
- `summary` 增加 `degraded`（数组）与 `degradedCount`；`/snapshot`、`/health.lastCheck`、`/status.lastCheck`、`/history[].summary` 一律带上。
- **快照保护**：一次 run 若 `degradedCount > 0` 而当前 `state.snapshot` 的 `degradedCount === 0`，则**不覆盖** `state.snapshot`（保留上一份完整结果），仍写入 history，并记录 `state.lastDegraded = {checkedAt, mode, elapsedMs, degraded, report}`；`/snapshot` 增加 `degradedRun: {checkedAt, degraded} | null`。若没有健康快照或上一份同样降级，则照常覆盖。`POST /check` 始终返回**本次**真实 report 与 `degraded`。
- `/status.running` 增加 `phase` 与 `stage`：由子进程 stderr 的阶段标记推导（`[brew] 刷新 formula 索引` → `brew-update`；`[pip] 正在比对` → `pip-outdated`；`[pip] 主源失败，切换清华镜像` → `pip-mirror-fallback`；无标记 → `running`），`stage` 为最近一条标记文本（≤120 字符）。不得伪造百分比。
- Client：`degradedCount > 0` 时汇总区渲染降级条（列出受影响生态 + 原因 + 「该生态未联网核对，不计入冲突/待核验结论」）；受影响生态分块头显示降级标记；依赖风险格标注「不含未核对生态」；`degradedRun` 存在时顶部提示「最近一次检查已降级，当前显示的是上一次完整结果」。Markdown 导出必须包含 `degraded` 段落（已有骨架，补齐 Host 字段）。

### v2.10 快速失败与配置（2026-12-06，M2）

- 上游共享检查器 `bin/check.js`（跨 Skill / CLI / Codex / DSH 四端，**由独立任务修改**）：
  - pip outdated 前做**索引可达性预检**（≤8 s）；不可达则跳过两次长超时尝试，直接 `latest_checked=false` 并 `skipped.push('Python/pip: 索引不可达（<url>），未核对最新版本')`。
  - 两次尝试的超时改为可配置：env `CLICHR_PIP_TIMEOUT_MS`（默认 90000，替代硬编码 300000）。
  - 任何"未联网/未核对"失败都必须写 `skipped` 原因（现状只在"未安装"时写）。
  - 不改变报告字段形状（仅新增 `skipped` 条目）；`--fast` 行为不变。
- 插件侧新增配置键（`cordis.patch.yml` + `resolveConfig`）：`pypiIndex`（string，非空时为 check.js 追加 `--pypi-index <url>`）、`pipTimeoutMs`（默认 90000，透传 env `CLICHR_PIP_TIMEOUT_MS`）。
- 验收：索引不可达时 **≤90 s** 返回带 `skipped`/`degraded` 的结果，而不是 ~10 分钟；阶段在 `/status` 可见；取消仍可用。

### v2.11 展示元数据（2026-12-06，M4）

- `dsh/package.json`：`exports` 增加 `"./locale/*.json": "./locale/*.json"` 与 `"./icon": "./icon.svg"`；`files` 增加 `locale`（`icon.svg` 已在）。**Lead 已完成**（含 `dsh/locale/{zh,en}.json`）。
- `dsh/locale/zh.json`、`dsh/locale/en.json`：`meta.title`、`meta.description`，描述必须与 v0.3 实际能力一致（只读、缓存、过期自动检查、可取消、复制报告、汇总卡筛选）；英文用 sentence case。
- 不设置 `meta.detail`（沿用包 README 作为 detail 文档）。
- e2e：断言 exports/files 完整、两个 locale JSON 可解析且含非空 `meta.title`/`meta.description`、`icon.svg` 为可解析 SVG 且 ≤256 KiB；发布前用 `npm pack --dry-run` 核对实际打包清单。
- 目录收录（awesome-dsh-plugin.com 索引）只做**只读核对**并产出 PR 草稿；向第三方仓库提交需用户单独批准。

### v2.12 本批次范围与不做（2026-12-06 定稿）

- **本批次（M1–M4）**：v2.9 降级可见性 + 快照保护 + 阶段；v2.10 快速失败（上游 `bin/check.js` + 插件配置）；在 DSH **0.2.2-rc.5** 上重跑全量 e2e 并钉住 `EXPECTED_CLIENT_SHA256`；v2.11 展示元数据。
- **明确不做**：后台定时检查（用户决定保持手动检查）；向第三方目录仓库提交 PR（需单独批准）。
- **e2e 护栏调整**：`bin/` 从"严格保护"移到"共享评审"类别——允许改动，但必须同时满足：根 `npm test`（`node bin/check.js --no-update --fast`）exit 0、Codex smoke exit 0、`dsh/bin/**` 与 `bin/**` 字节一致，并打印 `git diff --stat -- bin` 供评审。

## v2 增补二（2026-12-06，第二批 N1–N7）

> 事实来源优先级：本节 > v2.9–v2.12 > v1 正文。平台 API 以 **DSH 0.2.2-rc.5 实测**（`cordis_inspect_query`）为准：
> `tools.register(definition: ToolDefinition, options?) → disposer`（`ToolDefinition = ToolSchema{name,description,parameters} + output{schema,render,presentationMeta?} + execute(args, exec)`，保留名 `run_code`）；
> `systemPrompt.section(section: PromptSection) → disposer`（`{name, order, text: string | (ctx) => string, interpolate?, complete?}`，同层重名抛错）；
> client `locale.register(ns, locale, dict) → disposer` / `locale.bind(ns) → Translate` / `getSnapshot()+subscribe()`；`plugins.row.config`（keyed，key=`<包名>#<row id>`）。
> 实现前必须用 `cordis_inspect_query` 复核；偏差先回报 Lead。

### v2.13 Agent 只读工具 + prompt 摘要（N1）

- Host 用**可选注入**：`ctx.inject(['tools'], c => c.effect(() => c.tools.register(toolDefinition())))`、`ctx.inject(['systemPrompt'], c => c.effect(() => c.systemPrompt.section({ name: 'cli-doctor.summary', order: <有限数>, text: () => summaryLine() })))`；服务缺失时静默不注册，并在 `/health.capabilities` 增 `tool` / `prompt` 布尔值。
- 工具名 `cli_doctor_report`，**只读**：只读内存/落盘快照，**绝不触发诊断**（用户决定保持手动检查）。无快照或已过期时返回 `hint`，提示让用户在面板点「一键诊断」。
  - `parameters`：JSON Schema 对象（`additionalProperties: false`），仅可选 `includeDetails: boolean`（是否附带可行动工具名列表，≤50 条）。
  - `output.schema`：摘要形状（`available/checkedAt/ageMs/stale/mode/summary/degraded/degradedRun/hint`）。
  - `render(args, value)` 返回文本 ContentBlock；`execute` 不得抛未捕获异常、不得 spawn 子进程、不得写盘。
- prompt 摘要 ≤400 字符，含「上次检查时间 + 模式 + 五计数 + 依赖冲突/待核验 + 是否过期/降级」；无快照时返回空串（若装配对空串报错，则改为一行「CLI Doctor：暂无最近诊断」）。
- 严禁出现"请运行/立即升级/交给 Agent 执行"类文本；工具描述必须写明只读与不执行升级。

### v2.14 侧栏徽标（N2，仅徽标，无定时器）

- 图标组件在 `sidebar.panellist` 行内自绘徽标：数据来自**一次性** `GET /snapshot`（**不带 `full=1`，只取摘要**，挂载时取一次，**禁止 setInterval/轮询**）+ 订阅 client store（面板完成检查后自动更新）。
- 显示规则：无快照、`stale === true` 或 `summary.updateCount === 0` → **不显示**（避免 `0` 徽标噪声）；否则显示 `summary.updateCount`（>99 显示 `99+`）；`degradedCount > 0` 时仍显示但带 `data-degraded="true"`（样式用主题 token）。
- `label` 保持静态 `CLI Doctor`；徽标为装饰性（`aria-hidden`），计数在面板标题区另有可读文本。
- 不得注册任何定时器；dispose 时清理订阅。

### v2.15 面板第二批（N3 + N7）

- 工具栏（常驻、位于汇总区之下）：搜索（匹配 `name/current/latest/upgrade_cmd/note/impact.scope`，150 ms 防抖，`/` 聚焦、`Esc` 清空）、生态多选、状态多选（复用 `toolMatchesSummaryFilter` 与依赖层开关）、排序（严重度 / 名称）、「只看可行动」快捷、分组保持生态。
- 紧凑行（默认，约 48 px）+ 按需展开详情；密度切换（紧凑 / 标准）；展开集合、筛选、排序、密度全部进 store（跨挂载保留）。
- 命令复制：行内「复制命令」（仅 `showCommand` 成立时）与工具栏「复制全部建议命令」（**只含 `recommended`**，附来源注释）；复用 `clipboard.js` seam 与只读 `<textarea>` 降级。
- 历史 diff：新增「与上次相比」区块（新增可更新 / 已解决 / 新增依赖冲突），用 `/history?limit=2` 或快照 + history 比较；无上次记录时隐藏。
- fast 入口：工具栏「快速检查（不联网比对版本）」→ `POST /check?mode=fast&force=1`；结果必须显式标注 mode 与 caveat（复用 `modeLabel` / `modeCaveat`），且 fast 结果不得作为升级结论。
- 保留 v1 §3.4 与 v2.3/v2.8/v2.9 全部渲染契约、唯一滚动容器、纯度（只 require `react` / `react/jsx-runtime`）。

### v2.16 完成通知（N4）

- 注册 `shell.overlay`（list/root）一个条目：仅在**用户手动或过期自动检查完成且存在可行动项**时出现；内容含计数、「查看看板」（切到面板并聚焦）、「忽略」；信息级 20 s 自动消失；默认 click-through，仅自身开启 pointer events。
- **必须**在可见视口元素上声明 `data-window-drag-exclude`（含嵌套拖动行时用 `data-window-drag-controls`），遵循 0.2.2-rc.1 升级指南；dispose 时移除注册与定时器。
- 不得在无检查完成事件时主动弹出；不得阻塞输入。

### v2.17 UI 文案 locale 化（N5）

- client `apply` 通过 `ctx.get('locale')` **可选**接入；注册命名空间 `cliDoctor` 的 `zh` 与 `en` 两套字典（untyped `register(ns, locale, dict)` 或 typed + module augmentation），`bind('cliDoctor')` 取 `t`；服务缺失时回退内置中文常量，**不得因缺服务而崩溃或空白**。
- 所有可见 UI 文案（按钮、状态、汇总标签、建议与解释、错误、降级条、导出报告固定句）改为字典驱动；`view.js` / `report.js` 保持纯函数，文案通过可注入字典提供（默认 zh），测试可断言 en 输出。
- check.js 产出的报告正文（`scope` / `note` / `operational_review`）仍为中文，不在本次范围。

### v2.18 Config schema + 配置页（N6）

- Host 用 **top-level await + 动态 import** 导出 `Config`（`@deepseek-ai/schemastery`）：`let Config; try { const z = (await import('@deepseek-ai/schemastery')).default; Config = z.object({...}) } catch { /* 保持 undefined */ }`。**import 失败时插件必须仍能加载**并退回 `resolveConfig`。
- schema 只声明**已实现**的配置键（`autoCheck` / `staleAfterHours` / `keepHistory` / `checkTimeoutMs` / `pypiIndex` / `pipTimeoutMs` / `badge` / `notify` / `density` / `grouping` / `locale` / `ignore` 中实际落地者），默认值与 `resolveConfig` 一致。
- `dsh/package.json` 增加普通 `dependencies: { "@deepseek-ai/schemastery": "~3.19.0" }`（**非 peer**，不触发 DSH peer 兼容闸门）；本地 `link:` 安装需在 `dsh/` 执行 `npm install`（写入 README）；e2e 必须覆盖「有 schemastery」与「无 schemastery」两条加载路径。
- Client 注册 `plugins.row.config`（key `dsh-cli-doctor#cli-doctor`），用 `ctx.configForms.get('cli-doctor')` 读写，处理 `view: 'summary' | 'page'` 两种 ownerProps；无 schema 时显示只读说明，不崩。
- 仍**不得**声明任何 `@deepseek-ai/dsh*` peerDependencies。

### v2.19 第二批范围、版本与验收

- 范围：N1（v2.13）、N2（v2.14）、N3+N7（v2.15）、N4（v2.16）、N5（v2.17）、N6（v2.18）。
- **不做**：后台/定时检查（用户决定保持手动）；执行升级；"交给 Agent 执行"入口；`require` 任何 Harness Client 包（primitives 等）；抢占 `sidebar.toggle.badge`；虚拟化。
- 版本：四处（`package.json` / `SKILL.md` / `plugin.json` / `dsh/package.json`）联动 bump 到 **0.4.0**，CHANGELOG 的「未发布（M1–M4）」段改为正式 `## 0.4.0` 并补 N1–N7 条目。
- 验收：`cd dsh && npm run verify` 全绿；e2e 9/9（rc.5）；`codex-decouple` 全绿；`npm pack --dry-run` 清单含新增文件且不含 test/scripts；`EXPECTED_CLIENT_SHA256` 更新为最终产物。

---

## v3 增补（2026-12-15）— 从诊断到行动方案

> 本节优先于上文冲突处；未提及的既有契约继续有效。红线不变：**只读、不执行升级、不提供交给 Agent 执行升级的入口、客户端仅 require `react` / `react/jsx-runtime`、不声明 `@deepseek-ai/dsh*` peerDependencies。**

### v3.1 客户端行动方案

- 新增纯模块 `dsh/src/client/plan.js`（无 React、无 DOM、无网络、无副作用），导出：
  - `PLAN_BUCKETS = ['blocked','safe','review','unknown']`。
  - `buildActionPlan(report, dict)`：只遍历工具层（依赖层不生成升级命令），复用 `groupReport` / `recommendationFor` / `statusFor` 的判定，按 recommendation tone 分组：`recommended → safe`、`blocked → blocked`、`review → review`、`unknown → unknown`；`steady` 不入组。返回 `{buckets, counts:{blocked,safe,review,unknown,total}, primary, dependencyRisks, dependencyRiskCount, conflictCount, uncertainCount}`。
    - `primary` 优先级：blocked > safe > review > unknown > `done`（无行动）。
    - 每个工具条目字段：`key`（`manager:name`，重名追加 `#n`）、`manager`、`name`、`current`、`latest`、`status`、`statusTone`、`recommendation`、`recommendationTone`、`rationale`、`command`、`showCommand`、`majorJump`。
    - `showCommand` 必须同时满足：存在 `upgrade_cmd`、`outdated === true`、`!candidateBelowCurrent(item)`、`recommendationTone !== 'blocked'`；仅 `safe` 桶在 UI / Markdown 中展示命令。
    - `dependencyRisks` 为依赖层 `impact.conflicts.length > 0 || impact.uncertain.length > 0` 的条目：`{key,manager,name,current,latest,conflicts,uncertain}`；`conflictCount` 统计有冲突的依赖数，`uncertainCount` 统计有待核验项依赖数，`dependencyRiskCount` 为去重后的风险依赖数。
    - 对 `null` / 损坏 / 缺失字段宽容；空报告返回空桶、全零计数、`primary:'done'`。
  - `buildActionPlanMarkdown(report, meta)`：固定包含标题、只读声明、插件版本/检查时间/模式/耗时（有则输出）、快速档/过期/降级/受保护降级 run 警示、下一步结论、四段分组、依赖风险、执行后复验与数据来源。只对 safe 且 `showCommand` 的条目输出「命令（仅人工核对）：`…`」；阻塞组不得导出命令；已是最新工具不得出现在方案中。全部固定句走字典，`dict` 默认 zh 且必须支持 en。
- 面板在汇总区之后（工具栏之前）新增两个 `div` 区域（不要使用 `<section>` / `<h3>` / `<h4>`，以免改变既有列表查询与生态分块选择器）：
  - **决策简报** `data-dsh-cli-doctor-brief`：显示 `plan.brief.title`、按 `primary` 的标题与说明、非零桶的计数 chip（`data-dsh-cli-doctor-brief-chip="<bucket>"`）。按钮「查看行动方案 / 收起行动方案」带 `aria-expanded`，控制 store 的 `planOpen`。
  - **行动方案**（`planOpen === true` 才渲染）`data-dsh-cli-doctor-plan`：四个桶区块 `data-dsh-cli-doctor-plan-section="<bucket>"`，每条目 `data-dsh-cli-doctor-plan-entry="<bucket>"` 与 `data-dsh-cli-doctor-plan-key`，依赖风险项 `data-dsh-cli-doctor-plan-dependency`。安全且 `showCommand` 的条目显示 `<code>` 命令和「复制命令」；阻塞/人工核验/待核验组绝不显示命令。`planOpen` 为 true 时快速档/过期/降级/降级 run 警示必须可见。顶部「复制行动方案」走既有剪贴板 seam，kind 为 `plan`，失败进入既有只读 textarea 降级并显示 `copy.kind.plan`。
- `store.js` 新增 `planOpen:false` 初始状态与 `setPlanOpen(value)`；`planOpen` 与其它 UI 状态一样跨挂载保留，`resetStore()` / dispose 后复位。决策简报和行动方案的高度、按钮和标题不得把面板变成第二滚动容器；唯一滚动容器仍是 `data-dsh-cli-doctor-scroll`。
- `view.js` 的既有 `recommendationFor` / `statusFor` / `summarize` 语义与数量口径不变；新增 plan 模块不得复制或悄悄改变这些判定。
- zh/en 字典必须键集相同且非空；新增 `plan.*` 与 `copy.kind.plan`。

### v3.2 `cli_doctor_report` 的只读计划投影

- `TOOL_PARAMETERS` 在原有 `includeDetails` 之外新增可选 `includePlan: boolean`，`additionalProperties:false` 保持。未传 / 非 true 时输出与 0.4.0 完全兼容，不出现 `plan` 键。
- `includePlan:true` 时，规范输出新增 `plan` 对象，schema 为：
  - `counts: {blocked, safe, review, unknown, dependencyRisks}`（完整计数，不受名单截断影响）；
  - `blocked` / `safe` / `review` / `unknown`：工具名字符串数组，每组最多 **30** 个；超出时继续计数并将 `truncated:true`；
  - `truncated: boolean`。
  - 分组按 Host 的 `recommendationTone`（与客户端同义，仅工具层），`steady` 不入组；`dependencyRisks` 统计依赖冲突或待核验的依赖数；重名工具名按 `#2` 区分。
  - **不得包含 `upgrade_cmd` 或任何命令文本**；工具描述说明命令只能让用户打开面板复制。
- `execute` 在无快照 / 异常 catch 路径下：请求了 `includePlan` 也要返回全零的空 plan（不省略 `plan` 键）；任何情况下都不 spawn、不写盘、不抛未捕获异常。
- `render` 在存在 `plan` 时追加「行动分组…」「可安全更新：…」「行动计划不含升级命令…」行，截断时提示打开面板；未请求 plan 时渲染文本不变。仍以「只读」与「不执行任何升级」收口，不得出现执行诱导。
- 输出 schema 的 `plan` 属性可缺省（不在 `required` 列表中）；`available/checkedAt/ageMs/stale/mode/summary/degraded/degradedRun/hint` 的原有 required 不变。

### v3.3 版本与验收

- 四处版本联动到 **0.5.0**；CHANGELOG 增加 `## 0.5.0`；根 README / README.en 的「当前版本」同步从 0.3.0 更新为 0.5.0；`dsh/README.md` 与 locale 展示描述补行动方案。
- `cd dsh && npm run verify` 全绿；既有 254 条测试不得回归，并新增 plan 纯函数 / Markdown / jsdom DOM / host agent plan 覆盖。
- e2e：更新 `host-surfaces.mjs` 对 `includePlan` 的断言；在 **DSH 0.3.0-rc.2**（当前桌面运行时，使用 app 内 `runtime/cli/bin/dsh`）与既能跑的 0.2.2-rc.5 上均复跑真实 profile 阶段；`EXPECTED_CLIENT_SHA256` 更新为新 `lib/client.js`；`npm pack --dry-run` 仍为 12 个文件（新增 plan 模块已打进 `lib/client.js`，`src/client` 本就不单发；无 test/scripts/node_modules）。

### v3.4 DSH 0.3 Desktop 认证门禁修复（0.5.1）

- **背景事实（DSH 0.3.0-rc.2 实测）**：Desktop 主进程通过 `dsh-host-authentication-desktop` 为自有 Host 注入私有、进程内的 Cookie `dsh-desktop-session=<secret>`；`forwardWebRequest` 转发 `dsh-app://app` 请求时删除 `origin`、`cookie`、`sec-fetch-site`，再以该 Cookie 发往 `127.0.0.1`。与此前 Web 端/0.2 Desktop 的 `dsh-auth-*` browser-session cookie 不同。旧插件只认 `dsh-auth-*`、`sec-fetch-site: same-origin` 或 `Origin` 三者之一，因此把真实 Desktop 的 `/health`、`/snapshot`、`POST /check` 都拒绝为 403，面板显示「检查未完成：请求被拒绝：面板未获得本机授权，请从本机 DSH 界面重试。」
- `carriesBrowserAuthCookie` 必须同时接受旧 `dsh-auth-*` 前缀与 **精确的 `dsh-desktop-session` Cookie**（值非空）；仅在 Cookie 段名精确匹配，`x-dsh-desktop-session=…`、`dsh-desktop-session-extra=…`、空值均不得通过。
- 该 Cookie 只是同源围栏的「Desktop 转发标记」，不是凭证校验：真实凭证仍由 DSH Host connection authentication 在插件路由之前验证。loopback socket、loopback Host、同源 Origin / 跨站拒绝检查不得放宽；不带任何标记的请求仍 403（或先被 Host auth 拒绝）。
- Host 单测必须覆盖：`dsh-desktop-session` 标记让 GET `/health` 与 POST `/check` 成功且只 spawn 一次；近似名/空值仍 403；旧 `dsh-auth-*` 路径不回归。
- 验收：`cd dsh && npm run verify` **262/262** 全绿（旧 261 条不得回归）；e2e 在 DSH 0.3.0-rc.2 与 0.2.2-rc.5 的既有 profile/浏览器阶段通过（Host 0.3 auth gate 的 HTTP e2e 仍用 browser-session，Desktop session 用 Host 模块单测 + 真实 DSH Desktop 面板复验）。真实 DSH 0.3.0-rc.2 Desktop 中带 `dsh-desktop-session` 的面板诊断必须从 403 恢复为「诊断完成」，并产出正常快照。
- 版本四处联动到 **0.5.1**，`EXPECTED_CLIENT_SHA256` 更新（构建会把版本号注入 client bundle）；e2e 新增桌面认证回归说明。
