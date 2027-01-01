# Gaps — everything asked for or implied that is not built (ADR-082)

Every item that is not built goes here in the same change that leaves it out. That covers a _Skipped this
iteration_ item, an _Out of scope_ line, an open question answered with a default, and a requirement that was cut.
`pnpm docs:check` checks this file.

**Statuses:**

- `Open`: recorded, not decided.
- `Acknowledged (YYYY-MM-DD)`: the user accepted the gap as it is. Only the user sets this.
- `ADR-NNN`: the gap moved into that ADR. The `ship-adr` skill marks it Done when that ADR ships.
- `Done (<commit or ADR-NNN>)`: built and on `main` (the ship commit reaches `main` with the ADR), or
  `Done (obsolete: <reason>)` when it no longer applies. Done gaps move to [GAPS-archive.md](GAPS-archive.md)
  (user 2026-11-04), so this file lists only what is left; their ids stay valid there.

**Helpers:**

- add a gap: `pnpm gaps add --origin "ADR-NNN" --missing "…" --request "…" --questions "…" --pick "…" "Title"`;
- list open gaps: `pnpm gaps list`;
- mark the gaps of shipped ADRs Done and archive them: `pnpm gaps sync`;
- move Done gaps to the archive: `pnpm gaps archive`.

**Fields of each gap:**

- `Origin`: the ADR or area, when, and who chose the gap.
- `Request`: the user's words. Text that is not a quote says so.
- `Suggested pick`: the option closest to the request, with estimates (`CLAUDE.md`, rule of 2026-10-25).

## Gaps

### G-004: Oxlint as in reserv

- Status: Acknowledged (2026-11-27)
- Origin: ADR-053, 2026-10-24 15:25 UTC; agent scoped it out
- Missing: Linting stayed on ESLint; reserv uses oxlint.
- Request: “All three”: ADR format, skills and CI the same as reserv.
- Questions: Switch to oxlint now, or keep ESLint on purpose (then acknowledge)?
- Suggested pick: Switch to oxlint with reserv's config, and keep ESLint only for any rule oxlint lacks. (estimate: effort +5%, value +5%)
- Work: Low-medium
- Impact: Low
- Necessity: Low
- Issue: Linting uses ESLint while reserv uses oxlint.
- Fix: Switch to oxlint with reserv's config, keeping ESLint only for rules oxlint lacks.
- Conflicts: ADR-053: decision says ESLint stays; the user named only pnpm, Prettier, Node 24.
- Note: User 2026-11-27: "Keep ESLint" (the boundary rules need ESLint; ADR-053).

### G-005: Fusion export never run in Fusion

- Status: Open
- Origin: ADR-021, 2026-10-24 15:37 UTC; blocked by the environment
- Missing: The Fusion 360 export has never been run inside Fusion (N03). The checklist half is done (N401, docs/fusion-check.md); the run in Fusion needs the user.
- Request: Export to Fusion 360 (context, not a quote)
- Questions: Can you run the script once in Fusion 360 on two sample designs?
- Suggested pick: You run the script once in Fusion on two sample designs. Claude adds a checklist of what to compare (part count, sizes, names). (estimate: effort +2%, value +15%)
- Work: Low
- Impact: Medium
- Necessity: Medium
- Issue: The Fusion 360 export script has never been run inside Fusion, so its output is unverified.
- Fix: User runs the script on two sample designs; Claude supplies a comparison checklist (parts, sizes, names).
- Conflicts: none

### G-006: Server-only research features

- Status: Open
- Origin: Research, 2026-10-24 15:37 UTC; user decision
- Missing: Personal codes are built (design codes ADR-124, account storage ADR-137, share links ADR-138) and ADR-126 now allows opt-in online features; online model libraries and a live cross-brand catalogue are still not built.
- Request: Research features (context, not a quote)
- Questions: Keep ruled out by ADR-002 (acknowledge), or open a new ADR to change ADR-002?
- Suggested pick: Keep these out unless you decide to change ADR-002. It is listed here only so you know they are not available.
- Work: High
- Impact: Low-medium
- Necessity: Low
- Issue: Online model libraries and a live cross-brand catalogue are not built.
- Fix: Keep them out unless the user decides otherwise; acknowledge the gap.
- Conflicts: none
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.

### G-015: Egger catalogue import

- Status: Open
- Origin: Catalog, 2026-10-24 17:15 UTC; blocked by the environment
- Missing: The Egger catalogue import is not done: the pack has no thickness or colour, and egger.com is blocked.
- Request: “Use this to fill in Egger catalogue”.
- Questions: Which thicknesses per board type (for example PAL 18 / 25 mm) should the 276 rows get?
- Suggested pick: Import the 276 rows now with code, name and type. Take thickness from one list you confirm (for example, PAL 18 / 25 mm) and leave colour to the pictures you add. Nothing invented (ADR-010). (estimate: effort +10%, value +30%)
- Work: Low-medium
- Impact: Low-medium
- Necessity: Low
- Issue: The 276-row Egger pack was never imported; it lacks thickness and colour.
- Fix: Import rows with code, name, type and user-confirmed thicknesses; or acknowledge as covered by Regency catalog.
- Conflicts: none
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Egger boards with thickness and pictures are now pickable through the bundled Regency seller catalog (ADR-161, ADR-162; packages/core/src/sellers/regency.json); the 276-row pack itself is not imported. May be obsolete; the user decides.
- Note: User 2026-11-27: "PAL 18 only".

- Note: 2026-11-27: blocked: the 276-row Egger pack is not in the repo or this sandbox (searched the repo, /mnt/user-data and the filesystem); attach the pack file to build the "PAL 18 only" pick.

### G-031: ADR-072 defaults unconfirmed

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; the pick confirms the ADR-072 defaults as built
- Origin: ADR-072, 2026-10-24 23:58 UTC; agent default, accepted by the user
- Missing: Unconfirmed defaults: a tall unit is 1,600 mm or more; a zone reaches 50 mm from the wall.
- Request: Pipes and outlets checked against the pieces (context, not a quote)
- Questions: Is a tall unit 1,600 mm or more? Does a zone reach 50 mm from the wall?
- Suggested pick: Confirm them, or give your values. (estimate: effort 0%, value needs you)
- Work: Low
- Impact: Low-medium
- Necessity: Medium
- Issue: Tall-unit 1600 mm and 50 mm near-wall thresholds in the pipe checks were never confirmed by the user.
- Fix: User confirms or gives the two values; update the constants if changed.
- Conflicts: none
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): the Origin says accepted by the user, but the two questions were never answered (no answer in product-context.md). Code still uses TALL_UNIT_HEIGHT=1600 and NEAR_WALL=50 (packages/core/src/room.ts).

### G-037: Chair depth and service sizes

- Status: Open
- Origin: ADR-073, 2026-10-25 00:14 UTC; agent default, accepted by the user
- Missing: No chair depth or service-zone sizes: you enter them each time.
- Request: “Collision and clearance”.
- Questions: What chair depth and service-zone sizes do you use?
- Suggested pick: Give your usual values once and they become per-project defaults. (estimate: effort 0%, value needs you)
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: Chair depth and service-zone sizes must be entered each time; no default.
- Fix: User gives usual values once; store them as per-project defaults.
- Conflicts: none

### G-039: ADR-077 open decisions

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-077, 2026-10-25 00:15 UTC; agent default, accepted by the user
- Missing: Open: carry over the old per-board banding prices? Preset thickness list or typed only? The allowance is stored per band, not per board.
- Request: “Check the European standards for ABS, apply them accordingly”.
- Questions: Carry over old banding prices? Keep the preset thickness list? Allowance per band?
- Suggested pick: Recommended (closest to the request): keep the preset list (the common supplier sizes you asked to apply), carry over prices, allowance per band (that is how edgebanders work). Confirm. (estimate: effort +5%, value +10%)
- Work: Low
- Impact: Low
- Necessity: Low-medium
- Issue: Three built defaults from the edge-band ADR were never confirmed: old prices, preset thicknesses, per-band allowance.
- Fix: User confirms: keep preset thickness list, carry over banding prices, keep the allowance per band.
- Conflicts: none

### G-047: Nothing live-verified

- Status: Open
- Origin: Verification, all sessions; blocked by the environment
- Missing: A real phone and a screen reader were never checked. The deployed site is now reachable and checked by scripts (2026-12-14, Deploy 48956050455; user: "Keep open for phone").
- Request: “R1: evidence from the running app the user will use”.
- Questions: Allow chiriacsergiucs-v2.github.io in the environment network policy? Run the phone and screen-reader check together?
- Suggested pick: Allow chiriacsergiucs-v2.github.io in this environment's network policy, so the find-it scripts can run against the live URL. Phone and screen-reader checks need you, about 15 minutes with a short script Claude writes. (estimate: effort +5%, value +20%)
- Note 2026-12-08 (user pick "Record live, keep open"): the published URL is reachable from cloud sessions now; browser scripts ran on it on 2026-12-07 and 2026-12-08 (for example `tools/mobile-middle/find-it.mjs` 67/67, `tools/catch-up/live-verify.mjs` 79/79, `tools/critique-fixes/find-it.mjs` 28/28). Still open: a real phone and a screen reader, which need the user.
- Work: Low
- Impact: Medium
- Necessity: Medium
- Issue: Nothing was ever checked on the deployed site, a real phone or a screen reader.
- Fix: Allow github.io in the environment network policy; run one guided phone and screen-reader session with the user.
- Conflicts: none
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): still valid (github.io unreachable from this environment). Absorbs G-048: touch and 3D were checked only in Chromium emulation; one guided session on the user's phone covers both.

### G-055: Count stepper only for cabinet spaces

- Status: Acknowledged (2026-10-25)
- Origin: ADR-084, 2026-10-25; agent scoped it out
- Missing: Products without spaces (frame, panel set, single panel) and project-plan items get no stepper; desk pedestals and corner wings get it through their cabinet spaces only.
- Request: “Divider(horizontal and vertical)/drawer/shelf/all other applicable pleces based on configuration + currentNuber - … Placement: above the selected piece”
- Questions: Which counts outside cabinet spaces should step (e.g. frame slats, panel-set copies, desk pedestals)?
- Suggested pick: Name the ones you use; each is a small add once the stepper exists (estimate per family: effort +10%, value +5%)
- Work: Medium
- Impact: Low
- Necessity: Low
- Issue: The count stepper only works inside cabinet spaces, not frames, panel sets or project-plan items.
- Fix: User names which families to support; add each as a small stepper extension.
- Conflicts: none

### G-056: Which bay the divider stepper adds or removes

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-084, 2026-10-25; agent scoped it out
- Missing: stepDividers still adds an empty bay at the end and removes the last bay (packages/core/src/counts.ts:97-108); nothing is added or removed next to the selection.
- Request: “Divider(horizontal and vertical)/drawer/shelf/all other applicable pleces based on configuration + currentNuber - … Placement: above the selected piece”
- Questions: Where does + add and - remove: at the end, or next to the selected bay? What goes in a new bay: empty, or a copy of its neighbour?
- Suggested pick: End, with 2 shelves like the existing Add button (consistent with what the app does today; next-to-selection is estimated +15% effort for +5% value)
- Work: Low
- Impact: Low
- Necessity: Low-medium
- Issue: Unconfirmed whether the divider + and - should act at the end or next to the selected bay.
- Fix: User confirms the current behaviour: add an empty bay at the end, remove the last bay.
- Conflicts: none
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): partly resolved; text out of date. ADR-089 decided a new bay is empty (packages/core/src/counts.ts:89-99), so the 2-shelves default is gone, and ADR-086 changed what + acts on. Still unconfirmed: whether + adds at the end or next to the selection, and what - removes.
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: Re-checked 2026-11-05 on main c4a15bd (code read, no browser): Missing text updated to the current code.

### G-073: UI critique findings 8, 9 and 12 left as they are

