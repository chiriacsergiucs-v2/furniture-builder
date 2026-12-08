# Goal: Project edits feel instant on a 60-piece project

## Context

- Request (user 2026-12-08, picked from G-617): "Make project edits feel instant on a 60-piece project". Gap G-617: a
  project commit takes 13-24 ms on a 60-item project (architecture review I-03). Target approved by the user
  2026-12-08: one edit (commit plus the shared view) **under 16 ms median**. Measured 2026-12-08 in the sandbox:
  commit 13.16 ms, after 15.15 ms (`G487_LOG=1`, `tests/project-edit-time.test.ts`).
- Asks: A1 profile where the 60-piece edit spends its time; A2 a research report on caching approaches; A3 the edit
  under 16 ms median, the model unchanged (same panels, cut list and diagnostics); A4 bookkeeping and landing.
- Project profile (read 2026-12-08): instructions `CLAUDE.md`; build flow `.claude/skills/build/SKILL.md`; goal runner
  `.claude/skills/goal-runner/SKILL.md` (this format); agents `.claude/agents/`; checks `.github/workflows/ci.yml` and
  CLAUDE.md _Commands_; hooks `.claude/settings.json` (id collision, gaps, reply length); modes: burst on (CLAUDE.md
  _Toggleable rules_); records `docs/backlog.md`, `docs/adr/GAPS.md`, ids from `pnpm next-id`; landing CLAUDE.md _Git_.
- Build skill: `build` (+ `add-tests`) — rule 8: a performance change with no pending ADR; no model, document, Dexie or
  network change is expected (if one becomes needed, stop: it needs an ADR).
- Research: opted in by the user 2026-12-08.
- Orchestration: `goal-runner` runs the loop; the Agents table below is the agent choice.
- Starting points (each read 2026-12-08): `src/store/designStore.ts:309` `commitProject` (links, template sync, size
  locks, bindings, then `buildProjectModel`); `src/core/projectModel.ts:72` `buildProjectModel` (resolves placements,
  common and shared builds, then `placeItem` for every item, so every piece is rebuilt on every commit);
  `tests/project-edit-time.test.ts` (60-piece edit through `updateItem`, prints medians with `G487_LOG=1`, bound
  150 ms for CI); `tools/perf-measure/measure.mjs` (browser numbers, on request only).
- Phases: research → `docs/research/2026-12-08-project-edit-speed.md` (Inventory, Research with one `###` per source
  and a URL each, Comparison, Recommendation); profile → its numbers in that report under `## Profile`; build → the
  change in `src/core` or `src/store`; tests → equality tests that cached and fresh models match.
- Hard rules touched: every view is a projection of `buildModel()`/`buildProjectModel()` (ADR-004); never persist
  generated geometry (ADR-011); Zustand selectors return stable references; user input never throws (ADR-008);
  fuzz after geometry changes.
- Stop conditions: the change needs a model, document or Dexie shape change (ADR); a cached model differs from a fresh
  one in any test; timings too noisy to judge (load average over 2: rerun on a quiet machine, else stop and report;
  dry-run finding 2026-12-08); a check fails for a cause outside this work.
- Mode: burst (CLAUDE.md): automerge on green CI; skipped steps logged as `burst-skipped:` debt on the backlog row.

## Agents

| Step     | Agent                 | Why                                                          |
| -------- | --------------------- | ------------------------------------------------------------ |
| Research | general-purpose       | Web sources on memoised and incremental model builds         |
| Profile  | performance-optimizer | CPU profile of the 60-piece edit, names the hot functions    |
| Build    | performance-optimizer | Per-item caching or other change the profile supports        |
| Tests    | test-writer           | Cached equals fresh: panels, cut list, hardware, diagnostics |
| Review   | code-reviewer         | Did not write the code                                       |

## Checks

1. C1: The research report exists with its four sections and at least three sources with URLs.
   - Command: `f=docs/research/2026-12-08-project-edit-speed.md; test -f $f && grep -q '^## Inventory' $f && grep -q '^## Research' $f && grep -q '^## Comparison' $f && grep -q '^## Recommendation' $f && grep -q '^## Profile' $f && [ $(grep -c 'https\?://' $f) -ge 3 ]`
   - Fix agent: general-purpose
2. C2: A cached project model equals a freshly built one after edits (new test file).
   - Command: `pnpm exec vitest run tests/project-model-cache.test.ts`
   - Fix agent: test-writer
3. C3: One 60-piece edit is under 16 ms median in 2 of 3 runs.
   - Command: `n=0; for i in 1 2 3; do G487_LOG=1 pnpm exec vitest run tests/project-edit-time.test.ts --silent=false --reporter=verbose 2>&1 | grep -oE 'after [0-9.]+' | awk '{exit !($2<16)}' && n=$((n+1)); done; [ $n -ge 2 ]`
   - Fix agent: performance-optimizer
4. C4: Fuzz passes after the change.
   - Command: `FUZZ_N=30000 pnpm exec vitest run tests/fuzz.test.ts`
   - Fix agent: bug-fixer
5. C5: Type-check.
   - Command: `pnpm typecheck`
   - Fix agent: typescript-types-specialist
6. C6: Lint.
   - Command: `pnpm lint`
   - Fix agent: bug-fixer
7. C7: Format.
   - Command: `pnpm format:check`
   - Fix agent: bug-fixer
8. C8: Full test suite.
   - Command: `pnpm test`
   - Fix agent: bug-fixer
9. C9: Build.
   - Command: `pnpm build`
   - Fix agent: ecc-build-error-resolver
10. C10: Docs and ids.
    - Command: `pnpm docs:check`
    - Fix agent: technical-writer
11. C11: Review by a non-writer finds no open issue.
    - Evidence: `code-reviewer` findings list is empty, or every finding is fixed and re-reviewed.
    - Fix agent: performance-optimizer
12. C12: Bookkeeping: one backlog row with the measured medians; G-617 closed with the evidence.
    - Evidence: the row in `docs/backlog.md` and G-617 in `docs/adr/GAPS-archive.md` cite the C3 output.
    - Fix agent: technical-writer
13. C13: Landed: the pull request is merged with green CI (burst automerge).
    - Evidence: the pull request number and merge sha.
    - Fix agent: deployment-engineer

## Limits

Max loops: 5

## Report

goals/reports/project-edit-speed-2026-12-08.md
