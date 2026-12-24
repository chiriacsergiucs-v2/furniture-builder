import { t, tr } from '@furniture-builder/i18n';
import { cutDimensions } from './geometry';
import { bandFor, bandText, FRONT_BAND_ROLES } from './materials';
import { shapeNote } from './shape';
import type { EdgeBand, Face, FurnitureModel, HardwareItem, Material, Mm, Panel } from './types';

/** "Drawer 2 side L" → "Drawer side L" so identical parts share one label. */
export const baseLabel = (label: string) => label.replace(/\s\d+\b/g, '').trim() || label;

type Side = 'left' | 'right';

/** Which side of a standing board a drilled face is, seen from the piece's front; the front is its banded upright edge. */
function faceSide(p: Panel, face: Face): Side {
  const edges = (p.thicknessAxis === 'x' ? ['+z', '-z'] : ['+x', '-x']) as [Face, Face];
  const front = !p.banded.includes(edges[0]) && p.banded.includes(edges[1]) ? edges[1] : edges[0];
  const right = ({ '+z': '+x', '-z': '-x', '+x': '-z', '-x': '+z' } as Record<string, Face>)[front];
  return face === right ? 'right' : 'left';
}

/** Hole heights in short: 3 or more in step as "80–496", others one by one; `pitch` is the step of the ranges. */
function holeRanges(holes: Mm[]): { at: string; pitch?: Mm } {
  const pitch = Math.min(...holes.slice(1).map((h, i) => h - holes[i]));
  const out: string[] = [];
  let ranged = false;
  for (let i = 0; i < holes.length;) {
    let j = i;
    while (j + 1 < holes.length && holes[j + 1] - holes[j] === pitch) j++;
    if (j - i >= 2) {
      out.push(`${holes[i]}–${holes[j]}`);
      ranged = true;
    } else out.push(...holes.slice(i, j + 1).map(String));
    i = j + 1;
  }
  return { at: out.join(', '), ...(ranged ? { pitch } : {}) };
}

/**
 * The shelf-pin holes of one board, per face, heights from the board's own bottom edge. A face is named by its side seen
 * from the front, so mirrored dividers never share a row; a left or right side drilled only on its inner face says "one
 * face", so the two sides of a piece stay one row.
 */
function pinText(p: Panel): string {
  const depth = p.thicknessAxis === 'x' ? p.box.d : p.box.w;
  // Stacked spaces drill the same rows again: one entry per face and pair of rows.
  const groups = new Map<string, { side: Side; rows: Mm[]; diameter: Mm; holes: Mm[] }>();
  for (const r of p.pinRows ?? []) {
    const side = faceSide(p, r.face);
    const key = `${side}|${r.rows.join('/')}|${r.diameter}`;
    const g = groups.get(key) ?? { side, rows: r.rows, diameter: r.diameter, holes: [] };
    g.holes = [...new Set([...g.holes, ...r.holes])].sort((a, b) => a - b);
    groups.set(key, g);
  }
  // In one order whatever the build order, so equal boards read the same.
  const list = [...groups.values()].sort(
    (a, b) => a.side.localeCompare(b.side) || a.holes[0] - b.holes[0] || a.rows[0] - b.rows[0],
  );
  const own = /\b(left|right)\b/i.exec(p.label)?.[1].toLowerCase();
  const inner = p.role !== 'divider' && !!own && list.every((g) => g.side !== own);
  const notes = list.map((g) => {
    const rear = g.rows[0],
      front = depth - g.rows[g.rows.length - 1];
    const edges =
      rear === front
        ? `${rear} mm from edges`
        : `${rear} mm from rear edge and ${front} mm from front edge`;
    const { at, pitch } = holeRanges(g.holes);
    return (
      (inner ? '' : `${g.side} face: `) +
      `${g.rows.length} rows × ${g.holes.length} ${g.holes.length === 1 ? 'hole' : 'holes'} ø${g.diameter}, ${edges}, at ${at} mm from bottom edge` +
      (pitch ? `, every ${pitch} mm` : '')
    );
  });
  return notes.join('; ') + (inner ? ', one face' : '');
}

