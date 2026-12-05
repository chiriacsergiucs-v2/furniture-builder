# Editor architecture (batch S2-C)

Audited commit: `ddd58af97be690e57ab149caecd7488cc2e07fe9`. This document treats the furniture editor as one subsystem and
describes how it is built, from the entry point down. Companion documents:
[editor-component-map.md](editor-component-map.md) (every component with the fourteen facts of requirement 6, the full UI
tree, the mixed-concern breakdowns), [modules/ui.md](modules/ui.md) (every file in `src/ui`, `src/shared` and the entry),
[data/component-tree.json](data/component-tree.json) (machine-readable), [editor-state-map.md](editor-state-map.md) (state
owners, batch S2-B) and [modules/viewer.md](modules/viewer.md) (the 3D view, batch S2-D).

## 1. Method and labels

- **Verified by reading:** a statement followed by a `path:line` reference to code read in this audit. Read in full:
  `src/main.tsx`, `src/langInit.ts`, `src/ui/App.tsx`, `src/ui/shell/EditorWork.tsx`, `src/ui/shell/usePage.ts`,
  `src/ui/shell/useEditorShortcuts.ts`, `src/ui/shell/useCardHistory.ts`, `src/ui/shell/ViewerSlot.tsx`,
  `src/ui/shell/PrintHost.tsx`, `src/ui/shell/checkCounts.ts`, `src/ui/editorShortcuts.ts`, `src/ui/upLevel.ts`,
  `src/ui/pieceDrag.ts`, `src/ui/Settings.tsx`, `src/ui/wallFromModel.ts`, `src/store/useCanvasEditor.ts`,
  `src/store/useNewWizard.ts`. Read in part (the lines cited): `src/ui/CanvasEditor.tsx`, `src/ui/Inspector.tsx`,
  `src/ui/Elevation.tsx`, `src/ui/RoomDrawings.tsx`, `src/ui/Project.tsx`, `src/ui/Output.tsx`, `src/ui/Dialog.tsx`,
  `src/ui/Confirm.tsx`, `src/ui/Wizard.tsx`, `src/ui/shell/AppBar.tsx`, `src/ui/shell/MoreMenu.tsx`,
  `src/shared/planDrag.ts`, `src/ui/CountStepper.tsx`, `src/ui/RunRequests.tsx`, `src/ui/controls.tsx`.
- **Measured:** counts and lists produced by a script over the syntax tree of the audited commit (components, hooks,
  selectors, listeners, imports), by text search, or taken from `data/metrics.json` and `data/dependency-graph.json`.
- **Theoretical:** every statement about cost, risk or what a change would do. Nothing was profiled and no browser was
  run; render and recalculation frequency are not measured (`data/metrics.json`, `unavailable`).
- "Not found in the repo" is written where a thing was looked for and is absent.

## 2. Boundary and entry

The editor is not a route component of its own. It is the part of the shell that stays mounted on every page:

- `src/main.tsx:36` imports `App` after the language dictionary has loaded (`src/main.tsx:35`); `App`
  (`src/ui/App.tsx:69`) renders the bar, the page, the editor, the app-level dialogs, the confirm host and the print host.
- `EditorWork` (`src/ui/shell/EditorWork.tsx:190`) is rendered unconditionally (`src/ui/App.tsx:157`) with
  `active={page === 'editor'}` and hides itself with the `hidden` attribute on its `<main>`
  (`src/ui/shell/EditorWork.tsx:449`). So the Compose panel, the 2D drawing and the results stay mounted and keep
  re-rendering from the store on Projects, Catalog and the other pages; only the 3D view is unmounted there
  (`mount3d` needs `active`, `src/ui/shell/EditorWork.tsx:336`). Verified by reading. Cost on other pages: theoretical,
  not measured.
- The editor's top-level parts outside `EditorWork` are in the bar (`AppBar`, `src/ui/shell/AppBar.tsx:281`: path and
  name, save status, mode switch, estimate, undo, redo, Material, Settings) and in `App` (the dialogs,
  `src/ui/App.tsx:165` to `src/ui/App.tsx:206`).

Measured size of the subsystem: 276 of the 323 components in scope are reachable from `AppBar`, `EditorWork`, the
editor dialogs, `ConfirmHost` and `PrintHost` (editor-component-map.md section 2).

## 3. Layout: what the editor screen is made of

Verified by reading `src/ui/shell/EditorWork.tsx:445` to `src/ui/shell/EditorWork.tsx:618`.

```text
main.work.mode-<compose|build> [.sheet-open] [.sheet-full] [.canvas] [.out-lens]      EditorWork.tsx:446
├─ aside.side  "Compose"  (desktop: side panel; phone: bottom sheet or canvas card)   EditorWork.tsx:451
│   ├─ LensHead                      only with the canvas editor                      EditorWork.tsx:453
│   ├─ .sheet-peek-row: SheetHandle, peek button, PeekActions   hidden with canvas    EditorWork.tsx:465
│   ├─ #sheet-slot                   portal target of Dialog on a phone               EditorWork.tsx:480
│   └─ .side-body: ProjectPanel(mode=compose) or Inspector(mode=compose), Results     EditorWork.tsx:481
├─ section.stage  "Drawing"                                                           EditorWork.tsx:501
│   ├─ LadderPill                    canvas editor, Compose                           EditorWork.tsx:516
│   ├─ PieceList                     project, Compose, list open                      EditorWork.tsx:517
│   ├─ StageTools (2D · 3D · Both, Fronts, Options)                                   EditorWork.tsx:526
│   ├─ .views: PlanView (project) or Elevation (piece)  |  ViewerSlot (lazy 3D)       EditorWork.tsx:535
│   ├─ #count-dock                   canvas editor                                    EditorWork.tsx:554
│   └─ EditBar (Find, Edit, Checks chip, PeekActions)   canvas editor, Compose        EditorWork.tsx:557
├─ #count-dock                       phone without the canvas stage                   EditorWork.tsx:585
├─ .cut-estimate: EstimateChip       phone                                            EditorWork.tsx:589
├─ Output (results tabs)                                                              EditorWork.tsx:593
├─ FindAction, CanvasHints           canvas editor                                    EditorWork.tsx:596
└─ button.lens-out-close             output lens open                                 EditorWork.tsx:607
```

Three independent switches decide what shows:

1. **Piece or project.** `inProject = !!project && !editingItemId` (`src/ui/shell/EditorWork.tsx:210`). It picks
   `ProjectPanel` or `Inspector` in the panel (`src/ui/shell/EditorWork.tsx:482`) and `PlanView` or `Elevation` on the
   stage (`src/ui/shell/EditorWork.tsx:537`). The same expression is derived again in 17 selectors across 11 files of
   `src/ui` (measured by text search for `s.project && !s.editingItemId`), for example `src/ui/Settings.tsx:22`,
   `src/ui/shell/useEditorShortcuts.ts:25`, `src/ui/shell/AppBar.tsx:187`.
2. **Mode.** `useUi.mode` is `compose` or `build` (`src/ui/shell/EditorWork.tsx:213`). It is only a class on `<main>`
   (`src/ui/shell/EditorWork.tsx:448`); the stylesheet decides which of panel, stage and results show in each mode. The
   third former mode, Configure, is the Settings dialog (`src/ui/Settings.tsx:18`), which renders the same components
   with `mode="configure"` (`src/ui/Settings.tsx:68`, `src/ui/Settings.tsx:71`).
3. **Width and device flag.** `phone` (`src/ui/shell/EditorWork.tsx:215`), `short` (`src/ui/shell/EditorWork.tsx:218`),
   `wide` (`src/ui/shell/EditorWork.tsx:224`) and the canvas-editor flag (`src/ui/shell/EditorWork.tsx:235`). On a phone
   the panel is a bottom sheet with three stops (`sheetStop`, `src/ui/shell/EditorWork.tsx:231`), or, with the flag on,
   a card opened from the edit bar (`canvas = canvasFlag && phone`, `src/ui/shell/EditorWork.tsx:236`).

The five heavy children are wrapped in `memo()` once at module level (`src/ui/shell/EditorWork.tsx:51` to
`src/ui/shell/EditorWork.tsx:55`) and are given only stable props, so `EditorWork`'s own state changes pass them by
(the comment at `src/ui/shell/EditorWork.tsx:49` states this intent; that the props are in fact stable was checked for
`openPieces`, a `useCallback` at `src/ui/shell/EditorWork.tsx:346`, and for the literal `mode="compose"`).

