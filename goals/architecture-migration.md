# Goal: build the migration units of the architecture audit

## Context

- Source: `docs/research/2026-12-04-architecture-audit/migration-roadmap.md` and
  `docs/research/2026-12-04-architecture-audit/data/migration-plan.json` (units MU-01 to MU-33). Each unit names its
  files, changes, non-goals, acceptance, tests and rollback. The unit text is the brief; this file adds only the order,
  the grouping and the progress record.
- Request (user 2026-12-05, after pull request #395): "Decide D0–D11", then D0 = "All unblocked, in order": build every
  unit the answers unblock, in dependency order, grouped into few pull requests, burst mode.
- Backlog row: N472. Branch: the session branch. Mode: burst (CLAUDE.md, _Flow modes_).

## User decisions (2026-12-05, interactive picker)

| Id  | Answer                                                                                        | Effect                                                   |
| --- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| D0  | All unblocked, in order                                                                       | every unit below is built                                |
| D1  | Show a message                                                                                | MU-13 is built; the wording is asked when it is built    |
| D2  | Flush on hide                                                                                 | MU-17 is built                                           |
| D3  | "The one introduced last": the one form (`src/ui/WizardForm.tsx`, ADR-310, 2026-11-29)        | MU-26 deletes the step-by-step wizard                    |
| D4  | "The one introduced last": the finder (`src/store/useCatalogFinder.ts`, ADR-291, 2026-11-22)  | MU-27 deletes the grouped page; MU-23 follows            |
| D5  | "The one introduced last": the canvas editor (`src/ui/CanvasEditor.tsx`, ADR-283, 2026-11-22) | MU-28 deletes the Compose sheet on phones; MU-22 follows |
| D6  | Leave the skip                                                                                | MU-31 is not built                                       |
| D7  | Edit both                                                                                     | MU-32 corrects `CLAUDE.md` and `docs/architecture.md`    |
| D8  | Leave backup as is                                                                            | no unit changes the backup                               |
| D9  | Yes, for these units                                                                          | browser runs allowed for MU-06, MU-24, MU-25, MU-28      |
| D10 | Wait for trigger                                                                              | MU-18 and MU-19 are not built now                        |
| D11 | open: asked after the measurement record of MU-24 exists                                      | MU-25 waits                                              |

The "introduced last" answers were resolved from `git log --diff-filter=A` on the files named in the table; each kept
variant is also the app's default today.

## Waves (one pull request each)

| Wave | Units                                                                              | Kind                               |
| ---- | ---------------------------------------------------------------------------------- | ---------------------------------- |
| A    | MU-01, MU-02, MU-03, MU-04, MU-05, MU-33, MU-08, MU-11, MU-30, MU-06, MU-24        | tests, pins, guards, measurement   |
| B    | MU-09, MU-10, MU-12, MU-13, MU-14, MU-15, MU-17, MU-16, MU-07, MU-20, MU-21, MU-29 | store, core and UI structure       |
| C    | MU-27, MU-23, MU-26, MU-28, MU-22                                                  | removal of the variants not kept   |
| D    | MU-32, then MU-25 if D11 picks any optimisation                                    | written architecture, optimisation |

Within a wave, units run in the order their `dependsOn` allows; units with no shared files may run in parallel.

## Rules for every unit

- The unit's `nonGoals` hold. No behaviour change unless the unit says so. Hard rules of `CLAUDE.md` hold
  (offline core, translation rule, no saved data deleted or rewritten, integer millimetres).
- Tests named by the unit come first; a move or a deletion happens only with them green.
- A unit that cannot meet its acceptance is not forced: it is recorded as blocked with a G id and the wave goes on.
- A stop condition of the `auto` mode (an ADR is needed, saved designs would be rewritten, a physical fact is unknown)
  stops that unit, not the wave.

## Checks

1. C1: Type-check.
   - Command: `pnpm typecheck`
   - Fix agent: ecc-build-error-resolver
2. C2: Lint.
   - Command: `pnpm lint`
   - Fix agent: ecc-build-error-resolver
3. C3: Format.
   - Command: `pnpm format && pnpm format:check`
   - Fix agent: ecc-build-error-resolver
4. C4: The full suite.
   - Command: `pnpm test`
   - Fix agent: general-purpose
5. C5: Build.
   - Command: `pnpm build`
   - Fix agent: ecc-build-error-resolver
6. C6: Docs check.
   - Command: `pnpm docs:check`
   - Fix agent: general-purpose
7. C7: Every unit of the wave meets its `acceptance` list in `data/migration-plan.json`, with evidence.
   - Manual.

## Progress

Resume rule: a unit marked done is not redone; continue at the first unit that is not done.

| Unit  | Wave | Status                            | Evidence                                                                                                                                          |
| ----- | ---- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| MU-01 | A    | done                              | `b81b3b77`; 3 files, 20 tests pass                                                                                                                |
| MU-02 | A    | done                              | `508d3a7b`; goldens, 24 tests pass with MU-03                                                                                                     |
| MU-03 | A    | done                              | `508d3a7b`                                                                                                                                        |
| MU-04 | A    | done                              | `0dcc224d`; 162 tests pass                                                                                                                        |
| MU-05 | A    | done                              | `102ce695`; `tests/find-it` 122 files, 529 tests pass; 54 files opt in to the old side (96 calls)                                                 |
| MU-33 | A    | done                              | `36fe0ea4`; 157 tests pass                                                                                                                        |
| MU-08 | A    | done                              | `5d31ea35`                                                                                                                                        |
| MU-11 | A    | partly                            | `5d31ea35`; panel ids done, safety flag left (G-659)                                                                                              |
| MU-30 | A    | done                              | `5d31ea35`                                                                                                                                        |
| MU-06 | A    | done                              | `c83bc55d`; `docs/research/2026-12-05-regress-baseline/`: sheet 47 of 101 pass, canvas 16 of 101                                                  |
| MU-24 | A    | in progress                       | part A files committed unverified, agent stopped by the user ("Stop here") before its report; verify or redo part A; part B (browser) not started |
| MU-09 | B    | todo                              |                                                                                                                                                   |
| MU-10 | B    | todo                              |                                                                                                                                                   |
| MU-12 | B    | todo                              |                                                                                                                                                   |
| MU-13 | B    | todo                              |                                                                                                                                                   |
| MU-14 | B    | todo                              |                                                                                                                                                   |
| MU-15 | B    | todo                              |                                                                                                                                                   |
| MU-17 | B    | todo                              |                                                                                                                                                   |
| MU-16 | B    | todo                              |                                                                                                                                                   |
| MU-07 | B    | todo                              |                                                                                                                                                   |
| MU-20 | B    | todo                              |                                                                                                                                                   |
| MU-21 | B    | todo                              |                                                                                                                                                   |
| MU-29 | B    | todo                              |                                                                                                                                                   |
| MU-27 | C    | todo                              |                                                                                                                                                   |
| MU-23 | C    | todo                              |                                                                                                                                                   |
| MU-26 | C    | todo                              |                                                                                                                                                   |
| MU-28 | C    | todo                              |                                                                                                                                                   |
| MU-22 | C    | todo                              |                                                                                                                                                   |
| MU-32 | D    | todo                              |                                                                                                                                                   |
| MU-25 | D    | waits for D11                     |                                                                                                                                                   |
| MU-18 | -    | not built (D10: wait for trigger) |                                                                                                                                                   |
| MU-19 | -    | not built (D10: wait for trigger) |                                                                                                                                                   |
| MU-31 | -    | not built (D6: leave the skip)    |                                                                                                                                                   |

Wave A still owes, before its pull request: MU-24, then `pnpm typecheck`, `pnpm lint`, `pnpm format`, `pnpm build`,
`pnpm docs:check` on the whole wave (not yet run together), the backlog row N472 update, and the pull request itself.

## Limits

At most 3 fix rounds per failing check per wave; then the unit is recorded as blocked and reported.
