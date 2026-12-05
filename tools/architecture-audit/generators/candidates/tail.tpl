## Coupling kinds

The kinds of requirement 5 that stage 1 did not measure. Each has cited evidence from the code, or "not found in the
repo". Everything here was verified by reading the cited lines in this batch unless a source document is named.

### Cross-feature dependencies

The repository has layers and no feature boundaries ([architecture-current.md](architecture-current.md) section 3):
features are groups of file names inside `src/ui` and `src/core`. Dependencies that cross those groups, found in the
files read for the candidates:

| From | To | Evidence | Kind |
| ---- | -- | -------- | ---- |
| Piece editor | Canvas editor | `src/ui/Inspector.tsx:39` imports `openLens` | static, value |
| Project panel | Piece editor | `src/ui/Project.tsx:69` imports `InsideEditor` | static, value |
| Editor shell | Piece editor and project panel | `src/ui/shell/EditorWork.tsx:29`, `src/ui/shell/EditorWork.tsx:32` | static, value |
| Keyboard shortcuts | Project panel | `src/ui/shell/useEditorShortcuts.ts:5` imports `askRemove` | static, value |
| Piece list | Project panel | `src/ui/PieceList.tsx:5` imports `AddPieceList` | static, value |
| Project panel | Room drawings | `src/ui/Project.tsx:2247` re-exports the whole drawings module | static, barrel |
| Project panel | Persistence (room scan) | `src/ui/Project.tsx:1838` | dynamic |
| Piece editor, field editors | Cabinet generator | `src/ui/Inspector.tsx:28`, `src/ui/Editors.tsx:4` import defaults from the generator file | static, value |
| 3D view | Editor UI state | `src/viewer/ViewerScene.tsx:1593` reads `useUi.getState().enteredId` | run-time store read |
| Design document | Catalog | `src/core/design.ts:21` imports the room list, used at `src/core/design.ts:965` | static, value, upward inside core |
| Account button | Account dialog | `src/ui/Account.tsx:208` (dynamic) and back at `src/ui/AccountDialog.tsx:25` (static) | cycle through a lazy import |
| About 19 UI files | New dialog file | they import `Dialog` through the re-export at `src/ui/Dialogs.tsx:44` (RC-06) | static, accidental |

Stage 1 counts eight mutual feature pairs, among them editor and project, project and room, editor and elevation
([architecture-current.md](architecture-current.md) section 3; not recomputed here). A feature-level allow-list or an
enforced public surface per feature: not found in the repo (only the workspace packages have one,
`tests/core-boundary.test.ts:42`).

### Dependency-inversion violations

A dependency-inversion violation is counted here when a lower or more general module depends on a detail of a higher
or more specific one. A port or interface type that persistence or the 3D view implements: not found in the repo;
modules are imported as concrete files throughout, which for a single offline storage backend is a choice and not by
itself a defect.

| Lower or general module | Depends on | Evidence | Consequence |
| ----------------------- | ---------- | -------- | ----------- |
| Core wizard engine | A value the UI sets during render | read from module state `src/core/wizard/steps.ts:145`; written at `src/ui/wizardParts.tsx:705` inside a `useMemo` (`src/ui/wizardParts.tsx:702`) | A core function answers by caller history; core is not pure there |
| Core catalog | A device setting the UI sets at import | `src/core/catalog/types.ts:141`, written at `src/ui/Catalog.tsx:46` | The same; and the value is right only after that UI module was imported |
| Generic dialog shell | The editor page's DOM | `src/ui/Dialog.tsx:37` looks up `#sheet-slot`, `src/ui/Dialog.tsx:38` tests the enclosing `main`; the element is rendered at `src/ui/shell/EditorWork.tsx:480` | A shell used on every page knows one page's markup |
| Core identity helper | The platform random source and the clock | `src/core/design.ts:29` to `src/core/design.ts:31` | "Core is pure" holds except where an id is made (RC-15 makes this one small file) |
| Saving policy | A component's lifetime | `src/ui/shell/SaveStatus.tsx:66`, mounted at `src/ui/shell/AppBar.tsx:377` | The policy "the open document is saved" depends on a badge being rendered (RC-10) |
| Design store | Concrete local storage | `src/store/designStore.ts:108`, used at `src/store/designStore.ts:136` | A domain store reads a device preference itself; the other device preferences are separate modules |
| UI | Persistence, bypassing the store facade | 22 files under `src/ui` import `src/persist` directly (`grep -ln "from '\.\./persist\|from '\.\./\.\./persist" -r src/ui`), for example `src/ui/SavedData.tsx:28`, `src/ui/History.tsx:14` | Two ways to reach storage; the facade (`src/store/libraryStore.ts`) is not the only door |

