# ADR-317: Leftover sheets on a project's Sheets tab

- Status: Implemented
- Date: 2026-12-09
- Implemented: 2026-12-09
- Depends on: ADR-302
- Design: docs/ui-design.md
- Backlog: N540

## Context

ADR-302 keeps leftover pieces on a design's board (`Material.leftovers`, design schemaVersion 15) and fills them
before any full sheet, but only in design mode. A project's Sheets tab merges the boards of all its pieces by name,
thickness, grain and picture (`materialKey`, `src/core/projectModel.ts`) and lays out full sheets only
(`projectNestingJobs`, `src/core/projectProfiles.ts`), so an offcut cannot be reused for a whole kitchen (G-609). The
user's request (2026-11-27): "I have a leftover and I want to reuse it". On G-609's question the user picked the
suggested option: "Leftovers on the project, by merged board".

## Decision

- **Model:** `Project.leftovers?: Record<string, Leftover[]>` (project schemaVersion 24, `LEFTOVERS_SINCE`). The key is
  the merged board's key as the project's Sheets tab merges boards (`materialKey`, `mat:<name>|<thickness>|<grain>…`);
  the value is the same `Leftover` shape as ADR-302 (length along the grain, the board's trim applies). Absent = none.
  `withProjectLeftovers` sets one board's list (an empty list drops the board; no board left drops the field) and
  `projectLeftoversOf` reads one (own keys only).
- **Validation (ADR-008, ADR-011):** a plain object of at most 200 boards; each key starts with `mat:` and is at most
  300 characters; each list follows ADR-302's rule (at most 50 pieces, whole mm from 1 to 20 000, shared as
  `leftoverListProblem`). The field in a file older than 24 is an error. Every older version (1 to 23) still loads
  unchanged; an edited project is saved at 24 as before (`commitProject`).
- **Layout:** `projectNestingJobs` passes the project's list of each merged board as `NestJob.leftovers`, so the
  placer (ADR-302) fills them before full sheets. The pieces' own leftovers (ADR-302) are not used by the project's
  layout: they stay the piece's, used when it is laid out alone. "Sheets to buy", the printed buy list and the
  estimate count full sheets only, as in design mode.
- **UI:** each board's section on the project's Sheets tab has the same **Leftovers** list as in design mode (add,
  set length and width, remove), with a hint that it is for the whole project; each change is one undo step
  (`updateProject`). New text goes through `t()` with its Russian entry.
- **Storage:** projects are stored as whole documents (`projects: 'id, updatedAt, name'`, `src/persist/db.ts`); no
  Dexie version changes.

## Alternatives considered

- **Each piece's own board leftovers, summed** — the same offcut would be counted once per piece and per copy; the
  user picked the project.
- **A list of `{ board, pieces }` entries** — the same data; a record matches `ownedParts` and `runProducts`.

## Scope

- In scope: the project document field, its validation, the project's nesting jobs, the project's Sheets tab editor.
- Out of scope: moving a piece's own leftovers into the project (nothing is copied or rewritten); keeping leftovers
  when a board is renamed (its key changes and the old list stays saved but unused).

## Consequences

- Positive: an offcut is used for the whole project before a new sheet is bought.
- Negative / risks: leftovers of a board no piece uses any more stay in the file, unseen; a board renamed in a piece
  gets a new key and an empty list.
- Harder to change later: the saved `leftovers` key (the merged board key).

## Done when

- [x] A project with leftovers validates at schemaVersion 24; the field at 23 is an error; projects at 22 and 23
      without it load; bad sizes, keys and shapes are refused (`tests/project-leftovers.test.ts`,
      `tests/validate-project-golden.test.ts`).
- [x] The project's layout fills the merged board's leftovers first, ignores the pieces' own, and the estimate buys
      one full sheet fewer for a full-size leftover (`tests/project-leftovers.test.ts`).
- [x] Find-it: a project → Cut List → Sheets → Leftovers → Add leftover; a sheet caption reads "leftover", saved on the
      project at schemaVersion 24, at 390 and 1280 px (`tests/find-it/project-sheets-leftovers.test.tsx`).
