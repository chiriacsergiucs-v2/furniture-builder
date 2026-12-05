# Editor state-ownership map (batch S2-B)

Baseline commit `ddd58af97be690e57ab149caecd7488cc2e07fe9`. This document is the editor's view of the state owners:
which owner holds what, which editor component reads it and which writes it. All owners, with their class and
issues, are in [data/state-ownership.json](data/state-ownership.json). The store files are analysed in
[modules/store.md](modules/store.md), storage and the backend in
[modules/persist-online.md](modules/persist-online.md). The component tree is batch S2-C's
(`editor-component-map.md`).

Labels: **measured** = a grep count over the baseline tree or a number from the stage 1 data; **verified by
reading** = the cited lines were read; **theoretical** = reasoned from the code, not run. Nothing was run in a
browser: render counts are not measured.

## 1. The owners the editor uses

| # | Owner | Class | Lives in | Persisted to | Lifetime |
| --- | --- | --- | --- | --- | --- |
| O1 | `useDesign.design`, `.project` | domain | src/store/designStore.ts:140 | IndexedDB `designs` / `projects` by autosave | until another document opens |
| O2 | `useDesign.model`, `.projectModel` | derived (stored) | src/store/designState.ts:63, src/store/designState.ts:84 | never | rebuilt on every commit |
| O3 | `useDesign` selection: `selectedId`, `selectedItemId(s)`, `drillItemId`, `editingItemId`, `highlight`, `litPanelIds`, `multiSelect` | editor-session | src/store/designState.ts:65, src/store/designState.ts:88 | no | page session |
| O4 | `useDesign` histories: `past`, `future`, `projectPast`, `projectFuture` and names, `sessionBase` | editor-session | src/store/designState.ts:77, src/store/designState.ts:103 | no (`sessionBase` becomes a kept version) | page session, at most 100 steps |
| O5 | `useDesign` gestures: `placingItemId`, `placingIds`, `drawingRoom`, `roomWall`, `scalingPlan`, `templateEdit` | editor-session | src/store/designState.ts:112, src/store/designState.ts:126 | no | one gesture or sub-editor |
| O6 | `useDesign` view flags: `showFronts`, `exploded`, `tab`, `resultsOpen`, `notice` | transient-ui | src/store/designState.ts:68, src/store/designState.ts:122 | no | page session |
| O7 | `useDesign` save markers: `dirtyAt`, `projectDirtyAt`, `pristine` | editor-session | src/store/designState.ts:79 | no | page session |
| O8 | `useUi`: `mode`, dialogs open, `sheetAsk`, `treeOpen`, `groupOpen`, `hoverId`, `pinnedId`, `enteredId`, `focusLook`, print state | transient-ui (pin, enter, hover: editor-session) | src/store/uiStore.ts:111 | `mode` in localStorage `fb:mode` | page session |
| O9 | `useProblem` | editor-session | src/store/problemStore.ts:21 | no | page session |
| O10 | `usePieceList` and `viewHit` | transient-ui / rendering | src/store/pieceListStore.ts:24, src/store/pieceListStore.ts:36 | no | drag |
| O11 | `useViewStore` | rendering | src/store/viewStore.ts:18 | no | while the 3D view is mounted |
| O12 | Device toggles: snap, look, solid walls, canvas editor, clearances, move alone, keep proportions, theme | persistent or transient-ui | src/store/useSnap.ts:21, src/store/useLook.ts:25, src/store/clearances.ts:5 | localStorage, or none | device or session |
| O13 | `useView` shared view (`shared`) and `ViewOverride` | derived | src/store/useView.ts:123, src/store/useView.ts:100 | no | recomputed per state |
| O14 | Fasteners, prices, templates caches | persistent (cache) | src/store/fastenerStore.ts:21, src/store/priceStore.ts:20, src/store/templatesStore.ts:27 | IndexedDB | page session, read once |
| O15 | Component state in `EditorWork` (`view`, `sheetStop`, `outOpen`, `findOpen`) and `SaveStatus` (`started`, `save`) | transient-ui / editor-session | src/ui/shell/EditorWork.tsx:228, src/ui/shell/SaveStatus.tsx:37 | no | while mounted |
| O16 | Module variables outside the store: plan and drag hit functions, `outLensOn`, held room scan, 3D section, render bridge, orbit state, drag ghost | transient-ui / rendering | src/ui/pieceDrag.ts:23, src/ui/CanvasEditor.tsx:470, src/ui/roomScanHold.ts:10, src/viewer/section.ts:22, src/viewer/renderBridge.ts:11, src/viewer/orbiting.ts:14, src/viewer/pieceDrag.ts:27 | no | page session |
| O17 | Object-URL caches for pictures; parsed 3D models | rendering | src/store/useImageUrls.ts:13, src/store/wallPictures.ts:17, src/persist/models.ts:98 | no (sources are IndexedDB rows) | ref-counted, or until forgotten |

