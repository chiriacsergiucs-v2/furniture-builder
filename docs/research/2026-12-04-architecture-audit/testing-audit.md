# Testing audit (batch S2-F)

Requirement sections 4 (testing architecture) and 12. Audited commit: `ddd58af97be690e57ab149caecd7488cc2e07fe9`.
Machine-readable map: [data/test-map.json](data/test-map.json). Tooling, scripts and CI: [modules/tooling.md](modules/tooling.md).

Every statement carries one of three labels: **measured** (a script or command counted it in this session),
**verified by reading** (the cited lines were read), **theoretical** (a judgement or proposal, not observed).
No test was run for this audit; nothing below says a test passes or fails.

## 1. Method and its limits

- **Measured.** A throwaway script (TypeScript compiler API, kept outside the repository) parsed the 349
  `*.test.ts` / `*.test.tsx` files of the commit: static imports, `export … from`, `import()`, `vi.mock` and
  `vi.importActual` targets, `describe` / `it` titles, the header comment, and string literals that name a tracked
  path. Relative specifiers and `@furniture-builder/*` specifiers were resolved to tracked files.
- **`protects`** in the map = production files the test imports (value or type), plus production files imported by
  the helpers it uses (`tests/helpers`, `tests/fixtures`, `tests/find-it/setup.tsx`), minus modules replaced whole
  by `vi.mock`. For guard and tooling tests it also lists the files and folders the test reads from disk.
- **`type`** is one primary class per file, assigned by hand from the file name, header and titles (section 3).
  `tags` are mechanical (uses fake IndexedDB, renders React, reads files, seeded fuzz, golden switch).
- **Limits.**
  1. An import is not proof of behavioural coverage; a file missing from every `protects` list may still run under
     many tests through other modules (section 5 quantifies this).
  2. The 120 find-it files render the whole app from `src/ui/App.tsx` (tests/find-it/setup.tsx:107). Their
     `protects` name that entry and what they import directly, not every component they walk through. Which
     components a find-it file exercises is in its `behaviour` line only.
  3. `cases` counts `it()` / `test()` call sites with a literal title: 2241 (**measured**). `it.each` and
     `describe.each` rows are not multiplied, so the number of executed cases is higher (every find-it file runs at
     two widths, tests/find-it/setup.tsx:26).
  4. The `behaviour` lines come from each file's header comment or its first titles; 349 files were not each read in
     full. The primary `type` of a file that mixes kinds (most do) is a judgement.
  5. **Test coverage % is not measured.** No coverage provider is installed (`package.json` has no
     `@vitest/coverage-*` entry; `data/metrics.json` lists it under `unavailable`). No estimate is given.

## 2. Suite structure: what runs where

### 2.1 Vitest projects (verified by reading `vite.config.ts`, lines 72 to 100)

| Project | Include | Environment | Isolation | Files (measured) |
| ------- | ------- | ----------- | --------- | ---------------- |
| `unit` | `tests/**/*.test.{ts,tsx}` and `packages/*/tests/**/*.test.{ts,tsx}`, minus `tests/find-it/**` | `node`; a file opts into jsdom with a `@vitest-environment jsdom` pragma (39 files, measured) | per file (the default) | 229 |
| `find-it` | `tests/find-it/**/*.test.tsx` | `jsdom` | `isolate: false`: files share one module registry | 120 |

- Both projects share `testTimeout: 30000` and one setup file, which loads the print-language tables once
  (tests/setup-print.ts:4). So every test file, pure core ones included, imports `packages/i18n`.
- With isolation off, the find-it project relies on each test resetting state itself: `renderApp` makes a fresh
  IndexedDB, resets the URL and calls `vi.resetModules()` (tests/find-it/setup.tsx:90 and
  tests/find-it/setup.tsx:94), and one `afterEach` clears the DOM, `localStorage`, spies and stubbed globals
  (tests/find-it/setup.tsx:80). **Theoretical:** a find-it file that leaves a timer, a listener on `window` or a
  module-level variable outside the reset module graph can affect the next file; no instance was looked for.
- The two workspace packages have their own `test` script (`vitest run`), but the root project already includes
  their tests, so CI runs them through the root command.

### 2.2 CI (`.github/workflows/ci.yml`, verified by reading)

| Job | Runs | Skipped when |
| --- | ---- | ------------ |
| `ship-check` | reads the head commit subject and the changed paths; sets `skip`, `docs_only`, `core_only` | never |
| `checks` | `pnpm lint` (.github/workflows/ci.yml:143), `pnpm format:check`, `pnpm typecheck`, `pnpm docs:check` (.github/workflows/ci.yml:161) | ship pull request; lint and typecheck skipped when docs-only |
| `test` | `pnpm test --shard=N/3` on a 3-way matrix, `fail-fast: false` (.github/workflows/ci.yml:184, .github/workflows/ci.yml:208) | ship pull request; docs-only |
| `build` | `pnpm build:ci`, then three build guards with `REQUIRE_DIST=1` (.github/workflows/ci.yml:244) | ship pull request; docs-only |
| `id-check` | `scripts/id_collision_hook.py --ci` (.github/workflows/ci.yml:222) | pushes to `main` |
| `verify` | fails unless every job above succeeded, or was skipped for a docs-only change (.github/workflows/ci.yml:265) | ship pull request |
| `ship-docs-check` | `scripts/check-docs.py` only (.github/workflows/ci.yml:114) | everything that is not a ship pull request |

