# Build flow

Moved from `CLAUDE.md`. Section names in _italics_ are headings there or in the pages of [the wiki index](INDEX.md).

## How we build (user rule 2026-11-07, replaces the 2026-10-27/29 flow)

Default flow for every request (`build` skill):

1. **Questions — only when confidence is low.** One batch up front with the interactive question tool, at most ~4,
   only on choices that change what gets built. Short options, no +N % estimates. Decide the obvious ones yourself
   and list them under **Decided** in the reply so the user can override. Never invent physical facts (ADR-010).
2. **Build** on the session branch (or `<short-title>`), smallest slice that does what was asked.
3. **Check locally:** the sandbox checks in _Verify before done_ (`pnpm format` fixes formatting); fuzz after
   geometry changes. CI runs the tests (_Verify before done_ says when it runs less than the full suite).
4. **Bookkeeping:** one row in `docs/backlog.md`, in the same change. Nothing else is mandatory: no ADR, no feature-tree line, no research-record update, no requirement ledger.
5. **Push** the branch; opening the pull request and merging follow _Git_.
6. **Reply:** one shape for every implementation reply: it opens with where to click and whether it is live (R4), then
   **Decided** (with numbered picks) and **Skipped this iteration** (no backlog status table, user 2026-11-07; no
   separate Picks list, 2026-11-15).

## ADRs

When an ADR is required, and what has authority over what: _ADRs_ in `CLAUDE.md`.

- File name `ADR-NNN-short-kebab-title.md`; Status `Pending`, `Deferred (<reason>)`, `Rejected` or `Implemented`.
  Read `docs/adr/README.md` for the conventions and the index.
- `new-adr` writes it (questions as in step 1 above), `next-adr` builds it on the same branch, `ship-adr` marks it
  implemented in the same pull request (no separate ship pull request).
- Implemented ADRs are not edited; a changed decision gets a new ADR that links the old one. Check `docs/adr/` and
  `docs/adr-done/` before proposing an alternative to a settled choice.
- `pnpm docs:check` blocks the name of a retired third-party agent tool in any tracked file (user decision 2026-11-10); implemented ADRs were edited once to remove it.

## Flow modes: normal, `ff`, `auto` (user rule 2026-11-15)

The default mode, landing and the stop conditions are in _Flow modes_ in `CLAUDE.md`.

|                     | normal (default)                            | `ff` (`ff` skill)                                                             | `auto` (`auto` skill)                     |
| ------------------- | ------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------- |
| Questions           | only when confidence is low                 | only when confidence is low                                                   | none; a stop condition instead            |
| Checks              | _Verify before done_                        | `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm format`, `pnpm docs:check` | _Verify before done_, fuzz after geometry |
| Branch              | session branch                              | session branch                                                                | session branch                            |
| Gate before landing | draft pull request                          | the user approves the list of changes                                         | none                                      |
| Landing on `main`   | on the user's instruction                   | after that approval                                                           | automatic                                 |
| Reply               | R4, **Decided**, **Skipped this iteration** | same                                                                          | same                                      |

## Delivery (user rule 2026-10-23; R1 requirement ledger dropped by the user 2026-11-07)

R2 and R4 are in _Delivery_ in `CLAUDE.md`.

- **R3 Find-it test:** UI acceptance starts from the bare app and finds features by role and visible text at
  phone and desktop widths. Default find-it mode (toggle `find-it-jsdom-default`; while it is off the default is the
  browser script): **jsdom** (ADR-108) — `tests/find-it/<area>.test.tsx` with the
  `tests/find-it/setup.tsx` helper (390 and 1280 px), run by `pnpm test` and CI. An ADR that changes layout or CSS,
  or touches the 3D view or Move mode, sets `- Acceptance: browser`: `tools/<area>/find-it.mjs` against the
  production build in Chromium (the rule before ADR-108). To revert every ADR to the browser script, change the
  default above to **browser**. Exception (ADR-066): an ADR whose header the user set to `- Acceptance: light`
  skips the find-it test; its backlog rows stay Partially done with the gap `find-it pending (light, ADR-066)`,
  naming the visible text to find, until the user says "catch up acceptance", which writes and runs the missing
  tests (jsdom, or the browser script for layout/CSS or 3D work, on the production build of `main` or the live URL).
