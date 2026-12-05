# Workflow catalogue (stage 2, batch S2-E)

Every user workflow found in the audited commit, traced as action → handler → state → domain → calculation → side effects → persistence → rendering → feedback, with its failure path and the issues seen on the way. One document per flow under `flows/`; the machine-readable copy is `data/workflow-catalog.json`.

Evidence labels used in every flow document: **verified by reading** (the cited lines were read in this audit), **verified by search** (a repository search, named in the text), **theoretical** (follows from the code but was not reproduced), **not measured** (no timing, render count or run was taken: this batch did not run the app, the tests or a browser). Nothing in this batch is "measured".

## Index

35 flows, all `confirmed`; 143 issues recorded.

| Id | Name | Status | Entry point | Document | Issues |
| --- | --- | --- | --- | --- | --- |
| `startup-reopen` | Start-up and reopening the last work | confirmed | `src/main.tsx:34` | [flows/flow-startup-reopen.md](flows/flow-startup-reopen.md) | 3 |
| `project-create-open` | Create, open and duplicate a project or piece | confirmed | `src/ui/shell/ProjectsPage.tsx:52` | [flows/flow-project-create-open.md](flows/flow-project-create-open.md) | 4 |
| `wizard-create` | Guided creation (New-piece wizard) | confirmed | `src/ui/App.tsx:82` | [flows/flow-wizard-create.md](flows/flow-wizard-create.md) | 6 |
| `dimension-change` | Change a dimension | confirmed | `src/ui/controls.tsx:21` | [flows/flow-dimension-change.md](flows/flow-dimension-change.md) | 6 |
| `space-edit` | Panel and space editing (divide, shelves, drawers, doors, handles) | confirmed | `src/ui/Inspector.tsx:539` | [flows/flow-space-edit.md](flows/flow-space-edit.md) | 6 |
| `material-select` | Material (board and edge band) selection | confirmed | `src/ui/MaterialDialog.tsx:85` | [flows/flow-material-select.md](flows/flow-material-select.md) | 5 |
| `hardware-config` | Hardware configuration (handles, hardware products) | confirmed | `src/ui/Inspector.tsx:853` | [flows/flow-hardware-config.md](flows/flow-hardware-config.md) | 3 |
| `drilling-config` | Drilling configuration (fastener edge distance to drilling positions) | confirmed | `src/ui/Fasteners.tsx:37` | [flows/flow-drilling-config.md](flows/flow-drilling-config.md) | 3 |
| `geometry-recalc` | Geometry recalculation (design to model to project model to derived views) | confirmed | `src/store/designStore.ts:150` | [flows/flow-geometry-recalc.md](flows/flow-geometry-recalc.md) | 6 |
| `selection` | Selection (front elevation, plan, 3D) | confirmed | `src/ui/Elevation.tsx:358` | [flows/flow-selection.md](flows/flow-selection.md) | 5 |
| `move-drag` | Manipulation: move mode, drags, turn, height (plan and 3D) | confirmed | `src/viewer/pieceDrag.ts:80` | [flows/flow-move-drag.md](flows/flow-move-drag.md) | 5 |
| `undo-redo` | Undo and redo (piece and project) | confirmed | `src/ui/shell/useEditorShortcuts.ts:30` | [flows/flow-undo-redo.md](flows/flow-undo-redo.md) | 5 |
| `validation` | Validation (model checks, document checks, feedback) | confirmed | `src/core/build.ts:22` | [flows/flow-validation.md](flows/flow-validation.md) | 5 |
| `autosave` | Persistence: autosave of the open design or project | confirmed | `src/ui/shell/SaveStatus.tsx:28` | [flows/flow-autosave.md](flows/flow-autosave.md) | 5 |
| `backup-restore` | Backup to a folder or zip, and restore | confirmed | `src/ui/SavedData.tsx:83` | [flows/flow-backup-restore.md](flows/flow-backup-restore.md) | 4 |
| `recently-deleted` | Delete, Recently deleted, restore, delete forever | confirmed | `src/ui/shell/ProjectsPage.tsx:150` | [flows/flow-recently-deleted.md](flows/flow-recently-deleted.md) | 3 |
| `import-file` | Import a design or project file | confirmed | `src/ui/shell/importFile.ts:26` | [flows/flow-import-file.md](flows/flow-import-file.md) | 5 |
| `export-files` | Export files (design/project JSON, front SVG, Fusion script, review pack) | confirmed | `src/ui/shell/MoreMenu.tsx:192` | [flows/flow-export-files.md](flows/flow-export-files.md) | 5 |
| `export-csv-print` | Cut-list CSV and printing | confirmed | `src/ui/Output.tsx:163` | [flows/flow-export-csv-print.md](flows/flow-export-csv-print.md) | 3 |
| `share-code` | Share by code or link fragment (offline) | confirmed | `src/ui/ShareCode.tsx:30` | [flows/flow-share-code.md](flows/flow-share-code.md) | 2 |
| `account-sync` | Account sign-in and sync (opt-in, online) | confirmed | `src/store/accountActions.ts:38` | [flows/flow-account-sync.md](flows/flow-account-sync.md) | 6 |
| `share-link` | Share link through the backend (opt-in, online) | confirmed | `src/ui/Share.tsx:14` | [flows/flow-share-link.md](flows/flow-share-link.md) | 3 |
| `assistant` | Assistant (opt-in, signed in, through the backend) | confirmed | `src/ui/shell/MoreMenu.tsx:316` | [flows/flow-assistant.md](flows/flow-assistant.md) | 5 |
| `view-3d` | Visualization and rendering (front elevation and the lazy 3D view) | confirmed | `src/ui/shell/EditorWork.tsx:550` | [flows/flow-view-3d.md](flows/flow-view-3d.md) | 5 |
| `model-3d` | Imported 3D models (GLB in, GLB and USDZ out) | confirmed | `src/ui/Models3D.tsx:378` | [flows/flow-model-3d.md](flows/flow-model-3d.md) | 3 |
| `ar` | AR view (WebXR) | confirmed | `src/viewer/ViewerScene.tsx:208` | [flows/flow-ar.md](flows/flow-ar.md) | 2 |
| `render` | Rendered picture (path tracing) | confirmed | `src/ui/RenderDialog.tsx:73` | [flows/flow-render.md](flows/flow-render.md) | 2 |
| `catalog-insert` | Catalog insert (a catalog or saved piece into a design or project) | confirmed | `src/ui/CatalogPage.tsx:166` | [flows/flow-catalog-insert.md](flows/flow-catalog-insert.md) | 4 |
| `room-walls` | Room and walls (draw, edit, presets) | confirmed | `src/ui/Project.tsx:1726` | [flows/flow-room-walls.md](flows/flow-room-walls.md) | 3 |
| `room-wall-fill` | Fill a wall or a room with suggested pieces | confirmed | `src/ui/WallFill.tsx:197` | [flows/flow-room-wall-fill.md](flows/flow-room-wall-fill.md) | 3 |
| `project-templates` | Project templates and piece templates | confirmed | `src/ui/ProjectTemplates.tsx:118` | [flows/flow-project-templates.md](flows/flow-project-templates.md) | 3 |
| `cutlist-nesting` | Cut list, sheet layouts (nesting) and the stand-alone optimizer | confirmed | `src/store/useView.ts:199` | [flows/flow-cutlist-nesting.md](flows/flow-cutlist-nesting.md) | 6 |
| `shopping-prices` | Shopping list, prices and the estimate | confirmed | `src/ui/Shopping.tsx:108` | [flows/flow-shopping-prices.md](flows/flow-shopping-prices.md) | 3 |
| `language-switch` | Language switch (app language and print language) | confirmed | `src/ui/shell/LanguageMenu.tsx:21` | [flows/flow-language-switch.md](flows/flow-language-switch.md) | 3 |
| `project-versions` | Project versions (History panel: save, restore, delete) | confirmed | `src/ui/History.tsx:123` | [flows/flow-project-versions.md](flows/flow-project-versions.md) | 3 |

