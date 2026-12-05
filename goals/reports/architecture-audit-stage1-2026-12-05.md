# Goal report: Architecture audit and decomposition strategy — stage 1 (baseline and data)

- Goal: `goals/architecture-audit.md`
- Date: 2026-12-05
- Stage: 1 of 3
- Loops: 1 of 5
- Result: all command checks pass (C1 to C9, `AUDIT_STAGE=1`); manual checks have evidence except the pull request's
  CI, pending when this report was written
- Baseline commit: `ddd58af97be690e57ab149caecd7488cc2e07fe9` (`main`, 2026-12-04); drift checked by fetch on
  2026-12-05: none

## Checks

| Id  | Result | Evidence                                                                                                                                                                                                                              | Last changed |
| --- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| C1  | PASS   | `python3 -I tools/architecture-audit/check.py stage1`, exit 0 (`goals/reports/architecture-audit-checks.json`)                                                                                                                         | loop 1       |
| C2  | PASS   | `check.py scope`, exit 0: the branch touches only the package, `tools/architecture-audit/`, `goals/` and the ledgers                                                                                                                   | loop 1       |
| C3  | PASS   | `node tools/architecture-audit/run.mjs --verify`, exit 0. It recomputes the git-derived sections only; churn, hotspots, tools, bundle and duplication are carried over (`methodology.md`, section 7.1)                                | loop 1       |
| C4  | PASS   | `pnpm typecheck`, exit 0                                                                                                                                                                                                               | loop 1       |
| C5  | PASS   | `pnpm lint`, exit 0                                                                                                                                                                                                                    | loop 1       |
| C6  | PASS   | `pnpm format && pnpm format:check`, exit 0                                                                                                                                                                                             | loop 1       |
| C7  | PASS   | `pnpm exec vitest run tests/dead-code.test.ts tests/core-boundary.test.ts tests/network-boundary.test.ts`, exit 0                                                                                                                      | loop 1       |
| C8  | PASS   | `pnpm build`, exit 0                                                                                                                                                                                                                   | loop 1       |
| C9  | PASS   | `pnpm docs:check`, exit 0                                                                                                                                                                                                              | loop 1       |
| C10 | MANUAL | Review pass 1, perspective reliability, separate subagent (`ecc-silent-failure-hunter`): CONDITIONAL PASS, 0 critical, 5 major, 8 minor (`review/pass-1.md`). Corrections and the one not made (minor 6) in `review/iteration-log.md` | loop 1       |
| C11 | MANUAL | Stage 1 asks (R1 to R3, R5, R10, R11): delivered or recorded. Unbuilt: G-653, G-654, G-655, G-656 (each cited in `limitations.md`); the seven unmeasured coupling kinds of R5 moved to batch S3-A                                      | loop 1       |
| C12 | MANUAL | Backlog row N470 and `## Progress` updated in the commit that adds this report                                                                                                                                                         | loop 1       |
| C13 | MANUAL | Branch `ccr-85a48bf3-18dved` pushed; pull request #393; never reported here as merged or deployed                                                                                                                                      | loop 1       |

## Batches run

| Batch | Agent                     | Output                                                                                                              |
| ----- | ------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| S1-A  | general-purpose           | `tools/architecture-audit/run.mjs` and its modules; the six stage 1 data files                                      |
| S1-B  | technical-writer          | `README.md`, `methodology.md`, `repository-inventory.md`, `dependency-analysis.md`, `complexity-metrics.md`, `limitations.md` |
| S1-R  | ecc-silent-failure-hunter | `review/pass-1.md` (saved verbatim by the main session), `review/iteration-log.md`                                  |

Review perspectives were drawn once for all five passes; the command and its output are in
`review/iteration-log.md`.

The pull request also carries stage 2 files written ahead of their stage (batches S2-A to S2-G and part of S2-H).
The stage 1 gate does not ask for them and they are not reviewed yet.

## What stage 1 covers (R20)

- Inspected: all 3,358 tracked files of the baseline commit are inventoried; 381 production TypeScript files are
  marked for deep analysis and parsed (syntax only, no type checker).
- Measured: lines, logical lines, cyclomatic and approximated cognitive complexity, nesting, longest function, fan-in
  and fan-out per deep file; the import graph (861 nodes, 5,497 edges, four value-import cycles); churn over the full
  history (1,776 commits reachable from the baseline, oldest 2026-10-10); chunk sizes of one local build; duplication
  from `pnpm dups`.
- Verified: by the main session, the nine command checks above. By the reviewer, not re-run by the main session: the
  inventory against `git ls-tree`, a sample of lines, fan-in, complexity, churn and about 45 citations.
- Excluded: 2,977 files are inventory-only, each with its reason in `data/file-inventory.json`.
- Blocked: nothing in stage 1.
- Unresolved: no cohesion index (G-653); no per-module bundle contribution (G-654); no coverage percentage (G-655);
  no runtime measurement (G-656); bundle sizes describe a build without the deploy environment variables
  (`limitations.md`, L32); the document tables cannot be regenerated by a script (`methodology.md`, section 9).

## Still failing

None of the stage 1 checks. Open for the goal: stages 2 and 3 (G-650); diagrams are linted, not rendered (G-651).

## Changed files

`docs/research/2026-12-04-architecture-audit/` (the package), `tools/architecture-audit/`, `goals/architecture-audit.md`,
`goals/reports/`, `docs/backlog.md`, `docs/adr/GAPS.md`, `docs/adr/GAPS-archive.md`.
