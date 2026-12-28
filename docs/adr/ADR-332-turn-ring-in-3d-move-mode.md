# ADR-332: Turn a piece with a ring in 3D Move mode

- Status: Pending
- Date: 2026-12-28
- Depends on: ADR-093, ADR-121, ADR-169
- Design: n/a
- Backlog: N670
- Acceptance: browser

## Context

G-332: 3D Move mode turned pieces by quarter-turn keys only. [ADR-169](../adr-done/ADR-169-turn-a-piece-to-any-whole-degree-with-a-handle-on-the-plan.md)
kept it so by choice; this ADR changes that one point.

## Decision

- In Move mode the one selected piece (unlocked, not grouped, not a display-only model) has a ring round it with a knob
  in front. Dragging either turns the piece about its centre.
- The gesture, the 5° quarter-turn snap and the 15° Shift steps are ADR-169's (`shared/planDrag`). A translucent box
  shows the result and the knob shows the angle. Esc or a second finger drops it.
- The release is `setRotation`: one undo step.
- This adds the turn ring to the exceptions to "the 3D viewer only selects, never edits" (ADR-014).

## Alternatives considered

- **A library transform gizmo** — other handles and snap rules than the plan's.

## Scope

- In scope: the ring.
- Out of scope: rings for groups, several pieces or display-only models (G-781).

## Done when

- [ ] Dragging the ring turns the selected piece with the plan's snap rules, as one undo step.
- [ ] Locked, turn-locked and grouped pieces have no ring.
- [ ] Find-it test passes from the bare app at phone and desktop widths.
