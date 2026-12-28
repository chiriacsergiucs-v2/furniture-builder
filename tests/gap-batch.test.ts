import { describe, expect, it } from 'vitest';
import { buildModel } from '@furniture-builder/core/build';
import { insertVariant } from '@furniture-builder/core/catalog';
import { catalogFamilies } from '@furniture-builder/core/catalog';
import { cutlist } from '@furniture-builder/core/cutlist';
import { cabinet, validateDesign } from '@furniture-builder/core/design';
import type { CabinetParams, Design } from '@furniture-builder/core/types';

// G-722, G-723, G-612, G-621 (ADR-327, ADR-328, ADR-330, ADR-331).
const cab = (over: Partial<CabinetParams>) =>
  cabinet('T', { width: 600, height: 720, depth: 500, ...over }, { id: 'in', kind: 'empty' });
const backOf = (d: Design) => buildModel(d).panels.find((p) => p.role === 'back')!;

describe('back cut larger than the carcass (ADR-327)', () => {
  it('adds the oversize to the cut size, not to the drawn back', () => {
    const plain = backOf(cab({}));
    const more = backOf(cab({ backOversize: 2 }));
    expect(more.box).toEqual(plain.box);
    expect(more.oversize).toBe(2);
    const size = (over: Partial<CabinetParams>) => {
      const d = cab(over);
      const m = buildModel(d);
      const [row] = cutlist(
        { ...m, panels: m.panels.filter((p) => p.role === 'back') },
        d.materials,
      );
      return [row.length, row.width];
    };
    expect(size({ backOversize: 2 })).toEqual(size({}).map((v) => v + 2));
  });

  it('refuses a value over the document bound', () => {
    expect(validateDesign(cab({ backOversize: 21 })).length).toBeGreaterThan(0);
  });
});

describe('a unit anchored to a wall cover (ADR-328)', () => {
  const m = buildModel(cab({ mount: 'wall-fixed', mountHeight: 1400 }));

  it('has one fixing line and no rail, brackets or plinth', () => {
    const kinds = m.hardware.map((h) => h.kind);
    expect(kinds.filter((k) => k === 'wall-cover-fixing')).toHaveLength(1);
    expect(kinds.filter((k) => /rail|bracket|anti-tip/.test(k))).toEqual([]);
    expect(m.panels.filter((p) => p.role === 'plinth')).toEqual([]);
  });

  it('is not reported as not hung', () => {
    expect(m.diagnostics.map((x) => x.code)).not.toContain('placement-not-hung');
  });
});

describe('drawers under a bed (ADR-331)', () => {
  const bed = catalogFamilies.find((f) => f.id === 'bed')!;
  const d = insertVariant(
    bed,
    bed.variants.find((v) => v.id === 'bed-drawers')!,
  )!;

  it('can be made, with two drawers numbered alike in labels and fields', () => {
    expect(validateDesign(d)).toEqual([]);
    const m = buildModel(d);
    expect(m.diagnostics.filter((x) => x.severity === 'error')).toEqual([]);
    const fronts = m.panels.filter((p) => p.role === 'drawer-front');
    expect(fronts.map((p) => p.drawer).sort()).toEqual([1, 2]);
    for (const p of m.panels.filter((q) => q.drawer !== undefined))
      expect(p.label.startsWith(`Drawer ${p.drawer}`)).toBe(true);
  });

  it('needs schemaVersion 21', () => {
    expect(validateDesign({ ...d, schemaVersion: 20 }).join()).toMatch(/schemaVersion 21/);
  });
});
