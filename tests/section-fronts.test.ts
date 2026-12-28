import { describe, expect, it } from 'vitest';
import {
  frontOnEachSection,
  frontOverWhole,
  sectionsForFronts,
} from '@furniture-builder/core/sectionFronts';
import type { Front, Space } from '@furniture-builder/core/types';

const flap: Front = { kind: 'flap', count: 1, direction: 'down' };
const door: Front = { kind: 'doors', count: 1 };
// A cabinet with one divider: two bays side by side, the right one with a door already.
const split = (): Space => ({
  id: 'root',
  kind: 'split',
  axis: 'x',
  sizes: [{ kind: 'flex' }, { kind: 'flex' }] as never,
  children: [
    { id: 'a', kind: 'shelves', count: 1 } as Space,
    { id: 'b', kind: 'shelves', count: 1, front: door } as Space,
  ],
});

describe('a front on a divided space (N501)', () => {
  it('each section: every section gets the front, the divided space none', () => {
    const s = frontOnEachSection(split(), flap);
    expect(s.front).toBeNull();
    if (s.kind !== 'split') throw new Error('split');
    expect(s.children.map((c) => c.front)).toEqual([flap, flap]);
  });
  it('whole space: one front across, the fronts inside it go', () => {
    const s = frontOverWhole(split(), flap);
    expect(s.front).toEqual(flap);
    if (s.kind !== 'split') throw new Error('split');
    expect(s.children.every((c) => !c.front)).toBe(true);
  });
  it('drawer sections keep their own fronts and take no door', () => {
    const base = split();
    if (base.kind !== 'split') throw new Error('split');
    base.children[1] = { id: 'd', kind: 'drawers', count: 3 } as Space;
    expect(sectionsForFronts(base).map((c) => c.id)).toEqual(['a']);
    const s = frontOnEachSection(base, flap);
    if (s.kind !== 'split') throw new Error('split');
    expect(s.children[1].front).toBeUndefined();
  });
  it('a space with no division asks nothing', () => {
    expect(sectionsForFronts({ id: 'x', kind: 'empty' } as Space)).toEqual([]);
  });
});
