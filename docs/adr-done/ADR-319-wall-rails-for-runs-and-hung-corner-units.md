# ADR-319: Wall rails for runs and hung corner units

- Status: Implemented
- Date: 2026-12-10
- Implemented: 2026-12-10
- Depends on: ADR-177, ADR-318
- Design: n/a
- Backlog: N553

## Context

ADR-318 hangs pieces on a metal wall rail; each hung cabinet lists its own rail cut to its width, and a hung corner
unit lists no rail at all, only a line asking the user to choose its brackets (ADR-177: "no brackets or rail are
scheduled"). The user asked to fix the gaps left by ADR-318 (2026-12-10, "Fix gaps"): G-716 (a rail across a run, a
rail for corner units) and G-717 (the bracket warning ignores the project rail gap). The user's picks: "One rail per
run", "Rail on both walls", and a warning when "Back inset < rail gap". This changes ADR-177's corner decision for
rails only, so it is recorded here rather than by editing ADR-177.

## Decision

- **Corner rails (supersedes ADR-177 for rails only):** a hung corner unit lists its wall rails: a blind corner one
  rail as long as its width; an L-shape one along the back wall (`width`) and one along the side wall (`wingWidth`); a
  diagonal one along each wall (`width` each). The two rails of a corner are cut to fit where they meet (guidance,
  ADR-010). The choose-the-brackets line of ADR-177 stays: no bracket count is scheduled for a corner.
- **One rail per run (project):** hung cabinets (not corners) at the same height, with the same turn and back plane, in
  line with gaps up to 150 mm (the run rule's filler gap, ADR-036), share one rail as long as the run, gaps included;
  their own rail lines go. A lone hung cabinet keeps its own rail. Only pieces with quantity 1 and no angle join a run.
  `src/core/wallRails.ts` (`railRuns`, `joinRunRails`), applied to the project model's hardware.
- **Warning (project):** `wall-rail-gap` when a wall-hung piece with an inset back is set in less than its rail gap
  (its definition list's, else the project's, else 18 mm, ADR-318). Set in more is fine. The generator's 15 mm bracket
  warning (`wall-back`) is unchanged.
- **ADR-318 follow-up:** Hang on wall rail also lifts a piece standing on the floor to its mount height, and Stand on
  floor puts a hung piece back on the floor; a piece placed on another keeps its place. A corner hung or stood this
  way is saved at the current design schemaVersion (its mount is a version-7 field, ADR-177).
- No document, design or Dexie change.

## Alternatives considered

- **Rail on the back wall only** for corners — the user picked both walls.
- **Keep one rail per piece** — the user picked one per run.

## Consequences

- Positive: the hardware list buys rails as they are fitted; a too-shallow back is caught.
- Negative / risks: rail lengths of a run are the run's span, not a stock length; cutting stays the user's.

## Done when

- [x] A hung blind corner lists one rail; an L-shape and a diagonal two; the choose-the-brackets line stays
      (`tests/wall-rails.test.ts`, `tests/corner-mount.test.ts`, fuzz invariant).
- [x] Two hung cabinets side by side list one rail of their total width; a third apart keeps its own; another height
      splits the run (`tests/wall-rails.test.ts`).
- [x] `wall-rail-gap` warns under the gap and not over it, with its print texts (`tests/wall-rails.test.ts`,
      `tests/warning-print.test.tsx`).
- [x] Hang lifts pieces to their mount height and Stand puts them down (`tests/wall-rails.test.ts`).
