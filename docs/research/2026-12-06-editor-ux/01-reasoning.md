# Why the phone editor changed: the recorded reasoning behind the canvas editor

Date: 2026-12-06. Read-only reconstruction from the repository and the design-spec artifact that ADR-283 links. Every
claim cites a file and line, a backlog row, a gap id or a pull request. Where the repository does not show something,
the text says "not found in the repo". Nothing in this file was measured in a browser or on a phone today.

The user's question (2026-12-06): "What was the reasoning to make the UI less usable?", with six complaints:
(1) search and clicking the breadcrumb are confusing; (2) the mobile drawer lost functionality; (3) switching a space
to shelves or drawers is hard to find and the breadcrumbs are endless; (4) dragging a piece is buggy: after it snaps
or connects, aligning it moves all the other pieces, and the Align button moves them into the wall; (5) search on
mobile wastes the display; (6) the new 2D/3D view buttons give little help.

Sources read: `docs/adr-done/ADR-283` to `ADR-290`, `docs/adr/ADR-295`, `docs/backlog.md` rows N366 to N373, N374,
N385, N386, N475, `docs/adr/GAPS.md` and `GAPS-archive.md`, `.claude/skills/ui-rework/SKILL.md`,
`docs/research/2026-11-26-mobile-middle-ground-inventory.md`, the architecture audit
(`docs/research/2026-12-04-architecture-audit/`), the code, and the design spec
https://claude.ai/artifact/HbCBLzkvgFuxRxmUKNzqF3 (outside the repo; linked from
`docs/adr-done/ADR-283-edit-on-the-canvas-on-phones-selection-ladder-chip-rail-and.md:7`). The git history in this
clone is shallow (264 commits, oldest 2026-11-26), so pull requests #307 to #314 are known only from the documents that
name them.

## 1. Timeline

