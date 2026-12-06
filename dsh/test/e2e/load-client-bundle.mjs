#!/usr/bin/env node
/**
 * Independent loader harness for `dsh/lib/client.js` (CONTRACT v2).
 *
 * Executes the shipped bundle exactly the way the DSH Web GUI does — through a
 * fake `window.__ModuleLoader__` — and then checks the two seats, their
 * disposers and the panel's first paint. It deliberately shares no code with
 * the author's `test/client.test.mjs`:
 *
 *   - no jsdom: the bundle registers components, it does not touch the DOM
 *     until render time, and the first paint is produced by `react-dom/server`;
 *   - the `require` passed to the factory is an allowlist: anything other than
 *     `react` / `react/jsx-runtime` throws, which is what proves the bundle only
 *     needs the two modules the contract names;
 *   - the panel component is rendered with the real React from the package's
 *     devDependencies, so hooks and JSX actually run;
 *   - v2: the shipped bytes must carry the snapshot/status/cancel wiring and the
 *     dependency-status copy (§v2.3), and the first paint must not promise "no
 *     automatic diagnosis" any more (an auto check exists but runs in effects,
 *     so it is invisible to a static render).
 *
 * Usage:
 *   node dsh/test/e2e/load-client-bundle.mjs [bundle-path]
 */

import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const PKG_ROOT = path.resolve(HERE, '..', '..')
const BUNDLE = process.argv[2] ?? path.join(PKG_ROOT, 'lib', 'client.js')

/** The only modules the browser module table gives this plugin (CONTRACT §3.2). */
const ALLOWED_REQUIRES = new Set(['react', 'react/jsx-runtime'])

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

function section(title) {
  process.stdout.write(`\n---- ${title} ----\n`)
}

/* ------------------------------------------------------------------ load --- */

const nodeRequire = createRequire(path.join(PKG_ROOT, 'package.json'))

const loadedModules = new Map()
function bundleRequire(specifier) {
  if (!ALLOWED_REQUIRES.has(specifier)) {
    throw new Error(`the browser module table has no module "${specifier}"`)
  }
  if (!loadedModules.has(specifier)) loadedModules.set(specifier, nodeRequire(specifier))
  return loadedModules.get(specifier)
}

const source = readFileSync(BUNDLE, 'utf8')

