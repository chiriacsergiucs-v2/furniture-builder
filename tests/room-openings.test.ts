import { describe, expect, it } from 'vitest';
import type { Pt } from '@furniture-builder/core/outline';
import { openingsFromTriangles } from '@furniture-builder/core/roomOpenings';
import type { ScanFrame } from '@furniture-builder/core/roomScanFrame';

// A 4000 x 3000 x 2600 mm room. Plan mm, x along the back wall, z away from it; wall i runs outline[i] -> outline[i+1].
const OUTLINE: Pt[] = [
  [0, 0],
  [4000, 0],
  [4000, 3000],
  [0, 3000],
];
const HEIGHT = 2600;
const THICK = 100;

/** Pieces of a wall in wall coordinates: u0..u1 from the start corner, y0..y1 above the floor. */
type Piece = [number, number, number, number];
type Tri = number[];

/** A plan-mm box as 12 triangles of plan points [x, y, z] (y up). */
function box(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  flip = false,
): Tri[] {
  const p = (x: number, y: number, z: number): number[] => [x, y, z];
  const c = [
    p(x0, y0, z0),
    p(x1, y0, z0),
    p(x1, y1, z0),
    p(x0, y1, z0),
    p(x0, y0, z1),
    p(x1, y0, z1),
    p(x1, y1, z1),
    p(x0, y1, z1),
  ];
  const quads = [
    [0, 1, 2, 3],
    [5, 4, 7, 6],
    [4, 0, 3, 7],
    [1, 5, 6, 2],
    [3, 2, 6, 7],
    [4, 5, 1, 0],
  ];
  const out: Tri[] = [];
  for (const [a, b, cc, d] of quads) {
    const t1 = [c[a], c[b], c[cc]],
      t2 = [c[a], c[cc], c[d]];
    out.push(
      flip ? [t1[0], t1[2], t1[1]].flat() : t1.flat(),
      flip ? [t2[0], t2[2], t2[1]].flat() : t2.flat(),
    );
  }
  return out;
}

/** The boxes of wall `i`, each piece THICK mm thick on the outside of the inner face. */
function wall(i: number, pieces: Piece[], flip = false): Tri[] {
  const a = OUTLINE[i],
    b = OUTLINE[(i + 1) % OUTLINE.length];
  const d = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
  const n = [-d[1], d[0]]; // one of the two normals; flip to point into the room below
  const cx = (a[0] + b[0]) / 2 + n[0],
    cz = (a[1] + b[1]) / 2 + n[1];
  const inside = cx > 0 && cx < 4000 && cz > 0 && cz < 3000;
  const inw = inside ? n : [-n[0], -n[1]];
  return pieces.flatMap(([u0, u1, y0, y1]) => {
    const [px, pz] = [a[0] + d[0] * u0, a[1] + d[1] * u0];
    const [qx, qz] = [a[0] + d[0] * u1, a[1] + d[1] * u1];
    const xs = [px, qx, px - inw[0] * THICK, qx - inw[0] * THICK],
      zs = [pz, qz, pz - inw[1] * THICK, qz - inw[1] * THICK];
    return box(Math.min(...xs), Math.max(...xs), y0, y1, Math.min(...zs), Math.max(...zs), flip);
  });
}

const LEN = (i: number) =>
  Math.abs(OUTLINE[(i + 1) % 4][0] - OUTLINE[i][0]) +
  Math.abs(OUTLINE[(i + 1) % 4][1] - OUTLINE[i][1]);
/** A whole wall with no opening. */
const solid = (i: number): Piece[] => [[0, LEN(i), 0, HEIGHT]];
/** A wall with one rectangular gap u0..u1, y0..y1 (four pieces around it; empty ones left out). */
function gapped(i: number, u0: number, u1: number, y0: number, y1: number): Piece[] {
  const all: Piece[] = [
    [0, u0, 0, HEIGHT],
    [u1, LEN(i), 0, HEIGHT],
    [u0, u1, 0, y0],
    [u0, u1, y1, HEIGHT],
  ];
  return all.filter(([a, b, c, d]) => b > a && d > c);
}

const FRAME: ScanFrame = { rotationDeg: 0, originM: [0, 0], floorM: 0 };

/** Plan mm triangles to world metres for a frame: the inverse of worldToPlan, floor at `floorM`. */
function world(tris: Tri[], f: ScanFrame): number[] {
  const p = (f.rotationDeg * Math.PI) / 180,
    c = Math.cos(p),
    s = Math.sin(p);
  const out: number[] = [];
  for (const t of tris)
    for (let k = 0; k < 3; k++) {
      const [px, y, pz] = [
        t[3 * k] / 1000 + f.originM[0],
        t[3 * k + 1] / 1000,
        t[3 * k + 2] / 1000 + f.originM[1],
      ];
      out.push(px * c - pz * s, y + f.floorM, px * s + pz * c);
    }
  return out;
}

const run = (tris: Tri[], f: ScanFrame = FRAME) =>
  openingsFromTriangles(world(tris, f), f, OUTLINE, f.floorM, f.floorM + HEIGHT / 1000);
