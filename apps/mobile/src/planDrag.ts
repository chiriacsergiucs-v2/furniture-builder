// What a finger on the room plan takes and where a drag puts it (ADR-065, ADR-093, ADR-308), as the web plan does it.
// The rules of where a piece lands and how a wall moves are the shared model's; this file only reads the gesture.
// No screen code and no phone module.
import { floorDrop, modelDrop } from '@furniture-builder/core/drag3d';
import { movedOutlines } from '@furniture-builder/core/moveOutlines';
import type { Project } from '@furniture-builder/core/projectDoc';
import type { ProjectModel } from '@furniture-builder/core/projectModel';
import {
  featureBox,
  inside,
  wallEnds,
  wallInward,
  type Pt,
  type Room,
  type RoomFeature,
} from '@furniture-builder/core/room';
import { snapStep } from '@furniture-builder/core/roomEdit';

export type HitKind = 'piece' | 'model' | 'feature' | 'wall';
export type Hit =
  | { kind: 'piece'; id: string }
  | { kind: 'model'; id: string }
  | { kind: 'feature'; id: string }
  | { kind: 'wall'; index: number };

export interface At {
  x: number;
  z: number;
}

/** Screen points a press must move before it counts as a drag. */
export const DRAG_THRESHOLD = 6;

const nearSegment = (at: At, a: Pt, b: Pt, slop: number) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1];
  const len = dx * dx + dz * dz;
  const k = len ? Math.max(0, Math.min(1, ((at.x - a[0]) * dx + (at.z - a[1]) * dz) / len)) : 0;
  return Math.hypot(at.x - a[0] - k * dx, at.z - a[1] - k * dz) <= slop;
};

/** What is under `at`, of the kinds allowed: a piece first (the chosen one before others), then a feature, a wall. */
export function hitTest(
  room: Room | undefined,
  pieces: ProjectModel['pieces'],
  at: At,
  slop: number,
  allow: readonly HitKind[],
  selected?: string,
  models: ProjectModel['models'] = [],
): Hit | undefined {
  if (allow.includes('piece')) {
    const under = pieces.filter((p) => inside(p.footprint as Pt[], at.x, at.z));
    const piece = under.find((p) => p.item.id === selected) ?? under.at(-1);
    if (piece) return { kind: 'piece', id: piece.item.id };
  }
  if (allow.includes('model')) {
    const m = [...models]
      .reverse()
      .find(({ box: b }) => at.x >= b.x && at.x <= b.x + b.w && at.z >= b.z && at.z <= b.z + b.d);
    if (m) return { kind: 'model', id: m.item.id };
  }
  if (room && allow.includes('feature')) {
    const f = [...room.features].reverse().find((x) => {
      const b = featureBox(room, x);
      return (
        !!b &&
        at.x >= b.x - slop &&
        at.x <= b.x + b.w + slop &&
        at.z >= b.z - slop &&
        at.z <= b.z + b.d + slop
      );
    });
    if (f) return { kind: 'feature', id: f.id };
  }
  if (room && allow.includes('wall')) {
    const index = room.outline.findIndex((_, i) => {
      const [a, b] = wallEnds(room, i);
      return nearSegment(at, a, b, slop);
    });
    if (index >= 0) return { kind: 'wall', index };
  }
  return undefined;
}

/** A dropped piece: where it lands, snapped when `snap` is on (ADR-070), as the move to make. */
export function pieceDrop(
  project: Project,
  model: ProjectModel,
  id: string,
  from: At,
  to: At,
  snap: boolean,
): { dx: number; dz: number; snapped: boolean; label?: string } | undefined {
  const item = project.items.find((i) => i.id === id);
  if (!item) return undefined;
  const land = floorDrop(project, model.pieces, id, from, to, snap);
  return land
    ? {
        dx: land.position.x - item.position.x,
        dz: land.position.z - item.position.z,
        snapped: !!land.snap,
        label: land.snap?.label,
      }
    : undefined;
}

/** A dragged door, window or zone: along its wall, or anywhere when it stands free, in 10 mm steps. */
export function featureDrop(room: Room, id: string, from: At, to: At): RoomFeature | undefined {
  const f = room.features.find((x) => x.id === id);
  if (!f) return undefined;
  if (f.wall === null)
    return {
      ...f,
      x: (f.x ?? 0) + snapStep(to.x - from.x, 10),
      z: (f.z ?? 0) + snapStep(to.z - from.z, 10),
    };
  const [a, b] = wallEnds(room, f.wall);
  const along = (to.x - from.x) * Math.sign(b[0] - a[0]) + (to.z - from.z) * Math.sign(b[1] - a[1]);
  return { ...f, from: f.from + snapStep(along, 10) };
}

/** A dragged wall: how far into the room it went (positive), in 10 mm steps, for `moveWall` (ADR-308). */
export function wallDrop(room: Room, index: number, from: At, to: At): number {
  const [nx, nz] = wallInward(room, index);
  return snapStep((to.x - from.x) * nx + (to.z - from.z) * nz, 10);
}

/**
 * The outlines shown under the finger while something is dragged: every piece that will move (the grabbed one, or the
 * whole selection when it is one of `chosen`, with groups and connected pieces), or the dragged model, feature or wall.
 */
export function dragGhost(
  project: Project,
  model: ProjectModel,
  hit: Hit,
  from: At,
  to: At,
  snap: boolean,
  chosen: readonly string[] = [],
): Pt[][] {
  if (hit.kind === 'piece') {
    const drop = pieceDrop(project, model, hit.id, from, to, snap);
    if (!drop) return [];
    const leads = chosen.length > 1 && chosen.includes(hit.id) ? chosen : [hit.id];
    return movedOutlines(project, model.pieces, leads, drop.dx, drop.dz);
  }
  const corners = (b: { x: number; z: number; w: number; d: number }): Pt[] => [
    [b.x, b.z],
    [b.x + b.w, b.z],
    [b.x + b.w, b.z + b.d],
    [b.x, b.z + b.d],
  ];
  if (hit.kind === 'model') {
    const b = modelDrop(project, model.pieces, hit.id, from, to, snap)?.box;
    return b ? [corners(b)] : [];
  }
  const room = project.room;
  if (!room) return [];
  if (hit.kind === 'feature') {
    const next = featureDrop(room, hit.id, from, to);
    const box = next && featureBox(room, next);
    return box ? [corners(box)] : [];
  }
  const delta = wallDrop(room, hit.index, from, to);
  const [nx, nz] = wallInward(room, hit.index);
  return [wallEnds(room, hit.index).map(([x, z]): Pt => [x + nx * delta, z + nz * delta])];
}
