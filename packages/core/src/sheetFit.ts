/**
 * Parts that fit neither a sheet nor a leftover of their board (N572): no layout can place them, so they are a
 * warning (ADR-008) and not only a line on the Sheets tab. A warning, not an error: the sheet size may be a default the
 * user has not set, and such a part can be joined from two. Checked on the built parts, apart from the generators.
 */
import { partFitsStock } from '@furniture-builder/nesting';
import { t, tr } from '@furniture-builder/i18n';
import { baseLabel } from './cutlist';
import { kerfOf, sheetOf } from './design';
import { cutDimensions } from './geometry';
import type { Design, Diagnostic, Leftover, Material, Mm, Panel } from './types';

/** One warning per board with parts too large for its stock, naming the largest. `leftoversOf`: the leftover pieces laid out first. */
export function sheetFitWarnings(
  panels: readonly Panel[],
  materials: ReadonlyMap<string, Material>,
  kerf: Mm,
  leftoversOf: (m: Material) => Leftover[] | undefined,
): Diagnostic[] {
  const over = new Map<string, { m: Material; panels: Panel[]; big: Panel; l: Mm; w: Mm }>();
  for (const p of panels) {
    const m = materials.get(p.materialId);
    // Solid timber is cut from lengths, never from sheets (ADR-038).
    if (!m || m.stock === 'solid') continue;
    const c = cutDimensions(p, m.grain);
    // A part with no size has its own error (`zero-size`).
    if (c.length <= 0 || c.width <= 0) continue;
    const sheet = sheetOf(m);
    const stock = { sheet, leftovers: leftoversOf(m), trim: sheet.trim, kerf, grain: m.grain };
    if (partFitsStock(stock, { length: c.length, width: c.width })) continue;
    const g = over.get(m.id);
    if (!g) {
      over.set(m.id, { m, panels: [p], big: p, l: c.length, w: c.width });
      continue;
    }
    g.panels.push(p);
    if (c.length * c.width > g.l * g.w) Object.assign(g, { big: p, l: c.length, w: c.width });
  }
  return [...over.values()].map(({ m, panels: list, big, l, w }) => ({
    severity: 'warning',
    code: 'part-over-sheet',
    message: t(
      '{n|# part does|# parts do} not fit a {l} × {w} mm sheet of {board} with {trim} mm trim (largest: {part}, {pl} × {pw} mm). Choose a larger sheet, or make {many|the part|each part} from two.',
      {
        n: list.length,
        many: list.length > 1 ? 2 : 1,
        l: sheetOf(m).length,
        w: sheetOf(m).width,
        trim: sheetOf(m).trim,
        board: tr(m.name),
        part: tr(baseLabel(big.label)),
        pl: l,
        pw: w,
      },
    ),
    nodeId: list[0].nodeId,
    panelIds: list.map((p) => p.id),
  }));
}

/** The warnings of one piece, against its own sheets, leftovers and saw cut. */
export const designSheetFit = (
  design: Design,
  panels: readonly Panel[],
  materials: ReadonlyMap<string, Material>,
): Diagnostic[] => sheetFitWarnings(panels, materials, kerfOf(design), (m) => m.leftovers);