### 3.1 The inspector side

- **Piece:** `Inspector` (`src/ui/Inspector.tsx:156`) is a router. Kit → `KitBanner` or `KitEditor`
  (`src/ui/Inspector.tsx:162`); Compose → `SpaceEditor` for the shown selection or `ComposeStart`
  (`src/ui/Inspector.tsx:163`); Configure → one whole-piece editor chosen by `prod.kind`
  (`src/ui/Inspector.tsx:174` to `src/ui/Inspector.tsx:187`) followed by the piece's variables
  (`src/ui/Inspector.tsx:193`). "Shown selection" is the pinned space while the pin is valid, else the selection
  (`useShownId`, `src/ui/Inspector.tsx:134`); the hook also clears a stale pin in an effect (`src/ui/Inspector.tsx:145`).
- **Project:** `ProjectPanel` (`src/ui/Project.tsx:113`) holds both modes in one function; inside a project piece the
  space editor is reused through `InsideEditor` (`src/ui/Inspector.tsx:240`).
- **Project piece settings:** `PieceSettingsDialog` (`src/ui/PieceSettings.tsx:13`) reuses `Inspector`, `MaterialsPanel`
  and `FastenersPanel` in a dialog (measured from its JSX; body not read).

### 3.2 The stage

- **2D, piece:** `Elevation` (`src/ui/Elevation.tsx:90`), an SVG drawn from `useDesign((s) => s.model)`
  (`src/ui/Elevation.tsx:91`).
- **2D, project:** `PlanView` (`src/ui/Project.tsx:1314`) shows the placing, room-drawing and scale banners
  (`src/ui/Project.tsx:1358` to `src/ui/Project.tsx:1409`), the focused problem (`src/ui/Project.tsx:1410`), `RoomPlan`
  (`src/ui/Project.tsx:1411`) and `RoomFront` (`src/ui/Project.tsx:1414`), both in `src/ui/RoomDrawings.tsx`, drawn from
  `s.projectModel` (`src/ui/Project.tsx:1315`).
- **3D:** `ViewerSlot` (`src/ui/shell/ViewerSlot.tsx:42`) is the only editor mount of the lazy viewer
  (`src/ui/shell/ViewerSlot.tsx:7`). It hands the viewer two render props, the quick-count card and the Move-to buttons
  (`src/ui/shell/ViewerSlot.tsx:9`, `src/ui/shell/ViewerSlot.tsx:10`), so `src/viewer` imports nothing from `src/ui`;
  an error boundary swaps in a placeholder (`src/ui/shell/ViewerSlot.tsx:23`). It is the only error boundary in the app: `git grep -n "getDerivedStateFromError\|componentDidCatch\|ErrorBoundary" -- src packages` prints one line, `src/ui/shell/ViewerSlot.tsx:25` (measured after review pass 2; see section 10). A second mount exists outside the editor,
  in the shared-item preview (`src/ui/ShareDialogs.tsx:21`).
- **View choice:** `view` is local state of `EditorWork` (`src/ui/shell/EditorWork.tsx:228`), reset when the window
  crosses 1500 px (`src/ui/shell/EditorWork.tsx:327`); the pure rules are in `src/ui/viewChoice.ts:20`.

### 3.3 Results

`Output` (`src/ui/Output.tsx:30`) is a tab list over `useDesign.tab` (`src/ui/Output.tsx:31`) with six panels
(`src/ui/Output.tsx:92` to `src/ui/Output.tsx:97`). Its numbers come from `useView()` (`src/ui/Output.tsx:38`), the
store-side projection of the open piece or project. On a phone the tabs are collapsed until one is tapped
(`src/ui/Output.tsx:37`); with the canvas editor the same `Output` is shown as a card over the drawing ("output lens",
`src/ui/shell/EditorWork.tsx:278`), found in the DOM by class name (`src/ui/shell/EditorWork.tsx:283`).

## 4. Selection

There is one selection state, in the design store, with two levels: the piece in a project (`selectedItemId`,
`selectedItemIds`) and the space inside a piece (`selectedId`); `drillItemId` marks a project piece whose inside is
being edited (`src/ui/shell/EditorWork.tsx:205` to `src/ui/shell/EditorWork.tsx:209`). Three UI-only refinements live
in `useUi`: the hover preview (`hoverId`), the pin (`pinnedId`) and the entered space (`enteredId`)
(`src/ui/Elevation.tsx:98` to `src/ui/Elevation.tsx:102`). The field definitions belong to batch S2-B.

Ways to change the selection (verified by reading unless marked):

| Mechanism | Where | Store call |
| --- | --- | --- |
| Tap on the piece drawing, one level deeper per tap; Ctrl/Cmd for the innermost | `src/ui/Elevation.tsx:358` | `tapPiece(x, y, deep, enteredId)` (`src/ui/Elevation.tsx:360`) |
| Double click enters a divided space (mouse only) | `src/ui/Elevation.tsx:363` | `useUi.enter` then `select` (`src/ui/Elevation.tsx:371`) |
| Hover preview | `src/ui/Elevation.tsx:375` | `useUi.setHover` (`src/ui/Elevation.tsx:380`) |
| Keyboard on a space of the drawing: each leaf space is a `role="button"` with `tabIndex={0}`, `aria-pressed` and a label with its size (`src/ui/Elevation.tsx:433` to `src/ui/Elevation.tsx:436`) | `src/ui/Elevation.tsx:441` | Enter or Space: `tapPiece` at the centre of the space (`src/ui/Elevation.tsx:448`); Shift+Enter: `select(parentSel(…))`, up one level (`src/ui/Elevation.tsx:445`). Read after review pass 2 |
| Tap a piece on the plan; modifier or Select mode toggles; same spot cycles stacked pieces | `src/ui/RoomDrawings.tsx:604` | `toggleItem` (`src/ui/RoomDrawings.tsx:615`), `select`, the component's name for the single-piece selection action (`src/ui/RoomDrawings.tsx:630`), `tapItem` (`src/ui/RoomDrawings.tsx:632`) |
| Box on empty plan | `src/ui/RoomDrawings.tsx:416` to `src/ui/RoomDrawings.tsx:445` | `selectItems` (`src/ui/RoomDrawings.tsx:443`) |
| Structure tree row, by click or by keyboard (roving tab stop: arrows, Home and End move focus and never select, `src/ui/StructureTree.tsx:15`, `src/ui/StructureTree.tsx:46`, `src/ui/StructureTree.tsx:142`) | `src/ui/StructureTree.tsx:120`, `src/ui/StructureTree.tsx:148`; keys at `src/ui/StructureTree.tsx:76` | `select`; the whole-piece row also calls `exitEntered` |
| Breadcrumb and Up one level | `src/ui/Inspector.tsx:512` to `src/ui/Inspector.tsx:529` | `select` |
| Selection ladder (canvas editor) | crumbs built at `src/ui/shell/EditorWork.tsx:424` to `src/ui/shell/EditorWork.tsx:443` | `select`, `selectItem` |
| Esc, and the ladder's ↑ | `src/ui/upLevel.ts:10` | `exitEntered`, `select(parentOf…)`, `selectItem(null)` |
| Ctrl/Cmd+A | `src/ui/shell/useEditorShortcuts.ts:87` | `selectAll` |
| 3D view, pointer only | mesh click at `src/viewer/ViewerScene.tsx:1587` | `toggleItem`, `tapItem`, `tapPiece` (`src/viewer/ViewerScene.tsx:1591` to `src/viewer/ViewerScene.tsx:1593`); detail in modules/viewer.md |
| 3D view, keyboard | not found in the repo: `git grep -n "tabIndex\|onKeyDown\|onKeyUp" -- src/viewer` prints nothing | none. The only key listener of the viewer outside its drags turns a piece that is already selected (R, Shift+R, `src/viewer/Viewer3D.tsx:251`). The keyboard routes to a selection are the drawing, the plan and the tree in the rows above |

The selection is also read back from the DOM in one place: the canvas card points at the selected part by querying
`.selected` inside the stage (`src/ui/CanvasEditor.tsx:369`).

Reactions to a selection change are written as state adjusted during render in `EditorWork`: the phone sheet opens to
half (`src/ui/shell/EditorWork.tsx:370` to `src/ui/shell/EditorWork.tsx:383`), unless the module flag
`takeKeepSheetClosed()` says a peek-row action asked to keep it closed (`src/ui/shell/EditorWork.tsx:373`; the flag is a
module variable, `src/store/uiStore.ts:188`, set from `src/ui/Project.tsx:566`).

