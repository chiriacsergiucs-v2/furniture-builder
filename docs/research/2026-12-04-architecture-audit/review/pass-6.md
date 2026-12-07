# Review pass 6

Verdict: CONDITIONAL PASS
Perspective: corrections re-review (all eleven duties)
Reviewer context: separate subagent (code-reviewer)

This pass re-reviews the corrections that were made after review passes 3, 4 and 5 (2026-12-05) and that no later pass
had read ([limitations.md](../limitations.md) L63, gap G-657). It was given the specification (section 18 of
[requirements.md](../requirements.md), read first), the iteration log, the disposition register and the corrected
documents. It worked read-only, with a shell, against the audited commit `ddd58af97be690e57ab149caecd7488cc2e07fe9`
(`git show ddd58af97be690e57ab149caecd7488cc2e07fe9:<path>`, `git grep` at that commit, and the scripts under
`tools/architecture-audit/`). Nothing was built, no test or app was run, and no file other than this one was written.

Result in one paragraph. Every "corrected" row of passes 3, 4 and 5 was looked up in the document it names, and its
factual claim was checked against the code at the baseline. Fifty-two correction claims were checked as listed in the
table below: 47 hold as stated, 5 hold in part because of a residual defect named under "Minor defects", and none was
found false. No critical defect was found, and no unsafe planned move. Five small defects remain: one stale count in
two places, one stale count in a data file the correction did not reach, one duplicated test case in the plan for
MU-01, one under-stated list of callers in a finding whose target rule they contradict, and one reference to a diagram
node that the redraw of 2026-12-07 removed. They are cheap to fix and none changes a verdict, a score or the order of
work. Since the audit, MU-12 and MU-33 were built (the autosave module `src/store/autosave.ts` and the test file
`tests/store-model-invariant.test.ts`), and the migration-dependencies diagram was redrawn by unit id on 2026-12-07;
those are not counted as defects of the audit, and every line cited below is a line of the baseline, not of today's
files (today `src/ui/shell/SaveStatus.tsx` is 92 lines shorter than at the baseline).

## Critical defects

None. I looked, for each duty of section 18 of the specification, for a corrected statement that would make a planned
move unsafe, a fabricated element and a missing deliverable. The nearest case is the open design problem of the store
subscriber (see "Unsupported claims"); it is stated as open, with a first test that decides it, so it cannot cause an
unsafe move. `python3 -I tools/architecture-audit/check.py stage3` printed `stage3: OK` before this file was written.

## Major defects

None. The one defect that touches a unit of the roadmap (Minor 3, MU-01) duplicates a test case and does not change what
the unit has to prove.

## Minor defects

1. **A stale count of test files in the candidate for `src/core/types.ts`.** The pass 3 correction regenerated the
   count from `data/test-map.json` and the iteration log says "100 importing test files (was 99)". The section header
   `editor-splitability.md:624` says 100, which is right (the map lists 100 test files whose `protects` holds
   `src/core/types.ts`, counted with a script in this pass). The "Required tests" line of the same candidate,
   `editor-splitability.md:635`, and the same text in `data/refactoring-candidates.json:722` still say "99 test files
   import it". The two statements for one file disagree inside one document. Correction: change both to 100.
2. **A stale count of builder calls in a data file.** Pass 4 corrected "14 `buildModel(` in `designStore.ts`" to 12.
   At the baseline `git grep -c "buildModel(" -- src/store/designStore.ts` gives 12, and the register
   (`findings-register.md`, AUD-004 confidence) and `modules/store.md` say 12. `data/state-ownership.json:47` still says
   "rebuilt by hand at 14 buildModel call sites in designStore.ts". That file is not among the nine synthesis documents
   but it feeds the state-ownership diagram and the same fact. Correction: 12.