| Date | What happened | The user's words (where recorded) | Evidence |
| ---- | ------------- | --------------------------------- | -------- |
| 2026-10-25 | The View switch (Front · 3D · Both) is added. | "have 2d and 3d on the same screen, with the old 2d 3d tabs component. Also add the combined to that tabs component" | `docs/backlog.md:115` (N76), ADR-081 |
| 2026-10-28 | One view container in Compose and Build & Preview, labels **2D · 3D · Both**, also in phone Compose. | "ADR to have the views container same in compose and build and preview. Same 2D(rename it to 2D from Plan), 3D and both toggle"; answers "265 yes, 266, stay 267, yes 268 …" | `docs/adr-done/ADR-144-use-one-view-container-with-2d-3d-and-both-in-compose-and-bu.md:9-17`, `docs/backlog.md:184` (N145), G-265 to G-269 (`docs/adr/GAPS-archive.md:2294-2330`), `src/ui/viewChoice.ts:16-32`, `docs/ui-design.md:178-179` |
| 2026-11-04 | Snapped pieces are recorded as connected and move together; Alt moves one alone. | answers "Record, re-check and move together", "Automatically when snapped, plus a toggle" | `docs/adr-done/ADR-168-store-connections-between-touching-pieces-that-re-check-and.md:9-10, 35-45` |
| 2026-11-10 | UI audit of aligning: Align follows the first piece's wall; a **Move alone** toggle is added for phones. | domain-by-domain UI audit request | `docs/adr-done/ADR-251-ui-audit-aligning-along-each-wall-alone-on-a-phone.md:13-14, 40-56` |
| 2026-11-22 | The rework request. | "create a new approach towards increasing mobile first usability of the editor ... something that wont even resemble the current drawer architecture, but rather enhance the 3d canvas, include functionality within the 3d editor, maintaining all actions (hard limit, new implementation has 100% of current flows and features and configuration-styled editor)" | `ADR-283:13-16`; `docs/backlog.md:420` (N366) |
| 2026-11-22 | Design study (six concepts, weighted scores), prototype; ADR-283 written, then built after "Implement it": flag `fb:canvasEditor`, **off by default**, selection ladder ("Selection path"), chip rail ordered by use, lens card showing one block at a time. | "Implement it" | `ADR-283:22-48`; N366; design spec §4 |
| 2026-11-22 | Slices 2 to 7 as ADR-284 to ADR-289 (size tags, divide handles, picks in an empty space, problem pins, output lenses, **Find an action** and first-run hints). | "Proveed slices" | `ADR-284:13`, `ADR-285:13`, `ADR-286:13`, `ADR-287:13`, `ADR-288:13`, `ADR-289:13`; N367 to N372 |
| 2026-11-22 | The canvas editor becomes the phone default; the sheet stays behind the More switch. | "Canvas on by default (Recommended)" | `docs/adr-done/ADR-290-turn-the-canvas-editor-on-by-default-on-phones.md:13-16`; N373; G-580 (`docs/adr/GAPS-archive.md:4423-4433`) |
| 2026-11-22 | Same day, first bug from the user on Android: "Editing a piece does not allow to move to stacked, nothing happens, android". Fixed in emulation; device check still open. | quoted | `docs/backlog.md:428` (N374); G-581 (`docs/adr/GAPS.md:1642`) |
| 2026-11-22 | The rework shipped as eight stacked pull requests #307 to #314; the user asked that a future rework be "delivered through 1 single pr, 1 branch", which became the `ui-rework` skill. | "delivered through 1 single pr, 1 branch" | `.claude/skills/ui-rework/SKILL.md:8-12` |
| 2026-11-26 | Catch-up live-verify finds Settings cannot scroll inside the canvas card (G-599, fixed in N386). | — | `docs/adr/GAPS-archive.md:4528-4538`; `docs/backlog.md:440` (N386) |
| 2026-11-26 | The user, on an Android phone in Chrome, rejects parts of the rework; ADR-295 "middle ground": chip rail, per-block lens and chip ordering dropped; one scrolling panel, a fixed edit bar (Find, **Edit**, Checks), a fixed "Jump to section" index; ladder, Find, hints and the More switch kept. | "Build a middle ground between the original UI and the recent rework" | `docs/adr/ADR-295-phone-editor-middle-ground-one-scroll-panel.md:12-53`; `docs/backlog.md:439` (N385); `docs/research/2026-11-26-mobile-middle-ground-inventory.md` |
| 2026-11-27 | The middle-ground acceptance script fails 16 checks against the current default (stale selectors and a quick-count card 23 px below the viewport); recorded, not repaired. | "Also do the medium work" | G-624 (`docs/adr/GAPS.md:1970-1980`) |
| 2026-12-04 | Architecture audit: three device flags keep two implementations alive (wizard, catalog, phone editor); decision **D5** "Which phone editor presentation stays" is left to the user. | — | `docs/research/2026-12-04-architecture-audit/findings-register.md:939-966` (AUD-025); `migration-roadmap.md:1376, 1384` |
| 2026-12-06 | The find-it test helper now runs on the app's default UI; the sheet is tested only on explicit opt-in. | "proceed until finished" | `docs/backlog.md:528` (N475); `tests/find-it/setup.tsx:92-104` |

## 2. Stated goals and the evaluation

**Goals.** ADR-283 states the problem as visibility: on a phone the sheet at half height "covers 40 % of the screen
and never re-frames the drawing, so the space being edited can sit under it; at full height the drawing is gone"
(`ADR-283:18-20`). The positive consequence it expects is "the selected part stays visible while editing; one group at
a time instead of a long list" (`ADR-283:65`). The hard limit was parity: "100% of current flows and features"
(`ADR-283:15`).

**Evaluation (design spec, outside the repo).** Six concepts plus today's sheet (B0) were scored 1 to 5 on weighted
criteria: parity 25, task efficiency 20, model visibility 15, precision 15, accessibility 10, discoverability 10,
rendering cost 5 (design spec §4; the same defaults are in `.claude/skills/ui-rework/SKILL.md:44-50`). Three rounds:

| Round | Canvas-native layers (C6) | Runner-up | Today's sheet (B0) |
| ----- | ------------------------- | --------- | ------------------ |
| 1 | 89 % | C4 command palette 80 % | 72 % |
| 2 | 87 % (discoverability lowered to 3: "long-press, + handles and Find are all hidden until shown") | C1+ tool rail 76 % | 72 % |
| 3 | 92 % (discoverability back to 4 "after coach marks"; visibility 5) | C1+ 76 % | 72 % |

