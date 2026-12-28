/**
 * How large a document from outside may be (audit 2026-12-23, S5): checked when a file, design code or share link is
 * opened, never when a saved row is read, so nothing already on the device stops opening. The limits are far above
 * real furniture; they keep a crafted file from freezing the tab. A refusal, never a trim (ADR-008).
 */
import { t } from '@furniture-builder/i18n';

/** The most parts one split may have (the editor makes 8). */
export const MAX_SPLIT_CHILDREN = 200;
/** The most spaces, shelves and drawers one piece may hold together. */
const MAX_DESIGN_UNITS = 5_000;
/** The most spaces, shelves, drawers and loose panels all pieces of one file may hold together. */
const MAX_FILE_UNITS = 50_000;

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

/**
 * The designs a design, project, project-template, catalog-template or templates document holds. The document itself
 * always counts too: a design with extra `items` or `family` keys is still a design and still gets built (A24-007).
 */
function designsIn(doc: unknown): unknown[] {
  const o = (doc ?? {}) as {
    items?: unknown;
    family?: { variants?: unknown };
    templates?: unknown;
  };
  const list = (v: unknown) => (Array.isArray(v) ? (v as { design?: unknown }[]) : []);
  return [
    doc,
    ...list(o.items).map((i) => i?.design),
    ...list(o.family?.variants).map((v) => v?.design),
    ...list(o.templates).flatMap(designsIn),
  ];
}

/** Why the document is too large, or null. */
function tooLargeBecause(doc: unknown): string | null {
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

/** The refusal of a document too large to open: what was refused, why and what to do next (A24-049), or null. */
export function sizeProblem(doc: unknown, name?: string): string | null {
  const why = tooLargeBecause(doc);
  if (!why) return null;
  return name
    ? t(
        '“{name}” was not opened. {why} Split it into smaller parts, or ask who made it for a smaller one.',
        { name, why },
      )
    : t(
        'This was not opened. {why} Split it into smaller parts, or ask who made it for a smaller one.',
        { why },
      );
}
