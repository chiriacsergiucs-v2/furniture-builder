# Goal: Smooth 3D drag on a phone

## Context

- Request (user 2026-12-08): "3D drag on a phone at 50 fps with no long task". Target approved by the user
  2026-12-08: the throttled (4×) drag averages at least 50 fps with no long task over 50 ms in **at least 8 of 10
  runs**. G-602 was closed as acceptable the same day (8 of 10 runs met it on 2026-12-07); this goal keeps that level
  and looks for the cause of the 55 ms first-drag task.
- Asks: A1 a research report on first-frame cost of WebGL drags (canvas resize, raycast, shader warm-up); A2 the
  target in at least 8 of 10 runs; A3 no visible regression in the phone editor; A4 bookkeeping and landing.
- Project profile (read 2026-12-08): as in `goals/project-edit-speed.md` (CLAUDE.md, `.claude/skills/build`,
  `.claude/skills/goal-runner`, `.claude/agents/`, `.github/workflows/ci.yml`, `.claude/settings.json`, burst on).
- Build skill: `build` — rule 8: a viewer performance change with no pending ADR. The 3D view stays lazy and
  select-only (ADR-014).
- Research: opted in by the user 2026-12-08.
- Orchestration: `goal-runner` runs the loop.
- Starting points (each read 2026-12-08): `tools/mobile-middle/drag-perf.mjs` (390 × 844, idle, drag 1× and 4×,
  wheel; `--json`, `--assert` exits 1 when the 4× drag misses the target; `firstLongTask` field, G-602);
  `tools/mobile-middle/with-preview.sh` (builds into a temp folder, serves, runs one command with `$URL`);
  `src/viewer/orbiting.ts` (lowers the drawing pixel ratio during a drag only when frames measure slow);
  G-602 in `docs/adr/GAPS-archive.md` (the render-target attempt measured worse, N434).
- Phases: research → `docs/research/2026-12-08-phone-drag-speed.md` (Inventory, Research with one `###` per source
  and a URL each, Comparison, Recommendation, `## Profile` with the first-drag CPU profile from `--profile`); build →
  the change in `src/viewer`; acceptance → the drag script and the phone editor script.
- Hard rules touched: the 3D viewer stays lazy, mounts only when visible and never edits (ADR-014); no new dependency
  with unknown licence or telemetry; no horizontal page scroll at 390 px.
- Stop conditions: a change that needs a new dependency or the network; headless numbers too noisy to tell a change
  (load average over 2: rerun on a quiet machine, else stop and report); a check failing for a cause outside the work.
- Mode: burst (CLAUDE.md).

## Agents

| Step       | Agent                 | Why                                               |
| ---------- | --------------------- | ------------------------------------------------- |
| Research   | general-purpose       | Web sources on WebGL first-frame and resize costs |
| Profile    | performance-optimizer | CPU profile of the first 300 ms of a drag         |
| Build      | performance-optimizer | Frame-time work in `src/viewer`                   |
| Acceptance | test-writer           | Keeps the drag and phone editor scripts current   |
| Review     | code-reviewer         | Did not write the code                            |

## Checks

1. C1: The research report exists with its sections and at least three sources with URLs.
   - Command: `f=docs/research/2026-12-08-phone-drag-speed.md; test -f $f && grep -q '^## Inventory' $f && grep -q '^## Research' $f && grep -q '^## Comparison' $f && grep -q '^## Recommendation' $f && grep -q '^## Profile' $f && [ $(grep -c 'https\?://' $f) -ge 3 ]`
   - Fix agent: general-purpose
2. C2: The 4× drag meets 50 fps with no long task over 50 ms in at least 8 of 10 runs on a fresh production build.
   - Command: `bash tools/mobile-middle/with-preview.sh 'n=0; for i in $(seq 1 10); do node tools/mobile-middle/drag-perf.mjs "$URL" --assert >/dev/null 2>&1 && n=$((n+1)); done; echo "met $n of 10"; [ $n -ge 8 ]'`
   - Fix agent: performance-optimizer
3. C3: The phone editor still passes its browser script (390 × 844 and 844 × 390).
   - Command: `bash tools/mobile-middle/with-preview.sh 'node tools/mobile-middle/find-it.mjs "$URL" /tmp/phone-drag-mm'`
   - Fix agent: mobile-fixes-implementer
4. C4: Type-check.
   - Command: `pnpm typecheck`
   - Fix agent: typescript-types-specialist
5. C5: Lint.
   - Command: `pnpm lint`
   - Fix agent: bug-fixer
6. C6: Format.
   - Command: `pnpm format:check`
   - Fix agent: bug-fixer
7. C7: Full test suite.
   - Command: `pnpm test`
   - Fix agent: bug-fixer
8. C8: Build.
   - Command: `pnpm build`
   - Fix agent: ecc-build-error-resolver
9. C9: Docs and ids.
   - Command: `pnpm docs:check`
   - Fix agent: technical-writer
10. C10: Review by a non-writer finds no open issue.
    - Evidence: `code-reviewer` findings list is empty, or every finding is fixed and re-reviewed.
    - Fix agent: performance-optimizer
11. C11: Bookkeeping: one backlog row with the 10-run counts before and after.
    - Evidence: the row in `docs/backlog.md` cites the C2 output.
    - Fix agent: technical-writer
12. C12: Landed: the pull request is merged with green CI (burst automerge).
    - Evidence: the pull request number and merge sha.
    - Fix agent: deployment-engineer

## Limits

Max loops: 5

## Report

goals/reports/phone-drag-speed-2026-12-08.md
