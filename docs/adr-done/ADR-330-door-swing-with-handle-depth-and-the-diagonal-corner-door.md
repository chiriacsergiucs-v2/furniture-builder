# ADR-330: Count a handle depth in the door swing and swing the diagonal corner door

- Status: Implemented
- Date: 2026-12-28
- Implemented: 2026-12-30
- Depends on: ADR-011, ADR-024, ADR-057
- Design: n/a
- Backlog: N668

## Context

G-612: the swing check ignored how far a handle stands out, and the diagonal corner door was checked as a plain box.

## Decision

- `Handle.depth` (design schemaVersion 21): an optional whole number of mm from 1 to 500 that the user reads off the
  handle bought. No default: absent leaves the check as it was (ADR-010).
- A hinged door's swing radius reaches the far hole of the handle at that depth; its box also passes the hinge by the
  depth, where the handle goes at 90°.
- The diagonal corner door swings in a quarter circle in a box turned with it; its hinge side is on the panel.
- Set next to the handle settings, on a space's doors and on appliance fronts (web and native app).

## Alternatives considered

- **A typical depth as default** — an invented physical fact.

## Scope

- In scope: hinged doors.
- Out of scope: run handles (no depth of their own), and handle depth in drawer travel or flaps (G-779).

## Done when

- [x] A door with no handle depth is checked as before.
- [x] A handle depth that reaches a neighbour or a wall gives the opening warning.
- [x] The diagonal corner door warns by its swing, also on a turned or angled piece.
- [x] Designs of schemaVersion 20 and older load unchanged.
- [x] Find-it test passes from the bare app at phone and desktop widths.
