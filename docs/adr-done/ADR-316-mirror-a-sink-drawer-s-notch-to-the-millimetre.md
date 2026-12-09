# ADR-316: Mirror a sink drawer's notch to the millimetre

- Status: Implemented
- Date: 2026-12-09
- Implemented: 2026-12-09
- Depends on: ADR-040, ADR-315
- Design: n/a
- Backlog: N535

## Context

A sink drawer's notch (ADR-040) is centred with `floor((box width − notch width) / 2)`, so on an odd width the extra
millimetre always sits on its right. A mirrored copy therefore puts the notch, the back parts and the trap sides 1 mm
from the reflected place, against ADR-205 (decision G-032: mirrored copies match the original to the mm). The mirror
fuzz test left designs with a notch out of its reflection check (G-713). ADR-315 fixed the same fault for sliding
doors and door pairs; the user picked "Write ADR + build" for it on 2026-12-09, and this ADR applies that pick to the
notch (confidence above 85 %, the user's standing rule for recommended options).

## Decision

- The notch gets an optional `mirrored?: true` (`uCut` in `src/core/productTypes.ts`). With it the generator
  (`src/core/cabinet.ts`) rounds the notch's left offset up instead of down, so the odd millimetre is on its left.
- Mirror toggles the flag on every notch (`mirrorSpace` in `src/core/arrange.ts`); twice takes it off. An even split,
  where only the flag changes, still has nothing to mirror (ADR-315).
- The design document goes to `schemaVersion` 17. A notch's `mirrored` is accepted only as `true` and only from 17;
  versions 1 to 16 still load (ADR-011).

## Alternatives considered

- **Accept the 1 mm** — leaves Mirror inexact and the fuzz check with an exception.

## Scope

- In scope: the flag, the generator, Mirror, validation, the schema bump, tests and the fuzz reflection check.
- Out of scope: none.

## Consequences

- Positive: Mirror is exact for every part the fuzz test generates; the reflection check has no exceptions.
- Negative / risks: an older app refuses a design at schemaVersion 17.
- Harder to change later: the flag is saved in designs.

## Done when

- [x] A mirrored sink drawer with an odd split matches the original reflected to the mm; twice gives it back (unit test
      that fails without the generator change).
- [x] The notch's `mirrored` is refused below schemaVersion 17; designs at 1 to 16 still load (unit test, fixtures).
- [x] The mirror fuzz test checks designs with a notch and passes at `FUZZ_N=30000`.
