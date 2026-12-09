/**
 * The room as the inner face of a wall ring in a GLB scan (goals/room-glb-import.md). Pure code, never throws.
 *
 * A model may hold one watertight ring (an outer loop and an inner loop) with its openings cut out, next to furniture.
 * Slicing every mesh together mixes those; here each mesh is sliced alone. A closed loop of one mesh's slice is a HOLE
 * loop when the solid lies outside it (the inner face of a ring, the inside surface of a scan shell) and a SOLID loop
 * when it lies inside (a furniture box, a wall piece). That is decided from the triangle winding, which
 * `sliceTriangles` leaves in the direction of its segments (solid on the left), never from nesting. The room is a
 * hole loop, chosen as below.
 *
 * Software parameters, not physical facts (ADR-010): `SLICE_FRACTIONS` are the heights tried, as shares of the height
 * between the floor and the ceiling, in the order of preference. The first height in that order with a hole loop that
 * makes an outline (`footprintFromSegments`, or the caller's own test) is used; at each height the hole loops are tried
 * from the largest down, so an off-axis bay that fails does not hide a good loop behind it (G-635). A ring broken by a
 * window has no hole loop at that height. The largest area is no longer the rule: a recess or a soffit at one height
 * gave a larger loop that was not the room.
 *
 * The largest hole loop can be the wrong thing (a hollow cabinet, a sky or ground mesh with inward faces). So the glue
 * accepts the ring only when its outline area is between `RING_MIN_SHARE` and `RING_MAX_SHARE` times the area of the
 * floor footprint (`ringMatchesFloor`). The band 0.5 to 2 is a software parameter, not a physical fact (ADR-010): wide
 * enough for the floor reaching under walls or the ring holding columns, narrow enough to refuse a piece of furniture
 * or a skybox. With no usable floor the ring is accepted as it is.
 */
import { footprintFromSegments, JOIN_M, type Segment } from './roomScan';

const SLICE_FRACTIONS = [0.5, 0.15, 0.25, 0.35, 0.65, 0.75, 0.85, 0.95, 0.05];

const RING_MIN_SHARE = 0.5;
const RING_MAX_SHARE = 2;

const areaOf = (p: [number, number][]) =>
  Math.abs(
    p.reduce(
      (a, q, i) => a + (q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1]),
      0,
    ),
  ) / 2;

/** True when the area of the ring outline is within the band of the area of the floor outline (both in mm). */
export function ringMatchesFloor(ring: [number, number][], floor: [number, number][]): boolean {
  try {
    const [r, f] = [areaOf(ring), areaOf(floor)];
    return f > 0 && r >= f * RING_MIN_SHARE && r <= f * RING_MAX_SHARE;
  } catch {
    return false;
  }
}

const cell = (m: number) => Math.round(m / JOIN_M);

type Loop = { segments: Segment[]; area: number; hole: boolean };

