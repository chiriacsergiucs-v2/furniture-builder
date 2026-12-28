/**
 * The user's own price list (ADR-062): kept on this device, never fetched or invented. Amounts are whole minor units
 * (bani, cents) so sums are exact. A missing price is listed by name and the total is marked incomplete.
 */
import { t } from '@furniture-builder/i18n';
import { csvLines, csvSeparator } from './csv';
import type { ShopLine, ShopUnit } from './shopping-types';
import type { SellerPrice } from './sellers';
import type { ProductRef } from './types';

export interface PriceEntry {
  /** `board:…`, `band:…`, `hw:…`, or `currency`. */
  id: string;
  /** Per sheet or per m² for boards, per m for banding and solid stock, per piece for hardware. */
  unit: ShopUnit;
  /** Whole minor units (1 leu = 100). For `currency`: 0. */
  amount: number;
  /** For `currency`: its name. */
  text?: string;
}

export const CURRENCY_ID = 'currency';
export const DEFAULT_CURRENCY = 'lei';

/**
 * Units a line can be priced in: boards per sheet or per m², worktop boards also per piece (one worktop board
 * bought, ADR-062); everything else in its own unit.
 */
export function unitsFor(l: ShopLine): ShopUnit[] {
  if (l.section === 'boards' && l.unit !== 'm')
    return l.worktop ? ['sheet', 'm2', 'piece'] : ['sheet', 'm2'];
  return [l.unit];
}

/** Whether a run part's seller price can price it (ADR-206): per piece or per metre. */
export const runUnitFits = (unit: SellerPrice['unit']) => unit === 'piece' || unit === 'm';

/** A linked product's price from the bundled seller catalogs (ADR-161); null when it is not in them. */
export type SellerLookup = (r: ProductRef) => SellerPrice | null;

/** The run parts priced by their own product: the linked seller product is found and its unit fits (ADR-206). */
export function runPricedKeys(
  runProducts: Record<string, ProductRef> | undefined,
  seller: SellerLookup | undefined,
): Set<string> {
  const out = new Set<string>();
  if (!seller) return out;
  for (const [k, v] of Object.entries(runProducts ?? {})) {
    const sp = seller(v);
    if (sp && runUnitFits(sp.unit)) out.add(k);
  }
  return out;
}

/**
 * The seller's price of a line (ADR-161), when its unit fits: a board per piece is per sheet (or per worktop board),
 * per m² by area; bands and solid stock per metre; hardware per piece × seller units per item. Packs, sets and other
 * units are not converted (null).
 */
function sellerLinePrice(l: ShopLine, seller?: SellerLookup): number | null {
  if (!l.product || !seller) return null;
  const sp = seller(l.product);
  if (!sp) return null;
  // A run part priced by its own product (ADR-206): per piece × seller units per item, or per metre of its length.
  if (l.section === 'run') {
    if (sp.unit === 'piece') return Math.round(l.quantity * (l.per ?? 1) * sp.amount);
    if (sp.unit === 'm' && l.lengthM !== undefined)
      return Math.round(l.lengthM * (l.per ?? 1) * sp.amount);
    return null;
  }
  if (l.section === 'boards' && l.unit !== 'm') {
    if (sp.unit === 'piece')
      return l.sheets === null || l.sheets === undefined ? null : Math.round(l.sheets * sp.amount);
    return sp.unit === 'm2' ? Math.round((l.m2 ?? 0) * sp.amount) : null;
  }
  if (l.unit === 'm') return sp.unit === 'm' ? Math.round(l.quantity * sp.amount) : null;
  if (l.unit === 'piece' && sp.unit === 'piece')
    return Math.round(l.quantity * (l.per ?? 1) * sp.amount);
  return null;
}

/** Whose price a line uses: the user's own (ADR-062) first, then the linked seller product's. */
export function priceSource(
  l: ShopLine,
  prices: Map<string, PriceEntry>,
  seller?: SellerLookup,
): 'own' | 'seller' | null {
  if (ownLinePrice(l, prices) !== null) return 'own';
  return sellerLinePrice(l, seller) !== null ? 'seller' : null;
}

/**
 * Price of one line in minor units, or null when there is no usable price (or sheets are not laid out yet). The
 * user's own price wins; a linked seller product's price is used otherwise (ADR-161).
 */
export function linePrice(
  l: ShopLine,
  prices: Map<string, PriceEntry>,
  seller?: SellerLookup,
): number | null {
  return ownLinePrice(l, prices) ?? sellerLinePrice(l, seller);
}

/** What a unit price is per (ADR-181): a line unit, or one worktop board bought. */
export type UnitPer = ShopUnit | 'worktop';