Shortcuts, each a place where less than the full suite gates a merge (**verified by reading**):

- **Ship pull request.** When the head commit subject starts with `Ship ADR-`, `checks`, `test`, `build` and
  `verify` are all skipped and only the docs check runs (.github/workflows/ci.yml:37,
  .github/workflows/ci.yml:110). The rule reads the subject of the last commit only, so a pull request whose last
  commit is a ship commit skips the suite for its earlier commits too. Pushes to `main` always run everything
  (.github/workflows/ci.yml:35), so this is caught after the merge, not before.
- **Docs-only.** A pull request touching only the paths of the matcher (.github/workflows/ci.yml:58) runs
  `format:check` and `docs:check`. The matcher is unit-tested from Python (scripts/test_ci_docs_only.py:30), and
  that test also checks that no code reads a docs-only file (scripts/test_ci_docs_only.py:64).
- **Core-only.** A pull request whose changed paths are all under `src/core/` (or docs-only) runs
  `vitest --changed` against the base, shard by shard (.github/workflows/ci.yml:87,
  .github/workflows/ci.yml:204). **Theoretical risk:** `--changed` follows the import graph, so the guard tests
  that read source as text and import nothing from it (tests/core-boundary.test.ts:74,
  tests/dead-code.test.ts:28 and the Russian-entry guard at tests/dead-code.test.ts:60) are not selected for a
  core-only change; tests/diagnostic-codes.test.ts:1 scans all of `src/` but imports two core files, so it is
  selected only when one of those two changes. All of them run on the push to `main`. Not verified by running
  vitest.
- **Deploy** starts only after CI completed with success on a push to `main`
  (.github/workflows/deploy.yml:22); it rebuilds and does not test again.

What does **not** run in CI (**verified by reading**):

- The 101 browser scripts `tools/*/find-it*.mjs` (25 463 lines, **measured**) and `pnpm regress`
  (tools/regress.mjs:1: "on request only (not in CI)"). They are the only end-to-end tests and the only tests of
  layout, CSS, WebGL and the 3D view.
- The deep fuzz run (`FUZZ_N=30000`); CI runs the default size (tests/fuzz.test.ts:717).
- `scripts/assistant-eval.mjs` (billed, needs a key, scripts/assistant-eval.mjs:6).
- `tools/supabase/test-sql.sh` (the SQL tests of the backend).
- In the `test` job there is no `dist`, so the three build guards skip there (tests/bundle-boundary.test.ts:21,
  tests/precache.test.ts:23, tests/bundle-cyrillic.test.ts:45) and run for real only in the `build` job, where
  `REQUIRE_DIST` turns a missing build into a failure (tests/bundle-boundary.test.ts:18).

### 2.3 Locally

`pnpm test` is the whole vitest suite. The project guide asks for `pnpm exec vitest related --run <changed files>`
before a push and leaves the full suite to CI (CLAUDE.md, _Commands_). `vitest related` has the same blind spot as
`--changed` for text-scanning guards (**theoretical**).

## 3. Test inventory by type (measured counts; type assigned by hand)

| Type | Files | Lines | `it` sites | What it is here |
| ---- | ----- | ----- | ---------- | --------------- |
| component-find-it | 120 | 10 869 | 262 | jsdom acceptance through the whole app, by role and visible text, at 1280 and 390 px |
| geometry | 47 | 13 820 | 668 | panel boxes, shapes, turned boxes, room scans, snapping, dragging, wall and room fill |
| domain-calculation | 43 | 10 164 | 435 | cut list, hardware, shopping, prices, sellers, wizard engine, nesting, assembly, texts |
| component | 28 | 5 022 | 192 | `.tsx` tests outside find-it: one component, or the app at one width, with stores preset |
| integration | 24 | 5 338 | 239 | store actions over core and (fake) storage, no rendering: undo, locks, links, templates |
| unit | 24 | 1 835 | 131 | one small pure module |
| regression | 17 | 1 341 | 54 | pins of one reported fault (a G id, a security fix, a UI-audit item) |
| persistence | 15 | 3 541 | 128 | Dexie upgrades, backup and restore, file round trips, `localStorage` |
| guard | 15 | 1 654 | 65 | structure rules read from source, config or the build output |
| golden | 6 | 718 | 16 | byte-for-byte comparison with a committed file |
| performance | 6 | 811 | 30 | build counts, render counts, resource counts, one wall-clock bound |
| tooling | 3 | 278 | 12 | tests of scripts in `tools/` and `scripts/` |
| fuzz | 1 | 1 400 | 9 | seeded property tests of the geometry core |
| end-to-end (browser) | 0 `*.test` files | — | — | 101 scripts under `tools/`, outside vitest and CI (section 2.2) |

Total: 349 files, 56 791 lines counted by the script over the test files alone.

### 3.1 Unit, domain calculation and geometry

- **Verified by reading the imports.** The pure core is tested without React: 152 test files import
  `src/core/design.ts`, 123 the project barrel `src/core/project.ts`, 72 `src/core/build.ts`. The common shape is
  "make a design, call `buildModel`, assert panels, rows or diagnostics" (for example tests/core.test.ts:1 and the
  36 construction cases in tests/constructions.test.ts:1).
