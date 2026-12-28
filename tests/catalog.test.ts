import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildModel } from '@furniture-builder/core/build';
import {
  catalogFamilies,
  FUNCTIONS,
  insertable,
  insertVariant,
  ROOMS,
  startFamilies,
  BUILT_CAPABILITIES,
  setSafetyConfirmed,
} from '@furniture-builder/core/catalog';
import { VARIANT_RO } from '@furniture-builder/core/catalog/ro';
import {
  CATALOG_BEGIN,
  CATALOG_END,
  catalogMarkdown,
} from '@furniture-builder/core/catalog/markdown';
import { variantSize } from '@furniture-builder/core/catalog/size';
import { cutlist } from '@furniture-builder/core/cutlist';
import { templates, validateDesign } from '@furniture-builder/core/design';
import { withClosedPattern, withInfill, type ClosedPattern } from '@furniture-builder/core/infill';
import type { Design, Space } from '@furniture-builder/core/types';
import { finderFamilies, NO_FILTER } from '../src/ui/catalogFinder';

/** Warnings a shipped variant may carry at its default size, each by design (ADR-035 compliance). */
// 'not-assembled': every loose panel set says its assembly is not modelled (ADR-041).
const EXPECTED_WARNINGS = new Set([
  'internal-drawers',
  'hardware-to-choose',
  'flap-fitting',
  'shelf-support',
  'not-assembled',
]);
// Long frames carry the "centre leg" reminder by design.
const EXTRA: Record<string, string[]> = {
  // The drawer cabinet's fixings to the frame are not listed (ADR-331).
  'bed-drawers': ['under-unit-fixing'],
  'sofa-3-frame': ['frame-span'],
  'sectional-main': ['frame-span'],
  'lounger-flat': ['frame-span'],
  'sink-u-drawer': ['u-cut-trap'],
  'office-chair-reference': ['bought-base'],
};

