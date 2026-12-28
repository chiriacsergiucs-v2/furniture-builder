import { t, tr } from '@furniture-builder/i18n';
import { findInProduct, parentOf } from './design';
import type { Product, Space, SpaceKind } from './types';

/**
 * What a space holds, in the screen's language: its kind and count. A closed cell (ADR-293) says so instead of Empty;
 * a divided space has no words of its own.
 */
export function spaceWording(kind: SpaceKind, count: number, closed: boolean): string {
  if (closed) return t('Closed panel');
  switch (kind) {
    case 'empty':
      return t('Empty');
    case 'shelves':
      return t('{n|# shelf|# shelves}', { n: count });
    case 'drawers':
      return t('{n|# drawer|# drawers}', { n: count });
    case 'hanging':
      return t('Hanging');
    case 'split':
      return '';
  }
}

/**
 * Where a space sits among its siblings, in words (ADR-267): `Left`/`Right` for two children of a vertical split,
 * `Left`/`Middle`/`Right` for three, `Bay i of n` for more; `Top`/`Bottom`, `Top`/`Middle`/`Bottom` and `Row i of n`
 * for a horizontal split. `null` for a space with no divided parent (the first level of a piece).
 */
export function spacePlace(root: Space, id: string): string | null {
  const parent = parentOf(root, id);
  if (!parent || parent.kind !== 'split') return null;
  const i = parent.children.findIndex((c) => c.id === id);
  if (i < 0) return null;
  const n = parent.children.length;
  const across = parent.axis === 'x';
  if (n === 2)
    return (across ? [t('Left@@place'), t('Right@@place')] : [t('Top@@place'), t('Bottom@@place')])[
      i
    ];
  if (n === 3)
    return (
      across
        ? [t('Left@@place'), t('Middle@@place'), t('Right@@place')]
        : [t('Top@@place'), t('Middle@@place'), t('Bottom@@place')]
    )[i];
  return across ? t('Bay {i} of {n}', { i: i + 1, n }) : t('Row {i} of {n}', { i: i + 1, n });
}

/** `what` with its place in front ("Left: Drawers"); `what` alone when the space has no place. */
export function placed(place: string | null, what: string): string {
  return place ? t('{place}: {what}', { place, what }) : what;
}

/** What a space is, by kind (the crumb text, ADR-267). */
export const KIND_LABEL: Record<SpaceKind, string> = {
  // Read when shown, not when loaded: the native app switches language without a reload.
  get empty() {
    return t('Empty');
  },
  get shelves() {
    return t('Shelves');
  },
  get drawers() {
    return t('Drawers');
  },
  get hanging() {
    return t('Hanging');
  },
  get split() {
    return t('Divided');
  },
};

/** What one space is, in words: its kind, or a closed cell (ADR-293). */
export const spaceKindLabel = (s: Space): string =>
  s.kind === 'empty' && s.infill ? t('Closed panel') : KIND_LABEL[s.kind];

/** The whole piece, by product kind. */
export const WHOLE_LABEL: Record<Product['kind'], string> = {
  get cabinet() {
    return t('Whole cabinet');
  },
  get desk() {
    return t('Whole desk');
  },
  get corner() {
    return t('Whole corner unit');
  },
  get panel() {
    return t('Whole panel');
  },
  get frame() {
    return t('Whole frame');
  },
  get panels() {
    return t('Whole panel set');
  },
};

/** The name of a space on the path and in the tree: its place and kind ("Left: Drawers"). */
export const spaceName = (root: Space, s: Space) =>
  placed(spacePlace(root, s.id), spaceKindLabel(s));

/** The name of a space of a piece by id (ADR-267 names), or null when it is not in the piece. */
export function nameOfSpace(prod: Product, id: string): string | null {
  const f = findInProduct(prod, id);
  if (!f) return null;
  return f.space.id === f.root.id ? tr(f.label) : spaceName(f.root, f.space);
}
