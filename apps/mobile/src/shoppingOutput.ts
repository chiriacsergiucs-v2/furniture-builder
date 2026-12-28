// ADR-326: the shopping list's lines, its CSV and its printed page, as the web app's `src/ui/Shopping.tsx` makes them.
// The phone loads no seller catalog, so prices are the user's own only. No screen code.
import { printPieceName } from '@furniture-builder/core/catalog/printName';
import { escapeHtml } from '@furniture-builder/core/escapeHtml';
import { notCountedPrint } from '@furniture-builder/core/fasteners';
import { sheetsToBuy, type NestResult } from '@furniture-builder/core/nesting';
import {
  formatMoney,
  linePrice,
  unitPrice,
  type Estimate,
  type PriceEntry,
} from '@furniture-builder/core/prices';
import {
  shoppingCsvRo,
  shoppingList,
  shopSectionPrint,
  UNIT_PRINT,
  unitPricePrint,
  type ShopLine,
  type ShopSection,
} from '@furniture-builder/core/shopping';
import { tr } from '@furniture-builder/i18n';
import { pt } from '@furniture-builder/i18n/print';
import { fileName, type OutputData } from './outputData';

export const SHOP_SECTIONS: ShopSection[] = ['boards', 'banding', 'hardware', 'run', 'choose'];

/** `results` absent (not laid out yet, or the design has errors): boards are listed in m². */
export function shoppingLines(data: OutputData, results?: NestResult[]): ShopLine[] {
  return shoppingList({
    rows: data.rows,
    materials: data.materials,
    hardware: data.hardware,
    sheets: !data.blocked && results ? sheetsToBuy(results) : null,
    runParts: data.runParts,
    sinks: data.sinks,
    worktopJoints: data.worktopJoints,
    diagnostics: data.model.diagnostics,
    fasteners: data.fasteners,
    hardwareProducts: data.hardwareProducts,
    sellerItems: data.sellerItems,
    runProducts: data.runProducts,
  });
}

/** Null when the design has errors: nothing is exported (ADR-008). */
export function shoppingCsv(
  data: OutputData,
  lines: ShopLine[],
  prices: PriceEntry[],
  currency: string,
): { name: string; text: string } | null {
  if (data.blocked) return null;
  const map = new Map(prices.map((p) => [p.id, p]));
  return {
    name: `${fileName(data.title)}-shopping.csv`,
    text: shoppingCsvRo(
      lines,
      (l) => linePrice(l, map),
      currency,
      (l) => unitPrice(l, map),
    ),
  };
}

/** The printed list, in the print language; every text escaped. Null when the design has errors (ADR-008). */
export function shoppingHtml(
  data: OutputData,
  lines: ShopLine[],
  prices: PriceEntry[],
  currency: string,
  est: Estimate,
): string | null {
  if (data.blocked) return null;
  const e = escapeHtml;
  const map = new Map(prices.map((p) => [p.id, p]));
  const sections = SHOP_SECTIONS.map((section) => {
    const list = lines.filter((l) => l.section === section);
    if (!list.length) return '';
    const head = ['Cantitate', 'Articol', 'Detalii', 'Preț', 'Preț unitar'] as const;
    const rows = list.map((l) => {
      const p = linePrice(l, map);
      const u = unitPrice(l, map);
      const cells = [
        `${String(l.quantity).replace('.', ',')} ${pt(UNIT_PRINT[l.unit])}`,
        l.printLabel ?? tr(l.label),
        l.printDetail ?? tr(l.detail),
        p === null ? '' : `${formatMoney(p)} ${currency}`,
        u ? unitPricePrint(u, currency) : '',
      ];
      return `<tr>${cells.map((c) => `<td>${e(c)}</td>`).join('')}</tr>`;
    });
    return `<h2>${e(shopSectionPrint(section))}</h2><table><tr>${head
      .map((h) => `<th>${e(pt(h))}</th>`)
      .join('')}</tr>${rows.join('')}</table>`;
  }).join('');
  // A single piece's title follows the print language (ADR-212); a project name prints as typed.
  const name = data.design ? printPieceName(data.design) : data.title;
  const title = e(pt('Listă de cumpărături — {name}', { name }));
  const total = e(
    pt('Estimare: {total} {currency}', { total: formatMoney(est.total), currency }) +
      (est.missing.length
        ? pt(' — {n|# preț lipsă|# prețuri lipsă}', { n: est.missing.length })
        : '') +
      pt(' (prețurile tale)'),
  );
  return `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>@page{size:A4;margin:12mm}body{font:12px sans-serif;margin:0}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:3px 6px;text-align:left}h2{font-size:14px;margin:14px 0 4px}tr{break-inside:avoid}</style></head><body><h1>${title}</h1>${sections}<p>${e(notCountedPrint())}</p><p>${total}</p></body></html>`;
}
