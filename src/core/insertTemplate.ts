/**
 * Insert a project template into an open project (ADR-123, research "paste ensemble"). The template's pieces join
 * the project as fresh copies with new ids (ADR-011): relative positions and placements are kept, linked copies get
 * new link ids so they never join the project's own links (ADR-111), and the template's run-part recipe applies when
 * the project has none of its own (ADR-060). The project keeps its own settings and saw
 * kerf (ADR-323). Overlaps are left to the project checks (ADR-008).
 */
import { newId } from './design';
import { placedBounds } from './projectPlace';
import { type Project, type ProjectItem, type RunPart, type WorktopJoint } from './projectDoc';
import { withSettings } from './projectSettings';
import {
  jointPieces,
  remapJoined,
  remapRunExtras,
  remapRunKey,
  remapRunRequests,
  templateConnections,
  templateModels,
  type ProjectTemplate,
} from './projectTemplate';
import { planRuns, runPartKey } from './projectWorktops';
import type { Mm } from './types';
import { applyBindings } from './variables';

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
 * The worktops `joints` name, planned at the sizes the bindings give the pieces. One that is no longer made as it was in
 * the template (its run now continues over a piece of the project) is left out; the corner check then asks for a joint.
 */
function jointWorktops(project: Project, joints: readonly WorktopJoint[]): RunPart[] {
  if (!joints.length) return [];
  const keys = new Set(joints.flatMap((j) => [j.a, j.b]));
  return planRuns(applyBindings(project), { sidesOf: jointPieces(joints) }).parts.filter((rp) =>
    keys.has(runPartKey(rp)),
  );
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
  const items: ProjectItem[] = t.items.map((i) => {
    const pl =
      i.placement?.kind === 'above'
        ? { ...i.placement, baseId: ids.get(i.placement.baseId) ?? i.placement.baseId }
        : i.placement;
    return {
      id: ids.get(i.ref)!,
      // An inserted piece follows the project's settings, as a piece added from the catalog does (ADR-124, ADR-170).
      design: withSettings({ ...structuredClone(i.design), id: newId() }, project.settings),
      quantity: i.quantity,
      position: { x: i.offset.x - ox + ax, y: i.offset.y, z: i.offset.z - oz + az },
      rotationY: i.rotationY,
      ...(pl ? { placement: structuredClone(pl) } : {}),
      ...(i.linkId ? { linkId: linkOf(i.linkId) } : {}),
      ...(i.angle ? { angle: i.angle } : {}),
      ...(i.bindings?.length ? { bindings: structuredClone(i.bindings) } : {}),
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
  // The template's 3D models join too (ADR-208), with new ids; one on a piece follows that piece.
  const models = templateModels(t.models, ids, ax - ox, az - oz);
  const recipe = t.runRecipe;
  const removed = (recipe?.removed ?? [])
    .map((k) => remapRunKey(k, ids))
    .filter((k): k is string => k !== null);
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
  };
  // A joint lives only while both its worktops do, and a refresh plans no run along a side wall that has no parts yet:
  // the worktops the joints name join with the pieces (ADR-323).
  const tops = jointWorktops(next, joined.worktopJoints);
  if (tops.length) next.runParts = [...(next.runParts ?? []), ...tops];
  return { project: next, ids: items.map((i) => i.id), kept, droppedWalls };
}
