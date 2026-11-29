import { useSyncExternalStore } from 'react';
import { createListeners } from './deviceValue';
import { readLocal, writeLocal } from '../persist/localPrefs';

/**
 * The New-piece wizard as one live form (ADR-310): every step as a section, a sticky preview and the commit button in
 * the footer, in place of the step-by-step wizard. On by default since the user's pick (2026-11-29: "On by default, old behind switch"), the stepper behind the More switch; the choice is kept on this
 * device only (localStorage, no telemetry — ADR-002).
 */
const KEY = 'fb:newWizard';
const { subscribe, notify } = createListeners();

/** On unless 'off' is stored: the one form is the default, the stepper is one switch away (ADR-310). */
const parseNewWizard = (v: string | null): boolean => v !== 'off';

let on = readLocal(KEY, parseNewWizard, true);

function setNewWizard(v: boolean) {
  on = v;
  writeLocal(KEY, v ? 'on' : 'off');
  notify();
}

export function useNewWizard(): [boolean, (v: boolean) => void] {
  return [useSyncExternalStore(subscribe, () => on), setNewWizard];
}
