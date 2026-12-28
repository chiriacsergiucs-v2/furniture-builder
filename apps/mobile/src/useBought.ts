// The run parts bought as their product (ADR-206), which the cut list and the sheet layouts mark instead of cutting
// (G-759). Which they are depends on the seller prices, so the catalogs are loaded when a run part links a product.
import { productIndex, sellerPriceLookup } from '@furniture-builder/core/sellers';
import { boughtRunPanels } from '@furniture-builder/core/shopping';
import { useMemo } from 'react';
import type { OutputData } from './outputData';
import { useSellerCatalogs } from './useSellerCatalogs';

export function useBought(data: OutputData) {
  const { cats } = useSellerCatalogs(!!data.runProducts);
  const bought = useMemo(
    () =>
      boughtRunPanels(
        data.runParts,
        data.runProducts,
        cats && cats !== 'error' ? sellerPriceLookup(productIndex(cats)) : undefined,
      ),
    [data, cats],
  );
  return { bought, ready: !data.runProducts || cats !== null, failed: cats === 'error' };
}
