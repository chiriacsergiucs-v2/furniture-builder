/**
 * What a split of a cabinet keeps of the piece's own choices and of the project records that name it (the inverse of
 * `mergeCarry.ts`): what belongs to one of the two new pieces, or to both alike, is carried over; what cannot be told
 * apart is a reason to refuse the split, never dropped.
 */
import { t as tx } from '@furniture-builder/i18n';
import { sizeOn, startOn } from './geometry';
import { spaceIds, type Bound } from './mergeCarry';
import { placeItem, widthAxis } from './projectPlace';
import { runHandleFor } from './projectRuns';
import type { Project, ProjectItem, RunHob } from './projectDoc';
import { SPLIT_TARGET } from './varLimits';
import type { Design, Space } from './types';

/** Two values, for the first (left or top) and the second (right or bottom) new piece. */
type Pair<T> = [T, T];

export interface SplitCut {
  /** The divider goes between part `index` and part `index + 1` of the space `rootId`. */
  rootId: string;
  index: number;
  vertical: boolean;
  /** The new pieces' product ids and interiors. */
  productIds: Pair<string>;
  interiors: Pair<Space>;
}

/** Part choices (`node/role[/index]`) for each new piece. Null = one of them cannot be carried. */
function splitParts<T>(
  map: Record<string, T> | undefined,
  productId: string,
  cut: SplitCut,
): Pair<Record<string, T>> | null {
  const out: Pair<Record<string, T>> = [{}, {}];
  const inside = cut.interiors.map((s) => new Set(spaceIds(s)));
  for (const [key, v] of Object.entries(map ?? {})) {
    const slash = key.indexOf('/');
    const node = key.slice(0, slash),
      rest = key.slice(slash + 1),
      role = rest.split('/')[0];
    if (node === productId) {
      // An outer side stays with its piece, as do a top and a bottom; a board that is cut in two is chosen for both.
      const first = cut.vertical ? rest === 'side/0' : role === 'top' || role === 'rail';
      const second = cut.vertical ? rest === 'side/1' : role === 'bottom' || role === 'plinth';
      if (!second) out[0][`${cut.productIds[0]}/${rest}`] = v;
      if (!first) out[1][`${cut.productIds[1]}/${rest}`] = v;
    } else if (node === cut.rootId) {
      const i = role === 'divider' ? Number(rest.slice(role.length + 1)) : cut.index;
      if (i === cut.index) return null;
      if (i < cut.index) out[0][`${cut.interiors[0].id}/divider/${i}`] = v;
      else out[1][`${cut.interiors[1].id}/divider/${i - cut.index - 1}`] = v;
    } else {
      const at = inside.findIndex((ids) => ids.has(node));
      if (at < 0) return null;
      out[at][key] = v;
    }
  }
  return out;
}

/**
 * Bindings for each new piece: a division follows its space; a size both pieces keep stays bound on both. The size that
 * is cut, a position and a part next to the cut (it gives up the extra board) cannot be carried. Null = one of them.
 */
function splitBindings<B extends Bound>(
  list: readonly B[] | undefined,
  cut: SplitCut,
): Pair<B[]> | null {
  const out: Pair<B[]> = [[], []];
  const inside = cut.interiors.map((s) => new Set(spaceIds(s)));
  const whole = cut.vertical ? ['height', 'depth', 'mountHeight'] : ['width', 'depth'];
  for (const b of list ?? []) {
    const m = SPLIT_TARGET.exec(b.target);
    if (!m) {
      if (!whole.includes(b.target)) return null;
      out[0].push({ ...b });
      out[1].push({ ...b });
    } else if (m[1] === cut.rootId) {
      const i = Number(m[2]);
      if (i === cut.index || i === cut.index + 1) return null;
      if (i < cut.index) out[0].push({ ...b, target: `split:${cut.interiors[0].id}:${i}` });
      else out[1].push({ ...b, target: `split:${cut.interiors[1].id}:${i - cut.index - 1}` });
    } else {
      const at = inside.findIndex((ids) => ids.has(m[1]));
      if (at < 0) return null;
      out[at].push({ ...b });
    }
  }
  return out;
}

