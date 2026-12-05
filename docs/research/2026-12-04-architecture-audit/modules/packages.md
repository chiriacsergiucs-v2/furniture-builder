# Module analysis: `packages/i18n` and `packages/nesting`

Batch S2-A of the architecture audit ([goal](../../../../goals/architecture-audit.md), requirements 3, 4 and 5 of
[requirements.md](../requirements.md)). Baseline commit `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Labels (measured /
verified by reading / theoretical) and the limits of the measurements are defined in
[core.md](core.md#how-to-read-this-document). The core side of both packages is in [core.md](core.md); the pipelines
that cross into them are [flows/core-cut-list.md](../flows/core-cut-list.md) and
[flows/core-print-export.md](../flows/core-print-export.md).

## Contents

1. [The package rule and whether it holds](#the-package-rule-and-whether-it-holds)
2. [`@furniture-builder/i18n`](#furniture-builderi18n)
3. [`@furniture-builder/nesting`](#furniture-buildernesting)
4. [Per-file map](#per-file-map)
5. [Intended versus actual](#intended-versus-actual)
6. [Refactoring candidates and where "do nothing" is right](#refactoring-candidates-and-where-do-nothing-is-right)
7. [Limitations](#limitations)

## The package rule and whether it holds

Intended (ADR-279, `docs/architecture.md:66`): a workspace package is private, consumed as TypeScript source through
its `exports`, imports only its own files and the packages its `package.json` declares; nobody imports a package's
files.

| Rule | Enforced by | State at the baseline |
|---|---|---|
| A package source file imports only its own files and declared packages | `tests/core-boundary.test.ts:158`; lint blocks `NESTING` and `I18N` in `eslint.config.js` (any specifier not starting with `./` is refused) | **Holds** (measured: every edge from a file under `packages/*/src` in `data/dependency-graph.json` ends in the same package; neither package declares a dependency, `packages/i18n/package.json:18`, `packages/nesting/package.json:16`). |
| Nobody imports a package's files, only its exports | `tests/core-boundary.test.ts:43`; lint `DEEP` | **Holds** (verified by the test's own pattern; importers use `@furniture-builder/i18n`, `/print`, `/ru/data-catalog`, `@furniture-builder/nesting` and `/client`). |
| The app declares the packages it imports | `tests/core-boundary.test.ts:171` | **Holds** (root `package.json` lists both as `workspace:*`). |
| Every package is private, scoped, exports `.ts` source | `tests/core-boundary.test.ts:181` | **Holds** (`packages/i18n/package.json:8`, `packages/nesting/package.json:8`). |
| `i18n` is the bottom package | `docs/architecture.md:69` | **Holds**: it imports nothing outside itself (measured). |

One gap in the enforcement (verified by reading): the import-cycle test scans `src/` only
(`tests/helpers/sourceFiles.ts:13`), so cycles inside a package are not checked. One exists, type-only
([below](#the-three-file-cycle)).

## `@furniture-builder/i18n`

Measured: 29 source files, 8 784 lines, 34 functions, cyclomatic sum 120. 25 of the files are Russian tables
(6 990 lines of data); the logic is `index.ts` (214 lines) and `print.ts` (156).

### What it exports

`packages/i18n/package.json:8` to `packages/i18n/package.json:13`:

| Export | File | Holds |
|---|---|---|
| `.` | `packages/i18n/src/index.ts` | `t`, `tr`, `format`, the UI language, `loadDictionary`, the message records |
| `./print` | `packages/i18n/src/print.ts` | `pt`, the print language, `loadPrintTables`, built-in print names, `WARNING_RO` |
| `./print-text` | `packages/i18n/src/print-text.ts` | `PRINT_RU`, `PRINT_EN` |
| `./ru/*` | `packages/i18n/src/ru/*.ts` | one Russian table each |

### How it works (verified by reading)

- **Typed keys.** `Key` is `keyof typeof ru` (`packages/i18n/src/index.ts:22`); the import of `ru` is type-only
  (`packages/i18n/src/index.ts:14`), so the dictionary stays out of the main chunk while `t('…')` with a text that
  has no Russian entry fails the type check. This is how the translation rule of CLAUDE.md is enforced by
  `pnpm typecheck`.
- **Lazy dictionary.** `loadDictionary('ru')` imports `./ru` dynamically once (`packages/i18n/src/index.ts:54`);
  `packages/i18n/src/ru/index.ts:30` and `packages/i18n/src/ru/index.ts:54` merge the area tables into `ru` and `ruData`.
- **`t(key, params)`** (`packages/i18n/src/index.ts:122`): Russian text if loaded, else the English key without its
  `@@context`; placeholders and plurals by `format` (`packages/i18n/src/index.ts:74`).
- **`tr(text)`** (`packages/i18n/src/index.ts:195`): for text that comes from data. In Russian it looks the text up,
  then tries pattern matches for generated names (`packages/i18n/src/index.ts:144`).
- **`pt(ro, params)`** (`packages/i18n/src/print.ts:54`): the print language, keyed by Romanian text; `PrintKey` is
  `keyof PRINT_RU` (`packages/i18n/src/print.ts:51`); `PRINT_EN` must have the same keys
  (`packages/i18n/src/print-text.ts:608`).
- **Lazy print tables** on `globalThis` (`packages/i18n/src/print.ts:15`), "so every copy of this module (tests
  load the app again per render) shares one load".

### State and side effects (verified by reading)

| State | Where | Written by |
|---|---|---|
| UI language | `packages/i18n/src/index.ts:25` | `setLang` |
| Russian dictionaries and derived pattern tables | `packages/i18n/src/index.ts:43`, `packages/i18n/src/index.ts:45`, `packages/i18n/src/index.ts:47`, `packages/i18n/src/index.ts:144` | `loadDictionary`, first use |
| Recorded warning messages, at most 5 000 | `packages/i18n/src/index.ts:98` | **every `t()` call** whose key is in `WARNING_RO` |
| Translated data text → English, at most 5 000 | `packages/i18n/src/index.ts:116` | **every `tr()` call** that translated something |
| Print language | `packages/i18n/src/print.ts:37` | `setPrintLang` |
| Print tables | `packages/i18n/src/print.ts:15` | `loadPrintTables` |

`t` and `tr` are therefore not pure: they write to module maps that `src/core/ro.ts:480` reads later to print a
warning in another language ([flows/core-print-export.md](../flows/core-print-export.md)).

### Hotspot: `packages/i18n/src/index.ts`

- **Who depends on it** (measured): 204 production files, the highest fan-in in the repository — 95 files
  in `src/ui`, 78 in `src/core`, 11 in `src/store`, 8 in `src/viewer`, 6 in `src/persist`, 3 in `src/online`, 2 app
  entry files and 1 inside the package — plus 19 test files. `t` is imported on 198 edges, `tr` on 61. It is
  reached transitively by 283 production files.
- **Why**: every visible text and every diagnostic message goes through it. Core renders messages at build time, so
  78 core files, the generators included, import it (`src/core/build.ts:2`, `src/core/cabinet.ts:2`).
- **What it depends on**: `warning-text.ts` by value, the `ru` type.
- **What would break if it were extracted**: it already is the extraction (ADR-280). The remaining coupling is
  behavioural, not structural:
  1. **Initialisation order** (verified by reading). Some core modules call `t()` at module load:
     `src/core/projectMove.ts:176`, `src/core/sizeLock.ts:14`, `src/core/pieceLocks.ts:10`,
     `src/core/arrange.ts:80`, `src/core/assembly.ts:182`, `src/core/shopping.ts:52`. Those texts are fixed in the
     language set when the module was first evaluated; the header of `loadDictionary` says the entry point awaits
     the dictionary before importing the app for this reason (`packages/i18n/src/index.ts:49`). A language switch
     without a reload would leave them stale (theoretical; how the app switches is the UI batch's scope).
  2. **Global language makes the engines' output depend on hidden state** (theoretical): `buildModel(design)`
     returns different message strings under different `setLang` values. Geometry is unaffected.
  3. **The record maps** tie printing to the history of `t()` calls in this realm.
- **Cost** (theoretical, not measured): each `t()` call does one own-property test on `WARNING_RO`
  (`packages/i18n/src/index.ts:124`) and, for warning keys, a map delete and set. Each `tr()` miss in Russian runs
  the pattern list. Both are called inside the calculation engine for every diagnostic and label.
- **Verdict**: the design answers a real requirement (print a warning in a language other than the one it was made
  in) without changing the `Diagnostic` shape. The alternative, diagnostics that carry key and parameters, would
  change `src/core/diagnosticCodes.ts:5` and every place a diagnostic is made, and needs an ADR (model shape,
  ADR-011). **Do nothing unless the diagnostic shape is reopened for another reason.**

### The three-file cycle

Measured (`data/dependency-graph.json` → `cyclesWithTypes`): `index.ts` → `warning-text.ts`
(`packages/i18n/src/index.ts:15`, value) → `print.ts` (`packages/i18n/src/warning-text.ts:10`, type only) →
`index.ts` (`packages/i18n/src/print.ts:8`, value). With type edges erased there is no cycle at runtime
(`cyclesStaticOnly` does not list it). It exists because `WARNING_RO`'s values are typed as print keys while `t()`
reads its keys. No rule forbids it and no test sees it. **Do nothing**; it is recorded here so that the cycle test,
if it is ever widened to `packages/`, does not surprise.

### Consumers of the lesser exports (measured)

- `./print`: 15 production files — 6 in core (`src/core/ro.ts:8`, `src/core/assembly.ts:26`,
  `src/core/fasteners.ts:8`, `src/core/shopping.ts:17`, `src/core/reviewPack.ts:6`,
  `src/core/catalog/printName.ts:6`), 7 in `src/ui`, `src/langInit.ts` and 1 inside the package.
- `./ru/*`: one production importer, `src/core/catalog/printName.ts:7`, which imports `data-catalog` statically
  (1 102 lines of Russian catalog text). Wherever `printName.ts` is bundled, that table is bundled with it, although
  the rest of the Russian dictionary is a lazy chunk (measured at chunk level in stage 1, not by this batch: the table
  is the `data-catalog` chunk, 83 209 bytes, a static import of the `App` chunk in the audit build,
  [complexity-metrics.md](../complexity-metrics.md) section 7.2; what else is inside each chunk is `unavailable` in
  `data/metrics.json`).
- `./print-text`: no production importer other than the package itself; 5 test files import it.

## `@furniture-builder/nesting`

Measured: 6 source files, 1 006 lines, 57 functions, cyclomatic sum 298.

### What it exports

`packages/nesting/package.json:8` to `packages/nesting/package.json:11`: `.` (`packages/nesting/src/index.ts:5`:
the types, `nest`, `DEFAULT_MAX_ATTEMPTS`, `SAFETY_MAX_MS`, `validateNest`) and `./client`
(`packages/nesting/src/client.ts:8`: `createNestWorker`).

### How it works (verified by reading)

- **Job in, result out.** `NestJob` (`packages/nesting/src/types.ts:19`) carries one board's sheet, trim, kerf,
  optional leftovers and parts; it knows nothing of `Material` or `Panel`. `NestResult`
  (`packages/nesting/src/types.ts:130`) carries sheets with a cut tree and placements, unplaced parts, stats, and
  `valid` with `errors`.
- **Placer.** `nest` (`packages/nesting/src/place.ts:476`): the first ten attempts are fixed configurations, the
  rest draw order, fit, split and noise from a seeded xorshift generator; the best attempt wins by a lexicographic
  comparison. The number of attempts decides the layout, not the clock (`packages/nesting/src/place.ts:468`); a
  30-second ceiling exists only as a safety stop (`packages/nesting/src/place.ts:473`).
- **Validator.** `validateNest` (`packages/nesting/src/validate.ts:52`) re-derives every rectangle from the cut tree
  and checks containment, kerf, grain, counts and area.
- **Self-validation.** `nest` calls `validateNest` on its own result before returning
  (`packages/nesting/src/place.ts:497`).
- **Worker.** `packages/nesting/src/worker.ts:21` answers `{id, jobs, options}` with results or an error string;
  `packages/nesting/src/client.ts:8` builds the worker URL inside the package so the bundler emits the chunk from
  there.

### Dependencies (measured)

- Imports: nothing outside the package.
- Importers of `.`: 10 production files — 6 in core (`src/core/nesting/index.ts:5` re-exports the
  whole package; `src/core/projectEstimate.ts:6` calls `nest`; the others import types), 3 from `src/ui`, 1 from
  `src/store` (type only).
- Importers of `./client`: `src/ui` only (2 files). Core never imports the worker side, so core stays
  free of `Worker`.
- Because `src/core/nesting/index.ts:5` re-exports the package, most of the app reaches the engine through core's
  path; the package entry is reached transitively by 202 production files, through the project cycle
  (`src/core/projectProfiles.ts:15`).

### What would break if it changed

- `NestJob` and `NestResult` are the contract with `src/core/nesting/index.ts:19` (the bridge), the sheet screens
  and the print sheet. The golden file `tests/fixtures/nesting-golden.json` pins layouts for fixed seeds
  (named at `packages/nesting/src/place.ts:463`); any change to attempt order or scoring changes those layouts.
- The package is the cleanest module in scope: no state except a clock read for the safety ceiling
  (`packages/nesting/src/place.ts:69`), no i18n (validator errors are English strings,
  `packages/nesting/src/validate.ts:46`), one job per call.

### Three small observations (verified by reading)

1. The validator's header says it "Shares no code with the placer" (`packages/nesting/src/validate.ts:2`). The
   placer imports the one-line integer guard `int` from the validator (`packages/nesting/src/place.ts:21`,
   `packages/nesting/src/validate.ts:8`). The independence that matters (the validator does not use the placer's
   geometry) holds; the sentence is slightly too strong.
2. `NestResult.search.elapsedMs` (`packages/nesting/src/types.ts:135`, set at
   `packages/nesting/src/place.ts:493`) is the one field of a result that differs between two runs of the same job
   and seed. A caller that compares or caches results by deep equality must leave it out (theoretical; no such
   caller was looked for).
3. Validator errors are untranslated English strings (`packages/nesting/src/validate.ts:46`); whether the UI shows
   them to the user was not checked (UI scope).

## Per-file map

Columns as in [core.md](core.md#per-file-map).

### Files of `packages/i18n`

29 files, 8784 lines (measured).

| File | Responsibility | Key exports | Production consumers (files by layer) | Side effects and module state | Tests importing it | Complexity (measured) | Refactoring candidate |
|---|---|---|---|---|---|---|---|
| `packages/i18n/src/index.ts` | UI language state, `t` (typed key), `tr` (data text), `format` with plurals, lazy Russian dictionary, recording of warning texts for the printed sheet. | `Lang`, `LANGS`, `LANG_NAME`, `Key`, `Params`, `setLang` (+11) | ui 95, core 78, store 11, viewer 8, persist 6, online 3, package:i18n 2, app 2 | module language (`packages/i18n/src/index.ts:25`); module dictionaries (`packages/i18n/src/index.ts:43`); recorded messages (`packages/i18n/src/index.ts:98`); dynamic import (`packages/i18n/src/index.ts:56`) | 19: `i18n.test.ts`, `audit-account.test.tsx` … | 214 lines; max cyclomatic 8 (`nameFill`, line 146); longest function 24 lines; fan-in 204, fan-out 2; churn 1 | yes (weak) - `t` and `tr` write to two module maps on every call; see the hotspot section |
| `packages/i18n/src/print-text.ts` | `PRINT_RU` and `PRINT_EN`: Romanian key to Russian and English print text. | `PRINT_RU`, `PRINT_EN` | package:i18n 1 | none found | 5: `assembly.test.ts`, `i18n-print.test.ts` … | 1178 lines; fan-in 1, fan-out 0; churn 7 | no - data |
| `packages/i18n/src/print.ts` | Print language state, `pt` (Romanian key), lazy print tables, built-in board and hardware print names. | `loadPrintTables`, `PrintLang`, `PRINT_LANGS`, `PRINT_LANG_NAME`, `PRINT_DATE_LOCALE`, `setPrintLang` (+7) | ui 7, core 6, package:i18n 3, app 1 | module print language (`packages/i18n/src/print.ts:37`); tables on `globalThis` (`packages/i18n/src/print.ts:15`); dynamic import (`packages/i18n/src/print.ts:19`); throws (`packages/i18n/src/print.ts:56`) | 21: `i18n.test.ts`, `print-text.test.ts` … | 156 lines; max cyclomatic 7 (`pt`, line 54); longest function 6 lines; fan-in 15, fan-out 3; churn 5 | no |
| `packages/i18n/src/ru/account.ts` | Russian table for account screens: English key to Russian text. | `ru_account` | package:i18n 1 | none found | no test imports it directly | 273 lines; fan-in 1, fan-out 0; churn 1 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/appearance.ts` | Russian table for the Appearance dialog: English key to Russian text. | `ru_appearance` | package:i18n 1 | none found | no test imports it directly | 48 lines; fan-in 1, fan-out 0; churn 4 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/assistant.ts` | Russian table for the assistant: English key to Russian text. | `ru_assistant` | package:i18n 1 | none found | no test imports it directly | 41 lines; fan-in 1, fan-out 0; churn 2 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/base.ts` | Russian table for base words: English key to Russian text. | `ru_base` | package:i18n 1 | none found | no test imports it directly | 18 lines; fan-in 1, fan-out 0; churn 1 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/catalog.ts` | Russian table for catalog screens: English key to Russian text. | `ru_catalog` | package:i18n 1 | none found | 1: `texts-and-controls.test.tsx` | 320 lines; fan-in 1, fan-out 0; churn 8 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/core.ts` | Russian table for core messages: English key to Russian text. | `ru_core` | package:i18n 1 | none found | no test imports it directly | 353 lines; fan-in 1, fan-out 0; churn 3 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/core2.ts` | Russian table for core messages, second file: English key to Russian text. | `ru_core2` | package:i18n 1 | none found | no test imports it directly | 774 lines; fan-in 1, fan-out 0; churn 16 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/data-catalog.ts` | Russian table for built-in catalog data: English key to Russian text. | `data_catalog` | package:i18n 1, core 1 | none found | 5: `category-labels.test.ts`, `band-list-gap-marks.test.tsx` … | 1102 lines; fan-in 2, fan-out 0; churn 4 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/data-parts.ts` | Russian table for generated part names, hardware lines, boards: English key to Russian text. | `data_parts` | package:i18n 1 | none found | 1: `category-labels.test.ts` | 327 lines; longest function 5 lines; fan-in 1, fan-out 0; churn 2 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/data-wizard.ts` | Russian table for wizard data: English key to Russian text. | `data_wizard` | package:i18n 1 | none found | 2: `category-labels.test.ts`, `wizard-labels.test.tsx` | 129 lines; fan-in 1, fan-out 0; churn 3 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/editors.ts` | Russian table for editors: English key to Russian text. | `ru_editors` | package:i18n 1 | none found | no test imports it directly | 563 lines; fan-in 1, fan-out 0; churn 4 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/flows.ts` | Russian table for editing-flow fixes: English key to Russian text. | `ru_flows` | package:i18n 1 | none found | no test imports it directly | 31 lines; fan-in 1, fan-out 0; churn 1 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/index.ts` | Merges the area tables into `ru` (typed keys for `t`) and `ruData` (looked up by `tr`). | `ru`, `ruData` | package:i18n 1 | none found | no test imports it directly | 58 lines; fan-in 1, fan-out 24; churn 2 | no |
| `packages/i18n/src/ru/info.ts` | Russian table for the Info page: English key to Russian text. | `ru_info` | package:i18n 1 | none found | no test imports it directly | 524 lines; fan-in 1, fan-out 0; churn 2 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/inspector.ts` | Russian table for the inspector: English key to Russian text. | `ru_inspector` | package:i18n 1 | none found | no test imports it directly | 266 lines; fan-in 1, fan-out 0; churn 5 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/kitchen.ts` | Russian table for kitchen cut-outs and worktop corners: English key to Russian text. | `ru_kitchen` | package:i18n 1 | none found | no test imports it directly | 181 lines; fan-in 1, fan-out 0; churn 3 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/material.ts` | Russian table for the Material dialog: English key to Russian text. | `ru_material` | package:i18n 1 | none found | no test imports it directly | 196 lines; fan-in 1, fan-out 0; churn 2 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/prints.ts` | Russian table for prints and exports: English key to Russian text. | `ru_prints` | package:i18n 1 | none found | no test imports it directly | 35 lines; fan-in 1, fan-out 0; churn 1 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/project.ts` | Russian table for project screens: English key to Russian text. | `ru_project` | package:i18n 1 | none found | no test imports it directly | 443 lines; fan-in 1, fan-out 0; churn 9 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/sellers.ts` | Russian table for seller catalogs: English key to Russian text. | `ru_sellers` | package:i18n 1 | none found | no test imports it directly | 74 lines; fan-in 1, fan-out 0; churn 2 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/shell.ts` | Russian table for the shell: English key to Russian text. | `ru_shell` | package:i18n 1 | none found | 2: `wizard-rework.test.tsx`, `wizard.test.tsx` | 488 lines; fan-in 1, fan-out 0; churn 12 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/surfaces.ts` | Russian table for room surfaces, plan tracing, 3D models: English key to Russian text. | `ru_surfaces` | package:i18n 1 | none found | no test imports it directly | 124 lines; fan-in 1, fan-out 0; churn 2 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/variables.ts` | Russian table for variables and value sets: English key to Russian text. | `ru_variables` | package:i18n 1 | none found | no test imports it directly | 194 lines; fan-in 1, fan-out 0; churn 2 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/viewer.ts` | Russian table for the viewer: English key to Russian text. | `ru_viewer` | package:i18n 1 | none found | no test imports it directly | 362 lines; fan-in 1, fan-out 0; churn 5 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/ru/wizard.ts` | Russian table for the wizard engine: English key to Russian text. | `ru_wizard` | package:i18n 1 | none found | no test imports it directly | 66 lines; fan-in 1, fan-out 0; churn 1 | no - data; one file per area so changes do not collide |
| `packages/i18n/src/warning-text.ts` | `WARNING_RO`: the core warning keys that reach the printed sheet, with their Romanian text. | `WARNING_RO` | package:i18n 2 | none found | no test imports it directly | 246 lines; fan-in 2, fan-out 1; churn 4 | no - data, guarded by a test |

### Files of `packages/nesting`

6 files, 1006 lines (measured).

| File | Responsibility | Key exports | Production consumers (files by layer) | Side effects and module state | Tests importing it | Complexity (measured) | Refactoring candidate |
|---|---|---|---|---|---|---|---|
| `packages/nesting/src/client.ts` | Creates the nesting Web Worker from inside the package. | `createNestWorker` | ui 2 | `new Worker` (`packages/nesting/src/client.ts:9`) | no test imports it directly | 9 lines; longest function 2 lines; fan-in 2, fan-out 1; churn 1 | no |
| `packages/nesting/src/index.ts` | Package entry: types, `nest`, `validateNest`, the two bounds. | re-exports only | core 6, ui 3, store 1, package:nesting 1 | none found | 1: `nesting.test.ts` | 7 lines; fan-in 10, fan-out 3; churn 2 | no |
| `packages/nesting/src/place.ts` | Seeded guillotine placer with bounded restarts; calls the validator on its own result. | `DEFAULT_MAX_ATTEMPTS`, `SAFETY_MAX_MS`, `nest` | package:nesting 2 | clock for the safety ceiling (`packages/nesting/src/place.ts:69`) | no test imports it directly | 551 lines; max cyclomatic 30 (`runAttempt`, line 210); longest function 111 lines; fan-in 2, fan-out 2; churn 3 | no |
| `packages/nesting/src/types.ts` | Job, part, cut tree, placement, layout and result types. | `NestPart`, `NestJob`, `NestOptions`, `Rect`, `CutOrientation`, `CutTree` (+5) | package:nesting 4 | none found | no test imports it directly | 139 lines; fan-in 4, fan-out 0; churn 3 | no - types |
| `packages/nesting/src/validate.ts` | Independent validator: re-derives rectangles from cuts and checks containment, kerf, grain, counts and area. | `int`, `validateNest` | package:nesting 2 | none found | no test imports it directly | 272 lines; max cyclomatic 30 (`walk`, line 193); longest function 140 lines; fan-in 2, fan-out 1; churn 2 | no |
| `packages/nesting/src/worker.ts` | Worker entry: request to `nest` per job to reply. | `NestResponse` | package:nesting 1 | sets `self.onmessage` (`packages/nesting/src/worker.ts:21`) | no test imports it directly | 28 lines; max cyclomatic 3 (`ctx.onmessage`, line 21); longest function 8 lines; fan-in 1, fan-out 2; churn 1 | no |
Tests inside the packages (measured by listing the folders): `packages/nesting/tests/nesting.test.ts` (291 lines),
`packages/i18n/tests/i18n.test.ts` (60 lines), `packages/i18n/tests/print-text.test.ts` (26 lines). Most i18n
behaviour is tested from the root `tests/` folder (19 test files import the package entry), and the nesting engine
is also exercised through `src/core/nesting` (7 root test files import the bridge).

## Intended versus actual

| Intended (source) | Actual at the baseline | Label |
|---|---|---|
| `nesting` holds `place`, `validate`, `types`, `worker`; `index` exports the engine, `client` exports `createNestWorker` (`docs/architecture.md:71`) | As described. | verified by reading |
| `i18n`: `.` exports `t`, `tr` and the UI language; `./print` exports `pt`, the print language and the print and warning tables; `./ru/*` one Russian table (`docs/architecture.md:73`) | As described; `./print-text` is a fourth export the sentence does not name (`packages/i18n/package.json:11`). | verified by reading |
| "`warningText` stays in `src/core/ro.ts` … so the package imports nothing from the app" (`docs/architecture.md:74`) | True (`src/core/ro.ts:480`); the package holds the tables and the record maps, core holds the function. | verified by reading |
| "Pure TypeScript, no UI imports" (header of `packages/i18n/src/index.ts:5`) | No UI import; not pure in the functional sense (state table above). | verified by reading |
| The validator "Shares no code with the placer" | One shared one-line guard. | verified by reading |
| Next packages: kernel, catalog, model, cutlist, hardware, room, shopping (`docs/architecture.md:76`) | Not built; `packages/` holds two packages. What stands in the way inside core is in [core.md](core.md#sub-domain-clusters-and-the-dependencies-between-them). | measured |

No violation of the package rule was found.

## Refactoring candidates and where "do nothing" is right

| # | Candidate | Evidence | Verdict |
|---|---|---|---|
| 1 | `t`/`tr` record maps | `packages/i18n/src/index.ts:98`, `packages/i18n/src/index.ts:116` | **Do nothing**: removing them needs a new diagnostic shape (ADR). Keep as a known implicit contract. |
| 2 | Static import of a Russian table from core | `src/core/catalog/printName.ts:7` | Candidate (small): load it with the print tables. Benefit unmeasured, so low priority. |
| 3 | Type-only cycle in `i18n` | `packages/i18n/src/warning-text.ts:10` | **Do nothing.** |
| 4 | Header sentence of the validator | `packages/nesting/src/validate.ts:2` | Correct the sentence or move `int` to `types.ts`; either is a one-line change. |
| 5 | Russian tables: 25 files, two named `core.ts` and `core2.ts` | `packages/i18n/src/ru/index.ts:30`; `core2.ts` has the highest churn in scope (16, measured) | **Do nothing**: one file per area exists "so changes do not collide" (`packages/i18n/src/ru/index.ts:2`); churn in a table is expected under the translation rule. |
| 6 | The nesting package as a whole | no state, no outside import, own tests | **Do nothing.** It is the model for what a core package can look like. |

## Limitations

- The 25 Russian tables and `print-text.ts` were not read line by line; they are described from their header
  comments and from how `ru/index.ts` and `print.ts` use them. Whether every entry is correct Russian, Romanian or
  English is outside an architecture audit.
- `place.ts` was read at its entry (`nest`) and its constants; the attempt runner and the split heuristics
  (`packages/nesting/src/place.ts:69` to `packages/nesting/src/place.ts:455`) were not read in full.
- Chunk membership (what ends up in which bundle) is theoretical here: this batch measured no bundle size. Stage 1
  did, per chunk ([complexity-metrics.md](../complexity-metrics.md), section 7.2); per-module sizes stay unmeasured.
- No test was run by this batch.
