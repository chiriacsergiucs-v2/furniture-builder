# Flow: fill a wall or a room with suggested pieces

- Status: confirmed (verified by reading).
- Entry point: `src/ui/WallFill.tsx:197` `use` and `src/ui/RoomFill.tsx:389` `use`, dialogs mounted in `src/ui/App.tsx:174` and `src/ui/App.tsx:179`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/App.tsx:170` | `onFillWall` | New → Fill a wall, or Fill a room (`src/ui/App.tsx:171`). |
| handler | `src/core/wallfill.ts:176` | `checkWall` | The entered wall is checked; rooms through `checkRoom` (`src/core/roomfill.ts:444`). |
| domain | `src/core/wallfill.ts:839` | `suggestMixes` | Candidate mixes of catalog pieces; rooms through `suggestRoomMixes` (`src/core/roomfill.ts:714`). |
| calculation | `src/core/wallfill.ts:802` | `mixProject` | Each mix is a whole project document. |
| persistence | `src/ui/WallFill.tsx:199` | `saveProject` | The chosen mix is saved as a new project (`src/ui/RoomFill.tsx:393`). |
| state | `src/ui/RoomFill.tsx:394` | `openProject` | Then opened; in an open project the room fill is added instead with `fillRoom` (`src/ui/RoomFill.tsx:391`, `src/store/designRunActions.ts:261`). |
| side-effect | `src/persist/db.ts:276` | `savedRows` | Backup and sync listeners. |
| rendering | `src/ui/App.tsx:177` | `onOpened` | The editor page with the project. |
| feedback | `src/ui/WallFill.tsx:203` | save error | "The project could not be saved in this browser's storage." |

## Failure path

- A wall or room that cannot be filled: issues are listed in the dialog and no mix is offered (`src/core/wallfill.ts:176`, `src/core/roomfill.ts:444`).
- A storage failure on Use: caught, the dialog shows the save error and stays open (`src/ui/WallFill.tsx:203`, `src/ui/RoomFill.tsx:398`).

## Issues

1. **A further copy of "save project → open project → close → navigate"** (duplication; verified by reading): `src/ui/WallFill.tsx:199` to `src/ui/WallFill.tsx:202` and `src/ui/RoomFill.tsx:393` to `src/ui/RoomFill.tsx:394`, beside the copies in [flow-project-create-open](flow-project-create-open.md), `src/ui/ProjectTemplates.tsx:404` and `src/ui/shell/importFile.ts:101`.
2. **Each suggestion is a full project** (theoretical cost, not measured): `mixProject` builds a document per mix (`src/core/wallfill.ts:802`); how many are built per keystroke in the dialog was not traced.
3. **Two parallel fill engines** (verified by reading): `src/core/wallfill.ts` and `src/core/roomfill.ts` each have their own check and suggest functions and their own dialog (`src/ui/WallFill.tsx`, `src/ui/RoomFill.tsx`); the shared part was not measured.