## 5. Event routing map

User event → handler → store action or effect. Verified by reading at the cited lines; "→ model" means the store
rebuilds the model after the action (store internals: batch S2-B).

### 5.1 Navigation and modes

| Event | Handler | Result |
| --- | --- | --- |
| Tap a place in the bar | `src/ui/shell/AppBar.tsx:330` | `setPage` (`src/ui/shell/usePage.ts:23`: hash, state, scroll to top); on a phone Editor also `setMode('compose')` (`src/ui/shell/AppBar.tsx:334`) |
| Browser back/forward, typed hash | `hashchange`, `src/ui/shell/usePage.ts:20` | page state |
| Mode switch | `src/ui/shell/AppBar.tsx:53` | `useUi.setMode` |
| View switch 2D · 3D · Both | `src/ui/shell/EditorWork.tsx:104` | local `setView`; mounts or unmounts the 3D view |
| Doors and fronts, Exploded, Reset view, Look | `src/ui/shell/EditorWork.tsx:125`, `src/ui/shell/EditorWork.tsx:137`, `src/ui/shell/EditorWork.tsx:143`, `src/ui/shell/EditorWork.tsx:163` | `useDesign.setShowFronts`, `setExploded`; `useViewStore.requestFit`; `setLook` |
| Results tab | `src/ui/Output.tsx:78` | `setTab`, or `toggleTab` on a phone |
| Checks chip (canvas editor) | `src/ui/shell/EditorWork.tsx:571` | `setMode('build')` and `setTab('checks')` |
| A check tapped under Checks | `useProblem.show` (`src/ui/Output.tsx:552`) | `EditorWork` sees `tapped` change and brings the drawing forward (`src/ui/shell/EditorWork.tsx:386` to `src/ui/shell/EditorWork.tsx:394`); `PlanView` scrolls into view (`src/ui/Project.tsx:1340`) and shows `ProblemBanner` (`src/ui/Project.tsx:1410`) |
| Steps rail entry | `src/ui/Inspector.tsx:417` | closes Settings, sets mode and tab, or scrolls by DOM query (`src/ui/Inspector.tsx:419`) |

### 5.2 Editing

| Event | Handler | Result |
| --- | --- | --- |
| Type a size in a field | `MmField` (`src/ui/controls.tsx:21`): blur commits (`src/ui/controls.tsx:101`); Enter blurs the field, so the blur commits once (`src/ui/controls.tsx:104`); Escape restores the saved value without committing (`src/ui/controls.tsx:105`); an invalid draft stays on screen, marked `aria-invalid` and tied to its error text by `aria-describedby` (`src/ui/controls.tsx:98`, `src/ui/controls.tsx:99`); the steppers step from the stored value (`src/ui/controls.tsx:76`). Read after review pass 2 | the editor's `onChange` → a design-store action → model |
| Size tag on the drawing (canvas editor) | `src/ui/Elevation.tsx:174`, `src/ui/Elevation.tsx:194` | `openLens(...)` → window event → `EditorWork` opens the card and focuses the field (`src/ui/shell/EditorWork.tsx:259`) |
| Drag a divider on the drawing | `DividerBar`, pointer capture at `src/ui/Elevation.tsx:1181`; size from `partSizeAfterMove` (`src/ui/Elevation.tsx:1110`) | `updateSpace` (`src/ui/Elevation.tsx:202`), one undo step on release (per the doc comment at `src/ui/Elevation.tsx:1123`) |
| In-space quick picks | `src/ui/Elevation.tsx:796` | `updateSpace(selNode.id, changeKind…)` |
| Quick counts − N + | `CountStepper` (`src/ui/CountStepper.tsx:31`) | `useDesign.stepCount` (`src/ui/CountStepper.tsx:43`) |
| Drag a piece on the plan | press `src/ui/RoomDrawings.tsx:578`, move `src/ui/RoomDrawings.tsx:593`, release `src/ui/RoomDrawings.tsx:604`; reducers in `src/shared/planDrag.ts:41` | `moveItemBy` (`src/ui/RoomDrawings.tsx:661`) or `moveSelectionBy` (`src/ui/RoomDrawings.tsx:644`) |
| Arrow keys on a focused piece | `src/ui/RoomDrawings.tsx:546` | `moveItemBy` / `moveSelectionBy` (`src/ui/RoomDrawings.tsx:575`) |
| R, Shift+R, [ and ] on a focused piece | `src/ui/RoomDrawings.tsx:547` to `src/ui/RoomDrawings.tsx:567` | `turnItem`, `setRotation` |
| Turn handle | `TurnHandle` (`src/ui/RoomDrawingParts.tsx:25`), commit at `src/ui/RoomDrawings.tsx:854` | `setRotation` |
| Tap the plan while placing, drawing the room or scaling the picture | `src/ui/RoomDrawings.tsx:453` to `src/ui/RoomDrawings.tsx:461` | `addScalePoint`, `addRoomCorner`, `placeAt` |
| Drag a wall unit up or down in the room front | `src/ui/RoomDrawings.tsx:1077` onward | `setItemHeight` (selected at `src/ui/RoomDrawings.tsx:1079`, called on release at `src/ui/RoomDrawings.tsx:1136`) |
| Drag a catalog item from the piece list | `dragSource` (`src/ui/pieceDrag.ts:141`), used at `src/ui/Project.tsx:1505` | on release over the plan or the 3D floor: `addPieceAt` (`src/ui/pieceDrag.ts:111`) |
| Undo / redo buttons | `src/ui/shell/AppBar.tsx:200`, `src/ui/shell/AppBar.tsx:205` | `undoProject`/`undo`, `redoProject`/`redo` by `inProject` |
| Edit this piece (project) | `src/ui/Project.tsx:514` | `useUi.askSheet('full')` → `EditorWork` sets the sheet stop (`src/ui/shell/EditorWork.tsx:320` to `src/ui/shell/EditorWork.tsx:325`) |

### 5.3 Keyboard shortcuts and global listeners (measured list, handlers read where cited)

| Listener | Registered at | Scope | Does |
| --- | --- | --- | --- |
| `window` `keydown` | `src/ui/shell/useEditorShortcuts.ts:104` | always; guarded by `editorShortcutAllowed` (`src/ui/editorShortcuts.ts:2`) | Ctrl/Cmd+Z, Shift+Z, Y (`src/ui/shell/useEditorShortcuts.ts:30`, `src/ui/shell/useEditorShortcuts.ts:94`); Delete/Backspace asks then removes (`src/ui/shell/useEditorShortcuts.ts:35`); Ctrl/Cmd+D (`src/ui/shell/useEditorShortcuts.ts:69`); Ctrl/Cmd+A (`src/ui/shell/useEditorShortcuts.ts:87`); Esc → `upOneLevel` (`src/ui/shell/useEditorShortcuts.ts:101`) |
| `window` `keydown`, capture | `src/ui/shell/EditorWork.tsx:304` | canvas editor with a card open | Esc closes the card first |
| `window` `keydown`/`keyup`, capture | `src/ui/RoomDrawings.tsx:221` to `src/ui/RoomDrawings.tsx:223` | while the plan is mounted | Esc cancels a drag or turn; Alt state |
| `window` pointer and key listeners | `src/ui/pieceDrag.ts:162` to `src/ui/pieceDrag.ts:167` | during a drag from the piece list | move, drop, cancel, Esc, Alt, block touch scroll |
| `window` `keydown`, capture | `src/ui/Models3D.tsx:581` | while a model is dragged on the plan | Esc cancels the drag and prevents the default (`src/ui/Models3D.tsx:576`) |
| `window` `keydown`, capture | `src/viewer/axisDrag.ts:117`, `src/viewer/pieceDrag.ts:270`, `src/viewer/wallDrag.ts:156`, `src/viewer/wallPictureDrag.ts:195` | during a 3D drag | Esc cancels the drag, prevents the default and stops propagation (`src/viewer/axisDrag.ts:106`, `src/viewer/pieceDrag.ts:251`, `src/viewer/wallDrag.ts:144`, `src/viewer/wallPictureDrag.ts:184`) |
| `window` `keydown` | `src/viewer/Viewer3D.tsx:251` | 3D view with one piece or a group to turn | R and Shift+R turn it; skipped in a field, a dialog or on a plan piece |
| `window` `fb:lens` | `src/ui/CanvasEditor.tsx:422` | while `EditorWork` is mounted | lens requests (section 6) |
| `window` `popstate` | `src/ui/shell/useCardHistory.ts:65` | always | Back closes the phone card |
| `window` `hashchange` | `src/ui/shell/usePage.ts:20`, `src/ui/Share.tsx:34` | always | page; share link |
| `window` `afterprint` | `src/ui/shell/PrintHost.tsx:15` | while printing | unmounts the print sheet |
| `visualViewport` `resize`/`scroll` | `src/ui/CanvasEditor.tsx:459`, `src/ui/CanvasEditor.tsx:460` | canvas editor | writes `--kb` |
| `matchMedia(PHONE)` `change`, at module load | `src/ui/CanvasEditor.tsx:392` | always | blurs the focused field before the layout remounts it |
| `window` `keydown` and `document` `click` | `src/ui/shell/MoreMenu.tsx:109`, `src/ui/shell/MoreMenu.tsx:110` | More menu, acts only while it is open (`src/ui/shell/MoreMenu.tsx:76`) | Esc closes it, stops propagation and moves focus to its button (`src/ui/shell/MoreMenu.tsx:77` to `src/ui/shell/MoreMenu.tsx:81`); arrows, Home and End move through the entries (`src/ui/shell/MoreMenu.tsx:86`); a click outside closes it |
| `document`/`window` pointer and key | `src/ui/Project.tsx:742`, `src/ui/Project.tsx:743` (bubble), `src/ui/ViewOptions.tsx:27` (capture), `src/ui/controls.tsx:560`, `src/ui/controls.tsx:561` (capture), `src/ui/shell/ProjectsPage.tsx:448` (bubble) | an open popover | close on outside press or Esc |

