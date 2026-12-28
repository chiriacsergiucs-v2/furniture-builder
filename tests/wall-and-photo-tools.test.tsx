// @vitest-environment jsdom
// Typing the walls and editing one wall (ADR-308), straightening a wall photo with four handles (ADR-146), and the
// editor's keyboard shortcuts (ADR-051, ADR-097, ADR-160, ADR-246). Rendered alone against the real store.
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { makeItem, newProject } from '@furniture-builder/core/project';
import { DEFAULT_CORNERS } from '@furniture-builder/core/wallPicture';
import type { Pt } from '@furniture-builder/core/room';

let confirmed = true;
const asked: string[] = [];
vi.mock('../src/ui/Confirm', () => ({
  askConfirm: async (message: string) => (asked.push(message), confirmed),
}));

const { useDesign } = await import('../src/store/designStore');
const { WalkWalls, WallTools } = await import('../src/ui/RoomWalls');
const { StraightenPhoto } = await import('../src/ui/StraightenPhoto');
const { useEditorShortcuts } = await import('../src/ui/shell/useEditorShortcuts');

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
  window.PointerEvent ??= class extends MouseEvent {
    pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerType = init.pointerType ?? 'mouse';
    }
  } as unknown as typeof PointerEvent;
  Element.prototype.setPointerCapture = () => {};
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  asked.length = 0;
  confirmed = true;
});

const st = () => useDesign.getState();

/** A project with two chests. */
function open() {
  const p = newProject();
  const chest = () => templates.find((t) => t.id === 'chest')!.create();
  const a = makeItem(p, chest());
  const b = makeItem({ ...p, items: [a] }, chest());
  st().openProject({ ...p, items: [a, b] });
  return { a: a.id, b: b.id };
}
const retype = async (label: RegExp, value: string) => {
  const user = userEvent.setup();
  const input = screen.getByRole('textbox', { name: label });
  await user.clear(input);
  await user.type(input, `${value}{Enter}`);
};
const click = async (name: string) => userEvent.setup().click(screen.getByRole('button', { name }));

describe('typing the walls', () => {
  beforeEach(() => void open());

  it('shows the closing wall and makes the room as typed', async () => {
    const done = vi.fn();
    render(<WalkWalls start={{ width: 3000, depth: 2000 }} onDone={done} />);
    expect(screen.getByRole('status').textContent).toBe('Wall 4 closes the room: 2000 mm');
    await retype(/^Wall 1/, '4000');
    await retype(/^Wall 3/, '4000');
    await click('Make the room');
    expect(done).toHaveBeenCalled();
    const xs = st().project!.room!.outline.map((p) => p[0]);
    expect(Math.max(...xs) - Math.min(...xs)).toBe(4000);
  });

  it('refuses walls that cross, saying why, and never removes below three walls', async () => {
    render(<WalkWalls start={{ width: 3000, depth: 2000 }} onDone={() => {}} />);
    const remove = screen.getByRole('button', { name: 'Remove the last wall' });
    expect(remove).toHaveProperty('disabled', true);
    await click('Add a wall');
    expect(screen.getByRole('textbox', { name: /^Wall 4/ })).toBeTruthy();
    await userEvent.setup().click(screen.getAllByRole('radio', { name: 'Left' })[1]);
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Make the room' })).toHaveProperty('disabled', true);
    expect(st().project!.room).toBeUndefined();
  });

  it('Cancel makes no room', async () => {
    const done = vi.fn();
    render(<WalkWalls start={{ width: 3000, depth: 2000 }} onDone={done} />);
    await click('Cancel');
    expect(done).toHaveBeenCalled();
    expect(st().project!.room).toBeUndefined();
  });
});

describe('editing one wall', () => {
  function Tools() {
    const room = useDesign((s) => s.project!.room)!;
    return <WallTools room={room} wall={0} />;
  }
  beforeEach(() => {
    open();
    st().setRoomFromWalls([
      { length: 3000, turn: 'right' },
      { length: 2000, turn: 'right' },
      { length: 3000, turn: 'right' },
    ]);
  });
  const depth = () => {
    const z = st().project!.room!.outline.map((p) => p[1]);
    return Math.max(...z) - Math.min(...z);
  };

  it('moves it in and out by the typed amount', async () => {
    render(<Tools />);
    await click('Move in');
    expect(depth()).toBe(1900);
    await retype(/^Move by/, '300');
    await click('Move out');
    expect(depth()).toBe(2200);
  });

  it('splits it, then offers to join the two halves again', async () => {
    render(<Tools />);
    expect(screen.queryByRole('button', { name: 'Join with the next wall' })).toBeNull();
    await retype(/^Split at/, '1000');
    await click('Split the wall');
    expect(st().project!.room!.outline).toHaveLength(5);
    await click('Join with the next wall');
    expect(st().project!.room!.outline).toHaveLength(4);
  });

  it('says why a split outside the wall is refused', async () => {
    render(<Tools />);
    await retype(/^Split at/, '9000');
    await click('Split the wall');
    expect(screen.getByRole('alert').textContent).not.toBe('');
    expect(st().project!.room!.outline).toHaveLength(4);
  });
});

