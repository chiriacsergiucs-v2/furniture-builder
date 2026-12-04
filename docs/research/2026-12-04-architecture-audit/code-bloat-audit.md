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
| **Total** | 5 | 4 | 0 | 9 | 362 | 46 | 0 |

## Dead files and symbols

### BLOAT-001 — `src/online/fake.ts` is a test double kept in production source

- Classification: **confirmed**
- Files: `src/online/fake.ts`, `src/online/client.ts`
- Symbols: `fakeBackend`, `fakeServer`, `FakeServer`, `setBackend`
- Evidence: `fakeBackend` at src/online/fake.ts:42 and `fakeServer` at src/online/fake.ts:23 are imported by 8 test files and by no production file (graph: fanIn 0, fanInTests 8). Its own header says it is 'for tests and for checking the app without a project' (src/online/fake.ts:5). `setBackend` at src/online/client.ts:54 exists for it ('Tests and the fake backend set it', src/online/client.ts:53). The file is 214 lines.
- Dynamic use checked: Stage 1 graph: no static, dynamic (`import()`), glob or URL edge from any production, tool or config file imports the name; ripgrep for the name in src, packages, supabase, tools/**/*.mjs, scripts; package `exports` maps; runtime registries (none key on these names). Not in the bundle (no production edge), so the cost is source lines and a second implementation of the backend rules to keep in step with `supabase/migrations`, not shipped bytes. Test use: 8 files — moving it beside the tests, not deleting it, is the only option that keeps them.
- Reduction: 214 lines — whole file (`wc -l`), leaves `src/` for `tests/`; net repository lines unchanged

### BLOAT-002 — `src/core/catalog/markdown.ts` is a documentation generator in the core

- Classification: **confirmed**
- Files: `src/core/catalog/markdown.ts`
- Symbols: `catalogMarkdown`, `CATALOG_BEGIN`, `CATALOG_END`
- Evidence: `catalogMarkdown` (src/core/catalog/markdown.ts:32) and the two markers (src/core/catalog/markdown.ts:58, src/core/catalog/markdown.ts:60) are imported only by tests/catalog.test.ts:15, which writes `docs/catalog.md` when `UPDATE_CATALOG_DOC` is set (tests/catalog.test.ts:149; `pnpm catalog:docs`, package.json:27). Graph: fanIn 0 from production, 1 from tests. 60 lines.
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
