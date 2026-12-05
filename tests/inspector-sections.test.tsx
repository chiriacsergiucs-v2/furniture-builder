// @vitest-environment jsdom
// MU-04 (AUD-020, AUD-027): characterization of `src/ui/Inspector.tsx`, pinned before the editor is split (RC-01,
// RC-02). It pins what the code does today, not what it should do:
// - for each product template x selection x mode, the ordered headings and field labels of the rendered panel;
// - the field -> store action table: which store action a field calls and with what patch.
// Rendered directly with a preset store, at 390 and 1280 px (the phone width folds nothing in Inspector today, but the
// panel reads the width, so both are run).
import 'fake-indexeddb/auto';
import { act, cleanup, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { templates } from '../src/core/design';
import type { Space } from '../src/core/types';
import { useDesign } from '../src/store/designStore';
import { useUi } from '../src/store/uiStore';
import { Inspector } from '../src/ui/Inspector';

const WIDTHS = [1280, 390] as const;

function stubWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  window.matchMedia = ((q: string) => {
    const max = /max-width:\s*(\d+)px/.exec(q);
    const min = /min-width:\s*(\d+)px/.exec(q);
    const ok =
      (!!max || !!min) && (!max || width <= Number(max[1])) && (!min || width >= Number(min[1]));
    return {
      matches: ok,
      media: q,
      addEventListener() {},
      removeEventListener() {},
    } as never;
  }) as never;
}

/** The store's own actions, put back before each test (a test replaces some of them with spies). */
const REAL = {
  updateCabinet: useDesign.getState().updateCabinet,
  updateCorner: useDesign.getState().updateCorner,
  updateDesk: useDesign.getState().updateDesk,
  updatePanelSet: useDesign.getState().updatePanelSet,
};

beforeEach(() => {
  useDesign.setState(REAL);
  useUi.setState({ pinnedId: null, pinnedDesignId: null, hoverId: undefined, groupOpen: {} });
});
afterEach(cleanup);

/** The accessible name of a control, as the panel gives it: aria-label, label[for], a wrapping label or its text. */
function nameOf(e: Element): string {
  const al = e.getAttribute('aria-label');
  if (al) return al;
  const by = e.getAttribute('aria-labelledby');
  if (by)
    return by
      .split(/\s+/)
      .map((i) => document.getElementById(i)?.textContent?.trim() ?? '')
      .join(' ');
  if (e.id) {
    const l = Array.from(document.querySelectorAll('label')).find((x) => x.htmlFor === e.id);
    if (l) return l.textContent!.trim();
  }
  const wrap = e.closest('label');
  if (wrap) return wrap.textContent!.trim();
  return e.textContent?.trim() ?? '';
}

/** Headings, folds and fields of the rendered panel in document order, one `kind: name` line each. */
function outline(root: HTMLElement): string {
  const lines: string[] = [];
  for (const e of Array.from(
    root.querySelectorAll('h1,h2,h3,h4,h5,h6,summary,input,select,textarea'),
  )) {
    const tag = e.tagName.toLowerCase();
    const kind = tag === 'input' ? (e as HTMLInputElement).type : tag;
    lines.push(`${kind}: ${nameOf(e)}`);
  }
  return lines.join('\n');
}

function spaces(root: Space): Space[] {
  const out: Space[] = [root];
  if (root.kind === 'split') for (const c of root.children) out.push(...spaces(c));
  return out;
}

/** The panel of one template in every state the Inspector has: Compose with nothing selected, each space, Settings. */
function scenarios(templateId: string, width: number): string {
  stubWidth(width);
  const tpl = templates.find((x) => x.id === templateId)!;
  const parts: string[] = [];
  const show = (title: string, mode: 'compose' | 'configure') => {
    const { container, unmount } = render(<Inspector mode={mode} />);
    parts.push(`## ${title}\n${outline(container)}`);
    unmount();
  };
  act(() => useDesign.getState().load(tpl.create()));
  show('compose, nothing selected', 'compose');
  show('configure', 'configure');
  const prod = useDesign.getState().design.product;
  if (prod.kind === 'cabinet')
    spaces(prod.params.interior).forEach((s, i) => {
      act(() => useDesign.getState().select(s.id));
      show(`compose, space ${i} (${s.kind})`, 'compose');
    });
  return parts.join('\n');
}

