# ADR-310: Rework the New-piece wizard dialog as one live form

- Status: Implemented
- Date: 2026-11-29
- Implemented: 2026-11-29
- Depends on: ADR-044, ADR-046, ADR-107, ADR-118, ADR-191, ADR-194
- Design: docs/research/2026-11-29-wizard-rework.md, https://claude.ai/artifact/283A73JEF7YPfwWnpzCJWE
- Backlog: N462
- Acceptance: browser

## Context

The user asked (2026-11-29): "revise ui wizard for a new piece, find a better way". The goal file
`goals/wizard-rework.md` runs the `ui-rework` flow on the wizard dialog only (`src/ui/Wizard.tsx`); the entry points
stay. Research was opted out by the user; the findings, concepts, scores and doubt log are in the spec
(`docs/research/2026-11-29-wizard-rework.md`).

Main pain points (spec, _Baseline_): on a phone the preview sits below the fields and scrolls away
(`src/styles.css:4339-4345`); a cabinet or wardrobe walks 8 steps and the commit button exists only on Review
(`src/ui/Wizard.tsx:1050-1061`); Next moves by position and ignores steps a card already answered
(`src/ui/Wizard.tsx:802`); problems show in three places (`src/ui/Wizard.tsx:908-918`, `:988-993`, `:1013-1015`).

The concept C1′ (one live form) scored 83 % against C5 Quick and Advanced at 77 % and the current stepper at 69 %. The
margin is under the 10 % gate, so the user picked: "C1′ One live form" (AskUserQuestion, 2026-11-29).

## Decision

Behind a device flag `fb:newWizard` (`src/store/useNewWizard.ts`, the same pattern as `src/store/useCanvasEditor.ts`,
a switch in More; on by default since the user's pick 2026-11-29, "On by default, old behind switch"), the wizard dialog renders one live form:

1. **Flag and frame.** `WizardDialog` keeps its close guard, draft, reopen and Add to project; with the flag on it hosts
   the new form, with the flag off the old stepper unchanged.
2. **One form.** The type radios first, then every visible step (`visibleSteps`) as a section with its fields through
   the existing field component; the step rail becomes a jump index; the commit button ("Create piece", "Add to
   project", "Update piece") sits in the footer from the start with the existing guard; Checks and the parts summary are
   the last section.
3. **Sticky preview.** On a phone a strip at the top of the body (picture, size, problem count); on desktop the side
   column as today. Problems from every section are counted in the strip and listed in Checks, never hidden (ADR-008).
4. **Card gallery.** The type's suggestion cards right under the type radios; later steps' cards behind a per-section
   "Suggestions for this step" disclosure, computed only when opened; using a card keeps today's covered-steps rule.
5. **Parity of the edges.** Draft offer and save (shape unchanged), reopen notice, focus to the section heading,
   live-region size line.

All geometry, options, ranges and problems still come from `src/core/wizard/engine.ts` and `suggest.ts` (ADR-004). The
stored answers (`Design.wizard.answers`), the draft shape and Dexie do not change: no model, document or storage change.

## Alternatives considered

- **C5 Quick and Advanced** (77 %) — Advanced keeps every pain point of the stepper and doubles the parity surface.
- **Keep the stepper and fix in place** (69 %) — the commit button and preview placement are structural to the stepper.
- **C4 one question at a time** (68 %), **C2 tap regions on the preview** (60 %) — longer walks, or targets under 44 px
  and no compartments for most types (spec, _Scores_).

## Scope

- In scope: the wizard dialog body and footer, the flag and its More switch, the find-it tests.
- Out of scope: the entry points (New, Project "Add a piece", Catalog "New piece"); removing the stepper (the user
  kept it behind the switch, 2026-11-29); Android Back asking before close (no history entry exists today, spec
  _Doubt log_).

## Consequences

- Positive: a default piece in 2 taps instead of 8 (task analysis, spec _Baseline_); the preview stays in view; one
  place for problems.
- Negative / risks: a long page for cabinet and wardrobe; the strip competes with the soft keyboard (unverified on a
  device); two UIs to keep while the flag exists.
- Harder to change later: nothing stored changes, so the flag can be removed either way.

## Done when

- [x] The flag `fb:newWizard` exists, on by default (user 2026-11-29), with a switch in More; flag off shows the old
      stepper unchanged.
- [x] Flag on: every construction type renders as one form with its sections, and creates a piece from the footer.
- [x] The preview strip stays in view on a phone and shows the problem count; Checks lists every problem.
- [x] The type's cards show under the type radios; a later step's cards open from its section; a card fills the form.
- [x] Reopen ("Update piece"), Add to project and the draft work with the flag on.
- [x] Every new text has its Russian entry (`pnpm typecheck`).
- [x] Find-it passes from the bare app: `tests/find-it/wizard-rework.test.tsx` at 390 and 1280 px and
      `tools/wizard-rework/find-it.mjs` at 360 and 390 px, flag off and on; the earlier wizard scripts still pass.