## 2. Who reads and who writes

Read columns list the owners a component subscribes to through hooks; write columns list the actions it calls. The
counts are `useDesign(` hook calls per file (measured, grep). Line numbers point at the first read or write of each
kind (verified by reading).

| Component (file) | `useDesign` hook calls | Reads | Writes |
| --- | --- | --- | --- |
| `EditorWork` (src/ui/shell/EditorWork.tsx) | 13 | O1 narrow: product, name, whole `project` (src/ui/shell/EditorWork.tsx:202, src/ui/shell/EditorWork.tsx:204); O3 (src/ui/shell/EditorWork.tsx:206); O6 (src/ui/shell/EditorWork.tsx:75); O8 `mode`, `sheetAsk` (src/ui/shell/EditorWork.tsx:213, src/ui/shell/EditorWork.tsx:320); O9 (src/ui/shell/EditorWork.tsx:386); O10 (src/ui/shell/EditorWork.tsx:339); O11 (src/ui/shell/EditorWork.tsx:222); O12 look, canvas flag (src/ui/shell/EditorWork.tsx:80, src/ui/shell/EditorWork.tsx:235) | `setShowFronts`, `setExploded`, `setTab` (src/ui/shell/EditorWork.tsx:76, src/ui/shell/EditorWork.tsx:274); `useUi.setMode` (src/ui/shell/EditorWork.tsx:396); `requestFit` (src/ui/shell/EditorWork.tsx:79); own state O15 |
| `Inspector` and its panels (src/ui/Inspector.tsx) | 42 | whole `design` (src/ui/Inspector.tsx:157, src/ui/Inspector.tsx:241); `model` parts (src/ui/Inspector.tsx:288, src/ui/Inspector.tsx:400, src/ui/Inspector.tsx:497); O3 `selectedId` (src/ui/Inspector.tsx:136); `notice` (src/ui/Inspector.tsx:223); O8 pin, enter, focus look (src/ui/Inspector.tsx:141, src/ui/Inspector.tsx:558) | `select`, `resizePiece`, `updateSpace` (src/ui/Inspector.tsx:272, src/ui/Inspector.tsx:274, src/ui/Inspector.tsx:550); `useUi.pin`, `unpin`, `enter`, `setSettingsOpen`, `setMode` (src/ui/Inspector.tsx:554, src/ui/Inspector.tsx:287, src/ui/Inspector.tsx:334) |
| `Elevation` (src/ui/Elevation.tsx) | 9 | whole `model` and `design` (src/ui/Elevation.tsx:91, src/ui/Elevation.tsx:92); `selectedId`, `showFronts`, `tab` (src/ui/Elevation.tsx:93, src/ui/Elevation.tsx:104, src/ui/Elevation.tsx:314); O8 hover, pin, focus (src/ui/Elevation.tsx:98); O13 (src/ui/Elevation.tsx:315); O16 `outLensOn` (src/ui/Elevation.tsx:313) | `tapPiece`, `select`, `updateSpace`, `setTab` (src/ui/Elevation.tsx:94, src/ui/Elevation.tsx:202, src/ui/Elevation.tsx:347); `useUi.setHover`, `enter` (src/ui/Elevation.tsx:99, src/ui/Elevation.tsx:102) |
| `StructureTree` (src/ui/StructureTree.tsx) | 4 | product, `selectedId`, `model` (src/ui/StructureTree.tsx:28, src/ui/StructureTree.tsx:31); O8 `treeOpen` (src/ui/StructureTree.tsx:32) | `select` (src/ui/StructureTree.tsx:30); `setTreeOpen`, `openTree`, `setHover`, `exitEntered` (src/ui/StructureTree.tsx:33) |
| Canvas editor (src/ui/CanvasEditor.tsx) | 0 direct | O12 canvas flag (src/ui/CanvasEditor.tsx:384); owns `outLensOn` (src/ui/CanvasEditor.tsx:470) | `setOutLens` (src/ui/CanvasEditor.tsx:472) |
| Project plan and cards (src/ui/Project.tsx) | 75 | whole `project` in 10 components (for example src/ui/Project.tsx:120, src/ui/Project.tsx:690, src/ui/Project.tsx:949); `projectModel` (src/ui/Project.tsx:121); O3 (src/ui/Project.tsx:126); O5 (src/ui/Project.tsx:1316, src/ui/Project.tsx:1324); focused problem (src/ui/Project.tsx:1337); O10 (src/ui/Project.tsx:1346) | 38 distinct actions (measured by regex), for example through the cards; `keepSheetClosedOnce` (src/ui/Project.tsx:566); held scan O16 (src/ui/Project.tsx:2027) |
| Plan drawing (src/ui/RoomDrawings.tsx) | 38 | whole `project` (src/ui/RoomDrawings.tsx:180); O3 (src/ui/RoomDrawings.tsx:122); O5 (src/ui/RoomDrawings.tsx:151, src/ui/RoomDrawings.tsx:157); O12 clearances, snap, move alone (src/ui/RoomDrawings.tsx:169, src/ui/RoomDrawings.tsx:181, src/ui/RoomDrawings.tsx:182); O10 drag (src/ui/RoomDrawings.tsx:272); O17 wall pictures (src/ui/RoomDrawings.tsx:1140) | `tapItem`, `placeAt`, `addRoomCorner`, `moveItemBy` (src/ui/RoomDrawings.tsx:150, src/ui/RoomDrawings.tsx:152, src/ui/RoomDrawings.tsx:160, src/ui/RoomDrawings.tsx:167); registers the plan hit function (src/ui/RoomDrawings.tsx:280) |
| Selection card (src/ui/Selection.tsx) | 20 | `selectedItemIds`, whole `project` (src/ui/Selection.tsx:21, src/ui/Selection.tsx:22) | 12 selection actions (src/ui/Selection.tsx:23 to src/ui/Selection.tsx:34) |
| App bar (src/ui/shell/AppBar.tsx) | 16 | narrow selectors only: names, ids, can-undo, step names (src/ui/shell/AppBar.tsx:70, src/ui/shell/AppBar.tsx:189, src/ui/shell/AppBar.tsx:196); O8 `mode` (src/ui/shell/AppBar.tsx:34) | `rename`, `updateProject`, `backToProject` (src/ui/shell/AppBar.tsx:75, src/ui/shell/AppBar.tsx:88, src/ui/shell/AppBar.tsx:168); undo and redo through `getState()` (src/ui/shell/AppBar.tsx:201) |
| Keyboard shortcuts (src/ui/shell/useEditorShortcuts.ts) | 1 | `inProject` (src/ui/shell/useEditorShortcuts.ts:25) | `undo`, `redo`, selection actions through `getState()` (src/ui/shell/useEditorShortcuts.ts:17, src/ui/shell/useEditorShortcuts.ts:65) |
| Results (src/ui/Output.tsx) | 15 | O13 (src/ui/Output.tsx:38); `tab`, `resultsOpen`, `highlight` (src/ui/Output.tsx:31, src/ui/Output.tsx:34, src/ui/Output.tsx:108); whole `project` (src/ui/Output.tsx:106); O8 print state (src/ui/Output.tsx:154) | `setTab`, `setHighlight`, `setOwnedParts` (src/ui/Output.tsx:32, src/ui/Output.tsx:107, src/ui/Output.tsx:111); `useDesign.setState({ notice })` (src/ui/Output.tsx:132); `useProblem.show` (src/ui/Output.tsx:552) |
| History (src/ui/History.tsx) | 10 | whole `project`, `projectDirtyAt` (src/ui/History.tsx:34, src/ui/History.tsx:35); step names (src/ui/History.tsx:374); IndexedDB versions through `onSavedChange` (src/ui/History.tsx:271) | `jumpProject`, `openProject` (src/ui/History.tsx:376, src/ui/History.tsx:243) |
| Save status (src/ui/shell/SaveStatus.tsx) | 4 | whole `design`, whole `project`, O7 (src/ui/shell/SaveStatus.tsx:29 to src/ui/shell/SaveStatus.tsx:32) | `openProject`, `load` at start (src/ui/shell/SaveStatus.tsx:44, src/ui/shell/SaveStatus.tsx:54); `setState({ pristine })` (src/ui/shell/SaveStatus.tsx:60); IndexedDB writes (src/ui/shell/SaveStatus.tsx:76, src/ui/shell/SaveStatus.tsx:94) |
| 3D view shell (src/viewer/Viewer3D.tsx) | 18 | O13 (src/viewer/Viewer3D.tsx:88); `exploded`, `selectedItemIds`, `multiSelect` (src/viewer/Viewer3D.tsx:91, src/viewer/Viewer3D.tsx:117, src/viewer/Viewer3D.tsx:202); project parts by narrow selectors (src/viewer/Viewer3D.tsx:126, src/viewer/Viewer3D.tsx:233); O12 theme, look, snap, walls, clearances (src/viewer/Viewer3D.tsx:92, src/viewer/Viewer3D.tsx:204, src/viewer/Viewer3D.tsx:266); O16 section (src/viewer/Viewer3D.tsx:116) | `setMultiSelect`, `turnItem`, `turnModel` (src/viewer/Viewer3D.tsx:203, src/viewer/Viewer3D.tsx:219, src/viewer/Viewer3D.tsx:226) |
| 3D scene (src/viewer/ViewerScene.tsx) | 35 | whole `project` in at least 4 components (src/viewer/ViewerScene.tsx:389, src/viewer/ViewerScene.tsx:441, src/viewer/ViewerScene.tsx:827, src/viewer/ViewerScene.tsx:1225); `selectedItemIds` (src/viewer/ViewerScene.tsx:1439); O11 (src/viewer/ViewerScene.tsx:1339); O17 (src/viewer/ViewerScene.tsx:698, src/viewer/ViewerScene.tsx:971, src/viewer/ViewerScene.tsx:1450); focused problem (src/viewer/ViewerScene.tsx:1838) | `toggleItem`, `tapItem`, `tapPiece` called from the mesh click handler (src/viewer/ViewerScene.tsx:1591, src/viewer/ViewerScene.tsx:1592, src/viewer/ViewerScene.tsx:1593; the selector subscriptions that hand the two tap actions to the component are at src/viewer/ViewerScene.tsx:1436 and src/viewer/ViewerScene.tsx:1437; corrected after review pass 2); reports `setSeams`, `setLit` (src/viewer/ViewerScene.tsx:448, src/viewer/ViewerScene.tsx:1494); registers the stage and the capture (src/viewer/ViewerScene.tsx:515, src/viewer/ViewerScene.tsx:517) |
| 3D drags (src/viewer/pieceDrag.ts, heightDrag.ts, wallDrag.ts, modelResize.ts) | 0 hooks | `useDesign.getState()` during a gesture (src/viewer/pieceDrag.ts:133) | `setItemHeight`, `editRoomWall`, `updateProject` (src/viewer/heightDrag.ts:46, src/viewer/wallDrag.ts:101, src/viewer/modelResize.ts:45) |

