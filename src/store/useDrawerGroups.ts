import { createDeviceFlag } from './createDeviceFlag';

/**
 * Drawer groups (ADR-313): the drawer shows one category of actions at a time. On by default since the user's pick
 * (2026-12-06: "On, old behind switch"), the full drawer behind the More switch; the choice is kept on this device only
 * (localStorage, no telemetry — ADR-002).
 */
const flag = createDeviceFlag('fb:drawerGroups', true);

/** Whether drawer groups are on, and the switch. */
export function useDrawerGroups(): [boolean, (v: boolean) => void] {
  return [flag.use(), flag.set];
}
