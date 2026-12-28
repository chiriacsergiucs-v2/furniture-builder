import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { turnAboutCentre } from '@furniture-builder/core/arrange';
import {
  floorDrop,
  floorPoint,
  grabHeight,
  keepInRoom,
  landingY,
  MAX_REACH,
} from '@furniture-builder/core/drag3d';
import { buildProjectModel, newProject } from '@furniture-builder/core/project';
import { dropTarget } from '@furniture-builder/core/snap';
import { useDesign } from '../src/store/designStore';
import { insideFrame } from '../src/shared/planDrag';

const t = (id: string) => templates.find((x) => x.id === id)!.create();
const st = () => useDesign.getState();

describe('floorPoint: the pointer ray on the floor plane (ADR-093)', () => {
  it('meets the horizontal plane at the given height', () => {
    // From 1000 mm up, looking 45° down along +x: lands 1000 mm further on the floor.
    expect(floorPoint({ origin: [0, 1000, 500], dir: [1, -1, 0] }, 0)).toEqual({ x: 1000, z: 500 });
    // The plane at a wall unit's base height.
    expect(floorPoint({ origin: [0, 2000, 0], dir: [0, -1, 2] }, 1500)).toEqual({ x: 0, z: 1000 });
  });
  it('is null along, away from, or too far over the plane, and never throws', () => {
    expect(floorPoint({ origin: [0, 1000, 0], dir: [1, 0, 0] }, 0)).toBeNull();
    expect(floorPoint({ origin: [0, 1000, 0], dir: [0, 1, 1] }, 0)).toBeNull();
    expect(floorPoint({ origin: [0, 1000, 0], dir: [1, -0.001, 0] }, 0)).toBeNull();
    expect(floorPoint({ origin: [0, 1000, 0], dir: [1, -0.001, 0] }, 0, 2_000_000)).not.toBeNull();
    expect(floorPoint({ origin: [0, 1000, 0], dir: [0, 0, 0] }, 0)).toBeNull();
    expect(floorPoint({ origin: [Number.NaN, 1000, 0], dir: [0, -1, 0] }, 0)).toBeNull();
    expect(MAX_REACH).toBeGreaterThan(10_000);
  });
});

describe('floorDrop: a 3D drag gives the Plan’s drop (ADR-093, ADR-065, ADR-070)', () => {
  let p = newProject('3D');
  beforeEach(() => {
    st().openProject(newProject('3D'));
    st().addPiece(t('base-door'));
    st().addPiece(t('base-door'));
    p = st().project!;
  });
  it('matches a Plan drag by the same move, snap on and off (Alt), in whole mm', () => {
    const pieces = buildProjectModel(p).pieces;
    const id = p.items[1].id;
    const from = { x: 1234.4, z: 321.7 };
    for (const [dx, dz] of [
      [0, 0],
      [12.6, -3.2],
      [-35, 40],
      [-300.4, 17.9],
      [512.5, 899.1],
      [-4000, 2500],
    ])
      for (const snap of [true, false]) {
        const to = { x: from.x + dx, z: from.z + dz };
        const got = floorDrop(p, pieces, id, from, to, snap)!;
        const plan = dropTarget(p, pieces, id, to.x - from.x, to.z - from.z, snap)!;
        expect(got).toEqual(plan);
        expect(Number.isInteger(got.position.x) && Number.isInteger(got.position.z)).toBe(true);
        // Snap off (or Alt): the ADR-065 10 mm step, never a snap.
        if (!snap) {
          expect(Math.abs((got.position.x - p.items[1].position.x) % 10)).toBe(0);
          expect(got.snap).toBeNull();
        }
      }
  });
  it('snaps to a neighbour’s side with Snap on, not with Alt', () => {
    const pieces = buildProjectModel(p).pieces;
    const [a, b] = pieces;
    const id = b.item.id;
    // Drag the second piece to 25 mm right of the first one's right side.
    const gap = a.bounds.x + a.bounds.w + 25 - b.bounds.x;
    const from = { x: 0, z: 0 };
    const to = { x: gap, z: 0 };
    const snapped = floorDrop(p, pieces, id, from, to, true)!;
    expect(snapped.snap?.label).toMatch(/joins/i);
    expect(snapped.box.x).toBe(a.bounds.x + a.bounds.w);
    const free = floorDrop(p, pieces, id, from, to, false)!;
    expect(free.snap).toBeNull();
    expect(free.box.x).not.toBe(a.bounds.x + a.bounds.w);
  });
  it('dropItemAt commits that drop as one undo step; undo puts it back', () => {
    const id = p.items[1].id;
    const pieces = st().projectModel!.pieces;
    const past = st().projectPast.length;
    const from = { x: 100, z: 100 };
    const to = { x: 1337, z: 612 };
    const want = floorDrop(p, pieces, id, from, to, false)!.position;
    st().dropItemAt(id, from, to, false);
    expect(st().project!.items[1].position).toEqual(want);
    expect(st().projectPast.length).toBe(past + 1);
    st().undoProject();
    expect(st().project).toBe(p);
    // With Snap on, it lands where the snapped preview showed.
    const snapTo = floorDrop(p, pieces, id, from, { x: 160, z: 100 }, true)!.position;
    st().dropItemAt(id, from, { x: 160, z: 100 }, true);
    expect(st().project!.items[1].position).toEqual(snapTo);
  });
  it('a drag that does not move the piece makes no undo step', () => {
    const past = st().projectPast.length;
    st().dropItemAt(p.items[1].id, { x: 5, z: 5 }, { x: 7, z: 3 }, false);
    expect(st().projectPast.length).toBe(past);
    expect(st().project).toBe(p);
  });
});