describe('template catalog (ADR-032, ADR-033, ADR-039)', () => {
  it('every family has 1–12 variants, known rooms and function, unique ids', () => {
    const ids = new Set<string>(),
      vids = new Set<string>();
    for (const f of catalogFamilies) {
      expect(f.variants.length, f.id).toBeGreaterThanOrEqual(1);
      expect(f.variants.length, f.id).toBeLessThanOrEqual(12);
      expect(FUNCTIONS).toContain(f.function);
      for (const r of f.rooms) expect(ROOMS).toContain(r);
      expect(ids.has(f.id)).toBe(false);
      ids.add(f.id);
      for (const v of f.variants) {
        expect(vids.has(v.id), v.id).toBe(false);
        vids.add(v.id);
      }
      expect(f.structure.length).toBeGreaterThan(10);
      expect(f.configurations.length).toBeGreaterThan(0);
    }
    expect(catalogFamilies).toHaveLength(45);
  });
  it('kitchen cabinets carry the most variants, simple open storage the fewest', () => {
    const avg = (fn: string) => {
      const l = catalogFamilies.filter((f) => f.function === fn);
      return l.reduce((n, f) => n + f.variants.length, 0) / l.length;
    };
    expect(avg('kitchen')).toBeGreaterThan(avg('storage'));
    expect(catalogFamilies.find((f) => f.id === 'bookcase')!.variants).toHaveLength(1);
  });
  it('every insertable variant validates and builds without errors; warnings are only the documented ones', () => {
    for (const f of catalogFamilies)
      for (const v of f.variants) {
        if (!insertable(v)) continue;
        const d = insertVariant(f, v)!;
        expect(validateDesign(d), `${f.id}/${v.id}`).toEqual([]);
        const m = buildModel(d);
        expect(
          m.diagnostics.filter((x) => x.severity === 'error'),
          `${f.id}/${v.id}`,
        ).toEqual([]);
        const allowed = new Set([...EXPECTED_WARNINGS, ...(EXTRA[v.id] ?? [])]);
        expect(
          m.diagnostics.filter((x) => !allowed.has(x.code)).map((x) => x.code),
          `${f.id}/${v.id}`,
        ).toEqual([]);
      }
  });
  it('a ready family starts with an insertable default; reference families stay out of Start from', () => {
    for (const f of catalogFamilies.filter((x) => x.support === 'ready'))
      expect(insertable(f.variants[0]), f.id).toBe(true);
    // No shipped family is `reference`, so one is made from a ready one: only its support differs.
    const ready = catalogFamilies.find((x) => x.support === 'ready')!;
    expect(startFamilies([ready])).toEqual([ready]);
    expect(startFamilies([{ ...ready, support: 'reference' }])).toEqual([]);
  });
  it('a variant with unmet requirements cannot be inserted, and says what it waits for', () => {
    const waiting = catalogFamilies.flatMap((f) =>
      f.variants
        .filter((v) => v.requires.some((c) => !BUILT_CAPABILITIES.has(c)))
        .map((v) => ({ f, v })),
    );
    expect(waiting.length).toBeGreaterThan(0);
    for (const { f, v } of waiting) expect(insertVariant(f, v), v.id).toBeNull();
    const bunk = catalogFamilies.find((f) => f.id === 'bunk-bed')!.variants[0];
    expect(bunk.create).toBeDefined(); // built geometry, gated until safety values are confirmed
    expect(insertable(bunk)).toBe(false);
  });
  it('insert = deep copy: new id each time, origin recorded, the shipped data untouched', () => {
    const f = catalogFamilies.find((x) => x.id === 'wardrobe')!;
    const v = f.variants[0];
    const a = insertVariant(f, v, '2026-10-23T00:00:00.000Z')!,
      b = insertVariant(f, v)!;
    expect(a.id).not.toBe(b.id);
    expect(a.catalog?.origin).toMatchObject({
      catalogId: 'wardrobe',
      variantId: 'wardrobe',
      revision: 1,
      takenAt: '2026-10-23T00:00:00.000Z',
    });
    const width = (d: Design) => (d.product.params as { width?: number }).width;
    const before = JSON.stringify(width(v.create!()));
    if (a.product.kind === 'cabinet') a.product.params.width = 9999;
    expect(JSON.stringify(width(v.create!()))).toBe(before);
    const hw = catalogFamilies.find((x) => x.id === 'pullout-base')!;
    expect(insertVariant(hw, hw.variants[0])!.catalog?.hardwareToChoose).toBe('pull-out frame');
  });
  it('more than 100 items; every family has at least one item that opens; every item has a Romanian name', () => {
    const all = catalogFamilies.flatMap((f) => f.variants);
    expect(all.length).toBeGreaterThan(100);
    for (const f of catalogFamilies.filter((x) => x.support !== 'safety'))
      expect(f.variants.some(insertable), f.id).toBe(true);
    for (const v of all) expect(VARIANT_RO[v.id], v.id).toBeTruthy();
  });
  it('safety-regulated items open once the user confirms they check them, and keep their warning', () => {
    const bunk = catalogFamilies.find((f) => f.id === 'bunk-bed')!;
    expect(insertVariant(bunk, bunk.variants[0])).toBeNull();
    setSafetyConfirmed(true);
    try {
      const d = insertVariant(bunk, bunk.variants[0])!;
      expect(buildModel(d).diagnostics.map((x) => x.code)).toContain('safety-not-checked');
      expect(buildModel(d).diagnostics.filter((x) => x.severity === 'error')).toEqual([]);
    } finally {
      setSafetyConfirmed(false);
    }
  });
  it('the ten existing templates are kept as variant ids', () => {
    const vids = new Set(catalogFamilies.flatMap((f) => f.variants.map((v) => v.id)));
    for (const t of templates) expect(vids.has(t.id), t.id).toBe(true);
  });
  it('docs/catalog.md lists exactly the families and variants in code', () => {
    const path = new URL('../docs/catalog.md', import.meta.url);
    const doc = readFileSync(path, 'utf8');
    const block = `${CATALOG_BEGIN}\n${catalogMarkdown()}\n${CATALOG_END}`;
    const re = /<!-- catalog:begin[\s\S]*?<!-- catalog:end -->/;
    if (process.env.UPDATE_CATALOG_DOC) writeFileSync(path, doc.replace(re, block));
    expect(readFileSync(path, 'utf8').match(re)?.[0]).toBe(block);
  });
});

describe('brand entries from the catalog feed (ADR-027, ADR-029)', () => {
  it('a brand entry opens as a copy with its origin; the shipped entry is unchanged', async () => {
    const { brandEntries, copyBrandEntry } = await import('@furniture-builder/core/catalog/brands');
    expect(Array.isArray(brandEntries)).toBe(true);
    const design = {
      ...templates[1].create(),
      catalog: {
        brand: 'IKEA',
        productName: 'BILLY 80',
        category: 'Bookcase',
        origin: {
          catalogId: 'x',
          revision: 1,
          productName: 'BILLY 80',
          sourceUrl: 'https://www.ikea.com/x.pdf',
          takenAt: 't',
        },
      },
    };
    const entry = { catalogId: 'ikea-billy-80', design };
    const before = JSON.stringify(entry);
    const copy = copyBrandEntry(entry, 'new-id', '2026-10-23T00:00:00Z');
    expect(copy.id).toBe('new-id');
    expect(copy.catalog?.origin).toMatchObject({
      catalogId: 'ikea-billy-80',
      brand: 'IKEA',
      productName: 'BILLY 80',
      sourceUrl: 'https://www.ikea.com/x.pdf',
    });
    expect(validateDesign(copy)).toEqual([]);
    expect(JSON.stringify(entry)).toBe(before);
  });
});

