/**
 * Value sets (ADR-167): a second, third… set of values for the project's variables (ADR-166). Set 1 is the variables
 * themselves. A complete set (every variable has a value that evaluates) has one duplicate of every bound piece,
 * linked to its original (ADR-111) so design edits reach it, bound values evaluated with the set's values, placed at
 * the set's origin. With a room, the set draws the room translated to its origin and its pieces are checked against
 * that room. A complete set can be saved as a separate project: the whole project at the set's values, the set's
 * values becoming set 1. Pure TypeScript, no UI.
 */
import { t } from '@furniture-builder/i18n';
import { newId } from './design';
import { placedBounds } from './projectPlace';
import { pruneModelBases, removeProjectItem } from './projectMove';
import {
  pruneGroups,
  requestKey,
  type Project,
  type ProjectItem,
  type RunHandle,
  type RunRequest,
  type RunSink,
  TRIM_KINDS,
  type RunPart,
  type TrimKind,
} from './projectDoc';
import { pruneRunExtras } from './projectRuns';
import { planRuns, requestCandidates } from './projectWorktops';
import { evaluateVariables, readTarget, writeTarget } from './variables';
import type { Design } from './types';
import type { VariableSet } from './setRoom';

export { roomAt, setRooms, type VariableSet } from './setRoom';

/** Gap between set 1 and the next set, and between sets. */
const SET_GAP = 500;

const setName = (n: number) => t('Set {n}', { n });

/** How many of the variables have a value in the set, and the total. */
export function setProgress(project: Project, set: VariableSet): { done: number; total: number } {
  const vars = project.variables ?? [];
  return {
    done: vars.filter((v) => (set.values[v.id] ?? '').trim() !== '').length,
    total: vars.length,
  };
}

/** A set is complete when every variable has a value that evaluates. */
export function setComplete(project: Project, set: VariableSet): boolean {
  const vars = project.variables ?? [];
  if (!vars.length) return false;
  const ev = evaluateVariables(vars, set.values);
  return vars.every((v) => ev.get(v.id)?.value !== undefined);
}

/** The x extent of the room, or of the pieces of set 1 (and the sets before `before`) when there is no room. */
function setSpan(project: Project): { x0: number; w: number } {
  if (project.room) {
    const xs = project.room.outline.map((p) => p[0]);
    const x0 = Math.min(...xs);
    return { x0, w: Math.max(...xs) - x0 };
  }
  const items = project.items.filter((i) => !i.set);
  if (!items.length) return { x0: 0, w: 0 };
  const bs = items.map(placedBounds);
  const x0 = Math.min(...bs.map((b) => b.x));
  return { x0, w: Math.max(...bs.map((b) => b.x + b.w)) - x0 };
}

/** Add an empty set beside the last one. */
export function addSet(project: Project): { project: Project; id: string } {
  const sets = project.variableSets ?? [];
  const n = sets.length + 2;
  const span = setSpan(project);
  const origin = { x: (span.w + SET_GAP) * (n - 1), z: 0 };
  const id = newId();
  const set: VariableSet = { id, name: setName(n), values: {}, origin };
  return { project: { ...project, variableSets: [...sets, set] }, id };
}

export function updateSet(
  project: Project,
  id: string,
  patch: Partial<Pick<VariableSet, 'name' | 'values' | 'origin'>>,
): Project {
  const sets = project.variableSets ?? [];
  if (!sets.some((s) => s.id === id)) return project;
  const before = sets.find((s) => s.id === id)!;
  const variableSets = sets.map((s) => (s.id === id ? { ...s, ...patch } : s));
  let next: Project = { ...project, variableSets };
  // Moving the origin moves the set's pieces along with it.
  if (patch.origin && (patch.origin.x !== before.origin.x || patch.origin.z !== before.origin.z)) {
    const dx = patch.origin.x - before.origin.x,
      dz = patch.origin.z - before.origin.z;
    next = {
      ...next,
      items: next.items.map((i) =>
        i.set?.id === id
          ? { ...i, position: { ...i.position, x: i.position.x + dx, z: i.position.z + dz } }
          : i,
      ),
    };
  }
  return next;
}

/** Remove a set and its pieces, each as any piece is removed: what names them goes with them (ADR-175). */
export function removeSet(project: Project, id: string): Project {
  const sets = (project.variableSets ?? []).filter((s) => s.id !== id);
  const next = project.items
    .filter((i) => i.set?.id === id)
    .reduce((p, i) => removeProjectItem(p, i.id), project);
  return { ...next, variableSets: sets.length ? sets : undefined };
}

