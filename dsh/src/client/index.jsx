/**
 * Browser half of the `dsh-cli-doctor` bundle plugin.
 *
 * Registers the three seats the contract fixes: a row in the sidebar shell's
 * global panel list (`sidebar.panellist`), the panel page in the layout's keyed
 * `main` slot (CONTRACT.md §3.3) and the frame-wide completion notice in
 * `shell.overlay` (CONTRACT.md §v2.16). All three go through `ctx.slots.inject`,
 * which fires only once the owning shell entry has declared the seat, so load
 * order between this plugin and the shell does not matter and a shell that
 * cannot serve a seat simply leaves the entry absent instead of failing boot.
 *
 * The Host half owns the read-only `/api/cli-doctor` routes; this module never
 * imports a `@deepseek-ai/*` value and requires only `react` /
 * `react/jsx-runtime` at bundle time. The one platform service the notice uses
 * — `layout.selectPanel` — is read lazily through `ctx.get`, so a runtime
 * without it still registers every seat.
 *
 * @module dsh-cli-doctor/client
 */
import { CliDoctorIcon } from './icon.jsx';
import { CliDoctorPanel } from './panel.jsx';
import {
  CliDoctorOverlay,
  OVERLAY_ID,
  OVERLAY_LABEL,
  OVERLAY_ORDER,
  OVERLAY_SEAT,
  resetNotice,
  setOpenPanelHandler,
  watchCompletions,
} from './overlay.jsx';
import {
  CliDoctorConfigPage,
  CONFIG_ENTRY_ID,
  CONFIG_KEY,
  CONFIG_SEAT,
  resetConfigForm,
  resolveConfigForm,
  setConfigForm,
} from './config-page.jsx';
import { EN, LOCALE_IDS, LOCALE_NAMESPACE, ZH, resetLocaleRuntime, setLocaleRuntime, zhTranslate } from './locale.js';
import { getState, resetStore, runCheck, setState, startRun, subscribe } from './store.js';

/** Sidebar row id, shared with the `main` slot key. */
export const PANEL_ID = 'cli-doctor';
/** Row order among the shell's global panel rows. */
export const PANEL_ORDER = 30;
/** Sidebar row label; the contract keeps it static (CONTRACT.md §v2.14). */
export const PANEL_LABEL = 'CLI Doctor';

/** Cordis services this client plugin needs. */
export const inject = ['slots'];

/** Diagnostic copy for a host whose client runtime exposes no slot registry. */
const MISSING_SLOTS = 'cli-doctor: client slot service unavailable; panel not registered';

/** Focusable descendants, in the order the panel offers them. */
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Best-effort console warning; a plugin must never take the shell down. */
function warn(message) {
  if (typeof console !== 'undefined' && typeof console.warn === 'function') console.warn(message);
}

/** Short readable form of a thrown value. */
function errorText(error) {
  return error && typeof error.message === 'string' && error.message ? error.message : String(error);
}

/**
 * Move focus into the mounted panel, if it is on screen.
 *
 * @returns whether an element was focused.
 */
