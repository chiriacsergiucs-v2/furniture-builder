// ADR-326: the project changes of the room's surfaces, the plan picture, 3D models and the quick counts, each saved
// through `commit` like every other change. No screen code and no phone module.
import type { CountKey } from '@furniture-builder/core/counts';
import { newId } from '@furniture-builder/core/design';
import { makeModelItem, type ModelItem, type ModelSize } from '@furniture-builder/core/model3d';
import type { PlanPicture } from '@furniture-builder/core/planPicture';
import type { Project } from '@furniture-builder/core/projectDoc';
import { buildProjectModel } from '@furniture-builder/core/projectModel';
import { wallFinish, type FloorFinish, type WallFinish } from '@furniture-builder/core/room';
import type { Selection } from '@furniture-builder/core/selectPath';
import { countStep } from './edit';
import { commit, setRoom, type Change } from './projectEdit';

/** The web app's starting wall and floor colours. */
export const WALL_GREY = '#c9cdc8';
export const FLOOR_GREY = '#d9dcd6';

const same: (p: Project) => Change = (project) => ({ ok: true, project });

/** A wall's background set, or removed when `next` is undefined (ADR-145). */
export function setWallFinish(
  p: Project,
  wall: number,
  next: Omit<WallFinish, 'wall'> | undefined,
): Change {
  const room = p.room;
  if (!room || wall < 0 || wall >= room.outline.length) return same(p);
  if (!next && !wallFinish(room, wall)) return same(p);
  const walls = [
    ...(room.walls ?? []).filter((f) => f.wall !== wall),
    ...(next ? [{ wall, ...next }] : []),
  ].sort((a, b) => a.wall - b.wall);
  const { walls: _walls, ...rest } = room;
  void _walls;
  return setRoom(p, walls.length ? { ...rest, walls } : rest);
}

/** The floor's background set, or removed (ADR-208). */
export function setFloor(p: Project, floor: FloorFinish | undefined): Change {
  if (!p.room) return same(p);
  const { floor: _floor, ...rest } = p.room;
  void _floor;
  return setRoom(p, floor ? { ...rest, floor } : rest);
}

export function setPlanPicture(p: Project, picture: PlanPicture | undefined): Change {
  const { planPicture: _picture, ...rest } = p;
  void _picture;
  return commit(p, picture ? { ...rest, planPicture: picture } : rest);
}

/** A stored model put into the project, right of everything in it, as the web app adds it. */
export function addModel(
  p: Project,
  model: { id: string; name: string; size: ModelSize },
): Change & { added?: string } {
  const b = buildProjectModel(p).extent;
  const id = newId();
  const item = makeModelItem(id, model, b.w || b.d ? b.x + b.w : 0);
  const change = commit(p, { ...p, models: [...(p.models ?? []), item] });
  return change.ok ? { ...change, added: id } : change;
}

export function patchModel(p: Project, id: string, patch: Partial<ModelItem>): Change {
  const models = (p.models ?? []).map((m) => {
    if (m.id !== id) return m;
    const next = { ...m, ...patch };
    if ('placement' in patch && !patch.placement) delete next.placement;
    if ('front' in patch && !patch.front) delete next.front;
    return next;
  });
  return commit(p, { ...p, models });
}

export const removeModel = (p: Project, id: string): Change =>
  commit(p, { ...p, models: (p.models ?? []).filter((m) => m.id !== id) });

/** A quick count on a piece of the project, without leaving it (ADR-088). */
export function countPiece(
  p: Project,
  itemId: string,
  selected: Selection,
  key: CountKey,
  delta: 1 | -1,
): Change {
  const item = p.items.find((i) => i.id === itemId);
  if (!item) return same(p);
  const edit = countStep(item.design, selected, key, delta);
  if (!edit.ok) return { ok: false, errors: edit.errors };
  if (edit.design === item.design) return same(p);
  const design = { ...edit.design, updatedAt: new Date().toISOString() };
  const items = p.items.map((i) => (i.id === itemId ? { ...i, design } : i));
  return commit(p, { ...p, items });
}
