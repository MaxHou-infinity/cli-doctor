/**
 * Client-half acceptance tests (CONTRACT.md §3, §v2.3, §6, §v2.5).
 *
 * The committed `lib/client.js` is executed exactly the way the Web GUI executes
 * it: a fake `window.__ModuleLoader__` captures the loader call, the factory is
 * invoked with the two modules this plugin is allowed to require, and the panel
 * is then rendered imperatively with react-dom into jsdom.
 *
 * v2 adds coverage for the module store workflow: bootstrap order
 * (health → snapshot → stale-gate auto check), snapshot restore, attach to a
 * running diagnosis, cancellation, unmount/remount survival (no abort anymore),
 * dependency-layer semantics, theme tokens and the phase-only live region.
 *
 * Store unit tests import `src/client/store.js` directly; panel tests go through
 * the committed bundle and always dispose the fake context, which resets the
 * bundle's store between tests.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import * as api from '../src/client/api.js';
import * as clientClipboard from '../src/client/clipboard.js';
import * as clientLocale from '../src/client/locale.js';
import * as clientPlan from '../src/client/plan.js';
import * as clientReport from '../src/client/report.js';
import * as clientStore from '../src/client/store.js';
import * as view from '../src/client/view.js';

const require_ = createRequire(import.meta.url);

const CODE = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
const MANIFEST = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

/* ------------------------------------------------------------------ jsdom -- */

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://127.0.0.1:19387/',
  pretendToBeVisual: true,
});

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

for (const key of [
  'window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Event', 'MouseEvent', 'CustomEvent',
  'KeyboardEvent', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'SVGElement',
  'DocumentFragment', 'Text', 'DOMParser', 'MutationObserver', 'CSSStyleDeclaration', 'localStorage', 'history',
]) {
  if (!(key in dom.window)) continue;
  try {
    Object.defineProperty(globalThis, key, { value: dom.window[key], configurable: true, writable: true });
  } catch {
    /* Non-configurable globals in newer Node releases are not needed by React DOM here. */
  }
}

// React DOM must be required *after* the DOM globals exist: its canUseDOM
// detection otherwise falls back to the legacy IE focus path, which makes
// jsdom throw on `activeElement.attachEvent` when an input gets focused.
const React = require_('react');
const jsxRuntime = require_('react/jsx-runtime');
const { createRoot } = require_('react-dom/client');
const act = React.act;

/* --------------------------------------------------------- bundle loading -- */

/** Run the committed bundle behind a capture-only module loader. */
function loadBundle() {
  const loaded = [];
  const windowStub = { __ModuleLoader__: { load: (spec) => loaded.push(spec) } };
  new Function('window', CODE)(windowStub);
  assert.equal(loaded.length, 1, 'the bundle must call __ModuleLoader__.load exactly once');
  const spec = loaded[0];
  const requested = [];
  const moduleExports = spec.factory((id) => {
    requested.push(id);
    if (id === 'react') return React;
    if (id === 'react/jsx-runtime') return jsxRuntime;
    throw new Error(`the bundle required a module outside the browser table: ${id}`);
  });
  return { spec, moduleExports, requested };
}

const bundle = loadBundle();

/* ----------------------------------------------------------------- helpers -- */

/** Fake Cordis client context with a slot registry recorder. */
function createFakeCtx({ withEffect = true } = {}) {
  const injectCalls = [];
  const registerCalls = [];
  const effects = [];
  const ctx = {
    slots: {
      inject(key, callback) {
        const record = { key, callback, disposed: false };
        injectCalls.push(record);
        const dispose = callback();
        record.inner = dispose;
        return () => {
          if (record.disposed) return;
          record.disposed = true;
          if (typeof dispose === 'function') dispose();
        };
      },
      register(options, component) {
        const record = { options, component, disposed: false };
        registerCalls.push(record);
        return () => {
          record.disposed = true;
        };
      },
    },
  };
  if (withEffect) {
    ctx.effect = (callback, label) => {
      const dispose = callback();
      effects.push({ label, dispose });
      return () => {
        if (typeof dispose === 'function') dispose();
      };
    };
  }
  return { ctx, injectCalls, registerCalls, effects };
}

/** JSON response double for the fetch stub. */
function jsonResponse(payload, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => payload };
}

/** Install a request-routing fetch stub; always restore in a finally block. */
function installFetch(route) {
  const calls = [];
  const previous = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const record = { url: String(url), init };
    calls.push(record);
    return route(record.url, init, calls.length);
  };
  return {
    calls,
    restore() {
      if (previous === undefined) delete globalThis.fetch;
      else globalThis.fetch = previous;
    },
  };
}

/** Install a clipboard implementation on the shared jsdom navigator; restore it in finally. */
function installClipboard(implementation) {
  const nav = dom.window.navigator;
  const had = Object.prototype.hasOwnProperty.call(nav, 'clipboard');
  const previous = nav.clipboard;
  Object.defineProperty(nav, 'clipboard', { value: implementation, configurable: true });
  return {
    restore() {
      if (had) Object.defineProperty(nav, 'clipboard', { value: previous, configurable: true });
      else delete nav.clipboard;
    },
  };
}

/** The summary-card button whose caption matches `label` exactly. */
function summaryButton(container, label) {
  const caption = [...container.querySelectorAll('button span')].find((element) => element.textContent === label);
  assert.ok(caption, `summary card "${label}" not found`);
  const button = caption.closest('button');
  assert.ok(button, `summary card "${label}" is not a button`);
  return button;
}

/** Tool names rendered as cards/rows (includes the dependency layer). */
function toolCardNames(container) {
  return [...container.querySelectorAll('article h4')].map((element) => element.textContent);
}

/** Tool-layer names only (compact rows carry a kind attribute; standard cards do not). */
function toolOnlyNames(container) {
  return [...container.querySelectorAll('article')]
    .filter((article) => article.getAttribute('data-dsh-cli-doctor-row') === '工具')
    .map((article) => {
      const heading = article.querySelector('h4');
      return heading ? heading.textContent : '';
    })
    .filter(Boolean);
}

/** A report with one tool per summary bucket, plus one conflicting dependency. */
function filterReport() {
  return {
    generated_at: '2026-10-13T07:30:00.000Z',
    scope: '筛选范围',
    elapsed_ms: 1000,
    skipped: [],
    managers: {
      homebrew: {
        tools: [
          {
            name: 'up-recommended', current: '1.0.0', latest: '1.1.0', outdated: true, upgrade_cmd: 'brew upgrade up-recommended',
            impact: { checked: true, scope: 'Homebrew 依赖', dependents: [], conflicts: [], uncertain: [], indirect: [] },
          },
          {
            name: 'up-review', current: '1.0.0', latest: '1.1.0', outdated: true,
            impact: { checked: true, scope: 'Homebrew 依赖', dependents: [], conflicts: [], uncertain: [{ name: 'u', reason: '可选' }], indirect: [] },
          },
          { name: 'up-blocked', current: '2.0.0', latest: '1.5.0', outdated: false },
          {
            name: 'up-steady', current: '1.0.0', latest: '1.0.0', outdated: false,
            impact: { checked: true, scope: 'Homebrew 依赖', dependents: [], conflicts: [], uncertain: [], indirect: [] },
          },
          { name: 'up-unknown', current: '1.0.0', latest: null, outdated: null },
        ],
        deps: [
          {
            name: 'dep-conflict', current: '1.0.0', latest: '2.0.0',
            impact: { checked: true, scope: 'Homebrew 依赖', dependents: [], conflicts: [{ name: 'z', requirement: '<2' }], uncertain: [], indirect: [] },
          },
        ],
      },
      npm_global: {
        tools: [
          {
            name: 'npm-recommended', current: '3.0.0', latest: '3.1.0', outdated: true,
            impact: { checked: true, scope: 'npm 全局依赖', dependents: [], conflicts: [], uncertain: [], indirect: [] },
          },
        ],
        deps: [],
      },
    },
  };
}

/** Render into a detached jsdom container inside act. */
async function mount(element) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(element);
  });
  return {
    container,
    async unmount() {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    },
  };
}

/** Let pending promises and timers settle inside act. */
async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** Flush the sequential bootstrap chain a few times. */
async function settle(times = 4) {
  for (let index = 0; index < times; index += 1) await flush();
}

/** Mount the registered panel with a fresh fake context and fetch route. */
async function mountPanel(route) {
  const fetchStub = installFetch(route);
  const fake = createFakeCtx();
  const dispose = bundle.moduleExports.apply(fake.ctx);
  const Panel = fake.registerCalls[1].component;
  const mounted = await mount(React.createElement(Panel));
  return {
    ...fake,
    fetchStub,
    mounted,
    container: mounted.container,
    async cleanup() {
      await mounted.unmount();
      dispose();
      fetchStub.restore();
    },
  };
}

/** The button whose visible text is exactly `label`. */
function buttonByText(container, label) {
  return [...container.querySelectorAll('button')].find((element) => element.textContent.trim() === label);
}

/** Read one summary counter by its caption. */
function summaryValue(container, label) {
  const caption = [...container.querySelectorAll('span')].find((element) => element.textContent === label);
  assert.ok(caption, `summary caption "${label}" not found`);
  const value = caption.parentElement.querySelector('strong');
  assert.ok(value, `summary value for "${label}" not found`);
  return value.textContent;
}

/** POST calls across a fetch stub. */
function posts(fetchStub) {
  return fetchStub.calls.filter((call) => (call.init.method || 'GET').toUpperCase() === 'POST');
}

/** GET calls across a fetch stub. */
function gets(fetchStub) {
  return fetchStub.calls.filter((call) => (call.init.method || 'GET').toUpperCase() === 'GET');
}

/** A report in the shape of CONTRACT.md §4, covering the interesting branches. */
function sampleReport() {
  return {
    generated_at: '2026-10-13T07:30:00.000Z',
    scope: '当前 PATH 与全局环境',
    elapsed_ms: 12345,
    skipped: ['winget（当前系统不适用）'],
    managers: {
      homebrew: {
        tools: [
          {
            name: 'ripgrep', current: '14.1.0', latest: '14.2.0', outdated: true, upgrade_cmd: 'brew upgrade ripgrep',
            impact: {
              checked: true, scope: 'Homebrew 已装依赖',
              dependents: [{ name: 'fd', version: '10.2.0', requirement: '>=14' }],
              conflicts: [], uncertain: [], indirect: [],
            },
          },
          { name: 'bat', current: '0.24.0', latest: null, outdated: null, upgrade_cmd: null },
          { name: 'weird-tool', current: '2.0.0', latest: '1.5.0', outdated: false },
        ],
        deps: [
          {
            name: 'openssl@3', current: '3.3.0', latest: '3.4.0',
            impact: {
              checked: true, scope: 'Homebrew 已装依赖',
              dependents: [], conflicts: [], uncertain: [], indirect: [{ name: 'curl' }],
            },
          },
        ],
      },
      npm_global: {
        tools: [
          {
            name: 'typescript', current: '5.6.0', latest: '5.7.2', outdated: true, upgrade_cmd: 'npm i -g typescript',
            impact: { checked: false },
          },
        ],
        deps: [],
      },
      python_pip: { tools: [], deps: [] },
      rust_bun_uv: {
        tools: [
          {
            name: 'cargo-nextest', current: '0.9.80', latest: '0.9.85', outdated: true, major_jump: true,
            impact: { checked: true, scope: 'cargo install 已装包', dependents: [], conflicts: [], uncertain: [], indirect: [] },
          },
        ],
      },
      self_updating: {
        tools: [
          {
            name: 'claude-code', current: '1.0.0', latest: '1.0.2', outdated: true, upgrade_cmd: 'claude update',
            impact: { checked: true, scope: '全局安装目录', dependents: [], conflicts: [], uncertain: [], indirect: [], operational_review: null },
          },
        ],
      },
    },
  };
}

/** Healthy `/health` payload. */
function healthPayload(overrides = {}) {
  return { ok: true, version: '0.3.0', busy: false, capabilities: { snapshot: true, history: true, cancel: true }, lastCheck: null, ...overrides };
}

/** A `/snapshot` envelope for a cached report. */
function snapshotPayload(report, {
  ageMs = 0,
  ttlMs = 12 * 60 * 60 * 1000,
  autoCheck = true,
  checkedAt,
  mode = 'full',
  busy = false,
  degraded = [],
  degradedCount = null,
  degradedRun = null,
} = {}) {
  const timestamp = checkedAt || new Date().toISOString();
  return {
    ok: true,
    busy,
    cache: { ttlMs, autoCheck },
    degradedRun,
    snapshot: report
      ? {
        checkedAt: timestamp,
        mode,
        elapsedMs: 12345,
        ageMs,
        stale: ageMs > ttlMs,
        summary: {
          degraded,
          degradedCount: degradedCount === null ? degraded.length : degradedCount,
        },
        report,
      }
      : null,
  };
}

/** A `/check` success envelope. */
function checkPayload(report = sampleReport(), { mode = 'full', elapsedMs = 12345, cache = 'fresh', shared = false, degraded = [], degradedCount = null } = {}) {
  return {
    ok: true,
    report,
    checkedAt: new Date().toISOString(),
    mode,
    elapsedMs,
    cache,
    shared,
    degraded,
    degradedCount: degradedCount === null ? degraded.length : degradedCount,
  };
}

/** Route table for the common "fresh cached snapshot" host. */
function snapshotRoute(report = sampleReport(), opts = {}) {
  return (url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(report, opts));
    if (url.includes('/status')) return jsonResponse({ ok: true, busy: false, running: null, lastCheck: null, cache: { ttlMs: opts.ttlMs || 43200000 } });
    throw new Error(`unexpected request: ${url}`);
  };
}

/** Route table for a "new install" host: no snapshot and a settable check answer. */
function freshHostRoute(checkAnswer = () => jsonResponse(checkPayload()), { autoCheck = true } = {}) {
  return (url, init) => {
    if (url.includes('/check/cancel')) return jsonResponse({ ok: true, cancelled: true });
    if (url.includes('/check')) return checkAnswer(url, init);
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(null, { autoCheck }));
    if (url.includes('/status')) return jsonResponse({ ok: true, busy: false, running: null, lastCheck: null, cache: { ttlMs: 43200000 } });
    throw new Error(`unexpected request: ${url}`);
  };
}

/** A report from a degraded run: python latest was not checked, one ecosystem missing. */
function degradedReport() {
  return {
    generated_at: '2026-12-05T08:00:00.000Z',
    scope: '降级范围',
    elapsed_ms: 626000,
    skipped: [],
    managers: {
      homebrew: {
        tools: [
          {
            name: 'ripgrep', current: '14.1.0', latest: '14.2.0', outdated: true, upgrade_cmd: 'brew upgrade ripgrep',
            impact: { checked: true, scope: 'Homebrew 依赖', dependents: [], conflicts: [], uncertain: [], indirect: [] },
          },
        ],
        deps: [
          {
            name: 'ca-certificates', current: '2026-08-13', latest: '2026-09-25',
            impact: { checked: true, scope: 'Homebrew 依赖', dependents: [], conflicts: [], uncertain: [], indirect: [] },
          },
        ],
      },
      python_pip: {
        tools: [
          {
            name: 'requests', current: '2.34.2', latest: null, outdated: null,
            impact: { checked: true, scope: '当前 Python 环境', dependents: [], conflicts: [], uncertain: [], indirect: [] },
          },
        ],
        deps: [],
      },
    },
  };
}

/** The degraded entries a Host reports for {@link degradedReport}. */
function degradedEntries() {
  return [
    {
      manager: 'python_pip',
      reason: 'latest-unchecked',
      detail: '主源与镜像均超时：https://pypi.tuna.tsinghua.edu.cn/simple',
    },
    { manager: 'npm_global', reason: 'empty-coverage', detail: '' },
  ];
}

/* ------------------------------------------------------------ bundle shell -- */

