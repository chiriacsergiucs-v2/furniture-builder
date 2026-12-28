// @vitest-environment jsdom
// MU-04 part A (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, MU-04; testing-audit.md section 6.2):
// characterization of the project panel, `ProjectPanel` (src/ui/Project.tsx), rendered directly with preset stores.
// 1. The panel's ordered outline (headings, fold titles, named groups and regions, fields and buttons by accessible
//    name) for: an empty project, no selection, one piece, several pieces, a group (nothing selected and the group
//    selected), a locked piece, and the project Settings (`configure`), at 390 and 1280 px.
//    Each state also records its notes and hints (`panel notes`): the stated reason of a locked piece and of a
//    switched-off Against the wall.
// 2. The room: its outline for no room and each room shape (rectangle, L-shape, U-shape, alcove, drawn wall by wall),
//    the room field → store room action table, and where a room size problem is shown.
// 3. The piece menu (More actions): its entries per lock state, with each entry's pressed state, its title (the
//    stated reason) and whether it is disabled. No entry of the menu is disabled in any lock state today: a lock is
//    said by the entry's pressed state and title, and the reason a locked piece stays put is the hint under Position
//    (pinned in `panel notes | a locked piece`).
// The outlines and menus are compared with the committed golden tests/fixtures/project-panel-sections.golden.json;
// `WRITE_GOLDEN=1 pnpm exec vitest run tests/project-panel-sections.test.tsx` rewrites it (the repo's golden
// pattern, tests/diagnostic-golden.test.ts). Pins current behaviour; tests only (no file under src/ changes).
//
// Sections that load from the device (the plan picture, the edit history) are recorded as first rendered, before
// their read finishes ("Loading…" in the notes); what they show once loaded is not pinned here.
//
// Browser only (jsdom computes no layout and applies no CSS; these stay with the browser scripts, MU-06):
// - the plan drag glue (pointer down, move, up on the plan calling the store drop): the plan is not part of the panel
//   and needs element boxes; its pure part is tests/drag.test.ts;
// - whether a closed fold hides its fields (the outline lists hidden fields too and says whether each fold is open);
// - the room scan from a 3D model (reads a .glb file through the lazy loader; not a panel section).
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { makeItem, newProject, type Project } from '@furniture-builder/core/project';
import type { Room } from '@furniture-builder/core/room';
import { useAsk } from '../src/store/confirmStore';
import { useDesign } from '../src/store/designStore';
import { useUi } from '../src/store/uiStore';
import { ProjectPanel } from '../src/ui/Project';
import { setRoomMode } from '../src/store/useRoomMode';
import { outline, stubWidth } from './helpers/outline';

const WIDTHS = [1280, 390] as const;
const tpl = (id: string) => templates.find((x) => x.id === id)!.create();
const st = () => useDesign.getState();
const uiStart = useUi.getState();

/** A project of three base cabinets side by side (ids a, b, c in order). */
function project(): Project {
  let p = newProject('Sections');
  for (let n = 0; n < 3; n++) p = { ...p, items: [...p.items, makeItem(p, tpl('base-door'))] };
  return p;
}

function open(p: Project) {
  useUi.setState(uiStart, true);
  useAsk.setState({ ask: null });
  act(() => st().openProject(p));
  return p.items.map((i) => i.id);
}

function show(mode: 'compose' | 'configure' = 'compose') {
  return render(<ProjectPanel onAdd={() => {}} mode={mode} />);
}

beforeEach(() => stubWidth(1280));
afterEach(cleanup);

const golden: Record<string, unknown> = {};

/** The text of every note, status and alert, and of each hint paragraph, in document order. */
const notes = (c: HTMLElement) =>
  [...c.querySelectorAll('[role="note"], [role="status"], [role="alert"], p.hint')].map((e) =>
    (e.textContent ?? '').replace(/\s+/g, ' ').trim(),
  );

