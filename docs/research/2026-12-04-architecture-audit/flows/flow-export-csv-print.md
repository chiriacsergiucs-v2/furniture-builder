# Flow: cut-list CSV and printing

- Status: confirmed (verified by reading).
- Entry point: `src/ui/Output.tsx:163` (Download CSV), `src/ui/Output.tsx:190` (Print), `src/ui/Output.tsx:205` (client sheet).
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/Output.tsx:163` | Download CSV | Or Print (`src/ui/Output.tsx:190`). |
| handler | `src/ui/Output.tsx:138` | `blocked` | Errors block both. |
| state | `src/store/useView.ts:199` | `useView` | The cut list rows come from the shared derived view. |
| domain | `src/core/cutlist.ts:63` | `cutlist` | Grouped parts with edge-band notation. |
| calculation | `src/core/ro.ts:442` | `cutlistCsvRo` | CSV text in the print language. |
| side-effect | `src/ui/shell/PrintHost.tsx:8` | `PrintHost` | Print: the print sheet mounts, fonts load (`src/ui/shell/PrintHost.tsx:17`), then `window.print()` (`src/ui/shell/PrintHost.tsx:23`); `afterprint` unmounts it (`src/ui/shell/PrintHost.tsx:15`). |
| persistence | `src/ui/shell/files.ts:5` | `download` | None in the app. |
| rendering | `src/ui/PrintSheet.tsx:27` | `PrintSheet` | The printed pages; the client sheet is `src/ui/PrintClient.tsx:18`. |
| feedback | `src/ui/Output.tsx:138` | `blocked` | The blocked message in the tab. |

Other CSV outputs: shopping list (`src/ui/Shopping.tsx:257`, `src/core/shopping.ts:399`) and the price list export and import (`src/ui/Shopping.tsx:320`, `src/ui/Shopping.tsx:334`, `src/core/prices.ts:241`, `src/core/prices.ts:253`).

## Failure path

- Errors: buttons disabled and a message (`src/ui/Output.tsx:138`).
- Print: the promise chain that ends in `window.print()` has no rejection handler (`src/ui/shell/PrintHost.tsx:21`); if a font load rejected, the sheet would stay mounted and nothing would print (theoretical; not reproduced).
- A bad price CSV: the import reports the lines it could not read (`src/ui/Shopping.tsx:132`).

## Issues

1. **The client print sheet runs its own estimate, which runs nesting** (redundant calculation; verified by reading): `src/ui/PrintClient.tsx:24` calls `useEstimate`, which calls `useNesting(true)` (`src/ui/useEstimate.ts:51`); see [flow-cutlist-nesting](flow-cutlist-nesting.md).
2. **Print is a global flag plus an effect** (coordination; verified by reading): the Output tab sets `printing` in the UI store (`src/ui/Output.tsx:190`), `PrintHost` reacts in an effect and calls `window.print()`; the result of printing is not known to the caller.
3. **No rejection handler on the print chain** (theoretical): see the failure path.
