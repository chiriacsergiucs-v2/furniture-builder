// ADR-326: edits to a design, without any screen code, so the root tests cover them. Every rule is the model's own.
import { t, tr } from '@furniture-builder/i18n';
import {
  changeKind,
  findInProduct,
  mapProductSpace,
  parentOf,
  SCHEMA_VERSION,
  needsSchema21,
  splitSpace,
  validateDesign,
  MAX_TEXT,
} from '@furniture-builder/core/design';
import { kitBlocked } from '@furniture-builder/core/kit';
import { settleDesign } from '@furniture-builder/core/settleDesign';
import { countRows, countSubject, stepCount, type CountKey } from '@furniture-builder/core/counts';
import type { Selection } from '@furniture-builder/core/selectPath';
import { fitToBack, hasInfill, withoutStrayInfill } from '@furniture-builder/core/infill';
import { sizesAfterResize } from '@furniture-builder/core/partSize';
import type {
  Design,
  Product,
  Space,
  SpaceKind,
  SpaceOpening,
} from '@furniture-builder/core/types';

export const SIZE_KEYS = ['width', 'height', 'depth'] as const;
export type SizeKey = (typeof SIZE_KEYS)[number];

/** An edit either gives a design that can be saved and read back, or says why not. Nothing is clamped. */
export type Edit = { ok: true; design: Design } | { ok: false; errors: string[]; field?: SizeKey };

/** `next` as it is stored after an edit of `prev`: what a kit keeps fixed is refused, then bindings and stagger. */
export function checked(prev: Design, next: Design): Edit {
  const locked = kitBlocked(prev, next);
  if (locked) return { ok: false, errors: [locked] };
  const design = settleDesign(next);
  const errors = validateDesign(design);
  return errors.length ? { ok: false, errors } : { ok: true, design };
}

export { MAX_TEXT as MAX_NAME };

/** Whether a typed name cannot be a design's name: empty, or refused by the model. */
export function badName(design: Design, text: string): boolean {
  const name = text.trim();
  return !name || validateDesign({ ...design, name }).length > 0;
}

/** The design under another name, or undefined when there is nothing to change (as the web app's name field). */
export function rename(design: Design, text: string): Design | undefined {
  const name = text.trim();
  if (!name || name === design.name || name === tr(design.name)) return undefined;
  const next = { ...design, name };
  return validateDesign(next).length ? undefined : next;
}

export function sizeOf(design: Design, key: SizeKey): number | undefined {
  const v = (design.product.params as unknown as Record<string, unknown>)[key];
  return typeof v === 'number' ? v : undefined;
}

export function setSize(design: Design, key: SizeKey, text: string): Edit {
  if (design.bindings?.some((b) => b.target === key))
    return {
      ok: false,
      errors: [t('This size follows a variable. Change the variable.')],
      field: key,
    };
  const value = /^\s*\d+\s*$/.test(text) ? Number(text) : NaN;
  const product = fitToBack({
    ...design.product,
    params: { ...design.product.params, [key]: value },
  } as Product);
  const edit = checked(design, { ...design, product });
  if (edit.ok) return edit;
  // The model names the stored key; the person reads the field's name.
  const names: Record<SizeKey, string> = {
    width: t('Width'),
    height: t('Height'),
    depth: t('Depth'),
  };
  const raw = t('{k} must be a whole number of mm', { k: key });
  const errors = edit.errors.map((e) =>
    e === raw ? t('{field}: enter a whole number of mm', { field: names[key] }) : e,
  );
  return { ok: false, errors, field: key };
}

/** A change to one space, as the web editor makes it; `product` unchanged when `fn` changes nothing. */
export function updateSpace(design: Design, id: string, fn: (s: Space) => Space): Edit {
  const mapped = mapProductSpace(design.product, id, (s) => withoutStrayInfill(fn(s)));
  if (mapped === design.product) return { ok: true, design };
  const product = fitToBack(mapped);
  const next = { ...design, product };
  // A closed cell is a newer field (ADR-293); the document states the version that holds it.
  const newer = hasInfill(product) || needsSchema21(product);
  return checked(design, newer ? { ...next, schemaVersion: SCHEMA_VERSION } : next);
}

/** Whether the edit's rear closed panels are left out because the piece has a back (ADR-293). */
export function rearLeftOut(design: Design, id: string, fn: (s: Space) => Space): boolean {
  const mapped = mapProductSpace(design.product, id, (s) => withoutStrayInfill(fn(s)));
  return mapped !== design.product && fitToBack(mapped) !== mapped;
}

export const setKind = (design: Design, id: string, kind: SpaceKind): Edit =>
  updateSpace(design, id, (s) => changeKind(s, kind));

export const split = (design: Design, id: string, axis: 'x' | 'y'): Edit =>
  updateSpace(design, id, (s) => splitSpace(s, axis, 2));

