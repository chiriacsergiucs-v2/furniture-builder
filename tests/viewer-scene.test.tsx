// @vitest-environment jsdom
// The 3D view's scene parts (ADR-014) on a real React Three Fiber root: only the WebGL renderer is a stand-in and no
// frame is drawn, so what is checked is what stands in the scene graph and what a tap on it does.
import 'fake-indexeddb/auto';
import { createRoot, extend, flushSync, type RootState } from '@react-three/fiber';
import { act, cleanup, render } from '@testing-library/react';
import * as THREE from 'three';
import { Color, Mesh, PerspectiveCamera, Vector3, type MeshStandardMaterial } from 'three';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { templates } from '@furniture-builder/core/design';
import { makeModelItem } from '@furniture-builder/core/model3d';
import { makeItem, newProject, type Project } from '@furniture-builder/core/project';
import { setWallFinish, type Room } from '@furniture-builder/core/room';
import { useDesign } from '../src/store/designStore';
import { useViewStore } from '../src/store/viewStore';
import { captureStill, getStage, hasStill, SHADOW_CATCHER } from '../src/viewer/renderBridge';
import { setOrbiting } from '../src/viewer/orbiting';
import { SELECT } from '../src/viewer/panelResources';
import {
  Fit,
  KeyLight,
  OrbitQuality,
  Panels,
  RoomWalls,
  SeamLines,
  ShadowCatcher,
  Stage,
  ZoneBoxes,
  CountsAnchor,
  DragNote,
  HeightHandle,
  HeightNote,
  ModelItems,
  ResizeNote,
  LockAnchors,
} from '../src/viewer/Viewer3D';
import { HIGHLIGHT } from '../src/viewer/sceneGeometry';

const png = 'data:image/png;base64,AAAA';
function fakeGl(canvas: HTMLCanvasElement) {
  let ratio = 2;
  return {
    domElement: canvas,
    render: vi.fn(),
    setSize: () => {},
    setPixelRatio: (v: number) => (ratio = v),
    getPixelRatio: () => ratio,
    shadowMap: { autoUpdate: true, needsUpdate: false, enabled: false, type: 0 },
    xr: { isPresenting: false, addEventListener: () => {}, removeEventListener: () => {} },
    info: { autoReset: true, reset: () => {} },
  };
}

