# Review pass 5

Verdict: CONDITIONAL PASS
Perspective: testing
Reviewer context: separate subagent (ecc-pr-test-analyzer)

No CRITICAL defect was found in the package as far as this pass could check. By the specification (section 19) the audit therefore does not have to be reported as incomplete because of a critical defect. It still has the major defects below. They are mostly in the baseline-protection tests and in the README and limitations, not in the account of CI.

## Critical defects

None. I looked for a wrong claim that would make a planned move unsafe, a fabricated element and a missing deliverable. I found none. The nearest cases are the model-golden id problem and the autosave fake-timer feasibility (Major 1 and 3). Both would be caught by the "passes on unchanged code" acceptance of MU-01 and MU-02 before any production move.

## Major defects

1. **The model golden is specified with random ids** (`migration-roadmap.md` MU-02, `data/migration-plan.json` MU-02, `testing-audit.md` section 6.6, `data/refactoring-candidates.json` RC-17 `requiredTests`, AUD-023 title).
   - Problem: the golden is "the full ordered panel list (id, role, label, box, …) of every template, catalog variant and sample project". Panel ids contain the space id (`src/core/cabinet.ts:310`: `${prefix}${nodeId}/${role}…`). Space and design ids come from `newId()`, which is `crypto.randomUUID()` (`src/core/design.ts:28`). `makeSpace` uses it (`src/core/design.ts:102`) and so does design creation (`src/core/design.ts:165`). Templates and catalog variants create fresh ids on every call.
   - The existing goldens avoid the problem: `tests/panel-front-kind.test.ts` and `tests/project-rows-golden.test.ts` carry no panel ids for templates.
   - Effect: a committed golden with ids cannot be byte-identical between two runs. The plan does not mention id normalization or an id stub. MU-18 and MU-19 (and MU-09 if it adopts the golden) are protected by this test, so it must be written correctly.
   - Fix: say in MU-02, RC-17 and section 6.6 how ids are handled: rename them by order of appearance, stub `crypto.randomUUID`, or key by a fixed fixture. Add that determinism is checked by running the test twice.

2. **The store-model invariant test skips the actions that matter most** (`data/migration-plan.json` MU-01, `migration-roadmap.md` MU-01, `findings-register.md` AUD-004).
   - Problem: the test runs "after every catalogued store action". Per `src/store/assistantActions.ts:93-473`, the catalogue has 108 entries. `EXCLUDED` (`src/store/assistantActions.ts:473-515`) has 47. The excluded ones include `updateProject` (the generic project commit path), `insertTemplate`, `replaceItem`, `linkTemplate`, `addPiece`, `addPieceAt`, `fillRoom`, `openProject`, `load`, `replaceDesign`, `editItem`, `backToProject`, `dropItemAt`, `placeAt` and the undo, redo and jump actions. These are the paths RC-11, RC-12 and MU-14 and MU-16 move.
   - Also unstated: catalogue entries carry typed `ArgSpec`s, not valid argument values. Each of the 108 needs a hand-made valid call (piece ids and so on). MU-01 is sized M with no word on that.
   - Fix: name the excluded actions that must be added by hand (at least `updateProject`, `addPiece`, `insertTemplate`, `replaceItem`, `editItem`, `backToProject`, `fillRoom`). State where the argument fixtures come from. Re-size MU-01 or split it.

3. **The autosave characterization tests rely on a setup with no precedent in the repo, and the plan does not mention the known interaction** (`migration-roadmap.md` MU-01 lines about "fake timers, the real store and the rendered SaveStatus"; `findings-register.md` AUD-002 item 13 "fake timers … and an in-memory IndexedDB"; `architectural-decisions.md:261`).
   - Evidence: only 2 test files use `useFakeTimers` (`tests/drag-glue.test.tsx`, `tests/orbiting.test.ts`). Neither uses IndexedDB. No test combines fake timers with fake-indexeddb.
   - `node_modules/fake-indexeddb/build/esm/lib/scheduling.js:37` schedules its work with `globalThis.setImmediate`, read at call time. Vitest fake timers fake `setImmediate` by default. By reading only (not run), every Dexie call would stall until the timers are advanced.
   - The find-it tests that cover saving use real timers and `waitFor` (`tests/find-it/library-saves.test.tsx`, `tests/audit-saving.test.tsx:77`).
   - Cases 1 (nothing written before the reopen settles), 6 (a failed write) and the failed-reopen pin need a controllable `loadProject` or `loadDesign` promise. That means mocking `libraryStore`, not the real store.
   - Also: `src/main.tsx` renders under `StrictMode`; `renderApp` (`tests/find-it/setup.tsx:107-108`) does not. StrictMode double-runs effects only in dev, so this is a note, not a defect.
   - Fix: write the plan's approach down: `vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })`, or a mocked `libraryStore` with deferred promises. Label it theoretical until built.

