# Editor component map (batch S2-C)

Audited commit: `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Scope: every React component under `src/ui/` (and the entry `src/main.tsx`). The 3D viewer components are mapped in [modules/viewer.md](modules/viewer.md) (batch S2-D); the narrative is in [editor-architecture.md](editor-architecture.md); the per-file table is in [modules/ui.md](modules/ui.md); the machine-readable form of this document is [data/component-tree.json](data/component-tree.json).

## 1. Method and labels

- **Measured (script):** component boundaries, line ranges, props text, `useState`/`useEffect`/selector calls with their lines, JSX children and the condition around each JSX use, imports used from `src/core` and `src/persist`. They come from the syntax tree of each file at the audited commit (TypeScript compiler API 5.9.3, no type checker), produced by a throw-away script kept outside the repository. A component is a top-level function, arrow function or class with a capitalised name that contains JSX. Nested render callbacks are counted inside their component.
- **Parent is a heuristic (stated after review pass 2).** In [data/component-tree.json](data/component-tree.json) `parent` is the first component whose JSX names the component, in file path order. For the 84 components with more than one renderer that is an arbitrary one: `Dialog` has parent `AccountDialogState`, `MmField` has `ListCard`, `Group` has `MaterialsPanel`, and `Viewer3D` has `SharedItemFor` although the editor mounts it from `ViewerSlot` (`src/ui/shell/ViewerSlot.tsx:7`). The field `renderedBy` lists every renderer of those components (derived by script from the same JSX data: `parent` followed by `otherParents`); a consumer that builds the editor tree must use it. The *Rendered by* cells of this document already list every renderer. Not seen by the script: a component passed as a prop or a render callback.
- **Verified by reading:** rows marked so in the *Source* column, and every statement in sections 3 and 4.
- **Doc comment:** the responsibility is the first sentence of the component's own doc comment in the source, quoted, not re-verified line by line.
- **Inferred:** the responsibility was written from the component's name, props and JSX children; the body was not read in full.
- **Theoretical:** every *Render cost* and *Extraction* cell. Nothing in this document was profiled; render and recalculation frequency are listed as unavailable in `data/metrics.json`.
- **Tests:** "imports the file" is measured (the test file imports that source file). "App-level, matched by name" is a heuristic: all 120 `tests/find-it/*.test.tsx` files render the whole `App` through `tests/find-it/setup.tsx:107`, and a test is listed for a file when its name matches the feature; the tests were not read one by one.
- **Selectors:** each store selector in scope was scanned for `filter`, `map`, `slice`, object or array literals and `?? []`. Result: no selector that returns a new reference was found (601 selector calls on the Zustand stores; the scan cuts a selector at 140 characters, so a longer multi-line selector is checked only on its first part). 78 selectors return a whole store object (`s.design`, `s.project`, `s.model`, `s.projectModel`): stable references, but they change on every edit (section 5).

## 2. What exists (discovered, measured)

323 components in 90 files; 276 are reachable from the editor shell (`AppBar`, `EditorWork`, the editor dialogs, `ConfirmHost`, `PrintHost`), the rest belong to the other pages (Projects, Catalog, Optimizer, Information, Gaps, account, share).

| Kind (requirement 6 word) | Count | Examples (file:line) |
| --- | --- | --- |
| form | 47 | `MaterialFields` src/ui/MaterialDialog.tsx:108; `FrameEditor` src/ui/Editors.tsx:521; `RunHandlesAndSinks` src/ui/RunRequests.tsx:694; `Editor` src/ui/MeshEditDialog.tsx:112 |
| panel | 46 | `RoomSection` src/ui/Project.tsx:1726; `MaterialsPanel` src/ui/Dialogs.tsx:303; `ShoppingList` src/ui/Shopping.tsx:98; `Parts` src/ui/Output.tsx:104 |
| control | 45 | `FieldInput` src/ui/wizardParts.tsx:220; `MmField` src/ui/controls.tsx:21; `InfoTip` src/ui/controls.tsx:519; `SheetHandle` src/ui/SheetHandle.tsx:40 |
| helper-component | 39 | `FastenerRow` src/ui/Fasteners.tsx:69; `LineProduct` src/ui/Shopping.tsx:511; `FamilyBlock` src/ui/CatalogPage.tsx:873; `Line` src/ui/Shopping.tsx:389 |
| feedback | 30 | `ProblemBanner` src/ui/ProblemBanner.tsx:17; `TemplateNotice` src/ui/TemplateRevision.tsx:52; `SaveStatus` src/ui/shell/SaveStatus.tsx:28; `BackupReminder` src/ui/SavedData.tsx:448 |
| dialog | 30 | `AccountDialogState` src/ui/AccountDialog.tsx:74; `RenderDialog` src/ui/RenderDialog.tsx:29; `AppearanceDialog` src/ui/Appearance.tsx:27; `SharedItemFor` src/ui/ShareDialogs.tsx:154 |
| overlay | 26 | `PlanModels` src/ui/Models3D.tsx:552; `RoomOutline` src/ui/RoomDrawings.tsx:907; `FindAction` src/ui/FindAction.tsx:35; `DividerBar` src/ui/Elevation.tsx:1126 |
| toolbar | 11 | `AppBar` src/ui/shell/AppBar.tsx:281; `StageTools` src/ui/shell/EditorWork.tsx:58; `EditorPath` src/ui/shell/AppBar.tsx:99; `EditorTools` src/ui/shell/AppBar.tsx:186 |
| page | 9 | `CatalogPage` src/ui/CatalogPage.tsx:100; `ProjectsPage` src/ui/shell/ProjectsPage.tsx:52; `PrintSheet` src/ui/PrintSheet.tsx:27; `GapsPage` src/ui/Gaps.tsx:46 |
| canvas | 9 | `RoomPlan` src/ui/RoomDrawings.tsx:106; `Elevation` src/ui/Elevation.tsx:90; `RoomFront` src/ui/RoomDrawings.tsx:1018; `SheetSvg` src/ui/Sheets.tsx:283 |
| selection | 8 | `SelectionCard` src/ui/Selection.tsx:20; `Tree` src/ui/StructureTree.tsx:27; `ComposeStart` src/ui/Inspector.tsx:270; `Crumbs` src/ui/Inspector.tsx:485 |
| menu | 6 | `MoreMenu` src/ui/shell/MoreMenu.tsx:35; `PieceMenu` src/ui/Project.tsx:681; `RowMenu` src/ui/shell/ProjectsPage.tsx:424; `AccountRowActions` src/ui/Account.tsx:96 |
| inspector | 5 | `ProjectPanel` src/ui/Project.tsx:113; `SpaceEditor` src/ui/Inspector.tsx:539; `Inspector` src/ui/Inspector.tsx:156; `KitEditor` src/ui/KitPanel.tsx:37 |
| wizard | 5 | `RoomFill` src/ui/RoomFill.tsx:291; `WizardForm` src/ui/WizardForm.tsx:41; `Wizard` src/ui/Wizard.tsx:114; `WallFill` src/ui/WallFill.tsx:158 |
| modal | 2 | `ModalDialog` src/ui/Dialog.tsx:125; `ConfirmHost` src/ui/Confirm.tsx:49 |
| viewport | 2 | `ViewerSlot` src/ui/shell/ViewerSlot.tsx:42; `ViewerBoundary` src/ui/shell/ViewerSlot.tsx:23 |
| shell | 1 | `App` src/ui/App.tsx:69 |
| sidebar | 1 | `PieceList` src/ui/PieceList.tsx:10 |
| screen | 1 | `EditorWork` src/ui/shell/EditorWork.tsx:190 |

Elements of requirement 6 and whether they exist:

| Element | Found | Where |
| --- | --- | --- |
| Screen | yes | `EditorWork` src/ui/shell/EditorWork.tsx:190 (the editor page, kept mounted and `hidden` on other pages, src/ui/shell/EditorWork.tsx:449) |
| Toolbar | yes | `AppBar` src/ui/shell/AppBar.tsx:281, `StageTools` src/ui/shell/EditorWork.tsx:58, `EditBar` src/ui/CanvasEditor.tsx:216, `ZoneToolbar` src/ui/Clearances.tsx:171 |
| Panel | yes | the Compose panel `aside.side` src/ui/shell/EditorWork.tsx:451 holding `ProjectPanel` or `Inspector`; results `Output` src/ui/Output.tsx:30 |
| Sidebar | yes | `PieceList` src/ui/PieceList.tsx:10 (beside the plan; a sheet on a phone) |
| Inspector | yes | `Inspector` src/ui/Inspector.tsx:156, `InsideEditor` src/ui/Inspector.tsx:240, `ProjectPanel` src/ui/Project.tsx:113 |
| Dialog | yes | `Dialog` src/ui/Dialog.tsx:8 and its users (Settings, Material, New, wizard, fills, Render, piece settings, …) |
| Modal | yes | `ModalDialog` src/ui/Dialog.tsx:125 (`showModal`), `ConfirmHost` src/ui/Confirm.tsx:49 |
| Menu | yes | `MoreMenu` src/ui/shell/MoreMenu.tsx:35, `PieceMenu` src/ui/Project.tsx:681, `ViewOptions` src/ui/ViewOptions.tsx:10, `RowMenu` src/ui/shell/ProjectsPage.tsx:424 |
| Wizard | yes | `Wizard` src/ui/Wizard.tsx:114 and `WizardForm` src/ui/WizardForm.tsx:41 (two variants), `WallFill` src/ui/WallFill.tsx:158, `RoomFill` src/ui/RoomFill.tsx:291 |
| Canvas | yes, SVG | `Elevation` src/ui/Elevation.tsx:90, `RoomPlan` src/ui/RoomDrawings.tsx:106, `RoomFront` src/ui/RoomDrawings.tsx:1018; no 2D `<canvas>` element draws the editor (a `<canvas>` is used only to probe WebGL, src/ui/shell/ViewerSlot.tsx:16) |
| Viewport | yes | `ViewerSlot` src/ui/shell/ViewerSlot.tsx:42 mounts the lazy `Viewer3D` (src/ui/shell/ViewerSlot.tsx:7) |
| Overlay | yes | quick-count card `CountStepper` src/ui/CountStepper.tsx:31, `ZoneOverlay` src/ui/Clearances.tsx:187, `ProblemOutline` src/ui/ProblemBanner.tsx:119, `TurnHandle` src/ui/RoomDrawingParts.tsx:25, `CanvasHints` src/ui/FindAction.tsx:149 |
| Selection mechanism | yes | tap on the drawings, `StructureTree` src/ui/StructureTree.tsx:18, `Crumbs` src/ui/Inspector.tsx:485, `LadderPill` src/ui/CanvasEditor.tsx:177, `SelectionCard` src/ui/Selection.tsx:20 |
| Editing control | yes | `MmField` src/ui/controls.tsx:21 and the other shared controls in src/ui/controls.tsx:167 onward |
| Configuration form | yes | the whole-piece editors (`CabinetEditor` src/ui/Inspector.tsx:1249 and kin), `SettingsDialog` src/ui/Settings.tsx:18 |
| Feedback and validation | yes | `Notice` src/ui/App.tsx:41, `ProblemBanner` src/ui/ProblemBanner.tsx:17, `Checks` src/ui/Output.tsx:543, `SaveStatus` src/ui/shell/SaveStatus.tsx:28, `ErrorAlert` src/ui/controls.tsx:634, problem pins inside `Elevation` (src/ui/Elevation.tsx:327) |
| Context provider | one | `ViewOverride.Provider` in `SharedItemFor` (src/ui/ShareDialogs.tsx:298); the context is created in src/store/useView.ts:100 and read in src/ui/Output.tsx:113. No other React context is created or provided in `src/ui` (measured: text search for `createContext`, `useContext`, `.Provider`). |

## 3. The UI tree

Measured from JSX. One line per component: `Name` [kind] file:line — the condition in its parent. A component with six or more distinct renderers (the shared controls) is left out of the tree and listed after it. A component already expanded is shown once more as "→ above". `(memo)` marks the five `memo()` wrappers of src/ui/shell/EditorWork.tsx:51; `(lazy)` a `React.lazy` chunk.

```text
main.tsx start() src/main.tsx:34 — after `langReady` (src/main.tsx:35), dynamic import of ./ui/App (src/main.tsx:36)
  App [shell] src/ui/App.tsx:69 — inside StrictMode (src/main.tsx:38)
    AppBar [toolbar] src/ui/shell/AppBar.tsx:281
      EditorPath [toolbar] src/ui/shell/AppBar.tsx:99 — when page === 'editor'
        NameField [control] src/ui/shell/AppBar.tsx:69 — when editingItemId && hasProject
      SaveStatus [feedback] src/ui/shell/SaveStatus.tsx:28
      ModeSwitch [toolbar] src/ui/shell/AppBar.tsx:33 — when page === 'editor' && !phone
      EstimateChip [feedback] src/ui/shell/EstimateChip.tsx:12 — when page === 'editor' && !phone
      EditorTools [toolbar] src/ui/shell/AppBar.tsx:186 — when page === 'editor'
      AccountButton [control] src/ui/Account.tsx:57
      ThemeButton [control] src/ui/shell/AppBar.tsx:262
      MoreMenu [menu] src/ui/shell/MoreMenu.tsx:35
        LanguageMenu [menu] src/ui/shell/LanguageMenu.tsx:47
        AppearanceDialog [dialog] src/ui/Appearance.tsx:27 — when appearance
        ReviewPackDialog [dialog] src/ui/ReviewPack.tsx:27 — when pack
        RoomFillDialog [dialog] src/ui/RoomFill.tsx:272 — when roomFill
          RoomFill [wizard] src/ui/RoomFill.tsx:291 — when open
            Steps [control] src/ui/controls.tsx:463
            Field [control] src/ui/fillParts.tsx:12 — when step === 'room' && !projectRoom
            RoomFeatures [form] src/ui/RoomFeatures.tsx:83 — when step === 'room' && !projectRoom
            Problems [feedback] src/ui/fillParts.tsx:52 — when step === 'room' && !projectRoom
            RefineFields [form] src/ui/fillParts.tsx:193 — when step === 'refine'
              Field [control] src/ui/fillParts.tsx:12 — when (inside a callback or list map) → above
            RowAndTallChoices [form] src/ui/fillParts.tsx:266 — when step === 'refine'
            ResultProblems [feedback] src/ui/fillParts.tsx:91 — when step === 'mixes' && result
            MixCard [helper-component] src/ui/RoomFill.tsx:227 — when result.mixes.length > 0
              MixCardFrame [helper-component] src/ui/fillParts.tsx:145
                MixWarnings [feedback] src/ui/fillParts.tsx:73
            FillFooter [helper-component] src/ui/fillParts.tsx:109
        CopyCodeDialog [dialog] src/ui/ShareCode.tsx:30 — when codeOpen
    Notice [feedback] src/ui/App.tsx:41
    ProjectsPage [page] src/ui/shell/ProjectsPage.tsx:52 — when page === 'projects'
      AccountBadge [feedback] src/ui/Account.tsx:85 — when kind === 'piece'
      AccountRowActions [menu] src/ui/Account.tsx:96 — when kind === 'piece'
      RowMenu [menu] src/ui/shell/ProjectsPage.tsx:424 — when narrow
      OpenFromCode [dialog] src/ui/ShareCode.tsx:120
      DeviceOnlyNotice [feedback] src/ui/SavedData.tsx:373
      RecentlyDeletedList [panel] src/ui/shell/RecentlyDeleted.tsx:22
      OrphanVersions [panel] src/ui/History.tsx:242
      ProjectTemplateList [panel] src/ui/ProjectTemplates.tsx:179
        TemplateNameDialog [dialog] src/ui/ProjectTemplates.tsx:23 — when action
      InYourAccount [panel] src/ui/Account.tsx:155
    PageLoading [feedback] src/ui/App.tsx:34
    CatalogPage [page] src/ui/CatalogPage.tsx:100 — when page === 'catalog' (lazy)
      TemplateEditor [form] src/ui/CatalogPage.tsx:1282 — when editing
      FamilyBlock [helper-component] src/ui/CatalogPage.tsx:873 — when not: highlightGroups.length === 0
        AccountBadge [feedback] src/ui/Account.tsx:85 — when f.localId → above
        AccountRowActions [menu] src/ui/Account.tsx:96 — when f.localId → above
        ShippedUpdated [feedback] src/ui/CatalogPage.tsx:995 — when f.shippedUpdated
        ItemCard [helper-component] src/ui/CatalogPage.tsx:693 — when (inside a callback or list map)
          ItemPicture [helper-component] src/ui/Catalog.tsx:458 — when ok
      SavedList [panel] src/ui/CatalogPage.tsx:1225
      ProjectTemplateList [panel] src/ui/ProjectTemplates.tsx:179 → above
      DecorBrandList [panel] src/ui/CatalogPage.tsx:1150
        BrandBody [helper-component] src/ui/CatalogPage.tsx:1076 — when brand
      FinderPage [page] src/ui/CatalogPage.tsx:1541 — when if finder
        FinderFilters [control] src/ui/Catalog.tsx:189
        FinderTile [helper-component] src/ui/CatalogPage.tsx:1711 — when not: shown.length === 0
          ItemPicture [helper-component] src/ui/Catalog.tsx:458 → above
        ShowMore [control] src/ui/CatalogPage.tsx:809 — when source === 'templates' && !editing
        FamilyBlock [helper-component] src/ui/CatalogPage.tsx:873 — when open → above
      SaveAsTemplate [dialog] src/ui/CatalogPage.tsx:1047 — when designOpen
        CatalogSaveForm [form] src/ui/SaveToCatalog.tsx:59 — when open
      GroupToggle [toolbar] src/ui/Catalog.tsx:106 — when source === 'templates'
      CatalogActions [toolbar] src/ui/Catalog.tsx:164 — when source === 'templates'
      ShowMore [control] src/ui/CatalogPage.tsx:809 — when source === 'templates' && !editing → above
    OptimizerPage [page] src/ui/Optimizer.tsx:124 — when page === 'optimizer' (lazy)
      Field [control] src/ui/Optimizer.tsx:87 — when (inside a callback or list map)
      MaterialSheets [panel] src/ui/Sheets.tsx:111 — when not: run.status !== 'done'
        SheetSvg [canvas] src/ui/Sheets.tsx:283 — when (inside a callback or list map)
    GapsPage [page] src/ui/Gaps.tsx:46 — when page === 'gaps' (lazy)
      GapRow [helper-component] src/ui/Gaps.tsx:366 — when (inside a callback or list map)
        FragmentNote [helper-component] src/ui/Gaps.tsx:476 — when (inside a callback or list map)
    InfoPage [page] src/ui/Info.tsx:40 — when page === 'info' (lazy)
      Domain [helper-component] src/ui/Info.tsx:11 — when (inside a callback or list map)
    EditorWork [screen] src/ui/shell/EditorWork.tsx:190
      LensHead [panel] src/ui/CanvasEditor.tsx:256 — when canvas
      SheetHandle [control] src/ui/SheetHandle.tsx:40 — when phone
      PeekActions [toolbar] src/ui/Project.tsx:520 — when phone && inProject
      ProjectPanel [inspector] src/ui/Project.tsx:113 — when inProject (memo)
        RunParts [panel] src/ui/Project.tsx:1608 — when if mode === 'configure'
          WorktopOverhang [form] src/ui/RunRequests.tsx:66 — when rp.kind === 'worktop'
            RequestBindButton [control] src/ui/Variables.tsx:105 — when open
              BindControl [dialog] src/ui/Variables.tsx:128
          WorktopEdgeEdit [form] src/ui/RunRequests.tsx:135 — when rp.kind === 'worktop'
            TypedMm [control] src/ui/RunRequests.tsx:570 — when kind !== 'square'
          TrimEdit [form] src/ui/RunRequests.tsx:302 — when (rp.kind === 'crown' || rp.kind === 'pelmet')
            RequestBindButton [control] src/ui/Variables.tsx:105 — when open → above
            ProfileEditor [form] src/ui/RunRequests.tsx:183 — when open
          WorktopCorners [helper-component] src/ui/RunRequests.tsx:1014
          AskRunParts [form] src/ui/RunRequests.tsx:349
            HeightField [control] src/ui/RunRequests.tsx:537 — when !shaped
            ProfileEditor [form] src/ui/RunRequests.tsx:183 — when needsHeight → above
          RunHandlesAndSinks [form] src/ui/RunRequests.tsx:694
            CutoutPlace [helper-component] src/ui/RunRequests.tsx:609 — when (handles.length > 0 || sinks.length > 0 || hobs.length > 0)
              OffsetMm [control] src/ui/RunRequests.tsx:624
            TypedMm [control] src/ui/RunRequests.tsx:570 — when byHeight → above
        ProjectSettingsPanel [panel] src/ui/ProjectSettings.tsx:32 — when if mode === 'configure'
        VariablesPanel [panel] src/ui/Variables.tsx:263 — when if mode === 'configure'
          DesignVariables [helper-component] src/ui/Variables.tsx:412 — when scope === 'design'
            VariableSection [panel] src/ui/Variables.tsx:272
          ProjectVariables [helper-component] src/ui/Variables.tsx:443 — when not: scope === 'design'
            VariableSection [panel] src/ui/Variables.tsx:272 → above
            ValueSets [helper-component] src/ui/Variables.tsx:478 — when vars.length > 0
              SetCard [form] src/ui/Variables.tsx:556 — when (inside a callback or list map)
              SavedNote [feedback] src/ui/Variables.tsx:704 — when saved
        DefinitionListsPanel [panel] src/ui/DefinitionLists.tsx:28 — when if mode === 'configure'
          ListCard [form] src/ui/DefinitionLists.tsx:52 — when (inside a callback or list map)
        FastenersPanel [panel] src/ui/Fasteners.tsx:37 — when if mode === 'configure'
          FastenerRow [helper-component] src/ui/Fasteners.tsx:69 — when ready
        SaveProjectTemplate [helper-component] src/ui/ProjectTemplates.tsx:118 — when if mode === 'configure'
          SaveTemplateForProject [helper-component] src/ui/ProjectTemplates.tsx:122
            TemplateNameDialog [dialog] src/ui/ProjectTemplates.tsx:23 — when draft → above
        CompatRules [feedback] src/ui/CompatRules.tsx:51 — when if mode === 'configure'
        SelectTip [control] src/ui/RoomDrawingParts.tsx:188 — when project.items.length > 0
        SelectionCard [selection] src/ui/Selection.tsx:20
          GroupName [control] src/ui/Selection.tsx:442 — when isGroup
          MoveToButtons [control] src/ui/MoveTo.tsx:13 — when pieceIds.length >= 2
          CommonToggles [control] src/ui/Selection.tsx:274
          ConnectToggle [control] src/ui/Selection.tsx:234 — when pieceIds.length === 2
          GroupSize [control] src/ui/Selection.tsx:350 — when isGroup
        LockChip [control] src/ui/Project.tsx:588 — when item
        PieceMenu [menu] src/ui/Project.tsx:681 — when item
          ReplaceDialog [dialog] src/ui/Replace.tsx:27 — when dialog === 'replace'
            ItemPicture [helper-component] src/ui/Catalog.tsx:458 — when not: shown.length === 0 → above
          SaveToCatalogDialog [dialog] src/ui/SaveToCatalog.tsx:17
            CatalogSaveForm [form] src/ui/SaveToCatalog.tsx:59 — when open → above
        TemplateNotice [feedback] src/ui/TemplateRevision.tsx:52 — when item
        SetNote [feedback] src/ui/Project.tsx:948 — when item
        LinkedCopies [form] src/ui/Project.tsx:977 — when item
        PieceSize [control] src/ui/PieceSize.tsx:12 — when !(drillId === item.id && insideSelected)
        BindButton [control] src/ui/Variables.tsx:45 — when !(drillId === item.id && insideSelected)
          BindControl [dialog] src/ui/Variables.tsx:128 → above
        ArrangeFields [form] src/ui/Project.tsx:1019 — when item
        SavedToCatalog [feedback] src/ui/SaveToCatalog.tsx:47 — when savedId === item.id
        InsideEditor [inspector] src/ui/Inspector.tsx:240 — when drillId === item.id
          SpaceEditor [inspector] src/ui/Inspector.tsx:539 — when if found
            DrawerHead [feedback] src/ui/Inspector.tsx:468
            Crumbs [selection] src/ui/Inspector.tsx:485
            EnteredStatus [feedback] src/ui/Inspector.tsx:113
            StructureTree [selection] src/ui/StructureTree.tsx:18
              Tree [selection] src/ui/StructureTree.tsx:27
            Section [control] src/ui/controls.tsx:421 — when space.kind !== 'split'
            SplitEditor [form] src/ui/Inspector.tsx:1006 — when space.kind === 'split'
              SizeShareField [control] src/ui/SizeShareField.tsx:5 — when (inside a callback or list map)
              BindButton [control] src/ui/Variables.tsx:45 — when drilled → above
              StaggerEditor [form] src/ui/Inspector.tsx:1178 — when space.axis === 'y'
            DrawerHeights [form] src/ui/Inspector.tsx:913 — when space.kind === 'drawers' && space.count > 1
              SizeShareField [control] src/ui/SizeShareField.tsx:5 — when custom → above
            ApplianceEditor [form] src/ui/Editors.tsx:184 — when space.kind === 'empty'
            FrontEditor [form] src/ui/Editors.tsx:44 — when not: behindDoors && !space.front && !space.handle
            RunHandleNote [feedback] src/ui/Inspector.tsx:831 — when runHandle && (space.front || (space.kind === 'drawers' && !behindDoors))
            HandleEditor [form] src/ui/Inspector.tsx:853 — when space.front || space.handle || (space.kind === 'drawers' && !behindDoors)
            LayoutPicker [control] src/ui/Editors.tsx:264
          EnteredStatus [feedback] src/ui/Inspector.tsx:113 → above
          StructureTree [selection] src/ui/StructureTree.tsx:18 → above
          CountStepper [control] src/ui/CountStepper.tsx:31
        PieceSettingsDialog [dialog] src/ui/PieceSettings.tsx:13 — when drillId === item.id
          Inspector [inspector] src/ui/Inspector.tsx:156 — when open
            KitBanner [feedback] src/ui/KitPanel.tsx:12 — when mode === 'compose'
            KitEditor [inspector] src/ui/KitPanel.tsx:37 — when not: mode === 'compose'
              KitBanner [feedback] src/ui/KitPanel.tsx:12 → above
            SpaceEditor [inspector] src/ui/Inspector.tsx:539 — when found → above
            ComposeStart [selection] src/ui/Inspector.tsx:270 — when not: found
              EnteredStatus [feedback] src/ui/Inspector.tsx:113 → above
              StructureTree [selection] src/ui/StructureTree.tsx:18 → above
              PieceSize [control] src/ui/PieceSize.tsx:12 — when whole → above
            DeskEditor [form] src/ui/Inspector.tsx:2150 — when prod.kind === 'desk'
              EditorRail [toolbar] src/ui/Inspector.tsx:399
                Steps [control] src/ui/controls.tsx:463 → above
              PieceInfo [panel] src/ui/Editors.tsx:312
              DrawerSettingsGroup [form] src/ui/Inspector.tsx:1503 — when ped
                RunnerLengths [helper-component] src/ui/Inspector.tsx:1559
              ChecksGroup [form] src/ui/Editors.tsx:366
            CornerEditor [form] src/ui/Inspector.tsx:1651 — when prod.kind === 'corner'
              EditorRail [toolbar] src/ui/Inspector.tsx:399 → above
              PieceInfo [panel] src/ui/Editors.tsx:312 → above
              ChecksGroup [form] src/ui/Editors.tsx:366 → above
            PanelEditor [form] src/ui/Editors.tsx:427 — when prod.kind === 'panel'
              PieceInfo [panel] src/ui/Editors.tsx:312 → above
              ChecksGroup [form] src/ui/Editors.tsx:366 → above
            FrameEditor [form] src/ui/Editors.tsx:521 — when prod.kind === 'frame'
              PieceInfo [panel] src/ui/Editors.tsx:312 → above
              ChecksGroup [form] src/ui/Editors.tsx:366 → above
            PanelSetEditor [form] src/ui/Inspector.tsx:1886 — when prod.kind === 'panels'
              EditorRail [toolbar] src/ui/Inspector.tsx:399 → above
              LoosePanelName [control] src/ui/Inspector.tsx:1607 — when (inside a callback or list map)
              JointsEditor [form] src/ui/Inspector.tsx:2077
                Section [control] src/ui/controls.tsx:421 → above
            CabinetEditor [form] src/ui/Inspector.tsx:1249 — when not: prod.kind === 'panels'
              EditorRail [toolbar] src/ui/Inspector.tsx:399 → above
              PieceInfo [panel] src/ui/Editors.tsx:312 → above
              BaysGroup [form] src/ui/Inspector.tsx:2300
              DesignBindButton [control] src/ui/Variables.tsx:75 — when p.mount === 'wall'
                BindControl [dialog] src/ui/Variables.tsx:128 → above
              DrawerSettingsGroup [form] src/ui/Inspector.tsx:1503 → above
              ChecksGroup [form] src/ui/Editors.tsx:366 → above
            SizeLockNote [feedback] src/ui/Inspector.tsx:218
            VariablesPanel [panel] src/ui/Variables.tsx:263 → above
          MaterialsPanel [panel] src/ui/Dialogs.tsx:303 — when open
            BoardProduct [helper-component] src/ui/SellerLinks.tsx:37 — when (inside a callback or list map)
              Linked [helper-component] src/ui/SellerLinks.tsx:20
              ProductPicker [dialog] src/ui/ProductPicker.tsx:108
                AppPicture [helper-component] src/ui/ProductPicker.tsx:59 — when hostedPicture(o)
                SellerPicture [helper-component] src/online/SellerPicture.tsx:8 — when pictures && thumbUrl(o) (lazy)
            BoardBand [form] src/ui/BoardBand.tsx:27 — when (inside a callback or list map)
              BandFields [form] src/ui/BoardBand.tsx:182 — when front
                BandListPick [form] src/ui/BoardBand.tsx:366 — when bands.length > 0
              BandProduct [helper-component] src/ui/SellerLinks.tsx:102 — when front
                Linked [helper-component] src/ui/SellerLinks.tsx:20 — when band?.product → above
                ProductPicker [dialog] src/ui/ProductPicker.tsx:108 → above
            MaterialPicture [form] src/ui/Dialogs.tsx:759 — when (inside a callback or list map)
          FastenersPanel [panel] src/ui/Fasteners.tsx:37 — when open → above
        GroupErrors [feedback] src/ui/Project.tsx:939 — when item
        ConnectedTo [helper-component] src/ui/Project.tsx:612 — when item
        AgainstWall [form] src/ui/Project.tsx:630 — when item
        PlacementFields [form] src/ui/Project.tsx:1149 — when !blocked
          BindButton [control] src/ui/Variables.tsx:45 — when kind === 'wall' && pl?.kind === 'wall' → above
        MoveToButtons [control] src/ui/MoveTo.tsx:13 — when item → above
        PieceDefinitionList [panel] src/ui/DefinitionLists.tsx:218 — when (project.definitionLists?.length ?? 0) > 0
        PieceProjectSettings [helper-component] src/ui/ProjectSettings.tsx:112 — when effectiveSettings(project, item)
        ClearanceFields [form] src/ui/Clearances.tsx:95 — when item
          OptionalMm [control] src/ui/Clearances.tsx:22 — when kneeSpan(item.design)
        MergeFields [form] src/ui/Project.tsx:1088 — when item
        ModelFields [form] src/ui/Models3D.tsx:70 — when model3d
          ModelPlacementFields [form] src/ui/Models3D.tsx:232
        NewerTemplates [feedback] src/ui/TemplateRevision.tsx:141
        GroupList [selection] src/ui/Selection.tsx:397
        ModelList [selection] src/ui/Models3D.tsx:312
        VariablesStrip [panel] src/ui/Variables.tsx:744
        RoomSection [panel] src/ui/Project.tsx:1726
          WalkWalls [wizard] src/ui/RoomWalls.tsx:45 — when walking
            OutlinePreview [canvas] src/ui/RoomWalls.tsx:14
          WallTools [form] src/ui/RoomWalls.tsx:156 — when wallPick === i
          WallBackground [form] src/ui/WallBackground.tsx:24 — when not: !room
            StraightenPhoto [canvas] src/ui/StraightenPhoto.tsx:37 — when straightening && img && url && url !== 'missing'
          FloorBackground [form] src/ui/RoomSurfaces.tsx:202 — when not: !room
          RoomFeatures [form] src/ui/RoomFeatures.tsx:83 — when not: !room → above
          OutletDistanceFields [form] src/ui/OutletDistances.tsx:64 — when room.features.some((f) => f.kind === 'outlet')
            DistanceField [control] src/ui/OutletDistances.tsx:10
          PlanPictureSection [panel] src/ui/RoomSurfaces.tsx:300
        ProjectHistory [panel] src/ui/History.tsx:29
          HistoryForProject [panel] src/ui/History.tsx:33
            OrphanVersions [panel] src/ui/History.tsx:242 → above
            EditHistory [dialog] src/ui/History.tsx:373
      Inspector [inspector] src/ui/Inspector.tsx:156 — when not: inProject (memo) → above
      Section [control] src/ui/controls.tsx:421 — when canvas → above
      LadderPill [selection] src/ui/CanvasEditor.tsx:177 — when canvas && mode === 'compose'
      PieceList [sidebar] src/ui/PieceList.tsx:10 — when piecesShown
        AddPieceList [panel] src/ui/Project.tsx:1425
          StartFrom [panel] src/ui/Catalog.tsx:265
            StartFinder [panel] src/ui/Catalog.tsx:332 — when finder
              StartHead [helper-component] src/ui/Catalog.tsx:291
              StartSearch [control] src/ui/Catalog.tsx:316
              FinderFilters [control] src/ui/Catalog.tsx:189 → above
              ItemPicture [helper-component] src/ui/Catalog.tsx:458 — when not: items.length === 0 → above
              StartItemText [helper-component] src/ui/Catalog.tsx:271 — when not: items.length === 0
            StartGrouped [panel] src/ui/Catalog.tsx:396 — when not: finder
              StartHead [helper-component] src/ui/Catalog.tsx:291 → above
              GroupToggle [toolbar] src/ui/Catalog.tsx:106 → above
              StartSearch [control] src/ui/Catalog.tsx:316 → above
              ItemPicture [helper-component] src/ui/Catalog.tsx:458 — when (inside a callback or list map) → above
              StartItemText [helper-component] src/ui/Catalog.tsx:271 — when (inside a callback or list map) → above
          MyModels [panel] src/ui/Models3D.tsx:361
            MeshEditDialog [dialog] src/ui/MeshEditDialog.tsx:43 — when editing (lazy)
              Editor [form] src/ui/MeshEditDialog.tsx:112 — when load.state === 'ready'
      StageTools [toolbar] src/ui/shell/EditorWork.tsx:58
        ViewOptions [menu] src/ui/ViewOptions.tsx:10
      PlanView [canvas] src/ui/Project.tsx:1314 — when inProject (memo)
        ProblemBanner [feedback] src/ui/ProblemBanner.tsx:17 — when problem && !placing && !drawing
        RoomPlan [canvas] src/ui/RoomDrawings.tsx:106
          SelectTip [control] src/ui/RoomDrawingParts.tsx:188 → above
          ViewOptions [menu] src/ui/ViewOptions.tsx:10 → above
          ZoneToolbar [toolbar] src/ui/Clearances.tsx:171
          PlanPictureLayer [overlay] src/ui/RoomSurfaces.tsx:50 — when planPicture
          SetTags [overlay] src/ui/RoomDrawings.tsx:880 — when project
          RoomOutline [overlay] src/ui/RoomDrawings.tsx:907 — when room
            FloorFill [overlay] src/ui/RoomSurfaces.tsx:94
            WallBands [overlay] src/ui/RoomSurfaces.tsx:127
          LockBadge [overlay] src/ui/RoomDrawings.tsx:865 — when (locked || isTurnLocked(pc.item) || lockedAxes(pc.item).length > 0 || pc.item.b…
          ZoneOverlay [overlay] src/ui/Clearances.tsx:187 — when showZones
          PlanKitchenMarks [overlay] src/ui/RunRequests.tsx:1094 — when project
          ConnectionTicks [overlay] src/ui/RoomDrawingParts.tsx:95 — when project
          PlanModels [overlay] src/ui/Models3D.tsx:552
          ProblemOutline [overlay] src/ui/ProblemBanner.tsx:119 — when problem && !tapping
          Dim [overlay] src/ui/Elevation.tsx:932 — when sel
          DimV [overlay] src/ui/Elevation.tsx:1018 — when sel
          WallHandle [overlay] src/ui/RoomDrawingParts.tsx:204 — when room && wallPick !== null && wallPick < room.outline.length && !tapping
          TurnHandle [overlay] src/ui/RoomDrawingParts.tsx:25 — when turnPc
        RoomFront [canvas] src/ui/RoomDrawings.tsx:1018 — when (pm.pieces.length > 0 || pm.models.length > 0) && !(problem && !placing && !dra…
          SelectTip [control] src/ui/RoomDrawingParts.tsx:188 → above
          LockBadge [overlay] src/ui/RoomDrawings.tsx:865 — when (inside a callback or list map) → above
          FrontConnectionTicks [overlay] src/ui/RoomDrawingParts.tsx:132 — when project
          FrontCutoutMarks [overlay] src/ui/RunRequests.tsx:1140 — when project
          FrontModels [overlay] src/ui/Models3D.tsx:677
          Dim [overlay] src/ui/Elevation.tsx:932 — when sel → above
          DimV [overlay] src/ui/Elevation.tsx:1018 — when sel → above
          CountStepper [control] src/ui/CountStepper.tsx:31 — when at → above
      Elevation [canvas] src/ui/Elevation.tsx:90 — when not: inProject (memo)
        WallBehind [overlay] src/ui/WallBehind.tsx:19
        Dim [overlay] src/ui/Elevation.tsx:932 — when selectedSpace && selectedId !== null → above
        DimV [overlay] src/ui/Elevation.tsx:1018 — when partAxis === 'y' → above
        TagPill [overlay] src/ui/Elevation.tsx:980 — when canvas
        PlusHandle [overlay] src/ui/Elevation.tsx:1068 — when canvas && selNode && selNode.kind !== 'split' && selectedSpace
        DividerBar [overlay] src/ui/Elevation.tsx:1126 — when canvas && barSplit?.kind === 'split'
        CountStepper [control] src/ui/CountStepper.tsx:31 — when selectedSpace → above
      ViewerSlot [viewport] src/ui/shell/ViewerSlot.tsx:42
        ViewerBoundary [viewport] src/ui/shell/ViewerSlot.tsx:23 — when mount
          NoViewer [feedback] src/ui/shell/ViewerSlot.tsx:32 — when this.state.failed
        Viewer3D [viewport] src/viewer/Viewer3D.tsx:87 — when mount (lazy) (viewer: see modules/viewer.md)
        NoViewer [feedback] src/ui/shell/ViewerSlot.tsx:32 — when not: has3d → above
        CountStepper [control] src/ui/CountStepper.tsx:31 — when render prop countCard, drawn by Viewer3D (src/viewer/Viewer3D.tsx:600) while co… → above
        MoveToButtons [control] src/ui/MoveTo.tsx:13 — when render prop moveTo, drawn by Viewer3D (src/viewer/Viewer3D.tsx:512) in Move mode → above
      EditBar [toolbar] src/ui/CanvasEditor.tsx:216 — when canvasStage
      EstimateChip [feedback] src/ui/shell/EstimateChip.tsx:12 — when phone → above
      Output [panel] src/ui/Output.tsx:30 — (memo)
        Parts [panel] src/ui/Output.tsx:104 — when tab === 'parts'
          EdgeMark [overlay] src/ui/Output.tsx:478 — when (inside a callback or list map)
          FixingSketch [overlay] src/ui/Output.tsx:458 — when (inside a callback or list map)
          Lengths [panel] src/ui/Output.tsx:385
        Sheets [panel] src/ui/Sheets.tsx:18 — when tab === 'sheets'
          BuyList [panel] src/ui/Sheets.tsx:73
          MaterialSheets [panel] src/ui/Sheets.tsx:111 — when (inside a callback or list map) → above
          Leftovers [panel] src/ui/Sheets.tsx:212 — when view.mode === 'design' && m
        Hardware [panel] src/ui/Output.tsx:493 — when tab === 'hardware'
          FastenerCounts [panel] src/ui/Fasteners.tsx:250 — when if !items.length
        Assembly [panel] src/ui/Assembly.tsx:185 — when tab === 'assembly'
          ProjectOrder [helper-component] src/ui/Assembly.tsx:157 — when order.length > 0
          StepBody [helper-component] src/ui/Assembly.tsx:430 — when (inside a callback or list map)
            PartRow [helper-component] src/ui/Assembly.tsx:418 — when s.parts.length > 0
        ShoppingList [panel] src/ui/Shopping.tsx:98 — when tab === 'shopping'
          ProductPicker [dialog] src/ui/ProductPicker.tsx:108 → above
          Line [helper-component] src/ui/Shopping.tsx:389 — when (inside a callback or list map)
            LineProduct [helper-component] src/ui/Shopping.tsx:511 — when sellerRow
              ProductPicker [dialog] src/ui/ProductPicker.tsx:108 → above
        Checks [feedback] src/ui/Output.tsx:543 — when tab === 'checks'
      FindAction [overlay] src/ui/FindAction.tsx:35 — when canvas
      CanvasHints [overlay] src/ui/FindAction.tsx:149 — when canvas
    NewDialog [dialog] src/ui/Dialogs.tsx:63
      RoomPresets [helper-component] src/ui/Dialogs.tsx:208
      StartFrom [panel] src/ui/Catalog.tsx:265 — when open → above
    WallFillDialog [dialog] src/ui/WallFill.tsx:142
      WallFill [wizard] src/ui/WallFill.tsx:158 — when open
        Steps [control] src/ui/controls.tsx:463 → above
        Field [control] src/ui/fillParts.tsx:12 — when step === 'wall' → above
        Problems [feedback] src/ui/fillParts.tsx:52 — when step === 'wall' → above
        RefineFields [form] src/ui/fillParts.tsx:193 — when step === 'refine' → above
        RowAndTallChoices [form] src/ui/fillParts.tsx:266 — when step === 'refine' → above
        ResultProblems [feedback] src/ui/fillParts.tsx:91 — when step === 'mixes' && applied && result → above
        MixCard [helper-component] src/ui/WallFill.tsx:117 — when result.mixes.length > 0
          MixCardFrame [helper-component] src/ui/fillParts.tsx:145 → above
        FillFooter [helper-component] src/ui/fillParts.tsx:109 → above
    RoomFillDialog [dialog] src/ui/RoomFill.tsx:272 → above
    WizardDialog [dialog] src/ui/Wizard.tsx:48
      Wizard [wizard] src/ui/Wizard.tsx:114 — when open && the fb:newWizard flag is off (Body, Wizard.tsx:67)
        Steps [control] src/ui/controls.tsx:463 → above
        FieldInput [control] src/ui/wizardParts.tsx:220 — when (inside a callback or list map)
          FieldProblems [feedback] src/ui/wizardParts.tsx:118
          IntInput [control] src/ui/wizardParts.tsx:60 — when f.unit || max - min > 20
          RadioOptions [control] src/ui/wizardParts.tsx:139 — when if opts.some((o) => o.help)
        ProblemList [feedback] src/ui/wizardParts.tsx:471 — when otherProblems.length > 0
        Suggestions [panel] src/ui/wizardParts.tsx:534 — when hasCards
          Card [helper-component] src/ui/wizardParts.tsx:497 — when list.length
        AnswersList [panel] src/ui/wizardParts.tsx:609 — when isReview
        PartsSummary [panel] src/ui/wizardParts.tsx:654 — when isReview
        PreviewPicture [canvas] src/ui/wizardParts.tsx:458 — when c.model && c.design && c.model.panels.length > 0
      WizardForm [wizard] src/ui/WizardForm.tsx:41 — when open && the fb:newWizard flag is on (Body, Wizard.tsx:67)
        Steps [control] src/ui/controls.tsx:463 → above
        PreviewPicture [canvas] src/ui/wizardParts.tsx:458 — when c.model && c.design && c.model.panels.length > 0 → above
        FieldInput [control] src/ui/wizardParts.tsx:220 — when (inside a callback or list map) → above
        ProblemList [feedback] src/ui/wizardParts.tsx:471 — when others.length > 0 → above
        Suggestions [panel] src/ui/wizardParts.tsx:534 — when hasCards && isType → above
        AnswersList [panel] src/ui/wizardParts.tsx:609 — when a.type → above
        PartsSummary [panel] src/ui/wizardParts.tsx:654 — when a.type → above
    SettingsDialog [dialog] src/ui/Settings.tsx:18
      ProjectPanel [inspector] src/ui/Project.tsx:113 — when inProject → above
      Inspector [inspector] src/ui/Inspector.tsx:156 — when not: inProject → above
      MaterialsPanel [panel] src/ui/Dialogs.tsx:303 — when not: inProject → above
      FastenersPanel [panel] src/ui/Fasteners.tsx:37 — when not: inProject → above
      SavedDataPanel [panel] src/ui/SavedData.tsx:83 — when open
    MaterialDialog [dialog] src/ui/MaterialDialog.tsx:85
      MaterialFields [form] src/ui/MaterialDialog.tsx:108 — when open
        ProductPicker [dialog] src/ui/ProductPicker.tsx:108 — when finder && board → above
        StyleSuggestions [panel] src/ui/History.tsx:421 — when inProject && item
    SavedDataDialog [dialog] src/ui/SavedData.tsx:350
      SavedDataPanel [panel] src/ui/SavedData.tsx:83 — when open → above
    AccountDialog [dialog] src/ui/Account.tsx:211
      AccountDialogState [dialog] src/ui/AccountDialog.tsx:74 — when dialog (lazy)
        Field [control] src/ui/AccountDialog.tsx:27 — when if dialog === 'sign-in' || dialog === 'create'
        AccountPanel [panel] src/ui/AccountDialog.tsx:373 — when if dialog === 'account' && user
          SharedLinks [panel] src/ui/AccountDialog.tsx:462
        PrivacyNotice [feedback] src/ui/AccountDialog.tsx:545 — when if dialog === 'privacy'
    AssistantDialog [dialog] src/ui/Assistant.tsx:165
      Consent [panel] src/ui/Assistant.tsx:8 — when !consented
      Chat [panel] src/ui/Assistant.tsx:81 — when not: !consented
        PreviewCard [helper-component] src/ui/Assistant.tsx:33
    ShareLinkDialog [dialog] src/ui/Share.tsx:14
      ShareLinkFor [dialog] src/ui/ShareDialogs.tsx:24 — when item (lazy)
    SharedItemDialog [dialog] src/ui/Share.tsx:43
      SharedItemFor [dialog] src/ui/ShareDialogs.tsx:154 — when opening (lazy)
        Viewer3D [viewport] src/viewer/Viewer3D.tsx:87 — when show3d (lazy) (viewer: see modules/viewer.md)
    BackupReminder [feedback] src/ui/SavedData.tsx:448
    RenderDialog [dialog] src/ui/RenderDialog.tsx:29
    ConfirmHost [modal] src/ui/Confirm.tsx:49
    PrintHost [helper-component] src/ui/shell/PrintHost.tsx:8
      PrintAssembly [page] src/ui/Assembly.tsx:485 — when printMode === 'assembly'
        PrintProjectOrder [helper-component] src/ui/Assembly.tsx:140 — when order.length > 0
        PieceElevation [canvas] src/ui/Elevation.tsx:834 — when (inside a callback or list map)
          Dim [overlay] src/ui/Elevation.tsx:932 → above
          DimV [overlay] src/ui/Elevation.tsx:1018 → above
      PrintClient [page] src/ui/PrintClient.tsx:18 — when printMode === 'client'
        PieceElevation [canvas] src/ui/Elevation.tsx:834 — when not: picture → above
      PrintSheet [page] src/ui/PrintSheet.tsx:27 — when not: printMode === 'client'
        Elevation [canvas] src/ui/Elevation.tsx:90 — when view.mode === 'design' → above
        SheetSvg [canvas] src/ui/Sheets.tsx:283 — when (inside a callback or list map) → above
```

Children of a shared component, so not shown in the tree (measured):

- `SheetDialog` src/ui/Dialog.tsx:61: Dialog (src/ui/Dialog.tsx:41): when `open`
- `ModalDialog` src/ui/Dialog.tsx:125: Dialog (src/ui/Dialog.tsx:46): unconditional

Shared components left out of the tree (six or more renderers, measured):

| Component | File:line | Kind | Renderers |
| --- | --- | --- | --- |
| `Icon` | src/ui/icons.tsx:73 | control | 120 |
| `InfoTip` | src/ui/controls.tsx:519 | control | 56 |
| `MmField` | src/ui/controls.tsx:21 | control | 34 |
| `Toggle` | src/ui/controls.tsx:246 | control | 29 |
| `Dialog` | src/ui/Dialog.tsx:8 | dialog | 27 |
| `Segmented` | src/ui/controls.tsx:167 | control | 27 |
| `Select` | src/ui/controls.tsx:218 | control | 22 |
| `Group` | src/ui/controls.tsx:327 | control | 18 |
| `ErrorAlert` | src/ui/controls.tsx:634 | feedback | 16 |
| `GuidanceTip` | src/ui/controls.tsx:616 | control | 12 |
| `Counter` | src/ui/controls.tsx:277 | control | 7 |
| `DimensionField` | src/ui/DimensionField.tsx:13 | control | 6 |


## 4. Components and files with several unrelated concerns

Largest first. Line ranges are measured; the grouping into concerns is this audit's reading (see each note for what was read). Complexity figures are from data/metrics.json.

### src/ui/Inspector.tsx (2354 lines)

One file, six product editors plus the space editor. The exported `Inspector` (src/ui/Inspector.tsx:156) is only a router: kit → `KitBanner`/`KitEditor` (src/ui/Inspector.tsx:162), Compose → `SpaceEditor` or `ComposeStart` (src/ui/Inspector.tsx:163), Configure → one editor by `prod.kind` (src/ui/Inspector.tsx:174). Unrelated concerns that share the file: (a) selection naming and navigation (`selectionChain`, `Crumbs`, `DrawerHead`, `EnteredStatus`, `useShownId`); (b) the Compose space editor and its blocks (`SpaceEditor`, `HandleEditor`, `DrawerHeights`, `SplitEditor`, `StaggerEditor`); (c) five whole-piece configuration forms (`CabinetEditor`, `CornerEditor`, `PanelSetEditor` with `JointsEditor`, `DeskEditor`, plus `BaysGroup`, `DrawerSettingsGroup`, `RunnerLengths`); (d) feedback (`SizeLockNote`, which matches the store notice text against translated templates with a regular expression, src/ui/Inspector.tsx:201); (e) the steps rail (`EditorRail`) that also drives navigation between Settings, Compose and Cut list by DOM query (src/ui/Inspector.tsx:419). Verified by reading lines 113-540; the forms from line 539 on are inferred from their declarations and JSX children.

Measured: 300 functions, cyclomatic sum 601, max 38 in `SpaceEditor` (src/ui/Inspector.tsx:539), cognitive max 32, churn 69.

| Lines | Declaration | Kind | Local states | Effects | Store selectors |
| --- | --- | --- | --- | --- | --- |
| src/ui/Inspector.tsx:113 to 126 (14) | `EnteredStatus` | feedback | 0 | 0 | 3 |
| src/ui/Inspector.tsx:134 to 149 (16) | `useShownId` | hook | 0 | 1 | 6 |
| src/ui/Inspector.tsx:156 to 196 (41) | `Inspector` (exported) | inspector | 0 | 0 | 1 |
| src/ui/Inspector.tsx:201 to 213 (13) | `isSizeLockRefusal` | function | 0 | 0 | 0 |
| src/ui/Inspector.tsx:218 to 234 (17) | `SizeLockNote` | feedback | 0 | 0 | 2 |
| src/ui/Inspector.tsx:240 to 267 (28) | `InsideEditor` (exported) | inspector | 0 | 0 | 1 |
| src/ui/Inspector.tsx:270 to 356 (87) | `ComposeStart` | selection | 0 | 0 | 8 |
| src/ui/Inspector.tsx:362 to 387 (26) | `insideSummary` | function | 0 | 0 | 0 |
| src/ui/Inspector.tsx:399 to 436 (38) | `EditorRail` | toolbar | 0 | 0 | 4 |
| src/ui/Inspector.tsx:445 to 461 (17) | `selectionChain` (exported) | function | 0 | 0 | 0 |
| src/ui/Inspector.tsx:468 to 483 (16) | `DrawerHead` | feedback | 1 | 1 | 0 |
| src/ui/Inspector.tsx:485 to 537 (53) | `Crumbs` | selection | 0 | 0 | 3 |
| src/ui/Inspector.tsx:539 to 828 (290) | `SpaceEditor` | inspector | 0 | 0 | 14 |
| src/ui/Inspector.tsx:831 to 851 (21) | `RunHandleNote` | feedback | 0 | 0 | 0 |
| src/ui/Inspector.tsx:853 to 911 (59) | `HandleEditor` | form | 0 | 0 | 0 |
| src/ui/Inspector.tsx:913 to 1004 (92) | `DrawerHeights` | form | 0 | 0 | 1 |
| src/ui/Inspector.tsx:1006 to 1172 (167) | `SplitEditor` | form | 0 | 0 | 3 |
| src/ui/Inspector.tsx:1178 to 1247 (70) | `StaggerEditor` | form | 0 | 0 | 0 |
| src/ui/Inspector.tsx:1249 to 1501 (253) | `CabinetEditor` | form | 0 | 0 | 3 |
| src/ui/Inspector.tsx:1503 to 1553 (51) | `DrawerSettingsGroup` | form | 0 | 0 | 0 |
| src/ui/Inspector.tsx:1559 to 1604 (46) | `RunnerLengths` | helper-component | 2 | 0 | 0 |
| src/ui/Inspector.tsx:1607 to 1649 (43) | `LoosePanelName` | control | 2 | 0 | 0 |
| src/ui/Inspector.tsx:1651 to 1883 (233) | `CornerEditor` | form | 0 | 0 | 2 |
| src/ui/Inspector.tsx:1886 to 2065 (180) | `PanelSetEditor` | form | 1 | 1 | 4 |
| src/ui/Inspector.tsx:2077 to 2141 (65) | `JointsEditor` | form | 2 | 0 | 1 |
| src/ui/Inspector.tsx:2150 to 2297 (148) | `DeskEditor` | form | 0 | 0 | 2 |
| src/ui/Inspector.tsx:2300 to 2354 (55) | `BaysGroup` | form | 0 | 0 | 0 |

### src/ui/Project.tsx (2247 lines)

The project side of the editor in one file: nine exported or large parts with different reasons to change. (a) `ProjectPanel` (src/ui/Project.tsx:113) is two panels in one function: the Configure branch (settings, variables, lists, fasteners, rules; begins at src/ui/Project.tsx:194) and the Compose branch (piece list, the selected piece's card with Position, Definition list, Project settings and clearance groups, src/ui/Project.tsx:256 to 499). (b) the selected piece's actions: `PeekActions`, `LockChip`, `PieceMenu` with its own window listeners (src/ui/Project.tsx:742), `askRemove`. (c) error grouping tables `POSITION_ERRORS`/`CLEARANCE_ERRORS` and `pieceErrors` (src/ui/Project.tsx:907) that decide which fold opens. (d) placement forms (`LinkedCopies`, `ArrangeFields`, `MergeFields`, `PlacementFields`). (e) the drawing host `PlanView` (src/ui/Project.tsx:1314) with the placing, room-drawing and scale banners. (f) `AddPieceList` (src/ui/Project.tsx:1425), the catalog and model picker. (g) `RunParts` (worktops, plinths, trims). (h) `RoomSection` (src/ui/Project.tsx:1726): room shape form, tape walls, 3D-scan import (src/ui/Project.tsx:1822) and the wall-picture run (src/ui/Project.tsx:1771), 518 lines with 7 states. It is the top churn × complexity hotspot of the repository in data/metrics.json (churn 116, cyclomatic sum 538).

Measured: 266 functions, cyclomatic sum 538, max 43 in `RoomSection` (src/ui/Project.tsx:1726), cognitive max 62, churn 116.

| Lines | Declaration | Kind | Local states | Effects | Store selectors |
| --- | --- | --- | --- | --- | --- |
| src/ui/Project.tsx:113 to 499 (387) | `ProjectPanel` (exported) | inspector | 5 | 0 | 16 |
| src/ui/Project.tsx:520 to 582 (63) | `PeekActions` (exported) | toolbar | 0 | 0 | 5 |
| src/ui/Project.tsx:588 to 609 (22) | `LockChip` | control | 0 | 0 | 0 |
| src/ui/Project.tsx:612 to 624 (13) | `ConnectedTo` | helper-component | 0 | 0 | 0 |
| src/ui/Project.tsx:630 to 662 (33) | `AgainstWall` | form | 1 | 0 | 2 |
| src/ui/Project.tsx:681 to 904 (224) | `PieceMenu` | menu | 3 | 1 | 11 |
| src/ui/Project.tsx:919 to 933 (15) | `pieceErrors` | function | 0 | 0 | 0 |
| src/ui/Project.tsx:939 to 945 (7) | `GroupErrors` | feedback | 0 | 0 | 0 |
| src/ui/Project.tsx:948 to 972 (25) | `SetNote` | feedback | 0 | 0 | 2 |
| src/ui/Project.tsx:977 to 1012 (36) | `LinkedCopies` | form | 0 | 0 | 4 |
| src/ui/Project.tsx:1019 to 1085 (67) | `ArrangeFields` | form | 1 | 0 | 4 |
| src/ui/Project.tsx:1088 to 1144 (57) | `MergeFields` | form | 0 | 0 | 2 |
| src/ui/Project.tsx:1149 to 1311 (163) | `PlacementFields` | form | 1 | 0 | 2 |
| src/ui/Project.tsx:1314 to 1418 (105) | `PlanView` (exported) | canvas | 0 | 2 | 16 |
| src/ui/Project.tsx:1425 to 1602 (178) | `AddPieceList` (exported) | panel | 3 | 2 | 3 |
| src/ui/Project.tsx:1608 to 1717 (110) | `RunParts` | panel | 0 | 0 | 5 |
| src/ui/Project.tsx:1726 to 2243 (518) | `RoomSection` | panel | 7 | 2 | 6 |

### src/ui/CatalogPage.tsx (1734 lines)

A page outside the editor. `CatalogPage` (src/ui/CatalogPage.tsx:100, 575 lines, 8 states) mixes: source and grouping tabs, search, paging state per group (src/ui/CatalogPage.tsx:134), the template draft hand-over with the store (src/ui/CatalogPage.tsx:117), the safety confirmation written to localStorage (src/ui/CatalogPage.tsx:235), template file import and export with conflict questions (src/ui/CatalogPage.tsx:258 to 327), highlights (src/ui/CatalogPage.tsx:416) and the alternative finder layout behind the `catalogFinder` flag (src/ui/CatalogPage.tsx:504). The file also holds the template editor form (`TemplateEditor`, 250 lines), the finder page and three list components.

Measured: 159 functions, cyclomatic sum 348, max 45 in `CatalogPage` (src/ui/CatalogPage.tsx:100), cognitive max 36, churn 22.

| Lines | Declaration | Kind | Local states | Effects | Store selectors |
| --- | --- | --- | --- | --- | --- |
| src/ui/CatalogPage.tsx:79 to 91 (13) | `itemFacts` | function | 0 | 0 | 0 |
| src/ui/CatalogPage.tsx:100 to 674 (575) | `CatalogPage` (exported) | page | 8 | 3 | 5 |
| src/ui/CatalogPage.tsx:693 to 802 (110) | `ItemCard` | helper-component | 0 | 0 | 0 |
| src/ui/CatalogPage.tsx:809 to 853 (45) | `ShowMore` | control | 0 | 0 | 0 |
| src/ui/CatalogPage.tsx:856 to 871 (16) | `usePaged` | hook | 1 | 0 | 0 |
| src/ui/CatalogPage.tsx:873 to 993 (121) | `FamilyBlock` | helper-component | 0 | 0 | 1 |
| src/ui/CatalogPage.tsx:995 to 1041 (47) | `ShippedUpdated` | feedback | 0 | 0 | 2 |
| src/ui/CatalogPage.tsx:1047 to 1073 (27) | `SaveAsTemplate` | dialog | 1 | 0 | 3 |
| src/ui/CatalogPage.tsx:1076 to 1143 (68) | `BrandBody` | helper-component | 0 | 0 | 0 |
| src/ui/CatalogPage.tsx:1150 to 1223 (74) | `DecorBrandList` | panel | 2 | 1 | 0 |
| src/ui/CatalogPage.tsx:1225 to 1279 (55) | `SavedList` | panel | 2 | 1 | 0 |
| src/ui/CatalogPage.tsx:1282 to 1531 (250) | `TemplateEditor` | form | 2 | 0 | 0 |
| src/ui/CatalogPage.tsx:1541 to 1708 (168) | `FinderPage` | page | 5 | 0 | 0 |
| src/ui/CatalogPage.tsx:1711 to 1734 (24) | `FinderTile` | helper-component | 0 | 0 | 0 |

### src/ui/RoomDrawings.tsx (1472 lines)

Two SVG canvases. `RoomPlan` (src/ui/RoomDrawings.tsx:106, 757 lines, 34 hook calls from 21 `useDesign` selectors) holds five interaction concerns in one function: tap and multi-select with a selection box (state at src/ui/RoomDrawings.tsx:129, pointer handlers at src/ui/RoomDrawings.tsx:407 to 445); piece drag with snap and Alt (state src/ui/RoomDrawings.tsx:175, handlers src/ui/RoomDrawings.tsx:578 to 671); the turn gesture with window key listeners in the capture phase (src/ui/RoomDrawings.tsx:199 to 229); keyboard move and turn per piece (src/ui/RoomDrawings.tsx:546); the drop target of a catalog item dragged from the piece list, through the module-level `registerPlanHit` (src/ui/RoomDrawings.tsx:279). It also frames the view (src/ui/RoomDrawings.tsx:292) and draws room, zones, models and marks. `RoomFront` (src/ui/RoomDrawings.tsx:1018, 455 lines) repeats tap and box-select and adds the height drag (src/ui/RoomDrawings.tsx:1077). The box-select state and refs are written twice (src/ui/RoomDrawings.tsx:129 and src/ui/RoomDrawings.tsx:1032).

Measured: 175 functions, cyclomatic sum 513, max 63 in `RoomPlan` (src/ui/RoomDrawings.tsx:106), cognitive max 58, churn 13.

| Lines | Declaration | Kind | Local states | Effects | Store selectors |
| --- | --- | --- | --- | --- | --- |
| src/ui/RoomDrawings.tsx:106 to 862 (757) | `RoomPlan` (exported) | canvas | 5 | 3 | 31 |
| src/ui/RoomDrawings.tsx:865 to 877 (13) | `LockBadge` | overlay | 0 | 0 | 0 |
| src/ui/RoomDrawings.tsx:880 to 904 (25) | `SetTags` | overlay | 0 | 0 | 0 |
| src/ui/RoomDrawings.tsx:907 to 1015 (109) | `RoomOutline` | overlay | 0 | 0 | 0 |
| src/ui/RoomDrawings.tsx:1018 to 1472 (455) | `RoomFront` (exported) | canvas | 4 | 3 | 14 |

### src/ui/Elevation.tsx (1225 lines)

One SVG canvas component of 737 lines (`Elevation`, src/ui/Elevation.tsx:90) with these concerns: board picture patterns (src/ui/Elevation.tsx:105); viewBox, padding and label scaling to a minimum pixel size (src/ui/Elevation.tsx:121 to 156, effect at src/ui/Elevation.tsx:266); size tags that open the canvas editor's card through `openLens` (src/ui/Elevation.tsx:157 to 200); divide handles and the divider drag (src/ui/Elevation.tsx:201 to 225, `DividerBar` src/ui/Elevation.tsx:1126); hover, pin and entered outlines (src/ui/Elevation.tsx:226); placement of the quick-count card from measured screen boxes (four layout effects, src/ui/Elevation.tsx:248 to 310); the Parts lens labels (src/ui/Elevation.tsx:312); problem pins and their callout (src/ui/Elevation.tsx:326 to 348, JSX src/ui/Elevation.tsx:670 to 770); tap, Ctrl-click and double-click selection (src/ui/Elevation.tsx:350 to 392); and the print variant (`print` prop). It is also reused read-only by `PrintSheet` (src/ui/PrintSheet.tsx:75).

Measured: 141 functions, cyclomatic sum 366, max 56 in `Elevation` (src/ui/Elevation.tsx:90), cognitive max 47, churn 38.

| Lines | Declaration | Kind | Local states | Effects | Store selectors |
| --- | --- | --- | --- | --- | --- |
| src/ui/Elevation.tsx:56 to 83 (28) | `describe` | function | 0 | 0 | 0 |
| src/ui/Elevation.tsx:90 to 826 (737) | `Elevation` (exported) | canvas | 6 | 5 | 19 |
| src/ui/Elevation.tsx:834 to 900 (67) | `PieceElevation` (exported) | canvas | 0 | 0 | 0 |
| src/ui/Elevation.tsx:913 to 930 (18) | `tagProps` | function | 0 | 0 | 0 |
| src/ui/Elevation.tsx:932 to 977 (46) | `Dim` (exported) | overlay | 0 | 0 | 0 |
| src/ui/Elevation.tsx:980 to 1016 (37) | `TagPill` | overlay | 0 | 0 | 0 |
| src/ui/Elevation.tsx:1018 to 1065 (48) | `DimV` (exported) | overlay | 0 | 0 | 0 |
| src/ui/Elevation.tsx:1068 to 1104 (37) | `PlusHandle` | overlay | 0 | 0 | 0 |
| src/ui/Elevation.tsx:1126 to 1225 (100) | `DividerBar` | overlay | 0 | 0 | 0 |

### src/ui/RunRequests.tsx (1163 lines)

Kitchen run requests (worktops, crowns, pelmets, plinths, handles, sinks, hobs) as 15 components: seven forms rendered in the project panel (`WorktopOverhang`, `WorktopEdgeEdit`, `TrimEdit`, `AskRunParts`, `RunHandlesAndSinks`, `WorktopCorners`), four private typed inputs (`HeightField`, `TypedMm`, `OffsetMm`, `ProfileEditor`) that exist because `MmField` takes a required number (src/ui/controls.tsx:37) while these sizes may be empty (no default, ADR-010); `OffsetMm` repeats the draft-sync pattern of `MmField` (src/ui/RunRequests.tsx:634 against src/ui/controls.tsx:56, verified by reading), and two SVG overlays drawn inside the canvases (`PlanKitchenMarks` src/ui/RunRequests.tsx:1094, `FrontCutoutMarks` src/ui/RunRequests.tsx:1140). Forms and drawing overlays change for different reasons. `RunHandlesAndSinks` (src/ui/RunRequests.tsx:694) is 314 lines with 9 states. Inferred from declarations; bodies not read in full.

Measured: 129 functions, cyclomatic sum 315, max 29 in `AskRunParts` (src/ui/RunRequests.tsx:349), cognitive max 25, churn 11.

| Lines | Declaration | Kind | Local states | Effects | Store selectors |
| --- | --- | --- | --- | --- | --- |
| src/ui/RunRequests.tsx:52 to 63 (12) | `picked` | function | 0 | 0 | 0 |
| src/ui/RunRequests.tsx:66 to 123 (58) | `WorktopOverhang` (exported) | form | 1 | 0 | 2 |
| src/ui/RunRequests.tsx:135 to 176 (42) | `WorktopEdgeEdit` (exported) | form | 2 | 0 | 2 |
| src/ui/RunRequests.tsx:183 to 299 (117) | `ProfileEditor` | form | 2 | 0 | 0 |
| src/ui/RunRequests.tsx:302 to 346 (45) | `TrimEdit` (exported) | form | 1 | 0 | 2 |
| src/ui/RunRequests.tsx:349 to 534 (186) | `AskRunParts` (exported) | form | 8 | 0 | 4 |
| src/ui/RunRequests.tsx:537 to 567 (31) | `HeightField` | control | 0 | 0 | 0 |
| src/ui/RunRequests.tsx:570 to 603 (34) | `TypedMm` | control | 0 | 0 | 0 |
| src/ui/RunRequests.tsx:609 to 621 (13) | `CutoutPlace` | helper-component | 0 | 0 | 0 |
| src/ui/RunRequests.tsx:624 to 669 (46) | `OffsetMm` | control | 2 | 0 | 0 |
| src/ui/RunRequests.tsx:694 to 1007 (314) | `RunHandlesAndSinks` (exported) | form | 9 | 0 | 7 |
| src/ui/RunRequests.tsx:1014 to 1088 (75) | `WorktopCorners` (exported) | helper-component | 0 | 0 | 2 |
| src/ui/RunRequests.tsx:1094 to 1134 (41) | `PlanKitchenMarks` (exported) | overlay | 0 | 0 | 0 |
| src/ui/RunRequests.tsx:1140 to 1163 (24) | `FrontCutoutMarks` (exported) | overlay | 0 | 0 | 0 |

### src/ui/Editors.tsx (958 lines)

Seven exported editors moved out of the Inspector: two space-level blocks (`FrontEditor`, `ApplianceEditor`), a picker (`LayoutPicker`), two shared parts (`PieceInfo`, `ChecksGroup`) and two whole-piece forms (`PanelEditor`, `FrameEditor`). `FrameEditor` (src/ui/Editors.tsx:521) is 438 lines with no local state: a long form. The split between this file and src/ui/Inspector.tsx follows no stated rule: the cabinet, corner, desk and panel-set editors stay in Inspector.tsx while the panel and frame editors are here; the only consumer of every export is Inspector.tsx (measured: data/dependency-graph.json fan-in 1).

Measured: 100 functions, cyclomatic sum 185, max 29 in `FrameEditor` (src/ui/Editors.tsx:521), cognitive max 26, churn 19.

| Lines | Declaration | Kind | Local states | Effects | Store selectors |
| --- | --- | --- | --- | --- | --- |
| src/ui/Editors.tsx:44 to 164 (121) | `FrontEditor` (exported) | form | 0 | 0 | 0 |
| src/ui/Editors.tsx:184 to 261 (78) | `ApplianceEditor` (exported) | form | 0 | 0 | 1 |
| src/ui/Editors.tsx:264 to 309 (46) | `LayoutPicker` (exported) | control | 0 | 0 | 0 |
| src/ui/Editors.tsx:312 to 363 (52) | `PieceInfo` (exported) | panel | 0 | 0 | 2 |
| src/ui/Editors.tsx:366 to 418 (53) | `ChecksGroup` (exported) | form | 0 | 0 | 3 |
| src/ui/Editors.tsx:427 to 495 (69) | `PanelEditor` (exported) | form | 0 | 0 | 1 |
| src/ui/Editors.tsx:521 to 958 (438) | `FrameEditor` (exported) | form | 0 | 0 | 1 |

### src/ui/Dialogs.tsx (852 lines)

Misnamed: one dialog and one panel. `NewDialog` (src/ui/Dialogs.tsx:63) with `RoomPresets` (src/ui/Dialogs.tsx:208) starts new work; `MaterialsPanel` (src/ui/Dialogs.tsx:303, 451 lines, 6 states, 9 store selectors) is the boards editor shown inline in Settings, and `MaterialPicture` (src/ui/Dialogs.tsx:759) imports a board picture into IndexedDB. The two halves share only imports. The file also re-exports the dialog shell (`export { Dialog }`, src/ui/Dialogs.tsx:44): 21 of its 22 consumers import only `Dialog` through it (measured by text search), so every dialog in the app depends on the module that holds the New dialog and the boards panel, while src/ui/Dialog.tsx:8 itself has three direct importers.

Measured: 69 functions, cyclomatic sum 153, max 15 in `MaterialPicture` (src/ui/Dialogs.tsx:759), cognitive max 13, churn 56.

| Lines | Declaration | Kind | Local states | Effects | Store selectors |
| --- | --- | --- | --- | --- | --- |
| src/ui/Dialogs.tsx:63 to 202 (140) | `NewDialog` (exported) | dialog | 2 | 1 | 2 |
| src/ui/Dialogs.tsx:208 to 297 (90) | `RoomPresets` | helper-component | 3 | 1 | 1 |
| src/ui/Dialogs.tsx:303 to 753 (451) | `MaterialsPanel` (exported) | panel | 6 | 2 | 8 |
| src/ui/Dialogs.tsx:759 to 852 (94) | `MaterialPicture` | form | 2 | 0 | 2 |

### Other components over 300 lines (measured)

| Component | File:line | Lines | States | Effects | Store selectors | Note |
| --- | --- | --- | --- | --- | --- | --- |
| `MaterialFields` | src/ui/MaterialDialog.tsx:108 | 501 | 12 | 2 | 9 | scope choice, board, decor, band, seller product and style suggestions; 12 states |
| `EditorWork` | src/ui/shell/EditorWork.tsx:190 | 430 | 11 | 5 | 21 | layout, view choice, phone sheet stops, canvas-editor card, output lens, piece list, selection ladder and peek text in one function; see editor-architecture.md |
| `RoomFill` | src/ui/RoomFill.tsx:291 | 382 | 7 | 2 | 6 |  |
| `WizardForm` | src/ui/WizardForm.tsx:41 | 371 | 5 | 3 | 2 | the second live variant of the wizard flow: the same counts as Wizard (5 states, 3 effects) and the same shared hooks (useWizardBoards, useCommit) |
| `ProjectsPage` | src/ui/shell/ProjectsPage.tsx:52 | 367 | 4 | 1 | 11 | list, account rows, import, deleted items, templates |
| `MoreMenu` | src/ui/shell/MoreMenu.tsx:35 | 361 | 4 | 1 | 9 | menu keys, file export and import, picture clean-up, three device-flag switches, four dialogs |
| `PrintSheet` | src/ui/PrintSheet.tsx:27 | 330 | 0 | 0 | 3 | print layout, stateless |
| `GapsPage` | src/ui/Gaps.tsx:46 | 319 | 8 | 2 | 0 | ledger page, outside the editor |

## 5. Store subscriptions that follow every edit (measured list, theoretical cost)

A selector that returns `s.design`, `s.project`, `s.model` or `s.projectModel` returns a stable reference, so it meets the rule in CLAUDE.md ("Zustand selectors return stable references"). It also makes the component re-render on every change of that object, which for `s.design` and `s.project` is every edit. Whether that costs anything visible was not measured (render frequency is unavailable, data/metrics.json). The components below hold such a selector; the large ones are the candidates to check first if a profile is ever taken.

| Component | File:line of the selector | Whole object read | Component lines |
| --- | --- | --- | --- |
| `RoomPlan` | src/ui/RoomDrawings.tsx:180 | `s.project` | 757 |
| `Elevation` | src/ui/Elevation.tsx:91 | `s.model` | 737 |
| `Elevation` | src/ui/Elevation.tsx:92 | `s.design` | 737 |
| `CatalogPage` | src/ui/CatalogPage.tsx:163 | `s.project` | 575 |
| `RoomSection` | src/ui/Project.tsx:1727 | `s.project` | 518 |
| `RoomSection` | src/ui/Project.tsx:1728 | `s.projectModel` | 518 |
| `MaterialFields` | src/ui/MaterialDialog.tsx:109 | `s.project` | 501 |
| `MaterialFields` | src/ui/MaterialDialog.tsx:113 | `s.design` | 501 |
| `RoomFront` | src/ui/RoomDrawings.tsx:1074 | `s.project` | 455 |
| `EditorWork` | src/ui/shell/EditorWork.tsx:204 | `s.project` | 430 |
| `ProjectPanel` | src/ui/Project.tsx:120 | `s.project` | 387 |
| `ProjectPanel` | src/ui/Project.tsx:121 | `s.projectModel` | 387 |
| `MoreMenu` | src/ui/shell/MoreMenu.tsx:54 | `s.design` | 361 |
| `MoreMenu` | src/ui/shell/MoreMenu.tsx:55 | `s.model` | 361 |
| `MoreMenu` | src/ui/shell/MoreMenu.tsx:56 | `s.project` | 361 |
| `PrintSheet` | src/ui/PrintSheet.tsx:29 | `s.project` | 330 |
| `PrintSheet` | src/ui/PrintSheet.tsx:36 | `s.design` | 330 |
| `RunHandlesAndSinks` | src/ui/RunRequests.tsx:695 | `s.project` | 314 |
| `SpaceEditor` | src/ui/Inspector.tsx:572 | `s.project` | 290 |
| `ShoppingList` | src/ui/Shopping.tsx:100 | `s.design` | 290 |
| `Parts` | src/ui/Output.tsx:106 | `s.project` | 279 |
| `PieceMenu` | src/ui/Project.tsx:690 | `s.project` | 224 |
| `PieceMenu` | src/ui/Project.tsx:691 | `s.projectModel` | 224 |
| `SelectionCard` | src/ui/Selection.tsx:22 | `s.project` | 209 |
| `HistoryForProject` | src/ui/History.tsx:34 | `s.project` | 203 |
| `AskRunParts` | src/ui/RunRequests.tsx:350 | `s.project` | 186 |
| `PanelSetEditor` | src/ui/Inspector.tsx:1890 | `s.project` | 180 |
| `PanelSetEditor` | src/ui/Inspector.tsx:1891 | `s.design` | 180 |
| `AddPieceList` | src/ui/Project.tsx:1459 | `s.project` | 178 |
| `SplitEditor` | src/ui/Inspector.tsx:1017 | `s.project` | 167 |
| `PlacementFields` | src/ui/Project.tsx:1150 | `s.project` | 163 |
| `ListCard` | src/ui/DefinitionLists.tsx:53 | `s.project` | 161 |
| `Tree` | src/ui/StructureTree.tsx:31 | `s.model` | 154 |
| `LineProduct` | src/ui/Shopping.tsx:516 | `s.project` | 143 |
| `ReviewPackDialog` | src/ui/ReviewPack.tsx:28 | `s.project` | 124 |
| `ReviewPackDialog` | src/ui/ReviewPack.tsx:29 | `s.projectModel` | 124 |
| `PlanModels` | src/ui/Models3D.tsx:564 | `s.project` | 123 |
| `RunParts` | src/ui/Project.tsx:1609 | `s.project` | 110 |
| `PlanView` | src/ui/Project.tsx:1315 | `s.projectModel` | 105 |
| `SaveStatus` | src/ui/shell/SaveStatus.tsx:29 | `s.design` | 85 |
| `SaveStatus` | src/ui/shell/SaveStatus.tsx:31 | `s.project` | 85 |
| `MoveToButtons` | src/ui/MoveTo.tsx:22 | `s.project` | 81 |
| `CopyCodeDialog` | src/ui/ShareCode.tsx:31 | `s.project` | 81 |
| `CopyCodeDialog` | src/ui/ShareCode.tsx:32 | `s.design` | 81 |
| `ModelPlacementFields` | src/ui/Models3D.tsx:233 | `s.project` | 78 |
| `ProjectSettingsPanel` | src/ui/ProjectSettings.tsx:33 | `s.project` | 78 |
| `WorktopCorners` | src/ui/RunRequests.tsx:1015 | `s.project` | 75 |
| `Checks` | src/ui/Output.tsx:550 | `s.projectModel` | 66 |
| `PieceDefinitionList` | src/ui/DefinitionLists.tsx:219 | `s.project` | 65 |
| `PeekActions` | src/ui/Project.tsx:521 | `s.project` | 63 |
| `WorktopOverhang` | src/ui/RunRequests.tsx:67 | `s.project` | 58 |
| `MergeFields` | src/ui/Project.tsx:1089 | `s.project` | 57 |
| `Crumbs` | src/ui/Inspector.tsx:497 | `s.model` | 53 |
| `SaveTemplateForProject` | src/ui/ProjectTemplates.tsx:123 | `s.project` | 53 |
| `WallBehind` | src/ui/WallBehind.tsx:20 | `s.project` | 51 |
| `WallBehind` | src/ui/WallBehind.tsx:22 | `s.design` | 51 |
| `VariablesStrip` | src/ui/Variables.tsx:745 | `s.project` | 48 |
| `TrimEdit` | src/ui/RunRequests.tsx:303 | `s.project` | 45 |
| `Inspector` | src/ui/Inspector.tsx:157 | `s.design` | 41 |
| `PieceProjectSettings` | src/ui/ProjectSettings.tsx:113 | `s.project` | 41 |
| `LinkedCopies` | src/ui/Project.tsx:978 | `s.project` | 36 |
| `ProjectVariables` | src/ui/Variables.tsx:444 | `s.project` | 33 |
| `DesignVariables` | src/ui/Variables.tsx:413 | `s.design` | 29 |
| `InsideEditor` | src/ui/Inspector.tsx:241 | `s.design` | 28 |
| `SaveAsTemplate` | src/ui/CatalogPage.tsx:1048 | `s.design` | 27 |
| `SaveAsTemplate` | src/ui/CatalogPage.tsx:1049 | `s.project` | 27 |
| `SetNote` | src/ui/Project.tsx:949 | `s.project` | 25 |
| `DefinitionListsPanel` | src/ui/DefinitionLists.tsx:29 | `s.project` | 23 |
| `RequestBindButton` | src/ui/Variables.tsx:112 | `s.project` | 21 |
| `BindButton` | src/ui/Variables.tsx:46 | `s.project` | 18 |
| `DesignBindButton` | src/ui/Variables.tsx:76 | `s.design` | 14 |

The same kind of selector inside custom hooks: `usePieceSteps` src/ui/Assembly.tsx:73, `useFastenerCounts` src/ui/Fasteners.tsx:23, `useSpaceInRoom` src/ui/RoomDrawingParts.tsx:174, `useWizardBoards` src/ui/wizardParts.tsx:695.


## 6. Per-component facts, file by file

Two tables per file. Table A: identity, responsibility and rendering conditions, props, parent and children. Table B: local state, context, store selectors, hooks, derived values, effects and subscriptions, domain (`src/core`) and persistence dependencies, render cost, tests, extraction feasibility. "E" in the first column marks a component reachable from the editor shell. Lines are of the audited commit.

### src/ui/Account.tsx

219 lines, 5 component(s); cyclomatic max 12 (`AccountButton`), cognitive max 9, longest function 57 lines, fan-in 5, fan-out 9 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `AccountButton` (exported) src/ui/Account.tsx:57 (26) | control | The Account button in the top bar (ADR-136, G-251): the initial once signed in. | doc comment | AppBar (src/ui/shell/AppBar.tsx:382): unconditional ; returns null when `!configured` | none | Icon |
|  | `AccountBadge` (exported) src/ui/Account.tsx:85 (9) | feedback | An own item's badge while signed in (ADR-137): In your account, Waiting to upload, Only on this device. | doc comment | FamilyBlock (src/ui/CatalogPage.tsx:923): when `f.localId` \| ProjectsPage (src/ui/shell/ProjectsPage.tsx:250): when `kind === 'piece'` ; returns null when `!state` | `{ table, id }: { table: LocalTable; id: string }` | none |
|  | `AccountRowActions` (exported) src/ui/Account.tsx:96 (57) | menu | An own item's account actions (ADR-137, ADR-138): Share link, Keep on this device only / Save to account. | doc comment | FamilyBlock (src/ui/CatalogPage.tsx:932): when `f.localId` \| ProjectsPage (src/ui/shell/ProjectsPage.tsx:252): when `kind === 'piece'` ; returns null when `!user` | `{ table, id, name, }: { table: LocalTable; id: string; name: string; }` | Icon |
|  | `InYourAccount` (exported) src/ui/Account.tsx:155 (52) | panel | "In your account": account items that are not on this device, with Open (ADR-137). | doc comment | ProjectsPage (src/ui/shell/ProjectsPage.tsx:415): unconditional ; returns null when `!user \|\| !elsewhere?.length` | `{ onOpened }: { onOpened: () => void }` | Icon |
|  | `AccountDialog` (exported) src/ui/Account.tsx:211 (9) | dialog | The account dialog and every state of ADR-136. | doc comment | App (src/ui/App.tsx:197): unconditional | none | AccountDialogState |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `AccountButton` | none | none | useAccount(s.configured)@58; useAccount(s.user)@59; useAccount(s.sync)@60; useAccount(s.setDialog)@61 — stable | none | none memoised | none | none | none direct | 4 store subscription(s); narrow selectors (fields, actions or primitives) | tests/account-ui.test.tsx, tests/audit-account.test.tsx, find-it/accounts.test.tsx*, find-it/audit-account.test.tsx* | High: 26 lines, 4 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `AccountBadge` | none | none | useAccount((s.user ? s.sync?.items[`${table}:${id}`] : undefined))@86 — stable | none | none memoised | none | sync.LocalTable, sync.STATE_LABEL | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | tests/account-ui.test.tsx, tests/audit-account.test.tsx, find-it/accounts.test.tsx*, find-it/audit-account.test.tsx* | High: 9 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 2 renderer(s). |
| `AccountRowActions` | [failed, setFailed]@109 | none | useAccount(s.user)@105; useAccount(s.sync?.items[`${table}:${id}`])@106; useAccount(s.set)@107 — stable | none | none memoised | none | sync.LocalTable | none direct | 3 store subscription(s); narrow selectors (fields, actions or primitives) | tests/account-ui.test.tsx, tests/audit-account.test.tsx, find-it/accounts.test.tsx*, find-it/audit-account.test.tsx* | High: 57 lines, 3 store subscription(s), 1 local state(s); it reads the store itself, so it carries no prop coupling to its 2 renderer(s). |
| `InYourAccount` | [msg, setMsg]@158 | none | useAccount(s.user)@156; useAccount(s.sync?.elsewhere)@157 — stable | useDesign.getState | none memoised | none | account.RemoteRecord | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | tests/account-ui.test.tsx, tests/audit-account.test.tsx, find-it/accounts.test.tsx*, find-it/audit-account.test.tsx* | High: 52 lines, 2 store subscription(s), 1 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `AccountDialog` | none | none | useAccount(s.dialog)@212 — stable | none | none memoised | none | none | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | tests/account-ui.test.tsx, tests/audit-account.test.tsx, find-it/accounts.test.tsx*, find-it/audit-account.test.tsx* | High: 9 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/AccountDialog.tsx

609 lines, 5 component(s); cyclomatic max 44 (`AccountDialogState`), cognitive max 48, longest function 297 lines, fan-in 1, fan-out 7 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
|  | `Field` src/ui/AccountDialog.tsx:27 (42) | control | A labelled text input of the account form. | inferred | AccountDialogState (src/ui/AccountDialog.tsx:138): when `if dialog === 'sign-in' \|\| dialog === 'create'` | `{ label, type, value, onChange, autoComplete, hint, error, errorId = 'acct-error', }: { label: Key; type: string; value: string; onChange: (v: string) => void; autoComplete: string; hint?: string; error?: string \| null;…` | none |
|  | `AccountDialogState` (exported) src/ui/AccountDialog.tsx:74 (297) | dialog | The account dialog body: sign in, sign up, reset, and the signed-in panel with the privacy notice. | inferred | AccountDialog (src/ui/Account.tsx:216): when `dialog` [lazy chunk] | `{ dialog }: { dialog: NonNullable<Dialogs> }` | Icon, Field, AccountPanel, PrivacyNotice, Dialog |
|  | `AccountPanel` src/ui/AccountDialog.tsx:373 (87) | panel | Signed in: who, sync, other accounts, privacy actions and Sign out (ADR-130, ADR-136, ADR-139, ADR-142). | doc comment | AccountDialogState (src/ui/AccountDialog.tsx:285): when `if dialog === 'account' && user` | none | Icon, SharedLinks |
|  | `SharedLinks` src/ui/AccountDialog.tsx:462 (78) | panel | Your share links with Stop sharing (ADR-138, G-259). | doc comment | AccountPanel (src/ui/AccountDialog.tsx:417): unconditional ; returns null when `!live.length && !error` | none | none |
|  | `PrivacyNotice` src/ui/AccountDialog.tsx:545 (65) | feedback | The privacy notice (ADR-130), in English (G-231) or Russian (ADR-153). | doc comment | AccountDialogState (src/ui/AccountDialog.tsx:343): when `if dialog === 'privacy'` | none | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `Field` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/accounts.test.tsx*, find-it/audit-account.test.tsx* | High: presentational, driven by props only (42 lines); it can move to its own file unchanged. |
| `AccountDialogState` | [password, setPassword]@83; [confirm, setConfirm]@84; [typed, setTyped]@85; [mismatch, setMismatch]@86 | none | useAccount(s.setDialog)@75; useAccount(s.user)@76; useAccount(s.busy)@77; useAccount(s.error)@78; useAccount(s.email)@79; useAccount(s.setEmail)@80; useAccount(s.known)@81 — stable | useOnline | none memoised | none | none | none direct | 7 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/accounts.test.tsx*, find-it/audit-account.test.tsx* | Medium: 297 lines, 7 store subscription(s), 4 local state(s), 0 effect(s); split along its child components or groups before moving. |
| `AccountPanel` | none | none | useAccount(s.user)@374; useAccount(s.sync)@375; useAccount(s.known)@376; useAccount(s.busy)@377; useAccount(s.error)@378; useAccount(s.setDialog)@379 — stable | none | none memoised | @382 deps [] | none | none direct | 6 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/accounts.test.tsx*, find-it/audit-account.test.tsx* | High, low value: a 87-line private part of AccountDialog.tsx with 6 store subscription(s); it can move with its parent or alone. |
| `SharedLinks` | [list, setList]@463; [round, setRound]@466; [error, setError]@468; [listFailed, setListFailed]@469 | none | none | none | none memoised | @470 deps [round] | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/accounts.test.tsx*, find-it/audit-account.test.tsx* | High, low value: a 78-line private part of AccountDialog.tsx with 0 store subscription(s); it can move with its parent or alone. |
| `PrivacyNotice` | none | none | useAccount(s.setDialog)@546; useAccount(s.user)@547 — stable | none | none memoised | none | none | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/accounts.test.tsx*, find-it/audit-account.test.tsx* | High, low value: a 65-line private part of AccountDialog.tsx with 2 store subscription(s); it can move with its parent or alone. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/App.tsx

212 lines, 3 component(s); cyclomatic max 6 (`App`), cognitive max 5, longest function 144 lines, fan-in 1, fan-out 30 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
|  | `PageLoading` src/ui/App.tsx:34 (5) | feedback | The Suspense fallback for the lazy pages: a "Loading…" status line. | verified by reading | App (src/ui/App.tsx:137): unconditional | none | none |
| E | `Notice` src/ui/App.tsx:41 (22) | feedback | The app-wide notice under the bar, with its Dismiss button. | verified by reading | App (src/ui/App.tsx:132): unconditional ; returns null when `!notice` | none | Icon |
|  | `App` (exported) src/ui/App.tsx:69 (144) | shell | The shell (G-500): the bar, the page shown, the editor (kept mounted, hidden on the other pages), the dialogs and the print sheet. | verified by reading | always: the root, rendered once by start() (src/main.tsx:37) after the language loads | none | AppBar, Notice, ProjectsPage, PageLoading, CatalogPage, OptimizerPage, GapsPage, InfoPage, EditorWork, NewDialog, WallFillDialog, RoomFillDialog, WizardDialog, SettingsDialog, MaterialDialog, SavedDataDialog, AccountDialog, AssistantDialog, ShareLinkDialog, SharedItemDialog, BackupReminder, RenderDialog, ConfirmHost, PrintHost |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `PageLoading` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/lazy-pages.test.tsx* | High: presentational, driven by props only (5 lines); it can move to its own file unchanged. |
| `Notice` | none | none | useUi(s.notice)@42; useUi(s.setNotice)@43 — stable | none | none memoised | none | none | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/lazy-pages.test.tsx* | High, low value: a 22-line private part of App.tsx with 2 store subscription(s); it can move with its parent or alone. |
| `App` | [dialog, setDialog]@71; [wizardFrom, setWizardFrom]@79; [wizardToProject, setWizardToProject]@81; [placeholderId]@88 | none | useDesign(!!s.project \|\| s.design.id !== placeholderId \|\| !s.pristine)@89; useDesign(s.project && !s.editingItemId ? s.project.name : s.design.name)@90 — stable | usePage, useDesign.getState×2, useUi.getState, useShareLink, useEditorShortcuts | none memoised | @96 deps []; @101 deps []; @116 deps [] | types.Design | src/persist/backup.startAutoBackup | 2 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/lazy-pages.test.tsx* | Do nothing: 144 lines, already a thin shell (G-500). The dialog union state (App.tsx:71) and wizard hand-off could move to a store only if a second opener appears. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Appearance.tsx

193 lines, 1 component(s); cyclomatic max 3 (`AppearanceDialog`), cognitive max 2, longest function 167 lines, fan-in 1, fan-out 4 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `AppearanceDialog` (exported) src/ui/Appearance.tsx:27 (167) | dialog | Appearance: change the theme variables (font sizes, gaps, paddings, corners, panel widths) and the accent and primary colours of the light and dark sets (G-588) for this device. | doc comment | MoreMenu (src/ui/shell/MoreMenu.tsx:383): when `appearance` | `{ open, onClose }: { open: boolean; onClose: () => void }` | Dialog |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `AppearanceDialog` | [limits, setLimits]@35 | none | useThemeVars()@28; useThemeColours()@29 — stable | none | none memoised | none | none | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/appearance.test.tsx* | Medium: 167 lines, 2 store subscription(s), 1 local state(s), 0 effect(s); split along its child components or groups before moving. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Assembly.tsx

582 lines, 6 component(s); cyclomatic max 9 (`(callback of useMemo)`), cognitive max 13, longest function 231 lines, fan-in 2, fan-out 16 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `PrintProjectOrder` src/ui/Assembly.tsx:140 (15) | helper-component | The Project order at the start of the printed sheet (ADR-178), in the print language (ADR-157). | doc comment | PrintAssembly (src/ui/Assembly.tsx:515): when `order.length > 0` | `{ stages }: { stages: ProjectStage[] }` | none |
| E | `ProjectOrder` src/ui/Assembly.tsx:157 (27) | helper-component | The Project order section of the tab (ADR-178): numbered stages, each with its pieces or parts in order. | doc comment | Assembly (src/ui/Assembly.tsx:286): when `order.length > 0` | `{ stages }: { stages: ProjectStage[] }` | none |
| E | `Assembly` (exported) src/ui/Assembly.tsx:185 (231) | panel | The Assembly results tab: the ordered steps of the piece, or of every piece of the project, with the parts and fasteners of each step. | inferred | Output (src/ui/Output.tsx:95): when `tab === 'assembly'` | none | Icon, ProjectOrder, GuidanceTip, StepBody |
| E | `PartRow` src/ui/Assembly.tsx:418 (10) | helper-component | A part row on the tab: "2 × Left side 702 × 542 × 18 mm". | doc comment | StepBody (src/ui/Assembly.tsx:448): when `s.parts.length > 0` | `{ part }: { part: StepPart }` | none |
| E | `StepBody` src/ui/Assembly.tsx:430 (53) | helper-component | A step's lists on the tab: prepared parts, parts, drawer boxes once × N, fronts hung again, fixings. | doc comment | Assembly (src/ui/Assembly.tsx:406): when `(inside a callback or list map)` | `{ step: s, choices }: { step: AssemblyStep; choices: FastenerChoice[] }` | PartRow |
| E | `PrintAssembly` (exported) src/ui/Assembly.tsx:485 (98) | page | Printable assembly sheet (ADR-174): per piece its front view and steps, in the print language (ADR-157, ADR-185). | doc comment | PrintHost (src/ui/shell/PrintHost.tsx:32): when `printMode === 'assembly'` | none | PrintProjectOrder, PieceElevation |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `PrintProjectOrder` | none | none | none | none | none memoised | none | assembly.ProjectStage, assembly.projectOrderPrint | none direct | 0 store subscription(s); re-renders only with its parent | find-it/assembly-merge.test.tsx*, find-it/assembly-order.test.tsx*, find-it/assembly-steps.test.tsx* | High: presentational, driven by props only (15 lines); it can move to its own file unchanged. |
| `ProjectOrder` | none | none | none | none | none memoised | none | assembly.ProjectStage | none direct | 0 store subscription(s); re-renders only with its parent | find-it/assembly-merge.test.tsx*, find-it/assembly-order.test.tsx*, find-it/assembly-steps.test.tsx* | High: presentational, driven by props only (27 lines); it can move to its own file unchanged. |
| `Assembly` | [current, setCurrent]@197; [taking, setTaking]@198 | none | useView()@187; useDesign(s.setLit)@191; useDesign(s.litPanelIds)@192; useUi(s.printWith)@193; useDesign(s.setAssembly)@194; useFastenerChoices()@195 — stable | usePieceSteps, useProjectOrder, useDesign.getState×4 | none memoised | @234 deps [setLit] | assembly.AssemblyStep, assembly.stepLitIds, assembly.ASSEMBLY_GUIDANCE, assembly.moveStep, assembly.stepTitle, assembly.renameStep, assembly.mergeStep, assembly.stepInstruction | none direct | 6 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/assembly-merge.test.tsx*, find-it/assembly-order.test.tsx*, find-it/assembly-steps.test.tsx* | Medium: 231 lines, 6 store subscription(s), 2 local state(s), 1 effect(s); split along its child components or groups before moving. |
| `PartRow` | none | none | none | none | none memoised | none | assembly.StepPart, assembly.partName | none direct | 0 store subscription(s); re-renders only with its parent | find-it/assembly-merge.test.tsx*, find-it/assembly-order.test.tsx*, find-it/assembly-steps.test.tsx* | High: presentational, driven by props only (10 lines); it can move to its own file unchanged. |
| `StepBody` | none | none | none | none | none memoised | none | assembly.AssemblyStep, fasteners.FastenerChoice, assembly.prepLines, assembly.fastenerLines, assembly.hardwareLine, assembly.boxTitle | none direct | 0 store subscription(s); re-renders only with its parent | find-it/assembly-merge.test.tsx*, find-it/assembly-order.test.tsx*, find-it/assembly-steps.test.tsx* | High: presentational, driven by props only (53 lines); it can move to its own file unchanged. |
| `PrintAssembly` | none | none | useView()@486; useFastenerChoices()@489; useUi(s.stepPictures)@490 — stable | usePieceSteps, useProjectOrder | none memoised | none | assembly.StepPart, assembly.partName, catalog/printName.printPieceName, assembly.stepTitle, assembly.stepInstruction, assembly.prepLines, assembly.boxTitle, assembly.fastenerLines, assembly.hardwareLine | none direct | 3 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/assembly-merge.test.tsx*, find-it/assembly-order.test.tsx*, find-it/assembly-steps.test.tsx* | High: 98 lines, 3 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Assistant.tsx

193 lines, 4 component(s); cyclomatic max 6 (`Chat`), cognitive max 4, longest function 83 lines, fan-in 1, fan-out 4 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
|  | `Consent` src/ui/Assistant.tsx:8 (24) | panel | The consent step before the opt-in assistant is used. | inferred | AssistantDialog (src/ui/Assistant.tsx:187): when `!consented` | none | none |
|  | `PreviewCard` src/ui/Assistant.tsx:33 (47) | helper-component | A proposed change from the assistant, with Apply and Discard. | inferred | Chat (src/ui/Assistant.tsx:120): unconditional ; returns null when `!preview` | none | none |
|  | `Chat` src/ui/Assistant.tsx:81 (83) | panel | The assistant conversation and its input. | inferred | AssistantDialog (src/ui/Assistant.tsx:189): when `not: !consented` | none | PreviewCard |
|  | `AssistantDialog` (exported) src/ui/Assistant.tsx:165 (29) | dialog | The assistant dialog: consent first, then the chat. | inferred | App (src/ui/App.tsx:198): unconditional | none | Dialog, Consent, Chat |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `Consent` | none | none | useAssistant(s.accept)@9; useAssistant(s.setEnabled)@10 — stable | none | none memoised | none | none | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/assistant.test.tsx* | High, low value: a 24-line private part of Assistant.tsx with 2 store subscription(s); it can move with its parent or alone. |
| `PreviewCard` | none | none | useAssistant(s.preview)@34; useAssistant(s.summary)@35; useAssistant(s.apply)@36; useAssistant(s.discard)@37 — stable | none | none memoised | none | none | none direct | 4 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/assistant.test.tsx* | High, low value: a 47-line private part of Assistant.tsx with 4 store subscription(s); it can move with its parent or alone. |
| `Chat` | [text, setText]@88 | none | useAssistant(s.lines)@82; useAssistant(s.busy)@83; useAssistant(s.send)@84; useAccount(!!s.user)@85; useAccount(s.setDialog)@86; useAssistant(s.setOpen)@87 — stable | none | none memoised | none | none | none direct | 6 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/assistant.test.tsx* | High, low value: a 83-line private part of Assistant.tsx with 6 store subscription(s); it can move with its parent or alone. |
| `AssistantDialog` | none | none | useAssistant(s.open)@166; useAssistant(s.setOpen)@167; useAssistant(s.enabled)@168; useAssistant(s.consented)@169; useAssistant(s.setEnabled)@170 — stable | none | none memoised | none | none | none direct | 5 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/assistant.test.tsx* | High: 29 lines, 5 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/BoardBand.tsx

426 lines, 3 component(s); cyclomatic max 23 (`parse`), cognitive max 22, longest function 176 lines, fan-in 1, fan-out 7 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `BoardBand` (exported) src/ui/BoardBand.tsx:27 (50) | form | ADR-077: the edge band on a board, named by the user from the supplier's datasheet. | doc comment | MaterialsPanel (src/ui/Dialogs.tsx:717): when `(inside a callback or list map)` | `{ m, bands = [] }: { m: Material; bands?: readonly Band[] }` | BandFields, BandProduct, Toggle |
| E | `BandFields` src/ui/BoardBand.tsx:182 (176) | form | The edge-band fields of one board: name, thickness, width, typed and validated as drafts. | inferred | BoardBand (src/ui/BoardBand.tsx:42): when `front` | `{ title, value, board, bands, onChange, empty, }: { title: string; value: EdgeBand \| undefined; board: Material; bands: readonly Band[]; onChange: (b: EdgeBand \| undefined) => void; empty: string; }` | Select, BandListPick, Segmented |
| E | `BandListPick` src/ui/BoardBand.tsx:366 (61) | form | ADR-212 (G-038): the user's band list for this board. | doc comment | BandFields (src/ui/BoardBand.tsx:267): when `bands.length > 0` | `{ board, bands, onPick, }: { board: Material; bands: readonly Band[]; onPick: (b: Band) => void; }` | Select |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `BoardBand` | [front, setFront]@29; [had, setHad]@30 | none | useDesign(s.updateMaterial)@28 — stable | none | none memoised | none | types.Material, materials.Band | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/audit-boards.test.tsx*, find-it/band-guide.test.tsx*, find-it/band-list-gap-marks.test.tsx*, find-it/board-choices.test.tsx*, find-it/boards-step.test.tsx*, find-it/part-boards.test.tsx* | High: 50 lines, 1 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `BandFields` | [draft, setDraft]@199; [seen, setSeen]@200 | none | none | useId | none memoised | none | types.EdgeBand, types.Material, materials.Band, materials.parseTenths, materials.bandText, materials.BAND_KINDS, types.EdgeBandKind, materials.bandFromList, materials.COMMON_BAND_THICKNESS, materials.tenthsText, materials.BAND_MAX_WIDTH, materials.BAND_MAX_CO… (14 names) | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-boards.test.tsx*, find-it/band-guide.test.tsx*, find-it/band-list-gap-marks.test.tsx*, find-it/board-choices.test.tsx*, find-it/boards-step.test.tsx*, find-it/part-boards.test.tsx* | Medium: 176 lines, 0 store subscription(s), 2 local state(s), 0 effect(s); split along its child components or groups before moving. |
| `BandListPick` | none | none | useImageUrls(board.image?.id ?? '')@376 — stable | none | none memoised | none | types.Material, materials.Band, materials.bandsForBoard | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/audit-boards.test.tsx*, find-it/band-guide.test.tsx*, find-it/band-list-gap-marks.test.tsx*, find-it/board-choices.test.tsx*, find-it/boards-step.test.tsx*, find-it/part-boards.test.tsx* | High, low value: a 61-line private part of BoardBand.tsx with 1 store subscription(s); it can move with its parent or alone. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/CanvasEditor.tsx

479 lines, 3 component(s); cyclomatic max 9 (`visit`), cognitive max 18, longest function 75 lines, fan-in 7, fan-out 6 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `LadderPill` (exported) src/ui/CanvasEditor.tsx:177 (34) | selection | `Project › Piece › Space`: where the selection is, each step a button that goes up to it, and ↑ one level. | doc comment | EditorWork (src/ui/shell/EditorWork.tsx:516): when `canvas && mode === 'compose'` | `{ crumbs }: { crumbs: Crumb[] }` | Icon |
| E | `EditBar` (exported) src/ui/CanvasEditor.tsx:216 (38) | toolbar | The edit bar at the bottom of the drawing (ADR-295): Find, Edit (opens the panel, names the selection), the Checks chip and the project's Add actions, always in this order. | doc comment | EditorWork (src/ui/shell/EditorWork.tsx:557): when `canvasStage` | `{ selection, open, onEdit, onFind, children, }: { selection: string; open: boolean; onEdit: () => void; onFind: () => void; /** The Checks chip and the project's actions, after Edit. */ children?: ReactNode; }` | Icon |
| E | `LensHead` (exported) src/ui/CanvasEditor.tsx:256 (75) | panel | The card's head: taller / shorter, the jump index and close (ADR-295). | doc comment | EditorWork (src/ui/shell/EditorWork.tsx:453): when `canvas` | `{ keys, inProject, tall, onJump, onTall, onClose, }: { /** The titled blocks the panel has now. */ keys: string[]; inProject: boolean; tall: boolean; onJump: (k: string) => void; onTall: (tall: boolean) => void; onClose…` | Icon |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `LadderPill` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/canvas-editor.test.ts, find-it/catch-up-editor.test.tsx*, find-it/drawer-shell.test.tsx*, find-it/phone-editor.test.tsx*, find-it/sheet-esc-nested.test.tsx* | High: presentational, driven by props only (34 lines); it can move to its own file unchanged. |
| `EditBar` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/canvas-editor.test.ts, find-it/catch-up-editor.test.tsx*, find-it/drawer-shell.test.tsx*, find-it/phone-editor.test.tsx*, find-it/sheet-esc-nested.test.tsx* | High: presentational, driven by props only (38 lines); it can move to its own file unchanged. |
| `LensHead` | none | none | none | useId | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/canvas-editor.test.ts, find-it/catch-up-editor.test.tsx*, find-it/drawer-shell.test.tsx*, find-it/phone-editor.test.tsx*, find-it/sheet-esc-nested.test.tsx* | High: presentational, driven by props only (75 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Catalog.tsx

491 lines, 10 component(s); cyclomatic max 7 (`GroupToggle`), cognitive max 6, longest function 63 lines, fan-in 7, fan-out 14 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `GroupToggle` (exported) src/ui/Catalog.tsx:106 (41) | toolbar | `short`: the phone catalog's one switches row (ADR-118) shows "Room" / "Type"; the names stay "By room" / "By type". | doc comment | StartGrouped (src/ui/Catalog.tsx:412): unconditional \| CatalogPage (src/ui/CatalogPage.tsx:590): when `source === 'templates'` | `{ value, onChange, short, }: { value: Grouping; onChange: (g: Grouping) => void; short?: boolean; }` | none |
|  | `CatalogActions` (exported) src/ui/Catalog.tsx:164 (12) | toolbar | The catalog's own actions; on a phone they fold under one button so the list starts higher up. | doc comment | CatalogPage (src/ui/CatalogPage.tsx:616): when `source === 'templates'` | `{ phone, children }: { phone: boolean; children: ReactNode }` | Icon |
| E | `FinderFilters` (exported) src/ui/Catalog.tsx:189 (63) | control | The finder's one row of filters (ADR-291), shared by the Catalog page and Start from (G-584): `children` first (the page's source tabs), then, when `filters` is on, the Room and Type selects and, with `ready`, the Ready to open chip. | doc comment | StartFinder (src/ui/Catalog.tsx:355): unconditional \| FinderPage (src/ui/CatalogPage.tsx:1636): unconditional | `{ rooms, types, value, onChange, filters = true, ready, children, }: { rooms: Room[]; types: FunctionGroup[]; value: FinderChoice; onChange: (v: FinderChoice) => void; filters?: boolean; ready?: boolean; children?: Reac…` | none |
| E | `StartFrom` (exported) src/ui/Catalog.tsx:265 (4) | panel | "Start from" (ADR-032) in New and in a project's "Add a piece": every catalog item, with search. | doc comment | NewDialog (src/ui/Dialogs.tsx:192): when `open` \| AddPieceList (src/ui/Project.tsx:1497): unconditional | `props: StartProps` | StartFinder, StartGrouped |
| E | `StartItemText` src/ui/Catalog.tsx:271 (18) | helper-component | The text of one Start from item: its name, summary, built-in description and Romanian name. | doc comment | StartFinder (src/ui/Catalog.tsx:385): when `not: items.length === 0` \| StartGrouped (src/ui/Catalog.tsx:438): when `(inside a callback or list map)` | `{ f, v }: { f: ViewFamily; v: CatalogVariant }` | none |
| E | `StartHead` src/ui/Catalog.tsx:291 (24) | helper-component | The head of Start from: its title with the count of ready items, the grouping when asked, and Open the Catalog. | doc comment | StartFinder (src/ui/Catalog.tsx:353): unconditional \| StartGrouped (src/ui/Catalog.tsx:411): unconditional | `{ total, onBrowse, children, }: { total: number; onBrowse?: () => void; children?: ReactNode; }` | Icon |
| E | `StartSearch` src/ui/Catalog.tsx:316 (14) | control | The search box of the Start from list. | inferred | StartFinder (src/ui/Catalog.tsx:354): unconditional \| StartGrouped (src/ui/Catalog.tsx:414): unconditional | `{ value, onChange }: { value: string; onChange: (v: string) => void }` | Icon |
| E | `StartFinder` src/ui/Catalog.tsx:332 (62) | panel | Start from in the finder's layout (G-584): the search, the Room and Type filters, then every ready item as a tile. | doc comment | StartFrom (src/ui/Catalog.tsx:267): when `finder` | `{ onPick, onBrowse, dragFor }: StartProps` | StartHead, StartSearch, FinderFilters, Icon, ItemPicture, StartItemText |
| E | `StartGrouped` src/ui/Catalog.tsx:396 (54) | panel | Start from grouped by room or type (ADR-032): the layout while the catalog finder is off. | doc comment | StartFrom (src/ui/Catalog.tsx:267): when `not: finder` | `{ onPick, onBrowse, dragFor }: StartProps` | StartHead, GroupToggle, StartSearch, ItemPicture, StartItemText, Icon |
| E | `ItemPicture` (exported) src/ui/Catalog.tsx:458 (34) | helper-component | An item's 3D picture, doors off so the inside shows (ADR-042 as answered 2026-10-23): the shipped file for shipped families; for families edited on this device, drawn in the browser from the built model with the same renderer. | doc comment | StartFinder (src/ui/Catalog.tsx:384): when `not: items.length === 0` \| StartGrouped (src/ui/Catalog.tsx:437): when `(inside a callback or list map)` \| ItemCard (src/ui/CatalogPage.tsx:760): when `ok` \| FinderTile (src/ui/CatalogPage.tsx:1718): unconditional \| +1 more ; returns null when `!insertable(v) \|\| (local && !drawn)` | `{ f, v, className, width, height, alt, }: { f: ViewFamily; v: CatalogVariant; className: string; width: number; height: number; alt: string; }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `GroupToggle` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-pagination.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+4) | High: presentational, driven by props only (41 lines); it can move to its own file unchanged. |
| `CatalogActions` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-pagination.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+4) | High: presentational, driven by props only (12 lines); it can move to its own file unchanged. |
| `FinderFilters` | none | none | none | none | none memoised | none | catalog/index.Room, catalog/index.FunctionGroup, catalog/index.ROOM_LABEL, catalog/index.functionLabel | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-pagination.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+4) | High: presentational, driven by props only (63 lines); it can move to its own file unchanged. |
| `StartFrom` | none | none | useCatalogFinder()@266 — stable | none | none memoised | none | none | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-pagination.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+4) | High: 4 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 2 renderer(s). |
| `StartItemText` | none | none | none | none | none memoised | none | catalog/local.ViewFamily, catalog/index.CatalogVariant, catalog/ro.VARIANT_RO | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-pagination.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+4) | High: presentational, driven by props only (18 lines); it can move to its own file unchanged. |
| `StartHead` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-pagination.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+4) | High: presentational, driven by props only (24 lines); it can move to its own file unchanged. |
| `StartSearch` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-pagination.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+4) | High: presentational, driven by props only (14 lines); it can move to its own file unchanged. |
| `StartFinder` | [query, setQuery]@335; [filter, setFilter]@336 | none | none | useCatalog | 5 memoised | none | catalog/index.startFamilies, catalog/local.ViewFamily, catalog/index.insertable, catalog/index.insertVariant | none direct | 0 store subscription(s); re-renders only with its parent; 5 useMemo/useCallback | find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-pagination.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+4) | High, low value: a 62-line private part of Catalog.tsx with 0 store subscription(s); it can move with its parent or alone. |
| `StartGrouped` | [query, setQuery]@399 | none | none | useCatalog, useGrouping | 2 memoised | none | catalog/index.startFamilies, catalog/local.ViewFamily, catalog/index.insertable, catalog/index.insertVariant | none direct | 0 store subscription(s); re-renders only with its parent; 2 useMemo/useCallback | find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-pagination.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+4) | High, low value: a 54-line private part of Catalog.tsx with 0 store subscription(s); it can move with its parent or alone. |
| `ItemPicture` | none | none | none | none | 1 memoised | none | catalog/local.ViewFamily, catalog/index.CatalogVariant, catalog/index.insertable, catalog/index.insertVariant, snapshot.svgDataUrl, snapshot.snapshotSvg, build.buildModel | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-pagination.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+4) | High: presentational, driven by props only (34 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/CatalogPage.tsx

1734 lines, 12 component(s); cyclomatic max 45 (`CatalogPage`), cognitive max 36, longest function 575 lines, fan-in 1, fan-out 28 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
|  | `CatalogPage` (exported) src/ui/CatalogPage.tsx:100 (575) | page | The Catalog page (ADR-027 as amended by ADR-032): a full page, reached from the "Catalog" tab in the top bar or the #catalog link. | doc comment | App (src/ui/App.tsx:139): when `page === 'catalog'` [lazy chunk] | `{ onDone, onNewPiece, designOpen = true, }: { onDone: () => void; onNewPiece?: () => void; /** Whether a design or project is open, so "Back to the editor" has somewhere to go (ADR-120). */ designOpen?: boolean; }` | Icon, InfoTip, TemplateEditor, FamilyBlock, SavedList, ProjectTemplateList, DecorBrandList, FinderPage, SaveAsTemplate, GroupToggle, CatalogActions, ShowMore |
|  | `ItemCard` src/ui/CatalogPage.tsx:693 (110) | helper-component | One item (variant) as a tile: the picture of its inside (doors off), its name and size. | doc comment | FamilyBlock (src/ui/CatalogPage.tsx:942): when `(inside a callback or list map)` | `{ f, v, facts, toProject, onTake, onConfirmSafety, verb, }: { f: ViewFamily; v: CatalogVariant; /** Show the tile's verb on it (ADR-291); the label already says it. */ verb?: boolean; facts: ReturnType<typeof itemFacts>…` | Icon, ItemPicture |
|  | `ShowMore` src/ui/CatalogPage.tsx:809 (45) | control | Under a list: how many rows are shown, and a button for the next page. | doc comment | CatalogPage (src/ui/CatalogPage.tsx:659): when `source === 'templates' && !editing` \| FinderPage (src/ui/CatalogPage.tsx:1674): when `source === 'templates' && !editing` ; returns null when `total <= first` | `{ shown, total, first, step, families, onMore, }: { shown: number; total: number; first: number; step: number; /** A catalog group counts families; a flat list counts rows. */ families?: boolean; onMore: (n: number) => …` | none |
|  | `FamilyBlock` src/ui/CatalogPage.tsx:873 (121) | helper-component | One catalog family: its head, account badge and row actions, and its item cards. | inferred | CatalogPage (src/ui/CatalogPage.tsx:440): when `not: highlightGroups.length === 0` \| FinderPage (src/ui/CatalogPage.tsx:1691): when `open` | `{ f, also, q, toProject, safety, onConfirmSafety, onTake, onEdit, verbs, highlightsOnly, }: { f: ViewFamily; also?: boolean; /** Catalog › Highlights (ADR-298): only the highlighted versions. */ highlightsOnly?: boolean…` | Icon, AccountBadge, AccountRowActions, ShippedUpdated, ItemCard |
|  | `ShippedUpdated` src/ui/CatalogPage.tsx:995 (47) | feedback | The notice that a shipped family changed after the device edited it. | inferred | FamilyBlock (src/ui/CatalogPage.tsx:939): when `f.shippedUpdated` ; returns null when `!shipped` | `{ f }: { f: ViewFamily }` | Icon |
|  | `SaveAsTemplate` src/ui/CatalogPage.tsx:1047 (27) | dialog | "Save this piece as a template" (ADR-195): the Save to catalog form (name, room, type, ADR-107) for the open piece; the confirmation links to the new family. | doc comment | CatalogPage (src/ui/CatalogPage.tsx:536): when `designOpen` ; returns null when `project && !editingItem` | `{ onSaved }: { onSaved: (f: { id: string; name: string }) => void }` | Dialog, CatalogSaveForm |
|  | `BrandBody` src/ui/CatalogPage.tsx:1076 (68) | helper-component | One maker's decors and the saved pieces with one of its boards, a page at a time (N311). | doc comment | DecorBrandList (src/ui/CatalogPage.tsx:1212): when `brand` | `{ brand, saved, savedFailed, onTake, }: { brand: ReturnType<typeof decorBrands>[number]; saved: DesignListing[]; savedFailed?: boolean; onTake: (d: Design) => void; }` | Icon |
|  | `DecorBrandList` src/ui/CatalogPage.tsx:1150 (74) | panel | Catalog → Brands (ADR-210, G-044): a chip per manufacturer of the decor list on this device, with its count, beside any shipped brand entry (`children`). | doc comment | CatalogPage (src/ui/CatalogPage.tsx:471): unconditional | `{ onTake, children, }: { onTake: (d: Design) => void; children?: ReactNode; }` | Icon, BrandBody |
|  | `SavedList` src/ui/CatalogPage.tsx:1225 (55) | panel | The saved pieces of this device as a paged list in the Catalog. | inferred | CatalogPage (src/ui/CatalogPage.tsx:463): unconditional | `{ onTake }: { onTake: (d: Design) => void }` | Icon |
|  | `TemplateEditor` src/ui/CatalogPage.tsx:1282 (250) | form | Edit a family on this device (ADR-034): names, grouping, text, variant order and names; designs in the editor. | doc comment | CatalogPage (src/ui/CatalogPage.tsx:402): when `editing` | `{ draft: initial, onDone, onEditDesign, }: { draft: LocalTemplate; onDone: (msg?: string) => void; onEditDesign: (t: LocalTemplate, variantId: string) => void; }` | InfoTip, Icon |
|  | `FinderPage` src/ui/CatalogPage.tsx:1541 (168) | page | The catalog finder (ADR-291): one title row with a Catalog actions button, the search and one row of filters that stay at the top, then each family once in a flat grid. | doc comment | CatalogPage (src/ui/CatalogPage.tsx:507): when `if finder` | `{ families, source, sources, search, query, total, ready, toProject, safety, editing, jump, onConfirmSafety, onTake, onEdit, actions, children, }: { families: ViewFamily[]; source: Source; sources: ReactNode; search: Re…` | Icon, FinderFilters, FinderTile, ShowMore, Dialog, FamilyBlock |
|  | `FinderTile` src/ui/CatalogPage.tsx:1711 (24) | helper-component | One family in the finder's grid: the picture of its first item, its name and how many items it has. | doc comment | FinderPage (src/ui/CatalogPage.tsx:1670): when `not: shown.length === 0` | `{ f, q, onOpen }: { f: ViewFamily; q: string; onOpen: () => void }` | ItemPicture |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `CatalogPage` | [source, setSource]@114; [query, setQuery]@115; [editing, setEditing]@117; [msg, setMsg]@127; [savedFamily, setSavedFamily]@129; [jump, setJump]@131; [moreState, setMoreState]@134; [safety, setSafety]@162 | none | useCatalogFinder()@111; useMediaQuery(PHONE)@112; useTemplates(s.error)@121; useDesign(s.project)@163; useDesign(s.editingItemId)@164 — stable | useCatalog, useGrouping, useTemplates.getState×8, useRef, useDesign.getState×3 | 2 memoised | @118 deps []; @124 deps [storageError]; @156 deps [jump] | catalog/local.LocalTemplate, catalog/index.isSafetyConfirmed, types.Design, catalog/index.insertable, catalog/local.ViewFamily, catalog/local.shadowOf, catalog/index.catalogFamilies, catalog/index.setSafetyConfirmed, catalog/local.validateLocalTemplate, catal… (15 names) | src/persist/localPrefs.writeLocal | 5 store subscription(s); re-renders on every change of s.project (whole-object selector); 2 useMemo/useCallback; 575-line render function | tests/find-it/catalog-pagination.test.tsx, find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+5) | Medium: 575 lines; template file import/export (CatalogPage.tsx:258-327) and paging state are separable. A page outside the editor: lower priority. |
| `ItemCard` | none | none | none | useId | none memoised | none | catalog/local.ViewFamily, catalog/index.CatalogVariant, types.Design, catalog/index.insertable, catalog/index.insertVariant | none direct | 0 store subscription(s); re-renders only with its parent | tests/find-it/catalog-pagination.test.tsx, find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+5) | High: presentational, driven by props only (110 lines); it can move to its own file unchanged. |
| `ShowMore` | none | none | none | useRef | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/find-it/catalog-pagination.test.tsx, find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+5) | High: presentational, driven by props only (45 lines); it can move to its own file unchanged. |
| `FamilyBlock` | none | none | useTemplates(s.remove)@899 — stable | useId | 1 memoised | none | catalog/local.ViewFamily, types.Design, catalog/index.ROOM_LABEL, catalog/index.Room | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives); 1 useMemo/useCallback | tests/find-it/catalog-pagination.test.tsx, find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+5) | High: 121 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 2 renderer(s). |
| `ShippedUpdated` | none | none | useTemplates(s.save)@996; useTemplates(s.remove)@997 — stable | useTemplates.getState | none memoised | none | catalog/local.ViewFamily, catalog/index.catalogFamilies | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | tests/find-it/catalog-pagination.test.tsx, find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+5) | High, low value: a 47-line private part of CatalogPage.tsx with 2 store subscription(s); it can move with its parent or alone. |
| `SaveAsTemplate` | [open, setOpen]@1051 | none | useDesign(s.design)@1048; useDesign(s.project)@1049; useDesign(s.editingItemId)@1050 — stable | none | none memoised | none | none | none direct | 3 store subscription(s); re-renders on every change of s.design, s.project (whole-object selector) | tests/find-it/catalog-pagination.test.tsx, find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+5) | High, low value: a 27-line private part of CatalogPage.tsx with 3 store subscription(s); it can move with its parent or alone. |
| `BrandBody` | none | none | none | usePaged×2 | 1 memoised | none | catalog/decorBrands.decorBrands, types.Design, catalog/decorBrands.usesBrand, materials.kindName | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | tests/find-it/catalog-pagination.test.tsx, find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+5) | High, low value: a 68-line private part of CatalogPage.tsx with 0 store subscription(s); it can move with its parent or alone. |
| `DecorBrandList` | [data, setData]@1157; [picked, setPicked]@1160 | none | none | none | 1 memoised | @1161 deps [] | types.Design, materials.Decor, catalog/decorBrands.decorBrands | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | tests/find-it/catalog-pagination.test.tsx, find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+5) | High, low value: a 74-line private part of CatalogPage.tsx with 0 store subscription(s); it can move with its parent or alone. |
| `SavedList` | [rows, setRows]@1226; [failed, setFailed]@1227 | none | none | usePaged | none memoised | @1229 deps [] | types.Design | none direct | 0 store subscription(s); re-renders only with its parent | tests/find-it/catalog-pagination.test.tsx, find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+5) | High, low value: a 55-line private part of CatalogPage.tsx with 0 store subscription(s); it can move with its parent or alone. |
| `TemplateEditor` | [tpl, setT]@1291; [busy, setBusy]@1292 | none | none | none | none memoised | none | catalog/local.LocalTemplate, catalog/local.validateLocalTemplate, catalog/local.templateProblemTexts, catalog/index.FunctionGroup, catalog/index.FUNCTIONS, catalog/index.functionLabel, catalog/index.ROOMS, catalog/index.ROOM_LABEL, catalog/local.MAX_VARIANTS | none direct | 0 store subscription(s); re-renders only with its parent | tests/find-it/catalog-pagination.test.tsx, find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+5) | Medium: 250 lines, 0 store subscription(s), 2 local state(s), 0 effect(s); split along its child components or groups before moving. |
| `FinderPage` | [filter, setFilter]@1576; [openId, setOpenId]@1577; [showActions, setShowActions]@1578; [pageState, setPageState]@1579; [seenJump, setSeenJump]@1582 | none | none | useId | 3 memoised | none | catalog/local.ViewFamily, types.Design | none direct | 0 store subscription(s); re-renders only with its parent; 3 useMemo/useCallback | tests/find-it/catalog-pagination.test.tsx, find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+5) | Medium: 168 lines, 0 store subscription(s), 5 local state(s), 0 effect(s); split along its child components or groups before moving. |
| `FinderTile` | none | none | none | none | none memoised | none | catalog/local.ViewFamily, catalog/index.insertable | none direct | 0 store subscription(s); re-renders only with its parent | tests/find-it/catalog-pagination.test.tsx, find-it/audit-catalog.test.tsx*, find-it/catalog-brands.test.tsx*, find-it/catalog-grid.test.tsx*, find-it/catalog-variants.test.tsx*, find-it/catalog.test.tsx* (+5) | High: presentational, driven by props only (24 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Clearances.tsx

275 lines, 4 component(s); cyclomatic max 8 (`OptionalMm`), cognitive max 9, longest function 89 lines, fan-in 2, fan-out 7 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `OptionalMm` src/ui/Clearances.tsx:22 (62) | control | A millimetre field that may be left empty (= not set). | doc comment | ClearanceFields (src/ui/Clearances.tsx:104): when `kneeSpan(item.design)` | `{ label, value, onChange, hint, }: { label: string; value: number \| undefined; onChange: (v: number \| undefined) => void; hint: string; }` | none |
| E | `ClearanceFields` (exported) src/ui/Clearances.tsx:95 (59) | form | The selected piece's clearance settings: chair space (desks), a service zone, how it is assembled. | doc comment | ProjectPanel (src/ui/Project.tsx:484): when `item` | `{ item }: { item: ProjectItem }` | OptionalMm, Segmented, Toggle, GuidanceTip |
| E | `ZoneToolbar` (exported) src/ui/Clearances.tsx:171 (14) | toolbar | The Clearances toggle and legend, in the plan's own tool row ("Clear." on screen, ADR-112). | doc comment | RoomPlan (src/ui/RoomDrawings.tsx:360): unconditional | `{ on, onChange }: { on: boolean; onChange: (v: boolean) => void }` | Toggle |
| E | `ZoneOverlay` (exported) src/ui/Clearances.tsx:187 (89) | overlay | Every zone as a hatched box on the plan (x across, z down), drawn under the pieces' labels. | doc comment | RoomPlan (src/ui/RoomDrawings.tsx:734): when `showZones` | `{ zones, fs }: { zones: ClearanceZone[]; fs: number }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `OptionalMm` | [text, setText]@35; [seen, setSeen]@36 | none | none | useId | none memoised | none | envelopes.MAX_ZONE_DEPTH | none direct | 0 store subscription(s); re-renders only with its parent | tests/audit-rest.test.tsx | High, low value: a 62-line private part of Clearances.tsx with 0 store subscription(s); it can move with its parent or alone. |
| `ClearanceFields` | none | none | useDesign(s.updateItem)@96 — stable | none | none memoised | none | project.ProjectItem, envelopes.ItemZones, envelopes.ServiceSide, project.isWallHung, envelopes.kneeSpan | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | tests/audit-rest.test.tsx | High: 59 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `ZoneToolbar` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/audit-rest.test.tsx | High: presentational, driven by props only (14 lines); it can move to its own file unchanged. |
| `ZoneOverlay` | none | none | none | useId | none memoised | none | envelopes.ClearanceZone, geometry.boxCentre | none direct | 0 store subscription(s); re-renders only with its parent | tests/audit-rest.test.tsx | High: presentational, driven by props only (89 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/CompatRules.tsx

78 lines, 1 component(s); cyclomatic max 7 (`severityText`), cognitive max 7, longest function 28 lines, fan-in 1, fan-out 4 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `CompatRules` (exported) src/ui/CompatRules.tsx:51 (28) | feedback | Settings › Rules (ADR-100): every compatibility rule with its text, what it applies to and its severity, read from the rule table. | doc comment | ProjectPanel (src/ui/Project.tsx:211): when `if mode === 'configure'` | none | InfoTip |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `CompatRules` | none | none | none | none | none memoised | none | compat.COMPAT_RULES | none direct | 0 store subscription(s); re-renders only with its parent | none attributed | High: presentational, driven by props only (28 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Confirm.tsx

127 lines, 1 component(s); cyclomatic max 9 (`(callback of useEffect)`), cognitive max 11, longest function 79 lines, fan-in 25, fan-out 3 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `ConfirmHost` (exported) src/ui/Confirm.tsx:49 (79) | modal | The one <dialog> that shows the question held in useAsk (confirm or text prompt) and resolves its promise. | verified by reading | App (src/ui/App.tsx:208): unconditional | none | Icon |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ConfirmHost` | [text, setText]@52 | none | useAsk(s.ask)@50 — stable | useRef×4 | none memoised | @56 deps [ask] | none | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | tests/project-actions.test.tsx | High: 79 lines, 1 store subscription(s), 1 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/CountStepper.tsx

177 lines, 1 component(s); cyclomatic max 12 (`CountStepper`), cognitive max 15, longest function 81 lines, fan-in 4, fan-out 8 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `CountStepper` (exported) src/ui/CountStepper.tsx:31 (84) | control | The counts that apply to the selected space or piece, each as − N + (ADR-084). | doc comment | Elevation (src/ui/Elevation.tsx:817): when `selectedSpace` \| InsideEditor (src/ui/Inspector.tsx:264): unconditional \| RoomFront (src/ui/RoomDrawings.tsx:1463): when `at` \| ViewerSlot (src/ui/shell/ViewerSlot.tsx:9): when `render prop countCard, drawn by Viewer3D (src/viewer/Viewer3D.tsx:600) while counts apply` ; returns null when `!rows.length` | `{ style, className, foldable, compact }, ref` | Icon |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `CountStepper` | [folded, setFolded]@35 | none | useDesign(s.design.product)@41; useDesign(s.selectedId)@42; useDesign(s.stepCount)@43 — stable | none | 1 memoised | none | counts.countSubject, counts.countRows, counts.CountKey, design.findInProduct, counts.stepDrops | src/persist/localPrefs.writeLocal | 3 store subscription(s); narrow selectors (fields, actions or primitives); 1 useMemo/useCallback | tests/card-corner.test.ts, find-it/count-stepper.test.tsx*, find-it/quick-count-limits.test.tsx* | High: 84 lines, 3 store subscription(s), 1 local state(s); it reads the store itself, so it carries no prop coupling to its 4 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/DefinitionLists.tsx

282 lines, 3 component(s); cyclomatic max 10 (`PieceDefinitionList`), cognitive max 8, longest function 161 lines, fan-in 1, fan-out 11 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `DefinitionListsPanel` (exported) src/ui/DefinitionLists.tsx:28 (23) | panel | Definition lists in Configure (ADR-307): each list gives the project's variables and settings other values for the pieces linked to it. | doc comment | ProjectPanel (src/ui/Project.tsx:199): when `if mode === 'configure'` | none | InfoTip, ListCard, Icon |
| E | `ListCard` src/ui/DefinitionLists.tsx:52 (161) | form | One definition list: its name, the values it overrides and its delete action. | inferred | DefinitionListsPanel (src/ui/DefinitionLists.tsx:43): when `(inside a callback or list map)` | `{ list }: { list: DefinitionList }` | Select, Icon, Toggle, MmField |
| E | `PieceDefinitionList` (exported) src/ui/DefinitionLists.tsx:218 (65) | panel | The selected piece's definition list (ADR-307): which list it follows, and each variable's value with its source and the piece's own override. | doc comment | ProjectPanel (src/ui/Project.tsx:468): when `(project.definitionLists?.length ?? 0) > 0` | `{ item }: { item: ProjectItem }` | Select |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `DefinitionListsPanel` | none | none | useDesign(s.project)@29; useDesign(s.addDefinitionList)@30 — stable | none | none memoised | none | none | none direct | 2 store subscription(s); re-renders on every change of s.project (whole-object selector) | find-it/definition-lists.test.tsx* | High: 23 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `ListCard` | [msg, setMsg]@58 | none | useDesign(s.project)@53; useDesign(s.renameDefinitionList)@54; useDesign(s.setDefinitionListValue)@55; useDesign(s.setDefinitionListSetting)@56; useDesign(s.removeDefinitionList)@57 — stable | useDesign.getState | none memoised | none | project.DefinitionList, variables.evaluateVariables, defLists.listValues, defLists.listUsers, boards.boardChoices, projectSettings.SettingKey, projectSettings.SETTING_LABEL, types.Material, project.materialKey, defLists.listNameProblem, variables.evaluatedTex… (12 names) | none direct | 5 store subscription(s); re-renders on every change of s.project (whole-object selector) | find-it/definition-lists.test.tsx* | Medium: 161 lines, 5 store subscription(s), 1 local state(s), 0 effect(s); split along its child components or groups before moving. |
| `PieceDefinitionList` | none | none | useDesign(s.project)@219; useDesign(s.linkToList)@220; useDesign(s.setListOverride)@221 — stable | none | none memoised | none | project.ProjectItem, variables.evaluateVariables, defLists.listValues, defLists.valueSource, variables.evaluatedText | none direct | 3 store subscription(s); re-renders on every change of s.project (whole-object selector) | find-it/definition-lists.test.tsx* | High: 65 lines, 3 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Dialog.tsx

215 lines, 3 component(s); cyclomatic max 7 (`Dialog`), cognitive max 5, longest function 91 lines, fan-in 3, fan-out 3 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `Dialog` (exported) src/ui/Dialog.tsx:8 (51) | dialog | Modal shell: header (title + close), scrolling body, optional footer for actions. | verified by reading | AccountDialogState (src/ui/AccountDialog.tsx:346): unconditional \| AppearanceDialog (src/ui/Appearance.tsx:45): unconditional \| AssistantDialog (src/ui/Assistant.tsx:172): unconditional \| SaveAsTemplate (src/ui/CatalogPage.tsx:1058): unconditional \| +23 more | `{ open, onClose, title, children, footer, wide, info, backdropClose = true, inSheet = false, }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean; /** An 'InfoT…` | SheetDialog, ModalDialog |
| E | `SheetDialog` src/ui/Dialog.tsx:61 (63) | dialog | The sheet form of a dialog (ADR-247): a non-modal `<dialog open>` in the Compose sheet; Esc and × close it. | verified by reading | Dialog (src/ui/Dialog.tsx:41): when `open` | `{ title, info, footer, onClose, slot, children, }: { title: string; info?: ReactNode; footer?: ReactNode; onClose: () => void; slot: HTMLElement; children: ReactNode; }` | Icon |
| E | `ModalDialog` src/ui/Dialog.tsx:125 (91) | modal | The modal form of Dialog: a native <dialog> opened with showModal, closed by Esc, × and the backdrop. | verified by reading | Dialog (src/ui/Dialog.tsx:46): unconditional | `{ open, onClose, title, children, footer, wide, info, backdropClose = true, }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean; info?: ReactNode; backdropClos…` | Icon |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `Dialog` | none | none | useUi(s.mode === 'compose')@36 — stable | none | none memoised | none | none | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/catch-up-editor.test.tsx*, find-it/drawer-shell.test.tsx*, find-it/phone-editor.test.tsx*, find-it/sheet-esc-nested.test.tsx* | High: 51 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 27 renderer(s). |
| `SheetDialog` | none | none | useUi(s.askSheet)@76 — stable | useRef | none memoised | @78 deps [ask]; @83 deps [] | none | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/catch-up-editor.test.tsx*, find-it/drawer-shell.test.tsx*, find-it/phone-editor.test.tsx*, find-it/sheet-esc-nested.test.tsx* | High, low value: a 63-line private part of Dialog.tsx with 1 store subscription(s); it can move with its parent or alone. |
| `ModalDialog` | none | none | none | useRef×3 | none memoised | @153 deps [open] | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/catch-up-editor.test.tsx*, find-it/drawer-shell.test.tsx*, find-it/phone-editor.test.tsx*, find-it/sheet-esc-nested.test.tsx* | High, low value: a 91-line private part of Dialog.tsx with 0 store subscription(s); it can move with its parent or alone. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Dialogs.tsx

852 lines, 4 component(s); cyclomatic max 15 (`MaterialPicture`), cognitive max 13, longest function 451 lines, fan-in 22, fan-out 22 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `NewDialog` (exported) src/ui/Dialogs.tsx:63 (140) | dialog | The New… dialog: start from the catalog list, the wizard, fill a wall or room, or a room preset. | inferred | App (src/ui/App.tsx:165): unconditional | `{ open, onClose, onBrowse, onWizard, onFillWall, onFillRoom, onOpened, }: { open: boolean; onClose: () => void; onBrowse?: () => void; onWizard?: () => void; onFillWall?: () => void; /** Fill the room (ADR-173): every w…` | Dialog, InfoTip, Icon, ErrorAlert, RoomPresets, StartFrom |
| E | `RoomPresets` src/ui/Dialogs.tsx:208 (90) | helper-component | New… → Room preset (ADR-210): the shipped room presets; one becomes a project with its room, saved on this device and opened (ADR-060). | doc comment | NewDialog (src/ui/Dialogs.tsx:190): unconditional | `{ open, onOpened }: { open: boolean; onOpened: () => void }` | Icon |
| E | `MaterialsPanel` (exported) src/ui/Dialogs.tsx:303 (451) | panel | Every board in this piece, the saw cut and the user's decor list (ADR-049), shown inline under Configure (ADR-079; it was the Materials dialog). | doc comment | PieceSettingsDialog (src/ui/PieceSettings.tsx:33): when `open` \| SettingsDialog (src/ui/Settings.tsx:73): when `not: inProject` | none | Group, InfoTip, Icon, MmField, Segmented, Toggle, BoardProduct, Select, BoardBand, MaterialPicture |
| E | `MaterialPicture` src/ui/Dialogs.tsx:759 (94) | form | ADR-048: any picture from this device as the board's look. | doc comment | MaterialsPanel (src/ui/Dialogs.tsx:718): when `(inside a callback or list map)` | `{ m }: { m: Material }` | Icon, ErrorAlert, MmField, Toggle |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `NewDialog` | [saveError, setSaveError]@83; [wasOpen, setWasOpen]@85 | none | useDesign(s.load)@81; useDesign(s.openProject)@82 — stable | useRef | none memoised | @92 deps [open] | project.newProject | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | tests/find-it/shell-shortcuts.test.tsx, find-it/audit-boards.test.tsx*, find-it/audit-creating.test.tsx*, find-it/band-guide.test.tsx*, find-it/band-list-gap-marks.test.tsx*, find-it/board-choices.test.tsx* (+4) | High: 140 lines, 2 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `RoomPresets` | [shown, setShown]@211; [error, setError]@212; [wasOpen, setWasOpen]@214 | none | useDesign(s.openProject)@209 — stable | useRef×2 | 1 memoised | @220 deps [open] | catalog/roomPresets.roomPresets, projectTemplate.ProjectTemplate, projectTemplate.projectFromTemplate | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives); 1 useMemo/useCallback | tests/find-it/shell-shortcuts.test.tsx, find-it/audit-boards.test.tsx*, find-it/audit-creating.test.tsx*, find-it/band-guide.test.tsx*, find-it/band-list-gap-marks.test.tsx*, find-it/board-choices.test.tsx* (+4) | High, low value: a 90-line private part of Dialogs.tsx with 1 store subscription(s); it can move with its parent or alone. |
| `MaterialsPanel` | [why, setWhy]@313; [nameMsg, setNameMsg]@314; [decors, setDecors]@316; [decorMsg, setDecorMsg]@317; [bands, setBands]@324; [bandMsg, setBandMsg]@325 | none | useDesign(s.design.materials)@304; useUi(s.setMaterialOpen)@306; useUi(s.setSettingsOpen)@307; useDesign(kerfOf(s.design))@308; useDesign(s.setKerf)@309; useDesign(s.updateMaterial)@310; useDesign(s.addMaterial)@311; useDesign(s.removeMaterial)@312 — stable | usePieceLockHint | none memoised | @318 deps []; @326 deps [] | design.kerfOf, materials.Decor, materials.Band, materials.parseBandList, materials.parseDecorList, types.Material, materials.DECOR_COLUMNS, materials.BAND_COLUMNS, types.MaterialMaker, types.MaterialKind, materials.decorPatch, design.sheetOf, design.newId | none direct | 8 store subscription(s); narrow selectors (fields, actions or primitives); 451-line render function | tests/find-it/shell-shortcuts.test.tsx, find-it/audit-boards.test.tsx*, find-it/audit-creating.test.tsx*, find-it/band-guide.test.tsx*, find-it/band-list-gap-marks.test.tsx*, find-it/board-choices.test.tsx* (+4) | Medium: 451 lines, 6 states; per-board row could be a component. Not read in full. |
| `MaterialPicture` | [busy, setBusy]@763; [problem, setProblem]@764 | none | useDesign(s.updateMaterial)@760; useImageUrls(m.image?.id ?? '')@761 — stable | none | none memoised | none | types.Material, surface.MAX_TILE | src/persist/images.importImage | 2 store subscription(s); narrow selectors (fields, actions or primitives) | tests/find-it/shell-shortcuts.test.tsx, find-it/audit-boards.test.tsx*, find-it/audit-creating.test.tsx*, find-it/band-guide.test.tsx*, find-it/band-list-gap-marks.test.tsx*, find-it/board-choices.test.tsx* (+4) | High, low value: a 94-line private part of Dialogs.tsx with 2 store subscription(s); it can move with its parent or alone. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/DimensionField.tsx

36 lines, 1 component(s); cyclomatic max 5 (`DimensionField`), cognitive max 3, longest function 24 lines, fan-in 3, fan-out 6 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `DimensionField` (exported) src/ui/DimensionField.tsx:13 (24) | control | Settings uses the same axis locks as Compose (ADR-199). | doc comment | PanelEditor (src/ui/Editors.tsx:455): unconditional \| FrameEditor (src/ui/Editors.tsx:645): when `not: b` \| CabinetEditor (src/ui/Inspector.tsx:1281): unconditional \| CornerEditor (src/ui/Inspector.tsx:1741): unconditional \| +2 more | `{ axis, disabled, hint, ...props }: ComponentProps<typeof MmField> & { axis: SizeAxis }` | MmField, DesignBindButton |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `DimensionField` | none | none | useDesign(isAxisLocked( s.project?.items.find((i) => i.id === (s.editingItemId ?? s.drillItemId)), axis, ))@19; useDesign(designBindingHint(s.design, axis))@25 — stable | none | none memoised | none | project.SizeAxis, sizeLock.isAxisLocked, sizeLock.axesText | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | none attributed | High: 24 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 6 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Editors.tsx

958 lines, 7 component(s); cyclomatic max 29 (`FrameEditor`), cognitive max 26, longest function 438 lines, fan-in 1, fan-out 16 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `FrontEditor` (exported) src/ui/Editors.tsx:44 (121) | form | Doors, sliding doors or a flap on a space (ADR-005, ADR-037). | doc comment | SpaceEditor (src/ui/Inspector.tsx:806): when `not: behindDoors && !space.front && !space.handle` | `{ space, onChange, }: { space: Space; onChange: (fn: (s: Space) => Space) => void; }` | Segmented, Counter, GuidanceTip, MmField |
| E | `ApplianceEditor` (exported) src/ui/Editors.tsx:184 (78) | form | Appliance niche on an empty space (ADR-036): every size typed from the appliance's installation drawing. | doc comment | SpaceEditor (src/ui/Inspector.tsx:778): when `space.kind === 'empty'` | `{ space, onChange, }: { space: Extract<Space, { kind: 'empty' }>; onChange: (fn: (s: Space) => Space) => void; }` | Toggle, Select, GuidanceTip, MmField |
| E | `LayoutPicker` (exported) src/ui/Editors.tsx:264 (46) | control | "Apply layout…" from the catalog's interior variants (ADR-033): replaces this space's inside, one undo step. | doc comment | SpaceEditor (src/ui/Inspector.tsx:819): unconditional | `{ space, onChange, }: { space: Space; onChange: (fn: (s: Space) => Space) => void; }` | InfoTip |
| E | `PieceInfo` (exported) src/ui/Editors.tsx:312 (52) | panel | Where the piece came from (ADR-028) and the hardware still to choose (ADR-033). | doc comment | PanelEditor (src/ui/Editors.tsx:444): unconditional \| FrameEditor (src/ui/Editors.tsx:537): unconditional \| CabinetEditor (src/ui/Inspector.tsx:1279): unconditional \| CornerEditor (src/ui/Inspector.tsx:1694): unconditional \| +1 more ; returns null when `!catalog?.origin && !catalog?.hardwareToChoose` | none | Icon |
| E | `ChecksGroup` (exported) src/ui/Editors.tsx:366 (53) | form | Guidance thresholds (ADR-035): typical defaults the user can change for this piece. | doc comment | PanelEditor (src/ui/Editors.tsx:492): unconditional \| FrameEditor (src/ui/Editors.tsx:955): unconditional \| CabinetEditor (src/ui/Inspector.tsx:1498): unconditional \| CornerEditor (src/ui/Inspector.tsx:1880): unconditional \| +1 more | none | Group, GuidanceTip, MmField |
| E | `PanelEditor` (exported) src/ui/Editors.tsx:427 (69) | form | The whole-piece editor of a single panel: size, board, edges and checks. | inferred | Inspector (src/ui/Inspector.tsx:180): when `prod.kind === 'panel'` | `{ p, materials }: { p: PanelParams; materials: Material[] }` | InfoTip, GuidanceTip, PieceInfo, Select, DimensionField, Segmented, ChecksGroup |
| E | `FrameEditor` (exported) src/ui/Editors.tsx:521 (438) | form | Frames (ADR-038): legs, rails, stretchers, slats; beds by mattress size. | doc comment | Inspector (src/ui/Inspector.tsx:182): when `prod.kind === 'frame'` | `{ p }: { p: FrameParams }` | InfoTip, PieceInfo, MmField, Select, GuidanceTip, Segmented, DimensionField, Toggle, Counter, Group, ChecksGroup |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `FrontEditor` | none | none | none | none | none memoised | none | types.Space, types.Front, cabinet.DEFAULT_SLIDING_OVERLAP, cabinet.DEFAULT_SLIDING_TRACK | none direct | 0 store subscription(s); re-renders only with its parent | tests/find-it/piece-editor-inputs.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx*, find-it/common-panel.test.tsx*, find-it/common-shapes.test.tsx*, find-it/common-thickness.test.tsx* (+11) | High: presentational, driven by props only (121 lines); it can move to its own file unchanged. |
| `ApplianceEditor` | none | none | useDesign(s.model.spaces.find((o) => o.nodeId === space.id))@192 — stable | none | none memoised | none | types.Space, types.ApplianceNiche | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | tests/find-it/piece-editor-inputs.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx*, find-it/common-panel.test.tsx*, find-it/common-shapes.test.tsx*, find-it/common-thickness.test.tsx* (+11) | High: 78 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `LayoutPicker` | none | none | none | none | 1 memoised | none | types.Space, catalog/presets.layoutPresets, catalog/index.catalogFamilies, design.holdsSomething, catalog/presets.applyLayout | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | tests/find-it/piece-editor-inputs.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx*, find-it/common-panel.test.tsx*, find-it/common-shapes.test.tsx*, find-it/common-thickness.test.tsx* (+11) | High: presentational, driven by props only (46 lines); it can move to its own file unchanged. |
| `PieceInfo` | none | none | useDesign(s.design.catalog)@313; useDesign(s.updateMeta)@314 — stable | none | none memoised | none | none | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | tests/find-it/piece-editor-inputs.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx*, find-it/common-panel.test.tsx*, find-it/common-shapes.test.tsx*, find-it/common-thickness.test.tsx* (+11) | High: 52 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 5 renderer(s). |
| `ChecksGroup` | none | none | useDesign(s.design.settings?.rules)@367; useDesign(s.design.settings)@368; useDesign(s.updateMeta)@369 — stable | none | none memoised | none | types.RuleSettings, rules.RULE_DEFAULTS | none direct | 3 store subscription(s); narrow selectors (fields, actions or primitives) | tests/find-it/piece-editor-inputs.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx*, find-it/common-panel.test.tsx*, find-it/common-shapes.test.tsx*, find-it/common-thickness.test.tsx* (+11) | High: 53 lines, 3 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 5 renderer(s). |
| `PanelEditor` | none | none | useDesign(s.updatePanel)@428 — stable | none | none memoised | none | types.PanelParams, types.Material | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | tests/find-it/piece-editor-inputs.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx*, find-it/common-panel.test.tsx*, find-it/common-shapes.test.tsx*, find-it/common-thickness.test.tsx* (+11) | High: 69 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `FrameEditor` | none | none | useDesign(s.updateFrame)@522 — stable | usePieceLockHint | none memoised | none | types.FrameParams, frame.seatingDefaults | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives); 438-line render function | tests/find-it/piece-editor-inputs.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx*, find-it/common-panel.test.tsx*, find-it/common-shapes.test.tsx*, find-it/common-thickness.test.tsx* (+11) | Medium: 438 lines but stateless (0 useState): a long form, splittable by Group. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Elevation.tsx

1225 lines, 7 component(s); cyclomatic max 56 (`Elevation`), cognitive max 47, longest function 737 lines, fan-in 5, fan-out 21 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `Elevation` (exported) src/ui/Elevation.tsx:90 (737) | canvas | The piece's front elevation (SVG), a projection of the store's model: panels, fronts, spaces and dimensions; tap to select from the outside in, hover, enter, size tags, divide handles and dividers, problem pins, the Parts lens labels and the quick-count card. | verified by reading | EditorWork (src/ui/shell/EditorWork.tsx:540): when `not: inProject` \| PrintSheet (src/ui/PrintSheet.tsx:75): when `view.mode === 'design'` | `{ print = false }: { print?: boolean } = {}` | WallBehind, Dim, DimV, TagPill, PlusHandle, DividerBar, CountStepper |
| E | `PieceElevation` (exported) src/ui/Elevation.tsx:834 (67) | canvas | One piece's front view from its own model (ADR-185): the printed assembly sheet draws it in each piece's section, for a design and for every piece of a project. | doc comment | PrintAssembly (src/ui/Assembly.tsx:523): when `(inside a callback or list map)` \| PrintClient (src/ui/PrintClient.tsx:54): when `not: picture` | `{ model, materials, label, }: { model: FurnitureModel; materials: Material[]; label: string; }` | Dim, DimV |
| E | `Dim` (exported) src/ui/Elevation.tsx:932 (46) | overlay | A horizontal dimension line with its size label; in the canvas editor the label is a button (size tag). | inferred | Elevation (src/ui/Elevation.tsx:554): when `selectedSpace && selectedId !== null` \| PieceElevation (src/ui/Elevation.tsx:895): unconditional \| RoomPlan (src/ui/RoomDrawings.tsx:787): when `sel` \| RoomFront (src/ui/RoomDrawings.tsx:1418): when `sel` | `{ x1, x2, y, label, fontSize, subtle, tag, }: { x1: number; x2: number; y: number; label: string; fontSize: number; subtle?: boolean; tag?: DimTag; }` | none |
| E | `TagPill` src/ui/Elevation.tsx:980 (37) | overlay | A size tag with no dimension line, its right edge at `x` (the depth, which the front view cannot draw, ADR-284). | doc comment | Elevation (src/ui/Elevation.tsx:572): when `canvas` | `{ x, y, label, fontSize, tag, }: { x: number; y: number; label: string; fontSize: number; tag: DimTag; }` | none |
| E | `DimV` (exported) src/ui/Elevation.tsx:1018 (48) | overlay | A vertical dimension line with its size label. | inferred | Elevation (src/ui/Elevation.tsx:562): when `partAxis === 'y'` \| PieceElevation (src/ui/Elevation.tsx:896): unconditional \| RoomPlan (src/ui/RoomDrawings.tsx:788): when `sel` \| RoomFront (src/ui/RoomDrawings.tsx:1419): when `sel` | `{ y1, y2, x, label, fontSize, subtle, tag, }: { y1: number; y2: number; x: number; label: string; fontSize: number; subtle?: boolean; tag?: DimTag; }` | none |
| E | `PlusHandle` src/ui/Elevation.tsx:1068 (37) | overlay | A green + on a space's edge that divides it (ADR-285): side by side from the right edge, stacked from the bottom. | doc comment | Elevation (src/ui/Elevation.tsx:610): when `canvas && selNode && selNode.kind !== 'split' && selectedSpace` | `{ x, y, r, name, onActivate, }: { x: number; y: number; r: number; name: string; onActivate: () => void; }` | none |
| E | `DividerBar` src/ui/Elevation.tsx:1126 (100) | overlay | The divider between two parts of a split (ADR-285): drag it to size the part before it (a fixed size, one undo step on release), or focus it and use ← → / ↑ ↓ for 10 mm steps. | doc comment | Elevation (src/ui/Elevation.tsx:635): when `canvas && barSplit?.kind === 'split'` | `{ axis, a, b, hit, fontSize, pxScale, index, count, drag, onDrag, onCommit, }: { axis: 'x' \| 'y'; a: { x: number; y: number; w: number; h: number }; b: { x: number; y: number; w: number; h: number }; hit: number; fontSi…` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `Elevation` | [pxScale, setPxScale]@154; [barDrag, setBarDrag]@217; [pos, setPos]@246; [tick, setTick]@247; [pickBox, setPickBox]@288; [openPin, setOpenPin]@343 | none | useDesign(s.model)@91; useDesign(s.design)@92; useDesign(s.selectedId)@93; useDesign(s.tapPiece)@94; useDesign(s.select)@95; useMediaQuery('(hover: hover) and (pointer: fine)')@97; useUi(s.hoverId)@98; useUi(s.setHover)@99; useUi(s.pinnedId)@100; useEntered()@101; useUi(s.enter)@102; useUi(s.focusLook)@103; useDesign(s.showFronts)@104; useImageUrls(imageKey(design.materials))@107; useDesign(st.updateSpace)@202; useDesign(st.tab)@314; useView()@315; useDesign(st.setTab)@347; useUi(st.setMode)@348 — stable | useId, useCanvas, useRef×5, useOutLens | 4 memoised | layout @248 deps []; layout @258 deps [hasCard]; layout @266 deps [b.w, b.h, pad, tick]; layout @272 deps [sb?.x, sb?.y, sb?.w, sb?.h, b.x, b.y, b.w, b.h, tick, desi…; layout @295 deps [picksOn, sb?.x, sb?.y, sb?.w, sb?.h, b.x, b.y, b.w, b.h, t… | types.Panel, surface.faceMapping, design.productRoots, panelRoles.FRONT_ROLES, panelRoles.DRAWER_BOX_ROLES, selectPath.selectionBox, selectPath.inSelection, design.findInProduct, design.spaceParent, selectPath.Selection, spaceNames.WHOLE_LABEL, spaceNames.nam… (22 names) | none direct | 19 store subscription(s); re-renders on every change of s.model, s.design (whole-object selector); 4 useMemo/useCallback; rendered through memo() by EditorWork; 737-line render function | tests/app-render-count.test.tsx, tests/canvas-editor.test.ts, tests/enter-and-focus.test.tsx, tests/prints-exports-ui.test.tsx | Medium-low: 737 lines; five separable concerns (pattern fills, label scaling, quick-count card placement, size tags and divide handles, problem pins). Each is a layout effect plus JSX; extraction as child components needs the shared viewBox maths passed down. |
| `PieceElevation` | none | none | none | none | none memoised | none | types.FurnitureModel, types.Material, types.Panel, panelRoles.FRONT_ROLES, panelRoles.DRAWER_BOX_ROLES | none direct | 0 store subscription(s); re-renders only with its parent | tests/app-render-count.test.tsx, tests/canvas-editor.test.ts, tests/enter-and-focus.test.tsx, tests/prints-exports-ui.test.tsx | High: presentational, driven by props only (67 lines); it can move to its own file unchanged. |
| `Dim` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/app-render-count.test.tsx, tests/canvas-editor.test.ts, tests/enter-and-focus.test.tsx, tests/prints-exports-ui.test.tsx | High: presentational, driven by props only (46 lines); it can move to its own file unchanged. |
| `TagPill` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/app-render-count.test.tsx, tests/canvas-editor.test.ts, tests/enter-and-focus.test.tsx, tests/prints-exports-ui.test.tsx | High: presentational, driven by props only (37 lines); it can move to its own file unchanged. |
| `DimV` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/app-render-count.test.tsx, tests/canvas-editor.test.ts, tests/enter-and-focus.test.tsx, tests/prints-exports-ui.test.tsx | High: presentational, driven by props only (48 lines); it can move to its own file unchanged. |
| `PlusHandle` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/app-render-count.test.tsx, tests/canvas-editor.test.ts, tests/enter-and-focus.test.tsx, tests/prints-exports-ui.test.tsx | High: presentational, driven by props only (37 lines); it can move to its own file unchanged. |
| `DividerBar` | none | none | none | useRef | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/app-render-count.test.tsx, tests/canvas-editor.test.ts, tests/enter-and-focus.test.tsx, tests/prints-exports-ui.test.tsx | High: presentational, driven by props only (100 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Fasteners.tsx

300 lines, 3 component(s); cyclomatic max 26 (`FastenerRow`), cognitive max 27, longest function 179 lines, fan-in 5, fan-out 5 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `FastenersPanel` (exported) src/ui/Fasteners.tsx:37 (31) | panel | Settings › Fasteners (ADR-074): what the user fixes each joint type with, and how many per joint. | doc comment | PieceSettingsDialog (src/ui/PieceSettings.tsx:34): when `open` \| ProjectPanel (src/ui/Project.tsx:201): when `if mode === 'configure'` \| SettingsDialog (src/ui/Settings.tsx:74): when `not: inProject` | none | Group, InfoTip, ErrorAlert, FastenerRow |
| E | `FastenerRow` src/ui/Fasteners.tsx:69 (179) | helper-component | One joint type: the fastener chosen for it, its count per joint and the user's own fastener form. | inferred | FastenersPanel (src/ui/Fasteners.tsx:62): when `ready` | `{ joint, count, choice, }: { joint: JointInfo; count: number; choice?: FastenerChoice; }` | none |
| E | `FastenerCounts` (exported) src/ui/Fasteners.tsx:250 (51) | panel | Hardware tab (ADR-074): the counts and what they become with the user's fasteners, labelled guidance. | doc comment | Hardware (src/ui/Output.tsx:502): when `if !items.length` ; returns null when `!shown.length` | none | GuidanceTip |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `FastenersPanel` | none | none | useFastenerChoices()@38; useFastenerList(s.error)@39; useFastenerList(s.ready)@40 — stable | useFastenerCounts | 1 memoised | none | fasteners.JOINTS | none direct | 3 store subscription(s); narrow selectors (fields, actions or primitives); 1 useMemo/useCallback | none attributed | High: 31 lines, 3 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 3 renderer(s). |
| `FastenerRow` | [name, setName]@81; [per, setPer]@82; [edge, setEdge]@84; [spacing, setSpacing]@86; [seen, setSeen]@92; [seenError, setSeenError]@105 | none | useFastenerList(s.set)@79; useFastenerList(s.clear)@80; useFastenerList(s.error)@104 — stable | useId | none memoised | none | fasteners.JointInfo, fasteners.FastenerChoice, fasteners.fastenerPerOk, fasteners.fastenerEdgeOk, fasteners.fastenerSpacingOk | none direct | 3 store subscription(s); narrow selectors (fields, actions or primitives) | none attributed | Medium: 179 lines, 3 store subscription(s), 6 local state(s), 0 effect(s); split along its child components or groups before moving. |
| `FastenerCounts` | none | none | useFastenerChoices()@252 — stable | useFastenerCounts | none memoised | none | fasteners.GUIDANCE, fasteners.JOINT_BY_ID | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | none attributed | High: 51 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/FindAction.tsx

199 lines, 2 component(s); cyclomatic max 7 (`(callback of useEffect)`), cognitive max 8, longest function 104 lines, fan-in 1, fan-out 4 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `FindAction` (exported) src/ui/FindAction.tsx:35 (104) | overlay | Find an action (ADR-289): a search over the feature tree, the panel blocks and the outputs of the canvas editor. | inferred | EditorWork (src/ui/shell/EditorWork.tsx:596): when `canvas` | `{ open, blocks, outputs, onBlock, onOutput, onClose, }: { open: boolean; blocks: string[]; outputs: [string, string][]; onBlock: (k: string) => void; onOutput: (tab: string) => void; onClose: () => void; }` | none |
| E | `CanvasHints` (exported) src/ui/FindAction.tsx:149 (51) | overlay | First-run hints for the canvas editor (ADR-289): three steps, once per device, skippable. | doc comment | EditorWork (src/ui/shell/EditorWork.tsx:604): when `canvas` | `{ on }: { on: boolean }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `FindAction` | [q, setQ]@51; [shown, setShown]@52 | none | none | useRef | 1 memoised | @54 deps [open] | none | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | tests/canvas-editor.test.ts | High: 104 lines, 0 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `CanvasHints` | [step, setStep]@151; [due, setDue]@152 | none | none | useRef | none memoised | @154 deps [show] | none | src/persist/localPrefs.writeLocal | 0 store subscription(s); re-renders only with its parent | tests/canvas-editor.test.ts | High: 51 lines, 0 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Gaps.tsx

483 lines, 3 component(s); cyclomatic max 12 (`GapRow`), cognitive max 11, longest function 319 lines, fan-in 1, fan-out 5 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
|  | `GapsPage` (exported) src/ui/Gaps.tsx:46 (319) | page | The Gaps page: the gaps ledger with filters, ratings and export. | inferred | App (src/ui/App.tsx:148): when `page === 'gaps'` [lazy chunk] | `{ onDone, designOpen = true, }: { onDone: () => void; /** Back to the editor only with a design open, as the Catalog (ADR-120, ADR-211). */ designOpen?: boolean; }` | Icon, GapRow |
|  | `GapRow` src/ui/Gaps.tsx:366 (109) | helper-component | One gap of the ledger. | inferred | GapsPage (src/ui/Gaps.tsx:353): when `(inside a callback or list map)` | `{ gap: g, mark, ready, onChange, }: { gap: Gap; mark: GapMark \| undefined; ready: boolean; onChange: (patch: Partial<Pick<GapMark, 'decision' \| 'note'>>) => void; }` | FragmentNote |
|  | `FragmentNote` src/ui/Gaps.tsx:476 (8) | helper-component | A note inside a gap row. | inferred | GapRow (src/ui/Gaps.tsx:437): when `(inside a callback or list map)` | `{ note }: { note: string }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `GapsPage` | [marks, setMarks]@54; [error, setError]@55; [query, setQuery]@56; [kinds, setKinds]@57; [ratings, setRatings]@58; [showDecisions, setShowDecisions]@59; [ready, setReady]@61; [fileMsg, setFileMsg]@154 | none | none | useRef×2 | 5 memoised | @64 deps []; @101 deps [write] listens: pagehide | gaps.GapMark, gaps.GapStatusKind, gaps.RatingFilter, gaps.gapCounts, gaps.ratingCounts, gaps.filterGaps, gaps.decisionsText, gaps.isMarked, gaps.RatingKey, gaps.GapRating, gaps.gapMarksFile, gaps.readGapMarksFile, gaps.STATUS_KINDS, gaps.STATUS_LABEL, gaps.RA… (17 names) | none direct | 0 store subscription(s); re-renders only with its parent; 5 useMemo/useCallback; 319-line render function | find-it/feature-gaps-sync.test.tsx*, find-it/gaps-ratings.test.tsx* | Low without a prior split: 319 lines, 0 store subscription(s), 8 local state(s), 2 effect(s) in one function. |
| `GapRow` | none | none | none | none | none memoised | none | gaps.Gap, gaps.GapMark, gaps.RATING_KEYS, gaps.hasConflict, gaps.RATING_LABEL | none direct | 0 store subscription(s); re-renders only with its parent | find-it/feature-gaps-sync.test.tsx*, find-it/gaps-ratings.test.tsx* | High: presentational, driven by props only (109 lines); it can move to its own file unchanged. |
| `FragmentNote` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/feature-gaps-sync.test.tsx*, find-it/gaps-ratings.test.tsx* | High: presentational, driven by props only (8 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/History.tsx

506 lines, 5 component(s); cyclomatic max 14 (`HistoryForProject`), cognitive max 11, longest function 203 lines, fan-in 3, fan-out 13 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `ProjectHistory` (exported) src/ui/History.tsx:29 (4) | panel | A project switch remounts its history, so no rows or pending messages leak to the next project (ADR-200). | doc comment | ProjectPanel (src/ui/Project.tsx:496): unconditional | none | HistoryForProject |
| E | `HistoryForProject` src/ui/History.tsx:33 (203) | panel | The kept versions of the open project: keep, restore, delete, and the edit history dialog. | inferred | ProjectHistory (src/ui/History.tsx:31): unconditional | none | Group, InfoTip, Icon, OrphanVersions, EditHistory |
| E | `OrphanVersions` (exported) src/ui/History.tsx:242 (129) | panel | Versions of deleted projects (ADR-211, G-389): kept versions whose project was deleted with Keep versions (ADR-203). | doc comment | HistoryForProject (src/ui/History.tsx:231): unconditional \| ProjectsPage (src/ui/shell/ProjectsPage.tsx:412): unconditional ; returns null when `!rows.length` | `{ reload }: { reload: number }` | Group, Icon |
| E | `EditHistory` src/ui/History.tsx:373 (43) | dialog | The named undo steps (ADR-123): earlier steps, now, and undone steps; tapping one goes back or forward to it. | doc comment | HistoryForProject (src/ui/History.tsx:232): unconditional | `{ open, onClose }: { open: boolean; onClose: () => void }` | Dialog |
| E | `StyleSuggestions` (exported) src/ui/History.tsx:421 (86) | panel | Style suggestions (ADR-123): built-in styles from the shipped boards and handle kinds, and the user's own combinations from their saved projects, applied through the finish scope chosen above (ADR-055). | doc comment | MaterialFields (src/ui/MaterialDialog.tsx:605): when `inProject && item` | `{ itemId, scope }: { itemId: string; scope: FinishScope }` | InfoTip |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ProjectHistory` | none | none | useDesign(s.project!.id)@30 — stable | none | none memoised | none | none | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | tests/project-actions.test.tsx, find-it/history.test.tsx*, find-it/projects-deleted-versions.test.tsx* | High: 4 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `HistoryForProject` | [steps, setSteps]@39; [versions, setVersions]@40; [loading, setLoading]@41; [readError, setReadError]@42; [msg, setMsg]@43; [reload, setReload]@44; [busy, setBusy]@45 | none | useDesign(s.project)@34; useDesign(s.projectDirtyAt)@35; useDesign(!!s.editingItemId)@37 — stable | useRef, useDesign.getState×4 | none memoised | @47 deps [id, reload, dirtyAt] | projectVersion.ProjectVersion, projectVersion.VERSION_KIND_TEXT | none direct | 3 store subscription(s); re-renders on every change of s.project (whole-object selector) | tests/project-actions.test.tsx, find-it/history.test.tsx*, find-it/projects-deleted-versions.test.tsx* | Medium: 203 lines, 3 store subscription(s), 7 local state(s), 1 effect(s); split along its child components or groups before moving. |
| `OrphanVersions` | [rows, setRows]@244; [again, setAgain]@245; [readError, setReadError]@246; [busy, setBusy]@247; [msg, setMsg]@248 | none | useDesign(s.openProject)@243 — stable | none | none memoised | @249 deps [reload, again]; @269 deps [] | projectVersion.ProjectVersion, design.newId, projectVersion.VERSION_KIND_TEXT | src/persist/events.onSavedChange | 1 store subscription(s); narrow selectors (fields, actions or primitives) | tests/project-actions.test.tsx, find-it/history.test.tsx*, find-it/projects-deleted-versions.test.tsx* | High: 129 lines, 1 store subscription(s), 5 local state(s); it reads the store itself, so it carries no prop coupling to its 2 renderer(s). |
| `EditHistory` | none | none | useDesign(s.projectPastNames)@374; useDesign(s.projectFutureNames)@375; useDesign(s.jumpProject)@376; useDesign(s.projectHistoryTrimmed)@378 — stable | none | none memoised | none | none | none direct | 4 store subscription(s); narrow selectors (fields, actions or primitives) | tests/project-actions.test.tsx, find-it/history.test.tsx*, find-it/projects-deleted-versions.test.tsx* | High, low value: a 43-line private part of History.tsx with 4 store subscription(s); it can move with its parent or alone. |
| `StyleSuggestions` | [open, setOpen]@423; [mine, setMine]@424; [msg, setMsg]@425 | none | useDesign(s.applyStyle)@422 — stable | none | 1 memoised | @426 deps [open] | finish.FinishScope, styles.Style, styles.yourStyles, styles.builtInStyles, styles.HANDLE_NAMES | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives); 1 useMemo/useCallback | tests/project-actions.test.tsx, find-it/history.test.tsx*, find-it/projects-deleted-versions.test.tsx* | High: 86 lines, 1 store subscription(s), 3 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Info.tsx

100 lines, 2 component(s); cyclomatic max 4 (`InfoPage`), cognitive max 3, longest function 61 lines, fan-in 1, fan-out 4 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
|  | `Domain` src/ui/Info.tsx:11 (23) | helper-component | One domain of the feature tree, rendered recursively. | inferred | InfoPage (src/ui/Info.tsx:95): when `(inside a callback or list map)` | `{ d, open }: { d: FeatureDomain; open: boolean }` | none |
|  | `InfoPage` (exported) src/ui/Info.tsx:40 (61) | page | The Information page: the feature tree by domain, with a link to Gaps. | inferred | App (src/ui/App.tsx:150): when `page === 'info'` [lazy chunk] | `{ onDone, designOpen = true, onGaps, }: { onDone: () => void; designOpen?: boolean; /** Opens the Gaps page (ADR-101); the button shows only when this is given. */ onGaps?: () => void; }` | Icon, Domain |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `Domain` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-information.test.tsx*, find-it/feature-details.test.tsx*, find-it/feature-gaps-sync.test.tsx*, find-it/info.test.tsx* | High: presentational, driven by props only (23 lines); it can move to its own file unchanged. |
| `InfoPage` | [showAdrs, setShowAdrs]@52 | none | useMediaQuery(PHONE)@50 — stable | none | none memoised | none | none | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/audit-information.test.tsx*, find-it/feature-details.test.tsx*, find-it/feature-gaps-sync.test.tsx*, find-it/info.test.tsx* | High: 61 lines, 1 store subscription(s), 1 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Inspector.tsx

2354 lines, 23 component(s); cyclomatic max 38 (`SpaceEditor`), cognitive max 32, longest function 290 lines, fan-in 4, fan-out 33 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `EnteredStatus` src/ui/Inspector.tsx:113 (14) | feedback | The shown state of an entered space (ADR-270): what is entered and a way out; nothing otherwise. | verified by reading | InsideEditor (src/ui/Inspector.tsx:256): unconditional \| ComposeStart (src/ui/Inspector.tsx:312): unconditional \| SpaceEditor (src/ui/Inspector.tsx:624): unconditional ; returns null when `!enteredId` | none | none |
| E | `Inspector` (exported) src/ui/Inspector.tsx:156 (41) | inspector | The piece editor (ADR-079). | verified by reading | EditorWork (src/ui/shell/EditorWork.tsx:485): when `not: inProject` \| PieceSettingsDialog (src/ui/PieceSettings.tsx:31): when `open` \| SettingsDialog (src/ui/Settings.tsx:71): when `not: inProject` | `{ mode }: { mode: 'compose' \| 'configure' }` | KitBanner, KitEditor, SpaceEditor, ComposeStart, DeskEditor, CornerEditor, PanelEditor, FrameEditor, PanelSetEditor, CabinetEditor, SizeLockNote, VariablesPanel |
| E | `SizeLockNote` src/ui/Inspector.tsx:218 (17) | feedback | A project piece open in the editor with its size locked (ADR-122): says so, and why the last size edit was refused. | verified by reading | Inspector (src/ui/Inspector.tsx:190): unconditional ; returns null when `!axesKey && !notice` | none | none |
| E | `InsideEditor` (exported) src/ui/Inspector.tsx:240 (28) | inspector | Inside a project piece, edited without leaving the project editor (ADR-088): the selected space's own panel, or for the whole piece where to tap and its quick counts. | verified by reading | ProjectPanel (src/ui/Project.tsx:400): when `drillId === item.id` | none | SpaceEditor, EnteredStatus, StructureTree, InfoTip, CountStepper |
| E | `ComposeStart` src/ui/Inspector.tsx:270 (87) | selection | Compose with nothing selected: where to tap, or a way into each space tree. | doc comment | Inspector (src/ui/Inspector.tsx:172): when `not: found` | none | InfoTip, EnteredStatus, StructureTree, PieceSize, Icon |
| E | `EditorRail` src/ui/Inspector.tsx:399 (38) | toolbar | Steps rail above a whole-piece editor: a map of the stages (size → inside → build → boards → cut) with the state of each. | verified by reading | CabinetEditor (src/ui/Inspector.tsx:1270): unconditional \| CornerEditor (src/ui/Inspector.tsx:1677): unconditional \| PanelSetEditor (src/ui/Inspector.tsx:1934): unconditional \| DeskEditor (src/ui/Inspector.tsx:2180): unconditional | `{ steps, inside }: { steps: Step[]; inside?: () => void }` | Steps |
| E | `DrawerHead` src/ui/Inspector.tsx:468 (16) | feedback | The drawer head (ADR-267): path, title and size stay at the top while the body scrolls. | verified by reading | SpaceEditor (src/ui/Inspector.tsx:588): unconditional | `{ name, children }: { name: string; children: ReactNode }` | none |
| E | `Crumbs` src/ui/Inspector.tsx:485 (53) | selection | The breadcrumb of the selected space: whole piece / root / … / this space, each a select button; Up one level on a phone. | verified by reading | SpaceEditor (src/ui/Inspector.tsx:589): unconditional | `{ root, id, rootLabel, wholeLabel, }: { root: Space; id: string; rootLabel: string; wholeLabel: string; }` | Icon |
| E | `SpaceEditor` src/ui/Inspector.tsx:539 (290) | inspector | The Compose editor of the selected space: head, breadcrumb, structure tree, contents (shelves, drawers, rail, appliance), fronts, handles, divide and layout. | inferred | Inspector (src/ui/Inspector.tsx:165): when `found` \| InsideEditor (src/ui/Inspector.tsx:247): when `if found` | `{ space, root, rootLabel, wholeLabel, }: { space: Space; root: Space; rootLabel: string; wholeLabel: string; }` | DrawerHead, Crumbs, InfoTip, EnteredStatus, StructureTree, Icon, Section, SplitEditor, Segmented, Counter, Toggle, DrawerHeights, MmField, ApplianceEditor, FrontEditor, RunHandleNote, HandleEditor, Group, LayoutPicker |
| E | `RunHandleNote` src/ui/Inspector.tsx:831 (21) | feedback | The run handle's kind and hole spacing, read-only: the run sets them, the piece's own stay in its design (ADR-203). | doc comment | SpaceEditor (src/ui/Inspector.tsx:808): when `runHandle && (space.front \|\| (space.kind === 'drawers' && !behindDoors))` | `{ handle }: { handle: RunHandle['handle'] }` | none |
| E | `HandleEditor` src/ui/Inspector.tsx:853 (59) | form | Handle kind and position of a front. | inferred | SpaceEditor (src/ui/Inspector.tsx:810): when `space.front \|\| space.handle \|\| (space.kind === 'drawers' && !behindDoors)` | `{ space, onChange, }: { space: Space; onChange: (fn: (s: Space) => Space) => void; }` | Segmented, Select |
| E | `DrawerHeights` src/ui/Inspector.tsx:913 (92) | form | Equal or typed heights of the drawers of a space. | inferred | SpaceEditor (src/ui/Inspector.tsx:719): when `space.kind === 'drawers' && space.count > 1` | `{ space, onChange, }: { space: Extract<Space, { kind: 'drawers' }>; onChange: (fn: (s: Space) => Space) => void; }` | Segmented, InfoTip, SizeShareField |
| E | `SplitEditor` src/ui/Inspector.tsx:1006 (167) | form | Divide a space: direction, count, each part's size or share, variable binding and stagger. | inferred | SpaceEditor (src/ui/Inspector.tsx:667): when `space.kind === 'split'` | `{ space, onChange, onSelect, }: { space: Extract<Space, { kind: 'split' }>; onChange: (fn: (s: Space) => Space) => void; onSelect: (id: string) => void; }` | Segmented, Counter, SizeShareField, BindButton, StaggerEditor |
| E | `StaggerEditor` src/ui/Inspector.tsx:1178 (70) | form | Staggered rows (ADR-282): each row of a stacked split divided with spans of three widths, the dividers of neighbouring rows not lining up. | doc comment | SplitEditor (src/ui/Inspector.tsx:1150): when `space.axis === 'y'` | `{ space, onChange, }: { space: Extract<Space, { kind: 'split' }>; onChange: (fn: (s: Space) => Space) => void; }` | Group, MmField, Toggle |
| E | `CabinetEditor` src/ui/Inspector.tsx:1249 (253) | form | The whole-piece editor of a cabinet: size, bays, construction, back, plinth, drawers and checks. | inferred | Inspector (src/ui/Inspector.tsx:186): when `not: prod.kind === 'panels'` | `{ p, materials }: { p: CabinetParams; materials: Material[] }` | EditorRail, InfoTip, PieceInfo, DimensionField, BaysGroup, Segmented, MmField, DesignBindButton, Group, DrawerSettingsGroup, ChecksGroup |
| E | `DrawerSettingsGroup` src/ui/Inspector.tsx:1503 (51) | form | Drawer construction settings shared by the cabinet and desk editors. | inferred | CabinetEditor (src/ui/Inspector.tsx:1497): unconditional \| DeskEditor (src/ui/Inspector.tsx:2293): when `ped` | `{ value: d, onChange, }: { value: CabinetParams['drawers']; onChange: (v: CabinetParams['drawers']) => void; }` | Group, MmField, Toggle, InfoTip, RunnerLengths |
| E | `RunnerLengths` src/ui/Inspector.tsx:1559 (46) | helper-component | Runner lengths you can buy: saved only when every entry is a positive whole number; otherwise the text stays, marked, with the reason (ADR-254, ADR-008: nothing is dropped without a word). | doc comment | DrawerSettingsGroup (src/ui/Inspector.tsx:1547): unconditional | `{ lengths, onChange, }: { lengths: readonly number[]; onChange: (v: number[]) => void; }` | InfoTip |
| E | `LoosePanelName` src/ui/Inspector.tsx:1607 (43) | control | A loose panel's name: an empty name is said and not saved (ADR-254); Escape restores the saved one. | doc comment | PanelSetEditor (src/ui/Inspector.tsx:1952): when `(inside a callback or list map)` | `{ id, name, onChange, }: { id: string; name: string; onChange: (v: string) => void; }` | none |
| E | `CornerEditor` src/ui/Inspector.tsx:1651 (233) | form | The whole-piece editor of a corner cabinet. | inferred | Inspector (src/ui/Inspector.tsx:178): when `prod.kind === 'corner'` | `{ p, materials }: { p: CornerParams; materials: Material[] }` | EditorRail, InfoTip, PieceInfo, Segmented, DimensionField, MmField, Group, ChecksGroup |
| E | `PanelSetEditor` src/ui/Inspector.tsx:1886 (180) | form | Panel set (ADR-041): a list of cut sizes. | doc comment | Inspector (src/ui/Inspector.tsx:184): when `prod.kind === 'panels'` | `{ p, materials }: { p: PanelSetParams; materials: Material[] }` | EditorRail, InfoTip, Group, LoosePanelName, MmField, Counter, Select, Toggle, JointsEditor |
| E | `JointsEditor` src/ui/Inspector.tsx:2077 (65) | form | Screwed joints between placed panels (ADR-041 amendment); screws are the user's choice. | doc comment | PanelSetEditor (src/ui/Inspector.tsx:2062): unconditional ; returns null when `placed.length < 2 && !joints.length` | `{ p }: { p: PanelSetParams }` | Section, GuidanceTip, Select |
| E | `DeskEditor` src/ui/Inspector.tsx:2150 (148) | form | The whole-piece editor of a desk. | inferred | Inspector (src/ui/Inspector.tsx:176): when `prod.kind === 'desk'` | `{ p, deskId, materials, }: { p: DeskParams; deskId: string; materials: Material[]; }` | EditorRail, PieceInfo, DimensionField, Segmented, MmField, InfoTip, Group, Toggle, DrawerSettingsGroup, ChecksGroup |
| E | `BaysGroup` src/ui/Inspector.tsx:2300 (55) | form | Quick layout for the whole inside: bays side by side, the same shelves and doors in each (core `makeBays`). | doc comment | CabinetEditor (src/ui/Inspector.tsx:1309): unconditional | `{ interior, onChange }: { interior: Space; onChange: (s: Space) => void }` | Group, Counter, InfoTip, Segmented |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `EnteredStatus` | none | none | useEntered()@114; useUi(s.exitEntered)@115; useDesign((enteredId ? nameOfSpace(s.design.product, enteredId) : null))@116 — stable | none | none memoised | none | spaceNames.nameOfSpace | none direct | 3 store subscription(s); narrow selectors (fields, actions or primitives) | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High: 14 lines, 3 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 3 renderer(s). |
| `Inspector` | none | none | useDesign(s.design)@157 — stable | useShownId | none memoised | none | design.findInProduct, spaceNames.WHOLE | none direct | 1 store subscription(s); re-renders on every change of s.design (whole-object selector); rendered through memo() by EditorWork | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High for the file, low need for the component: Inspector itself is a 41-line router. The file can be split by product kind (CabinetEditor, CornerEditor, DeskEditor, PanelSetEditor, SpaceEditor group) with no behaviour change; Editors.tsx already holds four editors moved out this way. |
| `SizeLockNote` | none | none | useDesign({ const id = s.editingItemId ?? s.drillItemId; return lockedAxes(s.project?.items.find((i) => i.id === id)).join(','); })@219; useDesign(s.notice)@223 — stable | none | none memoised | none | sizeLock.lockedAxes, project.SizeAxis, sizeLock.axesText | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High, low value: a 17-line private part of Inspector.tsx with 2 store subscription(s); it can move with its parent or alone. |
| `InsideEditor` | none | none | useDesign(s.design)@241 — stable | useShownId | none memoised | none | design.findInProduct, spaceNames.WHOLE | none direct | 1 store subscription(s); re-renders on every change of s.design (whole-object selector) | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High: 28 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `ComposeStart` | none | none | useDesign(s.design.product)@271; useDesign(s.select)@272; useDesign(s.selectedId === null)@273; useDesign(s.resizePiece)@274; useDesign(isSizeLocked(s.project?.items.find((i) => i.id === (s.editingItemId ?? s.drillItemId))))@276; useDesign(lockedAxes(s.project?.items.find((i) => i.id === (s.editingItemId ?? s.drillItemId))).join())@280; useUi(s.setSettingsOpen)@287; useDesign(s.model.panels.length)@288 — stable | useUi.getState, useDesign.getState | 1 memoised | none | sizeLock.isSizeLocked, sizeLock.lockedAxes, project.SizeAxis, design.productRoots, spaceNames.WHOLE | none direct | 8 store subscription(s); narrow selectors (fields, actions or primitives); 1 useMemo/useCallback | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High, low value: a 87-line private part of Inspector.tsx with 8 store subscription(s); it can move with its parent or alone. |
| `EditorRail` | none | none | useDesign(s.model.diagnostics)@400; useDesign(s.setTab)@401; useUi(s.setMode)@402; useUi(s.setSettingsOpen)@403 — stable | none | none memoised | none | none | none direct | 4 store subscription(s); narrow selectors (fields, actions or primitives) | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High: 38 lines, 4 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 4 renderer(s). |
| `DrawerHead` | [said, setSaid]@469 | none | none | none | none memoised | @470 deps [name] | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High, low value: a 16-line private part of Inspector.tsx with 0 store subscription(s); it can move with its parent or alone. |
| `Crumbs` | none | none | useDesign(s.select)@496; useDesign(s.model)@497; useMediaQuery('(max-width: 760px)')@499 — stable | none | none memoised | none | types.Space, design.findSpace, design.parentOf, selectPath.parentSel | none direct | 3 store subscription(s); re-renders on every change of s.model (whole-object selector) | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High, low value: a 53-line private part of Inspector.tsx with 3 store subscription(s); it can move with its parent or alone. |
| `SpaceEditor` | none | none | useDesign(s.updateSpace)@550; useDesign(s.select)@551; useDesign(s.design.id)@552; useUi(s.pinnedId === space.id)@553; useUi(s.pin)@554; useUi(s.unpin)@555; useEntered()@556; useUi(s.enter)@557; useUi(s.focusLook)@558; useUi(s.cycleFocus)@559; useDesign(s.model.spaces.find((o) => o.nodeId === space.id))@560; useDesign(s.model.diagnostics)@561; useDesign(s.project)@572; useDesign(s.editingItemId ?? s.drillItemId)@573 — stable | none | 2 memoised | none | types.Space, design.splitSpace, design.parentOf, project.runHandleFor, design.insideDoors, spaceNames.placed, spaceNames.spacePlace, spaceNames.KIND_LABEL, types.SpaceKind, design.changeKind, counts.MAX_SHELVES, counts.MAX_DRAWERS, design.setDrawerCount | none direct | 14 store subscription(s); re-renders on every change of s.project (whole-object selector); 2 useMemo/useCallback | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | Medium: 290 lines, 14 store subscriptions, renders 19 child kinds. Contents, fronts, handles and divide blocks are separable by the Section they render; shared inputs are `space` and `updateSpace`. |
| `RunHandleNote` | none | none | none | none | none memoised | none | project.RunHandle | none direct | 0 store subscription(s); re-renders only with its parent | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High: presentational, driven by props only (21 lines); it can move to its own file unchanged. |
| `HandleEditor` | none | none | none | none | none memoised | none | types.Space, types.Handle, project.BAR_SPACINGS, cabinet.defaultHandlePosition | none direct | 0 store subscription(s); re-renders only with its parent | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High: presentational, driven by props only (59 lines); it can move to its own file unchanged. |
| `DrawerHeights` | none | none | useDesign(s.model.panels)@920 — stable | none | 1 memoised | none | types.Space, design.fr, types.SplitSize | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives); 1 useMemo/useCallback | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High, low value: a 92-line private part of Inspector.tsx with 1 store subscription(s); it can move with its parent or alone. |
| `SplitEditor` | none | none | useDesign(s.model.spaces)@1015; useDesign(s.project)@1017; useDesign(s.drillItemId)@1018 — stable | none | none memoised | none | types.Space, types.SplitSize, design.holdsSomething, design.splitSpace, design.MAX_SPLIT_PARTS, design.unsplit | none direct | 3 store subscription(s); re-renders on every change of s.project (whole-object selector) | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | Medium: 167 lines, 3 store subscription(s), 0 local state(s), 0 effect(s); split along its child components or groups before moving. |
| `StaggerEditor` | none | none | none | none | none memoised | none | types.Space, types.StaggerRule, stagger.DEFAULT_STAGGER_WIDTHS, stagger.newSeed | none direct | 0 store subscription(s); re-renders only with its parent | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High: presentational, driven by props only (70 lines); it can move to its own file unchanged. |
| `CabinetEditor` | none | none | useDesign(s.updateCabinet)@1250; useDesign(designBindingHint(s.design, 'mountHeight'))@1253; useDesign(s.select)@1254 — stable | usePieceLockHint | none memoised | none | types.CabinetParams, types.Material, design.DEFAULT_MOUNT_HEIGHT, types.FrontStyle | none direct | 3 store subscription(s); narrow selectors (fields, actions or primitives) | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | Medium: 253 lines, 3 store subscription(s), 0 local state(s), 0 effect(s); split along its child components or groups before moving. |
| `DrawerSettingsGroup` | none | none | none | none | none memoised | none | types.CabinetParams | none direct | 0 store subscription(s); re-renders only with its parent | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High: presentational, driven by props only (51 lines); it can move to its own file unchanged. |
| `RunnerLengths` | [text, setText]@1566; [seen, setSeen]@1567 | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High, low value: a 46-line private part of Inspector.tsx with 0 store subscription(s); it can move with its parent or alone. |
| `LoosePanelName` | [text, setText]@1616; [seen, setSeen]@1617 | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High, low value: a 43-line private part of Inspector.tsx with 0 store subscription(s); it can move with its parent or alone. |
| `CornerEditor` | none | none | useDesign(s.updateCorner)@1652; useDesign(s.select)@1654 — stable | usePieceLockHint | none memoised | none | types.CornerParams, types.Material, design.DEFAULT_MOUNT_HEIGHT | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | Medium: 233 lines, 2 store subscription(s), 0 local state(s), 0 effect(s); split along its child components or groups before moving. |
| `PanelSetEditor` | [decors, setDecors]@1892 | none | useDesign(s.updatePanelSet)@1887; useDesign(s.setLoosePanelBoard)@1888; useDesign(s.project)@1890; useDesign(s.design)@1891 — stable | none | 1 memoised | @1893 deps [] | types.PanelSetParams, types.Material, materials.Decor, boards.boardChoices, project.materialKey, types.LoosePanel, design.newId, design.MAX_LOOSE, limits.POSITION_MAX | none direct | 4 store subscription(s); re-renders on every change of s.project, s.design (whole-object selector); 1 useMemo/useCallback | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | Medium: 180 lines, 4 store subscription(s), 1 local state(s), 1 effect(s); split along its child components or groups before moving. |
| `JointsEditor` | [a, setA]@2080; [b, setB]@2081 | none | useDesign(s.updatePanelSet)@2078 — stable | none | none memoised | none | types.PanelSetParams, spaceNames.placed | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High, low value: a 65-line private part of Inspector.tsx with 1 store subscription(s); it can move with its parent or alone. |
| `DeskEditor` | none | none | useDesign(s.select)@2159; useDesign(s.updateDesk)@2160 — stable | usePieceLockHint | none memoised | none | types.DeskParams, types.Material, design.usesPedestal, design.pedestalRoot, types.DeskSupport | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High: 148 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `BaysGroup` | none | none | none | none | none memoised | none | types.Space, design.bayLayoutOf, design.makeBays, design.MAX_BAYS, counts.MAX_SHELVES | none direct | 0 store subscription(s); re-renders only with its parent | tests/app-render-count.test.tsx, tests/enter-and-focus.test.tsx, tests/pin-and-deep.test.tsx, tests/size-lock-note.test.tsx, find-it/audit-composition.test.tsx*, find-it/back-fixings.test.tsx* (+14) | High: presentational, driven by props only (55 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/KitPanel.tsx

73 lines, 2 component(s); cyclomatic max 2 (`name (callback of useDesign)`), cognitive max 1, longest function 37 lines, fan-in 1, fan-out 5 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `KitBanner` (exported) src/ui/KitPanel.tsx:12 (23) | feedback | The banner and Unlock all edits; shown wherever the full editor would be. | doc comment | KitEditor (src/ui/KitPanel.tsx:42): unconditional \| Inspector (src/ui/Inspector.tsx:162): when `mode === 'compose'` | none | Icon |
| E | `KitEditor` (exported) src/ui/KitPanel.tsx:37 (37) | inspector | The kit editor under Settings: the banner and the outer size. | doc comment | Inspector (src/ui/Inspector.tsx:162): when `not: mode === 'compose'` | none | KitBanner, DimensionField |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `KitBanner` | none | none | useDesign(s.design.catalog?.origin?.productName ?? s.design.name)@13; useDesign(s.unlockKit)@14 — stable | none | none memoised | none | none | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | none attributed | High: 23 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 2 renderer(s). |
| `KitEditor` | none | none | useDesign(s.design.product)@38; useDesign(s.updateCabinet)@39 — stable | none | none memoised | none | none | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | none attributed | High: 37 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/MaterialDialog.tsx

608 lines, 2 component(s); cyclomatic max 57 (`MaterialFields`), cognitive max 60, longest function 501 lines, fan-in 1, fan-out 20 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `MaterialDialog` (exported) src/ui/MaterialDialog.tsx:85 (22) | dialog | One Material control (ADR-163), opened from the header bar everywhere: a board on one part, the item, the group (the selected items, else the item's run) or the whole project, on any combination of part roles. | doc comment | App (src/ui/App.tsx:195): unconditional | none | Dialog, InfoTip, MaterialFields |
| E | `MaterialFields` src/ui/MaterialDialog.tsx:108 (501) | form | The body of the Material dialog: scope (part, item, group, project), board, decor, edge band, seller product and style suggestions. | inferred | MaterialDialog (src/ui/MaterialDialog.tsx:103): when `open` | none | Select, InfoTip, Icon, ProductPicker, MmField, StyleSuggestions |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `MaterialDialog` | none | none | useMediaQuery('(max-width: 760px)')@86; useUi(s.materialOpen)@87; useUi(s.setMaterialOpen)@88 — stable | none | none memoised | none | none | none direct | 3 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/audit-boards.test.tsx*, find-it/band-guide.test.tsx*, find-it/band-list-gap-marks.test.tsx*, find-it/board-choices.test.tsx*, find-it/boards-step.test.tsx*, find-it/part-boards.test.tsx* | High: 22 lines, 3 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `MaterialFields` | [scope, setScope]@123; [roles, setRoles]@124; [partId, setPartId]@126; [boardKey, setBoardKey]@130; [msg, setMsg]@131; [force, setForce]@132; [decors, setDecors]@133; [bandChoice, setBandChoice]@140; [own, setOwn]@141; [picker, setPicker]@154; [picked, setPicked]@155; [cats, setCats]@156 | none | useDesign(s.project)@109; useDesign(s.editingItemId)@110; useDesign(s.selectedItemId)@111; useDesign(s.selectedItemIds)@112; useDesign(s.design)@113; useDesign(s.highlight)@114; useDesign(s.applyMaterial)@115; useDesign(s.clearPartBoard)@116; useCatalogFinder()@153 — stable | none | 10 memoised | @134 deps []; @157 deps [finder] | types.Design, finish.MaterialScope, finish.MaterialRole, finish.RunRole, materials.Decor, types.EdgeBandKind, types.EdgeBand, sellers/index.SellerCatalog, sellers/index.loadSellerCatalogs, project.runOf, finish.materialTargets, finish.runPartsOf, finish.itemR… (29 names) | none direct | 9 store subscription(s); re-renders on every change of s.project, s.design (whole-object selector); 10 useMemo/useCallback; 501-line render function | find-it/audit-boards.test.tsx*, find-it/band-guide.test.tsx*, find-it/band-list-gap-marks.test.tsx*, find-it/board-choices.test.tsx*, find-it/boards-step.test.tsx*, find-it/part-boards.test.tsx* | Medium-low: 501 lines, 12 states in one function. Not read in full; split not designed here. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/MeshEditDialog.tsx

374 lines, 2 component(s); cyclomatic max 15 (`Editor`), cognitive max 14, longest function 263 lines, fan-in 1, fan-out 8 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `MeshEditDialog` (exported) src/ui/MeshEditDialog.tsx:43 (65) | dialog | The mesh editor dialog for an imported 3D model (ADR-309): loads the file, then shows the editor. | inferred | MyModels (src/ui/Models3D.tsx:522): when `editing` [lazy chunk] | `{ model, onClose, }: { model: StoredModel; onClose: () => void; }` | Dialog, ErrorAlert, Editor |
| E | `Editor` src/ui/MeshEditDialog.tsx:112 (263) | form | The mesh editor: node list, hide, delete, recolour, and download of the edited file. | inferred | MeshEditDialog (src/ui/MeshEditDialog.tsx:104): when `load.state === 'ready'` | `{ model, session, scene }: { model: StoredModel; session: Session; scene: Scene }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `MeshEditDialog` | [load, setLoad]@50 | none | none | none | none memoised | @51 deps [model] | model3d.checkGltf | none direct | 0 store subscription(s); re-renders only with its parent | find-it/mesh-edit.test.tsx* | High: 65 lines, 0 store subscription(s), 1 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `Editor` | [picked, setPicked]@115; [text, setText]@116; [rev, setRev]@118; [noGl, setNoGl]@119; [lost, setLost]@120; [note, setNote]@121 | none | none | useRef×2, useId | 1 memoised | @124 deps [scene, session] | meshEdit.parseEdit, meshEdit.EditField, meshEdit.isNeutral, model3d.checkGltf | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | find-it/mesh-edit.test.tsx* | Medium: 263 lines, 0 store subscription(s), 6 local state(s), 1 effect(s); split along its child components or groups before moving. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Models3D.tsx

713 lines, 6 component(s); cyclomatic max 9 (`ModelFields`), cognitive max 8, longest function 167 lines, fan-in 2, fan-out 18 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `ModelFields` (exported) src/ui/Models3D.tsx:70 (155) | form | The selected model's fields in Compose. | doc comment | ProjectPanel (src/ui/Project.tsx:490): when `model3d` | `{ item }: { item: ModelItem }` | InfoTip, MmField, Toggle, Segmented, ModelPlacementFields |
| E | `ModelPlacementFields` src/ui/Models3D.tsx:232 (78) | form | A model's placement (ADR-208), the same control as a piece's (ADR-031): on the floor, on the wall at a height, on a piece (never on another model), or anywhere. | doc comment | ModelFields (src/ui/Models3D.tsx:176): unconditional | `{ item }: { item: ModelItem }` | Segmented, MmField, Select |
| E | `ModelList` (exported) src/ui/Models3D.tsx:312 (30) | selection | The project's 3D models, listed under its pieces. | doc comment | ProjectPanel (src/ui/Project.tsx:493): unconditional ; returns null when `!pm?.models.length` | `{ pm }: { pm: ProjectModel \| null }` | Icon |
| E | `MyModels` (exported) src/ui/Models3D.tsx:361 (167) | panel | Add a piece → My 3D models: import files from the device, add one to the project, delete unused ones. | doc comment | AddPieceList (src/ui/Project.tsx:1512): unconditional | `{ onDone }: { onDone: () => void }` | InfoTip, Icon, MeshEditDialog |
| E | `PlanModels` (exported) src/ui/Models3D.tsx:552 (123) | overlay | The project's models on the plan: labelled dashed boxes; tap to select, drag to move with Snap and Alt as pieces do (ADR-208), arrow keys move by 10 mm (Shift 100). | doc comment | RoomPlan (src/ui/RoomDrawings.tsx:738): unconditional | `{ pm, fs, tapping, }: { pm: ProjectModel; fs: number; tapping: boolean; }` | none |
| E | `FrontModels` (exported) src/ui/Models3D.tsx:677 (37) | overlay | The project's models in the front view: labelled dashed boxes (y up is drawn as −y). | doc comment | RoomFront (src/ui/RoomDrawings.tsx:1417): unconditional | `{ pm, fs }: { pm: ProjectModel; fs: number }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ModelFields` | [missing, setMissing]@74; [natural, setNatural]@76 | none | useDesign(s.updateProject)@72; useDesign(s.selectItem)@73; useKeepProportions(item.id)@77 — stable | usePatchModel | none memoised | @78 deps [item.modelId] | model3d.ModelItem, model3d.modelSideRange, model3d.resizeModel, model3d.ModelTurn, model3d.ModelFront, limits.POSITION_MIN, limits.POSITION_MAX | none direct | 3 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/mesh-edit.test.tsx* | Medium: 155 lines, 3 store subscription(s), 2 local state(s), 1 effect(s); split along its child components or groups before moving. |
| `ModelPlacementFields` | none | none | useDesign(s.project)@233 — stable | usePatchModel | 1 memoised | none | model3d.ModelItem, project.placementBases, model3d.ModelPlacement, design.DEFAULT_MOUNT_HEIGHT | none direct | 1 store subscription(s); re-renders on every change of s.project (whole-object selector); 1 useMemo/useCallback | find-it/mesh-edit.test.tsx* | High, low value: a 78-line private part of Models3D.tsx with 1 store subscription(s); it can move with its parent or alone. |
| `ModelList` | none | none | useDesign(s.selectedItemId)@313; useDesign(s.selectItem)@314 — stable | none | none memoised | none | project.ProjectModel | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/mesh-edit.test.tsx* | High: 30 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `MyModels` | [rows, setRows]@362; [busy, setBusy]@363; [notes, setNotes]@364; [editing, setEditing]@365 | none | useDesign(s.updateProject)@367; useDesign(s.selectItem)@368 — stable | useRef, useThumbs, useDesign.getState×2 | none memoised | @374 deps [] | types.Box, design.newId, model3d.makeModelItem, project.PROJECT_SCHEMA | src/persist/models.importModelFile, src/persist/models.forgetModelScene | 2 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/mesh-edit.test.tsx* | Medium: 167 lines, 2 store subscription(s), 4 local state(s), 1 effect(s); split along its child components or groups before moving. |
| `PlanModels` | [drag, setDragState]@566 | none | useDesign(s.selectedItemId)@561; useDesign(s.selectItem)@562; useDesign(s.dropModel)@563; useDesign(s.project)@564; useSnap()@565 — stable | useRef | none memoised | @573 deps [drag] listens: keydown | project.ProjectModel, modelPlace.modelDrop, geometry.frontEdge, model3d.modelYaw, geometry.boxCentre | none direct | 5 store subscription(s); re-renders on every change of s.project (whole-object selector) | find-it/mesh-edit.test.tsx* | High: 123 lines, 5 store subscription(s), 1 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `FrontModels` | none | none | useDesign(s.selectedItemId)@678; useDesign(s.selectItem)@679 — stable | none | none memoised | none | project.ProjectModel, geometry.boxCentre | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/mesh-edit.test.tsx* | High: 37 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/MoveTo.tsx

93 lines, 1 component(s); cyclomatic max 9 (`MoveToButtons`), cognitive max 7, longest function 81 lines, fan-in 3, fan-out 4 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `MoveToButtons` (exported) src/ui/MoveTo.tsx:13 (81) | control | The one-tap Move to buttons for a project piece (ADR-147), or for several selected pieces moved as one block (ADR-182, `id` a list), in the side panel and over the 3D view in Move mode. | doc comment | ProjectPanel (src/ui/Project.tsx:439): when `item` \| SelectionCard (src/ui/Selection.tsx:207): when `pieceIds.length >= 2` \| ViewerSlot (src/ui/shell/ViewerSlot.tsx:11): when `render prop moveTo, drawn by Viewer3D (src/viewer/Viewer3D.tsx:512) in Move mode` ; returns null when `!options` | `{ id, className = '', onlyWorking = false, }: { id: string \| readonly string[]; className?: string; onlyWorking?: boolean; }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `MoveToButtons` | [msg, setMsg]@29; [tapped, setTapped]@34 | none | useDesign(s.project)@22; useDesign(s.moveItemTo)@27 — stable | useCanvas, useRef | 1 memoised | @35 deps [tapped] | moveTo.moveToOptions, moveTo.MOVE_TO_ACTIONS, moveTo.MoveToAction, moveTo.MOVE_TO_LABELS | none direct | 2 store subscription(s); re-renders on every change of s.project (whole-object selector); 1 useMemo/useCallback | find-it/move-to-block.test.tsx* | High: 81 lines, 2 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 3 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Optimizer.tsx

308 lines, 2 component(s); cyclomatic max 9 (`OptimizerPage`), cognitive max 14, longest function 185 lines, fan-in 1, fan-out 9 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
|  | `Field` src/ui/Optimizer.tsx:87 (32) | control | A labelled number input of the optimizer. | inferred | OptimizerPage (src/ui/Optimizer.tsx:171): when `(inside a callback or list map)` | `{ id, label, value, problem, onChange, }: { id: string; label: string; value: string; problem?: OptimizerProblem; onChange: (v: string) => void; }` | none |
|  | `OptimizerPage` (exported) src/ui/Optimizer.tsx:124 (185) | page | The standalone cut list optimizer, reached from the ⋯ menu: type part sizes and one board, and see how many sheets they fill, with each sheet drawn. | doc comment | App (src/ui/App.tsx:146): when `page === 'optimizer'` [lazy chunk] | `{ onDone, designOpen = true, }: { onDone: () => void; designOpen?: boolean; }` | InfoTip, Icon, Field, MaterialSheets |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `Field` | none | none | none | none | none memoised | none | optimizer.OptimizerProblem | none direct | 0 store subscription(s); re-renders only with its parent | find-it/cut-list-optimizer.test.tsx* | High: presentational, driven by props only (32 lines); it can move to its own file unchanged. |
| `OptimizerPage` | [input, setInput]@131 | none | none | useOptimize | none memoised | @132 deps [input] | optimizer.OptimizerInput, optimizer.optimizerJob, optimizer.OptimizerPart, optimizer.emptyOptimizerPart | src/persist/localPrefs.writeLocal | 0 store subscription(s); re-renders only with its parent | find-it/cut-list-optimizer.test.tsx* | Medium: 185 lines, 0 store subscription(s), 1 local state(s), 1 effect(s); split along its child components or groups before moving. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/OutletDistances.tsx

105 lines, 2 component(s); cyclomatic max 8 (`DistanceField`), cognitive max 7, longest function 53 lines, fan-in 1, fan-out 2 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `DistanceField` src/ui/OutletDistances.tsx:10 (53) | control | One typed distance of an outlet from a wall end or the floor. | inferred | OutletDistanceFields (src/ui/OutletDistances.tsx:88): unconditional | `{ label, value, onChange, }: { label: string; value: number \| undefined; onChange: (v: number \| undefined) => void; }` | none |
| E | `OutletDistanceFields` (exported) src/ui/OutletDistances.tsx:64 (42) | form | The distance fields of a room feature that is an outlet. | inferred | RoomSection (src/ui/Project.tsx:2214): when `room.features.some((f) => f.kind === 'outlet')` | `{ room, onChange, }: { room: Room; onChange: (room: Room) => void; }` | DistanceField |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `DistanceField` | [text, setText]@21; [seen, setSeen]@22 | none | none | useId | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/outlet-distances.test.tsx* | High, low value: a 53-line private part of OutletDistances.tsx with 0 store subscription(s); it can move with its parent or alone. |
| `OutletDistanceFields` | none | none | none | none | none memoised | none | room.Room, room.OutletDistances | none direct | 0 store subscription(s); re-renders only with its parent | find-it/outlet-distances.test.tsx* | High: presentational, driven by props only (42 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Output.tsx

608 lines, 7 component(s); cyclomatic max 16 (`Output`), cognitive max 15, longest function 279 lines, fan-in 1, fan-out 21 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `Output` (exported) src/ui/Output.tsx:30 (73) | panel | The results section: the tab list (Parts, Sheets, Hardware, Assembly, Shopping, Checks) with badges, and the open tab's panel. | verified by reading | EditorWork (src/ui/shell/EditorWork.tsx:593): unconditional | none | Parts, Sheets, Hardware, Assembly, ShoppingList, Checks |
| E | `Parts` src/ui/Output.tsx:104 (279) | panel | The Parts tab: the grouped cut list with edge-band marks, CSV and print actions. | inferred | Output (src/ui/Output.tsx:92): when `tab === 'parts'` | none | Icon, InfoTip, EdgeMark, FixingSketch, Lengths |
| E | `Lengths` src/ui/Output.tsx:385 (68) | panel | Solid timber bought in lengths (ADR-038): first-fit packing per section, a heuristic. | doc comment | Parts (src/ui/Output.tsx:379): unconditional ; returns null when `!groups.length` | none | GuidanceTip |
| E | `FixingSketch` src/ui/Output.tsx:458 (18) | overlay | Drilling positions on a part's outline (ADR-209): dots where the user's fixings go, from their fastener and edge distance, labelled guidance. | doc comment | Parts (src/ui/Output.tsx:302): when `(inside a callback or list map)` ; returns null when `!part \|\| !part.at.length` | `{ part }: { part?: FixingPart }` | none |
| E | `EdgeMark` src/ui/Output.tsx:478 (14) | overlay | Small rectangle with the banded edges drawn heavy: long sides = length edges, short sides = width edges. | doc comment | Parts (src/ui/Output.tsx:293): when `(inside a callback or list map)` | `{ l, w }: { l: number; w: number }` | none |
| E | `Hardware` src/ui/Output.tsx:493 (49) | panel | The Hardware tab: the hardware schedule and fastener counts. | inferred | Output (src/ui/Output.tsx:94): when `tab === 'hardware'` | none | Icon, FastenerCounts, GuidanceTip |
| E | `Checks` src/ui/Output.tsx:543 (66) | feedback | The Checks tab: every diagnostic of the piece or project; a tap focuses it on the plan. | inferred | Output (src/ui/Output.tsx:97): when `tab === 'checks'` | none | Icon |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `Output` | none | none | useDesign(s.tab)@31; useDesign(s.setTab)@32; useDesign(s.toggleTab)@33; useDesign(s.resultsOpen)@34; useMediaQuery(PHONE)@36; useView()@38 — stable | none | none memoised | none | none | none direct | 6 store subscription(s); narrow selectors (fields, actions or primitives); rendered through memo() by EditorWork | tests/app-render-count.test.tsx, find-it/audit-checks-output.test.tsx*, find-it/compat-repairs.test.tsx*, find-it/group-repairs.test.tsx*, find-it/model-diagnostics.test.tsx* | High: 73 lines, 6 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `Parts` | none | reads ViewOverride | useView()@105; useDesign(s.project)@106; useDesign(s.setHighlight)@107; useDesign(s.highlight)@108; useDesign(s.setOwnedParts)@111; useUi(s.setPrinting)@151; useUi(s.printWith)@152; useUi(s.lastRender)@154; useUi(s.lastRenderOf)@155; useDesign((s.project && !s.editingItemId ? s.project.id : s.design.id))@156 — stable | useContext | 4 memoised | none | cutlist.bandMetersFromRows, cutlist.boardBands, ro.cutlistCsvRo, catalog/printName.printPieceNames, cutlist.boardBandText, cutlist.areaM2, owned.ownedSize | none direct | 10 store subscription(s); re-renders on every change of s.project (whole-object selector); 4 useMemo/useCallback | tests/app-render-count.test.tsx, find-it/audit-checks-output.test.tsx*, find-it/compat-repairs.test.tsx*, find-it/group-repairs.test.tsx*, find-it/model-diagnostics.test.tsx* | Medium: 279 lines, 10 store subscription(s), 0 local state(s), 0 effect(s); split along its child components or groups before moving. |
| `Lengths` | none | none | useView()@386 — stable | none | 1 memoised | none | cutlist.lengthsList | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives); 1 useMemo/useCallback | tests/app-render-count.test.tsx, find-it/audit-checks-output.test.tsx*, find-it/compat-repairs.test.tsx*, find-it/group-repairs.test.tsx*, find-it/model-diagnostics.test.tsx* | High, low value: a 68-line private part of Output.tsx with 1 store subscription(s); it can move with its parent or alone. |
| `FixingSketch` | none | none | none | none | none memoised | none | fasteners.FixingPart | none direct | 0 store subscription(s); re-renders only with its parent | tests/app-render-count.test.tsx, find-it/audit-checks-output.test.tsx*, find-it/compat-repairs.test.tsx*, find-it/group-repairs.test.tsx*, find-it/model-diagnostics.test.tsx* | High: presentational, driven by props only (18 lines); it can move to its own file unchanged. |
| `EdgeMark` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/app-render-count.test.tsx, find-it/audit-checks-output.test.tsx*, find-it/compat-repairs.test.tsx*, find-it/group-repairs.test.tsx*, find-it/model-diagnostics.test.tsx* | High: presentational, driven by props only (14 lines); it can move to its own file unchanged. |
| `Hardware` | none | none | useView()@494 — stable | none | none memoised | none | none | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | tests/app-render-count.test.tsx, find-it/audit-checks-output.test.tsx*, find-it/compat-repairs.test.tsx*, find-it/group-repairs.test.tsx*, find-it/model-diagnostics.test.tsx* | High, low value: a 49-line private part of Output.tsx with 1 store subscription(s); it can move with its parent or alone. |
| `Checks` | none | none | useView()@544; useDesign(s.select)@546; useDesign(s.selectItem)@547; useDesign(s.design.product.id)@548; useDesign(s.setHighlight)@549; useDesign(s.projectModel)@550; useDesign(s.project?.id)@551; useProblem(s.show)@552 — stable | none | none memoised | none | repairs.problemPanels, repairs.mayRepair | none direct | 8 store subscription(s); re-renders on every change of s.projectModel (whole-object selector) | tests/app-render-count.test.tsx, find-it/audit-checks-output.test.tsx*, find-it/compat-repairs.test.tsx*, find-it/group-repairs.test.tsx*, find-it/model-diagnostics.test.tsx* | High, low value: a 66-line private part of Output.tsx with 8 store subscription(s); it can move with its parent or alone. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/PieceList.tsx

70 lines, 1 component(s); cyclomatic max 4 (`(onKeyDown handler)`), cognitive max 2, longest function 61 lines, fan-in 1, fan-out 6 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `PieceList` (exported) src/ui/PieceList.tsx:10 (61) | sidebar | The list panel or sheet; rendered only while open. | doc comment | EditorWork (src/ui/shell/EditorWork.tsx:518): when `piecesShown` ; returns null when `!open` | `{ onBrowse, onWizard, }: { onBrowse?: () => void; onWizard?: () => void; }` | InfoTip, Icon, AddPieceList |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `PieceList` | none | none | usePieceList(s.open)@17; usePieceList(!!s.drag)@18; usePieceList(s.setOpen)@19 — stable | useRef | none memoised | @22 deps [open]; @30 deps [] | none | none direct | 3 store subscription(s); narrow selectors (fields, actions or primitives) | none attributed | High: 61 lines, 3 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/PieceSettings.tsx

40 lines, 1 component(s); cyclomatic max 2 (`PieceSettingsDialog`), cognitive max 1, longest function 28 lines, fan-in 1, fan-out 6 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `PieceSettingsDialog` (exported) src/ui/PieceSettings.tsx:13 (28) | dialog | A project piece's own settings (ADR-090): size, construction, boards and drawers, edited from the project editor without opening the piece. | doc comment | ProjectPanel (src/ui/Project.tsx:401): when `drillId === item.id` | `{ open, onClose }: { open: boolean; onClose: () => void }` | Dialog, Inspector, MaterialsPanel, FastenersPanel |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `PieceSettingsDialog` | none | none | useMediaQuery('(max-width: 760px)')@14; useDesign(s.design.name)@15 — stable | none | none memoised | none | none | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | none attributed | High: 28 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/PieceSize.tsx

75 lines, 1 component(s); cyclomatic max 10 (`PieceSize`), cognitive max 11, longest function 64 lines, fan-in 2, fan-out 5 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `PieceSize` (exported) src/ui/PieceSize.tsx:12 (64) | control | Width, height (ADR-148) and depth of the whole piece, shown where the whole piece is selected (ADR-106): the Compose panel, the project's Selected piece card and the quick-count card. | doc comment | ComposeStart (src/ui/Inspector.tsx:315): when `whole` \| ProjectPanel (src/ui/Project.tsx:362): when `!(drillId === item.id && insideSelected)` ; returns null when `!fields.length` | `{ product, onChange, className, locked = false, lockedKeys = [], lockedHint, bind, }: { product: Product; onChange: (key: SizeField['key'], value: number) => void; className?: string; /** The piece's size is locked (ADR…` | MmField |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `PieceSize` | none | none | none | none | 2 memoised | none | types.Product, pieceSize.SizeField, pieceSize.bedSizeFields, pieceSize.sizeFields, sizeLock.SIZE_LOCKED_HINT, sizeLock.axesText | none direct | 0 store subscription(s); re-renders only with its parent; 2 useMemo/useCallback | tests/audit-typed-sizes.test.tsx | High: presentational, driven by props only (64 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/PrintClient.tsx

99 lines, 1 component(s); cyclomatic max 4 (`PrintClient`), cognitive max 3, longest function 82 lines, fan-in 1, fan-out 9 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `PrintClient` (exported) src/ui/PrintClient.tsx:18 (82) | page | Client sheet (ADR-206): one A4 page to sell from, in the print language (ADR-157) — the piece or project name and date, one picture, the piece list (name, W × H × D mm, quantity) and the estimate total (ADR-062; seller prices name the seller and the export dat | doc comment | PrintHost (src/ui/shell/PrintHost.tsx:34): when `printMode === 'client'` | none | PieceElevation |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `PrintClient` | none | none | useView()@19; useDesign(s.project && !s.editingItemId ? s.projectModel?.pieces : undefined)@20; useUi(s.clientPicture)@23 — stable | useEstimate | 1 memoised | none | catalog/printName.printPieceName, prices.formatMoney | none direct | 3 store subscription(s); narrow selectors (fields, actions or primitives); 1 useMemo/useCallback | tests/prints-exports-ui.test.tsx, find-it/cut-sheet-warnings.test.tsx*, find-it/prints-exports.test.tsx* | High: 82 lines, 3 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/PrintSheet.tsx

356 lines, 1 component(s); cyclomatic max 7 (`PrintSheet`), cognitive max 6, longest function 330 lines, fan-in 1, fan-out 12 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `PrintSheet` (exported) src/ui/PrintSheet.tsx:27 (330) | page | Printable cutting sheet for the panel shop, A4 portrait (ADR-020), in the print language (ADR-157). | doc comment | PrintHost (src/ui/shell/PrintHost.tsx:36): when `not: printMode === 'client'` | none | Elevation, SheetSvg |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `PrintSheet` | none | none | useView()@28; useDesign(s.project)@29; useDesign(s.design)@36 — stable | none | 5 memoised | none | catalog/printName.printPieceNames, cutlist.bandMetersFromRows, nesting/index.nest, template.profileTemplates, catalog/printName.printPieceName, cutlist.areaM2, ro.boardBandRo, ro.boardBandGuideRo, ro.printedPartLabel, ro.drillingRo, ro.hardwareRo, ro.warningT… (16 names) | none direct | 3 store subscription(s); re-renders on every change of s.project, s.design (whole-object selector); 5 useMemo/useCallback; 330-line render function | tests/print-board-names.test.tsx, tests/warning-print-names.test.tsx, tests/warning-print.test.tsx, find-it/cut-sheet-warnings.test.tsx*, find-it/prints-exports.test.tsx* | Low without a prior split: 330 lines, 3 store subscription(s), 0 local state(s), 0 effect(s) in one function. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/ProblemBanner.tsx

136 lines, 2 component(s); cyclomatic max 6 (`ProblemBanner`), cognitive max 6, longest function 100 lines, fan-in 2, fan-out 7 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `ProblemBanner` (exported) src/ui/ProblemBanner.tsx:17 (100) | feedback | The focused project check above the plan: its message, its repairs and their preview. | inferred | PlanView (src/ui/Project.tsx:1410): when `problem && !placing && !drawing` | `{ problem }: { problem: FocusedProblem }` | Icon |
| E | `ProblemOutline` (exported) src/ui/ProblemBanner.tsx:119 (18) | overlay | The problem zone and the chosen repair's result, drawn inside the plan's SVG (room x → x, z → y). | doc comment | RoomPlan (src/ui/RoomDrawings.tsx:756): when `problem && !tapping` | `{ problem, fs }: { problem: FocusedProblem; fs: number }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ProblemBanner` | none | none | useProblem(s.choose)@19; useProblem(s.close)@20; useDesign(s.updateProject)@21; useDesign(s.setHighlight)@22; useUi(s.setNotice)@23; useProblem(s.tapped)@42 — stable | useDesign.getState, useRef | none memoised | @43 deps [tapped] | repairs.Repair, repairs.applicable, repairs.mayRepair | none direct | 6 store subscription(s); narrow selectors (fields, actions or primitives) | tests/audit-rest-components.test.tsx, find-it/audit-checks-output.test.tsx*, find-it/compat-repairs.test.tsx*, find-it/group-repairs.test.tsx*, find-it/model-diagnostics.test.tsx* | High: 100 lines, 6 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `ProblemOutline` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/audit-rest-components.test.tsx, find-it/audit-checks-output.test.tsx*, find-it/compat-repairs.test.tsx*, find-it/group-repairs.test.tsx*, find-it/model-diagnostics.test.tsx* | High: presentational, driven by props only (18 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/ProductPicker.tsx

260 lines, 2 component(s); cyclomatic max 25 (`ProductPicker`), cognitive max 16, longest function 153 lines, fan-in 4, fan-out 11 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `AppPicture` src/ui/ProductPicker.tsx:59 (15) | helper-component | A board picture the app ships itself (ADR-162): no seller request; hidden when it cannot be shown (offline). | doc comment | ProductPicker (src/ui/ProductPicker.tsx:204): when `hostedPicture(o)` ; returns null when `failed` | `{ src }: { src: string }` | none |
| E | `ProductPicker` (exported) src/ui/ProductPicker.tsx:108 (153) | dialog | Seller products to pick from (ADR-161): the best matches first, a search over every product, the price as the seller states it with the export date, and a link to the seller's page. | doc comment | MaterialFields (src/ui/MaterialDialog.tsx:525): when `finder && board` \| BoardProduct (src/ui/SellerLinks.tsx:82): unconditional \| BandProduct (src/ui/SellerLinks.tsx:125): unconditional \| ShoppingList (src/ui/Shopping.tsx:290): unconditional \| +1 more | `{ open, title, hint, offers, onPick, onClose, }: { open: boolean; title: string; /** What is shown first and why. */ hint: string; offers: (cats: SellerCatalog[], query: string) => Offer[]; onPick: (o: Offer) => void; o…` | Toggle, Dialog, Icon, AppPicture, SellerPicture |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `AppPicture` | [failed, setFailed]@60 | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/seller-pictures.test.tsx*, find-it/sellers.test.tsx* | High, low value: a 15-line private part of ProductPicker.tsx with 0 store subscription(s); it can move with its parent or alone. |
| `ProductPicker` | [query, setQuery]@125; [pictures, setPictures]@126; [kind, setKind]@128; [limit, setLimit]@129 | none | useCatalogFinder()@127 — stable | useSellerCatalogs | 2 memoised | none | sellers/index.SellerCatalog, sellers/index.Offer, sellers/types.ProductKind, sellers/index.hostedPicture, sellers/index.thumbUrl, prices.formatMoney | src/persist/localPrefs.writeLocal, src/online/SellerPicture.SellerPicture | 1 store subscription(s); narrow selectors (fields, actions or primitives); 2 useMemo/useCallback | find-it/seller-pictures.test.tsx*, find-it/sellers.test.tsx* | Medium: 153 lines, 1 store subscription(s), 4 local state(s), 0 effect(s); split along its child components or groups before moving. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Project.tsx

2247 lines, 16 component(s); cyclomatic max 43 (`RoomSection`), cognitive max 62, longest function 518 lines, fan-in 4, fan-out 59 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `ProjectPanel` (exported) src/ui/Project.tsx:113 (387) | inspector | The project editor for one editor mode (ADR-079). | doc comment | EditorWork (src/ui/shell/EditorWork.tsx:483): when `inProject` \| SettingsDialog (src/ui/Settings.tsx:68): when `inProject` | `{ onAdd, mode, }: { onAdd: () => void; mode: 'compose' \| 'configure'; }` | RunParts, ProjectSettingsPanel, VariablesPanel, DefinitionListsPanel, FastenersPanel, MmField, SaveProjectTemplate, CompatRules, InfoTip, Toggle, SelectTip, Icon, SelectionCard, LockChip, PieceMenu, TemplateNotice, SetNote, LinkedCopies, PieceSize, BindButton, ArrangeFields, SavedToCatalog, InsideEditor, PieceSettingsDialog, Group, GroupErrors, ConnectedTo, AgainstWall, PlacementFields, MoveToButtons, PieceDefinitionList, PieceProjectSettings, ClearanceFields, MergeFields, ModelFields, NewerTemplates, GroupList, ModelList, VariablesStrip, RoomSection, ProjectHistory |
| E | `PeekActions` (exported) src/ui/Project.tsx:520 (63) | toolbar | The phone peek row's project actions: add a piece, and edit, duplicate or delete the selected one. | inferred | EditorWork (src/ui/shell/EditorWork.tsx:477): when `phone && inProject` ; returns null when `!project \|\| count > 1` | `{ onAdd }: { onAdd: () => void }` | Icon |
| E | `LockChip` src/ui/Project.tsx:588 (22) | control | One chip naming what is locked on the piece (ADR-095, ADR-122, ADR-171): "Locked: place, turn, width". | doc comment | ProjectPanel (src/ui/Project.tsx:325): when `item` ; returns null when `!what.length` | `{ item }: { item: ProjectItem }` | Icon |
| E | `ConnectedTo` src/ui/Project.tsx:612 (13) | helper-component | What this piece is connected to (ADR-168), each with its kind (ADR-207), under Position. | doc comment | ProjectPanel (src/ui/Project.tsx:407): when `item` ; returns null when `!names.length` | `{ project, id }: { project: Project; id: string }` | none |
| E | `AgainstWall` src/ui/Project.tsx:630 (33) | form | Against the wall (ADR-207): on when the piece is connected against a wall of the room; it then slides along that wall. | doc comment | ProjectPanel (src/ui/Project.tsx:408): when `item` | `{ project, id }: { project: Project; id: string }` | Toggle, InfoTip |
| E | `PieceMenu` src/ui/Project.tsx:681 (224) | menu | The selected piece's rarely used actions behind ⋯ (ADR-160): Replace…, Save to catalog, Update from saved piece, Lock size, Mirror the run and Remove from project. | doc comment | ProjectPanel (src/ui/Project.tsx:342): when `item` | `{ item, onSaved, onUpdate, }: { item: ProjectItem; onSaved: () => void; onUpdate?: () => void; }` | Icon, ReplaceDialog, SaveToCatalogDialog |
| E | `GroupErrors` src/ui/Project.tsx:939 (7) | feedback | The errors a folded group of the selected piece holds; the group opens itself while there are any. | doc comment | ProjectPanel (src/ui/Project.tsx:406): when `item` | `{ messages }: { messages: string[] }` | none |
| E | `SetNote` src/ui/Project.tsx:948 (25) | feedback | A value set's duplicate (ADR-167): which set, and which set-1 piece it copies. | doc comment | ProjectPanel (src/ui/Project.tsx:359): when `item` ; returns null when `!item.set` | `{ item }: { item: ProjectItem }` | none |
| E | `LinkedCopies` src/ui/Project.tsx:977 (36) | form | Linked copies (ADR-111): how many copies share this piece's design, and whether a change reaches all of them. | doc comment | ProjectPanel (src/ui/Project.tsx:360): when `item` ; returns null when `n < 2 && !same` | `{ item }: { item: ProjectItem }` | Toggle, Icon |
| E | `ArrangeFields` src/ui/Project.tsx:1019 (67) | form | Duplicate, turn about the centre and mirror the selected piece (ADR-069), as one toolbar of icons with short labels (ADR-160); Mirror the run is in More actions. | doc comment | ProjectPanel (src/ui/Project.tsx:384): when `item` | `{ item }: { item: ProjectItem }` | Icon |
| E | `MergeFields` src/ui/Project.tsx:1088 (57) | form | Merge the selected piece with a cabinet touching it on the left or right (ADR-047). | doc comment | ProjectPanel (src/ui/Project.tsx:486): when `item` | `{ item }: { item: ProjectItem }` | none |
| E | `PlacementFields` src/ui/Project.tsx:1149 (163) | form | Where the selected piece sits: on the floor, on the wall, on or above another piece, or anywhere (ADR-031). | doc comment | ProjectPanel (src/ui/Project.tsx:437): when `!blocked` | `{ item }: { item: ProjectItem }` | MmField, BindButton, Segmented, Select, InfoTip |
| E | `PlanView` (exported) src/ui/Project.tsx:1314 (105) | canvas | The project drawing: the plan from above, and the whole room seen from the front below it. | verified by reading | EditorWork (src/ui/shell/EditorWork.tsx:538): when `inProject` | `{ fronts, card }: { fronts?: boolean; card?: boolean }` | ProblemBanner, RoomPlan, RoomFront |
| E | `AddPieceList` (exported) src/ui/Project.tsx:1425 (178) | panel | Choose a starting piece or a saved piece to add to the project. | doc comment | PieceList (src/ui/PieceList.tsx:66): unconditional | `{ onDone, onBrowse, onWizard, drag, }: { onDone: () => void; onBrowse?: () => void; /** "New piece, step by step": the wizard, adding its piece to this project (ADR-107). */ onWizard?: () => void; /** Items can also be …` | Icon, StartFrom, MyModels |
| E | `RunParts` src/ui/Project.tsx:1608 (110) | panel | Worktop, plinth, fillers and cover panels along runs of base units (ADR-036, ADR-054): suggested, listed with a reason, removable; kept up to date when pieces change (ADR-061). | doc comment | ProjectPanel (src/ui/Project.tsx:196): when `if mode === 'configure'` | none | InfoTip, Icon, WorktopOverhang, WorktopEdgeEdit, TrimEdit, WorktopCorners, AskRunParts, RunHandlesAndSinks, MmField, Toggle |
| E | `RoomSection` src/ui/Project.tsx:1726 (518) | panel | The room (ADR-058/0056): shape and walls, height, doors, windows and obstacles, checked against the pieces. | doc comment | ProjectPanel (src/ui/Project.tsx:495): unconditional | none | WalkWalls, Icon, ErrorAlert, Segmented, MmField, WallTools, WallBackground, FloorBackground, RoomFeatures, OutletDistanceFields, PlanPictureSection |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ProjectPanel` | [gapMsg, setGapMsg]@139; [libMsg, setLibMsg]@143; [savedId, setSavedId]@145; [pieceSettings, setPieceSettings]@146; [moveRight, setMoveRight]@147 | none | useDesign(s.project)@120; useDesign(s.projectModel)@121; useDesign(s.selectedItemId)@122; useDesign(s.drillItemId)@123; useDesign(s.selectItem)@124; useDesign(s.toggleItem)@125; useDesign(s.selectedItemIds)@126; useDesign(s.multiSelect)@127; useDesign(s.setMultiSelect)@128; useDesign(s.updateItem)@129; useDesign(s.setRotation)@130; useDesign(s.updateProject)@131; useDesign(s.setGap)@132; useDesign(s.setLocked)@133; useDesign(s.resizeItem)@134; useDesign(s.drillItemId !== null && typeof s.selectedId === 'string')@1… — stable | none | 4 memoised | none | project.leftNeighbour, project.moveBlocked, project.isLocked, sizeLock.isSizeLocked, sizeLock.lockedAxes, project.LOCKED_HINT, project.rotationOf, limits.POSITION_MAX, projectSettings.effectiveSettings | none direct | 16 store subscription(s); re-renders on every change of s.project, s.projectModel (whole-object selector); 4 useMemo/useCallback; rendered through memo() by EditorWork; 387-line render function | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | Medium-low: 387 lines, 16 store subscriptions, two modes (compose/configure) in one function plus the selected-piece editor. Split by mode first (configure branch at Project.tsx:194 is self-contained), then the selected-piece card. |
| `PeekActions` | none | none | useDesign(s.project)@521; useDesign(s.selectedItemId)@522; useDesign(s.selectedItemIds.length)@523; useDesign(s.duplicateItem)@524; useDesign(s.turnItem)@525 — stable | none | none memoised | none | none | none direct | 5 store subscription(s); re-renders on every change of s.project (whole-object selector) | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | High: 63 lines, 5 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `LockChip` | none | none | none | none | none memoised | none | project.ProjectItem, project.isLocked, project.isTurnLocked, sizeLock.isSizeLocked, sizeLock.lockedAxes | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | High: presentational, driven by props only (22 lines); it can move to its own file unchanged. |
| `ConnectedTo` | none | none | none | none | none memoised | none | project.Project, connections.connectionsOf, project.pieceName, connections.kindName | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | High: presentational, driven by props only (13 lines); it can move to its own file unchanged. |
| `AgainstWall` | [msg, setMsg]@638 | none | useDesign(s.setAgainstWall)@631; useDesign(s.projectModel?.pieces)@632 — stable | none | 1 memoised | none | project.Project, connections.wallsOf, connections.wallAgainst | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives); 1 useMemo/useCallback | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | High, low value: a 33-line private part of Project.tsx with 2 store subscription(s); it can move with its parent or alone. |
| `PieceMenu` | [open, setOpen]@701; [dialog, setDialog]@702; [msg, setMsg]@714 | none | useDesign(s.project)@690; useDesign(s.projectModel)@691; useDesign(s.removeItem)@692; useDesign(s.editItem)@693; useDesign(s.setSizeLocked)@694; useDesign(s.setTurnLocked)@695; useDesign(s.setAxisLocked)@696; useDesign(s.setBoardsLocked)@697; useDesign(s.setConstructionLocked)@698; useDesign(s.mirrorRun)@699; useDesign(s.updateProject)@700 — stable | useRef | 2 memoised | @730 deps [open] listens: pointerdown,keydown | project.ProjectItem, pieceSize.bedSizeFields, pieceSize.sizeFields, arrange.touchingRun, sizeLock.isSizeLocked, project.isTurnLocked, pieceLocks.isBoardsLocked, pieceLocks.isConstructionLocked, project.SIZE_AXES | none direct | 11 store subscription(s); re-renders on every change of s.project, s.projectModel (whole-object selector); 2 useMemo/useCallback | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | Medium: 224 lines, 11 store subscription(s), 3 local state(s), 1 effect(s); split along its child components or groups before moving. |
| `GroupErrors` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | High: presentational, driven by props only (7 lines); it can move to its own file unchanged. |
| `SetNote` | none | none | useDesign(s.project)@949; useDesign(s.selectItem)@950 — stable | none | none memoised | none | project.ProjectItem | none direct | 2 store subscription(s); re-renders on every change of s.project (whole-object selector) | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | High, low value: a 25-line private part of Project.tsx with 2 store subscription(s); it can move with its parent or alone. |
| `LinkedCopies` | none | none | useDesign(s.project)@978; useDesign(s.linkAll)@979; useDesign(s.setLinkAll)@980; useDesign(s.linkIdentical)@981 — stable | none | 2 memoised | none | project.ProjectItem, linked.linkCount, linked.identicalPieces | none direct | 4 store subscription(s); re-renders on every change of s.project (whole-object selector); 2 useMemo/useCallback | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | High, low value: a 36-line private part of Project.tsx with 4 store subscription(s); it can move with its parent or alone. |
| `ArrangeFields` | [msg, setMsg]@1024 | none | useDesign(s.duplicateItem)@1020; useDesign(s.addLinkedCopy)@1021; useDesign(s.turnItem)@1022; useDesign(s.mirrorItem)@1023 — stable | none | none memoised | none | project.ProjectItem | none direct | 4 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | High, low value: a 67-line private part of Project.tsx with 4 store subscription(s); it can move with its parent or alone. |
| `MergeFields` | none | none | useDesign(s.project)@1089; useDesign(s.mergeItems)@1090 — stable | none | 1 memoised | none | project.ProjectItem, merge.mergeCandidates | none direct | 2 store subscription(s); re-renders on every change of s.project (whole-object selector); 1 useMemo/useCallback | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | High, low value: a 57-line private part of Project.tsx with 2 store subscription(s); it can move with its parent or alone. |
| `PlacementFields` | [refused, setRefused]@1153 | none | useDesign(s.project)@1150; useDesign(s.updateItem)@1151 — stable | none | 1 memoised | none | project.ProjectItem, project.placementBases, design.DEFAULT_MOUNT_HEIGHT, limits.POSITION_MIN, limits.POSITION_MAX | none direct | 2 store subscription(s); re-renders on every change of s.project (whole-object selector); 1 useMemo/useCallback | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | Medium: 163 lines, 2 store subscription(s), 1 local state(s), 0 effect(s); split along its child components or groups before moving. |
| `PlanView` | none | none | useDesign(s.projectModel)@1315; useDesign(s.placingItemId)@1316; useDesign(s.stopPlacing)@1317; useDesign(s.undoProject)@1319; useDesign(s.placingIds.length)@1323; useDesign(s.drawingRoom)@1324; useDesign(!!s.project?.room)@1325; useDesign(s.finishDrawRoom)@1326; useDesign(s.cancelDrawRoom)@1327; useDesign(s.scalingPlan)@1329; useDesign(s.scaleSamePoint)@1330; useDesign(s.cancelScalePlan)@1331; useDesign(!!s.project?.planPicture)@1332; useFocusedProblem()@1337; useProblem(s.tapped)@1338; usePieceList(s.open)@1346 — stable | useRef×2 | none memoised | @1333 deps [placingId, drawing]; @1340 deps [tapped] | none | none direct | 16 store subscription(s); re-renders on every change of s.projectModel (whole-object selector); rendered through memo() by EditorWork | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | High: 105 lines, 16 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `AddPieceList` | [saved, setSaved]@1445; [readFailed, setReadFailed]@1447; [projectTemplates, setProjectTemplates]@1460 | none | useDesign(s.addPiece)@1438; useDesign(s.insertTemplate)@1458; useDesign(s.project)@1459 — stable | useUi.getState | none memoised | @1448 deps []; @1461 deps [] | types.Design, projectTemplate.ProjectTemplate, insertTemplate.keptVariables, insertTemplate.droppedWallConnections | none direct | 3 store subscription(s); re-renders on every change of s.project (whole-object selector) | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | Medium: 178 lines, 3 store subscription(s), 3 local state(s), 2 effect(s); split along its child components or groups before moving. |
| `RunParts` | none | none | useDesign(s.project)@1609; useDesign(s.suggestRunParts)@1610; useDesign(s.removeRunPart)@1611; useDesign(s.setRunSettings)@1612; useDesign(s.projectModel?.diagnostics)@1616 — stable | none | 1 memoised | none | project.planRuns | none direct | 5 store subscription(s); re-renders on every change of s.project (whole-object selector); 1 useMemo/useCallback | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | High, low value: a 110-line private part of Project.tsx with 5 store subscription(s); it can move with its parent or alone. |
| `RoomSection` | [shapeChoice, setShape]@1732; [sizes, setSizes]@1734; [walking, setWalking]@1735; [scanning, setScanning]@1736; [scan, setScan]@1750; [wallRunState, setWallRun]@1763; [wallProblemState, setWallProblems]@1764 | none | useDesign(s.project)@1727; useDesign(s.projectModel)@1728; useDesign(s.setRoom)@1729; useDesign(s.startDrawRoom)@1730; useDesign(s.roomWall)@1854; useDesign(s.selectRoomWall)@1855 — stable | useRef×4, useDesign.getState×2, useUi.getState×4, useCanvas | none memoised | @1771 deps []; @1818 deps (none) | room.RoomShape, room.ShapeSizes, room.suggestRoomSize, room.Room, room.DEFAULT_ROOM_HEIGHT, room.shapeOutline, room.keepWallFinishes, room.outlineIssues, room.checkRoomSizes, limits.POSITION_MAX, room.wallLength, room.setWallLength | src/persist/gltfRoom.ScanResult | 6 store subscription(s); re-renders on every change of s.project, s.projectModel (whole-object selector); 518-line render function | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | Medium: 518 lines, 7 states, room creation, tape walls, 3D-scan import and wall-picture run in one function; the scan import and wall run (Project.tsx:1748-1870) are a separable async workflow. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/ProjectSettings.tsx

152 lines, 2 component(s); cyclomatic max 5 (`ProjectSettingsPanel`), cognitive max 5, longest function 78 lines, fan-in 1, fan-out 7 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `ProjectSettingsPanel` (exported) src/ui/ProjectSettings.tsx:32 (78) | panel | Project settings in Configure (ADR-124): boards, handle, front overlay and plinth height every piece follows while its own value is the project's. | doc comment | ProjectPanel (src/ui/Project.tsx:197): when `if mode === 'configure'` | none | InfoTip, Select, Toggle, MmField |
| E | `PieceProjectSettings` (exported) src/ui/ProjectSettings.tsx:112 (41) | helper-component | The selected piece's project settings (ADR-124): "Follows project", or its own value with Follow project. | doc comment | ProjectPanel (src/ui/Project.tsx:473): when `effectiveSettings(project, item)` | `{ item }: { item: ProjectItem }` | Icon |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ProjectSettingsPanel` | [msg, setMsg]@35 | none | useDesign(s.project)@33; useDesign(s.setProjectSetting)@34 — stable | useDesign.getState | none memoised | none | projectSettings.SettingKey, projectSettings.SETTING_LABEL, types.FrontStyle | none direct | 2 store subscription(s); re-renders on every change of s.project (whole-object selector) | none attributed | High: 78 lines, 2 store subscription(s), 1 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `PieceProjectSettings` | none | none | useDesign(s.project)@113; useDesign(s.followProject)@114 — stable | none | none memoised | none | project.ProjectItem, projectSettings.SETTING_KEYS, projectSettings.follows, projectSettings.SETTING_LABEL, projectSettings.settingSource, projectSettings.settingText | none direct | 2 store subscription(s); re-renders on every change of s.project (whole-object selector) | none attributed | High: 41 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/ProjectTemplates.tsx

426 lines, 4 component(s); cyclomatic max 17 (`ProjectTemplateList`), cognitive max 12, longest function 248 lines, fan-in 3, fan-out 10 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `TemplateNameDialog` src/ui/ProjectTemplates.tsx:23 (93) | dialog | A failed write keeps the name and room choice available for retry (ADR-200). | doc comment | SaveTemplateForProject (src/ui/ProjectTemplates.tsx:148): when `draft` \| ProjectTemplateList (src/ui/ProjectTemplates.tsx:385): when `action` | `{ title, label, initialName, saveLabel, hasRoom = false, errorText, onSave, onClose, }: { title: string; label: string; initialName: string; saveLabel: string; hasRoom?: boolean; errorText: string; onSave: (name: string…` | Dialog, Toggle |
| E | `SaveProjectTemplate` (exported) src/ui/ProjectTemplates.tsx:118 (4) | helper-component | Project → Save as project template: Cancel/Escape never saves, with or without a room (ADR-200). | doc comment | ProjectPanel (src/ui/Project.tsx:210): when `if mode === 'configure'` | none | SaveTemplateForProject |
| E | `SaveTemplateForProject` src/ui/ProjectTemplates.tsx:122 (53) | helper-component | The Save as project template button and its name dialog, for one project. | inferred | SaveProjectTemplate (src/ui/ProjectTemplates.tsx:120): unconditional | none | Icon, TemplateNameDialog |
|  | `ProjectTemplateList` (exported) src/ui/ProjectTemplates.tsx:179 (248) | panel | Project templates: failures keep the list/input; every operation can be retried (ADR-200). | doc comment | CatalogPage (src/ui/CatalogPage.tsx:465): unconditional \| ProjectsPage (src/ui/shell/ProjectsPage.tsx:413): unconditional ; returns null when `rows?.length === 0 && !manage && !readError && !error` | `{ onOpened, manage = false, }: { onOpened: () => void; manage?: boolean; }` | Icon, TemplateNameDialog |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `TemplateNameDialog` | [name, setName]@43; [includeRoom, setIncludeRoom]@44; [busy, setBusy]@45; [error, setError]@47 | none | none | useId, useRef | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/project-actions.test.tsx, find-it/template-keeps.test.tsx* | High: 93 lines, 0 store subscription(s), 4 local state(s); it reads the store itself, so it carries no prop coupling to its 2 renderer(s). |
| `SaveProjectTemplate` | none | none | useDesign(s.project!.id)@119 — stable | none | none memoised | none | none | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | tests/project-actions.test.tsx, find-it/template-keeps.test.tsx* | High: 4 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `SaveTemplateForProject` | [draft, setDraft]@124; [msg, setMsg]@126 | none | useDesign(s.project)@123 — stable | useRef | none memoised | none | project.Project, projectTemplate.ProjectTemplate, projectTemplate.templateFromProject | none direct | 1 store subscription(s); re-renders on every change of s.project (whole-object selector) | tests/project-actions.test.tsx, find-it/template-keeps.test.tsx* | High, low value: a 53-line private part of ProjectTemplates.tsx with 1 store subscription(s); it can move with its parent or alone. |
| `ProjectTemplateList` | [rows, setRows]@186; [readError, setReadError]@187; [action, setAction]@233; [busy, setBusy]@241; [error, setError]@243 | none | none | useRef×7, useDesign.getState | 1 memoised | @215 deps [] | projectTemplate.ProjectTemplate, project.Project, projectTemplate.projectFromTemplate | src/persist/projectTemplateFile.projectTemplateFile | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | tests/project-actions.test.tsx, find-it/template-keeps.test.tsx* | Medium: 248 lines, 0 store subscription(s), 5 local state(s), 1 effect(s); split along its child components or groups before moving. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/RenderDialog.tsx

198 lines, 1 component(s); cyclomatic max 12 (`RenderDialog`), cognitive max 16, longest function 170 lines, fan-in 1, fan-out 8 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `RenderDialog` (exported) src/ui/RenderDialog.tsx:29 (170) | dialog | Render a picture (ADR-068): path-traces what the 3D view shows and saves it as a PNG on this device. | doc comment | App (src/ui/App.tsx:202): unconditional | `{ open, onClose, name, }: { open: boolean; onClose: () => void; name: string; }` | Icon, Dialog, Segmented |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `RenderDialog` | [size, setSize]@38; [state, setState]@39; [webgl2]@40; [engine, setEngine]@42 | none | useUi(s.setLastRender)@54; useDesign((s.project && !s.editingItemId ? s.project.id : s.design.id))@56 — stable | useRef×3 | none memoised | @43 deps [open, engine]; @71 deps [] | none | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | tests/audit-views.test.tsx | Medium: 170 lines, 2 store subscription(s), 4 local state(s), 2 effect(s); split along its child components or groups before moving. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Replace.tsx

122 lines, 1 component(s); cyclomatic max 8 (`pick`), cognitive max 9, longest function 96 lines, fan-in 1, fan-out 13 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `ReplaceDialog` (exported) src/ui/Replace.tsx:27 (96) | dialog | "Replace…" on the selected piece (ADR-098): the catalog items that stand the same way and have the same width; "Show other widths" adds the rest. | doc comment | PieceMenu (src/ui/Project.tsx:895): when `dialog === 'replace'` | `{ item, onClose }: { item: ProjectItem; onClose: () => void }` | Dialog, InfoTip, Toggle, Icon, ItemPicture |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ReplaceDialog` | [others, setOthers]@32 | none | none | useCatalog, useDesign.getState×3, useUi.getState×2, useProblem.getState | 2 memoised | none | project.ProjectItem, replace.ownWidth, replace.placeKind, replace.replaceOptions, replace.ReplaceOption, catalog/local.ViewFamily, replace.designEdited, catalog/index.insertVariant | none direct | 0 store subscription(s); re-renders only with its parent; 2 useMemo/useCallback | find-it/replace-confirm.test.tsx* | High: 96 lines, 0 store subscription(s), 1 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/ReviewPack.tsx

150 lines, 1 component(s); cyclomatic max 10 (`ReviewPackDialog`), cognitive max 8, longest function 124 lines, fan-in 1, fan-out 11 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `ReviewPackDialog` (exported) src/ui/ReviewPack.tsx:27 (124) | dialog | Hand to a professional (ADR-121): one .zip with the summary to print, the parts CSV, the plan and 3D drawings and the project file, saved on the device or passed to the device's Share sheet where it offers one. | doc comment | MoreMenu (src/ui/shell/MoreMenu.tsx:385): when `pack` ; returns null when `!project` | `{ open, onClose }: { open: boolean; onClose: () => void }` | Dialog, InfoTip, Icon |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ReviewPackDialog` | [pack, setPack]@30; [msg, setMsg]@33 | none | useDesign(s.project)@28; useDesign(s.projectModel)@29 — stable | none | none memoised | @34 deps [open, project, pm] | reviewPack.PackFile, project.pictureHolders, reviewPack.reviewPackFiles, reviewPack.reviewPackZip | src/persist/images.withPictures, src/persist/models.withModels | 2 store subscription(s); re-renders on every change of s.project, s.projectModel (whole-object selector) | none attributed | High: 124 lines, 2 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/RoomDrawingParts.tsx

301 lines, 5 component(s); cyclomatic max 10 (`TurnHandle`), cognitive max 8, longest function 98 lines, fan-in 2, fan-out 10 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `TurnHandle` (exported) src/ui/RoomDrawingParts.tsx:25 (65) | overlay | The round turn handle on a stem from the selected piece's front (ADR-169): dragging it turns the piece about its centre to any whole degree (snapping to quarter turns, Shift steps by 15°), with the turned outline and the angle shown while dragging. | doc comment | RoomPlan (src/ui/RoomDrawings.tsx:825): when `turnPc` | `{ pc, fs, turn, onPress, onMove, onRelease, onCancel, }: { pc: PlacedPiece; fs: number; turn: TurnGesture \| null; onPress: (e: React.PointerEvent<SVGGElement>) => void; onMove: (e: React.PointerEvent<SVGGElement>) => vo…` | none |
| E | `ConnectionTicks` (exported) src/ui/RoomDrawingParts.tsx:95 (32) | overlay | A short tick across the seam of every connection that still holds (ADR-168), on the plan. | doc comment | RoomPlan (src/ui/RoomDrawings.tsx:737): when `project` ; returns null when `!seams.length` | `{ project, pieces, fs, }: { project: Project; pieces: PlacedPiece[]; fs: number; }` | none |
| E | `FrontConnectionTicks` (exported) src/ui/RoomDrawingParts.tsx:132 (29) | overlay | The same tick in the room front view (ADR-179): across every seam seen from the front (pieces side by side along x), at the middle of the height both pieces stand over. | doc comment | RoomFront (src/ui/RoomDrawings.tsx:1415): when `project` ; returns null when `!seams.length` | `{ project, pieces, fs, }: { project: Project; pieces: PlacedPiece[]; fs: number; }` | none |
| E | `SelectTip` (exported) src/ui/RoomDrawingParts.tsx:188 (10) | control | What Select does (ADR-211, G-148), beside each of the three Select toggles; the views add the drag box. | doc comment | ProjectPanel (src/ui/Project.tsx:241): when `project.items.length > 0` \| RoomPlan (src/ui/RoomDrawings.tsx:353): unconditional \| RoomFront (src/ui/RoomDrawings.tsx:1240): unconditional | `{ box = false }: { box?: boolean }` | InfoTip |
| E | `WallHandle` (exported) src/ui/RoomDrawingParts.tsx:204 (98) | overlay | The handle of the selected room wall on the plan (ADR-308): drag it across the room to move the wall, in 10 mm steps, with the wall's new distance shown. | doc comment | RoomPlan (src/ui/RoomDrawings.tsx:821): when `room && wallPick !== null && wallPick < room.outline.length && !tapping` | `{ room, wall, fs, toRoom, }: { room: Room; wall: number; fs: number; toRoom: (e: { clientX: number; clientY: number }) => { x: number; z: number } \| null; }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `TurnHandle` | none | none | none | none | none memoised | none | project.PlacedPiece, geometry.boxCentre, project.rotationOf | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx*, find-it/group-repairs.test.tsx* (+4) | High: presentational, driven by props only (65 lines); it can move to its own file unchanged. |
| `ConnectionTicks` | none | none | none | none | 1 memoised | none | project.Project, project.PlacedPiece, connections.connectionSeams | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx*, find-it/group-repairs.test.tsx* (+4) | High: presentational, driven by props only (32 lines); it can move to its own file unchanged. |
| `FrontConnectionTicks` | none | none | none | none | 1 memoised | none | project.Project, project.PlacedPiece, connections.connectionSeams | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx*, find-it/group-repairs.test.tsx* (+4) | High: presentational, driven by props only (29 lines); it can move to its own file unchanged. |
| `SelectTip` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx*, find-it/group-repairs.test.tsx* (+4) | High: presentational, driven by props only (10 lines); it can move to its own file unchanged. |
| `WallHandle` | [by, setBy]@226; [why, setWhy]@227 | none | useDesign(s.editRoomWall)@215 — stable | useRef | none memoised | none | room.Room, room.wallEnds, room.wallInward, roomEdit.snapStep, room.wallLength | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx*, find-it/group-repairs.test.tsx* (+4) | High: 98 lines, 1 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/RoomDrawings.tsx

1472 lines, 5 component(s); cyclomatic max 63 (`RoomPlan`), cognitive max 58, longest function 757 lines, fan-in 1, fan-out 36 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `RoomPlan` (exported) src/ui/RoomDrawings.tsx:106 (757) | canvas | The project plan from above (SVG): pieces, room, models, zones; tap, box-select, drag, turn, keyboard move, placing, room drawing and plan scaling. | verified by reading | PlanView (src/ui/Project.tsx:1411): unconditional | `{ pm, problem, fronts, }: { pm: ProjectModel; problem?: FocusedProblem \| null; /** "Doors and fronts" sits in this row instead of the stage toolbar (ADR-109). */ fronts?: boolean; }` | Toggle, SelectTip, ViewOptions, ZoneToolbar, InfoTip, PlanPictureLayer, SetTags, RoomOutline, LockBadge, ZoneOverlay, PlanKitchenMarks, ConnectionTicks, PlanModels, ProblemOutline, Dim, DimV, WallHandle, TurnHandle |
| E | `LockBadge` src/ui/RoomDrawings.tsx:865 (13) | overlay | "Locked" in a corner of a piece on the plan or the front view (ADR-095); `x`, `y` is the piece's top-left corner. | doc comment | RoomPlan (src/ui/RoomDrawings.tsx:720): when `(locked \|\| isTurnLocked(pc.item) \|\| lockedAxes(pc.item).length > 0 \|\| pc.item.boardsLocked \|\| pc.item.construc` \| RoomFront (src/ui/RoomDrawings.tsx:1398): when `(inside a callback or list map)` | `{ x, y, size }: { x: number; y: number; size: number }` | none |
| E | `SetTags` src/ui/RoomDrawings.tsx:880 (25) | overlay | A value set's name over its pieces on the plan (ADR-167). | doc comment | RoomPlan (src/ui/RoomDrawings.tsx:470): when `project` ; returns null when `!sets.length` | `{ project, pm, fs }: { project: Project; pm: ProjectModel; fs: number }` | none |
| E | `RoomOutline` src/ui/RoomDrawings.tsx:907 (109) | overlay | The room on the plan (ADR-058/0056): walls with their numbers, door swings, windows and obstacles. | doc comment | RoomPlan (src/ui/RoomDrawings.tsx:473): when `room` | `{ room, fs, traced, pick, }: { room: Room; fs: number; traced?: boolean; /** Tap a wall to choose it for editing (ADR-308); absent while a tap mode is on. */ pick?: (i: number) => void; }` | FloorFill, WallBands |
| E | `RoomFront` (exported) src/ui/RoomDrawings.tsx:1018 (455) | canvas | The whole room seen from the front (SVG): pieces, wall pictures, models, cut-out marks; tap to select, box-select, drag a wall unit up or down. | inferred | PlanView (src/ui/Project.tsx:1414): when `(pm.pieces.length > 0 \|\| pm.models.length > 0) && !(problem && !placing && !drawing)` | `{ pm, card }: { pm: ProjectModel; card?: boolean }` | Toggle, SelectTip, InfoTip, LockBadge, FrontConnectionTicks, FrontCutoutMarks, FrontModels, Dim, DimV, CountStepper |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `RoomPlan` | [box, setBoxState]@129; [hover, setHover]@153; [pressed, setDragState]@175; [alt, setAlt]@183; [turn, setTurnState]@192 | none | useMediaQuery('(max-width: 760px)')@116; useDesign(s.showFronts)@117; useDesign(s.setShowFronts)@118; useDesign(s.selectedItemId)@120; useDesign(s.selectedItemIds)@122; useDesign(s.multiSelect)@123; useDesign(s.setMultiSelect)@124; useDesign(s.toggleItem)@125; useDesign(s.selectItems)@126; useDesign(s.moveSelectionBy)@127; useDesign(s.selectItem)@149; useDesign(s.tapItem)@150; useDesign(s.placingItemId)@151; useDesign(s.placeAt)@152; useDesign(s.project?.room)@156; useDesign(s.drawingRoom)@157; useDesign(s.roomWal… — stable | useSpaceInRoom, useRef×6, usePlanPictureRect, useBoardFills | 3 memoised | @199 deps [dragging, turning] listens: keydown,keydown,keyup; @232 deps [] listens: touchmove; @279 deps [] | project.ProjectModel, wallPicture.pictureRect, project.isLocked, project.LOCKED_HINT, project.moveBlocked, snap.dropTarget, setRoom.setRooms, project.isTurnLocked, snap.SNAP_RANGE, selection.itemsInBox, planPicture.roomToPicture, geometry.frontEdge, project.r… (19 names) | none direct | 31 store subscription(s); re-renders on every change of s.project (whole-object selector); 3 useMemo/useCallback; 757-line render function | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | Low without tests: 757 lines, 34 hook calls, four gestures (tap, box, drag, turn) sharing refs and window listeners. The pure gesture reducers already live in src/shared/planDrag.ts; the next step is a hook per gesture, guarded by tools/*/find-it.mjs browser scripts (jsdom cannot drive SVG pointer geometry). |
| `LockBadge` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | High: presentational, driven by props only (13 lines); it can move to its own file unchanged. |
| `SetTags` | none | none | none | none | none memoised | none | project.Project, project.ProjectModel, setRoom.setRooms | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | High: presentational, driven by props only (25 lines); it can move to its own file unchanged. |
| `RoomOutline` | none | none | none | none | none memoised | none | room.Room, room.wallEnds, room.wallLength, room.featureBox, geometry.boxCentre, room.doorSwing | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | High: presentational, driven by props only (109 lines); it can move to its own file unchanged. |
| `RoomFront` | [box, setBoxState]@1032; [lift, setLift]@1081; [pos, setPos]@1192; [tick, setTick]@1193 | none | useDesign(s.selectedItemId)@1022; useDesign(s.selectItem)@1023; useDesign(s.tapItem)@1024; useDesign(s.selectedItemIds)@1026; useDesign(s.multiSelect)@1027; useDesign(s.setMultiSelect)@1028; useDesign(s.toggleItem)@1029; useDesign(s.selectItems)@1030; useDesign(s.showFronts)@1073; useDesign(s.project)@1074; useDesign(s.setItemHeight)@1079; useSnap()@1080; useWallPictureUrls(room?.walls ?? NO_WALLS)@1140; useDesign(!!card && !s.editingItemId && !!s.drillItemId && s.drillItemId === s.selectedItemId && s.selectedItem… — stable | useSpaceInRoom, useRef×8, useId | 3 memoised | layout @1194 deps []; layout @1207 deps [hasCard]; layout @1214 deps [at?.x, at?.y, at?.w, at?.h, tick, pm] | project.ProjectModel, types.Box, selectPath.inSelection, project.ProjectItem, room.roomFrontView, project.PlacedPiece, height.heightDraggable, height.dragHeight, height.snapWallHeight, room.wallFinish, wallPicture.pictureRect, panelRoles.DRAWER_BOX_ROLES, pan… (18 names) | none direct | 14 store subscription(s); re-renders on every change of s.project (whole-object selector); 3 useMemo/useCallback; 455-line render function | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-room.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx* (+9) | Low-medium: 455 lines; height drag and box-select share state with the SVG. Same approach as RoomPlan. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/RoomFeatures.tsx

201 lines, 1 component(s); cyclomatic max 9 (`newFeature`), cognitive max 11, longest function 119 lines, fan-in 2, fan-out 4 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `RoomFeatures` (exported) src/ui/RoomFeatures.tsx:83 (119) | form | The doors, windows and outlets of a wall as editable rows. | inferred | RoomSection (src/ui/Project.tsx:2212): when `not: !room` \| RoomFill (src/ui/RoomFill.tsx:478): when `step === 'room' && !projectRoom` | `{ room, onChange }: { room: Room; onChange: (room: Room) => void }` | Select, MmField |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `RoomFeatures` | none | none | none | none | none memoised | none | room.Room, room.RoomFeature | none direct | 0 store subscription(s); re-renders only with its parent | tests/audit-room.test.ts, find-it/audit-room.test.tsx*, find-it/room-glb.test.tsx*, find-it/room-presets.test.tsx*, find-it/room-suggested-size.test.tsx*, find-it/room-surfaces.test.tsx* | High: presentational, driven by props only (119 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/RoomFill.tsx

672 lines, 3 component(s); cyclomatic max 28 (`RoomFill`), cognitive max 26, longest function 382 lines, fan-in 2, fan-out 14 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `MixCard` src/ui/RoomFill.tsx:227 (44) | helper-component | One suggested mix of pieces for the room. | inferred | RoomFill (src/ui/RoomFill.tsx:638): when `result.mixes.length > 0` | `{ m, onUse, label, currency, }: { m: RoomMix; onUse: () => void; label: string; currency: string; }` | MixCardFrame |
| E | `RoomFillDialog` (exported) src/ui/RoomFill.tsx:272 (18) | dialog | The Fill the room dialog shell around RoomFill. | verified by reading | App (src/ui/App.tsx:179): unconditional \| MoreMenu (src/ui/shell/MoreMenu.tsx:388): when `roomFill` | `{ open, onClose, onOpened, addTo = false, }: { open: boolean; onClose: () => void; onOpened: () => void; /** Fill the open project's room and add the pieces to it (Project ⋯ → Fill the room…). */ addTo?: boolean; }` | Dialog, RoomFill |
| E | `RoomFill` src/ui/RoomFill.tsx:291 (382) | wizard | The Fill the room wizard: room, needs, refinements, then suggested mixes to add. | inferred | RoomFillDialog (src/ui/RoomFill.tsx:286): when `open` | `{ onClose, onOpened, addTo, }: { onClose: () => void; onOpened: () => void; addTo: boolean; }` | Steps, Segmented, Field, RoomFeatures, Problems, RefineFields, RowAndTallChoices, Icon, ResultProblems, MixCard, ErrorAlert, FillFooter |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `MixCard` | none | none | none | none | 1 memoised | none | roomfill.RoomMix, prices.formatMoney | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | find-it/fill-wizards.test.tsx*, find-it/roomfill.test.tsx* | High: presentational, driven by props only (44 lines); it can move to its own file unchanged. |
| `RoomFillDialog` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/fill-wizards.test.tsx*, find-it/roomfill.test.tsx* | High: presentational, driven by props only (18 lines); it can move to its own file unchanged. |
| `RoomFill` | [form, setForm]@306; [applied, setApplied]@308; [step, setStep]@309; [problems, setProblems]@310; [saveError, setSaveError]@311; [walls, setWalls]@313; [mine, setMine]@317 | none | useDesign(s.openProject)@300; useDesign((addTo ? s.project?.room : undefined))@301; useDesign((addTo ? (s.project ?? undefined) : undefined))@303; useDesign(s.fillRoom)@304; usePrices(s.prices)@331; usePrices(s.load)@332 — stable | useId | 4 memoised | @318 deps []; @333 deps [loadPrices] | roomfill.RoomIssue, styles.Style, styles.yourStyles, styles.builtInStyles, prices.CURRENCY_ID, prices.DEFAULT_CURRENCY, roomfill.suggestRoomMixes, prices.parseMoney, roomfill.isRectangle, room.checkRoomSizes, roomfill.checkRoom, roomfill.RoomMix, room.RoomSha… (16 names) | none direct | 6 store subscription(s); narrow selectors (fields, actions or primitives); 4 useMemo/useCallback; 382-line render function | find-it/fill-wizards.test.tsx*, find-it/roomfill.test.tsx* | Low without a prior split: 382 lines, 6 store subscription(s), 7 local state(s), 2 effect(s) in one function. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/RoomSurfaces.tsx

392 lines, 5 component(s); cyclomatic max 17 (`FloorBackground`), cognitive max 15, longest function 93 lines, fan-in 2, fan-out 15 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `PlanPictureLayer` (exported) src/ui/RoomSurfaces.tsx:50 (42) | overlay | The plan picture, under everything at half opacity (ADR-208); the first scale tap is marked. | doc comment | RoomPlan (src/ui/RoomDrawings.tsx:468): when `planPicture` | `{ pp, rect, taps, fs, }: { pp: PlanPicture; rect: { x: number; z: number; w: number; d: number } \| null; taps: [number, number][] \| null; fs: number; }` | none |
| E | `FloorFill` (exported) src/ui/RoomSurfaces.tsx:94 (31) | overlay | The floor's colour or picture inside the room outline, under the pieces (ADR-208). | doc comment | RoomOutline (src/ui/RoomDrawings.tsx:927): unconditional ; returns null when `!f` | `{ room }: { room: Room }` | none |
| E | `WallBands` (exported) src/ui/RoomSurfaces.tsx:127 (19) | overlay | A 50 mm band inside each wall with a background, in its colour (ADR-208). | doc comment | RoomOutline (src/ui/RoomDrawings.tsx:928): unconditional ; returns null when `!bands.length` | `{ room }: { room: Room }` | none |
| E | `FloorBackground` (exported) src/ui/RoomSurfaces.tsx:202 (93) | form | Room → Floor background (ADR-208): None, Colour or Picture, as a wall's (ADR-145). | doc comment | RoomSection (src/ui/Project.tsx:2203): when `not: !room` | `{ room }: { room: Room }` | Select, Icon, ErrorAlert |
| E | `PlanPictureSection` (exported) src/ui/RoomSurfaces.tsx:300 (93) | panel | Room → Plan picture (ADR-208, G-012): add a picture of the floor plan, set its scale from two taps and a known length, show or hide it, remove it. | doc comment | RoomSection (src/ui/Project.tsx:2240): unconditional | none | Icon, MmField, Toggle, ErrorAlert |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `PlanPictureLayer` | none | none | useImageUrls(pp.id)@61 — stable | none | none memoised | none | planPicture.PlanPicture, planPicture.planScale | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/audit-room.test.tsx*, find-it/room-glb.test.tsx*, find-it/room-presets.test.tsx*, find-it/room-suggested-size.test.tsx*, find-it/room-surfaces.test.tsx* | High: 42 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `FloorFill` | none | none | useWallPictureUrls(finishes)@97 — stable | useId | 1 memoised | none | room.Room, room.WallFinish, room.floorRect | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives); 1 useMemo/useCallback | find-it/audit-room.test.tsx*, find-it/room-glb.test.tsx*, find-it/room-presets.test.tsx*, find-it/room-suggested-size.test.tsx*, find-it/room-surfaces.test.tsx* | High: 31 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `WallBands` | none | none | none | none | 1 memoised | none | room.Room, room.wallBands | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | find-it/audit-room.test.tsx*, find-it/room-glb.test.tsx*, find-it/room-presets.test.tsx*, find-it/room-suggested-size.test.tsx*, find-it/room-surfaces.test.tsx* | High: presentational, driven by props only (19 lines); it can move to its own file unchanged. |
| `FloorBackground` | [wantPicture, setWantPicture]@208; [busy, setBusy]@209; [problem, setProblem]@210 | none | useDesign(s.setRoom)@203; useImageUrls(img?.id ?? '')@206 — stable | useRef, useDesign.getState | none memoised | none | room.Room, room.FloorFinish | src/persist/images.importImage | 2 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/audit-room.test.tsx*, find-it/room-glb.test.tsx*, find-it/room-presets.test.tsx*, find-it/room-suggested-size.test.tsx*, find-it/room-surfaces.test.tsx* | High: 93 lines, 2 store subscription(s), 3 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `PlanPictureSection` | [busy, setBusy]@305; [problem, setProblem]@306 | none | useDesign(s.project?.planPicture)@301; useDesign(s.updateProject)@302; useDesign(s.startScalePlan)@303; useDesign(!!s.scalingPlan)@304 — stable | none | none memoised | none | planPicture.PlanPicture, planPicture.newPlanPicture | src/persist/images.importImage | 4 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/audit-room.test.tsx*, find-it/room-glb.test.tsx*, find-it/room-presets.test.tsx*, find-it/room-suggested-size.test.tsx*, find-it/room-surfaces.test.tsx* | High: 93 lines, 4 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/RoomWalls.tsx

204 lines, 3 component(s); cyclomatic max 3 (`WallTools`), cognitive max 2, longest function 106 lines, fan-in 1, fan-out 6 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `OutlinePreview` src/ui/RoomWalls.tsx:14 (26) | canvas | A small outline of the room being typed, so a wrong turn is seen before the room is made. | doc comment | WalkWalls (src/ui/RoomWalls.tsx:121): unconditional | `{ outline }: { outline: Pt[] }` | none |
| E | `WalkWalls` (exported) src/ui/RoomWalls.tsx:45 (106) | wizard | Type the walls the way they are measured with a tape (ADR-308): the first wall runs along the back, each wall says where it turns, and the last wall closes the room, so its length is shown and not typed. | doc comment | RoomSection (src/ui/Project.tsx:1885): when `walking` | `{ start, onDone, }: { /** The starting width and depth, from the suggested size (ADR-232). */ start: { width: number; depth: number }; onDone: () => void; }` | MmField, Segmented, Icon, OutlinePreview |
| E | `WallTools` (exported) src/ui/RoomWalls.tsx:156 (49) | form | The tools for the selected wall (ADR-308): move it into or out of the room by a typed amount, split it at a distance from its start, join it to the next wall when they line up. | doc comment | RoomSection (src/ui/Project.tsx:2198): when `wallPick === i` | `{ room, wall }: { room: Room; wall: number }` | MmField |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `OutlinePreview` | none | none | none | none | none memoised | none | room.Pt | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-room.test.tsx*, find-it/room-glb.test.tsx*, find-it/room-presets.test.tsx*, find-it/room-suggested-size.test.tsx*, find-it/room-surfaces.test.tsx* | High: presentational, driven by props only (26 lines); it can move to its own file unchanged. |
| `WalkWalls` | [steps, setSteps]@54 | none | useDesign(s.setRoomFromWalls)@53 — stable | none | 2 memoised | none | roomEdit.WalkStep, roomEdit.walkOutline, room.wallLength | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives); 2 useMemo/useCallback | find-it/audit-room.test.tsx*, find-it/room-glb.test.tsx*, find-it/room-presets.test.tsx*, find-it/room-suggested-size.test.tsx*, find-it/room-surfaces.test.tsx* | High: 106 lines, 1 store subscription(s), 1 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `WallTools` | [by, setBy]@159; [at, setAt]@160; [why, setWhy]@161 | none | useDesign(s.editRoomWall)@157 — stable | none | none memoised | none | room.Room, room.wallLength, room.outlineIssues, roomEdit.canMergeWalls | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/audit-room.test.tsx*, find-it/room-glb.test.tsx*, find-it/room-presets.test.tsx*, find-it/room-suggested-size.test.tsx*, find-it/room-surfaces.test.tsx* | High: 49 lines, 1 store subscription(s), 3 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/RunRequests.tsx

1163 lines, 13 component(s); cyclomatic max 29 (`AskRunParts`), cognitive max 25, longest function 314 lines, fan-in 2, fan-out 10 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `WorktopOverhang` (exported) src/ui/RunRequests.tsx:66 (58) | form | Front and side overhang of one worktop; editing them asks for that worktop with these values. | doc comment | RunParts (src/ui/Project.tsx:1670): when `rp.kind === 'worktop'` | `{ part }: { part: RunPart }` | MmField, RequestBindButton |
| E | `WorktopEdgeEdit` (exported) src/ui/RunRequests.tsx:135 (42) | form | A worktop's front edge (ADR-209): Square, Rounded or Bevelled, and its size typed by the user (no default, ADR-010). | doc comment | RunParts (src/ui/Project.tsx:1671): when `rp.kind === 'worktop'` | `{ part }: { part: RunPart }` | Segmented, TypedMm |
| E | `ProfileEditor` src/ui/RunRequests.tsx:183 (117) | form | A moulding's cross-section (ADR-209): typed as points ("0,0; 20,0; 20,45; 0,60") or tapped on a whole-mm grid, with a live drawing. | doc comment | TrimEdit (src/ui/RunRequests.tsx:334): when `open` \| AskRunParts (src/ui/RunRequests.tsx:509): when `needsHeight` | `{ value, onChange, }: { value: [Mm, Mm][] \| undefined; onChange: (p: [Mm, Mm][] \| undefined) => void; }` | none |
| E | `TrimEdit` (exported) src/ui/RunRequests.tsx:302 (45) | form | A crown's or pelmet's height and profile (ADR-209); the height can follow a variable. | doc comment | RunParts (src/ui/Project.tsx:1672): when `(rp.kind === 'crown' \|\| rp.kind === 'pelmet')` ; returns null when `!project \|\| !req \|\| (req.kind !== 'crown' && req.kind !== 'pelmet')` | `{ part }: { part: RunPart }` | MmField, RequestBindButton, ProfileEditor |
| E | `AskRunParts` (exported) src/ui/RunRequests.tsx:349 (186) | form | _Add worktop over…_ and _Add trim…_, plus requests that could not be made (with why and a way out). | doc comment | RunParts (src/ui/Project.tsx:1683): unconditional | none | Toggle, Icon, MmField, Segmented, Select, HeightField, ProfileEditor |
| E | `HeightField` src/ui/RunRequests.tsx:537 (31) | control | The trim height: empty until the user types it (no default, ADR-075). | doc comment | AskRunParts (src/ui/RunRequests.tsx:508): when `!shaped` | `{ value, onChange, valid, }: { value: string; onChange: (v: string) => void; valid: boolean; }` | none |
| E | `TypedMm` src/ui/RunRequests.tsx:570 (34) | control | A whole-mm size the user types, empty until then (no default, ADR-010). | doc comment | WorktopEdgeEdit (src/ui/RunRequests.tsx:160): when `kind !== 'square'` \| RunHandlesAndSinks (src/ui/RunRequests.tsx:910): when `byHeight` | `{ label, value, onChange, hint, }: { label: string; value: string; onChange: (v: string) => void; hint: string; }` | none |
| E | `CutoutPlace` src/ui/RunRequests.tsx:609 (13) | helper-component | Where a sink or hob cut-out is (ADR-209): **From left** (the base's left edge to the cut-out) and **From front** (the worktop's front edge to it), whole mm; empty = centred on that axis. | doc comment | RunHandlesAndSinks (src/ui/RunRequests.tsx:813): when `(handles.length > 0 \|\| sinks.length > 0 \|\| hobs.length > 0)` | `{ cut, onChange }: { cut: RunSink; onChange: (c: RunSink) => void }` | OffsetMm |
| E | `OffsetMm` src/ui/RunRequests.tsx:624 (46) | control | A whole-mm offset from 0 to 3000, empty = centred (ADR-209); typed text that is not one is not saved. | doc comment | CutoutPlace (src/ui/RunRequests.tsx:617): unconditional | `{ label, value, onChange, }: { label: string; value: Mm \| undefined; onChange: (v: Mm \| undefined) => void; }` | none |
| E | `RunHandlesAndSinks` (exported) src/ui/RunRequests.tsx:694 (314) | form | Handles for a run and sinks over base units (ADR-125): one handle on every front of a run, on a line at a height the user enters or at the top of the fronts; a sink's worktop cut-out, sized by the user. | doc comment | RunParts (src/ui/Project.tsx:1684): unconditional | none | Icon, Toggle, CutoutPlace, Select, Segmented, TypedMm |
| E | `WorktopCorners` (exported) src/ui/RunRequests.tsx:1014 (75) | helper-component | Worktop corners (ADR-205): where two worktops meet at right angles the user chooses a mitred or a butt joint, and for a butt joint the worktop that runs through. | doc comment | RunParts (src/ui/Project.tsx:1682): unconditional ; returns null when `!corners.length` | none | none |
| E | `PlanKitchenMarks` (exported) src/ui/RunRequests.tsx:1094 (41) | overlay | On the plan (ADR-205): each sink and hob cut-out dashed on its worktop with its size, and the joint line of each worktop corner. | doc comment | RoomPlan (src/ui/RoomDrawings.tsx:736): when `project` ; returns null when `!cuts.length && !joints.length` | `{ project, pieces, fs, }: { project: Project; pieces: PlacedPiece[]; fs: number; }` | none |
| E | `FrontCutoutMarks` (exported) src/ui/RunRequests.tsx:1140 (24) | overlay | In the room front view (G-438): each sink and hob cut-out's width dashed on its worktop's top edge. | doc comment | RoomFront (src/ui/RoomDrawings.tsx:1416): when `project` ; returns null when `!lines.length` | `{ project, pieces }: { project: Project; pieces: PlacedPiece[] }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `WorktopOverhang` | [open, setOpen]@70 | none | useDesign(s.project)@67; useDesign(s.setRunRequest)@69 — stable | none | none memoised | none | project.RunPart, project.requestKey, project.WORKTOP_OVERHANG, project.RunRequest | none direct | 2 store subscription(s); re-renders on every change of s.project (whole-object selector) | tests/front-cutouts.test.tsx, find-it/kitchen-follow-ups.test.tsx*, find-it/run-handles.test.tsx* | High: 58 lines, 2 store subscription(s), 1 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `WorktopEdgeEdit` | [size, setSize]@141; [seen, setSeen]@142 | none | useDesign(s.project?.worktopEdges)@136; useDesign(s.setWorktopEdge)@137 — stable | none | none memoised | none | project.RunPart, project.runPartKey, project.WorktopEdgeKind | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | tests/front-cutouts.test.tsx, find-it/kitchen-follow-ups.test.tsx*, find-it/run-handles.test.tsx* | High: 42 lines, 2 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `ProfileEditor` | [text, setText]@191; [seen, setSeen]@192 | none | none | useId | none memoised | none | types.Mm, project.profileText, project.parseProfile, project.profileValid, project.profileBounds | none direct | 0 store subscription(s); re-renders only with its parent | tests/front-cutouts.test.tsx, find-it/kitchen-follow-ups.test.tsx*, find-it/run-handles.test.tsx* | High: 117 lines, 0 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 2 renderer(s). |
| `TrimEdit` | [open, setOpen]@305 | none | useDesign(s.project)@303; useDesign(s.setRunRequest)@304 — stable | none | none memoised | none | project.RunPart, project.requestKey, project.profileValid | none direct | 2 store subscription(s); re-renders on every change of s.project (whole-object selector) | tests/front-cutouts.test.tsx, find-it/kitchen-follow-ups.test.tsx*, find-it/run-handles.test.tsx* | High: 45 lines, 2 store subscription(s), 1 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `AskRunParts` | [open, setOpen]@356; [ticked, setTicked]@357; [front, setFront]@358; [side, setSide]@359; [kind, setKind]@360; [height, setHeight]@361; [profile, setProfile]@362; [boardKey, setBoardKey]@363 | none | useDesign(s.project)@350; useDesign(s.projectModel?.diagnostics)@351; useDesign(s.setRunRequest)@352; useDesign(s.removeRunRequest)@353 — stable | none | 2 memoised | none | project.requestCandidates, finish.projectBoards, project.WORKTOP_OVERHANG, project.TrimKind, types.Mm, project.requestKey, finish.roleBoard, project.materialKey, project.profileBounds | none direct | 4 store subscription(s); re-renders on every change of s.project (whole-object selector); 2 useMemo/useCallback | tests/front-cutouts.test.tsx, find-it/kitchen-follow-ups.test.tsx*, find-it/run-handles.test.tsx* | Medium: 186 lines, 4 store subscription(s), 8 local state(s), 0 effect(s); split along its child components or groups before moving. |
| `HeightField` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/front-cutouts.test.tsx, find-it/kitchen-follow-ups.test.tsx*, find-it/run-handles.test.tsx* | High: presentational, driven by props only (31 lines); it can move to its own file unchanged. |
| `TypedMm` | none | none | none | useId | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/front-cutouts.test.tsx, find-it/kitchen-follow-ups.test.tsx*, find-it/run-handles.test.tsx* | High: presentational, driven by props only (34 lines); it can move to its own file unchanged. |
| `CutoutPlace` | none | none | none | none | none memoised | none | project.RunSink, types.Mm | none direct | 0 store subscription(s); re-renders only with its parent | tests/front-cutouts.test.tsx, find-it/kitchen-follow-ups.test.tsx*, find-it/run-handles.test.tsx* | High: presentational, driven by props only (13 lines); it can move to its own file unchanged. |
| `OffsetMm` | [text, setText]@634; [seen, setSeen]@635 | none | none | useId | none memoised | none | types.Mm | none direct | 0 store subscription(s); re-renders only with its parent | tests/front-cutouts.test.tsx, find-it/kitchen-follow-ups.test.tsx*, find-it/run-handles.test.tsx* | High, low value: a 46-line private part of RunRequests.tsx with 0 store subscription(s); it can move with its parent or alone. |
| `RunHandlesAndSinks` | [open, setOpen]@703; [runIdx, setRunIdx]@704; [kind, setKind]@705; [spacing, setSpacing]@706; [line, setLine]@707; [height, setHeight]@708; [baseId, setBaseId]@709; [w, setW]@710; [d, setD]@711 | none | useDesign(s.project)@695; useDesign(s.setRunHandle)@696; useDesign(s.removeRunHandle)@697; useDesign(s.setSink)@698; useDesign(s.removeSink)@699; useDesign(s.setHob)@700; useDesign(s.removeHob)@701 — stable | none | 1 memoised | none | project.requestCandidates, types.Handle, design.newId, project.RunHandle, project.runHandleMembers, project.BAR_SPACINGS | none direct | 7 store subscription(s); re-renders on every change of s.project (whole-object selector); 1 useMemo/useCallback; 314-line render function | tests/front-cutouts.test.tsx, find-it/kitchen-follow-ups.test.tsx*, find-it/run-handles.test.tsx* | Low without a prior split: 314 lines, 7 store subscription(s), 9 local state(s), 0 effect(s) in one function. |
| `WorktopCorners` | none | none | useDesign(s.project)@1015; useDesign(s.setWorktopJoint)@1016 — stable | none | 1 memoised | none | project.worktopCorners, project.runPartKey, project.runPartNames, design.newId | none direct | 2 store subscription(s); re-renders on every change of s.project (whole-object selector); 1 useMemo/useCallback | tests/front-cutouts.test.tsx, find-it/kitchen-follow-ups.test.tsx*, find-it/run-handles.test.tsx* | High: 75 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `PlanKitchenMarks` | none | none | none | none | 2 memoised | none | project.Project, project.PlacedPiece, project.cutoutOutlines, project.worktopJointLines, geometry.boxCentre | none direct | 0 store subscription(s); re-renders only with its parent; 2 useMemo/useCallback | tests/front-cutouts.test.tsx, find-it/kitchen-follow-ups.test.tsx*, find-it/run-handles.test.tsx* | High: presentational, driven by props only (41 lines); it can move to its own file unchanged. |
| `FrontCutoutMarks` | none | none | none | none | 1 memoised | none | project.Project, project.PlacedPiece, project.cutoutFrontLines, project.cutoutOutlines | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | tests/front-cutouts.test.tsx, find-it/kitchen-follow-ups.test.tsx*, find-it/run-handles.test.tsx* | High: presentational, driven by props only (24 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/SaveToCatalog.tsx

138 lines, 3 component(s); cyclomatic max 6 (`CatalogSaveForm`), cognitive max 5, longest function 80 lines, fan-in 2, fan-out 10 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `SaveToCatalogDialog` (exported) src/ui/SaveToCatalog.tsx:17 (28) | dialog | "Save to catalog" on the selected project piece (ADR-107): name, room and type, then a new template on this device that the piece stays linked to. | doc comment | PieceMenu (src/ui/Project.tsx:896): unconditional | `{ item, open, onClose, onSaved, }: { item: ProjectItem; open: boolean; onClose: () => void; onSaved: () => void; }` | Dialog, CatalogSaveForm |
| E | `SavedToCatalog` (exported) src/ui/SaveToCatalog.tsx:47 (7) | feedback | The confirmation under the selected piece's actions. | doc comment | ProjectPanel (src/ui/Project.tsx:390): when `savedId === item.id` | none | none |
| E | `CatalogSaveForm` (exported) src/ui/SaveToCatalog.tsx:59 (80) | form | The Save to catalog form (ADR-107): name, room and type, defaulting to the catalog item the design came from. | doc comment | SaveToCatalogDialog (src/ui/SaveToCatalog.tsx:31): when `open` \| SaveAsTemplate (src/ui/CatalogPage.tsx:1060): when `open` | `{ design, save: store, linked = false, onCancel, onSaved, }: { design: Design; /** The piece stays linked to the new template (a project piece, ADR-107). */ linked?: boolean; save: (meta: CatalogMetaInput) => Promise<Sa…` | Select |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `SaveToCatalogDialog` | none | none | none | none | none memoised | none | project.ProjectItem | none direct | 0 store subscription(s); re-renders only with its parent | find-it/save-to-catalog.test.tsx* | High: presentational, driven by props only (28 lines); it can move to its own file unchanged. |
| `SavedToCatalog` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/save-to-catalog.test.tsx* | High: presentational, driven by props only (7 lines); it can move to its own file unchanged. |
| `CatalogSaveForm` | [name, setName]@75; [room, setRoom]@76; [fn, setFn]@77; [error, setError]@78; [busy, setBusy]@79 | none | none | useCatalog | none memoised | none | types.Design, catalog/local.LocalTemplate, catalog/types.Room, catalog/types.FunctionGroup, catalog/index.ROOMS, catalog/index.ROOM_LABEL, catalog/index.FUNCTIONS, catalog/index.functionLabel | none direct | 0 store subscription(s); re-renders only with its parent | find-it/save-to-catalog.test.tsx* | High: 80 lines, 0 store subscription(s), 5 local state(s); it reads the store itself, so it carries no prop coupling to its 2 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/SavedData.tsx

526 lines, 4 component(s); cyclomatic max 19 (`SavedDataPanel`), cognitive max 19, longest function 265 lines, fan-in 3, fan-out 10 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `SavedDataPanel` (exported) src/ui/SavedData.tsx:83 (265) | panel | Settings › Saved data (ADR-133): whether the browser keeps saved data, the backup folder, Back up now, the last backup and Restore. | doc comment | SavedDataDialog (src/ui/SavedData.tsx:364): when `open` \| SettingsDialog (src/ui/Settings.tsx:80): when `open` | none | Icon |
|  | `SavedDataDialog` (exported) src/ui/SavedData.tsx:350 (18) | dialog | The same panel as a dialog, opened from the ⋯ menu, the device-only notice and the reminder. | doc comment | App (src/ui/App.tsx:196): unconditional | none | Dialog, SavedDataPanel |
|  | `DeviceOnlyNotice` (exported) src/ui/SavedData.tsx:373 (73) | feedback | "Your designs are only on this device" (ADR-140): while something is saved, no backup was ever made and nothing is in an account. | doc comment | ProjectsPage (src/ui/shell/ProjectsPage.tsx:336): unconditional ; returns null when `!shown` | `{ signIn }: { signIn?: () => void }` | Icon |
|  | `BackupReminder` (exported) src/ui/SavedData.tsx:448 (79) | feedback | "Last backup: n days ago." with Back up now and Later (ADR-141), checked at start and after changes. | doc comment | App (src/ui/App.tsx:201): unconditional ; returns null when `!due` | none | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `SavedDataPanel` | [store, setStore]@84; [dir, setDir]@85; [status, setStatus]@86; [busy, setBusy]@87; [message, setMessage]@88; [days, setDays]@89 | none | none | useRef | none memoised | @93 deps [] | backup.BackupStatus, backupReminder.DEFAULT_REMINDER_DAYS, backup.RestorePlan, backupReminder.REMINDER_DAYS | src/persist/backup.StorageState, src/persist/backup.FolderState, src/persist/backup.folderAccess, src/persist/backup.storageState, src/persist/backup.folderState, src/persist/backup.lastBackup, src/persist/backup.onBackupStatus, src/persist/backup.RestoreStopped, src/persist/backup.askPersist, src/persist/backup.chooseFolder, src/persist/backup.backupNow, src/persist/backup.allowFolder, src/persist/backup.backupZip, src/persist/backup.restoreFromFolder, src/persist/backup.restoreFromZip | 0 store subscription(s); re-renders only with its parent | tests/audit-reminder.test.tsx, tests/saved-data.test.tsx, find-it/audit-saving.test.tsx* | Medium: 265 lines, 0 store subscription(s), 6 local state(s), 1 effect(s); split along its child components or groups before moving. |
| `SavedDataDialog` | none | none | useUi(s.savedDataOpen)@351; useUi(s.setSavedDataOpen)@352 — stable | none | none memoised | none | none | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | tests/audit-reminder.test.tsx, tests/saved-data.test.tsx, find-it/audit-saving.test.tsx* | High: 18 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `DeviceOnlyNotice` | [shown, setShown]@374 | none | useUi(s.setSavedDataOpen)@375; useAccount(s.user ? Object.values(s.sync?.items ?? {}).filter((v) => v === 'in-account').length : 0)@377 — stable | useUi.getState | none memoised | @380 deps [accountCopies] | backupReminder.deviceNoticeShown | src/persist/backup.lastBackup, src/persist/backup.onBackupStatus | 2 store subscription(s); narrow selectors (fields, actions or primitives) | tests/audit-reminder.test.tsx, tests/saved-data.test.tsx, find-it/audit-saving.test.tsx* | High: 73 lines, 2 store subscription(s), 1 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `BackupReminder` | [due, setDue]@449 | none | useUi(s.setSavedDataOpen)@450 — stable | useUi.getState | none memoised | @451 deps [] | backupReminder.reminderDue, backupReminder.DEFAULT_REMINDER_DAYS, backupReminder.daysSince | src/persist/backup.lastBackup, src/persist/backup.onBackupStatus, src/persist/backup.folderAccess, src/persist/backup.folderState, src/persist/backup.backupNow | 1 store subscription(s); narrow selectors (fields, actions or primitives) | tests/audit-reminder.test.tsx, tests/saved-data.test.tsx, find-it/audit-saving.test.tsx* | High: 79 lines, 1 store subscription(s), 1 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Selection.tsx

471 lines, 6 component(s); cyclomatic max 19 (`SelectionCard`), cognitive max 18, longest function 209 lines, fan-in 1, fan-out 13 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `SelectionCard` (exported) src/ui/Selection.tsx:20 (209) | selection | Several pieces selected (ADR-097): what acts on the whole selection — Delete, Duplicate, Turn about its centre, Group or Ungroup, Align, and Move to as one block (ADR-182). | doc comment | ProjectPanel (src/ui/Project.tsx:315): unconditional ; returns null when `!project \|\| ids.length < 2` | none | InfoTip, GroupName, MoveToButtons, CommonToggles, ConnectToggle, GroupSize |
| E | `ConnectToggle` src/ui/Selection.tsx:234 (35) | control | The two selected pieces connected (ADR-168): on when a connection between them is stored; disabled with the reason when they cannot be connected. | doc comment | SelectionCard (src/ui/Selection.tsx:218): when `pieceIds.length === 2` | `{ project, ids, setConnected, say, }: { project: Project; ids: string[]; setConnected: (on: boolean) => string; say: (text: string \| null) => void; }` | Toggle, InfoTip |
| E | `CommonToggles` src/ui/Selection.tsx:274 (70) | control | One top or bottom panel across the selected items (ADR-165): on when they are all in the same common panel of that kind; disabled with the reason when they cannot share one. | doc comment | SelectionCard (src/ui/Selection.tsx:210): unconditional | `{ project, ids, setCommon, setShared, say, }: { project: Project; ids: string[]; setCommon: (kind: 'top' \| 'bottom', on: boolean) => string; setShared: (on: boolean) => string; say: (text: string \| null) => void; }` | Toggle, InfoTip |
| E | `GroupSize` src/ui/Selection.tsx:350 (45) | control | The size of a whole group (ADR-148): Width along the wall, shared by the columns Proportionally or Equally; Height and Depth set on every piece. | doc comment | SelectionCard (src/ui/Selection.tsx:220): when `isGroup` | `{ project, group, say, }: { project: Project; group: Group; say: (text: string \| null) => void; }` | MmField, Segmented |
| E | `GroupList` (exported) src/ui/Selection.tsx:397 (43) | selection | The project's groups (ADR-097): select one, or ungroup it. | doc comment | ProjectPanel (src/ui/Project.tsx:492): unconditional ; returns null when `!groups?.length` | none | Icon |
| E | `GroupName` src/ui/Selection.tsx:442 (30) | control | The group's name, kept as typed (ADR-252, user 2026-11-10): one undo step; an empty name is refused at the field. | doc comment | SelectionCard (src/ui/Selection.tsx:73): when `isGroup` | `{ group }: { group: Group }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `SelectionCard` | [msg, setMsg]@35 | none | useDesign(s.selectedItemIds)@21; useDesign(s.project)@22; useDesign(s.deleteSelection)@23; useDesign(s.duplicateSelection)@24; useDesign(s.turnSelectionBy)@25; useDesign(s.mirrorSelection)@26; useDesign(s.groupSelection)@27; useDesign(s.ungroup)@28; useDesign(s.selectItem)@29; useDesign(s.alignSelection)@30; useDesign(s.distributeSelection)@31; useDesign(s.setCommon)@32; useDesign(s.setShared)@33; useDesign(s.setConnected)@34 — stable | none | 1 memoised | none | selection.groupOf, selection.sameIds, project.pieceName | none direct | 14 store subscription(s); re-renders on every change of s.project (whole-object selector); 1 useMemo/useCallback | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx*, find-it/group-repairs.test.tsx* (+4) | Medium: 209 lines, 14 store subscription(s), 1 local state(s), 0 effect(s); split along its child components or groups before moving. |
| `ConnectToggle` | none | none | none | none | 1 memoised | none | project.Project, connections.isConnected, connections.connectionCheck | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx*, find-it/group-repairs.test.tsx* (+4) | High: presentational, driven by props only (35 lines); it can move to its own file unchanged. |
| `CommonToggles` | none | none | none | none | 2 memoised | none | project.Project, shared.sharedSideCheck, common.commonPanelCheck | none direct | 0 store subscription(s); re-renders only with its parent; 2 useMemo/useCallback | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx*, find-it/group-repairs.test.tsx* (+4) | High: presentational, driven by props only (70 lines); it can move to its own file unchanged. |
| `GroupSize` | [split, setSplit]@360 | none | useDesign(s.resizeGroup)@359 — stable | none | 1 memoised | none | project.Project, selection.Group, groupSize.WidthSplit, groupSize.groupSizeFields, limits.POSITION_MAX | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives); 1 useMemo/useCallback | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx*, find-it/group-repairs.test.tsx* (+4) | High, low value: a 45-line private part of Selection.tsx with 1 store subscription(s); it can move with its parent or alone. |
| `GroupList` | none | none | useDesign(s.project?.groups)@398; useDesign(s.selectedItemIds)@399; useDesign(s.selectItems)@400; useDesign(s.ungroup)@401 — stable | none | none memoised | none | selection.sameIds | none direct | 4 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx*, find-it/group-repairs.test.tsx* (+4) | High: 43 lines, 4 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `GroupName` | [text, setText]@445 | none | useDesign(s.renameGroup)@443 — stable | useId | none memoised | none | selection.Group | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/audit-aligning.test.tsx*, find-it/audit-moving.test.tsx*, find-it/audit-selection.test.tsx*, find-it/connections-typed.test.tsx*, find-it/connections.test.tsx*, find-it/group-repairs.test.tsx* (+4) | High, low value: a 30-line private part of Selection.tsx with 1 store subscription(s); it can move with its parent or alone. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/SellerLinks.tsx

143 lines, 3 component(s); cyclomatic max 6 (`takePicture`), cognitive max 5, longest function 63 lines, fan-in 2, fan-out 9 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `Linked` src/ui/SellerLinks.tsx:20 (11) | helper-component | "Seller product: <name>" with a way to drop the link (the board or band keeps its values). | doc comment | BoardProduct (src/ui/SellerLinks.tsx:75): unconditional \| BandProduct (src/ui/SellerLinks.tsx:115): when `band?.product` ; returns null when `!product` | `{ product, onUnlink }: { product?: ProductRef; onUnlink: () => void }` | none |
| E | `BoardProduct` (exported) src/ui/SellerLinks.tsx:37 (63) | helper-component | ADR-161, ADR-162: take a board from a seller. | doc comment | MaterialsPanel (src/ui/Dialogs.tsx:651): when `(inside a callback or list map)` | `{ m }: { m: Material }` | Icon, Linked, ProductPicker |
| E | `BandProduct` (exported) src/ui/SellerLinks.tsx:102 (42) | helper-component | ADR-161: take a board's edge band (or its front band) from a seller; bands at least as wide as the board. | doc comment | BoardBand (src/ui/BoardBand.tsx:52): when `front` | `{ m, front }: { m: Material; front?: boolean }` | Icon, Linked, ErrorAlert, ProductPicker |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `Linked` | none | none | none | none | none memoised | none | types.ProductRef | none direct | 0 store subscription(s); re-renders only with its parent | find-it/seller-pictures.test.tsx*, find-it/sellers.test.tsx* | High: presentational, driven by props only (11 lines); it can move to its own file unchanged. |
| `BoardProduct` | [open, setOpen]@39; [status, setStatus]@40 | none | useDesign(s.updateMaterial)@38 — stable | none | 1 memoised | none | types.Material, sellers/index.SellerCatalog, sellers/index.boardOffers, sellers/index.Offer, sellers/index.hostedPicture, sellers/index.boardPatch | src/persist/images.importImage | 1 store subscription(s); narrow selectors (fields, actions or primitives); 1 useMemo/useCallback | find-it/seller-pictures.test.tsx*, find-it/sellers.test.tsx* | High: 63 lines, 1 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `BandProduct` | [open, setOpen]@104; [msg, setMsg]@105 | none | useDesign(s.updateMaterial)@103 — stable | none | 1 memoised | none | types.Material, sellers/index.SellerCatalog, sellers/index.bandOffers, sellers/index.Offer, sellers/index.bandFromOffer | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives); 1 useMemo/useCallback | find-it/seller-pictures.test.tsx*, find-it/sellers.test.tsx* | High: 42 lines, 1 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Settings.tsx

86 lines, 1 component(s); cyclomatic max 5 (`SettingsDialog`), cognitive max 4, longest function 69 lines, fan-in 1, fan-out 11 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `SettingsDialog` (exported) src/ui/Settings.tsx:18 (69) | dialog | Settings (ADR-080): everything that was the Configure mode (ADR-079), in a dialog. | verified by reading | App (src/ui/App.tsx:194): unconditional | `{ onWizard }: { onWizard: () => void }` | Dialog, InfoTip, Icon, ProjectPanel, Inspector, MaterialsPanel, FastenersPanel, SavedDataPanel |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `SettingsDialog` | none | none | useMediaQuery('(max-width: 760px)')@19; useUi(s.settingsOpen)@20; useUi(s.setSettingsOpen)@21; useDesign(!!s.project && !s.editingItemId)@22; useDesign((s.project && !s.editingItemId ? s.project.name : s.design.name))@23; useDesign((!s.project \|\| !!s.editingItemId) && !s.templateEdit && !!s.design.wizard)@25 — stable | none | none memoised | none | none | none direct | 6 store subscription(s); narrow selectors (fields, actions or primitives) | none attributed | High: 69 lines, 6 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Share.tsx

50 lines, 2 component(s); cyclomatic max 4 (`check`), cognitive max 3, longest function 14 lines, fan-in 1, fan-out 3 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
|  | `ShareLinkDialog` (exported) src/ui/Share.tsx:14 (8) | dialog | Share link for a piece or template in the account (ADR-138): the link, Copy link, its links and Stop sharing. | doc comment | App (src/ui/App.tsx:199): unconditional | none | ShareLinkFor |
|  | `SharedItemDialog` (exported) src/ui/Share.tsx:43 (8) | dialog | The shared item's preview (ADR-143): name, kind, outer size, the front view, the part count and the 3D view; then Open a copy (validated, new ids, ADR-132) or Cancel. | doc comment | App (src/ui/App.tsx:200): unconditional | `{ onOpened }: { onOpened: () => void }` | SharedItemFor |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ShareLinkDialog` | none | none | useAccount(s.shareFor)@15 — stable | none | none memoised | none | none | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | tests/account-ui.test.tsx, find-it/share-retry.test.tsx*, find-it/shared-sides.test.tsx* | High: 8 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `SharedItemDialog` | none | none | useAccount(s.opening)@44 — stable | none | none memoised | none | none | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | tests/account-ui.test.tsx, find-it/share-retry.test.tsx*, find-it/shared-sides.test.tsx* | High: 8 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/ShareCode.tsx

230 lines, 2 component(s); cyclomatic max 7 (`CopyCodeDialog`), cognitive max 7, longest function 83 lines, fan-in 2, fan-out 8 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `CopyCodeDialog` (exported) src/ui/ShareCode.tsx:30 (81) | dialog | Copy code (ADR-124): the open project (or design) as a text code and a link that opens it on another device. | doc comment | MoreMenu (src/ui/shell/MoreMenu.tsx:392): when `codeOpen` | `{ onClose }: { onClose: () => void }` | Dialog, InfoTip, Icon |
|  | `OpenFromCode` (exported) src/ui/ShareCode.tsx:120 (83) | dialog | Open from code on Projects (ADR-124): paste a code or a link; it opens as a new copy on this device. | doc comment | ProjectsPage (src/ui/shell/ProjectsPage.tsx:331): unconditional | `{ onOpened, onMessage, }: { onOpened: () => void; onMessage: (m: { ok: boolean; text: string } \| null) => void; }` | Icon, Dialog, InfoTip, ErrorAlert |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `CopyCodeDialog` | [code, setCode]@35; [copied, setCopied]@36 | none | useDesign(s.project)@31; useDesign(s.design)@32; useDesign(s.editingItemId)@33 — stable | none | none memoised | @37 deps [doc] | shareCode.encodeCode, shareCode.codeLink | none direct | 3 store subscription(s); re-renders on every change of s.project, s.design (whole-object selector) | find-it/share-retry.test.tsx*, find-it/shared-sides.test.tsx* | High: 81 lines, 3 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `OpenFromCode` | [open, setOpen]@127; [text, setText]@128; [error, setError]@129; [busy, setBusy]@130 | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/share-retry.test.tsx*, find-it/shared-sides.test.tsx* | High: 83 lines, 0 store subscription(s), 4 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/ShareDialogs.tsx

316 lines, 2 component(s); cyclomatic max 15 (`SharedItemFor`), cognitive max 17, longest function 163 lines, fan-in 1, fan-out 18 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
|  | `ShareLinkFor` (exported) src/ui/ShareDialogs.tsx:24 (116) | dialog | The share-link dialog body for one account item: create, copy, stop sharing. | inferred | ShareLinkDialog (src/ui/Share.tsx:18): when `item` [lazy chunk] | `{ item }: { item: { table: LocalTable; id: string; name: string } }` | Dialog, Icon, ErrorAlert |
|  | `SharedItemFor` (exported) src/ui/ShareDialogs.tsx:154 (163) | dialog | The shared item preview: facts, a 3D preview through ViewOverride, and Open a copy. | inferred | SharedItemDialog (src/ui/Share.tsx:47): when `opening` [lazy chunk] | `{ opening, onOpened }: { opening: string; onOpened: () => void }` | Dialog, ErrorAlert, Icon, Viewer3D |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ShareLinkFor` | [links, setLinks]@26; [error, setError]@27; [copied, setCopied]@28; [busy, setBusy]@29; [round, setRound]@30 | none | useAccount(s.set)@25 — stable | none | none memoised | @31 deps [item, round] | sync.LocalTable, account.ShareLink, account.shareLink | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/share-retry.test.tsx*, find-it/shared-sides.test.tsx* | High: 116 lines, 1 store subscription(s), 5 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `SharedItemFor` | [state, setState]@157; [show3d, setShow3d]@164; [attempt, setAttempt]@166; [saveError, setSaveError]@207 | provides ViewOverride.Provider | useAccount(s.set)@155 — stable | useRef, useDesign.getState | 2 memoised | @171 deps [opening, offline, attempt] | account.SharedItem, build.buildModel, cutlist.cutlist, owned.applyOwned, cutlist.hardwareSummary, design.kerfOf, types.Design, design.newId, catalog/local.LocalTemplate, snapshot.svgDataUrl, snapshot.frontSvg | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives); 2 useMemo/useCallback | find-it/share-retry.test.tsx*, find-it/shared-sides.test.tsx* | Medium: 163 lines, 1 store subscription(s), 4 local state(s), 1 effect(s); split along its child components or groups before moving. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/SheetHandle.tsx

126 lines, 1 component(s); cyclomatic max 8 (`onKeyDown`), cognitive max 8, longest function 87 lines, fan-in 1, fan-out 1 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `SheetHandle` (exported) src/ui/SheetHandle.tsx:40 (87) | control | The grab handle on the peek row (ADR-211): it follows the finger and snaps to the nearest stop; a move under 8 px is a tap, which toggles peek and half as the peek row does. | doc comment | EditorWork (src/ui/shell/EditorWork.tsx:466): when `phone` | `{ stop, onStop }: { stop: SheetStop; onStop: (s: SheetStop) => void }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `SheetHandle` | none | none | none | useRef | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/catch-up-editor.test.tsx*, find-it/drawer-shell.test.tsx*, find-it/phone-editor.test.tsx*, find-it/sheet-esc-nested.test.tsx* | High: presentational, driven by props only (87 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Sheets.tsx

436 lines, 5 component(s); cyclomatic max 12 (`(callback of map)`), cognitive max 10, longest function 154 lines, fan-in 3, fan-out 9 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `Sheets` (exported) src/ui/Sheets.tsx:18 (54) | panel | The Sheets tab: the nesting result per material, the buy list and leftovers. | inferred | Output (src/ui/Output.tsx:93): when `tab === 'sheets'` | none | Icon, InfoTip, BuyList, MaterialSheets, Leftovers |
| E | `BuyList` src/ui/Sheets.tsx:73 (37) | panel | How many sheets of each board to buy. | inferred | Sheets (src/ui/Sheets.tsx:52): unconditional | `{ results, jobs }: { results: NestResult[]; jobs: NestJob[] }` | none |
| E | `MaterialSheets` (exported) src/ui/Sheets.tsx:111 (80) | panel | The sheets of one material, each drawn by SheetSvg. | inferred | Sheets (src/ui/Sheets.tsx:56): when `(inside a callback or list map)` \| OptimizerPage (src/ui/Optimizer.tsx:295): when `not: run.status !== 'done'` | `{ result, job, color, labelOf, onHover, trim, children, }: { result: NestResult; job: NestJob; color: string; trim: number; /** Shown under the board's heading, e.g. its leftover pieces (ADR-302). */ children?: ReactNod…` | Icon, SheetSvg |
| E | `Leftovers` src/ui/Sheets.tsx:212 (62) | panel | A board's leftover pieces (ADR-302): saved on the board, filled before any full sheet. | doc comment | Sheets (src/ui/Sheets.tsx:65): when `view.mode === 'design' && m` | `{ material: m }: { material: Material }` | MmField, Icon |
| E | `SheetSvg` (exported) src/ui/Sheets.tsx:283 (154) | canvas | One sheet layout as SVG: placed parts with labels, offcuts. | inferred | MaterialSheets (src/ui/Sheets.tsx:186): when `(inside a callback or list map)` \| PrintSheet (src/ui/PrintSheet.tsx:340): when `(inside a callback or list map)` | `{ sheet, color, labelOf, onHover, }: { sheet: SheetLayout; color: string; labelOf: (key: string) => { labels: string[]; panelIds: string[] } \| undefined; onHover: (ids: string[]) => void; }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `Sheets` | none | none | useView()@20; useDesign(s.setHighlight)@21 — stable | useNesting | none memoised | none | design.sheetOf | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | tests/text-on-color.test.ts, find-it/sheets-leftovers.test.tsx* | High: 54 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `BuyList` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/text-on-color.test.ts, find-it/sheets-leftovers.test.tsx* | High: presentational, driven by props only (37 lines); it can move to its own file unchanged. |
| `MaterialSheets` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/text-on-color.test.ts, find-it/sheets-leftovers.test.tsx* | High: presentational, driven by props only (80 lines); it can move to its own file unchanged. |
| `Leftovers` | none | none | useDesign(s.updateMaterial)@213 — stable | none | none memoised | none | types.Material, design.sheetOf, design.MAX_LEFTOVERS | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | tests/text-on-color.test.ts, find-it/sheets-leftovers.test.tsx* | High, low value: a 62-line private part of Sheets.tsx with 1 store subscription(s); it can move with its parent or alone. |
| `SheetSvg` | [picked, setPicked]@312 | none | none | none | 1 memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | tests/text-on-color.test.ts, find-it/sheets-leftovers.test.tsx* | Medium: 154 lines, 0 store subscription(s), 1 local state(s), 0 effect(s); split along its child components or groups before moving. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Shopping.tsx

653 lines, 3 component(s); cyclomatic max 34 (`Line`), cognitive max 41, longest function 290 lines, fan-in 1, fan-out 20 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `ShoppingList` (exported) src/ui/Shopping.tsx:98 (290) | panel | Shopping list (ADR-064) with the cost estimate from the user's own prices (ADR-062): boards in sheets from the layout (or m²), banding, hardware, run parts, and what is still to choose. | doc comment | Output (src/ui/Output.tsx:96): when `tab === 'shopping'` | none | Icon, InfoTip, GuidanceTip, ProductPicker, Line |
| E | `Line` src/ui/Shopping.tsx:389 (117) | helper-component | One shopping line: quantity, unit price typed by the user, and its seller product. | inferred | ShoppingList (src/ui/Shopping.tsx:369): when `(inside a callback or list map)` | `{ l, map, currency, editing, onPrice, seller, projectView, }: { l: ShopLine; map: Map<string, PriceEntry>; currency: string; editing: boolean; onPrice: (e: PriceEntry) => void; seller?: SellerLookup; projectView: boolea…` | LineProduct |
| E | `LineProduct` src/ui/Shopping.tsx:511 (143) | helper-component | ADR-161: the seller product of a hardware line (the line's kind first) with the seller units bought per item, or an added item's quantity. | doc comment | Line (src/ui/Shopping.tsx:499): when `sellerRow` ; returns null when `projectView && (!own \|\| !p \|\| project?.items.some((it) => it.design.sellerItems?.some((x) ` or `!productKey` | `{ l, projectView }: { l: ShopLine; projectView: boolean }` | Icon, ProductPicker |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ShoppingList` | [adding, setAdding]@104; [editing, setEditing]@105; [msg, setMsg]@106 | none | useView()@99; useDesign(s.design)@100; useDesign((s.project && !s.editingItemId ? s.project : undefined))@101; useDesign(s.addSellerItem)@103; usePrices(s.reload)@109; usePrices(s.setPrice)@110 — stable | useEstimate | 2 memoised | none | sellers/index.SellerCatalog, sellers/index.anyOffers, prices.PriceEntry, prices.parsePricesCsv, escapeHtml.escapeHtml, shopping.shopSectionPrint, prices.linePrice, prices.unitPrice, shopping.UNIT_PRINT, prices.formatMoney, shopping.unitPricePrint, catalog/pri… (19 names) | none direct | 6 store subscription(s); re-renders on every change of s.design (whole-object selector); 2 useMemo/useCallback | find-it/shopping-unit-price.test.tsx* | Medium: 290 lines, 6 store subscription(s), 3 local state(s), 0 effect(s); split along its child components or groups before moving. |
| `Line` | [unit, setUnit]@408; [bad, setBad]@409 | none | none | useId | none memoised | none | shopping.ShopLine, prices.PriceEntry, prices.SellerLookup, prices.unitsFor, shopping.ShopUnit, prices.linePrice, prices.unitPrice, prices.priceSource, prices.parseMoney, prices.formatMoney | none direct | 0 store subscription(s); re-renders only with its parent | find-it/shopping-unit-price.test.tsx* | High, low value: a 117-line private part of Shopping.tsx with 0 store subscription(s); it can move with its parent or alone. |
| `LineProduct` | [open, setOpen]@517; [bad, setBad]@518; [badQty, setBadQty]@519 | none | useDesign(s.setHardwareProduct)@512; useDesign(s.setRunProduct)@513; useDesign(s.setSellerItemQuantity)@514; useDesign(s.setProjectSellerItemQuantity)@515; useDesign(s.project)@516 — stable | none | 1 memoised | none | shopping.ShopLine, types.HardwareProduct, sellers/index.SellerCatalog, sellers/index.runPartOffers, sellers/index.hardwareOffers, design.validPer, sellers/index.Offer, sellers/index.refOf | none direct | 5 store subscription(s); re-renders on every change of s.project (whole-object selector); 1 useMemo/useCallback | find-it/shopping-unit-price.test.tsx* | High: 143 lines, 5 store subscription(s), 3 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/SizeShareField.tsx

70 lines, 1 component(s); cyclomatic max 11 (`SizeShareField`), cognitive max 9, longest function 66 lines, fan-in 1, fan-out 1 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `SizeShareField` (exported) src/ui/SizeShareField.tsx:5 (66) | control | A split or drawer size draft stays visible until valid or explicitly cancelled (ADR-199). | doc comment | DrawerHeights (src/ui/Inspector.tsx:984): when `custom` \| SplitEditor (src/ui/Inspector.tsx:1126): when `(inside a callback or list map)` | `{ label, value, mode, onChange, disabled = false, title, }: { label: string; value: number; mode: 'mm' \| 'fr'; onChange: (value: number) => void; disabled?: boolean; title?: string; }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `SizeShareField` | [text, setText]@21; [seen, setSeen]@22 | none | none | useId | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | none attributed | High: 66 lines, 0 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 2 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/StraightenPhoto.tsx

164 lines, 1 component(s); cyclomatic max 6 (`StraightenPhoto`), cognitive max 5, longest function 128 lines, fan-in 1, fan-out 4 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `StraightenPhoto` (exported) src/ui/StraightenPhoto.tsx:37 (128) | canvas | Straighten a wall photo taken at an angle (ADR-146): the whole photo, with four handles to drag onto the wall's corners in it. | doc comment | WallBackground (src/ui/WallBackground.tsx:216): when `straightening && img && url && url !== 'missing'` | `{ wallName, url, corners, onApply, onClose, }: { wallName: string; url: string; corners: [Pt, Pt, Pt, Pt] \| undefined; onApply: (c: [Pt, Pt, Pt, Pt] \| undefined) => void; onClose: () => void; }` | Dialog |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `StraightenPhoto` | [q, setQ]@50; [aspect, setAspect]@52 | none | none | useRef | none memoised | none | room.Pt, wallPicture.DEFAULT_CORNERS, room.isQuad, wallPicture.PHOTO_UNITS | none direct | 0 store subscription(s); re-renders only with its parent | none attributed | High: 128 lines, 0 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/StructureTree.tsx

180 lines, 2 component(s); cyclomatic max 20 (`onKey`), cognitive max 23, longest function 154 lines, fan-in 1, fan-out 7 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `StructureTree` (exported) src/ui/StructureTree.tsx:18 (8) | selection | The structure group of the compose drawer (ADR-268): the piece as a tree of its spaces, following the selection. | doc comment | InsideEditor (src/ui/Inspector.tsx:257): unconditional \| ComposeStart (src/ui/Inspector.tsx:313): unconditional \| SpaceEditor (src/ui/Inspector.tsx:637): unconditional | none | Group, Tree |
| E | `Tree` src/ui/StructureTree.tsx:27 (154) | selection | The tree of spaces: expand, select, hover and keyboard navigation. | inferred | StructureTree (src/ui/StructureTree.tsx:22): unconditional | none | Icon |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `StructureTree` | none | none | useMediaQuery(PHONE)@19 — stable | none | none memoised | none | none | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | tests/structure-tree.test.tsx, find-it/structure-tree.test.tsx* | High: 8 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 3 renderer(s). |
| `Tree` | [focusKey, setFocusKey]@47 | none | useDesign(s.design.product)@28; useDesign(s.selectedId)@29; useDesign(s.select)@30; useDesign(s.model)@31; useUi(s.treeOpen)@32; useUi(s.setTreeOpen)@33; useUi(s.openTree)@34; useUi(s.setHover)@35; useUi(s.exitEntered)@36; useMediaQuery('(hover: hover) and (pointer: fine)')@38 — stable | useRef×2 | 2 memoised | @52 deps [selectedId, prod, openTree]; @55 deps [selKey, rows] | spaceTree.structureRows, spaceTree.ancestorIds | none direct | 10 store subscription(s); re-renders on every change of s.model (whole-object selector); 2 useMemo/useCallback | tests/structure-tree.test.tsx, find-it/structure-tree.test.tsx* | Medium: 154 lines, 10 store subscription(s), 1 local state(s), 2 effect(s); split along its child components or groups before moving. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/TemplateRevision.tsx

154 lines, 2 component(s); cyclomatic max 8 (`TemplateNotice`), cognitive max 8, longest function 87 lines, fan-in 2, fan-out 13 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `TemplateNotice` (exported) src/ui/TemplateRevision.tsx:52 (87) | feedback | The selected piece's template line (ADR-096): "From <template>, revision N", "Your own design", or the newer-revision notice with Keep mine and Replace with the new revision (the replace of ADR-098). | doc comment | ProjectPanel (src/ui/Project.tsx:358): when `item` ; returns null when `!status` | `{ item }: { item: ProjectItem }` | Icon |
| E | `NewerTemplates` (exported) src/ui/TemplateRevision.tsx:141 (14) | feedback | "2 pieces have a newer template" in the project panel (ADR-096); nothing when none has. | doc comment | ProjectPanel (src/ui/Project.tsx:491): unconditional ; returns null when `!n` | `{ items }: { items: ProjectItem[] }` | Icon |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `TemplateNotice` | none | none | useDesign(s.keepTemplate)@55 — stable | useTemplateStatus, useCatalog, useDesign.getState×3, useUi.getState×2 | none memoised | none | project.ProjectItem, replace.designEdited, catalog/index.insertVariant | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/template-keeps.test.tsx* | High: 87 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `NewerTemplates` | none | none | none | useLocalTemplates | 1 memoised | none | project.ProjectItem, templateRevision.newerCount, catalog/index.catalogFamilies, templateRevision.newerText | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | find-it/template-keeps.test.tsx* | High: 14 lines, 0 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Variables.tsx

791 lines, 12 component(s); cyclomatic max 16 (`BindControl`), cognitive max 15, longest function 146 lines, fan-in 4, fan-out 12 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `BindButton` (exported) src/ui/Variables.tsx:45 (18) | control | The ƒ button beside a bindable size (ADR-166): a sheet to pick a variable or type a formula, or to unbind. | doc comment | SplitEditor (src/ui/Inspector.tsx:1144): when `drilled` \| ProjectPanel (src/ui/Project.tsx:373): when `!(drillId === item.id && insideSelected)` \| PlacementFields (src/ui/Project.tsx:1187): when `kind === 'wall' && pl?.kind === 'wall'` ; returns null when `!project \|\| !item` | `{ itemId, target }: { itemId: string; target: string }` | BindControl |
| E | `DesignBindButton` (exported) src/ui/Variables.tsx:75 (14) | control | The ƒ button beside a size of the open piece: binds it to the piece's own variables (ADR-210). | doc comment | DimensionField (src/ui/DimensionField.tsx:33): unconditional \| CabinetEditor (src/ui/Inspector.tsx:1336): when `p.mount === 'wall'` | `{ target }: { target: string }` | BindControl |
| E | `RequestBindButton` (exported) src/ui/Variables.tsx:105 (21) | control | The ƒ button beside a run request's overhang or height (ADR-209): the same sheet pieces have. | doc comment | WorktopOverhang (src/ui/RunRequests.tsx:106): when `open` \| TrimEdit (src/ui/RunRequests.tsx:332): when `open` ; returns null when `!project` | `{ request, target, }: { request: RunRequest; target: RequestTarget; }` | BindControl |
| E | `BindControl` src/ui/Variables.tsx:128 (130) | dialog | The ƒ button and its sheet: pick a variable or type a formula, or unbind (ADR-166, ADR-210). | doc comment | BindButton (src/ui/Variables.tsx:51): unconditional \| DesignBindButton (src/ui/Variables.tsx:79): unconditional \| RequestBindButton (src/ui/Variables.tsx:116): unconditional | `{ label, current, vars, scope, disabled = false, emptyHint, onBind, }: { label: string; current: { expr: string } \| undefined; vars: readonly { id: string; name: string }[]; scope: ReadonlyMap<string, number>; disabled?…` | Dialog, InfoTip |
| E | `VariablesPanel` (exported) src/ui/Variables.tsx:263 (3) | panel | Variables and value sets in Configure (ADR-166, ADR-167); with `scope="design"` the open piece's own variables in the Inspector (ADR-210). | doc comment | Inspector (src/ui/Inspector.tsx:193): unconditional \| ProjectPanel (src/ui/Project.tsx:198): when `if mode === 'configure'` | `{ scope = 'project' }: { scope?: 'project' \| 'design' }` | DesignVariables, ProjectVariables |
| E | `VariableSection` src/ui/Variables.tsx:272 (138) | panel | The variables of a piece or of the project (ADR-166, ADR-210): one list, one form, the same checks. | doc comment | DesignVariables (src/ui/Variables.tsx:418): unconditional \| ProjectVariables (src/ui/Variables.tsx:450): unconditional | `{ headId, intro, vars, add, update, remove, usersOf, usedLabel, children, }: { headId: string; intro: string; vars: DesignVariable[]; add: (name: string, expr: string) => void; update: (id: string, patch: { name?: strin…` | InfoTip, Icon |
| E | `DesignVariables` src/ui/Variables.tsx:412 (29) | helper-component | The open piece's own variables (ADR-210). | doc comment | VariablesPanel (src/ui/Variables.tsx:264): when `scope === 'design'` | none | VariableSection |
| E | `ProjectVariables` src/ui/Variables.tsx:443 (33) | helper-component | Project variables and value sets (ADR-166, ADR-167). | doc comment | VariablesPanel (src/ui/Variables.tsx:264): when `not: scope === 'design'` | none | VariableSection, ValueSets |
| E | `ValueSets` src/ui/Variables.tsx:478 (77) | helper-component | Value sets (ADR-167): set 1 is the variables above; each other set has its values, origin and duplicates. | doc comment | ProjectVariables (src/ui/Variables.tsx:472): when `vars.length > 0` | `{ project }: { project: Project }` | SetCard, SavedNote |
| E | `SetCard` src/ui/Variables.tsx:556 (146) | form | One value set of the project variables. | inferred | ValueSets (src/ui/Variables.tsx:530): when `(inside a callback or list map)` | `{ project, set, vars, onChange, onRemove, onSave, busy = false, saveError = null, }: { project: Project; set: VariableSet; vars: Project['variables'] & object; onChange: (patch: Partial<Pick<VariableSet, 'name' \| 'value…` | MmField |
| E | `SavedNote` src/ui/Variables.tsx:704 (35) | feedback | "Saved as …" with Open (ADR-167): the user stays in the current project. | doc comment | ValueSets (src/ui/Variables.tsx:550): when `saved` | `{ name, project, onClose, }: { name: string; project: Project; onClose: () => void; }` | Icon |
| E | `VariablesStrip` (exported) src/ui/Variables.tsx:744 (48) | panel | The variables on the Compose side panel: name = value, editable in place, so the pieces move as you type. | doc comment | ProjectPanel (src/ui/Project.tsx:494): unconditional ; returns null when `!vars.length` | none | Group |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `BindButton` | none | none | useDesign(s.project)@46; useDesign(s.bindTarget)@47 — stable | none | none memoised | none | variables.targetLabel, variables.bindingOf, variables.scopeFor | none direct | 2 store subscription(s); re-renders on every change of s.project (whole-object selector) | find-it/piece-variables.test.tsx*, find-it/variables.test.tsx* | High: 18 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 3 renderer(s). |
| `DesignBindButton` | none | none | useDesign(s.design)@76; useDesign(s.bindDesignTarget)@77 — stable | none | none memoised | none | variables.targetLabel, variables.designScope | none direct | 2 store subscription(s); re-renders on every change of s.design (whole-object selector) | find-it/piece-variables.test.tsx*, find-it/variables.test.tsx* | High: 14 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 2 renderer(s). |
| `RequestBindButton` | none | none | useDesign(s.project)@112; useDesign(s.bindRequest)@113 — stable | none | none memoised | none | project.RunRequest, project.RequestTarget, variables.REQUEST_TARGET_LABEL, variables.variableScope | none direct | 2 store subscription(s); re-renders on every change of s.project (whole-object selector) | find-it/piece-variables.test.tsx*, find-it/variables.test.tsx* | High: 21 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 2 renderer(s). |
| `BindControl` | [open, setOpen]@145; [expr, setExpr]@146 | none | none | none | none memoised | none | variables.evaluateBinding, variables.evaluatedText | none direct | 0 store subscription(s); re-renders only with its parent | find-it/piece-variables.test.tsx*, find-it/variables.test.tsx* | High: 130 lines, 0 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 3 renderer(s). |
| `VariablesPanel` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/piece-variables.test.tsx*, find-it/variables.test.tsx* | High: presentational, driven by props only (3 lines); it can move to its own file unchanged. |
| `VariableSection` | [name, setName]@294; [expr, setExpr]@295; [msg, setMsg]@296 | none | none | none | none memoised | none | types.DesignVariable, variables.evaluateVariables, variables.nameProblem, variables.evaluatedText | none direct | 0 store subscription(s); re-renders only with its parent | find-it/piece-variables.test.tsx*, find-it/variables.test.tsx* | High: 138 lines, 0 store subscription(s), 3 local state(s); it reads the store itself, so it carries no prop coupling to its 2 renderer(s). |
| `DesignVariables` | none | none | useDesign(s.design)@413; useDesign(s.addDesignVariable)@414; useDesign(s.updateDesignVariable)@415; useDesign(s.deleteDesignVariable)@416 — stable | none | none memoised | none | variables.designVariableUsers | none direct | 4 store subscription(s); re-renders on every change of s.design (whole-object selector) | find-it/piece-variables.test.tsx*, find-it/variables.test.tsx* | High, low value: a 29-line private part of Variables.tsx with 4 store subscription(s); it can move with its parent or alone. |
| `ProjectVariables` | none | none | useDesign(s.project)@444; useDesign(s.addVariable)@445; useDesign(s.updateVariable)@446; useDesign(s.deleteVariable)@447 — stable | none | none memoised | none | variables.variableUsers | none direct | 4 store subscription(s); re-renders on every change of s.project (whole-object selector) | find-it/piece-variables.test.tsx*, find-it/variables.test.tsx* | High, low value: a 33-line private part of Variables.tsx with 4 store subscription(s); it can move with its parent or alone. |
| `ValueSets` | [saved, setSaved]@482; [busy, setBusy]@487; [failed, setFailed]@489 | none | useDesign(s.addVariableSet)@479; useDesign(s.updateVariableSet)@480; useDesign(s.removeVariableSet)@481 — stable | useRef×2 | none memoised | none | project.Project, sets.VariableSet, sets.projectFromSet | none direct | 3 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/piece-variables.test.tsx*, find-it/variables.test.tsx* | High, low value: a 77-line private part of Variables.tsx with 3 store subscription(s); it can move with its parent or alone. |
| `SetCard` | none | none | useDesign(s.selectItems)@582 — stable | none | none memoised | none | project.Project, sets.VariableSet, sets.setProgress, sets.setComplete, variables.evaluateVariables, variables.evaluatedText | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/piece-variables.test.tsx*, find-it/variables.test.tsx* | High: 146 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `SavedNote` | none | none | useDesign(s.openProject)@713; useUi(s.setSettingsOpen)@714 — stable | none | none memoised | none | project.Project | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/piece-variables.test.tsx*, find-it/variables.test.tsx* | High, low value: a 35-line private part of Variables.tsx with 2 store subscription(s); it can move with its parent or alone. |
| `VariablesStrip` | none | none | useDesign(s.project)@745; useDesign(s.updateVariable)@746; useUi(s.setSettingsOpen)@747 — stable | none | none memoised | none | variables.evaluateVariables, variables.evaluatedText | none direct | 3 store subscription(s); re-renders on every change of s.project (whole-object selector) | find-it/piece-variables.test.tsx*, find-it/variables.test.tsx* | High: 48 lines, 3 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/ViewOptions.tsx

48 lines, 1 component(s); cyclomatic max 3 (`ViewOptions`), cognitive max 2, longest function 39 lines, fan-in 2, fan-out 2 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `ViewOptions` (exported) src/ui/ViewOptions.tsx:10 (39) | menu | The view tools behind one "Options" button on a phone, in Compose and Build & Preview alike (ADR-144), so the drawing and the 3D view keep their height; Escape and a tap outside close it. | doc comment | StageTools (src/ui/shell/EditorWork.tsx:131): unconditional \| RoomPlan (src/ui/RoomDrawings.tsx:356): unconditional ; returns null when `Children.toArray(children).length === 0` | `{ menu, children }: { menu: boolean; children: ReactNode }` | Icon |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ViewOptions` | none | none | none | useRef | none memoised | @12 deps [menu] listens: keydown,pointerdown | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-views.test.tsx*, find-it/view-options-empty.test.tsx* | High: 39 lines, 0 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 2 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/WallBackground.tsx

231 lines, 1 component(s); cyclomatic max 28 (`WallBackground`), cognitive max 23, longest function 208 lines, fan-in 1, fan-out 13 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `WallBackground` (exported) src/ui/WallBackground.tsx:24 (208) | form | A wall's background (ADR-145): none, a colour, or a picture from this device, kept like board pictures (ADR-048). | doc comment | RoomSection (src/ui/Project.tsx:2199): when `not: !room` | `{ room, wall, projectId, }: { room: Room; wall: number; projectId: string; }` | Select, Icon, ErrorAlert, StraightenPhoto |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `WallBackground` | [busy, setBusy]@37; [problem, setProblem]@38; [wantPicture, setWantPicture]@40; [straightening, setStraightening]@41; [drawing, setDrawing]@42 | none | useImageUrls(img?.id ?? '')@35 — stable | useRef, useUi.getState, useDesign.getState | none memoised | @44 deps [] | room.Room, room.wallFinish, room.WallFinish, wallPicture.rectLabel, wallPicture.pictureRect | src/persist/images.importImage | 1 store subscription(s); narrow selectors (fields, actions or primitives) | tests/project-actions.test.tsx | Medium: 208 lines, 1 store subscription(s), 5 local state(s), 1 effect(s); split along its child components or groups before moving. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/WallBehind.tsx

69 lines, 1 component(s); cyclomatic max 9 (`WallBehind`), cognitive max 6, longest function 51 lines, fan-in 1, fan-out 9 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `WallBehind` (exported) src/ui/WallBehind.tsx:19 (51) | overlay | The wall behind a single piece opened from a project with a room (ADR-208, G-275): in the piece's own front view, the background of the wall its back stands against (ADR-145 item 5's rule), floor to room height, the picture placed by the piece's position along | doc comment | Elevation (src/ui/Elevation.tsx:422): unconditional ; returns null when `!room \|\| !wb` | `{ b }: { b: Box }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `WallBehind` | none | none | useDesign(s.project)@20; useDesign(s.editingItemId)@21; useDesign(s.design)@22; useWallPictureUrls(room?.walls ?? NONE)@24 — stable | useId | 1 memoised | none | types.Box, roomSurfaces.wallBehind, project.placeItem, wallPicture.pictureRect | none direct | 4 store subscription(s); re-renders on every change of s.project, s.design (whole-object selector); 1 useMemo/useCallback | none attributed | High: 51 lines, 4 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/WallFill.tsx

330 lines, 3 component(s); cyclomatic max 9 (`WallFill`), cognitive max 7, longest function 173 lines, fan-in 1, fan-out 7 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `MixCard` src/ui/WallFill.tsx:117 (24) | helper-component | One suggested mix of pieces for the wall. | inferred | WallFill (src/ui/WallFill.tsx:306): when `result.mixes.length > 0` | `{ m, onUse }: { m: Mix; onUse: () => void }` | MixCardFrame |
| E | `WallFillDialog` (exported) src/ui/WallFill.tsx:142 (15) | dialog | The Fill a wall dialog shell around WallFill. | verified by reading | App (src/ui/App.tsx:174): unconditional | `{ open, onClose, onOpened, }: { open: boolean; onClose: () => void; onOpened: () => void; }` | Dialog, WallFill |
| E | `WallFill` src/ui/WallFill.tsx:158 (173) | wizard | The Fill a wall wizard: wall size, needs, refinements, then suggested mixes to open. | inferred | WallFillDialog (src/ui/WallFill.tsx:153): when `open` | `{ onClose, onOpened }: { onClose: () => void; onOpened: () => void }` | Steps, Field, Problems, RefineFields, RowAndTallChoices, ResultProblems, MixCard, ErrorAlert, FillFooter |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `MixCard` | none | none | none | none | 1 memoised | none | wallfill.Mix | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | find-it/fill-wizards.test.tsx*, find-it/roomfill.test.tsx* | High: presentational, driven by props only (24 lines); it can move to its own file unchanged. |
| `WallFillDialog` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/fill-wizards.test.tsx*, find-it/roomfill.test.tsx* | High: presentational, driven by props only (15 lines); it can move to its own file unchanged. |
| `WallFill` | [form, setForm]@161; [applied, setApplied]@163; [step, setStep]@164; [problems, setProblems]@165; [saveError, setSaveError]@166 | none | useDesign(s.openProject)@159 — stable | useId | 1 memoised | none | wallfill.WallIssue, wallfill.suggestMixes, wallfill.checkWall, wallfill.Mix, wallfill.MIXES_FIRST | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives); 1 useMemo/useCallback | find-it/fill-wizards.test.tsx*, find-it/roomfill.test.tsx* | Medium: 173 lines, 1 store subscription(s), 5 local state(s), 0 effect(s); split along its child components or groups before moving. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/Wizard.tsx

389 lines, 2 component(s); cyclomatic max 35 (`Wizard`), cognitive max 27, longest function 276 lines, fan-in 1, fan-out 13 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `WizardDialog` (exported) src/ui/Wizard.tsx:48 (65) | dialog | The New-piece wizard dialog: picks the one-form or the step-by-step body by the fb:newWizard flag, guards closing while dirty and keeps the draft. | verified by reading | App (src/ui/App.tsx:184): unconditional | `{ open, onClose, onCreated, from, toProject, }: { open: boolean; onClose: () => void; onCreated: () => void; from?: Design \| null; toProject?: boolean; }` | Dialog, Wizard, WizardForm |
| E | `Wizard` src/ui/Wizard.tsx:114 (276) | wizard | The step-by-step New-piece wizard (the old variant behind the fb:newWizard flag). | inferred | WizardDialog (src/ui/Wizard.tsx:101): when `open && the fb:newWizard flag is off (Body, Wizard.tsx:67)` | `{ onCreated, from, toProject, dirtyRef, draftRef, }: { onCreated: () => void; from: Design \| null; toProject: boolean; dirtyRef: { current: boolean }; draftRef: { current: WizardDraft \| null }; }` | Steps, Icon, InfoTip, FieldInput, ProblemList, Suggestions, AnswersList, PartsSummary, ErrorAlert, PreviewPicture |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `WizardDialog` | none | none | useNewWizard()@66 — stable | useRef×2, useUi.getState | none memoised | none | types.Design | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/boards-step.test.tsx*, find-it/fill-wizards.test.tsx*, find-it/suggestion-cards.test.tsx*, find-it/wizard-labels.test.tsx*, find-it/wizard-rework.test.tsx*, find-it/wizard.test.tsx* | High: 65 lines, 1 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `Wizard` | [a, setA]@129; [stepId, setStepId]@130; [done, setDone]@131; [moved, setMoved]@137; [offerDraft, setOfferDraft]@170 | none | useUi(s.wizardDraft)@168; useUi(s.setWizardDraft)@169 — stable | useWizardBoards, useRef×2, useCommit | none memoised | @139 deps [moved]; @161 deps [dirtyRef, dirtyNow]; @171 deps [draftRef, from, a, stepId, done] | types.Design, wizard/types.Answers, wizard/engine.TYPE, wizard/engine.visibleSteps, wizard/engine.editedSinceWizard, wizard/engine.resolve, wizard/engine.visibleFields, wizard/engine.check, wizard/types.AnswerValue, wizard/engine.withType, wizard/engine.field… (16 names) | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/boards-step.test.tsx*, find-it/fill-wizards.test.tsx*, find-it/suggestion-cards.test.tsx*, find-it/wizard-labels.test.tsx*, find-it/wizard-rework.test.tsx*, find-it/wizard.test.tsx* | Medium: 276 lines, 2 store subscription(s), 5 local state(s), 3 effect(s); split along its child components or groups before moving. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/WizardForm.tsx

421 lines, 1 component(s); cyclomatic max 27 (`WizardForm`), cognitive max 27, longest function 371 lines, fan-in 1, fan-out 9 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `WizardForm` (exported) src/ui/WizardForm.tsx:41 (371) | wizard | The New-piece wizard as one live form (ADR-310): every step as a section, a sticky preview and the commit in the footer. | inferred | WizardDialog (src/ui/Wizard.tsx:101): when `open && the fb:newWizard flag is on (Body, Wizard.tsx:67)` | `{ onCreated, from, toProject, dirtyRef, draftRef, }: { onCreated: () => void; from: Design \| null; toProject: boolean; dirtyRef: { current: boolean }; draftRef: { current: WizardDraft \| null }; }` | InfoTip, Steps, PreviewPicture, Icon, FieldInput, ProblemList, Suggestions, AnswersList, PartsSummary, ErrorAlert |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `WizardForm` | [a, setA]@56; [done, setDone]@58; [cardsOpen, setCardsOpen]@62; [offerDraft, setOfferDraft]@83; [jumped, setJumped]@93 | none | useUi(s.wizardDraft)@81; useUi(s.setWizardDraft)@82 — stable | useWizardBoards, useRef, useCommit, useSettled | none memoised | @73 deps [dirtyRef, dirtyNow]; @84 deps [draftRef, from, a, done]; @94 deps [jumped] | types.Design, wizard/types.Answers, wizard/engine.visibleSteps, wizard/engine.editedSinceWizard, wizard/engine.resolve, wizard/engine.check, wizard/engine.REVIEW, wizard/engine.TYPE, wizard/engine.nextOpenStep, wizard/types.AnswerValue, wizard/engine.withType… (17 names) | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives); 371-line render function | find-it/boards-step.test.tsx*, find-it/fill-wizards.test.tsx*, find-it/suggestion-cards.test.tsx*, find-it/wizard-labels.test.tsx*, find-it/wizard-rework.test.tsx*, find-it/wizard.test.tsx* | Low without a prior split: 371 lines, 2 store subscription(s), 5 local state(s), 3 effect(s) in one function. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/controls.tsx

642 lines, 11 component(s); cyclomatic max 16 (`rovingKeys`), cognitive max 17, longest function 108 lines, fan-in 54, fan-out 5 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `MmField` (exported) src/ui/controls.tsx:21 (108) | control | Whole-millimetre input. | doc comment | ListCard (src/ui/DefinitionLists.tsx:197): when `s.plinthHeight !== undefined` \| MaterialsPanel (src/ui/Dialogs.tsx:441): when `(inside a callback or list map)` \| MaterialPicture (src/ui/Dialogs.tsx:829): when `img` \| DimensionField (src/ui/DimensionField.tsx:27): unconditional \| +30 more | `{ label, value, onChange, min = 0, max = 10000, step = 10, unit = t('mm'), hint, info, disabled = false, trailing, commitSame = false, error, }: { label: string; value: number; onChange: (v: number) => void; min?: numbe…` | none |
| E | `Segmented` (exported) src/ui/controls.tsx:167 (50) | control | A single-choice radio group drawn as joined buttons, with roving tab stop. | inferred | BandFields (src/ui/BoardBand.tsx:279): when `draft.kind` \| ClearanceFields (src/ui/Clearances.tsx:113): unconditional \| MaterialsPanel (src/ui/Dialogs.tsx:634): when `(inside a callback or list map)` \| FrontEditor (src/ui/Editors.tsx:55): when `f?.kind === 'doors' && f.count === 1` \| +23 more | `{ label, value, options, onChange, info, wrap = false, }: { label: string; value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void; info?: ReactNode; /** Labels stay whole on one li…` | none |
| E | `Select` (exported) src/ui/controls.tsx:218 (27) | control | A labelled native select. | inferred | BandFields (src/ui/BoardBand.tsx:257): unconditional \| BandListPick (src/ui/BoardBand.tsx:411): when `others.length > 0` \| ListCard (src/ui/DefinitionLists.tsx:92): when `(inside a callback or list map)` \| PieceDefinitionList (src/ui/DefinitionLists.tsx:229): unconditional \| +18 more | `{ label, value, options, onChange, info, }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; info?: ReactNode; }` | none |
| E | `Toggle` (exported) src/ui/controls.tsx:246 (30) | control | A labelled checkbox switch. | inferred | BoardBand (src/ui/BoardBand.tsx:53): unconditional \| ClearanceFields (src/ui/Clearances.tsx:138): when `standsUp` \| ZoneToolbar (src/ui/Clearances.tsx:174): unconditional \| ListCard (src/ui/DefinitionLists.tsx:191): unconditional \| +25 more | `{ label, checked, onChange, info, name, disabled, }: { label: string; checked: boolean; onChange: (v: boolean) => void; info?: ReactNode; /** The accessible name when the visible label is shortened (ADR-112). */ name?: …` | none |
| E | `Counter` (exported) src/ui/controls.tsx:277 (44) | control | A − N + integer counter with limits. | inferred | FrontEditor (src/ui/Editors.tsx:92): when `f?.kind === 'sliding'` \| FrameEditor (src/ui/Editors.tsx:717): when `p.back.style === 'slats'` \| SpaceEditor (src/ui/Inspector.tsx:694): when `space.kind === 'shelves'` \| SplitEditor (src/ui/Inspector.tsx:1087): unconditional \| +3 more | `{ label, value, min, max, onChange, info, name, }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; info?: ReactNode; /** What the − and + buttons name when the visible label is s…` | none |
| E | `Group` (exported) src/ui/controls.tsx:327 (81) | control | Collapsible section; in the canvas editor on a phone a flat block that is always open (ADR-295: no folded groups, so an opened panel shows its controls at once). | doc comment | MaterialsPanel (src/ui/Dialogs.tsx:416): unconditional \| ChecksGroup (src/ui/Editors.tsx:373): unconditional \| FrameEditor (src/ui/Editors.tsx:847): when `not: b` \| FastenersPanel (src/ui/Fasteners.tsx:44): unconditional \| +14 more | `{ title, children, defaultOpen = true, id, info, openOn, locked, }: { title: string; children: ReactNode; defaultOpen?: boolean; id?: string; /** An 'InfoTip' on the title row (ADR-113); it sits beside the summary, neve…` | Icon |
| E | `Section` (exported) src/ui/controls.tsx:421 (30) | control | A titled block inside the inspector: keeps related controls together. | doc comment | EditorWork (src/ui/shell/EditorWork.tsx:489): when `canvas` \| SpaceEditor (src/ui/Inspector.tsx:654): when `space.kind !== 'split'` \| JointsEditor (src/ui/Inspector.tsx:2087): unconditional | `{ title, children, aside, info, }: { title: string; children: ReactNode; aside?: ReactNode; /** An 'InfoTip' right after the title (ADR-113). */ info?: ReactNode; }` | none |
| E | `Steps` (exported) src/ui/controls.tsx:463 (33) | control | A row of step chips with done and tone marks; used by the editor rail and the wizards. | inferred | EditorRail (src/ui/Inspector.tsx:433): unconditional \| RoomFill (src/ui/RoomFill.tsx:410): unconditional \| WallFill (src/ui/WallFill.tsx:209): unconditional \| Wizard (src/ui/Wizard.tsx:229): unconditional \| +1 more | `{ steps, current, onSelect, label, }: { steps: Step[]; current?: string; onSelect: (id: string) => void; label: string; }` | none |
| E | `InfoTip` (exported) src/ui/controls.tsx:519 (92) | control | An info button whose text opens over the content (ADR-080): on hover or keyboard focus with a mouse, on tap with touch. | doc comment | GuidanceTip (src/ui/controls.tsx:626): unconditional \| CatalogPage (src/ui/CatalogPage.tsx:318): unconditional \| TemplateEditor (src/ui/CatalogPage.tsx:1317): unconditional \| CompatRules (src/ui/CompatRules.tsx:57): unconditional \| +52 more | `{ label, children, align = 'end', }: { label: string; children: ReactNode; align?: 'start' \| 'end'; }` | Icon |
| E | `GuidanceTip` (exported) src/ui/controls.tsx:616 (16) | control | ADR-010 guidance behind an info button (ADR-113): named "Guidance: <topic>", and its text starts with "Guidance", so it stays labelled as guidance, one tap away. | doc comment | Assembly (src/ui/Assembly.tsx:288): unconditional \| ClearanceFields (src/ui/Clearances.tsx:143): when `standsUp` \| FrontEditor (src/ui/Editors.tsx:99): when `f?.kind === 'sliding'` \| ApplianceEditor (src/ui/Editors.tsx:227): when `a` \| +8 more | `{ topic, children, align = 'start', }: { topic: string; children: ReactNode; align?: 'start' \| 'end'; }` | InfoTip |
| E | `ErrorAlert` (exported) src/ui/controls.tsx:634 (9) | feedback | An error said in one line with its icon, nothing when there is none (G-570 M6). | doc comment | NewDialog (src/ui/Dialogs.tsx:157): unconditional \| MaterialPicture (src/ui/Dialogs.tsx:826): unconditional \| FastenersPanel (src/ui/Fasteners.tsx:56): unconditional \| MeshEditDialog (src/ui/MeshEditDialog.tsx:103): when `load.state === 'failed'` \| +12 more ; returns null when `!message` | `{ message }: { message: string \| null \| undefined }` | Icon |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `MmField` | [text, setText]@56; [seen, setSeen]@57 | none | none | useId | none memoised | none | clamp.clamp | none direct | 0 store subscription(s); re-renders only with its parent | tests/audit-typed-sizes.test.tsx, tests/error-alert.test.tsx, tests/find-it/piece-editor-inputs.test.tsx, tests/roving-segmented.test.tsx, find-it/audit-typed-sizes.test.tsx*, find-it/disabled-reasons.test.tsx* (+2) | High: 108 lines, 0 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 34 renderer(s). |
| `Segmented` | none | none | none | useId | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/audit-typed-sizes.test.tsx, tests/error-alert.test.tsx, tests/find-it/piece-editor-inputs.test.tsx, tests/roving-segmented.test.tsx, find-it/audit-typed-sizes.test.tsx*, find-it/disabled-reasons.test.tsx* (+2) | High: presentational, driven by props only (50 lines); it can move to its own file unchanged. |
| `Select` | none | none | none | useId | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/audit-typed-sizes.test.tsx, tests/error-alert.test.tsx, tests/find-it/piece-editor-inputs.test.tsx, tests/roving-segmented.test.tsx, find-it/audit-typed-sizes.test.tsx*, find-it/disabled-reasons.test.tsx* (+2) | High: presentational, driven by props only (27 lines); it can move to its own file unchanged. |
| `Toggle` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/audit-typed-sizes.test.tsx, tests/error-alert.test.tsx, tests/find-it/piece-editor-inputs.test.tsx, tests/roving-segmented.test.tsx, find-it/audit-typed-sizes.test.tsx*, find-it/disabled-reasons.test.tsx* (+2) | High: presentational, driven by props only (30 lines); it can move to its own file unchanged. |
| `Counter` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/audit-typed-sizes.test.tsx, tests/error-alert.test.tsx, tests/find-it/piece-editor-inputs.test.tsx, tests/roving-segmented.test.tsx, find-it/audit-typed-sizes.test.tsx*, find-it/disabled-reasons.test.tsx* (+2) | High: presentational, driven by props only (44 lines); it can move to its own file unchanged. |
| `Group` | none | none | useUi(s.groupOpen[key])@352; useUi(s.setGroupOpen)@353 — stable | useRef, useCanvas | none memoised | @347 deps [openOn] | none | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | tests/audit-typed-sizes.test.tsx, tests/error-alert.test.tsx, tests/find-it/piece-editor-inputs.test.tsx, tests/roving-segmented.test.tsx, find-it/audit-typed-sizes.test.tsx*, find-it/disabled-reasons.test.tsx* (+2) | High: 81 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 18 renderer(s). |
| `Section` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/audit-typed-sizes.test.tsx, tests/error-alert.test.tsx, tests/find-it/piece-editor-inputs.test.tsx, tests/roving-segmented.test.tsx, find-it/audit-typed-sizes.test.tsx*, find-it/disabled-reasons.test.tsx* (+2) | High: presentational, driven by props only (30 lines); it can move to its own file unchanged. |
| `Steps` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/audit-typed-sizes.test.tsx, tests/error-alert.test.tsx, tests/find-it/piece-editor-inputs.test.tsx, tests/roving-segmented.test.tsx, find-it/audit-typed-sizes.test.tsx*, find-it/disabled-reasons.test.tsx* (+2) | High: presentational, driven by props only (33 lines); it can move to its own file unchanged. |
| `InfoTip` | [pinned, setPinned]@533; [hover, setHover]@534 | none | none | useId, useRef×4 | none memoised | @536 deps [shown] listens: pointerdown,keydown,cancel; layout @569 deps [shown] | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/audit-typed-sizes.test.tsx, tests/error-alert.test.tsx, tests/find-it/piece-editor-inputs.test.tsx, tests/roving-segmented.test.tsx, find-it/audit-typed-sizes.test.tsx*, find-it/disabled-reasons.test.tsx* (+2) | High: 92 lines, 0 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 56 renderer(s). |
| `GuidanceTip` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/audit-typed-sizes.test.tsx, tests/error-alert.test.tsx, tests/find-it/piece-editor-inputs.test.tsx, tests/roving-segmented.test.tsx, find-it/audit-typed-sizes.test.tsx*, find-it/disabled-reasons.test.tsx* (+2) | High: presentational, driven by props only (16 lines); it can move to its own file unchanged. |
| `ErrorAlert` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/audit-typed-sizes.test.tsx, tests/error-alert.test.tsx, tests/find-it/piece-editor-inputs.test.tsx, tests/roving-segmented.test.tsx, find-it/audit-typed-sizes.test.tsx*, find-it/disabled-reasons.test.tsx* (+2) | High: presentational, driven by props only (9 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/fillParts.tsx

299 lines, 8 component(s); cyclomatic max 3 (`Field`), cognitive max 2, longest function 71 lines, fan-in 2, fan-out 6 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `Field` (exported) src/ui/fillParts.tsx:12 (38) | control | A labelled millimetre input of the fill wizards, with its problem. | inferred | RefineFields (src/ui/fillParts.tsx:207): when `(inside a callback or list map)` \| RoomFill (src/ui/RoomFill.tsx:437): when `step === 'room' && !projectRoom` \| WallFill (src/ui/WallFill.tsx:224): when `step === 'wall'` | `{ label, value, onChange, hint, unit = t('mm'), placeholder, problem, }: { label: string; value: string; onChange: (v: string) => void; hint?: string; unit?: string; placeholder?: string; /** Ids of the problems that na…` | none |
| E | `Problems` (exported) src/ui/fillParts.tsx:52 (19) | feedback | The problems with the answers, under the fields of the step (ADR-193). | doc comment | RoomFill (src/ui/RoomFill.tsx:482): when `step === 'room' && !projectRoom` \| WallFill (src/ui/WallFill.tsx:250): when `step === 'wall'` ; returns null when `!list.length` | `{ list, idOf, }: { list: { message: string }[]; idOf: (i: number) => string; }` | Icon |
| E | `MixWarnings` src/ui/fillParts.tsx:73 (16) | feedback | A mix card's first three warnings, then how many more the project has. | doc comment | MixCardFrame (src/ui/fillParts.tsx:164): unconditional ; returns null when `!warnings.length` | `{ warnings }: { warnings: { message: string }[] }` | Icon |
| E | `ResultProblems` (exported) src/ui/fillParts.tsx:91 (16) | feedback | The suggestions' own problems (nothing fits, a wall too short), each with its severity. | doc comment | RoomFill (src/ui/RoomFill.tsx:634): when `step === 'mixes' && result` \| WallFill (src/ui/WallFill.tsx:302): when `step === 'mixes' && applied && result` | `{ problems, }: { problems: Pick<Diagnostic, 'severity' \| 'message'>[]; }` | Icon |
| E | `FillFooter` (exported) src/ui/fillParts.tsx:109 (26) | helper-component | Back, Cancel and the step's primary action, which is the form's submit so Enter does it (ADR-193). | doc comment | RoomFill (src/ui/RoomFill.tsx:651): unconditional \| WallFill (src/ui/WallFill.tsx:313): unconditional | `{ backDisabled, onBack, onClose, submit, }: { backDisabled: boolean; onBack: () => void; onClose: () => void; submit: ReactNode; }` | none |
| E | `MixCardFrame` (exported) src/ui/fillParts.tsx:145 (26) | helper-component | A suggestion card: the picture, the fill's own lines, the warnings and the use button. | doc comment | MixCard (src/ui/RoomFill.tsx:240): unconditional \| MixCard (src/ui/WallFill.tsx:120): unconditional | `{ src, alt, warnings, label, onUse, children, }: { src: string; alt: string; warnings: { message: string }[]; label: string; onUse: () => void; children: ReactNode; }` | MixWarnings |
| E | `RefineFields` (exported) src/ui/fillParts.tsx:193 (71) | form | The Refine fields both fills share, in their order. | doc comment | RoomFill (src/ui/RoomFill.tsx:541): when `step === 'refine'` \| WallFill (src/ui/WallFill.tsx:261): when `step === 'refine'` | `{ form, set, problem, afterBase, beforeWall, }: { form: RefineAnswers; set: (k: RefineText) => (v: string) => void; problem: (k: RefineText) => string \| undefined; afterBase?: ReactNode; beforeWall?: ReactNode; }` | Field |
| E | `RowAndTallChoices` (exported) src/ui/fillParts.tsx:266 (34) | form | Whether wall cabinets are added and where tall cabinets stand: the two choices both fills share. | doc comment | RoomFill (src/ui/RoomFill.tsx:552): when `step === 'refine'` \| WallFill (src/ui/WallFill.tsx:287): when `step === 'refine'` | `{ form, onChange, }: { form: Pick<RefineAnswers, 'wallRow' \| 'tallPosition'>; onChange: (patch: Partial<Pick<RefineAnswers, 'wallRow' \| 'tallPosition'>>) => void; }` | Segmented |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `Field` | none | none | none | useId | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/fill-wizards.test.tsx*, find-it/roomfill.test.tsx* | High: presentational, driven by props only (38 lines); it can move to its own file unchanged. |
| `Problems` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/fill-wizards.test.tsx*, find-it/roomfill.test.tsx* | High: presentational, driven by props only (19 lines); it can move to its own file unchanged. |
| `MixWarnings` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/fill-wizards.test.tsx*, find-it/roomfill.test.tsx* | High: presentational, driven by props only (16 lines); it can move to its own file unchanged. |
| `ResultProblems` | none | none | none | none | none memoised | none | types.Diagnostic | none direct | 0 store subscription(s); re-renders only with its parent | find-it/fill-wizards.test.tsx*, find-it/roomfill.test.tsx* | High: presentational, driven by props only (16 lines); it can move to its own file unchanged. |
| `FillFooter` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/fill-wizards.test.tsx*, find-it/roomfill.test.tsx* | High: presentational, driven by props only (26 lines); it can move to its own file unchanged. |
| `MixCardFrame` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/fill-wizards.test.tsx*, find-it/roomfill.test.tsx* | High: presentational, driven by props only (26 lines); it can move to its own file unchanged. |
| `RefineFields` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/fill-wizards.test.tsx*, find-it/roomfill.test.tsx* | High: presentational, driven by props only (71 lines); it can move to its own file unchanged. |
| `RowAndTallChoices` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/fill-wizards.test.tsx*, find-it/roomfill.test.tsx* | High: presentational, driven by props only (34 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/icons.tsx

84 lines, 1 component(s); cyclomatic max 2 (`Icon`), cognitive max 1, longest function 12 lines, fan-in 61, fan-out 0 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `Icon` (exported) src/ui/icons.tsx:73 (12) | control | An inline SVG icon by name. | inferred | Notice (src/ui/App.tsx:50): unconditional \| StageTools (src/ui/shell/EditorWork.tsx:144): when `shows3d(shown)` \| EditorWork (src/ui/shell/EditorWork.tsx:475): when `outLensOn` \| AccountButton (src/ui/Account.tsx:77): when `not: user` \| +116 more | `{ name, className }: { name: IconName; className?: string }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `Icon` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | none attributed | High: presentational, driven by props only (12 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/shell/AppBar.tsx

407 lines, 6 component(s); cyclomatic max 25 (`AppBar`), cognitive max 21, longest function 127 lines, fan-in 1, fan-out 15 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `ModeSwitch` src/ui/shell/AppBar.tsx:33 (34) | toolbar | The Compose · Build & Preview switch: its own row under the bar on a phone (hidden there, ADR-241); inside the top bar on desktop (ADR-297). | verified by reading | AppBar (src/ui/shell/AppBar.tsx:378): when `page === 'editor' && !phone` | `{ phone }: { phone: boolean }` | none |
| E | `NameField` src/ui/shell/AppBar.tsx:69 (28) | control | The name of the open piece or project, typed in place. | doc comment | EditorPath (src/ui/shell/AppBar.tsx:176): when `editingItemId && hasProject` | none | none |
| E | `EditorPath` src/ui/shell/AppBar.tsx:99 (85) | toolbar | Where the editor is: a template being edited, a project piece (with the way back) or the piece or project name. | doc comment | AppBar (src/ui/shell/AppBar.tsx:366): when `page === 'editor'` | `{ setPage }: { setPage: (p: Page) => void }` | Icon, NameField |
| E | `EditorTools` src/ui/shell/AppBar.tsx:186 (75) | toolbar | Undo, Redo, Settings and Material in the editor's bar. | doc comment | AppBar (src/ui/shell/AppBar.tsx:381): when `page === 'editor'` | none | Icon |
| E | `ThemeButton` src/ui/shell/AppBar.tsx:262 (14) | control | The light/dark theme button. | inferred | AppBar (src/ui/shell/AppBar.tsx:383): unconditional | none | Icon |
| E | `AppBar` (exported) src/ui/shell/AppBar.tsx:281 (127) | toolbar | The app's top bar and, on a phone in the editor, the mode row under it (moved out of App, G-500). | verified by reading | App (src/ui/App.tsx:126): unconditional | `{ page, setPage, designOpen, onNew, }: { page: Page; setPage: (p: Page) => void; designOpen: boolean; onNew: () => void; }` | Icon, EditorPath, SaveStatus, ModeSwitch, EstimateChip, EditorTools, AccountButton, ThemeButton, MoreMenu |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ModeSwitch` | none | none | useUi(s.mode)@34; useUi(s.setMode)@35 — stable | useCheckCounts | none memoised | none | none | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/editor-nav.test.tsx*, find-it/mode-switch-bar.test.tsx*, find-it/more-current-page.test.tsx* | High, low value: a 34-line private part of shell/AppBar.tsx with 2 store subscription(s); it can move with its parent or alone. |
| `NameField` | none | none | useDesign(!!s.project && !s.editingItemId)@70; useDesign(s.project?.id)@71; useDesign(s.project?.name ?? '')@72; useDesign(s.design.id)@73; useDesign(s.design.name)@74; useDesign(s.rename)@75 — stable | useDesign.getState | none memoised | none | none | none direct | 6 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/editor-nav.test.tsx*, find-it/mode-switch-bar.test.tsx*, find-it/more-current-page.test.tsx* | High, low value: a 28-line private part of shell/AppBar.tsx with 6 store subscription(s); it can move with its parent or alone. |
| `EditorPath` | none | none | useDesign(s.templateEdit)@100; useDesign(s.editingItemId)@101; useDesign(!!s.project)@102; useDesign(s.project?.name ?? '')@103; useDesign(s.project?.items.find((i) => i.id === s.editingItemId)?.design.name)@104 — stable | useUi.getState, useDesign.getState | none memoised | none | none | none direct | 5 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/editor-nav.test.tsx*, find-it/mode-switch-bar.test.tsx*, find-it/more-current-page.test.tsx* | High, low value: a 85-line private part of shell/AppBar.tsx with 5 store subscription(s); it can move with its parent or alone. |
| `EditorTools` | none | none | useDesign(!!s.project && !s.editingItemId)@187; useDesign(s.project && !s.editingItemId ? s.projectPast.length > 0 : s.past.length > 0)@189; useDesign(s.project && !s.editingItemId ? s.projectFuture.length > 0 : s.future.length > 0)@192; useDesign(s.projectPastNames[s.projectPastNames.length - 1])@196; useDesign(s.projectFutureNames[0])@197; useUi(s.setSettingsOpen)@198; useUi(s.setMaterialOpen)@199 — stable | useDesign.getState×2 | none memoised | none | none | none direct | 7 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/editor-nav.test.tsx*, find-it/mode-switch-bar.test.tsx*, find-it/more-current-page.test.tsx* | High, low value: a 75-line private part of shell/AppBar.tsx with 7 store subscription(s); it can move with its parent or alone. |
| `ThemeButton` | none | none | useTheme()@263 — stable | none | none memoised | none | none | none direct | 1 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/editor-nav.test.tsx*, find-it/mode-switch-bar.test.tsx*, find-it/more-current-page.test.tsx* | High, low value: a 14-line private part of shell/AppBar.tsx with 1 store subscription(s); it can move with its parent or alone. |
| `AppBar` | none | none | useUi(s.mode)@292; useUi(s.setMode)@293; useMediaQuery('(max-width: 760px)')@294 — stable | useCheckCounts, useRef×3, useDesign.getState | none memoised | @300 deps [page] | none | none direct | 3 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/editor-nav.test.tsx*, find-it/mode-switch-bar.test.tsx*, find-it/more-current-page.test.tsx* | High: 127 lines, 3 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/shell/EditorWork.tsx

619 lines, 2 component(s); cyclomatic max 86 (`EditorWork`), cognitive max 86, longest function 430 lines, fan-in 1, fan-out 26 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `StageTools` src/ui/shell/EditorWork.tsx:58 (127) | toolbar | The view switch and the view tools above the drawing (ADR-081, ADR-144). | verified by reading | EditorWork (src/ui/shell/EditorWork.tsx:526): unconditional | `{ shown, setView, has3d, frontsInPlan, compact, mount3d, onRender, }: { shown: StageView; setView: (v: StageView) => void; has3d: boolean; frontsInPlan: boolean; compact: boolean; mount3d: boolean; onRender: () => void;…` | ViewOptions, Icon |
| E | `EditorWork` (exported) src/ui/shell/EditorWork.tsx:190 (430) | screen | The editor page (moved out of App, G-500): the Compose panel, the stage with its drawing and 3D view, the results, and on a phone the sheet or the canvas editor's cards. | verified by reading | App (src/ui/App.tsx:157): unconditional | `{ active, onRender, onCatalog, onWizardToProject, }: { /** The editor is the page shown. */ active: boolean; onRender: () => void; onCatalog: () => void; onWizardToProject: () => void; }` | LensHead, SheetHandle, Icon, PeekActions, ProjectPanel, Inspector, Section, LadderPill, PieceList, StageTools, PlanView, Elevation, ViewerSlot, EditBar, EstimateChip, Output, FindAction, CanvasHints |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `StageTools` | none | none | useDesign(s.showFronts)@75; useDesign(s.setShowFronts)@76; useDesign(s.exploded)@77; useDesign(s.setExploded)@78; useViewStore(s.requestFit)@79; useLook()@80 — stable | none | none memoised | none | none | none direct | 6 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/audit-views.test.tsx*, find-it/catch-up-editor.test.tsx*, find-it/drawer-shell.test.tsx*, find-it/phone-editor.test.tsx*, find-it/sheet-esc-nested.test.tsx*, find-it/view-options-empty.test.tsx* | High: 127 lines, 6 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |
| `EditorWork` | [countDock, setCountDock]@220; [has3d]@225; [view, setView]@228; [lastWide, setLastWide]@229; [sheetStop, setSheetStop]@231; [outOpen, setOutOpen]@257; [findOpen, setFindOpen]@272; [lastAsk, setLastAsk]@321; [lastTap, setLastTap]@360; [lastSel, setLastSel]@361; [lastProblemTap, setLastProblemTap]@387 | none | useDesign(s.design.product)@202; useDesign(s.design.name)@203; useDesign(s.project)@204; useDesign(s.editingItemId)@205; useDesign(s.selectedId)@206; useDesign(s.drillItemId)@207; useDesign(s.selectedItemId)@208; useDesign(s.selectedItemIds.length)@209; useUi(s.mode)@213; useUi(s.setMode)@214; useMediaQuery('(max-width: 760px)')@215; useMediaQuery('(min-width: 761px) and (max-height: 500px)')@218; useViewStore(s.seams)@222; useViewStore(s.lit)@223; useMediaQuery('(min-width: 1500px)')@224; useCanvasEditor()@235; u… — stable | useRef×5, useLens, useLensHeight×2, useLensAnchor, useKeyboardInset, useLensRequests, useDesign.getState×2, useCardHistory, useCheckCounts, useUi.getState | 1 memoised | layout @282 deps (none); @286 deps [outLensOn]; @295 deps [canvas, sheetOpen, outOpen] listens: keydown; @342 deps [piecesOpen, inProject, mode, setPiecesOpen]; @395 deps [tapMode] | none | none direct | 21 store subscription(s); re-renders on every change of s.project (whole-object selector); 1 useMemo/useCallback; 430-line render function | find-it/audit-views.test.tsx*, find-it/catch-up-editor.test.tsx*, find-it/drawer-shell.test.tsx*, find-it/phone-editor.test.tsx*, find-it/sheet-esc-nested.test.tsx*, find-it/view-options-empty.test.tsx* | Medium. Three concerns can leave as hooks without touching JSX: the phone sheet/canvas-card state machine (lines 231-325), the selection ladder and peek text (399-443), the piece-list opener (339-351). Needs characterization tests of sheet stops first (tests/find-it/phone-editor.test.tsx exists). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/shell/EstimateChip.tsx

45 lines, 1 component(s); cyclomatic max 12 (`EstimateChip`), cognitive max 14, longest function 34 lines, fan-in 2, fan-out 6 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `EstimateChip` (exported) src/ui/shell/EstimateChip.tsx:12 (34) | feedback | The running cost estimate (ADR-172): what the Shopping list shows, in the header (a phone: the mode row, amount only). | doc comment | EditorWork (src/ui/shell/EditorWork.tsx:590): when `phone` \| AppBar (src/ui/shell/AppBar.tsx:379): when `page === 'editor' && !phone` | `{ compact = false }: { compact?: boolean }` | Icon |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `EstimateChip` | none | none | useUi(s.setMode)@14; useDesign(s.setTab)@15 — stable | useEstimate | none memoised | none | prices.formatMoney | none direct | 2 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/estimate-chip.test.tsx* | High: 34 lines, 2 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 2 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/shell/LanguageMenu.tsx

102 lines, 1 component(s); cyclomatic max 3 (`switchLang`), cognitive max 3, longest function 56 lines, fan-in 1, fan-out 4 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `LanguageMenu` (exported) src/ui/shell/LanguageMenu.tsx:47 (56) | menu | The More menu's language switches (ADR-153, ADR-157): the app's language and the print language. | doc comment | MoreMenu (src/ui/shell/MoreMenu.tsx:369): unconditional | none | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `LanguageMenu` | [printLang, setShown]@48; [langFailed, setLangFailed]@49; [printFailed, setPrintFailed]@50 | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | tests/find-it/audit-language.test.tsx, tests/find-it/language.test.tsx | High: 56 lines, 0 store subscription(s), 3 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/shell/MoreMenu.tsx

395 lines, 1 component(s); cyclomatic max 23 (`MoreMenu`), cognitive max 20, longest function 361 lines, fan-in 1, fan-out 23 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `MoreMenu` (exported) src/ui/shell/MoreMenu.tsx:35 (361) | menu | The ⋯ More menu in the app bar (ADR-078): starting something new, every file in and out of the app (Files, with the clean-up of unused pictures since G-059), and Information and guides. | doc comment | AppBar (src/ui/shell/AppBar.tsx:384): unconditional | `{ onNew, onOpened, onInfo, onOptimizer, current, }: { onNew: () => void; onOpened: () => void; onInfo: () => void; /** Opens the standalone cut list optimizer page. */ onOptimizer: () => void; /** The page the menu lead…` | Icon, LanguageMenu, AppearanceDialog, ReviewPackDialog, RoomFillDialog, CopyCodeDialog |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `MoreMenu` | [pack, setPack]@63; [appearance, setAppearance]@64; [roomFill, setRoomFill]@65; [codeOpen, setCodeOpen]@72 | none | useCanvasEditor()@50; useCatalogFinder()@51; useNewWizard()@52; useDesign(s.design)@54; useDesign(s.model)@55; useDesign(s.project)@56; useDesign(s.editingItemId)@57; useUi(s.setNotice)@61; useAccount(!!s.user)@62 — stable | useRef, useDesign.getState, useAccount.getState, useUi.getState, useAssistant.getState | none memoised | @74 deps [] listens: keydown,click | surface.imageIdsOf, project.pictureHolders, fusion.exportFusionPython | src/persist/images.withPictures, src/persist/models.withModels | 9 store subscription(s); re-renders on every change of s.design, s.model, s.project (whole-object selector); 361-line render function | find-it/more-current-page.test.tsx*, find-it/more-menu-keys.test.tsx* | Medium: 361 lines; menu keyboard handling, file actions, feature-flag switches and four dialogs in one component. The dialogs are already separate components; file actions could be a module. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/shell/PrintHost.tsx

38 lines, 1 component(s); cyclomatic max 4 (`PrintHost`), cognitive max 4, longest function 31 lines, fan-in 1, fan-out 4 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `PrintHost` (exported) src/ui/shell/PrintHost.tsx:8 (31) | helper-component | Render the print sheet, open the print dialog, then remove it again (ADR-020). | verified by reading | App (src/ui/App.tsx:209): unconditional ; returns null when `!printing` | none | PrintAssembly, PrintClient, PrintSheet |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `PrintHost` | none | none | useUi(s.printing)@9; useUi(s.printMode)@10; useUi(s.setPrinting)@11 — stable | none | none memoised | @12 deps [printing, setPrinting] listens: afterprint | none | none direct | 3 store subscription(s); narrow selectors (fields, actions or primitives) | find-it/cut-sheet-warnings.test.tsx*, find-it/prints-exports.test.tsx* | High: 31 lines, 3 store subscription(s), 0 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/shell/ProjectsPage.tsx

484 lines, 2 component(s); cyclomatic max 15 (`ProjectsPage`), cognitive max 15, longest function 367 lines, fan-in 1, fan-out 22 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
|  | `ProjectsPage` (exported) src/ui/shell/ProjectsPage.tsx:52 (367) | page | Projects (ADR-078): everything saved on this device in one place — the former Home page and Library dialog. | doc comment | App (src/ui/App.tsx:135): when `page === 'projects'` | `{ onOpened, onNewPiece, }: { onOpened: () => void; onNewPiece: () => void; }` | Icon, AccountBadge, AccountRowActions, RowMenu, InfoTip, OpenFromCode, DeviceOnlyNotice, RecentlyDeletedList, OrphanVersions, ProjectTemplateList, InYourAccount |
|  | `RowMenu` src/ui/shell/ProjectsPage.tsx:424 (61) | menu | A saved row's Settings, Duplicate and Delete in one ⋯ menu on a small phone (ADR-120). | doc comment | ProjectsPage (src/ui/shell/ProjectsPage.tsx:255): when `narrow` | `{ name, onSettings, onDuplicate, onDelete, }: { name: string; onSettings: () => void; onDuplicate: () => void; onDelete: () => void; }` | Icon |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ProjectsPage` | [projects, setProjects]@62; [pieces, setPieces]@69; [msg, setMsg]@70; [deletedRead, setDeletedRead]@72 | none | useDesign(s.load)@59; useDesign(s.openProject)@60; useDesign((s.project ? s.project.id : s.design.id))@61; useAccount(s.hidden)@64; useAccount(s.configured)@65; useAccount(!!s.user)@66; useAccount(s.setDialog)@67; useAccount(s.sync?.lastSyncAt)@68; useUi(s.settingsOpen)@106; useUi(s.setSettingsOpen)@107; useMediaQuery(NARROW)@108 — stable | useLocalTemplates, useOpenLink | 1 memoised | @110 deps [settingsOpen, lastSync] | templateRevision.templateStatus, catalog/index.catalogFamilies, templateRevision.newerCount, templateRevision.newerText, project.newProject | none direct | 11 store subscription(s); narrow selectors (fields, actions or primitives); 1 useMemo/useCallback; 367-line render function | find-it/audit-projects.test.tsx*, find-it/import-too-large.test.tsx*, find-it/library-saves.test.tsx*, find-it/projects-delete-open.test.tsx*, find-it/projects-deleted-versions.test.tsx*, find-it/projects-duplicate.test.tsx* (+1) | Medium: 367 lines; a page outside the editor. |
| `RowMenu` | none | none | none | useRef | none memoised | @437 deps [] listens: keydown,pointerdown | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/audit-projects.test.tsx*, find-it/import-too-large.test.tsx*, find-it/library-saves.test.tsx*, find-it/projects-delete-open.test.tsx*, find-it/projects-deleted-versions.test.tsx*, find-it/projects-duplicate.test.tsx* (+1) | High, low value: a 61-line private part of shell/ProjectsPage.tsx with 0 store subscription(s); it can move with its parent or alone. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/shell/RecentlyDeleted.tsx

165 lines, 1 component(s); cyclomatic max 4 (`when`), cognitive max 3, longest function 144 lines, fan-in 1, fan-out 5 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
|  | `RecentlyDeletedList` (exported) src/ui/shell/RecentlyDeleted.tsx:22 (144) | panel | Recently deleted (ADR-305, G-014): projects and single pieces deleted on the Projects page, kept 30 days, with Restore and Delete forever. | doc comment | ProjectsPage (src/ui/shell/ProjectsPage.tsx:411): unconditional ; returns null when `!rows.length` | `{ reload, onRestored, }: { reload: number; onRestored: () => void; }` | Group, InfoTip, Icon |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `RecentlyDeletedList` | [rows, setRows]@29; [again, setAgain]@30; [busy, setBusy]@31; [msg, setMsg]@32; [readError, setReadError]@33 | none | none | none | none memoised | @34 deps [reload, again] | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/projects-recently-deleted.test.tsx* | High: 144 lines, 0 store subscription(s), 5 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/shell/SaveStatus.tsx

112 lines, 1 component(s); cyclomatic max 6 (`(callback of useEffect)`), cognitive max 5, longest function 85 lines, fan-in 1, fan-out 4 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `SaveStatus` (exported) src/ui/shell/SaveStatus.tsx:28 (85) | feedback | Reopens the last piece or project, autosaves after each change and says how the save went (shown in the editor's bar only). | doc comment | AppBar (src/ui/shell/AppBar.tsx:377): unconditional ; returns null when `!shown` | `{ shown }: { shown: boolean }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `SaveStatus` | [save, setSave]@33; [started, setStarted]@37 | none | useDesign(s.design)@29; useDesign(s.dirtyAt)@30; useDesign(s.project)@31; useDesign(s.projectDirtyAt)@32 — stable | useDesign.getState×5 | none memoised | @38 deps []; @66 deps [design, dirtyAt, started]; @86 deps [project, projectDirtyAt, started] | none | none direct | 4 store subscription(s); re-renders on every change of s.design, s.project (whole-object selector) | find-it/audit-saving.test.tsx* | High: 85 lines, 4 store subscription(s), 2 local state(s); it reads the store itself, so it carries no prop coupling to its 1 renderer(s). |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/shell/ViewerSlot.tsx

66 lines, 3 component(s); cyclomatic max 3 (`webglAvailable`), cognitive max 3, longest function 25 lines, fan-in 1, fan-out 5 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `ViewerBoundary` src/ui/shell/ViewerSlot.tsx:23 (9) | viewport | Error boundary round the lazy 3D viewer: on a render error it shows NoViewer. | verified by reading | ViewerSlot (src/ui/shell/ViewerSlot.tsx:52): when `mount` | none | NoViewer |
| E | `NoViewer` src/ui/shell/ViewerSlot.tsx:32 (8) | feedback | The "3D preview is not available" placeholder. | verified by reading | ViewerBoundary (src/ui/shell/ViewerSlot.tsx:29): when `this.state.failed` \| ViewerSlot (src/ui/shell/ViewerSlot.tsx:64): when `not: has3d` | none | Icon |
| E | `ViewerSlot` (exported) src/ui/shell/ViewerSlot.tsx:42 (25) | viewport | The 3D view's box content: the lazy viewer while mounted (ADR-014), or why there is none. | verified by reading | EditorWork (src/ui/shell/EditorWork.tsx:550): unconditional | `{ mount, has3d, countDock, }: { mount: boolean; has3d: boolean; countDock: HTMLDivElement \| null; }` | ViewerBoundary, Viewer3D, NoViewer, CountStepper, MoveToButtons |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ViewerBoundary` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | none attributed | High: presentational, driven by props only (9 lines); it can move to its own file unchanged. |
| `NoViewer` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | none attributed | High: presentational, driven by props only (8 lines); it can move to its own file unchanged. |
| `ViewerSlot` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | none attributed | High: presentational, driven by props only (25 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

### src/ui/wizardParts.tsx

769 lines, 10 component(s); cyclomatic max 30 (`FieldInput`), cognitive max 36, longest function 236 lines, fan-in 2, fan-out 17 (measured, data/metrics.json).

| | Component (file:line, lines) | Kind | Responsibility | Source | Rendered when | Props | Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E | `IntInput` src/ui/wizardParts.tsx:60 (56) | control | Whole-number input that hands every entry to the wizard, so out-of-range values show as problems instead of vanishing. | doc comment | FieldInput (src/ui/wizardParts.tsx:267): when `f.unit \|\| max - min > 20` | `{ label, value, unit, onChange, hint, error, errorId, }: { label: string; value: AnswerValue \| undefined; unit?: string; onChange: (v: AnswerValue) => void; hint?: string; error?: string; errorId?: string; }` | none |
| E | `FieldProblems` src/ui/wizardParts.tsx:118 (19) | feedback | A field's problems under it (ADR-194); `quiet`: the untouched Type step only hints (ADR-191). | doc comment | FieldInput (src/ui/wizardParts.tsx:237): unconditional | `{ ids, messages, quiet, }: { ids: string[]; messages: string[]; quiet?: boolean; }` | none |
| E | `RadioOptions` src/ui/wizardParts.tsx:139 (76) | control | One choice of several as radios (ADR-191), with a roving tabindex: one tab stop, arrow keys move between them (ADR-194). | doc comment | FieldInput (src/ui/wizardParts.tsx:295): when `if opts.some((o) => o.help)` | `{ label, value, options, onChange, errorId, }: { label: string; value: AnswerValue \| undefined; options: { value: string; label: string; help?: string }[]; onChange: (v: string) => void; errorId?: string; }` | Icon |
| E | `FieldInput` (exported) src/ui/wizardParts.tsx:220 (236) | control | One field by kind. | doc comment | Wizard (src/ui/Wizard.tsx:288): when `(inside a callback or list map)` \| WizardForm (src/ui/WizardForm.tsx:334): when `(inside a callback or list map)` | `{ f, a, r, set, problems, quiet, }: { f: FieldDef; a: Answers; r: Answers; set: (id: string, v: AnswerValue) => void; problems: string[]; quiet?: boolean; }` | FieldProblems, IntInput, Counter, RadioOptions, Segmented, Select, Icon |
| E | `PreviewPicture` (exported) src/ui/wizardParts.tsx:458 (12) | canvas | The side picture, drawn once per built model, not once per keystroke (ADR-191). | doc comment | Wizard (src/ui/Wizard.tsx:324): when `c.model && c.design && c.model.panels.length > 0` \| WizardForm (src/ui/WizardForm.tsx:227): when `c.model && c.design && c.model.panels.length > 0` | `{ model, materials, name, }: { model: FurnitureModel; materials: Material[]; name: string; }` | none |
| E | `ProblemList` (exported) src/ui/wizardParts.tsx:471 (25) | feedback | The problems of a wizard step as a list. | inferred | Wizard (src/ui/Wizard.tsx:298): when `otherProblems.length > 0` \| WizardForm (src/ui/WizardForm.tsx:344): when `others.length > 0` | `{ problems, limit }: { problems: Problem[]; limit?: number }` | Icon |
| E | `Card` src/ui/wizardParts.tsx:497 (36) | helper-component | One suggestion card of the wizard. | inferred | Suggestions (src/ui/wizardParts.tsx:561): when `list.length` | `{ s, onUse }: { s: Suggestion; onUse: () => void }` | Icon |
| E | `Suggestions` (exported) src/ui/wizardParts.tsx:534 (48) | panel | The wizard's suggestion cards, rendered from a deferred value. | inferred | Wizard (src/ui/Wizard.tsx:300): when `hasCards` \| WizardForm (src/ui/WizardForm.tsx:347): when `hasCards && isType` | `{ a, stepId, onUse, onBlank, }: { a: Answers; stepId: string; onUse: (s: Suggestion) => void; onBlank: () => void; }` | InfoTip, Card |
| E | `AnswersList` (exported) src/ui/wizardParts.tsx:609 (43) | panel | Review › Answers (ADR-191): one row per step, "Label: value", and Edit to open (or jump to) the step. | doc comment | Wizard (src/ui/Wizard.tsx:310): when `isReview` \| WizardForm (src/ui/WizardForm.tsx:387): when `a.type` | `{ a, r, steps, onEdit, }: { a: Answers; r: Answers; steps: StepDef[]; onEdit: (id: string) => void; }` | none |
| E | `PartsSummary` (exported) src/ui/wizardParts.tsx:654 (34) | panel | Review › Parts (ADR-191): counts from the cut list of the built model, and its first 12 rows. | doc comment | Wizard (src/ui/Wizard.tsx:311): when `isReview` \| WizardForm (src/ui/WizardForm.tsx:388): when `a.type` | `{ c }: { c: Check }` | none |

| Component | Local state | Context | Store selectors (stable?) | Other hooks | Derived | Effects and subscriptions | Domain deps | Persistence deps | Render cost | Tests | Extraction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `IntInput` | [text, setText]@77; [seen, setSeen]@78 | none | none | useId | none memoised | none | wizard/types.AnswerValue | none direct | 0 store subscription(s); re-renders only with its parent | find-it/boards-step.test.tsx*, find-it/fill-wizards.test.tsx*, find-it/suggestion-cards.test.tsx*, find-it/wizard-labels.test.tsx*, find-it/wizard-rework.test.tsx*, find-it/wizard.test.tsx* | High, low value: a 56-line private part of wizardParts.tsx with 0 store subscription(s); it can move with its parent or alone. |
| `FieldProblems` | none | none | none | none | none memoised | none | none | none direct | 0 store subscription(s); re-renders only with its parent | find-it/boards-step.test.tsx*, find-it/fill-wizards.test.tsx*, find-it/suggestion-cards.test.tsx*, find-it/wizard-labels.test.tsx*, find-it/wizard-rework.test.tsx*, find-it/wizard.test.tsx* | High: presentational, driven by props only (19 lines); it can move to its own file unchanged. |
| `RadioOptions` | [moved, setMoved]@154 | none | none | useRef | none memoised | none | wizard/types.AnswerValue | none direct | 0 store subscription(s); re-renders only with its parent | find-it/boards-step.test.tsx*, find-it/fill-wizards.test.tsx*, find-it/suggestion-cards.test.tsx*, find-it/wizard-labels.test.tsx*, find-it/wizard-rework.test.tsx*, find-it/wizard.test.tsx* | High, low value: a 76-line private part of wizardParts.tsx with 0 store subscription(s); it can move with its parent or alone. |
| `FieldInput` | none | none | none | none | none memoised | none | wizard/types.FieldDef, wizard/types.Answers, wizard/types.AnswerValue, wizard/engine.fieldOptions, wizard/engine.fieldRange, wizard/steps.compartmentsOf, wizard/types.Compartment, wizard/steps.contentUses, counts.MAX_DRAWERS, wizard/steps.listOf | none direct | 0 store subscription(s); re-renders only with its parent | find-it/boards-step.test.tsx*, find-it/fill-wizards.test.tsx*, find-it/suggestion-cards.test.tsx*, find-it/wizard-labels.test.tsx*, find-it/wizard-rework.test.tsx*, find-it/wizard.test.tsx* | High: presentational, driven by props only (236 lines); it can move to its own file unchanged. |
| `PreviewPicture` | none | none | none | none | 1 memoised | none | types.FurnitureModel, types.Material | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | find-it/boards-step.test.tsx*, find-it/fill-wizards.test.tsx*, find-it/suggestion-cards.test.tsx*, find-it/wizard-labels.test.tsx*, find-it/wizard-rework.test.tsx*, find-it/wizard.test.tsx* | High: presentational, driven by props only (12 lines); it can move to its own file unchanged. |
| `ProblemList` | none | none | none | none | none memoised | none | wizard/engine.Problem | none direct | 0 store subscription(s); re-renders only with its parent | find-it/boards-step.test.tsx*, find-it/fill-wizards.test.tsx*, find-it/suggestion-cards.test.tsx*, find-it/wizard-labels.test.tsx*, find-it/wizard-rework.test.tsx*, find-it/wizard.test.tsx* | High: presentational, driven by props only (25 lines); it can move to its own file unchanged. |
| `Card` | none | none | none | none | 1 memoised | none | wizard/suggest.Suggestion | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | find-it/boards-step.test.tsx*, find-it/fill-wizards.test.tsx*, find-it/suggestion-cards.test.tsx*, find-it/wizard-labels.test.tsx*, find-it/wizard-rework.test.tsx*, find-it/wizard.test.tsx* | High: presentational, driven by props only (36 lines); it can move to its own file unchanged. |
| `Suggestions` | [shown, setShown]@545 | none | none | useDeferredValue | 1 memoised | none | wizard/types.Answers, wizard/suggest.Suggestion, wizard/suggest.CARDS_FIRST, wizard/suggest.suggestions | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | find-it/boards-step.test.tsx*, find-it/fill-wizards.test.tsx*, find-it/suggestion-cards.test.tsx*, find-it/wizard-labels.test.tsx*, find-it/wizard-rework.test.tsx*, find-it/wizard.test.tsx* | High: 48 lines, 0 store subscription(s), 1 local state(s); it reads the store itself, so it carries no prop coupling to its 2 renderer(s). |
| `AnswersList` | none | none | none | none | none memoised | none | wizard/types.Answers, wizard/types.StepDef, wizard/engine.REVIEW, wizard/engine.TYPE, wizard/engine.typeOf, wizard/engine.visibleFields | none direct | 0 store subscription(s); re-renders only with its parent | find-it/boards-step.test.tsx*, find-it/fill-wizards.test.tsx*, find-it/suggestion-cards.test.tsx*, find-it/wizard-labels.test.tsx*, find-it/wizard-rework.test.tsx*, find-it/wizard.test.tsx* | High: presentational, driven by props only (43 lines); it can move to its own file unchanged. |
| `PartsSummary` | none | none | none | none | 1 memoised | none | wizard/engine.Check, cutlist.cutlist | none direct | 0 store subscription(s); re-renders only with its parent; 1 useMemo/useCallback | find-it/boards-step.test.tsx*, find-it/fill-wizards.test.tsx*, find-it/suggestion-cards.test.tsx*, find-it/wizard-labels.test.tsx*, find-it/wizard-rework.test.tsx*, find-it/wizard.test.tsx* | High: presentational, driven by props only (34 lines); it can move to its own file unchanged. |

Tests marked `*` are App-level find-it tests matched by name (heuristic).

## 7. Custom hooks defined in scope (measured)

| Hook | File:line | Local state | Effects (listeners) | Store hooks it calls | Used by (files) |
| --- | --- | --- | --- | --- | --- |
| `useOnline` | src/ui/Account.tsx:11 | 1 | 1 (online, offline) | none | ui/AccountDialog.tsx |
| `usePieceSteps` (private) | src/ui/Assembly.tsx:68 | 0 | 0 | useView, useDesign | this file only |
| `useProjectOrder` (private) | src/ui/Assembly.tsx:120 | 0 | 0 | useView, useDesign | this file only |
| `useLens` | src/ui/CanvasEditor.tsx:84 | 1 | 1 | none | ui/shell/EditorWork.tsx |
| `useLensHeight` | src/ui/CanvasEditor.tsx:333 | 0 | 1 | none | ui/shell/EditorWork.tsx |
| `useLensAnchor` | src/ui/CanvasEditor.tsx:361 | 0 | 1 | none | ui/shell/EditorWork.tsx |
| `useCanvas` | src/ui/CanvasEditor.tsx:383 | 0 | 0 | useCanvasEditor, useMediaQuery | ui/Elevation.tsx, ui/MoveTo.tsx, ui/Project.tsx, ui/controls.tsx |
| `useLensRequests` | src/ui/CanvasEditor.tsx:415 | 0 | 2 | none | ui/shell/EditorWork.tsx |
| `useKeyboardInset` | src/ui/CanvasEditor.tsx:448 | 0 | 1 (resize, scroll) | none | ui/shell/EditorWork.tsx |
| `useOutLens` | src/ui/CanvasEditor.tsx:477 | 0 | 0 | useSyncExternalStore | ui/Elevation.tsx |
| `useGrouping` | src/ui/Catalog.tsx:49 | 1 | 0 | none | ui/CatalogPage.tsx |
| `useLocalTemplates` | src/ui/Catalog.tsx:61 | 0 | 1 | useTemplates | ui/TemplateRevision.tsx, ui/shell/ProjectsPage.tsx |
| `useCatalog` | src/ui/Catalog.tsx:71 | 0 | 0 | useLocalTemplates | ui/CatalogPage.tsx, ui/Replace.tsx, ui/SaveToCatalog.tsx, ui/TemplateRevision.tsx |
| `usePaged` (private) | src/ui/CatalogPage.tsx:856 | 1 | 0 | none | this file only |
| `useFastenerCounts` | src/ui/Fasteners.tsx:22 | 0 | 0 | useDesign | ui/useEstimate.ts |
| `useShownId` (private) | src/ui/Inspector.tsx:134 | 0 | 1 | useDesign, useUi | this file only |
| `usePatchModel` (private) | src/ui/Models3D.tsx:60 | 0 | 0 | useDesign | this file only |
| `useThumbs` (private) | src/ui/Models3D.tsx:344 | 0 | 1 | none | this file only |
| `useOptimize` (private) | src/ui/Optimizer.tsx:40 | 1 | 2 | none | this file only |
| `useSellerCatalogs` | src/ui/ProductPicker.tsx:80 | 1 | 1 | none | ui/useEstimate.ts |
| `useSpaceInRoom` | src/ui/RoomDrawingParts.tsx:173 | 0 | 0 | useDesign | ui/RoomDrawings.tsx |
| `usePictureSize` (private) | src/ui/RoomSurfaces.tsx:25 | 1 | 1 | none | this file only |
| `usePlanPictureRect` | src/ui/RoomSurfaces.tsx:41 | 0 | 0 | usePictureSize | ui/RoomDrawings.tsx |
| `useBoardFills` | src/ui/RoomSurfaces.tsx:151 | 0 | 0 | useId, useImageUrls | ui/RoomDrawings.tsx |
| `useShareLink` | src/ui/Share.tsx:24 | 0 | 1 (hashchange) | useAccount | ui/App.tsx |
| `useOpenLink` | src/ui/ShareCode.tsx:208 | 0 | 1 | none | ui/shell/ProjectsPage.tsx |
| `useTemplateStatus` (private) | src/ui/TemplateRevision.tsx:25 | 0 | 0 | useLocalTemplates | this file only |
| `useSettled` (private) | src/ui/WizardForm.tsx:414 | 1 | 1 | none | this file only |
| `usePieceLockHint` | src/ui/pieceLockHint.ts:13 | 0 | 0 | useDesign | ui/Dialogs.tsx, ui/Editors.tsx, ui/Inspector.tsx |
| `useCheckCounts` | src/ui/shell/checkCounts.ts:12 | 0 | 0 | useDesign | ui/shell/AppBar.tsx, ui/shell/EditorWork.tsx |
| `useCardHistory` | src/ui/shell/useCardHistory.ts:15 | 0 | 4 (popstate) | none | ui/shell/EditorWork.tsx |
| `useEditorShortcuts` | src/ui/shell/useEditorShortcuts.ts:22 | 0 | 1 (keydown) | useDesign | ui/App.tsx |
| `usePage` | src/ui/shell/usePage.ts:16 | 1 | 1 (hashchange) | none | ui/App.tsx |
| `useEstimate` | src/ui/useEstimate.ts:37 | 0 | 1 | useView, useDesign, useNesting, useFastenerCounts, useFastenerChoices, usePrices, useSellerCatalogs | ui/PrintClient.tsx, ui/Shopping.tsx, ui/shell/EstimateChip.tsx |
| `useNesting` | src/ui/useNesting.ts:19 | 1 | 2 | useView | ui/Sheets.tsx, ui/useEstimate.ts |
| `useWizardBoards` | src/ui/wizardParts.tsx:694 | 2 | 1 | useDesign | ui/Wizard.tsx, ui/WizardForm.tsx |
| `useCommit` | src/ui/wizardParts.tsx:722 | 2 | 0 | useDesign, useUi | ui/Wizard.tsx, ui/WizardForm.tsx |

