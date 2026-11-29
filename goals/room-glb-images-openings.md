# Goal: Room from 3D model — read the wall images for every wall, and the door and window openings

## Context

- Request (2026-11-29, user): "Prompt to goal: It does not seem to read the walls images, or any image design at all, prompt
  to goal to fix and address any shapes and" (the sentence is cut off). Answers: images = **auto wall backgrounds** (on Use
  this room every wall gets its background picture rendered from the model, no per-wall click); shapes = **door and window
  openings**; research = **opted out by the user 2026-11-29** (reuses `docs/research/2026-11-29-glb-room-import.md`).
- Objective, in order:
  A1 Reproduce "it does not read the wall images" in a real browser with WebGL on the user's file, and find the cause.
  A2 On **Use this room**, every wall gets its background picture rendered from the model, automatically; a wall that fails
  keeps its background and says why; the per-wall button still switches one wall back.
  A3 Door and window openings found in the model become room features (kind door or window, wall, from, width, sill,
  height) in the imported room.
  A4 The room outline keeps working for the CAD file and for closed-shell scans (no regression).
- Decided: a door is an opening that reaches the floor (sill 0, as `RoomFeature.sill` says: "0 for doors"); any other
  opening is a window. No size, sill or door-height value is invented (ADR-010): all come from the model, rounded to whole
  mm. An opening the model does not show clearly is not made, and the preview says how many were found. The model has no
  embedded images (186 flat-colour materials, 487 boxes), so "image" means the wall picture rendered from the model.
- Project profile: CLAUDE.md (rules); `.claude/skills/goal-runner/SKILL.md` (format); `.github/workflows/ci.yml` and
  `package.json` (checks); `docs/backlog.md` and `pnpm next-id` (N459, G-632 next); `burst` toggle on (CLAUDE.md
  Toggleable rules); `pnpm regress <word>` runs `tools/*/find-it*.mjs` in Chromium (CLAUDE.md Commands).
- Build skill: debug (+ build, add-tests) — rule 4: a known bug first (images not read), then the feature. No ADR: no
  change to `Room`, schemaVersion or Dexie; `RoomFeature` (`src/core/room.ts:29`) already has door and window.
- Research: opted out by the user 2026-11-29.
- Grounding (read): `src/persist/gltfRoom.ts` `scanToRoom`, `drawWall`, `renderWallImage`, `frames` WeakMap (exists);
  `src/core/roomScanFrame.ts` `wallView`, `worldToPlan` (exists); `src/core/roomFloor.ts` `footprintFromFloor`, returns
  `originM` (exists); `src/ui/Project.tsx` "Use this room" (~line 1923) and the preview (exists);
  `src/ui/WallBackground.tsx` `fromModel` (per-wall button), `pick` (exists); `src/ui/roomScanHold.ts` (exists);
  `src/ui/wallFinishTarget.ts` `applyWallFinish` (exists); `src/core/room.ts:29` `RoomFeature`, `:114` `WallFinish`,
  `:124` `WallImage` (exist). Opening detection from a model, and rendering all walls in one go: gap.
- The user's file (private, not committed): `/root/.claude/uploads/833c8496-3676-5a6b-9223-d6ce6aa5e0a1/2fab4c99-living-room-v5-contrast.glb`.
  Expected from its node names, for the temporary check only (not tests): front door 1 on the west side of the hall
  (1.02 m wide), patio door 1 (1.9 m wide, sill 0), side window 1 (1.45 m wide, sill 0.55 m), front glazed opening B and
  front window A on the south wall. Unverified until measured.