The complete per-file list of fields read and actions called (measured by regex over `useDesign((s) => …)` and
`useDesign.getState().…`): 73 files outside `src/store` use `useDesign` (60 of them call the hook, 495 calls; the
other 13 use only `getState`, `setState` or `subscribe`; counted in review pass 4); the numbers above are a subset. The
regex does not see a selector that spans lines, so counts are lower bounds.

## 3. How state moves

Verified by reading.

### 3.1 Initialisation order

1. `src/langInit.ts` runs first: language from localStorage, dictionary load (src/langInit.ts:16, src/langInit.ts:29).
2. `src/main.tsx` imports the three theme modules, which read their localStorage values at module load, and
   applies them to the document (src/main.tsx:19, src/main.tsx:25).
3. After the dictionary, `src/main.tsx` imports the app (src/main.tsx:36). Importing it evaluates the store modules:
   `useDesign` is created with a placeholder piece and its model (src/store/designStore.ts:456), `useUi` reads the
   mode (src/store/uiStore.ts:112), `useAccount` reads the remembered account (src/store/accountStore.ts:76), the
   Dexie object is created (src/persist/db.ts:267), and every device toggle reads its key.
4. `App` effects: folder backup listener and change clock, the purge of Recently deleted, the account check
   (src/ui/App.tsx:97, src/ui/App.tsx:102, src/ui/App.tsx:117).
