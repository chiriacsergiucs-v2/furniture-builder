// @vitest-environment jsdom
// ADR-322: fingers on the 2D drawings. The handlers `startGestures` puts on the document are driven with plain event
// objects (a browser's own `isTrusted` cannot be faked on a real event); the drawing is an SVG 500 px square showing
// 2000 mm each way, so 1 px is 4 mm. The feel on a phone is checked by tools/android/find-it.mjs.
import 'fake-indexeddb/auto';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { makeItem, newProject } from '@furniture-builder/core/project';
import { useAway } from '../src/android/away';
import { drawingAt, edges, shownDrawing, under } from '../src/android/drawing';
import { panBy, startGestures, zoomBy } from '../src/android/gestures';
import { useDesign } from '../src/store/designStore';
import { useTouchShell } from '../src/store/touchShell';

const phone = vi.hoisted(() => ({ haptics: [] as string[] }));
vi.mock('../src/android/first', () => ({
  device: { haptic: (kind: string) => phone.haptics.push(kind) },
}));

type Handler = (e: unknown) => void;
const on: Record<string, Handler> = {};
beforeAll(() => {
  const spy = vi
    .spyOn(document, 'addEventListener')
    .mockImplementation((type, f) => void (on[type] = f as Handler));
  startGestures();
  spy.mockRestore();
  // jsdom has no DOMPoint: the drawing's screen matrix below maps it itself.
  vi.stubGlobal(
    'DOMPoint',
    class {
      constructor(
        public x = 0,
        public y = 0,
      ) {}
      matrixTransform(m: (p: { x: number; y: number }) => { x: number; y: number }) {
        return m(this);
      }
    },
  );
});

const st = () => useDesign.getState();
const shell = () => useTouchShell.getState();
let svg: SVGSVGElement;
let piece: Element;
let cancelled: number;
let clock = 1000;

/** A drawing of `key`; a point `px` on screen is `base + 4 * px` mm in it. */
function drawing(key: string, top = -2000) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.dataset.drawing = key;
  s.dataset.base = `0 ${top} 2000 2000`;
  s.getBoundingClientRect = () => ({ left: 0, top: 0, width: 500, height: 500 }) as DOMRect;
  s.getScreenCTM = () =>
    ({
      a: 0.25,
      inverse: () => (p: { x: number; y: number }) => ({ x: p.x * 4, y: top + p.y * 4 }),
    }) as never;
  s.getClientRects = () => [{}] as never;
  document.body.append(s);
  return s;
}
const part = (parent: Element, attrs: Record<string, string> = {}) => {
  const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  for (const [k, v] of Object.entries(attrs)) r.setAttribute(k, v);
  parent.append(r);
  return r;
};

function touch(type: string, points: [number, number][], target: Element = piece) {
  clock += 10;
  const e = {
    type,
    target,
    timeStamp: clock,
    cancelable: true,
    preventDefault: vi.fn(),
    touches: points.map(([clientX, clientY]) => ({ clientX, clientY, target })),
  };
  on[type](e);
  return e;
}
function pointer(type: string, more: Record<string, unknown> = {}) {
  const e = {
    type,
    target: piece,
    isTrusted: true,
    pointerType: 'touch',
    isPrimary: true,
    pointerId: 7,
    clientX: 100,
    clientY: 100,
    cancelable: true,
    preventDefault: vi.fn(),
    stopImmediatePropagation: vi.fn(),
    ...more,
  };
  on[type](e);
  return e;
}
function click(x: number, y: number, more: Record<string, unknown> = {}) {
  const e = {
    type: 'click',
    target: piece,
    isTrusted: true,
    timeStamp: clock + 2000,
    clientX: x,
    clientY: y,
    cancelable: true,
    preventDefault: vi.fn(),
    stopImmediatePropagation: vi.fn(),
    ...more,
  };
  on.click(e);
  return e;
}
const viewBox = () => svg.getAttribute('viewBox')!.split(' ').map(Number);

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '';
  phone.haptics.length = 0;
  cancelled = 0;
  st().load(templates.find((d) => d.id === 'wardrobe')!.create());
  st().select(undefined);
  useTouchShell.setState({ zoom: {}, look: false });
  useAway.setState({ measure: null, under: null, bubble: null, zooming: false });
  svg = drawing('front:d');
  piece = part(svg);
  piece.addEventListener('pointercancel', () => cancelled++);
});
afterEach(() => {
  // Lifts whatever finger a test left down.
  touch('touchend', []);
  vi.useRealTimers();
});