4. **Two of the eight highest-risk moves are not ordered after their protection in `dependsOn`** (`data/migration-plan.json` MU-09 and MU-10; `migration-roadmap.md`).
   - MU-09 (core cycles; touches `design.ts`, `projectModel.ts`, `projectRuns.ts`, `connections.ts` …) has `dependsOn: []`. Its tests field says "No new test". The golden is optional: "if MU-02 has merged". The cycles are protected only by the type checker, the guard and existing tests. The row golden cannot see a panel that moves but keeps its size, which the audit says itself (`testing-audit.md:412`).
   - MU-10 (save-then-open; commit 2 changes the save behaviour so a piece is written once) has `dependsOn: []`, and its group is P2. It can land before MU-01. The acceptance line "If MU-01 has merged: `tests/autosave-characterization.test.tsx` passes unchanged" is conditional. If MU-10 lands first, MU-01 would pin the changed behaviour, not the baseline. That breaks the rule at `testing-audit.md:339-342` (the pin passes on unchanged code).
   - By script, the other units that move code without a baseline dependency are MU-07 (37 files), MU-08, MU-11 and MU-29. They carry their own "write first" tests, so they are weaker findings.
   - Fix: add `dependsOn` MU-02 to MU-09, and MU-01 to MU-10 (and to MU-07 if its gate sites touch the store). Remove the "if … has merged" wording.

5. **The browser baseline (MU-06) does not cover the side that MU-28 and MU-22 need.**
   - `tools/lib/harness.mjs:36-48` forces the sheet editor and the step-by-step wizard unless a script passes `appDefault` or `CANVAS_DEFAULT=1`. The comment there says 70 of 94 scripts timed out behind the canvas editor.
   - MU-06 says only "Run `pnpm regress` on main" and records one PASS list. MU-28 and MU-22 accept "a PASS list no shorter than MU-06's for the kept side".
   - So a run in the default harness mode is a sheet-side baseline only. A canvas-side baseline needs a second run with `CANVAS_DEFAULT=1`, and it will be largely red. This is not planned.
   - The words `CANVAS_DEFAULT` and `appDefault` appear in the package only as the "13 scripts" count (`testing-audit.md:162`, `modules/tooling.md:142`).
   - Fix: MU-06 records two runs (default and `CANVAS_DEFAULT=1`) and states how many scripts pass per side. MU-28 and MU-22 name which record they compare against. If D9 is refused, say in MU-28 that its acceptance cannot be met.

6. **README is stale and does not index the stage 3 package** (`README.md:8-13`, `README.md:146-164`).
   - The status line says "stage 2 of 3 … Stage 3 is being written".
   - `architectural-decisions.md`, `findings-register.md`, `migration-roadmap.md`, `data/findings.json`, `data/migration-plan.json` and `diagrams/target/*.mmd` are all listed as "planned, not written yet". All of them exist.
   - They are not linked, including `diagrams/target/migration-dependencies.mmd` and `diagrams/target/proposed-module-extraction.mmd`.
   - `review/pass-3.md` is listed as planned and is not linked. `review/iteration-log.md` is not linked.
   - `editor-splitability.md` and `architecture-target.md` still say "in progress, not reviewed".
   - Section 17 requires "a navigable index and cross-links between findings, diagrams, source files and roadmap tasks".
   - Fix: update the status, link every present file (documents, the five target diagrams, `data/*.json`, pass 3 and the log), and keep "planned" only for the files this pass or a later one writes.

