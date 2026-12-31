// @vitest-environment jsdom
// The 3D view's pointer drags (walls ADR-308, wall pictures ADR-146, height ADR-122, model resize ADR-102, pieces
// ADR-093) without WebGL: only R3F's `useThree` is stood in, over a real three camera and a 1000 × 1000 px canvas, and
// the pointer is driven by window events. Seen from 10 m with a 90° lens, 1 px on the target plane is 20 mm.
import 'fake-indexeddb/auto';
import { act, cleanup, renderHook } from '@testing-library/react';
import { PerspectiveCamera } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { makeModelItem } from '@furniture-builder/core/model3d';
import { makeItem, newProject, type Project } from '@furniture-builder/core/project';
import { setWallFinish, type Room } from '@furniture-builder/core/room';
import { useDesign } from '../src/store/designStore';
import { useHeightDrag, useHeightPreview } from '../src/viewer/heightDrag';
import { useModelResize, useResizePreview } from '../src/viewer/modelResize';
import { useGhost, useMoveMode, usePieceDrag } from '../src/viewer/pieceDrag';
import { useMoveWalls, useWallDrag, useWallLive, useWallRefusal } from '../src/viewer/wallDrag';
import {
  setPictureFit,
  useAdjustMode,
  useAdjustWall,
  usePictureDrag,
  usePicturePreview,
} from '../src/viewer/wallPictureDrag';

const three = vi.hoisted(() => ({ state: null as unknown }));
vi.mock('@react-three/fiber', () => ({
  useThree: (sel?: (s: unknown) => unknown) => (sel ? sel(three.state) : three.state),
}));

const controls = { enabled: true };
/** The canvas fills the client area 0..1000 both ways. */
const canvas = {
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 1000 }),
};
function lookAt(from: [number, number, number], to: [number, number, number], up = [0, 1, 0]) {
  const camera = new PerspectiveCamera(90, 1, 0.01, 100);
  camera.up.set(up[0], up[1], up[2]);
  camera.position.set(...from);
  camera.lookAt(...to);
  camera.updateMatrixWorld(true);
  const state = { camera, gl: { domElement: canvas }, get: () => ({ controls }) };
  three.state = state;
}
/** Straight down on the floor: client (500, 500) is the room's (0, 0), x to the right, z downwards. */
const fromAbove = () => lookAt([0, 10, 0], [0, 0, 0], [0, 0, -1]);
/** Straight at the back wall (z = 0): client (500, 500) is x 1500 mm, y 1260 mm. */
const atBackWall = () => lookAt([1.5, 1.26, 10], [1.5, 1.26, 0]);

const send = (type: string, x: number, y: number, more: PointerEventInit = {}) =>
  act(() => {
    window.dispatchEvent(
      new PointerEvent(type, {
        pointerId: 1,
        pointerType: 'mouse',
        clientX: x,
        clientY: y,
        bubbles: true,
        cancelable: true,
        ...more,
      }),
    );
  });
const key = (k: string, type = 'keydown') =>
  act(() => {
    window.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }));
  });
const press = (x: number, y: number, more: Record<string, unknown> = {}) => ({
  clientX: x,
  clientY: y,
  pointerId: 1,
  pointerType: 'mouse',
  button: 0,
  altKey: false,
  preventDefault: vi.fn(),
  stopPropagation: vi.fn(),
  ...more,
});

const st = () => useDesign.getState();
const project = () => st().project!;
const room: Room = {
  height: 2500,
  outline: [
    [0, 0],
    [3000, 0],
    [3000, 2000],
    [0, 2000],
  ],
  features: [],
};
function open(p: Partial<Project> = {}) {
  act(() => st().openProject({ ...newProject('Room'), ...p }));
}

beforeEach(() => {
  controls.enabled = true;
  fromAbove();
});
afterEach(() => {
  // Ends any drag still listening.
  cleanup();
});

