import { createDeviceFlag } from './createDeviceFlag';

/**
 * Solid or see-through room walls in the 3D view (ADR-145, G-272): a view setting kept on this device only
 * (localStorage, no telemetry — ADR-002), not saved in the project. Starts see-through, as walls looked before.
 */
const flag = createDeviceFlag('fb:solid-walls', false, ['yes', 'no']);

export const setSolidWalls = flag.set;

export function useSolidWalls(): boolean {
  return flag.use();
}