/** The words of a pin note in another language: each takes the numbers of the English phrase it stands for. */
interface PinWords {
  left: string;
  right: string;
  oneFace: string;
  rows: (rows: string, holes: string, d: string, edge: string) => string;
  rowsUneven: (rows: string, holes: string, d: string, rear: string, front: string) => string;
  at: (at: string) => string;
  atEvery: (at: string, pitch: string) => string;
}

/** The pin notes inside a drilling text (`drillingText`) with the words `w`; the rest of the text is kept. */
export function pinNoteWith(text: string, w: PinWords): string {
  return text
    .replace(/\b(left|right) face:/g, (_, s: Side) => w[s])
    .replace(
      /(\d+) rows × (\d+) holes? ø(\d+), (\d+) mm from rear edge and (\d+) mm from front edge/g,
      (_, n, h, d, rear, front) => w.rowsUneven(n, h, d, rear, front),
    )
    .replace(/(\d+) rows × (\d+) holes? ø(\d+), (\d+) mm from edges/g, (_, n, h, d, e) =>
      w.rows(n, h, d, e),
    )
    .replace(/, at ([\d–, ]+) mm from bottom edge, every (\d+) mm/g, (_, at, pitch) =>
      w.atEvery(at, pitch),
    )
    .replace(/, at ([\d–, ]+) mm from bottom edge/g, (_, at) => w.at(at))
    .replace(/, one face/g, w.oneFace);
}

/** True when a drilling text holds a shelf-pin note (handle holes are not one). */
export const hasPinNote = (text: string): boolean => /\d+ rows × \d+ holes? ø/.test(text);

/** Said wherever shelf-pin drilling shows (owner 2026-12-24): N597 moved hole positions. */
export const pinWarning = (): string =>
  t(
    'Shelf-pin hole positions have changed: boards drilled from an older cut list will not match the new holes.',
  );

/** A drilling text on screen, its pin notes in the app's language. */
export function drillingOnScreen(text: string): string {
  return tr(
    pinNoteWith(text, {
      left: t('left face:'),
      right: t('right face:'),
      oneFace: t(', one face'),
      rows: (rows, holes, d, edge) =>
        t('{rows} rows × {holes|# hole|# holes} ø{d}, {edge} mm from edges', {
          rows,
          holes,
          d,
          edge,
        }),
      rowsUneven: (rows, holes, d, rear, front) =>
        t(
          '{rows} rows × {holes|# hole|# holes} ø{d}, {rear} mm from rear edge and {front} mm from front edge',
          { rows, holes, d, rear, front },
        ),
      at: (at) => t(', at {at} mm from bottom edge', { at }),
      atEvery: (at, pitch) => t(', at {at} mm from bottom edge, every {pitch} mm', { at, pitch }),
    }),
  );
}

/**
 * What the panel shop drills: "2 rows × 14 holes ø5, 37 mm from edges, at 80–496 mm from bottom edge, every 32 mm, one
 * face", with each face named when both are drilled.
 */
export function drillingText(p: Panel): string {
  const parts: string[] = [];
  if (p.pinRows?.length) parts.push(pinText(p));
  if (p.handleHoles) {
    parts.push(
      `handle ${p.handleHoles.at.length === 1 ? 'hole' : 'holes'} ø${p.handleHoles.diameter} at ${p.handleHoles.at.map(([u, v]) => `${u}/${v}`).join(', ')} mm from left/bottom`,
    );
  }
  const shaped = shapeNote(p);
  if (shaped) parts.push(shaped);
  return parts.join('; ');
}

export interface CutRow {
  materialId: string;
  materialName: string;
  thickness: Mm;
  /** Along the grain (or the longer side for grainless boards). */
  length: Mm;
  width: Mm;
  quantity: number;
  /** Banded edges along the length / along the width (0–2 each). */
  edgesL: number;
  edgesW: number;
  grain: boolean;
  /** Shelf-pin drilling summary, empty when none (ADR-023). */
  drilling: string;
  /** Solid timber: cut from lengths, never nested on sheets (ADR-038). */
  solid?: boolean;
  /** The edge band named for these parts (ADR-077); absent = not named yet. Sizes never change with it. */
  band?: EdgeBand;
  /** The band is the board's separate front band (doors and drawer fronts, ADR-077). */
  bandFront?: boolean;
  labels: string[];
  panelIds: string[];
}

