// The wall ring as the room (packages/core/src/roomWalls.ts): per-mesh slices, hole loops from the triangle winding.
import { describe, expect, it } from 'vitest';
import { sliceTriangles, type Segment } from '@furniture-builder/core/roomScan';
import { holeLoops, roomWallLoop } from '@furniture-builder/core/roomWalls';

type P = [number, number];
const rect = (x0: number, z0: number, x1: number, z1: number): P[] => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];
const shoelace = (p: P[]) =>
  p.reduce(
    (a, q, i) => a + (q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1]),
    0,
  ) / 2;

/**
 * Side faces of a prism over `poly` as a triangle soup. `faces: 'out'` has the normals pointing away from the polygon
 * (a solid box), 'in' towards its inside (the inner face of a wall ring, a scan shell's room surface).
 */
function sides(poly: P[], y0: number, y1: number, faces: 'out' | 'in'): number[] {
  // The normal of (p0, q0, q1) points left of the walk p to q: counter-clockwise walks face inward.
  const ccw = shoelace(poly) > 0;
  const walk = (faces === 'in') === ccw ? poly : poly.slice().reverse();
  const out: number[] = [];
  for (let i = 0; i < walk.length; i++) {
    const [p, q] = [walk[i], walk[(i + 1) % walk.length]];
    out.push(p[0], y0, p[1], q[0], y0, q[1], q[0], y1, q[1]);
    out.push(p[0], y0, p[1], q[0], y1, q[1], p[0], y1, p[1]);
  }
  return out;
}
const slice = (tris: number[], y: number) => sliceTriangles(Float32Array.from(tris), null, y);
const box = (...a: [number, number, number, number]) => sides(rect(...a), 0, 2.6, 'out');
const bounds = (s: Segment[]) => {
  const xs = s.flatMap((q) => [q[0], q[2]]),
    zs = s.flatMap((q) => [q[1], q[3]]);
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
};

/** The largest hole loop of the slices, as `roomWallLoop` takes it at one height. */
const roomLoopFromSlices = (perMesh: Parameters<typeof holeLoops>[0]) => {
  try {
    if (!Array.isArray(perMesh)) return undefined;
    const { loops, skipped } = holeLoops(perMesh);
    return loops.length ? { segments: loops[0].segments, area: loops[0].area, skipped } : undefined;
  } catch {
    return undefined;
  }
};

describe('sliceTriangles orientation', () => {
  it('walks every segment with the solid on its left', () => {
    // A box 0..2 by 0..1: a counter-clockwise walk in the (x, z) plane has the solid inside it.
    const s = slice(box(0, 0, 2, 1), 1);
    const a = s.reduce((t, q) => t + (q[0] * q[3] - q[2] * q[1]), 0) / 2;
    expect(a).toBeCloseTo(2, 6);
  });
});

describe('holeLoops', () => {
  const ring = [
    ...sides(rect(0, 0, 6, 5), 0, 2.6, 'out'),
    ...sides(rect(0.2, 0.2, 5.8, 4.8), 0, 2.6, 'in'),
  ];

  it('gives the inner loop of a hollow ring', () => {
    const r = roomLoopFromSlices([slice(ring, 1.3)]);
    expect(r).toBeDefined();
    expect(r!.area).toBeCloseTo(5.6 * 4.6, 4);
    expect(r!.skipped).toBe(0);
    const b = bounds(r!.segments);
    expect(b[0]).toBeCloseTo(0.2, 5);
    expect(b[3]).toBeCloseTo(4.8, 5);
  });

  it('gives no room for a solid box alone', () => {
    expect(roomLoopFromSlices([slice(box(0, 0, 4, 3), 1)])).toBeUndefined();
  });

  it('takes the room surface of a scan shell, not the furniture inside it', () => {
    const shell = sides(rect(0, 0, 4, 3), 0, 2.5, 'in');
    const sofa = box(1, 1, 3, 2);
    const r = roomLoopFromSlices([slice(sofa, 1), slice(shell, 1)]);
    expect(r!.area).toBeCloseTo(12, 4);
    expect(bounds(r!.segments)).toEqual([0, 0, 4, 3].map((v) => expect.closeTo(v, 5)));
  });

  it('gives none when the ring is broken at the height', () => {
    // Three wall boxes of the ring: one side is open.
    const broken = [...box(0, -0.2, 6, 0), ...box(0, 5, 6, 5.2), ...box(-0.2, -0.2, 0, 5.2)];
    expect(roomLoopFromSlices([slice(broken, 1.3)])).toBeUndefined();
  });

  it('reads the winding, so a ring turned inside out gives its outer loop', () => {
    const flipped = [
      ...sides(rect(0, 0, 6, 5), 0, 2.6, 'in'),
      ...sides(rect(0.2, 0.2, 5.8, 4.8), 0, 2.6, 'out'),
    ];
    const r = roomLoopFromSlices([slice(flipped, 1.3)]);
    expect(r!.area).toBeCloseTo(30, 4);
  });

  it('counts a piece that is not a closed loop and keeps going', () => {
    const open: Segment[] = [[0, 0, 1, 0]];
    const r = roomLoopFromSlices([open, slice(ring, 1.3)]);
    expect(r!.skipped).toBe(1);
    expect(r!.area).toBeCloseTo(5.6 * 4.6, 4);
  });

  it('never throws on garbage', () => {
    for (const bad of [
      undefined,
      null,
      7,
      [],
      [[]],
      [[[NaN, 0, 1, 1]]],
      [[[0, 0, 0, 0]]],
      [[[0, 0, 1]]],
      [undefined],
    ])
      expect(roomLoopFromSlices(bad as unknown as Segment[][])).toBeUndefined();
  });
});