export interface UnitPrice {
  /** Whole minor units, as stored: the user's entry or the seller's price, unchanged. */
  amount: number;
  per: UnitPer;
}

/**
 * The unit price a line's total is worked out from (ADR-181), from the same source as `linePrice`: the user's own
 * entry, else the linked seller product's price. A board's seller price per piece is per sheet (or per worktop
 * board). Null when the line has no price.
 */
export function unitPrice(
  l: ShopLine,
  prices: Map<string, PriceEntry>,
  seller?: SellerLookup,
): UnitPrice | null {
  const board = l.section === 'boards' && l.unit !== 'm';
  if (ownLinePrice(l, prices) !== null) {
    const e = ownEntry(l, prices)!;
    return { amount: e.amount, per: board && e.unit === 'piece' ? 'worktop' : e.unit };
  }
  if (sellerLinePrice(l, seller) === null) return null;
  const sp = seller!(l.product!)!;
  // sellerLinePrice only prices piece, m² and m seller units.
  const unit = sp.unit as ShopUnit;
  return {
    amount: sp.amount,
    per: board && unit === 'piece' ? (l.worktop ? 'worktop' : 'sheet') : unit,
  };
}

/** The user's saved price for a line, also where an earlier version saved it. */
export function ownEntry(l: ShopLine, prices: Map<string, PriceEntry>): PriceEntry | undefined {
  if (!l.priceKey) return undefined;
  const own = prices.get(l.priceKey);
  if (own || !l.priceKeyOld) return own;
  const old = prices.get(l.priceKeyOld);
  return old && unitsFor(l).includes(old.unit) ? old : undefined;
}

function ownLinePrice(l: ShopLine, prices: Map<string, PriceEntry>): number | null {
  const e = ownEntry(l, prices);
  if (!e || !unitsFor(l).includes(e.unit)) return null;
  if (l.section === 'boards' && l.unit !== 'm') {
    // Per sheet, or per worktop board bought: both are the board count from the layout.
    if (e.unit === 'sheet' || e.unit === 'piece')
      return l.sheets === null || l.sheets === undefined ? null : Math.round(l.sheets * e.amount);
    return Math.round((l.m2 ?? 0) * e.amount);
  }
  return Math.round(l.quantity * e.amount);
}

export interface Estimate {
  total: number;
  missing: string[];
  priced: number;
  /** Lines priced by a seller (ADR-161), and the sellers with their export dates. */
  fromSeller: number;
  sellers: string[];
}

export function estimate(lines: ShopLine[], prices: PriceEntry[], seller?: SellerLookup): Estimate {
  const map = new Map(prices.map((p) => [p.id, p]));
  let total = 0,
    priced = 0,
    fromSeller = 0;
  const missing: string[] = [];
  const sellers = new Set<string>();
  for (const l of lines) {
    if (!l.priceKey) continue;
    const own = ownLinePrice(l, map);
    const p = own ?? sellerLinePrice(l, seller);
    if (p === null) missing.push(l.label);
    else {
      total += p;
      priced++;
      if (own === null) {
        fromSeller++;
        const sp = seller!(l.product!)!;
        sellers.add(`${sp.seller}, ${sp.date}`);
      }
    }
  }
  return { total, missing, priced, fromSeller, sellers: [...sellers] };
}

/** "4812,50" style: two decimals, Romanian separators. */
export const formatMoney = (minor: number) =>
  (minor / 100).toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** "12,5" or "12.5" → 1250; null when it is not an amount ≥ 0. */
export function parseMoney(s: string): number | null {
  const t = s.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}

const UNITS: ShopUnit[] = ['sheet', 'm2', 'm', 'piece'];

export function validatePrice(p: unknown): string[] {
  if (!p || typeof p !== 'object') return [t('Invalid price')];
  const r = p as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id) return [t('Missing price id')];
  if (r.id === CURRENCY_ID)
    return typeof r.text === 'string' && !!r.text.trim() ? [] : [t('Invalid currency')];
  if (
    !UNITS.includes(r.unit as ShopUnit) ||
    typeof r.amount !== 'number' ||
    !Number.isSafeInteger(r.amount) ||
    r.amount < 0
  )
    return [t('Invalid price')];
  return [];
}

/** CSV `kind` column (ADR-062) ↔ the id prefix kept on stored prices. */
const KIND_PREFIX: Record<string, string> = { board: 'board:', band: 'band:', hardware: 'hw:' };

