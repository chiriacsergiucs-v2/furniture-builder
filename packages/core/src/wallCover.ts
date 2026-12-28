/** The one fixing line of a unit anchored to a wall cover (ADR-328): guidance only, the user chooses (ADR-010). */
import type { HardwareItem, Id } from './types';

export const wallCoverFixing = (nodeId: Id): HardwareItem => ({
  nodeId,
  kind: 'wall-cover-fixing',
  label: 'Fixing through the wall cover: choose',
  quantity: 1,
  note: 'guidance: choose the fixings, how many and where, for your wall cover and the wall behind it',
});
