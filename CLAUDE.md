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
  (`src/ui/info/features.ts`, ADR-158) is updated only when the user asks (user 2026-11-07). The Gaps page is not translated (user
  2026-10-29).

## Repository layout

- `src/core` — pure TypeScript model: geometry, generators, checks, cut list, the cut-list bridge to nesting
  (`core/nesting`), projects, Romanian output, Fusion export, the design document. Imports nothing from React,
  three or Dexie.
- `packages/<name>` — workspace packages `@furniture-builder/<name>` (ADR-279): private, consumed as TypeScript
  source through their `exports`, each with its own `tests/`, `test` and `typecheck` scripts. A package imports
  only its own files and the packages its `package.json` declares; nobody imports a package's files
  (`tests/core-boundary.test.ts`, `pnpm lint`). Today: `android-bridge`, `i18n` (the bottom package: `t`, `tr`, `pt` and the text tables, ADR-280) and `nesting` (the sheet
  placer, validator and worker).
- `src/store` — Zustand store: design, derived model, selection, undo/redo
- `src/persist` — IndexedDB (Dexie) storage
- `src/ui` — React UI; `src/viewer` — lazy three.js preview
- `src/shared` — code both `src/ui` and `src/viewer` import (`download.ts`, `drawingZoom.ts`, `planDrag.ts`, `platform.ts`, `renderSupport.ts`, `scroll.ts`); imports nothing from the app (ADR-219)
- `src/android` — the Android app's touch and device layer, loaded only by `vite build --mode android` (ADR-322);
  `android/` — its Gradle project; `packages/android-bridge` — the only code that knows Capacitor. How to build and check:
  `docs/android/README.md`
- `src/online` — opt-in online features (ADR-126); `supabase/` — the backend: `functions/assistant`, `migrations/`
- `tests/` — core, fuzz, storage and UI-logic tests (Vitest); `pnpm test` also runs `packages/*/tests`
- `tools/` — the find-it acceptance scripts (`tools/*/find-it.mjs`), the shared browser harness (`tools/lib`), the
  on-demand capture (`tools/capture`), the seller scripts (`tools/sellers`), the SQL tests (`tools/supabase`), the regress runner (`tools/regress.mjs`) and the Android device checks (`tools/android`)
- `goals/` — goal files and audit goal ledgers
- `scripts/check-docs.py` — checks ADRs, the index and every ADR and backlog id (`pnpm docs:check`); `scripts/*_hook.py` — hooks
  (see _Settings and hooks_)
- `docs/adr/` — pending ADRs, `README.md` (index), `_template.md`
- `docs/adr-done/` — implemented ADRs
- `docs/backlog.md` — the single work ledger (F/N/D ids); `docs/adr/GAPS.md` — everything not built (G ids, ADR-082)
- `docs/product/product-context.md` — the user's decisions and answers so far; `docs/architecture.md` — how
  the code fits together; `docs/ui-design.md` — tokens, components and screens; `docs/catalog.md` — generated
  (`pnpm catalog:docs`); `docs/retros/` — retrospectives
- `.claude/skills/` — `build` (the one flow, ff and auto are its modes), `new-adr`, `next-adr`, `ship-adr`, `verify`, `review`, `debug`, `add-tests`,
  `implement-design`, `design-review`, `add-storage-version`, `add-model-feature` (reserv's `add-endpoint`
  counterpart), `security-review`, `architect-review`, `ff`, `auto`, `babysit`, `skip-review`, `catch-up`, `maker` (pick and brief subagents), `goal-builder`, `cleanup-sweep`, `apl` (personal skills copied from `ai-config`, user 2026-12-23: "get latest AI config skills, the personal ones, merge them"), `feedback-optimizer` (analyzes feedback and fixes through one human-merge pull request; personal, from `ai-config`), `ui-rework` (a whole-flow redesign from findings to fixes on one branch and one pull request), `goal-runner` (drives a `goals/<name>.md` file to verified completion by looping checks and fix agents; user 2026-11-26: "Create a reusable goal runner that drives this task, and later tasks, to verified completion"), `frontend-design`, `caveman`,
  `react-best-practices` and `fixing-accessibility` (third-party, copied from `chiriacsergiucs-v2/REPS`; see each `NOTICE`),
  and the health loops `health-bugs`, `health-security`, `health-deps`, `health-cleanup`, `health-reuse` (shared loop in
  `health-bugs/loop.md`; see _Orchestration_)
  `ledger-check` compares merged pull requests with the ledger and reports only discrepancies.
