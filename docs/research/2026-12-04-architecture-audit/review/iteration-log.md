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
| Minor 4 | Goal text corrected: the gate's link and citation check reads every markdown file present, later-stage partials included. Dropped anchors and the cap of 20 errors per check stay as they are, recorded in `limitations.md` (L26).         | main session |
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
