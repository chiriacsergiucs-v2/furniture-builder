// ADR-326: the phone's changes to run parts: worktops, plinths, fillers, covers and trims, the worktop's corners and
// edges, run handles, sinks and hobs. The same steps as the web app's (src/store/designRunActions.ts), saved through
// `commit`; every part and size comes from the shared plan (`planRuns`). No screen code and no phone module.
import {
  type Project,
  type RunHandle,
  type RunHob,
  type RunRequest,
  type RunSettings,
  type RunSink,
  type WorktopEdge,
  type WorktopJoint,
} from '@furniture-builder/core/projectDoc';
import {
  withHob,
  withoutHob,
  withoutRunHandle,
  withoutRunPart,
  withoutRunRequest,
  withoutSink,
  withRunHandle,
  withRunRequest,
  withRunSettings,
  withSink,
  withSuggestedRunParts,
  withWorktopEdge,
  withWorktopJoint,
} from '@furniture-builder/core/projectRuns';
import { commit, type Change } from './projectEdit';

export const suggestRunParts = (p: Project): Change => commit(p, withSuggestedRunParts(p));

export const removeRunPart = (p: Project, id: string): Change => commit(p, withoutRunPart(p, id));

export const setRunRequest = (p: Project, r: RunRequest): Change => commit(p, withRunRequest(p, r));

export const removeRunRequest = (p: Project, key: string): Change =>
  commit(p, withoutRunRequest(p, key));

export const setRunHandle = (p: Project, rh: RunHandle): Change => commit(p, withRunHandle(p, rh));

export const removeRunHandle = (p: Project, id: string): Change =>
  commit(p, withoutRunHandle(p, id));

export const setSink = (p: Project, sink: RunSink): Change => commit(p, withSink(p, sink));

export const removeSink = (p: Project, id: string): Change => commit(p, withoutSink(p, id));

export const setHob = (p: Project, hob: RunHob): Change => commit(p, withHob(p, hob));

export const removeHob = (p: Project, id: string): Change => commit(p, withoutHob(p, id));

export const setWorktopJoint = (p: Project, j: WorktopJoint): Change =>
  commit(p, withWorktopJoint(p, j));

export const setWorktopEdge = (p: Project, e: WorktopEdge): Change =>
  commit(p, withWorktopEdge(p, e));

export const setRunSettings = (p: Project, patch: Partial<RunSettings>): Change =>
  commit(p, withRunSettings(p, patch));

/** A typed whole number of mm from `min` to `max`, else undefined. */
export function wholeMm(text: string, min: number, max: number): number | undefined {
  const n = Number(text.trim());
  return text.trim() !== '' && Number.isInteger(n) && n >= min && n <= max ? n : undefined;
}
