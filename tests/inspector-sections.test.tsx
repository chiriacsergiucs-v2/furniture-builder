// @vitest-environment jsdom
// MU-04 part A (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, MU-04; testing-audit.md section 6.1):
// characterization of the piece editor, `Inspector` (src/ui/Inspector.tsx), rendered directly with preset stores.
// 1. For every product kind the store can hold (cabinet, blind and L-shaped corner, desk with a pedestal and with
//    gables, loose panels, an appliance panel, a table and a bed frame, a catalog kit) x selection (nothing, the whole
//    piece, each space root, a nested split, a drawer bank, a bay with a door) x mode (`compose`, `configure`, the two
//    values of the `mode` prop; uiStore's place mode is not read by Inspector) x width (390 and 1280 px), the ordered
//    outline — headings, fold titles, named groups, fields and buttons by accessible name — against the committed
//    golden tests/fixtures/inspector-sections.golden.json. `WRITE_GOLDEN=1 pnpm exec vitest run
//    tests/inspector-sections.test.tsx` rewrites it (the repo's golden pattern, tests/diagnostic-golden.test.ts).
// 2. The field → store action table: typing a value in a field calls one store action and changes one design value.
// Pins current behaviour; tests only (no file under src/ changes).
//
// Browser only (jsdom computes no layout and applies no CSS; these stay with the browser scripts, MU-06):
// - where each section is drawn, the drawer's height and scrolling, and whether a closed fold hides its fields (the
//   outline lists hidden fields too and says whether each fold is open);
// - the hover preview of a structure row (`(hover: hover)` never matches here);
// - the canvas editor's flat groups (`useCanvas`), which need the phone canvas editor mounted around the Inspector.
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { custom } from '../src/core/catalog/custom';
import { frame, panel } from '../src/core/catalog/helpers';
import { insertVariant } from '../src/core/catalog';
import { productRoots, templates } from '../src/core/design';
import type { Selection } from '../src/core/selectPath';
import type { Design, Space } from '../src/core/types';
import { useAsk } from '../src/store/confirmStore';
import { useDesign } from '../src/store/designStore';
import { useUi } from '../src/store/uiStore';
import { Inspector } from '../src/ui/Inspector';
import { outline, stubWidth } from './helpers/outline';

const WIDTHS = [1280, 390] as const;
const MODES = ['compose', 'configure'] as const;
const tpl = (id: string) => templates.find((x) => x.id === id)!.create();

function kit(): Design {
  const family = custom.find((f) => f.variants.some((v) => v.kit))!;
  return insertVariant(
    family,
    family.variants.find((v) => v.kit)!,
  )!;
}

/** Every product kind the store can hold, one representative each (two where the editor branches on a variant). */
const KINDS: { name: string; create: () => Design }[] = [
  { name: 'cabinet (sideboard)', create: () => tpl('sideboard') },
  { name: 'corner (blind)', create: () => tpl('corner-blind') },
  { name: 'corner (L-shape)', create: () => tpl('corner-l') },
  { name: 'desk (pedestal)', create: () => tpl('desk-pedestal') },
  { name: 'desk (gables)', create: () => tpl('desk-gables') },
  { name: 'panels (loose)', create: () => tpl('panels') },
  { name: 'panel (dishwasher)', create: () => panel('Dishwasher front', 'dishwasher') },
  { name: 'frame (table)', create: () => frame('Table', 'table') },
  { name: 'frame (bed)', create: () => frame('Bed', 'bed') },
  { name: 'kit (catalog)', create: kit },
];

const walk = (s: Space): Space[] => [s, ...(s.kind === 'split' ? s.children.flatMap(walk) : [])];

/** The selections a kind offers: nothing, the whole piece, each space root, and the first space of each shape. */
function selections(d: Design): [string, Selection][] {
  const out: [string, Selection][] = [
    ['nothing', undefined],
    ['whole piece', null],
  ];
  const roots = productRoots(d.product);
  roots.forEach((r, i) => out.push([`root ${i + 1}`, r.root.id]));
  const all = roots.flatMap((r) => walk(r.root).slice(1));
  const first = (label: string, f: (s: Space) => boolean) => {
    const s = all.find(f);
    if (s) out.push([label, s.id]);
  };
  first('nested split', (s) => s.kind === 'split');
  first('drawer bank', (s) => s.kind === 'drawers');
  first('bay with a door', (s) => s.kind !== 'split' && s.front?.kind === 'doors');
  return out;
}

