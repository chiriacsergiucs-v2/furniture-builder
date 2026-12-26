import { createDeviceFlag } from './createDeviceFlag';

/**
 * The plan's **Snap** toggle (ADR-070): on by default (open question in the ADR). Kept on this device only
 * (localStorage, no telemetry — ADR-002); not part of the project document. Holding Alt while dragging places freely
 * whatever this says.
 */
const flag = createDeviceFlag('fb:plan-snap', true);

/** The toggle as it is now, for handlers outside React (ADR-094: a drop from the piece list). */
export const snapIsOn = flag.get;

export function useSnap(): [boolean, (v: boolean) => void] {
  return [flag.use(), flag.set];
}
