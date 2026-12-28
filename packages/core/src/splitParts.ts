// Edits to a divided space that both editors make: how many parts it has, and its staggered rows (ADR-282).
import { splitSpace } from './design';
import { DEFAULT_STAGGER_WIDTHS, newSeed } from './stagger';
import type { Space, SplitSize, StaggerRule } from './types';

/** The split with `k` parts: new ones are shelf spaces with a share, fewer drop the last ones. */
export function withPartCount(s: Space, k: number): Space {
  if (s.kind !== 'split') return s;
  if (k <= s.children.length)
    return { ...s, children: s.children.slice(0, k), sizes: s.sizes.slice(0, k) };
  const extra = splitSpace(
    { id: 'tmp', kind: 'shelves', count: 2 },
    s.axis,
    k - s.children.length + 1,
  );
  const add = extra.kind === 'split' ? extra.children.slice(1) : [];
  return {
    ...s,
    children: [...s.children, ...add],
    sizes: [...s.sizes, ...add.map(() => ({ mode: 'fr', value: 1 }) as SplitSize)],
  };
}

/** The split with its stagger rule changed, begun or (null) removed. */
export function withStagger(s: Space, patch: Partial<StaggerRule> | null): Space {
  if (s.kind !== 'split') return s;
  if (!patch) {
    const { stagger: _off, ...rest } = s;
    void _off;
    return rest;
  }
  return {
    ...s,
    stagger: { widths: [...DEFAULT_STAGGER_WIDTHS], seed: newSeed(), ...s.stagger, ...patch },
  };
}
