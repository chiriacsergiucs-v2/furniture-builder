# Core pipeline: wizard answers → design → suggestions

Batch S2-A. Baseline `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Labels as in
[modules/core.md](../modules/core.md#how-to-read-this-document).

## Parts

Verified by reading:

- **Shapes** — `src/core/wizard/types.ts:15` `Answers`, `src/core/wizard/types.ts:60` `StepDef` (fields,
  `visible`, `apply`, `summary`), `src/core/wizard/types.ts:91` `ConstructionType` (steps, defaults, limits,
  `seed`, generators), `src/core/wizard/types.ts:75` `Axis`.
- **Data** — the step library `src/core/wizard/steps.ts:325` `STEPS`, the registry
  `src/core/wizard/registry.ts:55` `CONSTRUCTION_TYPES`, the axes `src/core/wizard/axes.ts:9`.
- **Engine** — `src/core/wizard/engine.ts`; it never names a type.
- **Suggestions** — `src/core/wizard/suggest.ts:95`.

## Chain

| Step | Where | What happens (verified by reading) |
|---|---|---|
| 1. Resolve | `src/core/wizard/engine.ts:43` | Field defaults, then the offered board default, then the type's defaults, then the user's answers; `fill` functions supply missing answers. |
| 2. Visible steps | `src/core/wizard/engine.ts:56` | Type, Basics, the type's steps, Review, filtered by each step's `visible`. |
| 3. Field problems | `src/core/wizard/engine.ts:124` | Range and option checks per visible field. A field error stops the build. |
| 4. Design | `src/core/wizard/engine.ts:185` | `toDesign`: the type's `seed` design, then each visible step's `apply` in order. |
| 5. Check | `src/core/wizard/engine.ts:207` | `validateDesign`, then `buildModel`; every diagnostic becomes a problem. Wrapped in `try`/`catch`; memoised by answers and the offered-boards version, 64 entries (`src/core/wizard/engine.ts:200`). |
| 6. Create | `src/core/wizard/engine.ts:251` | `createPiece`: a fresh id and timestamps, the answers stored on the design for reopening; refused while errors remain. |
| 7. Suggest | `src/core/wizard/suggest.ts:95` | For the generator at a step: candidate picks over the axes, each run through `check`, kept only without errors, de-duplicated by signature, ranked by variety; memoised, 32 entries (`src/core/wizard/suggest.ts:87`). |

## State owned by a core module and written by the UI

Verified by reading:

- `src/core/wizard/steps.ts:145` to `src/core/wizard/steps.ts:147`: `offered`, `offeredDefault` and
  `offeredVersion` are module variables. `setWizardBoards` (`src/core/wizard/steps.ts:154`) replaces them; the one
  production caller is `src/ui/wizardParts.tsx:705` (measured with `grep -rn setWizardBoards src`).
- `boardsVersion()` (`src/core/wizard/steps.ts:180`) is part of both memo keys, so a change of the offered boards
  invalidates earlier results.

This makes `resolve`, `check` and `suggestions` depend on a call order: the screen must call `setWizardBoards`
before the first `check` (temporal coupling, verified by reading; no test of the order was looked for by this
batch). The alternative, passing the boards as an argument, would thread a parameter through every step's field
`options` and `default`. It is a state-ownership question for stage 3 (requirement 8), not a correctness defect
found here.

## Dependencies

Measured (`data/dependency-graph.json`, edges between sub-folders of `src/core`): `wizard` imports 11 files of the
flat core and 1 of `catalog`; nothing in the flat core imports `wizard`. Outside core, `src/ui` (the wizard screens)
and `src/store` (one type import) use it. The wizard is a leaf cluster: it could move behind a package boundary
without touching the model, once `design.ts`, `build.ts` and the board helpers it imports have a package to be
imported from.

## Failure path

`check` never throws (`src/core/wizard/engine.ts:207`): an exception inside `toDesign` or `buildModel` becomes the
problem `build-failed` with the exception's message. `createPiece` returns `{ ok: false, problems }` instead of a
design while any error remains (`src/core/wizard/engine.ts:251`).
