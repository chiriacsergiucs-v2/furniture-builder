# Goal: Rework the New-piece wizard dialog — find a better way

## Context

- Request (2026-11-29, user): "revise ui wizard for a new piece, find a better way".
  Answers (approved by the user 2026-11-29): research = opt out; scope = the wizard dialog only (`src/ui/Wizard.tsx`
  and what it renders), entry points unchanged; concept gate = always stop for the user's pick before building; old UI =
  ask at the end (new UI behind a flag, default flip asked with AskUserQuestion).
- Objective, in order:
  - A1 Findings from the repo: parity inventory of everything the wizard does today, baseline (taps per top task,
    share of the dialog the preview keeps), named pain points.
  - A2 "Find a better way": 4–6 whole-dialog concepts plus the current wizard as B0, scored and doubted.
  - A3 The user picks the concept (gate) before any build.
  - A4 Build the picked concept in slices behind a device flag, with parity: every type, step, field, suggestion card,
    problem, Review, reopen ("Open in wizard" → "Update piece") and "Add a piece" to a project still works.
  - A5 The old wizard stays reachable; the default flip is asked at the end.
- Project profile (read 2026-11-29):
  - Instructions: `CLAUDE.md` (rules, checks, modes, toggles, reply shape).
  - Goal runner: `.claude/skills/goal-runner/SKILL.md` (format, `run-checks.mjs`); goals in `goals/`, reports in
    `goals/reports/`.
  - Skills: `.claude/skills/ui-rework/SKILL.md` (primary), `new-adr`, `add-tests`, `ship-adr`, `build`.
  - Agents: `.claude/agents/` (names below all exist).
  - Checks: `.github/workflows/ci.yml`, `package.json`, CLAUDE.md _Verify before done_.
  - Automation: `.claude/settings.json` hooks — id collision on push (`pnpm next-id`), gaps Stop hook, retired-name hook.
  - Modes/toggles: `burst` on, `auto-open-pr` on, `find-it-jsdom-default` on, `browser-on-demand` on (CLAUDE.md
    _Toggleable rules_).
  - Records: `docs/backlog.md` (one row), `pnpm gaps add` (G ids), ADRs in `docs/adr/` → `docs/adr-done/`.
  - Landing: session branch, one pull request (ui-rework exception to _General conduct_ 5), burst automerge when CI is
    green.
  - Reply: R4 outcome first, **Decided**, **Skipped this iteration** with G ids.
- Build skill: ui-rework (+ new-adr, add-tests, ship-adr) — rule 6: redesign of a whole flow (the wizard dialog). No
  pending ADR covers it (ADR-044, ADR-191, ADR-194 are implemented, `docs/adr-done/`).
- Overrides of ui-rework (approved by the user 2026-11-29):
  - Step 1.3 Research (WebSearch, 8–12 products): skipped — research opted out. Concepts come from repo findings,
    `docs/ui-design.md` and earlier wizard critiques (ADR-191, ADR-194).
  - Step 2 gate: always stop after the spec and prototype for the user's pick, whatever the margin.
  - Step 5: unchanged (ask at the end).
- Research: opted out by the user 2026-11-29.
- Orchestration: the main session runs the loop with `goal-runner`; the Agents table replaces separate agent picking.
- Grounding (each read 2026-11-29):
  - `src/ui/Wizard.tsx:594` `WizardDialog` — the dialog; `:639` title "New piece" / "Wizard: {name}";
    `:682` `Wizard` — the step form (`load`, `addPiece` from the store, project boards for Board, ADR-164);
    `:503` `Card`, `:540` `Suggestions` — combination cards; `:464` `PreviewPicture`; `:477` `ProblemList`.
  - `src/core/wizard/engine.ts:56` `visibleSteps`, `:64` `visibleFields`, `:93` `withType`, `:124` `fieldProblems`,
    `:207` `check`, `:251` `createPiece`, `:292` `reopenAnswers`, `:306` `editedSinceWizard`, `:319` `nextOpenStep`.
  - `src/core/wizard/steps.ts:331` step fields from Name/category/board, `:373` Construction type, `:376` divisions,
    `:439` contents, `:471` fronts, `:545` base, `:587` carcass, `:611` frame, `:674` desk, `:743` bed.
  - `src/core/wizard/registry.ts:55` `CONSTRUCTION_TYPES` (cabinet `:57`, shelving `:97`, wardrobe `:130`, bed `:165`,
    table `:190`, …) with suggestion generators per step.
  - Entry points (unchanged): `src/ui/App.tsx:82` `openWizard`; `src/ui/Dialogs.tsx:133` and `src/ui/Project.tsx:1489`
    "New piece, step by step"; `src/ui/CatalogPage.tsx:527` "New piece".
  - Flag pattern to copy: `src/store/useCanvasEditor.ts:10` (`fb:canvasEditor`, localStorage) and its toggle in
    `src/ui/shell/MoreMenu.tsx:327`.
  - Existing acceptance to keep green: `tests/wizard.test.ts`, `tests/wizard-findings.test.ts`,
    `tests/find-it/wizard.test.tsx`, `tests/find-it/wizard-labels.test.tsx`, `tools/wizard/find-it.mjs`,
    `tools/wizard-findings/find-it.mjs`.
  - Gap: a second wizard UI and its flag (`fb:newWizard`) — not found in the repo.