test('bundle shell: loader id, factory shape and module table purity', () => {
  assert.equal(bundle.spec.id, 'dsh-cli-doctor');
  assert.equal(bundle.spec.id, MANIFEST.name, 'loader id must be the package name');
  assert.equal(typeof bundle.spec.factory, 'function');
  assert.equal(bundle.spec.factory.length, 1, 'factory receives the require function');
  for (const id of bundle.requested) {
    assert.ok(['react', 'react/jsx-runtime'].includes(id), `unexpected require target: ${id}`);
  }
  const literals = [...CODE.matchAll(/\brequire\(\s*(['"])([^'"]+)\1\s*\)/g)].map((match) => match[2]);
  const forbidden = [...new Set(literals)].filter((id) => !['react', 'react/jsx-runtime'].includes(id));
  assert.deepEqual(forbidden, [], 'lib/client.js must only require react and react/jsx-runtime');
  assert.equal(/\bimport\s*\(/.test(CODE), false, 'the bundle must not use dynamic import()');
});

test('bundle exports: inject=[slots], apply() is callable, store module is bundled', () => {
  assert.deepEqual(bundle.moduleExports.inject, ['slots']);
  assert.equal(typeof bundle.moduleExports.apply, 'function');
  assert.match(CODE, /\/api\/cli-doctor\/snapshot/, 'the store route for /snapshot is bundled');
  assert.match(CODE, /\/api\/cli-doctor\/check\/cancel/, 'the store route for cancellation is bundled');
});

/* ------------------------------------------------------------- registration -- */

test('apply: registers the sidebar row and the main panel, both disposable', () => {
  const { ctx, injectCalls, registerCalls, effects } = createFakeCtx();
  const dispose = bundle.moduleExports.apply(ctx);

  // The sidebar/main seats are this panel's core registrations. Later shell
  // features (e.g. the shell.overlay completion notice) add further seats, so
  // only the two contract seats are pinned by name.
  assert.deepEqual(injectCalls.slice(0, 2).map((call) => call.key), ['sidebar.panellist', 'main']);
  const byName = (name) => registerCalls.find((call) => call.options && call.options.name === name);
  const sidebar = byName('sidebar.panellist');
  const main = byName('main');
  assert.ok(sidebar, 'the sidebar row must be registered');
  assert.ok(main, 'the main panel must be registered');

  assert.deepEqual(sidebar.options, {
    name: 'sidebar.panellist',
    id: 'cli-doctor',
    order: 30,
    label: 'CLI Doctor',
  });
  assert.equal(typeof sidebar.component, 'function');

  assert.deepEqual(main.options, { name: 'main', key: 'cli-doctor' });
  assert.equal(typeof main.component, 'function');

  assert.ok(effects.some((effect) => effect.label === 'cli-doctor: slots'), 'the slot effect must be bound');

  assert.equal(typeof dispose, 'function');
  dispose();
  assert.equal(sidebar.disposed, true, 'sidebar row registration must be disposable');
  assert.equal(main.disposed, true, 'main panel registration must be disposable');
  for (const call of injectCalls) assert.equal(call.disposed, true, 'every slots.inject disposer must run');
  dispose();
  assert.equal(sidebar.disposed, true, 'disposal must be idempotent');
});

test('apply: also releases the seats on a runtime without ctx.effect', () => {
  const { ctx, registerCalls } = createFakeCtx({ withEffect: false });
  const dispose = bundle.moduleExports.apply(ctx);
  assert.equal(typeof dispose, 'function');
  dispose();
  for (const call of registerCalls) assert.equal(call.disposed, true);
});

test('apply: a host without a slot service degrades instead of throwing', () => {
  const warnings = [];
  const previous = console.warn;
  console.warn = (message) => warnings.push(String(message));
  try {
    const dispose = bundle.moduleExports.apply({});
    assert.equal(typeof dispose, 'function');
    dispose();
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /slot service unavailable/);
  } finally {
    console.warn = previous;
  }
});

test('icon: draws a size-aware glyph for the sidebar row', async () => {
  const { ctx, registerCalls } = createFakeCtx();
  bundle.moduleExports.apply(ctx);
  const Icon = registerCalls[0].component;
  const mounted = await mount(React.createElement(Icon, { size: 20, active: true }));
  try {
    const svg = mounted.container.querySelector('svg');
    assert.ok(svg, 'icon must render an svg');
    assert.equal(svg.getAttribute('width'), '20');
    assert.equal(svg.getAttribute('height'), '20');
    assert.equal(svg.getAttribute('data-dsh-panel-entry'), 'cli-doctor');
    assert.equal(svg.getAttribute('aria-hidden'), 'true');
  } finally {
    await mounted.unmount();
  }
});

/* -------------------------------------------------- mount bootstrap (v2.3) -- */

test('mount: probes health then snapshot?full=1, renders the cached report and does not run a check', async () => {
  const panel = await mountPanel(snapshotRoute());
  try {
    await settle();
    const calls = panel.fetchStub.calls;
    assert.equal(calls[0].url, '/api/cli-doctor/health', 'health must be probed first');
    assert.equal(calls[1].url, '/api/cli-doctor/snapshot?full=1', 'the snapshot probe must request the full report');
    assert.equal(posts(panel.fetchStub).length, 0, 'a fresh cached snapshot must not trigger an automatic check');
    assert.match(panel.container.textContent, /当前状态：诊断完成/);
    assert.match(panel.container.textContent, /上次诊断 刚刚/);
    assert.ok(panel.container.textContent.includes('插件版本 0.3.0'), 'health version must be shown');
    assert.ok(panel.container.textContent.includes('ripgrep'), 'the cached report must render');
    assert.match(panel.container.textContent, /检查档位：全量档/);
  } finally {
    await panel.cleanup();
  }
});

test('mount: no snapshot + autoCheck runs exactly one full check, and a remount never re-runs it', async () => {
  const panel = await mountPanel(freshHostRoute(() => jsonResponse(checkPayload())));
  try {
    await settle();
    const checks = posts(panel.fetchStub);
    assert.equal(checks.length, 1, 'the automatic check runs exactly once');
    assert.match(checks[0].url, /^\/api\/cli-doctor\/check\?/);
    assert.match(checks[0].url, /mode=full/);
    assert.match(checks[0].url, /force=1/);
    assert.match(panel.container.textContent, /当前状态：诊断完成/);
    assert.ok(panel.container.textContent.includes('ripgrep'));

    const before = panel.fetchStub.calls.length;
    await panel.mounted.unmount();
    const remounted = await mount(React.createElement(panel.registerCalls[1].component));
    try {
      await settle(2);
      assert.equal(posts(panel.fetchStub).length, 1, 'a remount must not start a second automatic check');
      assert.equal(panel.fetchStub.calls.length, before, 'a remount reuses the already bootstrapped store');
      assert.ok(remounted.container.textContent.includes('ripgrep'), 'the report survives the remount');
      assert.match(remounted.container.textContent, /当前状态：诊断完成/);
    } finally {
      await remounted.unmount();
    }
    // The first mount is already unmounted; cleanup must not double-unmount it.
    panel.mounted.unmount = async () => {};
  } finally {
    await panel.cleanup();
  }
});

test('mount: a stale snapshot triggers one automatic full check and replaces the cached report', async () => {
  const staleAgeMs = 13 * 60 * 60 * 1000;
  let checkCalls = 0;
  const route = (url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(sampleReport(), { ageMs: staleAgeMs }));
    if (url.includes('/check')) {
      checkCalls += 1;
      return jsonResponse(checkPayload({ ...sampleReport(), scope: '刷新后的范围' }));
    }
    throw new Error(`unexpected request: ${url}`);
  };
  const panel = await mountPanel(route);
  try {
    await settle();
    assert.equal(checkCalls, 1, 'a stale snapshot triggers exactly one check');
    assert.match(panel.container.textContent, /范围：刷新后的范围/);
    assert.equal(panel.container.textContent.includes('数据已过期'), false, 'a fresh run clears the expired marker');
  } finally {
    await panel.cleanup();
  }
});

test('mount: autoCheck=false skips the automatic run and explains the opt-out', async () => {
  const panel = await mountPanel(freshHostRoute(() => jsonResponse(checkPayload()), { autoCheck: false }));
  try {
    await settle();
    assert.equal(posts(panel.fetchStub).length, 0, 'autoCheck=false must not POST /check');
    assert.match(panel.container.textContent, /当前状态：空闲/);
    assert.match(panel.container.textContent, /首次打开不会自动检查/);
  } finally {
    await panel.cleanup();
  }
});

test('mount: a busy host attaches the running diagnosis and seeds the waited time from /status', async () => {
  let resolveCheck;
  const pending = new Promise((resolve) => {
    resolveCheck = resolve;
  });
  const route = (url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload({ busy: true }));
    if (url.includes('/snapshot')) return jsonResponse({ ok: true, busy: true, snapshot: null, cache: { ttlMs: 43200000, autoCheck: true } });
    if (url.includes('/status')) return jsonResponse({ ok: true, busy: true, running: { startedAt: new Date().toISOString(), elapsedMs: 65000, mode: 'full', waiters: 1 }, lastCheck: null, cache: { ttlMs: 43200000 } });
    if (url.includes('/check')) return pending;
    throw new Error(`unexpected request: ${url}`);
  };
  const panel = await mountPanel(route);
  try {
    await settle();
    const checks = posts(panel.fetchStub);
    assert.equal(checks.length, 1, 'attaching issues one POST that joins the running check');
    assert.match(panel.container.textContent, /已连接本机正在进行的诊断/);
    assert.match(panel.container.textContent, /已等待 1 分 5 秒/);
    assert.equal(panel.container.querySelector('[data-dsh-cli-doctor-scroll]').getAttribute('aria-busy'), 'true');
    resolveCheck(jsonResponse(checkPayload()));
    await settle(2);
    assert.match(panel.container.textContent, /当前状态：诊断完成/);
  } finally {
    await panel.cleanup();
  }
});

test('panel: a v1 Host without /snapshot still runs one automatic check from the empty cache', async () => {
  const route = (url) => {
    if (url.includes('/health')) return jsonResponse({ ok: true, version: '0.2.0', busy: false });
    if (url.includes('/snapshot')) return jsonResponse({ ok: false, error: 'not-found' }, 404);
    if (url.includes('/check')) return jsonResponse({ ok: true, report: sampleReport(), checkedAt: new Date().toISOString() });
    throw new Error(`unexpected request: ${url}`);
  };
  const panel = await mountPanel(route);
  try {
    await settle();
    assert.equal(posts(panel.fetchStub).length, 1, 'the missing snapshot route degrades to one automatic check');
    assert.match(panel.container.textContent, /当前状态：诊断完成/);
    assert.ok(panel.container.textContent.includes('ripgrep'));
    assert.match(panel.container.textContent, /检查档位：全量档/, 'the client knows which mode it requested');
  } finally {
    await panel.cleanup();
  }
});

test('mount: an unreachable Host shows a boot banner and can be retried', async () => {
  let hostDown = true;
  const route = (url) => {
    if (hostDown) throw new Error('ECONNREFUSED');
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(sampleReport()));
    throw new Error(`unexpected request: ${url}`);
  };
  const panel = await mountPanel(route);
  try {
    await settle();
    assert.match(panel.container.textContent, /未能连接诊断服务/);
    assert.equal(posts(panel.fetchStub).length, 0, 'no check is started while the Host is unreachable');
    const retry = buttonByText(panel.container, '重试连接');
    assert.ok(retry, 'a reconnect button must be offered');
    hostDown = false;
    await act(async () => {
      retry.click();
    });
    await settle();
    assert.ok(panel.container.textContent.includes('ripgrep'), 'the retried bootstrap renders the snapshot');
  } finally {
    await panel.cleanup();
  }
});

/* ------------------------------------------------------------ panel states -- */

test('panel: clicking the button runs a full, forced check and renders the report', async () => {
  const route = (url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(null, { autoCheck: false }));
    if (url.includes('/check')) return jsonResponse(checkPayload());
    throw new Error(`unexpected request: ${url}`);
  };
  const panel = await mountPanel(route);
  try {
    await settle();
    const button = buttonByText(panel.container, '一键诊断当前状态');
    assert.ok(button, 'the panel must offer 「一键诊断当前状态」');
    assert.equal(button.getAttribute('type'), 'button');
    assert.equal(button.disabled, false);

    await act(async () => {
      button.click();
    });
    await settle();

    const checks = posts(panel.fetchStub);
    assert.equal(checks.length, 1, 'one click runs exactly one diagnosis');
    assert.equal(checks[0].url, '/api/cli-doctor/check?mode=full&force=1');
    assert.equal(checks[0].init.headers.Accept, 'application/json');

    const text = panel.container.textContent;
    assert.match(text, /当前状态：诊断完成/);
    assert.match(text, /生成时间：/);
    assert.match(text, /范围：当前 PATH 与全局环境/);
    assert.match(text, /耗时：12\.3 秒/);
    assert.match(text, /未检查：winget（当前系统不适用）/);
    assert.match(text, /只读检查/);
    assert.match(text, /未执行任何升级/);

    // Ecosystem blocks: fixed order, empty managers skipped, both layers shown.
    const titles = [...panel.container.querySelectorAll('h3')].map((element) => element.textContent);
    assert.deepEqual(titles, ['Homebrew', 'npm 全局', 'Rust / Bun / uv', '独立更新工具']);
    assert.equal([...panel.container.querySelectorAll('h3')].some((element) => element.textContent === 'Python / pip'), false, 'a manager with no items is skipped');

    // Compact rows are the default (v2.15): identity, versions, status and the
    // recommendation label are visible without expanding the row.
    assert.ok(text.includes('工具类'));
    assert.ok(text.includes('依赖包类 · 查看 1 个依赖'));
    assert.ok(text.includes('ripgrep'));
    assert.ok(text.includes('14.1.0') && text.includes('14.2.0'));
    assert.ok(text.includes('版本线异常'), 'candidate below current is an anomaly');
    assert.ok(text.includes('目标待核验'), 'missing latest is unknown');
    assert.ok(text.includes('影响待核验'), 'unchecked impact is a review');
    assert.ok(text.includes('建议更新'), 'the compact row shows the recommendation label');

    // Switching to the standard density renders the full v1 §3.4 cards.
    await act(async () => {
      buttonByText(panel.container, '标准').click();
    });
    await flush();
    const standardText = panel.container.textContent;
    assert.ok(standardText.includes('brew upgrade ripgrep'));
    assert.ok(standardText.includes('openssl@3'));
    assert.ok(standardText.includes('升级建议 · 建议更新'));
    assert.equal(standardText.includes('与目标版本冲突'), false, 'no conflict was reported');
    assert.ok(standardText.includes('间接依赖'));

    // The five dashboard counters, computed over tools only.
    for (const [label, expected] of [
      ['已发现工具', '6'], ['有可用更新', '4'], ['建议更新', '1'], ['需核验或暂缓', '4'], ['目标待核验', '2'],
    ]) {
      assert.equal(summaryValue(panel.container, label), expected);
    }
    const counts = view.summarize(sampleReport());
    assert.equal(summaryValue(panel.container, '已发现工具'), String(counts.toolCount));
    assert.equal(summaryValue(panel.container, '有可用更新'), String(counts.updateCount));
    assert.equal(summaryValue(panel.container, '建议更新'), String(counts.recommendedCount));
    assert.equal(summaryValue(panel.container, '需核验或暂缓'), String(counts.reviewCount));
    assert.equal(summaryValue(panel.container, '目标待核验'), String(counts.unknownCount));
  } finally {
    await panel.cleanup();
  }
});

test('panel: failures keep the previous report and offer a retry; a v1 409 busy is still explained', async () => {
  let mode = 'ok';
  let payload = checkPayload();
  const route = (url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(sampleReport(), { autoCheck: false }));
    if (url.includes('/check')) {
      if (mode === 'error') return jsonResponse({ ok: false, error: 'spawn check.js ENOENT' }, 500);
      if (mode === 'busy') return jsonResponse({ ok: false, error: 'busy' }, 409);
      return jsonResponse(payload);
    }
    throw new Error(`unexpected request: ${url}`);
  };
  const panel = await mountPanel(route);
  try {
    await settle();
    assert.ok(panel.container.textContent.includes('ripgrep'), 'the cached report is visible before the failure');

    mode = 'error';
    await act(async () => {
      buttonByText(panel.container, '一键诊断当前状态').click();
    });
    await settle();
    const alert = panel.container.querySelector('[role="alert"]');
    assert.ok(alert, 'failures must be announced with role=alert');
    assert.match(alert.textContent, /spawn check\.js ENOENT/);
    assert.match(panel.container.textContent, /当前状态：诊断失败/);
    assert.ok(panel.container.textContent.includes('ripgrep'), 'the previous report stays readable after a failure');
    assert.ok(buttonByText(panel.container, '重试'), 'a retry button must be offered');

    mode = 'busy';
    await act(async () => {
      buttonByText(panel.container, '重试').click();
    });
    await settle();
    assert.match(panel.container.querySelector('[role="alert"]').textContent, /已有一次诊断正在进行中/);

    mode = 'ok';
    payload = checkPayload(sampleReport());
    await act(async () => {
      buttonByText(panel.container, '重试').click();
    });
    await settle();
    assert.equal(panel.container.querySelector('[role="alert"]'), null, 'a recovered run clears the alert');
    assert.match(panel.container.textContent, /当前状态：诊断完成/);
  } finally {
    await panel.cleanup();
  }
});

test('panel: a 200 envelope with a missing report becomes a readable alert', async () => {
  const route = (url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(null, { autoCheck: false }));
    if (url.includes('/check')) return jsonResponse({ ok: true, report: null, checkedAt: null });
    throw new Error(`unexpected request: ${url}`);
  };
  const panel = await mountPanel(route);
  try {
    await settle();
    await act(async () => {
      buttonByText(panel.container, '一键诊断当前状态').click();
    });
    await settle();
    assert.match(panel.container.querySelector('[role="alert"]').textContent, /无法识别/);
    assert.match(panel.container.textContent, /当前状态：诊断失败/);
  } finally {
    await panel.cleanup();
  }
});

test('panel: cancel posts /check/cancel, falls back to idle, says 已取消 and keeps the old report', async () => {
  let resolveCheck;
  const pending = new Promise((resolve) => {
    resolveCheck = resolve;
  });
  const route = (url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(sampleReport(), { autoCheck: false }));
    if (url.includes('/check/cancel')) return jsonResponse({ ok: true, cancelled: true });
    if (url.includes('/check')) return pending;
    throw new Error(`unexpected request: ${url}`);
  };
  const panel = await mountPanel(route);
  try {
    await settle();
    await act(async () => {
      buttonByText(panel.container, '一键诊断当前状态').click();
    });
    await settle(2);
    assert.match(panel.container.textContent, /当前状态：诊断中/);
    const cancel = buttonByText(panel.container, '取消');
    assert.ok(cancel, 'a running check must offer a cancel button');

    await act(async () => {
      cancel.click();
    });
    await settle(1);
    const cancels = posts(panel.fetchStub).filter((call) => call.url.includes('/check/cancel'));
    assert.equal(cancels.length, 1, 'cancel posts to the cancellation route');
    assert.equal(cancels[0].url, '/api/cli-doctor/check/cancel');

    resolveCheck(jsonResponse({ ok: false, error: 'cancelled' }, 500));
    await settle(2);
    assert.match(panel.container.textContent, /当前状态：空闲/);
    assert.match(panel.container.textContent, /已取消/);
    assert.equal(panel.container.querySelector('[role="alert"]'), null, 'a cancellation is not an error alert');
    assert.ok(panel.container.textContent.includes('ripgrep'), 'the previous report stays readable after cancel');
  } finally {
    await panel.cleanup();
  }
});

test('panel: a failed cancellation is reported and the run keeps going', async () => {
  let resolveCheck;
  const pending = new Promise((resolve) => {
    resolveCheck = resolve;
  });
  const route = (url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(null, { autoCheck: false }));
    if (url.includes('/check/cancel')) return jsonResponse({ ok: false, error: 'not-found' }, 404);
    if (url.includes('/check')) return pending;
    throw new Error(`unexpected request: ${url}`);
  };
  const panel = await mountPanel(route);
  try {
    await settle();
    await act(async () => {
      buttonByText(panel.container, '一键诊断当前状态').click();
    });
    await settle(2);
    await act(async () => {
      buttonByText(panel.container, '取消').click();
    });
    await settle(1);
    assert.match(panel.container.textContent, /取消失败/);
    assert.match(panel.container.textContent, /当前状态：诊断中/, 'the run stays in flight after a failed cancel');
    resolveCheck(jsonResponse(checkPayload()));
    await settle(2);
    assert.match(panel.container.textContent, /当前状态：诊断完成/);
  } finally {
    await panel.cleanup();
  }
});

test('panel: unmount does not abort the in-flight check; the remount shows it and receives the result', async () => {
  let resolveCheck;
  const pending = new Promise((resolve) => {
    resolveCheck = resolve;
  });
  const route = (url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(null, { autoCheck: false }));
    if (url.includes('/check')) return pending;
    throw new Error(`unexpected request: ${url}`);
  };
  const panel = await mountPanel(route);
  try {
    await settle();
    await act(async () => {
      buttonByText(panel.container, '一键诊断当前状态').click();
    });
    await settle(1);
    const check = posts(panel.fetchStub)[0];
    assert.ok(check);
    assert.equal(check.init.signal, undefined, 'the check request carries no abort signal (v2.3)');

    await panel.mounted.unmount();
    assert.equal(check.init.signal, undefined, 'unmount must not create/abort a signal');

    const remounted = await mount(React.createElement(panel.registerCalls[1].component));
    try {
      await settle(1);
      assert.match(remounted.container.textContent, /当前状态：诊断中/, 'the store keeps the run across mounts');
      resolveCheck(jsonResponse(checkPayload()));
      await settle(2);
      assert.match(remounted.container.textContent, /当前状态：诊断完成/);
      assert.ok(remounted.container.textContent.includes('ripgrep'));
    } finally {
      await remounted.unmount();
    }
    panel.mounted.unmount = async () => {};
  } finally {
    await panel.cleanup();
  }
});

test('panel: the 1 s wait ticker updates the wait line but never the live region', async () => {
  const callbacks = new Map();
  let nextId = 1;
  const realSetInterval = globalThis.setInterval;
  const realClearInterval = globalThis.clearInterval;
  globalThis.setInterval = (callback) => {
    const id = nextId;
    nextId += 1;
    callbacks.set(id, callback);
    return id;
  };
  globalThis.clearInterval = (id) => {
    callbacks.delete(id);
  };
  let resolveCheck;
  const pending = new Promise((resolve) => {
    resolveCheck = resolve;
  });
  const route = (url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(null, { autoCheck: false }));
    if (url.includes('/check')) return pending;
    throw new Error(`unexpected request: ${url}`);
  };
  const panel = await mountPanel(route);
  try {
    await settle();
    await act(async () => {
      buttonByText(panel.container, '一键诊断当前状态').click();
    });
    await settle(1);
    assert.equal(callbacks.size, 1, 'the running store owns exactly one wait ticker');
    const liveRegion = panel.container.querySelector('header [role="status"][aria-live="polite"]');
    assert.ok(liveRegion, 'the phase live region must exist');
    assert.match(liveRegion.textContent, /当前状态：诊断中/);
    const liveBefore = liveRegion.textContent;
    for (const callback of [...callbacks.values()]) {
      await act(async () => {
        callback();
      });
    }
    assert.match(panel.container.textContent, /已等待 1\.0 秒|已等待 [0-9]/, 'the wait line reflects the ticker');
    assert.equal(liveRegion.textContent, liveBefore, 'the live region must not be rewritten by the wait ticker');
    const waitLine = [...panel.container.querySelectorAll('p')].find((element) => element.textContent.includes('已等待'));
    assert.equal(waitLine.getAttribute('aria-live'), 'off', 'the wait line itself is not a live region');
    assert.equal(panel.container.querySelector('[data-dsh-cli-doctor-scroll]').getAttribute('aria-busy'), 'true');

    resolveCheck(jsonResponse(checkPayload()));
    await settle(2);
    assert.equal(callbacks.size, 0, 'the wait ticker stops when the run settles');
    assert.equal(panel.container.querySelector('[data-dsh-cli-doctor-scroll]').getAttribute('aria-busy'), 'false');
  } finally {
    await panel.cleanup();
    globalThis.setInterval = realSetInterval;
    globalThis.clearInterval = realClearInterval;
  }
});

test('panel: a second click while running does not start a second diagnosis', async () => {
  let resolveCheck;
  const pending = new Promise((resolve) => {
    resolveCheck = resolve;
  });
  const panel = await mountPanel(freshHostRoute(() => pending, { autoCheck: false }));
  try {
    await settle();
    await act(async () => {
      buttonByText(panel.container, '一键诊断当前状态').click();
    });
    await settle(1);
    const button = buttonByText(panel.container, '一键诊断当前状态');
    assert.equal(button.disabled, true, 'the action button is disabled while running');
    await act(async () => {
      button.click();
    });
    await settle(1);
    assert.equal(posts(panel.fetchStub).length, 1, 'the store joins the existing run');
  } finally {
    resolveCheck(jsonResponse(checkPayload()));
    await settle(1);
    await panel.cleanup();
  }
});

test('panel: tolerates an empty or malformed report without crashing', async () => {
  const malformed = {
    ok: true,
    checkedAt: null,
    report: {
      generated_at: null,
      scope: null,
      elapsed_ms: null,
      skipped: ['noop', 42, null],
      managers: { homebrew: { tools: [null, 42, { name: null }], deps: 'not-an-array' }, bogus: { tools: [{ name: 'x' }] } },
    },
  };
  const route = (url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(null, { autoCheck: false }));
    if (url.includes('/check')) return jsonResponse(malformed);
    throw new Error(`unexpected request: ${url}`);
  };
  const panel = await mountPanel(route);
  try {
    await settle();
    await act(async () => {
      buttonByText(panel.container, '一键诊断当前状态').click();
    });
    await settle();
    const text = panel.container.textContent;
    assert.match(text, /时间未知/);
    assert.match(text, /耗时未知/);
    assert.match(text, /未标注/);
    assert.match(text, /未检查：noop/);
    assert.match(text, /未知工具/);
    assert.equal(panel.container.querySelectorAll('h3').length, 1, 'only the known manager is rendered');
  } finally {
    await panel.cleanup();
  }
});

test('panel: an empty report shows the no-tools message', async () => {
  const route = (url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(null, { autoCheck: false }));
    if (url.includes('/check')) return jsonResponse({ ok: true, report: {}, checkedAt: null, mode: 'full' });
    throw new Error(`unexpected request: ${url}`);
  };
  const panel = await mountPanel(route);
  try {
    await settle();
    await act(async () => {
      buttonByText(panel.container, '一键诊断当前状态').click();
    });
    await settle();
    assert.match(panel.container.textContent, /没有发现可展示的 CLI 工具/);
    assert.equal(summaryValue(panel.container, '已发现工具'), '0');
  } finally {
    await panel.cleanup();
  }
});

/* --------------------------------------------------- dependency semantics -- */

test('panel: dependency cards never pair 「有可用更新」 with 「无法判断」 and show the risk cells', async () => {
  const report = {
    generated_at: '2026-10-13T07:30:00.000Z',
    scope: '全局',
    elapsed_ms: 1000,
    skipped: [],
    managers: {
      homebrew: {
        tools: [],
        deps: [
          {
            name: 'libcandidate', current: '1.0.0', latest: '1.1.0',
            impact: { checked: true, scope: 'Homebrew 依赖', dependents: [], indirect: [], conflicts: [], uncertain: [] },
          },
          {
            name: 'libconflict', current: '2.0.0', latest: '3.0.0',
            impact: { checked: true, scope: 'Homebrew 依赖', dependents: [], indirect: [], conflicts: [{ name: 'fd', requirement: '<3' }], uncertain: [] },
          },
          {
            name: 'libuncertain', current: '1.0.0', latest: '1.2.0',
            impact: { checked: true, scope: 'Homebrew 依赖', dependents: [], indirect: [], conflicts: [], uncertain: [{ name: 'x', requirement: '>=1', reason: '可选依赖' }] },
          },
        ],
      },
    },
  };
  const panel = await mountPanel(snapshotRoute(report));
  try {
    await settle();
    const text = panel.container.textContent;
    assert.ok(text.includes('候选更新 · 待核验'), 'dependencies without outdated render the candidate label');
    assert.ok(text.includes('依赖更新需人工核验'), 'the dependency recommendation is explicit');
    assert.equal(/有可用更新[^]{0,120}?无法判断/.test(text), false, 'the contradictory pair must not survive');
    assert.equal(summaryValue(panel.container, '依赖冲突'), '1');
    assert.equal(summaryValue(panel.container, '依赖待核验'), '1');
    assert.match(text, /依赖层风险（不计入上方工具计数）/);
  } finally {
    await panel.cleanup();
  }
});

test('panel: the dependency-risk cells stay hidden when there is no dependency risk', async () => {
  const panel = await mountPanel(snapshotRoute(sampleReport()));
  try {
    await settle();
    const text = panel.container.textContent;
    const captions = [...panel.container.querySelectorAll('span')].map((element) => element.textContent);
    assert.equal(captions.includes('依赖冲突'), false, 'no dependency-conflict cell without conflicts');
    assert.equal(captions.includes('依赖待核验'), false, 'no dependency-uncertain cell without uncertain entries');
  } finally {
    await panel.cleanup();
  }
});

/* ------------------------------------------------------------ theme tokens -- */

