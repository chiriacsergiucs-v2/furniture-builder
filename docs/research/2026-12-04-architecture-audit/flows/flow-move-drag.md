# Flow: manipulation — move mode, drags, turn, height (plan and 3D)

- Status: confirmed (verified by reading). The 3D view edits only through the listed exceptions (move, turn, height, model resize, wall picture); every drop goes through a store action.
- Entry point: `src/viewer/pieceDrag.ts:80` `usePieceDrag`; the plan's handlers in `src/ui/RoomDrawings.tsx:604`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain (drag a piece in 3D move mode)

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/viewer/ViewerScene.tsx:1595` | `onDown` → `drag.press` | Pointer down on a panel mesh. |
| handler | `src/viewer/pieceDrag.ts:147` | `press` | Selects the piece (`src/viewer/pieceDrag.ts:175`), pauses the orbit, starts a gesture; window listeners follow the pointer (`src/viewer/pieceDrag.ts:191` `onMove`). |
| calculation | `src/core/drag3d.ts:36` | `floorPoint` | Screen ray → room point (`src/viewer/pieceDrag.ts:104` `toFloor`). On each move a ghost target is computed with `floorDrop` (`src/viewer/pieceDrag.ts:141`). |
| state | `src/store/designStore.ts:626` | `dropItemAt` | On pointer up (`src/viewer/pieceDrag.ts:223`); several selected pieces go to `moveSelectionBy` (`src/viewer/pieceDrag.ts:217`). |
| domain | `src/core/drag3d.ts:77` | `floorDrop` | Computed again at the drop (`src/store/designStore.ts:631`), then `moveItemBy` (`src/store/designStore.ts:611`): moving set, walls, `moveBy`/`moveItems`, `settleConnections`. |
| side-effect | `src/store/designStore.ts:623` | `commitProject` | One undo step; connections are settled. |
| persistence | `src/ui/shell/SaveStatus.tsx:94` | `saveProject` | Autosave. |
| rendering | `src/viewer/ViewerScene.tsx:1910` | `MoveGhost` | The ghost while dragging; the panels after the commit (`src/viewer/ViewerScene.tsx:1413` `Panels`). |
| feedback | `src/viewer/ViewerScene.tsx:1982` | `DragNote` | Live "From left … · From back …", snap notes, or why the piece is blocked. |

Plan: nudge and drag end call `moveItemBy` / `moveSelectionBy` (`src/ui/RoomDrawings.tsx:575`, `src/ui/RoomDrawings.tsx:576`, `src/ui/RoomDrawings.tsx:661`). Turn: `src/viewer/Viewer3D.tsx:228` → `turnItem` (`src/store/designStore.ts:804`). Height: `src/viewer/heightDrag.ts:46` → `setItemHeight` (`src/store/designStore.ts:669`). Move-to buttons: `moveItemTo` (`src/store/designStore.ts:649`). Placing a new piece by tap: `placeAt` (`src/store/designRoomActions.ts:30`).

## Failure path

- A locked or blocked piece: the ghost carries `blocked` and the note shows it while dragging (`src/viewer/pieceDrag.ts:143`, `src/viewer/ViewerScene.tsx:1992`); at the drop the store refuses, sets `notice` and returns the reason (`src/store/designStore.ts:619`).
- Esc, a second finger or a cancelled pointer: the gesture ends with nothing moved (`src/viewer/pieceDrag.ts:225`, `src/viewer/pieceDrag.ts:233`).
- The pointer leaves the floor plane: the last valid point is kept (`src/viewer/pieceDrag.ts:197`).
- A refused block move after inserting a template is dropped without a message: `placeAt` commits only `if (!res.reason && …)` and never shows `res.reason` (`src/store/designRoomActions.ts:45`).

## Issues

1. **The drop is computed twice and validated twice** (redundant transformation, duplicated validation; verified by reading): `floorDrop` runs for the ghost on every pointer move (`src/viewer/pieceDrag.ts:141`) and again in `dropItemAt` (`src/store/designStore.ts:631`); the blocked check runs in the viewer (`src/viewer/pieceDrag.ts:143` `moveBlocked`) and again inside `moveBy`/`moveItems` in the store (`src/store/designStore.ts:618`). The second pass is the authoritative one; the first exists for feedback.
2. **Ten store actions share one "try, notice, commit" shape** (duplication; verified by reading): `updateItem`, `moveItemBy`, `setGap`, `moveItemTo`, `setItemHeight`, `turnItem`, `setRotation`, `mirrorItem`, `moveSelectionBy`, `turnSelectionBy` each repeat `if (res.reason) { set({ notice }); return res.reason; }` then `commitProject` (`src/store/designStore.ts:604`, `src/store/designStore.ts:619`, `src/store/designStore.ts:645`, `src/store/designStore.ts:656`, `src/store/designStore.ts:674`, `src/store/designStore.ts:810`, `src/store/designStore.ts:822`, `src/store/designStore.ts:847`, `src/store/designStore.ts:902`, `src/store/designStore.ts:913`), with small differences in which carry step (groups, connections, walls) is applied.
3. **A silent refusal in `placeAt`** (verified by reading): see the failure path.
4. **Every drop runs the whole project pipeline** (theoretical cost): a 10 mm move goes through all of `commitProject` (see [flow-geometry-recalc](flow-geometry-recalc.md) issue 2).
5. **Two drag implementations** (verified by reading): the plan (`src/ui/RoomDrawings.tsx:604`, with `src/ui/pieceDrag.ts` and `src/shared/planDrag.ts`) and the 3D view (`src/viewer/pieceDrag.ts:80`); they share the core drop functions but not the gesture code.