- The nesting package is tested on its own (packages/nesting/tests/nesting.test.ts:200 is its seeded fuzz against
  the independent validator) and through the bridge (tests/nesting-jobs.test.ts:1, tests/nesting-golden.test.ts:1).
- The i18n package has two small tests of its own (packages/i18n/tests/i18n.test.ts:1); the completeness of the
  Russian tables is checked from the app side (tests/i18n-data.test.ts:1, tests/i18n-wizard.test.ts:1) and by
  `pnpm typecheck` (a missing key fails compilation, per the project guide).

### 3.2 Integration (store level)

- 103 test files import `src/store/designStore.ts` (**measured**). They call `useDesign.getState()` actions and
  assert the resulting project, the notice text and the undo behaviour (tests/project-undo.test.ts:17,
  tests/store-shape.test.ts:35).
- A de-facto contract test already exists: every store action must be in the assistant's action catalog or be
  excluded with a reason (tests/assistant.test.ts:27). It fails when an action is added or renamed without that
  decision.

### 3.3 Component tests

- **Find-it (120 files).** One helper renders the bare app (tests/find-it/setup.tsx:88) and offers shared steps.
  ESLint refuses `querySelector` under `tests/find-it/` (`eslint.config.js`, line 101), so the tests bind to roles
  and visible text, not to component structure. That makes them good characterization tests for a refactor that
  keeps the UI text: they do not care which file a control lives in.
- **What the find-it helper turns off (verified by reading).** `renderApp` stores `fb:canvasEditor = off`,
  `fb:catalogFinder = off` and, unless the test chose, `fb:newWizard = off` (tests/find-it/setup.tsx:97,
  tests/find-it/setup.tsx:99, tests/find-it/setup.tsx:102). The comments there say all three are the app's
  defaults. So the jsdom acceptance suite walks the phone **sheet** editor, the **grouped** catalog and the
  **step-by-step** wizard; the shipped defaults are reached only by the files that switch them back
  (tests/find-it/wizard-rework.test.tsx:26, tests/find-it/finder-start-from.test.tsx:14). The canvas editor flag is
  set unconditionally, and the only test file importing `src/ui/CanvasEditor.tsx` tests its pure parts
  (tests/canvas-editor.test.ts:1); tests/structure-tree.test.tsx:1 is the one other test file that mentions the
  canvas editor. The canvas editor's rendered behaviour is covered by browser scripts that CI does not run
  (13 scripts set the flag or pass `appDefault`, **measured** by grep).
- **The 3D view is a stub** in every app-level jsdom test (tests/find-it/setup.tsx:29), and jsdom has no canvas
  context (tests/find-it/setup.tsx:66) and applies no CSS (tests/find-it/setup.tsx:2).
- **Other component tests (28 files).** Either a single component with preset stores
  (tests/enter-and-focus.test.tsx:45, tests/size-lock-note.test.tsx:1, tests/roving-segmented.test.tsx:1), or the
  app at 1280 px for failure paths that need a mocked storage or backend (tests/audit-saving.test.tsx:1). The AR
  tests simulate WebXR frame by frame (tests/ar-placement.test.tsx:1).

### 3.4 End-to-end

- **Verified by reading.** There is no committed browser suite in the vitest sense (ADR-015 in the project guide).
  The browser scripts are plain Node programs sharing one harness (tools/lib/harness.mjs:56) and a runner
  (tools/regress.mjs:46). Each prints PASS/FAIL lines and exits 1 on a failure.
- The harness also forces the sheet editor and the step-by-step wizard unless a script opts out
  (tools/lib/harness.mjs:39), for the reason its comment gives: 70 of 94 scripts timed out behind the canvas
  editor in the run of 2026-11-26. That number is the comment's, not re-measured.
- A vitest guard keeps the scripts runnable from a clean clone: their imports must be declared dependencies and
  they must share the harness (tests/tool-deps.test.ts:48, tests/tool-deps.test.ts:55). Nothing checks that a
  script still passes.

### 3.5 Persistence and serialization

- Dexie upgrades are tested by opening an old-version database by hand and then the app's database
  (tests/templates-local.test.ts:20, tests/recently-deleted.test.ts:94, tests/band-list.test.ts:222,
  tests/backup.test.ts:365). **Measured by grep:** tests open old versions 1, 2, 4, 6, 7, 8, 9, 10, 11 and 12; no
  test opening version 3 or 5 was found. The current schema declares 13 versions (src/persist/db.ts:242 is the
  last). The upgrade tests live in nine feature files; there is no single migration matrix.
- Design documents: literals for every `schemaVersion` from 1 to 15 appear in tests (**measured by grep**; the
  current value is at src/core/design.ts:63). Project documents: versions up to 23 appear
  (src/core/projectDoc.ts:307). They are spread over feature tests in the same way.
- Backup and restore (tests/backup.test.ts:1), import with pictures (tests/picture-import.test.ts:1), share codes
  (tests/share-code.test.ts:1), the sync plan against an in-memory backend (tests/sync.test.ts:1).

### 3.6 Regression, golden and fixtures