/** A duplicate of `src` for `set`: new ids, the original's design, placed at the set's origin. */
function duplicateFor(src: ProjectItem, set: VariableSet): ProjectItem {
  const {
    locked: _l,
    sizeLocked: _s,
    linkId: _k,
    turnLocked: _t,
    sizeLocks: _a,
    // A duplicate shows its set's values, never a definition list's (ADR-307).
    list: _li,
    ...rest
  } = structuredClone(src);
  void _li;
  void _l;
  void _s;
  void _k;
  void _t;
  void _a;
  return {
    ...rest,
    id: newId(),
    design: { ...rest.design, id: newId() },
    ...(src.bindings ? { bindings: src.bindings } : {}),
    set: { id: set.id, of: src.id },
    position: {
      ...src.position,
      x: src.position.x + set.origin.x,
      z: src.position.z + set.origin.z,
    },
  };
}

/** `design` as the copy carries it: the same but for the copy's own id. */
const designFor = (src: Design, own: string): Design => ({ ...src, id: own });

/** Design content without its id, for "did the original change" (cached per design object). */
const contentCache = new WeakMap<Design, string>();
const content = (d: Design): string => {
  let c = contentCache.get(d);
  if (c === undefined) {
    const { id: _id, ...rest } = d;
    void _id;
    c = JSON.stringify(rest);
    contentCache.set(d, c);
  }
  return c;
};

/**
 * The set-1 pieces a set duplicates (ADR-167, G-327 closed): every bound piece, every piece placed on or above one
 * of them (ADR-031, through a chain) and every piece grouped with one of them (ADR-097).
 */
export function setMembers(project: Project): Set<string> {
  const base = project.items.filter((i) => !i.set);
  const out = new Set(base.filter((i) => i.bindings?.length).map((i) => i.id));
  if (!out.size) return out;
  for (;;) {
    const before = out.size;
    for (const i of base) {
      if (out.has(i.id)) continue;
      if (i.placement?.kind === 'above' && out.has(i.placement.baseId)) out.add(i.id);
    }
    for (const g of project.groups ?? [])
      if (g.itemIds.some((x) => out.has(x))) g.itemIds.forEach((x) => out.add(x));
    if (out.size === before) return out;
  }
}

/**
 * Keep every complete set's duplicates in step with set 1: one duplicate per member piece (`setMembers`), its
 * design, bindings and template reference the original's (one way, ADR-167: a duplicate is edited through its
 * original); a duplicate whose original is gone or left the members goes. Set 1's run requests, run handles and sinks
 * are copied onto the duplicates the same way (ADR-175, `syncRunExtras`). An incomplete set keeps what it has.
 * The same project when nothing changes; every commit applies it.
 */
