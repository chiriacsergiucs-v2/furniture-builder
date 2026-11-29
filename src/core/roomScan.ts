/**
 * A GLB room scan as the room (goals/room-glb-import.md, docs/research/2026-11-29-glb-room-import.md). Pure code: the
 * lazy glue reads the file and hands arrays in; this file turns them into a validated `Room`. It never throws.
 *
 * Walls have no thickness (docs/adr/GAPS.md:1986): the glue slices the scan between the floor and the ceiling
 * (`heightFromVertices`, then `sliceTriangles`), so the slice meets the inner wall faces and the footprint is the inner
 * one. A wall ring is read mesh by mesh at the height where it closes (src/core/roomWalls.ts); otherwise every mesh is
 * sliced together at mid-height as the second try. A door or window opening at that height leaves a gap in the loop, and the import is
 * refused with a problem instead of guessing.
 *
 * World units in are metres, y up; units out are integer millimetres (ADR-003). The whole footprint is turned
 * rigidly by one angle so the main wall direction is axis-parallel (ADR-059). A wall still more than the tolerance
 * off an axis after that is refused with its measured angle; no single wall is snapped to hide it (ADR-008). Walls
 * within the tolerance are straightened onto their own axis-parallel line: that is what the tolerance means.
 */
import { t } from '@furniture-builder/i18n';
import type { Pt } from './outline';
import { outlineIssues, validateRoom, type Room } from './room';

/**
 * Largest angle in degrees a wall may be off an axis after the rigid rotation. A software parameter the user may
 * override (`footprintFromSegments` option `toleranceDeg`), not a physical fact.
 */
export const OFF_AXIS_TOLERANCE_DEG = 2;

/** Software parameters of the level search, not physical facts: vertices within this many metres share a level. */
const LEVEL_GAP_M = 0.02;
/** The floor level holds at least this share of the vertices. */
const LEVEL_MIN_SHARE = 0.05;
/** The ceiling level (and any level that may be the floor) holds at least this share and number of the vertices. */
const LEVEL_TOP_SHARE = 0.005;
const LEVEL_TOP_VERTICES = 4;
/** Segment ends and chain nodes closer than this many metres (0.5 mm) are the same point. */
export const JOIN_M = 0.0005;
/** Walls off their axis by less than this many degrees are not reported as straightened (rounding noise). */
const STRAIGHTENED_MIN_DEG = 0.05;

export type Segment = [number, number, number, number];

/**
 * Segments (x1, z1, x2, z2) where triangles cross the horizontal plane at height `y` (metres). Each segment runs in the
 * direction (-nz, nx), where (nx, nz) is the horizontal part of its triangle's outward normal, so the solid is on the
 * left of travel in the (x, z) plane (x right, z up); callers that ignore the order are not affected. `range` is the
 * triangles `[from, to)` to slice (a mesh's own triangles); all of them when omitted.
 */
export function sliceTriangles(
  positions: Float32Array,
  indices: Uint32Array | null,
  y: number,
  range?: [number, number],
): Segment[] {
  const out: Segment[] = [];
  if (!positions || !Number.isFinite(y)) return out;
  const nv = Math.floor(positions.length / 3);
  const nt = Math.floor((indices ? indices.length : nv) / 3);
  const at = (k: number) => (indices ? indices[k] : k);
  const from = Math.max(0, range ? Math.floor(range[0]) : 0);
  const to = Math.min(nt, range ? Math.floor(range[1]) : nt);
  for (let i = from; i < to; i++) {
    const v = [at(3 * i), at(3 * i + 1), at(3 * i + 2)];
    if (v.some((k) => !(k >= 0 && k < nv))) continue;
    const pts: [number, number][] = [];
    for (let e = 0; e < 3; e++) {
      const a = v[e] * 3,
        b = v[(e + 1) % 3] * 3;
      const da = positions[a + 1] - y,
        db = positions[b + 1] - y;
      if (!Number.isFinite(da) || !Number.isFinite(db)) continue;
      // A vertex exactly on the plane counts as above it, so a shared vertex is crossed once on each side.
      if (da >= 0 === db >= 0) continue;
      const f = da / (da - db);
      pts.push([
        positions[a] + f * (positions[b] - positions[a]),
        positions[a + 2] + f * (positions[b + 2] - positions[a + 2]),
      ]);
    }
    if (
      pts.length === 2 &&
      pts.flat().every(Number.isFinite) &&
      (pts[0][0] !== pts[1][0] || pts[0][1] !== pts[1][1])
    ) {
      // Horizontal part of (b - a) x (c - a): the outward normal for a counter-clockwise triangle.
      const [a, b, c] = [v[0] * 3, v[1] * 3, v[2] * 3];
      const nx =
        (positions[b + 1] - positions[a + 1]) * (positions[c + 2] - positions[a + 2]) -
        (positions[b + 2] - positions[a + 2]) * (positions[c + 1] - positions[a + 1]);
      const nz =
        (positions[b] - positions[a]) * (positions[c + 1] - positions[a + 1]) -
        (positions[b + 1] - positions[a + 1]) * (positions[c] - positions[a]);
      const along = (pts[1][0] - pts[0][0]) * -nz + (pts[1][1] - pts[0][1]) * nx;
      if (along < 0) pts.reverse();
      out.push([pts[0][0], pts[0][1], pts[1][0], pts[1][1]]);
    }
  }
  return out;
}

