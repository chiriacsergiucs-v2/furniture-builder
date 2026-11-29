# Goal: Import a GLB as the room, with optional per-wall background from the model

## Context

- Request (2026-11-29, user): "Add glb importer for the room" and "gbl importer for the room. Also allly wall background."
  Answers: scope = "1 + model's wall is to optionally use as background image for the wall, accurate fill, possible";
  wall bg = "Apply wall bg to GLB room"; research = opt in. Then: "Run the prompt, prefill with default axis and thickness".
- Objective, in order:
  A1 Import a .glb into the room: derive outline, height and walls from the mesh.
  A2 Per wall, optionally fill the wall background (ADR-145/146) with a picture rendered from the model's wall, exact fit.
  A3 Imported room walls keep the normal wall background (colour or picture) and straighten/fit.
  A4 Research first (opted in).
- Decided (prefilled by the user's word "default axis and thickness"): walls must be axis-parallel (ADR-059); a GLB wall
  that is not within a diagnostic angle is refused with a message naming the wall, never snapped silently (ADR-008).
  Wall thickness is ignored: walls stay lines (docs/adr/GAPS.md:1986); the room's inside footprint is measured.
  No tolerance, thickness or material value is invented (ADR-010): the angle tolerance is the smallest that keeps integer
  mm exact, stated in the ADR/diagnostic.
- Project profile: CLAUDE.md (rules); .claude/skills/goal-runner/SKILL.md (format); .github/workflows/ci.yml and
  package.json (checks); docs/backlog.md + `pnpm next-id` (ids); `burst` toggle on (CLAUDE.md Toggleable rules).
- Build skill: build (+ new-adr, add-model-feature, add-tests, ship-adr) — rule 8: no pending ADR covers it.
  ADR required only if `Room` (src/core/room.ts:48), schemaVersion or Dexie changes.
- Research: opted in 2026-11-29.
- Grounding (read): src/persist/gltf.ts:1-38 parseGltf/measure (exists); src/core/model3d.ts:260 checkGltf (exists);
  src/persist/models.ts:41 (exists); src/ui/Models3D.tsx:445-452 (exists); src/core/room.ts:48 Room, :114 WallFinish,
  :124 WallImage, :150 setWallFinish, :375 outlineIssues, :938 validateRoom (exist); src/ui/WallBackground.tsx
  (exists); src/ui/wallFinishTarget.ts applyWallFinish (exists); src/persist/images.ts:84 importImage (exists);
  src/ui/Project.tsx:1782 "Draw the room" (exists). Mesh → Room and model wall → wall picture: gap.
- Phases: 1 research → docs/research/2026-11-29-glb-room-import.md; 2 ADR if required; 3 core (pure, no three/React/Dexie);
  4 wall-picture render (lazy); 5 UI ("Import room from 3D model", per-wall "Use the model's wall as background");
  6 i18n; 7 tests; 8 bookkeeping; 9 ship; 10 PR.
- Hard rules: offline (ADR-002); integer mm (ADR-003); geometry only in core (ADR-004); no throw/no silent clamp (ADR-008);
  no invented facts (ADR-010); validate imports, new ids (ADR-011); Dexie never edits a shipped version (ADR-012);
  viewer lazy (ADR-014); translation rule; stable Zustand selectors; no horizontal scroll at 390 px.
- Stop conditions: ADR needs a model/Dexie change the user has not approved; deleting saved designs; network need;
  unknown physical fact; a check failing for a cause outside the work.
- Mode: burst. Skipped and logged as `burst-skipped:` debt: live-verify, full suite locally.

## Agents

| Step           | Agent                       | Why                                |
| -------------- | --------------------------- | ---------------------------------- |
| Research       | general-purpose             | reads sources (web-fetch for URLs) |
| Plan           | ecc-planner                 | read-only                          |
| Core and types | typescript-types-specialist | src/core model                     |
| Render and UI  | general-purpose             | multi-file three + React           |
| Tests          | test-writer                 | vitest, fuzz, find-it              |
| Review         | code-reviewer               | independent of the writers         |
| Review         | ecc-silent-failure-hunter   | untrusted file import              |
| Records        | technical-writer            | backlog, ADR                       |

## Checks

1. C1: Research report has all sections and at least 5 source URLs.
   - Command: `python3 -I -c "import re,sys;t=open('docs/research/2026-11-29-glb-room-import.md').read();[sys.exit(1) for h in ('Inventory','Research','Comparison','Recommendation') if '## '+h not in t];sys.exit(0 if len(re.findall(r'https?://',t))>=5 else 1)"`
   - Fix agent: general-purpose
2. C2: Core room-from-mesh function with its tests: rectangle and L-shape give exact integer-mm outline and height; off-axis wall gives a diagnostic and no throw; core imports no three/react/dexie.
   - Command: `pnpm exec vitest run tests/core-boundary.test.ts tests/room-glb.test.ts`
   - Fix agent: typescript-types-specialist
3. C3: Wall picture fills exactly the wall rectangle and the room passes validateRoom.
   - Command: `pnpm exec vitest run tests/room-glb.test.ts tests/wall-picture-fit.test.ts tests/wall-background.test.ts`
   - Fix agent: general-purpose
4. C4: Imported room walls still take colour, none and picture as before.
   - Command: `pnpm exec vitest run tests/wall-background.test.ts tests/room-surfaces.test.ts`
   - Fix agent: general-purpose
5. C5: Old projects and rooms still load.
   - Command: `pnpm exec vitest run tests/persist.test.ts tests/room.test.ts`
   - Fix agent: typescript-types-specialist
6. C6: Fuzz after geometry change.
   - Command: `FUZZ_N=30000 pnpm exec vitest run tests/fuzz.test.ts`
   - Fix agent: typescript-types-specialist
7. C7: Type-check, including Russian entries for every new text.
   - Command: `pnpm typecheck`
   - Fix agent: general-purpose
8. C8: Lint.
   - Command: `pnpm lint`
   - Fix agent: ecc-build-error-resolver
9. C9: Format.
   - Command: `pnpm format && pnpm format:check`
   - Fix agent: ecc-build-error-resolver
10. C10: Find-it at 390 and 1280 px: "Import room from 3D model" found by role and text, a GLB makes the room, the wall toggle works.
    - Command: `pnpm exec vitest run tests/find-it/room-glb.test.tsx`
    - Fix agent: test-writer
11. C11: Build and bundle budgets (three stays lazy).
    - Command: `pnpm build && pnpm exec vitest run tests/bundle-boundary.test.ts tests/precache.test.ts tests/bundle-cyrillic.test.ts`
    - Fix agent: ecc-react-build-resolver
12. C12: Docs check.
    - Command: `pnpm docs:check`
    - Fix agent: technical-writer
13. C13: Review by non-writers: findings empty or fixed and re-reviewed.
    - Evidence: code-reviewer and ecc-silent-failure-hunter reports.
    - Fix agent: general-purpose
14. C14: Backlog row with the id from `pnpm next-id`, gaps recorded, burst markers with blocker and cost, ADR shipped if one was needed.
    - Evidence: docs/backlog.md row; `pnpm gaps` ids; docs/adr-done file if any.
    - Fix agent: technical-writer
15. C15: Branch pushed and draft pull request open.
    - Evidence: PR URL.
    - Fix agent: general-purpose

## Limits

Max loops: 5

## Report

goals/reports/room-glb-import-2026-11-29.md
