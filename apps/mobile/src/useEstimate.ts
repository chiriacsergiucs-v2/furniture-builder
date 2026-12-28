// The cost estimate of a piece or project (ADR-062, ADR-161, ADR-172): its shopping lines with the user's prices and
// the seller prices, shared by the shopping list and the running estimate, so both show one number.
import { estimate, runPricedKeys, type PriceEntry } from '@furniture-builder/core/prices';
import { productIndex, sellerPriceLookup } from '@furniture-builder/core/sellers';
import { pricedRunPanels } from '@furniture-builder/core/shopping';
import { useMemo } from 'react';
import type { OutputData } from './outputData';
import { needsCatalogs } from './sellerShopping';
import { useLayouts } from './Sheets';
import { shoppingLines } from './shoppingOutput';
import { useSellerCatalogs } from './useSellerCatalogs';

/** `delay`: how long before the sheets are laid out, ms. */
export function useEstimate(data: OutputData, prices: PriceEntry[], delay?: number) {
  const needsCats = needsCatalogs(data);
  const { cats, retry } = useSellerCatalogs(needsCats);
  const seller = useMemo(
    () => (cats && cats !== 'error' ? sellerPriceLookup(productIndex(cats)) : undefined),
    [cats],
  );
  // Run parts whose product's unit fits are priced by it and leave their board's line and the layout (ADR-206).
  const runPriced = useMemo(
    () => runPricedKeys(data.runProducts, seller),
    [data.runProducts, seller],
  );
  // Designs with errors are not laid out (ADR-018): boards show in m².
  const input = useMemo(
    () =>
      data.blocked
        ? undefined
        : { jobs: data.jobs(pricedRunPanels(data.runParts, data.runProducts, runPriced)) },
    [data, runPriced],
  );
  const layout = useLayouts(input, delay);
  const lines = useMemo(
    () => shoppingLines(data, layout?.results, runPriced),
    [data, layout, runPriced],
  );
  const est = useMemo(() => estimate(lines, prices, seller), [lines, prices, seller]);
  /** The sheets are still being counted or the seller prices read: the total may still change. */
  const waiting = (!!input && !layout) || (needsCats && cats === null);
  return { lines, est, seller, input, layout, needsCats, cats, retry, waiting };
}
