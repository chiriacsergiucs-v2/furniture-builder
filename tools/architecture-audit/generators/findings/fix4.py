# Review pass 4 (performance) corrections to the findings data (applied after fix3 by gen.py).
DS = "src/store/designStore.ts"
UV = "src/store/useView.ts"
N435 = (
    "A prior measurement of this path is recorded in the repository and was **not re-run by this audit**: "
    "`docs/backlog.md:489` (row N435, dated 2026-11-27) states, for a project of 60 pieces with one piece moved through the "
    "store (median of 21 edits), \"commit 12.6-18.5 ms plus 1.2-1.6 ms per mounted `useView()` (one-mount total median of 5 "
    "runs 18.65 ms), over 10 ms\", where 10 ms is the threshold of the user's pick quoted in the same row, and after the "
    "shared view was built \"the commit itself stays over 10 ms\". The harness is `tests/project-edit-time.test.ts:26` "
    "(`project60`); it prints its medians when `G487_LOG` is set (`tests/project-edit-time.test.ts:77`). The figure is a dated "
    "record from a shared machine (`docs/adr/GAPS-archive.md:3812`), not a current measurement. Since the commit that added "
    "the harness (a956bccd, 2026-11-27), `git log` to the baseline shows `src/store/useView.ts` and the test unchanged, one "
    "line added to `src/store/designStore.ts`, the placement code moved from `src/core/project.ts` to "
    "`src/core/projectPlace.ts` (commit 3378a946, ADR-306) and 24 commits that touch `src/core`, which were not compared "
    "pass by pass."
)
CEIL = " The performance score is a ceiling on an unmeasured effect, not a measured saving."


