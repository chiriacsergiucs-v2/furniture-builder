import { describe, expect, it } from 'vitest';
import {
  OFF_AXIS_TOLERANCE_DEG,
  footprintFromSegments,
  heightFromVertices,
  roomFromScan,
  sliceTriangles,
} from '../src/core/roomScan';
import { validateRoom } from '../src/core/room';
import type { Pt } from '../src/core/outline';

/** A room shell as a triangle soup: a quad per wall, rotated by `deg` about y and moved by (ox, oz). */
function shell(poly: [number, number][], floor: number, ceiling: number, deg = 0, ox = 0, oz = 0) {
  const a = (deg * Math.PI) / 180;
  const pos: number[] = [];
  const idx: number[] = [];
  for (const [x, z] of poly) {
    const rx = x * Math.cos(a) - z * Math.sin(a) + ox,
      rz = x * Math.sin(a) + z * Math.cos(a) + oz;
    pos.push(rx, floor, rz, rx, ceiling, rz);
  }
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const [b0, t0, b1, t1] = [2 * i, 2 * i + 1, 2 * ((i + 1) % n), 2 * ((i + 1) % n) + 1];
    idx.push(b0, b1, t1, b0, t1, t0);
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}

function scan(poly: [number, number][], deg = 0, floor = 0, ceiling = 2.5) {
  const s = shell(poly, floor, ceiling, deg, 1.7, -0.9);
  const h = heightFromVertices(
    Array.from({ length: s.pos.length / 3 }, (_, i) => s.pos[3 * i + 1]),
  );
  if (!h.ok) throw new Error(h.problem);
  const seg = sliceTriangles(s.pos, s.idx, (h.floorM + h.ceilingM) / 2);
  return { h, seg, fp: footprintFromSegments(seg) };
}

const key = (o: Pt[]) => o.map((p) => p.join(',')).sort();
const RECT: [number, number][] = [
  [0, 0],
  [4, 0],
  [4, 3],
  [0, 3],
];
const RECT_MM: Pt[] = [
  [0, 0],
  [4000, 0],
  [4000, 3000],
  [0, 3000],
];