5. `SaveStatus`, mounted in the app bar on every page (src/ui/shell/AppBar.tsx:377), reopens the last project, else
   the last piece (src/ui/shell/SaveStatus.tsx:40, src/ui/shell/SaveStatus.tsx:50). Until that settles `started` is
   false and nothing is autosaved, so the placeholder never reaches storage (src/ui/shell/SaveStatus.tsx:37).
6. On first use: the fastener list (src/store/fastenerStore.ts:63), the price list (src/store/priceStore.ts:23), the
   templates (src/ui/Catalog.tsx:65), the 3D chunk (src/ui/shell/ViewerSlot.tsx:7).

Hydration is therefore asynchronous and owned by a component: between steps 3 and 5 the editor renders the
placeholder document.

### 3.2 One edit

1. A component calls an action (for example `updateSpace` from `Elevation`, src/ui/Elevation.tsx:202).
2. The action builds the next `Design` with a `src/core` function and calls `commit`
   (src/store/designStore.ts:150) or, for the project, `commitProject` (src/store/designStore.ts:310).
3. The pipeline applies locks, bindings, linked copies and prunes, stamps `updatedAt`, rebuilds the model, pushes
   the history and makes one `set` (src/store/designStore.ts:204, src/store/designStore.ts:389).
4. Zustand notifies every subscriber; each selector decides by identity whether its component renders.
5. `useView` derives the cut list once for all panels (src/store/useView.ts:129).
6. `SaveStatus` sees a new `dirtyAt` or `projectDirtyAt` and writes the row 400 ms later
   (src/ui/shell/SaveStatus.tsx:80, src/ui/shell/SaveStatus.tsx:97).
