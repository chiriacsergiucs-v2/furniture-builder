/**
 * Door and window openings of an imported room, found from the model's triangles (goals/room-glb-images-openings.md,
 * phase 3). Pure: the lazy glue (src/persist/gltfRoom.ts) hands over the world triangles and the scan frame; nothing is
 * read from the network and nothing is stored (ADR-002). Metres in, whole millimetres out (ADR-003).
 *
 * Method. Each triangle is turned to plan millimetres with `worldToPlan`. For each wall of the outline, the triangles
 * that lie in the plane of its inner face (all three corners within `WALL_BAND` of the wall line) are rasterized onto
 * the wall's elevation: along the wall by height, cells of `CELL` mm, a cell covered when its centre is inside such a
 * triangle. A cell nobody covers is open. Each connected open region that is a clean rectangle is an opening; its four
 * edges are then re-measured to the millimetre against the triangles themselves, so the numbers do not depend on the
 * cell size. Every number comes from the model; nothing is invented (ADR-010).
 *
 * Decisions:
 * - A region that touches the top of the wall, or either end of it, is not an opening: that is a wall the model does
 *   not show (an open shell, a missing corner piece), not a door.
 * - A region that is not a rectangle (fill below `MIN_FILL`, an arch, an L) or is smaller than `MIN_OPENING` either way
 *   is not made: an opening the model does not show clearly is left out.
 * - Glass or a door leaf drawn flush in the gap (in the plane of the wall) covers the gap, so that opening is not
 *   found; glass set back from the wall plane (further than `WALL_BAND` behind it) does not cover it. Furniture in
 *   front of the plane does not count either way.
 * - `from` is measured from the wall's start corner `outline[i]` towards `outline[i + 1]`, as `RoomFeature.from` and
 *   `wallBox` do (not from the left end seen from inside, which is the other corner on some walls).
 * - A frame, a mullion or a sash that lies in the wall plane counts as wall: the opening is the clear space inside
 *   it, and a mullion splits it in two. A frame set back from the plane by more than `WALL_BAND` (the usual way a box
 *   model puts a frame in a recess) is not wall, so the opening is the whole gap between the wall pieces.
 * - A door is an opening whose bottom reaches the floor (within `FLOOR_BAND`, then `sill` is 0, as `RoomFeature.sill`
 *   says); every other opening is a window.
 *
 * Software parameters, not physical facts (ADR-010): `WALL_BAND`, `CELL`, `MIN_FILL`, `MIN_OPENING`, `FLOOR_BAND`.
 */
import { wallInward, wallLength, type Pt, type Room } from './room';
import { worldToPlan, type ScanFrame } from './roomScanFrame';

/**
 * A triangle counts as part of the wall's face when all its corners are this near the wall line (mm, both sides). Kept
 * small on purpose: a door leaf or a window frame set only 5 to 40 mm behind the face must not count as wall, or it
 * hides its own opening. The cost is that a scan whose walls are rougher than this finds no openings (its wall looks
 * open end to end, which is dropped), never a wrong one. Tuned on one box model (the user's living room): unverified
 * on scans.
 */
const WALL_BAND = 4;
/** Cell of the coarse elevation grid (mm). */
const CELL = 10;
/** Share of a region's bounding box that must be open for it to be a rectangle. */
const MIN_FILL = 0.95;
/** Smallest opening in each direction (mm); smaller gaps are cracks between pieces, not doors or windows. */
const MIN_OPENING = 300;
/** An opening whose bottom is this near the floor (mm) reaches it: a door. */
const FLOOR_BAND = 20;
/** Slack for a cell centre on a shared triangle edge (mm), so two triangles of a quad leave no hole. */
const EDGE_EPS = 0.01;

interface Opening {
  wall: number;
  from: number;
  width: number;
  sill: number;
  height: number;
  kind: 'door' | 'window';
}

/** A face triangle on the wall's elevation: u along the wall, v up, mm. */
type Tri = [number, number, number, number, number, number];

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

function inTri(t: Tri, x: number, y: number): boolean {
  const area = (t[2] - t[0]) * (t[5] - t[1]) - (t[3] - t[1]) * (t[4] - t[0]);
  const sign = area > 0 ? 1 : -1;
  for (let k = 0; k < 3; k++) {
    const [x1, y1] = [t[2 * k], t[2 * k + 1]];
    const [x2, y2] = [t[(2 * k + 2) % 6], t[(2 * k + 3) % 6]];
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (sign * ((x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)) < -EDGE_EPS * len) return false;
  }
  return true;
}

/** Whole-mm bounds of the open stretch around a point, walking out from it one mm at a time. */
function reach(open: (p: number) => boolean, from: number, step: 1 | -1, limit: number): number {
  let p = from;
  for (let n = 0; n < limit && open(p + (step === 1 ? 1 : -1)); n++) p += step;
  return p;
}

