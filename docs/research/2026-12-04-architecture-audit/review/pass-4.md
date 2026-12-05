# Review pass 4

Verdict: CONDITIONAL PASS
Perspective: performance
Reviewer context: separate subagent (ecc-performance-optimizer)

Summary: the audit is careful about labelling. Every run-time statement I sampled carries "theoretical", "not measured" or "verified by reading". The roadmap sequences correctly (MU-24 measures, MU-25 is gated on it). The defects are these. The audit says nothing was ever measured, but the repository already holds a recorded measurement of the exact path (N435). Several "how often" claims drop a condition that the code shows. One statement (architecture-current.md:478) is wrong. Some performance scores contradict the register's own definition of a score. MU-24 is not yet concrete enough to act on. No critical defect: no fabricated measurement, and I found no claim that would by itself send an optimisation the wrong way. Nothing was run by me, and no file was edited.

## Critical defects

None.

## Major defects

**M1. A recorded measurement of the commit path exists in the repo and the audit never cites it.**
- Where:
  - `modules/store.md:278-285` (ST-03: "cost was not measured")
  - `findings-register.md:341` (AUD-005)
  - `findings-register.md:1265`
  - `limitations.md` L24/L36 and G-656 ("every statement about run-time cost is theoretical")
  - `architecture-target.md:307-308`
  - `migration-roadmap.md:854-882` (MU-24)
- Evidence:
  - `docs/backlog.md:489` (N435) records a measurement: a 60-item project edit through `commitProject` took a median of 12.6-18.5 ms for the commit, plus 1.2-1.6 ms per mounted `useView()`, against the user's 10 ms threshold.
  - `tests/project-edit-time.test.ts:1-4` and `:60-70` keep the harness. It prints medians when `G487_LOG=1`.
  - The audit cites only the file's single 150 ms assertion (`:83`). It never cites N435's numbers, and `grep N435` over the package finds nothing.
  - `architecture-target.md:307-308` says the measurement "needs a browser or a benchmark the repository does not have". That is false: the Vitest harness is exactly such a benchmark. It runs in the sandbox.
