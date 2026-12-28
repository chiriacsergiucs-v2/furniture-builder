// ADR-210 (N215): room presets (G-025) and the Fill the room Refine filters — budget ceiling, style and island
// (G-341, G-342) — with the pure `projectEstimate` (ADR-172) they share with the editor.
import { describe, expect, it } from 'vitest';
import { roomPresets } from '@furniture-builder/core/catalog/roomPresets';
import { buildModel } from '@furniture-builder/core/build';
import {
  buildProjectModel,
  placedBounds,
  validateProject,
  type Project,
  type ProjectItem,
} from '@furniture-builder/core/project';
import { projectEstimate } from '@furniture-builder/core/projectEstimate';
import {
  projectFromTemplate,
  validateProjectTemplate,
} from '@furniture-builder/core/projectTemplate';
import { boxesOverlap, boxInside, shapeOutline, type Room } from '@furniture-builder/core/room';
import {
  checkRoom,
  isRectangle,
  suggestRoomMixes,
  type RoomInput,
} from '@furniture-builder/core/roomfill';
import { builtInStyles } from '@furniture-builder/core/styles';
import type { Box } from '@furniture-builder/core/types';

const rect = (width = 3600, depth = 3000): Room => ({
  height: 2500,
  outline: shapeOutline('rectangle', { width, depth, cutWidth: 0, cutDepth: 0, offset: 0 }),
  features: [],
});
const lRoom = (): Room => ({
  height: 2500,
  outline: shapeOutline('l-shape', {
    width: 4000,
    depth: 3500,
    cutWidth: 1500,
    cutDepth: 1500,
    offset: 0,
  }),
  features: [],
});
const input = (room: Room, over: Partial<RoomInput> = {}): RoomInput => ({
  room,
  depth: 560,
  minWidth: 400,
  maxWidth: 1200,
  walls: [0],
  wallRow: 'never',
  ...over,
});
const boundsOf = (it: ProjectItem): Box => placedBounds(it);
/** Two boxes that overlap or share a face (with some extent in common on the other two axes). */
function touch(a: Box, b: Box): boolean {
  const gap = (p0: number, l0: number, p1: number, l1: number) =>
    Math.max(p0, p1) - Math.min(p0 + l0, p1 + l1);
  return (
    gap(a.x, a.w, b.x, b.w) <= 0 && gap(a.y, a.h, b.y, b.h) <= 0 && gap(a.z, a.d, b.z, b.d) <= 0
  );
}

