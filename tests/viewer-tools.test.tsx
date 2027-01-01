// @vitest-environment jsdom
// The tool row and notes around the 3D canvas (ADR-093, ADR-146, ADR-308, G-745). The canvas itself needs WebGL, so
// R3F's `Canvas` is an empty stand-in; the buttons, keys, notes and what they change in the stores are the real ones.
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { makeItem, newProject, type Project } from '@furniture-builder/core/project';
import { rotationOf } from '@furniture-builder/core/projectMove';
import { setWallFinish, type Room } from '@furniture-builder/core/room';
import { useDesign } from '../src/store/designStore';
import { setRoomMode } from '../src/store/useRoomMode';
import { useViewStore } from '../src/store/viewStore';
import Viewer3D from '../src/viewer/Viewer3D';
import { BoardButtons } from '../src/viewer/boardView';
import { MeasureNote } from '../src/viewer/measure';

vi.mock('@react-three/fiber', async (original) => ({
  ...(await original<typeof import('@react-three/fiber')>()),
  Canvas: () => <canvas className="three-canvas" tabIndex={0} />,
}));

const st = () => useDesign.getState();
const make = (id: string) => templates.find((d) => d.id === id)!.create();
const room: Room = setWallFinish(
  {
    height: 2500,
    outline: [
      [0, 0],
      [3000, 0],
      [3000, 2000],
      [0, 2000],
    ],
    features: [],
  },
  0,
  { colour: '#aabbcc', image: { id: 'i', name: 'p.png' } },
);
function project(more: Partial<Project> = {}) {
  const p = newProject('Kitchen');
  return { ...p, items: [makeItem(p, make('wardrobe'))], ...more };
}
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const has = (name: string) => screen.queryByRole('button', { name }) !== null;
const click = (name: string) => fireEvent.click(button(name));
const pressed = (name: string) => button(name).getAttribute('aria-pressed') === 'true';

beforeEach(() => {
  setRoomMode(false);
  useViewStore.setState({ hiddenBoards: [], isolatedBoard: null, pickedBoard: null });
});
afterEach(() => {
  // Every tool that stays on is turned off again.
  for (const name of ['Move', 'Adjust wall picture', 'Move walls', 'Measure']) {
    const b = screen.queryByRole('button', { name });
    if (b?.getAttribute('aria-pressed') === 'true') fireEvent.click(b);
  }
  cleanup();
});

describe('the 3D tool row of a project', () => {
  const open = (p = project()) => act(() => st().openProject(p));

  it('Move shows Snap and Move alone, and only one of Move and Measure is on', () => {
    open();
    render(<Viewer3D />);
    expect(has('Snap')).toBe(false);
    click('Move');
    expect(pressed('Move')).toBe(true);
    expect(has('Snap') && has('Move alone')).toBe(true);
    click('Move alone');
    expect(pressed('Move alone')).toBe(true);
    click('Measure');
    expect(pressed('Measure')).toBe(true);
    expect(pressed('Move')).toBe(false);
    expect(has('Snap')).toBe(false);
    // With the note, the corner the keyboard buttons aim at.
    expect(screen.getByRole('status').textContent).toMatch(
      /^Tap the first pointBoard 1 of \d+: Left side\. Corner 1 of 8 at /,
    );
    click('Move');
    expect(pressed('Measure')).toBe(false);
    expect(pressed('Move alone')).toBe(false);
  });

  it('Room swaps the piece tools for the wall tools, one at a time', () => {
    open(project({ room }));
    render(<Viewer3D />);
    click('Room');
    expect(has('Move') || has('Select')).toBe(false);
    click('Adjust wall picture');
    expect(screen.getByText('Tap a wall with a picture to adjust it')).toBeTruthy();
    click('Move walls');
    expect(pressed('Move walls')).toBe(true);
    expect(pressed('Adjust wall picture')).toBe(false);
    expect(screen.getByText('Tap a wall to choose it, then drag it.')).toBeTruthy();
    act(() => st().selectRoomWall(1));
    expect(screen.getByText('Wall 2: length 2000 mm. Drag it to move it.')).toBeTruthy();
    expect(pressed('Solid walls')).toBe(false);
    click('Solid walls');
    expect(pressed('Solid walls')).toBe(true);
    click('Solid walls');
    click('Room');
    expect(has('Move walls')).toBe(false);
    expect(has('Move')).toBe(true);
  });

  it('R turns the selected piece while the 3D view or its tools have focus, not elsewhere', () => {
    const p = project();
    open(p);
    act(() => st().selectItem(p.items[0].id));
    const { container } = render(<Viewer3D />);
    const turned = () => rotationOf(st().project!.items[0]);
    fireEvent.keyDown(document.body, { key: 'r' });
    expect(turned()).toBe(0);
    const canvas = container.querySelector('canvas')!;
    fireEvent.keyDown(canvas, { key: 'r', ctrlKey: true });
    expect(turned()).toBe(0);
    fireEvent.keyDown(canvas, { key: 'r' });
    const once = turned();
    expect(once).not.toBe(0);
    fireEvent.keyDown(canvas, { key: 'r', repeat: true });
    expect(turned()).toBe(once);
    fireEvent.keyDown(canvas, { key: 'R', shiftKey: true });
    expect(turned()).toBe(0);
  });

  it('Move to is offered for the selected piece while Move is on', () => {
    const p = project();
    open(p);
    act(() => st().selectItem(p.items[0].id));
    render(<Viewer3D moveTo={(id) => <span>move {String(id)}</span>} />);
    expect(has('Move to…')).toBe(false);
    click('Move');
    click('Move to…');
    expect(screen.getByText(`move ${p.items[0].id}`)).toBeTruthy();
  });

  it('Select and Clearances show their state', () => {
    open();
    render(<Viewer3D />);
    click('Select');
    expect(st().multiSelect).toBe(true);
    click('Select');
    expect(st().multiSelect).toBe(false);
    const on = pressed('Clearances');
    click('Clearances');
    expect(pressed('Clearances')).toBe(!on);
    click('Clearances');
  });

  it('a locked piece gets a label; an empty project says what to do', () => {
    const p = project();
    open({ ...p, items: [{ ...p.items[0], locked: true }] });
    const view = render(<Viewer3D />);
    expect(screen.getByText('Locked')).toBeTruthy();
    view.unmount();
    open(newProject('Empty'));
    render(<Viewer3D />);
    expect(screen.getByText('Add a piece to see it in 3D.')).toBeTruthy();
    expect(has('Turn the view')).toBe(false);
  });
});

