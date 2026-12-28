// ADR-326: the client sheet (ADR-206) as one HTML page, following `src/ui/PrintClient.tsx`: the name and date, the
// 3D picture, the piece list and the estimate, in the print language (ADR-157). The picture is the model's still view
// (ADR-042). No screen code.
import { printPieceName } from '@furniture-builder/core/catalog/printName';
import { escapeHtml as e } from '@furniture-builder/core/escapeHtml';
import { formatMoney, type Estimate } from '@furniture-builder/core/prices';
import { snapshotSvg } from '@furniture-builder/core/snapshot';
import { buildProjectModel } from '@furniture-builder/core/projectModel';
import { getPrintLang, PRINT_DATE_LOCALE, pt } from '@furniture-builder/i18n/print';
import type { OutputData } from './outputData';
import { block, cell, htmlPage, note, table } from './printPage';

/** Null when the design has errors: nothing is printed (ADR-008). */
export function clientSheetHtml(
  data: OutputData,
  est: Estimate,
  currency: string,
  now = new Date(),
): string | null {
  if (data.blocked) return null;
  const list = data.project
    ? buildProjectModel(data.project).pieces.map((pc) => ({
        // The printed piece name, as on the cutting sheet and the CSV (ADR-260).
        name: printPieceName(pc.item.design),
        size: pc.model.bounds,
        quantity: pc.item.quantity,
      }))
    : [{ name: data.title, size: data.model.bounds, quantity: 1 }];
  const sections = [
    `<header><h1>${e(data.title)}</h1><p>${e(
      `${pt('Fișă pentru client')} · ${now.toLocaleDateString(PRINT_DATE_LOCALE[getPrintLang()])}`,
    )}</p></header>`,
    `<section class="front">${snapshotSvg(data.model, data.materials, 800)}</section>`,
    `<section>${table(
      [pt('Piesă'), pt('Dimensiuni L × Î × A, mm'), pt('Buc.')],
      list.map(
        (p) =>
          `<tr>${cell(p.name)}${cell(`${p.size.w} × ${p.size.h} × ${p.size.d}`, 'n')}${cell(p.quantity, 'n')}</tr>`,
      ),
    )}</section>`,
    block(
      `${pt('Preț estimat')}: ${formatMoney(est.total)} ${currency}`,
      // Lines without a price are counted, never hidden.
      (est.missing.length
        ? `<p>${e(pt('{n|# linie fără preț|# linii fără preț}', { n: est.missing.length }))}</p>`
        : '') +
        (est.sellers.length
          ? note(pt('Prețuri de vânzător: {sellers}', { sellers: est.sellers.join('; ') }))
          : ''),
    ),
  ];
  return htmlPage(data.title, sections);
}
