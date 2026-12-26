# Android capability register

What a user can do in Furniture Builder today, and what each capability needs inside the Android app. The app is the
existing web code in a Capacitor WebView, with Android adapters in new code.

This register was made by reading the source on 2026-12-25. Nothing was run on an Android device, an emulator or a
WebView. Statements about how a WebView behaves are platform knowledge, not test results.

It describes the web app **before** the Android work. While it was being written, a platform layer
(`src/shared/platform.ts`, `packages/android-bridge`, `android/`) began to appear and these files changed under it:
`ui/shell/files.ts`, `ui/shell/PrintHost.tsx`, `ui/appBase.ts`, `ui/ReviewPack.tsx`, `ui/MeshEditDialog.tsx`,
`ui/RenderDialog.tsx`, `ui/CatalogPage.tsx`, `ui/ProjectTemplates.tsx`, `ui/SavedData.tsx`, `ui/Shopping.tsx`,
`persist/backup.ts`, `online/client.ts`, `online/supabase.ts`, `store/accountActions.ts` and `core/account.ts`. Line
numbers in those files are the ones before that change. An **adapter** status means the need exists; it does not say
whether the new layer already meets it.

How to read it:

- File paths are relative to `src/` unless they start with `packages/`, `supabase/` or another top-level folder.
  Core files and store actions name the main ones, not every one.
- Phone means a width up to 760 px (`store/useMediaQuery.ts`).
- Status **reused**: the web code has a touch route and no platform dependency that needs work was found.
- Status **adapter**: works in a browser, but needs platform code, configuration or a server change in the app.
- Status **gap**: no direct touch route exists today. A slower substitute, if any, is named.
- Status **unverified**: reading the code cannot settle whether it works in the WebView; test it on a device.

| Status | Rows |
| --- | --- |
| reused | 134 |
| adapter | 36 |
| gap | 7 |
| unverified | 21 |
| Total | 198 |

## Register

### App shell, navigation and settings

| ID | Capability | Entry point | Preconditions | Actions | Business rules (core file) | State change (store action) | Persistence | Dependencies | Android equivalent | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-001 | Switch between places (projects, editor, catalog, optimizer, info, gaps) | ui/shell/AppBar.tsx, ui/shell/usePage.ts | none | Tap the bottom bar on phones, the header on wide screens | none (UI only) | usePage sets the hash | none | location.hash, history.replaceState | same screen; the hash works under any origin | reused |
| CAP-002 | Open the Cut List as its own place, with a problem badge | ui/shell/AppBar.tsx | a piece or project is open | Tap Cut List in the bottom bar | core/cutlist.ts | setMode | localStorage (mode) | none | same screen | reused |
| CAP-003 | Phone editor sheet with peek, half and full stops | ui/SheetHandle.tsx, ui/shell/EditorWork.tsx | width up to 760 px, Compose | Drag or tap the handle; arrow keys step | none | askSheet | none | pointer events, visualViewport | same screen | reused |
| CAP-004 | Back closes the open sheet or output card | ui/shell/useCardHistory.ts | phone, Compose, sheet or output open | System Back | none | none | none | history.pushState, popstate | route the hardware Back through one handler that also covers dialogs, menus, entered spaces and places | adapter |
| CAP-005 | Modal dialogs: close by ×, Esc or backdrop | ui/Dialog.tsx | a dialog is open | Tap × or outside; the wizard and guarded dialogs ask first | none | owner state | none | HTML dialog, showModal, cancel event | same screen; wire Back to the topmost dialog | adapter |
| CAP-006 | Undo and redo with the step named | ui/shell/AppBar.tsx | a step exists | Tap Undo or Redo; the step name is only in the button title | core/history.ts | undo, redo, undoProject, redoProject | none (memory) | title tooltip, Ctrl+Z, Ctrl+Y | same screen; the step name needs a visible place | reused |
| CAP-007 | Go up one level in the selection | ui/upLevel.ts, ui/shell/useEditorShortcuts.ts | something is selected | Esc, or Shift+Enter on a drawing cell; no button calls it | core/selectPath.ts | select, selectItem, exitEntered | none | keyboard only | needs an Up button and the hardware Back; the structure tree reaches a parent in more taps | gap |
| CAP-008 | Select every piece of the project | ui/shell/useEditorShortcuts.ts | a project is open | Ctrl or Cmd+A | core/selection.ts | selectAll | none | keyboard only | needs a Select all button; today Select on, then drag a box round everything | gap |
| CAP-009 | Delete and duplicate by key | ui/shell/useEditorShortcuts.ts | a project piece is selected | Delete, Backspace, Ctrl+D | core/project.ts | removeItem, deleteSelection, duplicateItem, duplicateSelection | projects | keyboard | same screen; buttons exist in ui/Project.tsx and ui/Selection.tsx | reused |
| CAP-010 | More menu | ui/shell/MoreMenu.tsx | none | Tap More; arrow keys, Home and End also move | none | setSettingsOpen, setMaterialOpen and dialog state | none | details element | same screen | reused |
| CAP-011 | Settings dialog of the piece or project | ui/Settings.tsx, ui/PieceSettings.tsx | editor open | More, then Settings; opens inside the sheet on phones | core/projectSettings.ts | setSettingsOpen | autosave | none | same screen | reused |
| CAP-012 | Drawer groups (choose what to change) | ui/DrawerGroups.tsx, store/useDrawerGroups.ts | feature flag, on by default | Tap a group in the row | none | setDrawerGroup | localStorage | none | same screen | reused |
| CAP-013 | Preview feature switches (catalog finder, new piece form) | ui/shell/MoreMenu.tsx, store/useCatalogFinder.ts, store/useNewWizard.ts | none | Toggle in More | none | device value | localStorage | none | same screen | reused |
| CAP-014 | Light and dark theme | ui/shell/MoreMenu.tsx, store/useTheme.ts | none | Tap the theme entry | none | useTheme | localStorage | none seen | same screen; status bar colour should follow | adapter |
| CAP-015 | Appearance: font size, gaps, paddings, colours | ui/Appearance.tsx, store/themeVars.ts | none | Tap − and +, pick colours, Reset | none | theme variables | localStorage | input type=color | same screen; colour picker in a WebView is unverified | unverified |
| CAP-016 | App language (English, Russian) | ui/shell/LanguageMenu.tsx, langInit.ts | none | Tap a language; the app reloads | none | writeLocal | localStorage | location.reload | same screen; save pending edits before the reload | reused |
| CAP-017 | Print language (Romanian, Russian, English) | ui/shell/LanguageMenu.tsx | none | Tap a language | core/ro.ts | setPrintLang | localStorage | lazy chunk | same screen | reused |
| CAP-018 | Information and guides, feature tree, licences | ui/Info.tsx, ui/info/features.ts | none | More, then Information; expand a domain | none | none | none | a target=_blank for licences (ui/Info.tsx:74) | in-app page for the licence file; the external-window path is unverified | adapter |
| CAP-019 | Gaps page: filter, rate, note, export and import marks | ui/Gaps.tsx | none | Filter, tap a mark, type a note, Export, Import, copy | core/gaps.ts | saveGapMark, saveGapMarks | gapMarks | a download, input type=file, clipboard, pagehide | file save and clipboard adapters; or hide this maker page in the app | adapter |
| CAP-020 | App update prompt | main.tsx, vite.config.ts | a new web build is deployed | Tap Update now | none | none | service worker cache | service worker, virtual:pwa-register | disable the service worker in the native build; updates come with the APK | adapter |
| CAP-021 | Refuse to run framed; loading and first-run states | main.tsx, ui/framed.ts, ui/App.tsx | none | none | none | none | none | window.top, a target=_blank | same screen; a Capacitor activity loads top level | reused |
| CAP-022 | Notices with Undo | ui/Notice.tsx, ui/undoNotice.ts | an action reports | Tap Undo or Dismiss | none | setNotice | none | none | same screen | reused |
| CAP-023 | Info tips | ui/controls.tsx | none | Tap the i button; hover opens it with a mouse | none | none | none | pointerenter for mouse only | same screen | reused |
| CAP-024 | Full text of cut button labels | ui/cutTitle.ts | a label is ellipsed | Hover or keyboard focus | none | none | none | title tooltip, pointerover | long press to show the text, or let labels wrap | gap |
| CAP-025 | First-run hints for the phone editor | ui/EditorHints.tsx | phone, first visit | Next, Skip, Start | none | none | localStorage | HTML dialog | same screen; the text names a control that does not exist, see Findings | reused |
| CAP-026 | Keep fields above the on-screen keyboard | ui/drawingTools.ts, ui/shell/EditorWork.tsx | a field is focused | Focus a field | none | none | none | visualViewport | depends on the activity's resize mode and edge-to-edge insets | unverified |
| CAP-027 | Safe-area padding | styles.css | notched screen | none | none | none | none | env(safe-area-inset-*) | insets in a WebView depend on the shell version | unverified |

