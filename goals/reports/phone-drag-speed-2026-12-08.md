# Report: Smooth 3D drag on a phone

- Date: 2026-12-08
- Loops: 2 of 5 (loop 2 fixed the reviewer's findings)
- Result: all pass in the sandbox; C7 (full suite) and C12 (landed) are proven by the pull request's CI and merge

| Check | Statement | Result | Evidence | Loop |
| --- | --- | --- | --- | --- |
| C1 | Research report with its sections and 3+ sources | PASS | the C1 command exit 0; 8 sources with URLs | 2 |
| C2 | 4× drag meets the target in 8+ of 10 runs | PASS | `met 10 of 10`, exit 0, load average 0.28 to 0.86; before (origin/main) also 10 of 10 | 2 |
| C3 | Phone editor browser script | PASS | `tools/mobile-middle/find-it.mjs` 67/67 PASS, exit 0 | 1 |
| C4 | Type-check | PASS | `pnpm typecheck` exit 0 | 2 |
| C5 | Lint | PASS | `pnpm lint` exit 0 | 2 |
| C6 | Format | PASS | `pnpm format:check` exit 0 | 2 |
| C7 | Full test suite | CI | runs in CI on the pull request (burst mode: not run locally) | 2 |
| C8 | Build | PASS | `pnpm build` exit 0 | 2 |
| C9 | Docs and ids | PASS | `pnpm docs:check` exit 0 | 2 |
| C10 | Review by a non-writer | MANUAL PASS | code-reviewer: no blocker; 3 medium and 4 low findings on the report, all fixed in loop 2 (load note, profile scope, fate of fix G, citations, risk of fix A) | 2 |
| C11 | Bookkeeping | MANUAL PASS | backlog N511 with the before and after 10-run counts | 2 |
| C12 | Landed | CI | pull request with auto-merge (burst) | 2 |

## Outcome

The target already held on main (10 of 10), so no app code changed. The measurement gained `firstFrames` (Long
Animation Frames in the first 300 ms of a drag), so a returning first-drag task names its script. The 55 ms
first-drag task of 2026-12-07 did not reproduce and stays unexplained.

## Changed files and agents

- Loop 1: general-purpose (research), code-reviewer (review). The baseline, profile, C2 and C3 runs were made by the
  orchestrating session.
- Loop 2: the orchestrating session built fix G in `tools/mobile-middle/drag-perf.mjs` and fixed the report.