/** The selection states of the panel, each set up on a fresh project. */
const STATES: { name: string; mode?: 'configure'; setup: () => void }[] = [
  { name: 'empty project', setup: () => void open(newProject('Empty')) },
  { name: 'no selection', setup: () => void open(project()) },
  {
    name: 'one piece',
    setup: () => {
      const [a] = open(project());
      act(() => st().selectItem(a));
    },
  },
  {
    name: 'several pieces',
    setup: () => {
      const [a, b] = open(project());
      act(() => st().selectItems([a, b]));
    },
  },
  {
    name: 'a group, nothing selected',
    setup: () => {
      const [a, b] = open(project());
      act(() => {
        st().selectItems([a, b]);
        st().groupSelection();
        st().selectItem(null);
      });
    },
  },
  {
    name: 'a group, selected',
    setup: () => {
      const [a, b] = open(project());
      act(() => {
        st().selectItems([a, b]);
        st().groupSelection();
      });
    },
  },
  {
    name: 'a locked piece',
    setup: () => {
      const [a] = open(project());
      act(() => {
        st().setLocked(a, true);
        st().selectItem(a);
      });
    },
  },
  { name: 'project settings', mode: 'configure', setup: () => void open(project()) },
];

describe('ProjectPanel sections (MU-04, testing-audit 6.2)', () => {
  describe.each(WIDTHS)('at %ipx', (width) => {
    it.each(STATES.map((s) => [s.name, s] as const))('%s', (name, s) => {
      stubWidth(width);
      s.setup();
      const { container } = show(s.mode);
      golden[`panel | ${name} | ${width}`] = outline(container);
      // The stated reasons and notes (a locked piece's hint under Position, Against the wall's reason), in order.
      golden[`panel notes | ${name} | ${width}`] = notes(container);
    });
  });

  it('a group: the panel lists it with its pieces', () => {
    const [a, b] = open(project());
    act(() => {
      st().selectItems([a, b]);
      st().groupSelection();
    });
    expect(st().project!.groups).toHaveLength(1);
    show();
    const groups = screen.getByRole('region', { name: 'Groups' });
    expect(within(groups).getByRole('button', { name: 'Ungroup Group 1' })).toBeTruthy();
  });
});

/** Rooms of each ready shape, and one drawn wall by wall (no shape). */
const ROOMS: { name: string; set: () => void }[] = [
  { name: 'no room', set: () => {} },
  ...(['rectangle', 'l-shape', 'u-shape', 'alcove'] as const).map((shape) => ({
    name: shape,
    set: () => {
      act(() => st().setRoom(undefined));
      show();
      // Added from the panel (the size suggested from the pieces), then the shape picked.
      fireEvent.click(screen.getByRole('button', { name: 'Add the room' }));
      if (shape !== 'rectangle')
        fireEvent.click(
          within(screen.getByRole('radiogroup', { name: 'Shape' })).getByRole('radio', {
            name: { 'l-shape': 'L-shape', 'u-shape': 'U-shape', alcove: 'Alcove' }[shape],
          }),
        );
      cleanup();
    },
  })),
  {
    name: 'drawn wall by wall',
    set: () => {
      const room: Room = {
        height: 2600,
        features: [],
        outline: [
          [0, 0],
          [3000, 0],
          [3000, 2500],
          [0, 2500],
        ],
      };
      act(() => st().setRoom(room));
    },
  },
];

const roomOf = (c: HTMLElement) => within(c).getByRole('region', { name: 'Room' });

