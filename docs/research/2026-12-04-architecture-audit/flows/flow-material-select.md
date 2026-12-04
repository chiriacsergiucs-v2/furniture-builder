# Flow: material (board and edge band) selection

- Status: confirmed (verified by reading).
- Entry point: `src/ui/MaterialDialog.tsx:85` `MaterialDialog` (always mounted, `src/ui/App.tsx:195`; its fields mount only while open, `src/ui/MaterialDialog.tsx:103`).
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/MaterialDialog.tsx:115` | `apply` | The user picks parts (roles or one part), a board and a scope (part, item, group, project) and applies. |
| handler | `src/ui/MaterialDialog.tsx:108` | `MaterialFields` | Builds the part list with its own `buildModel` call (`src/ui/MaterialDialog.tsx:65`, used at `src/ui/MaterialDialog.tsx:200`). |
| state | `src/store/designRunActions.ts:181` | `applyMaterial` | Branches: the open piece (`src/store/designRunActions.ts:184`), one part of a project piece (`src/store/designRunActions.ts:199`), or many pieces (`src/store/designRunActions.ts:221`). |
| domain | `src/core/finish.ts:409` | `applyMaterial` | Also `putPartBoard` (`src/core/finish.ts:327`), `putRoleBoards` (`src/core/finish.ts:293`), `putRunBoard` (`src/core/finish.ts:358`). |
| calculation | `src/store/designStore.ts:240` | `commitApplied` | Keeps board-locked pieces as they were (`src/store/designStore.ts:225` `leaveLocked`), then `commitProject` (`src/store/designStore.ts:261`); `buildModel` applies part and role boards to panels (`src/core/build.ts:42`). |
| side-effect | `src/store/designStore.ts:375` | `projectPast` | One named undo step ("Apply material"). |
| persistence | `src/ui/shell/SaveStatus.tsx:94` | `saveProject` | Autosave. The decor and band lists the dialog offers are read from storage (`src/ui/MaterialDialog.tsx:135`). |
| rendering | `src/core/projectModel.ts:103` | `buildProjectModel` | Materials are merged by key across pieces; views redraw. |
| feedback | `src/ui/MaterialDialog.tsx:131` | `msg` | The dialog reports what was applied and what was skipped (the action returns `{ applied, skipped }`). |

Removing a board from a design: `removeMaterial` (`src/store/designStore.ts:1324`).

## Failure path

- Locked pieces: kept, and named in `skipped` as "{name}: locked" (`src/store/designStore.ts:254`); a full refusal returns the reason in `skipped` (`src/store/designStore.ts:262`).
- A board whose thickness does not fit: applied only with `force`, else skipped by the core function; the model then reports `thickness` errors (`src/core/build.ts:137`).
- Removing a board still in use: refused with a sentence (`src/store/designStore.ts:1328`), found by running the whole-document validator on the candidate.
- The decor list cannot be read: swallowed, an empty list (`src/ui/MaterialDialog.tsx:137`); the user sees fewer boards and no reason.
- A part board whose part no longer exists: kept and warned (`src/core/build.ts:76`, `src/ui/MaterialDialog.tsx:213`).

## Issues

1. **The UI rebuilds a model the store already has** (redundant calculation; verified by reading): `partRows` calls `buildModel(d)` (`src/ui/MaterialDialog.tsx:65`) for the target design although the store holds `model` for the open piece (`src/store/designStore.ts:184`) and `placeItem` holds one per project piece (`src/core/projectPlace.ts:197`).
2. **`removeMaterial` validates the whole document to answer one question** (redundant validation; verified by reading): `validateDesign(next).length` (`src/store/designStore.ts:1328`) is used as "is this board still referenced".
3. **Part-board clearing is written twice** (duplication; verified by reading): `setPartMaterial` (`src/store/designStore.ts:1146`) and `clearPartBoard`'s `drop` (`src/store/designRunActions.ts:321`) both delete the part's board and band and collapse empty maps.
4. **Silent empty decor list** (verified by reading): see the failure path.
5. **Three scopes, three code paths in one action** (coordination; verified by reading): `applyMaterial` in the store is 40 lines of branching on scope and id format, including string surgery on `item:panel` ids (`src/store/designRunActions.ts:209`).