Facts about how these numbers were made, all from the spec:

- The scores are "1–5 judgments with one line of evidence each" (§4). No person used the design before it was
  scored.
- The tap counts (33 taps today, 24 new, 27.3 % fewer, target 30 % "MISS") are "a task analysis from reading the code,
  not a timed measurement" (§2, §6). ADR-283 records that the user accepted the 27 % (`ADR-283:43-44`).
- B0 scored 4 for discoverability ("everything listed") and 5 for parity; C6 scored 4 for discoverability only after
  adding coach marks (§4 round 3 evidence).
- The spec named what could reverse the result: "a usability test where people do not find the + handles or Find
  (watch item)" (§4 result). The 5-user test and the 30 fps phone check are "FLAGGED … No test users in this session"
  (§6). In the repo this is G-579, **Open** since 2026-11-22 ("30 fps orbit on a mid-range phone; 5-user usability test;
  keyboard docking on iOS Safari installed PWA"; `docs/adr/GAPS.md:1630-1640`).
- Parity "PASS" was design-level: "PASS here means the row has a defined home and gesture in the design. It is not
  proof that it works in the app" (§7).

**Built versus designed.** Several parts of the winning design were not built, so the build is not the design that
scored 92 %: the spec's in-space quick picks for contents ("tap space → quick picks in the space", rows F020 to F025)
were built for **empty** spaces only (`ADR-286:19-34`); the spec's "View puck" (home H9) was not built, the existing
View switch stays (`src/ui/viewChoice.ts:16-32`); the ⓘ on the ladder pill (§4 round 2) was not found in the repo
(`src/ui/CanvasEditor.tsx:180-208` renders only ↑ and the crumbs). Four days later ADR-295 removed the chip rail,
chip ordering by use and the one-block lens (`ADR-295:31-53`), which were three of the mechanisms that earned C6 its
task-efficiency score.

## 3. The six complaints against the record

### (1) Search and clicking the breadcrumb are confusing

- **Search.** Foreseen as a risk, accepted. ADR-289 decides that "All features" lists feature-tree lines and a tap
  "shows its description" (`ADR-289:22-24`); its negative consequence is "a feature without a block here is described,
  not opened" (`ADR-289:43`). The code does exactly that: a row toggles a description, it runs nothing
  (`src/ui/FindAction.tsx:112-127`). The design study already dropped C4 (palette first) because "it is not on the
  canvas at all" and kept search only "for the long tail" (spec §4; `ADR-283:54`). ADR-295 then demoted Find to "a
  shortcut on the edit bar; nothing depends on it" (`ADR-295:43`). Whether people understand it was to be tested by
  the 5-user test, never run (G-579).
- **Breadcrumb.** The ladder replaced the sheet's peek row and breadcrumb by decision (`ADR-283:31-32`). A crumb tap
  selects that level and nothing else (`src/ui/CanvasEditor.tsx:189-206`, `src/ui/shell/EditorWork.tsx:422-443`); in
  the canvas editor a selection never opens the editor, by decision: "The canvas editor opens its card from a chip,
  never on a tap of the drawing (ADR-283)" (`src/ui/shell/EditorWork.tsx:374-382`). So a crumb tap changes the
  selection but shows no controls until **Edit** is tapped (`src/ui/CanvasEditor.tsx:212-253`). Confusion from this was
  not considered in any ADR or gap found; not found in the repo.

### (2) The mobile drawer lost functionality

- **Parity was the hard limit and was checked**, but at design level (spec §7) and with browser scripts in Chromium
  emulation (N366 to N373: e.g. `tools/canvas-editor/find-it.mjs` 58/58). Losses were found after the default flip:
  Settings could not scroll in the card (G-599, fixed in N386) and the user's own Android report on the same day
  (N374, G-581 still Open).
- **Accepted trade-offs that read as losses:** selecting no longer opens the editor (`src/ui/shell/EditorWork.tsx:374-382`;
  the sheet opened to half on selection, same lines); the sheet's three stops became two card heights, 30 and 55 dvh
  (`ADR-283:38-39`; spec F210 "REPLACED"); the peek row's quick actions moved to the edit bar (`ADR-295:31-33`).
- **ADR-295 restored the whole sheet content in one scrolling panel** (`ADR-295:34-35`), but it is still **Pending**
  with every `Done when` box unchecked (`ADR-295:3, 74-81`), and its acceptance script fails 16 checks, among them
  "the Edit panel, Settings, Results, Jump-to-section order, five section-reachable checks" (G-624, Open,
  `docs/adr/GAPS.md:1970-1980`). The device check on Android is G-596, Open (`docs/adr/GAPS.md:1756-1766`). So parity of
  today's default on a real phone is not proven by the record.

### (3) Switching a space to shelves or drawers is hard to find; breadcrumbs endless

- **Switching contents.** A deliberate trade-off. The quick picks (Shelves, Drawers, Hanging, Door) show only over an
  **empty** selected space (`ADR-286:19-29`). "Picks for filled spaces too" was rejected because "changing a filled
  space resets it (ADR-246); that stays in the card, where the question is asked" (`ADR-286:32-33`). For a filled space
  the path is select → **Edit** → scroll or "Jump to section" → Contents (`src/ui/CanvasEditor.tsx:130-160, 255-316`).
  The same class of problem (dividing to Stacked on Android, "nothing happens") was reported on day one (N374) and
  fixed only in emulation (G-581, Open).
- **Endless breadcrumbs.** Not considered. The ladder has one crumb per nesting level with no cap:
  `selectionChain` walks every parent space (`src/ui/Inspector.tsx:445-461`) and the ladder prepends the project and
  the piece (`src/ui/shell/EditorWork.tsx:428-443`); long crumbs are only ellipsised (`src/styles.css:7895-7925`). The
  design drew four levels, "Project › Piece › Space › Part" (`ADR-283:32`). No gap or ADR about deep ladders was found
  in the repo.

### (4) Dragging: after a snap, aligning moves all the other pieces; Align moves them into the wall

- **This is not part of the canvas editor.** It is the project plan's drag, connections and Align (ADR-065, ADR-070,
  ADR-099, ADR-168, ADR-251), which predate the rework.