What is sound: `src/core` imports nothing from the store, the UI, persistence or the viewer, and `src/store` imports
nothing from the UI or the viewer (measured by stage 1; enforced by `tests/core-boundary.test.ts:38` and the lint
rule). The violations above are behavioural (module state, DOM lookups), which is why the import guards pass.

### Temporal coupling

Places where B is correct only if A happened first, and nothing in a type or an import says so.

| A must happen before B | Evidence | If the order breaks |
| ---------------------- | -------- | ------------------- |
| The language is read before any module that makes text at import | `src/main.tsx:3`, `src/main.tsx:35`; text made at module load, for example `src/ui/shell/SaveStatus.tsx:17`, `src/ui/Project.tsx:1719` | Texts frozen in the wrong language (theoretical; not run) |
| The start-up reopen settles before any autosave | `src/ui/shell/SaveStatus.tsx:37`, `src/ui/shell/SaveStatus.tsx:67`, `src/ui/shell/SaveStatus.tsx:87` | The placeholder piece is saved over the remembered one (theoretical) |
| `keepSheetClosedOnce()` is called before the selection change it refers to, and read exactly once after | `src/ui/Project.tsx:566`, `src/store/uiStore.ts:188`, `src/ui/shell/EditorWork.tsx:373` | The phone sheet opens, or stays shut on a later selection (theoretical) |
| `editItem` records the project before `backToProject` folds the session into one undo step | `src/store/designStore.ts:277`, `src/store/designStore.ts:1004`, `src/store/designStore.ts:1021` | Undo granularity changes; the value is a closure variable, so a state restore does not restore it |
| Value sets, then piece bindings, then project bindings, then the prune passes | `src/store/designStore.ts:345`, `src/store/designStore.ts:346`, `src/store/designStore.ts:356` (RC-12) | A duplicate misses its set's values, or a prune sees a state before its inputs settled |
| A mounted plan or 3D view registers its hit function before a piece is dropped from the list | `src/store/pieceListStore.ts:37`, read at `src/store/pieceListStore.ts:40` | The drop lands nowhere; the reader returns null silently |
| The 3D view publishes its stage and capture function before a picture is exported | `src/viewer/renderBridge.ts:15`, `src/viewer/renderBridge.ts:26` | The export gets nothing, or a stale stage |
| The catalog UI module is imported before core is asked whether safety was confirmed | `src/ui/Catalog.tsx:46`, `src/core/catalog/types.ts:141` | The default `false` answers until then |
| The editor page has rendered `#sheet-slot` before an in-sheet dialog opens | `src/ui/shell/EditorWork.tsx:480`, `src/ui/Dialog.tsx:37` | The dialog falls back to the modal form |
| The capture-phase Escape listener of the card runs before the bubble-phase shortcut listener | `src/ui/shell/EditorWork.tsx:304`, `src/ui/shell/useEditorShortcuts.ts:104` | One Escape closes the card and also goes up a level |

### Callback propagation

Callbacks passed down as props are few and shallow, because components read the stores themselves (55 store-hook
call sites in `src/ui/Inspector.tsx`, 77 in `src/ui/Project.tsx`; grep, this batch).

- `App` passes three callbacks to the editor page (`src/ui/App.tsx:159` to `src/ui/App.tsx:161`). `onRender` goes one
  level further to the stage tools (`src/ui/shell/EditorWork.tsx:533`, called at `src/ui/shell/EditorWork.tsx:175`);
  `onCatalog` and `onWizardToProject` go one level further to the piece list (`src/ui/shell/EditorWork.tsx:519`,
  `src/ui/shell/EditorWork.tsx:523`).
