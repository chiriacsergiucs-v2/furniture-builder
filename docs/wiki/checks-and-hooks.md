# Checks and hooks

Moved from `CLAUDE.md`. Section names in _italics_ are headings there or in the pages of [the wiki index](INDEX.md).

## Commands: notes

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
CI once a week and on a manual run. Other CI runs are narrower (user 2026-12-30, N686; `scripts/ci-test-scope.mjs`), so
do not report the full suite as passed for them: a pull request, and a merge compared with the last green commit of
`main`, run `vitest --changed` and the tests that read files, or every test when a lockfile, manifest, config or `ci.yml`
changed; a merge whose files its pull request already tested runs no tests; a docs-only pull request runs no tests; a
"Ship ADR-" pull request that changes only docs runs `docs:check` alone. `pnpm lint` and `pnpm format` run before every push in every mode, burst included (retro 2026-11-20, P2: 10 lint and
10 format fix-up commits came from skipping them). Healthy output: every command exits 0. Read a result
from the command's own exit code and summary, never through a pipe (fix-and-clean run 2026-12-26: a piped test run
showed exit 0 with 9 failures). The bundle and precache budgets count only in a build with the public backend values
(`. ./.env.android` exported, then `pnpm build:ci`, then the three bundle tests; same run: a plain build hid that the
precache had 21 KB left). For anything visible, after merge open
https://chiriacsergiucs-v2.github.io/furniture-builder/ and find each change by its visible text (R3), then report
where to click and whether it is live (R4).

Goal runs only (`goal-runner`, `goal-builder`; user 2026-12-24, confirmed 2026-12-26, audit P4-07): even where `CLAUDE.md` or this page
asks otherwise, never run or trigger end-to-end checks, locally or in CI (Playwright, Cypress, Maestro, Detox, simulator or
browser-driven flows, `tools/*/find-it*.mjs`, `pnpm regress`, `pnpm browser:capture`; jsdom tests under `tests/` are not
end-to-end). Report each as `not run (e2e)`; CI that runs them on its own stays as configured. Run a full test suite,
build or bundle export locally only when CI will not run it.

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
- Session hooks from the `ai-config` skeleton (user 2026-12-30), in `.claude/hooks/`: `SessionStart` on `compact` prints
  the git state (`compact-state.sh`); `PreCompact` says what the summary must keep (`compact-instructions.md`);
  `PostToolUse` on `Edit` and `Write` formats the edited file (`format-edit.mjs`); `Stop` checks format and lint of the
  changed files and blocks once (`stop-check.mjs`), then runs the type-check when TypeScript changed.
- Also from the skeleton (user 2026-12-30, N685): `SessionStart` prints the last commits and the wiki index and installs
  RTK in a cloud session (`cloud-bootstrap.sh`); `PreToolUse` refuses `rm -rf` on kept files, force pushes and edits to
  `.env` files or applied migrations (`guard.mjs`), and hands `git status`, `ls` and similar commands to RTK (`rtk.mjs`).
- `PreToolUse` on `Bash` also runs `sleep-guard.mjs`, which rejects a single foreground `sleep` longer than 60 seconds;
  run the wait in the background or end the turn.
- `extraKnownMarketplaces` and `enabledPlugins`: the Anthropic `knowledge-work-plugins` marketplace and its `design` plugin
  (skills `design:design-critique`, `design:accessibility-review`, `design:ux-copy` and others) load in every session
  (user 2026-11-29, N464: the install card did not show, "Repo settings.json"). Its bundled connectors stay off until
  connected in claude.ai. Also enabled, from the Anthropic `claude-plugins-official` marketplace: `security-guidance`,
  `typescript-lsp`, `supabase` and `expo` (user 2026-12-30: "enable those plugins in each repo's settings").
- `permissions.allow`: only the checks in _Commands_ (`pnpm format`, `format:check`, `typecheck`, `lint`, `test`, `build`,
  `build:ci`, `docs:check`, `pnpm exec vitest`) run without a prompt (user 2026-11-15). `pnpm browser:capture` is not
  listed (toggle `browser-on-demand`). Editing `.claude/settings.json` needs the user's request.
