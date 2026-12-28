/**
 * The run parts bought as their product (ADR-206), which every cut output marks instead of cutting (G-759). Which they
 * are depends on the seller prices, so the bundled catalogs are loaded when a run part links a product.
 */
import { useMemo } from 'react';
import type { Project } from '@furniture-builder/core/projectDoc';
import { productIndex, sellerPriceLookup } from '@furniture-builder/core/sellers';
import { boughtRunPanels } from '@furniture-builder/core/shopping';
import { useSellerCatalogs } from './ProductPicker';

export function useBought(project: Project | null | undefined) {
  const runParts = project?.runParts;
  const runProducts = project?.runProducts;
  const cats = useSellerCatalogs(!!runProducts);
  const bought = useMemo(
    () =>
      boughtRunPanels(
        runParts,
        runProducts,
        cats && cats !== 'error' ? sellerPriceLookup(productIndex(cats)) : undefined,
      ),
    [runParts, runProducts, cats],
  );
  return { bought, ready: !runProducts || cats !== null, failed: cats === 'error' };
}
