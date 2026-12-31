import { t, tr } from '@furniture-builder/i18n';
import { cutDimensions } from './geometry';
import { PIN_PITCH } from './limits';
import { bandFor, bandText } from './materials';
import { FRONT_ROLES } from './panelRoles';
import { shapeNote } from './shape';
import type { EdgeBand, Face, FurnitureModel, HardwareItem, Material, Mm, Panel } from './types';

/** "Drawer 2 side L" → "Drawer side L" so identical parts share one label. */
export const baseLabel = (label: string) => label.replace(/\s\d+\b/g, '').trim() || label;

type Side = 'left' | 'right';

/** The shelf-pin pitch before N599, as `cabinet.ts` drills. */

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
function pinNoteWith(text: string, w: PinWords): string {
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

/** The words of every note in a drilling text (pin rows, handle holes, cut-outs, profiles, joints, fixings). */
interface NoteWords extends PinWords {
  cutOut: (w: string, h: string, u: string, v: string) => string;
  placedCutOut: (what: 'sink' | 'hob', w: string, d: string, x: string, z: string) => string;
  profile: (w: string, h: string) => string;
  rounded: (s: string) => string;
  bevelled: (s: string) => string;
  fixings: (list: string) => string;
  sinkCutOut: (w: string, d: string) => string;
  hobCutOut: (w: string, d: string) => string;
  mitre: string;
  butt: (other: string) => string;
  handleHoles: (d: string) => string;
  handleHole: (d: string) => string;
  fromLeftBottom: string;
  template: (n: string) => string;
}

/** A drilling text (`drillingText` and the run parts' notes) with the words `w`; what has no words is kept. */
export function noteWith(text: string, w: NoteWords): string {
  return (
    pinNoteWith(text, w)
      // Cut-outs, sink and hob cut-outs and worktop joints (ADR-205), before the shorter patterns below.
      .replace(/cut-out (\d+) × (\d+) mm at (\d+)\/(\d+) mm from left\/bottom/g, (_, a, h, u, v) =>
        w.cutOut(a, h, u, v),
      )
      // Placed cut-outs, moulding profiles, worktop edges and fixing positions (ADR-209).
      .replace(
        /(sink|hob) cut-out (\d+) × (\d+) mm at (\d+) mm from left and (\d+) mm from front/g,
        (_, what: 'sink' | 'hob', a, d, x, z) => w.placedCutOut(what, a, d, x, z),
      )
      .replace(/profile (\d+) × (\d+) mm, drawn by you/g, (_, a, h) => w.profile(a, h))
      .replace(/rounded edge R(\d+) mm/g, (_, s) => w.rounded(s))
      .replace(/bevelled edge (\d+) mm/g, (_, s) => w.bevelled(s))
      .replace(/fixing holes at ([\d, /]+) mm, guidance from your values/g, (_, list) =>
        w.fixings(list),
      )
      .replace(/sink cut-out (\d+) × (\d+) mm/g, (_, a, d) => w.sinkCutOut(a, d))
      .replace(/hob cut-out (\d+) × (\d+) mm/g, (_, a, d) => w.hobCutOut(a, d))
      .replace(/mitre joint/g, () => w.mitre)
      .replace(/butt joint against ([^;]+)/g, (_, other) => w.butt(other))
      .replace(/handle holes ø(\d+) at/g, (_, d) => w.handleHoles(d))
      .replace(/handle hole ø(\d+) at/g, (_, d) => w.handleHole(d))
      .replace(/mm from left\/bottom/g, () => w.fromLeftBottom)
      .replace(/cut to template \((\d+) points\)/g, (_, n) => w.template(n))
  );
}

/** True when a drilling text holds a shelf-pin note (handle holes are not one). */
export const hasPinNote = (text: string): boolean => /\d+ rows × \d+ holes? ø/.test(text);

/** Said wherever shelf-pin drilling shows (owner 2026-12-24): N597 moved hole positions. */
export const pinWarning = (): string =>
  t(
    'Shelf-pin hole positions have changed: boards drilled from an older cut list will not match the new holes.',
  );

/** A drilling text on screen, in the app's language. */
export function drillingOnScreen(text: string): string {
  return tr(
    noteWith(text, {
      left: t('left face (seen from the front):'),
      right: t('right face (seen from the front):'),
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
      cutOut: (w, h, u, v) =>
        t('cut-out {w} × {h} mm at {u}/{v} mm from left/bottom', { w, h, u, v }),
      placedCutOut: (what, w, d, x, z) =>
        what === 'sink'
          ? t('sink cut-out {w} × {d} mm at {x} mm from left and {z} mm from front', { w, d, x, z })
          : t('hob cut-out {w} × {d} mm at {x} mm from left and {z} mm from front', { w, d, x, z }),
      profile: (w, h) => t('profile {w} × {h} mm, drawn by you', { w, h }),
      rounded: (s) => t('rounded edge R{s} mm', { s }),
      bevelled: (s) => t('bevelled edge {s} mm', { s }),
      fixings: (list) => t('fixing holes at {list} mm, guidance from your values', { list }),
      sinkCutOut: (w, d) => t('sink cut-out {w} × {d} mm', { w, d }),
      hobCutOut: (w, d) => t('hob cut-out {w} × {d} mm', { w, d }),
      mitre: t('mitre joint'),
      butt: (other) => t('butt joint against {other}', { other }),
      handleHoles: (d) => t('handle holes ø{d} at', { d }),
      handleHole: (d) => t('handle hole ø{d} at', { d }),
      fromLeftBottom: t('mm from left/bottom'),
      template: (n) => t('cut to template ({n} points)', { n }),
    }),
  );
}

/**
 * What the panel shop drills: "2 rows × 14 holes ø5, 37 mm from edges, at 80–496 mm from bottom edge, every 32 mm, one
 * face", with each face named when both are drilled.
 */
export function drillingText(p: Panel): string {
  return drillingWith(p, p.pinRows?.length ? pinText(p) : '');
}

/**
 * The drilling text a board had before N599, and whether its holes are still where they were then (N597 moved some):
 * then a +x face had its holes on multiples of 32 mm from the board's bottom edge and a −x face 16 mm higher. Rows on
 * any other face (an L-corner's turned wing) are not taken as kept: their old grid cannot be known.
 */
function oldDrillingText(p: Panel): { drilling: string; kept: boolean } | null {
  const rows = p.pinRows;
  if (!rows?.length) return null;
  const kept = rows.every(
    (r) =>
      (r.face === '+x' || r.face === '-x') &&
      r.holes.every((h) => h % PIN_PITCH === (r.face === '+x' ? 0 : PIN_PITCH / 2)),
  );
  const notes = rows.map(
    (r) =>
      `${r.rows.length} rows × ${r.holes.length} holes ø${r.diameter}, ${r.rows[0]} mm from edges`,
  );
  const faces =
    new Set(rows.map((r) => r.face)).size > 1 ? ' (both faces, offset 16 mm)' : ', one face';
  return { drilling: drillingWith(p, notes.join('; ') + faces), kept };
}

/** `pins` with the board's handle-hole and shape notes. */
function drillingWith(p: Panel, pins: string): string {
  const parts: string[] = pins ? [pins] : [];
  if (p.handleHoles) {
    parts.push(
      `handle ${p.handleHoles.at.length === 1 ? 'hole' : 'holes'} ø${p.handleHoles.diameter} at ${p.handleHoles.at.map(([u, v]) => `${u}/${v}`).join(', ')} mm from left/bottom`,
    );
  }
  const shaped = shapeNote(p);
  if (shaped) parts.push(shaped);
  return parts.join('; ');
}

interface OldDrilled {
  drilling: string;
  kept: number;
  moved: number;
}

/** `list` with `add` counted in, `times` over. */
export function addOld(list: OldDrilled[] | undefined, add: OldDrilled, times = 1): OldDrilled[] {
  const out = [...(list ?? [])];
  const i = out.findIndex((o) => o.drilling === add.drilling);
  const o = i < 0 ? { drilling: add.drilling, kept: 0, moved: 0 } : out[i];
  const next = { ...o, kept: o.kept + add.kept * times, moved: o.moved + add.moved * times };
  if (i < 0) out.push(next);
  else out[i] = next;
  return out;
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
  /**
   * The row's boards by the drilling text they had before N599, with how many kept their holes and how many did not:
   * "I own this" marks saved then are carried over to boards that did not move (A24-059).
   */
  old?: OldDrilled[];
  /** Solid timber: cut from lengths, never nested on sheets (ADR-038). */
  solid?: boolean;
  /** The edge band named for these parts (ADR-077); absent = not named yet. Sizes never change with it. */
  band?: EdgeBand;
  /** The band is the board's separate front band (doors and drawer fronts, ADR-077). */
  bandFront?: boolean;
  /** The outline and holes of a shaped blank: blanks of one size with different outlines stay apart. */
  outline?: string;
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
    const was = oldDrillingText(p);
    const old = was && { drilling: was.drilling, kept: +was.kept, moved: +!was.kept };
    // A band chosen for the part or its role wins over the board's (ADR-188).
    const band = p.band ?? bandFor(m, p.role);
    const bandFront = !p.band && !!m.frontBand && FRONT_ROLES.has(p.role);
    const outline =
      p.shape?.kind === 'profile' ? JSON.stringify([p.shape.points, p.shape.holes ?? []]) : '';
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
      outline,
    ].join('|');
    const row = rows.get(key);
    if (row) {
      row.quantity++;
      row.panelIds.push(p.id);
      if (old) row.old = addOld(row.old, old);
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
        ...(old ? { old: [old] } : {}),
        ...(outline ? { outline } : {}),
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

/** How many of a row's parts are bought as their product, so they are not cut (ADR-206, G-759). */
export const boughtCount = (r: CutRow, bought: ReadonlySet<string> | undefined): number =>
  bought?.size ? Math.min(r.quantity, r.panelIds.filter((id) => bought.has(id)).length) : 0;

/** The bought parts of `rows`, one row each with its bought quantity: what a layout lists instead of cutting. */
export const boughtRows = (rows: CutRow[], bought: ReadonlySet<string> | undefined): CutRow[] =>
  rows.flatMap((r) => {
    const quantity = boughtCount(r, bought);
    return quantity
      ? [{ ...r, quantity, panelIds: r.panelIds.filter((id) => bought!.has(id)) }]
      : [];
  });

/** What is cut of `rows` (G-759): each row without its bought parts, gone when none is left. For totals and layouts. */
export function toCut(rows: CutRow[], bought: ReadonlySet<string> | undefined): CutRow[] {
  if (!bought?.size) return rows;
  return rows.flatMap((r) => {
    const gone = boughtCount(r, bought);
    if (!gone) return [r];
    const quantity = r.quantity - gone;
    return quantity > 0
      ? [{ ...r, quantity, panelIds: r.panelIds.filter((id) => !bought.has(id)) }]
      : [];
  });
}

/** A row's bought mark on screen, in the app's language; empty when all of it is cut. */
export function boughtMark(r: CutRow, bought: ReadonlySet<string> | undefined): string {
  const n = boughtCount(r, bought);
  if (!n) return '';
  return n === r.quantity
    ? t('bought, not cut')
    : t('{n} of {total} bought, not cut', { n, total: r.quantity });
}

/** A bought row as a line of the list under a layout, in the app's language. */
export const boughtLine = (r: CutRow): string =>
  t('{n} × {parts}, {l} × {w} × {t} mm, {board}', {
    n: r.quantity,
    parts: r.labels.map((l) => tr(l)).join(', '),
    l: r.length,
    w: r.width,
    t: r.thickness,
    board: tr(r.materialName),
  });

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

/** Words of a board's band header: the app's language on screen, the print language on printed sheets (ADR-020). */
interface BandWords {
  prefix: string;
  band: (b: EdgeBand) => string;
  fronts: string;
  unnamed: string;
  someUnnamed: string;
}
/** The words in the app's language, read when the text is asked for. */
const screenBandWords = (): BandWords => ({
  prefix: t('Edge band: '),
  band: bandText,
  fronts: t('fronts@@band'),
  unnamed: t('not named yet'),
  someUnnamed: t('some parts not named yet'),
});

/** "Edge band: ABS 0.8 × 22 mm · fronts ABS 2 × 22 mm"; null when no part of the board is banded. */
export function boardBandText(rows: CutRow[], w: BandWords = screenBandWords()): string | null {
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
