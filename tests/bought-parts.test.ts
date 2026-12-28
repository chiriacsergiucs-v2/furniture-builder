import { describe, expect, it } from 'vitest';
import {
  boughtCount,
  boughtMark,
  boughtRows,
  cutlist,
  toCut,
  type CutRow,
} from '@furniture-builder/core/cutlist';
import { regencyBought, regencyOrderXlsx } from '@furniture-builder/core/regencyOrder';
import { cutlistCsvRo } from '@furniture-builder/core/ro';
import { buildModel } from '@furniture-builder/core/build';
import { templates } from '@furniture-builder/core/design';

// G-759: a run part bought as a seller product stays in every cut output, marked, never dropped.
const design = templates.find((x) => x.id === 'sideboard')!.create();
const rows = cutlist(buildModel(design), design.materials);
const row: CutRow = rows.find((r) => r.quantity > 1) ?? rows[0];
const bought = new Set([row.panelIds[0]]);

describe('bought run parts in the cut outputs', () => {
  it('counts only the bought panels of a row', () => {
    expect(boughtCount(row, undefined)).toBe(0);
    expect(boughtCount(row, bought)).toBe(1);
    expect(boughtMark(row, undefined)).toBe('');
    expect(boughtMark(row, bought)).toContain('bought, not cut');
    expect(boughtRows(rows, bought).map((r) => [r.quantity, r.panelIds])).toEqual([
      [1, [row.panelIds[0]]],
    ]);
  });

  it('marks the parts CSV and keeps every row', () => {
    const plain = cutlistCsvRo(rows);
    const marked = cutlistCsvRo(rows, undefined, bought);
    expect(marked.split('\n')).toHaveLength(plain.split('\n').length);
    expect(plain).not.toContain('NU SE DEBITEAZĂ');
    expect(marked).toContain('NU SE DEBITEAZĂ');
  });

  it('counts the bought parts of the Regency order and keeps its rows', () => {
    expect(regencyBought(rows, bought)).toBe(row.solid ? 0 : 1);
    expect(regencyOrderXlsx(rows, undefined, bought).length).toBeGreaterThan(
      regencyOrderXlsx(rows).length,
    );
  });
});

describe('totals leave bought parts out', () => {
  it('counts only what is cut', () => {
    expect(toCut(rows, undefined)).toEqual(rows);
    const left = toCut(rows, bought).find((r) => r.panelIds.includes(row.panelIds[1] ?? ''));
    if (row.quantity > 1) expect(left?.quantity).toBe(row.quantity - 1);
    expect(toCut(rows, new Set(rows.flatMap((r) => r.panelIds)))).toEqual([]);
  });
});
