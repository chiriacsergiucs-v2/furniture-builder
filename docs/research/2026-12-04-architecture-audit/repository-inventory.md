# Repository inventory

Stage 1 of the architecture audit. Audited commit `ddd58af97be690e57ab149caecd7488cc2e07fe9` (branch `main`). Every number below is
**measured**: printed by a `python3 -I` script from [data/file-inventory.json](data/file-inventory.json),
[data/symbol-inventory.json](data/symbol-inventory.json) and [data/metrics.json](data/metrics.json), which
`tools/architecture-audit/run.mjs` derived from the commit through git. The classification rules are in
[methodology.md](methodology.md#4-how-files-are-classified). Statements checked by opening a file say "verified by
reading" and cite the line.

## 1. Totals

- Tracked files at the commit: **3 358** (`data/coverage-manifest.json`: discovered 3 358, inventoried
  3 358, deep 381). Every tracked file has one row; none is left out.
- Deep analysis (production TypeScript): **381** files, 108 734 lines, 95 645 logical lines,
  9 945 functions.
- Inventory-only: **2 977** files, each with an `exclusionReason` (section 4).
- Coverage of the deep set by an analysis document: 381 of 381 in the manifest at the time of writing
  (`complete` = false); stage 2 fills it.

## 2. Files by kind

| Kind       | Files | Deep |   Lines |       Bytes | Binary (no line count) |
| ---------- | ----: | ---: | ------: | ----------: | ---------------------: |
| production |   386 |  381 | 117 636 |   4 622 405 |                      0 |
| test       |   365 |    0 |  57 715 |   2 514 497 |                      0 |
| tool       |   138 |    0 |  30 183 |   1 289 167 |                      0 |
| doc        |   382 |    0 |  41 374 |   3 590 789 |                      0 |
| config     |    64 |    0 |   4 232 |     222 377 |                      0 |
| generated  |   479 |    0 | 375 956 |  29 450 463 |                    158 |
| fixture    |    10 |    0 |  19 530 |   1 294 584 |                      0 |
| vendored   |    54 |    0 |  21 042 |     675 190 |                      0 |
| asset      | 1 480 |    0 |       1 |  67 758 685 |                  1 479 |
| **Total**  | 3 358 |  381 | 667 669 | 111 418 157 |                  1 637 |

"Lines" is the sum of `loc` over text files; binary files have no line count. The 5 production files that are not
deep are `index.html` (18 lines), `src/styles.css` (8 649 lines), `supabase/migrations/20261028000000_accounts.sql` (182 lines), `supabase/migrations/20261109000000_assistant.sql` (31 lines), `supabase/migrations/20261127000000_records_writes_via_functions.sql` (22 lines).

## 3. Files by layer

A layer is a path rule, not a judgement (see the methodology). The first eleven rows hold all production source.

| Layer           | Path                            | Files | Deep |   Lines |      Bytes | Kinds                                       |
| --------------- | ------------------------------- | ----: | ---: | ------: | ---------: | ------------------------------------------- |
| app             | `src/*.ts(x)`, `src/styles.css` |     4 |    2 |   8 752 |    193 776 | production 3, config 1                      |
| ui              | `src/ui/`                       |   113 |  113 |  37 904 |  1 347 760 | production 113                              |
| viewer          | `src/viewer/`                   |    22 |   22 |   7 059 |    261 915 | production 22                               |
| store           | `src/store/`                    |    41 |   41 |   5 740 |    229 273 | production 41                               |
| persist         | `src/persist/`                  |     9 |    9 |   2 430 |     93 538 | production 9                                |
| online          | `src/online/`                   |     7 |    7 |   1 123 |     40 823 | production 7                                |
| shared          | `src/shared/`                   |     2 |    2 |     249 |      9 363 | production 2                                |
| core            | `src/core/`                     |   150 |  148 |  44 035 |  4 366 451 | production 148, doc 1, generated 1          |
| package:i18n    | `packages/i18n/`                |    33 |   29 |   8 915 |    728 931 | production 29, test 2, config 2             |
| package:nesting | `packages/nesting/`             |     9 |    6 |   1 340 |     47 978 | production 6, test 1, config 2              |
| backend         | `supabase/`                     |     7 |    2 |     976 |     42 094 | production 5, config 2                      |
| tests           | `tests/`                        |   363 |    0 |  76 138 |  3 760 576 | test 353, fixture 10                        |
| tools           | `tools/`                        |   129 |    0 |  29 162 |  1 257 353 | tool 126, doc 3                             |
| scripts         | `scripts/`                      |    21 |    0 |   1 833 |     81 175 | test 9, tool 12                             |
| docs            | `docs/`                         |   687 |    0 | 402 344 | 29 122 383 | doc 364, generated 323                      |
| goals           | `goals/`                        |    40 |    0 |   7 366 |  1 607 715 | doc 10, generated 4, asset 26               |
| public          | `public/`                       | 1 604 |    0 |     151 | 67 042 575 | generated 150, asset 1454                   |
| ci              | `.github/`                      |     5 |    0 |     516 |     23 614 | config 5                                    |
| agent-config    | `.claude/`                      |    92 |    0 |  23 768 |    838 236 | config 38, vendored 54                      |
| root            | files at the repository root    |    20 |    0 |   7 868 |    322 628 | production 1, doc 4, config 14, generated 1 |

### 3.1 Deep-analysis set per layer

| Layer           | Deep files | .ts | .tsx |     LOC |   LLOC | Functions | Exported symbols | Internal symbols |
| --------------- | ---------: | --: | ---: | ------: | -----: | --------: | ---------------: | ---------------: |
| app             |          2 |   1 |    1 |      94 |     71 |         6 |                3 |                3 |
| ui              |        113 |  21 |   92 |  37 904 | 35 386 |     4 072 |              315 |              414 |
| viewer          |         22 |  16 |    6 |   7 059 |  5 930 |       763 |              182 |              190 |
| store           |         41 |  41 |    0 |   5 740 |  4 757 |       743 |              179 |              160 |
| persist         |          9 |   9 |    0 |   2 430 |  2 023 |       224 |              123 |               59 |
| online          |          7 |   6 |    1 |   1 123 |    989 |       120 |               36 |               30 |
| shared          |          2 |   2 |    0 |     249 |    167 |        22 |               25 |                3 |
| core            |        148 | 148 |    0 |  44 032 | 36 796 |     3 892 |            1 425 |              903 |
| package:i18n    |         29 |  29 |    0 |   8 784 |  8 399 |        34 |               60 |               23 |
| package:nesting |          6 |   6 |    0 |   1 006 |    859 |        57 |               24 |               37 |
| backend         |          2 |   2 |    0 |     313 |    268 |        12 |                9 |               13 |
| **Total**       |        381 | 281 |  100 | 108 734 | 95 645 |     9 945 |            2 381 |            1 835 |

`app` is `src/main.tsx` (entry, `src/main.tsx:36` loads the UI) and `src/langInit.ts`; `backend` is
`supabase/functions/assistant/index.ts` and `prompt.ts`.

### 3.2 Deep-analysis set per directory

| Directory                       | Deep files |    LOC |
| ------------------------------- | ---------: | -----: |
| `packages/i18n/src/`            |          4 |  1 794 |
| `packages/i18n/src/ru/`         |         25 |  6 990 |
| `packages/nesting/src/`         |          6 |  1 006 |
| `src/`                          |          2 |     94 |
| `src/core/`                     |        122 | 37 593 |
| `src/core/catalog/`             |         14 |  4 093 |
| `src/core/catalog/brands/`      |          1 |     54 |
| `src/core/nesting/`             |          2 |     77 |
| `src/core/sellers/`             |          3 |    455 |
| `src/core/wizard/`              |          6 |  1 760 |
| `src/online/`                   |          7 |  1 123 |
| `src/persist/`                  |          9 |  2 430 |
| `src/shared/`                   |          2 |    249 |
| `src/store/`                    |         41 |  5 740 |
| `src/ui/`                       |         96 | 33 587 |
| `src/ui/info/`                  |          1 |  1 443 |
| `src/ui/shell/`                 |         16 |  2 874 |
| `src/viewer/`                   |         22 |  7 059 |
| `supabase/functions/assistant/` |          2 |    313 |

The source folders are flat: 122 of 148 core files sit directly in `src/core/` and 96 of 113 UI files
directly in `src/ui/`. The `domain` field of the inventory therefore falls back to the first word of the file name
for most files (a naming heuristic); it yields 180 distinct values over the 381 deep files and is not used for any
conclusion in stage 1.

## 4. Files not analysed deeply, and why

Grouped by kind and by the reason stored on each row.

| Kind       | Files |   Lines |       Bytes | Exclusion reason (verbatim from the inventory)                                                          |
| ---------- | ----: | ------: | ----------: | ------------------------------------------------------------------------------------------------------- |
| production |     3 |     235 |      12 404 | backend SQL migration: not TypeScript, counted by lines only (audited by reading in stage 2)            |
| production |     1 |      18 |         609 | HTML entry page: not TypeScript, counted by lines only; it loads src/main.tsx                           |
| production |     1 |   8 649 |     189 710 | stylesheet: not TypeScript, counted by lines only; the import edge is in the graph                      |
| test       |   353 |  56 608 |   2 465 992 | test code: parsed for the dependency graph and the stage 2 test map, not complexity-audited             |
| test       |     9 |     730 |      33 138 | Python test of a repository script: not shipped, not TypeScript                                         |
| test       |     3 |     377 |      15 367 | package test: parsed for the dependency graph and the stage 2 test map, not complexity-audited          |
| tool       |   126 |  29 080 |   1 241 130 | developer tool or acceptance script: not shipped; script files are parsed for the dependency graph only |
| tool       |    12 |   1 103 |      48 037 | repository script or hook: not shipped; script files are parsed for the dependency graph only           |
| doc        |   369 |  40 251 |   3 480 656 | documentation                                                                                           |
| doc        |    10 |   1 041 |      93 910 | goal file or goal report (documentation)                                                                |
| doc        |     3 |      82 |      16 223 | tool documentation                                                                                      |
| config     |    38 |   2 726 |     163 046 | agent skill, hook or settings (agent configuration, not shipped)                                        |
| config     |    11 |     214 |       6 372 | repository configuration                                                                                |
| config     |     6 |     516 |      18 626 | package, compiler or backend configuration                                                              |
| config     |     5 |     516 |      23 614 | CI workflow (configuration)                                                                             |
| config     |     3 |     251 |      10 349 | build configuration: parsed for the dependency graph only                                               |
| config     |     1 |       9 |         370 | ambient type declarations only, no runtime code                                                         |
| generated  |   164 | 362 977 |   6 982 726 | element-box data written by `pnpm browser:capture`                                                      |
| generated  |   158 |       0 |  18 727 392 | screenshot written by `pnpm browser:capture` (binary asset)                                             |
| generated  |   150 |     150 |     655 436 | catalog picture generated by `pnpm catalog:snapshots` (.prettierignore)                                 |
| generated  |     4 |   6 325 |     142 259 | goal-run report data (.prettierignore: goals/reports/)                                                  |
| generated  |     1 |      94 |      18 487 | generated by `pnpm catalog:docs` (.prettierignore)                                                      |
| generated  |     1 |   6 409 |     218 631 | lockfile generated by pnpm                                                                              |
| generated  |     1 |       1 |   2 705 532 | seller catalogue data generated by tools/sellers (ADR-161, .prettierignore)                             |
| fixture    |    10 |  19 530 |   1 294 584 | test fixture or golden data (.prettierignore lists the generated ones)                                  |
| vendored   |    26 |  14 426 |     409 176 | agent definition taken from maslennikov-ig/claude-code-orchestrator-kit (CLAUDE.md, Repository layout)  |
| vendored   |    15 |   2 191 |     107 868 | vendored agents copied from affaan-m/everything-claude-code (.prettierignore, N383)                     |
| vendored   |     9 |   4 099 |     139 348 | vendored skill copied from affaan-m/everything-claude-code (.prettierignore)                            |
| vendored   |     4 |     326 |      18 798 | vendored skill copied verbatim from JuliusBrussee/caveman (.prettierignore)                             |
| asset      | 1 453 |       0 |  66 386 604 | binary asset: seller product picture fetched by tools/sellers (ADR-161)                                 |
| asset      |    26 |       0 |   1 371 546 | binary asset: screenshot kept with a goal report                                                        |
| asset      |     1 |       1 |         535 | static asset served as is                                                                               |
| **Total**  | 2 977 | 558 935 | 106 998 475 |                                                                                                         |

Notes on the groups (verified by reading the classifier, `.prettierignore` and the paths):

- **Generated** (479 files). `docs/research/ui-capture/` holds 158 screenshots and 164 element-box files
  written by `pnpm browser:capture`; `public/catalog/` holds 150 catalog pictures written by
  `pnpm catalog:snapshots`; `src/core/sellers/regency.json` is one line of 2 705 532 bytes written by `tools/sellers`;
  `docs/catalog.md`, `pnpm-lock.yaml` and four goal-run report files complete the group.
- **Assets** (1 480 files). `public/sellers/` holds 1 453 seller product pictures
  (66 386 604 bytes, 60 % of all tracked bytes); 26 screenshots sit beside goal reports; `public/icon.svg` is the
  only hand-made asset.
- **Vendored** (54 files). Agent and skill files copied from three other repositories. The 26 kit agents
  are classified vendored because `CLAUDE.md` "Repository layout" names their origin; the repository's own skill files
  and `.claude/settings.json` (38 files of kind config) are not.
- **Fixtures** (10 files, 19 530 lines). Everything under `tests/fixtures/` and every `.json`/`.jsonl` file under
  `tests/`.
- **Tests** (365 files). 349 files match `*.test.ts(x)` (the set `data/test-map.json` must cover in stage 2); the other
  16 are helper and setup files and 9 Python tests of repository scripts.
- **Tools** (138 files). `tools/` has 105 folders; 101 files are find-it acceptance scripts
  (`tools/<area>/find-it*.mjs`).
- **Production, not TypeScript** (5 files). Counted by lines only. `src/styles.css` is one stylesheet of
  8 649 lines, imported once as a side effect (`src/main.tsx:17`); its structure is not analysed in stage 1.

## 5. The 30 largest production files

By lines at the commit. Functions, cyclomatic sum and the longest function are from `data/metrics.json`; fan-in and
fan-out from `data/dependency-graph.json` (distinct files, every edge kind).

|  # | File                                   | Layer        |   LOC |  LLOC | Functions | Cyclomatic sum | Fan-in | Fan-out | Longest function (lines)                                               |
| -: | -------------------------------------- | ------------ | ----: | ----: | --------: | -------------: | -----: | ------: | ---------------------------------------------------------------------- |
|  1 | `src/ui/Inspector.tsx`                 | ui           | 2 354 | 2 245 |       300 |            601 |      4 |      33 | `src/ui/Inspector.tsx:539` `SpaceEditor` (290)                         |
|  2 | `src/ui/Project.tsx`                   | ui           | 2 247 | 2 125 |       266 |            538 |      4 |      59 | `src/ui/Project.tsx:1726` `RoomSection` (518)                          |
|  3 | `src/viewer/ViewerScene.tsx`           | viewer       | 2 009 | 1 761 |       259 |            554 |      1 |      36 | `src/viewer/ViewerScene.tsx:1413` `Panels` (314)                       |
|  4 | `src/ui/CatalogPage.tsx`               | ui           | 1 734 | 1 634 |       159 |            348 |      1 |      28 | `src/ui/CatalogPage.tsx:100` `CatalogPage` (575)                       |
|  5 | `src/core/design.ts`                   | core         | 1 662 | 1 513 |       113 |            734 |     75 |       9 | `src/core/design.ts:1185` `validateDesign` (332)                       |
|  6 | `src/core/cabinet.ts`                  | core         | 1 585 | 1 450 |        47 |            350 |      8 |       4 | `src/core/cabinet.ts:264` `buildCabinet` (1225)                        |
|  7 | `src/ui/RoomDrawings.tsx`              | ui           | 1 472 | 1 386 |       175 |            513 |      1 |      36 | `src/ui/RoomDrawings.tsx:106` `RoomPlan` (757)                         |
|  8 | `src/ui/info/features.ts`              | ui           | 1 443 | 1 427 |         0 |              1 |      2 |       1 | no function (data table)                                               |
|  9 | `src/store/designStore.ts`             | store        | 1 377 | 1 268 |       178 |            483 |     83 |      41 | `src/store/designStore.ts:140` `useDesign (callback of create)` (1238) |
| 10 | `src/core/roomfill.ts`                 | core         | 1 310 | 1 074 |       137 |            385 |      3 |      14 | `src/core/roomfill.ts:836` `fillPlan` (212)                            |
| 11 | `src/ui/Elevation.tsx`                 | ui           | 1 225 | 1 146 |       141 |            366 |      5 |      21 | `src/ui/Elevation.tsx:90` `Elevation` (737)                            |
| 12 | `src/viewer/AR.tsx`                    | viewer       | 1 210 | 1 020 |       101 |            287 |      2 |       7 | `src/viewer/AR.tsx:498` `enterAR` (79)                                 |
| 13 | `packages/i18n/src/print-text.ts`      | package:i18n | 1 178 | 1 146 |         0 |              1 |      1 |       0 | no function (data table)                                               |
| 14 | `src/core/assembly.ts`                 | core         | 1 165 |   967 |       116 |            401 |      1 |      14 | `src/core/assembly.ts:707` `stepInstruction` (174)                     |
| 15 | `src/ui/RunRequests.tsx`               | ui           | 1 163 | 1 090 |       129 |            315 |      2 |      10 | `src/ui/RunRequests.tsx:694` `RunHandlesAndSinks` (314)                |
| 16 | `packages/i18n/src/ru/data-catalog.ts` | package:i18n | 1 102 | 1 093 |         0 |              1 |      2 |       0 | no function (data table)                                               |
| 17 | `src/core/catalog/furniture.ts`        | core         | 1 094 | 1 086 |        44 |             45 |      1 |       3 | `src/core/catalog/furniture.ts:785` `create` (14)                      |
| 18 | `src/core/wallfill.ts`                 | core         | 1 090 |   906 |       110 |            345 |      5 |      12 | `src/core/wallfill.ts:839` `suggestMixes` (229)                        |
| 19 | `src/core/room.ts`                     | core         | 1 089 |   896 |        92 |            375 |     43 |       6 | `src/core/room.ts:531` `roomChecks` (151)                              |
| 20 | `src/ui/Editors.tsx`                   | ui           |   958 |   933 |       100 |            185 |      1 |      16 | `src/ui/Editors.tsx:521` `FrameEditor` (438)                           |
| 21 | `src/core/catalog/kitchen.ts`          | core         |   897 |   893 |        60 |             61 |      3 |       3 | `src/core/catalog/kitchen.ts:827` `create` (10)                        |
| 22 | `src/core/projectValidate.ts`          | core         |   858 |   827 |        35 |            546 |      4 |      16 | `src/core/projectValidate.ts:191` `validateProject` (620)              |
| 23 | `src/persist/db.ts`                    | persist      |   856 |   696 |       114 |            170 |     10 |      16 | `src/persist/db.ts:108` `FurnitureDb.constructor` (153)                |
| 24 | `src/ui/Dialogs.tsx`                   | ui           |   852 |   818 |        69 |            153 |     22 |      22 | `src/ui/Dialogs.tsx:303` `MaterialsPanel` (451)                        |
| 25 | `src/core/wizard/steps.ts`             | core         |   798 |   720 |        92 |            193 |      4 |       8 | `src/core/wizard/steps.ts:221` `putBoard` (47)                         |
| 26 | `src/ui/Variables.tsx`                 | ui           |   791 |   743 |        93 |            194 |      4 |      12 | `src/ui/Variables.tsx:556` `SetCard` (146)                             |
| 27 | `src/core/variableCore.ts`             | core         |   777 |   653 |        75 |            302 |      4 |       7 | `src/core/variableCore.ts:228` `evaluateExpr` (122)                    |
| 28 | `packages/i18n/src/ru/core2.ts`        | package:i18n |   774 |   769 |         0 |              1 |      1 |       0 | no function (data table)                                               |
| 29 | `src/ui/wizardParts.tsx`               | ui           |   769 |   717 |        81 |            191 |      2 |      17 | `src/ui/wizardParts.tsx:220` `FieldInput` (236)                        |
| 30 | `src/core/projectWorktops.ts`          | core         |   765 |   667 |       132 |            316 |      9 |      15 | `src/core/projectWorktops.ts:270` `planRuns` (355)                     |

Reading (measured): the 30 files hold 36 604 of the 108 734 deep lines (34 %). Four of them are text or data
tables with no function (`src/ui/info/features.ts`, `packages/i18n/src/print-text.ts`,
`packages/i18n/src/ru/data-catalog.ts`, `packages/i18n/src/ru/core2.ts`); their size is not complexity.
The complexity ranking is in [complexity-metrics.md](complexity-metrics.md).

## 6. Symbols

[data/symbol-inventory.json](data/symbol-inventory.json) has one key per deep file (381 keys) with `exports` and
`internal`, each entry `{ name, kind, line }`. Only top-level declarations are listed; the kind rules (what counts
as a hook or a component) are in [methodology.md](methodology.md#64-symbols).

| Symbol kind | Exported | Internal (top level, not exported) | Total |
| ----------- | -------: | ---------------------------------: | ----: |
| function    |    1 333 |                                797 | 2 130 |
| component   |      208 |                                164 |   372 |
| hook        |       70 |                                 11 |    81 |
| class       |        4 |                                  4 |     8 |
| const       |      306 |                                485 |   791 |
| variable    |        0 |                                 87 |    87 |
| interface   |      212 |                                167 |   379 |
| type        |      125 |                                120 |   245 |
| re-export   |      123 |                                  0 |   123 |
| **Total**   |    2 381 |                              1 835 | 4 216 |

Per layer the counts are in the table of section 3.1. Reading (measured): `src/core` exports 1 425 of the
2 381 exported symbols (60 %); `src/ui` has more internal top-level symbols (414) than exported ones (315),
which matches large files that keep many components private.

## 7. `CLAUDE.md` "Repository layout" checked against the inventory

Each claim of the layout section, read at the commit and compared with the data. "Holds" means no counter-example
was found by the query named.

| # | Claim in `CLAUDE.md` | Result | Evidence |
| - | -------------------- | ------ | -------- |
| 1 | `src/core` imports nothing from React, three or Dexie | holds (measured) | the 148 core files have no edge to an external package (`data/dependency-graph.json` `packages.byLayer.groups.core.external` is empty) |
| 2 | Packages today: `i18n` and `nesting`, each with its own `tests/` | holds (measured) | `packages/i18n/` 33 files (29 source, 2 tests), `packages/nesting/` 9 files (6 source, 1 test) |
| 3 | `src/store` is the Zustand store | holds, with a detail (measured) | 11 of 41 store files import `zustand` (first: `src/store/designStore.ts:4`); 19 import `react` (hooks such as `src/store/useView.ts:1`), which the layout line does not mention |
| 4 | `src/persist` is IndexedDB (Dexie) storage | partly (measured) | `dexie` is imported by 1 file (`src/persist/db.ts:1`); 3 of the 9 files import `three` for glTF reading (`src/persist/gltf.ts:7`, `src/persist/gltfRoom.ts:7`, type only at `src/persist/models.ts:94`), which the layout line does not mention |
| 5 | `src/viewer` is the lazy three.js preview | holds for the heavy files (measured) | see [dependency-analysis.md](dependency-analysis.md#9-dynamic-import-boundaries); 2 UI files import `src/viewer/renderBridge.ts` statically (`src/ui/Assembly.tsx:41`, `src/ui/Output.tsx:25`) |
| 6 | `src/shared` imports nothing from the app | holds (measured) | both files have fan-out 0 |
| 7 | `src/online` and `supabase/` (`functions/assistant`, `migrations/`) | holds (measured) | 7 files in `src/online/`; `supabase/` has 2 function files, 3 migrations, `config.toml`, `.gitignore` |
| 8 | `tools/`: the catalog PDF extractor, find-it scripts, `tools/lib`, `tools/capture` | incomplete (measured) | also present and not named: `tools/sellers/` (5 files), `tools/supabase/` (3), `tools/regress.mjs`, `tools/catch-up/`, `tools/mobile-middle/`, `tools/architecture-audit/` (2 at the commit) |
| 9 | `scripts/check-docs.py` and `scripts/*_hook.py` | incomplete (measured) | 4 hooks match; also present: `dups.py`, `gaps.py`, `ledger_gates.py`, `hooklib.py`, `assistant-eval.mjs`, `sync-pending.mjs`, and 9 `test_*.py` files |
| 10 | `docs/adr/` pending ADRs, `README.md`, `_template.md`; `docs/adr-done/` implemented | holds (measured) | 3 pending ADR files plus `README.md`, `_template.md` and the two gap ledgers; 307 files in `docs/adr-done/` |
| 11 | `.claude/skills/` list | holds (measured) | 38 `SKILL.md` files: the 25 named skills, 8 `ecc-*` folders and 5 `health-*` folders. The parenthesis names seven `ecc-*` topics; the eighth folder is `ecc-react-performance` |
| 12 | `.claude/agents/`: eight areas and 14 `ecc-*` agents | holds (measured) | 26 files in the eight area folders; `.claude/agents/ecc/` has 14 agent files and a `LICENSE` |
| 13 | `.github/workflows/ci.yml` and `deploy.yml` | incomplete (measured) | three more workflows exist: `deploy-assistant.yml`, `seller-pictures.yml`, `seller-prices.yml` |
| 14 | (not in the layout) | not listed | `public/` (1 604 files), `goals/` (40 files), `src/main.tsx`, `src/langInit.ts`, `src/styles.css`, `csp.ts` and `index.html` have no line in the layout section; `goals/` is named only inside the `goal-runner` skill description |

Other documentation compared with the code is in
[dependency-analysis.md](dependency-analysis.md#8-layer-matrix-against-the-intended-rules) (the layer rules and
`docs/architecture.md`).

## 8. Machine-readable files

| File | Content | Rows |
| ---- | ------- | ---- |
| [data/baseline.json](data/baseline.json) | commit, branch, date | 1 |
| [data/file-inventory.json](data/file-inventory.json) | one row per tracked file: path, kind, layer, domain, loc, bytes, analysis, exclusionReason | 3 358 |
| [data/symbol-inventory.json](data/symbol-inventory.json) | exports and internal top-level symbols per deep file | 381 files, 4 216 symbols |
| [data/dependency-graph.json](data/dependency-graph.json) | nodes, edges, cycles, depth, layer and directory aggregates | 861 nodes, 5 497 edges |
| [data/metrics.json](data/metrics.json) | per-file metrics, top functions, hotspots, bundle, duplication, unavailable | 381 files |
| [data/coverage-manifest.json](data/coverage-manifest.json) | which document analyses each deep file | 381 deep files |
