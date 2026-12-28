/**
 * The room outline from the scan's floor (user 2026-11-29: a CAD-made living room, walls built from separate boxes
 * with open gaps, was refused with "The scan walls at mid-height do not close into one loop"). Pure code, never throws.
 *
 * A wall slice needs a closed ring of walls. A model made of separate wall boxes, open stair sides or unmodelled
 * walls has none, but its finished floor still shows the room. So this reads the up-facing flat triangles at the floor
 * level (the glue collects them), turns the whole floor by its main edge direction (ADR-059), lays it on a grid,
 * fills the gaps between boards, and walks the outer edge of the largest floor area into an axis-parallel outline.
 * Every wall coordinate is then moved onto the nearest real floor-edge coordinate, so the result is exact to the
 * millimetre and not to the grid cell.
 *
 * Walls have no thickness (docs/adr/GAPS.md:1986): the floor ends at the inner wall faces, so the outline is the inner
 * one. Nothing is snapped to hide a problem (ADR-008): a slanted or ragged floor edge, more than one separate floor
 * area, or a floor too large for the grid is refused with a message.
 *
 * Software parameters, not physical facts (ADR-010): `FLOOR_CELL_M`, `MIN_WALL_CELLS`, `MIN_PART_SHARE`,
 * `SNAP_REACH_CELLS` and `MAX_CELLS`.
 *
 * Input: metres, y up; triangles as 7 numbers each: y, x1, z1, x2, z2, x3, z3. Output: integer millimetres (ADR-003).
 */
import { t } from '@furniture-builder/i18n';
import type { Pt } from './outline';
import { outlineIssues } from './room';

/** Grid cell size in metres. */
const FLOOR_CELL_M = 0.01;
/** A floor wall shorter than this many cells is a ragged or slanted edge, not a wall. */
const MIN_WALL_CELLS = 2;
/** A second floor area at least this share of the largest one makes the scan more than one room. */
const MIN_PART_SHARE = 0.01;
/** A wall may move onto a real floor-edge coordinate at most this many cells away. */
const SNAP_REACH_CELLS = 1.5;
/** The most grid cells a floor may take (memory bound). */
const MAX_CELLS = 6_000_000;
/** Heights within this many metres share the floor level. */
const LEVEL_BIN_M = 0.002;
/** Vertex welding for edge counting, in metres. */
const WELD_M = 0.0001;
/** Wall coordinates are grouped to this many metres when choosing the real edge. */
const COORD_BIN_M = 0.0005;

type FloorResult =
  | {
      ok: true;
      outline: Pt[];
      rotationDeg: number;
      /** Turned x and z (metres) that sit at plan 0, 0, as `ScanFrame.originM` wants it. */
      originM: [number, number];
      straightened: { wall: number; deg: number }[];
    }
  | { ok: false; problems: string[] };

const NO_FLOOR = () => t('The scan has no floor to take the room from.');
const RAGGED = () =>
  t('The floor edge is slanted or ragged, so it does not make straight walls along two axes.');

