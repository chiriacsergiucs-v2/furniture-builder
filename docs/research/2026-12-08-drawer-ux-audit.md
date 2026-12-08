# Editor drawer UX audit: what bloats the drawer groups (2026-12-08)

Audit only: no app code was changed. The fixes followed in N504 (the user's picks: boards to Material, Position and
Piece hidden inside a project piece, "See the parts" dropped, the fitting group opens with no toggle-off); this record
describes the drawer before them. Scope: the editor drawer with drawer groups (ADR-313), its group row "What to
change", every group the selection offers, and the edits made through it, in the piece editor and in a project.

## Method and evidence

- Build audited: commit `b9a9f18`. While the report was written, `main` moved to `10cbfbe`, which changed two drawer
  files. The view switch lost Both (N501), so the drawing and the 3D view no longer show side by side. A divided
  space's Fronts now asks "Each section" or "Whole space". Line numbers cite `10cbfbe`. The findings this touches are
  marked in _Not verified_.

- Code: the group rules in `src/store/drawerGroups.ts:37` (`groupsFor`) and `:66` (`shownGroup`), the group row in
  `src/ui/DrawerGroups.tsx:124`, the group bodies in `src/ui/shell/EditorWork.tsx:151-203`, and the blocks tagged with
  a group in `src/ui/Inspector.tsx`, `src/ui/Project.tsx`, `src/ui/Editors.tsx` and `src/ui/Settings.tsx`.
- Browser (this session, Chromium against the production build `pnpm build && pnpm preview`, app defaults with drawer
  groups on): a walker script opened each context, pressed every group button, and recorded the drawer's controls
  (role and accessible name). It took a screenshot, then pressed the button again. A second script clicked each
  suspected round-trip control and recorded the state before and after: peek row text, shown group, offered groups,
  open dialog, editor mode, output tab, drawer scroll. The scripts lived in the session scratchpad and are not
  committed (ADR-015).
- Contexts walked at 390 px (phone, touch) and 1280 px:
  - Pieces: cabinet (Wardrobe, 3 sections + drawers), desk (Pedestal left), corner (L corner, Base L), frame
    (Dining table, 4 seats) and panels (Loose panels).
  - Selections: whole piece, a plain space and a divided space.
  - Project: with two pieces (Sideboard and Chest of drawers), nothing selected, one piece, one piece entered, and two
    pieces.
- Screenshots: `docs/research/ui-capture/drawer-audit/`.
- Labels: "browser" means seen in the browser in this session; "code" means read from the code only.

## 1. Summary: the top 5 bloat items

1. **Construction is a catch-all (D1, D9, D10).**
   - At 390 px, the cabinet's Construction group renders 329 controls, 79 of them unfolded (browser).
   - It mixes eight topics: the steps rail, bays and shelves (a second way to lay out the inside), construction,
     drawers and runners, limit checks, variables, boards and sheets, and fasteners.
   - It ends with this device's saved data and backup, which have nothing to do with the piece.
   - The Construction group of all five piece kinds and of the project with nothing selected shows "Keep saved
     data", "Back up now" and "Restore from backup" (browser, 390 and 1280). More › Saved data and backup also
     offers them. A project piece's Construction group does not.
2. **Four ways to the results (D2).**
   - On a phone, the parts are reached from the Results group, the "See the parts" row, the Cut List bottom tab and
     the Checks chip.
   - On a desktop, the Results group's five buttons (Parts, Sheets, Hardware, Assembly, Shopping) repeat the output
     tabs that are already on screen beside the drawer.
   - Results › Parts, when Parts is already the shown tab, only switches the editor from Compose to Build (browser:
     mode `mode-compose` → `mode-build`, tab unchanged).
3. **Selecting anything resets the drawer to the near-empty summary (D14).**
   - The shown group is kept only when the new selection offers it (`shownGroup`, `src/store/drawerGroups.ts:66`).
     Going from the whole piece (Sizing, Construction, Material, Results) to a space (Sizing, Contents, Divide,
     Fronts) drops Construction or Material.
   - A plain space's summary holds only the Structure tree (browser, `piece-cabinet-leaf-390-summary.png`).
   - Pressing the shown group again also returns to that summary (browser: Sizing → none). So the user taps a
     second time after almost every selection change.
