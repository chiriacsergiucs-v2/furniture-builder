// ADR-173: Fill the room — whole-room mixes over every wall, doors and windows kept free, corner cabinets at the
// inside corners, every offered mix error-free, deterministic. The seeded random rooms (never throw) run in
// tests/fuzz.test.ts under FUZZ_N (ADR-237).
// ADR-177: a wall corner cabinet above each corner cabinet (blind → wall blind, L and diagonal → wall L), the wall
// rows meeting it; a window splits the wall row into rows on both sides that stop at its edges.
import { describe, expect, it } from 'vitest';
import { placedBounds, validateProject, type ProjectItem } from '@furniture-builder/core/project';
import {
  compareMixes,
  cornerPlans,
  cornerWalls,
  cornerWarnings,
  fillerGaps,
  freeStretches,
  insideCorner,
  checkRoom,
  suggestRoomMixes,
  tallAtRight,
  trimStretches,
  turnFor,
  wallRowParts,
  type RoomInput,
  type RoomMix,
} from '@furniture-builder/core/roomfill';
import {
  shapeOutline,
  wallBox,
  wallLength,
  type Room,
  type RoomFeature,
} from '@furniture-builder/core/room';
import { buildModel } from '@furniture-builder/core/build';
import { familyPiece, familySize } from '@furniture-builder/core/roomFamilies';
import { BASE_HEIGHT, MIXES_FIRST, WALL_HEIGHT } from '@furniture-builder/core/wallfill';

const rect = (features: RoomFeature[] = []): Room => ({
  height: 2500,
  outline: shapeOutline('rectangle', {
    width: 3600,
    depth: 3000,
    cutWidth: 0,
    cutDepth: 0,
    offset: 0,
  }),
  features,
});
const door: RoomFeature = {
  id: 'd',
  kind: 'door',
  label: 'Door',
  wall: 1,
  from: 1200,
  width: 900,
  sill: 0,
  height: 2050,
  depth: 0,
};
const window_: RoomFeature = {
  id: 'w',
  kind: 'window',
  label: 'Window',
  wall: 0,
  from: 1200,
  width: 1200,
  sill: 1000,
  height: 1200,
  depth: 0,
};
const input = (room: Room, over: Partial<RoomInput> = {}): RoomInput => ({
  room,
  depth: 560,
  minWidth: 400,
  maxWidth: 1200,
  ...over,
});
/** Where a placed piece lies along wall `i`, as [from, to] from the wall's start corner. */
function along(
  room: Room,
  i: number,
  b: { x: number; z: number; w: number; d: number },
): [number, number] {
  const len = wallLength(room, i);
  // Project the box onto the wall: the wall box of the whole wall, intersected.
  const wb = wallBox(room, i, 0, len, 1, 0, 1);
  const horizontal = wb.w > wb.d;
  const [a0, a1] = horizontal ? [b.x, b.x + b.w] : [b.z, b.z + b.d];
  const [w0, w1] = horizontal ? [wb.x, wb.x + wb.w] : [wb.z, wb.z + wb.d];
  const forward = horizontal
    ? room.outline[(i + 1) % room.outline.length][0] > room.outline[i][0]
    : room.outline[(i + 1) % room.outline.length][1] > room.outline[i][1];
  return forward ? [a0 - w0, a1 - w0] : [w1 - a1, w1 - a0];
}

describe('free stretches and corners (ADR-173)', () => {
  it('a door keeps its opening free; a high window keeps the wall row off; a low window blocks the stretch', () => {
    const inp = input(rect([door, window_]));
    expect(freeStretches(inp, 1, { start: 0, end: 0 }, 400).map((s) => [s.from, s.to])).toEqual([
      [0, 1200],
      [2100, 3000],
    ]);
    const w0 = freeStretches(inp, 0, { start: 0, end: 0 }, 400);
    expect(w0.map((s) => [s.from, s.to])).toEqual([[0, 3600]]);
    expect(w0[0].noWallRow).toEqual([[1200, 2400]]);
    const low = input(rect([{ ...window_, sill: 400 }]));
    expect(freeStretches(low, 0, { start: 0, end: 0 }, 400).map((s) => [s.from, s.to])).toEqual([
      [0, 1200],
      [2400, 3600],
    ]);
    // Reservations shorten the ends; a stretch under the minimum is dropped.
    expect(freeStretches(inp, 1, { start: 600, end: 300 }, 400).map((s) => [s.from, s.to])).toEqual(
      [
        [600, 1200],
        [2100, 2700],
      ],
    );
    expect(freeStretches(inp, 1, { start: 900, end: 0 }, 400).map((s) => [s.from, s.to])).toEqual([
      [2100, 3000],
    ]);
  });
  it('every corner of a rectangle is an inside corner; an L room has one outside corner', () => {
    const r = rect();
    expect([0, 1, 2, 3].map((i) => insideCorner(r, i))).toEqual([true, true, true, true]);
    const l: Room = {
      ...r,
      outline: shapeOutline('l-shape', {
        width: 4000,
        depth: 3500,
        cutWidth: 1500,
        cutDepth: 1500,
        offset: 0,
      }),
    };
    expect(l.outline.map((_, i) => insideCorner(l, i)).filter((x) => !x)).toHaveLength(1);
    expect(
      cornerWalls(
        input(l),
        l.outline.map((_, i) => i),
      ),
    ).toHaveLength(5);
    expect(cornerWalls(input(r), [0, 1])).toEqual([0]);
    expect(cornerWalls(input(r), [0, 2])).toEqual([]);
    expect([turnFor([0, 1]), turnFor([1, 0]), turnFor([0, -1]), turnFor([-1, 0])]).toEqual([
      0, 90, 180, 270,
    ]);
  });
});