- Status: Open
- Origin: UI critique follow-up 2026-10-26 (N87); user decision for 8 and 9, ADR-033 for 12
- Missing: Finding 8 (desktop Build & Preview only swaps the centre view; the left panel stays Compose), finding 9 (whole-piece editing split across the Quick counts card, Settings and 'Edit the interior') and finding 12 (Romanian family and variant names under the English ones in the catalog and Start from, ADR-033)
- Request: Findings 8 + 9: 'Skip 8 and 9'. Finding 12: no request; the names are ADR-033's decision.
- Questions: Write an ADR for 8 and 9 later? Keep the Romanian names (ADR-033) or show them only in search?
- Suggested pick: Keep 12 as ADR-033 decided (no change); for 8 and 9, an ADR when you want the editor layout revisited (closest to the critique; est. +40 % work over a small fix, +60 % of 8/9 value)
- Work: Medium-high
- Impact: Low-medium
- Necessity: Low
- Issue: UI critique findings on desktop panel layout and split whole-piece editing were skipped by the user.
- Fix: Keep the Romanian names; write an editor-layout ADR for findings 8 and 9 when the user wants it.
- Conflicts: none

### G-092: User-written compatibility rules

- Status: Open
- Origin: ADR-100 (2026-10-26, Claude: not asked for)
- Missing: Rules the user writes or edits.
- Request: "New adr 3" (2026-10-26)
- Questions: Let users add or edit compatibility rules?
- Suggested pick: Not yet; the rule list is shown read-only (editing rules needs a rule editor, about 25 points).
- Work: Medium-high
- Impact: Low
- Necessity: Low
- Issue: Users cannot add or edit compatibility rules; the rule list is read-only.
- Fix: Keep the rules read-only for now; a rule editor would come in its own ADR.
- Conflicts: none

### G-099: Group gaps by origin

- Status: Acknowledged (2026-11-27)
- Origin: ADR-101, 2026-10-26; user did not pick it
- Missing: The gaps page has no grouping by origin (the ADR or area a gap came from).
- Request: “Add a gaps page, similar to reseaech” — offered options: Search + status filter, Group by origin, Overview counts, Full detail per gap
- Questions: Add grouping by origin later?
- Suggested pick: Leave it out (the user picked the other three); the search finds an ADR id in the Origin field. (estimate for grouping: effort +10%, value +5%)
- Work: Low-medium
- Impact: Low
- Necessity: Low
- Issue: The gaps page cannot group gaps by the ADR or area they came from.
- Fix: Leave it out as the user chose; search on the Origin field covers it.
- Conflicts: none
- Note: Suggested pick accepted (leave it out); auto-accepted, user 2026-11-27 "Auto-accept if confidence > 85%".

### G-101: Ledger not editable from the app

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-101, 2026-10-26; ADR-002 (no backend, no tokens)
- Missing: The page cannot write docs/adr/GAPS.md; decisions go through Copy decisions. (ADR-126 now permits opt-in online features, so 'while ADR-002 holds' is outdated; no ledger write path exists.)
- Request: Items “can be used to add as a new adr or mark as acknowledged and accepted” (G-050)
- Questions: None while ADR-002 holds.
- Suggested pick: Keep the hand-over to Claude (estimate for a GitHub-token write path: effort +60%, value +15%, and it breaks ADR-002)
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: The gaps page cannot write the ledger; decisions go out only through Copy decisions.
- Fix: Keep the Copy decisions hand-over to Claude; no ledger write path.
- Conflicts: none
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.

