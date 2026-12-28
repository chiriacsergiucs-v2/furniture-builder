// ADR-326: edits to a design, without any screen code, so the root tests cover them. Every rule is the model's own.
import { t, tr } from '@furniture-builder/i18n';
import {
  changeKind,
  findInProduct,
  mapProductSpace,
  SCHEMA_VERSION,
  splitSpace,
  validateDesign,
} from '@furniture-builder/core/design';
import { countRows, stepCount, type CountKey } from '@furniture-builder/core/counts';
import { fitToBack, hasInfill, withoutStrayInfill } from '@furniture-builder/core/infill';
import type { Design, Product, Space, SpaceKind } from '@furniture-builder/core/types';

export const SIZE_KEYS = ['width', 'height', 'depth'] as const;
export type SizeKey = (typeof SIZE_KEYS)[number];

/** An edit either gives a design that can be saved and read back, or says why not. Nothing is clamped. */
export type Edit = { ok: true; design: Design } | { ok: false; errors: string[]; field?: SizeKey };

function checked(design: Design): Edit {
  const errors = validateDesign(design);
  return errors.length ? { ok: false, errors } : { ok: true, design };
}

/** The longest name a design document holds (`validateDesign`). */
export const MAX_NAME = 499;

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
  const value = /^\s*\d+\s*$/.test(text) ? Number(text) : NaN;
  const product = fitToBack({
    ...design.product,
    params: { ...design.product.params, [key]: value },
  } as Product);
  const edit = checked({ ...design, product });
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

function editSpace(design: Design, id: string, fn: (s: Space) => Space): Edit {
  const product = fitToBack(mapProductSpace(design.product, id, (s) => withoutStrayInfill(fn(s))));
  const next = { ...design, product };
  // A closed cell is a newer field (ADR-293); the document states the version that holds it.
  return checked(hasInfill(product) ? { ...next, schemaVersion: SCHEMA_VERSION } : next);
}

export const setKind = (design: Design, id: string, kind: SpaceKind): Edit =>
  editSpace(design, id, (s) => changeKind(s, kind));

export const split = (design: Design, id: string, axis: 'x' | 'y'): Edit =>
  editSpace(design, id, (s) => splitSpace(s, axis, 2));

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
  return editSpace(design, row.target, (s) => stepCount(s, row.key, delta));
}

export function hasDoor(design: Design, id: string): boolean {
  return !!findInProduct(design.product, id)?.space.front;
}

export const toggleDoor = (design: Design, id: string): Edit =>
  editSpace(design, id, (s) => ({ ...s, front: s.front ? null : { kind: 'doors', count: 1 } }));
