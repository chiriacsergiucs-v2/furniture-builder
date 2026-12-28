import type { Front, Space } from './types';

/**
 * A front picked on a divided space (N501, user 2026-12-08): one front across the whole space, or one on each
 * section. Either way no front is left inside another (the `doors-behind-doors` error, ADR-008).
 */

/** The sections that take a front of their own: drawer sections keep their drawer fronts. */
export const sectionsForFronts = (space: Space): Space[] =>
  space.kind === 'split' ? space.children.filter((c) => c.kind !== 'drawers') : [];

/** Every front inside `space` removed (its own kept). */
function clearInner(space: Space): Space {
  if (space.kind !== 'split') return space;
  return {
    ...space,
    children: space.children.map((c) => clearInner(c.front ? { ...c, front: null } : c)),
  };
}

/** One front across the whole divided space; the fronts inside it go. */
export function frontOverWhole(space: Space, front: Front): Space {
  return { ...clearInner(space), front };
}

/**
 * A copy of `front` on each section (drawer sections aside), none on the divided space itself; fronts deeper inside
 * a section go, so none sits inside another.
 */
export function frontOnEachSection(space: Space, front: Front): Space {
  if (space.kind !== 'split') return { ...space, front };
  return {
    ...space,
    front: null,
    children: space.children.map((c) =>
      c.kind === 'drawers' ? c : { ...clearInner(c), front: { ...front } },
    ),
  };
}

/** The front choices of the editors (ADR-005, ADR-037). */
export type FrontKind = 'none' | 'doors1' | 'doors2' | 'sliding' | 'flap';

export const frontKind = (f: Front | null | undefined): FrontKind =>
  !f ? 'none' : f.kind === 'doors' ? (f.count === 1 ? 'doors1' : 'doors2') : f.kind;

/** The front a choice gives; a hinged door keeps its other settings when it becomes a pair and back. */
export function frontOfKind(current: Front | null | undefined, k: FrontKind): Front | null {
  switch (k) {
    case 'none':
      return null;
    case 'doors1':
      return { ...(current?.kind === 'doors' ? current : {}), kind: 'doors', count: 1 };
    case 'doors2':
      return { ...(current?.kind === 'doors' ? current : {}), kind: 'doors', count: 2 };
    case 'sliding':
      return { kind: 'sliding', count: 2 };
    case 'flap':
      return { kind: 'flap', count: 1, direction: 'up' };
  }
}