section('purity: static require() literals in the shipped bundle')
const literalRequires = [...source.matchAll(/\brequire\(\s*(['"])([^'"]+)\1\s*\)/g)].map((match) => match[2])
const uniqueRequires = [...new Set(literalRequires)]
const forbidden = uniqueRequires.filter((id) => !ALLOWED_REQUIRES.has(id))
process.stdout.write(`  require() targets: ${uniqueRequires.map((id) => JSON.stringify(id)).join(', ') || '(none)'}\n`)
if (forbidden.length === 0) ok('every require() literal is inside the browser module table')
else bad('forbidden require() literal(s)', forbidden.join(', '))
if (/\bimport\s*\(/.test(source)) bad('bundle contains a dynamic import()')
else ok('bundle contains no dynamic import()')
if (source.includes('@deepseek-ai')) bad('bundle mentions a @deepseek-ai runtime module')
else ok('bundle never mentions @deepseek-ai')

section('loader shell')
const registrations = []
const fakeWindow = { __ModuleLoader__: { load: (registration) => registrations.push(registration) } }
// eslint-disable-next-line no-new-func -- the bundle is data under test
new Function('require', 'window', source)(bundleRequire, fakeWindow)

eq('exactly one registration', 1, registrations.length)
const registration = registrations[0]
if (!registration) {
  process.stdout.write('\nfatal: the bundle registered nothing\n')
  process.exit(1)
}
eq('registration id is the package name', 'dsh-cli-doctor', registration.id)
eq('registration carries a factory', 'function', typeof registration.factory)

const moduleExports = registration.factory(bundleRequire)
eq('inject is ["slots"]', 'slots', Array.isArray(moduleExports.inject) ? moduleExports.inject.join(',') : String(moduleExports.inject))
eq('apply is a function', 'function', typeof moduleExports.apply)

/* ------------------------------------------------------------ slot seats --- */

section('slot registrations (CONTRACT §3.3)')
const registrationsSeen = []
const slotDisposers = []
let effectRan = 0

const ctx = {
  slots: {
    inject(seat, callback) {
      registrationsSeen.push({ kind: 'inject', seat })
      const inner = callback()
      slotDisposers.push(inner)
      return () => { registrationsSeen.push({ kind: 'inject-disposed', seat }) }
    },
    register(options, component) {
      registrationsSeen.push({ kind: 'register', options, component })
      return () => { registrationsSeen.push({ kind: 'register-disposed', options }) }
    },
  },
  effect(callback) {
    effectRan += 1
    callback()
  },
}

const returnedDisposer = moduleExports.apply(ctx)
eq('apply returns a disposer', 'function', typeof returnedDisposer)

const injects = registrationsSeen.filter((entry) => entry.kind === 'inject').map((entry) => entry.seat)
eq('injected seats', 'sidebar.panellist,main,shell.overlay,plugins.row.config', injects.join(','))

const sidebar = registrationsSeen.find(
  (entry) => entry.kind === 'register' && entry.options && entry.options.name === 'sidebar.panellist',
)
const main = registrationsSeen.find(
  (entry) => entry.kind === 'register' && entry.options && entry.options.name === 'main',
)

if (!sidebar) bad('sidebar.panellist registration missing')
else {
  eq('sidebar row id', 'cli-doctor', sidebar.options.id)
  eq('sidebar row order', 30, sidebar.options.order)
  eq('sidebar row label', 'CLI Doctor', sidebar.options.label)
  eq('sidebar component is CliDoctorIcon', true, sidebar.component === moduleExports.CliDoctorIcon)
}

if (!main) bad('main registration missing')
else {
  eq('main slot key', 'cli-doctor', main.options.key)
  eq('main component is CliDoctorPanel', true, main.component === moduleExports.CliDoctorPanel)
}

// v2.16: the frame-wide completion notice (N4).
const overlay = registrationsSeen.find(
  (entry) => entry.kind === 'register' && entry.options && entry.options.name === 'shell.overlay',
)
if (!overlay) bad('shell.overlay registration missing')
else {
  eq('overlay seat name', 'shell.overlay', overlay.options.name)
  eq('overlay cell id', 'cli-doctor.notify', overlay.options.id)
  eq('overlay order', 60, overlay.options.order)
  eq('overlay label', 'CLI Doctor 通知', overlay.options.label)
  eq('overlay component is CliDoctorOverlay', true, overlay.component === moduleExports.CliDoctorOverlay)
}

// v2.18: the Plugins-page configuration entry (N6 client half).
const configRow = registrationsSeen.find(
  (entry) => entry.kind === 'register' && entry.options && entry.options.name === 'plugins.row.config',
)
if (!configRow) bad('plugins.row.config registration missing')
else {
  eq('config seat name', 'plugins.row.config', configRow.options.name)
  eq('config cell key', 'dsh-cli-doctor#cli-doctor', configRow.options.key)
  eq('config component is CliDoctorConfigPage', true, configRow.component === moduleExports.CliDoctorConfigPage)
  eq('config registration declares no locale option (silent degradation)',
    undefined, configRow.options.locale)
}

eq('registers bound to ctx.effect', 1, effectRan)

section('disposal')
// Shipped DSH client plugins (e.g. dsh-client-ui-attachment, dsh-client-locale)
// call `ctx.slots.inject(seat, () => ctx.slots.register(...))` and rely on the
// inject handle alone: in cordis that callback runs in a child scope whose
// disposal releases what it registered. The harness therefore checks the two
// inject handles, not a retained `register` disposer.
returnedDisposer()
const disposedInjects = registrationsSeen.filter((entry) => entry.kind === 'inject-disposed').length
eq('every inject handle disposed', 4, disposedInjects)
let secondDisposeThrew = false
try { returnedDisposer() } catch { secondDisposeThrew = true }
eq('disposal is idempotent', false, secondDisposeThrew)

/* ----------------------------------------------------------- first paint --- */

section('panel first paint (real React, jsdom)')
try {
  const { JSDOM } = nodeRequire('jsdom')
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
    url: 'http://127.0.0.1:19390/',
    pretendToBeVisual: true,
  })
  const { window } = dom
  globalThis.window = window
  globalThis.document = window.document
  Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true })
  globalThis.HTMLElement = window.HTMLElement
  globalThis.Element = window.Element
  globalThis.Node = window.Node
  globalThis.Event = window.Event
  globalThis.MouseEvent = window.MouseEvent
  globalThis.getComputedStyle = window.getComputedStyle.bind(window)
  globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window)
  globalThis.cancelAnimationFrame = window.cancelAnimationFrame.bind(window)
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  // The v2 panel boots from the module store (health -> snapshot -> maybe one
  // auto check). Stub both boot reads with autoCheck=false so the first paint is
  // deterministic and never starts a diagnosis.
  globalThis.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input?.url ?? ''
    const method = (init.method ?? 'GET').toUpperCase()
    if (method === 'GET' && url.includes('/api/cli-doctor/health')) {
      return new Response(JSON.stringify({ ok: true, version: '0.4.0', busy: false }), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    if (method === 'GET' && url.includes('/api/cli-doctor/snapshot')) {
      return new Response(JSON.stringify({ ok: true, snapshot: null, busy: false, cache: { ttlMs: 12 * 60 * 60 * 1000, autoCheck: false } }), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    return new Response(JSON.stringify({ ok: false, error: 'not-found' }), { status: 404, headers: { 'content-type': 'application/json' } })
  }
  window.fetch = globalThis.fetch

  const React = bundleRequire('react')
  const { createRoot } = nodeRequire('react-dom/client')
  const act = React.act ?? nodeRequire('react-dom/test-utils').act
  const container = document.getElementById('root')
  const root = createRoot(container)
  await act(async () => { root.render(React.createElement(moduleExports.CliDoctorPanel)) })
  // Let the two boot fetches (and the render they trigger) settle.
  for (let i = 0; i < 8; i += 1) {
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)) })
  }
  const html = container.innerHTML
  eq('panel renders markup', true, html.length > 0)
  const hasButton = /一键诊断当前状态|重新诊断|诊断当前状态/.test(container.textContent ?? '')
  if (hasButton) ok('panel shows the diagnosis button')
  else bad('panel does not show the diagnosis button', html.slice(0, 400))
  if (/<button[^>]*type="button"/.test(html)) ok('button carries type="button"')
  else bad('no <button type="button"> in the first paint', html.slice(0, 400))
  // CONTRACT v2.3 boots the auto check from effects, so the first paint is the
  // empty state. Assert the scroll seat exists rather than the removed v1
  // "no automatic diagnosis" promise.
  if (html.includes('data-dsh-cli-doctor-scroll')) ok('first paint carries the v2 scroll seat')
  else bad('first paint is missing [data-dsh-cli-doctor-scroll]', html.slice(0, 400))
  // The copy is config-aware: with autoCheck=false the panel must say so, and
  // the bundle must also carry the auto-check variant used when it is on.
  if (html.includes('首次打开不会自动检查')) ok('autoCheck=false first paint explains that no automatic diagnosis runs')
  else bad('autoCheck=false first paint is missing the manual-only hint', html.slice(0, 500))
  if (source.includes('首次打开会自动做一次只读诊断')) ok('bundle carries the v2 automatic-diagnosis hint')
  else bad('bundle is missing the v2 automatic-diagnosis hint')
  // The footer text is rendered together with a report, so the static bundle
  // check below is the right evidence for it; the click-through harness
  // (panel-behavior.mjs) proves it appears once a report is on screen.
  if (source.includes('未执行任何升级')) ok('bundle carries the read-only footer copy')
  else bad('bundle does not carry the read-only footer copy')
  if ((container.textContent ?? '').includes('CLI Doctor')) ok('panel shows the CLI Doctor title')
  else bad('panel does not show the CLI Doctor title', html.slice(0, 400))
  if ((container.textContent ?? '').includes('0.4.0')) ok('panel shows the Host-reported plugin version')
  else bad('panel does not show the Host-reported version', html.slice(0, 400))
  // v2.8 copy actions only exist once a report is rendered.
  if (!html.includes('复制报告') && !html.includes('复制原始 JSON')) ok('first paint (no report) offers no copy action')
  else bad('first paint offers a copy action before any report exists', html.slice(0, 500))

  section('v2 client surface in the shipped bundle (CONTRACT §v2.3)')
  for (const [label, needle] of [
    ['snapshot endpoint', '/api/cli-doctor/snapshot'],
    ['status endpoint', '/api/cli-doctor/status'],
    ['cancel endpoint', '/api/cli-doctor/check/cancel'],
    ['relative-time copy', '上次诊断'],
    ['dependency status copy', '候选更新'],
    ['dependency recommendation copy', '依赖更新需人工核验'],
    ['theme token state colors', '--dsw-alias-'],
    ['report copy label', '复制报告'],
    ['raw JSON copy label', '复制原始 JSON'],
    ['copy fallback marker', 'data-dsh-cli-doctor-copy'],
    ['copy feedback marker', 'data-dsh-cli-doctor-copy-feedback'],
    ['copy success copy', '已复制'],
    ['summary filter clear label', '清除筛选'],
    ['summary filter match prefix', '匹配 '],
    ['summary card aria-pressed', 'aria-pressed'],
    ['markdown report title', '# CLI Doctor 诊断报告'],
    ['degraded banner marker', 'data-dsh-cli-doctor-degraded'],
    ['degraded block marker', 'data-dsh-cli-doctor-degraded-block'],
    ['degraded risk annotation', 'data-dsh-cli-doctor-degraded-risk'],
    ['degraded-run notice marker', 'data-dsh-cli-doctor-degraded-run'],
    ['degraded banner copy', '降级提示'],
    ['degraded unverified copy', '该生态未联网核对'],
    ['degraded-run copy', '最近一次检查已降级'],
    ['degraded markdown section', '### 降级项（'],
    ['degraded reason label', '未联网核对最新版本'],
    // v2.14/v2.15/v2.16/v2.17/v2.18 surface
    ['sidebar badge marker', 'data-dsh-cli-doctor-badge'],
    ['sidebar badge degraded marker', 'data-degraded'],
    ['sidebar badge title key', 'badge.titleDegraded'],
    ['overlay marker', 'data-dsh-cli-doctor-overlay'],
    ['overlay window-drag exclusion', 'data-window-drag-exclude'],
    ['overlay open action copy', '查看看板'],
    ['overlay dismiss copy', '忽略'],
    ['overlay completion copy', '诊断完成'],
    ['config page marker', 'data-dsh-cli-doctor-config'],
    ['config page read-only marker', 'data-dsh-cli-doctor-config-readonly'],
    ['config save marker', 'data-dsh-cli-doctor-config-save'],
    ['locale namespace', 'cliDoctor'],
    ['locale dictionary key', 'summary.updateCount'],
    ['english dictionary copy', 'Fast check (no online version comparison)'],
    ['toolbar marker', 'data-dsh-cli-doctor-toolbar'],
    ['toolbar search marker', 'data-dsh-cli-doctor-search'],
    ['toolbar search value marker', 'data-dsh-cli-doctor-search-value'],
    ['compact row marker', 'data-dsh-cli-doctor-row'],
    ['row detail marker', 'data-dsh-cli-doctor-detail'],
    ['history diff marker', 'data-dsh-cli-doctor-diff'],
    ['fast entry copy', '快速检查'],
    ['copy-all-commands copy', '复制全部建议命令'],
    ['row command copy copy', '复制命令'],
    ['history diff title', '与上次相比'],
    ['config form field marker', 'data-dsh-cli-doctor-config-field'],
    ['config title copy', 'CLI Doctor 配置'],
  ]) {
    if (source.includes(needle)) ok(`bundle carries the ${label}`)
    else bad(`bundle is missing the ${label}`, `looked for ${JSON.stringify(needle)}`)
  }

  await act(async () => { root.unmount() })
  try { dom.window.close() } catch { /* nothing to close */ }
} catch (error) {
  bad('panel render threw', error && error.message ? error.message : String(error))
}


