# ADR-328: Mount a wall unit anchored to a wall cover

- Status: Implemented
- Date: 2026-12-28
- Implemented: 2026-12-30
- Depends on: ADR-011, ADR-177
- Design: n/a
- Backlog: N666

## Context

G-723: a unit off the floor either hung on brackets and a rail or stood. One fixed through a wall cover kept the
`placement-not-hung` warning and had no fixing line (user 2026-12-16: "mounting will be done via wall cover
anchoring").

## Decision

- `mount: 'wall-fixed'` on cabinets and corner units (design schemaVersion 20, shared with
  [ADR-327](../adr-done/ADR-327-applied-back-oversize.md)).
- Like a wall-hung unit it has no plinth, stands at its mount height, needs no anti-tip fixing and gets no
  `placement-not-hung` warning. It schedules no brackets or rail and joins no rail run.
- One hardware line, `wall-cover-fixing`, quantity 1, labelled as guidance: the user chooses the fixings (ADR-010).
- Choosing it under "Stands on" leaves the back as it is.

## Alternatives considered

- **A flag that only hides the rail and brackets**: a second field every switch on mount would have to read.

## Scope

- In scope: web and native "Stands on", cut list, shopping, assembly, print.
- Out of scope: the wizard's base choice (G-778).

## Done when

- [x] A wall-fixed unit lists one fixing line and no bracket or rail.
- [x] Off the floor in a project it gives no `placement-not-hung` warning.
- [x] A version 19 design loads unchanged.
- [x] Find-it test passes from the bare app at phone and desktop widths.