describe('dragging a room wall (useWallDrag, ADR-308)', () => {
  const hook = () => {
    open({ room });
    return renderHook(() => ({ drag: useWallDrag(), live: useWallLive() }));
  };
  const depth = () => Math.max(...project().room!.outline.map((p) => p[1]));
  const back = () => Math.min(...project().room!.outline.map((p) => p[1]));

  it('moves the wall along its inward normal in 10 mm steps, one undo step, with the camera held', () => {
    const h = hook();
    act(() => void expect(h.result.current.drag(press(500, 500), 0)).toBe(true));
    expect(controls.enabled).toBe(false);
    expect(h.result.current.live).toEqual({ wall: 0, by: 0, len: 3000, why: null });
    // 10.3 px down = 206 mm into the room, snapped to 210.
    send('pointermove', 500, 510.3);
    expect(h.result.current.live?.by).toBe(210);
    expect(back()).toBe(210);
    send('pointermove', 500, 525);
    expect(back()).toBe(500);
    send('pointerup', 500, 525);
    expect(controls.enabled).toBe(true);
    expect(h.result.current.live).toBeNull();
    expect(depth()).toBe(2000);
    act(() => st().undoProject());
    expect(back()).toBe(0);
  });

  it('takes whole millimetres while Alt is held', () => {
    const h = hook();
    act(() => void h.result.current.drag(press(500, 500, { altKey: true }), 0));
    send('pointermove', 500, 510.3);
    expect(back()).toBe(206);
    key('Alt', 'keyup');
    expect(back()).toBe(210);
    key('Alt');
    expect(back()).toBe(206);
  });

  it('Escape and a second finger put the wall back; the press of a shaky tap moves nothing', () => {
    const h = hook();
    act(() => void h.result.current.drag(press(500, 500), 0));
    send('pointermove', 500, 525);
    expect(back()).toBe(500);
    key('Escape');
    expect(back()).toBe(0);
    expect(controls.enabled).toBe(true);
    send('pointermove', 500, 540);
    expect(back()).toBe(0);

    act(() => void h.result.current.drag(press(500, 500), 0));
    send('pointermove', 500, 525);
    send('pointerdown', 100, 100, { pointerId: 2 });
    expect(back()).toBe(0);

    act(() => void h.result.current.drag(press(500, 500), 0));
    send('pointermove', 501, 502);
    send('pointerup', 501, 502);
    expect(back()).toBe(0);
    expect(h.result.current.live).toBeNull();
  });

  it('a cancelled pointer puts the wall back; other pointers are ignored', () => {
    const h = hook();
    act(() => void h.result.current.drag(press(500, 500), 0));
    send('pointermove', 500, 600, { pointerId: 9 });
    expect(back()).toBe(0);
    send('pointermove', 500, 525);
    send('pointercancel', 500, 525, { pointerId: 9 });
    expect(back()).toBe(500);
    send('pointercancel', 500, 525);
    expect(back()).toBe(0);
  });

  it('refuses a right button, a second drag and a project without a room', () => {
    const h = hook();
    expect(h.result.current.drag(press(500, 500, { button: 2 }), 0)).toBe(false);
    act(() => void h.result.current.drag(press(500, 500), 0));
    expect(h.result.current.drag(press(500, 500), 0)).toBe(false);
    key('Escape');
    open({ room: undefined });
    expect(h.result.current.drag(press(500, 500), 0)).toBe(false);
  });

  it('switching Move walls off forgets the chosen wall', () => {
    open({ room });
    const h = renderHook(() => useMoveWalls());
    act(() => h.result.current[1](true));
    act(() => st().selectRoomWall(2));
    expect(h.result.current[0]).toBe(true);
    act(() => h.result.current[1](false));
    expect(h.result.current[0]).toBe(false);
    expect(st().roomWall).toBeNull();
  });
});