beforeAll(() => {
  extend(THREE as never);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

const roots: ReturnType<typeof createRoot>[] = [];
afterEach(async () => {
  for (const r of roots.splice(0)) await act(async () => r.unmount());
  cleanup();
  vi.useRealTimers();
});

async function mount(node: ReactNode) {
  const canvas = document.createElement('canvas');
  document.body.append(canvas);
  const gl = fakeGl(canvas);
  const camera = new PerspectiveCamera(32, 800 / 600, 0.01, 100);
  camera.position.set(0, 1, 5);
  const root = createRoot(canvas);
  roots.push(root);
  await act(async () => {
    await root.configure({
      gl: gl as never,
      camera,
      frameloop: 'never',
      size: { width: 800, height: 600, top: 0, left: 0 },
      dpr: 2,
    });
  });
  let store!: { getState: () => RootState };
  const render = async (n: ReactNode) => {
    await act(async () => {
      flushSync(() => {
        store = root.render(n);
      });
    });
  };
  await render(node);
  return {
    gl,
    camera,
    render,
    state: () => store.getState(),
    /** Runs the frame callbacks the parts subscribed. */
    frame: () => {
      const s = store.getState();
      for (const sub of [...s.internal.subscribers]) sub.ref.current(s, 0.016);
    },
  };
}
type Scene3 = Awaited<ReturnType<typeof mount>>;
const all = <T,>(s: Scene3, pick: (o: THREE.Object3D) => boolean): T[] => {
  const out: THREE.Object3D[] = [];
  s.state().scene.traverse((o) => {
    if (pick(o)) out.push(o);
  });
  return out as T[];
};
type Board = Mesh<THREE.BufferGeometry, MeshStandardMaterial> & {
  __r3f: { props: Record<string, ((e: unknown) => void) | undefined> };
};
/** The boards: meshes that take a tap. */
const boards = (s: Scene3) =>
  all<Board>(s, (o) => o instanceof Mesh && !!(o as Board).__r3f?.props.onClick);
const tap = (b: Board, more: Record<string, unknown> = {}) =>
  act(async () =>
    b.__r3f.props.onClick!({
      stopPropagation: () => {},
      point: b.getWorldPosition(new Vector3()),
      nativeEvent: {},
      ...more,
    }),
  );

const st = () => useDesign.getState();
const make = (id: string) => templates.find((d) => d.id === id)!.create();
async function loadWardrobe() {
  await act(async () => {
    st().load(make('wardrobe'));
    st().select(undefined);
  });
}

beforeEach(() => {
  useViewStore.setState({ hiddenBoards: [], isolatedBoard: null, pickedBoard: null });
});

describe('the boards of the model', () => {
  const panels = () => st().model.panels;

  it('one board per panel, where the model puts it', async () => {
    await loadWardrobe();
    const s = await mount(<Panels panels={panels()} realistic={false} plain={false} />);
    expect(boards(s)).toHaveLength(panels().length);
    const side = panels()[0];
    const at = boards(s)[0].position;
    expect(at.x).toBeCloseTo((side.box.x + side.box.w / 2) / 1000);
    expect(at.y).toBeCloseTo((side.box.y + side.box.h / 2) / 1000);
    expect(at.z).toBeCloseTo((side.box.z + side.box.d / 2) / 1000);
  });

  it('hidden fronts and hidden or isolated boards are left out; a rendered picture keeps every board', async () => {
    await loadWardrobe();
    const ids = panels().map((p) => p.id);
    const s = await mount(<Panels panels={panels()} realistic={false} plain={false} />);
    await act(async () => useViewStore.getState().hideBoard(ids[0]));
    expect(boards(s)).toHaveLength(ids.length - 1);
    await act(async () => useViewStore.getState().isolateBoard(ids[1]));
    expect(boards(s)).toHaveLength(1);
    await s.render(<Panels panels={panels()} realistic plain />);
    expect(boards(s)).toHaveLength(ids.length);
    await s.render(<Panels panels={panels()} realistic={false} plain={false} />);
    await act(async () => useViewStore.getState().showAllBoards());
    await act(async () => st().setShowFronts(false));
    expect(boards(s).length).toBeLessThan(ids.length);
    await act(async () => st().setShowFronts(true));
  });

  it('a highlighted part takes the highlight colour; the whole piece selected tints every board', async () => {
    await loadWardrobe();
    const s = await mount(<Panels panels={panels()} realistic={false} plain={false} />);
    const colours = () => boards(s).map((b) => `#${b.material.color.getHexString()}`);
    const before = colours();
    await act(async () => useDesign.setState({ highlight: [panels()[0].id] }));
    expect(colours()[0]).toBe(`#${new Color(HIGHLIGHT).getHexString()}`);
    expect(colours()[1]).toBe(before[1]);
    await act(async () => {
      useDesign.setState({ highlight: [] });
      st().select(null);
    });
    expect(colours()).toEqual(before);
    expect(before).not.toContain(`#${new Color(SELECT).getHexString()}`);
  });

  it('a tap picks the board and selects the piece; in Measure mode it gives a corner and selects nothing', async () => {
    await loadWardrobe();
    const s = await mount(<Panels panels={panels()} realistic={false} plain={false} />);
    await tap(boards(s)[0]);
    expect(useViewStore.getState().pickedBoard).toBe(panels()[0].id);
    expect(st().selectedId).toBeNull();

    await act(async () => st().select(undefined));
    useViewStore.setState({ pickedBoard: null });
    const corner = vi.fn();
    await s.render(<Panels panels={panels()} realistic={false} plain={false} onMeasure={corner} />);
    const b = panels()[0].box;
    await tap(boards(s)[0], { point: new Vector3(b.x / 1000, b.y / 1000, b.z / 1000) });
    expect(corner).toHaveBeenCalledWith([b.x, b.y, b.z]);
    expect(st().selectedId).toBeUndefined();
    expect(useViewStore.getState().pickedBoard).toBeNull();
  });
});

describe('a project', () => {
  const project = (locked = false) => {
    let p: Project = newProject('Kitchen');
    for (let i = 0; i < 2; i++) {
      const item = makeItem(p, make('wardrobe'));
      p = {
        ...p,
        items: [
          ...p.items,
          { ...item, locked: locked || undefined, position: { x: i * 1200, y: 0, z: 0 } },
        ],
      };
    }
    return p;
  };
  const open = (p: Project) => act(async () => st().openProject(p));

  it('a tap selects its piece; Ctrl adds the other one', async () => {
    const p = project();
    await open(p);
    const panels = st().projectModel!.model.panels;
    const s = await mount(<Panels panels={panels} realistic={false} plain={false} />);
    const of = (id: string) => boards(s)[panels.findIndex((x) => x.nodeId.startsWith(`${id}:`))];
    await tap(of(p.items[0].id));
    expect(st().selectedItemIds).toEqual([p.items[0].id]);
    await tap(of(p.items[1].id), { nativeEvent: { ctrlKey: true } });
    expect(st().selectedItemIds).toEqual([p.items[0].id, p.items[1].id]);
  });

  it('seams between connected pieces are counted for the view, and dropped on leaving', async () => {
    await open(project());
    await act(async () => st().selectItems(st().project!.items.map((i) => i.id)));
    const s = await mount(<SeamLines color="#000000" />);
    expect(useViewStore.getState().seams).toBe(0);
    expect(all(s, (o) => o instanceof Mesh)).toHaveLength(0);
    await s.render(null);
    expect(useViewStore.getState().seams).toBeNull();
  });

  it('clearance zones are drawn for every zone with a size', async () => {
    await open(project());
    const s = await mount(<ZoneBoxes />);
    const zones = st().projectModel!.zones ?? [];
    expect(all(s, (o) => o instanceof Mesh)).toHaveLength(
      zones.filter((z) => z.box.w > 0 && z.box.h > 0 && z.box.d > 0).length,
    );
  });

  it('a lock label sits on its piece, and hides when the piece is behind the camera', async () => {
    await open(project(true));
    const pieces = st().projectModel!.pieces;
    const badges = new Map(pieces.map((pc) => [pc.item.id, document.createElement('span')]));
    const s = await mount(<LockAnchors pieces={pieces} badges={{ current: badges }} />);
    s.camera.position.set(1, 1, 8);
    s.camera.updateMatrixWorld(true);
    s.frame();
    const el = badges.get(pieces[0].item.id)!;
    expect(el.style.visibility).toBe('visible');
    expect(el.style.transform).toMatch(/^translate\(-?\d+px, -?\d+px\)$/);
    s.camera.position.set(1, 1, -8);
    s.camera.lookAt(1, 1, -20);
    s.camera.updateMatrixWorld(true);
    s.frame();
    expect(el.style.visibility).toBe('hidden');
  });
});

describe('the quick-count card’s anchor (ADR-085)', () => {
  it('follows the selection on screen and is taken away with none', async () => {
    await loadWardrobe();
    await act(async () => st().select(null));
    const place = vi.fn();
    const s = await mount(<CountsAnchor place={place} inProject={false} />);
    s.camera.position.set(0.6, 1, 8);
    s.camera.updateMatrixWorld(true);
    s.frame();
    const at = place.mock.lastCall![0];
    expect(at.x).toBeGreaterThan(0);
    expect(at.x).toBeLessThan(800);
    await act(async () => st().select(undefined));
    s.frame();
    expect(place).toHaveBeenLastCalledWith(null);
  });
});

describe('the camera (Fit)', () => {
  const bounds = { x: 0, y: 0, z: 0, w: 1200, h: 2000, d: 600 };
  const centre = new Vector3(0.6, 1, 0.3);

  it('frames the piece, and the turn and zoom buttons move only the camera round it', async () => {
    useViewStore.setState({ viewStep: null });
    const s = await mount(<Fit bounds={bounds} />);
    const camera = s.state().camera;
    const dist = () => camera.position.distanceTo(centre);
    const framed = camera.position.clone();
    // The whole bounding sphere fits the narrower field of view.
    expect(dist()).toBeGreaterThan(0.5 * Math.hypot(1.2, 2, 0.6));
    const d0 = dist();
    await act(async () => useViewStore.getState().turnView('in'));
    expect(dist()).toBeCloseTo(d0 * 0.8, 5);
    await act(async () => useViewStore.getState().turnView('out'));
    expect(dist()).toBeCloseTo(d0, 5);
    const x = camera.position.x;
    await act(async () => useViewStore.getState().turnView('right'));
    expect(camera.position.x).not.toBeCloseTo(x, 3);
    expect(dist()).toBeCloseTo(d0, 5);
    const y = camera.position.y;
    await act(async () => useViewStore.getState().turnView('up'));
    expect(camera.position.y).toBeGreaterThan(y);
    await act(async () => useViewStore.getState().requestFit());
    expect(camera.position.distanceTo(framed)).toBeLessThan(1e-6);
  });
});

describe('the renderer around the scene', () => {
  it('Stage hands the scene to the render and takes a still while the view is open', async () => {
    const s = await mount(<Stage />);
    s.gl.domElement.toDataURL = () => png;
    expect(getStage()?.scene).toBe(s.state().scene);
    expect(captureStill()).toBe(png);
    expect(s.gl.render).toHaveBeenCalledWith(s.state().scene, s.state().camera);
    s.gl.domElement.toDataURL = () => 'data:,';
    expect(captureStill()).toBeNull();
    await s.render(null);
    expect(getStage()).toBeNull();
    expect(hasStill()).toBe(false);
  });

  it('while the view turns the shadow map is not redrawn; it is again afterwards', async () => {
    const s = await mount(<OrbitQuality />);
    await act(async () => setOrbiting(true));
    expect(s.gl.shadowMap.autoUpdate).toBe(false);
    s.frame();
    await act(async () => setOrbiting(false));
    expect(s.gl.shadowMap.autoUpdate).toBe(true);
    expect(s.gl.shadowMap.needsUpdate).toBe(true);
    expect(s.gl.getPixelRatio()).toBe(2);
  });

  it('the sun is aimed at the middle of what is shown, over a shadow floor', async () => {
    const box = { x: 0, y: 0, z: 0, w: 2000, h: 1000, d: 600 };
    const s = await mount(
      <>
        <KeyLight bounds={box} />
        <ShadowCatcher bounds={box} />
      </>,
    );
    const sun = all<THREE.DirectionalLight>(s, (o) => o instanceof THREE.DirectionalLight)[0];
    expect(sun.target.position.toArray()).toEqual([1, 0.5, 0.3]);
    expect(sun.target.parent).toBe(s.state().scene);
    const floor = s.state().scene.getObjectByName(SHADOW_CATCHER) as Mesh;
    expect(floor.position.toArray()).toEqual([1, -0.0005, 0.3]);
  });
});

describe('the room (ADR-058, ADR-145)', () => {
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
  const painted = () => setWallFinish(room, 0, { colour: '#aa0000' });
  const walls = (s: Scene3) =>
    all<Board>(s, (o) => o instanceof Mesh && (o as Mesh).geometry.type === 'PlaneGeometry');

  it('draws a face per wall in its colour, and nothing is picked while no tool is on', async () => {
    await act(async () => st().openProject({ ...newProject('Room'), room: painted() }));
    const s = await mount(<RoomWalls adjusting={false} snapOn={false} />);
    const faces = walls(s);
    expect(faces).toHaveLength(4);
    expect(faces.map((f) => `#${f.material.color.getHexString()}`)).toContain('#aa0000');
    expect(faces.every((f) => !f.__r3f.props.onPointerDown)).toBe(true);
  });

  it('with Move walls on, a press chooses the wall and only seen from inside the room', async () => {
    await act(async () => st().openProject({ ...newProject('Room'), room }));
    const s = await mount(<RoomWalls adjusting={false} movingWalls snapOn={false} />);
    const face = walls(s)[0];
    const down = vi.fn();
    await act(async () =>
      face.__r3f.props.onPointerDown!({ stopPropagation: down, nativeEvent: {} }),
    );
    expect(down).toHaveBeenCalled();
    expect(st().roomWall).not.toBeNull();
    face.updateMatrixWorld(true);
    const inward = new Vector3(0, 0, 1).applyQuaternion(face.quaternion);
    const hitsFrom = (side: number) => {
      const from = face.position.clone().addScaledVector(inward, side);
      const ray = new THREE.Raycaster(from, inward.clone().multiplyScalar(-side));
      const hits: THREE.Intersection[] = [];
      face.raycast(ray, hits);
      return hits.length;
    };
    face.material.side = THREE.DoubleSide;
    expect(hitsFrom(1)).toBeGreaterThan(0);
    expect(hitsFrom(-1)).toBe(0);
    await act(async () => st().selectRoomWall(null));
  });
});

describe('display-only models in the scene (ADR-076, ADR-102)', () => {
  const vase = () =>
    makeModelItem('m1', { id: 'gone', name: 'Vase', size: { w: 400, h: 500, d: 300 } }, 0);
  const groups = (s: Scene3) =>
    all<Board>(
      s,
      (o) => o instanceof THREE.Group && !!(o as unknown as Board).__r3f?.props.onClick,
    );

  it('a model that is not on this device is a box of its size; a tap selects it, not while measuring', async () => {
    await act(async () => st().openProject({ ...newProject('P'), models: [vase()] }));
    const node = (measuring: boolean) => (
      <ModelItems plain={false} moving={false} snapOn={false} measuring={measuring} />
    );
    const s = await mount(node(true));
    const box = all<Mesh<THREE.BoxGeometry>>(s, (o) => o instanceof Mesh)[0];
    expect(box.geometry.parameters).toMatchObject({ width: 0.4, height: 0.5, depth: 0.3 });
    await tap(groups(s)[0]);
    expect(st().selectedItemId).toBeNull();
    await s.render(node(false));
    await tap(groups(s)[0]);
    expect(st().selectedItemId).toBe('m1');
  });
});

describe('the height handle and the notes of a drag (ADR-122, ADR-093)', () => {
  const hung = async () => {
    const p = newProject('P');
    const item = makeItem(p, make('wall-cabinet'));
    await act(async () =>
      st().openProject({ ...p, items: [{ ...item, placement: { kind: 'wall', height: 1400 } }] }),
    );
    return item.id;
  };

  it('stands on the top of a wall unit only', async () => {
    const id = await hung();
    const s = await mount(<HeightHandle id={id} />);
    const button = await vi.waitFor(() => {
      const b = document.querySelector('button[aria-label="Change height"]');
      expect(b).toBeTruthy();
      return b;
    });
    expect(button!.textContent).toBe('↕');
    await s.render(<HeightHandle id="nothing" />);
    await vi.waitFor(() =>
      expect(document.querySelector('button[aria-label="Change height"]')).toBeNull(),
    );
  });

  it('a drag note is silent with no drag and nothing to say, else it says why nothing moved', () => {
    act(() => useDesign.setState({ notice: null }));
    const view = render(
      <>
        <DragNote snapOn />
        <HeightNote />
        <ResizeNote />
      </>,
    );
    expect(view.container.textContent).toBe('');
    act(() => useDesign.setState({ notice: 'This piece is locked.' }));
    expect(view.container.textContent).toBe('This piece is locked.');
  });
});