describe('room presets (ADR-210, G-025)', () => {
  const presets = roomPresets();
  const byName = (name: string) => presets.find((p) => p.name === name)!;

  it('ships the three presets by name, each a valid project template with the 3600 × 3000 room', () => {
    expect(presets.map((p) => p.name)).toEqual([
      'Bedroom: bed, two nightstands and a wardrobe',
      'Home office: desk and bookcase',
      'Kitchen and desk',
    ]);
    for (const pr of presets) {
      expect(validateProjectTemplate(pr.template), pr.name).toEqual([]);
      expect(pr.template.room, pr.name).toBeTruthy();
      expect(isRectangle(pr.template.room!)).toBe(true);
      const xs = pr.template.room!.outline.map((p) => p[0]);
      const zs = pr.template.room!.outline.map((p) => p[1]);
      expect(Math.max(...xs) - Math.min(...xs)).toBe(3600);
      expect(Math.max(...zs) - Math.min(...zs)).toBe(3000);
    }
  });

  it('each preset builds with no error and no compat-family warning', () => {
    for (const pr of presets) {
      const p = projectFromTemplate(pr.template);
      expect(validateProject(p), pr.name).toEqual([]);
      const pm = buildProjectModel(p);
      const errors = pm.diagnostics.filter((d) => d.severity === 'error');
      expect(
        errors.map((d) => d.message),
        pr.name,
      ).toEqual([]);
      expect(
        pm.diagnostics.filter((d) => d.code === 'compat-family').map((d) => d.message),
        pr.name,
      ).toEqual([]);
      // Every piece stands inside the room and no two pieces overlap.
      expect(pm.diagnostics.filter((d) => d.code === 'outside-room')).toEqual([]);
      expect(pm.diagnostics.filter((d) => d.code === 'pieces-overlap')).toEqual([]);
    }
  });

  it('the pieces each preset names, by catalog family', () => {
    const families = (name: string) =>
      byName(name)
        .template.items.map((i) => i.design.catalog?.origin?.catalogId)
        .filter(Boolean)
        .sort();
    expect(families('Bedroom: bed, two nightstands and a wardrobe')).toEqual([
      'bed',
      'nightstand',
      'nightstand',
      'wardrobe',
    ]);
    expect(families('Home office: desk and bookcase')).toEqual(['bookcase', 'desk']);
    const kd = byName('Kitchen and desk').template.items;
    expect(kd.filter((i) => i.design.catalog?.origin?.catalogId === 'desk')).toHaveLength(1);
    expect(kd.length).toBeGreaterThan(2);
  });

  it('Kitchen and desk: the kitchen run and the desk never touch', () => {
    const p = projectFromTemplate(byName('Kitchen and desk').template);
    const isDesk = (it: ProjectItem) => it.design.catalog?.origin?.catalogId === 'desk';
    const desk = p.items.filter(isDesk).map(boundsOf);
    const kitchen = p.items.filter((i) => !isDesk(i)).map(boundsOf);
    expect(desk).toHaveLength(1);
    for (const k of kitchen) {
      expect(touch(desk[0], k)).toBe(false);
    }
  });

  it('is deterministic: the same presets every time', () => {
    const a = roomPresets().map((p) => ({ n: p.name, k: p.template.items.length }));
    const b = roomPresets().map((p) => ({ n: p.name, k: p.template.items.length }));
    expect(a).toEqual(b);
  });
});

