# Repository layout

Moved from `CLAUDE.md`. Section names in _italics_ are headings there or in the pages of [the wiki index](INDEX.md).

- `packages/core/src` (`@furniture-builder/core`, ADR-326) — pure TypeScript model: geometry, generators, checks, cut
  list, the cut-list bridge to nesting (`nesting/`), projects, Romanian output, Fusion export, the design document.
  Imports nothing from React, three or Dexie; shared by the web and the native app.
- `apps/mobile` — the native app (ADR-326), built with Expo; it reaches shared code only through the workspace packages
  and makes no request
- `packages/<name>` — workspace packages `@furniture-builder/<name>` (ADR-279): private, consumed as TypeScript
  source through their `exports`, each with its own `tests/`, `test` and `typecheck` scripts. A package imports
  only its own files and the packages its `package.json` declares; nobody imports a package's files
  (`tests/core-boundary.test.ts`, `pnpm lint`). Today: `android-bridge`, `core`, `i18n` (the bottom package: `t`, `tr`, `pt` and the text tables, ADR-280) and `nesting` (the sheet
  placer, validator and worker).
- `src/store` — Zustand store: design, derived model, selection, undo/redo
- `src/persist` — IndexedDB (Dexie) storage
- `src/ui` — React UI; `src/viewer` — lazy three.js preview
- `src/shared` — code more than one app layer imports (`download.ts`, `planDrag.ts`, `platform.ts`, `renderSupport.ts`, `scroll.ts`); imports nothing from the app (ADR-219)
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
  counterpart), `security-review`, `architect-review`, `ff`, `auto`, `babysit`, `skip-review`, `catch-up`, `maker` (pick and brief subagents), `maker-counter` (checks the picks and suggests a better agent; `maker` runs it), `goal-builder`, `cleanup-sweep`, `apl` (personal skills copied from `ai-config`, user 2026-12-23: "get latest AI config skills, the personal ones, merge them"), `feedback-optimizer` (analyzes feedback and fixes through one human-merge pull request; personal, from `ai-config`), `ui-rework` (a whole-flow redesign from findings to fixes on one branch and one pull request), `goal-runner` (drives a `goals/<name>.md` file to verified completion by looping checks and fix agents; user 2026-11-26: "Create a reusable goal runner that drives this task, and later tasks, to verified completion"), `frontend-design`, `caveman`,
  `react-best-practices` and `fixing-accessibility` (third-party, copied from `chiriacsergiucs-v2/REPS`; see each `NOTICE`),
  and the health loops `health-bugs`, `health-security`, `health-deps`, `health-cleanup`, `health-reuse` (shared loop in
  `health-bugs/loop.md`; see _Orchestration_)
  `ledger-check` compares merged pull requests with the ledger and reports only discrepancies.
  Also `break-ui`, `composition-patterns`, `emil-design-eng`, `expo-animation`, `expo-design-system`,
  `expo-native-ui`, `fixing-motion-performance`, `improve-animations`, `kb-mobile-accessibility`, `mobile-native`,
  `react-native-skills`, `supabase`, `supabase-postgres-best-practices` and `web-design-guidelines`.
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
  `native.yml` builds the native app and runs it on an emulator, only by hand (ADR-326); it publishes nothing.
  `seller-pictures.yml` and `seller-prices.yml` run by hand and push a branch with a pull request (audit 2026-12-24,
  A24-060: the three were not listed).
