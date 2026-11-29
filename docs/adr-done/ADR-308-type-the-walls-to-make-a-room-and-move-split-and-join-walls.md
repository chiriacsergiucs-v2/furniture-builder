# ADR-308: Type the walls to make a room, and move, split and join walls (plan and 3D)

- Status: Implemented
- Date: 2026-11-29
- Implemented: 2026-11-29 (Type the walls, move/split/join walls (plan handle, 3D Move walls); CI run 46237960687 green)
- Depends on: ADR-014, ADR-058, ADR-059, ADR-146
- Design: docs/ui-design.md
- Backlog: N455
- Acceptance: browser

## Context

Room creation offers a ready shape with sizes, or tapping corners (ADR-059, `src/ui/Project.tsx` RoomSection). Editing a wall
offers one thing: its length, which stretches the whole room (`setWallLength`, `src/core/room.ts`). A wall cannot be moved
on its own, split, joined or dragged, and the 3D view cannot edit (ADR-014). The user asked for easier room creation first,
then easier editing of any wall, including drag in 3D where it helps. Research and the comparison are in
`docs/research/2026-11-29-room-editing.md`.

## Decision

1. **Type the walls** (creation). A form where each wall is typed as it is measured with a tape, with a left or right turn
   at its end; the last wall closes the room and its length is shown. A live outline preview and messages name a wrong
   wall. Pure core: `walkOutline` (`src/core/roomEdit.ts`). It sits beside Add the room and Draw the room.
2. **Move a wall** (editing). `moveWall(room, i, delta)`: the wall slides along its inward normal, keeping its length; its
   neighbours grow or shrink. Where a neighbour runs the same way (after a split), a short step wall is added, never a tilted
   wall. Features on the wall move with it; features on neighbours keep their place in the room (their `from` follows);
   wall backgrounds follow their walls. Typed amount with Move in / Move out, a drag handle on the plan, and a drag in 3D.
3. **Split and join.** `splitWall` adds a corner at a typed distance; `mergeWalls` removes a corner between two walls in a
   line. Refused, with a reason shown, when an opening or obstacle spans the cut, when the wall carries a picture, when the
   walls do not line up, or when the backgrounds differ. Nothing is dropped silently.
4. **3D drag, a new exception to ADR-014.** With **Move walls** on (this page only, never saved, like Adjust wall picture,
   ADR-146) a wall is chosen by a tap and dragged along the floor; one finger drags the wall, two fingers still orbit and
   pan. It edits only the room's outline, through the same `editRoomWall` action as the plan.
5. **Rules.** Whole mm; length and move step 10 mm (Alt frees it to 1 mm); every wall stays parallel to x or z (ADR-059), so
   there is no angle step: angled walls stay G-428. Each edit and each drag is one undo step (a drag is committed first, then
   amended). Placed pieces are never moved. A piece left outside the room, an opening past its wall's end, or a crossing
   wall is a diagnostic (`outside-room`, existing wall-length warning, `outlineIssues`); an error blocks the CSV as before
   (ADR-008). Editing drops the ready-shape tag, as `setWallLength` does.
6. **Model and storage.** `Room` and the document are unchanged: same outline, features and wall backgrounds. `schemaVersion`
   and Dexie are not bumped and saved rooms need no migration; the action saves at the current project version like `setRoom`.

## Alternatives considered

- **Drawing walls with a pen only** (Floorplanner, Planner 5D): already built (ADR-059); no typed lengths, so it stays the
  hard way on a phone.
- **Angled walls with 15° snap**: need a new geometry model (ADR-003, ADR-004, G-428); a different ADR.
- **3D drag only**: a finger on a perspective view cannot hit 10 mm; the plan handle and the typed amount stay.
- **Wall thickness**: not modelled and its default is an unknown physical fact (ADR-010); asked, not picked (G-625).

## Scope

- In scope: items 1–6 above; Russian text for every new string; find-it scripts per slice.
- Out of scope: wall thickness (G-625), angled walls (G-428), numeric entry while dragging (G-626), a real-phone check of the
  3D drag against orbit (G-627).

## Consequences

- Positive: a room can be made from a tape-measure list; any wall can be moved on its own with undo; no export changes.
- Negative / risks: moving a wall can leave pieces outside the room: shown as errors, never auto-moved.
- Harder to change later: the 3D viewer now edits rooms (this exception); step walls add corners to the outline.

## Done when

- [x] `walkOutline` makes a rectangle and an L from typed walls and reports bad lengths (tests).
- [x] `moveWall`, `splitWall`, `mergeWalls` keep walls straight, features in place and finishes on their walls (tests).
- [x] A refused edit shows its reason; bad outlines show `outlineIssues`; nothing is clamped (tests, find-it).
- [x] Type the walls is found by its text at 390 and 1280 px and makes a closed room (find-it).
- [x] Edit wall › Move in / Split / Join work from the wall list and one undo reverts each (find-it).
- [x] Dragging the plan handle moves the wall and one undo reverts the drag (find-it).
- [x] 3D Move walls drags a wall, one finger does not orbit, Undo reverts it (find-it, 390 and 1280 px).
- [x] Cut list, CSV and Fusion output are unchanged for a room edit (no `room` in `cutlist.ts`, `csv.ts`, `fusion.ts`).