export function footprintFromFloor(tris: ArrayLike<number>): FloorResult {
  try {
    const fail = (...problems: string[]): FloorResult => ({ ok: false, problems });
    const count = Math.floor((tris?.length ?? 0) / 7);
    if (!(count > 0)) return fail(NO_FLOOR());

    // Flat triangles with finite numbers, and the level that holds the most floor area.
    const area = new Map<number, number>();
    const ok: number[] = [];
    for (let i = 0; i < count; i++) {
      const o = i * 7;
      let finite = true;
      for (let k = 0; k < 7; k++) if (!Number.isFinite(tris[o + k])) finite = false;
      if (!finite) continue;
      const a = Math.abs(
        ((tris[o + 3] - tris[o + 1]) * (tris[o + 6] - tris[o + 2]) -
          (tris[o + 5] - tris[o + 1]) * (tris[o + 4] - tris[o + 2])) /
          2,
      );
      if (!(a > 1e-10)) continue;
      ok.push(i);
      const b = Math.round(tris[o] / LEVEL_BIN_M);
      area.set(b, (area.get(b) ?? 0) + a);
    }
    if (!ok.length) return fail(NO_FLOOR());
    let best = 0,
      bestA = -1;
    for (const [b, a] of area) if (a > bestA) [best, bestA] = [b, a];
    const keep = ok.filter((i) => Math.abs(Math.round(tris[i * 7] / LEVEL_BIN_M) - best) <= 1);

    // Edges used by exactly one triangle are the floor's outer edges (boards touch only at their own edges).
    const wk = (v: number) => Math.round(v / WELD_M);
    const edges = new Map<string, { n: number; p: [number, number, number, number] }>();
    for (const i of keep) {
      const o = i * 7;
      const v: [number, number][] = [
        [tris[o + 1], tris[o + 2]],
        [tris[o + 3], tris[o + 4]],
        [tris[o + 5], tris[o + 6]],
      ];
      for (let k = 0; k < 3; k++) {
        const a = v[k],
          b = v[(k + 1) % 3];
        const ka = `${wk(a[0])},${wk(a[1])}`,
          kb = `${wk(b[0])},${wk(b[1])}`;
        const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
        const e = edges.get(key);
        if (e) e.n++;
        else edges.set(key, { n: 1, p: [a[0], a[1], b[0], b[1]] });
      }
    }
    const outer = [...edges.values()].filter((e) => e.n === 1).map((e) => e.p);
    if (!outer.length) return fail(NO_FLOOR());

    // Main edge direction: length-weighted circular mean of the edge angles folded to a quarter turn.
    let sx = 0,
      sy = 0;
    for (const [x1, z1, x2, z2] of outer) {
      const w = Math.hypot(x2 - x1, z2 - z1),
        th = Math.atan2(z2 - z1, x2 - x1);
      sx += w * Math.cos(4 * th);
      sy += w * Math.sin(4 * th);
    }
    const phi = Math.atan2(sy, sx) / 4;
    const [c, s] = [Math.cos(-phi), Math.sin(-phi)];
    const turn = (x: number, z: number): [number, number] => [x * c - z * s, x * s + z * c];

    const T: number[] = []; // turned triangles: x1,z1,x2,z2,x3,z3
    let minX = Infinity,
      minZ = Infinity,
      maxX = -Infinity,
      maxZ = -Infinity;
    for (const i of keep) {
      const o = i * 7;
      for (let k = 0; k < 3; k++) {
        const [x, z] = turn(tris[o + 1 + k * 2], tris[o + 2 + k * 2]);
        T.push(x, z);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      }
    }
    const gx0 = minX - FLOOR_CELL_M,
      gz0 = minZ - FLOOR_CELL_M;
    const W = Math.ceil((maxX - gx0) / FLOOR_CELL_M) + 1,
      H = Math.ceil((maxZ - gz0) / FLOOR_CELL_M) + 1;
    if (!(W * H <= MAX_CELLS)) return fail(t('The scan floor is too large to read.'));

    // Every cell a triangle touches (conservative; touching only along a cell edge does not count).
    const grid = new Uint8Array(W * H);
    const EPS = 1e-4;
    for (let q = 0; q < T.length; q += 6) {
      const px = [
        (T[q] - gx0) / FLOOR_CELL_M,
        (T[q + 2] - gx0) / FLOOR_CELL_M,
        (T[q + 4] - gx0) / FLOOR_CELL_M,
      ];
      const pz = [
        (T[q + 1] - gz0) / FLOOR_CELL_M,
        (T[q + 3] - gz0) / FLOOR_CELL_M,
        (T[q + 5] - gz0) / FLOOR_CELL_M,
      ];
      const sign =
        (px[1] - px[0]) * (pz[2] - pz[0]) - (pz[1] - pz[0]) * (px[2] - px[0]) >= 0 ? 1 : -1;
      const i0 = Math.max(0, Math.floor(Math.min(...px))),
        i1 = Math.min(W - 1, Math.floor(Math.max(...px)));
      const j0 = Math.max(0, Math.floor(Math.min(...pz))),
        j1 = Math.min(H - 1, Math.floor(Math.max(...pz)));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          // Box axes first: a triangle that only grazes this cell (float noise) does not count.
          let inside =
            Math.max(...px) - i > EPS &&
            i + 1 - Math.min(...px) > EPS &&
            Math.max(...pz) - j > EPS &&
            j + 1 - Math.min(...pz) > EPS;
          for (let e = 0; e < 3 && inside; e++) {
            const a = e,
              b = (e + 1) % 3;
            const nx = -(pz[b] - pz[a]) * sign,
              nz = (px[b] - px[a]) * sign;
            // The box corner furthest inside this edge.
            const cx = nx >= 0 ? i + 1 : i,
              cz = nz >= 0 ? j + 1 : j;
            if (nx * (cx - px[a]) + nz * (cz - pz[a]) <= EPS * Math.hypot(nx, nz)) inside = false;
          }
          if (inside) grid[j * W + i] = 1;
        }
    }

    // Fill the gaps between boards and under furniture: every empty cell the outside cannot reach.
    const outside = new Uint8Array(W * H);
    const queue = new Int32Array(W * H);
    let head = 0,
      tail = 0;
    const push = (k: number) => {
      if (!grid[k] && !outside[k]) {
        outside[k] = 1;
        queue[tail++] = k;
      }
    };
    for (let i = 0; i < W; i++) {
      push(i);
      push((H - 1) * W + i);
    }
    for (let j = 0; j < H; j++) {
      push(j * W);
      push(j * W + W - 1);
    }
    while (head < tail) {
      const k = queue[head++],
        i = k % W,
        j = (k - i) / W;
      if (i > 0) push(k - 1);
      if (i < W - 1) push(k + 1);
      if (j > 0) push(k - W);
      if (j < H - 1) push(k + W);
    }
    const mask = new Uint8Array(W * H);
    for (let k = 0; k < mask.length; k++) mask[k] = outside[k] ? 0 : 1;

    // Floor areas: 4-connected components; the largest is the room.
    const label = new Int32Array(W * H);
    const sizes: number[] = [0];
    for (let k0 = 0; k0 < mask.length; k0++) {
      if (!mask[k0] || label[k0]) continue;
      const id = sizes.length;
      let n = 0;
      head = tail = 0;
      label[k0] = id;
      queue[tail++] = k0;
      while (head < tail) {
        const k = queue[head++],
          i = k % W,
          j = (k - i) / W;
        n++;
        const nb = [
          i > 0 ? k - 1 : -1,
          i < W - 1 ? k + 1 : -1,
          j > 0 ? k - W : -1,
          j < H - 1 ? k + W : -1,
        ];
        for (const m of nb)
          if (m >= 0 && mask[m] && !label[m]) {
            label[m] = id;
            queue[tail++] = m;
          }
      }
      sizes.push(n);
    }
    let big = 1;
    for (let id = 2; id < sizes.length; id++) if (sizes[id] > sizes[big]) big = id;
    for (let id = 1; id < sizes.length; id++)
      if (id !== big && sizes[id] >= MIN_PART_SHARE * sizes[big])
        return fail(
          t('The scan has more than one separate floor area; import one room at a time.'),
        );

    // Walk the outer edge: unit edges with the room on their left, chained into one loop.
    const next = new Map<number, number[]>(); // start lattice point -> edge ids
    const ends: number[] = [];
    const starts: number[] = [];
    const L = (i: number, j: number) => j * (W + 1) + i;
    const inRoom = (i: number, j: number) =>
      i >= 0 && j >= 0 && i < W && j < H && label[j * W + i] === big;
    const addEdge = (a: number, b: number) => {
      const id = starts.length;
      starts.push(a);
      ends.push(b);
      const list = next.get(a);
      if (list) list.push(id);
      else next.set(a, [id]);
    };
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        if (!inRoom(i, j)) continue;
        if (!inRoom(i, j - 1)) addEdge(L(i, j), L(i + 1, j)); // top, running +x
        if (!inRoom(i + 1, j)) addEdge(L(i + 1, j), L(i + 1, j + 1)); // right, running +z
        if (!inRoom(i, j + 1)) addEdge(L(i + 1, j + 1), L(i, j + 1)); // bottom, running -x
        if (!inRoom(i - 1, j)) addEdge(L(i, j + 1), L(i, j)); // left, running -z
      }
    for (const list of next.values()) if (list.length !== 1) return fail(RAGGED());
    const used = new Uint8Array(starts.length);
    const loop: number[] = [];
    let e = 0;
    while (!used[e]) {
      used[e] = 1;
      loop.push(starts[e]);
      e = next.get(ends[e])![0];
    }
    if (loop.length !== starts.length) return fail(RAGGED()); // more than one boundary: a hole survived the fill
    const pts = loop.map((id): [number, number] => [id % (W + 1), Math.floor(id / (W + 1))]);
    // Keep corners only.
    const corners: [number, number][] = [];
    for (let k = 0; k < pts.length; k++) {
      const a = pts[(k + pts.length - 1) % pts.length],
        b = pts[k],
        d = pts[(k + 1) % pts.length];
      if ((b[0] - a[0]) * (d[1] - b[1]) - (b[1] - a[1]) * (d[0] - b[0]) !== 0) corners.push(b);
    }
    const n = corners.length;
    if (n < 4 || n % 2) return fail(RAGGED());
    for (let k = 0; k < n; k++) {
      const a = corners[k],
        b = corners[(k + 1) % n];
      if (Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]) < MIN_WALL_CELLS) return fail(RAGGED());
    }

    // Wall k runs from corner k to corner k+1: vertical when x is constant. Move it onto the real edge coordinate.
    const reach = SNAP_REACH_CELLS * FLOOR_CELL_M;
    const outerTurned = outer.map(
      ([x1, z1, x2, z2]) => [...turn(x1, z1), ...turn(x2, z2)] as number[],
    );
    const wallCoord: number[] = [];
    const vertical: boolean[] = [];
    for (let k = 0; k < n; k++) {
      const a = corners[k],
        b = corners[(k + 1) % n];
      const v = a[0] === b[0];
      vertical.push(v);
      const cell = v ? gx0 + a[0] * FLOOR_CELL_M : gz0 + a[1] * FLOOR_CELL_M;
      const lo =
        (v
          ? gz0 + Math.min(a[1], b[1]) * FLOOR_CELL_M
          : gx0 + Math.min(a[0], b[0]) * FLOOR_CELL_M) - reach;
      const hi =
        (v
          ? gz0 + Math.max(a[1], b[1]) * FLOOR_CELL_M
          : gx0 + Math.max(a[0], b[0]) * FLOOR_CELL_M) + reach;
      const w = new Map<number, number>();
      for (const [x1, z1, x2, z2] of outerTurned) {
        const along = v ? [z1, z2] : [x1, x2];
        const across = v ? [x1, x2] : [z1, z2];
        const len = Math.hypot(x2 - x1, z2 - z1);
        if (!(len > 0) || Math.abs(across[0] - across[1]) > len * 0.02) continue;
        const pos = (across[0] + across[1]) / 2;
        if (Math.abs(pos - cell) > reach) continue;
        if (Math.max(along[0], along[1]) < lo || Math.min(along[0], along[1]) > hi) continue;
        const key = Math.round(pos / COORD_BIN_M);
        w.set(key, (w.get(key) ?? 0) + len);
      }
      let bk: number | undefined,
        bl = -1;
      for (const [key, len] of w) if (len > bl) [bk, bl] = [key, len];
      wallCoord.push(bk === undefined ? cell : bk * COORD_BIN_M);
    }
    const mm: [number, number][] = corners.map((_, k) => {
      const prev = (k + n - 1) % n;
      // Corner k joins wall k-1 and wall k: one is vertical (gives x), the other horizontal (gives z).
      const x = vertical[k] ? wallCoord[k] : wallCoord[prev];
      const z = vertical[k] ? wallCoord[prev] : wallCoord[k];
      return [Math.round(x * 1000), Math.round(z * 1000)];
    });
    const x0 = Math.min(...mm.map((q) => q[0])),
      z0 = Math.min(...mm.map((q) => q[1]));
    const outline = mm.map((q): Pt => [q[0] - x0, q[1] - z0]);
    const issues = outlineIssues(outline);
    if (issues.length) return fail(...issues);
    return {
      ok: true,
      outline,
      rotationDeg: (phi * 180) / Math.PI,
      originM: [x0 / 1000, z0 / 1000],
      straightened: [],
    };
  } catch {
    return { ok: false, problems: [t('The scan has no floor to take the room from.')] };
  }
}
