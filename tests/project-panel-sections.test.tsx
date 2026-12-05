// @vitest-environment jsdom
// MU-04 (AUD-020, AUD-027): characterization of `ProjectPanel` in `src/ui/Project.tsx`, pinned before the editor is
// split (RC-01, RC-02). It pins what the code does today, not what it should do:
// - the panel for no selection, one piece, several pieces, a group and a locked piece (headings, folds, fields and
//   buttons in document order, against a committed list);
// - the piece menu (More actions) for each lock state, with the title each entry states as its reason, and the notes
//   the Position group gives for a locked piece;
// - the room field -> room action table (`setRoom`, `startDrawRoom`).
// Rendered directly with a preset store, at 1280 and 390 px.
import 'fake-indexeddb/auto';
import { act, cleanup, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { templates } from '../src/core/design';
import { makeItem, newProject } from '../src/core/project';
import type { Project } from '../src/core/project';
import { useDesign } from '../src/store/designStore';
import { useUi } from '../src/store/uiStore';
import { ProjectPanel } from '../src/ui/Project';

const WIDTHS = [1280, 390] as const;

function stubWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  window.matchMedia = ((q: string) => {
    const max = /max-width:\s*(\d+)px/.exec(q);
    const min = /min-width:\s*(\d+)px/.exec(q);
    const ok =
      (!!max || !!min) && (!max || width <= Number(max[1])) && (!min || width >= Number(min[1]));
    return {
      matches: ok,
      media: q,
      addEventListener() {},
      removeEventListener() {},
    } as never;
  }) as never;
}

afterEach(cleanup);
beforeEach(() => {
  useDesign.setState(REAL);
  useUi.setState({ pinnedId: null, pinnedDesignId: null, hoverId: undefined, groupOpen: {} });
});

const st = () => useDesign.getState();
/** The store's own actions, put back before each test (a test replaces some of them with spies). */
const REAL = { setRoom: st().setRoom, startDrawRoom: st().startDrawRoom };

/** The accessible name of a control: aria-label, label[for], a wrapping label or its text. */
function nameOf(e: Element): string {
  const al = e.getAttribute('aria-label');
  if (al) return al;
  const by = e.getAttribute('aria-labelledby');
  if (by)
    return by
      .split(/\s+/)
      .map((i) => document.getElementById(i)?.textContent?.trim() ?? '')
      .join(' ');
  if (e.id) {
    const l = Array.from(document.querySelectorAll('label')).find((x) => x.htmlFor === e.id);
    if (l) return l.textContent!.trim();
  }
  const wrap = e.closest('label');
  if (wrap) return wrap.textContent!.trim();
  return e.textContent?.trim() ?? '';
}

/** The stepper, info and bind buttons repeat on every field; the field itself is listed. */
const NOISE = /^(Decrease|Increase|About|Bind) /;

/** Headings, folds, fields and buttons in document order, one line each; a pressed or disabled state is appended. */
function outline(root: Element): string {
  const lines: string[] = [];
  for (const e of Array.from(
    root.querySelectorAll('h1,h2,h3,h4,h5,h6,summary,input,select,textarea,button,[role=note]'),
  )) {
    const tag = e.tagName.toLowerCase();
    if (tag === 'button' && NOISE.test(nameOf(e))) continue;
    const kind = /^h\d$/.test(tag)
      ? tag
      : tag === 'input'
        ? (e as HTMLInputElement).type
        : e.getAttribute('role') === 'note'
          ? 'note'
          : tag;
    const pressed = e.getAttribute('aria-pressed');
    const off = (e as HTMLButtonElement).disabled ? ' [disabled]' : '';
    lines.push(`${kind}: ${nameOf(e)}${off}${pressed ? ` pressed=${pressed}` : ''}`);
  }
  return lines.join('\n');
}

/** The piece menu's entries: name, the state it shows and the title it gives as its reason. */
function menuLines(menu: Element): string {
  return Array.from(menu.querySelectorAll('button'))
    .map((b) => {
      const title = b.getAttribute('title');
      const pressed = b.getAttribute('aria-pressed');
      return `${nameOf(b)}${pressed ? ` pressed=${pressed}` : ''}${title ? ` (${title})` : ''}`;
    })
    .join('\n');
}

const ROOM = {
  height: 2500,
  features: [],
  outline: [
    [0, 0],
    [4000, 0],
    [4000, 3000],
    [0, 3000],
  ] as [number, number][],
};