| Golden or generated file | Written by | Switch |
| ------------------------ | ---------- | ------ |
| `tests/fixtures/project-rows.golden.json` | tests/project-rows-golden.test.ts:87 | `WRITE_GOLDEN=1` |
| `tests/fixtures/diagnostics-golden.json`, `clearance-golden.json` | tests/diagnostic-golden.test.ts:143 | `WRITE_GOLDEN=1` |
| `tests/fixtures/panel-front-kind-golden.json` | tests/panel-front-kind.test.ts:110 | `WRITE_GOLDEN=1` |
| `tests/fixtures/nesting-golden.json` (13 263 lines) | tests/nesting-golden.test.ts:108 | `WRITE_NEST_GOLDEN=1` |
| `tests/fixtures/mobila-dormitor.project.json` | tests/samples-files.test.ts:15 | `WRITE_SAMPLES=1` |
| `public/catalog/*.svg` | tests/snapshots.test.ts:23 | `WRITE_SNAPSHOTS=1` (`pnpm catalog:snapshots`) |
| the generated block of `docs/catalog.md` | tests/catalog.test.ts:149 | `UPDATE_CATALOG_DOC=1` (`pnpm catalog:docs`) |

- **Verified by reading.** `WRITE_GOLDEN=1` is one switch for three test files, so running the whole suite with
  it rewrites three goldens at once; the nesting golden and the sample file have their own switches. The test that
  writes a golden is the test that reads it, so a regenerated golden always passes: the review of the diff is the
  only control.
- Fixtures and factories: the sample projects (tests/fixtures/mobila.ts:290), a project builder for the Move-to
  tests (tests/fixtures/moveToProject.ts:26), a one-line cabinet patch helper (tests/helpers/cabinet.ts:4), a
  source reader for the guards (tests/helpers/sourceFiles.ts:12), a scanner of warning sites
  (tests/helpers/warningKeys.ts:61) and a GLB room builder (tests/find-it/room-fixture.ts:30). There is no shared
  factory for "a project with N pieces in a room"; many store tests build their own (the duplicate finder reports
  105 repeated 10-line blocks in `tests/`, **measured** with `scripts/dups.py`).

### 3.7 Performance

**Verified by reading.** No benchmark harness. Six files assert counts, and one asserts wall-clock time:

- build counts through a spy: placing 30 items builds each piece once (tests/place-memo.test.ts:41);
- render counts: a notice or a rename does not render the editor panel, drawing or results again
  (tests/app-render-count.test.tsx:50);
- viewer resource sharing: materials and geometries bounded by distinct looks and sizes
  (tests/viewer-resources.test.ts:62);
- the drag-quality budget logic (tests/orbiting.test.ts:1);
- one time bound: an edit of a 60-item project under 150 ms (tests/project-edit-time.test.ts:83). **Theoretical:**
  a wall-clock bound on a shared CI runner can fail without a code change.

Frame rate and draw calls are measured only by on-demand browser scripts that assert nothing by default
(`tools/viewer-profile/find-it.mjs`, `tools/mobile-middle/drag-perf.mjs`).

### 3.8 Guards

| Guard | Rule it holds |
| ----- | ------------- |
| tests/core-boundary.test.ts:74 | no import across a layer boundary; packages import only what they declare (tests/core-boundary.test.ts:158); ESLint enforces the same (tests/core-boundary.test.ts:209); the allowed import cycles, exactly (tests/core-boundary.test.ts:405) |
| tests/layering.test.ts:71 | no `src/ui` import of `persist/db`; the viewer imports nothing from `src/persist` |
| tests/network-boundary.test.ts:40 | no request outside `src/online`; no static import of it |
| tests/dead-code.test.ts:28 | every named export in `src` is used outside its file; every CSS class is produced by code (tests/dead-code.test.ts:43) |
| tests/diagnostic-codes.test.ts:1 | every emitted diagnostic code is listed, and the reverse |
| tests/spacing-tokens.test.ts:1 | no raw length for gap, padding or margin outside `:root` and print |
| tests/store-locations.test.ts:1 | the six small stores and the feature tree live where ADR-236 put them |
| tests/bundle-boundary.test.ts:21, tests/precache.test.ts:23, tests/bundle-cyrillic.test.ts:45 | the entry chunk, the precache list and the Cyrillic budget, read from `dist` |
| tests/security.test.ts:1 | the content security policy built by `csp.ts` |
| tests/incremental-typecheck.test.ts:25 | the CI cache steps around `pnpm typecheck` |
| tests/tool-deps.test.ts:48 | browser scripts import only declared packages |
| tests/rapier-removed.test.ts:1 | one removed dependency stays removed |
| tests/fusion-checklist.test.ts:1 | the numbers in `docs/fusion-check.md` equal the model's |

**Theoretical.** These guards make a decomposition safer and also stiffer: the cycle guard lists the allowed
cycles exactly, and `store-locations` and `layering` name files, so a move that is correct can still fail them.
Each extraction plan should list the guard allowlists it has to edit.

### 3.9 Fuzz and property tests