test('panel: semantic colours come from --dsw-alias tokens with the v1 hex only as fallback', async () => {
  const panel = await mountPanel(snapshotRoute());
  try {
    await settle();
    const root = panel.container.firstElementChild;
    assert.match(root.style.color, /var\(--dsw-alias-label-primary,/);
    assert.match(root.style.background, /var\(--dsw-alias-bg-base,/);
    const coloured = [...panel.container.querySelectorAll('*')]
      .map((element) => element.style && element.style.color)
      .filter(Boolean);
    assert.ok(coloured.some((value) => value.includes('var(--dsw-alias-brand-primary,')), 'the update tone uses the brand token');
    assert.ok(coloured.some((value) => value.includes('var(--dsw-alias-state-warn-primary,')), 'review/anomaly use the warn token');
    assert.ok(coloured.some((value) => value.includes('var(--dsw-alias-state-error-primary,')), 'blocked uses the error token');
    // No bare v1 hex may survive as the live colour value.
    assert.equal(coloured.some((value) => /^#[0-9a-f]{6}$/i.test(value.trim())), false, 'no bare hex colour values');
  } finally {
    await panel.cleanup();
  }
});

test('panel: a fast-mode report is explicitly labelled as incomplete', async () => {
  const route = (url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(sampleReport(), { mode: 'fast' }));
    throw new Error(`unexpected request: ${url}`);
  };
  const panel = await mountPanel(route);
  try {
    await settle();
    assert.match(panel.container.textContent, /检查档位：快速档/);
    assert.match(panel.container.textContent, /未比对最新版本/);
  } finally {
    await panel.cleanup();
  }
});

/* ------------------------------------------------------------------ layout -- */

/**
 * Assert the fill-the-main-slot contract that keeps the panel scrollable.
 *
 * The shell's center column is `display:flex; overflow:hidden`, so the panel
 * itself must own a definite height and the single scroll container below its
 * fixed header; jsdom cannot measure layout, so the style contract is asserted.
 */
function assertPanelLayout(container) {
  const root = container.firstElementChild;
  assert.ok(root, 'the panel must render a root element');
  assert.equal(root.getAttribute('data-dsh-cli-doctor'), '');
  assert.equal(root.style.height, '100%');
  assert.equal(root.style.display, 'flex');
  assert.equal(root.style.flexDirection, 'column');
  assert.equal(root.style.minHeight, '0');
  assert.equal(root.style.minWidth, '0');
  assert.equal(root.style.boxSizing, 'border-box');
  assert.notEqual(root.style.flexGrow, '', 'the root must declare a flex shorthand or flex-grow');
  assert.notEqual(root.style.flexGrow, '0', 'the root must grow into the remaining column space');

  const header = root.querySelector('header');
  assert.ok(header, 'the panel must keep its header');
  assert.equal(header.style.flexShrink, '0', 'the header must stay fixed while the body scrolls');

  const scrollers = [...root.querySelectorAll('*')].filter((element) => element.style.overflowY === 'auto');
  assert.equal(scrollers.length, 1, 'the panel must own exactly one vertical scroll container');
  const body = scrollers[0];
  assert.equal(body.getAttribute('data-dsh-cli-doctor-scroll'), '');
  assert.equal(body.style.minHeight, '0');
  assert.equal(body.style.overflowX, 'hidden');
  assert.equal(body.style.overscrollBehavior, 'contain');
  assert.notEqual(body.style.flexGrow, '', 'the scroll container must declare a flex shorthand or flex-grow');
  assert.notEqual(body.style.flexGrow, '0', 'the scroll container must take the remaining height');
  assert.equal(body.contains(header), false, 'the header must not scroll out of view');
  return { root, header, body };
}

/** A report long enough that it could only be reached by scrolling. */
function longReport(count = 40) {
  return {
    generated_at: '2026-10-13T07:30:00.000Z',
    scope: '全局',
    elapsed_ms: 2000,
    skipped: [],
    managers: {
      homebrew: {
        tools: Array.from({ length: count }, (_, index) => ({
          name: `tool-${index}`,
          current: '1.0.0',
          latest: '1.1.0',
          outdated: true,
          upgrade_cmd: `brew upgrade tool-${index}`,
          impact: { checked: true, scope: '全局', dependents: [], conflicts: [], uncertain: [], indirect: [] },
        })),
        deps: [{ name: 'dep-a', current: '1.0.0', latest: '1.1.0', outdated: true }],
      },
      self_updating: { tools: [{ name: 'last-tool', current: '1.0.0', latest: '1.1.0', outdated: true }] },
    },
  };
}

test('layout: the root fills the main slot and the idle hint stays inside the scroll container', async () => {
  const panel = await mountPanel(freshHostRoute(() => jsonResponse(checkPayload()), { autoCheck: false }));
  try {
    await settle();
    const { body } = assertPanelLayout(panel.container);
    assert.match(body.textContent, /首次打开不会自动检查/, 'the idle hint lives in the scroll container');
    assert.equal(body.getAttribute('aria-busy'), 'false');
    assert.equal(buttonByText(panel.container, '复制报告'), undefined, 'copy actions only exist when a report exists');
  } finally {
    await panel.cleanup();
  }
});

test('layout: every tool card of a long report is inside the single scroll container', async () => {
  const panel = await mountPanel(freshHostRoute(() => jsonResponse(checkPayload(longReport(40))), { autoCheck: false }));
  try {
    await settle();
    await act(async () => {
      buttonByText(panel.container, '一键诊断当前状态').click();
    });
    await settle();

    const { root, body } = assertPanelLayout(panel.container);
    const cards = [...root.querySelectorAll('article')];
    assert.equal(cards.length, 42, '40 tools + 1 dependency + the last tool');
    for (const card of cards) {
      assert.ok(body.contains(card), `card "${card.textContent.slice(0, 24)}" must be a descendant of the scroll container`);
    }
    const last = cards[cards.length - 1];
    assert.match(last.textContent, /last-tool/, 'the final block is the last rendered card');
    assert.ok(body.contains(last), 'the last card of the report must be reachable by scrolling');

    assert.ok(body.contains(root.querySelector('section')), 'ecosystem blocks scroll');
    assert.ok([...body.querySelectorAll('p')].some((element) => element.textContent.includes('未执行任何升级')), 'the footer scrolls');
    assert.ok([...body.querySelectorAll('span')].some((element) => element.textContent === '已发现工具'), 'the summary scrolls');
  } finally {
    await panel.cleanup();
  }
});

test('layout: loading and error states keep the same scroll contract', async () => {
  let resolveCheck;
  const pending = new Promise((resolve) => {
    resolveCheck = resolve;
  });
  let failing = false;
  const route = (url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(null, { autoCheck: false }));
    if (url.includes('/check')) {
      if (failing) return jsonResponse({ ok: false, error: 'timeout' }, 500);
      return pending;
    }
    throw new Error(`unexpected request: ${url}`);
  };
  const panel = await mountPanel(route);
  try {
    await settle();
    await act(async () => {
      buttonByText(panel.container, '一键诊断当前状态').click();
    });
    const loading = assertPanelLayout(panel.container);
    assert.match(loading.body.textContent, /已等待/, 'the wait indicator lives in the scroll container');

    resolveCheck(jsonResponse({ ok: true, report: {}, checkedAt: null, mode: 'full' }));
    await settle(2);

    failing = true;
    await act(async () => {
      buttonByText(panel.container, '一键诊断当前状态').click();
    });
    await settle();
    const errored = assertPanelLayout(panel.container);
    const alert = errored.body.querySelector('[role="alert"]');
    assert.ok(alert, 'the failure alert lives in the scroll container');
    assert.match(alert.textContent, /诊断超时/);
    assert.equal(errored.header.querySelector('button').disabled, false, 'the action button stays in the fixed header');
  } finally {
    await panel.cleanup();
  }
});

/* --------------------------------------------------------- store unit tests -- */

test('store: bootstrap restores a snapshot, records the cache policy and skips the auto run', async () => {
  const fetchStub = installFetch((url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(sampleReport(), { ageMs: 5000, ttlMs: 3600000 }));
    throw new Error(`unexpected request: ${url}`);
  });
  try {
    clientStore.resetStore();
    await clientStore.bootstrap();
    const state = clientStore.getState();
    assert.equal(state.phase, 'done');
    assert.equal(state.version, '0.3.0');
    assert.equal(state.ttlMs, 3600000);
    assert.equal(state.autoCheck, true);
    assert.equal(state.autoStarted, false);
    assert.ok(state.report && state.report.managers);
    assert.equal(posts(fetchStub).length, 0);
  } finally {
    clientStore.resetStore();
    fetchStub.restore();
  }
});

test('store: autoCheck fires at most once per store lifetime and a manual run bypasses the cache', async () => {
  const fetchStub = installFetch((url, init) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(null));
    if (url.includes('/check')) return jsonResponse(checkPayload());
    throw new Error(`unexpected request: ${url}`);
  });
  try {
    clientStore.resetStore();
    await clientStore.bootstrap();
    if (clientStore.getState().phase === 'running') await clientStore.startRun();
    await clientStore.bootstrap();
    const checks = fetchStub.calls.filter((call) => call.url.includes('/check'));
    assert.equal(checks.length, 1, 'bootstrap is idempotent and auto-runs once');
    assert.equal(clientStore.getState().autoStarted, true);
    assert.equal(clientStore.getState().phase, 'done');

    await clientStore.runCheck();
    const afterManual = fetchStub.calls.filter((call) => call.url.includes('/check'));
    assert.equal(afterManual.length, 2, 'a manual run always issues a new check');
    assert.match(afterManual[1].url, /mode=full/);
    assert.match(afterManual[1].url, /force=1/);
  } finally {
    clientStore.resetStore();
    fetchStub.restore();
  }
});

test('store: cancel flips a running store back to idle with a one-shot notice', async () => {
  let resolveCheck;
  const pending = new Promise((resolve) => {
    resolveCheck = resolve;
  });
  const fetchStub = installFetch((url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(null, { autoCheck: false }));
    if (url.includes('/check/cancel')) return jsonResponse({ ok: true, cancelled: true });
    if (url.includes('/check')) return pending;
    throw new Error(`unexpected request: ${url}`);
  });
  try {
    clientStore.resetStore();
    await clientStore.bootstrap();
    const running = clientStore.runCheck();
    assert.equal(clientStore.getState().phase, 'running');
    const accepted = await clientStore.cancelCurrentCheck();
    assert.equal(accepted, true);
    resolveCheck(jsonResponse({ ok: false, error: 'cancelled' }, 500));
    await running;
    const state = clientStore.getState();
    assert.equal(state.phase, 'idle');
    assert.equal(state.notice.kind, 'cancelled');
    assert.match(state.notice.text, /已取消/);
    assert.equal(state.error, null);
  } finally {
    clientStore.resetStore();
    fetchStub.restore();
  }
});

test('store: a run settling after reset cannot resurrect state or stop the newer ticker', async () => {
  const callbacks = new Map();
  let nextId = 1;
  const realSetInterval = globalThis.setInterval;
  const realClearInterval = globalThis.clearInterval;
  globalThis.setInterval = (callback) => {
    const id = nextId;
    nextId += 1;
    callbacks.set(id, callback);
    return id;
  };
  globalThis.clearInterval = (id) => {
    callbacks.delete(id);
  };
  let resolveFirst;
  let resolveSecond;
  const firstPending = new Promise((resolve) => {
    resolveFirst = resolve;
  });
  const secondPending = new Promise((resolve) => {
    resolveSecond = resolve;
  });
  let checkCount = 0;
  const fetchStub = installFetch((url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(null, { autoCheck: false }));
    if (url.includes('/check')) {
      checkCount += 1;
      return checkCount === 1 ? firstPending : secondPending;
    }
    throw new Error(`unexpected request: ${url}`);
  });
  try {
    clientStore.resetStore();
    await clientStore.bootstrap();
    const first = clientStore.runCheck();
    assert.equal(callbacks.size, 1);
    clientStore.resetStore();
    assert.equal(callbacks.size, 0, 'the disposer stops the old ticker');
    const second = clientStore.runCheck();
    assert.equal(callbacks.size, 1, 'the new run owns its own ticker');

    resolveFirst(jsonResponse(checkPayload({ ...sampleReport(), scope: '过期的第一个结果' })));
    await first;
    assert.equal(clientStore.getState().phase, 'running', 'a stale run must not settle the store');
    assert.equal(callbacks.size, 1, 'a stale run must not stop the newer ticker');

    resolveSecond(jsonResponse(checkPayload({ ...sampleReport(), scope: '第二个结果' })));
    await second;
    assert.equal(clientStore.getState().phase, 'done');
    assert.match(clientStore.getState().report.scope, /第二个结果/);
    assert.equal(callbacks.size, 0, 'the current run clears its ticker when it settles');
  } finally {
    clientStore.resetStore();
    fetchStub.restore();
    globalThis.setInterval = realSetInterval;
    globalThis.clearInterval = realClearInterval;
  }
});

test('store: reset — the disposer path — clears the wait ticker while a run is in flight', async () => {
  const callbacks = new Map();
  let nextId = 1;
  const realSetInterval = globalThis.setInterval;
  const realClearInterval = globalThis.clearInterval;
  globalThis.setInterval = (callback) => {
    const id = nextId;
    nextId += 1;
    callbacks.set(id, callback);
    return id;
  };
  globalThis.clearInterval = (id) => {
    callbacks.delete(id);
  };
  let resolveCheck;
  const pending = new Promise((resolve) => {
    resolveCheck = resolve;
  });
  const fetchStub = installFetch((url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(null, { autoCheck: false }));
    if (url.includes('/check')) return pending;
    throw new Error(`unexpected request: ${url}`);
  });
  try {
    clientStore.resetStore();
    await clientStore.bootstrap();
    const run = clientStore.runCheck();
    assert.equal(callbacks.size, 1, 'the running store owns a wait ticker');
    clientStore.resetStore();
    assert.equal(callbacks.size, 0, 'the disposer reset stops the wait ticker');
    assert.equal(clientStore.getState().phase, 'idle');
    assert.equal(clientStore.getState().report, null);
    resolveCheck(jsonResponse({ ok: false, error: 'cancelled' }, 500));
    await run;
  } finally {
    clientStore.resetStore();
    fetchStub.restore();
    globalThis.setInterval = realSetInterval;
    globalThis.clearInterval = realClearInterval;
  }
});

test('store: dispose/reset erases the report so a new plugin instance starts clean', async () => {
  const first = await mountPanel(snapshotRoute(sampleReport()));
  try {
    await settle();
    assert.ok(first.container.textContent.includes('ripgrep'));
  } finally {
    await first.cleanup();
  }
  const otherReport = { ...sampleReport(), scope: '第二个实例的范围' };
  const second = await mountPanel(snapshotRoute(otherReport));
  try {
    await settle();
    assert.ok(second.container.textContent.includes('第二个实例的范围'));
  } finally {
    await second.cleanup();
  }
});

/* ------------------------------------------------------------ pure helpers -- */

test('view.candidateBelowCurrent: compares version heads only', () => {
  assert.equal(view.candidateBelowCurrent({ current: '2.0.0', latest: '1.5.0' }), true);
  assert.equal(view.candidateBelowCurrent({ current: '1.0.0', latest: '1.2.0' }), false);
  assert.equal(view.candidateBelowCurrent({ current: '1.2.0', latest: '1.2.0' }), false);
  assert.equal(view.candidateBelowCurrent({ current: '1.2.0', latest: '1.2.0-beta' }), false);
  assert.equal(view.candidateBelowCurrent({ current: '1.2', latest: '1.2.0.1' }), false);
  assert.equal(view.candidateBelowCurrent({ current: '1.10.0', latest: '1.9.0' }), true);
  assert.equal(view.candidateBelowCurrent({ current: null, latest: '1.0.0' }), false);
  assert.equal(view.candidateBelowCurrent({}), false);
  assert.equal(view.candidateBelowCurrent(null), false);
});

test('view.statusFor: tools keep v1 semantics, dependencies get the candidate label', () => {
  assert.deepEqual(view.statusFor({ outdated: true, latest: '2.0.0' }, '工具'), ['有可用更新', 'update']);
  assert.deepEqual(view.statusFor({ outdated: null, latest: '2.0.0' }, '工具'), ['目标待核验', 'unknown']);
  assert.deepEqual(view.statusFor({ outdated: true, latest: null }, '工具'), ['有可用更新', 'update']);
  assert.deepEqual(view.statusFor({ outdated: false, latest: null }, '工具'), ['目标待核验', 'unknown']);
  assert.deepEqual(view.statusFor({ outdated: false, latest: '1.0.0' }, '工具'), ['未检出更新', 'steady']);
  assert.deepEqual(view.statusFor({ current: '2.0.0', latest: '1.0.0', outdated: true }, '工具'), ['版本线异常', 'anomaly']);
  assert.deepEqual(view.statusFor(null, '工具'), ['目标待核验', 'unknown']);

  // CONTRACT.md §v2.3: a dependency without `outdated` is a candidate, not an update.
  assert.deepEqual(view.statusFor({ latest: '1.1.0' }, '依赖'), [view.DEP_CANDIDATE_LABEL, 'review']);
  assert.deepEqual(view.statusFor({ outdated: null, latest: '1.1.0' }, '依赖'), [view.DEP_CANDIDATE_LABEL, 'review']);
  assert.deepEqual(view.statusFor({ outdated: true, latest: '1.1.0' }, '依赖'), ['有可用更新', 'update']);
  assert.deepEqual(view.statusFor({ outdated: false, latest: '1.1.0' }, '依赖'), ['未检出更新', 'steady']);
  assert.deepEqual(view.statusFor({}, '依赖'), ['目标待核验', 'unknown']);
});

test('view.recommendationFor: every contract branch maps to its label', () => {
  const base = { outdated: true, latest: '2.0.0' };
  assert.equal(view.recommendationFor({ current: '2.0.0', latest: '1.0.0', outdated: true }, '工具')[0], '暂不建议');
  assert.equal(view.recommendationFor({ outdated: null, latest: '2.0.0' }, '工具')[0], '无法判断');
  assert.equal(view.recommendationFor({ outdated: false, latest: '2.0.0' }, '工具')[0], '无需更新');
  assert.equal(view.recommendationFor({ ...base, impact: { checked: false } }, '工具')[0], '影响待核验');
  assert.equal(view.recommendationFor({ ...base, impact: { checked: true, conflicts: [{ name: 'fd' }] } }, '工具')[0], '暂不建议');
  assert.equal(view.recommendationFor({ ...base, impact: { checked: true, uncertain: [{ name: 'x' }] } }, '工具')[0], '需人工核验');
  assert.equal(view.recommendationFor({ ...base, impact: { checked: true, operational_review: '需要重启服务' } }, '工具')[2], '需要重启服务');
  assert.equal(view.recommendationFor({ ...base, major_jump: true, impact: { checked: true } }, '工具')[0], '需兼容验证');
  assert.equal(view.recommendationFor({ ...base, impact: { checked: true, dependents: [{ name: 'fd' }] } }, '工具')[0], '需兼容验证');
  assert.equal(view.recommendationFor({ ...base, impact: { checked: true, dependents: [{ name: 'fd' }] } }, '依赖')[0], '需人工核验');
  assert.equal(view.recommendationFor({ ...base, impact: { checked: true, scope: '当前 Python 环境' } }, '工具')[0], '建议更新');
  assert.equal(view.recommendationFor({ ...base, impact: { checked: true, scope: '当前 Python 环境', dependents: [{ name: 'x' }] } }, '工具')[0], '建议更新');
  assert.equal(view.recommendationFor({ ...base, impact: { checked: true, scope: 'Homebrew' } }, '工具')[0], '建议更新');
  assert.equal(view.recommendationFor(null, '工具')[0], '无法判断');

  // Dependencies without `outdated`: never "无法判断" while the status says update.
  const dep = (overrides) => ({ latest: '2.0.0', impact: { checked: true, conflicts: [], uncertain: [], dependents: [], indirect: [] }, ...overrides });
  assert.equal(view.recommendationFor(dep({}), '依赖')[0], view.DEP_REVIEW_LABEL);
  assert.equal(view.recommendationFor(dep({ impact: { checked: true, conflicts: [{ name: 'x' }], uncertain: [] } }), '依赖')[0], '暂不建议');
  assert.equal(view.recommendationFor(dep({ impact: { checked: true, conflicts: [], uncertain: [{ name: 'y' }] } }), '依赖')[0], '需人工核验');
  assert.equal(view.recommendationFor(dep({ impact: { checked: false } }), '依赖')[0], '影响待核验');
  assert.equal(view.recommendationFor({ }, '依赖')[0], '无法判断');
});

test('view: dependency status/recommendation pairs are never contradictory', () => {
  const impact = (overrides = {}) => ({ checked: true, conflicts: [], uncertain: [], dependents: [], indirect: [], ...overrides });
  const entries = [
    { name: 'a', current: '1.0.0', latest: '2.0.0', impact: impact() },
    { name: 'b', current: '1.0.0', latest: '2.0.0', impact: impact({ conflicts: [{ name: 'x', requirement: '<2' }] }) },
    { name: 'c', current: '1.0.0', latest: '2.0.0', impact: impact({ uncertain: [{ name: 'y' }] }) },
    { name: 'd', current: '1.0.0', latest: '2.0.0', impact: impact({ checked: false }) },
    { name: 'e', current: '1.0.0', latest: null, outdated: null },
    { name: 'f', current: '1.0.0', latest: '2.0.0', outdated: true, impact: impact() },
    { name: 'g', current: '1.0.0', latest: '2.0.0', outdated: false, impact: impact() },
  ];
  for (const entry of entries) {
    const [status] = view.statusFor(entry, '依赖');
    const [recommendation] = view.recommendationFor(entry, '依赖');
    assert.equal(
      status === '有可用更新' && recommendation === '无法判断',
      false,
      `contradictory pair for ${entry.name}: ${status} + ${recommendation}`,
    );
  }
});

test('view.impactView: checked flag, conflict marking and counts', () => {
  const unchecked = view.impactView({ impact: { checked: false, scope: 'x' } });
  assert.equal(unchecked.checked, false);
  assert.deepEqual(unchecked.entries, []);
  assert.equal(view.impactView({}).checked, false);
  assert.equal(view.impactView(null).checked, false);

  const checked = view.impactView({
    impact: {
      checked: true,
      scope: 'Homebrew 已装依赖',
      dependents: [{ name: 'fd', version: '10.2.0', requirement: '>=14' }],
      indirect: [{ name: 'curl' }],
      uncertain: [{ name: 'pkg-config', requirement: '^0.29', reason: '可选依赖' }],
      conflicts: [{ name: 'fd', requirement: '>=14' }],
    },
  });
  assert.equal(checked.checked, true);
  assert.equal(checked.scope, 'Homebrew 已装依赖');
  assert.deepEqual(checked.counts, { dependents: 1, indirect: 1, uncertain: 1 });
  assert.equal(checked.hasEntries, true);
  assert.equal(checked.entries.length, 3);
  assert.equal(checked.entries[0].tone, 'conflict');
  assert.match(checked.entries[0].text, /与目标版本冲突/);
  assert.equal(checked.entries[1].tone, 'indirect');
  assert.equal(checked.entries[2].tone, 'uncertain');
  assert.match(checked.entries[2].text, /可选依赖/);

  const bare = view.impactView({ impact: { checked: true } });
  assert.equal(bare.hasEntries, false);
  assert.deepEqual(bare.counts, { dependents: 0, indirect: 0, uncertain: 0 });
  assert.equal(bare.scope, null);
});

test('view.groupReport/summarize: fixed order, tool-only counters and the dependency totals', () => {
  assert.deepEqual(view.groupReport(null), []);
  assert.deepEqual(view.groupReport({}), []);
  assert.deepEqual(view.groupReport({ managers: { homebrew: null } }), []);
  assert.deepEqual(view.summarize(undefined).blocks, []);

  const reordered = {
    managers: {
      self_updating: { tools: [{ name: 'a', outdated: true, latest: '2.0.0' }] },
      homebrew: { tools: [{ name: 'b', outdated: true, latest: '2.0.0' }], deps: [{ name: 'c', latest: '1.0.0' }] },
      npm_global: { tools: [] },
    },
  };
  const blocks = view.groupReport(reordered);
  assert.deepEqual(blocks.map((block) => block.key), ['homebrew', 'self_updating']);
  assert.equal(blocks[0].tools.length, 1);
  assert.equal(blocks[0].deps.length, 1);
  assert.equal(blocks[0].updateCount, 1);

  const counts = view.summarize(reordered);
  assert.equal(counts.toolCount, 2);
  assert.equal(counts.updateCount, 2);
  assert.equal(counts.unknownCount, 0);
  assert.equal(counts.recommendedCount, 0, 'an unchecked impact can never be a recommendation');
  assert.equal(counts.reviewCount, 2);
  assert.equal(counts.depCount, 1);
  assert.equal(counts.conflictCount, 0);
  assert.equal(counts.uncertainCount, 0);
  const blockSum = blocks.reduce((total, block) => total + block.updateCount, 0);
  assert.equal(blockSum, counts.updateCount, 'per-block badges must sum to the summary counter');

  const risky = view.summarize({
    managers: {
      homebrew: {
        tools: [],
        deps: [
          { name: 'x', latest: '2.0.0', impact: { checked: true, conflicts: [{ name: 'a' }], uncertain: [] } },
          { name: 'y', latest: '2.0.0', impact: { checked: true, conflicts: [], uncertain: [{ name: 'b' }] } },
          { name: 'z', latest: '2.0.0', impact: { checked: true, conflicts: [], uncertain: [] } },
        ],
      },
    },
  });
  assert.equal(risky.depCount, 3);
  assert.equal(risky.conflictCount, 1);
  assert.equal(risky.uncertainCount, 1);

  const junk = view.summarize({ managers: { homebrew: { tools: [null, 1, 'x'], deps: {} } } });
  assert.equal(junk.toolCount, 3);
  assert.equal(junk.unknownCount, 3);
  assert.equal(junk.blocks[0].deps.length, 0);
});

