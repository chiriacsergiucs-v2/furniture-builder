/**
 * The parts list as a Regency Company cutting order ("șablon debitare", N559): the columns of Regency's own template,
 * filled from the cut list. Pure; the UI downloads the bytes.
 *
 * Regency's column names and band codes are the supplier's file format, written as the template has them in every
 * language; only the part names (column M, for the user) follow the print language.
 */
import { boughtCount, type CutRow } from './cutlist';
import type { EdgeBand } from './types';
import { boughtNameRo, printedPartLabel } from './ro';
import { printBoardName, pt } from '@furniture-builder/i18n/print';
import { xlsxWorkbook, type XlsxCell } from './xlsx';

/** Regency's template header, columns A to J (A is left empty, as in the template). */
const HEADER: XlsxCell[] = [
  null,
  'CODUL DE PAL',
  'Lungime',
  'Latime',
  'Nr. Buc.',
  'Fibra',
  'ABS Lungime',
  'ABS Lungime',
  'ABS latime',
  'ABS latime',
];

/**
 * Regency's code for an ABS band in the board's colour, by thickness in tenths of a mm. Regency lists 0.4, 1, 1.3 and 2 mm;
 * a 0.8 mm band is ordered as 1 mm (user 2026-12-16: "ABS-1 (1 mm)"). Any other thickness has no code, and
 * neither has a band of another kind (P1-45): it is never ordered as ABS.
 */
const BAND_CODES: Readonly<Record<number, string>> = {
  4: 'ABS-0.4',
  8: 'ABS-1',
  10: 'ABS-1',
  13: 'ABS-1.3',
  20: 'ABS-2',
};

export const regencyBandCode = (band: EdgeBand | undefined): string | null =>
  band?.kind === 'abs' ? (BAND_CODES[band.thickness] ?? null) : null;

/** Banded, with no Regency code: no band named, not ABS, or a thickness Regency does not list. */
/** A band that is named but not ABS: its own note, so it is not ordered as ABS by hand either. */
const notAbs = (r: CutRow) => !!r.band && r.band.kind !== 'abs';

const lacksCode = (r: CutRow) => r.edgesL + r.edgesW > 0 && !regencyBandCode(r.band);

/** How many rows of the order leave their edge cells empty for want of a code. */
export const regencyUnmapped = (rows: readonly CutRow[]): number =>
  rows.filter((r) => !r.solid && lacksCode(r)).length;

/** How many rows of the order have holes, cut-outs, joints or a shaped outline, none of which the file carries. */
export const regencyUncarried = (rows: readonly CutRow[]): number =>
  rows.filter((r) => !r.solid && (r.drilling || r.outline)).length;

/** How many solid-timber parts the order leaves out (they are in the lengths list). */
export const regencySolidLeftOut = (rows: readonly CutRow[]): number =>
  rows.reduce((n, r) => n + (r.solid ? r.quantity : 0), 0);

/** How many parts of the order are bought as their product, so must not be cut (G-759). */
export const regencyBought = (rows: readonly CutRow[], bought?: ReadonlySet<string>): number =>
  rows.reduce((n, r) => n + (r.solid ? 0 : boughtCount(r, bought)), 0);

/** `bought`: panel ids of run parts bought as their product; their rows are marked in the name column (G-759). */
export function regencyOrderXlsx(
  rows: CutRow[],
  pieceNames?: ReadonlyMap<string, string>,
  bought?: ReadonlySet<string>,
): Uint8Array {
  const body = rows
    .filter((r) => !r.solid)
    .map((r): XlsxCell[] => {
      const code = regencyBandCode(r.band);
      // An unmapped band leaves its cells empty and says so in the name column, never a guessed code.
      const edge = (n: number, k: number) => (n >= k ? (code ?? null) : null);
      const name = boughtNameRo(
        [...new Set(r.labels.map((l) => printedPartLabel(l, pieceNames)))].join(' / '),
        r,
        bought,
      );
      return [
        null,
        `${printBoardName(r.materialName)} ${r.thickness} mm`,
        r.length,
        r.width,
        r.quantity,
        r.grain ? 1 : 0,
        edge(r.edgesL, 1),
        edge(r.edgesL, 2),
        edge(r.edgesW, 1),
        edge(r.edgesW, 2),
        null,
        null,
        lacksCode(r)
          ? `${name} (${pt(notAbs(r) ? 'cant altul decât ABS, fără cod Regency' : 'cant fără cod Regency')})`
          : name,
      ];
    });
  const header = [...HEADER, null, null, pt('Denumire')];
  return xlsxWorkbook('Sheet1', [header, ...body]);
}
