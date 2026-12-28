import { describe, expect, it } from 'vitest';
import { openingsMeet, reachesArc, type Clearance } from '@furniture-builder/core/clearance';
import { yawPoint } from '@furniture-builder/core/geometry';
import type { Box } from '@furniture-builder/core/types';

// G-612: a door swing on a piece turned by a typed angle is compared as a quarter circle, not as its box.

const box = (x: number, z: number, w: number, d: number, deg = 0): Box => ({
  x,
  y: 0,
  z,
  w,
  h: 700,
  d,
  ...(deg ? { yaw: { deg, cx: 0, cz: 0 } } : {}),
});
/** A door hinged at the back left corner of its swing box. */
const swing = (deg: number): Clearance => ({
  panelId: 'p',
  label: 'Door',
  box: box(0, 0, 600, 600, deg),
  need: 600,
  arc: { pivot: [0, 0], r2: 600 * 600 },
});
/** A 20 mm square around the point (x, z) of the unturned swing frame, turned with the swing. */
const at = (x: number, z: number, deg: number): Box => {
  const [wx, wz] = deg ? yawPoint({ deg, cx: 0, cz: 0 }, x, z) : [x, z];
  return box(Math.round(wx) - 10, Math.round(wz) - 10, 20, 20);
};

describe.each([0, 30, 45, -60])('a door swing turned by %i°', (deg) => {
  it('is reached inside the quarter circle', () => {
    expect(reachesArc(swing(deg), at(300, 300, deg))).toBe(true);
  });
  it('is not reached in the corner of its box, outside the quarter circle', () => {
    expect(reachesArc(swing(deg), at(580, 580, deg))).toBe(false);
  });
});

describe('two swings, one of them turned', () => {
  const other = (x: number, z: number): Clearance => ({
    ...swing(0),
    box: box(x - 600, z - 600, 600, 600),
    arc: { pivot: [x, z], r2: 600 * 600 },
  });
  it.each([1, 30, 45])('meet whichever is asked first (%i°)', (deg) => {
    for (const b of [other(600, 600), other(1150, 1150)]) {
      expect(openingsMeet(swing(deg), b)).toBe(openingsMeet(b, swing(deg)));
    }
  });
  it('meet when the quarter circles overlap and not when only the box corners do', () => {
    expect(openingsMeet(swing(1), other(600, 600))).toBe(true);
    expect(openingsMeet(swing(1), other(1150, 1150))).toBe(false);
  });
});
