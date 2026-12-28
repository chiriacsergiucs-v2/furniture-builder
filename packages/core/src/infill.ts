import { isObj } from './guards';
import type { InfillFace, Product, Space } from './types';

/**
 * Closed cells (ADR-293): an empty space closed by a fixed infill panel on its front face, its rear face or both. A
 * rear panel needs a piece with no back; the pure rules for that live here, the panels are built in `cabinet.ts`.
 */

/** Whether a space of this piece can take a closed panel on its rear face: only a piece with no back. */
export const rearInfillAllowed = (prod: Product): boolean =>
  (prod.kind === 'cabinet' || prod.kind === 'corner') && prod.params.back === 'none';

/** Whether a stored space tree holds a rear infill panel; takes any JSON value and never throws. */
export const hasRearInfill = (tree: unknown): boolean =>
  /"infill":"(rear|both)"/.test(JSON.stringify(tree ?? null));

/** Whether a stored product holds any infill (it needs schemaVersion 19); takes any JSON value. */
export const hasInfill = (prod: unknown): boolean =>
  JSON.stringify(prod ?? null).includes('"infill":');

/** A space with its infill set, or cleared with `undefined`; only an empty space takes one. */
export function withInfill(s: Space, infill: InfillFace | undefined): Space {
  if (s.kind !== 'empty' || s.infill === infill) return s;
  const { infill: _old, ...rest } = s;
  void _old;
  return infill ? { ...rest, infill } : rest;
}

/**
 * A value (a space, a product or any JSON value holding spaces) without the infill of every space that is not empty:
 * only an empty space has one, and a stray one makes a piece with a back unreadable (N573). The same object when there
 * is none; never throws.
 */
export function withoutStrayInfill<T>(value: T, depth = 0): T {
  const v: unknown = value;
  if (depth > 64 || typeof v !== 'object' || v === null) return value;
  if (Array.isArray(v)) {
    const next = v.map((x: unknown) => withoutStrayInfill(x, depth + 1));
    return next.some((x, i) => x !== v[i]) ? (next as T) : value;
  }
  if (!isObj(v)) return value;
  let out: Record<string, unknown> = v;
  if ('infill' in v && v.kind !== 'empty') {
    const { infill: _stray, ...rest } = v;
    void _stray;
    out = rest;
  }
  for (const [k, x] of Object.entries(out)) {
    const next = withoutStrayInfill(x, depth + 1);
    if (next !== x) out = { ...out, [k]: next };
  }
  return out as T;
}

/** How the closed panels of a piece are spread over its two faces (ADR-294), asked for when it is added. */
export type ClosedPattern = 'alternate' | InfillFace;

/** The product with every cell that is already closed set to the pattern, top to bottom: Alternate starts at the front. */
export function withClosedPattern(prod: Product, pattern: ClosedPattern): Product {
  if (prod.kind !== 'cabinet' || !rearInfillAllowed(prod)) return prod;
  let n = 0;
  const walk = (s: Space): Space => {
    if (s.kind === 'split') return { ...s, children: s.children.map(walk) };
    if (s.kind !== 'empty' || !s.infill) return s;
    const face = pattern === 'alternate' ? (n % 2 === 0 ? 'front' : 'rear') : pattern;
    n++;
    return withInfill(s, face);
  };
  return { ...prod, params: { ...prod.params, interior: walk(prod.params.interior) } };
}

/** The space tree without rear panels: Rear is cleared, Both keeps its front panel. Same object when none. */
function dropRear(s: Space): Space {
  if (!isObj(s)) return s;
  if (s.kind === 'split') {
    // Stored documents are repaired before they are validated: a malformed tree is left as it is.
    if (!Array.isArray(s.children)) return s;
    const children = s.children.map(dropRear);
    return children.every((c, i) => c === s.children[i]) ? s : { ...s, children };
  }
  if (s.kind !== 'empty' || !s.infill || s.infill === 'front') return s;
  return withInfill(s, s.infill === 'both' ? 'front' : undefined);
}

/**
 * The product with no infill on a space that is not empty, and no rear infill panel once it has a back, so
 * giving an open piece a back never leaves a design the app refuses to load. The screens that change the back say so.
 */
export function fitToBack(given: Product): Product {
  const prod = withoutStrayInfill(given);
  if ((prod.kind !== 'cabinet' && prod.kind !== 'corner') || prod.params.back === 'none')
    return prod;
  if (!hasRearInfill(prod.params)) return prod;
  return prod.kind === 'cabinet'
    ? { ...prod, params: { ...prod.params, interior: dropRear(prod.params.interior) } }
    : {
        ...prod,
        params: {
          ...prod.params,
          interior: dropRear(prod.params.interior),
          wingInterior: dropRear(prod.params.wingInterior),
        },
      };
}