- `openPieces` is made in the editor page (`src/ui/shell/EditorWork.tsx:346`) and passed as `onAdd` to the project
  panel (`src/ui/shell/EditorWork.tsx:483`), which calls it from a button (`src/ui/Project.tsx:245`), and to the peek
  actions (`src/ui/shell/EditorWork.tsx:477`, `src/ui/shell/EditorWork.tsx:579`).
- `onSaved` goes from the project panel (`src/ui/Project.tsx:345`) through the piece menu (`src/ui/Project.tsx:900`)
  to the save-to-catalog form (`src/ui/SaveToCatalog.tsx:36`).

The deepest chain found in the files read is three components. A chain deeper than three: not found in the repo in
the files read; a whole-repository measure of prop depth was not made (`data/component-tree.json` lists props per
component, not their origin). Callback propagation is not a coupling problem here; the cost of the alternative
(every component reading global stores) is listed under testing in RC-01 and RC-02.

### Event-driven communication

| Channel | Emit | Listen | Notes |
| ------- | ---- | ------ | ----- |
| Window `CustomEvent` named `fb:lens` | `src/ui/CanvasEditor.tsx:411` (name at `src/ui/CanvasEditor.tsx:407`) | `src/ui/CanvasEditor.tsx:422`, handled in `src/ui/shell/EditorWork.tsx:259` | The only custom DOM event in `src` (`grep -rn "new CustomEvent" src`: one result). The payload carries a function that searches the DOM. |
| Saved-change bus (module listener set) | `src/persist/events.ts:30`, called from `src/persist/db.ts:277` | `src/persist/backup.ts:345`, `src/online/client.ts:363`, `src/ui/SavedData.tsx:54`, `src/ui/History.tsx:271` | Decouples storage from backup and sync; a listener that is never registered fails silently. |
| Store subscription outside React | – | `src/store/keepProportions.ts:13` subscribes when the module is first imported | Behaviour depends on the import having happened. |
| Store counters used as events | `src/store/uiStore.ts:153` (`askSheet`), `src/store/problemStore.ts:26` (`show`) | compared during render at `src/ui/shell/EditorWork.tsx:322` and `src/ui/shell/EditorWork.tsx:388` | A number that only ever changes, so a render can notice "it happened". |
| Window key listeners | – | 16 `keydown` registrations on `window` or `document` in `src` (`grep -rn "addEventListener('keydown'" src`), 10 of them in the capture phase, for example `src/ui/shell/EditorWork.tsx:304`, `src/ui/shell/useEditorShortcuts.ts:104`, `src/ui/RoomDrawings.tsx:221`, `src/viewer/pieceDrag.ts:270` | Who handles Escape is decided by registration phase and `preventDefault`, not by a router. |
| Module listener sets for device values and drag state | `src/store/deviceValue.ts:5`, `src/viewer/pieceDrag.ts:28`, `src/viewer/renderBridge.ts:13` | hooks built on them | Small pub/sub objects, one per value. |

An application-wide event bus, a message queue or a command dispatcher: not found in the repo. Communication is by
store actions first; the channels above are the exceptions.

### Implicit behavioural contracts

