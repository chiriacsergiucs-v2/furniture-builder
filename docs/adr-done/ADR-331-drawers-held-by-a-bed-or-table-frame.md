# ADR-331: Hold a cabinet of drawers in a bed or table frame

- Status: Implemented
- Date: 2026-12-28
- Implemented: 2026-12-30
- Depends on: ADR-007, ADR-011, ADR-038
- Design: n/a
- Backlog: N669

## Context

G-621: the catalog item "2 drawers under" needed drawers in a frame and could not be made.

## Decision

- `FrameParams.under` (design schemaVersion 21), bed and table only: `drawers` (1 to 6, side by side), carcass `height`
  and `depth`, and on a bed `side: 'left'` (absent = right).
- The unit is one cabinet built by `buildCabinet` (ADR-007): the frame's panel board, no back, no plinth. Its width is
  the frame's inside length (bed) or the space between the legs (table).
- Bed: it stands on the floor under the side rails, fronts flush with the bed's side. Table: it hangs under the top
  between the legs, fronts flush with the front legs; the front rail under the top is left out.
- A unit that does not fit is an error; the independent overlap check covers clashes. The fixings are not listed
  (warning).
- The catalog variant "2 drawers under" is now made. The trundle variants stay greyed: they need a second bed.

## Alternatives considered

- **A second piece placed under the bed** — not one piece in the cut list and it does not move with the bed.
- **Its own drawer generator** — ADR-007.

## Scope

- In scope: bed and table.
- Out of scope: handles on these drawers, other frame kinds, trundles (G-780).

## Done when

- [x] "2 drawers under" can be added from the catalog and its cut list holds the drawer parts.
- [x] A unit too high or too deep gives an error that blocks export.
- [x] Drawers facing sideways are checked for opening clearance towards their own side.
- [x] Designs of schemaVersion 20 and older load unchanged.
- [x] Find-it test passes from the bare app at phone and desktop widths.
