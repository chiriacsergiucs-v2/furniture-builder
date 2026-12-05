# Flow: cut list, sheet layouts (nesting) and the stand-alone optimizer

- Status: confirmed (verified by reading; nesting time and the number of live workers are "not measured").
- Entry point: `src/store/useView.ts:199` `useView` (cut list), `src/ui/useNesting.ts:19` `useNesting` (sheets), `src/ui/Optimizer.tsx:42` (optimizer page, lazy at `src/ui/App.tsx:33`).
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/store/designStore.ts:204` | `set` | Any edit changes an input of the derived view. |
| handler | `src/store/useView.ts:129` | `viewOf` | One cached view per set of inputs. |
| state | `src/store/useView.ts:137` | `makeView` | Builds the view: piece or project branch. |
| domain | `src/core/cutlist.ts:63` | `cutlist` | Grouped rows (`src/store/useView.ts:178`); projects through `projectCutlist` (`src/core/projectProfiles.ts:354`). |
| calculation | `src/core/nesting/fromDesign.ts:8` | `nestingJobs` | Jobs per material, built lazily (`src/store/useView.ts:193`); `jobsFromCutlist` at `src/core/nesting/index.ts:19`. |
| side-effect | `src/ui/useNesting.ts:46` | `postMessage` | 250 ms after a view change the jobs go to a worker (`packages/nesting/src/client.ts:8`, `packages/nesting/src/worker.ts:21`). |
| calculation | `packages/nesting/src/place.ts:476` | `nest` | Placement, then `validateNest` on the result (`packages/nesting/src/place.ts:497`). |
| rendering | `src/ui/Sheets.tsx:19` | Sheets tab | Sheet drawings; the estimate reads the same result (`src/ui/useEstimate.ts:51`). |
| feedback | `src/ui/useNesting.ts:45` | error text | "The sheet layout could not run in this browser."; running and blocked states. |

Persistence: none; nothing of the cut list or layouts is saved.

## Failure path

- Errors in the design: `blocked`, no layout runs (`src/ui/useNesting.ts:24`, `src/ui/useNesting.ts:27`).
- The worker cannot be created: the catch runs `nest` on the main thread (`src/ui/useNesting.ts:49`); a worker runtime error shows the error text (`src/ui/useNesting.ts:45`).
- A stale result: ignored by request id (`src/ui/useNesting.ts:34`); the superseded job is not cancelled in the worker.

## Issues

1. **Nesting runs after each settled change of the derived view even when no sheet view is open** (redundant calculation; verified by reading, not measured): the hook's own comment says "while the Sheets tab is open" (`src/ui/useNesting.ts:16`), but `useEstimate` calls `useNesting(true)` unconditionally (`src/ui/useEstimate.ts:51`) and one `EstimateChip` is mounted in the editor (`src/ui/shell/EstimateChip.tsx:13`): the bar's when the screen is not a phone (`src/ui/shell/AppBar.tsx:379`), the compact one on a phone (`src/ui/shell/EditorWork.tsx:590`), never both. "After each settled change", not "after every edit" (corrected in review pass 4): the run waits 250 ms and a newer change cancels it (`src/ui/useNesting.ts:54`, `src/ui/useNesting.ts:55`), nothing runs while the view has an error (`src/ui/useNesting.ts:27`), and the layout runs in a Web Worker (`packages/nesting/src/client.ts:8`). On the main thread per run: the jobs are built (`src/ui/useNesting.ts:29`), the state changes twice (`src/ui/useNesting.ts:32`, `src/ui/useNesting.ts:35`), and the shopping list and estimate are made again when the sheet counts arrive (`src/ui/useEstimate.ts:93`); without a worker the layout itself runs there (`src/ui/useNesting.ts:49`).
2. **One worker and one run per hook instance** (redundant calculation; verified by reading; instance count at run time not measured): the worker is a `useRef` inside the hook (`src/ui/useNesting.ts:22`), so the chip, the Sheets tab (`src/ui/Sheets.tsx:19`), the Shopping tab (`src/ui/Shopping.tsx:108`) and the client print sheet (`src/ui/PrintClient.tsx:24`) each nest the same jobs in their own worker when mounted together. The chip alone is one instance: its two mount points exclude each other by the phone media query (`src/ui/shell/AppBar.tsx:294`, `src/ui/shell/EditorWork.tsx:215`).
3. **The effect depends on the whole view** (theoretical): `[active, blocked, view]` (`src/ui/useNesting.ts:56`); a price or fastener change that does not alter parts still gives a new `view` and a new run.
4. **Superseded jobs keep running** (theoretical): there is no cancel message; a slow layout delays the next one in the same worker.
5. **The optimizer page repeats the worker logic** (duplication; verified by reading): `src/ui/Optimizer.tsx:60` and `src/ui/Optimizer.tsx:67` re-implement create-worker, post, and main-thread fallback.
6. **The project view rebuilds each piece for fixings** (redundant calculation; verified by reading): `src/store/useView.ts:150`, see [flow-geometry-recalc](flow-geometry-recalc.md).