- tests/fuzz.test.ts:714 is the main property test: random designs must keep every geometric invariant (integer
  millimetres, no overlap, inside the envelope, exact gaps). Its eight other cases cover frames, turned boxes,
  projects, own edits and rooms (tests/fuzz.test.ts:687, tests/fuzz.test.ts:1312). The size comes from `FUZZ_N`,
  default 3000 (tests/fuzz.test.ts:717); the timeout scales with it (tests/fuzz.test.ts:685).
- Seeded property loops also sit inside feature tests: tests/connections.test.ts:381, tests/run-parts.test.ts:267,
  tests/envelopes.test.ts:237, tests/sets.test.ts:418, tests/repairs.test.ts:260, tests/variables.test.ts:236,
  tests/wallfill.test.ts:318 and the nesting package.
- No property-testing library is installed; generators and seeds are hand-written per file (**verified by
  reading** `package.json`). There is no shrinking: a failure reports the seed, not a minimal case.

## 4. Production files with no direct test import

**Measured** (definition in section 1): 169 of 381 production source files (44 040 of 108 734 lines, `wc -l` at the baseline; the first version of this section counted one line too many per file, corrected after review pass 2) are in
no test's `protects` list. This says "no direct test import". It does **not** say the file is untested or broken.

| Reach of those 169 files | Files |
| ------------------------ | ----- |
| re-exported by a file that tests import (a barrel such as `src/core/project.ts` or the `export *` at src/store/designStore.ts:110) | 22 |
| reachable through the imports of files that tests import | 145 |
| not reachable from any test import (`supabase/functions/assistant/index.ts`, `prompt.ts`) | 2 |

| Area | No direct import / files | Lines |
| ---- | ------------------------ | ----- |
| `src/ui` | 75 / 113 | 21 097 |
| `src/core` | 30 / 148 | 8 512 |
| `packages/i18n` (mostly the Russian tables) | 26 / 29 | 7 236 |
| `src/viewer` | 13 / 22 | 4 137 |
| `src/store` | 16 / 41 | 1 691 |
| `packages/nesting` (imported through its index) | 5 / 6 | 999 |
| `supabase/functions` | 2 / 2 | 313 |
| `src/online` | 2 / 7 | 55 |
| `src/persist`, `src/shared` | 0 / 11 | 0 |

The fifteen largest: `src/ui/Project.tsx` (2247), `src/viewer/ViewerScene.tsx` (2009), `src/ui/RoomDrawings.tsx`
(1472), `packages/i18n/src/ru/data-catalog.ts` (1102), `src/core/catalog/furniture.ts` (1094),
`src/ui/Variables.tsx` (791), `src/core/variableCore.ts` (777, re-exported), `packages/i18n/src/ru/core2.ts` (774),
`src/ui/wizardParts.tsx` (769), `src/core/catalog/storage.ts` (736), `src/ui/Models3D.tsx` (713),
`src/core/projectModel.ts` (672, re-exported), `src/ui/RoomFill.tsx` (672), `src/core/projectRuns.ts` (657,
re-exported), `src/ui/Shopping.tsx` (653). The full list with the reach of each file is
`untestedProductionDetail` in the map.

Reading of the table (**theoretical**): the core and storage layers are imported directly by their tests; the UI
layer is tested from above, through the app. Two thirds of `src/ui` has no test that names it, so a UI file can be
split or merged without touching a test, and equally a UI file can lose behaviour that no find-it file walks
through without a test naming it. `src/viewer/Viewer3D.tsx` is in the list because every app-level test mocks it.

## 5. Modules that are hard to test independently

`hardToTest` in the map has 16 entries with the reason for each. The architectural causes, grouped
(**verified by reading** unless marked):

1. **Many private components in one module.** `src/ui/Inspector.tsx` exports four names (src/ui/Inspector.tsx:156
   is the component) and keeps about twenty editors private, the largest being `SpaceEditor`
   (src/ui/Inspector.tsx:539, 290 lines, cyclomatic 38, **measured** in `data/metrics.json`).
   `src/ui/Project.tsx` keeps `RoomSection` private (src/ui/Project.tsx:1726, 518 lines, cyclomatic 43). A private
   editor can only be reached by putting the global stores into the state that makes its parent render it.
2. **Components read the global stores directly.** 55 store-hook call sites in `Inspector.tsx`, 77 in
   `Project.tsx`, 41 in `ViewerScene.tsx` (**measured** by grep for `use<Store>(`). None of these components takes
   its data as props, so there is no seam for a fixture other than the store itself.
3. **One closure holds every design action.** The store is a single `create` callback
   (src/store/designStore.ts:140, 1238 lines) around one `commit` (src/store/designStore.ts:150). Tests work well
   against it as a whole (103 files) but cannot instantiate a second store or one family of actions.
4. **Module-level state read at import.** Device flags (src/store/useCanvasEditor.ts:21,
   src/store/useCatalogFinder.ts:21, src/store/useNewWizard.ts:16), the shared view cache
   (src/store/useView.ts:123), the drag state of the viewer (src/viewer/orbiting.ts:219) and the render bridge
   (src/viewer/renderBridge.ts:11). Tests reach them by setting `localStorage` before the first import and
   resetting modules (tests/find-it/setup.tsx:94).