/* --------------------------------- v2.11 display metadata (§v2.11) --- */

section('v2.11 display metadata (locale + icon)')
try {
  const { readFileSync, statSync } = nodeRequire('node:fs')
  const { spawnSync } = nodeRequire('node:child_process')
  const pkgPath = path.join(PKG_ROOT, 'package.json')
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))

  eq('./locale/*.json export', './locale/*.json', pkg.exports?.['./locale/*.json'])
  eq('./icon export', './icon.svg', pkg.exports?.['./icon'])
  eq('./client export stays', './lib/client.js', pkg.exports?.['./client'])
  eq('./package.json export stays', './package.json', pkg.exports?.['./package.json'])
  truthy('files[] includes locale', Array.isArray(pkg.files) && pkg.files.includes('locale'))
  truthy('files[] includes icon.svg', Array.isArray(pkg.files) && pkg.files.includes('icon.svg'))

  for (const lang of ['zh', 'en']) {
    const localePath = path.join(PKG_ROOT, 'locale', `${lang}.json`)
    let parsed = null
    try { parsed = JSON.parse(readFileSync(localePath, 'utf8')) } catch { parsed = null }
    truthy(`locale/${lang}.json parses`, parsed !== null, localePath)
    const meta = parsed && typeof parsed.meta === 'object' ? parsed.meta : null
    truthy(`locale/${lang}.json has a meta object`, meta !== null)
    truthy(`locale/${lang}.json meta.title is a non-empty single-line string`,
      typeof meta?.title === 'string' && meta.title.trim() !== '' && !meta.title.includes('\n'),
      JSON.stringify(meta?.title))
    truthy(`locale/${lang}.json meta.description is a non-empty single-line string`,
      typeof meta?.description === 'string' && meta.description.trim().length >= 20 && !meta.description.includes('\n'),
      JSON.stringify(meta?.description))
    eq(`locale/${lang}.json title is CLI Doctor`, 'CLI Doctor', meta?.title)
    if (lang === 'zh') {
      truthy('zh description states the read-only boundary', /只读/.test(meta?.description ?? '') && /不执行(任何)?升级/.test(meta?.description ?? ''), String(meta?.description))
    } else {
      truthy('en description states the read-only boundary', /read-only/i.test(meta?.description ?? '') && /never runs an upgrade/i.test(meta?.description ?? ''), String(meta?.description))
    }
  }

  const iconPath = path.join(PKG_ROOT, 'icon.svg')
  const iconStat = statSync(iconPath)
  truthy('icon.svg exists and is <= 256 KiB', iconStat.isFile() && iconStat.size > 0 && iconStat.size <= 256 * 1024, `${iconStat.size} bytes`)
  const icon = readFileSync(iconPath, 'utf8')
  const trimmedIcon = icon.trim()
  truthy('icon.svg starts with an svg root (xml declaration allowed)', trimmedIcon.startsWith('<svg') || trimmedIcon.startsWith('<?xml'), trimmedIcon.slice(0, 60))
  truthy('icon.svg is well-formed enough to carry a closing tag', icon.includes('<svg') && icon.includes('</svg>'))
  truthy('icon.svg declares a viewBox', /\bviewBox=/.test(icon))
  truthy('icon.svg carries no script element', !/<script[\s>]/i.test(icon))
  truthy('icon.svg carries no external URL reference', !/(?:href|src)=["']https?:/i.test(icon))
  // Optional XML well-formedness proof when python3 is available; the macOS e2e
  // host ships it, but a missing python3 must not fail this stage.
  const xmlCheck = spawnSync('python3', ['-c', 'import sys, xml.etree.ElementTree as ET; ET.parse(sys.argv[1])', iconPath], { encoding: 'utf8' })
  if (xmlCheck.error && String(xmlCheck.error.code) === 'ENOENT') {
    process.stdout.write('SKIP: python3 unavailable; XML well-formedness not re-parsed\n')
  } else {
    eq('icon.svg parses as XML', 0, xmlCheck.status)
  }

  // The package manifest keeps the bundle/keywords metadata from v2.
  truthy('package.json keeps the dsh bundle declaration', Boolean(pkg.dsh?.bundle?.patch))
  truthy('package.json keeps the web client declaration', pkg.dsh?.client?.platform === 'web')
} catch (error) {
  bad('display metadata check threw', error && error.message ? error.message : String(error))
}


/* ------------------------- N2/N4/N5/N6 shell surface (§v2.14-§v2.18) --- */

/** Assign the jsdom window globals React DOM needs (same set as first paint). */
function adoptWindow(window) {
  globalThis.window = window
  globalThis.document = window.document
  Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true })
  for (const key of ['HTMLElement', 'Element', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'CustomEvent',
    'SVGElement', 'DocumentFragment', 'Text', 'DOMParser', 'MutationObserver', 'CSSStyleDeclaration']) {
    if (window[key] !== undefined) globalThis[key] = window[key]
  }
  globalThis.getComputedStyle = window.getComputedStyle.bind(window)
  globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window)
  globalThis.cancelAnimationFrame = window.cancelAnimationFrame.bind(window)
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
}

