// The room outline from the scan's floor (packages/core/src/roomFloor.ts): boards with gaps, an L-shaped floor, a turned floor,
// and the refusals (slanted edge, two floors, nothing usable). The wall-slice path needs a closed wall ring; this one
// does not (user 2026-11-29: a CAD living room with open wall gaps).
import { describe, expect, it } from 'vitest';
import { footprintFromFloor } from '@furniture-builder/core/roomFloor';

type Rect = [number, number, number, number]; // x0, z0, x1, z1 in metres

/** Two up-facing triangles per board, at height y, optionally turned by `deg` about the origin. */
function boards(rects: Rect[], y = 0, deg = 0): number[] {
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  const p = (x: number, z: number) => [x * c - z * s, x * s + z * c];
  const out: number[] = [];
  for (const [x0, z0, x1, z1] of rects) {
    const [a, b, d, e] = [p(x0, z0), p(x1, z0), p(x1, z1), p(x0, z1)];
    out.push(y, ...a, ...b, ...d, y, ...a, ...d, ...e);
  }
  return out;
}

/** A floor of boards 1.3 m long and 0.19 m wide with 2 mm gaps, as a CAD export lays them. */
function plankFloor(w: number, d: number, x0 = 0, z0 = 0): Rect[] {
  const out: Rect[] = [];
  for (let z = 0; z < d - 1e-9; z += 0.19)
    for (let x = 0; x < w - 1e-9; x += 1.3)
      out.push([
        x0 + x + 0.001,
        z0 + z + 0.001,
        x0 + Math.min(x + 1.298, w - 0.001),
        z0 + Math.min(z + 0.188, d - 0.001),
      ]);
  return out;
}

describe('footprintFromFloor', () => {
  it('reads a rectangle of boards with gaps to the millimetre', () => {
    const r = footprintFromFloor(boards(plankFloor(5.42, 3.8, 1.55, -6.7)));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.outline).toEqual([
      [0, 0],
      [5418, 0],
      [5418, 3797],
      [0, 3797],
    ]);
    expect(r.originM[0]).toBeCloseTo(1.551, 6);
    expect(r.originM[1]).toBeCloseTo(-6.699, 6);
    expect(r.straightened).toEqual([]);
  });

  it('reads an L-shaped floor and an alcove of a different board layout', () => {
    const r = footprintFromFloor(
      boards([...plankFloor(4, 3), [-1.5, 1, 0, 2.4], [-1.5, 1.2, -0.5, 1.8]]),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.outline.length).toBe(8);
  });

  it('turns a floor that is rotated 20 degrees back to the axes', () => {
    const r = footprintFromFloor(boards([[0, 0, 4, 3]], 0, 20));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.outline).toEqual([
      [0, 0],
      [4000, 0],
      [4000, 3000],
      [0, 3000],
    ]);
    expect(Math.abs(r.rotationDeg)).toBeCloseTo(20, 4);
  });

  it('fills a gap inside the floor, such as a missing board under furniture', () => {
    const rects = plankFloor(4, 3).filter(
      ([x0, z0]) => !(x0 > 1.2 && x0 < 2.8 && z0 > 0.7 && z0 < 1.5),
    );
    const r = footprintFromFloor(boards(rects));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.outline).toEqual([
      [0, 0],
      [3998, 0],
      [3998, 2998],
      [0, 2998],
    ]);
  });

  it('refuses a slanted floor edge without snapping it', () => {
    // A triangle floor: one edge is 45 degrees off the others.
    const r = footprintFromFloor([0, 0, 0, 4, 0, 0, 3, 0, 0, 4, 3]);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.problems.join(' ')).toMatch(/slanted or ragged/);
  });

  it('refuses two separate floor areas', () => {
    const r = footprintFromFloor(
      boards([
        [0, 0, 4, 3],
        [7, 0, 10, 3],
      ]),
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.problems.join(' ')).toMatch(/more than one separate floor/);
  });

  it('refuses empty, garbage and oversized input without throwing', () => {
    for (const bad of [[], [1, 2, 3], [NaN, 0, 0, 1, 0, 1, 1], boards([[0, 0, 40000, 40000]])]) {
      const r = footprintFromFloor(bad);
      expect(r.ok).toBe(false);
    }
    expect(footprintFromFloor(null as unknown as number[]).ok).toBe(false);
  });
});
