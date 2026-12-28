# Native app inventory (ADR-326)

What the native app must offer, in build order. Each row cites the web source that defines the behaviour. This is a
first pass from the entry files; each slice reads its sources in full before building.

| Slice | Place or behaviour                                    | Web source                                                                                                        | What is replaced         |
| ----- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------ |
| 0     | Core package, storage, 3D, nesting, share code proofs | `packages/core/src`, `src/persist/db.ts`, `packages/nesting/src/client.ts:8`, `packages/core/src/shareCode.ts:24` | Bundler and runtime ties |
| 1     | Navigation between places                             | `src/ui/shell/usePage.ts:3`, `src/ui/shell/AppBar.tsx:247`                                                        | Hash routes, app bar     |
| 1     | Projects, recently deleted, import                    | `src/ui/shell/ProjectsPage.tsx:58`                                                                                | Lists, file picker       |
| 1     | Front elevation editor                                | `src/ui/Elevation.tsx:57`                                                                                         | SVG and pointer gestures |
| 1     | Inspector and size editing                            | `src/ui/shell/EditorWork.tsx:276`, `src/ui/Inspector.tsx:171`                                                     | Forms, bottom sheet      |
| 1     | Cut list and hardware                                 | `src/ui/Output.tsx:40`                                                                                            | Tables                   |
| 2     | 3D view, move and turn                                | `src/viewer/Viewer3D.tsx:116`                                                                                     | three.js binding         |
| 2     | Sheet layouts, optimizer                              | `src/ui/Sheets.tsx:25`, `src/ui/Optimizer.tsx:104`                                                                | SVG, worker              |
| 2     | New piece and wizard                                  | `src/ui/Wizard.tsx:18`, `src/ui/WizardForm.tsx:43`                                                                | Dialogs                  |
| 3     | Catalog and templates                                 | `src/ui/CatalogPage.tsx:88`                                                                                       | Lists, pictures          |
| 3     | Project, room, walls, fills                           | `src/ui/Project.tsx:134`, `src/ui/RoomDrawings.tsx:109`, `src/ui/WallFill.tsx:131`, `src/ui/RoomFill.tsx:295`     | SVG plans                |
| 4     | Print sheets, CSV, shopping                           | `src/ui/PrintSheet.tsx:34`, `src/ui/Shopping.tsx:93`                                                              | HTML printing, downloads |
| 4     | Backup, saved data, settings, info                    | `src/ui/SavedData.tsx:54`, `src/ui/Settings.tsx:20`, `src/ui/Info.tsx:40`                                         | File access              |
| 4     | Accounts, share links, assistant                      | `src/ui/Account.tsx:13`, `src/ui/Share.tsx:15`, `src/ui/Assistant.tsx:170`                                        | Sign-in, deep links      |
| 5     | AR, renders, mesh editor                              | `src/viewer/AR.tsx:188`, `src/ui/RenderDialog.tsx:30`, `src/ui/MeshEditDialog.tsx:44`                             | Native AR, GPU code      |