- New files, fixed names:
  - Spec: `docs/research/2026-11-29-wizard-rework.md` with headings `## Inventory`, `## Baseline`, `## Concepts`,
    `## Scores`, `## Doubt log`, `## Recommendation`, `## Parity`.
  - Flag hook: `src/store/useNewWizard.ts` (key `fb:newWizard`), toggle in More, read through that one hook.
  - Umbrella ADR: `docs/adr/ADR-NNN-rework-the-new-piece-wizard-dialog.md` (NNN from `pnpm next-id`), slices as
    sections, `Done when` ≤ 8 items, `- Acceptance: browser`, `Design:` line with the spec and prototype links.
  - Browser find-it: `tools/wizard-rework/find-it.mjs`, printing `PASS 360`, `PASS 390` and `PASS flag-off`.
  - jsdom find-it: `tests/find-it/wizard-rework.test.tsx` (390 and 1280 px, `tests/find-it/setup.tsx`).
- Phases → files:
  1. Findings (no web research) → spec `## Inventory`, `## Baseline`.
  2. Concepts, scores (ui-rework default weights), ≤ 5 doubt rounds → spec `## Concepts`, `## Scores`,
     `## Doubt log`, `## Recommendation`, `## Parity`; prototype published as an Artifact. **Stop: the user picks.**
  3. Umbrella ADR (`new-adr`), branch work stays on the session branch.
  4. Slice 1: flag + frame that re-hosts the current wizard unchanged. Slices 2..n: one per new interaction, re-using
     engine functions above (no geometry in UI, ADR-004). Each slice: find-it updated, every earlier script re-run.
  5. Old UI: AskUserQuestion on the default flip; `pnpm gaps add` until answered.
  6. Backlog row, `ship-adr` as second-to-last commit, evidence commit last, push, one pull request.
- Hard rules touched: translation rule (`t()` + `packages/i18n/src/ru/<area>.ts`; data text `tr()`); ADR-004 (geometry
  only from core/`buildModel()`); ADR-008 (problems never hidden or softened; errors keep blocking Create); ADR-010 (no
  invented sizes or hardware facts in concepts); ADR-011 (wizard answers saved in `Design.wizard.answers` keep their
  shape — a shape change is a stop); ADR-012 (no Dexie change); ADR-002 (no network); stable Zustand selectors; focus
  visible; no horizontal scroll at 390 px; 44 px targets; single-tap alternative to every drag (WCAG 2.2 SC 2.5.7).
- Stop conditions: the user has not picked a concept (phase 2); the concept needs a change to `src/core/types.ts`, the
  design document, `Design.wizard.answers` shape or Dexie; deleting or rewriting saved designs; network need; an
  unknown physical fact; a check failing for a cause outside the work; removing the old UI without the user's answer.
- Mode: burst on. Logged as `burst-skipped:` debt with blocker and cost on the backlog row: live-verify after deploy;
  `skip-review` stage 03; local full suite (CI runs it). Not skipped: find-it (the rework's acceptance, required by
  ui-rework step 13), `ship-adr`, typecheck, lint, format, build, docs:check, related tests.

## Agents

| Step                 | Agent                    | Why                                     |
| -------------------- | ------------------------ | --------------------------------------- |
| Findings, inventory  | ecc-code-explorer        | read-only trace of the wizard flow      |
| Concepts and scoring | ecc-planner              | read-only design comparison             |
| Accessibility doubt  | ecc-a11y-architect       | WCAG 2.2 challenges in the doubt rounds |
| Flag, frame, slices  | general-purpose          | multi-file React + store                |
| Tests                | test-writer              | vitest, jsdom and browser find-it       |
| Review               | ecc-react-reviewer       | hooks, selectors, render cost           |
| Review               | code-reviewer            | independent of the writers              |
| Records              | technical-writer         | spec, ADR, backlog row                  |
| Build errors         | ecc-react-build-resolver | Vite build and bundle budgets           |

## Checks