describe('turning in 3D (ADR-093, ADR-069)', () => {
  beforeEach(() => {
    st().openProject(newProject('Turn'));
    st().addPiece(t('base-door'));
  });
  it('is the ADR-069 turn about the centre, one undo step each way', () => {
    const p = st().project!;
    const id = p.items[0].id;
    const past = st().projectPast.length;
    // The 3D Turn buttons and R / Shift+R call the store's turnItem.
    st().turnItem(id, 1);
    expect(st().project!.items).toEqual(turnAboutCentre(p, id, 1).items);
    expect(st().projectPast.length).toBe(past + 1);
    st().undoProject();
    expect(st().project).toBe(p);
    st().turnItem(id, -1);
    expect(st().project!.items).toEqual(turnAboutCentre(p, id, -1).items);
    expect(st().project!.items[0].rotationY).toBe(270);
    expect(st().projectPast.length).toBe(past + 1);
  });
});

describe('landingY: the preview’s height (ADR-093, ADR-065 lift-off)', () => {
  const base = { position: { x: 0, y: 870, z: 0 } };
  it('keeps the height, or lifts a piece off its base to the floor or the wall', () => {
    const floor = { ...base, design: t('base-door'), placement: { kind: 'floor' } };
    expect(landingY(floor as never)).toBe(870);
    const on = { ...base, design: t('base-door'), placement: { kind: 'above', baseId: 'x' } };
    expect(landingY(on as never)).toBe(0);
    const wall = { ...base, design: t('wall-cabinet'), placement: { kind: 'above', baseId: 'x' } };
    expect(landingY(wall as never)).toBe(870);
  });
});

