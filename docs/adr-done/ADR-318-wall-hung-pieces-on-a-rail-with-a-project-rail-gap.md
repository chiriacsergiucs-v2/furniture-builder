# ADR-318: Wall-hung pieces on a rail, with a project rail gap

- Status: Implemented
- Date: 2026-12-09
- Implemented: 2026-12-09
- Depends on: ADR-025, ADR-124, ADR-177
- Design: docs/ui-design.md
- Backlog: N548

## Context

A cabinet or corner unit can already hang on the wall (`mount: 'wall'`, ADR-025, ADR-177): the cabinet gets two
adjustable brackets and a wall rail on its hardware list, and a warning when its back is not set in by at least 15 mm.
The user's request (2026-12-09): "add the possibility to specify that a piece or a group of pieces or just a selection
of pieces is a wall hanging, and they're gonna be using Rails, so we need to adapt the back space to accommodate the
Rails." Today the mount is set one piece at a time, and the back is left as it was, so each piece needs a second edit.
The user's picks: a metal rail with brackets; marking a piece wall-hung sets its back in automatically; the gap is
"Configurable", one per project, default 18 mm (the inset the catalog's hung units already use, `catalog/helpers.ts`,
`catalog/tvWalls.ts`).

## Decision

- **Model:** `ProjectSettings.railGap?: Mm`, the space behind a wall-hung piece's back for the rail (project
  schemaVersion 25, `RAIL_GAP_SINCE`). Absent = 18 mm (`RAIL_GAP_DEFAULT`, the user's pick). Validated as a whole mm
  from 0 to 100 (a document bound, not a physical fact); in a file older than 25 it is an error, as for every field
  added since ADR-124. Versions 1 to 24 still load unchanged. No design-document or Dexie change: projects are stored
  whole (`src/persist/db.ts`).
- **Marking (core, `src/core/wallHung.ts`):** `withWallHung(design, gap)` sets a cabinet or corner unit to
  `mount: 'wall'` (keeping its `mountHeight`, else `DEFAULT_MOUNT_HEIGHT`), `back: 'inset'` and `backInset: gap`;
  `withFloorStanding(design)` sets `mount: 'floor'` and leaves the back as it is. Other kinds are returned unchanged
  and reported as skipped. `setWallHung(project, ids, on)` applies it to the listed pieces, one result with the
  applied and skipped names.
- **Following (ADR-124):** `railGap` joins the project settings. A piece's value is its `backInset` while it is
  wall-hung with an inset back (else n/a). Changing the setting moves every piece that still had the old gap (18 mm
  when it was not set) and no other; a piece whose back was edited on its own keeps it, and its card offers Follow
  project. A definition list can set it as any other setting (ADR-307).
- **UI:** the piece Inspector's "Stands on" → **Wall brackets** (the existing option) also sets the back in with the
  piece's gap (its definition list's, else the project's, else 18 mm; `pieceRailGap`), and its hint says so. With several pieces or a group selected, the selection card has **Hang on wall rail** and **Stand on
  floor**, one undo step, with locked pieces kept and reported (ADR-244). Settings › Project settings has **Rail gap
  behind the back**. All new text goes through `t()` with its Russian entry.
- **Unchanged:** the hardware lines (two brackets and one rail per cabinet, cut to its width), the 15 mm bracket
  warning, and the corner unit's line asking the user to choose its brackets.

## Alternatives considered

- **A gap on each piece only** — no document change, but every piece is edited on its own; the user picked one per
  project.
- **Only enforce (an error when the back is too shallow)** — the user picked the automatic set-in.

## Scope

- In scope: the project setting and its validation, the core marking, the store action, the Inspector option, the
  selection card buttons and the project settings field.
- Out of scope: one rail across a run of pieces and a rail for corner units (G-716); a bracket warning measured
  against the project gap instead of 15 mm (G-717).

## Consequences

- Positive: a whole wall of units is hung and made ready for the rail in one step; one number changes the gap for all.
- Negative / risks: a project saved at 25 does not open in an older app.
- Harder to change later: the saved `railGap` key.

## Done when

- [x] `withWallHung` and `setWallHung` set mount, inset back and gap on cabinets and corners, skip other kinds, and
      unmarking keeps the back (`tests/wall-hung.test.ts`).
- [x] Changing the project rail gap moves only the pieces that had the old gap; Follow project puts it back
      (`tests/wall-hung.test.ts`).
- [x] `railGap` validates at 25, is an error at 24, out of range is refused; 1 to 24 load
      (`tests/wall-hung.test.ts`, `tests/validate-project-golden.test.ts`).
- [x] Find-it: two pieces selected → Hang on wall rail; Settings → Rail gap behind the back, at 390 and 1280 px (`tests/find-it/wall-hung.test.tsx`).