function focusPanel() {
  if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return false;
  let root = null;
  try {
    root = document.querySelector('[data-dsh-cli-doctor]');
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

/**
 * Switch the shell to this plugin's panel and focus it.
 *
 * `layout.selectPanel` throws when the panel is not registered (the shell keeps
 * the current panel), so the call is guarded: a notice must never break the GUI.
 *
 * @param ctx - client root context.
 * @returns whether the shell accepted the selection.
 */
function openPanel(ctx) {
  let selected = false;
  try {
    const layout = ctx && typeof ctx.get === 'function' ? ctx.get('layout') : null;
    if (layout && typeof layout.selectPanel === 'function') {
      layout.selectPanel(PANEL_ID);
      selected = true;
    }
  } catch (error) {
    warn(`cli-doctor: could not select the panel: ${errorText(error)}`);
  }
  focusPanel();
  return selected;
}

/**
 * Wire the platform's locale service in, when the runtime exposes one.
 *
 * `ctx.get('locale')` is optional: a runtime without the service keeps the
 * built-in Chinese dictionary (CONTRACT.md §v2.17). Dictionaries are registered
 * per locale through the untyped `register(ns, locale, dict)` form — a duplicate
 * (namespace, locale) from an HMR reload is contained instead of thrown — and
 * `bind(ns)` supplies the translate function the components render with.
 *
 * @param ctx - client root context.
 * @returns the disposers for every dictionary registration.
 */
function wireLocale(ctx) {
  const disposers = [];
  let locale = null;
  try {
    locale = ctx && typeof ctx.get === 'function' ? ctx.get('locale') : null;
  } catch (error) {
    warn(`cli-doctor: could not read the locale service: ${errorText(error)}`);
    locale = null;
  }
  if (!locale || typeof locale.register !== 'function' || typeof locale.bind !== 'function') {
    return disposers;
  }
  const dictionaries = { zh: ZH, en: EN };
  for (const id of LOCALE_IDS) {
    try {
      const dispose = locale.register(LOCALE_NAMESPACE, id, dictionaries[id]);
      if (typeof dispose === 'function') disposers.push(dispose);
    } catch (error) {
      // A namespace already owned by a previous instance is fine: `bind` still
      // resolves the dictionaries that instance registered.
      warn(`cli-doctor: could not register the ${id} dictionary: ${errorText(error)}`);
    }
  }
  try {
    const bound = locale.bind(LOCALE_NAMESPACE);
    // The platform translate function answers with the key itself when no
    // dictionary resolves it (a refused registration, a namespace owned by an
    // older instance, a locale this plugin does not ship). Falling back to the
    // built-in Chinese copy for exactly those keys is what keeps the panel from
    // ever rendering a raw key or a blank label (CONTRACT.md §v2.17).
    const translate = (key, params) => {
      let value;
      try {
        value = bound(key, params);
      } catch {
        return zhTranslate(key, params);
      }
      return typeof value === 'string' && value && value !== key ? value : zhTranslate(key, params);
    };
    setLocaleRuntime({ translate, face: locale });
  } catch (error) {
    warn(`cli-doctor: could not bind the locale namespace: ${errorText(error)}`);
    setLocaleRuntime(null);
  }
  return disposers;
}

/**
 * Mount the sidebar row, the panel page, the completion notice and the row's
 * Plugins-page configuration entry.
 *
 * Never throws: a failure while registering one seat is logged and the other
 * seats (plus the rest of the Web GUI) keep working — an external plugin must
 * not take the shell's boot down. Registration happens inside `ctx.effect` when
 * the runtime offers it, and the same disposer is also returned, so either
 * convention releases every seat; disposal is idempotent. Disposal also resets
 * the module store (CONTRACT.md §v2.3), the notice with its timer
 * (CONTRACT.md §v2.16), the locale runtime and the configuration form
 * (CONTRACT.md §v2.17, §v2.18), so an HMR reload or profile change inherits
 * neither a report, a pending notice, a dictionary nor a form from the previous
 * plugin instance.
 *
 * @param ctx - client root context (services: slots).
 * @returns disposer releasing every registration.
 */
export function apply(ctx) {
  const slots = ctx && ctx.slots;
  if (!slots || typeof slots.inject !== 'function' || typeof slots.register !== 'function') {
    warn(MISSING_SLOTS);
    return () => {};
  }

  const disposers = [];
  let disposed = false;
  let stopWatching = () => {};

  // Optional locale wiring first: the seats below render through the runtime.
  for (const dispose of wireLocale(ctx)) disposers.push(dispose);
  // Optional configuration form for the Plugins-page entry (§v2.18).
  const configForm = resolveConfigForm(ctx);
  if (configForm) setConfigForm(configForm);

  const disposeAll = () => {
    if (disposed) return;
    disposed = true;
    for (const dispose of disposers.splice(0)) {
      try {
        if (typeof dispose === 'function') dispose();
      } catch (error) {
        warn(`cli-doctor: disposal failed: ${errorText(error)}`);
      }
    }
    try {
      stopWatching();
    } catch (error) {
      warn(`cli-doctor: could not release the completion watcher: ${errorText(error)}`);
    }
    stopWatching = () => {};
    setOpenPanelHandler(null);
    resetNotice();
    resetStore();
    resetConfigForm();
    resetLocaleRuntime();
  };

  const register = (seat, options, component) => {
    try {
      const dispose = slots.inject(seat, () => slots.register(options, component));
      if (typeof dispose === 'function') disposers.push(dispose);
    } catch (error) {
      warn(`cli-doctor: could not register "${seat}": ${errorText(error)}`);
    }
  };

  register('sidebar.panellist', { name: 'sidebar.panellist', id: PANEL_ID, order: PANEL_ORDER, label: PANEL_LABEL }, CliDoctorIcon);
  register('main', { name: 'main', key: PANEL_ID }, CliDoctorPanel);
  register(OVERLAY_SEAT, { name: OVERLAY_SEAT, id: OVERLAY_ID, order: OVERLAY_ORDER, label: OVERLAY_LABEL }, CliDoctorOverlay);
  // The row's Plugins-page configuration (§v2.18). No `locale` option is
  // declared: the renderer treats a declared namespace without an installed
  // locale face as an assembly error, and this plugin must degrade silently.
  register(CONFIG_SEAT, { name: CONFIG_SEAT, key: CONFIG_KEY }, CliDoctorConfigPage);

  setOpenPanelHandler(() => openPanel(ctx));
  stopWatching = watchCompletions({ getState, subscribe });

  if (typeof ctx.effect === 'function') {
    try {
      ctx.effect(() => disposeAll, 'cli-doctor: slots');
    } catch {
      /* Older runtimes: the returned disposer below still releases every seat. */
    }
  }

  return disposeAll;
}

export { CliDoctorIcon, CliDoctorPanel, CliDoctorOverlay, CliDoctorConfigPage };

/* ------------------------------------------------------------------ seams -- */

/**
 * The module store, exposed so the bundle's own tests (and HMR diagnostics) can
 * drive a real run through the very instance the components read. Nothing in
 * the shell calls this.
 */
export const store = { getState, setState, subscribe, startRun, runCheck, resetStore };

export {
  BADGE_MAX,
  activeBadgeSubscriptions,
  badgeFromSnapshot,
  badgeFromState,
  formatBadgeCount,
} from './icon.jsx';

export {
  CONFIG_ENTRY_ID,
  CONFIG_FIELDS,
  CONFIG_KEY,
  CONFIG_SEAT,
  buildConfigOps,
  fieldValue,
  getConfigForm,
  parseFieldInput,
  readConfigState,
  resolveConfigForm,
  saveConfigOps,
  setConfigForm,
  subscribeConfigForm,
} from './config-page.jsx';

export {
  EN,
  LOCALE_IDS,
  LOCALE_NAMESPACE,
  ZH,
  createTranslate,
  getLocaleRevision,
  getTranslate,
  hasLocaleService,
  resetLocaleRuntime,
  setLocaleRuntime,
  subscribeLocale,
  toTranslate,
} from './locale.js';

export {
  AUTO_DISMISS_MS,
  OVERLAY_ID,
  OVERLAY_LABEL,
  OVERLAY_ORDER,
  OVERLAY_SEAT,
  OVERLAY_TEXT,
  actionableCount,
  completionNotice,
  dismissNotice,
  getNotice,
  resetNotice,
  setNoticeClock,
  showNotice,
  subscribeNotice,
  watchCompletions,
} from './overlay.jsx';
