// @vitest-environment jsdom
// The editors of a loose panel front, a bed frame and a space's front (ADR-005, ADR-037, ADR-038, ADR-207): what each
// control writes into the design. The components are rendered alone against the real store.
import 'fake-indexeddb/auto';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useState } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { findFamily, insertVariant } from '@furniture-builder/core/catalog';
import type { Front, Space } from '@furniture-builder/core/types';
import { useDesign } from '../src/store/designStore';
import { FrameEditor, FrontEditor, PanelEditor } from '../src/ui/Editors';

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
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const st = () => useDesign.getState();
const load = (familyId: string, variantId: string) => {
  const family = findFamily(familyId)!;
  st().load(
    insertVariant(
      family,
      family.variants.find((v) => v.id === variantId)!,
    )!,
  );
};
const params = <T,>() => st().design.product.params as T;
const retype = async (label: RegExp, value: string) => {
  const user = userEvent.setup();
  const input = screen.getByRole('textbox', { name: label });
  await user.clear(input);
  await user.type(input, `${value}{Enter}`);
};

function Panel() {
  const design = useDesign((s) => s.design);
  return design.product.kind === 'panel' ? (
    <PanelEditor p={design.product.params} materials={design.materials} />
  ) : null;
}
function Frame() {
  const design = useDesign((s) => s.design);
  return design.product.kind === 'frame' ? <FrameEditor p={design.product.params} /> : null;
}

describe('a panel front', () => {
  it('changes its width, gets a handle and loses it again', async () => {
    load('integrated-front', 'front-dishwasher-600');
    render(<Panel />);
    const user = userEvent.setup();
    await retype(/^Width/, '550');
    expect(params<{ width: number }>().width).toBe(550);
    await user.click(screen.getByRole('radio', { name: 'Knob' }));
    expect(params<{ handle: unknown }>().handle).toEqual({
      kind: 'knob',
      holeSpacing: 128,
      position: 'top',
    });
    await user.click(screen.getByRole('radio', { name: 'None' }));
    expect(params<{ handle: unknown }>().handle).toBeNull();
  });
});

type Bed = {
  bed: { mattress: { w: number; l: number }; sidePanelEnd?: string; footboardHeight: number };
};

describe('a bed frame', () => {
  it('takes a typed mattress or a listed size', async () => {
    load('bed', 'bed-platform');
    render(<Frame />);
    const user = userEvent.setup();
    await retype(/^Mattress width/, '1200');
    expect(params<Bed>().bed.mattress.w).toBe(1200);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Mattress size' }), '1800x2000');
    expect(params<Bed>().bed.mattress).toEqual({ w: 1800, l: 2000 });
  });

  it('asks which end a side panel is on only when there is one, and stores only "right"', async () => {
    load('bed', 'bed-platform');
    render(<Frame />);
    const user = userEvent.setup();
    expect(screen.queryByRole('radiogroup', { name: 'Side panel end' })).toBeNull();
    await retype(/^Side panel height/, '600');
    const end = () => screen.getByRole('radiogroup', { name: 'Side panel end' });
    await user.click(within(end()).getByRole('radio', { name: 'Right' }));
    expect(params<Bed>().bed.sidePanelEnd).toBe('right');
    await user.click(within(end()).getByRole('radio', { name: 'Left' }));
    expect('sidePanelEnd' in params<Bed>().bed).toBe(false);
  });
});

describe('the front of a space', () => {
  const seen: { space?: Space } = {};
  function Host() {
    const [s, set] = useState<Space>({ id: 'a', kind: 'empty' } as Space);
    useEffect(() => {
      seen.space = s;
    });
    return <FrontEditor space={s} onChange={(fn) => set(fn)} />;
  }
  const front = () => seen.space!.front as Front | null | undefined;
  const pick = async (name: string) => userEvent.setup().click(screen.getByRole('radio', { name }));

  it('one door asks the hinge side, which a pair does not', async () => {
    render(<Host />);
    await pick('Door');
    expect(front()).toEqual({ kind: 'doors', count: 1 });
    await pick('Right');
    expect(front()).toEqual({ kind: 'doors', count: 1, hinge: 'right' });
    await pick('Pair');
    expect(front()).toMatchObject({ kind: 'doors', count: 2 });
    expect(screen.queryByRole('radiogroup', { name: 'Hinges on' })).toBeNull();
    await pick('None');
    expect(front()).toBeNull();
  });

  it('sliding doors can be counted up and their overlap set', async () => {
    render(<Host />);
    await pick('Sliding');
    await userEvent.setup().click(screen.getByRole('button', { name: 'More sliding doors' }));
    await retype(/^Overlap/, '40');
    expect(front()).toMatchObject({ kind: 'sliding', count: 3, overlap: 40 });
  });

  it('a flap drops or lifts and keeps the typed fitting; clearing it removes it', async () => {
    render(<Host />);
    await pick('Flap');
    await pick('Drops down');
    const user = userEvent.setup();
    const fitting = () => screen.getByRole('textbox', { name: 'Fitting you chose' });
    await user.type(fitting(), '  Maker X stay ');
    act(() => fitting().blur());
    expect(front()).toEqual({
      kind: 'flap',
      count: 1,
      direction: 'down',
      fitting: 'Maker X stay',
    });
    await user.clear(fitting());
    act(() => fitting().blur());
    expect(front()).toEqual({ kind: 'flap', count: 1, direction: 'down' });
  });
});