4. **The same action has two or three buttons (D5, D6, D7, D8, D16).**
   - In a project piece:
     - Edit: the pencil on the peek row, "Edit this piece" in Contents, and "Open in the piece editor" in More actions.
     - Duplicate: the peek row and Piece › Duplicate.
     - The fold "More: clearance, merge" with Clearance, Merge and Split: under both Position and Piece.
   - In the piece editor:
     - Selecting the interior: the "Edit the interior" row, the "Edit the interior" link in Construction, and the rail
       step "2 Inside".
     - More › Settings and More › Material open the same groups as the group row.
   - On the phone, the pencil, the duplicate button and "Edit this piece" are on screen at once
     (`project-one-390-Contents.png`).
5. **Dead and misleading controls (D3, D4, D8, D11, D19).**
   - Panels: the Sizing group holds no size; the panel's size is only under Construction › "Panel — 600 × 300"
     (browser).
   - Tables and panels: their summary and Sizing show "Open Settings", which opens a Settings dialog that repeats the
     Construction group (browser: dialog "Settings: Dining table, 4 seats").
   - In Construction, the rail steps "1 Size" and "4 Boards" do nothing at 1280 px (browser: no state change). At
     390 px "1 Size" only scrolls 54 px; the size fields are not in that group.
   - In a space's Sizing, the space's own name ("Left") is a link that selects the same space (browser: no change).
   - The peek row says "Tap a space to edit it" for a table and loose panels, which have no spaces.

## 2. Drawer map

Groups offered by selection (`src/store/drawerGroups.ts:37-60`, confirmed in the browser), labels from
`src/ui/DrawerGroups.tsx:17-29`.

| Selection | Groups (in row order) | Browser |
| --- | --- | --- |
| Piece editor, nothing selected | Sizing, Construction, Material, Results | yes, 5 piece kinds, 390 and 1280 |
| Piece editor, plain space | Sizing, Contents, Divide, Fronts | yes: cabinet, desk, corner |
| Piece editor, divided space | Sizing, Divide, Fronts | yes: cabinet (desk, corner, frame, panels have none) |
| Project, nothing selected | Material, Construction, Results, Room | yes, 390 and 1280 |
| Project, one piece | Sizing, Contents, Position, Piece, Material, Construction | yes, 390 and 1280 |
| Project, one piece entered, divided space | Sizing, Divide, Fronts, Position, Piece, Material, Construction | yes, 390 and 1280 |
| Project, two or more pieces | Selection, Material | yes, 390 and 1280 |
| Kit, or one 3D model | none (whole drawer) | code only |

What each group holds. Counts are controls seen at 390 px, including the group row and the summary blocks.

