# Core pipeline: project → `buildProjectModel()` → `ProjectModel`

Batch S2-A. Baseline `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Labels as in
[modules/core.md](../modules/core.md#how-to-read-this-document). Builds on
[core-build-model.md](core-build-model.md).

## Chain

| Step | Where | What happens (verified by reading) |
|---|---|---|
| 1. Input | `src/core/projectDoc.ts:385` | A `Project`: items (each embeds its own `Design`, `src/core/projectDoc.ts:35`), run parts, room, models, groups, variables, connections and more optional lists. |
| 2. Normalise | `src/core/projectModel.ts:74` | `applyRunHandles(resolvePlacements(input))`: positions are brought in step with placements (`src/core/projectMove.ts:40`) and run handles are written onto fronts (`src/core/projectRuns.ts:414`). |
| 3. Links between pieces | `src/core/projectModel.ts:75` | `plinthCovered`, `commonBuilds` (`src/core/common.ts:279`), `sharedBuilds` (`src/core/shared.ts:235`) decide how each member is built. |
| 4. Place each item | `src/core/projectModel.ts:80`, `src/core/projectPlace.ts:197` | `placeItem` builds the item with `buildModel`, turns and moves panels, clearances and envelopes into room coordinates and prefixes ids with the item id. Cached per item object and options (`src/core/projectPlace.ts:179`). |
| 5. Merge materials | `src/core/projectModel.ts:39` | Boards of all pieces are merged by `materialKey` (name, thickness, grain, picture); differing sheet settings raise `material-sheet-conflict`. |
| 6. Project checks | `src/core/projectModel.ts:95` | Placement issues, variable diagnostics (`src/core/variables.ts:214`), common and shared diagnostics, connection diagnostics (`src/core/connections.ts:408`). |
| 7. Piece against piece | `src/core/projectModel.ts:182` | Bounding boxes first, then panels. |
| 8. Compatibility | `src/core/projectModel.ts:213` | `compatChecks` over pieces that touch (`src/core/compat.ts:384`): warnings. |
| 9. Run parts, worktops, cut-outs | `src/core/projectModel.ts:222`, `src/core/projectModel.ts:289` | Run panels checked like pieces; `cutoutChecks`, `worktopJointChecks`, `trimProfileChecks`, `worktopEdgeChecks`. |
| 10. Display models | `src/core/projectModel.ts:344` | `modelChecks` (`src/core/model3d.ts:416`). |
| 11. Room | `src/core/projectModel.ts:362` | `roomChecks` (`src/core/room.ts:531`), `serviceChecks` (`src/core/room.ts:724`), per value set at the set's origin. |
| 12. Openings and envelopes | `src/core/projectModel.ts:408`, `src/core/projectModel.ts:477` | Door, drawer and flap clearances against everything; chair and service envelopes (`src/core/envelopes.ts:128`). |
| 13. Output | `src/core/projectModel.ts:42` | `ProjectModel`: placed pieces, one merged `FurnitureModel`, panels per piece, materials, diagnostics, blocked clearances, model boxes, extent, clearance zones. |

## Who runs it

Measured with `grep -rnE "\bbuildProjectModel\(" src`: `src/store/designStore.ts` (4 call sites),
`src/core/repairs.ts` (2), `src/core/roomfill.ts` (4), `src/core/wallfill.ts` (2), `src/core/reviewPack.ts` (1),
`src/core/projectProfiles.ts` (2: `src/core/projectProfiles.ts:519` as the default argument of
`projectNestingJobs`). No file in `src/ui` or `src/viewer` calls it directly (measured by the same grep).

## Properties

- **Cache by object identity** (verified by reading `src/core/projectPlace.ts:175`): the comment states the
  contract, "Items are immutable store snapshots … Never mutate an item or a placed piece in place". Nothing in the
  type system enforces it (`ProjectItem` fields are not `readonly`, `src/core/projectDoc.ts:35`). A caller that
  mutated an item in place would get a stale placed piece (theoretical). The same contract holds for the other
  identity caches: `src/core/fasteners.ts:225`, `src/core/sets.ts:157`, `src/core/ownEdits.ts:293`,
  `src/core/replace.ts:54`.
- **Diagnostics tagged by identity** (verified by reading): `PIECE_WARNINGS` is a module `WeakSet` of diagnostic
  objects (`src/core/projectMove.ts:215`); a diagnostic that is copied (spread, JSON round trip) loses the tag
  (theoretical).
- **Suggestion engines are the heavy callers** (verified by reading the call sites, cost theoretical):
  `src/core/wallfill.ts:839` and `src/core/roomfill.ts:714` build a whole project per candidate mix and
  `src/core/repairs.ts:489` builds one per candidate repair, so one user action can run the full pipeline many
  times. How many times is not measured.

## The import cycle this pipeline sits in

Measured (`data/dependency-graph.json`, `cycles`): three value-import cycles —
`common`/`projectPlace`/`shared`; `arrange`/`connections`/`groupMove`/`projectMove`/`selection`;
`projectModel`/`projectProfiles`/`projectRuns`/`projectWorktops`/`variables`. With type-only edges they join into
one 16-file component (`cyclesWithTypes`), exactly the group `tests/core-boundary.test.ts:300` allows. Details and
what an extraction would break are in
[modules/core.md](../modules/core.md#hotspot-the-project-model-cycle).

## Failure path

Every problem is a diagnostic in `ProjectModel.diagnostics`; a run part the user asked for that cannot be made is an
error rather than being left out (`src/core/projectModel.ts:299`). No `throw` statement exists in
`src/core/projectModel.ts` (measured with `grep -n "throw " src/core/projectModel.ts`: no match).
