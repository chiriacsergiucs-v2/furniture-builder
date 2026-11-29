# Goal: Easier room creation and wall editing (research, ADR, build)

## Context

User request 2026-11-29: room creation and editing are rough. Research how room and kitchen planners create rooms and
edit walls, then build what fits, in order: (a) easier room creation, (b) easier editing of any wall, including drag in
the 3D viewer where it helps.

- Build skill: `ui-rework` (+ `new-adr`, `add-storage-version`, `add-model-feature`, `ship-adr`) — rule 6: rework of
  the room creation and wall editing flow. goal-runner runs it; no flow, pick or maker.
- `ui-rework` overrides approved by the user 2026-11-29: research at most 5 platforms; find-it at 390 and 1280 px; no
  device flag. Every other step runs.
- Angled walls and a 15° snap: research decides, with the reason, under **Decided** (user 2026-11-29). Walls are
  axis-aligned today (ADR-059); angled walls supersede that part of ADR-059 in the umbrella ADR.
- Checks are ordered by dependency; fix early checks before later ones.
- New files the agents create: `tests/room-migration.test.ts`, `tests/room-walls.test.ts`,
  `tools/room-create/find-it.mjs`, `tools/wall-edit/find-it.mjs`, `tools/wall-drag-3d/find-it.mjs`. Each find-it script
  prints `width 390` and `width 1280` when it starts testing that width.
- ADR file name is fixed: `ADR-NNN-room-wall-editing.md` (NNN from `pnpm next-id`).

Read first: `CLAUDE.md`, `docs/backlog.md` (grep room, wall), `docs/adr/README.md`, `docs/product/product-context.md`,
`docs/architecture.md`, `docs/ui-design.md`, `.claude/skills/ui-rework/SKILL.md`,
`docs/adr-done/ADR-058-the-project-has-a-room-walls-doors-windows-and-obstacles-chec.md`,
`docs/adr-done/ADR-059-draw-the-floor-plan-in-2d-axis-aligned-l-u-and-alcove-rooms.md`,
`docs/adr-done/ADR-014-the-front-elevation-is-the-editing-surface-3d-is-a-non-autho.md`.

Starting points (each read 2026-11-29; the inventory confirms and extends them):

- `src/core/room.ts:48` `Room` (height, outline of corners, features, shape, finishes); on the project at
  `src/core/projectDoc.ts:402`.
- `src/core/room.ts:50` walls parallel to x or z only (ADR-059).
- `src/core/room.ts:164` `RoomShape` rectangle / l-shape / u-shape / alcove; `shapeOutline` `:203`,
  `suggestRoomSize` `:188`, `checkRoomSizes` `:256`; UI `src/ui/Project.tsx:1730`.
- `src/core/room.ts:883` `snapCorner` (axis-aligned, 10 mm, closes within 50 mm); `closeOutline` `:896`; store
  `src/store/designRoomActions.ts:63`, `:78`.
- `src/core/room.ts:864` `setWallLength` (stretches the room, stays square); UI `src/ui/Project.tsx:1913`;
  `length <= 0` returns the room unchanged (`:869`), ADR-008 status unverified.
- `src/core/room.ts:18` `DEFAULT_ROOM_HEIGHT = 2500`.
- `src/core/room.ts:29` `RoomFeature` (door, window, obstacle, pipe, outlet) on a wall by index (`from`, `width`,
  `sill`, `height`).
- Wall thickness: not found in the repo.

Anything else the repo does not show: "not found in the repo".

Phases:

1. Inventory + research → `docs/research/2026-11-29-room-editing.md`:
   - `## Inventory`: every room and wall feature, each marked `exists (file:line)` or `gap`; every open backlog row
     and G id about rooms.
   - `## Research`: one `###` section per platform (IKEA kitchen planner, Planner 5D, RoomSketcher, Floorplanner,
     SketchUp; replace any unavailable one), each finding with a source URL, `unverified` where unconfirmed: creation
     (templates, drawn walls, typed dimensions, rectangle, L-shape), wall editing (length, height, thickness, angle,
     split, delete, doors, windows), direct manipulation (2D/3D handles, snapping, live labels, numeric entry while
     dragging), touch (drag vs orbit/pan, target size).
   - `## Comparison`: table feature × platform × exists/gap here × fit (phone-first, offline, integer mm) × effort
     (S/M/L).
   - `## Recommendation`: one creation concept, one wall-editing concept; the "3D drag vs 2D handles" verdict; the
     angled-walls verdict (keep axis-aligned or supersede ADR-059), each with the reason.
   - `## Edit rules`: undo/redo for every wall edit; cabinets and openings on a moved or shrunk wall (diagnostic, no
     silent clamp); re-indexing of `RoomFeature.wall` when a wall is split or deleted; migration of saved rooms; snap
     10 mm (and 15° if angles are picked); cut list, print, Fusion export impact, each affected or not with evidence.
