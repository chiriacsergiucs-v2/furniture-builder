# Flow: shopping list, prices and the estimate

- Status: confirmed (verified by reading).
- Entry point: `src/ui/Shopping.tsx:108` (Shopping tab); `src/ui/shell/EstimateChip.tsx:13` (estimate in the bar).
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/Shopping.tsx:117` | price field | The user enters a price for a line. |
| handler | `src/store/priceStore.ts:35` | `setPrice` | Updates the list in the store at once, then saves. |
| state | `src/store/priceStore.ts:20` | `usePrices` | Device-level prices; `load` once (`src/store/priceStore.ts:23`). |
| domain | `src/core/shopping.ts:139` | `shoppingList` | Lines from the cut list, sheets, edge band and hardware. |
| calculation | `src/core/prices.ts:146` | `estimate` | Total and missing prices, from lines and prices; sheets come from nesting (`src/ui/useEstimate.ts:51`). |
| persistence | `src/store/priceStore.ts:37` | `savePrice` | One row in the prices table. |
| side-effect | `src/ui/Shopping.tsx:132` | `parsePricesCsv` | A price list can be imported and exported as CSV (`src/core/prices.ts:241`, `src/core/prices.ts:253`). |
| rendering | `src/ui/Shopping.tsx:108` | `useEstimate` | The tab and the chip. |
| feedback | `src/ui/Shopping.tsx:117` | `setMsg` | "The price could not be saved on this device." |

## Failure path

- A price that cannot be saved: the message is shown (`src/ui/Shopping.tsx:117`), but the store already holds the new price (`src/store/priceStore.ts:36`) and is not rolled back, so the estimate shows a price that is not on the device until the next reload.
- Prices cannot be read: state `failed` (`src/store/priceStore.ts:32`); the chip and tab show it.
- Errors in the design: the shopping exports are blocked (`src/ui/Shopping.tsx:197`).

## Issues

1. **Optimistic price with no rollback** (verified by reading): `src/store/priceStore.ts:36`, `src/store/priceStore.ts:37`.
2. **The estimate drags nesting into every mounted consumer** (redundant calculation; verified by reading): `src/ui/useEstimate.ts:51`; see [flow-cutlist-nesting](flow-cutlist-nesting.md) issues 1 and 2.
3. **`load` never retries** (verified by reading): after `failed`, `load` returns because the state is not `idle` (`src/store/priceStore.ts:24`); only an explicit `reload` recovers.
