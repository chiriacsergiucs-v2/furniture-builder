# Flow components: every building block of a design flow

Date: 2026-12-08. Request (user): "when somebody builds a furniture, he has a unique way of doing it … could you define all
of the components that could define an entire flow?", then "Save as a research doc, then list a 'viable user behaviour'
examples 30 items list".

A flow is any order of **(scope, action)** steps. Two users who start in different places use the same building blocks
in a different order. This document names the blocks, then lists 30 viable flows built from them.

Evidence: read from the code on `main` at `f3e44b8` and later. Nothing in this document was run in a browser; where a
behaviour is inferred and not checked, it says **unverified**.

## 1. Scopes — what is being edited

| Scope   | What it holds                                                                                   | Source                                                                        |
| ------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Room    | Walls, doors and windows, outlets, wall pictures, surfaces, an imported 3D room                 | `src/ui/RoomWalls.tsx`, `src/ui/RoomFeatures.tsx`, `src/ui/RoomSurfaces.tsx`   |
| Project | Pieces placed in the room, groups, runs (worktops, plinths), shared sides, project variables    | `src/core/projectDoc.ts:385` (`Project`)                                      |
| Piece   | One of: cabinet, desk, corner, panel, frame, panel set                                          | `src/core/productTypes.ts:402-407`                                            |
| Space   | A tree inside a piece: empty, shelves, hanging, drawers, or a split into more spaces            | `src/core/productTypes.ts:124` (`Space`)                                      |
| Front   | Doors, sliding doors, flap, handles (bar, knob, push), appliances                               | `src/core/productTypes.ts:8-60`                                               |

## 2. Entry points — how a flow starts

| Id  | Entry point                                    | Where                                            |
| --- | ---------------------------------------------- | ------------------------------------------------ |
| E1  | A blank piece, typed at its final size         | Start, then the piece editor                     |
| E2  | A catalog item or a template                   | `src/ui/Catalog.tsx`, `src/ui/Templates.tsx`     |
| E3  | The wizard: answer questions, get a piece      | `src/ui/Wizard.tsx`                              |
| E4  | Room first: draw the walls, then add pieces    | `src/ui/RoomWalls.tsx`                           |
| E5  | Fill a room, or a TV-wall preset               | `src/ui/RoomFill.tsx`, `src/ui/TvWalls.tsx`      |
| E6  | Import a room from a 3D model (GLB)            | Room from 3D model (N458–N461, N500)             |
| E7  | A project template                             | `src/ui/ProjectTemplates.tsx`                    |
| E8  | A share link, a share code or an imported file | `src/ui/Share.tsx`, `src/ui/ShareCode.tsx`       |

## 3. Actions — the verbs

The drawer groups (`src/store/drawerGroups.ts:7`) are the action set:

| Id  | Action       | What it does                                                         |
| --- | ------------ | -------------------------------------------------------------------- |
| A1  | Sizing       | Outer size of a piece; part sizes of a divided space                 |
| A2  | Divide       | Split a space into rows or columns; set the bays                     |
| A3  | Contents     | Shelves, hanging rail, drawers in a space                            |
| A4  | Fronts       | Doors, sliding doors, flaps, handles, appliances                     |
| A5  | Position     | Move or turn a piece in the room                                     |
| A6  | Lifecycle    | Duplicate, replace, delete; clearances                               |
| A7  | Selection    | One piece, several pieces, a group                                   |
| A8  | Materials    | Boards and edge band                                                 |
| A9  | Construction | Joints, fasteners, variables, warning limits                         |
| A10 | Results      | Parts, sheets, hardware, assembly, shopping, print (`src/ui/shell/EditorWork.tsx:278-282`) |
| A11 | Room         | Walls, openings, outlets, pictures, surfaces                         |

## 4. Moves — between scopes and across time

| Id  | Move                                                            |
| --- | --------------------------------------------------------------- |
| M1  | Room → Project: add or place a piece                            |
| M2  | Project → Piece: enter a piece                                  |
| M3  | Piece → Space: select a space (in the drawing or the structure) |
| M4  | Back up: Space → Piece → Project → Room                         |
| M5  | Undo, redo                                                      |
| M6  | Save, autosave, reopen later                                    |
| M7  | Save to catalog or as a project template (a reusable result)    |

## 5. Rules that make any order viable

- One design holds everything; every view is a projection of `buildModel()` (ADR-004). Going back to any step is
  always possible because nothing is computed once and frozen.
