# Goal: Exhaustive architecture audit and decomposition strategy

## Context

- Request (2026-12-04, user): "parse, assimilate, understand, create a resumable goal. Focus on grouping deliveries to
  minimize the amount of smaller PRs an code changes, focus on grouped by domain or final target or the area it touched
  batches, to be also later picked up in parallel. The goal must be built using maker to straightaway assign best fit.
  The end document must be built to the best knowledge and usability for the goal runner." The source is the audit
  specification, kept verbatim in `docs/research/2026-12-04-architecture-audit/requirements.md` (20 sections; "R6"
  below means its section 6). Read it whole before any batch.
- Answers (approved by the user 2026-12-04): research = opt out (repository, git history and measurements only);
  delivery = 3 staged pull requests; location = `docs/research/2026-12-04-architecture-audit/` (the "package");
  tooling = in-repo scripts only, no new dependency, no `pnpm dlx`.
- Objective: a read-only, source-grounded audit of the whole repository, with emphasis on the editor, that ends in a
  findings register, a target architecture and a migration roadmap. **No production code changes**: nothing under
  `src/`, `packages/`, `supabase/`, `tests/`, `public/`, `scripts/` or the build configuration is edited (R1, R20). The
  roadmap is a proposal; building any unit of it is a later request (ADR-016).
- Project profile (read 2026-12-04):
  - Instructions: `CLAUDE.md`; `AGENTS.md` points to it.
  - Goal runner: `.claude/skills/goal-runner/SKILL.md`, helper `.claude/skills/goal-runner/run-checks.mjs`. Agent
    picking: `.claude/skills/maker/SKILL.md`; this file's Agents and Batches tables are the maker plan, so no separate
    pick is needed.
  - Checks: `.github/workflows/ci.yml`, `package.json` scripts, CLAUDE.md _Verify before done_.
  - Automation (`.claude/settings.json`): id collision on push (`pnpm next-id` first), gaps Stop hook, reply-length
    hook, retired-name hook.
  - Records: one row in `docs/backlog.md` (N470, created with this goal, updated by each stage); unbuilt items through
    `pnpm gaps add` (G ids); no ADR (nothing in the model, design document, Dexie schema or network boundary changes).
  - Formatting: Prettier ignores `docs/research/` and `goals/reports/` (`.prettierignore`), so the package is not
    reformatted; `tools/architecture-audit/` and this file are.
  - Reply: R4 outcome first (nothing visible changes: name the files and the pull request), **Decided**, **Skipped this
    iteration** with G ids; `PARTIAL: X of Y checks pass, blocked by Z` when a check fails.
- Build skill: `goal-runner` with the batches below (read-only audit; `architect-review` is the closest repo skill and
  its layer checks are part of batch S2-H). Research: opted out by the user 2026-12-04.
- Fixed files that exist already (do not rewrite their rules to make a check pass):
  - `tools/architecture-audit/check.py` — the gate checker (`stage1`, `stage2`, `stage3`, `scope`, `status`).
  - `tools/architecture-audit/CONTRACTS.md` — the shape of every data file, review file and diagram index.
  - `docs/research/2026-12-04-architecture-audit/requirements.md` — the original requirements, verbatim.