- Phases → file: 1 reproduce and diagnose → `goals/reports/room-glb-images-openings-diagnosis.md` (what Chromium shows
  for `drawWall` on the user's file, with the pixel check result and the cause); 2 fix the cause; 3 core: openings from
  the model (`src/core/roomOpenings.ts`, pure); 4 glue and UI: all walls on confirm, openings in the room, preview line;
  5 i18n; 6 tests; 7 browser script `tools/room-glb/find-it.mjs`; 8 bookkeeping; 9 pull request.
- Hard rules: offline, no request (ADR-002); integer mm (ADR-003); geometry only in core (ADR-004); no throw, no silent
  clamp (ADR-008); no invented facts (ADR-010); validate imports, new ids (ADR-011); no Dexie change (ADR-012); viewer
  lazy (ADR-014); translation rule (`t()` with a Russian entry); stable Zustand selectors; no horizontal scroll at
  390 px; `tests/dead-code.test.ts` (an export used only in its own file fails CI).
- Stop conditions: a change to `Room` or the schema (needs an ADR); network; deleting saved designs; an unknown physical
  fact; a check failing for a cause outside the work. If Chromium has no WebGL in this sandbox, say so and stop at phase
  1 with what is known; do not claim the wall picture works.
- Mode: burst. Not skipped here: the browser script (check C9) because the user's complaint is about the real browser.
  Skipped and logged as `burst-skipped:` debt: live-verify on the deployed URL, local full suite.

## Agents

| Step                     | Agent                       | Why                                        |
| ------------------------ | --------------------------- | ------------------------------------------ |
| Diagnose in a browser    | problem-investigator        | root cause with Chromium and the real file |
| Core openings            | typescript-types-specialist | pure src/core code and types               |
| Glue, UI, i18n           | general-purpose             | multi-file three and React                 |
| Tests and browser script | test-writer                 | vitest and `tools/room-glb/find-it.mjs`    |
| Review                   | code-reviewer               | independent of the writers                 |
| Silent failures          | ecc-silent-failure-hunter   | untrusted file, WebGL, per-wall failures   |
| Records                  | technical-writer            | backlog row, gaps                          |

## Checks

1. C1: A diagnosis report exists with the Chromium result for `drawWall` on the user's file and the cause named.
   - Command: `python3 -I -c "import sys;t=open('goals/reports/room-glb-images-openings-diagnosis.md').read();[sys.exit(1) for h in ('## Reproduction','## Cause','## Fix') if h not in t]"`
   - Fix agent: problem-investigator
2. C2: Opening detection in core: a synthetic wall with a rectangular gap gives one window with exact wall, from, width, sill, height in mm; a gap reaching the floor gives a door; a closed wall gives none; garbage input gives none and never throws; core imports nothing from react, three or dexie.
   - Command: `pnpm exec vitest run tests/core-boundary.test.ts tests/room-openings.test.ts`
   - Fix agent: typescript-types-specialist
3. C3: The imported room carries the openings and still passes `validateRoom`; the CAD fixture and the closed-wall fixture keep their outlines and heights.
   - Command: `pnpm exec vitest run tests/room-glb.test.ts tests/room-floor.test.ts tests/room-glb-glue.test.ts tests/room.test.ts`
   - Fix agent: general-purpose
4. C4: Use this room draws every wall; one failing wall keeps its background and shows its reason; the per-wall button still works (jsdom, 390 and 1280 px, role and visible text).
   - Command: `pnpm exec vitest run tests/find-it/room-glb.test.tsx`
   - Fix agent: test-writer
5. C5: Old projects and rooms still load.
   - Command: `pnpm exec vitest run tests/persist.test.ts tests/room.test.ts tests/wall-background.test.ts tests/room-surfaces.test.ts`
   - Fix agent: typescript-types-specialist
6. C6: Type-check, including Russian entries for every new text.
   - Command: `pnpm typecheck`
   - Fix agent: general-purpose
7. C7: Lint and format.
   - Command: `pnpm lint && pnpm format && pnpm format:check`
   - Fix agent: ecc-build-error-resolver
8. C8: Dead-code guard and bundle budgets (three stays lazy).
   - Command: `pnpm build && pnpm exec vitest run tests/dead-code.test.ts tests/bundle-boundary.test.ts tests/precache.test.ts tests/bundle-cyrillic.test.ts`
   - Fix agent: ecc-react-build-resolver
9. C9: In Chromium on the production build, importing a box-room GLB, then Use this room, leaves every wall with a picture whose pixels are not the clear colour, and the openings listed (the script prints the wall count and the pixel check per wall).
   - Command: `pnpm regress room-glb`
   - Fix agent: test-writer
10. C10: Docs check and id check.
    - Command: `pnpm docs:check && python3 -I scripts/id_collision_hook.py --ci`
    - Fix agent: technical-writer
11. C11: Independent review by non-writers: findings empty or fixed and re-reviewed.
    - Evidence: `code-reviewer` and `ecc-silent-failure-hunter` reports.
    - Fix agent: general-purpose
12. C12: Backlog row with the id from `pnpm next-id`, gaps recorded for what is not built, burst markers with blocker and cost, ready pull request open.
    - Evidence: `docs/backlog.md` row, `pnpm gaps` ids, pull request link.
    - Fix agent: technical-writer

## Limits

Max loops: 5

## Report

goals/reports/room-glb-images-openings-2026-11-29.md