2. ADR via `new-adr`: model, design document, ADR-014 exception (wall drag in 3D), and ADR-059 (superseded in part,
   or kept with the reason); header `- Acceptance: browser`.
3. Build: slices creation → wall editing → 3D drag, each with its find-it script against the production preview.
4. One backlog row; `pnpm gaps add` per unbuilt item; `ship-adr`; draft PR.

Hard rules: ADR-014 (exception named in the ADR); ADR-011/012 (bump `schemaVersion`, keep old readers, never rewrite
saved designs); ADR-003 integer mm, x width, y height from floor, z depth from back; ADR-004 geometry only in
`src/core` via `buildModel()`; ADR-008 diagnostics, never throw or clamp silently; ADR-002 offline, web for research
only; translation rule (`t()` → `packages/i18n/src/ru/<area>.ts`, `tr()` → `ru/data-*.ts`, `pt()` →
`print-text.ts`); no horizontal scroll at 390 px; focus visible; copy mechanisms only, never branding, artwork or
look; ADR-010 never invent physical facts; implemented ADRs are not edited (a changed decision gets a new ADR).

Stop conditions: default wall thickness (not in the repo) → ask, never pick; anything that deletes or rewrites saved
designs; a check failing for a cause outside this work.

Mode: normal; merge on the user's word or burst automerge. Find-it is required even while `burst` is on. Live-verify
after merge is skipped under burst: log
`burst-skipped: live-verify room creation and wall editing (burst, 2026-11-29; blocker: burst skips live-verify; cost: S)`
on the backlog row.

## Agents

| Step              | Agent                       | Why                                                 |
| ----------------- | --------------------------- | --------------------------------------------------- |
| Inventory         | ecc-code-explorer           | Read-only trace with file:line                      |
| Research          | general-purpose             | Needs WebSearch, writes the report                  |
| Picks, edit rules | main session                | Orchestrator decisions (_Always pick_)              |
| ADR               | main session                | `new-adr`                                           |
| Model             | general-purpose             | `add-model-feature`, `add-storage-version`          |
| Types             | typescript-types-specialist | Document types and readers                          |
| UI slices         | general-purpose             | `ui-rework` §4; mobile-fixes-implementer for 390 px |
| Tests             | test-writer                 | Unit tests and find-it scripts                      |
| Review            | code-reviewer               | Did not write the code                              |
| UI review         | ecc-react-reviewer          | Hooks, gestures, a11y                               |

## Checks

1. C1: The research report is complete: five sections, ≥ 5 platform sections, ≥ 5 source URLs, ≥ 5 file:line
   citations, exists/gap marks, an effort column, the 3D-vs-2D and angled-walls verdicts and all edit-rule items.
   - Command: `f=docs/research/2026-11-29-room-editing.md; for h in Inventory Research Comparison Recommendation 'Edit rules'; do grep -q "^## $h" "$f" || { echo "missing section: $h"; exit 1; }; done; test "$(grep -c '^### ' "$f")" -ge 5 || { echo "platforms < 5"; exit 1; }; test "$(grep -c 'https://' "$f")" -ge 5 || { echo "urls < 5"; exit 1; }; test "$(grep -cE '[A-Za-z0-9_/.-]+\.(ts|tsx|mjs):[0-9]+' "$f")" -ge 5 || { echo "file:line < 5"; exit 1; }; grep -q 'exists (' "$f" && grep -qiw 'gap' "$f" || { echo "no exists/gap marks"; exit 1; }; grep -qE '\| *(S|M|L) *\|' "$f" || { echo "no effort column"; exit 1; }; grep -qi '3D drag' "$f" && grep -qi 'ADR-059' "$f" || { echo "missing verdict"; exit 1; }; for k in undo diagnostic index migration snap Fusion; do grep -qi "$k" "$f" || { echo "edit rule missing: $k"; exit 1; }; done`
   - Fix agent: general-purpose
2. C2: The umbrella ADR exists, has `- Acceptance: browser`, names ADR-014 and ADR-059.
   - Command: `a=$(ls docs/adr/ADR-*-room-wall-editing.md docs/adr-done/ADR-*-room-wall-editing.md 2>/dev/null | head -1); test -n "$a" && grep -q -- '- Acceptance: browser' "$a" && grep -q 'ADR-014' "$a" && grep -q 'ADR-059' "$a"`
   - Fix agent: general-purpose
3. C3: Saved rooms from the current schema load unchanged under the new reader; no saved design is rewritten.
   - Command: `pnpm exec vitest run tests/room-migration.test.ts`
   - Fix agent: test-writer
4. C4: Every wall edit (length, height, split, delete, and angle if picked) undoes and redoes in the store; a wall
   that moves or shrinks under a cabinet or opening yields a diagnostic, never a silent clamp; splitting or deleting a
   wall re-indexes or flags every `RoomFeature` on later walls; a length `<= 0` yields a diagnostic, not a silent
   no-op.
   - Command: `pnpm exec vitest run tests/room.test.ts tests/room-presets.test.ts tests/room-walls.test.ts`
   - Fix agent: general-purpose
