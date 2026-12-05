# Flow: change a dimension (width, height, depth and other sizes)

- Status: confirmed (verified by reading). Editor-critical.
- Entry point: `src/ui/controls.tsx:21` `MmField` inside `src/ui/PieceSize.tsx:12` `PieceSize` or `src/ui/DimensionField.tsx:13` `DimensionField`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain (single piece, outside size)

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/controls.tsx:66` | `MmField.commit` | The user types a number and leaves the field, or taps a stepper (`src/ui/controls.tsx:76` `bump`). |
| handler | `src/ui/PieceSize.tsx:53` | `onChange` | Passes `(key, value)` to the store action picked at `src/ui/Inspector.tsx:274`. |
| state | `src/store/designStore.ts:1191` | `resizePiece` | Builds the next product and calls `commit` (`src/store/designStore.ts:1195`). |
| domain | `src/core/pieceSize.ts:68` | `resizeProduct` | A new product with one param changed; `resizeBed` for beds (`src/core/pieceSize.ts:88`). |
| calculation | `src/store/designStore.ts:150` | `commit` | Locks (`src/store/designStore.ts:159`), bindings (`src/store/designStore.ts:168`), stagger rows (`src/store/designStore.ts:175`), then `buildModel` (`src/store/designStore.ts:184`, `src/core/build.ts:22`). |
| side-effect | `src/store/designStore.ts:185` | `past` | The previous design is pushed on the undo stack (100 entries, `src/store/designStore.ts:116`); `dirtyAt` is stamped. |
| persistence | `src/ui/shell/SaveStatus.tsx:76` | `saveDesign` | The autosave effect fires 400 ms after the change (see [flow-autosave](flow-autosave.md)). |
| rendering | `src/ui/Elevation.tsx:90` | `Elevation` | The elevation, the 3D view (`src/viewer/ViewerScene.tsx:1428`) and the result panels (`src/store/useView.ts:199`) re-render from the new `model`. |
| feedback | `src/ui/controls.tsx:59` | `MmField` (`seen !== value`) | The field shows the stored value; problems appear in Checks (`src/ui/shell/checkCounts.ts:12`). |

Other entry points of the same flow: kind-specific params through `updateParams` (`src/store/designStore.ts:1161`; callers `src/ui/Inspector.tsx:1250`, `src/ui/Inspector.tsx:1652`, `src/ui/Inspector.tsx:2160`); a project piece from the project panel through `resizeItem` (`src/ui/Project.tsx:366`, `src/store/designStore.ts:1197`); a group through `resizeGroup` (`src/ui/Selection.tsx:359`, `src/store/designStore.ts:1211`); the 3D height drag is in [flow-move-drag](flow-move-drag.md).

## Failure path

- Not a whole number in range: the draft stays in the field, marked invalid, with "Whole number from {min} to {max}." (`src/ui/controls.tsx:64`, `src/ui/controls.tsx:65`); nothing reaches the store. The input carries `aria-invalid` and `aria-describedby` for that text (`src/ui/controls.tsx:98`, `src/ui/controls.tsx:99`), and Escape restores the saved value (`src/ui/controls.tsx:105`). The value is not clamped on typing; the steppers clamp to the range (`src/ui/controls.tsx:78`).
- A locked size: the field is disabled with a hint (`src/ui/DimensionField.tsx:29`, `src/ui/Inspector.tsx:276`); if an edit still arrives, `commit` refuses it, sets `notice` and returns the reason (`src/store/designStore.ts:161`).
- A size the generator cannot build: accepted; the model carries error diagnostics (`src/core/build.ts:96`), which block exports (see [flow-validation](flow-validation.md)).
- Storage failure: the badge shows "Not saved — browser storage unavailable" (`src/ui/shell/SaveStatus.tsx:21`); the edit stays in memory.

## Issues

1. **The model is built several times for one edit** (redundant calculation; verified by reading, cost not measured): `buildModel` has no cache (`src/core/build.ts:22`). For one size edit of a project piece: `resizeBlocked` builds the old and the new design to compare sizes when an axis is locked (`src/core/sizeLock.ts:81`, `src/core/sizeLock.ts:105`), `refreshStagger` builds once for a staggered piece (`src/store/designStore.ts:176`), `commit` builds the store's `model` (`src/store/designStore.ts:184`), and `buildProjectModel` builds the same design again inside `placeItem` (`src/core/projectPlace.ts:212`); the fixing notes build every item once more (`src/store/useView.ts:150`) once a fastener edge distance is typed (`src/store/useView.ts:148`). Of these, only the store's own build is unconditional; `placeItem` builds the edited piece and not the others, because it is cached per item object (`src/core/projectPlace.ts:197`), while the fixing-notes loop has no cache and covers every piece (conditions added in review pass 4; the builds per store action are tabled in [modules/store.md](../modules/store.md), ST-03). Cost: not measured by this audit; the repository's earlier record of a project edit (`docs/backlog.md:489`, N435, not re-run) is of a move, not of a size edit.
2. **The lock rule is checked in three layers** (duplicated validation; verified by reading): the field (`src/ui/DimensionField.tsx:19`), `commit` (`src/store/designStore.ts:159`) and `commitProject` (`src/store/designStore.ts:327`).
3. **`resizeItem` repeats `commit`'s brand rule** (duplication; verified by reading): the "no longer that brand's product" block at `src/store/designStore.ts:1203` is a copy of `src/store/designStore.ts:170`, and its own comment says so (`src/store/designStore.ts:1202`). `resizeItem` also skips `commit`, so piece bindings and stagger are applied only later by `commitProject` (`src/store/designStore.ts:345`).
4. **Refusals travel as translated strings** (coordination; verified by reading): the store keeps the reason as text in `notice` (`src/store/designStore.ts:162`); the Inspector decides whether to show it by matching that text against the translated templates with a regular expression (`src/ui/Inspector.tsx:201`).
5. **Selectors that search the project on every store change** (theoretical): each `DimensionField` runs `project.items.find` in two selectors (`src/ui/DimensionField.tsx:19`, `src/ui/DimensionField.tsx:25`) on every store update, including selection and hover changes; not measured.
6. **Most param edits ignore `commit`'s result** (verified by reading): `updateParams` and `resizePiece` do not return the refusal (`src/store/designStore.ts:1169`, `src/store/designStore.ts:1195`), so the caller cannot show it; the store `notice` is rendered only at `src/ui/Inspector.tsx:223` (size-lock texts only), `src/ui/RoomDrawings.tsx:173` (the plan) and `src/viewer/ViewerScene.tsx:1985` (3D move mode). A kit or construction-lock refusal (`src/store/designStore.ts:160`) raised while none of those shows it is not displayed by this channel. Whether every such control is disabled beforehand was not verified.