/** The committed list at 1280 px: one block per template, each state of the panel under its own `##` line. */
const DESKTOP: Record<string, string> = {
  chest: `
## compose, nothing selected
h2: Compose
summary: Structure
## configure
h3: Whole cabinet
text: Width
text: Height
text: Depth
summary: Bays and shelves
summary: Construction
text: Plinth height
text: Plinth set back
text: Gap between fronts
text: Shelf set back
text: Adjustable shelf gap, each side
text: Pin rows from edges
summary: Drawers and runners
text: Runner clearance each side
text: Height clearance
text: Space behind runner
checkbox: Box has an inner front
text: Runner lengths you can buy
summary: Checks
text: Longest shelf (18 mm board)
text: Widest single door
text: Depth for hangers
text: Room height (0 = not checked)
h3: Variables
text: New variable
text: Value or formula
## compose, space 0 (drawers)
h2: Drawers
summary: Structure
checkbox: Top drawer is a fixed front (sink false front)
checkbox: Top drawer cut around a sink trap
summary: Layouts
select: Apply a layout from the catalog
`,
  bookcase: `
## compose, nothing selected
h2: Compose
summary: Structure
## configure
h3: Whole cabinet
text: Width
text: Height
text: Depth
summary: Bays and shelves
summary: Construction
text: Plinth height
text: Plinth set back
text: Gap between fronts
text: Shelf set back
text: Adjustable shelf gap, each side
text: Pin rows from edges
summary: Drawers and runners
text: Runner clearance each side
text: Height clearance
text: Space behind runner
checkbox: Box has an inner front
text: Runner lengths you can buy
summary: Checks
text: Longest shelf (18 mm board)
text: Widest single door
text: Depth for hangers
text: Room height (0 = not checked)
h3: Variables
text: New variable
text: Value or formula
## compose, space 0 (shelves)
h2: Shelves
summary: Structure
checkbox: Adjustable, on shelf pins
summary: Layouts
select: Apply a layout from the catalog
`,
  'base-door': `
## compose, nothing selected
h2: Compose
summary: Structure
## configure
h3: Whole cabinet
text: Width
text: Height
text: Depth
summary: Bays and shelves
summary: Construction
text: Plinth height
text: Plinth set back
text: Gap between fronts
text: Shelf set back
text: Adjustable shelf gap, each side
text: Pin rows from edges
summary: Drawers and runners
text: Runner clearance each side
text: Height clearance
text: Space behind runner
checkbox: Box has an inner front
text: Runner lengths you can buy
summary: Checks
text: Longest shelf (18 mm board)
text: Widest single door
text: Depth for hangers
text: Room height (0 = not checked)
h3: Variables
text: New variable
text: Value or formula
## compose, space 0 (shelves)
h2: Shelves
summary: Structure
checkbox: Adjustable, on shelf pins
summary: Layouts
select: Apply a layout from the catalog
`,
  sideboard: `
## compose, nothing selected
h2: Compose
summary: Structure
## configure
h3: Whole cabinet
text: Width
text: Height
text: Depth
summary: Bays and shelves
summary: Construction
text: Plinth height
text: Plinth set back
text: Gap between fronts
text: Shelf set back
text: Adjustable shelf gap, each side
text: Pin rows from edges
summary: Drawers and runners
text: Runner clearance each side
text: Height clearance
text: Space behind runner
checkbox: Box has an inner front
text: Runner lengths you can buy
summary: Checks
text: Longest shelf (18 mm board)
text: Widest single door
text: Depth for hangers
text: Room height (0 = not checked)
h3: Variables
text: New variable
text: Value or formula
## compose, space 0 (split)
h2: Divided space
summary: Structure
select: Left sizing
text: Left share
select: Middle sizing
text: Middle width in mm
select: Right sizing
text: Right share
summary: Layouts
select: Apply a layout from the catalog
## compose, space 1 (shelves)
h2: Left: Shelves
summary: Structure
checkbox: Adjustable, on shelf pins
summary: Layouts
select: Apply a layout from the catalog
## compose, space 2 (drawers)
h2: Middle: Drawers
summary: Structure
checkbox: Top drawer is a fixed front (sink false front)
checkbox: Top drawer cut around a sink trap
summary: Layouts
select: Apply a layout from the catalog
## compose, space 3 (shelves)
h2: Right: Shelves
summary: Structure
checkbox: Adjustable, on shelf pins
summary: Layouts
select: Apply a layout from the catalog
`,
  wardrobe: `
## compose, nothing selected
h2: Compose
summary: Structure
## configure
h3: Whole cabinet
text: Width
text: Height
text: Depth
summary: Bays and shelves
summary: Construction
text: Plinth height
text: Plinth set back
text: Gap between fronts
text: Shelf set back
text: Adjustable shelf gap, each side
text: Pin rows from edges
summary: Drawers and runners
text: Runner clearance each side
text: Height clearance
text: Space behind runner
checkbox: Box has an inner front
text: Runner lengths you can buy
summary: Checks
text: Longest shelf (18 mm board)
text: Widest single door
text: Depth for hangers
text: Room height (0 = not checked)
h3: Variables
text: New variable
text: Value or formula
## compose, space 0 (split)
h2: Divided space
summary: Structure
select: Left sizing
text: Left share
select: Right sizing
text: Right share
summary: Layouts
select: Apply a layout from the catalog
## compose, space 1 (split)
h2: Left: Divided space
summary: Structure
select: Top sizing
text: Top height in mm
select: Bottom sizing
text: Bottom share
summary: Layouts
select: Apply a layout from the catalog
## compose, space 2 (empty)
h2: Top: Empty
summary: Structure
checkbox: Niche for a built-in appliance
summary: Layouts
select: Apply a layout from the catalog
## compose, space 3 (hanging)
h2: Bottom: Hanging
summary: Structure
text: Rail below top
summary: Layouts
select: Apply a layout from the catalog
## compose, space 4 (shelves)
h2: Right: Shelves
summary: Structure
checkbox: Adjustable, on shelf pins
summary: Layouts
select: Apply a layout from the catalog
`,
  'wall-cabinet': `
## compose, nothing selected
h2: Compose
summary: Structure
## configure
h3: Whole cabinet
text: Width
text: Height
text: Depth
summary: Bays and shelves
text: Underside above the floor
summary: Construction
text: Back set in from rear
text: Gap between fronts
text: Shelf set back
text: Adjustable shelf gap, each side
text: Pin rows from edges
summary: Drawers and runners
text: Runner clearance each side
text: Height clearance
text: Space behind runner
checkbox: Box has an inner front
text: Runner lengths you can buy
summary: Checks
text: Longest shelf (18 mm board)
text: Widest single door
text: Depth for hangers
text: Room height (0 = not checked)
h3: Variables
text: New variable
text: Value or formula
## compose, space 0 (shelves)
h2: Shelves
summary: Structure
checkbox: Adjustable, on shelf pins
summary: Layouts
select: Apply a layout from the catalog
`,
  'corner-blind': `
## compose, nothing selected
h2: Compose
summary: Structure
## configure
h3: Corner unit
text: Width
text: Height
text: Depth
text: Blind section
summary: Construction
text: Plinth height
text: Gap between fronts
summary: Checks
text: Longest shelf (18 mm board)
text: Widest single door
text: Depth for hangers
text: Room height (0 = not checked)
h3: Variables
text: New variable
text: Value or formula
`,
  'corner-l': `
## compose, nothing selected
h2: Compose
summary: Structure
## configure
h3: Corner unit
text: Back wing
text: Height
text: Depth
text: Side wing (incl. corner)
summary: Construction
text: Plinth height
text: Gap between fronts
summary: Checks
text: Longest shelf (18 mm board)
text: Widest single door
text: Depth for hangers
text: Room height (0 = not checked)
h3: Variables
text: New variable
text: Value or formula
`,
  panels: `
## compose, nothing selected
h2: Compose
summary: Structure
## configure
h3: Loose panels
summary: Panel — 600 × 300
text: Name
text: Length
text: Width
select: Board
checkbox: Placed in the assembly
h3: Variables
text: New variable
text: Value or formula
`,
  'desk-pedestal': `
## compose, nothing selected
h2: Compose
summary: Structure
## configure
h3: Desk
text: Width
text: Height
text: Depth
text: Drawer unit width
summary: Construction
text: Top overhang at the front
checkbox: Modesty panel at the back
text: Panel height
text: Set in from rear
summary: Drawers and runners
text: Runner clearance each side
text: Height clearance
text: Space behind runner
checkbox: Box has an inner front
text: Runner lengths you can buy
summary: Checks
text: Longest shelf (18 mm board)
text: Widest single door
text: Depth for hangers
text: Room height (0 = not checked)
h3: Variables
text: New variable
text: Value or formula
`,
  'desk-gables': `
## compose, nothing selected
h2: Compose
summary: Structure
## configure
h3: Desk
text: Width
text: Height
text: Depth
summary: Construction
text: Top overhang at the front
checkbox: Modesty panel at the back
text: Panel height
text: Set in from rear
summary: Checks
text: Longest shelf (18 mm board)
text: Widest single door
text: Depth for hangers
text: Room height (0 = not checked)
h3: Variables
text: New variable
text: Value or formula
`,
};

