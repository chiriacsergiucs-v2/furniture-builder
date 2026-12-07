# Run-time measurement (2026-12-07)

First run-time numbers for the audit (gap G-656, limitations L24). Measured in headless Chromium against the Vite dev
server at commit `origin/main` of 2026-12-07 by `tools/perf-measure/measure.mjs` (browser-on-demand); raw numbers in
[data/runtime-measurement.json](data/runtime-measurement.json). The page imports the source modules, so the store
instance is the app's own (`sameStore: true`). These are development-build numbers (React in development mode, no
minification); a production build is faster. Timer resolution in the page is 0.1 ms.

## buildModel per template (40 runs after 5 warm-up runs)

| Template | Panels | Median ms | p95 ms | Max ms |
| -------- | -----: | --------: | -----: | -----: |
| chest | 30 | 0.2 | 0.6 | 2.6 |
| bookcase | 10 | 0.0 | 0.1 | 0.1 |
| base-door | 8 | 0.0 | 0.2 | 2.3 |
| sideboard | 30 | 0.1 | 0.3 | 0.5 |
| wardrobe | 15 | 0.1 | 0.4 | 0.4 |
| wall-cabinet | 8 | 0.1 | 0.2 | 0.3 |
| corner-blind | 15 | 0.0 | 0.1 | 0.1 |
| corner-l | 15 | 0.1 | 0.2 | 0.4 |
| panels | 1 | 0.0 | 0.1 | 0.2 |
| desk-pedestal | 26 | 0.1 | 0.2 | 0.5 |
| desk-gables | 4 | 0.0 | 0.1 | 0.1 |

`buildProjectModel` for a project of 11 pieces (every template once): median 0.5 ms, p95 3.8 ms (20 runs).

## Per store action

Counted from the call until 600 ms of quiet: store notifications, new `model` and `projectModel` objects (rebuilds),
16.7 ms frames in which the page's DOM changed, and long tasks (over 50 ms, PerformanceObserver).

| Action | Notifications | Model rebuilds | Project model rebuilds | DOM update frames | Sync ms | Long tasks ms |
| ------ | ------------: | -------------: | ---------------------: | ----------------: | ------: | ------------- |
| piece: updateCabinet height 800 | 1 | 1 | 0 | 2 | 0.9 | 81 |
| piece: updateCabinet height 900 | 1 | 1 | 0 | 2 | 0.7 | none |
| piece: rename | 1 | 1 | 0 | 2 | 1.5 | none |
| piece: undo | 1 | 1 | 0 | 2 | 1.1 | none |
| project: addPiece chest (11 pieces) | 3 | 0 | 1 | 5 | 1.3 | 231 |
| project: undoProject | 1 | 0 | 1 | 4 | 1.5 | 81 |

## What this shows

- `buildModel` and `buildProjectModel` are not where time goes: well under a frame for every template and an
  11-piece project. Each action rebuilds the model once (no repeated rebuilds per action); a rename also rebuilds it.
- The cost is in rendering: the first edit of a piece and the project edits take one long task of 81 to 231 ms (in the
  development build), while the store work itself is under 2 ms.
- Not measured: React component render counts (they need a profiling build or React DevTools), the 3D view (closed
  during the run), and a production build. MU-24 keeps those.
