# Goal report: Architecture audit and decomposition strategy — stage 2 (domain analyses)

- Goal: `goals/architecture-audit.md`
- Date: 2026-12-05
- Stage: 2 of 3
- Loops: 1 of 5
- Result: all command checks pass (C1 to C9, `AUDIT_STAGE=2`); manual checks have evidence except the pull request's
  CI, pending when this report was written
- Baseline commit: `ddd58af97be690e57ab149caecd7488cc2e07fe9` (unchanged from stage 1)

## Checks

| Id  | Result | Evidence                                                                                                                                                                                                                                             | Last changed |
| --- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| C1  | PASS   | `python3 -I tools/architecture-audit/check.py stage2`, exit 0 (`goals/reports/architecture-audit-checks.json`)                                                                                                                                        | loop 1       |
| C2  | PASS   | `check.py scope`, exit 0                                                                                                                                                                                                                              | loop 1       |
| C3  | PASS   | `node tools/architecture-audit/run.mjs --verify`, exit 0                                                                                                                                                                                              | loop 1       |
| C4  | PASS   | `pnpm typecheck`, exit 0                                                                                                                                                                                                                              | loop 1       |
| C5  | PASS   | `pnpm lint`, exit 0                                                                                                                                                                                                                                   | loop 1       |
| C6  | PASS   | `pnpm format && pnpm format:check`, exit 0                                                                                                                                                                                                            | loop 1       |
| C7  | PASS   | the three guard tests, exit 0                                                                                                                                                                                                                         | loop 1       |
| C8  | PASS   | `pnpm build`, exit 0                                                                                                                                                                                                                                  | loop 1       |
| C9  | PASS   | `pnpm docs:check`, exit 0                                                                                                                                                                                                                             | loop 1       |
| C10 | MANUAL | Review pass 2, perspective usability, separate subagent (`ecc-a11y-architect`, no shell): CONDITIONAL PASS, 0 critical, 7 major, 12 minor (`review/pass-2.md`). Corrections per defect in `review/iteration-log.md`; minor 7 corrected in part (L51) | loop 1       |
| C11 | MANUAL | Stage 2 asks (R4, R6, R7, R8, R10 bloat, R12 test map, R14 current diagrams): delivered. Unbuilt: diagrams are linted, not rendered (G-651); nothing was run, so every runtime statement is theoretical (G-656)                                       | loop 1       |
| C12 | MANUAL | Backlog row N470 and `## Progress` updated in the commit that adds this report                                                                                                                                                                        | loop 1       |
| C13 | MANUAL | Branch pushed; the pull request number is in backlog row N470 and `## Progress`; never reported here as merged or deployed                                                                                                                            | loop 1       |

## Batches run

| Batch | Agent                                   | Output                                                                                      |
| ----- | --------------------------------------- | ------------------------------------------------------------------------------------------- |
| S2-A  | ecc-code-explorer, saved by a writer    | `modules/core.md`, `modules/packages.md`                                                    |
| S2-B  | general-purpose                         | `modules/store.md`, `editor-state-map.md`, `data/state-ownership.json`                      |
| S2-C  | general-purpose                         | `editor-architecture.md`, `editor-component-map.md`, `modules/ui.md`, `data/component-tree.json` |
| S2-D  | general-purpose                         | `modules/viewer.md`, `modules/persist-online.md`, `modules/tooling.md`                      |
| S2-E  | general-purpose                         | `workflow-catalog.md`, `flows/` (41 files), `data/workflow-catalog.json`                    |
| S2-F  | general-purpose                         | `testing-audit.md`, `data/test-map.json`                                                    |
| S2-G  | general-purpose                         | `code-bloat-audit.md`, `data/bloat-candidates.json`                                         |
| S2-H  | general-purpose                         | `architecture-current.md`, `diagrams/index.json`, `diagrams/current/` (19 diagrams)         |
| S2-R  | ecc-a11y-architect                      | `review/pass-2.md` (saved verbatim by the main session)                                     |

The agent names for S2-A to S2-G are as the main session recorded them when the batches ran; where the goal file
named a read-only agent for a batch that writes files, a writing agent was used. That deviation is recorded in
`review/iteration-log.md`.

The pull request also carries stage 3 files written ahead of their stage (`editor-splitability.md`,
`data/refactoring-candidates.json`, `architecture-target.md`, `architectural-decisions.md`, `diagrams/target/`). The
stage 2 gate does not ask for them and they are not reviewed yet.

## What stage 2 covers (R20)

- Inspected: the 381 deep production files, each mapped to the document that analyses it
  (`data/coverage-manifest.json`: 381 analysed, 0 unanalysed); 357 components; 35 workflows; 349 test files.
- Measured: counts from the stage 1 data and from `git grep`, `wc -l` and scripts named in the documents. No runtime
  measurement.
- Verified: by the main session, the nine command checks above. By the reviewer and the correction agent, not re-run
  by the main session: about 130 citations read against the code, seven flows traced end to end, the corrections
  re-read against the code.
- Excluded: as in stage 1.
- Blocked: nothing.
- Unresolved: every statement about runtime behaviour (render counts, timings, data loss windows) is theoretical
  (G-656); diagrams are not rendered (G-651); the corrections of pass 2 were not reviewed by a second agent
  (`limitations.md`, L53); stage 2's "17 copies of `inProject`" is not reproduced by batch S3-A, which counts 10
  (left to the findings batch).

## Still failing

None of the stage 2 checks. Open for the goal: the rest of stage 3 (G-650).

## Changed files

`docs/research/2026-12-04-architecture-audit/`, `tools/architecture-audit/`, `goals/architecture-audit.md`,
`goals/reports/`, `docs/backlog.md`, `docs/adr/GAPS.md`.
