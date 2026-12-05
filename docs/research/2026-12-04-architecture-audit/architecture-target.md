# Target architecture (batch S3-B)

Baseline: commit `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Every `path:line` below is valid for that commit.

This document proposes. It changes no code. It builds on the reconstruction in
[architecture-current.md](architecture-current.md), the 29 candidates of
[editor-splitability.md](editor-splitability.md) (`RC-01` to `RC-29`, data in
[data/refactoring-candidates.json](data/refactoring-candidates.json)) and the state owners of
[editor-state-map.md](editor-state-map.md) and [data/state-ownership.json](data/state-ownership.json). Each proposed
change has a decision record with its alternatives in [architectural-decisions.md](architectural-decisions.md)
(`AD-01` to `AD-19`). The target diagrams are in [diagrams/target](diagrams/target) and listed in
[diagrams/index.json](diagrams/index.json).

How to read the labels:

- **today**: what the code shows at the baseline, with its citation. "Measured" means a number from the stage 1 data
  or a count made in this batch (the command or data file is named). "Verified by reading" means the cited lines were
  read in this batch.
- **target**: what this document proposes. Every module, file, function or interface that does not exist at the
  baseline is marked **(proposed)**. A proposed name is a working name, not a decision.
- **stays**: what the target deliberately leaves as it is, with the reason.
- **theoretical**: every statement about what a change would do at run time. Nothing was run in a browser in this
  audit; no render count, timing or data-loss window is measured.

## 0. The target in one page

The target is the present architecture with its rules made true and enforced, and a short list of ownership moves.
It is not a new architecture. The measured facts behind that choice:

- The layer graph is already one-directional. Counted in this batch from the edges of
  [data/dependency-graph.json](data/dependency-graph.json) (production files only, by top-level directory): there is
  no static edge from `src/store` to `src/ui` or `src/viewer`, none from `src/persist` to `src/store`, `src/ui`,
  `src/viewer` or `src/online`, none from `src/online` to `src/store`, `src/ui` or `src/viewer`, and `src/shared`
  has no import at all. `src/core` imports only the two workspace packages.
- The churn-ranked UI and viewer hotspots are leaves: 6 to 13 transitive production dependents each
  ([editor-splitability.md](editor-splitability.md), "Transitive impact of the top hotspots", measured). Their size
  is paid by whoever edits them, not by the rest of the code.
- 10 of the 29 candidates end in "do nothing", 2 were not evaluated because their bodies were not read (RC-25,
  RC-29), 8 only redistribute lines, and 9 reduce something ([editor-splitability.md](editor-splitability.md),
  "Result").

So the target has four parts:

1. **Pin what already holds** (AD-01, AD-19): the layer directions that no rule enforces today go into the existing
   scan and lint, and the written architecture is corrected to match the code.
2. **Remove dependencies that carry no behaviour** (AD-02, AD-03, AD-12): the `Dialog` re-export, the type-only join
   of the 16-file core component, then the cheap back edges of one core cycle, one export-gate predicate; and,
   as a fan-in change that touches no cycle, the `newId` leaf.
3. **Move four responsibilities to the owner that should have them** (AD-06, AD-07, AD-08, AD-10, AD-13): saving
   and start-up reopen out of a component, "save, then open" into one workflow function per document kind, the pinned and
   entered space ids next to the selection, every store write behind an action, edit refusals as a value.
4. **Split large files only along seams that exist, tests first** (AD-11, AD-16, AD-17, AD-18), and leave the
   viewer, the drawings, the commit pipelines, the derived view, the storage file and the type barrel alone
   (AD-09, AD-14, AD-15, and the do-nothing verdicts of section 12). The package programme of ADR-279 is neither
   stopped nor accelerated (AD-04); two purity exceptions in core are named and removed opportunistically (AD-05).

What the target does **not** contain: no new store, context, reducer, event bus, command layer, service layer,
port interface, dependency-injection container, feature-folder tree or new workspace package. Each of these was
weighed as the "stronger boundary" alternative of a decision and rejected for cost against measured benefit
([architectural-decisions.md](architectural-decisions.md)).

Diagrams: [system-architecture](diagrams/target/system-architecture.mmd),
[proposed-module-extraction](diagrams/target/proposed-module-extraction.mmd),
[editor-state-ownership](diagrams/target/editor-state-ownership.mmd),
[persistence-boundaries](diagrams/target/persistence-boundaries.mmd),
[migration-dependencies](diagrams/target/migration-dependencies.mmd).

## 1. Feature boundaries

**Today.** The repository has layer boundaries and no feature boundaries: features are groups of file names inside
flat directories ([architecture-current.md](architecture-current.md) section 3). The only units with an enforced
public surface are the two workspace packages (`tests/core-boundary.test.ts:158`, `tests/core-boundary.test.ts:171`).
Stage 1 counts eight mutual feature pairs. The cross-feature edges found by reading are few and concrete
([editor-splitability.md](editor-splitability.md), "Cross-feature dependencies"): `src/ui/Inspector.tsx:39` imports
`openLens`, `src/ui/Project.tsx:69` imports `InsideEditor`, `src/ui/shell/useEditorShortcuts.ts:5` imports
`askRemove`, `src/ui/Project.tsx:2247` re-exports the whole drawings module, and about 19 files reach the dialog
shell through the re-export at `src/ui/Dialogs.tsx:44`.

**Target.**

- Features stay file-name groups inside the layers. No `features/` tree and no per-feature index file (AD-02).
- The accidental edges go: importers of the dialog shell import `src/ui/Dialog.tsx` directly (RC-06), and the
  barrel re-export at `src/ui/Project.tsx:2247` is replaced by direct imports when that file is split (RC-02).
- The editor's own feature seams are the files that RC-01 and RC-02 produce: one file per product editor beside
  `src/ui/Editors.tsx`, and four files for the project panel (section 4).
- The six pages stay the feature boundary that already exists at run time: four are lazy chunks
  (`src/ui/App.tsx:30`) chosen by the hash (`src/ui/shell/usePage.ts:3`).

**Stays.** The mutual pairs editor and project, project and room: they are one screen (the editor shows a project
or a piece of it, `src/ui/shell/EditorWork.tsx:190`). Cutting them apart would add an interface between two halves
that always change together. No measured cost of these pairs was found beyond file size.

**Enforcement.** None new. A feature allow-list would need a feature map that the repository does not have and
that would be this audit's invention (`docs/architecture.md:94` to `docs/architecture.md:98` says its own grouping
comes from file names, not from the import graph).

## 2. Domain boundaries

**Today.** `src/core` is the domain: two saved documents and two derived models
([architecture-current.md](architecture-current.md) section 4). It imports no framework and no app layer
(`tests/core-boundary.test.ts:38`, `tests/core-boundary.test.ts:39`, `eslint.config.js:61`). Inside it, measured in
[modules/core.md](modules/core.md): a kernel cluster of 17 files that imports no other cluster, a model cluster of
15 files that imports only the kernel plus four edges into the design cluster, and no layering above the model. The
13 named model files may not import upward (`tests/core-boundary.test.ts:23`, `tests/core-boundary.test.ts:433`).
Three value cycles exist; the guard allows them as one exact group of 16 files (`tests/core-boundary.test.ts:300`,
`tests/core-boundary.test.ts:405`), joined by two type-only imports of the document file
(`src/core/projectDoc.ts:9`, `src/core/projectDoc.ts:11`).

Two purity exceptions exist (verified by reading): module state in core that the UI writes
(`src/core/wizard/steps.ts:145` set from `src/ui/wizardParts.tsx:705`; `src/core/catalog/types.ts:141` set from
`src/ui/Catalog.tsx:46`), and the id helper that reads the platform random source and the clock
(`src/core/design.ts:28`). A `WeakMap` placement cache exists (`src/core/projectPlace.ts:179`); it is keyed by
immutable items and is not a purity problem.

**Target.**

- The domain boundary stays `src/core`, flat. No directory reshuffle (AD-03).
- The project document becomes a leaf of the type graph: `src/core/projectDoc.ts` imports the two variable types
  from the file that defines them (`src/core/variableCore.ts:22`) and declares `Connection` itself, re-exported from
  `src/core/connections.ts` (RC-23). No field changes, so no ADR and no `schemaVersion` change.
- After that, one value cycle shrinks: `materialKey`, `requestName` and the three project output functions move so
  that the model builder and `src/core/variables.ts` leave cycle (c) (RC-22). RC-22 depends on RC-23: computed with
  `python3 -I tools/architecture-audit/closure.py --scc` (edges changed, no code changed; theoretical), the guard's
  16-file group becomes groups of 5, 5 and 3 after RC-23 and 5, 3 and 3 after both, while RC-22 alone leaves 12 and 3
  with `src/core/variables.ts` still inside ([editor-splitability.md](editor-splitability.md), "Cycle simulation").
  The other two cycles stay (RC-20, RC-21).
- `newId` moves to a leaf file with no imports **(proposed)**, re-exported from `src/core/design.ts` (RC-15 step
  1). This is a fan-in change (18 files import the file for the id helper alone, AUD-035); `src/core/design.ts` is in
  no cycle, so it does not belong to the cycle work above. The validation half of `src/core/design.ts` moves to its own file **(proposed)** behind a golden corpus (RC-15
  step 2, AD-18), which also takes the upward catalog import (`src/core/design.ts:21`) out of the file the
  generators import.
- The two UI-written module variables are recorded as named exceptions now and removed when their files are next
  changed: the offered boards become an argument of the wizard engine functions that read them, and the safety
  confirmation an argument of the catalog availability check (AD-05). Both are signature changes inside core and
  the UI; neither touches a document type.
- Workspace packages: ADR-279 is settled and decides that the domains become packages, one ADR each, in a fixed
  order (`docs/adr-done/ADR-279-split-the-app-into-workspace-packages-starting-with-the-nest.md:52`,
  `docs/architecture.md:76`). The target does not change that decision and does not extract a package. It records
  which extraction is ready by the measured graph: the kernel cluster only. Every later package in the ADR's order
  (catalog, model, cutlist, hardware, room, shopping) sits in the part of core that has no layering today, so it
  waits for AD-03 and for its own ADR (AD-04).

**Stays** (AD-18). The type barrel `src/core/types.ts` (RC-19), the generators' size (RC-17 acts only when the
drawers branch is next changed; RC-29), `src/core/room.ts` (RC-18 is a low-value move), the validators' shape
(RC-16), and the hard rules: integer millimetres (`src/core/kernelTypes.ts:11`), one `buildModel` for every view
(`src/core/build.ts:22`), `buildCabinet` reused by every carcass (`src/core/cabinet.ts:264`).

**Enforcement.** The existing cycle guard: each move edits the exact allowed group
(`tests/core-boundary.test.ts:300`) to the smaller one, so the test proves the reduction and blocks a regression.
The type-file list of `tests/core-boundary.test.ts:411` gains `projectDoc` once it is a leaf. The allowance list at
`tests/core-boundary.test.ts:325` loses `src/core/design.ts` when validation has moved.

## 3. Application orchestration

**Today.** There is no service layer by name. Use cases are store actions on `useDesign`
(`src/store/designStore.ts:140`), which all pass through `commit` (`src/store/designStore.ts:150`) or
`commitProject` (`src/store/designStore.ts:310`). Workflows that span the store and storage live in three kinds of
place ([architecture-current.md](architecture-current.md) section 5): state-less modules in `src/store`
(`src/store/saveToCatalog.ts:1`, `src/store/versions.ts:1`, the facade at `src/store/libraryStore.ts:84`),
components (`src/ui/shell/SaveStatus.tsx:38`, `src/ui/shell/SaveStatus.tsx:66`, `src/ui/shell/SaveStatus.tsx:86`),
and UI helper files (`src/ui/shell/importFile.ts:26`). "Save a new document, open it only if the save worked" is
written at twelve UI sites, nine for a project and three for a piece (RC-09 and AUD-015 give the list; the first
version of this document counted five).

**Target.** One rule, using a place that already exists:

> A sequence that reads or writes storage **and** changes the open document is a function in `src/store`, not in a
> component. Components call it and show its result.

- One workflow module in `src/store` beside `saveToCatalog.ts` and `versions.ts`, with one function per document
  kind: `createAndOpenProject(make)` **(proposed)** for the nine project sites and `saveAndLoadDesign(design)`
  **(proposed)** for the three piece sites (RC-09, AD-06, AUD-015). Naming, in-flight guards, dialog closing and the
  wizard's "add to the open project" branch stay in the callers. The piece function loads with `fromStorage` after
  its own save, so a new piece is written once, not twice (AUD-034).
- Autosave and start-up reopen move to a store-level module, `src/store/autosave.ts` **(proposed)**, started once
  at app start (RC-10, AD-07; section 10).
- `src/store` is described as what it is: the application layer between the domain and the UI (stores, device
  values, workflows, the storage facade), not "the Zustand store" (AD-19;
  [modules/store.md](modules/store.md) ST-11).

**Stays.** `commit` and `commitProject` as the two pipelines; the ordered pass list of `commitProject`
(`src/store/designStore.ts:321` to `src/store/designStore.ts:356`) is the domain rule order and is not split
(RC-12). File import (`src/ui/shell/importFile.ts:26`) and the wizard commit stay where they are, since each has one caller
chain; only their save-then-open step calls the workflow function.

**Enforcement.** The rule "no `useDesign.setState` outside `src/store`" (section 6, AD-10) is the enforceable part.
"No storage orchestration in a component" is a review rule; a scan for it would need to tell a read for display from
a workflow, which a text scan cannot.

## 4. UI composition

**Today.** `App` renders the bar, six pages, the always-mounted editor and the dialogs
(`src/ui/App.tsx:157`, [architecture-current.md](architecture-current.md) section 7). The editor is `EditorWork`
(`src/ui/shell/EditorWork.tsx:190`) with two panels: `ProjectPanel` (`src/ui/Project.tsx:113`) and `Inspector`
(`src/ui/Inspector.tsx:156`). Components read the stores themselves; callbacks as props are at most three
components deep ([editor-splitability.md](editor-splitability.md), "Callback propagation"). Three files hold most of
the editor: `src/ui/Inspector.tsx` 2354 lines, `src/ui/Project.tsx` 2247, `src/viewer/ViewerScene.tsx` 2009
(measured, `wc -l`). The only error boundary is around the 3D view (`src/ui/shell/ViewerSlot.tsx:25`;
[review/pass-2.md](review/pass-2.md), major defect 6).

**Target (the editor decomposition, AD-11).** File moves along seams that exist, each behind its characterization
test, no component changing its props or its store reads:

| File today | Target | Candidate | Kind |
| ---------- | ------ | --------- | ---- |
| `src/ui/Inspector.tsx` | Keeps the router (`src/ui/Inspector.tsx:156`), `useShownId` (`src/ui/Inspector.tsx:134`), the size-lock note and the re-exports. Each product editor in its own file **(proposed)** beside `src/ui/Editors.tsx`, which already holds two (`src/ui/Inspector.tsx:98`). | RC-01 | redistributes |
| `src/ui/Project.tsx` | Four files **(proposed)**: the panel with its piece fields, the piece menu with `askRemove`, the plan host with the add-piece list, the room section. The room-scan orchestration (`src/ui/Project.tsx:1838`) becomes a plain async function **(proposed)** that a test can call without rendering. | RC-02 | redistributes, one reducing step |
| `src/ui/shell/EditorWork.tsx` | Keeps layout, the `#sheet-slot` element (`src/ui/shell/EditorWork.tsx:480`) and the 3D mount rule (`src/ui/shell/EditorWork.tsx:336`). The sheet and card controller becomes a hook `useEditorSheet` **(proposed)**; the peek text and breadcrumb a pure function `editorCrumbs` **(proposed)**. | RC-03 | redistributes; waits for the canvas-editor flag decision |
| `src/ui/CatalogPage.tsx` | The file import as a plain async function **(proposed)**; the two layouts as two components chosen by the flag. | RC-07 | redistributes; waits for the catalog-finder flag decision |
| `src/ui/Dialogs.tsx` | Loses its role as the door to the dialog shell. | RC-06 | reduces |

