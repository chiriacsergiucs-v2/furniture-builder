# Current architecture, reconstructed (batch S2-H)

Baseline: commit `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Every `path:line` below is valid for that commit.

This document reconciles the stage 1 batch documents into one description of the architecture as it is, not as the
project guide describes it. It links to the batch documents instead of repeating them. It proposes nothing.

How to read the labels:

- **measured**: a number produced by a stage 1 script and stored under [data/](data), or counted in this batch with
  `git grep` or `wc -l` at the baseline.
- **verified by reading**: the cited lines were read at the baseline in this batch.
- **theoretical**: a conclusion about run-time behaviour drawn from the code. Nothing in this audit ran the app, so no
  render count, timing or ordering claim is observed.
- **from `<document>`**: taken from a batch document and not re-read in this batch.

The diagrams are in [diagrams/current](diagrams/current) and are listed in [diagrams/index.json](diagrams/index.json).

## 1. Application entry points

Diagram: [system-architecture](diagrams/current/system-architecture.mmd),
[sequence-startup-reopen](diagrams/current/sequence-startup-reopen.mmd). Detail:
[flows/flow-startup-reopen.md](flows/flow-startup-reopen.md), [modules/ui.md](modules/ui.md).

There is one browser entry and one backend entry (verified by reading).

- `src/main.tsx:3` imports `src/langInit.ts` before every other module, because translated text is read at module
  load. `src/langInit.ts:10` and `src/langInit.ts:26` read the stored language and start loading the table.
- `src/main.tsx:17` imports the one stylesheet. `src/main.tsx:25` to `src/main.tsx:28` apply the theme, the theme
  variables and colours and install cut titles, all at module load and before React exists.
- `src/main.tsx:34` defines `start`, which awaits `langReady` (`src/main.tsx:35`) and then imports `./ui/App`
  dynamically (`src/main.tsx:36`). `src/main.tsx:43` calls it. So the app shell is a second chunk by design.
- `src/main.tsx:46` registers the service worker. The update toast is built by hand from DOM calls at
  `src/main.tsx:48` to `src/main.tsx:61`, outside React and outside `t()` handling of the rest of the UI.
- `src/ui/App.tsx:69` is the React root component. Its effects start the folder backup and the change clock
  (`src/ui/App.tsx:96`, `src/ui/App.tsx:97`), purge old deleted rows (`src/ui/App.tsx:101`) and initialise the account
  (`src/ui/App.tsx:116`).
- The backend entry is the edge function `supabase/functions/assistant/index.ts:89`. It is deployed by
  `.github/workflows/deploy-assistant.yml:26`, not by the Pages deploy.
- Other executable entries are tools, not the product: `tools/regress.mjs:1`, the 101 browser scripts under `tools/`
  (measured, from [testing-audit.md](testing-audit.md)), and the Python scripts in `scripts/`.

Start-up side effects that happen at import, before any component mounts (verified by reading): the Dexie instance is
created (`src/persist/db.ts:267`); `useDesign` is created with a placeholder design built from the first template
(`src/store/designStore.ts:456`) and its model (`src/store/designStore.ts:459`); `src/store/keepProportions.ts:13`
subscribes to `useDesign`; `src/ui/CanvasEditor.tsx:392` registers a `matchMedia` listener.

## 2. Routing and navigation

Detail: [modules/ui.md](modules/ui.md), [editor-architecture.md](editor-architecture.md).

No router library is in the repository (verified by reading; `package.json` has none). Navigation is four separate
mechanisms that do not know about each other:

1. **Page by URL hash.** `src/ui/shell/usePage.ts:3` lists six pages, `src/ui/shell/usePage.ts:5` parses the hash,
   `src/ui/shell/usePage.ts:20` listens to `hashchange` and `src/ui/shell/usePage.ts:25` writes it.
2. **Other hash forms** read by their own code: the share link at `src/ui/Share.tsx:24` and the share code at
   `src/ui/ShareCode.tsx:208`.
3. **History entries for the canvas card.** `src/ui/shell/useCardHistory.ts:15` pushes a state and
   `src/ui/shell/useCardHistory.ts:65` listens to `popstate`, so Back closes the card.
4. **In-editor navigation held in stores**, not in the URL: project or piece (`src/ui/shell/EditorWork.tsx:210`),
   mode (`src/ui/shell/EditorWork.tsx:213`), drill and edit targets (`src/store/designStore.ts:292`,
   `src/store/designStore.ts:1004`, `src/store/designStore.ts:1033`), and dialogs as one union in
   `src/ui/App.tsx:71`.

Consequence (verified by reading): the editor is always mounted and only hidden when another page shows
(`src/ui/App.tsx:157`, `src/ui/shell/EditorWork.tsx:449`). A reload restores the page from the hash and the last
document from localStorage pointers (`src/persist/db.ts:839` to `src/persist/db.ts:841`), but not the mode, drill
level, selection or open dialog.

## 3. Feature boundaries

Diagrams: [module-hierarchy](diagrams/current/module-hierarchy.mmd),
[feature-dependencies](diagrams/current/feature-dependencies.mmd). Detail:
[dependency-analysis.md](dependency-analysis.md), [modules/ui.md](modules/ui.md).

The repository has **layer** boundaries and no **feature** boundaries (measured, from
[dependency-analysis.md](dependency-analysis.md)):

- Layers are directories: `src/core` 148 files, `src/ui` 113, `src/store` 41, `src/viewer` 22, `src/persist` 9,
  `src/online` 7, `src/shared` 2, plus `packages/i18n` and `packages/nesting`.
- `src/core` is flat: 122 of its 148 files sit directly in the directory. `src/ui` is flat except `shell/` and
  `info/`.
- Features exist only as file-name groups. The stage 1 feature graph, drawn in
  [feature-dependencies](diagrams/current/feature-dependencies.mmd), has eight mutual feature pairs, among them
  editor and elevation, editor and project, project and room, project and settings, and catalog and projects.
- The workspace packages are the only units with an enforced public surface (`tests/core-boundary.test.ts:42`,
  `tests/core-boundary.test.ts:64`, `tests/core-boundary.test.ts:181`).

## 4. Domain models

Diagram: [domain-model](diagrams/current/domain-model.mmd). Detail: [modules/core.md](modules/core.md).

Two saved document types and two derived model types (verified by reading):

- `Design` (`src/core/designTypes.ts:73`), schema version 15 (`src/core/design.ts:63`). It holds one `Product`
  (`src/core/productTypes.ts:401`), a union by kind. Cabinet kinds carry `CabinetParams`
  (`src/core/productTypes.ts:142`) with a recursive `Space` tree (`src/core/productTypes.ts:124`). Materials are in
  `src/core/materialTypes.ts:4`. Optional catalog data is `CatalogMeta` (`src/core/designTypes.ts:29`).
- `Project` (`src/core/projectDoc.ts:385`), schema version 23 (`src/core/projectDoc.ts:307`). Each `ProjectItem`
  (`src/core/projectDoc.ts:35`) **embeds a whole `Design`** (`src/core/projectDoc.ts:37`). A project also has a `Room`
  (`src/core/room.ts:48`) and imported `ModelItem` entries (`src/core/model3d.ts:28`).
- `FurnitureModel` (`src/core/modelTypes.ts:173`) is derived from a design by `buildModel` (`src/core/build.ts:22`).
  It holds `Panel` (`src/core/modelTypes.ts:49`), `SpaceOpening` (`src/core/modelTypes.ts:160`), `HardwareItem`
  (`src/core/modelTypes.ts:144`) and diagnostics whose codes are in `src/core/diagnosticCodes.ts:5`. Geometry is the
  integer `Box` (`src/core/kernelTypes.ts:16`) in `Mm` (`src/core/kernelTypes.ts:11`).
- The project model is derived by `buildProjectModel` (`src/core/projectModel.ts:42`) from `PlacedPiece` values
  (`src/core/projectPlace.ts:74`) made by `placeItem` (`src/core/projectPlace.ts:197`).

Two names are used twice with different meanings (verified by reading): `Room` is both the project room
(`src/core/room.ts:48`) and a catalog room category (`src/core/designTypes.ts:15`).

The type file `src/core/projectDoc.ts` imports types from files that import it back (`src/core/projectDoc.ts:9`,
`src/core/projectDoc.ts:11`). This is what merges the three value cycles into one 16-file component when type imports
are counted (measured, [dependency-analysis.md](dependency-analysis.md)).

## 5. Application services

Detail: [modules/store.md](modules/store.md), [workflow-catalog.md](workflow-catalog.md).

There is no service layer by name. Its role is split over three places (verified by reading):

1. **Store actions are the use cases.** `State` in `src/store/designState.ts:61` declares 36 fields and about 150
   actions on one store. The two pipelines every edit goes through are `commit` (`src/store/designStore.ts:150`) and
   `commitProject` (`src/store/designStore.ts:310`).
2. **Facade modules in `src/store`** that hold no state: `src/store/libraryStore.ts:84` is one of about 44 one-line
   pass-throughs to persistence, and `src/store/assistantRun.ts:80` replaces `useDesign` state directly while it runs
   assistant steps.
3. **Components that orchestrate.** Start-up reopen and autosave live in a React component
   (`src/ui/shell/SaveStatus.tsx:38`, `src/ui/shell/SaveStatus.tsx:66`, `src/ui/shell/SaveStatus.tsx:86`); file import
   lives in `src/ui/shell/importFile.ts:26`; wizard commit lives in `src/ui/wizardParts.tsx:751`.

So "who saves" is answered by a component mounted in the top bar (`src/ui/shell/AppBar.tsx:377`), not by the store or
the persistence layer.

## 6. State management

Diagram: [editor-state-ownership](diagrams/current/editor-state-ownership.mmd). Detail:
[editor-state-map.md](editor-state-map.md), [modules/store.md](modules/store.md).

- **Eleven Zustand stores** (measured in this batch, `create<` calls): `src/store/designStore.ts:140`,
  `src/store/uiStore.ts:111`, `src/store/accountStore.ts:74`, `src/store/assistantStore.ts:63`,
  `src/store/confirmStore.ts:19`, `src/store/fastenerStore.ts:21`, `src/store/pieceListStore.ts:24`,
  `src/store/priceStore.ts:20`, `src/store/problemStore.ts:21`, `src/store/templatesStore.ts:27`,
  `src/store/viewStore.ts:18`.
- **`useDesign` holds six classes of state in one object**: the open documents, the stored derived models, the
  selection, two undo histories, gesture state and view flags (verified by reading `src/store/designState.ts:61`).
- **Derived state is stored, not selected.** `commit` calls `buildModel` and stores the result
  (`src/store/designStore.ts:184`). The cut list, hardware and fixings are derived later by `viewOf`
  (`src/store/useView.ts:129`) into one module-level memo slot (`src/store/useView.ts:123`). `makeView` builds piece
  models again (`src/store/useView.ts:150`), so one edit runs the piece engine more than once (theoretical for the
  count; the calls are verified by reading).
- **Undo is whole-document snapshots**, 100 entries (`src/store/designStore.ts:116`), in memory only. Piece and
  project have separate histories (`src/store/designStore.ts:1346`, `src/store/designStore.ts:1038`), and returning
  from a piece to its project folds the session into one entry using a closure variable
  (`src/store/designStore.ts:277`).
- **State outside the stores** exists as module variables: `src/store/uiStore.ts:188`, `src/ui/pieceDrag.ts:23`,
  `src/ui/roomScanHold.ts:12`, `src/viewer/renderBridge.ts:11`, `src/viewer/section.ts:22`,
  `src/viewer/orbiting.ts:14`, `src/core/wizard/steps.ts:145`, `src/core/catalog/types.ts:141`.
- **Device values** are separate modules over localStorage through `src/persist/localPrefs.ts:8`.

Subscription width (measured, from [modules/store.md](modules/store.md) and
[editor-architecture.md](editor-architecture.md)): 495 `useDesign` hook calls in 60 files outside `src/store`
(corrected in review pass 4 from "73 files": 73 files name `useDesign`, 60 of them call the hook), of which 91 select
a whole object such as `project` or `design`. A commit replaces the objects it changes, so a subscriber of a replaced
object re-renders on that edit (theoretical: no render was counted). Not every subscriber on every edit: a project
edit replaces `project` and `projectModel` but leaves `design` and `model` alone unless a piece is loaded for edits
from the project editor (`src/store/designStore.ts:294`), and a piece edit with no project open leaves the two
project fields alone.

## 7. UI component architecture

Diagram: [editor-component-hierarchy](diagrams/current/editor-component-hierarchy.mmd). Detail:
[editor-architecture.md](editor-architecture.md), [editor-component-map.md](editor-component-map.md),
[modules/ui.md](modules/ui.md).

- `App` renders the top bar, six pages (four lazy, `src/ui/App.tsx:30` to `src/ui/App.tsx:33`), the editor screen and
  the dialogs (`src/ui/App.tsx:165` to `src/ui/App.tsx:206`). Several dialogs are always mounted
  (`src/ui/App.tsx:193`).
- `EditorWork` (`src/ui/shell/EditorWork.tsx:190`) is the editor. It picks the side panel
  (`src/ui/shell/EditorWork.tsx:482`) and the stage (`src/ui/shell/EditorWork.tsx:537`) and mounts the 3D view through
  `ViewerSlot` (`src/ui/shell/EditorWork.tsx:550`) only when `mount3d` holds (`src/ui/shell/EditorWork.tsx:336`).
- Two panels serve as the editor: `ProjectPanel` (`src/ui/Project.tsx:113`) for a project and `Inspector`
  (`src/ui/Inspector.tsx:156`) for a piece. Both are also rendered inside the Settings dialog in another mode, so the
  same component is a side panel and a dialog body.
- Three files carry most of the editor (measured, `wc -l` at the baseline): `src/ui/Inspector.tsx` 2354 lines,
  `src/ui/Project.tsx` 2247 lines, `src/viewer/ViewerScene.tsx` 2009 lines. The component tree
  ([data/component-tree.json](data/component-tree.json), a stage 2 file written by batch S2-C) has 357 components:
  323 in `src/ui`, 33 in `src/viewer` and 1 in `src/online` (measured, counted from the file). The figure 323 in
  [editor-component-map.md](editor-component-map.md), [editor-architecture.md](editor-architecture.md) and
  [modules/ui.md](modules/ui.md) is the `src/ui` part of the same file. An earlier version of this line said "354"
  and "stage 1"; both were wrong (review pass 2).
- There is one stylesheet, `src/styles.css`, 8649 lines (measured, from
  [repository-inventory.md](repository-inventory.md)). Components and CSS are coupled by class name only.
- A second editor presentation, the canvas editor, is switched by a device flag
  (`src/ui/shell/EditorWork.tsx:236`, `src/ui/CanvasEditor.tsx:383`). A second wizard is switched the same way
  (`src/ui/Wizard.tsx:67`). Both variants are live code paths.
- **There is one error boundary, around the 3D view only** (measured:
  `git grep -n "getDerivedStateFromError\|componentDidCatch\|ErrorBoundary" -- src packages` prints one line,
  `src/ui/shell/ViewerSlot.tsx:25`). No boundary wraps `App`, the editor screen, the panels, the dialogs or the lazy
  pages: an exception thrown while rendering any of them is not caught by application code. What the user then sees
  was not run (theoretical: React removes the whole tree when no boundary catches a render error, so the page would
  be empty with no message). The lazy pages sit in a `Suspense` (`src/ui/App.tsx:137`), which handles
  loading, not errors; a failed chunk load has no boundary either. No global handler exists:
  `git grep -n "onUncaughtError\|onCaughtError\|window.onerror\|addEventListener('error'\|unhandledrejection" -- src`
  prints nothing, and the root is created without error options (`src/main.tsx:37`).

### 7.1 Keyboard, focus and announcements (added after review pass 2)

Verified by reading at the cited lines; nothing was run with a keyboard or a screen reader. Detail and the full
listener table: [editor-architecture.md](editor-architecture.md) sections 5.3, 5.5 and 10. Diagram:
[editor-keyboard-flow](diagrams/current/editor-keyboard-flow.mmd).

| Concern | What the code does | Evidence |
| ------- | ------------------ | -------- |
| Selecting a space on the piece drawing by keyboard | Each leaf space is a `role="button"` with `tabIndex={0}`, `aria-pressed` and a label with its size. Enter or Space selects it through `tapPiece`; Shift+Enter goes up one level | `src/ui/Elevation.tsx:433` to `src/ui/Elevation.tsx:436`, `src/ui/Elevation.tsx:441` to `src/ui/Elevation.tsx:453` |
| Selecting and moving a piece on the plan by keyboard | Each piece is a `role="button"` with `tabIndex={0}`; Enter or Space selects, the arrow keys move, R and the brackets turn | `src/ui/RoomDrawings.tsx:531` to `src/ui/RoomDrawings.tsx:534`, `src/ui/RoomDrawings.tsx:546` to `src/ui/RoomDrawings.tsx:575`, `src/ui/RoomDrawingParts.tsx:162` |
| Structure tree | Roving tab stop (one row has `tabIndex` 0): arrows, Home and End move focus and never select; Enter or Space selects | `src/ui/StructureTree.tsx:15`, `src/ui/StructureTree.tsx:46`, `src/ui/StructureTree.tsx:76`, `src/ui/StructureTree.tsx:142` |
| 3D canvas | **No keyboard path to pick a piece or a space in the canvas: not found in the repo.** Search: `git grep -n "tabIndex\|onKeyDown\|onKeyUp" -- src/viewer` prints nothing. The only key listeners of the viewer are R and Shift+R, which turn a piece already selected (`src/viewer/Viewer3D.tsx:251`), and Esc inside its four drags. The toolbars around the canvas are ordinary buttons (`src/viewer/Viewer3D.tsx:367`). The keyboard alternative is outside the canvas: the drawing, the plan and the tree in the rows above. On a phone in the 3D-only view those are not on screen at the same time (theoretical; layout not run) | `src/viewer/Viewer3D.tsx:238` to `src/viewer/Viewer3D.tsx:252`, `src/viewer/Viewer3D.tsx:271` |
| Number fields | `aria-invalid` and `aria-describedby` point at the error text; Enter blurs and the blur commits once; Escape restores the saved value; the error text has `role="alert"` only when the text typed is valid and the error comes from outside the field | `src/ui/controls.tsx:98`, `src/ui/controls.tsx:99`, `src/ui/controls.tsx:104`, `src/ui/controls.tsx:105`, `src/ui/controls.tsx:121` |
| Modal dialog | The native `showModal()`; Esc arrives as the dialog's `cancel` event and asks the owner to close | `src/ui/Dialog.tsx:158`, `src/ui/Dialog.tsx:170` |
| Sheet dialog (phone, Compose) | Non-modal `<dialog open>` with `tabIndex={-1}`, focused once on mount; no focus trap (none found in the file); Esc closes it only when the key comes from its own element, not from a dialog opened inside it | `src/ui/Dialog.tsx:83`, `src/ui/Dialog.tsx:88`, `src/ui/Dialog.tsx:91` to `src/ui/Dialog.tsx:97` |
| More menu | A `details` element; Esc closes it and moves focus to its button; arrows, Home and End move through the entries; `close(true)` returns focus to the button before a dialog opens | `src/ui/shell/MoreMenu.tsx:68` to `src/ui/shell/MoreMenu.tsx:70`, `src/ui/shell/MoreMenu.tsx:77` to `src/ui/shell/MoreMenu.tsx:81`, `src/ui/shell/MoreMenu.tsx:86` |
| Live regions | 89 `role="status"`, 49 `role="alert"`, 15 conditional `role={…}` and 10 `aria-live` in `src` (measured, `git grep` counts). In the editor: the app notice is `status` or `alert` by its `ok` flag, the save status is `status`, the size-lock note is `status` | `src/ui/App.tsx:48`, `src/ui/shell/SaveStatus.tsx:103`, `src/ui/Inspector.tsx:229` |

Not checked: the order in which a screen reader announces these, whether focus is visible on every control, and
whether the save status, which is rendered only on the editor page (`src/ui/shell/SaveStatus.tsx:101`), is announced
when it changes. All three need a run.

## 8. Persistence and serialization

Diagrams: [persistence-boundaries](diagrams/current/persistence-boundaries.mmd),
[sequence-autosave](diagrams/current/sequence-autosave.mmd). Detail:
[modules/persist-online.md](modules/persist-online.md), [flows/flow-autosave.md](flows/flow-autosave.md),
[flows/flow-backup-restore.md](flows/flow-backup-restore.md).

- One Dexie database, versions 1 to 13 (`src/persist/db.ts:111`, `src/persist/db.ts:242`), instance created at import
  (`src/persist/db.ts:267`).
- Documents are saved as JSON-shaped rows without generated geometry (`src/persist/db.ts:286`,
  `src/persist/db.ts:340`) and validated on load (`src/persist/db.ts:325`, `src/persist/db.ts:354`). Validation and
  migration of old shapes are in core: `validateDesign` at `src/core/design.ts:1185` and the project validator at
  `src/core/projectValidate.ts:191`.
- **Autosave is a React effect with a 400 ms timer** (`src/ui/shell/SaveStatus.tsx:80`,
  `src/ui/shell/SaveStatus.tsx:97`). No `pagehide` or `visibilitychange` flush exists for it; the only `pagehide`
  listener is in `src/ui/Gaps.tsx:110` (measured with `git grep`; no `visibilitychange` listener exists in `src` either). An edit made inside the last 400 ms before the tab
  closes is lost (theoretical).
- **A failed reopen is swallowed, and the placeholder is then saved over the pointers to the last work** (verified
  by reading, not run; found by [flows/flow-startup-reopen.md](flows/flow-startup-reopen.md), understated in the
  first version of this section, corrected after review pass 2). The chain:
  1. The store starts with a placeholder design and `pristine: false` (`src/store/designStore.ts:470`).
  2. A reopen that rejects, or finds no valid row, is swallowed (`src/ui/shell/SaveStatus.tsx:46`,
     `src/ui/shell/SaveStatus.tsx:56`), and `.finally(done)` still sets `started`
     (`src/ui/shell/SaveStatus.tsx:47`, `src/ui/shell/SaveStatus.tsx:57`). Only the "nothing to reopen" branch sets
     `pristine: true` (`src/ui/shell/SaveStatus.tsx:60`).
  3. With `started` true and no project open, the design effect points the last-design pointer at the placeholder
     (`src/ui/shell/SaveStatus.tsx:70`), passes the `pristine` test (`src/ui/shell/SaveStatus.tsx:72`) and saves the
     placeholder after 0 ms, because `dirtyAt` is 0 (`src/ui/shell/SaveStatus.tsx:76`,
     `src/ui/shell/SaveStatus.tsx:80`).
  4. The project effect writes `null` to the last-project pointer (`src/ui/shell/SaveStatus.tsx:88`).
  Result after a failed project reopen: a new placeholder piece in the library, the last-design pointer on it and
  the last-project pointer cleared. The saved rows of the earlier work are not written by this path; what is lost is
  the pointer to them, and the user gets no message. So the `started` guard does not protect the last work on this
  path. Which storage errors reach it in practice was not established (not run).
- Every row write emits on a module-level bus (`src/persist/events.ts:30`, deferred by `src/persist/events.ts:35`).
  Listeners: folder backup (`src/persist/backup.ts:344`), account sync (`src/online/client.ts:356`), and UI lists
  (`src/ui/SavedData.tsx:54`, `src/ui/History.tsx:271`).
- Serialization formats beyond the two documents: the folder and zip backup (`src/core/backup.ts:22`), CSV and print
  text through `pt()` (`packages/i18n/src/print.ts:19`), glTF (`src/persist/gltf.ts:19`,
  `src/persist/gltfRoom.ts:344`), and stored 3D models (`src/persist/models.ts:21`).
- `BACKUP_TABLES` (`src/core/backup.ts:22`) lists 12 tables; version 13 of the schema declares 16
  (`src/persist/db.ts:242`). `settings`, `accountLinks`, `bands` and `recentlyDeleted` are not in the backup list
  (verified by reading). Whether that is intended is not found in the repo documents read in this batch.

## 9. API and network boundaries

Detail: [modules/persist-online.md](modules/persist-online.md), [flows/flow-account-sync.md](flows/flow-account-sync.md),
[flows/flow-assistant.md](flows/flow-assistant.md).

- All network code is in `src/online`. The Supabase client is imported dynamically (`src/online/client.ts:66`,
  `src/online/supabase.ts:1`), and the store reaches the online chunk only through a dynamic import
  (`src/store/accountStore.ts:115`).
- The allowed origins are two lists, not one: `src/online/origins.ts:8` and `src/online/sellerOrigins.ts:5`.
- The seller picture feature is reached from the UI through lazy imports (`src/ui/ProductPicker.tsx:22`,
  `src/ui/SellerLinks.tsx:51`).
- The boundary is enforced by a source scan (`tests/network-boundary.test.ts:11`, `tests/network-boundary.test.ts:40`,
  `tests/network-boundary.test.ts:45`, `tests/network-boundary.test.ts:121`) and a bundle scan
  (`tests/bundle-boundary.test.ts:26`).
- Projects are not synced to the account; only designs, templates and pictures are (`src/core/sync.ts:16`).
- The assistant reaches a model only through the edge function: a quota call at
  `supabase/functions/assistant/index.ts:106`, then the model call at `supabase/functions/assistant/index.ts:134`.
- `src/online/fake.ts` is a second implementation of the backend used by tests; it ships in the source tree next to
  the real adapter (from [modules/persist-online.md](modules/persist-online.md)).

## 10. Geometry and rendering systems

Diagrams: [render-recalc-pipeline](diagrams/current/render-recalc-pipeline.mmd),
[render-paint-pipeline](diagrams/current/render-paint-pipeline.mmd). Detail:
[modules/core.md](modules/core.md), [modules/viewer.md](modules/viewer.md),
[flows/flow-geometry-recalc.md](flows/flow-geometry-recalc.md), [flows/flow-view-3d.md](flows/flow-view-3d.md).

- **Geometry** is produced only in core. `buildModel` (`src/core/build.ts:22`) has no cache. The cabinet generator
  `buildCabinet` (`src/core/cabinet.ts:264`) is one function of about 1225 lines (measured, from
  [complexity-metrics.md](complexity-metrics.md) through [modules/core.md](modules/core.md)).
- **Project placement** has the only cache in the engine: a `WeakMap` by item (`src/core/projectPlace.ts:179`).
- **2D rendering** is SVG written by hand in React: the piece drawing (`src/ui/Elevation.tsx:90`) and the room
  drawings (`src/ui/RoomDrawings.tsx:106`, `src/ui/RoomDrawings.tsx:1018`). Their gesture maths is shared with the 3D
  view through `src/shared/planDrag.ts`.
- **3D rendering** is `src/viewer`, lazy (`src/ui/shell/ViewerSlot.tsx:7`). `Panels` (`src/viewer/ViewerScene.tsx:1413`)
  reads the derived view (`src/viewer/ViewerScene.tsx:1428`) and draws one mesh per panel using a resource cache
  (`src/viewer/panelResources.ts:204`). Other scene parts: `src/viewer/ViewerScene.tsx:954` (walls),
  `src/viewer/ViewerScene.tsx:644` (imported models), `src/viewer/ViewerScene.tsx:1732` (edges),
  `src/viewer/ViewerScene.tsx:611` (occlusion).
- **Picture export** uses a module-level bridge: the scene registers its stage in `src/viewer/renderBridge.ts:11`
  and the UI reads it (`src/ui/Assembly.tsx:41`, `src/ui/Output.tsx:25`). Path tracing is a further lazy pair
  (`src/viewer/pathtrace.ts:67`, `src/viewer/pathtraceGpu.ts:3`).
- **The viewer edits the document** on eleven paths (from [modules/viewer.md](modules/viewer.md); these read in this
  batch: `src/viewer/pieceDrag.ts:212`, `src/viewer/heightDrag.ts:46`, `src/viewer/modelResize.ts:45`,
  `src/viewer/wallDrag.ts:101`, `src/viewer/wallPictureDrag.ts:171`, `src/viewer/catalogDrop.tsx:50`).

## 11. Validation and calculation engines

Detail: [modules/core.md](modules/core.md), [flows/flow-validation.md](flows/flow-validation.md),
[flows/core-validation.md](flows/core-validation.md), [flows/flow-cutlist-nesting.md](flows/flow-cutlist-nesting.md).

Four different things are called validation or checking, in four places (verified by reading unless marked):

1. **Document validation** at load and import: `src/core/design.ts:1185` (cyclomatic 156, measured in stage 1) and
   `src/core/projectValidate.ts:191` (cyclomatic 380, measured in stage 1).
2. **Model diagnostics** produced by `buildModel` and `buildProjectModel` (`src/core/build.ts:22`,
   `src/core/projectModel.ts:72`).
3. **Edit refusals** in the store: locks and bindings return a notice text and leave the state unchanged
   (`src/store/designStore.ts:159`, `src/store/designStore.ts:168`, `src/store/designStore.ts:327`). The UI then parses
   that text with regular expressions to decide what to show (`src/ui/Inspector.tsx:201`).
4. **Wizard checks** (`src/core/wizard/engine.ts:207`) before a design exists.

Calculation engines: cut list (`src/core/cutlist.ts:63`), the bridge to nesting (`src/core/nesting/index.ts:19`),
the placer in a worker (`packages/nesting/src/client.ts:9`), wizard to design (`src/core/wizard/engine.ts:185`,
`src/core/wizard/engine.ts:251`). The estimate chip starts nesting on every view (`src/ui/useEstimate.ts:51`,
`src/ui/useNesting.ts:16`).

`hasErrors` is exported at `src/core/build.ts:276` and has no caller in `src/` or `packages/` (measured in this batch
with `git grep`). The gate that blocks export is written out six times in the UI instead, each as
`diagnostics.some((d) => d.severity === 'error')`: `src/ui/Output.tsx:138`, `src/ui/Shopping.tsx:197`,
`src/ui/Assembly.tsx:188`, `src/ui/useNesting.ts:24`, `src/ui/ShareDialogs.tsx:282` (all on the merged view) and
`src/ui/shell/MoreMenu.tsx:59` (on the piece model only). Verified by reading after review pass 2; traced first by
[flows/flow-export-files.md](flows/flow-export-files.md) and [workflow-catalog.md](workflow-catalog.md).

## 12. Configuration and infrastructure

Detail: [modules/tooling.md](modules/tooling.md), [modules/packages.md](modules/packages.md).

- Build: Vite with the PWA plugin; two Vitest projects are declared in `vite.config.ts` (unit and find-it, both with
  `isolate: false`; verified by reading).
- CI: a ship-commit skip (`.github/workflows/ci.yml:37`, `.github/workflows/ci.yml:110`), lint
  (`.github/workflows/ci.yml:143`), docs check (`.github/workflows/ci.yml:161`), tests in three shards
  (`.github/workflows/ci.yml:184`; a core-only pull request runs only the tests related to the change,
  `.github/workflows/ci.yml:204`, every other run is the whole suite, `.github/workflows/ci.yml:208`), and bundle
  tests on the build (`.github/workflows/ci.yml:244`). Deploy: `.github/workflows/deploy.yml:22`.
- Import rules are enforced twice with different coverage: ESLint patterns in `eslint.config.js` (lines 10 to 76) and
  source scans in `tests/core-boundary.test.ts:38`, `tests/core-boundary.test.ts:57` and `tests/layering.test.ts:55`.
  The scan helper reads only `src` (`tests/helpers/sourceFiles.ts:12`).
- Packages: `packages/i18n/src/index.ts:15` and `packages/nesting/src/client.ts:9` are consumed as source.
- Runtime configuration is device values in localStorage (`src/persist/localPrefs.ts:17`) and feature flags that are
  also device values (`src/ui/CanvasEditor.tsx:383`, `src/ui/Wizard.tsx:67`). No environment file drives the app
  build except the backend origin (from [modules/persist-online.md](modules/persist-online.md)).

## 13. Testing architecture

Diagram: [testing-boundaries](diagrams/current/testing-boundaries.mmd). Detail: [testing-audit.md](testing-audit.md).

- 349 test files (measured, [data/test-map.json](data/test-map.json), a stage 2 file written by batch S2-F; the
  first version of this line said "stage 1"). 169 production files have no test that imports them (measured, same
  file).
- The jsdom acceptance tests replace the 3D view with a mock (`tests/find-it/setup.tsx:29`) and force three device
  flags off (`tests/find-it/setup.tsx:97`, `tests/find-it/setup.tsx:99`, `tests/find-it/setup.tsx:102`). So the canvas
  editor and the one-form wizard, both shipped behind those flags, are not reached by the default acceptance path
  (verified by reading the setup; which tests turn the flags back on was not counted).
- 101 browser scripts exist and none runs in CI (`tools/regress.mjs:1`, `tools/lib/harness.mjs:39`). Their pass state
  at the baseline is unknown.
- Architecture is tested by source scans: `tests/core-boundary.test.ts:405` (cycle guard),
  `tests/layering.test.ts:63`, `tests/layering.test.ts:82`, `tests/dead-code.test.ts:28`,
  `tests/bundle-boundary.test.ts:26`.
- Fuzz runs at 3000 designs by default (`tests/fuzz.test.ts:685`); the 30000 run is manual.

## 14. Intended versus actual

Sources of intent: the project guide `CLAUDE.md` (sections _Repository layout_ and _Engineering conventions_),
`docs/architecture.md`, `eslint.config.js` and the boundary tests. Status: **holds**, **drifted** (the code differs
from the statement) or **not enforced** (nothing found that would fail if it broke).

| # | Statement (source) | Status | Evidence |
| - | ------------------ | ------ | -------- |
| 1 | `src/core` imports nothing from React, three or Dexie (CLAUDE.md layout) | holds | `tests/core-boundary.test.ts:57`, `tests/core-boundary.test.ts:58`, `tests/core-boundary.test.ts:59` |
| 2 | `src/core` is pure | drifted | Module state written by the UI: `src/core/wizard/steps.ts:145` set from `src/ui/wizardParts.tsx:705`; `src/core/catalog/types.ts:141` set from `src/ui/Catalog.tsx:46`; a `WeakMap` cache at `src/core/projectPlace.ts:179` |
| 3 | `src/store` is "Zustand store: design, derived model, selection, undo/redo" (CLAUDE.md layout) | drifted | Eleven stores (section 6), facades (`src/store/libraryStore.ts:84`), device values and an import-time subscription (`src/store/keepProportions.ts:13`) |
| 4 | `src/persist` is "IndexedDB (Dexie) storage" (CLAUDE.md layout) | drifted | It also imports three for glTF (`src/persist/gltf.ts:19`, `src/persist/gltfRoom.ts:344`), holds the saved-change bus (`src/persist/events.ts:15`) and localStorage (`src/persist/localPrefs.ts:8`) |
| 5 | The UI reaches `persist/db` only through `libraryStore` (ADR-223) | holds | `tests/layering.test.ts:55`. The UI still imports other persist modules directly (`src/ui/SavedData.tsx:54`, `src/ui/History.tsx:271`), which the rule allows |
| 6 | `src/viewer` imports nothing from `src/ui` (ADR-230) | holds | `tests/core-boundary.test.ts:67` |
| 7 | The viewer stays lazy (ADR-014) | holds, with a static back-door | `src/ui/shell/ViewerSlot.tsx:7`; but `src/ui/Assembly.tsx:41` and `src/ui/Output.tsx:25` import `src/viewer/renderBridge.ts` statically. Lazy is not late on a wide screen (added in review pass 4): from 1500 px the editor opens with the 3D view beside the drawing (`src/ui/viewChoice.ts:30`), and the viewer mounts whenever 3D is shown and the editor is the page (`src/ui/shell/EditorWork.tsx:336`), so there the 3D chunks are fetched as soon as the editor opens: `three`, `react-three`, `Viewer3D` and `Line2`, 1 968 659 bytes, 545 609 gzip, in the audit build ([complexity-metrics.md](complexity-metrics.md), section 7.2; [limitations.md](limitations.md), L32). They stay out of the start-up chunks, and out of a phone's or a narrow window's editor until 3D is chosen. The service worker precaches them in every case (`vite.config.ts:47`; `tests/precache.test.ts:35`) |
| 8 | The viewer only selects; listed exceptions (CLAUDE.md conventions) | drifted | Eleven edit paths ([modules/viewer.md](modules/viewer.md)); the exception list omits three ADRs and names one with no viewer code (from [modules/viewer.md](modules/viewer.md)). `docs/architecture.md:23` says only Move and Turn |
| 9 | `src/shared` imports nothing from the app (ADR-219) | not enforced by lint | The ESLint blocks do not name `src/shared` (`eslint.config.js`, lines 61 to 76). Holds in the stage 1 graph (measured, [dependency-analysis.md](dependency-analysis.md)) |
| 10 | Online features live only in `src/online` and are imported only dynamically | holds | `tests/network-boundary.test.ts:40`, `tests/network-boundary.test.ts:121`, `src/store/accountStore.ts:115` |
| 11 | Online code contacts only the origins in `src/online/origins.ts` | drifted in wording | A second list exists: `src/online/sellerOrigins.ts:5` |
| 12 | Every view and list is a projection of `buildModel()` (ADR-004) | holds for the model path, not enforced | `src/store/useView.ts:129`, `src/viewer/ViewerScene.tsx:1428`. No test found that forbids geometry in UI code. UI-side geometry was not audited in this batch |
| 13 | Errors block export; never hide an error diagnostic (ADR-008) | partly holds | Blocked while the piece has an error: the front-view SVG and the Fusion script (`src/ui/shell/MoreMenu.tsx:59`, `src/ui/shell/MoreMenu.tsx:242`, `src/ui/shell/MoreMenu.tsx:254`), and the outputs behind the five other gates of section 11. **Not gated:** the design and project JSON files in the same menu (`src/ui/shell/MoreMenu.tsx:192`, `src/ui/shell/MoreMenu.tsx:224`; from [flows/flow-export-files.md](flows/flow-export-files.md), which reads this as files to open on another device). The menu gate tests the piece model only, so in a project it can differ from the merged-view gates. `hasErrors` (`src/core/build.ts:276`) has no caller. Whether the JSON files count as "export" under ADR-008 is not found in the repo documents read |
| 14 | Problems are diagnostics, not exceptions or silent clamps | drifted in one channel | Edit refusals travel as notice text that the UI parses (`src/store/designStore.ts:327`, `src/ui/Inspector.tsx:201`) |
| 15 | Never edit a shipped Dexie version (ADR-012) | not enforced | The rule is a comment (`src/persist/db.ts:110`). A test that pins the shipped version blocks: not found in the repo. Search: `git grep -n "\.version(" -- tests` gives 10 lines in 9 files, each building an old database by hand to test an upgrade (for example `tests/templates-local.test.ts:20`); none reads the blocks of `src/persist/db.ts` to compare them. The nine files were not read in full |
| 16 | Zustand selectors return stable references | not enforced | No lint rule or test found. 91 whole-object selectors (measured, stage 1) are stable but wide |
| 17 | Packages are consumed only through their `exports` (ADR-279) | holds | `tests/core-boundary.test.ts:64`, `tests/core-boundary.test.ts:181` |
| 18 | `i18n` is the bottom package | holds, with a core coupling | `src/core/catalog/printName.ts:7` imports a Russian table statically, so core output depends on a language table |
| 19 | No committed browser or E2E suite (ADR-015) | holds by the letter | 101 browser scripts are committed and run on request (`tools/regress.mjs:1`); none is in `.github/workflows/ci.yml` |
| 20 | Files "import each other one way" (`docs/architecture.md:90`) | drifted | Three value cycles in core (section 15); the guard allows them as a group (`tests/core-boundary.test.ts:405`) |
| 21 | Dexie is at version 12 (`docs/architecture.md:19`) | drifted | Version 13 at `src/persist/db.ts:242` |
| 22 | App shell line references (`docs/architecture.md:46` to `docs/architecture.md:58`) | drifted | They cite lines up to 926 in `src/ui/App.tsx`, which has 212 lines (measured); the code moved to `src/ui/shell/` |
| 23 | Five pages (`docs/architecture.md:46`) | drifted | Six in `src/ui/shell/usePage.ts:3` |
| 24 | `MODES` at `uiStore.ts:18` (`docs/architecture.md:50`) | drifted | `src/store/uiStore.ts:19` |
| 25 | File counts 149, 82 and 34 (`docs/architecture.md:96`) | drifted | 148, 113 and 41 (measured, stage 1) |
| 26 | Brand catalogs load from `src/core/catalog/brands` | drifted | The glob at `src/core/catalog/brands/index.ts:9` matches no file at the baseline (measured, stage 1) |
| 27 | No horizontal page scroll at 390 px; focus visible | not enforced in CI | Only browser scripts can check layout; jsdom has no layout; it only sets a width (`tests/find-it/setup.tsx:24`) |

## 15. Architectural violations and inconsistent patterns

Diagram: [cycle-clusters](diagrams/current/cycle-clusters.mmd).

Violations of a stated rule:

1. **Core holds state written by the UI** (row 2). `check` in the wizard engine reads a board version from module
   state (`src/core/wizard/engine.ts:207`), which the UI sets during render inside `useMemo`
   (`src/ui/wizardParts.tsx:702`, `src/ui/wizardParts.tsx:705`).
2. **The viewer edits** beyond the documented exceptions (row 8).
3. **Three value cycles in core** (measured, [dependency-analysis.md](dependency-analysis.md)): move and selection,
   five files, closed by `src/core/projectMove.ts:4`; placement and shared panels, three files
   (`src/core/common.ts:9`, `src/core/shared.ts:12`, `src/core/projectPlace.ts:18`, `src/core/projectPlace.ts:19`);
   project model, five files (`src/core/projectProfiles.ts:27`, `src/core/projectWorktops.ts:32`,
   `src/core/variables.ts:22`). The repository guard lists them as allowed, so the test passes while the sentence in
   `docs/architecture.md:90` is false.
4. **UI writes store state directly**, bypassing actions: `src/ui/Output.tsx:132`, `src/ui/ProjectSettings.tsx:39`,
   `src/ui/DefinitionLists.tsx:65`, `src/ui/shell/SaveStatus.tsx:60`.
5. **State is changed during render**: `src/ui/shell/EditorWork.tsx:370` to `src/ui/shell/EditorWork.tsx:373` reads
   and clears a module flag while rendering.

Inconsistent patterns (the same job done in more than one way):

| Job | Ways found | Evidence |
| --- | ---------- | -------- |
| Cross-component request | store counter, window `CustomEvent`, module function registry, DOM lookup | `src/ui/shell/EditorWork.tsx:320`; `src/ui/CanvasEditor.tsx:407`; `src/ui/pieceDrag.ts:39`, `src/store/pieceListStore.ts:36`; `src/ui/Dialog.tsx:37` |
| Phone breakpoint | a hook and a repeated literal in seven files | `src/store/useMediaQuery.ts:19`; `src/ui/CanvasEditor.tsx:392` |
| Escape key | 23 key handlers test for Escape in `src` (measured, `git grep -n "Escape" -- src packages`, comments left out): 14 listeners on `window` or `document` (10 in the capture phase, 4 in the bubble phase) and 9 handlers on an element; plus 2 handlers of the native dialog `cancel` event. The earlier text said "four listeners": those are the four that decide the editor's selection Esc. The full list with lines is in [editor-architecture.md](editor-architecture.md) section 5.3 | `src/ui/shell/EditorWork.tsx:304`, `src/ui/shell/useEditorShortcuts.ts:101`, `src/ui/pieceDrag.ts:122`, `src/ui/RoomDrawings.tsx:202`, `src/ui/shell/MoreMenu.tsx:77`, `src/ui/Dialog.tsx:92`, `src/ui/Dialog.tsx:170` |
| Reaching persistence from the UI | facade, direct module import, component effect | `src/store/libraryStore.ts:84`; `src/ui/SavedData.tsx:54`; `src/ui/shell/SaveStatus.tsx:76` |
| Derived data | stored in the store, memo slot, rebuilt in the view | `src/store/designStore.ts:184`; `src/store/useView.ts:123`; `src/store/useView.ts:150` |
| Feature variants | device flag switches a whole component | `src/ui/shell/EditorWork.tsx:236`; `src/ui/Wizard.tsx:67` |
| Import rules | ESLint and source-scan tests with different scopes | `tests/core-boundary.test.ts:38`; `tests/helpers/sourceFiles.ts:12` |
| Translated text | `t()` everywhere, a hand-built toast in the entry, a static Russian table in core | `packages/i18n/src/index.ts:56`; `src/main.tsx:48`; `src/core/catalog/printName.ts:7` |

## 16. Undocumented dependencies

Runtime and behavioural couplings that no import graph or type shows. All verified by reading unless marked.
Diagrams: [editor-event-flow](diagrams/current/editor-event-flow.mmd),
[editor-keyboard-flow](diagrams/current/editor-keyboard-flow.mmd).

| # | Coupling | Kind | Evidence | What silently breaks |
| - | -------- | ---- | -------- | -------------------- |
| 1 | Language must be read before any module evaluates translated text | init order | `src/main.tsx:3`, `src/main.tsx:35` | Text frozen in the wrong language if the import order changes |
| 2 | Autosave exists only while `SaveStatus` is mounted in `AppBar` | component lifetime | `src/ui/shell/AppBar.tsx:377`, `src/ui/shell/SaveStatus.tsx:66` | Removing or conditionally rendering the top bar stops saving |
| 3 | Autosave waits for `started` so the placeholder is not saved over the last work. **The guard holds only when the reopen succeeds or there is nothing to reopen.** After a failed reopen `started` is still set and `pristine` is still false, so the placeholder is saved, the last-design pointer is moved to it and the last-project pointer is cleared (section 8; verified by reading, not run) | implicit contract that one path breaks | `src/ui/shell/SaveStatus.tsx:37`, `src/ui/shell/SaveStatus.tsx:47`, `src/ui/shell/SaveStatus.tsx:57`, `src/ui/shell/SaveStatus.tsx:70`, `src/ui/shell/SaveStatus.tsx:72`, `src/ui/shell/SaveStatus.tsx:88`, `src/store/designStore.ts:470` | The pointer to the last work is lost at start-up, with no message |
| 4 | `pristine` set from the UI by `setState` | direct store write | `src/ui/shell/SaveStatus.tsx:60`, `src/store/designStore.ts:470` | The placeholder is saved as a piece |
| 5 | Saved-change bus | module-level listener set | `src/persist/events.ts:15`, `src/persist/backup.ts:344`, `src/online/client.ts:356` | Backup and sync stop without an error |
| 6 | `fb:lens` window event with a control found by its translated label | window event and DOM text lookup | `src/ui/CanvasEditor.tsx:407`, `src/ui/CanvasEditor.tsx:410`, `src/ui/CanvasEditor.tsx:415`, `src/ui/CanvasEditor.tsx:428` | A label change or translation breaks focus jumps |
| 7 | Dialogs portal into `#sheet-slot` and test `closest('main').hidden` | DOM id and structure | `src/ui/Dialog.tsx:37`, `src/ui/Dialog.tsx:38`, `src/ui/shell/EditorWork.tsx:480` | Dialogs render in the wrong place or not at all |
| 8 | Results lens found by a DOM query for `.output` | DOM class | `src/ui/shell/EditorWork.tsx:283`, `src/ui/shell/EditorWork.tsx:286` | Scroll and lens state desynchronise |
| 9 | Selection found by `.selected` class and a `MutationObserver` | DOM class | `src/ui/CanvasEditor.tsx:98`, `src/ui/CanvasEditor.tsx:369` | The card follows nothing |
| 10 | `keepSheetClosed` one-shot flag read during render | module variable | `src/store/uiStore.ts:188`, `src/ui/shell/EditorWork.tsx:370` | The sheet opens or stays shut on the wrong selection, differently under strict mode (theoretical) |
| 11 | Piece-list drag: plan and 3D register hit functions in module variables | function registry | `src/ui/pieceDrag.ts:39`, `src/ui/pieceDrag.ts:48`, `src/store/pieceListStore.ts:36`, `src/store/pieceListStore.ts:40` | Drop lands nowhere when the view is not mounted |
| 12 | Render bridge: the scene publishes its stage to the UI | module variable across a lazy boundary | `src/viewer/renderBridge.ts:11`, `src/viewer/renderBridge.ts:25`, `src/ui/Output.tsx:25` | Picture export gets a stale or missing stage |
| 13 | Wizard boards set by the UI, read by core | module variable across layers | `src/ui/wizardParts.tsx:705`, `src/core/wizard/steps.ts:145` | Core checks answer differently by caller history |
| 14 | Catalog safety flag set by the UI, read by core | module variable across layers | `src/ui/Catalog.tsx:46`, `src/core/catalog/types.ts:141` | Same as 13 |
| 15 | `keepProportions` subscribes to `useDesign` at import | import side effect | `src/store/keepProportions.ts:13` | Behaviour depends on whether the module was imported |
| 16 | Shortcut guard asks the DOM whether a dialog is open | DOM query | `src/ui/editorShortcuts.ts:11`, `src/ui/shell/useEditorShortcuts.ts:22` | Shortcuts fire under a dialog built another way |
| 17 | Escape handlers depend on capture order, `preventDefault` and `stopPropagation`: 23 handlers in all (section 15), of which the More menu (`src/ui/shell/MoreMenu.tsx:109`) and the editor default (`src/ui/shell/useEditorShortcuts.ts:104`) share the bubble phase of `window` and so depend on registration order (theoretical; not run) | listener order | `src/ui/shell/EditorWork.tsx:304`, `src/ui/shell/useEditorShortcuts.ts:101`, `src/ui/shell/useEditorShortcuts.ts:104`, `src/ui/shell/MoreMenu.tsx:77`, `src/ui/Dialog.tsx:92` | One Escape closes two things or none |
| 18 | Edit refusals as text matched by regular expressions. The patterns are built at call time from the same three `t()` templates in the language shown (`src/ui/Inspector.tsx:201` to `src/ui/Inspector.tsx:213`), so a translation does not break the match (corrected after review pass 2: the first version said it did) | string contract | `src/store/designStore.ts:327`, `src/ui/Inspector.tsx:203` to `src/ui/Inspector.tsx:205`, `src/ui/Inspector.tsx:225` | A refusal sentence reworded on the core side without the same change to the three templates here stops matching, and so does a fourth refusal form; the note then shows without the reason. Where the three sentences are produced was not re-read in this correction |
| 19 | Piece session to project undo through a closure variable | closure state | `src/store/designStore.ts:277`, `src/store/designStore.ts:308` | Undo granularity changes if actions are split over modules |
| 20 | One shared memo slot for the derived view | module variable | `src/store/useView.ts:123` | None found today. An override never reaches the slot: `useView` returns it before `viewOf` is asked (`src/store/useView.ts:211`), and the one provider of an override is the shared-item preview (`src/ui/ShareDialogs.tsx:298`). The slot would be made again on every call only if two mounted callers passed different inputs; every caller passes the same store fields (`src/store/useView.ts:211`), so no such caller exists. Corrected in review pass 4: this row said "two callers with different overrides evict each other", which the code contradicts |
| 21 | Last-open pointers in localStorage, rows in IndexedDB | two stores of truth | `src/persist/db.ts:839`, `src/ui/shell/SaveStatus.tsx:40` | A pointer to a deleted row reopens nothing, silently |
| 22 | Held room scan between two screens | module variable | `src/ui/roomScanHold.ts:12`, `src/ui/roomScanHold.ts:22` | Scan lost on reload |
| 23 | Language change needs a reload path | implicit contract | `src/ui/shell/LanguageMenu.tsx:11`, `src/ui/shell/LanguageMenu.tsx:24` | Mixed-language UI (from [flows/flow-language-switch.md](flows/flow-language-switch.md), not re-read) |

