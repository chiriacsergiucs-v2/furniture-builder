// Closed cells (ADR-293): the infill panels, their fixing, the checks, the stagger carry-over and the printed names.
import { beforeEach, describe, expect, it } from 'vitest';
import { setPrintLang } from '@furniture-builder/i18n/print';
import { buildModel } from '@furniture-builder/core/build';
import { cutlist } from '@furniture-builder/core/cutlist';
import {
  cornerDefaults,
  deskDefaults,
  mm,
  SCHEMA_VERSION,
  templates,
  upgradeDesign,
  validateDesign,
  wrap,
} from '@furniture-builder/core/design';
import { withInfill } from '@furniture-builder/core/infill';
import { cutlistCsvRo, hardwareRo } from '@furniture-builder/core/ro';
import { shoppingList } from '@furniture-builder/core/shopping';
import { refreshStagger, rowSpans } from '@furniture-builder/core/stagger';
import type { CabinetParams, Design, InfillFace, Space } from '@furniture-builder/core/types';
import { withWallHung } from '@furniture-builder/core/wallHung';
import { useDesign } from '../src/store/designStore';

type Empty = Extract<Space, { kind: 'empty' }>;

/** A 1000 × 1200 × 300 mm bookcase split in two; its left cell is closed on `infill`. */
function bookcase(
  infill: InfillFace,
  back: CabinetParams['back'] = 'none',
  extra: Partial<Empty> = {},
): Design {
  const d = templates.find((t) => t.id === 'bookcase')!.create();
  if (d.product.kind !== 'cabinet') throw Error('not a cabinet');
  const interior: Space = {
    id: 'root',
    kind: 'split',
    axis: 'x',
    sizes: [mm(400), { mode: 'fr', value: 1 }],
    children: [
      { id: 'cell', kind: 'empty', infill, ...extra },
      { id: 'open', kind: 'empty' },
    ],
  };
  const params = { ...d.product.params, width: 1000, height: 1200, depth: 300, back, interior };
  return { ...d, product: { ...d.product, params } };
}
const infills = (d: Design) => buildModel(d).panels.filter((p) => p.role === 'infill');
const errors = (d: Design) =>
  buildModel(d)
    .diagnostics.filter((x) => x.severity === 'error')
    .map((x) => x.code);

beforeEach(() => setPrintLang('ro'));