One addition that is not a split: an error boundary **(proposed)**, of the same shape as the one that exists for
the 3D view (`src/ui/shell/ViewerSlot.tsx:23` to `src/ui/shell/ViewerSlot.tsx:30`). Its place, the same in AD-11 and
AUD-018: inside `App`, around the page area (`src/ui/App.tsx:135`, `src/ui/App.tsx:137`) and around the editor
(`src/ui/App.tsx:157`), below the top bar (`src/ui/App.tsx:126`), so the bar and the component that saves stay
mounted. A catch on `start()` (`src/main.tsx:43`) is in scope as a second small change, because no boundary exists
before the first render. Today a render exception in a 300-line editor function has no boundary
([review/pass-2.md](review/pass-2.md), major defect 6). Its fallback text goes through `t()` with its Russian entry
(translation rule). It is part of AD-11 because the file moves are when a render error is most likely to be
introduced.

**Stays.** `src/ui/CanvasEditor.tsx` (RC-04: 479 lines, cyclomatic maximum 9, measured), `src/ui/Elevation.tsx` and
`src/ui/RoomDrawings.tsx` (RC-05: what remains is layout-bound and has no CI proof of equivalence), `src/ui/App.tsx`
(212 lines), the single stylesheet, and the pattern "components read stores" (a props-only presenter layer was
weighed in AD-11 and rejected).