5. C5: Fuzz passes after the geometry change.
   - Command: `FUZZ_N=30000 pnpm exec vitest run tests/fuzz.test.ts`
   - Fix agent: bug-fixer
6. C6: Slice 1, room creation, is found by role and visible text at 390 and 1280 px on the production build.
   - Command: `mkdir -p goals/reports; l=goals/reports/room-create.log; bash tools/mobile-middle/with-preview.sh 'node tools/room-create/find-it.mjs "$URL"' > "$l" 2>&1; s=$?; tail -20 "$l"; test $s -eq 0 && grep -q 'width 390' "$l" && grep -q 'width 1280' "$l"`
   - Fix agent: general-purpose
7. C7: Slice 2, wall editing (length, height, split, delete, typed numbers, 10 mm snap, angle if picked), is found and
   works at 390 and 1280 px, and Undo then Redo taps restore each edit.
   - Command: `mkdir -p goals/reports; l=goals/reports/wall-edit.log; bash tools/mobile-middle/with-preview.sh 'node tools/wall-edit/find-it.mjs "$URL"' > "$l" 2>&1; s=$?; tail -20 "$l"; test $s -eq 0 && grep -q 'width 390' "$l" && grep -q 'width 1280' "$l"`
   - Fix agent: general-purpose
8. C8: Slice 3, wall drag in 3D: the wall moves in 10 mm steps with a live dimension label, the camera does not orbit
   or pan during the drag, and the page has no horizontal scroll at 390 px.
   - Command: `mkdir -p goals/reports; l=goals/reports/wall-drag-3d.log; bash tools/mobile-middle/with-preview.sh 'node tools/wall-drag-3d/find-it.mjs "$URL"' > "$l" 2>&1; s=$?; tail -20 "$l"; test $s -eq 0 && grep -q 'width 390' "$l" && grep -q 'width 1280' "$l"`
   - Fix agent: general-purpose
9. C9: Type-check passes (also proves every new `t()` key has its Russian entry).
   - Command: `pnpm typecheck`
   - Fix agent: typescript-types-specialist
10. C10: Lint passes.
    - Command: `pnpm lint`
    - Fix agent: general-purpose
11. C11: Format passes.
    - Command: `pnpm format:check`
    - Fix agent: general-purpose
12. C12: Unit and jsdom tests pass (CI runs them again).
    - Command: `pnpm test`
    - Fix agent: test-writer
13. C13: Production build passes.
    - Command: `pnpm build`
    - Fix agent: ecc-react-build-resolver
14. C14: Docs check passes.
    - Command: `pnpm docs:check`
    - Fix agent: technical-writer
15. C15: No id the branch added collides with `origin/main`.
    - Command: `python3 -I scripts/id_collision_hook.py --ci`
    - Fix agent: technical-writer
16. C16: The review agents report no open issues.
    - Evidence: `code-reviewer` and `ecc-react-reviewer` (not the writing agents) review the branch diff against the
      ADR and CLAUDE.md, and confirm: every new `tr()` text has its `ru/data-*.ts` entry and every new `pt()` text its
      Russian and English entries; no branding, artwork or exact look is copied; no code path deletes or rewrites saved
      designs; ADR-059 and ADR-014 are not edited. Each findings list is empty, or every finding is fixed and
      re-reviewed.
    - Fix agent: general-purpose
17. C17: Bookkeeping: one backlog row for the work with the `burst-skipped:` live-verify marker while burst is on;
    every unbuilt item has a G id from `pnpm gaps add`; the report states cut list, print and Fusion export impact with
    evidence.
    - Evidence: `git diff origin/main -- docs/backlog.md docs/adr/GAPS.md` and the report's `## Edit rules` impact list.
    - Fix agent: technical-writer
18. C18: The ADR is shipped (`ship-adr`): in `docs/adr-done/` with Status Implemented.
    - Command: `a=$(ls docs/adr-done/ADR-*-room-wall-editing.md 2>/dev/null | head -1); test -n "$a" && grep -q 'Status: Implemented' "$a"`
    - Fix agent: technical-writer
19. C19: One draft pull request from the session branch holds the report, the ADR and the three slices as separate
    commits.
    - Evidence: the pull request URL and its commit list.
    - Fix agent: general-purpose

## Limits

Max loops: 5

## Report

goals/reports/room-wall-editing-2026-11-29.md

Final reply per CLAUDE.md: opens with where to click and whether live (R4; "not live-verified" while burst skips it),
then **Decided** (numbered picks), then **Skipped this iteration** (G id, blocker, cost S/M/L). Opens with
`PARTIAL: X of Y checks pass, blocked by Z` when any check fails.
