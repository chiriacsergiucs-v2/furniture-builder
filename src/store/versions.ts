/**
 * Kept project versions (ADR-123): the store holds the open project, storage holds its versions. Restoring keeps the
 * current state as a version first, then puts the chosen version's content in place (one undo step); no version is
 * rewritten or deleted here (G-156).
 */
import { makeVersion, restoredProject, type ProjectVersion } from '../core/projectVersion';
import type { Project } from '../core/project';
import { saveProjectVersion, type Database } from '../persist/db';
import { useDesign } from './designStore';

/** Keep the open project as a version the user asked for ("Save a version"). */
export async function saveVersionNow(database?: Database): Promise<ProjectVersion | null> {
  const p = useDesign.getState().project;
  if (!p) return null;
  const v = makeVersion(p, 'manual');
  await saveProjectVersion(v, database);
  return v;
}

/**
 * The project as it was opened, kept once per editing session at its first change (G-155). Projects opened empty
 * (nothing to go back to) are not kept.
 */
export async function keepSessionVersion(database?: Database): Promise<ProjectVersion | null> {
  const base = useDesign.getState().takeSessionBase();
  const v = base && sessionVersion(base);
  if (v) await saveProjectVersion(v, database);
  return v;
}

/** The version that keeps `base`, the project as it was opened; null when there is nothing to go back to. */
export const sessionVersion = (base: Project): ProjectVersion | null =>
  base.items.length || base.room || base.models?.length ? makeVersion(base, 'session') : null;

export const storeVersion = (v: ProjectVersion): Promise<void> =>
  saveProjectVersion(v).then(() => {});

/**
 * Restore `v` over the open project: the current state is kept as a version first. False when the project is not (or
 * no longer) the one to restore over; a text when the change was refused, saying why.
 */
export async function restoreVersion(
  v: ProjectVersion,
  database?: Database,
): Promise<boolean | string> {
  const p = useDesign.getState().project;
  if (!p || p.id !== v.projectId) return false;
  await saveProjectVersion(makeVersion(p, 'before-restore'), database);
  // An edit or project switch while the backup write was pending must never be overwritten (ADR-200).
  if (useDesign.getState().project !== p) return false;
  return useDesign.getState().restoreProjectTo(restoredProject(p, v)) ?? true;
}