export function syncSets(project: Project): Project {
  const sets = project.variableSets ?? [];
  if (!sets.length) return project;
  const items = [...project.items];
  let changed = false;
  const byId = new Map(items.map((i) => [i.id, i]));
  const members = setMembers(project);
  for (const set of sets) {
    const complete = setComplete(project, set);
    for (let n = items.length - 1; n >= 0; n--) {
      const d = items[n];
      if (d.set?.id !== set.id) continue;
      const src = byId.get(d.set.of);
      if (!src || !members.has(src.id)) {
        items.splice(n, 1);
        changed = true;
        continue;
      }
      // The original's design with the duplicate's own bound values: what the duplicate should hold.
      let want = { ...d, design: designFor(src.design, d.design.id) };
      for (const b of src.bindings ?? []) {
        const v = readTarget(d, b.target);
        if (v !== undefined) want = writeTarget(want, b.target, v);
      }
      const sameDesign = content(d.design) === content(want.design);
      const sameRef = JSON.stringify(d.ref ?? null) === JSON.stringify(src.ref ?? null);
      const sameBindings =
        d.bindings === src.bindings ||
        JSON.stringify(d.bindings ?? null) === JSON.stringify(src.bindings ?? null);
      const sameSeen = d.templateSeen === src.templateSeen;
      if (!sameDesign || !sameBindings || !sameRef || !sameSeen) {
        items[n] = {
          ...d,
          design: sameDesign ? d.design : want.design,
          ...(src.bindings ? { bindings: src.bindings } : {}),
          ...(src.ref ? { ref: structuredClone(src.ref) } : {}),
          ...(src.templateSeen !== undefined ? { templateSeen: src.templateSeen } : {}),
        };
        if (!src.bindings) delete items[n].bindings;
        if (!src.ref) delete items[n].ref;
        if (src.templateSeen === undefined) delete items[n].templateSeen;
        changed = true;
      }
    }
    if (!complete) continue;
    const have = new Set(items.filter((i) => i.set?.id === set.id).map((i) => i.set!.of));
    for (const src of project.items) {
      if (src.set || !members.has(src.id) || have.has(src.id)) continue;
      items.push(duplicateFor(src, set));
      changed = true;
    }
  }
  if (!changed) return syncRunExtras(project, project, members);
  // A duplicate placed on a piece follows that piece's duplicate in its set, or stands free at its position.
  const dupOf = new Map<string, string>();
  for (const i of items) if (i.set) dupOf.set(`${i.set.id}:${i.set.of}`, i.id);
  const setOf = new Map(items.map((i) => [i.id, i.set?.id]));
  const placed = items.map((i) => {
    if (!i.set || i.placement?.kind !== 'above') return i;
    // Already on its set's own copy of the base.
    if (setOf.get(i.placement.baseId) === i.set.id) return i;
    const base = dupOf.get(`${i.set.id}:${i.placement.baseId}`);
    if (base)
      return i.placement.baseId === base
        ? i
        : { ...i, placement: { ...i.placement, baseId: base } };
    const { placement: _p, ...free } = i;
    void _p;
    return free;
  });
  // A duplicate grouped with its original's group mates is grouped with their duplicates (ADR-097).
  const groups = project.groups?.length
    ? [
        ...project.groups,
        ...sets.flatMap((set) =>
          project
            .groups!.map((g) => ({
              id: `${g.id}:${set.id}`,
              name: g.name,
              itemIds: g.itemIds
                .map((x) => dupOf.get(`${set.id}:${x}`))
                .filter((x): x is string => !!x),
            }))
            .filter((g) => g.itemIds.length >= 2 && !project.groups!.some((o) => o.id === g.id)),
        ),
      ]
    : project.groups;
  // A duplicate connected like its original: the set-1 connection is copied to each set's duplicates (ADR-168).
  const connections = project.connections?.length
    ? [
        ...project.connections,
        ...sets.flatMap((set) =>
          project
            .connections!.map((c) => ({
              ...c,
              id: `${c.id}:${set.id}`,
              itemIds: c.itemIds.map((x) => dupOf.get(`${set.id}:${x}`)) as [string, string],
            }))
            .filter(
              (c) =>
                c.itemIds.every((x) => !!x) &&
                !project.connections!.some(
                  (o) =>
                    o.id === c.id ||
                    (o.kind === c.kind &&
                      o.wall === c.wall &&
                      c.itemIds.every((x) => o.itemIds.includes(x))),
                ),
            ),
        ),
      ]
    : project.connections;
  return syncRunExtras(
    project,
    pruneModelBases({
      ...project,
      items: placed,
      ...(groups ? { groups } : {}),
      ...(connections ? { connections } : {}),
    }),
    members,
  );
}

/**
 * Bring a list of set copies in step with the copies set 1 asks for (ADR-175). `wanted` holds, per set, the copies
 * its set-1 entries map to; `copyIn` names the set an entry is a copy of, undefined for an entry the user made. A copy
 * that matches a wanted one by `key` takes its content and keeps its id; one that matches none goes; a wanted copy
 * with no match is added (`fresh`) in the sets of `addTo` only. The same list when nothing changes.
 */
function syncCopies<T>(
  list: T[] | undefined,
  copyIn: (e: T) => string | undefined,
  wanted: Map<string, T[]>,
  addTo: Set<string>,
  key: (e: T) => string,
  adopt: (want: T, have: T) => T,
  fresh: (want: T) => T,
): T[] | undefined {
  const queue = new Map<string, T[]>();
  for (const [s, ws] of wanted)
    for (const w of ws) {
      const k = `${s}\n${key(w)}`;
      queue.set(k, [...(queue.get(k) ?? []), w]);
    }
  const matched = new Set<T>();
  const out: T[] = [];
  let changed = false;
  for (const e of list ?? []) {
    const s = copyIn(e);
    if (s === undefined) {
      out.push(e);
      continue;
    }
    const w = queue.get(`${s}\n${key(e)}`)?.shift();
    if (!w) {
      changed = true;
      continue;
    }
    matched.add(w);
    const next = adopt(w, e);
    if (JSON.stringify(next) === JSON.stringify(e)) out.push(e);
    else {
      out.push(next);
      changed = true;
    }
  }
  for (const [s, ws] of wanted) {
    if (!addTo.has(s)) continue;
    for (const w of ws)
      if (!matched.has(w)) {
        out.push(fresh(w));
        changed = true;
      }
  }
  if (!changed) return list;
  return out.length || list ? out : undefined;
}

