// ADR-326: every change the phone makes to a project. The rules are the shared model's; `commit` runs them in the web
// app's order (`passProject` in src/store/designStore.ts) and refuses a document that would not load again (ADR-011).
// No screen code and no phone module.
import { buildModel } from '@furniture-builder/core/build';
import { catalogFamilies } from '@furniture-builder/core/catalog';
import { duplicateItem, setItemRotation, tryTurn } from '@furniture-builder/core/arrange';
import { pruneCommon } from '@furniture-builder/core/common';
import { newId } from '@furniture-builder/core/design';
import {
  alongWalls,
  carryUnits,
  movingSet,
  pruneConnections,
  settleConnections,
} from '@furniture-builder/core/connections';
import { carryGroups, withGroups } from '@furniture-builder/core/groupMove';
import { setWallHeight } from '@furniture-builder/core/height';
import { propagateLinks } from '@furniture-builder/core/linked';
import { moveTo, type MoveToAction } from '@furniture-builder/core/moveTo';
import type { Handle } from '@furniture-builder/core/types';
import { syncRef } from '@furniture-builder/core/ownEdits';
import { pieceLocksBlocked } from '@furniture-builder/core/pieceLocks';
import {
  newProject,
  PROJECT_SCHEMA,
  pruneGroups,
  type Project,
  type ProjectItem,
  type ProjectSettings,
} from '@furniture-builder/core/projectDoc';
import { restoredProject, type ProjectVersion } from '@furniture-builder/core/projectVersion';
import {
  moveBy,
  removeBlocked,
  removeProjectItem,
  resolvePlacements,
  setLocked,
  tapPosition,
  type MoveResult,
} from '@furniture-builder/core/projectMove';
import { makeItem } from '@furniture-builder/core/projectPlace';
import { pruneWorktopEdges, refreshRunParts } from '@furniture-builder/core/projectProfiles';
import { pruneRunExtras, trySetGap } from '@furniture-builder/core/projectRuns';
import {
  followProject,
  setProjectSetting,
  withSettings,
  type SettingKey,
} from '@furniture-builder/core/projectSettings';
import { validateProject } from '@furniture-builder/core/projectValidate';
import { pruneWorktopJoints, remakeAskedParts } from '@furniture-builder/core/projectWorktops';
import type { Room } from '@furniture-builder/core/room';
import { turnSelection } from '@furniture-builder/core/selection';
import { syncSets } from '@furniture-builder/core/sets';
import { pruneShared } from '@furniture-builder/core/shared';
import { sizeLockBlocked } from '@furniture-builder/core/sizeLock';
import { hasStagger, refreshStagger } from '@furniture-builder/core/stagger';
import type { Design } from '@furniture-builder/core/types';
import {
  applyBindings,
  applyPieceBindings,
  heldByBinding,
} from '@furniture-builder/core/variables';
import { moveUnit } from '@furniture-builder/core/wallStop';
import type { RoomEdit } from './projectRoom';

/** The handle choices of a project or a definition list; `''` is "not set here". */
export const HANDLES: Record<string, Handle | null> = {
  bar: { kind: 'bar' },
  knob: { kind: 'knob' },
  push: { kind: 'push' },
  none: null,
};

/** `note`: the change was made, but not all of it (a bound field held, a wall that stopped a move). */
/** A change, or what makes one from the project as it is by then; false: nothing was saved. */
export type CommitChange = (c: Change | ((latest: Project) => Change)) => boolean;

export type Change =
  { ok: true; project: Project; note?: string } | { ok: false; errors: string[] };

const refuse = (...errors: string[]): Change => ({ ok: false, errors });

const restagger = (p: Project): Project => {
  let changed = false;
  const items = p.items.map((i) => {
    if (!hasStagger(i.design.product)) return i;
    const design = refreshStagger(i.design, buildModel(i.design));
    if (design === i.design) return i;
    changed = true;
    return { ...i, design };
  });
  return changed ? { ...p, items } : p;
};

/** "Change all copies" (ADR-245), on unless the person turned it off; the editor sets it from the phone's setting. */
let linkAll = true;
export const setLinkAll = (on: boolean) => {
  linkAll = on;
};

/** `next` as it is saved after a change to `base`. The same project back when nothing changed. */
export function commit(base: Project, next: Project, note?: string): Change {
  if (next === base) return { ok: true, project: base, note };
  let linked = propagateLinks(base, next, linkAll);
  const items = linked.items.map((i) => syncRef(i, catalogFamilies));
  if (items.some((i, n) => i !== linked.items[n])) linked = { ...linked, items };
  const locked = sizeLockBlocked(base, linked) ?? pieceLocksBlocked(base, linked);
  if (locked) return refuse(locked);
  const synced = applyPieceBindings(syncSets(linked));
  const bound = remakeAskedParts(synced, applyBindings(synced));
  const held = heldByBinding(base, linked, bound);
  const project: Project = {
    ...pruneWorktopEdges(
      pruneWorktopJoints(
        refreshRunParts(
          resolvePlacements(
            pruneRunExtras(
              pruneShared(pruneConnections(pruneCommon(pruneGroups(restagger(bound))))),
            ),
          ),
        ),
      ),
    ),
    schemaVersion: PROJECT_SCHEMA,
    updatedAt: new Date().toISOString(),
  };
  const errors = validateProject(project);
  if (errors.length) return { ok: false, errors };
  return { ok: true, project, note: held ?? note };
}

/** A move's result as a change: its reason refuses it. */
const moved = (base: Project, res: MoveResult): Change =>
  res.reason ? refuse(res.reason) : commit(base, res.project);

export const createProject = (name: string): Project => newProject(name.trim());

