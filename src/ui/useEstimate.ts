/**
 * The cost estimate of what is shown (ADR-062, ADR-161, ADR-172): the shopping lines of the derived view, the user's
 * prices and the seller prices, as one hook shared by the Shopping list and the header chip so both show one number.
 */
import { useEffect, useMemo } from 'react';
import {
  CURRENCY_ID,
  DEFAULT_CURRENCY,
  estimate,
  type Estimate,
  type PriceEntry,
  runUnitFits,
  type SellerLookup,
} from '../core/prices';
import { sheetsToBuy } from '../core/nesting';
import { sinkList } from '../core/project';
import { productIndex, sellerPriceLookup } from '../core/sellers';
import {
  pricedRunPanels,
  shoppingList,
  worktopJointList,
  type ShopLine,
} from '../core/shopping';
import { useDesign } from '../store/designStore';
import { useFastenerCounts } from './Fasteners';
import { useFastenerChoices } from '../store/fastenerStore';
import { usePrices } from '../store/priceStore';
import { useSellerCatalogs } from './ProductPicker';
import { useNesting } from './useNesting';
import { useView } from '../store/useView';

interface EstimateView {
  lines: ShopLine[];
  prices: PriceEntry[];
  priceState: 'idle' | 'loading' | 'ready' | 'failed';
  seller: SellerLookup | undefined;
  est: Estimate;
  currency: string;
  /** The sheets per board from the layout, or null until it is laid out; a board with a part not placed has none. */
  sheets: Map<string, number> | null;
  /** The prices, seller catalogs and sheet layout are all in, or have failed: the total will not change by itself. */
  ready: boolean;
}

export function useEstimate(
  /** How long the parts must rest before the sheets are laid out again, ms (audit P6-14). */
  delay?: number,
): EstimateView {
  const view = useView();
  const runParts = useDesign((s) =>
    s.project && !s.editingItemId ? s.project.runParts : undefined,
  );
  const runProducts = useDesign((s) =>
    s.project && !s.editingItemId ? s.project.runProducts : undefined,
  );
  const shownProject = useDesign((s) => (s.project && !s.editingItemId ? s.project : undefined));
  const sinks = useMemo(() => (shownProject ? sinkList(shownProject) : []), [shownProject]);
  const worktopJoints = useMemo(
    () => (shownProject ? worktopJointList(shownProject) : []),
    [shownProject],
  );
  const fastenerCounts = useFastenerCounts();
  const fastenerChoices = useFastenerChoices();
  const prices = usePrices((s) => s.prices);
  const priceState = usePrices((s) => s.state);
  const load = usePrices((s) => s.load);
  useEffect(() => load(), [load]);
  // Seller prices (ADR-161): the bundled catalogs load only when a line links a seller product (a run part's too).
  const needsCats =
    !!runProducts ||
      Object.keys(view.hardwareProducts ?? {}).length > 0 ||
      !!view.sellerItems?.length ||
      view.rows.some((r) => r.band?.product) ||
      [...view.materials, ...(runParts ?? []).map((r) => r.material)].some(
        (m) => m.product || m.band?.product || m.frontBand?.product,
      );
  const cats = useSellerCatalogs(needsCats);
  const index = useMemo(() => (cats && cats !== 'error' ? productIndex(cats) : null), [cats]);
  // Run parts whose product's unit fits are priced by it and leave their board's line (ADR-206).
  const runPriced = useMemo(() => {
    const out = new Set<string>();
    if (!index || !runProducts) return out;
    const price = sellerPriceLookup(index);
    for (const [k, v] of Object.entries(runProducts)) {
      const sp = price(v);
      if (sp && runUnitFits(sp.unit)) out.add(k);
    }
    return out;
  }, [index, runProducts]);
  // Those parts are bought as products, so they are not laid out on sheets as well (audit P1-10).
  const onProducts = useMemo(
    () => pricedRunPanels(runParts, runProducts, runPriced),
    [runParts, runProducts, runPriced],
  );
  const n = useNesting(true, onProducts, delay);
  const sheets = useMemo(() => (n.status === 'done' ? sheetsToBuy(n.results) : null), [n]);
  const lines = useMemo(
    () =>
      shoppingList({
        rows: view.rows,
        materials: view.materials,
        hardware: view.hardware,
        sheets,
        runParts,
        sinks,
        worktopJoints,
        diagnostics: view.diagnostics,
        fasteners: { counts: fastenerCounts, choices: fastenerChoices },
        hardwareProducts: view.hardwareProducts,
        sellerItems: view.sellerItems,
        runProducts,
        runPriced,
      }),
    [
      view,
      sheets,
      runParts,
      sinks,
      worktopJoints,
      fastenerCounts,
      fastenerChoices,
      runProducts,
      runPriced,
    ],
  );
  const seller = useMemo<SellerLookup | undefined>(
    () => (index ? sellerPriceLookup(index) : undefined),
    [index],
  );
  const currency = useMemo(
    () => prices.find((p) => p.id === CURRENCY_ID)?.text ?? DEFAULT_CURRENCY,
    [prices],
  );
  const est = useMemo(() => estimate(lines, prices, seller), [lines, prices, seller]);
  const ready =
    (priceState === 'ready' || priceState === 'failed') &&
    (!needsCats || cats !== null) &&
    (n.blocked || n.status === 'error' || n.fresh);
  return { lines, prices, priceState, seller, est, currency, sheets, ready };
}