/** A project with a sideboard, a base cabinet and a wall cabinet, and nothing selected. */
function open(room = false): Project & { ids: string[] } {
  const p = newProject('Panel');
  const items = ['sideboard', 'base-door', 'wall-cabinet'].map((id) =>
    makeItem(p, templates.find((x) => x.id === id)!.create()),
  );
  const project = { ...p, items, ...(room ? { room: structuredClone(ROOM) } : {}) };
  act(() => st().openProject(project));
  return { ...project, ids: items.map((i) => i.id) };
}

const panel = () => <ProjectPanel mode="compose" onAdd={() => {}} />;

type Lock = 'unlocked' | 'place' | 'size' | 'turn' | 'boards' | 'construction' | 'width';
const LOCKS: Lock[] = ['unlocked', 'place', 'size', 'turn', 'boards', 'construction', 'width'];

function lockPiece(id: string, lock: Lock) {
  act(() => {
    if (lock === 'place') st().setLocked(id, true);
    if (lock === 'size') st().setSizeLocked(id, true);
    if (lock === 'turn') st().setTurnLocked(id, true);
    if (lock === 'boards') st().setBoardsLocked(id, true);
    if (lock === 'construction') st().setConstructionLocked(id, true);
    if (lock === 'width') st().setAxisLocked(id, 'width', true);
  });
}

/** The panel in each state of the selection. */
async function panelStates(width: number): Promise<Record<string, string>> {
  stubWidth(width);
  const user = userEvent.setup();
  const out: Record<string, string> = {};
  const show = (key: string) => {
    const { container, unmount } = render(panel());
    out[key] = outline(container);
    unmount();
  };
  const p = open();
  const [a, b, c] = p.ids;
  show('none');
  act(() => st().selectItem(a));
  show('one piece');
  act(() => st().selectItems([a, b]));
  show('several pieces');
  act(() => {
    st().groupSelection();
  });
  show('a group');
  act(() => {
    st().selectItem(null);
    st().selectItem(c);
  });
  lockPiece(c, 'place');
  show('a locked piece');
  act(() => st().selectItem(null));
  act(() => st().setRoom(structuredClone(ROOM)));
  show('room, nothing selected');
  // The piece menu, per lock state.
  for (const lock of LOCKS) {
    const q = open();
    act(() => st().selectItem(q.ids[1]));
    lockPiece(q.ids[1], lock);
    const { container, unmount, getByLabelText } = render(panel());
    await user.click(getByLabelText('More actions'));
    out[`menu, ${lock}`] = menuLines(container.querySelector('.piece-menu')!);
    out[`notes, ${lock}`] = Array.from(container.querySelectorAll('[role=note]'))
      .map((n) => n.textContent)
      .join('\n');
    unmount();
  }
  // Configure mode.
  act(() => st().selectItem(null));
  const { container, unmount } = render(<ProjectPanel mode="configure" onAdd={() => {}} />);
  out['configure'] = outline(container);
  unmount();
  return out;
}