/**
 * Group identical parts. Sizes are finished sizes; banded edges are annotated (L/W counts),
 * not subtracted — the panel shop applies its own edge-band allowance.
 */
export function cutlist(model: FurnitureModel, materials: Material[]): CutRow[] {
  const mats = new Map(materials.map((m) => [m.id, m]));
  const rows = new Map<string, CutRow>();
  for (const p of model.panels) {
    const m = mats.get(p.materialId);
    if (!m) continue;
    const c = cutDimensions(p, m.grain);
    const drilling = drillingText(p);
    // A band chosen for the part or its role wins over the board's (ADR-188).
    const band = p.band ?? bandFor(m, p.role);
    const bandFront = !p.band && !!m.frontBand && FRONT_BAND_ROLES.has(p.role);
    const key = [
      m.id,
      c.thickness,
      c.length,
      c.width,
      c.edgesL,
      c.edgesW,
      drilling,
      bandKey(band),
      bandFront,
    ].join('|');
    const row = rows.get(key);
    if (row) {
      row.quantity++;
      row.panelIds.push(p.id);
      const base = baseLabel(p.label);
      if (!row.labels.includes(base)) row.labels.push(base);
    } else {
      rows.set(key, {
        materialId: m.id,
        materialName: m.name,
        thickness: c.thickness,
        length: c.length,
        width: c.width,
        quantity: 1,
        edgesL: c.edgesL,
        edgesW: c.edgesW,
        grain: m.grain,
        drilling,
        labels: [baseLabel(p.label)],
        panelIds: [p.id],
        ...(m.stock === 'solid' ? { solid: true } : {}),
        ...(band ? { band } : {}),
        ...(bandFront ? { bandFront } : {}),
      });
    }
  }
  return [...rows.values()].sort(
    (a, b) =>
      a.materialName.localeCompare(b.materialName) ||
      b.thickness - a.thickness ||
      b.length - a.length ||
      b.width - a.width,
  );
}

/** Merge identical hardware lines across the design. */
export function hardwareSummary(model: FurnitureModel): HardwareItem[] {
  const out = new Map<string, HardwareItem>();
  for (const h of model.hardware) {
    const key = `${h.kind}|${h.sizeMm ?? ''}|${h.label}|${h.note ?? ''}`;
    const cur = out.get(key);
    if (cur) cur.quantity += h.quantity;
    else out.set(key, { ...h });
  }
  return [...out.values()];
}

export const areaM2 = (rows: CutRow[], materialId: string) =>
  rows
    .filter((r) => r.materialId === materialId)
    .reduce((s, r) => s + r.length * r.width * r.quantity, 0) / 1e6;

/** Metres of edge band per material from cut rows (works for a piece or a whole project). */
export function bandMetersFromRows(rows: CutRow[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of rows) {
    // With the band's per-edge allowance (ADR-077), so the cut list and the shopping list agree.
    const m = rowBandMetres(r);
    if (m) out.set(r.materialId, (out.get(r.materialId) ?? 0) + m);
  }
  return out;
}

/** Identity of a band spec for grouping ("" = not named). The allowance is not part of what is bought. */
export const bandKey = (b: EdgeBand | undefined) =>
  b ? `${b.kind}|${b.thickness}|${b.width}|${b.code ?? ''}` : '';

/** Metres of band to buy for a row: each banded edge plus the band's per-edge allowance (ADR-077, default 0). */
export function rowBandMetres(r: CutRow): number {
  const a = r.band?.allowance ?? 0;
  return ((r.edgesL * (r.length + a) + r.edgesW * (r.width + a)) * r.quantity) / 1000;
}

/**
 * The bands a board's banded parts use, for its cut-list header (ADR-077): the board's bands, then separate front
 * bands (several only when a project merges pieces that name different bands); `unnamed` when some banded part has
 * no band named yet.
 */
export function boardBands(rows: CutRow[]): {
  bands: EdgeBand[];
  fronts: EdgeBand[];
  unnamed: boolean;
} {
  const bands = new Map<string, EdgeBand>(),
    fronts = new Map<string, EdgeBand>();
  let unnamed = false;
  for (const r of rows) {
    if (!r.edgesL && !r.edgesW) continue;
    if (!r.band) unnamed = true;
    else (r.bandFront ? fronts : bands).set(bandKey(r.band), r.band);
  }
  return { bands: [...bands.values()], fronts: [...fronts.values()], unnamed };
}

