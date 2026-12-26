# ADR-325: Share links carry board pictures

- Status: Pending
- Date: 2026-12-26
- Depends on: ADR-126, ADR-128, ADR-132, ADR-138
- Design: n/a
- Backlog: none

## Context

[ADR-132](../adr-done/ADR-132-share-link-access-model.md) says share links "can carry pictures", but opening one returned
only the item's own record, so a copy showed plain colours where the owner had board pictures (audit 2026-12-24, P1-34).
Asked what to do, the owner picked "Send pictures". This widens what an anonymous reader of a link gets from the
backend, so it changes the network boundary. The web app deploys on merge; migrations are applied by hand, later or never.

## Decision

1. A new server function `open_share_pictures(p_id)` returns the picture records the shared item names, from the
   owner's own account, never from the Trash, and nothing for an unknown or stopped link. It returns no owner or record
   id. `open_share` is unchanged, so an older app works with the new server.
2. Limits on the server: 12 MB of pictures per request, smallest first; 60 requests per link and 300 per owner an hour.
   Requests are counted in their own table, `share_picture_opens`.
3. The pictures are fetched only when the reader taps **Open a copy**, so looking at a link stores nothing and costs no
   picture traffic. Only pictures the item uses and the device lacks are taken. Each one passes the checks of a picture
   from a file (type, size, bytes) and is drawn again before it is stored; one already on the device is never replaced.
4. The app works against a server without the function: the link opens without pictures. Both sides say so: the owner in
   the Share link dialog, the reader in a notice after the copy opens. A failed or refused picture request does the same.
5. Making a link uploads the item's pictures first when the account lacks them; the dialog says how many stay behind.

Links made before the migration send pictures too once it is applied: a link shows the item's latest saved version (G-238),
and the pictures are part of it.

## Alternatives considered

- **Pictures inside `open_share`** — changes the return type of a function that shipped apps call, and every preview
  would download them.
- **Copy the pictures into the share** — uses the owner's account space twice and goes stale.
- **Say that pictures stay behind** — the owner picked sending them.

## Scope

- In scope: the server function and its limits, the client, the two messages.
- Out of scope: pictures in the preview before **Open a copy**; pictures in design codes (ADR-124).

## Consequences

- Positive: a copy opened from a link looks like the original.
- Negative / risks: anyone with a link can read the item's board pictures and their file names. More backend traffic.
- Harder to change later: pictures already copied from a link stay with the reader.

## Done when

- [ ] A piece and a template with board pictures, opened from a link on another device, show the pictures (test)
- [ ] A stopped, unknown or trashed link gives no pictures, and no picture the item does not name (SQL test)
- [ ] The 12 MB, 60 and 300 limits hold (SQL test)
- [ ] A picture with wrong bytes is not stored, and the copy still opens (test)
- [ ] Against a server without the function, the link and the copy work and both dialogs say pictures are left out (test)
- [ ] `20261226000000_share_pictures.sql` is applied to the live project by the owner