describe('suggestRoomMixes (ADR-173)', () => {
  it('a rectangle with a door and a window: 4 mixes, nothing over the door, bases under the window, no wall cabinet at it', () => {
    const inp = input(rect([door, window_]), { walls: [0, 1] });
    const r = suggestRoomMixes(inp);
    expect(r.problems).toEqual([]);
    expect(r.mixes).toHaveLength(MIXES_FIRST);
    for (const m of r.mixes) {
      expect(validateProject(m.project)).toEqual([]);
      expect(m.model.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
      expect(m.project.room).toBeTruthy();
      for (const it of m.project.items) {
        const b = placedBounds(it);
        const wall = it.rotationY === 0 ? 0 : 1;
        const [a0, a1] = along(inp.room, wall, b);
        if (wall === 1) expect(a1 <= 1200 || a0 >= 2100).toBe(true); // the door opening stays free
        if (wall === 0 && it.placement?.kind === 'wall')
          expect(a1 <= 1200 || a0 >= 2400).toBe(true);
      }
      // Base units run under the window.
      const under = m.project.items.filter((it) => {
        const [a0, a1] = along(inp.room, 0, placedBounds(it));
        return it.rotationY === 0 && it.placement?.kind === 'floor' && a1 > 1200 && a0 < 2400;
      });
      expect(under.length).toBeGreaterThan(0);
    }
  });
  it('a door near a corner: nothing on either wall, nor a corner cabinet, stands in its swing (G-467)', () => {
    // 100 mm from the corner that walls 1 and 2 share, on wall 2: its swing reaches 900 mm into the room.
    const room = rect([{ ...door, from: 100 }]);
    const swing = wallBox(room, 1, 100, door.width, door.width, 0, 1);
    for (const corner of ['blind', 'l-shape', 'none'] as const) {
      const r = suggestRoomMixes(input(room, { walls: [0, 1], corner }));
      expect(r.mixes.length).toBeGreaterThan(0);
      for (const m of r.mixes) {
        expect(m.corners).toBe(0);
        for (const it of m.project.items) {
          const b = placedBounds(it);
          const meets =
            b.x < swing.x + swing.w &&
            swing.x < b.x + b.w &&
            b.z < swing.z + swing.d &&
            swing.z < b.z + b.d;
          expect(meets, `${corner}: ${it.design.name}`).toBe(false);
        }
        expect(m.project.items.some((it) => it.rotationY === 0)).toBe(true);
      }
    }
  });
  it('an L room gets a corner cabinet at each inside corner, both runs start after it; the same input gives the same mixes', () => {
    const l: Room = {
      ...rect(),
      outline: shapeOutline('l-shape', {
        width: 4000,
        depth: 3500,
        cutWidth: 1500,
        cutDepth: 1500,
        offset: 0,
      }),
    };
    const inp = input(l);
    const r = suggestRoomMixes(inp);
    expect(r.problems).toEqual([]);
    expect(r.mixes.length).toBeGreaterThan(0);
    const m = r.mixes[0];
    expect(m.corners).toBe(5);
    // Five floor corner cabinets; ADR-177 hangs a wall corner above each of them.
    const corners = m.project.items.filter((i) => i.design.product.kind === 'corner');
    expect(corners.filter((i) => i.placement?.kind !== 'wall')).toHaveLength(5);
    expect(corners.filter((i) => i.placement?.kind === 'wall')).toHaveLength(5);
    expect(m.model.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    const again = suggestRoomMixes(inp);
    expect(again.mixes.map((x) => x.key)).toEqual(r.mixes.map((x) => x.key));
    expect(again.mixes.map((x) => x.summary)).toEqual(r.mixes.map((x) => x.summary));
    const none = suggestRoomMixes(input(l, { corner: 'none' }));
    expect(none.mixes[0].corners).toBe(0);
    expect(none.mixes[0].model.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
  });
  it('problems, not throws: no walls, a bad wall index, a width range that fits nothing', () => {
    expect(suggestRoomMixes(input(rect(), { walls: [] })).problems.map((p) => p.code)).toContain(
      'room-input',
    );
    expect(suggestRoomMixes(input(rect(), { walls: [9] })).problems.map((p) => p.code)).toContain(
      'room-input',
    );
    const r = suggestRoomMixes(input(rect(), { walls: [0], minWidth: 5000, maxWidth: 6000 }));
    expect(r.mixes).toEqual([]);
    expect(r.problems.length).toBeGreaterThan(0);
  });
});

/** The wall corner cabinets of a project: corner pieces hung on the wall. */
const wallCorners = (items: ProjectItem[]) =>
  items.filter((i) => i.design.product.kind === 'corner' && i.placement?.kind === 'wall');
/** The wall-row cabinets (not corners, not top boxes): cabinets hung on the wall. */
const wallRow = (items: ProjectItem[]) =>
  items.filter((i) => i.design.product.kind === 'cabinet' && i.placement?.kind === 'wall');
const lRoom = (): Room => ({
  ...rect(),
  outline: shapeOutline('l-shape', {
    width: 4000,
    depth: 3500,
    cutWidth: 1500,
    cutDepth: 1500,
    offset: 0,
  }),
});

describe('wall corner cabinets (ADR-177)', () => {
  it('an L room with a blind corner gets a wall blind corner above each corner cabinet; L and diagonal get a wall L corner; none gets none', () => {
    const l = lRoom();
    const blind = suggestRoomMixes(input(l, { corner: 'blind' }));
    expect(blind.mixes.length).toBeGreaterThan(0);
    for (const m of blind.mixes) {
      expect(m.model.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
      const wc = wallCorners(m.project.items);
      expect(wc).toHaveLength(m.corners);
      for (const it of wc) {
        expect(it.design.name).toBe('Wall blind corner');
        const p = it.design.product;
        expect(p.kind === 'corner' && p.params.variant).toBe('blind');
        // At the wall row's height and mount: its top at the wall height, as deep as the wall cabinets.
        expect(p.kind === 'corner' && p.params.height).toBe(WALL_HEIGHT);
        expect(p.kind === 'corner' && p.params.depth).toBe(320);
        expect(it.position.y).toBe(l.height - WALL_HEIGHT);
      }
    }
    for (const corner of ['l-shape', 'diagonal'] as const) {
      const r = suggestRoomMixes(input(l, { corner }));
      expect(r.mixes.length).toBeGreaterThan(0);
      for (const m of r.mixes) {
        expect(m.model.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
        const wc = wallCorners(m.project.items);
        expect(wc).toHaveLength(m.corners);
        for (const it of wc) {
          expect(it.design.name).toBe('Wall L corner');
          const p = it.design.product;
          expect(p.kind === 'corner' && p.params.variant).toBe('l-shape');
          // The catalog's 600 × 600 wall L at the wall cabinets' 320 depth.
          expect(p.kind === 'corner' && [p.params.width, p.params.wingWidth]).toEqual([600, 600]);
        }
      }
    }
    const none = suggestRoomMixes(input(l, { corner: 'none' }));
    expect(none.mixes.length).toBeGreaterThan(0);
    for (const m of none.mixes) expect(wallCorners(m.project.items)).toEqual([]);
    const never = suggestRoomMixes(input(l, { corner: 'blind', wallRow: 'never' }));
    for (const m of never.mixes) expect(wallCorners(m.project.items)).toEqual([]);
  });
  it('the wall corners come out hung (mount wall) with no placement-not-hung warning, for every corner kind', () => {
    for (const corner of ['blind', 'l-shape', 'diagonal'] as const) {
      const r = suggestRoomMixes(input(lRoom(), { corner }));
      expect(r.mixes.length, corner).toBeGreaterThan(0);
      for (const m of r.mixes) {
        const wc = wallCorners(m.project.items);
        expect(wc.length, corner).toBeGreaterThan(0);
        for (const it of wc) {
          const p = it.design.product;
          expect(p.kind === 'corner' && p.params.mount, corner).toBe('wall');
          expect(p.kind === 'corner' && p.params.mountHeight).toBe(it.position.y);
        }
        const all = [...m.model.diagnostics, ...m.warnings].map((d) => d.code);
        expect(all, corner).not.toContain('placement-not-hung');
      }
    }
  });
  it('the wall rows start where the wall corner ends on each wall', () => {
    for (const corner of ['blind', 'l-shape'] as const) {
      const inp = input(rect(), { walls: [0, 1], corner, tallCount: 0 });
      const r = suggestRoomMixes(inp);
      expect(r.mixes.length).toBeGreaterThan(0);
      for (const m of r.mixes) {
        const [wc] = wallCorners(m.project.items);
        expect(wc).toBeTruthy();
        const cb = placedBounds(wc);
        const row = wallRow(m.project.items);
        const on0 = row
          .filter((i) => i.rotationY === 0)
          .map((i) => along(inp.room, 0, placedBounds(i)));
        const on1 = row
          .filter((i) => i.rotationY !== 0)
          .map((i) => along(inp.room, 1, placedBounds(i)));
        // Wall 0 ends in the corner: its row ends at the wall corner's near edge; wall 1's row starts at its far edge.
        expect(Math.max(...on0.map(([, b]) => b))).toBe(along(inp.room, 0, cb)[0]);
        expect(Math.min(...on1.map(([a]) => a))).toBe(along(inp.room, 1, cb)[1]);
      }
    }
  });
});

describe('wall rows beside a window (ADR-177)', () => {
  it('a wall with a centred window gets wall cabinets on both sides, none over it, the nearest at each window edge', () => {
    // Wall 0 is 3600 long; the window runs 1200..2400.
    for (const tallCount of [0, undefined]) {
      const inp = input(rect([window_]), { walls: [0], tallCount });
      const r = suggestRoomMixes(inp);
      expect(r.mixes.length).toBeGreaterThan(0);
      for (const m of r.mixes) {
        expect(m.model.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
        const spans = wallRow(m.project.items).map((i) => along(inp.room, 0, placedBounds(i)));
        for (const [a, b] of spans) expect(b <= 1200 || a >= 2400).toBe(true);
        const left = spans.filter(([, b]) => b <= 1200),
          right = spans.filter(([a]) => a >= 2400);
        if (tallCount === 0) {
          expect(left.length).toBeGreaterThan(0);
          expect(right.length).toBeGreaterThan(0);
        }
        // The nearest wall cabinet on each side is within one cabinet step of the window edge.
        if (left.length) expect(1200 - Math.max(...left.map(([, b]) => b))).toBeLessThan(400);
        if (right.length) expect(Math.min(...right.map(([a]) => a)) - 2400).toBeLessThan(400);
        if (tallCount === 0) {
          expect(Math.max(...left.map(([, b]) => b))).toBe(1200);
          expect(Math.min(...right.map(([a]) => a))).toBe(2400);
        }
      }
    }
  });
  it('wallRowParts: each part between stops is its own row; a tall cut by a stop gets no top box; a reach fills up to a wall corner', () => {
    const wi = { width: 2400, depth: 560, height: 2500, minWidth: 400, maxWidth: 1200 };
    const slots = [
      { kind: 'door' as const, width: 800 },
      { kind: 'tall' as const, width: 600 },
      { kind: 'shelves' as const, width: 1000 },
    ];
    const cut = wallRowParts(slots, { from: 0, to: 2400 }, 0, 2400, [[1000, 1400]], wi);
    expect(cut.map((w) => [w.from, w.width])).toEqual([
      [0, 800],
      [1400, 500],
      [1900, 500],
    ]);
    expect(cut.some((w) => w.variant === 'top-box')).toBe(false);
    // Without the stop the tall keeps its top box (when there is room for one) and nothing hangs over it.
    const whole = wallRowParts(slots, { from: 0, to: 2400 }, 0, 2400, [], wi);
    for (const w of whole.filter((x) => x.variant !== 'top-box'))
      expect(w.from + w.width <= 800 || w.from >= 1400).toBe(true);
    for (const w of whole.filter((x) => x.variant === 'top-box')) expect(w.over).toBe(1);
    // A reach before the stretch (to a wall corner) joins the first run.
    const reach = wallRowParts(
      [{ kind: 'shelves', width: 900 }],
      { from: 300, to: 1200 },
      0,
      1200,
      [],
      wi,
    );
    expect(reach.map((w) => [w.from, w.width])).toEqual([
      [0, 600],
      [600, 600],
    ]);
    // A part too narrow for a wall cabinet stays empty.
    expect(
      wallRowParts(
        [{ kind: 'shelves', width: 600 }],
        { from: 0, to: 600 },
        0,
        600,
        [[300, 600]],
        wi,
      ),
    ).toEqual([]);
  });
});

// ADR-193: the tall cabinet tried at both ends of each stretch on auto; the room's sizes checked.
describe('ADR-193: tall side and room sizes', () => {
  const sizes = { width: 3600, depth: 3000, cutWidth: 1500, cutDepth: 1500, offset: 0 };
  // The wizard's default room (Fill the room's start values).
  const typed: Room = {
    height: 2500,
    outline: shapeOutline('rectangle', sizes),
    features: [],
    shape: { kind: 'rectangle', sizes },
  };
  const wizard = (over: Partial<RoomInput> = {}): RoomInput => ({
    room: typed,
    walls: [0, 1, 2, 3],
    depth: 560,
    minWidth: 400,
    maxWidth: 1200,
    baseHeight: BASE_HEIGHT,
    wallRow: 'always',
    wallHeight: WALL_HEIGHT,
    corner: 'blind',
    atLeast: {},
    ...over,
  });
  it('the default room (3600 × 3000, 4 walls): the first card has at most 4 warnings', () => {
    const r = suggestRoomMixes(wizard());
    expect(r.problems).toEqual([]);
    expect(r.mixes.length).toBe(MIXES_FIRST);
    expect(r.mixes[0].warnings.length).toBeLessThanOrEqual(4);
    // The clear side is the right end here: the tall cabinet no longer stands against the corner's door.
    expect(r.mixes[0].key).toMatch(/\|right/);
    expect(
      r.mixes[0].warnings
        .filter((w) => w.code === 'opening-blocked')
        .map((w) => w.message)
        .join('\n'),
    ).not.toMatch(/hits Tall cabinet/);
  });
  it('tallPosition left is still obeyed: no tall moved to the right end', () => {
    const r = suggestRoomMixes(wizard({ tallPosition: 'left' }));
    expect(r.mixes.length).toBeGreaterThan(0);
    for (const m of r.mixes) expect(m.key).not.toMatch(/\|right/);
  });
  // ADR-193's 100 ms budget, checked as work instead of time (ADR-242, user pick 2026-11-23: a work counter): the 4-wall
  // default builds at most 6 whole-room projects, the count measured on 2026-11-23. A change that makes the call
  // build more projects fails here on any machine, however fast; raising the number is a decision, never a fix.
  it('the 4-wall default builds at most 6 whole-room projects (work, not time)', () => {
    const work = { builds: 0 };
    const r = suggestRoomMixes(wizard(), undefined, work);
    expect(r.mixes.length).toBeGreaterThan(0);
    expect(work.builds).toBeGreaterThan(0);
    expect(work.builds).toBeLessThanOrEqual(6);
  });
  it('tallAtRight: the one tall cabinet moves to the right end, a new signature; none without a single tall', () => {
    const c = {
      slots: [
        { kind: 'tall' as const, width: 600 },
        { kind: 'drawers' as const, width: 500 },
        { kind: 'door' as const, width: 400 },
      ],
      score: [0],
      signature: 's',
    };
    expect(tallAtRight(c)).toEqual({
      ...c,
      slots: [c.slots[1], c.slots[2], c.slots[0]],
      signature: 's|right',
    });
    expect(tallAtRight({ ...c, slots: [c.slots[1], c.slots[0]] })).toBeNull();
    expect(tallAtRight({ ...c, slots: [c.slots[0], c.slots[1], c.slots[0]] })).toBeNull();
    expect(tallAtRight({ ...c, slots: [c.slots[1]] })).toBeNull();
  });
  it('a wrong room size is named by checkRoom, never a "NaN mm" wall or a mix', () => {
    for (const width of [Number('abc'), 0, -100]) {
      const s = { ...sizes, width };
      const room: Room = {
        ...typed,
        outline: shapeOutline('rectangle', s),
        shape: { kind: 'rectangle', sizes: s },
      };
      const r = suggestRoomMixes(wizard({ room }));
      expect(r.mixes).toEqual([]);
      expect(r.problems.map((p) => p.message)).toEqual([
        'Width must be a whole number of mm above 0.',
      ]);
      expect(checkRoom(wizard({ room }))[0]).toMatchObject({ code: 'room-size', field: 'width' });
    }
    // A room height of 0 is named once, as the room's height.
    const low = suggestRoomMixes(wizard({ room: { ...typed, height: 0 } }));
    expect(low.problems.map((p) => p.message)).toEqual([
      'Room height must be a whole number of mm above 0.',
    ]);
  });
});

// ADR-204: the wall cabinet depth and the tall cabinet height from Refine apply to the whole room.
describe('Refine in Fill the room (ADR-204)', () => {
  const depth = (it: ProjectItem) => (it.design.product.params as { depth: number }).depth;
  it('wallDepth 350: every wall cabinet and every wall corner cabinet is 350 deep', () => {
    for (const corner of ['blind', 'l-shape'] as const) {
      const r = suggestRoomMixes(input(lRoom(), { corner, wallDepth: 350 }));
      expect(r.mixes.length).toBeGreaterThan(0);
      for (const m of r.mixes) {
        expect(m.model.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
        const wc = wallCorners(m.project.items);
        expect(wc.length).toBeGreaterThan(0);
        expect(wc).toHaveLength(m.corners);
        const row = wallRow(m.project.items).filter((i) => !i.design.name.startsWith('Top box'));
        expect(row.length).toBeGreaterThan(0);
        for (const it of [...wc, ...row]) expect(depth(it)).toBe(350);
      }
    }
  });
  it('tallHeight 2000: every tall cabinet stands 2000 high, no above-height warning in a 2100 room', () => {
    const r = suggestRoomMixes(
      input({ ...rect(), height: 2100 }, { tallHeight: 2000, tallCount: 1, wallRow: 'never' }),
    );
    expect(r.mixes.length).toBeGreaterThan(0);
    for (const m of r.mixes) {
      const talls = m.model.pieces.filter((p) => p.item.design.name.startsWith('Tall'));
      expect(talls.length).toBeGreaterThan(0);
      for (const p of talls) expect(p.bounds.y + p.bounds.h).toBe(2000);
      expect(m.warnings.map((w) => w.code)).not.toContain('wall-too-tall');
    }
  });
  it('a wrong wall depth or tall height is named, no mixes', () => {
    const r = suggestRoomMixes(input(rect(), { wallDepth: Number('abc') }));
    expect(r.mixes).toEqual([]);
    expect(r.problems.map((p) => p.message)).toContain(
      'Wall cabinet depth must be a whole number of mm above 0.',
    );
    const t = suggestRoomMixes(input(rect(), { tallHeight: 0 }));
    expect(t.mixes).toEqual([]);
    expect(t.problems.map((p) => p.message)).toContain(
      'Tall cabinet height must be a whole number of mm above 0.',
    );
  });
});

// ADR-216: the default L and U rooms (Fill the room's start sizes) give mixes: a wall too short for a corner cabinet
// at both ends keeps one of them, corner cabinets stand only at inside corners, runs stay off taken floor.
describe('ADR-216: one corner per short wall', () => {
  const sizes = (offset: number) => ({
    width: 3600,
    depth: 3000,
    cutWidth: 1500,
    cutDepth: 1500,
    offset,
  });
  const shaped = (kind: 'l-shape' | 'u-shape', offset: number): Room => ({
    height: 2500,
    outline: shapeOutline(kind, sizes(offset)),
    features: [],
    shape: { kind, sizes: sizes(offset) },
  });
  const wizard = (room: Room, over: Partial<RoomInput> = {}): RoomInput => ({
    room,
    walls: room.outline.map((_, i) => i),
    depth: 560,
    minWidth: 400,
    maxWidth: 1200,
    baseHeight: BASE_HEIGHT,
    wallRow: 'always',
    wallHeight: WALL_HEIGHT,
    corner: 'blind',
    atLeast: {},
    ...over,
  });
  /** The blind corner cabinet's own footprint, as Fill the room measures it. */
  const blindTake = () => {
    const r = suggestRoomMixes(input(rect(), { walls: [0, 1], tallCount: 0 }));
    const c = r.mixes[0].project.items.find(
      (i) => i.design.product.kind === 'corner' && i.placement?.kind !== 'wall',
    )!;
    const b = placedBounds({ ...c, rotationY: 0 });
    return { along: b.w, across: b.d };
  };
  const floorCorners = (items: ProjectItem[]) =>
    items.filter((i) => i.design.product.kind === 'corner' && i.placement?.kind !== 'wall');

  for (const [kind, offset, walls] of [
    ['l-shape', 0, 6],
    ['u-shape', 600, 8],
  ] as const)
    it(`the default ${kind} room gives ${MIXES_FIRST} mixes with no error, for every corner kind`, () => {
      const room = shaped(kind, offset);
      expect(room.outline).toHaveLength(walls);
      for (const corner of ['blind', 'l-shape', 'diagonal', 'none'] as const) {
        const r = suggestRoomMixes(wizard(room, { corner }));
        expect(r.mixes, `${kind} ${corner}`).toHaveLength(MIXES_FIRST);
        expect(r.problems.filter((p) => p.severity === 'error')).toEqual([]);
        for (const m of r.mixes) {
          expect(m.model.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
          expect(validateProject(m.project)).toEqual([]);
          // Every corner cabinet stands at an inside corner: one of its plan corners is that room corner.
          for (const it of floorCorners(m.project.items)) {
            const b = placedBounds(it);
            const pts = [
              [b.x, b.z],
              [b.x + b.w, b.z],
              [b.x, b.z + b.d],
              [b.x + b.w, b.z + b.d],
            ];
            const at = room.outline.findIndex((p) =>
              pts.some(([x, z]) => x === p[0] && z === p[1]),
            );
            expect(at, `${kind} ${corner}`).toBeGreaterThanOrEqual(0);
            expect(insideCorner(room, (at - 1 + walls) % walls)).toBe(true);
          }
          expect(floorCorners(m.project.items)).toHaveLength(m.corners);
          // A wall left empty is not listed on the card.
          expect(m.walls.every((w) => w.widths !== '')).toBe(true);
        }
        // Ranked by the fewest warnings across every corner plan.
        const counts = r.mixes.map((m) => m.warnings.length);
        expect(counts).toEqual([...counts].sort((a, b) => a - b));
      }
    });
  it('cornerPlans: a 1500 wall keeps the corner at one end or the other; a corner longer than its wall never stands; a rectangle keeps all four', () => {
    const take = blindTake();
    const l = shaped('l-shape', 0);
    const lc = cornerWalls(wizard(l), wizard(l).walls!);
    expect(lc).toEqual([0, 1, 3, 4, 5]);
    // Wall 2 (1500 mm) is shorter than both footprints on it: one corner at each end, never both.
    expect(take.along + take.across).toBeGreaterThan(wallLength(l, 1));
    expect(cornerPlans(l, lc, take)).toEqual([
      [0, 3, 4, 5],
      [1, 3, 4, 5],
    ]);
    const u = shaped('u-shape', 600);
    const uc = cornerWalls(wizard(u), wizard(u).walls!);
    expect(uc).toEqual([0, 1, 2, 5, 6, 7]);
    const plans = cornerPlans(u, uc, take);
    // Wall 7 (600 mm) is shorter than the cabinet: no corner at its end; wall 3 keeps one of its two.
    expect(wallLength(u, 6)).toBeLessThan(take.along);
    expect(plans.every((p) => !p.includes(6))).toBe(true);
    expect(plans.every((p) => !(p.includes(1) && p.includes(2)))).toBe(true);
    expect(plans.some((p) => p.includes(1)) && plans.some((p) => p.includes(2))).toBe(true);
    expect(cornerPlans(rect(), [0, 1, 2, 3], take)).toEqual([[0, 1, 2, 3]]);
  });
  it('trimStretches: a run meeting taken floor is cut at its edge; parts below the minimum go; nothing taken keeps it', () => {
    const r = rect();
    const s = { wall: 0, from: 0, to: 3600, noWallRow: [[1000, 2000]] as [number, number][] };
    expect(trimStretches(r, [s], [], 600, 400)).toEqual([s]);
    // A box over 3000..3600 on wall 0's floor: the run stops at 3000.
    const cut = trimStretches(r, [s], [{ x: 3000, y: 0, z: 0, w: 600, h: 1, d: 600 }], 600, 400);
    expect(cut.map((c) => [c.from, c.to])).toEqual([[0, 3000]]);
    // A box in the middle splits it; the window range follows each part.
    const mid = trimStretches(r, [s], [{ x: 1500, y: 0, z: 0, w: 200, h: 1, d: 100 }], 600, 400);
    expect(mid.map((c) => [c.from, c.to, c.noWallRow])).toEqual([
      [0, 1500, [[1000, 1500]]],
      [1700, 3600, [[0, 300]]],
    ]);
    // A part shorter than the minimum is dropped.
    expect(trimStretches(r, [s], [{ x: 300, y: 0, z: 0, w: 3300, h: 1, d: 10 }], 600, 400)).toEqual(
      [],
    );
  });
});

describe('room types beyond the kitchen (G-446)', () => {
  const kindsOf = (m: { project: { items: ProjectItem[] } }) =>
    m.project.items.map((i) => i.design.name.replace(/ \d+$/, ''));
  it('a bedroom gets wardrobes that fill each wall exactly; no corner cabinets, wall row or errors', () => {
    const { depth, height } = familySize('bedroom');
    const r = suggestRoomMixes(
      input(rect(), { use: 'bedroom', walls: [0, 1], depth, tallHeight: height }),
    );
    expect(r.problems).toEqual([]);
    expect(r.mixes).toHaveLength(MIXES_FIRST);
    for (const m of r.mixes) {
      expect(validateProject(m.project)).toEqual([]);
      expect(m.model.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
      expect(new Set(kindsOf(m))).toEqual(new Set(['Wardrobe']));
      expect(m.corners).toBe(0);
      const wall0 = m.project.items.filter((i) => i.rotationY === 0);
      expect(wall0.reduce((a, i) => a + placedBounds(i).w, 0)).toBe(3600);
      expect(m.summary).toMatch(/^Wall 1: \d wardrobes; Wall 2: \d wardrobes$/);
    }
  });
  it('an office gets bookcases and one desk, on the longest stretch; nothing stands at a window or a door', () => {
    const { depth, height } = familySize('office');
    const room = rect([door, window_]);
    const r = suggestRoomMixes(input(room, { use: 'office', depth, tallHeight: height }));
    expect(r.mixes.length).toBeGreaterThan(0);
    const m = r.mixes[0];
    expect(kindsOf(m).filter((k) => /^Desk/.test(k))).toHaveLength(1);
    expect(kindsOf(m)).toContain('Bookcase');
    expect(m.model.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    for (const it of m.project.items.filter((i) => i.rotationY === 0)) {
      const [a0, a1] = along(room, 0, placedBounds(it));
      expect(a1 <= 1200 || a0 >= 2400).toBe(true);
    }
  });
  it('every piece of a family keeps clear of sag and wide door warnings over the default range', () => {
    for (const family of ['wardrobe', 'bookcase'] as const)
      for (let width = 400; width <= 1200; width += 100) {
        const d = familyPiece({ kind: 'tall', width, family }, { width, depth: 400, height: 2600 });
        const codes = buildModel(d).diagnostics.map((x) => x.code);
        expect(codes, `${family} ${width}`).not.toContain('shelf-span');
        expect(codes, `${family} ${width}`).not.toContain('door-wide');
      }
  });
});

describe('the whole-room ranking (G-444)', () => {
  const mix = (fillers: number, corner: number, warnings: number, pieces: number) =>
    ({
      fillers,
      cornerWarnings: corner,
      warnings: Array(warnings).fill({ severity: 'warning', code: 'opening-blocked', message: '' }),
      project: { items: Array(pieces).fill({}) },
    }) as unknown as RoomMix;
  it('gaps to fill and corner warnings together, then warnings, then pieces', () => {
    const best = mix(0, 1, 9, 30),
      gaps = mix(2, 0, 0, 10),
      corners = mix(1, 1, 5, 10),
      pieces = mix(1, 1, 5, 11);
    expect([pieces, corners, gaps, best].sort(compareMixes)).toEqual([best, gaps, corners, pieces]);
  });

  it('counts the gap between a top box and the wall corner cabinet; none where the runs meet', () => {
    // Blind corners: the wall corner cabinet is 100 mm shorter than the base one, a top box beside it stays that far off.
    const m = suggestRoomMixes(input(rect())).mixes[0];
    expect(m.fillers).toBe(4);
    expect(fillerGaps(rect(), [0], m.model)).toBe(1);
    // A feature of the wall in that gap: not a filler's place.
    const blocked = rect([{ ...window_, from: 2600, width: 100 }]);
    expect(fillerGaps(blocked, [0], m.model)).toBe(0);
    expect(suggestRoomMixes(input(rect(), { corner: 'l-shape' })).mixes[0].fillers).toBe(0);
  });

  it('a corner warning is about a corner cabinet or two pieces square to each other', () => {
    const { model } = suggestRoomMixes(input(rect())).mixes[0];
    const at = (turn: number, kind: string) =>
      model.pieces.find((p) => p.item.rotationY === turn && p.item.design.product.kind === kind)!
        .item.id;
    const about = (...itemIds: string[]) =>
      cornerWarnings(model, [
        { severity: 'warning', code: 'opening-blocked', message: '', itemIds },
      ]);
    expect(about(at(0, 'corner'))).toBe(1);
    expect(about(at(0, 'cabinet'), at(90, 'cabinet'))).toBe(1);
    expect(about(at(0, 'cabinet'), at(180, 'cabinet'))).toBe(0);
    expect(about(at(0, 'cabinet'))).toBe(0);
    expect(about()).toBe(0);
  });

  it('the mixes of every corner plan come out in that order', () => {
    for (const shape of ['rectangle', 'l-shape', 'alcove'] as const)
      for (const corner of ['blind', 'l-shape', 'none'] as const) {
        const outline = shapeOutline(shape, {
          width: 3600,
          depth: 3000,
          cutWidth: 1500,
          cutDepth: 1500,
          offset: 300,
        });
        const { mixes } = suggestRoomMixes(input({ ...rect(), outline }, { corner }), 8);
        expect(mixes.length).toBeGreaterThan(0);
        expect([...mixes].sort(compareMixes).map((m) => m.key)).toEqual(mixes.map((m) => m.key));
      }
  });
});