describe('a touch Move drag follows the finger and stays in the view (G-708)', () => {
  it('slides on the plane through the pressed point, within the piece', () => {
    expect(grabHeight(0, 720, 600)).toBe(600);
    expect(grabHeight(1500, 700, 1200)).toBe(1500);
    expect(grabHeight(0, 720, 900)).toBe(720);
    expect(grabHeight(0, 720, Number.NaN)).toBe(0);
    expect(grabHeight(0, Number.NaN, 300)).toBe(0);
  });
  it('the pressed point moves with the finger; the base plane ran ahead of it', () => {
    // Camera 1500 mm up, 3000 mm in front of a front at z = 600; the finger over a point 600 mm up on that front moves
    // to the point 100 mm to its right.
    const cam: [number, number, number] = [0, 1500, 3600];
    const through = (x: number): [number, number, number] => [x, 600 - 1500, 600 - 3600];
    const ray = (x: number) => ({ origin: cam, dir: through(x) });
    const move = (y: number) => floorPoint(ray(100), y)!.x - floorPoint(ray(0), y)!.x;
    expect(move(grabHeight(0, 720, 600))).toBeCloseTo(100, 6);
    // The plane at the base: the same finger move carried the piece 167 mm (5000 / 3000 of it).
    expect(move(0)).toBeCloseTo(166.667, 2);
  });
  it('keeps the pointer inside the view: past an edge it stops on the edge', () => {
    const r = { left: 0, top: 56, width: 390, height: 400 };
    expect(insideFrame(200, 300, r)).toEqual({ x: 200, y: 300 });
    expect(insideFrame(-40, 20, r)).toEqual({ x: 0, y: 56 });
    expect(insideFrame(500, 900, r)).toEqual({ x: 390, y: 456 });
    expect(insideFrame(500, 900, { left: 0, top: 0, width: 0, height: 0 })).toEqual({
      x: 500,
      y: 900,
    });
  });
});

describe('keepInRoom: a drag stops at the walls (G-711)', () => {
  const rect = [
    [0, 0],
    [3000, 0],
    [3000, 2000],
    [0, 2000],
  ] as [number, number][];
  // An L: the part right of x 2000 reaches only to z 1000.
  const ell = [
    [0, 0],
    [3000, 0],
    [3000, 1000],
    [2000, 1000],
    [2000, 2000],
    [0, 2000],
  ] as [number, number][];
  const project = (outline?: [number, number][]) =>
    ({ room: outline ? { outline } : undefined }) as unknown as Parameters<typeof keepInRoom>[0];
  const box = { x: 600, y: 0, z: 0, w: 600, h: 820, d: 560 };

  it('keeps a move that stays inside', () => {
    expect(keepInRoom(project(rect), box, 1000, 300)).toEqual({ dx: 1000, dz: 300 });
  });
  it('stops at the back wall and slides along it', () => {
    // The step in the review: 620 right and 400 behind the back wall → 620 right, against the wall.
    expect(keepInRoom(project(rect), box, 620, -400)).toEqual({ dx: 620, dz: 0 });
  });
  it('stops at a side wall and in a corner', () => {
    expect(keepInRoom(project(rect), box, 5000, 0)).toEqual({ dx: 1800, dz: 0 });
    expect(keepInRoom(project(rect), box, 5000, 5000)).toEqual({ dx: 1800, dz: 1440 });
  });
  it('follows an L-shaped room: the inner corner stops the move, then it slides in depth', () => {
    // Diagonally towards the narrow arm: the piece meets the wall at x 2000 first, then slides to the far wall.
    expect(keepInRoom(project(ell), box, 1800, 2000)).toEqual({ dx: 800, dz: 1440 });
    // Straight along the back wall into the arm: the whole move fits.
    expect(keepInRoom(project(ell), box, 1800, 0)).toEqual({ dx: 1800, dz: 0 });
  });
  it('without a room stops only at the back wall (z = 0); from outside it moves freely, in whole mm', () => {
    expect(keepInRoom(project(), box, 9000.4, -400.6)).toEqual({ dx: 9000, dz: 0 });
    expect(keepInRoom(project(), { ...box, z: 300 }, -9000, -400)).toEqual({ dx: -9000, dz: -300 });
    expect(keepInRoom(project(), { ...box, z: -50 }, 0, -400)).toEqual({ dx: 0, dz: -400 });
    const out = { ...box, z: -100 };
    expect(keepInRoom(project(rect), out, 0, -500)).toEqual({ dx: 0, dz: -500 });
  });
});