- Grounding (each read 2026-12-04, commit `a74936382038f829767f93f6fba8c3fdf92cf70e`, 3354 tracked files):
  - Entry: `src/main.tsx:36` imports `./ui/App` after the language loads; `src/ui/App.tsx:69` `App`; lazy pages at
    `src/ui/App.tsx:30`; the 3D view is lazy at `src/ui/shell/ViewerSlot.tsx:7`.
  - Model: `src/core/build.ts:22` `buildModel`; store: `src/store/designStore.ts:140` `useDesign` (41 files in
    `src/store`).
  - Editor: `src/ui/shell/EditorWork.tsx`, `src/ui/Inspector.tsx:156` `Inspector`, `src/ui/Elevation.tsx:90`
    `Elevation`, `src/ui/CanvasEditor.tsx:383` `useCanvas`, `src/viewer/ViewerScene.tsx`.
  - Size (lines, `.ts/.tsx/.mjs/.py/.css/.sql`): `src/core` 150 files 44032; `src/ui` 113 files 37904; `src/viewer` 22
    files 7059; `src/store` 5740; `src/persist` 9 files 2430; `src/online` 7 files 1123; `packages` 10167; `tests` 363
    files 56971; `tools` 28573. Largest: `src/ui/Inspector.tsx` 2354, `src/ui/Project.tsx` 2247,
    `src/viewer/ViewerScene.tsx` 2009, `src/ui/CatalogPage.tsx` 1734, `src/core/design.ts` 1662,
    `src/core/cabinet.ts` 1585.
  - Boundaries already enforced: `eslint.config.js:61` (`restrict(CORE)` and the rules after it),
    `tests/core-boundary.test.ts`, `tests/network-boundary.test.ts`, `tests/bundle-boundary.test.ts`,
    `tests/dead-code.test.ts`. Duplicate finder: `scripts/dups.py` (`pnpm dups`). Intended architecture:
    `docs/architecture.md` (verify it against the code, R2).
  - Not found in the repo: a coverage provider (`@vitest/coverage-*`), Mermaid, a dependency-graph or complexity tool.
    Consequence: test coverage %, rendered-diagram validation and any metric that needs such a tool are reported as
    not measured unless an in-repo script can compute them.
- Baseline: stage 1 resolves the default branch and commit (`git fetch origin main && git rev-parse origin/main`) and
  writes `data/baseline.json`. Every later batch analyses that commit, read with `git show <commit>:<path>` or a
  detached worktree, never the moving `main`. If `main` moved, record `git diff --stat <commit>..origin/main -- src
packages` under `drift` in `data/baseline.json` and in `limitations.md`; re-baseline only on the user's word.
- Stages and pull requests (one stage = one branch = one draft pull request, R20):
  1. **Stage 1 — baseline and machine data.** Prerequisite for everything.
  2. **Stage 2 — domain analyses.** Seven batches with disjoint files, run in parallel, then S2-H.
  3. **Stage 3 — synthesis.** Splitability, target architecture, findings, roadmap, final review passes.
     A stage starts from `main` when the earlier stage's pull request is merged, else from that stage's branch
     (`git fetch origin <branch> && git merge --no-edit FETCH_HEAD`). Merging is the user's word.
- Resume: state is derived from the files, not from memory. Run `python3 -I tools/architecture-audit/check.py status`
  (one line per batch), then `AUDIT_STAGE=<n> node .claude/skills/goal-runner/run-checks.mjs
goals/architecture-audit.md`. The lowest stage whose gate fails is the stage to work on. Pull request numbers and
  dates go in `## Progress` below (main session only).
