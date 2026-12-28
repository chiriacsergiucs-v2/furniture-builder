// G-745: hiding, isolating and measuring boards in the 3D view. View state and pure geometry; the design is not changed.
import { beforeEach, describe, expect, it } from 'vitest';
import { measureBetween, nearestCorner } from '@furniture-builder/core/measure3d';
import { templates } from '@furniture-builder/core/design';
import { buildModel } from '@furniture-builder/core/build';
import { useViewStore } from '../src/store/viewStore';

const view = () => useViewStore.getState();

describe('measure in 3D', () => {
  const [board] = buildModel(templates.find((x) => x.id === 'base-door')!.create()).panels;

  it('snaps a tapped point to the nearest corner, in whole millimetres', () => {
    const { x, y, z } = board.box;
    expect(nearestCorner(board, [x + 3.4, y + 2.6, z + 1.2])).toEqual([x, y, z]);
  });

  it('gives across, up, deep and the straight distance in whole millimetres', () => {
    expect(measureBetween([0, 0, 0], [300, 400, 0])).toEqual({ x: 300, y: 400, z: 0, d: 500 });
    expect(measureBetween([10, 10, 10], [0, 0, 0])).toEqual({ x: 10, y: 10, z: 10, d: 17 });
  });
});

describe('hidden and isolated boards', () => {
  beforeEach(() => {
    view().scopeBoards('other');
    view().scopeBoards('a');
  });

  it('hides, shows alone and shows all again', () => {
    view().pickBoard('p1');
    view().hideBoard('p1');
    expect(view().hiddenBoards).toEqual(['p1']);
    expect(view().pickedBoard).toBeNull();
    view().isolateBoard('p2');
    expect(view().isolatedBoard).toBe('p2');
    view().showAllBoards();
    expect(view().hiddenBoards).toEqual([]);
    expect(view().isolatedBoard).toBeNull();
  });

  it('forgets them for another design and keeps them for the same one', () => {
    view().hideBoard('p1');
    view().scopeBoards('a');
    expect(view().hiddenBoards).toEqual(['p1']);
    view().scopeBoards('b');
    expect(view().hiddenBoards).toEqual([]);
  });
});