| Selection | Group | Blocks and controls | Source |
| --- | --- | --- | --- |
| Piece, whole | (summary) | Structure fold and tree; "Edit the interior" row; "See the parts" row; "Open Settings" when there are no spaces | `src/ui/Inspector.tsx:279-346` |
| Piece, whole | Sizing | Width, Height, Depth (each with − and +); for panels nothing but "Open Settings" | `src/ui/Inspector.tsx:306-310` |
| Piece, whole | Construction | Steps rail (Size, Inside, Build, Boards, Cut); "Edit the interior" link; Bays and shelves; Stands on; Construction; Drawers and runners; Checks; Variables; Boards, sheets and saw cut; Fasteners; saved data and backup (cabinet: 329 controls, 79 unfolded) | `src/ui/shell/EditorWork.tsx:170-176`, `src/ui/Settings.tsx:60-95`, `src/ui/Inspector.tsx:1240-1300` |
| Piece, whole | Material | Apply to (Part, Item); part chips; Replace parts with their own board too; Board; Board from a seller; Edge band; Band from a seller; Apply material | `src/ui/shell/EditorWork.tsx:177-182` |
| Piece, whole | Results | Phone: a Results fold with Parts, Sheets, Hardware, Assembly, Shopping, each opening its output card. Desktop: the same five buttons, each switching to Build | `src/ui/shell/EditorWork.tsx:183-198`, `:467-475` |
| Plain space | (summary) | Structure fold and tree only | `src/ui/Inspector.tsx:240-253` |
| Plain space | Sizing | "Size of this space": its own row of the split around it (name link, Share or mm, value) | `src/ui/Inspector.tsx:920-958` |
| Plain space | Contents | What goes here (Empty, Shelves, Drawers, Hanging) and that kind's fields | `src/ui/Inspector.tsx:491-560` |
| Plain space | Divide | Divide this space (Side by side, Stacked); Layouts fold | `src/ui/Inspector.tsx:679-690`, `:736-738` |
| Plain space | Fronts | Doors and handles: Front, Hinges on, Handles on the doors | `src/ui/Inspector.tsx:699-733` |
| Divided space | Sizing | "Select the whole piece" (root) or its own row; Division: each part's name link and sizing | `src/ui/Inspector.tsx:692-694`, `:950-953` |
| Divided space | Divide | Division: Direction, Parts, Remove dividers; Layouts fold | `src/ui/Inspector.tsx:692-694`, `:974-976` |
| Divided space | Fronts | Front only | `src/ui/Inspector.tsx:699-733` |
| Project, none | (summary) | Add (peek row); Pieces list with Select; Add a piece; History fold | `src/ui/Project.tsx` |
| Project, none | Material | Apply to (Part, Item, Group, Whole project) and the board and band fields | `src/ui/shell/EditorWork.tsx:177-182` |
| Project, none | Construction | Run parts (board, worktop, trim, handles, sink, hob, scribe allowance, Suggest run parts); Project settings; Variables; Definition lists; Fasteners; kerf; Save as project template; saved data and backup | `src/ui/Settings.tsx:78-79`, `:89-92` |
| Project, none | Results | Results fold, five output buttons | `src/ui/shell/EditorWork.tsx:461-469` |
| Project, none | Room | Add the room, Draw the room, Type the walls, Import room from 3D model, Plan picture | `src/ui/Project.tsx` (Room mode, N474) |
| Project, one piece | (summary) | Peek row: Edit (pencil), Duplicate; Pieces list with All pieces, Previous, Next; piece title with Lock and More actions; Structure fold; History fold | `src/ui/Project.tsx:611-660`, `:350-395` |
| Project, one piece | Sizing | Width, Height, Depth, each with a Bind button | `src/ui/Project.tsx:398-416` |
| Project, one piece | Contents | "Edit this piece"; the count stepper (vertical and horizontal dividers) | `src/ui/Project.tsx:417-428`, `src/ui/Inspector.tsx:251-253` |
| Project, one piece | Position | Turn left, Turn right, Mirror; Position fold (Against the wall, Floor, Wall, On a piece, Anywhere, From left, From back, Move to); "More: clearance, merge" fold | `src/ui/Project.tsx:433-436`, `:467-530`, `:551-560` |
| Project, one piece | Piece | Duplicate; Add a linked copy; "More: clearance, merge" fold | `src/ui/Project.tsx:430-432`, `:1094-1120`, `:551-560` |
| Project, one piece | Material | Apply to (Part, Item, Group, Whole project), board and band fields, Suggest a style | `src/ui/shell/EditorWork.tsx:177-182` |
| Project, one piece | Construction | The piece's settings: steps rail, Bays and shelves, Construction and the rest, like the piece editor | `src/ui/shell/EditorWork.tsx:170-176` |
| Project, two pieces | Selection | Duplicate, Turn, Mirror, Group, Delete, Clear selection, seven Align buttons, Common top, Common bottom, Shared sides, Connected | `src/ui/Project.tsx:349-351` |

Outside the drawer, the app also offers:
- More › Settings and More › Material (`src/ui/shell/MoreMenu.tsx:182-208`), which open the Construction and Material
  groups.
