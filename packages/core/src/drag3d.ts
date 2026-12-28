/**
 * Moving a project piece in the 3D view (ADR-093). The viewer only turns the pointer into a ray; this module turns
 * the ray into a point on the room's floor plane and that point into exactly the drop a Plan drag gives (ADR-065,
 * ADR-070): whole mm, the 10 mm step with Snap off or Alt held, snapping with Snap on. Height is never dragged; it
 * comes from placement.
 */
import { liftOff } from './projectMove';
import { type PlacedPiece } from './projectPlace';
import { type Project, type ProjectItem } from './projectDoc';
import { dropTarget, SNAP_RANGE, type SnapResult } from './snap';
import { modelDrop as placeDrop } from './modelPlace';
import type { Box, Mm } from './types';
import { boxInside } from './room';
import { footprintOf } from './geometry';

/** A room point on the plan, in mm (x along the back wall, z away from it). */
export interface FloorPoint {
  x: number;
  z: number;
}

/** A ray in room mm: where it starts and the way it points (any length). */
export interface Ray {
  origin: [number, number, number];
  dir: [number, number, number];
}

/**
 * The farthest a pointer may land from the camera (mm). Near the horizon the hit runs away to infinity; past this a
 * drag keeps its last valid position instead (ADR-093 consequences).
 */
export const MAX_REACH: Mm = 50_000;

/**
 * Where a ray meets the horizontal plane at height `y` (mm), or null when it never does in front of the camera, runs
 * along it, or lands farther than `reach`. Never throws.
 */
export function floorPoint(ray: Ray, y: Mm, reach: Mm = MAX_REACH): FloorPoint | null {
  const [ox, oy, oz] = ray.origin;
  const [dx, dy, dz] = ray.dir;
  const len = Math.hypot(dx, dy, dz);
  if (![ox, oy, oz, dx, dy, dz, y].every(Number.isFinite) || len === 0 || dy === 0) return null;
  const t = (y - oy) / dy;
  if (!(t > 0) || t * len > reach) return null;
  return { x: ox + dx * t, z: oz + dz * t };
}

/**
 * The height (mm) of the plane a touch drag slides on: through the point the finger pressed, kept within the piece
 * (`base` to `base + h`), so that point stays under the finger and the piece follows it at the view's own scale.
 * A plane at the base, under a finger pressed high on a front, lands behind the piece, farther from the camera, and
 * the piece then ran ahead of the finger (mobile review 2026-12-09, F21: 80 px moved about 1090 mm; G-708).
 * `base` when the pressed point is unknown. Never throws.
 */
export function grabHeight(base: Mm, h: Mm, hit: number): Mm {
  if (!Number.isFinite(hit) || !Number.isFinite(base)) return base;
  return Math.min(Math.max(hit, base), base + Math.max(0, Number.isFinite(h) ? h : 0));
}

/**
 * Where along a room axis a ray passes closest to the line through `at` along that axis (mm on that axis), or null
 * when the ray runs parallel to it or the point lies behind the camera or beyond `reach`. Used to drag a 3D model's
 * resize handle (ADR-102). Never throws.
 */
export function axisPoint(
  ray: Ray,
  at: [number, number, number],
  axis: 'x' | 'y' | 'z',
  reach: Mm = MAX_REACH,
): number | null {
  const i = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
  const [ox, oy, oz] = ray.origin;
  const len = Math.hypot(...ray.dir);
  if (![...ray.origin, ...ray.dir, ...at].every(Number.isFinite) || len === 0) return null;
  const d = ray.dir.map((v) => v / len);
  // Closest points of two lines: the ray o + t·d and the axis at + s·e, with e the unit axis.
  const w = [ox - at[0], oy - at[1], oz - at[2]];
  const b = d[i];
  const denom = 1 - b * b;
  if (denom < 1e-6) return null;
  const dw = d[0] * w[0] + d[1] * w[1] + d[2] * w[2];
  const t = (b * w[i] - dw) / denom;
  if (!(t > 0) || t > reach) return null;
  return at[i] + w[i] + t * b;
}

/**
 * The drop for a piece pressed at room point `from` and dragged to `to` on its floor plane: the same result as a Plan
 * drag by the same move (`dropTarget`), so 3D and Plan always agree. `snap` is the Snap toggle with Alt not held.
 */
