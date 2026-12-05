# Flow: room and walls (draw, edit, presets)

- Status: confirmed (verified by reading).
- Entry point: `src/ui/Project.tsx:1726` `RoomSection`; drawing on the plan `src/ui/RoomDrawings.tsx:160`; wall-by-wall entry `src/ui/RoomWalls.tsx:53`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain (draw a room on the plan)

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/RoomDrawings.tsx:160` | `addCorner` | Taps on the plan add corners. |
| handler | `src/store/designRoomActions.ts:64` | `addRoomCorner` | Snaps the corner and appends it to `drawingRoom` (session state). |
| state | `src/store/designRoomActions.ts:73` | `finishDrawRoom` | Closes the outline and commits the room (`src/ui/Project.tsx:1326`). |
| domain | `src/core/roomEdit.ts:54` | `moveWall` | Later edits: move, split, merge a wall through `editRoomWall` (`src/store/designRoomActions.ts:91`); wall-by-wall entry through `walkOutline` (`src/core/roomEdit.ts:202`, `src/store/designRoomActions.ts:109`). |
| calculation | `src/core/projectModel.ts:72` | `buildProjectModel` | Room diagnostics and placements against the new walls. |
| side-effect | `src/store/designStore.ts:310` | `commitProject` | One undo step. |
| persistence | `src/ui/shell/SaveStatus.tsx:86` | project autosave | The room is part of the project document. |
| rendering | `src/ui/RoomDrawings.tsx:173` | plan | The plan and the 3D room redraw from the project model. |
| feedback | `src/ui/RoomDrawings.tsx:173` | `notice` | Store refusals (locks, blocked moves) show on the plan; a refused wall edit returns its reason to the caller instead. |

## Failure path

- Fewer than three corners: `finishDrawRoom` returns false and nothing changes (`src/store/designRoomActions.ts:75`).
- A wall edit the geometry refuses: `editRoomWall` returns the reason to its caller without setting the store notice (`src/store/designRoomActions.ts:101`); the caller shows it (caller not traced).
- A double tap on the same corner is ignored (`src/store/designRoomActions.ts:70`).
- `setRoom` with an invalid room: only `if (room)` guards the commit (`src/store/designRoomActions.ts:56`).

## Issues

1. **Callers set `schemaVersion` that the commit sets again** (redundant transformation; verified by reading): `src/store/designRoomActions.ts:56`, `src/store/designRoomActions.ts:103`, `src/store/designRoomActions.ts:121` against `src/store/designStore.ts:361`; `finishDrawRoom` does not, showing it is not needed.
2. **`finishDrawRoom` makes two store updates** (verified by reading): `set({ drawingRoom: null })` then the commit (`src/store/designRoomActions.ts:76`, `src/store/designRoomActions.ts:77`); `closeOutline(pts)` is computed twice in the same expression (`src/store/designRoomActions.ts:82`, `src/store/designRoomActions.ts:84`).
3. **Three ways to define a room** (coordination; verified by reading): draw, walls list, presets and manual fields, each with its own action (`src/store/designRoomActions.ts:52`, `src/store/designRoomActions.ts:73`, `src/store/designRoomActions.ts:109`).
