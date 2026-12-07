# Editor splitability and refactoring candidates

Stage 3, batch S3-A of the architecture audit ([requirements.md](requirements.md) sections 9, 12 and the coupling
kinds of section 5 that stage 1 did not measure). Audited commit: `ddd58af97be690e57ab149caecd7488cc2e07fe9`
([data/baseline.json](data/baseline.json)). Machine-readable rows: [data/refactoring-candidates.json](data/refactoring-candidates.json),
one per `RC-NN` heading below.

This is a plan. No production file was changed, and no refactoring here is requested work: CLAUDE.md allows a
refactor only when the user asks for one (ADR-016).

## How to read this document

- **Measured** means a number taken from [data/metrics.json](data/metrics.json),
  [data/dependency-graph.json](data/dependency-graph.json), [data/test-map.json](data/test-map.json) or a command
  run in this batch (the command is named where it is used).
- **Verified by reading** means the cited lines were read in this batch. A stage 2 statement that was not re-read is
  attributed to its document.
- **Theoretical** marks anything about run-time behaviour, or about the result of a change, that nobody ran.
- **Judgement** marks the complexity estimates (S, M, L) and every verdict. They are opinions built on the measured
  and read facts beside them.
- Verdicts: **reduces** (the change removes a dependency, a duplicate or a piece of state), **redistributes** (the
  same decisions and couplings end up in more files) and **do-nothing** (leaving it is the better choice now). A
  "redistributes" verdict does not mean "do not do it"; it means the change must be justified by review size,
  conflicts or testability, and not sold as lower complexity.
- "reduces" and "redistributes" say what a change would do; **do-nothing is a recommendation and takes precedence**.
  A candidate whose change would reduce something but is not recommended now is recorded as do-nothing, and its text
  says what it would reduce (RC-21 is the example; the conditions for recommending a cycle cut are stated there).
- **Not evaluated** is not a verdict. Two rows (RC-25, RC-29) cover files whose bodies were not read in this batch.
  The JSON contract has three verdict values, so those rows carry `do-nothing` there, with the words "not evaluated"
  in `verdictReason` and in a `verdictNote` field; in this document they are labelled "not evaluated".
- Proposed file and function names are suggestions and are marked "proposed".

## Candidate selection

Rule (a file or subsystem is a candidate when any line applies):

1. It is in the first ten of `hotspots` in `data/metrics.json` (score = churn × cyclomatic sum).
2. It has 1000 lines or more and holds logic (cyclomatic max above 1; data tables are left out).
3. Its most complex function has a cyclomatic value of 50 or more.
4. It is a member of an import cycle (`cycles` in `data/dependency-graph.json`).
5. `data/state-ownership.json` gives it an issue of mixed classes, duplicated state or state written from another
   layer.
6. A stage 2 document names it as an extraction or consolidation candidate ([architecture-current.md](architecture-current.md)
   section 17, [editor-architecture.md](editor-architecture.md) section 15, [modules/core.md](modules/core.md)
   candidates table and its 2026-12-05 revision, [modules/store.md](modules/store.md) findings,
   [workflow-catalog.md](workflow-catalog.md) cross-flow observations, [code-bloat-audit.md](code-bloat-audit.md)
   oversized components and hooks).

The thresholds in lines 2 and 3 select what to look at. They are not targets: no verdict below is "split because it
is long".

Files selected by lines 1 to 4 (measured; `tests` = test files that import the file; dependents are production
files, by value edges, direct / transitive):

| File | Lines | Cyclomatic max | Longest function | Fan-in | Churn | Hotspot rank | Dependents | Tests | Rule | Candidate |
| ---- | ----- | -------------- | ---------------- | ------ | ----- | ------------ | ---------- | ----- | ---- | --------- |
| `src/ui/Project.tsx` | 2247 | 43 | 518 | 4 | 116 | 1 | 4 / 6 | 0 | 1, 2 | RC-02 |
| `src/store/designStore.ts` | 1377 | 23 | 1238 | 83 | 107 | 2 | 83 / 117 | 103 | 1, 2, 5 | RC-11, RC-12, RC-13 |
| `src/ui/Inspector.tsx` | 2354 | 38 | 290 | 4 | 69 | 3 | 4 / 8 | 4 | 1, 2 | RC-01 |
| `src/core/design.ts` | 1662 | 156 | 332 | 75 | 52 | 4 | 75 / 219 | 157 | 1, 2, 3 | RC-15, RC-16 |
| `src/viewer/Viewer3D.tsx` | 610 | 122 | 522 | 2 | 70 | 5 | 2 / 6 | 0 | 1, 3 | RC-25 |
| `src/ui/Elevation.tsx` | 1225 | 56 | 737 | 5 | 38 | 6 | 5 / 13 | 4 | 1, 2, 3 | RC-05 |
| `src/core/cabinet.ts` | 1585 | 133 | 1225 | 8 | 32 | 7 | 5 / 201 | 4 | 1, 2, 3 | RC-17 |
| `src/viewer/ViewerScene.tsx` | 2009 | 31 | 314 | 1 | 17 | 8 | 1 / 7 | 0 | 1, 2 | RC-24 |
| `src/ui/Dialogs.tsx` | 852 | 15 | 451 | 22 | 56 | 9 | 22 / 39 | 1 | 1 | RC-06 |
| `src/core/roomfill.ts` | 1310 | 37 | 212 | 3 | 22 | 10 | 3 / 45 | 4 | 1, 2 | RC-29 |
| `src/core/room.ts` | 1089 | 62 | 151 | 43 | 22 | 11 | 32 / 195 | 30 | 2, 3 | RC-18 |
| `src/ui/CatalogPage.tsx` | 1734 | 45 | 575 | 1 | 22 | 13 | 1 / 2 | 1 | 2 | RC-07 |
| `src/ui/RoomDrawings.tsx` | 1472 | 63 | 757 | 1 | 13 | 15 | 1 / 7 | 0 | 2, 3 | RC-05 |
| `src/core/wallfill.ts` | 1090 | 53 | 229 | 5 | 22 | 14 | 4 / 46 | 2 | 2, 3 | RC-29 |
| `src/core/assembly.ts` | 1165 | 68 | 174 | 1 | 13 | 18 | 1 / 6 | 4 | 2, 3 | RC-29 |
| `src/ui/RunRequests.tsx` | 1163 | 29 | 314 | 2 | 11 | 29 | 2 / 8 | 1 | 2 | RC-29 |
| `src/viewer/AR.tsx` | 1210 | 23 | 79 | 2 | 10 | 35 | 2 / 8 | 3 | 2 | RC-29 |
| `src/core/projectValidate.ts` | 858 | 380 | 620 | 4 | 9 | 20 | 4 / 141 | 1 | 3 | RC-16 |
| `src/core/projectTemplate.ts` | 650 | 156 | 217 | 10 | 15 | 21 | 7 / 135 | 14 | 3 | RC-16 |
| `src/core/roomFloor.ts` | 366 | 95 | 310 | 1 | 1 | – | 1 / 10 | 1 | 3 | RC-29 |
| `src/ui/shell/EditorWork.tsx` | 619 | 86 | 430 | 1 | 1 | – | 1 / 2 | 0 | 3, 6 | RC-03 |
| `src/core/frame.ts` | 623 | 70 | 341 | 2 | 12 | – | 2 / 199 | 1 | 3 | RC-29 |
| `src/core/moveTo.ts` | 681 | 60 | 133 | 4 | 7 | – | 3 / 118 | 3 | 3 | RC-29 |
| `src/ui/MaterialDialog.tsx` | 608 | 57 | 501 | 1 | 13 | 34 | 1 / 2 | 0 | 3 | RC-29 |
| `src/core/build.ts` | 276 | 52 | 253 | 20 | 20 | – | 20 / 198 | 73 | 3 | RC-29 |
| `src/core/projectModel.ts` | 672 | 54 | 370 | 17 | 1 | – | 13 / 166 | 0 | 3, 4 | RC-22, RC-29 |
| `src/core/common.ts` | 392 | 54 | 149 | 7 | 7 | – | 7 / 189 | 2 | 3, 4 | RC-20 |
| `src/core/projectPlace.ts` | 483 | 22 | 114 | 28 | 1 | – | 20 / 189 | 0 | 4 | RC-20 |
| `src/core/shared.ts` | 305 | 31 | 100 | 7 | 6 | – | 7 / 189 | 1 | 4 | RC-20 |
| `src/core/projectMove.ts` | 452 | 15 | 62 | 21 | 1 | – | 21 / 186 | 0 | 4 | RC-21 |
| `src/core/connections.ts` | 578 | 24 | 52 | 14 | 7 | – | 12 / 186 | 5 | 4 | RC-21 |
| `src/core/groupMove.ts` | 114 | 10 | 51 | 4 | 5 | – | 4 / 186 | 1 | 4 | RC-21 |
| `src/core/selection.ts` | 330 | 5 | 32 | 7 | 14 | – | 7 / 186 | 12 | 4 | RC-21 |
| `src/core/arrange.ts` | 458 | 21 | 78 | 4 | 21 | 30 | 4 / 186 | 15 | 4 | RC-21 |
| `src/core/projectProfiles.ts` | 535 | 18 | 133 | 7 | 6 | – | 7 / 166 | 0 | 4 | RC-22 |
| `src/core/projectRuns.ts` | 657 | 17 | 52 | 7 | 1 | – | 7 / 166 | 0 | 4 | RC-22 |
| `src/core/projectWorktops.ts` | 765 | 28 | 355 | 9 | 5 | – | 9 / 166 | 1 | 4 | RC-22 |
| `src/core/variables.ts` | 522 | 26 | 111 | 11 | 16 | 31 | 10 / 166 | 13 | 4 | RC-22 |
| `src/core/projectDoc.ts` | 510 | 5 | 13 | 51 | 1 | – | 23 / 192 | 0 | 6 | RC-23 |
| `src/store/uiStore.ts` | 196 | 4 | 72 | 32 | 11 | – | 32 / 85 | 14 | 5 | RC-13 |
| `src/store/useView.ts` | 212 | 10 | 61 | 12 | 5 | – | 12 / 26 | 4 | 5, 6 | RC-14 |
| `src/ui/shell/SaveStatus.tsx` | 112 | 6 | 85 | 1 | 1 | – | 1 / 3 | 0 | 5, 6 | RC-10 |
| `src/ui/CanvasEditor.tsx` | 479 | 9 | 75 | 7 | 9 | – | 7 / 78 | 1 | 6 | RC-04 |
| `src/core/types.ts` | 68 | 1 | 0 | 158 | 48 | – | 2 / 220 | 100 | 6 | RC-19 |
| `src/persist/db.ts` | 856 | 5 | 153 | 10 | 35 | 17 | 10 / 88 | 70 | 6 | RC-28 |
| `src/viewer/pieceDrag.ts` | 292 | 14 | 213 | 10 | 9 | – | 10 / 19 | 0 | 6 | RC-26 |
| `src/ui/Wizard.tsx` | 389 | 35 | 276 | 1 | 32 | 27 | 1 / 2 | 0 | 6 | RC-27 |
| `src/ui/WizardForm.tsx` | 421 | 27 | 371 | 1 | 1 | – | 1 / 3 | 0 | 6 | RC-27 |

Counts behind the rule (measured): 10 files by line 1, 15 by line 2, 18 by line 3, 15 cycle members
in 4 cycles by line 4. Cross-cutting candidates that are not one file come from line 6: the export
error gate (RC-08), "save a new document, then open it" (RC-09), autosave and start-up reopen (RC-10) and the selection
context split between two stores (RC-13).

### Flagged items left out, and why

| Item | Where it was flagged | Why it is not a candidate here |
| ---- | -------------------- | ------------------------------ |
| `src/ui/Account.tsx` and `src/ui/AccountDialog.tsx` (the fourth cycle in `cycles`) | rule line 4 | One of the two edges is a dynamic import (`src/ui/Account.tsx:208`), the other a static import of two names (`src/ui/AccountDialog.tsx:25`): the dialog is loaded lazily by the file it reads from. This is the lazy-loading pattern of the online layer (ADR-126), not a knot to untangle. |
| `packages/i18n` type cycle and `src/viewer/pathtrace.ts` with `src/viewer/pathtraceGpu.ts` | `cyclesWithTypes` | Type-only edges; erased at build. No run-time or extraction consequence was found. |
| `src/ui/info/features.ts`, the i18n tables, the catalog data files | 1000 lines or more | Cyclomatic max 1: data, no logic. |
| `src/ui/App.tsx` | hotspot rank 12 | 212 lines; the rank comes from churn 104 alone. Stage 2 calls it already thin ([editor-architecture.md](editor-architecture.md) section 15, item 4). |
| `src/ui/Output.tsx`, `src/ui/Catalog.tsx`, `src/ui/controls.tsx`, `src/ui/shell/ProjectsPage.tsx`, `src/ui/Shopping.tsx` and the other files ranked 11 to 40 | `hotspots` beyond the first ten | Below every threshold of the rule; `src/ui/Output.tsx`, `src/ui/Shopping.tsx` and `src/ui/shell/ProjectsPage.tsx` take part in RC-08 and RC-09. |
| The seven device-flag modules, `src/store/libraryStore.ts` as a forwarding facade | [code-bloat-audit.md](code-bloat-audit.md) BLOAT-015, BLOAT-024 | Consolidations of repeated lines, owned by the bloat audit; nothing to split. |
| `src/ui/Dialog.tsx` and its `#sheet-slot` lookup | [architecture-current.md](architecture-current.md) section 17 | 215 lines, cyclomatic max 7. The coupling is recorded under Coupling kinds; it is a contract to make explicit, not a file to split. |
| `src/styles.css` | [architecture-current.md](architecture-current.md) section 17 | Not a TypeScript module; no metrics row. Out of this batch's method. |
| `packages/nesting`, `supabase/functions/assistant` | stage 2 module documents | No stage 2 extraction flag; both already sit behind an enforced boundary. |
| Undo and redo written twice, the `inProject` expression repeated | [editor-architecture.md](editor-architecture.md) section 15, item 2 | Small duplicate removals; left to the findings batch. The `inProject` count was re-measured here as 10 declarations (`grep -rn "const inProject" src`), against the 17 copies stage 2 states; the difference was not resolved. |

### Result

