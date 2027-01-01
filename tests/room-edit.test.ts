import { describe, expect, it } from 'vitest';
import {
  featureBox,
  inside,
  outlineIssues,
  shapeOutline,
  wallLength,
  type Room,
  type RoomFeature,
} from '@furniture-builder/core/room';
import {
  canMergeWalls,
  mergeWalls,
  moveWall,
  snapStep,
  splitWall,
  walkOutline,
} from '@furniture-builder/core/roomEdit';

const rect = (w = 4000, d = 3000): Room => ({
  height: 2600,
  outline: shapeOutline('rectangle', { width: w, depth: d, cutWidth: 0, cutDepth: 0, offset: 0 }),
  features: [],
});
const feat = (f: Partial<RoomFeature>): RoomFeature => ({
  id: 'f',
  kind: 'window',
  wall: 0,
  from: 500,
  width: 800,
  sill: 900,
  height: 1200,
  depth: 0,
  label: 'Window',
  ...f,
});

describe('moveWall', () => {
  it('moves the back wall inward: the room gets shallower, neighbours shrink, the wall keeps its length', () => {
    const r = moveWall(rect(), 0, 500).room;
    expect(r.outline).toEqual([
      [0, 500],
      [4000, 500],
      [4000, 3000],
      [0, 3000],
    ]);
    expect(wallLength(r, 0)).toBe(4000);
    expect(outlineIssues(r.outline)).toEqual([]);
  });
  it('moves a wall outward with a negative delta', () => {
    const r = moveWall(rect(), 1, -600).room;
    expect(r.outline[1]).toEqual([4600, 0]);
    expect(r.outline[2]).toEqual([4600, 3000]);
  });
  it('is a no-op for 0 and refuses a non-integer without throwing', () => {
    const r = rect();
    expect(moveWall(r, 0, 0).room).toBe(r);
    const bad = moveWall(r, 0, 12.5);
    expect(bad.room).toBe(r);
    expect(bad.reason).toBeTruthy();
  });
  it('keeps features of the neighbour wall in place and carries the moved wall features with it', () => {
    const r: Room = {
      ...rect(),
      features: [
        feat({ id: 'a', wall: 0 }),
        feat({ id: 'b', wall: 1, from: 1000 }),
        feat({ id: 'c', wall: 3, from: 1200 }),
      ],
    };
    const before = r.features.map((f) => featureBox(r, f)!);
    const after = moveWall(r, 0, 500).room;
    const box = (id: string) =>
      featureBox(
        after,
        after.features.find((f) => f.id === id)!,
      )!;
    // wall 0 window moves 500 mm in z; the wall 1 window keeps its x, z (its start moved, `from` follows).
    expect(box('a').z).toBe(before[0].z + 500);
    expect(box('b').x).toBe(before[1].x);
    expect(box('b').z).toBe(before[1].z);
    expect(box('c').x).toBe(before[2].x);
    expect(box('c').z).toBe(before[2].z);
  });
  it('refuses a move that would put a feature before its wall starts, and names it', () => {
    const r: Room = { ...rect(), features: [feat({ wall: 1, from: 200, label: 'Door' })] };
    const res = moveWall(r, 0, 500);
    expect(res.room).toBe(r);
    expect(res.reason).toContain('Door');
    // Exactly to the wall's start is still allowed.
    expect(moveWall(r, 0, 200).room.features[0].from).toBe(0);
  });
  it('splits a step instead of tilting a neighbour that runs the same way', () => {
    const split = splitWall(rect(), 0, 1500).room;
    expect(split.outline).toHaveLength(5);
    const r = moveWall(split, 1, 400).room;
    expect(r.outline).toHaveLength(6);
    expect(outlineIssues(r.outline)).toEqual([]);
    // Every wall is still straight.
    r.outline.forEach((p, k) => {
      const q = r.outline[(k + 1) % r.outline.length];
      expect(p[0] === q[0] || p[1] === q[1]).toBe(true);
    });
    expect(inside(r.outline, 3000, 1000)).toBe(true);
  });
  it('reports a wall pushed through the room as an outline problem, not an exception', () => {
    const r = moveWall(rect(), 0, 3000).room;
    expect(outlineIssues(r.outline).length).toBeGreaterThan(0);
  });
  it('drops the ready-shape tag and keeps wall colours on the right walls', () => {
    const r: Room = {
      ...rect(),
      shape: {
        kind: 'rectangle',
        sizes: { width: 4000, depth: 3000, cutWidth: 0, cutDepth: 0, offset: 0 },
      },
      walls: [{ wall: 2, colour: '#ffffff' }],
    };
    const m = moveWall(splitWall(r, 0, 1000).room, 1, 300).room;
    expect(m.shape).toBeUndefined();
    expect(m.walls?.length).toBe(1);
  });
});

