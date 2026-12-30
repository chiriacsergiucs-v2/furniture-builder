# ADR-329: Give a common top or bottom its own edge band

- Status: Implemented
- Date: 2026-12-28
- Implemented: 2026-12-30
- Depends on: ADR-011, ADR-165, ADR-188
- Design: n/a
- Backlog: N667

## Context

G-718: a common top or bottom took only its board's band, so a 2 mm band on its exposed front edge and end could not
be stored.

## Decision

- `CommonPanel.band` (project schemaVersion 26): an optional `EdgeBand`. Absent = the board's band. Older projects load
  unchanged.
- It applies to the edges the panel already bands. The board stays the leftmost member's.
- Set under Material → Part (web and native app): each built common panel is listed as a part; "Use the board's band
  again" clears it.
- Project templates keep it when used; linking the same panel again keeps it.

## Alternatives considered

- **The widest band of the replaced parts**: not what the user set, and it changes when a member changes.

## Scope

- In scope: the band.
- Out of scope: a board of its own, or choosing which edges are banded.

## Done when

- [x] A band set on a common top shows in the cut list and print for that panel only.
- [x] Clearing it returns the board's band.
- [x] A project with the band saves and loads; a version 25 project loads unchanged.
- [x] Find-it test passes from the bare app at phone and desktop widths.