describe.each(WIDTHS)('Inspector sections at %i px', (width) => {
  it.each(Object.keys(DESKTOP))('template %s', (id) => {
    const want = DESKTOP[id].replace(/^\n|\n$/g, '');
    // The phone panel is the same list without its folds (ADR-295: no folds in the phone panel, the canvas editor is
    // on by default): the headings and fields keep their order, the `summary` lines are gone.
    const expected =
      width === 1280
        ? want
        : want
            .split('\n')
            .filter((l) => !l.startsWith('summary: '))
            .join('\n');
    expect(scenarios(id, width)).toBe(expected);
  });
});

// ---- field -> store action ----------------------------------------------------------------------------------------

type Action = 'updateCabinet' | 'updateCorner' | 'updateDesk' | 'updatePanelSet';

/** Replaces the store action `name` with a spy that still calls the real one. */
function spy(name: Action) {
  const real = REAL[name] as (...a: unknown[]) => unknown;
  const fn = vi.fn((...a: unknown[]) => real(...a));
  act(() => useDesign.setState({ [name]: fn } as never));
  return fn;
}

const TABLE: { template: string; label: string; typed: string; action: Action; patch: object }[] = [
  {
    template: 'sideboard',
    label: 'Width',
    typed: '1500',
    action: 'updateCabinet',
    patch: { width: 1500 },
  },
  {
    template: 'sideboard',
    label: 'Height',
    typed: '900',
    action: 'updateCabinet',
    patch: { height: 900 },
  },
  {
    template: 'sideboard',
    label: 'Depth',
    typed: '400',
    action: 'updateCabinet',
    patch: { depth: 400 },
  },
  {
    template: 'sideboard',
    label: 'Plinth height',
    typed: '90',
    action: 'updateCabinet',
    patch: { plinthHeight: 90 },
  },
  {
    template: 'corner-l',
    label: 'Height',
    typed: '800',
    action: 'updateCorner',
    patch: { height: 800 },
  },
  {
    template: 'desk-pedestal',
    label: 'Width',
    typed: '1500',
    action: 'updateDesk',
    patch: { width: 1500 },
  },
  {
    template: 'desk-pedestal',
    label: 'Depth',
    typed: '650',
    action: 'updateDesk',
    patch: { depth: 650 },
  },
];