describe('Fill the room Refine: budget and style (ADR-210, G-341)', () => {
  // A price per piece for every hardware line and per sheet for every board, so each mix has a total above zero.
  const pricesFor = (p: Project) => {
    const pm = buildProjectModel(p);
    return projectEstimate(p, pm, []).lines.flatMap((l) =>
      l.priceKey
        ? [
            {
              id: l.priceKey,
              unit: l.section === 'boards' ? ('sheet' as const) : ('piece' as const),
              amount: 10000,
            },
          ]
        : [],
    );
  };

  it('each mix carries its estimate; without prices every priced line is counted missing', () => {
    const r = suggestRoomMixes(input(rect()));
    expect(r.mixes.length).toBeGreaterThan(0);
    for (const m of r.mixes) {
      expect(m.estimate.total).toBe(0);
      expect(m.estimate.missing.length).toBeGreaterThan(0);
      // The same as the editor's pure estimate of the same project.
      expect(projectEstimate(m.project, m.model, []).est).toEqual(m.estimate);
    }
    expect(r.overBudget).toBeUndefined();
  });

  it('a ceiling hides the mixes above it and counts them; none left names the cheapest', () => {
    const open = suggestRoomMixes(input(rect()));
    const prices = open.mixes.flatMap((m) => pricesFor(m.project));
    const priced = suggestRoomMixes(input(rect(), { prices }));
    const totals = priced.mixes.map((m) => m.estimate.total).sort((a, b) => a - b);
    expect(totals[0]).toBeGreaterThan(0);
    const low = totals[0],
      high = totals[totals.length - 1];

    // A ceiling at the cheapest: costlier mixes are hidden and counted.
    expect(high).toBeGreaterThan(low);
    const r = suggestRoomMixes(input(rect(), { prices, ceiling: low }));
    expect(r.mixes.length).toBeGreaterThan(0);
    for (const m of r.mixes) expect(m.estimate.total).toBeLessThanOrEqual(low);
    expect(r.overBudget).toBeGreaterThan(0);
    expect(r.cheapest).toBeGreaterThan(low);

    // A ceiling under every mix (every one costs more than 0 here): no mix, the count and the cheapest, and no
    // "no mix could be built" error.
    const none = suggestRoomMixes(input(rect(), { prices, ceiling: 0 }));
    expect(none.mixes).toEqual([]);
    expect(none.overBudget).toBeGreaterThan(0);
    expect(none.cheapest).toBeGreaterThan(0);
    expect(none.cheapest).toBeLessThanOrEqual(low);
    expect(none.problems.map((p) => p.code)).not.toContain('room-no-mix');

    // No ceiling: nothing hidden.
    expect(suggestRoomMixes(input(rect(), { prices })).overBudget).toBeUndefined();
  });

  /** The board names of every door and drawer front of a mix. */
  const frontBoards = (p: Project) =>
    p.items.flatMap((it) => {
      const byId = new Map(it.design.materials.map((m) => [m.id, m.name]));
      return buildModel(it.design)
        .panels.filter((x) => x.role === 'door' || x.role === 'drawer-front')
        .map((x) => byId.get(x.materialId));
    });

  it('a style changes every mix’s fronts; no style (Any) keeps the defaults', () => {
    const style = builtInStyles().find((s) => s.id === 'all-oak')!;
    const r = suggestRoomMixes(input(rect(), { style }));
    expect(r.mixes.length).toBeGreaterThan(0);
    for (const m of r.mixes) {
      expect(m.model.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
      const fronts = frontBoards(m.project);
      expect(fronts.length).toBeGreaterThan(0);
      expect(new Set(fronts)).toEqual(new Set([style.front.name]));
    }
    const plain = suggestRoomMixes(input(rect()));
    for (const m of plain.mixes) expect(frontBoards(m.project)).not.toContain(style.front.name);
  });
});

describe('Fill the room Refine: island (ADR-210, G-342)', () => {
  it('an empty walkway is an error, never prefilled; a bad one is named', () => {
    const empty = checkRoom(input(rect(), { island: {} }));
    expect(empty.map((d) => [d.code, d.message])).toContainEqual([
      'room-island',
      'Type the walkway width to place an island.',
    ]);
    expect(empty.find((d) => d.code === 'room-island')!.severity).toBe('error');
    const r = suggestRoomMixes(input(rect(), { island: {} }));
    expect(r.mixes).toEqual([]);
    expect(r.problems.map((p) => p.message)).toContain(
      'Type the walkway width to place an island.',
    );
    for (const bad of [0, -100, 12.5])
      expect(checkRoom(input(rect(), { island: { walkway: bad } })).map((d) => d.code)).toContain(
        'room-island',
      );
    // No island asked: no island problem.
    expect(checkRoom(input(rect())).map((d) => d.code)).not.toContain('room-island');
  });

  it('an L room takes an island too: inside the room, no errors (G-738)', () => {
    const room = lRoom();
    expect(isRectangle(rect())).toBe(true);
    expect(isRectangle(room)).toBe(false);
    const withIsland = input(room, { island: { walkway: 900 } });
    expect(checkRoom(withIsland).filter((d) => d.code.startsWith('room-island'))).toEqual([]);
    const r = suggestRoomMixes(withIsland);
    expect(r.problems.filter((p) => p.severity === 'error')).toEqual([]);
    expect(r.mixes.length).toBeGreaterThan(0);
    for (const m of r.mixes) {
      expect(m.island).toBeTruthy();
      expect(m.model.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    }
  });

  it('too small a room for the walkway is the error the ADR names', () => {
    const r = suggestRoomMixes(input(rect(3600, 3000), { island: { walkway: 2000 } }));
    expect(r.mixes).toEqual([]);
    expect(r.problems.map((p) => p.message)).toContain(
      'The room is too small for an island with this walkway.',
    );
    // ADR-296: its own code, severity unchanged; the walkway codes are not used for it.
    const small = r.problems.find((p) => p.message.startsWith('The room is too small'))!;
    expect([small.code, small.severity]).toEqual(['room-island-too-small', 'error']);
  });

  it('island mixes: base cabinets only, parallel to the wall, the walkway kept in front and behind', () => {
    const room = rect(4800, 4200);
    const walkway = 1000;
    const r = suggestRoomMixes(input(room, { island: { walkway } }));
    expect(r.problems.filter((p) => p.severity === 'error')).toEqual([]);
    expect(r.mixes.length).toBeGreaterThan(0);
    const plain = suggestRoomMixes(input(room));
    for (const m of r.mixes) {
      expect(m.island).toBeTruthy();
      expect(m.model.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
      const n = plain.mixes.find((x) => x.key === m.key)?.project.items.length;
      // The island's pieces come after the run's.
      const island = n === undefined ? [] : m.project.items.slice(n);
      if (n === undefined) continue;
      expect(island.length).toBeGreaterThan(0);
      const run = m.project.items.slice(0, n).filter((i) => i.placement?.kind !== 'above');
      const runFront = Math.max(...run.map((i) => boundsOf(i)).map((b) => b.z + b.d));
      const ib = island.map(boundsOf);
      for (const b of ib) {
        // Base cabinets only: on the floor, no taller than a base.
        expect(b.y).toBe(0);
        expect(b.h).toBeLessThan(1000);
      }
      // Parallel to wall 1 (along x), all at one depth.
      expect(new Set(ib.map((b) => b.z)).size).toBe(1);
      const islandBack = Math.min(...ib.map((b) => b.z));
      const islandFront = Math.max(...ib.map((b) => b.z + b.d));
      // Its fronts face the run across the walkway (the gap is at least the walkway) and the walkway stays behind it.
      expect(islandBack - runFront).toBeGreaterThanOrEqual(walkway);
      expect(4200 - islandFront).toBeGreaterThanOrEqual(walkway);
      // It faces the wall: turned half a turn from the run.
      expect(island.every((i) => i.rotationY === 180)).toBe(true);
    }
  });
});

describe('Fill the room Refine: peninsula (G-445)', () => {
  const walkway = 1000;
  const errorsOf = (m: { model: { diagnostics: { severity: string; message: string }[] } }) =>
    m.model.diagnostics.filter((d) => d.severity === 'error').map((d) => d.message);
  /** The box around some pieces. */
  const around = (bs: Box[]): Box => {
    const x = Math.min(...bs.map((b) => b.x)),
      z = Math.min(...bs.map((b) => b.z));
    return {
      x,
      z,
      y: 0,
      w: Math.max(...bs.map((b) => b.x + b.w)) - x,
      d: Math.max(...bs.map((b) => b.z + b.d)) - z,
      h: 100,
    };
  };

  it('an empty or bad walkway is an error; never with an island', () => {
    const codes = (over: Partial<RoomInput>) =>
      checkRoom(input(rect(), over)).map((d) => [d.code, d.severity, d.message]);
    expect(codes({ peninsula: {} })).toEqual([
      ['room-peninsula', 'error', 'Type the walkway width to place a peninsula.'],
    ]);
    for (const bad of [0, -5, 12.5])
      expect(codes({ peninsula: { walkway: bad } }).map((d) => d[0])).toEqual(['room-peninsula']);
    expect(codes({ peninsula: { walkway }, island: { walkway } })).toEqual([
      ['room-peninsula-island', 'error', 'Choose an island or a peninsula, not both.'],
    ]);
    expect(codes({})).toEqual([]);
  });

  it('no free run end (every wall filled) or too wide a walkway is a named error with no mix', () => {
    for (const over of [
      { walls: [0, 1, 2, 3], peninsula: { walkway } },
      { peninsula: { walkway: 2500 } },
    ]) {
      const r = suggestRoomMixes(input(rect(), over));
      expect(r.mixes).toEqual([]);
      expect(r.problems.map((p) => p.code)).toEqual(['room-peninsula-no-end']);
    }
  });

  // Wall 1 alone: the peninsula at its far (right) end, facing left. Walls 1 and 2: their corner takes that end, so it
  // stands at the start of wall 1, the longer one, facing right.
  for (const corner of ['blind', 'l-shape', 'none'] as const)
    for (const [walls, turn] of [
      [[0], 270],
      [[0, 1], 90],
    ] as const)
      it(`walls ${walls.join(', ')}, corner ${corner}: joined to the run, the walkway kept all round`, () => {
        const room = rect(4800, 4200);
        const r = suggestRoomMixes(
          input(room, { walls: [...walls], corner, peninsula: { walkway } }),
        );
        expect(r.problems.filter((p) => p.severity === 'error')).toEqual([]);
        expect(r.mixes.length).toBeGreaterThan(0);
        for (const m of r.mixes) {
          expect(errorsOf(m)).toEqual([]);
          expect(validateProject(m.project)).toEqual([]);
          expect(m.peninsula).toBeTruthy();
          expect(m.corners).toBe(corner === 'none' ? 0 : walls.length);
          const pen = m.project.items.filter((i) => i.rotationY === turn);
          expect(pen.length).toBeGreaterThan(0);
          const body = around(pen.map(boundsOf));
          for (const i of pen) {
            expect(boundsOf(i).y).toBe(0);
            expect(boundsOf(i).h).toBeLessThan(1000);
          }
          // Its back a walkway off the empty side wall, its tip at least one off the opposite wall.
          if (turn === 270) expect(body.x + body.w).toBe(4800 - walkway);
          else expect(body.x).toBe(walkway);
          const tip = 4200 - (body.z + body.d);
          expect(tip).toBeGreaterThanOrEqual(walkway);
          expect(tip).toBeLessThan(walkway + 50);
          // In front of it nothing stands within the walkway.
          const front: Box = {
            ...body,
            x: turn === 270 ? body.x - walkway : body.x + body.w,
            w: walkway,
          };
          const rest = m.project.items.filter((i) => !pen.includes(i));
          expect(rest.filter((i) => boxesOverlap(boundsOf(i), front))).toEqual([]);
          // Joined: with a corner cabinet it touches it.
          if (corner !== 'none')
            expect(
              rest.some((i) => i.design.product.kind === 'corner' && touch(boundsOf(i), body)),
            ).toBe(true);
        }
      });

  it('an L room: it stands inside the room; a floor obstacle in its place moves or shortens it', () => {
    const room = lRoom();
    const r = suggestRoomMixes(input(room, { peninsula: { walkway: 900 } }));
    expect(r.mixes.length).toBeGreaterThan(0);
    for (const m of r.mixes) {
      expect(errorsOf(m)).toEqual([]);
      for (const i of m.project.items) expect(boxInside(room.outline, boundsOf(i))).toBe(true);
    }
    const wide = rect(4800, 4200);
    const column: Room['features'][number] = {
      id: 'c',
      kind: 'obstacle',
      label: 'Column',
      wall: null,
      from: 0,
      x: 3300,
      z: 2600,
      width: 300,
      depth: 300,
      sill: 0,
      height: 2500,
    };
    const m = suggestRoomMixes(input({ ...wide, features: [column] }, { peninsula: { walkway } }))
      .mixes[0];
    expect(errorsOf(m)).toEqual([]);
    const pen = around(m.project.items.filter((i) => i.rotationY === 270).map(boundsOf));
    expect(pen.z + pen.d).toBeLessThanOrEqual(2600 - walkway);
  });

  it('a bedroom has none: the kitchen answer is left out', () => {
    const r = suggestRoomMixes(input(rect(), { use: 'bedroom', peninsula: { walkway } }));
    expect(r.mixes.length).toBeGreaterThan(0);
    for (const m of r.mixes) expect(m.peninsula).toBeUndefined();
  });
});
