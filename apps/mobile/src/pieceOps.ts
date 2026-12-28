// ADR-326: what the piece card and the selection do to a project, as the web store's actions do it (designStore.ts,
// designRunActions.ts). Every rule is the shared model's and every change goes through `commit`. No screen code.
import { alignItems, distributeItems, skippedText } from '@furniture-builder/core/align';
import { addLinkedCopy, linkIdentical } from '@furniture-builder/core/linked';
import { mirrorItem, mirrorRun } from '@furniture-builder/core/arrange';
import { commonPanelCheck } from '@furniture-builder/core/common';
import {
  alongWalls,
  carryUnits,
  connect,
  connectionCheck,
  connectWall,
  disconnect,
  disconnectWall,
  isConnected,
  movingSet,
  settleConnections,
  wallAgainst,
  wallsOf,
} from '@furniture-builder/core/connections';
import type { ViewFamily } from '@furniture-builder/core/catalog/local';
import { newId } from '@furniture-builder/core/design';
import { carryGroups, withGroups } from '@furniture-builder/core/groupMove';
import { resizeGroup, type WidthSplit } from '@furniture-builder/core/groupSize';
import {
  droppedWallConnections,
  insertTemplate,
  keptVariables,
} from '@furniture-builder/core/insertTemplate';
import { kitBlocked } from '@furniture-builder/core/kit';
import { mergeItems } from '@furniture-builder/core/merge';
import { moveTo, type MoveToAction } from '@furniture-builder/core/moveTo';
import { carryEdits, carryText, ownEdits } from '@furniture-builder/core/ownEdits';
import { keepLockedPieces, lockBlocked } from '@furniture-builder/core/pieceLocks';
import type { Project } from '@furniture-builder/core/projectDoc';
import { buildProjectModel } from '@furniture-builder/core/projectModel';
import { removeBlocked, removeProjectItem } from '@furniture-builder/core/projectMove';
import type { ProjectTemplate } from '@furniture-builder/core/projectTemplate';
import { replaceItem, replaceReport } from '@furniture-builder/core/replace';
import {
  duplicateItems,
  groupItems,
  mirrorItems,
  renameGroup,
  turnSelection,
  ungroup,
} from '@furniture-builder/core/selection';
import { settleDesign } from '@furniture-builder/core/settleDesign';
import { sharedSideCheck } from '@furniture-builder/core/shared';
import { resizeBlocked } from '@furniture-builder/core/sizeLock';
import { splitItem } from '@furniture-builder/core/split';
import type { Design } from '@furniture-builder/core/types';
import { setWallHung } from '@furniture-builder/core/wallHung';
import { keepOutOfWalls, moveUnit } from '@furniture-builder/core/wallStop';
import { t } from '@furniture-builder/i18n';
import { commit, type Change } from './projectEdit';

const refuse = (...errors: string[]): Change => ({ ok: false, errors });
const same = (p: Project, note?: string): Change => ({ ok: true, project: p, note });
/** `ids` that are pieces: 3D models are display only (ADR-076). */
export const pieceIdsOf = (p: Project, ids: readonly string[]) =>
  ids.filter((id) => p.items.some((i) => i.id === id));

/** An edit made inside a project piece (ADR-088): locks refuse it, the piece's own rules settle it. */
export function editPiece(p: Project, id: string, next: Design): Change {
  const item = p.items.find((i) => i.id === id);
  if (!item) return same(p);
  const locked =
    resizeBlocked(p, id, next) ?? lockBlocked(p, id, next) ?? kitBlocked(item.design, next);
  if (locked) return refuse(locked);
  const design = {
    ...settleDesign(next, item.bindings?.map((b) => b.target) ?? []),
    updatedAt: new Date().toISOString(),
  };
  return commit(p, { ...p, items: p.items.map((i) => (i.id === id ? { ...i, design } : i)) });
}

export function moveSelection(p: Project, ids: string[], dx: number, dz: number, snapped = false) {
  const unit = movingSet(p, ids);
  const along = alongWalls(p, unit, dx, dz);
  const res = moveUnit(p, unit, ids, along.dx, along.dz, 1);
  if (res.reason) return refuse(res.reason);
  if (res.project === p) return same(p, res.stop ?? undefined);
  return commit(p, settleConnections(res.project, unit, snapped), res.stop ?? undefined);
}

export function turnSelected(p: Project, ids: string[], dir: 1 | -1): Change {
  const res = turnSelection(p, withGroups(p, ids), dir);
  return res.reason ? refuse(res.reason) : commit(p, res.project);
}

const moved = (reasons: string[]) =>
  reasons.length
    ? t('Moved without mirroring: {reasons}', { reasons: reasons.join('; ') })
    : undefined;

