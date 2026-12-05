# Browser regression baseline (MU-06)

Recorded 2026-12-05 for migration unit MU-06 (backlog N472, `goals/architecture-migration.md`). It is the
failing-before list for the units that remove a UI variant (MU-26, MU-27, MU-28): a script that fails here failed
before any of them. No script was fixed.

- Commit: `e5d7ddb865b7ec3cfcce9f70eca3efbd8f4b0f57` (`main`), in a clean worktree.
- Run 1, sheet record: `pnpm regress --jobs=3` (the harness default: sheet editor and step-by-step wizard).
- Run 2, canvas record: `CANVAS_DEFAULT=1 pnpm regress --no-build --jobs=3` (the app's own defaults), same build.
- Machine: a shared cloud sandbox with a software renderer, three scripts at a time. Some failures may be timing
  effects of that machine; this was not checked, so a failure here is not proof of a defect in the app.

| Run | Scripts | Pass | Fail | Timeout |
| --- | --- | --- | --- | --- |
| sheet | 101 | 47 | 54 | 0 |
| canvas | 101 | 16 | 84 | 1 |

Files: `summary-sheet.json`, `summary-canvas.json` (the runner's summaries), `failures-sheet.txt`,
`failures-canvas.txt` (every failing check as the runner printed it).

## Per script

| Script | Sheet | Canvas |
| --- | --- | --- |
| `tools/align-distribute/find-it.mjs` | FAIL | FAIL |
| `tools/ar/find-it.mjs` | FAIL | FAIL |
| `tools/arrange/find-it.mjs` | PASS | FAIL |
| `tools/assembly/find-it.mjs` | FAIL | FAIL |
| `tools/canvas-editor/find-it.mjs` | PASS | PASS |
| `tools/catalog-drop-3d/find-it.mjs` | PASS | PASS |
| `tools/catalog-finder/find-it.mjs` | PASS | PASS |
| `tools/catalog-flows/find-it.mjs` | FAIL | FAIL |
| `tools/catch-up/find-it.mjs` | PASS | FAIL |
| `tools/clearances/find-it.mjs` | FAIL | FAIL |
| `tools/compat-rules/find-it.mjs` | FAIL | FAIL |
| `tools/connections-typed/find-it.mjs` | FAIL | FAIL |
| `tools/connections/find-it.mjs` | FAIL | FAIL |
| `tools/control-rule/find-it.mjs` | PASS | FAIL |
| `tools/count-stepper/find-it.mjs` | PASS | FAIL |
| `tools/critique-bugs/find-it.mjs` | PASS | FAIL |
| `tools/divide-handles/find-it.mjs` | PASS | PASS |
| `tools/divide-lens/find-it.mjs` | FAIL | FAIL |
| `tools/doubled-top/find-it.mjs` | PASS | FAIL |
| `tools/drawer-shell/find-it.mjs` | PASS | FAIL |
| `tools/drill-select/find-it.mjs` | FAIL | FAIL |
| `tools/edge-band/find-it.mjs` | PASS | FAIL |
| `tools/editor-modes/find-it.mjs` | PASS | FAIL |
| `tools/editor-nav/find-it.mjs` | FAIL | FAIL |
| `tools/ensemble/find-it-adrs.mjs` | FAIL | FAIL |
| `tools/ensemble/find-it.mjs` | FAIL | FAIL |
| `tools/enter-and-focus/find-it.mjs` | PASS | PASS |
| `tools/enter-undo/find-it.mjs` | FAIL | FAIL |
| `tools/exploded-why/find-it.mjs` | FAIL | FAIL |
| `tools/fasteners/find-it.mjs` | PASS | FAIL |
| `tools/find-action/find-it.mjs` | PASS | PASS |
| `tools/gaps/find-it.mjs` | FAIL | FAIL |
| `tools/home/find-it.mjs` | FAIL | FAIL |
| `tools/kitchen-corners/find-it.mjs` | PASS | FAIL |
| `tools/kitchen-follow-ups/find-it.mjs` | FAIL | FAIL |
| `tools/lock-piece/find-it.mjs` | FAIL | FAIL |
| `tools/look-render/find-it.mjs` | FAIL | FAIL |
| `tools/material/find-it-bands.mjs` | FAIL | FAIL |
| `tools/material/find-it.mjs` | FAIL | FAIL |
| `tools/materials/find-it.mjs` | FAIL | FAIL |
| `tools/merge/find-it.mjs` | PASS | FAIL |
| `tools/mesh-edit/find-it.mjs` | PASS | FAIL |
| `tools/mobile-middle/find-it.mjs` | FAIL | PASS |
| `tools/model-size/find-it.mjs` | PASS | FAIL |
| `tools/models3d/find-it.mjs` | PASS | FAIL |
| `tools/more-menu/find-it.mjs` | PASS | PASS |
| `tools/move-3d/find-it.mjs` | FAIL | FAIL |
| `tools/move-to/find-it.mjs` | FAIL | FAIL |
| `tools/multi-select-views/find-it.mjs` | FAIL | FAIL |
| `tools/multi-select/find-it.mjs` | FAIL | FAIL |
| `tools/nesting-package/find-it.mjs` | PASS | PASS |
| `tools/output-lenses/find-it.mjs` | PASS | PASS |
| `tools/piece-editor-inputs/find-it.mjs` | PASS | FAIL |
| `tools/piece-list-drag/find-it.mjs` | FAIL | FAIL |
| `tools/piece-safety/find-it.mjs` | PASS | TIMEOUT |
| `tools/piece-size/find-it.mjs` | FAIL | FAIL |
| `tools/pin-and-deep/find-it.mjs` | PASS | PASS |
| `tools/plan-drag/find-it.mjs` | FAIL | FAIL |
| `tools/plan-snap/find-it.mjs` | FAIL | FAIL |
| `tools/prints-exports/find-it.mjs` | PASS | FAIL |
| `tools/problem-pins/find-it.mjs` | PASS | PASS |
| `tools/project-actions/find-it.mjs` | FAIL | FAIL |
| `tools/project-card/find-it.mjs` | FAIL | FAIL |
| `tools/project-drill/find-it.mjs` | FAIL | FAIL |
| `tools/project-undo/find-it.mjs` | PASS | FAIL |
| `tools/repairs/find-it.mjs` | FAIL | FAIL |
| `tools/replace/find-it.mjs` | PASS | FAIL |
| `tools/results-collapse/find-it.mjs` | PASS | FAIL |
| `tools/room-edit/find-it.mjs` | PASS | FAIL |
| `tools/room-glb/find-it.mjs` | PASS | FAIL |
| `tools/room-services/find-it.mjs` | PASS | FAIL |
| `tools/room-surfaces/find-it.mjs` | FAIL | FAIL |
| `tools/rotate-pack/find-it.mjs` | FAIL | FAIL |
| `tools/selection-look/find-it.mjs` | PASS | FAIL |
| `tools/settings-scroll/find-it.mjs` | PASS | FAIL |
| `tools/shapes/find-it.mjs` | PASS | FAIL |
| `tools/shell-shortcuts/find-it.mjs` | PASS | FAIL |
| `tools/shell/find-it.mjs` | FAIL | FAIL |
| `tools/side-panel/find-it.mjs` | FAIL | FAIL |
| `tools/size-tags/find-it.mjs` | PASS | PASS |
| `tools/space-picks/find-it.mjs` | PASS | PASS |
| `tools/stage-card/find-it.mjs` | FAIL | FAIL |
| `tools/start-new/find-it.mjs` | PASS | FAIL |
| `tools/template-revision/find-it.mjs` | FAIL | FAIL |
| `tools/texts-and-controls/find-it.mjs` | FAIL | FAIL |
| `tools/tool-row/find-it.mjs` | FAIL | FAIL |
| `tools/touch-targets/find-it.mjs` | PASS | PASS |
| `tools/trims/find-it.mjs` | FAIL | FAIL |
| `tools/turn-handle/find-it.mjs` | FAIL | FAIL |
| `tools/ui-audit-3d/find-it.mjs` | PASS | FAIL |
| `tools/ui-critique/find-it.mjs` | PASS | FAIL |
| `tools/ui-polish/find-it.mjs` | FAIL | FAIL |
| `tools/ui-review/find-it.mjs` | FAIL | FAIL |
| `tools/variables/find-it.mjs` | FAIL | FAIL |
| `tools/viewer-profile/find-it.mjs` | FAIL | FAIL |
| `tools/wall-background/find-it.mjs` | FAIL | FAIL |
| `tools/wall-fill/find-it.mjs` | PASS | FAIL |
| `tools/wall-picture-fit/find-it.mjs` | FAIL | FAIL |
| `tools/wizard-findings/find-it.mjs` | FAIL | FAIL |
| `tools/wizard-rework/find-it.mjs` | PASS | PASS |
| `tools/wizard/find-it.mjs` | FAIL | FAIL |

## What the failures look like

Of the 95 failing checks of the sheet run, 46 are `locator.click: Timeout 30000ms exceeded.`: the script waited for
a control it did not find. The cause was not investigated (MU-06 fixes no script): the scripts may be stale against
the current UI, or the sandbox may be too slow. Until someone looks, the browser scripts are a weak before-and-after
signal for the removal units; the jsdom find-it tests (`tests/find-it`, 529 tests at the app default after MU-05)
are the stronger one.