/**
 * Run requests, run handles and sinks of set 1 copied onto each set's duplicates and kept in step (ADR-175, one way
 * like designs, ADR-167): a set-1 entry naming member pieces is copied with each member replaced by its duplicate in
 * the set (pieces that are not members are dropped; an entry left with none is not copied). An entry is a set's copy
 * when all its pieces are that set's duplicates; copies follow their set-1 entry or go when it does. An incomplete set
 * gets no new copies. Entries on other pieces are never touched. `before` is the project before the duplicates were
 * synced, so a copy on a duplicate that just went is still known as a copy. The same `next` when nothing changes.
 */
function syncRunExtras(before: Project, next: Project, members: Set<string>): Project {
  if (!next.runRequests?.length && !next.runHandles?.length && !next.sinks?.length) return next;
  const sets = next.variableSets ?? [];
  const dupSet = new Map<string, string>();
  for (const i of [...before.items, ...next.items]) if (i.set) dupSet.set(i.id, i.set.id);
  const dupOf = new Map<string, string>();
  for (const i of next.items) if (i.set) dupOf.set(`${i.set.id}:${i.set.of}`, i.id);
  const addTo = new Set(sets.filter((s) => setComplete(next, s)).map((s) => s.id));
  /** The set all of `ids` are duplicates in, if any. */
  const copyIn = (ids: string[]): string | undefined => {
    const s = ids.length ? dupSet.get(ids[0]) : undefined;
    return s !== undefined && ids.every((x) => dupSet.get(x) === s) ? s : undefined;
  };
  /** Set-1 `ids` in set `s`: the members' duplicates, in order. */
  const mapIds = (s: string, ids: string[]) =>
    ids
      .filter((x) => members.has(x))
      .map((x) => dupOf.get(`${s}:${x}`))
      .filter((x): x is string => !!x);
  const wantedBy = <T>(
    list: T[] | undefined,
    ids: (e: T) => string[],
    copy: (e: T, s: string) => T | null,
  ) => {
    const out = new Map<string, T[]>();
    const sources = (list ?? []).filter(
      (e) => copyIn(ids(e)) === undefined && ids(e).some((x) => members.has(x)),
    );
    for (const set of sets)
      out.set(
        set.id,
        sources.map((e) => copy(e, set.id)).filter((e): e is T => !!e),
      );
    return out;
  };

  const reqWanted = wantedBy<RunRequest>(
    next.runRequests,
    (r) => r.from,
    (r, s) => {
      const from = mapIds(s, r.from);
      return from.length ? { ...structuredClone(r), from } : null;
    },
  );
  // One request per key: two set-1 requests that map to the same pieces give one copy.
  for (const [s, rs] of reqWanted)
    reqWanted.set(
      s,
      rs.filter((r, n) => rs.findIndex((o) => requestKey(o) === requestKey(r)) === n),
    );
  const runRequests = syncCopies<RunRequest>(
    next.runRequests,
    (r) => copyIn(r.from),
    reqWanted,
    addTo,
    requestKey,
    (w) => w,
    (w) => w,
  );

  const runHandles = syncCopies<RunHandle>(
    next.runHandles,
    (h) => copyIn(h.from),
    wantedBy<RunHandle>(
      next.runHandles,
      (h) => h.from,
      (h, s) => {
        const from = mapIds(s, h.from);
        if (!from.length) return null;
        const c = structuredClone(h);
        return { ...c, from, ...(c.own ? { own: mapIds(s, c.own) } : {}) };
      },
    ),
    addTo,
    (h) => h.from.join(','),
    (w, have) => ({ ...w, id: have.id }),
    (w) => ({ ...w, id: newId() }),
  );

  const sinks = syncCopies<RunSink>(
    next.sinks,
    (sk) => copyIn([sk.baseId]),
    wantedBy<RunSink>(
      next.sinks,
      (sk) => [sk.baseId],
      (sk, s) => {
        const [baseId] = mapIds(s, [sk.baseId]);
        return baseId ? { ...sk, baseId } : null;
      },
    ),
    addTo,
    (sk) => sk.baseId,
    (w, have) => ({ ...w, id: have.id }),
    (w) => ({ ...w, id: newId() }),
  );

  if (runRequests === next.runRequests && runHandles === next.runHandles && sinks === next.sinks)
    return next;
  return {
    ...next,
    ...(runRequests ? { runRequests } : {}),
    ...(runHandles ? { runHandles } : {}),
    ...(sinks ? { sinks } : {}),
  };
}

