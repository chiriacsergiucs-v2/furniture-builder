// What an edited piece goes through before it is saved, shared by the web store and the native app.
import { buildModel } from './build';
import { hasStagger, refreshStagger } from './stagger';
import type { Design } from './types';
import { applyDesignBindings } from './variables';

/**
 * The piece's own bindings take its own variables' values (ADR-210; `skip` names the targets a project binding holds),
 * an edited copy of a brand's product stops being that brand's product (ADR-028), and staggered rows are written from
 * their rule for the size the piece has now (ADR-282).
 */
export function settleDesign(next: Design, skip: readonly string[] = []): Design {
  const bound = applyDesignBindings(next, [...skip]);
  const debranded =
    bound.catalog?.brand && bound.catalog.origin
      ? { ...bound, catalog: { ...bound.catalog, brand: undefined } }
      : bound;
  return hasStagger(debranded.product)
    ? refreshStagger(debranded, buildModel(debranded))
    : debranded;
}
