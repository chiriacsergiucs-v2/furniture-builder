# Module analysis: src/store (batch S2-B)

Baseline commit `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Machine-readable owners:
[../data/state-ownership.json](../data/state-ownership.json). The editor view of the same owners:
[../editor-state-map.md](../editor-state-map.md). Persistence, the network boundary and the backend:
[persist-online.md](persist-online.md).

## Scope and method

- Scope: the 41 files of `src/store/` (5 740 lines, measured in `data/metrics.json`).
- Labels used below. **Measured**: a number from the stage 1 data (`data/metrics.json`, `data/dependency-graph.json`,
  `data/symbol-inventory.json`) or from a `grep` count over the baseline tree, with the pattern named. **Verified by
  reading**: the cited lines were read. **Theoretical**: a consequence reasoned from the code that was not run. Nothing
  here was run in a browser, so render counts and timings are **not measured**.
- Consumers and tests in the table are direct importers from `data/dependency-graph.json` (static, dynamic and
  type-only edges together; "(dyn)" marks an `import()`). A file with "no direct import" by a test can still be
  exercised through another module.
- Metrics per file are from `data/metrics.json` (rules in `methodology.md`, written by batch S1-B).

## Summary (measured)

| Fact | Value | Source |
| --- | --- | --- |
| Files, lines | 41 files, 5 740 lines | `data/metrics.json` |
| Zustand stores | 11 (`create<` in `src/store`: `useDesign` and the ten in the table of section 2), none elsewhere in `src` | `git grep -n "create<" -- src/store` (11 lines; corrected from 10 after review pass 2) |
| React contexts in `src` | 1 (`ViewOverride`, src/store/useView.ts:100) | grep `createContext` |
| Module-variable value holders in `src/store` | 16 files | grep `^let ` and listener sets |
| `useDesign(` hook calls outside `src/store` | 495 in 60 files (`git grep -c "useDesign(" -- src ':!src/store'` at the baseline; corrected in review pass 4 from "73 files": 73 is the number of files outside the store that name `useDesign` at all, the 13 others use only `getState`, `setState` or `subscribe`), plus 77 `getState`/`setState`/`subscribe` calls | grep |
| Whole-object selectors | `s.project` 57 calls in 30 files; `s.design` 16 in 13; `s.model` 9 in 8; `s.projectModel` 9 in 6 | grep `useDesign\(\(s\) => s\.<field>\)` |
| Fan-in of `designStore.ts` | 83 production files (65 ui, 9 viewer, 10 store), 103 test files | `data/dependency-graph.json` |
| Import cycles touching `src/store`, `src/persist`, `src/online` | none | `data/dependency-graph.json` `cycles` |
| `State` interface | 36 state fields, about 150 action signatures | regex over src/store/designState.ts:61 to the closing brace; multi-line signatures may be miscounted |

<a id="per-file-table"></a>

## Per-file table

Columns: responsibility (verified by reading); exports (first six, from `data/symbol-inventory.json`); consumers and
tests (measured, direct importers); side effects (verified by reading); complexity (measured) with a note; refactoring
candidate.

| File | Responsibility | Exports | Consumers | Side effects | Tests | Complexity | Refactoring candidate |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `src/store/accountActions.ts` | What the account UI does: start-up session check, sign in/up/out, switch, sync now, export, delete account. Each action loads the online chunk first. | `initAccount`, `signInWithPassword`, `createAccount`, `continueWithGoogle`, `sendReset`, `saveNewPassword` and 6 more | src/ui 3 | Dynamic import of `src/online/client` through `online()`; writes `useAccount`; reads `location`, `history.replaceState`; downloads a file. | 1: account-ui.test.tsx | 175 lines, cyclomatic max 14, longest function 18. Module variable `unsubscribe` (src/store/accountActions.ts:11). | None; small and cohesive. |
| `src/store/accountStore.ts` | Zustand store of the account as the UI sees it; remembers the signed-in user on the device; the one `online()` dynamic import. | `AccountDialog`, `backendConfigured`, `useAccount`, `rememberAccount`, `forgetAccount`, `online` | src/store 2, src/ui 9 | Reads and writes localStorage `fb:account`, `fb:accounts`; reads `import.meta.env`. | 7: account-ui.test.tsx, assistant.test.ts, audit-account.test.tsx … | 115 lines, cyclomatic max 2, longest function 16. Generic `set(partial)` action (src/store/accountStore.ts:88). | Low: the open `set` lets any caller write any field. |
| `src/store/assistantActions.ts` | The catalog of store actions the assistant may call (`CATALOG`) and the list it may not (`EXCLUDED`), with argument specs and limits. | `CATALOG`, `EXCLUDED`, `actionSpecs` | src/store 2 | None at import beyond building tables. | 2: assistant.test.ts, editing-flows.test.ts | 526 lines, cyclomatic max 4, longest function 11. Mostly data: 526 lines, cyclomatic max 4. | Keep. It must be updated by hand with every new store action (guarded: tests/assistant.test.ts:31 fails when a store function is in neither list). |
| `src/store/assistantRun.ts` | Preview a plan by running it on the live design store and restoring the state; apply it as one undo step. | `Preview`, `previewPlan`, `applyPlan` | src/store 2 | `useDesign.setState(start, true)` (src/store/assistantRun.ts:80, src/store/assistantRun.ts:107). | 1: assistant.test.ts | 110 lines, cyclomatic max 9, longest function 25. Repeats the history cap as the literal 100 (src/store/assistantRun.ts:98). | Medium: preview on the live store (finding ST-05). |
| `src/store/assistantStore.ts` | Zustand store of the assistant chat: switch, consent, lines, preview; sends the request through the online chunk. | `ASSISTANT_MAX_TEXT`, `useAssistant` | src/ui 2 | localStorage `fb:assistant`, `fb:assistant-consent`; network through `online().askAssistant` (src/store/assistantStore.ts:101). | 2: assistant.test.ts, assistant.test.tsx | 163 lines, cyclomatic max 12, longest function 101. `send` is 57 lines with five exits. | Low. |
| `src/store/clearances.ts` | The Clearances toggle shared by the plan and the 3D view; session only. | `useClearances` | src/ui 1, src/viewer 1 | Module variable and listener set. | no direct import | 25 lines, cyclomatic max 1, longest function 10. Own listener set (src/store/clearances.ts:6) instead of `createListeners`. | Low: use `createListeners` (3 lines). |
| `src/store/confirmStore.ts` | The one confirmation or prompt on screen. | `Ask`, `useAsk` | src/ui 1 | None. | 1: store-locations.test.ts | 19 lines, cyclomatic max 1, longest function 1. | None. |
| `src/store/designRoomActions.ts` | Action slice: placing by tap, room drawing, wall edits, model drop, plan scale. | `roomActions` | src/store 1 | Through `StoreHelpers` only. | no direct import | 149 lines, cyclomatic max 8, longest function 123. One factory function of | None on its own; see the design store. |
| `src/store/designRunActions.ts` | Action slice: runs (plinth, worktop, handles, sink, hob), apply style/material/finish, common and shared panels, fill room, owned parts. | `runActions` | src/store 1 | Through `StoreHelpers` only. | no direct import | 344 lines, cyclomatic max 19, longest function 285. One factory of 285 lines, cognitive max 31. | Medium: the largest slice; no direct test import (measured), covered through designStore tests. |
| `src/store/designState.ts` | The `State` interface (36 state fields and about 150 action signatures) and `StoreHelpers`; types only. | `Tab`, `State`, `StoreHelpers` | src/store 5, src/ui 2 | None. | no direct import | 568 lines, cyclomatic max 1, longest function 0. 568 lines of types; fan-out 19 type imports. | Low: the interface mixes domain, session and view fields (finding ST-09). |
| `src/store/designStore.ts` | `useDesign`: the open piece, the open project, both derived models, selection, both undo histories, gesture state, view flags; `commit` and `commitProject` pipelines. | `*`, `useDesign` | src/store 10, src/ui 65, src/viewer 9 | localStorage `fb:link-all-off` (src/store/designStore.ts:135); `Date.now()` and `new Date()` stamps (src/store/designStore.ts:178). | 103: align.test.ts, app-render-count.test.tsx, arrange.test.ts … | 1377 lines, cyclomatic max 23, longest function 1238. The store creator is one function of 1238 lines; fan-in 83, fan-out 41 (measured). | High: the central hotspot (findings ST-01 to ST-04, ST-09). |
| `src/store/designVariables.ts` | Action slice: project and piece variables, bindings, value sets, definition lists. | `variableActions` | src/store 1 | Through `StoreHelpers` only. | no direct import | 159 lines, cyclomatic max 5, longest function 109. One factory of | None. |
| `src/store/deviceValue.ts` | `createListeners`: the subscriber list for `useSyncExternalStore` hooks. | `createListeners` | src/store 8, src/ui 1, src/viewer 3 | None. | no direct import | 18 lines, cyclomatic max 1, longest function 14. 18 lines; fan-in 12. | None. |
| `src/store/fastenerStore.ts` | Zustand cache of the user’s fastener list, with reload after a failed write. | `useFastenerList`, `useFastenerChoices` | src/store 1, src/ui 3 | IndexedDB `prices` table through `src/persist/db`. | 2: audit-rest.test.tsx, store-locations.test.ts | 65 lines, cyclomatic max 2, longest function 29. Rolls back by re-reading (src/store/fastenerStore.ts:52). | None. |
| `src/store/focusedProblem.ts` | Hook: the picked problem as it stands in the current project, with repairs, memoised per project model. | `FocusedProblem`, `useFocusedProblem` | src/ui 3, src/viewer 1 | WeakMap cache (src/store/focusedProblem.ts:21). | no direct import | 54 lines, cyclomatic max 10, longest function 25. Derived state done as a hook plus cache. | None. |
| `src/store/keepProportions.ts` | Keep-proportions switch for the selected 3D model; resets when the selection changes. | `setKeepProportions`, `keepProportionsNow`, `useKeepProportions` | src/ui 1, src/viewer 1 | `useDesign.subscribe` at import (src/store/keepProportions.ts:13). | 1: model-size.test.ts | 33 lines, cyclomatic max 3, longest function 6. The only store subscription outside React. | Low. |
| `src/store/libraryStore.ts` | Facade: the one way `src/ui` reaches `src/persist/db` (ADR-223); about 45 one-line pass-through functions. | `CopyResult`, `DesignListing`, `ProjectListing`, `RecentlyDeleted`, `StoredDesign`, `StoredModel` and 51 more | src/store 1, src/ui 31, src/ui(dyn) 1, src/viewer 2 | None of its own; each call writes or reads IndexedDB or localStorage. | 3: audit-reminder.test.tsx, audit-boards.test.tsx, persist.test.ts | 159 lines, cyclomatic max 1, longest function 2. 159 lines, no logic; fan-in 29. | Do nothing: the indirection is what `tests/layering.test.ts` enforces. It owns no state, so the name "store" misleads. |
| `src/store/pieceListStore.ts` | Zustand: piece list open, the catalog item being dragged; plus the registered 3D floor-hit function. | `NewPieceDrag`, `usePieceList`, `registerViewHit`, `viewDropHit` | src/ui 6, src/viewer 1 | Module variable `viewHit` (src/store/pieceListStore.ts:36). | 2: catalog-drop-3d.test.ts, store-locations.test.ts | 41 lines, cyclomatic max 2, longest function 6. | None. |
| `src/store/priceStore.ts` | Zustand cache of the user’s price list. | `usePrices` | src/ui 3 | IndexedDB `prices` through `src/persist/db`. | 1: store-locations.test.ts | 39 lines, cyclomatic max 2, longest function 20. No roll-back when `savePrice` fails (src/store/priceStore.ts:35). | Low: align with the fastener store. |
| `src/store/problemStore.ts` | Zustand: the problem picked under Checks and the previewed repair. | `useProblem` | src/store 1, src/ui 5 | None. | 2: audit-rest-components.test.tsx, store-locations.test.ts | 29 lines, cyclomatic max 1, longest function 9. | None. |
| `src/store/refCountedUrls.ts` | Ref-counted cache of object URLs, shared by two loaders. | `refCountedUrls` | src/store 2 | `URL.revokeObjectURL` (src/store/refCountedUrls.ts:39). | no direct import | 43 lines, cyclomatic max 5, longest function 38. | None. |
| `src/store/saveToCatalog.ts` | Save a design or a project piece as a local template, then link the piece. | `CatalogMetaInput`, `SaveResult`, `saveDesignToCatalog`, `saveItemToCatalog` | src/ui 3 | IndexedDB through `useTemplates.save`; one project commit. | 2: catalog-flows.test.ts, save-to-catalog.test.ts | 58 lines, cyclomatic max 4, longest function 18. Async workflow across two stores. | None. |
| `src/store/templatesStore.ts` | Zustand cache of local templates; template-edit save and cancel workflows. | `useTemplates`, `saveRevision`, `saveTemplateEdit`, `cancelTemplateEdit` | src/store 1, src/ui 3 | IndexedDB `templates`. | 5: catalog-flows.test.ts, audit-catalog.test.tsx, catalog.test.tsx … | 88 lines, cyclomatic max 5, longest function 35. Workflow functions call two stores (src/store/templatesStore.ts:73). | Low. |
| `src/store/themeColours.ts` | User colours for the light and dark sets: parse, CSS text, apply as a `<style>` element. | `THEME_COLOURS`, `COLOUR_SETS`, `parseThemeColours`, `themeColourCss`, `applyThemeColours`, `setThemeColour` and 3 more | src/main.tsx 1, src/ui 1 | localStorage `fb:theme-colours`; DOM write (src/store/themeColours.ts:121). | 1: theme-colours.test.ts | 182 lines, cyclomatic max 16, longest function 30. Own listener set (src/store/themeColours.ts:114). | Low: not a store; UI theming code living in `src/store`. |
| `src/store/themeVars.ts` | User theme variables (sizes, radii): definitions, parse, apply on `<html>`. | `THEME_GROUPS`, `THEME_VARS`, `cssValue`, `parseThemeVars`, `applyThemeVars`, `setThemeVar` and 5 more | src/main.tsx 1, src/ui 1 | localStorage `fb:theme-vars`; DOM write (src/store/themeVars.ts:147). | 1: theme-vars.test.ts | 250 lines, cyclomatic max 12, longest function 23. Own listener set (src/store/themeVars.ts:140). | Low: same as themeColours. |
| `src/store/uiStore.ts` | `useUi`: editor mode, print state, dialogs open, wizard draft, sheet request, tree and group open state, hover, pin, entered space, focus look. | `WizardDraft`, `MODES`, `MODE_LABEL`, `parseMode`, `useUi`, `keepSheetClosedOnce` and 1 more | src/store 1, src/ui 32, src/viewer 1 | localStorage `fb:mode`; revokes an object URL (src/store/uiStore.ts:130). | 14: app-render-count.test.tsx, audit-output.test.tsx, audit-reminder.test.tsx … | 196 lines, cyclomatic max 4, longest function 72. 18 unrelated fields in one store; module flag `keepSheetClosed` (src/store/uiStore.ts:188). | Medium: pin/enter/hover are selection context of the open design (finding ST-09). |
| `src/store/useCanvasEditor.ts` | Device flag: the phone canvas editor. | `parseCanvasEditor`, `useCanvasEditor` | src/ui 3 | localStorage `fb:canvasEditor`. | 1: canvas-editor.test.ts | 31 lines, cyclomatic max 2, longest function 5. | Low: seven near-identical flag modules (finding ST-10). |
| `src/store/useCatalogFinder.ts` | Device flag: the catalog finder. | `parseCatalogFinder`, `useCatalogFinder` | src/ui 5 | localStorage `fb:catalogFinder`. | 1: catalog-finder.test.ts | 31 lines, cyclomatic max 2, longest function 5. | As above. |
| `src/store/useEntered.ts` | Hook: the entered space if it still exists in the open design; exits it otherwise. | `useEntered` | src/ui 2 | Writes `useUi` from an effect (src/store/useEntered.ts:20). | no direct import | 24 lines, cyclomatic max 4, longest function 15. Cross-store invalidation by effect. | Low (finding ST-09). |
| `src/store/useImageUrls.ts` | Hook: object URLs for stored pictures, ref-counted. | `ImageUrl`, `useImageUrls`, `imageKey` | src/store 2, src/ui 5, src/viewer 1 | IndexedDB `images` read through `libraryStore.loadImage`; `URL.createObjectURL`. | no direct import | 46 lines, cyclomatic max 2, longest function 18. | None. |
| `src/store/useLook.ts` | Device preference: simple or realistic 3D look. | `Look`, `defaultLook`, `parseLook`, `setLook`, `useLook` | src/ui 1, src/viewer 1 | localStorage `fb:look`. | 1: look-render.test.ts | 39 lines, cyclomatic max 3, longest function 5. | As useCanvasEditor. |
| `src/store/useMediaQuery.ts` | Hook over `matchMedia`; the `PHONE` query. | `useMediaQuery`, `PHONE` | src/ui 14 | `matchMedia` listener. | no direct import | 19 lines, cyclomatic max 2, longest function 13. 19 lines; no state of the app. | None; a UI hook that lives in `src/store`. |
| `src/store/useMoveAlone.ts` | Session toggle: move a piece without its connected neighbours. | `moveAloneIsOn`, `useMoveAlone` | src/ui 1, src/viewer 1 | Module variable. | no direct import | 22 lines, cyclomatic max 1, longest function 4. | None. |
| `src/store/useNewWizard.ts` | Device flag: the one-form wizard. | `useNewWizard` | src/ui 2 | localStorage `fb:newWizard`. | no direct import | 26 lines, cyclomatic max 2, longest function 5. | As useCanvasEditor. |
| `src/store/useSnap.ts` | Device preference: plan snapping. | `snapIsOn`, `useSnap` | src/ui 4, src/viewer 2 | localStorage `fb:plan-snap`. | no direct import | 34 lines, cyclomatic max 2, longest function 5. | As useCanvasEditor. |
| `src/store/useSolidWalls.ts` | Device preference: solid or see-through walls in 3D. | `setSolidWalls`, `useSolidWalls` | src/viewer 2 | localStorage `fb:solid-walls`. | no direct import | 29 lines, cyclomatic max 2, longest function 7. | As useCanvasEditor. |
| `src/store/useTheme.ts` | Device preference: light or dark; writes `data-theme` and the theme-color meta. | `applyTheme`, `setTheme`, `useTheme` | src/main.tsx 1, src/ui 1, src/viewer 1 | localStorage `fb:theme`; DOM write (src/store/useTheme.ts:27). | no direct import | 55 lines, cyclomatic max 3, longest function 9. Adds a `matchMedia` listener per subscriber (src/store/useTheme.ts:46). | Low. |
| `src/store/useView.ts` | `useView()`: the view data every result panel, the 3D view and the print use (rows, hardware, diagnostics, fixings), for the piece or the project; `ViewOverride` context. | `ViewData`, `ViewOverride`, `viewOf`, `useView` | src/ui 11, src/viewer 2 | One shared memo slot (src/store/useView.ts:123). | 4: owned-view.test.tsx, project-edit-time.test.ts, warning-print-names.test.tsx … | 212 lines, cyclomatic max 10, longest function 61. `makeView` rebuilds each piece’s model for fixings (src/store/useView.ts:150). | Medium (finding ST-03). |
| `src/store/versions.ts` | Save, keep-at-first-change and restore project versions. | `saveVersionNow`, `keepSessionVersion`, `restoreVersion` | src/ui 2 | IndexedDB `projectVersions`; one project commit on restore. | 2: history.test.ts, project-actions.test.tsx | 40 lines, cyclomatic max 5, longest function 9. | None. |
| `src/store/viewStore.ts` | Zustand: counts the 3D view reports and the fit request. | `useViewStore` | src/ui 1, src/viewer 1 | None. | 1: view-store.test.ts | 25 lines, cyclomatic max 1, longest function 8. | None. |
| `src/store/wallPictures.ts` | Straighten wall photos on a canvas and cache the object URLs; hook for the views. | `pictureKey`, `useWallPictureUrls` | src/ui 3, src/viewer 1 | Canvas pixel work (src/store/wallPictures.ts:22); object URLs. | no direct import | 122 lines, cyclomatic max 10, longest function 55. A 55-line bilinear loop inside `src/store`. | Low: image processing, not state. |

## State owners in src/store

Every owner is also a row of [../data/state-ownership.json](../data/state-ownership.json) with its class
(domain, editor-session, persistent, transient-ui, derived, server, rendering).

### 1. The design store, `useDesign`

Verified by reading unless a line says otherwise.

- **Creation.** `useDesign` is created at module load (src/store/designStore.ts:140) with a placeholder piece from
  the first template and its model (src/store/designStore.ts:456, src/store/designStore.ts:459). The real document
  arrives later from `SaveStatus` (see _Initialisation order_ in [../editor-state-map.md](../editor-state-map.md)).
- **Shape.** One flat object: 36 state fields and the actions (src/store/designState.ts:61). By class:
  - domain: `design` (src/store/designState.ts:62), `project` (src/store/designState.ts:83);
  - derived, stored: `model` (src/store/designState.ts:63), `projectModel` (src/store/designState.ts:84);
  - editor-session: selection (`selectedId`, `selectedItemId`, `selectedItemIds`, `drillItemId`, `editingItemId`),
    both histories, `sessionBase`, gesture state (`placingItemId`, `placingIds`, `drawingRoom`, `roomWall`,
    `scalingPlan`, `templateEdit`), save markers (`dirtyAt`, `projectDirtyAt`, `pristine`);
  - transient-ui: `highlight`, `showFronts`, `exploded`, `tab`, `litPanelIds`, `resultsOpen`, `multiSelect`, `notice`
    (each commented "UI state only" or "display only", for example src/store/designState.ts:69,
    src/store/designState.ts:75, src/store/designState.ts:94);
  - persistent device preference: `linkAll`, read from and written to localStorage
    (src/store/designStore.ts:135, src/store/designStore.ts:463, src/store/designStore.ts:779).
- **Slices.** Three action groups live in their own files and receive the store's private helpers through
  `StoreHelpers` (src/store/designState.ts:535): `variableActions` (src/store/designStore.ts:739), `runActions`
  (src/store/designStore.ts:1112) and `roomActions` (src/store/designStore.ts:1113). They are spread into the same
  store object; they are a file split, not separate stores.
- **Piece commit pipeline** (`commit`, src/store/designStore.ts:150). In order: no-op when the design is the same
  object; size, board, construction and kit locks refuse the edit and set `notice`
  (src/store/designStore.ts:158); piece bindings are applied (src/store/designStore.ts:168); a branded copy loses its
  brand; staggered rows are refreshed, which builds a model (src/store/designStore.ts:176); `updatedAt` is stamped
  (src/store/designStore.ts:178); the model is built again and the history pushed (src/store/designStore.ts:184,
  src/store/designStore.ts:185); then one of three writes: through `commitProject` when the piece is edited from the
  project editor (src/store/designStore.ts:194), one `set` that also rewrites the project's embedded copy when the
  piece editor is open on a project piece (src/store/designStore.ts:204), or `set(partial)` for a single piece.
- **Project commit pipeline** (`commitProject`, src/store/designStore.ts:310). In order: linked copies
  (src/store/designStore.ts:321), template references, size and piece locks with a refusal that restores `base`
  (src/store/designStore.ts:327), value sets and bindings (src/store/designStore.ts:345), stagger
  (src/store/designStore.ts:349), the nine nested prune and refresh calls and the schema and time stamp
  (src/store/designStore.ts:351), `buildProjectModel` (src/store/designStore.ts:370), history
  (src/store/designStore.ts:375), then one `set` with the selection and the loaded piece settled
  (src/store/designStore.ts:389). This function is the domain's application service: every project edit in the app
  passes through it. The full list of its passes is below
  ([the passes of `commitProject`](#commitproject-passes)).
- **Derived model: stored, not recomputed on read.** `model` and `projectModel` are written next to their source in
  the same `set` call. `buildModel(` appears 14 times in `designStore.ts` and `buildProjectModel(` 4 times (measured,
  grep). Neither model is persisted: the saved rows hold `design` and `project` only (src/persist/db.ts:286,
  src/persist/db.ts:341). No action was found that changes `design` without `model`, or `project` without
  `projectModel` (read of all `set(` sites that name them).
- **Undo and redo.** Two independent histories of whole-document snapshots, each capped at 100
  (src/store/designStore.ts:116):
  - piece: `past`/`future` of `Design`, pushed in `commit` (src/store/designStore.ts:185), walked by `undo` and `redo`
    (src/store/designStore.ts:1346, src/store/designStore.ts:1361), which rebuild the model and then call `syncItem`
    to copy the piece back into the project (src/store/designStore.ts:265);
  - project: `projectPast`/`projectFuture` of `Project` with parallel name arrays, pushed in `commitProject`
    (src/store/designStore.ts:375), walked by `undoProject`, `redoProject` and `jumpProject`
    (src/store/designStore.ts:1038, src/store/designStore.ts:1049, src/store/designStore.ts:1062); both refuse while
    the piece editor is open (`editingItemId`).
  - A piece-editor session on a project piece becomes one project step on leaving: `editItem` remembers the project
    in the closure variable `projectBeforeEdit` (src/store/designStore.ts:1004) and `backToProject` commits against
    it (src/store/designStore.ts:1033). Edits made from the project editor on a drilled piece skip the piece history
    and go straight to the project history (src/store/designStore.ts:181).
  - `transact` folds several project steps into one by restoring the history arrays captured at its start
    (src/store/designStore.ts:1071, src/store/designStore.ts:1083).
  - Neither history survives a reload (no persistence found); kept project versions are a separate, persisted
    mechanism (src/store/versions.ts:23).
- **Subscribers.** 495 hook calls in 60 files outside the store (measured; 73 files name `useDesign`, see the summary). The largest: `src/ui/Project.tsx` 75,
  `src/ui/Inspector.tsx` 42, `src/ui/RoomDrawings.tsx` 38, `src/viewer/ViewerScene.tsx` 35 (measured, grep count per
  file). One non-React subscriber: src/store/keepProportions.ts:13.

<a id="commitproject-passes"></a>

#### The passes of `commitProject` (the one list; verified by reading, corrected after review pass 2)

`commitProject` makes **19 function calls on the project before `buildProjectModel`**: 16 return a project (15 take
and return the whole project, and `syncRef` is mapped over every piece) and 3 are checks that return a reason or
nothing. The last nine (11 to 19) are one nested expression. Every other document of this package that gives a count
for this function links here. Earlier texts said "seven", "about fourteen" and "about nineteen"; this list replaces
them.

1. `propagateLinks`: linked copies follow the changed one, or unlink (src/store/designStore.ts:321; declared at
   src/core/linked.ts:71).
2. `syncRef`, once per piece: template references keep their overrides (src/store/designStore.ts:323;
   src/core/ownEdits.ts:296).
3. `sizeLockBlocked`: check, refuses the whole change (src/store/designStore.ts:327; src/core/sizeLock.ts:129).
4. `pieceLocksBlocked`: check, runs only when the check before it found nothing (src/store/designStore.ts:327;
   src/core/pieceLocks.ts:96).
5. `syncSets`: value sets keep their duplicates (src/store/designStore.ts:345; src/core/sets.ts:196).
6. `applyPieceBindings`: each piece's own bindings (src/store/designStore.ts:345; src/core/variables.ts:507).
7. `applyBindings`: project bindings (src/store/designStore.ts:346; src/core/variables.ts:74).
8. `remakeAskedParts`: the parts of run requests a binding changed are made again (src/store/designStore.ts:346;
   src/core/projectWorktops.ts:753).
9. `heldByBinding`: check, gives the notice for a field a binding held (src/store/designStore.ts:347;
   src/core/variables.ts:475).
10. `restagger`: staggered rows follow the new sizes; builds a piece model for each staggered piece
    (src/store/designStore.ts:349; declared at src/store/designStore.ts:122).
11. `pruneGroups` (src/store/designStore.ts:356; src/core/projectDoc.ts:473).
12. `pruneCommon` (src/store/designStore.ts:356; src/core/common.ts:262).
13. `pruneConnections` (src/store/designStore.ts:356; src/core/connections.ts:310).
14. `pruneShared` (src/store/designStore.ts:356; src/core/shared.ts:216).
15. `pruneRunExtras` (src/store/designStore.ts:356; src/core/projectRuns.ts:446).
16. `resolvePlacements`: pieces on or above others follow them (src/store/designStore.ts:355;
    src/core/projectMove.ts:40).
17. `refreshRunParts` (src/store/designStore.ts:354; src/core/projectProfiles.ts:211).
18. `pruneWorktopJoints` (src/store/designStore.ts:353; src/core/projectWorktops.ts:255).
19. `pruneWorktopEdges` (src/store/designStore.ts:352; src/core/projectProfiles.ts:343).

Then the schema and time stamp (src/store/designStore.ts:361, src/store/designStore.ts:362) and the engine,
`buildProjectModel` (src/store/designStore.ts:370), which is not counted as a pass. When a lock check (3 or 4)
refuses, the function returns at src/store/designStore.ts:338 and passes 5 to 19 do not run. Each pass receives the
whole project; how much of it each one walks, and what each costs, was not measured by this audit (the bodies of the
19 functions were not read for this list, only their signatures). Two conditions on "all nineteen run" are in the
code: `pieceLocksBlocked` (4) is the right side of `??` and is skipped when `sizeLockBlocked` (3) refuses
(src/store/designStore.ts:327). A pass that finds nothing to do returns the project it was given: `restagger` says so
(src/store/designStore.ts:120), and so do the comments above `syncSets` (src/core/sets.ts:196), `applyBindings`
(src/core/variables.ts:74) and `pruneGroups` (src/core/projectDoc.ts:473). The total cost of one commit has a
recorded figure in the repository, not re-run here: see ST-03.

### 2. The other Zustand stores

| Store | Class | Holds | Persisted | Evidence |
| --- | --- | --- | --- | --- |
| `useUi` | transient-ui (with editor-session parts) | mode, print state, open dialogs, wizard draft, sheet request, tree/group open, hover, pin, entered space, focus look | `mode` only, localStorage `fb:mode` | src/store/uiStore.ts:111, src/store/uiStore.ts:114 |
| `useAccount` | server (client mirror) | user, known accounts, dialog, busy/error, sync status, hidden items, share dialog | `user`, `known` in localStorage | src/store/accountStore.ts:74, src/store/accountStore.ts:76 |
| `useAssistant` | transient-ui | switch, consent, chat lines, preview | switch and consent in localStorage | src/store/assistantStore.ts:63, src/store/assistantStore.ts:19 |
| `useTemplates` | persistent (cache) | local templates, draft, error | IndexedDB `templates` | src/store/templatesStore.ts:27 |
| `usePrices` | persistent (cache) | price list | IndexedDB `prices` | src/store/priceStore.ts:20 |
| `useFastenerList` | persistent (cache) | fastener choices | IndexedDB `prices`, prefixed ids | src/store/fastenerStore.ts:21 |
| `useProblem` | editor-session | picked problem and repair choice | no | src/store/problemStore.ts:21 |
| `usePieceList` | transient-ui | list open, catalog drag | no | src/store/pieceListStore.ts:24 |
| `useViewStore` | rendering | seam and lit counts, fit request | no | src/store/viewStore.ts:18 |
| `useAsk` | transient-ui | the confirmation on screen | no | src/store/confirmStore.ts:19 |

No store uses Zustand middleware (`persist`, `subscribeWithSelector`, `devtools`): not found in the repo (grep over
`src`). Persistence is done by hand in each owner.

### 3. Module-variable value holders

Small external stores read with `useSyncExternalStore`: a module variable, a listener list and, for device
preferences, a localStorage key.

| File | Variable | Persisted to | Listener helper |
| --- | --- | --- | --- |
| `useSnap.ts` | `on` (src/store/useSnap.ts:21) | `fb:plan-snap` | `createListeners` |
| `useLook.ts` | `chosen` (src/store/useLook.ts:25) | `fb:look` | `createListeners` |
| `useSolidWalls.ts` | `solid` (src/store/useSolidWalls.ts:15) | `fb:solid-walls` | `createListeners` |
| `useCanvasEditor.ts` | `on` (src/store/useCanvasEditor.ts:21) | `fb:canvasEditor` | `createListeners` |
| `useCatalogFinder.ts` | `on` (src/store/useCatalogFinder.ts:21) | `fb:catalogFinder` | `createListeners` |
| `useNewWizard.ts` | `on` (src/store/useNewWizard.ts:16) | `fb:newWizard` | `createListeners` |
| `useMoveAlone.ts` | `on` (src/store/useMoveAlone.ts:10) | session only | `createListeners` |
| `keepProportions.ts` | `off` (src/store/keepProportions.ts:10) | session only | `createListeners` |
| `clearances.ts` | `clearancesOn` (src/store/clearances.ts:5) | session only | own `Set` |
| `useTheme.ts` | `chosen` (src/store/useTheme.ts:15) | `fb:theme` | own `Set` |
| `themeVars.ts` | `state` (src/store/themeVars.ts:144) | `fb:theme-vars` | own `Set` |
| `themeColours.ts` | `state` (src/store/themeColours.ts:118) | `fb:theme-colours` | own `Set` |

Each is read once at module load, so its initial value is fixed when the module is first imported; a change in
another browser tab is not picked up (no `storage` event listener found in `src`: grep `'storage'`, **verified by
grep**).

### 4. Derived state as hooks

- `useView()` (src/store/useView.ts:199) derives the cut list, hardware, diagnostics and fixings from five
  `useDesign` fields and the fastener choices, memoised in one module slot keyed by object identity
  (src/store/useView.ts:123, src/store/useView.ts:129). It is recomputed on read, once per state, and shared by its
  19 call sites (measured).
- `useFocusedProblem()` (src/store/focusedProblem.ts:30) derives the picked problem's repairs, cached per project
  model in a `WeakMap`.
- `useEntered()` (src/store/useEntered.ts:10) validates `useUi.enteredId` against the open design.
- `useImageUrls` and `useWallPictureUrls` (src/store/useImageUrls.ts:24, src/store/wallPictures.ts:79) derive object
  URLs from stored pictures; class rendering.

## Findings

Ids are local to this batch (`ST-nn`); the findings register (stage 3) assigns `AUD-NNN`.

### ST-01 The open piece exists twice while a project piece is edited (duplicated state)

Verified by reading. While `editingItemId` or `drillItemId` is set, `design` is a second copy of
`project.items[i].design`. Three code paths keep the two in step: the dual write in `commit`
(src/store/designStore.ts:204), `syncItem` after piece undo and redo (src/store/designStore.ts:265) and `drillView`
after any project change (src/store/designStore.ts:292). `loadDrill` and `editItem` load the copy
(src/store/designStore.ts:279, src/store/designStore.ts:1000). The same holds for `model`, which is rebuilt for the
copy although `projectModel` already contains that piece. No divergence was found by reading; the risk is in future
actions that write one side only. Tests named for this area exist (`tests/back-to-project-commit.test.ts`).

### ST-02 Derived models are stored and rebuilt by hand at 16 call sites in `designStore.ts`

Measured (`git grep -n "buildModel(\|buildProjectModel(" -- src/store` at the baseline): 12 `buildModel(` and 4
`buildProjectModel(` calls in `designStore.ts`, 16 in all; with src/store/useView.ts:150 the count for `src/store` is
13 and 4, the 17 that AUD-004 reports. (Corrected in review pass 4: this section said "14 and 4, 18 call sites"; the
14 could not be reproduced.) Verified by reading: every
site sets the model in the same `set` as its source, so no stale value was found. The store has no single place that
guarantees it; the guarantee is the convention "every edit goes through `commit` or `commitProject`"
(src/store/designStore.ts:148). Four UI call sites write the store with `useDesign.setState` outside any action
(src/ui/Output.tsx:132, src/ui/ProjectSettings.tsx:39, src/ui/DefinitionLists.tsx:65,
src/ui/shell/SaveStatus.tsx:60); they touch `notice` and `pristine` only. "Do nothing" is a reasonable verdict for
the storage choice: one build per edit is what ADR-004's "every view is a projection of `buildModel()`" needs, and
recomputing on read would repeat the build per subscriber.

### ST-03 The model is built more often than once per edit (counts calculated by reading; cost not measured by this audit)

Verified by reading. How often a model is built is a fact of the code; three of the repeated builds are conditional,
and the conditions matter for any priority given to this item.
- A staggered piece is built twice in one `commit`: once to refresh its rows (src/store/designStore.ts:176) and once
  for the store (src/store/designStore.ts:184). A piece with no staggered rows skips the first
  (src/store/designStore.ts:175).
- `restagger` builds a model for every staggered piece on every project commit (src/store/designStore.ts:126,
  called at src/store/designStore.ts:349), in addition to `buildProjectModel`. Pieces with no staggered rows are
  skipped (src/store/designStore.ts:125).
- **Condition 1, the size-lock check.** `outerSize` builds a model (src/core/sizeLock.ts:81), but `resizeBlocked`
  reaches it only when the changed piece has locked axes (src/core/sizeLock.ts:105) or carries a locked piece
  (src/core/sizeLock.ts:116), and `sizeLockBlocked` asks only for pieces whose design changed
  (src/core/sizeLock.ts:134). With no lock in the project the check builds nothing.
- **Condition 2, `drillView`.** It returns before building when the project's copy of the drilled piece is the object
  the store already holds (src/store/designStore.ts:297); the build on src/store/designStore.ts:300 runs only when
  the project commit changed the piece again (a binding, a stagger refresh, an undo).
- **Condition 3, the two project-wide builders are not alike.** `buildProjectModel` builds a piece only when its item
  object is new: `placeItem` is cached per item object and options (ADR-221; src/core/projectPlace.ts:179,
  src/core/projectPlace.ts:197). `makeView` has no such cache: once the user has typed a fastener edge distance
  (src/store/useView.ts:148) it calls `buildModel(item.design)` for **every** piece on every new view
  (src/store/useView.ts:150). So on a project edit the engine rebuilds the changed pieces and `makeView` rebuilds all
  of them: the per-edit build count that grows with the number of pieces is `makeView`'s, not the engine's. With no
  fastener edge typed the loop does not run.
- The cache has two code-evident gaps. A moved piece is a new item object, so it is built again although its design
  did not change. A piece that a run handle covers gets a new item object inside every `buildProjectModel` call
  (src/core/projectRuns.ts:437), so it is built on every commit.
- Whatever the cache does, `buildProjectModel` walks every piece on every call to merge materials and copy panels
  (src/core/projectModel.ts:102, src/core/projectModel.ts:130).

**Builds per store action (calculated by reading, not counted by a run).** N is the number of pieces in the project,
S the number of them with staggered rows, C the number whose item object the change replaced (the edited or moved
piece, plus pieces that follow it), H the number a run handle covers. "Lock" is 0 with no size lock involved, 2 when
the changed piece has locked axes (the old and the new design are built) and 2 more when a locked piece sits on it.
MU-24's first test counts the same quantities with a module mock, and a difference from this table is a result.

| Action or function | `buildModel` calls | `buildProjectModel` calls | Lines |
| --- | --- | --- | --- |
| `commit`, a piece with no project open | 1, plus 1 if it has staggered rows | 0 | src/store/designStore.ts:176, src/store/designStore.ts:184 |
| `commit`, a piece in the piece editor opened from a project | 1, plus 1 if staggered, plus Lock | 0 (the project's copy is written, the project model is not rebuilt in this action) | src/store/designStore.ts:159, src/store/designStore.ts:204 |
| `commit`, a piece edited from the project editor (drilled) | 1, plus 1 if staggered, plus Lock; then everything in the next row | 1 | src/store/designStore.ts:194 |
| `commitProject` (every project edit) | S in `restagger`; Lock per piece whose design changed; C + H inside the engine (plus 1 for a changed piece that shares its right side, and 1 more if it also has back cuts: src/core/projectPlace.ts:248, src/core/projectPlace.ts:223); 0 or 1 in `drillView` | 1; when a lock refuses, 0, or 1 to put the project back (src/store/designStore.ts:335) | src/store/designStore.ts:327, src/store/designStore.ts:349, src/store/designStore.ts:370 |
| One step of the wall drag (`editRoomWall` with `amend`) | as `commitProject` with C = 0, plus every piece with back cuts, whose cache key holds the room (src/core/projectPlace.ts:190) | 1 per changed 10 mm step | src/viewer/wallDrag.ts:101, src/store/designRoomActions.ts:103 |
| `restoreProject` (project undo, redo; `jumpProject` once per step) | 0 for pieces placed before and still cached, H for pieces under a run handle; 0 or 1 in `drillView`; `restagger` does not run | 1 | src/store/designStore.ts:422 |
| `openProject` | N (nothing is cached yet) | 1 | src/store/designStore.ts:555 |
| `load`, `editItem`, `loadDrill`, `editTemplateVariant`, `finishTemplateEdit`, piece `undo`, piece `redo` | 1 each | 0 | src/store/designStore.ts:498, src/store/designStore.ts:1009, src/store/designStore.ts:284, src/store/designStore.ts:1255, src/store/designStore.ts:1277, src/store/designStore.ts:1352, src/store/designStore.ts:1367 |
| `makeView`, the first `useView()` render after a state change (not an action) | project: N when a fastener edge is typed, else 0; piece: 0 | 0 | src/store/useView.ts:148, src/store/useView.ts:150 |

Not in the table: builds made by callers outside the store (the suggestion engines, the catalog page, the material
dialog at src/ui/MaterialDialog.tsx:65), and what each pass of `commitProject` does inside (not read).

**Cost.** Not measured by this audit. A prior measurement of this path is recorded in the repository and was **not re-run by this audit**.
docs/backlog.md:489 (row N435, dated 2026-11-27) states, for a project of 60 pieces with one piece moved through the
store (median of 21 edits): "commit 12.6-18.5 ms plus 1.2-1.6 ms per mounted `useView()` (one-mount total median of 5
runs 18.65 ms), over 10 ms" (10 ms is the threshold of the user's pick quoted in the same row), and, after the shared
view was built, "the commit itself stays over 10 ms". The gap note adds that the machine was shared and the commit
alone varied between 13 and 24 ms (docs/adr/GAPS-archive.md:3812). The harness is still in the repository:
tests/project-edit-time.test.ts:26 (`project60`), which prints its medians when `G487_LOG` is set
(tests/project-edit-time.test.ts:77) and asserts only a 150 ms bound (tests/project-edit-time.test.ts:83).
What the repository shows has changed since the commit that added it (a956bccd, 2026-11-27; `git log a956bccd..`
to the baseline): src/store/useView.ts and the test file not at all; src/store/designStore.ts by one added line;
the placement code moved from `src/core/project.ts` to src/core/projectPlace.ts (commit 3378a946, ADR-306), and the
per-item placement cache of ADR-221 was already in the code at a956bccd; 24 commits touch `src/core` and were not
compared pass by pass. The harness sets no fastener edge (tests/project-edit-time.test.ts:42), so the per-piece
rebuild in `makeView` is not in the figure. The numbers are therefore a dated, machine-dependent record, not a
current measurement; re-running the harness is the first step of MU-24
([migration-roadmap.md](../migration-roadmap.md)).

**Downstream of every rebuild (verified by reading).** Each `buildModel` call returns new panel objects
(src/core/build.ts:42) and each `buildProjectModel` call copies every panel (src/core/projectModel.ts:130), so no
`Panel` object survives a commit in either mode. The viewer caches extruded geometry by `Panel` object
(src/viewer/sceneGeometry.tsx:31, src/viewer/sceneGeometry.tsx:77); see [viewer.md](viewer.md), section 8.

### ST-04 History details that depend on hand-kept invariants

Verified by reading.
- `projectPastNames` must have the length of `projectPast` (src/store/designState.ts:105); the arrays are sliced
  separately in three places (src/store/designStore.ts:375, src/store/designStore.ts:1044,
  src/store/designStore.ts:1083).
- `projectBeforeEdit` and `txDepth` are closure variables, not state (src/store/designStore.ts:277,
  src/store/designStore.ts:308): `useDesign.setState(start, true)` cannot restore them.
- The cap is the constant `HISTORY` in the store and the literal `100` in the assistant
  (src/store/designStore.ts:116, src/store/assistantRun.ts:98, src/store/assistantRun.ts:103).
- Piece `undo` and `redo` make two `set` calls for a project piece (src/store/designStore.ts:1350 then
  src/store/designStore.ts:1359 into src/store/designStore.ts:268), where `commit` documents "One `set` per edit"
  (src/store/designStore.ts:203). Theoretical effect: two store notifications for one undo.
- Snapshots are whole documents; up to 100 projects are retained by reference. Memory use: not measured.

### ST-05 The assistant preview runs on the live store

Verified by reading. `previewPlan` runs every call through the real actions and then restores the saved state object
with `setState(start, true)` (src/store/assistantRun.ts:61, src/store/assistantRun.ts:80). Consequences, theoretical:
every subscriber is notified for each intermediate state; the non-React subscriber in
src/store/keepProportions.ts:13 runs each time; closure state is not restored (ST-04), which is safe today only
because the actions that touch it are in `EXCLUDED` (src/store/assistantActions.ts:473) and a test checks that every
store function is in exactly one of the two lists (tests/assistant.test.ts:31). The history step name passed to
`transact` is the untranslated literal `'Assistant'` (src/store/assistantRun.ts:94), which becomes a
`projectPastNames` entry shown as the undo name (src/ui/shell/AppBar.tsx:196).

### ST-06 Autosave is owned by a React component

Verified by reading. The only writer of the open document to storage is an effect in `SaveStatus`
(src/ui/shell/SaveStatus.tsx:66, src/ui/shell/SaveStatus.tsx:86) with a 400 ms timer. The store knows nothing about
saving beyond `dirtyAt` and `projectDirtyAt`. Theoretical: an edit made less than 400 ms before the page is closed is
not written; no `pagehide`, `visibilitychange` or `beforeunload` handler exists for it (grep: the only `pagehide` is
src/ui/Gaps.tsx:110). Not reproduced at runtime.

### ST-07 A template edit clears the "last project" pointer

Verified by reading two code paths; not reproduced at runtime. `editTemplateVariant` sets `project: null` and keeps
the project and its history in memory under `templateEdit.returnProject` (src/store/designStore.ts:1235,
src/store/designStore.ts:1262). The project autosave effect then runs `rememberLastProject(project?.id ?? null)`
(src/ui/shell/SaveStatus.tsx:88), and the piece effect returns before `rememberLast` while `templateEdit` is set
(src/ui/shell/SaveStatus.tsx:69). Theoretical consequence: a reload during a template edit reopens the last single
piece, not the project (the project row itself stays saved), and the unsaved template draft is lost.

### ST-08 Over-broad subscriptions to the project

Measured: 57 components select the whole `project` and 9 the whole `projectModel`. Verified by reading: every
project commit creates a new `project` object (src/store/designStore.ts:351), including each step of a drag move, so
each of those components re-renders on every project edit. No `useShallow` or equality function is used anywhere in
`src` (grep). Narrow selectors exist and show the alternative (src/ui/shell/AppBar.tsx:70,
src/ui/shell/EditorWork.tsx:209). Render frequency and cost: not measured (needs a browser; the stop condition of
the goal applies). "Every project edit" is about `project` and `projectModel` selectors: a component that selects
only `design` or `model` does not re-render on a project edit unless a piece is loaded for edits from the project
editor, because `drillView` adds nothing to the commit then (src/store/designStore.ts:294).

### ST-09 Mixed classes in two stores; selection context split between them

Verified by reading. `useDesign` holds domain, derived, session, view and one device preference in one object
(section 1). `useUi` holds view state together with `pinnedId`, `enteredId` and `hoverId`, which are ids of spaces of
the open design (src/store/uiStore.ts:93, src/store/uiStore.ts:96, src/store/uiStore.ts:101). Because they live in
another store, they carry a `…DesignId` twin and are invalidated after the fact by effects
(src/store/useEntered.ts:20, src/ui/Inspector.tsx:137), and two selectors read `useUi.getState()` inside a
`useDesign` selector (src/store/useEntered.ts:13, src/ui/Inspector.tsx:138). There are two `notice` channels with
different shapes (src/store/designState.ts:122, src/store/uiStore.ts:61). This is an ownership observation, not a
call for more stores (requirement 8): the stage 3 model should say which existing store owns which class.

### ST-10 Repeated small patterns

Measured and verified by reading.
- Seven device-flag modules repeat the same 25 to 39 lines (read, variable, setter, hook); four files keep their own
  listener `Set` although `createListeners` exists (src/store/deviceValue.ts:5; src/store/clearances.ts:6,
  src/store/useTheme.ts:10, src/store/themeVars.ts:140, src/store/themeColours.ts:114).
- localStorage keys use four spellings: `fb:kebab-case` (src/store/useSnap.ts:10), `fb:camelCase`
  (src/store/useCanvasEditor.ts:10), `fb.dotted` (src/ui/Optimizer.tsx:21) and `furniture-builder:`
  (src/persist/db.ts:839). Renaming a key loses the stored value, so "do nothing" is the safe verdict for existing
  keys; a list of keys in one place would be documentation only.
- `usePrices.setPrice` does not undo its optimistic update when the write fails (src/store/priceStore.ts:35), while
  `useFastenerList` re-reads the table (src/store/fastenerStore.ts:52).

### ST-11 Files in src/store that own no state

Verified by reading: `libraryStore.ts` (a facade over `src/persist/db`), `useMediaQuery.ts`, `themeVars.ts` and
`themeColours.ts` (theme definitions and DOM writes), `wallPictures.ts` (image processing), `assistantActions.ts`
(a data table), `saveToCatalog.ts` and `versions.ts` (workflows). `src/store` is in practice "everything between
`src/core` and the UI". `docs/architecture.md` describes it as "Zustand: design ─► buildModel() ─► model ; selection ;
undo/redo" (docs/architecture.md:9), which covers one of the 41 files' roles.

## What is sound (do nothing)

- One-way dependency: `src/store` imports `src/core` and `src/persist`, never `src/ui` or `src/viewer` (measured: no
  such edge in `data/dependency-graph.json`; no cycle).
- Every edit is one path (`commit` or `commitProject`) with locks, bindings and history in a fixed order.
- Models are never persisted (ADR-011) and saved rows are validated on read (src/persist/db.ts:325).
- `viewOf` shares one derived view between all panels (src/store/useView.ts:129).

## Not found, not measured

- Zustand middleware, `useShallow`, a `storage` event listener: not found in the repo.
- Render counts, commit duration, memory held by the histories: not measured by this audit (nothing was run). For the
  commit duration the repository holds an earlier record, N435 (docs/backlog.md:489), quoted in ST-03 and not re-run.
- Test coverage percentage: not measured (no coverage provider in the repo).
