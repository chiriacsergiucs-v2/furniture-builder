import { useSyncExternalStore } from 'react';
import { createListeners } from './deviceValue';
import { readLocal, writeLocal } from '../persist/localPrefs';

/**
 * The New-piece wizard as one live form (ADR-310): every step as a section, a sticky preview and the commit button in
 * the footer, in place of the step-by-step wizard. Off by default while it is a preview; the choice is kept on this
 * device only (localStorage, no telemetry — ADR-002).
 */
const KEY = 'fb:newWizard';
const { subscribe, notify } = createListeners();

/** Off unless 'on' is stored: the stepper stays the default until the user decides the flip (ADR-310). */
const parseNewWizard = (v: string | null): boolean => v === 'on';

let on = readLocal(KEY, parseNewWizard, false);

function setNewWizard(v: boolean) {
  on = v;
  writeLocal(KEY, v ? 'on' : 'off');
  notify();
}

export function useNewWizard(): [boolean, (v: boolean) => void] {
  return [useSyncExternalStore(subscribe, () => on), setNewWizard];
}
