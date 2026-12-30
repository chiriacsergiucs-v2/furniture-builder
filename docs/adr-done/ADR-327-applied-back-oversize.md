# ADR-327: Cut an applied back larger than the carcass

- Status: Implemented
- Date: 2026-12-28
- Implemented: 2026-12-30
- Depends on: ADR-011
- Design: n/a
- Backlog: N665

## Context

G-722: a nailed-on back is always cut to the carcass width and height, so backs ordered at body width + 2 mm had to be
edited by hand in the order file (user 2026-12-16: "Update the pfl backs to match").

## Decision

- `CabinetParams.backOversize` (design schemaVersion 20): whole mm added to the cut width and the cut height of an
  applied back. Absent = 0. Older files load unchanged.
- The generator keeps the panel box at the carcass size and sets `Panel.oversize`; `cutDimensions` adds it. The cut
  list, sheet layouts, print and CSV show the larger back; 3D, drawings and collision checks do not change.
- A value outside 0 to 20 or not whole is an error (document validation and the `back-oversize` check). 20 is a
  document bound, not a physical fact.
- The value is ignored while the back is not nailed on. It is set under Back (web and native app).

## Alternatives considered

- **Grow the panel box**: the back would leave the carcass envelope and overlap neighbours in a project.
- **A board setting**: the gap's suggested pick puts it on the cabinet.

## Scope

- In scope: cabinets.
- Out of scope: corner units and the printed template of a shaped back (G-777).

## Done when

- [x] An applied back with oversize 2 is listed 2 mm larger on both sizes in the cut list and print.
- [x] No new collision or envelope diagnostic appears for it.
- [x] A value of -1 or 21 is reported as an error.
- [x] A version 19 design loads unchanged.
- [x] Find-it test passes from the bare app at phone and desktop widths.
