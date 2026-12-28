// @vitest-environment jsdom
// The rear elevation (ADR-294): Front / Rear on a piece open on both sides. Rear is the built model mirrored left to
// right; a closed panel on the near side is solid, one on the far side dashed.
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildModel } from '@furniture-builder/core/build';
import { findFamily, insertVariant } from '@furniture-builder/core/catalog';
import { withClosedPattern, type ClosedPattern } from '@furniture-builder/core/infill';
import { hasRearView, rearView, rearX } from '@furniture-builder/core/rearView';
import { outlinePoints, Elevation } from '../src/ui/Elevation';
import { useDesign } from '../src/store/designStore';
import { useUi } from '../src/store/uiStore';

const divider = (pattern: ClosedPattern) => {
  const f = findFamily('room-divider')!;
  const d = insertVariant(
    f,
    f.variants.find((v) => v.id === 'room-divider-open')!,
  )!;
  return { ...d, product: withClosedPattern(d.product, pattern) };
};
const points = (c: HTMLElement, cls: string) =>
  [...c.querySelectorAll(`polygon.${cls}`)].map((p) => p.getAttribute('points'));

beforeEach(() => {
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
});
afterEach(() => {
  cleanup();
  useUi.setState({ rearOf: null });
});

describe('rear elevation (ADR-294)', () => {
  it('a rear infill is solid and a front one dashed, mirrored left to right; Front is the other way round', () => {
    const d = divider('alternate');
    useDesign.getState().load(d);
    const { model, design } = useDesign.getState();
    const infills = model.panels.filter((p) => p.role === 'infill');
    // Rows from the top: front, rear, front… so the panels alternate too.
    const frontOnes = infills.filter((p) => p.box.z > 0);
    const rearOnes = infills.filter((p) => p.box.z === 0);
    expect([frontOnes.length, rearOnes.length]).toEqual([3, 3]);
    const mirrored = (p: (typeof infills)[number]) =>
      outlinePoints({ ...p, box: { ...p.box, x: 1000 - p.box.x - p.box.w } });

    const { container, getByRole } = render(<Elevation />);
    expect(points(container, 'el-infill-far').sort()).toEqual(rearOnes.map(outlinePoints).sort());
    expect(points(container, 'el-panel')).toEqual(
      expect.arrayContaining(frontOnes.map(outlinePoints)),
    );

    act(() => useUi.getState().setRearOf(design.id));
    expect(getByRole('figure', { name: 'Rear view. Select a space to edit it.' })).toBeTruthy();
    expect(points(container, 'el-infill-far').sort()).toEqual(frontOnes.map(mirrored).sort());
    expect(points(container, 'el-panel')).toEqual(expect.arrayContaining(rearOnes.map(mirrored)));
    // Every solid part but the front panels is drawn, once.
    expect(points(container, 'el-panel')).toHaveLength(model.panels.length - 3);
  });

  it('a cell closed on both faces is solid from either side, with no dashed outline', () => {
    useDesign.getState().load(divider('both'));
    const { container } = render(<Elevation />);
    const solid = points(container, 'el-panel').length;
    expect(points(container, 'el-infill-far')).toEqual([]);
    act(() => useUi.getState().setRearOf(useDesign.getState().design.id));
    expect(points(container, 'el-infill-far')).toEqual([]);
    expect(points(container, 'el-panel')).toHaveLength(solid);
  });

  it('a space picked in the rear drawing is the space drawn there', () => {
    useDesign.getState().load(divider('alternate'));
    const { model, design } = useDesign.getState();
    act(() => useUi.getState().setRearOf(design.id));
    const { container } = render(<Elevation />);
    const leaves = model.spaces.filter((s) => s.leaf);
    const at = leaves.findIndex((s) => 2 * s.box.x + s.box.w !== 1000);
    const node = container.querySelectorAll('.el-space')[at];
    for (let n = 0; n < 4; n++) act(() => void fireEvent.keyDown(node, { key: 'Enter' }));
    expect(useDesign.getState().selectedId).toBe(leaves[at].nodeId);
  });

  it('a printed sheet keeps the front, and a piece with a back has no rear view', () => {
    const d = divider('alternate');
    useDesign.getState().load(d);
    act(() => useUi.getState().setRearOf(useDesign.getState().design.id));
    const { getByRole } = render(<Elevation print />);
    expect(getByRole('figure', { name: 'Front view. Select a space to edit it.' })).toBeTruthy();
    expect(hasRearView(d.product)).toBe(true);
    const bookcase = findFamily('bookcase')!;
    expect(hasRearView(insertVariant(bookcase, bookcase.variants[0])!.product)).toBe(false);
  });

  it('mirroring twice gives the model back; sizes and heights never change', () => {
    const m = buildModel(divider('alternate'));
    const twice = rearView(rearView(m));
    expect(twice.panels.map((p) => p.box)).toEqual(m.panels.map((p) => p.box));
    expect(twice.spaces).toEqual(m.spaces);
    expect(rearView(m).bounds).toEqual(m.bounds);
    expect(rearX(m, rearX(m, 137))).toBe(137);
  });
});
