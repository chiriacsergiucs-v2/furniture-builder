# Code bloat and cleanup audit (batch S2-G, requirement 10)

Report only: no code, test, configuration or dependency was changed, and nothing here is a decision to delete. Baseline commit `ddd58af97be690e57ab149caecd7488cc2e07fe9`; every `path:line` is for that commit. Machine-readable list: [data/bloat-candidates.json](data/bloat-candidates.json) (same ids).

## Method

- **Symbol use (measured).** The stage 1 import graph (`data/dependency-graph.json`, TypeScript compiler API, edges carry the imported names) joined with `data/symbol-inventory.json`: for each export, the files that import that name, followed through `export *` re-exports, and the callers of the `online()` loader (`src/store/accountStore.ts:115`) for `src/online/client.ts`. A name reached only through a namespace or dynamic import falls back to a whole-word search of the importer. Each "no importer" result was then re-read with ripgrep by hand.
- **The existing guard (measured).** `pnpm exec vitest run tests/dead-code.test.ts` (result under _Limitations_). Its blind spots, read from the source: it matches whole words anywhere in another file, comments and test titles included (`tests/dead-code.test.ts:15`, `tests/dead-code.test.ts:36`); it counts tests, `tools/` and `supabase/` as users (`tests/dead-code.test.ts:19`); it only sees `export function|const|let|class|type|interface|enum`, so `export { … } from`, `export *` and default exports are not checked (`tests/dead-code.test.ts:33`); it walks `src` only, so `packages/*/src` and `supabase/functions` are not checked (`tests/dead-code.test.ts:17`).
- **Duplicates (measured).** `pnpm dups` (`scripts/dups.py`): 10-line windows of normalised non-comment lines in `src/` (`scripts/dups.py:17`), 216 duplicated blocks; `python3 -I scripts/dups.py packages supabase` reports 0. Each group was then read.
- **Dependencies (measured).** Every `package.json` entry looked up in the graph's external edges and with ripgrep in `src`, `packages`, `supabase`, `tests`, `tools`, `scripts`, the Vite/ESLint/Vitest configuration and `index.html`; lazy or eager from the edge kind and the importing chunk.
- **Sizes.** Line counts are physical lines (`wc -l`) of the baseline files unless a row says otherwise.
- **Classification.** It says how sure the _fact_ is, not whether anything can be removed. _confirmed_: the fact was read in the source and the dynamic-use checks of the entry found nothing against it. _probable_: static evidence only, or a judgement the code supports. _unverified_: a lead that needs a run, a browser or the user's word. An item with only static evidence is never above probable, and no item is a recommendation to delete on that basis alone (requirement 10).
- **Removable** (added after review pass 2, which found that "confirmed" mixed "the fact is true" with "removable"; field `removable` in the JSON). _yes_: the evidence of this audit, including a check that is not static, shows the lines can go with no change in behaviour. _no_: the fact holds but the item is in use, required or a design choice, so nothing is to be removed. _unverified_: removal would need a run, a browser comparison, tests moved first, or the user's decision. **No candidate is _yes_**: nothing was run or removed in this audit.
- **Dynamic-use checks.** The first version of this document repeated one template sentence on most entries. After review pass 2 each of those entries says what was searched for it and what the search returned (run again on 2026-12-05 with `git grep` at the baseline, or read from the named import edges of the graph); an entry that was not re-checked says so. The mechanisms considered: `import(` calls with literal arguments (26 production-to-production dynamic edges in the graph), the one non-literal dynamic import (`scripts/sync-pending.mjs:140`, which loads `src/ui/info/features.ts`), `import.meta.glob` (one, `src/core/catalog/brands/index.ts:9`), worker and asset URLs (`packages/nesting/src/client.ts:9`), runtime registration (registries read by key), configuration (`vite.config.ts`, `csp.ts`, `eslint.config.js`, `index.html`), public interfaces (the `exports` maps of `packages/i18n/package.json` and `packages/nesting/package.json`), tests (`tests/`, `packages/*/tests/`), `tools/**/*.mjs`, `scripts/` and `supabase/`.

What is new against the 2026-11-09 cleanup audit (`docs/research/2026-11-09-cleanup-audit.md`): that audit removed 7 unused exports, 64 unneeded `export` keywords, 15 CSS selectors and 2 orphan translations and added the guard and `pnpm dups`. This audit does not repeat those. New here: exports that are used only by tests (the guard counts tests as users), exports the guard misses (re-exports, name collisions, packages), the three device flags added since (ADR-283, ADR-291, ADR-310) and the old paths they keep, the duplicate groups that appeared since (`Wizard`/`WizardForm`, `wallDrag`/`wallPictureDrag`), dependency use, and documentation duplication.

## Summary

Counts are candidates; lines are the summed `reduction` of the candidates that have one (— = no candidate carries a number). A reduction is what the evidence supports, not a recommendation to delete. The three "Fact" columns are the classification; the three "Removable" columns are the separate verdict defined under _Method_. Changed after review pass 2: BLOAT-030 moved from unverified to confirmed (the two packages are peer dependencies), BLOAT-017 went from 135 to 134 lines, and the Removable columns are new.

| Kind | Fact confirmed | Fact probable | Fact unverified | Candidates | Removable: yes | Removable: no | Removable: unverified | Lines (confirmed) | Lines (probable) | Lines (unverified) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dead files and symbols | 3 | 0 | 0 | 3 | 0 | 0 | 3 | 348 | — | — |
| unused exports | 0 | 3 | 0 | 3 | 0 | 0 | 3 | — | — | — |
| test-only exports | 2 | 1 | 0 | 3 | 0 | 2 | 1 | 14 | 46 | — |
| obsolete feature flags | 4 | 0 | 0 | 4 | 0 | 1 | 3 | 332 | — | — |
| duplicate components | 2 | 3 | 0 | 5 | 0 | 0 | 5 | 134 | 91 | — |
| duplicate calculations | 0 | 2 | 0 | 2 | 0 | 0 | 2 | — | 59 | — |
| repeated transformations | 0 | 1 | 0 | 1 | 0 | 0 | 1 | — | — | — |
| duplicate validation | 0 | 0 | 1 | 1 | 0 | 1 | 0 | — | — | — |
| redundant state | 0 | 1 | 0 | 1 | 0 | 0 | 1 | — | — | — |
| unnecessary wrappers | 0 | 2 | 0 | 2 | 0 | 0 | 2 | — | 159 | — |
| excessive abstraction | 0 | 0 | 1 | 1 | 0 | 1 | 0 | — | — | — |
| over-engineered factories | 0 | 0 | 1 | 1 | 0 | 1 | 0 | — | — | — |
| unreachable branches | 0 | 0 | 1 | 1 | 0 | 0 | 1 | — | — | — |
| obsolete compatibility code | 0 | 0 | 1 | 1 | 0 | 0 | 1 | — | — | — |
| dependency bloat | 2 | 1 | 2 | 5 | 0 | 2 | 3 | — | 76 | — |
| barrel-file complexity | 1 | 1 | 0 | 2 | 0 | 0 | 2 | — | — | — |
| oversized components | 2 | 1 | 0 | 3 | 0 | 3 | 0 | — | 40 | — |
| oversized hooks | 0 | 1 | 0 | 1 | 0 | 1 | 0 | — | — | — |
| documentation duplication | 3 | 0 | 0 | 3 | 0 | 2 | 1 | — | — | — |
| **Total** | 19 | 17 | 7 | 43 | 0 | 14 | 29 | 828 | 471 | 0 |

Reading the totals:

