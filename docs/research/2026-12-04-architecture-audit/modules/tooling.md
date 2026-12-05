# Tooling, scripts, CI and build configuration (batch S2-F)

Audited commit: `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Companion documents:
[../testing-audit.md](../testing-audit.md) and [../data/test-map.json](../data/test-map.json).

Labels: **measured** (counted by a command in this session), **verified by reading** (the cited lines were read),
**theoretical** (judgement). Nothing here was executed except read-only counts (`wc`, `grep`, `scripts/dups.py`,
`eslint --print-config`). "Who runs it" is one of: **CI** (a workflow), **hook** (`.claude/settings.json`),
**check** (part of a `pnpm` check a developer runs), **on demand**.

## 1. Build and language configuration

| File | What it does | Who runs it | Notes |
| ---- | ------------ | ----------- | ----- |
| `package.json` | scripts, exact-pinned dependencies, Node `>=24.15 <25`, pnpm 12.6 | everything | 22 scripts; `build` is `tsc -b && vite build`, `build:ci` is `vite build` alone |
| `pnpm-workspace.yaml` | workspace `packages/*`, the esbuild build allowance, three advisory overrides | install | — |
| `vite.config.ts` (101 lines) | React plugin, PWA plugin (prompt to update, precache of js, css, html, svg, woff2), vendor chunks, the CSP meta tag through `csp.ts`, base path, and the vitest projects (lines 72 to 100) | dev, build, test | one file holds the build and the test configuration |
| `csp.ts` (37 lines) | builds the content security policy string | build; tested by tests/security.test.ts:1 | — |
| `tsconfig.json` | project references: app, node, `packages/i18n`, `packages/nesting` | `pnpm typecheck`, `pnpm build` | — |
| `tsconfig.app.json` | strict app config; `include` is `src` and `tests` | typecheck | `tools/` and `scripts/` are not included; a tool is type-checked only when a test imports it |
| `tsconfig.node.json` | `vite.config.ts` and `csp.ts` | typecheck | — |
| `eslint.config.js` (113 lines) | one rule block for `**/*.{ts,tsx}` (line 52), the layer restrictions (line 61 onward), the `import.meta.glob` rule, and the find-it `querySelector` ban (line 101) | `pnpm lint`, CI | `.mjs` files get no rules (section 6, item 1) |
| `.prettierrc.json`, `.prettierignore` | formatting; ignores goldens, generated catalog files, `docs/research/`, the vendored caveman skill | `pnpm format`, `pnpm format:check`, CI | a stale comment (section 6, item 5) |
| `.gitignore` | `dist`, `dist-online`, `regress-report`, `coverage`, `playwright-report`, report files of the health agents | git | `coverage` and `playwright-report` name outputs of tools that are not installed |

## 2. `.github/workflows`

| File | Trigger | What it does |
| ---- | ------- | ------------ |
| `ci.yml` (267 lines) | pull request, push to `main` | jobs `ship-check`, `ship-docs-check`, `checks`, `test` (3 shards, .github/workflows/ci.yml:184), `id-check`, `build`, `verify` (.github/workflows/ci.yml:250). Details and shortcuts: [testing-audit.md, section 2.2](../testing-audit.md) |
| `deploy.yml` (72 lines) | CI completed on `main`, or by hand (.github/workflows/deploy.yml:5) | deploys only when the run is for the newest commit of `main` (.github/workflows/deploy.yml:22); builds with the public backend URL and key (.github/workflows/deploy.yml:53) |
| `deploy-assistant.yml` (38 lines) | push to `main` under `supabase/functions/assistant/**`, or by hand (.github/workflows/deploy-assistant.yml:10) | `supabase functions deploy assistant` (.github/workflows/deploy-assistant.yml:38); passes with a notice when the secrets are missing |
| `seller-prices.yml` (77 lines) | by hand (.github/workflows/seller-prices.yml:8) | converts a seller export with `tools/sellers/regency.mjs`, writes a change summary (.github/workflows/seller-prices.yml:50), opens a pull request |
| `seller-pictures.yml` (62 lines) | by hand (.github/workflows/seller-pictures.yml:7) | downloads and marks board pictures (.github/workflows/seller-pictures.yml:25, .github/workflows/seller-pictures.yml:41), opens a pull request |

**Verified by reading.** The CI matchers for docs-only and core-only changes are shell functions inside the YAML
(.github/workflows/ci.yml:56, .github/workflows/ci.yml:81). Two Python unit tests extract and run them
(scripts/test_ci_docs_only.py:30, scripts/test_ci_core_only.py:30), and a third checks that the `test` job uses
the output (scripts/test_ci_core_only.py:68). A vitest guard reads the same YAML for the cache steps
(tests/incremental-typecheck.test.ts:25). So the workflow file is itself under test, from two runners.

No workflow installs Python packages, a browser or PostgreSQL (**verified by reading**: the only Python lines are
.github/workflows/ci.yml:114 and .github/workflows/ci.yml:222).

## 3. `scripts/`

| File | Lines | What it does | Who runs it |
| ---- | ----- | ------------ | ----------- |
| `check-docs.py` | 199 | ADR headers, the index, every ADR, backlog and gap id, the retired-name ban, the ledger gates (scripts/check-docs.py:1) | check (`pnpm docs:check`), CI `checks` and `ship-docs-check` |
| `ledger_gates.py` | 47 | evidence gates on backlog rows and burst markers; loaded by path from `check-docs.py` (scripts/check-docs.py:22) | through `check-docs.py` |
| `gaps.py` | 197 | the gaps ledger command (`pnpm gaps add`, `archive`) | on demand, skills |
| `gaps_hook.py` | 64 | Stop hook: reminds to record unbuilt items | hook (.claude/settings.json:36) |
| `reply_length_hook.py` | 47 | Stop hook: blocks a reply over 150 words once | hook (.claude/settings.json:41) |
| `hooklib.py` | 27 | shared reading of the hook input for the two Stop hooks | imported by them |
| `retired_name_hook.py` | 56 | PreToolUse hook on Bash: blocks commit and push while a file names the retired tool | hook (.claude/settings.json:20) |
| `id_collision_hook.py` | 130 | PreToolUse hook on push; `--next` prints free ids (`pnpm next-id`); `--ci` is the hard check | hook (.claude/settings.json:25), CI `id-check` (.github/workflows/ci.yml:222), on demand |
| `dups.py` | 66 | duplicate-block report, 10-line window (scripts/dups.py:17), skips the Russian tables (scripts/dups.py:18); never fails | on demand (`pnpm dups`) |
| `sync-pending.mjs` + `.d.mts` | 160 + 17 | lists feature-tree lines a sync must still check | on demand (`pnpm sync:pending`); imported by tests/sync-pending.test.ts:1, so CI fails when something is pending |
| `assistant-eval.mjs` | 93 | sends the cases of `tests/assistant-eval/cases.jsonl` (22 lines) to the model with the function's prompt | on demand only; billed; exits 0 without a key (scripts/assistant-eval.mjs:6). No `pnpm` script names it |
| `test_*.py` (9 files) | 730 | unit tests of the scripts above and of the CI matchers | check and CI, through `pnpm docs:check` (`unittest discover -s scripts`) |

**Verified by reading.** `pnpm docs:check` is three commands: `check-docs.py`, the Python tests under `scripts/`
and the Python tests under `tools/catalog`. The name hides that it is also the test run of the hooks and the CI
matchers. The ship pull request path runs only the first of the three (.github/workflows/ci.yml:114).

## 4. `tools/`

### 4.1 Shared library and runner

| File | Lines | What it does | Used by (measured by grep) |
| ---- | ----- | ------------ | -------------------------- |
| `tools/lib/harness.mjs` | 97 | the declared `playwright-core` (tools/lib/harness.mjs:7), Chromium lookup, `launchBrowser` (tools/lib/harness.mjs:56), URL and output arguments, the PASS/FAIL checker (tools/lib/harness.mjs:83), `projectSchema` read from source text (tools/lib/harness.mjs:95) | 108 `.mjs` files |
| `tools/lib/steps.mjs` | 83 | shared UI steps (go to results, back to the drawing, open the piece editor) (tools/lib/steps.mjs:8) | 58 files |
| `tools/lib/pagemap.mjs` | 67 | the element map saved beside a screenshot | the 3 capture scripts |
| `tools/lib/glb.mjs` | 76 | builds a cube GLB for model tests | 4 find-it scripts |
| `tools/lib/contrast-measure.mjs` | 78 | text-contrast reading | 2 capture scripts |
| `tools/regress.mjs` | 242 | builds, serves the preview, runs every `tools/*/find-it*.mjs` one by one, 5-minute timeout per script (tools/regress.mjs:32), writes `regress-report/`; builds a second `dist-online/` for scripts that name a test backend (tools/regress.mjs:58) | on demand (`pnpm regress`) |

### 4.2 Browser acceptance scripts

- **Measured.** 101 files match `tools/*/find-it*.mjs`, in 99 folders (two folders hold a second script:
  `tools/ensemble/find-it-adrs.mjs`, `tools/material/find-it-bands.mjs`); 25 463 lines in total. Every one imports
  the harness; only the harness launches a browser.
- **Who runs them:** on demand, one at a time against `pnpm preview`, or all through `pnpm regress`. Not CI.
- **Guarded by** tests/tool-deps.test.ts:48 (declared imports only) and tests/tool-deps.test.ts:55 (they share the
  harness). `PROJECT_SCHEMA` is read from `src/core/projectDoc.ts` by regular expression
  (tools/lib/harness.mjs:96), so scripts that seed saved projects follow the schema number without importing the
  app.
- Two folders hold measurement scripts that assert nothing by default: `tools/viewer-profile/find-it.mjs` (draw
  calls and frame time) and `tools/mobile-middle/drag-perf.mjs` (frame rate while orbiting, `--assert` optional).
  Because `viewer-profile` is named `find-it.mjs`, `pnpm regress` runs it with the acceptance scripts.

### 4.3 Other tool folders

| Path | Lines | What it does | Who runs it |
| ---- | ----- | ------------ | ----------- |
| `tools/capture/capture.mjs`, `flows.mjs`, `flows3.mjs`, `contrast.mjs` | 89, 118, 458, 111 | screenshots and element maps per place and width; text contrast; assert nothing | on demand, on the user's request only (`pnpm browser:capture`, `browser:capture-flows`, `browser:capture-flows3`, `browser:contrast`) |
| `tools/catch-up/live-verify.mjs` | 541 | checks named backlog rows against the published site in Chromium | on demand (skills `catch-up`, `auto`, `ff` name it) |
| `tools/mobile-middle/report-check.mjs`, `with-preview.sh` | 12, 18 | helpers of the goal file `goals/mobile-middle-ground.md` (tools/mobile-middle/report-check.mjs:2) | that goal's checks only |
| `tools/catalog/extract_pdf.py`, `test_extract_pdf.py`, `requirements.txt`, `README.md` | 248, 169, 2, 25 | local PDF extraction for the catalog feed; needs `pdfplumber` | extractor on demand; its tests run in `pnpm docs:check` and CI |
| `tools/sellers/regency.mjs` + `.d.mts` | 154 + 8 | converts the seller export to `src/core/sellers/regency.json` | workflow `seller-prices`; tests/seller-prices.test.ts:1 |
| `tools/sellers/price-changes.mjs` + `.d.mts` | 89 + 10 | summary of price changes between two catalogs | workflow `seller-prices` (.github/workflows/seller-prices.yml:50); tests/prints-exports.test.ts:1 |
| `tools/sellers/regency-pictures.ts` | 147 | downloads and marks seller pictures; run by Node directly as TypeScript | workflow `seller-pictures`; tests/seller-pictures.test.ts:1 |
| `tools/supabase/test-sql.sh`, `test.sql`, `stub-auth.sql` | 19, 110, 15 | runs the migration's server rules on a throwaway local PostgreSQL | on demand; not CI |

## 5. `.claude/` (inventory level)

| Path | Count (measured) | What it is | Who runs it |
| ---- | ---------------- | ---------- | ----------- |
| `.claude/settings.json` | 1 | four hooks (SessionStart prints the caveman style, .claude/settings.json:8; two PreToolUse on Bash; two Stop), the allow-list of nine check commands (.claude/settings.json:48), one plugin marketplace | Claude Code sessions |
| `.claude/agents/<area>/workers/*.md` | 26 in 8 areas (health 10, testing 5, development 4, database 3, and one each in documentation, infrastructure, meta, research) | subagents imported from an orchestrator kit | delegated by the main session |
| `.claude/agents/ecc/*.md` | 14 plus a licence file | `ecc-*` review and planning agents | delegated by name |
| `.claude/skills/*/SKILL.md` | 38 skill folders | the build flow (`build`, `ff`, `auto`), ADR skills, review skills, health loops, guidance skills, `goal-runner`, `prompt-to-goal` | invoked by the session |
| skill helper files | 8 | `goal-runner/run-checks.mjs` (runs a goal file's commands), `new-adr/new-adr.sh`, `next-adr/next-adr.sh`, `ship-adr/ship-adr.sh`, `verify/verify.sh`, `debug/find-polluter.sh`, `health-bugs/loop.md`, `ecc-security-review/cloud-infrastructure-security.md` | by their skill |
| `.claude/skills/caveman/` | 4 files | vendored verbatim, ignored by Prettier | SessionStart hook |

The agents and skills were not read one by one for this audit; the counts come from the file list of the commit.
The project guide says agent steps that name tools from another stack are skipped (CLAUDE.md, _Orchestration_ 2);
how many agent files contain such steps was **not measured**.

## 6. Oddities

Each is classified **confirmed** (the cited evidence shows it), **probable** or **unverified**, with what was
checked.

1. **`.mjs` files are not linted — confirmed.** The only rule-bearing ESLint block is for `**/*.{ts,tsx}`
   (`eslint.config.js`, line 52). `pnpm exec eslint --print-config tools/regress.mjs` printed `"rules": {}`
   (**measured**). So `tools/lib/*.mjs`, `tools/regress.mjs`, the 101 browser scripts and `scripts/*.mjs`, about
   28 000 lines, are formatted by Prettier but neither linted nor type-checked (`tsconfig.app.json` includes `src`
   and `tests` only). Checked: the ESLint config, the print-config output, both tsconfig include lists.
2. **Repeated code across the browser scripts — confirmed, size measured.** `python3 -I scripts/dups.py tools`
   reports 319 duplicated 10-line blocks; the largest groups are pairs of scripts that open with the same setup
   (for example tools/merge/find-it.mjs:6 with tools/project-undo/find-it.mjs:6, 18 blocks, and
   tools/align-distribute/find-it.mjs:51 with tools/multi-select/find-it.mjs:51). The launch code itself is not
   duplicated: 108 files import the harness and none launches Chromium itself. `tools/lib/steps.mjs` exists to
   absorb such steps (tools/lib/steps.mjs:1) and is used by 58 files. The same report gives 105 blocks for
   `tests/`. The count includes the audit's own new files under `tools/architecture-audit/`, which are not part
   of the audited commit; the pairs cited are not among them.
3. **The acceptance default differs from the app default — confirmed.** The harness stores
   `fb:canvasEditor = off` and `fb:newWizard = off` before each page unless the script opts out
   (tools/lib/harness.mjs:39); the jsdom helper does the same and adds the catalog finder
   (tests/find-it/setup.tsx:97). 13 scripts set the flag themselves or pass `appDefault` (**measured** by grep).
4. **No signal of which browser scripts still pass — confirmed as a gap in the tooling, pass state unverified.**
   Nothing in CI or in a committed file records a last run; `regress-report/` is ignored by git. The harness
   comment reports 70 of 94 scripts timing out on 2026-11-26 before the flag was forced
   (tools/lib/harness.mjs:35). Not re-run here.
5. **Stale references — confirmed.** `.prettierignore` (line 13) cites `tests/research.test.ts`; no such file is
   in the commit (checked against the 349 test files). `.github/workflows/ci.yml:43` says tests read
   `docs/samples`; the commit has no `docs/samples` folder, and the test comment says the sample files left it
   (tests/samples-files.test.ts:8). The docs-only matcher's test still lists such a path as needing the full run
   (scripts/test_ci_docs_only.py:48), which is harmless.
6. **PDF extractor tests skip in CI — probable.** The tests that read a PDF are skipped unless `pdfplumber` is
   importable (tools/catalog/test_extract_pdf.py:75), and no workflow installs it. Checked: the workflows have no
   `pip` step. Not verified by a CI log.
7. **Single-use helpers of a finished goal — probable dead weight, not dead code.**
   `tools/mobile-middle/report-check.mjs` and `with-preview.sh` are referenced only by
   `goals/mobile-middle-ground.md`, whose report is dated 2026-11-26. Checked: `git grep` over the commit for
   both names (no other hit in code, skills, package scripts or workflows). They work as written; nothing calls
   them unless that goal is run again.
8. **`tools/catch-up/live-verify.mjs` is tied to a fixed list of backlog rows — probable one-off.** Its header
   names sixteen rows of one catch-up (tools/catch-up/live-verify.mjs:2). Three skills and the project guide name
   "live-verify" as a step; whether they mean this script or the manual step was not checked line by line.
9. **Scripts with no `pnpm` entry — confirmed, by design for two of them.** `scripts/assistant-eval.mjs` (billed,
   its header says never in CI), `tools/supabase/test-sql.sh` (needs PostgreSQL), `tools/catalog/extract_pdf.py`,
   `tools/mobile-middle/drag-perf.mjs`. Checked: the `scripts` block of `package.json` and `git grep` for each
   name.
10. **`.d.mts` stubs beside `.mjs` tools — confirmed, intentional.** `tools/sellers/regency.d.mts`,
    `price-changes.d.mts` and `scripts/sync-pending.d.mts` exist so that the vitest files importing those scripts
    type-check. The types are written by hand and can drift from the script; nothing checks them against it.
11. **Three browser-capture scripts overlap — probable.** `flows.mjs` and `flows3.mjs` are "passes" over states
    the previous one missed (their headers), with separate `pnpm` entries; there is no `flows2` in the commit.
    Checked: the folder listing and the headers. Whether pass 1 and 2 are still needed after pass 3 is
    unverified.
12. **`docs:check` runs code tests — confirmed** (section 3). A reader of the CI job list would not expect the
    hook and matcher tests to live under a docs check; a failure there reads as a documentation problem.
13. **No dead script found — unverified as a general statement.** Every file under `scripts/` and every non-
    find-it file under `tools/` has at least one reference (a `pnpm` script, a workflow, a test, a skill or a
    goal file; checked by `git grep` per name). The 101 find-it scripts were not checked one by one for whether
    the feature they test still exists.

## 7. Limitations

- Inventory level for `.claude/`: files counted, not read.
- Line counts are of the audited commit's files; the working tree was checked to be identical for `tools/`,
  `scripts/`, `.github/`, `tests/` and the build configuration (`git diff --stat` against the commit: empty).
- "Who runs it" comes from `package.json`, the workflows, `.claude/settings.json` and `git grep`; a person
  running a script by hand leaves no trace in the repository.
