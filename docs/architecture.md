# Architecture overview

```
 src/ui (React)                         src/viewer (lazy)
  Elevation ── tap space ─┐              Viewer3D ── click panel ─┐
  Inspector ── edit ──────┤                                       │
  Output (parts/hw/checks)│  reads model                          │ select only
                          ▼                                       ▼
 src/store  Zustand: design ─► buildModel() ─► model ; selection ; undo/redo
                          │
 packages/core (pure TS)  ▼
  design.ts  Design doc, templates, tree ops, validateDesign
  build.ts   buildModel: cabinet|desk|corner|panel|frame|panels ─► panels/spaces/hardware ─► independent checks
  cabinet.ts carcass + recursive spaces (split/shelves/drawers/hanging/doors), front zones
  desk.ts    worktop/gables/modesty + pedestals via buildCabinet
  corner.ts, panel.ts, frame.ts, panelset.ts  the other product kinds
  cutlist.ts grouping, edges L/W, grain, m², band metres, CSV, hardware summary
  geometry.ts boxes, overlap, distribute, cutDimensions
                          │
 src/persist  Dexie `furniture-builder` v13 (db.ts `version(…)` calls): designs, projects, templates, ... (autosave, library, import/export)
```

Boundaries: `packages/core/src` imports nothing from React, three or Dexie (ADR-013). `src/shared` (`download.ts`, `drawingZoom.ts`, `planDrag.ts`, `platform.ts`, `renderSupport.ts`, `scroll.ts`) holds code that `src/ui` and `src/viewer` both import and imports nothing from the app (ADR-219). Views never generate geometry
(ADR-004). The viewer never edits a design (ADR-014); it only places project pieces with Move and Turn (ADR-093, `src/viewer/pieceDrag.ts` → `packages/core/src/drag3d.ts`). Checks in `build.ts` do not trust generators (ADR-008).
Network (ADR-126, replacing ADR-002's rule): the offline core makes no request; online features live in `src/online`,
are imported only dynamically after the user opts in, and contact only `onlineOrigins()` (`tests/network-boundary.test.ts`).
The one other list is the seller pictures' `SELLER_IMAGE_ORIGINS` (`src/online/sellerOrigins.ts`, regencycompany.ro; opt-in,
ADR-161/320), pinned in the CSP by `tests/security.test.ts`.
The opt-in assistant (ADR-239, ADR-240) is the one place an AI model is used: `src/store/assistantStore.ts` sends the
open document, the selection and the action catalog (`src/store/assistantActions.ts`) through `src/online` to the
backend's `assistant` Edge Function (`supabase/functions/assistant`), which holds the provider key and the daily cap.
A reply is a question or a plan of catalog calls; `src/store/assistantRun.ts` checks the plan whole, previews it by
running it and putting the store back, and applies it as one undo step.

Design codes and links (ADR-124, `packages/core/src/shareCode.ts`) carry the design document only: `encodeCode` compresses
the open design or project as saved (`src/ui/ShareCode.tsx`). Board pictures (Dexie `images`, ADR-048) and
display-only 3D models (`models`, ADR-076) stay on the device; a project file carries them (`withPictures`,
`src/persist/images.ts`; `withModels`, `src/persist/models.ts`). Codes stay short enough to paste
(user pick "Document-only", G-201); the Code dialog's info tip says so (`src/ui/ShareCode.tsx`).

Agent sessions run behind a proxy that refuses the Pages URL and ikea.com: deploys are confirmed by their
`Deploy GitHub Pages` run id only; live checks and the catalog feed (ADR-029, ADR-052) need the user or a
session with that access (retro 2026-10-26).

## Shell: places, modes and the phone sheet

Checked in `src/ui/App.tsx`, `src/ui/shell/*`, `src/ui/SheetHandle.tsx`, `src/styles.css` (2026-12-24). Names, not line
numbers, locate the code.

- **App.** `App` (`src/ui/App.tsx`) holds the page, the open dialog and the start-up work. It renders `AppBar`,
  `ProjectsPage`, the lazy pages, `EditorWork` (kept mounted, hidden on other pages), the dialogs and `PrintHost`.
- **Places.** `Page = 'projects' | 'editor' | 'catalog' | 'gaps' | 'info' | 'optimizer'` (`src/ui/shell/usePage.ts`). The
  location hash picks the page; the bare address is Projects. Catalog, Gaps, Info and Optimizer are lazy chunks
  (`App.tsx`). Nav: `nav.places` in `header.bar` (`src/ui/shell/AppBar.tsx`), a bottom nav on phones. Gaps, Info and the
  optimizer are reached from ⋯ More or by their hash.