/** Words of a board's band header: English on screen, Romanian on printed sheets (ADR-020). */
interface BandWords {
  prefix: string;
  band: (b: EdgeBand) => string;
  fronts: string;
  unnamed: string;
  someUnnamed: string;
}
const BAND_WORDS_EN: BandWords = {
  prefix: 'Edge band: ',
  band: bandText,
  fronts: 'fronts',
  unnamed: 'not named yet',
  someUnnamed: 'some parts not named yet',
};

/** "Edge band: ABS 0.8 × 22 mm · fronts ABS 2 × 22 mm"; null when no part of the board is banded. */
export function boardBandText(rows: CutRow[], w: BandWords = BAND_WORDS_EN): string | null {
  const b = boardBands(rows);
  const named = b.bands.length + b.fronts.length > 0;
  if (!named && !b.unnamed) return null;
  const parts = [
    ...b.bands.map(w.band),
    ...b.fronts.map((f) => `${w.fronts} ${w.band(f)}`),
    ...(b.unnamed ? [named ? w.someUnnamed : w.unnamed] : []),
  ];
  return `${w.prefix}${parts.join(' · ')}`;
}

/** A part cut from a length: its names (several when the row does not say which of its equal parts has which name). */
interface LengthPart {
  length: Mm;
  labels: string[];
}
/** One bought length and the parts cut from it. */
interface StockBar {
  stock: Mm;
  parts: LengthPart[];
  waste: Mm;
}
interface LengthsGroup {
  materialId: string;
  materialName: string;
  section: string;
  bars: StockBar[];
  tooLong: LengthPart[];
}

/**
 * Solid parts as a lengths list (ADR-038): per material and section (thickness × width), parts are packed longest
 * first into the shortest bought length that still takes them (first fit decreasing), with a saw cut between parts.
 * A heuristic, never claimed optimal.
 */
export function lengthsList(
  rows: CutRow[],
  stockLengths: (materialId: string) => Mm[],
  kerf: Mm,
): LengthsGroup[] {
  const groups = new Map<string, LengthsGroup & { items: LengthPart[] }>();
  for (const r of rows) {
    if (!r.solid) continue;
    const section = `${r.thickness} × ${r.width}`;
    const key = `${r.materialId}|${section}`;
    let g = groups.get(key);
    if (!g) {
      g = {
        materialId: r.materialId,
        materialName: r.materialName,
        section,
        bars: [],
        tooLong: [],
        items: [],
      };
      groups.set(key, g);
    }
    // One name per part when the row has as many names as parts ("Side rail left, Side rail right"); otherwise all of
    // them, never a guess at which part is which.
    for (let i = 0; i < r.quantity; i++)
      g.items.push({
        length: r.length,
        labels: r.labels.length === r.quantity ? [r.labels[i]] : r.labels,
      });
  }
  const out: LengthsGroup[] = [];
  for (const g of groups.values()) {
    const stock = [...stockLengths(g.materialId)].sort((a, b) => a - b);
    const longest = stock[stock.length - 1] ?? 0;
    const items = [...g.items].sort((a, b) => b.length - a.length);
    const open: { stock: Mm; parts: LengthPart[]; used: Mm }[] = [];
    for (const it of items) {
      if (it.length > longest) {
        g.tooLong.push(it);
        continue;
      }
      const bar = open.find((b) => b.used + (b.parts.length ? kerf : 0) + it.length <= b.stock);
      if (bar) {
        bar.used += (bar.parts.length ? kerf : 0) + it.length;
        bar.parts.push(it);
        continue;
      }
      open.push({ stock: longest, parts: [it], used: it.length });
    }
    // Each bar can then be bought in the shortest stocked length that still holds its parts.
    const bars = open.map((b) => {
      const s = stock.find((l) => l >= b.used) ?? b.stock;
      return { stock: s, parts: b.parts, waste: s - b.used };
    });
    out.push({
      materialId: g.materialId,
      materialName: g.materialName,
      section: g.section,
      bars,
      tooLong: g.tooLong,
    });
  }
  return out;
}
