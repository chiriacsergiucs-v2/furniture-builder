import { buildModel } from './build';
import type { Project } from './projectDoc';
import { hasStagger, refreshStagger } from './stagger';

/**
 * Staggered rows (ADR-282) written for the size each piece has after a project change (group size, project
 * variable, linked copy; G-576). Same project back when no row changes.
 */
export const restagger = (p: Project): Project => {
  let changed = false;
  const items = p.items.map((i) => {
    if (!hasStagger(i.design.product)) return i;
    const design = refreshStagger(i.design, buildModel(i.design));
    if (design === i.design) return i;
    changed = true;
    return { ...i, design };
  });
  return changed ? { ...p, items } : p;
};
