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
