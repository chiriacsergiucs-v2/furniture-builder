// What every edit of a design goes through before it is stored, on the web and in the native app.
import { buildModel } from './build';
import { hasStagger, refreshStagger } from './stagger';
import type { Design } from './types';
import { applyDesignBindings } from './variableCore';

/** `skip`: binding targets a project binding holds (ADR-210). */
export function settleDesign(next: Design, skip: readonly string[] = []): Design {
  // The piece's own bindings take its own variables' values (ADR-210).
  const bound = applyDesignBindings(next, skip);
  // A copy of a brand's product stops being that brand's product once edited; its origin stays (ADR-028).
  const debranded =
    bound.catalog?.brand && bound.catalog.origin
      ? { ...bound, catalog: { ...bound.catalog, brand: undefined } }
      : bound;
  // Staggered rows (ADR-282) are written from their rule for the size the piece has now.
  return hasStagger(debranded.product)
    ? refreshStagger(debranded, buildModel(debranded))
    : debranded;
}
