# Phone editing audit for the Android app

What still costs the user when they edit on a phone, found by driving the production build in Chromium with real touch
events. Problems are ranked by cost. Every proposed fix adds or corrects; none removes a feature.

## How it was measured

- A copy of `dist/` served under `/furniture-builder/`, Playwright with `isMobile` and `hasTouch`, first-run hints
  skipped. Viewports 412 × 915, 360 × 740 and 915 × 412.
- Taps through the touchscreen; drags and pinches through CDP `Input.dispatchTouchEvent`.
- Pieces used: "Wardrobe: 2 doors, hanging + shelves" (1200 × 2100 × 600), "Dresser: 2 × 4 drawers", and the "Kitchen
  and desk" room preset (9 pieces).
- "Drawing share" is the area of the active view divided by the screen.
- Emulated Chromium, not a real device: no real keyboard, system bars, GPU or finger. The keyboard was imitated by
  shortening the viewport. Line numbers are from the working tree on 2026-12-25.
- Not run: the print dialog, file downloads, Render, AR, adding a room by drawing it, aligning several pieces. "Not run"
  means nothing is claimed about them.

## Room for the drawing

| Screen           | Sheet at peek               | Sheet at half              | Sheet at full |
| ---------------- | --------------------------- | -------------------------- | ------------- |
| 412 × 915        | 412 × 700 px, 77 %          | 412 × 207 px, 23 %         | 0 %           |
| 360 × 740        | 360 × 525 px, 71 %          | 360 × 137 px, 19 %         | not measured  |
| 412, keyboard up | sheet is open while typing  | 412 × 113 px               | 0 %           |
| 915 × 412        | no sheet: fixed side column | 555 × 158 px, 23 %, always | no sheet      |

The wardrobe itself is about 290 × 506 px (39 % of the screen) at peek and about 68 × 118 px (2 %) at half. One screen
pixel is about 4 mm at peek and about 18 mm at half.

## Workflows

Taps start from the state named. "Mode changes" counts sheet stops, view switches and place changes the user makes or
the app makes for them.

| Workflow                          | Taps                                                  | Mode changes | Result                                                                                     |
| --------------------------------- | ----------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------ |
| Open cold, new piece              | 2 (New single piece, template) after finding it       | 0            | Works. Opens on Front with the sheet at half                                               |
| Overall size, exact               | 1 tap on the size tag, type, Enter                    | sheet opens  | The field opens focused, but typing adds to the old number (P3)                            |
| Overall size, ±1 mm               | no control; retype the number                         | 0            | The − and + buttons step 10 mm (P8)                                                        |
| Select a nested space             | 2 for a bay, 3 for a space inside a divided bay       | sheet opens  | The first tap raises the sheet; the target shrinks from 138 × 72 to 32 × 17 px (P5)        |
| Divide a space                    | 1 on a + handle, or Divide tab and a button           | 0            | On an empty space the picks cover the + (P11)                                               |
| Move a divider by drag            | 1 drag                                                | 0            | Never works with touch (P1)                                                                |
| Move a divider, exact             | size tag, scroll, Share → Fixed, field, type          | 1            | The tag does not reach the field (P4); then 501 mm typed gave exactly 501                  |
| Shelves, drawers, hanging, door   | 1 on the space's picks, or Contents tab and 1         | 0            | Works                                                                                      |
| Change material                   | Material, part, board, Apply (4 or more)              | 0            | Panel opened and read; the apply step was not run                                          |
| Undo                              | 1                                                     | 0            | Works, always in the bar, and keeps the selection                                          |
| View in 3D, turn, zoom            | 1, then gestures                                      | view         | One finger turns, two zoom, no accidental edit; framing is wrong at peek (P7)              |
| Pick a piece in 3D                | 1                                                     | sheet opens  | Selected outline is cut by the sheet (P5)                                                  |
| Isolate or hide in 3D             | none found                                            | -            | Not available (P12)                                                                        |
| Measure between two points        | none found                                            | -            | Not available (P12)                                                                        |
| Elevation as large as possible    | 1 (collapse the sheet)                                | sheet        | 77 % in portrait. No pinch zoom or pan (P6); landscape is worse, not better (P9)           |
| Move a piece on the plan          | 1 drag                                                | 0            | Works, selected or not; the sheet stays out of the way until release                       |
| Move a piece in 3D                | Move, 1 drag                                          | mode         | With no piece selected the piece lands metres away (P2)          |
| Turn a piece                      | Position tab, 1; or the turn handle on the plan       | 1            | Buttons present, 73 × 52 px; the handle's box is 30 × 30 px                                |
| Nudge a piece                     | From left or From back, ± 10 mm                       | 1            | No nudge pad for touch; arrow keys only (P8)                                               |
| Select several pieces             | Select, 1 per piece, 1 to open the sheet              | sheet        | After the second piece the sheet stays down. Good                                          |
| Check, then go to it              | Cut List, Checks, Show on the plan                    | place        | The plan is pushed almost out of view by the message (P14)                                 |
| Parts, sheets, hardware           | 1 for the place, 1 per tab                            | place        | Readable; the 3D view keeps the top third                                                  |
| Print, CSV                        | Cut List, then 1                                      | place        | Buttons are at the top of Parts, 186 × 44 px. Output not run                               |
| Find a rarely used command        | ⋯ then scroll                                         | menu         | A long list, no search (P15)                                                               |