**Esc consumers: 23 key handlers in `src`, plus 2 handlers of the native dialog `cancel` event** (measured after
review pass 2: `git grep -n "Escape" -- src packages`, comment lines left out; `git grep -n "onCancel" -- src` for the
dialogs; none in `packages`). The first version of this section said "four listeners"; those four are marked (*)
and are the ones that decide whether the editor's selection goes up a level.

| Phase | Where the key is tested | Listener or handler | What Esc does there |
| --- | --- | --- | --- |
| capture, `window` (*) | `src/ui/RoomDrawings.tsx:202` | `src/ui/RoomDrawings.tsx:221`, only during a drag or turn | cancels the drag or turn; `preventDefault` |
| capture, `window` (*) | `src/ui/pieceDrag.ts:122` | `src/ui/pieceDrag.ts:165`, during a piece-list drag | ends the drag; `preventDefault`, `stopPropagation` |
| capture, `window` (*) | `src/ui/shell/EditorWork.tsx:298` | `src/ui/shell/EditorWork.tsx:304`, canvas editor with a card open | closes the card; skipped when a dialog is open |
| capture, `window` | `src/ui/Models3D.tsx:576` | `src/ui/Models3D.tsx:581`, during a model drag | cancels the drag |
| capture, `window` | `src/viewer/axisDrag.ts:106`, `src/viewer/pieceDrag.ts:251`, `src/viewer/wallDrag.ts:144`, `src/viewer/wallPictureDrag.ts:184` | `src/viewer/axisDrag.ts:117`, `src/viewer/pieceDrag.ts:270`, `src/viewer/wallDrag.ts:156`, `src/viewer/wallPictureDrag.ts:195` | cancels the 3D drag (four handlers) |
| capture, `window` | `src/ui/ViewOptions.tsx:17` | `src/ui/ViewOptions.tsx:27` | closes the view-options menu, focus to its summary |
| capture, `document` | `src/ui/controls.tsx:547` | `src/ui/controls.tsx:561`, an open info popover | closes it; also blocks a modal dialog's `cancel` while it is open (`src/ui/controls.tsx:559`) |
| element | `src/ui/controls.tsx:105` | `MmField` input | restores the saved value; does not prevent the default, so the key goes on |
| element | `src/ui/Clearances.tsx:65`, `src/ui/OutletDistances.tsx:50`, `src/ui/SizeShareField.tsx:54`, `src/ui/Inspector.tsx:1589`, `src/ui/Inspector.tsx:1635` | five other text fields | restore the saved text |
| element | `src/ui/Dialog.tsx:92` | `SheetDialog`, `src/ui/Dialog.tsx:91` | closes the sheet dialog, only when the key comes from its own element |
| element | `src/ui/Elevation.tsx:735` | the open problem pin | closes the pin; `stopPropagation` |
| element | `src/ui/PieceList.tsx:41` | the piece list | closes the list unless a drag is running |
| bubble, `document` | `src/ui/Project.tsx:737` | `src/ui/Project.tsx:743`, an open piece menu | closes the menu; `stopPropagation` |
| bubble, `document` | `src/ui/shell/ProjectsPage.tsx:439` | `src/ui/shell/ProjectsPage.tsx:448`, a row menu on the Projects page | closes the menu |
| bubble, `window` | `src/ui/shell/MoreMenu.tsx:77` | `src/ui/shell/MoreMenu.tsx:109` | closes the More menu; `stopPropagation` |
| bubble, `window` (*) | `src/ui/shell/useEditorShortcuts.ts:101` | `src/ui/shell/useEditorShortcuts.ts:104` | `upOneLevel`, unless the default was prevented or a dialog is open; the guard also refuses a key from a field or with the More menu open (`src/ui/editorShortcuts.ts:7`, `src/ui/editorShortcuts.ts:11`) |
| native `cancel` | `src/ui/Dialog.tsx:170`, `src/ui/Confirm.tsx:78` | `ModalDialog`, `ConfirmHost` | asks the owner to close; the confirmation answers "no" |

Count: 10 capture listeners, 9 element handlers, 4 bubble listeners. The order inside one phase on the same target
is registration order, which was not run (theoretical). `useEditorShortcuts` re-registers its listener when `page` or `inProject`
changes "so its order among the window's keydown listeners stays as it was" (`src/ui/shell/useEditorShortcuts.ts:23`):
the result depends on registration order. Theoretical risk: a new Esc consumer added in the bubble phase lands before or
after the default depending on mount order.

### 5.4 Drag helpers

| Helper | File | Shape |
| --- | --- | --- |
| Plan gestures | `src/shared/planDrag.ts:41` (`pressPiece`), `src/shared/planDrag.ts:57` (`movePointer`), `src/shared/planDrag.ts:133` (`pressTurn`) | pure reducers over a gesture value; no React, no DOM; unit-tested (1 test file imports it, measured); used by the plan and, per the dependency graph (7 consumers), the 3D view |
| Piece-list drag | `src/ui/pieceDrag.ts:141` | a singleton: module variables `planHit` (`src/ui/pieceDrag.ts:23`), `pending` (`src/ui/pieceDrag.ts:39`), `clickAfterDrag` (`src/ui/pieceDrag.ts:48`); window listeners; the live drag in `usePieceList.drag` |
| Divider drag | `src/ui/Elevation.tsx:1126` | pointer capture on the bar, local state in `Elevation` (`src/ui/Elevation.tsx:217`) |
| Sheet handle | `src/ui/SheetHandle.tsx:56` | pointer handlers, reports a stop through `onStop` |
| Height drag | `src/ui/RoomDrawings.tsx:1081` | local state and refs in `RoomFront`, snapping from `src/core/height` (`src/ui/RoomDrawings.tsx:28`) |
| Model drag on the plan | `src/ui/Models3D.tsx:566` | local state, reuses the plan reducers |
| Photo corners | `src/ui/StraightenPhoto.tsx:76` | window pointer listeners; not read |

### 5.5 Focus and announcements (added after review pass 2)

Verified by reading at the cited lines. Nothing was run with a keyboard or a screen reader, so focus order, focus
visibility and what is announced are not measured.