test('view: timestamp, duration, scope, skipped and relative-time formatting', () => {
  assert.equal(view.formatTimestamp(null), '时间未知');
  assert.equal(view.formatTimestamp(''), '时间未知');
  assert.equal(view.formatTimestamp('not-a-date'), '时间未知');
  assert.notEqual(view.formatTimestamp('2026-10-13T07:30:00.000Z'), '时间未知');

  assert.equal(view.formatDuration(null), '耗时未知');
  assert.equal(view.formatDuration(-1), '耗时未知');
  assert.equal(view.formatDuration(0), '0 毫秒');
  assert.equal(view.formatDuration(999), '999 毫秒');
  assert.equal(view.formatDuration(1000), '1.0 秒');
  assert.equal(view.formatDuration(12345), '12.3 秒');
  assert.equal(view.formatDuration(65000), '1 分 5 秒');

  assert.equal(view.formatScope({ scope: '全局' }), '全局');
  assert.equal(view.formatScope({}), '未标注');
  assert.equal(view.formatScope(null), '未标注');

  assert.deepEqual(view.skippedChecks({ skipped: ['a', '', 3, null, 'b'] }), ['a', 'b']);
  assert.deepEqual(view.skippedChecks({}), []);
  assert.deepEqual(view.skippedChecks(null), []);

  const now = Date.parse('2026-11-06T12:00:00.000Z');
  assert.equal(view.relativeTime(null, now), '时间未知');
  assert.equal(view.relativeTime('not-a-date', now), '时间未知');
  assert.equal(view.relativeTime('2026-11-06T11:59:40.000Z', now), '刚刚');
  assert.equal(view.relativeTime('2026-11-06T11:55:00.000Z', now), '5 分钟前');
  assert.equal(view.relativeTime('2026-11-06T09:00:00.000Z', now), '3 小时前');
  assert.equal(view.relativeTime('2026-11-04T12:00:00.000Z', now), '2 天前');
  assert.equal(view.relativeTime('2026-11-06T12:00:10.000Z', now), '刚刚', 'future timestamps clamp to 刚刚');

  assert.equal(view.timestampAgeMs(null, now), null);
  assert.equal(view.timestampAgeMs('not-a-date', now), null);
  assert.equal(view.timestampAgeMs('2026-11-06T11:00:00.000Z', now), 60 * 60 * 1000);
  assert.equal(view.isStale(1000, 500), true);
  assert.equal(view.isStale(500, 1000), false);
  assert.equal(view.isStale(null, 1000), false);
  assert.equal(view.isStale(1000, null), false);
});

test('view: declared schema constants match the contract', () => {
  assert.deepEqual(view.MANAGERS.map((manager) => manager.key), [
    'homebrew', 'npm_global', 'python_pip', 'rust_bun_uv', 'self_updating',
  ]);
  assert.deepEqual(view.SUMMARY_FIELDS.map(([field, label]) => [field, label]), [
    ['toolCount', '已发现工具'],
    ['updateCount', '有可用更新'],
    ['recommendedCount', '建议更新'],
    ['reviewCount', '需核验或暂缓'],
    ['unknownCount', '目标待核验'],
  ]);
  assert.deepEqual(view.DEP_RISK_FIELDS.map(([field, label]) => [field, label]), [
    ['conflictCount', '依赖冲突'],
    ['uncertainCount', '依赖待核验'],
  ]);
  assert.equal(view.modeLabel('full'), '全量档');
  assert.equal(view.modeLabel('fast'), '快速档');
  assert.equal(view.modeLabel(undefined), null);
  assert.equal(view.modeCaveat('full'), null);
  assert.match(view.modeCaveat('fast'), /未比对最新版本/);
});

test('view: the panel is null-tolerant for every sample entry shape', () => {
  for (const item of [null, undefined, {}, 0, '', { impact: null }, { latest: '' }, { current: 5, latest: null }]) {
    assert.doesNotThrow(() => {
      view.statusFor(item, '工具');
      view.statusFor(item, '依赖');
      view.recommendationFor(item, '工具');
      view.recommendationFor(item, '依赖');
      view.impactView(item);
      view.candidateBelowCurrent(item);
    });
  }
});

/* --------------------------------------------------------- Host error codes -- */

test('api.failureMessage: the Host short-code table maps to readable copy', () => {
  assert.match(api.failureMessage(403, 'forbidden'), /未获得本机授权/);
  assert.match(api.failureMessage(405, 'method'), /不接受该请求方法/);
  assert.match(api.failureMessage(404, 'not-found'), /Host 半体可能没有加载/);
  assert.match(api.failureMessage(409, 'busy'), /已有一次诊断正在进行中/);
  assert.match(api.failureMessage(500, 'cancelled'), /诊断已取消/);
  assert.match(api.failureMessage(500, 'timeout'), /诊断超时/);
  assert.match(api.failureMessage(500, 'output-too-large'), /安全上限/);
  assert.match(api.failureMessage(500, 'invalid-json'), /不是合法 JSON/);
  assert.match(api.failureMessage(500, 'spawn-error'), /无法启动诊断子进程/);
  assert.match(api.failureMessage(500, 'exit-3'), /退出码 3/);
  assert.match(api.failureMessage(500, 'signal-SIGTERM'), /信号 SIGTERM/);

  assert.equal(api.failureMessage(500, 'totally-new-code'), '诊断失败：totally-new-code');
  assert.match(api.failureMessage(500, null), /内部错误/);
  assert.match(api.failureMessage(403, null), /未获得本机授权/);
  assert.match(api.failureMessage(418, null), /HTTP 418/);
  assert.match(api.failureMessage(0, null), /诊断请求失败/);
});

test('api.checkStatus: rejects a missing/non-object report and surfaces the v2 metadata', async () => {
  for (const report of [null, undefined, 'nope', 42, [], true]) {
    await assert.rejects(
      () => api.checkStatus({ fetch: async () => jsonResponse({ ok: true, report, checkedAt: null }) }),
      (error) => {
        assert.equal(error.code, 'malformed');
        assert.match(error.message, /无法识别/);
        return true;
      },
    );
  }
  const ok = await api.checkStatus({
    fetch: async () => jsonResponse({ ok: true, report: { managers: {} }, checkedAt: '2026-10-13T07:31:02.000Z', mode: 'full', elapsedMs: 70000, cache: 'fresh', shared: true }),
  });
  assert.deepEqual(ok.report, { managers: {} });
  assert.equal(ok.checkedAt, '2026-10-13T07:31:02.000Z');
  assert.equal(ok.mode, 'full');
  assert.equal(ok.elapsedMs, 70000);
  assert.equal(ok.cache, 'fresh');
  assert.equal(ok.shared, true);

  const attached = await api.checkStatus({ fetch: async () => jsonResponse({ ok: true, report: {}, cache: 'attached' }) });
  assert.equal(attached.cache, 'attached');
  assert.equal(attached.mode, null);
  assert.equal(attached.elapsedMs, null);
});

test('api.checkStatus: encodes the v2 mode/force flags in the request URL', async () => {
  const seen = [];
  const fetchImpl = async (url) => {
    seen.push(url);
    return jsonResponse({ ok: true, report: {} });
  };
  await api.checkStatus({ fetch: fetchImpl });
  assert.equal(seen[0], '/api/cli-doctor/check');
  await api.checkStatus({ fetch: fetchImpl, mode: 'full', force: 1 });
  assert.equal(seen[1], '/api/cli-doctor/check?mode=full&force=1');
  await api.checkStatus({ fetch: fetchImpl, mode: 'fast', force: 0 });
  assert.equal(seen[2], '/api/cli-doctor/check?mode=fast&force=0');
  await api.checkStatus({ fetch: fetchImpl, mode: 'weird' });
  assert.equal(seen[3], '/api/cli-doctor/check');
});

test('api.checkStatus: host codes surface on the error object, including cancelled', async () => {
  for (const [status, code, pattern] of [[500, 'timeout', /诊断超时/], [409, 'busy', /已有一次诊断正在进行中/], [500, 'exit-7', /退出码 7/], [500, 'cancelled', /诊断已取消/]]) {
    await assert.rejects(
      () => api.checkStatus({ fetch: async () => jsonResponse({ ok: false, error: code }, status) }),
      (error) => {
        assert.equal(error.hostCode, code);
        assert.equal(error.status, status);
        assert.match(error.message, pattern);
        return true;
      },
    );
  }
  await assert.rejects(
    () => api.checkStatus({ fetch: async () => jsonResponse({ ok: false, error: 'cancelled' }) }),
    (error) => {
      assert.equal(error.code, 'cancelled');
      return true;
    },
  );
  await assert.rejects(
    () => api.checkStatus({ fetch: async () => { throw new Error('offline'); } }),
    (error) => {
      assert.equal(error.code, 'network');
      assert.match(error.message, /无法连接诊断服务/);
      return true;
    },
  );
  const aborted = new Error('aborted');
  aborted.name = 'AbortError';
  await assert.rejects(
    () => api.checkStatus({ fetch: async () => { throw aborted; } }),
    (error) => error.name === 'AbortError',
  );
});

test('api.fetchHealth: never throws, tolerates junk and missing fields', async () => {
  assert.deepEqual(
    await api.fetchHealth({ fetch: async () => jsonResponse({ ok: true, version: '9.9.9', busy: true }) }),
    { ok: true, version: '9.9.9', busy: true },
  );
  assert.deepEqual(
    await api.fetchHealth({ fetch: async () => jsonResponse({ ok: true }) }),
    { ok: true, version: null, busy: false },
  );
  assert.equal(await api.fetchHealth({ fetch: async () => { throw new Error('down'); } }), null);
  assert.equal(await api.fetchHealth({ fetch: async () => jsonResponse(null, 500) }), null);
  assert.equal(await api.fetchHealth({ fetch: async () => ({ ok: true, status: 200, json: async () => { throw new Error('bad json'); } }) }), null);
});

test('api.fetchSnapshot: parses the v2 envelope, never throws and tolerates a null snapshot', async () => {
  const seen = [];
  const ok = await api.fetchSnapshot({
    fetch: async (url) => {
      seen.push(url);
      return jsonResponse({
        ok: true,
        snapshot: { checkedAt: '2026-10-13T07:31:02.000Z', mode: 'full', elapsedMs: 1000, ageMs: 5000, stale: false, report: { managers: {} } },
        busy: true,
        cache: { ttlMs: 43200000, autoCheck: false },
      });
    },
  });
  assert.equal(seen[0], '/api/cli-doctor/snapshot?full=1');
  assert.equal(ok.snapshot.mode, 'full');
  assert.equal(ok.busy, true);
  assert.deepEqual(ok.cache, { ttlMs: 43200000, autoCheck: false });

  const empty = await api.fetchSnapshot({ fetch: async () => jsonResponse({ ok: true, snapshot: null, busy: false, cache: { ttlMs: 1, autoCheck: true } }) });
  assert.equal(empty.snapshot, null);
  assert.deepEqual(empty.cache, { ttlMs: 1, autoCheck: true });

  assert.equal(await api.fetchSnapshot({ fetch: async () => jsonResponse({ ok: false, error: 'forbidden' }, 403) }), null);
  assert.equal(await api.fetchSnapshot({ fetch: async () => { throw new Error('down'); } }), null);
  assert.equal(await api.fetchSnapshot({ fetch: async () => jsonResponse(null) }), null);
});

test('api.fetchStatus: parses the running diagnosis and never throws', async () => {
  const status = await api.fetchStatus({
    fetch: async () => jsonResponse({
      ok: true,
      busy: true,
      running: { startedAt: '2026-10-13T07:30:00.000Z', elapsedMs: 65000, mode: 'full', waiters: 2 },
      lastCheck: { checkedAt: '2026-10-13T06:00:00.000Z', mode: 'full', ageMs: 5400000 },
      cache: { ttlMs: 43200000 },
    }),
  });
  assert.equal(status.busy, true);
  assert.equal(status.running.elapsedMs, 65000);
  assert.equal(status.lastCheck.mode, 'full');
  assert.equal(await api.fetchStatus({ fetch: async () => { throw new Error('down'); } }), null);
  assert.equal(await api.fetchStatus({ fetch: async () => jsonResponse({ ok: false, error: 'forbidden' }, 403) }), null);
  assert.deepEqual(
    await api.fetchStatus({ fetch: async () => jsonResponse({ ok: true }) }),
    { busy: false, running: null, lastCheck: null, cache: null },
  );
});

test('api.cancelCheck: posts to the cancel route and maps failures', async () => {
  const seen = [];
  const ok = await api.cancelCheck({ fetch: async (url, init) => { seen.push({ url, init }); return jsonResponse({ ok: true, cancelled: true }); } });
  assert.equal(ok.cancelled, true);
  assert.equal(seen[0].url, '/api/cli-doctor/check/cancel');
  assert.equal(seen[0].init.method, 'POST');

  const nothing = await api.cancelCheck({ fetch: async () => jsonResponse({ ok: true, cancelled: false }) });
  assert.equal(nothing.cancelled, false);

  await assert.rejects(
    () => api.cancelCheck({ fetch: async () => jsonResponse({ ok: false, error: 'not-found' }, 404) }),
    (error) => {
      assert.equal(error.code, 'host');
      assert.equal(error.hostCode, 'not-found');
      return true;
    },
  );
  await assert.rejects(
    () => api.cancelCheck({ fetch: async () => { throw new Error('offline'); } }),
    (error) => error.code === 'network',
  );
  await assert.rejects(
    () => api.cancelCheck({ fetch: async () => ({ ok: true, status: 200, json: async () => null }) }),
    (error) => error.code === 'malformed',
  );
});

/* --------------------------------------------------- report export (§v2.8) -- */

/** A report with one entry per interesting export branch. */
function reportFixture() {
  const report = filterReport();
  report.skipped = ['winget（当前系统不适用）'];
  report.managers.homebrew.tools[0].note = '本次只读检查提示';
  report.managers.homebrew.deps.push({
    name: 'dep-uncertain',
    current: '1.0.0',
    latest: '1.1.0',
    impact: {
      checked: true, scope: 'Homebrew 依赖', dependents: [], conflicts: [],
      uncertain: [{ name: 'q', requirement: '>=1', reason: '可选 extra' }], indirect: [],
    },
  });
  return report;
}

test('report.buildJsonReport: round-trips the exact report with two-space indentation', () => {
  const report = reportFixture();
  const json = clientReport.buildJsonReport(report);
  assert.deepEqual(JSON.parse(json), report);
  assert.match(json, /\n  "generated_at"/, 'the JSON export must be indented');
  assert.equal(clientReport.buildJsonReport(null), 'null');
});

test('report.buildMarkdownReport: carries every required section and field', () => {
  const fixture = reportFixture();
  const markdown = clientReport.buildMarkdownReport(fixture, {
    pluginVersion: '0.3.0',
    checkedAt: '2026-10-13T07:31:02.000Z',
    mode: 'full',
    elapsedMs: 12345,
    stale: false,
    now: Date.parse('2026-10-13T07:32:00.000Z'),
  });

  // Title + basic info (CONTRACT.md §v2.8).
  assert.ok(markdown.startsWith('# CLI Doctor 诊断报告'));
  for (const expected of [
    '## 基本信息', '插件版本：0.3.0', '生成时间：', '检查时间：', '检查模式：全量档',
    '耗时：12.3 秒', '检查范围：筛选范围', '数据状态：有效',
  ]) {
    assert.ok(markdown.includes(expected), `markdown must contain "${expected}"`);
  }

  // Summary counters incl. dependency risk.
  assert.ok(markdown.includes('## 汇总计数'));
  assert.ok(markdown.includes('| 已发现工具 | 6 |'));
  assert.ok(markdown.includes('| 依赖包 | 2 |'));
  assert.ok(markdown.includes('| 依赖冲突 | 1 |'));
  assert.ok(markdown.includes('| 依赖待核验 | 1 |'));

  // Actionable tool details per ecosystem.
  assert.ok(markdown.includes('## 可行动工具明细'));
  assert.ok(markdown.includes('### Homebrew'));
  assert.ok(markdown.includes('#### up-recommended'));
  for (const expected of [
    '- 当前版本：1.0.0', '- 目标版本：1.1.0', '- 状态：有可用更新', '- 建议：建议更新',
    '- 升级命令（本插件不执行，仅供人工核对）：`brew upgrade up-recommended`',
    '- 依赖影响：直接依赖 0 个 · 间接依赖 0 个 · 待核验 0 项；范围：Homebrew 依赖。',
    '- 备注：本次只读检查提示',
  ]) {
    assert.ok(markdown.includes(expected), `markdown must contain "${expected}"`);
  }

  // Dependency conflicts / uncertain details.
  assert.ok(markdown.includes('## 依赖冲突与待核验'));
  assert.ok(markdown.includes('### 依赖冲突（1 条）'));
  assert.ok(markdown.includes('- dep-conflict（1.0.0 → 2.0.0）：z · <2'));
  assert.ok(markdown.includes('### 依赖待核验（1 条）'));
  assert.ok(markdown.includes('- dep-uncertain（1.0.0 → 1.1.0）：q · >=1 · 可选 extra'));

  // Up-to-date names live in their own section, not in the actionable details.
  assert.ok(markdown.includes('## 已是最新工具'));
  const actionableSection = markdown.slice(markdown.indexOf('## 可行动工具明细'), markdown.indexOf('## 依赖冲突与待核验'));
  assert.ok(actionableSection.includes('up-steady') === false, 'steady tools must not be listed as actionable');
  assert.ok(markdown.includes('up-steady'), 'steady tools must be listed in the up-to-date section');

  // Skipped / degraded, semantics, read-only policy, data source.
  assert.ok(markdown.includes('## 未检查项与降级说明'));
  assert.ok(markdown.includes('未检查：winget（当前系统不适用）'));
  assert.ok(markdown.includes('## 状态与建议语义'));
  assert.ok(markdown.includes('候选更新 · 待核验'));
  assert.ok(markdown.includes('## 只读说明'));
  assert.ok(markdown.includes('不执行、也不代为执行任何升级动作'));
  assert.ok(markdown.includes('## 数据来源'));
  assert.ok(markdown.includes('check.js --json --no-update'));

  // No execution instruction or "just run this" inducement may appear.
  assert.equal(/请运行|请执行|立即升级|现在就升级|交给 Agent/.test(markdown), false);
});

test('report.buildMarkdownReport: marks fast-mode and stale data explicitly', () => {
  const markdown = clientReport.buildMarkdownReport(reportFixture(), {
    pluginVersion: null, checkedAt: null, mode: 'fast', elapsedMs: null, stale: true,
    now: Date.parse('2026-10-13T07:32:00.000Z'),
  });
  assert.ok(markdown.includes('检查模式：快速档'));
  assert.ok(markdown.includes('未比对最新版本'));
  assert.ok(markdown.includes('数据状态：已过期'));
});

test('report.buildMarkdownReport: tolerates an empty or malformed report', () => {
  for (const report of [null, undefined, {}, { managers: null }, { managers: { homebrew: { tools: [null, 42, 'x'], deps: 'nope' } } }]) {
    const markdown = clientReport.buildMarkdownReport(report);
    assert.equal(typeof markdown, 'string');
    assert.ok(markdown.includes('# CLI Doctor 诊断报告'));
    assert.ok(markdown.includes('## 只读说明'));
  }
  const empty = clientReport.buildMarkdownReport({});
  assert.ok(empty.includes('| 已发现工具 | 0 |'));
  assert.ok(empty.includes('本次未发现需要处理的可行动工具'));
  assert.ok(empty.includes('未发现依赖冲突'));
  assert.ok(empty.includes('未发现已是最新的工具'));
});

/* ------------------------------------------------------- clipboard (§v2.8) -- */

test('clipboard.copyText: success, unavailable and failure never throw', async () => {
  const copied = [];
  const ok = await clientClipboard.copyText('# report', { clipboard: { writeText: async (value) => copied.push(value) } });
  assert.deepEqual(ok, { ok: true, reason: null, message: null });
  assert.deepEqual(copied, ['# report']);

  assert.deepEqual(await clientClipboard.copyText('x', { clipboard: null }), { ok: false, reason: 'unavailable', message: null });
  assert.deepEqual(await clientClipboard.copyText('x', { clipboard: {} }), { ok: false, reason: 'unavailable', message: null });

  const failed = await clientClipboard.copyText('x', { clipboard: { writeText: async () => { throw new Error('denied'); } } });
  assert.equal(failed.ok, false);
  assert.equal(failed.reason, 'failed');
  assert.equal(failed.message, 'denied');

  assert.equal(clientClipboard.COPY_FEEDBACK_MS, 2000);
});

test('clipboard.copyText: stringifies non-string input and treats null as empty', async () => {
  const copied = [];
  const seam = { clipboard: { writeText: async (value) => copied.push(value) } };
  await clientClipboard.copyText(42, seam);
  await clientClipboard.copyText(null, seam);
  assert.deepEqual(copied, ['42', '']);
});

/* --------------------------------------------- panel copy actions (§v2.8) -- */

test('panel: copying the Markdown report writes it to the clipboard and confirms with aria-live', async () => {
  const copied = [];
  const clipboardStub = installClipboard({ writeText: async (value) => copied.push(value) });
  const panel = await mountPanel(snapshotRoute(reportFixture()));
  try {
    await settle();
    const before = panel.fetchStub.calls.length;
    const markdownButton = buttonByText(panel.container, '复制报告');
    assert.ok(markdownButton, 'the primary copy action must be discoverable');
    assert.match(markdownButton.getAttribute('aria-label'), /Markdown/);
    await act(async () => {
      markdownButton.click();
    });
    await settle(2);

    assert.equal(copied.length, 1, 'one click performs exactly one clipboard write');
    assert.ok(copied[0].startsWith('# CLI Doctor 诊断报告'));
    assert.ok(copied[0].includes('## 汇总计数'));
    assert.ok(copied[0].includes('## 可行动工具明细'));
    assert.ok(copied[0].includes('## 只读说明'));
    assert.equal(panel.fetchStub.calls.length, before, 'copying must not trigger a request');
    assert.ok(panel.container.textContent.includes('up-recommended'), 'the report is unchanged by copying');

    const feedback = panel.container.querySelector('[data-dsh-cli-doctor-copy-feedback]');
    assert.ok(feedback, 'the copy feedback must be announced');
    assert.equal(feedback.getAttribute('aria-live'), 'polite');
    assert.match(feedback.textContent, /已复制/);
  } finally {
    await panel.cleanup();
    clipboardStub.restore();
  }
});

test('panel: copying the raw JSON report writes the untouched report', async () => {
  const copied = [];
  const clipboardStub = installClipboard({ writeText: async (value) => copied.push(value) });
  const panel = await mountPanel(snapshotRoute(reportFixture()));
  try {
    await settle();
    const jsonButton = buttonByText(panel.container, '复制原始 JSON');
    assert.ok(jsonButton, 'the secondary copy action must be discoverable');
    assert.match(jsonButton.getAttribute('aria-label'), /JSON/);
    await act(async () => {
      jsonButton.click();
    });
    await settle(2);
    assert.equal(copied.length, 1);
    assert.deepEqual(JSON.parse(copied[0]), reportFixture());
  } finally {
    await panel.cleanup();
    clipboardStub.restore();
  }
});

