# Flow: geometry recalculation (design → model → project model → derived views)

- Status: confirmed (verified by reading; no timing was measured — render and recalculation frequency are "not measured", runtime measurement was out of scope).
- Entry point: `src/store/designStore.ts:150` `commit` and `src/store/designStore.ts:310` `commitProject`. Not a user flow of its own: every editing flow ends here.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/store/designStore.ts:150` | `commit` | Any piece edit. A project edit enters at `commitProject` (`src/store/designStore.ts:310`). |
| handler | `src/store/designStore.ts:159` | `resizeBlocked` / `lockBlocked` / `kitBlocked` | Refusals first. |
| state | `src/store/designStore.ts:204` | `set` | One `set` with `design`, `model`, `past`, `dirtyAt` (`src/store/designStore.ts:182`). |
| domain | `src/core/variableCore.ts:649` | `applyDesignBindings` | Then the brand rule (`src/store/designStore.ts:170`) and stagger rows (`src/store/designStore.ts:175`). |
| calculation | `src/core/build.ts:22` | `buildModel` | Generator by product kind (`src/core/build.ts:25`), part and role boards (`src/core/build.ts:42`), checks (`src/core/build.ts:93`), rules (`src/core/build.ts:266`). |
| calculation | `src/core/projectModel.ts:72` | `buildProjectModel` | `resolvePlacements`, run handles, common and shared builds, `placeItem` per piece (`src/core/projectModel.ts:80`), merged materials and diagnostics. |
| side-effect | `src/store/designStore.ts:356` | `pruneRunExtras(pruneShared(pruneConnections(pruneCommon(pruneGroups(…)))))` | The project commit pipeline: links (`src/store/designStore.ts:321`), template references (`src/store/designStore.ts:323`), locks (`src/store/designStore.ts:327`), sets and bindings (`src/store/designStore.ts:345`), stagger (`src/store/designStore.ts:349`), prunes, placements, run parts, worktops (`src/store/designStore.ts:351`). |
| persistence | `src/ui/shell/SaveStatus.tsx:66` | autosave effect | Triggered by the new `design`/`project` reference. Generated geometry is never saved: only the document is (`src/persist/db.ts:287`). |
| rendering | `src/store/useView.ts:129` | `viewOf` | The cut list, hardware and nesting jobs are derived once per state and shared by every `useView()` (`src/store/useView.ts:131`). |
| feedback | `src/ui/shell/checkCounts.ts:12` | `useCheckCounts` | Error and warning counts in the bar. |

## Failure path

- A refused change: `notice` is set and the reason returned (`src/store/designStore.ts:161`, `src/store/designStore.ts:328`); for a project refusal after a piece-editor session the project is put back to its state before the session (`src/store/designStore.ts:335`).
- A value held by a binding: the change is applied except for the bound field, and `notice` says why (`src/store/designStore.ts:347`, `src/store/designStore.ts:372`).
- An exception in a generator, a prune step or `buildProjectModel`: nothing catches it between the UI handler and the store (`src/store/designStore.ts:184`, `src/store/designStore.ts:370`); the store would keep its previous state because `set` is the last step. Not reproduced; whether any step can throw on valid documents was not established (theoretical).

## Issues

1. **No memoisation of `buildModel`** (redundant calculation; verified by reading, not measured): callers per edit are listed in [flow-dimension-change](flow-dimension-change.md) issue 1. `placeItem` is cached per item object and options (`src/core/projectPlace.ts:179`, `src/core/projectPlace.ts:197`) but its inner `buildModel` call (`src/core/projectPlace.ts:212`) does not share with the store's own `model` for the drilled piece (`src/store/designStore.ts:184`), nor with `restagger` (`src/store/designStore.ts:126`), `outerSize` (`src/core/sizeLock.ts:81`) or `useView` (`src/store/useView.ts:150`).
2. **The project commit is a 19-call pipeline in one closure** (coordination; verified by reading): `commitProject` composes links, template references, two lock checks, sets, two kinds of bindings, re-made parts, the held check, restagger and nine nested prune and refresh calls (`src/store/designStore.ts:321` to `src/store/designStore.ts:356`; the numbered list of all 19 is in [modules/store.md](../modules/store.md#commitproject-passes)), each given the whole project (how much each walks was not measured), for every change including a 10 mm move or a selection-independent setting. Which passes a given change can affect is not expressed anywhere.
3. **Two models are kept in step by hand** (coordination; verified by reading): the store holds `design`/`model` for the open or drilled piece and `project`/`projectModel`; `syncItem` (`src/store/designStore.ts:265`), `drillView` (`src/store/designStore.ts:292`), `settle` (`src/store/designStore.ts:303`) and `loadDrill` (`src/store/designStore.ts:279`) exist only to keep the copy of one piece equal in both. A drilled edit builds the piece model (`src/store/designStore.ts:184`), then, if the pipeline changed the piece again (bindings, stagger), `drillView` upgrades and builds it once more (`src/store/designStore.ts:298`, `src/store/designStore.ts:300`).
4. **Callers repeat what the commit already does** (redundant transformation; verified by reading): `schemaVersion: PROJECT_SCHEMA` is set by callers (`src/store/designRoomActions.ts:56`, `src/store/designRoomActions.ts:103`, `src/store/designRoomActions.ts:121`) and again by `commitProject` (`src/store/designStore.ts:361`); `updatedAt` is stamped by `resizeItem` (`src/store/designStore.ts:1208`) and again by the commit (`src/store/designStore.ts:362`).
5. **Derived views are computed during render** (theoretical): `viewOf` runs `makeView` inside the first `useView()` render after an edit (`src/store/useView.ts:132`), so the cut list for a whole project is computed on the render path. Not measured.
6. **Unnecessary re-renders after a commit** (theoretical, not measured): components that select whole objects re-render on every commit even when closed or unaffected — `src/ui/shell/MoreMenu.tsx:54` (`design`, `model`, `project`), `src/ui/shell/EditorWork.tsx:204` (`project`), `src/ui/shell/SaveStatus.tsx:29`.