| Topic | What the code does | Evidence |
| --- | --- | --- |
| Modal dialog focus | `ModalDialog` uses the native `showModal()`, so the browser moves and traps focus; no focus code of its own was found in the shell | `src/ui/Dialog.tsx:158` |
| Sheet dialog focus (phone, Compose) | `SheetDialog` is a non-modal `<dialog open>` with `tabIndex={-1}`. It focuses itself once on mount "so Esc comes here, not to the page". It has no focus trap and no code that returns focus on close (none found in `src/ui/Dialog.tsx:61` to `src/ui/Dialog.tsx:123`), so Tab can leave it for the page behind (theoretical; not run) | `src/ui/Dialog.tsx:82`, `src/ui/Dialog.tsx:83`, `src/ui/Dialog.tsx:88` |
| Sheet dialog Esc scope | Esc closes the sheet only when the event target's nearest `dialog` is the sheet itself; a modal form opened inside it closes itself and the sheet stays | `src/ui/Dialog.tsx:92` to `src/ui/Dialog.tsx:97` |
| More menu focus return | `close(true)` moves focus to the More button before the entry that had it is hidden, so a dialog opened next restores focus there ("audit F-02" in the comment); Esc does the same | `src/ui/shell/MoreMenu.tsx:66` to `src/ui/shell/MoreMenu.tsx:71`, `src/ui/shell/MoreMenu.tsx:81` |
| View options and info popover | Esc closes and focuses the control that opened it | `src/ui/ViewOptions.tsx:20`, `src/ui/controls.tsx:554` |
| Confirmation | A native modal `dialog`; its doc comment says focus returns afterwards; the body was not read | `src/store/confirmStore.ts:5`, `src/ui/Confirm.tsx:78` |
| App notice | `role="status"` when `ok`, `role="alert"` otherwise | `src/ui/App.tsx:48` |
| Save status | `role="status"`; rendered only while `shown` is true, which is the editor page | `src/ui/shell/SaveStatus.tsx:101`, `src/ui/shell/SaveStatus.tsx:103`, `src/ui/shell/AppBar.tsx:377` |
| Size-lock note | `role="status"` | `src/ui/Inspector.tsx:229` |
| Field error | `role="alert"` only when the typed text is valid and the error comes from the caller; a range error typed by the user is tied to the input by `aria-describedby` and is not an alert | `src/ui/controls.tsx:65`, `src/ui/controls.tsx:99`, `src/ui/controls.tsx:121` |
| Selection announcement | `DrawerHead`, debounced 150 ms (section 10) | `src/ui/Inspector.tsx:468` |
| 3D notes | `role="status"` on the drag and size notes of the 3D view; `role="alert"` on the note at line 270 | `src/viewer/ViewerScene.tsx:270`, `src/viewer/ViewerScene.tsx:905`, `src/viewer/ViewerScene.tsx:1988` |
| All live regions | 89 `role="status"`, 49 `role="alert"`, 15 conditional `role={…}` and 10 `aria-live` in `src` (measured with `git grep`; not each read) | for example `src/ui/WizardForm.tsx:236`, `src/ui/CountStepper.tsx:98` |

## 6. Channels that are not props, selectors or store actions

These are the editor's undocumented dependencies: coordination that does not show in a component's props or in a store's
type. Verified by reading.

| Channel | Writer | Reader | Kind |
| --- | --- | --- | --- |
| `fb:lens` window `CustomEvent` | `openLens` (`src/ui/CanvasEditor.tsx:410`), called from `src/ui/Elevation.tsx:174` and `src/ui/Elevation.tsx:194` (and imported by `src/ui/Inspector.tsx:39`) | `useLensRequests` (`src/ui/CanvasEditor.tsx:415`) in `EditorWork` (`src/ui/shell/EditorWork.tsx:259`) | module-level event bus on `window`; the payload carries a function (`focus`) |
| `outLensOn` module flag | `setOutLens` (`src/ui/CanvasEditor.tsx:472`), from an effect in `EditorWork` (`src/ui/shell/EditorWork.tsx:286`) | `useOutLens` (`src/ui/CanvasEditor.tsx:477`) in `Elevation` (`src/ui/Elevation.tsx:313`) | module variable with listeners |
| `planHit` | `registerPlanHit` from an effect in `RoomPlan` (`src/ui/RoomDrawings.tsx:279`) | `dropHit` (`src/ui/pieceDrag.ts:28`), falling back to `viewDropHit` registered by the 3D view (`src/store/pieceListStore.ts:40`) | module variable |
| `keepSheetClosed` | `keepSheetClosedOnce` (`src/ui/Project.tsx:566`) | `takeKeepSheetClosed` during render of `EditorWork` (`src/ui/shell/EditorWork.tsx:373`) | module variable read once; a read with a side effect inside render |
| `sheetAsk` counter | `useUi.askSheet` (`src/ui/Dialog.tsx:79`, `src/ui/Project.tsx:514`) | `EditorWork` (`src/ui/shell/EditorWork.tsx:320`) | store field used as an event |
| `useProblem.tapped` | Checks tab | `EditorWork` (`src/ui/shell/EditorWork.tsx:386`), `PlanView` (`src/ui/Project.tsx:1338`) | store field used as an event |
| held room scan | `holdScan` (`src/ui/roomScanHold.ts:12`) | `heldScanFor` (`src/ui/roomScanHold.ts:22`), used by `src/ui/wallFromModel.ts:6` | module variable |
| `#sheet-slot` | rendered by `EditorWork` (`src/ui/shell/EditorWork.tsx:480`) | `Dialog` finds it with `getElementById` and checks `closest('main').hidden` (`src/ui/Dialog.tsx:37`, `src/ui/Dialog.tsx:38`) | DOM id as an interface |
| `#count-dock` | rendered at `src/ui/shell/EditorWork.tsx:554` or `src/ui/shell/EditorWork.tsx:585` | passed as an element to the viewer (`src/ui/shell/EditorWork.tsx:550`) | element in state (explicit) |
| `data-lens-key` | set by `Group` and `Section` (`src/ui/controls.tsx:377`, `src/ui/controls.tsx:402`) | `lensKeys` reads the panel's DOM under a `MutationObserver` (`src/ui/CanvasEditor.tsx:28`, `src/ui/CanvasEditor.tsx:98`) | the canvas card's jump index is derived from rendered DOM, not from data |
| label text | `<label>` text of a field | `controlByLabel` (`src/ui/CanvasEditor.tsx:428`), used by the size tags (`src/ui/Elevation.tsx:174`) | a translated label is the lookup key for focusing a field |
| class names | `.selected`, `.output`, `.settings-body .inspector`, `.view.front .elevation svg` | `src/ui/CanvasEditor.tsx:369`, `src/ui/shell/EditorWork.tsx:283`, `src/ui/Inspector.tsx:419`, `src/ui/shell/files.ts:50` | DOM queries across component boundaries |
| `dialog[open]`, `details.more[open]` | any open dialog or the More menu | `src/ui/editorShortcuts.ts:11`, `src/ui/shell/useEditorShortcuts.ts:46`, `src/ui/shell/EditorWork.tsx:298` | "is something modal open" is asked of the DOM |
| CSS custom properties | `src/ui/shell/AppBar.tsx:307`, `src/ui/CanvasEditor.tsx:347`, `src/ui/CanvasEditor.tsx:377`, `src/ui/CanvasEditor.tsx:454` | `src/styles.css` | layout values pushed from script |
| store notice text | the design store's `notice` | `SizeLockNote` matches it against translated templates with a regular expression (`src/ui/Inspector.tsx:201` to `src/ui/Inspector.tsx:212`) | a message string is parsed to learn its kind |

Assessment (theoretical): each channel is small and commented, and several exist for a stated reason (the viewer must
not import the UI; a selection change must not open the sheet after Duplicate). Together they mean the canvas editor's
card, the drawing and the panel are coupled through the DOM and module state in ways no type checks. The two with the
weakest contract are `controlByLabel` (breaks silently if a label text changes or two fields share a label) and the
`SizeLockNote` text match (breaks silently if a refusal message is reworded in the store but not here). One test file imports `src/ui/CanvasEditor.tsx` (`tests/canvas-editor.test.ts`, measured); whether it covers
`controlByLabel` was not read.

## 7. Interaction dependency graph

Which parts coordinate, and through what. An edge is listed only where the code was read.