/** Mount one React element into a detached jsdom container. */
async function mountShell(React, createRoot, element) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await React.act(async () => { root.render(element) })
  return {
    container,
    root,
    async rerender(next) { await React.act(async () => { root.render(next) }) },
    async unmount() {
      await React.act(async () => { root.unmount() })
      container.remove()
    },
  }
}

/** Let React and promise chains settle, inside act. */
async function settleAct(React, times = 4) {
  for (let index = 0; index < times; index += 1) {
    await React.act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)) })
  }
}

/** One report with a single recommended update, used by the notice tests. */
const SHELL_REPORT = {
  generated_at: '2026-11-06T00:00:00.000Z',
  elapsed_ms: 1200,
  managers: {
    homebrew: {
      tools: [{
        name: 'ripgrep', current: '14.0.0', latest: '14.1.1', outdated: true,
        upgrade_cmd: 'brew upgrade ripgrep',
        impact: { checked: true, dependents: [], indirect: [], conflicts: [], uncertain: [] },
      }],
      deps: [],
    },
  },
}

section('v2.14 sidebar badge: one-shot summary fetch, no timer (real React, jsdom)')
try {
  const { JSDOM } = nodeRequire('jsdom')
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://127.0.0.1:19390/', pretendToBeVisual: true })
  adoptWindow(dom.window)
  const React = bundleRequire('react')
  const { createRoot } = nodeRequire('react-dom/client')
  const fetchCalls = []
  let snapshotPayload = null
  globalThis.fetch = async (input) => {
    const url = typeof input === 'string' ? input : input?.url ?? ''
    fetchCalls.push(url)
    if (url.includes('/api/cli-doctor/snapshot')) {
      return new Response(JSON.stringify(snapshotPayload ?? { ok: true, snapshot: null }), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    return new Response(JSON.stringify({ ok: false, error: 'not-found' }), { status: 404, headers: { 'content-type': 'application/json' } })
  }
  dom.window.fetch = globalThis.fetch
  const snapshotCalls = () => fetchCalls.filter((url) => url.includes('/api/cli-doctor/snapshot')).length
  const badgeOf = (container) => container.querySelector('[data-dsh-cli-doctor-badge]')

  moduleExports.store.resetStore()
  snapshotPayload = {
    ok: true,
    busy: false,
    snapshot: {
      checkedAt: new Date().toISOString(),
      mode: 'full',
      summary: { updateCount: 42, degradedCount: 2, degraded: [{ manager: 'python_pip', reason: 'latest-unchecked' }] },
      stale: false,
    },
  }
  const updated = await mountShell(React, createRoot, React.createElement(moduleExports.CliDoctorIcon, { size: 16 }))
  await settleAct(React, 6)
  eq('badge requests the snapshot exactly once on mount', 1, snapshotCalls())
  eq('badge requests the summary form (no full=1, no 150 KB body)', false, fetchCalls.some((url) => url.includes('full=1')))
  const badgeUpdated = badgeOf(updated.container)
  truthy('badge renders when updateCount > 0', badgeUpdated !== null, updated.container.innerHTML.slice(0, 300))
  eq('badge text is summary.updateCount', '42', (badgeUpdated?.textContent ?? '').trim())
  eq('a degraded run keeps the badge and marks it', 'true', badgeUpdated?.getAttribute('data-degraded'))
  eq('badge is decorative (aria-hidden)', 'true', badgeUpdated?.getAttribute('aria-hidden'))
  eq('badge is inside the sidebar glyph', 1, updated.container.querySelectorAll('[data-dsh-cli-doctor-icon]').length)
  await new Promise((resolve) => setTimeout(resolve, 250))
  eq('badge never polls after its one-shot fetch', 1, snapshotCalls())
  await updated.unmount()
  eq('badge subscription released on unmount', 0, moduleExports.activeBadgeSubscriptions())

  // Hidden when the snapshot is stale, and hidden when there is nothing to update.
  fetchCalls.length = 0
  snapshotPayload = {
    ok: true,
    snapshot: { checkedAt: new Date().toISOString(), mode: 'full', summary: { updateCount: 42 }, stale: true },
  }
  const stale = await mountShell(React, createRoot, React.createElement(moduleExports.CliDoctorIcon))
  await settleAct(React)
  eq('a stale snapshot hides the badge', null, badgeOf(stale.container))
  await stale.unmount()

  fetchCalls.length = 0
  snapshotPayload = {
    ok: true,
    snapshot: { checkedAt: new Date().toISOString(), mode: 'full', summary: { updateCount: 0 }, stale: false },
  }
  const empty = await mountShell(React, createRoot, React.createElement(moduleExports.CliDoctorIcon))
  await settleAct(React)
  eq('updateCount 0 hides the badge (CONTRACT §v2.14)', null, badgeOf(empty.container))
  await empty.unmount()

  fetchCalls.length = 0
  snapshotPayload = {
    ok: true,
    snapshot: { checkedAt: new Date().toISOString(), mode: 'full', summary: { updateCount: 120 }, stale: false },
  }
  const capped = await mountShell(React, createRoot, React.createElement(moduleExports.CliDoctorIcon))
  await settleAct(React)
  eq('counts above 99 render as 99+', '99+', (badgeOf(capped.container)?.textContent ?? '').trim())
  await capped.unmount()

  // A diagnosis the panel finishes updates the badge through the module store.
  fetchCalls.length = 0
  snapshotPayload = { ok: true, snapshot: null }
  const storeDriven = await mountShell(React, createRoot, React.createElement(moduleExports.CliDoctorIcon))
  await settleAct(React)
  eq('no snapshot means no badge', null, badgeOf(storeDriven.container))
  await React.act(async () => {
    moduleExports.store.setState({ report: SHELL_REPORT, stale: false, degradedCount: 0, degraded: [] })
  })
  await settleAct(React, 2)
  truthy('the store updates the badge after a completed check', badgeOf(storeDriven.container) !== null, storeDriven.container.innerHTML.slice(0, 300))
  eq('store-driven badge shows the update count', '1', (badgeOf(storeDriven.container)?.textContent ?? '').trim())
  await storeDriven.unmount()
  moduleExports.store.resetStore()
  try { dom.window.close() } catch { /* nothing to close */ }
} catch (error) {
  bad('sidebar badge check threw', error && error.message ? error.message : String(error))
}

section('v2.16 completion notice: DOM, window-drag exclusion, 20 s auto-dismiss (real React, jsdom)')
try {
  const { JSDOM } = nodeRequire('jsdom')
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://127.0.0.1:19390/', pretendToBeVisual: true })
  adoptWindow(dom.window)
  const React = bundleRequire('react')
  const { createRoot } = nodeRequire('react-dom/client')
  // Manual clock through the module's own seam (CONTRACT §v2.16 20 s notice).
  let now = 0
  let sequence = 0
  const timers = new Map()
  moduleExports.setNoticeClock({
    setTimeout(callback, delay) {
      sequence += 1
      timers.set(sequence, { due: now + delay, callback })
      return sequence
    },
    clearTimeout(handle) { timers.delete(handle) },
  })
  const advanceClock = (ms) => {
    now += ms
    for (const [handle, entry] of [...timers]) {
      if (entry.due > now) continue
      timers.delete(handle)
      entry.callback()
    }
  }
  const selectPanelCalls = []
  const slots = {
    inject(seat, callback) {
      const dispose = callback()
      return () => { if (typeof dispose === 'function') dispose() }
    },
    register() { return () => {} },
  }
  const ctx = {
    slots,
    effect(callback) { const dispose = callback(); return () => { if (typeof dispose === 'function') dispose() } },
    get(name) {
      if (name === 'layout') return { selectPanel: (id) => selectPanelCalls.push(id) }
      return undefined
    },
  }
  const dispose = moduleExports.apply(ctx)
  moduleExports.store.resetStore()
  eq('no notice before any diagnosis completes', null, moduleExports.getNotice())

  const complete = async (mode = 'full') => {
    await React.act(async () => { moduleExports.store.setState({ phase: 'running' }) })
    await React.act(async () => {
      moduleExports.store.setState({
        phase: 'done', mode, report: SHELL_REPORT,
        checkedAt: new Date().toISOString(), degraded: [], degradedCount: 0,
      })
    })
    await settleAct(React, 2)
  }

  await complete('full')
  const notice = moduleExports.getNotice()
  truthy('a completed full run with actionable items shows a notice', notice !== null, JSON.stringify(notice))
  eq('the notice counts actionable updates', 1, notice?.count)
  const mounted = await mountShell(React, createRoot, React.createElement(moduleExports.CliDoctorOverlay))
  await settleAct(React, 2)
  const card = mounted.container.querySelector('[data-dsh-cli-doctor-overlay]')
  truthy('the notice card is rendered', card !== null, mounted.container.innerHTML.slice(0, 300))
  eq('the notice declares data-window-drag-exclude', 'true', card?.getAttribute('data-window-drag-exclude'))
  eq('the notice is a polite status region', 'status', card?.getAttribute('role'))
  truthy('the notice names the completion and count',
    (card?.textContent ?? '').includes('诊断完成') && (card?.textContent ?? '').includes('1 项有可用更新'),
    card?.textContent ?? '')
  const dismiss = card?.querySelector('[data-dsh-cli-doctor-overlay-dismiss]')
  await React.act(async () => { dismiss.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })) })
  await settleAct(React, 2)
  eq('忽略 dismisses the notice', null, moduleExports.getNotice())
  eq('忽略 removes the card', null, mounted.container.querySelector('[data-dsh-cli-doctor-overlay]'))

  await complete('full')
  truthy('a second completion shows another notice', moduleExports.getNotice() !== null)
  advanceClock(moduleExports.AUTO_DISMISS_MS)
  await settleAct(React, 2)
  eq('the notice auto-dismisses after 20 s', null, moduleExports.getNotice())

  await React.act(async () => { moduleExports.store.setState({ phase: 'running' }) })
  await React.act(async () => { moduleExports.store.setState({ phase: 'done', mode: 'fast', report: SHELL_REPORT, checkedAt: new Date().toISOString() }) })
  await settleAct(React, 2)
  eq('a fast run never shows the notice', null, moduleExports.getNotice())

  await complete('full')
  await mounted.rerender(React.createElement(moduleExports.CliDoctorOverlay))
  await settleAct(React, 2)
  const openButton = mounted.container.querySelector('[data-dsh-cli-doctor-overlay-open]')
  truthy('查看看板 is offered', openButton !== null)
  await React.act(async () => { openButton.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })) })
  await settleAct(React, 2)
  eq('查看看板 selects the CLI Doctor panel', 'cli-doctor', selectPanelCalls.join(','))
  eq('查看看板 dismisses the notice', null, moduleExports.getNotice())

  await mounted.unmount()
  dispose()
  moduleExports.resetNotice()
  moduleExports.setNoticeClock(null)
  eq('disposal cancels the pending notice timer', 0, timers.size)
  try { dom.window.close() } catch { /* nothing to close */ }
} catch (error) {
  bad('completion notice check threw', error && error.message ? error.message : String(error))
}

