/** How a cabinet or corner unit is mounted (ADR-025, ADR-328). A leaf: it imports no other module. */
export type UnitMount = 'floor' | 'wall' | 'wall-fixed';

/** Off the floor: on brackets and a rail ('wall') or anchored to a wall cover ('wall-fixed'). No plinth either way. */
export const offFloor = (mount: UnitMount | undefined): boolean =>
  mount === 'wall' || mount === 'wall-fixed';