describe('RoomSection (MU-04, testing-audit 6.2)', () => {
  // The room's fields show only in Room mode (N474).
  beforeEach(() => setRoomMode(true));
  afterEach(() => setRoomMode(false));

  describe.each(WIDTHS)('at %ipx', (width) => {
    it.each(ROOMS.map((r) => [r.name, r] as const))('%s: the room outline', (name, r) => {
      stubWidth(width);
      open(project());
      r.set();
      const { container } = show();
      golden[`room | ${name} | ${width}`] = outline(roomOf(container));
    });
  });

  /** Records the store actions the UI calls (outermost call only). */
  function spyActions() {
    const calls: string[] = [];
    const s = st() as unknown as Record<string, unknown>;
    const originals: Record<string, unknown> = {};
    const wrapped: Record<string, unknown> = {};
    let depth = 0;
    for (const [k, v] of Object.entries(s)) {
      if (typeof v !== 'function') continue;
      originals[k] = v;
      wrapped[k] = (...a: unknown[]) => {
        if (depth === 0) calls.push(k);
        depth++;
        try {
          return (v as (...x: unknown[]) => unknown)(...a);
        } finally {
          depth--;
        }
      };
    }
    act(() => useDesign.setState(wrapped as never));
    return { calls, restore: () => act(() => useDesign.setState(originals as never)) };
  }

  const room = () => st().project!.room!;
  const span = (i: 0 | 1) => Math.max(...room().outline.map((p) => p[i]));

  /** Room field → store room action: the shape, the field, the value typed, the action and the room value read. */
  const FIELDS: {
    shape: (typeof ROOMS)[number]['name'];
    field: string;
    value: number;
    action: string;
    read: () => unknown;
  }[] = [
    {
      shape: 'rectangle',
      field: 'Room width',
      value: 4200,
      action: 'setRoom',
      read: () => span(0),
    },
    {
      shape: 'rectangle',
      field: 'Room depth',
      value: 3200,
      action: 'setRoom',
      read: () => span(1),
    },
    {
      shape: 'rectangle',
      field: 'Room height',
      value: 2700,
      action: 'setRoom',
      read: () => room().height,
    },
    {
      shape: 'l-shape',
      field: 'Cut-out width',
      value: 1200,
      action: 'setRoom',
      read: () => room().shape?.sizes.cutWidth,
    },
    {
      shape: 'u-shape',
      field: 'Notch depth',
      value: 800,
      action: 'setRoom',
      read: () => room().shape?.sizes.cutDepth,
    },
    {
      shape: 'alcove',
      field: 'Alcove from the left',
      value: 900,
      action: 'setRoom',
      read: () => room().shape?.sizes.offset,
    },
    {
      shape: 'drawn wall by wall',
      field: 'Wall 1',
      value: 3500,
      action: 'setRoom',
      read: () => span(0),
    },
  ];

  it.each(FIELDS.map((f) => [`${f.shape} | ${f.field}`, f] as const))('%s', (_, f) => {
    open(project());
    ROOMS.find((r) => r.name === f.shape)!.set();
    show();
    const spy = spyActions();
    try {
      const input = screen.getByLabelText(f.field) as HTMLInputElement;
      fireEvent.focus(input);
      fireEvent.change(input, { target: { value: String(f.value) } });
      fireEvent.blur(input);
      expect(spy.calls).toEqual([f.action]);
      expect(f.read()).toBe(f.value);
    } finally {
      spy.restore();
    }
  });

  it('the shape, the add and draw buttons and Remove the room call their room actions', async () => {
    open(project());
    show();
    let spy = spyActions();
    fireEvent.click(screen.getByRole('button', { name: 'Draw the room' }));
    expect(spy.calls).toEqual(['startDrawRoom']);
    spy.restore();
    spy = spyActions();
    fireEvent.click(screen.getByRole('button', { name: 'Add the room' }));
    expect(spy.calls).toEqual(['setRoom']);
    expect(room().shape?.kind).toBe('rectangle');
    spy.restore();
    spy = spyActions();
    fireEvent.click(screen.getByRole('radio', { name: 'U-shape' }));
    expect(spy.calls).toEqual(['setRoom']);
    expect(room().shape?.kind).toBe('u-shape');
    spy.restore();
    spy = spyActions();
    fireEvent.click(screen.getByRole('button', { name: 'Edit wall 2' }));
    expect(spy.calls).toEqual(['selectRoomWall']);
    expect(st().roomWall).toBe(1);
    spy.restore();
    spy = spyActions();
    fireEvent.click(screen.getByRole('button', { name: 'Remove the room' }));
    await act(async () => {});
    const ask = useAsk.getState().ask;
    expect(ask?.message).toBe('Remove the room? The pieces stay.');
    expect(spy.calls).toEqual([]);
    await act(async () => ask!.resolve(true));
    expect(spy.calls).toEqual(['setRoom']);
    expect(st().project!.room).toBeUndefined();
    spy.restore();
  });

  it('a room size problem is shown at its field', () => {
    open(project());
    ROOMS.find((r) => r.name === 'l-shape')!.set();
    show();
    const input = screen.getByLabelText('Cut-out width') as HTMLInputElement;
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '5000' } });
    fireEvent.blur(input);
    const problem = input.getAttribute('aria-describedby');
    golden['room | l-shape cut-out wider than the room'] = {
      invalid: input.getAttribute('aria-invalid'),
      problem: problem ? document.getElementById(problem)?.textContent : null,
    };
  });
});