describe('splitWall and mergeWalls', () => {
  it('splits a wall in two and moves features to the half they sit on', () => {
    const r: Room = {
      ...rect(),
      features: [feat({ id: 'a', from: 500 }), feat({ id: 'b', from: 2500 })],
    };
    const s = splitWall(r, 0, 2000).room;
    expect(s.outline).toHaveLength(5);
    expect(s.outline[1]).toEqual([2000, 0]);
    expect(s.features.find((f) => f.id === 'a')).toMatchObject({ wall: 0, from: 500 });
    expect(s.features.find((f) => f.id === 'b')).toMatchObject({ wall: 1, from: 500 });
  });
  it('refuses a split across a feature or outside the wall, with a reason', () => {
    const r: Room = { ...rect(), features: [feat({ from: 500, width: 800 })] };
    expect(splitWall(r, 0, 900).reason).toBeTruthy();
    expect(splitWall(r, 0, 900).room).toBe(r);
    expect(splitWall(r, 0, 0).reason).toBeTruthy();
    expect(splitWall(r, 0, 4000).reason).toBeTruthy();
  });
  it('refuses to split a wall that has a picture', () => {
    const r: Room = {
      ...rect(),
      walls: [{ wall: 0, colour: '#fff', image: { id: 'i', name: 'p' } }],
    };
    expect(splitWall(r, 0, 1000).reason).toBeTruthy();
  });
  it('copies a wall colour to both halves and shifts later walls', () => {
    const r: Room = {
      ...rect(),
      walls: [
        { wall: 0, colour: '#aabbcc' },
        { wall: 2, colour: '#112233' },
      ],
    };
    const s = splitWall(r, 0, 1000).room;
    expect(s.walls?.map((w) => [w.wall, w.colour])).toEqual([
      [0, '#aabbcc'],
      [1, '#aabbcc'],
      [3, '#112233'],
    ]);
  });
  it('merge undoes split', () => {
    const r: Room = { ...rect(), features: [feat({ id: 'b', from: 2500 })] };
    const s = splitWall(r, 0, 2000).room;
    expect(canMergeWalls(s, 0)).toBe(true);
    const m = mergeWalls(s, 0).room;
    expect(m.outline).toEqual(r.outline);
    expect(m.features[0]).toMatchObject({ wall: 0, from: 2500 });
  });
  it('refuses to join walls that are not in a line', () => {
    const r = rect();
    expect(canMergeWalls(r, 0)).toBe(false);
    expect(mergeWalls(r, 0).reason).toBeTruthy();
  });
});

describe('walkOutline', () => {
  it('walks a rectangle: three typed walls, the fourth closes it', () => {
    const w = walkOutline([
      { length: 4000, turn: 'right' },
      { length: 3000, turn: 'right' },
      { length: 4000, turn: 'right' },
    ]);
    expect(w.issues).toEqual([]);
    expect(w.outline).toEqual(
      shapeOutline('rectangle', { width: 4000, depth: 3000, cutWidth: 0, cutDepth: 0, offset: 0 }),
    );
  });
  it('walks an L-shape typed in five walls, the sixth closes it', () => {
    const w = walkOutline([
      { length: 4000, turn: 'right' },
      { length: 2000, turn: 'right' },
      { length: 1500, turn: 'left' },
      { length: 1000, turn: 'right' },
      { length: 2500, turn: 'right' },
    ]);
    expect(w.issues).toEqual([]);
    expect(w.outline).toEqual([
      [0, 0],
      [4000, 0],
      [4000, 2000],
      [2500, 2000],
      [2500, 3000],
      [0, 3000],
    ]);
  });
  it('reports a bad length by wall number, never rounds it', () => {
    const w = walkOutline([{ length: 1000.5, turn: 'right' }]);
    expect(w.issues.length).toBeGreaterThan(0);
  });
  it('turning left first leaves the room above the start: still a valid closed outline', () => {
    const w = walkOutline([
      { length: 4000, turn: 'left' },
      { length: 3000, turn: 'left' },
      { length: 4000, turn: 'left' },
    ]);
    expect(w.issues).toEqual([]);
    expect(w.outline).toHaveLength(4);
  });
});

describe('snapStep', () => {
  it('rounds to 10 mm', () => {
    expect(snapStep(1234)).toBe(1230);
    expect(snapStep(1235)).toBe(1240);
    expect(snapStep(-4)).toBe(0);
  });
});

describe('moveWall past the opposite wall', () => {
  it.each([0, 1, 2, 3])('refuses wall %i moved past it: the room comes back unchanged', (i) => {
    const r = rect();
    const res = moveWall(r, i, 5000);
    expect(res.room).toBe(r);
    expect(res.reason).toBe('A wall cannot move past the other walls.');
  });
});
