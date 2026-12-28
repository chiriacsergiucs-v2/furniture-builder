// N572: a part no sheet can hold is a warning, and a board with a part not placed has no sheet count to buy.
import { describe, expect, it } from 'vitest';
import { nest, partFitsStock, type NestJob } from '@furniture-builder/nesting';
import { buildModel } from '@furniture-builder/core/build';
import { templates } from '@furniture-builder/core/design';
import { nestingJobs } from '@furniture-builder/core/nesting/fromDesign';
import { sheetsToBuy } from '@furniture-builder/core/nesting';
import {
  buildProjectModel,
  makeItem,
  newProject,
  type Project,
} from '@furniture-builder/core/project';
import { warningText } from '@furniture-builder/core/ro';
import { projectEstimate } from '@furniture-builder/core/projectEstimate';
import type { Design, Diagnostic } from '@furniture-builder/core/types';

const cabinet = (width: number, sheetLength = 2800): Design => {
  const d = templates.find((x) => x.id === 'base-door')!.create();
  if (d.product.kind !== 'cabinet') throw new Error('not a cabinet');
  return {
    ...d,
    materials: d.materials.map((m) => ({ ...m, sheet: { ...m.sheet!, length: sheetLength } })),
    product: { ...d.product, params: { ...d.product.params, width } },
  };
};
const over = (ds: Diagnostic[]) => ds.filter((d) => d.code === 'part-over-sheet');
const jobsOf = (d: Design) => nestingJobs(d, buildModel(d)).jobs;
const projectOf = (d: Design): Project => {
  const p = newProject('Wide');
  return { ...p, items: [makeItem(p, d)] };
};

describe('a part larger than its sheet (N572)', () => {
  it('is a warning naming the parts the layout cannot place, and none when all fit', () => {
    const wide = cabinet(2900);
    const ds = over(buildModel(wide).diagnostics);
    expect(ds.length).toBeGreaterThan(0);
    expect(ds.every((d) => d.severity === 'warning')).toBe(true);
    expect(ds[0].message).toContain('2800 × 2070 mm sheet');
    // Printed in Romanian, the part's name too (ADR-265).
    expect(warningText(ds[0].message)).toMatch(/nu încap.* pe o placă 2800 × 2070 mm/);
    expect(warningText(ds[0].message)).not.toMatch(/largest|Top|Bottom|Back/);
    const unplaced = jobsOf(wide).flatMap((j) => nest(j, { seed: 1, maxAttempts: 1 }).unplaced);
    expect(unplaced.length).toBeGreaterThan(0);
    expect(ds.flatMap((d) => d.panelIds)).toHaveLength(unplaced.length);

    expect(over(buildModel(cabinet(600)).diagnostics)).toEqual([]);
    expect(over(buildModel(cabinet(2900, 3050)).diagnostics)).toEqual([]);
  });

  it('reaches the project once, named by the piece, against the leftovers of the project', () => {
    const p = projectOf(cabinet(2900));
    const pm = buildProjectModel(p);
    const ds = over(pm.diagnostics);
    expect(ds).toHaveLength(over(buildModel(p.items[0].design).diagnostics).length);
    expect(ds[0].itemIds).toEqual([p.items[0].id]);
    const leftovers = Object.fromEntries(
      pm.materials.map((m) => [m.id, [{ length: 3050, width: 2070 }]]),
    );
    expect(over(buildProjectModel({ ...p, leftovers }).diagnostics)).toEqual([]);
  });

  it('gives no sheet count for that board, so shopping shows its m²', () => {
    const results = jobsOf(cabinet(2900)).map((j) => nest(j, { seed: 1, maxAttempts: 1 }));
    expect(results.some((r) => r.valid && r.unplaced.length && r.stats.sheetsUsed > 0)).toBe(true);
    const counts = sheetsToBuy(results);
    for (const r of results) expect(counts.has(r.materialId)).toBe(!r.unplaced.length);

    const p = projectOf(cabinet(2900));
    const boards = projectEstimate(p, buildProjectModel(p), []).lines.filter(
      (l) => l.section === 'boards',
    );
    expect(boards.some((l) => l.unit === 'm2')).toBe(true);
  });

  it('fits by the rules of the placer: trim, grain, a cut needs its kerf, leftovers count', () => {
    const job: NestJob = {
      materialId: 'm',
      materialName: 'm',
      thickness: 18,
      grain: true,
      sheet: { length: 1000, width: 500, count: null },
      trim: 10,
      kerf: 4,
      parts: [],
    };
    const cases: [Partial<NestJob>, number, number][] = [
      [{}, 980, 480],
      [{}, 981, 480],
      [{}, 978, 480],
      [{}, 480, 900],
      [{ grain: false }, 480, 900],
      [{ leftovers: [{ length: 1200, width: 300 }] }, 1100, 200],
    ];
    const got = cases.map(([patch, length, width]) => {
      const j = { ...job, ...patch };
      const fits = partFitsStock(j, { length, width });
      const r = nest({ ...j, parts: [{ key: 'a', label: 'a', length, width, quantity: 1 }] });
      expect(fits).toBe(!r.unplaced.length);
      return fits;
    });
    expect(got).toEqual([true, false, false, false, true, true]);
  });
});
