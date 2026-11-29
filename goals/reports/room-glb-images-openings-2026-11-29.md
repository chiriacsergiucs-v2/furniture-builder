# Goal report: Room from 3D model, wall images for every wall and openings

Date 2026-11-29. Goal `goals/room-glb-images-openings.md`. Loops used: 2 of 5. Result: PARTIAL (C12 live-verify skipped under burst; see below).

| Check | Result | Evidence (run in this session) |
| ----- | ------ | ------------------------------ |
| C1 diagnosis report | PASS | `goals/reports/room-glb-images-openings-diagnosis.md` has Reproduction, Cause, Fix |
| C2 openings core | PASS | `tests/room-openings.test.ts`, `tests/core-boundary.test.ts` |
| C3 room features and outlines | PASS | `tests/room-glb*.test.ts`, `tests/room-floor.test.ts`, `tests/room.test.ts` |
| C4 all walls drawn (jsdom) | PASS | `tests/find-it/room-glb.test.tsx` |
| C5 old projects load | PASS | `tests/persist.test.ts` and related |
| C6 typecheck | PASS | `pnpm typecheck` exit 0 |
| C7 lint and format | PASS | `pnpm lint`, `pnpm format:check` exit 0 |
| C8 build, dead code, bundles | PASS | `pnpm build` exit 0; `tests/dead-code.test.ts`, `tests/bundle-boundary.test.ts` |
| C9 Chromium script | PASS | `pnpm regress room-glb --no-build`: 36 of 36 checks |
| C10 docs and ids | see CI | `pnpm docs:check` run before the push |
| C11 independent review | PASS | `code-reviewer` and `ecc-silent-failure-hunter`; findings fixed in loop 2 |
| C12 records and pull request | PARTIAL | backlog row N459, gaps G-632, burst marker for live-verify; pull request #380 |

Agents: loop 1 `problem-investigator` (diagnosis), `typescript-types-specialist` (core), general-purpose (glue, UI, script); loop 2 reviewers then the glue agent for the fixes.

Still open: G-632, G-630, G-626. Not verified: the wall pictures in the 3D view and mirroring against the plan on a real scan.