/**
 * The project with run parts carried over from another size of its pieces (G-734): each is planned again, so it fits
 * the pieces, and keeps its own board (a trim's board is its request's, ADR-075). `before` is the project at the old
 * sizes: where the new ones split or join its runs, the parts of the new runs are kept for each kind their old run had
 * (N573), except one the old runs could already have and did not. One that can no longer be made is left out.
 */
function withRunParts(project: Project, stored: RunPart[], before: Project): Project {
  if (!stored.length) return project;
  const plan = (p: Project) => planRuns({ ...p, runParts: stored }, { sides: true }).parts;
  const planned = plan(project);
  const byKey = new Map(planned.map((r) => [r.key, r]));
  const isTrim = (r: RunPart) => TRIM_KINDS.includes(r.kind as TrimKind);
  const runParts = stored.flatMap((was) => {
    const r = byKey.get(was.key);
    return r ? [isTrim(r) ? r : { ...r, material: was.material }] : [];
  });
  const storedKeys = new Set(stored.map((r) => r.key));
  const fresh = planned.filter((r) => !isTrim(r) && !storedKeys.has(r.key));
  if (fresh.length) {
    const possible = new Set(plan(before).map((r) => r.key));
    const runs = requestCandidates(before).runs;
    const meets = (a: string[], b: string[] = []) => a.some((id) => b.includes(id));
    for (const r of fresh) {
      const from = r.from ?? [];
      const near = [from, ...runs.filter((run) => meets(run, from))].flat();
      const same = stored.filter((o) => o.kind === r.kind && meets(near, o.from));
      if (!same.length || (possible.has(r.key) && same.every((o) => byKey.has(o.key)))) continue;
      const was = same.find((o) => meets(from, o.from)) ?? same[0];
      runParts.push({ ...r, material: was.material });
    }
  }
  return { ...project, runParts };
}

/**
 * The whole project at a set's values as its own project (ADR-167): every piece not in a set plus the set's
 * duplicates at their originals' positions, the set's values as set 1, no sets, the room, settings, groups and run
 * requests pruned to the surviving pieces. New ids (ADR-011). Null for an unknown or incomplete set.
 */