/** The committed list at 1280 px; each key is a state of the panel. */
const EXPECTED: Record<string, string> = {
  none: `
h2: Project
h3: Pieces
checkbox: Select
button: Add a piece
button: Sideboard1600 × 800 × 468 mm pressed=false
button: Base cabinet600 × 720 × 578 mm pressed=false
button: Wall cabinet800 × 720 × 338 mm pressed=false
button: Add the room
button: Draw the room
button: Type the walls
file: 3D model file for the room
button: Import room from 3D model
h4: Plan picture
file: Add a plan picture
summary: History
button: Edit history
button: Save a version
h2: Edit history
button: Close
`,
  'one piece': `
h2: Project
h3: Pieces
checkbox: Select
button: Add a piece
button: All pieces (3)
button: Previous piece
button: Next piece
h3: Sideboard
button: Lock pressed=false
button: More actions
h2: Save to catalog
button: Close
text: Width
text: Height
text: Depth
button: Edit this piece
button: Duplicate
button: Add a linked copy
button: Turn 90° anticlockwise about its centre
button: Turn 90° clockwise about its centre
button: Mirror
button: Size, boards and construction
summary: Structure
button: Fewer vertical dividers
button: More vertical dividers
button: Fewer horizontal dividers [disabled]
button: More horizontal dividers
h2: Size, boards and construction: Sideboard
button: Close
button: Done
summary: Position
checkbox: Against the wall [disabled]
button: Floor
button: Wall
button: On a piece
button: Anywhere
text: From left
text: From back
summary: 11 more are off
summary: More: clearance, merge
h4: Clearance
button: None
button: Front
button: Back
button: Left
button: Right
checkbox: Assembled lying down
button: Guidance: standing a piece up
h4: Merge
button: Add the room
button: Draw the room
button: Type the walls
file: 3D model file for the room
button: Import room from 3D model
h4: Plan picture
file: Add a plan picture
summary: History
button: Edit history
button: Save a version
h2: Edit history
button: Close
`,
  'several pieces': `
h2: Project
h3: Pieces
checkbox: Select
button: Add a piece
button: Sideboard1600 × 800 × 468 mm pressed=true
button: Base cabinet600 × 720 × 578 mm pressed=true
button: Wall cabinet800 × 720 × 338 mm pressed=false
button: Duplicate
button: Turn the selection 90° anticlockwise about its centre
button: Turn the selection 90° clockwise about its centre
button: Mirror the selection left to right
button: Group
button: Delete
button: Clear selection
button: Align left
button: Align centre
button: Align right
button: Align back
button: Align front
button: Align top
button: Align bottom
summary: 11 more are off
checkbox: Common top [disabled]
checkbox: Common bottom [disabled]
checkbox: Shared sides [disabled]
checkbox: Connected [disabled]
h3: Sideboard
button: Lock pressed=false
button: More actions
h2: Save to catalog
button: Close
text: Width
text: Height
text: Depth
button: Edit this piece
button: Duplicate
button: Add a linked copy
button: Turn 90° anticlockwise about its centre
button: Turn 90° clockwise about its centre
button: Mirror
summary: Position
checkbox: Against the wall [disabled]
button: Floor
button: Wall
button: On a piece
button: Anywhere
text: From left
text: From back
summary: 11 more are off
summary: More: clearance, merge
h4: Clearance
button: None
button: Front
button: Back
button: Left
button: Right
checkbox: Assembled lying down
button: Guidance: standing a piece up
h4: Merge
button: Add the room
button: Draw the room
button: Type the walls
file: 3D model file for the room
button: Import room from 3D model
h4: Plan picture
file: Add a plan picture
summary: History
button: Edit history
button: Save a version
h2: Edit history
button: Close
`,
  'a group': `
h2: Project
h3: Pieces
checkbox: Select
button: Add a piece
button: Sideboard1600 × 800 × 468 mm pressed=true
button: Base cabinet600 × 720 × 578 mm pressed=true
button: Wall cabinet800 × 720 × 338 mm pressed=false
text: Group name
button: Duplicate
button: Turn the selection 90° anticlockwise about its centre
button: Turn the selection 90° clockwise about its centre
button: Mirror the selection left to right
button: Ungroup
button: Delete
button: Clear selection
button: Align left
button: Align centre
button: Align right
button: Align back
button: Align front
button: Align top
button: Align bottom
summary: 11 more are off
checkbox: Common top [disabled]
checkbox: Common bottom [disabled]
checkbox: Shared sides [disabled]
checkbox: Connected [disabled]
text: Width
text: Height
text: Depth
button: Proportionally
button: Equally
h3: Sideboard
button: Lock pressed=false
button: More actions
h2: Save to catalog
button: Close
text: Width
text: Height
text: Depth
button: Edit this piece
button: Duplicate
button: Add a linked copy
button: Turn 90° anticlockwise about its centre
button: Turn 90° clockwise about its centre
button: Mirror
summary: Position
checkbox: Against the wall [disabled]
button: Floor
button: Wall
button: On a piece
button: Anywhere
text: From left
text: From back
summary: 11 more are off
summary: More: clearance, merge
h4: Clearance
button: None
button: Front
button: Back
button: Left
button: Right
checkbox: Assembled lying down
button: Guidance: standing a piece up
h4: Merge
button: Group 12 pieces pressed=true
button: Ungroup Group 1
button: Add the room
button: Draw the room
button: Type the walls
file: 3D model file for the room
button: Import room from 3D model
h4: Plan picture
file: Add a plan picture
summary: History
button: Edit history
button: Save a version
h2: Edit history
button: Close
button: As opened
button: Group 2 piecesNow
`,
  'a locked piece': `
h2: Project
h3: Pieces
checkbox: Select
button: Add a piece
button: All pieces (3)
button: Previous piece
button: Next piece
h3: Wall cabinetLocked: place
button: Unlock pressed=true
button: More actions
h2: Save to catalog
button: Close
text: Width
text: Height
text: Depth
button: Edit this piece
button: Duplicate
button: Add a linked copy
button: Turn 90° anticlockwise about its centre
button: Turn 90° clockwise about its centre
button: Mirror
button: Size, boards and construction
summary: Structure
button: Fewer vertical dividers [disabled]
button: More vertical dividers
button: Fewer horizontal dividers [disabled]
button: More horizontal dividers
button: Fewer shelves
button: More shelves
button: Fewer doors
button: More doors [disabled]
h2: Size, boards and construction: Wall cabinet
button: Close
button: Done
summary: Position
checkbox: Against the wall [disabled]
note: Locked — unlock to move. It stays 0 mm from the left and 0 mm from the back, front faces you; turn, place and gap are off until it is unlocked. Its size and boards can still be changed.
summary: 11 more are off
summary: More: clearance, merge
h4: Clearance
button: None
button: Front
button: Back
button: Left
button: Right
h4: Merge
button: Group 12 pieces pressed=false
button: Ungroup Group 1
button: Add the room
button: Draw the room
button: Type the walls
file: 3D model file for the room
button: Import room from 3D model
h4: Plan picture
file: Add a plan picture
summary: History
button: Edit history
button: Save a version
h2: Edit history
button: Close
button: As opened
button: Group 2 pieces
button: Lock Wall cabinetNow
`,
  'room, nothing selected': `
h2: Project
h3: Pieces
checkbox: Select
button: Add a piece
button: Sideboard1600 × 800 × 468 mm pressed=false
button: Base cabinet600 × 720 × 578 mm pressed=false
button: Wall cabinet800 × 720 × 338 mm pressed=false
button: Group 12 pieces pressed=false
button: Ungroup Group 1
summary: RoomDrawn wall by wall · 2500 mm high4 walls · 0 items
button: Use a ready shape instead
text: Room height
h4: Walls
text: Wall 1
button: Edit wall 1 pressed=false
select: Wall 1 background
text: Wall 2
button: Edit wall 2 pressed=false
select: Wall 2 background
text: Wall 3
button: Edit wall 3 pressed=false
select: Wall 3 background
text: Wall 4
button: Edit wall 4 pressed=false
select: Wall 4 background
select: Floor background
button: Draw the room again
button: Type the walls
h4: Doors, windows, obstacles, pipes and outlets
button: Add door
button: Add window
button: Add obstacle
button: Add pipe
button: Add outlet
button: Remove the room
h4: Plan picture
file: Add a plan picture
summary: History
button: Edit history
button: Save a version
h2: Edit history
button: Close
button: As opened
button: Group 2 pieces
button: Lock Wall cabinet
button: Change the roomNow
`,
  'menu, unlocked': `
Open in the piece editor
Rename…
Replace…
Save to catalog
Lock size pressed=false (Keep its width, height and depth: nothing resizes it)
Lock turn pressed=false (Keep its turn: nothing turns or mirrors it; it still moves)
Lock boards pressed=false (Keep the boards and edge bands of this piece as they are)
Lock construction pressed=false (Keep how this piece is built as it is)
Lock Width pressed=false (Keep this one size; the other two still change)
Lock Height pressed=false (Keep this one size; the other two still change)
Lock Depth pressed=false (Keep this one size; the other two still change)
Remove from project
`,
  'notes, unlocked': `

`,
  'menu, place': `
Open in the piece editor
Rename…
Replace…
Save to catalog
Lock size pressed=false (Keep its width, height and depth: nothing resizes it)
Lock turn pressed=false (Keep its turn: nothing turns or mirrors it; it still moves)
Lock boards pressed=false (Keep the boards and edge bands of this piece as they are)
Lock construction pressed=false (Keep how this piece is built as it is)
Lock Width pressed=false (Keep this one size; the other two still change)
Lock Height pressed=false (Keep this one size; the other two still change)
Lock Depth pressed=false (Keep this one size; the other two still change)
Remove from project
`,
  'notes, place': `
Locked — unlock to move. It stays 0 mm from the left and 0 mm from the back, front faces you; turn, place and gap are off until it is unlocked. Its size and boards can still be changed.
`,
  'menu, size': `
Open in the piece editor
Rename…
Replace…
Save to catalog
Unlock size pressed=true (Let the piece be resized again)
Lock turn pressed=false (Keep its turn: nothing turns or mirrors it; it still moves)
Lock boards pressed=false (Keep the boards and edge bands of this piece as they are)
Lock construction pressed=false (Keep how this piece is built as it is)
Remove from project
`,
  'notes, size': `
Size locked — unlock to change
`,
  'menu, turn': `
Open in the piece editor
Rename…
Replace…
Save to catalog
Lock size pressed=false (Keep its width, height and depth: nothing resizes it)
Unlock turn pressed=true (Let the piece be turned again)
Lock boards pressed=false (Keep the boards and edge bands of this piece as they are)
Lock construction pressed=false (Keep how this piece is built as it is)
Lock Width pressed=false (Keep this one size; the other two still change)
Lock Height pressed=false (Keep this one size; the other two still change)
Lock Depth pressed=false (Keep this one size; the other two still change)
Remove from project
`,
  'notes, turn': `

`,
  'menu, boards': `
Open in the piece editor
Rename…
Replace…
Save to catalog
Lock size pressed=false (Keep its width, height and depth: nothing resizes it)
Lock turn pressed=false (Keep its turn: nothing turns or mirrors it; it still moves)
Unlock boards pressed=true (Keep the boards and edge bands of this piece as they are)
Lock construction pressed=false (Keep how this piece is built as it is)
Lock Width pressed=false (Keep this one size; the other two still change)
Lock Height pressed=false (Keep this one size; the other two still change)
Lock Depth pressed=false (Keep this one size; the other two still change)
Remove from project
`,
  'notes, boards': `

`,
  'menu, construction': `
Open in the piece editor
Rename…
Replace…
Save to catalog
Lock size pressed=false (Keep its width, height and depth: nothing resizes it)
Lock turn pressed=false (Keep its turn: nothing turns or mirrors it; it still moves)
Lock boards pressed=false (Keep the boards and edge bands of this piece as they are)
Unlock construction pressed=true (Keep how this piece is built as it is)
Lock Width pressed=false (Keep this one size; the other two still change)
Lock Height pressed=false (Keep this one size; the other two still change)
Lock Depth pressed=false (Keep this one size; the other two still change)
Remove from project
`,
  'notes, construction': `

`,
  'menu, width': `
Open in the piece editor
Rename…
Replace…
Save to catalog
Lock size pressed=false (Keep its width, height and depth: nothing resizes it)
Lock turn pressed=false (Keep its turn: nothing turns or mirrors it; it still moves)
Lock boards pressed=false (Keep the boards and edge bands of this piece as they are)
Lock construction pressed=false (Keep how this piece is built as it is)
Unlock Width pressed=true (Let this size change again)
Lock Height pressed=false (Keep this one size; the other two still change)
Lock Depth pressed=false (Keep this one size; the other two still change)
Remove from project
`,
  'notes, width': `
width locked — unlock to change
`,
  configure: `
button: Add worktop over…
button: Add trim…
button: Handles for this run…
button: Add sink…
button: Add hob…
text: Scribe allowance for fillers
button: Suggest run parts
h3: Project settings
select: Handle
select: Front overlay
checkbox: Same plinth height for every piece
h3: Variables
text: New variable
text: Value or formula
button: Add variable
h3: Definition lists
button: Add list
summary: Fasteners
text: Saw cut (kerf) for this project
button: Save as project template
`,
};