7. **`limitations.md` has no stage 3 entries** (`limitations.md`, end of file: "## Stage 3 / pending").
   - Unbuilt or unmeasured items of stage 3 are recorded only in the individual documents or the iteration log. Examples:
     - RC-25 and RC-29 "not evaluated (body not read)".
     - `src/ui/Elevation.tsx`, `src/ui/RoomDrawings.tsx`, `src/ui/CatalogPage.tsx` and most of `ViewerScene.tsx` not read in full.
     - No characterization test in section 6 or in the roadmap was written or run.
     - The feasibility of MU-01 to MU-05 is untested.
     - The pass 3 corrections were not reviewed again.
     - The closure simulation was run once.
     - MU-05's size is unknown until run.
     - The test-map resolver gap (Minor 1).
     - The Python unit tests are missing from `testing-audit.md` (Minor 3).
   - Section 19 and section 20 ask for this.
   - Fix: write the stage 3 section.

8. **`diagrams/current/testing-boundaries.mmd` contradicts `testing-audit.md` and the code.**
   - The diagram places `T_SQL` ("tools/supabase/test-sql.sh", also `diagrams/index.json` node `T_SQL`) inside `subgraph CI["Runs in CI"]`.
   - `testing-audit.md:94` lists `tools/supabase/test-sql.sh` as not run in CI. `git grep test-sql -- .github package.json` finds nothing.
   - Fix: move `T_SQL` to the "Not in CI" group.

## Minor defects

1. **The `untestedProduction` resolver does not resolve `@furniture-builder/i18n/ru/*` subpaths.**
   - Five files in the list are imported directly by tests through those subpaths: `packages/i18n/src/ru/data-catalog.ts` (4 tests, e.g. `tests/category-labels.test.ts:4`), `data-parts.ts` and `data-wizard.ts` (`tests/category-labels.test.ts:5-6`, `tests/find-it/wizard-labels.test.tsx:8`), `catalog.ts` (`tests/find-it/texts-and-controls.test.tsx:7`) and `shell.ts` (`tests/find-it/wizard.test.tsx:9`, `wizard-rework.test.tsx:9`).
   - Together that is 2366 lines. The honest count is 164 files, not 169; `packages/i18n` is 21 of 29, not 26.
   - Where: `testing-audit.md` section 4 (and the area table), `data/test-map.json` `untestedProduction`, `untestedProductionDetail`, and the `protects` of those tests. Fix: resolve the subpaths and recompute.
   - `testing-audit.md:274` calls the data a "no direct import" measure and says so. That definition is applied consistently. The other 20 files I sampled (e.g. `src/ui/Project.tsx`, `src/viewer/ViewerScene.tsx`, `src/ui/RoomDrawings.tsx`, `src/core/variableCore.ts`, `src/store/designRunActions.ts`) really have no test importing them. `types.ts` and `client.ts` showed hits in my grep only through other files with the same name.

2. **The `lines` field is one too high in all 349 entries of `data/test-map.json` `tests`.**
   - Total in `testing-audit.md:124` is 56 791; `git ls-files | grep '\.test\.tsx\?$' | xargs cat | wc -l` gives 56 442. The per-type line counts are off the same way.
   - This is the error pass 2 corrected for the production files (`testing-audit.md:270`). Fix: recompute.

3. **`testing-audit.md` section 3 omits the Python unit tests.**
   - `package.json:29` `docs:check` runs `unittest discover` over `scripts/` (9 files, `modules/tooling.md:60`) and `tools/catalog` (`tools/catalog/test_extract_pdf.py`). The `checks` job runs them.
   - The type table lists "tooling: 3 files" and `ci.yml:161` as `pnpm docs:check` only. The CI table does not say it runs those tests.

4. **Counts for the same fact disagree.** `testing-audit.md` section 3.1 and section 6.5 say 152 test files import `design.ts`, 123 the barrel and 72 `build.ts`. `data/test-map.json` `protects` gives 157, 125 and 73. MU-09 and MU-18 say 157, and RC-17 says "about 72".
   - MU-05 says "121 test files" in `tests/find-it`. There are 120 `*.test.tsx` and 2 helper files.
   - `testing-audit.md:27-29` says every find-it file runs at two widths. `tests/find-it/sheet-esc-nested.test.tsx:10` runs at 390 px only.

