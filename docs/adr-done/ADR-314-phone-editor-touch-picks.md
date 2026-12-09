# ADR-314: Phone editor touch picks: taller sheet, fronts at once, taps stop at the deepest space

- Status: Implemented
- Date: 2026-12-09
- Depends on: ADR-083, ADR-093, ADR-112, ADR-312
- Design: this ADR (Decision); findings in the phone review of 2026-12-09 (F5, F8, F20, F21) and the flow cost plan
  (P6, P10)
- Backlog: N525
- Acceptance: browser

## Context

User goal (2026-12-08): "Mobile is hard to work with too. Once all done, also do the gaps". The phone review of
2026-12-09 measured a 280 px Half sheet body, a question on every front put on a divided space, and touch taps and drags
that land on the wrong thing. The user picked, on 2026-12-09:

- G-701: "Half sheet 60%";
- G-699: "One across" as the default, with Undo;
- G-698: "Keep + Results shortcut";
- G-706: "Drag only selected" and "Stop at deepest".

Three picks change earlier decisions:

- [ADR-112](../adr-done/ADR-112-keep-the-drawing-its-full-size-and-show-a-compact-count-card.md) capped the sheet at
  40 %.
- N501 asked "each section, or one across?".
- [ADR-083](../adr-done/ADR-083-select-from-the-whole-piece-inwards-one-level-per-tap.md) wrapped taps back to the whole
  piece (G-051).

## Decision

1. **Half is 60 %.** The phone Half stop and the sheet's cap are 60 % of the screen height (`SheetHandle`,
   `styles.css`). Before, both were 40 %.
2. **Fronts at once.** Door, Pair, Sliding or Flap on a divided space puts one front across the whole space at once.
   - A notice says "One front across the whole space ({n} sections)." with Undo and "Put one on each section".
   - The notice's optional `alt` action carries the other choice (`uiStore`).
3. **Results shortcut.** The phone peek row has a 44 px Results button that opens the results card over the drawing
   (ADR-288). The Cut list place stays.
4. **Taps stop at the deepest space.** Taps at one point go whole piece, then one level smaller per tap, and stay on
   the innermost space (`drill`, `src/core/selectPath.ts`). Esc or a tap outside still goes back up.
5. **Move drags the selected piece only.** While Move is on, a drag that starts on a piece other than the selected
   one does not move it or change the selection on touch. With nothing selected, the piece under the finger is
   picked as before.

## Alternatives considered

- **Keep 40 % and pin each primary action**: done for Apply material (N517); the user asked for a taller sheet too.
- **Default to one front on each section**: the user picked one across.

## Scope

- In scope: the five decisions above, their translations, tests and the browser find-it scripts they make stale.
- Out of scope: plan label sizes (G-700), Front view doors (G-707), whole-project material default (G-704, the
  user's answer needs a question).

## Done when

- [x] Half shows a sheet body over 400 px at 390 × 844 (measured 448 px on the preview build; `tools/one-phone-editor/find-it.mjs` 40/40).
- [x] A front on a divided space shows the notice with Undo and "Put one on each section"; both work (`tools/section-fronts/find-it.mjs` 11/11, `tests/find-it/inside-doors.test.tsx`).
- [x] The peek row's Results opens the results card at 360 and 390 px (preview build, both widths; `tests/find-it/editor-ux-complaints.test.tsx`).
- [x] A 4th tap at one point keeps the innermost space; a unit test covers `drill` (`tests/select-path.test.ts`; `tools/drill-select/find-it.mjs` 26/26, `tools/selection-look/find-it.mjs` 21/21).
- [x] A Move drag that starts on an unselected piece leaves both pieces where they were (CDP touch drag on the preview build: no piece moved; tap then drag moved the selected one).
- [x] Russian entries for every new text; deleted texts lose theirs (`pnpm typecheck` passes; 3 entries removed from `packages/i18n/src/ru/editors.ts`).
