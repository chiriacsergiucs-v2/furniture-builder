# Executive summary

This is a read-only architecture audit of the repository `chiriacsergiucs-v2/furniture-builder` at commit
`ddd58af97be690e57ab149caecd7488cc2e07fe9` (branch `main`, audit date 2026-12-04, recorded in
[data/baseline.json](data/baseline.json)), written on 2026-12-04 and 2026-12-05 against the specification in
[requirements.md](requirements.md). No production code was changed. The headline result: the layers of the code
base already point one way and its large editor files are leaves, so the audit recommends no new architecture. It
recommends making the present rules true and enforced, moving four responsibilities to the owner that should have
them, and writing tests before anything moves. It found no path that destroys saved work. Two of its 34 findings
are high, and both concern the code that saves and reopens the user's work: that code runs inside a status badge
([AUD-002](findings-register.md#aud-002)) and its failure paths are pinned by no test
([AUD-020](findings-register.md#aud-020)). Nothing was run in a browser, so every statement about run-time
behaviour is theoretical.

## Top findings

Severity, scores, effort and risk are judgements of the batch that wrote the register, not measurements
([limitations.md](limitations.md) L57). The register holds 0 critical, 2 high, 20 medium and 12 low findings. The
rank orders expected benefit, not urgency.

| Finding | Severity | Total | In one line |
| ------- | -------- | ----- | ----------- |
| [AUD-020](findings-register.md#aud-020) | high | 4.70 | The save and reopen code and three large editor files have no test that pins their behaviour by name |
| [AUD-002](findings-register.md#aud-002) | high | 5.55 | Autosave and start-up reopen are effects of a status badge in the top bar |
| [AUD-025](findings-register.md#aud-025) | medium | 6.20 | Three device flags keep two implementations of the wizard, the catalog and the phone editor alive (rank 1) |
| [AUD-015](findings-register.md#aud-015) | medium | 4.95 | "Save a new document, then open it" is written out at twelve UI sites |
| [AUD-027](findings-register.md#aud-027) | medium | 4.75 | Four editor files hold many components and concerns each |
| [AUD-003](findings-register.md#aud-003) | medium | 4.70 | The design store has no enforced write contract |
| [AUD-001](findings-register.md#aud-001) | medium | 3.85 | A failed start-up reopen is swallowed and the last-open pointers are rewritten (read, not reproduced) |

## The shape of the target

[architecture-target.md](architecture-target.md) proposes the present layers made true and enforced, in four
parts: pin the layer directions that already hold; remove dependencies that carry no behaviour; move saving,
"save then open", the selection context and store writes to the owner that should have them; and split large files
only along seams that exist, tests first. It adds no store, context, event bus, service layer or package. Each of
the 19 decisions in [architectural-decisions.md](architectural-decisions.md) weighs "do nothing", and seven choose
it in whole or in part. Of the 29 candidates in [editor-splitability.md](editor-splitability.md), 9 reduce
something, 8 only redistribute it, 10 end in "do nothing" and 2 were not evaluated.

## The first pull requests of the roadmap

[migration-roadmap.md](migration-roadmap.md) holds 33 proposed units in nine phases; 12 wait for a decision of the
user. None is scheduled: the repository builds a refactor only on the user's request. The recommended start:

1. **MU-01, store and saving characterization tests.** Tests only. It serves both high findings and is the first
   place where the plan meets a test set-up that nobody has tried (fake timers with the fake IndexedDB, or a mocked
   `libraryStore`).
2. **MU-04, editor characterization tests,** open at the same time as MU-01. Tests only; it unblocks the two
   ungated editor moves.
3. **MU-12, the autosave move,** once MU-01 has merged. It corrects [AUD-002](findings-register.md#aud-002).

MU-33 (the stored-model invariant and undo property tests, split from MU-01 in review pass 5, size L) is best
opened beside MU-01 and MU-04, because MU-14 and MU-15 wait for it. That any of these tests can be written as
described and passes on the unchanged code is unproven (L58).

## Inspected

- All 3358 tracked files of the commit are inventoried ([data/file-inventory.json](data/file-inventory.json)).
- 381 production TypeScript files are the deep-analysis set: 148 in `src/core`, 113 in `src/ui`, 41 in `src/store`,
  35 in the two packages, 22 in `src/viewer`, 9 in `src/persist`, 7 in `src/online`, 2 in `src/shared`, 2 entry
  files and 2 backend files. Each is mapped to the document that analyses it: 381 analysed, 0 unanalysed
  ([data/coverage-manifest.json](data/coverage-manifest.json)).
- 357 components, 74 state owners and 35 user workflows (all confirmed, 41 flow documents) are described; 349 test
  files and 10 Python test files are mapped to the production files they import.
- "Analysed" does not always mean "read in full": about a third of `src/ui` was read by lines, 78 component
  responsibilities were not checked against the body, and two candidates were not evaluated (L40, L41, L56).

## Measured

- Computed from the commit by `tools/architecture-audit/run.mjs`: lines, logical lines, cyclomatic and approximated
  cognitive complexity, nesting and longest function for the 381 files (9945 functions); an import graph of 861
  nodes and 5497 edges with four value-import cycles; fan-in, fan-out and depth
  ([complexity-metrics.md](complexity-metrics.md), [dependency-analysis.md](dependency-analysis.md)).
- Computed from the Git history: churn over 1776 commits and 40 churn-times-complexity hotspots.
- Measured once on one machine and stored, not re-verifiable: chunk sizes of a local build made without the deploy
  variables (L32), and duplication from `pnpm dups`.
- Calculated by reading, not counted by a run: model builds per store action ([modules/store.md](modules/store.md)).
- The repository's own figure, quoted and **not re-run**: backlog row N435 (`docs/backlog.md:489`) records 12.6 to
  18.5 ms for one edit of a 60-piece project, measured on 2026-11-27 (L62).
- Not measured: test coverage, render frequency, recalculation frequency, per-module bundle contribution, a
  cohesion index (see Unresolved).

## Verified

- **By the main session:** the gate and the repository checks only (goal checks C1 to C9: the stage gate, the scope
  check, `run.mjs --verify`, type-check, lint, format, three guard tests, build, docs check) for stages 1 and 2, as
  the two reports under `goals/reports/` record, and a few spot checks recorded in
  [review/iteration-log.md](review/iteration-log.md). For stage 3 it runs them after this summary.
- **By subagents:** every analytical claim was produced by a subagent. A different, separate reviewer subagent
  checked a sample of it; the main session did not re-verify the reviewers' reports.
- **Five review passes,** each by a separate subagent that wrote nothing it reviewed, each CONDITIONAL PASS:

| Pass | Perspective | Reviewer agent | Critical | Major | Minor |
| ---- | ----------- | -------------- | -------- | ----- | ----- |
| [1](review/pass-1.md) | reliability | `ecc-silent-failure-hunter` | 0 | 5 | 8 |
| [2](review/pass-2.md) | usability | `ecc-a11y-architect` (no shell) | 0 | 7 | 12 |
| [3](review/pass-3.md) | maintainability | `ecc-code-reviewer` | 0 | 8 | 10 |
| [4](review/pass-4.md) | performance | `ecc-performance-optimizer` | 0 | 6 | 6 |
| [5](review/pass-5.md) | testing, final gates | `ecc-pr-test-analyzer` | 0 | 8 | 9 |

- No critical defect was found in any pass, and none is open. The fate of each defect is in
  [review/finding-disposition.md](review/finding-disposition.md). Passes 4 and 5 ran at the same time, and the
  corrections made after passes 3, 4 and 5 were written by correction agents and reviewed by no further pass
  (L63, L64).
- **Not verified by anyone:** behaviour at run time. Nothing was run in a browser, and no test was written or run
  for the audit.

## Excluded

- 2977 files are inventory-only, each with its reason in the inventory: 1480 binary assets, 479 generated files,
  382 documents, 365 test files and 138 tool files (both parsed for the import graph and the test map, not
  complexity-audited), 64 configuration files, 54 vendored agent and skill files, 10 fixtures, and 5 production
  files that are not TypeScript (`index.html`, `src/styles.css`, three SQL migrations).
- Out of scope by the goal: any production change, any installed tool, any call to a remote backend, and the
  previous app. The 310 ADR files were inventoried and read only where a batch cited one (L29).

## Blocked

No stop condition ended the audit, no review pass ended in FAIL, and `limitations.md` needs no `## Blockers`
section. Five things could not be done under the goal's rules and are carried as open gaps under Unresolved: four
need a tool the repository does not have, and one needs a browser run that the goal allows only on the user's
request.

## Unresolved

- **Open gaps:** diagrams are linted, not rendered (G-651); no cohesion index (G-653); no per-module bundle
  contribution (G-654); no coverage percentage (G-655); no run-time measurement (G-656). Corrections after
  review passes 3 to 5 were not re-reviewed (G-657); cross-links and diagrams are partial (G-658). G-650, the ledger
  entry of the audit itself, was closed with the stage 3 delivery.
- **Limitations that matter most** ([limitations.md](limitations.md)): scores are judgement (L57); none of the
  proposed tests was written, and four feasibility questions are open (L58); the cycle results are simulations
  (L59); unit sizes are unknown until run (L60); the review was not strictly sequential and its last corrections
  are unreviewed (L63, L64); part of the package is edited by hand and cannot be regenerated (L67).
- **Requirement gaps that had no record** until [review/specification-diff.md](review/specification-diff.md) listed
  them (U1 to U9). They have limitation rows now and no gap id yet. Of the 125 requirement rows there, 93 are delivered,
  30 partly delivered, 2 not delivered and 0 not applicable.
- **Decisions the roadmap needs from the user** (D0 to D11 in [migration-roadmap.md](migration-roadmap.md)): which
  units to build at all (D0); what the app does after a failed reopen (D1); whether pending saves are flushed when
  the page is hidden (D2); which wizard, catalog layout and phone editor stay (D3, D4, D5); whether the CI skip
  rule changes (D6); whether CLAUDE.md's layout lines are edited (D7); what a backup contains (D8); a browser run
  on request (D9); whether the "on trigger" core units are built now (D10); which optimisations follow the
  measurement (D11).

## Final statement

The audit inspected every tracked file at the inventory level and all 381 in-scope production files at the level
described under Inspected. It measured what a syntax-level script and the Git history can give, and nothing at
run time. Its analysis was verified by sampling, by separate reviewer subagents, and its last corrections were not
re-reviewed. It excluded 2977 files from deep analysis, each with a reason. Nothing blocked it; five measurements
and the rendering of the diagrams remain open. It is complete in the sense of the specification's section 19 only
when the stage 3 gate passes and the coverage manifest says so; this summary does not make that claim. No
production code was modified.
