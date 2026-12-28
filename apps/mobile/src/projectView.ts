// The project 3D view's screen-free part (ADR-326, ADR-093): what can be picked, the ray under a finger, and the moves
// and turns. The drop, the walls, groups and connections are the shared model's, as in the web app; nothing here makes
// geometry of its own (ADR-004). No expo or react-native here.
import { pruneCommon } from '@furniture-builder/core/common';
import {
  alongWalls,
  movingSet,
  pruneConnections,
  settleConnections,
} from '@furniture-builder/core/connections';
import {
  floorDrop,
  floorPoint,
  grabHeight,
  keepInRoom,
  modelDrop,
} from '@furniture-builder/core/drag3d';
import { tryTurn } from '@furniture-builder/core/arrange';
import { withGroups } from '@furniture-builder/core/groupMove';
import { turnModelItem } from '@furniture-builder/core/model3d';
import { moveModelTo } from '@furniture-builder/core/modelPlace';
import {
  moveBy,
  pieceName,
  PROJECT_SCHEMA,
  pruneGroups,
  pruneRunExtras,
  pruneWorktopEdges,
  pruneWorktopJoints,
  refreshRunParts,
  remakeAskedParts,
  resolvePlacements,
  type Project,
  type ProjectModel,
} from '@furniture-builder/core/project';
import { turnSelection } from '@furniture-builder/core/selection';
import { syncSets } from '@furniture-builder/core/sets';
import { pruneShared } from '@furniture-builder/core/shared';
import type { SnapResult } from '@furniture-builder/core/snap';
import type { Box, Panel } from '@furniture-builder/core/types';
import {
  applyBindings,
  applyPieceBindings,
  heldByBinding,
} from '@furniture-builder/core/variables';
import { moveUnit } from '@furniture-builder/core/wallStop';
import { PerspectiveCamera, Ray, Vector3, Box3 } from 'three';
import { boards, cameraAt, FOV, type Board, type Orbit, type Sphere } from './scene3d';

/** A thing that can be picked: a piece, or a display-only 3D model (ADR-076). */
export interface Item3D {
  id: string;
  kind: 'piece' | 'model';
  name: string;
  box: Box;
}

export const itemsOf = (project: Project, built: ProjectModel): Item3D[] => [
  ...built.pieces.map((pc) => ({
    id: pc.item.id,
    kind: 'piece' as const,
    name: pieceName(project, pc.item.id),
    box: pc.bounds,
  })),
  ...built.models.map((m) => ({
    id: m.item.id,
    kind: 'model' as const,
    name: m.item.name,
    box: m.box,
  })),
];

/** A box as a board, turned as the model turns it, for outlines and stand-ins. */
export const boxBoard = (id: string, box: Box): Board =>
  boards([{ id, materialId: '', thicknessAxis: 'z', box } as unknown as Panel], false)[0]!;

/** The ray from the camera through the point (x, y) of a view `width` × `height` points. */
export function rayAt(
  orbit: Orbit,
  sphere: Sphere,
  size: { width: number; height: number },
  x: number,
  y: number,
): Ray {
  const aspect = size.width / size.height;
  const at = cameraAt(orbit, sphere, aspect);
  const camera = new PerspectiveCamera(FOV, aspect, at.near, at.far);
  camera.position.set(...at.position);
  camera.lookAt(...sphere.centre);
  camera.updateMatrixWorld();
  const through = new Vector3((x / size.width) * 2 - 1, 1 - (y / size.height) * 2, 0.5).unproject(
    camera,
  );
  return new Ray(camera.position.clone(), through.sub(camera.position).normalize());
}

/** The nearest item the ray meets, and where. */
export function pick(items: readonly Item3D[], ray: Ray): { item: Item3D; at: Vector3 } | null {
  let best: { item: Item3D; at: Vector3; far: number } | null = null;
  const box = new Box3();
  for (const item of items) {
    const { x, y, z, w, h, d } = item.box;
    box.min.set(x, y, z);
    box.max.set(x + w, y + h, z + d);
    const at = ray.intersectBox(box, new Vector3());
    if (!at) continue;
    const far = at.distanceTo(ray.origin);
    if (!best || far < best.far) best = { item, at, far };
  }
  return best && { item: best.item, at: best.at };
}

const floorOf = (ray: Ray, height: number) =>
  floorPoint({ origin: ray.origin.toArray(), dir: ray.direction.toArray() }, height);

/** A finger drag in progress: the item, the plane it slides on and where it was pressed. */
export interface Drag {
  id: string;
  kind: Item3D['kind'];
  height: number;
  from: { x: number; z: number };
}

export function startDrag(item: Item3D, at: Vector3, ray: Ray): Drag | null {
  const height = grabHeight(item.box.y, item.box.h, at.y);
  const from = floorOf(ray, height);
  return from && { id: item.id, kind: item.kind, height, from };
}

