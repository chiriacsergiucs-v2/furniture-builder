// @vitest-environment jsdom
// The plan and the room front view as pointer and keyboard targets (ADR-065, ADR-069, ADR-097, ADR-159, ADR-169,
// ADR-205, ADR-211, ADR-308): what a drag, a tap, a key or a box does to the project. jsdom maps no screen
// coordinates, so the SVG's screen matrix is stubbed to the identity: a pointer's client x, y are room mm.
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useMemo } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { makeItem, newProject, type Project } from '@furniture-builder/core/project';
import { buildProjectModel } from '@furniture-builder/core/projectModel';
import { useDesign } from '../src/store/designStore';
import { RoomFront, RoomPlan } from '../src/ui/RoomDrawings';

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  window.matchMedia = ((media: string) => ({
    matches: false,
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  window.PointerEvent ??= class extends MouseEvent {
    pointerId: number;
    pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? 'mouse';
    }
  } as unknown as typeof PointerEvent;
  globalThis.DOMPoint ??= class {
    constructor(
      public x = 0,
      public y = 0,
    ) {}
    matrixTransform() {
      return this;
    }
  } as unknown as typeof DOMPoint;
  Element.prototype.setPointerCapture = () => {};
  (SVGElement.prototype as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => ({
    inverse: () => ({}),
  });
});

const st = () => useDesign.getState();
const item = (id: string) => st().project!.items.find((i) => i.id === id)!;
const pos = (id: string) => ({ x: item(id).position.x, z: item(id).position.z });

/** Two chests standing apart from each other, so no snap or connection joins them. */
function twoPieces(patch: (p: Project) => Project = (p) => p) {
  const base = newProject();
  const chest = () => templates.find((t) => t.id === 'chest')!.create();
  const a = makeItem(base, chest());
  const b = makeItem({ ...base, items: [a] }, chest());
  const items = [
    { ...a, position: { x: 500, y: 0, z: 500 } },
    { ...b, position: { x: 2500, y: 0, z: 500 } },
  ];
  st().openProject(patch({ ...base, items }));
  return { a: a.id, b: b.id };
}

function Plan() {
  const project = useDesign((s) => s.project)!;
  const pm = useMemo(() => buildProjectModel(project), [project]);
  return <RoomPlan pm={pm} />;
}
function Front() {
  const project = useDesign((s) => s.project)!;
  const pm = useMemo(() => buildProjectModel(project), [project]);
  return <RoomFront pm={pm} />;
}

/** The pieces' shapes on the plan, in project order. */
const planPieces = () => screen.getAllByRole('button', { name: /mm( , locked|, locked)?$/ });
const frontPieces = () => screen.getAllByRole('button', { name: /wide, \d+ high$/ });
const svgOf = (el: Element) => el.closest('svg')!;

const at = (x: number, y: number, more: PointerEventInit = {}) => ({
  clientX: x,
  clientY: y,
  pointerId: 1,
  button: 0,
  ...more,
});
/** Press on `el` at one point, move to another and let go. */
function drag(el: Element, from: [number, number], to: [number, number], more = {}) {
  fireEvent.pointerDown(el, at(...from, more));
  fireEvent.pointerMove(el, at(...to, more));
  fireEvent.pointerUp(el, at(...to, more));
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});
beforeEach(() => {
  act(() => st().selectItem(null));
});

