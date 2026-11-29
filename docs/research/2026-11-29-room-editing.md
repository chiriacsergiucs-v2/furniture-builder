# Room creation and wall editing: research and decisions (2026-11-29)

[long] Written for ADR-308. Mechanisms and interaction patterns only; no branding, artwork or exact look is copied. Where a
fact could not be confirmed from a page that loaded, it says `unverified`. Repo claims cite file:line at `HEAD` (1b43dbd)
before this change.

## 1. Inventory: what exists

**Model** (`src/core/room.ts`)

- `Room`: `height`, `outline: Pt[]` (every wall parallel to x or z, ADR-059), `features`, optional `shape`, `walls`
  (backgrounds), `floor`, `outletDistances` (`room.ts:48-72`). A wall is the segment `outline[i] → outline[i+1]`
  (`wallEnds`, `room.ts:295`). No wall thickness field: not found in the repo.
- Ready shapes: rectangle, L, U, alcove (`shapeOutline`, `room.ts:203`), sizes checked by `checkRoomSizes` (`room.ts:256`);
  starting size from the pieces (`suggestRoomSize`, `room.ts:188`).
- Drawing by taps: `snapCorner` (10 mm step, closes square within 50 mm, `room.ts:883`), `closeOutline` (`room.ts:896`).
- Wall edit: only `setWallLength` (`room.ts:864`): stretches every corner beyond the wall's far end, so the room grows;
  it cannot move one wall on its own. No split, join, delete or move: not found in the repo.
- Checks: `outlineIssues` (`room.ts:375`), `roomChecks` (`room.ts:531`: outside room, door swing, window sill, opening past
  its wall at `room.ts:574`), `validateRoom` (`room.ts:938`). Wall backgrounds by wall index (`setWallFinish`, `room.ts:150`).
- Display boxes for 3D: `roomDisplayBoxes` (`room.ts:1046`), fixed 20 mm shell.

**UI and store**

- Create: `RoomSection` (`src/ui/Project.tsx:1722`): Add the room (`:1774`, default shape and suggested size), Draw the room
  (`:1778`, tap corners, `src/store/designRoomActions.ts:63-85`), ready-shape fields, Use a ready shape instead (`:1892`).
- Edit: one length field per wall (`Project.tsx:1913`), wall backgrounds, Draw the room again (`:1922`), RoomFeatures
  (doors, windows, obstacles, pipes, outlets; `src/ui/RoomFeatures.tsx`).
- Plan: `RoomPlan` (`src/ui/RoomDrawings.tsx:105`) with `RoomOutline` (`:895`): walls labelled "Wall n · length", not
  selectable or draggable. Pieces and the turn handle are draggable there.
- 3D: `RoomWalls` (`src/viewer/ViewerScene.tsx:954`) is display only; ADR-014 "viewer only selects" with listed exceptions
  (`CLAUDE.md`), of which the nearest is ADR-146 wall picture drag (`src/viewer/wallPictureDrag.ts`), a mode that is on
  "until tapped off, this page only, never saved" (`wallPictureDrag.ts:32`).
- Undo: project-level undo (ADR-051); `setRoom` commits one step (`designRoomActions.ts:52`).

**Open backlog and gaps about rooms**: G-428 angled walls (`docs/adr/GAPS.md:937`, Open); G-445 islands outside rectangle
rooms; G-446 Fill the room fills kitchen walls only; G-467 door near a corner; G-462 U/Alcove offset in Fill the room;
G-601 room drawings collapse at short landscape. No open `N` row is about room creation or wall editing: `docs/backlog.md`
rows N04, N07, N11, N13 (rooms in projects) are Done.

## 2. Research (five platforms)

Sources were fetched by web search; several vendor pages returned HTTP 403 to the page fetcher, so those facts come from
search summaries and are marked `unverified`.

