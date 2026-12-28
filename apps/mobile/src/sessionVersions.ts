// ADR-123, ADR-326: a project is kept as a version at its first change in a session, as it was before that change. A
// session is one mount of the screen that edits it. No screen code.
import type { Project } from '@furniture-builder/core/projectDoc';
import { makeVersion, type ProjectVersion } from '@furniture-builder/core/projectVersion';

/**
 * Call with the project as it is before a change. An empty project is not kept. False: the version could not be saved;
 * it is tried again at the next change.
 */
export function sessionVersions(save: (v: ProjectVersion) => boolean) {
  const seen = new Set<string>();
  return (base: Project): boolean => {
    if (seen.has(base.id)) return true;
    if (
      (base.items.length || base.room || base.models?.length) &&
      !save(makeVersion(base, 'session'))
    )
      return false;
    seen.add(base.id);
    return true;
  };
}