section('v2.18 configuration page: read-only degradation + form lifecycle (real React, jsdom)')
try {
  const { JSDOM } = nodeRequire('jsdom')
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://127.0.0.1:19390/', pretendToBeVisual: true })
  adoptWindow(dom.window)
  const React = bundleRequire('react')
  const { createRoot } = nodeRequire('react-dom/client')

  moduleExports.setConfigForm(null)
  const readonly = await mountShell(React, createRoot, React.createElement(moduleExports.CliDoctorConfigPage, { view: 'page' }))
  await settleAct(React, 2)
  const readonlyBox = readonly.container.querySelector('[data-dsh-cli-doctor-config-readonly]')
  truthy('without a schema the page renders a read-only explanation', readonlyBox !== null, readonly.container.innerHTML.slice(0, 300))
  eq('the read-only reason is noForm', 'noForm', readonlyBox?.getAttribute('data-dsh-cli-doctor-config-readonly'))
  eq('the read-only page renders no controls', 0, readonly.container.querySelectorAll('input').length)
  truthy('the read-only page explains the read-only setting list',
    (readonly.container.textContent ?? '').includes('autoCheck') && (readonly.container.textContent ?? '').includes('cordis.patch.yml'),
    readonly.container.textContent?.slice(0, 300) ?? '')
  await readonly.unmount()

  const summaryView = await mountShell(React, createRoot, React.createElement(moduleExports.CliDoctorConfigPage, { view: 'summary' }))
  await settleAct(React, 2)
  eq('view:"summary" renders the one-line summary only', 0, summaryView.container.querySelectorAll('input').length)
  eq('view:"summary" renders no page container', null, summaryView.container.querySelector('[data-dsh-cli-doctor-config]'))
  truthy('view:"summary" carries the config summary copy', (summaryView.container.textContent ?? '').includes('过期自动复查'), summaryView.container.textContent ?? '')
  await summaryView.unmount()

  const mutateCalls = []
  const formSnapshot = {
    status: 'ready', writable: true, revision: 3,
    value: { autoCheck: true, staleAfterHours: 12, keepHistory: 20, checkTimeoutMs: 900000, pypiIndex: '', pipTimeoutMs: 90000 },
  }
  const form = {
    getSnapshot() { return formSnapshot },
    subscribe() { return () => {} },
    async mutate(ops, revision) { mutateCalls.push({ ops, revision }); return true },
  }
  moduleExports.setConfigForm(form)
  const editable = await mountShell(React, createRoot, React.createElement(moduleExports.CliDoctorConfigPage, { view: 'page' }))
  await settleAct(React, 2)
  eq('the form renders every implemented config key', moduleExports.CONFIG_FIELDS.length,
    editable.container.querySelectorAll('[data-dsh-cli-doctor-config-field]').length)
  eq('the form renders one checkbox for autoCheck', 1, editable.container.querySelectorAll('input[type="checkbox"]').length)
  const saveButton = editable.container.querySelector('[data-dsh-cli-doctor-config-save]')
  truthy('the page offers its own save control', saveButton !== null)
  eq('save stays disabled before any edit', true, saveButton?.disabled)
  const checkbox = editable.container.querySelector('#cli-doctor-config-autoCheck')
  truthy('autoCheck is rendered as a checkbox', checkbox !== null)
  await React.act(async () => { checkbox.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })) })
  await settleAct(React, 2)
  eq('save enables after an edit', false, saveButton?.disabled)
  await React.act(async () => { saveButton.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })) })
  await settleAct(React, 4)
  eq('save writes one atomic op', 1, mutateCalls.length)
  eq('the op sets autoCheck', 'set:autoCheck', mutateCalls[0]?.ops.map((op) => `${op.op}:${op.path[0]}`).join(','))
  eq('the op carries the edited value', false, mutateCalls[0]?.ops[0]?.value)
  eq('the op carries the read revision', 3, mutateCalls[0]?.revision)
  truthy('the save result is confirmed', (editable.container.textContent ?? '').includes('已保存'), editable.container.textContent?.slice(0, 300) ?? '')
  await editable.unmount()
  moduleExports.setConfigForm(null)

  // The owner may pass the form as a prop when the service is unreachable.
  const fallbackSnapshot = { status: 'ready', writable: true, revision: 1, value: {} }
  const fallbackForm = {
    getSnapshot() { return fallbackSnapshot },
    subscribe() { return () => {} },
  }
  const fallback = await mountShell(React, createRoot, React.createElement(moduleExports.CliDoctorConfigPage, { view: 'page', form: fallbackForm }))
  await settleAct(React, 2)
  eq('an owner-provided form is used as a fallback', moduleExports.CONFIG_FIELDS.length,
    fallback.container.querySelectorAll('[data-dsh-cli-doctor-config-field]').length)
  await fallback.unmount()

  // apply() resolves ctx.configForms.get('cli-doctor') and installs it.
  const resolvedIds = []
  const serviceSnapshot = { status: 'ready', value: {}, writable: true }
  const serviceForm = { getSnapshot() { return serviceSnapshot }, subscribe() { return () => {} } }
  const slots = {
    inject(seat, callback) { const dispose = callback(); return () => { if (typeof dispose === 'function') dispose() } },
    register() { return () => {} },
  }
  const ctx = {
    slots,
    effect(callback) { const dispose = callback(); return () => { if (typeof dispose === 'function') dispose() } },
    get(name) {
      if (name === 'configForms') return { get: (id) => { resolvedIds.push(id); return serviceForm } }
      return undefined
    },
  }
  const dispose = moduleExports.apply(ctx)
  eq('apply reads the config form by entry id', 'cli-doctor', resolvedIds.join(','))
  eq('apply installs the service config form', true, moduleExports.getConfigForm() === serviceForm)
  dispose()
  eq('disposal clears the installed config form', null, moduleExports.getConfigForm())
  try { dom.window.close() } catch { /* nothing to close */ }
} catch (error) {
  bad('configuration page check threw', error && error.message ? error.message : String(error))
}