- Resizing a piece re-splits its spaces into exact integer millimetres (ADR-003).
- A size that does not fit is a diagnostic, never a silent clamp (ADR-008); errors block export.
- Variables tie a size to another size (piece, project or room).
- **Unverified:** what happens to placed pieces when the room shrinks under them (pushed, flagged, or left
  overlapping), and whether a run (worktop, plinth) follows a piece resized after the run was made.

## 6. Thirty viable user behaviours

Each line: who works this way, then the flow as ids from sections 2–4.

### Piece first

1. **Size first, then split** (the owner's way): E1 → A1 → A2 → A2 (nested) → A3 → A4 → A8 → A10.
2. **Split first, size last**: E1 → A2 → A3 → A1 (final size; the splits re-divide) → A10.
3. **Fronts before insides**: E1 → A1 → A4 (doors) → A2 → A3 → A10 (check that the doors still cover the spaces).
4. **Material-driven**: E1 → A8 (board thickness first) → A1 → A2 → A3 → A10 (sheets) → A8 (change board) → A10.
5. **Construction-driven**: E1 → A9 (joints, fasteners) → A1 → A2 → A10 (hardware).
6. **Catalog and adapt**: E2 → A1 → A3 (swap shelves for drawers) → A4 → A10.
7. **Wizard and fine-tune**: E3 → A1 → A2 → A10.
8. **Cut list check loop**: E1 → A1 → A2 → A10 (parts) → A1 → A10 (sheets) → A1 → A10, until a sheet layout fits.
9. **Inside-out from one space**: E1 → M3 → A3 (drawers in one space) → A2 (split beside it) → A1 → A10.
10. **Panel or frame only**: E1 (panel, frame or panel set) → A1 → A8 → A10.

### Room first

11. **Room, then fill**: E4 → A11 (walls) → A11 (doors, windows, outlets) → E5 (fill) → M2 → A1 → A2 → A3 → A10.
12. **Room, piece, room, piece** (the owner's second example): E4 → A11 → M1 → A1 → M4 → A11 (resize the room) →
    M2 → A1 → A2 → A3 → A10.
13. **Imported room**: E6 → M1 → A5 → M2 → A1 → A2 → A10.
14. **TV wall**: E4 → A11 → E5 (TV-wall preset) → M2 → A1 → A4 → A10.
15. **Around an outlet**: E4 → A11 (outlet) → M1 → A5 → M2 → A2 (split around the outlet height) → A10.
16. **Wall picture as a guide**: E4 → A11 (wall picture) → M1 → A5 → A1 (match the picture) → A10.
17. **Kitchen run**: E7 or E4 → M1 (several base units) → A5 → A9 (worktop, plinth on the project) → M2 → A3 → A10.
18. **Corner first**: E4 → M1 (corner piece) → A5 → M1 (pieces on each side) → A1 → A10.

### Project and many pieces

19. **One piece, then copies**: E1 → A1 → A2 → A3 → M1 → A6 (duplicate) → A5 → A10 (project totals).
20. **Batch edit**: Project → A7 (select several) → A8 (same board) → A10.
21. **Group and resize**: Project → A7 (group) → A1 (shared height) → M2 → A2 → A10.
22. **Replace a piece**: Project → A7 → A6 (replace with a catalog item) → A1 → A10.
23. **Remove and rebalance**: Project → A6 (delete) → A5 (close the gap) → A1 (widen a neighbour) → A10.
24. **Template project**: E7 → A11 (adjust walls) → M2 → A1 on each piece → A10.

### Revisit and change

25. **Change of mind on width**: any flow → A10 → M4 → A1 (new width) → M3 → A2 (check part sizes) → A10.
26. **Undo exploration**: E1 → A2 → A3 → M5 (undo twice) → A2 (other split) → A10.
27. **Shared design**: E8 → A1 → A8 → A10 → M6.
28. **Reuse my own piece**: E1 → A1 → A2 → A3 → M7 (save to catalog) → later E2 → A1 → A10.
29. **Resume tomorrow**: any flow → M6 (autosave) → reopen → M4 → A1 → A10.
30. **Shopping last**: any flow → A10 (hardware) → A4 (other handle) → A10 (shopping, print).

## 7. Open points

- **Unverified:** flows 12, 23 and 25 change a size after other steps. That they keep the later steps intact is
  inferred from ADR-003, ADR-004 and ADR-008, not run.
- **Unverified:** flow 17 assumes a run follows a piece resized after the run was made.
- No browser script plays these flows yet. One per section (four flows) would prove the order-free claim.