5. **WebGL and layout.** Everything in `src/viewer/ViewerScene.tsx` runs inside a react-three-fiber canvas
   (src/viewer/ViewerScene.tsx:513). No react-three test renderer is installed (**verified by reading**
   `package.json`), so vitest covers only the logic that was moved out of the scene into plain modules
   (tests/drag-glue.test.tsx:1, tests/orbiting.test.ts:1, tests/viewer-resources.test.ts:1). Pointer geometry in
   the 2D drawings depends on layout that jsdom does not compute.
6. **One function per product.** `buildCabinet` (src/core/cabinet.ts:264) is 1225 lines with an inner `visit`
   (src/core/cabinet.ts:610) of cyclomatic complexity 133; `validateDesign` (src/core/design.ts:1185) has 156
   (all **measured**). Both are pure and easy to call, so they are well tested from outside; what cannot be tested
   is one step alone.
7. **Outside the test runner.** `src/main.tsx` (boot order repeated by hand at tests/find-it/setup.tsx:105) and
   the Deno function under `supabase/functions/assistant/`.

## 6. Characterization tests required before any extraction

All of this section is **theoretical** (proposals). Each item names the behaviour to pin, where the pin would
live, and what exists already. "Exists" means a test file of that name is in the map; its depth was read only
where a line is cited. A characterization test is written against the unchanged code, must pass before the
extraction starts, and must pass unchanged after it.

### 6.1 `src/ui/Inspector.tsx`

| Behaviour to pin | Proposed test | Exists today |
| ---------------- | ------------- | ------------ |
| Which editor and which sections render for each product kind (cabinet, corner unit, desk, loose panels) × selection (whole piece, space, drawer, split) × mode (`compose`, `configure`): the ordered list of headings and field labels | `tests/inspector-sections.test.tsx`: render `Inspector` with preset stores, compare the accessible names with a committed list | partly: tests/enter-and-focus.test.tsx:45 and tests/pin-and-deep.test.tsx:1 render it for selection behaviour; find-it files check single labels |
| Each field commits to the same store action with the same arguments (the field → action map) | same file: spy on the store actions, type a value in every field of every section | not found as one table; single fields in tests/find-it/piece-editor-inputs.test.tsx:1 and tests/find-it/audit-typed-sizes.test.tsx:1 |
| Refusals shown next to the field (size lock, wrong value kept on screen) | extend tests/size-lock-note.test.tsx:1 to every editor that shows a note | one note |
| The phone canvas editor path: its chips and blocks open the same editors | `tests/find-it/canvas-editor.test.tsx` with `fb:canvasEditor` left at the app default | not found in vitest (section 3.3); only in browser scripts |
| No extra renders from above | keep tests/app-render-count.test.tsx:50 green | exists |

### 6.2 `src/ui/Project.tsx`

| Behaviour to pin | Proposed test | Exists today |
| ---------------- | ------------- | ------------ |
| The project panel's sections and their order for: no selection, one piece, several pieces, a group, a locked piece | `tests/project-panel-sections.test.tsx`: render `ProjectPanel` (src/ui/Project.tsx:113) with preset stores | through the app only: tests/find-it/selected-piece.test.tsx:1 |
| `RoomSection` (src/ui/Project.tsx:1726): every room field → store room action; where each room problem is shown | same file, one block per room shape | single cases in tests/find-it/audit-room.test.tsx:1 and tests/find-it/outlet-distances.test.tsx:1 |
| The piece menu: its entries and the stated reason for each disabled entry, per lock state | table test over lock flags | tests/find-it/param-locks.test.tsx:1 and tests/find-it/editing-flows.test.tsx:1 check some entries |
| Plan drag glue: pointer down, move, up on the plan calls the store drop with the position the pure function gives | component test with stubbed element boxes | pure part only: tests/drag.test.ts:1 |
| Remove and merge confirmations | covered at store level in tests/editing-flows.test.ts:1; add the dialog text | partly |

No test imports `src/ui/Project.tsx` today, so the first step before splitting it is the sections test above.

### 6.3 `src/viewer/ViewerScene.tsx`

| Behaviour to pin | How | Exists today |
| ---------------- | --- | ------------ |
| The pure parts already outside the scene keep their results | keep tests/orbiting.test.ts:1, tests/drag-glue.test.tsx:1, tests/viewer-resources.test.ts:62, tests/drag3d.test.ts:1, tests/model-move-3d.test.ts:1 green | exist |
| What the scene draws for a model: one mesh per panel with its size, position, turn and material key | not possible in vitest without WebGL or a new dependency. Either (a) first move the "model → list of mesh descriptions" step into a pure function with a golden over the sample projects, as a move-only change checked by the browser scripts, or (b) a browser script that reads the scene through the render bridge and compares with a committed list | not found in the repo |
| Selection, Move mode, the height drag, the turn handle, wall pictures, model resize in 3D | the existing browser scripts (`tools/move-3d`, `tools/turn-handle`, `tools/model-size`, `tools/wall-picture-fit`, `tools/ui-audit-3d`), run with `pnpm regress <word>` before and after, PASS lists compared | exist, on demand, not in CI |
| Draw calls and frame time do not get worse | `tools/viewer-profile/find-it.mjs` before and after; it measures and asserts nothing | exists, on demand |

Because CI cannot see this file's behaviour, every extraction from it needs the before-and-after browser run
recorded in the pull request. Whether those scripts pass at the audited commit was **not verified** (no browser
run in this audit).

