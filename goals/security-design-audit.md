# Goal: Security audit and design review, fix every finding

## Context

Request (user, 2026-12-23): "create a goal runner with the goal to run a security audit and a design review and fix all
findings."

Scope: the whole app (`src/`, `packages/`, `supabase/`, `csp.ts`, `index.html`, `vite.config.ts`, `.github/workflows/`,
dependencies) and every screen against `docs/ui-design.md` at 390 and 1280 px. Skills: `security-review`,
`design-review`. Hard rules: offline core and network boundary (ADR-002, ADR-126, ADR-239), translation rule, saved
designs never deleted or rewritten, no invented physical facts, no refactor (ADR-016). Stop conditions of `auto` apply:
a fix that needs an ADR, a schema or network change, or a production Supabase change is listed with its G id, not built.
Decided: screenshots through Playwright on the production preview are part of the design review.

## Agents

| Step           | Agent                        | Why                                |
| -------------- | ---------------------------- | ---------------------------------- |
| Security audit | security-scanner             | read-only report                   |
| Design review  | accessibility-tester         | a11y at both widths                |
| Design review  | mobile-responsiveness-tester | layout against `docs/ui-design.md` |
| Fix security   | vulnerability-fixer          | from the report                    |
| Fix design     | mobile-fixes-implementer     | from the report                    |
| Review         | code-reviewer                | did not write the fixes            |

## Checks

1. C1: A security audit report exists and every finding has a severity, a file:line and a status.
   - Evidence: `docs/research/2026-12-23-security-audit.md`
   - Fix agent: security-scanner
2. C2: A design review report exists for both widths and every finding has a place and a status.
   - Evidence: `docs/research/2026-12-23-design-review.md`
   - Fix agent: mobile-responsiveness-tester
3. C3: Every finding is fixed, or carries a G id with its blocker and cost.
   - Evidence: the status column of both reports.
   - Fix agent: vulnerability-fixer
4. C4: Types pass.
   - Command: `pnpm typecheck`
   - Fix agent: typescript-types-specialist
5. C5: Lint passes.
   - Command: `pnpm lint`
   - Fix agent: bug-fixer
6. C6: Format passes.
   - Command: `pnpm format:check`
   - Fix agent: bug-fixer
7. C7: Related tests pass.
   - Command: `git diff --name-only origin/main -- '*.ts' '*.tsx' '*.css' | xargs -r pnpm exec vitest related --run`
   - Fix agent: bug-fixer
8. C8: The build passes.
   - Command: `pnpm build`
   - Fix agent: bug-fixer
9. C9: Docs check passes.
   - Command: `pnpm docs:check`
   - Fix agent: technical-writer
10. C10: An independent review of the fixes has no open finding.
    - Evidence: the reviewer's findings list.
    - Fix agent: bug-fixer

## Limits

Max loops: 5

## Report

goals/reports/security-design-audit-2026-12-23.md