describe('the refusal of a released wall drag', () => {
  /** Wall 0 pulled 500 mm in, past a door that starts 100 mm along the next wall, then released. */
  const refused = () => {
    open({
      room: {
        ...room,
        features: [
          {
            id: 'd',
            kind: 'door',
            wall: 1,
            from: 100,
            width: 800,
            sill: 0,
            height: 2000,
            depth: 0,
            label: 'Door',
          },
        ],
      },
    });
    const h = renderHook(() => ({
      drag: useWallDrag(),
      mode: useMoveWalls(),
      why: useWallRefusal(),
    }));
    act(() => h.result.current.mode[1](true));
    act(() => st().selectRoomWall(0));
    act(() => void h.result.current.drag(press(500, 500), 0));
    send('pointermove', 500, 525);
    send('pointerup', 500, 525);
    expect(h.result.current.why).toBeTruthy();
    return h;
  };

  it('stays through an unrelated notice and is cleared by choosing another wall', () => {
    const h = refused();
    const why = h.result.current.why;
    act(() => useDesign.setState({ notice: 'Something else.' }));
    expect(h.result.current.why).toBe(why);
    act(() => st().selectRoomWall(1));
    expect(h.result.current.why).toBeNull();
  });

  it('is cleared by switching Move walls off', () => {
    const h = refused();
    act(() => h.result.current.mode[1](false));
    expect(h.result.current.why).toBeNull();
  });
});

describe('dragging a wall picture (usePictureDrag, ADR-146)', () => {
  const fit = { x: 500, y: 500, w: 1000, h: 800 };
  const withPicture = () =>
    setWallFinish(room, 0, { colour: '#aabbcc', image: { id: 'i', name: 'p.png', fit } });
  const saved = () => project().room!.walls![0].image!.fit;
  const hook = (snap = false) => {
    atBackWall();
    open({ room: withPicture() });
    return renderHook(
      (on: boolean) => ({ drag: usePictureDrag(on), preview: usePicturePreview() }),
      { initialProps: snap },
    );
  };

  it('previews the move and commits it once on release', () => {
    const h = hook();
    act(() => void expect(h.result.current.drag(press(500, 500), 0, 'move')).toBe(true));
    send('pointermove', 510, 495);
    // 200 mm right, 100 mm up.
    expect(h.result.current.preview).toEqual({ wall: 0, rect: { ...fit, x: 700, y: 600 } });
    expect(saved()).toEqual(fit);
    send('pointerup', 510, 495);
    expect(saved()).toEqual({ ...fit, x: 700, y: 600 });
    expect(h.result.current.preview).toBeNull();
    expect(controls.enabled).toBe(true);
    act(() => st().undoProject());
    expect(saved()).toEqual(fit);
  });

  it('stretches by a handle, snapping to the wall end unless Alt is held', () => {
    const h = hook(true);
    act(() => void h.result.current.drag(press(500, 500), 0, 'e'));
    // The right edge goes from 1500 to 2980: within reach of the 3000 mm wall end.
    send('pointermove', 574, 500);
    expect(h.result.current.preview!.rect.w).toBe(2500);
    send('pointermove', 574, 500, { altKey: true });
    expect(h.result.current.preview!.rect.w).toBe(2480);
    key('Alt', 'keyup');
    expect(h.result.current.preview!.rect.w).toBe(2500);
    send('pointerup', 574, 500);
    expect(saved()).toEqual({ ...fit, w: 2500 });
  });

  it('a tap commits nothing; Escape, a second finger and a cancelled pointer drop the drag', () => {
    const h = hook();
    const past = st().projectPast.length;
    act(() => void h.result.current.drag(press(500, 500), 0, 'move'));
    send('pointerup', 501, 500);
    expect(st().projectPast.length).toBe(past);
    for (const drop of [
      () => key('Escape'),
      () => send('pointerdown', 10, 10, { pointerId: 2 }),
      () => send('pointercancel', 520, 500),
    ]) {
      act(() => void h.result.current.drag(press(500, 500), 0, 'move'));
      send('pointermove', 520, 500);
      expect(h.result.current.preview).not.toBeNull();
      drop();
      expect(h.result.current.preview).toBeNull();
      send('pointerup', 520, 500);
    }
    expect(saved()).toEqual(fit);
  });

  it('refuses a wall with no picture and a right button', () => {
    const h = hook();
    expect(h.result.current.drag(press(500, 500), 1, 'move')).toBe(false);
    expect(h.result.current.drag(press(500, 500, { button: 2 }), 0, 'move')).toBe(false);
  });

  it('Fill wall drops the fit; adjust mode off forgets the chosen wall', () => {
    hook();
    act(() => setPictureFit(0, null));
    expect(saved()).toBeUndefined();
    expect(project().room!.walls![0].image!.id).toBe('i');
    act(() => setPictureFit(2, fit));
    expect(project().room!.walls).toHaveLength(1);

    const mode = renderHook(() => ({ mode: useAdjustMode(), wall: useAdjustWall() }));
    act(() => {
      mode.result.current.mode[1](true);
      mode.result.current.wall[1](2);
    });
    expect(mode.result.current.wall[0]).toBe(2);
    act(() => mode.result.current.mode[1](false));
    expect(mode.result.current.mode[0]).toBe(false);
    expect(mode.result.current.wall[0]).toBeNull();
  });
});

