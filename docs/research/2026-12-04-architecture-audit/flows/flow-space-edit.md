# Flow: panel and space editing (divide, shelves, drawers, doors, handles)

- Status: confirmed (verified by reading). Editor-critical. The model has no free-form "panel editor": panels are generated from a tree of spaces, so "panel editing" is editing that tree (plus per-part boards, see [flow-material-select](flow-material-select.md)). A free panel editor is not found in the repo.
- Entry point: `src/ui/Inspector.tsx:539` `SpaceEditor`; on the drawing `src/ui/Elevation.tsx:202`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/Inspector.tsx:566` | `divide` | A button in the space editor; or a "+" handle on the drawing (`src/ui/Elevation.tsx:618`), a kind change (`src/ui/Elevation.tsx:796`), a divider drag (`src/ui/Elevation.tsx:218` `commitBar`), a count stepper (`src/store/designStore.ts:1305` `stepCount`). |
| handler | `src/ui/Inspector.tsx:563` | `set` | Wraps a pure `(Space) => Space` function and hands it to the store. |
| state | `src/store/designStore.ts:1300` | `updateSpace` | Maps the product; commits only when the product changed (`src/store/designStore.ts:1303`). |
| domain | `src/core/design.ts:732` | `mapProductSpace` | Finds the space by id in the product's roots and applies the function (`src/core/design.ts:580` `splitSpace`, `src/core/design.ts:560` `changeKind`, `src/core/counts.ts:124` `stepCount`). |
| calculation | `src/store/designStore.ts:184` | `buildModel` | Inside `commit` (`src/store/designStore.ts:150`): the generators rebuild every panel, then the checks run (`src/core/build.ts:93`, `src/core/build.ts:153`). |
| side-effect | `src/store/designStore.ts:191` | `partial.selectedId` | A selection that no longer exists is cleared in the same `set`; the undo stack grows. |
| persistence | `src/ui/shell/SaveStatus.tsx:76` | `saveDesign` | Autosave, 400 ms later; inside a project `saveProject` (`src/ui/shell/SaveStatus.tsx:94`). |
| rendering | `src/ui/Elevation.tsx:90` | `Elevation` | Reads `model.spaces` and panels; the Inspector re-reads the space's opening and diagnostics (`src/ui/Inspector.tsx:560`). |
| feedback | `src/ui/Inspector.tsx:562` | `diags` | Problems of this space are listed in the editor (`src/ui/Inspector.tsx:644`) and pinned on the drawing (`src/ui/Elevation.tsx:672`). |

Inside a project the same edit is made on the loaded ("drilled") piece: `commit` detects `drilling` (`src/store/designStore.ts:181`) and forwards to `commitProject` with the piece replaced in the project (`src/store/designStore.ts:195`), so it is one project undo step.

## Failure path

- A space id that no longer exists: `mapProductSpace` returns the same product and nothing happens (`src/core/design.ts:735`, `src/store/designStore.ts:1303`); no message.
- A split that cannot be built (parts too small, overlaps): accepted, shown as diagnostics (`src/core/build.ts:118`, `src/core/build.ts:155`); exports are blocked.
- A locked piece (construction lock, kit): `commit` refuses and sets `notice` (`src/store/designStore.ts:161`). `updateSpace` does not return the reason (`src/store/designStore.ts:1303`); see issue 3.
- A generator exception: not caught in `commit` or `updateSpace`; `buildModel` is called bare at `src/store/designStore.ts:184`. Whether a generator can throw on user input was not established (theoretical); the wizard guards the same call with `try` (`src/core/wizard/engine.ts:216`), the store does not.

## Issues

1. **The overlap check is quadratic and runs on every edit** (theoretical cost; verified by reading): every pair of panels is tested in `buildModel` (`src/core/build.ts:153`), and the model is rebuilt whole for any change to any space; no part of the model is reused between edits.
2. **Checks live inside the builder** (verified by reading): `buildModel` both generates and validates (`src/core/build.ts:92` onward), so a view that only needs geometry also pays for the checks, and a check cannot be re-run without regenerating.
3. **A refused space edit has no caller-visible result** (verified by reading): `updateSpace` and `stepCount` drop `commit`'s reason (`src/store/designStore.ts:1303`, `src/store/designStore.ts:1311`); see [flow-dimension-change](flow-dimension-change.md) issue 6 for where `notice` is rendered.
4. **`stepCount` makes a second `set` call** (verified by reading): the commit, then a selection fix-up `set` (`src/store/designStore.ts:1313`, `src/store/designStore.ts:1314`) — outside the "one `set` per edit" rule the store states at `src/store/designStore.ts:203`.
5. **Selector doing a list search per store change** (theoretical): `model.spaces.find` in a selector (`src/ui/Inspector.tsx:560`) and a memoised filter over all diagnostics (`src/ui/Inspector.tsx:562`).
6. **Unprotected generator call in the store** (theoretical): see the failure path.