test('panel: a failing clipboard falls back to a read-only textarea', async () => {
  const clipboardStub = installClipboard({ writeText: async () => { throw new Error('clipboard-denied'); } });
  const panel = await mountPanel(snapshotRoute(reportFixture()));
  try {
    await settle();
    const styleTagsBefore = document.querySelectorAll('style').length;
    await act(async () => {
      buttonByText(panel.container, '复制报告').click();
    });
    await settle(2);

    const textarea = panel.container.querySelector('textarea');
    assert.ok(textarea, 'the failed copy path must render a manual-copy textarea');
    assert.equal(textarea.readOnly, true, 'the fallback textarea is read-only');
    assert.ok(textarea.value.startsWith('# CLI Doctor 诊断报告'));
    assert.ok(panel.container.textContent.includes('手动复制'));
    assert.match(panel.container.textContent, /剪贴板写入失败/);
    assert.match(panel.container.textContent, /clipboard-denied/);
    assert.equal(document.querySelectorAll('style').length, styleTagsBefore, 'the fallback must not inject style tags');

    await act(async () => {
      buttonByText(panel.container, '关闭').click();
    });
    await flush();
    assert.equal(panel.container.querySelector('textarea'), null, 'the fallback panel can be dismissed');
  } finally {
    await panel.cleanup();
    clipboardStub.restore();
  }
});

test('panel: an unavailable clipboard also falls back to the textarea', async () => {
  const clipboardStub = installClipboard(null);
  const panel = await mountPanel(snapshotRoute(reportFixture()));
  try {
    await settle();
    await act(async () => {
      buttonByText(panel.container, '复制原始 JSON').click();
    });
    await settle(2);
    const textarea = panel.container.querySelector('textarea');
    assert.ok(textarea);
    assert.deepEqual(JSON.parse(textarea.value), reportFixture());
    assert.match(panel.container.textContent, /不支持剪贴板/);
  } finally {
    await panel.cleanup();
    clipboardStub.restore();
  }
});

test('panel: the 已复制 feedback clears after the 2 s window', async () => {
  const clipboardStub = installClipboard({ writeText: async () => {} });
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    await act(async () => {
      buttonByText(panel.container, '复制报告').click();
    });
    await settle(2);
    const findFeedback = () => panel.container.querySelector('[data-dsh-cli-doctor-copy-feedback]');
    assert.ok(findFeedback(), 'feedback appears right after copying');
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, clientClipboard.COPY_FEEDBACK_MS + 150));
    });
    assert.equal(findFeedback(), null, 'the feedback clears after the window');
  } finally {
    await panel.cleanup();
    clipboardStub.restore();
  }
});

/* ------------------------------------------ summary-card filter (§v2.8) --- */

test('view.toolMatchesSummaryFilter: every counter equals the matching tool count', () => {
  const fixtures = [filterReport(), sampleReport()];
  for (const fixture of fixtures) {
    const counts = view.summarize(fixture);
    const tools = view.groupReport(fixture).flatMap((block) => block.tools);
    for (const field of ['toolCount', 'updateCount', 'recommendedCount', 'reviewCount', 'unknownCount']) {
      const matched = tools.filter((tool) => view.toolMatchesSummaryFilter(tool, field)).length;
      assert.equal(matched, counts[field], `${field} count must equal the filtered tool count`);
    }
    const blockUpdateSum = view.groupReport(fixture).reduce((total, block) => total + block.updateCount, 0);
    assert.equal(blockUpdateSum, counts.updateCount, 'block badges reuse the same predicate');
  }
  assert.equal(view.toolMatchesSummaryFilter(null, 'toolCount'), true);
  assert.equal(view.toolMatchesSummaryFilter(null, 'updateCount'), false);
});

test('panel: clicking 「有可用更新」 filters the tool cards to the counted tools', async () => {
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    assert.equal(panel.container.querySelectorAll('article').length, 7, '6 tools + 1 dependency card before filtering');
    await act(async () => {
      summaryButton(panel.container, '有可用更新').click();
    });
    await settle(2);

    const expected = ['up-recommended', 'up-review', 'npm-recommended'].sort();
    assert.deepEqual(toolCardNames(panel.container).sort(), expected);
    const fixtureTools = Object.values(filterReport().managers).flatMap((manager) => manager.tools);
    for (const name of toolCardNames(panel.container)) {
      const tool = fixtureTools.find((entry) => entry.name === name);
      assert.ok(tool && view.toolMatchesSummaryFilter(tool, 'updateCount'), `${name} must match the filter`);
    }

    const active = summaryButton(panel.container, '有可用更新');
    assert.equal(active.getAttribute('aria-pressed'), 'true');
    assert.equal(summaryButton(panel.container, '已发现工具').getAttribute('aria-pressed'), 'false');
    assert.equal(summaryButton(panel.container, '建议更新').getAttribute('aria-pressed'), 'false');

    const text = panel.container.textContent;
    assert.equal(text.includes('依赖包类 · 查看'), false, 'the dependency layer is hidden while filtering');
    assert.match(text, /依赖层已隐藏/);
    assert.match(text, /匹配 2 \/ 共 5 个工具/, 'homebrew block shows matched/total');
    assert.match(text, /匹配 1 \/ 共 1 个工具/, 'npm block shows matched/total');
    assert.ok(buttonByText(panel.container, '清除筛选'), 'a clear action is offered');
    assert.equal(summaryValue(panel.container, '已发现工具'), '6', 'summary numbers stay global');
    assert.equal(summaryValue(panel.container, '有可用更新'), '3');
  } finally {
    await panel.cleanup();
  }
});

test('panel: clicking the active card again clears the filter', async () => {
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    await act(async () => {
      summaryButton(panel.container, '建议更新').click();
    });
    await settle(1);
    assert.deepEqual(toolCardNames(panel.container).sort(), ['npm-recommended', 'up-recommended'].sort());

    await act(async () => {
      summaryButton(panel.container, '建议更新').click();
    });
    await settle(1);
    assert.equal(panel.container.querySelectorAll('article').length, 7);
    assert.ok(panel.container.textContent.includes('依赖包类 · 查看 1 个依赖'));
    assert.equal(summaryButton(panel.container, '建议更新').getAttribute('aria-pressed'), 'false');
    assert.equal(summaryButton(panel.container, '已发现工具').getAttribute('aria-pressed'), 'true');
  } finally {
    await panel.cleanup();
  }
});

test('panel: 「已发现工具」 and 「清除筛选」 both clear an active filter', async () => {
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    await act(async () => {
      summaryButton(panel.container, '需核验或暂缓').click();
    });
    await settle(1);
    assert.deepEqual(toolCardNames(panel.container).sort(), ['up-blocked', 'up-review'].sort());

    await act(async () => {
      summaryButton(panel.container, '已发现工具').click();
    });
    await settle(1);
    assert.equal(panel.container.querySelectorAll('article').length, 7);

    await act(async () => {
      summaryButton(panel.container, '目标待核验').click();
    });
    await settle(1);
    assert.deepEqual(toolCardNames(panel.container).sort(), ['up-blocked', 'up-unknown'].sort());

    await act(async () => {
      buttonByText(panel.container, '清除筛选').click();
    });
    await settle(1);
    assert.equal(panel.container.querySelectorAll('article').length, 7);
    assert.equal(summaryButton(panel.container, '目标待核验').getAttribute('aria-pressed'), 'false');
  } finally {
    await panel.cleanup();
  }
});

test('panel: a filter with no matches shows an empty state with a clear action', async () => {
  const report = {
    generated_at: '2026-10-13T07:30:00.000Z',
    scope: '筛空范围',
    elapsed_ms: 1000,
    skipped: [],
    managers: {
      homebrew: {
        tools: [
          {
            name: 'only-steady', current: '1.0.0', latest: '1.0.0', outdated: false,
            impact: { checked: true, scope: 'x', dependents: [], conflicts: [], uncertain: [], indirect: [] },
          },
        ],
        deps: [],
      },
    },
  };
  const panel = await mountPanel(snapshotRoute(report));
  try {
    await settle();
    await act(async () => {
      summaryButton(panel.container, '建议更新').click();
    });
    await settle(1);
    assert.match(panel.container.textContent, /没有符合「建议更新」筛选的工具/);
    assert.equal(panel.container.querySelectorAll('article').length, 0);
    await act(async () => {
      buttonByText(panel.container, '清除筛选').click();
    });
    await settle(1);
    assert.deepEqual(toolCardNames(panel.container), ['only-steady']);
  } finally {
    await panel.cleanup();
  }
});

test('panel: the filter survives a remount and resets on dispose', async () => {
  const first = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    await act(async () => {
      summaryButton(first.container, '目标待核验').click();
    });
    await settle(1);
    assert.deepEqual(toolCardNames(first.container).sort(), ['up-blocked', 'up-unknown'].sort());

    await first.mounted.unmount();
    const remounted = await mount(React.createElement(first.registerCalls[1].component));
    try {
      await settle(2);
      assert.equal(summaryButton(remounted.container, '目标待核验').getAttribute('aria-pressed'), 'true');
      assert.deepEqual(toolCardNames(remounted.container).sort(), ['up-blocked', 'up-unknown'].sort());
    } finally {
      await remounted.unmount();
    }
    first.mounted.unmount = async () => {};
  } finally {
    await first.cleanup();
  }

  const second = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    assert.equal(summaryButton(second.container, '已发现工具').getAttribute('aria-pressed'), 'true');
    assert.equal(second.container.querySelectorAll('article').length, 7, 'dispose/reset clears the filter');
  } finally {
    await second.cleanup();
  }
});

test('panel: the active summary card uses theme tokens for its selected state', async () => {
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    await act(async () => {
      summaryButton(panel.container, '建议更新').click();
    });
    await settle(1);
    const active = summaryButton(panel.container, '建议更新');
    assert.match(active.style.border, /var\(--dsw-alias-brand-primary,/);
    assert.match(active.style.color, /var\(--dsw-alias-brand-primary,/);
    assert.equal(/^#[0-9a-f]{6}$/i.test(active.style.color.trim()), false, 'no bare hardcoded colour');
    const inactive = summaryButton(panel.container, '有可用更新');
    assert.equal(inactive.style.background, 'transparent');
  } finally {
    await panel.cleanup();
  }
});

test('panel: dependency risk stays global while the tool list is filtered', async () => {
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    await act(async () => {
      summaryButton(panel.container, '有可用更新').click();
    });
    await settle(1);
    assert.equal(summaryValue(panel.container, '依赖冲突'), '1', 'dependency risk cells remain visible');
    assert.equal(panel.container.textContent.includes('依赖包类 · 查看'), false);
  } finally {
    await panel.cleanup();
  }
});

/* ------------------------------------------------ degraded visibility (v2.9) -- */

test('view.normalizeDegraded: tolerates malformed entries and deduplicates', () => {
  assert.deepEqual(view.normalizeDegraded(null), []);
  assert.deepEqual(view.normalizeDegraded(undefined), []);
  assert.deepEqual(view.normalizeDegraded('nope'), []);
  assert.deepEqual(view.normalizeDegraded({ manager: 'python_pip' }), []);

  const stringEntry = view.normalizeDegraded(['Python/pip: 索引不可达，未核对最新版本']);
  assert.equal(stringEntry.length, 1);
  assert.equal(stringEntry[0].reason, 'skipped');
  assert.equal(stringEntry[0].reasonLabel, '跳过检查');
  assert.equal(stringEntry[0].detail, 'Python/pip: 索引不可达，未核对最新版本');

  const entries = view.normalizeDegraded([
    null,
    42,
    { manager: 'python_pip', reason: 'latest-unchecked', detail: '主源与镜像均超时' },
    { manager: 'python_pip', reason: 'latest-unchecked', detail: '主源与镜像均超时' },
    { manager: 'python_pip', reason: 'weird-reason' },
    {},
  ]);
  assert.equal(entries.length, 3);
  assert.deepEqual(entries[0], {
    manager: 'python_pip',
    reason: 'latest-unchecked',
    reasonLabel: '未联网核对最新版本',
    detail: '主源与镜像均超时',
  });
  assert.equal(entries[1].reasonLabel, 'weird-reason', 'unknown reason codes are shown verbatim');
  assert.equal(entries[2].reasonLabel, '未完成核对', 'torn entries degrade to a readable label');
});

test('view.degradedManagerLabel / degradedManagerMatches: tolerant ecosystem aliases', () => {
  assert.equal(view.degradedManagerLabel('python_pip'), 'Python / pip');
  assert.equal(view.degradedManagerLabel('Python/pip'), 'Python / pip');
  assert.equal(view.degradedManagerLabel('npm_global'), 'npm 全局');
  assert.equal(view.degradedManagerLabel('npm 全局'), 'npm 全局');
  assert.equal(view.degradedManagerLabel('unknown'), '未知生态');
  assert.equal(view.degradedManagerLabel(null), '未知生态');

  assert.equal(view.degradedManagerMatches('python_pip', 'python_pip'), true);
  assert.equal(view.degradedManagerMatches('Python/pip', 'python_pip'), true);
  assert.equal(view.degradedManagerMatches('python_pip', 'homebrew'), false);
  assert.equal(view.degradedManagerMatches(null, 'python_pip'), false);
  assert.equal(view.degradedManagerMatches('brew', 'homebrew'), true);
});

test('view.degradedBannerEntries: merges skipped lines without duplicating Host entries', () => {
  const report = {
    ...degradedReport(),
    skipped: ['Python/pip: 索引不可达，未核对最新版本', 'winget（当前系统不适用）'],
  };
  const hostDegraded = [{ manager: 'python_pip', reason: 'latest-unchecked', detail: '主源与镜像均超时' }];
  const entries = view.degradedBannerEntries(report, hostDegraded);
  assert.equal(entries.length, 3, 'host entry + two skipped lines surface in the banner');
  assert.deepEqual(entries.map((entry) => entry.reason), ['latest-unchecked', 'skipped', 'skipped']);

  // A Host `skipped` entry that already describes the report line must not be
  // duplicated by the client-side skipped merge.
  const alreadyCovered = [
    { manager: 'python_pip', reason: 'latest-unchecked', detail: '主源与镜像均超时' },
    { manager: 'Python/pip', reason: 'skipped', detail: 'Python/pip: 索引不可达，未核对最新版本' },
  ];
  const deduped = view.degradedBannerEntries(report, alreadyCovered);
  assert.equal(deduped.filter((entry) => entry.detail.includes('索引不可达')).length, 1);

  // The skeleton `report.degraded` is used when the response omits it.
  const withReportDegraded = { ...report, degraded: hostDegraded };
  assert.equal(view.degradedBannerEntries(withReportDegraded, null).length, 3);
});

test('view.normalizeDegradedRun: normalizes the snapshot protection notice', () => {
  assert.equal(view.normalizeDegradedRun(null), null);
  assert.equal(view.normalizeDegradedRun('nope'), null);
  assert.equal(view.normalizeDegradedRun([]), null);
  assert.equal(view.normalizeDegradedRun({}), null);
  const run = view.normalizeDegradedRun({
    checkedAt: '2026-12-05T08:00:00.000Z',
    mode: 'full',
    elapsedMs: 626000,
    degraded: [{ manager: 'python_pip', reason: 'latest-unchecked' }],
  });
  assert.equal(run.checkedAt, '2026-12-05T08:00:00.000Z');
  assert.equal(run.mode, 'full');
  assert.equal(run.elapsedMs, 626000);
  assert.equal(run.degraded.length, 1);
  assert.equal(run.degraded[0].reasonLabel, '未联网核对最新版本');
});

test('view.degradedEntriesForBlock: only the affected ecosystem is marked', () => {
  const entries = view.degradedBannerEntries(degradedReport(), degradedEntries());
  assert.equal(view.degradedEntriesForBlock(entries, { key: 'python_pip' }).length, 1);
  assert.equal(view.degradedEntriesForBlock(entries, { key: 'npm_global' }).length, 1);
  assert.equal(view.degradedEntriesForBlock(entries, { key: 'homebrew' }).length, 0);
  assert.deepEqual(view.degradedEntriesForBlock(null, { key: 'python_pip' }), []);
});

test('api.checkStatus / fetchSnapshot: lift the degraded metadata off the Host response', async () => {
  const check = await api.checkStatus({
    fetch: async () => jsonResponse({
      ok: true,
      report: { managers: {} },
      degraded: [{ manager: 'python_pip', reason: 'latest-unchecked' }],
      degradedCount: 1,
    }),
  });
  assert.equal(check.degraded.length, 1);
  assert.equal(check.degraded[0].manager, 'python_pip');
  assert.equal(check.degradedCount, 1);

  const plain = await api.checkStatus({ fetch: async () => jsonResponse({ ok: true, report: { managers: {} } }) });
  assert.deepEqual(plain.degraded, []);
  assert.equal(plain.degradedCount, null);

  const snapshot = await api.fetchSnapshot({
    fetch: async () => jsonResponse({
      ok: true,
      busy: false,
      cache: { ttlMs: 43200000, autoCheck: true },
      snapshot: {
        checkedAt: '2026-12-05T08:00:00.000Z',
        mode: 'full',
        elapsedMs: 1,
        ageMs: 0,
        stale: false,
        summary: { degraded: [{ manager: 'python_pip', reason: 'latest-unchecked' }], degradedCount: 1 },
        report: { managers: {} },
      },
      degradedRun: { checkedAt: '2026-12-05T09:00:00.000Z', degraded: [{ manager: 'python_pip', reason: 'latest-unchecked' }] },
    }),
  });
  assert.equal(snapshot.snapshot.summary.degradedCount, 1);
  assert.equal(snapshot.snapshot.summary.degraded.length, 1);
  assert.equal(snapshot.degradedRun.checkedAt, '2026-12-05T09:00:00.000Z');

  const torn = await api.fetchSnapshot({
    fetch: async () => jsonResponse({
      ok: true,
      busy: false,
      snapshot: { checkedAt: 'x', mode: 'full', elapsedMs: 1, ageMs: 0, stale: false, summary: {}, report: {} },
      degradedRun: 'nope',
    }),
  });
  assert.equal(torn.degradedRun, null);
});

test('store: snapshot restore carries degraded/degradedCount/degradedRun and reset clears them', async () => {
  const fetchStub = installFetch((url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) {
      return jsonResponse(snapshotPayload(degradedReport(), {
        degraded: degradedEntries(),
        degradedCount: 2,
        degradedRun: { checkedAt: '2026-12-05T10:00:00.000Z', degraded: [{ manager: 'python_pip', reason: 'latest-unchecked' }] },
      }));
    }
    throw new Error(`unexpected request: ${url}`);
  });
  try {
    clientStore.resetStore();
    await clientStore.bootstrap();
    const state = clientStore.getState();
    assert.equal(state.phase, 'done');
    assert.equal(state.degraded.length, 2);
    assert.equal(state.degradedCount, 2);
    assert.equal(state.degradedRun.checkedAt, '2026-12-05T10:00:00.000Z');
    assert.equal(state.degradedRun.degraded.length, 1);
  } finally {
    clientStore.resetStore();
    fetchStub.restore();
  }
  assert.deepEqual(clientStore.getState().degraded, []);
  assert.equal(clientStore.getState().degradedCount, 0);
  assert.equal(clientStore.getState().degradedRun, null);
});

test('store: a completed run carries its own degraded metadata and clears degradedRun', async () => {
  let checkCalled = false;
  const fetchStub = installFetch((url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) {
      return jsonResponse(snapshotPayload(sampleReport(), {
        degradedRun: { checkedAt: '2026-12-05T10:00:00.000Z', degraded: [{ manager: 'python_pip', reason: 'latest-unchecked' }] },
      }));
    }
    if (url.includes('/check')) {
      checkCalled = true;
      return jsonResponse(checkPayload(degradedReport(), {
        degraded: degradedEntries(),
        degradedCount: 2,
      }));
    }
    throw new Error(`unexpected request: ${url}`);
  });
  try {
    clientStore.resetStore();
    await clientStore.bootstrap();
    assert.ok(clientStore.getState().degradedRun, 'the protected snapshot notice is loaded first');
    await clientStore.runCheck();
    assert.equal(checkCalled, true);
    const state = clientStore.getState();
    assert.equal(state.phase, 'done');
    assert.equal(state.degradedCount, 2);
    assert.equal(state.degraded.length, 2);
    assert.equal(state.degradedRun, null, 'a fresh run replaces the degradedRun notice');
  } finally {
    clientStore.resetStore();
    fetchStub.restore();
  }
});

test('store: malformed degraded fields degrade to empty instead of throwing', async () => {
  const fetchStub = installFetch((url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) {
      const payload = snapshotPayload(degradedReport());
      payload.snapshot.summary = { degraded: 'nope', degradedCount: 'many' };
      payload.degradedRun = 42;
      return jsonResponse(payload);
    }
    throw new Error(`unexpected request: ${url}`);
  });
  try {
    clientStore.resetStore();
    await clientStore.bootstrap();
    const state = clientStore.getState();
    assert.equal(state.phase, 'done');
    assert.deepEqual(state.degraded, []);
    assert.equal(state.degradedCount, 0);
    assert.equal(state.degradedRun, null);
  } finally {
    clientStore.resetStore();
    fetchStub.restore();
  }
});

test('panel: renders the degraded banner with ecosystems, reasons and the caveat', async () => {
  const panel = await mountPanel(snapshotRoute(degradedReport(), {
    degraded: degradedEntries(),
    degradedCount: 2,
  }));
  try {
    await settle();
    const banner = panel.container.querySelector('[data-dsh-cli-doctor-degraded]');
    assert.ok(banner, 'a degraded run must render a banner in the summary area');
    const text = banner.textContent;
    assert.match(text, /降级提示：本次检查有 2 项核对未完成/);
    assert.match(text, /该生态未联网核对，不计入冲突\/待核验结论/);
    assert.match(text, /Python \/ pip：未联网核对最新版本（主源与镜像均超时：https:\/\/pypi\.tuna\.tsinghua\.edu\.cn\/simple）/);
    assert.match(text, /npm 全局：未发现工具或依赖/);
    assert.equal(summaryValue(panel.container, '已发现工具'), '2', 'summary counters stay global');
  } finally {
    await panel.cleanup();
  }
});

test('panel: no degraded banner when degradedCount is zero', async () => {
  const panel = await mountPanel(snapshotRoute(sampleReport()));
  try {
    await settle();
    assert.equal(panel.container.querySelector('[data-dsh-cli-doctor-degraded]'), null);
    assert.equal(panel.container.textContent.includes('降级提示'), false);
  } finally {
    await panel.cleanup();
  }
});

test('panel: only the affected ecosystem block shows the degraded mark', async () => {
  const panel = await mountPanel(snapshotRoute(degradedReport(), {
    degraded: [{ manager: 'python_pip', reason: 'latest-unchecked', detail: '主源与镜像均超时' }],
    degradedCount: 1,
  }));
  try {
    await settle();
    const pythonMark = panel.container.querySelector('[data-dsh-cli-doctor-degraded-block="python_pip"]');
    assert.ok(pythonMark, 'the python block must be marked');
    assert.match(pythonMark.textContent, /降级 · 1 项未核对/);
    assert.equal(panel.container.querySelector('[data-dsh-cli-doctor-degraded-block="homebrew"]'), null);
    const homebrewHeading = [...panel.container.querySelectorAll('h3')].find((element) => element.textContent === 'Homebrew');
    assert.ok(homebrewHeading, 'the unaffected ecosystem still renders');
    assert.equal(homebrewHeading.parentElement.textContent.includes('降级'), false);
  } finally {
    await panel.cleanup();
  }
});