- **Modes.** `MODES = ['compose', 'build']` (`src/store/uiStore.ts`); the control reads **Compose · Cut List**
  (`ModeSwitch`, `AppBar.tsx`). On phones the bottom nav's **Editor** place sets `compose` and **Cut List** sets `build`
  (ADR-241).
- **Editor layout** (`src/ui/shell/EditorWork.tsx`). `main.work.mode-<mode>` holds `aside.side` (the Compose panel), the
  stage (`StageTools`, the drawing and the 3D view) and `Output`. On a phone `.side` is the bottom sheet: a peek row
  (`SheetHandle`, `.sheet-peek`, Checks chip, Results), `#sheet-slot` where Settings and Material open (ADR-247), and
  `.side-body`.
- **Sheet stops.** `peek` (56 px), `half` (60 % of the window height, ADR-314; `.side` max `60dvh` in `styles.css`) and
  `full` (to the bar and bottom nav): state in `EditorWork.tsx`, heights in `stopHeights` (`SheetHandle.tsx`). Choosing a
  piece or space opens it to half; `askSheet` (`uiStore`) lets a project's Edit this piece ask for `full`
  (`src/ui/Project.tsx`).
- **⋯ More.** `src/ui/shell/MoreMenu.tsx`; `LanguageMenu.tsx`, `files.ts` and `importFile.ts` sit beside it.
- Layout detail and tokens: `docs/ui-design.md`.

## The Android app (ADR-322)

`vite build --mode android` builds the same app for a WebView: base `/`, no service worker, and `src/android/` loaded by
`main.tsx`. Shared code never names Android; it asks `src/shared/platform.ts` for what a device does (save, print, folders,
public address, sign-in) and reads `src/store/touchShell.ts` for zoom, full screen and Look only. Only
`packages/android-bridge` knows Capacitor; the native part is `android/app`. Details, build and checks:
`docs/android/README.md`.

## The native app (ADR-326)

`apps/mobile` is a second app, built with Expo (React Native) for iOS and Android, with its own native screens: Designs,
Drawing (the front elevation in SVG) and Cut List. It shares `packages/core` (`buildModel()`, validation, backup) and
`packages/i18n` with the web app, and computes no geometry of its own (ADR-004). Designs are the same documents
(ADR-011), stored in SQLite (`src/library.ts`, opened by `src/device.ts`); a web backup `.zip` carries them over
(`src/importBackup.ts`), and the phone writes the same layout (`src/exportBackup.ts`, not yet
run on a device). The 3D view is `src/View3D.tsx` over `src/scene3d.ts` (react-three-fiber on
`expo-gl`; it never edits, ADR-014), sheet layouts `src/Sheets.tsx`, share codes `src/codes.ts`. The More tab lists further places (`src/places.ts`, each loaded when first opened); screen-free logic is in the
`.ts` module beside each screen. It makes no request. The language changes while the app runs, so a text of `packages/core` that
this app shows must call `t()` when it is read, not when its module loads. Its screen-free modules are tested from the root
`tests/` (`native-*.test.ts`); CI type-checks it, and `native.yml` builds Android only when the user asks. ADR-326 is
still Pending: the slices and what is left are listed there.

## Packages (ADR-279)

Decided 2026-11-19: the domains below become pnpm workspace packages `@furniture-builder/<name>` in `packages/`,
private and consumed as TypeScript source; the app stays at the root and depends on them as `workspace:*`. A
package imports only its own files and the packages its `package.json` declares (`tests/core-boundary.test.ts`,
`pnpm lint`). `@furniture-builder/i18n` is the bottom package.

- Built: `nesting` (`place`, `validate`, `types`, `worker`; `index` exports the engine, `client` exports
  `createNestWorker`). `packages/core/src/nesting` keeps the cut-list bridge (`jobsFromCutlist`, `nestingJobs`).
- Built: `core` (ADR-326): the whole model, shared by the web and the native app. It declares `i18n` and `nesting`;
  `./*` exports each file (`@furniture-builder/core/design`), and `./catalog`, `./catalog/brands`, `./nesting` and
  `./sellers` export those folders' `index.ts`.
- Built: `android-bridge` (ADR-322): typed functions over Capacitor, the only code that knows it.
- Built: `i18n` (ADR-280): `.` exports `t`, `tr` and the UI language, `./print` exports `pt`, the print language
  and the print and warning tables, `./ru/*` exports one Russian table. `warningText` stays in `packages/core/src/ro.ts`
  next to `partRo`, so the package imports nothing from the app.
- Next, one ADR each (G-549): kernel (the `types.ts` and `project.ts` split is done, G-548, ADR-306), catalog,
  model, cutlist, hardware, room, shopping, then persist, online and viewer.