5. **Citation drift.** `tests/fuzz.test.ts:685` holds `FUZZ_TIMEOUT` at line 684 in my read (685 is a blank line). Line 685 as cited is still inside the block. All 8 863 `path:line` citations in the non-review documents are within their files.

6. **MU-14 names "the refusal table against the unchanged matcher" as a baseline test but lists no new file** (`newFiles: []`). The table test sits in the acceptance list. Name the file and put it before the change.

7. **Eleven test files hard-code `expect(db.verno).toBe(13)`** (e.g. `tests/backup.test.ts:387`, `tests/band-list.test.ts:134`, `tests/history.test.ts:256`). MU-03's "a new version is an explicit snapshot addition" does not say that a new Dexie version also edits these. `findings-register.md` AUD-031 cites two of them as evidence only.

8. **The model-golden gap omits a partial pin.** `tests/snapshots.test.ts:23` pins catalog SVGs that show front boxes for every catalog item. The audit lists snapshots only for templates (`testing-audit.md:399`). The claim "a panel that moves but keeps its size is invisible" is true for the row golden, not for the front view.

9. **The undo property test (MU-01) is under-specified.** The history is capped (`slice(-HISTORY)` at `src/store/designStore.ts:186`, and in `applyPlan` at 100). Drilling flows do not push to `past` (`src/store/designStore.ts:180`). A sequence longer than the cap or a drilled edit cannot be "undone to the start". The plan names neither the sequence length nor the excluded flows.

## Unsupported claims

- MU-01 to MU-05 are described as writable "against the unchanged code" and passing, with sizes M, M, S, L, L. Nothing was built or run, and the package says so in places (`testing-audit.md:339`). Specific unproven feasibility: fake timers with IndexedDB (Major 3), the golden determinism (Major 1), `tests/editor-sheet-triggers.test.tsx` rendering `EditorWork` with the canvas editor in jsdom, and `canvas-editor.test.tsx` finding canvas controls by role in jsdom. The canvas editor uses `getBoundingClientRect` and `ResizeObserver` (`src/ui/CanvasEditor.tsx:122,342,374`); jsdom returns zero boxes.
- MU-05 has no pre-estimate of how many find-it tests change. The roadmap says "unknown until run" (blind spots paragraph), which is honest. For scale, by grep (an estimate only; not run): of 120 files, about 25 mention the catalog, about 36 mention New piece, the wizard or `startNew`, about 54 mention Compose or the sheet (27 use `openSheet`), and 119 run at 390 px. A union of roughly 60 to 90 files is plausible. "L" is credible; "the opt-in calls are the measurable remainder" is only known after the fact. MU-26 to MU-28 then need those opt-in tests deleted or ported, which MU-26 to MU-28 say.
- Not wrong, but worth recording: "No test imports `src/ui/Project.tsx`" (`testing-audit.md:364`) is true. It means no direct import; `Project.tsx` runs inside many find-it tests.

## Missing requirements

Requirement 12 coverage:
- Test types inventory: delivered (`testing-audit.md` section 3, 13 types). Gap: the Python unit tests (Minor 3).
- What each protects: delivered (`data/test-map.json`, 349 entries). I compared 21 entries (16 non-find-it, 5 find-it) with the files: type, `cases` (all 21 matched) and behaviour text were right. `lines` is off by one (Minor 2).
- Gaps: delivered (sections 4, 8). The 5 false "untested" files are in Minor 1.
- Hard-to-test code and reasons: delivered (16 entries, section 5). The reasons I checked (private editors, store hooks, module-level flags, WebGL) hold.
- Contract, invariant, property and golden proposals: delivered (section 7).
- Characterization tests before extraction: delivered (section 6, MU-01 to MU-06). Gaps are in Major 1 to 3 and 5.
- Preservation strategy and regression acceptance: all 29 RCs have a "Regression acceptance" text; all 32 units have scope, changes, non-goals, acceptance, tests, improvement and rollback. Checked by script.
- Not found: any record in `limitations.md` of what stays unmeasured in stage 3 (Major 7).