describe('roomWallLoop', () => {
  it('takes the height where the ring is closed, the earlier one on a tie', () => {
    const low = sides(rect(0, 0, 6, 5), 0, 0.9, 'out').concat(
      sides(rect(0.2, 0.2, 5.8, 4.8), 0, 0.9, 'in'),
    );
    const high = sides(rect(0, 0, 6, 5), 2.1, 2.6, 'out').concat(
      sides(rect(0.2, 0.2, 5.8, 4.8), 2.1, 2.6, 'in'),
    );
    const r = roomWallLoop(0, 2.6, (y) => [slice(low, y), slice(high, y)]);
    // 0.5 (1.3 m) meets nothing; 0.15 (0.39 m) is the first fraction that does.
    expect(r?.aboveFloorMm).toBe(390);
    expect(r?.area).toBeCloseTo(5.6 * 4.6, 4);
    const whole = roomWallLoop(0, 2.6, (y) => [slice(low.concat(high), y)]);
    expect(whole?.aboveFloorMm).toBe(390);
    expect(roomWallLoop(0, 2.6, () => [])).toBeUndefined();
    expect(roomWallLoop(1, 1, () => [])).toBeUndefined();
    expect(
      roomWallLoop(0, 2.6, () => {
        throw new Error('x');
      }),
    ).toBeUndefined();
  });
});

describe('roomWallLoop picks the first good height, then the next loop (G-635)', () => {
  // A room 4 x 3 m whose top 0.6 m has a recess 0.5 m deep in one wall: its loop up there is larger but is not the room.
  const room = sides(rect(0, 0, 4, 3), 0, 2.6, 'in');
  const recess = sides(rect(0, 0, 4.5, 3), 0, 2.6, 'in');
  const sliceAt = (y: number) => [slice(y < 2 ? room : recess, y)];

  it('takes the first fraction in preference order, not the largest loop', () => {
    const r = roomWallLoop(0, 2.6, sliceAt);
    // 0.5 (1.3 m) is the first fraction; the largest-area rule took 0.85 (2.21 m) with the recess.
    expect(r?.aboveFloorMm).toBe(1300);
    expect(r?.area).toBeCloseTo(12, 4);
  });

  it('tries the next loop at a height when the largest one makes no outline', () => {
    // An off-axis bay: one wall about 11 degrees off, larger than the square room next to it.
    const bay = sides(
      [
        [0, 0],
        [6, 0],
        [7, 5],
        [0, 5],
      ],
      0,
      2.6,
      'in',
    );
    const square = sides(rect(10, 10, 14, 13), 0, 2.6, 'in');
    const r = roomWallLoop(0, 2.6, (y) => [slice(bay, y), slice(square, y)]);
    expect(r?.aboveFloorMm).toBe(1300);
    expect(r?.area).toBeCloseTo(12, 4);
    expect(bounds(r!.segments)).toEqual([10, 10, 14, 13].map((v) => expect.closeTo(v, 5)));
    // The largest loop is still the bay: only the outline test moves past it.
    expect(roomLoopFromSlices([slice(bay, 1.3), slice(square, 1.3)])?.area).toBeCloseTo(32.5, 4);
  });

  it('gives none when the caller accepts no loop at any height', () => {
    let asked = 0;
    const r = roomWallLoop(0, 2.6, sliceAt, () => {
      asked++;
      return false;
    });
    expect(r).toBeUndefined();
    // One loop at each of the nine heights.
    expect(asked).toBe(9);
  });
});
