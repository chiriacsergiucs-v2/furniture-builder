# ADR-312: One phone editor: the sheet with the canvas editor's drawing tools

- Status: Implemented
- Date: 2026-12-06
- Implemented: 2026-12-06 (Built on the session branch; full pnpm test 372 files passed)
- Depends on: ADR-283, ADR-284, ADR-285, ADR-286, ADR-287, ADR-288, ADR-289, ADR-290
- Design: this ADR (Decision below); research in `docs/research/2026-12-06-editor-ux/01-reasoning.md` and `02-parity.md`
- Backlog: N480

## Context

The phone had two editors: the sheet editor and the canvas editor ([ADR-283](ADR-283-edit-on-the-canvas-on-phones-selection-ladder-chip-rail-and.md),
on by default since [ADR-290](ADR-290-turn-the-canvas-editor-on-by-default-on-phones.md), flag `fb:canvasEditor`,
More › "Canvas editor (preview)"). [ADR-295](../adr-done/ADR-295-phone-editor-middle-ground-one-scroll-panel.md) (pending) tried a
middle ground. The parity study (`02-parity.md`) found the same editor in both; only the frame differed. The canvas
card did not open on a tap, had no slider and no folds, and was lower than the sheet. The ladder and the edit bar cost
two rows of drawing height.

User complaints (2026-12-06): (1) search and breadcrumb clicking are confusing; (2) the mobile drawer lost
functionality; (3) switching a space to shelves or drawers is hard to find, breadcrumbs endless; (5) search on mobile
wastes display, remove it on phones; (6) the 2D/3D buttons give little help. User decision D5 (2026-12-06): "Merge into
one". Complaint 4 (drag and align) is handled elsewhere.

This replaces ADR-290's default and ADR-283's two editors. It also replaces ADR-295's decisions 1, 3, 4 and 6 (edit bar,
flat groups, jump index, Find) and [ADR-144](ADR-144-use-one-view-container-with-2d-3d-and-both-in-compose-and-bu.md)'s
"no Plan or Front label". It keeps [ADR-284](ADR-284-size-tags-on-the-drawing-open-the-matching-size-field.md)
to [ADR-288](ADR-288-output-lenses-in-the-canvas-editor.md), including the picks of
[ADR-286](ADR-286-fill-an-empty-space-from-picks-on-the-drawing.md).

## Decision

One phone editor (≤ 760 px), designed by the orchestrator:

1. **Container: the sheet.** It has a drag handle and a slider with Collapsed, Half (40dvh) and Full (the whole
   screen), the peek row summary and folds. Tapping a space or a piece on the drawing opens it to Half.
2. **Kept from the canvas editor.** The drawing re-frames above the half-open sheet (`--lens-h`). The handles (+ divide,
   dividers, picks, problem pins) and size tags stay on the drawing. The Results block (Parts … Shopping) is a fold that
   opens the output card. The Checks chip moves to the peek row. Back closes the sheet. The first-run hints are
   rewritten for the sheet.
3. **Removed on phones.** Find an action and its chip, the ladder row, the edit bar, the card head (Taller, Shorter,
   Close, Jump to section) and the second breadcrumb with its own Up one level. Find existed only on phones, so it is
   gone. The edit bar's actions are already in the peek row (Add, Edit, Duplicate, Turn) and the app bar (Undo, Redo,
   Settings, Material, Cut list).
4. **Short breadcrumb.** The piece, "…" for the levels between and the level reached, plus one Up one level. A tapped
   crumb selects it and the sheet stays open, so no Edit tap is needed. "…" is a button that shows the hidden levels for
   that selection (decided in the build: Up one level follows the tap path and can skip a level such as the interior,
   so hiding the levels for good would lose them). The desktop keeps the whole path.
5. **Contents first.** For a selected space, Contents (What goes here) is the sheet's first block, so Shelves or
   Drawers is one tap after the space (plus the existing reset confirmation when it is filled). The desktop keeps
   Divide first.
6. **View labels.** The drawing is named "Front" in a piece and "Plan" in a project; 3D and Both stay. Each option's
   title says what it shows. All new texts have Russian entries.
7. **Flag removed.** `fb:canvasEditor`, `useCanvasEditor` and the More switch are deleted, with the canvas-only code
   (ladder, edit bar, card head, lens filtering, Find, flat groups). A stored value is ignored, not deleted.

## Alternatives considered

- **Keep both behind the flag** — the user chose one editor (D5).
- **The canvas card with a slider (ADR-295)** — keeps the two extra rows and the search the user wants gone.

## Scope

- In scope: `src/ui/shell/EditorWork.tsx`, `src/ui/drawingTools.ts` (was `CanvasEditor.tsx`), `src/ui/EditorHints.tsx`
  (was in `FindAction.tsx`), `Inspector`, `controls` (`Group`), `MoveTo`, `Project`, `viewChoice`, `MoreMenu`, the
  styles, the Russian texts and the tests that pinned either editor.
- Out of scope: the browser check of the re-framing, the sheet heights and the touch targets (G-671); the browser
  scripts that still drive the removed canvas editor (G-672); ADR-295's 3D fit and drag items (stay in ADR-295).

## Consequences

- Positive: one way to edit on a phone, two rows of drawing height back, Contents one tap after a space.
- Negative / risks: Find is gone everywhere. The desktop's view labels change from "2D" to Front or Plan.
- Harder to change later: none (no model, storage or network change).

## Done when

- [x] 390 px: the sheet slider reads Collapsed, then Half after a space tap; ArrowUp gives Full screen and Home
      Collapsed (`tests/find-it/one-phone-editor.test.tsx`, `tests/find-it/editor-ux-complaints.test.tsx`).
- [x] 390 px: the size tag opens the sheet on the piece, the + divide handle splits the space, and the Results fold
      opens the output card (`editor-ux-complaints`); the re-framing itself is browser only (G-671).
- [x] 390 px: no Find an action, Editor bar, Selection path, card head or Jump to section; one breadcrumb and one Up one
      level (`one-phone-editor`, `editor-ux-complaints`, `tests/editor-sheet-triggers.test.tsx`).
- [x] 390 px: the path reads piece / … / level, "…" shows the levels between, and a tapped crumb selects with the
      sheet left open (`editor-ux-complaints`, `tests/find-it/inside-doors.test.tsx`).
- [x] 390 px: Contents is the first block; Drawers is 1 tap plus the confirm after the space (`editor-ux-complaints`).
- [x] Front, Plan, 3D and Both carry titles; the Russian entries exist (`pnpm typecheck`, `tests/view-choice.test.ts`).
- [x] The flag and the More switch are gone and a stored `fb:canvasEditor` is ignored and kept (`one-phone-editor`).
- [x] 1280 px layout unchanged: no slider, the whole path, Divide before Contents, no Results in the panel
      (`one-phone-editor`, `editor-sheet-triggers`).