// G-484: the size Start from shows before a built-in template's description comes from the row's model bounds.
describe('variantSize (G-484)', () => {
  const size = (id: string) => {
    const f = catalogFamilies.find((x) => x.variants.some((v) => v.id === id))!;
    return variantSize(
      f,
      f.variants.find((v) => v.id === id)!,
    );
  };
  it('reads W × H × D from the built model, plinth included', () => {
    expect(size('base-door')).toBe('600 × 820 × 578');
    expect(size('corner-blind')).toBe('1000 × 820 × 578');
    expect(size('corner-l')).toBe('900 × 820 × 900');
    expect(size('desk-pedestal')).toBe('1400 × 750 × 700');
    expect(size('desk-gables')).toBe('1200 × 750 × 600');
  });
});

// ADR-294: the divider open on both sides, six staggered rows with one closed cell each, its faces on the user's choice.
describe('Room divider, open both sides (ADR-294)', () => {
  const family = catalogFamilies.find((f) => f.id === 'room-divider')!;
  const variant = family.variants.find((v) => v.id === 'room-divider-open')!;
  const divider = (pattern?: ClosedPattern): Design => {
    const d = insertVariant(family, variant)!;
    return pattern ? { ...d, product: withClosedPattern(d.product, pattern) } : d;
  };
  const params = (d: Design) => {
    if (d.product.kind !== 'cabinet') throw Error('not a cabinet');
    return d.product.params;
  };
  const rows = (d: Design): Space[] => {
    const i = params(d).interior;
    if (i.kind !== 'split') throw Error('not divided');
    return i.children;
  };
  const cells = (row: Space): Space[] => (row.kind === 'split' ? row.children : [row]);
  const faces = (d: Design) =>
    rows(d).map((r) => cells(r).flatMap((c) => (c.kind === 'empty' && c.infill) || []));
  const infills = (d: Design) => buildModel(d).panels.filter((p) => p.role === 'infill');

  it('is found by "room divider" and gives 6 staggered rows, open both sides, one closed cell per row', () => {
    const found = finderFamilies(catalogFamilies, { ...NO_FILTER, q: 'room divider', ready: true });
    expect(found.map((f) => f.id)).toContain('room-divider');
    const d = divider();
    expect(params(d)).toMatchObject({
      width: 1000,
      height: 1980,
      depth: 300,
      back: 'none',
      twoFaced: true,
      interior: { axis: 'y', stagger: { widths: [200, 280, 360] } },
    });
    expect(rows(d)).toHaveLength(6);
    expect(faces(d).map((f) => f.length)).toEqual([1, 1, 1, 1, 1, 1]);
    expect(d.catalog?.kit).toBeUndefined();
  });

  it.each<[ClosedPattern, string[], number]>([
    ['alternate', ['front', 'rear', 'front', 'rear', 'front', 'rear'], 6],
    ['front', Array(6).fill('front'), 6],
    ['rear', Array(6).fill('rear'), 6],
    ['both', Array(6).fill('both'), 12],
  ])('the pattern %s gives its faces and panels', (pattern, want, panels) => {
    const d = divider(pattern);
    expect(faces(d).flat()).toEqual(want);
    expect(infills(d)).toHaveLength(panels);
    expect(validateDesign(d)).toEqual([]);
    expect(buildModel(d).diagnostics.filter((x) => x.severity === 'error')).toEqual([]);
  });

  it('the shipped design alternates, and a single cell is switched on its own', () => {
    expect(faces(divider())).toEqual(faces(divider('alternate')));
    const d = divider('front');
    const third = cells(rows(d)[2]).find((c) => c.kind === 'empty' && c.infill)!;
    const swap = (s: Space): Space =>
      s.id === third.id
        ? withInfill(s, 'rear')
        : s.kind === 'split'
          ? { ...s, children: s.children.map(swap) }
          : s;
    if (d.product.kind !== 'cabinet') throw Error('not a cabinet');
    d.product.params.interior = swap(d.product.params.interior);
    expect(faces(d).flat()).toEqual(['front', 'front', 'rear', 'front', 'front', 'front']);
  });

  it('its cut list lists every closed panel', () => {
    for (const pattern of ['alternate', 'both'] as const) {
      const d = divider(pattern);
      const m = buildModel(d);
      const listed = new Set(cutlist(m, d.materials).flatMap((r) => r.panelIds));
      const want = infills(d).map((p) => p.id);
      expect(want.every((id) => listed.has(id))).toBe(true);
    }
  });
});
