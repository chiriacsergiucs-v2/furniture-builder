// @vitest-environment jsdom
// Audit 2026-12-24, batch B007: P1-15, P5-22, P5-26 (front view) and P1-16 (3D press).
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, renderHook } from '@testing-library/react';
import { PerspectiveCamera } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { changeKind } from '@furniture-builder/core/design';
import { newProject } from '@furniture-builder/core/project';
import { Elevation } from '../src/ui/Elevation';
import { useDesign } from '../src/store/designStore';
import { usePieceDrag } from '../src/viewer/pieceDrag';

const three = {
  camera: new PerspectiveCamera(),
  gl: { domElement: document.createElement('canvas') },
  get: () => ({ controls: null }),
};
vi.mock('@react-three/fiber', () => ({ useThree: (f: (s: typeof three) => unknown) => f(three) }));

beforeEach(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  window.matchMedia = ((media: string) => ({
    // A phone: the drawing's dividers and pins show only there (ADR-285, ADR-287).
    matches: media.includes('max-width'),
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => cleanup());

const interior = () => {
  const p = useDesign.getState().design.product;
  if (p.kind !== 'cabinet') throw new Error('not a cabinet');
  return p.params.interior.id;
};
const START = useDesign.getState().design;

/** The front view with the root split into two shelf parts and selected, so its divider shows. */
function withDivider() {
  useDesign.getState().load(START);
  const id = interior();
  act(() => {
    useDesign.getState().updateSpace(id, (s) => changeKind(s, 'split'));
    useDesign.getState().select(id);
  });
  const view = render(<Elevation />);
  return { ...view, divider: view.getByRole('slider', { name: 'Divider 1 of 1' }) };
}

describe('front view', () => {
  it('a tap on a divider, or a move within the drag threshold, resizes nothing (P1-15)', () => {
    const { divider } = withDivider();
    divider.setPointerCapture = () => {};
    const before = useDesign.getState().design;
    fireEvent.pointerDown(divider, { clientX: 100, clientY: 100 });
    fireEvent.pointerMove(divider, { clientX: 102, clientY: 102 });
    fireEvent.pointerUp(divider, { clientX: 102, clientY: 102 });
    expect(useDesign.getState().design).toBe(before);
  });

  it('a divider states its bounds in mm (P5-26)', () => {
    const { divider } = withDivider();
    const now = Number(divider.getAttribute('aria-valuenow'));
    expect(divider.getAttribute('aria-valuemin')).toBe('1');
    expect(Number(divider.getAttribute('aria-valuemax'))).toBeGreaterThan(now);
  });

  it('a problem callout takes focus, and Esc gives it back to the pin (P5-22)', () => {
    useDesign.getState().load(START);
    const id = interior();
    act(() => {
      useDesign.getState().updateSpace(id, (s) => changeKind(s, 'drawers'));
      useDesign.getState().updateSpace(id, (s) => (s.kind === 'drawers' ? { ...s, count: 40 } : s));
    });
    const { container, getByRole, queryByRole } = render(<Elevation />);
    const pin = container.querySelector<SVGElement>('.problem-pin')!;
    pin.focus();
    fireEvent.keyDown(pin, { key: 'Enter' });
    const callout = getByRole('dialog', { name: 'Problem and repairs' });
    expect(document.activeElement).toBe(callout);
    // Not prevented would reach the editor's Esc, which goes up a level.
    expect(fireEvent.keyDown(callout, { key: 'Escape' })).toBe(false);
    expect(queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(pin);
    fireEvent.keyDown(pin, { key: 'Enter' });
    expect(fireEvent.keyDown(pin, { key: 'Escape' })).toBe(false);
    expect(queryByRole('dialog')).toBeNull();
  });
});

describe('3D press with Move on (P1-16)', () => {
  const box = { x: 0, y: 0, z: 0, w: 600, h: 700, d: 500 };
  beforeEach(() => {
    three.gl.domElement.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 100, height: 100 }) as DOMRect;
    three.camera.position.set(0, 5, 5);
    three.camera.lookAt(0, 0, 0);
    three.camera.updateMatrixWorld();
  });
  const press = (mods: object, multiSelect: boolean) => {
    const selectItem = vi.fn();
    useDesign.setState({
      project: newProject('P'),
      projectModel: { pieces: [{ item: { id: 'b' }, bounds: box }], models: [] } as never,
      selectedItemId: 'a',
      selectedItemIds: ['a'],
      multiSelect,
      selectItem,
    });
    const { result } = renderHook(() => usePieceDrag(true, false));
    // A ray that misses the floor ends the press right after the selection step, which is what this checks.
    result.current.press(
      {
        nativeEvent: { pointerType: 'mouse', button: 0, ...mods },
        point: { y: 0 },
        stopPropagation: () => {},
      } as never,
      'b',
    );
    return { selectItem, swallowed: result.current.clicked() };
  };

  it('selects the pressed piece on a plain press', () => {
    expect(press({ clientX: 50, clientY: 50 }, false).selectItem).toHaveBeenCalledWith('b');
  });

  it.each([
    ['Shift', { shiftKey: true }, false],
    ['Ctrl', { ctrlKey: true }, false],
    ['Cmd', { metaKey: true }, false],
    ['Select mode', {}, true],
  ])('leaves the selection to the click with %s', (_, mods, multi) => {
    const r = press({ clientX: 50, clientY: 50, ...mods }, multi);
    expect(r.selectItem).not.toHaveBeenCalled();
    expect(r.swallowed).toBe(false);
  });
});
