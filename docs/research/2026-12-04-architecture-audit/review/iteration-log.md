# Review iteration log

The five review passes of the audit (requirement 17). Each pass is run by a separate subagent that did not write the
documents it reviews; its report is saved verbatim as `pass-N.md`. The main session draws the perspectives, briefs the
reviewer, routes the corrections to the batch that owns each file, and records the outcome here.

## How the perspectives were drawn

One draw for all five passes, before pass 1, with this command:

```
python3 -I -c "import random;print(random.sample(['architecture','reliability','testing','performance','maintainability','usability','software engineering'],5))"
```

Output: `['reliability', 'usability', 'maintainability', 'performance', 'testing']`. The draw is unseeded, so it cannot
be reproduced; the output above is the record.

| Pass | Perspective     | Reviewer agent            | Stage |
| ---- | --------------- | ------------------------- | ----- |
| 1    | reliability     | ecc-silent-failure-hunter | 1     |
| 2    | usability       | ecc-a11y-architect        | 2     |
| 3    | maintainability | ecc-code-reviewer         | 3     |
| 4    | performance     | ecc-performance-optimizer | 3     |
| 5    | testing         | ecc-pr-test-analyzer      | 3     |

## Pass 1

- Perspective: reliability. Reviewer: separate subagent (`ecc-silent-failure-hunter`), read-only. Report:
  [pass-1.md](pass-1.md).
- Scope: stage 1 (the six data files, the scripts in `tools/architecture-audit/`, the six stage 1 documents, the goal
  file).
- Verdict: CONDITIONAL PASS. Critical 0, major 5, minor 8.
- The reviewer's findings are its own; the main session did not re-verify the numbers it reports as matching.

Corrections (2026-12-05):

| Defect  | Correction                                                                                                                                                                                                                                 | Owner        |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| Major 1 | The `--verify` description in `methodology.md`, `limitations.md` and `README.md` rewritten to name the sections it recomputes and the sections it carries over.                                                                            | S1-B         |
| Major 2 | `git fetch --unshallow origin main` run by the main session: it succeeded (1796 commits reachable from the branch head). Churn and hotspots recomputed with `run.mjs --with-history`; the documents updated to the full-history numbers.   | S1-A, S1-B   |
| Major 3 | A limitation added: the audit build ran without the two deploy environment variables, so bundle totals describe the audit build. The totals are qualified where stated. No rebuild.                                                       | S1-B         |
| Major 4 | The seven coupling kinds of requirement 5 that stage 1 did not measure are assigned to batch S3-A (`editor-splitability.md`, section "Coupling kinds") in the goal file.                                                                   | main session |
| Major 5 | Gaps recorded: G-653 (cohesion index), G-654 (per-module bundle contribution), G-655 (coverage percentage), G-656 (runtime measurement), cited in `limitations.md`. G-650 rewritten to the current state.                                  | main session |
| Minor 1 | Duplication scan run for `packages` and `supabase`; result recorded in `complexity-metrics.md`.                                                                                                                                            | S1-B         |
| Minor 2 | The four `unresolved` graph entries described in `dependency-analysis.md` and `limitations.md`.                                                                                                                                            | S1-B         |
| Minor 3 | Resolver fallback recorded as a limitation. The resolver is not changed: the reviewer checked all 16 production externals against `package.json`.                                                                                          | S1-B         |
| Minor 4 | Goal text corrected: the gate's link and citation check reads every markdown file present, later-stage partials included. Dropped anchors and the cap of 20 errors per check stay as they are, recorded in `limitations.md` (L68).         | main session |
| Minor 5 | `methodology.md` states that the table scripts were not kept.                                                                                                                                                                              | S1-B         |
| Minor 6 | Not corrected: per-function data stays as one longest function per file (L14). Stage 2 measured hooks and components itself where it ranks them.                                                                                           | none         |
| Minor 7 | The `core2.ts` sentence relabelled as an inference.                                                                                                                                                                                        | S1-B         |
| Minor 8 | Drift checked by fetch on 2026-12-05: `origin/main` is the baseline commit. Node version mismatch stays disclosed (L19).                                                                                                                   | main session |

Churn counting, checked by the main session after the corrections: `metrics.json` counts a commit for a file when the
file appears in `git log --numstat --no-renames <baseline>` (no path filter, so no history simplification):
`src/core/cabinet.ts` 32, `src/core/room.ts` 22. A path-limited `git log --no-merges -- <file>` gives 31 and 20,
because git simplifies history when a path is given. Both are correct counts of different things; the documents cite
the `metrics.json` values.

Deviation from the goal file, recorded here: batch S2-H was given to a `general-purpose` agent, not the read-only
`ecc-code-explorer` the goal names, because the batch writes files.

## Pass 2