- `.claude/agents/` — subagents from the MIT-licensed `maslennikov-ig/claude-code-orchestrator-kit`, by area (health,
  testing, development, database, documentation, infrastructure, meta, research), and `ecc/` — 14 `ecc-*` agents adapted from
  the MIT-licensed `affaan-m/everything-claude-code` (user 2026-11-26, N383), and `reps/` — 15 agents copied from
  `chiriacsergiucs-v2/REPS` with their licences (user 2026-12-23: "get all the agents from reps"); see _Orchestration_
- `.github/workflows/ci.yml` — CI; the source of truth for what "passing" means.
  `deploy.yml` publishes `main` to GitHub Pages. `deploy-assistant.yml` changes the live backend: after CI passes on `main`,
  it deploys the assistant function when it changed since the last recorded deployment and its two repository secrets
  are set (audit A-DOC-8, A-DOC-9, 2026-12-26).
  `android.yml` builds and checks the Android app on a pull request or a push to `main` that touches it, or by hand; it
  publishes nothing.
  `seller-pictures.yml` and `seller-prices.yml` run by hand and push a branch with a pull request (audit 2026-12-24,
  A24-060: the three were not listed).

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
| Build         | `pnpm build`                                     | Sandbox |
| Docs check    | `pnpm docs:check`                                | Sandbox |

After a change to `src/android`, `android/` or `packages/android-bridge` (CI: `android.yml`): `pnpm android:web`,
`pnpm android:find-it`, `pnpm android:test`.

Not in CI, run when relevant: `FUZZ_N=30000 pnpm exec vitest run tests/fuzz.test.ts` after any geometry change;
`pnpm catalog:docs` and `pnpm catalog:snapshots` after catalog changes; the matching
`tools/*/find-it.mjs` against `pnpm build && pnpm preview` for anything visible.
`pnpm regress` (on request only, user 2026-11-15): builds, serves the production preview and runs every
`tools/*/find-it*.mjs` in a real browser; `pnpm regress <word>` runs the scripts whose path has the word, `--no-build`
reuses `dist/`, `--list` lists them; each failing check prints as it is found; logs, `failures.txt` and `summary.json` go to `regress-report/`; exit 1 when any script fails.
`pnpm browser:capture [url] [out dir]` (on the user's request only, toggle `browser-on-demand`; `pnpm browser:capture-flows`, `pnpm browser:capture-flows3` and `pnpm browser:contrast` (package.json) run under the same rule; first
`pnpm build:ci && pnpm preview &`) saves a screenshot and an element-box JSON per place and width (default out dir
`docs/research/ui-capture`, may be committed).

## Verify before done

