/**
 * What a merge of two cabinets (ADR-047) keeps of each piece's own choices and of the project records that name them:
 * everything that can be said of the one merged piece is carried over; what cannot is a reason to refuse the merge,
 * never dropped (audit P1-37, P1-38).
 */
import { t as tx } from '@furniture-builder/i18n';
import { newId } from './design';
import { pruneCommon } from './common';
import { pruneShared } from './shared';
import { pruneGroups, type Project, type ProjectItem, type RunHob } from './projectDoc';
import type { CabinetParams, Design, Space } from './types';

const spaceIds = (s: Space, out: string[] = []): string[] => {
  out.push(s.id);
  if (s.kind === 'split') s.children.forEach((c) => spaceIds(c, out));
  return out;
};

const renamed = (s: Space, ids: ReadonlyMap<string, string>): Space => {
  const id = ids.get(s.id) ?? s.id;
  return s.kind === 'split'
    ? { ...s, id, children: s.children.map((c) => renamed(c, ids)) }
    : { ...s, id };
};

const cabinet = (d: Design) =>
  d.product as Design['product'] & { kind: 'cabinet'; params: CabinetParams };

/** New ids for the right piece's spaces that the left piece also uses (a duplicated piece keeps its space ids). */
export function rightSpaceIds(l: Design, r: Design): Map<string, string> {
  const taken = new Set(spaceIds(cabinet(l).params.interior));
  return new Map(
    spaceIds(cabinet(r).params.interior)
      .filter((id) => taken.has(id))
      .map((id) => [id, newId()]),
  );
}

export const rightInterior = (r: Design, ids: ReadonlyMap<string, string>): Space =>
  renamed(structuredClone(cabinet(r).params.interior), ids);

/** Where each sink and hob over the two pieces lies on the merged one, from its left edge (absent = centred). */
function cutoutX(c: RunHob, l: ProjectItem, r: ProjectItem): number {
  const lw = cabinet(l.design).params.width,
    rw = cabinet(r.design).params.width;
  const right = c.baseId === r.id;
  return (right ? lw : 0) + (c.x ?? Math.floor(((right ? rw : lw) - c.w) / 2));
}

/** Why a project record that names either piece cannot name the merged one. */
export function recordIssues(project: Project, l: ProjectItem, r: ProjectItem): string[] {
  const out: string[] = [];
  const groupOf = (id: string) => project.groups?.find((g) => g.itemIds.includes(id));
  const lg = groupOf(l.id),
    rg = groupOf(r.id);
  if (lg && rg && lg.id !== rg.id) out.push(tx('They are in different groups; ungroup one first.'));
  if (
    project.runHandles?.some(
      (h) =>
        h.from.includes(l.id) &&
        h.from.includes(r.id) &&
        !!h.own?.includes(l.id) !== !!h.own?.includes(r.id),
    )
  )
    out.push(tx('One keeps its own handles and the other follows the run handles.'));
  // The project file takes an offset of 0 to 3000 mm.
  if (
    [...(project.sinks ?? []), ...(project.hobs ?? [])].some((c) => {
      if (c.baseId !== l.id && c.baseId !== r.id) return false;
      const x = cutoutX(c, l, r);
      return x < 0 || x > 3000;
    })
  )
    out.push(tx('A sink or hob cut-out cannot keep its place on the merged piece.'));
  return out;
}

/** The project's records naming either piece, renamed to the merged one. */
export function carryRecords(
  project: Project,
  l: ProjectItem,
  r: ProjectItem,
  to: string,
): Project {
  const hit = (id: string) => id === l.id || id === r.id;
  const ids = (xs: readonly string[]) => [...new Set(xs.map((x) => (hit(x) ? to : x)))];
  const key = (k: string) => {
    const bar = k.indexOf('|');
    return bar < 0 ? k : `${k.slice(0, bar)}|${ids(k.slice(bar + 1).split(',')).join(',')}`;
  };
  const cut = (c: RunHob): RunHob =>
    hit(c.baseId) ? { ...c, x: cutoutX(c, l, r), baseId: to } : c;
  const next: Project = {
    ...project,
    ...(project.sinks ? { sinks: project.sinks.map(cut) } : {}),
    ...(project.hobs ? { hobs: project.hobs.map(cut) } : {}),
    ...(project.groups
      ? { groups: project.groups.map((g) => ({ ...g, itemIds: ids(g.itemIds) })) }
      : {}),
    ...(project.common
      ? { common: project.common.map((c) => ({ ...c, itemIds: ids(c.itemIds) })) }
      : {}),
    ...(project.sharedSides
      ? { sharedSides: project.sharedSides.map((s) => ({ ...s, itemIds: ids(s.itemIds) })) }
      : {}),
    ...(project.runHandles
      ? {
          runHandles: project.runHandles.map((h) => ({
            ...h,
            from: ids(h.from),
            ...(h.own ? { own: ids(h.own) } : {}),
          })),
        }
      : {}),
    // A repair filler between the two pieces has no gap left to fill.
    ...(project.runRequests
      ? {
          runRequests: project.runRequests
            .map((q) => ({ ...q, from: ids(q.from) }))
            .filter((q) => q.kind !== 'filler' || q.from.length === 2),
        }
      : {}),
    ...(project.runParts
      ? {
          runParts: project.runParts.map((p) => ({
            ...p,
            ...(p.from ? { from: ids(p.from) } : {}),
            ...(p.key ? { key: key(p.key) } : {}),
          })),
        }
      : {}),
    ...(project.runPartsRemoved ? { runPartsRemoved: project.runPartsRemoved.map(key) } : {}),
    ...(project.runProducts
      ? {
          runProducts: Object.fromEntries(
            Object.entries(project.runProducts).map(([k, v]) => [key(k), v]),
          ),
        }
      : {}),
    ...(project.worktopEdges
      ? { worktopEdges: project.worktopEdges.map((e) => ({ ...e, key: key(e.key) })) }
      : {}),
    ...(project.worktopJoints
      ? {
          worktopJoints: project.worktopJoints
            .map((j) => ({ ...j, a: key(j.a), b: key(j.b) }))
            .filter((j) => j.a !== j.b),
        }
      : {}),
  };
  return pruneShared(pruneCommon(pruneGroups(next)));
}