## 5. Editor coordination

**Today.** Coordination is by store actions first. The exceptions are listed in
[architecture-current.md](architecture-current.md) section 16 and
[editor-splitability.md](editor-splitability.md) ("Event-driven communication", "Temporal coupling", "Implicit
behavioural contracts"). The ones the target acts on:

| Channel today | Evidence | Target | Decision |
| ------------- | -------- | ------ | -------- |
| An edit refusal is a translated sentence that the UI matches with a regular expression | produced by `src/core/sizeLock.ts:101`, stored as `notice` at `src/store/designStore.ts:162`, matched at `src/ui/Inspector.tsx:201` | The refusal carries its reason as a value: a `noticeKind` field **(proposed)** set in the same `set` as the text. The matcher goes. | AD-13 |
| A one-shot module flag read and cleared during render | `src/store/uiStore.ts:188`, `src/ui/shell/EditorWork.tsx:373` | The flag becomes an argument of the action that makes the selection, when RC-03 is done. | AD-11 |
| The pinned and entered space are validated after the fact by effects | `src/store/useEntered.ts:20`, `src/ui/Inspector.tsx:134` | They are cleared in the same `set` that removes the space (section 6). | AD-08 |
| Saving depends on a badge being mounted | `src/ui/shell/AppBar.tsx:377`, `src/ui/shell/SaveStatus.tsx:66` | Saving is started once and owned by a module (section 10). | AD-07 |
| The UI writes the store without an action | `src/ui/Output.tsx:132`, `src/ui/ProjectSettings.tsx:39`, `src/ui/DefinitionLists.tsx:65`, `src/ui/shell/SaveStatus.tsx:60` | Two actions **(proposed)**: one that sets or clears the notice, one that marks the start-up placeholder pristine. | AD-10 |

**Stays, as named contracts.** These channels work, have one producer and one consumer each, and replacing them
would add a mechanism without removing a measured problem. The target asks that they are written down in
`docs/architecture.md` (AD-19) and that each one jsdom can see gets a contract test (AD-16). AUD-011 and AD-11 take
the same position: document and test; the one channel replaced is the module flag in the table above.

- The `fb:lens` window event (`src/ui/CanvasEditor.tsx:407`), the only custom DOM event in `src`.
- The saved-change bus (`src/persist/events.ts:15`, `src/persist/events.ts:30`).
- The hit-function registries for the piece-list drag (`src/store/pieceListStore.ts:36`) and the render bridge
  (`src/viewer/renderBridge.ts:11`, `src/viewer/renderBridge.ts:25`).
- The counter fields used as events (`src/store/uiStore.ts:153`).
- The `#sheet-slot` lookup of the dialog shell (`src/ui/Dialog.tsx:37`).
- The Escape order between the capture-phase listener (`src/ui/shell/EditorWork.tsx:304`) and the bubble-phase
  listener (`src/ui/shell/useEditorShortcuts.ts:104`). These are two of 16 `keydown` registrations in `src`, and 23
  lines test for `'Escape'` (counted with `git grep` in review pass 3); the order among all of them was not
  established. A key router was weighed and is not proposed: no failing case is recorded in the documents read.
  Whether one exists is untested, since nothing was run in this audit.
- The panel id format `<item id>:<panel id>` (`src/core/projectPlace.ts:255`, parsed at
  `src/viewer/ViewerScene.tsx:1591`). A core helper that parses it would be a small reducing step; it is left to
  the findings batch because no candidate covers it.

## 6. State ownership

The model of requirement 8. It names an owner and one writer per fact using the stores that exist. It adds no
store, context or reducer. Diagram: [editor-state-ownership](diagrams/target/editor-state-ownership.mmd).

### 6.1 The model

| Class | Facts | Owner today | Target owner | The one writer | Contract |
| ----- | ----- | ----------- | ------------ | -------------- | -------- |
| Domain | The open `Design` and `Project` | `useDesign` (`src/store/designState.ts:62`, `src/store/designState.ts:83`) | unchanged | `commit` (`src/store/designStore.ts:150`) and `commitProject` (`src/store/designStore.ts:310`), plus the load, undo and assistant-restore paths inside `src/store` | Every edit is one `set` (`src/store/designStore.ts:203`, `src/store/designStore.ts:388`). No code outside `src/store` calls `useDesign.setState` (target; four UI sites today). |
| Domain, working copy | The piece open from a project, a second copy of `project.items[i].design` | `useDesign.design` while `editingItemId` or `drillItemId` is set (`src/store/designState.ts:86`, `src/store/designState.ts:100`) | unchanged | the dual write in `commit` (`src/store/designStore.ts:204`), `syncItem` (`src/store/designStore.ts:265`), `drillView` (`src/store/designStore.ts:292`) | The embedded copy is what is saved; the two are equal after every action. Target: an invariant test states it (AD-09). |
| Derived, stored | `model`, `projectModel` | `useDesign` (`src/store/designState.ts:63`, `src/store/designState.ts:84`) | unchanged | the same `set` that writes its source (`src/store/designStore.ts:184`, `src/store/designStore.ts:370`) | Never persisted (ADR-011). Computed only by `buildModel` (`src/core/build.ts:22`) and `buildProjectModel` (`src/core/projectModel.ts:72`). |
| Derived, on read | Cut list, hardware, fixings, checks | `viewOf` and its one memo slot (`src/store/useView.ts:123`, `src/store/useView.ts:129`) | unchanged (RC-14) | `makeView` only | One view object per store state, shared by every panel and the 3D view (`src/viewer/ViewerScene.tsx:1428`). UI code computes no geometry (ADR-004). |
| Editor session, selection | `selectedId`, `selectedItemId(s)`, `drillItemId`, `editingItemId`, `highlight`, `multiSelect` | `useDesign` | unchanged | selection actions; cleared inside the commit when the target stops existing (`src/store/designStore.ts:190`) | Out of undo snapshots. |
| Editor session, selection context | `pinnedId`, `enteredId` | `useUi` with a twin design id each (`src/store/uiStore.ts:96` to `src/store/uiStore.ts:102`) | `useDesign`, beside `selectedId` (RC-13, AD-08) | `pin`, `unpin`, `enter`, `exitEntered`, and the commit and load paths that clear them | Cleared in the same `set` that removes their space or opens another piece. The twin fields and the two effects go. Out of undo snapshots. |
| Editor session, pointer | `hoverId` | `useUi` (`src/store/uiStore.ts:93`) | unchanged | `setHover` | May be stale for one pointer move; never drives an edit. |
| Editor session, history | `past`, `future`, the project histories and their names, `sessionBase` | `useDesign` (`src/store/designState.ts:77`, `src/store/designState.ts:103`); two closure variables (`src/store/designStore.ts:277`, `src/store/designStore.ts:308`) | unchanged | the commit paths and the undo actions (`src/store/designStore.ts:1038`, `src/store/designStore.ts:1346`) | In memory only, at most 100 steps (`src/store/designStore.ts:116`). Target: the cap is one exported constant (it is a literal at `src/store/assistantRun.ts:98`). |
| Editor session, gestures | `placingItemId`, `placingIds`, `drawingRoom`, `roomWall`, `templateEdit` | `useDesign` (`src/store/designState.ts:112` to `src/store/designState.ts:130`) | unchanged | their actions | Not saved; ended by the next commit or by cancel. |
| Editor session, save markers | `dirtyAt`, `projectDirtyAt`, `pristine` | `useDesign` (`src/store/designState.ts:79` to `src/store/designState.ts:81`, `src/store/designState.ts:101`); `pristine` also written by a component (`src/ui/shell/SaveStatus.tsx:60`) | `useDesign`, written only by actions (AD-10) | the commit paths; a `markPristine` action **(proposed)** | The autosave module reads them and writes none of them. |
| Editor session, save state | `started`, `save` | component state of `SaveStatus` (`src/ui/shell/SaveStatus.tsx:33`, `src/ui/shell/SaveStatus.tsx:37`) | the autosave module **(proposed)** (AD-07) | that module | The badge reads it through `useSaveState()` **(proposed)**. |
| Transient UI | Mode, open dialogs, sheet requests, tree and group open state, print state, focus look | `useUi` (`src/store/uiStore.ts:111`); `sheetStop`, `outOpen`, `view` in `EditorWork` | unchanged; the sheet state inside the proposed hook (RC-03) | their setters | Nothing here is part of a document (`src/store/uiStore.ts:110`). |
| Transient UI, view flags | `showFronts`, `exploded`, `tab`, `resultsOpen` | `useDesign` (`src/store/designState.ts:68` to `src/store/designState.ts:76`) | unchanged (do nothing) | their setters | Moving them to `useUi` is optional ([modules/store.md](modules/store.md) ST-10) and would touch every reader for no measured gain. |
| Transient UI, notices | `useDesign.notice` (text) and `useUi.notice` (result of an import or export) | two channels (`src/store/designState.ts:122`, `src/store/uiStore.ts:61`) | unchanged; the first gains a kind (AD-13) | actions only | The two notices mean different things (a refused edit; a finished file action) and stay two fields. |
| Persistent, documents | Saved designs, projects, versions, templates, pictures, models | IndexedDB through `src/persist/db.ts` (`src/persist/db.ts:267`) | unchanged | the row functions of `src/persist`; every write reports itself (`src/persist/db.ts:277`) | Validated on read; unreadable rows kept; generated geometry never stored; shipped versions never edited (`src/persist/db.ts:110`). |
| Persistent, device values | Mode, theme, flags, last-open pointers | localStorage through `src/persist/localPrefs.ts:8`; one module per value in `src/store` | unchanged | each value's own module | Existing keys are never renamed ([modules/store.md](modules/store.md) ST-10). |
| Persistent, caches | Fasteners, prices, templates | `src/store/fastenerStore.ts:21`, `src/store/priceStore.ts:20`, `src/store/templatesStore.ts:27` | unchanged | each store's load and its own write action | Open question, not a target change: whether a restore refreshes them ([modules/persist-online.md](modules/persist-online.md) PO-02, unverified). |
| Server | Signed-in account, sync status | `useAccount` (`src/store/accountStore.ts:76`), the SDK session (`src/online/supabase.ts:64`), reconciled at start (`src/store/accountActions.ts:45`) | unchanged | the online chunk; the store mirrors it | The SDK session is the truth; the remembered account is a display cache. Stated in the document, not changed in code. |
| Rendering | Stage, capture function, section, orbit state, drag previews, resource caches | module variables in `src/viewer` (`src/viewer/renderBridge.ts:11`), `useViewStore` (`src/store/viewStore.ts:18`) | unchanged (RC-24 to RC-26) | the viewer | Lives only while the 3D view is mounted; never read to decide an edit. |

### 6.2 Where derived data is computed and cached

**Today** (verified by reading): three places. `commit` and `commitProject` store the model
(`src/store/designStore.ts:184`, `src/store/designStore.ts:370`); `viewOf` memoises the view in one slot
(`src/store/useView.ts:123`); `makeView` builds piece models again when a fastener edge distance is set
(`src/store/useView.ts:148` to `src/store/useView.ts:150`), and `restagger` builds a model per staggered piece
(`src/store/designStore.ts:126`). `buildModel` has no cache; placement has a `WeakMap`
(`src/core/projectPlace.ts:179`).

**Target** (AD-09): the same three places, with their rule written down:

1. A model is computed in the commit that changes its source, and nowhere else in the store.
2. Everything else is derived in `makeView`, once per store state.
3. No component and no viewer file calls `buildModel` or `buildProjectModel` to draw.

The repeated piece builds ([modules/store.md](modules/store.md) ST-03) are left alone until their cost is measured.
The repository already has a benchmark for the commit path, and a recorded result that this audit did not re-run:
`tests/project-edit-time.test.ts:26` times one move in a 60-piece project through the store in Vitest (it prints its
medians when `G487_LOG` is set, `tests/project-edit-time.test.ts:77`), and `docs/backlog.md:489` (N435, 2026-11-27)
records "commit 12.6-18.5 ms plus 1.2-1.6 ms per mounted `useView()`" against the user's 10 ms threshold of that
row. (Corrected in review pass 4: this paragraph said the measurement "needs a browser or a benchmark the repository
does not have".) CPU timings of the commit, of `makeView` and of the shopping list can therefore be taken in the
sandbox; only frame times, rendering and load need a browser. Both parts are MU-24
([migration-roadmap.md](migration-roadmap.md)); until it has run this stays an open item, not a change. No selector library, no cache in `buildModel`, no second memo slot.

### 6.3 What the model deliberately does not do

- It does not split `useDesign` into a domain store and a session store. Every edit relies on one atomic `set` that
  carries the document, the model, the selection and the history together (`src/store/designStore.ts:203`,
  `tests/store-shape.test.ts:35`); two stores would need a transaction between them. ADR-231 settled the one-set
  shape (`docs/adr-done/ADR-231-simplify-the-design-store-one-set-per-commit-and-shared-acti.md:1`); changing it
  would need a new ADR.
- It does not narrow the 57 whole-`project` selectors ([modules/store.md](modules/store.md) ST-08). Their render
  cost is not measured; narrowing them is a performance change that waits for a measurement.
- It does not persist the editor session (mode, drill level, selection) across a reload. That is a feature, not an
  ownership fix.

## 7. Service interfaces

**Today.** Modules are imported as concrete files; a port or interface type that storage or the 3D view implements
is not found in the repo ([editor-splitability.md](editor-splitability.md), "Dependency-inversion violations"). The
one facade is `src/store/libraryStore.ts`, about 44 one-line pass-throughs to `src/persist/db.ts`, required by
`tests/layering.test.ts:55`. The online chunk is reached through one function (`src/store/accountStore.ts:115`).
The nesting engine is reached through a package export; its worker is created inside the package
(`packages/nesting/src/client.ts:9`).

**Target.** No new interface types. The service surface of the app is three existing doors plus the proposed
functions below:

| Service | Door | Status |
| ------- | ---- | ------ |
| Saved library | `src/store/libraryStore.ts` (functions named after the row functions) | exists; stays (AD-15) |
| Online features | `online()` at `src/store/accountStore.ts:115`, and the two lazy seller imports (`src/ui/ProductPicker.tsx:22`, `src/ui/SellerLinks.tsx:51`) | exists; stays |
| Sheet layout | `@furniture-builder/nesting` and its `./client` export | exists; stays |
| Open-document saving | `startAutosave(): () => void` and `useSaveState()` | **(proposed)**, AD-07 |
| Save, then open a new document | `createAndOpenProject(make)` for a project and `saveAndLoadDesign(design)` for a piece, each returning a result the caller shows; twelve call sites | **(proposed)**, AD-06, RC-09 |
| Export gate | `hasErrors` (`src/core/build.ts:276`), widened to accept anything with `diagnostics`, used by the six gate sites: five that block an output and one that only warns. The six sites that count errors for display are not gates and stay as they are | exists with no production caller; target gives it callers (RC-08, AD-12, AUD-014) |

**Stays.** Concrete imports. For one offline storage backend and one optional online backend, an interface per
service would be an abstraction with one implementation each (the in-memory backend `src/online/fake.ts` is a test
double).

## 8. Dependency direction

**Today**, measured in this batch from [data/dependency-graph.json](data/dependency-graph.json) (static, dynamic
and type edges between production files, grouped by top-level directory):

```
packages/i18n   packages/nesting          (import nothing outside themselves)
      ▲               ▲
      └──── src/core ─┘                   (imports only the two packages)
               ▲
          src/persist                     (imports core, i18n)
           ▲       ▲
   src/online     src/store               (online: core, persist, i18n; store: core, persist, i18n,
        ▲            ▲      ▲              and online by one dynamic import)
        ┆ dynamic    │      │
        └┄┄┄ src/ui ─┘   src/viewer       (viewer: store, core, shared, i18n)
               │  ┆ lazy     ▲
               │  └┄┄┄┄┄┄┄┄┄┄┘
               └── src/shared ◄── src/viewer   (shared imports nothing)
```

Edges that exist and matter (same count): `src/ui` → `src/persist` 25 static and 3 dynamic edges from 22 files
(`grep -lE "from '(\.\./)+persist/" -r src/ui`), none of them to `src/persist/db.ts`; `src/ui` → `src/viewer` 4
dynamic, 2 static (`src/ui/Assembly.tsx:41`, `src/ui/Output.tsx:25`, both the render bridge) and 2 type-only;
`src/online` → `src/persist` 2 static.

Which directions are enforced today:

| Rule | Enforced by | Status |
| ---- | ----------- | ------ |
| core imports no app layer, no framework | `tests/core-boundary.test.ts:38`, `tests/core-boundary.test.ts:39`, `eslint.config.js:61` | enforced |
| model files import no project, room, catalog file | `tests/core-boundary.test.ts:433`, `eslint.config.js:63` | enforced |
| packages import only what they declare; no deep import | `tests/core-boundary.test.ts:158`, `tests/core-boundary.test.ts:171`, `eslint.config.js:68` | enforced |
| viewer imports nothing from ui | `eslint.config.js:75`, the scan's `violation` function in `tests/core-boundary.test.ts:74` | enforced |
| viewer imports nothing from persist; ui does not import `persist/db`; no React in persist | `tests/layering.test.ts:71`, `tests/layering.test.ts:82` | enforced |
| no request and no static import of online outside `src/online` | `tests/network-boundary.test.ts:40`, `tests/network-boundary.test.ts:45` | enforced |
| three.js stays out of the first chunk | `tests/bundle-boundary.test.ts:26` | enforced on the build |
| store imports nothing from ui or viewer | nothing found | holds (0 edges), **not enforced** |
| persist imports nothing from store, ui, viewer, online | nothing found | holds (0 edges), **not enforced** |
| online imports nothing from store, ui, viewer | nothing found | holds (0 edges), **not enforced** |
| shared imports nothing from the app (ADR-219) | not named in `eslint.config.js:61` to `eslint.config.js:75` | holds (no import at all), **not enforced** |
| no import cycle outside the allowed group | `tests/core-boundary.test.ts:405` | enforced |

**Target** (AD-01). The direction does not change. The four rows marked "not enforced" are added to the two means
the repository already has, in one change, with no allowance because none is needed today:

- `violation` in `tests/core-boundary.test.ts` (the function applied at `tests/core-boundary.test.ts:74`) gains
  four cases **(proposed)**: a `src/store/` file importing `src/ui` or `src/viewer`; a `src/persist/` file importing
  `src/store`, `src/ui`, `src/viewer` or `src/online`; a `src/online/` file importing `src/store`, `src/ui` or
  `src/viewer`; a `src/shared/` file importing any app layer. The self-test at `tests/core-boundary.test.ts:89`
  gains one planted import per case.
- `eslint.config.js` gains matching `no-restricted-imports` blocks **(proposed)** for `src/store`, `src/persist`,
  `src/online` and `src/shared`, built with the existing `restrict` helper (`eslint.config.js:47`). The existing test
  `tests/core-boundary.test.ts:209` already checks that lint and the scan agree.
- One more scan case **(proposed)**, for AD-10: a file outside `src/store` that contains `useDesign.setState`.

Two existing edges are kept and named rather than removed:

- `src/ui` → `src/viewer/renderBridge.ts`, static. It carries no three.js value (the file imports only types from
  `three`, `src/viewer/renderBridge.ts:2`) and the bundle test still passes with it. Moving the file to
  `src/shared` would make the direction clean; it is a rename with no behaviour and is listed as optional in AD-14.
- `src/ui` → `src/persist` modules other than `db`. ADR-223 allows it; routing them through the facade would add
  one pass-through per imported function for no behaviour (AD-15).

## 9. Public module contracts

What each module offers to the others, as it is today and as the target leaves it. "Surface" means the names other
layers may rely on; nothing below is a new file unless marked.

| Module | Public surface | Contract | Target change |
| ------ | -------------- | -------- | ------------- |
| `packages/i18n` | `.`, `./print`, `./ru/*` exports | bottom package; imports nothing (`eslint.config.js:69`) | none |
| `packages/nesting` | `.` and `./client` | imports nothing; the worker URL is built inside the package | none |
| `src/core` | For code outside core: the two barrels (`src/core/types.ts`, `src/core/project.ts`) and the file that defines a name. Inside core: the defining file, never the project barrel (`tests/core-boundary.test.ts:411`). | Pure functions of documents, except the named exceptions of section 2. Documents validate before use (`src/core/design.ts:1185`, `src/core/projectValidate.ts:191`). Diagnostics, never exceptions, for user input (ADR-008). | `projectDoc` becomes a type leaf; `newId` a leaf; two module variables become arguments (AD-03, AD-05) |
| `src/persist` | `db.ts` row functions (for the store facade and the online chunk only), `events.ts`, `backup.ts`, `images.ts`, `models.ts`, `localPrefs.ts`, the glTF and template-file modules | Every write reports itself; rows are validated on read; no React (`tests/layering.test.ts:71`) | none in code (AD-15); the description is corrected (AD-19) |
| `src/store` | `useDesign` and its `State` (`src/store/designState.ts:61`); `useUi`; the small stores; `useView`; `libraryStore`; device-value hooks; workflow functions | All document writes through actions; one `set` per edit; selectors return stable references | two fields and four actions move in (AD-08); two actions and two workflow modules are added (AD-06, AD-07, AD-10); the surface is pinned by a list test (AD-10) |
| `src/shared` | `planDrag.ts`, `renderSupport.ts` | imports nothing from the app | enforced (AD-01) |
| `src/viewer` | The default export of `src/viewer/Viewer3D.tsx` (lazy), `renderBridge.ts` (static, types only from three), `pathtrace.ts` (lazy; one type import at `src/ui/RenderDialog.tsx:3`) | Draws `useView()`; selects; edits only through store actions on the paths that an ADR names (section 11) | none in code (AD-14) |
| `src/online` | `client.ts` through `online()`; `SellerPicture.tsx` and `sellerPictureFile.ts` through lazy imports | The only place that makes a request; origins from `src/online/origins.ts:8` and `src/online/sellerOrigins.ts:5` | none; CLAUDE.md's wording "only the origins in `src/online/origins.ts`" is corrected to name both lists (AD-19) |
| `src/ui` | `App` (`src/main.tsx:36`) | Finds no feature by class name in tests; text through `t()` | the editor file moves of section 4 |
| `supabase/functions/assistant` | The edge function (`supabase/functions/assistant/index.ts:79`) | The only place a model provider is called (ADR-239) | none |

The `useDesign` surface deserves its own line: 83 production files and 103 test files import it (measured,
[editor-splitability.md](editor-splitability.md) RC-11). The target pins it with one test **(proposed)**: the sorted
list of state keys and action names compared with a committed list, so that an action family moved to a slice file
(RC-11) or a field moved between stores (RC-13) shows up as an intended one-line diff.

## 10. Infrastructure adapters

### 10.1 Persistence and the autosave boundary

Diagram: [persistence-boundaries](diagrams/target/persistence-boundaries.mmd).

**Today** (verified by reading `src/ui/shell/SaveStatus.tsx:28` to `src/ui/shell/SaveStatus.tsx:99`). A status
badge mounted in the bar (`src/ui/shell/AppBar.tsx:377`) does three jobs: it reopens the last project or piece
(`src/ui/shell/SaveStatus.tsx:38`), autosaves the open piece and project 400 ms after a change
(`src/ui/shell/SaveStatus.tsx:80`, `src/ui/shell/SaveStatus.tsx:97`) and shows the result. Consequences found by
reading:

- A failed reopen is swallowed (`src/ui/shell/SaveStatus.tsx:46`, `src/ui/shell/SaveStatus.tsx:56`) and still ends
  in `done` (`src/ui/shell/SaveStatus.tsx:47`, `src/ui/shell/SaveStatus.tsx:57`). `pristine` starts false
  (`src/store/designStore.ts:470`) and is set true only on the nothing-to-reopen branch
  (`src/ui/shell/SaveStatus.tsx:60`). So after a failed piece reopen the placeholder is remembered as the last piece
  (`src/ui/shell/SaveStatus.tsx:70`) and saved with no delay (`src/ui/shell/SaveStatus.tsx:80`), and after a failed
  project reopen the project pointer is cleared (`src/ui/shell/SaveStatus.tsx:88`). The chain is verified by
  reading and was not run ([review/pass-2.md](review/pass-2.md), major defect 3).
- No flush exists when the page is hidden or closed; an edit inside the last 400 ms is not written (theoretical;
  [architecture-current.md](architecture-current.md) section 8).
- Saving stops if the bar is not rendered (theoretical; the bar is rendered on every page today).

**Target** (AD-07).

- `src/store/autosave.ts` **(proposed)** owns the start-up reopen, the two timers, the `started` gate and a small
  `saveState` value. `startAutosave()` **(proposed)** is called once where the other start-up work is started
  (`src/ui/App.tsx:96`, beside `startAutoBackup` and `startChangeClock`). It subscribes to `useDesign`.
- **Open design problem** (verified by reading; behaviour not run, theoretical). How the module tells a change to
  save from a state to ignore is not settled. An earlier version of this section said that comparing `dirtyAt` and
  `projectDirtyAt` keeps the assistant preview from triggering a write; that is wrong. The preview runs its plan on
  the live store and then restores the state (`src/store/assistantRun.ts:63`, `src/store/assistantRun.ts:80`). Each
  previewed call goes through `commit`, which sets a new `dirtyAt` and `pristine: false`
  (`src/store/designStore.ts:187`, `src/store/designStore.ts:188`), and a store subscriber is called for every
  `set`, the intermediate ones included. Comparing `dirtyAt` detects those states; it does not skip them. Today the
  autosave is a React effect (`src/ui/shell/SaveStatus.tsx:66`, `src/ui/shell/SaveStatus.tsx:83`); the preview is
  synchronous, so the effect is expected to see only the restored state (not run). Guards that would work, by
  reading only: (a) the subscriber only restarts a timer, and the decision is made when the timer fires, against the
  store as it is then, writing only a document that differs from the one last written or loaded; (b) the preview
  marks itself and the module ignores notifications while the mark is set. Neither was built or run. Characterization
  case 8 of RC-10 (a preview that is not applied writes nothing) is written against today's component first and
  decides between them.
- `SaveStatus` keeps its markup, its texts and its `shown` prop and only reads `useSaveState()` **(proposed)**.
- The rules move unchanged: a piece inside a project or a template edit is not written to the library
  (`src/ui/shell/SaveStatus.tsx:69`); a piece opened from storage and untouched is not written
  (`src/ui/shell/SaveStatus.tsx:72`); the project write also keeps a session version
  (`src/ui/shell/SaveStatus.tsx:93`); the 400 ms delay stays.
- The failed-reopen chain (AUD-001) is a behaviour to change after the move, not in it, and it is a decision for
  the user: step 3 of AD-07, after the characterization cases (step 1) and the move with identical behaviour (step
  2). The smallest correction is to treat a failed reopen like "nothing to reopen" (mark the placeholder pristine,
  keep the pointers) and show a notice. It is a behaviour change to saving and is kept as its own step with its own
  test. AUD-001 states the same step and order.
- A flush on `pagehide` becomes possible once the timers are not tied to a component. It is a behaviour change to
  when rows are written and is a separate step that the user decides
  ([editor-splitability.md](editor-splitability.md), "Ordering constraints").

**What does not change.** The Dexie schema and versions (`src/persist/db.ts:242`, RC-28), the row functions, the
saved-change bus and its listeners (`src/persist/backup.ts:344`, `src/online/client.ts:356`,
`src/ui/SavedData.tsx:54`, `src/ui/History.tsx:271`), the last-open pointers in localStorage
(`src/persist/db.ts:839`), the facade rule of ADR-223, and where glTF code lives
([modules/persist-online.md](modules/persist-online.md) PO-04: it is under `src/persist` although it stores
nothing; moving it changes no behaviour and is not proposed). **No ADR is needed**: no document shape, no Dexie
schema and no network boundary changes. The backup table list (`src/core/backup.ts:22`) leaving out four tables is
an open question for the user, not a target change.

### 10.2 The viewer boundary

**Today** ([modules/viewer.md](modules/viewer.md) section 6, verified there by reading every store write in
`src/viewer`). The viewer is lazy at two mount sites (`src/ui/shell/ViewerSlot.tsx:7`, `src/ui/ShareDialogs.tsx:21`),
mounted only while shown (`src/ui/shell/EditorWork.tsx:336`), imports nothing from `src/ui` (render props come in
at `src/viewer/Viewer3D.tsx:603`) and nothing from `src/persist`. It draws the shared derived view
(`src/viewer/ViewerScene.tsx:1428`). It selects (`src/viewer/ViewerScene.tsx:1591` to
`src/viewer/ViewerScene.tsx:1593`) and it edits on eleven paths, each with an ADR. CLAUDE.md's exception list is
behind the code: it omits ADR-203 item 9, ADR-303 and ADR-308, and names ADR-169, which has no viewer code. Two
edits build the next document value inside the viewer (`src/viewer/modelResize.ts:45` to
`src/viewer/modelResize.ts:48`, `src/viewer/wallPictureDrag.ts:64`). No test imports the two large viewer files, and
jsdom has no WebGL (`tests/find-it/setup.tsx:66`).

**Target** (AD-14).

- No file split and no restructuring in `src/viewer` (RC-24, RC-25, RC-26). The precondition for any of it is a
  browser run before and after as a routine, which needs the user's word (toggle `browser-on-demand`).
- The contract is written down once, in `docs/architecture.md` and CLAUDE.md: the viewer reads `useView()` and
  store state; it writes selection and view state freely; it edits the document only by calling a named store
  action, on a path that an implemented ADR names. The exception list is brought up to date (AD-19).
- When `src/viewer/modelResize.ts` or `src/viewer/wallPictureDrag.ts` is next changed for a feature, its inline
  document mapping becomes a named store action **(proposed)**, so the viewer stops knowing the shape of
  `Project.models` and of a wall finish. Not scheduled on its own.
- Optional: `src/viewer/renderBridge.ts` moves to `src/shared` so that `src/ui` has no static import of
  `src/viewer`. A rename; lowest priority.

### 10.3 Other adapters

| Adapter | Today | Target |
| ------- | ----- | ------ |
| localStorage | `src/persist/localPrefs.ts:8`, `src/persist/localPrefs.ts:17`; `useDesign` reads one preference itself (`src/store/designStore.ts:108`) | unchanged |
| Network | `src/online` only; Supabase client imported dynamically | unchanged; no ADR touched |
| Web worker | built inside `packages/nesting` | unchanged |
| Service worker | registered in `src/main.tsx` only | unchanged |
| Language tables | `packages/i18n`; one static Russian table imported by core (`src/core/catalog/printName.ts:7`) | unchanged; recorded as a known coupling (G-491 already tracks text inside the model) |

## 11. Testing boundaries

**Today** ([testing-audit.md](testing-audit.md)). Two Vitest projects (`vite.config.ts:81`): unit in node and
find-it in jsdom. Find-it replaces the 3D view with a stub (`tests/find-it/setup.tsx:29`) and forces three device
flags off (`tests/find-it/setup.tsx:97`, `tests/find-it/setup.tsx:99`, `tests/find-it/setup.tsx:102`). Architecture
is tested by source scans. Fuzz runs 3000 designs by default (`tests/fuzz.test.ts:685`). The browser scripts under
`tools/` run on request only. A coverage provider is not found in the repo. Two editor files have no importing test
at all (`src/ui/Project.tsx`, `src/ui/shell/EditorWork.tsx`), and no unit test pins the start-up gate of saving.

**Target** (AD-16). The boundary of each test kind follows the layer it can prove, and every structural change is
preceded by its characterization test on unchanged code:

| Boundary | What is tested there | Means | New in the target |
| -------- | -------------------- | ----- | ----------------- |
| Core, pure | generators, checks, cut list, validation, upgrades | unit tests, fuzz, goldens | **(proposed)** validation golden and upgrade matrix (before RC-15 step 2, RC-16); model golden (before RC-17) |
| Store, no rendering | actions, commit pipelines, undo, workflows | unit tests with the real store and fake timers | **(proposed)** surface list; autosave cases 1 to 8 of RC-10 (case 8: an assistant preview writes nothing); `createAndOpenProject` and `saveAndLoadDesign` with a failing save; pin and enter cleared in the same notification (RC-13); the working-copy invariant (AD-09); the `commitProject` pass-order golden (RC-12) |
| UI logic, jsdom | hooks and pure helpers taken out of components | hook tests | **(proposed)** `useEditorSheet` trigger table; `editorCrumbs`; the room-scan function; the catalog import function; the export-gate table (RC-08); one contract test per editor channel that stays (section 5, AUD-011) |
| App, jsdom find-it | features found by role and visible text at 390 and 1280 px | `tests/find-it` | unchanged; which side of each device flag the default path exercises is stated per flag |
| Layout, CSS, 3D | anything jsdom cannot see | the browser scripts, on request | unchanged; a before-and-after run is the precondition of any viewer or drawing split |
| Structure | layers, packages, cycles, network, bundle, dead exports | source scans (`tests/core-boundary.test.ts:74`, `tests/layering.test.ts:71`, `tests/network-boundary.test.ts:40`, `tests/bundle-boundary.test.ts:26`, `tests/dead-code.test.ts:28`) | **(proposed)** the four layer cases and the `setState` case of section 8; every schema table is in the backup list or in a commented exclusion list (AUD-017); a snapshot of the declared stores of every shipped Dexie version (AUD-031) |

Rules that go with the table (from [testing-audit.md](testing-audit.md) section 7 and the ordering constraints of
[editor-splitability.md](editor-splitability.md)): the characterization test merges while the code is unchanged; no
golden is regenerated in the pull request that moves the code it pins; the full suite, not only related tests, runs
for a structural change, because text scans are not selected by import; `FUZZ_N=30000` after a geometry change.

**Stays.** No committed browser or end-to-end suite in CI (ADR-015), no coverage provider (a new dependency), no
react-three test renderer (a new dependency). "Not measured" stays the honest answer for coverage percent.

## 12. What should not change, and why

The do-nothing verdicts of batch S3-A, adopted without change:

| Subject | Candidate | Why it stays |
| ------- | --------- | ------------ |
| `src/ui/CanvasEditor.tsx` | RC-04 | Small and simple by every measured number; a split would make files of one hook each. |
| `src/ui/Elevation.tsx`, `src/ui/RoomDrawings.tsx` | RC-05 | The testable parts are already pure modules; the rest is layout-bound with no CI proof of equivalence. |
| `commitProject` pass list | RC-12 | 82 lines read top to bottom; the complexity is the domain rule order. A pass-order golden is still added. |
| `src/store/useView.ts` | RC-14 | One job, the single place results are derived (ADR-004). |
| `src/core/types.ts` barrel | RC-19 | The split is done (ADR-306); the barrel is what lets files move without touching 158 importers. |
| Core cycle (a), placement and shared panels | RC-20 | One algorithm; breaking it replaces a visible import with an invisible parameter. |
| Core cycle (b), move, selection, groups, connections | RC-21 | No consumer needs one member without the others; pinned by the guard. Reconsidered only if a package cut needs it (AD-04). |
| `src/viewer/ViewerScene.tsx`, `src/viewer/Viewer3D.tsx`, the drag hooks | RC-24, RC-25, RC-26 | Isolated behind the lazy boundary; any change is invisible to CI. `src/viewer/Viewer3D.tsx` (RC-25) was not evaluated: its body was not read. |
| `src/persist/db.ts` | RC-28 | Its length is the schema history, which may not be edited (ADR-012). |
| Eleven large single-purpose files | RC-29 | Not evaluated in stage 3 (bodies not read); no change is proposed. Measured: fan-in 1 to 5 for nine of the eleven. |

Further things the target leaves alone, weighed in the decisions:

- One `useDesign` store for document, models, selection and history (AD-08).
- Stored models and the single memo slot (AD-09).
- Concrete imports instead of port interfaces; the facade only for `persist/db` (AD-15).
- Layers instead of feature folders (AD-02).
- The package programme of ADR-279: neither stopped nor accelerated by this audit (AD-04).
- The stack: React 19, Zustand, Dexie, three lazy, Vite; no dependency added.
- Every hard rule of CLAUDE.md: offline core, network only in `src/online`, integer millimetres, every view a
  projection of `buildModel()`, never edit a shipped Dexie version, never invent physical facts.

## 13. What would need an ADR

By the rule of CLAUDE.md (a change to `src/core/types.ts`, the design document or model shape, the Dexie schema or
the network boundary):

- **None of AD-01 to AD-19 as chosen.** RC-23 moves a type declaration without changing a field; RC-13 and RC-10
  move memory-only state; AD-13 adds a memory-only field to the store state, not to a document.
- **Would need a new ADR if a rejected alternative were taken instead:** splitting `useDesign` (changes ADR-231);
  stopping or reordering the package programme (changes ADR-279); extracting any package (ADR-279 asks for one ADR
  each); a `noticeKind` carried in `Diagnostic` or any type of `src/core/types.ts` (ADR-011); routing all
  persistence through the facade as a rule (extends ADR-223); loosening or tightening the viewer's edit rule itself
  (ADR-014 and its exception ADRs).
- **Needs the user's decision, not an ADR:** which wizard and which editor presentation stay (AD-17); what happens
  after a failed reopen and whether a `pagehide` flush is added (AD-07); editing CLAUDE.md's exception list and
  layout section (AD-19).

## 14. Not verified in this batch

- Nothing was run except static counts: no test, build, lint or browser script. Every statement about what a
  target change would do is theoretical.
- The layer edge counts of section 8 come from the stage 1 graph file and one `grep`; the graph was not
  regenerated.
- The cycle results quoted in section 2 were computed from that graph file by
  `tools/architecture-audit/closure.py`; no code was changed and the guard was not run.
- The guards named for the autosave subscriber (section 10.1) were not built or run; that today's effect never sees
  a previewed state is expected from the code and was not run either.
- The citations of candidates' internals (RC-01 to RC-29) are taken from batch S3-A and were re-read only where
  this document quotes a line: `src/ui/shell/SaveStatus.tsx` in full, `src/store/designStore.ts` lines 100 to 220,
  262 to 400 and 441 to 474, `src/store/designState.ts` lines 55 to 135 and 528 to 560, `src/store/uiStore.ts`
  lines 55 to 195, `src/store/useEntered.ts`, `src/store/useView.ts` lines 95 to 160, and the single lines cited
  elsewhere.
- That the four unenforced layer rules can be added with no allowance rests on the zero edge counts; the scan was
  not written or run.
- The texts of the ADRs named here were read only for ADR-279; the others are cited from the index, from CLAUDE.md
  and from the stage 2 documents.
- Whether `hoverId` is ever read to drive an edit was not searched exhaustively; the statement in section 6 follows
  its doc comment (`src/store/uiStore.ts:90` to `src/store/uiStore.ts:93`).
