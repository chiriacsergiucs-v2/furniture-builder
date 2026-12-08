# Flow cost audit: the 30 flows, played and scored

Date: 2026-12-08. Backlog N507; pays G-694.

Request (user, cleaned up and compiled with APL): run the 30 flows of
`docs/research/2026-12-08-flow-components.md` in the app, highlight every UI/UX problem or difficulty, give every step a
cost (points lost for each group or tab switch, each search for a control, each value changed), rank the flows by that
cost, name the hardest, then plan how to improve switching between groups and the overall use of the UI.

**Evidence:** `tools/flow-cost/run.mjs` played every flow in Chromium against the production preview of `main`
(`pnpm build && pnpm preview`, base `f3e44b8` plus N505). There were 60 runs (30 flows × 1280 px and 390 px), all
completed. Raw results: `docs/research/ui-capture/flow-cost/flow-cost.json`. Screenshots:
`docs/research/ui-capture/flow-cost/`. App code was not changed.

## 1. How a step is scored

The audit prompt's defaults, kept in `tools/flow-cost/run.mjs` (`COST`):

| Cost | When                                                                                     |
| ---- | ---------------------------------------------------------------------------------------- |
| 1    | A click or typed value on a control already on screen                                    |
| +1   | The control is scrolled away                                                             |
| +1   | Phone: the sheet has to be raised first                                                  |
| +2   | A drawer group switch, or a move between places (the phone's Cut list → Editor)          |
| +3   | The control sits in a closed fold or the ⋯ More menu                                     |
| 5    | Dead end: the control is not reachable from where the flow needs it                      |

The script finds every control by role and visible text, as a new user would. It knows which group a control lives in
(the flow names it), so a score is the cost of the shortest path, not of a search by trial and error.

Measurement notes:

- Results can vary by about ±3 points between runs. One desktop run of flow 1 found "New single piece" only through
  the More menu (+3) while the start page was still loading.
- Flow 20's Board step is **unverified**. After Material › Whole project, the Board fold was not found and Apply
  material did not respond. The cause was not traced, so it is not listed as an app problem.
- Prompts ("Put the front on each section…?") are answered as the flow intends, for 1 point each.

## 2. Scores

Total: **526 points at 1280 px, 698 at 390 px**. The phone costs 33 % more for the same 30 flows.

| #   | Flow                      | 1280 px | 390 px | Steps | Dead ends (1280 / 390) |
| --- | ------------------------- | ------- | ------ | ----- | ---------------------- |
| 12  | Room, piece, room, piece  | 35      | 40     | 22    | 1 / 1                  |
| 1   | Size first, then split    | 31      | 39     | 24    | 0 / 0                  |
| 19  | One piece, then copies    | 27      | 34     | 20    | 1 / 1                  |
| 24  | Template project          | 25      | 34     | 15    | 2 / 3                  |
| 17  | Kitchen run               | 22      | 31     | 19    | 0 / 0                  |
| 15  | Around an outlet          | 24      | 29     | 16    | 0 / 0                  |
| 18  | Corner first              | 23      | 27     | 15    | 0 / 0                  |
| 4   | Material-driven           | 19      | 27     | 16    | 0 / 0                  |
| 8   | Cut list check loop       | 10      | 27     | 12    | 0 / 0                  |
| 28  | Reuse my own piece        | 20      | 26     | 18    | 0 / 0                  |
| 3   | Fronts before insides     | 18      | 25     | 15    | 0 / 0                  |
| 14  | TV wall                   | 17      | 25     | 12    | 1 / 1                  |
| 2   | Split first, size last    | 19      | 24     | 18    | 0 / 0                  |
| 20  | Batch edit                | 20      | 24     | 13    | 1 / 1 (unverified)     |
| 13  | Imported room             | 20      | 23     | 14    | 0 / 0                  |
| 16  | Wall picture as a guide   | 19      | 22     | 13    | 0 / 0                  |
| 21  | Group and resize          | 19      | 22     | 10    | 1 / 1                  |
| 25  | Change of mind on width   | 15      | 22     | 10    | 1 / 1                  |
| 11  | Room, then fill           | 16      | 19     | 14    | 0 / 0                  |
| 6   | Catalog and adapt         | 15      | 19     | 15    | 0 / 0                  |
| 9   | Inside-out from one space | 13      | 19     | 12    | 0 / 0                  |
| 5   | Construction-driven       | 14      | 18     | 10    | 0 / 0                  |
| 26  | Undo exploration          | 13      | 18     | 12    | 0 / 0                  |
| 23  | Remove and rebalance      | 12      | 17     | 12    | 0 / 0                  |
| 7   | Wizard and fine-tune      | 10      | 17     | 10    | 0 / 0                  |
| 27  | Shared design             | 14      | 16     | 9     | 0 / 0                  |
| 22  | Replace a piece           | 11      | 15     | 10    | 0 / 0                  |
| 30  | Shopping last             | 11      | 15     | 9     | 0 / 0                  |
| 29  | Resume tomorrow           | 7       | 13     | 8     | 0 / 0                  |
| 10  | Panel or frame only       | 7       | 11     | 6     | 0 / 0                  |

**Hardest five, 1280 px:** 12 (35), 1 (31), 19 (27), 24 (25), 15 (24).
**Hardest five, 390 px:** 12 (40), 1 (39), 19 (34), 24 (34), 17 (31).

**The hardest flow is 12, "Room, piece, room, piece"** (the owner's second example), at both widths. At 390 px, 19
of its 40 points are overhead rather than actions:

- Room mode hid Add a piece and the pieces list (+2, twice).
- The new piece waited to be placed (+1).
- No button leads out of the project piece (dead end, 5).
- The Structure tree was folded (+3).
- Two sheet raises and three group switches.

### Where the points go

| Cost source                                   | 1280 px | 390 px |
| --------------------------------------------- | ------- | ------ |
| Plain actions (clicks, values)                | 255     | 285    |
| Group switches (57 / 38 of them)              | 116     | 78     |
| Scrolling to a control                        | 60      | 103    |
| Phone sheet raised first (36 times)           | –       | 72     |
| Structure fold opened (12 times)              | –       | 48     |
| Dead ends (6 per width)                       | 30      | 30     |
| Room mode turned off to reach pieces (6)      | 18      | 18     |
| New piece waits to be placed (12)             | 12      | 12     |
| Back from the Cut list place (5)              | –       | 15     |
| Esc-only way out of a project piece           | 10      | 15     |
| Collapsed tree rows opened (7)                | 7       | 7      |
| Yes/no prompts (6)                            | 6       | 6      |
| ⋯ More menu (Copy code, and one load timing)  | 8       | 4      |
| Pressing the open group again (1)             | 3       | 3      |

## 3. Problems found

Each problem lists the flows and widths where it ran. "Both" means 1280 and 390 px.

### Dead ends

- **D-a No visible way out of a project piece.** After Edit this piece, neither All pieces nor a back button shows. Only
  Esc (`src/ui/upLevel.ts`) goes up a level. Flows 12 and 19 (both), 24 (390 px).
- **D-b A part's own width is not on the part.** Select one part of a divided space and open Sizing: there is no Width
  field. Its size lives on the parent ("Part sizes", Left/Right share). Flow 25 (both).
  ![Part width missing](ui-capture/flow-cost/part-width-missing-1280.png)
- **D-c Handles go section by section.** Door on a divided space asks "Put the front on each section, or one across the
  whole space?". The space then reads "Each section has its own front: select a section to change it", and Knob is not
  there. Flow 14 (both).
  ![Handles per section](ui-capture/flow-cost/handles-per-section-1280.png)
- **D-d A project template stays selected.** After a template's pieces are added they stay selected, so the row offers
  only Selection and Material, and Room is gone until the selection is cleared. Flow 24 (both).
  ![Template keeps the selection](ui-capture/flow-cost/template-keeps-selection-1280.png)
- **D-e A grouped selection has no Sizing.** Height is under the Selection group instead. Flow 21 (both).

### Modes that hide things

- **M-a Room mode hides the pieces.** With Room on, Add a piece and the pieces list vanish until Room is pressed again.
  Flows 12, 13, 15, 16 and 18 (both).
  ![Room mode hides the pieces](ui-capture/flow-cost/room-mode-hides-pieces-1280.png)
- **M-b A new piece waits to be placed.** "Tap the plan to place …" costs one more tap per piece ("Place to the
  right" or a tap on the plan), and on a phone the sheet steps aside for it. Corrected 2026-12-08: it does not block
  Add a piece on desktop; there Add a piece was hidden by the open group (M-c). It happens with or without a room. Flows 12, 13 and 15–19, 24, 28 (both).
  ![Place banner](ui-capture/flow-cost/place-banner-1280.png)
- **M-c An open project group hides Add a piece.** With a group open (for example Construction), Add a piece shows
  only after that group is pressed again. Flow 18 (both).

### Things hidden or out of sight

- **H-a Phone: Structure is folded.** Every space selection on a phone first opens the Structure fold (+3). This
  happened 12 times in 12 flows.
- **H-b The tree collapses a split's parts.** Selecting a part first means expanding its parent row. Flows 1–3, 6, 25 and
  30 (both).
  ![Collapsed tree](ui-capture/flow-cost/collapsed-tree-1280.png)
- **H-c Phone: the sheet falls back.** On a phone the sheet had to be raised 36 times before a control showed.
- **H-d Phone: the results are a place of their own.** After Cut list, the next edit first goes back to Editor (+2),
  5 times (flows 8, 25 and 30).
- **H-e Copy code is only in ⋯ More** (+3). Flow 27 (both).
- **H-f The 1280 px group row cuts off its first groups.** With a project piece, the row starts at "…ents" (Contents)
  and Sizing is out of view; see the place banner screenshot above.

### Same word, two meanings

- **S-a "Pair" in Divide and in Fronts.** "Doors on each bay: Pair" (Divide) and "Front: Pair" (Fronts) share the
  name. The Divide one asks "The inside has its own layout. Replace it with equal bays?". The audit script hit the
  wrong one on its first run.
  ![Pair in Divide](ui-capture/flow-cost/pair-in-divide-1280.png)
- **S-b "Group" in Material and in a selection.** Material's scope "Group" and the selection's Group button share the
  label.

### Prompts in the middle of a flow

- **P-a "Change what goes here? The … settings of this space are reset."** shows on every Contents change of a filled
  space. Flows 6 and 19 (both).
- **P-b "Put the front on each section, or one across the whole space?"** shows on Pair, Sliding or Door on a divided
  space. Flows 1, 6 and 14 (both).

## 4. Plan

Points saved are measured on the 30 flows with the same scale; each item names the problems it removes. Ordered by
points saved across both widths.

| #   | Change                                                                                                                                       | Removes      | Saves (1280 / 390) |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------------------ |
| P1  | Phone: the sheet stays at the height the user left it, and picking a group raises it to show that group's content                            | H-c          | 0 / 72             |
| P2  | Phone: Structure opens unfolded (or a tap on the drawing selects without it), and a split's parts are listed expanded                          | H-a, H-b     | 7 / 43             |
| P3  | Room mode keeps Add a piece and the pieces list; Room only adds the room tools                                                                 | M-a          | 12 / 12            |
| P4  | A new piece is placed right away (next to the last one); Move moves it later                                                                   | M-b          | 12 / 12            |
| P5  | A visible "Back to the pieces" button inside a project piece (the same step as Esc)                                                           | D-a          | 8 / 12             |
| P6  | Phone: Cut list results open inside the drawer's Results group, so the Editor place stays                                                     | H-d          | 0 / 10             |
| P7  | A part's Sizing shows its own width (writing the share on the parent)                                                                        | D-b          | 4 / 4              |
| P8  | Door on a divided space: handles show for all its sections at once                                                                            | D-c          | 4 / 4              |
| P9  | After a template or several pieces are added, nothing stays selected                                                                          | D-d          | 8 / 8              |
| P10 | Undo instead of the reset prompts (P-a, P-b); Remove keeps its prompt                                                                         | P-a, P-b     | 4 / 4              |
| P11 | Name the multi-selection's size group Sizing                                                                                                  | D-e          | 4 / 4              |
| P12 | Distinct labels: "Bay doors: Pair" in Divide, "Material for: Group" in Material                                                              | S-a, S-b     | not scored         |
| P13 | Add a piece stays in the pieces header whatever group is open                                                                                 | M-c          | 2 / 2              |
| P14 | The 1280 px group row fits or wraps instead of scrolling its first groups away                                                                | H-f          | not scored         |

**Top three by points:**
1. **P1, the phone sheet:** 72 points at 390 px.
2. **P2, Structure on a phone:** 43 points at 390 px, 7 at 1280 px.
3. **P3 and P4, Room mode and placement:** 24 points per width together. They are what makes flow 12 the hardest.

With P1–P11 and P13, flow 12 drops from 40 to an estimated 26 at 390 px. That estimate is computed from the scale,
not run.

Group switching itself (116 points at 1280 px, 78 at 390 px) is mostly the cost of the drawer working one group at a
time. Most of the gain is in the modes and folds above it, not in the switches.

## 5. Not covered

- The plan's changes are not built: G-695 waits for the owner's pick.
- Flow 20's Board step is unverified (section 1).
- The cost scale is the prompt's default; another scale changes the numbers, not the ranking of the mode and fold
  problems.
