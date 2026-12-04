# Code bloat and cleanup audit (batch S2-G, requirement 10)

Report only: no code, test, configuration or dependency was changed, and nothing here is a decision to delete. Baseline commit `ddd58af97be690e57ab149caecd7488cc2e07fe9`; every `path:line` is for that commit. Machine-readable list: [data/bloat-candidates.json](data/bloat-candidates.json) (same ids).

## Method

- **Symbol use (measured).** The stage 1 import graph (`data/dependency-graph.json`, TypeScript compiler API, edges carry the imported names) joined with `data/symbol-inventory.json`: for each export, the files that import that name, followed through `export *` re-exports, and the callers of the `online()` loader (`src/store/accountStore.ts:115`) for `src/online/client.ts`. A name reached only through a namespace or dynamic import falls back to a whole-word search of the importer. Each "no importer" result was then re-read with ripgrep by hand.
- **The existing guard (measured).** `pnpm exec vitest run tests/dead-code.test.ts` (result under _Limitations_). Its blind spots, read from the source: it matches whole words anywhere in another file, comments and test titles included (`tests/dead-code.test.ts:15`, `tests/dead-code.test.ts:36`); it counts tests, `tools/` and `supabase/` as users (`tests/dead-code.test.ts:19`); it only sees `export function|const|let|class|type|interface|enum`, so `export { … } from`, `export *` and default exports are not checked (`tests/dead-code.test.ts:33`); it walks `src` only, so `packages/*/src` and `supabase/functions` are not checked (`tests/dead-code.test.ts:17`).
- **Duplicates (measured).** `pnpm dups` (`scripts/dups.py`): 10-line windows of normalised non-comment lines in `src/` (`scripts/dups.py:20`), 216 duplicated blocks; `python3 -I scripts/dups.py packages supabase` reports 0. Each group was then read.
- **Dependencies (measured).** Every `package.json` entry looked up in the graph's external edges and with ripgrep in `src`, `packages`, `supabase`, `tests`, `tools`, `scripts`, the Vite/ESLint/Vitest configuration and `index.html`; lazy or eager from the edge kind and the importing chunk.
- **Sizes.** Line counts are physical lines (`wc -l`) of the baseline files unless a row says otherwise.
- **Classification.** _confirmed_: read in the source and the dynamic-use checks below found nothing. _probable_: static evidence only, or a judgement the code supports. _unverified_: a lead that needs a run, a browser or the user's word. An item with only static evidence is never above probable, and no item is a recommendation to delete on that basis alone (requirement 10).
- **Dynamic-use checks made for every candidate** unless its row says otherwise: `import(` calls with literal arguments (26 production-to-production dynamic edges in the graph), the one non-literal dynamic import (`scripts/sync-pending.mjs:140`, which loads `src/ui/info/features.ts`), `import.meta.glob` (one, `src/core/catalog/brands/index.ts:9`), worker and asset URLs (`packages/nesting/src/client.ts:9`), runtime registration (registries read by key), configuration (`vite.config.ts`, `csp.ts`, `eslint.config.js`, `index.html`), public interfaces (the `exports` maps of `packages/i18n/package.json` and `packages/nesting/package.json`), tests (`tests/`, `packages/*/tests/`), `tools/**/*.mjs`, `scripts/` and `supabase/`.

What is new against the 2026-11-09 cleanup audit (`docs/research/2026-11-09-cleanup-audit.md`): that audit removed 7 unused exports, 64 unneeded `export` keywords, 15 CSS selectors and 2 orphan translations and added the guard and `pnpm dups`. This audit does not repeat those. New here: exports that are used only by tests (the guard counts tests as users), exports the guard misses (re-exports, name collisions, packages), the three device flags added since (ADR-283, ADR-291, ADR-310) and the old paths they keep, the duplicate groups that appeared since (`Wizard`/`WizardForm`, `wallDrag`/`wallPictureDrag`), dependency use, and documentation duplication.

## Summary

Counts are candidates; lines are the summed `reduction` of the candidates that have one (— = no candidate carries a number). A reduction is what the evidence supports, not a recommendation to delete.

| Kind | confirmed | probable | unverified | Candidates | Lines (confirmed) | Lines (probable) | Lines (unverified) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| dead files and symbols | 3 | 0 | 0 | 3 | 348 | — | — |
| unused exports | 0 | 3 | 0 | 3 | — | — | — |
| test-only exports | 2 | 1 | 0 | 3 | 14 | 46 | — |
| obsolete feature flags | 4 | 0 | 0 | 4 | 332 | — | — |
| duplicate components | 2 | 3 | 0 | 5 | 210 | 91 | — |
| duplicate calculations | 0 | 2 | 0 | 2 | — | 59 | — |
| repeated transformations | 0 | 1 | 0 | 1 | — | — | — |
| duplicate validation | 0 | 0 | 1 | 1 | — | — | — |
| redundant state | 0 | 1 | 0 | 1 | — | — | — |
| unnecessary wrappers | 0 | 2 | 0 | 2 | — | 159 | — |
| excessive abstraction | 0 | 0 | 1 | 1 | — | — | — |
| over-engineered factories | 0 | 0 | 1 | 1 | — | — | — |
| unreachable branches | 0 | 0 | 1 | 1 | — | — | — |
| obsolete compatibility code | 0 | 0 | 1 | 1 | — | — | — |
| **Total** | 11 | 13 | 5 | 29 | 904 | 355 | 0 |

## Dead files and symbols

### BLOAT-001 — `src/online/fake.ts` is a test double kept in production source