| Candidate | Subject | Verdict |
| --------- | ------- | ------- |
| [RC-01](#rc-01) | `src/ui/Inspector.tsx`: one file per editor | redistributes |
| [RC-02](#rc-02) | `src/ui/Project.tsx`: project panel, piece menu, plan host and room section | redistributes |
| [RC-03](#rc-03) | `src/ui/shell/EditorWork.tsx`: the phone sheet and card controller | redistributes |
| [RC-04](#rc-04) | `src/ui/CanvasEditor.tsx`: the lens toolkit | do-nothing |
| [RC-05](#rc-05) | Drawings with gestures: `src/ui/Elevation.tsx` and `src/ui/RoomDrawings.tsx` | do-nothing |
| [RC-06](#rc-06) | `src/ui/Dialogs.tsx`: the `Dialog` re-export | reduces |
| [RC-07](#rc-07) | `src/ui/CatalogPage.tsx`: page, import and two layouts | redistributes |
| [RC-08](#rc-08) | The export error test written at six UI sites: five blocking gates and one warning | reduces |
| [RC-09](#rc-09) | "Save a new document, then open it" written at twelve UI sites | reduces |
| [RC-10](#rc-10) | Autosave and start-up reopen inside `src/ui/shell/SaveStatus.tsx` | reduces |
| [RC-11](#rc-11) | `src/store/designStore.ts`: action families behind the existing helper seam | redistributes |
| [RC-12](#rc-12) | `commitProject`: the ordered pass list | do-nothing |
| [RC-13](#rc-13) | Selection context split between `useDesign` and `useUi` | reduces |
| [RC-14](#rc-14) | `src/store/useView.ts`: the shared derived view | do-nothing |
| [RC-15](#rc-15) | `src/core/design.ts`: a leaf for ids, a file for validation | reduces |
| [RC-16](#rc-16) | The three document validators as single functions | redistributes |
| [RC-17](#rc-17) | `src/core/cabinet.ts`: `buildCabinet` and its inner `visit` | redistributes |
| [RC-18](#rc-18) | `src/core/room.ts`: types, geometry and checks | redistributes |
| [RC-19](#rc-19) | `src/core/types.ts`: the type barrel | do-nothing |
| [RC-20](#rc-20) | Core value cycle (a): placement with shared and common panels | do-nothing |
| [RC-21](#rc-21) | Core value cycle (b): move, selection, groups and connections | do-nothing |
| [RC-22](#rc-22) | Core value cycle (c): the project model, runs, worktops and variables | reduces |
| [RC-23](#rc-23) | `src/core/projectDoc.ts`: the type-only join of the 16-file component | reduces |
| [RC-24](#rc-24) | `src/viewer/ViewerScene.tsx`: the 3D scene file | do-nothing |
| [RC-25](#rc-25) | `src/viewer/Viewer3D.tsx`: the canvas host | not evaluated (recorded as do-nothing) |
| [RC-26](#rc-26) | The viewer drag hooks | do-nothing |
| [RC-27](#rc-27) | Two New-piece wizards behind a device flag | reduces |
| [RC-28](#rc-28) | `src/persist/db.ts`: versions, tables and row functions | do-nothing |
| [RC-29](#rc-29) | Eleven large single-purpose files with few importers (not evaluated) | not evaluated (recorded as do-nothing) |

By verdict: 9 reduce, 8 redistribute, 10 do nothing, 2 not evaluated and recorded as do-nothing in the JSON (29 candidates).

## Candidates

Each candidate lists the fourteen facts of requirement 9, then the verdict with its reason and the weighing against
doing nothing. Fact 10 carries the behaviour-preservation strategy of requirement 12: the existing tests that protect
the code (from `data/test-map.json`), the characterization tests that are missing, and the regression acceptance
criterion. A characterization test is written against the unchanged code, passes before the change starts and passes
unchanged after it.

<a id="rc-01"></a>

### RC-01 — `src/ui/Inspector.tsx`: one file per editor

Measured: `src/ui/Inspector.tsx`: 2354 lines, cyclomatic max 38, cognitive max 32, longest function 290, fan-in 4, fan-out 33, churn 69, hotspot rank 3 (score 41469); dependents (production files): 4 direct and 8 transitive by value edges, 4 and 8 with type edges; 4 importing test files. `src/ui/Editors.tsx`: 958 lines, cyclomatic max 29, cognitive max 26, longest function 438, fan-in 1, fan-out 16, churn 19, hotspot rank 28 (score 3515); dependents (production files): 1 direct and 9 transitive by value edges, 1 and 9 with type edges; 1 importing test files.

- **1. Current responsibilities.** Verified by reading. (a) The router: which editor shows for a product kind and a mode (`src/ui/Inspector.tsx:156` to `src/ui/Inspector.tsx:196`). (b) The pinned-selection rule with its invalidating effect (`src/ui/Inspector.tsx:134`). (c) About twenty private editors, the largest `SpaceEditor` (`src/ui/Inspector.tsx:539`), `CabinetEditor` (`src/ui/Inspector.tsx:1249`), `CornerEditor` (`src/ui/Inspector.tsx:1651`), `PanelSetEditor` (`src/ui/Inspector.tsx:1886`) and `DeskEditor` (`src/ui/Inspector.tsx:2150`). (d) The size-lock note, which recognises a refusal by matching the translated notice text with a regular expression (`src/ui/Inspector.tsx:201`). (e) The stage rail, which scrolls by a DOM query (`src/ui/Inspector.tsx:419`). (f) Selection naming for the shell (`src/ui/Inspector.tsx:445`).
- **2. Proposed responsibilities.** The same components, one file per product editor beside the existing `src/ui/Editors.tsx` (which already holds `PanelEditor` and `FrameEditor`, imported at `src/ui/Inspector.tsx:98`); `Inspector.tsx` keeps the router, `useShownId`, `SizeLockNote` and the re-exports. No component changes its props or its store reads.
- **3. Source files and symbols.** Files: `src/ui/Inspector.tsx`, `src/ui/Editors.tsx`. Symbols: `Inspector`, `InsideEditor`, `selectionChain`, `SpaceEditor`, `SplitEditor`, `StaggerEditor`, `CabinetEditor`, `CornerEditor`, `PanelSetEditor`, `JointsEditor`, `DeskEditor`, `SizeLockNote`, `isSizeLockRefusal`, `EditorRail`, `useShownId`.
- **4. Dependencies that must move.** The editor functions and their private helpers (`DrawerHeights` `src/ui/Inspector.tsx:913`, `DrawerSettingsGroup` `src/ui/Inspector.tsx:1503`, `RunnerLengths` `src/ui/Inspector.tsx:1559`, `BaysGroup` `src/ui/Inspector.tsx:2300`) with the imports each one uses. `selectionChain` and `crumbName` (`src/ui/Inspector.tsx:439`) could join `src/ui/selectionLabel.ts`, which the file already re-exports (`src/ui/Inspector.tsx:85`).
- **5. Dependencies that must remain.** `Inspector` and `InsideEditor` as exports of `src/ui/Inspector.tsx` (four production importers: `src/ui/Project.tsx:69`, `src/ui/PieceSettings.tsx:6`, `src/ui/shell/EditorWork.tsx:29`, `src/ui/Settings.tsx:7`); every `useDesign` and `useUi` read inside the editors (55 store-hook call sites, counted with grep in this batch).
- **6. Proposed public interfaces.** Unchanged: `Inspector({ mode })`, `InsideEditor()`, `selectionLabel`, `selectionChain`. New files export one editor component each, imported only by the router.
- **7. State ownership changes.** none
- **8. Side-effect migration.** none. The editors hold no effect that crosses files; the one invalidating effect stays in `useShownId` (`src/ui/Inspector.tsx:145`).
- **9. Compatibility adapters.** none needed if `Inspector.tsx` keeps its four exports; the four importers and the four importing tests then change no line.
- **10. Required tests.** Protecting today: `tests/enter-and-focus.test.tsx:1`, `tests/pin-and-deep.test.tsx:1`, `tests/size-lock-note.test.tsx:1`, `tests/app-render-count.test.tsx:1` import the file (measured, `data/test-map.json`); single fields through the app in `tests/find-it/piece-editor-inputs.test.tsx:1`. Missing: A sections test: for each product kind × selection × mode, the ordered list of headings and field labels (accessible names) against a committed list; and a field → store action table. Both are in [testing-audit.md](testing-audit.md) section 6.1 and are not found in the repo today. Regression acceptance: The sections list and the action table are byte-identical before and after; the four importing tests pass unchanged; `pnpm typecheck` and `tests/dead-code.test.ts:1` pass (no new unused export).
- **11. Risks and limitations.** The split moves text without changing it, so translation keys are untouched; the risk is a helper shared by two editors landing in one of them and being imported sideways, which recreates the coupling inside a directory. Measured in-file duplication stays (the Stands-on control at `src/ui/Inspector.tsx:1310` and `src/ui/Inspector.tsx:1803`) unless it is merged as its own step. Churn 69 means open branches conflict with a move.
- **12. Estimated complexity.** S per editor, M in total (judgement); mechanical.
- **13. Independently deployable.** yes; each editor can move in its own pull request.
- **14. Rollback.** revert the pull request; no data, state or stored value is involved.

**Verdict: redistributes.** The largest function in the file is 290 lines with cyclomatic 38 (measured); no function gets simpler by moving. Fan-in is 4 and the transitive dependents are 8 production files, so nothing outside notices. What improves is review size and merge conflicts on a file with churn 69. The two reducing steps hidden in the file are separate and small: a typed refusal in place of the notice regex (see Coupling kinds, implicit contracts) and one shared Stands-on control.

**Against doing nothing.** Weighed. Do nothing costs only navigation in a 2354-line file; it is defensible. The split is worth doing only together with the sections test, which is the real gain (the file has no test of what each editor shows).

<a id="rc-02"></a>

### RC-02 — `src/ui/Project.tsx`: project panel, piece menu, plan host and room section

Measured: `src/ui/Project.tsx`: 2247 lines, cyclomatic max 43, cognitive max 62, longest function 518, fan-in 4, fan-out 59, churn 116, hotspot rank 1 (score 62408); dependents (production files): 4 direct and 6 transitive by value edges, 4 and 6 with type edges; 0 importing test files. `src/ui/RoomDrawings.tsx`: 1472 lines, cyclomatic max 63, cognitive max 58, longest function 757, fan-in 1, fan-out 36, churn 13, hotspot rank 15 (score 6669); dependents (production files): 1 direct and 7 transitive by value edges, 1 and 7 with type edges; 0 importing test files. `src/ui/PieceList.tsx`: 70 lines, cyclomatic max 4, cognitive max 2, longest function 61, fan-in 1, fan-out 6, churn 8, not in the top 40 hotspots; dependents (production files): 1 direct and 3 transitive by value edges, 1 and 3 with type edges; 0 importing test files.

- **1. Current responsibilities.** Verified by reading. Nine parts in one module: the project panel (`src/ui/Project.tsx:113`), the phone peek actions (`src/ui/Project.tsx:520`), the remove confirmation (`src/ui/Project.tsx:665`), the piece menu (`src/ui/Project.tsx:681`), piece error lists (`src/ui/Project.tsx:919`), arrange, merge and placement fields (`src/ui/Project.tsx:1019`, `src/ui/Project.tsx:1088`, `src/ui/Project.tsx:1149`), the plan host (`src/ui/Project.tsx:1314`), the add-piece list (`src/ui/Project.tsx:1425`), run parts (`src/ui/Project.tsx:1608`) and the room section, which also runs a room scan through a dynamic import of the persistence layer (`src/ui/Project.tsx:1726`, `src/ui/Project.tsx:1838`). The file ends as a barrel for another file (`src/ui/Project.tsx:2247`).
- **2. Proposed responsibilities.** Four files along the existing importer lines: the panel with its piece fields; the piece menu with `askRemove`; the plan host with the add-piece list; the room section. The room-scan orchestration (read bytes, convert, collect problems) becomes a plain async function outside the component so it can be tested without rendering.
- **3. Source files and symbols.** Files: `src/ui/Project.tsx`, `src/ui/RoomDrawings.tsx`, `src/ui/PieceList.tsx`. Symbols: `ProjectPanel`, `PeekActions`, `askRemove`, `PieceMenu`, `PlacementFields`, `PlanView`, `AddPieceList`, `RunParts`, `RoomSection`.
- **4. Dependencies that must move.** `RoomSection` with `SHAPES` (`src/ui/Project.tsx:1719`) and its late import of `WalkWalls` and `WallTools` (`src/ui/Project.tsx:2245`); `PlanView` and `AddPieceList`; `PieceMenu`, `askRemove`, `LockChip` (`src/ui/Project.tsx:588`).
- **5. Dependencies that must remain.** The names the four importers use, at the same path or re-exported: `AddPieceList` (`src/ui/PieceList.tsx:5`), `askRemove` (`src/ui/shell/useEditorShortcuts.ts:5`), `PeekActions`, `PlanView`, `ProjectPanel` (`src/ui/shell/EditorWork.tsx:32`), `ProjectPanel` (`src/ui/Settings.tsx:8`). All 77 store-hook call sites (grep, this batch) stay inside the components.
- **6. Proposed public interfaces.** Unchanged component props: `ProjectPanel({ onAdd, mode })`, `PlanView({ fronts, card })`, `PeekActions({ onAdd })`. New: `scanRoomFile(file)` returning the room and a problem list (proposed name).
- **7. State ownership changes.** none in the store. The scan state of `RoomSection` (`src/ui/Project.tsx:1735` to `src/ui/Project.tsx:1737`) stays component state.
- **8. Side-effect migration.** The dynamic import of `src/persist/gltfRoom` moves with the scan function and stays dynamic (it keeps the scan code out of the main chunk). The one-shot `keepSheetClosedOnce()` call (`src/ui/Project.tsx:566`) stays with `PeekActions`.
- **9. Compatibility adapters.** `export * from './RoomDrawings'` (`src/ui/Project.tsx:2247`) is itself an adapter left by an earlier split; it stays until its importers name `RoomDrawings` directly.
- **10. Required tests.** Protecting today: No test imports the file (measured, `data/test-map.json`). Through the app: `tests/find-it/selected-piece.test.tsx:1`, `tests/find-it/audit-room.test.tsx:1`, `tests/find-it/param-locks.test.tsx:1`; the store side in `tests/editing-flows.test.ts:1`. Missing: The panel sections test (no selection, one piece, several, a group, a locked piece) and the room field → action table of [testing-audit.md](testing-audit.md) section 6.2; a unit test of the scan function with a failing read and a failing conversion. Not found in the repo. Regression acceptance: The sections list is identical before and after; the find-it files above pass unchanged; the scan function returns the same problem texts for the same failures.
- **11. Risks and limitations.** Highest churn in the repository (116), so a move conflicts with open work. `RoomSection` is one 518-line function (the longest in the file, measured) and moving it does not shorten it. The plan gestures live in `src/ui/RoomDrawings.tsx` and are out of scope here (RC-05).
- **12. Estimated complexity.** M (judgement): four moves and one extracted function.
- **13. Independently deployable.** yes, one part per pull request.
- **14. Rollback.** revert; no stored value involved.

**Verdict: redistributes.** Fan-in 4, transitive dependents 6 production files; cyclomatic max 43 and cognitive max 62 sit inside `RoomSection`, which a file move leaves as it is. The only step that removes something is pulling the scan orchestration out of the component: it takes the UI → persistence dynamic import and four awaits out of a render function and makes them testable.

**Against doing nothing.** Weighed. With no test importing the file, do nothing is the safer choice until the sections test exists; the split is then cheap. Splitting first and testing later would be the wrong order.

<a id="rc-03"></a>

### RC-03 — `src/ui/shell/EditorWork.tsx`: the phone sheet and card controller

Measured: `src/ui/shell/EditorWork.tsx`: 619 lines, cyclomatic max 86, cognitive max 86, longest function 430, fan-in 1, fan-out 26, churn 1, not in the top 40 hotspots; dependents (production files): 1 direct and 2 transitive by value edges, 1 and 2 with type edges; 0 importing test files. `src/store/uiStore.ts`: 196 lines, cyclomatic max 4, cognitive max 3, longest function 72, fan-in 32, fan-out 4, churn 11, not in the top 40 hotspots; dependents (production files): 32 direct and 85 transitive by value edges, 32 and 85 with type edges; 14 importing test files. `src/ui/Project.tsx`: 2247 lines, cyclomatic max 43, cognitive max 62, longest function 518, fan-in 4, fan-out 59, churn 116, hotspot rank 1 (score 62408); dependents (production files): 4 direct and 6 transitive by value edges, 4 and 6 with type edges; 0 importing test files.

- **1. Current responsibilities.** Verified by reading. One 430-line component (cyclomatic 86, measured) that is: layout for two device variants (`src/ui/shell/EditorWork.tsx:446`); the 2D/3D/Both choice (`src/ui/shell/EditorWork.tsx:228`); the phone sheet stop and the output card (`src/ui/shell/EditorWork.tsx:231`, `src/ui/shell/EditorWork.tsx:257`); a controller that moves the sheet when the selection, the tap mode, a tapped problem or a store request changes, written as state adjusted during render (`src/ui/shell/EditorWork.tsx:322`, `src/ui/shell/EditorWork.tsx:362`, `src/ui/shell/EditorWork.tsx:370`, `src/ui/shell/EditorWork.tsx:388`); a capture-phase Escape listener (`src/ui/shell/EditorWork.tsx:304`); the receiver of lens requests (`src/ui/shell/EditorWork.tsx:259`); and the peek text and breadcrumb builder (`src/ui/shell/EditorWork.tsx:406`, `src/ui/shell/EditorWork.tsx:428`).
- **2. Proposed responsibilities.** `EditorWork` keeps layout and mounting. A hook (proposed `useEditorSheet`) owns `sheetStop`, `outOpen`, the four follow rules, Escape and Back; a pure function (proposed `editorCrumbs(state)`) builds the peek text and the breadcrumb from store state.
- **3. Source files and symbols.** Files: `src/ui/shell/EditorWork.tsx`, `src/store/uiStore.ts`, `src/ui/Project.tsx`. Symbols: `EditorWork`, `StageTools`, `takeKeepSheetClosed`, `keepSheetClosedOnce`.
- **4. Dependencies that must move.** `sheetStop`, `outOpen`, `lastAsk`, `lastTap`, `lastSel`, `lastProblemTap` and the blocks at `src/ui/shell/EditorWork.tsx:295` to `src/ui/shell/EditorWork.tsx:325` and `src/ui/shell/EditorWork.tsx:354` to `src/ui/shell/EditorWork.tsx:397`; the label code at `src/ui/shell/EditorWork.tsx:399` to `src/ui/shell/EditorWork.tsx:443`.
- **5. Dependencies that must remain.** The refs to the DOM nodes (`src/ui/shell/EditorWork.tsx:237` to `src/ui/shell/EditorWork.tsx:239`), the `#sheet-slot` element every in-sheet dialog portals into (`src/ui/shell/EditorWork.tsx:480`, read by `src/ui/Dialog.tsx:37`), the `view` state (three setters call it from the follow rules, so the hook needs a `bringDrawingForward` callback), and the mount rule for the 3D view (`src/ui/shell/EditorWork.tsx:336`, ADR-014).
- **6. Proposed public interfaces.** `useEditorSheet({ canvas, inProject, mode, onNeedDrawing })` returning `{ sheetStop, setSheetStop, outOpen, openOutput, closeCards }`; `editorCrumbs` returning `{ peek, crumbs }` (proposed shapes).
- **7. State ownership changes.** none moves between owners; the same component state lives in a hook. The module flag `keepSheetClosed` (`src/store/uiStore.ts:188`) could become an argument of the action that makes the selection, which would remove the read-and-clear during render (`src/ui/shell/EditorWork.tsx:373`).
- **8. Side-effect migration.** The Escape listener and `useCardHistory` (`src/ui/shell/EditorWork.tsx:309`) move into the hook unchanged; their order against the other Escape listeners (`src/ui/shell/useEditorShortcuts.ts:104`) must stay capture-first.
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: No test imports the file (measured). The app-level find-it tests mount it through `tests/find-it/setup.tsx:1`; `tests/app-render-count.test.tsx:1` guards render counts above it. Missing: A hook test (jsdom): for each trigger (selection change, placing, drawing the room, a tapped problem, `sheetAsk`, the keep-closed flag) the resulting `sheetStop`, with the canvas flag on and off; a pure test of `editorCrumbs` for piece, project, multi-selection and drilled states. Not found in the repo. Layout itself needs the browser scripts (`- Acceptance: browser` in the terms of CLAUDE.md). Regression acceptance: The trigger table is written against the unchanged component first (through the app), then passes unchanged against the hook; render counts in `tests/app-render-count.test.tsx:1` do not rise.
- **11. Risks and limitations.** The follow rules are ordered and share `sheetStop` in one render pass; a hook that turns them into effects would add a render and can change which rule wins (theoretical). The render-time `takeKeepSheetClosed()` behaves differently under double rendering (theoretical; not run). Churn is 1, so the file is new and may still be moving.
- **12. Estimated complexity.** M (judgement).
- **13. Independently deployable.** yes; the crumbs function first, the hook second.
- **14. Rollback.** revert; no stored value involved.

**Verdict: redistributes.** The decisions stay the same and stay together; they move from a component body into a hook. Transitive dependents: 2 production files. The measurable gain is testability (the controller has no test and cannot be reached without the whole app) and one real reduction, the module flag. The larger reduction is not a split at all: the component carries two device variants behind `fb:canvasEditor` (`src/ui/shell/EditorWork.tsx:235`), and removing one of them is a product decision (BLOAT-012 in [code-bloat-audit.md](code-bloat-audit.md)).

**Against doing nothing.** Weighed. If the canvas flag is about to be retired either way, do nothing until then: half of the branches leave with the flag, and a hook cut now would be cut again.

<a id="rc-04"></a>

### RC-04 — `src/ui/CanvasEditor.tsx`: the lens toolkit

Measured: `src/ui/CanvasEditor.tsx`: 479 lines, cyclomatic max 9, cognitive max 18, longest function 75, fan-in 7, fan-out 6, churn 9, not in the top 40 hotspots; dependents (production files): 7 direct and 78 transitive by value edges, 7 and 78 with type edges; 1 importing test files.

- **1. Current responsibilities.** Verified by reading. A set of small hooks and three small components for the phone card: block discovery from the panel DOM with a `MutationObserver` (`src/ui/CanvasEditor.tsx:84`, `src/ui/CanvasEditor.tsx:98`), card height and anchor (`src/ui/CanvasEditor.tsx:333`, `src/ui/CanvasEditor.tsx:361`), the window-event request channel (`src/ui/CanvasEditor.tsx:407` to `src/ui/CanvasEditor.tsx:415`), the lookup of a control by its translated label (`src/ui/CanvasEditor.tsx:428`), keyboard inset (`src/ui/CanvasEditor.tsx:448`) and a module-level on/off value (`src/ui/CanvasEditor.tsx:470`).
- **2. Proposed responsibilities.** none. The file is 479 lines, its largest function is 75 lines and its highest cyclomatic value is 9 (measured).
- **3. Source files and symbols.** Files: `src/ui/CanvasEditor.tsx`. Symbols: `useLens`, `useLensHeight`, `useLensAnchor`, `openLens`, `useLensRequests`, `controlByLabel`, `useCanvas`, `LensHead`, `LadderPill`, `EditBar`, `useKeyboardInset`, `useOutLens`.
- **4. Dependencies that must move.** none
- **5. Dependencies that must remain.** everything
- **6. Proposed public interfaces.** unchanged
- **7. State ownership changes.** none
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: `tests/canvas-editor.test.ts:1` (measured, the one importing test). Missing: A test that `openLens` followed by a mounted `useLensRequests` focuses the named control, so the label contract is pinned while it exists. Not found in vitest ([testing-audit.md](testing-audit.md) section 6.1, last row). Regression acceptance: not applicable (no change proposed).
- **11. Risks and limitations.** The file is the hub of three implicit contracts (the DOM as data source, a window event, a label text); they are listed under Coupling kinds. They are contracts of the feature, and splitting the file would not remove one of them.
- **12. Estimated complexity.** none
- **13. Independently deployable.** not applicable
- **14. Rollback.** not applicable

**Verdict: do-nothing.** Cohesive, small and simple by every measured number; 7 direct and 78 transitive production dependents come from four small exports (`useCanvas` 4 importers, `openLens` 2). A split would create files of one hook each.

**Against doing nothing.** Chosen. The contracts it carries are recorded for the findings batch; a typed request (a field id in place of a label) is a change to the request shape, done where it is next touched, and not a split.

<a id="rc-05"></a>

### RC-05 — Drawings with gestures: `src/ui/Elevation.tsx` and `src/ui/RoomDrawings.tsx`

Measured: `src/ui/Elevation.tsx`: 1225 lines, cyclomatic max 56, cognitive max 47, longest function 737, fan-in 5, fan-out 21, churn 38, hotspot rank 6 (score 13908); dependents (production files): 5 direct and 13 transitive by value edges, 5 and 13 with type edges; 4 importing test files. `src/ui/RoomDrawings.tsx`: 1472 lines, cyclomatic max 63, cognitive max 58, longest function 757, fan-in 1, fan-out 36, churn 13, hotspot rank 15 (score 6669); dependents (production files): 1 direct and 7 transitive by value edges, 1 and 7 with type edges; 0 importing test files.

- **1. Current responsibilities.** Measured and partly read (bodies not read in full; the hook counts are from [code-bloat-audit.md](code-bloat-audit.md) BLOAT-039). Each component draws SVG from the built model, turns pointer positions into millimetres, runs its gestures and writes the store: `Elevation` (`src/ui/Elevation.tsx:90`, 737 lines), `RoomPlan` (`src/ui/RoomDrawings.tsx:106`, 757 lines), `RoomFront` (`src/ui/RoomDrawings.tsx:1018`).
- **2. Proposed responsibilities.** none now. The split that would reduce complexity is drawing (pure, from the model) apart from gesture (pointer state machine), with the millimetre conversion as a pure function between them.
- **3. Source files and symbols.** Files: `src/ui/Elevation.tsx`, `src/ui/RoomDrawings.tsx`. Symbols: `Elevation`, `RoomPlan`, `RoomFront`.
- **4. Dependencies that must move.** not applicable now
- **5. Dependencies that must remain.** everything
- **6. Proposed public interfaces.** unchanged
- **7. State ownership changes.** none
- **8. Side-effect migration.** Window listeners for Escape and Alt stay where they are (`src/ui/RoomDrawings.tsx:221`, `src/ui/RoomDrawings.tsx:222`).
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: `src/ui/Elevation.tsx`: `tests/enter-and-focus.test.tsx:1`, `tests/canvas-editor.test.ts:1`, `tests/prints-exports-ui.test.tsx:1`, `tests/app-render-count.test.tsx:1`. `src/ui/RoomDrawings.tsx`: no importing test (measured). Pure drag maths: `tests/drag.test.ts:1`. Missing: Pointer geometry depends on layout that jsdom does not compute (`tests/find-it/setup.tsx:2`), so the missing pins are browser scripts run before and after; whether the existing ones pass at this commit was not verified (no browser run in this audit). Regression acceptance: not applicable (no change proposed).
- **11. Risks and limitations.** A gesture regression is invisible to CI. `Elevation` has churn 38 and rank 6 among the hotspots, so the pressure to split it is real; the means to prove a split are not in CI.
- **12. Estimated complexity.** L if attempted (judgement).
- **13. Independently deployable.** not applicable
- **14. Rollback.** not applicable

**Verdict: do-nothing.** The parts that could be tested were already moved out as pure modules; what remains is layout-bound. A split without a browser gate trades a known cost (long functions) for an unmeasured risk.

**Against doing nothing.** Chosen, with one exception that is safe at any time: the handle-hole drawing repeated at `src/ui/Elevation.tsx:490` and `src/ui/Elevation.tsx:874` can become one function (about 20 lines, BLOAT-039).

<a id="rc-06"></a>

### RC-06 — `src/ui/Dialogs.tsx`: the `Dialog` re-export

Measured: `src/ui/Dialogs.tsx`: 852 lines, cyclomatic max 15, cognitive max 13, longest function 451, fan-in 22, fan-out 22, churn 56, hotspot rank 9 (score 8568); dependents (production files): 22 direct and 39 transitive by value edges, 22 and 39 with type edges; 1 importing test files. `src/ui/Dialog.tsx`: 215 lines, cyclomatic max 7, cognitive max 5, longest function 91, fan-in 3, fan-out 3, churn 1, not in the top 40 hotspots; dependents (production files): 3 direct and 51 transitive by value edges, 3 and 51 with type edges; 0 importing test files.

- **1. Current responsibilities.** Verified by reading and measured. `src/ui/Dialogs.tsx` holds the New dialog (`src/ui/Dialogs.tsx:63`) and the boards panel, and re-exports the modal shell that lives in another file (`src/ui/Dialogs.tsx:44`). 22 production files import it; 21 of them import `Dialog` and only 3 import anything defined in the file (symbols on the edges of `data/dependency-graph.json`, counted in this batch).
- **2. Proposed responsibilities.** Importers of the shell import `src/ui/Dialog.tsx` directly; `src/ui/Dialogs.tsx` is then imported only by the files that show the New dialog or the boards panel.
- **3. Source files and symbols.** Files: `src/ui/Dialogs.tsx`, `src/ui/Dialog.tsx`. Symbols: `Dialog`, `NewDialog`, `MaterialsPanel`.
- **4. Dependencies that must move.** one import specifier in each file that takes only `Dialog`.
- **5. Dependencies that must remain.** `NewDialog`, `MaterialsPanel` and the shell itself (`src/ui/Dialog.tsx:37` portals into the editor sheet).
- **6. Proposed public interfaces.** unchanged; `Dialog` keeps its props.
- **7. State ownership changes.** none
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** The re-export line can stay during the change and be removed last.
- **10. Required tests.** Protecting today: `tests/find-it/shell-shortcuts.test.tsx:1` imports the file; dialogs are opened in most find-it tests. Missing: none; the type checker proves an import-path change. Regression acceptance: `pnpm typecheck`, `pnpm lint` and the find-it suite pass; the fan-in of `src/ui/Dialogs.tsx` in a regenerated graph falls from 22 to the number of real users (3 expected, theoretical until run).
- **11. Risks and limitations.** The comment at `src/ui/Dialogs.tsx:43` says the shell was moved out to avoid a cycle (G-485); direct imports keep that property. Chunking: both files are static imports of the main bundle, so no chunk moves (theoretical; not built).
- **12. Estimated complexity.** S (judgement).
- **13. Independently deployable.** yes
- **14. Rollback.** revert

**Verdict: reduces.** It removes dependencies and moves no code: a file with churn 56 (rank 9 among the hotspots) stops being a dependency of about 19 files that never used it, and its transitive dependents (39 production files today) shrink with it.

**Against doing nothing.** Weighed. Do nothing leaves a false hotspot in every later measurement; the change is judged small (S; its cost was not measured), so nothing was found that argues for deferring it.

<a id="rc-07"></a>

### RC-07 — `src/ui/CatalogPage.tsx`: page, import and two layouts

Measured: `src/ui/CatalogPage.tsx`: 1734 lines, cyclomatic max 45, cognitive max 36, longest function 575, fan-in 1, fan-out 28, churn 22, hotspot rank 13 (score 7656); dependents (production files): 1 direct and 2 transitive by value edges, 1 and 2 with type edges; 1 importing test files.

- **1. Current responsibilities.** Measured; body read at the lines cited by [code-bloat-audit.md](code-bloat-audit.md) BLOAT-038. `CatalogPage` (`src/ui/CatalogPage.tsx:100`) is one 575-line component: source tabs (`src/ui/CatalogPage.tsx:188`), template-file import with its error texts (`src/ui/CatalogPage.tsx:258`), the brand list (`src/ui/CatalogPage.tsx:469`), and both the finder and the grouped layout (`src/ui/CatalogPage.tsx:505`). The file holds 13 more components.
- **2. Proposed responsibilities.** The file import (read, validate, report) as a plain async function; the two layouts as two components chosen by the flag.
- **3. Source files and symbols.** Files: `src/ui/CatalogPage.tsx`. Symbols: `CatalogPage`.
- **4. Dependencies that must move.** the import handler and its error texts; the grouped layout branch.
- **5. Dependencies that must remain.** the lazy page boundary (the page is its own chunk, 30 677 bytes in `data/metrics.json`); the `fb:catalogFinder` flag read.
- **6. Proposed public interfaces.** `CatalogPage` props unchanged; proposed `importTemplateFile(file)` returning the templates or a problem list.
- **7. State ownership changes.** none
- **8. Side-effect migration.** File reading and the library writes move into the function; the page calls it.
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: `tests/find-it/catalog-pagination.test.tsx:1` (the one importing test, measured). Missing: A unit test of the import function (bad JSON, wrong shape, a valid file); a sections test of each layout. Not found in the repo. Regression acceptance: Same error texts for the same bad files; the pagination test passes unchanged.
- **11. Risks and limitations.** Half of the component is the second layout kept by a device flag (BLOAT-011); splitting before the flag is decided splits code that may be deleted.
- **12. Estimated complexity.** M (judgement).
- **13. Independently deployable.** yes
- **14. Rollback.** revert

**Verdict: redistributes.** Fan-in 1, churn 22; the page is already isolated behind a lazy boundary, so nothing else is coupled to its size. The import function is the one part whose extraction adds a test seam.

**Against doing nothing.** Weighed, and preferred until the catalog finder flag is decided: the removal (one layout) is the reduction, the split is not.

<a id="rc-08"></a>

### RC-08 — The export error test written at six UI sites: five blocking gates and one warning

Measured: `src/core/build.ts`: 276 lines, cyclomatic max 52, cognitive max 86, longest function 253, fan-in 20, fan-out 16, churn 20, not in the top 40 hotspots; dependents (production files): 20 direct and 198 transitive by value edges, 20 and 205 with type edges; 73 importing test files. `src/ui/Output.tsx`: 608 lines, cyclomatic max 16, cognitive max 15, longest function 279, fan-in 1, fan-out 21, churn 35, hotspot rank 16 (score 6370); dependents (production files): 1 direct and 3 transitive by value edges, 1 and 3 with type edges; 1 importing test files. `src/ui/Shopping.tsx`: 653 lines, cyclomatic max 34, cognitive max 41, longest function 290, fan-in 1, fan-out 20, churn 23, hotspot rank 25 (score 3749); dependents (production files): 1 direct and 4 transitive by value edges, 1 and 4 with type edges; 0 importing test files.

- **1. Current responsibilities.** Verified by reading; the list was made with `git grep -n "severity === 'error'" -- src packages` in review pass 3. Two things are told apart. A **gate** is the yes-or-no test "any diagnostic of severity error", used to disable an output or to show a warning. It is spelled out at six sites in six files. Five block: `src/ui/Output.tsx:138`, `src/ui/Shopping.tsx:197`, `src/ui/Assembly.tsx:188`, `src/ui/shell/MoreMenu.tsx:59` and `src/ui/useNesting.ts:24`. One only warns and blocks nothing: `src/ui/ShareDialogs.tsx:282`. A **counter** is a number of errors shown to the user; it blocks nothing. There are six: `src/ui/Output.tsx:39`, `src/ui/ReviewPack.tsx:80`, `src/ui/CatalogPage.tsx:82`, `src/ui/Inspector.tsx:404`, `src/ui/ShareDialogs.tsx:285` and the shell's `src/ui/shell/checkCounts.ts:15`. The core helper for the gate (`src/core/build.ts:276`) has no caller in `src` or `packages` (grep for `hasErrors(`: no result). Five of the six gate sites read the shared view; the one in the More menu reads the piece model, because it gates the piece-only SVG and Fusion exports.
- **2. Proposed responsibilities.** One predicate, `hasErrors`, widened to take anything with `diagnostics`, used by the six gate sites (five blocking, one warning); the blocked reason text (repeated at `src/ui/Shopping.tsx:199` and `src/ui/shell/MoreMenu.tsx:60`) beside it. The six counters are out of scope: a count is not this predicate.
- **3. Source files and symbols.** Files: `src/core/build.ts`, `src/ui/Output.tsx`, `src/ui/Shopping.tsx`, `src/ui/Assembly.tsx`, `src/ui/shell/MoreMenu.tsx`, `src/ui/useNesting.ts`, `src/ui/ShareDialogs.tsx`, `src/ui/ReviewPack.tsx`, `src/ui/shell/checkCounts.ts`. Symbols: `hasErrors`, `useCheckCounts`, `blocked`.
- **4. Dependencies that must move.** nothing moves; six expressions become six calls.
- **5. Dependencies that must remain.** Which diagnostics each site passes (view or piece model): the More menu case is deliberate and must not be unified by accident. The six counters, as they are.
- **6. Proposed public interfaces.** `hasErrors(m: { diagnostics: Diagnostic[] }): boolean` (a widening of the present parameter type; no ADR, since no type in `src/core/types.ts` changes).
- **7. State ownership changes.** none
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: `hasErrors` is called by 2 test files ([code-bloat-audit.md](code-bloat-audit.md) BLOAT-007). Blocking through the app: `tests/prints-exports-ui.test.tsx:1`. Missing: One table test: with an error diagnostic in the open piece and in the open project, each export, print and share control is disabled or carries the note. Not found as one table in the repo. Regression acceptance: The table passes before and after; a grep for the spelled-out `some(...)` expression in `src/ui` finds none of the six gate sites (the counters, which use `filter` or `reduce`, remain).
- **11. Risks and limitations.** Small. The value of the change is also small: each copy is one line. ADR-008 says errors block export and are never hidden, so the worth is in having one place that defines "blocked" when another export is added.
- **12. Estimated complexity.** S (judgement).
- **13. Independently deployable.** yes
- **14. Rollback.** revert

**Verdict: reduces.** Six copies of one yes-or-no rule become one, and a helper that is exported only for tests gets a production caller. No new abstraction is added; the helper exists.

**Against doing nothing.** Weighed. Defensible: six one-line copies of a stable rule cost little. It is listed because the hard rule it implements (ADR-008) has no single enforcement point today, and the table test is worth having in either case.

<a id="rc-09"></a>

### RC-09 — "Save a new document, then open it" written at twelve UI sites

Measured: `src/ui/shell/ProjectsPage.tsx`: 484 lines, cyclomatic max 15, cognitive max 15, longest function 367, fan-in 1, fan-out 22, churn 34, hotspot rank 24 (score 3842); dependents (production files): 1 direct and 2 transitive by value edges, 1 and 2 with type edges; 0 importing test files. `src/ui/Dialogs.tsx`: 852 lines, cyclomatic max 15, cognitive max 13, longest function 451, fan-in 22, fan-out 22, churn 56, hotspot rank 9 (score 8568); dependents (production files): 22 direct and 39 transitive by value edges, 22 and 39 with type edges; 1 importing test files. `src/ui/ProjectTemplates.tsx`: 426 lines, cyclomatic max 17, cognitive max 12, longest function 248, fan-in 3, fan-out 10, churn 8, not in the top 40 hotspots; dependents (production files): 3 direct and 9 transitive by value edges, 3 and 9 with type edges; 1 importing test files.

- **1. Current responsibilities.** Verified by reading every site in review pass 3; the list was made with `git grep -n "saveProject(\|saveDesign(" -- src`. The sequence "save a new document, and open it only if the save worked" (ADR-193, ADR-248 in the comments) is written out at twelve sites. Nine are for a project: `src/ui/shell/ProjectsPage.tsx:122`, `src/ui/shell/ProjectsPage.tsx:167`, `src/ui/Dialogs.tsx:106`, `src/ui/Dialogs.tsx:237`, `src/ui/ProjectTemplates.tsx:404`, `src/ui/WallFill.tsx:199`, `src/ui/RoomFill.tsx:393`, `src/ui/History.tsx:312` and `src/ui/shell/importFile.ts:101`. Three are for a piece: `src/ui/shell/importFile.ts:105`, `src/ui/ShareDialogs.tsx:216` and `src/ui/wizardParts.tsx:751`. Not a site: `src/ui/Variables.tsx:499` saves a project copy and does not open it. The first version of this candidate counted five (the two in `ProjectsPage`, the two in `Dialogs`, `ProjectTemplates`); the other seven carry the same rule. Callers also carry their own guard against a second tap (`src/ui/Dialogs.tsx:102`, `src/ui/Dialogs.tsx:235`, `src/ui/ProjectTemplates.tsx:403`).
- **2. Proposed responsibilities.** One workflow module in `src/store` (the directory already holds workflows: `src/store/saveToCatalog.ts`, `src/store/versions.ts`) with one function per document kind: proposed `createAndOpenProject(make)` for the nine project sites and proposed `saveAndLoadDesign(design)` for the three piece sites. Each saves, opens on success and returns a result the caller shows. The piece function loads with `fromStorage` after its own save, which removes the second write of a new piece (AUD-034).
- **3. Source files and symbols.** Files: `src/ui/shell/ProjectsPage.tsx`, `src/ui/Dialogs.tsx`, `src/ui/ProjectTemplates.tsx`, `src/ui/WallFill.tsx`, `src/ui/RoomFill.tsx`, `src/ui/History.tsx`, `src/ui/shell/importFile.ts`, `src/ui/ShareDialogs.tsx`, `src/ui/wizardParts.tsx`, `src/store/libraryStore.ts`, `src/store/designStore.ts`. Symbols: `newProject`, `projectFromTemplate`, `saveProject`, `openProject`, `saveDesign`, `load`, `importDocument`.
- **4. Dependencies that must move.** the save-then-open order and the failure outcome.
- **5. Dependencies that must remain.** Asking for a name (`src/ui/shell/ProjectsPage.tsx:115`), closing a dialog, the in-flight guard of each dialog, which also keeps the made project for a retry (`src/ui/Dialogs.tsx:234`), the wizard's branch that adds the piece to the open project instead of loading it (`src/ui/wizardParts.tsx:752`), and the import's handling of pictures and models before the save (`src/ui/shell/importFile.ts:94`): these differ per caller.
- **6. Proposed public interfaces.** `createAndOpenProject(make: () => Project): Promise<{ ok: true } | { ok: false }>` and `saveAndLoadDesign(design: Design): Promise<{ ok: true } | { ok: false }>` (both proposed); the failure texts stay `t()` keys used by the callers.
- **7. State ownership changes.** none
- **8. Side-effect migration.** The IndexedDB write and the store `openProject` or `load` call move from nine UI files into one module.
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: Through the app: `tests/find-it/library-saves.test.tsx:1`; store-level open and undo reset in `tests/project-undo.test.ts:1`. Missing: A unit test of each function with a failing save (nothing opens, the result says so) and with a succeeding save (opened once, saved once, no second write by autosave for a piece). Not found in the repo for any of the twelve copies as a unit. Regression acceptance: Each of the twelve entry points still shows the same message on a failed save and opens nothing; one tap makes one document (the existing guards stay).
- **11. Risks and limitations.** The copies are not identical: one replaces the open item before a delete (`src/ui/shell/ProjectsPage.tsx:161`), two reuse a project made by an earlier failed attempt, the import has one `catch` for every failure after validation (`src/ui/shell/importFile.ts:117`), and the wizard either loads the piece or adds it to the open project. A function that hides those differences would be wrong; each must cover only the common steps.
- **12. Estimated complexity.** S to M (judgement): the functions are small; nine UI files change, one site at a time.
- **13. Independently deployable.** yes; each site can switch in its own change.
- **14. Rollback.** revert

**Verdict: reduces.** A persistence rule that protects user data (never open what was not saved) gets one implementation per document kind and a unit test, and nine UI files stop calling storage and the store in sequence.

**Against doing nothing.** Weighed. The copies work; the cost is that the rule has to be remembered a thirteenth time.

<a id="rc-10"></a>

### RC-10 — Autosave and start-up reopen inside `src/ui/shell/SaveStatus.tsx`

Measured: `src/ui/shell/SaveStatus.tsx`: 112 lines, cyclomatic max 6, cognitive max 5, longest function 85, fan-in 1, fan-out 4, churn 1, not in the top 40 hotspots; dependents (production files): 1 direct and 3 transitive by value edges, 1 and 3 with type edges; 0 importing test files. `src/ui/shell/AppBar.tsx`: 407 lines, cyclomatic max 25, cognitive max 21, longest function 127, fan-in 1, fan-out 15, churn 2, not in the top 40 hotspots; dependents (production files): 1 direct and 2 transitive by value edges, 1 and 2 with type edges; 0 importing test files. `src/store/designStore.ts`: 1377 lines, cyclomatic max 23, cognitive max 21, longest function 1238, fan-in 83, fan-out 41, churn 107, hotspot rank 2 (score 51681); dependents (production files): 83 direct and 117 transitive by value edges, 83 and 117 with type edges; 103 importing test files.

- **1. Current responsibilities.** Verified by reading. A status badge does three jobs: reopen the last project or piece at start-up (`src/ui/shell/SaveStatus.tsx:38`), autosave the open piece and the open project 400 ms after a change (`src/ui/shell/SaveStatus.tsx:66`, `src/ui/shell/SaveStatus.tsx:86`), and show the result (`src/ui/shell/SaveStatus.tsx:101`). It writes the store outside any action (`src/ui/shell/SaveStatus.tsx:60`), and saving exists only while the component is mounted in the bar (`src/ui/shell/AppBar.tsx:377`).
- **2. Proposed responsibilities.** A store-level module (proposed `src/store/autosave.ts`) that subscribes to `useDesign`, owns the start-up reopen, the timers and a small `saveState` value; `SaveStatus` only reads that value. How the subscriber decides that a notification is a change to save is an **open design problem** (see fact 11): it is not solved by comparing `dirtyAt`. A flush on `pagehide` becomes possible once the timers are not tied to a component.
- **3. Source files and symbols.** Files: `src/ui/shell/SaveStatus.tsx`, `src/ui/shell/AppBar.tsx`, `src/store/designStore.ts`, `src/store/libraryStore.ts`, `src/store/versions.ts`, `src/store/assistantRun.ts`. Symbols: `SaveStatus`, `started`, `pristine`, `rememberLast`, `rememberLastProject`, `keepSessionVersion`.
- **4. Dependencies that must move.** The three effects and the `started` gate; the rule "inside a project or a template edit, the piece is not saved to the library" (`src/ui/shell/SaveStatus.tsx:69`); the rule "untouched after opening from storage: nothing is written" (`src/ui/shell/SaveStatus.tsx:72`); the session-version call (`src/ui/shell/SaveStatus.tsx:93`).
- **5. Dependencies that must remain.** The badge markup and texts (`src/ui/shell/SaveStatus.tsx:17`); the 400 ms delay and the zero delay for a freshly opened template (`src/ui/shell/SaveStatus.tsx:80`); `dirtyAt` and `projectDirtyAt` as the triggers (`src/store/designStore.ts:187`, `src/store/designStore.ts:371`).
- **6. Proposed public interfaces.** `startAutosave(): () => void`, called once at app start, and `useSaveState(): SaveState` (proposed).
- **7. State ownership changes.** `started` and `save` move from component state to the module. `pristine: true` at start-up becomes a store action in place of `useDesign.setState` from the UI. No document shape or Dexie schema changes, so no ADR.
- **8. Side-effect migration.** IndexedDB writes, the two localStorage pointers (`src/ui/shell/SaveStatus.tsx:70`, `src/ui/shell/SaveStatus.tsx:88`) and the timers leave React. The dependency direction stays `src/store` → `src/persist` (already the case through `src/store/libraryStore.ts`).
- **9. Compatibility adapters.** `SaveStatus({ shown })` keeps its prop; while both exist, only one may run, so the switch is one commit, not a period with two savers.
- **10. Required tests.** Protecting today: No test imports the file (measured). Through the app: `tests/find-it/library-saves.test.tsx:1`; storage: `tests/audit-saving.test.tsx:1`. Missing: With time and storage controlled in one of two ways, both theoretical and not run ([testing-audit.md](testing-audit.md) section 6.4): a `toFake` list (`setTimeout`, `clearTimeout`, `Date`) with the real store and the fake IndexedDB, or a mocked `src/store/libraryStore.ts` with promises the test settles itself; cases 1 and 6 need a promise the test controls and can only be written the second way. The cases: (1) nothing is written before the reopen settles; (2) the placeholder is never saved; (3) one write per burst of edits, 400 ms after the last; (4) a piece inside a project is not written to the library; (5) the project write also asks for a session version; (6) a failed write yields `failed`; (7) the last-project pointer during a template edit (ST-07 in [modules/store.md](modules/store.md)); (8) the assistant preview: after `previewPlan` on an open piece and on an open project, with the timers run out, no row was written and no pointer changed, whether the document had unsaved edits before the preview or not (in the first case exactly the pre-preview document is written, once). None found as a unit in the repo. Regression acceptance: The eight cases are written against the unchanged component first and pass unchanged after the move; the app-level save tests pass.
- **11. Risks and limitations.** This is the data-safety path: a mistake loses work. The start-up gate is an implicit contract (`src/ui/shell/SaveStatus.tsx:37`). **Open design problem (verified by reading; behaviour not run, theoretical).** The assistant preview runs its plan on the live store and then restores the whole state (`src/store/assistantRun.ts:63`, `src/store/assistantRun.ts:80`). Each previewed call goes through `commit`, which sets a new `dirtyAt` and `pristine: false` (`src/store/designStore.ts:187`, `src/store/designStore.ts:188`). A store subscriber is called for every `set`, so it sees these intermediate states; comparing `dirtyAt` detects them, it does not skip them. Today the autosave is a React effect keyed on `design` and `dirtyAt` (`src/ui/shell/SaveStatus.tsx:83`) that reads `pristine` when it runs (`src/ui/shell/SaveStatus.tsx:72`) and captures the `design` of that render (`src/ui/shell/SaveStatus.tsx:76`); the preview is synchronous, so the effect is expected to see only the restored state (not run). A subscriber that schedules a write when it is notified, with the document of that notification, would save the previewed document 400 ms later although "the preview leaves no trace". Guards that would work, by reading only: (a) the subscriber only starts or restarts a timer, and the decision is made when the timer fires, against the store as it is then: write only if the document object differs from the one last written or loaded, and never from a captured intermediate state; (b) the preview sets a module mark for its duration and the autosave module ignores notifications while it is set, which adds a contract between two store modules. Neither was built or run; case 8 of fact 10 decides between them. Adding a `pagehide` flush is a behaviour change and a separate step.
- **12. Estimated complexity.** M (judgement); the tests are most of the work.
- **13. Independently deployable.** yes, after its characterization tests.
- **14. Rollback.** revert the one commit; saved rows are untouched because the write functions do not change.

**Verdict: reduces.** It removes a component-lifetime dependency (no bar, no saving), a UI → store direct write and a UI → persistence orchestration, and it makes the most important side effect of the app testable without rendering. What is added: one module with a store subscriber and the two timers it takes over from the component, and with them the open question of fact 11.

**Against doing nothing.** Weighed. The code is 112 lines, churn 1, and works. Do nothing is acceptable only if the characterization tests are still written, because today no unit test pins the start-up gate.

<a id="rc-11"></a>

### RC-11 — `src/store/designStore.ts`: action families behind the existing helper seam

Measured: `src/store/designStore.ts`: 1377 lines, cyclomatic max 23, cognitive max 21, longest function 1238, fan-in 83, fan-out 41, churn 107, hotspot rank 2 (score 51681); dependents (production files): 83 direct and 117 transitive by value edges, 83 and 117 with type edges; 103 importing test files. `src/store/designState.ts`: 568 lines, cyclomatic max 1, cognitive max 0, longest function 0, fan-in 6, fan-out 19, churn 16, not in the top 40 hotspots; dependents (production files): 1 direct and 118 transitive by value edges, 6 and 121 with type edges; 0 importing test files. `src/store/designVariables.ts`: 159 lines, cyclomatic max 5, cognitive max 5, longest function 109, fan-in 1, fan-out 7, churn 4, not in the top 40 hotspots; dependents (production files): 1 direct and 118 transitive by value edges, 1 and 118 with type edges; 0 importing test files.

- **1. Current responsibilities.** Verified by reading. One `create` callback of 1238 lines (`src/store/designStore.ts:140`, measured) that holds: the two commit paths (`src/store/designStore.ts:150`, `src/store/designStore.ts:310`); selection keeping and the drilled-piece copy (`src/store/designStore.ts:292`, `src/store/designStore.ts:393`); two histories (`src/store/designStore.ts:1038`, `src/store/designStore.ts:1346`); and 97 action entries (counted with grep in this batch) for pieces in a project (`src/store/designStore.ts:578` to `src/store/designStore.ts:860`), multi-selection (`src/store/designStore.ts:862` to `src/store/designStore.ts:998`), the piece editor session (`src/store/designStore.ts:1000`, `src/store/designStore.ts:1018`), templates (`src/store/designStore.ts:1226`), the open piece (`src/store/designStore.ts:1145` to `src/store/designStore.ts:1324`) and view flags (`src/store/designStore.ts:1335` to `src/store/designStore.ts:1342`).
- **2. Proposed responsibilities.** The pattern the file already uses three times: a function that takes the helper object and returns a slice of actions (`src/store/designStore.ts:739`, `src/store/designStore.ts:1112`, `src/store/designStore.ts:1113`; helper type at `src/store/designState.ts:535`). Next slices: selection actions, project-piece actions, open-piece actions, history. The creator keeps `commit`, `commitProject`, `settle` and the closure variables.
- **3. Source files and symbols.** Files: `src/store/designStore.ts`, `src/store/designState.ts`, `src/store/designVariables.ts`, `src/store/designRunActions.ts`, `src/store/designRoomActions.ts`. Symbols: `useDesign`, `StoreHelpers`, `commit`, `commitProject`, `settle`, `variableActions`, `runActions`, `roomActions`.
- **4. Dependencies that must move.** The action bodies of each family, with the core imports only they use.
- **5. Dependencies that must remain.** `commit`, `commitProject`, `settle`, `drillView`, `keepSelected` and the helper object (`src/store/designStore.ts:441`); the two closure variables `projectBeforeEdit` (`src/store/designStore.ts:277`) and `txDepth` (`src/store/designStore.ts:308`) together with the three actions that use them (`editItem`, `backToProject`, `transact`), because a slice cannot reach a closure variable of another module without widening the helper type; `export * from './designState'` (`src/store/designStore.ts:110`).
- **6. Proposed public interfaces.** Unchanged: `useDesign` and the `State` type. The helper type grows only if a slice needs a helper it does not have.
- **7. State ownership changes.** none. One store, one state object, the same keys.
- **8. Side-effect migration.** none; the localStorage read and write for "change all copies" (`src/store/designStore.ts:136`, `src/store/designStore.ts:138`) stay.
- **9. Compatibility adapters.** none; 83 production files and 103 test files import `useDesign` from the same path (measured).
- **10. Required tests.** Protecting today: 103 test files import the store (measured), among them `tests/store-shape.test.ts:1` (one notification per edit), `tests/project-undo.test.ts:1`, `tests/place-and-undo.test.ts:1`, `tests/back-to-project-commit.test.ts:1`; `tests/assistant.test.ts:1` fails when an action is neither catalogued nor excluded. Missing: The surface list (sorted state keys and action names against a committed list) and the property test "a seeded sequence of actions, undo all, deep-equal to the start" of [testing-audit.md](testing-audit.md) section 6.4. The property test has to name its sequence length and the flows it leaves out: the history is capped at 100 steps (`src/store/designStore.ts:116`, `src/store/designStore.ts:185`), and an edit to a piece drilled into from the project editor does not push to `past` (`src/store/designStore.ts:181`). Not found in the repo. Regression acceptance: The surface list is identical; the 103 importing tests pass unchanged; `tests/store-shape.test.ts:1` still counts one notification per edit.
- **11. Risks and limitations.** Spread order decides which definition wins if two slices define the same key; the surface test catches a lost key, not a shadowed one. The file has churn 107, so each slice move conflicts with open work and is best done one family at a time. The helper object becoming the place where everything is put is the failure mode: it already has 13 members.
- **12. Estimated complexity.** S per family, M in total (judgement).
- **13. Independently deployable.** yes, one family per pull request.
- **14. Rollback.** revert the pull request; state shape and saved data are untouched.

**Verdict: redistributes.** Cyclomatic max is 23 and nesting max 2 (measured): the file is long, not tangled. Every action still goes through the same two commit functions and the same state object, so coupling is unchanged; 117 production files depend on the store transitively before and after. The gain is review size and fewer conflicts in the second most-churned file.

**Against doing nothing.** Weighed. Do nothing is reasonable for the actions that use the closure variables and for the commit paths themselves. For the leaf families the move is cheap because the seam exists; a new seam would not be justified.

<a id="rc-12"></a>

### RC-12 — `commitProject`: the ordered pass list

Measured: `src/store/designStore.ts`: 1377 lines, cyclomatic max 23, cognitive max 21, longest function 1238, fan-in 83, fan-out 41, churn 107, hotspot rank 2 (score 51681); dependents (production files): 83 direct and 117 transitive by value edges, 83 and 117 with type edges; 103 importing test files. `src/core/projectMove.ts`: 452 lines, cyclomatic max 15, cognitive max 23, longest function 62, fan-in 21, fan-out 9, churn 1, not in the top 40 hotspots; dependents (production files): 21 direct and 186 transitive by value edges, 21 and 198 with type edges; 0 importing test files.

- **1. Current responsibilities.** Verified by reading. Every project edit runs, in this order: linked copies (`src/store/designStore.ts:321`), template references (`src/store/designStore.ts:323`), the lock refusals (`src/store/designStore.ts:327`), value sets and bindings (`src/store/designStore.ts:345`, `src/store/designStore.ts:346`), held-field notice (`src/store/designStore.ts:347`), stagger rows, which build a model per staggered piece (`src/store/designStore.ts:349`, `src/store/designStore.ts:126`), nine nested prune and refresh passes (`src/store/designStore.ts:352` to `src/store/designStore.ts:356`), the schema stamp (`src/store/designStore.ts:361`), the project model (`src/store/designStore.ts:370`) and history (`src/store/designStore.ts:375`), then one `set` (`src/store/designStore.ts:389`). The order is the contract: sets before bindings, piece bindings before project bindings (comments at `src/store/designStore.ts:342` to `src/store/designStore.ts:344`). Part of the same prune chain is written a second time in core (`src/core/projectMove.ts:383`).
- **2. Proposed responsibilities.** No structural change. If anything, a single core function for "bring a project back to a consistent state" (the prune chain) used by both places; the lock and binding steps stay in the commit, where their notices are produced.
- **3. Source files and symbols.** Files: `src/store/designStore.ts`, `src/core/projectMove.ts`. Symbols: `commitProject`, `restagger`, `propagateLinks`, `syncRef`, `sizeLockBlocked`, `pieceLocksBlocked`, `syncSets`, `applyPieceBindings`, `applyBindings`, `remakeAskedParts`, `heldByBinding`, `pruneGroups`, `pruneCommon`, `pruneConnections`, `pruneShared`, `pruneRunExtras`, `resolvePlacements`, `refreshRunParts`, `pruneWorktopJoints`, `pruneWorktopEdges`, `buildProjectModel`.
- **4. Dependencies that must move.** none proposed.
- **5. Dependencies that must remain.** The order, the single `set`, the refusal path that restores the base project (`src/store/designStore.ts:331` to `src/store/designStore.ts:338`).
- **6. Proposed public interfaces.** `commitProject(next, name?, opts?)` as in the helper type (`src/store/designState.ts:554`).
- **7. State ownership changes.** none
- **8. Side-effect migration.** `Date` calls for the stamps (`src/store/designStore.ts:362`, `src/store/designStore.ts:371`) stay in the store, outside core.
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: Per rule: `tests/project-undo.test.ts:1`, `tests/place-and-undo.test.ts:1`, `tests/editing-flows.test.ts:1`, `tests/lock.test.ts:1`, `tests/param-locks.test.ts:1`; cost: `tests/project-edit-time.test.ts:1`. Missing: A golden of the committed project for a sample project under a fixed list of edits that exercise links, sets, bindings, groups, connections, shared panels and run parts together, so a reordered pass shows as a diff; a test that an edit refused by a lock leaves the project identical. No test that names the pass order was found (search of test titles in this batch for "order" near `commitProject`: none; the per-rule tests were not all read). Regression acceptance: not applicable unless the prune chain is unified; then the golden is identical and `tests/project-edit-time.test.ts:1` does not get slower.
- **11. Risks and limitations.** Making a pass lazy or moving it changes which prune sees which state. Cost per edit grows with project size (theoretical; not measured in this audit).
- **12. Estimated complexity.** none for do nothing; S for the shared prune function (judgement).
- **13. Independently deployable.** not applicable
- **14. Rollback.** not applicable

**Verdict: do-nothing.** The function is 82 lines and reads top to bottom; its complexity is the domain rule order, which no extraction removes. Splitting it over files would hide the order that is its whole content.

**Against doing nothing.** Chosen for the structure. Two things are still worth doing and are not splits: the golden that pins the order, and (after a measurement, which this audit did not make) skipping passes whose inputs did not change.

<a id="rc-13"></a>

### RC-13 — Selection context split between `useDesign` and `useUi`

Measured: `src/store/uiStore.ts`: 196 lines, cyclomatic max 4, cognitive max 3, longest function 72, fan-in 32, fan-out 4, churn 11, not in the top 40 hotspots; dependents (production files): 32 direct and 85 transitive by value edges, 32 and 85 with type edges; 14 importing test files. `src/store/useEntered.ts`: 24 lines, cyclomatic max 4, cognitive max 2, longest function 15, fan-in 2, fan-out 3, churn 1, not in the top 40 hotspots; dependents (production files): 2 direct and 16 transitive by value edges, 2 and 16 with type edges; 0 importing test files. `src/ui/Inspector.tsx`: 2354 lines, cyclomatic max 38, cognitive max 32, longest function 290, fan-in 4, fan-out 33, churn 69, hotspot rank 3 (score 41469); dependents (production files): 4 direct and 8 transitive by value edges, 4 and 8 with type edges; 4 importing test files.

- **1. Current responsibilities.** Verified by reading. The selected space lives in `useDesign` and is dropped inside `commit` when it stops existing (`src/store/designStore.ts:190`, `src/store/designStore.ts:191`). The pinned and the entered space are ids of the same design but live in `useUi` (`src/store/uiStore.ts:96`, `src/store/uiStore.ts:101`), each with a twin field naming the design (`src/store/uiStore.ts:97`, `src/store/uiStore.ts:102`). They are invalidated after the fact by effects in two hooks (`src/store/useEntered.ts:20`, `src/ui/Inspector.tsx:145`), and both hooks read `useUi.getState()` inside a `useDesign` selector (`src/store/useEntered.ts:13`, `src/ui/Inspector.tsx:138`).
- **2. Proposed responsibilities.** `pinnedId` and `enteredId` join the selection fields of `useDesign` and are cleared where `selectedId` is cleared; the twin fields and the two effects go away. `hoverId` stays in `useUi` (pointer state, never stale for longer than a pointer move). No further store is created.
- **3. Source files and symbols.** Files: `src/store/uiStore.ts`, `src/store/useEntered.ts`, `src/ui/Inspector.tsx`, `src/store/designStore.ts`, `src/store/designState.ts`. Symbols: `pinnedId`, `pinnedDesignId`, `enteredId`, `enteredDesignId`, `hoverId`, `useEntered`, `useShownId`, `selectedId`.
- **4. Dependencies that must move.** Two fields and their four actions (`pin`, `unpin`, `enter`, `exitEntered`); the validity check into `commit`, `load` and the drill load (`src/store/designStore.ts:279`).
- **5. Dependencies that must remain.** `focusLook` and the view state in `useUi`; the 3D tap that passes the entered id (`src/viewer/ViewerScene.tsx:1593`).
- **6. Proposed public interfaces.** `useDesign` gains `pinnedId`, `enteredId` and four actions; `useEntered()` keeps its name and return type and becomes one selector.
- **7. State ownership changes.** Owner change for two editor-session fields: `useUi` → `useDesign`. Not part of the design document (memory only, `src/store/uiStore.ts:95`), so no schema and no ADR. They must stay out of undo snapshots, as `selectedId` is.
- **8. Side-effect migration.** Two React effects are removed (their work is done inside the store transition).
- **9. Compatibility adapters.** `useEntered` and `useShownId` keep their signatures, so their callers do not change.
- **10. Required tests.** Protecting today: `tests/enter-and-focus.test.tsx:1`, `tests/pin-and-deep.test.tsx:1` (both import `src/ui/Inspector.tsx`; measured). Missing: Store-level tests, with no component: after an edit that removes the pinned or entered space, after loading another piece, after undo, the id is null in the same notification. Not found as store tests (they are component tests today). Regression acceptance: The two component tests pass unchanged; the new store tests pass; `tests/store-shape.test.ts:1` still counts one notification per edit.
- **11. Risks and limitations.** `useDesign` is already the store with mixed classes (ST-09 in [modules/store.md](modules/store.md)); this adds two more fields to it. The assistant preview restores a saved state object (`src/store/assistantRun.ts:80`), which would now also restore these ids (harmless in theory; not run). The actions must be added to the assistant catalogue or its exclusion list (`tests/assistant.test.ts:1` enforces it).
- **12. Estimated complexity.** S (judgement).
- **13. Independently deployable.** yes
- **14. Rollback.** revert; no stored value involved.

**Verdict: reduces.** It removes two fields, two effects and two cross-store reads inside selectors, and closes the one-render window in which a pinned or entered id points at a space that no longer exists (theoretical; not reproduced). The alternative of splitting `useDesign` into a domain store and a session store was weighed and rejected: the commit paths set document, derived model and selection in one `set` (`src/store/designStore.ts:203`, `src/store/designStore.ts:388`), and that atomicity is what the tests count.

**Against doing nothing.** Weighed. The effects work and the tests pass; the cost is the pattern being copied the next time a per-design id is added to `useUi`.

<a id="rc-14"></a>

### RC-14 — `src/store/useView.ts`: the shared derived view

Measured: `src/store/useView.ts`: 212 lines, cyclomatic max 10, cognitive max 14, longest function 61, fan-in 12, fan-out 12, churn 5, not in the top 40 hotspots; dependents (production files): 12 direct and 26 transitive by value edges, 12 and 26 with type edges; 4 importing test files.

- **1. Current responsibilities.** Verified by reading. `useView` gathers seven inputs from the store and the fastener list (`src/store/useView.ts:199`), `viewOf` returns the last view when all seven are identical (`src/store/useView.ts:129`), `makeView` builds the cut list, hardware and nesting jobs for the project or the piece (`src/store/useView.ts:137`). One module variable holds the last result (`src/store/useView.ts:123`). A context can replace the whole view for a preview (`src/store/useView.ts:100`).
- **2. Proposed responsibilities.** none
- **3. Source files and symbols.** Files: `src/store/useView.ts`. Symbols: `useView`, `viewOf`, `makeView`, `ViewOverride`, `shared`.
- **4. Dependencies that must move.** none
- **5. Dependencies that must remain.** everything
- **6. Proposed public interfaces.** unchanged
- **7. State ownership changes.** none
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: `tests/owned-view.test.tsx:1`, `tests/project-edit-time.test.ts:1`, `tests/warning-print.test.tsx:1`, `tests/warning-print-names.test.tsx:1` (measured). Missing: none required for do nothing. If the per-piece rebuild below is changed: a test that fixing notes are identical with and without the change. Regression acceptance: not applicable
- **11. Risks and limitations.** The one-slot memo would thrash if two callers passed different inputs; today `viewOf` has one caller and every caller passes the same store state, while the preview bypasses the memo (`src/store/useView.ts:211`), so this stays theoretical. One real cost: with a fastener edge distance set, `makeView` builds a model for every project piece (`src/store/useView.ts:150`) although the project model was built from the same pieces; the project model exposes panels per piece, not hardware per piece (`src/core/projectModel.ts:47`), so reuse needs a change to that derived shape (not the saved document). Cost not measured.
- **12. Estimated complexity.** none
- **13. Independently deployable.** not applicable
- **14. Rollback.** not applicable

**Verdict: do-nothing.** 212 lines, cyclomatic max 10, one job (ADR-004: one projection shared by every panel). It is the single place where results are derived, with 12 direct and 26 transitive production dependents that all want exactly that.

**Against doing nothing.** Chosen. The stored-versus-memo inconsistency stage 2 lists is a naming matter: the store keeps what edits need, this file keeps what only results need.

<a id="rc-15"></a>

### RC-15 — `src/core/design.ts`: a leaf for ids, a file for validation

Measured: `src/core/design.ts`: 1662 lines, cyclomatic max 156, cognitive max 193, longest function 332, fan-in 75, fan-out 9, churn 52, hotspot rank 4 (score 38168); dependents (production files): 75 direct and 219 transitive by value edges, 75 and 224 with type edges; 157 importing test files.

- **1. Current responsibilities.** Verified by reading and measured. Four concerns: identity and constants (`src/core/design.ts:28`, `src/core/design.ts:41`, `src/core/design.ts:63`, `src/core/design.ts:71`); product defaults and the built-in templates (`src/core/design.ts:125`, `src/core/design.ts:356`); operations on the space tree (`src/core/design.ts:519` to `src/core/design.ts:757`); validation of a stored document, the second half of the file (`src/core/design.ts:771` to the end, with `validateDesign` at `src/core/design.ts:1185`). 75 production files import it; 43 import `newId` and 18 import nothing else (symbols on the graph edges, counted in this batch).
- **2. Proposed responsibilities.** Step 1: `newId` (an 8-character id from the platform random source, `src/core/design.ts:28`) in a leaf file with no imports; the 18 files import it there. Step 2: the validation half in its own file beside `src/core/projectValidate.ts`. `design.ts` re-exports both, so no other import changes.
- **3. Source files and symbols.** Files: `src/core/design.ts`. Symbols: `newId`, `renew`, `SCHEMA_VERSION`, `upgradeDesign`, `validateDesign`, `validateSpace`, `templates`, `findInProduct`, `mapProductSpace`.
- **4. Dependencies that must move.** Step 1: `newId` (and `renew`, `src/core/design.ts:35`, only if it has no tree dependency; not checked). Step 2: lines from `src/core/design.ts:765` on: the limits, the field validators, `validateSpace` (`src/core/design.ts:1086`), `validateDesign`, `validateAssembly` (`src/core/design.ts:1519`), `validateFrame` (`src/core/design.ts:1560`).
- **5. Dependencies that must remain.** The tree operations (imported by the model cluster) and the defaults; `SCHEMA_VERSION` and `upgradeDesign` stay with the document, since ADR-011 ties them to the shape. The upward import of the catalog room list used by validation (`src/core/design.ts:21`, used at `src/core/design.ts:965`) moves with validation, which takes that dependency out of `design.ts`.
- **6. Proposed public interfaces.** Unchanged names; `design.ts` re-exports. New leaf module exports `newId`.
- **7. State ownership changes.** none. `newId` reads the platform random source and the clock (`src/core/design.ts:29` to `src/core/design.ts:31`); that impurity moves with it and becomes visible in one small file.
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** The re-exports in `design.ts`, kept as long as 157 test files import from it (measured).
- **10. Required tests.** Protecting today: 157 test files import the file (measured, `data/test-map.json`); validation rules are asserted one by one in feature tests; `tests/fuzz.test.ts:1` validates generated designs. Missing: The validation golden (a corpus of broken documents → the exact message list) and the upgrade matrix (one stored document per schema version → a committed result) of [testing-audit.md](testing-audit.md) section 6.5. Not found in the repo. Regression acceptance: The golden and the matrix are identical before and after; the 157 importing tests pass unchanged; a regenerated graph shows the 18 id-only files no longer reaching `src/core/catalog/types.ts` through `design.ts` (theoretical until run).
- **11. Risks and limitations.** The move must not change the order of validation messages (the golden pins it). The guard `tests/core-boundary.test.ts:323` lists the catalog import as an allowance and must be updated in the same change. A circular import between the new validation file and `design.ts` is possible if validation uses tree helpers; the cycle guard (`tests/core-boundary.test.ts:405`) would catch it.
- **12. Estimated complexity.** S for step 1, M for step 2 (judgement).
- **13. Independently deployable.** yes; the two steps are independent.
- **14. Rollback.** revert; documents and stored data are untouched.

**Verdict: reduces.** Step 1 is about fan-in, not cycles (the file is in no import cycle; AUD-035). It removes a real dependency: 18 files that need an id stop depending on a 1662-line file with churn 52 and, through it, on catalog module state. Step 2 takes the validator and its catalog import out of the file the generators import, which shrinks what the model cluster carries. `design.ts` has 219 transitive production dependents by value edges; neither step lowers that number, but both lower what those dependents pull in.

**Against doing nothing.** Weighed. Do nothing keeps a correct, well-tested file. The case against it is churn: the file is changed more than any core file except the barrel, and four unrelated reasons to change it share one history.

<a id="rc-16"></a>

### RC-16 — The three document validators as single functions

Measured: `src/core/projectValidate.ts`: 858 lines, cyclomatic max 380, cognitive max 470, longest function 620, fan-in 4, fan-out 16, churn 9, hotspot rank 20 (score 4914); dependents (production files): 4 direct and 141 transitive by value edges, 4 and 143 with type edges; 1 importing test files. `src/core/design.ts`: 1662 lines, cyclomatic max 156, cognitive max 193, longest function 332, fan-in 75, fan-out 9, churn 52, hotspot rank 4 (score 38168); dependents (production files): 75 direct and 219 transitive by value edges, 75 and 224 with type edges; 157 importing test files. `src/core/projectTemplate.ts`: 650 lines, cyclomatic max 156, cognitive max 192, longest function 217, fan-in 10, fan-out 12, churn 15, hotspot rank 21 (score 4845); dependents (production files): 7 direct and 135 transitive by value edges, 10 and 139 with type edges; 14 importing test files.

- **1. Current responsibilities.** Measured. `validateProject` (`src/core/projectValidate.ts:191`): 620 lines, cyclomatic 380, cognitive 470, the highest in the repository. `validateDesign` (`src/core/design.ts:1185`): 332 lines, cyclomatic 156. `validateProjectTemplate` (`src/core/projectTemplate.ts:434`): 217 lines, cyclomatic 156. Each checks every field of an untrusted document, for every schema version still readable, and returns messages (ADR-011: validate before load or import).
- **2. Proposed responsibilities.** One function per section of the document (items, room, run parts, variables, …), called in the present order by the same exported function.
- **3. Source files and symbols.** Files: `src/core/projectValidate.ts`, `src/core/design.ts`, `src/core/projectTemplate.ts`. Symbols: `validateProject`, `validateDesign`, `validateProjectTemplate`.
- **4. Dependencies that must move.** none between files; blocks become local functions.
- **5. Dependencies that must remain.** The exported names and signatures, the order of checks and of messages, every accepted old shape.
- **6. Proposed public interfaces.** unchanged
- **7. State ownership changes.** none
- **8. Side-effect migration.** none; the functions are pure.
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: `src/core/projectValidate.ts`: `tests/security-fixes.test.ts:1` is the one direct importer (measured); most tests reach it through the barrel. `src/core/projectTemplate.ts`: 14 test files. `src/core/design.ts`: see RC-15. Missing: A message golden per validator over a corpus of broken documents, and for projects one stored document per readable schema version. Not found in the repo ([testing-audit.md](testing-audit.md) section 6.5 covers designs only). Regression acceptance: Identical message lists, in order, for the whole corpus.
- **11. Risks and limitations.** A reordered check changes which message a user sees first; a narrowed check rejects a document an old version wrote (data loss on import by refusal). The cyclomatic number of a validator is mostly its field count: sectioning lowers the per-function maximum and leaves the sum (546 for `src/core/projectValidate.ts`, measured) as it is.
- **12. Estimated complexity.** M per validator (judgement), dominated by the corpus.
- **13. Independently deployable.** yes, one validator at a time.
- **14. Rollback.** revert

**Verdict: redistributes.** The decisions are the document fields; they neither shrink nor decouple when grouped. Fan-in of `src/core/projectValidate.ts` is 4 and its churn 9, so nothing waits on it. The golden corpus is the valuable part and is worth having with or without the sectioning.

**Against doing nothing.** Weighed, and preferred for `validateProject` and `validateProjectTemplate`: low churn, pure, read top to bottom. For `validateDesign` the move in RC-15 is the moment to section it, not before.

<a id="rc-17"></a>

### RC-17 — `src/core/cabinet.ts`: `buildCabinet` and its inner `visit`

Measured: `src/core/cabinet.ts`: 1585 lines, cyclomatic max 133, cognitive max 241, longest function 1225, fan-in 8, fan-out 4, churn 32, hotspot rank 7 (score 11200); dependents (production files): 5 direct and 201 transitive by value edges, 8 and 211 with type edges; 4 importing test files. `src/core/build.ts`: 276 lines, cyclomatic max 52, cognitive max 86, longest function 253, fan-in 20, fan-out 16, churn 20, not in the top 40 hotspots; dependents (production files): 20 direct and 198 transitive by value edges, 20 and 205 with type edges; 73 importing test files. `src/core/corner.ts`: 615 lines, cyclomatic max 36, cognitive max 51, longest function 271, fan-in 1, fan-out 5, churn 17, not in the top 40 hotspots; dependents (production files): 1 direct and 199 transitive by value edges, 1 and 206 with type edges; 0 importing test files.

- **1. Current responsibilities.** Verified by reading the structure, measured. `buildCabinet` (`src/core/cabinet.ts:264`) is one function of 1225 lines: carcass, plinth, back and fronts set-up to `src/core/cabinet.ts:609`, then the recursive `visit` (`src/core/cabinet.ts:610`, 839 lines, cyclomatic 133, cognitive 241) with one branch per space kind: empty (`src/core/cabinet.ts:814`), shelves (`src/core/cabinet.ts:840`), hanging (`src/core/cabinet.ts:891`), drawers (`src/core/cabinet.ts:909`, 417 lines) and split (`src/core/cabinet.ts:1326`), then pin rows and the shared side (`src/core/cabinet.ts:1449` to `src/core/cabinet.ts:1486`). Every branch writes panels and hardware through closures over one output object (`src/core/cabinet.ts:269`).
- **2. Proposed responsibilities.** The branches of `visit` as functions in the same file that take an explicit context object; first the drawers branch, when it is next changed. No new file and no new exported name.
- **3. Source files and symbols.** Files: `src/core/cabinet.ts`, `src/core/build.ts`, `src/core/corner.ts`, `src/core/desk.ts`. Symbols: `buildCabinet`, `visit`, `addPinRows`, `attachHandle`, `handleHardware`, `PartialModel`.
- **4. Dependencies that must move.** The drawers branch body; it uses 15 names of the enclosing function (`add`, `hw`, `err`, `warn`, `out`, `front`, `boxM`, `bottomM`, `frontZ`, `inset`, `edgePanels`, `handleHw`, `placeHandle`, `noFrontRoom`, `zoneOf`; counted with a regular-expression scan in this batch, so approximate), which become the context.
- **5. Dependencies that must remain.** The order in which panels and hardware are pushed, and every panel id: ids key saved overrides in the design document, and the cut list groups by order of appearance. The exported surface: `buildCabinet`, `PartialModel` (`src/core/cabinet.ts:72`), the defaults the UI imports (`src/ui/Inspector.tsx:28`, `src/ui/Editors.tsx:4`). ADR-007: other product families keep calling `buildCabinet` (`src/core/desk.ts:3`, `src/core/corner.ts:11`).
- **6. Proposed public interfaces.** unchanged: `buildCabinet(p, materials, opts): PartialModel`.
- **7. State ownership changes.** none; the function is pure.
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: `tests/fuzz.test.ts:1` (geometric invariants for random designs), `tests/constructions.test.ts:1`, `tests/diagnostic-golden.test.ts:1`, `tests/project-rows-golden.test.ts:1`; 73 test files import `src/core/build.ts` and reach it through `buildModel` (measured, `data/test-map.json`) ([testing-audit.md](testing-audit.md) section 5). Missing: The model golden: the full ordered panel list (id, role, label, box, material, bands) of every template, catalog variant and sample project (proposed, not built). Ids cannot be committed as the model gives them: a panel id is built from the id of its space (`src/core/cabinet.ts:310`) and space ids are random (`src/core/design.ts:28`). Proposed: normalise ids by order of appearance before writing and comparing, as `tests/panel-front-kind.test.ts:74` already does; the other options (a stub of `crypto.randomUUID`, committed fixture documents) are weighed in [testing-audit.md](testing-audit.md) section 6.6. The row golden groups equal parts and the fuzz test checks invariants, so a panel that moves but keeps its size is invisible today ([testing-audit.md](testing-audit.md) section 6.6). Not found in the repo. Regression acceptance: The model golden is byte-identical, and its determinism was checked first by running the test twice on the unchanged code, in two separate processes, the second time with the write switch off; `FUZZ_N=30000 pnpm exec vitest run tests/fuzz.test.ts` passes before and after; the diagnostics golden is identical.
- **11. Risks and limitations.** High for a one-step rewrite: integer millimetre arithmetic (ADR-003), id stability and push order are all implicit. A context object with 15 members is itself a sign that the branch is not independent. Fan-in looks small (8) but the transitive dependents by value edges are 201 production files, because `src/core/build.ts:3` imports it and almost everything imports the build.
- **12. Estimated complexity.** L for the whole function, M for the drawers branch alone (judgement).
- **13. Independently deployable.** yes, one branch per pull request, each behind the golden.
- **14. Rollback.** revert; no stored data changes if the golden held.

**Verdict: redistributes.** The geometry rules stay the same and stay coupled through the shared output and the opening context; extraction makes each branch readable and individually reviewable and lowers the per-function maximum, and does not remove a decision. It is still worth doing, because churn is 32 and every change is made inside one 1225-line closure, but it should be sold as readability and reviewability, not as decoupling.

**Against doing nothing.** Weighed. Do nothing was the stage 2 verdict before churn was recomputed; it remains the right verdict until the model golden exists. After that, branch-by-branch extraction at the next functional change is the lowest-risk path; a dedicated rewrite is not justified.

<a id="rc-18"></a>

### RC-18 — `src/core/room.ts`: types, geometry and checks

Measured: `src/core/room.ts`: 1089 lines, cyclomatic max 62, cognitive max 57, longest function 151, fan-in 43, fan-out 6, churn 22, hotspot rank 11 (score 8250); dependents (production files): 32 direct and 195 transitive by value edges, 43 and 207 with type edges; 30 importing test files.

- **1. Current responsibilities.** Verified by outline, measured. Room types and finishes (`src/core/room.ts:15` to `src/core/room.ts:166`), shape presets and size checks (`src/core/room.ts:188` to `src/core/room.ts:256`), wall and polygon geometry (`src/core/room.ts:295` to `src/core/room.ts:486`), the checks of pieces against the room (`src/core/room.ts:531`, `src/core/room.ts:724`, `src/core/room.ts:801`), editing helpers (`src/core/room.ts:864` to `src/core/room.ts:896`), validation of a stored room (`src/core/room.ts:938`) and display boxes (`src/core/room.ts:1046`). 43 production importers, 11 of them type-only; the most imported names are `Room` (31 files) and `wallLength` (15).
- **2. Proposed responsibilities.** Three files in dependency order: types, then geometry, then checks and validation; `room.ts` re-exports all three.
- **3. Source files and symbols.** Files: `src/core/room.ts`. Symbols: `Room`, `RoomFeature`, `WallFinish`, `Pt`, `wallLength`, `wallEnds`, `wallInward`, `shapeOutline`, `roomChecks`, `serviceChecks`, `outletDistanceChecks`, `validateRoom`, `roomDisplayBoxes`.
- **4. Dependencies that must move.** The type block first; geometry second.
- **5. Dependencies that must remain.** `room.ts` as the import path for the 43 importers and 30 importing test files (measured).
- **6. Proposed public interfaces.** unchanged names.
- **7. State ownership changes.** none
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** the re-exports.
- **10. Required tests.** Protecting today: 30 test files import it (measured), among them `tests/room.test.ts:1`, `tests/audit-room.test.ts:1`, `tests/room-walls.test.ts:1`, `tests/room-openings.test.ts:1`, `tests/diagnostic-golden.test.ts:1`. Missing: none for a move behind re-exports; the type checker and the existing tests prove it. Regression acceptance: All importing tests pass unchanged; the cycle guard passes.
- **11. Risks and limitations.** Low. `Room` is part of the project document; moving the type declaration does not change the shape, so no ADR, but the type files guard (`tests/core-boundary.test.ts:411`) may need the new file listed.
- **12. Estimated complexity.** S (judgement).
- **13. Independently deployable.** yes
- **14. Rollback.** revert

**Verdict: redistributes.** Type imports are erased, so the 11 type-only importers gain nothing at run time, and the 32 value importers mostly want the geometry, which still sits under the same re-export. The largest function is `roomChecks` (151 lines, `src/core/room.ts:531`) and the highest cyclomatic value, 62, is `validateRoom` (`src/core/room.ts:938`); a file split leaves both as they are. What a split buys is that a change to a check no longer shows as a change to the file that defines the document type.

**Against doing nothing.** Weighed, and close. Stage 2 moved this file from "do nothing" to "candidate" on churn 22; re-read here, the split is harmless and cheap but changes no dependency that matters while core stays one package. Do it only together with a decision to cut the room into a package.

<a id="rc-19"></a>

### RC-19 — `src/core/types.ts`: the type barrel

Measured: `src/core/types.ts`: 68 lines, cyclomatic max 1, cognitive max 0, longest function 0, fan-in 158, fan-out 6, churn 48, not in the top 40 hotspots; dependents (production files): 2 direct and 220 transitive by value edges, 158 and 269 with type edges; 100 importing test files. `src/core/designTypes.ts`: 183 lines, cyclomatic max 1, cognitive max 0, longest function 0, fan-in 2, fan-out 3, churn 1, not in the top 40 hotspots; dependents (production files): 1 direct and 221 transitive by value edges, 2 and 271 with type edges; 0 importing test files.

- **1. Current responsibilities.** Verified by reading. A 68-line re-export of six type files (`src/core/types.ts:7` to `src/core/types.ts:59`), plus one value (`src/core/types.ts:58`, defined at `src/core/designTypes.ts:59`). Fan-in 158, of which 2 are value imports (`src/core/catalog/index.ts:7`, `src/core/design.ts:22`).
- **2. Proposed responsibilities.** none
- **3. Source files and symbols.** Files: `src/core/types.ts`, `src/core/designTypes.ts`. Symbols: `Design`, `Mm`, `Material`, `Box`, `Diagnostic`, `Panel`, `FurnitureModel`, `KIT_EDITS`.
- **4. Dependencies that must move.** none
- **5. Dependencies that must remain.** everything
- **6. Proposed public interfaces.** unchanged
- **7. State ownership changes.** none
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: 100 test files import it (measured); `tests/core-boundary.test.ts:411` keeps the type files out of cycles. Missing: none Regression acceptance: not applicable
- **11. Risks and limitations.** Churn 48 is the churn of the document shape itself, each change under ADR-011; it is not a sign of a design problem in this file.
- **12. Estimated complexity.** none
- **13. Independently deployable.** not applicable
- **14. Rollback.** not applicable

**Verdict: do-nothing.** The split into six files is already done (ADR-306, comment at `src/core/types.ts:2`); the barrel is what lets files move without touching 158 importers. By value edges it has 2 direct dependents; the 220 transitive ones come through those two files, not through the types.

**Against doing nothing.** Chosen. One wrinkle is recorded and not worth a change by itself: a value constant exported from a file named for types.

<a id="rc-20"></a>

### RC-20 — Core value cycle (a): placement with shared and common panels

Measured: `src/core/projectPlace.ts`: 483 lines, cyclomatic max 22, cognitive max 36, longest function 114, fan-in 28, fan-out 12, churn 1, not in the top 40 hotspots; dependents (production files): 20 direct and 189 transitive by value edges, 28 and 198 with type edges; 0 importing test files. `src/core/common.ts`: 392 lines, cyclomatic max 54, cognitive max 96, longest function 149, fan-in 7, fan-out 5, churn 7, not in the top 40 hotspots; dependents (production files): 7 direct and 189 transitive by value edges, 7 and 198 with type edges; 2 importing test files. `src/core/shared.ts`: 305 lines, cyclomatic max 31, cognitive max 46, longest function 100, fan-in 7, fan-out 4, churn 6, not in the top 40 hotspots; dependents (production files): 7 direct and 189 transitive by value edges, 7 and 198 with type edges; 1 importing test files.

- **1. Current responsibilities.** Verified by reading the import lines and call sites. Placing a piece needs the design as changed by shared sides and common tops (`src/core/projectPlace.ts:18`, `src/core/projectPlace.ts:19`); the checks of shared and common panels place pieces to measure them (`src/core/common.ts:9` used at `src/core/common.ts:142`; `src/core/shared.ts:12` used at `src/core/shared.ts:147` and `src/core/shared.ts:287`).
- **2. Proposed responsibilities.** none. Breaking it would mean passing `placeItem` into the checks as a parameter, or a fourth file that owns both directions.
- **3. Source files and symbols.** Files: `src/core/projectPlace.ts`, `src/core/common.ts`, `src/core/shared.ts`. Symbols: `placeItem`, `commonDesign`, `commonTopRole`, `sharedDesign`, `withSharedPins`, `commonPanelCheck`.
- **4. Dependencies that must move.** none
- **5. Dependencies that must remain.** everything
- **6. Proposed public interfaces.** unchanged
- **7. State ownership changes.** none
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: The cycle group is pinned exactly by `tests/core-boundary.test.ts:405`; no test imports `src/core/projectPlace.ts` directly (measured), behaviour is tested through the barrel. Missing: none for do nothing. Regression acceptance: not applicable
- **11. Risks and limitations.** Module evaluation order matters only if a cycle member calls another at import time; none was found by reading the three import blocks (function declarations only). Theoretical.
- **12. Estimated complexity.** M if attempted (judgement).
- **13. Independently deployable.** not applicable
- **14. Rollback.** not applicable

**Verdict: do-nothing.** The two directions are one algorithm (place, then check what the placement shares). Injecting the function would replace a visible import with an invisible parameter, which is the kind of abstraction requirement 9 warns against.

**Against doing nothing.** Chosen. `docs/architecture.md:90` should say that these files are one unit, as the guard already does (`tests/core-boundary.test.ts:302`).

<a id="rc-21"></a>

### RC-21 — Core value cycle (b): move, selection, groups and connections

Measured: `src/core/projectMove.ts`: 452 lines, cyclomatic max 15, cognitive max 23, longest function 62, fan-in 21, fan-out 9, churn 1, not in the top 40 hotspots; dependents (production files): 21 direct and 186 transitive by value edges, 21 and 198 with type edges; 0 importing test files. `src/core/connections.ts`: 578 lines, cyclomatic max 24, cognitive max 40, longest function 52, fan-in 14, fan-out 10, churn 7, not in the top 40 hotspots; dependents (production files): 12 direct and 186 transitive by value edges, 14 and 198 with type edges; 5 importing test files. `src/core/groupMove.ts`: 114 lines, cyclomatic max 10, cognitive max 17, longest function 51, fan-in 4, fan-out 4, churn 5, not in the top 40 hotspots; dependents (production files): 4 direct and 186 transitive by value edges, 4 and 198 with type edges; 1 importing test files.

- **1. Current responsibilities.** Measured from the graph edges and verified at the cited lines. Removing a piece prunes its connections (`src/core/projectMove.ts:4`, used at `src/core/projectMove.ts:384`); connections need the move primitives and group carrying (`src/core/connections.ts:13` to `src/core/connections.ts:15`); selection actions call arrange (`src/core/selection.ts:7`, used at `src/core/selection.ts:328`), which calls the move primitives (`src/core/arrange.ts:9`). Five files, 14 edges inside the group.
- **2. Proposed responsibilities.** A partial untangling is possible: the leaf helpers every member takes from `projectMove.ts` (`pieceName`, `moveBlocked`, `resolvePlacements`, `quarterTurn`) could sit in a file below the other four, and the removal function that calls `pruneConnections` above them. That turns the five-file knot into layers.
- **3. Source files and symbols.** Files: `src/core/projectMove.ts`, `src/core/connections.ts`, `src/core/groupMove.ts`, `src/core/selection.ts`, `src/core/arrange.ts`. Symbols: `pruneConnections`, `moveBlocked`, `resolvePlacements`, `pieceName`, `carryGroups`, `groupOf`, `mirrorSet`, `withGroups`.
- **4. Dependencies that must move.** The removal function around `src/core/projectMove.ts:384`, or the leaf helpers; one or the other.
- **5. Dependencies that must remain.** The barrel exports (`src/core/project.ts:11`), so no importer outside the group changes.
- **6. Proposed public interfaces.** unchanged names.
- **7. State ownership changes.** none
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** the barrel.
- **10. Required tests.** Protecting today: `tests/core-boundary.test.ts:405` pins the group; behaviour through `tests/arrange.test.ts:1`, `tests/align.test.ts:1`, `tests/connections-typed.test.ts:1`. Missing: none for a move behind the barrel; the allowed-cycle list in the guard must be edited in the same change, since it matches groups exactly. Regression acceptance: The cycle guard lists a smaller group or none; all barrel-importing tests pass unchanged.
- **11. Risks and limitations.** The second cut point (`src/core/selection.ts:7` → arrange → groupMove → selection) is a real mutual dependency between selection actions and group moves; moving one function leaves a three-file cycle. Simulated in review pass 3 (`python3 -I tools/architecture-audit/closure.py --scc`, last block): without the edge from `projectMove.ts` to `connections.ts`, the value cycle of five becomes one of three (`arrange`, `groupMove`, `selection`); the guard's 16-file group does not change, because the type edges still join it. No code was changed (theoretical).
- **12. Estimated complexity.** M (judgement).
- **13. Independently deployable.** yes
- **14. Rollback.** revert

**Verdict: do-nothing.** The change would reduce: the simulation shows the five-file value cycle becoming a three-file one. It is still not recommended, and `do-nothing` is the recommendation, not a claim that nothing would get smaller. A cycle cut is recommended here only when three things hold: (1) its effect on the graph was computed; (2) it moves declarations or stateless helpers only, at cost S; (3) it serves a rule or a precondition that is written down. RC-23 and RC-22 meet all three (see there). RC-21 meets the first only: the cut moves the function that removes a piece (cost M), its second cut point was not tried, and no rule asks for it: the group is hidden behind the barrel, no consumer needs one member without the others (21 production files import `projectMove.ts`, all inside features that move pieces), and AD-04 notes that an internal cycle would not block a package cut.

**Against doing nothing.** Chosen, conditionally: revisit only if the project cluster is to become a workspace package, where an internal cycle still would not block the cut.

<a id="rc-22"></a>

### RC-22 — Core value cycle (c): the project model, runs, worktops and variables

Measured: `src/core/projectModel.ts`: 672 lines, cyclomatic max 54, cognitive max 83, longest function 370, fan-in 17, fan-out 23, churn 1, not in the top 40 hotspots; dependents (production files): 13 direct and 166 transitive by value edges, 17 and 198 with type edges; 0 importing test files. `src/core/projectProfiles.ts`: 535 lines, cyclomatic max 18, cognitive max 34, longest function 133, fan-in 7, fan-out 20, churn 6, not in the top 40 hotspots; dependents (production files): 7 direct and 166 transitive by value edges, 7 and 198 with type edges; 0 importing test files. `src/core/projectRuns.ts`: 657 lines, cyclomatic max 17, cognitive max 35, longest function 52, fan-in 7, fan-out 10, churn 1, not in the top 40 hotspots; dependents (production files): 7 direct and 166 transitive by value edges, 7 and 198 with type edges; 0 importing test files.

- **1. Current responsibilities.** Measured from the graph edges and verified at the cited lines. The model builder imports the four others (`src/core/projectModel.ts:2`, `src/core/projectModel.ts:3`, `src/core/projectModel.ts:9`, `src/core/projectModel.ts:23`). Three back edges close the cycle: `materialKey`, a string function of a material (`src/core/projectModel.ts:39`), imported by `src/core/projectWorktops.ts:32`; `requestName`, a label function (`src/core/projectWorktops.ts:645`), imported by `src/core/variables.ts:22`; and the three output functions that live in the profiles file and call the builder (`src/core/projectProfiles.ts:354`, `src/core/projectProfiles.ts:504`, `src/core/projectProfiles.ts:519`, import at `src/core/projectProfiles.ts:27`).
- **2. Proposed responsibilities.** `materialKey` beside the material helpers; `requestName` beside the run request type; the three output functions (with their helper `piecesOf`, `src/core/projectProfiles.ts:492`) in a project output file above the builder. Effect, computed with `python3 -I tools/architecture-audit/closure.py --scc` (edges changed, no code changed; theoretical): by value edges the five-file cycle becomes a three-file cycle of runs, worktops and profiles, with or without RC-23. Under the guard's rule, which also counts type edges, the result depends on RC-23: after RC-23 the groups are 5, 3 and 3 and both the builder and `variables.ts` are in none; without RC-23 the groups are 12 and 3, the builder is out and `variables.ts` stays in the group of 12 through its type edges with the document file.
- **3. Source files and symbols.** Files: `src/core/projectModel.ts`, `src/core/projectProfiles.ts`, `src/core/projectRuns.ts`, `src/core/projectWorktops.ts`, `src/core/variables.ts`. Symbols: `buildProjectModel`, `materialKey`, `runMaterial`, `requestName`, `projectCutlist`, `projectHardware`, `projectNestingJobs`, `variableDiagnostics`.
- **4. Dependencies that must move.** Five functions (and `runMaterial` if only the output functions use it in that file: its uses at `src/core/projectProfiles.ts:372` are inside the first output function).
- **5. Dependencies that must remain.** `buildProjectModel` and its signature; the barrel exports; the remaining mutual imports between runs, worktops and profiles (`src/core/projectRuns.ts:2`, `src/core/projectRuns.ts:3`, `src/core/projectWorktops.ts:4`, `src/core/projectWorktops.ts:15`).
- **6. Proposed public interfaces.** unchanged names through the barrel.
- **7. State ownership changes.** none
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** the barrel; files that import `materialKey` from the builder directly (nine, per [modules/core.md](modules/core.md)) change one import line or use a re-export.
- **10. Required tests.** Protecting today: `tests/core-boundary.test.ts:405`; `tests/project-rows-golden.test.ts:1` pins the project cut list and hardware; `src/core/projectModel.ts` has no direct test importer (measured). Missing: none for moves behind the barrel. Regression acceptance: After RC-23: the cycle guard is edited to the groups of 5, 3 and 3 and passes; the row golden is identical.
- **11. Risks and limitations.** The effect was computed from the edge list, not by running the guard on changed code (theoretical). The simulation assumes that the whole import of the builder leaves the profiles file; that holds if `piecesOf` moves with the output functions, since every use of that import is at or after `src/core/projectProfiles.ts:354` (read in review pass 3). `src/core/projectModel.ts` and `src/core/projectRuns.ts` have churn 1 because they were split out recently: the cluster is still settling.
- **12. Estimated complexity.** S to M (judgement).
- **13. Independently deployable.** no: after RC-23. Alone it changes the value cycle as described, but the guard's allowed group would have to be rewritten as groups of 12 and 3, with `variables.ts` still inside; with RC-23 first, each change shrinks the group cleanly.
- **14. Rollback.** revert

**Verdict: reduces.** It meets the three conditions for a recommended cycle cut (stated under RC-21): the effect was computed; it moves two stateless helpers and three output functions, cost S to M; and it serves written rules: a general helper should not sit in a specific file, and "output is a projection of the model" (ADR-004) becomes the import direction. Edges are removed without a parameter or a callback taking their place. The remaining three-file cycle is mutual recursion and is left alone. This is a structural gain only; no consumer observes it at run time.

**Against doing nothing.** Weighed. Acceptable while the 16 files are treated as one module, which is the repository's stated position. The moves are cheap, so the question is only priority: low.

<a id="rc-23"></a>

### RC-23 — `src/core/projectDoc.ts`: the type-only join of the 16-file component

Measured: `src/core/projectDoc.ts`: 510 lines, cyclomatic max 5, cognitive max 4, longest function 13, fan-in 51, fan-out 10, churn 1, not in the top 40 hotspots; dependents (production files): 23 direct and 192 transitive by value edges, 51 and 198 with type edges; 0 importing test files. `src/core/connections.ts`: 578 lines, cyclomatic max 24, cognitive max 40, longest function 52, fan-in 14, fan-out 10, churn 7, not in the top 40 hotspots; dependents (production files): 12 direct and 186 transitive by value edges, 14 and 198 with type edges; 5 importing test files. `src/core/variables.ts`: 522 lines, cyclomatic max 26, cognitive max 35, longest function 111, fan-in 11, fan-out 8, churn 16, hotspot rank 31 (score 3136); dependents (production files): 10 direct and 166 transitive by value edges, 11 and 198 with type edges; 13 importing test files.

- **1. Current responsibilities.** Measured and verified by reading. With type-only edges counted, the three value cycles join into one component of 16 files (`cyclesWithTypes` in `data/dependency-graph.json`). The project document file is in it through exactly two outgoing edges, both type-only: `Binding` and `ProjectVariable` from the variables file (`src/core/projectDoc.ts:9`) and `Connection` from the connections file (`src/core/projectDoc.ts:11`). 24 edges from the other members point at it.
- **2. Proposed responsibilities.** The document file imports the two variable types from the file that defines them (`src/core/variableCore.ts:22`, per [modules/core.md](modules/core.md)), and the `Connection` interface (`src/core/connections.ts:24`) is declared beside the document, re-exported from the connections file.
- **3. Source files and symbols.** Files: `src/core/projectDoc.ts`, `src/core/connections.ts`, `src/core/variables.ts`, `src/core/variableCore.ts`. Symbols: `Project`, `ProjectItem`, `Connection`, `Binding`, `ProjectVariable`.
- **4. Dependencies that must move.** One interface declaration and its `ConnectionKind` alias (`src/core/connections.ts:22`); one import specifier.
- **5. Dependencies that must remain.** The shape of `Connection` (it is part of the saved project document: no field changes, so no ADR and no `schemaVersion` change).
- **6. Proposed public interfaces.** unchanged names; `connections.ts` re-exports the type.
- **7. State ownership changes.** none
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** the re-export from `connections.ts`.
- **10. Required tests.** Protecting today: `tests/core-boundary.test.ts:411` (the document types are in no import cycle) and `tests/core-boundary.test.ts:405`. Missing: none; types only. The guard for type files could add `projectDoc` to its list once it is a leaf. Regression acceptance: `pnpm typecheck` passes; a regenerated graph shows the 16-file group gone and three groups of 5, 5 and 3 files in its place, the document file, `compat.ts` and `sizeLock.ts` in none (computed with `python3 -I tools/architecture-audit/closure.py --scc`; theoretical until the guard runs on changed code). The guard's allow-list is edited to those three groups in the same change.
- **11. Risks and limitations.** `src/core/variableCore.ts` must not import the document file by value, or the edge only moves (not checked beyond the graph: the file is not in the 16-file component today, which suggests it does not).
- **12. Estimated complexity.** S (judgement).
- **13. Independently deployable.** yes
- **14. Rollback.** revert

**Verdict: reduces.** It meets the three conditions for a recommended cycle cut (stated under RC-21): the effect was computed (the 16-file group falls apart into the three value cycles, 13 files); it moves one interface and one import specifier, cost S; and it serves written rules: the guard already demands that document types are in no cycle for the other type files (`tests/core-boundary.test.ts:411`), and AD-04 names it as the precondition of any model or project package. The document type is the most imported file of the cluster; as a leaf, "depends on the project shape" stops implying "depends on the move, placement and model code". No run-time behaviour is involved.

**Against doing nothing.** Weighed. No run-time cost today; the gain is structural only, as for RC-22. It is listed because it is the cheapest change with the widest effect on the graph.

<a id="rc-24"></a>

### RC-24 — `src/viewer/ViewerScene.tsx`: the 3D scene file

Measured: `src/viewer/ViewerScene.tsx`: 2009 lines, cyclomatic max 31, cognitive max 35, longest function 314, fan-in 1, fan-out 36, churn 17, hotspot rank 8 (score 9418); dependents (production files): 1 direct and 7 transitive by value edges, 1 and 7 with type edges; 0 importing test files. `src/viewer/Viewer3D.tsx`: 610 lines, cyclomatic max 122, cognitive max 71, longest function 522, fan-in 2, fan-out 23, churn 70, hotspot rank 5 (score 16380); dependents (production files): 2 direct and 6 transitive by value edges, 2 and 6 with type edges; 0 importing test files.

- **1. Current responsibilities.** Verified by outline and by reading `Panels`. About forty scene components in one module: lights and stage (`src/viewer/ViewerScene.tsx:512` to `src/viewer/ViewerScene.tsx:611`), display models and their resize handles (`src/viewer/ViewerScene.tsx:644`, `src/viewer/ViewerScene.tsx:789`), the height handle (`src/viewer/ViewerScene.tsx:825`), room walls with pictures (`src/viewer/ViewerScene.tsx:954` to `src/viewer/ViewerScene.tsx:1260`), camera fit (`src/viewer/ViewerScene.tsx:1307`), and `Panels` (`src/viewer/ViewerScene.tsx:1413`, 314 lines), which maps built panels to meshes, decides selection and fade looks, and wires taps and drags to the store (`src/viewer/ViewerScene.tsx:1583` to `src/viewer/ViewerScene.tsx:1595`). Project panel ids are taken apart with a string split in four places (for example `src/viewer/ViewerScene.tsx:1591`).
- **2. Proposed responsibilities.** none now. The useful first step, if ever taken, is not a file split: the pure part of `Panels` ("built panels + selection state → a list of mesh descriptions") as a function that vitest can check.
- **3. Source files and symbols.** Files: `src/viewer/ViewerScene.tsx`, `src/viewer/Viewer3D.tsx`. Symbols: `Panels`, `RoomWalls`, `ModelItems`, `ResizeHandles`, `HeightHandle`, `ThreeMore`, `Fit`, `SelectionOutline`, `MoveGhost`.
- **4. Dependencies that must move.** not applicable now
- **5. Dependencies that must remain.** everything; the lazy boundary (ADR-014) and the rule that the viewer selects and edits only through the listed exceptions.
- **6. Proposed public interfaces.** unchanged
- **7. State ownership changes.** none
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: No test imports the file (measured). Pure neighbours: `tests/orbiting.test.ts:1`, `tests/drag-glue.test.tsx:1`, `tests/viewer-resources.test.ts:1`, `tests/drag3d.test.ts:1`, `tests/model-move-3d.test.ts:1`. Missing: Everything about what the scene draws: no WebGL in jsdom (`tests/find-it/setup.tsx:66`) and no react-three test renderer installed. The pins are the on-demand browser scripts, run before and after and compared; whether they pass at this commit was not verified (no browser run in this audit). Regression acceptance: not applicable (no change proposed).
- **11. Risks and limitations.** Any change is invisible to CI. Module-level state is shared with the drag modules (`src/viewer/pieceDrag.ts:27`, `src/viewer/renderBridge.ts:11`), so file boundaries inside the viewer do not bound behaviour.
- **12. Estimated complexity.** L if attempted (judgement).
- **13. Independently deployable.** not applicable
- **14. Rollback.** not applicable

**Verdict: do-nothing.** Fan-in 1, churn 17, 7 transitive production dependents: the file is isolated behind the lazy viewer and changes less often than the editor files. A split by component would redistribute 2009 lines with no proof of equivalence available in CI.

**Against doing nothing.** Chosen. The item to carry forward is the missing proof, not the size: a browser gate for the viewer comes before any viewer refactoring.

<a id="rc-25"></a>

### RC-25 — `src/viewer/Viewer3D.tsx`: the canvas host

Measured: `src/viewer/Viewer3D.tsx`: 610 lines, cyclomatic max 122, cognitive max 71, longest function 522, fan-in 2, fan-out 23, churn 70, hotspot rank 5 (score 16380); dependents (production files): 2 direct and 6 transitive by value edges, 2 and 6 with type edges; 0 importing test files.

- **1. Current responsibilities.** Measured; the head of the component was read. One 522-line component (`src/viewer/Viewer3D.tsx:87`, cyclomatic 122, cognitive 71) that reads the shared view, theme and look (`src/viewer/Viewer3D.tsx:88` to `src/viewer/Viewer3D.tsx:96`), owns a window key listener (`src/viewer/Viewer3D.tsx:251`), mounts the canvas (`src/viewer/Viewer3D.tsx:271`) and composes the scene components; the file ends by re-exporting the whole scene module (`src/viewer/Viewer3D.tsx:610`). Churn 70, rank 5 among the hotspots.
- **2. Proposed responsibilities.** none now. Candidates inside it, by reading the counts only: the tool and overlay markup around the canvas apart from the scene composition inside it.
- **3. Source files and symbols.** Files: `src/viewer/Viewer3D.tsx`. Symbols: `Viewer3D`.
- **4. Dependencies that must move.** not applicable now
- **5. Dependencies that must remain.** The default export (the lazy slot imports it), the canvas mount rule.
- **6. Proposed public interfaces.** unchanged: `Viewer3D({ countCard, moveTo, countDock })`.
- **7. State ownership changes.** none
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: None: the component is replaced by a stub in every app-level jsdom test (`tests/find-it/setup.tsx:29`). Missing: As RC-24: browser scripts only. Regression acceptance: not applicable
- **11. Risks and limitations.** The cyclomatic number is high for a component with nesting 0 (measured): it is mostly conditional rendering, one decision per prop or flag. Splitting conditional markup into child components lowers the number and leaves the conditions.
- **12. Estimated complexity.** M if attempted (judgement).
- **13. Independently deployable.** not applicable
- **14. Rollback.** not applicable

**Verdict: not evaluated (body not read); recorded as `do-nothing` in the JSON, which has no fourth value.** Not evaluated (body not read): only the head of the component and its measured numbers were looked at, so no verdict on a split is given. The JSON value `do-nothing` means "no change is proposed now", not "judged and found fine". What is known: its churn is the strongest argument for a split in the viewer, and the absence of any test, even a stubbed one, is the argument against doing one now.

**Against doing nothing.** Not weighed as a verdict. No change is proposed before the viewer has a gate; this is the candidate most likely to get a real verdict once RC-24's precondition is met and the body is read.

<a id="rc-26"></a>

### RC-26 — The viewer drag hooks

Measured: `src/viewer/pieceDrag.ts`: 292 lines, cyclomatic max 14, cognitive max 13, longest function 213, fan-in 10, fan-out 6, churn 9, not in the top 40 hotspots; dependents (production files): 10 direct and 19 transitive by value edges, 10 and 19 with type edges; 0 importing test files. `src/viewer/wallDrag.ts`: 170 lines, cyclomatic max 9, cognitive max 14, longest function 136, fan-in 2, fan-out 5, churn 1, not in the top 40 hotspots; dependents (production files): 2 direct and 8 transitive by value edges, 2 and 8 with type edges; 0 importing test files. `src/viewer/wallPictureDrag.ts`: 209 lines, cyclomatic max 12, cognitive max 13, longest function 135, fan-in 3, fan-out 5, churn 3, not in the top 40 hotspots; dependents (production files): 3 direct and 9 transitive by value edges, 3 and 9 with type edges; 0 importing test files.

- **1. Current responsibilities.** From [code-bloat-audit.md](code-bloat-audit.md) BLOAT-020 and BLOAT-040, with the listener lines checked here. Four hooks, each a pointer state machine with window listeners registered for the length of a drag (`src/viewer/pieceDrag.ts:270`, `src/viewer/wallDrag.ts:156`, `src/viewer/wallPictureDrag.ts:195`, `src/viewer/axisDrag.ts:117`); `usePieceDrag` is 213 lines (`src/viewer/pieceDrag.ts:80`). The wall drag and the wall-picture drag share about 31 lines of pointer plumbing.
- **2. Proposed responsibilities.** none. A shared "pointer drag session" helper would merge the plumbing of the two wall hooks.
- **3. Source files and symbols.** Files: `src/viewer/pieceDrag.ts`, `src/viewer/wallDrag.ts`, `src/viewer/wallPictureDrag.ts`, `src/viewer/axisDrag.ts`. Symbols: `usePieceDrag`, `useWallDrag`, `usePictureDrag`, `useAxisDrag`.
- **4. Dependencies that must move.** not applicable now
- **5. Dependencies that must remain.** everything
- **6. Proposed public interfaces.** unchanged
- **7. State ownership changes.** Module-level drag state stays (`src/viewer/pieceDrag.ts:27`, `src/viewer/pieceDrag.ts:43`).
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: Pure parts: `tests/drag-glue.test.tsx:1`, `tests/drag3d.test.ts:1`, `tests/model-move-3d.test.ts:1`. Missing: A drag in WebGL cannot run in jsdom; proof needs the browser drag scripts (not run). Regression acceptance: not applicable
- **11. Risks and limitations.** A merged helper for two of four hooks adds a fifth thing to understand to save 31 lines.
- **12. Estimated complexity.** S if attempted (judgement).
- **13. Independently deployable.** not applicable
- **14. Rollback.** not applicable

**Verdict: do-nothing.** The measured duplication is 31 lines; the cyclomatic maxima are 14, 9 and 12; an earlier audit already merged two of the family into `axisDrag`. The remaining size is the gesture itself.

**Against doing nothing.** Chosen.

<a id="rc-27"></a>

### RC-27 — Two New-piece wizards behind a device flag

Measured: `src/ui/Wizard.tsx`: 389 lines, cyclomatic max 35, cognitive max 27, longest function 276, fan-in 1, fan-out 13, churn 32, hotspot rank 27 (score 3520); dependents (production files): 1 direct and 2 transitive by value edges, 1 and 2 with type edges; 0 importing test files. `src/ui/WizardForm.tsx`: 421 lines, cyclomatic max 27, cognitive max 27, longest function 371, fan-in 1, fan-out 9, churn 1, not in the top 40 hotspots; dependents (production files): 1 direct and 3 transitive by value edges, 1 and 3 with type edges; 0 importing test files. `src/ui/wizardParts.tsx`: 769 lines, cyclomatic max 30, cognitive max 36, longest function 236, fan-in 2, fan-out 17, churn 1, not in the top 40 hotspots; dependents (production files): 2 direct and 4 transitive by value edges, 2 and 4 with type edges; 0 importing test files.

- **1. Current responsibilities.** Verified at the switch; the duplication is from [code-bloat-audit.md](code-bloat-audit.md) BLOAT-010 and BLOAT-014. A device flag chooses between two bodies for the same dialog (`src/ui/Wizard.tsx:66`, `src/ui/Wizard.tsx:67`); the two repeat state, effects and alerts (for example the per-step error test at `src/ui/Wizard.tsx:156` and `src/ui/WizardForm.tsx:69`). The shared part also sets core module state from the UI during render (`src/ui/wizardParts.tsx:702`, `src/ui/wizardParts.tsx:705`).
- **2. Proposed responsibilities.** One wizard: the variant the user keeps. The other body and the flag are deleted with their translations (translation rule).
- **3. Source files and symbols.** Files: `src/ui/Wizard.tsx`, `src/ui/WizardForm.tsx`, `src/ui/wizardParts.tsx`, `src/store/useNewWizard.ts`. Symbols: `Wizard`, `WizardForm`, `useNewWizard`.
- **4. Dependencies that must move.** none; a deletion.
- **5. Dependencies that must remain.** The close guard, draft and commit logic in the host (`src/ui/Wizard.tsx:68`); the wizard engine in core.
- **6. Proposed public interfaces.** The dialog host keeps its props.
- **7. State ownership changes.** The device flag (a localStorage key) is no longer read; the stored value is left in place and ignored (nothing is deleted from the device).
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: No test imports either file directly (measured); the engine is tested in core; BLOAT-013 notes that acceptance tests default to the non-default side of the flags. Missing: A find-it test of the kept variant at the app default, before the other is deleted. Not verified which side the existing tests cover (not read in this batch). Regression acceptance: The kept variant's find-it tests pass at the default; no key of the deleted variant remains in the Russian tables (`pnpm typecheck` fails on a missing entry, and a leftover is caught by the dead-code guard only if it is an export).
- **11. Risks and limitations.** This is a product decision, not an engineering one: which wizard stays is the user's to say. Until then nothing can be removed.
- **12. Estimated complexity.** S after the decision (judgement).
- **13. Independently deployable.** yes
- **14. Rollback.** revert

**Verdict: reduces.** Removal is the only change in this list that deletes whole components: 389 or 421 lines (measured file sizes) and one flag. No split of either file would achieve as much.

**Against doing nothing.** Weighed. Correct until the user decides; listed so the roadmap puts the decision before any work on either file.

<a id="rc-28"></a>

### RC-28 — `src/persist/db.ts`: versions, tables and row functions

Measured: `src/persist/db.ts`: 856 lines, cyclomatic max 5, cognitive max 4, longest function 153, fan-in 10, fan-out 16, churn 35, hotspot rank 17 (score 5950); dependents (production files): 10 direct and 88 transitive by value edges, 10 and 89 with type edges; 70 importing test files. `src/persist/events.ts`: 44 lines, cyclomatic max 3, cognitive max 3, longest function 15, fan-in 5, fan-out 0, churn 3, not in the top 40 hotspots; dependents (production files): 5 direct and 89 transitive by value edges, 5 and 90 with type edges; 3 importing test files. `src/store/libraryStore.ts`: 159 lines, cyclomatic max 1, cognitive max 0, longest function 2, fan-in 29, fan-out 10, churn 6, not in the top 40 hotspots; dependents (production files): 28 direct and 64 transitive by value edges, 29 and 65 with type edges; 3 importing test files.

- **1. Current responsibilities.** Verified at the cited lines; the rest from [modules/persist-online.md](modules/persist-online.md). One file holds 13 schema versions (`src/persist/db.ts:111` to `src/persist/db.ts:242`), the database instance created at import (`src/persist/db.ts:267`), every row function, and the emit of the saved-change bus (`src/persist/db.ts:277`).
- **2. Proposed responsibilities.** none
- **3. Source files and symbols.** Files: `src/persist/db.ts`, `src/persist/events.ts`, `src/store/libraryStore.ts`. Symbols: `db`, `FurnitureDb`, `emitSavedChange`.
- **4. Dependencies that must move.** none
- **5. Dependencies that must remain.** Every version block exactly as shipped (ADR-012).
- **6. Proposed public interfaces.** unchanged
- **7. State ownership changes.** none
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: 70 test files import it (measured); `tests/layering.test.ts:1` restricts who may. Missing: none for do nothing. Regression acceptance: not applicable
- **11. Risks and limitations.** A split of the version chain from the row functions is mechanically easy and gains nothing a reader of storage code wants: versions and the functions that read their rows are read together.
- **12. Estimated complexity.** none
- **13. Independently deployable.** not applicable
- **14. Rollback.** not applicable

**Verdict: do-nothing.** Cyclomatic max 5 (measured); the length is the schema history, which may not be edited. 10 production files import it directly, all through the allowed paths.

**Against doing nothing.** Chosen.

<a id="rc-29"></a>

### RC-29 — Eleven large single-purpose files with few importers (not evaluated)

Measured: `src/core/roomfill.ts`: 1310 lines, cyclomatic max 37, cognitive max 66, longest function 212, fan-in 3, fan-out 14, churn 22, hotspot rank 10 (score 8470); dependents (production files): 3 direct and 45 transitive by value edges, 3 and 45 with type edges; 4 importing test files. `src/core/wallfill.ts`: 1090 lines, cyclomatic max 53, cognitive max 88, longest function 229, fan-in 5, fan-out 12, churn 22, hotspot rank 14 (score 7590); dependents (production files): 4 direct and 46 transitive by value edges, 5 and 47 with type edges; 2 importing test files. `src/core/assembly.ts`: 1165 lines, cyclomatic max 68, cognitive max 116, longest function 174, fan-in 1, fan-out 14, churn 13, hotspot rank 18 (score 5213); dependents (production files): 1 direct and 6 transitive by value edges, 1 and 6 with type edges; 4 importing test files.

- **1. Current responsibilities.** Measured; bodies not read in full in this batch (stage 2 read them: [modules/core.md](modules/core.md), [modules/ui.md](modules/ui.md), [modules/viewer.md](modules/viewer.md)). Each file meets a size or complexity threshold and does one job: room and wall fill search, assembly steps, the frame generator, the floor footprint, the move planner, the model dispatch (`src/core/build.ts:22`), the project model builder (`src/core/projectModel.ts:72`), the run requests panel, the material dialog, AR.
- **2. Proposed responsibilities.** none
- **3. Source files and symbols.** Files: `src/core/roomfill.ts`, `src/core/wallfill.ts`, `src/core/assembly.ts`, `src/core/frame.ts`, `src/core/roomFloor.ts`, `src/core/moveTo.ts`, `src/core/build.ts`, `src/core/projectModel.ts`, `src/ui/RunRequests.tsx`, `src/ui/MaterialDialog.tsx`, `src/viewer/AR.tsx`. Symbols: `roomProject`, `suggestMixes`, `stepInstruction`, `buildFrame`, `footprintFromFloor`, `plan`, `buildModel`, `buildProjectModel`, `MaterialFields`.
- **4. Dependencies that must move.** none
- **5. Dependencies that must remain.** everything
- **6. Proposed public interfaces.** unchanged
- **7. State ownership changes.** none
- **8. Side-effect migration.** none
- **9. Compatibility adapters.** none
- **10. Required tests.** Protecting today: `src/core/roomfill.ts`: `tests/roomfill.test.ts:1`, `tests/room-presets.test.ts:1`, `tests/fuzz.test.ts:1`; `src/core/wallfill.ts`: `tests/wallfill.test.ts:1`; `src/core/build.ts`: 73 test files (measured); `src/core/projectModel.ts`: through the barrel only. Missing: none for do nothing. Regression acceptance: not applicable
- **11. Risks and limitations.** `src/core/build.ts` is different in kind from the rest: 198 production files depend on it transitively by value edges. Its one function is the dispatch every view projects from (ADR-004), which is a reason to leave it whole, not to split it.
- **12. Estimated complexity.** none
- **13. Independently deployable.** not applicable
- **14. Rollback.** not applicable

**Verdict: not evaluated (body not read); recorded as `do-nothing` in the JSON, which has no fourth value.** Not evaluated (bodies not read): this row is a list of files that met a size or complexity threshold and were not read in this batch, not a judgement of them, and it is kept as one row for that reason. The JSON value `do-nothing` means "no change is proposed now". What is measured: fan-in is 1 to 5 for all but the two builders, and none is in a cycle of its own making. Low fan-in does not show that a file is fine inside (RC-17 looks at `src/core/cabinet.ts`, fan-in 8, for what is inside it); it only says who pays for its size. Churn is above the third quartile for several (22 for the two fill files), which makes them the first to read.

**Against doing nothing.** Not weighed file by file. Stage 2 read these files and proposed no split after its churn revision ([modules/core.md](modules/core.md)); this batch did not repeat that reading.

## Coupling kinds

The kinds of requirement 5 that stage 1 did not measure. Each has cited evidence from the code, or "not found in the
repo". Everything here was verified by reading the cited lines in this batch unless a source document is named.

### Cross-feature dependencies

The repository has layers and no feature boundaries ([architecture-current.md](architecture-current.md) section 3):
features are groups of file names inside `src/ui` and `src/core`. Dependencies that cross those groups, found in the
files read for the candidates:

| From | To | Evidence | Kind |
| ---- | -- | -------- | ---- |
| Piece editor | Canvas editor | `src/ui/Inspector.tsx:39` imports `openLens` | static, value |
| Project panel | Piece editor | `src/ui/Project.tsx:69` imports `InsideEditor` | static, value |
| Editor shell | Piece editor and project panel | `src/ui/shell/EditorWork.tsx:29`, `src/ui/shell/EditorWork.tsx:32` | static, value |
| Keyboard shortcuts | Project panel | `src/ui/shell/useEditorShortcuts.ts:5` imports `askRemove` | static, value |
| Piece list | Project panel | `src/ui/PieceList.tsx:5` imports `AddPieceList` | static, value |
| Project panel | Room drawings | `src/ui/Project.tsx:2247` re-exports the whole drawings module | static, barrel |
| Project panel | Persistence (room scan) | `src/ui/Project.tsx:1838` | dynamic |
| Piece editor, field editors | Cabinet generator | `src/ui/Inspector.tsx:28`, `src/ui/Editors.tsx:4` import defaults from the generator file | static, value |
| 3D view | Editor UI state | `src/viewer/ViewerScene.tsx:1593` reads `useUi.getState().enteredId` | run-time store read |
| Design document | Catalog | `src/core/design.ts:21` imports the room list, used at `src/core/design.ts:965` | static, value, upward inside core |
| Account button | Account dialog | `src/ui/Account.tsx:208` (dynamic) and back at `src/ui/AccountDialog.tsx:25` (static) | cycle through a lazy import |
| About 19 UI files | New dialog file | they import `Dialog` through the re-export at `src/ui/Dialogs.tsx:44` (RC-06) | static, accidental |

Stage 1 counts eight mutual feature pairs, among them editor and project, project and room, editor and elevation
([architecture-current.md](architecture-current.md) section 3; not recomputed here). A feature-level allow-list or an
enforced public surface per feature: not found in the repo (only the workspace packages have one,
`tests/core-boundary.test.ts:42`).

### Dependency-inversion violations

A dependency-inversion violation is counted here when a lower or more general module depends on a detail of a higher
or more specific one. A port or interface type that persistence or the 3D view implements: not found in the repo;
modules are imported as concrete files throughout, which for a single offline storage backend is a choice and not by
itself a defect.

| Lower or general module | Depends on | Evidence | Consequence |
| ----------------------- | ---------- | -------- | ----------- |
| Core wizard engine | A value the UI sets during render | read from module state `src/core/wizard/steps.ts:145`; written at `src/ui/wizardParts.tsx:705` inside a `useMemo` (`src/ui/wizardParts.tsx:702`) | A core function answers by caller history; core is not pure there |
| Core catalog | A device setting the UI sets at import | `src/core/catalog/types.ts:141`, written at `src/ui/Catalog.tsx:46` | The same; and the value is right only after that UI module was imported |
| Generic dialog shell | The editor page's DOM | `src/ui/Dialog.tsx:37` looks up `#sheet-slot`, `src/ui/Dialog.tsx:38` tests the enclosing `main`; the element is rendered at `src/ui/shell/EditorWork.tsx:480` | A shell used on every page knows one page's markup |
| Core identity helper | The platform random source and the clock | `src/core/design.ts:29` to `src/core/design.ts:31` | "Core is pure" holds except where an id is made (RC-15 makes this one small file) |
| Saving policy | A component's lifetime | `src/ui/shell/SaveStatus.tsx:66`, mounted at `src/ui/shell/AppBar.tsx:377` | The policy "the open document is saved" depends on a badge being rendered (RC-10) |
| Design store | Concrete local storage | `src/store/designStore.ts:108`, used at `src/store/designStore.ts:136` | A domain store reads a device preference itself; the other device preferences are separate modules |
| UI | Persistence, bypassing the store facade | 22 files under `src/ui` import `src/persist` directly (`grep -ln "from '\.\./persist\|from '\.\./\.\./persist" -r src/ui`), for example `src/ui/SavedData.tsx:28`, `src/ui/History.tsx:14` | Two ways to reach storage; the facade (`src/store/libraryStore.ts`) is not the only door |

What is sound: `src/core` imports nothing from the store, the UI, persistence or the viewer, and `src/store` imports
nothing from the UI or the viewer (measured by stage 1; enforced by `tests/core-boundary.test.ts:38` and the lint
rule). The violations above are behavioural (module state, DOM lookups), which is why the import guards pass.

### Temporal coupling

Places where B is correct only if A happened first, and nothing in a type or an import says so.

| A must happen before B | Evidence | If the order breaks |
| ---------------------- | -------- | ------------------- |
| The language is read before any module that makes text at import | `src/main.tsx:3`, `src/main.tsx:35`; text made at module load, for example `src/ui/shell/SaveStatus.tsx:17`, `src/ui/Project.tsx:1719` | Texts frozen in the wrong language (theoretical; not run) |
| The start-up reopen settles before any autosave | `src/ui/shell/SaveStatus.tsx:37`, `src/ui/shell/SaveStatus.tsx:67`, `src/ui/shell/SaveStatus.tsx:87` | The placeholder piece is saved over the remembered one (theoretical) |
| `keepSheetClosedOnce()` is called before the selection change it refers to, and read exactly once after | `src/ui/Project.tsx:566`, `src/store/uiStore.ts:188`, `src/ui/shell/EditorWork.tsx:373` | The phone sheet opens, or stays shut on a later selection (theoretical) |
| `editItem` records the project before `backToProject` folds the session into one undo step | `src/store/designStore.ts:277`, `src/store/designStore.ts:1004`, `src/store/designStore.ts:1021` | Undo granularity changes; the value is a closure variable, so a state restore does not restore it |
| Value sets, then piece bindings, then project bindings, then the prune passes | `src/store/designStore.ts:345`, `src/store/designStore.ts:346`, `src/store/designStore.ts:356` (RC-12) | A duplicate misses its set's values, or a prune sees a state before its inputs settled |
| A mounted plan or 3D view registers its hit function before a piece is dropped from the list | `src/store/pieceListStore.ts:37`, read at `src/store/pieceListStore.ts:40` | The drop lands nowhere; the reader returns null silently |
| The 3D view publishes its stage and capture function before a picture is exported | `src/viewer/renderBridge.ts:15`, `src/viewer/renderBridge.ts:26` | The export gets nothing, or a stale stage |
| The catalog UI module is imported before core is asked whether safety was confirmed | `src/ui/Catalog.tsx:46`, `src/core/catalog/types.ts:141` | The default `false` answers until then |
| The editor page has rendered `#sheet-slot` before an in-sheet dialog opens | `src/ui/shell/EditorWork.tsx:480`, `src/ui/Dialog.tsx:37` | The dialog falls back to the modal form |
| The capture-phase Escape listener of the card runs before the bubble-phase shortcut listener | `src/ui/shell/EditorWork.tsx:304`, `src/ui/shell/useEditorShortcuts.ts:104` | One Escape closes the card and also goes up a level |

### Callback propagation

Callbacks passed down as props are few and shallow, because components read the stores themselves (55 store-hook
call sites in `src/ui/Inspector.tsx`, 77 in `src/ui/Project.tsx`; grep, this batch).

- `App` passes three callbacks to the editor page (`src/ui/App.tsx:159` to `src/ui/App.tsx:161`). `onRender` goes one
  level further to the stage tools (`src/ui/shell/EditorWork.tsx:533`, called at `src/ui/shell/EditorWork.tsx:175`);
  `onCatalog` and `onWizardToProject` go one level further to the piece list (`src/ui/shell/EditorWork.tsx:519`,
  `src/ui/shell/EditorWork.tsx:523`).
- `openPieces` is made in the editor page (`src/ui/shell/EditorWork.tsx:346`) and passed as `onAdd` to the project
  panel (`src/ui/shell/EditorWork.tsx:483`), which calls it from a button (`src/ui/Project.tsx:245`), and to the peek
  actions (`src/ui/shell/EditorWork.tsx:477`, `src/ui/shell/EditorWork.tsx:579`).
- `onSaved` goes from the project panel (`src/ui/Project.tsx:345`) through the piece menu (`src/ui/Project.tsx:900`)
  to the save-to-catalog form (`src/ui/SaveToCatalog.tsx:36`).

The deepest chain found in the files read is three components. A chain deeper than three: not found in the repo in
the files read; a whole-repository measure of prop depth was not made (`data/component-tree.json` lists props per
component, not their origin). Callback propagation is not a coupling problem here; the cost of the alternative
(every component reading global stores) is listed under testing in RC-01 and RC-02.

### Event-driven communication

| Channel | Emit | Listen | Notes |
| ------- | ---- | ------ | ----- |
| Window `CustomEvent` named `fb:lens` | `src/ui/CanvasEditor.tsx:411` (name at `src/ui/CanvasEditor.tsx:407`) | `src/ui/CanvasEditor.tsx:422`, handled in `src/ui/shell/EditorWork.tsx:259` | The only custom DOM event in `src` (`grep -rn "new CustomEvent" src`: one result). The payload carries a function that searches the DOM. |
| Saved-change bus (module listener set) | `src/persist/events.ts:30`, called from `src/persist/db.ts:277` | `src/persist/backup.ts:345`, `src/online/client.ts:363`, `src/ui/SavedData.tsx:54`, `src/ui/History.tsx:271` | Decouples storage from backup and sync; a listener that is never registered fails silently. |
| Store subscription outside React | – | `src/store/keepProportions.ts:13` subscribes when the module is first imported | Behaviour depends on the import having happened. |
| Store counters used as events | `src/store/uiStore.ts:153` (`askSheet`), `src/store/problemStore.ts:26` (`show`) | compared during render at `src/ui/shell/EditorWork.tsx:322` and `src/ui/shell/EditorWork.tsx:388` | A number that only ever changes, so a render can notice "it happened". |
| Window key listeners | – | 16 `keydown` registrations on `window` or `document` in `src` (`grep -rn "addEventListener('keydown'" src`), 10 of them in the capture phase, for example `src/ui/shell/EditorWork.tsx:304`, `src/ui/shell/useEditorShortcuts.ts:104`, `src/ui/RoomDrawings.tsx:221`, `src/viewer/pieceDrag.ts:270` | Who handles Escape is decided by registration phase and `preventDefault`, not by a router. |
| Module listener sets for device values and drag state | `src/store/deviceValue.ts:5`, `src/viewer/pieceDrag.ts:28`, `src/viewer/renderBridge.ts:13` | hooks built on them | Small pub/sub objects, one per value. |

An application-wide event bus, a message queue or a command dispatcher: not found in the repo. Communication is by
store actions first; the channels above are the exceptions.

### Implicit behavioural contracts

| Contract | Producer | Consumer | What breaks it silently |
| -------- | -------- | -------- | ----------------------- |
| A size-lock refusal is recognised by matching the translated notice text with a regular expression built from the same translation keys | `src/core/sizeLock.ts:101`, surfaced through `src/store/designStore.ts:159` and `src/store/designStore.ts:162` | `src/ui/Inspector.tsx:201` to `src/ui/Inspector.tsx:215` | A reworded sentence in one place and not the other; the commit already returns the refusal as a value (`src/store/designStore.ts:163`), so a typed reason is available |
| A project panel id is `<item id>:<panel id>` | `src/core/projectPlace.ts:255`, `src/core/projectPlace.ts:256` | parsed with a string split in five places in the viewer, for example `src/viewer/ViewerScene.tsx:1591` | An item id that contains a colon, or a changed separator |
| Panel blocks are discovered from the DOM by attribute | `src/ui/controls.tsx:377` | `src/ui/CanvasEditor.tsx:31` | A block rendered without the attribute is missing from the card's menu |
| A control is found by its visible, translated label | any field label | `src/ui/CanvasEditor.tsx:428` | A relabelled or retranslated field stops receiving focus |
| The selected part carries the class `selected`; the results panel the class `output` | drawings and the results component | `src/ui/CanvasEditor.tsx:369`, `src/ui/shell/EditorWork.tsx:283` | A class rename in the stylesheet or a component |
| "A dialog is open" means the DOM holds `dialog[open]` | every dialog | `src/ui/shell/EditorWork.tsx:298`, `src/ui/editorShortcuts.ts:11` | A dialog built another way lets shortcuts through |
| The settings editor is found by a CSS path | the settings dialog markup | `src/ui/Inspector.tsx:419` | A changed wrapper class |
| `projectPastNames` has the length of `projectPast` | `src/store/designStore.ts:375`, `src/store/designStore.ts:378` | the undo name shown in the bar | One array sliced without the other |
| `selectedItemId` is the first of `selectedItemIds` | `src/store/designStore.ts:142` | every reader of either | A `set` that bypasses the wrapper |
| Every edit goes through `commit` or `commitProject` | `src/store/designStore.ts:148` | the stored derived models (`src/store/designStore.ts:184`, `src/store/designStore.ts:370`) | A direct `set` of a document leaves a stale model; the UI already calls `useDesign.setState` directly for other keys (`src/ui/shell/SaveStatus.tsx:60`) |
| The history cap is 100 | `src/store/designStore.ts:116` | repeated as a literal at `src/store/assistantRun.ts:98` | Changing one |
| The last-open pointer names a row that exists | localStorage keys at `src/persist/db.ts:839`, `src/persist/db.ts:840` | `src/ui/shell/SaveStatus.tsx:40`, `src/ui/shell/SaveStatus.tsx:50` | A pointer to a deleted row reopens nothing, with the error swallowed (`src/ui/shell/SaveStatus.tsx:46`) |
| Panel ids and push order from the generator are stable | `src/core/cabinet.ts:264` | saved overrides in the design document and the grouped cut list | A refactoring that reorders or renames (RC-17) |

A written contract test for any row of this table: not found in the repo, except the store-shape test for "one
notification per edit" (`tests/store-shape.test.ts:35`) and the assistant catalogue test (`tests/assistant.test.ts:27`).

### Transitive impact of the top hotspots

Reverse transitive closure over `data/dependency-graph.json`: for each file, the files that import it directly and
the files that reach it through any chain of imports. Computed with a script in the repository, run from the
repository root as `python3 -I tools/architecture-audit/closure.py` (the script is `tools/architecture-audit/closure.py:1`;
extra paths can be given as arguments, and the second table below was made that way). It was rerun in review pass 3
and printed the same numbers. Algorithm: breadth-first search over reversed edges between graph nodes; "value" = `static` and `dynamic` edges, "all" adds
`type` edges; "production" = the 381 graph nodes whose inventory kind is production, out of 861 nodes.

| Rank | Hotspot | Direct, value (production) | Transitive, value (production) | Direct, all (production) | Transitive, all (production) | Transitive, value (all nodes) | Transitive, all (all nodes) |
| ---- | ------- | -------------------------- | ------------------------------ | ------------------------ | ---------------------------- | ----------------------------- | --------------------------- |
| 1 | `src/ui/Project.tsx` | 4 | 6 | 4 | 6 | 135 | 135 |
| 2 | `src/store/designStore.ts` | 83 | 117 | 83 | 117 | 339 | 339 |
| 3 | `src/ui/Inspector.tsx` | 4 | 8 | 4 | 8 | 140 | 140 |
| 4 | `src/core/design.ts` | 75 | 219 | 75 | 224 | 536 | 541 |
| 5 | `src/viewer/Viewer3D.tsx` | 2 | 6 | 2 | 6 | 136 | 136 |
| 6 | `src/ui/Elevation.tsx` | 5 | 13 | 5 | 13 | 148 | 148 |
| 7 | `src/core/cabinet.ts` | 5 | 201 | 8 | 211 | 514 | 525 |
| 8 | `src/viewer/ViewerScene.tsx` | 1 | 7 | 1 | 7 | 137 | 137 |
| 9 | `src/ui/Dialogs.tsx` | 22 | 39 | 22 | 39 | 177 | 177 |
| 10 | `src/core/roomfill.ts` | 3 | 45 | 3 | 45 | 190 | 190 |

Other files discussed in this document, for comparison:

| File | Fan-in (metrics) | Direct, value | Transitive, value | Direct, all | Transitive, all |
| ---- | ---------------- | ------------- | ----------------- | ----------- | --------------- |
| `src/core/types.ts` | 158 | 2 | 220 | 158 | 269 |
| `src/core/build.ts` | 20 | 20 | 198 | 20 | 205 |
| `src/core/projectPlace.ts` | 28 | 20 | 189 | 28 | 198 |
| `src/core/projectMove.ts` | 21 | 21 | 186 | 21 | 198 |
| `src/core/projectModel.ts` | 17 | 13 | 166 | 17 | 198 |
| `src/persist/db.ts` | 10 | 10 | 88 | 10 | 89 |
| `src/store/uiStore.ts` | 32 | 32 | 85 | 32 | 85 |
| `src/ui/CanvasEditor.tsx` | 7 | 7 | 78 | 7 | 78 |
| `src/store/useView.ts` | 12 | 12 | 26 | 12 | 26 |
| `src/ui/shell/EditorWork.tsx` | 1 | 1 | 2 | 1 | 2 |
| `src/ui/shell/SaveStatus.tsx` | 1 | 1 | 3 | 1 | 3 |

Reading the numbers:

- The churn-ranked hotspots fall into two groups. The UI and viewer files (`src/ui/Project.tsx`,
  `src/ui/Inspector.tsx`, `src/viewer/Viewer3D.tsx`, `src/ui/Elevation.tsx`, `src/viewer/ViewerScene.tsx`) have 6 to
  13 transitive production dependents: they are leaves of the graph, and their churn costs only whoever edits them.
  The store and core files (`src/store/designStore.ts`, `src/core/design.ts`, `src/core/cabinet.ts`) have 117 to 219:
  a change there reaches a third to more than half of production.
- Fan-in understates the generator: `src/core/cabinet.ts` has fan-in 8 and 201 transitive production dependents by
  value edges, because the model build imports it (`src/core/build.ts:3`) and almost everything imports the build.
- Fan-in overstates the type barrel: `src/core/types.ts` has fan-in 158 and 2 direct dependents by value edges. Its
  transitive value number comes entirely through those two importers.
- The all-nodes columns include tests: about 130 test and tool nodes reach even a leaf UI file, because the app-level
  find-it tests import the whole application. That is the measured reason a change to any editor file can fail a
  find-it test, and why those tests cannot tell which file broke.
- Transitive counts say how far a change can reach, not how far it does reach: a dependent that imports one unrelated
  name is counted like one that uses everything. They are upper bounds.

### Cycle simulation for RC-21, RC-22 and RC-23

What the import cycles of `src/core` would be after the edge changes these candidates describe. Computed in review
pass 3 with `python3 -I tools/architecture-audit/closure.py --scc` from `data/dependency-graph.json`. Algorithm:
take the production files under `src/core` and the edges between them; remove (and for RC-23 add) the edges listed in
the script's `CUTS` table, each printed with the names it imports; then list the strongly connected components with
more than one file (Tarjan's algorithm), once over value edges (`static`, `dynamic`) and once with `type` edges
added. The repository's guard counts type edges (`tests/core-boundary.test.ts:292`), so the second column is what its
allow-list would have to say. No code was changed and the guard was not run: every row is theoretical.

| Graph | Groups by value edges | Groups with type edges (the guard's rule) | Files in a group, with type edges |
| ----- | --------------------- | ----------------------------------------- | --------------------------------- |
| as it is | 5, 5, 3 | 16 | 16 |
| RC-23 alone | 5, 5, 3 | 5, 5, 3 | 13: `projectDoc`, `compat` and `sizeLock` are in none |
| RC-22 alone | 5, 3, 3 | 12, 3 | 15: `projectModel` is in none; `variables` stays in the group of 12 |
| RC-23, then RC-22 | 5, 3, 3 | 5, 3, 3 | 11: also `projectModel` and `variables` are in none |
| RC-21, first cut only | 5, 3, 3 | 16 | 16 |

Read with the table: RC-23 does not change a value cycle; it removes the type join, so the guard's one group becomes
the three value cycles. RC-22 does what its text says for the value cycle on its own, but under the guard's rule it
frees `variables.ts` only after RC-23. So RC-22 depends on RC-23 and is not independently deployable.
`src/core/design.ts` is in no group in any row, so the id leaf of RC-15 changes none of these numbers.

## Ordering constraints for the roadmap

What must come before what. "Test" means the characterization tests named in fact 10 of the candidate.

1. **Tests before moves, without exception.** RC-01, RC-02, RC-03, RC-10, RC-11, RC-15, RC-16 and RC-17 each start
   with their missing characterization test, merged while the code is unchanged. Two of the files have no importing
   test at all today (`src/ui/Project.tsx`, `src/ui/shell/EditorWork.tsx`), and one protects user data (RC-10).
2. **Decisions before work on flagged code.** RC-27 (which wizard stays), and the canvas-editor and catalog-finder
   flags named in RC-03 and RC-07, are the user's decisions. They come before RC-03 and RC-07, because the removal
   deletes part of what a split would move.
3. **Dependency removals first; they are independent of everything else.** RC-06, RC-08, RC-09, RC-23 and step 1 of
   RC-15 touch import lines or a few call sites and can go in any order, in parallel, in the safe-cleanup and
   dependency-untangling phases. RC-22 is not in this list: it follows RC-23 (constraint 4). Step 1 of RC-15 is a
   fan-in change and has nothing to do with the cycles.
4. **RC-23 before RC-22 (required), RC-22 before any reconsideration of RC-20 and RC-21.** Each edits the exact
   allowed-cycle list of the guard (`tests/core-boundary.test.ts:300`). The order is a dependency, not a convenience:
   RC-22 alone leaves groups of 12 and 3 with `variables.ts` still inside, while after RC-23 it gives 5, 3 and 3 (see
   "Cycle simulation" above). The correction of `docs/architecture.md:90` goes with the first of them.
5. **RC-10 before RC-13, and both before the later slices of RC-11.** RC-10 replaces a direct `useDesign.setState`
   from the UI with an action and RC-13 adds fields and actions to the store; both change the store's surface, which
   the surface test of RC-11 pins. Order: surface test, RC-10, RC-13, then the remaining action-family moves.
6. **RC-09 before RC-10 is convenient, not required:** both add a workflow module to `src/store` that calls the
   library facade; doing RC-09 first establishes where such a module lives.
7. **RC-15 step 2 before sectioning `validateDesign` (RC-16).** Move the validator as it is, behind its golden, then
   section it in its new file. Sectioning first would be done twice.
8. **RC-17 only after the model golden, and one branch per change.** It is independent of every other candidate; its
   natural trigger is the next functional change inside the drawers branch.
9. **RC-01 and RC-02 are independent of each other and of the store work.** Because of churn (69 and 116) each move
   should be a short-lived pull request that touches nothing else. RC-02 before RC-03 is convenient: RC-03 reads names
   from the project panel (`src/ui/shell/EditorWork.tsx:32`).
10. **Viewer candidates (RC-24, RC-25, RC-26) wait for a browser gate.** No ordering among them until a before-and-after
    browser run exists as a routine; that is a baseline-protection item for the roadmap, and running it needs the
    user's word (toggle `browser-on-demand`).
11. **Nothing depends on the do-nothing candidates** (RC-04, RC-05, RC-12, RC-14, RC-19, RC-20, RC-21, RC-28) or on
    the two rows that were not evaluated (RC-25, RC-29).
    RC-12's golden is still listed under tests to add, since RC-11 moves code around the function it pins.

No candidate needs an ADR as proposed: none changes `src/core/types.ts` shapes, the design document, the Dexie schema
or the network boundary. RC-13 and RC-10 change store state that is memory only; RC-23 moves a type declaration
without changing a field. If a later design of RC-10 adds a flush that writes on `pagehide`, that is a behaviour
change to saving and should be decided by the user, though still not a schema change.

## Not verified in this batch

- No test, build or browser script was run; every statement about what a change would do is theoretical.
- Bodies not read in full: `src/ui/Elevation.tsx`, `src/ui/RoomDrawings.tsx`, `src/ui/CatalogPage.tsx`,
  `src/viewer/Viewer3D.tsx`, most of `src/viewer/ViewerScene.tsx` outside `Panels`, the files grouped in RC-29, and
  the editors inside `src/ui/Inspector.tsx` beyond the router, the size-lock note and the rail. Their verdicts rest
  on measured numbers, outlines and stage 2 documents, and say so.
- The result of each proposed cycle reduction (RC-21, RC-22, RC-23) was computed from the edge list by
  `tools/architecture-audit/closure.py` in review pass 3; that of the fan-in reduction (RC-06) was derived from the
  edge list. Neither was confirmed by changing code and regenerating the graph.
- The guards named for the autosave subscriber of RC-10 were not built or run.
- The count of names the drawers branch takes from its enclosing function (RC-17) comes from a regular-expression
  scan, not from the compiler; treat 15 as approximate.
- Which side of each device flag the existing find-it tests exercise (RC-27, RC-03, RC-07) was not checked.
- Whether a test pins the pass order of `commitProject` (RC-12) was searched for by title only.
- The stage 2 figure of 17 `inProject` copies was not reproduced (10 declarations found by grep).