3. **MU-01 counts its autosave cases inconsistently and lists the preview case twice.** `migration-roadmap.md:137`
   (and the same text in `data/migration-plan.json`, unit MU-01, first entries of `changes`) says "the eight cases of
   RC-10", and its case (8) is the assistant preview: after `previewPlan` (`src/store/assistantRun.ts:63` to
   `src/store/assistantRun.ts:80`) no row is written and no pointer changes. Line 139 then adds "one further case
   outside RC-10's eight" for the failed reopen (`src/ui/shell/SaveStatus.tsx:46`), and line 142 adds "a ninth case for
   the assistant preview", which is case (8) again with the 400 ms delay added. A reader gets a ninth case that is the
   eighth and a failed-reopen case with no number; the acceptance at line 554 ("the eight cases of RC-10 ... and the
   failed-reopen pin") counts differently again, and `architectural-decisions.md:282` and AUD-020 say "eight". The
   cause is that the pass 3 correction ("characterization case 8 added") was applied in RC-10 and again, as a new
   bullet, in MU-01. Correction: drop the bullet at line 142 and fold its sentence about `dirtyAt` and `pristine` into
   case (8), or renumber the failed-reopen pin as the ninth case and say so everywhere.
4. **AUD-004 names one UI caller of `buildModel` where the baseline has four, and the target rule they break is not
   qualified.** The evidence line `src/ui/MaterialDialog.tsx:65` ("a UI file calls `buildModel` for a part list") is
   correct, but `git grep -n "buildModel(\|buildProjectModel(" -- src/ui src/viewer` at the baseline gives four lines:
   `src/ui/Catalog.tsx:477` (a catalog tile picture), `src/ui/CatalogPage.tsx:81`, `src/ui/MaterialDialog.tsx:65` and
   `src/ui/ShareDialogs.tsx:185`. `architecture-target.md:304` states as target rule 3 of AD-09 that "no component and
   no viewer file calls `buildModel` or `buildProjectModel` to draw", with no list of what is allowed. Three of the
   four callers are not part of any unit. This is not a wrong move (the rule is proposed and only the first two rules
   are tied to MU-24), but a reader who tests rule 3 against the code finds four exceptions. Correction: name the four
   in AUD-004 and either qualify rule 3 ("on the edit path") or list the exceptions.
5. **AUD-001 points to a diagram node that no longer exists.** `findings-register.md:206` and
   `data/findings.json:109` say the order is as "the node `AD07B` of the migration diagram say". The diagram was redrawn
   on 2026-12-07 by unit id (the unit is now the node `MU13`). This is the effect of the redraw, not a defect of the
   audit, and `check.py` does not test it; it is listed so that the next reader of AUD-001 is not sent to a node that is
   not there. Correction: "node `MU13`".

Observation, not counted: `workflow-catalog.md:91` still says that "New project, save, open" is written "in at least
seven places" and lists seven. That is a lower bound and is true, but pass 3 asked for one count across documents, and
the register, the roadmap, AD-06 and the target say twelve (nine for a project, three for a piece). Verified at the
baseline: `git grep -n "saveProject(\|saveDesign(" -- src` lists the twelve sites (the first lines are
`src/ui/shell/ProjectsPage.tsx:122`, `src/ui/shell/ProjectsPage.tsx:167`, `src/ui/Dialogs.tsx:106`,
`src/ui/Dialogs.tsx:237`, `src/ui/ProjectTemplates.tsx:404`, `src/ui/WallFill.tsx:199`, `src/ui/RoomFill.tsx:393`,
`src/ui/History.tsx:312`, `src/ui/shell/importFile.ts:101`, `src/ui/shell/importFile.ts:105`,
`src/ui/ShareDialogs.tsx:216`, `src/ui/wizardParts.tsx:751`), plus `src/ui/Variables.tsx:499`, which saves and does not
open, as AUD-015 says.

## Unsupported claims

No claim in the corrected text was found unsupported in the sense of a statement of fact without a source. Three
statements stay labelled as open or theoretical, and the label is right:

- **The autosave subscriber guard** (AD-07 step 2, `architectural-decisions.md:286`, `architecture-target.md` section
  10.1). The text now says that comparing `dirtyAt` detects a preview and does not skip it. That is correct: a preview
  runs on the live store and writes a new `dirtyAt` and `pristine: false` (`src/store/designStore.ts:187`,
  `src/store/designStore.ts:188`) and then restores the earlier state with `useDesign.setState(start, true)`
  (`src/store/assistantRun.ts:80`), so a subscriber is called for each state. Neither guard was built; the text says so.
- **The fake-timer set-up** (testing-audit.md section 6.4, MU-01, AD-07). I confirmed the premises: two test files use
  fake timers (`tests/drag-glue.test.tsx:73`, `tests/orbiting.test.ts:99`) and neither names the fake IndexedDB; 91
  test files name `fake-indexeddb` (88 as `fake-indexeddb/auto`; `git grep -l` also lists `tests/find-it/setup.tsx`,
  which is a helper, not a test); the helper makes a fresh factory per run (`tests/find-it/setup.tsx:90`); the
  installed `fake-indexeddb` 6.2.8 picks `globalThis.setImmediate` first in `queueTask`
  (`node_modules/fake-indexeddb/build/esm/lib/scheduling.js`, lines 36 to 38), and the installed vitest 4.1.12 documents
  that only `nextTick` and `queueMicrotask` are left real by default. The conclusion "a stall is possible under default
  fake timers" follows, and is labelled not run, which is right.
- **The size of MU-33 and of MU-05.** Both say that the size is a judgement and that feasibility is unproven.

## Missing requirements

None that the corrections created. Against section 18 of the specification, the eleven duties of a reviewer, this pass
did the following with the corrected package:

1. *Challenge every requirement:* the nine corrected documents were read against their requirement sections (7, 8, 9,
   10, 11, 12, 13, 15, 16, 17 and the gates of section 19); no requirement was found dropped by a correction.
2. *Missing evidence:* the corrected statements were re-derived from the code (see "Corrections checked").
3. *Assumptions:* the claim "MU-08, MU-11 and MU-29 need no baseline unit" is a judgement of the correction agent; it is
   now recorded as such in the `ownProtection` field of each unit and was not found wrong.
4. *Omitted workflows and files:* one omission was found (Minor 4, three UI callers of `buildModel`).
5. *Unjustified abstractions:* none added by the corrections; the new modules named (`createAndOpenProject`,
   `saveAndLoadDesign`, the autosave module) each carry a stated reason and "do nothing" is weighed in each decision.
6. *Boundaries:* the cycle simulation was rerun (`python3 -I tools/architecture-audit/closure.py --scc`): "as it is"
   5, 5, 3 by value edges and one group of 16 with type edges; RC-23 alone 5, 5, 3; RC-22 alone 12 and 3; both 5, 3, 3;
   `src/core/design.ts` is in no group. This matches the table in `editor-splitability.md` exactly.
7. *Metrics and scoring:* all 34 `scores.total` values in `data/findings.json` equal the weighted sum of their six
   scores (script), the 34 rows of the ranked table agree with the JSON in severity, confidence, total, effort and risk,
   and the ranking is in non-increasing order of total. Every performance score above 0 says it is a ceiling.
7a. *Severity counts:* 2 high, 20 medium and 12 low in the JSON, in the register and in the executive summary.
8. *Migration and regression risks:* the 33 units of `data/migration-plan.json` have no dependency cycle, every finding
   is carried by at least one unit, no ungated unit depends on a gated one, `gated` agrees with the "user decision:"
   opening of each precondition, and the dependency column of the roadmap summary table equals `dependsOn` for all 33
   units. The sizes are 12 S, 17 M and 4 L, as `limitations.md` L60 says.
9. *Diagrams against code:* the testing diagram now places the SQL tests in the on-request group
   (`diagrams/current/testing-boundaries.mmd`), which agrees with the baseline: no workflow and no `package.json`
   script names `test-sql` (`git grep -n "test-sql" -- .github package.json` finds nothing). The migration diagram was
   redrawn after the audit and is out of scope.
10. *Practicality:* the corrected recommendations are small and ordered; the two that depend on an untried technique
   (fake timers with the fake IndexedDB, the canvas editor in jsdom) say so and carry an acceptance that stops the unit.
11. *Earlier findings not lost:* the 34 findings, 29 candidates, 19 decisions and 33 units are present in the register,
   in the JSON and in the executive summary with the same counts; the retired `AUD-022` is explained under "Retired
   ids" and is in no unit. Every relative link in the package resolves and every file is named in `README.md`
   (script).

## Required corrections

1. `editor-splitability.md:635` and `data/refactoring-candidates.json:722`: "99 test files" becomes 100 (Minor 1).
2. `data/state-ownership.json:47`: "14 buildModel call sites" becomes 12 (Minor 2).
3. `migration-roadmap.md:137` to `migration-roadmap.md:142` and the matching `changes` entries of MU-01 in
   `data/migration-plan.json`: one numbering of the autosave cases, without the duplicate preview case (Minor 3).
4. `findings-register.md` AUD-004 (and `data/findings.json`) and `architecture-target.md:304`: name the four UI callers
   of `buildModel` or qualify rule 3 (Minor 4).
5. `findings-register.md:206` and `data/findings.json:109`: "node `AD07B`" becomes "node `MU13`" (Minor 5).
6. Optional: `workflow-catalog.md:91` says "twelve" with a pointer to AUD-015.

None of these changes a verdict, a score or the order of work, so the package may be accepted once they are made; they
are listed as conditions because the check of section 19 asks that corrected statements agree with each other.

## Corrections checked

Method per row: the correction claimed in `review/iteration-log.md` and `review/finding-disposition.md` was found in the
named document, then its claim was re-derived from the code at the baseline. "Yes" means both. "Partly" means the
correction is present and true except for the residual defect named in the evidence column. Nothing was found false.

| Pass | Finding | Correction claimed | Verified | Evidence |
| ---- | ------- | ------------------ | -------- | -------- |
| 3 | Major 1, Required 1 (AUD-001 against AD-07) | AUD-001 says "step 3 of AD-07, on the user's decision"; AD-07, the target and findings.json agree | yes | `findings-register.md:206`, `architectural-decisions.md:282` to `architectural-decisions.md:300`, `architecture-target.md:488`. The code chain is as described: `.catch(() => {}).finally(done)` at `src/ui/shell/SaveStatus.tsx:46` and `src/ui/shell/SaveStatus.tsx:56`, `pristine: true` only on the nothing-to-reopen branch (`src/ui/shell/SaveStatus.tsx:35` is the guard comment); `rememberLastProject` is a localStorage write (`src/persist/db.ts:841`). The reference to node AD07B is stale (Minor 5) |
| 3 | Major 2, Required 2 (the autosave subscriber) | Restated as an open design problem with two guards; case 8 added | partly | The premises hold (`src/store/assistantRun.ts:63`, `src/store/assistantRun.ts:80`, `src/store/designStore.ts:187`, `src/store/designStore.ts:188`). The case was added twice in MU-01 (Minor 3) |
| 3 | Major 3, Required 3 (AUD-018 and AD-11) | AUD-018 linked to AD-11; one place for the boundary | yes | The cited places exist: `src/ui/shell/ViewerSlot.tsx:23` is the only boundary (`getDerivedStateFromError` appears once in `src`), `src/ui/App.tsx:135`, `src/ui/App.tsx:137`, `src/ui/App.tsx:157`, with the bar at `src/ui/App.tsx:126` above them and `SaveStatus` inside it (`src/ui/shell/AppBar.tsx:377`); `src/main.tsx:43` is `void start()` |
| 3 | Major 4, Required 4 (AUD-011) | The channels are documented and tested, not replaced; "23 lines in 21 files, 16 `keydown` listeners" | yes | At the baseline `git grep -n "'Escape'" -- src` gives 23 lines in 21 files and `git grep -n "addEventListener('keydown'" -- src` gives 16 |
| 3 | Major 5, Required 5 (twelve save-then-open sites; AUD-034) | One list of twelve sites; the double write split into AUD-034 | yes | The twelve sites above, each followed by `openProject` or `load` a line or two later (for example `src/ui/shell/ProjectsPage.tsx:127`, `src/ui/shell/importFile.ts:106`); `load` sets `pristine: !!opts?.fromStorage` (`src/store/designStore.ts:504`) and the autosave delay is 0 when `dirtyAt` is 0 (`src/ui/shell/SaveStatus.tsx:80`). "Confidence high" is justified by the read of all twelve |
| 3 | Major 6, Required 6 (AUD-003: a new action) | Two new `useDesign` actions as in AD-10, with a warning against `useUi.setNotice` | yes | `src/store/uiStore.ts:143` (`setNotice`) sets a `{ ok, text }` field of another store (`src/store/uiStore.ts:61`); `findings-register.md:274` and `findings-register.md:279` |
| 3 | Major 7, Required 7 (AUD-021 and the severity tie-break) | AUD-021 narrowed, medium; tie-break added; AUD-022 retired | yes | `src/ui/CanvasEditor.tsx:384` makes the flag act only on a phone; the three overrides are `tests/find-it/setup.tsx:97`, `tests/find-it/setup.tsx:99`, `tests/find-it/setup.tsx:102`; `tests/find-it/wizard-rework.test.tsx:26` sets `on`. The tie-break is in the register's Method and AUD-020 stays high, AUD-021 and AUD-031 medium (JSON) |
| 3 | Major 8, Required 8 (RC-15, RC-22, RC-23, cycles) | Simulation in the repository; RC-15 became AUD-035; RC-22 depends on RC-23 | yes | `python3 -I tools/architecture-audit/closure.py --scc` rerun: the five rows of the table in `editor-splitability.md` reproduce; `src/core/design.ts` is in no component; `newId` is at `src/core/design.ts:28`, the catalog import at `src/core/design.ts:21`, `validateDesign` at `src/core/design.ts:1185`; the allowance is at `tests/core-boundary.test.ts:325`; the guard counts type edges (`tests/core-boundary.test.ts:292`) |
| 3 | Minor 1, Required 9 (gate against counter) | One definition: six gate sites, five block, one warns | yes | `git grep -n "severity === 'error'" -- src packages`: gates at `src/ui/Output.tsx:138`, `src/ui/Shopping.tsx:197`, `src/ui/Assembly.tsx:188`, `src/ui/useNesting.ts:24`, `src/ui/shell/MoreMenu.tsx:59`, warning at `src/ui/ShareDialogs.tsx:282`; `hasErrors` (`src/core/build.ts:276`) is imported only by two tests |
| 3 | Minor 2, Required 10 (AUD-009) | The four rules of `tests/layering.test.ts` are listed | yes | `tests/layering.test.ts:55`, `tests/layering.test.ts:57`, `tests/layering.test.ts:63` and the viewer test on persist |
| 3 | Minor 3, Required 11 (AD ids, AUD-017 and AUD-031 under AD-16) | Every "Relates to" starts with finding ids; both findings under AD-16 | yes | Script: for all 19 decisions the finding ids of `Relates to` equal the decision's entries in `relatedDecisions`; AD-15 says in words that the two tests are not part of it |
| 3 | Minor 4, Required 12 (effort of AUD-001 and AUD-029) | Both M; AUD-029 3.70 | yes | `data/findings.json`: AUD-001 effort M, AUD-029 effort M, total 3.7; all 34 totals equal their weighted sums |
| 3 | Minor 5, Required 13 (RC-25 and RC-29) | Labelled "not evaluated (body not read)" | yes | `editor-splitability.md:154` and `editor-splitability.md:158`; both rows carry `verdictNote` in the JSON; 9 + 8 + 10 + 2 = 29 candidates and the JSON holds 12 `do-nothing`, 9 `reduces`, 8 `redistributes` |
| 3 | Minor 6, Unsupported 4 ("adds nothing", "too cheap") | Replaced by statements of what is added and "judged small (S; cost not measured)" | yes | No remaining "adds nothing" for RC-10 or the target (the one hit is a test remark of MU-07 about an import-path commit); `editor-splitability.md:318` |
| 3 | Minor 7 (session-private command path) | `tools/architecture-audit/closure.py` in the repository, same numbers | yes | The script exists and runs; its output equals the table |
| 3 | Minors 8, 9, 10 ("R20", AUD-022, AUD-010) | Section 20 written out; AUD-022 retired under "Retired ids"; AUD-010 title separates the do-nothing | yes | `findings-register.md:1293` heading exists; no "R20" remains; AUD-010 title at `findings-register.md:495` to `findings-register.md:497` |
| 3 | Unsupported 2, Unsupported 3 (AUD-020; "theoretical") | "Not pinned by name", app-level tests cited, no mutation was run | yes | No test file under `tests/` names `SaveStatus` or the last-pointer functions at the baseline (`git grep`); the three app-level tests exist (`tests/find-it/accounts.test.tsx:44`, `tests/find-it/projects-delete-open.test.tsx:41`, `tests/find-it/catch-up-editor.test.tsx:73`); the file sizes are 112, 619, 2247 and 2009 lines |
| 3 | Unsupported 5 (the Escape order) | The target says the order is untested | yes | `architecture-target.md:253` to `architecture-target.md:255`; the capture-phase listener is at `src/ui/shell/EditorWork.tsx:304` |
| 3 | Missing 3, Required 12 (`dependsOn`) | AUD-001 on AUD-002, AUD-027 on AUD-011, AUD-034 on AUD-015 | yes | `data/findings.json` `dependsOn` arrays |
| 3 | Side effect of regenerating (log) | 100 importing test files for `src/core/types.ts`; 164 untested production files | partly | 100 and 164 are what `data/test-map.json` gives, and `editor-splitability.md:624` and `architectural-decisions.md:550` say so; `editor-splitability.md:635` and `data/refactoring-candidates.json:722` still say 99 (Minor 1) |
| 4 | M1, Required 1 and 2 (N435; counts; target 6.2) | N435 quoted as recorded, not re-run; 495 calls in 60 files; 12 `buildModel(` | yes | `docs/backlog.md:489` has the row and the figures "commit 12.6-18.5 ms plus 1.2-1.6 ms per mounted `useView()`"; `tests/project-edit-time.test.ts:26` is `project60`; `git grep -c "useDesign(" -- src ':!src/store'` sums to 495 in 60 files, and 73 files name `useDesign`; 12 `buildModel(` lines in `src/store/designStore.ts`. `architecture-target.md` section 6.2 now says the repository has a benchmark. One stale "14" remains in a data file (Minor 2) |
| 4 | M2, Required 3 (no eviction) | `architecture-current.md` section 16 row 20: no eviction found | yes | `src/store/useView.ts:211` returns the override before `viewOf`; every caller passes the same store fields; `useFastenerChoices` returns the stored array (`src/store/fastenerStore.ts:60`), so `carcass` and `back` are stable; the one provider is `src/ui/ShareDialogs.tsx:298` |
| 4 | M3, Required 4 (the build count and its three conditions; ST-03 table) | Conditions stated; table by action | yes | `src/core/sizeLock.ts:81`, `src/core/sizeLock.ts:105`, `src/core/sizeLock.ts:116`, `src/core/sizeLock.ts:134`; `src/store/designStore.ts:125`, `src/store/designStore.ts:126`, `src/store/designStore.ts:175`, `src/store/designStore.ts:176`, `src/store/designStore.ts:297`, `src/store/designStore.ts:300`, `src/store/designStore.ts:349`; `src/store/useView.ts:148`, `src/store/useView.ts:150`; `src/core/projectPlace.ts:179` (a `WeakMap` per item object), `src/core/projectRuns.ts:437` (a new item object under a run handle), `src/core/projectModel.ts:102`, `src/core/projectModel.ts:130` |
| 4 | M4, Required 5 (nesting) | Debounce, worker, one chip at a time, main-thread parts | yes | `src/ui/useNesting.ts:54` is the 250 ms timer and `src/ui/useNesting.ts:55` clears it; one `useRef` worker per hook instance (`src/ui/useNesting.ts:22`); `src/ui/useEstimate.ts:51` calls `useNesting(true)`; the chips are `src/ui/shell/AppBar.tsx:379` (not phone) and `src/ui/shell/EditorWork.tsx:588` (phone), each by `(max-width: 760px)` (`src/ui/shell/AppBar.tsx:294`, `src/ui/shell/EditorWork.tsx:215`); other mounts `src/ui/Sheets.tsx:19`; main-thread fallback at `src/ui/useNesting.ts:49` |
| 4 | M5, Required 6 (3D chunks at 1500 px, precache, "not read") | Stated in complexity-metrics 7.1, 7.2 and 9 and four other places | partly | `src/ui/viewChoice.ts:30` returns `'both'` from 1500 px, `src/ui/shell/EditorWork.tsx:336` mounts the viewer; the precache glob is `vite.config.ts:47`. The byte sums reconcile (1 661 533 + 180 333 + 82 834 + 43 959 = 1 968 659; gzip 545 609), but the byte values come from the stage 1 build output, which is not in the repository, so they were not re-derived |
| 4 | M6, Required 7 (scores) | Nine scores lowered or re-reasoned; totals regenerated | yes | `data/findings.json`: performance 0 for AUD-002, AUD-003, AUD-005, AUD-010, AUD-027; AUD-004 2, AUD-006 3, AUD-025 1, AUD-033 1; totals 5.55, 4.70, 3.10, 2.95, 4.75, 3.75, 1.90, 6.20, 1.80; each performance score above 0 mentions a ceiling |
| 4 | Minor a (counts) | 495 in 60 files; 12 `buildModel(` | partly | As above; `data/state-ownership.json:47` still says 14 (Minor 2) |
| 4 | Minor b ("every subscriber re-renders") | Softened | yes | `architecture-current.md:162` to `architecture-current.md:170` explains which fields a project edit leaves alone |
| 4 | Minor c (`commitProject` "all nineteen") | "Up to nineteen"; `setSizeLocked` is not one of them | yes | The call chain in `src/store/designStore.ts` from line 310 has 19 functions (counted); `pieceLocksBlocked` is the right side of `??` at `src/store/designStore.ts:327` |
| 4 | Minor d (the wall drag) | A named part of AUD-005, a flow of MU-24, an item of MU-25 | yes | `src/viewer/wallDrag.ts:101` calls `editRoomWall(..., { amend })` per 10 mm step, which reaches `commitProject` at `src/store/designRoomActions.ts:103`; the units carry it |
| 4 | Minor e (`Panel` identity and the geometry caches) | `Panel` objects are new per build; the caches miss in both modes | yes | `src/core/build.ts:42` maps to new panels, `src/core/projectModel.ts:130` copies each placed panel, `src/viewer/sceneGeometry.tsx:31` and `src/viewer/sceneGeometry.tsx:77` key `WeakMap`s by `Panel` |
| 4 | Minor f ("theoretical" where the code proves it) | Labels removed in two flow documents and AUD-004 | partly | The code fact (a per-piece `buildModel` loop in `makeView` while an edge distance is set, `src/store/useView.ts:148`, `src/store/useView.ts:150`) holds; the label text of the two flow documents was not re-read in this pass |
| 4 | Missing 2 (eight missed mechanisms) | All eight recorded | yes | Spot-checked: the seller catalogue is loaded as a raw string and parsed once (`src/core/sellers/index.ts:29`), `useDeferredValue` has one use (`src/ui/wizardParts.tsx:546`), the 3D mount (`src/ui/shell/EditorWork.tsx:336`), the caches, the wall drag, the precache |
| 4 | Required 8 and 9 (MU-24, MU-25) | MU-24 states flows, fixture, device class, thresholds, decision rule; MU-25 adds the viewer caches, the wall drag and the deferral and needs D9 | yes | `data/migration-plan.json`: MU-24 `dependsOn` empty, D9 for part B only; MU-25 `dependsOn` MU-24 and MU-33, gated, decisions D9 and D11; the cited lines exist (`src/core/sellers/index.ts:24`, `src/ui/useEstimate.ts:70`, `src/viewer/wallDrag.ts:10`) |
| 5 | Major 1, Required 1 (model golden ids) | Ids normalised by order of appearance; determinism checked by two runs | yes | `testing-audit.md` section 6.6; the id is `crypto.randomUUID` sliced to 8 characters (`src/core/design.ts:28`, `src/core/design.ts:30`), the panel id contains the space id (`src/core/cabinet.ts:310`); the precedent exists (`tests/panel-front-kind.test.ts:74`, `tests/project-rows-golden.test.ts:65`) |
| 5 | Major 2, Required 2 (store-model invariant; MU-33) | The invariant and undo tests became MU-33; MU-14 and MU-15 depend on it | yes | `data/migration-plan.json`: MU-14 `dependsOn` MU-01, MU-12, MU-33; MU-15 the same; MU-25 needs MU-33. The catalogue has 108 entries (`src/store/assistantActions.ts:93`) and `EXCLUDED` 47 (`src/store/assistantActions.ts:473`), and all thirteen names MU-33 lists as hand-added are in it; the history cap is 100 (`src/store/designStore.ts:116`), pushes at `src/store/designStore.ts:185` and `src/store/designStore.ts:375`; the fixtures `twoPieces` and the function-key listing exist (`tests/assistant.test.ts:19`, `tests/assistant.test.ts:28`) |
| 5 | Major 3, Required 3 (fake timers with the fake IndexedDB) | Two approaches, labelled theoretical and not run | yes | See "Unsupported claims"; present in MU-01, AUD-002, AUD-001, RC-10, AD-07 and testing-audit.md section 6.4 |
| 5 | Major 4, Required 4 (`dependsOn` and own protection) | MU-09 on MU-02, MU-10 on MU-01, MU-07 on MU-04; `ownProtection` for MU-08, MU-11, MU-29 | yes | `data/migration-plan.json`; the roadmap summary table equals `dependsOn` for all 33 units; no cycle |
| 5 | Major 5, Required 5 (two browser baselines) | MU-06 records two runs; MU-28 depends on MU-05 and MU-06; D9 says what a refusal means | yes | MU-06 `newFiles` are `summary-sheet.json` and `summary-canvas.json`; MU-28 `dependsOn` MU-05, MU-06; the D9 row of `migration-roadmap.md` says MU-28 "is not built" without a record |
| 5 | Major 6, Required 6 (README) | Status line, one index, reading order | yes | Script: every relative link in the package resolves and every file of the package is named in `README.md`; the counts it states (34 findings, 33 units, 19 current and 5 target diagrams, L1 to L72) match the data |
| 5 | Major 7, Required 7 (limitations, stage 3) | L56 to L72 written | yes | The rows exist and their facts check: 12 S, 17 M, 4 L (L60), 83 of 120 find-it files (L60), the cycle table (L59), `tests/project-edit-time.test.ts:26` (L62), the id sources at `src/core/cabinet.ts:310` and `src/core/design.ts:28` and the zero-box calls at `src/ui/CanvasEditor.tsx:122`, `src/ui/CanvasEditor.tsx:342` (L58) |
| 5 | Major 8, Required 8 (SQL tests not in CI) | `T_SQL` moved to the on-request group | yes | `diagrams/current/testing-boundaries.mmd` lines 15 to 19; no workflow or script names `test-sql` at the baseline; `tools/supabase/test-sql.sh` exists |
| 5 | Minor 1 and 2, Required 9 (resolver; line counts) | 164 untested files; 56 442 test lines | yes | `data/test-map.json`: 349 tests, `untestedProduction` has 164 entries, the `lines` sum is 56 442 |
| 5 | Minor 3 and 4, Required 10 (Python tests; counts) | 10 files, 899 lines, 77 test methods; 157, 125, 73 | yes | At the baseline `package.json:29` runs unittest discovery in `scripts` and `tools/catalog`; the ten `test_*.py` files have 899 lines and 77 `def test_` methods; 157 test files import `src/core/design.ts` (map); section 3.10 exists |
| 5 | Minor 5 (`tests/fuzz.test.ts:685`) | Rejected: the citation was right | yes | `tests/fuzz.test.ts:685` is the `FUZZ_TIMEOUT` line, line 684 its comment |
| 5 | Minor 6, Required 11 (MU-14 names `tests/refusal-kinds.test.tsx`) | In `newFiles` and the first commit | yes | `data/migration-plan.json`, MU-14 `newFiles` |
| 5 | Minor 7 (Dexie version assertions) | MU-03 and AUD-031 say a new version also edits 14 lines in 11 test files | yes | `git grep -n "verno).toBe(13)" -- tests` at the baseline gives 14 lines in 11 files (`tests/backup.test.ts:387`, `tests/band-list.test.ts:134`, `tests/history.test.ts:256` and eight more); the reviewer's literal `expect(db.verno).toBe(13)` matches 5, as the log says |
| 5 | Minor 8 (picture snapshots as a partial pin) | `tests/snapshots.test.ts:18` named, doors left out | yes | `src/core/snapshot.ts:293` and `src/core/snapshot.ts:296`: `hideDoors` filters the door roles, and the test passes `true` (`tests/snapshots.test.ts:18` is the test; its call passes `240, false, true`) |
| 5 | Minor 9 (undo property test limits) | 30 steps under a cap of 100; piece and project sequences apart | yes | `src/store/designStore.ts:181`, `src/store/designStore.ts:185`, `src/store/designStore.ts:366`, `src/store/designStore.ts:375` agree with the text of MU-33 |
| 5 | Unsupported 1 and 2 (feasibility; MU-05 estimate) | Feasibility unproven; estimate by `git grep -l` | yes | Reproduced at the baseline over the 120 find-it test files: 25 mention catalog (case ignored), 15 mention the wizard words, 66 the sheet words, 27 call `openSheet`, 83 in the union, 119 use `WIDTHS`; the helper has the three overrides at `tests/find-it/setup.tsx:97`, `tests/find-it/setup.tsx:99`, `tests/find-it/setup.tsx:102` |

Tally: 52 corrections checked, 47 verified (yes), 5 verified in part (partly), 0 not verified. The five "partly" rows
are Pass 3 Major 2, Pass 3 side effect of regenerating, Pass 4 M5, Pass 4 Minor a and Pass 4 Minor f; their residual
defects are Minor 3, Minor 1, the unrecomputed stage 1 byte sizes, Minor 2 and the unread flow labels.

## Evidence

Commands and checks run for this pass, all read-only.

- `git show ddd58af97be690e57ab149caecd7488cc2e07fe9:<path>` and `git grep` at that commit for every code claim cited
  above (about 150 lines read). The commit exists in this clone.
- `python3 -I tools/architecture-audit/check.py stage3` before writing this file: `stage3: OK`.
- `python3 -I tools/architecture-audit/closure.py --scc`: the five cycle rows of `editor-splitability.md` reproduced.
- A script over `data/findings.json`: 34 findings, 2 high, 20 medium, 12 low; every `scores.total` equals the weighted
  sum; the 34 rows of the ranked table equal the JSON in severity, confidence, total, effort and risk; the ranking is
  non-increasing; every performance score above 0 mentions a ceiling; `AUD-022` is absent.
- A script over `data/migration-plan.json`: 33 units, sizes 12 S, 17 M, 4 L, 12 gated; no cycle in `dependsOn`; no
  ungated unit depends on a gated one; the gate flag agrees with the precondition text; every finding is in at least one
  unit; the roadmap summary table equals the JSON.
- A script over `data/test-map.json`: 349 tests, 56 442 lines, 164 untested production files, 100 test files import
  `src/core/types.ts`, 157 import `src/core/design.ts`, 10 Python test files.
- A script over every Markdown file of the package: every relative link resolves, every `findings-register.md#aud-NNN`
  anchor exists, every file of `data/`, `diagrams/`, the documents and the modules is named in `README.md`.
- `git grep` counts at the baseline: 23 `'Escape'` lines in 21 files and 16 `keydown` registrations; 495 `useDesign(`
  calls in 60 files outside the store, 73 files naming `useDesign`; 12 `buildModel(` lines in `designStore.ts`; 14
  `verno).toBe(13)` lines in 11 test files; 92 files naming `fake-indexeddb` (91 tests and one helper); four
  `buildModel(` lines under `src/ui`.
- Not done: no build, no test, no browser, no run of the fake-timer set-up or of any proposed test; the stage 1 bundle
  sizes and the label wording of two flow documents were not re-derived (the two "partly" rows). Limits of this pass:
  one reviewer read the corrections in one sitting and sampled the unit texts of the roadmap rather than every line of
  its 1567 lines; the claims of the roadmap's "Not planned" and parallel-group sections were not re-derived.