- Checkpoints (user 2026-12-04: "Enable partial commits with done X out of Y to be able to pick up without any
  re-doing exactly where left off in case I hit the quota early"): the main session commits and pushes the package as
  it stands whenever a batch reports, and before every reply, half-written files included. The commit subject is
  `Audit checkpoint: done X of Y batches, N of M files` (the last line of `check.py status`). A checkpoint claims
  nothing: only the stage gate (C1) says a stage is done. Batches may start ahead of their stage; the stage's pull
  request then also carries the later stage's partial files; the gate does not ask for them, but its link and citation
  check reads every markdown file present (review pass 1, minor defect 4). A resuming session reads the
  status, and for each batch "in progress" briefs its agent with "your output files exist: read them, keep what is
  there, continue from the first missing part". Agents write their files section by section as they go, never only at
  the end.
- Parallel pickup: inside a stage every batch owns its files (table below; `BATCHES` in `check.py`), so batches run as
  parallel subagents of one session. Only the main session writes `data/coverage-manifest.json`, `README.md`,
  `limitations.md`, `review/` and `## Progress`; a batch returns its coverage rows and limitations in its reply.
- Hard rules touched: no production code change (R20; check C2); grounding — `path:line` before each claim, "not found
  in the repo" instead of inference (CLAUDE.md _Grounding_); claims need evidence, an agent's report is never passed on
  as checked (_General conduct_ 3); never invent hardware or physical facts in a proposal (ADR-010); a proposal that
  changes `src/core/types.ts`, the design document, the Dexie schema or the network boundary says "needs an ADR"
  (ADR-011, ADR-012, ADR-002); proposals keep the offline core (ADR-126), integer millimetres (ADR-003) and "every
  view is a projection of `buildModel()`" (ADR-004); no new dependency; English only.
- Stop conditions: a batch needs a tool that is not in the repo (report the metric as not measured, do not install);
  a check fails for a cause outside the audit; a review pass ends in FAIL twice for the same critical defect (list it
  under `## Blockers` in `limitations.md`, R19); any need to edit production code; runtime measurement in a browser
  (render or recalculation frequency) — allowed only if the user asks (toggle `browser-on-demand`), else "not
  measured, theoretical".
- Mode: normal. `burst` is on (CLAUDE.md _Toggleable rules_): nothing visible changes, so find-it and live-verify do
  not apply; the full suite runs in CI.

## Agents

| Step                           | Agent                     | Why                                                                         |
| ------------------------------ | ------------------------- | --------------------------------------------------------------------------- |
| S1-A scripts and data          | general-purpose           | writes Node scripts on the TypeScript compiler API and runs them            |
| S1-A script review             | ecc-typescript-reviewer   | read-only check of the scripts' correctness                                 |
| S1-B, README, summary, records | technical-writer          | turns measured data into the navigable documents                            |
| S2-A core and packages         | general-purpose           | writes the module documents; needs file output                              |
| S2-A second opinion            | ecc-type-design-analyzer  | read-only: domain model and type design in `src/core`                       |
| S2-B state, persistence        | general-purpose           | writes the state map and JSON                                               |
| S2-B backend files             | supabase-auditor          | `supabase/` only, from the files; no call to a remote project               |
| S2-C editor UI                 | general-purpose           | writes the component map and tree                                           |
| S2-C second opinion            | ecc-react-reviewer        | read-only: hooks, selectors, render cost, components with mixed concerns    |
| S2-D viewer and rendering      | general-purpose           | writes the viewer module document                                           |
| S2-D second opinion            | ecc-performance-optimizer | briefed read-only: theoretical render and recalculation risks, labelled so  |
| S2-E workflows                 | problem-investigator      | execution-flow tracing across layers, with file output                      |
| S2-E failure paths             | ecc-silent-failure-hunter | read-only: swallowed errors and bad fallbacks on each flow (ADR-008)        |
| S2-F tests and tooling         | general-purpose           | writes the test map                                                         |
| S2-F second opinion            | ecc-pr-test-analyzer      | read-only: behavioural coverage and missing characterization tests          |
| S2-G bloat                     | dead-code-hunter          | dead code report; skip its Knip steps (not in this repo)                    |
| S2-G duplicates                | reuse-hunter              | duplicated types, constants and helpers, with `pnpm dups` output            |
| S2-H current architecture      | ecc-code-explorer         | read-only reconstruction; the main session saves its text and diagrams      |
| S3-A to S3-D synthesis         | ecc-planner               | read-only planning of splits, target and roadmap; the main session saves it |
| S3 JSON and documents          | technical-writer          | writes the registers and keeps the JSON and markdown in step                |
| Review passes 1–5              | drawn per pass (below)    | a separate context that wrote nothing in the stage                          |
| Lint, format, type errors      | ecc-build-error-resolver  | minimal fixes in `tools/architecture-audit/` only                           |

Review perspective → agent: architecture → `ecc-planner`; reliability → `ecc-silent-failure-hunter`; testing →
`ecc-pr-test-analyzer`; performance → `ecc-performance-optimizer`; maintainability → `ecc-code-reviewer`; usability →
`ecc-a11y-architect`; software engineering → `code-reviewer`. Draw without repeats and record the command and its
output in `review/iteration-log.md`:
`python3 -I -c "import random;print(random.sample(['architecture','reliability','testing','performance','maintainability','usability','software engineering'],5))"`
(run once, before pass 1; passes 1–5 use the list in order). A reviewer never edits; where the drawn agent can write,
the brief says read-only. If the reviewer's agent wrote in that stage, use the next perspective and log the swap.

## Batches

Outputs are relative to the package. "After" names what must be done first. Requirement sections are from
`requirements.md`.

| Batch | Stage | Scope (read)                                                                  | Outputs (owned files)                                                                                                                                                     | Covers          | After      |
| ----- | ----- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ---------- |
| S1-A  | 1     | every tracked file of the baseline commit                                     | `tools/architecture-audit/*.mjs`; `data/baseline.json`, `file-inventory.json`, `symbol-inventory.json`, `dependency-graph.json`, `metrics.json`, `coverage-manifest.json` | R2, R3, R5, R11 | —          |
| S1-B  | 1     | the S1-A data, `CLAUDE.md`, `AGENTS.md`, `docs/architecture.md`, ADR index    | `README.md`, `methodology.md`, `repository-inventory.md`, `dependency-analysis.md`, `complexity-metrics.md`, `limitations.md`                                             | R2, R3, R5, R11 | S1-A       |
| S1-R  | 1     | stage 1 output                                                                | `review/iteration-log.md`, `review/pass-1.md`                                                                                                                             | R18             | S1-B       |
| S2-A  | 2     | `src/core/`, `packages/i18n/`, `packages/nesting/`                            | `modules/core.md`, `modules/packages.md`, `flows/` files named `core-*.md`                                                                                                | R3, R4, R5      | stage 1    |
| S2-B  | 2     | `src/store/`, `src/persist/`, `src/online/`, `supabase/`                      | `modules/store.md`, `modules/persist-online.md`, `editor-state-map.md`, `data/state-ownership.json`                                                                       | R4, R8          | stage 1    |
| S2-C  | 2     | `src/ui/`, `src/shared/`, `src/main.tsx`, `src/langInit.ts`, `src/styles.css` | `modules/ui.md`, `editor-architecture.md`, `editor-component-map.md`, `data/component-tree.json`                                                                          | R4, R6          | stage 1    |
| S2-D  | 2     | `src/viewer/`                                                                 | `modules/viewer.md`                                                                                                                                                       | R4, R6          | stage 1    |
| S2-E  | 2     | every layer, one flow at a time                                               | `workflow-catalog.md`, `data/workflow-catalog.json`, `flows/` files named `flow-*.md`                                                                                     | R7              | stage 1    |
| S2-F  | 2     | `tests/`, `packages/*/tests/`, `tools/`, `scripts/`, `.github/`, build config | `testing-audit.md`, `modules/tooling.md`, `data/test-map.json`                                                                                                            | R4, R12         | stage 1    |
| S2-G  | 2     | production source, `package.json`, `docs/` duplication                        | `code-bloat-audit.md`, `data/bloat-candidates.json`                                                                                                                       | R10             | stage 1    |
| S2-H  | 2     | the outputs of S2-A to S2-G and the code                                      | `architecture-current.md`, `diagrams/index.json`, `diagrams/current/*.mmd`                                                                                                | R4, R5, R14     | S2-A…S2-G  |
| S2-R  | 2     | stage 2 output                                                                | `review/pass-2.md`                                                                                                                                                        | R18             | S2-H       |
| S3-A  | 3     | stage 2 output and the code                                                   | `editor-splitability.md`, `data/refactoring-candidates.json`                                                                                                              | R9, R12         | stage 2    |
| S3-B  | 3     | stage 2 output, S3-A                                                          | `architecture-target.md`, `architectural-decisions.md`, `diagrams/target/*.mmd` (and their rows in `diagrams/index.json`)                                                 | R8, R13, R14    | S3-A       |
| S3-C  | 3     | every earlier document                                                        | `findings-register.md`, `data/findings.json`                                                                                                                              | R15             | S3-A, S3-B |
| S3-D  | 3     | S3-A, S3-B, S3-C                                                              | `migration-roadmap.md`, `data/migration-plan.json`                                                                                                                        | R16             | S3-C       |
| S3-R  | 3     | the whole package                                                             | `review/pass-3.md`, `pass-4.md`, `pass-5.md`, `review/specification-diff.md`, `review/finding-disposition.md`, `executive-summary.md`                                     | R17, R18, R19   | S3-D       |

## Briefs

Every brief opens with this common block, then the batch lines. Copy both into the Agent prompt.

**Common block.** Repository `chiriacsergiucs-v2/furniture-builder`, a phone-first offline PWA (React 19, TypeScript
strict, Zustand, three.js lazy, Dexie; `CLAUDE.md` wins over your agent file; skip any step naming a tool not in this
repo). Task: one batch of a read-only architecture audit. Read first:
`docs/research/2026-12-04-architecture-audit/requirements.md` (the sections named for your batch),
`tools/architecture-audit/CONTRACTS.md`, `data/baseline.json` and the stage 1 data for your scope
(`data/file-inventory.json`, `symbol-inventory.json`, `dependency-graph.json`, `metrics.json`). Rules: analyse the
baseline commit only; edit only your owned output files (never `src/`, `packages/`, `supabase/`, `tests/`, config); cite
`path:line` of the baseline commit before each claim; write "not found in the repo" instead of inferring; label every
statement measured, verified by reading, or theoretical; do not install or download anything; do not assume a listed
element exists (R6, R7 are discovery targets); prefer simplification over new abstraction and say when "do nothing" is
better (R20). Every deep-analysis file in your scope (`analysis: "deep"` in the inventory) must be covered in one of
your documents. Before you finish run `python3 -I tools/architecture-audit/check.py stage<N>` and fix every line that
names your files. Reply with: the files written, the coverage rows (`path → document#anchor`) for the main session,
limitations found, and anything you could not verify.

- **S1-A.** Write `tools/architecture-audit/run.mjs` (and helper modules beside it) using only `typescript` (the
  compiler API), Node built-ins and `git`. It reads the baseline commit's files through git, not the working tree, is
  deterministic (sorted keys and arrays, no timestamps except `data/baseline.json` `date`), writes the six stage 1 data
  files, and `node tools/architecture-audit/run.mjs --verify` regenerates them in memory and exits 1 on any difference.
  Compute: tracked-file inventory with kind, layer and exclusion reasons; exports and major internal symbols; import
  edges split into static, dynamic and type-only, package-level and file-level, with symbol-level edges for exported
  names; strongly connected components; fan-in and fan-out; dependency depth; LOC and logical LOC; cyclomatic and
  cognitive complexity, nesting depth and function size from the AST (state the exact counting rules); git churn per
  file (`git log --numstat` up to the baseline commit); duplication through `pnpm dups`; chunk sizes from `pnpm build`
  output in `dist/`. Record tool names and versions. Anything not computable goes in `metrics.json` `unavailable` with
  the reason (expected: test coverage %, render frequency, recalculation frequency, per-module bundle contribution).
- **S1-B.** From the data only: `README.md` (index of the package with links to every file, filled as stages land),
  `methodology.md` (baseline, tools, versions, counting rules, exclusions and why), `repository-inventory.md`
  (per-area tables and a link to the JSON; every exclusion justified), `dependency-analysis.md` (package, module and
  file graphs, cycles, top fan-in and fan-out, layer violations against `eslint.config.js` and `docs/architecture.md`),
  `complexity-metrics.md` (top files and functions per metric, churn × complexity hotspots, what was not measured),
  `limitations.md`.
- **S2-A.** Per file of scope: responsibility, layer, exports, consumers, side effects, tests, complexity, refactoring
  candidates (R3). Domain model and its relations; generators, checks, cut list, exports; the calculation and
  validation engines; every hotspot with who depends on it, why, and what breaks if it is extracted (R5).
- **S2-B.** Every state owner (stores, module variables, component state that outlives a screen, IndexedDB tables,
  `localStorage` keys, the backend) with its class (R8), scope, subscribers, persistence and synchronisation path;
  duplicated or derived-but-stored state; over-broad selectors; undo and redo; initialisation order; the network
  boundary (`src/online/origins.ts`) and what crosses it.
- **S2-C.** Discover the editor from `src/ui/App.tsx` down: every screen, toolbar, panel, sheet, dialog, menu, wizard,
  canvas and overlay that exists, with the fourteen facts of R6 per component, components with unrelated concerns, the
  full UI tree, the event-routing map and the interaction dependency graph. Non-editor pages (catalog, projects,
  optimizer, information, account) are mapped in `modules/ui.md`.
- **S2-D.** The 3D view, AR, path tracing, drag handlers and the mesh editor: what selects and what edits (ADR-014 and
  its exceptions), resources and disposal, what triggers a re-render or a rebuild of geometry, the bridge to the store.
- **S2-E.** Confirm each candidate flow of R7 from source or mark it "not found in the repo"; add flows the list
  misses. One `flows/flow-<id>.md` per confirmed flow with the chain action → handler → state → domain → calculation →
  side effects → persistence → rendering → feedback, exact files and symbols, the failure path, and redundant
  transformations or duplicated validation found on the way.
- **S2-F.** Map every test file to the production files and behaviour it protects; classify by type (R12); fixtures
  and goldens; modules hard to test alone and why; characterization, contract, invariant, property and golden tests to
  add before any extraction. `modules/tooling.md` covers `tools/`, `scripts/`, CI and build configuration.
- **S2-G.** Each candidate of R10 with classification confirmed, probable or unverified, the evidence, and what was
  checked for dynamic use (dynamic imports, runtime registration, configuration, public interfaces, tests). Never
  recommend a deletion on a static report alone. Quantify the reduction in lines where the evidence allows.
- **S2-H.** Reconcile S2-A to S2-G into `architecture-current.md` (the thirteen topics of R4, intended versus actual,
  violations, undocumented dependencies) and draw the current diagrams of CONTRACTS.md, several focused ones, each node
  tied to a path.
- **S3-A.** For every complex component, hook, module or subsystem: the fourteen facts of R9, a verdict (reduces,
  redistributes, do-nothing), and the behaviour-preservation tests it needs (R12). Also the R5 coupling kinds stage 1 did
  not measure, in a section `## Coupling kinds` of `editor-splitability.md`, each with cited evidence or "not found in
  the repo": cross-feature dependencies, dependency-inversion violations, temporal coupling, callback propagation,
  event-driven communication, implicit behavioural contracts, and the transitive impact of the top hotspots (review
  pass 1, major defect 4).
- **S3-B.** Target architecture (the eleven definitions of R13) and state ownership model (R8); per change at least
  three alternatives where meaningful, "do nothing" included, weighed on the six criteria of R13; target diagrams with
  proposed nodes marked.
- **S3-C.** Findings `AUD-NNN` with the fourteen facts of R15, the weighted score of R15 (judgement, never presented as
  measured), effort and migration risk scored apart, ranked.
- **S3-D.** Roadmap in the nine phases of R16, pull-request-sized units with the ten facts each, dependency order, no
  big-bang step; each unit names its findings and candidates.
- **Review passes.** Give the reviewer `requirements.md`, the package as it stands and the eleven duties of R18. It
  returns the structured verdict of CONTRACTS.md. The main session saves it unchanged as `review/pass-N.md`, logs the
  corrections in `review/iteration-log.md`, applies them through the owning batch's agent, and records each finding's
  fate in `review/finding-disposition.md`. Pass 1 closes stage 1, pass 2 closes stage 2, passes 3–5 run in stage 3
  (after the first synthesis, after its corrections, final). A pass done without a separate subagent is written
  `Reviewer context: simulated in the main context` (R18).

## Checks

Run with `AUDIT_STAGE=1`, `2` or `3` (default 3, the whole audit). A failing line of C1 names a file; route it to the
agent of the batch that owns the file (Batches table), not only to the fix agent below.

1. C1: The stage gate passes: files present, JSON parses and matches the contracts, every tracked file inventoried, every production file analysed, citations and links valid for the baseline commit, diagrams and review passes complete.
   - Command: `python3 -I tools/architecture-audit/check.py stage${AUDIT_STAGE:-3}`
   - Fix agent: general-purpose
2. C2: No production code changed: the branch touches only the package, `tools/architecture-audit/`, `goals/` and the ledgers.
   - Command: `git fetch -q origin main && python3 -I tools/architecture-audit/check.py scope`
   - Fix agent: general-purpose
3. C3: The stage 1 data is reproducible from the baseline commit.
   - Command: `node tools/architecture-audit/run.mjs --verify`
   - Fix agent: general-purpose
4. C4: Type-check.
   - Command: `pnpm typecheck`
   - Fix agent: ecc-build-error-resolver
5. C5: Lint.
   - Command: `pnpm lint`
   - Fix agent: ecc-build-error-resolver
6. C6: Format.
   - Command: `pnpm format && pnpm format:check`
   - Fix agent: ecc-build-error-resolver
7. C7: The repository guards still pass with the new tool files.
   - Command: `pnpm exec vitest run tests/dead-code.test.ts tests/core-boundary.test.ts tests/network-boundary.test.ts`
   - Fix agent: general-purpose
8. C8: Build (also the source of the chunk sizes).
   - Command: `pnpm build`
   - Fix agent: ecc-build-error-resolver
9. C9: Docs check (ADR, index, ids, ledgers).
   - Command: `pnpm docs:check`
   - Fix agent: technical-writer
10. C10: The stage's review pass ran in a separate context and its critical defects are resolved or listed as blockers.
    - Evidence: `review/pass-N.md` for the stage (1; 2; 3–5) with `Reviewer context: separate subagent (<agent>)`, the Agent call visible in the session, and each critical defect marked fixed in `review/finding-disposition.md` (stage 3) or `review/iteration-log.md`, or named under `## Blockers` in `limitations.md`.
    - Fix agent: code-reviewer
11. C11: Every requirement section R1–R20 is met for the stage or recorded as unbuilt.
    - Evidence: the Ask ledger below, read against the package; each unmet item has a G id from `pnpm gaps add` and a line in `limitations.md`.
    - Fix agent: technical-writer
12. C12: Bookkeeping: backlog row N470 updated with the stage, its evidence and the pull request; `## Progress` updated.
    - Evidence: the row text and the table below.
    - Fix agent: technical-writer
13. C13: The stage is pushed and a draft pull request is open (R20).
    - Evidence: the pull request number; never reported as merged or deployed.
    - Fix agent: general-purpose

## Ask ledger

| Ask | Requirement                                                           | Batches                | Checks     |
| --- | --------------------------------------------------------------------- | ---------------------- | ---------- |
| A1  | R1 mission, no production refactoring                                 | all                    | C2, C11    |
| A2  | R2 baseline, instructions read, inventory, exclusions                 | S1-A, S1-B             | C1, C3     |
| A3  | R3 code map, human and machine readable                               | S1-A, S1-B, S2-A…S2-F  | C1         |
| A4  | R4 architecture reconstruction, intended versus actual                | S2-A…S2-D, S2-F, S2-H  | C1, C10    |
| A5  | R5 dependency graphs, cycles, fan-in/out, hotspots                    | S1-A, S1-B, S2-A, S2-H | C1, C3     |
| A6  | R6 editor investigation: tree, state, events, interactions            | S2-C, S2-D, S2-B       | C1, C10    |
| A7  | R7 workflow catalogue with success and failure paths                  | S2-E                   | C1         |
| A8  | R8 state audit and ownership model                                    | S2-B, S3-B             | C1, C11    |
| A9  | R9 splitability per candidate                                         | S3-A                   | C1         |
| A10 | R10 bloat audit, classified, dynamic use checked                      | S2-G                   | C1         |
| A11 | R11 measurements with method, versions, limitations                   | S1-A, S1-B             | C1, C3, C8 |
| A12 | R12 test map, characterization tests, preservation strategy           | S2-F, S3-A             | C1         |
| A13 | R13 target architecture with alternatives, "do nothing" included      | S3-B                   | C1, C10    |
| A14 | R14 diagrams, current and proposed, validated                         | S2-H, S3-B             | C1         |
| A15 | R15 findings with ids and the weighted ranking                        | S3-C                   | C1         |
| A16 | R16 migration roadmap in pull-request-sized units                     | S3-D                   | C1         |
| A17 | R17 documentation package, JSON outputs, index and cross-links        | all, S1-B, S3-R        | C1         |
| A18 | R18 five review passes, logs, honest reviewer labelling               | S1-R, S2-R, S3-R       | C1, C10    |
| A19 | R19 completion gates; incomplete stays incomplete                     | S3-R                   | C1, C11    |
| A20 | R20 execution rules; draft pull request; final statement              | all, S3-R              | C2, C13    |
| A21 | Grouped batches, few pull requests, parallel pickup (user 2026-12-04) | this file              | C13        |
| A22 | Agents assigned through maker (user 2026-12-04)                       | Agents, Briefs         | C10        |
| A23 | Resumable (user 2026-12-04)                                           | `check.py status`      | C1, C12    |

Covered by evidence only, with the reason: A1 and A19 in part (whether a requirement is truly met is a reading
judgement, C11); A18 (that a reviewer ran in a separate context cannot be proven by a file, C10); A20 (the pull
request, C13).

Known limits of the gates, to report in `limitations.md` and not to hide: Mermaid syntax is linted structurally, not
rendered (no Mermaid in the repo, and the user chose in-repo tooling); C1 proves coverage and shape, not the quality of
the analysis, which C10 and C11 judge.

## Progress

| Stage | Branch                | Pull request | Baseline commit                            | Gate (C1)                                                      | Date       |
| ----- | --------------------- | ------------ | ------------------------------------------ | -------------------------------------------------------------- | ---------- |
| 1     | `ccr-85a48bf3-18dved` | #393         | `ddd58af97be690e57ab149caecd7488cc2e07fe9` | PASS (`goals/reports/architecture-audit-stage1-2026-12-05.md`) | 2026-12-05 |
| 2     | —                     | —            | —                                          | not run                                                        | —          |
| 3     | —                     | —            | —                                          | not run                                                        | —          |

## Limits

Max loops: 5

Per stage. A stage that still fails after 5 loops stops with `PARTIAL` and its pull request stays a draft.

## Report

goals/reports/architecture-audit-stage<N>-<YYYY-MM-DD>.md

One report per stage, in the goal-runner format, plus: the baseline commit, the batches run and their agents, the
review perspective drawn, and what was inspected, measured, verified, excluded, blocked and left unresolved (R20).
