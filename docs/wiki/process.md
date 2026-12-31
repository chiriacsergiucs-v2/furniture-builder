# Process

Moved from `CLAUDE.md`. Section names in _italics_ are headings there or in the pages of [the wiki index](INDEX.md).

## Toggleable rules

A rule listed here applies only while its state is **on**. The user turns a rule off or back on by name (e.g. "turn
on snapshot-before-tests"); the change updates the state in _Toggleable rules_ in `CLAUDE.md` and this table with the date and the user's words. A rule that is off is
skipped everywhere it is referenced (`CLAUDE.md`, this file and the skills); the rule text stays where it is, so turning it back
on restores it unchanged. A toggle can also be a permission: `browser-on-demand` **on** means the action is allowed when the user
asks, never automatic.

The state of each toggle is in `CLAUDE.md` only.

| Toggle                  | Rule                                                                                                                                                                                                                                  | Changed                                                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `snapshot-before-tests` | Process › Snapshot before tests: screenshots approved before checks                                                                                                                                                                   | 2026-11-05, user: "set screenshots validation rule as inactive until further notice with possibility to turn back on"                                             |
| `find-it-jsdom-default` | Delivery › R3: find-it tests default to jsdom; off = the browser script for every ADR                                                                                                                                                 | 2026-11-05, user: "Do 2 and 3" (listed, state unchanged)                                                                                                          |
| `browser-on-demand`     | Process › Browser on demand: run `pnpm browser:capture`, `pnpm browser:capture-flows`, `pnpm browser:capture-flows3` or `pnpm browser:contrast` (Playwright screenshots and element boxes at 390 and 1280 px) only when the user asks | 2026-11-14, user: "Create a new feature which will allow you to run playwright, update the docs to allow it on user demand"                                       |
| `auto-open-pr`          | Git › Open the pull request automatically once an implementation is done and pushed                                                                                                                                                   | 2026-11-07, user: "Autocreate autopush" (turned back on)                                                                                                          |
| `burst`                 | Process › Burst mode: skip the slow steps while pushing fast; every skip is logged as debt                                                                                                                                            | 2026-12-04, user: "set burst as default mode" (on since 2026-11-16 "Burst on"; now the default mode, _Flow modes_; say "burst off" or "catch up" to pay the debt) |

## Process (standing user rules)

_Always pick_, _Recommended options_, the evidence rule (pushed ≠ merged), the stop on a failed check and Automerge (part
of Burst mode) are in `CLAUDE.md`.

- Snapshot before tests (user rule 2026-10-27; toggle `snapshot-before-tests`, see _Toggleable rules_ — applies only
  while that toggle is **on**): for a UI change, before running any tests or checks, show the user a
  screenshot of the fix attempt (dev or production build, phone and desktop width where relevant) and wait. Proceed
  to tests and the next steps only on their confirmation; otherwise fix the new requirements and show a new
  screenshot for confirmation again. The screenshots for approval come last in the reply, right above the
  questions if there are any (user rule 2026-10-29).
- Burst mode (user rule 2026-11-15; toggle `burst`, see _Toggleable rules_ — applies only while that toggle is
  **on**): for a period of fast pushes, use the `auto` path and skip the slow steps below. A skip is never silent
  (R2): each one is logged as debt and listed under **Skipped this iteration**.
  - Skipped, each logged: writing and running find-it tests (jsdom or browser); `skip-review` stage 03; pick cards and
    the Picks list; live-verify after deploy; local `pnpm format:check` and
    the full suite (run `pnpm format`; CI runs the rest); the full _Read first_ (grep the backlog row and the last id
    instead of reading `docs/backlog.md` whole).
  - `ship-adr` is not skipped (user 2026-11-16): it runs whenever every `Done when` item is met with evidence. It is
    skipped, and logged, only when shipping needs the user's input or decision (an unmet item, an open question).
  - Still run: `pnpm typecheck`, `pnpm lint`, `pnpm format`, `pnpm build`, `pnpm docs:check`, related tests, fuzz after geometry, the translation
    rule, every hard rule and stop condition.
  - Not checked in burst (user 2026-11-16: "remove checking main build and ci"): the `CI` and `Deploy GitHub Pages` runs on
    `main` after the merge. Do not wait for, poll or cite them; the reply says they were not checked.
  - Debt record: append `burst-skipped: <item> (burst, YYYY-MM-DD; blocker: <what blocks it>; cost: S|M|L)` to the gap text of the backlog row the work
    touched, one per item (`pnpm docs:check` fails a marker without its blocker and cost, retro 2026-11-20, P10); a find-it item names the visible text to find (as ADR-066 does). The row stays
    **Partially done**.
  - Paying the debt: the user says "burst off" or "catch up"; the `catch-up` skill runs every logged item and the row
    turns **Done** only with evidence that ran. "Catch up acceptance" (ADR-066) still pays the find-it items alone.
    The catch-up covers the whole burst window, not only the markers: every backlog row touched in the window that is
    not Done, and every Open G id those rows cite, gets a verdict (paid, or still open with its blocker) (user pick
    2026-11-26, skip-review of the 2026-11-16/23 burst: live-verify debt written as row text in N352, N364 and N365 had
    no marker and was never paid).
- Skips and proof (user rule 2026-11-10, from the cleanup-skip review in `docs/research/2026-11-09-cleanup-audit.md`):
  - Every skip states its blocker, what unblocks it, and its cost (S/M/L). "Not started" is not a reason; when the
    reason is scope, write "scope".
  - Before calling a change unprovable, try the cheapest proof (fix the failing check's cause, or test the pure part);
    skip only if that fails, and say what was tried.
  - Judge duplicates segment by segment, and check each difference against the code before calling it intentional.
  - A change that makes tests or scripts stale fixes them in the same pull request, or lists each one as a blocker.
  - A step of a skill used for the request is skipped only with the user's word in that request or a named external
    blocker; otherwise it runs (user pick 2026-11-26, skip-review of the 2026-11-16/23 burst: the catalog rework, PR
    #319, skipped the `ui-rework` research and spec steps with no blocker, G-583).
  - Order work by dependency: prerequisites first; never cite a blocker that a later item of the same plan removes.
  - "Decide and go" means finishing every low-risk item; stop only for consent items (deleting, branch-wide moves).
- Rules cite their incident (user pick 2026-11-20, retro 2026-11-20 P7: a revert removed 5 safeguards and 6 of the problems
  they targeted came back; CLAUDE.md changed 83 times in four weeks). A rule added or changed in `CLAUDE.md`, its wiki pages, a skill or a
  hook names the incident or retro it answers (commit, PR, G id or retro file). Removing or loosening a rule names that
  incident and says why it no longer applies, or that the user accepts it may come back. Rules written before 2026-11-20
  without a citation get one when they are next changed (G-574).
- Execution plan for size L requests (user 2026-12-10, N550: "When the user sends a prompt and the work that needs to be
  done seems to be of size L, analyze whether the possibility of parallelizing or batched execution would bring benefit
  token wise and cost wise"), in every mode: list the independent and the dependent parts; estimate tokens and cost of
  **Parallel** (independent parts in separate subagents or sessions at once), **Batched** (similar steps grouped into
  fewer calls or passes) and **Both** against one sequential pass. If Parallel or Batched saves, ask with the choice
  selector, options lettered A, B, C, the recommended one first, each with a one-line saving marked "estimate"; offer
  Both only when it saves more than either alone; start after the pick. Otherwise start sequentially and give a one-line
  reason. In `auto` and burst (no questions) do not ask: pick the plan with the lowest estimated cost and record the
  pick and its estimate in the pull request (user pick 2026-12-10, N551: "Pick it myself in auto"). Defaults the user can change: size L is 3 or more independent parts, about 10 or more files, or several rounds
  of agent work; parallel uses only agents and sessions that already exist.
  Exception (audit P4-30): a goal run (`goal-runner`) makes no cost comparison and asks no pick; it follows the skill's
  Schedule step (user 2026-12-24).
- Smallest functional slice; for each change ask "needed to demonstrate this now?" — if not, it goes under
  _Skipped this iteration_.
- Cover small leftovers (user rule 2026-11-26, PR #325: the final replies listed G-602, G-603, G-604 and G-605 as "still
  not done" instead of doing the small ones): before the final reply, every item that would go under _Skipped this
  iteration_ or "still not done" with effort S or lower (gap Work `Low`) is added to the scope and built without asking,
  with the usual checks. Only items above S, or blocked by something outside the session (a device, the network, a
  stop condition, a hard rule, a question only the user can answer), stay listed, each with its G id. An item done this
  way closes its gap with evidence.
- Change a status in `docs/backlog.md` only with evidence (command output or a CI run id). Label evidence from
  documents differently from evidence you ran.
- Paying closes (user pick 2026-11-26, skip-review of the 2026-11-16/23 burst: G-528, G-529, G-550 and G-551 stayed
  Open after they were paid or made obsolete, and rows N331, N364 and N365 kept stale "not merged" or "not run" text):
  the commit that pays an item also closes its G id (status Done with the evidence, then `pnpm gaps archive`) and
  rewrites the row text it made stale.
- Sync only what is pending (user rule 2026-11-05): a gap or feature sync checks only what `pnpm sync:pending` lists, and
  sets `checked` (the date) on the feature lines it verifies (`packages/core/src/features.ts`); Done gaps live in
  `docs/adr/GAPS-archive.md` and are never re-checked.
- Gaps ledger (ADR-082): required again since 2026-11-15 (user: "Wire as is"; it was optional 2026-11-07 to 2026-11-14). Every
  unbuilt item is recorded with `pnpm gaps add` and its G id cited in the reply; the Stop hook reminds (_Settings and hooks_).