- Why it matters: the number is old (2026-11-27, before ADR-221's placement cache and later changes). It is repo-reported, not run here. It still bears directly on AUD-005 and ST-03 priority: a roughly 13-18 ms edit at 60 pieces is above one 60 Hz frame.
- Fix: cite N435 as prior, unverified-here evidence in AUD-004, AUD-005, ST-03 and L24. Correct the `architecture-target.md` sentence. Name `tests/project-edit-time.test.ts` (with `G487_LOG`) as the starting harness for MU-24 part A.

**M2. `architecture-current.md:478` is wrong, and it contradicts the audit's own `editor-splitability.md:511`.**
- Claim: "Two callers with different overrides evict each other (theoretical)".
- Code: `src/store/useView.ts:211` is `return override ?? viewOf(...)`. An override never enters `viewOf`, so it cannot evict the shared slot (`useView.ts:123`).
- The only override provider is `src/ui/ShareDialogs.tsx:298-302`. All other callers pass the same store inputs.
- Fix: delete or reword the row. The slot can thrash only if two callers pass different inputs, and no such caller exists.

**M3. "The model is built several times per edit" omits the item cache, and one condition is dropped.** The direction is right; the asymmetry is understated.
- `src/core/projectPlace.ts:179-197`: `placeItem` is cached per item object (ADR-221). `buildProjectModel` therefore rebuilds only changed or option-changed pieces.
- `src/store/useView.ts:147-150`: `makeView` calls uncached `buildModel(item.design)` for every item whenever a fastener edge is typed. This is the O(N)-per-edit part, and no document says so.
  - AUD-004 gives only "grows with N".
  - ST-03 says `buildProjectModel` "has already built the same pieces" without saying it is cached.
- `workflow-catalog.md` section 1 lists `sizeLock.ts:81` as an unconditional caller. In the code (`sizeLock.ts:95-131`, `resizeBlocked` and `sizeLockBlocked`) it builds only when the changed piece has locked axes, or carries a locked piece. `flow-dimension-change.md` issue 1 states the condition correctly; the catalogue drops it.
- ST-03's last bullet ("A drilled piece is built by `drillView`") is unconditional. `designStore.ts:297` returns early when `item.design === design`.
- Fix: state the three conditions, and state that `makeView` is the per-item O(N) rebuild next to a cached `buildProjectModel`.

**M4. The nesting claim ("runs after every edit", `workflow-catalog.md` section 2 and the AUD-006 title) omits the debounce, the worker and what stays on the main thread.**
- The effect debounces 250 ms, trailing (`src/ui/useNesting.ts:54-56`), so a burst of edits yields one run. The work is in a Web Worker (`packages/nesting/src/client.ts:8-9`).
- It also skips when `blocked` (`useNesting.ts:24-27`).
- AUD-006's evidence list does mention the debounce. The title and catalogue section 2 do not.
- AUD-006 and the catalogue say "two mount points". They are exclusive by `phone`: `src/ui/shell/AppBar.tsx:379` renders `!phone`, and `src/ui/shell/EditorWork.tsx:586-591` renders `phone`. At most one chip mounts. The duplicate-worker claim holds only with the Sheets tab (`Sheets.tsx:19`), the Shopping tab (via `useEstimate`) or the client print sheet (`PrintClient.tsx:24`).
- Main-thread costs of the run are not mentioned:
  - `view.jobs()` runs on the main thread inside the timeout (`useNesting.ts:30`).
  - `setState('running')` then `'done'` re-renders every consumer.
  - The `sheets` change recomputes `shoppingList` and `estimate` (`src/ui/useEstimate.ts:83-107`). That is a second derived pass per settled edit.
  - Without a worker (the catch path, `useNesting.ts:49-51`), `nest` runs synchronously on the main thread.
- Fix: retitle ("after each settled change of the derived view"). Add the debounce, the worker, the mount exclusivity and these main-thread parts to AUD-006 and the catalogue. This also makes MU-24's second test (`nesting-run-count.test.tsx`) target the right quantity.

**M5. Bundle and precache statements are incomplete on "what loads when" and "what is precached".**
- (a) `src/ui/viewChoice.ts:30`: the default view is `both` from 1500 px, and 3D mounts when `has3d && shows3d && active` (`EditorWork.tsx:336`). On a wide screen, opening the editor therefore fetches `three` (1,661,533 B), `react-three` (180,333), `Viewer3D` (82,834) and `Line2` (43,959), about 1.97 MB raw and about 546 kB gzip (sums of `complexity-metrics.md` section 7.2). The text says only "three stays out of the first load".
  - That is true for the first screen and for phone and narrow widths. It is not true for the editor path at 1500 px and wider. `complexity-metrics.md` section 7.1 and the "Reading" bullets, `architecture-current.md:395`, and `AUD-033` should say it.
  - These are build-audit sizes (L32).
- (b) The precache is described as "all 7,732,211 bytes of JavaScript" (`complexity-metrics.md:527-531`). `vite.config.ts:46-49` also precaches css, html, svg and woff2. That includes the 150 catalog SVGs (655,436 B, `metrics.json` `otherFolders`) and the 20 woff2 files (279,912 B). `tests/precache.test.ts:17-20` records a measured precache of 160 entries and 8,625,254 B, and the audit never cites it.
  - It also asserts that `three`, `react-three` and `Viewer3D` are precached (`:30-37`), so a returning or installed user downloads them in the background regardless of the lazy boundary.
- (c) `code-bloat-audit.md:417` ("whether `.woff` files are precached... was not read") is answered by `vite.config.ts:46`: the glob is `woff2` only, so `.woff` is not precached. `code-bloat-audit.md:387` ("precache list was not read") is answered by the `**/*.js` glob. `modules/viewer.md:402` still says chunk sizes are "not measured", although `complexity-metrics.md` section 7.2 measured them.
- Fix: add (a) and (b), label the sums as audit-build, and close the three "not read" items with the config lines.

**M6. Several performance scores contradict the register's own rule, and some have no mechanism.**
- The rule is at `findings-register.md:56-62`: a score is the benefit of the recommended correction, and any score above 0 is a theoretical ceiling. The ceiling is stated clearly there. Not every per-finding line repeats it.
- Full list (`scores.performance` in `data/findings.json`; the other 23 findings are 0):

| Finding | Score | Verdict |
| --- | --- | --- |
| AUD-001 | 0 | fine |
| AUD-002 | 1 | indefensible: the reasoning at `findings-register.md:243` says "small bloat and performance effect", but moving autosave out of a badge has no speed mechanism |
| AUD-003 | 1 | self-contradictory: `:282` says "nothing gets faster" |
| AUD-004 | 4 | not defensible by the rule: the recommended correction is "do nothing structural plus an invariant test", and reuse only "with a measurement" (`:309`). Lower, or say the 4 scores the conditional optional step |
| AUD-005 | 1 | no mechanism: the correction is a golden test, and option (c), dirty flags, is rejected |
| AUD-006 | 6 | defensible only as a ceiling: it is measure-first, the effort is S, it is debounced and in a worker (M4), and the severity is low. The highest score in the register for an unmeasured, off-main-thread job is generous next to AUD-033's 4 |
| AUD-010 | 1 | no mechanism: re-exports |
| AUD-025 | 2 | reasoning "less code in lazy chunks" (`:946`); `EditorWork` is in the 1.29 MB `App` chunk, and only `CatalogPage` (30 kB) is lazy |
| AUD-027 | 1 | no mechanism: the verdicts redistribute code |
| AUD-030 | 1 | plausible (bytes in `App`), unquantified |
| AUD-033 | 4 | a 21,015 B gzip table, precached anyway; the finding itself says the returning-user effect is small. 4 of 10 on a "largest improvement" scale is high next to the 546 kB 3D set |
| AUD-034 | 1 | acceptable: one IndexedDB write |

- Fix: lower or justify AUD-002, 003, 005, 010 and 027 (each to 0 or a stated mechanism), re-reason AUD-004 and AUD-033, and re-total.

## Minor defects

- **Counts.**
  - `modules/store.md:152`, `architecture-current.md:164` and `architecture-current.md:490` say 495 hook calls "in 73 files". My count: 495 `useDesign(` calls outside `src/store` (matches), but in 60 files. 73 files reference the symbol (including `getState` and `setState` users).
  - `modules/store.md:269` says 14 `buildModel(` and 4 `buildProjectModel(` "in `designStore.ts`". My counts: 12 and 4 in `designStore.ts`; 13 and 4 across `src/store` (with `useView.ts:150`). That gives 17, which is what AUD-004 reports. ST-02's "18 call sites" is unreconciled.
- **"Every subscriber re-renders on every edit"** (`architecture-current.md:164-165`): a `design` selector does not change on a project edit when no piece is drilled. The statement is theoretical and the direction is right, but "every" is too strong.
- **`commitProject` passes.**
  - "All nineteen run for any change" (AUD-005): `pieceLocksBlocked` is the right side of `??` (`designStore.ts:327`) and is skipped when `sizeLockBlocked` refuses. A refusal also returns before passes 5-19.
  - Many passes return the same project when nothing changes (for example `restagger`'s comment at `designStore.ts:117-120`, and `propagateLinks`' and `setSizeLocked`'s contracts). Whether each pass walks the whole project was not read. "Cost grows with project size" (`architecture-current.md:491`) is therefore not established per pass. It is established only for `syncRef` (mapped over all items) and for N435's total.
- **Complete omission of the per-pointer commit path.** `modules/viewer.md:237` and `src/viewer/wallDrag.ts:101`: Move walls runs `editRoomWall` with `amend` on every 10 mm step, which means one `commitProject` plus `buildProjectModel` per pointer step. The audit's own draft finding is not in the register, in MU-24's flows or in MU-25. Next to N435's 12-18 ms, this is the highest-frequency candidate.
- **Open question the code answers.** `modules/viewer.md:350-351` asks whether `buildModel` returns new `Panel` objects. It does: `build.ts:22+` always allocates (`partial.panels.map`).
  - The single-piece `model` therefore gets new `Panel`s on every `commit`. The `WeakMap` caches (`sceneGeometry.tsx:31`, `:77`) miss for profiled and shaped boards on each edit, and no `dispose()` exists on those geometries (`viewer.md` section 9).
  - In project mode, `placeItem`'s cache preserves identity for unchanged items, so the caches can hit.
  - This is a code-evident geometry churn and possible GPU-buffer retention per edit. It is in no finding and not in MU-25.
- **Labelled "theoretical" though the code proves it.**
  - `flow-geometry-recalc.md` issue 5: the whole-project cut list is computed inside render (`useView.ts:132`/`viewOf`) is a structural fact. Only the duration is unknown.
  - AUD-004's "piece builds grow with N when fixings are on" is proven by the loop at `useView.ts:147-150` plus an uncached `buildModel`. Only the cost is theoretical.
- **`architecture-current.md:404`**, "91 whole-object selectors (measured, stage 1) are stable but wide": fine.
- **Not reported as defects, noted for completeness.** The `AUD-006` and `AUD-033` evidence lines I checked are all within the files and match their quoted text.

## Unsupported claims

| Claim | Where | Problem |
| --- | --- | --- |
| "needs a browser or a benchmark the repository does not have" | `architecture-target.md:307-308` | contradicted by `tests/project-edit-time.test.ts` |
| "Two callers with different overrides evict each other" | `architecture-current.md:478` | contradicted by `useView.ts:211` |
| "495 hook calls in 73 files" | `modules/store.md:152` and others | 60 files call the hook |
| "14 `buildModel(` in `designStore.ts`" | `modules/store.md:269` | counts 12 in `designStore.ts`, 13 in `src/store` |
| `sizeLock.ts:81` listed as an unconditional caller | `workflow-catalog.md` section 1 | conditional on locked axes or a carried locked piece |
| "chunk sizes are not measured" | `modules/viewer.md:402` | measured in `complexity-metrics.md` section 7.2 |
| "`buildProjectModel` has already built the same pieces" | ST-03 | true but cached per item; the point is that `makeView` is the uncached O(N) part |
| the three-column bundle sums | `complexity-metrics.md` section 7.1 | arithmetic recomputed and correct (1,733,909 B; 544,640 B gzip); labelled audit-build and derived, which is correct. Not a defect |

## Missing requirements

Performance sub-bullets of requirement sections 10, 11, 15 and 16 (`requirements.md:147`, `:263-287`, `:396`, `:414`):
- **Section 10, "Rendering costs": delivered.** See `editor-architecture.md` section 13 and `modules/viewer.md` section 8, labelled theoretical. The viewer's re-render, rebuild, per-frame and disposal inventory is thorough and I found no false line in it.
- **Section 11, bundle contribution:** delivered as chunk-level data. The per-module part is recorded as not measured (L18, G-654). Correctly recorded.
- **Section 11, render and recalculation frequency:** recorded as not measured (G-656), which is honest.
  - "Measure *or calculate* where tooling permits" is only partly met. There is no static table of builds per store action (`commit`, `commitProject`, `restagger`, `makeView`, `drillView`). It is derivable from reading and would be a calculation, not a measurement. ST-03 is qualitative, and MU-24 proposes the counts as tests.
- **"Distinguish observed performance problems from theoretical risks":** delivered.
- **Section 11 (n.b.) complexity as performance evidence:** no document does this. `complexity-metrics.md:17` and `:553-556` explicitly refuse it. `editor-architecture.md:494` ("not a finding of slowness") is the same. No hotspot ranking is used as a speed signal. Pass.
- **Section 12, "Performance tests":** delivered in `testing-audit.md` section 3.7.
- **Section 15 performance weight:** delivered with the ceiling rule. The scores themselves have the defects in M6.
- **Section 16, "Performance optimization" phase:** delivered (MU-24, MU-25). MU-24 detail below.

**Missed structure:**

| Mechanism | File:line | Status in the audit |
| --- | --- | --- |
| Recorded measurement and harness | `docs/backlog.md:489`, `tests/project-edit-time.test.ts:1-4` | missing (M1) |
| Placement cache by item | `projectPlace.ts:179-197` | mentioned, but its asymmetry with `makeView` is not |
| Precache composition and the budget test | `vite.config.ts:46-49`, `tests/precache.test.ts:17-37` | missing (M5) |
| Default 3D mount at 1500 px | `viewChoice.ts:30`, `EditorWork.tsx:336` | missing (M5a) |
| 2.7 MB seller catalogue parsed as a JS module when first used (`src/core/sellers/index.ts:21`) | not in any finding, MU-24 or MU-25 | main-thread parse cost unmentioned; only its bytes are |
| `useDeferredValue`/`startTransition` absent from the edit path (used only in `wizardParts.tsx:546`) | not stated | omission; relevant for an O(N) commit during render |
| Per-step wall drag commit | `wallDrag.ts:101` | in `viewer.md` only |
| Geometry caches that miss for the single-piece model | `sceneGeometry.tsx:31` | left open (see Minor defects) |

Not missed: `frameloop="demand"`, the orbit-quality budget, pooled materials and their sweep, the 400 ms autosave debounce, the 100-entry history, worker creation and termination, and the `WeakMap` caches are all documented.

## Required corrections

1. `modules/store.md` (ST-03, subscribers line, ST-02), `findings-register.md` (AUD-004, AUD-005, the line at 1265), `limitations.md` (L24, L36): cite N435 / `tests/project-edit-time.test.ts` as prior, repo-reported, not re-run here. Fix the counts to 495 calls in 60 files, and 12 `buildModel(` in `designStore.ts` (13 and 4 in `src/store`).
2. `architecture-target.md` section 6.2 (lines 307-308): replace the "benchmark the repository does not have" sentence.
3. `architecture-current.md:478`: remove or correct the "overrides evict" row.
4. `workflow-catalog.md` section 1, `modules/store.md` (ST-03), `findings-register.md` (AUD-004): add the three conditions (size-lock builds only with locks; `drillView` builds only when the item differs; `makeView` builds all items while `buildProjectModel` is item-cached).
5. `workflow-catalog.md` section 2 and `findings-register.md` (AUD-006 title and text): add the 250 ms debounce, the worker, the exclusivity of the two chips by `phone`, the main-thread parts (`view.jobs()`, state changes, `shoppingList` and `estimate` recompute) and the synchronous fallback.
6. `complexity-metrics.md` sections 7.1 and 7.2, `architecture-current.md:395`, `findings-register.md` (AUD-033): state that at 1500 px and wider the editor fetches the 3D chunks immediately (about 1.97 MB raw / 546 kB gzip, audit build). State that the precache also holds css, html, svg and woff2 (and cite `tests/precache.test.ts:17-20`: 160 entries, 8,625,254 B), and that the 3D chunks are precached. Close the three "not read" items (`code-bloat-audit.md:387`, `:417`, `modules/viewer.md:402`) from the config.
7. `findings-register.md` and `data/findings.json`: fix the performance scores of AUD-002, 003, 005, 010 and 027 (each to 0 or a stated mechanism), and re-reason AUD-004, AUD-006, AUD-025 and AUD-033; recompute totals and ranks.
8. `migration-roadmap.md` MU-24 (and `data/migration-plan.json`):
   - Name the flows: size edit of a piece, move of a project piece, wall drag per pointer step, undo, project open, and one edit with fastener edges set.
   - Name the fixture. Reuse `project60()` from `tests/project-edit-time.test.ts` (60 pieces) and add a small and a large size.
   - Say that commit durations are available in the sandbox through Vitest (`G487_LOG`), not only in a browser. Part A can then give CPU timings for `commit`, `commitProject`, `makeView` and `shoppingList`.
   - Name the device class (a throttled mid-range phone profile, or a stated CPU multiplier) and report the median and p90 of a stated number of runs.
   - State thresholds: for example the user's existing 10 ms from N435, plus a frame budget of 16 ms for the drag. State what decides MU-25, for instance "build item X only if its measured median exceeds Y".
   - For the first-load number, require a build with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (L32), or label the number as audit-build.
   - AUD-033's size is already measured (21,015 B gzip); only the wire time is open.
9. `migration-roadmap.md` MU-25 (and AUD-006/AUD-004 text): add or explicitly exclude, with evidence, the viewer geometry caches and disposal (single-piece `model`), the per-pointer wall-drag commit, and the deferral of the nesting-triggered `shoppingList` recompute. Keep every item conditional on MU-24.
10. `modules/viewer.md` lines 350-351: answer the `Panel` identity question from `build.ts:22` and `projectPlace.ts:179-197` instead of leaving it open.

## Evidence

**Checked (read in the code at the baseline; `git diff ddd58af HEAD -- src packages tests` is empty):**
- `src/store/designStore.ts:115-138, 140-215, 262-300, 300-420, 495-510`
- `src/store/useView.ts:100-212`
- `src/core/build.ts:15-60`
- `src/core/sizeLock.ts:60-139`
- `src/core/projectPlace.ts:170-215`
- `src/ui/useNesting.ts` (all), `src/ui/useEstimate.ts` (all)
- `packages/nesting/src/client.ts` and `worker.ts`
- `src/ui/shell/ViewerSlot.tsx`, `src/ui/viewChoice.ts`, `src/ui/shell/EditorWork.tsx:325-345` and `:585-592`, `src/ui/shell/AppBar.tsx:370-385`
- `src/ui/shell/SaveStatus.tsx:55-125`
- `src/viewer/sceneGeometry.tsx:25-60`
- `vite.config.ts` (all), `src/main.tsx:25-50`
- `tests/bundle-boundary.test.ts`, `tests/precache.test.ts`, `tests/project-edit-time.test.ts`
- `docs/backlog.md:484, 489`

**Audit documents read for the claims above:** the performance sections of `limitations.md`, `complexity-metrics.md` (bundle section 7, sections 8-9), `modules/store.md`, `architecture-current.md`, `workflow-catalog.md`, `flows/flow-geometry-recalc.md`, `flow-dimension-change.md`, `flow-autosave.md`, `flow-cutlist-nesting.md`, `modules/viewer.md` sections 8-10, `editor-architecture.md` section 13, `architecture-target.md` section 6, `findings-register.md` (AUD-004, 005, 006, 033, 034 in full; the scoring lines of all findings), `migration-roadmap.md` Phase 7 and the finding table, and `data/metrics.json` bundle.

**Counts and recomputations:**
- 495 `useDesign` calls outside `src/store`, in 60 files; 73 files reference the symbol.
- `git grep` gives 13 `buildModel(` and 4 `buildProjectModel(` in `src/store` (12 in `designStore.ts`).
- 19 passes counted by hand in `commitProject`: 16 return a project, 3 are checks (matches the audit).
- 34 findings: scores 0 for 23, non-zero for 11.
- First-load JS 1,733,909 B and 544,640 B gzip recomputed from chunk sizes: match.
- JS total 7,732,211 B over 34 files: matches `metrics.json`.
- Cited lines in AUD-006 evidence match the files.

**Claims I examined for frequency (at least 15):**
1. `buildModel` uncached.
2. `commitProject` 19 passes.
3. `sizeLock` build.
4. staggered double build in `commit`.
5. `restagger` per commit.
6. `makeView` per item.
7. `drillView` build.
8. nesting after every edit.
9. nesting with the chip only (no tab open).
10. one worker per instance.
11. two chip mounts.
12. a piece saved twice (create/import).
13. autosave debounce and fan-out.
14. the `viewOf` single slot.
15. 495 calls / 91 whole-object selectors.
16. three out of the first load.
17. the precache total.
18. 3D chunk precache.
19. `WeakMap` caches versus new `Panel`s.
20. wall-drag commits.

**NOT checked:**
- I ran nothing: no build, test, app, profiler, `dist/`, `sw.js` listing or grep of the built `App` chunk. The `from"./..."` method of `complexity-metrics.md` section 7.1 may miss side-effect-only static imports (`import"./x.js"`). I did not verify the built chunk.
- The diagrams `render-recalc-pipeline.mmd` (skimmed only) and `render-paint-pipeline.mmd` (not read).
- `editor-state-map.md` ST selector ids beyond the lines quoted, `editor-component-map.md` row by row, the `data/*.json` files other than `findings.json` scores and `metrics.json` bundle, and `modules/persist-online.md` (IndexedDB write sizes).
- `buildProjectModel` and the individual prune and refresh passes (whether each short-circuits or walks the whole project).
- `ViewerScene` per-frame code and `three` disposal behaviour (taken from the audit's reading, spot-checked only for `sceneGeometry.tsx`).
- The deployed build, and the churn and hotspot numbers (stage 1, not performance).
- `docs/backlog.md:489` N435's numbers are repo-reported and I did not re-run them.