/** Cells starting with = + - @ tab or CR are prefixed with ' so a spreadsheet does not run them as formulas (like the Parts CSV). */
export function csvCell(v: string | number): string {
  const s = String(v);
  const safe = /^[\t\r=+\-@]/.test(s) ? `'${s}` : s;
  // Both separators and tab are quoted in either file: a spreadsheet may split on any of them.
  return /[",;\t\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** One row into cells: quoted cells may hold the separator and `""`; a neutralising leading ' is removed again. */
function splitRow(line: string, sep: ';' | ','): string[] {
  const cells: string[] = [];
  let cur = '',
    q = false,
    quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"' && !cur.trim()) {
      q = quoted = true;
      cur = '';
    } else if (c === sep) {
      cells.push(quoted ? cur : cur.trim());
      cur = '';
      quoted = false;
    } else cur += c;
  }
  cells.push(quoted ? cur : cur.trim());
  return cells.map((c) => (/^'[=+\-@]/.test(c) ? c.slice(1) : c));
}

/**
 * Price list as CSV (ADR-062): `kind;key;unit;price`, kind = board | band | hardware | currency; the key is the
 * board key or hardware name without the stored id prefix; a comma or point for decimals. The currency row is
 * `currency;<name>;;`.
 */
export function pricesCsv(list: PriceEntry[]): string {
  const rows = list.map((p) => {
    if (p.id === CURRENCY_ID) return [CURRENCY_ID, p.text ?? '', '', ''];
    const kind = Object.keys(KIND_PREFIX).find((k) => p.id.startsWith(KIND_PREFIX[k]));
    return kind
      ? [kind, p.id.slice(KIND_PREFIX[kind].length), p.unit, (p.amount / 100).toFixed(2)]
      : ['', p.id, p.unit, (p.amount / 100).toFixed(2)];
  });
  return (
    ['kind;key;unit;price', ...rows.map((r) => r.map((c) => csvCell(c)).join(';'))].join('\n') +
    '\n'
  );
}

/** Reads `kind;key;unit;price` files and the earlier `key;unit;price` ones (key with its `board:`… prefix). */
export function parsePricesCsv(text: string): { prices: PriceEntry[]; problems: string[] } {
  const prices: PriceEntry[] = [],
    problems: string[] = [];
  const lines = csvLines(text);
  let four: boolean | null = null;
  // A spreadsheet may save the file with commas. Without a header the first line is data, whose name may hold more
  // commas than it has semicolons: three or four cells between semicolons make it a `;` file.
  const first = lines[0] ?? '';
  const cellsBySemicolon = splitRow(first, ';').length;
  const sep =
    !/^"?(kind|key)"?[;,]/i.test(first) && (cellsBySemicolon === 3 || cellsBySemicolon === 4)
      ? ';'
      : csvSeparator(first);
  lines.forEach((line, i) => {
    const cells = splitRow(line, sep);
    const head = i === 0 ? cells.join(';').toLowerCase() : '';
    if (head.startsWith('kind;key;unit;price')) {
      four = true;
      return;
    }
    if (head.startsWith('key;unit;price')) {
      four = false;
      return;
    }
    const isFour =
      four ?? (cells.length >= 4 && (cells[0] in KIND_PREFIX || cells[0] === CURRENCY_ID));
    let id: string, unit: string, price: string;
    if (isFour) {
      const [kind, key = '', u = '', pr = ''] = cells;
      if (kind === CURRENCY_ID) {
        const name = key || pr;
        if (name) prices.push({ id: CURRENCY_ID, unit: 'piece', amount: 0, text: name });
        else problems.push(t('Row {row}: no currency name.', { row: i + 1 }));
        return;
      }
      if (!(kind in KIND_PREFIX) || !key) {
        problems.push(
          t('Row {row}: kind must be board, band, hardware or currency.', { row: i + 1 }),
        );
        return;
      }
      id = KIND_PREFIX[kind] + key;
      unit = u;
      price = pr;
    } else {
      [id = '', unit = '', price = ''] = cells;
      // The user's fastener list shares the stored table (ADR-074); a price file never overwrites it.
      if (id.startsWith('fastener:')) {
        problems.push(t('Row {row}: {id} is not a price.', { row: i + 1, id }));
        return;
      }
      if (id === CURRENCY_ID) {
        if (price) prices.push({ id, unit: 'piece', amount: 0, text: price });
        else problems.push(t('Row {row}: no currency name.', { row: i + 1 }));
        return;
      }
    }
    const amount = parseMoney(price);
    const e = { id, unit: unit as ShopUnit, amount: amount ?? -1 };
    if (amount === null || validatePrice(e).length)
      problems.push(
        t('Row {row}: {why}.', {
          row: i + 1,
          why: validatePrice(e)[0] ?? t('price is not a number'),
        }),
      );
    else prices.push(e);
  });
  return { prices, problems };
}
