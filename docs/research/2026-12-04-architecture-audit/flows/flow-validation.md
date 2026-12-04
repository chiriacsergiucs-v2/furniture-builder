# Flow: validation (model checks, document checks, feedback)

- Status: confirmed (verified by reading).
- Entry point: `src/core/build.ts:22` `buildModel` (model checks run on every build); `src/core/design.ts:1185` `validateDesign` and `src/core/projectValidate.ts:191` `validateProject` (document checks before load or import).
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain (an edit produces a diagnostic)

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/store/designStore.ts:150` | `commit` | Any edit; input is not clamped, the document is accepted. |
| handler | `src/store/designStore.ts:184` | `buildModel(stamped)` | Checks are part of the build. |
| state | `src/store/designStore.ts:204` | `set` | `model.diagnostics` is stored with the model. |
| domain | `src/core/build.ts:93` | panel checks loop | Independent checks over the generated panels, then `runRules` (`src/core/build.ts:266`), variable diagnostics (`src/core/build.ts:268`) and stagger diagnostics (`src/core/build.ts:270`). |
| calculation | `src/core/projectModel.ts:95` | project diagnostics | Room, placement and connection diagnostics; piece warnings are carried up (`src/core/projectModel.ts:144`) and piece errors summarised (`src/core/projectModel.ts:156`). |
| side-effect | `src/ui/Output.tsx:138` | `blocked` | Errors block CSV, print and the other outputs. |
| persistence | `src/persist/db.ts:286` | `saveDesign` | Not blocked: a design with errors is saved. Diagnostics are never saved. |
| rendering | `src/ui/Output.tsx:543` | `Checks` | The Checks tab lists them; a tap focuses the problem (`src/store/problemStore.ts:21`, `src/store/focusedProblem.ts:30`). |
| feedback | `src/ui/shell/checkCounts.ts:12` | `useCheckCounts` | Counts on the tab and bar; `src/ui/ProblemBanner.tsx:17` shows the focused problem with its repairs (`src/store/focusedProblem.ts:43`). |

Document validation is a second, separate mechanism: `validateDesign` / `validateProject` return a list of messages and are called before a file, a share or a backup row is accepted (`src/ui/shell/importFile.ts:78`, `src/ui/ShareDialogs.tsx:146`, `src/persist/backup.ts:375`).

## Failure path

- An error diagnostic: shown in Checks, counted, and every export gate refuses with a message (for example `src/ui/Output.tsx:138`, `src/ui/shell/MoreMenu.tsx:59`).
- A refusal (lock, size lock, binding) is not a diagnostic: it goes to `useDesign.notice` (`src/store/designStore.ts:162`) and is rendered in only three places (`src/ui/Inspector.tsx:223`, `src/ui/RoomDrawings.tsx:173`, `src/viewer/ViewerScene.tsx:1985`).
- An invalid document: the import is refused with the first messages (`src/ui/shell/importFile.ts:78`).

## Issues

1. **The error gate is re-implemented in six UI files while the core helper is unused** (duplicated validation; verified by reading and by search): `hasErrors` is exported at `src/core/build.ts:276` and a search of `src/` and `packages/` for `hasErrors(` finds no caller; `diagnostics.some((d) => d.severity === 'error')` is written at `src/ui/Shopping.tsx:197`, `src/ui/Assembly.tsx:188`, `src/ui/shell/MoreMenu.tsx:59`, `src/ui/useNesting.ts:24`, `src/ui/Output.tsx:138` and `src/ui/ShareDialogs.tsx:282`. The gates are not identical: `MoreMenu` tests the piece `model` only.
2. **Two user-message channels with different shapes** (coordination; verified by reading): `useDesign.notice` is a string; `useUi.notice` is `{ ok, text }` rendered app-wide (`src/ui/App.tsx:41`). A store refusal raised while none of the three renderers is mounted is not shown.
3. **A refusal reason is a translated sentence that the UI parses back** (redundant transformation; verified by reading): `src/ui/Inspector.tsx:201` matches the notice text with regular expressions to find the lock it names. A wording or language change breaks the match without a type error.
4. **Checks run inside the generator call** (testability; verified by reading): `buildModel` always generates and validates (`src/core/build.ts:22`, `src/core/build.ts:93`); callers that need only bounds or panels (`src/core/sizeLock.ts:81`, `src/core/projectPlace.ts:212`) pay for the checks too. Cost not measured.
5. **Save is not gated by document validation** (verified by reading): `saveDesign` puts the row without calling `validateDesign` (`src/persist/db.ts:286`); validation happens on the way in (load, import, restore), not on the way out. This is consistent with "errors block export, not editing", and is noted as a boundary, not a defect.
