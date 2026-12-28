import { buildModel } from '../build';
import { insertVariant } from './index';
import type { CatalogFamily, CatalogVariant } from './types';

const sizes = new WeakMap<CatalogVariant, string | null>();

/**
 * The overall size a catalog variant builds, "W × H × D" in mm from its built model's bounds (plinth and fronts
 * included), so text that states it cannot drift from the geometry (G-484). Null when the variant cannot be built yet.
 * Cached per variant object: a variant's design never changes once made.
 */
export function variantSize(
  family: Pick<CatalogFamily, 'id' | 'name' | 'catalogVersion'>,
  variant: CatalogVariant,
): string | null {
  if (sizes.has(variant)) return sizes.get(variant) ?? null;
  const d = insertVariant(family, variant);
  const b = d ? buildModel(d).bounds : null;
  const text = b ? `${b.w} × ${b.h} × ${b.d}` : null;
  sizes.set(variant, text);
  return text;
}