/**
 * What the search found and what it could not tell: `rejected` regions looked like openings but were not clear
 * rectangles or were smaller than `MIN_OPENING`; `unread` walls were not searched (not axis-parallel, or no faces in the
 * wall plane); `failed` means the search itself could not run (bad input or an unexpected error), so "none found" is
 * not an answer. The result never throws.
 */
export interface OpeningsResult {
  openings: Opening[];
  rejected: number;
  unread: number;
  failed: boolean;
}

const NONE: OpeningsResult = { openings: [], rejected: 0, unread: 0, failed: true };

function wallOpenings(
  room: Room,
  wall: number,
  tris: ArrayLike<number>,
  heightMm: number,
): { out: Opening[]; rejected: number; unread: boolean } {
  const [a, b] = [room.outline[wall], room.outline[(wall + 1) % room.outline.length]];
  const len = wallLength(room, wall);
  const d: Pt = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
  const n = wallInward(room, wall);
  const faces: Tri[] = [];
  for (let i = 0; i < tris.length; i += 9) {
    const t: number[] = [];
    let near = true;
    for (let k = 0; k < 3 && near; k++) {
      const [px, pz, y] = [tris[i + 3 * k] - a[0], tris[i + 3 * k + 1] - a[1], tris[i + 3 * k + 2]];
      if (Math.abs(px * n[0] + pz * n[1]) > WALL_BAND) near = false;
      t.push(px * d[0] + pz * d[1], y);
    }
    if (!near) continue;
    const tri = t as Tri;
    if (
      Math.abs((tri[2] - tri[0]) * (tri[5] - tri[1]) - (tri[3] - tri[1]) * (tri[4] - tri[0])) > 1e-6
    )
      faces.push(tri);
  }
  if (faces.length === 0) return { out: [], rejected: 0, unread: true };
  const nu = Math.ceil(len / CELL),
    nv = Math.ceil(heightMm / CELL);
  const covered = new Uint8Array(nu * nv);
  for (const t of faces) {
    const us = [t[0], t[2], t[4]],
      vs = [t[1], t[3], t[5]];
    const u0 = Math.max(0, Math.floor(Math.min(...us) / CELL)),
      u1 = Math.min(nu - 1, Math.floor(Math.max(...us) / CELL));
    const v0 = Math.max(0, Math.floor(Math.min(...vs) / CELL)),
      v1 = Math.min(nv - 1, Math.floor(Math.max(...vs) / CELL));
    for (let v = v0; v <= v1; v++)
      for (let u = u0; u <= u1; u++)
        if (!covered[v * nu + u] && inTri(t, (u + 0.5) * CELL, (v + 0.5) * CELL))
          covered[v * nu + u] = 1;
  }
  const seen = new Uint8Array(nu * nv);
  const stack = new Int32Array(nu * nv);
  const out: Opening[] = [];
  let rejected = 0;
  for (let start = 0; start < nu * nv; start++) {
    if (covered[start] || seen[start]) continue;
    let sp = 0,
      count = 0;
    let [cu0, cu1, cv0, cv1] = [nu, -1, nv, -1];
    stack[sp++] = start;
    seen[start] = 1;
    while (sp > 0) {
      const c = stack[--sp];
      const [u, v] = [c % nu, Math.floor(c / nu)];
      count++;
      cu0 = Math.min(cu0, u);
      cu1 = Math.max(cu1, u);
      cv0 = Math.min(cv0, v);
      cv1 = Math.max(cv1, v);
      for (const [du, dv] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const [x, y] = [u + du, v + dv];
        if (x < 0 || y < 0 || x >= nu || y >= nv) continue;
        const k = y * nu + x;
        if (covered[k] || seen[k]) continue;
        seen[k] = 1;
        stack[sp++] = k;
      }
    }
    // A missing wall or corner piece, not an opening: open to the top or to either end of the wall.
    if (cu0 === 0 || cu1 === nu - 1 || cv1 === nv - 1) continue;
    // Too small in either direction: a crack, not an opening; skipped before the costly re-measure.
    if (cu1 - cu0 + 1 < MIN_OPENING / CELL || cv1 - cv0 + 1 < MIN_OPENING / CELL) {
      rejected++;
      continue;
    }
    const box = (cu1 - cu0 + 1) * (cv1 - cv0 + 1);
    if (count / box < MIN_FILL) {
      rejected++;
      continue;
    }
    // Re-measure the edges to the millimetre along the middle row and column of the region.
    const midU = ((cu0 + cu1 + 1) / 2) * CELL,
      midV = ((cv0 + cv1 + 1) / 2) * CELL;
    const local = faces.filter((t) => {
      const us = [t[0], t[2], t[4]],
        vs = [t[1], t[3], t[5]];
      return (
        Math.max(...us) >= cu0 * CELL - 2 * CELL &&
        Math.min(...us) <= (cu1 + 1) * CELL + 2 * CELL &&
        Math.max(...vs) >= cv0 * CELL - 2 * CELL &&
        Math.min(...vs) <= (cv1 + 1) * CELL + 2 * CELL
      );
    });
    const free = (u: number, v: number) =>
      u >= 0 && v >= 0 && u < len && v < heightMm && !local.some((t) => inTri(t, u, v));
    const rowU = (u: number) => free(u + 0.5, midV),
      colV = (v: number) => free(midU, v + 0.5);
    const iu = Math.floor(midU),
      iv = Math.floor(midV);
    const u0 = reach(rowU, iu, -1, 3 * CELL + (cu1 - cu0) * CELL),
      u1 = reach(rowU, iu, 1, 3 * CELL + (cu1 - cu0) * CELL) + 1;
    const vTop = reach(colV, iv, 1, 3 * CELL + (cv1 - cv0) * CELL) + 1;
    let vBottom = cv0 === 0 ? 0 : reach(colV, iv, -1, 3 * CELL + (cv1 - cv0) * CELL);
    if (vBottom <= FLOOR_BAND) vBottom = 0;
    const width = u1 - u0,
      height = vTop - vBottom;
    if (width < MIN_OPENING || height < MIN_OPENING) {
      rejected++;
      continue;
    }
    out.push({
      wall,
      from: u0,
      width,
      sill: vBottom,
      height,
      kind: vBottom === 0 ? 'door' : 'window',
    });
  }
  return { out, rejected, unread: false };
}