| Contract | Producer | Consumer | What breaks it silently |
| -------- | -------- | -------- | ----------------------- |
| A size-lock refusal is recognised by matching the translated notice text with a regular expression built from the same translation keys | `src/core/sizeLock.ts:101`, surfaced through `src/store/designStore.ts:159` and `src/store/designStore.ts:162` | `src/ui/Inspector.tsx:201` to `src/ui/Inspector.tsx:215` | A reworded sentence in one place and not the other; the commit already returns the refusal as a value (`src/store/designStore.ts:163`), so a typed reason is available |
| A project panel id is `<item id>:<panel id>` | `src/core/projectPlace.ts:255`, `src/core/projectPlace.ts:256` | parsed with a string split in five places in the viewer, for example `src/viewer/ViewerScene.tsx:1591` | An item id that contains a colon, or a changed separator |
| Panel blocks are discovered from the DOM by attribute | `src/ui/controls.tsx:377` | `src/ui/CanvasEditor.tsx:31` | A block rendered without the attribute is missing from the card's menu |
| A control is found by its visible, translated label | any field label | `src/ui/CanvasEditor.tsx:428` | A relabelled or retranslated field stops receiving focus |
| The selected part carries the class `selected`; the results panel the class `output` | drawings and the results component | `src/ui/CanvasEditor.tsx:369`, `src/ui/shell/EditorWork.tsx:283` | A class rename in the stylesheet or a component |
| "A dialog is open" means the DOM holds `dialog[open]` | every dialog | `src/ui/shell/EditorWork.tsx:298`, `src/ui/editorShortcuts.ts:11` | A dialog built another way lets shortcuts through |
| The settings editor is found by a CSS path | the settings dialog markup | `src/ui/Inspector.tsx:419` | A changed wrapper class |
| `projectPastNames` has the length of `projectPast` | `src/store/designStore.ts:375`, `src/store/designStore.ts:378` | the undo name shown in the bar | One array sliced without the other |
| `selectedItemId` is the first of `selectedItemIds` | `src/store/designStore.ts:142` | every reader of either | A `set` that bypasses the wrapper |
| Every edit goes through `commit` or `commitProject` | `src/store/designStore.ts:148` | the stored derived models (`src/store/designStore.ts:184`, `src/store/designStore.ts:370`) | A direct `set` of a document leaves a stale model; the UI already calls `useDesign.setState` directly for other keys (`src/ui/shell/SaveStatus.tsx:60`) |
| The history cap is 100 | `src/store/designStore.ts:116` | repeated as a literal at `src/store/assistantRun.ts:98` | Changing one |
| The last-open pointer names a row that exists | localStorage keys at `src/persist/db.ts:839`, `src/persist/db.ts:840` | `src/ui/shell/SaveStatus.tsx:40`, `src/ui/shell/SaveStatus.tsx:50` | A pointer to a deleted row reopens nothing, with the error swallowed (`src/ui/shell/SaveStatus.tsx:46`) |
| Panel ids and push order from the generator are stable | `src/core/cabinet.ts:264` | saved overrides in the design document and the grouped cut list | A refactoring that reorders or renames (RC-17) |

A written contract test for any row of this table: not found in the repo, except the store-shape test for "one
notification per edit" (`tests/store-shape.test.ts:35`) and the assistant catalogue test (`tests/assistant.test.ts:27`).

### Transitive impact of the top hotspots

Reverse transitive closure over `data/dependency-graph.json`: for each file, the files that import it directly and
the files that reach it through any chain of imports. Computed with a script in the repository, run from the
repository root as `python3 -I tools/architecture-audit/closure.py` (the script is `tools/architecture-audit/closure.py:1`;
extra paths can be given as arguments, and the second table below was made that way). It was rerun in review pass 3
and printed the same numbers. Algorithm: breadth-first search over reversed edges between graph nodes; "value" = `static` and `dynamic` edges, "all" adds
`type` edges; "production" = the @@NPROD@@ graph nodes whose inventory kind is production, out of @@NALL@@ nodes.

| Rank | Hotspot | Direct, value (production) | Transitive, value (production) | Direct, all (production) | Transitive, all (production) | Transitive, value (all nodes) | Transitive, all (all nodes) |
| ---- | ------- | -------------------------- | ------------------------------ | ------------------------ | ---------------------------- | ----------------------------- | --------------------------- |
@@IMPACT@@

Other files discussed in this document, for comparison:

| File | Fan-in (metrics) | Direct, value | Transitive, value | Direct, all | Transitive, all |
| ---- | ---------------- | ------------- | ----------------- | ----------- | --------------- |
@@IMPACT2@@

Reading the numbers:

