// The catalog finder's pure rules (ADR-291): which families the flat grid shows, and which seller products a kind chip
// keeps. No React, so they are unit-tested on their own.
import { FUNCTIONS, ROOMS, type FunctionGroup, type Room } from '@furniture-builder/core/catalog';
import type { ViewFamily } from '@furniture-builder/core/catalog/local';
import type { Offer } from '@furniture-builder/core/sellers';
import type { ProductKind } from '@furniture-builder/core/sellers/types';

export {
  finderFamilies,
  matches,
  NO_FILTER,
  type FinderFilter,
} from '@furniture-builder/core/catalog/finder';

/** The rooms and types the finder's filters offer: only those some family has. */
export function finderRooms(families: ViewFamily[]): Room[] {
  return ROOMS.filter((r) =>
    families.some((f) => f.rooms.includes(r) || (r === 'other' && !f.rooms.length)),
  );
}
export function finderTypes(families: ViewFamily[]): FunctionGroup[] {
  return FUNCTIONS.filter((fn) => families.some((f) => f.function === fn));
}

/** The product kinds in a list, in the order they first appear (the caller's best matches first). */
export function offerKinds(offers: Offer[]): ProductKind[] {
  const seen: ProductKind[] = [];
  for (const o of offers) if (!seen.includes(o.p.k)) seen.push(o.p.k);
  return seen;
}

/** The offers of one kind; '' keeps them all. */
export const offersOfKind = (offers: Offer[], kind: ProductKind | ''): Offer[] =>
  kind ? offers.filter((o) => o.p.k === kind) : offers;
