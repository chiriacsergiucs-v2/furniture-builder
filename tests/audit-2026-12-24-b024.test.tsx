// @vitest-environment jsdom
// Regression test for the 2026-12-24 full audit, batch B024: P1-54 and P1-56.
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import type { Space } from '@furniture-builder/core/types';
import { useDesign } from '../src/store/designStore';
import { FrontEditor } from '../src/ui/Editors';
import { Inspector } from '../src/ui/Inspector';

afterEach(cleanup);

const space = {
  id: 's',
  front: { kind: 'flap', count: 1, direction: 'up' },
} as unknown as Space;

describe('P1-54: leaving Fitting you chose unchanged is not an edit', () => {
  it('writes only a changed fitting', () => {
    const onChange = vi.fn();
    render(<FrontEditor space={space} onChange={onChange} />);
    const field = screen.getByLabelText('Fitting you chose');
    fireEvent.focus(field);
    fireEvent.blur(field);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: 'Maker X' } });
    fireEvent.blur(field);
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe('P1-56: a removed panel is not screwed to', () => {
  const panel = (id: string, x: number) => ({
    id,
    name: id.toUpperCase(),
    length: 600,
    width: 300,
    materialId: 'pal18',
    quantity: 1,
    place: { x, y: 0, z: 0, lie: 'flat-x' as const },
  });
  it('falls back to a panel that is still there', () => {
    act(() => useDesign.getState().load(templates.find((x) => x.id === 'panels')!.create()));
    const all = [panel('a', 0), panel('b', 700), panel('c', 1400)];
    act(() => useDesign.getState().updatePanelSet({ panels: all }));
    render(<Inspector mode="configure" />);
    fireEvent.change(screen.getByLabelText('Panel'), { target: { value: 'c' } });
    act(() => useDesign.getState().updatePanelSet({ panels: all.slice(0, 2) }));
    fireEvent.click(screen.getByRole('button', { name: 'Add screwed joint' }));
    const product = useDesign.getState().design.product;
    expect(product.kind === 'panels' && product.params.joints).toEqual([
      { a: 'a', b: 'b', kind: 'screwed' },
    ]);
  });
});