section('v2.17 locale runtime: zh/en dictionaries, optional service wiring, English output')
try {
  const { JSDOM } = nodeRequire('jsdom')
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://127.0.0.1:19390/', pretendToBeVisual: true })
  adoptWindow(dom.window)
  const React = bundleRequire('react')
  const { createRoot } = nodeRequire('react-dom/client')
  const zh = moduleExports.ZH
  const en = moduleExports.EN
  const zhKeys = Object.keys(zh).sort()
  const enKeys = Object.keys(en).sort()
  eq('the dictionaries carry the whole UI (>= 300 keys)', true, zhKeys.length >= 300, String(zhKeys.length))
  eq('en translates exactly the zh key set', JSON.stringify(zhKeys), JSON.stringify(enKeys))
  eq('no zh value is blank', 0, zhKeys.filter((key) => typeof zh[key] !== 'string' || zh[key].trim() === '').length)
  eq('no en value is blank', 0, enKeys.filter((key) => typeof en[key] !== 'string' || en[key].trim() === '').length)
  eq('zh is the default when no runtime is installed', true, moduleExports.getTranslate() === undefined ? 'missing' : typeof moduleExports.getTranslate() === 'function')
  const tEn = moduleExports.createTranslate(en)
  eq('en translate: summary label', 'Updates available', tEn('summary.updateCount'))
  eq('en translate: overlay count interpolation', '3 updates available', tEn('overlay.count', { count: 3 }))
  eq('en translate: fast caveat mentions the missing comparison',
    true, /not an upgrade conclusion/.test(tEn('mode.caveat.fast')))

  const registered = []
  const binds = []
  let active = 'en'
  const interpolate = (template, params) => String(template).replace(/\{(\w+)\}/g, (match, key) => (params && params[key] !== undefined ? String(params[key]) : match))
  const localeService = {
    register(namespace, id, dict) {
      registered.push({ namespace, id, keys: Object.keys(dict).length })
      return () => {}
    },
    bind(namespace) {
      binds.push(namespace)
      return (key, params) => {
        const dict = active === 'en' ? en : zh
        const template = Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : key
        return interpolate(template, params)
      }
    },
  }
  const slots = {
    inject(seat, callback) { const dispose = callback(); return () => { if (typeof dispose === 'function') dispose() } },
    register() { return () => {} },
  }
  const ctx = {
    slots,
    effect(callback) { const dispose = callback(); return () => { if (typeof dispose === 'function') dispose() } },
    get(name) { return name === 'locale' ? localeService : undefined },
  }
  const dispose = moduleExports.apply(ctx)
  eq('both dictionaries register under the cliDoctor namespace', 'cliDoctor,cliDoctor',
    registered.map((entry) => entry.namespace).join(','))
  eq('zh and en are both registered', 'zh,en', registered.map((entry) => entry.id).join(','))
  eq('the registered dictionaries are the full UI dictionaries', true,
    registered.every((entry) => entry.keys >= 300))
  eq('bind() is called for the namespace', 'cliDoctor', binds.join(','))
  eq('the active English locale translates panel copy', 'Fast', moduleExports.getTranslate()('mode.fast'))
  eq('English summary copy reaches the component runtime', 'Updates available',
    moduleExports.getTranslate()('summary.updateCount'))
  active = 'zh'
  eq('a language switch follows the bound namespace', '快速档', moduleExports.getTranslate()('mode.fast'))
  dispose()
  // The bundle still carries the English panel copy for the locale switch.
  truthy('the bundle ships the English dictionary strings', source.includes('Fast check (no online version comparison)'))
  try { dom.window.close() } catch { /* nothing to close */ }
} catch (error) {
  bad('locale runtime check threw', error && error.message ? error.message : String(error))
}

section('icon component')
try {
  const React = bundleRequire('react')
  const { renderToStaticMarkup } = nodeRequire('react-dom/server')
  const html = renderToStaticMarkup(React.createElement(moduleExports.CliDoctorIcon, { size: 20, active: true }))
  eq('icon renders with {size, active}', true, html.length > 0)
} catch (error) {
  bad('icon render threw', error && error.message ? error.message : String(error))
}

process.stdout.write(`\n---- load-client-bundle: pass=${pass} fail=${fail} ----\n`)
if (fail > 0) {
  for (const entry of failures) process.stdout.write(`  - ${entry}\n`)
  process.exit(1)
}