/**
 * The phone panel (the canvas editor is on by default) is the 1280 px list without its folds, except where a closed
 * fold holds fields the desktop does not render until it opens: Settings shows the fasteners block flat there.
 */
const PHONE_ONLY: Record<string, string> = {
  configure: `
button: Add worktop over…
button: Add trim…
button: Handles for this run…
button: Add sink…
button: Add hob…
text: Scribe allowance for fillers
button: Suggest run parts
h3: Project settings
select: Handle
select: Front overlay
checkbox: Same plinth height for every piece
h3: Variables
text: New variable
text: Value or formula
button: Add variable
h3: Definition lists
button: Add list
text: Carcass joint: your fastener
text: Carcass joint: how many per joint
text: From each end (mm)
text: Shelf pin: your fastener
text: Shelf pin: how many per pin
text: Back fixing: your fastener
text: Back fixing: how many per back
text: In from each edge (mm)
text: Largest spacing (mm)
text: Hanging point: your fastener
text: Hanging point: how many per bracket
text: Worktop fixing: your fastener
text: Worktop fixing: how many per worktop
text: Foot: your fastener
text: Foot: how many per piece on a plinth
text: Saw cut (kerf) for this project
button: Save as project template
`,
};

describe.each(WIDTHS)('ProjectPanel sections at %i px', (width) => {
  it('matches the committed list for every state', async () => {
    const got = await panelStates(width);
    expect(Object.keys(got)).toEqual(Object.keys(EXPECTED));
    for (const key of Object.keys(EXPECTED)) {
      const want = EXPECTED[key].replace(/^\n|\n$/g, '');
      const expected =
        width === 1280
          ? want
          : PHONE_ONLY[key]
            ? PHONE_ONLY[key].replace(/^\n|\n$/g, '')
            : want
                .split('\n')
                .filter((l) => !l.startsWith('summary: '))
                .join('\n');
      expect(got[key], key).toBe(expected);
    }
  });
});