const boundIssue = () =>
  tx('A bound size or position cannot be kept on the two pieces; remove its binding first.');

/** The design's own choices for each new design, and why some cannot be kept. */
export function splitDesign(
  d: Design,
  cut: SplitCut,
): { issues: string[]; fields: Pair<Partial<Design>> } {
  const issues: string[] = [];
  const boards = splitParts(d.partMaterials, d.product.id, cut);
  const bands = splitParts(d.partBands, d.product.id, cut);
  if (!boards || !bands)
    issues.push(
      tx(
        'A board or edge band chosen for the divider at the cut, or for a part it no longer has, cannot be kept; reset it first.',
      ),
    );
  const bindings = splitBindings(d.bindings, cut);
  if (!bindings) issues.push(boundIssue());
  const fields = (at: 0 | 1): Partial<Design> =>
    structuredClone({
      ...(d.roleMaterials ? { roleMaterials: d.roleMaterials } : {}),
      ...(d.roleBands ? { roleBands: d.roleBands } : {}),
      ...(boards && Object.keys(boards[at]).length ? { partMaterials: boards[at] } : {}),
      ...(bands && Object.keys(bands[at]).length ? { partBands: bands[at] } : {}),
      ...(d.hardwareProducts ? { hardwareProducts: d.hardwareProducts } : {}),
      ...(d.variables ? { variables: d.variables } : {}),
      ...(bindings?.[at].length ? { bindings: bindings[at] } : {}),
      ...(d.assembly ? { assembly: d.assembly } : {}),
      // Only the note of what is still to choose: the origin and the maker's names are of the whole piece.
      ...(d.catalog?.hardwareToChoose
        ? { catalog: { hardwareToChoose: d.catalog.hardwareToChoose } }
        : {}),
    });
  return { issues, fields: [fields(0), fields(1)] };
}

/** The project item's own settings for each new item, and why some cannot be kept. */
export function splitItemFields(
  item: ProjectItem,
  cut: SplitCut,
): { issues: string[]; fields: Pair<Partial<ProjectItem>> } {
  const bindings = splitBindings(item.bindings, cut);
  const fields = (at: 0 | 1): Partial<ProjectItem> => {
    const { service, ...rest } = item.zones ?? {};
    // A service zone at one side is beside the piece that has that side.
    const beside = !cut.vertical || !service || service.side !== (at === 0 ? 'right' : 'left');
    const zones = { ...rest, ...(service && beside ? { service } : {}) };
    return structuredClone({
      ...(bindings?.[at].length ? { bindings: bindings[at] } : {}),
      ...(item.list ? { list: item.list } : {}),
      ...(Object.keys(zones).length ? { zones } : {}),
      ...(item.backCuts ? { backCuts: item.backCuts } : {}),
    });
  };
  return { issues: bindings ? [] : [boundIssue()], fields: [fields(0), fields(1)] };
}

/** A run part key is `kind|piece ids`. */
const kindOf = (key: string) => key.slice(0, Math.max(0, key.indexOf('|')));
const keyIds = (key: string) => key.slice(key.indexOf('|') + 1).split(',');

/** The keys of run parts that project records hold a choice for. */
const chosenKeys = (p: Project): string[] => [
  ...Object.keys(p.runProducts ?? {}),
  ...(p.worktopEdges ?? []).map((e) => e.key),
  ...(p.worktopJoints ?? []).flatMap((j) => [j.a, j.b]),
];

/**
 * The project's records naming the piece, renamed to the new ones, or why one cannot be. `project` still holds the
 * piece `item`; `first` and `second` are the new ones.
 */