7. The write reports the row (src/persist/db.ts:276); the folder backup and, when signed in, the account sync follow
   after their own delays (src/persist/backup.ts:344, src/online/client.ts:356).

### 3.3 Undo and redo

The app bar and the keyboard call `undo`/`redo` in the piece editor and `undoProject`/`redoProject` in the project
(src/ui/shell/AppBar.tsx:201, src/ui/shell/useEditorShortcuts.ts:17). Which history applies is decided by
`!!s.project && !s.editingItemId` (src/ui/shell/AppBar.tsx:187). The History panel jumps several project steps
(src/ui/History.tsx:376). Details and risks: [modules/store.md](modules/store.md), finding ST-04.

### 3.4 Channels that bypass the stores

- Registered functions in module variables: the plan's hit function (src/ui/pieceDrag.ts:23), the 3D floor hit
  (src/store/pieceListStore.ts:36), the 3D stage and still capture (src/viewer/renderBridge.ts:11,
  src/viewer/renderBridge.ts:25). They connect the plan, the piece list and the 3D view without a store.
- A one-shot flag: `keepSheetClosedOnce` set by the plan and taken by `EditorWork`
  (src/ui/Project.tsx:566, src/store/uiStore.ts:188).
- Counter fields used as events: `sheetAsk.n`, `fitRequest`, `tapped` (src/store/uiStore.ts:153,
  src/store/viewStore.ts:24, src/store/problemStore.ts:26).
- Direct `useDesign.setState` from components (src/ui/Output.tsx:132, src/ui/ProjectSettings.tsx:39,
  src/ui/DefinitionLists.tsx:65, src/ui/shell/SaveStatus.tsx:60).

## 4. Findings for the editor

Full evidence is in [modules/store.md](modules/store.md) (ST ids) and
[modules/persist-online.md](modules/persist-online.md) (PO ids). In editor terms:

