import { useSyncExternalStore } from 'react';
import { createListeners } from './deviceValue';

/**
 * Room mode (N474, user 2026-12-06: "room/walls editing is not done so often that it would make sense to be so
 * visible"): while off, the project panel has no Room section and the 3D view has no wall tools; while on, the panel
 * shows only the room and the 3D view shows the wall tools. A view state of this page only: never saved, off on every
 * load.
 */
const { subscribe, notify } = createListeners();
let on = false;
const offHooks = new Set<() => void>();

/** Runs `fn` each time Room mode turns off: the wall tools of the 3D view turn off with it. */
export function onRoomModeOff(fn: () => void) {
  offHooks.add(fn);
}

export function setRoomMode(v: boolean) {
  if (on === v) return;
  on = v;
  if (!v) offHooks.forEach((f) => f());
  notify();
}

export function useRoomMode(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => on,
    () => false,
  );
}