- The Cut List switch and bottom tab, and the Checks chip on the peek row (`src/ui/shell/EditorWork.tsx:432-446`).

## 3. Findings

Type: flaw, redundancy, round trip, duplicate button, duplicate entry, dead control. Severity: High blocks or
misleads; Medium adds taps or confuses; Low is cosmetic or wording.

| Id | Type | Severity | Where | Evidence | Why it bloats | Suggested direction |
| --- | --- | --- | --- | --- | --- | --- |
| D1 | duplicate entry | High | Construction: piece editor (all kinds) and project with nothing selected | `src/ui/Settings.tsx:89-92` renders `SavedDataPanel` in every Settings body; browser (390 and 1280): "Keep saved data", "Back up now", "Restore from backup" in those six Construction groups; not in a project piece's Construction (`PieceSettingsBody`, `src/ui/shell/EditorWork.tsx:174`); More › Saved data and backup (`src/ui/shell/MoreMenu.tsx:358-361`) | Device backup sits at the bottom of a piece's construction and pads the longest group | Keep saved data only in More › Saved data and backup |
| D2 | redundancy | Medium | Results group | `src/ui/shell/EditorWork.tsx:183-198` and `:467-475`; browser 1280: the five Results buttons beside the output tabs Parts, Sheets, Hardware, Assembly, Shopping (`piece-cabinet-whole-1280-Results.png`); Results › Parts with Parts already shown only switches Compose → Build; phone: Results, the "See the parts" row (`src/ui/Inspector.tsx:322-339`), the Cut List tab and the Checks chip all reach the outputs | Four paths to the same place; on a desktop the group repeats what is already on screen | Drop the Results group on a desktop; on a phone keep one entry |
| D3 | flaw | High | Panels › Sizing | browser: Sizing for Loose panels holds only "Open Settings" (`piece-panels-whole-390-Sizing.png`); the size is under Construction › "Panel — 600 × 300" | The group named for sizes has no size; the user must guess Construction | Put each panel's size under Sizing |
| D4 | duplicate button | Medium | Table and panels: summary and Sizing | `src/ui/Inspector.tsx:341-346` calls `setSettingsOpen(true)` whatever the groups; browser: opens the dialog "Settings: Dining table, 4 seats" and "Settings: Loose panels" while the Construction group button sits above | A second copy of the Construction group, as a dialog | With groups on, open the Construction group instead, or drop the button |
| D5 | duplicate entry | Medium | Project piece: Position and Piece | `src/ui/Project.tsx:104` (`CLEARANCE_GROUPS = ['position', 'lifecycle']`), `:551-560`; browser: the same fold (Clearance, Merge, Split) in both groups | The same 16 controls appear twice; a user cannot tell which group owns them | Give the fold one group |
| D6 | duplicate button | Medium | Project piece: peek row, Contents, More actions | peek pencil `src/ui/Project.tsx:636-641` and Contents "Edit this piece" `:417-428` both call `editInPlace`; More actions "Open in the piece editor" `:845`; browser: the pencil and "Edit this piece" on screen together (`project-one-390-Contents.png`) | Three entries to edit one piece; Contents holds little else (the count stepper) | Keep one edit entry; let Contents hold the piece's contents |
| D7 | duplicate button | Low | Project piece: peek row and Piece group | peek "Duplicate {name}" `src/ui/Project.tsx:644-655`; Piece › Duplicate `:1094-1120`; browser: both shown (`project-one-390-Piece.png`) | The same action twice on one screen | Keep one |
| D8 | dead control | Medium | Construction steps rail | `src/ui/Inspector.tsx:410-423`: "Size" scrolls to `.settings-body .inspector`, but `PieceDims` hides the sizes in a group (`:1233`); browser 1280: "1 Size" and "4 Boards" change nothing; 390: "1 Size" scrolls 54 px. "2 Inside" leaves the group and drops it (Construction → none), like the "Edit the interior" link (`:1293`) below it and the summary row | The rail repeats the group row and three of its steps go nowhere or repeat other buttons | Drop the rail in the drawer, or keep only steps that lead somewhere new |
| D9 | flaw | High | Construction | browser: 329 controls for the cabinet (79 unfolded), 426 for the table (69 unfolded); eight topics; "4 Boards" scrolls 2106 px at 390 | The longest group mixes unrelated jobs, so a change of construction means scrolling past variables, checks and boards | Split boards and sheets, variables and checks into their own places |
| D10 | redundancy | Medium | Construction › Bays and shelves | `src/ui/Inspector.tsx:2290-2305`; browser: bays, shelves per bay and doors per bay in Construction | A second way to lay out the inside, besides Contents and Divide on the spaces; it replaces the hand-made layout after a confirm | Move it to the interior's Divide group, or present it as a layout |
| D11 | round trip | Low | Plain space › Sizing | `src/ui/Inspector.tsx:938-945` reuses `SplitEditor` with `only`; its name link (`:1078`) calls `onSelect` on the space already selected; browser: "Left" → no change | A link that goes nowhere | Show the name as text when it is the selected space |
| D12 | round trip | Low | Divided root › Sizing | `src/ui/Inspector.tsx:947-953`; browser: "Select the whole piece" → whole piece, then Sizing again | The group offers no size, only a hop to another selection | Show the piece's size here, or leave Sizing out for a space that fills the piece |
| D13 | flaw | Low | Divided space: Sizing and Divide | `src/ui/Inspector.tsx:110` (`DIVISION_GROUPS`), `:692-694`, `:974-976`; browser: a block titled "Division" in both groups with different content | One title for two different blocks | Title the Sizing part "Part sizes" |
| D14 | round trip | Medium | Every selection change; pressing the shown group | `src/store/drawerGroups.ts:66-73`; `src/ui/DrawerGroups.tsx:141-146` (pressing the shown group shows none); browser: Construction → none after "Edit the interior"; Sizing → none on a second press; the plain-space summary holds only the tree | A state with no actions that the user lands in again and again | Open a group that fits the new selection (for example Contents for a space) instead of the summary |
| D15 | flaw | Low | Every group of a space | browser: the Structure fold sits above the group's block in Divide and Fronts, below it in Sizing and Contents (`piece-cabinet-leaf-390-*.png`) | The same block moves, so the eye hunts for the controls | Keep the tree in one place, or out of the groups |
| D16 | duplicate button | Low | More › Settings, More › Material | `src/ui/shell/MoreMenu.tsx:182-208` (`openDrawerGroup`); browser: they open Construction and Material, which are on the group row | Two entries for each group; More › Settings is also not called Construction | Keep them only where the group row is absent |
| D17 | flaw | Low | Group row order | `src/store/drawerGroups.ts:47-60`; browser: piece Sizing, Construction, Material, Results; project Material, Construction, Results, Room; project piece Material before Construction | The same group moves place between contexts | One fixed order |
| D18 | flaw | Low | Labels | `src/ui/DrawerGroups.tsx:24` (group `lifecycle` labelled "Piece"); browser: a fold titled "Construction" inside the Construction group; a "Checks" fold (limits) in Construction while "Checks" is also the output tab | Same word, different things | Rename the inner folds |
| D19 | flaw | Low | Peek row and summary for a table or panels | `src/ui/shell/EditorWork.tsx:407-411`; browser: "Tap a space to edit it" and an empty Structure fold for Dining table and Loose panels (`piece-frame-whole-390-summary.png`) | Tells the user to do something the piece cannot do | Name the piece instead, and hide Structure when there are no spaces |
| D20 | redundancy | Low | Project at 1280: Select | browser: three "Select" check boxes, in the Pieces list, the plan toolbar and the front view toolbar (`project-none-1280-summary.png`) | One mode, three switches | One switch |
| D21 | flaw | Low | Project piece group row at 390 | browser: seven groups (Sizing, Divide, Fronts, Position, Piece, Material, Construction) when entered; the row scrolls sideways and Construction is cut to "C" (`project-one-390-Piece.png`) | The last groups are hidden off the edge | Fewer groups (see D5, D6) |

