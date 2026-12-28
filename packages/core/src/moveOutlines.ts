/**
 * The plan outlines of every piece a drag would move (ADR-097, ADR-148, ADR-168): the dragged ones, their groups and
 * connected pieces, and what rests on them, as far as the walls let them go. Pure; nothing is changed.
 */
import { alongWalls, movingSet } from './connections';
import { moveBy, resolvePlacements } from './projectMove';
import type { PlacedPiece } from './projectPlace';
import type { Project } from './projectDoc';
import type { Pt } from './room';
import { moveUnit } from './wallStop';

/** `leads` are the pieces dragged; empty when the move is refused or nothing moves. */
export function movedOutlines(
  project: Project,
  pieces: readonly PlacedPiece[],
  leads: readonly string[],
  dx: number,
  dz: number,
): Pt[][] {
  const unit = movingSet(project, leads);
  const along = alongWalls(project, unit, dx, dz);
  const res =
    unit.length > 1
      ? moveUnit(project, unit, leads, along.dx, along.dz, 1)
      : moveBy(project, leads[0]!, along.dx, along.dz, 1);
  if (res.reason) return [];
  const places = (p: Project) => new Map(resolvePlacements(p).items.map((i) => [i.id, i.position]));
  const was = places(project);
  const now = places(res.project);
  return pieces.flatMap((piece) => {
    const a = was.get(piece.item.id);
    const b = now.get(piece.item.id);
    if (!a || !b || (a.x === b.x && a.z === b.z)) return [];
    return [piece.footprint.map(([x, z]): Pt => [x + b.x - a.x, z + b.z - a.z])];
  });
}