export function projectFromSet(project: Project, setId: string, now = new Date()): Project | null {
  const set = project.variableSets?.find((s) => s.id === setId);
  if (!set || !setComplete(project, set)) return null;
  const idMap = new Map<string, string>();
  // Set-1 pieces that have duplicates in this set are replaced by them; the other pieces come as they are.
  const replaced = new Map(
    project.items.filter((i) => i.set?.id === setId).map((i) => [i.set!.of, i]),
  );
  const chosen: { from: ProjectItem; item: ProjectItem }[] = [];
  for (const i of project.items) {
    if (i.set) continue;
    const dup = replaced.get(i.id);
    chosen.push({ from: i, item: dup ?? i });
  }
  for (const c of chosen) idMap.set(c.from.id, newId());
  const mapId = (id: string) => idMap.get(id) ?? id;
  const dupToFrom = new Map(chosen.map((c) => [c.item.id, c.from.id]));
  /** `item` in the copy, in the place of its set-1 piece `from`. */
  const copyOf = ({ from, item }: { from: ProjectItem; item: ProjectItem }): ProjectItem => {
    const { set: _s, ...rest } = structuredClone(item);
    void _s;
    const placement =
      rest.placement?.kind === 'above'
        ? {
            ...rest.placement,
            baseId: mapId(dupToFrom.get(rest.placement.baseId) ?? rest.placement.baseId),
          }
        : rest.placement;
    return {
      ...rest,
      id: idMap.get(from.id)!,
      design: { ...rest.design, id: newId() },
      position: { ...from.position },
      ...(placement ? { placement } : {}),
    };
  };
  const items = chosen.map(copyOf);
  const ids = new Set(items.map((i) => i.id));
  const keep = (list: string[]) => list.map(mapId).filter((x) => ids.has(x));
  /** A run part key (`kind|id,id`) over the new ids; null when one of its pieces is not in the copy. */
  const mapKey = (key: string): string | null => {
    const bar = key.indexOf('|');
    if (bar < 0) return key;
    const from = key.slice(bar + 1).split(',');
    const to = keep(from);
    return to.length === from.length ? `${key.slice(0, bar)}|${to.join(',')}` : null;
  };
  const onBase = <T extends { id: string; baseId: string }>(list: T[]) =>
    list
      .map((s) => ({ ...s, id: newId(), baseId: mapId(s.baseId) }))
      .filter((s) => ids.has(s.baseId));
  const shared = <T extends { id: string; itemIds: string[] }>(list: T[]) =>
    list
      .map((c) => ({ ...c, id: newId(), itemIds: keep(c.itemIds) }))
      .filter((c) => c.itemIds.length >= 2);
  const variables = (project.variables ?? []).map((v) => ({
    ...v,
    expr: set.values[v.id] ?? v.expr,
  }));
  const stamp = now.toISOString();
  const { variableSets: _vs, runParts, runPartsRemoved, ...rest } = structuredClone(project);
  void _vs;
  /** Stored run parts over the new ids; those of a piece that is not in the copy are left out. */
  const moved = (runParts ?? []).flatMap((rp) => {
    const key = mapKey(rp.key ?? rp.id);
    if (!key) return [];
    const { changed: _c, ...part } = rp;
    void _c;
    return [{ ...part, id: key, key, ...(rp.from ? { from: keep(rp.from) } : {}) }];
  });
  const removed = (runPartsRemoved ?? []).flatMap((k) => mapKey(k) ?? []);
  const next: Project = {
    ...rest,
    id: newId(),
    name: t('{project} — {set}', { project: project.name, set: set.name }),
    createdAt: stamp,
    updatedAt: stamp,
    items,
    variables,
    ...(project.groups
      ? { groups: project.groups.map((g) => ({ ...g, id: newId(), itemIds: keep(g.itemIds) })) }
      : {}),
    ...(project.connections
      ? {
          connections: project.connections
            .map((c) => ({ ...c, id: newId(), itemIds: keep(c.itemIds) as [string, string] }))
            .filter((c) => c.itemIds.length === 2),
        }
      : {}),
    ...(project.runRequests
      ? {
          runRequests: project.runRequests
            .map((r) => ({ ...r, from: keep(r.from) }))
            .filter((r) => r.from.length >= (r.kind === 'filler' ? 2 : 1)),
        }
      : {}),
    ...(project.runHandles
      ? {
          runHandles: project.runHandles
            .map((h) => ({
              ...h,
              id: newId(),
              from: keep(h.from),
              ...(h.own ? { own: keep(h.own) } : {}),
            }))
            .filter((h) => h.from.length),
        }
      : {}),
    ...(project.sinks ? { sinks: onBase(project.sinks) } : {}),
    ...(project.hobs ? { hobs: onBase(project.hobs) } : {}),
    ...(project.common ? { common: shared(project.common) } : {}),
    ...(project.sharedSides ? { sharedSides: shared(project.sharedSides) } : {}),
    ...(project.worktopJoints
      ? {
          worktopJoints: project.worktopJoints.flatMap((j) => {
            const a = mapKey(j.a),
              b = mapKey(j.b);
            return a && b ? [{ ...j, id: newId(), a, b }] : [];
          }),
        }
      : {}),
    ...(project.worktopEdges
      ? {
          worktopEdges: project.worktopEdges.flatMap((e) => {
            const key = mapKey(e.key);
            return key ? [{ ...e, key }] : [];
          }),
        }
      : {}),
    ...(project.runProducts
      ? {
          runProducts: Object.fromEntries(
            Object.entries(rest.runProducts!).flatMap(([k, v]) => {
              const key = mapKey(k);
              return key ? [[key, v]] : [];
            }),
          ),
        }
      : {}),
    ...(project.models
      ? {
          models: rest.models!.map((m) =>
            m.placement?.kind === 'above'
              ? { ...m, placement: { ...m.placement, baseId: mapId(m.placement.baseId) } }
              : m,
          ),
        }
      : {}),
  };
  const pruned = pruneModelBases(pruneRunExtras(pruneGroups(next)));
  const copy = { ...pruned, ...(removed.length ? { runPartsRemoved: removed } : {}) };
  // The same copy at set 1's sizes: the runs the stored run parts were made for.
  const before = { ...copy, items: chosen.map(({ from }) => copyOf({ from, item: from })) };
  return withRunParts(copy, moved, before);
}
