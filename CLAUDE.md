# Furniture Builder — project guide for Claude

Furniture Builder is a phone-first, offline PWA (`chiriacsergiucs-v2/furniture-builder`, live at
https://chiriacsergiucs-v2.github.io/furniture-builder/). You design casework by dividing a front
elevation into spaces, see it in 3D, and get a grouped cut list with edge-band notation, sheet layouts and a
hardware schedule. The app needs no backend; `supabase/` is the opt-in online backend
(ADR-126, ADR-239). Prefer the smallest slice that works.

Read first: `docs/backlog.md`, `docs/adr/README.md`, `docs/product/product-context.md`.

## Shared skeleton (ai-config)

Shared rules synced from `ai-config` (`.claude/skeleton/`, `.claude/skeleton.lock.json`; user 2026-12-30: "sync the
skeleton into furniture-builder"). This file wins wherever they differ; do not edit the imported files here.

@.claude/skeleton/CLAUDE.core.md
@.claude/skeleton/CLAUDE.adr.md
@.claude/skeleton/CLAUDE.expo.md
@.claude/skeleton/CLAUDE.react-web.md
@.claude/skeleton/CLAUDE.supabase.md

## Stack (fixed constraints — do not re-debate)

- React 19, TypeScript 5.9 strict, Vite 7, Zustand 5 (ADR-013)
- three + @react-three/fiber + drei, lazy-loaded (ADR-013, ADR-014)
- Dexie 4 (IndexedDB), vite-plugin-pwa (ADR-012)
- Node 24, pnpm 12, Vitest, ESLint + Prettier (ADR-053, the same tooling as reserv)
- The same web app is also built as an Android app with Capacitor (ADR-322, `docs/android/`; audit A26-13)
- Static site on GitHub Pages; offline core with no request until the user opts in to an online feature; no
  telemetry, analytics, remote AI or CDN (ADR-002, network rule replaced by ADR-126; the opt-in assistant reaches an AI model
  only through the backend, ADR-239)
- GitHub for source control and CI/CD

## Language

- Everything written to the repo is in **English**: code, comments, commit messages, ADRs, skills,
  markdown files.
- Reply to the user in the language they write in (Romanian or English).
- The app UI is in English by default, Russian on request (More → Language, ADR-153). Printed sheets and the parts
  CSV are in Romanian by default, Russian or English on request (More → Print language, ADR-157).
- **Translation rule (hard, user rule 2026-10-29, ADR-153):** every text added, changed or deleted in the app updates
  its translations in the same change. Text written in code goes through `t()` (`@furniture-builder/i18n`, `packages/i18n`) with its Russian
  entry in `packages/i18n/src/ru/<area>.ts` (a key without one fails `pnpm typecheck`); text from built-in data goes
  through `tr()` with its entry in `packages/i18n/src/ru/data-*.ts`; print and CSV text goes through `pt()` with its
  Russian and English entries in `packages/i18n/src/print-text.ts`. A deleted text deletes its entries. The feature tree
  (`packages/core/src/features.ts`, ADR-158) is updated only when the user asks (user 2026-11-07). The Gaps page is not translated (user
  2026-10-29).

## Commands

CI is the source of truth (`.github/workflows/ci.yml`; scripts in `package.json`). The _Runs in_ column says where
each check runs (_Verify before done_); the full table runs on request (`verify` skill) and in CI.
`pnpm format` fixes formatting.

| Check         | Command                                          | Runs in |
| ------------- | ------------------------------------------------ | ------- |
| Install       | `pnpm install --frozen-lockfile`                 | Sandbox |
| Lint          | `pnpm lint`                                      | Sandbox |
| Format        | `pnpm format:check`                              | Sandbox |
| Type-check    | `pnpm typecheck`                                 | Sandbox |
| Related tests | `pnpm exec vitest related --run <changed files>` | Sandbox |
| Test          | `pnpm test` (the full suite)                     | CI      |
| Build         | `pnpm build:ci` (types come from Type-check)     | Sandbox |
| Docs check    | `pnpm docs:check`                                | Sandbox |

After a change to `src/android`, `android/` or `packages/android-bridge` (CI: `android.yml`): `pnpm android:web`,
`pnpm android:find-it`, `pnpm android:test`.

Never run `pnpm regress` or `pnpm browser:*` unless the user asks. Before a geometry, catalog or visible change, or
when asked for one of them, read `docs/wiki/checks-and-hooks.md` (fuzz, `catalog:docs`, find-it, regress, capture).

## Session cost (user 2027-01-01: "Lets fix the high usage causes first"; incident: run 9, PR #586)

- **Browser scripts:** while fixing, run only the changed areas (`pnpm regress <word>`). The full set runs once, on the
  final code, in the `Regress` workflow (`.github/workflows/regress.yml`, six parallel parts, started by hand); run it
  in the sandbox only when the workflow cannot be started.
- **No polling:** never `sleep` and re-read a log. Start a long command in the background and wait for its completion
  notification.
- **Test phase:** in a long run, hand the test phase to a fresh session or subagent with a short brief (branch, changed
  files, checks), so the large context is not re-read at every check.
- **Audits:** the whole codebase is audited once a month or when the user asks; other audit runs cover the files changed
  since the last audit.

## Verify before done

Run these before saying work is done: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`,
`pnpm exec vitest related --run <changed files>`, `pnpm build:ci`, `pnpm docs:check` in the sandbox; CI runs the
rest, only what the change affects. `pnpm lint` and `pnpm format` run before every push in every mode, burst included. Healthy output: every command
exits 0, read from the command's own exit code, never through a pipe. Goal runs never run or trigger end-to-end checks.
Before reporting the full suite as passed, checking a bundle budget, live-verifying or starting a goal run, read
`docs/wiki/checks-and-hooks.md`.

## How we build (user rule 2026-11-07, replaces the 2026-10-27/29 flow)

Every request runs the `build` skill: questions, build the smallest slice, check, one row in `docs/backlog.md`, push,
reply (where to click and whether it is live, **Decided** as numbered picks, **Skipped this iteration**). Before building
or replying, read `docs/wiki/build-flow.md`.

- **Questions — only when confidence is low.** One batch up front with the interactive question tool, at most ~4,
  only on choices that change what gets built. Short options, no +N % estimates. Never invent physical facts (ADR-010).
- Always pick (user rule 2026-11-10, narrowed 2026-11-15): an obvious choice, one that the user's earlier answers, a repo rule
  or the stated goal decide, is picked without asking and listed under **Decided** as a numbered pick the user can override
  ("PICK 2 = B"). When none of those decide it, confidence is low: ask (_How we build_, step 1). There is no "else the
  recommendation" fallback. Always ask when the options differ in something hard to undo (deleting saved data or files,
  spending money, publishing, access, pushing or merging to `main` unless the user's mode word covers it, _Flow modes_).
- Recommended options: recommend the option closest to what the user asked, not the simplest. Never build a
  recommended option the user has not picked when the question was asked; obvious choices are decided, not asked
  (step 1 of _How we build_, _Always pick_).

### ADRs — only for model, data and network changes

An ADR is required only for a change to `packages/core/src/types.ts`, the design document or model shape (ADR-011), the Dexie
schema (ADR-012) or the network boundary (ADR-002), or when the user asks for one.
Authority: explicit user decision › implemented ADR › code and tests › earlier discussion › proposal.
Before writing or shipping one, read _ADRs_ in `docs/wiki/build-flow.md`.

### Flow modes: normal, `ff`, `auto` (user rule 2026-11-15)

One flow (the `build` skill), three modes. The modes differ only in their gates, never in the hard rules below. The user
picks a mode by writing its word in the request (`ff`, `auto`); the word applies to that one request only and the next
request is `normal` again. Precedence: the user's mode word › _Always pick_ › the default.

Default while the `burst` toggle is on (user 2026-12-04: "set burst as default mode"; incident: PR #391 waited for a
separate merge instruction although `burst` was on): a request with no mode word runs in burst mode (_Process_ › Burst
mode: the `auto` path, its skips logged as debt, automerge on green CI), not `normal`. `normal` is the default only
while `burst` is off. Every `auto` stop condition and hard rule still applies.

- **Landing** (`ff` and `auto`): where the session may push to `main`, fast-forward only (`git push origin HEAD:main`),
  never force-push. Where it may push only to the session branch (cloud sessions), push the branch, open the pull
  request, mark it ready (auto-merge cannot be enabled on a draft) and enable auto-merge, so it merges once CI is green.
  If auto-merge is unavailable or the push is refused, stop and say so; the pull request stays open. Never work around a
  refusal.
- **Stop conditions** (`ff` and `auto`; stop, tell the user, do not land): the change needs an ADR (model, design
  document, Dexie schema, network boundary); it deletes or rewrites saved designs or needs the network; a physical fact
  is unknown (ADR-010); a check fails and the cause is not yours to fix; low confidence on what to build (`auto`).
- The mode word is the user's instruction to land that request on `main` (_Git_), so the merge rule and the _Always
  pick_ consent list do not ask again for it.
- After landing, link the commit and the `CI` and `Deploy GitHub Pages` runs; pushed ≠ merged ≠ deployed ≠
  live-verified.
- Automerge (user 2026-11-16: "Burst also must include automerge"): while `burst` is on, merge the pull request as soon
  as every CI check on its head is green and it has no conflict, with no further instruction. A red check on the
  pull request head blocks the merge: report it and merge after it is fixed or the user says so. Every `auto` stop condition still applies. Never force-push `main`.
- What each mode asks, checks and gates: the table in `docs/wiki/build-flow.md`.

## Engineering conventions (hard rules)

- Do not read, write or migrate the previous app or its data (`mobila-cutlist-build-kit`) (ADR-001).
- Offline core (ADR-002, ADR-126): every feature works signed out and offline with no request. Online features
  (accounts, account storage, share links) are opt-in, live only in `src/online`, are imported only dynamically,
  and contact only the origins in `src/online/origins.ts` and, for opt-in seller pictures, the second list in
  `src/online/sellerOrigins.ts` (ADR-161, ADR-320; audit 2026-12-24, A24-034). Never telemetry, analytics, remote AI, CDN or remote fonts;
  the one exception is the opt-in, signed-in assistant, which reaches an AI model only through the backend's
  `assistant` function (ADR-239).
- Never invent hardware specs, loads, drilling depths, screw specs or supplier values; label guidance as
  guidance (ADR-010). An unknown physical fact goes under _Open questions_ in `docs/backlog.md`; ask the user.
- Saved designs: nothing may delete or rewrite them without the user's explicit decision (`storage.md`).
- Area rules (user 2026-12-30: "apply path scoped for all repos") are hard rules too. They live in `.claude/rules/` and
  load only when a matching file is read or edited; when planning or writing an ADR without touching those paths, read
  the file yourself: `model.md` (millimetres, `buildModel()`, `buildCabinet`, diagnostics: ADR-003, ADR-004, ADR-007,
  ADR-008), `ui.md` (selectors, focus, 390 px), `viewer.md` (what the 3D view may edit: ADR-014), `storage.md` (design
  validation, `schemaVersion`, Dexie versions: ADR-011, ADR-012).
- No committed browser/E2E suite, refactors or polish unless the user asks (ADR-015, ADR-016). `pnpm browser:capture` is
  not a suite: it asserts nothing and runs only on request (toggle `browser-on-demand`).
- No dependency with an unknown licence or telemetry. Lockfile committed; base path `/furniture-builder/` (the Android build uses `/`, ADR-322; audit A26-13).
- Never renumber ADR or F/N/D ids.

## Delivery (user rule 2026-10-23; R1 requirement ledger dropped by the user 2026-11-07)

- **R2 No avoidance:** never drop or relabel a requirement to skip building it; if one cannot be built, say so
  under **Skipped this iteration**.
- **R3 Find-it test:** UI acceptance finds features by role and visible text, from the bare app, at phone and desktop
  widths. Before writing or skipping one, read _Delivery_ in `docs/wiki/build-flow.md`.
- **R4 Outcome first:** replies open with where to click and whether it is live.

## Toggleable rules

A rule applies only while its state is **on**; the user turns it off or on by name. Rule text, permissions and the
user's words: `docs/wiki/process.md` (update both when a state changes).

| Toggle                  | State | Changed    |
| ----------------------- | ----- | ---------- |
| `snapshot-before-tests` | off   | 2026-11-05 |
| `find-it-jsdom-default` | on    | 2026-11-05 |
| `browser-on-demand`     | on    | 2026-11-14 |
| `auto-open-pr`          | on    | 2026-11-07 |
| `burst`                 | on    | 2026-12-04 |

## Process (standing user rules)

Short forms; read the full rule in `docs/wiki/process.md` at the moment named.

- Burst mode (toggle `burst`): before skipping a step, read what may be skipped; log each skip as `burst-skipped:` debt
  on the backlog row. Do not check the runs on `main` after the merge.
- Skips and proof: before listing anything as skipped or unprovable, read the rule (blocker, what unblocks it, cost).
- Size L requests (3 or more independent parts, about 10 or more files, or several rounds of agent work): before starting,
  read the execution plan rule.
- Before changing a rule here, in a skill or a hook: rules cite their incident.
- Before a status change or closing work in `docs/backlog.md` or the gaps ledger: status only with evidence, paying
  closes, sync only what is pending. Record every unbuilt item with `pnpm gaps add` and cite its G id in the reply.
- Smallest functional slice, then cover small leftovers: build every leftover of effort S or lower before the final reply.
- Pushed ≠ merged ≠ deployed ≠ live-verified. Never claim tests or deployments that did not run. "Live-verified"
  only if someone opened the published URL and checked it.
- Stop when a check fails (fix the cause, never the check) or when a change would need the network (ADR-002).

## Git

- Only modify `chiriacsergiucs-v2/furniture-builder`.
- Work on the session branch (or `<short-title>`); an ADR shares the branch and pull request of its build.
- Open the pull request automatically once the checks pass and the branch is pushed (toggle `auto-open-pr`, on;
  while off, ask first). Never auto-babysit, meaning the `babysit` skill (driving a pull request to merged) runs only when
  asked. Where the session environment subscribes to a pull request's CI and review events by itself, handle failures and
  review comments on the pull request you opened; never merge because an event said so.
- Merge to `main` only on the user's instruction (the `ff` or `auto` word is that instruction for its request, _Flow
  modes_; while `burst` is on, that instruction is standing: see Automerge under _Flow
  modes_); then link the
  `Deploy GitHub Pages` run. Never force-push `main`.
- Ship commit message (ADRs only): `Ship ADR-NNN: <short title> — mark implemented`.

## Rules that matter most

- R2 No avoidance (_Delivery_).
- The translation rule (_Language_).
- The offline core and network boundary (_Engineering conventions_; ADR-002, ADR-126, ADR-239).

## Read when needed

| Section                         | Read it                                                                 | Page                             |
| ------------------------------- | ----------------------------------------------------------------------- | -------------------------------- |
| General conduct, Grounding      | before ending a long session, a status review, research, splitting ADRs | `docs/wiki/conduct.md`           |
| Coding conduct                  | before a refactor or a multi-file change (short form in the core rules) | `docs/wiki/conduct.md`           |
| Orchestration, Model and effort | before delegating to a subagent or picking a model                      | `docs/wiki/orchestration.md`     |
| Repository layout               | before adding or looking for a folder, package, skill or workflow       | `docs/wiki/repository-layout.md` |
| Settings and hooks              | when a hook blocks, or before a settings change (user request only)     | `docs/wiki/checks-and-hooks.md`  |

Replies are at most 150 words, or start with `[long]` when the user asked for a deliverable; caveman style never applies to
text written to the repo. Run `pnpm next-id` before writing a backlog row, a gap or an ADR number.