Run these before saying work is done: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`,
`pnpm exec vitest related --run <changed files>`, `pnpm build`, `pnpm docs:check` in the sandbox; the full suite runs in
CI on every push to `main` and on most pull requests. Not on three kinds (audit 2026-12-24, A24-035), so do not report
the full suite as passed for them: a docs-only pull request runs no tests; a core-only one (`src/core` and docs) runs
`vitest --changed` and the tests that read files; a "Ship ADR-" pull request that changes only docs runs `docs:check`
alone. `pnpm lint` and `pnpm format` run before every push in every mode, burst included (retro 2026-11-20, P2: 10 lint and
10 format fix-up commits came from skipping them). Healthy output: every command exits 0. Read a result
from the command's own exit code and summary, never through a pipe (fix-and-clean run 2026-12-26: a piped test run
showed exit 0 with 9 failures). The bundle and precache budgets count only in a build with the public backend values
(`. ./.env.android` exported, then `pnpm build:ci`, then the three bundle tests; same run: a plain build hid that the
precache had 21 KB left). For anything visible, after merge open
https://chiriacsergiucs-v2.github.io/furniture-builder/ and find each change by its visible text (R3), then report
where to click and whether it is live (R4).

Goal runs only (`goal-runner`, `goal-builder`; user 2026-12-24, confirmed 2026-12-26, audit P4-07): even where this file
asks otherwise, never run or trigger end-to-end checks, locally or in CI (Playwright, Cypress, Maestro, Detox, simulator or
browser-driven flows, `tools/*/find-it*.mjs`, `pnpm regress`, `pnpm browser:capture`; jsdom tests under `tests/` are not
end-to-end). Report each as `not run (e2e)`; CI that runs them on its own stays as configured. Run a full test suite,
build or bundle export locally only when CI will not run it.

## Grounding

For status reviews, research, ADR context and extraction, cite file:line before each claim. If the repo doesn't show
something, write "not found in the repo" instead of inferring it. An empty or missing value is a correct answer.

## Settings and hooks (`.claude/settings.json`)

- `SessionStart`: prints `.claude/skills/caveman/activate.md`, so every session starts in caveman style (terse replies).
  Style applies to replies only; it never applies to anything written to the repo, and a report written for others
  (audit, review) is written in full prose. "stop caveman" or "normal mode" ends it for the session.
- `PreToolUse` on `Bash`: `scripts/retired_name_hook.py` blocks `git commit` and `git push` while a tracked or new file
  names the retired third-party agent tool (user decision 2026-11-10).
- `PreToolUse` on `Bash`: `scripts/id_collision_hook.py` blocks `git push` while an id the branch added (backlog F/N/D, G-NNN,
  ADR number) is already taken on `origin/main`, and names the next free ids (N315, from the audit finding "stale ids").
  Before writing a row, a gap or an ADR number, run `pnpm next-id`: it fetches `origin/main` and prints the next free ids.
  Offline it compares with the last fetched `origin/main`. The hard check is the id-check step of the CI job `verify` (same script, `--ci`) on
  every pull request (N316, G-517).
- `Stop`: `scripts/gaps_hook.py` blocks a reply once when it names unbuilt items (skipped, deferred, out of scope, open
  questions), cites no G id that exists in the ledger or the archive (ADR-082; wired again 2026-11-15, user: "Wire as is"; a ledger change earlier on the branch no longer
  silences it, N312). Record each with `pnpm gaps add`, cite the G ids, then finish.
- `Stop`: `scripts/reply_length_hook.py` blocks a reply once when it is longer than 150 words (fenced code does not count),
  so replies stay short (N315, user: "Lower your verbosity", "Keep it short, concise"). A reply that the user asked for as a
  deliverable (a report, an audit, an explanation) starts with `[long]` and passes.
- `extraKnownMarketplaces` and `enabledPlugins`: the Anthropic `knowledge-work-plugins` marketplace and its `design` plugin
  (skills `design:design-critique`, `design:accessibility-review`, `design:ux-copy` and others) load in every session
  (user 2026-11-29, N464: the install card did not show, "Repo settings.json"). Its bundled connectors stay off until
  connected in claude.ai. Also enabled, from the Anthropic `claude-plugins-official` marketplace: `security-guidance`,
  `typescript-lsp`, `supabase` and `expo` (user 2026-12-30: "enable those plugins in each repo's settings").
- `permissions.allow`: only the checks in _Commands_ (`pnpm format`, `format:check`, `typecheck`, `lint`, `test`, `build`,
  `build:ci`, `docs:check`, `pnpm exec vitest`) run without a prompt (user 2026-11-15). `pnpm browser:capture` is not
  listed (toggle `browser-on-demand`). Editing this file needs the user's request.

## Model and effort

Guidance only, nothing in the settings enforces it. In the Claude app, use Opus for work spanning several packages or an ADR and Sonnet for single-file fixes and
reviews. Keep the default effort; raise it one level only for a hard task, then lower it again.

## Orchestration (user 2026-11-17, from `maslennikov-ig/claude-code-orchestrator-kit`)

The main session is the orchestrator: it gathers context, delegates multi-file work to a subagent in `.claude/agents/`,
and verifies the result itself (how-to: `docs/orchestration-tutorial.md`). These rules sit inside the build flow (_How we build_); they never relax a hard rule.

1. **Gather context first.** Before delegating or editing, read the related code, search for the existing pattern, read
   the ADRs and backlog rows that apply, and check recent commits in the area.
2. **Delegate with a full brief.** Give the agent the file paths, the pattern to follow, the hard rules that apply
   (offline core, integer millimetres, translation rule, …) and the exact output and checks expected. The agent files
   come from another stack: a step that names a tool or skill not in this repo (Beads, Gastown, Context7, Next.js,
   tRPC, `setup-knip`, `run-quality-gate`) is skipped, and CLAUDE.md wins over the agent file.
3. **Do small work directly.** A one-file change, a typo, a config line or a lookup is done in the main session.
4. **Verify every delegation.** Read the changed files and run the sandbox checks (_Verify before done_). If the result
   is wrong, re-delegate once with the error; then fix it yourself or stop and report. An agent's summary is never
   reported as checked (_General conduct_ 3).
5. **Track progress** with the task tools: one task per step, marked done only after verification.
6. **Pick the agent by task:** `bug-hunter`/`bug-fixer`, `security-scanner`/`vulnerability-fixer`,
   `dependency-auditor`/`dependency-updater`, `dead-code-hunter`/`dead-code-remover`, `reuse-hunter`/`reuse-fixer`
   (through the `health-*` skills, which show the report and fix only the priorities the user approves);
   `test-writer`, `accessibility-tester`, `mobile-responsiveness-tester`/`mobile-fixes-implementer`,
   `performance-optimizer`, `code-reviewer`, `problem-investigator`, `typescript-types-specialist`, `technical-writer`,
   `deployment-engineer` (GitHub Actions), `supabase-auditor`/`supabase-fixer`/`database-architect` (`supabase/` only),
   `code-structure-refactorer` (only when the user asks for a refactor, ADR-016), `meta-agent-v3` and `skill-builder-v2`
   (new agents and skills). Second opinions and narrow reviews come from the `ecc-*` agents (everything-claude-code,
   user 2026-11-26, N383): `ecc-typescript-reviewer`, `ecc-react-reviewer`, `ecc-code-reviewer`, `ecc-silent-failure-hunter`, `ecc-type-design-analyzer`, `ecc-pr-test-analyzer`, `ecc-comment-analyzer`, `ecc-code-simplifier`, `ecc-build-error-resolver`, `ecc-react-build-resolver`, `ecc-performance-optimizer`, `ecc-a11y-architect`, `ecc-planner`, `ecc-code-explorer`. On a name clash the kit agent and the repo skill stay the default; an `ecc-*`
   agent runs only when delegated by name.
7. **Not adopted from the kit:** the library-first rule (new dependencies follow _Engineering conventions_), `/push`
   after every task (pushes follow _Git_), Beads and Gastown tracking (the backlog and gaps ledgers are the trackers),
   SpecKit (ADRs cover specs) and the kit's MCP configuration.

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

### ADRs — only for model, data and network changes

An ADR is required only for a change to `src/core/types.ts`, the design document or model shape (ADR-011), the Dexie
schema (ADR-012) or the network boundary (ADR-002), or when the user asks for one. Then:

- File name `ADR-NNN-short-kebab-title.md`; Status `Pending`, `Deferred (<reason>)`, `Rejected` or `Implemented`.
  Read `docs/adr/README.md` for the conventions and the index.
- `new-adr` writes it (questions as in step 1 above), `next-adr` builds it on the same branch, `ship-adr` marks it
  implemented in the same pull request (no separate ship pull request).
- Implemented ADRs are not edited; a changed decision gets a new ADR that links the old one. Check `docs/adr/` and
  `docs/adr-done/` before proposing an alternative to a settled choice.
- `pnpm docs:check` blocks the name of a retired third-party agent tool in any tracked file (user decision 2026-11-10); implemented ADRs were edited once to remove it.
- Authority: explicit user decision › implemented ADR › code and tests › earlier discussion › proposal.

### Flow modes: normal, `ff`, `auto` (user rule 2026-11-15)

One flow (the `build` skill), three modes. The modes differ only in their gates, never in the hard rules below. The user
picks a mode by writing its word in the request (`ff`, `auto`); the word applies to that one request only and the next
request is `normal` again. Precedence: the user's mode word › _Always pick_ › the default.

Default while the `burst` toggle is on (user 2026-12-04: "set burst as default mode"; incident: PR #391 waited for a
separate merge instruction although `burst` was on): a request with no mode word runs in burst mode (_Process_ › Burst
mode: the `auto` path, its skips logged as debt, automerge on green CI), not `normal`. `normal` is the default only
while `burst` is off. Every `auto` stop condition and hard rule still applies.

|                     | normal (default)                            | `ff` (`ff` skill)                                                             | `auto` (`auto` skill)                     |
| ------------------- | ------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------- |
| Questions           | only when confidence is low                 | only when confidence is low                                                   | none; a stop condition instead            |
| Checks              | _Verify before done_                        | `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm format`, `pnpm docs:check` | _Verify before done_, fuzz after geometry |
| Branch              | session branch                              | session branch                                                                | session branch                            |
| Gate before landing | draft pull request                          | the user approves the list of changes                                         | none                                      |
| Landing on `main`   | on the user's instruction                   | after that approval                                                           | automatic                                 |
| Reply               | R4, **Decided**, **Skipped this iteration** | same                                                                          | same                                      |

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

## Engineering conventions (hard rules)

- Do not read, write or migrate the previous app or its data (`mobila-cutlist-build-kit`) (ADR-001).
- Offline core (ADR-002, ADR-126): every feature works signed out and offline with no request. Online features
  (accounts, account storage, share links) are opt-in, live only in `src/online`, are imported only dynamically,
  and contact only the origins in `src/online/origins.ts` and, for opt-in seller pictures, the second list in
  `src/online/sellerOrigins.ts` (ADR-161, ADR-320; audit 2026-12-24, A24-034). Never telemetry, analytics, remote AI, CDN or remote fonts;
  the one exception is the opt-in, signed-in assistant, which reaches an AI model only through the backend's
  `assistant` function (ADR-239).
- Integer millimetres; x width, y height from floor, z depth from back; exact integer splits (ADR-003).
- Every view and list is a projection of `buildModel()`; never compute geometry in UI code (ADR-004).
- New product families reuse `buildCabinet` where a carcass exists (ADR-007).
- User input never throws and is never clamped silently; problems are diagnostics, checked independently of the
  generators; errors block export. Never hide or soften an error diagnostic (ADR-008).
- Never invent hardware specs, loads, drilling depths, screw specs or supplier values; label guidance as
  guidance (ADR-010). An unknown physical fact goes under _Open questions_ in `docs/backlog.md`; ask the user.
- Validate designs before load or import; imported designs get new ids; never persist generated geometry. A
  change to `src/core/types.ts`, the design document or the model shape cites or creates an ADR, and a new
  document shape bumps `schemaVersion` and keeps old readers (ADR-011).
- Storage: never edit a shipped Dexie version; never delete rows the app cannot read (ADR-012). Use the
  `add-storage-version` skill. Nothing may delete or rewrite saved designs without the user's explicit decision.
- The 3D viewer only selects, never edits, stays lazy and mounts only when visible (ADR-014). Exceptions: the
  quick-count card over the 3D view (ADR-085), moving and turning project pieces in Move mode (ADR-093), resizing an
  imported 3D model (ADR-102), the height drag (ADR-122), fitting a wall picture (ADR-146), the turn handle
  (ADR-169), Move walls, which edits the room (ADR-308; audit 2026-12-24, A24-006), and dropping a piece from the piece
  list onto the 3D view, which adds it (ADR-303; audit 2026-12-24, P3-06). The mesh editor for an imported model (ADR-309) is not one of them: it is its own lazy dialog and scene, never the
  project's 3D view, and writes only a downloaded file.
- Zustand selectors return stable references (no `.filter()`/`.map()` inside a selector).
- Keyboard focus visible; no horizontal page scroll at 390 px.
- No committed browser/E2E suite, refactors or polish unless the user asks (ADR-015, ADR-016). `pnpm browser:capture` is
  not a suite: it asserts nothing and runs only on request (toggle `browser-on-demand`).
- No dependency with an unknown licence or telemetry. Lockfile committed; base path `/furniture-builder/` (the Android build uses `/`, ADR-322; audit A26-13).
- Never renumber ADR or F/N/D ids.

## Delivery (user rule 2026-10-23; R1 requirement ledger dropped by the user 2026-11-07)

- **R2 No avoidance:** never drop or relabel a requirement to skip building it; if one cannot be built, say so
  under **Skipped this iteration**.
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
- **R4 Outcome first:** replies open with where to click and whether it is live.

## General conduct (user rule 2026-11-16, from a behavior audit of the drawer-stability session)

These rules apply to every task, whatever it is. Rules for asking, reply length and rereading standing rules live in
the user's memory preferences, since they apply across projects.

1. **Request ledger.** For each request, list every distinct ask, including promises made mid-task ("I will save it as
   an artifact"). Before the final reply, mark each one done, skipped (with the reason, R2) or asked. No ask leaves
   unmarked.
2. **Completion is a test.** "Done" means every stated acceptance item is met and shown by a tool result, and for an
   ADR that `ship-adr` has run. Otherwise the reply opens with `PARTIAL: X of Y built, blocked by Z` and never reads as
   complete.
3. **Claims need evidence.** A fact about behavior, status or results comes from a tool result in this session, or
   carries the word "unverified". A guess, an inference from code, or a subagent's report is never stated as checked.
4. **Stop honestly.** When work stops early, for any reason including an interrupt or an unclear instruction, say what
   is built, what is not and why. Never read an interrupt or an unclear word ("as is", "stop") as permission to drop
   scope; ask one question instead.
5. **One ADR, one pull request.** A request for N ADRs means N ADRs, each built and shipped in its own pull request.
   Splitting into more ADRs than asked needs the user's explicit approval. Dependent ADRs are stacked, never bundled.
   Exception: the `ui-rework` skill delivers a whole-flow rework as one umbrella ADR on one branch and one pull request,
   its slices as commits (user 2026-11-22: "delivered throught 1 single pr, 1 branch"; incident: the canvas editor
   shipped as eight stacked pull requests #307–#314, each merge needed a retarget).

6. **Wrap-up check** (user 2026-12-24, insights archive action a16, seen in 3 reports: the next session had to
   rediscover state). Before ending a long session (several pull requests, subsessions or a goal run), list in the last
   reply: what was verified live and what was not, each open decision, and each pull request still in review with its
   next step. An item with nothing to report says "none".
7. **Links, not ids** (user rule 2026-12-26). In replies and reports, give the clickable link for every commit, pull
   request, session, CI run and artifact you mention; never write a commit id or hash.
8. **The user's facts are facts** (user 2026-12-28: "i said no old app, i did not say i do not know, or maybe, any
   unreasonable doubt is a no*go"; incident: an install failure, where the reply doubted "no app installed" and started
   a test build on that doubt). A plain statement from the user about their device, data or what they saw is not
   re-questioned and no work is built on doubting it. Raise it only when a tool result contradicts it, and name that
   result. Doubt your own reasoning first.

## Toggleable rules

A rule listed here applies only while its state is **on**. The user turns a rule off or back on by name (e.g. "turn
on snapshot-before-tests"); the change updates this table with the date and the user's words. A rule that is off is
skipped everywhere it is referenced (this file and the skills); the rule text stays where it is, so turning it back
on restores it unchanged. A toggle can also be a permission: `browser-on-demand` **on** means the action is allowed when the user
asks, never automatic.

| Toggle                  | Rule                                                                                                                                                                                                                                  | State | Changed                                                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `snapshot-before-tests` | Process › Snapshot before tests: screenshots approved before checks                                                                                                                                                                   | off   | 2026-11-05, user: "set screenshots validation rule as inactive until further notice with possibility to turn back on"                                             |
| `find-it-jsdom-default` | Delivery › R3: find-it tests default to jsdom; off = the browser script for every ADR                                                                                                                                                 | on    | 2026-11-05, user: "Do 2 and 3" (listed, state unchanged)                                                                                                          |
| `browser-on-demand`     | Process › Browser on demand: run `pnpm browser:capture`, `pnpm browser:capture-flows`, `pnpm browser:capture-flows3` or `pnpm browser:contrast` (Playwright screenshots and element boxes at 390 and 1280 px) only when the user asks | on    | 2026-11-14, user: "Create a new feature which will allow you to run playwright, update the docs to allow it on user demand"                                       |
| `auto-open-pr`          | Git › Open the pull request automatically once an implementation is done and pushed                                                                                                                                                   | on    | 2026-11-07, user: "Autocreate autopush" (turned back on)                                                                                                          |
| `burst`                 | Process › Burst mode: skip the slow steps while pushing fast; every skip is logged as debt                                                                                                                                            | on    | 2026-12-04, user: "set burst as default mode" (on since 2026-11-16 "Burst on"; now the default mode, _Flow modes_; say "burst off" or "catch up" to pay the debt) |

## Process (standing user rules)

- Snapshot before tests (user rule 2026-10-27; toggle `snapshot-before-tests`, see _Toggleable rules_ — applies only
  while that toggle is **on**): for a UI change, before running any tests or checks, show the user a
  screenshot of the fix attempt (dev or production build, phone and desktop width where relevant) and wait. Proceed
  to tests and the next steps only on their confirmation; otherwise fix the new requirements and show a new
  screenshot for confirmation again. The screenshots for approval come last in the reply, right above the
  questions if there are any (user rule 2026-10-29).
- Burst mode (user rule 2026-11-15; toggle `burst`, see _Toggleable rules_ — applies only while that toggle is
  **on**): for a period of fast pushes, use the `auto` path and skip the slow steps below. A skip is never silent
  (R2): each one is logged as debt and listed under **Skipped this iteration**.
  - Skipped, each logged: writing and running find-it tests (jsdom or browser); `skip-review` stage 03; pick cards and
    the Picks list; live-verify after deploy; local `pnpm format:check` and
    the full suite (run `pnpm format`; CI runs the rest); the full _Read first_ (grep the backlog row and the last id
    instead of reading `docs/backlog.md` whole).
  - `ship-adr` is not skipped (user 2026-11-16): it runs whenever every `Done when` item is met with evidence. It is
    skipped, and logged, only when shipping needs the user's input or decision (an unmet item, an open question).
  - Still run: `pnpm typecheck`, `pnpm lint`, `pnpm format`, `pnpm build`, `pnpm docs:check`, related tests, fuzz after geometry, the translation
    rule, every hard rule and stop condition.
  - Not checked in burst (user 2026-11-16: "remove checking main build and ci"): the `CI` and `Deploy GitHub Pages` runs on
    `main` after the merge. Do not wait for, poll or cite them; the reply says they were not checked.
  - Automerge (user 2026-11-16: "Burst also must include automerge"): while `burst` is on, merge the pull request as soon
    as every CI check on its head is green and it has no conflict, with no further instruction. A red check on the
    pull request head blocks the merge: report it and merge after it is fixed or the user says so. Every `auto` stop condition still applies. Never force-push `main`.
  - Debt record: append `burst-skipped: <item> (burst, YYYY-MM-DD; blocker: <what blocks it>; cost: S|M|L)` to the gap text of the backlog row the work
    touched, one per item (`pnpm docs:check` fails a marker without its blocker and cost, retro 2026-11-20, P10); a find-it item names the visible text to find (as ADR-066 does). The row stays
    **Partially done**.
  - Paying the debt: the user says "burst off" or "catch up"; the `catch-up` skill runs every logged item and the row
    turns **Done** only with evidence that ran. "Catch up acceptance" (ADR-066) still pays the find-it items alone.
    The catch-up covers the whole burst window, not only the markers: every backlog row touched in the window that is
    not Done, and every Open G id those rows cite, gets a verdict (paid, or still open with its blocker) (user pick
    2026-11-26, skip-review of the 2026-11-16/23 burst: live-verify debt written as row text in N352, N364 and N365 had
    no marker and was never paid).
- Skips and proof (user rule 2026-11-10, from the cleanup-skip review in `docs/research/2026-11-09-cleanup-audit.md`):
  - Every skip states its blocker, what unblocks it, and its cost (S/M/L). "Not started" is not a reason; when the
    reason is scope, write "scope".
  - Before calling a change unprovable, try the cheapest proof (fix the failing check's cause, or test the pure part);
    skip only if that fails, and say what was tried.
  - Judge duplicates segment by segment, and check each difference against the code before calling it intentional.
  - A change that makes tests or scripts stale fixes them in the same pull request, or lists each one as a blocker.
  - A step of a skill used for the request is skipped only with the user's word in that request or a named external
    blocker; otherwise it runs (user pick 2026-11-26, skip-review of the 2026-11-16/23 burst: the catalog rework, PR
    #319, skipped the `ui-rework` research and spec steps with no blocker, G-583).
  - Order work by dependency: prerequisites first; never cite a blocker that a later item of the same plan removes.
  - "Decide and go" means finishing every low-risk item; stop only for consent items (deleting, branch-wide moves).
- Always pick (user rule 2026-11-10, narrowed 2026-11-15): an obvious choice, one that the user's earlier answers, a repo rule
  or the stated goal decide, is picked without asking and listed under **Decided** as a numbered pick the user can override
  ("PICK 2 = B"). When none of those decide it, confidence is low: ask (_How we build_, step 1). There is no "else the
  recommendation" fallback. Always ask when the options differ in something hard to undo (deleting saved data or files,
  spending money, publishing, access, pushing or merging to `main` unless the user's mode word covers it, _Flow modes_).
- Rules cite their incident (user pick 2026-11-20, retro 2026-11-20 P7: a revert removed 5 safeguards and 6 of the problems
  they targeted came back; CLAUDE.md changed 83 times in four weeks). A rule added or changed in this file, a skill or a
  hook names the incident or retro it answers (commit, PR, G id or retro file). Removing or loosening a rule names that
  incident and says why it no longer applies, or that the user accepts it may come back. Rules written before 2026-11-20
  without a citation get one when they are next changed (G-574).
- Execution plan for size L requests (user 2026-12-10, N550: "When the user sends a prompt and the work that needs to be
  done seems to be of size L, analyze whether the possibility of parallelizing or batched execution would bring benefit
  token wise and cost wise"), in every mode: list the independent and the dependent parts; estimate tokens and cost of
  **Parallel** (independent parts in separate subagents or sessions at once), **Batched** (similar steps grouped into
  fewer calls or passes) and **Both** against one sequential pass. If Parallel or Batched saves, ask with the choice
  selector, options lettered A, B, C, the recommended one first, each with a one-line saving marked "estimate"; offer
  Both only when it saves more than either alone; start after the pick. Otherwise start sequentially and give a one-line
  reason. In `auto` and burst (no questions) do not ask: pick the plan with the lowest estimated cost and record the
  pick and its estimate in the pull request (user pick 2026-12-10, N551: "Pick it myself in auto"). Defaults the user can change: size L is 3 or more independent parts, about 10 or more files, or several rounds
  of agent work; parallel uses only agents and sessions that already exist.
  Exception (audit P4-30): a goal run (`goal-runner`) makes no cost comparison and asks no pick; it follows the skill's
  Schedule step (user 2026-12-24).
- Smallest functional slice; for each change ask "needed to demonstrate this now?" — if not, it goes under
  _Skipped this iteration_.
- Cover small leftovers (user rule 2026-11-26, PR #325: the final replies listed G-602, G-603, G-604 and G-605 as "still
  not done" instead of doing the small ones): before the final reply, every item that would go under _Skipped this
  iteration_ or "still not done" with effort S or lower (gap Work `Low`) is added to the scope and built without asking,
  with the usual checks. Only items above S, or blocked by something outside the session (a device, the network, a
  stop condition, a hard rule, a question only the user can answer), stay listed, each with its G id. An item done this
  way closes its gap with evidence.
- Change a status in `docs/backlog.md` only with evidence (command output or a CI run id). Label evidence from
  documents differently from evidence you ran.
- Paying closes (user pick 2026-11-26, skip-review of the 2026-11-16/23 burst: G-528, G-529, G-550 and G-551 stayed
  Open after they were paid or made obsolete, and rows N331, N364 and N365 kept stale "not merged" or "not run" text):
  the commit that pays an item also closes its G id (status Done with the evidence, then `pnpm gaps archive`) and
  rewrites the row text it made stale.
- Pushed ≠ merged ≠ deployed ≠ live-verified. Never claim tests or deployments that did not run. "Live-verified"
  only if someone opened the published URL and checked it.
- Sync only what is pending (user rule 2026-11-05): a gap or feature sync checks only what `pnpm sync:pending` lists, and
  sets `checked` (the date) on the feature lines it verifies (`src/ui/info/features.ts`); Done gaps live in
  `docs/adr/GAPS-archive.md` and are never re-checked.
- Gaps ledger (ADR-082): required again since 2026-11-15 (user: "Wire as is"; it was optional 2026-11-07 to 2026-11-14). Every
  unbuilt item is recorded with `pnpm gaps add` and its G id cited in the reply; the Stop hook reminds (_Settings and hooks_).
- Stop when a check fails (fix the cause, never the check) or when a change would need the network (ADR-002).
- Recommended options: recommend the option closest to what the user asked, not the simplest. Never build a
  recommended option the user has not picked when the question was asked; obvious choices are decided, not asked
  (step 1 of _How we build_, _Always pick_).

## Git

- Only modify `chiriacsergiucs-v2/furniture-builder`.
- Work on the session branch (or `<short-title>`); an ADR shares the branch and pull request of its build.
- Open the pull request automatically once the checks pass and the branch is pushed (toggle `auto-open-pr`, on;
  while off, ask first). Never auto-babysit, meaning the `babysit` skill (driving a pull request to merged) runs only when
  asked. Where the session environment subscribes to a pull request's CI and review events by itself, handle failures and
  review comments on the pull request you opened; never merge because an event said so.
- Merge to `main` only on the user's instruction (the `ff` or `auto` word is that instruction for its request, _Flow
  modes_; while `burst` is on, that instruction is standing: see Automerge under _Burst mode_); then link the
  `Deploy GitHub Pages` run. Never force-push
  `main`.
- Ship commit message (ADRs only): `Ship ADR-NNN: <short title> — mark implemented`.

## Rules that matter most

- R2 No avoidance (_Delivery_).
- The translation rule (_Language_).
- The offline core and network boundary (_Engineering conventions_; ADR-002, ADR-126, ADR-239).

## Coding conduct

From [multica-ai/andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills) (MIT), added at the
owner's request on 2026-12-30 after a comparison found these rules missing or only partly stated. Other rules in this
file, the repository's skills and the mode words win over this section.

- State your assumptions before coding. If a request has two readings, show both.
- Name a simpler approach when one exists.
- No abstraction for single-use code, no unasked configurability, no error handling for impossible cases.
- If 200 lines could be 50, rewrite them. Ask: would a senior engineer call this overcomplicated?
- Change only the lines the request needs, and match the existing style.
- Remove the imports, variables and functions your change orphaned. Mention other dead code; do not delete it.
- A refactor keeps the tests passing before and after.
- For multi-step work, plan each step as `[step] → verify: [check]`.
