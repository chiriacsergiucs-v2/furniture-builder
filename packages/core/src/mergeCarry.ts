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
import { SPLIT_TARGET } from './varLimits';
import type { CabinetParams, Design, Space } from './types';

/** Equal as documents: key order does not matter, an absent value equals an empty map or list. */
function same(a: unknown, b: unknown): boolean {
  const norm = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.length ? v.map(norm) : undefined;
    if (typeof v !== 'object' || v === null) return v;
    const out = Object.entries(v)
      .filter(([, x]) => x !== undefined)
      .sort(([x], [y]) => x.localeCompare(y))
      .map(([k, x]) => [k, norm(x)]);
    return out.length ? out : undefined;
  };
  return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
}

export const spaceIds = (s: Space, out: string[] = []): string[] => {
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

/**
 * Part choices (`node/role[/index]`) on the merged piece. The left side and the right side of the outer carcass stay
 * sides; the top, bottom, back and plinth are kept when both pieces chose the same; the two sides that met are replaced
 * by a divider, so a choice on one of them cannot be kept. Null = cannot be carried.
 */
function mergeParts<T>(
  l: Design,
  r: Design,
  ids: ReadonlyMap<string, string>,
  pick: (d: Design) => Record<string, T> | undefined,
  productId: string,
): Record<string, T> | null {
  const out: Record<string, T> = {};
  const outer = [new Map<string, T>(), new Map<string, T>()];
  for (const [at, d] of [l, r].entries()) {
    const own = `${d.product.id}/`;
    for (const [key, v] of Object.entries(pick(d) ?? {})) {
      if (!key.startsWith(own)) {
        const slash = key.indexOf('/');
        const node = key.slice(0, slash);
        out[`${(at ? ids.get(node) : undefined) ?? node}${key.slice(slash)}`] = v;
        continue;
      }
      const rest = key.slice(own.length);
      if (rest === (at ? 'side/0' : 'side/1')) return null;
      if (rest === (at ? 'side/1' : 'side/0')) out[`${productId}/${rest}`] = v;
      else outer[at].set(rest, v);
    }
  }
  if (!same(Object.fromEntries(outer[0]), Object.fromEntries(outer[1]))) return null;
  for (const [rest, v] of outer[0]) out[`${productId}/${rest}`] = v;
  return out;
}

export interface Bound {
  target: string;
  expr: string;
}

/**
 * Bindings of the two pieces as one list: a division follows its space; a height, depth or hanging height must be
 * bound the same way on both; a width or a position cannot be carried (the merged piece is wider, and stands where the
 * two stood). Null = cannot be carried.
 */
function mergeBindings<B extends Bound>(
  l: readonly B[] = [],
  r: readonly B[] = [],
  ids: ReadonlyMap<string, string>,
): B[] | null {
  const isSplit = (b: B) => SPLIT_TARGET.test(b.target);
  const rest = (list: readonly B[]) =>
    Object.fromEntries(list.filter((b) => !isSplit(b)).map((b) => [b.target, b.expr]));
  if (!same(rest(l), rest(r))) return null;
  if (Object.keys(rest(l)).some((k) => !['height', 'depth', 'mountHeight'].includes(k)))
    return null;
  const moved = r.filter(isSplit).map((b) => {
    const [, node, index] = SPLIT_TARGET.exec(b.target)!;
    return { ...b, target: `split:${ids.get(node) ?? node}:${index}` };
  });
  return [...l, ...moved];
}

type Carried<T> = { issues: string[]; fields: Partial<T> };

/** The two designs' own choices for the merged design, and why some cannot be kept. */
export function carryDesign(
  l: Design,
  r: Design,
  ids: ReadonlyMap<string, string>,
  productId: string,
): Carried<Design> {
  const issues: string[] = [];
  const fields: Partial<Design> = {};
  if (!same(l.roleMaterials, r.roleMaterials) || !same(l.roleBands, r.roleBands))
    issues.push(tx('Their boards or edge bands per part type differ.'));
  else {
    if (l.roleMaterials) fields.roleMaterials = structuredClone(l.roleMaterials);
    if (l.roleBands) fields.roleBands = structuredClone(l.roleBands);
  }
  const boards = mergeParts(l, r, ids, (d) => d.partMaterials, productId);
  const bands = mergeParts(l, r, ids, (d) => d.partBands, productId);
  if (!boards || !bands)
    issues.push(
      tx(
        'A board or edge band chosen for one part of the outer box cannot be kept; reset it first.',
      ),
    );
  else {
    if (Object.keys(boards).length) fields.partMaterials = boards;
    if (Object.keys(bands).length) fields.partBands = structuredClone(bands);
  }
  if (!same(l.assembly, r.assembly))
    issues.push(tx('Their assembly steps differ; make them the same first.'));
  else if (l.assembly) fields.assembly = structuredClone(l.assembly);
  const owned = { ...l.ownedParts };
  for (const [k, n] of Object.entries(r.ownedParts ?? {})) owned[k] = (owned[k] ?? 0) + n;
  if (Object.keys(owned).length) fields.ownedParts = owned;
  const lh = l.hardwareProducts ?? {},
    rh = r.hardwareProducts ?? {};
  if (Object.keys(rh).some((k) => lh[k] && !same(lh[k], rh[k])))
    issues.push(tx('Different products are chosen for the same hardware.'));
  else if (l.hardwareProducts || r.hardwareProducts)
    fields.hardwareProducts = structuredClone({ ...lh, ...rh });
  if (l.sellerItems || r.sellerItems)
    fields.sellerItems = structuredClone([...(l.sellerItems ?? []), ...(r.sellerItems ?? [])]);
  const variables = [...(l.variables ?? [])];
  let clash = false;
  for (const v of r.variables ?? []) {
    const was = variables.find((x) => x.name.trim().toLowerCase() === v.name.trim().toLowerCase());
    if (was) clash ||= was.expr !== v.expr;
    else variables.push(variables.some((x) => x.id === v.id) ? { ...v, id: newId() } : v);
  }
  const bindings = mergeBindings(l.bindings, r.bindings, ids);
  if (clash || !bindings)
    issues.push(tx('Their variables or bound sizes differ; remove the bindings first.'));
  else {
    if (variables.length) fields.variables = structuredClone(variables);
    if (bindings.length) fields.bindings = structuredClone(bindings);
  }
  return { issues, fields };
}

/** The two project items' own settings for the merged item, and why some cannot be kept. */
export function carryItem(
  l: ProjectItem,
  r: ProjectItem,
  ids: ReadonlyMap<string, string>,
): Carried<ProjectItem> {
  const issues: string[] = [];
  const fields: Partial<ProjectItem> = {};
  const bindings = mergeBindings(l.bindings, r.bindings, ids);
  if (!bindings || !same(l.list, r.list))
    issues.push(tx('Their variables or bound sizes differ; remove the bindings first.'));
  else {
    if (bindings.length) fields.bindings = structuredClone(bindings);
    if (l.list) fields.list = structuredClone(l.list);
  }
  if (!same(l.zones, r.zones)) issues.push(tx('Their clearance settings differ.'));
  else if (l.zones) fields.zones = structuredClone(l.zones);
  const cuts = [...new Set([...(l.backCuts ?? []), ...(r.backCuts ?? [])])];
  if (cuts.length) fields.backCuts = cuts;
  return { issues, fields };
}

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