test('panel: the dependency-risk area says it excludes unchecked ecosystems', async () => {
  const panel = await mountPanel(snapshotRoute(degradedReport(), {
    degraded: degradedEntries(),
    degradedCount: 2,
  }));
  try {
    await settle();
    const annot = panel.container.querySelector('[data-dsh-cli-doctor-degraded-risk]');
    assert.ok(annot, 'a degraded run must annotate the dependency-risk numbers');
    assert.match(annot.textContent, /不含未核对生态/);
  } finally {
    await panel.cleanup();
  }
  const clean = await mountPanel(snapshotRoute(sampleReport()));
  try {
    await settle();
    assert.equal(clean.container.querySelector('[data-dsh-cli-doctor-degraded-risk]'), null);
  } finally {
    await clean.cleanup();
  }
});

test('panel: degradedRun surfaces the snapshot-protection notice without claiming the report is degraded', async () => {
  const panel = await mountPanel(snapshotRoute(sampleReport(), {
    degradedRun: {
      checkedAt: new Date(Date.now() - 3 * 60 * 1000).toISOString(),
      degraded: [{ manager: 'python_pip', reason: 'latest-unchecked' }],
    },
  }));
  try {
    await settle();
    const notice = panel.container.querySelector('[data-dsh-cli-doctor-degraded-run]');
    assert.ok(notice, 'a protected snapshot must explain why it is shown');
    assert.match(notice.textContent, /最近一次检查已降级，当前显示的是上一次完整结果/);
    assert.match(notice.textContent, /3 分钟前/);
    assert.equal(panel.container.querySelector('[data-dsh-cli-doctor-degraded]'), null, 'the displayed report is not degraded');
    assert.ok(panel.container.textContent.includes('ripgrep'), 'the previous complete report is visible');
  } finally {
    await panel.cleanup();
  }
});

test('panel: skipped lines stay visible and are not duplicated inside the banner', async () => {
  const report = { ...degradedReport(), skipped: ['Python/pip: 索引不可达，未核对最新版本', 'winget（当前系统不适用）'] };
  const panel = await mountPanel(snapshotRoute(report, {
    degraded: [{ manager: 'python_pip', reason: 'latest-unchecked', detail: '主源与镜像均超时' }],
    degradedCount: 1,
  }));
  try {
    await settle();
    const text = panel.container.textContent;
    assert.match(text, /未检查：Python\/pip: 索引不可达，未核对最新版本；winget（当前系统不适用）/);
    const banner = panel.container.querySelector('[data-dsh-cli-doctor-degraded]');
    const items = [...banner.querySelectorAll('li')];
    assert.equal(items.length, 3, 'host entry + both skipped lines appear once each in the banner');
    assert.equal(text.split('winget（当前系统不适用）').length - 1, 2, 'skipped line + banner entry, not a third copy');
  } finally {
    await panel.cleanup();
  }
});

test('panel: a run whose response is degraded renders the banner after completion', async () => {
  const panel = await mountPanel(freshHostRoute(
    () => jsonResponse(checkPayload(degradedReport(), { degraded: degradedEntries(), degradedCount: 2 })),
    { autoCheck: false },
  ));
  try {
    await settle();
    assert.equal(panel.container.querySelector('[data-dsh-cli-doctor-degraded]'), null);
    await act(async () => {
      buttonByText(panel.container, '一键诊断当前状态').click();
    });
    await settle();
    const banner = panel.container.querySelector('[data-dsh-cli-doctor-degraded]');
    assert.ok(banner, 'a degraded run result must be announced');
    assert.match(banner.textContent, /降级提示：本次检查有 2 项核对未完成/);
  } finally {
    await panel.cleanup();
  }
});

test('panel: malformed degraded payloads never crash the panel', async () => {
  const route = (url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) {
      return jsonResponse({
        ok: true,
        busy: false,
        cache: { ttlMs: 43200000, autoCheck: false },
        degradedRun: 42,
        snapshot: {
          checkedAt: new Date().toISOString(),
          mode: 'full',
          elapsedMs: 1,
          ageMs: 0,
          stale: false,
          summary: { degraded: 'nope', degradedCount: 'many' },
          report: degradedReport(),
        },
      });
    }
    throw new Error(`unexpected request: ${url}`);
  };
  const panel = await mountPanel(route);
  try {
    await settle();
    assert.ok(panel.container.textContent.includes('requests'), 'the report still renders');
    assert.equal(panel.container.querySelector('[data-dsh-cli-doctor-degraded]'), null);
    assert.equal(panel.container.querySelector('[data-dsh-cli-doctor-degraded-run]'), null);
    assert.equal(panel.container.querySelector('[data-dsh-cli-doctor-degraded-risk]'), null);
  } finally {
    await panel.cleanup();
  }
});

test('panel: torn degraded entries still produce a readable banner', async () => {
  const panel = await mountPanel(snapshotRoute(degradedReport(), {
    degraded: [{}, 'nope', 42, { manager: null, reason: null }],
    degradedCount: 3,
  }));
  try {
    await settle();
    const banner = panel.container.querySelector('[data-dsh-cli-doctor-degraded]');
    assert.ok(banner, 'even torn entries keep the banner honest');
    assert.match(banner.textContent, /降级提示：本次检查有 3 项核对未完成/);
    assert.match(banner.textContent, /未知生态/);
    assert.match(banner.textContent, /未完成核对/);
  } finally {
    await panel.cleanup();
  }
});

test('report.buildMarkdownReport: includes the Host degraded paragraph', () => {
  const markdown = clientReport.buildMarkdownReport(degradedReport(), {
    pluginVersion: '0.4.0',
    checkedAt: '2026-12-05T08:10:26.000Z',
    mode: 'full',
    stale: false,
    degraded: degradedEntries(),
    now: Date.parse('2026-12-05T08:20:00.000Z'),
  });
  assert.ok(markdown.includes('- 降级项：2（Python / pip、npm 全局）'));
  assert.ok(markdown.includes('### 降级项（2）'));
  assert.ok(markdown.includes('- Python / pip：未联网核对最新版本 — 主源与镜像均超时：https://pypi.tuna.tsinghua.edu.cn/simple'));
  assert.ok(markdown.includes('- npm 全局：未发现工具或依赖'));
  assert.ok(markdown.includes('该生态未联网核对，不计入依赖冲突/待核验结论'));

  // Fallback: the skeleton report.degraded still works when meta omits it.
  const reportWithDegraded = { ...degradedReport(), degraded: degradedEntries() };
  const fallback = clientReport.buildMarkdownReport(reportWithDegraded, { pluginVersion: '0.4.0' });
  assert.ok(fallback.includes('### 降级项（2）'));

  // JSON export stays untouched by the degraded metadata.
  assert.deepEqual(JSON.parse(clientReport.buildJsonReport(degradedReport())), degradedReport());
});

/* ------------------------------------------------ panel toolbar (v2.15) -- */

/** Set a controlled input's value the way React's onChange expects. */
function setInputValue(input, value) {
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    input.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
}

/** Change a controlled select's value. */
function setSelectValue(select, value) {
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLSelectElement.prototype, 'value').set;
  act(() => {
    setter.call(select, value);
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
}

/** The toolbar search box. */
function searchBox(container) {
  const input = container.querySelector('[data-dsh-cli-doctor-search]');
  assert.ok(input, 'toolbar search box not found');
  return input;
}

/** Wait for the 150 ms search debounce to commit. */
async function waitForDebounce() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 180));
  });
  await flush();
}

/** A `/history` payload (newest first). */
function historyPayload(entries) {
  return { ok: true, entries };
}

/** Route table with an optional /history answer. */
function hostWithHistory(report, entries, { checkedAt } = {}) {
  return (url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(report, { autoCheck: false, checkedAt }));
    if (url.includes('/history')) return jsonResponse(historyPayload(entries));
    if (url.includes('/check')) return jsonResponse(checkPayload(report));
    throw new Error(`unexpected request: ${url}`);
  };
}

test('view.toolMatchesSearch: matches the documented fields case-insensitively', () => {
  const tool = {
    name: 'RipGrep', current: '14.1.0', latest: '14.2.0', upgrade_cmd: 'brew upgrade ripgrep', note: '快速搜索工具',
    impact: { checked: true, scope: 'Homebrew 已装依赖' },
  };
  assert.equal(view.toolMatchesSearch(tool, 'ripgrep'), true);
  assert.equal(view.toolMatchesSearch(tool, '14.2'), true);
  assert.equal(view.toolMatchesSearch(tool, 'BREW UPGRADE'), true);
  assert.equal(view.toolMatchesSearch(tool, '快速'), true);
  assert.equal(view.toolMatchesSearch(tool, 'homebrew'), true, 'impact.scope is searchable');
  assert.equal(view.toolMatchesSearch(tool, 'no-such-value'), false);
  assert.equal(view.toolMatchesSearch(tool, ''), true);
  assert.equal(view.toolMatchesSearch(tool, '   '), true);
  assert.equal(view.toolMatchesSearch(null, 'x'), false);
});

test('view.sortToolItems: severity and name orders', () => {
  const tools = [
    { name: 'z-steady', outdated: false, latest: '1.0.0', impact: { checked: true } },
    { name: 'a-review', outdated: true, latest: '2.0.0', impact: { checked: true, uncertain: [{ name: 'u' }] } },
    { name: 'm-recommended', outdated: true, latest: '2.0.0', impact: { checked: true, dependents: [], conflicts: [], uncertain: [], indirect: [] } },
    { name: 'b-blocked', current: '2.0.0', latest: '1.0.0', outdated: true },
  ];
  assert.deepEqual(view.sortToolItems(tools, 'severity').map((tool) => tool.name), ['b-blocked', 'a-review', 'm-recommended', 'z-steady']);
  assert.deepEqual(view.sortToolItems(tools, 'name').map((tool) => tool.name), ['a-review', 'b-blocked', 'm-recommended', 'z-steady']);
  assert.equal(tools[0].name, 'z-steady', 'sorting must not mutate the input');
});

test('view.filterToolItems: composes the summary bucket, statuses, actionable and search', () => {
  const tools = Object.values(filterReport().managers).flatMap((manager) => manager.tools);
  assert.equal(view.filterToolItems(tools, {}).length, 6);
  assert.equal(view.filterToolItems(tools, { summaryFilter: 'updateCount' }).length, 3);
  assert.equal(view.filterToolItems(tools, { statuses: ['recommendedCount'] }).length, 2);
  assert.equal(view.filterToolItems(tools, { statuses: ['recommendedCount', 'reviewCount'] }).length, 4, 'statuses OR together');
  assert.equal(view.filterToolItems(tools, { onlyActionable: true }).length, 5, 'the steady tool is not actionable');
  assert.equal(view.filterToolItems(tools, { searchQuery: 'npm-recommended' }).length, 1);
  assert.equal(view.filterToolItems(tools, { summaryFilter: 'updateCount', statuses: ['recommendedCount'] }).length, 2);
  assert.equal(view.filterToolItems(tools, { searchQuery: 'no-match' }).length, 0);
});

test('view.filterDepItems: search applies to dependency rows too', () => {
  const deps = filterReport().managers.homebrew.deps;
  assert.equal(view.filterDepItems(deps, {}).length, 1);
  assert.equal(view.filterDepItems(deps, { searchQuery: 'dep-conflict' }).length, 1);
  assert.equal(view.filterDepItems(deps, { searchQuery: 'nope' }).length, 0);
});

test('view.historyDiff: three deltas, fallback by checkedAt and no-previous hiding', () => {
  const entries = [
    { checkedAt: 'c', summary: { updateCount: 5, conflictCount: 3, uncertainCount: 2 } },
    { checkedAt: 'b', summary: { updateCount: 2, conflictCount: 1, uncertainCount: 2 } },
    { checkedAt: 'a', summary: { updateCount: 4, conflictCount: 0, uncertainCount: 0 } },
  ];
  assert.equal(view.historyDiff([], 'c'), null);
  assert.equal(view.historyDiff([entries[0]], 'c'), null);
  const newest = view.historyDiff(entries, null);
  assert.deepEqual(
    { newUpdates: newest.newUpdates, resolvedUpdates: newest.resolvedUpdates, newConflicts: newest.newConflicts },
    { newUpdates: 3, resolvedUpdates: 0, newConflicts: 2 },
  );
  assert.equal(newest.changed, true);
  const older = view.historyDiff(entries, 'b');
  assert.equal(older.previousCheckedAt, 'a');
  assert.equal(older.resolvedUpdates, 2);
  assert.equal(older.newConflicts, 1);
  const same = view.historyDiff([
    { checkedAt: 'x', summary: { updateCount: 2 } },
    { checkedAt: 'w', summary: { updateCount: 2 } },
  ], 'x');
  assert.equal(same.changed, false);
});

test('report.buildRecommendedCommands: only recommended entries with source comments', () => {
  const report = {
    managers: {
      homebrew: {
        tools: [
          {
            name: 'yes-please', current: '1.0.0', latest: '1.1.0', outdated: true, upgrade_cmd: 'brew upgrade yes-please',
            impact: { checked: true, scope: 'x', dependents: [], conflicts: [], uncertain: [], indirect: [] },
          },
          {
            name: 'needs-review', current: '1.0.0', latest: '1.1.0', outdated: true, upgrade_cmd: 'brew upgrade needs-review',
            impact: { checked: true, scope: 'x', dependents: [], conflicts: [], uncertain: [{ name: 'u' }], indirect: [] },
          },
          {
            name: 'blocked-one', current: '2.0.0', latest: '1.0.0', outdated: true, upgrade_cmd: 'brew upgrade blocked-one',
          },
          { name: 'no-command', current: '1.0.0', latest: '1.1.0', outdated: true },
        ],
        deps: [],
      },
    },
  };
  const text = clientReport.buildRecommendedCommands(report);
  assert.ok(text.includes('# Homebrew · yes-please（升级建议 · 建议更新；本插件不执行，仅供人工核对）'));
  assert.ok(text.includes('brew upgrade yes-please'));
  assert.equal(text.includes('needs-review'), false);
  assert.equal(text.includes('blocked-one'), false);
  assert.equal(text.includes('no-command'), false);
  assert.equal(clientReport.buildRecommendedCommands({ managers: {} }), '');
});

test('api.fetchHistory: parses entries, caps the limit and never throws', async () => {
  const seen = [];
  const result = await api.fetchHistory({
    limit: 2,
    fetch: async (url) => {
      seen.push(url);
      return jsonResponse({ ok: true, entries: [{ checkedAt: 'b' }, { checkedAt: 'a' }, null, 'nope'] });
    },
  });
  assert.equal(seen[0], '/api/cli-doctor/history?limit=2');
  assert.deepEqual(result.entries.map((entry) => entry.checkedAt), ['b', 'a']);
  const badLimit = await api.fetchHistory({
    limit: 500,
    fetch: async (url) => {
      seen.push(url);
      return jsonResponse({ ok: true, entries: [] });
    },
  });
  assert.equal(seen[1], '/api/cli-doctor/history?limit=100');
  assert.deepEqual(badLimit.entries, []);
  assert.equal(await api.fetchHistory({ fetch: async () => jsonResponse({ ok: false }, 500) }), null);
  assert.equal(await api.fetchHistory({ fetch: async () => { throw new Error('down'); } }), null);
});

test('panel: the toolbar exposes search, ecosystem/status chips, sort, density, batch copy and fast entry', async () => {
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    const toolbar = panel.container.querySelector('[data-dsh-cli-doctor-toolbar]');
    assert.ok(toolbar, 'the toolbar must render under the summary area');
    assert.ok(searchBox(panel.container));
    for (const label of ['只看可行动', '依赖层', '紧凑', '标准', '复制全部建议命令', '快速检查（不联网比对版本）']) {
      assert.ok(buttonByText(panel.container, label), `toolbar must offer "${label}"`);
    }
    assert.ok(toolbar.textContent.includes('生态'));
    assert.ok(toolbar.textContent.includes('状态'));
    assert.ok(toolbar.textContent.includes('Homebrew'));
    assert.ok(toolbar.textContent.includes('Python / pip'));
    assert.ok(toolbar.textContent.includes('建议更新'));
    const compact = buttonByText(panel.container, '紧凑');
    assert.equal(compact.getAttribute('aria-pressed'), 'true', 'compact rows are the default');
    assert.ok(panel.container.querySelectorAll('[data-dsh-cli-doctor-row]').length > 0);
    assert.ok(panel.container.querySelector('[data-dsh-cli-doctor-row="工具"]'));
  } finally {
    await panel.cleanup();
  }
});

test('panel: the debounced search narrows rows, supports 0-result clearing, and Esc clears', async () => {
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    const input = searchBox(panel.container);
    await act(async () => {
      dom.window.document.body.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: '/', bubbles: true }));
    });
    setInputValue(input, 'up-review');
    await flush();

    assert.equal(toolCardNames(panel.container).includes('up-steady'), true, 'no filtering before the 150 ms debounce');
    await waitForDebounce();

    assert.deepEqual(toolCardNames(panel.container), ['up-review']);

    setInputValue(input, 'no-such-tool');
    await waitForDebounce();
    assert.equal(toolCardNames(panel.container).length, 0);
    assert.match(panel.container.textContent, /没有匹配「no-such-tool」的工具/);
    assert.ok(buttonByText(panel.container, '清除筛选'), '0 results must offer a clear entry');

    await act(async () => {
      buttonByText(panel.container, '清除筛选').click();
    });
    await flush();
    assert.equal(toolCardNames(panel.container).length, 7, '6 tools + the dependency row');
    assert.equal(searchBox(panel.container).value, '');

    // Esc clears whatever is in the (committed) search box.
    setInputValue(searchBox(panel.container), 'up-blocked');
    await waitForDebounce();
    assert.deepEqual(toolCardNames(panel.container), ['up-blocked']);
    await act(async () => {
      dom.window.document.body.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    await flush();
    assert.equal(searchBox(panel.container).value, '');
    assert.equal(toolCardNames(panel.container).length, 7);
  } finally {
    await panel.cleanup();
  }
});

test('panel: “/” focuses the search box', async () => {
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    const input = searchBox(panel.container);
    assert.notEqual(dom.window.document.activeElement, input);
    await act(async () => {
      dom.window.document.body.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: '/', bubbles: true }));
    });
    assert.equal(dom.window.document.activeElement, input, 'the slash shortcut focuses the search box');
  } finally {
    await panel.cleanup();
  }
});

test('panel: ecosystem chips filter the blocks and can be combined', async () => {
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    const homebrewChip = [...panel.container.querySelectorAll('[data-dsh-cli-doctor-toolbar] button')].find((button) => button.textContent === 'Homebrew');
    assert.ok(homebrewChip);
    await act(async () => {
      homebrewChip.click();
    });
    await flush();
    assert.deepEqual([...panel.container.querySelectorAll('h3')].map((element) => element.textContent), ['Homebrew']);
    assert.match(panel.container.textContent, /匹配 5 \/ 共 5 个工具/);
    assert.equal(homebrewChip.getAttribute('aria-pressed'), 'true');

    // Ecosystem + status chips compose.
    const recommendedChip = [...panel.container.querySelectorAll('[data-dsh-cli-doctor-toolbar] button')].find((button) => button.textContent === '建议更新');
    await act(async () => {
      recommendedChip.click();
    });
    await flush();
    assert.deepEqual(toolOnlyNames(panel.container).sort(), ['up-recommended']);

    await act(async () => {
      homebrewChip.click();
    });
    await flush();
    assert.equal(panel.container.querySelectorAll('h3').length, 2, 'clearing the ecosystem chip restores both blocks');
  } finally {
    await panel.cleanup();
  }
});

test('panel: status chips reuse the summary buckets and compose with the summary card filter', async () => {
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    const statusChip = [...panel.container.querySelectorAll('[data-dsh-cli-doctor-toolbar] button')].find((button) => button.textContent === '建议更新');
    assert.ok(statusChip);
    await act(async () => {
      statusChip.click();
    });
    await flush();
    assert.deepEqual(toolOnlyNames(panel.container).sort(), ['npm-recommended', 'up-recommended']);
    assert.equal(statusChip.getAttribute('aria-pressed'), 'true');

    // Combine with the summary card filter: 有可用更新 ∩ 建议更新.
    await act(async () => {
      summaryButton(panel.container, '有可用更新').click();
    });
    await flush();
    assert.deepEqual(toolOnlyNames(panel.container).sort(), ['npm-recommended', 'up-recommended']);
    assert.equal(summaryButton(panel.container, '有可用更新').getAttribute('aria-pressed'), 'true');

    await act(async () => {
      summaryButton(panel.container, '目标待核验').click();
    });
    await flush();
    assert.equal(toolOnlyNames(panel.container).length, 0, 'the two filters intersect');
    // The toolbar's 清除筛选 only clears toolbar filters; the summary-card
    // bucket keeps narrowing until its own card is cleared again.
    await act(async () => {
      const toolbarClear = [...panel.container.querySelectorAll('[data-dsh-cli-doctor-toolbar] button')].find((button) => button.textContent === '清除筛选');
      toolbarClear.click();
    });
    await flush();
    assert.equal(toolOnlyNames(panel.container).length, 2, 'the summary bucket still applies');
    await act(async () => {
      summaryButton(panel.container, '已发现工具').click();
    });
    await flush();
    assert.equal(toolOnlyNames(panel.container).length, 6);
  } finally {
    await panel.cleanup();
  }
});

test('panel: 只看可行动 hides steady tools and the dependency toggle controls the dependency layer', async () => {
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    assert.ok(panel.container.textContent.includes('依赖包类 · 查看 1 个依赖'));
    await act(async () => {
      buttonByText(panel.container, '依赖层').click();
    });
    await flush();
    assert.equal(panel.container.textContent.includes('依赖包类'), false);
    assert.equal(buttonByText(panel.container, '依赖层').getAttribute('aria-pressed'), 'false');

    await act(async () => {
      buttonByText(panel.container, '只看可行动').click();
    });
    await flush();
    const names = toolOnlyNames(panel.container);
    assert.equal(names.includes('up-steady'), false, 'steady tools are not actionable');
    assert.equal(names.length, 5, 'the dependency layer is still off from the previous step');
    assert.equal(buttonByText(panel.container, '只看可行动').getAttribute('aria-pressed'), 'true');
  } finally {
    await panel.cleanup();
  }
});

test('panel: sorting switches between severity and name order', async () => {
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    const homebrewNames = () => [...[...panel.container.querySelectorAll('section')][0]
      .querySelectorAll('article[data-dsh-cli-doctor-row="工具"] h4')].map((element) => element.textContent);
    assert.deepEqual(homebrewNames(), [
      'up-blocked', 'up-review', 'up-recommended', 'up-unknown', 'up-steady',
    ]);
    const select = panel.container.querySelector('[data-dsh-cli-doctor-toolbar] select');
    setSelectValue(select, 'name');
    await flush();
    assert.deepEqual(homebrewNames(), [
      'up-blocked', 'up-recommended', 'up-review', 'up-steady', 'up-unknown',
    ]);
  } finally {
    await panel.cleanup();
  }
});