describe('two fingers', () => {
  it('pinch zooms about the fingers, cancels the drawing’s own drag and saves the zoom on lifting', () => {
    pointer('pointerdown');
    touch('touchstart', [[200, 250]]);
    const second = touch('touchstart', [
      [200, 250],
      [300, 250],
    ]);
    expect(second.preventDefault).toHaveBeenCalled();
    expect(cancelled).toBe(1);
    expect(useAway.getState().zooming).toBe(true);
    // Twice as far apart about the same middle: twice as close about the middle of the drawing.
    touch('touchmove', [
      [150, 250],
      [350, 250],
    ]);
    expect(viewBox()).toEqual([500, -1500, 1000, 1000]);
    expect(shell().zoom['front:d']).toBeUndefined();
    const moved = pointer('pointermove');
    expect(moved.stopImmediatePropagation).toHaveBeenCalled();
    touch('touchend', []);
    expect(shell().zoom['front:d']).toEqual({ k: 2, cx: 1000, cy: -1000 });
    expect(useAway.getState().zooming).toBe(false);
  });

  it('pinching back out past the whole drawing drops the zoom', () => {
    useTouchShell.setState({ zoom: { 'front:d': { k: 2, cx: 1000, cy: -1000 } } });
    touch('touchstart', [[80, 250]]);
    touch('touchstart', [
      [150, 250],
      [350, 250],
    ]);
    touch('touchmove', [
      [225, 250],
      [275, 250],
    ]);
    touch('touchend', []);
    expect(shell().zoom['front:d']).toBeUndefined();
    expect(viewBox()).toEqual([0, -2000, 2000, 2000]);
  });

  it('the click the gesture leaves behind is swallowed, a later one is not', () => {
    touch('touchstart', [[200, 250]]);
    touch('touchstart', [
      [200, 250],
      [300, 250],
    ]);
    touch('touchend', []);
    expect(click(200, 250, { timeStamp: clock + 100 }).stopImmediatePropagation).toHaveBeenCalled();
    expect(click(200, 250).stopImmediatePropagation).not.toHaveBeenCalled();
  });
});