### G-107: Keep mine for saved single pieces

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-096 (2026-10-26, Claude: scoped while building)
- Missing: Saved single pieces in the Library (Projects → Single pieces) show 'Template updated (revision a → b)', but Keep mine and Replace are offered on project pieces only; a saved single piece has no field to remember a kept revision.
- Request: Answer to 'Show the notice in the Library too?': "Library too" (2026-10-26)
- Questions: Should a saved single piece also offer Keep mine (a design-document field) and Replace with the new revision?
- Suggested pick: Notice only, as built (the answer asked for the notice); Keep mine on saved designs needs an optional Design field (about +20 % of ADR-096's work, +10 % value; estimates).
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: Saved single pieces show 'Template updated' but offer no Keep mine or Replace, unlike project pieces.
- Fix: Keep the notice only as built; Keep mine later needs an optional Design field and a schema bump.
- Conflicts: none

### G-109: Cycling stacked pieces on the plan replaces opening them

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-097 (2026-10-26, Claude: defaulted while building)
- Missing: On the plan, a tap on the same spot over stacked pieces selects the next piece under it (ADR-097) instead of opening the selected piece's interior (ADR-083, G-066); stacked pieces open from the room front view, 3D or the card.
- Request: New adr 2 (2026-10-26): tapping the same spot again selects the next piece under the pointer
- Questions: Over stacked pieces on the plan, should a further tap cycle (as built) or open the piece, with cycling on another gesture?
- Suggested pick: Cycle as built (the ADR's words); opening stays one tap away in the front view (no extra work).
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: On the plan, re-tapping stacked pieces cycles to the next piece instead of opening the selected piece.
- Fix: Keep cycling as built; opening stays one tap away in the front view, 3D or card.
- Conflicts: none

### G-119: Doubled rails on a rails top

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-105, 2026-10-27, Claude default
- Missing: A doubled top on a rails top (two rails) is not built: the rails stay single and a warning says so.
- Request: Add the doubled top support … 2 panels
- Questions: Should 'Doubled' also double the two rails of a rails top, or stay a panel-top option only?
- Suggested pick: Panel top only (default used): the user's answer was '2 panels', a rails top has no panel; doubling rails is a separate request (+5 % work, +0 % of this request).
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: Doubled top on a rails top keeps single rails and only shows a warning.
- Fix: Keep doubled top as a panel-top option only, as built; doubling rails is a separate request.
- Conflicts: none

### G-120: Glue and screws for the doubled top

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-105, 2026-10-27, Claude (ADR-010)
- Missing: No glue or screw line in the hardware list for joining the two top layers; the layers count as a carcass joint in the fastener tally only.
- Request: Add the doubled top support … 2 panels
- Questions: Which glue and screws (length, spacing) join the two layers? Not known; ADR-010 forbids inventing them.
- Suggested pick: Leave it to the user's own fastener choice for carcass joints until they name a glue and screw (0 % work now).
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: No glue or screw line joins the two doubled top layers in the hardware list.
- Fix: Leave it to the user's carcass fastener choice until they name a glue and screw spec.
- Conflicts: none

### G-121: Doubled bottom, sides or shelves

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-105, 2026-10-27, Claude scope
- Missing: Only the top can be doubled; a doubled bottom, side or shelf is not built.
- Request: Add the doubled top support
- Questions: Do you also want a doubled bottom or doubled sides?
- Suggested pick: Top only, as asked (0 % extra work).
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: Only the cabinet top can be doubled; bottoms, sides and shelves cannot.
- Fix: Keep top only, as the user asked.
- Conflicts: none

### G-122: Fill a wall: at most 40 pieces per mix

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-103 review, 2026-10-27; Claude added the bound
- Missing: A mix has at most 40 pieces (Equal fronts at most 80 fronts), so a tiny min width cannot freeze the page; beyond that the wizard says so instead of suggesting.
- Request: suggest a good width per piece ... resulting in a few pieces of furniture mixed (context: no limit was asked for)
- Questions: Is 40 pieces per wall enough, or should the limit be higher?
- Suggested pick: Keep 40: a 400 mm min fills a 16 m wall; longer runs are better as several walls. (estimate: effort 0%, value 0%)
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: Fill a wall caps a mix at 40 pieces (80 fronts) and says so beyond that.
- Fix: Keep the 40-piece limit; longer runs are better split into several walls.
- Conflicts: none

### G-127: Fill a wall: the over-hood cabinet is not placed over a hood

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-104, 2026-10-27, review nit
- Missing: The over-hood wall variant (no bottom) is dealt into the wall row at any position; nothing ties it to a hood or hob below.
- Request: Yes, every catalog wall variant
- Questions: Should the over-hood cabinet appear only above a hob or hood, or stay anywhere in the row?
- Suggested pick: Anywhere, as answered ('every catalog wall variant', 0 % extra work).
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: The over-hood wall cabinet can land anywhere in a Fill a wall row, not above a hob.
- Fix: Keep it anywhere in the row, as the user answered 'every catalog wall variant'.
- Conflicts: none

### G-128: Save a project piece back over an existing template

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-107, 2026-10-27, Claude scope
- Missing: Saving a project piece always makes a new catalog template; it never overwrites the template the piece came from.
- Request: New adr to add the possibility to save a new piece to catalog when created it inside a project
- Questions: Do you also want 'Update the template' to write a project piece's changes back into its existing template as a new revision?
- Suggested pick: New template only, as asked (0 % extra work).
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: Saving a project piece to the catalog always makes a new template, never updates its source.
- Fix: Keep new-template-only, as asked; an 'Update the template' revision write is a separate request.
- Conflicts: none

### G-129: Save a group or several pieces as one catalog item

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-107, 2026-10-27, Claude scope
- Missing: Only one piece at a time is saved to the catalog; a group or multi-selection is not saved as one item (project templates, ADR-060, cover whole projects).
- Request: New adr to add the possibility to save a new piece to catalog when created it inside a project
- Questions: Should a selected group of pieces be savable as one catalog item?
- Suggested pick: One piece at a time, as asked (0 % extra work).
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: A group or multi-selection of pieces cannot be saved as one catalog item.
- Fix: Keep one piece at a time, as asked; project templates already cover whole projects.
- Conflicts: none

### G-135: jsdom find-it cannot tap the drawing by position

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-108 (found while building)
- Missing: The drawing hit-tests taps by screen position (getScreenCTM), which jsdom has no layout for; jsdom tests use each space's keyboard route (Enter), which runs the same tap at the space's centre, so a tap off-centre is not tested
- Request: "Move to B as default, keep the priginal as a flag to be abke to tevert"
- Questions: Is the keyboard route enough for drawing taps, or should tap-position work use Acceptance browser?
- Suggested pick: Keyboard route in jsdom; ADRs that change tap hit-testing use browser
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: jsdom find-it cannot tap the drawing at a position; only the centre via keyboard is tested.
- Fix: Keep the keyboard route in jsdom; ADRs changing tap hit-testing use browser acceptance.
- Conflicts: none

### G-137: Linked copies across projects and templates

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-111, 2026-10-27, Claude scope
- Missing: Links live inside one project; a change does not reach copies in other projects, saved designs or catalog templates (earlier request 2026-10-27, replaced by the user).
- Request: give the possibility to update the original template, and it should be propagated further to the ones in the templates.
- Questions: Should a change also reach the template and copies in other projects?
- Suggested pick: One project only, as in the current request (0 % extra work).
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: Linked-copy changes stay inside one project; templates, saved designs and other projects are not updated.
- Fix: Keep links within one project, as in the current request.
- Conflicts: none

### G-139: Heading scale for drawings and print sheets

- Status: Acknowledged (2026-10-27)
- Origin: ADR-116
- Missing: Text sizes inside SVG drawings and the printed sheets keep their own sizes
- Request: Run a critique for listings, headers, text, button sizes, gaps, groupings
- Questions: Should drawing labels and print sheets follow the app heading scale?
- Suggested pick: Keep their sizes (print is Romanian sheets with their own layout, ADR-020)
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: SVG drawing labels and print sheets keep their own text sizes, not the app heading scale.
- Fix: Keep their sizes; print sheets have their own layout.
- Conflicts: none

### G-142: Count card can cover part of a piece that fills the front view

- Status: Acknowledged (2026-10-27)
- Origin: ADR-112 (found while building)
- Missing: At 390 px in a project, when the whole selected piece fills the front view no corner is free: the card covers about 6 % of the piece (the plinth corner); a 3-row card cannot avoid a centre bay; taps on the drawing under the card hit the card
- Request: Increment/decrement card must be inside the rendered 2d view, not over
- Questions: Accept the small overlap, or shrink the drawing only in that case, or move the card outside the drawing when no corner is free?
- Suggested pick: Accept the overlap (closest to the request: the card stays inside the view and the drawing keeps its size)
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: At 390 px the count card covers about 6% of a piece filling the front view.
- Fix: Accept the small overlap; the card stays inside the view and the drawing keeps its size.
- Conflicts: none

### G-143: Count card hidden while the bottom sheet is open

- Status: Acknowledged (2026-10-27)
- Origin: ADR-112 (found while building)
- Missing: On a phone the floating count card is hidden while the bottom sheet is open (the sheet holds the same counters); before, a single piece already did this, now the project front view does too
- Request: Force 2d view to maintain it's size, bottom cars can cover it partially, but not push it
- Questions: Keep the card hidden while the sheet is open, or show it in the visible part of the stage?
- Suggested pick: Keep hidden (the sheet shows the same counters; no duplicate)
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: On a phone the floating count card hides while the bottom sheet is open.
- Fix: Keep it hidden; the sheet shows the same counters.
- Conflicts: none

### G-144: Wording changed while moving intro text

- Status: Acknowledged (2026-10-27)
- Origin: ADR-113 (found while building)
- Missing: Not approved yet: the catalog checkbox 'I check safety-regulated items myself', '(ADR-036)' dropped from a panel intro, quantity info at any quantity, and wizard help kept visible (the shopping hint was rewritten, ADR-160/161).
- Request: Move info text from Project to a tooltip, apply same to other similar UX occurences
- Questions: Approve these three wording changes and the two choices?
- Suggested pick: Approve (shorter labels fit one row; the ADR number is not user text)
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: Several wording changes made while moving intro text to info buttons await user approval.
- Fix: Get the user's approval of the changed labels and choices; revert any they reject.
- Conflicts: none
- Note: Re-checked 2026-11-05 on main c4a15bd (code read, no browser): Missing text updated to the current code.

### G-171: Angled pieces are not part of runs

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-121 (found while building)
- Missing: A piece at an angle is left out of runs: no shared worktop, run plinth, fillers, covers, trims or side-by-side compatibility rules for it
- Request: Accept default, /batch all ready
- Questions: Should run parts follow an angled piece (a worktop cut at an angle), or is leaving it out right?
- Suggested pick: Leave it out (run parts are straight boards along a wall, ADR-036; an angled worktop is a new cut shape)
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: Angled pieces are left out of runs: no shared worktop, plinth, fillers or trims.
- Fix: Leave angled pieces out of runs; run parts are straight boards along a wall.
- Conflicts: none

### G-276: Reset emails and the built-in sender

- Status: Open
- Origin: ADR-136, 2026-10-28; found while building (Claude)
- Missing: Supabase's built-in email sender reportedly sends only to the project team's addresses, about 2 emails per hour (web search 2026-10-28; supabase.com not reachable from the build session). With public sign-up (G-214) and the built-in sender (G-250), password-reset emails will not reach other users.
- Request: “New adr for ui login (including gmail)/logout/forgot password/reset password”; answer G-250: Supabase built-in email
- Questions: none. User 2026-12-14: "Custom SMTP, you set it". Blocker: the user adds an SMTP sender in the Supabase dashboard (no app change); closes once a reset email reaches a non-team address.
- Suggested pick: A custom SMTP sender in Supabase (no app change; estimate effort +2 %, value: forgot password works for everyone)
- Work: Low
- Impact: High
- Necessity: High
- Issue: Supabase's built-in sender only mails team addresses, so password resets will not reach real users.
- Fix: Configure a custom SMTP sender in the Supabase dashboard; no app change.
- Conflicts: ADR-136: Decision says reset mails come from Supabase's built-in email (G-250).

### G-277: Supabase project not set up

- Status: Open
- Origin: ADR-127, 2026-10-28; found while building (Claude)
- Missing: Migrations 20261226000000, 20261228000000 and 20261228000100 have no recorded application (four were applied 2026-12-24, G-742), Google sign-in not registered, email settings not set, no live check; the project URL and key are in .env.android.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts”; answers G-217 Supabase, G-219 my personal account
- Questions: Create the Supabase project and Google client (docs/supabase-setup.md), then let a session test sign-in, sync and share links against it?
- Suggested pick: Yes: follow docs/supabase-setup.md, then run a live check (estimate 1 hour of your time)
- Work: Low-medium
- Impact: High
- Necessity: High
- Issue: Supabase migration, Google sign-in and email settings are not set up; online features untested live.
- Fix: Follow docs/supabase-setup.md in the dashboard, then run a live sign-in, sync and share check.
- Conflicts: none
- Note: 2026-10-28: the user created the project `https://nllwhcxvcbtjfkdhsyse.supabase.co` and gave its publishable key; both are set in `deploy.yml`. Still open: the migration, Google sign-in and the email settings in the dashboard, and a live check.
- Note: Re-checked 2026-11-05 on main c4a15bd (code read, no browser): Missing text updated to the current code.
- Note: Re-checked 2026-11-07 on main 9f4e59b (code read, no browser): Missing text updated to the current code.

### G-278: Account and share-link limits

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-128, ADR-132, 2026-10-28; Claude chose values
- Missing: Values chosen while building, not by the user: one item at most 2 MB, one account at most 25 MB (about 20 full accounts in the 500 MB free database), at most 30 new share links per account per hour, at most 120 opens per link per hour.
- Request: Answers G-223 “Design caps + total cap”, G-235 “Vendor defaults first”
- Questions: Keep these limits, or set your own?
- Suggested pick: Keep them until a limit is hit (estimate effort +0 %)
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: Account size and share-link rate limits were chosen by Claude, not confirmed by the user.
- Fix: Keep the current limits until one is hit, then let the user set new values.
- Conflicts: none

### G-280: Conflict copies are not named after a device

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-129, 2026-10-28; found while building (Claude)
- Missing: On a conflict, the account's version is kept as a copy named “… (from your account)”, not after the other device: devices have no names.
- Request: Answer G-226: “Keep both … the second is saved as a copy named after its device”
- Questions: Name devices (asked once per device), or keep “(from your account)”?
- Suggested pick: Keep “(from your account)” (estimate effort +0 %; naming devices +5 %)
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: Conflict copies are named '(from your account)', not after the other device as the user asked.
- Fix: Keep the '(from your account)' name; naming devices would cost about 5 % more.
- Conflicts: ADR-129: user chose the conflict copy named after its device (G-226).

### G-281: Switching accounts needs a sign-in

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-142, 2026-10-28; found while building (Claude)
- Missing: Supabase keeps one session per browser, so Switch to … signs out and asks for the other account's password (the email is filled in); it is not a one-tap switch.
- Request: Answer G-263: “Several (Recommended)”
- Questions: Keep sign-out-and-sign-in, or keep several sessions at once (one Supabase client per account)?
- Suggested pick: Keep it (estimate effort +0 %; several sessions +25 %)
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: Switching accounts signs out and asks for the other account's password; not a one-tap switch.
- Fix: Keep sign-out-and-sign-in; several simultaneous Supabase sessions would cost about 25 % more.
- Conflicts: none

### G-287: Lens distortion of wall photos

- Status: Open
- Origin: ADR-146 (out of scope)
- Missing: Correcting curved lines from wide-angle lenses (barrel distortion); straightening fixes the angle only
- Request: User 2026-10-29: "add an ADR to be able to stretch or shift the 3D background across the wall, also the perspective part, so I can wrap it correctly."; answers: straighten an angled photo, fill one wall exactly, drag on the wall in 3D
- Questions: Is barrel correction needed for your photos?
- Suggested pick: Not asked; only if photos show curved wall edges after straightening
- Work: High
- Impact: Low
- Necessity: Low
- Issue: Wall photos cannot be corrected for wide-angle barrel distortion; only the angle is straightened.
- Fix: Add barrel correction only if the user's photos still show curved wall edges.
- Conflicts: none

### G-288: Adjust the wall picture from the front view

- Status: Acknowledged (2026-11-27)
- Origin: ADR-146 (out of scope)
- Missing: Dragging the wall picture in the 2D front view; only the 3D view adjusts it
- Request: User 2026-10-29: "add an ADR to be able to stretch or shift the 3D background across the wall, also the perspective part, so I can wrap it correctly."; answers: straighten an angled photo, fill one wall exactly, drag on the wall in 3D
- Questions: Should the front view also drag the picture?
- Suggested pick: Not asked; the user chose dragging in 3D
- Work: Medium
- Impact: Low
- Necessity: Low
- Issue: The wall picture can only be dragged into place in the 3D view, not in the front view.
- Fix: Leave as is; the user chose 3D dragging. Add front-view drag only if asked.
- Conflicts: none
- Note: Suggested pick accepted (not asked; dragging in 3D covers it); auto-accepted 2026-11-27.

### G-289: Move to actions on the 2D plan

- Status: Acknowledged (2026-11-27)
- Origin: ADR-147, 2026-10-29; out of scope
- Missing: No overlay bar of Move to buttons over the 2D plan; they are in the piece panel and the 3D Move toolbar
- Request: add a move action for a piece, snap to closest wall, snap to closest ceiling, snap to closest left piece, snap to closest right piece, and any other snaps you think would be appropriate
- Questions: Add a floating Move to bar over the plan?
- Suggested pick: Not now; the user picked panel + 3D
- Work: Low-medium
- Impact: Low
- Necessity: Low
- Issue: Move to snap actions are not available as a floating bar over the 2D plan.
- Fix: Not now; the user picked the piece panel and 3D toolbar. Add a plan bar on request.
- Conflicts: none
- Note: Suggested pick accepted (not now; panel + 3D cover it); auto-accepted 2026-11-27.

### G-301: Third UI language

- Status: Open
- Origin: ADR-153 (out of scope)
- Missing: A third UI language (Romanian or other)
- Request: add support for Russian language, have it toggle, also translate all the existing content ...
- Questions: Add a Romanian UI too?
- Suggested pick: Not asked; leave until requested
- Work: High
- Impact: Low-medium
- Necessity: Low
- Issue: The app UI has only English and Russian; no Romanian or third language.
- Fix: Leave until the user asks; then add a Romanian dictionary like the Russian one.
- Conflicts: none

### G-305: Written guides

- Status: Acknowledged (2026-11-27)
- Origin: ADR-158 (out of scope)
- Missing: Written guides on the Information and guides page
- Request: add a page where you list all the features that the app currently supports
- Questions: Which guides should the page hold?
- Suggested pick: Ask the user when guides are wanted
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: The Information and guides page has the feature tree but no written guides.
- Fix: Ask the user which guides they want, then write them.
- Conflicts: none
- Note: User 2026-11-27: "Save this as a gap, to be done when releasing a stable version". Blocker: no stable release yet.

### G-315: Band and hardware pictures not shipped

- Status: Acknowledged (2026-11-27)
- Origin: ADR-162, 2026-10-30; agent scoped it out
- Missing: Only board and worktop pictures ship with the app. Edge band and hardware pictures still load from regencycompany.ro (lists only, never in 3D).
- Request: You didnt use the image i provided to render
- Questions: Ship band and hardware pictures too?
- Suggested pick: Only if bands get a 3D look of their own (estimate: effort +15 %, value +5 %)
- Work: Low-medium
- Impact: Low
- Necessity: Low
- Issue: Edge band and hardware pictures still load from the seller's site; only board and worktop pictures ship.
- Fix: Extend the picture download workflow to bands and hardware, only if bands get their own 3D look.
- Conflicts: none
- Note: Suggested pick accepted (only if bands get their own 3D look); auto-accepted 2026-11-27.

### G-332: No turn gizmo in 3D

- Status: ADR-332
- Origin: ADR-169, 2026-11-04; agent scoped it out
- Missing: the 3D turn ring is built (N670, `src/viewer/turnRing.tsx`); ADR-332 stays Pending for its browser find-it.
- Request: “Free-angle turn handle” (user 2026-11-04)
- Questions: A turn gizmo in 3D Move mode too?
- Suggested pick: A ring gizmo in 3D with the same snap rules (estimate: effort +60%, value +20%).
- Work: Medium-high
- Impact: Low-medium
- Necessity: Low
- Issue: 3D Move mode turns only by quarter-turn buttons; free-angle dragging exists on the plan only.
- Fix: Add a ring turn gizmo in 3D Move mode with the plan's snap rules.
- Conflicts: ADR-169: records that 3D Move mode stays at quarter turns, by choice.

### G-333: Templates store whole copies, not deltas

- Status: Open
- Origin: ADR-170, 2026-11-04; agent scoped it out
- Missing: A template stores a full copy of each piece, not only the parameters that differ from a catalog item (research: existing-template instancing).
- Request: “Keep copies; add connections, variables, bindings, project settings” (user 2026-11-04)
- Questions: Store only the differing parameters?
- Suggested pick: Not while templates keep copies (ADR-060); revisit with G-334 (estimate: effort +80%, value +10%).
- Work: High
- Impact: Low
- Necessity: Low
- Issue: Project templates store full copies of each piece instead of only parameters differing from catalog items.
- Fix: Store per-piece parameter deltas against catalog items; only if templates stop keeping copies.
- Conflicts: ADR-060: templates store embedded design copies; user kept copies again in ADR-170.

### G-355: Shared side with inset and sliding fronts

- Status: Acknowledged (2026-11-27)
- Origin: ADR-190
- Missing: At a shared side, inset fronts and sliding doors keep their own rule (no half overlay).
- Request: Add the possibility to have a common bottom or top between multiple items.
- Questions: Should sliding doors or inset fronts change at a shared side?
- Suggested pick: Keep their rule: an inset front never covers a side; a sliding door runs in its own track.
- Work: Medium
- Impact: Low
- Necessity: Low
- Issue: Inset fronts and sliding doors at a shared side keep their own rule, with no half overlay.
- Fix: Keep as is unless asked; inset fronts never cover a side, sliding doors run in their own track.
- Conflicts: none
- Note: Suggested pick accepted (keep the inset and sliding rules); auto-accepted 2026-11-27.

### G-364: Shelf pins in a diagonal corner

- Status: Open
- Origin: ADR-196, 2026-11-05; design critique, agent scoped it out
- Missing: Pin rows on five-sided boards: adjustable shelves in a diagonal corner (ADR-196 makes them an error instead).
- Request: Not asked; noted in the 2026-11-05 design critique ("critique of design … 1 adr with high and medium issues and fixes per flow") and left out of the ADR.
- Questions: Support pin rows on the diagonal's straight sides?
- Suggested pick: Keep the error until a diagonal pin layout is decided with you. (estimate: effort +10 %, value +3 %)

### G-369: Drop the duplicate push-to-main CI run

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-197 CI analysis 2026-11-05
- Missing: Suggestion D: once deploy waits on CI (ADR-197), the push-to-main CI run re-verifies a tree that was already green on its pull request. The main run is kept.
- Request: Suggest improvements. Triggering less often the ci optimisations? Tests running by domain of change? Do all parts of the app need tests? Gaps/features/docs/unnecessary overcovering tests? (the user chose "all of these 4 + Suggestions A(all) and B(all)"; this suggestion was left out)
- Questions: Keep the main run (the safety net for ff pushes straight to main), or verify main only through the deploy?
- Suggested pick: Keep the main run while ff pushes straight to main. (estimate: no extra work; value 0 % until ff stops)
- Work: Low
- Impact: Low-medium
- Necessity: Low
- Issue: Every merge runs the full checks on the pull request and again on main.
- Fix: Keep while ff pushes straight to main; revisit if ff stops.
- Conflicts: ADR-197 deploy waits on the main CI run

### G-421: Diagonal corners share no side

- Status: Open
- Origin: ADR-207, 2026-11-06; remainder of G-354
- Missing: A diagonal corner unit keeps both its side returns beside a cabinet. L-shape wing ends and a desk's drawer unit share a side since N595 (2026-12-24).
- Request: Add the possibility to have a common bottom or top between multiple items.
- Questions: Should a diagonal corner's side returns be shared with a neighbouring cabinet too?
- Suggested pick: Keep both returns; the five-sided boards and the 45° doors end on them. (estimate: effort +15%, value +3%)
- Work: Medium
- Impact: Low
- Necessity: Low
- Issue: A diagonal corner unit cannot share a side.
- Fix: Let the neighbour or the unit leave its return out and extend the five-sided boards to the shared side.
- Conflicts: none

### G-423: Long-press to select several pieces

- Status: Acknowledged (2026-11-27)
- Origin: ADR-207, 2026-11-06; remainder of G-404 (gesture check)
- Missing: There is no long-press gesture; on a phone the Select toggle adds pieces (ADR-097, ADR-159).
- Request: “Duplicate, mirror and predictable rotate operations”.
- Questions: Add a long-press on a piece that turns Select on and adds the piece?
- Suggested pick: Not needed while the Select toggle covers the phone; add it if users miss it. (estimate: effort +10%, value +5%)
- Work: Low-medium
- Impact: Low
- Necessity: Low
- Issue: A phone user cannot start selecting several pieces by holding a piece.
- Fix: Long-press on the plan, front view and 3D turns Select on and adds the piece.
- Conflicts: none
- Note: Suggested pick accepted (Select toggle covers the phone); auto-accepted 2026-11-27.

### G-424: Connector authoring

- Status: Open
- Origin: ADR-207, 2026-11-06; remainder of G-007
- Missing: Connection kinds are fixed in code (side, corner, stacked, wall); the user cannot define connector points or kinds.
- Request: “Verify, then Quick wins, then Medium effort”; later “guided snapping” and “cross-family composition”.
- Questions: Let the user define connector points on a piece and the rules between them?
- Suggested pick: Not yet; the four built-in kinds cover the requests so far. (estimate: effort +60%, value +10%)
- Work: High
- Impact: Low
- Necessity: Low
- Issue: Connector points and kinds cannot be authored.
- Fix: A connector editor storing points and rules per piece, in its own ADR.
- Conflicts: none

### G-428: Angled walls

- Status: Open
- Origin: ADR-208, 2026-11-06; remainder of G-012 (ADR-208 takes only tracing over a plan picture)
- Missing: Every room wall is parallel to x or z; a wall at another angle cannot be drawn or traced.
- Request: Room and floor plan (context, not a quote)
- Questions: Angled walls need a new ADR against ADR-003/004 (axis-aligned boxes); wanted?
- Suggested pick: Ask first; if wanted, a new ADR for angled walls that keeps pieces axis-aligned to their own wall. (estimate: effort +40%, value +10%)
- Work: High
- Impact: Low-medium
- Necessity: Low
- Issue: Rooms with an angled wall cannot be drawn.
- Fix: A new ADR for angled walls, against ADR-003/004, once the user wants it.
- Conflicts: ADR-003, ADR-004, ADR-059 (walls parallel to x or z)

### G-429: Render run on a laptop GPU

- Status: Open
- Origin: ADR-208, 2026-11-06; remainder of G-022 (ADR-208 takes the WebGPU path-tracer plan)
- Missing: The full render find-it has not been run on a machine with a real GPU since the WebGPU engine was planned.
- Request: Laptop, preview quality (context, not a quote)
- Questions: Can you run the render once on your laptop after ADR-208 ships?
- Suggested pick: Run the full render find-it on a machine with a GPU, on both engines, and record it in the backlog. (estimate: effort +5%, value +10%)
- Work: Low
- Impact: Low-medium
- Necessity: Low
- Issue: The render is checked only in a GPU-less browser.
- Fix: The user runs the render on a laptop GPU and the result is recorded.
- Conflicts: none

### G-430: Bundled CC0 3D models

- Status: Acknowledged (2026-11-27)
- Origin: ADR-208, 2026-11-06; remainder of G-040 (ADR-208 takes placement, drag, snap and templates for models)
- Missing: No 3D models ship with the app; models come only as .glb or .gltf imports (ADR-076).
- Request: “Import 3D models and model libraries”.
- Questions: Which licence for bundled models (CC0)? Which models (fridge, oven, sink, hob)?
- Suggested pick: A small bundled set of CC0 models (fridge, oven, sink, hob) once you agree that licence; one answer also settles G-412's appliance models. (estimate: effort +15%, value +15%)
- Work: Medium
- Impact: Medium
- Necessity: Low
- Issue: There is no ready model library.
- Fix: Bundle a few CC0 models in the app once the licence is chosen.
- Conflicts: none
- Note: User 2026-11-27: "No, imports only" (no bundled models; models come as imports, ADR-076).

### G-431: Board pictures in catalog pictures and cut sheets

- Status: Acknowledged (2026-11-27)
- Origin: ADR-208, 2026-11-06; remainder of G-413 (ADR-208 takes the 2D plan only)
- Missing: Catalog snapshots (packages/core/src/snapshot.ts) and the cut sheets draw boards in their average colour.
- Request: “Render the furniture according to the selected material's color and structure”.
- Questions: Fill catalog pictures and cut sheets with the board picture, against ADR-048's average colour?
- Suggested pick: Keep the average colour as ADR-048 decided; a new ADR only if you want pictures there. (estimate: effort +10%, value +5%)
- Work: Low-medium
- Impact: Low
- Necessity: Low
- Issue: Catalog pictures and cut sheets show boards as plain colour.
- Fix: A new ADR if catalog pictures or cut sheets should show the board picture.
- Conflicts: ADR-048 (catalog pictures and cut sheets use the average colour)
- Note: Suggested pick accepted (keep the average colour, ADR-048); auto-accepted 2026-11-27.

### G-437: Bundled CC0 appliance models

- Status: Acknowledged (2026-11-27)
- Origin: ADR-209, 2026-11-06; remainder of G-412 (ADR-209 takes only the worktop edge profiles)
- Missing: No appliance models ship with the app; appliances come only as .glb imports (ADR-076).
- Request: “To sell designed kitchens”.
- Questions: Bundle a few appliance models under the CC0 licence? Which ones?
- Suggested pick: A few CC0 appliance models once you pick that licence and the models. (estimate: effort +15%, value +10%)
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: A kitchen shows no appliances unless the user imports a model.
- Fix: Bundle a few CC0 appliance models as display-only items once the licence is chosen.
- Conflicts: none
- Note: User 2026-11-27: "No, imports only" (same answer as G-430).

### G-453: Lock a piece's insides

- Status: Acknowledged (2026-11-27)
- Origin: ADR-211, 2026-11-06; remainder of G-337 (its pick covers boards and construction only)
- Missing: A piece's insides (spaces, dividers, shelves, drawers, doors) cannot be locked against changes.
- Request: “Separate locks per parameter” (user 2026-11-04).
- Questions: Add a Lock insides toggle that refuses changes to the piece's spaces?
- Suggested pick: Add Lock insides beside Lock boards and Lock construction when a real project needs it (estimate: effort +15 %, value +5 %).
- Work: Medium
- Impact: Low
- Necessity: Low
- Issue: A piece's insides cannot be locked.
- Fix: A Lock insides toggle in More actions, refused like the other locks.
- Conflicts: none
- Note: Suggested pick accepted (add Lock insides when a real project needs it); auto-accepted 2026-11-27.

### G-463: Arrow keys choose a type in the wizard

- Status: Acknowledged (2026-11-06)
- Origin: ADR-194, 2026-11-06; built by the agent, choice not asked
- Missing: On the Type step the arrow keys move the focus between the type radios without choosing one; Space or Enter chooses. The WAI-ARIA radio pattern also checks the radio on arrow keys, but choosing a type drops the Size answers it cannot use and resets the steps (ADR-191), so arrowing past a type would lose answers.
- Request: ADR-194 item 7 (approved 2026-11-06): "the type radiogroup gets a roving tabindex with arrow keys"
- Questions: Should the arrow keys also choose the type they land on (WAI-ARIA radio pattern), accepting that passing a type drops answers it cannot use?
- Suggested pick: Keep focus-only arrows: closest to the request without losing answers while moving. (estimate: effort +0 %, value +0 %)
- Work: Low
- Impact: Low
- Necessity: Low
- Fix: Arrow keys only move focus between types; Space or Enter chooses (user 2026-11-06).

### G-464: Real-device AR check of ADR-208

- Status: Open
- Origin: ADR-208 tests, 2026-11-06; agent could not run it
- Missing: AR opened on the user's phone, but taps did nothing (user 2026-11-07, fixed in eec2be62). Placing furniture after that fix and AR Quick Look on an iPhone are not checked on a real device.
- Request: Not asked in words; ADR-208 Done when lists the check on a real Android phone and an iPhone (user: 'Build only adrs 201-212').
- Questions: Can you open the live page on an Android phone and an iPhone and try View in AR and Export for AR (.usdz)?
- Suggested pick: You run the two device checks after the merge and tell Claude the result; Claude records it in N213. (estimate: effort +0 % for Claude, value +10 %: the only proof AR works)
- Note: Re-checked 2026-11-07 on main 9f4e59b (code read, no browser): Missing text updated after the AR tap fix.

### G-465: WebGPU render path not run on a real adapter

- Status: Open
- Origin: ADR-208 tests, 2026-11-06; agent could not run it
- Missing: The render check on the WebGPU path was not run: headless Chromium has no WebGPU adapter. Only the WebGL 2 path reached 8 samples at 390 and 1280 px; the switch to WebGPU is unit-tested with a stubbed navigator.gpu.
- Request: Not asked in words; ADR-208 Done when asks for 8 samples on both render engines.
- Questions: Can you run Render on a laptop or phone with WebGPU and report Engine: WebGPU and the sample count?
- Suggested pick: You run it once on a WebGPU device. (estimate: effort +0 % for Claude, value +4 %)

### G-486: The CI build job does not cache Vite build output

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-220 Out of scope, 2026-11-07 (architecture review I-02)
- Missing: ADR-220 caches only the type-check state (node_modules/.tmp). The build job still runs a cold vite build; no build or Vitest result cache.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Is a build cache worth the risk of a stale bundle in CI?
- Suggested pick: Leave the build cold: CI is the source of truth and a stale bundle is a regression risk (estimate: effort +5 %, value +2 %)
- Work: Low
- Impact: Low

### G-488: Research data is not a generated lazy JSON file

- Status: Acknowledged (2026-11-27)
- Origin: ADR-222 Out of scope, 2026-11-07 (architecture review I-04, section 10 question 5)
- Missing: ADR-222 loads the research data through a dynamic import (a lazy chunk). The review's generated public/research/*.json, which removes the two ?raw edges and changes a data layout (ADR-043 lineage), is not built.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Is a generated public/research/*.json an acceptable home for the research data?
- Suggested pick: Keep the lazy chunk; it gives the same first-load saving with no data-layout change (estimate: JSON +25 % effort, +0-5 % value)
- Work: Medium
- Impact: Low
- Note: Suggested pick accepted (keep the lazy chunk); auto-accepted 2026-11-27.

### G-490: Width-independent find-it tests still run at both widths

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-224 Out of scope, 2026-11-07 (architecture review I-06, section 10 question 1)
- Missing: Running find-it tests whose rendered path does not depend on width at one width (about -40 % test CPU) is not built; it amends CLAUDE.md R3 and ADR-108, which stay unchanged.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: May width-independent find-it tests run at one width (amends R3 and ADR-108)?
- Suggested pick: Keep both widths (R3 and ADR-108 unchanged) until the user decides; the saving is CPU time only (estimate: effort +10 %, value +5 %)
- Work: Low
- Impact: Low-medium
- Conflicts: ADR-108: find-it runs at 390 and 1280 px

### G-491: Diagnostics are still translated inside the model

- Status: Open
- Origin: ADR-225 Out of scope, 2026-11-07 (architecture review I-07, section 10 question 4)
- Missing: Diagnostic { code, params } translated at the edge (messageOf), t() out of the model files, materials labels resolved by the caller, and packages/model are not built; ADR-225 adds only a code field.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Accept translate-at-the-edge diagnostics (amends ADR-008 and the ADR-153 translation rule) and a model package?
- Suggested pick: Decide after ADR-225 ships; the code field already lets checks and tests stop keying on text (estimate: effort +60-80 %, value +10 %)
- Work: High
- Impact: Low-medium
- Conflicts: ADR-153: messages are translated where they are written

### G-494: Nesting is not a workspace package

- Status: Acknowledged (2026-11-27)
- Origin: ADR-228 Out of scope, 2026-11-07 (architecture review I-10, section 6)
- Missing: packages/nesting as a pnpm workspace package with its own tsc and Vitest project is not built; ADR-228 keeps it an internal module with a lint boundary.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Is a workspace package worth the extra build and CI setup?
- Suggested pick: Stay internal until a second consumer exists (estimate: effort +25 %, value +2 %)
- Work: Medium
- Impact: Low
- Note: Superseded: nesting is a workspace package since ADR-279 (packages/nesting); nothing left to build.

### G-498: The design store is not split into slices

- Status: Acknowledged (2026-11-27)
- Origin: ADR-231 Out of scope, 2026-11-07 (architecture review I-13)
- Missing: projectSlice, selectionSlice and viewSlice with commit/commitProject as the only seams are not built; designStore.ts stays one file.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Split designStore.ts into slices once ADR-231's helpers are in?
- Suggested pick: Split after ADR-231 if the file is still over 1 500 lines (estimate: effort +20 %, value +3 %)
- Work: Medium
- Impact: Low
- Note: Suggested pick condition not met: src/store/designStore.ts is 1368 lines after ADR-231 (threshold 1 500, wc -l 2026-11-27); no split.

### G-499: The whole app, seller catalog included, is precached on first visit

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-234 Out of scope, 2026-11-07 (architecture review I-16, section 10 question 3)
- Missing: Precaching the shell only and runtime-caching the seller catalog and path tracer on first use (first-visit download about -40 %) is not built: ADR-234 keeps offline before first use (ADR-002, ADR-161).
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Is offline after first use enough for the seller catalog and the path tracer?
- Suggested pick: Keep offline before first use; the budget test stops unplanned growth (estimate: change +10 % effort, -40 % first download, risk: picker empty offline before first use)
- Work: Low
- Impact: Low-medium
- Conflicts: ADR-161: the seller catalog is an offline snapshot

### G-503: The Gaps page still imports the gaps ledger with ?raw

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-219
- Missing: src/ui/Gaps.tsx imports docs/adr/GAPS.md?raw, outside the three data-loader folders ADR-219 allows; eslint.config.js and tests/core-boundary.test.ts carry it as a named allowance so the tree stays green
- Request: User, 2026-11-07: "No regressions shall be introduced"; ADR-219: ?raw imports outside catalog/brands, sellers and research fail
- Questions: Move the ledger import into a loader under packages/core/src (or generated data) so the allowance can go, or keep the Gaps page's ?raw import as an accepted exception?
- Suggested pick: Keep the allowance until the research data leaves ?raw (review section 6 step 5), then move the ledger the same way: it is closest to ADR-219's rule without a behaviour change now
- Work: Low
- Impact: Low
- Necessity: Low

### G-504: Two find-it checks still read a class on an element found by role

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-224 build, 2026-11-07 (architecture review I-06)
- Missing: tests/find-it/info-tip.test.tsx picks the info buttons among all buttons found by role by their info-btn class, and tests/find-it/editor-nav.test.tsx reads the sheet-open and sheet-full classes on the editor's main area (found by role): an info button has no role or name of its own that sets it apart, and the sheet stop is CSS layout. No querySelector remains.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Give InfoTip buttons something users can perceive that sets them apart (for example a shared name prefix already enforced, or aria-haspopup), and assert the sheet stop only through the Resize the sheet slider and the peek's aria-expanded?
- Suggested pick: Keep the two class reads (equal strictness, no change users see) until a role-based marker is chosen (estimate: effort +5 %, value +2 %)
- Work: Low
- Impact: Low

### G-540: Store and tool helper extractions skipped (reuse M2, M3)

- Status: Open
- Origin: reuse health 2026-11-18 M2, M3
- Missing: M2 createExternalValue not extracted: localStorage bodies differ (useLook width default, module-load reads). M3 find-it variants with failed++, ok:!!ok, ok+detail and string width not unified; closing summary in 4 wordings
- Request: Extract the differing helpers
- Questions: Accept a larger extraction under ADR-016?
- Suggested pick: Decide per helper (user)
- Work: Medium
- Impact: Low
- Necessity: Low

### G-541: Remaining duplicates skipped (reuse L5, L7, B1-B3)

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: reuse health 2026-11-18 L5, L7, boundary-blocked
- Missing: L7: assistant.ts isInt and wallfill.ts whole differ from guards.ts; seller origin string in src/online and tools/sellers (tools cannot import src); test picture bases kept literal. B1: Deno assistant function copies cannot import src/. B2 Viewer3D FRONT now uses core panelRoles. B3 tools/sellers pictureExt standalone
- Request: Consolidate where layers allow
- Questions: Allow tools or Deno to import shared code?
- Suggested pick: Keep duplicated (boundary)
- Work: Low
- Impact: Low
- Necessity: Low

### G-543: Hosted Supabase auth settings: confirmations and password length (security M-5)

- Status: Open
- Origin: security health 2026-11-18 M-5
- Missing: supabase/config.toml:231 and :266 enable_confirmations=false; line 187 minimum_password_length=6; assistant cost is per account
- Request: Enable confirmations, raise password minimum, add account-independent assistant budget, check hosted project
- Questions: Apply hosted settings in the Supabase dashboard?
- Suggested pick: User decides (hosted change)
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-545: Dependency upgrades deferred (health-deps): typescript 7, vite 8

- Status: Open
- Origin: dependency health 2026-11-18, .tmp/current/dependency-report.md and CHANGES
- Missing: typescript 7.0.2 typecheck and build fail (packages/core/src/account.ts:98, tests/helpers/warningKeys.ts compiler API); vite 8.3.8 emits a static import of react-three into the main bundle (tests/bundle-boundary.test.ts, ADR-222). vitest 4.1.12 and three-mesh-bvh 0.9.18 are installed (package.json, checked 2026-12-24)
- Request: Fix each blocker, then upgrade
- Questions: Which deferred upgrade should be done next?
- Suggested pick: User decides order
- Work: High
- Impact: Medium
- Necessity: Medium

### G-549: The other workspace packages are not extracted

- Status: Open
- Origin: ADR-279 Out of scope, 2026-11-19 (Claude, under the user's autopilot)
- Missing: nesting, i18n (ADR-280), android-bridge and core (ADR-326) are packages; core holds kernel, catalog, model, cutlist, hardware, room and shopping in one. Not extracted: persist, online, viewer
- Request: Suggest a way to have multiple packages, each managed on its own, which are then reused / used, integrated into the main app with the full functionality
- Questions: One ADR per package in the order above?
- Suggested pick: One ADR per package in the order above, each following the ADR-279 recipe (estimate: effort +10 % per package, value +5 % each)
- Work: High
- Impact: Medium

### G-557: Variants for sink-base, desk and chest

- Status: Acknowledged (2026-11-27)
- Origin: ADR-281, user 2026-11-20 (cut from the ADR)
- Missing: No new shipped variants for sink-base, desk and chest: six truly different designs do not exist with today's generators (desk is gables or pedestals only; sink-base and chest differ by count and width)
- Request: Add variants to these three families once a generator capability makes them genuinely different (e.g. new desk or sink options)
- Questions: none
- Suggested pick: Revisit when a new capability lands
- Work: Medium
- Impact: Low
- Necessity: Low
- Note: Suggested pick accepted (revisit when a new capability lands); auto-accepted 2026-11-27.

### G-573: Legacy rows and ADRs that fail the 2026-11-20 evidence gates

- Status: Open
- Origin: Retro 2026-11-20 (P4, P10); agent scoped it out: the gates exempt rows below N361/F19/D04 and ADRs numbered below 281
- Note: 2026-11-20 (N362): the backlog part is done. All 86 old Done rows had merge evidence on main (a merged PR or the ADR's ship commit), so they stay Done with that evidence appended, the old wording reads "at build time", every old burst marker names its blocker and cost, and the backlog exemption is gone. Left: the ADR part.
- Note: 2026-11-20 (N363, user pick "Re-check each box"): 22 of the 35 boxes are met by runs today; the per-box record is `docs/research/2026-11-20-g573-adr-box-recheck.md`. The 13 left: ADR-080 popovers close on outside tap or Esc, plan and front view both visible at 390 px in a project, a Width change redraws, a Settings-for change shows after reopening, "not clamped"; ADR-081 the switch in a project, Front removes the canvas; ADR-129 the first-sign-in question; ADR-137 "Save to account"; ADR-142 switch account and back (each needs a new check, cost S); ADR-201 needs the first core-only pull request; ADR-208 needs a browser with a WebGPU adapter, and the user's phones for AR.
- Note: 2026-11-27 (N440, user 2026-11-27 "Also do the medium work", suggested pick): the backlog rows of the 22 listed ADRs were checked against main (GitHub commits API, the local clone is shallow): N75 (PR #55, ae82326), N110 (PR #112, 6c9097a) and N113, N115, N118, N119 (PR #110, b219c93) already cited a merge commit on main; N76 (98eca7bc), N130 to N145 (e4caf62d) and the Partially done N206 and N213 (827a9688) now cite their ship commit on main. No row lost Done. The 41 commits the 2026-11-20 check (N362) cited are all ancestors of main. The legacy cut-off stays: dropping `LEGACY_ADR_BELOW` in scripts/ledger_gates.py would fail docs:check on 35 unchecked boxes in those 22 implemented ADRs (ADR-080 7, ADR-081 5, ADR-116 2, ADR-120 2, ADR-208 2, one each in ADR-111, 129 to 131, 133 to 144 and 201), and implemented ADRs are not edited. Still open: the 13 boxes N363 lists.
- Missing: 4 boxes of the 13: ADR-080 the plan and the front view both fully visible at 390 px (the phone sheet covers the front view now, G-735); ADR-129 the first-sign-in question (the user chose upload without asking, G-224, so there is no question to find); ADR-201 needs the first core-only pull request; ADR-208 needs a browser with a WebGPU adapter and the user's phones for AR. Implemented ADRs are not edited, so the legacy cut-off stays.
- Request: User picked 'P4/P10 docs:check gates' from the retro 2026-11-20
- Questions: Accept the ADR-080 and ADR-129 boxes as replaced by later decisions?
- Suggested pick: Yes; check the ADR-201 and ADR-208 boxes when their conditions come
- Work: Low
- Impact: Low
- Necessity: Low-medium

### G-574: CLAUDE.md rules without an incident citation

- Status: Open
- Note: 2026-11-20, user pick "When next changed": a rule gets its citation when it is next changed (the CLAUDE.md rule "Rules cite their incident"); the 8 rules with no incident in the repo wait for the user's reasons.
- Origin: Retro 2026-11-20 (P7); agent scoped it out
- Missing: Existing rules in CLAUDE.md and the skills do not name the incident they answer; the retro traced some (docs/retros/2026-11-20-recurring-patterns.md) and found none in the repo for 8 (translation rule, Gaps page untranslated, feature tree on request, no auto-babysit, sync pending only, regress on request, browser-on-demand, screenshots last)
- Request: User picked 'P7 rules cite incidents' from the retro 2026-11-20
- Questions: Annotate all rules now or as each is next changed? The 8 with no incident in the repo need the user's reason
- Suggested pick: Cite as each rule is next changed (the rule says so); ask the user for the 8 reasons once
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Note: User 2026-11-27: "I'll give reasons"; waiting for the 8 reasons.

### G-575: Extending and L-corner bookcase not modelled

- Status: Open
- Origin: ADR-282 (user 2026-11-21)
- Missing: Telescoping two-part carcass (60–120 cm) and the L-shaped corner layout of the reference bookcase
- Request: I would like to build a cabinet with a few shelves which are connected between each other with dividers, and they go at random distances
- Questions: Wanted later? How is the sliding overlap fixed?
- Suggested pick: Not now (user answer: 'No, dividers only')
- Work: High
- Impact: Low-medium
- Necessity: Low

### G-579: Canvas-native editor study: device and user checks not run

- Status: Open
- Origin: Design spec 2026-11-22 (N366)
- Missing: 30 fps orbit on a mid-range phone; 5-user usability test; keyboard docking on iOS Safari installed PWA; multi-select and loading mockups not drawn
- Request: Prompt defaults: fps target, 5-user test, mockups of all states
- Questions: Run them on ADR-283's build or before it?
- Suggested pick: On ADR-283's build (blocker: no device or test users in the session)
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-583: Catalog rework: web research and published spec/prototype skipped

- Status: Acknowledged (2026-11-27)
- Origin: ADR-291, ui-rework steps 3 and 7
- Missing: No 8–12 product research with links, no weighted scoring and doubt rounds, no published spec or interactive prototype; the concept was picked from three previews in a question.
- Request: Ui rework the catalog part, something seems like verybad ui/ux, replace it with something absolutely different, same toggle approach. / Run it, catalog scope is both
- Questions: Run the research and publish the spec now, or accept the pick as made?
- Suggested pick: Accept the pick; run research only if the finder is to become the default
- Work: Medium
- Impact: Low
- Necessity: Low
- Note: Suggested pick accepted (research only if the finder becomes the default); auto-accepted 2026-11-27.

### G-591: Room divider: Open both sides on corner units

- Status: Acknowledged (2026-11-27)
- Origin: ADR-292
- Missing: Open both sides (twoFaced) applies to cabinets only; corner units keep front-only banding.
- Request: User 2026-11-24: "unable to create furniture that can be used as room dividers with partial walls on and shelves"
- Questions: Extend twoFaced to blind and L-shape corners?
- Suggested pick: Later: no request for a corner divider yet
- Work: Medium
- Impact: Low
- Necessity: Low
- Note: Suggested pick accepted (later, no request yet); auto-accepted 2026-11-27.

### G-592: Room divider: racking check for back-less pieces

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-292
- Missing: No diagnostic when a tall piece has no back; the height figure is a physical fact not in the repo (ADR-010).
- Request: User 2026-11-24: "unable to create furniture that can be used as room dividers with partial walls on and shelves"
- Questions: Warn above what height?
- Suggested pick: No warning until the user gives a figure (user 2026-11-24)
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-593: Room divider: infill on shelves, drawers or hanging spaces

- Status: Acknowledged (2026-11-27)
- Origin: ADR-293
- Missing: A closed panel (infill) is allowed on Empty cells only.
- Request: User 2026-11-24: "unable to create furniture that can be used as room dividers with partial walls on and shelves"
- Questions: Allow an infill behind shelves or drawers?
- Suggested pick: Later: Empty cells cover the reference piece
- Work: Medium
- Impact: Low
- Necessity: Low
- Note: Suggested pick accepted (later, Empty cells cover it); auto-accepted 2026-11-27.

### G-594: Room divider: grooves for an infill panel

- Status: Acknowledged (2026-11-27)
- Origin: ADR-293
- Missing: Infills are fixed between panels with a fixing to choose; no groove option.
- Request: User 2026-11-24: "unable to create furniture that can be used as room dividers with partial walls on and shelves"
- Questions: Offer grooved infills?
- Suggested pick: Later: no request
- Work: Medium
- Impact: Low
- Necessity: Low
- Note: Suggested pick accepted (later, no request); auto-accepted 2026-11-27.

### G-595: Room divider: printed rear sheet in the review pack

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-294
- Missing: The Rear elevation is on screen only; the review pack prints the front.
- Request: User 2026-11-24: "unable to create furniture that can be used as room dividers with partial walls on and shelves"
- Questions: Print the rear elevation too?
- Suggested pick: Later: screen first
- Work: Low
- Impact: Low-medium
- Necessity: Low

### G-603: 3D view: matrixAutoUpdate off for static meshes

- Status: Acknowledged (2026-11-26)
- Origin: ADR-295, goal runner loop 4
- Missing: updateMatrixWorld still runs each frame (about 0.1 ms); turning it off on r3f-managed meshes risks stale transforms Decided 2026-11-26 under the S-leftover rule: no change, 0.1 ms per frame is worth less than the stale-transform risk.
- Request: ADR-295 decision 9 (drag fix)
- Questions: None
- Suggested pick: Leave until a profile shows it matters
- Work: Low
- Impact: Low
- Necessity: Low

### G-606: Four diagnostic codes still cover more than one wording

- Status: Acknowledged (2026-11-23)
- Answer (user, 2026-11-23): build every Low-work gap with its suggested pick; this pick keeps it as it is
- Origin: ADR-296 implementation, 2026-11-26 (G-505 remainder)
- Missing: After ADR-296 split outside-room, taller-than-room and room-island, four codes keep more than one wording (SAME_PROBLEM in tests/diagnostic-codes.test.ts): worktop-corner-joint (no joint vs butt joint without the part that runs through), worktop-edge-size (no size vs too large), drawer-low (all drawers vs one box) and corner-size (diagonal, blind and L corner sizes). Splitting them changes what repairs, checks and tests key on.
- Request: G-505: current code structure/architecture modularity ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Should any of these four codes be split further?
- Suggested pick: Leave them as one code each: each is one problem said per place (estimate: effort +0 %, value +0 %)
- Work: Low
- Impact: Low

### G-608: Kits: handles as a kit edit

- Status: Open
- Origin: ADR-298
- Missing: A kit keeps only the outer size and the boards open; handles are not a kit edit, because no kit has fronts yet.
- Request: User 2026-11-26: "Build template means when we do it you get that prebuilt item, but your customisations are much more limited"
- Questions: none. User 2026-12-14: "Yes, kit edit" — handles become a kit edit (one choice for every front in the kit) once a kit has fronts.
- Suggested pick: Build with the first kit that has fronts; it needs an ADR (`KitEdit` in packages/core/src/designTypes.ts gains `handles`). Blocker: every kit today (packages/core/src/catalog/custom.ts) is open shelving without fronts.
- Work: Low
- Impact: Low
- Necessity: Low

### G-611: Drilling positions for hanging points, worktop fixings and feet

- Status: Open
- Origin: G-439 remainder (N424), 2026-11-27
- Missing: User-value drilling positions exist for carcass joints and back fixings only
- Request: Hardware and fastener completeness
- Questions: Which values would you enter for each (edge distance, spacing)?
- Suggested pick: One joint type at a time, from values you enter, nothing shipped (ADR-010)
- Work: Medium
- Impact: Low
- Necessity: Low

### G-618: UI audit: signed-in, live-site and gesture states not captured

- Status: Open
- Origin: G-509 remainder (N444), 2026-11-27
- Missing: Not captured: signed-in Account, making/copying/stopping share links, Assistant replies, any live-URL check (need an account or the published site); error and repair states, placing and dragging, Move mode, Render and AR export (need scripted gestures or a seeded design with errors)
- Request: UI audit coverage
- Questions: Provide a test account, and allow scripted gesture captures?
- Suggested pick: Script the gesture and error states now; the account states once a test account exists (G-277)
- Work: Medium
- Impact: Low
- Necessity: Low

### G-622: Printed full-size template tiles not measured on paper

- Status: Open
- Origin: G-615 re-check of N30 (N448), 2026-11-27
- Missing: Profiled boards print as 1:1 outlines cut into A4 tiles with 10 mm overlap (packages/core/src/template.ts:1-10); no printed tile has been measured on paper to confirm the scale
- Request: Shaped parts with full-size templates (N30, ADR-040)
- Questions: Can you print one template tile and measure a known length on it?
- Suggested pick: You print one tile from a shaped catalog piece and measure it; a wrong scale becomes a bug
- Work: Low
- Impact: Low
- Necessity: Low

### G-623: Legs under a carcass

- Status: Open
- Origin: G-615 re-check of N34 (N448), 2026-11-27
- Missing: A cabinet stands on a plinth, none or a wall mount only (packages/core/src/types.ts:503-537); legs come only with frames. ADR-044 open question 2 was answered not now (docs/adr-done/ADR-044-new-piece-is-a-data-driven-wizard-a-step-library-and-a-const.md:115)
- Request: New-piece wizard bases (N34, ADR-044)
- Questions: Offer legs under cabinets now (a model change, ADR)?
- Suggested pick: Not now, as answered for ADR-044; recorded so it is findable
- Work: Medium
- Impact: Low
- Necessity: Low

### G-626: Room walls have no thickness

- Status: Open
- Origin: ADR-308, 2026-11-29
- Missing: Walls are lines; the room's inside size is the outline and no wall has a thickness, so a wall cannot be 100 mm or 250 mm thick on the plan or in 3D (packages/core/src/room.ts Room, roomDisplayBoxes draws a fixed 20 mm shell).
- Request: Room editing task 2026-11-29: edit length, height, thickness, angle, split, delete (thickness named in the research list).
- Questions: What default wall thickness, if any, and may it differ per wall? (physical fact, ADR-010; not picked)
- Suggested pick: You give the thickness; Claude adds an optional per-wall thickness in a new room field with its own ADR and schemaVersion. (estimate: effort +20 %, value +10 %)
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: A wall's thickness cannot be set or seen.
- Fix: A new ADR for an optional per-wall thickness once the user gives the value.

### G-630: Room from 3D model: scans with door or window openings, thick walls or skinned meshes are refused or ignored

- Status: Open
- Origin: N457, room GLB import, 2026-11-29
- Missing: footprintFromSegments refuses a mid-height slice with a door gap or a branch (packages/core/src/roomScan.ts); wall thickness is ignored (G-626); skinned meshes are refused and morph targets ignored. Instanced meshes are read since N650.
- Request: Add glb importer for the room
- Questions: Slice at which height for rooms with doors: above the door head?
- Suggested pick: Slice above door height only after the user gives it.
- Work: Medium-high
- Impact: Medium
- Necessity: Medium

### G-632: Room from 3D model: opening detection constants tuned on one file

- Status: Open
- Origin: N459, room GLB wall images and openings, review 2026-11-29
- Missing: FLOOR_BAND 20 mm and WALL_BAND 4 mm in packages/core/src/roomOpenings.ts were tuned on one CAD file (a door on a 25-60 mm threshold reads as a window; a scan rougher than 4 mm gives no openings); a panel or niche set back more than 4 mm inside a wall can read as an opening.
- Request: prompt to goal to fix and address any shapes
- Questions: Are scans or CAD files with thresholds, rough walls or niches expected?
- Suggested pick: Test on a second real model before changing the values.
- Work: Medium
- Impact: Low-medium
- Necessity: Low-medium

### G-633: Mesh editor: delete or hide, recolour, replace with a panel, keep the edit, link to a room

- Status: Open
- Origin: ADR-309, N460, 2026-11-29
- Missing: Delete, hide, recolour (N539) and replace with a panel (N546) are built. Not built: store the edited model on the device (Dexie version), link an edited model to a room, edit instanced or skinned meshes.
- Request: Can the 3d editor edit directly in gbl?
- Questions: Should an edited model be stored and reused for a room?
- Suggested pick: Store and room link only on request (needs an ADR and a Dexie version).
- Work: Medium
- Impact: Medium
- Necessity: Low-medium

### G-653: Audit: no cohesion index

- Status: Open
- Origin: docs/research/2026-12-04-architecture-audit/limitations.md L16 (N470, review pass 1)
- Missing: A cohesion indicator per module. No tool in the repository defines one and the audit installs nothing.
- Request: Architecture audit specification, requirement 11 (metrics)
- Questions: Which cohesion measure is wanted (LCOM variant, shared-import ratio)?
- Suggested pick: Leave unmeasured; coupling numbers carry the ranking
- Work: Medium
- Impact: Low
- Necessity: Low

### G-719: Wall-unit sides cannot be notched for a continuous wall rail

- Status: Open
- Origin: Project-file review session 2026-12-12 (mobila living)
- Missing: With backs set in for the rail gap (ADR-318), a joined wall rail crosses the hung units' sides at the wall; the model draws no notch and the project file cannot store one (backCuts only cut a back around room features).
- Request: Notch sides, keep shared bottom
- Questions: Notch size from the rail's height and depth, or the user's own size? Where on the side (rail height from the bracket datasheet)?
- Suggested pick: Recommended (closest to the request): add the rail notch to each side automatically when wall rails are joined across sides, sized from the rail the user names. Confirm. (estimate: effort +10%, value +10%)
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-724: Assistant sign-up is not protected against invented accounts

- Status: Acknowledged (2026-12-26)
- Origin: Security audit 2026-12-23, S1; N562
- Missing: Email confirmation or CAPTCHA on sign-up is off; the project-wide daily budget only limits the bill
- Request: Fix every finding of the 2026-12-23 security audit
- Questions: Turn on email confirmation, a CAPTCHA, or both?
- Suggested pick: none yet: product decision
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-735: Phone layout issues seen in the 2026-12-23 screenshots

- Status: Open
- Origin: Must fixes 2026-12-23 (N566)
- Missing: At 390 px the 3D view in Cut list is 183 px tall, the Half sheet hides the project front view, Add a piece shows card text above the search box. (The force clicks are gone, N587.)
- Request: All Must rows
- Questions: Are the layout items intended?
- Suggested pick: Check the three layouts with the user
- Work: Low
- Impact: Medium
- Necessity: Medium
- Note: 2026-12-26 (N642): the three layouts changed in CSS; not seen in a browser.

### G-737: Dependency updates held back: three 0.188, pathtracer 0.0.31

- Status: Open
- Origin: Dependency update 2026-12-23 (N568)
- Missing: three 0.188 removes `examples/jsm/postprocessing/GTAOPass.js`, which `src/viewer/ViewerScene.tsx` imports for ambient occlusion (ADR-067): `pnpm build` fails on it (run 2026-12-23), so the upgrade needs a new AO pass. three-gpu-pathtracer 0.0.31 (peer three-mesh-bvh >=0.10.1) not tried.
- Request: Apply safe patch and minor updates
- Questions: Replace GTAOPass with its TSL successor or keep a copy of the WebGL pass?
- Suggested pick: Stay on three 0.187 until a change to the viewer is wanted
- Work: Medium
- Impact: Low
- Necessity: Low
- Note: 2026-12-26 (N642): the SDK is 1.25.0 (app and function); three 0.188 and pathtracer 0.0.31 stay.

### G-742: Audit 2026-12-24: assistant key and workflow runs

- Status: Open
- Origin: Audit 2026-12-24 goal run
- Missing: The live steps are done (four migrations applied, `assistant` function deployed 2026-12-24). Left: the function has no ANTHROPIC_API_KEY secret, so the assistant cannot answer; the repository has no Supabase secrets, so deploy-assistant skips; the seller-pictures and deploy-assistant workflow changes have not run for real; the live migration history has other version numbers than `supabase/migrations` (applied through the API, the first one not recorded), so `supabase db push` needs a repair first; a free project pauses when idle and then the nightly purge does not run
- Request: run goal-runner on the audit ledger
- Questions: Set the Anthropic key (it costs money per request)? Add the two repository secrets? Owner 2026-12-24: the 500 active share links cap is kept and the new wording is approved.
- Suggested pick: Set the key in the Supabase dashboard if the assistant is wanted; repair the migration history before the first `db push`
- Note: 2026-12-28: the function changed on 2026-12-26 (#543) and in N657; no redeploy is recorded.

### G-743: Android app: signed release and store listing

- Status: Open
- Origin: ADR-322
- Missing: The APK in CI is a debug build; no signing key exists and nothing is published
- Request: The user makes a key, sets the four FB_KEY* variables and decides where the app is offered
- Questions: Play Store, or an APK on GitHub Releases?
- Suggested pick: None (publishing was outside the request)
- Work: Medium
- Impact: High
- Necessity: Medium

### G-744: Android app: AR inside the app

- Status: Open
- Origin: ADR-322
- Missing: Android's WebView has no WebXR; the app hands a copy of the design to the web app in the browser, which needs the network
- Request: A native AR screen (ARCore) fed with the model as glTF
- Questions: Is AR through the browser enough?
- Suggested pick: Browser hand-off built (ADR-322)
- Work: High
- Impact: Medium
- Necessity: Low

### G-746: Android app: a space inside a project's piece is not selected again after Android ended the app

- Status: Open
- Origin: ADR-322
- Missing: The piece opens again, without the space that was selected in it. Built (N623), not yet verified: test passed 2026-12-26, no phone
- Request: Restore the space after the piece's model is ready
- Questions: None
- Suggested pick: None
- Work: Low
- Impact: Low
- Necessity: Low

### G-747: Android app: sign-in address missing in Supabase

- Status: Open
- Origin: ADR-322
- Missing: The hosted project's redirect list lacks io.github.chiriacsergiucsv2.furniturebuilder://auth and …://auth/reset, so Google sign-in and password reset from the app end in the web app; the assistant function must also be deployed with the app's origin
- Request: The owner adds both addresses (docs/supabase-setup.md, 3). The function does not deploy on merge: the repository has no Supabase secrets (G-742)
- Questions: None
- Suggested pick: None
- Work: Low
- Impact: High
- Necessity: High

### G-748: Android app: not yet used on a real phone

- Status: Open
- Origin: ADR-322
- Missing: Checked in Chromium with a stand-in for the phone, on simulated Android (Robolectric) and on an Android 16 emulator in CI (tools/android/device-check.mjs, 21/21); no person has held it, no TalkBack pass, no old or slow phone
- Request: Install the APK and go through docs/android/verification.md, Still to check
- Questions: None
- Suggested pick: None
- Work: Medium
- Impact: High
- Necessity: High

### G-750: Android app: a backup file can be cut short

- Status: Open
- Origin: ADR-322
- Missing: A backup file in the user's folder is written beside the old one, then renamed (N624). Java unit tests, lint and the emulator run passed (Android run 51925113839). Not tried with a real backup provider
- Request: Write beside it and rename, where the folder's provider can rename
- Questions: None
- Suggested pick: None
- Work: Medium
- Impact: Low
- Necessity: Low

### G-755: Audit 2026-12-24 findings waiting for a decision

- Status: Open
- Origin: Audit 2026-12-24
- Missing: Audit 2026-12-24 findings still waiting: P2-06, P2-07, P2-15, P2-19, P2-21, P3-04, P3-05 (each needs a dashboard setting, a live database step or a hosting choice). The others were decided and built 2026-12-26 (N635 to N641)
- Request: Not a quote: found by the fix-and-clean run of 2026-12-26
- Questions: One answer per finding
- Suggested pick: Decide the Should findings first

### G-758: Architecture drift left after the audit

- Status: Open
- Origin: Fix-and-clean run 2026-12-26, audit
- Missing: Core keeps mutable settings the UI writes (A-ARCH-5); save-then-open, export gate and large files (A-ARCH-7, 10, 11)
- Request: Not a quote: found by the run's audit
- Questions: Do these refactors?
- Suggested pick: A-ARCH-5 in its own pull request

### G-760: Small audit findings not built

- Status: Open
- Origin: Fix-and-clean run 2026-12-26, audit
- Missing: Repeated test helpers and a doubled file-handle type (A-DUP-3 to 6): a refactor, which ADR-016 allows only when the user asks. The other three findings are built (N657).
- Request: Not a quote: found by the run's audit
- Questions: Which of these are wanted?
- Suggested pick: With the next change to those files

### G-761: Native app: store publishing and release signing

- Status: Open
- Origin: ADR-326 (N646)
- Missing: Store listings, signing keys and release builds for the native iOS and Android app
- Request: Not asked: out of scope of ADR-326
- Questions: Should the app go to the App Store and Google Play, and under which accounts?
- Suggested pick: Decide after slice 1
- Work: Medium
- Impact: Medium
- Necessity: Low-medium

### G-762: Native app not proven on a device (ADR-326)

- Status: Open
- Origin: ADR-326 (N646)
- Missing: A run on a physical device. `native.yml` passed on a branch, emulator steps included (https://github.com/chiriacsergiucs-v2/furniture-builder/actions/runs/52370208696); its one flow (open a design, change drawers and width, restart, cut list) does not use the 3D view, sheet layouts, share codes, import of projects, templates and library rows, or divider dragging (N652, unit tests only). Unbuilt inventory rows have their own gaps (G-769 to G-772)
- Request: generate mobile UI for Furniture Builder, both iOS and Android native versions
- Questions: none
- Suggested pick: Physical device run first
- Work: High
- Impact: High
- Necessity: Medium

### G-763: space-picks browser script fails on main

- Status: Open
- Origin: G-751
- Missing: tools/space-picks/find-it.mjs fails 'the drawing names the shelves' at 360 and 390 px, also without the G-751 change: after the Shelves pick the figure's visible text holds only sizes; the shelves are named by the space's accessible name. Check rewritten 2026-12-28 to read the space buttons' names; not run (browser scripts excluded), so open until one run passes
- Request: Not a quote: found while fixing G-751
- Questions: None
- Suggested pick: None
- Work: Low
- Impact: Low
- Necessity: Medium

### G-764: Phone drawing: some targets and tools lie over the piece

- Status: Open
- Origin: G-751
- Missing: On a phone the 44 px hit areas of the width tag and of the selected space's size tags still reach a few px into the piece in the front view, and the 3D view's tool row (Measure, Hide board, Show only this board) covers the top of a tall piece
- Request: Not a quote: found while fixing G-751
- Questions: Give the drawing less height to clear them, or keep as is?
- Suggested pick: None
- Work: Low-medium
- Impact: Low
- Necessity: Low

### G-766: Regency warning shows on pieces that never use that supplier

- Status: Open
- Origin: UI and design audits 2026-12-27
- Missing: The Parts panel warns about missing Regency codes on a fresh default piece; not changed because it would hide a warning
- Request: UI and design audits (user 2026-12-27)
- Questions: Show it only when the Regency order is used?
- Suggested pick: Keep until the user decides
- Work: Low

### G-768: Native app: iOS is no longer built

- Status: Open
- Origin: ADR-326 point 10, user 2026-12-27
- Missing: iOS is not built or checked: CI builds no iOS app, the sandbox is Linux, so the native app has never run on iOS since the iOS job was removed (N649)
- Request: stop building ios completely, build android and apk only on user specific asking
- Questions: None while the user's rule stands
- Suggested pick: Keep the code cross-platform; build and check iOS only when the user asks, on macOS

### G-771: Native app: account, share links, assistant and seller pictures not built

- Status: Open
- Origin: ADR-326 (N652), docs/native/inventory.md
- Missing: Accounts, sync, share links, the assistant and seller pictures: only `src/online` may make requests (tests/network-boundary.test.ts) and the native app may not import the web app (eslint.config.js), so there is no allowed place for the client. Google sign-in and password reset would also need the redirect URL `furniturebuilder://auth` in Supabase. The Information page is built (N655)
- Request: generate mobile UI for Furniture Builder, both iOS and Android native versions
- Questions: none
- Suggested pick: Owner: allow a shared backend package (network boundary ADR) and moving the feature tree to a package
- Work: Medium
- Impact: Medium-high
- Necessity: Medium

### G-772: Native app: no AR placing or path-traced renders

- Status: Open
- Origin: ADR-326 (N652), docs/native/inventory.md
- Missing: AR placing: the one library found for expo 58, @reactvision/react-viro, sends a usage ping by default, and no dependency with telemetry is allowed (it can be switched off: owner's call). Path-traced renders: the web tracer needs float render targets, and whether expo-gl has them can only be checked on a device. A soft-shadow picture of a piece or project is built
- Request: generate mobile UI for Furniture Builder, both iOS and Android native versions
- Questions: none
- Suggested pick: Owner decides on react-viro with telemetry off
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-775: Phone app: model textures, device check

- Status: Open
- Origin: N653 build
- Missing: Model textures are built (N657: `apps/mobile/src/modelTextures.ts`), but never drawn on a phone or emulator. Device check is part of G-762
- Request: Show model textures; device check
- Questions: none
- Suggested pick: Later slice
- Work: Medium
- Impact: Medium
- Necessity: Low

### G-776: Native app: what the phone's libraries and rules do not allow

- Status: Open
- Origin: ADR-326 (N655)
- Missing: Automatic backup folder on iOS (expo-file-system keeps no bookmark for a picked folder); web https links opening the app (needs association files at the root of chiriacsergiucs-v2.github.io, which this repo does not publish). Also two picture pick pipelines and two image row helpers are left unmerged (ADR-016: no refactor unless asked)
- Request: generate mobile UI for Furniture Builder, both iOS and Android native versions
- Questions: none
- Suggested pick: Leave until a device run
- Work: Medium
- Impact: Low
- Necessity: Low

### G-779: Handle depth: run handles, drawers and flaps

- Status: Open
- Origin: ADR-330, 2026-12-28; agent scoped it out
- Missing: Run handles carry no depth, and drawer travel and flaps do not count a handle depth
- Request: Not a quote: found while building
- Questions: Should a run handle have a depth, and should drawers and flaps count it?
- Suggested pick: Add it when asked (estimate: effort +3%, value +2%)

### G-780: Frame drawers: handles, other frames and trundles

- Status: Open
- Origin: ADR-331, 2026-12-28; agent scoped it out
- Missing: Drawers held by a frame have no handle setting; only bed and table take them; the trundle variants stay greyed; the generic mirror of an L-corner wing does not flip handle holes
- Request: Not a quote: found while building
- Questions: Handles for frame drawers, and which other frames?
- Suggested pick: Add a handle choice for the unit when asked (estimate: effort +4%, value +3%)

### G-781: Turn ring for groups and models

- Status: Open
- Origin: ADR-332, 2026-12-28; agent scoped it out
- Missing: The 3D turn ring is not shown for a group, several pieces or a display-only model
- Request: Not a quote: found while building
- Questions: Should the ring turn a group about its centre?
- Suggested pick: Leave it until asked (estimate: effort +4%, value +2%)

### G-782: CLAUDE.md layout paths are out of date

- Status: Open
- Origin: Audit run 7
- Missing: CLAUDE.md layout section and ADR trigger still name src/core (now packages/core/src), omit the core package and apps/mobile, and list drawingZoom.ts in src/shared; its Language section names src/ui/info/features.ts (now packages/core/src/features.ts)
- Request: Not a quote: found by the run's architecture audit
- Questions: Update CLAUDE.md? Editing it needs your request
- Suggested pick: Yes, paths only

### G-783: Split and Merge do not keep catalog metadata or connections

- Status: Open
- Origin: Audit run 7
- Missing: Split still drops the piece's catalog origin, brand names, wizard answers and connections (ADR-207); Merge drops all catalog metadata except the hardware-to-choose warning (kept with N687)
- Request: Not a quote: found by the run's review
- Questions: Which of these should the new pieces keep?
- Suggested pick: Keep the hardware-to-choose warning on Merge

### G-784: Test-only exports, sample i18n entries and an uneven model cap

- Status: Open
- Origin: Audit run 7
- Missing: Sample-project Russian entries in data-catalog.ts serve only test fixtures; hasDoor, toggleDoor and useARFloorFound are used only by tests; the phone app caps a file at 100 models and the web does not
- Request: Not a quote: found by the run's dead-code audit
- Questions: Remove the unused entries and align the cap?
- Suggested pick: Leave until those files change

### G-785: Projects already saved with a room feature at a negative position still do not open

- Status: Open
- Origin: 2026-12-30 sweep, N678
- Missing: A way to open a project whose saved room has a negative feature position
- Request: Fix the sweep's Must bugs
- Questions: Repair on read with a notice, or accept and diagnose?
- Suggested pick: open
- Work: Low-medium
- Impact: High
- Necessity: Medium
- Issue: moveWall could save a negative from; validateProject refuses the row
- Fix: Repair on read with a notice

### G-786: After a reload while signed out, another account's items are shown, listed and exported

- Status: Open
- Origin: 2026-12-30 security review of PR 579; rest after N687 (#584, merged)
- Missing: on main (N687): a signed-out start hides linked items from lists and the .zip download; their pictures leave the .zip too (N689). The folder backup still holds them
- Request: Fix the sweep's Must bugs
- Questions: Should a signed-out device hide items linked to any account, as right after sign-out?
- Suggested pick: open
- Work: Low
- Impact: Medium
- Necessity: Medium
- Issue: initAccount never calls refreshHidden when signed out (ADR-142)
- Fix: Refresh hidden on every initAccount path and before import or export

### G-787: Share record reads have no daily budget

- Status: Open
- Origin: security audit, N687, left out by the agent
- Missing: open_share (share record reads) has no daily limit per owner or project; only the pictures do (G-757)
- Request: Not a quote: found by the run's security audit
- Questions: Which daily caps per owner and per project?
- Suggested pick: Same budget shape as the picture budget; the owner sets the numbers
- Work: Low-medium
- Impact: Medium
- Necessity: Medium

### G-788: Merge and split repeat the project reference walk

- Status: Open
- Origin: dead code and duplication audit, N687
- Missing: mergeCarry.carryRecords and splitCarry.splitRecords repeat the same walk over project references
- Request: Not a quote: found by the run's audit; a refactor needs the user's ask (ADR-016)
- Questions: Refactor into one shared walk?
- Suggested pick: Yes, when the user asks for refactors
- Work: Medium
- Impact: Low
- Necessity: Low

### G-789: A wall can be moved through the opposite wall

- Status: Open
- Origin: test writer, N689
- Missing: moveWall (packages/core/src/roomEdit.ts) accepts a wall moved past the opposite wall: a 3000x2000 room with wall 0 moved 4000 commits a mirrored outline
- Request: Not a quote: found while testing
- Questions: Refuse the move with a reason, or allow the flipped room?
- Suggested pick: Refuse with a reason
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-790: Project settle chain is written three times

- Status: Open
- Origin: cleanup-sweep, N689
- Missing: the project settle chain (prune joints and edges, refresh run parts, resolve placements) is written three times: designStore passProject, apps/mobile projectEdit commit and projectView settle
- Request: Not a quote: found by cleanup-sweep
- Questions: One core function for the chain?
- Suggested pick: Yes, keeping settle's skip of linked copies and locks
- Work: Medium
- Impact: Low-medium
- Necessity: Low-medium

### G-791: A crafted project with many overlapping pieces freezes the tab

- Status: Open
- Origin: audit run 9, 2027-01-01
- Missing: sizeProblem counts units only; 2000 pieces at one position take minutes and about 1.7 GB while the every-pair overlap check runs (packages/core/src/projectModel.ts)
- Request: Not a quote: found by the run's audit
- Questions: Which item or overlap budget should an outside file be refused above?
- Suggested pick: Refuse outside documents above an overlapping-pair budget; the owner sets the number
- Work: Low-medium
- Impact: Medium
- Necessity: Medium

### G-792: Throwaway accounts can fill the database

- Status: Open
- Origin: audit run 9, 2027-01-01
- Missing: Sign-up has no email confirmation or CAPTCHA and storage limits are per account, so about 20 accounts fill the free database (docs/supabase-setup.md)
- Request: Not a quote: found by the run's audit
- Questions: Turn on CAPTCHA or email confirmation, or add a project-wide storage ceiling?
- Suggested pick: CAPTCHA in the dashboard (related: G-724)
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-793: One unusable leftover makes a board's whole layout invalid

- Status: Open
- Origin: audit run 9, 2027-01-01
- Missing: A leftover no larger than twice the trim makes every part of its board invalid-job; the existing test expects it (packages/nesting/tests/nesting.test.ts)
- Request: Not a quote: found by the run's audit
- Questions: Skip such a leftover and lay out the rest, or keep refusing the board?
- Suggested pick: Skip it and name it
- Work: Low
- Impact: Medium
- Necessity: Low-medium

### G-794: The phone app sets the plan picture scale only by tapping

- Status: Open
- Origin: audit run 9, 2027-01-01
- Missing: Screen-reader and switch users cannot choose the two points (apps/mobile/src/RoomSurfaces.tsx)
- Request: Not a quote: found by the run's audit
- Questions: Add a crosshair moved by buttons with Set point?
- Suggested pick: Yes
- Work: Medium
- Impact: Medium
- Necessity: Low-medium

### G-795: An untouched placeholder piece counts as not open

- Status: Open
- Origin: audit run 9, 2027-01-01
- Missing: First visit: the Editor shows Chest of drawers while the phone nav has no Cut list and More lists files for it (src/ui/App.tsx, MoreMenu.tsx)
- Request: Not a quote: found by the run's audit
- Questions: Treat the design as open while the Editor is shown?
- Suggested pick: Yes
- Work: Low
- Impact: Low-medium
- Necessity: Low-medium

### G-796: Web and phone copy pure rules

- Status: Open
- Origin: audit run 9, 2027-01-01
- Missing: 3D room scan walk, model import checks and several label rules are written twice (apps/mobile and src); see run 9 reuse audit
- Request: Not a quote: found by the run's audit
- Questions: Move them to shared packages (a refactor, ADR-016)?
- Suggested pick: Yes, when the user asks for refactors
- Work: Medium
- Impact: Low-medium
- Necessity: Low-medium

### G-797: The share picture budget migration is not applied to the live project

- Status: Open
- Origin: audit run 9, 2027-01-01
- Missing: supabase/migrations/20261231000000_share_picture_budget_first.sql and the assistant action-size cap are not deployed
- Request: Not a quote: found by the run's audit
- Questions: Apply the migration and deploy the function?
- Suggested pick: Yes
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-798: Run 9 low findings left open

- Status: Open
- Origin: audit run 9, 2027-01-01
- Missing: Database L1-L5, L7, L8; security L3-L6; accessibility L2, L3, L5; web-guideline and design minors (autofocus on phones, placeholders, view switch height, ui-design Material line)
- Request: Not a quote: found by the run's audit
- Questions: Which of these should be built?
- Suggested pick: Database L1 with its test stub first
- Work: Medium
- Impact: Low
- Necessity: Low