## 4. Duplicate matrix

| Setting or action | Places it is reachable |
| --- | --- |
| Piece size (W, H, D) | Sizing (whole piece); the rail's "1 Size" (Construction; does nothing); the Settings dialog via "Open Settings" (table and panels); a divided root's Sizing via "Select the whole piece" |
| Select the interior | "Edit the interior" row (summary); "Edit the interior" link (Construction); rail "2 Inside" (Construction); the Structure tree; a tap on the drawing |
| Lay out the inside | Contents and Divide on each space; Layouts fold (Divide); Bays and shelves (Construction) |
| Outputs (Parts, Sheets, Hardware, Assembly, Shopping, Checks) | Results group; "See the parts" row; Cut List tab or switch; Checks chip (phone); rail "5 Cut"; desktop output tabs beside the drawer |
| Construction and settings | Construction group; More › Settings; "Open Settings" dialog (table, panels); "Size, boards and construction" dialog with groups off (`src/ui/Project.tsx:449-459`) |
| Material | Material group; More › Material; Construction › Boards, sheets and saw cut (board list, not assignment) |
| Saved data and backup | Construction (piece editor; project with nothing selected); More › Saved data and backup |
| Edit a project piece | Peek row pencil; Contents › Edit this piece; More actions › Open in the piece editor |
| Duplicate a project piece | Peek row; Piece › Duplicate; Selection › Duplicate (several) |
| Clearance, merge, split | Position › More: clearance, merge; Piece › More: clearance, merge |
| Turn and mirror | Position (one piece); Selection (several); R key (N490) |
| Select mode (project, desktop) | Pieces list; plan toolbar; front view toolbar |

