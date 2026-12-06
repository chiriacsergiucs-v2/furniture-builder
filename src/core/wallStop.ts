/**
 * Moving a block of connected or grouped pieces stops at the first room wall a carried piece meets (user 2026-12-06,
 * N481). Kept out of `groupMove.ts` so the project-model import cycle (G-485) does not take in `snap.ts`. Pure.
 */
import { t } from '@furniture-builder/i18n';
import { moveItems } from './selection';
import { boundsOf, pieceName, type MoveResult } from './projectMove';
import { type Project } from './projectDoc';
import { roomConnectors } from './snap';

/**
 * A move by (dx, dz) cut short where one of the `carried` pieces — moved only because it is connected or grouped with
 * the piece the user moves — would pass a room wall it is inside of (user 2026-12-06: a piece connected to a neighbour
 * flush with the wall pushed that neighbour into the wall). The unit stops at the first wall, as a Move to slide does
 * (ADR-147); `stop` says which piece and wall stopped it (ADR-008: never silent), or null when nothing was cut. A piece
 * already past a wall is not held back by it. Whole mm in, whole mm out; unchanged without a room.
 */
function stopAtWalls(
  project: Project,
  carried: readonly string[],
  dx: number,
  dz: number,
): { dx: number; dz: number; stop: string | null } {
  if (!project.room || (!dx && !dz)) return { dx, dz, stop: null };
  const walls = roomConnectors(project.room).walls;
  const bounds = boundsOf(project);
  let out = { dx, dz };
  let stop: string | null = null;
  for (const id of carried) {
    const b = bounds.get(id);
    if (!b) continue;
    for (const axis of ['x', 'z'] as const) {
      const d = axis === 'x' ? out.dx : out.dz;
      if (!d) continue;
      const sign = Math.sign(d);
      const [lo, hi] = axis === 'x' ? [b.x, b.x + b.w] : [b.z, b.z + b.d];
      const [alo, ahi] = axis === 'x' ? [b.z, b.z + b.d] : [b.x, b.x + b.w];
      for (const w of walls) {
        if (w.axis !== axis || w.normal !== -sign || !(w.lo < ahi && alo < w.hi)) continue;
        const room = sign > 0 ? w.at - hi : lo - w.at;
        if (room < 0 || room >= Math.abs(axis === 'x' ? out.dx : out.dz)) continue;
        out = axis === 'x' ? { ...out, dx: sign * room } : { ...out, dz: sign * room };
        stop = t(
          '{name} moves with it and stops at wall {n}; Move alone moves a piece by itself.',
          {
            name: pieceName(project, id),
            n: w.wall + 1,
          },
        );
      }
    }
  }
  return { ...out, stop };
}

/**
 * Move the pieces `unit` by (dx, dz) rounded to whole `step`s, as one block (`moveItems`), stopping at the first wall a
 * piece carried along (in `unit` but not in `leads`) meets (`stopAtWalls`). `stop` names what stopped it; when it
 * cannot move at all, that is the refusal `reason` and the project is the same.
 */
export function moveUnit(
  project: Project,
  unit: readonly string[],
  leads: readonly string[],
  dx: number,
  dz: number,
  step = 1,
): MoveResult & { stop: string | null } {
  const snap = (d: number) => (Number.isFinite(d) ? Math.round(d / step) * step : 0) || 0;
  const cut = stopAtWalls(
    project,
    unit.filter((id) => !leads.includes(id)),
    snap(dx),
    snap(dz),
  );
  if (cut.stop && !cut.dx && !cut.dz) return { project, reason: cut.stop, stop: cut.stop };
  return { ...moveItems(project, unit, cut.dx, cut.dz, 1), stop: cut.stop };
}