## Ranked problems

### 1. A divider cannot be dragged with a finger, and a tap on it changes the design

- Drag: a 40 px touch drag on the wardrobe's divider ends in `pointercancel` after about 16 px. The width stayed 573 mm
  and Undo stayed off. Three starting points gave the same result.
- Tap: one tap on the same divider, with no movement, changed 573 mm to 570 mm and turned Undo on. The hit band is 44 px
  wide, and at half a bay is only 32 px wide, so ordinary selection taps land on it.
- Cause of the drag: `touch-action: none` is on the SVG group (`src/styles.css:7862`), where it had no
  effect for this touch (the same rule on `.plan-piece` does work; why it differs was not found).
  Setting it on the group's children did not help. Setting it on `.elevation svg` did: the same drag then gave 740 mm.
- Cause of the tap: `onPointerUp` commits whenever the snapped value differs from the size (`src/ui/Elevation.tsx`,
  `DividerBar`), and `partSizeAfterMove` rounds the unmoved size to 10 mm. There is no movement threshold.
- Fix: put `touch-action: none` on the phone's elevation SVG, and commit only after a move of 8 px or more. Let a tap
  that did not move fall through to selection.

### 2. In 3D Move mode, dragging a piece that is not selected yet throws it across the room

- The same 40 × 20 px drag on the Tall cabinet gave "From left 2960, From back 2420" with nothing selected before, and
  "From left 600, From back 250" when it was already selected.
- Cause: the press selects the piece (`src/viewer/pieceDrag.ts:205`), and a new selection raises the sheet to half
  (`src/ui/shell/EditorWork.tsx`, the `selKey !== lastSel` block). The canvas shrinks from 694 to 201 px under the
  finger, so the same finger position means another place on the floor. The finger also ends up over the sheet.
- Fix: do not raise the sheet while a 3D drag is held; raise it, if at all, after the release. The plan already does this.

### 3. Typing in a size field adds to the old number

- Tapping Width (1200) and typing 1250 gave 12501200, a red field and no change. The size tag on the drawing opens the
  same field with the same result. The refused text also stays for the next visit: a second try gave 125012551200.
- Cause: `MmField` does not select its text on focus (`src/ui/controls.tsx:33`).
- Fix: select all on focus for touch. In the Android app, a number pad with ±1, ±10 and a Done key can come later.

### 4. The size tag of a space does not open its field

- Tapping the "573" tag above the shelves selected "Interior" and opened the sheet at the top. Nothing was focused, and
  the field was at y = 837 of a sheet that ends at 855.
- Cause: the tag asks for the block "Division" in the Sizing group (`src/ui/Elevation.tsx:224`), but in that group the
  block is titled "Part sizes" (`src/ui/Inspector.tsx:718`), so `scrollToBlock` never finds it.
- Fix: ask for the title the block has in that group, or give the block a key that does not depend on its title.

### 5. Every selection covers most of the drawing

- The first tap raises the sheet to 60 % (`src/ui/SheetHandle.tsx`, `stopHeights`; `EditorWork.tsx`, `selKey` block).
  The drawing drops from 77 % to 23 %, and the wardrobe from 39 % to 2 %.
- The Empty space becomes 32 × 17 px. Its third tap hit the divider band instead, so it could not be selected at half.
- On the plan and in 3D the selected piece is cut by the sheet: the desk starts at y = 287 and the sheet at y = 306.
- Fix: an Android stop between peek and half, about 25 to 30 %, showing the one or two controls that matter for the
  selection. Use it for a selection made on the drawing; keep half and full as they are. Bring the selected piece into
  the part of the view that is left.

### 6. The front view and the plan cannot be zoomed or panned

- A two-finger spread on the front view and on the plan changed nothing. The view box is computed from the piece alone
  (`src/ui/Elevation.tsx`, `vb`). On the plan a 600 mm cabinet is 43 px wide at peek and 29 px at half.
- Fix: two-finger zoom and pan on both, a Fit button, and hit bands that keep their size on screen. One finger keeps
  its present meaning, so no gesture changes.

