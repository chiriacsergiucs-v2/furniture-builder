/**
 * Insert a project template into an open project (ADR-123, research "paste ensemble"). The template's pieces join
 * the project as fresh copies with new ids (ADR-011): relative positions and placements are kept, linked copies get
 * new link ids so they never join the project's own links (ADR-111), and the template's run-part recipe applies when
 * the project has none of its own (ADR-060). The project keeps its own settings and saw
 * kerf (ADR-323). Zones, definition lists, seller items, groups, worktop edges and run-part products join too
 * (ADR-324). Overlaps are left to the project checks (ADR-008).
 */
import { newId } from './design';
import { boardsChanged, constructionChanged } from './pieceLocks';
import { placedBounds } from './projectPlace';
import {
  type DefinitionList,
  type Project,
  type ProjectItem,
  type RunPart,
} from './projectDoc';
import { withSettings } from './projectSettings';
import {
  keptItemFields,
  keyPieces,
  namedRunKeys,
  remapJoined,
  remapKept,
  remapRunExtras,
  remapRunKey,
  remapRunRequests,
  templateConnections,
  templateModels,
  type ProjectTemplate,
} from './projectTemplate';
import { planRuns, runPartKey } from './projectWorktops';
import { addSellerItem } from './sellers/choices';
import type { Mm } from './types';
import { applyBindings } from './variables';
import { MAX_VARIABLE_NAME } from './varLimits';

interface InsertResult {
  project: Project;
  /** The inserted pieces, in template order. */
  ids: string[];
  /** Template variables whose name the project already had: the project's are kept and the bindings follow them. */
  kept: string[];
  /** Wall connections dropped because the project's room lacks their wall (ADR-207), for the notice. */
  droppedWalls: number;
}

/** How many of the template's wall connections the project's room has no wall for (ADR-207). */
export function droppedWallConnections(project: Project, t: ProjectTemplate): number {
  const ids = new Map(t.items.map((i) => [i.ref, i.ref]));
  return templateConnections(t.connections, ids, project.room).droppedWalls;
}

/** Where a template's block goes when no point is given: right of the project's pieces, against the back. */
function insertPoint(project: Project): { x: Mm; z: Mm } {
  const right = project.items.length
    ? Math.max(...project.items.map((i) => placedBounds(i).x + placedBounds(i).w))
    : 0;
  return { x: right, z: 0 };
}

/** The template's variables whose name the project already has (compared without case): the project's are kept. */
export function keptVariables(project: Project, t: ProjectTemplate): string[] {
  const have = new Set((project.variables ?? []).map((v) => v.name.toLowerCase()));
  return (t.variables ?? []).filter((v) => have.has(v.name.toLowerCase())).map((v) => v.name);
}

/**
 * The run parts `keys` name (joints, worktop edges, products), planned at the sizes the bindings give the pieces. One
 * that is no longer made as it was in the template (its run now continues over a piece of the project) is left out;
 * for a worktop joint the corner check then asks for one.
 */
function namedRunParts(project: Project, keys: ReadonlySet<string>): RunPart[] {
  if (!keys.size) return [];
  return planRuns(applyBindings(project), { sidesOf: keyPieces([...keys]) }).parts.filter((rp) =>
    keys.has(runPartKey(rp)),
  );
}

/**
 * The template's definition lists beside the project's (ADR-324), with new ids. One whose name the project has is
 * that list when its values and settings are the same, else it joins under a numbered name, so no value is lost.
 */
function joinLists(
  have: readonly DefinitionList[],
  add: readonly DefinitionList[],
): { lists: DefinitionList[]; ids: Map<string, string> } {
  const lists = [...have];
  const ids = new Map<string, string>();
  const content = (l: DefinitionList) => JSON.stringify([l.values, l.settings ?? null]);
  const named = (name: string) =>
    lists.find((l) => l.name.trim().toLowerCase() === name.trim().toLowerCase());
  for (const l of add) {
    const same = named(l.name);
    if (same && content(same) === content(l)) {
      ids.set(l.id, same.id);
      continue;
    }
    let name = l.name;
    for (let n = 2; named(name); n++) {
      const end = ` (${n})`;
      name = l.name.slice(0, MAX_VARIABLE_NAME - end.length) + end;
    }
    const id = newId();
    ids.set(l.id, id);
    lists.push({ ...structuredClone(l), id, name });
  }
  return { lists, ids };
}

