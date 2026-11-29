# Goal report: Rework the New-piece wizard dialog — find a better way

- Goal: `goals/wizard-rework.md`
- Date: 2026-11-29
- Loops: 2 of 5
- Result: all command checks pass; manual checks have evidence except C16 (CI on the pull request, pending when this
  report was written)

## Checks

| Id  | Result | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                       | Last changed |
| --- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| C1  | PASS   | spec check, exit 0 (`goals/reports/wizard-rework-checks.json`)                                                                                                                                                                                                                                                                                                                                                                 | loop 1       |
| C2  | MANUAL | AskUserQuestion 2026-11-29, answer "C1′ One live form (Recommended)"; quoted in ADR-310 Context; prototype https://claude.ai/artifact/283A73JEF7YPfwWnpzCJWE on its `Design:` line                                                                                                                                                                                                                                              | loop 1       |
| C3  | PASS   | ADR check, exit 0 (run before ship; ADR now in `docs/adr-done/`, which the glob also matches)                                                                                                                                                                                                                                                                                                                                  | loop 1       |
| C4  | PASS   | `pnpm exec vitest run tests/wizard.test.ts tests/wizard-findings.test.ts`, exit 0                                                                                                                                                                                                                                                                                                                                              | loop 1       |
| C5  | PASS   | jsdom find-it, exit 0; after the default flip `pnpm exec vitest run tests/find-it …` 124 files, 579 tests passed                                                                                                                                                                                                                                                                                                               | loop 2       |
| C6  | PASS   | dead-code, spacing-tokens, core-boundary tests, exit 0                                                                                                                                                                                                                                                                                                                                                                         | loop 1       |
| C7  | PASS   | `pnpm typecheck`, exit 0                                                                                                                                                                                                                                                                                                                                                                                                       | loop 2       |
| C8  | PASS   | `pnpm lint`, exit 0                                                                                                                                                                                                                                                                                                                                                                                                            | loop 2       |
| C9  | PASS   | `pnpm format && pnpm format:check`, exit 0                                                                                                                                                                                                                                                                                                                                                                                     | loop 2       |
| C10 | PASS   | `pnpm build` + bundle tests, exit 0                                                                                                                                                                                                                                                                                                                                                                                            | loop 2       |
| C11 | PASS   | `pnpm regress wizard --no-build` 3/3; log has `PASS 360`, `PASS 390`, `PASS flag-off`. After the flip, 10 scripts that open the wizard: 7 pass; editor-nav, piece-safety and texts-and-controls fail identically on main d06ca71 (G-636)                                                                                                                                                                                       | loop 2       |
| C12 | PASS   | `pnpm docs:check`, exit 0                                                                                                                                                                                                                                                                                                                                                                                                      | loop 2       |
| C13 | MANUAL | ecc-react-reviewer: 2 low (live line per keystroke → fixed; 44 px head button → `--control-h` is 44 px on coarse pointers, `src/styles.css:96-98`). code-reviewer: 1 low (red strip before a type → fixed). Re-review by code-reviewer: fixes correct; 1 low (settle not asserted) → test added                                                                                                                                | loop 2       |
| C14 | MANUAL | AskUserQuestion 2026-11-29, answer "On by default, old behind switch (Recommended)"; built in commit "wizard: one form on by default, the stepper behind the More switch"                                                                                                                                                                                                                                                      | loop 2       |
| C15 | MANUAL | backlog row N462 with slices, counts and `burst-skipped:` markers; ADR-310 shipped (`docs/adr-done/`), ship commit second-to-last, this report last                                                                                                                                                                                                                                                                            | loop 2       |
| C16 | MANUAL | branch pushed; pull request and its CI cited in the final reply                                                                                                                                                                                                                                                                                                                                                                | loop 2       |

## Still failing

- G-636: three browser scripts outside the wizard (editor-nav, piece-safety, texts-and-controls) time out on main as
  well. Blocker: stale against UI changes before ADR-310. Unblocks: update each script. Cost: M.

## Changed files

`src/store/useNewWizard.ts`, `src/ui/WizardForm.tsx`, `src/ui/wizardParts.tsx`, `src/ui/Wizard.tsx`,
`src/ui/shell/MoreMenu.tsx`, `src/styles.css`, `packages/i18n/src/ru/shell.ts`, `tests/find-it/setup.tsx`,
`tests/find-it/wizard-rework.test.tsx`, `tools/lib/harness.mjs`, `tools/wizard-rework/find-it.mjs`,
`tools/wizard/find-it.mjs`, `tools/wizard-findings/find-it.mjs`, `docs/research/2026-11-29-wizard-rework.md`,
`docs/adr-done/ADR-310-rework-the-new-piece-wizard-dialog.md`, `docs/adr/README.md`, `docs/backlog.md`,
`docs/adr/GAPS.md`.

## Agents per loop

- Loop 1: general-purpose (spec), general-purpose (slices 1–5 and tests), ecc-react-reviewer, code-reviewer.
- Loop 2: main session (review fixes, default flip), code-reviewer (re-review).
