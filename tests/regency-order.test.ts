import { describe, expect, it } from 'vitest';
import type { CutRow } from '@furniture-builder/core/cutlist';
import {
  regencyBandCode,
  regencyOrderXlsx,
  regencyUnmapped,
} from '@furniture-builder/core/regencyOrder';
import { columnName } from '@furniture-builder/core/xlsx';
import { unzipStore } from '@furniture-builder/core/zip';

const row = (over: Partial<CutRow>): CutRow => ({
  materialId: 'm',
  materialName: 'PAL D143',
  thickness: 18,
  length: 1074,
  width: 397,
  quantity: 2,
  edgesL: 1,
  edgesW: 2,
  grain: false,
  drilling: '',
  labels: ['Base: Bottom'],
  panelIds: ['a', 'b'],
  band: { kind: 'abs', thickness: 8, width: 23 },
  ...over,
});

const sheet = (bytes: Uint8Array) => {
  const { files } = unzipStore(bytes);
  const f = files.find((x) => x.name === 'xl/worksheets/sheet1.xml');
  return new TextDecoder().decode(f!.data);
};

const cells = (xml: string, r: number) =>
  Object.fromEntries(
    [
      ...(xml.match(new RegExp(`<row r="${r}">(.*?)</row>`))?.[1] ?? '').matchAll(
        /<c r="([A-Z]+)\d+"(?: t="inlineStr")?>(?:<v>([^<]*)<\/v>|<is><t[^>]*>([^<]*)<\/t><\/is>)<\/c>/g,
      ),
    ].map((m) => [m[1], m[2] ?? m[3]]),
  );

describe('Regency cutting order', () => {
  it('maps band thickness to Regency codes; 0.8 mm is ordered as 1 mm, unknown thickness has none', () => {
    expect(regencyBandCode({ kind: 'abs', thickness: 8, width: 23 })).toBe('ABS-1');
    expect(regencyBandCode({ kind: 'abs', thickness: 20, width: 23 })).toBe('ABS-2');
    expect(regencyBandCode({ kind: 'abs', thickness: 4, width: 23 })).toBe('ABS-0.4');
    expect(regencyBandCode({ kind: 'abs', thickness: 13, width: 23 })).toBe('ABS-1.3');
    expect(regencyBandCode({ kind: 'abs', thickness: 5, width: 23 })).toBeNull();
    expect(regencyBandCode(undefined)).toBeNull();
  });

  it('gives only ABS bands a code: another kind is never ordered as ABS (P1-45)', () => {
    const pvc = { kind: 'pvc' as const, thickness: 20, width: 23 };
    expect(regencyBandCode(pvc)).toBeNull();
    const rows = [row({ band: pvc })];
    expect(regencyUnmapped(rows)).toBe(1);
    const r = cells(sheet(regencyOrderXlsx(rows)), 2);
    expect(r.G).toBeUndefined();
    expect(r.M).toContain('cant altul decât ABS');
  });

  it('writes the template header and one row per cut row with the banded edges in G–J', () => {
    const rows = [
      row({}),
      row({
        length: 535,
        width: 428,
        quantity: 11,
        edgesL: 2,
        edgesW: 2,
        band: { kind: 'abs', thickness: 20, width: 23 },
      }),
    ];
    const bytes = regencyOrderXlsx(rows);
    expect(regencyUnmapped(rows)).toBe(0);
    const xml = sheet(bytes);
    expect(cells(xml, 1)).toMatchObject({
      B: 'CODUL DE PAL',
      C: 'Lungime',
      D: 'Latime',
      E: 'Nr. Buc.',
      F: 'Fibra',
      G: 'ABS Lungime',
      I: 'ABS latime',
    });
    expect(cells(xml, 2)).toEqual({
      B: 'PAL D143 18 mm',
      C: '1074',
      D: '397',
      E: '2',
      F: '0',
      G: 'ABS-1',
      I: 'ABS-1',
      J: 'ABS-1',
      M: expect.any(String),
    });
    expect(cells(xml, 3)).toMatchObject({
      C: '535',
      D: '428',
      E: '11',
      G: 'ABS-2',
      H: 'ABS-2',
      I: 'ABS-2',
      J: 'ABS-2',
    });
  });

  it('never guesses a code: an unknown band leaves the edge cells empty and is counted', () => {
    const rows = [
      row({ band: { kind: 'abs', thickness: 5, width: 23 } }),
      row({ band: undefined }),
      row({ band: undefined, edgesL: 0, edgesW: 0 }),
      row({ band: undefined, solid: true }),
    ];
    const bytes = regencyOrderXlsx(rows);
    expect(regencyUnmapped(rows)).toBe(2);
    const r = cells(sheet(bytes), 2);
    expect(r.G).toBeUndefined();
    expect(r.M).toMatch(/Regency/);
  });

  it('skips solid timber, which is not cut from sheets', () => {
    const xml = sheet(regencyOrderXlsx([row({ solid: true })]));
    expect(xml).not.toContain('<row r="2">');
  });

  it('escapes XML in names and numbers columns past Z', () => {
    const xml = sheet(regencyOrderXlsx([row({ materialName: 'A & <B>' })]));
    expect(xml).toContain('A &amp; &lt;B&gt; 18 mm');
    expect([columnName(0), columnName(25), columnName(26), columnName(27)]).toEqual([
      'A',
      'Z',
      'AA',
      'AB',
    ]);
  });
});
