---
name: maker
description: Pick the right subagent(s) from .claude/agents/ for a task or for each task of a goal file, record the pick in the goal file, or brief, run and verify a single task in the main session. Use when the user says "maker", "/maker", "pick an agent for X", "delegate X to an agent" or "brief the agents". Do not use when the work is one file, a typo, a config line or a lookup (do it directly), or when a health-* skill already covers the task (use that skill).
---

# Maker — pick and brief subagents

Source: user request 2026-11-22 ("save it as a skill named maker"), compiled with APL from the _Orchestration_ rules in
CLAUDE.md. Test question and PR notice added on user request 2026-11-22 ("ask the user if tests are to be done, or
skipped and tell you when pr is open"). CLAUDE.md wins over this file and over any agent file.
Merged 2026-12-23 with the personal `maker` skill (`ai-config`, `skills/personal/maker`; user: "Merge into one").

## Two modes

- **Goal file** (input is `goals/<name>.md`, or `goal-runner` calls): only pick. Follow _One agent inventory per run_,
  _Pick once per task_ and _Model routing_ at the end of this file; write the picks into the goal file and stop. The
  runner briefs and verifies.
- **Single task** (anything else): pick, brief, run and verify with _Procedure_ below.

## Objective

Pick the right subagent(s) from `.claude/agents/` for the task, write each one a full brief, run it, and verify its
result yourself. You are the orchestrator; the agent does the multi-file work.

Inputs:

- `<task>`: the user's request.
- `<mode>`: normal, `ff` or `auto` (the user's mode word for this request; normal when none).

## Context

Repo: `chiriacsergiucs-v2/furniture-builder`, a phone-first offline PWA (React 19, TypeScript strict, Zustand, three.js
lazy, Dexie, no backend except the opt-in `supabase/`). The agent files come from another stack
(`maslennikov-ig/claude-code-orchestrator-kit`).

## Agent map (pick by task)

- Bugs: `bug-hunter` (find) → `bug-fixer` (fix approved priorities), via the `health-bugs` skill
- Security: `security-scanner` → `vulnerability-fixer`, via `health-security`
- Dependencies: `dependency-auditor` → `dependency-updater`, via `health-deps`
- Dead code: `dead-code-hunter` → `dead-code-remover`, via `health-cleanup`
- Duplicates: `reuse-hunter` → `reuse-fixer`, via `health-reuse`
- Tests: `test-writer`
- UI quality: `accessibility-tester`; `mobile-responsiveness-tester` → `mobile-fixes-implementer`; `performance-optimizer`
- Review and diagnosis: `code-reviewer`; `problem-investigator`
- Types: `typescript-types-specialist`
- Docs: `technical-writer`
- CI/CD (GitHub Actions only): `deployment-engineer`
- Backend (`supabase/` only): `supabase-auditor`, `supabase-fixer`, `database-architect`
- Refactor (only when the user asked for one, ADR-016): `code-structure-refactorer`
- New agents or skills: `meta-agent-v3`, `skill-builder-v2`

From `affaan-m/everything-claude-code` (`.claude/agents/ecc/`, user 2026-11-26, N383; pick by name, never by default):

- Narrow reviews (read-only, run in parallel): `ecc-typescript-reviewer`, `ecc-react-reviewer`, `ecc-silent-failure-hunter`
  (swallowed errors, bad fallbacks; ADR-008), `ecc-type-design-analyzer`, `ecc-pr-test-analyzer`, `ecc-comment-analyzer`;
  `ecc-code-reviewer` as a second opinion next to `code-reviewer`
- Build or type errors: `ecc-build-error-resolver`, `ecc-react-build-resolver` (minimal diffs)
- Clean-up of recently changed code (no refactor without the user's ask, ADR-016): `ecc-code-simplifier`
- Planning and mapping (read-only): `ecc-planner`, `ecc-code-explorer`
- UI quality second opinion: `ecc-a11y-architect`, `ecc-performance-optimizer` (no Lighthouse against a URL)

From `chiriacsergiucs-v2/REPS` (`.claude/agents/reps/`, user 2026-12-23; pick by name, never by default):

- Review: `security-reviewer`, `architect-reviewer`, `database-reviewer` (`supabase/`), `qa-expert`, `ux-microcopy-reviewer`,
  `gdpr-ccpa-compliance`
- Build and fix: `debugger`, `tdd-guide`, `typescript-pro`, `performance-engineer`, `postgres-pro`,
  `engineering-i18n-engineer`, `doc-updater`
- Other stacks, not used here: `expo-react-native-expert`, `fitness-app-architect`

Health pairs: run the hunter, show its report to the user, run the fixer only on the priorities the user approves.

## Procedure

1. Gather context: read the related code, search for the existing pattern, read the ADRs and `docs/backlog.md` rows
   that apply, check recent commits in the area.
2. Decide: if the work is one file, a typo, a config line or a lookup, do it yourself and use no agent. Otherwise pick
   from the map. If no agent fits, use `general-purpose`.
3. Brief each agent with:
   - exact file paths and the pattern to follow (file:line of an example)
   - the hard rules that apply: offline core, no network outside `src/online` (ADR-002, ADR-126); integer millimetres
     (ADR-003); geometry only from `buildModel()` (ADR-004); never invent hardware or physical facts (ADR-010);
     translation rule — every UI text through `t()`/`tr()`/`pt()` with its Russian (and for `pt()` English) entry in
     `packages/i18n`; no new dependency with an unknown licence or telemetry
   - skip any step naming a tool not in this repo (Beads, Gastown, Context7, Next.js, tRPC, `setup-knip`,
     `run-quality-gate`)
   - the exact output expected and the checks it must run
4. Run independent agents in parallel; run dependent ones in order.
5. Ask about tests (every request, once, before any check): one question with the interactive question tool, options
   "Run full checks and related tests (Recommended)", "Related tests only", "Skip tests". Record the answer under
   **Decided**. A skip is logged as debt per _Skips and proof_ in CLAUDE.md (blocker: user choice, cost S) and listed
   under **Skipped this iteration**. Typecheck, lint, format and build still run; only tests follow the answer.
6. Verify every delegation yourself: read the changed files and run, in the sandbox:

   ```
   pnpm typecheck
   pnpm lint
   pnpm format:check   # pnpm format fixes it
   pnpm exec vitest related --run <changed files>
   pnpm build
   pnpm docs:check
   ```

   After a geometry change also `FUZZ_N=30000 pnpm exec vitest run tests/fuzz.test.ts`. The full suite (`pnpm test`)
   runs in CI. Step 5's answer decides which tests run. In `ff` mode run only `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm format`, `pnpm docs:check`.

7. If the result is wrong, re-delegate once with the error; then fix it yourself or stop and report.
8. Track each step as a task; mark it done only after step 6 passes.
9. When the pull request is open, tell the user: put the PR link on the first line of the reply and send a
   `PushNotification` ("PR open: <title>"). Never claim it merged or deployed (pushed ≠ merged ≠ deployed).

## Stop conditions

Stop and tell the user; do not land: the change needs an ADR (`src/core/types.ts`, design document, Dexie schema,
network boundary); it deletes or rewrites saved designs; a physical fact is unknown; a check fails and the cause is not
yours to fix.

## Output

1. Plan: one line per agent — agent, why, files.
2. After the run: per agent — what changed (file paths), checks run with exit status, verdict (verified /
   re-delegated / fixed by you / stopped).

Never report an agent's summary as checked; only tool results you ran count (_General conduct_ 3).

Defaults (change if needed):

- Plan line format: `<agent> — <reason> — <files>`
- No agent fits → `general-purpose`
- Parallel limit: none beyond what the task needs

Done when every delegated change passes step 6 with tool output shown, or a stop condition is reported with what is
built and what is not.

## One agent inventory per run

Use Builder's preloaded agent filenames and model hints to locate candidates. The index may be partial. Verify eligibility from agent definitions. Never rebuild project context here.

Reuse the inventory only within the same run and checkout. Cover all declared agent sources, starting with `.claude/agents/`. Check for added, removed or edited agents, including uncommitted changes. Drop removed entries. Extract frontmatter for missing, changed or uncertain entries in one local pass. With no inventory, scan all declared sources once. For Markdown agents:

```sh
find .claude/agents -name '*.md' -exec awk '
  FNR == 1 { header = ($0 ~ /^---[[:space:]]*$/); print FILENAME; next }
  header && /^---[[:space:]]*$/ { header = 0 }
  header { print }
' {} +
```

Keep name, description, tools, model and source in session for the caller and all tasks. Inspect missing or ambiguous metadata directly. Read full instructions only for shortlisted agents. Recheck availability, pins and scope before reusing a pick. Use shell tools to expand paths and detect overlap, including new files. Do not start scouts per task, source or flow.

## Pick once per task

1. Read the title, files, flow, mechanical tag, example and checks. Flag shared files and unknown scope for sequential work. Reuse a suitable existing pick unless the task or agent changed.
2. Route the task first: work the Haiku rule below covers takes an unpinned worker on Haiku, not a specialist pinned to a larger model. For the rest, match by description, tools and role. Keep the default implementer unless another fits better. Use only actual agents, with `general-purpose` where available or the main session as fallback. Reserve a separate non-writer with the required risk expertise for review. Check independence against all participating writers, including the parent and any replacement worker. Flag unmet coverage for Runner. Never assign a specialist based solely on model tier. The implementer may fix its own failures.
3. Apply project requirements first. Respect concrete model pins, except for Haiku work (see Routing). If a pin conflicts with the role or required capability, choose another eligible agent. For `inherit` or missing model, use the routing below when an explicit choice is supported. Otherwise record the actual fallback. A model listed here is a requested assignment, never proof of usage.
4. Record `<agent> (<model>) — <reason> — <source>` and up to two relevant skill paths in the goal's agent fields only. Return one line per task with its pick and overlap flags. For a single description return the pick directly. Stop.

## Model routing

- **Inline** for tiny edits with an example when briefing costs more than doing them. Prefer existing deterministic tools for inventory, extraction, classification, path checks and formatting. Avoid a worker for a single reproducible command.
- **Haiku** for work a command or a direct comparison proves, with no design, security, authorization or personal-data judgment: `mechanical: yes` tasks (1–3 known, unshared files, an exact example); format, lint and docs-check fixes left after the auto-fixer; read-only lookups that one search command cannot answer; and drafting ledger rows, changelog lines, PR bodies or reports from recorded evidence, which the parent checks. An agent definition's pin alone must not push this work to a larger model: pick an unpinned agent, else `general-purpose`, and pass Haiku. A project rule that requires an agent or model still wins. Recheck old tags against actual scope. Reviewers, security decisions, test writing, translations and debugging stay above Haiku. A failed Haiku task goes to Sonnet or the parent once.
- **Sonnet** by default for bounded implementation, debugging, check fixes and independent review. Keep related tasks with one qualified worker when they share context.
- **Opus** for project-mandated work, complex architecture, ambiguous cross-package contracts or unresolved high-impact trade-offs. Use this tier for difficult debugging after a bounded attempt leaves competing high-impact causes. Match the required expertise before increasing model cost.