describe('one finger', () => {
  it('pans a zoomed drawing where nothing is dragged, the drawing hearing nothing', () => {
    useTouchShell.setState({ zoom: { 'front:d': { k: 2, cx: 1000, cy: -1000 } } });
    pointer('pointerdown');
    touch('touchstart', [[250, 250]]);
    // Within the slop nothing is decided, and the drawing hears no movement.
    expect(pointer('pointermove').stopImmediatePropagation).toHaveBeenCalled();
    touch('touchmove', [[300, 250]]);
    expect(cancelled).toBe(1);
    touch('touchend', []);
    // 50 px at twice the size is 100 mm: the view looks that much further left.
    expect(shell().zoom['front:d']).toEqual({ k: 2, cx: 900, cy: -1000 });
  });

  it('a drag on something that moves is the drawing’s, with its value shown above the finger', () => {
    piece = part(svg, { role: 'slider' });
    const readout = document.createElement('span');
    readout.className = 'divider-readout';
    readout.textContent = ' 600 mm ';
    const ghost = document.createElement('span');
    ghost.className = 'drag-ghost snapped';
    document.body.append(readout, ghost);
    const view = document.createElement('div');
    view.className = 'view';
    document.body.append(view);
    view.append(svg, readout, ghost);
    useTouchShell.setState({ zoom: { 'front:d': { k: 2, cx: 1000, cy: -1000 } } });
    pointer('pointerdown');
    touch('touchstart', [[250, 250]]);
    const move = touch('touchmove', [[300, 250]]);
    // The page must not scroll instead.
    expect(move.preventDefault).toHaveBeenCalled();
    const heard = pointer('pointermove', { clientX: 300, clientY: 250 });
    expect(heard.stopImmediatePropagation).not.toHaveBeenCalled();
    vi.advanceTimersByTime(50);
    expect(useAway.getState().bubble).toEqual({ x: 300, y: 250, text: '600 mm' });
    expect(phone.haptics).toContain('tick');
    expect(cancelled).toBe(0);
    touch('touchend', []);
    expect(useAway.getState().bubble).toBeNull();
    expect(shell().zoom['front:d']).toEqual({ k: 2, cx: 1000, cy: -1000 });
  });

  it('in Look only one finger moves the drawing even where something could be dragged', () => {
    useTouchShell.setState({ look: true, zoom: { 'front:d': { k: 2, cx: 1000, cy: -1000 } } });
    piece = part(svg, { role: 'slider' });
    touch('touchstart', [[250, 250]]);
    touch('touchmove', [[250, 300]]);
    touch('touchend', []);
    expect(shell().zoom['front:d']!.cy).toBe(-1100);
  });
});

describe('a long press', () => {
  it('lists what lies under the finger, from the whole piece inwards, and choosing selects it', () => {
    pointer('pointerdown');
    // 600 mm from the left, 1000 mm up: inside the wardrobe.
    touch('touchstart', [[80, 250]]);
    vi.advanceTimersByTime(500);
    const list = useAway.getState().under!;
    expect(list.length).toBeGreaterThan(1);
    expect(phone.haptics).toContain('press');
    expect(cancelled).toBe(1);
    list.at(-1)!.choose();
    expect(st().selectedId).toEqual(expect.any(String));
    list[0].choose();
    expect(st().selectedId).toBeNull();
  });

  it('on something that moves waits for the finger to lift, and lifting is not a tap', () => {
    piece = part(svg, { role: 'slider' });
    // A slider's own press keeps the finger: no list.
    touch('touchstart', [[80, 250]]);
    vi.advanceTimersByTime(500);
    expect(useAway.getState().under).toBeNull();
    touch('touchend', []);

    piece = part(svg, { style: 'cursor: grab' });
    piece.addEventListener('pointercancel', () => cancelled++);
    pointer('pointerdown');
    touch('touchstart', [[80, 250]]);
    vi.advanceTimersByTime(500);
    expect(useAway.getState().under).toBeNull();
    expect(pointer('pointerup').stopImmediatePropagation).toHaveBeenCalled();
    expect(cancelled).toBeGreaterThan(0);
    touch('touchend', []);
    expect(useAway.getState().under!.length).toBeGreaterThan(1);
  });

  it('does nothing over empty space', () => {
    touch('touchstart', [[490, 10]]);
    vi.advanceTimersByTime(500);
    expect(useAway.getState().under).toBeNull();
    expect(phone.haptics).not.toContain('press');
  });
});

