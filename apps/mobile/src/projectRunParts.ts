// ADR-326: the phone's changes to run parts: worktops, plinths, fillers, covers and trims, the worktop's corners and
// edges, run handles, sinks and hobs. The same steps as the web app's (src/store/designRunActions.ts), saved through
// `commit`; every part and size comes from the shared plan (`planRuns`). No screen code and no phone module.
import {
  requestKey,
  type Project,
  type RunHandle,
  type RunHob,
  type RunRequest,
  type RunSettings,
  type RunSink,
  type WorktopEdge,
  type WorktopJoint,
} from '@furniture-builder/core/projectDoc';
import { planRuns, runPartKey } from '@furniture-builder/core/projectWorktops';
import { commit, type Change } from './projectEdit';

export function suggestRunParts(p: Project): Change {
  // Automatic refresh is on by default the first time; after that the user's choice is kept (ADR-061).
  const settings = { scribe: p.runSettings?.scribe ?? 0, auto: p.runSettings?.auto ?? true };
  const base = { ...p, runSettings: settings, runPartsRemoved: [] };
  // Suggest also plans the runs along the side walls (ADR-205).
  return commit(p, { ...base, runParts: planRuns(base, { sides: true }).parts });
}

export function removeRunPart(p: Project, id: string): Change {
  const rp = p.runParts?.find((r) => r.id === id);
  if (!rp) return { ok: true, project: p };
  // A part the user asked for (ADR-075) goes with its request; its key stays removed like any other.
  const asked = p.runRequests?.filter((r) => requestKey(r) !== rp.key);
  return commit(p, {
    ...p,
    runParts: (p.runParts ?? []).filter((r) => r.id !== id),
    runPartsRemoved: [...(p.runPartsRemoved ?? []), runPartKey(rp)],
    ...(asked ? { runRequests: asked } : {}),
  });
}

export function setRunRequest(p: Project, r: RunRequest): Change {
  const key = requestKey(r);
  const settings = p.runSettings ?? { scribe: 0, auto: true };
  const next: Project = {
    ...p,
    runRequests: [...(p.runRequests ?? []).filter((x) => requestKey(x) !== key), r],
    runPartsRemoved: (p.runPartsRemoved ?? []).filter((k) => k !== key),
  };
  if (settings.auto) return commit(p, { ...next, runSettings: settings });
  // Refresh off: only the asked-for parts are made now (and the worktops they replace go); the rest stay.
  const keys = new Set(next.runRequests!.map(requestKey));
  const wt = new Set(next.runRequests!.flatMap((x) => (x.kind === 'worktop' ? x.from : [])));
  const keep = (p.runParts ?? []).filter(
    (x) => !keys.has(x.key ?? '') && !(x.kind === 'worktop' && x.from?.some((id) => wt.has(id))),
  );
  const made = planRuns(next).parts.filter((x) => keys.has(x.key ?? ''));
  return commit(p, { ...next, runSettings: settings, runParts: [...keep, ...made] });
}

export const removeRunRequest = (p: Project, key: string): Change =>
  commit(p, { ...p, runRequests: (p.runRequests ?? []).filter((r) => requestKey(r) !== key) });

export const setRunHandle = (p: Project, rh: RunHandle): Change =>
  commit(p, { ...p, runHandles: [...(p.runHandles ?? []).filter((x) => x.id !== rh.id), rh] });

export function removeRunHandle(p: Project, id: string): Change {
  const rest = (p.runHandles ?? []).filter((x) => x.id !== id);
  return commit(p, { ...p, runHandles: rest.length ? rest : undefined });
}

export const setSink = (p: Project, sink: RunSink): Change =>
  commit(p, { ...p, sinks: [...(p.sinks ?? []).filter((x) => x.id !== sink.id), sink] });

export function removeSink(p: Project, id: string): Change {
  const rest = (p.sinks ?? []).filter((x) => x.id !== id);
  return commit(p, { ...p, sinks: rest.length ? rest : undefined });
}

export const setHob = (p: Project, hob: RunHob): Change =>
  commit(p, { ...p, hobs: [...(p.hobs ?? []).filter((x) => x.id !== hob.id), hob] });

export function removeHob(p: Project, id: string): Change {
  const rest = (p.hobs ?? []).filter((x) => x.id !== id);
  return commit(p, { ...p, hobs: rest.length ? rest : undefined });
}

export function setWorktopJoint(p: Project, j: WorktopJoint): Change {
  const same = (x: WorktopJoint) =>
    x.id === j.id || (x.a === j.a && x.b === j.b) || (x.a === j.b && x.b === j.a);
  return commit(p, {
    ...p,
    worktopJoints: [...(p.worktopJoints ?? []).filter((x) => !same(x)), j],
  });
}

export function setWorktopEdge(p: Project, e: WorktopEdge): Change {
  const rest = (p.worktopEdges ?? []).filter((x) => x.key !== e.key);
  // Square without a size is the default: nothing to keep.
  const list = e.kind !== 'square' || e.size !== undefined ? [...rest, e] : rest;
  return commit(p, { ...p, worktopEdges: list.length ? list : undefined });
}

export const setRunSettings = (p: Project, patch: Partial<RunSettings>): Change =>
  commit(p, { ...p, runSettings: { scribe: 0, auto: false, ...p.runSettings, ...patch } });

/** A typed whole number of mm from `min` to `max`, else undefined. */
export function wholeMm(text: string, min: number, max: number): number | undefined {
  const n = Number(text.trim());
  return text.trim() !== '' && Number.isInteger(n) && n >= min && n <= max ? n : undefined;
}