/** Floor and ceiling heights (metres) from the two dominant levels of the vertex heights, not the bounding box. */
export function heightFromVertices(
  ys: Float32Array | number[],
): { ok: true; floorM: number; ceilingM: number } | { ok: false; problem: string } {
  const bad = {
    ok: false as const,
    problem: t('The scan has no two clear floor and ceiling levels.'),
  };
  const v: number[] = [];
  for (let i = 0; i < (ys?.length ?? 0); i++) if (Number.isFinite(ys[i])) v.push(ys[i]);
  if (v.length < 2) return bad;
  v.sort((a, b) => a - b);
  const groups: number[][] = [[v[0]]];
  for (let i = 1; i < v.length; i++) {
    if (v[i] - v[i - 1] <= LEVEL_GAP_M) groups[groups.length - 1].push(v[i]);
    else groups.push([v[i]]);
  }
  if (groups.length < 2) return bad;
  // The floor is the lowest level with a real share of the vertices and the ceiling the highest one: a CAD room with
  // furniture has more vertices at table height than at its wall tops, so "the two biggest levels" picked a table.
  const share = (g: number[]) => g.length / v.length;
  const real = groups.filter((g) => share(g) >= LEVEL_TOP_SHARE && g.length >= LEVEL_TOP_VERTICES);
  if (real.length < 2) return bad;
  const lo = real[0],
    hi = real[real.length - 1];
  if (share(lo) < LEVEL_MIN_SHARE) return bad;
  const median = (g: number[]) => g[Math.floor(g.length / 2)];
  return { ok: true, floorM: median(lo), ceilingM: median(hi) };
}

const cell = (m: number) => Math.round(m / JOIN_M);

/** Chain unordered segments into one closed loop of points (metres), or a problem. */
function chain(segments: Segment[]): { pts: [number, number][] } | { problem: string } {
  const nodes = new Map<string, { p: [number, number]; adj: Set<string> }>();
  const node = (x: number, z: number) => {
    const k = `${cell(x)},${cell(z)}`;
    if (!nodes.has(k)) nodes.set(k, { p: [x, z], adj: new Set() });
    return k;
  };
  for (const s of segments) {
    if (!Array.isArray(s) || s.length !== 4 || !s.every(Number.isFinite)) continue;
    const a = node(s[0], s[1]),
      b = node(s[2], s[3]);
    if (a === b) continue;
    nodes.get(a)!.adj.add(b);
    nodes.get(b)!.adj.add(a);
  }
  if (nodes.size < 3) return { problem: t('The scan has no usable walls at this height.') };
  for (const n of nodes.values())
    if (n.adj.size !== 2)
      return {
        problem: t(
          'The scan walls do not close into one loop: a wall is open or joins more than two walls.',
        ),
      };
  const start = nodes.keys().next().value as string;
  const loop: string[] = [start];
  let prev = '',
    cur = start;
  for (;;) {
    const next = [...nodes.get(cur)!.adj].find((k) => k !== prev) as string;
    if (next === start) break;
    loop.push(next);
    prev = cur;
    cur = next;
    if (loop.length > nodes.size) break;
  }
  if (loop.length < nodes.size)
    return {
      problem: t('The scan has more than one separate wall loop; import one room at a time.'),
    };
  return { pts: loop.map((k) => nodes.get(k)!.p) };
}