/** The project with `t`'s pieces added, the block's left-back corner at `at` (default `insertPoint`). */
export function insertTemplate(
  project: Project,
  t: ProjectTemplate,
  at: { x: Mm; z: Mm } = insertPoint(project),
): InsertResult {
  if (!t.items.length) return { project, ids: [], kept: [], droppedWalls: 0 };
  // Templates saved with their room keep room positions: the block is moved by its own left-back corner.
  const ox = Math.min(...t.items.map((i) => i.offset.x));
  const oz = Math.min(...t.items.map((i) => i.offset.z));
  const ax = Math.round(at.x) || 0,
    az = Math.round(at.z) || 0;
  const ids = new Map(t.items.map((i) => [i.ref, newId()]));
  const links = new Map<string, string>();
  const linkOf = (l: string) => {
    if (!links.has(l)) links.set(l, newId());
    return links.get(l)!;
  };
  // Its definition lists and the pieces' links to them (ADR-307, ADR-324).
  const defs = joinLists(project.definitionLists ?? [], t.definitionLists ?? []);
  // Back cut-outs name room features: one the project's room lacks is left out (ADR-324).
  const features = new Set((project.room?.features ?? []).map((f) => f.id));
  const items: ProjectItem[] = t.items.map((i) => {
    const pl =
      i.placement?.kind === 'above'
        ? { ...i.placement, baseId: ids.get(i.placement.baseId) ?? i.placement.baseId }
        : i.placement;
    // An inserted piece follows the project's settings, as a piece added from the catalog does (ADR-124, ADR-170),
    // unless its boards or construction are locked against what they would change (ADR-211).
    const own = { ...structuredClone(i.design), id: newId() };
    const set = withSettings(own, project.settings);
    const locked =
      (i.boardsLocked && boardsChanged(own, set)) ||
      (i.constructionLocked && constructionChanged(own, set));
    const cuts = i.backCuts?.filter((f) => features.has(f));
    return {
      id: ids.get(i.ref)!,
      ...keptItemFields({ ...i, backCuts: cuts }, true),
      design: locked ? own : set,
      quantity: i.quantity,
      position: { x: i.offset.x - ox + ax, y: i.offset.y, z: i.offset.z - oz + az },
      rotationY: i.rotationY,
      ...(pl ? { placement: structuredClone(pl) } : {}),
      ...(i.linkId ? { linkId: linkOf(i.linkId) } : {}),
      ...(i.angle ? { angle: i.angle } : {}),
      ...(i.bindings?.length ? { bindings: structuredClone(i.bindings) } : {}),
      // Its clearance zones (ADR-073, ADR-324).
      ...(i.zones ? { zones: structuredClone(i.zones) } : {}),
      ...(i.list && defs.ids.has(i.list.id)
        ? { list: { ...structuredClone(i.list), id: defs.ids.get(i.list.id)! } }
        : {}),
    };
  });
  // The template's variables join the project; one whose name the project already has keeps the project's (ADR-170).
  const kept = keptVariables(project, t);
  const added = (t.variables ?? []).filter((v) => !kept.includes(v.name));
  const variables = added.length
    ? [...(project.variables ?? []), ...added.map((v) => ({ ...v, id: newId() }))]
    : project.variables;
  // A wall connection to a wall the project's room lacks is dropped (ADR-207); the notice says how many.
  const { connections, droppedWalls } = templateConnections(t.connections, ids, project.room);
  // Run handles and sinks join with the new piece ids and new ids of their own (ADR-204).
  const extras = remapRunExtras(t.runHandles, t.sinks, ids);
  // Its run requests too, over the new piece ids (ADR-209).
  const runRequests = remapRunRequests(t.runRequests, ids);
  // Its hobs, common tops and bottoms, shared sides and worktop joints too (ADR-323).
  const joined = remapJoined(t, ids);
  // Its worktop edges, groups and run-part products (ADR-324).
  const extra = remapKept(t, ids);
  // The template's 3D models join too (ADR-208), with new ids; one on a piece follows that piece.
  const models = templateModels(t.models, ids, ax - ox, az - oz);
  const recipe = t.runRecipe;
  const removed = (recipe?.removed ?? [])
    .map((k) => remapRunKey(k, ids))
    .filter((k): k is string => k !== null);
  // Its own seller items (ADR-210): one the project already lists adds its quantity (ADR-324).
  const sellerItems = (t.sellerItems ?? []).reduce(addSellerItem, project.sellerItems ?? []);
  const next: Project = {
    ...project,
    items: [...project.items, ...items],
    ...(recipe && !project.runSettings ? { runSettings: { ...recipe.settings } } : {}),
    ...(removed.length
      ? { runPartsRemoved: [...(project.runPartsRemoved ?? []), ...removed] }
      : {}),
    ...(variables ? { variables } : {}),
    ...(connections.length
      ? { connections: [...(project.connections ?? []), ...connections] }
      : {}),
    ...(extras.runHandles.length
      ? { runHandles: [...(project.runHandles ?? []), ...extras.runHandles] }
      : {}),
    ...(extras.sinks.length ? { sinks: [...(project.sinks ?? []), ...extras.sinks] } : {}),
    ...(runRequests.length
      ? { runRequests: [...(project.runRequests ?? []), ...runRequests] }
      : {}),
    ...(models.length ? { models: [...(project.models ?? []), ...models] } : {}),
    ...(joined.hobs.length ? { hobs: [...(project.hobs ?? []), ...joined.hobs] } : {}),
    ...(joined.common.length ? { common: [...(project.common ?? []), ...joined.common] } : {}),
    ...(joined.sharedSides.length
      ? { sharedSides: [...(project.sharedSides ?? []), ...joined.sharedSides] }
      : {}),
    ...(joined.worktopJoints.length
      ? { worktopJoints: [...(project.worktopJoints ?? []), ...joined.worktopJoints] }
      : {}),
    ...(defs.lists.length ? { definitionLists: defs.lists } : {}),
    ...(extra.groups.length ? { groups: [...(project.groups ?? []), ...extra.groups] } : {}),
    ...(t.sellerItems?.length ? { sellerItems } : {}),
  };
  // A joint or an edge lives only while its worktops do, and a refresh plans no run along a side wall that has no parts
  // yet: the run parts the joints, edges and products name join with the pieces (ADR-323, ADR-324).
  const parts = namedRunParts(
    next,
    new Set(namedRunKeys({ worktopJoints: joined.worktopJoints, ...extra })),
  );
  if (parts.length) next.runParts = [...(next.runParts ?? []), ...parts];
  const made = new Set(parts.map(runPartKey));
  const edges = extra.worktopEdges.filter((e) => made.has(e.key));
  if (edges.length) next.worktopEdges = [...(project.worktopEdges ?? []), ...edges];
  const products = Object.entries(extra.runProducts).filter(([k]) => made.has(k));
  if (products.length)
    next.runProducts = { ...project.runProducts, ...Object.fromEntries(products) };
  return { project: next, ids: items.map((i) => i.id), kept, droppedWalls };
}