- Classification: **confirmed**
- Files: `src/online/fake.ts`, `src/online/client.ts`
- Symbols: `fakeBackend`, `fakeServer`, `FakeServer`, `setBackend`
- Evidence: `fakeBackend` at src/online/fake.ts:42 and `fakeServer` at src/online/fake.ts:23 are imported by 8 test files and by no production file (graph: fanIn 0, fanInTests 8). Its own header says it is 'for tests and for checking the app without a project' (src/online/fake.ts:6). `setBackend` at src/online/client.ts:54 exists for it ('Tests and the fake backend set it', src/online/client.ts:53). The file is 214 lines.
- Dynamic use checked: Stage 1 graph: no static, dynamic (`import()`), glob or URL edge from any production, tool or config file imports the name; ripgrep for the name in src, packages, supabase, tools/**/*.mjs, scripts; package `exports` maps; runtime registries (none key on these names). Not in the bundle (no production edge), so the cost is source lines and a second implementation of the backend rules to keep in step with `supabase/migrations`, not shipped bytes. Test use: 8 files — moving it beside the tests, not deleting it, is the only option that keeps them.
- Reduction: 214 lines — whole file (`wc -l`), leaves `src/` for `tests/`; net repository lines unchanged

### BLOAT-002 — `src/core/catalog/markdown.ts` is a documentation generator in the core

- Classification: **confirmed**
- Files: `src/core/catalog/markdown.ts`
- Symbols: `catalogMarkdown`, `CATALOG_BEGIN`, `CATALOG_END`
- Evidence: `catalogMarkdown` (src/core/catalog/markdown.ts:32) and the two markers (src/core/catalog/markdown.ts:58, src/core/catalog/markdown.ts:60) are imported only by tests/catalog.test.ts:15, which writes `docs/catalog.md` when `UPDATE_CATALOG_DOC` is set (tests/catalog.test.ts:149; `pnpm catalog:docs`, package.json:26). Graph: fanIn 0 from production, 1 from tests. 60 lines.
- Dynamic use checked: Stage 1 graph: no static, dynamic (`import()`), glob or URL edge from any production, tool or config file imports the name; ripgrep for the name in src, packages, supabase, tools/**/*.mjs, scripts; package `exports` maps; runtime registries (none key on these names). Configuration: the `catalog:docs` script reaches it only through the test. It is live tooling, not dead code: the candidate is its place (core) not its existence.
- Reduction: 60 lines — whole file, leaves `src/core` for `tools/` or `tests/`; net repository lines unchanged

### BLOAT-003 — Brand entries from the catalog feed: a loader and a list branch with no data

- Classification: **confirmed**
- Files: `src/core/catalog/brands/index.ts`, `src/ui/CatalogPage.tsx`
- Symbols: `brandEntries`, `copyBrandEntry`
- Evidence: `import.meta.glob(['./*.json', '!./*.evidence.json'])` at src/core/catalog/brands/index.ts:9 matches 0 files at the baseline (the folder tracks only `README.md` and `index.ts`; graph `globs[0].matches` = 0), so `brandEntries` (src/core/catalog/brands/index.ts:19) is always `[]`, the list at src/ui/CatalogPage.tsx:472 never renders and `copyBrandEntry` (src/core/catalog/brands/index.ts:29) is only ever called by tests/catalog.test.ts:175 with a hand-made entry.
- Dynamic use checked: The glob is the dynamic mechanism itself and was expanded against the tracked files of the commit; ripgrep for `brandEntries|copyBrandEntry` in src, tests, tools; `tools/catalog/` (the PDF extractor) writes outside this folder at the baseline. Whether the catalog feed (ADR-029) is still planned is a product question, not answerable from the code.
- Reduction: 74 lines — 54 lines of the module plus the 20-line list branch at src/ui/CatalogPage.tsx:472; only if the user retires the feed (ADR-029), otherwise 0

## Unused exports

### BLOAT-004 — Re-exports nobody imports (the guard does not see `export { … } from`)

