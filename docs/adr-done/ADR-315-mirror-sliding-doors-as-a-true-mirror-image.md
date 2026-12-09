# ADR-315: Mirror sliding doors as a true mirror image

- Status: Implemented
- Date: 2026-12-09
- Implemented: 2026-12-09
- Depends on: ADR-037, ADR-069, ADR-205
- Design: n/a
- Backlog: N534

## Context

Mirror (ADR-069) promises that a mirrored copy matches the original to the mm (ADR-205, decision G-032). Sliding doors
(ADR-037) break that: the first door from the left always runs in the front plane and takes the rounding remainder of
the equal split, so a mirrored set differs by 1 mm in two door widths and by one door plane. The mirror fuzz test
leaves sliding fronts out of its reflection check for that reason (G-476). Including them showed the same 1 mm in a
hinged door pair: its left door always takes the remainder; it was hidden because a piece whose only front is a pair
had nothing else to mirror. The user picked "Write ADR + build" on
2026-12-09; the gap's suggested pick was to reverse both the width remainder and the plane parity for mirrored copies.

## Decision

- `SlidingFront` and `DoorsFront` get an optional `mirrored?: true` (`src/core/productTypes.ts`). Absent keeps
  today's layout. A door pair with the flag gives the width remainder to the right door; a single door ignores it.
- With `mirrored`, the generator (`src/core/cabinet.ts`) counts from the right: the door widths are the equal split
  reversed (the remainder goes to the last doors), the front plane holds the doors whose position from the right is
  even, and each handle side is swapped. The doors stay numbered left to right.
- Mirror toggles the flag on every sliding front and door pair (`mirrorSpace` in `src/core/arrange.ts`), so mirroring
  twice gives the original design back, as `remainderFirst` does for splits (ADR-205). When only the flag changed and
  the parts come out the same (an even pair), Mirror still says there is nothing to mirror.
- The design document goes to `schemaVersion` 16. `validateDesign` accepts `mirrored` only as `true` and only from 16;
  versions 1 to 15 still load unchanged (ADR-011). A mirrored design that carries the flag is written at 16.

## Alternatives considered

- **Keep the planes as a design convention** — the copy would still not match the original, against ADR-205.
- **Reverse only the widths** — fixes the 1 mm but leaves the doors in the wrong planes; the copy is still not a mirror
  image.

## Scope

- In scope: the flag, the generator, Mirror, validation, the schema bump, tests, and the mirror fuzz check including
  sliding fronts.
- Out of scope: a control to set the flag by hand (nothing asks for it; Mirror sets it). A sink drawer's notch keeps
  its odd millimetre on the right in a mirrored copy (G-713).

## Consequences

- Positive: Mirror is exact for every front kind; the fuzz test checks sliding doors too.
- Negative / risks: an older app version refuses a design at schemaVersion 16 (the usual cost of a new field).
- Harder to change later: the flag is saved in designs.

## Done when

- [x] A mirrored sliding set matches the original reflected to the mm, door planes included (unit test).
- [x] A mirrored odd-width door pair gives the remainder to the right door; an even pair still has nothing to mirror
      (unit test).
- [x] Mirroring twice gives the original design back (unit test).
- [x] `mirrored` is accepted only as `true` and only from schemaVersion 16; designs at 1 to 15 still load (unit test).
- [x] The mirror fuzz test checks sliding fronts in its reflection check and passes at `FUZZ_N=30000`.