describe('straightening a wall photo', () => {
  type Quad = [Pt, Pt, Pt, Pt];
  const setup = (corners?: Quad) => {
    const onApply = vi.fn();
    const onClose = vi.fn();
    render(
      <StraightenPhoto
        wallName="Wall 1"
        url="blob:x"
        corners={corners}
        onApply={onApply}
        onClose={onClose}
      />,
    );
    return { onApply, onClose };
  };
  const handle = (name: string) =>
    screen.getByRole('button', { name: `${name} corner of the wall`, hidden: true });
  const press = (name: string) =>
    fireEvent.click(screen.getByRole('button', { name, hidden: true }));
  const frame = () => {
    const el = screen.getByRole('img', { name: 'Photo on Wall 1', hidden: true }).parentElement!;
    el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 }) as DOMRect;
    return el;
  };

  it('arrow keys move a handle, ten times as far with Shift, never off the photo', () => {
    const { onApply } = setup();
    const [x, y] = DEFAULT_CORNERS[0];
    fireEvent.keyDown(handle('Bottom-left'), { key: 'ArrowRight' });
    fireEvent.keyDown(handle('Bottom-left'), { key: 'ArrowUp', shiftKey: true });
    for (let i = 0; i < 100; i++)
      fireEvent.keyDown(handle('Bottom-right'), { key: 'ArrowDown', shiftKey: true });
    press('Apply');
    const q = onApply.mock.calls[0][0] as Quad;
    expect(q[0]).toEqual([x + 20, y - 200]);
    expect(q[1][1]).toBe(10000);
  });

  it('a tap on a handle then on the photo places it there', () => {
    const { onApply } = setup();
    fireEvent.click(handle('Top-left'));
    expect(handle('Top-left').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(frame(), { clientX: 30, clientY: 20 });
    expect(handle('Top-left').getAttribute('aria-pressed')).toBe('false');
    press('Apply');
    expect((onApply.mock.calls[0][0] as Quad)[3]).toEqual([3000, 2000]);
  });

  it('a drag moves a handle, a jitter does not', () => {
    const { onApply } = setup();
    frame();
    const h = handle('Top-right');
    fireEvent.pointerDown(h, { clientX: 80, clientY: 10, button: 0 });
    fireEvent.pointerMove(window, { clientX: 81, clientY: 11 });
    fireEvent.pointerUp(window);
    press('Apply');
    expect((onApply.mock.calls[0][0] as Quad)[2]).toEqual(DEFAULT_CORNERS[2]);
    fireEvent.pointerDown(h, { clientX: 80, clientY: 10, button: 0 });
    fireEvent.pointerMove(window, { clientX: 70, clientY: 15 });
    fireEvent.pointerUp(window);
    press('Apply');
    expect((onApply.mock.calls[1][0] as Quad)[2]).toEqual([7000, 1500]);
  });

  it('crossed corners cannot be applied', () => {
    setup([
      [0, 0],
      [10000, 10000],
      [10000, 0],
      [0, 10000],
    ]);
    expect(screen.getByRole('alert', { hidden: true }).textContent).toContain('cross');
    expect(screen.getByRole('button', { name: 'Apply', hidden: true })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('Reset is offered only for a straightened photo and removes it; Cancel only closes', () => {
    const { onApply, onClose } = setup(DEFAULT_CORNERS);
    press('Cancel');
    expect(onClose).toHaveBeenCalled();
    expect(onApply).not.toHaveBeenCalled();
    press('Reset');
    expect(onApply).toHaveBeenCalledWith(undefined);
    cleanup();
    setup();
    expect(screen.queryByRole('button', { name: 'Reset', hidden: true })).toBeNull();
  });
});

describe('the editor’s keyboard shortcuts', () => {
  const key = async (k: string, more: KeyboardEventInit = {}) => {
    await act(async () => {
      fireEvent.keyDown(document.body, { key: k, ...more });
    });
  };
  const ids = () => st().project!.items.map((i) => i.id);

  it('Delete asks before removing the selected piece, and a no keeps it', async () => {
    const { a, b } = open();
    renderHook(() => useEditorShortcuts('editor'));
    act(() => st().selectItem(a));
    confirmed = false;
    await key('Delete');
    expect(asked).toHaveLength(1);
    expect(ids()).toEqual([a, b]);
    confirmed = true;
    await key('Backspace');
    expect(ids()).toEqual([b]);
    await key('z', { ctrlKey: true });
    expect(ids()).toEqual([a, b]);
    await key('y', { ctrlKey: true });
    expect(ids()).toEqual([b]);
    await key('z', { ctrlKey: true });
    await key('z', { ctrlKey: true, shiftKey: true });
    expect(ids()).toEqual([b]);
  });

  it('Ctrl+A selects all; Delete then asks once for all of them; Esc lets go', async () => {
    open();
    renderHook(() => useEditorShortcuts('editor'));
    await key('a', { ctrlKey: true });
    expect(st().selectedItemIds).toHaveLength(2);
    await key('Escape');
    expect(st().selectedItemIds).toEqual([]);
    await key('a', { metaKey: true });
    await key('Delete');
    expect(asked[0]).toBe('Remove these 2 pieces from this project? Undo brings them back.');
    expect(ids()).toEqual([]);
  });

  it('Ctrl+D duplicates one piece or the selected block, once per press', async () => {
    const { a } = open();
    renderHook(() => useEditorShortcuts('editor'));
    act(() => st().selectItem(a));
    await key('d', { ctrlKey: true });
    expect(ids()).toHaveLength(3);
    await key('d', { ctrlKey: true, repeat: true });
    expect(ids()).toHaveLength(3);
    await key('a', { ctrlKey: true });
    await key('d', { ctrlKey: true });
    expect(ids()).toHaveLength(6);
  });

  it('nothing edits the project from another page or while typing in a field', async () => {
    const { a, b } = open();
    renderHook(() => useEditorShortcuts('projects'));
    act(() => st().selectItem(a));
    await key('Delete');
    await key('d', { ctrlKey: true });
    cleanup();
    renderHook(() => useEditorShortcuts('editor'));
    const field = document.body.appendChild(document.createElement('input'));
    await act(async () => {
      fireEvent.keyDown(field, { key: 'Delete' });
    });
    field.remove();
    expect(asked).toEqual([]);
    expect(ids()).toEqual([a, b]);
  });
});