describe('GLB room scan, pure core', () => {
  it('reads a 4000 x 3000 x 2500 box exactly', () => {
    const { h, fp } = scan(RECT);
    expect(h).toEqual({ ok: true, floorM: 0, ceilingM: 2.5 });
    expect(fp.ok).toBe(true);
    if (!fp.ok) return;
    expect(key(fp.outline)).toEqual(key(RECT_MM));
    const r = roomFromScan(h.floorM, h.ceilingM, fp.outline);
    expect(r.ok && r.room.height).toBe(2500);
  });

  it('keeps a raised floor out of the height', () => {
    const { h } = scan(RECT, 0, 0.1, 2.6);
    expect(h.ok && Math.round((h.ceilingM - h.floorM) * 1000)).toBe(2500);
  });

  it('finds the two levels, not the bounding box', () => {
    const ys = [0, 0, 0, 0, 2.5, 2.5, 2.5, 2.5, 3.4];
    const h = heightFromVertices(ys);
    expect(h).toEqual({ ok: true, floorM: 0, ceilingM: 2.5 });
  });

  it('refuses heights with no two clear levels', () => {
    for (const ys of [
      [],
      [1],
      [1, 1, 1],
      [NaN, NaN],
      Array.from({ length: 50 }, (_, i) => i * 0.1),
    ])
      expect(heightFromVertices(ys).ok).toBe(false);
  });

  it('reads an L-shaped room as six corners', () => {
    const { fp } = scan([
      [0, 0],
      [4, 0],
      [4, 1.5],
      [2, 1.5],
      [2, 3],
      [0, 3],
    ]);
    expect(fp.ok && fp.outline.length).toBe(6);
    expect(fp.ok && key(fp.outline)).toEqual(
      key([
        [0, 0],
        [4000, 0],
        [4000, 1500],
        [2000, 1500],
        [2000, 3000],
        [0, 3000],
      ]),
    );
  });

  it('turns a room rotated 20 degrees back to the same outline', () => {
    const { fp } = scan(RECT, 20);
    expect(fp.ok).toBe(true);
    if (!fp.ok) return;
    expect(key(fp.outline)).toEqual(key(RECT_MM));
    expect(Math.abs(fp.rotationDeg - 20)).toBeLessThan(0.01);
  });

  it('refuses a wall 3 degrees off, with its angle and number, and does not throw', () => {
    const dx = 3 * Math.tan((3 * Math.PI) / 180);
    const { fp } = scan([
      [0, 0],
      [4, 0],
      [4 + dx, 3],
      [0, 3],
    ]);
    expect(fp.ok).toBe(false);
    if (fp.ok) return;
    expect(fp.problems.join(' ')).toMatch(/Wall [1-4] is [2-3]\.\d°/);
    expect(OFF_AXIS_TOLERANCE_DEG).toBe(2);
  });

  it('accepts that wall when the user raises the tolerance', () => {
    const dx = 3 * Math.tan((3 * Math.PI) / 180);
    const seg: [number, number, number, number][] = [
      [0, 0, 4, 0],
      [4, 0, 4 + dx, 3],
      [4 + dx, 3, 0, 3],
      [0, 3, 0, 0],
    ];
    expect(footprintFromSegments(seg).ok).toBe(false);
    expect(footprintFromSegments(seg, { toleranceDeg: 4 }).ok).toBe(true);
  });

  it('survives empty and garbage input', () => {
    expect(sliceTriangles(new Float32Array(0), null, 1)).toEqual([]);
    expect(sliceTriangles(new Float32Array([NaN, 0, 0, 1, 1, 1, 2, 2, 2]), null, 0.5)).toEqual([]);
    expect(sliceTriangles(new Float32Array(9), new Uint32Array([0, 1, 99]), 0)).toEqual([]);
    const bad: unknown[] = [
      [],
      [[NaN, 0, 1, 1]],
      [[0, 0, 1, 0]],
      [
        [0, 0, 1, 0],
        [1, 0, 1, 1],
        [1, 1, 0, 0],
      ],
      null,
      'x',
      [[1]],
    ];
    for (const b of bad) {
      const r = footprintFromSegments(b as never);
      expect(r.ok).toBe(false);
    }
    expect(footprintFromSegments([[0, 0, 1, 0]], { toleranceDeg: NaN }).ok).toBe(false);
    expect(roomFromScan(NaN, 2.5, RECT_MM).ok).toBe(false);
    expect(roomFromScan(2.5, 0, RECT_MM).ok).toBe(false);
    expect(roomFromScan(0, 2.5, null as never).ok).toBe(false);
    expect(roomFromScan(0, 2.5, [[0, 0]]).ok).toBe(false);
  });

  it('refuses a loop with a gap (a door at mid-height)', () => {
    const s = shell(RECT, 0, 2.5);
    const seg = sliceTriangles(s.pos, s.idx, 1.25);
    expect(footprintFromSegments(seg).ok).toBe(true);
    const open = seg.filter((g) => !(g[1] === 0 && g[3] === 0 && g[0] > 1 && g[2] > 1)); // no bottom wall past 1 m
    expect(footprintFromSegments(open).ok).toBe(false);
  });

  it('merges collinear runs into one wall', () => {
    const { fp } = scan([
      [0, 0],
      [1.3, 0],
      [4, 0],
      [4, 1],
      [4, 3],
      [0, 3],
      [0, 2],
    ]);
    expect(fp.ok && fp.outline.length).toBe(4);
  });

  it('rounds every corner to whole mm', () => {
    const s = shell(
      [
        [0, 0],
        [3.2346, 0],
        [3.2346, 2.5004],
        [0, 2.5004],
      ],
      0,
      2.5,
    );
    const fp = footprintFromSegments(sliceTriangles(s.pos, s.idx, 1.25));
    expect(fp.ok).toBe(true);
    if (!fp.ok) return;
    for (const p of fp.outline) expect(Number.isInteger(p[0]) && Number.isInteger(p[1])).toBe(true);
    expect(Math.min(...fp.outline.map((p) => p[0]))).toBe(0);
    expect(Math.min(...fp.outline.map((p) => p[1]))).toBe(0);
    expect(Math.max(...fp.outline.map((p) => p[0]))).toBe(3235);
    expect(Math.max(...fp.outline.map((p) => p[1]))).toBe(2500);
  });

  it('gives a room that passes validateRoom', () => {
    const { h, fp } = scan(RECT, 20);
    expect(h.ok && fp.ok).toBe(true);
    if (!h.ok || !fp.ok) return;
    const r = roomFromScan(h.floorM, h.ceilingM, fp.outline);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(validateRoom(r.room)).toEqual([]);
    expect(r.room.features).toEqual([]);
  });

  it('lists the walls it straightened with their angle, and none for a square room', () => {
    const clean = scan(RECT).fp;
    expect(clean.ok && clean.straightened).toEqual([]);
    const dx = 3 * Math.tan((1.5 * Math.PI) / 180);
    const seg: [number, number, number, number][] = [
      [0, 0, 4, 0],
      [4, 0, 4 + dx, 3],
      [4 + dx, 3, 0, 3],
      [0, 3, 0, 0],
    ];
    const fp = footprintFromSegments(seg);
    expect(fp.ok).toBe(true);
    if (!fp.ok) return;
    // The main direction leans a little towards the slanted wall, so its neighbours may be listed with small angles.
    const top = [...fp.straightened].sort((x, y) => y.deg - x.deg)[0];
    expect(top.deg).toBeGreaterThan(0.8);
    expect(top.deg).toBeLessThan(1.8);
    // The wall number is the outline's: the most turned wall is the one that runs along z.
    const [a, b] = [fp.outline[top.wall - 1], fp.outline[top.wall % 4]];
    expect(a[0]).toBe(b[0]);
  });
});
