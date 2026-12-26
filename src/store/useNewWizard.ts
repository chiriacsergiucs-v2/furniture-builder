import { createDeviceFlag } from './createDeviceFlag';

/**
 * The New-piece wizard as one live form (ADR-310): every step as a section, a sticky preview and the commit button in
 * the footer, in place of the step-by-step wizard. On by default since the user's pick (2026-11-29: "On by default, old behind switch"), the stepper behind the More switch; the choice is kept on this
 * device only (localStorage, no telemetry — ADR-002).
 */
const flag = createDeviceFlag('fb:newWizard', true);

export function useNewWizard(): [boolean, (v: boolean) => void] {
  return [flag.use(), flag.set];
}