### 7. The 3D view stays framed for the small view, and Reset view does not correct it

- Opened at half and then collapsed, the kitchen runs off the right edge. Options › Reset view gives the same picture.
- Cause: the camera is framed once, on mount, and the reset reuses that distance (`src/viewer/ViewerScene.tsx:1225` to
  `1246`).
- Fix: compute the reset distance from the present size, and frame again when the sheet moves if the user has not turned
  or zoomed the view.

### 8. No fine adjustment by touch

- All − and + buttons on sizes and positions step 10 mm (`src/ui/controls.tsx:39`). Moving a piece by arrow keys needs a
  keyboard (`src/ui/RoomDrawings.tsx:581`).
- Fix: a step switch (1, 10, 100 mm) beside the buttons, repeat on hold, and a nudge pad for the selected piece.

### 9. Landscape is the desktop page, squeezed

- At 915 × 412 the front view gets 555 × 158 px. The side column takes 360 px and the results take the bottom third.
- The size tags, + handles and dividers are all missing (0 of each on a selected space), because they depend on a width
  of 760 px or less (`src/store/useMediaQuery.ts:19`, `src/ui/drawingTools.ts`, `usePhoneEditor`).
- The Projects, Catalog and Editor buttons shrink to 32 × 24 px.
- Fix: decide "phone" in the app by the shorter side. In landscape use the full height for the drawing, with the
  controls in a side sheet that closes.

### 10. The latest edit can be lost when the app closes

- A tap on + followed by a reload after 80 or 300 ms lost the change; after 800 ms it was kept. A number typed but not
  confirmed is lost too.
- Cause: a 400 ms timer (`src/store/autosave.ts:93` and `:111`) with no write when the page is hidden.
- Fix: write at once on `visibilitychange` and on the app's pause event.
- Also lost on reload: undo history, the selection, and 3D for a single piece. The open design comes back.

### 11. The picks for an empty space cover the space and its + handle

- On the 138 × 72 px Empty space the four picks fill a 192 × 104 px box (`src/ui/Elevation.tsx`, `pickStyle`). A tap on
  the middle of the "Divide side by side" handle hit "Drawers" and filled the space with drawers.
- Fix: when the space is smaller than the box, put the picks in a row above the sheet instead of over the space.

### 12. No isolate, hide or measure in 3D

- No such control was found in `src/viewer/Viewer3D.tsx` or `ViewerScene.tsx`. The front view has Focus (with Hide), "Edit
  inside this space" and "Pin the drawer" for the spaces of one piece, but a phone hides the header that holds them
  (`src/styles.css:5256`, `src/ui/Inspector.tsx:635`), and no other button for them was found.
- Fix: "Show only this" and "Hide" on a selected piece, and a two-tap distance between edges. Bring Focus and
  Edit inside back on the phone. All of these only look, so the
  viewer still does not edit.

### 13. Pinching on the sheet zooms the whole page

- A two-finger spread on the sheet scaled the page to 5 times, and it was still zoomed after a reload.
- Cause: the viewport tag allows it (`index.html:5`).
- Fix: turn page zoom off in the app's WebView only, once problem 6 is fixed. The web page keeps it for accessibility.

### 14. Showing a check hides the thing it shows

- "Show on the plan" stays on Cut List, where the message takes about 170 px of a 209 px view. The marked cabinet was at
  y = 342, below the visible part.
- Fix: in the app, go to the Editor place with the sheet at peek, and show the message in the sheet.

### 15. Small targets, and commands that are hard to find

- Of 29 controls on the editor's first screen, 23 are under 48 px in one direction. Most are 44 px. The view switch and
  Fronts are 32 px high; the count buttons over the drawing look smaller and were not measured.
- The ⋯ menu is a scrolling list with no search. Position, Turn and Move to are spread over tabs that wrap to two rows.
- Fix: a 48 px minimum in the app's own style layer, and a command search that opens the place where a command lives.

## Already good: do not rebuild

- Moving a piece on the plan: works in one drag, shows distances while dragging, keeps the sheet down, and a pinch on a
  piece moves nothing.
- Overlapping pieces on the plan: repeated taps alternate between the wall unit and the one below it.
- 3D turning and zooming: no edit and no selection happened. In Move mode, dragging an already selected piece puts
  it where the finger goes.
- Selecting several pieces: the sheet stays down after the second one.
- The sheet handle, and Back, which closed the full sheet without leaving the editor.
- Undo and Redo always visible, and undo keeps the selection.
- The size tags for the whole piece: one tap opens the right field (only problem 3 spoils it).
- An impossible size is marked and explained, not changed silently.
- Parts, Sheets, Hardware and Checks are readable at 412 px, and each is one tap from Cut List.
- The estimate, results card and Add are reachable from the peek row.
