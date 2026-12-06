import { useSyncExternalStore } from 'react';
import { createListeners } from './deviceValue';
import { readLocal, writeLocal } from '../persist/localPrefs';

/**
 * Drawer groups (ADR-313): the drawer shows one category of actions at a time. On by default since the user's pick
 * (2026-12-06: "On, old behind switch"), the full drawer behind the More switch; the choice is kept on this device only
 * (localStorage, no telemetry — ADR-002).
 */
const KEY = 'fb:drawerGroups';
const { subscribe, notify } = createListeners();

const parse = (v: string | null): boolean => v !== 'off';

let on = readLocal(KEY, parse, true);

function setDrawerGroups(v: boolean) {
  on = v;
  writeLocal(KEY, v ? 'on' : 'off');
  notify();
}

/** Whether drawer groups are on, and the switch. */
export function useDrawerGroups(): [boolean, (v: boolean) => void] {
  return [useSyncExternalStore(subscribe, () => on), setDrawerGroups];
}
