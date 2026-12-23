/**
 * How large a document from outside may be (audit 2026-12-23, S5): checked when a file, design code or share link is
 * opened, never when a saved row is read, so nothing already on the device stops opening. The limits are far above
 * real furniture; they keep a crafted file from freezing the tab. A refusal, never a trim (ADR-008).
 */
import { t } from '@furniture-builder/i18n';

/** The most parts one split may have (the editor makes 8). */
export const MAX_SPLIT_CHILDREN = 200;
/** The most spaces, shelves and drawers one piece may hold together. */
export const MAX_DESIGN_UNITS = 5_000;
/** The most spaces, shelves, drawers and loose panels all pieces of one file may hold together. */
export const MAX_FILE_UNITS = 50_000;

const SPACES = new Set(['empty', 'shelves', 'drawers', 'hanging', 'split']);

interface Size {
  units: number;
  split: number;
}

/** Walk a product: every space counts 1 plus its shelves or drawers. Iterative, so no depth can overflow. */
function measure(product: unknown): Size & { loose: number } {
  let units = 0;
  let split = 0;
  let loose = 0;
  const stack: unknown[] = [product];
  while (stack.length) {
    const v = stack.pop();
    if (!v || typeof v !== 'object') continue;
    const o = v as Record<string, unknown>;
    if (typeof o.kind === 'string' && SPACES.has(o.kind)) {
      units += 1 + (typeof o.count === 'number' ? Math.max(0, o.count) : 0);
      if (o.kind === 'split' && Array.isArray(o.children))
        split = Math.max(split, o.children.length);
    }
    if (typeof o.quantity === 'number') loose += Math.max(0, o.quantity);
    for (const x of Object.values(o)) stack.push(x);
  }
  return { units, split, loose };
}

/** The designs a design, project, project-template or catalog-template document holds. */
function designsIn(doc: unknown): unknown[] {
  const o = (doc ?? {}) as {
    items?: { design?: unknown }[];
    family?: { variants?: { design?: unknown }[] };
  };
  if (Array.isArray(o.items)) return o.items.map((i) => i?.design);
  if (Array.isArray(o.family?.variants)) return o.family.variants.map((v) => v?.design);
  return [doc];
}

/** Why the document is too large to open, or null. */
export function sizeProblem(doc: unknown): string | null {
  let total = 0;
  for (const d of designsIn(doc)) {
    const s = measure((d as { product?: unknown } | undefined)?.product);
    if (s.split > MAX_SPLIT_CHILDREN)
      return t('A space is split into more than {max} parts.', { max: MAX_SPLIT_CHILDREN });
    if (s.units > MAX_DESIGN_UNITS)
      return t('A piece holds more than {max} spaces, shelves and drawers.', {
        max: MAX_DESIGN_UNITS,
      });
    total += s.units + s.loose;
  }
  return total > MAX_FILE_UNITS
    ? t('It holds more than {max} spaces and panels in all.', { max: MAX_FILE_UNITS })
    : null;
}