describe('dragging along an axis (height ADR-122, model resize ADR-102)', () => {
  const front = () => lookAt([0, 0, 10], [0, 0, 0]);
  const hung = () => {
    const made = newProject('P');
    const item = makeItem(made, templates.find((d) => d.id === 'wall-cabinet')!.create());
    open({ items: [{ ...item, placement: { kind: 'wall', height: 1400 } }] });
    return item.id;
  };
  const height = () => (project().items[0].placement as { height: number }).height;

  it('lifts a wall unit: the preview follows, the release commits once', () => {
    front();
    const id = hung();
    const h = renderHook(() => ({ drag: useHeightDrag(), preview: useHeightPreview() }));
    act(() => h.result.current.drag(press(500, 500) as never, id, 1400, [0, 0, 0]));
    send('pointermove', 500, 490, { altKey: true });
    expect(h.result.current.preview).toMatchObject({ id, height: 1600, hint: null });
    expect(height()).toBe(1400);
    send('pointerup', 500, 490);
    expect(height()).toBe(1600);
    expect(h.result.current.preview).toBeNull();
  });

  it('a tap, Escape, a second finger and a cancelled pointer leave the height alone', () => {
    front();
    const id = hung();
    const h = renderHook(() => ({ drag: useHeightDrag(), preview: useHeightPreview() }));
    const start = () =>
      act(() => h.result.current.drag(press(500, 500) as never, id, 1400, [0, 0, 0]));
    start();
    send('pointerup', 500, 501);
    for (const drop of [
      () => key('Escape'),
      () => send('pointerdown', 10, 10, { pointerId: 2 }),
      () => send('pointercancel', 500, 470),
    ]) {
      start();
      send('pointermove', 500, 470);
      expect(h.result.current.preview).not.toBeNull();
      drop();
      expect(h.result.current.preview).toBeNull();
      send('pointerup', 500, 470);
    }
    expect(height()).toBe(1400);
  });

  it('resizes a model along the handle’s axis and saves the size on release', () => {
    front();
    const item = makeModelItem(
      'm1',
      { id: 's1', name: 'Vase', size: { w: 400, h: 500, d: 300 } },
      0,
    );
    open({ models: [item] });
    const h = renderHook(() => ({ drag: useModelResize(), preview: useResizePreview() }));
    act(() => h.result.current.drag(press(500, 500) as never, item, 'x', [0, 0, 0]));
    send('pointermove', 505, 500);
    expect(h.result.current.preview?.size.w).toBe(500);
    send('pointerup', 505, 500);
    expect(project().models![0].size.w).toBe(500);
    expect(h.result.current.preview).toBeNull();
  });

  it('does not start with the right mouse button', () => {
    front();
    const id = hung();
    const h = renderHook(() => ({ drag: useHeightDrag(), preview: useHeightPreview() }));
    const e = press(500, 500, { button: 2 });
    act(() => h.result.current.drag(e as never, id, 1400, [0, 0, 0]));
    send('pointermove', 500, 400);
    expect(h.result.current.preview).toBeNull();
    expect(e.preventDefault).not.toHaveBeenCalled();
  });
});