export function renameProject(p: Project, name: string): Change {
  const v = name.trim();
  return v ? commit(p, v === p.name ? p : { ...p, name: v }) : refuse('');
}

/** A copy of a saved project under a new id (ADR-227), validated first. */
export function duplicateProject(p: Project, name: string): Change {
  const at = new Date().toISOString();
  const project: Project = {
    ...structuredClone(p),
    schemaVersion: PROJECT_SCHEMA,
    id: newId(),
    name,
    createdAt: at,
    updatedAt: at,
  };
  const errors = validateProject(project);
  return errors.length ? { ok: false, errors } : { ok: true, project };
}

export function addPiece(p: Project, design: Design, libraryId?: string): Change {
  const item = makeItem(p, withSettings(design, p.settings), libraryId);
  return commit(p, { ...p, items: [...p.items, item] });
}

export function removePiece(p: Project, id: string): Change {
  const why = removeBlocked(p, [id]);
  return why ? refuse(why) : commit(p, removeProjectItem(p, id));
}

export function copyPiece(p: Project, id: string): Change {
  const res = duplicateItem(p, id);
  return res ? commit(p, res.project) : { ok: true, project: p };
}

export function renamePiece(p: Project, id: string, name: string): Change {
  const v = name.trim();
  if (!v) return refuse('');
  const items = p.items.map((i) => (i.id === id ? { ...i, design: { ...i.design, name: v } } : i));
  return commit(p, { ...p, items });
}

/** A move on the plan: groups and connected pieces come along, a piece against a wall slides along it. */
export function movePiece(
  p: Project,
  id: string,
  dxMm: number,
  dzMm: number,
  snapped = false,
): Change {
  const unit = movingSet(p, [id]);
  const { dx, dz } = alongWalls(p, unit, dxMm, dzMm);
  const res = unit.length > 1 ? moveUnit(p, unit, [id], dx, dz, 1) : moveBy(p, id, dx, dz, 1);
  if (res.reason) return refuse(res.reason);
  const stop = 'stop' in res && typeof res.stop === 'string' ? res.stop : undefined;
  if (res.project === p) return { ok: true, project: p, note: stop };
  return commit(p, settleConnections(res.project, unit, snapped), stop);
}

/** The piece's left-back corner to a room point, as a tap on the web plan places it. */
export function placePiece(p: Project, id: string, x: number, z: number): Change {
  const item = p.items.find((i) => i.id === id);
  if (!item) return { ok: true, project: p };
  const to = tapPosition(item, x, z);
  return movePiece(p, id, to.x - item.position.x, to.z - item.position.z);
}

export function turnPiece(p: Project, id: string, dir: 1 | -1): Change {
  const group = withGroups(p, [id]);
  return moved(p, group.length > 1 ? turnSelection(p, group, dir) : tryTurn(p, id, dir));
}

/** A typed whole-degree rotation. */
export function rotatePiece(p: Project, id: string, deg: number): Change {
  const one = setItemRotation(p, id, deg);
  return moved(p, one.reason ? one : carryGroups(p, one.project, [id]));
}

/** A piece's position or placement fields; a grouped piece takes its group along. */
export function patchPiece(
  p: Project,
  id: string,
  patch: Partial<Pick<ProjectItem, 'position' | 'placement' | 'quantity'>>,
): Change {
  const next = { ...p, items: p.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) };
  return moved(
    p,
    'position' in patch || 'placement' in patch ? carryGroups(p, next, [id]) : { project: next },
  );
}

export function hangPiece(p: Project, id: string, height: number): Change {
  const one = setWallHeight(p, id, height);
  return moved(p, one.reason ? one : carryGroups(p, one.project, [id]));
}

export function gapPiece(p: Project, id: string, gap: number): Change {
  const one = trySetGap(p, id, gap, true);
  const res = one.reason ? one : carryGroups(p, one.project, [id]);
  if (res.reason) return refuse(res.reason);
  if (res.project === p) return { ok: true, project: p };
  return commit(p, settleConnections(res.project, [id], false));
}

export function sendPiece(p: Project, id: string, action: MoveToAction): Change {
  const one = moveTo(p, [id], action, false);
  const res = one.reason ? one : carryUnits(p, one.project, [id]);
  if (res.reason) return refuse(res.reason);
  if (res.project === p) return { ok: true, project: p };
  return commit(p, settleConnections(res.project, movingSet(p, [id], true), true));
}

export const lockPiece = (p: Project, id: string, on: boolean): Change =>
  commit(p, setLocked(p, id, on));

/** A new room, or none: the pieces stay either way. */
export function setRoom(p: Project, room: Room | undefined): Change {
  if (room) return commit(p, { ...p, room });
  const { room: _room, ...rest } = p;
  void _room;
  return commit(p, rest);
}

export function editRoom(p: Project, edit: RoomEdit): Change {
  if (edit.reason) return refuse(edit.reason);
  return edit.room === p.room ? { ok: true, project: p } : setRoom(p, edit.room);
}

/** Fill the room into the open project: the mix's pieces are added to it (ADR-173). */
export const addMix = (p: Project, mix: Project): Change =>
  commit(p, { ...p, items: [...p.items, ...mix.items] });

/** A project setting, set or cleared: every piece that followed it takes the new value (ADR-124). */
export function setSetting(
  p: Project,
  key: SettingKey,
  value: ProjectSettings[SettingKey] | undefined,
): { change: Change; applied: number } {
  const res = setProjectSetting(p, key, value);
  return { change: commit(p, res.project), applied: res.applied.length };
}

export const followSetting = (p: Project, id: string, key: SettingKey): Change =>
  commit(p, followProject(p, id, key));

/** A kept version's content put back over the open project (ADR-123). */
export const restoreVersion = (p: Project, v: ProjectVersion): Change =>
  commit(p, restoredProject(p, v));