1. C1: Spec has every required section and at least 15 file:line citations.
   - Command: `python3 -I -c "import re,sys;t=open('docs/research/2026-11-29-wizard-rework.md').read();[sys.exit(1) for h in ('Inventory','Baseline','Concepts','Scores','Doubt log','Recommendation','Parity') if '## '+h not in t];sys.exit(0 if len(re.findall(r'[\w/.-]+\.(?:ts|tsx|md):\d+',t))>=15 else 1)"`
   - Fix agent: technical-writer
2. C2: The user picked the concept after seeing the spec and prototype (A3 gate).
   - Evidence: AskUserQuestion answer quoted in the ADR `Context` with date; prototype Artifact URL in the ADR `Design:` line.
   - Fix agent: technical-writer
3. C3: Umbrella ADR exists with the fixed slug, `- Acceptance: browser`, a `Design:` line and at most 8 `Done when` items.
   - Command: `python3 -I -c "import glob,re,sys;f=glob.glob('docs/adr*/ADR-*-rework-the-new-piece-wizard-dialog.md');t=open(f[0]).read() if len(f)==1 else sys.exit(1);sys.exit(0 if '- Acceptance: browser' in t and 'Design:' in t and 1<=len(re.findall(r'^- \[[ x]\]',t,re.M))<=8 else 1)"`
   - Fix agent: technical-writer
4. C4: Wizard engine and earlier wizard fixes still pass (parity of rules).
   - Command: `pnpm exec vitest run tests/wizard.test.ts tests/wizard-findings.test.ts`
   - Fix agent: general-purpose
5. C5: jsdom find-it: old wizard (flag off) and new wizard (flag on) found by role and text at 390 and 1280 px; every type creates a piece; reopen → "Update piece"; "Add a piece" joins the project.
   - Command: `pnpm exec vitest run tests/find-it/wizard.test.tsx tests/find-it/wizard-labels.test.tsx tests/find-it/wizard-rework.test.tsx`
   - Fix agent: test-writer
6. C6: Guards: dead code and spacing tokens.
   - Command: `pnpm exec vitest run tests/dead-code.test.ts tests/spacing-tokens.test.ts tests/core-boundary.test.ts`
   - Fix agent: general-purpose
7. C7: Type-check, including Russian entries for every new text.
   - Command: `pnpm typecheck`
   - Fix agent: typescript-types-specialist
8. C8: Lint.
   - Command: `pnpm lint`
   - Fix agent: ecc-build-error-resolver
9. C9: Format.
   - Command: `pnpm format && pnpm format:check`
   - Fix agent: ecc-build-error-resolver
10. C10: Build and bundle budgets.
    - Command: `pnpm build && pnpm exec vitest run tests/bundle-boundary.test.ts tests/precache.test.ts tests/bundle-cyrillic.test.ts`
    - Fix agent: ecc-react-build-resolver
11. C11: Browser find-it for every slice plus every earlier wizard script, on the production build (360 and 390 px, flag off and on, no horizontal scroll).
    - Command: `pnpm regress wizard --no-build && grep -q "PASS 360" regress-report/wizard-rework__find-it.log && grep -q "PASS 390" regress-report/wizard-rework__find-it.log && grep -q "PASS flag-off" regress-report/wizard-rework__find-it.log`
    - Note: runs after C10 (reuses `dist/`); `pnpm regress` is on request only (CLAUDE.md _Commands_) — the user's word to run this goal is that request. Log name from `tools/regress.mjs:177`.
    - Fix agent: test-writer
12. C12: Docs check (ADR, index, ids).
    - Command: `pnpm docs:check`
    - Fix agent: technical-writer
13. C13: Review by non-writers: findings empty, or fixed and re-reviewed.
    - Evidence: ecc-react-reviewer and code-reviewer reports on the branch diff.
    - Fix agent: general-purpose
14. C14: Old-UI default asked; answer recorded, or a G id while open.
    - Evidence: AskUserQuestion answer, or `pnpm gaps add` output with its G id.
    - Fix agent: technical-writer
15. C15: Backlog row (id from `pnpm next-id`) with a line per slice, test counts, `burst-skipped:` markers with blocker and cost; ADR shipped by `ship-adr` as the second-to-last commit.
    - Evidence: `docs/backlog.md` row; `docs/adr-done/ADR-*-rework-the-new-piece-wizard-dialog.md` with Status Implemented; `git log -2 --format=%s`.
    - Fix agent: technical-writer
16. C16: Branch pushed, one pull request open; CI green on its head before burst automerge.
    - Evidence: PR URL and CI run id.
    - Fix agent: general-purpose

Ask → check: A1 → C1; A2 → C1; A3 → C2; A4 → C3, C4, C5, C6, C10, C11, C13; A5 → C5 (flag-off), C11, C14.
Standard block: C7–C10, C12. Evidence-only asks: A3 (a user decision; no command can prove it).

## Limits

Max loops: 5

## Report

goals/reports/wizard-rework-2026-11-29.md
