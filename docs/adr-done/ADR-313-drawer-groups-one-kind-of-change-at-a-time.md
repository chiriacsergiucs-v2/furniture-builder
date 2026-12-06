# ADR-313: Drawer groups: one kind of change at a time

- Status: Implemented
- Date: 2026-12-06
- Implemented: 2026-12-06 (built on the session branch; related suite 357 files passed)
- Depends on: ADR-312
- Design: this ADR (Decision); groups and per-target table from the session's Step 1 and Step 2 analysis (2026-12-06)
- Backlog: N486

## Context

User request (2026-12-06): "if I want to resize a piece, then I will click on the piece or any other compartment ...
and if I click the sizing button, then it will only show the resizes of the chosen piece. Or the chosen compartments
sizing (or ratios). Otherwise the size related inputs are not in the drawer. Similar to this, extrapolate and define the
groups of actions which can be extracted into separate drawer content", on phone and desktop. Step 1 found 11 groups at
85 % confidence or more from the code (Sizing, Contents, Divide, Fronts, Position, Multi-selection, Materials,
Construction, Lifecycle, Room, Results). User picks: the last group used stays open when the next selection offers it,
else the summary (pick 1); Construction and Materials become drawer groups that replace the Settings and Material
dialogs, and the app bar's Settings and Material open them (pick 2); on by default, the full drawer behind the More
switch (pick 3). Research: Shapr3D's adaptive UI suggests the tools of the selection (shapr3d.com blog "Behind the
Shapr3D user interface refresh"; verify: not opened); the old drawer (ADR-312) is the baseline.

## Decision

1. **Group row.** The editor drawer (phone sheet, desktop side panel, `shell/EditorWork`) starts with a toolbar
   "What to change", one button per group the selection offers (`groupsFor`, `src/store/drawerGroups.ts`):
   - piece editor, whole piece or nothing: Sizing, Construction, Material, Results;
   - a space: Sizing, Contents, Divide, Fronts (no Contents for a divided space);
   - project, nothing selected: Material, Construction, Results; one piece: Sizing, Contents (Edit this piece, quick
     counts), Position, Piece, Material, Construction, with the space groups first once a space inside it is picked;
     several pieces: Selection, Material; a kit, Room mode or a 3D model: no row, the drawer shows whole.
2. **Filter.** `Section` and `Group` take `drawerGroup` (one group or several); `InGroup` wraps other blocks. A block
   with none is the summary (title, path, structure tree, checks) and always shows. Picking a group shows only its
   blocks; tapping it again goes back to the summary. Outside the drawer (the dialogs) nothing is filtered.
3. **Sizing.** The whole piece's size for the piece; for a space, its own row of the split around it ("Size of this
   space", the same field the Division block edits) and its drawer heights; for a divided space also its parts' sizes.
   Sizes leave Contents (drawer heights) and Construction (the Settings editors' size fields). Size tags on the drawing
   open Sizing (`openLens` `group`).
4. **Construction and Material.** Construction shows Settings (a selected project piece's own settings); Material shows
   the Material control's fields. The app bar's Settings and Material open them when the selection offers them in
   Compose, else their dialogs as before.
5. **Default.** Flag `fb:drawerGroups` (`useDrawerGroups`), on unless 'off' is stored; More › "Drawer groups" turns it
   off. The jsdom tests written for the full drawer choose it (`renderApp` sets the flag off unless
   `drawerGroups: true`; `lens-requests` and `sheet-slot-contract` set it before load).

## Slices (one branch, one pull request)

1. Frame: flag, group state (`useUi.drawerGroup`), pure rules, group row, `Section`/`Group` filter, tags.
2. Space sizing: `SpaceSize`, `SplitEditor` split into layout (Divide) and sizes (Sizing).
3. Construction and Material groups; app bar buttons.
4. Default on, old drawer behind the switch.

## Alternatives considered

- **Tabs per section of today's drawer** — keeps sizes spread over Contents, Division and Settings, against the ask.
- **Separate screens per group** — loses the drawing beside the controls on desktop and adds navigation.

## Scope

- In scope: `src/ui/DrawerGroups.tsx`, `src/store/drawerGroups.ts`, `useDrawerGroups`, `uiStore`, `controls`,
  `Inspector`, `Editors`, `Project`, `Settings`, `PieceSettings`, `MaterialDialog`, `shell/EditorWork`, `AppBar`,
  `MoreMenu`, `drawingTools`, `Elevation`, styles, Russian texts, tests.
- Out of scope: the browser find-it script (G-676); the project's pieces list in every group, Room as a group, notch
  and rail sizes in Contents (G-677).

## Consequences

- Positive: one kind of change at a time; sizes in one place; Settings and Material in the drawer.
- Negative / risks: one tap more to reach a block; the summary hides most controls until a group is picked.
- Harder to change later: none (no model, storage or network change).

## Done when

- [x] `groupsFor` and `shownGroup` unit-tested (`tests/drawer-groups.test.ts`).
- [x] 390 and 1280 px: the whole piece offers Sizing, Construction, Material, Results; Sizing shows the size fields,
      the summary does not (`tests/find-it/drawer-groups.test.tsx`).
- [x] A space: Contents shows What goes here and not Doors and handles; Sizing shows "Size of this space" (same file).
- [x] Settings in the app bar opens Construction, no dialog (same file).
- [x] On by default; the More switch gives the full drawer back (same file); the earlier suites pass on the full drawer.