def apply(F):
    by = {f["id"]: f for f in F}

    def sub(i, field, old, new):
        assert old in by[i][field], (i, field, old)
        by[i][field] = by[i][field].replace(old, new)

    def ev_note(i, path, line, new):
        f = by[i]
        hit = [k for k, e in enumerate(f["evidence"]) if e[0] == path and e[1] == line]
        assert len(hit) == 1, (i, path, line)
        e = f["evidence"][hit[0]]
        f["evidence"][hit[0]] = (e[0], e[1], e[2], new)

    def perf(i, new, reasoning):
        f = by[i]
        s = list(f["scores"])
        s[5] = new
        f["scores"] = tuple(s)
        f["scoreReasoning"] = reasoning

    # ---- M6 / correction 7: performance scores with no mechanism go to 0
    perf("AUD-002", 0, "The largest testability gain in the register (a data-safety path becomes testable without the shell), with a clear ownership and coupling gain; a small bloat effect. Performance 0 (was 1 before review pass 4): moving the three effects to a store-level module changes where the work runs, not how much of it runs.")
    perf("AUD-003", 0, "Benefit is even across maintainability, complexity, testability and coupling because the store is the most depended-on module; nothing is deleted and nothing gets faster, so performance is 0 (was 1 before review pass 4, which contradicted this sentence).")
    perf("AUD-005", 0, "Almost entirely a testability gain; the structure is deliberately left alone, so complexity and coupling barely move. Performance 0 (was 1 before review pass 4): the correction is a golden test, and the only alternative that would change run time, dirty flags, is rejected.")
    perf("AUD-010", 0, "A small, mechanical coupling reduction; little effect elsewhere. Performance 0 (was 1 before review pass 4): removing two re-exports changes no work at run time, and no change of chunk content was shown.")
    perf("AUD-027", 0, "High maintainability and complexity-per-file gain, discounted because the verdicts are redistributes: total complexity stays. Performance 0 (was 1 before review pass 4): moving code between files of the same chunk has no speed mechanism.")
    # ---- re-reasoned
    perf("AUD-004", 2, "Moderate on the four structural dimensions: the invariant test is the main gain. Performance 2 (was 4 before review pass 4): the recommended correction, do nothing structural plus an invariant test, scores 0 on performance by itself; the 2 scores only the optional step that waits for MU-24, reusing one built model for the stagger refresh and dropping the per-piece rebuild in `makeView`, whose mechanism is read in the code (one uncached `buildModel` per project piece per edit while a fastener edge distance is typed) and whose size is unknown: the harness behind N435 sets no fastener edge, so that rebuild is in no recorded figure." + CEIL)
    perf("AUD-006", 3, "Still the finding whose largest score is performance, lowered from 6 in review pass 4: the run is debounced by 250 ms, the layout itself runs in a worker, and on one screen only one estimate chip is mounted, so the correction (one shared run per derived view) saves a second worker run only while the Sheets tab, the Shopping tab or the client print sheet is mounted beside the chip, plus whatever the main-thread parts cost (building the jobs, two state changes per run, the shopping list made again). None of this was timed." + CEIL)
    perf("AUD-025", 1, "The only finding that removes whole implementations: top bloat and complexity scores and a high maintainability score. Performance 1 (was 2 before review pass 4, with a wrong mechanism): the deleted sides are code of the `App` chunk, which every start loads (1 290 945 bytes in the audit build), and of the lazy `CatalogPage` chunk (30 677 bytes); how many of those bytes the deleted sides are is not measured, because the repository has no per-module bundle data." + CEIL)
    perf("AUD-030", 1, "A bloat finding: the bloat score leads, everything else is small. Performance 1: the items that sit in files the `App` chunk includes are bytes every start loads; whether the bundler already drops them, and how many bytes they are, is not measured." + CEIL)
    perf("AUD-033", 1, "A narrow coupling and load-size item. Performance 1 (was 4 before review pass 4): the table is 83 209 bytes, 21 015 gzip (stage 1, audit build), which is 3.9% of the 544 640 gzip bytes of JavaScript needed before the first screen in that build, and the service worker precaches it for a returning or installed user either way; only its share of the first visit's download could change, and no load time was measured." + CEIL)
    perf("AUD-034", 1, "A contained redundancy: small gains everywhere; the performance point is one saved IndexedDB write per created or imported piece." + CEIL)

    # ---- AUD-004 (corrections 1, 4, 7, 9; minor "labelled theoretical though the code proves it"; Panel identity)
    f = by["AUD-004"]
    f["confidenceBasis"] = (
        "The fields, the build sites and the repeated builds were read; the builder call lines were counted with `git grep` at the "
        "baseline: 12 `buildModel(` and 4 `buildProjectModel(` lines in `src/store/designStore.ts`, 13 and 4 in `src/store` (the "
        "thirteenth is `src/store/useView.ts:150`), 17 in all. Stage 2 wrote \"14 and 4, 18 call sites\"; that count could not be "
        "reproduced and was corrected in review pass 4. How many builds an edit makes is a fact read from the code (the "
        "calculated table is in [modules/store.md](modules/store.md), ST-03); what they cost was not measured by this audit. "
        + N435 + " That harness passes no fastener choice (`tests/project-edit-time.test.ts:42`), so the per-piece rebuild in "
        "`makeView` is outside the recorded figure.")
    ev_note("AUD-004", DS, 176, "a staggered piece is built once here to refresh the rule, then again at line 184; a piece with no staggered rows skips this build (the `hasStagger` test on line 175)")
    ev_note("AUD-004", DS, 126, "`buildModel` per staggered item before the project engine runs; items with no staggered rows are skipped on line 125")
    ev_note("AUD-004", DS, 297, "the two copies are compared by identity to decide whether to reload: when they are the same object `drillView` returns here and builds nothing; the build on line 300 runs only when the project commit changed the piece again")
    ev_note("AUD-004", UV, 150, "`buildModel(item.design)` for every project item, uncached, on every new view while a fastener edge distance is typed (the condition is on line 148); with no edge typed the loop does not run")
    f["evidence"] += [
        ("src/core/projectPlace.ts", 197, "placeItem", "the project engine's piece build is cached by item object and options (ADR-221): a piece whose item object did not change is not built again; a moved piece is a new item object, so it is built again although its design is the same"),
        ("src/core/projectRuns.ts", 437, "applyRunHandles", "a piece that a run handle covers gets a new item object inside every `buildProjectModel` call, so the cache cannot hit for it"),
        ("src/core/sizeLock.ts", 105, "resizeBlocked", "the size-lock check builds the old and the new design only when the piece has locked axes; line 116 builds them only when a locked piece sits on it"),
        ("src/core/build.ts", 42, "buildModel", "each call makes a new panel array from the generator's new panels: no panel object is shared between two builds"),
        ("src/core/projectModel.ts", 130, "buildProjectModel", "every placed panel is copied into a new object on every call, cached pieces included"),
        ("src/viewer/sceneGeometry.tsx", 31, "geoCache", "the viewer caches profile extrusions by `Panel` object (and shaped edges on line 77); with new panel objects after every commit these caches can hit only between commits"),
    ]
    f["consequences"] = (
        "Verified by reading: correctness depends on every write path setting the model next to the document (ADR-004 is met by "
        "convention, with no invariant test found), and on three paths keeping the two copies of a piece equal. Also verified by "
        "reading (a fact of the code; only its cost is unknown): how often a piece model is built depends on three conditions. "
        "(1) The size-lock check builds only when the changed piece has locked axes or carries a locked piece "
        "(`src/core/sizeLock.ts:105`, `src/core/sizeLock.ts:116`). (2) `drillView` builds only when the project commit changed the "
        "drilled piece again (`src/store/designStore.ts:297`). (3) The two project-wide builders are not alike: `buildProjectModel` "
        "builds only pieces whose item object changed, because `placeItem` is cached per item (`src/core/projectPlace.ts:197`), while "
        "`makeView` builds every piece again, uncached, on every project edit once a fastener edge distance is typed "
        "(`src/store/useView.ts:148` to `src/store/useView.ts:150`). The second is the one build count that grows with the number "
        "of pieces on every edit. A staggered piece is built twice per piece edit. A further code-evident part: every commit gives the "
        "viewer new `Panel` objects, for the open piece because `buildModel` allocates them (`src/core/build.ts:42`) and for a "
        "project because `buildProjectModel` copies every panel (`src/core/projectModel.ts:130`), so the viewer's two caches keyed "
        "by panel object (`src/viewer/sceneGeometry.tsx:31`, `src/viewer/sceneGeometry.tsx:77`) make the extruded geometry of every "
        "profiled or shaped board again after each commit, and no `dispose()` call for the replaced geometry was found in that file "
        "(the two calls there, on lines 247 and 267, are for picture geometry and textures; whether the renderer library frees "
        "a geometry it no longer draws was not read). Theoretical, not measured by this audit: what any of this costs per edit.")
    sub("AUD-004", "recommendation", "Separately and only with a measurement: reuse the model built for the stagger refresh, and reuse the placed pieces' models in `makeView` instead of rebuilding per item.",
        "Separately and only with a measurement (MU-24, then MU-25): reuse the model built for the stagger refresh; reuse the placed pieces' models in `makeView` instead of rebuilding per item; and, if the geometry churn is shown to matter, key the viewer's two geometry caches by something that survives a commit and free the replaced geometry. None of the three is recommended before MU-24.")
    sub("AUD-004", "expectedBenefit", "the repeated builds are removed only if a measurement shows they matter.",
        "the repeated builds and the geometry churn are removed only if a measurement shows they matter.")

    # ---- AUD-005 (correction 1; minor "commitProject passes"; the per-step wall drag as a named caller)
    f = by["AUD-005"]
    f["title"] = "`commitProject` runs up to nineteen ordered passes on every project change and the order is an untested contract"
    f["confidenceBasis"] += (
        " How much of the project each pass walks was not read (only `syncRef`, which is mapped over every item on line 323, and the "
        "engine's merge loop, `src/core/projectModel.ts:102`, were read as walking every piece), so \"cost grows with project "
        "size\" is established for those two and for the recorded total below, not pass by pass. " + N435)
    ev_note("AUD-005", DS, 327, "checks: `sizeLockBlocked`, then `pieceLocksBlocked` on the right of `??`, so it is skipped when the first refuses; a refusal returns on line 338 before passes 5 to 19")
    f["evidence"] += [
        (DS, 120, "restagger", "the pass's contract: \"Same project back when no row changes\"; the comments above `syncSets` (`src/core/sets.ts:196`), `applyBindings` (`src/core/variables.ts:74`) and `pruneGroups` (`src/core/projectDoc.ts:473`) state the same, so a pass that finds nothing to do returns its input"),
        ("src/viewer/wallDrag.ts", 101, "useWallDrag", "the one caller found that commits during a drag: `editRoomWall` with `amend` on every changed 10 mm step (1 mm with Alt, line 99)"),
        ("src/store/designRoomActions.ts", 103, "editRoomWall", "each such step is a whole `commitProject`, with a new project model and a new derived view"),
    ]
    sub("AUD-005", "affectedFunctionality", "undo steps.", "undo steps; and each step of a wall drag in the 3D view (Move walls), the one gesture found that commits while the pointer moves.")
    f["consequences"] = (
        "Verified by reading: the calls run for any change, whatever it touched, with two exceptions that the code shows: the "
        "second lock check is skipped when the first refuses, and a refusal returns before passes 5 to 19. A pass with nothing to "
        "do returns the project it was given (the stated contract of `restagger`, and of `syncSets`, `applyBindings`, `applyPieceBindings`, `pruneGroups`, "
        "`resolvePlacements` and `refreshRunParts` in the comments above them, found by search in review pass 4; the bodies "
        "were not read). Also verified by reading: one gesture, the wall drag of the 3D view, runs the whole pipeline, the "
        "engine and a new derived view once per changed 10 mm step (`src/viewer/wallDrag.ts:101`), where the other viewer drags "
        "commit once on release ([modules/viewer.md](modules/viewer.md), section 6); it is the highest-frequency caller of this "
        "function found. Theoretical: a pass moved, made conditional or made lazy changes which prune sees which state, and the "
        "existing per-rule tests may not notice. Cost: not measured by this audit; the repository's own record (N435, see "
        "Confidence) puts the commit of one move in a 60-piece project at 12.6-18.5 ms on the machine and date of that record, "
        "which, if it still held, would be more than one step of a drag can spend inside a 60 Hz frame (16.7 ms, arithmetic). "
        "Whether it still holds, and what a wall-drag step costs, are measurement targets of MU-24, not findings.")
    sub("AUD-005", "alternatives", "(c) Dirty flags so only affected passes run: a performance change with no measurement behind it and the highest regression risk.",
        "(c) Dirty flags so only affected passes run: a performance change with no current measurement behind it (the one recorded figure, N435, is of the whole commit, not of any pass) and the highest regression risk. (d) Make the wall drag preview in a store of its own and commit on release, as the other viewer drags do: considered only if MU-24 shows a step is too slow (MU-25); it changes what the plan and the other panels show during the drag.")

    # ---- AUD-006 (correction 5, 7, 9)
    f = by["AUD-006"]
    f["title"] = "The estimate chip starts a sheet-layout run after each settled change of the derived view (250 ms debounce, in a worker), with one worker per hook instance"
    f["confidenceBasis"] = (
        "The unconditional call, the debounce, the worker, the mount conditions of the two chips and the per-instance worker were "
        "read. No run count or timing was taken: the cost is theoretical.")
    ev_note("AUD-006", "src/ui/useNesting.ts", 56, "the effect re-runs whenever the derived view changes; the run waits 250 ms (line 54) and the cleanup on line 55 cancels a waiting run, so a burst of edits gives one run after the last one")
    ev_note("AUD-006", "src/ui/shell/AppBar.tsx", 379, "the chip is mounted in the bar on the editor page only when the screen is not a phone (`!phone`; the query is on line 294)")
    ev_note("AUD-006", "src/ui/shell/EditorWork.tsx", 590, "the compact chip is mounted only on a phone (`phone` on line 588; the same media query, line 215): the two chips exclude each other, so at most one is mounted")
    f["evidence"] += [
        ("src/ui/useNesting.ts", 27, "useNesting", "no run while the view has an error diagnostic (`blocked`, line 24)"),
        ("packages/nesting/src/client.ts", 8, "createNestWorker", "the layout runs in a Web Worker"),
        ("src/ui/useNesting.ts", 29, "useNesting", "on the main thread, inside the timeout: `view.jobs()` builds the jobs"),
        ("src/ui/useNesting.ts", 32, "useNesting", "on the main thread: a state change to `running`, and another on line 35 when the result arrives, each re-rendering the hook's consumer"),
        ("src/ui/useNesting.ts", 49, "useNesting", "where a worker cannot be made, `nest` runs for every job on the main thread"),
        ("src/ui/useEstimate.ts", 93, "useEstimate", "the shopping list is made again when the sheet counts change (`sheets` in the dependency list on line 110): a second derived pass per settled edit"),
        ("src/ui/Sheets.tsx", 19, "Sheets", "a second hook instance, with its own worker, while the Sheets tab is mounted; the Shopping tab (`src/ui/Shopping.tsx:108`) and the client print sheet (`src/ui/PrintClient.tsx:24`) add one each through `useEstimate`"),
    ]
    f["consequences"] = (
        "Verified by reading: while the editor is open and the view has no error, each settled change of the derived view (250 ms "
        "after the last one) starts one layout job per mounted consumer of `useNesting`. On one screen that is one job for the "
        "chip, because the bar chip and the compact chip exclude each other by the phone media query; a second, third or fourth "
        "worker runs the same jobs only while the Sheets tab, the Shopping tab or the client print sheet is mounted as well. The "
        "layout itself is off the main thread. What stays on the main thread per run: building the jobs, two state changes, and "
        "the shopping list and estimate made again when the sheet counts arrive; without a worker, the whole layout. Theoretical: "
        "background CPU on a phone after each settled edit. Nothing was measured, so this is a candidate for measurement more "
        "than a proven cost. The stale comment is a small documentation defect.")
    sub("AUD-006", "recommendation", "runs per edit and their duration on a mid-size project.",
        "runs per settled edit, their duration, and the main-thread time of the parts named above, on a mid-size project (MU-24).")
    sub("AUD-006", "recommendation", "so the chip and the Sheets tab use one run, and fix the comment.",
        "so the chip and the Sheets tab use one run, and fix the comment. Deferring the shopping-list recompute that the result triggers (`useDeferredValue` is used once in `src`, at `src/ui/wizardParts.tsx:546`, and nowhere on the edit path) is a separate, conditional item of MU-25: the saving is unmeasured and the estimate would show the earlier value for one more render.")
    sub("AUD-006", "expectedBenefit", "At most one layout run per edit instead of one per consumer (theoretical); a correct comment.",
        "At most one layout run per settled edit instead of one per mounted consumer (theoretical; it differs from today only while a second consumer is mounted); a correct comment.")

    # ---- AUD-033 (correction 6, 7)
    f = by["AUD-033"]
    f["confidenceBasis"] = (
        "The import was read in this batch. The bundle effect (a chunk of 83 209 bytes, 21 015 gzip, statically imported by the "
        "`App` chunk) is the stage 1 measurement of the audit build ([limitations.md](limitations.md), L32), not rebuilt here. "
        "The size is therefore measured; what it costs on the wire was not.")
    f["evidence"] += [
        ("vite.config.ts", 47, None, "the precache glob takes every `js`, `css`, `html`, `svg` and `woff2` file up to 4 MiB (line 48), so this chunk is precached whether or not it is a static import"),
    ]
    sub("AUD-033", "consequences", "The service worker precaches the app, so the effect on a returning user is small (theoretical).",
        "The service worker precaches every script chunk (`vite.config.ts:47`), so a returning or installed user has the table either way; the only effect of the static import is 21 015 gzip bytes (audit build) in the first visit's download, 3.9% of the JavaScript needed before the first screen in that build. The 3D chunks are about 26 times that and load at once in the editor on a wide screen ([complexity-metrics.md](complexity-metrics.md), section 7.2), so this table is a small part of the load question.")
    sub("AUD-033", "recommendation", "Only if first-load size is measured to matter:", "Only if first-load time is measured to matter (MU-24 part B; the size is already measured):")
    sub("AUD-033", "alternatives", "the cost is one static 83 kB chunk (stage 1 figure)", "the cost is one static chunk of 83 209 bytes, 21 015 gzip (stage 1 figure, audit build)")

    # ---- AUD-034: wording only
    sub("AUD-034", "consequences", "The cost was not measured.", "The cost was not measured (one write; MU-24 does not target it).")