### 6.4 `src/store/designStore.ts`

| Behaviour to pin | Proposed test | Exists today |
| ---------------- | ------------- | ------------ |
| The public surface: the sorted list of state keys and action names | `tests/store-surface.test.ts` with a committed list | indirectly: tests/assistant.test.ts:27 fails on an action that is neither catalogued nor excluded |
| Every action is one undo step, and undo returns the identical project | property test: a seeded sequence of random actions, then undo all (deep equal to the start), redo all (deep equal to the end) | per action in tests/place-and-undo.test.ts:1 and tests/project-undo.test.ts:17 |
| An action that changes nothing returns the same object and notifies nobody | extend tests/store-shape.test.ts:55 from the project wrappers to every action | partly |
| One edit notifies subscribers once | tests/store-shape.test.ts:35 | exists |
| What each action writes to storage and when (autosave, versions) | spy on the library store around each action family | tests/find-it/library-saves.test.tsx:1 through the app |
| Notices: the exact text for each refusal | golden of `action → notice` for the refusing cases | spread over tests/lock.test.ts:1, tests/param-locks.test.ts:1, tests/editing-flows.test.ts:1 |

The file already re-exports its state module (src/store/designStore.ts:110), so action families can move behind
the same import path and the 103 importing tests keep working unchanged; that is the acceptance criterion.

### 6.5 `src/core/design.ts`

| Behaviour to pin | Proposed test | Exists today |
| ---------------- | ------------- | ------------ |
| `validateDesign` (src/core/design.ts:1185): the exact message list for a corpus of broken documents (each field set to a wrong type, a wrong range, a missing value) | `tests/validate-design-golden.test.ts` with a committed JSON | not found as a golden; rules are asserted one by one in feature tests |
| `upgradeDesign` (src/core/design.ts:71): one stored document per `schemaVersion` 1 to 15 upgrades to a committed result | `tests/fixtures/designs/v<N>.json` and one matrix test | versions appear as literals in feature tests (section 3.5) |
| The templates: each template's document | golden over `templates` | rows and hardware only (tests/project-rows-golden.test.ts:87), pictures (tests/snapshots.test.ts:23) |
| The export surface used by 152 test files and 75 production files (fan-in, **measured**) | keep `design.ts` as the import path during a split; the 152 files passing unchanged is the criterion | tests/dead-code.test.ts:28 guards unused exports only |

### 6.6 `src/core/cabinet.ts`

| Behaviour to pin | Proposed test | Exists today |
| ---------------- | ------------- | ------------ |
| The full panel list of every catalog variant, template and sample project: id, role, label, box, material, bands, front and drawer fields, in order | `tests/model-golden.test.ts` with a committed JSON written by its own switch | rows and hardware (tests/project-rows-golden.test.ts:87; it also checks that the features project takes every build option, tests/project-rows-golden.test.ts:93); panel front and drawer fields (tests/panel-front-kind.test.ts:107); diagnostics and clearances (tests/diagnostic-golden.test.ts:143). No golden that pins every panel's box was found in the headers and bodies read |
| Geometric invariants for random designs | tests/fuzz.test.ts:714 at `FUZZ_N=30000`, before and after | exists; CI runs the default size |
| Construction options one by one | tests/constructions.test.ts:1 | exists (36 cases) |
| Diagnostics are computed apart from the generator and stay the same | tests/diagnostic-golden.test.ts:143 | exists |
| The hardware schedule | tests/fasteners.test.ts:1, tests/project-rows-golden.test.ts:87 | exists |

The row golden groups equal parts, so a panel that moves but keeps its size is invisible to it; the fuzz test
checks invariants, not positions. The model golden closes that gap and is the one missing pin before
`buildCabinet` is cut into steps.

## 7. Where contract, invariant, property and golden tests would add protection

All **theoretical**.

| Kind | Where | Why |
| ---- | ----- | --- |
| Contract | The model that views consume: for the sample projects, the shape of `buildModel` output that `src/ui`, `src/viewer` and the cut list read | Every view is a projection of the model (ADR-004); a contract test lets the generators change inside while the consumers' input stays fixed |
| Contract | The store surface (section 6.4) | 83 production files depend on the store (fan-in, **measured**); the assistant catalog test (tests/assistant.test.ts:27) already acts as one for actions |
| Contract | Storage: one matrix that opens every old Dexie version with rows and then the current one | Versions 3 and 5 have no opening test found; the rule "never lose a row the app cannot read" is tested per feature (tests/recently-deleted.test.ts:94), not per version |
| Contract | Files: one committed design and project file per `schemaVersion`, loaded by the current reader | Old readers must keep working (ADR-011); today the proof is spread over feature tests |
| Contract | The online adapter: the same test list run against the in-memory backend and the Supabase adapter's request shapes | tests/sync.test.ts:1 uses the fake; tests/supabase-adapter.test.ts:1 checks five adapter facts; nothing ties the two to one interface test |
| Invariant | After every store action in a random sequence: the project validates, ids are unique, positions are whole millimetres, undo restores the start | Extends the per-action tests to interleavings |
| Invariant | Cut list ↔ model: the number and sizes of rows equal the panels of the model for every catalog variant | Guards the projection rule during a cut-list or generator split |
| Property | Round trips: export → import, backup → restore, share code → design, for random designs from the fuzz generator | tests/fuzz.test.ts:714 has the generator; the round trips are tested on hand-made cases |
| Property | Upgrade idempotence: upgrading an already current document changes nothing | Cheap, and protects `upgradeDesign` during a split |
| Golden | The full model (section 6.6) and `validateDesign` messages (section 6.5) | The two largest pure functions have no byte-level pin of their main output |
| Golden | Printed sheets: the HTML of the cut sheet, the client sheet and the shopping list for one sample project per print language | Print text is asserted phrase by phrase (tests/prints-exports-ui.test.tsx:1); a split of `src/ui/Output.tsx` or the print components has no whole-page pin |
| Structure | A guard that every `tools/*/find-it*.mjs` names a backlog row or ADR that still exists, or a recorded last-pass date | 25 463 lines of scripts with no signal of which still pass |

