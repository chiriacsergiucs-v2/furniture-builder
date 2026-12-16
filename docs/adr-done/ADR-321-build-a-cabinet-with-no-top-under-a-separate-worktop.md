# ADR-321: Build a cabinet with no top under a separate worktop

- Status: Implemented
- Date: 2026-12-16
- Implemented: 2026-12-16
- Depends on: ADR-036
- Design: n/a (one more option on the existing Inspector control "Top made of")
- Backlog: N560

## Context

The living-room project's three base units sit under a separate worktop, and the panel shop's orders never cut their
tops. The model can only make a top as a full panel or two rails (ADR-036: `topKind?: 'panel' | 'rails'`), so a
project with those units still lists the tops in the cut list and nesting, and the order had to be edited by hand
(G-720). User 2026-12-16: "Remove the bottom units tops", then picked "Build 'no top' in the app".

## Decision

- `CabinetParams.topKind` gains `'none'`: the cabinet has no top panel and no rails. The sides run the full height
  (as with a top between the sides), the opening, the inset back and a half-overlay front reach the top edge, and a
  doubled top or a rail depth does not apply.
- A cabinet with no top gets the warning `no-top` (guidance, ADR-010): "A cabinet without a top needs a worktop or a
  cover fixed over it to tie the sides together." It never blocks export (ADR-008).
- A cabinet with neither a top nor a bottom gets the error `no-top-or-bottom`: "A cabinet needs a top or a bottom:
  with neither, nothing ties its sides together." Decided by Claude after the seeded fuzz found free-standing sides.
- The design document goes to **schemaVersion 18** (ADR-011): a design using `topKind: 'none'` with an older
  version is refused with "A cabinet with no top needs schemaVersion 18"; versions 1 to 17 still load unchanged.
- Inspector → **Top made of** gets a third choice, **None**; while it is chosen the top joint, top layers and rail
  depth controls are hidden. Text through `t()` with Russian entries; the warning has its print entries (ro/ru/en).
- Decided by Claude: `'none'` is a third `topKind` rather than a value of `top`, because `top` is the joint
  (over/between) and the kind already says what the top is made of; split and common tops keep their rule of
  forcing `'panel'` (`split.ts`, `common.ts`).

## Alternatives considered

- **`top: 'none'`** — mixes the joint with the construction; every reader of `top` would need a third branch.
- **Keep editing the order by hand** — the project file and the app's cut list stay wrong (G-720).
- **Rails 30 mm deep** — still cut parts, and the cut list would not match the order.

## Scope

- In scope: cabinet generator, validation, schema bump, Inspector option, warning, translations, tests, fuzz domain.
- Out of scope: corner units (they have no `topKind`); a worktop piece over the units (the room run's worktop already
  exists, ADR-036).

## Consequences

- Positive: the living project saves without base tops; cut list, sheets, Regency order and band totals match.
- Negative / risks: a schemaVersion 18 design does not open in an older app version (as every bump).
- Harder to change later: the value `'none'` is saved in documents.

## Done when

- [x] A cabinet with `topKind: 'none'` has no top or rail part, sides of the full height and the `no-top` warning
      (tests).
- [x] `validateDesign` accepts `topKind: 'none'` at schemaVersion 18 and refuses it at 17 with "A cabinet with no top
      needs schemaVersion 18"; versions 1 to 17 still load (tests, upgrade matrix).
- [x] The fuzz test draws `topKind: 'none'` and passes (`FUZZ_N=30000`).
- [x] Inspector → Top made of offers None; choosing it removes the top from the cut list (find-it, jsdom).
- [x] The living project v14 saved with no base tops validates with 0 errors and lists 58 D143 parts.