## 17. Major hotspots

Static dependents are measured in stage 1 ([dependency-analysis.md](dependency-analysis.md),
[complexity-metrics.md](complexity-metrics.md)). Runtime couplings are from section 16.

| Hotspot | Depends on it (static) | It depends on | Runtime coupling | Why it is a hotspot | What breaks if it is extracted or split |
| ------- | ---------------------- | ------------- | ---------------- | ------------------- | --------------------------------------- |
| `src/store/designStore.ts` (1377 lines) and `src/store/designState.ts:61` | 60 files call the `useDesign` hook 495 times (73 files name the store); the viewer too (`src/viewer/ViewerScene.tsx:1436`) | Most of core's document operations and both engines | Closure variables (`src/store/designStore.ts:277`, `src/store/designStore.ts:308`); import-time subscriber (`src/store/keepProportions.ts:13`); direct `setState` from the UI | One object owns documents, derived models, selection, histories and view flags | Atomic single `set` per edit (`src/store/designStore.ts:203`), undo folding and the autosave trigger all assume one store |
| `commitProject` (`src/store/designStore.ts:310`) | Every project edit | 19 function calls on the project before the engine runs: 16 return a project, 3 are checks (`src/store/designStore.ts:321` to `src/store/designStore.ts:356`; the numbered list is in [modules/store.md](modules/store.md#commitproject-passes)) | Pass order is the contract; no test names the order (unverified) | Every project edit pays for the whole pipeline, and one gesture, the wall drag of the 3D view, pays once per changed 10 mm step (`src/viewer/wallDrag.ts:101`). That cost grows with project size is read in the code for two parts only, `syncRef` over every item (`src/store/designStore.ts:323`) and the engine's walk over every piece (`src/core/projectModel.ts:102`); the other passes were not read, and several return their input when nothing changes. Not measured by this audit; the repository records one earlier measurement, not re-run by this audit: `docs/backlog.md:489` (N435, 2026-11-27) gives "commit 12.6-18.5 ms" for one move in a 60-piece project, over the user's 10 ms threshold of that row, with the harness `tests/project-edit-time.test.ts:26` | Any pass moved or made lazy changes which prune sees which state |
| `SaveStatus` (`src/ui/shell/SaveStatus.tsx:28`) | Mounted once, in the top bar (`src/ui/shell/AppBar.tsx:377`) | The design store, the library facade, `src/store/versions.ts` | Start-up reopen, both autosave timers and the two last-open pointers live in three effects of one status badge (`src/ui/shell/SaveStatus.tsx:38`, `src/ui/shell/SaveStatus.tsx:66`, `src/ui/shell/SaveStatus.tsx:86`) | The only writer of the open document, and the place of the failed-reopen chain of section 8 (verified by reading, not run) | The order "reopen settles, then autosave" and the `pristine` flag set from outside the store (`src/ui/shell/SaveStatus.tsx:60`) |
| `src/ui/shell/EditorWork.tsx:190` | Mounted once by `src/ui/App.tsx:157` | Both stores, both panels, all drawings, `ViewerSlot` | Sections 16.7 to 16.10, 16.17 | It is layout, navigation, card state and event hub at once | Dialog portal target, Escape order and sheet logic are bound to its DOM |
| `src/ui/Inspector.tsx` (2354 lines) | Editor screen and Settings dialog | About 25 editors in one file ([editor-component-map.md](editor-component-map.md)) | Notice regex (`src/ui/Inspector.tsx:201`), DOM query (`src/ui/Inspector.tsx:419`) | Router plus editors for every kind | The two hosts (side panel and dialog) rely on the same mode switch |
| `src/ui/Project.tsx` (2247 lines) | Editor screen and Settings dialog | Room, runs, pieces, history, plan host (`src/ui/Project.tsx:1314`) | Lazy import at `src/ui/Project.tsx:1838` | Project panel, plan host and several dialogs in one file | Mutual feature edges with editor, room and settings (section 3) |
| `src/viewer/ViewerScene.tsx` (2009 lines) | `src/viewer/Viewer3D.tsx:87` | Store, core, `src/shared` | Render bridge, hit registry, drag previews in module variables | Scene, picking and edit wiring in one file | Module-level state shared with sibling drag modules |
| `src/core/design.ts` and `src/core/projectValidate.ts` | Persist, import, online, store | Type files | None found | Validation and migration for every schema version in two functions (`src/core/design.ts:1185`, `src/core/projectValidate.ts:191`) | Old readers must keep working (ADR-011); a split must keep version order |
| `src/core/cabinet.ts:264` | Every cabinet-based kind (ADR-007) | Core generators | None found | One 1225-line function | Fuzz is the safety net (`tests/fuzz.test.ts:685`) |
| The 16-file core component | Store and viewer | Itself (three value cycles) | Module evaluation order (theoretical) | Cannot be layered or moved to a package as it is | `tests/core-boundary.test.ts:405` pins the exact group |
| `src/persist/db.ts` | Store facade, online, backup, tests | Dexie, core validation | Import-time instance (`src/persist/db.ts:267`); bus emit | 13 versions, 16 tables and all row functions in one file | Version blocks must never change (ADR-012) |
| `src/ui/Dialog.tsx:37` | Almost every feature (15 feature edges are this shell only, measured in this batch) | The editor DOM | Section 16.7 | Generic shell that knows the editor's element id | Dialogs outside the editor page |
| `packages/i18n/src/index.ts:56` | Every layer | Text tables | Language init order (section 16.1) | Bottom of the graph; a type-inclusive cycle with `packages/i18n/src/print.ts:8` and `packages/i18n/src/warning-text.ts:10` | Typecheck of translation keys |
| `src/styles.css` (8649 lines) | Every component by class name | Nothing | DOM queries by class (sections 16.8, 16.9) | No scoping; coupling is invisible to the type checker | Any class rename |

## 18. Contradictions between batch documents

Each was checked against the code at the baseline in this batch. Review pass 2 found that rows 1 to 5 and 7 had been
resolved here only; the original documents were corrected on 2026-12-05 and the rows now say so.

| # | Documents | Disagreement | Resolution |
| - | --------- | ------------ | ---------- |
| 1 | [modules/store.md](modules/store.md) summary and its own table | 10 Zustand stores or 11 | **11.** Eleven `create<` calls (section 6). [modules/store.md](modules/store.md) summary corrected |
| 2 | [editor-state-map.md](editor-state-map.md) and [modules/viewer.md](modules/viewer.md) | Where the 3D tap writes | **viewer.md is right.** `src/viewer/ViewerScene.tsx:1436` and `src/viewer/ViewerScene.tsx:1437` are selector subscriptions; the calls are at `src/viewer/ViewerScene.tsx:1591` to `src/viewer/ViewerScene.tsx:1593`. [editor-state-map.md](editor-state-map.md) corrected |
| 3 | [dependency-analysis.md](dependency-analysis.md) and [code-bloat-audit.md](code-bloat-audit.md) | Whether `three-mesh-bvh` and `xatlas-web` are peer dependencies of the path tracer or unused | **Peers.** `pnpm-lock.yaml:2833` to `pnpm-lock.yaml:2836` list both under `peerDependencies` of `three-gpu-pathtracer@0.0.28` (the installed manifest, outside the tracked tree, says the same). BLOAT-030 in [code-bloat-audit.md](code-bloat-audit.md), L30 in [limitations.md](limitations.md), [dependency-analysis.md](dependency-analysis.md) and [modules/viewer.md](modules/viewer.md) corrected |
| 4 | [testing-audit.md](testing-audit.md) and [modules/ui.md](modules/ui.md) | Line counts of the three large files differ by one | **ui.md is right**: 2354, 2247 and 2009 (`wc -l`). The cause was a count of one line too many for every file in `untestedProductionDetail` of `data/test-map.json`; all 169 rows, the area sums and the total in [testing-audit.md](testing-audit.md) section 4 were recomputed with `wc -l` |
| 5 | [modules/store.md](modules/store.md) and [workflow-catalog.md](workflow-catalog.md) | "Seven" or "about fourteen" passes in `commitProject` (also in [flows/flow-geometry-recalc.md](flows/flow-geometry-recalc.md) and `data/workflow-catalog.json`) | **Both undercounted; all four carriers now say 19.** Nine nested prune and refresh calls at `src/store/designStore.ts:352` to `src/store/designStore.ts:356` plus ten calls before them (`src/store/designStore.ts:321` to `src/store/designStore.ts:349`); one numbered list in [modules/store.md](modules/store.md#commitproject-passes) |
| 6 | [dependency-analysis.md](dependency-analysis.md) and [modules/core.md](modules/core.md) | Line of the "one way" sentence | `docs/architecture.md:90` |
| 7 | [modules/ui.md](modules/ui.md) and [dependency-analysis.md](dependency-analysis.md) | Whether `src/ui/Project.tsx:1830` is a dynamic import | **dependency-analysis.md is right.** It is an `import()` type; the dynamic import is `src/ui/Project.tsx:1838`. [modules/ui.md](modules/ui.md) corrected |
| 8 | [flows/flow-wizard-create.md](flows/flow-wizard-create.md) and [editor-architecture.md](editor-architecture.md) | Line of the wizard variant switch | `src/ui/Wizard.tsx:67` is the choice; line 66 is the flag hook. Both point at the same code |
| 9 | [modules/ui.md](modules/ui.md) and [editor-state-map.md](editor-state-map.md) | App effect lines differ by one | Both valid: the effect starts at `src/ui/App.tsx:96` and the call is at `src/ui/App.tsx:97` |
| 10 | [modules/core.md](modules/core.md) and [dependency-analysis.md](dependency-analysis.md) | Lines of the core import rule | Both valid: declared at `tests/core-boundary.test.ts:38`, applied at `tests/core-boundary.test.ts:57` |

Differences that are scope, not contradiction: 495 `useDesign` calls outside the store against 439 in the UI scope;
91 whole-object selectors overall against 78 in the UI scope; "about 45" against 44 facade functions; 349 test files
against 358 test nodes in the graph (the graph counts helpers).

Unresolved: none of the ten contradictions listed stayed unresolved. Documents not read in full in this batch may
hold others (section 20); review pass 2 found more, listed in [review/pass-2.md](review/pass-2.md) with what was done
about each in [review/iteration-log.md](review/iteration-log.md).

## 19. Sequence diagrams

- [sequence-dimension-change](diagrams/current/sequence-dimension-change.mmd), from
  [flows/flow-dimension-change.md](flows/flow-dimension-change.md)
- [sequence-autosave](diagrams/current/sequence-autosave.mmd), from [flows/flow-autosave.md](flows/flow-autosave.md)
- [sequence-undo-redo](diagrams/current/sequence-undo-redo.mmd), from [flows/flow-undo-redo.md](flows/flow-undo-redo.md)
- [sequence-wizard-create](diagrams/current/sequence-wizard-create.mmd), from
  [flows/flow-wizard-create.md](flows/flow-wizard-create.md)
- [sequence-startup-reopen](diagrams/current/sequence-startup-reopen.mmd), from
  [flows/flow-startup-reopen.md](flows/flow-startup-reopen.md)

Other diagrams: [editor-data-flow](diagrams/current/editor-data-flow.mmd),
[editor-state-ownership](diagrams/current/editor-state-ownership.mmd),
[editor-keyboard-flow](diagrams/current/editor-keyboard-flow.mmd) and
[render-paint-pipeline](diagrams/current/render-paint-pipeline.mmd) (the last two were split from
`editor-event-flow` and `render-recalc-pipeline` after review pass 2).

## 20. Open questions and unverified claims

1. **Nothing was run.** Every statement about render counts, re-render width, timing, listener order and data loss in
   the 400 ms window is theoretical.
2. **How errors block export** (table row 13): closed after review pass 2. The six gates are in section 11 and the
   row now reads "partly holds". Still open: whether the design and project JSON files are meant to be outside the
   rule (not found in the repo documents read).
3. **Backup coverage.** Four tables are outside `BACKUP_TABLES` (section 8). Intended or not: not found in the
   documents read.
4. **Shipped Dexie versions.** Whether any test fails when an old version block is edited: not found; the search
   is named in table row 15. The nine test files it lists were not read in full.
5. **Pass state of the 101 browser scripts** at the baseline: unknown.
6. **Whether the SQL migrations are applied** to the live backend: outside the repository.
7. **Pass order contract of `commitProject`.** Whether a test pins the order: unverified.
8. **Diagram labels with counts** ("22 ui files import persist directly", "73 files") come from stage 1 data and were
   not recounted here. Review pass 4 recounted the second: 73 is the number of files outside `src/store` that name
   `useDesign`; 60 of them call the hook (495 calls), the other 13 use only `getState`, `setState` or `subscribe`. The
   two diagrams that said "73 files" (`editor-state-ownership`, `editor-data-flow`) now say 60 for the hook callers.
9. **Not read in this batch:** [complexity-metrics.md](complexity-metrics.md),
   [repository-inventory.md](repository-inventory.md) and [methodology.md](methodology.md) (figures from them are
   quoted through other documents); the body of [editor-component-map.md](editor-component-map.md); every flow
   document except the five in section 19; the ADR texts. Statements marked "from `<document>`" carry that
   document's own confidence.
10. **Node `#symbol` references** in [diagrams/index.json](diagrams/index.json) were checked only as "the word occurs
    in the file at the baseline", not as "it is declared there".
11. **Limits of the whole audit** are in [limitations.md](limitations.md); the limits of this document are rows
    L36 to L39, L50, L54 and L55 there.
12. **The failed-reopen chain** (section 8) and **the missing error boundary** (section 7) were read, not run. Which
    storage failures and which render exceptions occur in practice is unknown.
13. **Keyboard and screen-reader behaviour** (section 7.1) was read from the code only.