- **Moving together after a snap is a recorded decision by the user** (2026-11-04): a snap makes a connection and
  "dragging a connected piece … carry every piece reachable through connections … holding Alt … moves the piece alone"
  (`ADR-168:9-10, 35-45`). The phone path to move one alone is the **Move alone** toggle (`ADR-251:51-55`;
  `src/ui/RoomDrawings.tsx:358-359`), which sits inside Options on a phone; the hint text says "Connected pieces move
  together; a snap connects them, Alt while dragging or Move alone moves one alone" (`src/ui/Selection.tsx:260`).
  Foreseen, and a phone gap was fixed once (ADR-251 finding D04-F3, `ADR-251` Findings table).
- **Align.** It moves every other selected piece (or its group as a block) to the **first selected** piece
  (`src/core/align.ts:157-164`; ADR-099 "to the first selected piece"). A known bug where Align stacked side-wall pieces
  into each other was fixed (ADR-251 D04-F1). "Align moves pieces into the wall" is not recorded as a gap or finding;
  in `src/core/align.ts` no wall or room bound was found by reading lines 150-215 (an inference from code, unverified
  in the app). Not considered.

### (5) Search on mobile wastes the display

- **Foreseen for the main model, accepted for the shortcut.** The study rejected "command palette first" because
  "typing also brings up the keyboard, which covers ~35 % of the screen" (spec §4; `ADR-283:54`), yet kept Find as a
  dialog. Its CSS is `width: min(560px, calc(100vw - 16px)); max-height: 80dvh` (`src/styles.css:8266-8282`), so on a
  phone it covers almost the whole width and up to 80 % of the height, with the keyboard on top. No gap or ADR measures
  the screen share of Find; not found in the repo.