- The line totals are an upper bound of what the evidence could support, not a plan: 274 of the confirmed lines only move out of `src/` (the fake backend and the catalog document generator go to the tests or tools, net zero), and most of the rest waits for a decision by the user (retiring an old path behind a flag, retiring the catalog feed, replacing ADR-223).
- Confirmed lines that are a plain repetition with no decision attached: 134 (the catalog rules written twice in `src/styles.css`), and even that needs a browser comparison before it is touched.
- "Fact confirmed" is 19 candidates, but none of them is removable on the evidence here: 9 are "no" (in use, required or a size fact: BLOAT-008, 009, 013, 030, 033, 037, 038, 042, 043) and 10 are "unverified" (a move, a browser comparison or the user's decision: BLOAT-001, 002, 003, 010, 011, 012, 014, 017, 035, 041).
- Generated capture data under `docs/research/ui-capture` (362 813 JSON lines, 25.7 MB) is reported in its candidate and kept out of the table.
- Nothing in this audit was found by a tool that the 2026-11-09 guard would have failed on: `tests/dead-code.test.ts` passes at the baseline (3 tests), as does `pnpm lint`.

The ten candidates that matter most are listed in the batch reply and are, in the order of the sections below: the test double in `src/online`, the three device flags and the test default that pins their old paths, the duplicated CSS block, the two wizards, the `project.ts` barrel, the pass-through `libraryStore`, the two nesting-worker hooks, and the capture output in `docs/research`.

## Dead files and symbols

### BLOAT-001 — `src/online/fake.ts` is a test double kept in production source

- Classification: **confirmed**
- Removable: **unverified** — it would move beside the tests, not go; the move was not tried and 8 test files import it
- Files: `src/online/fake.ts`, `src/online/client.ts`
- Symbols: `fakeBackend`, `fakeServer`, `FakeServer`, `setBackend`
- Evidence: `fakeBackend` at src/online/fake.ts:42 and `fakeServer` at src/online/fake.ts:23 are imported by 8 test files and by no production file (graph: fanIn 0, fanInTests 8). Its own header says it is 'for tests and for checking the app without a project' (src/online/fake.ts:6). `setBackend` at src/online/client.ts:54 exists for it ('Tests and the fake backend set it', src/online/client.ts:53). The file is 214 lines.
- Dynamic use checked: Re-checked for review pass 2 with `git grep -n -w -F <name>` at the baseline commit, in three scopes: production (`src`, `packages/*/src`, `supabase`), tools and configuration (`tools`, `scripts`, `vite.config.ts`, `eslint.config.js`, `index.html`, `csp.ts`, `package.json`, `.github`) and tests. `fakeBackend`, `fakeServer` and `FakeServer` occur in production only in src/online/fake.ts, and `setBackend` only in src/online/client.ts; 0 lines in tools and configuration; 8 test files name `fakeBackend`. `git grep -n "import(.*fake" -- src tools scripts` prints nothing, so no dynamic import reaches the file. A path built at run time cannot be found by a name search. Not in the bundle (no production edge), so the cost is source lines and a second implementation of the backend rules to keep in step with `supabase/migrations`, not shipped bytes. Test use: 8 files — moving it beside the tests, not deleting it, is the only option that keeps them.
- Reduction: 214 lines — whole file (`wc -l`), leaves `src/` for `tests/`; net repository lines unchanged

### BLOAT-002 — `src/core/catalog/markdown.ts` is a documentation generator in the core

- Classification: **confirmed**
- Removable: **unverified** — it would move to the tools, not go; the move was not tried
- Files: `src/core/catalog/markdown.ts`
- Symbols: `catalogMarkdown`, `CATALOG_BEGIN`, `CATALOG_END`
- Evidence: `catalogMarkdown` (src/core/catalog/markdown.ts:32) and the two markers (src/core/catalog/markdown.ts:58, src/core/catalog/markdown.ts:60) are imported only by tests/catalog.test.ts:15, which writes `docs/catalog.md` when `UPDATE_CATALOG_DOC` is set (tests/catalog.test.ts:149; `pnpm catalog:docs`, package.json:26). Graph: fanIn 0 from production, 1 from tests. 60 lines.
- Dynamic use checked: Re-checked for review pass 2 with `git grep -n -w -F <name>` at the baseline commit, in three scopes: production (`src`, `packages/*/src`, `supabase`), tools and configuration (`tools`, `scripts`, `vite.config.ts`, `eslint.config.js`, `index.html`, `csp.ts`, `package.json`, `.github`) and tests. `catalogMarkdown`, `CATALOG_BEGIN` and `CATALOG_END` occur in production only in src/core/catalog/markdown.ts; 0 lines in tools and configuration; 1 test file names them. Configuration: the `catalog:docs` script reaches it only through the test. It is live tooling, not dead code: the candidate is its place (core) not its existence.
- Reduction: 60 lines — whole file, leaves `src/core` for `tools/` or `tests/`; net repository lines unchanged

### BLOAT-003 — Brand entries from the catalog feed: a loader and a list branch with no data

- Classification: **confirmed**
- Removable: **unverified** — needs the user's decision on the catalog feed (ADR-029)
- Files: `src/core/catalog/brands/index.ts`, `src/ui/CatalogPage.tsx`
- Symbols: `brandEntries`, `copyBrandEntry`
- Evidence: `import.meta.glob(['./*.json', '!./*.evidence.json'])` at src/core/catalog/brands/index.ts:9 matches 0 files at the baseline (the folder tracks only `README.md` and `index.ts`; graph `globs[0].matches` = 0), so `brandEntries` (src/core/catalog/brands/index.ts:19) is always `[]`, the list at src/ui/CatalogPage.tsx:472 never renders and `copyBrandEntry` (src/core/catalog/brands/index.ts:29) is only ever called by tests/catalog.test.ts:175 with a hand-made entry.
- Dynamic use checked: The glob is the dynamic mechanism itself and was expanded against the tracked files of the commit; ripgrep for `brandEntries|copyBrandEntry` in src, tests, tools; `tools/catalog/` (the PDF extractor) writes outside this folder at the baseline. Whether the catalog feed (ADR-029) is still planned is a product question, not answerable from the code.
- Reduction: 74 lines — 54 lines of the module plus the 20-line list branch at src/ui/CatalogPage.tsx:472; only if the user retires the feed (ADR-029), otherwise 0

## Unused exports

### BLOAT-004 — Re-exports nobody imports (the guard does not see `export { … } from`)

- Classification: **probable**
- Removable: **unverified** — static evidence only; nothing was removed and type-checked
- Files: `src/core/defLists.ts`, `src/core/types.ts`, `src/store/libraryStore.ts`, `src/core/snap.ts`, `src/core/assembly.ts`
- Symbols: `dropListValues`, `listOf`, `Leftover`, `CopyResult`, `StoredDesign`, `StoredProject`, `Mount`, `StepId`
- Evidence: src/core/defLists.ts:14 re-exports `dropListValues` and `listOf`, but their users import from `./listValues` directly (src/core/variables.ts:41, src/core/projectSettings.ts:14); src/core/types.ts:8 re-exports `Leftover` (declared at src/core/materialTypes.ts:106) with no importer through `types`; src/store/libraryStore.ts:71 re-exports `CopyResult`, `StoredDesign`, `StoredProject` (declared at src/persist/db.ts:461, src/persist/db.ts:25, src/persist/db.ts:31) with no importer through the store; src/core/snap.ts:23 re-exports `Mount`; src/core/assembly.ts:47 re-exports `StepId`. The guard's pattern at tests/dead-code.test.ts:33 matches only declarations, so these never fail it.
- Dynamic use checked: Re-checked for review pass 2 against the named import edges of `data/dependency-graph.json` (each edge lists the imported names). No edge imports `dropListValues` or `listOf` from src/core/defLists.ts, `Leftover` from src/core/types.ts, `CopyResult`, `StoredDesign` or `StoredProject` from src/store/libraryStore.ts, `Mount` from src/core/snap.ts or `StepId` from src/core/assembly.ts. Two test files import src/store/libraryStore.ts as a whole namespace (tests/audit-reminder.test.tsx, tests/persist.test.ts), which could reach its type re-exports. A whole-word search does not settle these names (each also occurs where it is declared and used directly). Types can also be used without an import (inferred from a function's return type), which no re-export affects. Static evidence only, hence probable.
- Reduction: not quantified — about 8 names inside 5 export lines; no whole line goes

### BLOAT-005 — Exports used only inside their own file (the guard is satisfied by a same-named word elsewhere)

- Classification: **probable**
- Removable: **unverified** — only the `export` keyword is in question; static evidence only
- Files: `src/core/assembly.ts`, `src/core/envelopes.ts`, `src/core/projectSettings.ts`, `src/core/roomEdit.ts`, `src/core/roomScanFrame.ts`, `src/core/roomSurfaces.ts`, `src/core/roomfill.ts`, `src/core/shape.ts`, `src/core/stagger.ts`, `src/core/wallfill.ts`, `src/core/design.ts`, `src/persist/images.ts`, `src/store/confirmStore.ts`, `src/store/useLook.ts`
- Symbols: `Words`, `Severity`, `Follows`, `WALL_STEP`, `MIN_COVERAGE`, `WallBehind`, `Stretch`, `RoomFill`, `Solid`, `seeded`, `WallFill`, `Template`, `ImportResult`, `Ask`, `Look`
- Evidence: No file imports these names: `Words` src/core/assembly.ts:570; `Severity` src/core/envelopes.ts:121 (a second, different `Severity` lives at src/core/diagnosticCodes.ts:3 and is the one src/core/types.ts:22 re-exports); `Follows` src/core/projectSettings.ts:127; `WALL_STEP` src/core/roomEdit.ts:22; `MIN_COVERAGE` src/core/roomScanFrame.ts:31 (its only outside mention is a comment, tests/room-scan-frame.test.ts:103); `WallBehind` src/core/roomSurfaces.ts:13 (the name also belongs to a component, src/ui/WallBehind.tsx:19); `Stretch` src/core/roomfill.ts:84; `RoomFill` src/core/roomfill.ts:110 and `WallFill` src/core/wallfill.ts:109 (also component names, src/ui/RoomFill.tsx:291, src/ui/WallFill.tsx:158); `Solid` src/core/shape.ts:72; `seeded` src/core/stagger.ts:20 (outside mentions are test titles such as tests/sets.test.ts:411); `Template` src/core/design.ts:349; `ImportResult` src/persist/images.ts:23 (another `ImportResult` at src/ui/shell/importFile.ts:14); `Ask` src/store/confirmStore.ts:7; `Look` src/store/useLook.ts:9. The guard counts any whole-word match in another file (tests/dead-code.test.ts:36), comments and other symbols of the same name included.
- Dynamic use checked: Re-checked for review pass 2 against the named import edges of `data/dependency-graph.json` (each edge lists the imported names). No edge imports any of the fifteen names from its declaring file; src/persist/images.ts has three namespace importers, all tests. A whole-word search does not settle these names: most are common words or belong to another symbol too (for example `Solid` is in 18 production files and `Template` in 19). Not repeated here: following the names through `export *` barrels, which the first analysis did. Ten of the fifteen are types that describe an exported function's parameters or result; TypeScript lets callers use them without importing, so the `export` may be kept on purpose as the public shape. Only the keyword is in question, never the code.
- Reduction: not quantified — 0 lines: only the `export` keyword would go

### BLOAT-006 — Backend prompt module: exports with no importer, outside every guard

- Classification: **probable**
- Removable: **unverified** — the deployed function was not run
- Files: `supabase/functions/assistant/prompt.ts`, `src/core/assistant.ts`
- Symbols: `ArgSpec`, `actionList`
- Evidence: `actionList` (supabase/functions/assistant/prompt.ts:39) is called only at supabase/functions/assistant/prompt.ts:77 and `ArgSpec` (supabase/functions/assistant/prompt.ts:11) is used only in that file; the app has its own `ArgSpec` at src/core/assistant.ts:9. The guard walks `src` only (tests/dead-code.test.ts:17), so `supabase/functions` and `packages/*/src` exports are never checked.
- Dynamic use checked: Graph edges into supabase/functions/assistant/prompt.ts (only from supabase/functions/assistant/index.ts); ripgrep in src, tests, tools, scripts. The function is deployed outside this repository's build (Deno): what the deployed function imports was read from the file, not run.
- Reduction: not quantified — 0 lines: only the `export` keyword would go

## Test-only exports

### BLOAT-007 — Production functions with no production caller (only tests call them)

- Classification: **probable**
- Removable: **unverified** — each has tests that would be deleted or rewritten; static evidence only
- Files: `src/core/build.ts`, `src/core/compat.ts`, `src/core/projectWorktops.ts`, `src/core/projectRuns.ts`, `src/core/replace.ts`, `src/core/roomScanFrame.ts`, `src/core/materials.ts`, `src/core/meshEdit.ts`, `src/core/diagnosticCodes.ts`, `src/persist/db.ts`, `src/viewer/arPlace.ts`, `packages/i18n/src/index.ts`
- Symbols: `hasErrors`, `compatRule`, `suggestRunParts`, `setGapLeft`, `fitsPlacement`, `cameraRight`, `materialLabel`, `applyEdit`, `NEUTRAL_EDIT`, `isDiagnosticCode`, `deletePrice`, `deleteSetting`, `toWorld`, `hasRu`
- Evidence: Each is exported, has zero uses in its own file and is imported only by tests: `hasErrors` src/core/build.ts:276 (2 test files); `compatRule` src/core/compat.ts:164 (2); `suggestRunParts` src/core/projectWorktops.ts:626 (15 test files; production calls `planRuns` directly); `setGapLeft` src/core/projectRuns.ts:92 (2; production calls `trySetGap`, src/core/projectRuns.ts:64); `fitsPlacement` src/core/replace.ts:34 (1); `cameraRight` src/core/roomScanFrame.ts:140 (1); `materialLabel` src/core/materials.ts:35 (1); `applyEdit` src/core/meshEdit.ts:213 and `NEUTRAL_EDIT` src/core/meshEdit.ts:40 (1); `isDiagnosticCode` src/core/diagnosticCodes.ts:215 (1); `deletePrice` src/persist/db.ts:744 and `deleteSetting` src/persist/db.ts:856 (tests/persist.test.ts); `toWorld` src/viewer/arPlace.ts:105 (2); `hasRu` packages/i18n/src/index.ts:212 (3).
- Dynamic use checked: Re-checked for review pass 2 with `git grep -n -w -F <name>` at the baseline commit, in three scopes: production (`src`, `packages/*/src`, `supabase`), tools and configuration (`tools`, `scripts`, `vite.config.ts`, `eslint.config.js`, `index.html`, `csp.ts`, `package.json`, `.github`) and tests. Thirteen of the fourteen names occur in production only in their declaring file. `suggestRunParts` also occurs in four other production files, as a store action of the same name (src/store/designRunActions.ts:72, src/store/designState.ts:419, called at src/ui/Project.tsx:1610), which does not call the core function. 0 lines in tools and configuration for all fourteen. Test use is the only use: deleting any of them means deleting or rewriting its tests, and several are the readable form of a rule a test pins (`cameraRight` documents the mirror rule, `HANDED_FIELDS` at src/core/arrange.ts:38 is a checklist a test enforces and is left out for that reason). Static evidence only.
- Reduction: 46 lines — physical lines of the 14 declarations with their doc comments, counted by reading each; the tests that call them are not counted

### BLOAT-008 — Test hooks exported from the 3D view and AR

- Classification: **confirmed**
- Removable: **no** — the tests need these accessors while the AR state stays module-level
- Files: `src/viewer/AR.tsx`, `src/viewer/orbiting.ts`
- Symbols: `arInternals`, `previewPlacement`, `currentPlacement`, `useARFloorFound`, `resetOrbitBudget`
- Evidence: `arInternals` is documented 'For tests' (src/viewer/AR.tsx:1155, declared src/viewer/AR.tsx:1156); `previewPlacement` src/viewer/AR.tsx:905, `currentPlacement` src/viewer/AR.tsx:907 and `useARFloorFound` src/viewer/AR.tsx:190 are imported only by tests/ar-placement.test.tsx, tests/ar-walls.test.tsx and tests/room-surfaces-ar.test.tsx; `resetOrbitBudget` src/viewer/orbiting.ts:308 only by tests/orbiting.test.ts and tests/drag-glue.test.tsx.
- Dynamic use checked: Re-checked for review pass 2 with `git grep -n -w -F <name>` at the baseline commit, in three scopes: production (`src`, `packages/*/src`, `supabase`), tools and configuration (`tools`, `scripts`, `vite.config.ts`, `eslint.config.js`, `index.html`, `csp.ts`, `package.json`, `.github`) and tests. Each of the five names occurs in production only in its declaring file (src/viewer/AR.tsx, src/viewer/orbiting.ts); 0 lines in tools and configuration; tests name each (1 or 2 files). AR module state is module-level, so these accessors are how the tests observe it; they are required while the state stays module-level (see the redundant-state section and S2-D).
- Reduction: 14 lines — lines of the five declarations; not removable without changing how AR state is tested

### BLOAT-009 — 156 exports used in their own file and otherwise only by tests

- Classification: **confirmed**
- Removable: **no** — the code runs in production; only the width of each module's surface is at issue
- Files: `src/viewer/orbiting.ts`, `src/core/wallfill.ts`, `src/core/roomfill.ts`, `src/core/arrange.ts`, `src/core/assembly.ts`, `src/core/design.ts`, `src/core/variableCore.ts`, `src/ui/CanvasEditor.tsx`, `src/core/stagger.ts`, `src/core/wizard/engine.ts`
- Symbols: `nextBudget`, `exactSplit`, `freeStretches`, `mirrorSpace`, `orderSteps`, `mapSpace`, `tokenize`, `lensKeys`, `dividerPositions`, `toDesign`
- Evidence: 156 exports (of 2 377 in the inventory) are used inside their own file and imported by tests only; the files with the most are src/viewer/orbiting.ts (8, e.g. `nextBudget` src/viewer/orbiting.ts:187), src/core/wallfill.ts (7, e.g. `exactSplit` src/core/wallfill.ts:220), src/core/roomfill.ts (6, e.g. `freeStretches` src/core/roomfill.ts:167), src/core/arrange.ts (4, `mirrorSpace` src/core/arrange.ts:54), src/core/assembly.ts (4, `orderSteps` src/core/assembly.ts:331), src/core/design.ts (4, `mapSpace` src/core/design.ts:545), src/core/variableCore.ts (4, `tokenize` src/core/variableCore.ts:158), src/ui/CanvasEditor.tsx (4, `lensKeys` src/ui/CanvasEditor.tsx:28). The files listed here are the top ten; the full list is reproducible from the two stage 1 data files.
- Dynamic use checked: Not re-checked name by name for review pass 2 (156 names): the count is the join of `data/symbol-inventory.json` with the named import edges of `data/dependency-graph.json`, made by a script that is not kept, and was not recomputed. The ten example names were not searched one by one either. Dynamic imports cannot hide a use here, because each name is used in its own file. These are internal steps exported so a unit test can reach them. Confirmed here is the fact (the exports exist for the tests), not that anything can go: the code runs in production and no line is removable. Listed because the guard reports them as 'used' and because each one widens a module's surface, which matters for the extraction work of stage 3.
- Reduction: not quantified — 0 lines

## Obsolete feature flags

### BLOAT-010 — `fb:newWizard` keeps two New-piece wizards alive (ADR-310)

- Classification: **confirmed**
- Removable: **unverified** — needs the user's decision to retire the old wizard, and the tests moved first
- Files: `src/store/useNewWizard.ts`, `src/ui/Wizard.tsx`, `src/ui/WizardForm.tsx`, `src/ui/shell/MoreMenu.tsx`, `tests/find-it/setup.tsx`, `tools/lib/harness.mjs`
- Symbols: `useNewWizard`, `Wizard`, `WizardForm`
- Evidence: The flag is on unless `'off'` is stored (src/store/useNewWizard.ts:14) and picks the body at src/ui/Wizard.tsx:67: `WizardForm` (the default, src/ui/WizardForm.tsx:41, 371 lines) or the step-by-step `Wizard` (src/ui/Wizard.tsx:114, 276 lines to the end of the file at src/ui/Wizard.tsx:389). The switch is in More (src/ui/shell/MoreMenu.tsx:354). `pnpm dups` finds 21 shared 10-line blocks between the two files (75 code lines each side, e.g. src/ui/Wizard.tsx:245 and src/ui/WizardForm.tsx:265). The jsdom find-it setup stores `'off'` unless a test set it (tests/find-it/setup.tsx:102) and the browser harness does the same (tools/lib/harness.mjs:45), so most acceptance tests run the old stepper, not the default.
- Dynamic use checked: Re-checked for review pass 2 with `git grep -n -w -F <name>` at the baseline commit, in three scopes: production (`src`, `packages/*/src`, `supabase`), tools and configuration (`tools`, `scripts`, `vite.config.ts`, `eslint.config.js`, `index.html`, `csp.ts`, `package.json`, `.github`) and tests. `useNewWizard` is read in src/ui/Wizard.tsx and src/ui/shell/MoreMenu.tsx; the key `fb:newWizard` occurs in three production files, in tools/lib/harness.mjs and tools/wizard-rework/find-it.mjs, and in 2 test files; no test or tool names the `WizardForm` component (0 lines). localStorage keys read at run time: `fb:newWizard` only in the store file. Tests: tests/find-it/wizard-rework.test.tsx:26 turns it on; every other find-it test runs with it off. Removing the old path needs the user's decision (their pick 2026-11-29 was 'On by default, old behind switch', src/store/useNewWizard.ts:7) and those tests moved to the form first.
- Reduction: 276 lines — the `Wizard` component, src/ui/Wizard.tsx:114 to :389; the flag store (26 lines) and the More row would follow; tests not counted

### BLOAT-011 — `fb:catalogFinder` keeps the grouped catalog beside the finder (ADR-291)

- Classification: **confirmed**
- Removable: **unverified** — needs the user's decision; how much is grouped-only was not measured
- Files: `src/store/useCatalogFinder.ts`, `src/ui/Catalog.tsx`, `src/ui/CatalogPage.tsx`, `src/ui/ProductPicker.tsx`, `src/ui/MaterialDialog.tsx`, `tests/find-it/setup.tsx`
- Symbols: `useCatalogFinder`, `StartGrouped`, `StartFinder`, `FinderPage`, `GroupToggle`, `useGrouping`
- Evidence: On unless `'off'` is stored (src/store/useCatalogFinder.ts:15). Four components branch on it: Start from (src/ui/Catalog.tsx:267: `StartFinder` at src/ui/Catalog.tsx:332 or `StartGrouped` at src/ui/Catalog.tsx:396), the Catalog page (src/ui/CatalogPage.tsx:505 returns `FinderPage`, src/ui/CatalogPage.tsx:1541, else the grouped page that follows), the seller product picker (eight `finder` conditions from src/ui/ProductPicker.tsx:136 to src/ui/ProductPicker.tsx:256) and the material dialog (src/ui/MaterialDialog.tsx:158, src/ui/MaterialDialog.tsx:239, src/ui/MaterialDialog.tsx:519). The find-it setup forces it off (tests/find-it/setup.tsx:99) and 11 browser scripts set it off themselves (e.g. tools/catalog-flows/find-it.mjs:52).
- Dynamic use checked: Re-checked for review pass 2 with `git grep -n -w -F <name>` at the baseline commit, in three scopes: production (`src`, `packages/*/src`, `supabase`), tools and configuration (`tools`, `scripts`, `vite.config.ts`, `eslint.config.js`, `index.html`, `csp.ts`, `package.json`, `.github`) and tests. `useCatalogFinder` is read in five production files besides its own (src/ui/Catalog.tsx, src/ui/CatalogPage.tsx, src/ui/MaterialDialog.tsx, src/ui/ProductPicker.tsx, src/ui/shell/MoreMenu.tsx); the key `fb:catalogFinder` occurs in one production file, 13 lines of the browser tools and 1 test file; `StartGrouped`, `StartFinder` and `FinderPage` occur only in the file that declares them. The grouped page shares `FamilyBlock`, `ShowMore` and `usePaged` with the finder (src/ui/CatalogPage.tsx:1691, src/ui/CatalogPage.tsx:1674), so only `StartGrouped` is cleanly separable by reading; how much of `CatalogPage` is grouped-only was not measured.
- Reduction: 56 lines — `StartGrouped` only, src/ui/Catalog.tsx:396 to :451; the grouped Catalog page and the picker branches are not quantified

### BLOAT-012 — `fb:canvasEditor` keeps the phone Compose sheet beside the canvas editor (ADR-283, ADR-290)

- Classification: **confirmed**
- Removable: **unverified** — needs a browser at 390 px and the user's decision
- Files: `src/store/useCanvasEditor.ts`, `src/ui/CanvasEditor.tsx`, `src/ui/shell/EditorWork.tsx`, `src/ui/Elevation.tsx`, `src/ui/controls.tsx`, `src/ui/MoveTo.tsx`, `src/ui/Project.tsx`, `tests/find-it/setup.tsx`, `tools/lib/harness.mjs`
- Symbols: `useCanvasEditor`, `useCanvas`
- Evidence: On unless `'off'` is stored (src/store/useCanvasEditor.ts:15); `useCanvas()` is the flag and a phone width (src/ui/CanvasEditor.tsx:383). It is read in six components: about 20 `canvas` conditions in `EditorWork` (25 mentions of the word) (from src/ui/shell/EditorWork.tsx:235, e.g. src/ui/shell/EditorWork.tsx:448, src/ui/shell/EditorWork.tsx:465, src/ui/shell/EditorWork.tsx:594), 12 in `Elevation` (from src/ui/Elevation.tsx:158), and flat-or-folded markup in src/ui/controls.tsx:355, src/ui/MoveTo.tsx:24 and src/ui/Project.tsx:1880. The find-it setup forces it off (tests/find-it/setup.tsx:97), the browser harness too (tools/lib/harness.mjs:41), and 13 browser scripts name the key (most set it off) (e.g. tools/size-tags/find-it.mjs:22).
- Dynamic use checked: Re-checked for review pass 2 with `git grep -n -w -F <name>` at the baseline commit, in three scopes: production (`src`, `packages/*/src`, `supabase`), tools and configuration (`tools`, `scripts`, `vite.config.ts`, `eslint.config.js`, `index.html`, `csp.ts`, `package.json`, `.github`) and tests. `useCanvasEditor` is read in src/ui/CanvasEditor.tsx, src/ui/shell/EditorWork.tsx and src/ui/shell/MoreMenu.tsx; `useCanvas` in four more components (src/ui/Elevation.tsx, src/ui/MoveTo.tsx, src/ui/Project.tsx, src/ui/controls.tsx); the key `fb:canvasEditor` occurs in one production file, 16 lines of the browser tools and 1 test file. The non-canvas branches are not all 'old': the same conditions are false on a desktop, where the side panel is the only layout, so the phone-only sheet (peek row, sheet stops) is what the flag keeps and it could not be separated by reading. Needs a browser at 390 px to measure; not run (toggle `browser-on-demand`, on request only).
- Reduction: not quantified — the phone sheet path is interleaved with the desktop layout

### BLOAT-013 — Acceptance tests default to the non-default side of all three flags

- Classification: **confirmed**
- Removable: **no** — a test default, not code to remove; it is the reason the old paths cannot go yet
- Files: `tests/find-it/setup.tsx`, `tools/lib/harness.mjs`
- Evidence: tests/find-it/setup.tsx:97, tests/find-it/setup.tsx:99 and tests/find-it/setup.tsx:102 store `'off'` for `fb:canvasEditor`, `fb:catalogFinder` and `fb:newWizard` before each jsdom find-it test; tools/lib/harness.mjs:42 and tools/lib/harness.mjs:45 do it for the browser scripts. 27 test and tool files name one of the three keys (37 references). Each flag therefore costs two UI variants in the code and leaves the shipped default the less-tested one.
- Dynamic use checked: ripgrep for the three keys in tests, tools and packages; the two setup files read in full around the cited lines. Which tests turn a flag back on was listed, not run. Confirmed here is the fact that both set-ups store `'off'`; it is a test default, not removable code.
- Reduction: not quantified — not a line count: it is the reason the old paths cannot be removed before the tests move

## Duplicate components

### BLOAT-014 — `Wizard` and `WizardForm` repeat state, effects and alerts

- Classification: **confirmed**
- Removable: **unverified** — goes with the old wizard (BLOAT-010)
- Files: `src/ui/Wizard.tsx`, `src/ui/WizardForm.tsx`, `src/ui/wizardParts.tsx`
- Symbols: `Wizard`, `WizardForm`
- Evidence: `pnpm dups`: 21 blocks, 75 code lines on each side: the import list (src/ui/Wizard.tsx:6 and src/ui/WizardForm.tsx:8), the props and first state (src/ui/Wizard.tsx:115 and src/ui/WizardForm.tsx:41), the dirty and draft effects (src/ui/Wizard.tsx:160 and src/ui/WizardForm.tsx:72) and the reopened and draft alerts (src/ui/Wizard.tsx:245 and src/ui/WizardForm.tsx:265). The fields, cards and commit are already shared in src/ui/wizardParts.tsx.
- Dynamic use checked: Re-checked for review pass 2 with `git grep -n -w -F <name>` at the baseline commit, in three scopes: production (`src`, `packages/*/src`, `supabase`), tools and configuration (`tools`, `scripts`, `vite.config.ts`, `eslint.config.js`, `index.html`, `csp.ts`, `package.json`, `.github`) and tests. `WizardForm` is named in src/ui/Wizard.tsx (the choice) and src/ui/wizardParts.tsx; 0 lines in tools, configuration and tests, so no test imports either body by name. Both bodies are reachable at run time through the flag (src/ui/Wizard.tsx:67). The duplicate disappears with the old path (see the `fb:newWizard` candidate); extracting a shared hook first would be work on code that may be deleted.
- Reduction: not quantified — 75 code lines on one side (`scripts/dups.py`), already inside the 276 lines of the `fb:newWizard` candidate, so not counted again

### BLOAT-015 — Four on/off device stores written out in full

- Classification: **probable**
- Removable: **unverified** — a shared helper was not written or tested
- Files: `src/store/useCanvasEditor.ts`, `src/store/useCatalogFinder.ts`, `src/store/useNewWizard.ts`, `src/store/useSnap.ts`, `src/store/deviceValue.ts`, `src/persist/localPrefs.ts`
- Symbols: `useCanvasEditor`, `useCatalogFinder`, `useNewWizard`, `useSnap`
- Evidence: src/store/useCanvasEditor.ts:10 to src/store/useCanvasEditor.ts:31, src/store/useCatalogFinder.ts:10 to src/store/useCatalogFinder.ts:31, src/store/useNewWizard.ts:10 to src/store/useNewWizard.ts:26 and src/store/useSnap.ts:10 to src/store/useSnap.ts:34 are the same module with a different key and name: a key, `createListeners()`, a parser `v !== 'off'`, a module variable, a setter that writes `'on'`/`'off'` and a `useSyncExternalStore` hook. The shared parts already exist (src/store/deviceValue.ts:5, src/persist/localPrefs.ts:8), from the earlier reuse health check (src/persist/localPrefs.ts:4). `scripts/dups.py` does not report them because each differs inside every 10-line window.
- Dynamic use checked: Re-checked for review pass 2 with `git grep -n -w -F <name>` at the baseline commit, in three scopes: production (`src`, `packages/*/src`, `supabase`), tools and configuration (`tools`, `scripts`, `vite.config.ts`, `eslint.config.js`, `index.html`, `csp.ts`, `package.json`, `.github`) and tests. `parseCanvasEditor` and `parseCatalogFinder` occur in production only in their own files and in 1 test file each; `useSnap` is used in six production files besides its own; 0 lines in tools and configuration. Tests import `parseCanvasEditor` and `parseCatalogFinder` (test-only exports), which a shared helper would have to keep or the tests change. Three of the four files are flag stores that go with their flag.
- Reduction: 40 lines — about 16 code lines per file reduced to a 3-line call, by reading the four files; an estimate

### BLOAT-016 — `Dialog.tsx` renders the same header twice

- Classification: **probable**
- Removable: **unverified** — a judgement; not tried
- Files: `src/ui/Dialog.tsx`
- Evidence: `pnpm dups`: 9 blocks, 36 code lines; the header with its info row and close button at src/ui/Dialog.tsx:100 is repeated at src/ui/Dialog.tsx:193 for the second dialog variant.
- Dynamic use checked: Both variants are rendered by callers found with ripgrep; no dynamic use is involved. Whether one header component reads better than two copies is a judgement.
- Reduction: 18 lines — half of the 36 covered code lines

### BLOAT-017 — `styles.css` holds one block of catalog rules twice

- Classification: **confirmed**
- Removable: **unverified** — needs a browser comparison at 390 and 1280 px; the cascade between the copies was not checked rule by rule
- Files: `src/styles.css`
- Evidence: Lines src/styles.css:3537 to src/styles.css:3555 are identical to src/styles.css:3299 to src/styles.css:3317 (19 lines), and src/styles.css:3555 to src/styles.css:3670 are identical to src/styles.css:3334 to src/styles.css:3449 (116 lines), compared line by line again for review pass 2 (both pairs equal). The two ranges of the second copy share line 3555, so the second copy is the 134 lines from src/styles.css:3537 to src/styles.css:3670; the first copy is 135 lines in two ranges (19 + 116). `pnpm dups` counts them inside its 115 blocks for the file but does not separate them from the dark-theme tokens.
- Dynamic use checked: CSS has no import; the cascade is the dynamic part. The second copy re-declares the same selectors with the same declarations, so it changes nothing unless a rule between src/styles.css:3449 and src/styles.css:3537 overrides the first copy and relies on being overridden back. That was not checked rule by rule, and the earlier cleanup broke a layout by deleting CSS that looked dead (docs/research/2026-11-09-cleanup-audit.md:182), so a removal needs a browser comparison at 390 and 1280 px. Not run.
- Reduction: 134 lines — the second copy, src/styles.css:3537 to src/styles.css:3670 (19 + 116 identical lines that share line 3555), exact comparison; corrected from 135 after review pass 2

### BLOAT-018 — Dark-theme tokens declared twice

- Classification: **probable**
- Removable: **unverified** — a design choice about how the theme applies
- Files: `src/styles.css`
- Evidence: The dark token set is written once for the system setting (src/styles.css:114, inside `prefers-color-scheme: dark`) and again for the user's choice (src/styles.css:152, `:root[data-theme='dark']`): 33 lines each, src/styles.css:116 to src/styles.css:148 and src/styles.css:153 to src/styles.css:185.
- Dynamic use checked: src/store/useTheme.ts sets `data-theme` at run time. Plain CSS cannot share one declaration block between a media query and an attribute selector without another mechanism (for example a class set by script, or `light-dark()`); each changes when the theme applies, so this is a design choice, not a mechanical cleanup.
- Reduction: 33 lines — one of the two 33-line blocks

## Duplicate calculations

### BLOAT-019 — Two copies of the nesting-worker run

- Classification: **probable**
- Removable: **unverified** — a merged hook was not written or tested
- Files: `src/ui/useNesting.ts`, `src/ui/Optimizer.tsx`
- Symbols: `useNesting`, `useOptimize`
- Evidence: `useNesting` (src/ui/useNesting.ts:19) and `useOptimize` (src/ui/Optimizer.tsx:40) both: debounce with a timer, number the request, create the worker lazily (src/ui/useNesting.ts:42, src/ui/Optimizer.tsx:60), wire `onmessage` and `onerror` with the same message text, fall back to `nest()` on the main thread in a `catch` (src/ui/useNesting.ts:48, src/ui/Optimizer.tsx:66) and terminate the worker on unmount (src/ui/useNesting.ts:60, src/ui/Optimizer.tsx:79). They differ in the delay (250 and 300 ms), the job list and the result shape.
- Dynamic use checked: Re-checked for review pass 2 with `git grep -n -w -F <name>` at the baseline commit, in three scopes: production (`src`, `packages/*/src`, `supabase`), tools and configuration (`tools`, `scripts`, `vite.config.ts`, `eslint.config.js`, `index.html`, `csp.ts`, `package.json`, `.github`) and tests. `useNesting` is used by src/ui/Sheets.tsx and src/ui/useEstimate.ts; `useOptimize` only inside src/ui/Optimizer.tsx; `createNestWorker` by both hooks; 0 lines in tools and configuration; 1 test line names `useNesting`. The worker is created through a URL (`packages/nesting/src/client.ts:9`), reached by both. Tests: none import either hook by name (graph). `scripts/dups.py` misses the pair because the lines differ slightly.
- Reduction: 28 lines — about 28 of the 46 lines of `useOptimize`, by reading; an estimate

### BLOAT-020 — The wall drag and the wall-picture drag share their pointer plumbing

- Classification: **probable**
- Removable: **unverified** — needs the browser drag scripts
- Files: `src/viewer/wallDrag.ts`, `src/viewer/wallPictureDrag.ts`, `src/viewer/axisDrag.ts`, `src/viewer/pieceDrag.ts`
- Symbols: `useWallDrag`, `usePictureDrag`, `useAxisDrag`, `usePieceDrag`
- Evidence: `pnpm dups`: 13 blocks, 31 code lines each side: the screen-to-ray conversion and the pointer-down signature (src/viewer/wallDrag.ts:69, src/viewer/wallPictureDrag.ts:115) and the release and cancel handling (src/viewer/wallDrag.ts:149, src/viewer/wallPictureDrag.ts:189). The four drag hooks register 5 to 8 window listeners each (`usePieceDrag` src/viewer/pieceDrag.ts:80, 213 lines; `useWallDrag` src/viewer/wallDrag.ts:35, 136; `usePictureDrag` src/viewer/wallPictureDrag.ts:75, 135; `useAxisDrag` src/viewer/axisDrag.ts:40, 89). The 2026-11-09 audit merged two of this family into `axisDrag` (its item 6); this pair is newer.
- Dynamic use checked: Re-checked for review pass 2 with `git grep -n -w -F <name>` at the baseline commit, in three scopes: production (`src`, `packages/*/src`, `supabase`), tools and configuration (`tools`, `scripts`, `vite.config.ts`, `eslint.config.js`, `index.html`, `csp.ts`, `package.json`, `.github`) and tests. `useWallDrag`, `usePictureDrag` and `usePieceDrag` are each used only by src/viewer/ViewerScene.tsx, and `useAxisDrag` by src/viewer/heightDrag.ts and src/viewer/modelResize.ts; 0 lines in tools, configuration and tests. Proof for a merge would need the browser drag scripts (jsdom cannot run a WebGL drag, as the earlier audit recorded at docs/research/2026-11-09-cleanup-audit.md:150). Not run.
- Reduction: 31 lines — code lines `scripts/dups.py` covers on one side

## Repeated transformations

### BLOAT-021 — `buildModel()` run again where a built model already exists

- Classification: **probable**
- Removable: **unverified** — the cost was not measured and a second build may be needed
- Files: `src/store/designStore.ts`, `src/store/useView.ts`, `src/ui/MaterialDialog.tsx`
- Symbols: `buildModel`
- Evidence: A staggered piece is built twice per edit: once to refresh the rule (src/store/designStore.ts:176) and once for the stored model (src/store/designStore.ts:184). The project view rebuilds every item's model to list fixings (src/store/useView.ts:150) although a project model is in the store (src/store/designState.ts:84). The material dialog builds the open design's model for its Part select (src/ui/MaterialDialog.tsx:65) while the store holds it (src/store/designState.ts:63).
- Dynamic use checked: Read in the source; the cost was not measured by this audit (no profiler run, recalculation frequency is listed under `unavailable` in data/metrics.json). The repository records one earlier timing of a project edit, not re-run here (docs/backlog.md:489, N435; quoted in modules/store.md, ST-03); its harness sets no fastener edge (tests/project-edit-time.test.ts:42), so the per-item build of this candidate is not in that figure; whether any of its six templates has staggered rows was not checked. The three builds are conditional: the stagger build only for a piece with staggered rows (src/store/designStore.ts:175), the per-item build only once a fastener edge distance is typed (src/store/useView.ts:148), the dialog's only while its part list is made. Theoretical: the second build may be needed where the first one's input differs (src/store/designStore.ts:176 builds the design before the stagger refresh changes it).
- Reduction: not quantified — a run-time cost, not lines

## Duplicate validation

### BLOAT-022 — No duplicated validation found by the duplicate finder; three very large validators remain separate by design

- Classification: **unverified**
- Removable: **no** — the validators are the readers ADR-011 requires
- Files: `src/core/projectValidate.ts`, `src/core/design.ts`, `src/core/projectTemplate.ts`
- Symbols: `validateProject`, `validateDesign`, `validateProjectTemplate`
- Evidence: `validateProject` (src/core/projectValidate.ts:191, 620 lines, cyclomatic 380), `validateDesign` (src/core/design.ts:1185, 332 lines, 156) and `validateProjectTemplate` (src/core/projectTemplate.ts:434, 217 lines, 156) check overlapping fields of the same document family (a template holds the project's variables, connections, run handles and models, src/core/projectTemplate.ts:118 to src/core/projectTemplate.ts:132). `pnpm dups` reports no 10-line block shared between them.
- Dynamic use checked: Only the duplicate finder and the function headers were read; the three bodies were not compared rule by rule (covered by S2-A). These validators are the document readers ADR-011 requires and are not removal candidates; the open question is only whether the template validator restates project rules.
- Reduction: not quantified — not compared rule by rule

## Redundant state

### BLOAT-023 — The built model is stored beside the design and set by hand at every write

- Classification: **probable**
- Removable: **unverified** — storing the model is the documented design; only the hand-written sync points could shrink
- Files: `src/store/designStore.ts`, `src/store/designState.ts`
- Symbols: `model`, `projectModel`
- Evidence: `model` and `projectModel` are state fields (src/store/designState.ts:63, src/store/designState.ts:84) although both are pure functions of `design` and `project`. `model: buildModel(…)` is written at ten places (src/store/designStore.ts:184, src/store/designStore.ts:284, src/store/designStore.ts:300, src/store/designStore.ts:459, src/store/designStore.ts:498, src/store/designStore.ts:1009, src/store/designStore.ts:1255, src/store/designStore.ts:1277, src/store/designStore.ts:1352, src/store/designStore.ts:1367) and `projectModel: buildProjectModel(…)` at four (src/store/designStore.ts:335, src/store/designStore.ts:370, src/store/designStore.ts:422, src/store/designStore.ts:555).
- Dynamic use checked: Read in the source. Storing the derived model is the documented design ('design, derived model', CLAUDE.md repository layout; ADR-004), so it is not a defect; the candidate is the fourteen hand-written sync points, which one helper or a derived selector would make one. Owner: S2-B (`data/state-ownership.json`).
- Reduction: not quantified — not a deletion

## Unnecessary wrappers

### BLOAT-024 — `libraryStore.ts` forwards 44 persist functions one to one

- Classification: **probable**
- Removable: **unverified** — the facade is the boundary ADR-223 chose; removal needs a new ADR
- Files: `src/store/libraryStore.ts`, `src/persist/db.ts`
- Symbols: `saveDesign`, `listDesigns`, `loadProject`
- Evidence: src/store/libraryStore.ts is 159 lines with no state: it imports each `src/persist/db.ts` function as `stored_<name>` (src/store/libraryStore.ts:20) and exports 44 one-line forwards (for example src/store/libraryStore.ts:87, src/store/libraryStore.ts:88, src/store/libraryStore.ts:95), plus type re-exports (src/store/libraryStore.ts:71). Its header gives the reason: the ui must not import `src/persist/db` (ADR-223, src/store/libraryStore.ts:2, enforced by `tests/layering.test.ts`).
- Dynamic use checked: Re-checked for review pass 2 with `git grep -n -w -F <name>` at the baseline commit, in three scopes: production (`src`, `packages/*/src`, `supabase`), tools and configuration (`tools`, `scripts`, `vite.config.ts`, `eslint.config.js`, `index.html`, `csp.ts`, `package.json`, `.github`) and tests. The word `libraryStore` occurs in 30 production files (its importers and one comment in src/persist/db.ts), 4 test files and no tool or configuration file. The forwards call the persist function at call time on purpose, so a test that mocks `src/persist/db` sees the ui's calls (src/store/libraryStore.ts:8). The wrapper adds no behaviour, but it is the layer boundary an implemented ADR chose; removing it means a new ADR and a different rule, so 'do nothing' is a valid outcome.
- Reduction: 159 lines — whole file, only if ADR-223 is replaced by a lint rule that lets `src/ui` import named persist functions

### BLOAT-025 — One-line aliases kept only for tests

- Classification: **probable**
- Removable: **unverified** — counted in BLOAT-007; the tests use them
- Files: `src/core/projectWorktops.ts`, `src/core/projectRuns.ts`
- Symbols: `suggestRunParts`, `setGapLeft`
- Evidence: `suggestRunParts` is `planRuns(project).parts` (src/core/projectWorktops.ts:626) and has 15 test importers and no production caller (production calls `planRuns`, src/core/projectModel.ts:303, src/core/projectTemplate.ts:372). `setGapLeft` is `trySetGap(…).project` (src/core/projectRuns.ts:92) with 2 test importers.
- Dynamic use checked: Re-checked for review pass 2 with `git grep -n -w -F <name>` at the baseline commit, in three scopes: production (`src`, `packages/*/src`, `supabase`), tools and configuration (`tools`, `scripts`, `vite.config.ts`, `eslint.config.js`, `index.html`, `csp.ts`, `package.json`, `.github`) and tests. `setGapLeft` occurs in production only in src/core/projectRuns.ts. `suggestRunParts` also names a store action (src/store/designRunActions.ts:72, called at src/ui/Project.tsx:1610) that does not call the core function; 0 lines in tools and configuration. Reached through the `src/core/project.ts` barrel by the tests. Counted in the test-only candidate; listed here because they are wrappers, not logic.
- Reduction: not quantified — counted in the test-only candidate

## Excessive abstraction

### BLOAT-026 — None confirmed

- Classification: **unverified**
- Removable: **no** — nothing was confirmed, so there is nothing to remove
- Files: `src/store/deviceValue.ts`, `src/core/wizard/engine.ts`
- Symbols: `createListeners`
- Evidence: Searched for factories, registries and generic layers: the only factory helper is `createListeners` (src/store/deviceValue.ts:5, 14 lines, used by 11 files) and the only registry is the wizard's construction-type registry (src/core/wizard/engine.ts:9), which the wizard reads by id at run time. Neither is larger than what uses it.
- Dynamic use checked: ripgrep for `create*`/`make*`/`build*` declarations and for `registry`/`register(` in src and packages. A search by name cannot find an abstraction that is over-general in its types; that reading belongs to S2-A (type design).
- Reduction: not quantified — nothing found

## Over-engineered factories

### BLOAT-027 — None found

- Classification: **unverified**
- Removable: **no** — nothing was found, so there is nothing to remove
- Files: `packages/nesting/src/client.ts`, `src/store/deviceValue.ts`
- Symbols: `createNestWorker`, `createListeners`
- Evidence: The factories in production source are `createNestWorker` (packages/nesting/src/client.ts:8, a worker constructor) and `createListeners` (src/store/deviceValue.ts:5); the `make*` functions build one document value each (for example src/core/design.ts:102, src/core/projectPlace.ts:460). No factory takes a configuration object or returns a family of types.
- Dynamic use checked: ripgrep for declarations named `create*`, `make*`, `build*`; each hit read at its declaration only.
- Reduction: not quantified — nothing found

## Unreachable branches

### BLOAT-028 — None found by search; one branch is dormant for lack of data

- Classification: **unverified**
- Removable: **unverified** — needs a coverage run; the dormant branch waits for a product decision
- Files: `src/ui/CatalogPage.tsx`
- Evidence: No `if (false)`, `if (true)`, `&& false`, `|| true`, `debugger`, `console.log/debug/info/trace`, TODO, FIXME, HACK or XXX in src, packages/*/src or supabase/functions (ripgrep, 0 hits each); `pnpm lint` passes (it includes the ESLint recommended set, eslint.config.js:53, which has `no-unreachable`). The one branch that cannot run at the baseline is the brand list at src/ui/CatalogPage.tsx:472 (see the brand-entries candidate).
- Dynamic use checked: Pattern search only. Branches made unreachable by types or by values that never occur at run time need a coverage run; no coverage provider is in the repository (goals/architecture-audit.md Context), so this is not measured.
- Reduction: not quantified — no coverage tool

## Obsolete compatibility code

### BLOAT-029 — `legacy()` catalog variants over the old template list

- Classification: **unverified**
- Removable: **unverified** — template ids are a saved-data interface; a model question (ADR-011)
- Files: `src/core/catalog/helpers.ts`, `src/core/design.ts`, `src/core/catalog/storage.ts`, `src/core/catalog/furniture.ts`, `src/core/catalog/kitchen.ts`
- Symbols: `legacy`, `templates`
- Evidence: `legacy(id)` (src/core/catalog/helpers.ts:153) builds a catalog variant from the older `templates` array (src/core/design.ts:356); 8 variants use it (for example src/core/catalog/storage.ts:50, src/core/catalog/furniture.ts:67, src/core/catalog/kitchen.ts:519). The array is still read directly by the store's first design (src/store/designStore.ts:456), the room fill (src/core/roomfill.ts:215), the assistant's action list (src/store/assistantActions.ts:87) and the print sheet (src/ui/PrintSheet.tsx:220).
- Dynamic use checked: Re-checked for review pass 2 with `git grep -n -w -F <name>` at the baseline commit, in three scopes: production (`src`, `packages/*/src`, `supabase`), tools and configuration (`tools`, `scripts`, `vite.config.ts`, `eslint.config.js`, `index.html`, `csp.ts`, `package.json`, `.github`) and tests. `legacy` occurs on 17 lines of 8 production files. A whole-word search for `templates` does not settle anything (161 lines in 36 production files); its four direct readers are the ones the evidence cites. Template ids are stored in saved designs' origins and in assistant plans, so the ids are a public interface (ADR-032 keeps them, src/core/catalog/helpers.ts:152). Two catalogues of starting pieces exist; whether one can go is a model question (ADR-011) and was not judged.
- Reduction: not quantified — ids are stored in documents

## Dependency bloat

### BLOAT-030 — `three-mesh-bvh` and `xatlas-web` are declared, never imported, and required as peer dependencies

- Classification: **confirmed**
- Removable: **no** — peer dependencies of `three-gpu-pathtracer`: they must stay declared while it stays
- Files: `package.json`, `src/viewer/pathtrace.ts`, `src/viewer/pathtraceGpu.ts`
- Symbols: `three-mesh-bvh`, `xatlas-web`
- Evidence: package.json:49 and package.json:50 declare them; no file in src, packages, supabase, tests, tools or scripts imports either (ripgrep, 0 hits outside package.json). They are the peer dependencies of `three-gpu-pathtracer` (pnpm-lock.yaml:2833 to pnpm-lock.yaml:2836 list `three-mesh-bvh: '>=0.9.17'` and `xatlas-web: ^0.1.0` under its `peerDependencies`; the installed manifest, outside the tracked tree, says the same), which is imported at src/viewer/pathtrace.ts:16 and src/viewer/pathtraceGpu.ts:2 and was added with them by ADR-068.
- Dynamic use checked: `git grep -n "three-mesh-bvh\|xatlas-web"` at the baseline in src, packages, supabase, tests, tools, scripts and vite.config.ts prints nothing; pnpm-lock.yaml and `node_modules/three-gpu-pathtracer/package.json` read for the peers (re-checked for review pass 2). Whether the path tracer loads `xatlas-web` at run time on the paths this app uses was not traced inside the library. As peers they must stay declared while the path tracer stays; they are listed so nobody removes them on a 'no import' report.
- Reduction: not quantified — not removable alone

### BLOAT-031 — The path tracer: two engines, 489 kB of lazy chunks

- Classification: **probable**
- Removable: **unverified** — the user's call between two engines
- Files: `package.json`, `src/viewer/pathtrace.ts`, `src/viewer/pathtraceGpu.ts`, `src/ui/RenderDialog.tsx`
- Symbols: `three-gpu-pathtracer`
- Evidence: `three-gpu-pathtracer` (package.json:48) is reached only through `import('../viewer/pathtrace')` when the user presses Render (src/ui/RenderDialog.tsx:79) and the WebGPU engine through a second dynamic import (src/viewer/pathtrace.ts:67). The build gives `pathtrace` 208 432 bytes and `pathtraceGpu` 280 802 bytes (data/metrics.json, bundle), both lazy, neither in the entry.
- Dynamic use checked: Both imports are dynamic and literal. Answered in review pass 4 from the configuration: the precache glob takes every `js` file up to 4 MiB (vite.config.ts:47, vite.config.ts:48), and both chunks are under that, so the service worker downloads them in the background for an installed or returning user (the offline rule), and the press of Render then reads them from the cache; on a first visit before the service worker has finished they are fetched on first use. The repository's precache test names the 3D chunks but not these two (tests/precache.test.ts:34), and the audit build's `sw.js` was not re-read for them. The dependency is used; the question is only whether two engines are both wanted, which is the user's call.
- Reduction: 76 lines — src/viewer/pathtraceGpu.ts (76 lines) if the WebGPU engine were dropped; a product decision, not a cleanup

### BLOAT-032 — `@react-three/drei` is imported for four components

- Classification: **unverified**
- Removable: **unverified** — a measurement lead; ADR-013 fixes drei as part of the stack
- Files: `package.json`, `src/viewer/ViewerScene.tsx`
- Symbols: `ContactShadows`, `Html`, `Line`, `OrbitControls`
- Evidence: The only import of `@react-three/drei` (package.json:41) is src/viewer/ViewerScene.tsx:3: `ContactShadows, Html, Line, OrbitControls`. The build has a `react-three` chunk of 180 333 bytes and a `Line2` chunk of 43 959 bytes (data/metrics.json, bundle).
- Dynamic use checked: Graph: one static edge, inside the lazy `Viewer3D` chunk (src/ui/shell/ViewerSlot.tsx:7). How many bytes drei itself contributes was not measured (per-module bundle contribution is under `unavailable` in data/metrics.json), and ADR-013 fixes drei as part of the stack. Listed as a measurement lead only.
- Reduction: not quantified — per-module bytes not measured

### BLOAT-033 — `@anthropic-ai/sdk` in devDependencies serves one evaluation script

- Classification: **confirmed**
- Removable: **no** — the package is used by the evaluation script
- Files: `package.json`, `scripts/assistant-eval.mjs`, `supabase/functions/assistant/index.ts`
- Symbols: `@anthropic-ai/sdk`
- Evidence: package.json:54 declares it as a devDependency; its only importer in the Node workspace is a dynamic import in scripts/assistant-eval.mjs:36. The backend function imports its own copy by Deno specifier, `npm:@anthropic-ai/sdk@1.11.0` (supabase/functions/assistant/index.ts:7), so the version is pinned in two places. Nothing under src or packages imports it (graph), so it is not in the app bundle; the network-boundary rule (ADR-239) holds.
- Dynamic use checked: Graph external edges; ripgrep for the name in every tracked source and configuration file. It is used, so not removable; the finding is the double pin and that an 'unused dependency' tool would flag it because the import is dynamic.
- Reduction: not quantified — used

### BLOAT-034 — Font files: legacy `.woff` copies shipped beside `.woff2`

- Classification: **unverified**
- Removable: **unverified** — whether any supported browser still needs `.woff` was not checked
- Files: `src/main.tsx`, `package.json`
- Symbols: `@fontsource/barlow`, `@fontsource/fira-sans`
- Evidence: src/main.tsx:6 to src/main.tsx:15 import ten `@fontsource` stylesheets (four packages, package.json:35 to package.json:38). The build emits 20 `.woff2` files (279 912 bytes) and 20 `.woff` files (236 760 bytes) (data/metrics.json, bundle totals).
- Dynamic use checked: Browsers pick one format from the `@font-face` `src` list at run time; answered in review pass 4 from the configuration: the precache glob names `woff2` and not `woff` (vite.config.ts:47), so the `.woff` files are not precached and a browser downloads one only if it picks that format; the 20 `.woff2` files (279 912 bytes) are precached. No source line is involved; the lead is 236 760 bytes of assets that are emitted and, in a browser that reads `.woff2`, never fetched (theoretical: no network trace was taken).
- Reduction: not quantified — asset bytes, not lines

## Barrel-file complexity

### BLOAT-035 — `src/core/project.ts` is a barrel that half the code bypasses

- Classification: **confirmed**
- Removable: **unverified** — a choice between two consistent import rules; about 206 test imports would change
- Files: `src/core/project.ts`, `src/core/projectDoc.ts`, `src/core/projectPlace.ts`, `src/core/projectMove.ts`, `src/core/projectRuns.ts`, `src/core/projectModel.ts`, `src/core/projectValidate.ts`, `src/core/projectProfiles.ts`, `src/core/projectWorktops.ts`
- Evidence: src/core/project.ts is 18 lines: eight `export * from` lines (src/core/project.ts:11 to src/core/project.ts:18) left by the pure-move split of 2026-11-10 (docs/research/2026-11-09-cleanup-audit.md:176). The graph has 55 production and 206 test edges into the barrel and 184 production edges straight into the eight parts (`projectDoc` 73, `projectPlace` 34, `projectMove` 28, `projectModel` 21, `projectWorktops` 9, `projectRuns` 8, `projectProfiles` 7, `projectValidate` 4). The same symbol therefore has two import paths, and a name's real owner is hidden from the 261 barrel importers. Four of the parts sit in one import cycle with `variables.ts` (data/dependency-graph.json, cycles).
- Dynamic use checked: Graph edges by kind; `export *` re-exports were followed for the symbol analysis. Tests use the barrel almost exclusively, so removing it rewrites about 206 test imports; keeping it and forbidding direct part imports is the opposite, equally consistent choice. No lines to gain either way.
- Reduction: not quantified — 18 lines; the cost is the two paths, not the size

### BLOAT-036 — Five more `export *` pass-throughs left by file splits

- Classification: **probable**
- Removable: **unverified** — two of the pass-throughs are deliberate; the others keep old import paths working
- Files: `src/core/variables.ts`, `src/store/designStore.ts`, `src/viewer/Viewer3D.tsx`, `src/ui/Project.tsx`, `src/core/nesting/index.ts`, `src/core/catalog/index.ts`, `src/core/types.ts`
- Evidence: `export * from './variableCore'` (src/core/variables.ts:43; 13 production importers of `variables`, 6 direct of `variableCore`), `export * from './designState'` (src/store/designStore.ts:110; 84 and 7), `export * from './ViewerScene'` (src/viewer/Viewer3D.tsx:610), `export * from './RoomDrawings'` (src/ui/Project.tsx:2247), `export * from '@furniture-builder/nesting'` (src/core/nesting/index.ts:5; the bridge is bypassed: nine other production files import the package directly — src/core/nesting/fromDesign.ts:5, src/core/optimizer.ts:7, src/core/projectEstimate.ts:6, src/core/projectProfiles.ts:16, src/core/projectValidate.ts:23, src/store/useView.ts:5, src/ui/Optimizer.tsx:13, src/ui/Sheets.tsx:5 and src/ui/useNesting.ts:5 — while five import through the bridge: src/core/projectProfiles.ts:14, src/core/projectValidate.ts:21, src/ui/Optimizer.tsx:3, src/ui/PrintSheet.tsx:5 and src/ui/useNesting.ts:4. Measured with `git grep -n "from '@furniture-builder/nesting" -- src packages supabase`; corrected after review pass 2, the first version said no production file imports the package directly), `export * from './types'` (src/core/catalog/index.ts:14) and the type re-exports of src/core/types.ts:7 and src/core/types.ts:22 (160 production importers).
- Dynamic use checked: Graph edges; the component files `Viewer3D.tsx` and `Project.tsx` re-export a whole sibling so that old import paths keep working, which also defeats React Fast Refresh's component-only rule (not verified in a dev run). `src/core/nesting/index.ts` is the documented bridge to the package (ADR-279) and `src/core/types.ts` the documented type entry; those two are deliberate. The bridge is not the only way in, though: eight of the nine direct imports are type-only and one is a value import (`nest`, src/core/projectEstimate.ts:6), and three files use both routes. Whether ADR-279 means the bridge to be the single entry was not read in the ADR.
- Reduction: not quantified — a handful of lines; the cost is indirection

## Oversized components

### BLOAT-037 — `EditorWork`: the editor shell mixes six concerns in one 430-line component

- Classification: **confirmed**
- Removable: **no** — a size and mixed-concerns fact, not dead code
- Files: `src/ui/shell/EditorWork.tsx`
- Symbols: `EditorWork`
- Evidence: `EditorWork` (src/ui/shell/EditorWork.tsx:190) is 430 lines, cyclomatic 86, with 11 `useState`, 5 effects, 5 refs and 12 store selectors (measured from the baseline file). Read in the source: the 2D/3D/Both view choice (src/ui/shell/EditorWork.tsx:228), the phone sheet stops (src/ui/shell/EditorWork.tsx:231), the canvas-editor card with its height, anchor and keyboard inset (src/ui/shell/EditorWork.tsx:253 to src/ui/shell/EditorWork.tsx:255), lens requests from the drawing (src/ui/shell/EditorWork.tsx:259), the output lenses (src/ui/shell/EditorWork.tsx:257) and the layout markup for both flag states (src/ui/shell/EditorWork.tsx:448).
- Dynamic use checked: Confirmed here is the measured size and the six concerns read in the source, not that code can go: it is not a removal candidate, and nothing dynamic applies. Part of the size is the `fb:canvasEditor` double path. Splitability is S3-A's subject.
- Reduction: not quantified — size alone is not a finding

### BLOAT-038 — `CatalogPage`: data loading, file import/export, two layouts and paging in one 575-line component

- Classification: **confirmed**
- Removable: **no** — a size and mixed-concerns fact, not dead code
- Files: `src/ui/CatalogPage.tsx`
- Symbols: `CatalogPage`
- Evidence: `CatalogPage` (src/ui/CatalogPage.tsx:100) is 575 lines with 8 `useState`, 3 effects, 11 `getState()` calls and 4 `await`s. It holds the source tabs (src/ui/CatalogPage.tsx:188), the template-file import with its error texts (src/ui/CatalogPage.tsx:258), the brand list (src/ui/CatalogPage.tsx:469), both the finder and the grouped layout (src/ui/CatalogPage.tsx:505) and grouping (src/ui/CatalogPage.tsx:176). The file is 1 734 lines with 13 more components in it.
- Dynamic use checked: Loaded lazily as its own chunk (30 677 bytes, data/metrics.json). Confirmed here is the measured size and the concerns read in the source, not that code can go: it is not a removal candidate.
- Reduction: not quantified — size alone is not a finding

### BLOAT-039 — `RoomPlan`, `Elevation`, `Viewer3D`, `MaterialFields`, `RoomSection`: drawing, pointer handling and store writes in one function each

- Classification: **probable**
- Removable: **no** — size and mixed-concerns facts, not dead code
- Files: `src/ui/RoomDrawings.tsx`, `src/ui/Elevation.tsx`, `src/viewer/Viewer3D.tsx`, `src/ui/MaterialDialog.tsx`, `src/ui/Project.tsx`
- Symbols: `RoomPlan`, `Elevation`, `Viewer3D`, `MaterialFields`, `RoomSection`
- Evidence: Measured from the baseline files: `RoomPlan` src/ui/RoomDrawings.tsx:106, 757 lines, 26 store selectors, 4 `addEventListener`, 6 refs; `Elevation` src/ui/Elevation.tsx:90, 737 lines, 16 selectors, 5 layout effects; `Viewer3D` src/viewer/Viewer3D.tsx:87, 522 lines, cyclomatic 122, 19 selectors; `MaterialFields` src/ui/MaterialDialog.tsx:108, 501 lines, 12 `useState`, 9 `useMemo`; `RoomSection` src/ui/Project.tsx:1726, 518 lines, 7 `useState`, 5 `await`s (it also imports a room scan, src/ui/Project.tsx:1838). `Elevation` repeats its handle-hole drawing at src/ui/Elevation.tsx:490 and src/ui/Elevation.tsx:874 (`pnpm dups`, 10 blocks) and `Inspector.tsx` its Stands-on control at src/ui/Inspector.tsx:1310 and src/ui/Inspector.tsx:1803 (13 blocks).
- Dynamic use checked: The mixed concerns are inferred from the hook and selector counts and the cited lines; the bodies were not read in full here (S2-C and S2-D own that reading). Not removal candidates.
- Reduction: 40 lines — the two in-file repeats only: about 20 code lines in `Elevation.tsx` and 20 in `Inspector.tsx` (half of what `scripts/dups.py` covers)

## Oversized hooks

### BLOAT-040 — `usePieceDrag`: a 213-line hook with eight window listeners

- Classification: **probable**
- Removable: **no** — a size fact, not dead code
- Files: `src/viewer/pieceDrag.ts`
- Symbols: `usePieceDrag`
- Evidence: `usePieceDrag` (src/viewer/pieceDrag.ts:80) is 213 lines with 2 effects, 4 refs, 8 `addEventListener` calls and 3 direct `getState()` reads: pointer capture, snapping, the Alt and Move-alone rule and the store write live in one closure. The next largest hooks are the two wall drags (136 and 135 lines, see the duplicate candidate); the other 79 hooks in src are under 100 lines (measured by brace matching from each `use*` declaration).
- Dynamic use checked: Hook sizes are measured; the concerns are read from the counts and the hook's header, not from a full reading (S2-D). Not a removal candidate.
- Reduction: not quantified — size alone is not a finding

## Documentation duplication

### BLOAT-041 — `docs/research/ui-capture`: 322 generated capture files, 25.7 MB

- Classification: **confirmed**
- Removable: **unverified** — deleting files is the user's decision; citations of single captures were not checked
- Files: `docs/research/ui-capture`, `tools/capture/capture.mjs`, `tools/capture/flows3.mjs`, `CLAUDE.md`
- Evidence: Of the 356 tracked files under docs/research, 322 are in `ui-capture/` (164 element-box JSON files with 362 813 lines, 158 PNG screenshots; 25 710 118 bytes), written by `pnpm browser:capture` (tools/capture/capture.mjs:12, tools/capture/flows3.mjs:22) and allowed to be committed (CLAUDE.md:99). Six files are byte-identical copies of another capture (same git blob). The remaining 34 files are the written research (637 179 bytes).
- Dynamic use checked: ripgrep for `ui-capture` in src, tests, scripts and configuration: only the capture tools write there and nothing reads it at build or test time. Whether a design review or an open ADR still cites individual captures was not checked file by file; deleting is the user's decision (CLAUDE.md, Always pick: deleting files is asked).
- Reduction: not quantified — 362 813 JSON lines and 158 images (`git ls-tree` + `wc -l`); generated data, not source, so it is kept out of the line totals

### BLOAT-042 — Imported agent files describe another stack

- Classification: **confirmed**
- Removable: **no** — live agent definitions under third-party licences
- Files: `.claude/agents`, `CLAUDE.md`
- Evidence: `.claude/agents` holds 41 files, 16 596 lines, imported from two kits (CLAUDE.md:68). 25 of them name Context7 (215 lines), 24 name `mcp__` tools (236 lines), 23 name Next.js or tRPC and 4 name Knip (128 lines) — tools the project guide says to skip (CLAUDE.md:155). This audit's own agent file required Knip and Context7 steps that do not exist here.
- Dynamic use checked: ripgrep counts over `.claude/agents`. The files are loaded as agent definitions by the tool, so they are live configuration, and the kits' licences ask for their notices to stay; trimming them is editing third-party text. The cost is that every delegation must restate what to skip.
- Reduction: not quantified — not judged line by line

### BLOAT-043 — `CLAUDE.md` against the skills: little repeated text

- Classification: **confirmed**
- Removable: **no** — little repeated text was found
- Files: `CLAUDE.md`, `.claude/skills/build/SKILL.md`, `.claude/skills/maker/SKILL.md`
- Evidence: Measured as shared 10-word sequences: the two closest skills, `build` and `maker`, share 39 each with `CLAUDE.md` (5 998 words); `goal-runner` 14, `catch-up` 13, all others under 10. `docs/architecture.md` shares 5. The eight `ecc-*` guidance skills (3 738 lines) share one 162-sequence block with each other, their common header.
- Dynamic use checked: Word-sequence overlap finds copied text, not rules restated in other words (the flow modes are described in `CLAUDE.md` and again in the `build`, `ff` and `auto` skills in different wording); that was not measured.
- Reduction: not quantified — no significant copied text found

## Not bloat

Things that look removable to a static report and are required. None of them is a candidate.

| What | Where | Why it stays |
| --- | --- | --- |
| Thirteen Dexie versions that repeat the whole table list (`pnpm dups`: 6 blocks, 77 code lines) | `src/persist/db.ts:111` to `src/persist/db.ts:242` | A shipped Dexie version is never edited (ADR-012); each version restates every table by Dexie's design. |
| Tables of the retired Feature Research page, no longer read or written | `src/persist/db.ts:94`, `src/persist/db.ts:95`, `src/persist/db.ts:96`, `src/core/backup.ts:33`, `src/core/backup.ts:154` | Rows the app cannot read are never deleted, and backups must carry them (ADR-012). |
| Readers and version gates for older design, project and template documents | `src/core/projectTemplate.ts:439` to `src/core/projectTemplate.ts:444`, `src/core/design.ts:1185`, `src/core/projectValidate.ts:191` | A new document shape keeps its old readers (ADR-011). No old-document reader is flagged anywhere in this audit. |
| `ArgSpec` and `ActionSpec` declared in the backend function and again in the app | `supabase/functions/assistant/prompt.ts:11`, `src/core/assistant.ts:9` | The function is deployed on its own (Deno, `npm:` imports at `supabase/functions/assistant/index.ts:7`) and imports nothing from `src`; the app must not import the backend (ADR-002, ADR-239). Whether a test pins the two shapes together was not found in the repo. |
| `three-mesh-bvh`, `xatlas-web` with no import | `package.json:49`, `package.json:50` | Peer dependencies of `three-gpu-pathtracer` (ADR-068). |
| `@testing-library/dom`, `workbox-window` with no import | `package.json:56`, `package.json:76` | Peers of `@testing-library/react` and of `vite-plugin-pwa` (which serves `virtual:pwa-register`, `src/main.tsx:23`). |
| `jsdom`, `playwright-core`, `prettier`, `fake-indexeddb` | `package.json:66`, `package.json:68`, `package.json:69`, `package.json:70` | The Vitest environment (`vite.config.ts:95`), the browser harness (`tools/lib/harness.mjs:7`), the format scripts (`package.json:23`) and 91 storage tests. |
| The 2.7 MB seller catalog | `src/core/sellers/index.ts:21` | Loaded by a dynamic `?raw` import only when a seller list is opened; it is data, and its own lazy chunk. |
| The Russian dictionaries repeat each other's shape | `packages/i18n/src/ru/index.ts:1` | Repetition by design; `scripts/dups.py:18` leaves them out, and the translation rule requires an entry per text. |
| `HANDED_FIELDS`, used by no production code | `src/core/arrange.ts:38` | A checklist that `tests/arrange.test.ts:306` enforces against every product kind, so a new kind cannot be mirrored half-way. |
| The remaining `RoomFill` / `WallFill` overlap (11 blocks, 38 code lines) | `src/ui/RoomFill.tsx:49`, `src/ui/WallFill.tsx:27` | Judged in the earlier audit: the shared parts moved to `src/ui/fillParts.tsx`, the rest differs for real (`docs/research/2026-11-09-cleanup-audit.md:158`). Not re-opened. |
| Other `fb:` keys in localStorage | `src/langInit.ts:10`, `src/store/useTheme.ts:9`, `src/store/useLook.ts:10`, `src/store/useSnap.ts:10`, `src/store/useSolidWalls.ts:9`, `src/store/uiStore.ts:25`, `src/ui/CountStepper.tsx:12`, `src/ui/FindAction.tsx:140`, `src/store/designStore.ts:135`, `src/store/accountStore.ts:58`, `src/store/assistantStore.ts:19` | User preferences and session records, not feature flags: each selects a setting, not an old implementation. (`fb:lens` at `src/ui/CanvasEditor.tsx:407` is an event name, not a storage key.) |
| `src/core/nesting/index.ts` re-exporting the package | `src/core/nesting/index.ts:5` | The documented bridge between the core and `@furniture-builder/nesting` (ADR-279); it also adds the cut-list bridge (`src/core/nesting/index.ts:19`). |

## Limitations

- **Static evidence.** Symbol use comes from the import graph and whole-word search. A type used through inference, a name built at run time, or a property reached through an object is not seen. Hence no "no importer" item is above probable.
- **Not run:** a browser (the three flags' old paths, the duplicated CSS, the drags), a coverage tool (none in the repository), the deployed backend function, the service-worker precache list. Each affected candidate says so.
- **Estimates.** Reductions marked "estimate" or "by reading" were counted by eye from the cited ranges; the exact ones say how they were counted.
- **Not compared rule by rule:** the three large validators (duplicate validation), and how much of `CatalogPage` and `EditorWork` belongs only to an old flag path.
- **Mixed concerns of large components** other than `EditorWork` and `CatalogPage` are inferred from measured hook and selector counts, not from a full reading; S2-C and S2-D own those files.
- **Checks run for this batch:** `pnpm dups` (216 blocks in `src/`, 0 in `packages` and `supabase`), `pnpm exec vitest run tests/dead-code.test.ts` (3 passed), `pnpm lint` (exit 0). Nothing was installed and no file outside this document and its JSON was written.
