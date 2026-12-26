import { useSyncExternalStore } from 'react';
import { createListeners } from './deviceValue';
import { readLocal, writeLocal } from '../persist/localPrefs';

/**
 * An on/off choice kept on this device only (localStorage, no telemetry — ADR-002). Only the word for the other
 * state changes `fallback`: nothing stored or unreadable leaves it. `words` are the stored texts for on and off.
 */
export function createDeviceFlag(
  key: string,
  fallback: boolean,
  [onWord, offWord]: readonly [string, string] = ['on', 'off'],
) {
  const { subscribe, notify } = createListeners();
  let on = readLocal(key, (v) => (fallback ? v !== offWord : v === onWord), fallback);
  return {
    /** The flag as it is now, for handlers outside React. */
    get: () => on,
    set(v: boolean) {
      on = v;
      writeLocal(key, v ? onWord : offWord);
      notify();
    },
    use: (): boolean =>
      useSyncExternalStore(
        subscribe,
        () => on,
        () => fallback,
      ),
  };
}
