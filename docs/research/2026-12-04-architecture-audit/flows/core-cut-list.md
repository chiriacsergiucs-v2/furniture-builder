# Core pipeline: model → cut list → nesting jobs → sheet layouts

Batch S2-A. Baseline `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Labels as in
[modules/core.md](../modules/core.md#how-to-read-this-document). The nesting engine itself is described in
[modules/packages.md](../modules/packages.md).

## Chain for one design

| Step | Where | What happens (verified by reading) |
|---|---|---|
| 1. Rows | `src/core/cutlist.ts:63` | `cutlist(model, materials)` groups panels by board, cut size (`cutDimensions`, `src/core/geometry.ts:217`), banded-edge counts, drilling text and band. Sizes are finished sizes; banding is annotated, not subtracted. Sorted by board name, thickness, length, width. |
| 2. Owned parts | `src/core/owned.ts:65` | `applyOwned` takes the parts the user already owns off the rows to cut. |
| 3. Jobs | `src/core/nesting/fromDesign.ts:8` | `nestingJobs` reads each board's sheet, trim and leftovers (`src/core/nesting/fromDesign.ts:21`) and the design's kerf, then calls the bridge. |
| 4. Bridge | `src/core/nesting/index.ts:19` | `jobsFromCutlist`: one `NestJob` per board that has settings; solid timber rows are skipped (`src/core/nesting/index.ts:23`); the part key is the first panel id of the row. |
| 5. Place | `packages/nesting/src/place.ts:476` | `nest(job, options)`: seeded, at most 40 attempts (`packages/nesting/src/place.ts:468`). |
| 6. Validate | `packages/nesting/src/validate.ts:52` | `nest` runs `validateNest` on its own result and sets `valid` and `errors` before returning (`packages/nesting/src/place.ts:476`). |

## Chain for a project

| Step | Where | What happens (verified by reading) |
|---|---|---|
| 1. Rows | `src/core/projectProfiles.ts:354` | `projectCutlist(project, projectModel?)`: each piece's cut list times its quantity, merged across pieces by `materialKey`, then the run parts with worktop joint cuts and cut-out notes. |
| 2. Hardware | `src/core/projectProfiles.ts:504` | `projectHardware`: every piece's hardware times quantity, through `placeItem`. |
| 3. Jobs | `src/core/projectProfiles.ts:519` | `projectNestingJobs(project, rows, materials)`: sheet and trim per merged board, the project's kerf, then the same bridge. |

## Who drives it

Verified by reading the call sites found with `grep -rnE "\b(cutlist|projectCutlist|nest|nestingJobs|projectNestingJobs)\(" src`:

- `src/store/useView.ts:156` and `src/store/useView.ts:178` build the rows for the open project or design, and expose
  `jobs` as a thunk (`src/store/useView.ts:172`, `src/store/useView.ts:193`), so nesting jobs are made only when a
  screen asks.
- `src/ui/useNesting.ts:42` runs the jobs in the package's Web Worker and falls back to `nest` on the main thread
  (`src/ui/useNesting.ts:49`); `src/ui/PrintSheet.tsx:43` and `src/ui/Optimizer.tsx:67` call `nest` directly.
- `src/core/projectEstimate.ts:36` runs a one-attempt layout (`seed: 1, maxAttempts: 1`) only to count sheets for a
  cost estimate.
- `src/core/reviewPack.ts:112` calls `projectCutlist(project)` for the CSV of the review pack without passing the
  project model it was given.

## Observations

1. **Leftover boards reach the placer for a design but not for a project** (verified by reading): the design path
   passes `leftovers: m.leftovers` (`src/core/nesting/fromDesign.ts:21`); the project path builds `SheetSettings`
   with `sheet`, `trim` and `kerf` only (`src/core/projectProfiles.ts:528`). This is the recorded scope of ADR-302:
   "a project lays out full sheets only, G-609" (`docs/adr-done/ADR-302-leftover-sheets-on-the-sheets-tab.md:42`).
   Intended and actual agree; it is an open gap, not a defect.
2. **Output functions live in a profiles file** (verified by reading): `projectCutlist`, `projectHardware` and
   `projectNestingJobs` sit in `src/core/projectProfiles.ts`, whose header calls it "Moulding profiles and repair
   fillers of a run" (`src/core/projectProfiles.ts:1`). They are the reason that file imports `buildProjectModel`
   (`src/core/projectProfiles.ts:27`), which closes one of the three value cycles.
3. **The default argument rebuilds the project** (verified by reading, cost theoretical):
   `projectNestingJobs(project)` with no other argument evaluates `projectCutlist(project)` and
   `buildProjectModel(project).materials` (`src/core/projectProfiles.ts:519`). The store passes both, so the default
   is used only by callers that omit them; which callers do is not measured here.
4. **Two engines, one shape of row.** `CutRow` (`src/core/cutlist.ts:35`) is the contract between the model and
   everything printed or nested: the CSV (`src/core/ro.ts:442`), the shopping list (`src/core/shopping.ts:139`), the
   estimate and the jobs. It carries `panelIds`, so a row can be traced back to panels. This is a clean seam; a
   `cutlist` package (the next step `docs/architecture.md:76` names) would cut here.

## Failure path

- A row whose board has no settings is skipped by the bridge and "the caller reports missing stock"
  (`src/core/nesting/index.ts:16`). Where the caller reports it was not traced by this batch (UI scope).
- An invalid job returns every part as unplaced with reason `invalid-job` (`packages/nesting/src/place.ts:476`).
- A layout that fails validation comes back with `valid: false` and the errors listed; it is the caller's duty not to
  show it (`packages/nesting/src/validate.ts:1`).