/**
 * Door and window openings of the room `outline` found in the model's triangles (nine numbers each: x, y, z of the
 * three corners in world metres, y up; the winding does not matter). `frame` places the scan on the plan; `floorM` and
 * `ceilingM` are the floor and ceiling heights of the scan in metres. Sorted by wall, then `from`. Anything that is not
 * usable gives no openings; nothing throws.
 */
export function openingsFromTriangles(
  tris: ArrayLike<number>,
  frame: ScanFrame,
  outline: Pt[],
  floorM: number,
  ceilingM: number,
): OpeningsResult {
  try {
    if (
      !tris ||
      !frame ||
      !finite(tris.length) ||
      tris.length < 9 ||
      tris.length % 9 !== 0 ||
      !finite(frame.rotationDeg) ||
      !Array.isArray(frame.originM) ||
      !finite(frame.originM[0]) ||
      !finite(frame.originM[1]) ||
      !Array.isArray(outline) ||
      outline.length < 3 ||
      !finite(floorM) ||
      !finite(ceilingM) ||
      !(ceilingM > floorM)
    )
      return NONE;
    for (const p of outline) if (!Array.isArray(p) || !finite(p[0]) || !finite(p[1])) return NONE;
    const heightMm = Math.round((ceilingM - floorM) * 1000);
    // Plan millimetres: x, z, then height above the floor, three corners per triangle, in one typed array (a big
    // scan has millions of triangles). A triangle with a bad number is dropped.
    const buf = new Float64Array(tris.length);
    let n = 0;
    for (let i = 0; i < tris.length; i += 9) {
      let ok = true;
      for (let k = 0; k < 3 && ok; k++) {
        const [x, y, z] = [tris[i + 3 * k], tris[i + 3 * k + 1], tris[i + 3 * k + 2]];
        if (!finite(x) || !finite(y) || !finite(z)) {
          ok = false;
          break;
        }
        const [px, pz] = worldToPlan(frame, x, z);
        buf[n + 3 * k] = px;
        buf[n + 3 * k + 1] = pz;
        buf[n + 3 * k + 2] = (y - floorM) * 1000;
      }
      if (ok) n += 9;
    }
    const plan = buf.subarray(0, n);
    const room: Room = { height: heightMm, outline, features: [] };
    const all: Opening[] = [];
    let rejected = 0,
      unread = 0;
    for (let w = 0; w < outline.length; w++) {
      const [a, b] = [outline[w], outline[(w + 1) % outline.length]];
      // Only walls along x or z with a length (ADR-059).
      if (!((a[0] === b[0]) !== (a[1] === b[1]))) {
        unread++;
        continue;
      }
      const r = wallOpenings(room, w, plan, heightMm);
      all.push(...r.out);
      rejected += r.rejected;
      if (r.unread) unread++;
    }
    all.sort((p, q) => p.wall - q.wall || p.from - q.from);
    return { openings: all, rejected, unread, failed: false };
  } catch {
    return NONE;
  }
}
