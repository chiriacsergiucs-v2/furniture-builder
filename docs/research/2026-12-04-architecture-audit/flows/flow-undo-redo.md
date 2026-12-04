# Flow: undo and redo (piece and project)

- Status: confirmed (verified by reading). Editor-critical.
- Entry point: `src/ui/shell/useEditorShortcuts.ts:30` (Ctrl+Z / Ctrl+Shift+Z), `src/ui/shell/AppBar.tsx:200` (bar buttons), `src/ui/History.tsx:376` (History list jump).
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/shell/useEditorShortcuts.ts:30` | `onKey` | The key press; the bar buttons call the same store actions (`src/ui/shell/AppBar.tsx:200`). |
| handler | `src/ui/shell/useEditorShortcuts.ts:11` | `undoRedo` | Chooses the project stack or the piece stack: project when a project is open and no piece is being edited. |
| state | `src/store/designStore.ts:1346` | `undo` | Piece: snapshot swap between `past`, `design`, `future`. Project: `undoProject` (`src/store/designStore.ts:1038`) → `restoreProject` (`src/store/designStore.ts:412`). |
| domain | `src/store/designStore.ts:113` | `keepSelection` | Keeps the selection only if the space still exists. |
| calculation | `src/core/build.ts:22` | `buildModel` | The restored piece is rebuilt (`src/store/designStore.ts:1352`); a restored project runs `buildProjectModel` (`src/store/designStore.ts:422`). |
| side-effect | `src/store/designStore.ts:265` | `syncItem` | A piece edited inside a project writes the restored piece back into the project (`src/store/designStore.ts:1359`). |
| persistence | `src/ui/shell/SaveStatus.tsx:66` | autosave effect | The restored document is saved like any edit. The undo stacks themselves are session state: not saved. |
| rendering | `src/ui/shell/AppBar.tsx:189` | `canUndo` | Enables the buttons; the step names come from `projectPastNames` (`src/ui/shell/AppBar.tsx:196`). |
| feedback | `src/ui/History.tsx:376` | `jump` | The History panel lists named project steps and jumps to one. |

Stack limits: `HISTORY = 100` snapshots (`src/store/designStore.ts:116`), whole-document snapshots, no patches.

## Failure path

- Nothing to undo: the action returns (`src/store/designStore.ts:1349`); the button is disabled.
- `undoProject` while a piece is being edited: returns silently (`src/store/designStore.ts:1042`); the piece stack is the active one.
- `jumpProject` stops at the first step that changes nothing (`src/store/designStore.ts:1068`).
- No message is shown on any of these paths.

## Issues

1. **The stack choice is written twice** (duplication; verified by reading): `undoRedo` (`src/ui/shell/useEditorShortcuts.ts:11`) and the bar's `undo`/`redo` closures (`src/ui/shell/AppBar.tsx:200`, `src/ui/shell/AppBar.tsx:205`) repeat `project && !editingItemId`; `canUndo`/`canRedo` repeat it a third and fourth time (`src/ui/shell/AppBar.tsx:189`, `src/ui/shell/AppBar.tsx:192`). The store exposes four actions instead of one that routes.
2. **Piece undo makes two store updates** (verified by reading): `set` then `syncItem()` (`src/store/designStore.ts:1350`, `src/store/designStore.ts:1359`), so subscribers run twice and, inside a project, the piece model is built in `undo` and the project model in the write-back.
3. **`redo` does not cap `past`** (verified by reading): `commit` trims to `HISTORY`, `redo` appends without slicing (`src/store/designStore.ts:1368`). The growth is bounded by the size of `future`, so the effect is small; it is an inconsistency, not a leak.
4. **A jump of N steps rebuilds the project model N times** (redundant calculation; verified by reading, not measured): `jumpProject` loops `undoProject` (`src/store/designStore.ts:1062`), each calling `restoreProject` → `buildProjectModel` and a `set`.
5. **Two undo histories with different features** (coordination; verified by reading): project steps have names (`src/store/designStore.ts:1040`), piece steps do not; entering a piece from a project clears the piece stack (`src/store/designStore.ts:287`). The assistant keeps its own copy of the limit as a literal `-100` (`src/store/assistantRun.ts:98`).