### Projects page and saved work

| ID | Capability | Entry point | Preconditions | Actions | Business rules (core file) | State change (store action) | Persistence | Dependencies | Android equivalent | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-028 | List projects and single pieces; empty, loading and unreadable rows | ui/shell/ProjectsPage.tsx | none | Tap a row to open | core/projectValidate.ts, core/design.ts | openProject, load | projects, designs | IndexedDB | same screen | reused |
| CAP-029 | Create a project | ui/shell/ProjectsPage.tsx | none | Type a name | core/project.ts | openProject | projects | none | same screen | reused |
| CAP-030 | Start something new dialog | ui/Dialogs.tsx | none | Pick wizard, project, fill a wall, fill the room, room preset or a ready item | core/catalog/roomPresets.ts | load, openProject | designs, projects | none | same screen | reused |
| CAP-031 | Row menu: settings, duplicate, delete | ui/shell/ProjectsPage.tsx | a row | Tap the row's ⋯ on narrow screens | core/projectDoc.ts | copyDesign, copyProject, moveToRecentlyDeleted | designs, projects, recentlyDeleted | none | same screen | reused |
| CAP-032 | Recently deleted: restore, delete for good, 30-day purge | ui/shell/RecentlyDeleted.tsx | deleted items | Restore or Delete | none | restoreRecentlyDeleted, deleteForever, purgeRecentlyDeleted | recentlyDeleted | none | same screen | reused |
| CAP-033 | Autosave and save status | store/autosave.ts, ui/shell/SaveStatus.tsx | an edit | Automatic 400 ms after an edit | core/design.ts | dirtyAt, projectDirtyAt | designs, projects | IndexedDB, timers; no pagehide flush | call flushAutosave when the app pauses | adapter |
| CAP-034 | Reopen the last work at start | store/autosave.ts, persist/db.ts | earlier work | Automatic; a failed reopen is said and overwrites nothing | none | load, openProject | localStorage pointer | localStorage | same screen | reused |
| CAP-035 | Rename a piece or project in place | ui/shell/AppBar.tsx | open work | Tap the name | none | rename, updateProject | designs, projects | none | same screen | reused |
| CAP-036 | Project templates: save, create, rename, export, delete | ui/ProjectTemplates.tsx | a project to save | Save as project template; row actions | core/projectTemplate.ts | saveProjectTemplate, deleteProjectTemplate | projectTemplates | a download (ui/ProjectTemplates.tsx:334) | same screen; Export needs the file save adapter | adapter |
| CAP-037 | Project version history, also of deleted projects | ui/History.tsx, store/versions.ts | a project | Save a version, Restore, Delete | core/projectVersion.ts | saveVersionNow, restoreVersion | projectVersions | none | same screen | reused |
| CAP-038 | Edit history: jump to a step | ui/History.tsx | project edits | Tap a step | core/history.ts | jumpProject | none (memory) | none | same screen | reused |
| CAP-039 | Ask the browser to keep saved data | ui/SavedData.tsx, persist/backup.ts | none | Keep saved data | none | askPersist | settings | navigator.storage.persist, persisted, estimate | app storage is not evicted like browser storage, but the API's answer in a WebView is unverified; reword the texts | unverified |
| CAP-040 | Automatic backup to a folder | persist/backup.ts, ui/SavedData.tsx | folder access exists | Choose folder, Back up now, Restore | core/backup.ts | backup status | settings (folder handle) | showDirectoryPicker, writable file handles | absent in a WebView: use the Storage Access Framework folder tree through a plugin; until then the .zip path shows | adapter |
| CAP-041 | Back up to a .zip | ui/SavedData.tsx | none | Download a backup | core/backup.ts, core/zip.ts | backup status | settings | a download, blob URL | save or share the file natively | adapter |
| CAP-042 | Restore a .zip backup (adds copies only) | ui/SavedData.tsx | a backup file | Choose a file | core/backup.ts | restore plan | all design tables | input type=file (.zip) | system file chooser; the accept filter is unverified. This is also the route for moving browser data into the app | unverified |
| CAP-043 | Backup reminder | ui/SavedData.tsx, core/backupReminder.ts | days since the last backup | Back up or Later | core/backupReminder.ts | settings | settings | none | same screen; a local notification is optional | reused |
| CAP-044 | Clean up unused pictures | ui/shell/MoreMenu.tsx | unused pictures | Confirm | none | unusedImageIds, deleteImages | images | none | same screen | reused |

### Import, export and sharing