### (6) The new 2D/3D view buttons give little help

- **Not new, and not part of the rework.** **2D · 3D · Both** has existed since 2026-10-28 at the user's request
  (ADR-144, N145; earlier Front · 3D · Both from 2026-10-25, N76), on phones in both modes (`docs/ui-design.md:178-179`;
  `src/ui/viewChoice.ts:16-32`). ADR-295 only moved the stage tools into a fixed row at the top of the stage
  (`ADR-295:46-47`; `src/styles.css` comment above `.work.canvas.mode-compose .stage`; inventory row "View 2D / 3D /
  Both", `docs/research/2026-11-26-mobile-middle-ground-inventory.md`). The design spec's replacement, a "View puck",
  was not built (spec §5, home H9). How helpful the buttons are was not evaluated in any ADR or gap found; not found in
  the repo.

## 4. Why the old sheet editor is still there, and today's default

- **Default today: canvas editor on.** `fb:canvasEditor` reads on unless `off` is stored:
  `parseCanvasEditor(v) { return v !== 'off'; }` and `readLocal(KEY, parseCanvasEditor, true)`
  (`src/store/useCanvasEditor.ts:6-20`). It applies on phones only: `const canvas = canvasFlag && phone`
  (`src/ui/shell/EditorWork.tsx:235-236`). The switch is ⋯ More › "Canvas editor (preview)", "on: edit on the drawing" /
  "off: the editor sheet" (`src/ui/shell/MoreMenu.tsx:326-336`).
- **Why the sheet stays.** The `ui-rework` flow makes removing or defaulting away from the old UI a consent question
  (`.claude/skills/ui-rework/SKILL.md:25, 86-90`). Asked, the user chose "Canvas on by default (Recommended)"; removing
  the sheet was "not chosen by the user; it cannot be switched back" (`ADR-290:13-16, 29`). ADR-295 again rejected
  "Back to the original sheet" because it "loses the ladder, re-framing and canvas tools the user keeps"
  (`ADR-295:58`). The architecture audit (AUD-025) records the cost: "no step or date removes the fallback, so both
  sides accumulate changes" (`findings-register.md:956`), and leaves **D5**, "Which phone editor presentation stays: the
  canvas editor or the Compose sheet", as an open user decision whose default is "both presentations stay"
  (`migration-roadmap.md:1376`).
- Note the label "(Recommended)" on the default-on option came from the agent's question, as the skill prescribes
  ("recommended option first: on by default, old UI behind the switch", `.claude/skills/ui-rework/SKILL.md:88-89`).

## 5. Plain answer, from the record only

No document set out to make the editor less usable. The recorded reasoning was the opposite: on a phone the old
sheet hid the part being edited (40 % covered, no re-framing, the drawing gone at full height), and the user asked on
2026-11-22 for an approach that "wont even resemble the current drawer architecture" while keeping 100 % of the
features (`ADR-283:13-20`). A design study scored six concepts and picked canvas-native layers at 92 % against 72 % for
the sheet. Those scores were the agent's own judgments and a task analysis read from code; the one test that could
have reversed them, a 5-user usability test on a phone, was named as the watch item and never run (spec §4, §6;
G-579 Open). The rework was designed, built in seven slices, and made the phone default all on the same day,
2026-11-22, checked only in desktop Chromium emulation (N366 to N373). Problems the user now reports were partly
foreseen and accepted as trade-offs (search describes rather than opens, ADR-289; a selection no longer opens the
editor, ADR-283; content picks only on empty spaces, ADR-286; connected pieces move together, ADR-168), partly found
and fixed (Settings scroll, G-599; Stacked on Android, N374), partly recorded and left open (device checks G-579,
G-581, G-596; the stale middle-ground acceptance script G-624, with ADR-295 still Pending), and partly never considered
(unbounded ladder depth, the screen share of the Find dialog, Align moving pieces into a wall, how helpful the 2D/3D
switch is). The 2D/3D switch and the snap-and-move-together behaviour are older decisions the user asked for, not part
of the rework. The sheet is still there because removing it was a consent item the user declined, and which
presentation stays is still the open decision D5.