const find = (tris: Tri[], f: ScanFrame = FRAME) => run(tris, f).openings;

/** The four walls of the room, wall `i` taken from `pieces[i]` (a solid wall when absent). */
const room = (pieces: Record<number, Piece[]> = {}, flip = false): Tri[] =>
  [0, 1, 2, 3].flatMap((i) => wall(i, pieces[i] ?? solid(i), flip));

describe('openingsFromTriangles', () => {
  it('finds a window: wall, from, width, sill and height exact', () => {
    expect(find(room({ 0: gapped(0, 1000, 2200, 900, 2100) }))).toEqual([
      { wall: 0, from: 1000, width: 1200, sill: 900, height: 1200, kind: 'window' },
    ]);
  });

  it('finds off-grid edges to the millimetre', () => {
    expect(find(room({ 0: gapped(0, 1003, 2207, 913, 2111) }))).toEqual([
      { wall: 0, from: 1003, width: 1204, sill: 913, height: 1198, kind: 'window' },
    ]);
  });

  it('calls an opening that reaches the floor a door, sill 0', () => {
    expect(find(room({ 0: gapped(0, 500, 1400, 0, 2100) }))).toEqual([
      { wall: 0, from: 500, width: 900, sill: 0, height: 2100, kind: 'door' },
    ]);
  });

  it('does not depend on triangle winding', () => {
    expect(find(room({ 0: gapped(0, 500, 1400, 0, 2100) }, true))).toHaveLength(1);
  });

  it('measures from the wall start corner, as RoomFeature.from does, on walls that run the other way', () => {
    // Wall 2 runs from (4000, 3000) to (0, 3000): its start corner is at the right when seen from inside.
    expect(find(room({ 2: gapped(2, 300, 1300, 0, 2000) }))).toEqual([
      { wall: 2, from: 300, width: 1000, sill: 0, height: 2000, kind: 'door' },
    ]);
  });

  it('finds nothing in a closed room', () => {
    expect(find(room())).toEqual([]);
  });

  it('does not make an opening of a wall the model lacks (open to the top, or open end to end)', () => {
    expect(
      find(
        room({
          0: [
            [0, 1000, 0, HEIGHT],
            [2200, LEN(0), 0, HEIGHT],
          ],
        }),
      ),
    ).toEqual([]);
    expect(find(room({ 0: [[0, LEN(0), 0, 900]] }))).toEqual([]);
    expect(find(room({ 0: [] }))).toEqual([]);
  });

  it('leaves out a gap that is not a clean rectangle or is smaller than 300 mm', () => {
    expect(find(room({ 0: gapped(0, 1000, 1250, 900, 2100) }))).toEqual([]);
    expect(find(room({ 0: gapped(0, 1000, 2200, 900, 1150) }))).toEqual([]);
    // An L: the window with its upper right quarter filled.
    const l: Piece[] = [...gapped(0, 1000, 2200, 900, 2100), [1600, 2200, 1500, 2100]];
    expect(find(room({ 0: l }))).toEqual([]);
  });

  it('counts what looked like an opening but was not clear, and the walls it could not search', () => {
    // Too narrow, and an L: two shapes rejected, nothing found, nothing failed.
    const l: Piece[] = [...gapped(0, 1000, 2200, 900, 2100), [1600, 2200, 1500, 2100]];
    expect(run(room({ 0: l }))).toMatchObject({
      openings: [],
      rejected: 1,
      unread: 0,
      failed: false,
    });
    expect(run(room({ 0: gapped(0, 1000, 1250, 900, 2100) }))).toMatchObject({
      openings: [],
      rejected: 1,
      failed: false,
    });
    // A wall that is not along x or z cannot be searched.
    const diagonal: [number, number][] = [
      [0, 0],
      [4000, 0],
      [4000, 3000],
      [1000, 3000],
      [0, 2000],
    ];
    expect(openingsFromTriangles(world(room(), FRAME), FRAME, diagonal, 0, 2.6)).toMatchObject({
      unread: 1,
      failed: false,
    });
    // A clean window: nothing rejected, nothing unread.
    expect(run(room({ 0: gapped(0, 1000, 2200, 900, 2100) }))).toMatchObject({
      rejected: 0,
      unread: 0,
      failed: false,
    });
  });

  it('keeps a gap that glass fills flush in the wall plane hidden (documented): the glass covers the gap', () => {
    const glass = box(1000, 2200, 900, 2100, -5, 0);
    expect(find([...room({ 0: gapped(0, 1000, 2200, 900, 2100) }), ...glass])).toEqual([]);
  });

  it('still finds a gap whose glass is set back from the wall plane', () => {
    const glass = box(1000, 2200, 900, 2100, -THICK, -THICK + 5);
    expect(find([...room({ 0: gapped(0, 1000, 2200, 900, 2100) }), ...glass])).toHaveLength(1);
  });

  it('is not changed by furniture in front of the plane, and furniture does not make an opening', () => {
    const wardrobe = box(1000, 2200, 0, 2000, 200, 800);
    expect(find([...room({ 0: gapped(0, 1000, 2200, 900, 2100) }), ...wardrobe])).toHaveLength(1);
    expect(find([...room(), ...wardrobe])).toEqual([]);
  });

  it('reads a frame in the wall plane as wall (the clear opening), and one set back as part of the gap', () => {
    const inPlane = [
      ...box(1000, 1050, 900, 2100, -THICK, 0),
      ...box(2150, 2200, 900, 2100, -THICK, 0),
      ...box(1050, 2150, 900, 950, -THICK, 0),
      ...box(1050, 2150, 2050, 2100, -THICK, 0),
    ];
    const gap = room({ 0: gapped(0, 1000, 2200, 900, 2100) });
    expect(find([...gap, ...inPlane])).toEqual([
      { wall: 0, from: 1050, width: 1100, sill: 950, height: 1100, kind: 'window' },
    ]);
    // The same frame 36 mm behind the face: not wall.
    const recessed = inPlane.map((t) => t.map((v, i) => (i % 3 === 2 ? v - 36 : v)));
    expect(find([...gap, ...recessed])).toEqual([
      { wall: 0, from: 1000, width: 1200, sill: 900, height: 1200, kind: 'window' },
    ]);
    // A mullion in the plane splits the opening in two.
    expect(find([...gap, ...inPlane, ...box(1575, 1625, 950, 2050, -THICK, 0)])).toHaveLength(2);
  });

  it('finds two openings on two walls, sorted by wall then from', () => {
    const pieces: Piece[] = [
      [0, 300, 0, HEIGHT],
      [1300, 1500, 0, HEIGHT],
      [2400, LEN(1), 0, HEIGHT],
      [300, 1300, 2100, HEIGHT],
      [1500, 2400, 2100, HEIGHT],
      [1500, 2400, 0, 900],
    ];
    expect(find(room({ 0: gapped(0, 1000, 2200, 900, 2100), 1: pieces }))).toEqual([
      { wall: 0, from: 1000, width: 1200, sill: 900, height: 1200, kind: 'window' },
      { wall: 1, from: 300, width: 1000, sill: 0, height: 2100, kind: 'door' },
      { wall: 1, from: 1500, width: 900, sill: 900, height: 1200, kind: 'window' },
    ]);
  });

  it('gives the same numbers for a room turned 20 degrees with a shifted origin and a raised floor', () => {
    const tris = room({ 0: gapped(0, 1000, 2200, 900, 2100), 1: gapped(1, 500, 1400, 0, 2100) });
    const turned: ScanFrame = { rotationDeg: 20, originM: [1.3, -0.7], floorM: 0.25 };
    expect(find(tris, turned)).toEqual(find(tris));
    expect(find(tris, turned)).toHaveLength(2);
  });

  it('never throws and gives nothing for garbage', () => {
    const t = world(room({ 0: gapped(0, 1000, 2200, 900, 2100) }), FRAME);
    const ok = (
      tris: unknown,
      f: unknown = FRAME,
      o: unknown = OUTLINE,
      fl: unknown = 0,
      c: unknown = 2.6,
    ) =>
      (openingsFromTriangles as (...a: unknown[]) => ReturnType<typeof openingsFromTriangles>)(
        tris,
        f,
        o,
        fl,
        c,
      );
    // Bad input says it failed; "none found" is a different answer.
    expect(ok(null).failed).toBe(true);
    expect(ok(t, null).failed).toBe(true);
    expect(ok(t, FRAME, []).failed).toBe(true);
    expect(ok(t, FRAME, OUTLINE, NaN).failed).toBe(true);
    expect(find(room())).toEqual([]);
    expect(run(room()).failed).toBe(false);
    expect(ok([]).openings).toEqual([]);
    expect(ok(null).openings).toEqual([]);
    expect(ok(undefined).openings).toEqual([]);
    expect(ok(t.slice(0, t.length - 1)).openings).toEqual([]);
    expect(ok(t.map(() => NaN)).openings).toEqual([]);
    expect(ok(t, null).openings).toEqual([]);
    expect(ok(t, { rotationDeg: NaN, originM: [0, 0], floorM: 0 }).openings).toEqual([]);
    expect(ok(t, FRAME, []).openings).toEqual([]);
    expect(ok(t, FRAME, null).openings).toEqual([]);
    expect(
      ok(t, FRAME, [
        [0, NaN],
        [1, 1],
        [2, 2],
      ]).openings,
    ).toEqual([]);
    expect(ok(t, FRAME, OUTLINE, NaN).openings).toEqual([]);
    expect(ok(t, FRAME, OUTLINE, 2.6, 0).openings).toEqual([]);
    expect(ok({ length: 9 }).openings).toEqual([]);
  });

  it('skips a triangle with a bad number and still reads the rest', () => {
    const t = world(room({ 0: gapped(0, 1000, 2200, 900, 2100) }), FRAME);
    expect(
      openingsFromTriangles([...t, NaN, 0, 0, 1, 1, 1, 2, 2, 2], FRAME, OUTLINE, 0, 2.6).openings,
    ).toHaveLength(1);
  });
});
