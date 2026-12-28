// G-674 (user 2026-12-06: "clicking the align button also moves all the other … into the wall"): Align lines pieces of
// different sizes up by an edge, so a wider piece aligned by its right edge to a narrow piece flush with the left wall
// went through that wall. A piece Align would push through a wall now stays and is named.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { placedBounds, type Project } from '@furniture-builder/core/project';
import { intoWalls } from '@furniture-builder/core/wallStop';
import { useDesign } from '../src/store/designStore';
import { moveToProject } from './fixtures/moveToProject';

const st = () => useDesign.getState();
const box = (p: Project, id: string) => placedBounds(p.items.find((i) => i.id === id)!);
const inside = (p: Project) =>
  p.items.every((it) => {
    const b = placedBounds(it);
    return b.x >= 0 && b.z >= 0 && b.x + b.w <= 4000 && b.z + b.d <= 3000;
  });

describe('Align never pushes a piece into a wall (G-674)', () => {
  beforeEach(() => {
    // p0 narrow, flush to the left wall; p1 wider, further along the same back wall.
    const p = moveToProject([
      { tpl: 'base-door', x: 0 },
      { tpl: 'sideboard', x: 1500 },
    ]);
    st().openProject(p);
    expect(box(p, 'p1').w).toBeGreaterThan(box(p, 'p0').w);
    st().selectItems(['p0', 'p1']);
  });

  it('aligning the wider piece by the right edge leaves it out of the left wall and says why', () => {
    const before = box(st().project!, 'p1');
    const text = st().alignSelection('right');
    const p = st().project!;
    expect(inside(p)).toBe(true);
    expect(box(p, 'p1')).toEqual(before);
    expect(text).toMatch(/wall/);
  });

  it('aligning by the left edge still works (nothing crosses a wall)', () => {
    st().alignSelection('left');
    const p = st().project!;
    expect(box(p, 'p1').x).toBe(box(p, 'p0').x);
    expect(inside(p)).toBe(true);
  });

  it('intoWalls ignores a piece that was already past a wall', () => {
    const p = st().project!;
    const out: Project = {
      ...p,
      items: p.items.map((i) =>
        i.id === 'p1' ? { ...i, position: { ...i.position, x: -50 } } : i,
      ),
    };
    const further: Project = {
      ...out,
      items: out.items.map((i) =>
        i.id === 'p1' ? { ...i, position: { ...i.position, x: -100 } } : i,
      ),
    };
    expect(intoWalls(out, further)).toEqual([]);
    expect(intoWalls(p, out).map((h) => h.id)).toEqual(['p1']);
  });
});
