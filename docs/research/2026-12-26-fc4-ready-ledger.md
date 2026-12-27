# Ready ledger: fix-and-clean run, ready parent (2026-12-26)

Ready item: specified, unbuilt, dependencies built, no owner decision, unknown fact or outside access needed.
Sources read: `docs/backlog.md`, `docs/adr/`, `docs/adr/GAPS.md`. Branch: `claude/fc4-fb-ready`.

## Ready

| Id | Item | Acceptance | Batch | Status |
| --- | --- | --- | --- | --- |
| R1 | G-745: hide and isolate boards in the 3D view | A board can be hidden and isolated in 3D and shown again; the view only selects, never edits (ADR-014); English and Russian text | B1 | to do |
| R2 | G-745: measure in the 3D view | Two box corners can be picked (snapping to corners) and the distance shows in whole millimetres | B1 | to do |
| R3 | G-735: phone layout at 390 px | The 3D view in Cut list is taller than 183 px; the Half sheet does not hide the project front view; in Add a piece, card text is not above the search box | B1 | to do |
| R4 | G-756: Dependabot for GitHub Actions and Gradle | `.github/dependabot.yml` covers both ecosystems | B1 | to do |
| R5 | G-737 part: `@anthropic-ai/sdk` minor update | App, assistant function and `deno.lock` agree on one newer version; lint, type-check and tests pass, else reverted and held | B1 | to do |
| R6 | ADR-324 Done-when boxes without a test, then ship | Every box has a passing test | parent | to do |
| R7 | ADR-325 boxes 1 to 5 | Each box ticked only with a passing test; stays Pending for the migration | parent | to do |
| R8 | N15 row names G-620 as a gap, but G-620 is Done (N521) | Row corrected | parent | to do |

## Already built, not redone

N620 to N641 (earlier runs of 2026-12-24 to 2026-12-26). Partially done rows among them lack only a device, a live
site, a run or an owner step.

## Held

| Items | Blocker |
| --- | --- |
| `burst-skipped:` live-verify markers, G-047, N-rows waiting on the live site | the network policy blocks `chiriacsergiucs-v2.github.io` (checked: proxy 403) |
| G-751 | needs browser scripts to run; end-to-end checks are banned in this run |
| G-748, G-746, G-750, G-464, G-465, G-429, G-579, G-622, G-005 | a device or desktop program |
| G-276, G-277, G-543, G-742, G-747, G-755, ADR-322 sign-in box, ADR-325 migration | a dashboard or live backend step |
| G-037, G-611, G-626, N347 | a physical fact from the owner (ADR-010) |
| G-006, G-015, G-073, G-092, G-287, G-301, G-332, G-333, G-364, G-421, G-424, G-428, G-491, G-540, G-545, G-549, G-573, G-574, G-575, G-608, G-612, G-618, G-621, G-623, G-630, G-632, G-633, G-653, G-718, G-719, G-722, G-723, G-732 (assistant allowance), G-737 (three 0.188), G-743, G-744, G-754 (dependency majors) | an owner decision, or no kit with fronts yet (G-608) |

## Open pull requests

| PR | Triage |
| --- | --- |
| [544](https://github.com/chiriacsergiucs-v2/furniture-builder/pull/544) | owner's link-rule draft, green, no conflict: merge |
| [509](https://github.com/chiriacsergiucs-v2/furniture-builder/pull/509) | owner's, green on an old base, no conflict: update branch, merge when green |
| [373](https://github.com/chiriacsergiucs-v2/furniture-builder/pull/373) | owner's, conflicts with `main` in `Wizard.tsx`, its test and the backlog |
| [390](https://github.com/chiriacsergiucs-v2/furniture-builder/pull/390) | leave (owner answer) |