### Type and project files (G-548, ADR-306)

- `packages/core/src/types.ts` only re-exports. The kernel is `kernelTypes.ts` (`Mm`, `Axis`, `Box`, `Yaw`, `Face`; imports
  nothing). Domains: `materialTypes.ts` (boards, edge bands, seller products), `modelTypes.ts` (panels, hardware,
  openings, `FurnitureModel`), `productTypes.ts` (spaces, fronts, product params, `Product`) and `designTypes.ts` (the
  design document, `CatalogMeta`, assembly steps, wizard answers, the catalog's `Room`). `Severity` and `Diagnostic`
  live in `diagnosticCodes.ts` next to the codes. No type file is in an import cycle (G-613).
- `packages/core/src/project.ts` only re-exports: `projectDoc` (the project types, schema versions, `newProject`, pruning),
  `projectPlace` (quarter turns, `placeItem`, outlines, `makeItem`), `projectMove` (placement, drag, turn, locks,
  removal), `projectRuns` (gaps, run parts, handles, sinks, cut-outs), `projectModel` (`buildProjectModel`,
  clearances, opening checks), and `projectValidate`, `projectProfiles`, `projectWorktops`. The parts import each
  other one way (Doc ← Place ← Move ← Runs ← Model).
- Code outside `packages/core/src` imports the two barrels; files in `packages/core/src` import the file that defines a name, never
  `project.ts` (`tests/core-boundary.test.ts`). The model rule (ADR-219) covers every `project*` file.

## Domains (proposed 2026-11-15; ADR-279 turns them into packages)

Status: the grouping of the flat `packages/core/src` (137 files), `src/ui` (107) and `src/store` (44), counted 2026-12-25, by domain. Decided by
ADR-279: separate packages, core first, one package per ADR. The grouping below comes from file names, not from the import graph; files that straddle
domains (`shopping`, `connections`, `rules`, `gaps`, `variables`) are settled from the imports before any move.
The list is partial: files not named under a domain below have no domain assigned here.

`packages/core/src`:

1. **cabinet**: `cabinet`, `panel`, `panelset`, `frame`, `corner`, `desk`, `shape`, `geometry`, `build`, `assembly`, `explode`, `outline`, `surface`, `styles`, `finish`, `pieceSize`, `sizeLock`, `groupSize`, `varLimits`, `variables`
2. **design**: `design`, `types` (with `kernelTypes`, `materialTypes`, `modelTypes`, `productTypes`, `designTypes`), `selection`, `selectPath`, `history`, `snap`, `align`, `arrange`, `replace`, `merge`, `moveTo`, `groupMove`, `height`, `pieceLocks`, `linked`, `sets`, `ownEdits`, `snapshot`, `drag3d`
3. **cutlist**: `cutlist`, `boards`, `materials`, `counts`, `roles`, `ro`, `fusion`, `nesting/*`
4. **hardware**: `fasteners`, `connections`, `clearance`, `compat`, `envelopes`, `rules`
5. **checks**: `diagnosticCodes`, `repairs`, `gaps`
6. **room**: `room`, `roomSurfaces`, `roomfill`, `setRoom`, `wallfill`, `wallPicture`, `planPicture`, `model3d`, `modelPlace`
7. **project**: `project*`, `projectWorktops`, `reviewPack`, `backup`, `backupReminder`, `shareCode`, `zip`, `sync`
8. **templates**: `template`, `templateRevision`, `insertTemplate`, `wizard/*`
9. **shopping**: `shopping`, `shopping-types`, `prices`, `sellers/*`
10. **catalog**: `catalog/*`
11. **i18n**: `packages/i18n` (ADR-280)
12. **assistant, account**: `assistant`, `account`

`src/ui` and `src/store` follow the same domains: design/editing (`Elevation`, `Inspector`, `Selection`, `Editors`,
`Variables`, `Replace`, `MoveTo`), output (`Output`, `PieceList`, `Sheets`, `Print*`, `BoardBand`), hardware
(`Fasteners`, `Clearances`, `CompatRules`, `Assembly`), room (`Room*`), project (`Project*`, `ReviewPack`, `Share*`),
shopping (`Shopping`, `SellerLinks`), catalog (`Catalog*`, `Templates`, `ProductPicker`, `SaveToCatalog`),
account and assistant (`Account*`, `Assistant`), shell (`shell/`, `Settings`, `Info`, `Dialogs`, `Confirm`).
`src/viewer`, `src/persist` and `src/online` are already domain-shaped and stay. The research domain was removed
(N281).

Each package ADR updates the Repository layout in `CLAUDE.md` and the Packages section above in the same change.