- Perspective: usability (of the audit for its readers, and of the audit's account of the editor). Reviewer: separate
  subagent (`ecc-a11y-architect`), read-only, with Read, Grep and Glob only (no shell). Report: [pass-2.md](pass-2.md).
- Scope: stage 2 (the module documents, the editor documents, the workflow catalogue and flows, the testing and bloat
  audits, the current architecture and its diagrams, the five stage 2 data files).
- Verdict: CONDITIONAL PASS. Critical 0, major 7, minor 12.
- The reviewer's findings are its own; the main session did not re-verify them. The corrections below were made by a
  correction agent that re-read the code for each one.

Corrections (2026-12-05): the ten required corrections of the report, each applied in the document it names; the
outcome per correction is in the table the correction agent appended below.

Outcome per correction. "Code re-read" means the correction agent opened the cited source at the audited commit
before writing. The agent ran searches and line counts only; it ran no test, build or app. No claim of the reviewer was
contradicted by the code; where the code showed more than the reviewer said, the row says so.

| Item | Outcome | What changed and where |
| --- | --- | --- |
| Required 1 | Corrected | `modules/store.md`: 11 stores; new section "The passes of `commitProject`" (anchor `commitproject-passes`) lists the 19 function calls that run before `buildProjectModel`, 16 that return a project and 3 checks, from `src/store/designStore.ts:321` to `:356`. `workflow-catalog.md`, `data/workflow-catalog.json`, `flows/flow-geometry-recalc.md` and `architecture-current.md` sections 16 and 17 now give that count and link the list. The bodies of the 19 functions were not read (L43) |
| Required 2 | Corrected | `editor-state-map.md`: the 3D tap writes are at `src/viewer/ViewerScene.tsx:1591` to `:1593` |
| Required 3 | Corrected, wider than asked | `testing-audit.md` and `data/test-map.json`: 2247, 2354 and 2009. Re-counting showed every one of the 169 `untestedProductionDetail` line counts was one too high; all were recomputed with `wc -l`, with the area sums, the total and the fifteen-largest list. `modules/ui.md`: `src/ui/Project.tsx:1838`. `code-bloat-audit.md` BLOAT-030, `data/bloat-candidates.json`, `dependency-analysis.md` and `limitations.md` L30: the two packages are peers of dependencies, cited from `pnpm-lock.yaml` |
| Required 4 | Corrected | `diagrams/current/sequence-dimension-change.mmd` redrawn as three cases (project piece, standalone piece, drill) with no `syncItem` edge; `syncItem` is called only from undo and redo. `diagrams/current/render-recalc-pipeline.mmd` redrawn in the order of the code and cut at the derived model; the rest is the new `render-paint-pipeline.mmd`. `diagrams/index.json` updated for both |
| Required 5 | Corrected | `architecture-current.md` section 8, section 16 row 3 and section 17: the failed-reopen chain (placeholder design saved, last-design pointer overwritten, project pointer cleared), labelled verified by reading, not run. `diagrams/current/sequence-startup-reopen.mmd` carries the same notes |
| Required 6 | Corrected | `README.md`: status line, links to `architecture-current.md`, `diagrams/index.json`, the 19 current diagrams and `review/pass-2.md`, the stage 2 gate command, the "not yet reviewed" labels removed. `limitations.md`: the stage 2 section, rows L36 to L55. Stage 3 files that another agent is writing are listed as in progress and are not linked |
| Required 7 | Corrected | `code-bloat-audit.md` and `data/bloat-candidates.json`: BLOAT-036 now lists the nine production files that import the nesting package directly (the reviewer said at least eight) beside the five that go through the bridge. BLOAT-017 is 134 lines (3537 to 3670). Each entry has a new `removable` verdict with its reason, so "the fact is confirmed" is separate from "can be removed"; BLOAT-009, 013, 037 and 038 keep `confirmed` for the fact and are `removable: no`. Summary table and method text rewritten. No candidate is `removable: yes` |
| Required 8 | Corrected | `architecture-current.md` section 7 and `editor-architecture.md` section 3.2: one error boundary (`src/ui/shell/ViewerSlot.tsx:25`), no global error handler found. New `architecture-current.md` section 7.1 and `editor-architecture.md` section 5.5 (focus and announcements), keyboard rows in sections 4, 5.2 and 5.3. Esc: the full list, 23 key handlers and 2 native cancel handlers. Rows 13 and 18 and the two provenance labels fixed (minor 2, 3, 4). New diagram `editor-keyboard-flow.mmd`. A keyboard path into the 3D canvas was not found. All of it read, none of it exercised (L38) |
| Required 9 | Corrected | `workflow-catalog.md` cross-flow observation 11: no unbounded loop found by reading; nine candidates listed, each with the guard that ends it. The search was not exhaustive (L44) |
| Required 10 | Corrected, by adding a field | `data/component-tree.json`: `parent` is kept, because the gate requires that name; `renderedBy` (all renderers, `parent` first) added on the 84 components with more than one renderer. `tools/architecture-audit/CONTRACTS.md` and `editor-component-map.md` say which field to use. `editor-architecture.md` sections 10 and 16: the `SaveStatus` "not read" wording removed |
| Minor 1 | Corrected | `architecture-current.md` section 15 and `editor-architecture.md` section 5.3: the count and the table of every Esc consumer replace "four listeners" |
| Minor 2 | Corrected | `architecture-current.md` section 16 row 18: only a store-side rewording breaks the match; code re-read at `src/ui/Inspector.tsx:201` |
| Minor 3 | Corrected | `architecture-current.md` section 11, section 14 row 13 ("partly holds") and section 20: the export gate as traced in `flows/flow-export-files.md`, with the JSON exports not gated |
| Minor 4 | Corrected | `architecture-current.md` section 7 (357 components: 323 `src/ui`, 33 `src/viewer`, 1 `src/online`; a stage 2 file) and section 13 (the test map is a stage 2 file) |
| Minor 5 | Corrected | `editor-architecture.md` sections 10 and 16 (same change as required 10) |
| Minor 6 | Corrected | `renderedBy` (same change as required 10); the heuristic is also row L45 of `limitations.md` |
| Minor 7 | Partly corrected | `editor-event-flow.mmd` lost its keyboard part and the dead-end `H_PAGE` node (now in `editor-keyboard-flow.mmd` with its edge); `render-recalc-pipeline.mmd` was split. Not corrected: `editor-component-hierarchy.mmd` keeps 39 nodes, because each node is one component the documents name and a split was not asked for (L51). The Esc handlers have no order inside one phase: registration order was not established by reading |
| Minor 8 | Corrected | `diagrams/current/sequence-undo-redo.mmd`: the bar button calls the store directly, the guard is on the key path only, and the standalone-piece case is drawn. Code re-read at `src/ui/shell/AppBar.tsx:200` |
| Minor 9 | Corrected | `diagrams/current/sequence-autosave.mmd`: `keepSessionVersion` goes to `src/store/versions.ts` |
| Minor 10 | Corrected | `flows/flow-autosave.md` and `data/workflow-catalog.json`: the failed text shows only on the editor page, one text for every cause, and the `keepSessionVersion` error is swallowed; also a hotspot row in `architecture-current.md` section 17 |
| Minor 11 | Corrected | Same change as required 7. "Dynamic use checked" was rewritten for 17 entries with the search actually run on 2026-12-05 and its result. BLOAT-009's 156 names were not recomputed (L48) |
| Minor 12 | Corrected | `architecture-current.md` section 14 row 15 names the search; section 7 no longer says "stage 1 component tree" |

Checks after the corrections (2026-12-05): `node tools/architecture-audit/run.mjs --verify` printed
`verify: OK (6 files match commit ddd58af97be690e57ab149caecd7488cc2e07fe9)`;
`pnpm exec prettier --check tools/architecture-audit` passed; `python3 -I tools/architecture-audit/check.py stage2`
printed 8 errors, all of them links from `architecture-target.md` (a stage 3 file another agent was writing at that
moment) to target diagrams not written yet, and none in a stage 2 file. Once batch S3-B wrote the target diagrams the main session
ran the gate again: `stage2: OK`, and the goal's checks C1 to C9 with `AUDIT_STAGE=2` all exit 0. The corrections were not reviewed by a second
agent (L53).

## Pass 3

- Perspective: maintainability. Reviewer: separate subagent (`ecc-code-reviewer`), read-only, with a shell. Report:
  [pass-3.md](pass-3.md).
- Scope: the stage 3 files written when it ran: `editor-splitability.md`, `data/refactoring-candidates.json`,
  `architecture-target.md`, `architectural-decisions.md`, the target diagrams, `findings-register.md`,
  `data/findings.json`. The roadmap was being written at the same time and is out of this pass's scope.
- Verdict: CONDITIONAL PASS. Critical 0, major 8, minor 10.
- The reviewer's findings are its own; the main session did not re-verify them. The corrections below were made by a
  correction agent that re-read the code for each one.

Corrections (2026-12-05): the thirteen required corrections of the report; the outcome per correction is in the
table the correction agent appended below.

### Pass 3: outcome per correction (correction agent, 2026-12-05)

How the corrections were made. For every row the code named by the reviewer was read again at the baseline, and
every graph claim was recomputed from `data/dependency-graph.json` with `tools/architecture-audit/closure.py`
(`tools/architecture-audit/closure.py:1`). `findings-register.md` and `data/findings.json` are written by one
generator from one data set, and so are `editor-splitability.md` and `data/refactoring-candidates.json`, so each
pair agrees by construction. The cross-references between findings, candidates and decisions were then checked in
both directions by script (0 disagreements). No test of the application was run for these corrections; statements
about run-time behaviour stay theoretical.

Changes to the set of findings: 34 findings (0 critical, 2 high, 20 medium, 12 low). `AUD-022` is retired,
`AUD-034` and `AUD-035` are new, `AUD-001` and `AUD-021` went from high to medium.

Where the reviewer and the code disagree:

- Major 8 says RC-22 has "the wrong effect". By value edges, which is what its title names ("Core value cycle (c)"),
  RC-22 alone does what its text says: the cycle of five becomes a cycle of three and both the builder and
  `variables.ts` leave it. The reviewer's 12 and 3 is right under the guard's rule, which also counts type edges
  (`tests/core-boundary.test.ts:292`). Both results are now written down, and the dependence on RC-23 is stated for
  the guard's rule.
- Major 8 treats RC-21 as a candidate that would only give "a tidier graph". The simulation shows its first cut would
  shrink a value cycle from five files to three, the same kind of effect as RC-22. The verdict stays do-nothing, with
  the criterion stated; "explain" was chosen over "change".
- Major 5 asks to lower AUD-015 to medium confidence because two sites "were not re-read". All twelve sites were read
  in this pass, so by the register's rule the confidence is high, and the note says who read what and when.
- Minor 4 says the register's table makes AUD-001 effort M. Read literally the table would make it L ("a decision by
  the user before the first"). M was chosen and the table now says how a gating question for the user is counted.

| Item | Outcome | What changed, and where |
| ---- | ------- | ----------------------- |
| Required 1 (major 1): AUD-001 against AD-07 | corrected | `findings-register.md` and `data/findings.json` AUD-001: the recommendation is "step 3 of AD-07, on the user's decision", after AUD-020 (tests) and AUD-002 (the move); "fix it first" is now alternative (c). Effort S to M, risk low to medium, `dependsOn` gains AUD-002 (and AUD-002 no longer depends on AUD-001). `architectural-decisions.md` AD-07 names AUD-001 and AUD-002 at their steps; `architecture-target.md` section 10.1 says the same; node `AD07B` of `diagrams/target/migration-dependencies.mmd` and its row in `diagrams/index.json` name AUD-001. Confidence basis rewritten: the two loaders were read (`src/persist/db.ts:323`, `src/persist/db.ts:354`). |
| Required 2 (major 2, minor 6): the autosave subscriber | corrected | The sentence "compares `dirtyAt` so preview states do not trigger a write" is gone from `architecture-target.md` section 10.1, AD-07 and RC-10. In its place: what the code does (`src/store/assistantRun.ts:63`, `src/store/assistantRun.ts:80`, `src/store/designStore.ts:187`), stated as an open design problem, with two guards that would work by reading only (not built, not run). RC-10 gains characterization case 8 (an assistant preview that is not applied writes nothing) in the document and in `requiredTests`; AUD-002, AUD-020 and the target's section 11 say eight cases. "Nothing is added" in RC-10 and "adds nothing" in AD-03 now say what is added. The edge label in `diagrams/target/system-architecture.mmd` no longer says "compares dirtyAt". |
| Required 3 (major 3): AUD-018 and AD-11 | corrected | AUD-018 is linked to AD-11 (`relatedDecisions`, both cross-reference tables, the "no decision" list). One place for the boundary in AUD-018, AD-11 and the target's section 4: inside `App`, around the page area and around the editor, below the top bar (`src/ui/App.tsx:126`, `src/ui/App.tsx:135`, `src/ui/App.tsx:157`); the catch on `start()` (`src/main.tsx:43`) is in scope in all three. |
| Required 4 (major 4): AUD-011 against the target | corrected | The code gave no reason to replace the channels, so AUD-011 now takes the target's position: document them (AD-19), one contract test per channel that jsdom can see (AD-16), and only the render-time module flag is replaced, inside RC-03. Replacing the channels became alternative (b). Re-scored 4.85 to 2.70, effort M to S, risk medium to low, `dependsOn` emptied; AUD-027 now depends on AUD-011. AD-11 and the target's section 5 say the same. "23 Escape handlers" is now "23 lines in 21 files test for `'Escape'`, 16 lines register a `keydown` listener" (both counted with `git grep`), in AUD-011, the "Not findings" table and the target. |
| Required 5 (major 5): save-then-open | corrected | One list of twelve sites, each read: nine for a project (with `src/ui/History.tsx:312`) and three for a piece; `src/ui/Variables.tsx:499` is listed as not a site (it saves and does not open). Same list and scope in AUD-015, RC-09 (title, files, facts 1 to 13), AD-06 and the target's sections 3, 7 and 11, and in three target diagrams. `saveAndLoadDesign(design)` (proposed) has a home: the RC-09 module, AD-06. The double write is its own finding, AUD-034. AUD-015: effort S to M, total 5.05 to 4.95, confidence stays high (see "disagree" above). |
| Required 6 (major 6): AUD-003 | corrected | "The existing notice action" is replaced by two new `useDesign` actions as in AD-10, with a warning against `useUi.setNotice` (`src/store/uiStore.ts:143`), in AUD-003 and in AD-10's context. |
| Required 7 (major 7): AUD-021 and the severity rule | corrected | AUD-021's title and consequences are narrowed to the phone editor at phone width and the wizard and catalog flags (`src/ui/CanvasEditor.tsx:382` read; the flag keys are set in two files under `tests/`, counted). The severity table has a tie-break for a missing check; under it AUD-020 stays high, AUD-021 is medium (total 4.35 to 3.45), AUD-031 stays medium with the reason written, and AUD-022 is retired. |
| Required 8 (major 8): the cycles | corrected, with two differences from the reviewer (see above) | RC-15 is out of AUD-008 and out of the cycle part of AD-03; the id leaf has its own finding, AUD-035 (75 importers, 43 import `newId`, 18 import nothing else; recomputed). The simulation is `python3 -I tools/architecture-audit/closure.py --scc`; its algorithm and result table are in `editor-splitability.md` ("Cycle simulation"). Results under the guard's rule: RC-23 alone 5, 5, 3; RC-22 alone 12, 3; both 5, 3, 3. RC-22 is marked dependent on RC-23 in the document, in `independentlyDeployable`, in ordering constraints 3 and 4 and in the diagram node label (the edge RC23 to RC22 was already solid). The criterion that separates RC-22 and RC-23 from RC-21 is stated in "How to read", RC-21, RC-22, RC-23 and AD-03. |
| Required 9 (minor 1): the export gate | corrected | One definition in RC-08, AD-12, the target's section 7 and AUD-014: a gate is the yes-or-no test (six sites: five block, one warns); a counter is a number shown (six sites, out of scope). Each site was read. |
| Required 10 (minor 2): AUD-009 | corrected | The evidence lists the four rules `tests/layering.test.ts` enforces (lines 55, 57, 63 and 82) and the text says which directions stay unchecked. The zero-edge counts were recomputed. |
| Required 11 (minor 3): decisions and findings | corrected | Every "Relates to" in `architectural-decisions.md` starts with its finding ids, and the summary table has a Findings column. The tests of AUD-017 and AUD-031 are under AD-16 (AD-15 says so). AD-08 is removed from AUD-003 (its option C is still cited in the text). Checked by script in both directions: finding to candidate, finding to decision, decision table to decision section, register tables to JSON. |
| Required 12 (minors 4, 8, 9, 10; missing requirement on `dependsOn`) | corrected | Effort of AUD-001 and AUD-029 is M; AUD-029 re-scored 4.40 to 3.70. "R20" is written out as section 20 of the requirements in AUD-005 and AUD-011. AUD-022 is retired and listed under "Retired ids" with its facts. AUD-010's title and text separate the two-edge fix from the feature folders that AD-02 leaves. One sentence on why rank is not urgency sits above the ranked table. `dependsOn` added where one finding must precede another inside a shared candidate: AUD-001 on AUD-002, AUD-027 on AUD-011, AUD-034 on AUD-015. |
| Required 13 (minors 5, 7): the script, RC-25 and RC-29 | corrected | The closure script is in the repository and was rerun with the same numbers; `editor-splitability.md` cites the path and the command. RC-25 and RC-29 are labelled "not evaluated (body not read)" in the document, the result table and the counts; the JSON keeps `verdict: "do-nothing"` with the reason in `verdictReason` and a `verdictNote` field. RC-29 was not split, because its files were not judged. |
| Minor 1 | corrected | See required 9. |
| Minor 2 | corrected | See required 10. |
| Minor 3 | corrected | See required 11. |
| Minor 4 | corrected | See required 12 and "disagree" above. |
| Minor 5 | corrected | See required 13. The reasoning "fan-in 1 to 5, so nobody else pays" is no longer given as a verdict; RC-29 says low fan-in does not show that a file is fine inside. |
| Minor 6 | corrected | See required 2. |
| Minor 7 | corrected | See required 13. |
| Minor 8 | corrected | See required 12. |
| Minor 9 | corrected | AUD-022 is retired, not merged: its facts are under "Retired ids", the coverage gap is in AUD-021, and the five places that cited it now cite ADR-015 and "Retired ids". |
| Minor 10 | corrected | See required 12. |
| Unsupported claim 1: AUD-001 "high" | corrected by lowering it | Severity medium. The finding says case by case what is and is not lost: no saved row is overwritten or deleted, the automatic return to the last work is lost without a message, and a stray piece is saved when the row is missing or invalid. The words "or the pointer to it" left the high rule. Not established, and said so: which cases occur on real devices and how often. |
| Unsupported claim 2: AUD-020 "no test fails" | corrected | Now "not pinned by name", with the app-level tests that exercise autosave cited (`tests/find-it/accounts.test.tsx:44`, `tests/find-it/projects-delete-open.test.tsx:41`, `tests/find-it/catch-up-editor.test.tsx:73`, `tests/find-it/library-saves.test.tsx:1`) and the statement that no mutation was run. |
| Unsupported claim 3: the Escape line without "theoretical" | corrected | See required 4. |
| Unsupported claim 4: "too cheap to defer" (RC-06), "free today" | corrected | RC-06: "judged small (S; its cost was not measured)". "Free today" was in AUD-009's alternative (a), not in AD-01: now "no cost was measured today". AD-01's reason says "judged one small change (effort S; not measured)". |
| Unsupported claim 5: the Escape order "is two lines", "no failing case was reproduced" | corrected | The target's section 5 says the two listeners are two of 16, that no failing case is recorded in the documents read, and that whether one exists is untested. |

Not corrected: nothing. Left as they are, on purpose: AD-17 still chooses "the user decides" (the reviewer calls it
honest and asks for no change); the other files whose bodies were not read in full (`src/ui/Elevation.tsx`,
`src/ui/RoomDrawings.tsx`, `src/ui/CatalogPage.tsx`, most of `src/viewer/ViewerScene.tsx`) keep their verdicts and
stay listed under "Not verified" in `editor-splitability.md`, since the reviewer named only RC-25 and RC-29.

Follow-up for the roadmap, which was written at the same time and which this agent may not edit. Read from
`data/migration-plan.json` and `migration-roadmap.md` as they stood when these corrections ended:

- MU-06 lists the retired `AUD-022`, so `check.py stage3` reports "unknown finding AUD-022" until the unit drops the id
  (its work, one recorded `pnpm regress` run, is still described under "Retired ids").
- `AUD-034` and `AUD-035` are in no unit.
- MU-01 speaks of seven autosave cases (now eight, with the preview case) and MU-12 of a subscriber on `dirtyAt` (now
  an open design problem).
- MU-22 describes AUD-011 as replacing the channels with store fields (now: document, contract tests, and only the
  module flag replaced).
- The units for RC-09 and RC-08 should use the twelve sites and the six gate sites; RC-22 follows RC-23; the
  failed-reopen fix is AD-07 step 3 and waits for the user.
- Severities changed: AUD-001 and AUD-021 are medium.

## Pass 4

- Perspective: performance. Reviewer: separate subagent (`ecc-performance-optimizer`), briefed read-only, with a
  shell; it ran no build, test or profiler. Report: [pass-4.md](pass-4.md).
- Scope: every performance-related claim of the package (metrics and bundle, the recalculation and render pipeline,
  the performance scores of the findings, the performance phase of the roadmap).
- Verdict: CONDITIONAL PASS. Critical 0, major 6, and a list of minor defects.
- The reviewer's findings are its own; the main session did not re-verify them. The corrections below were made by a
  correction agent that re-read the code for each one. Passes 4 and 5 ran at the same time on the same text.

Corrections (2026-12-05): the ten required corrections of the report; the outcome per correction is in the table the
correction agent appended below.

### Pass 4: outcome per correction (correction agent, 2026-12-05)

The correction agent re-read the code at the baseline for every row before writing. It ran no build, no test and no
app; counts were made with `git grep` at the baseline and sums by script from `data/metrics.json`. The findings
register and `data/findings.json` were regenerated together from one data set, and the roadmap by
`tools/architecture-audit/roadmap/mig_gen.py`. No finding was added or retired; no unit id or dependency changed.

| Pass 4 item | Outcome | What changed and where |
| --- | --- | --- |
| Required 1 (M1): N435 and the counts | corrected | N435 is quoted as recorded in the repository and not re-run (`docs/backlog.md:489`, 2026-11-27, with the harness `tests/project-edit-time.test.ts:26`, the shared-machine note `docs/adr/GAPS-archive.md:3812`, and what `git log a956bccd..` shows changed since) in `modules/store.md` ST-03, AUD-004 and AUD-005 (register and JSON), the register's Method and "Only unmeasured" table, `limitations.md` L24 and L36, `architecture-current.md` section 17, `architectural-decisions.md` AD-09, `editor-state-map.md`, `methodology.md` section 8, `complexity-metrics.md` section 9, `testing-audit.md` section 3.7, `workflow-catalog.md` section 1 and `flows/flow-geometry-recalc.md`. Counts: 495 `useDesign(` calls in 60 files (73 files name the store) in `modules/store.md`, `architecture-current.md`, `editor-state-map.md`, `architectural-decisions.md` and two diagram labels; 12 `buildModel(` and 4 `buildProjectModel(` in `designStore.ts`, 13 and 4 in `src/store`; ST-02 now says 16 call sites in `designStore.ts` (the old 14, and so 18, could not be reproduced). |
| Required 2: `architecture-target.md` section 6.2 | corrected | The "benchmark the repository does not have" sentence is replaced: the Vitest harness exists, N435 records its result, and only frames, rendering and load need a browser. |
| Required 3 (M2): `architecture-current.md` row 20 of section 16 | corrected | Verified `src/store/useView.ts:211`: the override is returned before `viewOf` is asked, and the one provider is `src/ui/ShareDialogs.tsx:298`. The row now says no eviction was found and why. |
| Required 4 (M3): the three conditions | corrected | `workflow-catalog.md` section 1, `modules/store.md` ST-03, AUD-004 (evidence and consequences), `flows/flow-geometry-recalc.md` issues 1 and 3, `flows/flow-dimension-change.md` issue 1, `data/workflow-catalog.json` (three issue lines), BLOAT-021 (document and JSON): the size-lock build needs a lock (`src/core/sizeLock.ts:105`, `src/core/sizeLock.ts:116`), `drillView` returns first when the copies are one object (`src/store/designStore.ts:297`), and `makeView` rebuilds every piece uncached (`src/store/useView.ts:150`) beside the item-cached engine (`src/core/projectPlace.ts:197`). Two gaps of that cache found while reading are stated too: a moved piece is rebuilt, and a piece under a run handle is rebuilt on every commit (`src/core/projectRuns.ts:437`). |
| Required 5 (M4): nesting | corrected | `workflow-catalog.md` section 2 (retitled), AUD-006 (title, confidence, evidence, consequences, recommendation, benefit; register and JSON), `flows/flow-cutlist-nesting.md` issues 1 and 2, `data/workflow-catalog.json`: the 250 ms trailing debounce, the worker, the skip while the view has an error, the two chips excluding each other by the phone media query, the main-thread parts (`view.jobs()`, two state changes, the shopping-list recompute) and the synchronous fallback. |
| Required 6 (M5): bundle and precache | corrected | `complexity-metrics.md` sections 7.1 and 7.2 and section 9, `architecture-current.md` section 14 row 7, AUD-033, `modules/viewer.md` section 10: from 1500 px the editor fetches the 3D chunks at once (1 968 659 bytes, 545 609 gzip; sums by script from `data/metrics.json`, audit build, L32); the precache glob also takes css, html, svg and woff2 (207 files, 8 806 210 bytes derived from `data/metrics.json`); `tests/precache.test.ts:15` is quoted as the repository's recorded figure (160 entries, 8 625 254 bytes, 2026-11-07), not measured here; the 3D chunks are precached. The three "not read" items are closed from `vite.config.ts:47` and `vite.config.ts:48`: BLOAT-031 and BLOAT-034 in `code-bloat-audit.md` and `data/bloat-candidates.json`, and the chunk-size sentence of `modules/viewer.md` (also `modules/packages.md`, two sentences). The reviewer's line for the glob (46) is the `workbox` line; the glob is on 47. |
| Required 7 (M6): performance scores | corrected | Performance, old to new, and total, old to new: AUD-002 1 to 0, 5.65 to 5.55; AUD-003 1 to 0, 4.80 to 4.70; AUD-005 1 to 0, 3.20 to 3.10; AUD-010 1 to 0, 3.05 to 2.95; AUD-027 1 to 0, 4.85 to 4.75; AUD-004 4 to 2, 3.95 to 3.75; AUD-006 6 to 3, 2.20 to 1.90; AUD-025 2 to 1, 6.30 to 6.20; AUD-033 4 to 1, 2.10 to 1.80. AUD-030 and AUD-034 keep 1 with a stated mechanism. Every non-zero performance line now says it is a ceiling on an unmeasured effect, and the Method paragraph states the rule. The ranked table, the per-dimension table and `data/findings.json` were regenerated together and compared by script (34 totals within 0.01; every row present). |
| Required 8: MU-24 | corrected | `tools/architecture-audit/roadmap/units.py`, then `migration-roadmap.md` and `data/migration-plan.json` by the generator: six named flows; the fixture `project60()` reused from the existing harness plus a small and a large size (both sizes proposed); what Vitest can time in the sandbox (commit, `makeView`, `shoppingList`, build counts, worker jobs) against what needs a browser; a device class (a stated CPU throttle, or a named phone); 5 warm-ups and 21 edits for 5 runs with median and 90th percentile; thresholds, of which only 10 ms is quoted as the repository's (N435) and every other is labelled proposed; the decision rule for MU-25; the deploy-environment build for first load. AUD-005 added to the unit's findings. |
| Required 9: MU-25 | corrected | Added as conditional items with evidence lines: viewer geometry caches and disposal, the wall drag committing once, the deferral of the shopping-list recompute. Excluded with evidence lines: the seller catalogue parse (one `JSON.parse` per session, `src/core/sellers/index.ts:29`). The unit now also needs D9 for its two viewer items. |
| Required 10: the `Panel` identity question | corrected, and the reviewer's answer for projects is contradicted by the code | `modules/viewer.md` section 8: `buildModel` returns new panels on every call (`src/core/build.ts:42`). For a project the reviewer wrote that `placeItem`'s cache keeps identity so the caches can hit; `buildProjectModel` copies every placed panel on every call (`src/core/projectModel.ts:130`), so no `Panel` object survives a project commit either. Recorded as a code-evident part of AUD-004, not as a finding of its own. |
| Minor: counts | corrected | See Required 1. |
| Minor: "every subscriber re-renders on every edit" | corrected | `architecture-current.md` section 6 and `modules/store.md` ST-08: a project edit leaves `design` and `model` alone unless a piece is loaded for edits from the project editor (`src/store/designStore.ts:294`). `flows/flow-geometry-recalc.md` issue 6 the same. |
| Minor: `commitProject` passes | corrected | AUD-005 (title "up to nineteen", evidence line 327, consequences), `modules/store.md` (the pass list), `architecture-current.md` section 17: the second lock check is skipped when the first refuses, a refusal returns before passes 5 to 19, several passes state "same project when nothing changes" (`restagger`, `syncSets`, `applyBindings`, `pruneGroups`; `setSizeLocked`, which the reviewer named, is not one of the nineteen). "Grows with project size" is now claimed only for `syncRef`, the engine's merge loop (`src/core/projectModel.ts:102`) and N435's total. |
| Minor: the per-pointer commit path | corrected | Decided with evidence: a named, code-evident part of AUD-005 (two evidence lines, affected functionality, consequences, alternative d), a measured flow of MU-24 and a conditional item of MU-25; not a finding of its own, because its cost is unmeasured. Also in `modules/store.md` (the builds table), `workflow-catalog.md` section 1 and `modules/viewer.md` section 6. |
| Minor: the open `Panel` question and the geometry caches | corrected | See Required 10. A named part of AUD-004 (three evidence lines, consequences, recommendation), a count and a browser measurement of MU-24, a conditional item of MU-25; `modules/viewer.md` P10 updated. Whether the renderer library frees a geometry it no longer draws was not read. |
| Minor: labelled "theoretical" though the code proves it | corrected | `flows/flow-geometry-recalc.md` issue 5 and `workflow-catalog.md` section 9 say "verified by reading; only the duration is unknown"; AUD-004 states the per-piece build of `makeView` as a fact of the code. |
| Minor: `architecture-current.md` row 16 ("91 whole-object selectors") | no change | The reviewer found it fine. |
| Unsupported 1: "a benchmark the repository does not have" | corrected | Required 2. |
| Unsupported 2: "overrides evict each other" | corrected | Required 3. |
| Unsupported 3: "495 hook calls in 73 files" | corrected | Required 1; `git grep -c "useDesign(" -- src ':!src/store'` gives 495 in 60 files, `git grep -l useDesign` gives 73. |
| Unsupported 4: "14 `buildModel(` in `designStore.ts`" | corrected | Required 1. |
| Unsupported 5: `sizeLock.ts:81` as an unconditional caller | corrected | Required 4. |
| Unsupported 6: "chunk sizes are not measured" | corrected | Required 6. |
| Unsupported 7: "`buildProjectModel` has already built the same pieces" | corrected | Required 4: ST-03 now states the cache and that `makeView` is the uncached per-piece part. |
| Unsupported 8: the bundle sums | no change | Not a defect, as the reviewer says. The `from"./` method's blind spot for side-effect-only imports is now stated in `complexity-metrics.md` section 7.1, with what a later build in `dist/` shows (not the audit build). |
| Missed structure: recorded measurement and harness | recorded | Required 1. |
| Missed structure: placement cache and its asymmetry with `makeView` | recorded | Required 4. |
| Missed structure: precache composition and the budget test | recorded | Required 6. |
| Missed structure: default 3D mount at 1500 px | recorded | Required 6. |
| Missed structure: the seller catalogue parse | recorded | The register's "Only unmeasured" table (not a finding), a part B measurement of MU-24, and an explicit exclusion in MU-25. The file is loaded as one string and parsed with `JSON.parse` once per session (`src/core/sellers/index.ts:21`, `src/core/sellers/index.ts:29`), not "parsed as a JS module". |
| Missed structure: no `useDeferredValue` or `startTransition` on the edit path | recorded | The register's "Only unmeasured" table, `workflow-catalog.md` section 9, `flows/flow-geometry-recalc.md` issue 5; the conditional deferral item of MU-25. |
| Missed structure: per-step wall drag commit | recorded | See the minor row above. |
| Missed structure: geometry caches that miss | recorded | See Required 10; the miss is in both modes, not only for a single piece. |
| Requirement 11, "measure or calculate": builds per store action | added | `modules/store.md` ST-03: a table of `buildModel` and `buildProjectModel` calls per store action, derived by reading and labelled calculated; MU-24's count test is to be compared with it. |

Where the code contradicted the reviewer: (1) the project-mode geometry caches (Required 10); (2) N435's figure is
not from "before ADR-221's placement cache": the row's pick is "measure after ADR-221", and the cache is in the code
at the commit that added the harness (`git show a956bccd:src/core/project.ts`, line 1175); (3) the precache glob is
on line 47 of `vite.config.ts`; (4) `setSizeLocked` is not a pass of `commitProject`; (5) the seller catalogue is
parsed with `JSON.parse` from a string. None of these removed a required correction.

Not done, with the reason: nothing was run, so no number in the package is newer than before; the `dist/` folder in
the working tree is a later build than the one `data/metrics.json` describes (same sizes for `App` and `Viewer3D`,
different hashes), so its `sw.js` was not used for any figure. Not checked: the bodies of the nineteen passes; the
renderer library's disposal of replaced geometry; whether the six templates of the harness have staggered rows.

## Pass 5

- Perspective: testing; also the final pass, judging the completion gates of requirement sections 17 to 20. Reviewer:
  separate subagent (`ecc-pr-test-analyzer`), read-only, with a shell; it ran no test or build. Report:
  [pass-5.md](pass-5.md).
- Scope: the testing audit and test map, the tests named by the candidates, findings and roadmap, CI, and the package
  as a whole. Passes 4 and 5 ran at the same time; pass 5 read the text before the pass 4 corrections.
- Verdict: CONDITIONAL PASS. Critical 0, major 8, minor 9. The report states that no critical defect was found, so
  the audit does not have to be reported as incomplete on that ground.
- The reviewer's findings are its own; the main session did not re-verify them. The corrections were made by two
  correction agents that re-checked each claim against the repository. They were not reviewed by a further pass.

Corrections (2026-12-05), part 1: the testing audit, the test map and the testing diagram.

| Pass 5 item | Correction |
| --- | --- |
| Major 8 | `T_SQL` moved from "Runs in CI" to the on-request group in `diagrams/current/testing-boundaries.mmd` and in the `testing-boundaries` entry of `diagrams/index.json`, after `git grep test-sql -- .github package.json` at the baseline found nothing. |
| Minor 1 | `tools/architecture-audit/testmap.py` resolves package subpath exports (`./ru/*` included) and recomputed `protects`, `untestedProduction` and `untestedProductionDetail`: 164 files and 41 674 lines with no direct test import (was 169 and 44 040), `packages/i18n` 21 of 29; "untested" is defined once in `testing-audit.md` section 1 and excludes indirect exercise. |
| Minor 2 | The `lines` field of all 349 test entries was recomputed as the newline count at the baseline; the total is 56 442 (was 56 791) and every per-type line count in `testing-audit.md` section 3 was replaced. |
| Minor 3 | The ten Python `unittest` files run by `pnpm docs:check` (899 lines, 77 test methods) were added to the type table, a new section 3.10, the CI table and the map's new key `pythonTests`; the ship pull request path does not run them (`.github/workflows/ci.yml:114`). |
| Minor 4 | Importer counts reconciled to the `protects` numbers 157 (`design.ts`), 125 (the barrel) and 73 (`build.ts`) in `testing-audit.md`, with the cause of the old 152/123/72 stated once; the two-widths sentence names `tests/find-it/sheet-esc-nested.test.tsx:10` as the single-width file (119 of 120 use `WIDTHS`). "121 test files" was in the roadmap, not here (see part 2). |
| Minor 5 | Not applied: at the baseline `tests/fuzz.test.ts:685` is the `FUZZ_TIMEOUT` line and 684 is its comment, so the existing citation is correct. |
| Minor 8 | Section 6.6 names `tests/snapshots.test.ts:18` as a partial pin: outlines of every drawn panel of the 150 insertable catalog variants in one view; it does not pin doors (left out by `hideDoors`, contrary to the reviewer's "front boxes"), ids, roles, bands, millimetre positions, templates or sample projects. |
| Major 1 (`testing-audit.md` part) | Section 6.6 states that panel ids derive from random space ids (`src/core/cabinet.ts:310`, `src/core/design.ts:28`), gives three options (normalise by order of appearance, as `tests/panel-front-kind.test.ts:74` already does; stub `crypto.randomUUID`; fixed fixtures) and that determinism is checked by running the test twice; proposed, not built. |
| Major 3 (`testing-audit.md` part) | Section 6.4 records the fake-timer and fake-indexeddb interaction as read and the two approaches (a `toFake` list; or a mocked `libraryStore` with deferred promises), both labelled theoretical and not run. |

Where the repository contradicted the reviewer (part 1): the `FUZZ_TIMEOUT` line; the catalog pictures leave doors
out; `tests/panel-front-kind.test.ts` already holds normalised panel ids; `src/core/design.ts:165` is the interior
space of the corner defaults, not design creation.

Corrections (2026-12-05), part 2: the roadmap, the findings and the candidates.

Unit ids below are the roadmap's. The roadmap and `data/migration-plan.json` were regenerated with
`tools/architecture-audit/roadmap/mig_gen.py` (it ends `PROBLEMS []`); the findings pair and the candidates pair were
regenerated with the generators now kept in `tools/architecture-audit/generators/` (`candidates/gen.py`, then
`findings/gen.py`), each with a new step for this pass (`fixc5.py`, `fix5.py`). Nothing named below was built or run.

| Pass 5 item | Correction |
| --- | --- |
| Major 1 (roadmap, findings, candidates) | MU-02 states how ids are handled in the model golden: normalised by order of appearance, with the precedent `tests/panel-front-kind.test.ts:74` and `tests/project-rows-golden.test.ts:56`, and why the two other options (a stub of `crypto.randomUUID`; committed fixture documents) are weaker; its acceptance gains "determinism is checked by running the test twice", in two processes, the second with the write switch off. The same wording is in RC-17 (`requiredTests`, document and JSON) and in AUD-023 (`testing`), which also says what "every panel's id" in its title means. Proposed, not built. |
| Major 2 | The stored-model invariant and the undo property test left MU-01 and are the new unit MU-33 (size L, a judgement; baseline-protection, no dependency). It was verified that the catalogue has 108 entries (`src/store/assistantActions.ts:93`) and `EXCLUDED` 47 names (`src/store/assistantActions.ts:473`). MU-33 names the excluded actions the test adds by hand (`updateProject`, `addPiece`, `addPieceAt`, `insertTemplate`, `replaceItem`, `linkTemplate`, `fillRoom`, `editItem`, `backToProject`, `dropItemAt`, `placeAt`, `replaceDesign`, `restoreProjectTo`; each exists in the store), says that every catalogue entry needs a hand-made call, where the argument fixtures come from (`tests/assistant.test.ts:19`, `tests/assistant.test.ts:56`) and that a completeness case fails for an action in neither the table nor the skip list. AUD-004 (`testing`) says the same; its effort stays S with a sentence that S does not count the action table. MU-14 and MU-15 now depend on MU-33, and MU-25 depends on MU-33 instead of MU-01. No existing unit id changed. |
| Minor 9 | MU-33 names the sequence length (shorter than the cap of 100 steps; 30 proposed), reads the number of undo calls from the history array, keeps piece and project sequences apart because a drilled edit does not push to `past`, lists the flows left out, and adds one case that pins the cap. AUD-003 (`testing`) and RC-11 (`requiredTests`) name the two limits. |
| Major 3 | MU-01 no longer says "fake timers, the real store": it gives the two approaches of `testing-audit.md` section 6.4 (a `toFake` list with the real store and the fake IndexedDB; a mocked `libraryStore` with promises the test settles), labelled theoretical and not run, and says that case 1, case 6 and the failed-reopen case can only be written with the mocked `libraryStore`. The same is in AUD-002 and AUD-001 (`testing`), in RC-10 (`requiredTests`) and under the comparison table of AD-07 in `architectural-decisions.md` (the row the review cites at line 261 is AD-07's "Testing" row, not AD-03's). |
| Major 4 | `dependsOn` added: MU-09 on MU-02, MU-10 on MU-01, MU-07 on MU-04 (its third commit edits `src/ui/shell/EditorWork.tsx` and `src/ui/Inspector.tsx`). The two conditional lines ("if MU-02 has merged", "If MU-01 has merged") are unconditional. MU-08, MU-11 and MU-29 keep no baseline dependency and each states, in a new `ownProtection` field printed under its required tests, the pin it writes first inside the unit and why that is judged enough (MU-11 cannot wait for the browser record, which is gated). The generator now fails when a unit that edits production code has neither a baseline unit before it nor its own pin, and prints the table "Protection of the units that edit production code" (22 units, none unprotected); its existing check that no ungated unit depends on a gated one reports nothing. |
| Major 5 | MU-06 records two runs, the default harness mode (sheet record) and `CANVAS_DEFAULT=1` (canvas record), each with its pass count; `tools/lib/harness.mjs:39` to `tools/lib/harness.mjs:48` and `tools/lib/harness.mjs:58` were read, and the "70 of 94" figure is quoted as the repository's comment (`tools/lib/harness.mjs:35`), not as a run. MU-28 and MU-22 name the record of the kept side; MU-11 and MU-21 name the sheet record. MU-28 states that if the user refuses browser runs (D9) its acceptance cannot be met and it is not built, and MU-22 with it; the D9 row of the decisions table says the same. |
| Minor 4 (roadmap part) | MU-05 says 120 find-it test files and two helper files (counted at the baseline; was 121). MU-09 and MU-18 already said 157; RC-17 says 73 (was "about 72"); no text of the roadmap, the register or the candidates gave 152 or 123. A scale estimate by `git grep -l` was added to MU-05, labelled an estimate, with the counts this correction reproduced (25, 15, 66, 27, union 83, 119). |
| Minor 6 | MU-14 names the refusal table as the proposed file `tests/refusal-kinds.test.tsx`, lists it in `newFiles` and makes it the first commit, against the unchanged matcher. |
| Minor 7 | MU-03 and AUD-031 (`testing`) say that a new Dexie version also edits the hard-coded version assertions: 14 lines in 11 test files by `git grep -n "verno).toBe(13)" -- tests` at the baseline. |
| Unsupported claims | MU-01 to MU-05 and MU-33 each say in their preconditions that feasibility is unproven and the size a judgement. MU-04 names the canvas editor in jsdom (`src/ui/CanvasEditor.tsx:122`, `src/ui/CanvasEditor.tsx:342`, `src/ui/CanvasEditor.tsx:374`; zero boxes) and what happens to a row that cannot be observed; MU-05 says the same for its new find-it test. The roadmap's "How to read a unit" and "Not verified in this batch" sections and AD-16 list the unproven set-ups. |
| Side effect of regenerating | `editor-splitability.md` now says 100 importing test files for `src/core/types.ts` (was 99): the generator reads `data/test-map.json`, which part 1 recomputed. AD-16's context says 164 files with no direct test import (was 169), for the same reason, and its effort cell no longer says "S each". |

Where the repository contradicted the reviewer (part 2): the history cap is at `src/store/designStore.ts:185` and the
drilling test at `src/store/designStore.ts:181` (the review gives 186 and 180); `EXCLUDED` runs from line 473 to line
522 (the review gives 473 to 515); the row at `architectural-decisions.md:261` belongs to AD-07, not AD-03; the
exact pattern `expect(db.verno).toBe(13)` matches 5 lines in 5 files, and the eleven files are reached only with the
wider pattern above (14 lines); of the review's grep figures for MU-05, the second and third (36 and 54) were not
reproduced (15 and 66 with the patterns stated in the unit). The review's unit ids are the roadmap's; the ids
inside `tools/architecture-audit/roadmap/units.py` differ for seven units, because the generator renumbers them
in phase order.

Not corrected in part 2: nothing from the items assigned to it. Outside it: the diagram
`diagrams/target/migration-dependencies.mmd` was not redrawn for the three new dependency edges and the new unit
(the roadmap's table of differences from the diagram names them).

## Pass 6

Review: [pass-6.md](pass-6.md), corrections re-review from all eleven duties by a separate subagent, 2026-12-07 (gap
G-657). Verdict: CONDITIONAL PASS. Of 52 corrections from passes 3 to 5, 47 hold as stated, 5 in part, none is false.

Corrections (2026-12-07): Minor 1, the test files importing `src/core/types.ts` are 100 (`editor-splitability.md`
item 10, `data/refactoring-candidates.json`); Minor 2, 12 `buildModel` call sites in `designStore.ts`
(`data/state-ownership.json`); Minor 3, the assistant preview is RC-10's case 8, not a ninth case (MU-01 in
`migration-roadmap.md` and `data/migration-plan.json`); Minor 4, AUD-004's evidence names all four UI callers of
`buildModel`; the `AD07B` node reference names `MU13` after the diagram's redraw. Not corrected: the "at least seven
places" lower bound in `workflow-catalog.md:91` (true as written).