| From | To | Through |
| --- | --- | --- |
| `App` | `EditorWork` | props `active`, `onRender`, `onCatalog`, `onWizardToProject` (`src/ui/App.tsx:157`) |
| `App` | `AppBar` | props `page`, `setPage`, `designOpen`, `onNew` (`src/ui/App.tsx:126`) |
| `App` | New, wizard, fill and render dialogs | local `dialog` union state (`src/ui/App.tsx:71`), callbacks |
| `AppBar` | `EditorWork` | `useUi.mode` (`src/ui/shell/AppBar.tsx:53` → `src/ui/shell/EditorWork.tsx:213`) |
| `AppBar` tools | Settings and Material dialogs | `useUi.settingsOpen`, `materialOpen` (`src/ui/shell/AppBar.tsx:243`, `src/ui/shell/AppBar.tsx:252` → `src/ui/Settings.tsx:20`) |
| `Elevation` / `RoomPlan` / `StructureTree` / `Crumbs` / viewer | `Inspector`, `ProjectPanel`, `EditorWork` peek text and ladder | design-store selection (`selectedId`, `selectedItemId`, `selectedItemIds`, `drillItemId`) |
| `Elevation`, `StructureTree` | each other | `useUi.hoverId`, `pinnedId`, `enteredId` (`src/ui/Elevation.tsx:98`, `src/ui/StructureTree.tsx:35`) |
| `Elevation` size tags | `EditorWork` card, then a field inside `Inspector` | `fb:lens` event, `controlByLabel`, `data-part-id` (`src/ui/Elevation.tsx:196`) |
| `EditorWork` | `Elevation` | `outLensOn` module flag |
| `EditorWork` | `Dialog` (Settings, Material on a phone) | `#sheet-slot`; back through `useUi.sheetAsk` |
| `ProjectPanel` / `PeekActions` | `EditorWork` | `onAdd` callback (`src/ui/shell/EditorWork.tsx:483`), `askSheet`, `keepSheetClosedOnce` |
| `EditorWork` | `PieceList`, `RoomPlan` | `usePieceList.open`, `usePieceList.drag` (`src/ui/shell/EditorWork.tsx:339`, `src/ui/RoomDrawings.tsx:272`) |
| `AddPieceList` rows | `RoomPlan`, viewer | `pieceDrag` singleton, `planHit`, `viewDropHit` |
| `Output` Checks | `EditorWork`, `PlanView`, `ProblemBanner`, `RoomPlan` | `useProblem` store, `useFocusedProblem` (`src/ui/Project.tsx:1337`) |
| `EditorRail` | Settings dialog, mode, results tab | `useUi.setSettingsOpen`, `setMode`, `useDesign.setTab` (`src/ui/Inspector.tsx:422` to `src/ui/Inspector.tsx:428`) |
| `ViewerSlot` | viewer | render props and the dock element (`src/ui/shell/ViewerSlot.tsx:60`) |
| `StageTools` | viewer | `useDesign.exploded`, `showFronts`, `useViewStore.requestFit`, `useLook` (`src/ui/shell/EditorWork.tsx:75` to `src/ui/shell/EditorWork.tsx:80`) |
| `RoomPlan` Clearances toggle | viewer | `useClearances` (`src/ui/RoomDrawings.tsx:169`) |
| any component | `ConfirmHost` | `askConfirm` / `askText` set `useAsk` and await a promise (`src/ui/Confirm.tsx:10`, `src/ui/Confirm.tsx:49`); 25 files import it (measured) |
| Parts, Assembly | `PrintHost` | `useUi.printing`, `printMode`, `printWith` (`src/ui/Output.tsx:190`, `src/ui/Assembly.tsx:206` → `src/ui/shell/PrintHost.tsx:9`) |
| any component | `Notice` | `useUi.setNotice` (`src/ui/App.tsx:42`) |

Shape of the graph (measured): almost all coordination goes through the design store. In scope, 439 `useDesign`
selector calls, 72 `useUi`, 40 `useAccount`; one React context (`ViewOverride`, provided only at
`src/ui/ShareDialogs.tsx:298`). Components rarely pass data down: for example `Inspector` takes one prop
(`src/ui/Inspector.tsx:156`), `Output` and `Elevation` take none in the editor. This is why most components can be moved
between files without rewiring (editor-component-map.md, Extraction column) and also why the store is the real coupling
point (batch S2-B).

## 8. Dialogs: five ways to open one

Verified by reading.

1. **Local union state in `App`:** `dialog` is `null | 'new' | 'wizard' | 'render' | 'wallfill' | 'roomfill'`
   (`src/ui/App.tsx:71`); each dialog's `onClose` clears only itself (`src/ui/App.tsx:167`), because a closing dialog
   fires its close event after the switch (`src/ui/App.tsx:164`).
2. **Flags in `useUi`:** `settingsOpen`, `materialOpen`, `savedDataOpen` (`src/ui/Settings.tsx:20`); opened from the bar
   (`src/ui/shell/AppBar.tsx:243`), the Projects page (`src/ui/shell/ProjectsPage.tsx:229`), the Inspector
   (`src/ui/Inspector.tsx:349`), the boards panel (`src/ui/Dialogs.tsx:435`).
3. **Local state of the opener:** the More menu keeps four booleans and portals its dialogs to `document.body`
   (`src/ui/shell/MoreMenu.tsx:63` to `src/ui/shell/MoreMenu.tsx:72`, `src/ui/shell/MoreMenu.tsx:383` to
   `src/ui/shell/MoreMenu.tsx:392`); `ProjectPanel` keeps `pieceSettings` (`src/ui/Project.tsx:146`).
4. **Their own stores:** the account, assistant and share dialogs are always mounted by `App`
   (`src/ui/App.tsx:197` to `src/ui/App.tsx:200`) and read `useAccount` / `useAssistant`.
5. **The promise API:** `askConfirm` (`src/ui/Confirm.tsx:10`).

`RoomFillDialog` is mounted in two places with separate open state: by `App` for the New dialog's Fill a room
(`src/ui/App.tsx:179`) and by `MoreMenu` with `addTo` for the open project (`src/ui/shell/MoreMenu.tsx:388`).

The shell itself (`Dialog`, `src/ui/Dialog.tsx:8`) has two renderings: a native modal, or on a phone in Compose a
non-modal `<dialog open>` portalled into the editor's sheet (`src/ui/Dialog.tsx:84`), chosen at render time from the DOM
(`src/ui/Dialog.tsx:38`). The two differ in focus handling and in the scope of Esc (section 5.5).

Assessment (theoretical): the variety is workable and each form has a reason, but "which dialog is open" cannot be
answered from state; the code asks the DOM (`dialog[open]`, section 6). Do nothing unless dialog stacking bugs appear;
unifying would be a redistribution of complexity, not a reduction.

## 9. Feature flags and the variants they switch

All three are device preferences in `localStorage`, read through `useSyncExternalStore`, default on, switched in the
More menu (`src/ui/shell/MoreMenu.tsx:330`, `src/ui/shell/MoreMenu.tsx:342`, `src/ui/shell/MoreMenu.tsx:354`).

| Flag (key) | Hook | New variant (flag on, the default) | Old variant (flag off) | Where the switch is |
| --- | --- | --- | --- | --- |
| `fb:canvasEditor` | `useCanvasEditor` (`src/store/useCanvasEditor.ts:29`) | phone only: selection ladder, edit bar, card with jump index, output lens, Find an action, hints | phone bottom sheet with peek row and three stops | `canvas = canvasFlag && phone` (`src/ui/shell/EditorWork.tsx:236`), 25 lines of `EditorWork` mention `canvas` (measured by text search); `useCanvas()` (`src/ui/CanvasEditor.tsx:383`) is called at `src/ui/Elevation.tsx:158`, `src/ui/controls.tsx:355`, `src/ui/MoveTo.tsx:24` and `src/ui/Project.tsx:1880` |
| `fb:newWizard` | `useNewWizard` (`src/store/useNewWizard.ts:24`) | `WizardForm` (`src/ui/WizardForm.tsx:41`), one live form | `Wizard` (`src/ui/Wizard.tsx:114`), step by step | `const Body = newWizard ? WizardForm : Wizard` (`src/ui/Wizard.tsx:67`) |
| `fb:catalogFinder` (`src/store/useCatalogFinder.ts:10`) | `useCatalogFinder` (`src/store/useCatalogFinder.ts:29`) | search-first layout: `FinderPage`, `StartFinder` | grouped layout: `StartGrouped` | `src/ui/Catalog.tsx:266`, `src/ui/CatalogPage.tsx:111`, also read in `src/ui/MaterialDialog.tsx:153` |

Consequences (measured where numbers are given, otherwise theoretical):

- Both variants of each flag are live production code. The old wizard body is 276 lines and the new one 371
  (`src/ui/Wizard.tsx:114`, `src/ui/WizardForm.tsx:41`); they share `src/ui/wizardParts.tsx`. The old phone sheet is not
  a separate component: it is the `!canvas` branches inside `EditorWork` plus `SheetHandle` (`src/ui/SheetHandle.tsx:40`).
- `useLens` once filtered the panel to one block; the filter is gone ("no per-block filtering", `src/ui/CanvasEditor.tsx:81`)
  but `applyLens` is still exported (`src/ui/CanvasEditor.tsx:48`). Text search finds no caller in `src`; its only
  callers are in `tests/canvas-editor.test.ts:46` (measured). It is a candidate for the bloat batch (S2-G).