describe('dragging a piece on the plan', () => {
  it('a drop with Alt held moves the piece by the pointer’s distance and leaves the other', () => {
    const { a, b } = twoPieces();
    render(<Plan />);
    drag(planPieces()[0], [600, 600], [900, 1100], { altKey: true });
    expect(pos(a)).toEqual({ x: 800, z: 1000 });
    expect(pos(b)).toEqual({ x: 2500, z: 500 });
    expect(st().selectedItemId).toBe(a);
  });

  it('a press that barely moves is a tap: it selects and moves nothing', () => {
    const { a, b } = twoPieces();
    render(<Plan />);
    drag(planPieces()[1], [2600, 600], [2601, 601]);
    expect(st().selectedItemId).toBe(b);
    expect(pos(a)).toEqual({ x: 500, z: 500 });
    expect(pos(b)).toEqual({ x: 2500, z: 500 });
  });

  it.each([
    ['Esc', () => fireEvent.keyDown(window, { key: 'Escape' })],
    ['a second finger', (svg: Element) => fireEvent.pointerDown(svg, at(10, 10, { pointerId: 2 }))],
    ['a cancelled pointer', (_: Element, el: Element) => fireEvent.pointerCancel(el, at(900, 600))],
  ])('%s drops the drag without moving', (_, cancel) => {
    const { a } = twoPieces();
    render(<Plan />);
    const el = planPieces()[0];
    fireEvent.pointerDown(el, at(600, 600));
    fireEvent.pointerMove(el, at(900, 600));
    cancel(svgOf(el), el);
    fireEvent.pointerUp(el, at(900, 600));
    expect(pos(a)).toEqual({ x: 500, z: 500 });
  });

  it('a locked piece does not follow the pointer and says why', () => {
    const { a } = twoPieces((p) => ({
      ...p,
      items: p.items.map((it, i) => (i === 0 ? { ...it, locked: true } : it)),
    }));
    render(<Plan />);
    const el = planPieces()[0];
    fireEvent.pointerDown(el, at(600, 600));
    fireEvent.pointerMove(el, at(900, 600));
    expect(screen.getByRole('status').textContent).toBe('Locked — unlock to move');
    fireEvent.pointerUp(el, at(900, 600));
    expect(pos(a)).toEqual({ x: 500, z: 500 });
  });

  it('dragging one of two selected pieces moves both by the same distance', () => {
    const { a, b } = twoPieces();
    render(<Plan />);
    act(() => st().selectItems([a, b]));
    drag(planPieces()[0], [600, 600], [700, 800], { altKey: true });
    expect(pos(a)).toEqual({ x: 600, z: 700 });
    expect(pos(b)).toEqual({ x: 2600, z: 700 });
  });

  it('with Shift a tap adds the piece to the selection and a second tap takes it out', () => {
    const { a, b } = twoPieces();
    render(<Plan />);
    act(() => st().selectItems([a]));
    const second = planPieces()[1];
    fireEvent.pointerDown(second, at(2600, 600, { shiftKey: true }));
    fireEvent.pointerUp(second, at(2600, 600, { shiftKey: true }));
    expect(st().selectedItemIds).toEqual([a, b]);
    fireEvent.pointerDown(second, at(2600, 600, { shiftKey: true }));
    fireEvent.pointerUp(second, at(2600, 600, { shiftKey: true }));
    expect(st().selectedItemIds).toEqual([a]);
  });
});

describe('the selection box on empty plan', () => {
  it('takes the pieces inside it, and with Shift adds to what was selected', () => {
    const { a, b } = twoPieces();
    render(<Plan />);
    const svg = svgOf(planPieces()[0]);
    drag(svg, [0, 0], [1900, 2000]);
    expect(st().selectedItemIds).toEqual([a]);
    drag(svg, [2000, 0], [4000, 2000], { shiftKey: true });
    expect(st().selectedItemIds).toEqual([a, b]);
  });

  it('a touch without Select draws no box, so the page can scroll', () => {
    twoPieces();
    render(<Plan />);
    drag(svgOf(planPieces()[0]), [0, 0], [4000, 2000], { pointerType: 'touch' });
    expect(st().selectedItemIds).toEqual([]);
  });
});

describe('keys on a focused piece', () => {
  it('arrows move 10 mm, with Shift 100 mm', () => {
    const { a } = twoPieces();
    render(<Plan />);
    fireEvent.keyDown(planPieces()[0], { key: 'ArrowRight' });
    fireEvent.keyDown(planPieces()[0], { key: 'ArrowDown', shiftKey: true });
    expect(pos(a)).toEqual({ x: 510, z: 600 });
  });

  it('arrows on a piece of a selection move the whole selection', () => {
    const { a, b } = twoPieces();
    render(<Plan />);
    act(() => st().selectItems([a, b]));
    fireEvent.keyDown(planPieces()[1], { key: 'ArrowRight', shiftKey: true });
    expect([pos(a).x, pos(b).x]).toEqual([600, 2600]);
  });

  it('R turns once per press, not once per key repeat; ] turns by 1 degree, Shift by 15', () => {
    const { a } = twoPieces();
    render(<Plan />);
    fireEvent.keyDown(planPieces()[0], { key: 'r' });
    fireEvent.keyDown(planPieces()[0], { key: 'r', repeat: true });
    expect(item(a).rotationY).toBe(90);
    fireEvent.keyDown(planPieces()[0], { key: ']' });
    expect(item(a).rotationY + (item(a).angle ?? 0)).toBe(91);
  });

  it('Enter selects the focused piece', () => {
    const { b } = twoPieces();
    render(<Plan />);
    fireEvent.keyDown(planPieces()[1], { key: 'Enter' });
    expect(st().selectedItemId).toBe(b);
  });
});

