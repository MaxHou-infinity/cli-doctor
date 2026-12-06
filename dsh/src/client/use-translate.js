/**
 * React binding for the locale runtime (CONTRACT.md §v2.17).
 *
 * The runtime in `./locale.js` stays React-free so `view.js`, `report.js` and
 * `api.js` can import the dictionaries without pulling a renderer in. This
 * module is the only place that turns the runtime into a hook: components
 * re-render whenever the active dictionary set or the active locale changes
 * (a dictionary registration bumps the platform locale revision, and so does a
 * language switch), so slot-rendered copy follows a language switch live.
 *
 * `useSyncExternalStore` is used when the runtime offers it (React 18+) and
 * degrades to `useState`/`useEffect` otherwise, exactly like `./store.js`.
 *
 * @module dsh-cli-doctor/client/use-translate
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { getLocaleRevision, getTranslate, subscribeLocale } from './locale.js';

/**
 * The translate function for the active locale, re-rendering on every change.
 *
 * @returns `(key, params?) => string`; the built-in Chinese fallback when no
 *   locale service is available.
 */
export function useTranslate() {
  if (typeof useSyncExternalStore === 'function') {
    useSyncExternalStore(subscribeLocale, getLocaleRevision, getLocaleRevision);
    return getTranslate();
  }
  const [, setRevision] = useState(getLocaleRevision);
  useEffect(() => subscribeLocale(() => setRevision(getLocaleRevision())), []);
  return getTranslate();
}
