# Complexity metrics

Stage 1 of the architecture audit. Audited commit `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Every number is **measured** and comes from
[data/metrics.json](data/metrics.json) (per-file metrics, `topFunctions`, `hotspots`, `bundle`, `duplication`,
`unavailable`), printed by `python3 -I` scripts. The counting rules are quoted in full in
[methodology.md](methodology.md#6-counting-rules); the short form:

- **LOC** = lines of the file; **LLOC** = lines with at least one syntax token (no blank or comment-only lines).
- **Cyclomatic** = 1 + branches (`if`, `?:`, loops, `case`, `catch`, `&&`, `||`, `??` and their assignments) per
  function; a nested function is counted on its own.
- **Cognitive** = an approximation of the SonarSource rules (nesting-weighted); it is not the Sonar number.
- **Nesting** = deepest nesting of control-flow statements inside one function.
- **Function length** = lines from the first to the last token of the function.
- Scope: the 381 deep production files (9 945 functions). Tests, tools and CSS are not measured.

How to read the tables: a `path:line` is the first line of the function at the audited commit. Rankings say where
the code is dense; they do not say that anything is wrong or slow. Section 9 separates what was measured from what
is theoretical.

## 1. Per layer

| Layer           | Files |     LOC |   LLOC | LLOC / LOC | Functions | Cyclomatic sum | Cognitive sum | Cyclomatic per function | Cyclomatic per 100 LLOC |
| --------------- | ----: | ------: | -----: | ---------: | --------: | -------------: | ------------: | ----------------------: | ----------------------: |
| app             |     2 |      94 |     71 |       0.76 |         6 |             10 |             2 |                    1.67 |                    14.1 |
| ui              |   113 |  37 904 | 35 386 |       0.93 |     4 072 |          9 135 |         5 108 |                    2.24 |                    25.8 |
| viewer          |    22 |   7 059 |  5 930 |       0.84 |       763 |          1 867 |         1 104 |                    2.45 |                    31.5 |
| store           |    41 |   5 740 |  4 757 |       0.83 |       743 |          1 539 |           804 |                    2.07 |                    32.4 |
| persist         |     9 |   2 430 |  2 023 |       0.83 |       224 |            524 |           344 |                    2.34 |                    25.9 |
| online          |     7 |   1 123 |    989 |       0.88 |       120 |            328 |           249 |                    2.73 |                    33.2 |
| shared          |     2 |     249 |    167 |       0.67 |        22 |             67 |            35 |                    3.05 |                    40.1 |
| core            |   148 |  44 032 | 36 796 |       0.84 |     3 892 |         13 089 |        11 194 |                    3.36 |                    35.6 |
| package:i18n    |    29 |   8 784 |  8 399 |       0.96 |        34 |            120 |            75 |                    3.53 |                     1.4 |
| package:nesting |     6 |   1 006 |    859 |       0.85 |        57 |            298 |           277 |                    5.23 |                    34.7 |
| backend         |     2 |     313 |    268 |       0.86 |        12 |             63 |            44 |                    5.25 |                    23.5 |
| **Total**       |   381 | 108 734 | 95 645 |       0.88 |     9 945 |         27 040 |        19 236 |                    2.72 |                    28.3 |

Reading (measured):

- `core` and `ui` together hold 75 % of the logical lines and 82 % of the cyclomatic sum.
- Branch density is highest in `core` (35.6 per 100 LLOC) and lowest in `package:i18n` (1.4), which is
  text tables. `ui` has more functions than `core` (4 072 against 3 892) with a lower sum: many small callbacks.
- The cognitive sum is lower than the cyclomatic sum in every layer because a nested function starts again at
  nesting 0 (a stated deviation of the approximation); under the Sonar rules it would be higher for callback-heavy
  React code (theoretical). Compare functions within this table, not with Sonar thresholds.

## 2. Files

Thresholds for orientation only (no tool or rule of the repository sets them): 80 of 381 files contain a function
with cyclomatic complexity of 20 or more, 18 one of 50 or more; 102 contain a function of 100 lines or more, 47 one of
200 or more. In 59 files the highest value belongs to module-level code (data tables with no function).

### 2.1 Top 25 files by cyclomatic sum

|  # | File                          | Layer  | Cyclomatic sum | Cognitive sum | Functions |  LLOC | Most complex function (cyclomatic)                                |
| -: | ----------------------------- | ------ | -------------: | ------------: | --------: | ----: | ----------------------------------------------------------------- |
|  1 | `src/core/design.ts`          | core   |            734 |           651 |       113 | 1 513 | `src/core/design.ts:1185` `validateDesign` (156)                  |
|  2 | `src/ui/Inspector.tsx`        | ui     |            601 |           326 |       300 | 2 245 | `src/ui/Inspector.tsx:539` `SpaceEditor` (38)                     |
|  3 | `src/viewer/ViewerScene.tsx`  | viewer |            554 |           320 |       259 | 1 761 | `src/viewer/ViewerScene.tsx:1535` `(callback of call)` (31)       |
|  4 | `src/core/projectValidate.ts` | core   |            546 |           587 |        35 |   827 | `src/core/projectValidate.ts:191` `validateProject` (380)         |
|  5 | `src/ui/Project.tsx`          | ui     |            538 |           281 |       266 | 2 125 | `src/ui/Project.tsx:1726` `RoomSection` (43)                      |
|  6 | `src/ui/RoomDrawings.tsx`     | ui     |            513 |           305 |       175 | 1 386 | `src/ui/RoomDrawings.tsx:106` `RoomPlan` (63)                     |
|  7 | `src/store/designStore.ts`    | store  |            483 |           309 |       178 | 1 268 | `src/store/designStore.ts:150` `commit` (23)                      |
|  8 | `src/core/assembly.ts`        | core   |            401 |           395 |       116 |   967 | `src/core/assembly.ts:707` `stepInstruction` (68)                 |
|  9 | `src/core/roomfill.ts`        | core   |            385 |           339 |       137 | 1 074 | `src/core/roomfill.ts:1105` `roomProject` (37)                    |
| 10 | `src/core/room.ts`            | core   |            375 |           280 |        92 |   896 | `src/core/room.ts:938` `validateRoom` (62)                        |
| 11 | `src/ui/Elevation.tsx`        | ui     |            366 |           204 |       141 | 1 146 | `src/ui/Elevation.tsx:90` `Elevation` (56)                        |
| 12 | `src/core/cabinet.ts`         | core   |            350 |           437 |        47 | 1 450 | `src/core/cabinet.ts:610` `visit` (133)                           |
| 13 | `src/ui/CatalogPage.tsx`      | ui     |            348 |           204 |       159 | 1 634 | `src/ui/CatalogPage.tsx:100` `CatalogPage` (45)                   |
| 14 | `src/core/wallfill.ts`        | core   |            345 |           344 |       110 |   906 | `src/core/wallfill.ts:839` `suggestMixes` (53)                    |
| 15 | `src/core/projectTemplate.ts` | core   |            323 |           300 |        52 |   551 | `src/core/projectTemplate.ts:434` `validateProjectTemplate` (156) |
| 16 | `src/core/projectWorktops.ts` | core   |            316 |           253 |       132 |   667 | `src/core/projectWorktops.ts:331` `(callback of forEach)` (28)    |
| 17 | `src/ui/RunRequests.tsx`      | ui     |            315 |           186 |       129 | 1 090 | `src/ui/RunRequests.tsx:349` `AskRunParts` (29)                   |
| 18 | `src/core/variableCore.ts`    | core   |            302 |           288 |        75 |   653 | `src/core/variableCore.ts:243` `primary` (30)                     |
| 19 | `src/viewer/AR.tsx`           | viewer |            287 |           201 |       101 | 1 020 | `src/viewer/AR.tsx:702` `(callback of useFrame)` (23)             |
| 20 | `src/core/moveTo.ts`          | core   |            247 |           264 |        66 |   583 | `src/core/moveTo.ts:289` `plan` (60)                              |
| 21 | `src/core/repairs.ts`         | core   |            246 |           226 |        70 |   503 | `src/core/repairs.ts:391` `candidates` (44)                       |
| 22 | `src/core/connections.ts`     | core   |            242 |           215 |        60 |   453 | `src/core/connections.ts:354` `settleConnections` (24)            |
| 23 | `src/core/projectRuns.ts`     | core   |            239 |           195 |        91 |   535 | `src/core/projectRuns.ts:582` `cutoutOutlines` (17)               |
| 24 | `src/core/sets.ts`            | core   |            239 |           181 |       106 |   504 | `src/core/sets.ts:196` `syncSets` (36)                            |
| 25 | `src/viewer/Viewer3D.tsx`     | viewer |            234 |           116 |        60 |   560 | `src/viewer/Viewer3D.tsx:87` `Viewer3D` (122)                     |

### 2.2 Top 25 files by cognitive sum

|  # | File                          | Layer  | Cognitive sum | Cyclomatic sum | Most complex function (cognitive)                                 |
| -: | ----------------------------- | ------ | ------------: | -------------: | ----------------------------------------------------------------- |
|  1 | `src/core/design.ts`          | core   |           651 |            734 | `src/core/design.ts:1185` `validateDesign` (193)                  |
|  2 | `src/core/projectValidate.ts` | core   |           587 |            546 | `src/core/projectValidate.ts:191` `validateProject` (470)         |
|  3 | `src/core/cabinet.ts`         | core   |           437 |            350 | `src/core/cabinet.ts:610` `visit` (241)                           |
|  4 | `src/core/assembly.ts`        | core   |           395 |            401 | `src/core/assembly.ts:707` `stepInstruction` (116)                |
|  5 | `src/core/wallfill.ts`        | core   |           344 |            345 | `src/core/wallfill.ts:324` `candidates` (88)                      |
|  6 | `src/core/roomfill.ts`        | core   |           339 |            385 | `src/core/roomfill.ts:1105` `roomProject` (66)                    |
|  7 | `src/ui/Inspector.tsx`        | ui     |           326 |            601 | `src/ui/Inspector.tsx:539` `SpaceEditor` (32)                     |
|  8 | `src/viewer/ViewerScene.tsx`  | viewer |           320 |            554 | `src/viewer/ViewerScene.tsx:159` `ThreeMore` (35)                 |
|  9 | `src/store/designStore.ts`    | store  |           309 |            483 | `src/store/designStore.ts:150` `commit` (21)                      |
| 10 | `src/ui/RoomDrawings.tsx`     | ui     |           305 |            513 | `src/ui/RoomDrawings.tsx:106` `RoomPlan` (58)                     |
| 11 | `src/core/projectTemplate.ts` | core   |           300 |            323 | `src/core/projectTemplate.ts:434` `validateProjectTemplate` (192) |
| 12 | `src/core/variableCore.ts`    | core   |           288 |            302 | `src/core/variableCore.ts:243` `primary` (47)                     |
| 13 | `src/ui/Project.tsx`          | ui     |           281 |            538 | `src/ui/Project.tsx:1726` `RoomSection` (62)                      |
| 14 | `src/core/room.ts`            | core   |           280 |            375 | `src/core/room.ts:531` `roomChecks` (57)                          |
| 15 | `src/core/moveTo.ts`          | core   |           264 |            247 | `src/core/moveTo.ts:289` `plan` (93)                              |
| 16 | `src/core/projectWorktops.ts` | core   |           253 |            316 | `src/core/projectWorktops.ts:331` `(callback of forEach)` (51)    |
| 17 | `src/core/repairs.ts`         | core   |           226 |            246 | `src/core/repairs.ts:391` `candidates` (78)                       |
| 18 | `src/core/connections.ts`     | core   |           215 |            242 | `src/core/connections.ts:354` `settleConnections` (40)            |
| 19 | `src/ui/CatalogPage.tsx`      | ui     |           204 |            348 | `src/ui/CatalogPage.tsx:100` `CatalogPage` (36)                   |
| 20 | `src/ui/Elevation.tsx`        | ui     |           204 |            366 | `src/ui/Elevation.tsx:90` `Elevation` (47)                        |
| 21 | `src/viewer/AR.tsx`           | viewer |           201 |            287 | `src/viewer/AR.tsx:702` `(callback of useFrame)` (25)             |
| 22 | `src/core/snap.ts`            | core   |           197 |            180 | `src/core/snap.ts:256` `snapDrag` (90)                            |
| 23 | `src/core/projectRuns.ts`     | core   |           195 |            239 | `src/core/projectRuns.ts:582` `cutoutOutlines` (35)               |
| 24 | `src/core/roomFloor.ts`       | core   |           187 |            123 | `src/core/roomFloor.ts:57` `footprintFromFloor` (180)             |
| 25 | `src/core/common.ts`          | core   |           186 |            163 | `src/core/common.ts:111` `commonPanelCheck` (96)                  |

### 2.3 Top 25 files by nesting depth

Distribution of `nestingMax` over the 381 files: depth 0: 95, depth 1: 97, depth 2: 87, depth 3: 66, depth 4: 26, depth 5: 8, depth 6: 2. The per-file data
records the depth but not which function reaches it, so the last column cites the function with the highest
cognitive score in the file, which is usually but not necessarily the deepest one.

|  # | File                            | Layer           | Nesting max | Cognitive max | Function with the highest cognitive score in the file       |
| -: | ------------------------------- | --------------- | ----------: | ------------: | ----------------------------------------------------------- |
|  1 | `src/core/roomFloor.ts`         | core            |           6 |           180 | `src/core/roomFloor.ts:57` `footprintFromFloor`             |
|  2 | `src/core/projectProfiles.ts`   | core            |           6 |            34 | `src/core/projectProfiles.ts:354` `projectCutlist`          |
|  3 | `src/core/projectValidate.ts`   | core            |           5 |           470 | `src/core/projectValidate.ts:191` `validateProject`         |
|  4 | `src/core/design.ts`            | core            |           5 |           193 | `src/core/design.ts:1185` `validateDesign`                  |
|  5 | `src/core/moveTo.ts`            | core            |           5 |            93 | `src/core/moveTo.ts:289` `plan`                             |
|  6 | `src/core/wallfill.ts`          | core            |           5 |            88 | `src/core/wallfill.ts:324` `candidates`                     |
|  7 | `src/core/roomScanFrame.ts`     | core            |           5 |            53 | `src/core/roomScanFrame.ts:39` `scanOrigin`                 |
|  8 | `src/core/assistant.ts`         | core            |           5 |            44 | `src/core/assistant.ts:158` `walk`                          |
|  9 | `src/online/client.ts`          | online          |           5 |            42 | `src/online/client.ts:213` `syncOnce`                       |
| 10 | `src/ui/CatalogPage.tsx`        | ui              |           5 |            36 | `src/ui/CatalogPage.tsx:100` `CatalogPage`                  |
| 11 | `src/core/cabinet.ts`           | core            |           4 |           241 | `src/core/cabinet.ts:610` `visit`                           |
| 12 | `src/core/projectTemplate.ts`   | core            |           4 |           192 | `src/core/projectTemplate.ts:434` `validateProjectTemplate` |
| 13 | `src/core/frame.ts`             | core            |           4 |           103 | `src/core/frame.ts:63` `buildFrame`                         |
| 14 | `src/core/common.ts`            | core            |           4 |            96 | `src/core/common.ts:111` `commonPanelCheck`                 |
| 15 | `src/core/snap.ts`              | core            |           4 |            90 | `src/core/snap.ts:256` `snapDrag`                           |
| 16 | `src/core/repairs.ts`           | core            |           4 |            78 | `src/core/repairs.ts:391` `candidates`                      |
| 17 | `src/core/roomfill.ts`          | core            |           4 |            66 | `src/core/roomfill.ts:1105` `roomProject`                   |
| 18 | `src/core/sets.ts`              | core            |           4 |            65 | `src/core/sets.ts:196` `syncSets`                           |
| 19 | `src/core/roomOpenings.ts`      | core            |           4 |            59 | `src/core/roomOpenings.ts:101` `wallOpenings`               |
| 20 | `src/core/room.ts`              | core            |           4 |            57 | `src/core/room.ts:531` `roomChecks`                         |
| 21 | `packages/nesting/src/place.ts` | package:nesting |           4 |            50 | `packages/nesting/src/place.ts:210` `runAttempt`            |
| 22 | `src/core/variableCore.ts`      | core            |           4 |            47 | `src/core/variableCore.ts:243` `primary`                    |
| 23 | `src/core/roomScan.ts`          | core            |           4 |            41 | `src/core/roomScan.ts:203` `footprintFromSegments`          |
| 24 | `src/core/connections.ts`       | core            |           4 |            40 | `src/core/connections.ts:354` `settleConnections`           |
| 25 | `src/viewer/sceneGeometry.tsx`  | viewer          |           4 |            38 | `src/viewer/sceneGeometry.tsx:123` `followUpGeometry`       |

### 2.4 Top 25 files by their longest function

One row per file: the longest function of each file (the data keeps only that one per file, so a file's second
long function appears only if it is in section 3).

|  # | Function                                                        | Lines | File LOC | Share of the file | Layer  |
| -: | --------------------------------------------------------------- | ----: | -------: | ----------------: | ------ |
|  1 | `src/store/designStore.ts:140` `useDesign (callback of create)` |  1238 |    1 377 |              90 % | store  |
|  2 | `src/core/cabinet.ts:264` `buildCabinet`                        |  1225 |    1 585 |              77 % | core   |
|  3 | `src/ui/RoomDrawings.tsx:106` `RoomPlan`                        |   757 |    1 472 |              51 % | ui     |
|  4 | `src/ui/Elevation.tsx:90` `Elevation`                           |   737 |    1 225 |              60 % | ui     |
|  5 | `src/core/projectValidate.ts:191` `validateProject`             |   620 |      858 |              72 % | core   |
|  6 | `src/ui/CatalogPage.tsx:100` `CatalogPage`                      |   575 |    1 734 |              33 % | ui     |
|  7 | `src/viewer/Viewer3D.tsx:87` `Viewer3D`                         |   522 |      610 |              86 % | viewer |
|  8 | `src/ui/Project.tsx:1726` `RoomSection`                         |   518 |    2 247 |              23 % | ui     |
|  9 | `src/ui/MaterialDialog.tsx:108` `MaterialFields`                |   501 |      608 |              82 % | ui     |
| 10 | `src/ui/Dialogs.tsx:303` `MaterialsPanel`                       |   451 |      852 |              53 % | ui     |
| 11 | `src/ui/Editors.tsx:521` `FrameEditor`                          |   438 |      958 |              46 % | ui     |
| 12 | `src/ui/shell/EditorWork.tsx:190` `EditorWork`                  |   430 |      619 |              69 % | ui     |
| 13 | `src/ui/RoomFill.tsx:291` `RoomFill`                            |   382 |      672 |              57 % | ui     |
| 14 | `src/ui/WizardForm.tsx:41` `WizardForm`                         |   371 |      421 |              88 % | ui     |
| 15 | `src/core/projectModel.ts:72` `buildProjectModel`               |   370 |      672 |              55 % | core   |
| 16 | `src/ui/shell/ProjectsPage.tsx:52` `ProjectsPage`               |   367 |      484 |              76 % | ui     |
| 17 | `src/ui/shell/MoreMenu.tsx:35` `MoreMenu`                       |   361 |      395 |              91 % | ui     |
| 18 | `src/core/projectWorktops.ts:270` `planRuns`                    |   355 |      765 |              46 % | core   |
| 19 | `src/core/frame.ts:63` `buildFrame`                             |   341 |      623 |              55 % | core   |
| 20 | `src/core/design.ts:1185` `validateDesign`                      |   332 |    1 662 |              20 % | core   |
| 21 | `src/ui/PrintSheet.tsx:27` `PrintSheet`                         |   330 |      356 |              93 % | ui     |
| 22 | `src/ui/Gaps.tsx:46` `GapsPage`                                 |   319 |      483 |              66 % | ui     |
| 23 | `src/ui/RunRequests.tsx:694` `RunHandlesAndSinks`               |   314 |    1 163 |              27 % | ui     |
| 24 | `src/viewer/ViewerScene.tsx:1413` `Panels`                      |   314 |    2 009 |              16 % | viewer |
| 25 | `src/core/roomFloor.ts:57` `footprintFromFloor`                 |   310 |      366 |              85 % | core   |

Reading (measured): in several files one function is most of the file. For React components this is the component
function itself with its hooks, handlers and JSX, so "function length" there measures component size
(`src/ui/Inspector.tsx:539` `SpaceEditor` is one such case); stage 2 says what each one contains.

## 3. Functions

`topFunctions` holds the 50 highest functions by cyclomatic and the 50 highest by cognitive complexity over all deep
files (61 distinct functions). The lowest entries of the two lists have cyclomatic 30 and cognitive 38.

### 3.1 Top 25 functions by cyclomatic complexity

|  # | Location                                | Function                  | Cyclomatic | Cognitive | Nesting | Lines |
| -: | --------------------------------------- | ------------------------- | ---------: | --------: | ------: | ----: |
|  1 | `src/core/projectValidate.ts:191`       | `validateProject`         |        380 |       470 |       5 |   620 |
|  2 | `src/core/design.ts:1185`               | `validateDesign`          |        156 |       193 |       5 |   332 |
|  3 | `src/core/projectTemplate.ts:434`       | `validateProjectTemplate` |        156 |       192 |       4 |   217 |
|  4 | `src/core/cabinet.ts:610`               | `visit`                   |        133 |       241 |       4 |   839 |
|  5 | `src/viewer/Viewer3D.tsx:87`            | `Viewer3D`                |        122 |        71 |       0 |   522 |
|  6 | `src/core/roomFloor.ts:57`              | `footprintFromFloor`      |         95 |       180 |       6 |   310 |
|  7 | `src/ui/shell/EditorWork.tsx:190`       | `EditorWork`              |         86 |        86 |       2 |   430 |
|  8 | `src/core/cabinet.ts:264`               | `buildCabinet`            |         71 |        84 |       3 |  1225 |
|  9 | `src/core/frame.ts:63`                  | `buildFrame`              |         70 |       103 |       4 |   341 |
| 10 | `src/core/assembly.ts:707`              | `stepInstruction`         |         68 |       116 |       2 |   174 |
| 11 | `src/ui/RoomDrawings.tsx:106`           | `RoomPlan`                |         63 |        58 |       0 |   757 |
| 12 | `src/core/room.ts:938`                  | `validateRoom`            |         62 |        50 |       4 |    89 |
| 13 | `src/core/design.ts:1086`               | `validateSpace`           |         61 |        69 |       5 |    98 |
| 14 | `src/core/moveTo.ts:289`                | `plan`                    |         60 |        93 |       3 |   133 |
| 15 | `src/ui/MaterialDialog.tsx:108`         | `MaterialFields`          |         57 |        60 |       0 |   501 |
| 16 | `src/ui/Elevation.tsx:90`               | `Elevation`               |         56 |        47 |       0 |   737 |
| 17 | `src/core/common.ts:111`                | `commonPanelCheck`        |         54 |        96 |       4 |   149 |
| 18 | `src/core/projectModel.ts:72`           | `buildProjectModel`       |         54 |        83 |       3 |   370 |
| 19 | `src/core/wallfill.ts:839`              | `suggestMixes`            |         53 |        69 |       3 |   229 |
| 20 | `src/core/build.ts:22`                  | `buildModel`              |         52 |        86 |       3 |   253 |
| 21 | `src/core/design.ts:1560`               | `validateFrame`           |         52 |        42 |       2 |   103 |
| 22 | `src/core/catalog/local.ts:210`         | `validateLocalTemplate`   |         48 |        41 |       2 |    54 |
| 23 | `src/core/shopping.ts:139`              | `shoppingList`            |         48 |        75 |       3 |   221 |
| 24 | `src/ui/shell/useEditorShortcuts.ts:27` | `onKey`                   |         47 |        34 |       3 |    77 |
| 25 | `src/ui/CatalogPage.tsx:100`            | `CatalogPage`             |         45 |        36 |       1 |   575 |

### 3.2 Top 25 functions by cognitive complexity

|  # | Location                          | Function                  | Cyclomatic | Cognitive | Nesting | Lines |
| -: | --------------------------------- | ------------------------- | ---------: | --------: | ------: | ----: |
|  1 | `src/core/projectValidate.ts:191` | `validateProject`         |        380 |       470 |       5 |   620 |
|  2 | `src/core/cabinet.ts:610`         | `visit`                   |        133 |       241 |       4 |   839 |
|  3 | `src/core/design.ts:1185`         | `validateDesign`          |        156 |       193 |       5 |   332 |
|  4 | `src/core/projectTemplate.ts:434` | `validateProjectTemplate` |        156 |       192 |       4 |   217 |
|  5 | `src/core/roomFloor.ts:57`        | `footprintFromFloor`      |         95 |       180 |       6 |   310 |
|  6 | `src/core/assembly.ts:707`        | `stepInstruction`         |         68 |       116 |       2 |   174 |
|  7 | `src/core/frame.ts:63`            | `buildFrame`              |         70 |       103 |       4 |   341 |
|  8 | `src/core/common.ts:111`          | `commonPanelCheck`        |         54 |        96 |       4 |   149 |
|  9 | `src/core/moveTo.ts:289`          | `plan`                    |         60 |        93 |       3 |   133 |
| 10 | `src/core/snap.ts:256`            | `snapDrag`                |         44 |        90 |       4 |   239 |
| 11 | `src/core/wallfill.ts:324`        | `candidates`              |         33 |        88 |       5 |    96 |
| 12 | `src/core/build.ts:22`            | `buildModel`              |         52 |        86 |       3 |   253 |
| 13 | `src/ui/shell/EditorWork.tsx:190` | `EditorWork`              |         86 |        86 |       2 |   430 |
| 14 | `src/core/cabinet.ts:264`         | `buildCabinet`            |         71 |        84 |       3 |  1225 |
| 15 | `src/core/projectModel.ts:72`     | `buildProjectModel`       |         54 |        83 |       3 |   370 |
| 16 | `src/core/repairs.ts:391`         | `candidates`              |         44 |        78 |       4 |    90 |
| 17 | `src/core/shopping.ts:139`        | `shoppingList`            |         48 |        75 |       3 |   221 |
| 18 | `src/viewer/Viewer3D.tsx:87`      | `Viewer3D`                |        122 |        71 |       0 |   522 |
| 19 | `src/core/design.ts:1086`         | `validateSpace`           |         61 |        69 |       5 |    98 |
| 20 | `src/core/wallfill.ts:839`        | `suggestMixes`            |         53 |        69 |       3 |   229 |
| 21 | `src/core/roomfill.ts:1105`       | `roomProject`             |         37 |        66 |       3 |   182 |
| 22 | `src/core/moveTo.ts:504`          | `moveBlockVertically`     |         32 |        65 |       5 |    99 |
| 23 | `src/core/sets.ts:196`            | `syncSets`                |         36 |        65 |       4 |   120 |
| 24 | `src/core/history.ts:18`          | `describeChange`          |         41 |        64 |       3 |    71 |
| 25 | `src/ui/Project.tsx:1726`         | `RoomSection`             |         43 |        62 |       0 |   518 |

### 3.3 Top 25 functions by nesting depth

Ranked among the 61 functions of `topFunctions` only: the data has no function-level nesting for the other
9 884 functions (file-level maxima are in section 2.3).

|  # | Location                            | Function                  | Cyclomatic | Cognitive | Nesting | Lines |
| -: | ----------------------------------- | ------------------------- | ---------: | --------: | ------: | ----: |
|  1 | `src/core/roomFloor.ts:57`          | `footprintFromFloor`      |         95 |       180 |       6 |   310 |
|  2 | `src/core/projectValidate.ts:191`   | `validateProject`         |        380 |       470 |       5 |   620 |
|  3 | `src/core/design.ts:1185`           | `validateDesign`          |        156 |       193 |       5 |   332 |
|  4 | `src/core/wallfill.ts:324`          | `candidates`              |         33 |        88 |       5 |    96 |
|  5 | `src/core/design.ts:1086`           | `validateSpace`           |         61 |        69 |       5 |    98 |
|  6 | `src/core/moveTo.ts:504`            | `moveBlockVertically`     |         32 |        65 |       5 |    99 |
|  7 | `src/core/roomScanFrame.ts:39`      | `scanOrigin`              |         25 |        53 |       5 |    69 |
|  8 | `src/core/assistant.ts:158`         | `walk`                    |         23 |        44 |       5 |    43 |
|  9 | `src/core/cabinet.ts:610`           | `visit`                   |        133 |       241 |       4 |   839 |
| 10 | `src/core/projectTemplate.ts:434`   | `validateProjectTemplate` |        156 |       192 |       4 |   217 |
| 11 | `src/core/frame.ts:63`              | `buildFrame`              |         70 |       103 |       4 |   341 |
| 12 | `src/core/common.ts:111`            | `commonPanelCheck`        |         54 |        96 |       4 |   149 |
| 13 | `src/core/snap.ts:256`              | `snapDrag`                |         44 |        90 |       4 |   239 |
| 14 | `src/core/repairs.ts:391`           | `candidates`              |         44 |        78 |       4 |    90 |
| 15 | `src/core/sets.ts:196`              | `syncSets`                |         36 |        65 |       4 |   120 |
| 16 | `src/core/roomOpenings.ts:101`      | `wallOpenings`            |         35 |        59 |       4 |   128 |
| 17 | `src/core/room.ts:531`              | `roomChecks`              |         30 |        57 |       4 |   151 |
| 18 | `src/core/roomfill.ts:836`          | `fillPlan`                |         32 |        54 |       4 |   212 |
| 19 | `packages/nesting/src/place.ts:210` | `runAttempt`              |         30 |        50 |       4 |   111 |
| 20 | `src/core/room.ts:938`              | `validateRoom`            |         62 |        50 |       4 |    89 |
| 21 | `src/core/variableCore.ts:243`      | `primary`                 |         30 |        47 |       4 |    57 |
| 22 | `src/online/client.ts:213`          | `syncOnce`                |         23 |        42 |       4 |   113 |
| 23 | `src/core/roomScan.ts:203`          | `footprintFromSegments`   |         30 |        41 |       4 |   131 |
| 24 | `src/core/snap.ts:601`              | `angledCandidates`        |         18 |        38 |       4 |    97 |
| 25 | `src/core/projectValidate.ts:128`   | `validateVariables`       |         38 |        34 |       4 |    59 |

### 3.4 Functions by length

The 25 longest functions known to the data are the rows of section 2.4.

### 3.5 Reading

- 17 functions are in both top-25 lists. By layer, the top 25 by cyclomatic are: core 18, ui 6, viewer 1; by cognitive:
  core 22, ui 2, viewer 1.
- The outlier is `src/core/projectValidate.ts:191` `validateProject`: cyclomatic 380, cognitive 470,
  620 lines, 2.4 times the second (`src/core/design.ts:1185` `validateDesign`, 156). The two validators
  check a document field by field, which produces one branch per field: a high count with a regular shape
  (theoretical reading of the metric; the function bodies are analysed in [modules/core.md](modules/core.md)).
- In `src/ui` and `src/viewer` the high counts belong to component functions; the cyclomatic rule counts every
  `?:`, `&&` and `??` in JSX, so conditional rendering raises the number without adding control flow in the usual
  sense.

## 4. Churn × complexity hotspots

Score = churn (commits that changed the file) × cyclomatic sum of the file; the data lists the 40 highest.

**History-window caveat.** The clone is shallow. 253 commits are reachable from the baseline; 248 are counted
(5 shallow-boundary commits are left out because they would show every file as added); the oldest reachable
commit is dated 2026-11-23. Churn therefore covers about twelve days before the audit date, not the life of the
project. 254 of the 381 files changed in that window. Renames are not followed. A file that was stable for
twelve days but rewritten often before that does not appear, and the ranking can change with a longer history.
Full-history churn is listed as not measured (section 8).

|  # | File                            | Churn (commits) | Lines added | Lines deleted | Cyclomatic sum |   LOC | Score |
| -: | ------------------------------- | --------------: | ----------: | ------------: | -------------: | ----: | ----: |
|  1 | `src/ui/Project.tsx`            |              13 |         360 |           252 |            538 | 2 247 | 6 994 |
|  2 | `src/core/design.ts`            |               6 |         103 |            20 |            734 | 1 662 | 4 404 |
|  3 | `src/ui/Inspector.tsx`          |               5 |          56 |            20 |            601 | 2 354 | 3 005 |
|  4 | `src/ui/CatalogPage.tsx`        |               8 |         152 |           108 |            348 | 1 734 | 2 784 |
|  5 | `src/store/designStore.ts`      |               5 |          35 |            20 |            483 | 1 377 | 2 415 |
|  6 | `src/viewer/ViewerScene.tsx`    |               4 |          80 |            94 |            554 | 2 009 | 2 216 |
|  7 | `src/ui/RoomDrawings.tsx`       |               4 |          51 |            11 |            513 | 1 472 | 2 052 |
|  8 | `src/core/roomfill.ts`          |               5 |          37 |            18 |            385 | 1 310 | 1 925 |
|  9 | `src/core/projectValidate.ts`   |               3 |          58 |             1 |            546 |   858 | 1 638 |
| 10 | `src/core/assembly.ts`          |               3 |          81 |            17 |            401 | 1 165 | 1 203 |
| 11 | `src/core/room.ts`              |               3 |         103 |             8 |            375 | 1 089 | 1 125 |
| 12 | `src/core/repairs.ts`           |               4 |          51 |            20 |            246 |   627 |   984 |
| 13 | `src/core/variables.ts`         |               5 |          55 |           778 |            196 |   522 |   980 |
| 14 | `src/viewer/Viewer3D.tsx`       |               4 |          45 |           287 |            234 |   610 |   936 |
| 15 | `src/persist/db.ts`             |               5 |         190 |            42 |            170 |   856 |   850 |
| 16 | `src/ui/shell/ProjectsPage.tsx` |               7 |          70 |            34 |            113 |   484 |   791 |
| 17 | `src/core/materials.ts`         |               4 |          46 |            17 |            184 |   574 |   736 |
| 18 | `src/core/wallfill.ts`          |               2 |          43 |            13 |            345 | 1 090 |   690 |
| 19 | `src/core/projectTemplate.ts`   |               2 |          59 |            21 |            323 |   650 |   646 |
| 20 | `src/core/projectWorktops.ts`   |               2 |          25 |            15 |            316 |   765 |   632 |
| 21 | `src/core/variableCore.ts`      |               2 |         778 |             1 |            302 |   777 |   604 |
| 22 | `src/ui/RoomFill.tsx`           |               4 |          21 |           116 |            143 |   672 |   572 |
| 23 | `src/ui/Wizard.tsx`             |               5 |          46 |           719 |            110 |   389 |   550 |
| 24 | `src/ui/App.tsx`                |               7 |         115 |         1 327 |             76 |   212 |   532 |
| 25 | `src/persist/gltfRoom.ts`       |               6 |         463 |            38 |             81 |   425 |   486 |

The 15 files with the most commits in the window:

|  # | File                              | Churn (commits) | Lines added | Lines deleted |
| -: | --------------------------------- | --------------: | ----------: | ------------: |
|  1 | `src/ui/Project.tsx`              |              13 |         360 |           252 |
|  2 | `packages/i18n/src/ru/core2.ts`   |              13 |          73 |             4 |
|  3 | `src/core/project.ts`             |              10 |         183 |         2 761 |
|  4 | `src/ui/CatalogPage.tsx`          |               8 |         152 |           108 |
|  5 | `packages/i18n/src/ru/project.ts` |               8 |          88 |             4 |
|  6 | `src/ui/App.tsx`                  |               7 |         115 |         1 327 |
|  7 | `src/ui/shell/ProjectsPage.tsx`   |               7 |          70 |            34 |
|  8 | `src/persist/gltfRoom.ts`         |               6 |         463 |            38 |
|  9 | `src/core/types.ts`               |               6 |         116 |           929 |
| 10 | `src/core/design.ts`              |               6 |         103 |            20 |
| 11 | `src/persist/db.ts`               |               5 |         190 |            42 |
| 12 | `src/ui/Inspector.tsx`            |               5 |          56 |            20 |
| 13 | `src/core/variables.ts`           |               5 |          55 |           778 |
| 14 | `src/ui/WallBackground.tsx`       |               5 |          54 |            26 |
| 15 | `src/ui/Wizard.tsx`               |               5 |          46 |           719 |

Reading (measured, within the window): `src/ui/Project.tsx` leads both lists (13 commits, cyclomatic sum
538). `packages/i18n/src/ru/core2.ts` has the same churn with no branching: it is a translation table that
changes with every text change (the translation rule of `CLAUDE.md`), so its churn follows other files and it is
not a hotspot. The hotspot list is dominated by the same large files as section 2.1; within twelve days churn
adds little information beyond "these files are being worked on now".

## 5. Duplication

Source: `pnpm dups (python3 -I scripts/dups.py), default folder src/`, stored in `duplication`. Rule (verbatim): "a block is 10 consecutive non-blank, non-comment, non-trivial lines compared after collapsing whitespace; blocks found in more than one place are grouped by the set of files they appear in (scripts/dups.py)".

- 216 duplicated blocks in 13 groups (a group is the set of files a repeated block appears in).
- 115 of the 216 blocks are inside `src/styles.css` alone; 101 are in TypeScript files.
- 162 blocks repeat within a single file, 54 between two files.

|  # | Files in the group                                         | Blocks | Examples (first lines of repeated blocks)                                                          |
| -: | ---------------------------------------------------------- | -----: | -------------------------------------------------------------------------------------------------- |
|  1 | `src/styles.css`                                           |    115 | `src/styles.css:116`, `src/styles.css:153`                                                         |
|  2 | `src/ui/Wizard.tsx`, `src/ui/WizardForm.tsx`               |     21 | `src/ui/Wizard.tsx:6`, `src/ui/WizardForm.tsx:8`                                                   |
|  3 | `src/ui/Inspector.tsx`                                     |     13 | `src/ui/Inspector.tsx:1310`, `src/ui/Inspector.tsx:1803`                                           |
|  4 | `src/viewer/wallDrag.ts`, `src/viewer/wallPictureDrag.ts`  |     13 | `src/viewer/wallDrag.ts:69`, `src/viewer/wallPictureDrag.ts:115`                                   |
|  5 | `src/ui/RoomFill.tsx`, `src/ui/WallFill.tsx`               |     11 | `src/ui/RoomFill.tsx:49`, `src/ui/WallFill.tsx:27`                                                 |
|  6 | `src/ui/Elevation.tsx`                                     |     10 | `src/ui/Elevation.tsx:490`, `src/ui/Elevation.tsx:874`                                             |
|  7 | `src/ui/Dialog.tsx`                                        |      9 | `src/ui/Dialog.tsx:100`, `src/ui/Dialog.tsx:193`                                                   |
|  8 | `src/ui/Project.tsx`                                       |      9 | `src/ui/Project.tsx:1179`, `src/ui/Project.tsx:1272`                                               |
|  9 | `src/persist/db.ts`                                        |      6 | `src/persist/db.ts:162`, `src/persist/db.ts:175`, `src/persist/db.ts:189`, `src/persist/db.ts:205` |
| 10 | `src/ui/DefinitionLists.tsx`, `src/ui/ProjectSettings.tsx` |      4 | `src/ui/DefinitionLists.tsx:193`, `src/ui/ProjectSettings.tsx:90`                                  |
| 11 | `src/ui/Models3D.tsx`, `src/ui/Project.tsx`                |      3 | `src/ui/Models3D.tsx:256`, `src/ui/Project.tsx:1207`                                               |
| 12 | `src/ui/RoomFill.tsx`, `src/ui/fillParts.tsx`              |      1 | `src/ui/RoomFill.tsx:81`, `src/ui/fillParts.tsx:174`                                               |
| 13 | `src/viewer/pathtrace.ts`, `src/viewer/pathtraceGpu.ts`    |      1 | `src/viewer/pathtrace.ts:166`, `src/viewer/pathtraceGpu.ts:63`                                     |

**Overcount caveat** (from the data, `duplication.note`): "The report prints only the 25 largest groups; overlapping windows of one repeated passage each count as a block, so the block count overstates the number of repeated passages." A passage of 30 repeated lines is reported
as 21 blocks, not as one. The block count therefore ranks groups; it is not a count of duplicated lines and no
percentage of duplication is derived from it. The tool covers `src/` only: `packages/`, `tests/` and `tools/` were
not scanned. Whether each group is a real duplicate or a deliberate parallel is judged segment by segment in
[code-bloat-audit.md](code-bloat-audit.md).

## 6. Coupling and cohesion indicators

Fan-in, fan-out, cycles and dependency depth are in
[dependency-analysis.md](dependency-analysis.md#7-file-level-fan-in-and-fan-out); the per-file values are also in
`data/metrics.json` (`fanIn`, `fanOut`). No cohesion index was computed (not measured: no in-repo tool defines one
for module-based TypeScript). The nearest structural signals in the data are the number of top-level symbols per
file ([repository-inventory.md](repository-inventory.md#6-symbols)) and files that are high in both fan-in and
fan-out (`src/store/designStore.ts`: 83 in, 41 out; `src/ui/Dialogs.tsx`: 22 in, 22 out).

## 7. Bundle

Source: `bundle` in the data: `pnpm build (tsc -b && vite build), then file sizes of dist/; gzip = node:zlib gzipSync level 9 of js, css, html, json, svg and webmanifest files`. The build ran on the working tree, which matched the audited commit
for every path the build reads (`workingTreeMatchesBaseline` = true). Sizes are per output file; no per-module
breakdown exists (section 8). Environment: Node v22.23.5, not the Node 24 the repository asks for.

Totals in `dist/assets` by type:

| Type  | Files |     Bytes | Gzip bytes                                 |
| ----- | ----: | --------: | ------------------------------------------ |
| css   |     1 |   136 748 | 24 511                                     |
| js    |    34 | 7 732 211 | 2 115 983                                  |
| woff  |    20 |   236 760 | not compressed (already compressed format) |
| woff2 |    20 |   279 912 | not compressed (already compressed format) |

Outside `assets`: 1453 files in `dist/sellers` (66 386 604 bytes of seller pictures) and 150 in
`dist/catalog` (655 436 bytes), copied from `public/`; root files `index.html` (1 368 bytes), `sw.js`
(16 304 bytes) and the Workbox runtime.

### 7.1 Entry

`bundle.entry`: 4 files that `index.html` names (`_commonjsHelpers-Cpj98o6Y.js`, `client-C9MynfII.js`, `index-8jfwNrx6.js`, `index-D8wkhe4b.css`), 396 513 bytes,
107 641 gzip. The entry script itself, `index-8jfwNrx6.js`, is 37 726 bytes.

The entry script does not contain the UI: `src/main.tsx:36` imports `src/ui/App.tsx` dynamically after the language
has loaded, so the `App` chunk (1 290 945 bytes, 407 695 gzip) is requested on every start but is not part of
`bundle.entry`. Its static imports were read from the built file (measured for this document:
`grep -o 'from"\./[A-Za-z0-9_-]*' dist/assets/App-*.js`): the `client`, `index`, `dexie`, `data-catalog` and `vanilla`
chunks. The JavaScript needed before the first screen is therefore the entry set plus `App`, `dexie`, `data-catalog`
and `vanilla`: 1 733 909 bytes, 544 640 gzip, plus the stylesheet (136 748 bytes, 24 511 gzip).
This sum is derived from chunk sizes and one `grep`; it was not confirmed with a browser network trace.

### 7.2 Chunks

All 35 JavaScript and CSS files, largest first. "On demand" means no role is recorded in the data and the chunk is
not a static import of `App`; which user action loads each one follows from the dynamic imports listed in
[dependency-analysis.md](dependency-analysis.md#9-dynamic-import-boundaries). Chunk names follow
`assets/[name]-[hash].js` with the names of `manualChunks` for `three`, `react-three`, `dexie` and `supabase`
(verified by reading `vite.config.ts` lines 8–13 and 59–64).

|  # | Chunk                                 |     Bytes | Gzip bytes | When it loads                                                       |
| -: | ------------------------------------- | --------: | ---------: | ------------------------------------------------------------------- |
|  1 | `regency-B1NqXXgM.js`                 | 2 705 567 |    633 326 | on demand                                                           |
|  2 | `three-ChdB80Xh.js`                   | 1 661 533 |    444 995 | on demand                                                           |
|  3 | `App-BKlYUPXR.js`                     | 1 290 945 |    407 695 | loaded by the entry after the language is ready (`src/main.tsx:36`) |
|  4 | `i18n-ru-BYLis2vA.js`                 |   465 511 |    131 174 | on demand                                                           |
|  5 | `pathtraceGpu-a27Kc3sO.js`            |   280 802 |     76 948 | on demand                                                           |
|  6 | `client-C9MynfII.js`                  |   221 803 |     68 874 | preloaded with the entry (`modulepreload`)                          |
|  7 | `pathtrace-RN22mht_.js`               |   208 432 |     60 680 | on demand                                                           |
|  8 | `react-three-Dgf0_S3O.js`             |   180 333 |     57 574 | on demand                                                           |
|  9 | `Gaps-WhjnJus-.js`                    |   144 895 |     43 291 | on demand                                                           |
| 10 | `index-D8wkhe4b.css`                  |   136 748 |     24 511 | entry stylesheet                                                    |
| 11 | `dexie-BVV8umoz.js`                   |    99 646 |     32 546 | static import of the `App` chunk (measured in `dist`)               |
| 12 | `print-text-DMrZoFTp.js`              |    92 660 |     29 607 | on demand                                                           |
| 13 | `data-catalog-CnMdx1YS.js`            |    83 209 |     21 015 | static import of the `App` chunk (measured in `dist`)               |
| 14 | `Viewer3D-DnHguQew.js`                |    82 834 |     29 734 | on demand                                                           |
| 15 | `Line2-OpwllyZt.js`                   |    43 959 |     13 306 | on demand                                                           |
| 16 | `index-8jfwNrx6.js`                   |    37 726 |     14 076 | entry script (in `index.html`)                                      |
| 17 | `CatalogPage-CM0IwUvQ.js`             |    30 677 |      9 504 | on demand                                                           |
| 18 | `gltfRoom-BoaSbRJ_.js`                |    23 938 |     10 323 | on demand                                                           |
| 19 | `worker-CEYcLKP5.js`                  |    14 147 |      5 310 | on demand                                                           |
| 20 | `AccountDialog-BZCjq_Ys.js`           |    12 308 |      3 790 | on demand                                                           |
| 21 | `MeshEditDialog-CsJpEgKM.js`          |    10 607 |      4 308 | on demand                                                           |
| 22 | `client-7RXvzGxV.js`                  |     9 156 |      3 496 | on demand                                                           |
| 23 | `Optimizer-BdB3qrwS.js`               |     7 572 |      2 988 | on demand                                                           |
| 24 | `ShareDialogs-C5peO-Kx.js`            |     6 580 |      2 759 | on demand                                                           |
| 25 | `meshEditScene-BHVyS6WU.js`           |     5 827 |      2 769 | on demand                                                           |
| 26 | `workbox-window.prod.es5-BBnX5xw4.js` |     5 748 |      2 357 | on demand                                                           |
| 27 | `Info-Ca6xJntb.js`                    |     2 052 |        963 | on demand                                                           |
| 28 | `gltf-DFae_hp2.js`                    |     1 288 |        801 | on demand                                                           |
| 29 | `exportScene-DhsQwapD.js`             |       912 |        573 | on demand                                                           |
| 30 | `sellerPictureFile-BrN-C5su.js`       |       444 |        309 | on demand                                                           |
| 31 | `SellerPicture-BftOEFtr.js`           |       361 |        287 | on demand                                                           |
| 32 | `vanilla-m3Xdu9cz.js`                 |       344 |        254 | static import of the `App` chunk (measured in `dist`)               |
| 33 | `_commonjsHelpers-Cpj98o6Y.js`        |       236 |        180 | preloaded with the entry (`modulepreload`)                          |
| 34 | `sellerOrigins-D8GGJsOz.js`           |       158 |        150 | on demand                                                           |
| 35 | `supabase-l0sNRNKZ.js`                |         1 |         21 | on demand                                                           |

Reading (measured unless labelled):

- The largest file is `regency-B1NqXXgM.js` (2 705 567 bytes): the seller catalogue, loaded on demand through
  `src/core/sellers/index.ts:21`. It is data (`src/core/sellers/regency.json`), not code.
- `three` (1 661 533 bytes) and `react-three` stay out of the first load: the `App` chunk contains no
  `WebGLRenderer` or `createClient` string (measured: `grep -c` on `dist/assets/App-*.js` gives 0 for both), which
  agrees with the static-closure check in the dependency analysis.
- `data-catalog` (83 209 bytes) is a Russian text table that the `App` chunk imports statically, because
  `src/core/catalog/printName.ts:7` imports it by value; the rest of the Russian dictionary is the on-demand
  `i18n-ru` chunk (465 511 bytes). An English-only session still downloads `data-catalog` (theoretical for the
  session; the static import is measured).
- `supabase-*.js` is 1 byte: this build had no backend configured, so the named chunk is empty (theoretical
  explanation; the size is measured). `sellerPictureFile`, `SellerPicture` and `sellerOrigins` are the online
  layer's lazy chunks.
- The repository's own guard checks a different file than the one that grew: `tests/bundle-boundary.test.ts:15`
  sets a budget of 1 884 648 bytes + 2 % for the `index-*.js` chunk and `tests/bundle-boundary.test.ts:26` looks
  for `WebGLRenderer` in it. At this commit `index-*.js` is 37 726 bytes and the first-screen code is in
  `App-*.js`, which the test does not read (verified by reading the test; sizes measured). The budget cannot fail
  for a regression in the `App` chunk.
- The service worker precaches every JavaScript chunk, including the seller catalogue (measured for this document:
  `dist/sw.js` names 34 `assets/*.js` files; configuration at `vite.config.ts` lines 46–49, `globPatterns` with a
  4 MiB limit per file). An installed app therefore downloads all 7 732 211 bytes of JavaScript in the background,
  whatever the user opens. Whether that matters on a phone connection was not measured.

## 8. Not measured

Each entry of `unavailable` in the data, verbatim:

| Metric                         | Reason                                                                                                                                               |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| full history churn             | the clone is shallow: 253 commits are reachable from the baseline (oldest 2026-11-23); churn covers only those and history may not be fetched        |
| per-module bundle contribution | no bundle analyser is in the repository; only chunk-level file sizes are recorded (`bundle`)                                                         |
| recalculation frequency        | needs a runtime trace of buildModel() and store selectors in a browser; not allowed in this audit                                                    |
| render frequency               | needs a browser run with a React profiler; no browser run is allowed in this audit, and static analysis cannot count renders                         |
| test coverage %                | no coverage provider is installed (package.json has no @vitest/coverage-* dependency) and nothing may be installed for the audit                     |
| type-aware call graph          | the script parses syntax only (no type checker), so symbol edges stop at imported names; calls through objects, props and the store are not followed |

Also not measured in stage 1: a cohesion index (section 6); duplication outside `src/`; complexity of test, tool and
CSS files; gzip-over-the-wire sizes as served by GitHub Pages (the gzip column is `node:zlib` level 9 on each file).

## 9. Measured versus theoretical

- **Measured**: every count in sections 1 to 5 and 7, with the caveats stated there (approximated cognitive
  complexity, twelve-day churn window, overlapping duplication blocks, chunk-level sizes, a Node 22 build).
- **Theoretical**: any statement about cost at run time. A high cyclomatic number, a long component, a deep import
  chain or a large chunk is a structural fact; whether it causes slow renders, slow recalculation or slow loading
  was not observed.
- **No performance problem was observed at run time in this stage**, because nothing was run in a browser: render
  frequency and recalculation frequency are listed as not measured, and the goal allows a browser run only on the
  user's request. Stage 2 documents may name theoretical render or recalculation risks from reading the code; they
  must label them theoretical.