describe('closed cells (ADR-293)', () => {
  it.each([
    ['front', [282]],
    ['rear', [0]],
    ['both', [282, 0]],
  ] as const)('%s builds one panel per face, the size of the opening, flush', (face, z) => {
    const d = bookcase(face);
    const cell = buildModel(d).spaces.find((s) => s.nodeId === 'cell')!.box;
    const panels = infills(d);
    expect(errors(d)).toEqual([]);
    expect(cell.w).toBe(400);
    expect(panels.map((p) => p.box.z)).toEqual(z);
    for (const p of panels) {
      expect(p.box).toMatchObject({ x: cell.x, y: cell.y, w: cell.w, h: cell.h, d: 18 });
      expect(p.banded).toEqual([]);
      expect(d.product.kind === 'cabinet' && d.product.params.bodyMaterialId).toBe(p.materialId);
    }
  });

  it('a cell without room for its panels is an error, not an overlap', () => {
    const d = bookcase('both');
    if (d.product.kind !== 'cabinet') throw Error();
    d.materials = d.materials.map((m) => (m.id === 'pal18' ? { ...m, thickness: 200 } : m));
    expect(infills(d)).toEqual([]);
    expect(errors(d).length).toBeGreaterThan(0);
  });

  it('rear and both are refused on a piece with a back, front is not', () => {
    const msg = 'A closed panel on the rear needs a piece with no back.';
    for (const back of ['applied', 'inset'] as const) {
      expect(validateDesign(bookcase('front', back))).toEqual([]);
      for (const face of ['rear', 'both'] as const) {
        expect(validateDesign(bookcase(face, back))).toContain(msg);
        expect(errors(bookcase(face, back))).toContain('infill-back');
        expect(infills(bookcase(face, back))).toEqual([]);
      }
    }
    expect(validateDesign(bookcase('both'))).toEqual([]);
  });

  it('works in an open corner unit, and a desk drawer unit takes only the front', () => {
    const cell = (id: string, infill: InfillFace): Space => ({ id, kind: 'empty', infill });
    const corner = (back: 'none' | 'applied') =>
      wrap('Corner', {
        kind: 'corner',
        id: 'c',
        params: {
          ...cornerDefaults('l-shape'),
          back,
          interior: cell('a', 'both'),
          wingInterior: cell('b', 'rear'),
        },
      });
    expect(validateDesign(corner('none'))).toEqual([]);
    expect(errors(corner('none'))).toEqual([]);
    expect(infills(corner('none'))).toHaveLength(3);
    expect(validateDesign(corner('applied'))).toHaveLength(1);
    const desk = (infill: InfillFace) => {
      const params = deskDefaults();
      return wrap('Desk', {
        kind: 'desk',
        id: 'k',
        params: { ...params, pedestal: { ...params.pedestal, left: cell('l', infill) } },
      });
    };
    expect(validateDesign(desk('front'))).toEqual([]);
    expect(infills(desk('front'))).toHaveLength(1);
    expect(validateDesign(desk('rear'))).toHaveLength(1);
  });

  it('a front or an appliance niche on a closed cell is the error infill-front', () => {
    expect(errors(bookcase('front', 'none', { front: { kind: 'doors', count: 1 } }))).toEqual([
      'infill-front',
    ]);
    const appliance = { kind: 'other', w: 100, h: 100, d: 100 } as const;
    expect(errors(bookcase('front', 'none', { appliance }))).toEqual(['infill-front']);
  });

  it('needs schemaVersion 19; older designs load; an unknown face is refused', () => {
    expect(SCHEMA_VERSION).toBe(19);
    expect(validateDesign({ ...bookcase('front'), schemaVersion: 18 })).toEqual([
      'Closed panels need schemaVersion 19',
    ]);
    const old = { ...templates[0].create(), schemaVersion: 18 as const };
    expect(validateDesign(old)).toEqual([]);
    expect(upgradeDesign(old).schemaVersion).toBe(19);
    expect(validateDesign(bookcase('top' as InfillFace))).toEqual(['Invalid closed panel']);
  });

  it('schedules one "Infill fixing — choose" per panel, to choose in the shopping list', () => {
    for (const [face, n] of [
      ['front', 1],
      ['rear', 1],
      ['both', 2],
    ] as const) {
      const d = bookcase(face);
      const model = buildModel(d);
      const items = model.hardware.filter((h) => h.kind === 'infill-fixing');
      expect(items.map((h) => [h.label, h.quantity])).toEqual(
        Array.from({ length: n }, () => ['Infill fixing — choose', 1]),
      );
      expect(hardwareRo(items[0]).item).toBe('Prindere panou de închidere: la alegere');
      const lines = shoppingList({
        rows: cutlist(model, d.materials),
        materials: d.materials,
        hardware: items,
        sheets: null,
      });
      expect(lines.filter((l) => l.label === 'Infill fixing — choose')).toHaveLength(n);
      expect(lines.find((l) => l.label === 'Infill fixing — choose')!.section).toBe('choose');
    }
  });

  it('after Randomize, a span that keeps its id keeps its infill', () => {
    const d = bookcase('front');
    if (d.product.kind !== 'cabinet') throw Error();
    d.product.params.width = 1200;
    d.product.params.interior = {
      id: 'rows',
      kind: 'split',
      axis: 'y',
      sizes: [1, 1, 1].map((value) => ({ mode: 'fr', value })),
      // Row 1 is one closed cell: divided, its panel goes to its first span, as other contents do.
      children: ['r1', 'r2', 'r3'].map((id, i) => ({
        id,
        kind: 'empty',
        ...(i ? {} : { infill: 'front' as const }),
      })),
      stagger: { widths: [200, 280, 360], seed: 1 },
    };
    const run = (x: Design) => refreshStagger(x, buildModel(x));
    const rows = (x: Design) => {
      const s = x.product.kind === 'cabinet' ? x.product.params.interior : null;
      if (s?.kind !== 'split') throw Error();
      return s;
    };
    const spans = (r: Space) => (r.kind === 'split' ? r.children : []);
    let cur = run(d);
    expect(spans(rows(cur).children[0])[0]).toMatchObject({ id: 'r1-s1', infill: 'front' });
    // Close the first span of every row, then randomize.
    const close = rows(cur).children.map((r) =>
      r.kind === 'split'
        ? { ...r, children: r.children.map((c, j) => (j ? c : withInfill(c, 'both'))) }
        : r,
    );
    const ids = close.flatMap((r) => spans(r).slice(0, 1)).map((c) => c.id);
    expect(ids).toHaveLength(3);
    const sizes = () => rows(cur).children.map((r) => rowSpans(r, 0));
    const before = JSON.stringify(sizes());
    const s = { ...rows(cur), children: close, stagger: { ...rows(cur).stagger!, seed: 7 } };
    if (cur.product.kind !== 'cabinet') throw Error();
    cur = run({
      ...cur,
      product: { ...cur.product, params: { ...cur.product.params, interior: s } },
    });
    expect(JSON.stringify(sizes())).not.toBe(before);
    const kept = rows(cur).children.flatMap((r) => spans(r).filter((c) => ids.includes(c.id)));
    expect(kept.map((c) => c.kind === 'empty' && c.infill)).toEqual(['both', 'both', 'both']);
    expect(infills(cur)).toHaveLength(6);
  });

  it('the cut list and the printed parts list show each infill with its size', () => {
    const d = bookcase('both');
    const h = infills(d)[0].box.h;
    const rows = cutlist(buildModel(d), d.materials).filter((r) =>
      r.labels.includes('Infill panel'),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ length: h, width: 400, quantity: 2, edgesL: 0, edgesW: 0 });
    const line = (lang: 'ro' | 'ru' | 'en') => {
      setPrintLang(lang);
      return cutlistCsvRo(rows).split('\r\n')[1];
    };
    expect(line('ro')).toMatch(new RegExp(`^Panou de închidere;.*;18;${h};400;2;`));
    expect(line('ru')).toContain('Панель глухая вкладная');
    expect(line('en')).toContain('Infill panel');
  });

  it('giving the piece a back removes the rear panels, so the design still loads', () => {
    const st = useDesign.getState;
    st().load(bookcase('both'));
    st().updateCabinet({ back: 'applied' });
    expect(validateDesign(st().design)).toEqual([]);
    expect(infills(st().design)).toHaveLength(1);
    st().load(bookcase('rear'));
    st().updateCabinet({ mount: 'wall', back: 'inset', backInset: 18 });
    expect(validateDesign(st().design)).toEqual([]);
    expect(infills(st().design)).toEqual([]);
    st().undo();
    expect(infills(st().design)).toHaveLength(1);
    const open = bookcase('both');
    if (open.product.kind !== 'cabinet') throw Error();
    open.product.params.twoFaced = true;
    expect(validateDesign(withWallHung(open, 18))).toEqual([]);
  });
});