/** Drop vertices that lie on the line of their neighbours (within `tol`) and repeated points. */
function mergeCollinear<P extends [number, number]>(pts: P[], tol: number): P[] {
  const p = pts.slice();
  for (let changed = true; changed && p.length > 2;) {
    changed = false;
    for (let i = 0; i < p.length && p.length > 2; i++) {
      const a = p[(i + p.length - 1) % p.length],
        b = p[i],
        c = p[(i + 1) % p.length];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const dist =
        len === 0
          ? Math.hypot(b[0] - a[0], b[1] - a[1])
          : Math.abs((c[0] - a[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (c[1] - a[1])) / len;
      // A spike back along the same line is a wall of no area, not a straight run: keep it so the gate names it.
      const forward = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) >= 0;
      if (dist <= tol && (forward || len === 0)) {
        p.splice(i, 1);
        changed = true;
        i--;
      }
    }
  }
  return p;
}

/**
 * One closed loop of whole-mm, axis-parallel corners from slice segments. `rotationDeg` is the angle the scan's main
 * wall direction was off the axes: every point was turned by minus that angle (rigidly, all together).
 */
export function footprintFromSegments(
  segments: Segment[],
  opts?: { toleranceDeg?: number },
):
  | { ok: true; outline: Pt[]; rotationDeg: number; straightened: { wall: number; deg: number }[] }
  | { ok: false; problems: string[] } {
  try {
    const tol = opts?.toleranceDeg ?? OFF_AXIS_TOLERANCE_DEG;
    const fail = (...problems: string[]) => ({ ok: false as const, problems });
    if (!Array.isArray(segments) || !Number.isFinite(tol) || tol < 0)
      return fail(t('The scan has no usable walls at this height.'));
    const ch = chain(segments);
    if ('problem' in ch) return fail(ch.problem);
    const loop = mergeCollinear(ch.pts, JOIN_M);
    const n0 = loop.length;
    if (n0 < 4) return fail(t('A room needs at least four walls.'));

    // Main wall direction: length-weighted circular mean of the wall angles folded to a quarter turn.
    let sx = 0,
      sy = 0;
    for (let i = 0; i < n0; i++) {
      const a = loop[i],
        b = loop[(i + 1) % n0];
      const w = Math.hypot(b[0] - a[0], b[1] - a[1]),
        th = Math.atan2(b[1] - a[1], b[0] - a[0]);
      sx += w * Math.cos(4 * th);
      sy += w * Math.sin(4 * th);
    }
    const phi = Math.atan2(sy, sx) / 4;
    const [c, s] = [Math.cos(-phi), Math.sin(-phi)];
    const rot = loop.map(([x, z]): [number, number] => [x * c - z * s, x * s + z * c]);

    // Every wall must be within the tolerance of an axis; none is snapped on its own.
    const problems: string[] = [];
    const horiz: boolean[] = [];
    const offs: number[] = [];
    for (let i = 0; i < n0; i++) {
      const a = rot[i],
        b = rot[(i + 1) % n0];
      const dx = b[0] - a[0],
        dz = b[1] - a[1];
      const h = Math.abs(dx) >= Math.abs(dz);
      horiz.push(h);
      const off =
        (Math.atan2(h ? Math.abs(dz) : Math.abs(dx), h ? Math.abs(dx) : Math.abs(dz)) * 180) /
        Math.PI;
      offs.push(off);
      if (off > tol)
        problems.push(
          t('Wall {n} is {a}° off the room axes (more than {max}°), so it was not changed.', {
            n: i + 1,
            a: off.toFixed(1),
            max: String(tol),
          }),
        );
    }
    if (problems.length) return fail(...problems);

    // Walls in a row on the same axis are one wall; corners are where neighbouring wall lines meet.
    const walls: { h: boolean; v: number; len: number }[] = [];
    for (let i = 0; i < n0; i++) {
      const a = rot[i],
        b = rot[(i + 1) % n0];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const v = horiz[i] ? (a[1] + b[1]) / 2 : (a[0] + b[0]) / 2;
      const last = walls[walls.length - 1];
      if (last && last.h === horiz[i]) {
        last.v = (last.v * last.len + v * len) / (last.len + len);
        last.len += len;
      } else walls.push({ h: horiz[i], v, len });
    }
    if (walls.length > 1 && walls[0].h === walls[walls.length - 1].h) {
      const l = walls.pop()!;
      walls[0].v = (walls[0].v * walls[0].len + l.v * l.len) / (walls[0].len + l.len);
      walls[0].len += l.len;
    }
    if (walls.length < 4) return fail(t('A room needs at least four walls.'));
    if (walls.length % 2)
      return fail(
        t('The scan walls do not alternate between the two axes, so they cannot close square.'),
      );
    let pts: Pt[] = walls.map((w, i) => {
      const p = walls[(i + walls.length - 1) % walls.length];
      // Corner i joins the previous wall and this one.
      const [h, vv] = w.h ? [w, p] : [p, w];
      return [Math.round(vv.v * 1000), Math.round(h.v * 1000)];
    });
    for (let changed = true; changed;) {
      const before = pts.length;
      pts = pts.filter((q, i) => {
        const nx = pts[(i + 1) % pts.length];
        return q[0] !== nx[0] || q[1] !== nx[1];
      });
      pts = mergeCollinear(pts, 0);
      changed = pts.length !== before;
    }
    const minX = Math.min(...pts.map((q) => q[0])),
      minZ = Math.min(...pts.map((q) => q[1]));
    const outline = pts.map((q): Pt => [q[0] - minX, q[1] - minZ]);
    const issues = outlineIssues(outline);
    if (issues.length) return fail(...issues);
    // Walls that were turned onto their axis, by the largest angle among the scan walls that became each one, so the
    // user sees what was straightened (never silent, ADR-008). Numbered as the outline's walls.
    const straightened: { wall: number; deg: number }[] = [];
    const n = outline.length;
    for (let i = 0; i < n0; i++) {
      if (offs[i] < STRAIGHTENED_MIN_DEG) continue;
      const a = rot[i],
        b = rot[(i + 1) % n0];
      const mx = ((a[0] + b[0]) / 2) * 1000 - minX,
        mz = ((a[1] + b[1]) / 2) * 1000 - minZ;
      let best = -1,
        bd = Infinity;
      for (let k = 0; k < n; k++) {
        const [p, q] = [outline[k], outline[(k + 1) % n]];
        const dx = Math.max(Math.min(p[0], q[0]) - mx, 0, mx - Math.max(p[0], q[0])),
          dz = Math.max(Math.min(p[1], q[1]) - mz, 0, mz - Math.max(p[1], q[1]));
        if (Math.hypot(dx, dz) < bd) [bd, best] = [Math.hypot(dx, dz), k];
      }
      if (best < 0) continue;
      const deg = Math.round(offs[i] * 10) / 10;
      const have = straightened.find((w) => w.wall === best + 1);
      if (have) have.deg = Math.max(have.deg, deg);
      else straightened.push({ wall: best + 1, deg });
    }
    straightened.sort((x, y) => x.wall - y.wall);
    return { ok: true, outline, rotationDeg: (phi * 180) / Math.PI, straightened };
  } catch {
    return { ok: false, problems: [t('The scan has no usable walls at this height.')] };
  }
}

/** A room from the scan's levels (metres) and its outline (whole mm); the height is the measured one, never a default. */
export function roomFromScan(
  floorM: number,
  ceilingM: number,
  outline: Pt[],
): { ok: true; room: Room } | { ok: false; problems: string[] } {
  try {
    if (!Number.isFinite(floorM) || !Number.isFinite(ceilingM) || !(ceilingM > floorM))
      return { ok: false, problems: [t('The ceiling of the scan is not above its floor.')] };
    const room: Room = { height: Math.round((ceilingM - floorM) * 1000), outline, features: [] };
    const problems = [
      ...validateRoom(room),
      ...(Array.isArray(outline) ? outlineIssues(outline) : []),
    ];
    return problems.length ? { ok: false, problems } : { ok: true, room };
  } catch {
    return { ok: false, problems: [t('The ceiling of the scan is not above its floor.')] };
  }
}