### IKEA kitchen planner
- Creation: choose the room shape that matches the space (rectangular, open room, indent corner, diagonal), then enter the
  wall dimensions including windows, doors and obstacles; ceiling height and door and window positions are set at the start.
  Source: IKEA customer service, "How do I get started with the IKEA Kitchen planner?"
  (https://www.ikea.com/us/en/customer-service/knowledge/articles/g612cd5b-fb1e-47ff-9339-496e024g5d4b.html).
- A click can lock measurements so they do not change (same page, summary only: `unverified` for the exact control).
- Wall editing after the shape is set: not found. Phone: the planner states it is for large screens (IKEA help pages,
  summary: `unverified`). Takeaway: shape then typed dimensions is the proven creation flow; it is not a phone flow.

### Planner 5D
- Creation: a Rooms tool with Square and Rectangular rooms, or a custom room drawn point by point; after placing, resize the
  room or enter the wall length (https://intercom.help/planner-5d/en/articles/16902413-how-to-add-a-room).
- Thickness: select a wall in 2D, type a value or use minus and plus; select a room to set all its walls at once
  (https://support.planner5d.com/en/articles/15701690-how-to-change-wall-thickness). Mobile app: the iPhone and iPad
  steps are the web steps restated; exact mobile menus `unverified`.
- Wall drag, snapping, 3D handles: not found in the loaded sources.

### RoomSketcher
- Length: type an exact length while drawing, or select a wall and edit its length; changing one wall can adjust connected
  walls; a wall joined at a non-90° angle refuses the length change with a message; minimum length 100 mm
  (help.roomsketcher.com "How Do I Create Thick and Thin Walls?" and "First Steps in the RoomSketcher App": 403 to the
  fetcher, facts from search summary: `unverified`).
- Thickness: set before drawing or change after selecting a wall; plus and minus keys while drawing (same `unverified`).
- Takeaway: typed length while drawing, refuse with a visible message when the edit is not possible: both fit.

### Floorplanner
- Split: "click on the wall, choose split from the menu, the wall is now split into two parts"; then drag walls and corners
  until the room has the shape and size wanted; thickness per wall from the property menu. Source: an older Floorplanner
  manual (https://www.scribd.com/doc/125127654/Floor-Planner-Manual-En). It is an old manual: current behaviour `unverified`.
- Typed dimensions and exact snapping values: not found.

### SketchUp
- Rectangle: type length, comma, width into the measurements box and press Enter; blue dots and a Square tip show an
  inference; Shift locks the current direction (https://help.sketchup.com/en/sketchup/drawing-basic-shapes). Push/Pull and
  Move accept a typed distance, Shift locks the axis (Oregon State quick reference,
  https://web.engr.oregonstate.edu/~mjb/sketchup/SketchupQRC.pdf, summary only).
- Takeaway: "drag, or type the number" for the same operation; axis lock while dragging.

### Phone and touch, across the five
No source loaded says how a wall drag avoids clashing with orbit and pan, or the touch target size: `unverified` for all
five. The design below does not rely on them: it copies this repo's own proven pattern (ADR-146 mode, ADR-169 handle with a
44 px target, pointer capture on the pressed handle, `touch-action: none`).

## 3. Compare and decide

Fit: P = phone-first, O = offline, M = integer mm. Effort S/M/L in this repo.

| Feature | Seen in | P | O | M | Effort | Pick |
| --- | --- | --- | --- | --- | --- | --- |
| Ready shape + typed sizes | IKEA, Planner 5D | yes | yes | yes | done (ADR-059) | keep |
| Draw walls point by point | Planner 5D, Floorplanner | poor (no typing) | yes | 10 mm | done | keep |
| Type each wall as measured, last one closes | RoomSketcher (typed while drawing), SketchUp (type the number) | yes | yes | yes | M | **build** |
| Typed length of one wall | RoomSketcher, Planner 5D | yes | yes | yes | done | keep |
| Move one wall, neighbours follow | Floorplanner (drag walls), RoomSketcher | yes | yes | yes | M | **build** |
| Split a wall, join two | Floorplanner | yes | yes | yes | S | **build** |
| Refuse with a message | RoomSketcher | yes | yes | yes | S | **build** |
| Wall thickness | Planner 5D, RoomSketcher, Floorplanner | yes | yes | needs a value | M | no: G-626 |
| Angle of a wall, 15° snap | Floorplanner, RoomSketcher | yes | yes | not mm | L | no: G-428 |
| Plan handle on the selected wall | Floorplanner | yes | yes | yes | S | **build** |
| 3D drag of a wall | none found | risky | yes | yes | M | **build, as a mode** |
| Typing while dragging | SketchUp | no hover input on a phone | yes | yes | M | no: G-627 |

**Decided** (override any):

1. **Creation concept: Type the walls**, not another shape wizard. It is how a person with a tape measure already has the
   data, it needs no drawing precision on a 390 px screen, and it covers any orthogonal outline, not only four shapes.
2. **Wall-editing concept: select a wall, then Move / Split / Join with a typed amount**, with a drag handle as the fast
   path. Typing is exact and phone-friendly; the drag is the quick one.
3. **3D drag does not beat the plan handle for precision** (a perspective finger drag cannot hit 10 mm and clashes with
   orbit); it beats it for seeing the result against the real walls and pieces. So both are built, the plan handle first,
   3D as an opt-in mode (Move walls) that the user turns on, so orbit stays the default one-finger gesture.
4. **Angles are not built**: every wall stays parallel to x or z, so the 15° angle default does not apply; angled walls stay
   G-428 and need their own ADR (ADR-003/004). Length and move snap is 10 mm (default kept).
5. **Wall thickness is not built**: its default is an unknown physical fact (ADR-010), asked in G-626.
6. **One umbrella ADR (ADR-308)**, one branch, one pull request, slices as commits, as asked.

## 4. Edit rules

- **Undo and redo.** Every edit goes through `commitProject` as one step (ADR-051): a typed move, split or join is one step; a
  drag commits on the first move and amends after, so the whole drag is one step. A cancelled pointer ends the drag with the room as last committed; Undo removes
  the drag.
- **Cabinets and openings when a wall moves.** Pieces never move and nothing is clamped. A piece left outside the outline is
  the existing `outside-room` error (`roomChecks`, `room.ts:531`), shown in the problem banner and blocking CSV as before.
  Features on the moved wall travel with it; features on the neighbours keep their world position (`from` is rewritten, the
  neighbour's start corner moved); a neighbour that becomes shorter than a feature's end gets the existing warning
  (`room.ts:574`). A wall pushed through the room is reported by `outlineIssues` ("Walls a and b cross").
- **Split and join** refuse, with a visible reason, rather than drop anything: an opening across the cut, a wall with a
  picture, walls not in a line, different backgrounds.
- **Saved rooms.** The document is unchanged (outline, features, wall backgrounds), so no `schemaVersion` bump and no Dexie
  change; old rooms load and edit as they are (ADR-011, ADR-012). Editing drops the ready-shape tag, as `setWallLength` does.
- **Snapping.** 10 mm for length and move steps (Alt frees to 1 mm in drags); no angle step because there are no angles.
- **Cut list, print, Fusion.** Cut list: not affected, `src/core/cutlist.ts` has no `room` (grep count 0). CSV: not affected
  (`csv.ts` 0). Fusion export: not affected (`fusion.ts` 0). Romanian output `ro.ts`: not affected (0). Review pack plan: affected
  only in drawing: it draws `project.room.outline` (`src/core/reviewPack.ts:30-45`), so it shows the new outline. Export
  blocking: an `outside-room` error from a wall edit blocks CSV exactly as one from a piece move does.