/** Shelves or drawers in a space, or undefined when it holds neither. */
export function countOf(design: Design, id: string): { key: CountKey; value: number } | undefined {
  const s = findInProduct(design.product, id)?.space;
  if (!s || (s.kind !== 'shelves' && s.kind !== 'drawers')) return undefined;
  return { key: s.kind, value: s.count };
}

export function step(design: Design, id: string, delta: 1 | -1): Edit {
  const count = countOf(design, id);
  const row = count && countRows(design.product, id).find((r) => r.key === count.key);
  if (!row) return { ok: true, design };
  return updateSpace(design, row.target, (s) => stepCount(s, row.key, delta));
}

/** One quick count up or down on the selected space, or the whole piece (ADR-084). */
export function countStep(design: Design, selected: Selection, key: CountKey, delta: 1 | -1): Edit {
  const id = countSubject(design.product, selected);
  const row = id ? countRows(design.product, id).find((r) => r.key === key) : undefined;
  if (!row) return { ok: true, design };
  return updateSpace(design, row.target, (s) => stepCount(s, key, delta));
}

export function hasDoor(design: Design, id: string): boolean {
  return !!findInProduct(design.product, id)?.space.front;
}

export const toggleDoor = (design: Design, id: string): Edit =>
  updateSpace(design, id, (s) => ({ ...s, front: s.front ? null : { kind: 'doors', count: 1 } }));

/** The divider after part `index` of a split, as the front drawing shows it. Lengths are the model's mm. */
export interface Divider {
  splitId: string;
  index: number;
  /** How many dividers the split has. */
  count: number;
  axis: 'x' | 'y';
  /** The divider's centre along the axis, and the middle of its span across. */
  at: number;
  mid: number;
  /** The clear size of the part before it, and of every part of the split. */
  size: number;
  now: (number | undefined)[];
  /** Whether that part is on the low side of the divider (left, or below). */
  low: boolean;
}

/** The dividers that can move: those of every split around the chosen space, the nearest split first. */
export function dividersOf(
  design: Design,
  spaces: SpaceOpening[],
  selected: string | undefined,
): Divider[] {
  const found = selected === undefined ? undefined : findInProduct(design.product, selected);
  if (!found) return [];
  const boxOf = (id: string) => spaces.find((s) => s.nodeId === id && s.view !== 'side')?.box;
  const out: Divider[] = [];
  for (
    let split = parentOf(found.root, found.space.id);
    split;
    split = parentOf(found.root, split.id)
  ) {
    if (split.kind !== 'split') continue;
    const { axis, id: splitId } = split;
    const boxes = split.children.map((c) => boxOf(c.id));
    const now = boxes.map((b) => (axis === 'x' ? b?.w : b?.h));
    boxes.slice(0, -1).forEach((a, index) => {
      const b = boxes[index + 1];
      if (!a || !b) return;
      const low = axis === 'x' ? a.x <= b.x : a.y <= b.y;
      const [lo, hi] = low ? [a, b] : [b, a];
      const at = axis === 'x' ? (lo.x + lo.w + hi.x) / 2 : (lo.y + lo.h + hi.y) / 2;
      const mid =
        axis === 'x'
          ? (Math.min(a.y, b.y) + Math.max(a.y + a.h, b.y + b.h)) / 2
          : (Math.min(a.x, b.x) + Math.max(a.x + a.w, b.x + b.w)) / 2;
      const size = axis === 'x' ? a.w : a.h;
      out.push({ splitId, index, count: boxes.length - 1, axis, at, mid, size, now, low });
    });
  }
  return out;
}

/** The part's size after its divider is dragged `by` mm (right or up is positive), in the web's 10 mm snap steps. */
export const draggedSize = (d: Divider, by: number) =>
  Math.round((d.size + (d.low ? by : -by)) / 10) * 10;

/** The part's size after one 10 mm step of its divider: 1 is right or up, -1 left or down. */
export const steppedSize = (d: Divider, way: 1 | -1) => d.size + (d.low ? way : -way) * 10;

/** Where the divider's centre is when its part has `size`, for the preview while dragging. */
export const dividerAt = (d: Divider, size: number) =>
  d.at + (d.low ? size - d.size : d.size - size);

/**
 * Gives the part before a divider a fixed size, as the web editor does. A size the parts cannot hold is kept and the
 * model reports it (ADR-008); a part under 1 mm is refused.
 */
export function moveDivider(design: Design, d: Divider, size: number): Edit {
  if (size === d.size) return { ok: true, design };
  if (size < 1)
    return { ok: false, errors: [t('A part must be at least 1 mm. The divider was not moved.')] };
  return updateSpace(design, d.splitId, (s) =>
    s.kind === 'split' ? { ...s, sizes: sizesAfterResize(s.sizes, d.now, d.index, size) } : s,
  );
}