describe('dragging a piece in 3D (usePieceDrag, ADR-093)', () => {
  const setup = (count = 1) => {
    let p = newProject('P');
    for (let i = 0; i < count; i++) {
      const item = makeItem(p, templates.find((d) => d.id === 'wardrobe')!.create());
      p = { ...p, items: [...p.items, { ...item, position: { x: i * 1500, y: 0, z: 0 } }] };
    }
    open({ items: p.items });
    act(() => st().selectItem(null));
    const h = renderHook((on: boolean) => ({ drag: usePieceDrag(on, false), ghost: useGhost() }), {
      initialProps: true,
    });
    return { h, ids: p.items.map((i) => i.id) };
  };
  const pos = (i = 0) => project().items[i].position;
  const event = (x: number, y: number, more: Record<string, unknown> = {}) => {
    const native = press(x, y, more);
    return { nativeEvent: native, point: { y: 0 }, stopPropagation: vi.fn() } as never;
  };

  it('selects the pressed piece, shows where it lands and moves it on release', () => {
    const { h, ids } = setup();
    act(() => h.result.current.drag.press(event(500, 500), ids[0]));
    expect(st().selectedItemId).toBe(ids[0]);
    expect(controls.enabled).toBe(false);
    send('pointermove', 525, 510);
    expect(h.result.current.ghost).toMatchObject({ id: ids[0], snapping: false });
    expect(h.result.current.ghost!.target.position).toMatchObject({ x: 500, z: 200 });
    send('pointerup', 525, 510);
    expect(pos()).toMatchObject({ x: 500, z: 200 });
    expect(h.result.current.ghost).toBeNull();
    expect(controls.enabled).toBe(true);
    // The click that ends the move is swallowed once.
    expect(h.result.current.drag.clicked()).toBe(true);
    expect(h.result.current.drag.clicked()).toBe(false);
  });

  it('Escape drops the drag; a second finger holds the camera until the first lifts', () => {
    const { h, ids } = setup();
    act(() => h.result.current.drag.press(event(500, 500), ids[0]));
    send('pointermove', 525, 500);
    key('Escape');
    expect(h.result.current.ghost).toBeNull();
    send('pointerup', 525, 500);
    expect(pos()).toMatchObject({ x: 0, z: 0 });

    act(() => h.result.current.drag.press(event(500, 500), ids[0]));
    send('pointermove', 525, 500);
    send('pointerdown', 100, 100, { pointerId: 2 });
    expect(h.result.current.ghost).toBeNull();
    expect(controls.enabled).toBe(false);
    send('pointerup', 525, 500);
    expect(controls.enabled).toBe(true);
    expect(pos()).toMatchObject({ x: 0, z: 0 });

    act(() => h.result.current.drag.press(event(500, 500), ids[0]));
    send('pointercancel', 500, 500);
    expect(controls.enabled).toBe(true);
  });

  it('a locked piece gets a hint instead of a ghost target and stays put', () => {
    const { h, ids } = setup();
    act(() => st().updateProject((p) => ({ ...p, items: [{ ...p.items[0], locked: true }] })));
    act(() => h.result.current.drag.press(event(500, 500), ids[0]));
    send('pointermove', 525, 500);
    expect(h.result.current.ghost?.blocked).toBeTruthy();
    send('pointerup', 525, 500);
    expect(pos()).toMatchObject({ x: 0, z: 0 });
  });

  it('moves a whole selection together', () => {
    const { h, ids } = setup(2);
    act(() => st().selectItems(ids));
    act(() => h.result.current.drag.press(event(500, 500), ids[0]));
    expect(st().selectedItemIds).toEqual(ids);
    send('pointermove', 510, 500);
    send('pointerup', 510, 500);
    expect(pos(0).x).toBe(200);
    expect(pos(1).x).toBe(1700);
  });

  const wardrobeWidth = () => {
    setup();
    const { w } = st().projectModel!.pieces[0].bounds;
    cleanup();
    return w;
  };

  const selectionWithSnap = (xs: number[], picked: number) => {
    const { ids } = setup(xs.length);
    cleanup();
    act(() =>
      st().updateProject((p) => ({
        ...p,
        items: p.items.map((it, i) => ({ ...it, position: { x: xs[i], y: 0, z: 0 } })),
      })),
    );
    act(() => st().selectItems(ids.slice(0, picked)));
    return { h: renderHook(() => ({ drag: usePieceDrag(true, true), ghost: useGhost() })), ids };
  };

  it('drops a selection where the ghost snapped', () => {
    const w = wardrobeWidth();
    // The third piece leaves 30 mm to the second one once that is dragged 1000 mm right.
    const { h, ids } = selectionWithSnap([0, 1500, 1500 + w + 1030], 2);
    act(() => h.result.current.drag.press(event(500, 500), ids[1]));
    send('pointermove', 550, 500);
    expect(h.result.current.ghost!.target.position.x).toBe(2530);
    send('pointerup', 550, 500);
    expect(pos(1).x).toBe(2530);
    expect(pos(0).x).toBe(1030);
  });

  it('does not snap a selection to its own pieces, and steps by 10 mm without a snap', () => {
    const w = wardrobeWidth();
    const { h, ids } = selectionWithSnap([0, w + 500], 2);
    act(() => h.result.current.drag.press(event(500, 500), ids[1]));
    // 480 mm left: 20 mm from the other selected piece, which moves along.
    send('pointermove', 476, 500);
    expect(h.result.current.ghost!.target.position.x).toBe(w + 20);
    send('pointerup', 476, 500);
    expect(pos(1).x).toBe(w + 20);
    expect(pos(0).x).toBe(-480);

    act(() => h.result.current.drag.press(event(500, 500), ids[1]));
    send('pointermove', 510.3, 500, { altKey: true });
    send('pointerup', 510.3, 500, { altKey: true });
    expect(pos(1).x).toBe(w + 20 + 210);
  });

  it('a finger on another piece than the selected one moves nothing', () => {
    const { h, ids } = setup(2);
    act(() => st().selectItem(ids[0]));
    act(() => h.result.current.drag.press(event(500, 500, { pointerType: 'touch' }), ids[1]));
    send('pointermove', 525, 500, { pointerType: 'touch' });
    send('pointerup', 525, 500, { pointerType: 'touch' });
    expect(pos(1).x).toBe(1500);
    expect(st().selectedItemId).toBe(ids[0]);
  });

  it('a finger tap selects on release, and a finger past the view’s edge stops at it', () => {
    const { h, ids } = setup();
    const touch = { pointerType: 'touch' };
    act(() => h.result.current.drag.press(event(500, 500, touch), ids[0]));
    expect(st().selectedItemId).toBeNull();
    send('pointerup', 500, 500, touch);
    expect(st().selectedItemId).toBe(ids[0]);

    act(() => h.result.current.drag.press(event(500, 500, touch), ids[0]));
    send('pointermove', 5000, 500, touch);
    // The right edge of the view is 10 m from the middle.
    expect(h.result.current.ghost!.target.position.x).toBe(10000);
  });

  it('drags a display-only model as it does a piece', () => {
    const item = makeModelItem(
      'm1',
      { id: 's1', name: 'Vase', size: { w: 400, h: 500, d: 300 } },
      0,
    );
    open({ models: [item] });
    const h = renderHook(() => ({ drag: usePieceDrag(true, false), ghost: useGhost() }));
    const before = { ...project().models![0].position };
    act(() => h.result.current.drag.press(event(500, 500), 'm1'));
    send('pointermove', 525, 500);
    expect(h.result.current.ghost).toMatchObject({ id: 'm1', model: true });
    send('pointerup', 525, 500);
    expect(project().models![0].position.x).toBe(before.x + 500);
  });

  it('does nothing while Move is off, with the right button, or on a part that is not a piece', () => {
    const { h, ids } = setup();
    const part = event(500, 500);
    act(() => h.result.current.drag.press(part, 'worktop-1'));
    expect((part as { stopPropagation: () => void }).stopPropagation).toHaveBeenCalled();
    act(() => h.result.current.drag.press(event(500, 500, { button: 2 }), ids[0]));
    h.rerender(false);
    act(() => h.result.current.drag.press(event(500, 500), ids[0]));
    send('pointermove', 600, 500);
    send('pointerup', 600, 500);
    expect(pos()).toMatchObject({ x: 0, z: 0 });
    expect(st().selectedItemId).toBeNull();
  });

  it('the Move switch is kept outside the view', () => {
    const first = renderHook(() => useMoveMode());
    act(() => first.result.current[1](true));
    first.unmount();
    const again = renderHook(() => useMoveMode());
    expect(again.result.current[0]).toBe(true);
    act(() => again.result.current[1](false));
    expect(again.result.current[0]).toBe(false);
  });
});