## Requirement 7 candidates

Each candidate of requirement 7 is confirmed. Parts of a candidate that the repository does not show are listed in the last column; they are recorded here and inside the flow documents only, not as separate entries of `data/workflow-catalog.json` (every JSON entry is a confirmed flow).

| Candidate | Flow documents | Not found in the repo |
| --- | --- | --- |
| Project creation / loading | [startup-reopen](flows/flow-startup-reopen.md), [project-create-open](flows/flow-project-create-open.md), [project-templates](flows/flow-project-templates.md) | — |
| Furniture creation | [wizard-create](flows/flow-wizard-create.md), [catalog-insert](flows/flow-catalog-insert.md), [room-wall-fill](flows/flow-room-wall-fill.md) | — |
| Guided configuration | [wizard-create](flows/flow-wizard-create.md) | — |
| Dimension changes | [dimension-change](flows/flow-dimension-change.md) | — |
| Material selection | [material-select](flows/flow-material-select.md) | — |
| Panel editing | [space-edit](flows/flow-space-edit.md), [material-select](flows/flow-material-select.md) (per-part board) | A free-form editor for a single panel (size or position of one board edited directly): not found in the repo. Panels are generated from spaces and parameters. |
| Hardware configuration | [hardware-config](flows/flow-hardware-config.md) | — |
| Drilling configuration | [drilling-config](flows/flow-drilling-config.md) | An editor for drilling diameter, depth or pattern: not found in the repo. Only fastener count and edge distance are set. |
| Geometry recalculation | [geometry-recalc](flows/flow-geometry-recalc.md) | — |
| Selection and manipulation | [selection](flows/flow-selection.md), [move-drag](flows/flow-move-drag.md) | — |
| Undo / redo | [undo-redo](flows/flow-undo-redo.md) | — |
| Validation | [validation](flows/flow-validation.md) | — |
| Persistence | [autosave](flows/flow-autosave.md), [backup-restore](flows/flow-backup-restore.md), [recently-deleted](flows/flow-recently-deleted.md), [project-versions](flows/flow-project-versions.md) | — |
| Import / export | [import-file](flows/flow-import-file.md), [export-files](flows/flow-export-files.md), [export-csv-print](flows/flow-export-csv-print.md), [share-code](flows/flow-share-code.md), [model-3d](flows/flow-model-3d.md) | — |
| Visualization / rendering | [view-3d](flows/flow-view-3d.md), [ar](flows/flow-ar.md), [render](flows/flow-render.md) | — |
| Added: room and walls | [room-walls](flows/flow-room-walls.md) | — |
| Added: cut list and nesting | [cutlist-nesting](flows/flow-cutlist-nesting.md) | — |
| Added: shopping and prices | [shopping-prices](flows/flow-shopping-prices.md) | — |
| Added: language | [language-switch](flows/flow-language-switch.md) | — |
| Added: account, sync, share link | [account-sync](flows/flow-account-sync.md), [share-link](flows/flow-share-link.md) | Sync of projects: not found in the repo (`src/core/sync.ts:16`). |
| Added: assistant | [assistant](flows/flow-assistant.md) | — |

