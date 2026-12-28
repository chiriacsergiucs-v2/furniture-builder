// The edge band editor's typed fields (ADR-077, ADR-301), shared by the web app and the native app.
import {
  BAND_MAX_ALLOWANCE,
  BAND_MAX_CODE,
  BAND_MAX_EDGEBANDER,
  BAND_MAX_WIDTH,
  parseTenths,
  tenthsText,
} from './materials';
import type { EdgeBand, EdgeBandKind } from './types';

export interface BandDraft {
  kind: EdgeBandKind | '';
  thickness: string;
  width: string;
  code: string;
  allowance: string;
  /** ADR-301: guidance the user types from the band's datasheet, never filled in (ADR-010). */
  thicknessTolerance: string;
  widthTolerance: string;
  overhang: string;
  edgebander: string;
}

/** The ADR-301 fields, in tenths of a mm. */
const TENTHS_GUIDE = ['thicknessTolerance', 'widthTolerance', 'overhang'] as const;

/** Compares bands by value, whatever order their fields were saved in. */
export const canonBand = (b: EdgeBand | undefined) =>
  b
    ? JSON.stringify([
        b.kind,
        b.thickness,
        b.width,
        b.code ?? '',
        b.allowance ?? 0,
        ...TENTHS_GUIDE.map((k) => b[k] ?? 0),
        b.edgebander ?? '',
      ])
    : 'null';

export const draftOfBand = (b: EdgeBand | undefined): BandDraft => ({
  kind: b?.kind ?? '',
  thickness: b ? tenthsText(b.thickness) : '',
  width: b ? String(b.width) : '',
  code: b?.code ?? '',
  allowance: b?.allowance ? String(b.allowance) : '',
  thicknessTolerance: b?.thicknessTolerance ? tenthsText(b.thicknessTolerance) : '',
  widthTolerance: b?.widthTolerance ? tenthsText(b.widthTolerance) : '',
  overhang: b?.overhang ? tenthsText(b.overhang) : '',
  edgebander: b?.edgebander ?? '',
});

/** What the user typed on a band and keeps when another band is picked from a list (ADR-212, ADR-301). */
export const keptOfBand = (b: EdgeBand | undefined): Partial<EdgeBand> =>
  b
    ? {
        ...(b.allowance ? { allowance: b.allowance } : {}),
        ...Object.fromEntries(TENTHS_GUIDE.filter((k) => b[k]).map((k) => [k, b[k]])),
        ...(b.edgebander ? { edgebander: b.edgebander } : {}),
      }
    : {};

const wholeIn = (s: string, lo: number, hi: number) => {
  const w = s.trim();
  if (!/^\d+$/.test(w)) return null;
  const v = Number(w);
  return v >= lo && v <= hi ? v : null;
};

/** What the draft names, or why not yet. */
export function parseBandDraft(d: BandDraft): {
  band?: EdgeBand;
  missing: ('type' | 'thickness' | 'width')[];
  bad: Set<keyof BandDraft>;
} {
  const bad = new Set<keyof BandDraft>();
  const missing: ('type' | 'thickness' | 'width')[] = [];
  const thickness = d.thickness.trim() ? parseTenths(d.thickness) : null;
  const width = d.width.trim() ? wholeIn(d.width, 1, BAND_MAX_WIDTH) : null;
  const allowance = d.allowance.trim() ? wholeIn(d.allowance, 0, BAND_MAX_ALLOWANCE) : 0;
  if (d.thickness.trim() && thickness === null) bad.add('thickness');
  if (d.width.trim() && width === null) bad.add('width');
  if (allowance === null) bad.add('allowance');
  const guide: Partial<EdgeBand> = {};
  for (const k of TENTHS_GUIDE) {
    if (!d[k].trim()) continue;
    const v = parseTenths(d[k]);
    if (v === null) bad.add(k);
    else guide[k] = v;
  }
  const edgebander = d.edgebander.trim().slice(0, BAND_MAX_EDGEBANDER);
  if (edgebander) guide.edgebander = edgebander;
  if (!d.kind) missing.push('type');
  if (!d.thickness.trim()) missing.push('thickness');
  if (!d.width.trim()) missing.push('width');
  if (!d.kind || thickness === null || width === null || allowance === null || bad.size)
    return { missing, bad };
  const code = d.code.trim().slice(0, BAND_MAX_CODE);
  return {
    band: {
      kind: d.kind,
      thickness,
      width,
      ...(code ? { code } : {}),
      ...(allowance ? { allowance } : {}),
      ...guide,
    },
    missing,
    bad,
  };
}