- Removing a variant is a product decision recorded in the flags' own comments (`src/store/useNewWizard.ts:6`); this
  audit does not recommend it, only notes that each flag doubles the paths the find-it tests must cover.

## 10. Feedback and validation in the editor

Discovered mechanisms (verified by reading where cited, otherwise from the component map):

| Mechanism | Where | Source of truth |
| --- | --- | --- |
| App notice with Dismiss | `Notice` (`src/ui/App.tsx:41`) | `useUi.notice` |
| Save status | `SaveStatus` (`src/ui/shell/SaveStatus.tsx:28`), `role="status"` (`src/ui/shell/SaveStatus.tsx:103`) | its own `save` state, set by the two autosave effects (`src/ui/shell/SaveStatus.tsx:75` to `src/ui/shell/SaveStatus.tsx:78`, `src/ui/shell/SaveStatus.tsx:91` to `src/ui/shell/SaveStatus.tsx:96`); one text for every failure (`src/ui/shell/SaveStatus.tsx:21`); nothing is rendered off the editor page (`src/ui/shell/SaveStatus.tsx:101`). Read after review pass 2; the flow is [flows/flow-autosave.md](flows/flow-autosave.md) |
| Error and warning badge on the mode switch and the Checks tab | `src/ui/shell/AppBar.tsx:56`, `src/ui/Output.tsx:49` | `useCheckCounts` (`src/ui/shell/checkCounts.ts:12`), `useView().diagnostics` (`src/ui/Output.tsx:39`) |
| Checks list | `Checks` (`src/ui/Output.tsx:543`) | model diagnostics |
| Problem pins on the piece drawing | `src/ui/Elevation.tsx:327` | model diagnostics |
| Focused project problem with repairs | `ProblemBanner` (`src/ui/ProblemBanner.tsx:17`), `ProblemOutline` (`src/ui/ProblemBanner.tsx:119`) | `useProblem`, `useFocusedProblem` |
| Steps rail state per stage | `EditorRail` (`src/ui/Inspector.tsx:399`) | `s.model.diagnostics` (`src/ui/Inspector.tsx:400`) |
| Size-lock note | `SizeLockNote` (`src/ui/Inspector.tsx:218`) | store `notice` text, matched by pattern |
| Field-level range error | `MmField` (`src/ui/controls.tsx:21`), `ErrorAlert` (`src/ui/controls.tsx:634`) | local draft |
| Fold opens on an error in it | `pieceErrors`, `POSITION_ERRORS` (`src/ui/Project.tsx:907`, `src/ui/Project.tsx:919`) | diagnostic codes listed in the UI |
| Selection announcement for screen readers | `DrawerHead` (`src/ui/Inspector.tsx:468`) | local, 150 ms debounce |
| Exports blocked while the piece has an error | `blocked` (`src/ui/shell/MoreMenu.tsx:59`) disables the front-view SVG and the Fusion script and shows the reason in the entry and its `title` (`src/ui/shell/MoreMenu.tsx:242`, `src/ui/shell/MoreMenu.tsx:250`, `src/ui/shell/MoreMenu.tsx:254`). The design and project JSON files are not gated ([flows/flow-export-files.md](flows/flow-export-files.md)). Read after review pass 2 | the piece model's diagnostics only, not the merged view |
| A render exception | **No mechanism outside the 3D view.** The one error boundary is `src/ui/shell/ViewerSlot.tsx:25`; no boundary wraps `App`, `EditorWork`, `Inspector`, `ProjectPanel`, the dialogs or the lazy pages, and no global error handler exists (`git grep -n "onUncaughtError\|window.onerror\|addEventListener('error'\|unhandledrejection" -- src` prints nothing) | none. What the user sees after such an exception was not run (theoretical: an empty page with no message) |

The error counts are computed three times from the same diagnostics, each with its own filter: `useCheckCounts`
(`src/ui/shell/checkCounts.ts:14`), `Output` (`src/ui/Output.tsx:39`) and `EditorRail` (`src/ui/Inspector.tsx:404`).
Diagnostics themselves come from the store's model; no UI code was found that creates a diagnostic (text search for
`severity:` object literals in `src/ui` was not run; this is stated from the files read).

## 11. ADR-004 check: does UI code compute geometry?

Rule: every view and list is a projection of `buildModel()`; UI code never computes geometry. Method: the drawing files
were read at the lines cited, and `src/ui` was searched for `Math.` and for coordinate arithmetic near JSX. This is a
reading of the main drawings, not a proof for all 113 files.

**No violation found** in the main paths:

- `Elevation` draws `s.model` (`src/ui/Elevation.tsx:91`) and takes panel outlines from `frontOutline` in the core
  (`src/ui/Elevation.tsx:49`); hit-testing uses core functions on the model (`pathAt`, `src/ui/Elevation.tsx:367`). Its
  own arithmetic is view layout: padding and font size from the bounds (`src/ui/Elevation.tsx:121`,
  `src/ui/Elevation.tsx:156`), pixel scale (`src/ui/Elevation.tsx:269`), card placement in screen pixels
  (`cardCorner`, `src/ui/CountStepper.tsx:126`).
- `RoomPlan` draws `pm.pieces`, `pm.zones` and `pm.models` from the project model (`src/ui/RoomDrawings.tsx:146`,
  `src/ui/RoomDrawings.tsx:306` to `src/ui/RoomDrawings.tsx:310`); snapping and drop targets come from the core
  (`dropTarget`, imported at `src/ui/RoomDrawings.tsx:27`; `dropNewPiece`, `src/ui/pieceDrag.ts:35`). The view box maths
  (`src/ui/RoomDrawings.tsx:312` to `src/ui/RoomDrawings.tsx:321`) is framing.
- Screen-to-millimetre conversion through the SVG matrix (`src/ui/Elevation.tsx:351`, `src/ui/Models3D.tsx:537`) is
  input mapping.

**Borderline cases** (geometry-like calculation outside `buildModel()`, each for a transient or derived purpose):

| Case | Where | Why it is borderline | Assessment |
| --- | --- | --- | --- |
| Live turn preview rotates the piece's footprint | `turnedFootprint` (`src/shared/planDrag.ts:189`), used at `src/ui/RoomDrawingParts.tsx:55` | a rotation in whole millimetres done in `src/shared`, not in the core; the committed turn goes through `setRotation` and the model | preview only; acceptable, but a second rotation implementation beside the core's (whether they can disagree by a millimetre was not checked) |
| Divider drag computes the new part size | `partSizeAfterMove` (`src/ui/Elevation.tsx:1110`) | millimetre rounding and the 10 mm snap live in a UI file | an input rule, exported and pure; the result is committed through `updateSpace` |
| Room drawings derive from `project.room` through core helpers at render | `setRooms(project)` (`src/ui/RoomDrawings.tsx:296`), `wallEnds` (`src/ui/RoomDrawings.tsx:930`), `roomFrontView` (`src/ui/RoomDrawings.tsx:1076`) | the room is drawn from the document through core functions called by the component, not from a field of the built project model | the functions are in `src/core`, so the rule's intent (no geometry maths in UI) holds; whether the project model already carries the same data was not checked (batch S2-A) |
| A piece being dragged from the list is built in the UI layer | `placeItem(makeItem(...))` (`src/ui/pieceDrag.ts:78`) | constructs a project item outside the store for the drag ghost | core functions; the real add goes through `addPieceAt` (`src/ui/pieceDrag.ts:111`) |
| The SVG export serialises the on-screen drawing | `downloadFrontSvg` (`src/ui/shell/files.ts:49` to `src/ui/shell/files.ts:55`) | an export produced from the rendered DOM rather than from the model | it is a projection of a projection; it returns false when no elevation is on screen, so the export depends on what is mounted |
| Fill wizards and the optimizer | `src/ui/RoomFill.tsx:201` (`toInput`), `src/ui/Optimizer.tsx:40` | not read | not assessed |

## 12. Intended versus actual

Compared with `docs/architecture.md` ("Shell: places, modes and the phone sheet") and the rules in `CLAUDE.md`.

