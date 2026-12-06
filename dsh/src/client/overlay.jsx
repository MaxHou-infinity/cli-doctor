/**
 * N4 completion notice for the frame-wide `shell.overlay` layer.
 *
 * The shell's overlay layer is click-through and unowned by any feature
 * (slot catalog: "a badge, a toast stack or a status pill all belong here"), so
 * this module registers one additive entry and renders nothing until a
 * diagnosis actually completes with something to act on (CONTRACT.md §v2.16).
 *
 * The notice is information-level: it never blocks input, disappears on its own
 * after {@link AUTO_DISMISS_MS}, and offers exactly two actions — 「查看看板」
 * (switch to the panel and focus it) and 「忽略」.
 *
 * Because the card can sit over the window's drag strip on macOS Desktop, its
 * visible box declares `data-window-drag-exclude` (0.2.2-rc.1 upgrade guide,
 * "window drag regions": an interactive viewport without nested drag rows marks
 * its visible viewport element). There is no nested drag row here, so
 * `data-window-drag-controls` is not needed.
 *
 * @module dsh-cli-doctor/client/overlay
 */
import { useEffect, useState } from 'react';
import { useTranslate } from './use-translate.js';
import { summarize } from './view.js';

/** Seat this notice occupies. */
export const OVERLAY_SEAT = 'shell.overlay';
/** Cell key: a fresh id sits beside the shipped entries instead of replacing one. */
export const OVERLAY_ID = 'cli-doctor.notify';
/** Position among the layer's entries (they only order among themselves). */
export const OVERLAY_ORDER = 60;
/** Registration label; the layer does not project one, it is diagnostics only. */
export const OVERLAY_LABEL = 'CLI Doctor 通知';
/** An information-level notice disappears on its own after this long. */
export const AUTO_DISMISS_MS = 20000;

/**
 * Visible copy, kept in one place as the built-in Chinese fallback.
 *
 * The rendered notice reads the active locale through `useTranslate()`
 * (CONTRACT.md §v2.17); these constants stay exported for the shell tests and
 * for a runtime without the locale service.
 */
export const OVERLAY_TEXT = {
  summary: '诊断完成',
  count: (count) => `${count} 项有可用更新`,
  open: '查看看板',
  dismiss: '忽略',
};

/** Real timers; tests inject a manual clock through {@link setNoticeClock}. */
const DEFAULT_CLOCK = {
  setTimeout: (callback, delay) => setTimeout(callback, delay),
  clearTimeout: (handle) => clearTimeout(handle),
};

let clock = DEFAULT_CLOCK;
let notice = null;
let timer = null;
let sequence = 0;
const listeners = new Set();

/**
 * Replace the notice's timer source (test seam).
 *
 * @param next - `{setTimeout, clearTimeout}` or anything else to restore the
 *   real timers.
 * @returns the clock now in effect.
 */
export function setNoticeClock(next) {
  clock = next && typeof next.setTimeout === 'function' && typeof next.clearTimeout === 'function'
    ? next
    : DEFAULT_CLOCK;
  return clock;
}

/** The notice currently on screen, or null. */
export function getNotice() {
  return notice;
}

/**
 * Subscribe to notice changes.
 *
 * @param listener - called after every change.
 * @returns the unsubscribe function.
 */
export function subscribeNotice(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Notify every subscriber; a broken subscriber must not break the notice. */
function emit() {
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch {
      /* ignore */
    }
  }
}

/** Drop the pending auto-dismiss timer, if any. */
function clearTimer() {
  if (timer === null) return;
  try {
    clock.clearTimeout(timer);
  } catch {
    /* a disposed clock must not break dismissal */
  }
  timer = null;
}

/**
 * Put one notice on screen and arm its auto-dismiss.
 *
 * @param candidate - `{count, checkedAt, mode}` from {@link completionNotice}.
 * @returns the notice now on screen, or null when nothing was shown.
 */
export function showNotice(candidate) {
  if (!candidate || typeof candidate !== 'object') return null;
  sequence += 1;
  notice = {
    id: sequence,
    count: candidate.count,
    checkedAt: typeof candidate.checkedAt === 'string' && candidate.checkedAt ? candidate.checkedAt : null,
    mode: typeof candidate.mode === 'string' && candidate.mode ? candidate.mode : null,
  };
  clearTimer();
  timer = clock.setTimeout(() => {
    timer = null;
    dismissNotice();
  }, AUTO_DISMISS_MS);
  // Node (unit tests) returns a Timeout with unref; browsers return a number.
  if (timer && typeof timer.unref === 'function') timer.unref();
  emit();
  return notice;
}

/**
 * Take the notice off screen and cancel its timer.
 *
 * @returns whether a notice was actually on screen.
 */
export function dismissNotice() {
  const had = notice !== null;
  clearTimer();
  notice = null;
  if (had) emit();
  return had;
}

/**
 * Clear the notice and its timer without emitting a dismissal event.
 *
 * The plugin's disposer calls this, so a disposed plugin leaves neither a
 * pending timer nor a notice behind (CONTRACT.md §v2.16).
 */
export function resetNotice() {
  clearTimer();
  notice = null;
  emit();
}

/**
 * How many tools in a store state have an available update.
 *
 * @param state - a store state (null tolerated).
 * @returns the 「有可用更新」 count, 0 when there is nothing actionable.
 */