const uiStart = useUi.getState();
const st = () => useDesign.getState();

function show(d: Design, sel: Selection, mode: (typeof MODES)[number]) {
  useUi.setState(uiStart, true);
  act(() => {
    st().load(d);
    st().select(sel);
  });
  return render(<Inspector mode={mode} />);
}

beforeEach(() => stubWidth(1280));
afterEach(cleanup);

describe('Inspector sections (MU-04, testing-audit 6.1)', () => {
  const now: Record<string, string[]> = {};
  const designs = new Map(KINDS.map((k) => [k.name, k.create()]));

  describe.each(WIDTHS)('at %ipx', (width) => {
    it.each(KINDS.map((k) => k.name))('%s: the outline of each selection and mode', (name) => {
      stubWidth(width);
      const d = designs.get(name)!;
      for (const [sel, id] of selections(d))
        for (const mode of MODES) {
          // Settings (`configure`) edits the whole piece whatever is selected: recorded once, under nothing.
          if (mode === 'configure' && sel !== 'nothing') continue;
          const { container, unmount } = show(d, id, mode);
          now[`${name} | ${sel} | ${mode} | ${width}`] = outline(container);
          unmount();
        }
    });
  });

  it('Settings shows the same editor whatever is selected', () => {
    for (const k of KINDS) {
      const d = designs.get(k.name)!;
      const seen = selections(d).map(([, id]) => {
        const { container, unmount } = show(d, id, 'configure');
        const o = outline(container);
        unmount();
        return o;
      });
      for (const o of seen) expect(o, k.name).toEqual(seen[0]);
    }
  });

  afterAll(() => {
    const file = join(
      dirname(fileURLToPath(import.meta.url)),
      'fixtures/inspector-sections.golden.json',
    );
    if (process.env.WRITE_GOLDEN) writeFileSync(file, `${JSON.stringify(now, null, 1)}\n`);
    expect(existsSync(file), 'golden missing: run WRITE_GOLDEN=1').toBe(true);
    const golden = JSON.parse(readFileSync(file, 'utf8')) as Record<string, string[]>;
    expect(Object.keys(now).sort()).toEqual(Object.keys(golden).sort());
    for (const key of Object.keys(golden)) expect(now[key], key).toEqual(golden[key]);
  });
});

/** Records the store actions the UI calls (outermost call only; actions calling actions are not counted). */
function spyActions() {
  const calls: string[] = [];
  const s = st() as unknown as Record<string, unknown>;
  const originals: Record<string, unknown> = {};
  const wrapped: Record<string, unknown> = {};
  let depth = 0;
  for (const [k, v] of Object.entries(s)) {
    if (typeof v !== 'function') continue;
    originals[k] = v;
    wrapped[k] = (...a: unknown[]) => {
      if (depth === 0) calls.push(k);
      depth++;
      try {
        return (v as (...x: unknown[]) => unknown)(...a);
      } finally {
        depth--;
      }
    };
  }
  // Inside act: the components re-render with the recorders before the first click.
  act(() => useDesign.setState(wrapped as never));
  return { calls, restore: () => act(() => useDesign.setState(originals as never)) };
}

const params = () => st().design.product.params as unknown as Record<string, unknown>;

/** Field → store action: the field (by its label), the value typed, the action called and the design value read. */
const ACTIONS: {
  kind: string;
  sel: string;
  mode: (typeof MODES)[number];
  field: string;
  value: string;
  action: string;
  read: () => unknown;
}[] = [
  {
    kind: 'cabinet (sideboard)',
    sel: 'nothing',
    mode: 'configure',
    field: 'Width',
    value: '1500',
    action: 'updateCabinet',
    read: () => params().width,
  },
  {
    kind: 'cabinet (sideboard)',
    sel: 'nothing',
    mode: 'configure',
    field: 'Plinth height',
    value: '120',
    action: 'updateCabinet',
    read: () => params().plinthHeight,
  },
  {
    kind: 'cabinet (sideboard)',
    sel: 'whole piece',
    mode: 'compose',
    field: 'Height',
    value: '900',
    action: 'resizePiece',
    read: () => params().height,
  },
  {
    kind: 'corner (blind)',
    sel: 'nothing',
    mode: 'configure',
    field: 'Depth',
    value: '600',
    action: 'updateCorner',
    read: () => params().depth,
  },
  {
    kind: 'desk (pedestal)',
    sel: 'nothing',
    mode: 'configure',
    field: 'Width',
    value: '1500',
    action: 'updateDesk',
    read: () => params().width,
  },
  {
    kind: 'panels (loose)',
    sel: 'nothing',
    mode: 'configure',
    field: 'Length',
    value: '700',
    action: 'updatePanelSet',
    read: () => (params().panels as { length: number }[])[0].length,
  },
  {
    kind: 'panel (dishwasher)',
    sel: 'nothing',
    mode: 'configure',
    field: 'Width',
    value: '600',
    action: 'updatePanel',
    read: () => params().width,
  },
  {
    kind: 'frame (table)',
    sel: 'nothing',
    mode: 'configure',
    field: 'Leg width',
    value: '70',
    action: 'updateFrame',
    read: () => (params().leg as { w: number }).w,
  },
];