describe('drawing the room on the plan', () => {
  it('taps set corners, and the pieces do not drag while tapping', () => {
    const { a } = twoPieces();
    act(() => st().startDrawRoom());
    render(<Plan />);
    const svg = screen.getByRole('application', {
      name: 'Plan: arrow keys move the cross, Enter sets a point',
    });
    fireEvent.click(svg, at(0, 0));
    fireEvent.click(svg, at(3000, 0));
    expect(st().drawingRoom).toEqual([
      [0, 0],
      [3000, 0],
    ]);
    drag(planPieces()[0], [600, 600], [900, 900]);
    expect(pos(a)).toEqual({ x: 500, z: 500 });
    act(() => st().cancelDrawRoom());
  });

  it('without a pointer, Enter shows a cross, the arrows move it and Enter sets the corner', () => {
    twoPieces();
    act(() => st().startDrawRoom());
    render(<Plan />);
    const svg = screen.getByRole('application');
    fireEvent.keyDown(svg, { key: 'Enter' });
    expect(st().drawingRoom).toEqual([]);
    const cross = screen.getByRole('status').textContent!;
    const [, x, z] = /Cross at (-?\d+), (-?\d+) mm/.exec(cross)!;
    fireEvent.keyDown(svg, { key: 'ArrowRight' });
    fireEvent.keyDown(svg, { key: 'ArrowDown', shiftKey: true });
    fireEvent.keyDown(svg, { key: 'Enter' });
    expect(st().drawingRoom).toEqual([[Number(x) + 100, Number(z) + 10]]);
    act(() => st().cancelDrawRoom());
  });
});

describe('the room front view', () => {
  it('a box on empty space selects the pieces it covers (floor at the bottom)', () => {
    const { a } = twoPieces();
    render(<Front />);
    drag(svgOf(frontPieces()[0]), [0, -3000], [2000, 0]);
    expect(st().selectedItemIds).toEqual([a]);
  });

  it('a tap with Shift takes a whole piece into the selection', () => {
    const { a, b } = twoPieces();
    render(<Front />);
    act(() => st().selectItems([a]));
    fireEvent.click(frontPieces()[1], { shiftKey: true });
    expect(st().selectedItemIds).toEqual([a, b]);
  });

  /** The first chest hung on the wall at 1000 mm, and selected. */
  function hung() {
    const ids = twoPieces((p) => ({
      ...p,
      items: p.items.map((it, i) =>
        i === 0 ? { ...it, placement: { kind: 'wall', height: 1000 } } : it,
      ),
    }));
    render(<Front />);
    act(() => st().selectItem(ids.a));
    return ids;
  }
  const height = (id: string) => (item(id).placement as { height: number }).height;

  it('dragging a selected wall unit up raises it, shown while dragging and stored on release', () => {
    const { a } = hung();
    const el = frontPieces()[0];
    fireEvent.pointerDown(el, at(600, -1200, { altKey: true }));
    fireEvent.pointerMove(el, at(600, -1400, { altKey: true }));
    expect(screen.getByRole('status').textContent).toContain('1200');
    expect(height(a)).toBe(1000);
    fireEvent.pointerUp(el, at(600, -1400, { altKey: true }));
    expect(height(a)).toBe(1200);
  });

  it('a cancelled pointer leaves the height as it was', () => {
    const { a } = hung();
    const el = frontPieces()[0];
    fireEvent.pointerDown(el, at(600, -1200));
    fireEvent.pointerMove(el, at(600, -1500));
    fireEvent.pointerCancel(el, at(600, -1500));
    expect(height(a)).toBe(1000);
  });
});
