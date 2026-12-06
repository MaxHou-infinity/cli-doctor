/**
 * Shell-side acceptance tests: N2 sidebar badge and N4 completion notice
 * (CONTRACT.md §v2.14, §v2.16).
 *
 * The committed `lib/client.js` is executed exactly the way the Web GUI executes
 * it: a fake `window.__ModuleLoader__` captures the loader call, the factory is
 * invoked with the two modules this plugin is allowed to require, and the two
 * shell-side components are then rendered with react-dom into jsdom.
 *
 * Everything goes through the bundle's own module instances — the store the
 * components read is driven through the `store` seam `index.jsx` exports, never
 * through a second copy of `src/client/store.js` — so a test that completes a
 * diagnosis exercises the real running → done transition the notice watches.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const require_ = createRequire(import.meta.url);
const React = require_('react');
const jsxRuntime = require_('react/jsx-runtime');
const { createRoot } = require_('react-dom/client');

const CODE = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');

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
const M = bundle.moduleExports;

/* ----------------------------------------------------------------- helpers -- */

/** Fake Cordis client context with a slot registry recorder. */
function createFakeCtx({ declared = ['sidebar.panellist', 'main', 'shell.overlay'], layout = null, withEffect = true, failSeats = [] } = {}) {
  const injectCalls = [];
  const registerCalls = [];
  const effects = [];
  const ctx = {
    slots: {
      inject(key, callback) {
        const record = { key, callback, disposed: false, inner: null, declared: declared.includes(key) };
        injectCalls.push(record);
        if (failSeats.includes(key)) throw new Error(`seat "${key}" is not injectable`);
        // A seat the shell never declares never runs the callback (cordis inject).
        if (!record.declared) {
          return () => {
            record.disposed = true;
          };
        }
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
    get(name) {
      return name === 'layout' ? layout : undefined;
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

/** Count `setInterval` calls while a badge is mounted. */
function spyIntervals() {
  const original = globalThis.setInterval;
  const calls = [];
  globalThis.setInterval = (...args) => {
    calls.push(args);
    return original(...args);
  };
  return {
    calls,
    restore() {
      globalThis.setInterval = original;
    },
  };
}

/** A manual clock for the notice's auto-dismiss timer. */
function manualClock() {
  let sequence = 0;
  let now = 0;
  const pending = new Map();
  return {
    setTimeout(callback, delay) {
      sequence += 1;
      pending.set(sequence, { callback, due: now + delay });
      return sequence;
    },
    clearTimeout(handle) {
      pending.delete(handle);
    },
    get size() {
      return pending.size;
    },
    advance(ms) {
      now += ms;
      for (const [handle, entry] of [...pending]) {
        if (entry.due > now) continue;
        pending.delete(handle);
        entry.callback();
      }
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

/** Flush a couple of sequential promise chains. */
async function settle(times = 3) {
  for (let index = 0; index < times; index += 1) await flush();
}

/** One tool entry that counts as 「有可用更新」. */
function updatableTool(name) {
  return {
    name,
    current: '1.0.0',
    latest: '1.1.0',
    outdated: true,
    upgrade_cmd: `brew upgrade ${name}`,
    impact: { checked: true, scope: 'Homebrew 依赖', dependents: [], conflicts: [], uncertain: [], indirect: [] },
  };
}

/** A report whose only content is `count` updatable tools. */
function reportWithUpdates(count) {
  return {
    generated_at: '2026-12-06T08:00:00.000Z',
    scope: '当前 PATH 与全局环境',
    elapsed_ms: 1000,
    skipped: [],
    managers: {
      homebrew: {
        tools: Array.from({ length: count }, (_, index) => updatableTool(`tool-${index}`)),
        deps: [],
      },
    },
  };
}

/** The `POST /check` envelope the store expects for a finished run. */
function checkPayload(report, mode = 'full') {
  return {
    ok: true,
    report,
    checkedAt: '2026-12-06T08:00:00.000Z',
    mode,
    elapsedMs: 1000,
    cache: 'miss',
    shared: false,
    degraded: [],
    degradedCount: 0,
  };
}

/** A `GET /snapshot` payload with `count` updates and no degradation. */
function snapshotPayload({ count = 0, stale = false, degradedCount = 0, summaryStale = false, snapshot = true } = {}) {
  return {
    ok: true,
    busy: false,
    cache: { ttlMs: 43200000, autoCheck: true },
    degradedRun: null,
    snapshot: snapshot
      ? {
        checkedAt: '2026-12-06T07:00:00.000Z',
        mode: 'full',
        elapsedMs: 1000,
        ageMs: 3600000,
        stale,
        summary: {
          toolCount: count,
          updateCount: count,
          recommendedCount: 0,
          reviewCount: 0,
          unknownCount: 0,
          depCount: 0,
          conflictCount: 0,
          uncertainCount: 0,
          degraded: degradedCount > 0 ? [{ manager: 'python_pip', reason: 'latest-unchecked', detail: '超时' }] : [],
          degradedCount,
          stale: summaryStale,
        },
      }
      : null,
  };
}

/** A route serving one snapshot payload plus any `POST /check` body. */
function route({ snapshot = snapshotPayload(), check = null } = {}) {
  return (url, init) => {
    const method = (init.method || 'GET').toUpperCase();
    if (url.startsWith('/api/cli-doctor/snapshot')) return jsonResponse(snapshot);
    if (url.startsWith('/api/cli-doctor/check') && method === 'POST') {
      return jsonResponse(check || checkPayload(reportWithUpdates(1)));
    }
    if (url.startsWith('/api/cli-doctor/health')) return jsonResponse({ ok: true, version: '0.3.0', busy: false });
    return jsonResponse({ ok: false, error: 'not-found' }, 404);
  };
}

/**
 * Apply the plugin against a fake context with a fetch stub and a manual clock.
 *
 * @returns everything a test needs, plus `cleanup()` that must run in a finally.
 */
async function withPlugin({ declared, layout, failSeats, withEffect, snapshot, check, clock = manualClock() } = {}) {
  const fetchStub = installFetch(route({ snapshot, check }));
  const fake = createFakeCtx({ declared, layout, failSeats, withEffect });
  const previousWarn = console.warn;
  const warnings = [];
  console.warn = (message) => warnings.push(String(message));
  M.setNoticeClock(clock);
  const dispose = M.apply(fake.ctx);
  return {
    ...fake,
    fetchStub,
    clock,
    warnings,
    dispose,
    icon: M.CliDoctorIcon,
    overlay: M.CliDoctorOverlay,
    /** The overlay entry the shell would mount (null when the seat is absent). */
    overlayComponent: fake.registerCalls.find((call) => call.options && call.options.name === 'shell.overlay')?.component ?? null,
    async cleanup() {
      console.warn = previousWarn;
      try {
        dispose();
      } finally {
        M.setNoticeClock(null);
        fetchStub.restore();
      }
    },
  };
}

/** The badge element inside a mounted icon, or null. */
function badgeOf(container) {
  return container.querySelector('[data-dsh-cli-doctor-badge]');
}

/** The notice card inside a mounted overlay, or null. */
function cardOf(container) {
  return container.querySelector('[data-dsh-cli-doctor-overlay]');
}

/** Click one element inside act. */
async function click(element) {
  await act(async () => {
    element.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }));
  });
}

/* ------------------------------------------------------------ registration -- */

test('bundle: purity holds and the shell-side components are exported', () => {
  assert.deepEqual([...new Set(bundle.requested)].sort(), ['react', 'react/jsx-runtime']);
  assert.deepEqual(M.inject, ['slots']);
  assert.equal(typeof M.apply, 'function');
  assert.equal(typeof M.CliDoctorIcon, 'function');
  assert.equal(typeof M.CliDoctorOverlay, 'function');
  assert.match(CODE, /data-window-drag-exclude/, 'the notice must declare its window region');
  assert.match(CODE, /shell\.overlay/, 'the notice seat must be bundled');
});

test('apply: registers the row, the panel, the overlay and the config seat with the contract options', async () => {
  const plugin = await withPlugin();
  try {
    // The fourth seat (plugins.row.config, CONTRACT.md §v2.18) is injected like
    // the others; this fake shell does not declare it, so it never registers.
    assert.deepEqual(plugin.injectCalls.map((call) => call.key), ['sidebar.panellist', 'main', 'shell.overlay', 'plugins.row.config']);
    assert.equal(plugin.registerCalls.length, 3);
    const configSeat = plugin.injectCalls[3];
    assert.equal(configSeat.declared, false, 'the fake shell does not declare the config seat');

    assert.deepEqual(plugin.registerCalls[0].options, {
      name: 'sidebar.panellist',
      id: 'cli-doctor',
      order: 30,
      label: 'CLI Doctor',
    });
    assert.equal(typeof plugin.registerCalls[0].options.label, 'string', 'the row label must stay static');
    assert.equal(plugin.registerCalls[0].component, M.CliDoctorIcon);

    assert.deepEqual(plugin.registerCalls[1].options, { name: 'main', key: 'cli-doctor' });
    assert.equal(plugin.registerCalls[1].component, M.CliDoctorPanel);

    assert.deepEqual(plugin.registerCalls[2].options, {
      name: 'shell.overlay',
      id: 'cli-doctor.notify',
      order: 60,
      label: 'CLI Doctor 通知',
    });
    assert.equal(plugin.registerCalls[2].component, M.CliDoctorOverlay);
    assert.deepEqual(plugin.effects.map((effect) => effect.label), ['cli-doctor: slots']);
  } finally {
    await plugin.cleanup();
  }
});

test('apply: disposal releases every seat and is idempotent', async () => {
  const plugin = await withPlugin();
  try {
    plugin.dispose();
    for (const call of plugin.registerCalls) assert.equal(call.disposed, true);
    for (const call of plugin.injectCalls) assert.equal(call.disposed, true);
    plugin.dispose();
    assert.equal(plugin.registerCalls.filter((call) => call.disposed).length, 3);
  } finally {
    await plugin.cleanup();
  }
});

test('apply: a shell without the overlay seat degrades silently', async () => {
  const plugin = await withPlugin({ declared: ['sidebar.panellist', 'main'] });
  try {
    assert.equal(plugin.registerCalls.length, 2, 'only the two declared seats register');
    assert.equal(plugin.overlayComponent, null);
    assert.deepEqual(plugin.warnings, [], 'a missing seat must not warn');
    plugin.dispose();
    assert.equal(plugin.registerCalls[0].disposed, true);
    assert.equal(plugin.registerCalls[1].disposed, true);
  } finally {
    await plugin.cleanup();
  }
});

test('apply: an overlay seat that throws is contained', async () => {
  const plugin = await withPlugin({ failSeats: ['shell.overlay'] });
  try {
    assert.equal(plugin.registerCalls.length, 2, 'the other seats still register');
    assert.equal(plugin.warnings.length, 1);
    assert.match(plugin.warnings[0], /shell\.overlay/);
  } finally {
    await plugin.cleanup();
  }
});

test('apply: a runtime without a slot service warns once and returns a disposer', async () => {
  const previous = console.warn;
  const warnings = [];
  console.warn = (message) => warnings.push(String(message));
  try {
    const dispose = M.apply({});
    assert.equal(typeof dispose, 'function');
    dispose();
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /slot service unavailable/);
  } finally {
    console.warn = previous;
  }
});

/* ------------------------------------------------------------------ badge -- */

test('badge: one GET /snapshot per mount, no interval, count from summary.updateCount', async () => {
  const intervals = spyIntervals();
  const plugin = await withPlugin({ snapshot: snapshotPayload({ count: 7 }) });
  const mounted = await mount(React.createElement(plugin.icon, { size: 20, active: true }));
  try {
    await settle();
    const badge = badgeOf(mounted.container);
    assert.ok(badge, 'a fresh snapshot must show the badge');
    assert.equal(badge.textContent, '7');
    assert.equal(badge.getAttribute('aria-hidden'), 'true', 'the badge is decorative');

    const svg = mounted.container.querySelector('svg');
    assert.equal(svg.getAttribute('data-dsh-panel-entry'), 'cli-doctor');
    assert.equal(svg.getAttribute('width'), '20');
    assert.equal(svg.getAttribute('aria-hidden'), 'true');

    const gets = plugin.fetchStub.calls.filter((call) => (call.init.method || 'GET').toUpperCase() === 'GET');
    assert.equal(gets.length, 1, 'exactly one snapshot probe');
    // CONTRACT.md §v2.14: the badge probes the summary only — no `full=1`, so
    // mounting the row never pulls the 150 KB report body.
    assert.equal(gets[0].url, '/api/cli-doctor/snapshot');
    assert.equal(gets[0].url.includes('full=1'), false, 'the badge probe must not ask for the full report');
    assert.equal(intervals.calls.length, 0, 'the badge must never register an interval');

    // Waiting must not produce a second probe either.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    assert.equal(plugin.fetchStub.calls.length, 1, 'the probe is one-shot');
    assert.equal(intervals.calls.length, 0);
  } finally {
    await mounted.unmount();
    intervals.restore();
    await plugin.cleanup();
  }
});

test('badge: hidden without a snapshot and when the snapshot is stale', async () => {
  for (const payload of [snapshotPayload({ snapshot: false }), snapshotPayload({ count: 5, stale: true }), snapshotPayload({ count: 5, summaryStale: true })]) {
    const plugin = await withPlugin({ snapshot: payload });
    const mounted = await mount(React.createElement(plugin.icon, { size: 16 }));
    try {
      await settle();
      assert.equal(badgeOf(mounted.container), null, `badge must stay hidden for ${JSON.stringify(payload.snapshot && payload.snapshot.stale)}`);
      assert.ok(mounted.container.querySelector('svg'), 'the glyph itself still renders');
    } finally {
      await mounted.unmount();
      await plugin.cleanup();
    }
  }
});

test('badge: an unusable payload hides the badge instead of throwing', async () => {
  for (const payload of [null, { ok: false }, { snapshot: { stale: false, summary: null } }, { snapshot: { summary: { updateCount: 'many' } } }]) {
    const fetchStub = installFetch(() => jsonResponse(payload ?? { ok: false, error: 'not-found' }, payload ? 200 : 404));
    const fake = createFakeCtx();
    const dispose = M.apply(fake.ctx);
    const mounted = await mount(React.createElement(M.CliDoctorIcon, { size: 16 }));
    try {
      await settle();
      assert.equal(badgeOf(mounted.container), null);
    } finally {
      await mounted.unmount();
      dispose();
      fetchStub.restore();
    }
  }
});

test('badge: prints 99+ above 99 and the exact count below it', async () => {
  for (const [count, expected] of [[1, '1'], [99, '99'], [100, '99+'], [1234, '99+']]) {
    const plugin = await withPlugin({ snapshot: snapshotPayload({ count }) });
    const mounted = await mount(React.createElement(plugin.icon, { size: 16 }));
    try {
      await settle();
      assert.equal(badgeOf(mounted.container).textContent, expected);
    } finally {
      await mounted.unmount();
      await plugin.cleanup();
    }
  }
});

test('badge: a zero update count stays hidden instead of printing 0 (CONTRACT.md §v2.14)', async () => {
  const plugin = await withPlugin({ snapshot: snapshotPayload({ count: 0 }) });
  const mounted = await mount(React.createElement(plugin.icon, { size: 16 }));
  try {
    await settle();
    assert.equal(badgeOf(mounted.container), null, 'a 0 badge is noise and must not render');
    assert.ok(mounted.container.querySelector('svg'), 'the glyph itself still renders');
  } finally {
    await mounted.unmount();
    await plugin.cleanup();
  }

  // The store verdict hides it too, so a finished run with nothing to update
  // never leaves a stale `0` on the row.
  const stored = await withPlugin({ snapshot: snapshotPayload({ snapshot: false }) });
  const storedMount = await mount(React.createElement(stored.icon, { size: 16 }));
  try {
    await settle();
    M.store.setState({ phase: 'done', report: reportWithUpdates(0), checkedAt: '2026-12-06T08:00:00.000Z' });
    await settle();
    assert.equal(badgeOf(storedMount.container), null);
  } finally {
    await storedMount.unmount();
    await stored.cleanup();
  }
});

test('badge: the count also has a localized title (decorative, aria-hidden)', async () => {
  const plugin = await withPlugin({ snapshot: snapshotPayload({ count: 4 }) });
  const mounted = await mount(React.createElement(plugin.icon, { size: 16 }));
  try {
    await settle();
    const badge = badgeOf(mounted.container);
    assert.equal(badge.getAttribute('title'), '4 项有可用更新');
    assert.equal(badge.getAttribute('aria-hidden'), 'true');
  } finally {
    await mounted.unmount();
    await plugin.cleanup();
  }
});

test('badge: a degraded run still shows the count and marks data-degraded', async () => {
  const degraded = await withPlugin({ snapshot: snapshotPayload({ count: 3, degradedCount: 2 }) });
  const degradedMount = await mount(React.createElement(degraded.icon, { size: 16 }));
  try {
    await settle();
    const badge = badgeOf(degradedMount.container);
    assert.equal(badge.textContent, '3');
    assert.equal(badge.getAttribute('data-degraded'), 'true');
    assert.match(badge.getAttribute('style') || '', /--dsw-alias-state-warn-primary/);
  } finally {
    await degradedMount.unmount();
    await degraded.cleanup();
  }

  const healthy = await withPlugin({ snapshot: snapshotPayload({ count: 3 }) });
  const healthyMount = await mount(React.createElement(healthy.icon, { size: 16 }));
  try {
    await settle();
    const badge = badgeOf(healthyMount.container);
    assert.equal(badge.hasAttribute('data-degraded'), false);
    assert.match(badge.getAttribute('style') || '', /--dsw-alias-brand-primary/);
    assert.doesNotMatch(badge.getAttribute('style') || '', /--dsw-alias-state-warn-primary/);
  } finally {
    await healthyMount.unmount();
    await healthy.cleanup();
  }
});

test('badge: colours come from --dsw-alias-* tokens only', async () => {
  const plugin = await withPlugin({ snapshot: snapshotPayload({ count: 2 }) });
  const mounted = await mount(React.createElement(plugin.icon, { size: 16 }));
  try {
    await settle();
    const style = badgeOf(mounted.container).getAttribute('style') || '';
    const colours = [...style.matchAll(/(?:^|;)\s*(color|background(?:-color)?)\s*:\s*([^;]+)/g)].map((match) => match[2]);
    assert.ok(colours.length >= 2, 'the badge declares a colour and a background');
    for (const value of colours) {
      assert.match(value, /var\(--dsw-alias-/, `colour must come from a theme token: ${value}`);
    }
  } finally {
    await mounted.unmount();
    await plugin.cleanup();
  }
});

test('badge: follows the store when the panel finishes a check', async () => {
  const plugin = await withPlugin({
    snapshot: snapshotPayload({ count: 2 }),
    check: checkPayload(reportWithUpdates(5)),
  });
  const mounted = await mount(React.createElement(plugin.icon, { size: 16 }));
  try {
    await settle();
    assert.equal(badgeOf(mounted.container).textContent, '2');

    await act(async () => {
      await M.store.runCheck();
    });
    await settle();

    assert.equal(badgeOf(mounted.container).textContent, '5', 'the finished run must update the badge');
    const posts = plugin.fetchStub.calls.filter((call) => (call.init.method || 'GET').toUpperCase() === 'POST');
    assert.equal(posts.length, 1, 'the run itself is the only POST');
  } finally {
    await mounted.unmount();
    await plugin.cleanup();
  }
});

test('badge: a stale store verdict hides the badge even when the probe was fresh', async () => {
  const plugin = await withPlugin({ snapshot: snapshotPayload({ count: 4 }) });
  const mounted = await mount(React.createElement(plugin.icon, { size: 16 }));
  try {
    await settle();
    assert.equal(badgeOf(mounted.container).textContent, '4');

    await act(async () => {
      M.store.setState({ report: reportWithUpdates(4), phase: 'done', stale: true, degradedCount: 0, degraded: [] });
    });
    assert.equal(badgeOf(mounted.container), null, 'the store verdict wins over the earlier probe');
  } finally {
    await mounted.unmount();
    await plugin.cleanup();
  }
});

test('badge: unmounting releases the store subscription', async () => {
  const plugin = await withPlugin({ snapshot: snapshotPayload({ count: 1 }) });
  const mounted = await mount(React.createElement(plugin.icon, { size: 16 }));
  try {
    await settle();
    assert.equal(M.activeBadgeSubscriptions(), 1);
    const before = plugin.fetchStub.calls.length;

    await mounted.unmount();
    assert.equal(M.activeBadgeSubscriptions(), 0, 'the effect cleanup must unsubscribe');

    await act(async () => {
      M.store.setState({ report: reportWithUpdates(9), phase: 'done', stale: false });
    });
    assert.equal(plugin.fetchStub.calls.length, before, 'a released badge never probes again');
  } finally {
    await plugin.cleanup();
  }
});

/* ---------------------------------------------------------------- overlay -- */

test('overlay: nothing is rendered and nothing is fetched without a completion', async () => {
  const plugin = await withPlugin({ snapshot: snapshotPayload({ count: 9 }) });
  const mounted = await mount(React.createElement(plugin.overlay));
  try {
    await settle();
    assert.equal(mounted.container.childElementCount, 0, 'no completion event, no notice');
    assert.equal(plugin.fetchStub.calls.length, 0, 'the notice never probes on its own');
    assert.equal(M.getNotice(), null);
  } finally {
    await mounted.unmount();
    await plugin.cleanup();
  }
});

test('overlay: a finished run with actionable items shows the card', async () => {
  const plugin = await withPlugin({ check: checkPayload(reportWithUpdates(12)) });
  const mounted = await mount(React.createElement(plugin.overlay));
  try {
    await act(async () => {
      await M.store.runCheck();
    });
    await settle();

    const card = cardOf(mounted.container);
    assert.ok(card, 'a completed run with updates must show the notice');
    assert.equal(mounted.container.childElementCount, 1, 'the card is the only element the entry renders');
    assert.equal(card.getAttribute('role'), 'status');
    assert.equal(card.getAttribute('aria-live'), 'polite');
    assert.match(card.textContent, /诊断完成/);
    assert.match(card.textContent, /12 项有可用更新/);

    const buttons = [...card.querySelectorAll('button')].map((button) => button.textContent);
    assert.deepEqual(buttons, ['查看看板', '忽略']);

    // Window regions (0.2.2-rc.1 upgrade guide): the visible box declares itself.
    assert.equal(card.hasAttribute('data-window-drag-exclude'), true);
    assert.match(card.getAttribute('style') || '', /pointer-events:\s*auto/);
    assert.match(card.getAttribute('style') || '', /position:\s*fixed/);
  } finally {
    await mounted.unmount();
    await plugin.cleanup();
  }
});

test('overlay: a run without actionable items and a fast run stay silent', async () => {
  const clean = await withPlugin({ check: checkPayload(reportWithUpdates(0)) });
  const cleanMount = await mount(React.createElement(clean.overlay));
  try {
    await act(async () => {
      await M.store.runCheck();
    });
    await settle();
    assert.equal(cardOf(cleanMount.container), null, 'nothing actionable, nothing to announce');
    assert.equal(clean.clock.size, 0, 'no timer is armed for a notice that never appears');
  } finally {
    await cleanMount.unmount();
    await clean.cleanup();
  }

  const fast = await withPlugin({ check: checkPayload(reportWithUpdates(4), 'fast') });
  const fastMount = await mount(React.createElement(fast.overlay));
  try {
    await act(async () => {
      await M.store.runCheck({ mode: 'fast' });
    });
    await settle();
    assert.equal(cardOf(fastMount.container), null, 'a fast result is not an upgrade conclusion');
  } finally {
    await fastMount.unmount();
    await fast.cleanup();
  }
});

test('overlay: restoring a cached snapshot is not a completion event', async () => {
  const plugin = await withPlugin({ snapshot: snapshotPayload({ count: 6 }) });
  const mounted = await mount(React.createElement(plugin.overlay));
  try {
    await act(async () => {
      M.store.setState({ phase: 'done', report: reportWithUpdates(6), stale: false, mode: 'full' });
    });
    await settle();
    assert.equal(cardOf(mounted.container), null, 'idle → done is a restore, not a finished run');
  } finally {
    await mounted.unmount();
    await plugin.cleanup();
  }
});

test('overlay: the notice disappears on its own after 20 s', async () => {
  const plugin = await withPlugin({ check: checkPayload(reportWithUpdates(3)) });
  const mounted = await mount(React.createElement(plugin.overlay));
  try {
    await act(async () => {
      await M.store.runCheck();
    });
    await settle();
    assert.ok(cardOf(mounted.container));
    assert.equal(plugin.clock.size, 1, 'exactly one auto-dismiss timer');
    assert.equal(M.AUTO_DISMISS_MS, 20000);

    await act(async () => {
      plugin.clock.advance(19999);
    });
    assert.ok(cardOf(mounted.container), 'still visible just before 20 s');

    await act(async () => {
      plugin.clock.advance(1);
    });
    assert.equal(cardOf(mounted.container), null, 'gone at 20 s');
    assert.equal(M.getNotice(), null);
    assert.equal(plugin.clock.size, 0, 'the timer fired and left nothing pending');
  } finally {
    await mounted.unmount();
    await plugin.cleanup();
  }
});

test('overlay: 忽略 dismisses the notice and cancels its timer', async () => {
  const plugin = await withPlugin({ check: checkPayload(reportWithUpdates(3)) });
  const mounted = await mount(React.createElement(plugin.overlay));
  try {
    await act(async () => {
      await M.store.runCheck();
    });
    await settle();
    const dismiss = [...cardOf(mounted.container).querySelectorAll('button')].find((button) => button.textContent === '忽略');
    assert.ok(dismiss, 'the notice offers 忽略');

    await click(dismiss);
    assert.equal(cardOf(mounted.container), null);
    assert.equal(M.getNotice(), null);
    assert.equal(plugin.clock.size, 0, 'dismissal must cancel the auto-dismiss timer');
  } finally {
    await mounted.unmount();
    await plugin.cleanup();
  }
});

test('overlay: 查看看板 selects the panel, focuses it and dismisses', async () => {
  const selected = [];
  const panelRoot = document.createElement('div');
  panelRoot.setAttribute('data-dsh-cli-doctor', '');
  const panelButton = document.createElement('button');
  panelButton.textContent = '一键诊断';
  panelRoot.appendChild(panelButton);
  document.body.appendChild(panelRoot);

  const plugin = await withPlugin({
    layout: { selectPanel: (id) => selected.push(id) },
    check: checkPayload(reportWithUpdates(3)),
  });
  const mounted = await mount(React.createElement(plugin.overlay));
  try {
    await act(async () => {
      await M.store.runCheck();
    });
    await settle();
    const open = [...cardOf(mounted.container).querySelectorAll('button')].find((button) => button.textContent === '查看看板');
    assert.ok(open, 'the notice offers 查看看板');

    await click(open);
    assert.deepEqual(selected, ['cli-doctor'], 'the shell must be asked for this plugin\'s panel');
    assert.equal(document.activeElement, panelButton, 'focus moves into the panel');
    assert.equal(cardOf(mounted.container), null);
    assert.equal(plugin.clock.size, 0);
  } finally {
    await mounted.unmount();
    await plugin.cleanup();
    panelRoot.remove();
  }
});

test('overlay: a layout without selectPanel (or one that throws) still dismisses', async () => {
  for (const layout of [null, {}, { selectPanel: () => { throw new Error('main panel "cli-doctor" is not registered'); } }]) {
    const plugin = await withPlugin({ layout, check: checkPayload(reportWithUpdates(2)) });
    const mounted = await mount(React.createElement(plugin.overlay));
    try {
      await act(async () => {
        await M.store.runCheck();
      });
      await settle();
      const open = [...cardOf(mounted.container).querySelectorAll('button')].find((button) => button.textContent === '查看看板');
      await click(open);
      assert.equal(cardOf(mounted.container), null, 'the notice never survives its own action');
      assert.equal(plugin.clock.size, 0);
    } finally {
      await mounted.unmount();
      await plugin.cleanup();
    }
  }
});

test('overlay: disposal removes the registration, the timer and the notice', async () => {
  const plugin = await withPlugin({ check: checkPayload(reportWithUpdates(4)) });
  const mounted = await mount(React.createElement(plugin.overlay));
  try {
    await act(async () => {
      await M.store.runCheck();
    });
    await settle();
    assert.ok(cardOf(mounted.container));
    assert.equal(plugin.clock.size, 1);

    await act(async () => {
      plugin.dispose();
    });
    assert.equal(M.getNotice(), null, 'dispose drops the notice');
    assert.equal(plugin.clock.size, 0, 'dispose cancels the auto-dismiss timer');
    assert.equal(plugin.registerCalls[2].disposed, true, 'dispose releases the overlay registration');

    // A later completion must not resurrect a notice from a disposed plugin.
    await act(async () => {
      await M.store.runCheck();
    });
    await settle();
    assert.equal(M.getNotice(), null, 'a disposed plugin never announces again');
  } finally {
    await mounted.unmount();
    await plugin.cleanup();
  }
});

test('overlay: a completion that happens while the seat is unmounted is still announced', async () => {
  const plugin = await withPlugin({ check: checkPayload(reportWithUpdates(2)) });
  try {
    await act(async () => {
      await M.store.runCheck();
    });
    assert.equal(M.getNotice().count, 2, 'the controller holds the notice for the shell to mount');
    assert.equal(plugin.clock.size, 1);
  } finally {
    await plugin.cleanup();
  }
});