- Classification: **probable**
- Files: `src/core/defLists.ts`, `src/core/types.ts`, `src/store/libraryStore.ts`, `src/core/snap.ts`, `src/core/assembly.ts`
- Symbols: `dropListValues`, `listOf`, `Leftover`, `CopyResult`, `StoredDesign`, `StoredProject`, `Mount`, `StepId`
- Evidence: src/core/defLists.ts:14 re-exports `dropListValues` and `listOf`, but their users import from `./listValues` directly (src/core/variables.ts:41, src/core/projectSettings.ts:14); src/core/types.ts:8 re-exports `Leftover` (declared at src/core/materialTypes.ts:106) with no importer through `types`; src/store/libraryStore.ts:71 re-exports `CopyResult`, `StoredDesign`, `StoredProject` (declared at src/persist/db.ts:461, src/persist/db.ts:25, src/persist/db.ts:31) with no importer through the store; src/core/snap.ts:23 re-exports `Mount`; src/core/assembly.ts:47 re-exports `StepId`. The guard's pattern at tests/dead-code.test.ts:33 matches only declarations, so these never fail it.
- Dynamic use checked: Stage 1 graph: no static, dynamic (`import()`), glob or URL edge from any production, tool or config file imports the name; ripgrep for the name in src, packages, supabase, tools/**/*.mjs, scripts; package `exports` maps; runtime registries (none key on these names). Types can also be used without an import (inferred from a function's return type), which no re-export affects. Static evidence only, hence probable.
- Reduction: not quantified — about 8 names inside 5 export lines; no whole line goes

### BLOAT-005 — Exports used only inside their own file (the guard is satisfied by a same-named word elsewhere)

- Classification: **probable**
- Files: `src/core/assembly.ts`, `src/core/envelopes.ts`, `src/core/projectSettings.ts`, `src/core/roomEdit.ts`, `src/core/roomScanFrame.ts`, `src/core/roomSurfaces.ts`, `src/core/roomfill.ts`, `src/core/shape.ts`, `src/core/stagger.ts`, `src/core/wallfill.ts`, `src/core/design.ts`, `src/persist/images.ts`, `src/store/confirmStore.ts`, `src/store/useLook.ts`
- Symbols: `Words`, `Severity`, `Follows`, `WALL_STEP`, `MIN_COVERAGE`, `WallBehind`, `Stretch`, `RoomFill`, `Solid`, `seeded`, `WallFill`, `Template`, `ImportResult`, `Ask`, `Look`
- Evidence: No file imports these names: `Words` src/core/assembly.ts:570; `Severity` src/core/envelopes.ts:121 (a second, different `Severity` lives at src/core/diagnosticCodes.ts:3 and is the one src/core/types.ts:22 re-exports); `Follows` src/core/projectSettings.ts:127; `WALL_STEP` src/core/roomEdit.ts:22; `MIN_COVERAGE` src/core/roomScanFrame.ts:31 (its only outside mention is a comment, tests/room-scan-frame.test.ts:103); `WallBehind` src/core/roomSurfaces.ts:13 (the name also belongs to a component, src/ui/WallBehind.tsx:19); `Stretch` src/core/roomfill.ts:84; `RoomFill` src/core/roomfill.ts:110 and `WallFill` src/core/wallfill.ts:109 (also component names, src/ui/RoomFill.tsx:291, src/ui/WallFill.tsx:158); `Solid` src/core/shape.ts:72; `seeded` src/core/stagger.ts:20 (outside mentions are test titles such as tests/sets.test.ts:411); `Template` src/core/design.ts:349; `ImportResult` src/persist/images.ts:23 (another `ImportResult` at src/ui/shell/importFile.ts:14); `Ask` src/store/confirmStore.ts:7; `Look` src/store/useLook.ts:9. The guard counts any whole-word match in another file (tests/dead-code.test.ts:36), comments and other symbols of the same name included.
- Dynamic use checked: Stage 1 graph: no static, dynamic (`import()`), glob or URL edge from any production, tool or config file imports the name; ripgrep for the name in src, packages, supabase, tools/**/*.mjs, scripts; package `exports` maps; runtime registries (none key on these names). Ten of the fifteen are types that describe an exported function's parameters or result; TypeScript lets callers use them without importing, so the `export` may be kept on purpose as the public shape. Only the keyword is in question, never the code.
- Reduction: not quantified — 0 lines: only the `export` keyword would go

### BLOAT-006 — Backend prompt module: exports with no importer, outside every guard

- Classification: **probable**
- Files: `supabase/functions/assistant/prompt.ts`, `src/core/assistant.ts`
- Symbols: `ArgSpec`, `actionList`
- Evidence: `actionList` (supabase/functions/assistant/prompt.ts:39) is called only at supabase/functions/assistant/prompt.ts:77 and `ArgSpec` (supabase/functions/assistant/prompt.ts:11) is used only in that file; the app has its own `ArgSpec` at src/core/assistant.ts:9. The guard walks `src` only (tests/dead-code.test.ts:17), so `supabase/functions` and `packages/*/src` exports are never checked.
- Dynamic use checked: Graph edges into supabase/functions/assistant/prompt.ts (only from supabase/functions/assistant/index.ts); ripgrep in src, tests, tools, scripts. The function is deployed outside this repository's build (Deno): what the deployed function imports was read from the file, not run.
- Reduction: not quantified — 0 lines: only the `export` keyword would go

## Test-only exports

### BLOAT-007 — Production functions with no production caller (only tests call them)

- Classification: **probable**
- Files: `src/core/build.ts`, `src/core/compat.ts`, `src/core/projectWorktops.ts`, `src/core/projectRuns.ts`, `src/core/replace.ts`, `src/core/roomScanFrame.ts`, `src/core/materials.ts`, `src/core/meshEdit.ts`, `src/core/diagnosticCodes.ts`, `src/persist/db.ts`, `src/viewer/arPlace.ts`, `packages/i18n/src/index.ts`
- Symbols: `hasErrors`, `compatRule`, `suggestRunParts`, `setGapLeft`, `fitsPlacement`, `cameraRight`, `materialLabel`, `applyEdit`, `NEUTRAL_EDIT`, `isDiagnosticCode`, `deletePrice`, `deleteSetting`, `toWorld`, `hasRu`
- Evidence: Each is exported, has zero uses in its own file and is imported only by tests: `hasErrors` src/core/build.ts:276 (2 test files); `compatRule` src/core/compat.ts:164 (2); `suggestRunParts` src/core/projectWorktops.ts:626 (15 test files; production calls `planRuns` directly); `setGapLeft` src/core/projectRuns.ts:92 (2; production calls `trySetGap`, src/core/projectRuns.ts:64); `fitsPlacement` src/core/replace.ts:34 (1); `cameraRight` src/core/roomScanFrame.ts:140 (1); `materialLabel` src/core/materials.ts:35 (1); `applyEdit` src/core/meshEdit.ts:213 and `NEUTRAL_EDIT` src/core/meshEdit.ts:40 (1); `isDiagnosticCode` src/core/diagnosticCodes.ts:215 (1); `deletePrice` src/persist/db.ts:744 and `deleteSetting` src/persist/db.ts:856 (tests/persist.test.ts); `toWorld` src/viewer/arPlace.ts:105 (2); `hasRu` packages/i18n/src/index.ts:212 (3).
- Dynamic use checked: Stage 1 graph: no static, dynamic (`import()`), glob or URL edge from any production, tool or config file imports the name; ripgrep for the name in src, packages, supabase, tools/**/*.mjs, scripts; package `exports` maps; runtime registries (none key on these names). Test use is the only use: deleting any of them means deleting or rewriting its tests, and several are the readable form of a rule a test pins (`cameraRight` documents the mirror rule, `HANDED_FIELDS` at src/core/arrange.ts:38 is a checklist a test enforces and is left out for that reason). Static evidence only.
- Reduction: 46 lines — physical lines of the 14 declarations with their doc comments, counted by reading each; the tests that call them are not counted

### BLOAT-008 — Test hooks exported from the 3D view and AR

- Classification: **confirmed**
- Files: `src/viewer/AR.tsx`, `src/viewer/orbiting.ts`
- Symbols: `arInternals`, `previewPlacement`, `currentPlacement`, `useARFloorFound`, `resetOrbitBudget`
- Evidence: `arInternals` is documented 'For tests' (src/viewer/AR.tsx:1155, declared src/viewer/AR.tsx:1156); `previewPlacement` src/viewer/AR.tsx:905, `currentPlacement` src/viewer/AR.tsx:907 and `useARFloorFound` src/viewer/AR.tsx:190 are imported only by tests/ar-placement.test.tsx, tests/ar-walls.test.tsx and tests/room-surfaces-ar.test.tsx; `resetOrbitBudget` src/viewer/orbiting.ts:308 only by tests/orbiting.test.ts and tests/drag-glue.test.tsx.
- Dynamic use checked: Stage 1 graph: no static, dynamic (`import()`), glob or URL edge from any production, tool or config file imports the name; ripgrep for the name in src, packages, supabase, tools/**/*.mjs, scripts; package `exports` maps; runtime registries (none key on these names). AR module state is module-level, so these accessors are how the tests observe it; they are required while the state stays module-level (see the redundant-state section and S2-D).
- Reduction: 14 lines — lines of the five declarations; not removable without changing how AR state is tested

### BLOAT-009 — 156 exports used in their own file and otherwise only by tests

- Classification: **confirmed**
- Files: `src/viewer/orbiting.ts`, `src/core/wallfill.ts`, `src/core/roomfill.ts`, `src/core/arrange.ts`, `src/core/assembly.ts`, `src/core/design.ts`, `src/core/variableCore.ts`, `src/ui/CanvasEditor.tsx`, `src/core/stagger.ts`, `src/core/wizard/engine.ts`
- Symbols: `nextBudget`, `exactSplit`, `freeStretches`, `mirrorSpace`, `orderSteps`, `mapSpace`, `tokenize`, `lensKeys`, `dividerPositions`, `toDesign`
- Evidence: 156 exports (of 2 377 in the inventory) are used inside their own file and imported by tests only; the files with the most are src/viewer/orbiting.ts (8, e.g. `nextBudget` src/viewer/orbiting.ts:187), src/core/wallfill.ts (7, e.g. `exactSplit` src/core/wallfill.ts:220), src/core/roomfill.ts (6, e.g. `freeStretches` src/core/roomfill.ts:167), src/core/arrange.ts (4, `mirrorSpace` src/core/arrange.ts:54), src/core/assembly.ts (4, `orderSteps` src/core/assembly.ts:331), src/core/design.ts (4, `mapSpace` src/core/design.ts:545), src/core/variableCore.ts (4, `tokenize` src/core/variableCore.ts:158), src/ui/CanvasEditor.tsx (4, `lensKeys` src/ui/CanvasEditor.tsx:28). The files listed here are the top ten; the full list is reproducible from the two stage 1 data files.
- Dynamic use checked: Stage 1 graph: no static, dynamic (`import()`), glob or URL edge from any production, tool or config file imports the name; ripgrep for the name in src, packages, supabase, tools/**/*.mjs, scripts; package `exports` maps; runtime registries (none key on these names). These are internal steps exported so a unit test can reach them. Not bloat in lines (the code runs in production); listed because the guard reports them as 'used' and because each one widens a module's surface, which matters for the extraction work of stage 3.
- Reduction: not quantified — 0 lines

## Obsolete feature flags

### BLOAT-010 — `fb:newWizard` keeps two New-piece wizards alive (ADR-310)

- Classification: **confirmed**
- Files: `src/store/useNewWizard.ts`, `src/ui/Wizard.tsx`, `src/ui/WizardForm.tsx`, `src/ui/shell/MoreMenu.tsx`, `tests/find-it/setup.tsx`, `tools/lib/harness.mjs`
- Symbols: `useNewWizard`, `Wizard`, `WizardForm`
- Evidence: The flag is on unless `'off'` is stored (src/store/useNewWizard.ts:14) and picks the body at src/ui/Wizard.tsx:67: `WizardForm` (the default, src/ui/WizardForm.tsx:41, 371 lines) or the step-by-step `Wizard` (src/ui/Wizard.tsx:114, 276 lines to the end of the file at src/ui/Wizard.tsx:389). The switch is in More (src/ui/shell/MoreMenu.tsx:354). `pnpm dups` finds 21 shared 10-line blocks between the two files (75 code lines each side, e.g. src/ui/Wizard.tsx:245 and src/ui/WizardForm.tsx:265). The jsdom find-it setup stores `'off'` unless a test set it (tests/find-it/setup.tsx:102) and the browser harness does the same (tools/lib/harness.mjs:45), so most acceptance tests run the old stepper, not the default.
- Dynamic use checked: Stage 1 graph (static, dynamic, glob and URL edges), ripgrep in src, packages, supabase, tests, tools/**/*.mjs, scripts and the configuration files. localStorage keys read at run time: `fb:newWizard` only in the store file. Tests: tests/find-it/wizard-rework.test.tsx:26 turns it on; every other find-it test runs with it off. Removing the old path needs the user's decision (their pick 2026-11-29 was 'On by default, old behind switch', src/store/useNewWizard.ts:7) and those tests moved to the form first.
- Reduction: 276 lines — the `Wizard` component, src/ui/Wizard.tsx:114 to :389; the flag store (26 lines) and the More row would follow; tests not counted

### BLOAT-011 — `fb:catalogFinder` keeps the grouped catalog beside the finder (ADR-291)

- Classification: **confirmed**
- Files: `src/store/useCatalogFinder.ts`, `src/ui/Catalog.tsx`, `src/ui/CatalogPage.tsx`, `src/ui/ProductPicker.tsx`, `src/ui/MaterialDialog.tsx`, `tests/find-it/setup.tsx`
- Symbols: `useCatalogFinder`, `StartGrouped`, `StartFinder`, `FinderPage`, `GroupToggle`, `useGrouping`
- Evidence: On unless `'off'` is stored (src/store/useCatalogFinder.ts:15). Four components branch on it: Start from (src/ui/Catalog.tsx:267: `StartFinder` at src/ui/Catalog.tsx:332 or `StartGrouped` at src/ui/Catalog.tsx:396), the Catalog page (src/ui/CatalogPage.tsx:505 returns `FinderPage`, src/ui/CatalogPage.tsx:1541, else the grouped page that follows), the seller product picker (eight `finder` conditions from src/ui/ProductPicker.tsx:136 to src/ui/ProductPicker.tsx:256) and the material dialog (src/ui/MaterialDialog.tsx:158, src/ui/MaterialDialog.tsx:239, src/ui/MaterialDialog.tsx:519). The find-it setup forces it off (tests/find-it/setup.tsx:99) and 12 browser scripts set it off themselves (e.g. tools/catalog-flows/find-it.mjs:52).
- Dynamic use checked: Stage 1 graph (static, dynamic, glob and URL edges), ripgrep in src, packages, supabase, tests, tools/**/*.mjs, scripts and the configuration files. The grouped page shares `FamilyBlock`, `ShowMore` and `usePaged` with the finder (src/ui/CatalogPage.tsx:1691, src/ui/CatalogPage.tsx:1674), so only `StartGrouped` is cleanly separable by reading; how much of `CatalogPage` is grouped-only was not measured.
- Reduction: 56 lines — `StartGrouped` only, src/ui/Catalog.tsx:396 to :451; the grouped Catalog page and the picker branches are not quantified

### BLOAT-012 — `fb:canvasEditor` keeps the phone Compose sheet beside the canvas editor (ADR-283, ADR-290)

- Classification: **confirmed**
- Files: `src/store/useCanvasEditor.ts`, `src/ui/CanvasEditor.tsx`, `src/ui/shell/EditorWork.tsx`, `src/ui/Elevation.tsx`, `src/ui/controls.tsx`, `src/ui/MoveTo.tsx`, `src/ui/Project.tsx`, `tests/find-it/setup.tsx`, `tools/lib/harness.mjs`
- Symbols: `useCanvasEditor`, `useCanvas`
- Evidence: On unless `'off'` is stored (src/store/useCanvasEditor.ts:15); `useCanvas()` is the flag and a phone width (src/ui/CanvasEditor.tsx:383). It is read in six components: 21 `canvas` conditions in `EditorWork` (from src/ui/shell/EditorWork.tsx:235, e.g. src/ui/shell/EditorWork.tsx:448, src/ui/shell/EditorWork.tsx:465, src/ui/shell/EditorWork.tsx:594), 12 in `Elevation` (from src/ui/Elevation.tsx:158), and flat-or-folded markup in src/ui/controls.tsx:355, src/ui/MoveTo.tsx:24 and src/ui/Project.tsx:1880. The find-it setup forces it off (tests/find-it/setup.tsx:97), the browser harness too (tools/lib/harness.mjs:41), and 14 browser scripts set it off themselves (e.g. tools/size-tags/find-it.mjs:22).
- Dynamic use checked: Stage 1 graph (static, dynamic, glob and URL edges), ripgrep in src, packages, supabase, tests, tools/**/*.mjs, scripts and the configuration files. The non-canvas branches are not all 'old': the same conditions are false on a desktop, where the side panel is the only layout, so the phone-only sheet (peek row, sheet stops) is what the flag keeps and it could not be separated by reading. Needs a browser at 390 px to measure; not run (toggle `browser-on-demand`, on request only).
- Reduction: not quantified — the phone sheet path is interleaved with the desktop layout

### BLOAT-013 — Acceptance tests default to the non-default side of all three flags

- Classification: **confirmed**
- Files: `tests/find-it/setup.tsx`, `tools/lib/harness.mjs`
- Evidence: tests/find-it/setup.tsx:97, tests/find-it/setup.tsx:99 and tests/find-it/setup.tsx:102 store `'off'` for `fb:canvasEditor`, `fb:catalogFinder` and `fb:newWizard` before each jsdom find-it test; tools/lib/harness.mjs:42 and tools/lib/harness.mjs:45 do it for the browser scripts. 27 test and tool files name one of the three keys (37 references). Each flag therefore costs two UI variants in the code and leaves the shipped default the less-tested one.
- Dynamic use checked: ripgrep for the three keys in tests, tools and packages; the two setup files read in full around the cited lines. Which tests turn a flag back on was listed, not run.
- Reduction: not quantified — not a line count: it is the reason the old paths cannot be removed before the tests move

## Duplicate components

### BLOAT-014 — `Wizard` and `WizardForm` repeat state, effects and alerts

- Classification: **confirmed**
- Files: `src/ui/Wizard.tsx`, `src/ui/WizardForm.tsx`, `src/ui/wizardParts.tsx`
- Symbols: `Wizard`, `WizardForm`
- Evidence: `pnpm dups`: 21 blocks, 75 code lines on each side: the import list (src/ui/Wizard.tsx:6 and src/ui/WizardForm.tsx:8), the props and first state (src/ui/Wizard.tsx:115 and src/ui/WizardForm.tsx:41), the dirty and draft effects (src/ui/Wizard.tsx:160 and src/ui/WizardForm.tsx:72) and the reopened and draft alerts (src/ui/Wizard.tsx:245 and src/ui/WizardForm.tsx:265). The fields, cards and commit are already shared in src/ui/wizardParts.tsx.
- Dynamic use checked: Stage 1 graph (static, dynamic, glob and URL edges), ripgrep in src, packages, supabase, tests, tools/**/*.mjs, scripts and the configuration files. Both bodies are reachable at run time through the flag (src/ui/Wizard.tsx:67). The duplicate disappears with the old path (see the `fb:newWizard` candidate); extracting a shared hook first would be work on code that may be deleted.
- Reduction: 75 lines — code lines `scripts/dups.py` covers on one side; counted inside the 276 lines of the flag candidate, not in addition

### BLOAT-015 — Four on/off device stores written out in full

- Classification: **probable**
- Files: `src/store/useCanvasEditor.ts`, `src/store/useCatalogFinder.ts`, `src/store/useNewWizard.ts`, `src/store/useSnap.ts`, `src/store/deviceValue.ts`, `src/persist/localPrefs.ts`
- Symbols: `useCanvasEditor`, `useCatalogFinder`, `useNewWizard`, `useSnap`
- Evidence: src/store/useCanvasEditor.ts:10 to src/store/useCanvasEditor.ts:31, src/store/useCatalogFinder.ts:10 to src/store/useCatalogFinder.ts:31, src/store/useNewWizard.ts:10 to src/store/useNewWizard.ts:26 and src/store/useSnap.ts:10 to src/store/useSnap.ts:34 are the same module with a different key and name: a key, `createListeners()`, a parser `v !== 'off'`, a module variable, a setter that writes `'on'`/`'off'` and a `useSyncExternalStore` hook. The shared parts already exist (src/store/deviceValue.ts:5, src/persist/localPrefs.ts:8), from the earlier reuse health check (src/persist/localPrefs.ts:4). `scripts/dups.py` does not report them because each differs inside every 10-line window.
- Dynamic use checked: Stage 1 graph (static, dynamic, glob and URL edges), ripgrep in src, packages, supabase, tests, tools/**/*.mjs, scripts and the configuration files. Tests import `parseCanvasEditor` and `parseCatalogFinder` (test-only exports), which a shared helper would have to keep or the tests change. Three of the four files are flag stores that go with their flag.
- Reduction: 40 lines — about 16 code lines per file reduced to a 3-line call, by reading the four files; an estimate

### BLOAT-016 — `Dialog.tsx` renders the same header twice

- Classification: **probable**
- Files: `src/ui/Dialog.tsx`
- Evidence: `pnpm dups`: 9 blocks, 36 code lines; the header with its info row and close button at src/ui/Dialog.tsx:100 is repeated at src/ui/Dialog.tsx:193 for the second dialog variant.
- Dynamic use checked: Both variants are rendered by callers found with ripgrep; no dynamic use is involved. Whether one header component reads better than two copies is a judgement.
- Reduction: 18 lines — half of the 36 covered code lines

### BLOAT-017 — `styles.css` holds one block of catalog rules twice

- Classification: **confirmed**
- Files: `src/styles.css`
- Evidence: Lines src/styles.css:3537 to src/styles.css:3555 are identical to src/styles.css:3299 to src/styles.css:3317 (19 lines), and src/styles.css:3555 to src/styles.css:3670 are identical to src/styles.css:3334 to src/styles.css:3449 (116 lines), compared line by line. `pnpm dups` counts them inside its 115 blocks for the file but does not separate them from the dark-theme tokens.
- Dynamic use checked: CSS has no import; the cascade is the dynamic part. The second copy re-declares the same selectors with the same declarations, so it changes nothing unless a rule between src/styles.css:3449 and src/styles.css:3537 overrides the first copy and relies on being overridden back. That was not checked rule by rule, and the earlier cleanup broke a layout by deleting CSS that looked dead (docs/research/2026-11-09-cleanup-audit.md:182), so a removal needs a browser comparison at 390 and 1280 px. Not run.
- Reduction: 135 lines — 19 + 116 identical lines, exact comparison

### BLOAT-018 — Dark-theme tokens declared twice

- Classification: **probable**
- Files: `src/styles.css`
- Evidence: The dark token set is written once for the system setting (src/styles.css:114, inside `prefers-color-scheme: dark`) and again for the user's choice (src/styles.css:152, `:root[data-theme='dark']`): 33 lines each, src/styles.css:116 to src/styles.css:148 and src/styles.css:153 to src/styles.css:185.
- Dynamic use checked: src/store/useTheme.ts sets `data-theme` at run time. Plain CSS cannot share one declaration block between a media query and an attribute selector without another mechanism (for example a class set by script, or `light-dark()`); each changes when the theme applies, so this is a design choice, not a mechanical cleanup.
- Reduction: 33 lines — one of the two 33-line blocks

## Duplicate calculations

### BLOAT-019 — Two copies of the nesting-worker run

- Classification: **probable**
- Files: `src/ui/useNesting.ts`, `src/ui/Optimizer.tsx`
- Symbols: `useNesting`, `useOptimize`
- Evidence: `useNesting` (src/ui/useNesting.ts:19) and `useOptimize` (src/ui/Optimizer.tsx:40) both: debounce with a timer, number the request, create the worker lazily (src/ui/useNesting.ts:42, src/ui/Optimizer.tsx:60), wire `onmessage` and `onerror` with the same message text, fall back to `nest()` on the main thread in a `catch` (src/ui/useNesting.ts:48, src/ui/Optimizer.tsx:66) and terminate the worker on unmount (src/ui/useNesting.ts:57, src/ui/Optimizer.tsx:77). They differ in the delay (250 and 300 ms), the job list and the result shape.
- Dynamic use checked: Stage 1 graph (static, dynamic, glob and URL edges), ripgrep in src, packages, supabase, tests, tools/**/*.mjs, scripts and the configuration files. The worker is created through a URL (`packages/nesting/src/client.ts:9`), reached by both. Tests: none import either hook by name (graph). `scripts/dups.py` misses the pair because the lines differ slightly.
- Reduction: 28 lines — about 28 of the 46 lines of `useOptimize`, by reading; an estimate

### BLOAT-020 — The wall drag and the wall-picture drag share their pointer plumbing

- Classification: **probable**
- Files: `src/viewer/wallDrag.ts`, `src/viewer/wallPictureDrag.ts`, `src/viewer/axisDrag.ts`, `src/viewer/pieceDrag.ts`
- Symbols: `useWallDrag`, `usePictureDrag`, `useAxisDrag`, `usePieceDrag`
- Evidence: `pnpm dups`: 13 blocks, 31 code lines each side: the screen-to-ray conversion and the pointer-down signature (src/viewer/wallDrag.ts:69, src/viewer/wallPictureDrag.ts:115) and the release and cancel handling (src/viewer/wallDrag.ts:149, src/viewer/wallPictureDrag.ts:189). The four drag hooks register 5 to 8 window listeners each (`usePieceDrag` src/viewer/pieceDrag.ts:80, 213 lines; `useWallDrag` src/viewer/wallDrag.ts:35, 136; `usePictureDrag` src/viewer/wallPictureDrag.ts:75, 135; `useAxisDrag` src/viewer/axisDrag.ts:40, 89). The 2026-11-09 audit merged two of this family into `axisDrag` (its item 6); this pair is newer.
- Dynamic use checked: Stage 1 graph (static, dynamic, glob and URL edges), ripgrep in src, packages, supabase, tests, tools/**/*.mjs, scripts and the configuration files. Proof for a merge would need the browser drag scripts (jsdom cannot run a WebGL drag, as the earlier audit recorded at docs/research/2026-11-09-cleanup-audit.md:150). Not run.
- Reduction: 31 lines — code lines `scripts/dups.py` covers on one side

## Repeated transformations

### BLOAT-021 — `buildModel()` run again where a built model already exists

- Classification: **probable**
- Files: `src/store/designStore.ts`, `src/store/useView.ts`, `src/ui/MaterialDialog.tsx`
- Symbols: `buildModel`
- Evidence: A staggered piece is built twice per edit: once to refresh the rule (src/store/designStore.ts:176) and once for the stored model (src/store/designStore.ts:184). The project view rebuilds every item's model to list fixings (src/store/useView.ts:150) although a project model is in the store (src/store/designState.ts:84). The material dialog builds the open design's model for its Part select (src/ui/MaterialDialog.tsx:65) while the store holds it (src/store/designState.ts:63).
- Dynamic use checked: Read in the source; the cost was not measured (no profiler run, recalculation frequency is listed under `unavailable` in data/metrics.json). Theoretical: the second build may be needed where the first one's input differs (src/store/designStore.ts:176 builds the design before the stagger refresh changes it).
- Reduction: not quantified — a run-time cost, not lines

## Duplicate validation

### BLOAT-022 — No duplicated validation found by the duplicate finder; three very large validators remain separate by design

- Classification: **unverified**
- Files: `src/core/projectValidate.ts`, `src/core/design.ts`, `src/core/projectTemplate.ts`
- Symbols: `validateProject`, `validateDesign`, `validateProjectTemplate`
- Evidence: `validateProject` (src/core/projectValidate.ts:191, 620 lines, cyclomatic 380), `validateDesign` (src/core/design.ts:1185, 332 lines, 156) and `validateProjectTemplate` (src/core/projectTemplate.ts:434, 217 lines, 156) check overlapping fields of the same document family (a template holds the project's variables, connections, run handles and models, src/core/projectTemplate.ts:118 to src/core/projectTemplate.ts:132). `pnpm dups` reports no 10-line block shared between them.
- Dynamic use checked: Only the duplicate finder and the function headers were read; the three bodies were not compared rule by rule (covered by S2-A). These validators are the document readers ADR-011 requires and are not removal candidates; the open question is only whether the template validator restates project rules.
- Reduction: not quantified — not compared rule by rule

## Redundant state

### BLOAT-023 — The built model is stored beside the design and set by hand at every write

- Classification: **probable**
- Files: `src/store/designStore.ts`, `src/store/designState.ts`
- Symbols: `model`, `projectModel`
- Evidence: `model` and `projectModel` are state fields (src/store/designState.ts:63, src/store/designState.ts:84) although both are pure functions of `design` and `project`. `model: buildModel(…)` is written at ten places (src/store/designStore.ts:184, src/store/designStore.ts:284, src/store/designStore.ts:300, src/store/designStore.ts:459, src/store/designStore.ts:498, src/store/designStore.ts:1009, src/store/designStore.ts:1255, src/store/designStore.ts:1277, src/store/designStore.ts:1352, src/store/designStore.ts:1367) and `projectModel: buildProjectModel(…)` at four (src/store/designStore.ts:335, src/store/designStore.ts:370, src/store/designStore.ts:422, src/store/designStore.ts:555).
- Dynamic use checked: Read in the source. Storing the derived model is the documented design ('design, derived model', CLAUDE.md repository layout; ADR-004), so it is not a defect; the candidate is the fourteen hand-written sync points, which one helper or a derived selector would make one. Owner: S2-B (`data/state-ownership.json`).
- Reduction: not quantified — not a deletion

## Unnecessary wrappers

### BLOAT-024 — `libraryStore.ts` forwards 44 persist functions one to one

- Classification: **probable**
- Files: `src/store/libraryStore.ts`, `src/persist/db.ts`
- Symbols: `saveDesign`, `listDesigns`, `loadProject`
- Evidence: src/store/libraryStore.ts is 159 lines with no state: it imports each `src/persist/db.ts` function as `stored_<name>` (src/store/libraryStore.ts:20) and exports 44 one-line forwards (for example src/store/libraryStore.ts:87, src/store/libraryStore.ts:88, src/store/libraryStore.ts:95), plus type re-exports (src/store/libraryStore.ts:71). Its header gives the reason: the ui must not import `src/persist/db` (ADR-223, src/store/libraryStore.ts:2, enforced by `tests/layering.test.ts`).
- Dynamic use checked: Stage 1 graph (static, dynamic, glob and URL edges), ripgrep in src, packages, supabase, tests, tools/**/*.mjs, scripts and the configuration files. The forwards call the persist function at call time on purpose, so a test that mocks `src/persist/db` sees the ui's calls (src/store/libraryStore.ts:8). The wrapper adds no behaviour, but it is the layer boundary an implemented ADR chose; removing it means a new ADR and a different rule, so 'do nothing' is a valid outcome.
- Reduction: 159 lines — whole file, only if ADR-223 is replaced by a lint rule that lets `src/ui` import named persist functions

### BLOAT-025 — One-line aliases kept only for tests

- Classification: **probable**
- Files: `src/core/projectWorktops.ts`, `src/core/projectRuns.ts`
- Symbols: `suggestRunParts`, `setGapLeft`
- Evidence: `suggestRunParts` is `planRuns(project).parts` (src/core/projectWorktops.ts:626) and has 15 test importers and no production caller (production calls `planRuns`, src/core/projectModel.ts:303, src/core/projectTemplate.ts:372). `setGapLeft` is `trySetGap(…).project` (src/core/projectRuns.ts:92) with 2 test importers.
- Dynamic use checked: Stage 1 graph (static, dynamic, glob and URL edges), ripgrep in src, packages, supabase, tests, tools/**/*.mjs, scripts and the configuration files. Reached through the `src/core/project.ts` barrel by the tests. Counted in the test-only candidate; listed here because they are wrappers, not logic.
- Reduction: not quantified — counted in the test-only candidate

## Excessive abstraction

### BLOAT-026 — None confirmed

- Classification: **unverified**
- Files: `src/store/deviceValue.ts`, `src/core/wizard/engine.ts`
- Symbols: `createListeners`
- Evidence: Searched for factories, registries and generic layers: the only factory helper is `createListeners` (src/store/deviceValue.ts:5, 14 lines, 9 users) and the only registry is the wizard's construction-type registry (src/core/wizard/engine.ts:9), which the wizard reads by id at run time. Neither is larger than what uses it.
- Dynamic use checked: ripgrep for `create*`/`make*`/`build*` declarations and for `registry`/`register(` in src and packages. A search by name cannot find an abstraction that is over-general in its types; that reading belongs to S2-A (type design).
- Reduction: not quantified — nothing found

## Over-engineered factories

### BLOAT-027 — None found

- Classification: **unverified**
- Files: `packages/nesting/src/client.ts`, `src/store/deviceValue.ts`
- Symbols: `createNestWorker`, `createListeners`
- Evidence: The factories in production source are `createNestWorker` (packages/nesting/src/client.ts:8, a worker constructor) and `createListeners` (src/store/deviceValue.ts:5); the `make*` functions build one document value each (for example src/core/design.ts:102, src/core/projectPlace.ts:460). No factory takes a configuration object or returns a family of types.
- Dynamic use checked: ripgrep for declarations named `create*`, `make*`, `build*`; each hit read at its declaration only.
- Reduction: not quantified — nothing found

## Unreachable branches

### BLOAT-028 — None found by search; one branch is dormant for lack of data

- Classification: **unverified**
- Files: `src/ui/CatalogPage.tsx`
- Evidence: No `if (false)`, `if (true)`, `&& false`, `|| true`, `debugger`, `console.log/debug/info/trace`, TODO, FIXME, HACK or XXX in src, packages/*/src or supabase/functions (ripgrep, 0 hits each); `pnpm lint` covers `no-unreachable` (result under Limitations). The one branch that cannot run at the baseline is the brand list at src/ui/CatalogPage.tsx:472 (see the brand-entries candidate).
- Dynamic use checked: Pattern search only. Branches made unreachable by types or by values that never occur at run time need a coverage run; no coverage provider is in the repository (goals/architecture-audit.md Context), so this is not measured.
- Reduction: not quantified — no coverage tool

## Obsolete compatibility code

### BLOAT-029 — `legacy()` catalog variants over the old template list

- Classification: **unverified**
- Files: `src/core/catalog/helpers.ts`, `src/core/design.ts`, `src/core/catalog/storage.ts`, `src/core/catalog/furniture.ts`, `src/core/catalog/kitchen.ts`
- Symbols: `legacy`, `templates`
- Evidence: `legacy(id)` (src/core/catalog/helpers.ts:153) builds a catalog variant from the older `templates` array (src/core/design.ts:356); 8 variants use it (for example src/core/catalog/storage.ts:50, src/core/catalog/furniture.ts:67, src/core/catalog/kitchen.ts:519). The array is still read directly by the store's first design (src/store/designStore.ts:456), the room fill (src/core/roomfill.ts:215), the assistant's action list (src/store/assistantActions.ts:87) and the print sheet (src/ui/PrintSheet.tsx:220).
- Dynamic use checked: Stage 1 graph (static, dynamic, glob and URL edges), ripgrep in src, packages, supabase, tests, tools/**/*.mjs, scripts and the configuration files. Template ids are stored in saved designs' origins and in assistant plans, so the ids are a public interface (ADR-032 keeps them, src/core/catalog/helpers.ts:152). Two catalogues of starting pieces exist; whether one can go is a model question (ADR-011) and was not judged.
- Reduction: not quantified — ids are stored in documents