| Intended | Actual | Verdict |
| --- | --- | --- |
| Pages by hash; Catalog, Gaps and Info lazy | six pages (`src/ui/shell/usePage.ts:3`), four lazy including the Optimizer (`src/ui/App.tsx:30` to `src/ui/App.tsx:33`) | matches; the document omits the Optimizer |
| Shell code cited inside `App.tsx` at lines 159 to 926 | `src/ui/App.tsx` has 212 lines; the code is in `src/ui/shell/` | document references are stale (the move is G-500, per `src/ui/App.tsx:64`) |
| Two modes, hidden on phones where the bottom nav sets them | `src/ui/shell/AppBar.tsx:334`; `ModeSwitch` only when not phone (component map) | matches |
| `main.work.mode-<mode>` with `aside.side`, `#sheet-slot`, `.side-body` | `src/ui/shell/EditorWork.tsx:446` to `src/ui/shell/EditorWork.tsx:481` | matches |
| Sheet stops peek, half, full; selection opens to half; `askSheet` for full | `src/ui/shell/EditorWork.tsx:231`, `src/ui/shell/EditorWork.tsx:383`, `src/ui/shell/EditorWork.tsx:324` | matches for the sheet; the document does not describe the canvas editor, which is the phone default (`src/store/useCanvasEditor.ts:14`) |
| The 3D viewer stays lazy and mounts only when visible (ADR-014) | `src/ui/shell/ViewerSlot.tsx:7`, `mount3d` (`src/ui/shell/EditorWork.tsx:336`) | matches in the editor |
| The viewer imports nothing from the UI (ADR-230) | render props at `src/ui/shell/ViewerSlot.tsx:9` | matches from the UI side |
| Zustand selectors return stable references | scan of 601 selector calls: none returns a new reference | matches (within the scan's limit, section 1 of the component map) |
| Online features only in `src/online`, imported only dynamically | `src/ui/ProductPicker.tsx:22`, `src/ui/SellerLinks.tsx:51`; no static import | matches for imports of `src/online`; account and assistant UI talk to `src/store` (batch S2-B) |
| Every view is a projection of `buildModel()` | section 11 | no violation found; five borderline cases |
| Not stated anywhere | the module-level channels of section 6; start-up load and autosave inside `SaveStatus`; 22 UI files importing `src/persist` | undocumented dependencies |

## 13. Rendering cost (theoretical, not measured)

- The editor's heavy children are memoised and subscribe to the store themselves, so the main cost driver is what each
  subscribes to. 78 selectors in scope return a whole object (`s.design`, `s.project`, `s.model`, `s.projectModel`), and
  the largest components are among them: `Elevation` (`src/ui/Elevation.tsx:91`, `src/ui/Elevation.tsx:92`), `RoomPlan`
  (`src/ui/RoomDrawings.tsx:180`), `ProjectPanel` (`src/ui/Project.tsx:120`), `Inspector` (`src/ui/Inspector.tsx:157`).
  Each edit therefore re-runs these render functions in full. That is expected for the drawings (they show the model);
  for the panels it means a 300 to 500 line function per keystroke commit. `MmField` commits on blur or Enter, not per
  key (`src/ui/controls.tsx:21`, doc comment), which bounds the frequency.
- `EditorWork` stays mounted and subscribed on every page (section 2).
- `useLens` runs a `MutationObserver` over the whole panel subtree while the canvas editor is on
  (`src/ui/CanvasEditor.tsx:98` to `src/ui/CanvasEditor.tsx:106`) and re-queries `[data-lens-key]` on each batch of
  mutations; `useLensAnchor` is a layout effect with no dependency list, so it measures on every render of
  `EditorWork` while the card is open (`src/ui/CanvasEditor.tsx:366` to `src/ui/CanvasEditor.tsx:379`).
- `Elevation` has five layout effects that read layout (`getBoundingClientRect`) after render
  (`src/ui/Elevation.tsx:248` to `src/ui/Elevation.tsx:310`).
- During a piece drag on the plan, each pointer move sets state in `RoomPlan` (`src/ui/RoomDrawings.tsx:600`), which
  re-renders the 757-line function; the piece-list drag avoids redundant updates explicitly
  (`src/ui/pieceDrag.ts:94`).

None of this is a finding of slowness. It is where to look first if a profile is taken (allowed only on the user's
request, `browser-on-demand`).

## 14. Tests that protect the editor UI (measured; detail in testing-audit.md)

- 120 `tests/find-it/*.test.tsx` files render the whole `App` at 390 and 1280 px in jsdom
  (`tests/find-it/setup.tsx:107`). They are the main protection and they bind to visible text and roles, so they survive
  moving a component between files.
- Tests that import a UI file directly exist for 40 of the 117 TypeScript files in scope (measured). Of the eight largest
  files: `src/ui/Inspector.tsx` 4 test files, `src/ui/Elevation.tsx` 4, `src/ui/CatalogPage.tsx` 1,
  `src/ui/RunRequests.tsx` 1, `src/ui/Editors.tsx` 1, `src/ui/Dialogs.tsx` 1, `src/ui/Project.tsx` 0,
  `src/ui/RoomDrawings.tsx` 0.
- The pure parts are unit-tested: `src/shared/planDrag.ts` (1 file), `src/ui/viewChoice.ts` (2),
  `src/ui/editorShortcuts.ts` (1), `src/ui/CountStepper.tsx` `cardCorner` (`tests/card-corner.test.ts`).
- Not protected by a direct test (measured: no test imports the file): `src/ui/shell/EditorWork.tsx`,
  `src/ui/shell/useCardHistory.ts`, `src/ui/shell/useEditorShortcuts.ts`, `src/ui/upLevel.ts`, `src/ui/wallFromModel.ts`
  (`src/ui/pieceDrag.ts` has one, `tests/catalog-drop-3d.test.ts`). jsdom has no layout, so pointer geometry on the SVG
  drawings, the sheet stops and the card anchor can only be exercised by the browser scripts in `tools/*/find-it.mjs`,
  which are not part of CI (`CLAUDE.md`, Commands).

## 15. What this means for decomposition (theoretical)

Stated here for the synthesis batches; verdicts and tests belong to stage 3.

1. **File splits that only redistribute, at low risk:** `src/ui/Inspector.tsx` and `src/ui/Editors.tsx` by editor;
   `src/ui/Dialogs.tsx` into the New dialog and the boards panel, with `Dialog` imported from `src/ui/Dialog.tsx`;
   `src/ui/Project.tsx` by its nine parts. The components already read the store themselves, so no prop rewiring is
   needed. Benefit: navigation and review size. They do not reduce complexity.
2. **Changes that could reduce complexity:** a single `inProject` selector in place of 17 copies; one undo/redo helper
   in place of two (`src/ui/shell/AppBar.tsx:200`, `src/ui/shell/useEditorShortcuts.ts:11`); one error-count helper in
   place of three (section 10); typed replacements for `controlByLabel` and the `SizeLockNote` text match.
3. **Hard, and not worth doing without browser acceptance scripts in place:** the gestures of `RoomPlan`, `RoomFront`
   and `Elevation`.
4. **Do nothing:** `App` (already thin), `src/shared` (already pure), `src/ui/controls.tsx` (cohesive, 54 consumers),
   the dialog-opening variety (section 8), the memo wrappers in `EditorWork`.

## 16. Limitations and what was not verified

- About a third of `src/ui` by lines was read; the rest is known from its declarations, doc comments, hooks and JSX as
  listed by the script. Statements in this document cite lines that were read; where a doc comment was the source it
  says so.
- The store side of every action named here (what `tapPiece`, `moveItemBy` and the others do, and when the model is
  rebuilt) was not read: batch S2-B.
- The viewer side of the render props, of `viewDropHit` and of `useViewStore` was not read: batch S2-D.
- No run-time measurement: render counts, effect timing and listener order are from reading.
- The selector scan cuts a selector at 140 characters and does not follow selectors defined outside the call.
- `src/styles.css` was not analysed beyond counts; which rules implement the mode and sheet layouts was not traced.
- The find-it test attribution is by file name.
- `MaterialFields`, `RunHandlesAndSinks`, `RoomSection` beyond its outline, the fill wizards and `Gaps.tsx` were not
  read. `SaveStatus` was not read when this document was first written (batch S2-C); it was read in full
  (`src/ui/shell/SaveStatus.tsx:1` to `src/ui/shell/SaveStatus.tsx:112`) for the corrections after review pass 2, as
  were the lines cited in sections 5.3, 5.5 and 10 that are marked so.
- Keyboard, focus and announcement behaviour (sections 4, 5.3 and 5.5) was read, not run: no keyboard walk, no
  screen reader, no focus-visibility check. Not read at all: the plan keyboard handlers beyond the lines cited, the
  body of `ConfirmHost`, and the live regions counted in section 5.5 other than the ones cited there.
