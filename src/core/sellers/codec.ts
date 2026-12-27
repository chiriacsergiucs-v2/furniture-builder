/**
 * The compact form a seller catalog is stored in (audit A-ARCH-1): one array per product field instead of one object
 * per product, so the bundled file stays small in the precache (ADR-234). `decodeCatalog` gives back exactly the
 * `SellerCatalog` that was encoded. Pure and free of imports at run time: Node runs it too, for `tools/sellers`.
 */
import type { SellerCatalog, SellerProduct } from './types';

type Value = string | number;

/**
 * One product field, by product. `v`: the distinct values and, per product, a position in them counted from 1, 0 when
 * the product has no such field. A list of positions is one text made of those values joined with `join`.
 * A plain array: the values themselves, null when the product has no such field.
 */
type Column = (Value | null)[] | { v: Value[]; join?: string; at: (number | number[])[] };

/** A stored catalog: the catalog's own fields, then its products by field. */
export interface CatalogFile extends Omit<SellerCatalog, 'products'> {
  format: 2;
  /** How many products. */
  count: number;
  /** In the order the fields appear on a product. */
  columns: [field: string, column: Column][];
}

const SPEC_JOIN = ' · ';
/** Field order on a product, as the converters write it; a field not listed here goes last. */
const ORDER = 'id n k c p u code m s b t w l L x a i ti h'.split(' ');
/** The fields whose values repeat; the others are stored as they are. */
const REPEATED = new Set('k c u m s b t w l L x h'.split(' '));

export function encodeCatalog({ products, ...head }: SellerCatalog): CatalogFile {
  const rows = products as unknown as Record<string, Value | undefined>[];
  const extra = rows.flatMap((r) => Object.keys(r)).filter((k) => !ORDER.includes(k));
  const columns: CatalogFile['columns'] = [];
  for (const field of [...ORDER, ...new Set(extra)]) {
    if (!rows.some((r) => r[field] !== undefined)) continue;
    if (!REPEATED.has(field)) {
      columns.push([field, rows.map((r) => r[field] ?? null)]);
      continue;
    }
    const seen = new Map<Value, number>();
    const position = (v: Value) => {
      if (!seen.has(v)) seen.set(v, seen.size + 1);
      return seen.get(v)!;
    };
    const at = rows.map((r) => {
      const v = r[field];
      if (v === undefined) return 0;
      const parts = field === 'x' ? String(v).split(SPEC_JOIN) : [v];
      return parts.length > 1 ? parts.map(position) : position(parts[0]);
    });
    columns.push([field, { v: [...seen.keys()], ...(field === 'x' && { join: SPEC_JOIN }), at }]);
  }
  return { ...head, format: 2, count: products.length, columns };
}

export function decodeCatalog(file: CatalogFile): SellerCatalog {
  const { format, count, columns, ...head } = file;
  if (format !== 2) throw new Error(`unknown seller catalog format ${String(format)}`);
  const rows = Array.from({ length: count }, () => ({}) as Record<string, Value>);
  for (const [field, col] of columns) {
    rows.forEach((r, n) => {
      if (Array.isArray(col)) {
        const v = col[n];
        if (v !== null) r[field] = v;
        return;
      }
      const at = col.at[n];
      if (Array.isArray(at)) r[field] = at.map((i) => col.v[i - 1]).join(col.join);
      else if (at) r[field] = col.v[at - 1];
    });
  }
  return { ...head, products: rows as unknown as SellerProduct[] };
}