Final gates:
- Every tracked file inventoried, graphs reconciled, JSON parses: `json.load` succeeded on all 15 `data/*.json` and `diagrams/index.json`. I did not re-check inventory against `git ls-files`.
- `data/coverage-manifest.json` `complete` is `false`, as expected before this pass.
- Required documents present but not linked: Major 6.
- Reviewers: passes 1 to 3 and the iteration log say "separate subagent" with the agent name and tools; pass 2 is disclosed as having no shell. The log says the main session did not re-verify the reviewers' findings. No claim of an independent reviewer that did not run was found.
- No document claims a test passed or a run was made that did not happen. `testing-audit.md` labels every statement and says no test was run.

## Required corrections

1. `docs/research/2026-12-04-architecture-audit/migration-roadmap.md` and `data/migration-plan.json` (MU-02), `testing-audit.md` section 6.6, `data/refactoring-candidates.json` RC-17: specify id handling in the model golden and a determinism check (Major 1).
2. `migration-roadmap.md`, `data/migration-plan.json` (MU-01), `findings-register.md` and `data/findings.json` (AUD-004): add the excluded actions, argument fixtures and the history cap to the invariant and undo tests; re-size MU-01 or split it (Major 2, Minor 9).
3. `migration-roadmap.md`, `data/migration-plan.json` (MU-01), `findings-register.md` and `data/findings.json` (AUD-002), `architectural-decisions.md` (AD-03 test row): state the fake-timer and fake-indexeddb approach (`toFake` list or a mocked `libraryStore`) and label it unproven (Major 3).
4. `migration-roadmap.md` and `data/migration-plan.json` (MU-09, MU-10): add `dependsOn` MU-02 and MU-01 respectively; drop the conditional "if … has merged" acceptance wording (Major 4). Review MU-07, MU-08, MU-11 and MU-29 the same way.
5. `migration-roadmap.md` and `data/migration-plan.json` (MU-06, MU-22, MU-28): record two browser baselines, default and `CANVAS_DEFAULT=1`, and state what happens if D9 is refused (Major 5).
6. `README.md`: update the status line; link every stage 3 document, the five `diagrams/target/*.mmd`, `data/findings.json`, `data/migration-plan.json`, `review/pass-3.md` and `review/iteration-log.md`; remove the "planned, not written yet" labels for files that exist (Major 6).
7. `limitations.md`: write the stage 3 section with the items listed in Major 7.
8. `diagrams/current/testing-boundaries.mmd` (and the `T_SQL` group in `diagrams/index.json` if it records the subgraph): move the SQL tests out of "Runs in CI" (Major 8).
9. `data/test-map.json` and `testing-audit.md` sections 1, 3, 4: resolve `@furniture-builder/i18n/ru/*`, recompute `untestedProduction` (164) and the area table; recompute `lines` for the 349 tests and the totals (Minor 1, 2).
10. `testing-audit.md` sections 2.2 and 3: add the Python unit tests run by `docs:check`; reconcile the 152/157, 123/125, 72/73 counts and the "121 test files" and "two widths" wording (Minor 3, 4).
11. `migration-roadmap.md` and `data/migration-plan.json` (MU-14, MU-03): name the refusal-table test file; add that new Dexie versions also change the `verno` assertions (Minor 6, 7). `testing-audit.md` section 6.6: mention the SVG snapshots as a partial pin (Minor 8).

## Evidence