test('panel: compact rows expand on demand and the expand set survives remounts', async () => {
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    assert.equal(panel.container.querySelector('[data-dsh-cli-doctor-detail]'), null, 'rows start collapsed');
    const row = [...panel.container.querySelectorAll('[data-dsh-cli-doctor-row]')].find((element) => element.textContent.includes('up-recommended'));
    const toggle = [...row.querySelectorAll('button')].find((button) => button.textContent === '展开');
    await act(async () => {
      toggle.click();
    });
    await flush();
    assert.ok(panel.container.querySelector('[data-dsh-cli-doctor-detail]'), 'the detail block renders when expanded');
    assert.ok(panel.container.textContent.includes('brew upgrade up-recommended'));
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');

    await panel.mounted.unmount();
    const remounted = await mount(React.createElement(panel.registerCalls[1].component));
    try {
      await settle(2);
      assert.ok(remounted.container.querySelector('[data-dsh-cli-doctor-detail]'), 'the expanded set lives in the store');
    } finally {
      await remounted.unmount();
    }
    panel.mounted.unmount = async () => {};
  } finally {
    await panel.cleanup();
  }
});

test('panel: the standard density renders the full cards with commands and impact', async () => {
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    assert.equal(panel.container.querySelectorAll('[data-dsh-cli-doctor-row]').length > 0, true);
    await act(async () => {
      buttonByText(panel.container, '标准').click();
    });
    await flush();
    assert.equal(panel.container.querySelectorAll('[data-dsh-cli-doctor-row]').length, 0);
    assert.ok(panel.container.textContent.includes('手动命令'));
    assert.ok(panel.container.textContent.includes('升级建议 · 建议更新'));
    assert.equal(buttonByText(panel.container, '标准').getAttribute('aria-pressed'), 'true');
  } finally {
    await panel.cleanup();
  }
});

test('panel: a row copies its command through the clipboard seam', async () => {
  const copied = [];
  const clipboardStub = installClipboard({ writeText: async (value) => copied.push(value) });
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    const row = [...panel.container.querySelectorAll('[data-dsh-cli-doctor-row]')].find((element) => element.textContent.includes('up-recommended'));
    const copyButton = [...row.querySelectorAll('button')].find((button) => button.textContent === '复制命令');
    assert.ok(copyButton, 'an actionable recommended row offers 复制命令');
    await act(async () => {
      copyButton.click();
    });
    await settle(1);
    assert.deepEqual(copied, ['brew upgrade up-recommended']);
    assert.ok(panel.container.querySelector('[data-dsh-cli-doctor-copy-feedback]'));

    // Only rows whose showCommand rule holds offer 复制命令.
    const blockedRow = [...panel.container.querySelectorAll('[data-dsh-cli-doctor-row]')].find((element) => element.textContent.includes('up-blocked'));
    assert.equal([...blockedRow.querySelectorAll('button')].some((button) => button.textContent === '复制命令'), false);
    const reviewRow = [...panel.container.querySelectorAll('[data-dsh-cli-doctor-row]')].find((element) => element.textContent.includes('up-review'));
    assert.equal([...reviewRow.querySelectorAll('button')].some((button) => button.textContent === '复制命令'), false);
  } finally {
    await panel.cleanup();
    clipboardStub.restore();
  }
});

test('panel: 复制全部建议命令 copies only recommended entries with source comments', async () => {
  const copied = [];
  const clipboardStub = installClipboard({ writeText: async (value) => copied.push(value) });
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    await act(async () => {
      buttonByText(panel.container, '复制全部建议命令').click();
    });
    await settle(1);
    assert.equal(copied.length, 1);
    assert.ok(copied[0].includes('# Homebrew · up-recommended（升级建议 · 建议更新；本插件不执行，仅供人工核对）'));
    assert.ok(copied[0].includes('brew upgrade up-recommended'));
    assert.equal(copied[0].includes('up-review'), false);
    assert.equal(copied[0].includes('up-blocked'), false);
  } finally {
    await panel.cleanup();
    clipboardStub.restore();
  }
});

test('panel: 复制全部建议命令 reports when nothing is safe to copy', async () => {
  const copied = [];
  const clipboardStub = installClipboard({ writeText: async (value) => copied.push(value) });
  const report = reportFixture();
  report.managers.homebrew.tools = report.managers.homebrew.tools.filter((tool) => tool.name !== 'up-recommended');
  report.managers.npm_global.tools = report.managers.npm_global.tools.filter((tool) => tool.name !== 'npm-recommended');
  const panel = await mountPanel(snapshotRoute(report));
  try {
    await settle();
    await act(async () => {
      buttonByText(panel.container, '复制全部建议命令').click();
    });
    await settle(1);
    assert.equal(copied.length, 0);
    assert.match(panel.container.textContent, /没有可复制的建议更新命令/);
  } finally {
    await panel.cleanup();
    clipboardStub.restore();
  }
});

test('panel: a failing clipboard falls back to the textarea for command copies too', async () => {
  const clipboardStub = installClipboard({ writeText: async () => { throw new Error('denied'); } });
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    const row = [...panel.container.querySelectorAll('[data-dsh-cli-doctor-row]')].find((element) => element.textContent.includes('up-recommended'));
    await act(async () => {
      [...row.querySelectorAll('button')].find((button) => button.textContent === '复制命令').click();
    });
    await settle(1);
    const textarea = panel.container.querySelector('textarea');
    assert.ok(textarea);
    assert.equal(textarea.value, 'brew upgrade up-recommended');
  } finally {
    await panel.cleanup();
    clipboardStub.restore();
  }
});

test('panel: 与上次相比 renders the three deltas and hides without a previous record', async () => {
  const checkedAt = '2026-12-05T08:00:00.000Z';
  const entries = [
    { checkedAt, summary: { updateCount: 5, conflictCount: 3, uncertainCount: 1 } },
    { checkedAt: '2026-12-01T08:00:00.000Z', summary: { updateCount: 2, conflictCount: 1, uncertainCount: 0 } },
  ];
  const panel = await mountPanel(hostWithHistory(filterReport(), entries, { checkedAt }));
  try {
    await settle(2);
    const diff = panel.container.querySelector('[data-dsh-cli-doctor-diff]');
    assert.ok(diff, 'the previous history entry renders the diff');
    assert.match(diff.textContent, /与上次相比/);
    assert.match(diff.textContent, /新增可更新 3/);
    assert.match(diff.textContent, /新增依赖冲突 2/);
  } finally {
    await panel.cleanup();
  }

  const single = await mountPanel(hostWithHistory(filterReport(), [{ checkedAt, summary: { updateCount: 1 } }], { checkedAt }));
  try {
    await settle(2);
    assert.equal(single.container.querySelector('[data-dsh-cli-doctor-diff]'), null, 'no previous record hides the diff');
  } finally {
    await single.cleanup();
  }
});

test('panel: 已解决 appears when the update count drops', async () => {
  const checkedAt = '2026-12-05T08:00:00.000Z';
  const entries = [
    { checkedAt, summary: { updateCount: 1, conflictCount: 0, uncertainCount: 0 } },
    { checkedAt: '2026-12-01T08:00:00.000Z', summary: { updateCount: 4, conflictCount: 0, uncertainCount: 0 } },
  ];
  const panel = await mountPanel(hostWithHistory(filterReport(), entries, { checkedAt }));
  try {
    await settle(2);
    assert.match(panel.container.querySelector('[data-dsh-cli-doctor-diff]').textContent, /已解决 3/);
  } finally {
    await panel.cleanup();
  }
});

test('store: the toolbar state persists across remounts and resets on dispose', async () => {
  const first = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    await act(async () => {
      buttonByText(first.container, '只看可行动').click();
    });
    await flush();
    await first.mounted.unmount();
    const remounted = await mount(React.createElement(first.registerCalls[1].component));
    try {
      await settle(2);
      assert.equal(buttonByText(remounted.container, '只看可行动').getAttribute('aria-pressed'), 'true');
      assert.equal(toolOnlyNames(remounted.container).length, 5, '5 actionable tools');
    } finally {
      await remounted.unmount();
    }
    first.mounted.unmount = async () => {};
  } finally {
    await first.cleanup();
  }
  const second = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    assert.equal(buttonByText(second.container, '只看可行动').getAttribute('aria-pressed'), 'false');
    assert.equal(toolOnlyNames(second.container).length, 6);
  } finally {
    await second.cleanup();
  }
});

test('store: fetchHistory populates the history used by the diff and reset clears it', async () => {
  const fetchStub = installFetch((url) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(filterReport(), { autoCheck: false }));
    if (url.includes('/history')) return jsonResponse(historyPayload([{ checkedAt: 'b', summary: { updateCount: 2 } }, { checkedAt: 'a', summary: { updateCount: 1 } }]));
    throw new Error(`unexpected request: ${url}`);
  });
  try {
    clientStore.resetStore();
    await clientStore.bootstrap();
    await flush();
    assert.equal(clientStore.getState().history.length, 2);
    assert.ok(fetchStub.calls.some((call) => call.url.includes('/history?limit=2')));
  } finally {
    clientStore.resetStore();
    fetchStub.restore();
  }
  assert.deepEqual(clientStore.getState().history, []);
});

test('panel: the fast entry posts mode=fast&force=1 and labels the incomplete result', async () => {
  const fastReport = {
    ...filterReport(),
    managers: {
      homebrew: {
        tools: [
          { name: 'fast-tool', current: '1.0.0', latest: null, outdated: null },
        ],
        deps: [],
      },
    },
  };
  let requestUrl = null;
  const panel = await mountPanel((url, init) => {
    if (url.includes('/health')) return jsonResponse(healthPayload());
    if (url.includes('/snapshot')) return jsonResponse(snapshotPayload(filterReport(), { autoCheck: false }));
    if (url.includes('/history')) return jsonResponse(historyPayload([]));
    if (url.includes('/check')) {
      requestUrl = url;
      return jsonResponse(checkPayload(fastReport, { mode: 'fast' }));
    }
    throw new Error(`unexpected request: ${url}`);
  });
  try {
    await settle();
    const fastButton = buttonByText(panel.container, '快速检查（不联网比对版本）');
    assert.ok(fastButton);
    await act(async () => {
      fastButton.click();
    });
    await settle();
    assert.match(requestUrl, /^\/api\/cli-doctor\/check\?/);
    assert.match(requestUrl, /mode=fast/);
    assert.match(requestUrl, /force=1/);
    const text = panel.container.textContent;
    assert.match(text, /检查档位：快速档/);
    assert.match(text, /未比对最新版本/);
    assert.match(text, /不能作为升级结论/);
    assert.ok(text.includes('fast-tool'));
  } finally {
    await panel.cleanup();
  }
});

test('panel: clearing the toolbar filters restores the full list', async () => {
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    setInputValue(searchBox(panel.container), 'up');
    await waitForDebounce();
    assert.ok(toolCardNames(panel.container).length < 6);
    await act(async () => {
      buttonByText(panel.container, '清除筛选').click();
    });
    await flush();
    assert.equal(toolCardNames(panel.container).length, 7, '6 tools + the dependency row');
    assert.equal(searchBox(panel.container).value, '');
  } finally {
    await panel.cleanup();
  }
});


/* ------------------------------------------- locale (CONTRACT.md §v2.17) -- */

/** A minimal platform locale service: untyped register + bind + LocaleFace. */
function createFakeLocale({ active = 'zh', failRegister = false } = {}) {
  const dicts = new Map();
  const listeners = new Set();
  const state = { active, revision: 0 };
  const notify = () => {
    state.revision += 1;
    for (const listener of [...listeners]) listener();
  };
  const service = {
    registered: [],
    register(ns, localeOrDicts, dict) {
      if (failRegister) throw new Error('locale namespace already has locale');
      const pairs = typeof localeOrDicts === 'string' ? [[localeOrDicts, dict]] : Object.entries(localeOrDicts);
      if (!dicts.has(ns)) dicts.set(ns, new Map());
      for (const [locale, entries] of pairs) {
        service.registered.push({ ns, locale, dict: entries });
        dicts.get(ns).set(locale, entries);
      }
      notify();
      return () => {
        for (const [locale] of pairs) dicts.get(ns)?.delete(locale);
        notify();
      };
    },
    bind(ns) {
      return (key, params) => {
        const chain = state.active === 'en' ? ['en'] : [state.active, 'en'];
        let template = null;
        for (const locale of chain) {
          const value = dicts.get(ns)?.get(locale)?.[key];
          if (typeof value === 'string' && value) {
            template = value;
            break;
          }
        }
        if (template === null) return key;
        if (!params) return template;
        return template.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
      };
    },
    getSnapshot: () => ({ active: state.active, locales: ['zh', 'en'], revision: state.revision }),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setLocale(id) {
      state.active = id;
      notify();
    },
  };
  return service;
}

/** A fake `configForms` service plus the form it hands out. */
function createFakeConfigForms({ value = { autoCheck: true, staleAfterHours: 12, keepHistory: 20, checkTimeoutMs: 900000, pypiIndex: '', pipTimeoutMs: 90000 }, status = 'ready', writable = true, revision = 7, mutate = null } = {}) {
  const listeners = new Set();
  let snapshot = { status, value, writable, revision, base: undefined, user: undefined };
  const form = {
    calls: [],
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async mutate(ops, expectedRevision) {
      form.calls.push({ ops, expectedRevision });
      if (mutate) return mutate(ops, expectedRevision);
      const next = { ...(snapshot.value || {}) };
      for (const op of ops) next[op.path[0]] = op.value;
      snapshot = { ...snapshot, value: next, revision: snapshot.revision + 1 };
      for (const listener of [...listeners]) listener();
      return true;
    },
  };
  const forms = {
    requested: [],
    get(entryId) {
      forms.requested.push(entryId);
      return form;
    },
  };
  return { forms, form };
}

/** Mount the panel against a context that can carry optional platform services. */
async function mountWithServices(route, services = {}) {
  const fetchStub = installFetch(route);
  const fake = createFakeCtx();
  const ctx = { ...fake.ctx };
  if (services.locale || services.configForms) {
    ctx.get = (name) => (name === 'locale' ? services.locale : name === 'configForms' ? services.configForms : undefined);
  }
  const dispose = bundle.moduleExports.apply(ctx);
  const byName = (name) => fake.registerCalls.find((call) => call.options && call.options.name === name);
  const mounted = await mount(React.createElement(byName('main').component));
  return {
    ...fake,
    ctx,
    fetchStub,
    mounted,
    container: mounted.container,
    configComponent: byName('plugins.row.config')?.component ?? null,
    async cleanup() {
      await mounted.unmount();
      dispose();
      fetchStub.restore();
    },
  };
}

/** Render one component into a detached container (config page tests). */
async function mountComponent(element) {
  return mount(element);
}

test('locale: the zh and en dictionaries carry the same non-empty key set', () => {
  const zhKeys = Object.keys(clientLocale.ZH);
  const enKeys = Object.keys(clientLocale.EN);
  assert.ok(zhKeys.length > 100, `the dictionary must cover the whole UI (got ${zhKeys.length} keys)`);
  assert.deepEqual([...enKeys].sort(), [...zhKeys].sort(), 'en must translate exactly the zh keys');
  for (const key of zhKeys) {
    assert.equal(typeof clientLocale.ZH[key], 'string', `zh.${key} must be a string`);
    assert.ok(clientLocale.ZH[key].length > 0, `zh.${key} must not be blank`);
    assert.equal(typeof clientLocale.EN[key], 'string', `en.${key} must be a string`);
    assert.ok(clientLocale.EN[key].length > 0, `en.${key} must not be blank`);
  }
  assert.equal(clientLocale.LOCALE_NAMESPACE, 'cliDoctor');
  assert.deepEqual(clientLocale.LOCALE_IDS, ['zh', 'en']);
  // The exported contract constants must stay the dictionary's own values.
  assert.equal(view.DEP_CANDIDATE_LABEL, clientLocale.ZH['status.depCandidate']);
  assert.equal(view.DEP_REVIEW_LABEL, clientLocale.ZH['rec.depReview']);
  assert.equal(view.KIND_TOOL, clientLocale.ZH['kind.tool']);
});

test('locale.createTranslate: interpolates, falls back to zh and never returns blank', () => {
  const t = clientLocale.createTranslate(clientLocale.EN);
  assert.equal(t('summary.updateCount'), 'Updates available');
  assert.equal(t('overlay.count', { count: 3 }), '3 updates available');
  // A key the injected dictionary misses falls back to the built-in Chinese copy.
  const partial = clientLocale.createTranslate({ 'summary.updateCount': 'Updates' });
  assert.equal(partial('summary.updateCount'), 'Updates');
  assert.equal(partial('summary.toolCount'), clientLocale.ZH['summary.toolCount']);
  // An unknown key shows the key itself instead of an empty string.
  assert.equal(partial('totally.unknown.key'), 'totally.unknown.key');
  // An unknown placeholder is left alone.
  assert.equal(t('overlay.count', { other: 1 }), '{count} updates available');
  assert.equal(clientLocale.toTranslate(null), clientLocale.zhTranslate);
});

test('view: an injected English dictionary renders English labels and keeps the tones', () => {
  const en = clientLocale.EN;
  assert.deepEqual(view.statusFor({ outdated: true, latest: '2.0.0' }, view.KIND_TOOL, en), ['Update available', 'update']);
  assert.deepEqual(view.statusFor({ current: '2.0.0', latest: '1.0.0' }, view.KIND_TOOL, en), ['Version-line anomaly', 'anomaly']);
  assert.deepEqual(view.statusFor({ latest: '1.1.0' }, view.KIND_DEP, en), [en['status.depCandidate'], 'review']);
  assert.equal(view.recommendationFor({ outdated: null, latest: '2.0.0' }, view.KIND_TOOL, en)[0], 'Cannot tell');
  assert.equal(view.recommendationFor({ outdated: false, latest: '1.0.0' }, view.KIND_TOOL, en)[0], 'No update needed');
  const blocked = view.recommendationFor(
    { outdated: true, latest: '2.0.0', impact: { checked: true, conflicts: [{ name: 'fd' }, { name: 'x' }], uncertain: [], dependents: [], indirect: [] } },
    view.KIND_TOOL,
    en,
  );
  assert.equal(blocked[0], 'Hold');
  assert.equal(blocked[1], 'blocked');
  assert.equal(blocked[2], 'The target version violates the declared constraints of 2 installed projects.');
  assert.equal(view.modeLabel('fast', en), 'Fast');
  assert.match(view.modeCaveat('fast', en), /not an upgrade conclusion/);
  assert.equal(view.modeCaveat('full', en), null);
  assert.equal(view.degradedReasonLabel('latest-unchecked', en), 'Latest versions not checked online');
  assert.equal(view.degradedManagerLabel('python_pip', en), 'Python / pip');
  assert.equal(view.degradedManagerLabel('unknown', en), 'Unknown ecosystem');
  assert.equal(view.managerTitle('npm_global', en), 'npm global');
  assert.equal(view.kindLabel(view.KIND_DEP, en), 'Dependency');
  assert.equal(view.summaryLabel('updateCount', en), 'Updates available');
  assert.equal(view.depRiskLabel('conflictCount', en), 'Dependency conflicts');
  const now = Date.parse('2026-11-06T12:00:00.000Z');
  assert.equal(view.relativeTime('2026-11-06T11:55:00.000Z', now, en), '5 min ago');
  assert.equal(view.relativeTime(null, now, en), 'Time unknown');
  assert.equal(view.formatDuration(12345, en), '12.3 s');
  assert.equal(view.formatDuration(null, en), 'Duration unknown');
  assert.equal(view.formatScope({}, en), 'Not stated');
  const impact = view.impactView({
    impact: { checked: true, scope: 'Homebrew', dependents: [{ name: 'fd', version: '1', requirement: '>=2' }], conflicts: [{ name: 'fd', requirement: '>=2' }], uncertain: [{ name: 'u' }], indirect: [] },
  }, en);
  assert.match(impact.entries[0].text, /conflicts with the target version/);
  assert.match(impact.entries[1].text, /to verify/);
  // The counters and the filter predicates must not change with the locale.
  const zhCounts = view.summarize(sampleReport());
  const enCounts = view.summarize(sampleReport(), en);
  for (const field of ['toolCount', 'updateCount', 'recommendedCount', 'reviewCount', 'unknownCount', 'depCount', 'conflictCount', 'uncertainCount']) {
    assert.equal(enCounts[field], zhCounts[field], `${field} must not depend on the locale`);
  }
  assert.deepEqual(enCounts.blocks.map((block) => block.key), zhCounts.blocks.map((block) => block.key));
  assert.equal(enCounts.blocks[0].title, 'Homebrew');
  assert.equal(view.toolMatchesSummaryFilter({ outdated: true, latest: '2.0.0' }, 'updateCount', en), true);
});

test('report: the Markdown export and the command list follow the injected dictionary', () => {
  const markdown = clientReport.buildMarkdownReport(sampleReport(), {
    pluginVersion: '0.4.0',
    checkedAt: '2026-10-13T07:31:02.000Z',
    mode: 'full',
    elapsedMs: 12345,
    stale: false,
    now: Date.parse('2026-10-13T07:32:00.000Z'),
    dict: clientLocale.EN,
  });
  assert.ok(markdown.startsWith('# CLI Doctor diagnosis report'));
  for (const expected of [
    '## Basics', '## Summary counters', '## Actionable tool details',
    '## Dependency conflicts and unverified dependencies', '## Already up to date',
    '## Unchecked items and degradation', '## Status and recommendation semantics',
    '## Read-only policy', '## Data source',
    '| Tools found | 6 |', 'Plugin version: 0.4.0', 'Mode: Full',
    'Status: Update available', 'Recommendation: Recommended',
    'Upgrade command (this plugin never runs it, for human review only)',
  ]) {
    assert.ok(markdown.includes(expected), `english markdown must contain "${expected}"`);
  }
  // The report body check.js produces stays verbatim (out of scope, §v2.17).
  assert.ok(markdown.includes('当前 PATH 与全局环境'), 'the report body scope stays as check.js wrote it');
  assert.ok(markdown.includes('本次只读检查提示') || markdown.includes('winget（当前系统不适用）'), 'check.js notes stay verbatim');
  assert.equal(/请运行|请执行|立即升级|交给 Agent/.test(markdown), false);
  // No Chinese fixed sentence may leak into the English export.
  for (const leaked of ['## 基本信息', '## 只读说明', '插件版本：', '已发现工具']) {
    assert.equal(markdown.includes(leaked), false, `"${leaked}" must not appear in the English export`);
  }

  // The command list selects by recommendation tone, so an English dictionary
  // still copies exactly the recommended entries.
  const commandReport = {
    managers: {
      homebrew: {
        tools: [
          {
            name: 'yes-please', current: '1.0.0', latest: '1.1.0', outdated: true, upgrade_cmd: 'brew upgrade yes-please',
            impact: { checked: true, scope: 'Homebrew 依赖', dependents: [], conflicts: [], uncertain: [], indirect: [] },
          },
          {
            name: 'no-thanks', current: '1.0.0', latest: '1.1.0', outdated: true, upgrade_cmd: 'brew upgrade no-thanks',
            impact: { checked: true, scope: 'Homebrew 依赖', dependents: [], conflicts: [], uncertain: [{ name: 'u' }], indirect: [] },
          },
        ],
        deps: [],
      },
    },
  };
  assert.equal(
    clientReport.buildRecommendedCommands(commandReport, clientLocale.EN),
    '# Homebrew · yes-please (upgrade advice · Recommended; this plugin never runs it, for human review only)\nbrew upgrade yes-please',
  );
  assert.equal(
    clientReport.buildRecommendedCommands(commandReport),
    '# Homebrew · yes-please（升级建议 · 建议更新；本插件不执行，仅供人工核对）\nbrew upgrade yes-please',
  );
});