- The churn-ranked hotspots fall into two groups. The UI and viewer files (`src/ui/Project.tsx`,
  `src/ui/Inspector.tsx`, `src/viewer/Viewer3D.tsx`, `src/ui/Elevation.tsx`, `src/viewer/ViewerScene.tsx`) have 6 to
  13 transitive production dependents: they are leaves of the graph, and their churn costs only whoever edits them.
  The store and core files (`src/store/designStore.ts`, `src/core/design.ts`, `src/core/cabinet.ts`) have 117 to 219:
  a change there reaches a third to more than half of production.
- Fan-in understates the generator: `src/core/cabinet.ts` has fan-in 8 and 201 transitive production dependents by
  value edges, because the model build imports it (`src/core/build.ts:3`) and almost everything imports the build.
- Fan-in overstates the type barrel: `src/core/types.ts` has fan-in 158 and 2 direct dependents by value edges. Its
  transitive value number comes entirely through those two importers.
- The all-nodes columns include tests: about 130 test and tool nodes reach even a leaf UI file, because the app-level
  find-it tests import the whole application. That is the measured reason a change to any editor file can fail a
  find-it test, and why those tests cannot tell which file broke.
- Transitive counts say how far a change can reach, not how far it does reach: a dependent that imports one unrelated
  name is counted like one that uses everything. They are upper bounds.

### Cycle simulation for RC-21, RC-22 and RC-23