describe('measuring', () => {
  it('a tap is a point snapped to the nearest edge; a third tap starts again', () => {
    useAway.setState({ measure: { key: '', points: [] } });
    expect(pointer('pointerdown').stopImmediatePropagation).toHaveBeenCalled();
    const { x, y } = edges(svg);
    const left = Math.min(...x);
    const floor = Math.max(...y) + 0;
    // Screen px of the left edge and the floor, 2 px off: within the 18 px reach.
    click(left / 4 + 2, (floor + 2000) / 4 - 2);
    expect(useAway.getState().measure!.key).toBe('front:d');
    const [first] = useAway.getState().measure!.points;
    const nearest = (lines: number[], v: number) =>
      [...lines].sort((a, b) => Math.abs(a - v) - Math.abs(b - v))[0];
    expect(first.x).toBe(nearest(x, left + 8));
    expect(first.y).toBe(nearest(y, floor - 8));
    expect(Math.abs(first.x - left)).toBeLessThanOrEqual(16);
    click(250, 250);
    expect(useAway.getState().measure!.points).toHaveLength(2);
    click(250, 250);
    expect(useAway.getState().measure!.points).toHaveLength(1);
    expect(phone.haptics.filter((h) => h === 'tick')).toHaveLength(3);
  });

  it('takes the point where the finger came down, not where Android moved the click', () => {
    useAway.setState({ measure: { key: '', points: [] } });
    touch('touchstart', [[250, 250]]);
    const at = clock;
    touch('touchend', []);
    click(400, 400, { timeStamp: at + 50 });
    const [p] = useAway.getState().measure!.points;
    expect(Math.abs(p.x - 1000)).toBeLessThanOrEqual(72);
    expect(Math.abs(p.y + 1000)).toBeLessThanOrEqual(72);
  });
});

it('the text selection menu stays off the drawings', () => {
  const inside = { target: piece, preventDefault: vi.fn() };
  const outside = { target: document.body, preventDefault: vi.fn() };
  on.contextmenu(inside);
  on.contextmenu(outside);
  expect(inside.preventDefault).toHaveBeenCalled();
  expect(outside.preventDefault).not.toHaveBeenCalled();
});

it('the zoom and pan buttons do what a pinch and a drag do', () => {
  panBy(svg, 1, 0);
  expect(shell().zoom['front:d']).toBeUndefined();
  zoomBy(svg, 2);
  expect(shell().zoom['front:d']).toEqual({ k: 2, cx: 1000, cy: -1000 });
  panBy(svg, 1, -1);
  expect(shell().zoom['front:d']!.cx).toBeCloseTo(1000 + 1000 / 3);
  expect(shell().zoom['front:d']!.cy).toBeCloseTo(-1000 - 1000 / 3);
  zoomBy(svg, 0.5);
  expect(shell().zoom['front:d']).toBeUndefined();
});

describe('what lies under a point of a plan or a room view', () => {
  const project = () => {
    const p = newProject('Kitchen');
    const item = makeItem(p, templates.find((d) => d.id === 'wardrobe')!.create());
    st().openProject({ ...p, items: [{ ...item, position: { x: 0, y: 0, z: 0 } }] });
    return st().project!.items[0];
  };

  it('names the pieces there and selects the chosen one; their edges and the walls snap', () => {
    const item = project();
    const b = st().projectModel!.pieces[0].bounds;
    for (const [key, top, y] of [
      ['plan:p', 0, b.d / 2],
      ['room:p', -2000, -b.h / 4],
    ] as const) {
      st().selectItem(null);
      const s = drawing(key, top);
      const list = under(s, b.w / 2 / 4, (y - top) / 4);
      expect(list).toHaveLength(1);
      expect(list[0].label).toBeTruthy();
      list[0].choose();
      expect(st().selectedItemIds).toEqual([item.id]);
      expect(edges(s).x).toEqual(expect.arrayContaining([0, b.x + b.w]));
      expect(edges(s).y).toContain(key === 'plan:p' ? b.z + b.d : -(b.y + b.h));
      expect(under(s, 499, 499)).toEqual([]);
    }
  });

  it('the drawing touched last is the one the tools work on', () => {
    project();
    const plan = drawing('plan:p', 0);
    expect(drawingAt(plan)).toBe(plan);
    expect(drawingAt(document.body)).toBeNull();
    expect(shownDrawing()).toBe(svg);
    touch('touchstart', [[10, 10]], plan);
    expect(shownDrawing()).toBe(plan);
  });
});
