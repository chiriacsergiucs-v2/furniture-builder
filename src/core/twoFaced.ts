/**
 * Open both sides (ADR-292) is valid only on a piece with no back. Pure: the check edits run before they are kept, and
 * the repair of documents saved while hanging a piece could still give it a back (N570).
 */
import { t } from '@furniture-builder/i18n';
import { isObj } from './guards';
import { fitToBack, withoutStrayInfill } from './infill';
import type { Design, Product } from './types';

/** Why `d` may not be hung on a wall rail, which sets a back in (ADR-318), or null: it is open on both sides. */
export function openBothSidesHangBlocked(d: Design): string | null {
  return d.product.kind === 'cabinet' && d.product.params.twoFaced
    ? t('{name} is open on both sides; choose another back before hanging it on a wall rail', {
        name: d.name,
      })
    : null;
}

/** A design without the infill Replace could leave on a space that is not empty (N573), and with `repairBack` done. */
function repairDesign(d: unknown): unknown {
  if (!isObj(d)) return d;
  const product = withoutStrayInfill(d.product);
  return repairRear(repairBack(product === d.product ? d : { ...d, product }));
}

/**
 * A piece with a back and rear closed panels, as a layout preset could save it (A24-003), keeps the back and loses the
 * rear panels.
 */
function repairRear(d: unknown): unknown {
  if (!isObj(d) || !isObj(d.product) || !isObj(d.product.params)) return d;
  const { kind, params } = d.product;
  if ((kind !== 'cabinet' && kind !== 'corner') || !isObj(params.interior)) return d;
  if (params.back !== 'inset' && params.back !== 'applied') return d;
  if (kind === 'corner' && !isObj(params.wingInterior)) return d;
  const product = fitToBack(d.product as unknown as Product);
  return product === (d.product as unknown) ? d : { ...d, product };
}

/** A design with Open both sides and a back keeps the back (the later choice); every other value is returned as it is. */
function repairBack(d: unknown): unknown {
  if (!isObj(d) || !isObj(d.product) || d.product.kind !== 'cabinet') return d;
  const p = d.product.params;
  if (!isObj(p) || p.twoFaced !== true || (p.back !== 'inset' && p.back !== 'applied')) return d;
  const { twoFaced: _drop, ...params } = p;
  void _drop;
  return { ...d, product: { ...d.product, params } };
}

/** `list` with the design of each entry repaired; the same array when nothing changed. */
function repairList(list: unknown[]): unknown[] {
  const next = list.map((x) => {
    if (!isObj(x)) return x;
    const design = repairDesign(x.design);
    return design === x.design ? x : { ...x, design };
  });
  return next.some((x, i) => x !== list[i]) ? next : list;
}

/** Where a stored row, or a project version, holds its document. */
const DOC_KEYS = ['design', 'project', 'template'] as const;

/**
 * A design, project, project version, project template or piece template, or the stored row of one, read from storage or a file, with every piece
 * that is both Open both sides and has a back made valid again: it keeps its back and is no longer Open both sides. An
 * infill on a space that is not empty is left out too (N573): the generator never built it. So is a rear infill on a
 * piece with a back (A24-003).
 * Run before validation, in memory only: the saved row is never rewritten by reading it (ADR-012). Never throws; the
 * same object when there is nothing to repair.
 */
export function repairTwoFaced<T>(doc: T): T {
  const v: unknown = doc;
  if (!isObj(v)) return doc;
  let out: unknown = v;
  if (isObj(v.product)) out = repairDesign(v);
  else if (Array.isArray(v.items)) {
    const items = repairList(v.items);
    if (items !== v.items) out = { ...v, items };
  } else if (DOC_KEYS.some((k) => isObj(v[k]))) {
    for (const k of DOC_KEYS) {
      const inner = repairTwoFaced(v[k]);
      if (inner !== v[k]) out = { ...(out as object), [k]: inner };
    }
  } else if (isObj(v.family) && Array.isArray(v.family.variants)) {
    const variants = repairList(v.family.variants);
    if (variants !== v.family.variants) out = { ...v, family: { ...v.family, variants } };
  }
  return out as T;
}