export function splitRecords(
  project: Project,
  item: ProjectItem,
  first: ProjectItem,
  second: ProjectItem,
  vertical: boolean,
): { issues: string[]; fields: Partial<Project> } {
  const refused = (issue: string) => ({ issues: [issue], fields: {} });
  const names = (xs?: readonly string[]) => !!xs?.includes(item.id);
  const groups = project.groups?.map((g) => ({
    ...g,
    itemIds: g.itemIds.flatMap((x) => (x === item.id ? [first.id, second.id] : [x])),
  }));
  if (project.sharedSides?.some((s) => names(s.itemIds)))
    return refused(tx('It shares a side with another piece; undo the shared sides first.'));
  if (!vertical) {
    // Whether these belong to the upper or the lower piece is the user's to say.
    if (
      [...(project.sinks ?? []), ...(project.hobs ?? [])].some((c) => c.baseId === item.id) ||
      project.common?.some((c) => names(c.itemIds)) ||
      project.runHandles?.some((h) => names(h.from) || names(h.own)) ||
      runHandleFor(project, item.id) ||
      project.runRequests?.some((q) => names(q.from)) ||
      project.runParts?.some((p) => names(p.from)) ||
      chosenKeys(project).some((k) => names(keyIds(k)))
    )
      return refused(
        tx(
          'A run part, run handle, sink, hob or common panel belongs to it; remove it first to split at a fixed shelf.',
        ),
      );
    // The lower piece stands in the run now: a run part the user removed there stays removed.
    const lower = (k: string) =>
      `${kindOf(k)}|${keyIds(k)
        .map((x) => (x === item.id ? second.id : x))
        .join(',')}`;
    return {
      issues: [],
      fields: {
        ...(groups ? { groups } : {}),
        ...(project.runPartsRemoved
          ? {
              runPartsRemoved: project.runPartsRemoved.map((k) => (k.includes('|') ? lower(k) : k)),
            }
          : {}),
      },
    };
  }

  // In the room, runs and cut-outs count from the smaller coordinate along the width.
  const { axis, forward } = widthAxis(item.rotationY);
  const [low, high] = forward ? [first, second] : [second, first];
  const whole = placeItem(item).bounds;
  const lowWidth = sizeOn(placeItem(low).bounds, axis);
  const ids = (xs: readonly string[], kind = '') =>
    xs.flatMap((x) => {
      if (x !== item.id) return [x];
      if (kind === 'cover-left') return [low.id];
      if (kind === 'cover-right') return [high.id];
      if (kind !== 'filler') return [low.id, high.id];
      // A filler stays beside the new piece next to the other one.
      const other = project.items.find((i) => i.id === xs.find((y) => y !== item.id));
      const after = !!other && startOn(placeItem(other).bounds, axis) > startOn(whole, axis);
      return [after ? high.id : low.id];
    });
  const key = (k: string) =>
    k.includes('|') ? `${kindOf(k)}|${ids(keyIds(k), kindOf(k)).join(',')}` : k;
  let over = false;
  const cutout = (c: RunHob): RunHob => {
    if (c.baseId !== item.id) return c;
    const x = c.x ?? Math.floor((sizeOn(whole, axis) - c.w) / 2);
    const onLow = x + c.w <= lowWidth;
    const at = onLow ? x : x - lowWidth;
    // The project file takes an offset of 0 to 3000 mm.
    if (at < 0 || at > 3000) over = true;
    return { ...c, x: at, baseId: onLow ? low.id : high.id };
  };
  const fields: Partial<Project> = {
    ...(groups ? { groups } : {}),
    ...(project.sinks ? { sinks: project.sinks.map(cutout) } : {}),
    ...(project.hobs ? { hobs: project.hobs.map(cutout) } : {}),
    ...(project.common
      ? { common: project.common.map((c) => ({ ...c, itemIds: ids(c.itemIds) })) }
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
    ...(project.runRequests
      ? { runRequests: project.runRequests.map((q) => ({ ...q, from: ids(q.from, q.kind) })) }
      : {}),
    ...(project.runParts
      ? {
          runParts: project.runParts.map((p) => ({
            ...p,
            ...(p.from ? { from: ids(p.from, p.key ? kindOf(p.key) : p.kind) } : {}),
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
      ? { worktopJoints: project.worktopJoints.map((j) => ({ ...j, a: key(j.a), b: key(j.b) })) }
      : {}),
  };
  return over
    ? refused(tx('A sink or hob cut-out cannot keep its place on one of the two pieces.'))
    : { issues: [], fields };
}
