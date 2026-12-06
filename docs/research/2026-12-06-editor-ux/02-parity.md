# Phone editor parity: sheet editor vs canvas editor (390 px)

Date: 2026-12-06. Scope: the two phone editors in `src/ui/shell/EditorWork.tsx`. The **canvas editor** is the app
default (`fb:canvasEditor` on, ADR-283, ADR-295). The **sheet editor** is its old side (More › "Canvas editor
(preview)" off, or `renderApp(390, { old: ['canvasEditor'] })`). This is research only: nothing under `src/` changed.

Evidence: `tests/find-it/editor-ux-complaints.test.tsx` (30 tests; each says "test L<line>" below). They pin how the app
behaves today and pass on unchanged code. Every count comes from driving the bare app in jsdom at 390 px. A tap is one
click, or Enter on a drawn space; jsdom cannot hit-test the SVG, so Enter stands in for the tap, the same path as ADR-269.
Creating the piece (New single piece › "Base cabinet, doors: 1 door + shelf") and skipping the first-run hints are not
counted. Rows marked **browser only** cannot be measured in jsdom, which has no layout and no CSS. Rows marked
**source** were read from code or CSS and not measured.

## Main finding

Both editors put the same editor in the panel: `PanelInspector` and `PanelProject` at `EditorWork.tsx:482`. After a
space is selected, the panel controls differ only in the frame around them (test L344):

- **Only in the canvas editor:** Taller card, Close the card, the Results block (Parts, Sheets, Hardware, Assembly,
  Shopping) and the Jump to section list.
- **Only in the sheet editor:** the peek row button ("Selected: Interior") and the "Resize the sheet" slider.

So no editing control is missing from the canvas editor. What it lost is how the panel opens and how big it gets:

1. **Opening.** Selecting a space opens the sheet, but it does not open the canvas card (`EditorWork.tsx:374`, ADR-283).
2. **Size.** The sheet has a slider with three stops. The canvas card has Taller and Close buttons instead.
3. **Folds.** The sheet has folds. The canvas card has none, so the same content is one long flat list.
4. **Height (source).** The canvas card's maximum heights are lower: half 30dvh and full 55dvh
   (`src/styles.css:7843`, `:7847`). The sheet's are half 40dvh and full the whole screen below the bar
   (`src/styles.css:6061`, `:6071`).

## 1. Parity table (390 px)

"From space" is the number of taps once a space is selected. The piece is "Base cabinet, 1 door + shelf". Its interior
is one shelves space called "Interior".

| #   | Action                                                    | Sheet editor: where / taps                                                                                 | Canvas editor: where / taps                                                                                                                                                                                             | Evidence                                                                                 |
| --- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1   | Select the whole piece                                    | drawing, 1 tap; the sheet stays down                                                                       | drawing, 1 tap; ladder "Base cabinet, 1 door"                                                                                                                                                                           | test L125, L161                                                                          |
| 2   | Select a space                                            | drawing, 2 taps; **the sheet opens to Half by itself**                                                     | drawing, 2 taps; **the card stays closed**                                                                                                                                                                              | L125, L161, L317, L332                                                                   |
| 3   | A third tap on the same spot                              | back to the whole piece                                                                                    | back to the whole piece                                                                                                                                                                                                 | L229                                                                                     |
| 4   | Contents › Empty / Shelves / Drawers / Hanging            | panel; **1 tap** from space (+1 "Change" confirm when it has contents)                                     | card; **2 taps** from space (Edit + choice) (+1 confirm)                                                                                                                                                                | L125, L161                                                                               |
| 5   | Contents from a fresh piece (to Drawers, confirm counted) | drawing path **4**; panel path (peek › Edit the interior) **4**                                            | drawing path **5**; panel path (Edit › Edit the interior) **4**; Find path **6** (4 to Contents)                                                                                                                        | L125, L147, L161, L184, L198                                                             |
| 6   | Quick counts (shelves, doors, dividers ±) on the drawing  | 1 tap from space                                                                                           | 1 tap from space                                                                                                                                                                                                        | L243                                                                                     |
| 7   | Divide (Side by side / Stacked)                           | panel, 1 tap from space                                                                                    | drawing "Divide side by side" handle, 1 tap from space; or the card, 2                                                                                                                                                  | L409, L344 (same panel)                                                                  |
| 8   | Resize the whole piece (Width / Height / Depth)           | tap piece + peek = **2** to the fields                                                                     | the "Width 600 mm" tag on the drawing = **1** (the card opens on the piece)                                                                                                                                             | L409, L423                                                                               |
| 9   | Doors and handles, Pin the drawer, Focus, Layouts         | panel, 1 tap from space (Layouts is a fold)                                                                | card, 2 from space (Edit first); Layouts is a flat block                                                                                                                                                                | L344, L373                                                                               |
| 10  | Up one level                                              | panel path "Up one level", 1                                                                               | ladder ↑, 1 (the panel's own Up one level is still in the page, hidden by CSS)                                                                                                                                          | L161                                                                                     |
| 11  | Undo / Redo / Settings / Material                         | app bar, 1                                                                                                 | app bar, 1                                                                                                                                                                                                              | L490                                                                                     |
| 12  | Results / cut list                                        | "Cut List" mode radio, 1                                                                                   | "Cut List", 1; also the card's Results block (Edit + output = 2)                                                                                                                                                        | L387                                                                                     |
| 13  | Project: Add / Edit / Duplicate / Turn the selected piece | peek row, 1                                                                                                | edit bar, 1                                                                                                                                                                                                             | L286, L502                                                                               |
| 14  | Project: Position, Move to, Turn ↺/↻, Mirror              | panel (folds)                                                                                              | card (flat blocks)                                                                                                                                                                                                      | L502                                                                                     |
| 15  | Move / align by dragging on the plan                      | browser only                                                                                               | browser only (the drag and align bug belongs to another agent)                                                                                                                                                          | —                                                                                        |
| 16  | 2D / 3D / Both                                            | "View" radiogroup on the drawing, 1                                                                        | same, 1                                                                                                                                                                                                                 | L438, L456                                                                               |
| 17  | Find an action                                            | **not available**                                                                                          | edit bar, 1                                                                                                                                                                                                             | L259, L307                                                                               |
| 18  | Jump to section                                           | **not available** (folds instead)                                                                          | card head list                                                                                                                                                                                                          | L344                                                                                     |
| 19  | Sheet height stops                                        | "Resize the sheet" slider: Collapsed, Half, Full screen (keyboard; drag is browser only)                   | **no slider**; Taller card, Shorter card, Close the card                                                                                                                                                                | L317, L332                                                                               |
| 20  | Selection summary                                         | peek row text ("Tap a space to edit it", "Selected: Interior")                                             | Edit chip text ("Edit Interior") + ladder                                                                                                                                                                               | L147, L161                                                                               |
| 21  | Checks chip with the error count                          | the badge on "Cut List" in the mode switch                                                                 | the chip on the edit bar, shown only when there are errors (source `EditorWork.tsx:567`); **not measured** (the test piece has no errors)                                                                               | source                                                                                   |
| 22  | In-space picks "Fill this space" (empty space)            | not available                                                                                              | **browser only**: placed from `getBoundingClientRect` (`Elevation.tsx:294`, `:783`), never drawn in jsdom                                                                                                               | —                                                                                        |
| 23  | Divider bars (drag a split on the drawing)                | not available                                                                                              | browser only                                                                                                                                                                                                            | source `Elevation.tsx` DividerBar                                                        |

Summary of the counts:

- **Same in both (13 rows):** 1, 3, 6, 10, 11, 12, 13, 14, 16, and 4/5/9 when you start from the panel.
- **Canvas needs more taps:** rows 4, 5 (drawing path) and 9, each +1 because the card does not open on selection.
- **Canvas needs fewer taps:** rows 7 (divide handle) and 8 (size tag).
- **Only in the canvas editor:** rows 17, 18, 22 and 23.
- **Only in the sheet editor:** the slider in row 19, the self-opening panel in row 2, and the folds.

## 2. Findings for each complaint

### (a) Breadcrumb depth and the taps to reach Contents › Shelves or Drawers

- **Depth.** Both editors take 2 taps to reach the space. The first selects the whole piece, the second the space
  (tests L125, L161). The ladder then reads `Base cabinet, 1 door › Interior`.
- **Taps to the Contents choice from a fresh piece:**

  | Editor | Drawing path       | Panel path |
  | ------ | ------------------ | ---------- |
  | Sheet  | 2 (L125)           | 2 (L147)   |
  | Canvas | **3**, Edit added (L161) | 2 (L184) |

  To Drawers, counting the reset confirm: sheet 4 and 4, canvas 5 and 4. Find an action takes 4 taps to reach Contents
  (L198).
- **Find offers no Contents with nothing selected.** Its "Open here" list then holds only Overview, Structure, Results
  and the five outputs (L198).
- **Two breadcrumbs.** In the canvas editor the page holds two paths: the ladder "Selection path" and the panel's "Where
  this space sits". It also holds two "Up one level" buttons (L161). CSS hides the panel's path on phones
  (`src/styles.css:7871`), so only the ladder shows. Assistive tech still meets both (source), and which one shows on
  screen is browser only.
- **The third tap.** A third tap at the same spot cycles back to the whole piece in both editors (L229). Users who tap a
  third time expecting to go deeper lose the selection.

### (b) Find an action takes vertical space

- **Where it sits.** The Find button is not its own row. It is the first chip of the canvas edit bar:
  `Find an action`, then `Edit <selection>` (L259; `CanvasEditor.tsx:235`).
- **The rows it costs.** The canvas stage stacks five rows: the ladder, the view tools, the drawing, the count dock and
  the edit bar (`grid-template-rows: auto auto minmax(0, 1fr) auto auto`, `src/styles.css:7931`). The ladder and the edit
  bar are new compared with the sheet editor, which has neither (L307). Each has 44 px minimum targets (source, ladder
  crumbs and edit chip).
- **What it opens.** Find opens a modal dialog with a search box (L259).
- **A dead end.** An "All features" row only expands its description. It does not take the user to the control
  (L259; `FindAction.tsx:121`).
- **Project duplicates.** In a project the bar adds Add, Edit, Duplicate and Turn (L286). The Edit chip and the pencil
  (`Project.tsx:606`) share the accessible name "Edit Base cabinet, 1 door" (L286), but they do different things.
- **Pixel heights: browser only.** This covers the ladder and edit bar rows and the drawing height left at each card
  stop. Run `tools/canvas-editor/find-it.mjs` or `pnpm browser:capture`, which runs only on request.

### (c) Bottom sheet (drawer) behaviour lost

Compared with the sheet editor, the canvas editor:

1. **Does not open on selection.** A space tap opens the sheet to Half (slider "Half", L317). The canvas card stays
   closed (Edit aria-expanded=false, L332), which costs +1 tap for every panel edit reached from the drawing.
2. **Has no resize slider.** "Resize the sheet" works by keyboard (ArrowUp → Full screen, Home → Collapsed, L317). It is
   gone from the canvas editor: the peek row is `hidden` (L332). Taller card, Shorter card and Close the card remain.
   Dragging the handle is browser only.
3. **Has a lower ceiling (source CSS, not measured).** Card half 30dvh and full 55dvh (`src/styles.css:7843`, `:7847`),
   against sheet half 40dvh and full the whole screen below the bar (`src/styles.css:6061`, `:6071`).
4. **Has no folds.** Structure, Layouts and the project's Position are folds in the sheet and flat blocks in the card
   (L373, L502). The card is therefore one long scroll, and Jump to section stands in for the folds.
5. **Has no peek row summary.** The selection name moves to the Edit chip and the ladder (L147, L161).
6. **Loses nothing in the editor itself.** The panel holds the same editor controls (L344). Rows 7, 8 and 12 give the
   canvas editor quicker paths: divide handles, size tags and the Results block.

### (d) The 2D / 3D / Both buttons

- **What they are.** A radiogroup named "View" on the drawing, labelled `2D`, `3D` and `Both`. It is the same in both
  editors (L438). On a phone, 2D is chosen first (`viewChoice.ts` `defaultView`).
- **Without WebGL** (jsdom, and some browsers). 3D and Both are disabled and a line of text explains why (L438).
- **With WebGL** (a stand-in in the test):
  - 3D mounts the 3D view and adds Reset view and Render.
  - Both keeps the 3D view.
  - 2D unmounts it (L456).
  - Under 3D the 2D drawing stays mounted and CSS hides it (browser only).
- **The label means two things.** For a piece, "2D" is the front view. In a project it is the plan plus a front strip
  ("About the plan", "About the front view", L477). The label says neither.

## 3. Proposed gaps (not recorded; for the orchestrator)

| #   | Title                                                                                     | Missing                                                                                                        | Effort |
| --- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------ |
| 1   | Canvas card does not open when a space is tapped                                          | +1 tap (Edit) for every panel edit from the drawing (Contents 5 vs 4 taps); the sheet opened itself            | S      |
| 2   | Canvas card has no drag handle or slider                                                  | The "Resize the sheet" slider and drag (Collapsed, Half, Full screen) is gone; only Taller and Close buttons   | M      |
| 3   | Canvas card's full stop is 55dvh, half 30dvh                                              | The sheet reached the full screen (half 40dvh); less editing room at both stops                                | S      |
| 4   | Canvas card flattens every fold                                                           | Structure, Layouts and Position cannot be folded away; one long scroll in a 30dvh card                         | M      |
| 5   | Two controls named "Edit <piece>" on the project edit bar                                 | The Edit chip and the pencil share one accessible name but do different things                                 | S      |
| 6   | Duplicate breadcrumb and Up one level in the canvas DOM                                   | The panel's "Where this space sits" path and Up one level are hidden by CSS only; screen readers meet both     | S      |
| 7   | Find an action "All features" rows do not act                                             | A feature row only expands a description; no route to the control                                              | M      |
| 8   | Find an action offers no Contents (or Divide, Doors) before a space is selected           | With nothing selected, "Open here" lists only Overview, Structure and the Results                              | S      |
| 9   | Ladder row + edit bar cost two extra rows of drawing height on phones                     | Two fixed rows (44 px targets) the sheet editor did not have; px measurement is browser only                   | M      |
| 10  | "2D" means the front view on a piece and the plan in a project                            | The view label does not say which drawing it shows                                                             | S      |
| 11  | No browser find-it for the canvas editor's in-space picks, divider drag and card heights  | jsdom cannot draw "Fill this space", drag a divider bar or measure the card                                    | M      |

## Commands run

- `pnpm exec vitest run tests/find-it/editor-ux-complaints.test.tsx`, twice: 30 passed each time.
- `pnpm typecheck`, `pnpm lint` and `pnpm exec prettier --check` on the new files: see the hand-off report.