## Cross-flow observations

All statements below are verified by reading unless a label says otherwise. None is measured.

### 1. One commit path, many rebuilds

Every editing flow ends in `commit` (`src/store/designStore.ts:150`) or `commitProject` (`src/store/designStore.ts:310`). `buildModel` has no cache (`src/core/build.ts:22`). The commit itself calls it once (`src/store/designStore.ts:184`). The other callers on the edit path are conditional, and the conditions decide how many builds an edit makes (corrected in review pass 4, which found three of them missing here): the size-lock check builds only when the changed piece has locked axes or carries a locked piece (`src/core/sizeLock.ts:81`, reached from `src/core/sizeLock.ts:105` and `src/core/sizeLock.ts:116`); the stagger refresh only for pieces with staggered rows (`src/store/designStore.ts:126`, `src/store/designStore.ts:176`); `drillView` only when the project commit changed the drilled piece again (`src/store/designStore.ts:297`, `src/store/designStore.ts:300`); piece placement only for a piece whose item object is new, because `placeItem` is cached per item (`src/core/projectPlace.ts:197`, `src/core/projectPlace.ts:212`); and the derived view, once a fastener edge distance is typed, for **every** piece on every project edit with no cache (`src/store/useView.ts:148`, `src/store/useView.ts:150`). That last one is the per-edit build count that grows with the number of pieces: the item-cached engine rebuilds what changed, `makeView` rebuilds everything. The material dialog builds when its part list is made (`src/ui/MaterialDialog.tsx:65`), outside the commit. `commitProject` makes up to 19 function calls on the project before the engine runs (`src/store/designStore.ts:321` to `src/store/designStore.ts:356`; 16 return a project, 3 are checks; the numbered list is in [modules/store.md](modules/store.md#commitproject-passes)); a lock refusal returns before the last fifteen. One gesture runs the whole path per pointer step: the wall drag of the 3D view commits on every changed 10 mm step (`src/viewer/wallDrag.ts:101`). The count of builds per action was calculated by reading (the table is in [modules/store.md](modules/store.md), ST-03). The cost was not measured by this audit; the repository records an earlier measurement of one such edit, not re-run here: `docs/backlog.md:489` (N435, 2026-11-27), "commit 12.6-18.5 ms plus 1.2-1.6 ms per mounted `useView()`" for one move in a 60-piece project, over the user's 10 ms threshold of that row (harness: `tests/project-edit-time.test.ts:26`). Flows: [geometry-recalc](flows/flow-geometry-recalc.md), [dimension-change](flows/flow-dimension-change.md), [hardware-config](flows/flow-hardware-config.md).

### 2. Nesting runs for the estimate, after each settled change of the derived view

`useEstimate` calls `useNesting(true)` unconditionally (`src/ui/useEstimate.ts:51`), and one estimate chip is mounted in the editor: the bar's chip when the screen is not a phone (`src/ui/shell/AppBar.tsx:379`), the compact chip on a phone (`src/ui/shell/EditorWork.tsx:588`, `src/ui/shell/EditorWork.tsx:590`). The two exclude each other by the same media query (`src/ui/shell/AppBar.tsx:294`, `src/ui/shell/EditorWork.tsx:215`), so the chip is one hook instance, not two (corrected in review pass 4). What a run is, by reading: the effect waits 250 ms after the last change of the view and a newer change cancels a waiting run (`src/ui/useNesting.ts:54`, `src/ui/useNesting.ts:55`), so a burst of edits gives one run; nothing runs while the view has an error (`src/ui/useNesting.ts:27`); the layout itself runs in a Web Worker (`packages/nesting/src/client.ts:8`), one per hook instance (`src/ui/useNesting.ts:22`). A second, third or fourth worker runs the same jobs only while the Sheets tab (`src/ui/Sheets.tsx:19`), the Shopping tab (`src/ui/Shopping.tsx:108`) or the client print sheet (`src/ui/PrintClient.tsx:24`) is mounted beside the chip. On the main thread per run: `view.jobs()` builds the jobs inside the timeout (`src/ui/useNesting.ts:29`); the state goes to `running` and then to `done` (`src/ui/useNesting.ts:32`, `src/ui/useNesting.ts:35`), each a re-render of the consumer; and when the sheet counts arrive the shopping list and the estimate are made again (`src/ui/useEstimate.ts:93`, `src/ui/useEstimate.ts:110`), a second derived pass per settled edit. Where a worker cannot be made, the whole layout runs on the main thread (`src/ui/useNesting.ts:49`). None of this was timed or counted in a run. The hook's comment still describes the earlier rule, "while the Sheets tab is open" (`src/ui/useNesting.ts:16`). Flow: [cutlist-nesting](flows/flow-cutlist-nesting.md).

### 3. Persistence is orchestrated by UI components

The only code that saves the open document is two effects in a status badge (`src/ui/shell/SaveStatus.tsx:66`, `src/ui/shell/SaveStatus.tsx:86`), which also performs the start-up reopen (`src/ui/shell/SaveStatus.tsx:38`). No flush runs when the page is hidden (search: only `src/ui/Gaps.tsx:110` listens to `pagehide`). The change clock, a persistence listener, lives in `src/ui/SavedData.tsx:53`. "New project → save → open" is written in at least seven places (`src/ui/shell/ProjectsPage.tsx:119`, `src/ui/shell/ProjectsPage.tsx:165`, `src/ui/Dialogs.tsx:104`, `src/ui/Dialogs.tsx:237`, `src/ui/WallFill.tsx:199`, `src/ui/RoomFill.tsx:393`, `src/ui/ProjectTemplates.tsx:404`), and "new id → save → load" for a design in three (`src/ui/shell/importFile.ts:105`, `src/ui/ShareDialogs.tsx:216`, `src/ui/wizardParts.tsx:751`). A design created or imported this way is written twice, because `load` leaves `pristine` false (`src/store/designStore.ts:504`). Flows: [autosave](flows/flow-autosave.md), [startup-reopen](flows/flow-startup-reopen.md), [project-create-open](flows/flow-project-create-open.md), [import-file](flows/flow-import-file.md).

### 4. Feedback has no single channel

A store refusal is a translated sentence in `useDesign.notice` (`src/store/designStore.ts:162`), rendered in three places only (`src/ui/Inspector.tsx:223`, `src/ui/RoomDrawings.tsx:173`, `src/viewer/ViewerScene.tsx:1985`); the Inspector recognises a lock refusal by matching that sentence with a regular expression (`src/ui/Inspector.tsx:201`). The app-wide notice is a different store and shape (`src/ui/App.tsx:41`). Many actions drop the commit's result (`src/store/designStore.ts:583`, `src/store/designStore.ts:1169`, `src/store/designStore.ts:1303`), and `placeAt` drops a refusal without any message (`src/store/designRoomActions.ts:45`). Ten project actions repeat the same refuse-notice-commit shape (first at `src/store/designStore.ts:604`). Flows: [validation](flows/flow-validation.md), [move-drag](flows/flow-move-drag.md), [dimension-change](flows/flow-dimension-change.md).

### 5. Duplicated validation and gates

The "errors block export" gate is written out in six UI files (`src/ui/Output.tsx:138`, `src/ui/Shopping.tsx:197`, `src/ui/Assembly.tsx:188`, `src/ui/shell/MoreMenu.tsx:59`, `src/ui/useNesting.ts:24`, `src/ui/ShareDialogs.tsx:282`) while the core helper `hasErrors` (`src/core/build.ts:276`) has no caller in `src/` or `packages/` (verified by search); the copies are not identical (`MoreMenu` tests the piece model only). The lock rule is checked in the field, in `commit` and in `commitProject` (`src/ui/DimensionField.tsx:19`, `src/store/designStore.ts:159`, `src/store/designStore.ts:327`). A drop in 3D is computed and checked in the viewer and again in the store (`src/viewer/pieceDrag.ts:141`, `src/store/designStore.ts:631`).

### 6. Catch-all error handling that hides the cause

`importDocument` reports any exception after validation as a storage failure (`src/ui/shell/importFile.ts:117`); the assistant reports any exception as a connection problem (`src/store/assistantStore.ts:131`); sync decides "offline" by matching error text, including a translated sentence (`src/online/client.ts:318`, `src/online/client.ts:319`); AR has one message for every start failure (`src/viewer/AR.tsx:571`). A failed reopen at start is silent ([startup-reopen](flows/flow-startup-reopen.md)), and a failed Russian dictionary load is an unhandled rejection that leaves an empty page (`src/main.tsx:43`, `packages/i18n/src/index.ts:56`; theoretical, not reproduced).

### 7. More than one store update per user action

The store states one `set` per edit (`src/store/designStore.ts:203`), but piece undo (`src/store/designStore.ts:1350`, `src/store/designStore.ts:1359`), `selectItem` (`src/store/designStore.ts:865`, `src/store/designStore.ts:868`), `addPiece` (`src/store/designStore.ts:583`, `src/store/designStore.ts:584`), `insertTemplate` (`src/store/designStore.ts:1096` to `src/store/designStore.ts:1098`) and `finishDrawRoom` (`src/store/designRoomActions.ts:76`, `src/store/designRoomActions.ts:77`) each make two or more, so subscribers see intermediate states; `src/viewer/ViewerScene.tsx:391` guards for one of them. The assistant preview goes further: it runs a whole plan on the live store and then restores the state (`src/store/assistantRun.ts:63`, `src/store/assistantRun.ts:80`).

### 8. Module-level state as the glue between layers

The viewer publishes its scene, capture function and rendering flag through module variables (`src/viewer/renderBridge.ts:15`, `src/viewer/renderBridge.ts:26`, `src/viewer/renderBridge.ts:38`), so GLB export, AR, the render dialog and the client print sheet work only while the 3D view is mounted (`src/viewer/exportScene.ts:15`). The same pattern holds sync state (`src/online/client.ts:193`), backup state (`src/persist/backup.ts:228`), the piece-editor session base (`src/store/designStore.ts:277`) and the wizard's board list set during render (`src/ui/wizardParts.tsx:702`). Each makes the flow harder to test in isolation.

### 9. Unnecessary rendering (theoretical, not measured)

Components that select whole objects re-render on every commit: `src/ui/shell/MoreMenu.tsx:54`, `src/ui/shell/EditorWork.tsx:204`, `src/ui/shell/SaveStatus.tsx:29`. `Panels` holds about twenty subscriptions and maps every mesh in one component (`src/viewer/ViewerScene.tsx:1413`, `src/viewer/ViewerScene.tsx:1530`). Derived views are computed inside the first `useView()` render after an edit (`src/store/useView.ts:132`); that is a fact of the code, only its duration is unknown. Nothing on the edit path defers work: `useDeferredValue` is used once in `src` (`src/ui/wizardParts.tsx:546`) and `startTransition` nowhere (searched in review pass 4). No render count was taken; these are candidates for measurement, not findings of slowness.

### 10. Online flows

Sync covers designs, templates and pictures, not projects (`src/core/sync.ts:16`). A round reads and hashes the local library twice and lists remote records twice (`src/online/client.ts:222`, `src/online/client.ts:223`, `src/online/client.ts:332`, `src/online/client.ts:347`), and a pull triggers the next round through the saved-change bus (`src/online/client.ts:175`, `src/online/client.ts:363`). No saved-change listener reloads the open editor document (listeners: `src/ui/History.tsx:271`, `src/ui/SavedData.tsx:54`, `src/persist/backup.ts:345`, `src/online/client.ts:363`), so a pulled copy of the open design can be overwritten by the next autosave (theoretical, not reproduced). No network request was made in this audit.

### 11. Circular update mechanisms (added after review pass 2)

Requirement 7 asks for circular updates. **Verdict: no unbounded update loop was found by reading; every candidate
below stops after one extra step, at a guard that is cited.** Nothing was run, so "stops" is a reading of the code
(theoretical for the run-time count of renders and rounds). The search was the candidates the flows and review pass 2
name, plus `git grep -n "\.subscribe(" -- src` (one store subscriber, below); it was not an exhaustive read of every
effect that writes a store.

| # | Candidate | The cycle it could form | Can it loop? | The guard that stops it |
| --- | --- | --- | --- | --- |
| 1 | The entered-space effect (`src/store/useEntered.ts:20`) | render → effect calls `exitEntered` → `useUi` changes → render | No. One extra render | The effect acts only while `enteredId` is set and not valid (`src/store/useEntered.ts:21`); after `exitEntered` it is `null`, and the action returns the same state when already `null` (`src/store/uiStore.ts:178`, `src/store/uiStore.ts:179`) |
| 2 | The pin effect (`src/ui/Inspector.tsx:145`) | render → effect calls `unpin` → `useUi` changes → render | No. One extra render | `if (pinnedId && !valid)` (`src/ui/Inspector.tsx:146`); `unpin` clears `pinnedId` and returns the same state when already `null` (`src/store/uiStore.ts:174`) |
| 3 | State set during render for the sheet request (`src/ui/shell/EditorWork.tsx:322`) | render → `setLastAsk`, `setSheetStop` → render | No. One immediate re-render | The compare `sheetAsk !== lastAsk`; `setLastAsk(sheetAsk)` is the first statement of the branch (`src/ui/shell/EditorWork.tsx:322`, `src/ui/shell/EditorWork.tsx:323`) |
| 4 | State set during render for tap mode, selection and the tapped problem (`src/ui/shell/EditorWork.tsx:362`, `src/ui/shell/EditorWork.tsx:370`, `src/ui/shell/EditorWork.tsx:388`) | render → `setLast…` and a sheet or view change → render | No. One immediate re-render each | Each branch starts by storing the new value (`src/ui/shell/EditorWork.tsx:363`, `src/ui/shell/EditorWork.tsx:371`, `src/ui/shell/EditorWork.tsx:389`). Not a loop but a side effect in render: the branch at line 370 reads and clears a module flag (`src/ui/shell/EditorWork.tsx:373`, `src/store/uiStore.ts:188`), so a render that runs twice sees the flag only the first time (theoretical; `StrictMode` is on at `src/main.tsx:38`; not run) |
| 5 | The same pattern in the number field (`src/ui/controls.tsx:59`) | render → `setSeen`, `setText` → render | No. One immediate re-render | `if (seen !== value)` then `setSeen(value)` (`src/ui/controls.tsx:59`, `src/ui/controls.tsx:60`) |
| 6 | The sync pull (`src/online/client.ts:260`) | pull → `saveDesign` (`src/online/client.ts:175`) → saved-change bus → listener schedules the next round (`src/online/client.ts:363`) → pull | No, by reading: one extra round about 3 s later, which finds nothing to do. Theoretical: not run, no network request was made | After the pull the link holds the remote revision and the hash of what was stored (`src/online/client.ts:262` to `src/online/client.ts:265`), so the next plan sees neither side changed and emits no action (`src/core/sync.ts:91` to `src/core/sync.ts:95`). If the stored hash differed from the hash of the row as read back, the next round would be an upload, which writes no local row and so emits nothing (`src/online/client.ts:247` to `src/online/client.ts:257`). The conflict branch sets `again` for one more round (`src/online/client.ts:258`); its end was not traced |
| 7 | Autosave → saved-change bus → listeners | save → listener → store write → save | No | No saved-change listener writes the open document: the four listeners are the backup, the change clock, the History list and sync (`src/persist/backup.ts:345`, `src/ui/SavedData.tsx:54`, `src/ui/History.tsx:271`, `src/online/client.ts:363`). The cost of that is observation 10: a pulled copy of the open design is not loaded |
| 8 | The store subscriber of Keep proportions (`src/store/keepProportions.ts:13`) | store change → subscriber → store change | No | The subscriber writes a module variable and notifies its own listeners (`src/store/keepProportions.ts:15`, `src/store/keepProportions.ts:16`); it calls no store action |
| 9 | Back closes the card (`src/ui/shell/useCardHistory.ts:27`) | card closes → `history.back()` → `popstate` → close | No, by its own design notes; the `popstate` handler was not read line by line | `pendingBack` marks the app's own back so its `popstate` is not read as a Back (`src/ui/shell/useCardHistory.ts:36`, `src/ui/shell/useCardHistory.ts:37`) |

Two-way dependencies that are not update loops but are kept in step by hand: the open piece held in both `design` and
the project's embedded copy ([geometry-recalc](flows/flow-geometry-recalc.md) issue 3), and `useUi` state validated
against `useDesign` state in candidates 1 and 2.

## Limits of this batch

- Nothing was executed: no app run, no test run, no browser, no network. Render counts, timings, worker counts and failure reproductions are not measured.
- Depth is uneven by design: the editor-critical flows (dimension change, space edit, selection, move, undo, recalculation, validation, autosave) were read line by line through the store; AR, the path-traced render, the wall and room fill engines, and the backend function were read at their entry points and error paths only.
- Callers of `editRoomWall`, the Account dialog's presentation of sync state, and the list of assistant actions with side effects outside the store were not traced.
- Line numbers refer to the audited commit in `data/baseline.json`.
