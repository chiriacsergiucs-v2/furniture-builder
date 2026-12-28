// User report 2026-12-06: a piece snapped and connected to a neighbour that stands flush to the wall; moving or
// aligning that piece carried the connected neighbour (ADR-168, move together) into the wall. Connected pieces still
// move together, but the whole unit stops at the first wall any of its pieces meets (as Move to slides, ADR-147).
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { isConnected } from '@furniture-builder/core/connections';
import { placedBounds, type Project } from '@furniture-builder/core/project';
import { useDesign } from '../src/store/designStore';
import { moveToProject } from './fixtures/moveToProject';

const st = () => useDesign.getState();
const box = (p: Project, id: string) => placedBounds(p.items.find((i) => i.id === id)!);
/** Every piece stays inside the 4000 × 3000 room. */
const inside = (p: Project) =>
  p.items.every((it) => {
    const b = placedBounds(it);
    return b.x >= 0 && b.z >= 0 && b.x + b.w <= 4000 && b.z + b.d <= 3000;
  });

describe('a connected neighbour flush to the wall is never carried into it (user 2026-12-06)', () => {
  beforeEach(() => {
    // p0 in the back-left corner, flush to both walls; p1 beside it, 40 mm off the back wall.
    const p = moveToProject([
      { tpl: 'base-door', x: 0 },
      { tpl: 'base-door', x: 0, z: 40 },
    ]);
    const w = box(p, 'p0').w;
    st().openProject({
      ...p,
      items: p.items.map((i) => (i.id === 'p1' ? { ...i, position: { ...i.position, x: w } } : i)),
    });
    st().selectItems(['p0', 'p1']);
    expect(st().setConnected(true)).toBe('');
    expect(isConnected(st().project!, 'p0', 'p1')).toBe(true);
    st().selectItems(['p1']);
  });

  it('dragging the piece back to the wall does not push its neighbour through the back wall', () => {
    const before = box(st().project!, 'p0');
    st().moveItemBy('p1', 0, -40, 1, { snapped: true });
    const p = st().project!;
    expect(box(p, 'p0').z).toBe(before.z);
    expect(inside(p)).toBe(true);
  });

  it('dragging the piece left stops the unit at the left wall, and says so', () => {
    st().moveItemBy('p1', -300, 0, 10);
    const p = st().project!;
    expect(box(p, 'p0').x).toBe(0);
    expect(inside(p)).toBe(true);
    // Said, not silent (ADR-008).
    expect(st().notice).toMatch(/wall/);
  });

  it('a unit short of the wall still moves, up to the wall and no further', () => {
    st().moveItemBy('p1', 500, 0, 1);
    st().moveItemBy('p1', -300, 0, 10);
    expect(box(st().project!, 'p0').x).toBe(200);
    st().moveItemBy('p1', -300, 0, 10);
    expect(box(st().project!, 'p0').x).toBe(0);
    expect(inside(st().project!)).toBe(true);
  });

  it('Move to (To wall, Align front, Into corner) does not push the neighbour into the wall', () => {
    for (const a of ['wall', 'alignFrontLeft', 'corner'] as const) {
      st().moveItemTo('p1', a);
      expect(inside(st().project!)).toBe(true);
      expect(box(st().project!, 'p0').z).toBe(0);
    }
  });

  it('a multi-selection drag carries connected pieces only up to the wall', () => {
    st().moveItemBy('p1', 500, 0, 1);
    st().selectItems(['p1']);
    st().moveSelectionBy(-800, 0, 10);
    expect(box(st().project!, 'p0').x).toBe(0);
    expect(inside(st().project!)).toBe(true);
  });

  it('Align (ADR-099) leaves the connected neighbour out of the wall', () => {
    st().selectItems(['p1', 'p0']);
    st().alignSelection('back');
    expect(inside(st().project!)).toBe(true);
  });
});