## 5. Round-trip list

Each was clicked in the browser at the width given. Each line gives the click and the state it led to.

1. Construction → rail "1 Size" → same group, no size field. 1280: nothing changes. 390: scrolls 54 px.
2. Construction → rail "4 Boards" → 1280: nothing changes. 390: scrolls 2106 px down the same group.
3. Construction → "Edit the interior" link, or rail "2 Inside" → the interior is selected and the group row is
   Sizing, Divide, Fronts with none shown. Construction is lost, and a tap is needed to open a group.
4. Summary → "Edit the interior" row → same result as 3.
5. Sizing pressed while shown → the summary (a plain space: only the tree) → press Sizing again to get back.
6. Divided root → Sizing → "Select the whole piece" → whole piece, Sizing → the piece's size. This is two selections
   for one size.
7. Plain space → Sizing → its own name link "Left" → no change.
8. Table or panels → "Open Settings" → dialog "Settings: …", a copy of the Construction group → close it → back where
   you started.
9. Desktop → Results → Parts while Parts is the shown tab → only the editor mode changes, Compose → Build.
10. More › Settings → the Construction group (same as its button on the group row). More › Material → the Material
    group.

## 6. Not verified

- **D20 on current main:** the three Select switches were seen in Both view on `b9a9f18`. Both is gone on `10cbfbe`
  (N501), so the front view's switch may no longer show beside the plan's. Re-check on `main`.
- **Fronts on a divided space:** on `10cbfbe`, choosing a front asks "Each section" or "Whole space" (N501), one more
  step that was not walked.
- **Kit and a single 3D model selected:** code only (`groupsFor` returns no groups). Not walked.
- **Room group side effect:** pressing Room turns Room mode on, and any other group turns it off
  (`src/ui/DrawerGroups.tsx:142-145`). Code only. Not clicked.
- **Divided spaces in a desk, corner, table or panels:** none exist in the walked templates; the walker found no
  divided space in their trees.
- **Desktop group row overflow:** at 1280 the piece and project rows fit (screenshots). The seven-group row was only
  seen at 390 px.
- **Other pieces in the catalog** (beds, chairs, sofas and the rest): not walked one by one. They are frame or cabinet
  pieces, the same kinds as the ones walked.

Every finding above was seen in the browser, except the code-only items listed in this section. "Suggested direction"
entries are directions, not decisions; the owner picks the fixes.