/** Where the drag would drop now (the plan's drop); null off the floor. */
export function dropOf(
  project: Project,
  built: ProjectModel,
  drag: Drag,
  ray: Ray,
  snap: boolean,
): SnapResult | null {
  let to = floorOf(ray, drag.height);
  if (!to) return null;
  if (drag.kind === 'model') return modelDrop(project, built.pieces, drag.id, drag.from, to, snap);
  // A piece on its own stops at the room's walls and slides along them (G-711).
  const piece = built.pieces.find((pc) => pc.item.id === drag.id);
  if (piece) {
    const d = keepInRoom(project, piece.bounds, to.x - drag.from.x, to.z - drag.from.z);
    to = { x: drag.from.x + d.dx, z: drag.from.z + d.dz };
  }
  return floorDrop(project, built.pieces, drag.id, drag.from, to, snap);
}

/** The project after a move or turn; `reason`: why it was refused or cut short. The same project: nothing moved. */
export interface Change {
  project: Project;
  reason?: string;
}

/**
 * What a committed move goes through, as in the web app: value sets, bindings (a bound position is held), pieces that
 * follow others and the run parts. Sizes and designs do not change here, so size locks and linked copies are not asked.
 */
function settle(before: Project, next: Project, now: Date): Change {
  if (next === before) return { project: before };
  const synced = applyPieceBindings(syncSets(next));
  const bound = remakeAskedParts(synced, applyBindings(synced));
  const held = heldByBinding(before, next, bound);
  const project: Project = {
    ...pruneWorktopEdges(
      pruneWorktopJoints(
        refreshRunParts(
          resolvePlacements(
            pruneRunExtras(pruneShared(pruneConnections(pruneCommon(pruneGroups(bound))))),
          ),
        ),
      ),
    ),
    schemaVersion: PROJECT_SCHEMA,
    updatedAt: now.toISOString(),
  };
  return { project, ...(held ? { reason: held } : {}) };
}

/** A piece moved on the plan with its group and its connected neighbours (ADR-148, ADR-168, ADR-207). */
export function movePiece(
  project: Project,
  id: string,
  dx: number,
  dz: number,
  { step, snapped = false }: { step: number; snapped?: boolean },
  now = new Date(),
): Change {
  const unit = movingSet(project, [id]);
  const along = alongWalls(project, unit, dx, dz);
  const res =
    unit.length > 1
      ? moveUnit(project, unit, [id], along.dx, along.dz, step)
      : moveBy(project, id, along.dx, along.dz, step);
  if (res.reason) return { project, reason: res.reason };
  if (res.project === project) return { project };
  const done = settle(project, settleConnections(res.project, unit, snapped), now);
  const stop = 'stop' in res && typeof res.stop === 'string' ? res.stop : undefined;
  return { ...done, ...(stop ? { reason: stop } : {}) };
}

/** The drag's end: the drop committed. */
export function dropItem(project: Project, drag: Drag, drop: SnapResult, now = new Date()): Change {
  if (drag.kind === 'model')
    return settle(project, moveModelTo(project, drag.id, drop.position), now);
  const item = project.items.find((i) => i.id === drag.id);
  if (!item) return { project };
  return movePiece(
    project,
    drag.id,
    drop.position.x - item.position.x,
    drop.position.z - item.position.z,
    { step: 1, snapped: !!drop.snap },
    now,
  );
}

/** A button's move by one step along the room's x or z. */
export function nudge(
  project: Project,
  item: Pick<Item3D, 'id' | 'kind'>,
  dx: number,
  dz: number,
  step: number,
  now = new Date(),
): Change {
  if (item.kind === 'piece') return movePiece(project, item.id, dx, dz, { step }, now);
  const model = project.models?.find((m) => m.id === item.id);
  if (!model) return { project };
  const { x, y, z } = model.position;
  return settle(project, moveModelTo(project, item.id, { x: x + dx, y, z: z + dz }), now);
}

/** A quarter turn (ADR-069): a grouped piece turns with its group; a model keeps its centre. */
export function turn(
  project: Project,
  item: Pick<Item3D, 'id' | 'kind'>,
  dir: 1 | -1,
  now = new Date(),
): Change {
  if (item.kind === 'model') {
    if (!project.models?.some((m) => m.id === item.id)) return { project };
    const models = project.models.map((m) => {
      if (m.id !== item.id) return m;
      const turned = turnModelItem(m, dir);
      // A model on a piece keeps its new place along it (ADR-208).
      return m.placement?.kind === 'above'
        ? {
            ...turned,
            placement: {
              ...m.placement,
              offsetX: m.placement.offsetX + turned.position.x - m.position.x,
            },
          }
        : turned;
    });
    return settle(project, { ...project, models }, now);
  }
  const group = withGroups(project, [item.id]);
  const res =
    group.length > 1 ? turnSelection(project, group, dir) : tryTurn(project, item.id, dir);
  if (res.reason) return { project, reason: res.reason };
  return settle(project, res.project, now);
}