| Id | Kind | Statement | Label |
| --- | --- | --- | --- |
| ST-01 | duplicated state | The piece open in the piece editor or drilled in the project editor is a second copy of the project's embedded piece; three paths keep them equal (src/store/designStore.ts:204, src/store/designStore.ts:265, src/store/designStore.ts:292). | verified by reading |
| ST-02, ST-03 | derived stored | `model` and `projectModel` are stored and rebuilt at 16 call sites in `designStore.ts` (12 `buildModel(`, 4 `buildProjectModel(`; 17 in `src/store` with src/store/useView.ts:150; corrected in review pass 4 from "18"); some edits build a piece model two or three times (src/store/designStore.ts:176), and with a fastener edge typed the view builds every project piece on every edit (src/store/useView.ts:150). | measured count; builds per action calculated by reading (modules/store.md, ST-03); cost not measured by this audit (the repository's record N435, docs/backlog.md:489, was not re-run) |
| ST-04, ST-05 | history | Two histories, parallel name arrays, closure state outside the store, and an assistant preview that runs on the live store (src/store/assistantRun.ts:80). | verified by reading |
| ST-06, ST-07 | synchronisation | Autosave and hydration are effects of one component; a template edit clears the last-project pointer (src/ui/shell/SaveStatus.tsx:88). | verified by reading; consequence theoretical |
| ST-08 | over-broad subscription | 57 whole-`project` selectors in 30 files; `Project.tsx` alone has 10 components that take the whole project; every drag step re-renders them. | measured count; render cost not measured |
| ST-09 | conflicting ownership | Selection context is split: `selectedId` in `useDesign`, pin, enter and hover in `useUi`, validated after the fact by effects (src/store/useEntered.ts:20). Two notice channels. | verified by reading |
| ST-10 | unnecessary global state | None of the module toggles is harmful; `showFronts`, `exploded`, `tab` and `resultsOpen` are global in the document store although only the editor shell and the views read them (src/ui/shell/EditorWork.tsx:75, src/ui/Output.tsx:31). Moving them is optional. | verified by reading |

Stale derived values: none found by reading. Conflicting sources of truth found: ST-01 (two copies of a piece),
PO-01 (two records of the signed-in user), and the `mode` rule that a tap forces Compose from an effect
(src/ui/shell/EditorWork.tsx:396).

## 5. Ownership as it stands, for the stage 3 model

This is a description of today's boundaries, not a proposal for new stores (requirement 8).

- **Document and its history**: `useDesign` only. Contract today: all writes through `commit`/`commitProject`.
- **Derived data**: stored models in `useDesign`; everything else derived on read in `useView` and
  `useFocusedProblem`.
- **Editor session** (selection, gestures): mostly `useDesign`, partly `useUi` (pin, enter, hover), partly
  `useProblem`.
- **View and layout**: `useUi`, four flags in `useDesign`, component state in `EditorWork`.
- **Device preferences**: one module per preference in `src/store`, a few keys owned by UI files.
- **Persistence**: `SaveStatus` (open document), cache stores (lists), `src/persist` (everything else).
- **Rendering**: module variables in `src/viewer` and the URL and scene caches.

Options for stage 3 to weigh, each with "do nothing" as a valid outcome: (a) name the owner of each class in
`docs/architecture.md` and leave the code; (b) move pin, enter and hover next to `selectedId` so they change in one
`set`; (c) narrow the whole-`project` selectors in the plan and the 3D scene after measuring renders in a browser;
(d) move autosave out of the component into a store subscription with a page-hide flush. None of these needs a new
store. (d) changes when rows are written but not the Dexie schema; (b) and (c) change no saved shape.

## 6. Not found, not measured

- A React context other than `ViewOverride`, Zustand middleware, cross-tab synchronisation: not found in the repo.
- Render frequency per component, commit time, memory of the histories: not measured by this audit. For the commit
  time the repository holds an earlier record (docs/backlog.md:489, N435), quoted in modules/store.md ST-03, not re-run.
- The complete read/write list for the 73 files is not reproduced here; the per-component rows cover the editor's
  main files, and batch S2-C's component tree carries selectors per component.