export function mirrorSelected(p: Project, ids: string[]): Change {
  const res = mirrorItems(p, withGroups(p, ids));
  return res.refused ? refuse(res.refused) : commit(p, res.project, moved(res.reasons));
}

export function mirrorPiece(p: Project, id: string): Change {
  if (withGroups(p, [id]).length > 1) return mirrorSelected(p, [id]);
  const res = mirrorItem(p, id);
  return res.reason ? refuse(res.reason) : commit(p, res.project);
}

export function mirrorTheRun(p: Project, id: string): Change {
  const res = mirrorRun(p, id);
  if (res.refused) return refuse(res.refused);
  return commit(
    p,
    res.project,
    res.reasons.length
      ? t('Moved, nothing to mirror inside: {reasons}.', { reasons: res.reasons.join('; ') })
      : undefined,
  );
}

export function removeSelected(p: Project, ids: string[]): Change {
  const why = removeBlocked(p, ids);
  if (why) return refuse(why);
  let next = p;
  for (const id of ids) next = removeProjectItem(next, id);
  const models = next.models?.filter((m) => !ids.includes(m.id));
  return commit(p, models && models.length !== next.models?.length ? { ...next, models } : next);
}

/** The change and the copies' ids. */
export function duplicateSelected(p: Project, ids: string[]): { change: Change; ids: string[] } {
  const res = duplicateItems(p, ids);
  return { change: res.ids.length ? commit(p, res.project) : same(p), ids: res.ids };
}

export function groupSelected(p: Project, ids: string[]): Change {
  const res = groupItems(p, ids);
  return res.groupId ? commit(p, res.project) : same(p);
}
export const ungroupGroup = (p: Project, id: string): Change => commit(p, ungroup(p, id));
export const nameGroup = (p: Project, id: string, name: string): Change =>
  commit(p, renameGroup(p, id, name));

export function alignSelected(p: Project, ids: string[], how: Parameters<typeof alignItems>[2]) {
  const lined = alignItems(p, ids, how);
  const kept = keepOutOfWalls(p, lined.project);
  const res = { ...lined, project: kept.project, skipped: [...lined.skipped, ...kept.skipped] };
  const carried = carryGroups(p, res.project, ids);
  if (carried.reason) return refuse(carried.reason);
  const changed = carried.project !== p && carried.project.items.some((it, i) => it !== p.items[i]);
  const note = skippedText(res) || (changed || ids.length < 2 ? '' : t('Already in line.'));
  return changed ? commit(p, carried.project, note || undefined) : same(p, note || undefined);
}

export function distributeSelected(p: Project, ids: string[]): Change {
  const res = distributeItems(p, ids);
  const carried = carryGroups(p, res.project, ids);
  if (carried.reason) return refuse(carried.reason);
  const gaps = res.gaps ? t('Gaps now {gaps} mm.', { gaps: res.gaps.join(' · ') }) : '';
  const note = [gaps, skippedText(res)].filter(Boolean).join(' ') || undefined;
  return carried.project.items.some((it, i) => it !== p.items[i])
    ? commit(p, carried.project, note)
    : same(p, note);
}

export function sendSelected(p: Project, ids: string[], action: MoveToAction): Change {
  const one = moveTo(p, ids, action, false);
  const res = one.reason ? one : carryUnits(p, one.project, ids);
  if (res.reason) return refuse(res.reason);
  if (res.project === p) return same(p);
  return commit(p, settleConnections(res.project, movingSet(p, ids, true), true));
}

export function commonPanel(
  p: Project,
  ids: string[],
  kind: 'top' | 'bottom',
  on: boolean,
): Change {
  const others = (p.common ?? []).filter(
    (c) => c.kind !== kind || !c.itemIds.some((x) => ids.includes(x)),
  );
  let common = others;
  if (on) {
    const plan = commonPanelCheck(p, ids, kind);
    if (plan.reason) return refuse(plan.reason);
    // A panel linked again keeps its own band (ADR-329).
    const band = p.common?.find((c) => !others.includes(c) && c.band)?.band;
    common = [...others, { id: newId(), kind, itemIds: plan.ids, ...(band ? { band } : {}) }];
  }
  const { common: _was, ...rest } = p;
  void _was;
  return commit(p, common.length ? { ...rest, common } : rest);
}

export function sharedSides(p: Project, ids: string[], on: boolean): Change {
  const others = (p.sharedSides ?? []).filter((c) => !c.itemIds.some((x) => ids.includes(x)));
  let next = others;
  if (on) {
    const plan = sharedSideCheck(p, ids);
    if (plan.reason) return refuse(plan.reason);
    next = [...others, { id: newId(), itemIds: plan.ids }];
  }
  const { sharedSides: _was, ...rest } = p;
  void _was;
  return commit(p, next.length ? { ...rest, sharedSides: next } : rest);
}

