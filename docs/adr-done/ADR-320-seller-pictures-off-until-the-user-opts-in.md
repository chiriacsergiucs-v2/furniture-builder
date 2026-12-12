# ADR-320: Seller pictures off until the user opts in

- Status: Implemented
- Date: 2026-12-12
- Depends on: ADR-002, ADR-126, ADR-161
- Design: n/a
- Backlog: N556

## Context

[ADR-161](ADR-161-bundle-seller-product-catalogs-and-match-products-to-boards.md) shipped seller product pictures on
by default (decision 5, changed the same day from opt-in). The bug hunt of 2026-11-17 (H-1, G-536) found that this
contradicts the offline-core rule (ADR-002, ADR-126): opening a product list made requests to a seller's site before
the user opted in to anything online. Asked on 2026-12-12, the user picked "Off until opted in".

## Decision

The **Show seller pictures (online)** toggle starts off. Pictures load from a seller's site only after the user
switches it on; the choice is remembered on the device (`fb.sellerPictures` = `on`). A stored `off`, or nothing
stored, means off. Pictures the app ships itself (ADR-162) still show, since they make no seller request.

## Alternatives considered

- **Keep on by default and name the exception in CLAUDE.md** — not chosen: the user picked the offline rule.

## Consequences

- Positive: the product list makes no request to a seller until the user opts in, as the offline rule says.
- Negative: a user who never touched the toggle no longer sees seller pictures until they switch it on.

## Done when

- [x] A product list opens with **Show seller pictures (online)** off and shows only the app's own pictures
      (`tests/find-it/seller-pictures.test.tsx`, 390 and 1280 px)
- [x] Switching it on is remembered as `on`; an earlier `on` keeps pictures on