What the import cycles of `src/core` would be after the edge changes these candidates describe. Computed in review
pass 3 with `python3 -I tools/architecture-audit/closure.py --scc` from `data/dependency-graph.json`. Algorithm:
take the production files under `src/core` and the edges between them; remove (and for RC-23 add) the edges listed in
the script's `CUTS` table, each printed with the names it imports; then list the strongly connected components with
more than one file (Tarjan's algorithm), once over value edges (`static`, `dynamic`) and once with `type` edges
added. The repository's guard counts type edges (`tests/core-boundary.test.ts:292`), so the second column is what its
allow-list would have to say. No code was changed and the guard was not run: every row is theoretical.

| Graph | Groups by value edges | Groups with type edges (the guard's rule) | Files in a group, with type edges |
| ----- | --------------------- | ----------------------------------------- | --------------------------------- |
| as it is | 5, 5, 3 | 16 | 16 |
| RC-23 alone | 5, 5, 3 | 5, 5, 3 | 13: `projectDoc`, `compat` and `sizeLock` are in none |
| RC-22 alone | 5, 3, 3 | 12, 3 | 15: `projectModel` is in none; `variables` stays in the group of 12 |
| RC-23, then RC-22 | 5, 3, 3 | 5, 3, 3 | 11: also `projectModel` and `variables` are in none |
| RC-21, first cut only | 5, 3, 3 | 16 | 16 |

Read with the table: RC-23 does not change a value cycle; it removes the type join, so the guard's one group becomes
the three value cycles. RC-22 does what its text says for the value cycle on its own, but under the guard's rule it
frees `variables.ts` only after RC-23. So RC-22 depends on RC-23 and is not independently deployable.
`src/core/design.ts` is in no group in any row, so the id leaf of RC-15 changes none of these numbers.

## Ordering constraints for the roadmap

What must come before what. "Test" means the characterization tests named in fact 10 of the candidate.

1. **Tests before moves, without exception.** RC-01, RC-02, RC-03, RC-10, RC-11, RC-15, RC-16 and RC-17 each start
   with their missing characterization test, merged while the code is unchanged. Two of the files have no importing
   test at all today (`src/ui/Project.tsx`, `src/ui/shell/EditorWork.tsx`), and one protects user data (RC-10).
2. **Decisions before work on flagged code.** RC-27 (which wizard stays), and the canvas-editor and catalog-finder
   flags named in RC-03 and RC-07, are the user's decisions. They come before RC-03 and RC-07, because the removal
   deletes part of what a split would move.
3. **Dependency removals first; they are independent of everything else.** RC-06, RC-08, RC-09, RC-23 and step 1 of
   RC-15 touch import lines or a few call sites and can go in any order, in parallel, in the safe-cleanup and
   dependency-untangling phases. RC-22 is not in this list: it follows RC-23 (constraint 4). Step 1 of RC-15 is a
   fan-in change and has nothing to do with the cycles.
4. **RC-23 before RC-22 (required), RC-22 before any reconsideration of RC-20 and RC-21.** Each edits the exact
   allowed-cycle list of the guard (`tests/core-boundary.test.ts:300`). The order is a dependency, not a convenience:
   RC-22 alone leaves groups of 12 and 3 with `variables.ts` still inside, while after RC-23 it gives 5, 3 and 3 (see
   "Cycle simulation" above). The correction of `docs/architecture.md:90` goes with the first of them.
5. **RC-10 before RC-13, and both before the later slices of RC-11.** RC-10 replaces a direct `useDesign.setState`
   from the UI with an action and RC-13 adds fields and actions to the store; both change the store's surface, which
   the surface test of RC-11 pins. Order: surface test, RC-10, RC-13, then the remaining action-family moves.
6. **RC-09 before RC-10 is convenient, not required:** both add a workflow module to `src/store` that calls the
   library facade; doing RC-09 first establishes where such a module lives.
7. **RC-15 step 2 before sectioning `validateDesign` (RC-16).** Move the validator as it is, behind its golden, then
   section it in its new file. Sectioning first would be done twice.
8. **RC-17 only after the model golden, and one branch per change.** It is independent of every other candidate; its
   natural trigger is the next functional change inside the drawers branch.
9. **RC-01 and RC-02 are independent of each other and of the store work.** Because of churn (69 and 116) each move
   should be a short-lived pull request that touches nothing else. RC-02 before RC-03 is convenient: RC-03 reads names
   from the project panel (`src/ui/shell/EditorWork.tsx:32`).
10. **Viewer candidates (RC-24, RC-25, RC-26) wait for a browser gate.** No ordering among them until a before-and-after
    browser run exists as a routine; that is a baseline-protection item for the roadmap, and running it needs the
    user's word (toggle `browser-on-demand`).
11. **Nothing depends on the do-nothing candidates** (RC-04, RC-05, RC-12, RC-14, RC-19, RC-20, RC-21, RC-28) or on
    the two rows that were not evaluated (RC-25, RC-29).
    RC-12's golden is still listed under tests to add, since RC-11 moves code around the function it pins.

No candidate needs an ADR as proposed: none changes `src/core/types.ts` shapes, the design document, the Dexie schema
or the network boundary. RC-13 and RC-10 change store state that is memory only; RC-23 moves a type declaration
without changing a field. If a later design of RC-10 adds a flush that writes on `pagehide`, that is a behaviour
change to saving and should be decided by the user, though still not a schema change.

## Not verified in this batch

- No test, build or browser script was run; every statement about what a change would do is theoretical.
- Bodies not read in full: `src/ui/Elevation.tsx`, `src/ui/RoomDrawings.tsx`, `src/ui/CatalogPage.tsx`,
  `src/viewer/Viewer3D.tsx`, most of `src/viewer/ViewerScene.tsx` outside `Panels`, the files grouped in RC-29, and
  the editors inside `src/ui/Inspector.tsx` beyond the router, the size-lock note and the rail. Their verdicts rest
  on measured numbers, outlines and stage 2 documents, and say so.
- The result of each proposed cycle reduction (RC-21, RC-22, RC-23) was computed from the edge list by
  `tools/architecture-audit/closure.py` in review pass 3; that of the fan-in reduction (RC-06) was derived from the
  edge list. Neither was confirmed by changing code and regenerating the graph.
- The guards named for the autosave subscriber of RC-10 were not built or run.
- The count of names the drawers branch takes from its enclosing function (RC-17) comes from a regular-expression
  scan, not from the compiler; treat 15 as approximate.
- Which side of each device flag the existing find-it tests exercise (RC-27, RC-03, RC-07) was not checked.
- Whether a test pins the pass order of `commitProject` (RC-12) was searched for by title only.
- The stage 2 figure of 17 `inProject` copies was not reproduced (10 declarations found by grep).