export function connectPieces(p: Project, a: string, b: string, on: boolean): Change {
  if (!on) return isConnected(p, a, b) ? commit(p, disconnect(p, a, b)) : same(p);
  const { reason, kind } = connectionCheck(p, a, b, buildProjectModel(p).pieces);
  if (reason) return refuse(reason);
  return isConnected(p, a, b) ? same(p) : commit(p, connect(p, a, b, kind));
}

export function againstWall(p: Project, id: string, on: boolean): Change {
  if (!on) return commit(p, disconnectWall(p, id));
  if (wallsOf(p, id).length) return same(p);
  const { wall, reason } = wallAgainst(p, id, buildProjectModel(p).pieces);
  if (wall === null) return reason ? refuse(reason) : same(p);
  return commit(p, connectWall(p, id, wall));
}

/** Hang the pieces on the wall rail or stand them (ADR-318); a construction-locked piece is named and kept. */
export function hangSelected(p: Project, ids: string[], on: boolean): Change {
  const res = setWallHung(p, ids, on);
  const { project, kept } = keepLockedPieces(p, res.project, ['constructionLocked']);
  const n = res.applied.length - kept.length;
  const done =
    n < 1
      ? t('No piece changed.')
      : on
        ? t('Hung on the wall rail: {n|# piece|# pieces}.', { n })
        : t('Standing on the floor: {n|# piece|# pieces}.', { n });
  const note = [done, ...res.skipped, ...kept.map((name) => t('{name}: locked', { name }))].join(
    ' ',
  );
  return n < 1 ? same(p, note) : commit(p, project, note);
}

export function sizeGroup(
  p: Project,
  ids: string[],
  key: Parameters<typeof resizeGroup>[2],
  value: number,
  split: WidthSplit,
): Change {
  const res = resizeGroup(p, ids, key, value, split);
  if (res.reason) return refuse(res.reason);
  const note = res.kept.length ? t('Kept: {list}.', { list: res.kept.join(', ') }) : undefined;
  return res.project === p ? same(p, note) : commit(p, res.project, note);
}

export function mergePieces(p: Project, a: string, b: string): { change: Change; id?: string } {
  const res = mergeItems(p, a, b);
  if (!res.mergedId) return { change: refuse(...res.issues) };
  return { change: commit(p, res.project, res.issues.join(' ') || undefined), id: res.mergedId };
}

export function splitPiece(p: Project, id: string, index: number): { change: Change; id?: string } {
  const res = splitItem(p, id, index);
  if (!res.ids) return { change: refuse(...res.issues) };
  return { change: commit(p, res.project), id: res.ids[0] };
}

export function linkedCopy(p: Project, id: string): { change: Change; id?: string } {
  const res = addLinkedCopy(p, id);
  return res ? { change: commit(p, res.project), id: res.id } : { change: same(p) };
}
export const linkSame = (p: Project, id: string): Change => commit(p, linkIdentical(p, id));

/** A fresh design in the piece's place (ADR-098): its own edits carried where the new one has them (ADR-124). */
export function replacePiece(
  p: Project,
  id: string,
  design: Design,
  families: ViewFamily[],
): Change {
  const item = p.items.find((i) => i.id === id);
  if (!item) return same(p);
  const carry = carryEdits(design, ownEdits(item, families));
  const change = commit(p, replaceItem(p, id, carry.design));
  if (!change.ok) return change;
  const report = replaceReport(
    p,
    buildProjectModel(p),
    change.project,
    buildProjectModel(change.project),
    id,
  );
  return { ...change, note: [report.text, carryText(carry)].filter(Boolean).join(' ') };
}

export function insertInto(p: Project, template: ProjectTemplate): Change {
  // A variable the project already has keeps its value (ADR-170); a connection to a missing wall is dropped (ADR-207).
  const kept = keptVariables(p, template);
  const dropped = droppedWallConnections(p, template);
  const res = insertTemplate(p, template);
  if (!res.ids.length) return same(p);
  const notes = [
    ...(kept.length
      ? [
          t('Kept the project’s {names}; the inserted pieces follow it.', {
            names: kept.map((n) => `“${n}”`).join(', '),
          }),
        ]
      : []),
    ...(dropped
      ? [
          t(
            '{n|# wall connection was|# wall connections were} left out: this room has no such wall.',
            { n: dropped },
          ),
        ]
      : []),
  ];
  return commit(p, res.project, notes.join(' ') || undefined);
}