export function floorDrop(
  project: Project,
  pieces: PlacedPiece[],
  id: string,
  from: FloorPoint,
  to: FloorPoint,
  snap: boolean,
  range: Mm = SNAP_RANGE,
): SnapResult | null {
  return dropTarget(project, pieces, id, to.x - from.x, to.z - from.z, snap, range);
}

/**
 * The height (mm) a dragged piece lands at: a piece on another piece is lifted off (ADR-065) to the floor, or stays
 * hung on the wall at its height; any other piece keeps its height. For the 3D preview.
 */
export function landingY(item: ProjectItem): Mm {
  if (item.placement?.kind !== 'above') return item.position.y;
  const pl = liftOff(item);
  return pl?.kind === 'wall' ? pl.height : 0;
}

/**
 * The drop for a display-only 3D model (ADR-076) pressed at `from` and dragged to `to` (ADR-203, G-105): the same
 * drop as a plan drag of the model (ADR-208, `modelPlace.modelDrop`): the 10 mm step, and with `snap` its sides snap
 * within `range` to the walls, the pieces' faces and the other models' sides; a model on a piece lands on the floor.
 * Whole mm; null when the model is not in the project. Never throws.
 */
export function modelDrop(
  project: Project,
  pieces: PlacedPiece[],
  id: string,
  from: FloorPoint,
  to: FloorPoint,
  snap: boolean,
  range: Mm = SNAP_RANGE,
): SnapResult | null {
  const d = placeDrop(project, pieces, id, to.x - from.x, to.z - from.z, snap, range);
  if (!d) return null;
  return {
    position: d.position,
    box: d.box,
    snap: d.snap
      ? { label: d.snap, notes: [], kind: d.snap.includes(' · ') ? 'corner' : 'side' }
      : null,
    hint: d.hint,
    refused: [],
  };
}

/**
 * How far a piece with floor box `box` may move by (`dx`, `dz`) and stay inside the project's room (G-711, user pick
 * 2026-12-09 "Stop at walls"): the whole move when it stays inside; else the piece goes as far as it can and then
 * slides along the wall it met. Without a room the one wall is the plan's back wall (z = 0). A piece that already
 * reaches outside moves freely (the room check reports it). Whole mm. Never throws.
 */
export function keepInRoom(
  project: Project,
  box: Box,
  dx: number,
  dz: number,
): { dx: number; dz: number } {
  const outline = project.room?.outline;
  const free = { dx: Math.round(dx), dz: Math.round(dz) };
  if (!project.room) {
    // Without a room the plan's back wall (z = 0, endless) is the one wall, as the snap and the plan have it.
    const back = box.yaw ? Math.min(...footprintOf(box).map(([, z]) => z)) : box.z;
    return back < 0 ? free : { dx: free.dx, dz: Math.max(free.dz, -back) + 0 };
  }
  if (!outline || outline.length < 3) return free;
  const fits = (x: number, z: number) => boxInside(outline, { ...box, x: box.x + x, z: box.z + z });
  if (!fits(0, 0) || fits(free.dx, free.dz)) return free;
  // The largest whole step along a path from (x0, z0) by (sx, sz) times k, k in 0..n, that still fits.
  const farthest = (x0: number, z0: number, sx: number, sz: number, n: number) => {
    let lo = 0,
      hi = n;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (fits(x0 + sx * mid, z0 + sz * mid)) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };
  // Along the straight path first, in whole mm of the longer axis.
  const n = Math.max(Math.abs(free.dx), Math.abs(free.dz));
  const k = farthest(0, 0, free.dx / n, free.dz / n, n);
  let x = Math.round((free.dx * k) / n),
    z = Math.round((free.dz * k) / n);
  if (!fits(x, z)) x = z = 0;
  // Then slide the rest along each axis.
  const restX = free.dx - x;
  if (restX) x += Math.sign(restX) * farthest(x, z, Math.sign(restX), 0, Math.abs(restX));
  const restZ = free.dz - z;
  if (restZ) z += Math.sign(restZ) * farthest(x, z, 0, Math.sign(restZ), Math.abs(restZ));
  return { dx: x + 0, dz: z + 0 };
}