// ---- room field -> room action ------------------------------------------------------------------------------------

function spyRoom() {
  const fn = vi.fn(REAL.setRoom);
  act(() => useDesign.setState({ setRoom: fn }));
  return fn;
}

describe.each(WIDTHS)('ProjectPanel room field -> room action at %i px', (width) => {
  it('Add the room calls setRoom with a rectangle room', async () => {
    stubWidth(width);
    open();
    const fn = spyRoom();
    const user = userEvent.setup();
    const { getByRole } = render(panel());
    await user.click(getByRole('button', { name: 'Add the room' }));
    expect(fn).toHaveBeenCalledTimes(1);
    const room = fn.mock.calls[0][0]!;
    expect(room.shape?.kind).toBe('rectangle');
    expect(room.outline).toHaveLength(4);
    expect(room.features).toEqual([]);
  });

  it('Draw the room calls startDrawRoom and not setRoom', async () => {
    stubWidth(width);
    open();
    const fn = spyRoom();
    const draw = vi.fn(REAL.startDrawRoom);
    act(() => useDesign.setState({ startDrawRoom: draw }));
    const user = userEvent.setup();
    const { getByRole } = render(panel());
    await user.click(getByRole('button', { name: 'Draw the room' }));
    expect(draw).toHaveBeenCalledTimes(1);
    expect(fn).not.toHaveBeenCalled();
  });

  const FIELDS: {
    label: string;
    typed: string;
    check: (r: NonNullable<Project['room']>) => void;
  }[] = [
    { label: 'Room height', typed: '2700', check: (r) => expect(r.height).toBe(2700) },
    {
      label: 'Room width',
      typed: '5000',
      check: (r) => {
        expect(r.shape?.sizes.width).toBe(5000);
        expect(Math.max(...r.outline.map((q) => q[0]))).toBe(5000);
      },
    },
    {
      label: 'Room depth',
      typed: '3500',
      check: (r) => {
        expect(r.shape?.sizes.depth).toBe(3500);
        expect(Math.max(...r.outline.map((q) => q[1]))).toBe(3500);
      },
    },
  ];
  it.each(FIELDS)(
    '$label calls setRoom once with the changed room',
    async ({ label, typed, check }) => {
      stubWidth(width);
      open();
      const user = userEvent.setup();
      const first = render(panel());
      await user.click(first.getByRole('button', { name: 'Add the room' }));
      first.unmount();
      const fn = spyRoom();
      const { getByLabelText } = render(panel());
      const field = getByLabelText(label, { selector: 'input' });
      await user.clear(field);
      await user.type(field, typed);
      await user.tab();
      expect(fn).toHaveBeenCalledTimes(1);
      check(fn.mock.calls[0][0]!);
    },
  );

  it('a wall length field calls setRoom with a room whose outline changed', async () => {
    stubWidth(width);
    open(true);
    const fn = spyRoom();
    const before = JSON.stringify(ROOM.outline);
    const user = userEvent.setup();
    const { getByLabelText } = render(panel());
    const field = getByLabelText('Wall 1', { selector: 'input' });
    await user.clear(field);
    await user.type(field, '4500');
    await user.tab();
    expect(fn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(fn.mock.calls[0][0]!.outline)).not.toBe(before);
  });
});