describe('turning the view by button (accessibility A7)', () => {
  it('unfolds the steps and asks the camera for each', () => {
    act(() => st().load(make('wardrobe')));
    render(<Viewer3D />);
    expect(has('Turn the view left')).toBe(false);
    click('Turn the view');
    click('Turn the view left');
    expect(useViewStore.getState().viewStep?.step).toBe('left');
    click('Zoom in');
    expect(useViewStore.getState().viewStep?.step).toBe('in');
    click('Turn the view');
    expect(has('Turn the view left')).toBe(false);
  });

  it('the quick counts float over the view, or dock in the slot the app gives', () => {
    act(() => st().load(make('wardrobe')));
    const view = render(<Viewer3D countCard={(c) => <div data-testid="card" className={c} />} />);
    expect(screen.getByTestId('card').className).toBe('in-3d');
    view.unmount();
    const dock = document.createElement('div');
    document.body.append(dock);
    render(
      <Viewer3D countDock={dock} countCard={(c) => <div data-testid="card" className={c} />} />,
    );
    expect(screen.getByTestId('card').className).toBe('in-3d docked');
    expect(dock.contains(screen.getByTestId('card'))).toBe(true);
    dock.remove();
  });
});

describe('the picked board’s buttons (G-745)', () => {
  it('hide it, show it alone, and bring every board back', () => {
    act(() => {
      st().load(make('wardrobe'));
      st().select(null);
    });
    const panels = st().model.panels;
    render(<BoardButtons panels={panels} />);
    expect(has('Hide board')).toBe(false);
    act(() => useViewStore.getState().pickBoard(panels[0].id));
    click('Hide board');
    expect(useViewStore.getState().hiddenBoards).toContain(panels[0].id);
    expect(has('Hide board')).toBe(false);
    click('Show all boards');
    expect(useViewStore.getState().hiddenBoards).toEqual([]);
    act(() => useViewStore.getState().pickBoard(panels[0].id));
    click('Show only this board');
    expect(useViewStore.getState().isolatedBoard).toBe(panels[0].id);
  });
});

it('the measure note says what to tap, then the distance along each axis', () => {
  const view = render(<MeasureNote points={[]} aimed={null} />);
  expect(view.container.textContent).toBe('Tap the first point');
  view.rerender(<MeasureNote points={[[0, 0, 0]]} aimed={null} />);
  expect(view.container.textContent).toBe('Tap the second point');
  view.rerender(
    <MeasureNote
      points={[
        [0, 0, 0],
        [300, 400, 0],
      ]}
      aimed={null}
    />,
  );
  expect(view.container.textContent).toBe('Across 300 · Up 400 · Deep 0 · Direct 500 mm');
  view.rerender(<MeasureNote points={[]} aimed="Shelf 1" />);
  expect(view.container.textContent).toBe('Tap the first pointShelf 1');
});

describe('measuring with buttons only', () => {
  const note = () => screen.getByRole('status').textContent!;
  const start = () => {
    act(() => st().openProject(project()));
    render(<Viewer3D />);
    click('Measure');
  };

  it('Next board and Previous board walk the boards, Next corner and Previous corner the corners', () => {
    start();
    expect(note()).toMatch(/Board 1 of \d+: .*Corner 1 of 8 at /);
    const boards = Number(/Board 1 of (\d+)/.exec(note())![1]);
    click('Next board');
    expect(note()).toContain(`Board 2 of ${boards}:`);
    click('Previous board');
    click('Previous board');
    expect(note()).toContain(`Board ${boards} of ${boards}:`);
    click('Next corner');
    expect(note()).toContain('Corner 2 of 8');
    click('Previous corner');
    click('Previous corner');
    expect(note()).toContain('Corner 8 of 8');
  });

  it('Use this corner takes the two points and the distance is said', () => {
    start();
    click('Use this corner');
    expect(note()).toMatch(/^Tap the second point/);
    click('Next corner');
    click('Use this corner');
    expect(note()).toMatch(/^Across \d+ · Up \d+ · Deep \d+ · Direct \d+ mm/);
  });

  it('is off while Exploded 3D is on, and says why in visible text', () => {
    act(() => st().openProject(project()));
    act(() => st().setExploded(true));
    render(<Viewer3D />);
    expect((button('Measure') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Turn off Exploded 3D to measure')).toBeTruthy();
    act(() => st().setExploded(false));
    expect((button('Measure') as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByText('Turn off Exploded 3D to measure')).toBeNull();
  });
});