describe('Inspector field → store action (MU-04, testing-audit 6.1)', () => {
  it.each(ACTIONS.map((r) => [`${r.kind} | ${r.sel} | ${r.mode} | ${r.field}`, r] as const))(
    '%s',
    (_, r) => {
      const d = KINDS.find((k) => k.name === r.kind)!.create();
      const sel = selections(d).find(([s]) => s === r.sel)![1];
      show(d, sel, r.mode);
      const spy = spyActions();
      try {
        const input = screen.getAllByLabelText(r.field)[0] as HTMLInputElement;
        fireEvent.change(input, { target: { value: r.value } });
        fireEvent.blur(input);
        expect(spy.calls).toEqual([r.action]);
        expect(r.read()).toBe(Number(r.value));
      } finally {
        spy.restore();
      }
    },
  );
});

const spaceIn = (id: string): Space | undefined => {
  const prod = st().design.product;
  for (const r of productRoots(prod)) {
    const s = walk(r.root).find((x) => x.id === id);
    if (s) return s;
  }
  return undefined;
};

/** Compose controls → store action: a click on a control of the selected space, the action and the space's new value. */
const CLICKS: {
  kind: string;
  sel: string;
  role: 'button' | 'radio';
  name: string;
  action: string;
  /** The question asked first (ADR-246), answered yes; the action runs only after it. */
  confirm?: string;
  read: (space: Space | undefined) => unknown;
  want: unknown;
}[] = [
  {
    kind: 'cabinet (sideboard)',
    sel: 'drawer bank',
    role: 'button',
    name: 'More drawers',
    action: 'updateSpace',
    read: (s) => (s as Extract<Space, { kind: 'drawers' }>).count,
    want: 4,
  },
  {
    kind: 'cabinet (sideboard)',
    sel: 'bay with a door',
    role: 'radio',
    name: 'Drawers',
    confirm: 'Change what goes here? The shelves settings of this space are reset.',
    action: 'updateSpace',
    read: (s) => s?.kind,
    want: 'drawers',
  },
  {
    kind: 'cabinet (sideboard)',
    sel: 'bay with a door',
    role: 'radio',
    name: 'Pair',
    action: 'updateSpace',
    read: (s) => s?.front?.kind === 'doors' && s.front.count,
    want: 2,
  },
  {
    kind: 'desk (pedestal)',
    sel: 'root 1',
    role: 'button',
    name: 'More drawers',
    action: 'updateSpace',
    read: (s) => (s as Extract<Space, { kind: 'drawers' }>).count,
    want: 4,
  },
];

describe('Inspector compose control → store action (MU-04, testing-audit 6.1)', () => {
  it.each(CLICKS.map((r) => [`${r.kind} | ${r.sel} | ${r.role} ${r.name}`, r] as const))(
    '%s',
    async (_, r) => {
      const d = KINDS.find((k) => k.name === r.kind)!.create();
      const id = selections(d).find(([s]) => s === r.sel)![1] as string;
      show(d, id, 'compose');
      useAsk.setState({ ask: null });
      const spy = spyActions();
      try {
        fireEvent.click(screen.getAllByRole(r.role, { name: r.name })[0]);
        if (r.confirm) {
          await act(async () => {});
          const ask = useAsk.getState().ask;
          expect(ask?.message).toBe(r.confirm);
          expect(spy.calls).toEqual([]);
          await act(async () => ask!.resolve(true));
        } else expect(useAsk.getState().ask).toBeNull();
        expect(spy.calls).toEqual([r.action]);
        expect(r.read(spaceIn(id))).toBe(r.want);
      } finally {
        spy.restore();
      }
    },
  );
});