/** The closed loops of one mesh's oriented segments; a piece that is not one simple loop is counted as skipped. */
function loopsOf(segments: Segment[]): { loops: Loop[]; skipped: number } {
  const key = new Map<string, number>();
  const pts: [number, number][] = [];
  const adj: Set<number>[] = [];
  const node = (x: number, z: number) => {
    const k = `${cell(x)},${cell(z)}`;
    let i = key.get(k);
    if (i === undefined) {
      i = pts.length;
      key.set(k, i);
      pts.push([x, z]);
      adj.push(new Set());
    }
    return i;
  };
  const edges: { a: number; b: number; s: Segment }[] = [];
  for (const s of segments) {
    if (!Array.isArray(s) || s.length !== 4 || !s.every(Number.isFinite)) continue;
    const a = node(s[0], s[1]),
      b = node(s[2], s[3]);
    if (a === b) continue;
    adj[a].add(b);
    adj[b].add(a);
    edges.push({ a, b, s });
  }
  // Connected pieces.
  const comp = new Array<number>(pts.length).fill(-1);
  const members: number[][] = [];
  for (let i = 0; i < pts.length; i++) {
    if (comp[i] >= 0) continue;
    const id = members.length;
    const list: number[] = [];
    const stack = [i];
    comp[i] = id;
    while (stack.length) {
      const n = stack.pop()!;
      list.push(n);
      for (const m of adj[n])
        if (comp[m] < 0) {
          comp[m] = id;
          stack.push(m);
        }
    }
    members.push(list);
  }
  const bySegments: Segment[][] = members.map(() => []);
  const byEdges: { a: number; b: number }[][] = members.map(() => []);
  for (const e of edges) {
    bySegments[comp[e.a]].push(e.s);
    byEdges[comp[e.a]].push(e);
  }
  const loops: Loop[] = [];
  let skipped = 0;
  members.forEach((list, id) => {
    if (list.length < 3 || list.some((n) => adj[n].size !== 2)) {
      skipped++;
      return;
    }
    // Walk the one cycle.
    const order: number[] = [list[0]];
    let prev = -1,
      cur = list[0];
    for (;;) {
      const next = [...adj[cur]].find((k) => k !== prev)!;
      if (next === order[0]) break;
      order.push(next);
      prev = cur;
      cur = next;
      if (order.length > list.length) break;
    }
    if (order.length !== list.length) {
      skipped++;
      return;
    }
    const at = new Map(order.map((n, i) => [n, i]));
    const n = order.length;
    // Does the walk go the way the segments do (solid on its left)?
    let agree = 0,
      disagree = 0;
    for (const e of byEdges[id]) {
      const [ia, ib] = [at.get(e.a)!, at.get(e.b)!];
      if ((ia + 1) % n === ib) agree++;
      else if ((ib + 1) % n === ia) disagree++;
    }
    let area = 0;
    for (let i = 0; i < n; i++) {
      const [p, q] = [pts[order[i]], pts[order[(i + 1) % n]]];
      area += p[0] * q[1] - q[0] * p[1];
    }
    area /= 2;
    if (agree === disagree || !(Math.abs(area) > 0) || !Number.isFinite(area)) {
      skipped++;
      return;
    }
    // Solid on the left of a counter-clockwise walk (area > 0) is inside it; the other three cases are outside or flipped.
    const solid = agree > disagree ? area > 0 : area < 0;
    loops.push({ segments: bySegments[id], area: Math.abs(area), hole: !solid });
  });
  return { loops, skipped };
}

/** Every hole loop among the slices of every mesh, largest first, and how many pieces were not closed loops. */
function holeLoops(perMesh: Segment[][]): { loops: Loop[]; skipped: number } {
  const loops: Loop[] = [];
  let skipped = 0;
  for (const m of perMesh) {
    if (!Array.isArray(m)) continue;
    const r = loopsOf(m);
    skipped += r.skipped;
    for (const l of r.loops) if (l.hole) loops.push(l);
  }
  // Stable: equal areas keep the mesh order.
  loops.sort((a, b) => b.area - a.area);
  return { loops, skipped };
}

/**
 * The hole loop with the largest area among the slices of every mesh (one `Segment[]` per mesh, oriented as
 * `sliceTriangles` makes them): its segments, its area in square metres, and how many pieces were not closed loops.
 * Undefined when there is no hole loop.
 */
export function roomLoopFromSlices(
  perMesh: Segment[][],
): { segments: Segment[]; area: number; skipped: number } | undefined {
  try {
    if (!Array.isArray(perMesh)) return undefined;
    const { loops, skipped } = holeLoops(perMesh);
    return loops.length ? { segments: loops[0].segments, area: loops[0].area, skipped } : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The wall ring's inner loop: `sliceAt(y)` gives each mesh's segments at height `y` (metres). The heights are tried in
 * the order of `SLICE_FRACTIONS` and, at each, the hole loops from the largest down; the first loop that `accept`
 * takes is the result (by default one that `footprintFromSegments` turns into an outline). Also the height used, in
 * whole millimetres above the floor. Undefined when no loop at any tried height is accepted.
 */
export function roomWallLoop(
  floorM: number,
  ceilingM: number,
  sliceAt: (y: number) => Segment[][],
  accept: (segments: Segment[]) => boolean = (segments) => footprintFromSegments(segments).ok,
): { segments: Segment[]; area: number; skipped: number; aboveFloorMm: number } | undefined {
  try {
    if (!Number.isFinite(floorM) || !Number.isFinite(ceilingM) || !(ceilingM > floorM))
      return undefined;
    for (const f of SLICE_FRACTIONS) {
      const above = (ceilingM - floorM) * f;
      const perMesh = sliceAt(floorM + above);
      if (!Array.isArray(perMesh)) continue;
      const { loops, skipped } = holeLoops(perMesh);
      for (const l of loops)
        if (accept(l.segments))
          return {
            segments: l.segments,
            area: l.area,
            skipped,
            aboveFloorMm: Math.round(above * 1000),
          };
    }
    return undefined;
  } catch {
    return undefined;
  }
}