describe.each(WIDTHS)('Inspector field -> store action at %i px', (width) => {
  it.each(TABLE)(
    '$template: $label calls $action',
    async ({ template, label, typed, action, patch }) => {
      stubWidth(width);
      act(() => useDesign.getState().load(templates.find((x) => x.id === template)!.create()));
      const fn = spy(action);
      const user = userEvent.setup();
      const { getByLabelText } = render(<Inspector mode="configure" />);
      const field = getByLabelText(label, { selector: 'input' });
      await user.clear(field);
      await user.type(field, typed);
      await user.tab();
      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn.mock.calls[0][0]).toMatchObject(patch);
    },
  );
});

describe('Inspector field -> store action, other fields', () => {
  it('Box has an inner front (desk) calls updateDesk with drawers.innerFront false, and undefined when turned back on', async () => {
    stubWidth(1280);
    act(() => useDesign.getState().load(templates.find((x) => x.id === 'desk-pedestal')!.create()));
    const fn = spy('updateDesk');
    const user = userEvent.setup();
    const { getByLabelText } = render(<Inspector mode="configure" />);
    await user.click(getByLabelText('Box has an inner front'));
    expect(fn.mock.lastCall![0]).toMatchObject({ drawers: { innerFront: false } });
    await user.click(getByLabelText('Box has an inner front'));
    expect(
      (fn.mock.lastCall![0] as { drawers: { innerFront?: boolean } }).drawers.innerFront,
    ).toBeUndefined();
  });

  it('the loose panel Length field calls updatePanelSet', async () => {
    stubWidth(1280);
    act(() => useDesign.getState().load(templates.find((x) => x.id === 'panels')!.create()));
    const fn = spy('updatePanelSet');
    const user = userEvent.setup();
    const { getByLabelText } = render(<Inspector mode="configure" />);
    const field = getByLabelText('Length', { selector: 'input' });
    await user.clear(field);
    await user.type(field, '700');
    await user.tab();
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