Regression acceptance for any extraction (**theoretical**, to be copied into each roadmap unit): (1) the
characterization tests of this section for the touched module exist and pass on the commit before the change;
(2) the same tests pass unchanged after it, with no golden regenerated in the same pull request; (3) the full
suite, not `vitest related`, runs locally or in CI for the pull request, because text-scanning guards are not
selected by import; (4) `FUZZ_N=30000` for a change under `src/core` geometry; (5) for anything under
`src/viewer` or any CSS or layout change, the named browser scripts run before and after with their PASS lists in
the pull request.

## 8. Findings

Severity is a judgement. Finding ids are assigned in stage 3; these are inputs.

1. **The jsdom acceptance suite tests non-default UI.** The find-it helper turns off the canvas editor, the
   catalog finder and the one-form wizard, which its own comments call the defaults
   (tests/find-it/setup.tsx:97, tests/find-it/setup.tsx:99, tests/find-it/setup.tsx:102). The browser harness
   does the same for two of them (tools/lib/harness.mjs:39). The default phone editor's rendered behaviour is
   covered only by scripts CI does not run. Verified by reading.
2. **End-to-end coverage is unobserved.** 101 browser scripts, 25 463 lines, run only on request
   (tools/regress.mjs:1). They are the only tests of layout, CSS, WebGL and the 3D view. Their pass state at the
   audited commit is unknown. Verified by reading; not run.
3. **The two largest UI files have little or no direct test.** `src/ui/Project.tsx` (2247 lines): none.
   `src/viewer/ViewerScene.tsx` (2009 lines): none, and its parent is mocked (tests/find-it/setup.tsx:29).
   `src/ui/Inspector.tsx` (2354 lines): four files (tests/enter-and-focus.test.tsx:45). Measured.
4. **A ship pull request skips the whole suite** on the subject of its last commit
   (.github/workflows/ci.yml:37, .github/workflows/ci.yml:110). Verified by reading.
5. **Core-only and `vitest related` runs select by import**, so guards that scan source as text can be left out
   until the push to `main` (.github/workflows/ci.yml:204, tests/dead-code.test.ts:28). Theoretical; not run.
6. **No full-model golden.** The pins are rows, hardware, diagnostics, clearances and panel kinds
   (tests/project-rows-golden.test.ts:87, tests/diagnostic-golden.test.ts:143,
   tests/panel-front-kind.test.ts:107); none found for every panel's box. Verified by reading those three files'
   headers and the grep in this session, not every line.
7. **Migration tests are scattered and have gaps by version.** Nine files open old Dexie versions; none found
   for versions 3 and 5 (tests/templates-local.test.ts:20, tests/surface.test.ts:179). Measured by grep.
8. **Goldens are regenerated by the tests that check them**, three of them by one switch
   (tests/project-rows-golden.test.ts:87, tests/diagnostic-golden.test.ts:143,
   tests/panel-front-kind.test.ts:110). Verified by reading.
9. **The find-it project runs without isolation** and depends on each test's own reset
   (tests/find-it/setup.tsx:80, tests/find-it/setup.tsx:94). Verified by reading; no leak was looked for.
10. **One wall-clock assertion** (tests/project-edit-time.test.ts:83) can fail on a slow runner. Theoretical.
11. **Coverage is not measured**; there is no provider, so "which lines no test executes" cannot be answered
    from the repository. Verified by reading `package.json`.
12. **Strengths to keep.** The core is tested without React through `buildModel` (72 files); boundaries are
    enforced twice, by ESLint and by tests (tests/core-boundary.test.ts:209); the find-it tests bind to roles and
    text, so they survive a move of code between files; the store has a de-facto action contract
    (tests/assistant.test.ts:27).

## 9. Limitations of this document

- No test, build or browser script was run. Statements about what CI runs come from reading the workflow file.
- `protects` is import-based. Find-it files are mapped to the app entry, not to the components they exercise.
- Types were assigned by hand to 229 files from names, headers and titles; 120 find-it files by folder.
- Store-hook counts are grep counts of `use<Store>(` call sites, not distinct selectors.
- "Not found" for Dexie versions 3 and 5 and for a full-model golden comes from grep and from reading headers; a
  test that builds an old database another way would not be seen.
- Stage 1 data was used for complexity and fan-in numbers (`data/metrics.json`); it was not re-derived here.
