# Goal sweep: every goal in `goals/`

2026-12-23, `main` at `ba6fa6f`. Question: which goals are unfinished. Method: every `- Command:` check of the eight goal
files run on current `main` (a command not named in the table exited 0; for security-design-audit the shared typecheck,
lint, format, build and docs commands stand for C4–C6, C8 and C9, and C7 selects no files on `main`), plus each goal's report, backlog row and pull request. Sandbox Node is 22.24.0, not 24.

| Goal | State | Evidence |
| ---- | ----- | -------- |
| architecture-audit | finished | #393–#395 merged; C1, C3 failed only on the shallow clone, `OK` after `git fetch --unshallow` |
| mobile-middle-ground | finished | #325 merged; C1–C7, C10–C15 exit 0; C8 failed on the loaded machine; its command (`drag-perf.mjs --assert`) then met 9 of 10 runs at load 1.3; C9 names a removed script (below) |
| phone-drag-speed | finished | C2 met 5 of 10 at load average 3.3 (the test suite ran earlier on the machine), 9 of 10 at 1.3 |
| project-edit-speed | finished | all command checks exit 0 |
| room-glb-images-openings | finished | all command checks exit 0; #380 merged |
| room-glb-import | finished | all command checks exit 0; row N457 is still Partially done with its gaps (no report file in `goals/reports/`) |
| security-design-audit | finished | #510 merged; open items stay as G-724, G-725, G-726 |
| wizard-rework | **was unfinished** (C11), fixed here | `tools/wizard/find-it.mjs` looked for `img.thumb`; #470 made Start from a grid of `img.snap` tiles. After the fix `pnpm regress wizard`: 3/3 scripts passed |

`mobile-middle-ground` C9 runs `tools/canvas-editor/find-it.mjs`, removed by ADR-312 (#407, one phone editor). The check
is retired, not passed. The successor script `tools/one-phone-editor/find-it.mjs` passed 40/40; it was not compared item by
item with the old KEEP list.

The command checks were run before the one-line script fix. Not re-judged: the manual (`- Evidence:`) checks of the
finished goals; their reports and merged pull requests stand.
