# Furniture Builder — project guide for Claude

Phone-first, offline PWA for casework design (`chiriacsergiucs-v2/furniture-builder`, live at
https://chiriacsergiucs-v2.github.io/furniture-builder/). React 19, TypeScript 5.9 strict, Vite 7, Zustand 5,
three, Dexie 4, pnpm 12, Node 24, Vitest. `supabase/` is the opt-in backend. Prefer the smallest slice that works.

Full detail is in `docs/claude-reference.md`: grep the section you need, never read it whole. This file wins over it
and over any skill or agent file.

## Spend as little as possible (user 2026-12-28)

"Too many tokens spend each run, too much ci time, too much bloating." Rules this file drops can let old mistakes
return; the user accepted that.

- No subagents, workflows, reviews, skills (including superpowers), find-it scripts, screenshots, retros or
  feature-tree updates unless the user asks. Where a skill asks for a step this file does not, skip it.
- Grep, then read only the lines needed. Never read `docs/backlog.md` or `docs/adr/GAPS.md` whole.
- Before pushing run only `pnpm typecheck`, `pnpm lint`, `pnpm format`. No local tests, build or docs check.
  Exception: when a change touches `.github/` or `scripts/`, run `pnpm docs:check`.
- Do not poll or wait on CI. Report tests and build as run by CI, never as passed by you.

## Verify before done

`pnpm typecheck`, `pnpm lint`, `pnpm format`. CI does the rest: a pull request runs lint, types, docs check and the
tests the change reaches; `main` runs the full suite, the build and (if the backend changed) the SQL tests, and only
then deploys.

## Layout

`packages/core/src` pure model; `packages/i18n` texts; `packages/nesting`; `src/store`, `src/persist`, `src/ui`,
`src/viewer`, `src/online`, `src/shared`, `src/android`; `apps/mobile`; `tests/`; `docs/backlog.md` (work ledger);
`docs/adr/`. More: _Repository layout_ in the reference.

## Language

Everything in the repo is English. Reply in the user's language. UI text goes through `t()`/`tr()`/`pt()` and every
added, changed or deleted text updates its translations in the same change (`packages/i18n`).

## How we build

Build the smallest slice on the session branch, add one row to `docs/backlog.md` (`pnpm next-id`), push, open the
pull request. Ask only when confidence is low. An ADR only for a change to `packages/core/src/types.ts`, the model
or document shape, the Dexie schema or the network boundary (`new-adr`, `ship-adr`). An unbuilt item gets
`pnpm gaps add`. Flow modes `ff` and `auto`: see the reference.

## Hard rules

- Offline core: no request until the user opts in; online code only in `src/online`, imported dynamically, to the
  listed origins. No telemetry, analytics, CDN or remote fonts.
- Integer millimetres; every view is a projection of `buildModel()`; no geometry in UI code.
- Input never throws or is clamped silently; errors are diagnostics and block export.
- Never invent hardware specs or physical values; ask.
- Never persist generated geometry; a new document shape bumps `schemaVersion` and keeps old readers; never edit a
  shipped Dexie version; nothing deletes or rewrites saved designs without the user's decision.
- The 3D viewer only selects and stays lazy (exceptions in the reference).
- Zustand selectors return stable references. No horizontal scroll at 390 px; focus visible.
- No dependency with an unknown licence or telemetry. Never renumber ADR or backlog ids.
- Never skip or weaken a failing check.

## Git

- Merge to `main` only on the user's instruction, or by the `burst` toggle. Never force-push `main`.
- Replies link every commit, pull request and run; no bare ids.

## Toggleable rules

| Toggle         | Rule                                                               | State |
| -------------- | ------------------------------------------------------------------ | ----- |
| `burst`        | Merge the pull request as soon as CI is green; do not check `main` | on    |
| `auto-open-pr` | Open the pull request once pushed                                  | on    |

Other toggles are in the reference and stay off or on-request.