export function actionableCount(state) {
  const record = state && typeof state === 'object' ? state : null;
  const report = record && record.report;
  if (!report || typeof report !== 'object' || Array.isArray(report)) return 0;
  try {
    const count = Number(summarize(report).updateCount);
    return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  } catch {
    return 0;
  }
}

/**
 * The notice a store transition earns, if any.
 *
 * Only a run that was actually in flight and has just finished counts as a
 * completion event — restoring a cached snapshot on mount is not one, so the
 * notice can never pop up on its own. A fast run is excluded because its
 * result is not an upgrade conclusion (CONTRACT.md §v2.15).
 *
 * @param previous - the store state before the change.
 * @param next - the store state after the change.
 * @returns `{count, checkedAt, mode}` or null when nothing should be shown.
 */
export function completionNotice(previous, next) {
  if (!previous || typeof previous !== 'object' || !next || typeof next !== 'object') return null;
  if (previous.phase !== 'running' || next.phase !== 'done') return null;
  if (next.mode === 'fast') return null;
  const count = actionableCount(next);
  if (count <= 0) return null;
  return {
    count,
    checkedAt: typeof next.checkedAt === 'string' && next.checkedAt ? next.checkedAt : null,
    mode: typeof next.mode === 'string' && next.mode ? next.mode : null,
  };
}

/**
 * Watch a store for completions and show the notice they earn.
 *
 * @param store - `{getState, subscribe}` (the module store).
 * @returns the unsubscribe function.
 */
export function watchCompletions(store) {
  if (!store || typeof store.getState !== 'function' || typeof store.subscribe !== 'function') return () => {};
  let previous = store.getState();
  return store.subscribe(() => {
    const next = store.getState();
    const candidate = completionNotice(previous, next);
    previous = next;
    if (candidate) showNotice(candidate);
  });
}

let openPanelHandler = null;

/**
 * Install the action 「查看看板」 performs (set by `apply`, cleared on dispose).
 *
 * @param handler - a function switching to the panel, or null to remove it.
 */
export function setOpenPanelHandler(handler) {
  openPanelHandler = typeof handler === 'function' ? handler : null;
}

/** Run the installed open-panel action; never throws. */
function requestOpenPanel() {
  if (!openPanelHandler) return false;
  try {
    return openPanelHandler() !== false;
  } catch {
    return false;
  }
}

/** The card: click-through layer, so this box opts back into pointer events. */
const CARD_STYLE = {
  position: 'fixed',
  top: '40px',
  left: '50%',
  transform: 'translateX(-50%)',
  zIndex: 1100,
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  maxWidth: 'min(640px, calc(100vw - 48px))',
  padding: '12px 16px',
  borderRadius: 'var(--dsw-radius-lg, 12px)',
  border: '1px solid var(--dsw-alias-border-l1, transparent)',
  background: 'var(--dsw-alias-toast-bg, var(--dsw-alias-bg-layer-2, transparent))',
  color: 'var(--dsw-alias-toast-label, var(--dsw-alias-label-primary, inherit))',
  boxShadow: 'var(--dsw-shadow-lv3, none)',
  fontFamily: 'inherit',
  fontSize: '14px',
  lineHeight: '22px',
  pointerEvents: 'auto',
};

const TEXT_STYLE = { minWidth: 0 };

const ACTIONS_STYLE = { display: 'inline-flex', alignItems: 'center', gap: '8px', flex: 'none' };

const BUTTON_STYLE = {
  padding: '4px 10px',
  borderRadius: 'var(--dsw-radius-sm, 6px)',
  fontFamily: 'inherit',
  fontSize: '13px',
  lineHeight: '18px',
  cursor: 'pointer',
  pointerEvents: 'auto',
};

const PRIMARY_BUTTON_STYLE = {
  ...BUTTON_STYLE,
  border: '1px solid var(--dsw-alias-brand-primary, #2563eb)',
  color: 'var(--dsw-alias-brand-primary, #2563eb)',
  background: 'var(--dsw-alias-bg-layer-2, transparent)',
};

const QUIET_BUTTON_STYLE = {
  ...BUTTON_STYLE,
  border: '1px solid var(--dsw-alias-border-l2, transparent)',
  color: 'var(--dsw-alias-label-secondary, inherit)',
  background: 'transparent',
};

/**
 * The completion notice; renders nothing while there is no notice.
 *
 * @returns the notice card, or null.
 */
export function CliDoctorOverlay() {
  const t = useTranslate();
  const [current, setCurrent] = useState(getNotice);

  useEffect(() => subscribeNotice(() => setCurrent(getNotice())), []);

  if (!current) return null;

  return (
    <div
      data-dsh-cli-doctor-overlay="notice"
      data-window-drag-exclude="true"
      role="status"
      aria-live="polite"
      style={CARD_STYLE}
    >
      <span style={TEXT_STYLE}>
        {t('overlay.summary')} · {t('overlay.count', { count: current.count })}
      </span>
      <span style={ACTIONS_STYLE}>
        <button
          type="button"
          data-dsh-cli-doctor-overlay-open=""
          style={PRIMARY_BUTTON_STYLE}
          onClick={() => {
            requestOpenPanel();
            dismissNotice();
          }}
        >
          {t('overlay.open')}
        </button>
        <button
          type="button"
          data-dsh-cli-doctor-overlay-dismiss=""
          style={QUIET_BUTTON_STYLE}
          onClick={() => {
            dismissNotice();
          }}
        >
          {t('overlay.dismiss')}
        </button>
      </span>
    </div>
  );
}