| ID | Capability | Entry point | Preconditions | Actions | Business rules (core file) | State change (store action) | Persistence | Dependencies | Android equivalent | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-045 | Import a design, project or template file | ui/shell/importFile.ts, ui/shell/MoreMenu.tsx, ui/shell/ProjectsPage.tsx | a .json file up to 20 MB | Choose a file | core/design.ts, core/projectValidate.ts | load, openProject | designs, projects, images, models | input type=file (.json) | system file chooser, filter unverified; add an open-with intent for files | unverified |
| CAP-046 | Export the project or design file (JSON) | ui/shell/MoreMenu.tsx, ui/shell/files.ts | open work | More, Files | core/design.ts | none | none | a download, blob URL | file save and share adapter | adapter |
| CAP-047 | Export the front view as SVG | ui/shell/files.ts | a piece without errors | More, Files | core/geometry.ts | none | none | a download | file save and share adapter | adapter |
| CAP-048 | Export a Fusion 360 script | ui/shell/MoreMenu.tsx | a piece without errors | More, Files | core/fusion.ts | none | none | a download (.py) | file save and share adapter | adapter |
| CAP-049 | Hand to a professional: review pack .zip | ui/ReviewPack.tsx | a project | Share or Save the .zip | core/reviewPack.ts, core/zip.ts | none | none | navigator.canShare, navigator.share, a download | native share sheet; without it the Share button is hidden | adapter |
| CAP-050 | Copy a design as a code or link | ui/ShareCode.tsx | open work | More, Copy code | core/shareCode.ts | none | none | navigator.clipboard, CompressionStream, location.origin (ui/appBase.ts:3) | native clipboard, and a fixed public base URL for the link | adapter |
| CAP-051 | Open a design from a pasted code | ui/ShareCode.tsx | a code | Open from code, paste | core/shareCode.ts | load, openProject | designs, projects | DecompressionStream | same screen | reused |
| CAP-052 | Open a design from an #open= link | ui/ShareCode.tsx:205-230 | a link | Follow the link, confirm | core/shareCode.ts | load, openProject | designs, projects | location.hash read once at start | App Links or intent filter plus an in-app event, as the running app ignores a new hash | adapter |
| CAP-053 | Open a shared item link (#share=) | ui/Share.tsx, ui/ShareDialogs.tsx | online, backend configured | Preview, then Open a copy | core/account.ts | useAccount opening | designs, projects | hashchange, network | App Links that set the hash | adapter |
| CAP-054 | Make, copy and stop a share link | ui/ShareDialogs.tsx, online/client.ts | signed in | Make link, Copy, Stop sharing | core/account.ts | createShare, stopShare | server | navigator.clipboard, navigator.onLine, location base | native clipboard and a fixed public base URL | adapter |

### Starting a piece

| ID | Capability | Entry point | Preconditions | Actions | Business rules (core file) | State change (store action) | Persistence | Dependencies | Android equivalent | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-055 | New-piece wizard with preview, suggestions, checks and a session draft | ui/Wizard.tsx, ui/WizardForm.tsx | none | Answer steps, Use defaults, Finish | core/wizard/engine.ts, core/wizard/suggest.ts | load, addPiece, setWizardDraft | designs, projects; the draft in memory only | none | same screen; the draft is lost if Android ends the process | reused |
| CAP-056 | Reopen a piece in the wizard | ui/Settings.tsx | made with the wizard | Open in wizard | core/wizard/registry.ts | replaceDesign, replaceItem | designs, projects | none | same screen | reused |
| CAP-057 | Fill a wall with a suggested mix | ui/WallFill.tsx | none | Type sizes, pick a mix, refine | core/wallfill.ts | openProject | projects | none | same screen | reused |
| CAP-058 | Fill the room, with island, peninsula and budget | ui/RoomFill.tsx | none, or a project with a room | Pick shape, walls and mix | core/roomfill.ts | openProject, fillRoom | projects | none | same screen | reused |
| CAP-059 | TV wall and room presets | ui/TvWalls.tsx, ui/Dialogs.tsx | none | Pick a preset | core/catalog/tvWalls.ts, core/catalog/roomPresets.ts | openProject | projects | none | same screen | reused |
| CAP-060 | Ready items: search, filter by room and type | ui/Catalog.tsx | none | Type, pick chips, tap an item | core/catalog/index.ts | load, addPiece | designs, projects | none | same screen | reused |

### Catalog

| ID | Capability | Entry point | Preconditions | Actions | Business rules (core file) | State change (store action) | Persistence | Dependencies | Android equivalent | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-061 | Catalog page: search, sources, groups, show more | ui/CatalogPage.tsx | none | Tap tabs, jump to a group, Open or Add | core/catalog/index.ts | load, addPiece | localStorage (grouping) | none | same screen | reused |
| CAP-062 | Catalog finder with tiles and filters | ui/CatalogPage.tsx, ui/catalogFinder.ts | preview flag on | Search, filter, open a family | core/catalog/index.ts | load, addPiece | localStorage | none | same screen | reused |
| CAP-063 | Safety-regulated items gate | ui/CatalogPage.tsx, ui/Catalog.tsx | regulated item | Tick I check it myself | core/catalog/types.ts | none | localStorage | none | same screen | reused |
| CAP-064 | Brands and saved pieces tabs | ui/CatalogPage.tsx | decor list or saved pieces | Tap a brand or a saved piece | core/catalog/brands/index.ts, core/catalog/decorBrands.ts | load, addPiece | designs, decors | none | same screen | reused |
| CAP-065 | Edit, reset or delete a template; variants | ui/CatalogPage.tsx, store/templatesStore.ts | a template | Edit fields, Move up or down, Edit design | core/template.ts, core/catalog/local.ts | editTemplateVariant, finishTemplateEdit, saveTemplate | templates | none | same screen | reused |
| CAP-066 | Save a piece to the catalog | ui/SaveToCatalog.tsx | a piece | Name, room, type, Save | core/catalog/custom.ts | saveTemplate | templates | none | same screen | reused |
| CAP-067 | Export and import templates | ui/CatalogPage.tsx:252, ui/CatalogPage.tsx:361 | own templates | Template files menu | core/template.ts | saveTemplate | templates | a download, input type=file | file save adapter; import uses the system chooser | adapter |
| CAP-068 | Template revisions: keep mine or take the new one | ui/TemplateRevision.tsx, ui/CatalogPage.tsx | shipped template changed | Keep mine, Replace | core/templateRevision.ts | keepTemplate, replaceItem | projects, templates | none | same screen | reused |
| CAP-069 | Kits: size and boards only, unlock | ui/KitPanel.tsx | a kit piece | Unlock all edits | core/kit.ts | unlockKit | designs, projects | none | same screen | reused |

### Piece editor

| ID | Capability | Entry point | Preconditions | Actions | Business rules (core file) | State change (store action) | Persistence | Dependencies | Android equivalent | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-070 | Select a space from the outside in | ui/Elevation.tsx | a piece is open | Tap; each tap goes one level smaller | core/selectPath.ts | tapPiece | none | none | same screen | reused |
| CAP-071 | Jump to the innermost space | ui/Elevation.tsx:405 | nested spaces | Ctrl or Cmd-click | core/selectPath.ts | tapPiece (deep) | none | modifier key | repeated taps, or the structure tree | reused |
| CAP-072 | Preview what the next tap selects | ui/Elevation.tsx:421, ui/StructureTree.tsx:157 | a hovering pointer | Hover | core/selectPath.ts | setHover | none | hover media query | no preview by touch; long press could show it | gap |
| CAP-073 | Enter a divided space and leave it | ui/Inspector.tsx, ui/Elevation.tsx:408 | a divided space | Edit inside this space, Exit; double-click with a mouse | core/selectPath.ts | enter, exitEntered | none | double-click is mouse only | same screen; buttons cover touch | reused |
| CAP-074 | Pin the drawer to a space; focus look | ui/Inspector.tsx | a space | Tap Pin, tap Focus | none | pin, unpin, cycleFocus | none | none | same screen | reused |
| CAP-075 | Structure tree | ui/StructureTree.tsx | a piece with spaces | Tap a row or its chevron; arrow keys | core/spaceTree.ts | select, setTreeOpen | none | none | same screen | reused |
| CAP-076 | Divide a space side by side or stacked | ui/Inspector.tsx, ui/Elevation.tsx | a space | Buttons, or the plus on the drawing | core/geometry.ts | updateSpace | designs, projects | none | same screen | reused |
| CAP-077 | Drag a divider on the drawing | ui/Elevation.tsx:1255 | a divided space | Drag; arrow keys step 10 mm; Alt skips snapping | core/snap.ts | updateSpace | designs, projects | pointer capture, touch-action on an SVG shape | same screen, but see the touch-scroll finding; part sizes can be typed instead | unverified |
| CAP-078 | Part sizes, count, direction, remove dividers | ui/Inspector.tsx, ui/SizeShareField.tsx | a divided space | Type mm or shares, step the count | core/clamp.ts | updateSpace, stepCount | designs, projects | none | same screen | reused |
| CAP-079 | Contents: shelves, drawers, hanging, empty | ui/Inspector.tsx, ui/Elevation.tsx | a space | Pick what goes here, step counts | core/cabinet.ts | updateSpace, stepCount | designs, projects | none | same screen | reused |
| CAP-080 | Quick counts card over the drawing and 3D | ui/CountStepper.tsx | a selection | Tap − or +; fold the card | core/counts.ts | stepCount | localStorage (folded) | none | same screen | reused |
| CAP-081 | Drawer options: heights, false front, sink trap notch | ui/Inspector.tsx | a drawer space | Toggles and mm fields | core/cabinet.ts | updateSpace | designs, projects | none | same screen | reused |
| CAP-082 | Fronts: doors, sliding, flap, hinge side, fitting note | ui/Editors.tsx | a space | Segmented picks and fields | core/sectionFronts.ts | updateSpace | designs, projects | none | same screen | reused |
| CAP-083 | Handles: kind, hole centres, position | ui/Inspector.tsx | doors or drawers | Pick and type | core/productTypes.ts | updateSpace | designs, projects | none | same screen | reused |
| CAP-084 | Appliance niche and closed panel infill | ui/Editors.tsx | a space | Toggle, type sizes, pick faces | core/infill.ts, core/twoFaced.ts | updateSpace | designs, projects | none | same screen | reused |
| CAP-085 | Apply a ready layout to a space | ui/Editors.tsx | a space | Pick a layout, confirm | core/catalog/presets.ts | updateSpace | designs, projects | none | same screen | reused |
| CAP-086 | Staggered rows | ui/Inspector.tsx | a grid of rows | Stagger, Randomize, set by hand | core/stagger.ts | updateSpace | designs, projects | none | same screen | reused |
| CAP-087 | Whole-piece size fields and yellow size tags | ui/PieceSize.tsx, ui/Elevation.tsx, ui/DimensionField.tsx | a piece | Tap a yellow size, type mm | core/pieceSize.ts, core/limits.ts | resizePiece, resizeItem | designs, projects | numeric keyboard | same screen | reused |
| CAP-088 | Cabinet construction: top, bottom, back, plinth, gaps, runners | ui/Inspector.tsx | a cabinet | Settings, Build | core/cabinet.ts | updateCabinet | designs, projects | none | same screen | reused |
| CAP-089 | Corner unit editor | ui/Inspector.tsx | a corner unit | Type, side, wings | core/corner.ts | updateCorner | designs, projects | none | same screen | reused |
| CAP-090 | Desk editor | ui/Inspector.tsx | a desk | Supports, unit width, overhang | core/desk.ts | updateDesk | designs, projects | none | same screen | reused |
| CAP-091 | Single front panel, loose panels and screwed joints | ui/Editors.tsx, ui/Inspector.tsx | a panel set | Add panel, size, placement, joints | core/panel.ts, core/panelset.ts | updatePanel, updatePanelSet, setLoosePanelBoard | designs, projects | none | same screen | reused |
| CAP-092 | Tables, benches, stools, chairs and beds | ui/Editors.tsx | a frame piece | Sizes, slats, back, legs, mattress | core/frame.ts | updateFrame | designs, projects | none | same screen | reused |
| CAP-093 | Rear view of a two-faced piece | ui/shell/EditorWork.tsx, ui/Elevation.tsx | open both sides | Front or Rear switch | core/rearView.ts | setRearOf | none | none | same screen | reused |
| CAP-094 | Piece variables and formulas | ui/Variables.tsx, store/designVariables.ts | a piece | Add, bind with ƒ, unbind | core/variables.ts | addDesignVariable, bindDesignTarget | designs | none | same screen | reused |
| CAP-095 | Problem pins and callouts on the drawing | ui/Elevation.tsx | a check names a space | Tap the pin | core/diagnosticCodes.ts | select, setTab | none | none | same screen | reused |
| CAP-096 | Warning limits (longest shelf, widest door) | ui/Editors.tsx | a piece | Type limits | core/rules.ts | updateParams | designs | none | same screen | reused |

### Boards, bands and prices of materials

| ID | Capability | Entry point | Preconditions | Actions | Business rules (core file) | State change (store action) | Persistence | Dependencies | Android equivalent | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-097 | Board list: size, grain, finish, maker, stock, kerf | ui/Dialogs.tsx | open work | Settings, Boards | core/materials.ts, core/boards.ts | addMaterial, updateMaterial, removeMaterial, setKerf | designs, projects | none | same screen | reused |
| CAP-098 | Board picture | ui/Dialogs.tsx:733 | a board | Add, turn, size or remove a picture | core/materialTypes.ts | updateMaterial | images | input type=file (image), canvas | system chooser; offer camera and gallery. In-WebView behaviour unverified | unverified |
| CAP-099 | Edge bands and tolerances | ui/BoardBand.tsx | a board | Type or pick from the band list | core/materials.ts | updateMaterial | designs, projects | none | same screen | reused |
| CAP-100 | Import decor and band lists (CSV) | ui/Dialogs.tsx:450, ui/Dialogs.tsx:513 | a CSV file | Choose a file, or remove the list | core/csv.ts | replaceDecors, replaceBands | decors, bands | input type=file (.csv) | system chooser; Android CSV types vary, so the filter is unverified | unverified |
| CAP-101 | Apply material to a part, item, group or project | ui/MaterialDialog.tsx | open work | Pick scope, parts and board, Apply | core/finish.ts, core/panelRoles.ts | applyMaterial, setPartMaterial, clearPartBoard | designs, projects | location.hash | same screen, inside the sheet | reused |
| CAP-102 | Pick a seller product and show its picture | ui/ProductPicker.tsx, online/SellerPicture.tsx | online pictures switched on | Search, Use this, Seller page | core/sellers/index.ts, core/sellers/choices.ts | updateMaterial, setHardwareProduct | images, localStorage | a target=_blank (ui/ProductPicker.tsx:238), cross-origin fetch | open the seller page in a Custom Tab; the seller's CORS answer to the app origin is unverified | adapter |

### Project: pieces

| ID | Capability | Entry point | Preconditions | Actions | Business rules (core file) | State change (store action) | Persistence | Dependencies | Android equivalent | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-103 | Project piece list and next or previous piece | ui/Project.tsx | a project | Tap a piece, Previous, Next | core/project.ts | selectItem | none | none | same screen | reused |
| CAP-104 | Add a piece from the list by tap | ui/PieceList.tsx, ui/Project.tsx:1571 | a project | Tap an item | core/placement.ts | addPiece, insertTemplate | projects | none | same screen | reused |
| CAP-105 | Drag a piece from the list onto the plan | ui/pieceDrag.ts | list open over the plan | Long press 300 ms, then drag | core/snap.ts | addPieceAt | projects | pointer events, contextmenu, non-passive touchmove | same screen; add haptic feedback | reused |
| CAP-106 | Drill into a project piece without leaving | ui/RoomDrawings.tsx, viewer/ViewerScene.tsx | a selected piece | Tap again | core/selectPath.ts | tapItem | none | none | same screen | reused |
| CAP-107 | Open a piece in the piece editor and return | ui/Project.tsx, ui/shell/AppBar.tsx | a selected piece | Open in the piece editor, back link | core/project.ts | editItem, backToProject | projects | none | same screen; Back should also return | adapter |
| CAP-108 | Piece menu: rename, replace, remove, update from saved | ui/Project.tsx:796, ui/Replace.tsx | a selected piece | Tap ⋯ | core/replace.ts, core/linked.ts | updateItem, replaceItem, removeItem | projects | none | same screen | reused |
| CAP-109 | Locks: position, size, turn, boards, construction, axis | ui/Project.tsx, ui/pieceLockHint.ts | a selected piece | Toggle | core/pieceLocks.ts, core/sizeLock.ts | setLocked, setSizeLocked, setTurnLocked, setAxisLocked, setBoardsLocked, setConstructionLocked | projects | none | same screen | reused |
| CAP-110 | Duplicate, turn 90° and mirror | ui/Project.tsx:1134 | a selected piece | Buttons; R, Shift+R, Ctrl+D | core/arrange.ts, core/origin.ts | duplicateItem, turnItem, mirrorItem | projects | keyboard optional | same screen | reused |
| CAP-111 | Linked copies and matching edits | ui/Project.tsx | a piece with copies | Linked copy, link or unlink | core/linked.ts | addLinkedCopy, linkIdentical, linkAll | projects | none | same screen | reused |
| CAP-112 | Merge and split pieces | ui/Project.tsx | matching neighbours | Merge, Split | core/merge.ts, core/split.ts | mergeItems, splitItem | projects | none | same screen | reused |
| CAP-113 | Exact position, gap and angle | ui/Project.tsx:525, ui/Project.tsx:1370 | a selected piece | Type mm or degrees | core/projectPlace.ts | moveItemTo, setGap, setRotation | projects | none | same screen | reused |
| CAP-114 | Placed on: floor, wall, on a piece, anywhere | ui/StandsOn.tsx, ui/Project.tsx | a selected piece | Pick, type the height | core/placement.ts, core/height.ts | setItemHeight, updateItem | projects | none | same screen | reused |
| CAP-115 | Connections and against the wall | ui/Project.tsx, ui/WallBehind.tsx | a selected piece | Toggle Connected, Against the wall | core/connections.ts, core/wallStop.ts | setConnected, setAgainstWall | projects | none | same screen; the hint text says Alt | reused |
| CAP-116 | Move to buttons and Move alone | ui/MoveTo.tsx, store/useMoveAlone.ts | a selected piece | Tap a side; Move alone replaces Alt | core/moveTo.ts | moveItemBy, moveSelectionBy | projects | none | same screen | reused |
| CAP-117 | Several pieces: Select mode and box | ui/RoomDrawings.tsx:436, viewer/ViewerScene.tsx | a project | Turn Select on, tap or drag a box; Shift or Ctrl-click with a mouse | core/selection.ts | setMultiSelect, toggleItem, selectItems | none | none | same screen | reused |
| CAP-118 | Selection card: align, distribute, turn, mirror, duplicate, delete | ui/Selection.tsx | two or more pieces | Buttons | core/align.ts, core/groupMove.ts | alignSelection, distributeSelection, turnSelectionBy, mirrorSelection, deleteSelection | projects | none | same screen | reused |
| CAP-119 | Named groups and group size | ui/Selection.tsx | two or more pieces | Group, rename, Ungroup, type a size | core/groupSize.ts | groupSelection, renameGroup, ungroup, resizeGroup | projects | none | same screen | reused |
| CAP-120 | Common top and bottom, shared sides | ui/Selection.tsx | pieces side by side | Toggle | core/common.ts, core/shared.ts | setCommon, setShared | projects | none | same screen | reused |
| CAP-121 | Hang on a wall rail | ui/Selection.tsx | two or more pieces | Hang on wall rail, Stand on floor | core/wallHung.ts, core/wallRails.ts | setWallHung | projects | none | same screen | reused |
| CAP-122 | Clearance zones: chair, service, assembly | ui/Clearances.tsx | a project | Toggle in Options, type depths | core/clearance.ts, core/envelopes.ts | updateItem | projects | title text on zones | same screen; the zone names are title only | reused |
| CAP-123 | Problem banner with repairs | ui/ProblemBanner.tsx | a tapped problem | Pick a repair, Apply | core/repairs.ts | transact | projects | none | same screen | reused |
| CAP-124 | Style suggestions and finishes | ui/History.tsx | a project piece | Suggest a style, Apply | core/styles.ts, core/finish.ts | applyStyle, applyFinish | projects | none | same screen | reused |

### Project: run parts and shared settings

| ID | Capability | Entry point | Preconditions | Actions | Business rules (core file) | State change (store action) | Persistence | Dependencies | Android equivalent | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-125 | Run parts: worktops, plinths, fillers | ui/Project.tsx:1724 | units in a run | Suggest, keep up to date, remove | core/projectRuns.ts, core/projectWorktops.ts | suggestRunParts, removeRunPart, setRunSettings | projects | none | same screen | reused |
| CAP-126 | Asked-for worktops and trims | ui/RunRequests.tsx | matching units | Tick pieces, type overhang or height | core/projectRuns.ts | setRunRequest, removeRunRequest | projects | none | same screen | reused |
| CAP-127 | Draw a moulding profile | ui/RunRequests.tsx:183 | a trim | Tap to add points, or type them | core/projectProfiles.ts | setRunRequest | projects | pointerdown, touch-action | same screen | reused |
| CAP-128 | Worktop joint, edge profile, sinks and hobs | ui/RunRequests.tsx | a worktop | Pick and type | core/projectWorktops.ts | setWorktopJoint, setWorktopEdge, setSink, setHob | projects | none | same screen | reused |
| CAP-129 | Handles for a whole run | ui/RunRequests.tsx | a run | Pick a handle | core/projectRuns.ts | setRunHandle, removeRunHandle | projects | none | same screen | reused |
| CAP-130 | Project settings: handle, fronts, plinth, wall rail | ui/ProjectSettings.tsx | a project | Pick, or follow the project per piece | core/projectSettings.ts | setProjectSetting, followProject | projects | none | same screen | reused |
| CAP-131 | Project variables and value sets | ui/Variables.tsx | a project | Add, bind, add a set, save as project | core/variables.ts, core/sets.ts | addVariable, bindTarget, addVariableSet | projects | none | same screen | reused |
| CAP-132 | Definition lists | ui/DefinitionLists.tsx | a project | Add list, set values, link a piece | core/defLists.ts, core/listValues.ts | addDefinitionList, linkToList, setListOverride | projects | none | same screen | reused |
| CAP-133 | Compatibility rules list | ui/CompatRules.tsx | a project | Read | core/compat.ts | none | none | none | same screen | reused |

### Plan and front view of the room

| ID | Capability | Entry point | Preconditions | Actions | Business rules (core file) | State change (store action) | Persistence | Dependencies | Android equivalent | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-134 | Drag a piece on the plan with snapping | ui/RoomDrawings.tsx:589 | a project | Drag; second finger cancels; Snap toggle replaces Alt | core/snap.ts, core/projectMove.ts | dropItemAt, moveSelectionBy | projects | pointer events, non-passive touchmove | same screen | reused |
| CAP-135 | Zoom and pan the plan or a front drawing | ui/RoomDrawings.tsx, ui/Elevation.tsx | none | No action exists: the drawing is always fitted | none | none | none | no wheel, pinch or viewBox change in src/ui | needs pinch zoom, pan and fit | gap |
| CAP-136 | Nudge a piece by 10 or 100 mm | ui/RoomDrawings.tsx:581, ui/Models3D.tsx:644 | a focused piece | Arrow keys, Shift for 100 mm | core/projectMove.ts | moveItemBy, dropModel | projects | keyboard only | needs nudge buttons; the typed From left and From back fields reach the same place | gap |
| CAP-137 | Turn handle to any angle | ui/RoomDrawings.tsx:845, ui/RoomDrawingParts.tsx | an unlocked single piece | Drag the round handle; snaps to quarter turns | core/origin.ts | setRotation | projects | pointer events | same screen | reused |
| CAP-138 | Turn by 1° or in 15° steps | ui/RoomDrawings.tsx:574, ui/RoomDrawings.tsx:859 | a selected piece | [ and ] keys; Shift while turning | core/origin.ts | setRotation | projects | keyboard only | needs step buttons; Exact angle can be typed | gap |
| CAP-139 | Cycle through stacked pieces | ui/RoomDrawings.tsx:627 | pieces above one another | Tap the same spot again | core/selection.ts | selectItem | none | none | same screen | reused |
| CAP-140 | Plan tools: Fronts, Select, Snap, Move alone, Clearances | ui/RoomDrawings.tsx:355, ui/ViewOptions.tsx | a project | Buttons, the rest under Options on phones | none | setShowFronts, setMultiSelect | localStorage (snap) | none | same screen | reused |
| CAP-141 | Drag a wall unit up or down in the front view | ui/RoomDrawings.tsx:1138 | a selected wall unit | Drag; snaps to lines | core/height.ts, core/snap.ts | setItemHeight | projects | pointer capture; no touchmove guard and no touch-action | the page may scroll and cancel the drag; add the plan's guard. The height can be typed | unverified |
| CAP-142 | Room front view: select and drill | ui/RoomDrawings.tsx:1059 | a project with pieces | Tap | core/selectPath.ts | selectItem, tapItem | none | none | same screen | reused |

### Room

| ID | Capability | Entry point | Preconditions | Actions | Business rules (core file) | State change (store action) | Persistence | Dependencies | Android equivalent | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-143 | Ready room shapes and room height | ui/Project.tsx:1843 | a project | Pick a shape, type sizes | core/room.ts | setRoom | projects | none | same screen | reused |
| CAP-144 | Draw the room by tapping corners | ui/Project.tsx:1486, ui/RoomDrawings.tsx | a project | Tap corners, Close the room | core/outline.ts, core/room.ts | startDrawRoom, addRoomCorner, finishDrawRoom | projects | hover shows the next line only with a mouse | same screen | reused |
| CAP-145 | Type the walls one by one | ui/RoomWalls.tsx:45 | a project | Length and turn per wall | core/roomWalls.ts | setRoomFromWalls | projects | none | same screen | reused |
| CAP-146 | Edit a wall: move, split, join | ui/RoomWalls.tsx:156, ui/RoomDrawingParts.tsx:254 | a room | Fields and buttons, or drag the wall handle on the plan | core/roomEdit.ts | selectRoomWall, editRoomWall | projects | pointer events on SVG; the plan's touchmove guard skips this handle | fields work by touch; the handle drag is unverified | unverified |
| CAP-147 | Doors, windows, obstacles, pipes and outlets | ui/RoomFeatures.tsx | a room | Add, pick a wall, type sizes | core/roomOpenings.ts | setRoom | projects | none | same screen | reused |
| CAP-148 | Outlet distance rules | ui/OutletDistances.tsx | a room | Type a distance | core/room.ts | setRoom | projects | none | same screen | reused |
| CAP-149 | Floor background colour or picture | ui/RoomSurfaces.tsx:202 | a room | Pick a colour or add a picture | core/roomFloor.ts, core/roomSurfaces.ts | setRoom | projects, images | input type=file (image), input type=color | system chooser with camera; unverified | unverified |
| CAP-150 | Wall background colour or picture | ui/WallBackground.tsx | a room | Pick a colour, add a picture, Fill wall | core/wallPicture.ts | setRoom | projects, images | input type=file (image) | system chooser with camera; unverified | unverified |
| CAP-151 | Straighten a wall photo | ui/StraightenPhoto.tsx | a wall photo | Drag four corners; arrow keys | core/wallPicture.ts | setRoom | projects | pointer events, touch-action none | same screen | reused |
| CAP-152 | Plan picture to trace, with scale | ui/RoomSurfaces.tsx:300 | a project | Add a picture, tap two points, type the length | core/planPicture.ts | startScalePlan, addScalePoint | projects, images | input type=file (image) | system chooser with camera; unverified | unverified |
| CAP-153 | Import a room from a 3D scan | ui/Project.tsx:2009, persist/gltfRoom.ts | a .glb file | Choose a file, confirm | core/roomScan.ts, core/roomScanFrame.ts | setRoom | projects, images | input type=file (.glb) | system chooser; the .glb filter is unverified | unverified |

### 3D view

| ID | Capability | Entry point | Preconditions | Actions | Business rules (core file) | State change (store action) | Persistence | Dependencies | Android equivalent | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-154 | 3D view with orbit, pan and zoom | viewer/Viewer3D.tsx, ui/shell/ViewerSlot.tsx | WebGL | One finger turns, two fingers zoom and pan | core/projectModel.ts | requestFit | none | WebGL, touch-action none | same screen; speed on real devices is unverified | unverified |
| CAP-155 | Loading, no-WebGL and failed 3D states | ui/shell/ViewerSlot.tsx | none | none | none | none | none | WebGL check, error boundary | same screen; the text says this browser | reused |
| CAP-156 | Turn, tilt and zoom buttons | viewer/Viewer3D.tsx:570 | 3D open | Tap ⟳, then arrows | none | turnView | none | none | same screen | reused |
| CAP-157 | Select and drill in 3D | viewer/ViewerScene.tsx | 3D open | Tap | core/selectPath.ts | tapItem, tapPiece | none | none | same screen | reused |
| CAP-158 | Exploded view and why a joint is where it is | viewer/ExplodedWhy.tsx, ui/shell/EditorWork.tsx | 3D open | Options, Exploded 3D | core/explode.ts | setExploded | none | none | same screen | reused |
| CAP-159 | View tools: Reset, Room, Solid walls, Fronts, Clearances | ui/shell/EditorWork.tsx, viewer/Viewer3D.tsx | 3D open | Buttons or Options | none | requestFit, setShowFronts | localStorage | none | same screen | reused |
| CAP-160 | Move and turn pieces in 3D, change a wall unit's height | viewer/pieceDrag.ts, viewer/heightDrag.ts, viewer/Viewer3D.tsx | Move on | Drag; second finger cancels | core/drag3d.ts, core/snap.ts | dropItemAt, turnItem, setItemHeight | projects | pointer events | same screen | reused |
| CAP-161 | Drop a catalog item into 3D | viewer/catalogDrop.tsx, ui/pieceDrag.ts | list open | Long press, drag to the floor | core/drag3d.ts | addPieceAt | projects | pointer events | same screen | reused |
| CAP-162 | Move walls in 3D | viewer/wallDrag.ts | a room, Move walls on | Drag a wall | core/roomEdit.ts | editRoomWall | projects | pointer events | same screen | reused |
| CAP-163 | Fit a wall picture in 3D | viewer/wallPictureDrag.ts | a wall picture | Adjust wall picture, drag | core/wallPicture.ts | setRoom | projects | pointer events | same screen | reused |
| CAP-164 | See it in AR at full size | viewer/AR.tsx, viewer/ViewerScene.tsx:150 | WebXR immersive-ar | View in AR; place, turn, nudge, corner, sizes, wall gap | viewer/arPlace.ts (not in core) | none | none | navigator.xr, hit-test, dom-overlay | no WebXR in a WebView, so the button never shows: export a GLB to Scene Viewer, or build an ARCore screen | adapter |
| CAP-165 | Rendered picture (path tracing) | ui/RenderDialog.tsx, viewer/pathtrace.ts | WebGL 2 or WebGPU | Render, Cancel, Save PNG | none | setRenderOpen, setLastRender | none | navigator.gpu, WebGL 2, a download | save through the file adapter; speed, heat and WebGPU are unverified | adapter |

### Imported 3D models

| ID | Capability | Entry point | Preconditions | Actions | Business rules (core file) | State change (store action) | Persistence | Dependencies | Android equivalent | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-166 | Import and manage my 3D models | ui/Models3D.tsx:359, persist/models.ts | a .glb or .gltf file | Import, add, Delete | core/model3d.ts | saveModel, deleteModelIfUnused | models | input type=file (.glb, .gltf) | system chooser; the accept filter is unverified | unverified |
| CAP-167 | Size, turn, front side and placement of a model | ui/Models3D.tsx:70 | a selected model | Fields, Keep proportions, Reset | core/modelPlace.ts | updateProject, turnModel | projects | none | same screen | reused |
| CAP-168 | Drag a model on the plan | ui/Models3D.tsx:617 | a model on the plan | Drag; Alt skips snapping | core/modelPlace.ts | dropModel | projects | pointer capture; own drag state not seen by the plan's touchmove guard | the page may scroll during the drag; positions can be typed | unverified |
| CAP-169 | Resize a model by handles in 3D | viewer/modelResize.ts | Move on, a selected model | Drag a handle | core/modelPlace.ts | updateProject | projects | pointer events | same screen | reused |
| CAP-170 | Mesh editor | ui/MeshEditDialog.tsx, viewer/meshEditScene.ts | a stored model | Pick a node, edit, hide, delete, recolour, download | core/meshEdit.ts | none (own session) | none | WebGL, a download (ui/MeshEditDialog.tsx:187) | same screen; Download needs the file save adapter | adapter |

### Cut list and other outputs

| ID | Capability | Entry point | Preconditions | Actions | Business rules (core file) | State change (store action) | Persistence | Dependencies | Android equivalent | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-171 | Parts list with edge marks | ui/Output.tsx | a buildable piece | Read; tapping a row focuses it and marks its panels | core/cutlist.ts | setHighlight | none | hover, focus, title on edge marks | same screen; tap highlight relies on row focus | reused |
| CAP-172 | Cut sizes on the drawing (Parts lens) | ui/Elevation.tsx, ui/drawingTools.ts | phone, Parts output open | Open Parts over the drawing | core/cutlist.ts | setTab | none | none | same screen | reused |
| CAP-173 | I own some of these parts | ui/Output.tsx | a project or piece | Type the count | core/owned.ts | setOwnedParts | designs, projects | none | same screen | reused |
| CAP-174 | Download the parts CSV | ui/Output.tsx:193 | no errors | Tap Download CSV | core/csv.ts | none | none | a download | file save and share adapter | adapter |
| CAP-175 | Regency order file (.xlsx) | ui/Output.tsx:215 | no errors | Tap the order button | core/regencyOrder.ts, core/xlsx.ts | none | none | a download | file save and share adapter | adapter |
| CAP-176 | Print the cutting sheet | ui/PrintSheet.tsx, ui/shell/PrintHost.tsx | no errors | Tap Print | core/ro.ts | setPrinting, printWith | none | window.print, afterprint, document.fonts | Android PrintManager from the WebView, or a PDF to share | adapter |
| CAP-177 | Print the client sheet | ui/PrintClient.tsx, ui/Output.tsx:249 | a buildable piece or project | Tap Client sheet | core/projectEstimate.ts | printWith | none | window.print, afterprint | native print or PDF | adapter |
| CAP-178 | Sheet layout, buy list and leftovers | ui/Sheets.tsx, ui/useNesting.ts | parts | Tap a part, or pick it in the list; layouts update alone | core/nesting/fromDesign.ts | setHighlight | none | module Worker (packages/nesting/src/client.ts:9) | same screen; a module worker from the app origin is unverified | unverified |
| CAP-179 | Highlight a part by hovering a sheet | ui/Sheets.tsx:534 | a hovering pointer | Hover | core/nesting/fromDesign.ts | setHighlight | none | mouseenter | tapping the part does the same | reused |
| CAP-180 | Hardware schedule and product picks | ui/HardwareProduct.tsx, ui/Output.tsx | hardware in the piece | Choose a product | core/shopping.ts, core/sellers/choices.ts | setHardwareProduct, setHardwareProductIn | designs, projects | none | same screen | reused |
| CAP-181 | Fasteners per joint type | ui/Fasteners.tsx, store/fastenerStore.ts | joints | Pick a fastener | core/fasteners.ts | saveFastener, deleteFastener | settings | none | same screen | reused |
| CAP-182 | Assembly steps: show, reorder, rename, merge | ui/Assembly.tsx | a buildable piece | Buttons per step | core/assembly.ts | setAssembly | designs, projects | none | same screen | reused |
| CAP-183 | Print assembly steps with pictures | ui/Assembly.tsx, viewer/renderBridge.ts | a buildable piece | Tap Print assembly steps | core/assembly.ts | printWith | none | window.print, WebGL canvas capture | native print or PDF | adapter |
| CAP-184 | Checks list with jump to the problem | ui/Output.tsx, ui/shell/checkCounts.ts | open work | Tap a check | core/rules.ts, core/repairs.ts | useProblem | none | none | same screen | reused |
| CAP-185 | Shopping list and seller choice | ui/Shopping.tsx, ui/SellerLinks.tsx | open work | Pick a seller, add products, set quantities | core/shopping.ts | addSellerItem, setSellerItemQuantity | designs, projects | external links | same screen; seller pages in a Custom Tab | adapter |
| CAP-186 | Prices, currency and estimate chip | ui/Shopping.tsx, ui/shell/EstimateChip.tsx, store/priceStore.ts | open work | Type prices; tap the chip | core/prices.ts, core/projectEstimate.ts | savePrice, savePrices | prices | decimal keyboard | same screen | reused |
| CAP-187 | Shopping CSV, price list export and import | ui/Shopping.tsx:258, ui/Shopping.tsx:320 | a list | Download, Export, Import | core/csv.ts, core/prices.ts | savePrices | prices | a download, input type=file (.csv) | file save adapter; import through the system chooser | adapter |
| CAP-188 | Print the shopping list | ui/Shopping.tsx:157 | no errors | Tap Print | core/shopping.ts, core/escapeHtml.ts | none | none | window.open, document.write, window.print | render through the same native print path as the other sheets | adapter |
| CAP-189 | Standalone cut list optimizer | ui/Optimizer.tsx | none | Type parts and a board | core/optimizer.ts | device value | localStorage | module Worker | same screen; the worker is unverified | unverified |

### Account and online

| ID | Capability | Entry point | Preconditions | Actions | Business rules (core file) | State change (store action) | Persistence | Dependencies | Android equivalent | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-190 | Create an account and sign in by email | ui/AccountDialog.tsx, online/supabase.ts | backend configured, online | Type email and password | core/account.ts | createAccount, signInWithPassword | accountLinks, localStorage session | network, localStorage | same screen; autofill is unverified | reused |
| CAP-191 | Continue with Google | ui/AccountDialog.tsx, online/supabase.ts:98 | backend configured, online | Tap the button | none | continueWithGoogle | session | full-page OAuth redirect to location.origin | Custom Tab plus a deep link back and a code exchange; Google refuses embedded WebViews | adapter |
| CAP-192 | Password reset by email link | ui/AccountDialog.tsx, online/supabase.ts | an account | Send the link, open it, type a new password | none | sendReset, saveNewPassword | session | redirect URL from location, #reset-password | App Links, or finish the reset on the website | adapter |
| CAP-193 | Automatic sync, conflicts and account badges | online/client.ts, ui/Account.tsx | signed in | Sync now, Keep on this device only | core/sync.ts | syncNow, setDeviceOnly | accountLinks | navigator.onLine, online event | same screen; confirm onLine in the WebView, or use the Network plugin | unverified |
| CAP-194 | Account-only items, shared links list and account Trash | ui/Account.tsx:170, ui/AccountDialog.tsx:470 | signed in | Open an item, Stop sharing, Restore | core/account.ts | stopShare, restore | server | network | same screen | reused |
| CAP-195 | Several accounts, sign out, delete the account | ui/AccountDialog.tsx, store/accountActions.ts | signed in | Switch, Sign out, Delete my account | none | switchTo, signOut, deleteMyAccount | accountLinks, local copies | network | same screen | reused |
| CAP-196 | Export my account data | store/accountActions.ts:159 | signed in | Export my data | core/zip.ts | exportMyData | none | a download | file save and share adapter | adapter |
| CAP-197 | Privacy notice | ui/AccountDialog.tsx:657 | none | Read | none | none | none | none | same screen; the wording says browser storage | reused |
| CAP-198 | Assistant: ask, preview the change, apply or discard | ui/Assistant.tsx, store/assistantRun.ts, store/assistantActions.ts | signed in, online, consent given | Type a request, Apply, Discard | core/assistant.ts | previewPlan, applyPlan | designs, projects | network, CORS | the server allows one web origin only (supabase/functions/assistant/index.ts:20): add the app origin | adapter |

## Result after the work (2026-12-25)

The 64 rows below are those that were not simply reused. "Checked" means a script or test here ran it: in
Chromium with a stand-in for the phone, or on simulated Android. **Nothing was run on a real phone**, so none is verified
on a device yet.

| Result | Rows |
| --- | --- |
| Built and checked here | 15 |
| Built, not checked in the app | 45 |
| Blocked by something outside this repository or by Android | 4 |
| Missing | 0 |
| Reused: the same code as the web app, not tried one by one in the app | 134 |

| ID | Capability | Result | How, or why not |
| --- | --- | --- | --- |
| CAP-004 | Back closes the open sheet or output card | Checked | find-it: back |
| CAP-005 | Modal dialogs: close by ×, Esc or backdrop | Checked | find-it: back |
| CAP-007 | Go up one level in the selection | Checked | **Up one level** in the bar and the tools |
| CAP-008 | Select every piece of the project | Checked | **Select all pieces** in the tools; find-it: project |
| CAP-014 | Light and dark theme | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-015 | Appearance: font size, gaps, paddings, colours | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-018 | Information and guides, feature tree, licences | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-019 | Gaps page: filter, rate, note, export and import marks | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-020 | App update prompt | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-024 | Full text of cut button labels | Checked | A held label shows in a bubble; find-it: view |
| CAP-026 | Keep fields above the on-screen keyboard | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-027 | Safe-area padding | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-033 | Autosave and save status | Checked | find-it: life; saved when the app is left |
| CAP-036 | Project templates: save, create, rename, export, delete | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-039 | Ask the browser to keep saved data | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-040 | Automatic backup to a folder | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-041 | Back up to a .zip | Checked | `.zip` offered beside the folder; tests/backup-safety-copy |
| CAP-042 | Restore a .zip backup (adds copies only) | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-045 | Import a design, project or template file | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-046 | Export the project or design file (JSON) | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-047 | Export the front view as SVG | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-048 | Export a Fusion 360 script | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-049 | Hand to a professional: review pack .zip | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-050 | Copy a design as a code or link | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-052 | Open a design from an #open= link | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-053 | Open a shared item link (#share=) | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-054 | Make, copy and stop a share link | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-067 | Export and import templates | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-072 | Preview what the next tap selects | Checked | **What is here** on a long press; find-it: view, room |
| CAP-077 | Drag a divider on the drawing | Checked | find-it: divider |
| CAP-098 | Board picture | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-100 | Import decor and band lists (CSV) | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-102 | Pick a seller product and show its picture | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-107 | Open a piece in the piece editor and return | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-135 | Zoom and pan the plan or a front drawing | Checked | Pinch, pan and buttons; find-it: view, project, room |
| CAP-136 | Nudge a piece by 10 or 100 mm | Checked | Arrows with a step of 1, 10 or 100 mm; find-it: project |
| CAP-138 | Turn by 1° or in 15° steps | Checked | Turn buttons, 1°, 15° or 90°; find-it: project |
| CAP-141 | Drag a wall unit up or down in the front view | Checked | find-it: room |
| CAP-146 | Edit a wall: move, split, join | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-149 | Floor background colour or picture | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-150 | Wall background colour or picture | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-152 | Plan picture to trace, with scale | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-153 | Import a room from a 3D scan | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-154 | 3D view with orbit, pan and zoom | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-164 | See it in AR at full size | Blocked | Handed to the web app: a WebView has no AR (G-744) |
| CAP-165 | Rendered picture (path tracing) | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-166 | Import and manage my 3D models | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-168 | Drag a model on the plan | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-170 | Mesh editor | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-174 | Download the parts CSV | Checked | find-it: files; Android side in DeviceTest |
| CAP-175 | Regency order file (.xlsx) | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-176 | Print the cutting sheet | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-177 | Print the client sheet | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-178 | Sheet layout, buy list and leftovers | Checked | find-it: sheets |
| CAP-183 | Print assembly steps with pictures | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-185 | Shopping list and seller choice | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-187 | Shopping CSV, price list export and import | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-188 | Print the shopping list | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-189 | Standalone cut list optimizer | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-191 | Continue with Google | Blocked | Built; needs the app’s address in Supabase (G-747) |
| CAP-192 | Password reset by email link | Blocked | Built and tested in the app; needs the app’s address in Supabase (G-747) |
| CAP-193 | Automatic sync, conflicts and account badges | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-196 | Export my account data | Not checked | Adapter or web code is in place; to be tried on a phone (G-748) |
| CAP-198 | Assistant: ask, preview the change, apply or discard | Blocked | Built; the live function must be deployed to accept the app (G-747) |

## Findings (before the work)

### 1. Capabilities with no touch route on a phone

1. **Go up one level** (CAP-007). `ui/upLevel.ts:10` is called only by the Esc key
   (`ui/shell/useEditorShortcuts.ts:102`); Shift+Enter is the other route (`ui/Elevation.tsx:492`). The structure tree
   can select a parent, in more taps.
2. **Select all pieces** (CAP-008). Only Ctrl or Cmd+A (`ui/shell/useEditorShortcuts.ts:87-91`). Substitute: Select
   on, then a box round everything.
3. **Zoom and pan in the plan, the room front view and the piece drawing** (CAP-135). A search of `src/ui` finds no
   wheel, pinch or view-box change; the drawings are always fitted (`ui/RoomDrawings.tsx`, `ui/Elevation.tsx`). The
   browser's page zoom is the only help today, and a WebView has it off unless the shell turns it on.
4. **Preview of the next selection** (CAP-072). Mouse hover only: `ui/Elevation.tsx:108`, `ui/Elevation.tsx:421`,
   `ui/StructureTree.tsx:42`, `ui/StructureTree.tsx:157`.
5. **Nudge by 10 or 100 mm** (CAP-136). Arrow keys only: `ui/RoomDrawings.tsx:581`, `ui/Models3D.tsx:644`.
   Substitute: typed From left and From back.
6. **Turn by 1° or in 15° steps** (CAP-138). Keys only: `ui/RoomDrawings.tsx:574`, `ui/RoomDrawings.tsx:859`.
   Substitute: Exact angle.
7. **Full text of a cut button label** (CAP-024). Set as a `title` on hover or focus: `ui/cutTitle.ts`. Other text that
   exists only as a `title` has the same problem, for example the undo step name (`ui/shell/AppBar.tsx:216`) and the
   clearance zone names (`ui/Clearances.tsx:230`).

These mouse or keyboard shortcuts do have a touch route, so they are not gaps: Ctrl-click to the innermost space
(CAP-071, repeated taps), double-click to enter a space (the Edit inside this space button), Alt (the Snap and Move
alone toggles), Shift-click (Select), Delete and Ctrl+D (buttons), and hovering a sheet (CAP-179, tap the part).

AR (CAP-164) has touch controls, but its button is shown only when WebXR exists (`viewer/AR.tsx:205`,
`viewer/ViewerScene.tsx:197`), so it is unreachable in a WebView. It is counted as adapter.

### 2. Browser APIs that need an adapter or a device check

| API | Where, before the platform layer | Need |
| --- | --- | --- |
| `<a download>` with a blob URL | `ui/shell/files.ts:5`, `ui/ReviewPack.tsx:15`, `ui/SavedData.tsx:260`, `ui/CatalogPage.tsx:252`, `ui/MeshEditDialog.tsx:187`, `ui/RenderDialog.tsx:111`, `ui/ProjectTemplates.tsx:334`, `store/accountActions.ts:163`. Callers of `download()`: `ui/Output.tsx:196`, `ui/Output.tsx:221`, `ui/Shopping.tsx:258`, `ui/Shopping.tsx:320`, `ui/Gaps.tsx:158`, `ui/shell/MoreMenu.tsx:252`, `ui/shell/MoreMenu.tsx:283`, `ui/shell/MoreMenu.tsx:314`, `ui/shell/files.ts:90` | One save-or-share function for all of them. Seven places built their own link |
| `window.print`, `afterprint` | `ui/shell/PrintHost.tsx:18`, `ui/shell/PrintHost.tsx:27`, `ui/Shopping.tsx:193` | Android print service, or a PDF |
| `window.open` with `document.write` | `ui/Shopping.tsx:157` | Use the same print path as the other sheets |
| `showDirectoryPicker` | `persist/backup.ts:54`, `persist/backup.ts:119`, `persist/backup.ts:195`, `persist/backup.ts:560` | Storage Access Framework, or keep the .zip path |
| `navigator.storage` persist, persisted, estimate | `persist/backup.ts:84-100` | Check the answers in the WebView; change the texts |
| `navigator.share`, `navigator.canShare` | `ui/ReviewPack.tsx:79`, `ui/ReviewPack.tsx:104` | Native share sheet |
| Clipboard write | `ui/ShareCode.tsx:15`, `ui/ShareDialogs.tsx:79`, `ui/Gaps.tsx:208` | Native clipboard |
| `navigator.xr` | `viewer/AR.tsx:205` | Scene Viewer or ARCore |
| Service worker | `main.tsx:60`, `vite.config.ts` | Turn off in the native build |
| Links built from the page address | `ui/appBase.ts:3`, `online/client.ts:66` | A fixed public address for shared links |
| OAuth and reset redirects | `online/supabase.ts:98-110`, `store/accountActions.ts:31-52` | Custom Tab and deep link |
| Links read from the hash | `ui/ShareCode.tsx:211`, `ui/Share.tsx:28` | App Links that reach the running app |
| `target=_blank` | `ui/Info.tsx:74`, `ui/Editors.tsx:406`, `ui/ProductPicker.tsx:238` (`main.tsx:39` only when framed) | Custom Tab; the licence file inside the app |
| Back button | `ui/shell/useCardHistory.ts:65`, `ui/Dialog.tsx` | One Back handler. Whether a WebView closes an open HTML dialog on Back is unverified |
| App going to the background | `store/autosave.ts:93`, `ui/Gaps.tsx:110` | Call `flushAutosave` on pause |
| `<input type=file>` | `ui/Models3D.tsx:458`, `ui/RoomSurfaces.tsx:276`, `ui/RoomSurfaces.tsx:331`, `ui/Shopping.tsx:330`, `ui/Gaps.tsx:296`, `ui/Project.tsx:2009`, `ui/Dialogs.tsx:450`, `ui/Dialogs.tsx:513`, `ui/Dialogs.tsx:764`, `ui/shell/ProjectsPage.tsx:341`, `ui/shell/MoreMenu.tsx:349`, `ui/SavedData.tsx:314`, `ui/CatalogPage.tsx:361`, `ui/WallBackground.tsx:141` | Capacitor should open the system chooser; check the .glb, .json, .csv and .zip filters |
| `navigator.onLine` | `ui/Account.tsx:13`, `ui/ShareDialogs.tsx:158`, `online/client.ts:361`, `online/client.ts:652`, `store/accountActions.ts:46` | Check in the WebView, or use the network plugin |
| `visualViewport` and safe-area insets | `ui/drawingTools.ts:105-111`, `styles.css:5127` | Check with the chosen keyboard resize mode |
| Module worker | `packages/nesting/src/client.ts:9` | Check that it loads from the app origin |
| WebGPU and WebGL 2 | `shared/renderSupport.ts:35-41` | Check speed and support on devices |

`localStorage`, IndexedDB, `location.reload` and `CompressionStream` are expected to work as they are.

### 3. Defects and risks noticed

Seen in the code:

1. **The hints and help promise an Up control that does not exist.** `ui/EditorHints.tsx:35` says "Up one level in the
   sheet goes back"; no such button is in `src/ui`. The help at `ui/Inspector.tsx:640` names only keys, and the comment
   in `ui/upLevel.ts` refers to an ↑ button that is gone.
2. **The last edit can be lost.** Autosave waits 400 ms (`store/autosave.ts:93`, `store/autosave.ts:111`), and nothing
   flushes it when the app is hidden or closed. `flushAutosave` is called only by `ui/shell/ProjectsPage.tsx`.
3. **Printing the shopping list fails without a message** when `window.open` returns nothing
   (`ui/Shopping.tsx:157-158`).
4. **An `#open=` link is read only once, at start** (`ui/ShareCode.tsx:210`). `#share=` listens for changes
   (`ui/Share.tsx:36`). A code link sent to the running app does nothing.
5. **The assistant's server allows one web origin**, `https://chiriacsergiucs-v2.github.io` by default
   (`supabase/functions/assistant/index.ts:20`). From the app's own origin the request will be refused.
6. **Print state depends on `afterprint`** (`ui/shell/PrintHost.tsx:18`). If the event never fires, the print sheet
   stays mounted and a second Print does nothing.
7. **Texts that are wrong in an app or on a phone:** "this browser" in many messages (for example
   `ui/SavedData.tsx:156`, `ui/shell/ViewerSlot.tsx:36`), and "Alt" as the way to move freely (`ui/Project.tsx:764`,
   `ui/RoomDrawings.tsx:379`).
8. **The feature tree is out of date:** it lists a Feature Research page with no route (`ui/info/features.ts:1391`), a
   2D and 3D side-by-side view that was removed (`ui/info/features.ts:907`) and Material in the header bar
   (`ui/info/features.ts:644`).

Suspected, to confirm on a device:

1. **Touch drags that may scroll the page and be cancelled.** The plan blocks scrolling itself because "Chrome ignores
   `touch-action` on SVG shapes" (`ui/RoomDrawings.tsx:230`). That guard covers pieces, the box and the turn handle
   (`ui/RoomDrawings.tsx:236`), but not the front-view height drag (CAP-141, `ui/RoomDrawings.tsx:1138`), the
   divider drag (CAP-077, `ui/Elevation.tsx:1255`), the wall handle (CAP-146, `ui/RoomDrawingParts.tsx:254`) or a
   3D model on the plan (CAP-168, `ui/Models3D.tsx:617`).
2. **Browser data does not move into the app.** The app has its own origin, so its IndexedDB starts empty. A .zip backup
   (CAP-041) and restore, or an account, is the way across; first run should say so.
3. **Seller pictures** (CAP-102) are fetched across origins; the seller's answer to the app origin is unknown.
