# Project edit speed: research for a 60-piece commit under 16 ms

- Date: 2026-12-08
- Gap: G-617 (`docs/adr/GAPS.md:1733`, "Project commit takes 13-24 ms on a 60-item project"; suggested pick: "Profile
  first; cache unchanged items' built models across commits")
- Related: ADR-221 (`docs/adr-done/ADR-221-memoise-placed-pieces-and-read-the-project-model-for-cut-lis.md`), G-487
  (archived, `docs/adr/GAPS-archive.md:3853`)
- Measurement given with the request: on `tests/project-edit-time.test.ts` with `G487_LOG=1`, the commit takes 13.16 ms
  and the edit plus the shared view takes 15.15 ms (median). Target: under 16 ms median, reliably.

## Inventory

Line numbers are those of commit `1cabdb7`. An uncommitted change to `src/core/projectModel.ts` (a `panelGroups`
pre-filter for `openingChecks`) was in the working tree while this was written; it shifts the lines of that file and is
not described here.

### The path of one edit

`updateItem` reaches `commitProject` (`src/store/designStore.ts:313`). Before the model is built, the commit runs the
project pipeline: `propagateLinks` (`designStore.ts:324`), `syncRef` on every item (`designStore.ts:326`), the size-lock
checks (`designStore.ts:330`), `applyPieceBindings(syncSets(...))`, `applyBindings`, `remakeAskedParts`,
`heldByBinding` (`designStore.ts:344-346`), `restagger` (`designStore.ts:348`), then the prune chain and
`refreshRunParts(resolvePlacements(...))` (`designStore.ts:350-360`). Only then does it call
`buildProjectModel(stamped)` (`designStore.ts:369`) and do one `set` (`designStore.ts:389`). The 13.16 ms commit time
covers all of this, not only `buildProjectModel`. How the time splits between the pipeline and the model build is
not measured yet (see _Profile_).

### What `buildProjectModel` does per commit (`src/core/projectModel.ts:72-441`)

| #   | Step                                                                                                                                                                      | file:line                                                         | Depends on                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `resolvePlacements`: every item's position follows its placement; returns the same project when nothing moves                                                             | `projectModel.ts:74`, `projectMove.ts:40-87`                      | Neighbours: an `above` piece reads its base's placed bounds (`projectMove.ts:52-57`)                                                                                |
| 2   | `applyRunHandles`: run handles reach the fronts of every piece in the run                                                                                                 | `projectModel.ts:74`, `projectRuns.ts:414-440`                    | Neighbours: the run grouping (`groupRuns`, `projectRuns.ts:417`) and connections; places every item first (`projectRuns.ts:416`)                                    |
| 3   | `plinthCovered`: pieces under a run plinth                                                                                                                                | `projectModel.ts:75`, `projectRuns.ts:96-100`                     | Run parts (`project.runParts`)                                                                                                                                      |
| 4   | `commonBuilds`: how each member of a common top or bottom is built, plans and broken links                                                                                | `projectModel.ts:78`, `common.ts:279-330`                         | Neighbours: every member of each common group (`commonPanelCheck`, which places members, `common.ts:142`)                                                           |
| 5   | `sharedBuilds`: shared sides, pin rows the left neighbour carries                                                                                                         | `projectModel.ts:79`, `shared.ts:235-290`                         | Neighbours: the kind of the item on each side (`shared.ts:257-261`) and the left piece's pins (`shared.ts:287`)                                                     |
| 6   | `placeItem` for every item, with `noPlinth`, `common`, `shared`, `sharedPins`, `room`                                                                                     | `projectModel.ts:80-88`, `projectPlace.ts:197-206`                | One item plus the options from steps 3-5 and, for an item with back cuts, the room                                                                                  |
| 7   | Diagnostics from placements, variables, common, shared, connections                                                                                                       | `projectModel.ts:95-101`                                          | Whole project (`connectionDiagnostics(project, pieces)`)                                                                                                            |
| 8   | Per piece: merge materials (sheet conflict warning), remap every panel's `materialId`, copy hardware with item ids and quantities, carry warnings (`t()`), count errors   | `projectModel.ts:102-169`                                         | One piece, except the material sheet conflict, which compares with the first piece that used the board (`projectModel.ts:105-125`)                                  |
| 9   | Common top and bottom panels                                                                                                                                              | `projectModel.ts:171-185`                                         | The common group's members                                                                                                                                          |
| 10  | Overlap of every pair of pieces (bounds first, then panels; penetration at an angle)                                                                                      | `projectModel.ts:187-211`                                         | Pairs of pieces                                                                                                                                                     |
| 11  | `compatChecks` over pieces that touch side by side                                                                                                                        | `projectModel.ts:213`                                             | Neighbours                                                                                                                                                          |
| 12  | Below the floor                                                                                                                                                           | `projectModel.ts:214-221`                                         | One piece                                                                                                                                                           |
| 13  | Run parts: stale check, material, panel with joints and cut-outs, band width, overlap with every piece                                                                    | `projectModel.ts:223-288`                                         | The pieces a run part spans (`rp.from`) and every piece for the overlap (`projectModel.ts:275-277`)                                                                 |
| 14  | Sink and hob cut-outs, outlet distances, worktop joints, trim profiles, worktop edges                                                                                     | `projectModel.ts:289-298`                                         | Run parts and the pieces under them; `cutoutOutlines` is called twice when outlet distances are on (`projectModel.ts:227`, `:293`)                                  |
| 15  | Run requests not made (`planRuns` only when one is missing)                                                                                                               | `projectModel.ts:300-316`                                         | Whole project                                                                                                                                                       |
| 16  | Display-only models and their checks                                                                                                                                      | `projectModel.ts:318-351`                                         | Models against every piece and run part                                                                                                                             |
| 17  | Room checks, per value set's room                                                                                                                                         | `projectModel.ts:352-374`                                         | Room plus every piece                                                                                                                                               |
| 18  | Service checks for run worktops and plinths                                                                                                                               | `projectModel.ts:376-386`                                         | Room plus run parts                                                                                                                                                 |
| 19  | `openingChecks`: for each clearance of each piece, filter every panel of the project; then every pair of pieces' clearances                                               | `projectModel.ts:408-413`, `:598-672`                             | All panels and pairs of pieces                                                                                                                                      |
| 20  | `clearanceZones`: `envelopeChecks` over every piece, then per clearance a scan of every other piece's clearances                                                          | `projectModel.ts:414-422`, `:452-540`                             | Pairs of pieces, run parts, obstacles, room                                                                                                                         |
| 21  | `model.bounds` and `extent`: union of every panel's box                                                                                                                   | `projectModel.ts:428`, `:438`                                     | Every panel                                                                                                                                                         |

### What is already cached

- `placeItem` is memoised since ADR-221: a module `WeakMap` keyed by the item object, then a `Map` keyed by a string
  of the options it reads (`projectPlace.ts:179`, `:182-194`, `:197-206`). The option key holds `noPlinth`,
  `JSON.stringify` of `common`, `shared` and `sharedPins`, and the room's JSON only when the item has back cuts.
- So the premise "every piece is rebuilt with `placeItem` on every commit" holds only for items whose object or option
  key changed. In the timing test the edit is a move of one item (`tests/project-edit-time.test.ts:51-53`); the 59 other
  item objects are kept by `resolvePlacements` when their position does not change (`projectMove.ts:61-66`, `:83-86`),
  so their `placeItem` calls should be cache hits. This is an inference from the code, **unverified** until the profile
  step counts hits and misses.
- Where the cache is defeated (inference from the code, unverified):
  - `applyRunHandles` builds a new item and a new design for every handled piece on every commit
    (`projectRuns.ts:434-438`, `withHandle`), so every piece in a run with a run handle misses the cache on every
    commit, edited or not.
  - Any edit that changes a common group or shared side changes the option key of every member.
  - The cache key itself costs a `JSON.stringify` per item per call when common, shared, pins or a room apply
    (`projectPlace.ts:186-190`); the timing test's project has none of these.
- Nothing after step 6 is cached: steps 8, 10-11 and 13-21 run in full over all 60 pieces on every commit, and steps 10,
  19 and 20 loop over pairs of pieces or over all panels per clearance.

### One item versus neighbours

- Depends only on one item (given its build options): step 6 (the placed piece), most of step 8 (remapped panels,
  hardware lines, carried warnings, the error count) and step 12.
- Depends on neighbours or the whole project:
  - Common tops and bottoms (steps 4 and 9): every member's build and the shared panel.
  - Shared sides (step 5): the side neighbours' kinds and the left piece's pin rows.
  - Run handles (step 2): the run the piece belongs to, through `groupRuns` and connections.
  - Plinth cover (step 3): the run parts list.
  - Room (steps 6, 17, 18): the room for pieces with back cuts; room and service checks for all pieces.
  - Placements (step 1): `above` pieces follow their base.
  - Pairwise checks (steps 10, 11, 19, 20) and run parts (step 13): any two pieces whose bounds or clearances meet.
- Hidden global inputs: `t()` and `tr()` read the module language (`packages/i18n/src/index.ts:25`, `:122-125`, `:196`),
  so the text of carried warnings depends on the UI language as well as the piece. `t()` also records warning texts in a
  bounded map for printing (`recordText`, `packages/i18n/src/index.ts:98-105`, max 5000 entries, refreshed on each
  call). Carried warnings are added to the module `PIECE_WARNINGS` `WeakSet` by identity (`projectModel.ts:155`,
  `projectMove.ts:215-216`).

## Research

### MDN: WeakMap

URL: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakMap (fetched 2026-12-08)

- A `WeakMap` "does not create strong references to its keys", and once a key is collected "its corresponding values
  ... become candidates for garbage collection as well".
- Its Caching section shows the pattern this repo already uses in `placeItem`: look up by the input object, compute and
  store on a miss.
- Caveats it states: "This only works if your function's input is an object", and the result "remains forever in the
  cache as long as the key (input) is alive". Entries cannot be enumerated.
- Fit: a per-piece cache keyed by the `PlacedPiece` object frees its entry when no store snapshot (including the undo
  history) holds that piece any more.

### Reselect: `weakMapMemoize`

URL: https://redux.js.org/reselect/api/weakmapmemoize/ (fetched 2026-12-08; reselect.js.org redirects there)

- It "creates a tree of WeakMap-based cache nodes based on the identity of the arguments", one level per argument, with
  strict reference equality and "currently no way to alter the argument comparisons".
- Cache size is "effectively infinite" for object arguments; results keyed by primitive arguments "are held strongly,
  and are only released by calling `.clearCache()`", and grow without bound for ever-new primitives. An optional
  `maxSize` bounds retention at "roughly `2 * maxSize` results".
- Fit: the design of a per-argument identity tree is the right shape for a cache keyed by (placed piece, language). A
  primitive level such as the language has only two values here, so the unbounded primitive caveat does not bite. The
  library's licence was not checked in this session (**unverified**); the pattern is a few lines and needs no
  dependency.

### proxy-memoize

URL: https://github.com/dai-shi/proxy-memoize (fetched 2026-12-08; MIT licence per the repository page)

- It wraps the input in proxies, records the paths the function reads, and on a new input compares only those paths. It
  has a `WeakMap` tier keyed by the input object (no size limit) and a proxy tier whose size "is `1` by default, but
  configurable".
- Caveats it states: input must be immutable; one input argument only (`memoizeWithArgs` disables the `WeakMap` tier);
  proxies can leak into results that are not plain objects or arrays (Set, Map, frozen objects); nested memoised
  selectors are "theoretically less performant"; it recommends turning off Immer's auto-freeze.
- Fit: poor. `buildProjectModel` reads almost the whole project, so tracked paths would rarely be unchanged, and a
  proxy on every read inside a hot geometry loop adds cost. Results use `Map` and `Set` (`common.builds`, `overlapping`),
  which the page warns about.

### Immer: structural sharing

URL: https://immerjs.github.io/immer/ (fetched 2026-12-08; the page shows no licence line, **unverified**)

- "Unchanged parts of a data tree don't need to be copied and are shared in memory with older versions of the same
  state", and "if the reference to an object didn't change, the object itself did not change".
- Fit: the store already gets this by hand: `resolvePlacements` returns the same item and project when nothing moves
  (`projectMove.ts:61-66`, `:83-86`), and ADR-221 relies on items being immutable snapshots. Adding Immer would not add
  sharing the code lacks; the gap is the places that rebuild objects needlessly (`applyRunHandles`,
  `projectRuns.ts:434-438`).

### Jane Street: Introducing Incremental

URL: https://blog.janestreet.com/introducing-incremental/ (fetched 2026-12-08)

- Computations are graphs from variables through nodes such as `map2`; after `Var.set`, `stabilize` recomputes only
  the parts that depend on the changed variables; `bind` lets the graph change shape at run time.
- Overhead it reports: "firing a single node takes on the order of 30ns"; it pays off "when the computation that is put
  into a single node is large relative to that overhead". Cutoff is not discussed on that page.
- Fit: the idea (recompute only nodes downstream of the changed item) is what is wanted, but the library is OCaml. A
  hand-built dependency graph over pieces, groups and pairs is a rewrite of `buildProjectModel`.

### Salsa: overview and the red-green algorithm

URLs: https://salsa-rs.github.io/salsa/overview.html and https://salsa-rs.github.io/salsa/reference/algorithm.html
(fetched 2026-12-08)

- Tracked functions "memoize the return value" and record which inputs they read. The database tracks "a single
  revision"; a memoised value is returned when none of its recorded dependencies changed since.
- Backdating: when a dependency re-executes and returns the same output, its changed revision is kept, meaning "even
  though the inputs changed, the output didn't", so later functions can treat it as unchanged.
- Fit: backdating is the lesson that matters here. A piece whose item object changed but whose `PlacedPiece` came back
  from the cache is the same object, so every cache keyed by the `PlacedPiece` downstream is still valid. Pair checks
  keyed by two `PlacedPiece` objects get the same cutoff for free.

### Adapton: composable, demand-driven incremental computation

URLs: https://www.cs.umd.edu/~mwh/papers/hammer13adapton.html (abstract, fetched 2026-12-08) and the PLDI 2014 paper,
https://people.mpi-sws.org/~hammer/adapton-pldi2014.pdf (found by search, not fetched)

- The abstract names two problems with earlier incremental systems: "recomputation is oblivious to specific demands on
  the program output", and whole programs are made incremental as one unit. Adapton tracks changes in "a hierarchical
  fashion in a novel demanded computation graph" and recomputes "only ... as demanded by observers".
- Fit: demand-driven evaluation matches the split this app already has between the model (built in the commit) and the
  views (built once per state, G-487). Moving checks that only some views read (the Clearances overlay zones) to a lazy
  getter is the same idea at small scale. A general Adapton-style runtime is out of proportion for one function.

### React: `useMemo`

URL: https://react.dev/reference/react/useMemo (fetched 2026-12-08)

- Dependencies are compared "using the `Object.is` comparison"; "a single value that's 'always new' is enough to break
  memoization".
- Measure first with `console.time`; "If the overall logged time adds up to a significant amount (say, `1ms` or more),
  it might make sense to memoize that calculation." Memoisation "won't make the first render faster" and only skips work
  on updates. Measure in a production build.
- Fit: the same rule applies to the model build: identity breaks are the enemy (`applyRunHandles`), and the profile
  step must decide which steps are worth a cache.

### Zustand: prevent re-renders with `useShallow`

URL: https://zustand.docs.pmnd.rs/learn/guides/prevent-rerenders-with-use-shallow (fetched 2026-12-08)

- "The computed selector will cause a re-render if the output has changed according to Object.is"; `useShallow` avoids
  a re-render "if the computed value is always shallow equal to the previous one".
- Fit: this governs render cost after the commit, not the commit itself. The repo rule already requires stable selector
  references (CLAUDE.md, Engineering conventions). A per-piece cache that returns the same panel arrays for unchanged
  pieces also keeps `projectModel.piecePanels[i]` stable for any view keyed by it.

## Comparison

Gains are qualitative: no source gives a number for this code, and the split of the 13.16 ms is not measured yet.

| Approach                                                                                                                           | Correctness risk                                                                                                                         | Effort | Expected gain                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| A. Profile only, change nothing                                                                                                    | None                                                                                                                                     | S      | None by itself; tells which steps of the 21 dominate                                                                                   |
| B. Per-piece contribution cache: step 8's output per placed piece (remapped panels, hardware, carried warnings, error summary), `WeakMap` keyed by `PlacedPiece` then language | Low to medium: language and print recording must be in the key or re-done; cached arrays must never be mutated                            | S-M    | Removes the per-piece copying for 59 of 60 pieces on a one-piece edit; size unknown until profiled                                    |
| C. Keep item identity through `applyRunHandles` (reuse the handled item when item and handle are unchanged)                         | Low: same output, fewer new objects                                                                                                      | S      | Large for projects with run handles (every handled piece rebuilds today); none for the timing test's project                         |
| D. Pairwise check cache keyed by (`PlacedPiece` a, `PlacedPiece` b), plus a bounds pre-filter before the per-clearance panel scan in `openingChecks` | Medium: the obstacle, run part and room inputs of steps 19-20 must be in the key; diagnostic order must stay the same                   | M      | Turns the pair loops of steps 10, 19 and 20 into lookups for unchanged pairs; size unknown until profiled                            |
| E. reselect or proxy-memoize selectors in the store                                                                                 | Low                                                                                                                                      | S      | Little: the cost is inside one function called once per commit, not in selectors; adds a dependency for a pattern already in the repo |
| F. Immer for the store                                                                                                              | Low                                                                                                                                      | M      | None for the commit: structural sharing already exists by hand                                                                          |
| G. Incremental dependency graph (Adapton, Salsa, Incremental style) over items, groups and pairs                                    | High: a rewrite of the model build and its 20 steps; ordering of diagnostics and every hidden input must be modelled                    | L      | Highest ceiling, but the same cutoffs B, C and D give cover the one-piece edit                                                          |
| H. Build the model in a web worker                                                                                                  | High: the store's commit is synchronous and every caller reads `projectModel` right after `set`                                          | L      | Frees the main thread but does not shorten the edit-to-model time                                                                       |

## Recommendation

Recommended approach: **B, identity-keyed per-piece memoisation downstream of `placeItem`**, done after the profile step
confirms where the time goes, with C as the precondition that keeps piece identity stable. If the profile shows the
pair loops (steps 10, 19, 20) dominate, D is the next slice built on the same keys.

Why:

- It extends a pattern the repo already accepted (ADR-221: `WeakMap` by immutable snapshot, `projectPlace.ts:175-206`)
  instead of adding a framework or a dependency. MDN and reselect describe the same identity-tree cache, and its
  memory follows the store's snapshots.
- `placeItem` already returns the same `PlacedPiece` object for an unchanged item and option key. That object is the
  natural cutoff (Salsa's backdating): anything computed from it alone can be reused without comparing contents.
- The output stays a projection of `buildModel()` (ADR-004): the cache only skips recomputing identical results, and
  `buildProjectModel` stays the one place that builds the room.
- It keeps the store's synchronous contract and every existing caller.

What must hold for a cached piece's contribution to be reused (the cache key inputs):

1. The `PlacedPiece` object (`===`). Through ADR-221 it already stands for: the item object (design, position,
   rotation, angle, quantity, back cuts, zones), `noPlinth`, the `common` build, the `shared` build, the `sharedPins`,
   and the room when the item has back cuts (`projectPlace.ts:182-194`).
2. The UI language, because carried warning and error texts go through `t()` and `tr()` (`packages/i18n/src/index.ts:25`,
   `:122-125`).
3. Nothing else the step reads: the material remap reads only the piece's own design materials, and the hardware copy
   reads only the piece's model and quantity (`projectModel.ts:103`, `:130-140`).

What must stay outside the cache or be re-done on a hit:

- The material sheet conflict check (`projectModel.ts:105-125`) compares with the first piece that used the board; it
  depends on piece order and must run over the cached material lists each commit.
- `recordText` (`packages/i18n/src/index.ts:100-105`) refreshes a bounded map of warning texts used by the printed sheet.
  A cache hit skips that call, so a text could fall out of the map. Either cache the key and params and format on each
  commit, or call `recordText` again on a hit.
- `PIECE_WARNINGS` membership is by object identity (`projectMove.ts:215`); reusing the same diagnostic objects keeps
  it, which is correct.
- The cached arrays are shared between successive project models; nothing may mutate them in place (the same rule
  ADR-221 made load-bearing for items). The project's own `diagnostics` and `panels` arrays stay fresh per commit,
  because later steps push into them (`projectModel.ts:493`).

For C (precondition): `applyRunHandles` must return the same item object for a piece whose source item and resolved
handle are unchanged, for example a `WeakMap` from the source item to its last handled item and handle key. Without
it, every piece in a run with a run handle misses both the `placeItem` cache and the new cache on every commit.

Tests the change needs (not written here): byte-identical project models before and after for the sample projects (as
ADR-221's golden test did), a language switch that changes carried warning text, and the timing test's median.

## Profile

Measured 2026-12-08 in the cloud sandbox (4 cores, load average under 2). Sub-steps were timed with
`performance.now` over 125 edits of the 60-piece project of `tests/project-edit-time.test.ts`, median of the last
100. A CPU profile came from 400 edits under `node --cpu-prof`.

| Step (before the change)         | Median ms per edit |
| -------------------------------- | -----------------: |
| commit (whole)                   |              13.64 |
| `buildProjectModel` (whole)      |              13.49 |
| `resolvePlacements`              |              0.027 |
| `applyRunHandles`                |              0.003 |
| `plinthCovered`                  |              0.004 |
| `commonBuilds`                   |              0.004 |
| `sharedBuilds`                   |              0.003 |
| `placeItem` × 60 (all cache hits) |              0.022 |
| rest of `commitProject`          |         about 0.15 |

- `placeItem` is already cached (ADR-221, `src/core/projectPlace.ts`); all 60 calls hit. The cache this report set out
  to recommend was not the bottleneck.
- `openingChecks` took 77 % of `buildProjectModel` in the CPU profile (4428 of 5712 ms): every clearance (about 200)
  against every panel in the project (about 900). Next were `clearanceZones` (656 ms) and `viewOf` (552 ms).

**Change made:** `openingChecks` first tests each clearance against one box per owner's run of panels (a piece, the
run parts, the common tops) and runs the exact panel test only inside the runs whose box shares volume with it.
`overlaps` already needs that shared volume, so no hit can be skipped; panel order is kept, so the nearest hit is the
same. Nothing is cached and nothing is stored.

**Result** (`G487_LOG=1 pnpm exec vitest run tests/project-edit-time.test.ts --silent=false --reporter=verbose`,
three runs each, by the orchestrating session):

| Code                 | commit ms           | after (commit plus shared view) ms |
| -------------------- | ------------------- | ---------------------------------- |
| before (origin/main) | 12.88, 13.11, 14.23 | 14.09, 14.16, 15.83                |
| after                | 4.49, 4.06, 4.12    | 5.98, 5.75, 5.39                   |

`clearanceZones` (about 1.5 ms per edit) is now the largest step and is left as it is.