/** Lock states of the selected piece; each is set with its store action. */
const LOCKS: { name: string; set: (id: string) => void }[] = [
  { name: 'nothing locked', set: () => {} },
  { name: 'place locked', set: (id) => st().setLocked(id, true) },
  { name: 'size locked', set: (id) => st().setSizeLocked(id, true) },
  { name: 'turn locked', set: (id) => st().setTurnLocked(id, true) },
  { name: 'width locked', set: (id) => st().setAxisLocked(id, 'width', true) },
  { name: 'boards locked', set: (id) => st().setBoardsLocked(id, true) },
  { name: 'construction locked', set: (id) => st().setConstructionLocked(id, true) },
  {
    name: 'everything locked',
    set: (id) => {
      st().setLocked(id, true);
      st().setSizeLocked(id, true);
      st().setTurnLocked(id, true);
      st().setBoardsLocked(id, true);
      st().setConstructionLocked(id, true);
    },
  },
];

describe('the piece menu per lock state (MU-04, testing-audit 6.2)', () => {
  describe.each(WIDTHS)('at %ipx', (width) => {
    it.each(LOCKS.map((l) => [l.name, l] as const))('%s', (name, l) => {
      stubWidth(width);
      const [a] = open(project());
      act(() => {
        l.set(a);
        st().selectItem(a);
      });
      show();
      const card = screen.getByRole('region', { name: /^Selected piece: / });
      fireEvent.click(within(card).getByRole('button', { name: 'More actions' }));
      const menu = within(card).getByRole('group', { name: 'More actions' });
      const entries = within(menu)
        .getAllByRole('button')
        .map((b) => ({
          name: b.getAttribute('aria-label') ?? b.textContent,
          pressed: b.getAttribute('aria-pressed'),
          title: b.getAttribute('title'),
          disabled: (b as HTMLButtonElement).disabled,
        }));
      expect(entries.every((e) => !e.disabled)).toBe(true);
      const chip = within(card).queryByText(/^Locked: /)?.textContent ?? null;
      const lock = within(card).getByRole('button', { name: /^(Lock|Unlock)$/ });
      golden[`menu | ${name} | ${width}`] = {
        chip,
        lockButton: { name: lock.getAttribute('aria-label'), title: lock.getAttribute('title') },
        entries,
      };
    });
  });

  it('a menu entry calls its store lock action', () => {
    const [a] = open(project());
    act(() => st().selectItem(a));
    show();
    const card = screen.getByRole('region', { name: /^Selected piece: / });
    const pick = (name: string) => {
      fireEvent.click(within(card).getByRole('button', { name: 'More actions' }));
      const menu = within(card).getByRole('group', { name: 'More actions' });
      fireEvent.click(within(menu).getByRole('button', { name }));
    };
    const item = () => st().project!.items.find((i) => i.id === a)!;
    pick('Lock size');
    expect(item().sizeLocked).toBe(true);
    pick('Unlock size');
    expect(item().sizeLocked).toBeFalsy();
    pick('Lock turn');
    expect(item().turnLocked).toBe(true);
    pick('Lock Height');
    expect(item().sizeLocks).toEqual(['height']);
  });
});

afterAll(() => {
  const file = join(
    dirname(fileURLToPath(import.meta.url)),
    'fixtures/project-panel-sections.golden.json',
  );
  if (process.env.WRITE_GOLDEN) writeFileSync(file, `${JSON.stringify(golden, null, 1)}\n`);
  expect(existsSync(file), 'golden missing: run WRITE_GOLDEN=1').toBe(true);
  const want = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  expect(Object.keys(golden).sort()).toEqual(Object.keys(want).sort());
  for (const key of Object.keys(want)) expect(golden[key], key).toEqual(want[key]);
});