Checked (counts and commands):
- Test map totals by script: 349 files (`git ls-files` count 349), 2241 `it` sites, type counts sum to 349. 21 entries compared with their files (type, `cases`, behaviour text). Line count mismatch in all 349 (56 791 vs 56 442).
- `untestedProduction`: 25 files sampled by `git grep` for direct imports (including `vi.mock` and `importActual` targets). 20 had none and one had a same-named-file false hit (`types.ts`, `client.ts`, `pieceDrag.ts` is `src/viewer/` vs `src/ui/`). 5 i18n subpath false positives found. `untestedProductionDetail` line counts recomputed (0 bad), total 44 040 over 169 files. Inspector: 4 importers (matches).
- CI: read all of `.github/workflows/ci.yml` (lines 1-267). The shortcut table, the ship-commit skip (lines 35-37, 110, 118), the docs-only matcher (lines 56-62), the core-only `--changed` rule (lines 77-93, 204), the push-to-main full run, `id-check` and `verify` are described correctly, with correct line numbers. `deploy.yml` not re-read.
- Setup: `tests/find-it/setup.tsx` read (viewer mock line 29, `getContext` null line 66, flags lines 97, 99, 102, `resetModules` line 94, fake IndexedDB lines 90-92). `vite.config.ts:72-100` projects, isolation, setup file. `package.json`: no coverage provider, no react-three test renderer, no property library. `tests/fuzz.test.ts:684-717` default `FUZZ_N` 3000. `tools/regress.mjs:1` "not in CI". `tools/lib/harness.mjs:36-48`. 101 `tools/*/find-it*.mjs`, 25 463 lines.
- Dexie: 13 `.version(` calls in `src/persist/db.ts`; tests open versions 1, 2, 4, 6 to 12 (10 `.version(` in tests); none for 3 or 5; `verno` 13 asserted in 11 files.
- Guard line citations (`tests/core-boundary.test.ts:74,158,209,405`, `tests/dead-code.test.ts:28,43,60`, `tests/layering.test.ts:71`, `tests/store-shape.test.ts:35,55`, others) match the cited content. All 8 863 `path:line` citations in the non-review `.md` files are within their files; no cited tracked path is missing.
- Units: dependency closure by script for 32 units, with the units lacking baseline dependency listed (Major 4). Every existing test file named in the units' tests and acceptance lists exists, except proposed files that a baseline unit creates (resolved by script). All 34 findings' `testing` fields and 29 RCs' `requiredTests` name no missing file. Every RC has a regression acceptance; every unit has all ten fields. The grep claims in MU-14 (4 `useDesign.setState` lines in `src/ui` and `src/viewer`), MU-07 (7 and 6 lines) and MU-10 (nine `saveProject` and three `saveDesign` sites at the cited lines) match.
- Corrections sampled (14): unshallow and 1 776 commits; pass 2 line counts 2247, 2354, 2009; one error boundary at `src/ui/shell/ViewerSlot.tsx:25`; 3D tap writes at `src/viewer/ViewerScene.tsx:1591-1593`; G-653 to G-656 present in `docs/adr/GAPS.md`; AUD-001 and AUD-021 medium, AUD-020 high; AUD-022 absent from `data/migration-plan.json`; 34 findings (2 high, 20 medium, 12 low); preview text in `architecture-target.md:463-468` replaced; twelve save-then-open sites; six gate sites; 11 stores; AUD-018 to AD-11 link not re-checked beyond the iteration log. All applied as logged.
- Requirement sections 12, 16 to 20 read in full. Review headers of passes 1 to 3 and the iteration log read.

Did NOT check:
- I ran no test, build, app or browser script, and did not run any checker script of the audit (`check.py`, `run.mjs --verify`). I did not render any diagram.
- I did not read all 349 test files. 21 map entries were compared in detail.
- I did not re-derive the dependency graph, metrics or fan-in figures, nor the 19 `commitProject` passes count.
- I did not verify the "no full-model golden" claim beyond the three golden tests' headers and the `snapshots` file's name, and I did not check `tests/fusion*.test.ts` for panel-position pins.
- I did not check every `behaviour` line, the `hardToTest` reasons beyond the Inspector and Project entries, or the other 12 find-it-related claims in `editor-component-map.md`.
- I did not re-check the stage 1 and stage 2 corrections that are outside testing, other than the sample above, and I did not re-check the pass 1 and 2 reports' own claims.
- The fake-timer and IndexedDB interaction (Major 3) is from reading `scheduling.js` and Vitest's documented defaults. It is theoretical, not run.
- The MU-05 estimate is from grep only.
- I did not check that the `ci.yml` `ship-check` API calls behave as read, and I did not open the live site.