test('api.errorMessage: a captured failure is re-worded for the active locale', () => {
  const error = { code: 'host', status: 404, hostCode: 'not-found', message: api.HOST_ERROR_TEXT['not-found'] };
  assert.match(api.errorMessage(error), /Host 半体可能没有加载/);
  assert.match(api.errorMessage(error, clientLocale.EN), /the Host half may not be loaded/);
  assert.equal(api.errorMessage({ code: 'network', detail: 'boom', message: 'x' }, clientLocale.EN), 'Could not reach the diagnosis service: boom');
  assert.equal(api.errorMessage({ code: 'no-fetch' }, clientLocale.EN), 'This environment has no fetch, so the diagnosis service cannot be reached.');
  assert.equal(api.errorMessage({ code: 'malformed', variant: 'cancel' }, clientLocale.EN), 'The cancel response could not be recognized.');
  // An error this plugin cannot re-derive keeps its captured message.
  assert.equal(api.errorMessage({ code: 'weird', message: 'verbatim' }), 'verbatim');
  // failureMessage itself takes the dictionary too.
  assert.equal(api.failureMessage(500, 'exit-3', clientLocale.EN), 'The diagnosis process ended with exit code 3.');
});

test('api.fetchSnapshot: full=false asks for the summary only, the default keeps ?full=1', async () => {
  const seen = [];
  const fetchImpl = async (url) => {
    seen.push(url);
    return jsonResponse({ ok: true, snapshot: null, busy: false, cache: null, degradedRun: null });
  };
  await api.fetchSnapshot({ fetch: fetchImpl });
  await api.fetchSnapshot({ fetch: fetchImpl, full: false });
  await api.fetchSnapshot({ fetch: fetchImpl, full: true });
  assert.deepEqual(seen, [
    '/api/cli-doctor/snapshot?full=1',
    '/api/cli-doctor/snapshot',
    '/api/cli-doctor/snapshot?full=1',
  ]);
});

test('apply: the optional locale service is wired, both dictionaries register and the panel follows a switch', async () => {
  const locale = createFakeLocale({ active: 'en' });
  const panel = await mountWithServices(snapshotRoute(), { locale });
  try {
    await settle();
    assert.deepEqual(locale.registered.map((entry) => [entry.ns, entry.locale]), [['cliDoctor', 'zh'], ['cliDoctor', 'en']]);
    assert.equal(locale.registered[0].dict, bundle.moduleExports.ZH);
    assert.equal(locale.registered[1].dict, bundle.moduleExports.EN);
    assert.equal(bundle.moduleExports.hasLocaleService(), true);

    const text = panel.container.textContent;
    assert.match(text, /Current state: Diagnosis complete/);
    assert.match(text, /Updates available/);
    assert.match(text, /Tools found/);
    assert.match(text, /Diagnose current state/);
    assert.equal(text.includes('有可用更新'), false, 'no Chinese label may remain in the English rendering');

    // A language switch re-renders the mounted panel (slot-rendered copy follows live).
    await act(async () => {
      locale.setLocale('zh');
    });
    await flush();
    assert.match(panel.container.textContent, /当前状态：诊断完成/);
    assert.match(panel.container.textContent, /有可用更新/);
  } finally {
    await panel.cleanup();
  }
  assert.equal(bundle.moduleExports.hasLocaleService(), false, 'disposal restores the built-in fallback');
});

test('apply: a runtime without the locale service renders the built-in Chinese copy', async () => {
  const panel = await mountWithServices(snapshotRoute());
  try {
    await settle();
    assert.equal(bundle.moduleExports.hasLocaleService(), false);
    const text = panel.container.textContent;
    assert.match(text, /当前状态：诊断完成/);
    assert.match(text, /有可用更新/);
    assert.match(text, /已发现工具/);
    assert.equal(text.includes('Updates available'), false);
  } finally {
    await panel.cleanup();
  }
});

test('apply: a locale service that refuses the registration is contained and falls back to zh', async () => {
  const warnings = [];
  const previousWarn = console.warn;
  console.warn = (message) => warnings.push(String(message));
  const locale = createFakeLocale({ active: 'en', failRegister: true });
  const panel = await mountWithServices(snapshotRoute(), { locale });
  try {
    await settle();
    assert.equal(warnings.length, 2, 'one warning per refused dictionary');
    assert.match(warnings[0], /could not register the zh dictionary/);
    const text = panel.container.textContent;
    assert.match(text, /当前状态：诊断完成/, 'the built-in Chinese fallback still renders');
    assert.match(text, /有可用更新/);
  } finally {
    console.warn = previousWarn;
    await panel.cleanup();
  }
});

test('apply: a locale service whose get() throws is contained', async () => {
  const warnings = [];
  const previousWarn = console.warn;
  console.warn = (message) => warnings.push(String(message));
  const fetchStub = installFetch(snapshotRoute());
  const fake = createFakeCtx();
  const ctx = {
    ...fake.ctx,
    get(name) {
      if (name === 'locale') throw new Error('locale exploded');
      return undefined;
    },
  };
  const dispose = bundle.moduleExports.apply(ctx);
  const Panel = fake.registerCalls.find((call) => call.options.name === 'main').component;
  const mounted = await mount(React.createElement(Panel));
  try {
    await settle();
    assert.equal(warnings.some((message) => /could not read the locale service/.test(message)), true);
    assert.match(mounted.container.textContent, /当前状态：诊断完成/);
  } finally {
    console.warn = previousWarn;
    await mounted.unmount();
    dispose();
    fetchStub.restore();
  }
});

/* ------------------------------- configuration page (CONTRACT.md §v2.18) -- */

test('config: the row registers plugins.row.config under its package#row key and reads configForms', async () => {
  const { forms } = createFakeConfigForms();
  const panel = await mountWithServices(snapshotRoute(), { configForms: forms });
  try {
    await settle();
    const entry = panel.registerCalls.find((call) => call.options.name === 'plugins.row.config');
    assert.ok(entry, 'the configuration seat must be registered');
    assert.deepEqual(entry.options, { name: 'plugins.row.config', key: 'dsh-cli-doctor#cli-doctor' });
    assert.equal(entry.options.locale, undefined, 'no locale option: a missing locale face must never break assembly');
    assert.equal(typeof entry.component, 'function');
    assert.deepEqual(forms.requested, ['cli-doctor'], 'the page reads the cli-doctor entry form');
    assert.equal(bundle.moduleExports.getConfigForm() !== null, true);
  } finally {
    await panel.cleanup();
  }
  assert.equal(bundle.moduleExports.getConfigForm(), null, 'disposal drops the form');
});

test('config: view=summary renders the one-liner only', async () => {
  const { forms } = createFakeConfigForms();
  const panel = await mountWithServices(snapshotRoute(), { configForms: forms });
  try {
    const mounted = await mountComponent(React.createElement(panel.configComponent, { view: 'summary' }));
    try {
      assert.equal(mounted.container.textContent, '只读体检的缓存、过期自动复查与检查超时设置。');
      assert.equal(mounted.container.querySelector('input'), null, 'the summary view renders no control');
    } finally {
      await mounted.unmount();
    }
  } finally {
    await panel.cleanup();
  }
});

test('config: the page shows the accepted values and saves one atomic mutation fenced by the read revision', async () => {
  const { forms, form } = createFakeConfigForms({ revision: 42 });
  const panel = await mountWithServices(snapshotRoute(), { configForms: forms });
  try {
    const mounted = await mountComponent(React.createElement(panel.configComponent, { view: 'page' }));
    try {
      const page = mounted.container.querySelector('[data-dsh-cli-doctor-config]');
      assert.ok(page, 'the page view renders the form');
      assert.equal(page.getAttribute('data-dsh-cli-doctor-config-readonly'), null);

      const autoCheck = mounted.container.querySelector('#cli-doctor-config-autoCheck');
      const hours = mounted.container.querySelector('#cli-doctor-config-staleAfterHours');
      const index = mounted.container.querySelector('#cli-doctor-config-pypiIndex');
      assert.equal(autoCheck.checked, true);
      assert.equal(hours.value, '12');
      assert.equal(index.value, '');

      await act(async () => {
        autoCheck.click();
      });
      setInputValue(hours, '6');
      setInputValue(index, 'https://example.invalid/simple');

      const save = mounted.container.querySelector('[data-dsh-cli-doctor-config-save]');
      assert.equal(save.disabled, false, 'staged edits enable the save control');
      await act(async () => {
        save.click();
      });
      await settle(2);

      assert.equal(form.calls.length, 1, 'one atomic mutation, not one write per field');
      assert.equal(form.calls[0].expectedRevision, 42, 'the write carries the revision the editor read');
      assert.deepEqual(form.calls[0].ops, [
        { op: 'set', path: ['autoCheck'], value: false },
        { op: 'set', path: ['staleAfterHours'], value: 6 },
        { op: 'set', path: ['pypiIndex'], value: 'https://example.invalid/simple' },
      ]);
      assert.match(mounted.container.textContent, /已保存/);
      assert.equal(save.disabled, true, 'a clean form cannot re-save');
    } finally {
      await mounted.unmount();
    }
  } finally {
    await panel.cleanup();
  }
});

test('config: an invalid value blocks the save and a refused write reports a failure', async () => {
  const { forms, form } = createFakeConfigForms({ mutate: async () => false });
  const panel = await mountWithServices(snapshotRoute(), { configForms: forms });
  try {
    const mounted = await mountComponent(React.createElement(panel.configComponent, { view: 'page' }));
    try {
      const hours = mounted.container.querySelector('#cli-doctor-config-staleAfterHours');
      setInputValue(hours, '');
      const save = mounted.container.querySelector('[data-dsh-cli-doctor-config-save]');
      assert.equal(save.disabled, true, 'an unparsable number must not be written');
      assert.match(mounted.container.textContent, /有字段的值无效/);
      assert.equal(form.calls.length, 0, 'nothing may be written while a field is invalid');

      setInputValue(hours, '8');
      await act(async () => {
        mounted.container.querySelector('[data-dsh-cli-doctor-config-save]').click();
      });
      await settle(2);
      assert.equal(form.calls.length, 1);
      assert.match(mounted.container.textContent, /保存失败/);
    } finally {
      await mounted.unmount();
    }
  } finally {
    await panel.cleanup();
  }
});

test('config: no schema, an unavailable namespace, a read-only profile and no service all explain instead of throwing', async () => {
  const cases = [
    { label: 'unavailable', forms: createFakeConfigForms({ status: 'unavailable', value: null }), expect: /没有可写的配置表单/ },
    { label: 'no-value', forms: createFakeConfigForms({ status: 'ready', value: null }), expect: /没有可写的配置表单/ },
    { label: 'not-writable', forms: createFakeConfigForms({ writable: false }), expect: /不接受配置写入/ },
    { label: 'loading', forms: createFakeConfigForms({ status: 'loading', value: undefined }), expect: /正在读取配置/ },
    { label: 'no-service', forms: null, expect: /没有提供配置表单服务/ },
  ];
  for (const entry of cases) {
    const panel = await mountWithServices(snapshotRoute(), entry.forms ? { configForms: entry.forms.forms } : {});
    try {
      const mounted = await mountComponent(React.createElement(panel.configComponent, { view: 'page' }));
      try {
        const page = mounted.container.querySelector('[data-dsh-cli-doctor-config]');
        assert.ok(page, `${entry.label}: the page must still render`);
        assert.equal(page.getAttribute('data-dsh-cli-doctor-config-readonly'), entry.label === 'no-service' ? 'noForm' : entry.label === 'loading' ? 'loading' : entry.label === 'not-writable' ? 'notWritable' : 'unavailable');
        assert.match(mounted.container.textContent, entry.expect);
        assert.match(mounted.container.textContent, /autoCheck/, 'the read-only note still names the configuration keys');
        assert.equal(mounted.container.querySelector('input'), null, `${entry.label}: a read-only page renders no control`);
      } finally {
        await mounted.unmount();
      }
    } finally {
      await panel.cleanup();
    }
  }
});

test('config: the owner form prop is used when the runtime exposes no configForms service', async () => {
  const { form } = createFakeConfigForms({ revision: 3 });
  const panel = await mountWithServices(snapshotRoute());
  try {
    const mounted = await mountComponent(React.createElement(panel.configComponent, {
      view: 'page',
      form: { state: form.getSnapshot(), mutate: (ops, revision) => form.mutate(ops, revision) },
    }));
    try {
      const hours = mounted.container.querySelector('#cli-doctor-config-staleAfterHours');
      assert.equal(hours.value, '12');
      setInputValue(hours, '9');
      await act(async () => {
        mounted.container.querySelector('[data-dsh-cli-doctor-config-save]').click();
      });
      await settle(2);
      assert.deepEqual(form.calls[0].ops, [{ op: 'set', path: ['staleAfterHours'], value: 9 }]);
      assert.equal(form.calls[0].expectedRevision, 3);
    } finally {
      await mounted.unmount();
    }
  } finally {
    await panel.cleanup();
  }
});

test('config: the pure helpers normalize a torn form and never throw', () => {
  const M = bundle.moduleExports;
  assert.equal(M.readConfigState(null).reason, 'noForm');
  assert.equal(M.readConfigState({}).reason, 'loading');
  assert.equal(M.readConfigState({ state: { status: 'unavailable' } }).reason, 'unavailable');
  assert.equal(M.readConfigState({ state: { status: 'ready', value: {}, writable: false } }).reason, 'notWritable');
  assert.equal(M.readConfigState({ state: { status: 'ready', value: { autoCheck: false }, writable: true, revision: 2 } }).reason, null);
  assert.equal(M.fieldValue({ autoCheck: false }, { key: 'autoCheck', type: 'boolean', fallback: true }), false);
  assert.equal(M.fieldValue(null, { key: 'keepHistory', type: 'number', fallback: 20 }), 20);
  assert.equal(M.fieldValue({ pypiIndex: 5 }, { key: 'pypiIndex', type: 'string', fallback: '' }), '');
  assert.deepEqual(M.parseFieldInput({ type: 'number', min: 0 }, 'abc'), { ok: false });
  assert.deepEqual(M.parseFieldInput({ type: 'number', min: 0 }, '-1'), { ok: false });
  assert.deepEqual(M.parseFieldInput({ type: 'number' }, '12'), { ok: true, value: 12 });
  assert.deepEqual(M.buildConfigOps({}), { ok: true, ops: [], invalid: [] });
  assert.deepEqual(M.buildConfigOps({ autoCheck: 'true' }).ops, [{ op: 'set', path: ['autoCheck'], value: true }]);
  assert.equal(M.buildConfigOps({ keepHistory: 'nope' }).ok, false);
});

/* ---------------------------------------------- action plan (§v3.1) ------ */

test('plan: buckets tools by the shared recommendation semantics and lists dependency risks separately', () => {
  const plan = clientPlan.buildActionPlan(filterReport());
  assert.deepEqual(plan.counts, { blocked: 1, safe: 2, review: 1, unknown: 1, total: 5 });
  assert.equal(plan.primary, 'blocked');
  assert.deepEqual(plan.buckets.blocked.map((entry) => entry.name), ['up-blocked']);
  assert.deepEqual(plan.buckets.safe.map((entry) => entry.name), ['up-recommended', 'npm-recommended']);
  assert.deepEqual(plan.buckets.review.map((entry) => entry.name), ['up-review']);
  assert.deepEqual(plan.buckets.unknown.map((entry) => entry.name), ['up-unknown']);
  assert.equal(plan.buckets.safe[0].showCommand, true);
  assert.equal(plan.buckets.safe[0].command, 'brew upgrade up-recommended');
  assert.equal(plan.buckets.safe[1].showCommand, false, 'a recommended tool without upgrade_cmd is not copyable');
  assert.equal(plan.buckets.blocked[0].showCommand, false);
  assert.equal(plan.buckets.blocked[0].recommendationTone, 'blocked');
  assert.ok(plan.buckets.blocked[0].rationale.length > 0);
  assert.equal(plan.dependencyRiskCount, 1);
  assert.equal(plan.conflictCount, 1);
  assert.deepEqual(plan.dependencyRisks.map((entry) => [entry.name, entry.conflicts, entry.uncertain]), [['dep-conflict', 1, 0]]);

  const empty = clientPlan.buildActionPlan(null);
  assert.equal(empty.counts.total, 0);
  assert.equal(empty.primary, 'done');
  assert.deepEqual(empty.buckets, { blocked: [], safe: [], review: [], unknown: [] });
});

test('plan: the dictionary switches all bucket labels without changing the grouping', () => {
  const plan = clientPlan.buildActionPlan(filterReport(), clientLocale.EN);
  assert.deepEqual(plan.buckets.safe.map((entry) => entry.name), ['up-recommended', 'npm-recommended']);
  assert.equal(plan.buckets.safe[0].recommendation, 'Recommended');
  assert.match(plan.buckets.safe[0].rationale, /declares a dependency|configuration|installed project/i);
  assert.equal(plan.counts.blocked, 1);
});

test('plan: Markdown is self-contained, honours mode/staleness/degradation and never copies a blocked command', () => {
  const report = filterReport();
  report.managers.homebrew.tools.find((tool) => tool.name === 'up-blocked').upgrade_cmd = 'brew upgrade should-not-run';
  const markdown = clientPlan.buildActionPlanMarkdown(report, {
    checkedAt: '2026-10-13T08:00:00.000Z',
    mode: 'full',
    elapsedMs: 12000,
    stale: false,
    degraded: [{ manager: 'python_pip', reason: 'latest-unchecked', detail: '索引不可达' }],
    pluginVersion: '0.5.0',
    now: new Date('2026-10-13T09:00:00.000Z').getTime(),
  });
  assert.ok(markdown.startsWith('# CLI Doctor 行动方案'));
  assert.match(markdown, /阻塞 1 · 可安全更新 2 · 人工核验 1 · 目标待核验 1/);
  assert.match(markdown, /## 先处理阻塞项（1）/);
  assert.match(markdown, /## 可安全更新的工具（2）/);
  assert.match(markdown, /## 需人工核验（1）/);
  assert.match(markdown, /## 目标版本待核验（1）/);
  assert.match(markdown, /## 依赖风险/);
  assert.match(markdown, /dep-conflict/);
  assert.match(markdown, /```|`brew upgrade up-recommended`/);
  assert.match(markdown, /只读方案/);
  assert.match(markdown, /执行后复验/);
  assert.match(markdown, /1 项降级记录/);
  assert.match(markdown, /索引不可达/);
  assert.equal(markdown.includes('brew upgrade should-not-run'), false, 'blocked commands are never exported');
  assert.equal(markdown.includes('up-steady'), false, 'steady tools are not actions');
  assert.equal(markdown.includes('npm-recommended'), true);

  const fast = clientPlan.buildActionPlanMarkdown(report, { mode: 'fast', stale: true });
  assert.match(fast, /快速档结果不完整/);
  assert.match(fast, /结果已过期/);

  const english = clientPlan.buildActionPlanMarkdown(report, {
    mode: 'full', pluginVersion: '0.5.0', dict: clientLocale.EN,
  });
  assert.ok(english.startsWith('# CLI Doctor action plan'));
  assert.match(english, /## Tools safe to update \(2\)/);
  assert.match(english, /## Dependency risks/);
  assert.equal(english.includes('## 可安全更新的工具'), false);
});

test('panel: the decision brief opens the full action plan and keeps its copy path read-only', async () => {
  const copied = [];
  const clipboardStub = installClipboard({ writeText: async (value) => copied.push(value) });
  const panel = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    const brief = panel.container.querySelector('[data-dsh-cli-doctor-brief]');
    assert.ok(brief, 'a report renders the decision brief');
    assert.match(brief.textContent, /先处理 1 个阻塞项/);
    assert.match(brief.textContent, /阻塞项 1/);
    assert.match(brief.textContent, /可安全更新 2/);
    assert.equal(panel.container.querySelector('[data-dsh-cli-doctor-plan]'), null, 'the plan starts collapsed');

    await act(async () => {
      buttonByText(panel.container, '查看行动方案').click();
    });
    await flush();
    const plan = panel.container.querySelector('[data-dsh-cli-doctor-plan]');
    assert.ok(plan);
    assert.equal(buttonByText(panel.container, '收起行动方案').getAttribute('aria-expanded'), 'true');
    const blocked = plan.querySelector('[data-dsh-cli-doctor-plan-section="blocked"]');
    const safe = plan.querySelector('[data-dsh-cli-doctor-plan-section="safe"]');
    assert.match(blocked.textContent, /up-blocked/);
    assert.match(safe.textContent, /up-recommended/);
    assert.match(safe.textContent, /brew upgrade up-recommended/);
    assert.equal(blocked.textContent.includes('brew upgrade up-recommended'), false);
    assert.equal(plan.querySelectorAll('[data-dsh-cli-doctor-plan-entry="safe"]').length, 2);
    assert.match(plan.textContent, /依赖风险/);
    assert.match(plan.textContent, /dep-conflict/);

    const before = panel.fetchStub.calls.length;
    await act(async () => {
      buttonByText(panel.container, '复制行动方案').click();
    });
    await settle(2);
    assert.equal(copied.length, 1);
    assert.ok(copied[0].startsWith('# CLI Doctor 行动方案'));
    assert.match(copied[0], /## 可安全更新的工具（2）/);
    assert.equal(panel.fetchStub.calls.length, before, 'copying the plan must not touch the network');
  } finally {
    await panel.cleanup();
    clipboardStub.restore();
  }
});

test('panel: the open action plan survives a remount and resets with the plugin store', async () => {
  const first = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    await act(async () => {
      buttonByText(first.container, '查看行动方案').click();
    });
    await flush();
    assert.ok(first.container.querySelector('[data-dsh-cli-doctor-plan]'));

    await first.mounted.unmount();
    const remounted = await mount(React.createElement(first.registerCalls[1].component));
    try {
      await settle(2);
      assert.ok(remounted.container.querySelector('[data-dsh-cli-doctor-plan]'));
      assert.equal(buttonByText(remounted.container, '收起行动方案').getAttribute('aria-expanded'), 'true');
    } finally {
      await remounted.unmount();
    }
    first.mounted.unmount = async () => {};
  } finally {
    await first.cleanup();
  }

  const second = await mountPanel(snapshotRoute(filterReport()));
  try {
    await settle();
    assert.equal(second.container.querySelector('[data-dsh-cli-doctor-plan]'), null);
    assert.equal(buttonByText(second.container, '查看行动方案').getAttribute('aria-expanded'), 'false');
  } finally {
    await second.cleanup();
  }
});

test('panel: an action plan is honest about fast, stale and degraded data', async () => {
  const fastPanel = await mountPanel(snapshotRoute(filterReport(), { mode: 'fast' }));
  try {
    await settle();
    await act(async () => {
      buttonByText(fastPanel.container, '查看行动方案').click();
    });
    await flush();
    const plan = fastPanel.container.querySelector('[data-dsh-cli-doctor-plan]');
    assert.match(plan.textContent, /快速档结果不完整/);
  } finally {
    await fastPanel.cleanup();
  }

  const degradedReport = filterReport();
  const degradedPanel = await mountPanel(snapshotRoute(degradedReport, {
    degraded: [{ manager: 'python_pip', reason: 'latest-unchecked', detail: '索引不可达' }],
    degradedCount: 1,
  }));
  try {
    await settle();
    await act(async () => {
      buttonByText(degradedPanel.container, '查看行动方案').click();
    });
    await flush();
    const plan = degradedPanel.container.querySelector('[data-dsh-cli-doctor-plan]');
    assert.match(plan.textContent, /1 项降级记录/);
  } finally {
    await degradedPanel.cleanup();
  }
});
