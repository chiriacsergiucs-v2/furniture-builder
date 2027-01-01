# Gaps archive — gaps that are Done (ADR-082)

Gaps that were built or no longer apply, moved here from [GAPS.md](GAPS.md) by `pnpm gaps archive` (and by
`pnpm gaps sync`). Kept so every G id cited in an ADR or the backlog still resolves. New ids continue after the
highest id in either file.

## Gaps

### G-001: Board pictures only in 3D

- Status: Done (ADR-206)
- Origin: ADR-048, 2026-10-24 06:54 UTC; agent scoped it out
- Missing: Front-view carcass panels already show the board picture; still plain colour or outline: door/drawer fronts in the front view, the front-view SVG download (patterns stripped, src/ui/shell/files.ts:31), catalog snapshots (src/core/snapshot.ts:273,312), the plan and cut sheets.
- Request: “Render the furniture according to the selected material's color and structure”, then “any image as color/background for the material”.
- Questions: Fill which drawings with the picture: plan, front view, SVG download, catalog pictures, cut sheets?
- Suggested pick: Fill every 2D drawing with the picture as an SVG <pattern> (the data URL is already stored), rotated with the grain. Fill fronts in the front view. Use the same fill in catalog snapshots and the SVG download. Cut sheets keep a light tint, for legibility when printed. (estimate: effort +30%, value +25%)
- Work: Medium
- Impact: Medium
- Necessity: Low-medium
- Issue: Board pictures show only on front-view carcass panels; fronts, SVG download, catalog pictures and plan stay plain colour.
- Fix: Fill fronts, plan and SVG download with the picture as a grain-rotated SVG pattern; keep cut sheets tinted.
- Conflicts: ADR-048: decided catalog pictures and cut sheets use the picture's average colour.
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): text partly wrong. The front view already fills carcass panels with the picture, rotated with the grain (src/ui/Elevation.tsx:51-61, :147-164, since 009173a). Still plain colour: fronts in the front view (outlines), the SVG download (patterns stripped, src/ui/shell/files.ts:30-34), catalog snapshots (src/core/snapshot.ts:266), the plan and cut sheets.
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: 2026-11-06: ADR-206 takes over fronts in the front view and the front-view SVG download; the plan, catalog pictures and cut sheets moved to G-413 (ADR-048 decided the average colour for catalog pictures and cut sheets).

### G-002: Decor list not in exports

- Status: Done (ADR-133)
- Origin: ADR-048, 2026-10-24 08:27 UTC; agent scoped it out
- Missing: The decor list is not in exported files. It has to be imported again on each device.
- Request: “Render the furniture according to the selected material's color and structure”, then “any image as color/background for the material”.
- Questions: Embed only the decors a design uses, or offer the whole list too?
- Suggested pick: Embed the decors a design uses in its export (the pictures already are), plus an optional “Include my whole decor list” checkbox. Needs a schemaVersion bump with old readers kept. (estimate: effort +10%, value +10%)
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): origin is ADR-049 (the decor list, Dexie v6 decors), not ADR-048. Boards made from decors already travel in exported files with their code (src/core/materials.ts:286-293). Only exporting the whole decor list remains.
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): the folder and .zip backup carries the decor list and restore adds it on another device (src/core/backup.ts:22, :138-199).

### G-003: Materials fields overlap at 375 px

- Status: Done (ADR-202)
- Origin: ADR-048, 2026-10-24 08:27 UTC; agent scoped it out
- Missing: At phone width the Materials row (Dialogs.tsx:362-390) collapses to a 36px 1fr grid (styles.css:2670-2672), so "Thickness" likely overlaps "Has grain"; not checked in a browser.
- Request: Phone-first (CLAUDE.md: no overlap or sideways scroll at 390 px) (context, not a quote)
- Questions: None; it is a bug.
- Suggested pick: Re-check at 375 px and fix the field grid. It is a bug, not a choice. (estimate: effort +1%, value +3%)
- Work: Low
- Impact: Low-medium
- Necessity: Medium-high
- Issue: On a phone the Materials fields likely overlap (Thickness over Has grain); never checked in a browser.
- Fix: Check at 375 px and fix the phone field grid in the Settings materials row.
- Conflicts: none
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): still likely (not checked in a browser): the phone materials row is 36px 1fr (src/styles.css:2333-2335). Materials now lives in the Settings dialog (ADR-080, src/ui/Settings.tsx), not inline.
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.

### G-007: Connector engine and stored connections

- Status: Done (ADR-207)
- Origin: Research, 2026-10-24 15:42 UTC; agent default, accepted by the user
- Missing: Semantic connectors (typed joint points), an assembly graph beyond side-by-side pairs, and connector authoring are not built (stored side-by-side connections exist: ADR-168, ADR-170, ADR-179; see G-092, G-329).
- Request: “Verify, then Quick wins, then Medium effort”; later “guided snapping” and “cross-family composition”.
- Questions: Write one ADR for stored connections between pieces (side by side, on top, in corner, against wall)?
- Suggested pick: One ADR for stored connections between pieces (side by side, on top, in corner, against wall). Snap, Mirror a run, run parts and Merge would all read them, so pieces move together and the plan explains why. (estimate: effort +60%, value +35%)
- Work: High
- Impact: Medium
- Necessity: Low-medium
- Issue: No typed connectors, on-top or corner connections, assembly graph or connector authoring; only side-by-side connections exist.
- Fix: One ADR extending stored connections to on-top, corner and against-wall, read by snap, mirror and merge.
- Conflicts: none
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: Re-checked 2026-11-05 on main c4a15bd (code read, no browser): Missing text updated to the current code.
- Note: 2026-11-06: ADR-207 takes over typed connections (side, corner, stacked, against wall) read by snap, move, Mirror a run and Merge. Run parts reading connections moved to G-420; connector authoring to G-424.

### G-008: AR, plan review, shared structural elements

- Status: Done (ADR-208)
- Origin: Research, 2026-10-24 15:42 UTC; agent default, accepted by the user
- Missing: A professional review pack (ADR-121) and common top/bottom panels (ADR-165) exist; AR placement and shared side panels between pieces are still not built.
- Request: Features from the competitor research (context, not a quote)
- Questions: Which first: WebXR AR, a review pack, or shared side panels?
- Suggested pick: AR: WebXR with the existing three.js scene (Android Chrome, offline, no new service), plus a USDZ export for iPhone Quick Look. Review: a “review pack” of print sheets plus the design file. Shared elements: one shared side panel between touching cabinets, building on ADR-047. (estimate: effort +50%, value +20%)
- Work: High
- Impact: Low-medium
- Necessity: Low
- Issue: No AR placement and no side panel shared between touching cabinets.
- Fix: WebXR AR from the three.js scene plus USDZ export; one shared side panel between touching cabinets.
- Conflicts: none
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: 2026-11-06: ADR-208 takes over WebXR AR and the USDZ export. Shared side panels were built by ADR-190 and the review pack by ADR-121, so nothing else remains.

### G-009: Supplier feeds and ordering

- Status: Done (rejected by the user 2026-11-07, ADR-217)
- Origin: ADR-063, 2026-10-24 15:51 UTC; user decision
- Missing: Column maps for other suppliers' price files, order files, live feeds, stock and online ordering are not built (ADR-063 Deferred); the Regency export refresh exists (ADR-172).
- Request: “Put to pending any that require non-free services”.
- Questions: Build the offline step (supplier price-file column maps and order files)? Which suppliers first?
- Suggested pick: An offline middle step that needs no service: a column map for each supplier's own price-list file (Egger, Kronospan, Kastamonu, Fundermax) into the ADR-062 price list, and an order file per supplier from the shopping list. This covers most of the value with no backend. (estimate: effort +25%, value +40% of what live feeds give)
- Work: Medium
- Impact: Medium
- Necessity: Low-medium
- Issue: No import maps for other suppliers' price files and no per-supplier order files.
- Fix: Offline column maps for Egger, Kronospan, Kastamonu, Fundermax price files and per-supplier order files.
- Conflicts: none
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: Re-checked 2026-11-05 on main c4a15bd (code read, no browser): Missing text updated to the current code.

### G-010: Worktop joints and corner runs

- Status: Done (ADR-205)
- Origin: ADR-054, 2026-10-24 15:54 UTC; agent scoped it out
- Missing: No worktop joints and no corner runs. Out of scope.
- Request: Kitchen runs with plinth, filler, sink front (context, not a quote)
- Questions: Mitred or butt joint as the default? Corner runs first?
- Suggested pick: Corner runs: an L run where the worktop is mitred or butt-jointed (the user picks), with the joint drawn on the plan and listed in the cut list. Corner cabinets already exist (ADR-025). (estimate: effort +40%, value +30%)
- Work: Medium-high
- Impact: Medium
- Necessity: Medium
- Issue: Kitchen runs cannot turn a corner and worktops have no joints.
- Fix: L-shaped corner runs with a user-picked mitred or butt worktop joint, drawn on the plan and cut list.
- Conflicts: none

### G-011: Handle projection and exact swing arcs in the check

- Status: Done (N421)
- Origin: ADR-057, 2026-10-24 15:54 UTC; agent scoped it out
- Missing: No handle projection; door swings are not exact arcs in the check (drawn arcs were fixed, the check still uses a box).
- Request: Opening clearance for doors, drawers, flaps (context, not a quote)
- Questions: Use the handle depth from the handle schedule and the real arc on the hinge side?
- Suggested pick: Check the real quarter-circle on the hinge side plus the handle depth from the handle schedule (ADR-024). This also unblocks the ADR-071 “reverse the hinge” repair. (estimate: effort +25%, value +20%)
- Work: Medium
- Impact: Medium
- Necessity: Medium
- Issue: Door clearance check uses a box, not the real swing arc, and ignores handle projection.
- Fix: Check the hinge-side quarter-circle plus a user-entered handle depth from the handle schedule.
- Conflicts: ADR-057: decided clearances are axis-aligned boxes; an arc check changes that decision.

### G-012: Angled walls and plan tracing

- Status: Done (ADR-208)
- Origin: ADR-058/059, 2026-10-24 15:54 UTC; agent scoped it out
- Missing: No angled walls, no tracing over a picture of a plan.
- Request: Room and floor plan (context, not a quote)
- Questions: Tracing over a picture now? Angled walls need a new ADR against ADR-003/004; wanted?
- Suggested pick: Tracing: put a picture of your plan under the drawing at a scale you set from one known wall, then draw over it. Angled walls clash with ADR-003/004 (axis-aligned) and would need a new ADR; ask first. (estimate: effort +20% (tracing), value +15%)
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: Rooms cannot have angled walls, and a plan picture cannot be traced over.
- Fix: Put a plan picture under the drawing, scaled from one known wall, and trace over it.
- Conflicts: none
- Note: 2026-11-06: ADR-208 takes over only tracing over a picture of a plan. Angled walls moved to G-428.

### G-013: Templates from selected pieces

- Status: Done (merged into G-032)
- Origin: ADR-060, 2026-10-24 15:54 UTC; agent scoped it out
- Missing: A template can only be made from a whole project, not from selected pieces.
- Request: Reusable project templates (context, not a quote)
- Questions: Build together with multi-select (G-032)?
- Suggested pick: “Save selection as template”. It needs multi-select, which ADR-069 also left out, so build both together. (estimate: effort +15%, value +10%)
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): merged into G-032 (it needs multi-select).

### G-014: Undo across reloads and in the library

- Status: Done (N431)
- Origin: ADR-051, 2026-10-24 15:54 UTC; agent scoped it out
- Missing: Restorable project versions exist (ADR-123), but the undo stack is still lost on reload and deleting saved projects/designs on the Projects page has no undo or Recently deleted list.
- Request: Undo and redo for project changes (context, not a quote)
- Questions: Keep undo per project on the device? A 30-day Recently deleted list for the library?
- Suggested pick: Keep the undo stack per project in IndexedDB (new Dexie version). Make library deletes go to a 30-day “Recently deleted” list instead of being final. (estimate: effort +20%, value +15%)
- Work: Medium
- Impact: Medium
- Necessity: Medium
- Issue: Undo history is lost on reload, and deleting saved projects or designs is final.
- Fix: Store undo per project in a new Dexie version; send library deletes to a 30-day Recently deleted list.
- Conflicts: ADR-051: decided project history is not saved and starts empty on open.
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): still valid; the library is now the Projects page (ADR-078). Dexie v8 has no undo table and there is no Recently deleted list.
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: User 2026-11-27: "Recently deleted only" (no persistent undo stack). Built by ADR-305 (N431): Dexie v13 `recentlyDeleted`; Projects › Delete moves a project or piece there for 30 days, with Restore and Delete forever; readable rows older than 30 days are purged at app start with the count shown. Evidence: `tests/recently-deleted.test.ts`, `tests/find-it/projects-recently-deleted.test.tsx` (390 and 1280 px).
- Note: User 2026-11-27: "Recently deleted only" (no persistent undo stack).

### G-016: Export blocking never tried in a browser

- Status: Done (ADR-201)
- Origin: ADR-062/064, 2026-10-24 17:52 UTC; agent scoped it out
- Missing: Not checked by any find-it: the blocked-export message (src/ui/Output.tsx:140-146) and the blocked Shopping list CSV and Print (src/ui/Shopping.tsx:202-279).
- Request: Errors block export (ADR-008) (context, not a quote)
- Questions: None; add the find-it step.
- Suggested pick: Add a find-it step: make an error, check that CSV and Print are disabled, and that the message says why. (estimate: effort +2%, value +5%)
- Work: Low
- Impact: Low-medium
- Necessity: Medium
- Issue: No acceptance test checks the blocked-export reason message or the blocked Shopping list CSV and Print.
- Fix: Add a find-it step: cause an error, check CSV and Print disabled and the reason shown.
- Conflicts: none
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): partly resolved. tools/editor-modes/find-it.mjs:202-216 checks CSV and Print are disabled on an error and tools/edge-band/find-it.mjs:218-221 checks CSV is blocked (both pass per N88). Not checked: the message saying why (src/ui/Output.tsx:139), and that the Shopping list CSV and Print are blocked.
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.

### G-017: Drag a catalog item onto the plan

- Status: Done (ADR-094)
- Origin: ADR-065, 2026-10-24 18:55 UTC; user decision
- Missing: No dragging a catalog item from Add a piece onto the plan (option 2). You chose option 1.
- Request: “Drag and drop is implemented?”
- Questions: Build option 2 now, reusing the drag code?
- Suggested pick: Option 2 reuses the same pointer code: hold a catalog card and drop it on the plan, with the snap preview from ADR-070. (estimate: effort +25%, value +20%)
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): dragging a catalog item onto the plan adds the piece (src/ui/pieceDrag.ts, src/ui/Project.tsx:1374).

### G-018: Turn by dragging; Esc selection bug

- Status: Done (ADR-169)
- Origin: ADR-065, 2026-10-24 18:55 UTC; agent scoped it out
- Missing: No turning by dragging (no turn handle on the plan). After Esc cancels a plan drag, the following click likely still selects the piece (Esc at Project.tsx:1313-1317 does not suppress the click at Project.tsx:1604-1612); not reproduced.
- Request: Drag and drop on the plan (context, not a quote)
- Questions: A 90-degree turn handle on the selected piece?
- Suggested pick: A turn handle on the selected piece that steps 90° (ADR-003 keeps whole angles). Fix the Esc bug. (estimate: effort +10%, value +10%)
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): partly resolved. ADR-069 added Turn 90° buttons and R / Shift+R. No turn handle on the plan. The Esc bug is most likely still there: the piece's onClick still calls select() (src/ui/Project.tsx:1011); not reproduced.
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.

### G-019: Textures in Realistic mode

- Status: Done (3a9dafe)
- Origin: ADR-067, 2026-10-24 19:55 UTC; agent default, accepted by the user
- Missing: No textures, so Realistic mode uses plain finishes (matte, satin, gloss).
- Request: “Realistic looks … rendering high quality 3D designs … to sell designed kitchens”.
- Questions: Use your own board pictures (ADR-048) as textures?
- Suggested pick: Use your own board pictures (ADR-048) as textures in Realistic mode, to scale with the grain direction. This needs no bundled files and no licence question. (estimate: effort +20%, value +35%)
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): resolved: Realistic mode has used the user's board pictures as textures since it shipped (src/viewer/Viewer3D.tsx:701, 715-717; UVs follow the grain). Bundled wood-grain textures were not the suggested pick and stay out (ADR-067).

### G-020: Appliances, sinks, edge profiles, client sheet

- Status: Done (ADR-206)
- Origin: ADR-067/068, 2026-10-24 19:55 UTC; agent default, accepted by the user
- Missing: Remaining: a client sheet with render and price, worktop edge profiles, bundled CC0 appliance models.
- Request: “To sell designed kitchens”.
- Questions: Client sheet first? Which licence for bundled appliance models (CC0)?
- Suggested pick: Client sheet: one printable page with the PNG render, the piece list and the ADR-062 price. Appliances come through ADR-076 imports plus a few CC0 models once you pick that licence. Edge profiles: three profile choices drawn on the worktop. (estimate: effort +45%, value +40%)
- Work: Medium-high
- Impact: Medium
- Necessity: Low-medium
- Issue: No client sheet with render and price, no worktop edge profiles, no bundled appliance models.
- Fix: One printable client sheet with render, piece list and price; three drawn edge profiles; CC0 models once licensed.
- Conflicts: none
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): partly resolved. Appliances and sinks can be imported as .glb (ADR-076); appliance niches (ADR-036) and a sink base exist. Remaining: client sheet, worktop edge profiles, bundled CC0 models (licence question).
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: 2026-11-06: ADR-206 takes over the printable client sheet (render, piece list, price); worktop edge profiles and bundled CC0 appliance models moved to G-412.

### G-021: Blender / glTF export

- Status: Done (ADR-206)
- Origin: ADR-068, 2026-10-24 19:55 UTC; agent default, accepted by the user
- Missing: No Blender or glTF export.
- Request: High-quality renders (context, not a quote)
- Questions: Add Export scene (.glb) with three.js GLTFExporter?
- Suggested pick: three.js already ships GLTFExporter, so no new dependency: “Export scene (.glb)” with materials and pictures, ready for Blender. (estimate: effort +10%, value +15%)
- Work: Low-medium
- Impact: Low-medium
- Necessity: Low
- Issue: The 3D scene cannot be exported to Blender or glTF.
- Fix: Add Export scene (.glb) using three.js GLTFExporter with materials and pictures.
- Conflicts: none

### G-022: Render not checked on a laptop GPU

- Status: Done (ADR-208)
- Origin: ADR-067/068, 2026-10-24 20:43 UTC; blocked by the environment
- Missing: Remaining: three-gpu-pathtracer still pinned at 0.0.27 on WebGL; no WebGPU path-tracer ADR.
- Request: Laptop, preview quality (context, not a quote)
- Questions: Can you run the render once on your laptop? Plan the WebGPU path-tracer upgrade?
- Suggested pick: Run the full render find-it on a machine with a GPU. Write an ADR for the WebGPU path-tracer upgrade before the WebGL build stops working. (estimate: effort +5%, value +10%)
- Work: Low-medium
- Impact: Low-medium
- Necessity: Low
- Issue: The path tracer is pinned to an old WebGL version with no upgrade plan.
- Fix: Write an ADR for a WebGPU path-tracer upgrade before the WebGL build stops working.
- Conflicts: none
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): partly resolved per documents: ADR-068 records the user's full 256/256 render and Save PNG on a laptop; N88 ran the scripted full render and Save PNG at 1280 px and 18/18 at 390 px. Remaining: three-gpu-pathtracer still pinned at 0.0.27 on WebGL, no WebGPU ADR.
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: 2026-11-06: ADR-208 takes over the WebGPU path-tracer upgrade plan. Running the render on the user's laptop moved to G-429.

### G-023: No outline on selection in Realistic mode

- Status: Done (ADR-087)
- Origin: ADR-067, 2026-10-24 20:59 UTC; agent scoped it out
- Missing: In Realistic mode a selected piece shows only a green tint, with no outline.
- Request: Select pieces in 3D (ADR-014) (context, not a quote)
- Questions: None; add the outline pass.
- Suggested pick: Add an outline pass in Realistic mode, the same as Preview mode. (estimate: effort +5%, value +5%)
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): duplicate of G-064 (Done, ADR-087): SelectionOutline is drawn in Simple and Realistic (src/viewer/Viewer3D.tsx:647-681), checked by tools/selection-look/find-it.mjs.

### G-024: Research marks not readable

- Status: Done (obsolete: ADR-110)
- Origin: Research, 2026-10-24 21:22 UTC; blocked by the environment
- Missing: “List my Interested features” is unanswered: the marks are only in your browser.
- Request: “List all features … I marked as interested”.
- Questions: Can you export research-decisions-<date>.json?
- Suggested pick: You export research-decisions-<date>.json once; then Claude reconciles it with the ADRs. (estimate: effort 0%, value needs your file)
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): no longer applies: the user removed the research decisions download and upload on purpose (ADR-110, “Remove all, including spec export”).

### G-025: Cross-family composition and room presets

- Status: Done (ADR-210)
- Origin: Research, 2026-10-24 21:28 UTC; agent scoped it out
- Missing: No wardrobe or desk room presets that place several pieces, and a kitchen run plus a desk in one project is unchecked; Fill the room fills kitchen walls (ADR-173, ADR-177).
- Request: The 14 features you selected at 21:28 (context, not a quote)
- Questions: Check each against the app and write ADRs for what is missing?
- Suggested pick: Check each against the app with find-it. Write an ADR for whatever is missing (likely: one project mixing a kitchen run with a desk, and room presets that place several pieces at once). (estimate: effort +30%, value +20%)
- Work: Medium
- Impact: Medium
- Necessity: Low-medium
- Issue: No room presets that place several pieces; a kitchen run plus a desk in one project is unchecked.
- Fix: Find-it check of mixed projects, then an ADR for multi-piece room presets.
- Conflicts: none
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): partly resolved; text partly wrong. Cross-family composition was already checked (N48, tools/ensemble/find-it.mjs: base cabinet + wardrobe + daybed). Remaining: built-in room presets that place several pieces; a kitchen run plus a desk in one project not checked.
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: Re-checked 2026-11-05 on main c4a15bd (code read, no browser): Missing text updated to the current code.
- Note: ADR-210 adds room presets and checks a kitchen run with a desk; Fill the room for other rooms is G-446.

### G-026: Free-angle rotation

- Status: Done (ADR-121)
- Origin: Research, 2026-10-24 21:29 UTC; user decision
- Missing: Free-angle rotation is ruled out by ADR-003/004 (axis-aligned, whole mm).
- Request: “Predictable rotate”.
- Questions: Keep 90-degree turns only (acknowledge)?
- Suggested pick: 90° turns cover “predictable”. Free angles need a new ADR; not recommended unless you have angled rooms.
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): pieces can stand at any whole-degree angle (src/core/project.ts:514-522); typing the angle is hidden, tracked by G-311.

### G-027: Bottom sheet drag, mode bar, old find-it scripts

- Status: Done (ADR-211)
- Origin: ADR-079, 2026-10-24 23:07 UTC; agent scoped it out
- Missing: Remaining: the phone bottom sheet opens only by tap (App.tsx:746-757, no drag); on desktop the Compose / Build & Preview switch is still its own row (App.tsx:687-708).
- Request: “Help with the sticky bars top and bottom, they occupy too much”.
- Questions: Three stops for the sheet (peek, half, full)? Mode switch in the top bar on desktop?
- Suggested pick: Drag handle with three stops (peek, half, full). Move the mode switch into the top bar on desktop. Update the old scripts so every earlier feature is found again in the new shell. (estimate: effort +25%, value +25%)
- Work: Medium
- Impact: Medium
- Necessity: Low-medium
- Issue: The phone bottom sheet opens only by tap, and the desktop mode switch takes its own row.
- Fix: Drag handle with peek, half and full stops; move the desktop mode switch into the top bar.
- Conflicts: ADR-079: decided the mode control sits under the app bar.
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): partly resolved. The old find-it scripts were fixed (N88, G-060 Done). Remaining: the phone sheet still opens only by tap (src/ui/App.tsx:673-681); the desktop mode switch is still its own row.
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: 2026-11-06: ADR-211 takes over the bottom-sheet drag (peek, half and full stops); the desktop mode switch in the top bar conflicts with ADR-079 and stays in G-452.

### G-028: Mobila sample files still in the repo

- Status: Done (N402)
- Origin: D02, 2026-10-24 23:15 UTC; agent default, accepted by the user
- Missing: “Built in the app” is gone from the screens, but the Mobila sample files stay in docs/samples/ and the tests. The question was asked and never answered.
- Request: “Remove completely the Built in the app feature”.
- Questions: Delete the files too, keeping only the test fixtures ADR-041 needs?
- Suggested pick: Read literally, “completely” means the files too. Move the samples ADR-041's tests need into tests/fixtures/ and delete the rest. Your call. (estimate: effort +3%, value matches your words)
- Work: Low
- Impact: Low
- Necessity: Low-medium
- Issue: Mobila sample files remain in the repo though the user asked to remove the feature completely.
- Fix: Move samples the tests need into tests/fixtures and delete the rest, if the user confirms.
- Conflicts: none

### G-029: Light acceptance never retired

- Status: Done (obsolete: user 2026-10-28)
- Origin: Light acceptance, 2026-10-24 23:34 UTC; agent scoped it out
- Missing: Your decision to drop light acceptance was never applied. Its ADR sits unmerged on branch ccr-137ce6a6-cq7441, and its numbers ADR-080 and N75 are now taken on main by the Settings ADR. main still allows “Acceptance: light”.
- Request: “Remove the idea of find-it pending, I changed my mind”.
- Questions: Merge the unmerged ADR under the next free numbers, then catch up every pending find-it?
- Suggested pick: Give it the next free ADR and backlog numbers, merge it, then run every pending find-it (see the ADR-080 row). (estimate: effort +5%, value matches your words)
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): no longer applies: the user made every ADR light (“update all adrs te be light”, ADR-126, ADR-137); CLAUDE.md R3 keeps the ADR-066 exception.

### G-030: Back cut-outs over pipes and outlets

- Status: Done (ADR-205)
- Origin: ADR-072, 2026-10-24 23:58 UTC; agent scoped it out
- Missing: Remaining: a shaped back panel with a cut-out over a pipe or outlet, electrical rules, and a test for a worktop or plinth over a pipe.
- Request: Pipes and outlets checked against the pieces (context, not a quote)
- Questions: Cut the back as a shaped part at the zone? Templates carry room features?
- Suggested pick: Make the back a shaped part with a rectangular cut-out at the zone (ADR-040 already does shaped parts), listed on the cut list and printed sheet. Templates carry room features. Add the missing test. (estimate: effort +35%, value +30%)
- Work: Medium-high
- Impact: Medium
- Necessity: Low-medium
- Issue: Back panels cannot be cut out around pipes or outlets; no electrical rules or pipe-under-worktop test.
- Fix: Shaped back with a rectangular cut-out at the zone, on cut list and print; add the missing test.
- Conflicts: none
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): text partly wrong: templates already keep pipes and outlets when the room is included (src/core/projectTemplate.ts:97, :203), untested. Remaining: shaped back with a cut-out, electrical rules, the worktop/plinth-over-pipe test.
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: 2026-11-06: ADR-205 builds the shaped back, the worktop and plinth over pipe tests, and the template test. Electrical rules were not in the suggested pick and moved to G-406.

### G-032: Multi-select, fixed-hand mirroring, 1 mm drift

- Status: Done (ADR-205)
- Origin: ADR-069, 2026-10-25 00:01 UTC; agent scoped it out
- Missing: Multi-select and groups are built (ADR-097, ADR-159); remaining: the lounger backrest and daybed side panel cannot be mirrored (arrange.ts:131-135), and mirrored pieces may be ±1 mm off.
- Request: “Duplicate, mirror and predictable rotate operations”.
- Questions: Store a hand side on the lounger and daybed? Symmetric rounding for mirrored copies? Multi-select gesture?
- Suggested pick: Store a hand (left or right) on those two pieces so they mirror. Use symmetric rounding for mirrored copies so they match to the mm. Add multi-select (Shift-click or long-press) for duplicate, mirror and move together. (estimate: effort +40%, value +30%)
- Work: Medium
- Impact: Low-medium
- Necessity: Low-medium
- Issue: Lounger backrest and daybed side cannot be mirrored, and mirrored pieces may be 1 mm off.
- Fix: Store a hand side on those two pieces and use symmetric rounding for mirrored copies.
- Conflicts: none
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): still valid. Absorbs G-013 (Save selection as template), which needs multi-select.
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: 2026-11-06: ADR-205 takes over only the 1 mm drift (mirrored copies match to the mm). The stored hand side on the lounger and daybed and the multi-select gesture moved to G-404.

### G-033: Snapping in the front view and 3D

- Status: Done (ADR-205)
- Origin: ADR-070, 2026-10-25 00:07 UTC; agent scoped it out
- Missing: No height snapping in the front view or the 3D height drag (worktop or wall-unit lines); src/core/height.ts dragHeight only rounds. Snapped drops are stored as connections (ADR-168).
- Request: “Guided snapping”.
- Questions: Front-view height snaps first (worktop line, wall-unit line)?
- Suggested pick: Front-view snapping to heights (worktop line, wall-unit line), using the same rules. Stored snaps come from the connections ADR above. Add the hint to find-it. (estimate: effort +30%, value +20%)
- Work: Medium
- Impact: Low-medium
- Necessity: Low-medium
- Issue: Height drags in the front view and 3D only round; they do not snap to worktop or wall-unit lines.
- Fix: Snap height drags to the worktop and wall-unit lines with the existing snap rules and a hint.
- Conflicts: none
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: Re-checked 2026-11-05 on main c4a15bd (code read, no browser): Missing text updated to the current code.

### G-034: Hinge repair, filler repair, 3D preview

- Status: Done (ADR-209)
- Origin: ADR-071, 2026-10-25 00:10 UTC; agent default, accepted by the user
- Missing: No “Reverse the hinge” repair. The filler repair shows only with automatic refresh off. No outline or preview in 3D.
- Request: “Explainable warnings with repairs”.
- Questions: Clearance follows the hinge side (needs G-011), or drop the hinge repair?
- Suggested pick: Make the clearance follow the hinge side (see the ADR-057 row), then offer the hinge repair. Let a repair add a filler that automatic refresh keeps. Draw the problem box and the dashed preview in 3D. (estimate: effort +35%, value +30%)
- Work: Medium
- Impact: Medium
- Necessity: Medium
- Issue: No Reverse the hinge repair, filler repair only without auto refresh, no problem outline or preview in 3D.
- Fix: Hinge-side clearance then the hinge repair; fillers kept by auto refresh; draw box and preview in 3D.
- Conflicts: none
- Note: 2026-11-06: ADR-209 takes over the fillers kept by automatic refresh and the problem box and repair preview in 3D; the reverse-the-hinge repair needs G-011, which conflicts with ADR-057, and moved to G-436.

### G-035: Mouldings, sink and hob cut-outs, templates

- Status: Done (ADR-205)
- Origin: ADR-075, 2026-10-25 00:13 UTC; agent scoped it out
- Missing: Sink cut-outs exist (ADR-125); remaining: profiled mouldings, hob cut-outs, templates keeping requested trims/worktops (runRequests), and a browser check of the ceiling filler.
- Request: “Shared worktops”, “fillers, plinths, end panels and trim”, for kitchens.
- Questions: Cut-outs from sizes you enter? Templates carry run requests?
- Suggested pick: Sink and hob cut-outs on the worktop from sizes you enter (no invented appliance sizes), on the cut list and the print. Templates carry run requests. Add a ceiling filler to find-it. (estimate: effort +35%, value +30%)
- Work: Medium
- Impact: Medium
- Necessity: Low-medium
- Issue: No profiled mouldings or hob cut-outs; templates drop requested trims and worktops; ceiling filler unchecked.
- Fix: Hob cut-outs from user-entered sizes on cut list and print; templates carry run requests; ceiling filler find-it.
- Conflicts: none
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: 2026-11-06: ADR-205 takes over only the sink and hob cut-outs from user-entered sizes on the cut list and print. Profiled mouldings, run requests in templates and the ceiling-filler find-it moved to G-405.

### G-036: Clearance zones in 3D and templates

- Status: Done (ADR-205)
- Origin: ADR-073, 2026-10-25 00:14 UTC; agent scoped it out
- Missing: Clearance zones are not drawn in 3D and are not saved in templates. No separate installation zone on the plan.
- Request: “Collision and clearance”.
- Questions: Draw zones as translucent volumes in 3D? Draw the installation arc on the plan?
- Suggested pick: Draw zones as translucent volumes in 3D, with the same toggle. Draw the installation zone (tilt-up arc) on the plan. Templates carry zones. (estimate: effort +25%, value +20%)
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: Clearance zones are not drawn in 3D, not kept in templates, and installation has no plan arc.
- Fix: Translucent zone volumes in 3D under the same toggle, tilt-up arc on the plan, templates carry zones.
- Conflicts: none

### G-038: Band-list import and colour matching

- Status: Done (ADR-212)
- Origin: ADR-077, 2026-10-25 00:15 UTC; agent scoped it out
- Missing: Bands from the bundled seller catalog are matched to the board decor code (ADR-161); remaining: importing a supplier band list as CSV, tolerances and edgebander settings.
- Request: “Check the European standards for ABS, apply them accordingly”.
- Questions: Import a supplier band list as CSV and match bands to the board decor?
- Suggested pick: No EN standard sets band sizes; that finding stands. Closer: import a band list (CSV, like decors) and match the band to the board's decor code and picture. (estimate: effort +20%, value +20%)
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: No way to import a supplier's edge-band list as CSV; tolerances and edgebander settings are not covered.
- Fix: Import a band list as CSV like decors, matching each band to the board's decor code and picture.
- Conflicts: none
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: 2026-11-06: ADR-212 takes over only the band-list CSV import and its match to the board's decor code; tolerances and edgebander settings moved to G-460.

### G-040: 3D model placement and templates

- Status: Done (ADR-208)
- Origin: ADR-076, 2026-10-25 00:16 UTC; agent scoped it out
- Missing: Imported models can't be dragged, hung on a wall or put on another piece. Templates don't keep them. Nothing is bundled.
- Request: “Import 3D models and model libraries”.
- Questions: Floor, wall and on-a-piece placement with drag and snap? Bundle CC0 models?
- Suggested pick: Give models the same placement (floor, wall, on a piece) and drag or snap as pieces. Templates carry them. For “libraries”: a small bundled set of CC0 models (fridge, oven, sink, hob) once you agree that licence. (estimate: effort +35%, value +35%)
- Work: High
- Impact: Medium
- Necessity: Low-medium
- Issue: Imported 3D models cannot be dragged, wall-hung or set on a piece; templates drop them; none bundled.
- Fix: Give models the same placement, drag and snap as pieces, keep them in templates, later bundle CC0 models.
- Conflicts: none
- Note: 2026-11-06: ADR-208 takes over placement, drag, snap and templates for models. Bundling CC0 models moved to G-430.

### G-041: ADR-076 models list

- Status: Done (ADR-212)
- Origin: ADR-076, 2026-10-25 00:16 UTC; agent default, accepted by the user
- Missing: Models are stored in a separate Project.models list, not on project items as the ADR says.
- Request: “Import 3D models and model libraries”.
- Questions: Keep the separate Project.models list and write it into the ADR?
- Suggested pick: Keep it (it lets one model be used many times), but write it into the ADR before shipping. Confirm. (estimate: effort 0%, value needs you)
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: Models live in a separate Project.models list, unlike the shipped ADR text; the choice is unrecorded.
- Fix: Record the separate models list as the decision, here or in a small new ADR.
- Conflicts: none
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): ADR-076 is already Implemented, so the suggested pick (write it into the ADR before shipping) can no longer be done; record the answer here or in a new small ADR. Code uses Project.models (src/core/project.ts:159).
- Note: 2026-11-06: ADR-212 shipped without this item; recording the separate Project.models list as the decision (a ledger edit) was skipped, so the gap is open again.
- Note: Re-checked 2026-11-07 on main 9f4e59b (code read, no browser): built: ADR-212 Decision 4 records the separate Project.models list (project schemaVersion 5, src/core/project.ts:471-472); the earlier note that ADR-212 skipped it was wrong.

### G-042: Project fasteners panel and Romanian labels

- Status: Done (ADR-202)
- Origin: ADR-074, 2026-10-25 00:16 UTC; agent scoped it out
- Missing: Remaining: Fasteners in the project's own Settings dialog (Settings.tsx:62-71), fastener lines and footer of the shopping CSV in the print language (shopping.ts:51-53, 288-318 use t(), not pt()), drilling patterns.
- Request: “Hardware and fastener completeness”.
- Questions: Add the project-level panel? Draw drilling positions only from your values?
- Suggested pick: Add the project-level panel. Translate the fastener labels (a bug). Draw drilling positions only from the values you enter, labelled as guidance (ADR-010). (estimate: effort +30%, value +25%)
- Work: Medium
- Impact: Medium
- Necessity: Medium
- Issue: No fasteners panel in project Settings; shopping CSV fastener lines stay English; no drilling patterns drawn.
- Fix: Add the project fasteners panel, route fastener CSV text through pt(), draw drilling only from user values.
- Conflicts: none
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): partly resolved. A piece's Fasteners panel is reachable from a project via Inside this piece › Size, boards and construction (ADR-090). Remaining: Fasteners in the project's own Settings dialog; the Romanian shopping CSV still writes fastener lines and footer in English (src/core/fasteners.ts, src/core/shopping.ts:32-33); drilling patterns.
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: 2026-11-06: ADR-202 takes over only the fastener CSV and print text (pt()); the project-level fasteners panel and drilling positions moved to G-380.

### G-043: Duplicate backlog id D02

- Status: Done (N299)
- Origin: Backlog, 2026-10-25 06:52 UTC; agent scoped it out
- Missing: Two backlog rows share the id D02: ADR-029, and “Built in the app”. Still not fixed on main.
- Request: Ids are never renumbered (CLAUDE.md) (context, not a quote)
- Questions: Renumber the later row to D03? (Ids are never renumbered, so this needs your decision.)
- Suggested pick: Give the later row (“Built in the app”) D03 and fix every reference. (estimate: effort +1%, value bookkeeping)
- Work: Low
- Impact: Low
- Necessity: Low-medium
- Issue: Two backlog rows share id D02, so references to D02 are ambiguous.
- Fix: With the user's approval, give the later row D03 and update every reference.
- Conflicts: none

### G-044: Catalog feed and brand filter

- Status: Done (ADR-210)
- Origin: ADR-029/052/027, 2026-10-25 06:52 UTC; user decision
- Missing: Feed (N16) and brand filter (N14) not built (user: won't do); note the Brands tab still promises "The weekly catalog feed … adds them" (Catalog.tsx:618).
- Request: “Mark 029 as won't do”.
- Questions: Feed the brand filter from your decor imports instead of IKEA (new ADR)?
- Suggested pick: The brand filter could be fed by your Egger / Kronospan decor imports (by manufacturer) instead of IKEA. It would need a new ADR replacing ADR-027's IKEA dependency. (estimate: effort +15%, value +15%)
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: Catalog feed and brand filter were cancelled by the user; the brand filter has no data source.
- Fix: Optionally feed the brand filter from the user's decor imports by manufacturer, in a new ADR.
- Conflicts: none
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: ADR-210 feeds the brand filter from the decor list, offline; the feed stays won't do (ADR-029, user 2026-10-25).

### G-045: ADR-069 to 079 shipped with open gaps

- Status: Done (obsolete: every remainder is in its own gap: G-031, G-037, G-039, G-047)
- Origin: ADR-069..079, 2026-10-25 10:25 UTC; agent scoped it out
- Missing: The open questions in G-027 and G-030 to G-042 are still unanswered, and nothing was checked on the live site (G-047); find-it was re-run after the merge (N88).
- Request: “Merge all mergeable, push, list what is left”.
- Questions: Re-run every find-it on main? Answer the open questions above?
- Suggested pick: Re-run every find-it script on the production build of main. Answer the open questions above. Then open one follow-up ADR per group of gaps, so the gaps are tracked and not lost behind Done. (estimate: effort +10%, value +15%)
- Work: Medium
- Impact: Low-medium
- Necessity: Low-medium
- Issue: ADR-069 to 079 shipped with open questions unanswered and nothing checked on the live site.
- Fix: Answer the listed open questions, open one follow-up ADR per gap group, do the live check.
- Conflicts: none
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): partly resolved per N88: every find-it script passed on a local production build after merging main. Remaining: the open questions in G-027 and G-030 to G-042, follow-up ADRs, the live check (G-047).
- Note: Re-checked 2026-11-05 on main c4a15bd (code read, no browser): Missing text updated to the current code.
- Note: Re-checked 2026-11-07 on main 9f4e59b (code read, no browser): the 14 gaps it named are Done or carried by G-031, G-037, G-039, G-041 (now Done) and G-047.

### G-046: Settings dialog built as light

- Status: Done (catch-up find-it 2026-10-28, tests/find-it/catch-up-editor.test.tsx)
- Origin: ADR-080, 2026-10-25 10:31 UTC; agent scoped it out
- Missing: The Settings dialog ADR (Configure moves into a modal, view captions behind an info icon) was built as light acceptance, against your 23:29 decision. N75 is Partially done, “find-it pending”, and not checked in a browser.
- Request: “Add a tooltip icon with the text on hover on desktop and on click on mobile”; earlier, “Remove the idea of find-it pending”.
- Questions: Write and run its find-it now?
- Suggested pick: Write and run its find-it (About the plan, About the front view, Settings, Compose, Build & Preview) at phone and desktop widths, then ship it. (estimate: effort +10%, value +15%)
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): partly resolved per N88: tools/editor-modes checks Settings, Compose, Build & Preview (156/156) and tools/plan-snap checks About the plan (50/50). Remaining: no script checks About the front view or Settings for <name>; N75 stays Partially done.

### G-048: Touch and 3D checked only in emulation

- Status: Done (merged into G-047)
- Origin: Verification, all sessions; blocked by the environment
- Missing: Pieces of the 3D work and the touch features were checked only in desktop Chromium emulation.
- Request: Phone-first (context, not a quote)
- Questions: One guided session on your phone?
- Suggested pick: Same as the row above: one session on your phone, guided by a checklist. (estimate: effort +3%, value +10%)
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): merged into G-047 (the same real-phone session).

### G-049: G ids on pre-ADR-082 notes

- Status: Done (N437)
- Note: 2026-11-27 (N437): one pass over docs/backlog.md rows F01 to N76 and the Dropped rows: 54 old gap notes on 44 rows now carry their G id (G-005, G-032, G-034, G-035, G-037, G-039, G-040, G-044, G-047), and 25 rows whose ADR is the origin of a seed gap end with "Gaps from the ADR-082 seed: G-…". No seed gap matches the old notes on N15 (_Differs from original_), N17 (real manual, OCR), N21 (mattress, RHS bench, per-panel materials), N28 (drawers in a frame, arm rests), N30 (printed tiles on paper), N33 (PDF papers) or N34 (legs under a carcass), so they stay without a G id; G-015 (Egger import) has no backlog row; G-045 is an obsolete umbrella. Statuses unchanged. Pending ADR open questions were not edited (backlog only).
- Origin: ADR-082, 2026-10-25; agent scoped it out
- Missing: Backlog notes and ADRs written before ADR-082 do not cite G ids; the seed G-001 to G-048 covers their gaps, but the old text does not link to it.
- Request: “Configure the project so everytime something is "not implemented" it is being saved into adrs folder into "Gaps"”
- Questions: Add G ids to the old backlog Gap notes and Open questions too?
- Suggested pick: Yes: one pass adding the matching G id next to each old Gap note and open question, so every gap is findable from both sides (estimate: effort +15%, value +10%)
- Work: Low-medium
- Impact: Low
- Necessity: Low
- Issue: Gap notes and open questions written before the gaps ledger do not link to their G ids.
- Fix: One pass adding the matching G id beside each old backlog gap note and open question.
- Conflicts: none
- Note: 2026-11-06: ADR-212 shipped without this item; the one pass adding G ids to old backlog gap notes and pending ADR open questions was skipped, so the gap is open again.

### G-050: No gaps page in the app

- Status: Done (ADR-101)
- Origin: ADR-082, 2026-10-25; agent scoped it out
- Missing: The ledger is a repo file only; the app does not show it.
- Request: “items from it can be used to add as a new adr or mark as acknowledged and accepted”
- Questions: Is the file enough, or do you want a page (in the app, or an artifact) where you can mark gaps acknowledged or promote them?
- Suggested pick: The file, edited through Claude ("acknowledge G-012", "make ADR from G-007"); a page only if you want to triage on the phone without a session (estimate for a page: effort +40%, value +15%)

### G-051: Tap on the innermost selected space

- Status: Done (ADR-083)
- Origin: ADR-083, 2026-10-25, open question (Claude default)
- Missing: What a tap on the already selected innermost space does
- Request: The flow of selecting the furniture, then the middle (given there are 2 dividers), then having a horizontal divider, then selecting the bottom one to adjust shelves is a painful horrible user experience. Adjust the selecting to go from bigger to smaller. 1 click = entire furniture, second click selects the smaller frame, third again the smaller within, iteratively.
- Questions: Stay on the innermost space, or wrap back to the whole piece?
- Suggested pick: Stay on the innermost space, so a repeated tap while adjusting shelves never loses the selection (estimate)
- Answer: User 2026-10-25: "1 wrap back" — wrap back to the whole piece; built in ADR-083.

### G-052: Drill-down across project and piece

- Status: Done (ADR-083)
- Origin: ADR-083, 2026-10-25, open question (Claude default)
- Missing: Drill-down from the project plan/3D into a piece's spaces
- Request: The flow of selecting the furniture, then the middle (given there are 2 dividers), then having a horizontal divider, then selecting the bottom one to adjust shelves is a painful horrible user experience. Adjust the selecting to go from bigger to smaller. 1 click = entire furniture, second click selects the smaller frame, third again the smaller within, iteratively.
- Questions: In a project, does the 2nd tap on a selected piece open it in the editor with the bay under the tap selected, or keep today's separate edit step?
- Suggested pick: Continue drilling into the piece (2nd tap opens it with the bay selected): closest to '1 click = entire furniture'; estimate +30 % work, +25 % of value
- Answer: User 2026-10-25: "2 yes" — the 2nd tap on a selected piece opens it with the space under the tap selected; built in ADR-083.

### G-053: Step back up one level without the breadcrumb

- Status: Done (ADR-203)
- Origin: ADR-083, 2026-10-25, out of scope (Claude)
- Missing: Going one level back up with a gesture (Esc / long press)
- Request: The flow of selecting the furniture, then the middle (given there are 2 dividers), then having a horizontal divider, then selecting the bottom one to adjust shelves is a painful horrible user experience. Adjust the selecting to go from bigger to smaller. 1 click = entire furniture, second click selects the smaller frame, third again the smaller within, iteratively.
- Questions: Is a 'go up one level' gesture wanted besides the breadcrumb?
- Suggested pick: Esc on desktop goes up one level; estimate +5 % work
- Work: Low
- Impact: Low-medium
- Necessity: Low
- Issue: Selection can go up one level only through the breadcrumb; no key or gesture does it.
- Fix: On desktop, Esc goes up one level instead of clearing the selection.
- Conflicts: none

### G-054: Count stepper not over the 3D view

- Status: Done (ADR-085)
- Origin: ADR-084, 2026-10-25; agent scoped it out
- Missing: No stepper over the 3D view; ADR-014 says the 3D viewer only selects, never edits.
- Request: “Divider(horizontal and vertical)/drawer/shelf/all other applicable pleces based on configuration + currentNuber - … Placement: above the selected piece”
- Questions: Show the stepper over the 3D view too (needs a new ADR changing ADR-014)?
- Suggested pick: No: the stepper floats over the front drawing, which is shown next to 3D in Both (ADR-081); 3D stays select-only (estimate for 3D: effort +40%, value +10%)

### G-057: Acceptance level for the count stepper

- Status: Done (ADR-084)
- Origin: ADR-084, 2026-10-25; agent scoped it out
- Missing: Open question default: full acceptance (find-it script at 390 and 1280 px).
- Request: “Divider(horizontal and vertical)/drawer/shelf/all other applicable pleces based on configuration + currentNuber - … Placement: above the selected piece”
- Questions: Full find-it acceptance or light (ADR-066)?
- Suggested pick: Full: the request is a visible control and R3 is the default (light saves an estimated 20% effort, adds no value)

### G-058: Quick counts card still covers the 3D model on phones

- Status: Done (ADR-112)
- Origin: UI critique 2026-10-26 (N82), finding 3; agent chose not to move the card (it would reverse ADR-084/085)
- Missing: On a phone in Build & Preview the Quick counts card (two rows, ~150 px with 44 px buttons) still covers most of the 3D model; in the drawing the card's band still shifts the drawing down on the first selection
- Request: Fix them directly (findings 1-6 of the UI critique; finding 3: the count card covers the top of the drawing, shows twice in Both). Not a quote for the finding text.
- Questions: Collapse the card to a 'Quick counts' button over 3D on phones? Reserve the card band before the first selection so the drawing never moves?
- Suggested pick: Collapsible card over 3D on phones, open by default, closest to ADR-085's 'same card over 3D' (est. +30 % work vs nothing, +20 % of finding 2/3 value)
- Note: 2026-10-26, ADR-087 (G-070, user "Dock under 3D") docks the phone 3D card under the stage, so it no longer covers the model; the drawing part (the card's band shifting the drawing on the first selection) is still open.
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): the count card is compact and laid over the drawing; the drawing keeps its size and scale on the first selection.

### G-059: UI critique findings 7-20 not fixed

- Status: Done (20b2b27)
- Origin: UI critique 2026-10-26 (N82); the user asked to fix findings 1-6 only
- Missing: Findings 7-20 and the minor ones: one-yellow rule broken (Create project, New piece, Next, Done, catalog Open, active nav), desktop left panel titled Compose in Build & Preview, whole-piece editing split across card / Settings / Edit the interior, catalog counts disagree (118 vs 108, Living room 31 vs 33), wall cabinets first under Living room, Romanian subtitles in the English UI, Projects row Delete icon wraps to its own line, white band behind the catalog filter row, steps rail cut off at 390 px, empty project shows blank 3D and 'No problems found', crowded catalog header on phones, '1 shelf' label over the door line, brand mark looks like a menu, unexplained I/C badges, wizard asks size before type, Skip unclear, empty phone app bar on Projects/Catalog, hardware Item column wraps, repeated 'Edge band: not named yet', 'Clean up unused pictures' as prominent as Import
- Request: Run critique this design for the entire ui/ux; then 'Fix them directly' (answered for findings 1-6)
- Questions: Which of these to fix next, and in what order?
- Suggested pick: Fix 13, 14, 16, 18 next (layout bugs and a misleading message, closest to a broken UI; est. small each)
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): resolved by a9e5780, merged in PR #71 (20b2b27), except findings 8, 9 and 12 (G-073). The catalog-counts item is not confirmed in a browser (only an N ready items label was added); tracked as its own gap.

### G-060: Five find-it scripts stale since ADR-080

- Status: Done (N88, 2026-10-26)
- Origin: Found 2026-10-26 while checking N82; predates it (same failures on main 4b1141b)
- Missing: Five find-it scripts are stale since ADR-080: look-render (waits for a 'Materials' button), editor-modes (expects a 'Configure' mode), trims (radio 'Configure'), clearances ('Chair space depth' not found), plan-snap (no status in the room plan)
- Request: Not a user request: R3 requires find-it scripts to pass against the production build
- Questions: Update the five scripts to the ADR-080 layout (Settings dialog instead of Configure/Materials)?
- Suggested pick: Update all five scripts to the current UI (est. small each; restores R3 evidence for ADR-067/068, ADR-079, trims, clearances, plan snap)
- Answer: User 2026-10-26: "fix G-060 stale find-it scripts"; all 28 find-it scripts pass on the production build (N88).

### G-061: Dragging pieces never tried in a browser

- Status: Done (ef0c832)
- Origin: ADR-065, 2026-10-24 19:10 UTC; user decision
- Missing: Dragging a piece on the plan (mouse, touch, arrow keys) is merged and deployed but was never tried in a browser; find-it was skipped. N60 says Done while its text says not verified.
- Request: “Skip find-it for this onw”
- Questions: Run a find-it for dragging now, or keep N60 as Partially done until someone tries it?
- Suggested pick: Add a find-it: mouse drag at 1440 px changes From left, Undo restores; touch drag at 375 px with no sideways scroll; set N60 by the result. (estimate: effort +3%, value +6%)
- Note: Re-checked 2026-10-26 on main 51e4f42 (code read, no browser): resolved before this gap was written: ef0c832 (2026-10-24) added tools/plan-drag/find-it.mjs and fixed touch drag; N60 26/26, N88 28/28. Only the live / real-phone check remains (G-047).

### G-062: Which selection design

- Status: Done (ADR-087)
- Origin: ADR-087, 2026-10-26, open question (Claude default)
- Missing: Which of the five selection designs (A-E) is built
- Request: The highlight of the selected item need to be more obvious, suggest 5 designs that can be applied so it is clearer which part of the piece is selected, or if it is entirely selected
- Questions: Pick one of A outline+ghost, B subtree tint, C glass volume, D corner brackets+label, E nested level outlines (or a mix)
- Suggested pick: A, outline round the selected space and the rest faded: answers both 'which part' and 'entirely selected' at a glance; estimate equal work to B-D, +10 % value over B
- Answer: User 2026-10-26: "A" — design A, outline round the selected space and the rest faded; moved into ADR-087.

### G-063: Selection look in the front drawing

- Status: Done (ADR-087)
- Origin: ADR-087, 2026-10-26, open question (Claude default)
- Missing: Whether the chosen selection design also applies to the front drawing
- Request: The highlight of the selected item need to be more obvious, suggest 5 designs that can be applied so it is clearer which part of the piece is selected, or if it is entirely selected
- Questions: Same design in the front drawing, or 3D only?
- Suggested pick: Both views, so the selection reads the same everywhere (estimate +25 % work, +30 % value)
- Answer: User 2026-10-26: "Yes" — the same look in the front drawing; moved into ADR-087.

### G-064: Selection look in Realistic mode

- Status: Done (ADR-087)
- Origin: ADR-087, 2026-10-26, out of scope
- Missing: The new selection look in Realistic mode beyond the current tint; pictures stay without selection
- Request: The highlight of the selected item need to be more obvious, suggest 5 designs that can be applied so it is clearer which part of the piece is selected, or if it is entirely selected
- Questions: Should Realistic mode show the full selection design too?
- Suggested pick: Yes, same design in Realistic (estimate +15 % work)
- Answer: User 2026-10-26: "Yes, same as Simple" — design A (outline and fade) in Realistic too; moved into ADR-087.

### G-065: What the project panel shows for a selected space

- Status: Done (ADR-088)
- Origin: ADR-088, 2026-10-26, open question (Claude default)
- Missing: Which controls the project editor shows when a space inside a piece is selected
- Request: one more ADR, which would keep the project editor open while we click on the item second time (yes editing of ), and it gives us the opportunity to add or remove shelves and change its structure. the item is triggered, but we should be kept on the edit of the project view.
- Questions: Show the space's own panel (Contents, Doors and handles, Divide this space, Layouts) inside the project editor, or only the quick-count card over 3D?
- Suggested pick: The space's full panel plus the quick-count card: 'add or remove shelves and change its structure' needs Contents and Divide (estimate +40 % work, +50 % value over the card only)
- Answer: User 2026-10-26: "Agree" — the space's full panel plus the quick-count card in the project editor; moved into ADR-088.

### G-066: Second tap on the plan

- Status: Done (ADR-088)
- Origin: ADR-088, 2026-10-26, open question (Claude default)
- Missing: What a 2nd tap on a selected piece does on the plan, which has no height
- Request: one more ADR, which would keep the project editor open while we click on the item second time (yes editing of ), and it gives us the opportunity to add or remove shelves and change its structure. the item is triggered, but we should be kept on the edit of the project view.
- Questions: On the plan: select the piece's interior and stay in the project, or keep opening the piece editor?
- Suggested pick: Stay in the project and select the piece's interior, same as 3D (estimate)
- Answer: User 2026-10-26: "Select" — on the plan the 2nd tap selects the piece's interior and stays in the project; moved into ADR-088.

### G-067: Where a new divided part's content comes from

- Status: Done (ADR-089)
- Origin: ADR-089, 2026-10-26, open question (Claude default)
- Missing: What a new part made by a divider holds
- Request: Add a horizontal divider (image 4) adds the divider, but somehow it decided to add also two shells in it. This is not wanted behavior.
- Questions: New part empty, or a copy of the neighbouring part?
- Suggested pick: Empty: the user said the added shelves are not wanted
- Answer: User 2026-10-26: "Empty" — a new part starts empty; moved into ADR-089.

### G-068: Empty new part for every way of dividing

- Status: Done (ADR-089)
- Origin: ADR-089, 2026-10-26, open question (Claude default)
- Missing: Whether vertical dividers, the Divide buttons and the Parts counter also add empty parts
- Request: Add a horizontal divider (image 4) adds the divider, but somehow it decided to add also two shells in it. This is not wanted behavior.
- Questions: Apply 'new part starts empty' to every divider add (quick-count vertical and horizontal, Side by side, Stacked, Parts +), or only the horizontal quick count?
- Suggested pick: Every way of dividing, so the same action never behaves two ways (estimate +5 % work)
- Answer: User 2026-10-26: "Yes" — every way of dividing adds empty parts; moved into ADR-089.

### G-069: Quick-count card heading naming the selection

- Status: Done (ADR-087)
- Origin: ADR-087, 2026-10-26, cut while building (Claude)
- Missing: A heading on the quick-count card naming what it acts on (e.g. Whole cabinet)
- Request: The highlight of the selected item need to be more obvious, suggest 5 designs that can be applied so it is clearer which part of the piece is selected, or if it is entirely selected
- Questions: Worth a heading if the card must then be made smaller on phones, or is the outline enough?
- Suggested pick: Outline only (built); revisit with a smaller phone card: a heading made the card cover the tap point in the 390 px 3D view (estimate)
- Answer: User 2026-10-26: "Yes, every card" — a heading on every quick-count card, once the phone card no longer covers the 3D view; moved into ADR-087.

### G-070: Quick-count card covers much of the phone 3D view

- Status: Done (ADR-087)
- Origin: ADR-087, 2026-10-26, out of scope (seen while testing, from ADR-085)
- Missing: A placement or size of the quick-count card that leaves the piece visible in the short 390 px 3D view
- Request: The highlight of the selected item need to be more obvious, suggest 5 designs that can be applied so it is clearer which part of the piece is selected, or if it is entirely selected
- Questions: Smaller card on phones, a card docked under the 3D view, or a taller 3D view?
- Suggested pick: Dock the card under the 3D view on phones, so the piece and its outline stay in sight (estimate +10 % work)
- Answer: User 2026-10-26: "Dock under 3D" — on phones the card sits in a bar under the 3D view; moved into ADR-087.

### G-071: Selected space not marked in the project's 2D views

- Status: Done (ADR-088)
- Origin: ADR-088, 2026-10-26, out of scope (Claude)
- Missing: Outline of the selected space inside a project piece on the plan and in the room front view (taps drill there, the 3D view and the panel show it)
- Request: one more ADR, which would keep the project editor open while we click on the item second time (yes editing of ), and it gives us the opportunity to add or remove shelves and change its structure. the item is triggered, but we should be kept on the edit of the project view.
- Questions: Mark the selected space on the room front view too (the plan, seen from above, cannot show a space's height)?
- Suggested pick: Outline it on the room front view, as in the piece's front drawing (estimate +10 % work)
- Answer: User 2026-10-26: "Room front + plan" — outline the space on the room front view and its width × depth footprint on the plan; moved into ADR-088.

### G-072: Piece-wide settings from the project panel

- Status: Done (ADR-090)
- Origin: ADR-088, 2026-10-26, out of scope (Claude)
- Missing: Size, materials and carcass settings of a project piece edited from the project panel; they stay behind Edit this piece
- Request: one more ADR, which would keep the project editor open while we click on the item second time (yes editing of ), and it gives us the opportunity to add or remove shelves and change its structure. the item is triggered, but we should be kept on the edit of the project view.
- Questions: Should the project panel also edit a piece's size, boards and carcass, or is Edit this piece enough for those?
- Suggested pick: Keep them behind Edit this piece; the request was shelves and structure (estimate)
- Answer: User 2026-10-26: "Go 068" — build it; moved into ADR-090.

### G-074: Remember whether the results panel was open across reloads

- Status: Done (obsolete: user decision 2026-11-05, results tabs stay collapsed, as answered)
- Origin: ADR-091 out of scope
- Missing: The results panel always starts collapsed after a reload; its open/closed state and tab are not saved
- Request: They should be a collapsed view, onclick showing only, so the views with renders are kept as main
- Questions: Should the app remember an open results panel after a reload?
- Suggested pick: No: always start collapsed, closest to 'collapsed view, onclick showing only'
- Answer: User 2026-10-26: "Always collapsed".

### G-075: Results collapse at desktop width too

- Status: Done (ADR-091)
- Origin: ADR-091 open question
- Missing: Unconfirmed default: the results tabs collapse at every width, not only on phones
- Request: They should be a collapsed view, onclick showing only, so the views with renders are kept as main
- Questions: Collapse at desktop width too, or only on phones?
- Suggested pick: Every width: the request names no width and keeps the render views main everywhere
- Answer: User 2026-10-26: "Only phones"; built in ADR-091 (desktop keeps a tab open).

### G-076: Research app records go stale as ADRs ship

- Status: Done (ADR-212)
- Origin: ADR-092 (2026-10-26, Claude: not asked for)
- Missing: The research app records (src/core/research/ensemble-2026-10-23.app.ts) are refreshed only by one-off re-check ADRs (ADR-149, ADR-152); ship-adr/next-adr still do not update them when an ADR ships.
- Request: Text that is not a quote: follows from "mark implemented ones" (2026-10-26).
- Questions: Should ship-adr update the research app record of the feature an ADR names, or should the research page be re-checked on request only?
- Suggested pick: ship-adr updates the record (closest to keeping 'implemented' marked; about +5 % work per shipped ADR, +100 % of the freshness value; estimates).
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: Research records go stale between ADR ships; only one-off re-check ADRs refresh them.
- Fix: Have ship-adr update or delete the research row of the feature an ADR builds.
- Conflicts: none
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.

### G-077: Free-angle rotation of project pieces

- Status: Done (ADR-121)
- Origin: ADR-093 (2026-10-26, the user chose 90° steps)
- Missing: Free-angle rotation of project pieces; pieces still turn in 90° steps (ADR-022/ADR-004 kept).
- Request: "New adr to override the conflicts for 4 and make it ready" (2026-10-26)
- Questions: Override ADR-022/ADR-004 for free angles later?
- Suggested pick: Free angles with oriented-box checks (closest to the research; about 3x the work of ADR-093, +40 % of the feature's value; estimates).

### G-078: Change height by dragging in 3D

- Status: Done (ADR-122)
- Origin: ADR-093 (2026-10-26, the user chose floor plane only)
- Missing: Changing a piece's height by dragging in 3D; height comes from placement.
- Request: "New adr to override the conflicts for 4 and make it ready" (2026-10-26)
- Questions: Add a vertical handle later?
- Suggested pick: Keep height from placement (the user's answer); a handle only if asked.

### G-079: Drop a catalog item into the 3D view

- Status: Done (N432)
- Origin: ADR-094 (2026-10-26, Claude: not asked for)
- Missing: Dropping a catalog item into the 3D view.
- Request: "New adr 6" (2026-10-26)
- Questions: Drop into 3D too, once ADR-093 exists?
- Suggested pick: Drop onto the 3D floor plane with ADR-093's projection (about +30 % of ADR-094's work, +15 % value; estimates).
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: Catalog items can be dropped onto the plan but not into the 3D view.
- Fix: Drop onto the 3D floor plane using the 3D Move mode's pointer projection and snapping.
- Conflicts: ADR-093: overrides 3D select-only for moving and turning pieces only, not adding them

### G-080: Piece list open by default on desktop

- Status: Done (ADR-094)
- Origin: ADR-094 open question (2026-10-26)
- Missing: Whether the piece list is open by default on desktop; default closed.
- Request: "New adr 6" (2026-10-26)
- Questions: Open by default on desktop?
- Suggested pick: Closed, opened with Add a piece (keeps the plan wide; open by default costs the same).

### G-081: Lock a piece's sizes and parameters

- Status: Done (ADR-122)
- Origin: ADR-095 (2026-10-26, Claude: not asked for)
- Missing: Locking a piece's sizes and other parameters (the research's locked parameters); the lock covers placement only.
- Request: "New adr 8" (2026-10-26)
- Questions: Lock sizes and boards too?
- Suggested pick: Lock named parameters (closest to the research; about +40 % of ADR-095's work, +20 % value; estimates).

### G-082: Delete a locked piece

- Status: Done (ADR-095)
- Origin: ADR-095 open question (2026-10-26)
- Missing: Whether a locked piece may be deleted; default yes after confirmation.
- Request: "New adr 8" (2026-10-26)
- Questions: Allow deleting a locked piece?
- Suggested pick: Yes with the usual confirmation (no extra work).

### G-083: Restore an older version of a project

- Status: Done (ADR-123)
- Origin: ADR-096 (2026-10-26, Claude: not asked for)
- Missing: A history of older project versions to go back to (research: version recovery).
- Request: "New adr 9" (2026-10-26)
- Questions: Keep older versions of a project to restore?
- Suggested pick: Keep the last N saves per project in IndexedDB with Restore (about 20 points; closest to the research's version recovery).

### G-084: Newer-template notice in the Library

- Status: Done (ADR-096)
- Origin: ADR-096 open question (2026-10-26)
- Missing: Whether saved designs in the Library show the newer-template notice; default yes.
- Request: "New adr 9" (2026-10-26)
- Questions: Show the notice in the Library too?
- Suggested pick: Yes (about +10 % of ADR-096's work).

### G-085: Mirror a selection of pieces

- Status: Done (ADR-121)
- Origin: ADR-097 (2026-10-26, Claude: not asked for)
- Missing: Mirroring a selection of pieces.
- Request: "New adr 2" (2026-10-26)
- Questions: Mirror a selection as Mirror the run does?
- Suggested pick: Mirror the selection about its centre (reuses ADR-069; about +10 % of ADR-097's work).

### G-086: First tap on a grouped piece

- Status: Done (ADR-097)
- Origin: ADR-097 open question (2026-10-26)
- Missing: Whether the first tap on a grouped piece selects the group; default yes, second tap the piece.
- Request: "New adr 2" (2026-10-26)
- Questions: Group first or piece first?
- Suggested pick: Group first, as ADR-083 does whole-to-part (no extra work).

### G-087: Keep a piece's own edits when replacing it

- Status: Done (ADR-124)
- Origin: ADR-098 (2026-10-26, Claude: not asked for)
- Missing: Carrying the old piece's own edits onto the replacing design.
- Request: "New adr 5" (2026-10-26)
- Questions: Try to map edits (shelves, drawers) onto the new design?
- Suggested pick: Not mapped; the confirmation says edits are replaced (mapping is unreliable across space trees).

### G-088: Compatible width when replacing

- Status: Done (ADR-098)
- Origin: ADR-098 open question (2026-10-26)
- Missing: Which width counts as compatible; default the same width, others behind a switch.
- Request: "New adr 5" (2026-10-26)
- Questions: Same width only, or a tolerance?
- Suggested pick: Same width, others behind Show other widths (closest to the research's 600 to 600 example).

### G-089: Align the heights of wall units

- Status: Done (ADR-122)
- Origin: ADR-099 (2026-10-26, Claude: not asked for)
- Missing: Aligning heights (top or bottom of wall units).
- Request: "New adr 7" (2026-10-26)
- Questions: Align tops/bottoms of wall units too?
- Suggested pick: Add Top/Bottom align for wall units (about +15 % of ADR-099's work).

### G-090: Distribute along the depth

- Status: Done (ADR-099)
- Origin: ADR-099 open question (2026-10-26)
- Missing: Whether Distribute works along the depth too; default along the wall only.
- Request: "New adr 7" (2026-10-26)
- Questions: Distribute along the depth too?
- Suggested pick: Along the wall only (pieces stand against walls; depth distribution is rare).

### G-091: Persistent connections between pieces

- Status: Done (ADR-168)
- Origin: ADR-100 (2026-10-26, Claude: not asked for)
- Missing: Persistent connections between pieces (research: connection hierarchy / assembly graph); rules apply while snapping and in checks only.
- Request: "New adr 3" (2026-10-26)
- Questions: Store connections so rules hold after placing?
- Suggested pick: Store connections as a graph (about 40 points; makes the engine 'prevent invalid connections' as the research states).

### G-093: Tolerance for depth and height differences

- Status: Done (ADR-100)
- Origin: ADR-100 open question (2026-10-26)
- Missing: Whether small depth or height differences pass without a warning; default any difference warns.
- Request: "New adr 3" (2026-10-26)
- Questions: Allow a tolerance (mm) before warning?
- Suggested pick: Any difference warns until the user names a tolerance (never invent a physical value, ADR-010).

### G-094: Stop hook not yet observed in a live session

- Status: Done (N495, 2026-12-07: observed in a real top-level cloud session: a reply listing skipped items without a G id was blocked once by scripts/gaps_hook.py ("Stop hook blocking error from command: command hook 1 … Record each one with pnpm gaps add"), and the next reply passed after the ids were recorded)
- Origin: ADR-082, 2026-10-26; the Stop hook was tested with sample inputs only (Done when), not observed in a live Claude Code session
- Missing: Evidence that the Stop hook in .claude/settings.json fires and asks once in a real Claude Code session (a worker subagent gets SubagentStop, not Stop, so it could not observe it)
- Request: “How to configure to have it always up to date? Hook?”
- Questions: Should someone end a real top-level session with a reply that lists skipped items and confirm the hook asks once?
- Suggested pick: Yes: one manual check in the next top-level session that ends with a Skipped this iteration list (estimate: effort +2%, value +10% of the hook's request)
- Work: Low
- Impact: Low
- Necessity: Low-medium
- Issue: The gaps Stop hook was tested only with sample input, never seen firing in a real session.
- Fix: End one real top-level session with a skipped list and confirm the hook asks once.
- Conflicts: none

### G-095: Catalog counts agreement unconfirmed

- Status: Done (ADR-201)
- Origin: Gap re-check 2026-10-26 (G-059); agent found it
- Missing: The 'N ready items' label (src/ui/Catalog.tsx:236) exists, but no check (find-it or browser) has confirmed the total equals the sum of the category counts at 390 and 1280 px.
- Request: Run critique this design for the entire ui/ux; then 'Fix them directly' (G-059)
- Questions: None; it is a check.
- Suggested pick: Add a find-it step that compares the catalog total with the sum of its category counts at 390 and 1280 px; fix if they differ. (estimate: effort +2%, value +3%)
- Work: Low
- Impact: Low
- Necessity: Low-medium
- Issue: Nothing checks that the catalog's ready-items total equals the sum of its category counts.
- Fix: Add a find-it step comparing total and category sum at 390 and 1280 px; fix any mismatch.
- Conflicts: none
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.

### G-096: Empty Brands list promises a cancelled feed

- Status: Done (ADR-202)
- Origin: Gap re-check 2026-10-26 (G-044); agent found it
- Missing: Same text, now at src/ui/Catalog.tsx:618 (Russian entry src/core/i18n/ru/catalog.ts:47).
- Request: Catalog feed and brand filter (G-044) (context, not a quote)
- Questions: Replace the text with how brand products get in today (import), or hide the Brands source while it is empty?
- Suggested pick: Replace the text with what is true now: no brand products are bundled; import your own. Closest to the current app; no new feature. (estimate: effort +1%, value +3%)
- Work: Low
- Impact: Low-medium
- Necessity: Medium
- Issue: The empty Brands list promises a weekly IKEA feed that the user cancelled.
- Fix: Replace the text, and its Russian entry, with: no brand products bundled; import your own.
- Conflicts: none
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.

### G-097: Fastener notes point to a removed screen

- Status: Done (4025b89: the notes name Settings › Fasteners in the app, the print and Russian)
- Origin: Gap re-check 2026-10-26 (G-042); agent found it
- Missing: Fastener notes point to 'Materials › Fasteners', a screen that no longer exists (the list is under Settings › Fasteners, src/ui/Settings.tsx:70): src/core/shopping.ts:53, src/core/fasteners.ts:319, src/core/assembly.ts:506,524 and the print line, with their Russian and print entries.
- Request: Hardware and fastener completeness (G-042) (context, not a quote)
- Questions: None; it is a wording bug. Fix together with the Romanian labels in G-042?
- Suggested pick: Point both to the current path (Settings › Fasteners, or the piece's Size, boards and construction), and translate them in the Romanian CSV with G-042. (estimate: effort +1%, value +3%)
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.
- Note: Re-checked 2026-11-05 on main c4a15bd (code read, no browser): Missing text updated to the current code.

### G-098: ADR-082 still Pending though built

- Status: Done (ec9c7a8)
- Origin: Gap re-check 2026-10-26; agent found it
- Missing: The gaps ledger (docs/adr/GAPS.md), pnpm gaps and the Stop hook exist and are in use, but ADR-082 is still Pending in docs/adr/ and was never shipped.
- Request: Gaps ledger (ADR-082, user rule 2026-10-25) (context, not a quote)
- Questions: Ship ADR-082 now (ship-adr), after checking its Done-when list?
- Suggested pick: Check ADR-082's Done-when list against the repo, then ship it with ship-adr. (estimate: effort +2%, value +2%)

### G-100: Gap marks not in a file

- Status: Done (ADR-212)
- Origin: ADR-101, 2026-10-26; agent scoped it out
- Missing: Marks made on the gaps page cannot be exported or imported as a file; they live on one device. Copy decisions is the only way out.
- Request: “Mark + hand to Claude”
- Questions: Export and import the marks as a file, like research marks?
- Suggested pick: Export / import a JSON of marks, like Research's Import & export (estimate: effort +10%, value +5%)
- Work: Low-medium
- Impact: Low
- Necessity: Low
- Issue: Marks on the gaps page stay on one device and cannot be exported or imported.
- Fix: Add JSON export and import of gap marks, like the Research page's import and export.
- Conflicts: none

### G-102: Alternatives for a piece that sits on another piece

- Status: Done (user answer 2026-10-26 "Same width only for stacked pieces")
- Origin: ADR-098 implementation (2026-10-26, Claude: defaulted)
- Missing: Which catalog items count as the same placement kind for a piece placed on or above another piece; built: every standing and wall-hung item (the piece keeps its on-another-piece placement).
- Request: New adr 5 (2026-10-26): compatible = same placement kind (floor, wall, on another piece)
- Questions: For a piece on another piece, offer every item, or only standing items, or only items of the same family?
- Suggested pick: Every item, since the placement carries over (as built; narrowing to standing items is about +5 % of ADR-098's work)

### G-103: Family rule for your own templates

- Status: Done (ADR-210)
- Origin: ADR-100 (2026-10-26, Claude: not asked for)
- Missing: The family rule reads the shipped catalog families only; a piece from one of your own templates (own-… families, stored on this device) has no known room group, so the family rule never refuses or warns for it.
- Request: New adr 3
- Questions: Should pieces from your own templates follow the family rule too (their template's rooms)?
- Suggested pick: Yes: record the template's rooms on the inserted piece's catalog origin (a design document change, ADR-011; about +10 % of ADR-100's work, closes the rule for every piece).
- Work: Medium
- Impact: Low-medium
- Necessity: Low-medium
- Issue: Pieces from the user's own templates have no room group, so the family rule never checks them.
- Fix: Store the template's rooms on the inserted piece's catalog origin, with a schema bump.
- Conflicts: none

### G-104: Repairs for compatibility warnings

- Status: Done (ADR-204)
- Origin: ADR-100 (2026-10-26, Claude: not asked for)
- Missing: The depth, height and family warnings offer no previewed repair (ADR-071); each rule's repairs list is empty because no existing repair fixes them.
- Request: New adr 3
- Questions: Offer repairs such as 'Make Base cabinet 560 deep like its neighbour' or 'Move the bed away'?
- Suggested pick: Add a 'match the neighbour's depth/height' repair (closest to fixing the warning; about +20 % of ADR-100's work).
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: Depth, height and family compatibility warnings offer no previewed repair.
- Fix: Add a previewed repair that sets the piece's depth or height to match its neighbour.
- Conflicts: none

### G-105: Move display-only 3D models in the 3D view

- Status: Done (ADR-203)
- Origin: ADR-093 (2026-10-26, Claude: skipped this iteration)
- Missing: Move mode in 3D drags and turns project pieces only; display-only 3D models can be resized there (ADR-102) but not moved or turned.
- Request: New adr to override the conflicts for 4 and make it ready
- Questions: Should Move in 3D also drag and turn display-only 3D models?
- Suggested pick: Yes, the same Move and Turn (closest to direct manipulation in 2D/3D; about +15 % work for +10 % of the request, estimates).
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: In 3D Move mode, display-only 3D models can be resized but not moved or turned.
- Fix: Give models the same 3D Move drag and Turn buttons as project pieces.
- Conflicts: none
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.

### G-106: Resizing a base moves a locked piece on it

- Status: Done (ADR-203)
- Origin: ADR-095 (2026-10-26, Claude: found while building)
- Missing: A locked piece placed on or above another piece still follows its base when the base's size changes in the piece editor (moving or turning the base is refused; resizing is not a move).
- Request: Not a quote: ADR-095 'Nothing moves it for the user'
- Questions: Should resizing a base keep a locked piece on it where it is (leaving its base), or refuse the resize?
- Suggested pick: Refuse the resize with the reason, as a move of the base is refused (about +10 % of ADR-095's work).
- Work: Low-medium
- Impact: Medium
- Necessity: Medium-high
- Issue: Resizing a base piece still moves a locked piece sitting on it, which breaks the lock rule.
- Fix: Refuse the base resize with a reason, as moving the base is already refused.
- Conflicts: none

### G-108: Multi-select in the front view and 3D

- Status: Done (ADR-159)
- Origin: ADR-097 (2026-10-26, Claude: scoped while building)
- Missing: Shift/Ctrl/Cmd-click adds pieces to the selection on the plan and in the project's piece list; in the room front view and in 3D a click still selects one piece.
- Request: New adr 2 (2026-10-26): Desktop: Shift- or Ctrl/Cmd-click adds or removes a piece
- Questions: Add Shift/Ctrl-click to the room front view and to 3D too?
- Suggested pick: Yes, the same toggle in both views (about +10 % of ADR-097's work, +10 % value; estimates).
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Shift/Ctrl/Cmd-click selects several pieces in the front view and in 3D (src/ui/Project.tsx:1984-1992, src/viewer/Viewer3D.tsx:1434-1437).

### G-110: Distribute across rows and centre-snap rules

- Status: Done (ADR-205)
- Origin: ADR-099 (2026-10-26, Claude: defaulted while building)
- Missing: Distribute evenly over pieces at different heights (wall units and base units together, or a piece on another) is refused with the reason instead of spacing each row; centre snapping is offered only between pieces above and below each other (never at the same height) and the ADR-100 join rules do not apply to it (an alignment, not a join).
- Request: New adr 7 (2026-10-26): Distribute evenly (three or more selected pieces, along the wall)
- Questions: With a mixed selection, distribute each row on its own instead of refusing? Should the join rules also limit centre snapping?
- Suggested pick: Distribute each row on its own (closest to 'tidy runs in one tap'; about +15 % of ADR-099's work, +10 % value; estimates); keep the join rules for joins only.
- Work: Medium
- Impact: Low-medium
- Necessity: Low-medium
- Issue: Distribute evenly refuses a mixed selection of wall and base rows instead of spacing each row.
- Fix: Distribute each height row separately in distributeItems; keep join rules for joins only.
- Conflicts: none

### G-111: Keep proportions switch is not saved

- Status: Done (user answer 2026-10-27 "Screen only, on each time")
- Origin: ADR-102 (2026-10-27, Claude: defaulted while drafting)
- Missing: The Keep proportions switch is screen state only: it starts on each time a model is selected and is not saved in the project.
- Request: Width and height of an item must be editable adr; answer 'Yes, on by default' (Keep proportions switch)
- Questions: Should the switch remember its setting per model in the saved project (a project schemaVersion bump)?
- Suggested pick: Screen state only, on each time (the answer 'on by default'; saving it adds a schema change for little value; estimate +25 % effort, +5 % value).
- Answer: User 2026-10-27: "Screen only, on each time" — kept as built in ADR-102.

### G-112: Resize a 3D model by dragging in the 3D view

- Status: Done (ADR-102)
- Origin: ADR-102 (2026-10-27, Claude: out of scope)
- Missing: Resizing an imported 3D model with handles in the 3D view; sizes are typed in the fields only.
- Request: Width and height of an item must be editable adr
- Questions: Should the 3D view get resize handles for models?
- Suggested pick: Typed fields only (the request is to make the sizes editable; handles would be an exception to ADR-014's select-only viewer).

### G-113: Fill a wall: corner and L walls

- Status: Done (ADR-173)
- Origin: ADR-103, 2026-10-27; Claude scoped it out
- Missing: Fill a wall works on one straight wall only; corner and L-shaped walls are not filled.
- Request: a reverse furniture building, total width, to the mix of furniture pieces that fill that space (context: corners not mentioned)
- Questions: Should Fill a wall also fill corner or L walls, with a corner cabinet at the joint?
- Suggested pick: Fill each straight wall with ADR-103, then join two walls with a catalog corner cabinet (ADR-025). (estimate: effort +40%, value +15%)

### G-114: Fill a wall: room openings shape the mix

- Status: Done (ADR-173)
- Origin: ADR-103, 2026-10-27; Claude scoped it out
- Missing: Room windows, doors, pipes and outlets do not shape the suggested mixes; they are checked only after the project is made.
- Request: a reverse furniture building, total width, to the mix of furniture pieces that fill that space (context: room openings not mentioned)
- Questions: Should Fill a wall read the project room (ADR-058) and avoid windows, doors and outlets?
- Suggested pick: Start Fill a wall from a wall of the project room and skip mixes that clash with its openings, using the existing room checks. (estimate: effort +30%, value +15%)

### G-115: Fill a wall: when the wall row appears

- Status: Done (ADR-104)
- Origin: ADR-104, 2026-10-27; open question defaulted by Claude
- Missing: Whether every mix gets a wall row, or a Refine choice decides (any / always / never).
- Request: Wall cabinets above (answer to: Which kinds of pieces may appear in a mix?)
- Questions: Should the wall row appear in every mix, in some mixes, or be chosen in Refine (any / always / never)?
- Suggested pick: Refine choice 'Wall cabinets: any / always / never', default any, so the first 4 cards show mixes with and without a wall row. (estimate: effort +3%, value +10%)

### G-116: Fill a wall: carcasses with 3 or more equal fronts

- Status: Done (ADR-204)
- Origin: ADR-103, 2026-10-27; Claude cut it while building
- Missing: Equal fronts puts 1 or 2 fronts on a carcass only (a door front has 1 or 2 leaves); carcasses with 3 or more fronts are not suggested, so fronts under 200 mm wide (with the 400 mm min) give no mix.
- Request: 6 equal front panels, what's behind is to be configured (answer: Equal fronts, any carcass widths)
- Questions: Should a carcass carry 3 or more equal fronts (with dividers inside), for narrow fronts?
- Suggested pick: Allow 3–4 fronts per carcass, built as equal bays with a divider and one door each, so narrow fronts still fill the wall. (estimate: effort +10%, value +5%)
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: Fill a wall puts at most 2 equal fronts per carcass, so narrow equal fronts give no mix.
- Fix: Allow 3-4 fronts per carcass as equal bays with dividers and one door each.
- Conflicts: none

### G-117: Fill a wall: tall cabinet height

- Status: Done (ADR-204)
- Origin: ADR-103, 2026-10-27; default chosen by Claude while building
- Missing: Tall cabinets are always the catalog height (2200 mm, ADR-036 typical value); there is no tall-height field. A wall lower than that gets the warning on every mix with a tall cabinet.
- Request: allow with a warning items like tall cabinets, above this height
- Questions: Should Refine have a tall cabinet height field, or should tall cabinets follow the entered height?
- Suggested pick: Add a Tall cabinet height field in Refine, catalog value prefilled; the warning stays when it is above the entered height. (estimate: effort +3%, value +10%)
- Work: Low
- Impact: Medium
- Necessity: Medium
- Issue: Fill a wall tall cabinets are always 2200 mm; lower walls warn on every mix with one.
- Fix: Add a Tall cabinet height field in Refine, catalog value prefilled; keep the warning above entered height.
- Conflicts: none

### G-118: Fill a wall: a width per base kind

- Status: Done (ADR-204)
- Origin: ADR-103, 2026-10-27; Claude narrowed it while building
- Missing: All base kinds in one mix share one width (tall cabinets may have their own round width); mixes such as an 800 drawer base next to 600 shelf bases are not suggested.
- Request: So basically a mix and match (answer: Equal per kind, exact split)
- Questions: Should each base kind (open shelves, drawers, door + shelves) get its own width in a mix?
- Suggested pick: Also try one round width per base kind (steps of 50 mm), ranked after the shared width, so the cards show such mixes too. (estimate: effort +10%, value +15%)
- Work: Medium
- Impact: Medium
- Necessity: Low-medium
- Issue: All base kinds in a Fill a wall mix share one width, so mixed-width runs are never suggested.
- Fix: Also try one round width per base kind in 50 mm steps, ranked after the shared width.
- Conflicts: none

### G-123: Fill a wall: wall cabinet depth

- Status: Done (ADR-204)
- Origin: ADR-104, 2026-10-27; default chosen by Claude while building
- Missing: Wall cabinets keep the catalog depth (320 mm carcass); there is no wall cabinet depth field.
- Request: Wall cabinets above (answer to: Which kinds of pieces may appear in a mix?)
- Questions: Should Refine have a wall cabinet depth field?
- Suggested pick: Add Wall cabinet depth in Refine, catalog value prefilled. (estimate: effort +2%, value +5%)
- Work: Low
- Impact: Low-medium
- Necessity: Low-medium
- Issue: Fill a wall wall cabinets always use the catalog 320 mm depth; no depth field.
- Fix: Add a Wall cabinet depth field in Refine, catalog value prefilled.
- Conflicts: none

### G-124: Fill a wall: wall row reaching into the base row

- Status: Done (N411 built it: wall cabinets shortened to the room above the base row, never below the wall family's catalog minimum of 300 mm, `src/core/wallfill.ts`; closed 2026-12-09 (N523) with a find-it test in tests/find-it/fill-wizards.test.tsx at 390 and 1280 px: "Wall cabinets shortened from 720 to 580 mm …" at Height 1400 and the too-tight note at 1100; 39 passed with tests/wallfill.test.ts)
- Origin: ADR-104, 2026-10-27; Claude changed the agreed handling while building (ADR-008)
- Missing: The ADR said a wall cabinet reaching into the base row would be warned and still offered. It overlaps the base cabinet, which projects report as an error (pieces-overlap), and mixes with errors are never offered. Such wall rows are now dropped and the Suggestions step says by how much and to lower the wall cabinet height.
- Request: Catalog height, Refine field (answer to: How tall are the wall cabinets themselves?)
- Questions: When the wall cabinets would reach into the base row, should the wizard drop the wall row (now), shorten the wall cabinets to fit, or offer the mix with the overlap error shown?
- Suggested pick: Shorten the wall cabinets to the room left above the base row (never below the catalog minimum), labelled on the card, so a wall row still appears. (estimate: effort +5%, value +10%)
- Work: Low-medium
- Impact: Medium
- Necessity: Medium
- Issue: Wall rows that would reach into the base row are dropped, so low walls get no wall row.
- Fix: Shorten wall cabinets to the room above the base row, never below catalog minimum, labelled on the card.
- Conflicts: ADR-104: decided overlapping wall rows are not offered and nothing is clamped; user chose height field

### G-125: Width and depth card over the project view for a selected piece

- Status: Done (ADR-109)
- Origin: ADR-106
- Missing: In a project, a piece selected but not opened (Inside this piece) gets Width and Depth in its Selected piece card only; no floating card over the project drawing or 3D (the quick-count card shows there only for an opened piece, ADR-088).
- Request: Add the posibility to change width/depth when whole cabinet or whole piece is selected; answer: Card + side panel
- Questions: Should a selected project piece also get a floating Width/Depth card over the project plan, elevation and 3D?
- Suggested pick: Yes, a floating card over the project views (closest to 'Card + side panel'; estimate +60 % work, +15 % of value)

### G-126: No width/depth fields for a bed or a set of loose panels

- Status: Done (ADR-211)
- Origin: ADR-106
- Missing: A bed and a set of loose panels show no size fields when selected (src/core/pieceSize.ts:49-63); a filler/cover panel shows Width and Height (no depth).
- Request: Add the posibility to change width/depth when whole cabinet or whole piece is selected
- Questions: Should a bed show its mattress size there instead, and loose panels nothing?
- Suggested pick: Bed: show the mattress width and length there (closest to the request; estimate +10 % work, +5 % of value)
- Work: Low-medium
- Impact: Low
- Necessity: Low
- Issue: A selected bed or set of loose panels shows no size fields in the whole-piece size group.
- Fix: Show the bed's mattress width and length there; loose panels stay without fields.
- Conflicts: none
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.

### G-130: jsdom find-it cannot check layout

- Status: Done (obsolete: ADR-108)
- Origin: ADR-108 (Open question)
- Missing: jsdom applies no CSS, so the 390 px no-side-scroll rule and bounding-box checks are not tested by the default find-it
- Request: "Move to B as default, keep the priginal as a flag to be abke to tevert"
- Questions: Which ADRs must still run the browser script for layout?
- Suggested pick: ADRs that change layout or CSS set Acceptance browser; others stay jsdom
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): answered in ADR-108: layout and CSS ADRs set Acceptance: browser (CLAUDE.md R3).

### G-131: jsdom find-it cannot render the 3D view

- Status: Done (obsolete: ADR-108)
- Origin: ADR-108 (Out of scope)
- Missing: The three.js viewer does not render in jsdom; 3D features are not found by the default find-it
- Request: "Move to B as default, keep the priginal as a flag to be abke to tevert"
- Questions: Should ADRs that touch the 3D view always use Acceptance browser?
- Suggested pick: Yes: ADRs touching the 3D view or Move mode use browser
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): answered in ADR-108: 3D and Move mode ADRs set Acceptance: browser (CLAUDE.md R3).

### G-132: Existing browser find-it scripts are not ported to jsdom

- Status: Done (obsolete: ADR-108)
- Origin: ADR-108 (Out of scope)
- Missing: The 42 tools/*/find-it.mjs scripts stay; no jsdom versions for shipped ADRs
- Request: "Move to B as default, keep the priginal as a flag to be abke to tevert"
- Questions: Port any of them?
- Suggested pick: No; keep them as the browser regression set
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): answered in ADR-108: the browser scripts stay as they are (“No, keep as browser set”).

### G-133: Light ADR catch-up mode after ADR-108

- Status: Done (obsolete: ADR-108)
- Origin: ADR-108 (Open question)
- Missing: Undecided whether catch-up acceptance for light ADRs runs jsdom or the browser script
- Request: "Move to B as default, keep the priginal as a flag to be abke to tevert"
- Questions: Catch up acceptance with jsdom or browser?
- Suggested pick: jsdom, unless the ADR is layout or 3D
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): answered in ADR-108: jsdom unless the ADR touches layout or 3D (CLAUDE.md R3).

### G-134: Clearances wraps to a second row of the project plan toolbar on a phone

- Status: Done (ADR-112)
- Origin: ADR-109
- Missing: At 390 px the plan toolbar holds Doors and fronts, Snap and Select on one row; Clearances wraps to a second row.
- Request: i dont see doors text moved with other; answer: Same row as Snap (Recommended)
- Questions: Should all four plan controls fit one row on a phone (shorter labels or icons), or is the wrap fine?
- Suggested pick: Keep the wrap (closest to the request: Doors and fronts is in Snap's row); one row would need shorter labels (estimate +20 % work, +5 % of value)

### G-136: Link pieces that are already 100% identical

- Status: Done (ADR-207)
- Origin: ADR-111, 2026-10-27, user choice
- Missing: Only copies made with 'Add a linked copy' are linked; identical pieces added separately, by Duplicate or by adding the same item again stay independent (user picked explicit links and only 'Add a linked copy').
- Request: use a piece, a item created by the user, added to the project, added multiple times, and give the possibility to bulk update the width/height/drawers, just like it would be 1 piece, with 2 symlinks to it, change to 1 changes all the other, including internal, and it should be propagated further to the ones in the 100% same.
- Questions: Should 'Link N identical pieces' link existing identical pieces, or should Duplicate / adding the same item again make linked copies?
- Suggested pick: 'Link N identical pieces' on the card: closest to 'propagated further to the ones in the 100% same' (est. +20 % work).
- Work: Medium
- Impact: Medium
- Necessity: Low-medium
- Issue: Identical pieces added separately or by Duplicate stay independent; only 'Add a linked copy' links.
- Fix: Add 'Link N identical pieces' on the card, giving existing identical pieces one shared linkId.
- Conflicts: none

### G-138: How an info button shows its text

- Status: Done (ADR-113; re-checked 2026-11-05 on main c4a15bd, code read)
- Origin: ADR-113
- Missing: The way the moved intro text opens is a default the user has not confirmed: tap or click the ⓘ button opens a small popover under it; tap outside, Escape or a second tap closes it
- Request: Move info text from Project to a tooltip, apply same to other similar UX occurences
- Questions: Popover on tap (also on hover on desktop), or hover-only tooltip?
- Suggested pick: Popover on tap and click, Escape closes (closest to the request: a hover-only tooltip cannot open on a phone)

### G-140: Catalog density on desktop

- Status: Done (ADR-119)
- Origin: ADR-118
- Missing: The Catalog is 36 785 px tall at 1280 px; ADR-118 makes only the phone layout compact
- Request: Run a critique for listings, headers, text, button sizes, gaps, groupings; answer Catalog density + wizard
- Questions: Compact cards and folded family details on desktop too?
- Suggested pick: Yes, same disclosure on desktop (closest to the request; estimate +15 % work, +20 % of value)

### G-141: Lower-severity critique items not picked

- Status: Done (ADR-120)
- Origin: docs/retros/2026-10-27-ui-critique.md
- Missing: Mixed checkbox/pressed toggles in the plan toolbar; Width/Depth and counts three times on desktop; Projects row names wrap beside three icon buttons; editor name field cut without ellipsis; 'Back to the editor' chevron points right; ADR numbers in UI text; Romanian names inside English descriptions; Projects groupings (Import beside list heading, Fill a wall twice); 'front faces you' lone line
- Request: Run a critique for listings, headers, text, button sizes, gaps, groupings
- Questions: Build these in a follow-up ADR?
- Suggested pick: One follow-up ADR for all of them (estimate +25 % work, +15 % of value)

### G-145: Phone catalog cards cut text with no way to read it

- Status: Done (ADR-119)
- Origin: ADR-118 (found while building)
- Missing: At 390 px each catalog card's text lines (variant names, sizes/parts line, 'You choose: …') are cut to one line with an ellipsis and cannot be expanded; source and grouping switches read 'Saved', 'Room', 'Type'; room chips and 'also called' moved behind 'About this family'; wizard Cancel removed at every width
- Request: Run a critique for listings, headers, text, button sizes, gaps, groupings; answer Catalog density + wizard
- Questions: Should cut card text expand on tap (or show in the item detail), and are the short labels and Cancel removal fine?
- Suggested pick: Full text in the item's detail view on tap (closest to the request: compact list, nothing unreachable; estimate +10 % work, +10 % of value)

### G-146: Where a cut catalog card's full text shows

- Status: Done (ADR-119; re-checked 2026-11-05 on main c4a15bd, code read)
- Origin: ADR-119
- Missing: The Catalog has no item detail view (tapping a card opens the item), so G-145's pick needs a place for the full text
- Request: accept gap picks
- Questions: A More toggle that expands the card in place, or the text in an info popover?
- Suggested pick: More toggle in place (closest to the request: the text is on the card, one tap, works on touch and keyboard)

### G-147: Lower-severity critique fixes not agreed

- Status: Done (ADR-120; re-checked 2026-11-05 on main c4a15bd, code read)
- Origin: ADR-120
- Missing: The nine fixes in ADR-120 are the critique's proposals; none is agreed
- Request: accept gap picks (G-141: one follow-up ADR for all of them)
- Questions: Accept the nine fixes as written in ADR-120, or change any?
- Suggested pick: Accept as written (each is the critique's fix for the item it names)

### G-148: ADR ids and Back link left on the Gaps and Research pages; Select lost its tooltip

- Status: Done (ADR-211)
- Origin: ADR-120 (found while building)
- Missing: The Gaps page search placeholder still names ADR-072 and the Research page lists ADR ids (they are the content); Gaps and Research always show 'Back to the editor', not only with a design open; the Select checkbox lost the tooltip the old button had
- Request: accept as written (ADR-120: no ADR numbers in UI text; Back to the editor only when a design is open)
- Questions: Remove ADR ids from those two pages and hide Back there too, and give Select an info tip?
- Suggested pick: Keep the ids on Gaps and Research (they are the page's subject); hide Back there too; add an info tip to Select (estimate +5 % work, +5 % of value)
- Work: Low
- Impact: Low
- Necessity: Low-medium
- Issue: Gaps and Research always show Back to the editor; Select checkbox lost its tooltip.
- Fix: Keep ADR ids on those pages, show Back only with a design open, add an info tip to Select.
- Conflicts: none

### G-149: Typed rotation: exact checks or bounding boxes

- Status: Done (ADR-121)
- Origin: ADR-121 (open question)
- Missing: Typed rotation in whole degrees is not built; every check, snap and drawing assumes axis-aligned boxes (quarter turns only)
- Request: Check which features are left in the features reasearch, and that we dont have, for all missing sorted by complexity, low to medium-high (including), create 1 ADR per batch of 4 features
- Questions: Any whole degree with exact rotated-box checks, any whole degree with each turned piece checked by its enclosing box, or a typed field limited to 0/90/180/270?
- Suggested pick: Any whole degree with exact rotated-box checks (closest to the research's typed rotation; estimate +60 % work over enclosing boxes, +25 % of value: no false overlap errors)

### G-150: Review pack: what it holds and how it leaves the device

- Status: Done (ADR-121)
- Origin: ADR-121 (open question)
- Missing: No single package to hand a project to a professional for review
- Request: Check which features are left in the features reasearch, and that we dont have, for all missing sorted by complexity, low to medium-high (including), create 1 ADR per batch of 4 features
- Questions: Contents (project file, parts CSV, SVG drawings, a printable HTML summary) and delivery: a .zip download, the device Share sheet with download fallback, or print only?
- Suggested pick: A .zip download plus the device Share sheet where offered (closest to handing a plan over; Share hands files to the OS, the app makes no request; estimate +15 % work, +20 % of value)

### G-151: Align Top/Bottom with floor pieces selected

- Status: Done (ADR-122)
- Origin: ADR-122 (open question)
- Missing: Align Top and Bottom do not exist; a floor piece's height cannot move without resizing it
- Request: Check which features are left in the features reasearch, and that we dont have, for all missing sorted by complexity, low to medium-high (including), create 1 ADR per batch of 4 features
- Questions: Skip floor pieces and say why, or resize them to reach the line?
- Suggested pick: Skip them and say why (alignment moves pieces, as ADR-099; resizing is a separate action)

### G-152: Size lock: separate or part of Lock

- Status: Done (ADR-122)
- Origin: ADR-122 (open question)
- Missing: A piece's sizes cannot be locked (G-081)
- Request: Check which features are left in the features reasearch, and that we dont have, for all missing sorted by complexity, low to medium-high (including), create 1 ADR per batch of 4 features
- Questions: A separate Lock size toggle, or one Lock that covers position and size?
- Suggested pick: Separate Lock size (the research names locked parameters apart from pinned positions; estimate +10 % work, +15 % of value)

### G-153: Height drag in 3D: which pieces

- Status: Done (ADR-122)
- Origin: ADR-122 (open question)
- Missing: No vertical drag in 3D Move mode (G-078)
- Request: Check which features are left in the features reasearch, and that we dont have, for all missing sorted by complexity, low to medium-high (including), create 1 ADR per batch of 4 features
- Questions: Only wall-placed pieces, or also floor pieces (which would then become raised)?
- Suggested pick: Wall-placed pieces only (height comes from placement, ADR-031; floor pieces stay on the floor)

### G-154: Section view: which cut planes

- Status: Done (ADR-122)
- Origin: ADR-122 (open question)
- Missing: No section, cutaway or isolate in the 3D view
- Request: Check which features are left in the features reasearch, and that we dont have, for all missing sorted by complexity, low to medium-high (including), create 1 ADR per batch of 4 features
- Questions: One front-to-back cut, or a cut along any of the three axes?
- Suggested pick: Any of the three axes (closest to 'cut through the ensemble'; estimate +15 % work, +20 % of value)

### G-155: Project versions: when one is kept

- Status: Done (ADR-123)
- Origin: ADR-123 (open question)
- Missing: No history of older project versions (G-083)
- Request: Check which features are left in the features reasearch, and that we dont have, for all missing sorted by complexity, low to medium-high (including), create 1 ADR per batch of 4 features
- Questions: Automatic (one version each time a project is opened for editing, plus Save a version by hand), by hand only, or on every change?
- Suggested pick: Automatic per editing session plus by hand (closest to 'stronger recovery': nothing to remember; estimate +10 % work, +30 % of value)

### G-156: Project versions: how many are kept

- Status: Done (ADR-123)
- Origin: ADR-123 (open question)
- Missing: Keeping versions grows storage; removing old ones deletes saved data, which needs the user's decision (ADR-012)
- Request: Check which features are left in the features reasearch, and that we dont have, for all missing sorted by complexity, low to medium-high (including), create 1 ADR per batch of 4 features
- Questions: Keep every version until the user deletes it, or keep the last N and drop older ones automatically?
- Suggested pick: Keep every version until the user deletes it (nothing deleted without the user, ADR-012)

### G-157: Undo log: labelled snapshots or inverse commands

- Status: Done (ADR-123)
- Origin: ADR-123 (open question)
- Missing: Undo is a list of unlabelled snapshots; no named steps, no step list, no explicit transactions
- Request: Check which features are left in the features reasearch, and that we dont have, for all missing sorted by complexity, low to medium-high (including), create 1 ADR per batch of 4 features
- Questions: Labelled snapshots grouped into transactions, or a log of inverse commands?
- Suggested pick: Labelled snapshots grouped into transactions (gives the named log and atomic steps the research describes; inverse commands estimate +80 % work, under +5 % of value)

### G-158: Style suggestions: where they come from

- Status: Done (ADR-123)
- Origin: ADR-123 (open question)
- Missing: No style or material suggestions
- Request: Check which features are left in the features reasearch, and that we dont have, for all missing sorted by complexity, low to medium-high (including), create 1 ADR per batch of 4 features
- Questions: Built-in named styles (board and handle combinations from the shipped lists), combinations from the user's own projects, or both?
- Suggested pick: Both (estimate +30 % work over built-in only, +40 % of value: suggestions match what the user actually uses)

### G-159: Design codes: link or text

- Status: Done (ADR-124)
- Origin: ADR-124 (open question)
- Missing: No code to share or reopen a design or project elsewhere
- Request: Check which features are left in the features reasearch, and that we dont have, for all missing sorted by complexity, low to medium-high (including), create 1 ADR per batch of 4 features
- Questions: A link that opens the app with the design, plus the text code, or the text code only?
- Suggested pick: Link plus text code (closest to IKEA-style codes that reopen a design; estimate +10 % work, +25 % of value)

### G-160: Replace: which own edits carry over

- Status: Done (ADR-124)
- Origin: ADR-124 (open question)
- Missing: Replacing a piece drops its own edits (G-087)
- Request: Check which features are left in the features reasearch, and that we dont have, for all missing sorted by complexity, low to medium-high (including), create 1 ADR per batch of 4 features
- Questions: Every changed setting that also exists on the new design (listing the rest), or only size and boards?
- Suggested pick: Every changed setting that exists on the new design, with a list of what could not carry (closest to G-087; estimate +40 % work, +50 % of value)

### G-161: Template references: default and fallback

- Status: Done (ADR-124)
- Origin: ADR-124 (open question)
- Missing: Project pieces are full copies (ADR-022); none refers to its template and stores only its changes
- Request: Check which features are left in the features reasearch, and that we dont have, for all missing sorted by complexity, low to medium-high (including), create 1 ADR per batch of 4 features
- Questions: New catalog pieces refer to their template with a kept copy as fallback, refer with no copy (only changes stored), or opt in per piece?
- Suggested pick: Refer by default and keep a copy as fallback (closest to the research while a missing template never loses a piece, ADR-012; estimate +20 % work over no copy, same value)

### G-162: Project-wide settings: which ones

- Status: Done (ADR-124)
- Origin: ADR-124 (open question)
- Missing: No project-wide parameters that every piece follows unless it overrides them
- Request: Check which features are left in the features reasearch, and that we dont have, for all missing sorted by complexity, low to medium-high (including), create 1 ADR per batch of 4 features
- Questions: Which settings: carcass, front and back boards and banding; handle type; front overlay; plinth height — all, or a subset?
- Suggested pick: All of them (the settings the catalog families share; estimate +40 % work over boards only, +60 % of value)

### G-163: Run sinks: what is generated

- Status: Done (ADR-125)
- Origin: ADR-125 (open question)
- Missing: Sinks are not generated for a run
- Request: Check which features are left in the features reasearch, and that we dont have, for all missing sorted by complexity, low to medium-high (including), create 1 ADR per batch of 4 features
- Questions: A sink cut-out in the run worktop over a chosen base, sized by the user, plus a shopping line — or a sink as a 3D item too?
- Suggested pick: Cut-out sized by the user, a cut-list note and a shopping line (no sink sizes invented, ADR-010)

### G-164: Run handles: where the line sits

- Status: Done (ADR-125)
- Origin: ADR-125 (open question)
- Missing: Handles are chosen per piece; nothing lines them up across a run
- Request: Check which features are left in the features reasearch, and that we dont have, for all missing sorted by complexity, low to medium-high (including), create 1 ADR per batch of 4 features
- Questions: One handle type and one height line for every front in the run: line at the top of fronts, centred, or a height in mm the user enters?
- Suggested pick: A height in mm the user enters, with top-of-front as a one-tap choice (closest to a generated, aligned handle line)

### G-165: Rapier: trial or adopt

- Status: Done (ADR-125)
- Origin: ADR-125 (open question)
- Missing: No spatial query engine; checks are hand-written box tests
- Request: Check which features are left in the features reasearch, and that we dont have, for all missing sorted by complexity, low to medium-high (including), create 1 ADR per batch of 4 features
- Questions: Run a measured trial (decision recorded, nothing shipped unless it wins), or adopt Rapier for the checks now?
- Suggested pick: Measured trial first (the research says 'evaluate'; a new WASM dependency needs its licence, size and offline behaviour checked)

### G-170: Angled pieces snap and measure by their enclosing box

- Status: Done (ADR-205)
- Origin: ADR-121 (found while building)
- Missing: A piece typed at an angle snaps to neighbours and walls by the axis-aligned box around it, not its turned faces; the mm amounts in overlap and blocked-opening messages are measured on those boxes. Detection itself is exact.
- Request: Accept default, /batch all ready
- Questions: Snap angled pieces face to face along their turned sides, and measure overlaps exactly?
- Suggested pick: Snap along turned faces and measure exactly (closest to typed rotation 'while snapping keeps working'; estimate +40 % work on ADR-121's rotation part, +15 % of value)
- Work: Medium-high
- Impact: Low-medium
- Necessity: Low-medium
- Issue: Angled pieces snap and report overlap amounts by their enclosing box, not their turned faces.
- Fix: Snap along turned faces and measure overlaps exactly on the rotated boxes.
- Conflicts: none

### G-172: 3D outlines of an angled piece are drawn unturned

- Status: Done (ADR-203)
- Origin: ADR-121 (found while building)
- Missing: In the 3D view, the selection outline of a space inside an angled piece and the Move-mode ghost are drawn as the unturned or enclosing boxes; the boards themselves are drawn turned
- Request: Accept default, /batch all ready
- Questions: Turn the selection outline and the Move ghost with the piece?
- Suggested pick: Turn them (estimate +5 % work, +5 % of value)
- Work: Low
- Impact: Low
- Necessity: Low-medium
- Issue: In 3D, an angled piece's selection outline and Move ghost are drawn unturned.
- Fix: Apply the piece's turn to the selection outline and the Move-mode ghost.
- Conflicts: none

### G-173: Selected space hides its piece's boards in 3D

- Status: Done (obsolete: dropped by the user 2026-11-05, "Drop g 173")
- Origin: ADR-121 (found while building)
- Missing: With a space selected inside a piece, that piece's boards do not draw in the 3D view; only the selection outline shows. Also on main (happens at 0° and with the always-on render loop)
- Request: Accept default, /batch all ready
- Questions: Fix it in this PR or in a separate change?
- Suggested pick: Fix it in this PR, since this PR touches Viewer3D (estimate +5 % work)
- Work: Low
- Impact: Medium
- Necessity: Medium-high
- Issue: Selecting a space inside a piece may hide its boards in 3D; now faded, unverified in browser.
- Fix: Check in a browser; if boards still vanish, keep them drawn (faded) with the selection outline.
- Conflicts: none
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): no fix found after 0b8fc21; the 3D view fades rather than hides boards (src/viewer/Viewer3D.tsx:1471-1477). Needs a browser run to tell whether it still happens.
- Note: Re-checked 2026-11-05 on main c4a15bd (code read, no browser): boards now fade (Viewer3D isFaded, opacity 0.28) rather than hide; no fix commit found. Needs a browser check to close.

### G-180: Lock parameters other than size

- Status: Done (ADR-171)
- Origin: ADR-122 (found while building)
- Missing: Lock size covers width, height and depth only; boards, construction and insides of a size-locked piece stay editable (the research's locked parameters, G-081, beyond size)
- Request: Accept default
- Questions: Should other parameters (boards, construction, insides) be lockable too, and one by one or together?
- Suggested pick: Leave as is until asked (the user's pick was a separate Lock size)

### G-181: Move/Section toggle sometimes ignores the first tap after a touch drag or while the 3D view settles

- Status: Done (ADR-201)
- Origin: ADR-122 (found while checking)
- Missing: In the production-build find-it run, Move and Section sometimes stayed off after one tap: right after a touch drag on a phone, or while the 3D view was settling after the look changed; the script now taps again until the toggle reads pressed
- Request: Push, merge
- Questions: Trace and fix the dropped tap, or keep the retry in the find-it script?
- Suggested pick: Trace and fix (estimate +10 % work)
- Work: Medium
- Impact: Medium
- Necessity: Medium
- Issue: Move and Section toggles in 3D sometimes ignore the first tap after a touch drag or re-render.
- Fix: Trace the dropped tap in the 3D toolbar and fix it; then drop the retry from the find-it script.
- Conflicts: none

### G-190: Versions of a deleted project

- Status: Done (ADR-203)
- Origin: ADR-123 (found while building)
- Missing: Deleting a project leaves its kept versions on the device; nothing lists or removes them (G-156: nothing removes versions without the user)
- Request: Accept default, /batch all ready (G-156: keep every version until the user deletes it)
- Questions: When a project is deleted, ask whether to delete its versions too, keep them silently, or list orphaned versions somewhere to restore or delete?
- Suggested pick: Ask on delete, defaulting to keep (closest to G-156: nothing removed without the user's decision)
- Work: Low-medium
- Impact: Low-medium
- Necessity: Medium
- Issue: Deleting a project leaves its kept versions on the device, unlisted and impossible to remove or restore.
- Fix: On project delete, ask whether to delete its versions too, defaulting to keep them.
- Conflicts: none

### G-200: Project-wide settings and the size lock

- Status: Done (ADR-122)
- Origin: ADR-124 (found while building)
- Missing: Project settings and Replace do not check ADR-122's size lock: ADR-122 is not on main when ADR-124 is built
- Request: Accept default, /batch all ready
- Questions: When both are merged: should a size-locked piece refuse project settings that change its size (plinth height) and Replace?
- Suggested pick: Refuse and name the piece, as ADR-122 says for Fill-a-wall, Replace and linked edits

### G-201: Pictures and 3D models in design codes

- Status: Done (N438)
- Note: 2026-11-27 (N438, user 2026-11-27 "Also do the medium work", suggested pick "Document-only"): codes stay document-only. The Code dialog's info tip already says "Pictures and 3D models stay on this device; a project file carries them." (`src/ui/ShareCode.tsx:54-58`, Russian entry `packages/i18n/src/ru/account.ts:142-143`); docs/architecture.md now explains it; `tests/share-code.test.ts` proves a picture travels only as its id reference.
- Origin: ADR-124 (scope)
- Missing: A design code carries the document only; board pictures and display-only 3D models stay on this device (a project file carries them)
- Request: Accept default, /batch all ready
- Questions: Should codes also carry pictures and 3D models (much longer codes), or stay document-only?
- Suggested pick: Document-only (codes stay short enough to paste; the project file carries the rest)
- Work: Medium
- Impact: Low
- Necessity: Low
- Issue: Design codes carry only the document; board pictures and 3D models stay on the device.
- Fix: Keep codes document-only; the project file carries pictures and models.
- Conflicts: none

### G-202: Replace and the outer size

- Status: Done (2026-12-09: built on main as N412, commits 2bee082c and e088ef64; overlap test added in tests/replace.test.ts, 18/18 pass; row N524)
- Origin: ADR-124 (found while building)
- Missing: Replace never carries the piece's own outer width, height or depth; this narrows the accepted G-160 pick 'every changed setting'
- Request: Accept default, /batch all ready
- Questions: Carry size too (neighbours may then overlap; those become diagnostics), or keep the catalog item's size?
- Suggested pick: Carry size too (closest to the pick; estimate +10 % work, +15 % of value)
- Work: Low-medium
- Impact: Low-medium
- Necessity: Low-medium
- Issue: Replace never carries the piece's own outer width, height or depth to the new item.
- Fix: Carry the piece's own size on Replace too; resulting overlaps show as diagnostics.
- Conflicts: ADR-124: Decision says outer sizes are the new item's and listed as not kept.

### G-203: Wizard and template pieces and the project settings

- Status: Done (ADR-170)
- Origin: ADR-124 (found while building)
- Missing: Pieces inserted from a project template (insertTemplate) do not take the project settings; pieces from the wizard's "Add to project" already do (they go through addPiece, designStore.ts:779).
- Request: Accept default, /batch all ready
- Questions: Should they take the project settings like Add a piece?
- Suggested pick: They take them, like Add a piece (estimate +5 % work)
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.

### G-210: Project templates drop run handles and sinks

- Status: Done (ADR-204)
- Origin: ADR-125 (found while building)
- Missing: Saving a project as a project template (ADR-060) keeps neither its run handles nor its sinks; a project made from it has none
- Request: Accept default, /batch all ready (ADR-125: run sinks and handles)
- Questions: Should project templates keep run handles and sinks (with the piece ids remapped)?
- Suggested pick: Keep them, remapped like run-part keys (closest to a reusable kitchen layout)
- Work: Medium
- Impact: Medium
- Necessity: Medium
- Issue: Project templates drop run handles and sinks, so projects made from them have none.
- Fix: Save run handles and sinks in project templates, remapping piece ids like run-part keys.
- Conflicts: none

### G-211: Run handles not shown inside the piece editor

- Status: Done (ADR-203)
- Origin: ADR-125 (found while building)
- Missing: Opening one piece of a handled run shows and edits its own handles; the run's handle shows only in the project views, cut list and hardware
- Request: Accept default, /batch all ready (ADR-125: run sinks and handles)
- Questions: Should the piece editor show the run's handle (read-only) with a note that the run sets it?
- Suggested pick: Show it read-only with 'Set by Handles for this run' (no change to the piece's own design)
- Work: Low-medium
- Impact: Low-medium
- Necessity: Medium
- Issue: The piece editor shows the piece's own handles, not the run handle that actually applies.
- Fix: Show the run's handle read-only in the piece editor with 'Set by Handles for this run'.
- Conflicts: none

### G-212: Sink cut-out not drawn

- Status: Done (ADR-205)
- Origin: ADR-125 (found while building)
- Missing: The sink cut-out is a cut-list note, a shopping line and checks; it is not drawn on the plan, the front view or in 3D (worktop cut-outs were already not drawn)
- Request: Accept default, /batch all ready (ADR-125: run sinks and handles)
- Questions: Draw the cut-out outline on the plan and in 3D?
- Suggested pick: Outline on the plan only (where the worktop is drawn from above)
- Work: Low-medium
- Impact: Low-medium
- Necessity: Low-medium
- Issue: The sink cut-out is only a cut-list note and checks; it is not drawn anywhere.
- Fix: Draw the sink cut-out outline on the worktop in the 2D plan.
- Conflicts: none

### G-213: Paid backend allowed

- Status: Done (ADR-126)
- Origin: ADR-126, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on whether the online features may use a paid plan; ADR-002 says the owner wants no paid dependency.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: Free tier only, or a paid plan up to a monthly amount you set?
- Suggested pick: Free tier only until a limit is reached, then you decide (keeps ADR-002's no-paid-dependency wish; estimate effort +0 %; risk: free-tier pauses and limits, unverified)
- Note: Answered by the user 2026-10-28: Free tier only.

### G-214: Who can create an account

- Status: Done (ADR-126)
- Origin: ADR-126, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on who may sign up.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: Only you (allow-list of emails), people you invite, or anyone (public sign-up)?
- Suggested pick: Anyone (closest to “user accounts” and share links; estimate effort +15 % for abuse limits and GDPR work, value +30 % over owner-only)
- Note: Answered by the user 2026-10-28: Anyone (public sign-up).

### G-215: How online code is loaded

- Status: Done (ADR-126)
- Origin: ADR-126, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on whether the online client code is in the main bundle.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: Load the online client in a lazy chunk only after the user opts in, or ship it in the main bundle?
- Suggested pick: Lazy chunk after opt-in (closest to an offline core; estimate effort +5 %)
- Note: Answered by the user 2026-10-28: Lazy chunk after opt-in.

### G-216: Opening a share link asks first

- Status: Done (ADR-126)
- Origin: ADR-126, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on whether opening a share link contacts the server at once.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: Fetch the shared item as soon as the link opens, or ask “Load this shared item from the server?” first?
- Suggested pick: Ask first, like ADR-124's #open= links (estimate effort +2 %)
- Note: Answered by the user 2026-10-28: Load at once (no ask).

### G-217: Backend vendor not chosen

- Status: Done (ADR-127)
- Origin: ADR-127, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No backend, auth provider or database is chosen.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: Supabase, Cloudflare D1 with a Worker (plus an auth provider), Turso or Neon (plus an auth provider), Firebase, or self-hosted PocketBase / Appwrite?
- Suggested pick: Supabase: the only candidate in the earlier research that offers Google sign-in, email/password with reset and a database in one service, i.e. items 3, 4 and 5 (estimate: least extra work among candidates covering all six items; risk: free projects pause after 1 week idle, unverified)
- Note: Answered by the user 2026-10-28: Supabase.

### G-218: Data region

- Status: Done (ADR-127)
- Origin: ADR-127, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No data region chosen.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: An EU region, or any region the vendor offers?
- Suggested pick: An EU region (users in Romania, GDPR; estimate effort +0 %)
- Note: Answered by the user 2026-10-28: EU region.

### G-219: Owner of the backend account and keys

- Status: Done (ADR-127)
- Origin: ADR-127, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No owner of the vendor account, billing and keys.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: Your personal account, or a company account?
- Suggested pick: Your own account, keys held by you (closest to a single-owner app); only you can answer
- Note: Answered by the user 2026-10-28: My personal account.

### G-220: Vendor facts unverified

- Status: Done (ADR-127)
- Origin: ADR-127, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: Free-tier quotas, idle pauses, prices, licences and telemetry of every candidate are unknown or come from unverified secondary research (2026-10-27/28).
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: Verify each fact on the vendor's own pages, with URL and date, before choosing?
- Suggested pick: Yes, recorded in ADR-127 before approval (estimate effort +5 %)
- Note: Answered by the user 2026-10-28: Yes, verify vendor facts.

### G-221: Which records go to the account

- Status: Done (ADR-128)
- Origin: ADR-128, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on which saved data is stored in the account.
- Request: “New adr for save user templates and created pieces in db”
- Questions: Library pieces and your templates only (your words), plus the board pictures they use, or also projects, project templates, prices, decors and 3D models? Does “created pieces” include pieces inside projects?
- Suggested pick: Pieces and templates plus the pictures they use (a piece without its pictures opens with plain colours; estimate effort +15 %, value +20 %)
- Note: Answered by the user 2026-10-28: Pieces, templates + pictures; created pieces = library pieces only (not pieces inside projects).

### G-222: Where the local-to-account link is kept

- Status: Done (ADR-128)
- Origin: ADR-128, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on where a local row records its account copy.
- Request: “New adr for save user templates and created pieces in db”
- Questions: A separate Dexie table (next free version, documents unchanged), or a field in the design document (schemaVersion 4)?
- Suggested pick: Separate table: the link is per device and per account and must not travel in exported files or design codes (estimate effort +0 %)
- Note: Answered by the user 2026-10-28: Separate table.

### G-223: Per-account limits

- Status: Done (ADR-128)
- Origin: ADR-128, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No caps on the number or size of account records.
- Request: “New adr for save user templates and created pieces in db”
- Questions: Which per-account count and size caps?
- Suggested pick: validateDesign's caps per document plus a total size cap set once the vendor's free quota is known (unknown today)
- Note: Answered by the user 2026-10-28: Design caps + total cap.

### G-224: Designs saved before sign-in

- Status: Done (ADR-129)
- Origin: ADR-129, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on what happens to local designs at the first sign-in.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: Ask once (Upload all / Choose / Not now), upload everything silently, or upload nothing?
- Suggested pick: Ask once; nothing moves without your decision (estimate effort +5 %)
- Note: Answered by the user 2026-10-28: Upload all silently.

### G-225: Edits while offline and signed in

- Status: Done (ADR-129)
- Origin: ADR-129, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No offline policy for account items.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: Save locally and send later, or block editing account items while offline?
- Suggested pick: Save locally and send later (closest to offline-first; estimate effort +20 %)
- Note: Answered by the user 2026-10-28: Save locally, upload later.

### G-226: Same item changed on two devices

- Status: Done (ADR-129)
- Origin: ADR-129, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No conflict policy between devices.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: Keep both (the second saved as a copy named after its device), last save wins, or ask with a compare?
- Suggested pick: Keep both: never loses work; last save wins would rewrite a saved design without your decision (estimate effort +10 %)
- Note: Answered by the user 2026-10-28: Keep both.

### G-227: Signing out on a shared device

- Status: Done (ADR-129)
- Origin: ADR-129, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on local copies after sign-out.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: Keep the local copies, offer to remove them (with confirmation), or remove them automatically?
- Suggested pick: Offer to remove, default keep (estimate effort +3 %)
- Note: Answered by the user 2026-10-28: Offer to remove, default keep.

### G-228: Deleting an item that is in the account

- Status: Done (ADR-129)
- Origin: ADR-129, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on how a delete reaches other devices.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: Delete everywhere at once, move to an account Trash kept for N days (you pick N), or delete only on this device?
- Suggested pick: Account Trash; N is your choice (estimate effort +10 %)
- Note: Answered by the user 2026-10-28: Account Trash, 7 days.

### G-229: Data controller and contact

- Status: Done (ADR-130)
- Origin: ADR-130, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: The privacy notice has no controller name or contact.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: Who is named as controller (you as a person, or a company) and which contact email?
- Suggested pick: The person or company that owns the backend account (ADR-127); only you can answer
- Note: Answered by the user 2026-10-28: Controller: the user as a person; contact Beliserii@gmail.com.

### G-230: Consent for sign-in storage

- Status: Done (ADR-130)
- Origin: ADR-130, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on a consent banner for the session stored on the device.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: A consent banner, or a line at sign-in explaining the strictly necessary session storage?
- Suggested pick: A line at sign-in, no banner (engineering guidance, not legal advice; to be checked)
- Note: Answered by the user 2026-10-28: Line at sign-in, no banner.

### G-231: Privacy notice language

- Status: Done (ADR-130)
- Origin: ADR-130, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No language chosen for the privacy notice.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: Romanian, English or both?
- Suggested pick: Both: the app UI is English (ADR-020) and users are in Romania (estimate effort +5 %)
- Note: Answered by the user 2026-10-28: English.

### G-232: Retention after account deletion

- Status: Done (ADR-130)
- Origin: ADR-130, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No retention period; the vendor's backup period is unknown.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: Delete at once (vendor backups age out), or keep N days so a deletion can be undone?
- Suggested pick: Delete at once and state the vendor's backup period once known
- Note: Answered by the user 2026-10-28: Delete at once.

### G-233: Privacy notice not reviewed by a lawyer

- Status: Done (ADR-130)
- Origin: ADR-130, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: Nobody with legal training has reviewed the notice or the GDPR approach.
- Request: Task 2026-10-28: “takes Furniture Builder from device-only storage to user accounts, with templates and pieces saved in a database and shareable”
- Questions: Have the notice reviewed before public sign-up opens?
- Suggested pick: Yes, before public sign-up
- Note: Answered by the user 2026-10-28: No legal review.

### G-234: Where the sign-in session is kept

- Status: Done (ADR-131)
- Origin: ADR-131, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on session storage.
- Request: “New adr for login using that persistent storage”
- Questions: IndexedDB or localStorage on the device (survives restarts and offline starts), memory only (sign in on every visit), or an httpOnly cookie (needs a server on the same site; GitHub Pages cannot set one)?
- Suggested pick: Device storage, protected by a strict CSP (closest to “login using that persistent storage”; estimate effort +0 %)
- Note: Answered by the user 2026-10-28: On the device.

### G-235: Rate-limit values

- Status: Done (ADR-131)
- Origin: ADR-131, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No rate-limit numbers for sign-in, share-link creation and share-link opening.
- Request: “New adr share link to templates/pieces”
- Questions: Which limits per account and per address?
- Suggested pick: Vendor defaults for sign-in; own share-link limits set once the vendor is known (values unknown today)
- Note: Answered by the user 2026-10-28: Vendor defaults first.

### G-236: Who can open a share link

- Status: Done (ADR-132)
- Origin: ADR-132, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No access model for share links.
- Request: “New adr share link to templates/pieces”
- Questions: Anyone with the link (unlisted), signed-in users only, named people, or a public gallery?
- Suggested pick: Anyone with the link (closest to “share link”; estimate effort +0 %)
- Note: Answered by the user 2026-10-28: Anyone with the link.

### G-237: Share-link expiry and revoking

- Status: Done (ADR-132)
- Origin: ADR-132, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on expiry or revoking.
- Request: “New adr share link to templates/pieces”
- Questions: No expiry, an expiry the owner sets, or a fixed expiry? Can the owner stop a link?
- Suggested pick: No expiry by default; the owner can stop a link (estimate effort +5 %)
- Note: Answered by the user 2026-10-28: No expiry, owner can stop.

### G-238: What a share link shows

- Status: Done (ADR-132)
- Origin: ADR-132, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on snapshot or latest version.
- Request: “New adr share link to templates/pieces”
- Questions: The item as it was when shared, or always its latest saved version?
- Suggested pick: Latest saved version: the link points at the item in the database (estimate effort +5 %)
- Note: Answered by the user 2026-10-28: Latest saved version.

### G-239: When to ask the browser to keep data

- Status: Done (ADR-133)
- Origin: ADR-133, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on when navigator.storage.persist() is called.
- Request: “new ADR for persistent storage and folder backup”
- Questions: At the first save automatically, or only from a button in Settings?
- Suggested pick: At the first save, with the state shown in Settings (closest to “persistent storage”; estimate effort +2 %)
- Note: Answered by the user 2026-10-28: At the first save.

### G-240: What a backup holds

- Status: Done (ADR-133)
- Origin: ADR-133, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on backup contents.
- Request: “new ADR for persistent storage and folder backup”
- Questions: Everything you made (all saved tables: pieces, projects, templates, pictures, 3D models, decors, prices, versions), or pieces, projects and templates only?
- Suggested pick: Everything (estimate effort +10 %, value +25 %)
- Note: Answered by the user 2026-10-28: Everything.

### G-241: Backup layout

- Status: Done (ADR-133)
- Origin: ADR-133, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No backup layout chosen.
- Request: “new ADR for persistent storage and folder backup”
- Questions: One importable file per item in subfolders, or one .zip?
- Suggested pick: One file per item, readable and copyable (closest to “folder backup”; estimate effort +5 %)
- Note: Answered by the user 2026-10-28: One file per item.

### G-242: When backups run

- Status: Done (ADR-133)
- Origin: ADR-133, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No backup trigger chosen.
- Request: “new ADR for persistent storage and folder backup”
- Questions: Manual Back up now, automatic after changes while the app is open, or both?
- Suggested pick: Both (estimate effort +15 %)
- Note: Answered by the user 2026-10-28: Both.

### G-243: Browsers without folder access

- Status: Done (ADR-133)
- Origin: ADR-133, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: Folder access (showDirectoryPicker) is missing on some browsers, e.g. iPhone Safari and Firefox (to verify on MDN when building).
- Request: “new ADR for persistent storage and folder backup”
- Questions: Download a .zip backup there, or offer nothing?
- Suggested pick: A .zip download with the same layout (ADR-121 zip; estimate effort +5 %)
- Note: Answered by the user 2026-10-28: .zip download.

### G-244: Restoring a backup

- Status: Done (ADR-133)
- Origin: ADR-133, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No restore rule.
- Request: “new ADR for persistent storage and folder backup”
- Questions: Restore as new copies (new ids, ADR-011), or by id replacing existing rows?
- Suggested pick: New copies, skipping items identical to one already saved; replacing would rewrite saved designs
- Note: Answered by the user 2026-10-28: New copies.

### G-245: What 'login using that persistent storage' means

- Status: Done (ADR-134)
- Origin: ADR-134, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: Item 2 has two readings and no Decision for that part.
- Request: “New adr for login using that persistent storage”
- Questions: (A) a local profile or lock on this device with no server, or (B) the account sign-in of ADR-135/136 kept in persistent storage so it survives restarts and offline starts?
- Suggested pick: B: items 3 and 4 are logins to an account (estimate: B +10 % on top of ADR-131; A +25 % as a separate feature, and a real lock needs encryption)
- Note: Answered by the user 2026-10-28: B: account session kept on the device.

### G-246: Reading A: lock or profiles

- Status: Done (ADR-134)
- Origin: ADR-134, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: If reading A is chosen, its form is open.
- Request: “New adr for login using that persistent storage”
- Questions: A PIN/passphrase lock (needs the saved data encrypted to protect anything), or several local profiles each with its own designs?
- Suggested pick: Only if A is chosen: a passphrase lock with encrypted storage (closest to “login”)
- Note: Answered by the user 2026-10-28: Not applicable (reading B chosen).

### G-247: Google sign-in: redirect or popup

- Status: Done (ADR-135)
- Origin: ADR-135, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No sign-in flow chosen.
- Request: “New adr for gmail login”
- Questions: Full-page redirect or popup?
- Suggested pick: Redirect: works in the installed app and on phones that block popups (estimate effort +0 %)
- Note: Answered by the user 2026-10-28: Full-page redirect.

### G-248: Google OAuth client and consent screen

- Status: Done (ADR-135)
- Origin: ADR-135, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No Google Cloud OAuth client or consent screen exists; Google's verification requirements are unknown.
- Request: “New adr for gmail login”
- Questions: Who registers the OAuth client and consent screen (app name, privacy notice link)?
- Suggested pick: You, under the account of ADR-127
- Note: Answered by the user 2026-10-28: The user, under the same personal account.

### G-249: Same email by Google and by password

- Status: Done (ADR-135)
- Origin: ADR-135, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No rule for one email used with both sign-in methods.
- Request: “New adr for gmail login”
- Questions: Link them when the email is verified, keep separate accounts, or ask?
- Suggested pick: Link when verified (estimate effort +0-5 %)
- Note: Answered by the user 2026-10-28: Link when verified, then revised with G-254: no linking; Google and password logins with one email stay separate.

### G-250: Email provider for reset emails

- Status: Done (ADR-136)
- Origin: ADR-136, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: Forgot/reset password and email verification need an email sender; none is chosen.
- Request: “New adr for ui login (including gmail)/logout/forgot password/reset password”
- Questions: The backend's built-in email (limits unknown), or your own sender through SMTP (e.g. Brevo, Resend, Amazon SES; facts unknown)?
- Suggested pick: Your own sender set in the backend, after checking its free limits (reset mail must arrive; estimate effort +10 %)
- Note: Answered by the user 2026-10-28: Supabase built-in email.

### G-251: Where Account sits

- Status: Done (ADR-136)
- Origin: ADR-136, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No place chosen for the Account entry.
- Request: “New adr for ui login (including gmail)/logout/forgot password/reset password”
- Questions: An Account icon button in the top bar, an item in the ⋯ menu, or Settings?
- Suggested pick: Top bar icon button, visible at 390 and 1280 px (estimate effort +3 %)
- Note: Answered by the user 2026-10-28: Top bar icon.

### G-252: Create account screen

- Status: Done (ADR-136)
- Origin: ADR-136, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: Item 4 names login, logout, forgot and reset, not sign-up.
- Request: “New adr for ui login (including gmail)/logout/forgot password/reset password”
- Questions: Include Create account with email and password, or allow new accounts only through Google?
- Suggested pick: Include it: forgot and reset password imply email accounts (estimate effort +10 %)
- Note: Answered by the user 2026-10-28: Yes, Create account.

### G-253: Password rules

- Status: Done (ADR-136)
- Origin: ADR-136, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No password rule chosen.
- Request: “New adr for ui login (including gmail)/logout/forgot password/reset password”
- Questions: The provider's default, or a minimum length you set?
- Suggested pick: The provider's default, shown under the field
- Note: Answered by the user 2026-10-28: Supabase default.

### G-254: Email verification

- Status: Done (ADR-136)
- Origin: ADR-136, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on verifying the email before the first sign-in.
- Request: “New adr for ui login (including gmail)/logout/forgot password/reset password”
- Questions: Require verification, or not?
- Suggested pick: Require it (stops sign-ups with someone else's email; estimate effort +5 %)
- Note: Answered by the user 2026-10-28: No email verification.

### G-255: Automatic or per item

- Status: Done (ADR-137)
- Origin: ADR-137, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on how items reach the account.
- Request: “New adr for save user templates and created pieces in db”
- Questions: While signed in, every saved piece and template goes to the account automatically, or only those marked Save to account?
- Suggested pick: Automatic, with Keep on this device only per item (closest to “save ... in db”; estimate effort +10 %)
- Note: Answered by the user 2026-10-28: Automatic, with Keep on this device only.

### G-256: Edited shipped templates

- Status: Done (ADR-137)
- Origin: ADR-137, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on local templates that shadow shipped ones (ADR-034).
- Request: “New adr for save user templates and created pieces in db”
- Questions: Save your edits of shipped templates to the account too?
- Suggested pick: Yes: they are your templates (estimate effort +2 %)
- Note: Answered by the user 2026-10-28: Yes.

### G-257: Share links beside design codes

- Status: Done (ADR-138)
- Origin: ADR-138, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No decision on Copy code (ADR-124) once share links exist.
- Request: “New adr share link to templates/pieces”
- Questions: Keep Copy code beside Share link, or replace it?
- Suggested pick: Keep both: codes work offline and without an account (estimate effort +0 %)
- Note: Answered by the user 2026-10-28: Keep both.

### G-258: Share-link form

- Status: Done (ADR-138)
- Origin: ADR-138, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No link form chosen.
- Request: “New adr share link to templates/pieces”
- Questions: A fragment link …/furniture-builder/#share=<id> (never sent to GitHub Pages), or a path …/s/<id> (needs a 404.html redirect on Pages)?
- Suggested pick: Fragment (estimate effort +0 %)
- Note: Answered by the user 2026-10-28: #share=<id>.

### G-259: List of your shared links

- Status: Done (ADR-138)
- Origin: ADR-138, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No overview of shared links.
- Request: “New adr share link to templates/pieces”
- Questions: A Shared links list in Account with Stop sharing, or only per item?
- Suggested pick: Per item plus the list (estimate effort +10 %)
- Note: Answered by the user 2026-10-28: Per item + list.

### G-260: Where sync status shows

- Status: Done (ADR-139)
- Origin: ADR-139, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: Proposed by Claude, not requested.
- Request: Task 2026-10-28: “propose further architecture and UX ADRs” (proposed by Claude, not requested)
- Questions: Beside the save status in the top bar, as a badge per item in lists, or both?
- Suggested pick: Both (estimate effort +10 %)
- Note: Answered by the user 2026-10-28: Both.

### G-261: When the device-only banner shows

- Status: Done (ADR-140)
- Origin: ADR-140, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: Proposed by Claude, not requested.
- Request: Task 2026-10-28: “propose further architecture and UX ADRs” (proposed by Claude, not requested)
- Questions: Always while nothing is backed up or in an account (dismissible for N days you choose), or once only?
- Suggested pick: Dismissible, back after N days you choose
- Note: Answered by the user 2026-10-28: Dismissible, back after 7 days.

### G-262: Backup reminder interval

- Status: Done (ADR-141)
- Origin: ADR-141, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: Proposed by Claude, not requested.
- Request: Task 2026-10-28: “propose further architecture and UX ADRs” (proposed by Claude, not requested)
- Questions: A fixed interval, or a Settings choice (including Off) starting at a value you pick?
- Suggested pick: A Settings choice; the starting value is yours
- Note: Answered by the user 2026-10-28: Settings choice with Off, starting at 30 days.

### G-263: Several accounts on one device

- Status: Done (ADR-142)
- Origin: ADR-142, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: Proposed by Claude, not requested.
- Request: Task 2026-10-28: “propose further architecture and UX ADRs” (proposed by Claude, not requested)
- Questions: Several accounts with separate account copies, or one account at a time?
- Suggested pick: Several, each with its own account copies; device-only items stay visible to all (estimate effort +20 %)
- Note: Answered by the user 2026-10-28: Several accounts.

### G-264: What the shared-item preview shows

- Status: Done (ADR-143)
- Origin: ADR-143, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: Proposed by Claude, not requested.
- Request: Task 2026-10-28: “propose further architecture and UX ADRs” (proposed by Claude, not requested)
- Questions: Name, front view and part count; plus 3D; or plus the full cut list?
- Suggested pick: Name, front view and part count, then Open a copy (estimate effort +0 %)
- Note: Answered by the user 2026-10-28: Name, front view, parts, plus 3D.

### G-265: 2D label for Front too

- Status: Done (ADR-144)
- Origin: ADR-144, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: The piece editor labels the drawing Front, not Plan; the request names only Plan.
- Request: User 2026-10-28: "ADR to have the views container same in compose and build and preview. Same 2D(rename it to 2D from Plan), 3D and both toggle"
- Questions: Rename Front to 2D too, or only Plan?
- Suggested pick: Both become 2D: one label in every container (closest to 'same'; estimate effort +2 %)

### G-266: View kept across modes

- Status: Done (ADR-144)
- Origin: ADR-144, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: Today changing mode resets the view to that mode's default (ADR-081).
- Request: User 2026-10-28: "ADR to have the views container same in compose and build and preview. Same 2D(rename it to 2D from Plan), 3D and both toggle"
- Questions: Keep one chosen view across Compose and Build & Preview, or keep a separate default per mode?
- Suggested pick: One chosen view kept across modes (closest to 'same'; estimate effort +3 %)

### G-267: View switch in phone Compose

- Status: Done (ADR-144)
- Origin: ADR-144, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: On a phone Compose has no View switch and never mounts 3D (ADR-079, ADR-081).
- Request: User 2026-10-28: "ADR to have the views container same in compose and build and preview. Same 2D(rename it to 2D from Plan), 3D and both toggle"
- Questions: Show 2D, 3D and Both in phone Compose too (the 3D canvas then mounts there when chosen), or keep phone Compose 2D only?
- Suggested pick: Show them in phone Compose too (closest to 'same'; estimate effort +10 %, risk: 3D on a phone while composing is slower)

### G-268: One default view

- Status: Done (ADR-144)
- Origin: ADR-144, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: No single default view for both modes.
- Request: User 2026-10-28: "ADR to have the views container same in compose and build and preview. Same 2D(rename it to 2D from Plan), 3D and both toggle"
- Questions: Default view for both modes: 2D below 1500 px and Both from 1500 px; 3D below 1500 px; or Both everywhere?
- Suggested pick: 2D below 1500 px and Both from 1500 px (keeps the editing drawing first, ADR-014; estimate effort +0 %)

### G-269: Phone view tools in both modes

- Status: Done (ADR-144)
- Origin: ADR-144, 2026-10-28; open question in the ADR (Claude wrote the ADR, nothing chosen)
- Missing: On a phone the view tools sit behind an Options button only in Build & Preview.
- Request: User 2026-10-28: "ADR to have the views container same in compose and build and preview. Same 2D(rename it to 2D from Plan), 3D and both toggle"
- Questions: Use the Options button on a phone in both modes, or inline tools in both? Answer 2026-10-28: "in options all except Fronts, Select, Move, Turn 90 both of them"
- Suggested pick: The Options button in both modes on a phone (keeps the stage height; estimate effort +2 %)

### G-270: Front-view wall background: which wall and area

- Status: Done (ADR-145)
- Origin: ADR-145 (open question)
- Missing: Front view: which wall's background is drawn behind a piece, and over what area
- Request: Set wall background; answers 2026-10-28: colour or picture, 3D view and front view, per wall, toggle solid/see-through
- Questions: Use the wall the piece's back stands against (back on the wall line, same tolerance as wall snapping, ADR-070), or let the user pick the wall in the front view? Fill the whole drawing area or only the wall height above the floor?
- Suggested pick: The wall the piece's back stands against; fill from the floor to the room height across the drawing; no background when the piece stands against no wall or the project has no room. Closest to 'the wall behind the piece'.

### G-271: Wall picture tile size

- Status: Done (ADR-145)
- Origin: ADR-145 (open question)
- Missing: Size one copy of a wall picture covers before it repeats
- Request: Set wall background; answers 2026-10-28: colour or picture, 3D view and front view, per wall, toggle solid/see-through
- Questions: Set by the user in mm (width × height), like board pictures (ADR-048)? What starting size?
- Suggested pick: User-set width × height in mm, like ADR-048; the picture starts at its own aspect ratio, 1000 mm wide, and the field says to set the real size (a starting value, not a spec).

### G-272: Wall toggle: saved or per device

- Status: Done (ADR-145)
- Origin: ADR-145 (open question)
- Missing: Where the solid / see-through toggle lives and what it starts as
- Request: Set wall background; answers 2026-10-28: colour or picture, 3D view and front view, per wall, toggle solid/see-through
- Questions: Saved in the project (same on every device and in exports), or a view setting on this device only? Start solid or see-through?
- Suggested pick: A 3D view setting on this device ('Solid walls'), starting see-through as today; the front view always shows the background. Keeps the project document smaller and today's look unchanged.

### G-273: Wall backgrounds outside 3D and front view

- Status: Done (ADR-208)
- Origin: ADR-145 (out of scope)
- Missing: Wall backgrounds on the 2D floor plan, the SVG download, catalog snapshots and cut sheets
- Request: Set wall background; answers 2026-10-28: colour or picture, 3D view and front view, per wall, toggle solid/see-through
- Questions: Show the wall colour on the plan too?
- Suggested pick: Colour strip along each wall on the plan only; the others stay as they are.
- Work: Low-medium
- Impact: Low
- Necessity: Low
- Issue: Wall backgrounds do not show on the 2D plan, SVG download, catalog snapshots or cut sheets.
- Fix: Draw a colour strip along each wall on the plan only; leave other outputs unchanged.
- Conflicts: none

### G-274: Floor background

- Status: Done (ADR-208)
- Origin: ADR-145 (out of scope)
- Missing: Floor colour or picture
- Request: Set wall background; answers 2026-10-28: colour or picture, 3D view and front view, per wall, toggle solid/see-through
- Questions: Set the floor like the walls?
- Suggested pick: Same picker for the floor in a later ADR, reusing this one's code.
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: The floor cannot be given a colour or picture as the walls can.
- Fix: A later ADR adding the same colour/picture picker for the floor, reusing the wall code.
- Conflicts: none

### G-275: Wall background in the single-piece front view

- Status: Done (ADR-208)
- Origin: ADR-145 (found while building)
- Missing: The wall background shows in the project's front view (the whole room seen from the front); the front view of a single piece, opened from the project, shows no wall behind it
- Request: Set wall background adr; answers 2026-10-28: 3D view and front view
- Questions: Show the wall the piece stands against behind it in the single-piece front view too?
- Suggested pick: Yes: the same floor-to-room-height fill behind the piece when it is opened from a project with a room (estimate: effort +10%, value +10%)
- Work: Low-medium
- Impact: Low-medium
- Necessity: Low-medium
- Issue: A single piece opened from a project shows no wall background behind it in its front view.
- Fix: Fill the wall finish floor-to-room-height behind the piece when opened from a project with a room.
- Conflicts: none

### G-279: No Trash list to restore from

- Status: Done (2026-12-09: user pick; Account › Trash lists deleted items with days left and Restore, row N530; against the fake backend only, a live Supabase check waits on G-277)
- Origin: ADR-129, 2026-10-28; found while building (Claude)
- Missing: Deleted account items go to the Trash for 7 days on the server, but the app has no Trash list to restore them from.
- Request: Answer G-228: “Account Trash”, 7 days
- Questions: Add a Trash list in Account with Restore?
- Suggested pick: Yes, in Account (estimate effort +10 %)
- Work: Medium
- Impact: Medium
- Necessity: Medium
- Issue: Deleted account items sit in a 7-day server Trash but the app offers no way to restore them.
- Fix: Add a Trash list with Restore in the Account screen.
- Conflicts: none

### G-282: Restored copies lose version and template links

- Status: Done (2026-12-09: already built as N413, user pick 2026-11-27 "Keep the old id when it is free"; `planRestore` in `src/core/backup.ts`; `tests/backup.test.ts` 21/21 run 2026-12-09; the ledger entry was left Open)
- Origin: ADR-133, 2026-10-28; found while building (Claude)
- Missing: Restore gives every restored piece, project and template a new id (G-244), so kept project versions and template links in the backup point at the old ids and stay apart from the restored copies.
- Request: Answer G-244: “New copies (Recommended)”
- Questions: Keep new ids always, or keep the old id when nothing on this device uses it?
- Suggested pick: Keep the old id when it is free (closer to a full restore; estimate effort +3 %)
- Work: Low-medium
- Impact: Low-medium
- Necessity: Low-medium
- Issue: Restored items get new ids, so backed-up versions and template links no longer point at them.
- Fix: On restore, keep the item's old id when nothing on this device already uses it.
- Conflicts: ADR-133: restore makes new copies with new ids, per user answer G-244.

### G-283: Where the four straighten corners are placed

- Status: Done (ADR-146)
- Origin: ADR-146 (open question)
- Missing: Where the user marks the wall's corners in an angled photo
- Request: User 2026-10-29: "add an ADR to be able to stretch or shift the 3D background across the wall, also the perspective part, so I can wrap it correctly."; answers: straighten an angled photo, fill one wall exactly, drag on the wall in 3D
- Questions: A: a Straighten dialog over the whole photo, four handles dragged onto the wall's corners in the photo; B: in 3D, each corner of the picture dragged freely on the wall
- Suggested pick: A — it is what the user picked (handles onto the wall's corners in the photo); the whole photo stays visible, also the parts beyond the wall. B is ~+20 % work (estimate) for no more of the request

### G-284: What happens to the repeating picture

- Status: Done (ADR-146)
- Origin: ADR-146 (open question)
- Missing: Whether a wall picture still repeats (ADR-145) once it can fill the wall
- Request: User 2026-10-29: "add an ADR to be able to stretch or shift the 3D background across the wall, also the perspective part, so I can wrap it correctly."; answers: straighten an angled photo, fill one wall exactly, drag on the wall in 3D
- Questions: A: a Repeat / Fill wall choice, a new picture starts as Repeat (today); B: a new picture starts as Fill wall, Repeat kept; C: drop Repeat, every picture fills its rectangle once
- Suggested pick: B — fill one wall exactly is what the user asked; tiles (ADR-145) keep working. A and C: no extra work

### G-285: Front view follows the fitted picture

- Status: Done (ADR-146)
- Origin: ADR-146 (open question)
- Missing: Whether the project front view (ADR-145) draws the shifted, stretched, straightened picture
- Request: User 2026-10-29: "add an ADR to be able to stretch or shift the 3D background across the wall, also the perspective part, so I can wrap it correctly."; answers: straighten an angled photo, fill one wall exactly, drag on the wall in 3D
- Questions: A: yes, the same rectangle and straightening; B: no, the front view keeps repeating tiles
- Suggested pick: A — the user asked for the front view background in ADR-145, and a fitted wall looks wrong if the front view differs; ~+15 % work (estimate), +20 % of value (estimate)

### G-286: Snapping and proportions while dragging

- Status: Done (ADR-146)
- Origin: ADR-146 (open question)
- Missing: How a dragged picture edge snaps, and whether stretching keeps the picture's proportions
- Request: User 2026-10-29: "add an ADR to be able to stretch or shift the 3D background across the wall, also the perspective part, so I can wrap it correctly."; answers: straighten an angled photo, fill one wall exactly, drag on the wall in 3D
- Questions: Snap: A: edges snap to the wall ends, floor and ceiling, off with the Snap toggle and Alt (ADR-070); B: no snap. Proportions: C: free stretch, D: kept, E: free, Shift keeps them
- Suggested pick: A + C — fill one wall exactly needs edges that land on the wall ends; stretch means free. ~+10 % work for A (estimate)

### G-290: Group width for pieces not in columns

- Status: Done (obsolete: user decision 2026-11-05, a Width change is refused with the reason, as answered (ADR-148))
- Origin: ADR-148, 2026-10-29; scope (Claude)
- Missing: A group whose pieces overlap in x without sharing the same span (e.g. a wall unit straddling two base units) refuses a Width change.
- Request: add the possibility to set the width, height and depth of grouped items, add the possibility to block group items from being moved separately.
- Questions: Refuse, or scale every position around the left edge (pieces may stop touching by 1 mm)?
- Suggested pick: Scale positions around the left edge, rounding shared edges once (closer to the request; estimate effort +25 %, value +10 %)
- Answer: 2026-10-29 (user) "Refuse (as in ADR)"; ADR-148 refuses with the reason

### G-291: Vertical moves of a grouped piece do not carry the group

- Status: Done (ADR-148)
- Origin: ADR-148, 2026-10-29; scope (Claude)
- Missing: The wall-height drag in 3D, the From floor field and the gap tool move one grouped piece up/down or along alone.
- Request: add the possibility to set the width, height and depth of grouped items, add the possibility to block group items from being moved separately.
- Questions: Should vertical moves and the gap tool also move the whole group?
- Suggested pick: Yes, move the whole group (closer to 'block group items from being moved separately'; estimate effort +20 %)
- Answer: 2026-10-29 (user) "Yes, move group"; built in ADR-148

### G-292: Mirror of one grouped piece alone

- Status: Done (ADR-148)
- Origin: ADR-148, 2026-10-29; scope (Claude)
- Missing: Mirroring a single grouped piece from its own card is not routed to the group.
- Request: add the possibility to set the width, height and depth of grouped items, add the possibility to block group items from being moved separately.
- Questions: Mirror the whole group, or allow a single piece to mirror in place?
- Suggested pick: Mirror the whole group (closer to the request; estimate effort +5 %)
- Answer: 2026-10-29 (user) "Mirror the group"; built in ADR-148

### G-293: Repairs and Mirror the run move a grouped piece alone

- Status: Done (ADR-176)
- Origin: ADR-148, 2026-10-29; scope (Claude)
- Missing: Automatic repairs from the problem banner and Mirror the run can still move one grouped piece without its group.
- Request: add the possibility to set the width, height and depth of grouped items, add the possibility to block group items from being moved separately.
- Questions: Should repairs and Mirror the run also carry or refuse grouped pieces?
- Suggested pick: Carry the whole group, refusing a repair the group cannot follow (closer to the request; estimate effort +10 %)

### G-294: Move to for several selected pieces

- Status: Done (ADR-182)
- Origin: ADR-147, 2026-10-29; out of scope
- Missing: Move to actions move only the selected piece, not a multi-selection
- Request: add a move action for a piece, snap to closest wall, snap to closest ceiling, snap to closest left piece, snap to closest right piece, and any other snaps you think would be appropriate
- Questions: Should Move to move every selected piece as one block?
- Suggested pick: Yes, as one block (closest to how drag moves a selection; estimate +20 % work)

### G-295: Move to for a stacked piece

- Status: Done (ADR-147)
- Origin: ADR-147, 2026-10-29; open question
- Missing: How sideways and ceiling moves work for a piece placed above another
- Request: add a move action for a piece, snap to closest wall, snap to closest ceiling, snap to closest left piece, snap to closest right piece, and any other snaps you think would be appropriate
- Questions: (a) move along its base via offsetX, lift off for ceiling; (b) lift off and move freely; (c) disabled
- Suggested pick: (a), keeps it on its base (estimate +10 % work)
- Answer: User 2026-10-29: "Slide along base" — sideways moves change its offset on the piece below; To ceiling lifts it off.

### G-296: Align top or front: which neighbour

- Status: Done (ADR-147)
- Origin: ADR-147, 2026-10-29; open question
- Missing: Which neighbour Align top and Align front use
- Request: add a move action for a piece, snap to closest wall, snap to closest ceiling, snap to closest left piece, snap to closest right piece, and any other snaps you think would be appropriate
- Questions: (a) separate left and right buttons; (b) the nearer neighbour, left on a tie
- Suggested pick: (a), says exactly which piece (estimate +5 % work)
- Answer: User 2026-10-29: "Left / right buttons" — Align top and Align front each for the left and the right neighbour.

### G-297: Move to for a freely turned piece

- Status: Done (ADR-147)
- Origin: ADR-147, 2026-10-29; open question
- Missing: What Move to does for a piece turned by a free angle (ADR-121)
- Request: add a move action for a piece, snap to closest wall, snap to closest ceiling, snap to closest left piece, snap to closest right piece, and any other snaps you think would be appropriate
- Questions: (a) all actions disabled; (b) vertical actions only
- Suggested pick: (b), keeps ceiling and floor working (estimate +3 % work)
- Answer: User 2026-10-29: "Vertical only" — To ceiling and Down work; the other actions are off, "turned freely".

### G-298: Research data stale after research batches 1-5

- Status: Done (ADR-152)
- Origin: ADR-149 (merged with main 2026-10-29)
- Missing: Research features built by ADR-121..125 (research batches 1-5: on-demand rendering, typed rotation, version history, design codes, sinks and handles, spatial query engine and others) are still listed as not built in the research data
- Request: "Re-validate, remove implemented ones"
- Questions: Re-validate again against ADR-121..125 and delete those features too?
- Suggested pick: Yes, re-check and delete them the same way as ADR-149 (estimate: effort +20% of ADR-149, value: keeps the list to what is left)

### G-299: Part boards find-it test

- Status: Done (PR #132)
- Origin: N152 (PR #132, light acceptance)
- Missing: jsdom find-it test for Settings → Part boards: pick a board for one part, see it in the Parts list, the lost-part warning and Clear
- Request: Ff any piece of the item can have own material changed.
- Questions: Write the jsdom find-it now in PR #132, or wait for 'catch up acceptance'?
- Suggested pick: Write it now in PR #132 (closest to the request: proves the feature is reachable). Estimate +15 % work, +10 % value (evidence, not new behaviour).
- Note: User 2026-10-29: "2 write". Built: `tests/find-it/part-boards.test.tsx` (390 and 1280 px), passes locally.

### G-300: Distribute evenly with grouped pieces

- Status: Done (user 2026-10-29 "fix distribute too"; built in N154)
- Origin: Bug fix 2026-10-29 (align with groups, N154)
- Missing: Distribute evenly still moves each selected piece on its own; when several selected pieces share a group, the group is carried by the first member's offset, so the gaps may not come out equal. Not checked.
- Request: The align is bugged because when I select a piece and I press align left, it moves to the right.
- Questions: Should Distribute evenly treat a group as one block, like Align?
- Suggested pick: Group = one block, the same as the Align answer of 2026-10-29.

### G-302: Lint for untranslated text

- Status: Done (obsolete: user decision 2026-11-05, no lint rule; CLAUDE.md and the type check only)
- Origin: ADR-153 (out of scope)
- Missing: A lint rule that flags English text written outside t()
- Request: add a implementation rule/constraint to also add translation on any text added/modified/deleted
- Questions: Add the hardcoded-string lint?
- Suggested pick: User chose CLAUDE.md + type check only (2026-10-29)

### G-303: Gaps page not translated

- Status: Done (obsolete: user decision 2026-11-05, the Gaps page stays English)
- Origin: ADR-154 (out of scope)
- Missing: The Gaps page (labels and entries) stays English
- Request: add support for Russian language, have it toggle, also translate all the existing content ...
- Questions: Translate the Gaps page?
- Suggested pick: User 2026-10-29: Ignore gaps

### G-304: User-typed names not translated

- Status: Done (obsolete: user decision 2026-11-05, user-typed names are not translated)
- Origin: ADR-155 (out of scope)
- Missing: Names the user typed (pieces, projects, boards) are not translated
- Request: add support for Russian language, have it toggle, also translate all the existing content ...
- Questions: Translate user-typed names?
- Suggested pick: No: they are the user's own text

### G-306: CSV separator per print language

- Status: Done (user 2026-12-12 "Commas for English": the English parts and shopping CSVs use `,` and a decimal point; Romanian and Russian keep `;`, N556; tests/i18n-print, shopping-unit-price, print-board-names pass)
- Origin: ADR-157 (open question)
- Missing: The CSV column separator per print language (semicolon in all three today)
- Request: add support for Russian language ... also translate all the existing content
- Questions: Should the English CSV use commas, as English Excel expects?
- Suggested pick: Ask the user; semicolons stay until answered
- Work: Low
- Impact: Low-medium
- Necessity: Low-medium
- Issue: The parts CSV uses semicolons in every print language, though English Excel expects commas.
- Fix: Ask the user; if yes, use commas for English CSV and keep semicolons otherwise.
- Conflicts: none

### G-307: Plan layer filter (All / Floor / Wall) for stacked pieces

- Status: Done (obsolete: user decision 2026-11-05, the plan keeps no layer filter)
- Origin: ADR-159
- Missing: A layer filter on the plan so taps and box select reach only floor or only wall pieces where they overlap.
- Request: The select is broken, wall and floor items are overlapping, correct select impossible (picked 'Layer filter', then 'Keep plan as is', 2026-10-29)
- Questions: Build a plan layer filter at all, now that the front view, 3D and the piece list select several pieces?
- Suggested pick: None suggested: the user's latest answer keeps the plan as is.

### G-308: Selection box in the front view and the 3D view

- Status: Done (ADR-211)
- Origin: ADR-159
- Missing: Dragging on empty space in the room front view or the 3D view does not draw a selection box; only taps (Select on, or Shift/Ctrl-click) add pieces there.
- Request: Add the select to 3d, so i can click on them to multiselect
- Questions: Should the front view and 3D also get a drag-to-box selection?
- Suggested pick: Front view only (3D drags orbit the camera); closest to the plan's existing box.
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: Dragging empty space in the room front view or 3D view draws no selection box.
- Fix: Add a drag-to-box selection in the front view only, like the plan's box.
- Conflicts: none

### G-309: Single-piece Inspector not reordered

- Status: Done (ADR-160)
- Origin: ADR-160 (side panel critique, 2026-10-30)
- Missing: The side panel of a single piece outside a project (Inspector) keeps its old order; ADR-160 reorders only the project panel.
- Request: Agree with all, implement, fix, remove the how many completely, there already is rotation in toolbar, no more need for the 4 buttons, also remove the rotation degree input, hidden for now
- Questions: Should the single-piece Inspector get the same treatment (action toolbar, More menu, open first group)?
- Suggested pick: Yes, in a follow-up ADR; it is the same panel when no project is open.
- Answer (user, 2026-10-30): "Flatten + order"; built in ADR-160.

### G-310: Build & Preview side panel content undecided

- Status: Done (obsolete: built as answered; the side panel shows the Compose panel in every mode, src/ui/App.tsx:803-808; user 2026-11-05)
- Origin: ADR-160 (side panel critique, 2026-10-30)
- Missing: In Build & Preview the side panel shows the same Compose panel; the critique asked whether that is intended and the user did not answer.
- Request: Agree with all, implement, fix, remove the how many completely, there already is rotation in toolbar, no more need for the 4 buttons, also remove the rotation degree input, hidden for now
- Questions: Should Build & Preview show a different side panel (for example finishes and checks only)?
- Suggested pick: Keep the same panel until the user says what Build & Preview should show.
- Answer (user, 2026-10-30): "Same as Compose".

### G-311: Rotation (°) field hidden

- Status: Done (N522, 2026-12-09, user pick "Build all three": an "Exact angle…" link under Position in the selected-piece card opens the typed Rotation (°) field; tests/find-it/exact-angle.test.tsx 2 passed at 390 and 1280 px, the field is hidden until the link is used)
- Origin: ADR-160 (side panel critique, 2026-10-30)
- Missing: The typed rotation field (ADR-121) is hidden from the selected-piece card; angles other than quarter turns cannot be typed.
- Request: Agree with all, implement, fix, remove the how many completely, there already is rotation in toolbar, no more need for the 4 buttons, also remove the rotation degree input, hidden for now
- Questions: When and where should the typed angle come back (a link under Position, the More menu)?
- Suggested pick: A small 'Exact angle…' link under Position, as in the critique.
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: The typed rotation angle field is hidden from the selected-piece card, by user choice.
- Fix: Keep hidden until the user wants it; then add an 'Exact angle...' link under Position.
- Conflicts: none
- Answer (user, 2026-10-30): "Keep hidden"; stays open until the user wants it back.

### G-312: Seller catalogs are a bundled snapshot

- Status: Done (user 2026-12-14 "You, per new export": the user supplies each new export; Claude runs the converter (ADR-172 workflow) and releases; no schedule)
- Origin: ADR-161, 2026-10-30; agent scoped it out
- Missing: Seller prices and stock are a snapshot bundled in the app build (Regency export of 2026-10-29). The app never updates them itself; ADR-172 added a hand-started workflow (.github/workflows/seller-prices.yml) that takes an export URL and opens a pull request, and a newer file still needs a release. Nothing runs on a schedule. Live feeds were rejected (ADR-063, Rejected 2026-11-07).
- Request: Import these as products for materials, keep it regency agnostic, more sellers will follow
- Questions: Refresh seller data how often, and by whom?
- Suggested pick: Re-run the converter on each new export the user provides and release (estimate: effort 5 %, value: prices stay current)
- Work: Low
- Impact: Medium
- Necessity: Low-medium
- Issue: Seller prices and stock are a bundled snapshot that only changes with a new release.
- Fix: Re-run the seller-price workflow on each new export the user provides, then release.
- Conflicts: none
- Note: Re-checked 2026-11-05 on main 0c26d0b (code read, no browser): Missing text updated to the current code.

### G-313: Extra seller items only per piece

- Status: Done (ADR-210)
- Origin: ADR-161, 2026-10-30; agent scoped it out
- Missing: In a project view, a seller product cannot be added as an extra item; open a piece to add it there. Hardware links chosen in the project view are written to every piece that has that hardware line.
- Request: Match products to parts in app
- Questions: Should a project hold its own extra seller items?
- Suggested pick: Add project-level extra items (estimate: effort +20 %, value +10 %)
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: A project cannot hold its own extra seller items; they must be added to a single piece.
- Fix: Add project-level extra seller items to the project document (needs an ADR and schema bump).
- Conflicts: none

### G-314: Fasteners and run parts not matched

- Status: Done (ADR-206)
- Origin: ADR-161, 2026-10-30; agent scoped it out
- Missing: Screws, dowels, cams (fasteners, ADR-074) and run parts (plinths, fillers, cornices) are not matched to seller products.
- Request: Match products to parts in app
- Questions: Match fasteners and run parts to seller products too?
- Suggested pick: Yes: a product button on fastener lines and on run parts (estimate: effort +25 %, value +10 %)
- Work: Medium
- Impact: Medium
- Necessity: Low-medium
- Issue: Fasteners and run parts (plinths, fillers, cornices) cannot be matched to seller products.
- Fix: Add a product picker button on fastener lines and run parts, as on hardware lines.
- Conflicts: none

### G-316: Seller pictures not seen before shipping

- Status: Done (ADR-206)
- Origin: ADR-162, 2026-10-30; agent scoped it out
- Missing: The board pictures are now downloaded and shipped (public/sellers/regency, 1 453 files) and a 16-picture sample was checked by eye, but none has been seen as a board texture in 3D in a browser.
- Request: You didnt use the image i provided to render
- Questions: Are the seller's pictures good board textures (whole panel photo vs decor swatch)?
- Suggested pick: Check a few boards in 3D after the first download; adjust the tile size if needed (estimate: effort 5 %)
- Work: Low
- Impact: Medium
- Necessity: Medium
- Issue: Shipped seller board pictures were never seen as board textures in 3D in a browser.
- Fix: Open a few seller boards in 3D on the production build; adjust the texture tile size if needed.
- Conflicts: none
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.

### G-317: Run-part boards in the Material dialog

- Status: Done (ADR-188)
- Origin: ADR-163
- Missing: The worktop, filler and cover boards of a run are not offered in the Material dialog; they keep their own select under Run parts.
- Request: Adjusting the material used MUST be always available.
- Questions: Should run-part boards join the Material dialog as a Worktop / Fillers role with scope Group?
- Suggested pick: Add them as roles in a later ADR (closest to 'always available').
- Work: Medium
- Impact: Medium
- Necessity: Medium
- Issue: Run worktops, fillers and cover boards cannot be changed from the Material dialog; they use a separate select.
- Fix: Add Worktop and Fillers roles with Group scope to the Material dialog in a later ADR.
- Conflicts: none

### G-318: Edge band per role in the Material dialog

- Status: Done (ADR-188)
- Origin: ADR-163
- Missing: The Material dialog changes boards only; the edge band of a role stays the board's band (ADR-077).
- Request: Not only piece/carcass, but any other combination or piece separately.
- Questions: Should a role also take an edge-band choice?
- Suggested pick: Add an edge-band select per role in a later ADR.
- Work: Medium
- Impact: Medium
- Necessity: Low-medium
- Issue: The Material dialog changes boards only; a role's edge band always follows its board's band.
- Fix: Add an edge-band select per role in the Material dialog, stored as a per-role band override.
- Conflicts: none

### G-319: App-wide Materials list

- Status: Done (obsolete: user decision 2026-11-05, no app-wide Materials list; project boards and the decor list)
- Origin: ADR-164
- Missing: No app-wide Materials list on the device; board choices come from the project's boards and the decor list.
- Request: The pal chosen at the beginning should be the same one from the Materials section.
- Questions: Should the device keep one Materials list every project draws from (new Dexie table)?
- Suggested pick: Keep project boards + decor list (the user's pick); an app-wide list only on request.

### G-320: Common panel across a gap

- Status: Done (ADR-189)
- Origin: ADR-165
- Missing: A common top or bottom needs touching items; a gap between items is not bridged.
- Request: Add the possibility to have a common bottom or top between multiple items.
- Questions: Should one panel bridge a gap between items?
- Suggested pick: Touching items only (the user's pick).
- Note: Reopened by the user 2026-11-05 ('Build them: PR #151 wins'); built by ADR-189/ADR-190.

### G-321: Shared side between neighbours

- Status: Done (ADR-190)
- Origin: ADR-165
- Missing: Items under a common top or bottom keep their own two sides; no shared side between neighbours.
- Request: Add the possibility to have a common bottom or top between multiple items.
- Questions: Should neighbours also share one side panel?
- Suggested pick: Own sides (the user's pick); a shared side in a later ADR.
- Note: Reopened by the user 2026-11-05 ('Build them: PR #151 wins'); built by ADR-189/ADR-190.

### G-322: Common panel on corner cabinets and desks

- Status: Done (ADR-189)
- Origin: ADR-165
- Missing: Only cabinets join a common top or bottom; corner cabinets, desks and frames are refused with the reason.
- Request: Add the possibility to have a common bottom or top between multiple items.
- Questions: Should corner cabinets and desks join a common panel?
- Suggested pick: Cabinets first; corners and desks in a later ADR.
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: Only plain cabinets can share a common top or bottom; corner cabinets and desks are refused.
- Fix: Extend the common-panel check and build to corner cabinets and desks in a later ADR.
- Conflicts: none

### G-323: Variables outside projects

- Status: Done (ADR-170)
- Origin: ADR-166, 2026-10-30; agent scoped it out
- Missing: Variables and bindings live in a project only: the stand-alone design editor has none, a design saved to the catalog loses its bindings, and a project template (ADR-060, templateFromProject) also drops both the variables and the bindings, although ADR-166 says it keeps them.
- Request: Not a quote: the user asked for variables "within the project".
- Questions: Should a saved design or the catalog carry bindings as parameters?
- Suggested pick: Keep bindings in project templates only (built); add variables to catalog designs as a later ADR (estimate: effort +40%, value +15%).
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.

### G-324: Formula functions

- Status: Done (ADR-206)
- Origin: ADR-166, 2026-10-30; agent scoped it out
- Missing: Formulas know only + − × ÷ and parentheses: no min, max, round, floor or conditions.
- Request: Formulas too (user answer 2026-10-30).
- Questions: Which functions are needed: min/max, round to a sheet thickness, if?
- Suggested pick: Add min, max, floor, ceil and round when a real project needs one (estimate: effort +10%, value +10%).
- Work: Low-medium
- Impact: Low-medium
- Necessity: Low
- Issue: Formulas support only arithmetic and parentheses; no min, max, rounding or conditions.
- Fix: Add min, max, floor, ceil and round to the formula parser when a real project needs them.
- Conflicts: none

### G-325: Variables on run parts

- Status: Done (ADR-209)
- Origin: ADR-166, 2026-10-30; agent scoped it out
- Missing: Run parts, worktops, run handles and sinks (ADR-036, ADR-075, ADR-125) cannot be bound to a variable; they follow the pieces they are derived from.
- Request: Not a quote: the user named pieces only.
- Questions: Should a run request (a worktop length or overhang) take a formula?
- Suggested pick: Bind run-request sizes the same way as piece sizes (estimate: effort +15%, value +10%).
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: Run parts such as worktop length or overhang cannot be bound to a project variable.
- Fix: Allow bindings on run-request sizes the same way as piece sizes.
- Conflicts: none

### G-326: Run requests not duplicated per set

- Status: Done (ADR-175)
- Origin: ADR-167, 2026-10-30; agent scoped it out
- Missing: Run requests, run handles and sinks on set-1 pieces are not copied to the set-N duplicates inside the project (syncSets); only "save a set as a separate project" (projectFromSet) carries them over.
- Request: Not a quote: the user asked for the pieces and the room to be duplicated.
- Questions: Copy run requests, run handles and sinks to each set?
- Suggested pick: Copy them with the pieces, keyed by the duplicate ids (estimate: effort +20%, value +15%).
- Note: Re-checked 2026-11-04 on main d7bd2e8 (code read, no browser): Missing text updated to the current code.

### G-327: Unbound pieces stay out of a set

- Status: Done (ADR-167)
- Origin: ADR-167, 2026-10-30; agent scoped it out
- Missing: Only pieces with a binding (and their linked copies) are duplicated into a set; a piece without bindings is not in the set and is only shown once, in set 1.
- Request: "it would duplicate the existing pieces that use that variable, but with the new values".
- Questions: Should pieces placed on a bound piece (ADR-031) or grouped with one (ADR-097) follow it into the set?
- Suggested pick: Duplicate a piece whose base is a bound piece too (estimate: effort +15%, value +15%).

### G-328: Feature tree details left short

- Status: Done (ADR-183)
- Origin: N170 (ff), 2026-11-04; agent left them out
- Missing: Seven feature-tree lines keep correct but incomplete details: Drag a piece on the plan (arrow keys), Wall colour or picture (where it shows, Solid walls), 2D, 3D or both (one switch in both modes), Share links, Save pieces and templates to your account, Boards and edge bands from a seller (seller pictures load online), Seller products for hardware (Add seller product).
- Request: “Sync features and gaps with latest changes, remove implemented, validate still listed, remove obsolete”
- Questions: Add the longer details to these seven lines?
- Suggested pick: Add them with their Russian entries (estimate: effort +10%, value +5%).

### G-329: Typed connectors and assembly graph

- Status: Done (ADR-207)
- Origin: ADR-168, 2026-11-04; agent scoped it out
- Missing: Connector types and a typed assembly graph (research model): connections are untyped pairs of side-by-side pieces.
- Request: “Validate all High demand features … create adrs” (user 2026-11-04); the research row names a connection hierarchy
- Questions: Add connector types (side, top, back) with their own rules?
- Suggested pick: Not yet; untyped pairs cover undo, save and templates. Typed connectors when a rule needs them (estimate: effort +50%, value +15%).
- Work: High
- Impact: Low-medium
- Necessity: Low
- Issue: Connections are untyped pairs; there are no connector types or a typed assembly graph.
- Fix: Add typed connectors (side, top, back) with their own rules only when a rule needs them.
- Conflicts: none

### G-330: Connections shown only on the plan

- Status: Done (ADR-179)
- Origin: ADR-168, 2026-11-04; agent scoped it out
- Missing: Connections are shown on the plan (a tick on the shared edge) and on the card only; the front view and the 3D view do not highlight them.
- Request: Not a quote: the user chose record, re-check and move together
- Questions: Show connections in the front view and 3D?
- Suggested pick: A matching tick in the front view and a thin line in 3D (estimate: effort +15%, value +10%).

### G-331: No stacked or cross-level connections

- Status: Done (ADR-207)
- Origin: ADR-168, 2026-11-04; agent scoped it out
- Missing: Only side-by-side touching pieces on one floor level connect; a wall unit over a base unit, stacked pieces or pieces across floor levels do not.
- Request: Not a quote: the user chose record, re-check and move together
- Questions: Connect stacked pieces (wall unit over base) too?
- Suggested pick: Add a 'stacked' connection kind once typed connectors exist (G-329) (estimate: effort +30%, value +20%).
- Work: Medium-high
- Impact: Medium
- Necessity: Low
- Issue: Only side-by-side pieces on one level connect; stacked pieces like wall-over-base units do not.
- Fix: Add a stacked connection kind after typed connectors exist.
- Conflicts: none

### G-334: Templates keep copies, not references

- Status: Done (obsolete: user decision 2026-11-05, templates keep copies (ADR-060))
- Origin: ADR-170, 2026-11-04; user decision
- Missing: Templates do not reference catalog items (ADR-060 chose copies; the research asks for references).
- Request: “Keep copies; add connections, variables, bindings, project settings” (user 2026-11-04)
- Questions: None; the user chose copies.
- Suggested pick: Keep copies (chosen). References would need a new ADR replacing ADR-060 (estimate: effort +150%, value +30%).

### G-335: Variables in catalog designs and the stand-alone editor

- Status: Done (ADR-210)
- Origin: ADR-170, 2026-11-04; agent scoped it out
- Missing: Variables and bindings live in projects and project templates only; the stand-alone design editor and catalog designs have none (the rest of G-323).
- Request: Not a quote: the user asked for variables “within the project”
- Questions: Should a catalog design carry bindings as parameters?
- Suggested pick: A later ADR adds variables to catalog designs (estimate: effort +40%, value +15%).
- Work: Medium-high
- Impact: Low-medium
- Necessity: Low
- Issue: Catalog designs and the stand-alone design editor have no variables or bindings.
- Fix: A later ADR adds variables and bindings as parameters of catalog designs.
- Conflicts: none

### G-336: Verified research rows not yet deleted from the data

- Status: Done (ADR-184)
- Origin: ADR-168, 2026-11-04; agent scoped it out
- Missing: The three research rows ADR-168 completes (Transactional undo/redo, Versioned save/reload, Connected items stay independently selectable) are marked Verified in the research data but stay listed; ADR-149 and ADR-152 deleted built features from the data in their own ADRs.
- Request: “Validate all High demand features … create adrs” (user 2026-11-04)
- Questions: Delete the three rows from the research data as ADR-152 did?
- Suggested pick: A small deletion ADR after ADR-168 to ADR-170 ship, covering all four High-demand rows at once (estimate: effort +5%, value +5%).

### G-337: Locks on boards, construction and insides

- Status: Done (ADR-211)
- Origin: ADR-171, 2026-11-04; agent scoped it out
- Missing: Boards, construction and insides of a piece cannot be locked (the rest of G-180).
- Request: “Separate locks per parameter” (user 2026-11-04)
- Questions: Lock boards, construction or insides too, one by one or together?
- Suggested pick: Lock boards and construction as two more toggles once asked (estimate: effort +25%, value +10%).
- Work: Medium
- Impact: Low
- Necessity: Low
- Issue: A piece's boards, construction and insides cannot be locked against changes.
- Fix: Add Lock boards and Lock construction toggles to the Lock menu when asked.
- Conflicts: none
- Note: 2026-11-06: ADR-211 takes over Lock boards and Lock construction (the suggested pick); locking the insides stays in G-453.

### G-338: Snap ranking ignores locks

- Status: Done (ADR-180)
- Origin: ADR-171, 2026-11-04; agent scoped it out
- Missing: Snap ranking does not prefer locked neighbours (research: 'snap ranking considers user locks').
- Request: “Separate locks per parameter” (user 2026-11-04)
- Questions: Rank a locked neighbour's side above an unlocked one when both are in range?
- Suggested pick: A tie-break in ADR-070's ranking: locked first (estimate: effort +5%, value +5%).

### G-339: No per-row price column

- Status: Done (ADR-181)
- Origin: ADR-172, 2026-11-04; agent scoped it out
- Missing: No price per row in the Parts table; only the running total and the Shopping list.
- Request: “Running estimate + scheduled seller price refresh” (user 2026-11-04)
- Questions: Add a price column to Parts?
- Suggested pick: A price column on the Shopping list rows only, where the prices live (estimate: effort +10%, value +10%).

### G-340: No price change report between exports

- Status: Done (ADR-206)
- Origin: ADR-172, 2026-11-04; agent scoped it out
- Missing: A refreshed seller export replaces prices silently: no report of what changed between two exports.
- Request: “You upload a new export; the workflow converts it” (user 2026-11-04)
- Questions: Should the pull request list changed prices and dropped products?
- Suggested pick: The workflow writes a short change summary into the pull request body (estimate: effort +10%, value +15%).
- Work: Low-medium
- Impact: Medium
- Necessity: Low-medium
- Issue: A refreshed seller export replaces prices silently, with no report of changed or dropped products.
- Fix: The price workflow writes a summary of changed prices and dropped products into the pull request body.
- Conflicts: none

### G-341: No budget or style filters on room mixes

- Status: Done (ADR-210)
- Origin: ADR-173, 2026-11-04; agent scoped it out
- Missing: The research children Budget and style filters and Layout optimisation are not built; mixes are ranked by ADR-103's rules only.
- Request: “Fill the room” (user 2026-11-04)
- Questions: Filter mixes by a budget (ADR-172 estimate) or a style (ADR-123)?
- Suggested pick: A budget ceiling and a style pick on Refine, after ADR-172 (estimate: effort +30%, value +20%).
- Work: Medium-high
- Impact: Medium
- Necessity: Low
- Issue: Fill the room mixes cannot be filtered by budget or style; no layout optimisation.
- Fix: Add a budget ceiling and a style pick on the Refine step, using the cost estimate.
- Conflicts: none
- Note: ADR-210 takes over the budget ceiling and style pick; layout optimisation stays open as G-444.

### G-342: No islands or peninsulas in room mixes

- Status: Done (ADR-210)
- Origin: ADR-173, 2026-11-04; agent scoped it out
- Missing: Islands and peninsulas are not suggested; only pieces along walls.
- Request: “Fill the room” (user 2026-11-04)
- Questions: Suggest an island when the room is wide enough?
- Suggested pick: An island option on Refine with the clearance rules of ADR-073 (estimate: effort +40%, value +15%).
- Work: Medium-high
- Impact: Low-medium
- Necessity: Low
- Issue: Fill the room suggests pieces along walls only, never islands or peninsulas.
- Fix: Add an island option on Refine, checked against the clearance rules.
- Conflicts: none
- Note: ADR-210 takes over islands in rectangle rooms; peninsulas and islands in L and U rooms stay open as G-445.

### G-343: No per-step pictures in the assembly print

- Status: Done (ADR-206)
- Origin: ADR-174, 2026-11-04; agent scoped it out
- Missing: The printed assembly sheet shows one front view of the piece and a table of steps (src/ui/Assembly.tsx:218-261); no step has a picture or marked parts.
- Request: “Ordered step list + 3D highlight” (user 2026-11-04)
- Questions: Render one exploded picture per step into the print?
- Suggested pick: Use ADR-121's on-demand render per step once asked (estimate: effort +40%, value +20%).
- Work: Medium-high
- Impact: Medium
- Necessity: Low-medium
- Issue: The printed assembly sheet has one front view and a step table; no per-step pictures.
- Fix: Render one exploded 3D picture per step into the print with the on-demand renderer.
- Conflicts: none
- Note: Re-checked 2026-11-05 on main 0c26d0b (code read, no browser): Missing text updated to the current code.

### G-344: Assembly steps are not editable

- Status: Done (ADR-207)
- Origin: ADR-174, 2026-11-04; agent scoped it out
- Missing: The assembly sequence cannot be edited: steps cannot be reordered, merged or renamed.
- Request: “Ordered step list + 3D highlight” (user 2026-11-04)
- Questions: Let the user reorder or rename steps, saved with the design?
- Suggested pick: An editable order saved on the design, with a reset (estimate: effort +35%, value +20%).
- Work: Medium-high
- Impact: Low-medium
- Necessity: Low
- Issue: Assembly steps cannot be reordered, merged or renamed by the user.
- Fix: Save an editable step order on the design, with a reset to the generated order.
- Conflicts: none
- Note: 2026-11-06: ADR-207 takes over reordering, renaming and a reset. Merging steps moved to G-422.

### G-345: No project-level assembly order

- Status: Done (ADR-178)
- Origin: ADR-174, 2026-11-04; agent scoped it out
- Missing: Steps are per piece; no project-level order (which piece first, run parts, worktops, common panels).
- Request: “Ordered step list + 3D highlight” (user 2026-11-04)
- Questions: Add a project order: pieces along the wall, then run parts?
- Suggested pick: A project section before the pieces: corner first, then along each wall, run parts last (estimate: effort +20%, value +15%).

### G-346: Connections in 3D Move mode not checked in a browser

- Status: Done (ADR-201)
- Origin: ADR-168, 2026-11-04; agent, at ship time
- Missing: Moving a connected piece in 3D Move mode (dropItemAt) is covered by a store test only; it was not checked in a browser (the browser find-it drags on the plan).
- Request: “ship ADR-168” (user 2026-11-04)
- Questions: Add a 3D Move mode drag to tools/connections/find-it.mjs (as tools/move-3d/find-it.mjs does)?
- Suggested pick: Extend the script with one 3D drag of a connected piece and an Alt drag (estimate: effort +10%, value +5%).
- Work: Low
- Impact: Low
- Necessity: Low-medium
- Issue: Moving a connected piece in 3D Move mode was tested only in the store, not in a browser.
- Fix: Add one 3D drag of a connected piece and an Alt drag to the connections browser script.
- Conflicts: none

### G-347: accounts find-it at 390 px is timing-sensitive under the full suite

- Status: Done (ADR-201)
- Origin: N171/N172 full test runs, 2026-11-04; agent
- Missing: tests/find-it/accounts.test.tsx at 390 px fails under the full local suite (the 'In your account' badge is not found in time) in two of three full runs on 2026-11-04, while it passes when run alone and in CI.
- Request: Not a quote: the suite is the source of truth (CLAUDE.md)
- Questions: Raise the badge's waitFor timeout, or split the long find-it into two tests?
- Suggested pick: Wrap the badge lookup in findByText with a longer timeout at 390 px (estimate: effort +2%, value +5%).
- Work: Low
- Impact: Low-medium
- Necessity: Medium
- Issue: The accounts find-it test at 390 px fails intermittently under the full local suite.
- Fix: Use findByText with a longer timeout for the account badge at 390 px, or split the test.
- Conflicts: none

### G-348: Fill the room: openings only through a project's room

- Status: Done (ADR-204)
- Origin: ADR-173, 2026-11-04; agent scoped it out
- Missing: Fill the room from the New dialog takes a ready shape and sizes only; doors and windows come only through a project's own room (Project ⋯ → Fill the room…).
- Request: “Fill the room” (user 2026-11-04)
- Questions: Add doors and windows to the Room step of the dialog?
- Suggested pick: Reuse the room editor's feature list in the dialog (estimate: effort +25%, value +15%).
- Work: Medium
- Impact: Medium
- Necessity: Low-medium
- Issue: Fill the room from the New dialog cannot add doors or windows; only a project's room can.
- Fix: Reuse the room editor's doors and windows list in the dialog's Room step.
- Conflicts: none

### G-349: Fill the room: wall row leaves out whole cabinets at a window

- Status: Done (ADR-177)
- Origin: ADR-173, 2026-11-04; agent scoped it out
- Missing: A wall cabinet that would overlap a window is left out whole; the row does not stop exactly at the window's edge, so a gap wider than the window can stay open.
- Request: “Fill the room” (user 2026-11-04)
- Questions: Split the wall row at the window so cabinets reach its edges?
- Suggested pick: Fill the stretches beside the window as their own wall rows (estimate: effort +15%, value +10%).

### G-350: Fill the room: no wall corner cabinet

- Status: Done (ADR-177)
- Origin: ADR-173, 2026-11-04; agent scoped it out
- Missing: No wall corner cabinet at an inside corner: the wall rows start after the corner cabinet's depth and leave the corner above it empty.
- Request: “Fill the room” (user 2026-11-04)
- Questions: Place a wall corner cabinet (corner-blind-wall) in the corner?
- Suggested pick: Add the catalog's wall corner cabinet over each corner cabinet (estimate: effort +20%, value +15%).

### G-351: move-3d find-it fails on main at 1440 px

- Status: Done (ADR-201)
- Origin: ADR-179 build, 2026-11-05; found by the agent
- Missing: tools/move-3d/find-it.mjs fails at 1440 px on the production build of main 0c26d0b and of this branch: 'Turn 90° ↺ turned the piece' reads an empty rotation, then the 3D canvas wait times out (20 s).
- Request: Not a quote: found while running the browser find-it scripts for ADR-179.
- Questions: Fix the script's turn check and 3D wait, or the app if the turn really fails?
- Suggested pick: Debug it on main first (debug skill); fix the cause (estimate: effort +5%, value +5%).
- Work: Low-medium
- Impact: Medium
- Necessity: High
- Issue: The 3D Move browser test fails on main at 1440 px: turn reads empty, canvas wait times out.
- Fix: Debug on main; fix the app if turning really fails, otherwise fix the script's checks.
- Conflicts: none

### G-352: Fit hardware step cannot be shown in 3D

- Status: Done (ADR-207)
- Origin: ADR-185, 2026-11-05; agent scoped it out
- Missing: The Fit hardware to the sides step has no Show step button: the model does not record which side panel each hinge plate or runner carcass half is fixed to, so nothing can be lit in 3D.
- Request: Re-check assembly steps, both ui and pdf, they seem to not have the expected assembly relevant info and steps.
- Questions: Record which panel each hinge and runner goes on in the model so the step can light them?
- Suggested pick: Tag each hinge and runner pair with its side panel in the generators, then light those panels (estimate: effort +15%, value +5%).
- Work: Medium
- Impact: Low
- Necessity: Low
- Issue: The Fit hardware step has no Show step button; the model does not record each hinge's side panel.
- Fix: Tag each hinge and runner pair with its side panel in the generators and light those panels.
- Conflicts: none

### G-353: Catalog piece names untranslated on prints

- Status: Done (ADR-202)
- Origin: ADR-185, 2026-11-05; agent left it out
- Missing: Piece names on the printed assembly sheet print as named (catalog defaults are English), so a Romanian or Russian print shows English piece names such as 'Base cabinet, 1 door'.
- Request: Translate with the print (user 2026-11-05, for the fastener menu name); user-typed names are not translated (G-304).
- Questions: Translate catalog default piece names on prints when the user has not renamed the piece?
- Suggested pick: Translate a piece name only while it equals its catalog template's default name (estimate: effort +10%, value +5%).
- Work: Low-medium
- Impact: Low-medium
- Necessity: Medium
- Issue: Romanian or Russian assembly prints show English catalog piece names like 'Base cabinet, 1 door'.
- Fix: Translate a piece name on prints while it still equals its catalog template's default name.
- Conflicts: none

### G-354: Shared side with corner units and desks

- Status: Done (ADR-207)
- Origin: ADR-190
- Missing: Corner units and desks keep both sides; only two cabinets can share a side.
- Request: Add the possibility to have a common bottom or top between multiple items.
- Questions: Should a blind corner's straight side or a desk gable be shared with a neighbouring cabinet?
- Suggested pick: Cabinets only (the user's pick); corners and desks in a later ADR.
- Work: Medium-high
- Impact: Low-medium
- Necessity: Low
- Issue: Corner units and desks cannot share a side with a neighbouring cabinet; only two cabinets can.
- Fix: Let a blind corner's straight side or a desk gable be shared, in a later ADR.
- Conflicts: none
- Note: 2026-11-06: ADR-207 takes over a blind corner's straight end and a desk gable. L-shape and diagonal corners and desk pedestal ends moved to G-421.

### G-356: Wizard draft survives closing the dialog

- Status: Done (ADR-211)
- Origin: ADR-191, 2026-11-05; agent scoped it out
- Missing: The wizard's answers live only while the dialog is open. Confirming before a close (ADR-191) stops accidental loss; a draft that survives closing the dialog (Continue where you left off) is not built.
- Request: Not asked; the critique of 2026-11-05 noted the loss and the user chose the grouped ADR as proposed (confirm on close).
- Questions: Should a closed wizard keep its draft for the session, or until the piece is created?
- Suggested pick: Keep the draft in the store for the session; the Type step offers Continue or Start over. (estimate: effort +8 %, value +10 % over confirm-on-close)

### G-357: Doors choice is a dropdown on desktop

- Status: Done (ADR-202)
- Origin: ADR-191, 2026-11-05; agent scoped it out
- Missing: The Doors field on a desktop is a dropdown (five options; the segmented control takes four), so sliding and per-compartment doors are hidden behind a click while the cards promote them. Not changed by ADR-191.
- Request: Not asked; noted during the critique of 2026-11-05 and left out of the fourteen findings.
- Questions: Allow a five-option segmented control on desktop and wrap it on a phone?
- Suggested pick: Segmented up to five options at 1280 px, wrapping at 390 px. (estimate: effort +2 %, value +3 %)

### G-358: Start-new rows share one glyph

- Status: Done (ADR-211)
- Origin: ADR-193, 2026-11-05; design critique, agent scoped it out
- Missing: The Project, Fill a wall and Fill the room rows of Start something new share one 'project' glyph (Low).
- Request: Not asked; noted in the 2026-11-05 design critique ("critique of design … 1 adr with high and medium issues and fixes per flow") and left out of the ADR.
- Questions: Give each row its own glyph?
- Suggested pick: A wall glyph for Fill a wall and a room-plan glyph for Fill the room. (estimate: effort +1 %, value +1 %)

### G-359: Open in wizard inside a project

- Status: Done (ADR-203)
- Origin: ADR-194, 2026-11-05; design critique, agent scoped it out
- Missing: Open in wizard is hidden for a wizard-made piece inside a project (Settings hides it there).
- Request: Not asked; noted in the 2026-11-05 design critique ("critique of design … 1 adr with high and medium issues and fixes per flow") and left out of the ADR.
- Questions: Offer Open in wizard for a project piece, updating it in place in the project?
- Suggested pick: Offer it; Update piece replaces the project item's design. (estimate: effort +6 %, value +5 %)

### G-360: Wizard Review rows repeat long labels

- Status: Done (ADR-202)
- Origin: ADR-194, 2026-11-05; design critique, agent scoped it out
- Missing: Review rows repeat long field labels, e.g. 'Width of each compartment (0 = share the rest): 0 mm'.
- Request: Not asked; noted in the 2026-11-05 design critique ("critique of design … 1 adr with high and medium issues and fixes per flow") and left out of the ADR.
- Questions: Give fields a short Review label?
- Suggested pick: An optional short label per field for Review. (estimate: effort +2 %, value +2 %)

### G-361: Arrow keys on Segmented controls

- Status: Done (ADR-202)
- Origin: ADR-194, 2026-11-05; design critique, agent scoped it out
- Missing: Segmented controls have no arrow-key movement anywhere in the app.
- Request: Not asked; noted in the 2026-11-05 design critique ("critique of design … 1 adr with high and medium issues and fixes per flow") and left out of the ADR.
- Questions: Add roving tabindex and arrow keys to Segmented app-wide?
- Suggested pick: Yes, in the shared control, one change for every screen. (estimate: effort +3 %, value +3 %)

### G-362: Catalog item counts differ from room chips

- Status: Done (ADR-202)
- Origin: ADR-195, 2026-11-05; design critique, agent scoped it out
- Missing: The Catalog header says 118 items while the room chips sum to 183, because a family is listed under every room (ADR-032).
- Request: Not asked; noted in the 2026-11-05 design critique ("critique of design … 1 adr with high and medium issues and fixes per flow") and left out of the ADR.
- Questions: Say 'in N families, listed under several rooms' or count per room only?
- Suggested pick: Keep the header; add a hint that a family can sit in several rooms. (estimate: effort +1 %, value +2 %)

### G-363: Imported templates shadow silently

- Status: Done (ADR-203)
- Origin: ADR-195, 2026-11-05; design critique, agent scoped it out
- Missing: Two imported templates that shadow the same shipped family: the last one wins silently (local.ts:85).
- Request: Not asked; noted in the 2026-11-05 design critique ("critique of design … 1 adr with high and medium issues and fixes per flow") and left out of the ADR.
- Questions: Warn on import, or keep both as separate families?
- Suggested pick: Warn on import and ask which one to keep. (estimate: effort +3 %, value +3 %)

### G-365: Handle side on a turned corner wing

- Status: Done (ADR-203)
- Origin: ADR-196, 2026-11-05; design critique, agent scoped it out
- Missing: Which edge 'left' means for handle holes on a turned wing-B front of an L-corner was not verified.
- Request: Not asked; noted in the 2026-11-05 design critique ("critique of design … 1 adr with high and medium issues and fixes per flow") and left out of the ADR.
- Questions: Check handle hole sides on turned wing-B fronts?
- Suggested pick: A test that builds an L-corner with a left handle and checks the hole side. (estimate: effort +2 %, value +2 %)

### G-366: Hardware notes built from English fragments

- Status: Done (ADR-202)
- Origin: ADR-196, 2026-11-05; design critique, agent scoped it out
- Missing: Hardware notes are assembled from English fragments (hingeBand), so the Russian schedule mixes languages.
- Request: Not asked; noted in the 2026-11-05 design critique ("critique of design … 1 adr with high and medium issues and fixes per flow") and left out of the ADR.
- Questions: Move the notes to whole t() sentences?
- Suggested pick: Whole sentences per note in t(), with Russian entries. (estimate: effort +4 %, value +3 %)

### G-367: Design critiques of shell, piece editor and project

- Status: Done (ADR-200)
- Origin: Design critique batch, 2026-11-05; implementation approved 2026-11-06
- Missing: Shipping the approved fixes through ADR-200; implementation and local verification are complete. This branch implements and verifies ADR-198, ADR-199, ADR-200, with production checks at 390 × 844 and 1280 × 900 and inspected light/dark screenshots.
- Request: "run a /batch for 1 through 7 with a critique of design … 1 adr … per flow (7 total adrs)"; "Implement ADR-s 198, 199, 200"; "Yes" to all twelve fixes.
- Questions: None: all twelve fixes were accepted. Merge and deployment have not been requested.
- Suggested pick: The accepted fixes are built; review the implementation pull requests, then ship on the user's instruction. No approved fix was omitted.

### G-368: CI runs only the tests related to a core-only change

- Status: Done (ADR-201)
- Origin: ADR-197 CI analysis 2026-11-05
- Missing: Suggestion C, tests by domain of change: a pull request that touches only src/core still runs the whole suite. vitest --changed origin/main (or a related-files filter) could run only the related tests there. The find-it files all import App, so any src/ui change still runs all 37 of them.
- Request: Suggest improvements. Triggering less often the ci optimisations? Tests running by domain of change? Do all parts of the app need tests? Gaps/features/docs/unnecessary overcovering tests? (the user chose "all of these 4 + Suggestions A(all) and B(all)"; this suggestion was left out)
- Questions: Run only the related tests on pull requests and the full suite on main only?
- Suggested pick: Full suite on main; related tests only on pull requests that touch src/core alone. (estimate: work +15 %, saves about 60 % of the test CPU on those pull requests)
- Work: Medium
- Impact: Medium
- Necessity: Low-medium
- Issue: A core-only pull request runs all 143 test files.
- Fix: In the CI test job, use vitest --changed against the base on core-only pull requests; keep the full suite on main.
- Conflicts: none

### G-370: Review find-it tests that re-test logic through the UI

- Status: Done (ADR-201)
- Origin: ADR-197 CI analysis 2026-11-05
- Missing: Suggestion E, over-coverage review: find-it/research-batch-4 (10.4 s, 6 tests) asserts research rows through the UI; find-it/connections (13.3 s) and find-it/variables (9.2 s) look like logic re-tested through the UI; tests/rapier-trial.test.ts is permanently skipped.
- Request: Suggest improvements. Triggering less often the ci optimisations? Tests running by domain of change? Do all parts of the app need tests? Gaps/features/docs/unnecessary overcovering tests? (the user chose "all of these 4 + Suggestions A(all) and B(all)"; this suggestion was left out)
- Questions: Move the logic assertions to core tests, keep one click path per find-it file, and delete rapier-trial?
- Suggested pick: Yes. (estimate: work +25 %, about 15 % less find-it CPU)
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: Some find-it files assert model logic through the UI, which is slow; one test file is always skipped.
- Fix: Move logic assertions to tests/ core tests, keep one click path per find-it file, delete tests/rapier-trial.test.ts.
- Conflicts: none

### G-371: Cheaper find-it runs (stopped before it was built)

- Status: Done (N436)
- Origin: ADR-197 CI analysis 2026-11-05
- Missing: Find-it files take 192 of the 217 s of test CPU. Not measured or applied: userEvent.setup({ delay: null }), find-it as its own vitest project with jsdom and isolate: false, a cheaper module reset; each keeps the bare-app start (ADR-108). The user stopped the ADR before it was built.
- Request: "all of these 4 + Suggestions A(all) and B(all)" (item 3: cheaper find-it mounts); then "Stop 193" (the cheaper find-it ADR, never registered)
- Questions: Resume the cheaper find-it runs later?
- Suggested pick: Resume after ADR-197 lands, measuring first. (estimate: 20-50 % less find-it CPU, unmeasured)
- Work: Medium
- Impact: Medium
- Necessity: Low-medium
- Issue: Find-it tests dominate test CPU; each mounts the bare app with full module isolation and typed input delays.
- Fix: Measure each lever, then apply the ones that keep the bare-app start (ADR-108).
- Conflicts: none
- Note: 2026-11-06: ADR-212 shipped without this item; the find-it speed levers were not measured or applied, so the gap is open again.
- Note: 2026-11-27, measured (N436): `pnpm exec vitest run tests/find-it` (114 files, 476 tests), CPU = user + sys of the whole run, median of 3 runs on a 2-core machine shared with other agents. As-is: 535.0 s (594.8, 535.0, 508.6). `userEvent.setup({ delay: null })`: 549.1 s (+3 %) and 2 tests in `catch-up-editor.test.tsx` failed in all 3 runs, not kept. Find-it as its own vitest project (jsdom, `isolate: false`) alone: 310.3 s (-42 %) but 12, 26 and 16 tests failed (spies, stubbed globals and Dexie's IndexedDB factory carried from one file to the next); with the find-it setup restoring spies and stubbed globals after each test and pointing Dexie at each test's fresh factory, all 476 passed in 6 of 6 runs, final median 256.7 s (256.7, 256.1, 262.3; -52 %): kept. Cheaper module reset: Vitest 4 has no partial `vi.resetModules`, and skipping the reset would drop the bare-app start (ADR-108); measured upper bound on 8 files, 62 renders, the warm reset plus re-import is 5.1 s of 42 s test time with isolation (12 %) and about 3 s of 37 s without (8 %), so with the kept lever it cannot reach 10 % even at zero cost: not applied.

### G-372: Wall picture: stale notice on a deliberate change or leaving the page

- Status: Done (PR #329, N388)
- Origin: Review of PR #169 (ADR-198..200), 2026-11-05
- Missing: src/ui/WallBackground.tsx pick(): the 'prepared picture was not applied' error notice fires when the user switches the wall to None/Colour during an upload, or leaves the page (global notice shows on another page).
- Request: Check PR 169 code, it was written by a chatgpt
- Questions: Show the stale notice only when the wall or background changed outside this control?
- Suggested pick: Only notify when the operation was not cancelled by this control or unmount (closest to ADR-200's intent; est. +5 % work, removes a false error).
- Work: Low
- Impact: Low
- Necessity: Low-medium

### G-373: Size-lock note shows unrelated design notices

- Status: Done (PR #329, N388)
- Origin: Review of PR #169 (ADR-198..200), 2026-11-05
- Missing: src/ui/Inspector.tsx SizeLockNote now renders any design-store notice (move refused, plan notices) in the size-lock info box, even for unlocked pieces.
- Request: Check PR 169 code, it was written by a chatgpt
- Questions: Is showing every refusal notice in the inspector intended, or only size-lock refusals?
- Suggested pick: Show the note only when an axis is locked or the notice is a size-lock refusal (matches ADR-122/199 wording; est. small change).
- Work: Low
- Impact: Low
- Necessity: Low

### G-374: Escape on More may not close it in Safari

- Status: Done (PR #329, N388)
- Origin: Review of PR #169 (ADR-198..200), 2026-11-05
- Missing: src/ui/shell/MoreMenu.tsx listens for Escape on the menu element only; Safari does not focus <summary> on click, so Escape likely does nothing while editor shortcuts stay blocked. Not tested in Safari.
- Request: Check PR 169 code, it was written by a chatgpt
- Questions: Listen on window again but only act when More is open?
- Suggested pick: Window listener gated on details.open, keeping preventDefault/stopPropagation (keeps ADR-198 behaviour in all browsers; est. small change).
- Work: Low
- Impact: Low-medium
- Necessity: Low-medium

### G-375: Template list refresh skipped while a read is pending

- Status: Done (PR #329, N388)
- Origin: Review of PR #169 (ADR-198..200), 2026-11-05
- Missing: src/ui/ProjectTemplates.tsx refresh() returns early when a read is in flight, so a delete or rename finishing during a Retry read can leave a stale row.
- Request: Check PR 169 code, it was written by a chatgpt
- Questions: Queue one follow-up read instead of dropping it?
- Suggested pick: Mark a pending re-read and run it after the current read (fixes the race fully; est. small change).
- Work: Low
- Impact: Low
- Necessity: Low

### G-376: Include the room starts ticked in Save as project template

- Status: Done (user 2026-12-12 "Start unticked": Include the room starts unticked, N556; tests/project-actions.test.tsx passes)
- Origin: Review of PR #169 (ADR-198..200), 2026-11-05
- Missing: ADR-200 approved an explicit Include room checkbox; the default (ticked) was chosen by the implementer, not the user.
- Request: Check PR 169 code, it was written by a chatgpt
- Questions: Should Include the room start ticked or unticked?
- Suggested pick: No recommendation until the user picks: ticked keeps the room (most complete template); unticked matches the old Cancel-path result. Both are a one-line change.
- Work: Low
- Impact: Low
- Necessity: Medium

### G-377: Remove the Rapier devDependency once its trial test is gone

- Status: Done (ADR-212)
- Origin: ADR-201, 2026-11-06; agent scoped it out
- Missing: ADR-201 deletes tests/rapier-trial.test.ts (G-370), the only file that imports @dimforge/rapier3d-compat; the devDependency and its lockfile entry would stay, unused. ADR-125 added it as a devDependency for the trial only.
- Request: Not a quote: follows from G-370's pick, "Move the logic assertions to core tests, keep one click path per find-it file, and delete rapier-trial" (accepted 2026-11-06).
- Questions: Remove the devDependency with the trial file, or keep it for a later re-run of the trial?
- Suggested pick: Remove it in the same change as the trial file (estimate: effort +2%, value +2%; smaller install).
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: Deleting the Rapier trial test leaves an unused devDependency in package.json and the lockfile.
- Fix: pnpm remove @dimforge/rapier3d-compat in the change that deletes tests/rapier-trial.test.ts.

### G-380: Project fasteners panel and drilling positions

- Status: Done (ADR-209)
- Origin: ADR-202, 2026-11-06; agent scoped it out (remainder of G-042)
- Missing: Fasteners in the project's own Settings dialog (Settings.tsx:62-71) and drilling patterns drawn only from the values the user enters. ADR-202 takes over only the fastener CSV and print text of G-042.
- Request: “Hardware and fastener completeness”.
- Questions: Add the project-level panel? Draw drilling positions only from your values?
- Suggested pick: Add the project-level panel. Draw drilling positions only from the values you enter, labelled as guidance (ADR-010). (estimate: effort +25%, value +20%)
- Work: Medium
- Impact: Medium
- Necessity: Medium
- Issue: No fasteners panel in project Settings; no drilling patterns drawn.
- Fix: Add the project fasteners panel; draw drilling only from user values, labelled as guidance.
- Conflicts: none
- Note: 2026-11-06: ADR-209 draws drilling positions for carcass joints; the other joint types moved to G-439.

### G-381: Piece names in the parts CSV and shopping list title

- Status: Done (ADR-212)
- Origin: ADR-202, 2026-11-06; agent scoped it out
- Missing: ADR-202 prints untouched catalog piece names in the print language on the assembly sheet and the cut sheet's pieces table only; the parts CSV ("Piece: part" names) and the shopping list title keep the name as stored.
- Request: Translate with the print (user 2026-11-05, for the fastener menu name); user-typed names are not translated (G-304).
- Questions: Use the same print name in the parts CSV and the shopping list title?
- Suggested pick: Yes, the same printPieceName() wherever a piece name is printed or exported. (estimate: effort +3%, value +3%)
- Work: Low
- Impact: Low
- Necessity: Low-medium
- Issue: The parts CSV and shopping list title show English catalog piece names on a Romanian or Russian export.
- Fix: Route those names through printPieceName() too.

### G-388: Go up one selection level on a phone

- Status: Done (ADR-211)
- Origin: ADR-203, 2026-11-06, out of scope (Claude)
- Missing: ADR-203 makes Esc go up one selection level on desktop; a phone has no gesture for it besides the breadcrumb.
- Request: The flow of selecting the furniture, then the middle (given there are 2 dividers), then having a horizontal divider, then selecting the bottom one to adjust shelves is a painful horrible user experience. Adjust the selecting to go from bigger to smaller. 1 click = entire furniture, second click selects the smaller frame, third again the smaller within, iteratively.
- Questions: Add a phone gesture or button to go up one level, besides the breadcrumb?
- Suggested pick: An "Up one level" button next to the breadcrumb on phones (estimate: effort +3 %, value +3 %).
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: On a phone, going one selection level up needs the breadcrumb.
- Fix: Add an "Up one level" button on phones that selects the parent level.
- Conflicts: none

### G-389: Versions left by projects deleted earlier

- Status: Done (ADR-211)
- Origin: ADR-203, 2026-11-06, out of scope (Claude)
- Missing: ADR-203 asks about versions only when a project is deleted from now on; versions of projects deleted before it stay on the device, unlisted.
- Request: Accept default, /batch all ready (G-156: keep every version until the user deletes it)
- Questions: List versions whose project is gone, to restore or delete them?
- Suggested pick: A "Versions of deleted projects" list in History with Restore as a new project and Delete (estimate: effort +8 %, value +5 %).
- Work: Low-medium
- Impact: Low
- Necessity: Low
- Issue: Versions of projects deleted before ADR-203 take space and cannot be reached.
- Fix: List versions with no project in History, each with Restore and Delete.
- Note: 2026-11-06: ADR-211 puts the list in History as picked; reaching it with no project open is G-454.

### G-396: No repair for the family warning

- Status: Done (ADR-210)
- Origin: ADR-204, 2026-11-06; agent scoped it out (G-104's pick covers depth and height only)
- Missing: The family compatibility warning (ADR-100) still offers no previewed repair (ADR-071); only the depth and height warnings get "match the neighbour" repairs.
- Request: Not a quote: G-104 asked "Offer repairs such as 'Make Base cabinet 560 deep like its neighbour' or 'Move the bed away'?"
- Questions: Offer a repair that moves one of the two pieces away until they no longer touch side by side?
- Suggested pick: Move the later-placed piece sideways just clear of the other, reusing the overlap repair's moves (estimate: effort +10%, value +5%).
- Work: Low-medium
- Impact: Low
- Necessity: Low
- Issue: The family warning names pieces from rooms that do not belong together but offers no fix.
- Fix: Offer a previewed move that takes one piece clear of the other.

### G-404: Hand side for the lounger and daybed, multi-select gesture

- Status: Done (ADR-207)
- Origin: ADR-205, 2026-11-06; remainder of G-032 (the coordinator split it: ADR-205 takes only the 1 mm drift)
- Missing: The lounger backrest and the daybed side panel are always built at the left end, so Mirror refuses them (arrange.ts). The multi-select gesture part of G-032 was not reviewed again; multi-select and groups are already built (ADR-097, ADR-159).
- Request: “Duplicate, mirror and predictable rotate operations”.
- Questions: Store a hand (left or right) on the lounger and daybed? Does any multi-select gesture still need to be added?
- Suggested pick: Store a hand on those two pieces so that they mirror, and check whether Shift-click and long-press already cover the gesture. (estimate: effort +20%, value +15%)
- Work: Low-medium
- Impact: Low
- Necessity: Low-medium
- Issue: The lounger backrest and the daybed side panel cannot be mirrored.
- Fix: Add a stored hand side that the generators read, and that mirrorDesign swaps.
- Conflicts: none
- Note: 2026-11-06: ADR-207 takes over the stored end for the lounger and daybed and the gesture check (Shift/Ctrl-click and Select cover every view). A long-press gesture moved to G-423.

### G-405: Profiled mouldings, run requests in templates, ceiling-filler find-it

- Status: Done (ADR-209)
- Origin: ADR-205, 2026-11-06; remainder of G-035 (the coordinator split it: ADR-205 takes only the sink and hob cut-outs)
- Missing: Mouldings are plain strips with no profile. Project templates drop the requested trims and worktops (runRequests). The ceiling filler has not been checked in a browser.
- Request: “Shared worktops”, “fillers, plinths, end panels and trim”, for kitchens.
- Questions: Should templates carry run requests? Which moulding profiles are needed (shapes from the user, never invented)?
- Suggested pick: Make templates carry run requests, and add a ceiling filler to a browser find-it. Mouldings get profiles that the user draws or types. (estimate: effort +25%, value +20%)
- Work: Medium
- Impact: Low-medium
- Necessity: Low-medium
- Issue: Templates lose requested trims and worktops, mouldings have no profile, and the ceiling filler has not been checked in a browser.
- Fix: Keep runRequests in project templates, add user profiles to mouldings, and add a ceiling-filler browser find-it.
- Conflicts: none

### G-406: Electrical rules for outlets

- Status: Done (N426)
- Origin: ADR-205, 2026-11-06; remainder of G-030 (not in its suggested pick)
- Missing: No electrical rules: distances of outlets from sinks, hobs or water are not checked.
- Request: Pipes and outlets checked against the pieces (context, not a quote)
- Questions: Which rules, and from which regulation? The app must not invent them (ADR-010).
- Suggested pick: Only the distances the user enters, checked as warnings and labelled as the user's rule. (estimate: effort +20%, value +10%)
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: Outlets are not checked against sinks, hobs or water.
- Fix: Add distances that the user enters, checked as warnings, with no built-in values.
- Note: Built by ADR-299 (N426): `Room.outletDistances` (project schemaVersion 22), warning `outlet-near` labelled "(your rule)", empty = no check; evidence `tests/outlet-distances.test.ts` and `tests/find-it/outlet-distances.test.tsx`.
- Conflicts: none

### G-407: Typed position for sink and hob cut-outs

- Status: Done (ADR-209)
- Origin: ADR-205, 2026-11-06; agent scoped it out
- Missing: Sink and hob cut-outs store only their width and depth. ADR-205 draws them centred on their base and on the worktop depth, and no offset can be typed.
- Request: Sink and hob cut-outs on the worktop from sizes you enter (G-035 suggested pick, not a quote)
- Questions: Add optional offsets from the base's left edge and from the worktop's front edge?
- Suggested pick: Two optional offsets in mm; absent means centred, as today. (estimate: effort +10%, value +10%)
- Work: Low
- Impact: Low-medium
- Necessity: Low-medium
- Issue: A cut-out cannot be placed off-centre.
- Fix: Add optional x and z offsets to RunSink and the hobs, and use them in the outline and the cut-list note.
- Conflicts: none

### G-408: Sink and hob cut-outs drawn in 3D and the front view

- Status: Done (ADR-209)
- Origin: ADR-205, 2026-11-06; the rest of G-212 (its suggested pick was the plan only)
- Missing: The sink and hob cut-outs are outlined on the plan only, not in 3D or in the room front view.
- Request: Accept default, /batch all ready (ADR-125: run sinks and handles)
- Questions: Draw the cut-out as a hole in the 3D worktop?
- Suggested pick: Extrude the worktop with the cut-out as a hole in 3D (the ADR-205 profile holes). (estimate: effort +10%, value +5%)
- Work: Low-medium
- Impact: Low
- Necessity: Low
- Issue: Cut-outs show only on the plan.
- Fix: Give the worktop a profile hole for each cut-out in the project build.
- Conflicts: none
- Note: 2026-11-06: ADR-209 takes over the 3D holes (the suggested pick); the room front view moved to G-438.

### G-409: Worktop joint fixings

- Status: Done (PR #329, N388)
- Origin: ADR-205, 2026-11-06; agent scoped it out
- Missing: A mitred or butt worktop joint lists no fixings (worktop connector bolts, biscuits). Their type and count are supplier values (ADR-010).
- Request: Kitchen runs with plinth, filler, sink front (G-010 context, not a quote)
- Questions: List a "Worktop joint fixings (your choice)" line under To choose before buying?
- Suggested pick: Yes: one line per joint, with no count or size. (estimate: effort +5%, value +5%)
- Work: Low
- Impact: Low
- Necessity: Low-medium
- Issue: Worktop joints have no fixing line in the shopping list.
- Fix: Add one user-chosen shopping line per worktop joint.

### G-412: Worktop edge profiles and bundled appliance models

- Status: Done (ADR-209)
- Origin: ADR-206, 2026-11-06; split from G-020 by the coordinator (ADR-206 takes only the client sheet)
- Missing: Worktops have no edge profile choice; no appliance models are bundled (appliances come only as .glb imports, ADR-076).
- Request: “To sell designed kitchens”.
- Questions: Which three edge profiles? Which licence for bundled appliance models (CC0)?
- Suggested pick: Three profile choices drawn on the worktop; a few CC0 appliance models once you pick that licence. (estimate: effort +30%, value +20%)
- Work: Medium
- Impact: Medium
- Necessity: Low-medium
- Issue: Worktops cannot show an edge profile and no appliance models ship with the app.
- Fix: Add three drawn worktop edge profiles; bundle a few CC0 appliance models once the licence is chosen.
- Conflicts: none
- Note: 2026-11-06: ADR-209 takes over the worktop edge profiles; the bundled CC0 appliance models moved to G-437.

### G-413: Board pictures in the plan, catalog pictures and cut sheets

- Status: Done (ADR-208)
- Origin: ADR-206, 2026-11-06; split from G-001 by the coordinator
- Missing: The plan, catalog snapshots (src/core/snapshot.ts) and the cut sheets draw boards in plain colour.
- Request: “Render the furniture according to the selected material's color and structure”.
- Questions: Fill the plan and catalog pictures with the board picture, against ADR-048's average colour for catalog pictures and cut sheets?
- Suggested pick: Fill the plan with the picture pattern; keep the average colour on catalog pictures and cut sheets as ADR-048 decided. (estimate: effort +10%, value +5%)
- Work: Low-medium
- Impact: Low
- Necessity: Low
- Issue: The plan, catalog pictures and cut sheets show boards as plain colour, not their picture.
- Fix: Fill the plan with the board picture pattern; a new ADR if catalog pictures or cut sheets should change.
- Conflicts: ADR-048 (catalog pictures and cut sheets use the average colour)
- Note: 2026-11-06: ADR-208 takes over board pictures on the 2D plan only. Catalog pictures and cut sheets moved to G-431 (ADR-048 keeps the average colour there).

### G-414: Formula conditions and stepped rounding

- Status: Done (ADR-209)
- Origin: ADR-206, 2026-11-06; agent scoped it out (G-324's pick names min, max, floor, ceil and round only)
- Missing: Formulas have no conditions (if) and no rounding to a step such as a sheet thickness.
- Request: Formulas too (user answer 2026-10-30).
- Questions: Add if(condition, a, b) and round(x, step)?
- Suggested pick: Add them when a real project needs one. (estimate: effort +10%, value +5%)
- Work: Low-medium
- Impact: Low
- Necessity: Low
- Issue: Formulas cannot branch or round to a step.
- Fix: Add if(condition, a, b) and round(x, step) to the formula parser.
- Conflicts: none

### G-420: Run parts read connections

- Status: Done (N423)
- Origin: ADR-207, 2026-11-06; remainder of G-007 (the coordinator kept ADR-207 to its size)
- Missing: Suggest run parts (ADR-061) groups runs with groupRuns (src/core/project.ts:2201): base pieces turned the same way, in line, with gaps up to 150 mm; it does not read stored connections.
- Request: “Verify, then Quick wins, then Medium effort”; later “guided snapping” and “cross-family composition”.
- Questions: Should run parts treat side- and corner-connected pieces as one run?
- Suggested pick: Build runs from side and corner connections when they exist, else from touching pieces as today. (estimate: effort +15%, value +10%)
- Work: Medium
- Impact: Low-medium
- Necessity: Low
- Issue: Run parts ignore stored connections.
- Fix: Let groupRuns read side and corner connections.
- Conflicts: none
- Note: Re-checked 2026-11-07 on main 9f4e59b (code read, no browser): Missing text updated to the current code.

### G-422: Merge assembly steps

- Status: Done (N427)
- Origin: ADR-207, 2026-11-06; remainder of G-344 (its pick names an editable order with a reset)
- Missing: Steps can be reordered and renamed but not merged into one step.
- Request: “Ordered step list + 3D highlight” (user 2026-11-04)
- Questions: Let the user merge two neighbouring steps into one?
- Suggested pick: Merge with the next step, saved in the design's step order, undone by Reset the steps. (estimate: effort +15%, value +5%)
- Work: Medium
- Impact: Low
- Necessity: Low
- Issue: Two assembly steps cannot be merged.
- Fix: Store merged step pairs with the step order and show them as one step.
- Conflicts: none
- Note: Built by ADR-300 (N427): `AssemblyEdit.merged` (design schemaVersion 13), Assembly › Merge with the next step, Reset the steps undoes it; `tests/assembly-merge.test.ts` and `tests/find-it/assembly-merge.test.tsx` pass.

### G-436: Reverse-the-hinge repair

- Status: Done (N422)
- Origin: ADR-209, 2026-11-06; remainder of G-034 (the coordinator split it: the repair needs G-011)
- Missing: A door blocked by a neighbour has no "Reverse the hinge" repair. The ADR-057 clearance is a box as deep as the door is wide on both sides, so reversing the hinge never clears it.
- Request: “Explainable warnings with repairs”.
- Questions: Build the hinge-side clearance (G-011, which changes ADR-057's box decision) and then this repair?
- Suggested pick: Once G-011 is decided, offer the hinge repair for single doors. (estimate: effort +10%, value +10%)
- Work: Low-medium
- Impact: Low-medium
- Necessity: Low-medium
- Issue: Reversing the hinge is not offered as a repair.
- Fix: After G-011, add the hinge repair to `repairsFor`.
- Conflicts: ADR-057 (clearances are axis-aligned boxes on both hinge sides)

### G-438: Sink and hob cut-outs in the room front view

- Status: Done (N393)
- Origin: ADR-209, 2026-11-06; remainder of G-408 (its suggested pick was the 3D view only)
- Missing: The room front view does not mark sink and hob cut-outs on the worktop.
- Request: Accept default, /batch all ready (ADR-125: run sinks and handles)
- Questions: Draw each cut-out as dashed hidden lines in the worktop's front view?
- Suggested pick: Dashed lines at the cut-out's width on the worktop edge. (estimate: effort +5%, value +3%)
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: Cut-outs are not seen in the front view.
- Fix: Draw each cut-out's width dashed on the worktop in the room front view.
- Conflicts: none

### G-439: Drilling positions for joints other than carcass joints

- Status: Done (N424)
- Origin: ADR-209, 2026-11-06; agent scoped it out (remainder of G-380)
- Missing: Drilling positions from the user's values are drawn for carcass joints only, not for back fixings, hanging points, worktop fixings or feet.
- Request: “Hardware and fastener completeness”.
- Questions: Which values would you enter for each of those joint types (for example distance from the edge for back fixings)?
- Suggested pick: Back fixings next, around the back's perimeter, from an edge distance you enter. (estimate: effort +10%, value +5%)
- Work: Low-medium
- Impact: Low
- Necessity: Low
- Issue: Only carcass joints show drilling positions.
- Fix: Add user-value drilling positions to the other joint types, one at a time.

### G-444: No layout optimisation of room mixes

- Status: Done (N592)
- Evidence: tests/roomfill.test.ts "the whole-room ranking (G-444)" passes (N592)
- Origin: ADR-210, 2026-11-06; split from G-341 (its pick covers the budget and style filters only)
- Missing: Fill the room ranks mixes by ADR-103 and ADR-173's rules; no search moves pieces between walls or trades widths to improve a whole-room layout.
- Request: “Fill the room” (user 2026-11-04)
- Questions: Should Fill the room optimise the whole layout (work triangle, fewest fillers) rather than rank per wall?
- Suggested pick: Rank whole-room mixes by fewest fillers and corner warnings first, after ADR-210 ships (estimate: effort +30%, value +10%).
- Work: Medium-high
- Impact: Low-medium
- Necessity: Low
- Issue: Room mixes are ranked per wall; the whole layout is never optimised.
- Fix: Add a whole-room ranking pass over the built mixes.
- Conflicts: none

### G-445: No peninsulas, and no islands outside rectangle rooms

- Status: Done (N593)
- Evidence: tests/room-presets.test.ts "peninsula (G-445)" passes (N593); islands in L and U rooms moved to G-738
- Origin: ADR-210, 2026-11-06; split from G-342 (its pick names an island option only)
- Missing: Fill the room offers an island in rectangle rooms only (ADR-210); no peninsula joined to a run, no island in L or U rooms.
- Request: “Fill the room” (user 2026-11-04)
- Questions: Offer a peninsula off the end of a run, and islands in L and U rooms?
- Suggested pick: A peninsula option on Refine, a base run square to a wall's run end, with the same walkway width (estimate: effort +30%, value +10%).
- Work: Medium-high
- Impact: Low-medium
- Necessity: Low
- Issue: Peninsulas are never suggested and islands only fit rectangle rooms.
- Fix: Add a peninsula option and island placement for L and U rooms.
- Conflicts: none

### G-446: Fill the room fills kitchen walls only

- Status: Done (N591: Room type Kitchen, Bedroom or Home office, `tests/roomfill.test.ts`, `tests/find-it/roomfill.test.tsx`, 2026-12-23)
- Origin: ADR-210, 2026-11-06; agent scoped it out (G-025's pick adds room presets, not new wizard room types)
- Missing: Fill the room suggests kitchen cabinets only; bedroom (wardrobes) and office (desk, bookcases) walls come only from ADR-210's fixed room presets.
- Request: The 14 features you selected at 21:28 (context, not a quote)
- Questions: Should Fill the room offer a room type (Kitchen, Bedroom, Home office) that fills walls with that room's families?
- Suggested pick: A Room type choice on the Room step, filling walls from the families of that room (estimate: effort +40%, value +15%).
- Work: Medium-high
- Impact: Medium
- Necessity: Low
- Issue: Fill the room cannot fill a bedroom or office.
- Fix: Add a room type to Fill the room that picks the families it fills with.

### G-452: Desktop mode switch in the top bar

- Status: Done (N397)
- Origin: ADR-211, 2026-11-06; split from G-027 by the coordinator (conflicts with ADR-079)
- Missing: On desktop the Compose / Build & Preview switch is still its own row under the app bar (src/ui/App.tsx).
- Request: “Help with the sticky bars top and bottom, they occupy too much”.
- Questions: Move the desktop mode switch into the top bar, replacing ADR-079's "segmented control under the app bar"?
- Suggested pick: Move it into the top bar on desktop through a new ADR that replaces that ADR-079 sentence (estimate: effort +5 %, value +5 %).
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: The desktop mode switch takes its own row.
- Fix: A new ADR moving the switch into the top bar on desktop.
- Conflicts: ADR-079: decided the mode control sits under the app bar.

### G-454: Versions of deleted projects with no project open

- Status: Done (PR #329, N388)
- Origin: ADR-211, 2026-11-06; agent scoped it out (G-389's pick puts the list in History, inside an open project)
- Missing: With no project open (for example after deleting every project) the versions of deleted projects cannot be reached.
- Request: Accept default, /batch all ready (G-156: keep every version until the user deletes it).
- Questions: Also show the Versions of deleted projects list on the Projects page?
- Suggested pick: Show the same list, with Restore as a new project and Delete, under the Projects page's list (estimate: effort +4 %, value +3 %).
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: Kept versions of deleted projects need an open project to be reached.
- Fix: The same list on the Projects page.

### G-460: Band tolerances and edgebander settings

- Status: Done (N428)
- Origin: ADR-212, 2026-11-06; agent scoped it out (remainder of G-038)
- Missing: No band tolerances (thickness or width deviation, overhang to trim) and no edgebander settings; ADR-212 takes over only the band-list CSV import and its decor match.
- Request: “Check the European standards for ABS, apply them accordingly”.
- Questions: Add fields for tolerances and edgebander settings, filled only from values you type or your band list holds?
- Suggested pick: Add them only as fields you fill, labelled guidance, nothing shipped (ADR-010). (estimate: effort +15%, value +5%)
- Work: Medium
- Impact: Low
- Necessity: Low
- Issue: Band tolerances and edgebander settings are not recorded anywhere.
- Fix: Add user-filled tolerance and edgebander fields to the band spec, labelled guidance (ADR-010).
- Conflicts: none

### G-461: Default L and U rooms give no Fill the room mix

- Status: Done (ADR-216)
- Origin: ADR-193, 2026-11-06; agent found it while building (not caused by ADR-193)
- Missing: The default L room (3600 x 3000, cut 1500 x 1500) and the U room (offset 600) give no mix in Fill the room: Wall 2 has no stretch of 400 mm, then 'Every mix tried had a problem in the room (60 tried)'. Same with tallPosition left/right, so it predates ADR-193; the find-it uses Use this mix on the rectangle instead.
- Request: Not a quote: ADR-193 Done-when only asks 'Rectangle -> L shows 6 ticked walls'; the user's request was 'a critique of design ... high and medium issues and fixes per flow'.
- Questions: Should the default L and U rooms give mixes? Which problem blocks them (corner reservations on the 1500 mm walls, or a clash the model reports as an error)?
- Suggested pick: Find which error rejects every L/U mix (run suggestRoomMixes on the default L and list the error codes), then fix that cause in a new ADR so the default L and U rooms give cards. Closest to the user's wish for working flows. (estimate: effort +15% of ADR-193, value +10%)
- Work: Medium
- Impact: Medium

### G-462: Fill the room starts U and Alcove with an offset the size check rejects

- Status: Done (N633)
- Origin: ADR-193, 2026-11-06; agent kept the existing start value (no default invented)
- Missing: Fill the room starts with Cut offset 0. With ADR-193's size check (offset inside the room) a U or Alcove at offset 0 is named as an error on Next ('Cut offset must be a whole number of mm above 0.'), because at 0 a wall has no length and the outline folds back. The user must type an offset before a U or Alcove can go on.
- Request: Not a quote: ADR-193 item 2, 'cut and offset inside the room'; the start value was not part of the decision.
- Questions: Which start value should Cut offset have for U and Alcove (for example the Project room editor's 1000 mm, or centred: (width - cut width) / 2)?
- Suggested pick: Start Cut offset at the Project room editor's 1000 mm, so the default U and Alcove pass Next without typing; the same value the app already uses for a project's room. (estimate: effort +2% of ADR-193, value +5%)
- Work: Low
- Impact: Low-medium
- Fix: Keep the Cut offset start value at 0 (user 2026-11-06); the size check names it for U and Alcove until the user types a valid offset.

### G-466: find-it helper leaks Dexie data between widths

- Status: Done (N495, 2026-12-07: fixed earlier in tests/find-it/setup.tsx, which sets Dexie.dependencies.indexedDB to the fresh factory; the two per-file workarounds removed (band-guide, band-list-gap-marks) and both still pass, 8 tests)
- Origin: ADR-212 tests, 2026-11-06; agent found it
- Missing: tests/find-it/setup.tsx renderApp sets a fresh indexedDB, but Dexie keeps the first factory it saw (vi.resetModules does not reset node_modules), so saved data leaks between the 390 and 1280 px runs in one file, against ADR-108 (each run starts with empty storage). Two find-it files work around it in their own beforeEach.
- Request: Not asked; ADR-108 rule: each find-it run starts from the bare app.
- Questions: None; it is a test-helper bug. Other find-it tests may depend on the leaked data.
- Suggested pick: Set Dexie.dependencies.indexedDB to a fresh factory in renderApp, then fix any find-it test that relied on leftover data. (estimate: effort +4 %, value +3 %)

### G-467: Door near a corner is blocked by the neighbouring wall run

- Status: Done (N582: the door width is the clear zone, `tests/roomfill.test.ts`, 2026-12-23)
- Origin: ADR-204 tests, 2026-11-06; agent found it
- Missing: In Fill the room, a door placed 100 mm from a corner is blocked by the neighbouring wall's run: a Blind corner base or a tall cabinet stands in its opening. freeStretches in src/core/roomfill.ts (ADR-173) frees a door's range only on the door's own wall. A fix needs a door swing depth, which is not known (ADR-010).
- Request: Not asked; found while testing ADR-204 (doors and windows in Fill the room, G-348).
- Questions: How deep a clear zone should a door keep on the neighbouring wall, in mm?
- Suggested pick: You give a swing depth (or say to use the door width); Claude frees that range on the neighbouring wall. (estimate: effort +6 %, value +6 %)

### G-468: removeChild error with a selected model in 3D Move mode

- Status: Done (N495, 2026-12-07: no longer reproduces: tools/piece-safety/find-it.mjs 48/48 in Chromium on the production preview, including no page errors at 390 and 1280 px)
- Origin: ADR-203 tests, 2026-11-06; agent found it
- Missing: With a 3D model selected in Move mode, the page logs NotFoundError: Failed to execute 'removeChild' on 'Node' when the 3D view opens or closes or Move is turned off. It may come from ResizeHandles in src/viewer/Viewer3D.tsx (ADR-102) rather than ADR-203; not proven. The app keeps working. tools/piece-safety/find-it.mjs 'no page errors' fails at 390 and 1280 px because of it.
- Request: Not asked; found while testing ADR-203 (G-105, models in 3D Move mode).
- Questions: None; it is a bug.
- Suggested pick: Reproduce with the piece-safety script, find which unmount removes the node twice, and fix it. (estimate: effort +5 %, value +5 %)

### G-469: Enter chooses the destructive button in two ADR-203 dialogs

- Status: Done (user 2026-11-06: "keep Enter on Keep in both dialogs"; commit 9a094917)
- Origin: ADR-203 tests, 2026-11-06; agent found it
- Missing: The shared confirm dialog focuses the non-default button, so Enter chooses 'Delete versions' (project delete) or 'Use the imported one' (template import) although ADR-203 makes 'Keep them' / 'Keep mine' the default (Esc and Keep delete nothing).
- Request: Not asked; ADR-203 Decision: Keep is the default and nothing is deleted without the user's explicit choice (ADR-012).
- Questions: Should Enter on these two dialogs choose the Keep button?
- Suggested pick: Focus the Keep button first in both dialogs, so Enter keeps. (estimate: effort +2 %, value +4 %)

### G-470: Built-in template descriptions are shown nowhere in the app

- Status: Done (ADR-216)
- Origin: ADR-196 item 7 (blind corner template text), found while building 2026-11-06
- Missing: The built-in templates' descriptions in src/core/design.ts (templates) are not rendered by any screen: TemplateButton in src/ui/Templates.tsx is unused and the New single piece dialog lists catalog items instead. ADR-196 corrected the blind corner text to read cornerDefaults('blind') (610 mm), proven by tests/constructions.test.ts, but there is no visible place to find it in a find-it test.
- Request: "Split the entire app into domains or flows … critique of design … 1 adr with high and medium issues and fixes per flow" (ADR-196 item 7: the description reads the defaults)
- Questions: Should the built-in template descriptions be shown somewhere (the Templates source of the catalog, or Fill the room), or be removed as unused data?
- Suggested pick: Ask the user; closest to the request: keep the corrected text and show nothing new until the user asks (no UI change was asked by ADR-196).
- Work: Low
- Impact: Low
- Necessity: Low
- Issue: The built-in templates' descriptions are kept in the code but no screen shows them, so a corrected text has no place to be seen.
- Fix: Ask the user whether to show the built-in templates' descriptions somewhere or remove them as unused data.
- Conflicts: none

### G-471: Catalog page is taller than the 15000 px script limit

- Status: Done (N322)
- Origin: ADR-201 tests, 2026-11-06; agent found it
- Missing: tools/catalog-compact/find-it.mjs 'Catalog page under 15000 px tall' fails: the catalog page is 15198 px tall at 1280 px (it failed before ADR-201 too). The limit was not changed because it is a user decision.
- Request: Not asked; the script's own limit.
- Questions: Raise the limit to 16000 px, or shorten the catalog page?
- Suggested pick: Raise the limit to the current height plus a margin and record it, since the page grows with the catalog. (estimate: effort +1 %, value +1 %)
- Fix: Stale; the Catalog is paged (N311). Ran 2026-11-16 on the production build (`pnpm build:ci`, preview, Playwright, light theme): `tools/catalog-compact/find-it.mjs` passes 'Catalog page under 15000 px tall' at 1280 px (8455 px) and 'under 30000 px' at 390 px (15994 px). No limit changed.

### G-472: Core-only test selection: saving unproven

- Status: Done (user 2026-12-14 "Keep it": the core-only test selection stays)
- Origin: ADR-201 tests, 2026-11-06; agent found it
- Missing: G-368 (CI runs only related tests on core-only PRs) is unproven: no CI run id exists for a core-only PR, and for widely imported core files the saving can be under 10 % (src/core/sizeLock.ts selects 136 of 151 test files; shareCode.ts selects 45). ADR-201 says to ask the user when the saving is under 10 %.
- Request: Not asked in words; ADR-201 Decision for G-368: measure, and ask the user if the saving is under 10 %.
- Questions: Keep the core-only selection (it saves little for widely imported files), or drop it and keep the full suite on every PR?
- Suggested pick: Keep it: it saves 70 to 90 % on narrow core changes and costs nothing otherwise. Record a CI run id once a core-only PR runs. (estimate: effort +0 %, value +3 %)

### G-473: Mirrored copies can still drift 1 mm at the outer reveal

- Status: Done (N495, 2026-12-07: the outer reveal is already reflected (G-558); the fuzz mirror check now requires an exact reflection, FUZZ_N=30000 passed, 9 tests)
- Origin: ADR-205 tests, 2026-11-06; agent found it
- Missing: After Mirror, a front placed by the outer reveal (half-overlay or inset fronts with an odd gap) can sit 1 mm off with the same size. This rounding predates ADR-205; the fuzz therefore accepts reflection within 1 mm and requires exact sizes. ADR-205 promises mirrored copies match to the mm.
- Request: Not asked in words; ADR-205 Decision G-032: mirrored copies match the original to the mm.
- Questions: Make the outer reveal round symmetrically too, which changes the 1 mm position of such fronts in new mirrored copies only?
- Suggested pick: Yes: apply the remainderFirst rounding to the outer reveal, for new mirrored copies only. (estimate: effort +5 %, value +4 %)

### G-474: Settings dialog scrolls sideways at 375 and 390 px

- Status: Done (N322)
- Origin: ADR-202 tests, 2026-11-06; agent found it
- Missing: At 375 and 390 px the Settings dialog itself scrolls sideways by 32 to 37 px; the page does not. Cause: the piece-size Depth field (.dims3 .mm.with-trailing, from commit a617fac0). Not caused by ADR-202, so not fixed.
- Request: Not asked; CLAUDE.md rule: no horizontal scroll at 390 px.
- Questions: None; it is a bug.
- Suggested pick: Let the Depth field shrink in the three-column size row so the dialog fits at 375 px. (estimate: effort +2 %, value +4 %)

### G-475: Client sheet: occasional second page and table at the page edge

- Status: Done (N495: not reproduced 2026-12-07; a chest of drawers' Client sheet printed by Chromium on the production build gave one A4 page in 12 of 12 runs at 1280 and 390 px, printed 100 ms and 2.5 s after it was asked for; the table ends at the 12 mm page margin, the same as the left edge)
- Origin: ADR-206 tests, 2026-11-06; agent found it
- Missing: The client sheet (Parts > Client sheet) came out as 2 PDF pages on one run; every later run gave 1 page; cause not found. Also, in the 390 px PDF the sheet's table reaches the right page edge.
- Request: Not asked; ADR-206 Done when says the client sheet prints one A4 page.
- Questions: None; it is a bug.
- Suggested pick: Reproduce with tools/prints-exports/find-it.mjs on repeated runs, find the layout race (the sheet prints 50 ms after it is asked for), and give the table a page margin. (estimate: effort +4 %, value +4 %)

### G-476: Mirrored sliding doors are not a mirror image

- Status: Done (ADR-315, N534: tests/arrange.test.ts and the mirror fuzz test with sliding fronts, 9/9 at FUZZ_N=30000, 2026-12-09)
- Origin: ADR-205 tests, 2026-11-06; CI found it on PR #188
- Missing: Mirror does not keep sliding doors symmetric: the first sliding door always runs in the front plane and takes the rounding remainder, so a mirrored set of sliding doors differs by 1 mm in two widths and by one door plane. The mirror fuzz test leaves sliding fronts out of its reflection check.
- Request: Not asked in words; ADR-205 Decision G-032: mirrored copies match the original to the mm.
- Questions: Should Mirror also reverse the door planes and the width remainder of a sliding set (a real mirror image), or keep the planes as the design convention?
- Suggested pick: Reverse both for new mirrored copies: widths by remainderFirst, and the plane parity from the right. (estimate: effort +5 %, value +3 %)

### G-477: AR corner snap does not detect walls automatically

- Status: Done (ADR-218)
- Origin: ADR-214, 2026-11-07
- Missing: The room corner is set by two floor taps; walls are not found from WebXR wall hits.
- Request: Enhance ar corners/floating/accuracy
- Questions: Add automatic wall detection with the two-tap fallback?
- Suggested pick: Leave it out until the two-tap snap is tried on a phone (estimate: work +60 %, value +5 %: plain walls are often not detected)
- Work: Medium-high
- Impact: Low

### G-478: AR corner snap has no wall gap or skirting offset

- Status: Done (ADR-218)
- Origin: ADR-214, 2026-11-07
- Missing: In a room corner the furniture's back and side touch the tapped lines exactly; no gap for skirting boards or uneven walls.
- Request: Enhance ar corners/floating/accuracy
- Questions: Should corner snap leave a gap from the walls, and how many mm?
- Suggested pick: Use the fine-tune buttons (ADR-215) to move it off the wall; add an offset only if you ask (estimate: work +5 %, value +5 %)
- Work: Low
- Impact: Low

### G-479: AR has no depth occlusion or light estimation

- Status: Done (ADR-218)
- Origin: ADR-213, 2026-11-07
- Missing: Real objects in front of the AR furniture do not hide it, and its lighting does not follow the room's light.
- Request: Enhance ar corners/floating/accuracy
- Questions: Add WebXR depth-sensing occlusion and light-estimation where the phone offers them?
- Suggested pick: Leave out for now (estimate: work +80 %, value +10 %; few phones offer depth sensing in the browser)
- Work: High
- Impact: Low-medium

### G-480: AR has no finger drag to move the furniture

- Status: Done (ADR-218)
- Origin: ADR-215, 2026-11-07
- Missing: After placing, the furniture moves only with the 1 cm / 10 cm buttons, not by dragging it across the floor.
- Request: Enhance ar corners/floating/accuracy
- Questions: Add one-finger drag on top of the buttons?
- Suggested pick: Leave out (user picked buttons only, 2026-11-07; estimate: work +45 %, value +10 %)
- Work: Medium
- Impact: Low

### G-481: AR shows only overall dimensions, not per piece

- Status: Done (ADR-218)
- Origin: ADR-215, 2026-11-07
- Missing: In a project, AR labels only the overall W x H x D of everything shown, not each piece.
- Request: Enhance ar corners/floating/accuracy
- Questions: Add per-piece dimension labels in AR?
- Suggested pick: Leave out (user picked overall W x H x D, 2026-11-07; estimate: work +30 %, value +10 %)
- Work: Medium
- Impact: Low

### G-482: Real-phone check of the AR grounding, corner and fine-tune work

- Status: Done (user 2026-12-12 "Accept emulation": closed on the simulated WebXR tests; reopen if the user's phone shows a problem)
- Origin: ADR-213 to ADR-215, 2026-11-07; agent cannot run a real AR session
- Missing: Floor grounding, anchors, shadow, corner placement, fine-tune and dimension labels were tested only with a simulated WebXR, not on a phone.
- Request: Enhance ar corners/floating/accuracy
- Questions: Can you try View in AR on your Android phone after the merge and report what you see?
- Suggested pick: You run it after the deploy and tell Claude; Claude records it in the backlog (estimate: effort +0 % for Claude, value +15 %: the only proof AR works)
- Work: Low
- Impact: Medium-high

### G-483: Catalog cards: meta line still cut on most cards at 390 px

- Status: Done (N322)
- Origin: ADR-195 item 4, built 2026-11-06 (implementer could not meet the Done-when item; user not yet asked)
- Missing: Done-when 'At 390 px under 30 % of cards show More' is not met. With Open under the picture (column 1, rows 3–4) the text column is 214 px at 390 px (281 px at 1280), not the ≈240 px the ADR estimated, and the meta line (kind chip + size · parts · checks) needs 272 px at the median and 292 px at the 70th percentile (measured by tools/catalog-flows/find-it.mjs on the production build). Result: 178 of 183 cards (97.3 %) still show More at 390 px (was 182), 91 of 183 at 1280 px (was 98). The page stays under 30 000 px (29 734 px) and every card keeps one meta line.
- Request: Nearly every card is cut … Fix: Open under the picture (column 1, rows 3–4): ≈240 px for text, same height, one meta line (ADR-118), 'More' where still cut. Done when: At 390 px under 30 % of cards show 'More'; the page stays under 30 000 px; one meta line per card.
- Questions: Which change brings the meta line under ≈214 px: (a) a shorter facts line (for example size without ' mm' and the parts count moved to More), (b) the meta line on its own row under the picture and Open (the ADR's rejected alternative, ≈+24 px per card, page over 30 000 px), or (c) a smaller kind chip (no border, shorter words)? Or should the 30 % target change?
- Suggested pick: (a) a shorter facts line: closest to the request (readable cards at the same height, under 30 000 px) — estimate +10 % work on ADR-195, delivers the remaining ≈30 % of item 4's value; needs a new measurement to confirm it reaches under 30 %. (b) keeps every word but breaks the 30 000 px limit.
- Fix: User decision 2026-11-07: "Accept 73.8%, ship". Shipped with a 96 × 34 picture and the shortened meta line (kind chip, size without " mm", parts, checks; "default" on the picture): 135 of 183 cards (73.8 %) show More at 390 px, 39 of 183 (21.3 %) at 1280 px; page 29 772 px; one meta line per card.
- Closed 2026-11-16 (N322): not a defect under the user-accepted rule 'More on at most 73.8 % of cards'. Ran `tools/catalog-flows/find-it.mjs` on the production build: 113 of 183 cards (61.7 %) show More at 390 px, 37 of 183 (20.2 %) at 1280 px; one meta line per card (0 on two lines); More shows on exactly the cut cards (0 off). The measured share is below 73.8 %, so the accepted decision holds and nothing is changed.

### G-484: Start from shows template sizes that differ from the row they sit under

- Status: Done (2026-12-09: the five Start from texts now read their size from the catalog row's built bounds, W × H × D (`src/core/catalog/size.ts`, `src/ui/Catalog.tsx`); related tests 3034/3034 pass; row N525)
- Origin: ADR-216, 2026-11-07; agent found it while building G-470
- Missing: Start from now shows each built-in template's description under the catalog row of the same id. For base-door, corner-blind and corner-l the catalog row builds a different piece than the template: 820 mm high (plinth included, buildModel bounds) while the template description says 720 (600 x 720 x 560, 1000 x 720 x 560, 900 x 900 x 720). The desk-pedestal and desk-gables rows build the same piece as their templates, but their summary gives W x H x D (1400 x 750 x 700, 1200 x 750 x 600) while the template text right under it gives W x D x H (1400 x 700 x 750, 1200 x 600 x 750).
- Request: Show them in Start from (user's answer for G-470, 2026-11-07)
- Questions: Should the three template descriptions be changed to the catalog rows' 820 mm height, should the templates' own height change to 820, or should the description stay the template's as built now? Should the two desk texts be written in W x H x D like the summaries?
- Suggested pick: Ask the user; closest to the request is to keep showing the descriptions and make the three texts state the height the row builds (820), read from the catalog piece, and write the desk texts as W x H x D. (estimate: effort +5% of ADR-216, value +5%)
- Work: Low
- Impact: Low-medium

### G-485: Import cycles in core and ui are not broken or linted

- Status: Done (N419)
- Origin: ADR-219 Out of scope, 2026-11-07 (architecture review I-01, section 2)
- Missing: ADR-219 enforces layer directions only. The 9-file core cycle around project.ts (arrange, common, compat, connections, groupMove, selection, sizeLock, variables), the shopping/fasteners/prices type cycle and the UI cycles (Dialogs, CountStepper/Inspector, Project/Settings) stay, and no import/no-cycle rule guards them.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Should the core cycle be broken (anti-candidate in review section 6: project.ts and its cycle are the model layer) and an import/no-cycle rule added?
- Suggested pick: Break the ui cycles and the shopping type cycle (ADR-236) and keep the project.ts cycle as one unit, closest to the review's anti-candidate note (estimate: effort +15 %, value +5 %)
- Work: Medium
- Impact: Low-medium

### G-487: The project cut list and hardware are not derived once in the store

- Status: Done (N435)
- Origin: ADR-221 Out of scope, 2026-11-07 (architecture review I-03)
- Missing: The review's third step, deriving projectCutlist/projectHardware once in commitProject and storing them, and deriving the view once instead of per mounted useView(), is not built; ADR-221 memoises placeItem and reads projectModel only.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Should the derived cut list and hardware move into the store after ADR-221 is measured?
- Suggested pick: Measure after ADR-221; build only if a 60-item edit still takes over 10 ms (estimate: effort +15 %, value +10 %)
- Work: Medium
- Impact: Low-medium
- Note: 2026-11-27, measured (N435, `tests/project-edit-time.test.ts`, median of 21 edits per run after 5 warm-ups, 60 pieces of six kinds, one piece moved through `updateItem`): before, commit 12.6-18.5 ms plus 1.2-1.6 ms per mounted `useView()` to derive the cut list and hardware (one-mount total, median of 5 runs, 18.65 ms), so over the 10 ms threshold and the pick was built. `viewOf` (`src/store/useView.ts`) now makes the view once per state and every mounted `useView()` shares it, so the project cut list and hardware are derived once per edit; done in the shared view rather than as new store fields, so the four places that set `projectModel` need no second value kept in step. After, with 6 mounts, median of 3 runs: 25.8 ms against 35.1 ms derived per mount on the same runs (machine shared, so absolute times vary 13-24 ms for the commit alone). The commit itself (`commitProject` with `buildProjectModel`) is still over 10 ms on a 60-item project; that cost is not part of this pick.

### G-489: Restoring a backup writes rows without a transaction

- Status: Done (N390)
- Origin: ADR-223 Out of scope, 2026-11-07 (architecture review section 4, persist row)
- Missing: restoreFiles (src/persist/backup.ts:277-285) writes N rows one by one; a failure halfway leaves a partial restore.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Should restoreFiles run in one Dexie transaction so a restore is all or nothing?
- Suggested pick: One transaction over the restored tables, with a test that a failing row leaves the library unchanged (estimate: effort +5 %, value +5 %)
- Work: Low
- Impact: Medium

### G-492: Some checks still match English panel labels

- Status: Done (N433)
- Origin: ADR-225 Out of scope, 2026-11-07 (architecture review I-07)
- Missing: Label regexes in clearance.ts, build.ts, shape.ts, replace.ts and assembly.ts that have no panel role or kind field to key on stay as regexes after ADR-225.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Should Panel get a role field for every label a check matches (a model-shape change)?
- Suggested pick: Add the role field only where a check needs it, in a follow-up ADR (estimate: effort +20 %, value +5 %)
- Work: Medium
- Impact: Low

### G-493: Saved-row list functions still return whole rows

- Status: Done (N392)
- Origin: ADR-227 Out of scope, 2026-11-07 (architecture review I-09)
- Missing: listDesigns/listProjects (src/persist/db.ts:231-233, 247-248) still return raw rows instead of { id, name, updatedAt } summaries.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Should the list functions return summaries so no caller can re-save an unvalidated row?
- Suggested pick: Return summaries in a follow-up after ADR-227 and ADR-223 (estimate: effort +10 %, value +3 %)
- Work: Low
- Impact: Low

### G-495: Production nesting still depends on machine speed

- Status: Done (N394)
- Origin: ADR-228 Out of scope, 2026-11-07 (architecture review I-10, section 10 question 2)
- Missing: The production default maxMs = 1500 (src/core/nesting/place.ts) is unchanged, so a sheet layout can differ between a slow and a fast device; only tests use maxMs: Infinity.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Should the production nesting default become deterministic (maxMs Infinity or an attempt bound), accepting a slower first layout on a weak phone and a layout that may differ from one already printed?
- Suggested pick: An attempt bound tuned to today's median layout time, so results stop depending on speed (estimate: effort +10 %, value +5 %)
- Work: Low
- Impact: Medium
- Conflicts: ADR-018: seeded guillotine heuristic with a time budget

### G-496: Print dictionaries are not loaded lazily

- Status: Done (N391)
- Origin: ADR-229 Out of scope, 2026-11-07 (architecture review I-11)
- Missing: PRINT_RU and PRINT_EN (src/core/i18n/print.ts) stay in the main chunk; ADR-229 makes only the Russian UI dictionary lazy.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Should setPrintLang load the print dictionary on demand?
- Suggested pick: Load them in setPrintLang after ADR-229 measures the saving (estimate: effort +10 %, value +2 %)
- Work: Low
- Impact: Low

### G-497: The 3D viewer still imports persist directly

- Status: Done (PR #329, N388)
- Origin: ADR-230 Out of scope, 2026-11-07 (architecture review section 2)
- Missing: Viewer3D.tsx:78-79 import src/persist; ADR-230 removes ui imports and DOM side channels only.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Should the viewer read saved models and pictures through the store (after ADR-223)?
- Suggested pick: Route them through the store after ADR-223 (estimate: effort +5 %, value +2 %)
- Work: Low
- Impact: Low

### G-500: App.tsx is one 815-line component with no memoised children

- Status: Done (N430)
- Note: 2026-11-27, N430: App.tsx (1440 lines) split into the shell (196 lines) and `src/ui/shell/` parts: `AppBar`, `EditorWork`, `SaveStatus` (reopen and autosave), `PrintHost`, `EstimateChip`, `ViewerSlot`, `useCardHistory`, `useEditorShortcuts`, `usePage`, `checkCounts`; the editor's Inspector, project panel, plan, front drawing and results are memoised. Measured by `tests/app-render-count.test.tsx`: before, a notice and a rename each rendered the Compose panel, the front drawing and the results again from App (1 each); after, 0. App no longer calls `useView()` (its cut list was built only for the error counts). Find-it jsdom set: 113 files, 474 tests passed before and after.
- Origin: ADR-236 Out of scope, 2026-11-07 (architecture review section 3 and Skipped)
- Missing: Splitting App.tsx (27 store subscriptions, 11 effects) and memo of RoomPlan/Panels are not built.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Split App.tsx and memoise the heavy children?
- Suggested pick: Split along the existing pages after ADR-222 makes them lazy (estimate: effort +20 %, value +5 %)
- Work: Medium
- Impact: Low-medium

### G-501: The catalog PDF extractor tests run nowhere

- Status: Done (PR #329, N388)
- Origin: ADR-237 Out of scope, 2026-11-07 (architecture review I-19)
- Missing: tools/catalog/test_extract_pdf.py imports extract_pdf.py, which imports pdfplumber at module top (line 21), so it cannot run in CI without installing pdfplumber.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Install pdfplumber in CI (a Python dependency the app does not use) or make the import lazy so the tests run without it?
- Suggested pick: Make the pdfplumber import lazy in the functions that need it and run the tests that do not (estimate: effort +5 %, value +2 %)
- Work: Low
- Impact: Low

### G-502: No frame-time profile of the 3D viewer

- Status: Done (N395)
- Origin: ADR-238 Out of scope, 2026-11-07 (architecture review I-20)
- Missing: ADR-238's saving is reasoned from object counts; no browser profile of frame time on a 20-piece room was taken before or after.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Profile the viewer in Chromium before and after ADR-238?
- Suggested pick: Record draw calls and frame time in the browser find-it run (estimate: effort +5 %, value +2 %)
- Work: Low
- Impact: Low

### G-505: Some diagnostic codes still cover more than one wording

- Status: Done (N396)
- Origin: ADR-225 implementation, 2026-11-07 (architecture review I-07)
- Missing: Six codes keep more than one wording because Claude judged each one problem (SAME_PROBLEM in tests/diagnostic-codes.test.ts); the closest calls are outside-room (through a wall vs taller than the room, one repair family in repairs.ts), room-island (walkway missing/invalid vs rectangle room vs room too small), worktop-corner-joint (no joint vs butt joint without the part that runs through), worktop-edge-size (no size vs too large), drawer-low (all drawers vs one box) and corner-size (diagonal, blind and L corner sizes). Splitting them changes what repairs.ts, RoomFill.tsx and the tests key on.
- Request: current code structure/architecture modularity and overall design analysis ... complete code quality critique and suggest architectural improvements ... No regressions shall be introduced, ensure before and after testing tdd style
- Questions: Should any of these codes be split further, and if so should repairs and the Fill the room steps treat the new codes like the old one?
- Suggested pick: Split outside-room into outside-room and taller-than-room with repairs keyed on both, and room-island's rectangle and too-small cases, in a follow-up ADR (estimate: effort +10 %, value +3 %)
- Work: Low
- Impact: Low

### G-506: Duplicate backlog id D02

- Status: Done (N299)
- Origin: UI audit, 2026-11-15
- Missing: docs/backlog.md has two rows with id D02 (the ADR-029 row and the Built in the app row)
- Request: Highlight full list of things out of place from claude.md or settings
- Questions: Which row keeps D02 and which gets the next free D id, given the never-renumber rule?
- Suggested pick: Give the Built in the app row the next free D id and update its citations (estimate: effort +5 %, value +5 %)
- Work: Low
- Impact: Low
- Necessity: Low

### G-507: Auto-merge not tried on this repo

- Status: Done (N495, 2026-12-07: auto-merge is enabled: PR #419 got auto-merge (squash) through the API, waited for CI and merged by itself as a38a579; PR #421 likewise)
- Origin: Flow modes, 2026-11-15
- Missing: The cloud landing path for ff and auto (ready PR plus auto-merge) was never run. Checked 2026-11-15 (enable_pr_auto_merge on PR #219): GitHub answered "Auto-merge is not enabled for this repository"; branch protection is unchecked. Checked again 2026-11-16 on PR #248 (ready, CI green): same answer; the user must turn on Settings → General → Pull Requests → Allow auto-merge. Burst automerge merged #248 by hand instead
- Request: Suggest best approach to include a auto-pilot fast forward and the normal flow.
- Questions: Is Allow auto-merge enabled on the repository, and which checks are required?
- Suggested pick: Enable Allow auto-merge, then test on one ready docs-only PR (estimate: effort +5 %, value +10 %)
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-508: UI flow audit report not written

- Status: Done (N301)
- Origin: UI audit prompt, 2026-11-14
- Missing: The full UI/UX flow-mapping report (architecture, layout at 390 and 1280 px, component positions, flows, findings rated against WCAG 2.2 AA and Nielsen heuristics) was not produced; the capture tool is ready
- Request: Apl to explain the ui architecture, layout, placed, screen wiewport on mobile and desktop, components positions ... Full report ... to be prepared for a professional architect and the leading auditor company to optimize existing flows.
- Questions: Report location: repo file, Doc, or Artifact for the auditors?
- Suggested pick: Repo file under docs/research with the capture screenshots committed (estimate: effort +100 %, value +40 %)
- Work: High
- Impact: Medium
- Necessity: Medium

### G-509: UI audit does not cover 3D, the wizard steps, other dialogs, dark theme or saved-data states

- Status: Done (N444)
- Origin: UI flow audit, 2026-11-15 (G-508)
- Missing: Pass 3 (N317) captured the 3D view, the Information and Gaps pages, signed-out Account, Share and Assistant (from a placeholder-backend build), and a seeded project (plan, piece list, Settings, results, room tools): 96 screens, 12,560 texts read for contrast; F-11 and F-18 checked line by line. Still not covered: signed-in Account, making and stopping share links and Assistant replies (need a real account and remote requests), error and repair states in the browser, drag and placement gestures, Move mode, Render and AR export. The Research page no longer exists (#227).
- Request: Apl to explain the ui architecture, layout, placed, screen wiewport on mobile and desktop, components positions ... Full report with details and behaviour of those details in the UIUX perspective to be prepared for a professional architect and the leading auditor company to optimize existing flows.
- Questions: Should a second pass seed saved projects and capture the wizard, Settings, Material, the 3D view and the dark theme?
- Suggested pick: A second capture pass with a seeded project, the wizard steps, Settings, Material and dark theme, plus a citation check of the Reported findings (estimate: effort +40 %, value +30 %)
- Work: Medium
- Impact: Medium
- Necessity: Medium
- Note: 2026-11-27 (N444): the suggested pick is done. Second capture pass on the app's phone default (canvas editor): `tools/capture/flows.mjs` (empty project, Settings, Material, the 8 wizard steps; 390 and 1280 px, light and dark; 44 states, none skipped), `tools/capture/contrast.mjs` (32 states, 3,734 texts, 0 below AA) and `tools/capture/flows3.mjs` (seeded project with two pieces, room, 3D, results, pages, signed-out online screens; 96 states, via N443). Citation check of every [R] finding (F-06, F-07, F-11, F-12, F-13, F-14, F-15, F-17, F-18, F-19) with today's file:line, and a new finding F-31 (the 3D ⋯ menu clipped at 390 px): `docs/research/2026-11-15-ui-flow-audit.md` section 13. Remainder, for a new gap (no G id given here): signed-in Account, making and stopping share links, Assistant replies and any check on the published site need a real account or the live URL; error and repair states seen in the browser, placing and dragging, Move mode, Render and AR export need scripted gestures or a design with errors; F-31 is not fixed.

### G-510: Fix the 38 failing browser find-it scripts (ADR-272 to ADR-278)

- Status: Done (N321)
- Origin: ADR-272 to ADR-278, user 2026-11-16: "create a fixing plan of batches of adrs"
- Missing: The 38 browser find-it scripts that fail in pnpm regress are not fixed; the seven ADRs only plan the fixes.
- Request: For all failures, no skipping, all, create a fixing plan of batches of adrs; 6 per adr, all adrs in 1 pr, merged.
- Questions: none
- Suggested pick: Build ADR-272 to ADR-278 one after another with next-adr, each verified with pnpm regress at --jobs=1
- Work: High
- Impact: Medium
- Necessity: Medium
- Note: 2026-11-16: found already built. ADR-272 to ADR-278 shipped with PRs #257 to #264, each run `--jobs=1` (backlog N304 to N310, evidence from documents, not re-run in full today). Re-run today on a fresh `pnpm build:ci`: `pnpm regress tools/arrange/ tools/catalog-compact/ tools/count-stepper/ tools/critique-bugs/` 4/4 scripts passed.

### G-511: Catalog Brands and Saved lists are not paginated

- Status: Done (N311)
- Origin: Catalog pagination, 2026-11-15
- Missing: Only the Templates source is paginated; the Brands decor list and the Saved list render every row.
- Request: 1 yes (paginate the Catalog page in the app)
- Questions: Do the Brands and Saved lists need pagination too, or are they short enough?
- Suggested pick: Measure their length with a seeded device first; paginate only if long (estimate: effort +5 %, value +5 %)
- Work: Low
- Impact: Low
- Necessity: Low

### G-512: tools/catalog-compact has 6 failing checks on main

- Status: Done (N313)
- Origin: Catalog paging baseline run, 2026-11-16 (N311)
- Missing: tools/catalog-compact/find-it.mjs fails 6 checks on main and on the paged catalog alike: item card tags on one meta line, unclipped (183 cards, 64 off on main), and cards whose More/Less text no longer matches after a resize and whose cut lines do not read in full after More, at 390 and 1280 px. ADR-272 (Pending), batch 1 of 7, also repairs this script; check it before building a second fix.
- Request: Implement f9 fulkly, you pick numbers
- Questions: Are these three checks still the intended rule, or did a later card layout change make them stale?
- Suggested pick: Check each against the current card layout and fix the cards or the script (estimate: effort +15 %, value +10 %)
- Work: Low-medium
- Impact: Low
- Necessity: Low

### G-513: Catalog pagination at 12 families per group does not shorten the page

- Status: Done (N311)
- Origin: Catalog pagination, 2026-11-15 (F-09)
- Missing: Per-group Show more at 12 families keeps the Catalog page at 27,738 px (390 px) and 14,151 px (1280 px, was 15,128): most groups have 12 or fewer families and the height comes from their variant cards (27 to 44 cards in a group of 12). The code, Russian text and 8 find-it tests are committed on the session branch but not merged.
- Request: 1 yes (paginate the Catalog page in the app, per-group Show more)
- Questions: Page size per group: 4 families (about 45 % shorter, estimate), 6 (about 30 %), or drop the change?
- Suggested pick: 4 families per group, then measure the page height again (estimate: effort +10 %, value +30 %)
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-514: The gaps Stop hook can still be passed by citing any G id

- Status: Done (N318)
- Origin: Gaps hook skip-vector review, 2026-11-16 (N312)
- Missing: After N312 a reply that lists skips passes the hook if it contains any G-NNN token, even an old or unrelated one, or none of the trigger wordings; the hook also stays silent on any error and blocks only once per stop (stop_hook_active).
- Request: Fix the gaps force skip vector
- Questions: Should the hook check that each skip in the reply cites a G id that exists in docs/adr/GAPS.md or GAPS-archive.md and was added in this session?
- Suggested pick: Check that every G id cited exists in the ledger or archive; keep the one-block rule (estimate: effort +10 %, value +10 %)
- Work: Low

### G-515: Find-it tests for ADR-265, 268, 269, 270 (burst debt)

- Status: Done (N320)
- Origin: Burst run 2026-11-16 (ADR-265, 268, 269, 270)
- Missing: No find-it test was written for the four ADRs: the cut-sheet warning list, the Structure tree, hover/Ctrl-click/pin, and enter/focus (browser script for ADR-270).
- Request: Build ADR-265, 268, 269 and 270 in burst mode, which skips find-it tests.
- Questions: None: say catch up to pay the debt.
- Suggested pick: Run the catch-up skill: jsdom find-it for 265, 268, 269 and tools/*/find-it.mjs for 270.
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-516: Warnings on the cut sheet: free-text data words stay in the app language

- Status: Done (N324, branch fix-g516)
- Origin: ADR-265 D18-F6 build 2026-11-16
- Missing: Data words inside a warning (hardware names, family names, the what param of hardware-to-choose) go through tr() and stay in the app language; a warning text built outside t()/tx() with a literal key is not caught by the key scan.
- Request: Print each cut-sheet warning in the print language (ADR-265).
- Questions: Should hardware and family names get print-language entries?
- Suggested pick: Add print entries for the named data words and extend the scan to dynamic sites.
- Work: Medium
- Impact: Low
- Necessity: Low

### G-517: The reply-length and id-collision hooks have bypasses

- Status: Done (N399)
- Origin: Behavior audit findings 1 and 2, 2026-11-16 (N315)
- Missing: The reply-length hook blocks once per stop and a reply that opens with [long] passes (kept as is, the suggested pick, 2026-11-16). The id check is now hard: the CI job `id-check` runs it on every pull request and the hook falls back to the last fetched origin/main offline (N316). Neither hook nor the CI job was observed catching a real collision.
- Request: Enforce #1 and #2 now
- Questions: Should the length hook also check the reply against the user's last message (a report was asked), and should the id check also run in CI against the merge ref?
- Suggested pick: Run the id check in CI on the pull request (git fetch origin main, same script); keep the length hook as it is (estimate: effort +10 %, value +15 %)
- Work: Low
- Impact: Medium
- Necessity: Low

### G-518: Audit pass 3 findings F-24 to F-30 not fixed

- Status: Done (N319)
- Origin: UI audit pass 3, 2026-11-16 (G-509, N317)
- Missing: Findings of docs/research/2026-11-15-ui-flow-audit.md section 12 still reported, not fixed: F-26 5-6 px plan labels at 390 px, F-27 signed-out Assistant flow, F-28 no Retry on a failed share link, F-29 no current place on Information and Gaps, F-30 3D tool row wraps over the scene. F-24 and F-25 are fixed (N318).
- Request: Parallel execution of G-517, G-509, G-507
- Questions: Which findings to fix, and in what order?
- Suggested pick: Fix F-24 first (same fix as F-20), then F-25 and F-29
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-519: Esc in the Save as project template form also closes Settings on a phone

- Status: Done (N318)
- Origin: ADR-275, 2026-11-16, found while repairing tools/project-actions/find-it.mjs
- Missing: At 390 px one Escape in the Save as project template form closes the form and the Settings dialog behind it; the script expected Settings to stay open, as it does after Cancel. Not checked on a desktop width in a browser (unverified).
- Request: Repair browser find-it scripts, batch 4 of 7 (user 2026-11-16)
- Questions: Should Esc close only the form, as Cancel does?
- Suggested pick: Close only the form
- Work: Low
- Impact: Low
- Necessity: Low

### G-520: ADR-265 is oversized and needs a split before it can be built

- Status: Done (withdrawn 2026-11-16: ADR-265 was already built with every Done-when item ticked; it only needed `ship-adr`, run in the same change)
- Origin: Burst run of the pending ADRs, 2026-11-16
- Missing: ADR-265 (UI audit, Language) is 120 lines and 14515 bytes with 8 Done-when items, over the 110-line and 6.5 KB limit (OVERSIZED=1). Splitting into more ADRs needs the user's explicit approval (CLAUDE.md, General conduct 5), so it was not built.
- Request: Proceed with sequential burst execution of all next adrs
- Questions: Split ADR-265 into smaller ADRs, and into how many?
- Suggested pick: Split into 2 ADRs by area
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-521: Warnings on the cut sheet: piece, board and hardware names inside a warning stay in the app language

- Status: Done (N425)
- Origin: G-516 fix, 2026-11-16 (N324)
- Missing: G-516 prints part labels in the print language. A piece name ({name}), a board name ({board}) and a hardware name inside a warning still print as the app made them: a piece name needs its Design (printPieceName), board and hardware names have no print entries.
- Request: Print each cut-sheet warning in the print language (ADR-265).
- Questions: Should board and hardware names get Romanian, Russian and English print entries (a judgement on names, ADR-010)?
- Suggested pick: Pass the Design with the warning and add print entries for built-in board and hardware names.
- Work: Medium
- Impact: Low
- Necessity: Low

### G-522: F-04 Move and Adjust reasons not proved in a real browser

- Status: Done (N329)
- Origin: N326 (audit F-04), burst
- Missing: The 3D toolbar lines 'Turn off Exploded 3D to move pieces' and '...to adjust a wall picture' are proved only on src/viewer/ExplodedWhy.tsx in jsdom (the viewer is stubbed); not found in the real 3D view at 390 and 1280 px.
- Request: Prove each with a jsdom find-it test that fails before the fix (the reason is found by visible text at 390 and 1280 px).
- Questions: None.
- Suggested pick: Add tools/<area>/find-it.mjs against the production build in Chromium: turn on Exploded 3D, find the two lines by text at 390 and 1280 px; also check the added line does not overflow the toolbar. Effort Low-medium, value Low-medium.
- Work: Low-medium
- Impact: Low-medium
- Necessity: Low

### G-523: Two backlog rows share id N326

- Status: Done (2026-12-10, N552: user pick "Suffix the second row": the later row of N164, N281, N302 and N326 is N164b, N281b, N302b and N326b; the first keeps its id; scripts/check-docs.py accepts a one-letter suffix and fails any repeated id; pnpm docs:check passes)
- Origin: Docs session 2026-11-16 (N327)
- Missing: Two backlog rows share id N326 (More menu F-01/F-02 and disabled reasons F-04); ids are never renumbered, so the clash needs the user's decision
- Request: Docs: mark fixed audit findings; F-11
- Questions: Which N326 row keeps the id, or is a new id given to the second?
- Suggested pick: Leave both as they are until the user decides
- Work: Low
- Impact: Low

### G-524: verify.sh fails two Commands rows

- Status: Done (fd36837)
- Origin: Catch-up 2026-11-17 (N330)
- Missing: verify.sh could not run the Related tests and Test rows: it kept the text after the closing backtick of a Commands cell, and did not fill <changed files>
- Request: Run it (catch-up of the burst debt, all in 1 PR, cover every gap added on the way)
- Questions: none
- Suggested pick: Read the first code span of the cell and fill <changed files> from git diff against origin/main (built, commit fd36837)

### G-525: Browser scripts stale after N318 and N319

- Status: Done (fd36837)
- Origin: Catch-up 2026-11-17 (N330), skip-review gap 2
- Missing: Four of the 84 browser scripts failed after later UI changes: home and project-actions raced the page under load, look-render and wall-picture-fit followed an Options menu and a tool row that N318 and N319 changed
- Request: Run it (catch-up of the burst debt, all in 1 PR, cover every gap added on the way)
- Questions: none
- Suggested pick: Wait for the element in the two racing scripts, follow the new Options menu and compare the scene below the tool row in the other two (built, commit fd36837)

### G-526: docs:check allows repeated backlog ids

- Status: Done (fd36837)
- Origin: Catch-up 2026-11-17 (N330), skip-review gap 3
- Missing: docs:check did not reject a backlog id used by two rows
- Request: Run it (catch-up of the burst debt, all in 1 PR, cover every gap added on the way)
- Questions: none
- Suggested pick: A repeated id fails docs:check except N164, N281, N302 and N326, which are listed (built, commit fd36837)

### G-527: Three more backlog ids shared by two rows

- Status: Done (2026-12-10, N552: user pick "Suffix the second row": the later row of N164, N281, N302 and N326 is N164b, N281b, N302b and N326b; the first keeps its id; scripts/check-docs.py accepts a one-letter suffix and fails any repeated id; pnpm docs:check passes)
- Origin: Catch-up 2026-11-17 (N330), skip-review gap 3
- Missing: Backlog ids N164, N281 and N302 are each used by two rows (G-523 covers N326); ids are never renumbered, so the clash needs the user's decision
- Request: Run it (catch-up of the burst debt, all in 1 PR, cover every gap added on the way)
- Questions: Which row keeps each of N164, N281 and N302, or does the second get a new id?
- Suggested pick: Leave the ids as they are and keep the listed exceptions in scripts/check-docs.py until the user decides

### G-528: Live-verify blocked from the sandbox

- Status: Done (catch-up 2026-11-26: every row it named was live-verified in Chromium against the published site with its browser find-it script or tools/catch-up/live-verify.mjs; the four markers left, N324, N356, N357, N359, now name their own blockers)
- Origin: Catch-up 2026-11-17 (N330)
- Missing: Live-verify of the logged changes: the sandbox reaches the published site now (200, 2026-11-17, N333) and 21 rows are paid. 13 rows keep a marker (N274, N286, N287, N288, N311, N318, N319, N302, N324, N329, N326, N325, N326): their changes need a flow the live script does not drive (a project with pieces, the print preview, the wizard, the 3D view), so no visible text was found for them yet.
- Request: Run it (catch-up of the burst debt, all in 1 PR, cover every gap added on the way)
- Questions: Can the live check run from your computer, or should the desktop browser be linked to a session?
- Suggested pick: Run the browser scripts of the logged rows against the live URL after the pull request is deployed

### G-529: Main CI red after the navbar change (234f34d)

- Status: Done (N495, 2026-12-07: obsolete: tests/find-it/accounts.test.tsx passes (2 tests), CI green on main a38a579 (run 47868811254); the browser scripts were repaired under G-600 and G-662)
- Origin: Catch-up 2026-11-17 (N330), PR #281 CI
- Missing: main commit 234f34d (Simplify the navbar: merge sync into Account, rename to Cut List, move Gaps to Information) made CI red on main: tests/find-it/accounts.test.tsx fails at 1280 and 390 px (no button named Your account, Uploading…, … In your account). The same failure is in PR #281 (test shard 3 and verify) although this PR does not touch it. The browser scripts were verified on d189439, before that commit, and were not re-run against it. Cost: M
- Request: Run it (catch-up of the burst debt, all in 1 PR, cover every gap added on the way)
- Questions: Fix tests/find-it/accounts.test.tsx and the browser scripts for the new navbar in a separate change?
- Suggested pick: Update the accounts find-it test to the merged Account button, then run pnpm regress against main (not built here: the cause is the navbar change, not this pull request)

### G-530: Value cycle build, variables, project in core

- Status: Done (N420)
- Origin: architect-review 2026-11-17
- Missing: src/core/build.ts imports ./variables (build.ts:11), variables.ts:22 imports ./project, project.ts:8 imports ./build: a value-import cycle through a model file. ADR-219 and tests/core-boundary.test.ts only block a direct ./project import from model files, so the cycle passes. 20 more value cycles exist (14 around project.ts, i18n/print and ro, 5 in ui, Viewer3D and ViewerScene).
- Request: Recotd to gaps, the fix all items (architect-review run 2026-11-17)
- Questions: Break the cycle in the code (move the shared pieces out of variables.ts) or widen the ADR-219 rule to cover transitive imports?
- Suggested pick: Decide with a new ADR; the model files are build.ts, cabinet.ts and the others listed in eslint.config.js
- Work: Medium
- Impact: Medium
- Necessity: Low-medium
- Note: User 2026-11-27: "Break it in code" (no ADR; add a transitive-cycle check).

### G-531: Stale numbers and line references in architecture.md

- Status: Done (b0f19100)
- Origin: architect-review 2026-11-17
- Missing: docs/architecture.md:19 says Dexie v1 (code: versions 1 to 12, src/persist/db.ts:96-208); :58-59 says src/core has 158 files (recursive count 149); the Shell section cites App.tsx modes 851-870 and main 912-914 (now 831 and 898) and styles.css:4992 and 5063-5065 (places nav is now at 4843).
- Request: Recotd to gaps, the fix all items (architect-review run 2026-11-17)
- Questions: None
- Suggested pick: Correct the three statements and the stale line references in one docs change (built, commit b0f19100)
- Work: Low
- Impact: Low
- Necessity: Low

### G-532: CLAUDE.md layout omits src/shared

- Status: Done (b0f19100)
- Origin: architect-review 2026-11-17
- Missing: The Repository layout in CLAUDE.md lists src/core, store, persist, ui, viewer and online but not src/shared (planDrag.ts, renderSupport.ts), which ui and viewer import and the ADR-219 test covers.
- Request: Recotd to gaps, the fix all items (architect-review run 2026-11-17)
- Questions: None
- Suggested pick: Add one layout line for src/shared to CLAUDE.md and the architecture diagram (built, commit b0f19100)
- Work: Low
- Impact: Low
- Necessity: Low

### G-533: react-hooks warning at Gaps.tsx:108

- Status: Done (b0f19100)
- Origin: architect-review 2026-11-17
- Missing: pnpm lint exits 0 with one warning: src/ui/Gaps.tsx:108 useEffect has a missing dependency 'write'.
- Request: Recotd to gaps, the fix all items (architect-review run 2026-11-17)
- Questions: None
- Suggested pick: Add write to the dependency array or make it stable, then run pnpm lint (built, commit b0f19100)
- Work: Low
- Impact: Low
- Necessity: Low

### G-534: Architecture checks the review could not cover

- Status: Done (N439)
- Note: 2026-11-27 (N439): every listed check was run or read and recorded in `docs/research/2026-11-27-architecture-checks.md`: 160 rounding calls in src/core classified (159 conform; defect D1: diagonal corner doors at `src/core/corner.ts`:341 leave up to n − 1 mm unshared, e.g. width 901 with two doors gives 238 + 238 on a 477 mm opening; described, not fixed); build.ts checks present (no committed test fires `non-integer` or `zero-size`); FUZZ_N=30000 9/9 pass; ADR-085 card within its exception (count-stepper find-it 44/44); CSP and service worker tests pass on a fresh build; assistant function read (no defect); 3D chunks load only when 3D is shown, at 1280 and 390 px.
- Origin: architect-review 2026-11-17
- Missing: Not checked: integer millimetres across the 161 Math.round, floor and trunc calls in src/core (ADR-003); the integer, size and thickness checks in src/core/build.ts above line 150 (ADR-008); the 30000-case fuzz run; the quick-count card exception (ADR-085); the service worker and content security policy; supabase/functions/assistant; runtime lazy mount of the 3D view.
- Request: Recotd to gaps, the fix all items (architect-review run 2026-11-17)
- Questions: None
- Suggested pick: Run each check and record its result in a dated report under docs/research
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-535: F-29 half fixed: the Gaps page marks no current place

- Status: Done (N386, 2026-11-26: on the Gaps page More and Information are marked as the current place, src/ui/App.tsx; tests/find-it/more-current-page.test.tsx 2 passed)
- Origin: Catch-up live-verify, 2026-11-17 (N333)
- Missing: N319 says More is marked as the current place on Information and Gaps. On the live site, #info marks the More button (aria-current=page); #gaps does not (aria-current absent, and the More menu has no Gaps item), because App.tsx passes current only for the info page.
- Request: Catch up
- Questions: Which control marks the current place on the Gaps page, now that Gaps is reached from the Information page?
- Suggested pick: Mark More as current on Gaps too and say it in the page's back link or heading context (estimate: effort +5 %, value +5 %)
- Work: Low
- Impact: Low
- Necessity: Low

### G-536: Seller pictures load by default against the written network rule (bug-hunt H-1)

- Status: Done (user 2026-12-12 "Off until opted in": ADR-320, Show seller pictures (online) starts off, N556; tests/find-it/seller-pictures.test.tsx passes)
- Origin: bug-hunt 2026-11-17 H-1, .tmp/current/bug-hunting-report.md
- Missing: CLAUDE.md network rule does not name the ADR-161 seller-picture exception; src/ui/ProductPicker.tsx:56 defaults pictures on
- Request: Reconcile the rule with ADR-161 or change the default to off
- Questions: Keep pictures on by default (ADR-161), or make them opt-in?
- Suggested pick: ADR for the exception, or change the default (user decides)
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-537: Print path does not translate built-in material name 'Worktop 38' (bug-hunt M-1 follow-up)

- Status: Done (already built in N408: `printBoardName` in the printed sheet, parts CSV and shopping list, `tests/print-board-names.test.tsx`)
- Origin: bug-hunt 2026-11-17 M-1
- Missing: Russian entry added for the UI (data-parts.ts). Print paths still show the English name: src/core/ro.ts:408, src/ui/PrintSheet.tsx:103,301,323, src/core/shopping.ts:162; print.ts:49-53 says print never looks up names
- Request: Translate built-in material names on print
- Questions: Translate built-in names in print and CSV, or keep them as stored?
- Suggested pick: Call-site change across PrintSheet, ro.ts, shopping.ts (user decides)
- Work: Medium
- Impact: Low
- Necessity: Low
- Note: User 2026-11-27: "Translate on print".

### G-538: Box-centre arithmetic left in UI and viewer sites with a different formula (bug-hunt L-2 skipped sites)

- Status: Done (PR #329, N388)
- Origin: bug-hunt 2026-11-17 L-2
- Missing: Not moved to boxCentre: Elevation.tsx:380-381, RoomDrawings.tsx:951, ViewerScene.tsx:486,581,807,824, AR.tsx:928, arPlace.ts:187,313; core call sites selectPath.ts, project.ts:1145, fusion.ts:68, selection.ts:136, snapshot.ts:242, projectProfiles.ts:176
- Request: Move remaining centre arithmetic to boxCentre
- Questions: Include core call sites in a follow-up?
- Suggested pick: Follow-up change, each site checked for its formula
- Work: Low
- Impact: Low
- Necessity: Low

### G-539: Russian key conflicts with different wording (reuse H1)

- Status: Done (N586: one wording per key, guarded by `packages/i18n/tests/one-wording.test.ts`, 2026-12-23)
- Origin: reuse health 2026-11-18 H1, .tmp/current/reuse-hunting-report.md
- Missing: 10 keys defined twice with different Russian values: width (editors.ts:300 vs project.ts:325), More 3D actions (prints.ts:27 vs surfaces.ts:39), and 8 data keys in data-parts, data-catalog, data-wizard
- Request: Pick one Russian wording per key or use @@context keys
- Questions: Which Russian wording for each conflicting key?
- Suggested pick: User picks wording (excluded from the fix)
- Work: Low
- Impact: Low
- Necessity: Low

### G-542: Picture and row validation on file import and restore (security M-1, M-4)

- Status: Done (built in N407; N536 re-run 2026-12-09: tests/backup.test.ts 'restore checks each row against its table (G-542)' and tests/picture-import.test.ts pass)
- Origin: security health 2026-11-18 M-1, M-4, .tmp/current/security-scan-report.md
- Missing: File pictures stored without decoding or re-encoding (src/persist/images.ts:128); backup restore inserts non-design rows with only a string check (src/core/backup.ts:211-219)
- Request: Route file pictures through the decode/re-encode path; validate rows per table
- Questions: Approach for stricter picture and row validation on import and restore?
- Suggested pick: User approves approach (ADR-011 implication)
- Work: Medium
- Impact: Medium
- Necessity: Medium
- Note: User 2026-11-27: re-encode file pictures through the decode path and validate restored rows per table.

### G-544: Security low items: migration grants, workflow pins, dev dependency advisories, localhost redirect (security L-2, L-4, L-5, L-6)

- Status: Done (N410)
- Origin: security health 2026-11-18 L-2, L-4, L-5, L-6
- Missing: L-2 records write grant (supabase/migrations/20261028000000_accounts.sql:100); L-4 workflow actions pinned to tags and CLI latest (.github/workflows/deploy-assistant.yml:34); L-5 dev-only advisories (see dependency health); L-6 localhost redirect in supabase/config.toml:164
- Request: Route writes through save_record; pin actions to SHAs; upgrade dev deps; remove localhost redirect outside dev
- Questions: Approve migration and workflow changes?
- Suggested pick: User decides per item
- Work: Medium
- Impact: Low
- Necessity: Low
- Note: User 2026-11-27: fix L-6, L-5 and L-2 (L-4 done in G-566); applying the L-2 migration to a live project still needs G-277.

### G-546: MAX_SHELVES and MAX_DRAWERS have two values (dead-code finding, intent unconfirmed)

- Status: Done (2026-12-12, N554: user picks "One limit: 12/10" and "Load, then warn": the model reports more than 12 shelves or 10 drawers in a space as an error (shelf-count, drawer-count) that blocks export; saved and imported designs with more still load; one definition in src/core/limits.ts; tests/core.test.ts 63/63, tests/constructions.test.ts 38/38, related 3124 tests, fuzz 9/9)
- Origin: cleanup health 2026-11-18, .tmp/current/dead-code-report.md items 2-3
- Missing: src/core/design.ts:755-757 exports MAX_SHELVES=50, MAX_DRAWERS=20; src/core/counts.ts:32-33 has private 12 and 10. Export removed only; values kept
- Request: Confirm which limit each name means, then merge or rename
- Questions: The user picked one limit, 12 shelves and 10 drawers (2026-12-10). The design check (src/core/design.ts, 50/20) also gates loading saved and imported designs, so lowering it would make designs with 13-50 shelves or 11-20 drawers fail to load: a design-document change (ADR-011). Write an ADR that lowers it with a migration (clamp or split), or limit only the editors?
- Suggested pick: User decides
- Work: Low
- Impact: Low
- Necessity: Low

### G-547: H1 leftovers: Seating, Sleeping and lying, stored Wardrobe name (context-key pass)

- Status: Done (already built in N409: `categoryLabel` and `functionLabel`, `tests/category-labels.test.ts`)
- Origin: reuse health 2026-11-18 H1, context-key pass
- Missing: FUNCTION_LABEL (src/core/catalog/types.ts:23-24) is stored in designs as catalog.category (src/core/wizard/steps.ts:358-362); stored Wardrobe names (storage.ts:56, registry.ts:136). Plain keys Seating and Sleeping and lying keep two Russian wordings in data-catalog and data-wizard
- Request: Separate stored labels from display labels, then tag
- Questions: Change stored category labels, or keep them as they are?
- Suggested pick: User decides (stored data)
- Work: Medium
- Impact: Low
- Necessity: Low
- Note: User 2026-11-27: "Display-only mapping" (stored values unchanged).

### G-548: The types.ts and project.ts hubs are not split

- Status: Done (N449)
- Origin: ADR-279 Out of scope, 2026-11-19 (Claude, under the user's autopilot)
- Missing: src/core/types.ts (141 importers) and src/core/project.ts (2614 lines, 83 importers) are hubs; a kernel package cannot be cut while every domain imports them
- Request: This repo and architecture structure seems to be way too interdependent
- Questions: Split types.ts by domain, and project.ts into project model, validation and templates?
- Suggested pick: Split types.ts into kernel types plus one type file per domain; split project.ts along its existing projectX siblings (estimate: effort +20 %, value +15 %)
- Work: Medium
- Impact: Medium
- Note: User 2026-11-27: "Split as picked".

### G-550: Audit advisories left after dependency health

- Status: Done (N410)
- Origin: catch-up 2026-11-19, pnpm audit
- Missing: pnpm audit: 2 critical (tinypool via vitest 3, prototype pollution RCE), 3 moderate (vitest, @vitest/mocker x2). Fix needs vitest 4, blocked by G-545. Also missing from G-545: plugin-react 6.3.0 upgrade
- Request: Upgrade vitest to a patched version, then re-run pnpm audit
- Questions: Do the vitest 4 fix (seller-pictures BASE_URL expectation) now?
- Suggested pick: Fix vitest 4 first
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-551: N343 find-it marker cannot be met

- Status: Done (N495, 2026-12-07: obsolete: three-mesh-bvh is already 0.9.18 (package.json:50, pnpm-lock.yaml:2843), so the peer warning is gone)
- Origin: catch-up 2026-11-19, N343 marker
- Missing: N343 find-it marker is mis-specified: the three-mesh-bvh peer warning (installed 0.9.16, pathtracer wants >=0.9.17) is an install message, not visible UI text. Evidence: pnpm-lock.yaml:2838. 0.9.17 and 0.9.18 exist on npm
- Request: Replace the N343 find-it marker with a lockfile check, or bump three-mesh-bvh
- Questions: Approve the three-mesh-bvh bump to 0.9.18?
- Suggested pick: Ask user to approve the bump
- Work: Low
- Impact: Low
- Necessity: Low

### G-552: look-render find-it incomplete in sandbox

- Status: Done (N398)
- Origin: catch-up 2026-11-19, tools/look-render/find-it.mjs
- Missing: Script ran 14 PASS, 0 FAIL, then waited over 280 s for 'Save PNG' (256 path-tracer samples in software GL); end of run unverified
- Request: Run tools/look-render/find-it.mjs to the end with a longer timeout or a GPU browser
- Questions: Is a lower sample count in the script acceptable?
- Suggested pick: Run with a longer timeout
- Work: Low
- Impact: Low
- Necessity: Low

### G-553: Live-verify for the Common thickness picker (N350)

- Status: Done (N495, 2026-12-07: live-verified by me in Chromium on the published URL at 1280 and 390 px: Settings › Boards, sheets and saw cut shows "Common thickness (mm)" with 16/18/22, a pick of 22 sets Thickness to 22, no page errors)
- Origin: N350, burst 2026-11-19
- Missing: live-verify after merge (find-it paid: tests/find-it/common-thickness.test.tsx)
- Request: Add 16 and 22 mm PAL thickness choices
- Questions: None
- Suggested pick: open the live URL after merge and find "Common thickness (mm)"
- Work: Low
- Impact: Low
- Necessity: Medium

### G-554: Live-verify the i18n package move (N351)

- Status: Done (N495, 2026-12-07: live-verified by me in Chromium on the published URL at 1280 and 390 px: More › Language › Русский turns the UI Russian ("Проекты", "Каталог", "Редактор"); Print language stays Română (pressed), no page errors)
- Origin: N351, ADR-280, burst 2026-11-19
- Missing: Open the live URL after deploy and switch More › Language to Русский; check a printed sheet is Romanian
- Request: Continue ADR-279 split
- Questions: None
- Suggested pick: Open the live URL after merge and switch the language
- Work: Low
- Impact: Low
- Necessity: Medium

### G-555: Catalog tiles: layout not seen in a browser

- Status: Done (N495, 2026-12-07: live-verified by me in Chromium on the published URL: catalog-finder 46/46, catalog-drop-3d 12/12, shapes 74/74, template-revision 34/34, catalog-flows 34/35 (the one failure is the page height, G-685))
- Origin: N352, user request 2026-11-19 (catalog redesign)
- Missing: live-verify only. Paid 2026-11-20 on the production build (Chromium): `pnpm regress catalog`, `shapes` and `template-revision` pass; 2 columns at 390 px, 4 at 1280 px, no sideways scroll; Wardrobe tiles seen in screenshots. Not done: the published URL
- Request: After deploy, open the live Catalog and find the Wardrobe tiles (picture, name, size; no Add button)
- Questions: none
- Suggested pick: Run pnpm regress when the user asks (browser-on-demand)
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-556: Browser scripts editor-modes and ui-polish fail on main

- Status: Done (N442)
- Origin: N352, found by pnpm regress 2026-11-20
- Missing: tools/editor-modes/find-it.mjs fails at 390 px 'places Editor · Cut list visible'; tools/ui-polish/find-it.mjs fails at 390 px 'phone bar shows Furniture Builder', 'brand visible on the Catalog page', 'Projects rows: buttons on the row line'. Both fail the same on the commit before PR 299, so not caused by it
- Request: Repair both scripts or the app, whichever is stale
- Questions: none
- Suggested pick: Repair the scripts against the current UI
- Work: Medium
- Impact: Low
- Necessity: Low
- Note: 2026-11-27 (N442): both scripts pass against `pnpm build` + `vite preview` (editor-modes 164/164, ui-polish 52/52). The 'places Editor · Cut list' and brand checks were already brought to the current UI (234f34d rename, N404); editor-modes still timed out on the catalog's `Add …` button since the finder became the default (G-582), fixed by opening the grouped catalog (`fb:catalogFinder` off) as N402 did. No app bug found.

### G-558: Mirrored cabinet: outer front width differs by 1 mm with odd board thickness

- Status: Done (ADR-281)
- Origin: ADR-281 build: tests/fuzz.test.ts mirror fuzz (ADR-205) failed after the catalog grew
- Missing: A half-style cabinet with an odd body thickness (25 mm) and a mm-sized end part gives a front 242 mm wide, its mirror 241 mm: the outer reveals in cabinet.ts ownFront (lo(t)+hi(g) left, hi(t)+lo(g) right) are not swapped when a split is mirrored (remainderFirst). Seen on origin/main too: FUZZ_N=3200, 3600 and 4000 fail; 3000 and 30000 pass by chance. ADR-281 gave the ADR-124 fuzz test its own random sequence so catalog edits no longer reseed the tests after it; FUZZ_N=30000 on this branch now hits the bug
- Request: Make mirrored and original fronts match to the mm for odd board thicknesses (mirror the outer reveal), keeping saved designs' cut sizes unchanged unless the user decides. Tried 2026-11-20 and reverted: swapping the outer reveal only for mirrored copies makes the sizes match but puts a front 1 mm past the independent limit in `tests/fuzz.test.ts` (`x1 = W - hi(t) - lo(g)`, ADR-006/024), because that limit is itself asymmetric for odd boards. Needs a decision: relax the limit to a symmetric one (fronts 1 mm wider on one side of existing odd-board designs) or accept 1 mm size difference in mirrored copies
- Questions: Changing outer reveals changes front sizes by 1 mm on existing odd-thickness designs: is that allowed?
- Suggested pick: Decide between a symmetric outer limit (1 mm wider fronts on one side of existing odd-board designs) and accepting a 1 mm size difference in mirrored copies
- Work: Medium
- Impact: Low
- Necessity: Low

### G-564: Cap file size in five text importers

- Status: Done (PR #329, N388)
- Origin: Security health check round 1, 2026-11-19 (L-1)
- Missing: src/ui/Shopping.tsx:126, src/ui/Dialogs.tsx:545 and :573, src/ui/CatalogPage.tsx:255 and src/ui/Gaps.tsx:166 read a file with f.text() and no size cap; importFile already has MAX_IMPORT_BYTES
- Request: /health-security, loop prompt: rotate the health skills until no high-priority issue; user approved Medium only
- Questions: None; the cap value is MAX_IMPORT_BYTES
- Suggested pick: Reuse MAX_IMPORT_BYTES in the five handlers with a t() message and Russian entry (Work Low, Value Low)
- Work: Low
- Impact: Low
- Necessity: Low

### G-565: Re-encode or sniff pictures inside imported files

- Status: Done (N536: magic-byte check and cap built in N407; cap set to 500 in src/core/surface.ts; tests/picture-import.test.ts 12/12 pass, 2026-12-09)
- Origin: Security health check round 1, 2026-11-19 (L-2)
- Missing: src/persist/images.ts:105-135 stores pictures from imported design or project files without matching declared type to bytes and without a picture-count cap (suspicion, not exploited)
- Request: /health-security, loop prompt; user approved Medium only
- Questions: Is a picture-count cap acceptable, and what value (not a physical fact)?
- Suggested pick: Sniff magic bytes and cap the count (Work Medium, Value Low)
- Work: Medium
- Impact: Low
- Necessity: Low
- Note: Covered with G-542 by the user's 2026-11-27 pick (re-encode, which also sniffs and caps).

### G-566: Pin GitHub Actions by commit SHA

- Status: Done (N400)
- Origin: Security health check round 1, 2026-11-19 (L-4)
- Missing: .github/workflows/ci.yml, deploy.yml and deploy-assistant.yml pin actions by tag; supabase/setup-cli runs with a secret (deploy-assistant.yml:20-21)
- Request: /health-security, loop prompt; user approved Medium only
- Questions: None
- Suggested pick: Pin by SHA, verifying each SHA from the upstream release (Work Low, Value Low-medium)
- Work: Low
- Impact: Low-medium
- Necessity: Low

### G-567: Assistant 8000-character cap: user feedback in the chat

- Status: Done (PR #329, N388)
- Origin: Bug health check round 1, 2026-11-19 (M1)
- Missing: The textarea stops typing at 8000 characters (maxLength) with no message, and a long assistant reply in history is cut to 8000 characters when resent
- Request: /health-bugs, loop prompt; user approved Medium (client cap only)
- Questions: Show a counter or message near 8000? New text needs t() and a Russian entry
- Suggested pick: Add a short counter under the textarea (Work Low, Value Low)
- Work: Low
- Impact: Low
- Necessity: Low

### G-568: Bump @supabase/supabase-js to 2.119.2 once the release ages in

- Status: Done (N387)
- Origin: Dependency health check round 1, 2026-11-19
- Missing: supabase-js 2.119.2 needs minimumReleaseAgeExclude for six @supabase/* packages in pnpm-workspace.yaml; the project stays on 2.119.0
- Request: /health-deps, loop prompt; user approved Medium, then chose: drop the bump
- Questions: None; do not add an exclusion
- Suggested pick: Bump after the release passes the age policy, no exclusion (Work Low, Value Low)
- Work: Low
- Impact: Low
- Necessity: Low

### G-569: Share find-it helpers in tools/lib/harness.mjs

- Status: Done (N589: `finish`, `trackErrors` and `noSideScroll` in `tools/lib/harness.mjs`, used by 92 scripts; `btn` and `shot` stay the one-line locals they are, 2026-12-23)
- Origin: Reuse health check round 1, 2026-11-20 (H4); the user chose to stop the goal loop before it was built
- Missing: 85 tools/_/find-it_.mjs scripts copy noSideScroll (52 files), btn (34), shot (about 61), the closing summary and process.exit (71), pageerror and console collection (76) and the context setup (78); tools/lib/harness.mjs holds only makeChecker, launchBrowser, previewUrl, outDir
- Request: /health-reuse, loop prompt; user picked H4 among the high items, then said to stop the goal after the push
- Questions: Run pnpm regress after each batch (on request only per CLAUDE.md)? How many scripts per batch?
- Suggested pick: Add noSideScroll, btn, shotter, finish and trackErrors to harness.mjs and convert a few scripts at a time (Work High, Value Medium)
- Work: High
- Impact: Medium
- Necessity: Low

### G-570: Reuse findings M1 to M10

- Status: Done (N441)
- Note: 2026-11-27 (N441): the round 1 report (.tmp/current/reuse-hunting-report.md) is not in the repo, so M1-M10 are numbered in the order of the Missing line. Built, one commit each: M7 MaterialDialog uses MATERIAL_ROLES; M1 fastenerPerOk, fastenerEdgeOk, fastenerSpacingOk (src/core/fasteners.ts) used by validFastenerChoice and the Fasteners form; M2 MAX_SHELVES, MAX_DRAWERS (src/core/counts.ts) and MAX_SPLIT_PARTS (src/core/design.ts) used by Inspector and Wizard counters; M4 isTile exported from surface.ts, isHexColour and isInt in guards.ts; M3 sizeOn, startOn, endOn in geometry.ts replace the copies in align, arrange, frame, fusion, merge, project, repairs, surface, template; M5 mixPicture, MixCardFrame, RefineFields, RowAndTallChoices (src/ui/fillParts.tsx) and svgDataUrl (src/core/snapshot.ts); M6 ErrorAlert (src/ui/controls.tsx) for the copied error line in nine UI files; M8 readLocal and writeLocal (src/persist/localPrefs.ts) in 20 files, keys unchanged; M9 stubMatchMedia (tests/helpers/matchMedia.ts) and the setup.tsx helpers in place of copies; M10 csvLines and csvSeparator (src/core/csv.ts). Kept apart because they differ: themeColours accepts lowercase hex only; the assistant's isInt accepts unsafe integers; Sheets accepts 3-digit hex; langInit's boot read sets two values in one try; splitRow (prices) and splitLine (materials) differ in quoting and the neutralising quote; the addPiece copies in group-size and selected-piece skip Place to the right and the All pieces step; audit-rest's toProjects matches Russian names. Not done: the row-button body (glyph, title, sub line, chevron) repeated 17 times in 9 UI files, which M6 may have meant; its variants (picture or icon glyph, num sub lines, extra lines, drag props) need several slots (Work Medium).
- Origin: Reuse health check round 1, 2026-11-20 (medium)
- Missing: Fastener limits and whole-count rule copied core/UI; counter bounds hard-coded in Inspector; box axis accessors in 7 core files; isTile, hex colour regex and isInt copies; Fill-a-wall and Fill-the-room shared JSX and 4 SVG data-URL helpers; repeated JSX in 5 UI files; ROLE_ORDER copies MATERIAL_ROLES; localStorage try/catch in about 16 files; find-it test setup copies; CSV import preamble copies
- Request: /health-reuse, loop prompt; user approved high items only
- Questions: M3 touches geometry (fuzz required); M8 must not rename storage keys
- Suggested pick: Follow the agent's order: M7, M1, M2, M4, M3 with fuzz, then M5, M6, M8, M9, M10 (Work Medium, Value Low-medium)
- Work: Medium
- Impact: Low-medium
- Necessity: Low

### G-571: Reuse findings L1 to L8

- Status: Done (PR #329, N388)
- Origin: Reuse health check round 1, 2026-11-20 (low)
- Missing: escapeHtml in two copies; inline clamp; SVG id sanitiser x7; position range -20000..20000 on about 22 fields; FRONTS and DRAWER_BOX aliases; area sum in shopping.ts; assistant model and request defaults in index.ts and assistant-eval.mjs; Pt tuple alias
- Request: /health-reuse, loop prompt; user approved high items only
- Questions: None
- Suggested pick: Fix with the medium group in one cleanup pass (Work Low, Value Low)
- Work: Low
- Impact: Low
- Necessity: Low

### G-572: Low dev dependency updates

- Status: Done (N403)
- Origin: Dependency health check round 1, 2026-11-19
- Missing: Dev patches done 2026-11-26 (N387). Left: @anthropic-ai/sdk 1.6.0 to 1.11.0 (pinned in package.json and supabase/functions/assistant/index.ts:7, touches ADR-239); not approved
- Request: /health-deps, loop prompt; user approved Critical and Medium only
- Questions: Bump the SDK in both places together (backend function)?
- Suggested pick: Dev patches first, SDK separately with your yes (Work Low, Value Low)
- Work: Low
- Impact: Low
- Necessity: Low

### G-576: Staggered rows not refreshed on project-level resizes

- Status: Done (N414, built earlier; closed 2026-12-09 after the user picked it: `restagger` in `commitProject`, `src/store/designStore.ts`, writes staggered rows after group-size, project-variable and linked-copy changes; `pnpm exec vitest run tests/stagger-project.test.ts` 2 passed on 2026-12-09)
- Origin: ADR-282
- Missing: Staggered rows are rewritten on edits of the piece itself; a width change made from the project (group size, project variable) leaves the rows stale until the piece is next edited, flagged by the stagger-fill check
- Request: configure each span or set a rule for all the shelves to have three types of spans and be able to randomize them
- Questions: Rewrite staggered rows on project-level resizes too?
- Suggested pick: Yes, apply refreshStagger in the project commit
- Work: Low-medium
- Impact: Low-medium
- Necessity: Low-medium

### G-577: Canvas-native editor: slices 2-7 have no ADR yet

- Status: Done (ADR-289)
- Origin: ADR-283 (N366), design spec 2026-11-22
- Missing: ADRs for size tags and the mm bar, split bars and + divide handles, in-space picks, problem pins, output lenses, Find + coach marks + removing the phone sheet
- Request: User 2026-11-22: new mobile editor inside the canvas with 100% of current flows; picked 'Add ADR-283 to repo'
- Questions: Write the six follow-up ADRs now or after ADR-283 ships?
- Suggested pick: After ADR-283 ships (scope: user asked for ADR-283 only)
- Work: Medium
- Impact: High
- Necessity: Medium-high

### G-578: ADR-283 canvas editor frame not built

- Status: Done (ADR-283)
- Origin: ADR-283 (N366)
- Missing: Flag fb:canvasEditor, selection ladder, chip rail, lens card, re-framing, sections split into mountable parts
- Request: User 2026-11-22 picked 'Add ADR-283 to repo' (ADR only, not the build)
- Questions: Build ADR-283 next with next-adr?
- Suggested pick: Wait for the user's go (scope)
- Work: High
- Impact: High
- Necessity: Medium-high

### G-580: Canvas editor: remove the phone sheet or make the canvas editor the default

- Status: Done (ADR-290)
- Origin: ADR-289 (N372), design spec 2026-11-22
- Missing: The phone sheet still exists behind the fb:canvasEditor flag (off by default); the design's last step removes it once parity is proven in the running app
- Request: User 2026-11-22: 'maintaining all actions' (hard limit) and 'Proveed slices'
- Questions: Turn the canvas editor on by default, remove the sheet, or keep the flag?
- Suggested pick: Ask the user: removing UI is a consent item
- Work: Medium
- Impact: High
- Necessity: Medium

### G-581: Stacked fix: live-verify and a real Android device check

- Status: Done (user 2026-12-12 "Accept emulation": closed on the Chromium phone-emulation check of PR #315; reopen if the user's phone shows a problem)
- Origin: N374, PR #315 (2026-11-22)
- Missing: The fix is checked only in Chromium phone emulation on a local build; not on the live URL and not on a real Android phone
- Request: Editing a piece does not allow to move to stacked, nothing happens, android
- Questions: Does the fix behave on the user's phone?
- Suggested pick: After merge, open the live URL on Android: Edit Bookcase › Divide this space › Stacked shows Division with Stacked chosen
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-582: Catalog finder: on by default or keep the grouped page

- Status: Done (PR #329, N388)
- Origin: ADR-291, N377
- Missing: The finder ships off by default behind More › Catalog finder (preview); turning it on by default or removing the grouped page needs the user's word (ui-rework step 5).
- Request: Ui rework the catalog part, something seems like verybad ui/ux, replace it with something absolutely different, same toggle approach. / Run it, catalog scope is both
- Questions: Turn the finder on by default and keep the grouped page behind the switch, keep it off, or remove the grouped page?
- Suggested pick: On by default, grouped page behind the switch (as ADR-290 did for the canvas editor)
- Work: Low
- Impact: Medium-high
- Necessity: Medium

### G-584: Start from dialog and the Materials seller-band select keep the old layout

- Status: Done (2026-12-09: user pick; N416 built it behind the finder flag, row N529 makes it hold in both modes: Start from always shows the finder grid, the Material edge-band select lists no seller bands and "Band from a seller" opens the product picker; find-it tests 16/16, related 829/829)
- Origin: ADR-291 scope
- Missing: New › Start from (Catalog.tsx StartFrom) and project Add a piece keep their own grouped list; the Materials dialog still offers seller bands as a select (MaterialDialog.tsx:486), a second band picker.
- Request: Ui rework the catalog part, something seems like verybad ui/ux, replace it with something absolutely different, same toggle approach. / Run it, catalog scope is both
- Questions: Bring Start from and the Materials band select into the finder too?
- Suggested pick: Yes: Start from reuses the finder grid; the Materials select opens the product picker
- Work: Medium
- Impact: Medium
- Necessity: Low-medium

### G-585: Finder filter row scrolls sideways on a phone

- Status: Done (N386, 2026-11-26: Source tabs on their own row, Room, Type and Ready to open on one row below, src/styles.css; tools/catalog-finder/find-it.mjs 40 of 40 on the production preview)
- Origin: ADR-291, finder-390 screenshot
- Missing: At 390 px the Type select and Ready to open sit off-screen in the filter row; they are reached by swiping the row.
- Request: Ui rework the catalog part, something seems like verybad ui/ux, replace it with something absolutely different, same toggle approach. / Run it, catalog scope is both
- Questions: Wrap the filters onto two rows, or move Source to its own row?
- Suggested pick: Source tabs on their own row, the three filters below
- Work: Low
- Impact: Low-medium
- Necessity: Low-medium

### G-586: Grouped catalog page is 19 365 px tall on a phone, over the N311 limit

- Status: Done (PR #329, N388)
- Origin: tools/catalog-flows/find-it.mjs rerun for ADR-291
- Missing: catalog-flows check 'page under 17 000 px tall as it opens (paged, N311)' fails at 390 px: 19 365 px, measured on the build before ADR-291's changes too; the other 34 checks pass.
- Request: Ui rework the catalog part, something seems like verybad ui/ux, replace it with something absolutely different, same toggle approach.
- Questions: Fix the grouped page's height, or let the finder (G-582) replace it?
- Suggested pick: Let the finder become the default (G-582); keep the grouped page as is
- Work: Low
- Impact: Low
- Necessity: Low

### G-587: Appearance dialog: find-it test

- Status: Done (N399)
- Origin: N378, PR #317, 2026-11-22
- Missing: jsdom find-it test (tests/find-it/appearance.test.tsx, 390 and 1280 px) that finds More > Appearance, moves a slider, resets it
- Request: Make the entire website variables for theming are cobfigurable in ui, font size, gaps, paddings and other relevant info
- Questions: none
- Suggested pick: Write the jsdom find-it test (catch-up acceptance)
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-588: Appearance dialog: colours and control height not editable

- Status: Done (N417 built it; N541: tests/theme-colours.test.ts and tests/find-it/appearance.test.tsx 19/19, 2026-12-09)
- Origin: N378, PR #317, 2026-11-22
- Missing: Colour tokens and --control-h are not in the Appearance dialog: the dark set overrides colours, touch targets stay 44 px (ADR-114)
- Request: Make the entire website variables for theming are cobfigurable in ui, font size, gaps, paddings and other relevant info
- Questions: Should colours be editable per light and dark set? Allow --control-h below 44 px on touch screens?
- Suggested pick: Add editable accent and primary colours for light and dark, keep --control-h fixed
- Work: Medium
- Impact: Medium
- Necessity: Low

### G-589: Phone capture of room, 3D, results, Gaps and Research states

- Status: Done (N443)
- Origin: N379 UI review 2026-11-23
- Missing: tools/capture/flows3.mjs at 390 px reaches the phone canvas project, piece list and populated Settings, but piece-selected, room-_, 3d-_, results-parts, copy-code, info and gaps time out after them (stale phone selectors); Research has no entry anywhere. Those departments were reviewed at 1280 px and from code only.
- Request: Scheduled UI review: capture every department at 390 and 1280 px
- Questions: Should the Research capture state be removed, since no Research entry exists in the app?
- Suggested pick: Update flows3 phone steps to the canvas chip rail in the next review run
- Work: Medium
- Impact: Low-medium
- Note: 2026-11-27 (N443): `tools/capture/flows3.mjs` now runs on the app's real phone default (the canvas editor, `launchBrowser({ appDefault: true })`) and its phone steps follow the chip rail: the catalog finder tiles in Add a piece, Close for the Settings card (Escape leaves it open), a tap on the plan piece for piece-selected, the chip rail's "Edit <project>" for the Room card (a flat `.room-fold` there), the Information page's Gaps button. Run with `CAPTURE_DARK=1` and the placeholder-backend build: 96 states captured (24 per width and scheme, light and dark, 390 and 1280), 0 texts below AA of 10,900, no sideways scroll, 4 blocked requests (the share-link fetch). Research: no Research page exists (#227), so the state still logs its absence; removing it stays the gap's open question. Found on the way (not fixed, outside this gap): at 390 px the 3D view's ⋯ menu (`More 3D actions`: Export for AR, Export scene) opens but is clipped by the tool row, whose phone rule sets `overflow-x: auto` (`src/styles.css` `.three-tools`, audit F-30); `elementFromPoint` on the open panel returns the canvas, see `3d-more-menu-390-*.png`.

### G-590: Appearance: tests for − / + and ±5% controls

- Status: Done (N399)
- Origin: N378, 2026-11-22
- Missing: unit tests for stepThemeVar and scaleThemeVars (whole px rounding, range ends, always moves) and a find-it for the buttons
- Request: Add also a+- to the input for ease, and a general +-5% of current (to closest integer)
- Questions: none
- Suggested pick: Add the unit tests with the G-587 find-it
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-596: Phone middle-ground editor: device check on a real Android phone

- Status: Done (user 2026-12-08 "No, you do it": no real Android phone in the session, so emulated mobile Chromium (390 x 844 and 844 x 390, touch, isMobile) on the published URL instead; `node tools/mobile-middle/find-it.mjs` 67/67 PASS 2026-12-08; a real-device check was not done)
- Origin: ADR-295, N385
- Missing: The middle-ground panel, 3D counters and drag were checked only in headless Chromium (SwiftShader); no check on the user's Android phone in Chrome
- Request: user 2026-11-26: fix the mobile UI (Android Chrome)
- Questions: none
- Suggested pick: User opens the live URL on the phone after merge and reports
- Work: Low
- Impact: Medium
- Necessity: Medium-high

### G-597: Top-bar name field under 44 px wide on phones

- Status: Done (N386, 2026-11-26: the top-bar name field keeps min-width 44 px on phones, src/styles.css; tools/touch-targets/find-it.mjs 33 of 33 on the production preview)
- Origin: N325 live-verify (tools/touch-targets), catch-up 2026-11-26
- Missing: At 390 px on the live site the top-bar name input is 34 px wide (Name of this piece) and 26 px (Name of this project), under the 44 px touch target; src/styles.css:4754 sets .bar .path .name min-width 0 on phones. 18 other touch-target checks pass.
- Request: Touch targets (audit F-03, F-21; burst)
- Questions: Give the name field min-width 44 px (may push a tool button to a second row), or move the name to its own row on phones?
- Suggested pick: min-width 44 px on phones and check no horizontal scroll at 390 px
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-598: Appearance ±5% buttons clamp silently at the range ends

- Status: Done (N386, 2026-11-26: a group or all-variables ±5% shows "n at their limit" when variables stop at the end of their range; scaleThemeVars returns the count; tests/theme-vars.test.ts and tests/find-it/appearance.test.tsx 49 passed)
- Origin: N378 catch-up tests, 2026-11-26
- Missing: The group and all-variables ±5% buttons have no disabled state (src/ui/Appearance.tsx:36-80); at or near a limit place() clamps the result (src/store/themeVars.ts:185) with no message, e.g. --s-4 31 +5% gives 32. The per-variable − / + are disabled at the ends.
- Request: a general +-5% of current (to closest integer)
- Questions: Disable a group ±5% when every variable in it is at the limit, or show which variables stopped at their limit?
- Suggested pick: Show 'n at their limit' next to the group after a press

### G-599: Settings cannot scroll in the phone canvas editor

- Status: Done (N386, 2026-11-26: the canvas card scrolls while Settings or Material is open in it, src/styles.css; tools/catch-up/live-verify.mjs 88 of 88 on the production preview, N350 and N318 at 390 px included)
- Origin: Catch-up live-verify 2026-11-26 (tools/catch-up/live-verify.mjs, N318 and N350 at 390 px)
- Missing: On the live site at 390 px, with the canvas editor (phone default since ADR-290), Settings opens in the editor card but nothing scrolls: the card is capped at 55dvh with overflow visible (src/styles.css:7391-7392, 7407-7409) and .sheet-slot > dialog.sheet-dialog has max-height none (src/styles.css:4872-4878), so Boards, sheets and saw cut and Save as project template stay below the screen. With the sheet editor both are reachable.
- Request: Canvas on by default (Recommended)
- Questions: Make the card body scroll inside its 55dvh cap, or let Settings open full screen from the canvas editor?
- Suggested pick: Card body scrolls inside its cap (overflow auto on the card's content)
- Work: Low
- Impact: High
- Necessity: High

### G-600: Five browser find-it scripts stale after the navbar change

- Status: Done (N495, 2026-12-07: run by me in Chromium on the production preview: gaps 40/40, editor-nav 66/66, ui-polish 52/52, control-rule 176/176, wall-background 22/22, catalog-flows only G-685; tools/catch-up/live-verify.mjs repaired (Settings in the More menu, Construction group) and 79/79 on the preview and on the published URL)
- Origin: pnpm regress, catch-up 2026-11-26 (N366 debt): 86 of 94 pass after the harness sheet-editor default
- Missing: tools/gaps and tools/editor-nav look for Gaps in the More menu (moved to Information, 234f34d); tools/ui-polish looks for the Furniture Builder brand mark (dropped, 234f34d) and fails 3 more phone checks (G-556); tools/control-rule waits for a Build & Preview radio that no longer exists; tools/wall-background times out on Add a piece at 390 px after 11 passes. tools/catalog-flows fails only the known G-586 height check. Also, after ADR-295 (phone editor middle ground, no chip rail) merged: tools/catch-up/live-verify.mjs fails at 390 px N373 'the canvas editor shows (Editor actions, Selection path)' and N286 'structure tree follows the selection' (click timeout), on the production preview of main plus N386, 2026-11-26.
- Request: catch up burst debt
- Questions: Repair each script to the current navigation, or retire the ones whose screens were redesigned (ui-polish, control-rule)?
- Suggested pick: Repair gaps, editor-nav and wall-background; retire ui-polish and control-rule checks that the newer scripts cover

### G-601: Project room drawings collapse to 20 px high at short landscape (844x390)

- Status: Done (N415 built the fix: `src/styles.css` short-landscape rule, stage at least 560 px, work column scrolls; closed 2026-12-09 with `tools/mobile-middle/find-it-short-landscape.mjs` 16/16 on a fresh production build: at 844 × 390 plan 193 px and front 237 px high, tool row and result tabs do not overlap, no sideways scroll; 390 × 844 heights unchanged)
- Origin: N385 / ADR-295, G-604 check (tools/mobile-middle/find-it.mjs); same on main
- Missing: At 844x390 the work area is 275 px high and split stage/output (max-width 1180 px rule); the stage tools and the place banner leave the plan and front view 20 px each, and the plan's tool row overlaps the output tabs
- Request: User 2026-11-26: the 3D view and controls must fit at 390x844 and 844x390
- Questions: In short landscape, should the output (Cut List) panel leave the stage column, or should the work area scroll with a minimum stage height?
- Suggested pick: Short landscape: give the stage a minimum height and let the work column scroll
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-602: 3D drag: first frame of a drag is a 52-56 ms long task under SwiftShader

- Status: Done (user pick 2026-12-08 "Close as acceptable": 8 of 10 drag runs meet the target on a quiet machine and the fps target is met; the suggested pick measured worse, N434)
- Origin: ADR-295, goal runner loop 4 (C8)
- Missing: The pixel-ratio change at drag start resizes the canvas (11 ms) and the pointerdown raycast takes 13 ms; with SwiftShader GPU wait the first drag frame is 52-56 ms in 2 of 3 runs. Average fps target (>=50) is met.
- Request: User 2026-11-26: drag >=50 fps with 4x CPU throttle and no long task >50 ms over a 3 s drag
- Questions: None
- Suggested pick: Draw drag frames into a reduced-size render target allocated once and copied to the canvas, so a drag never resizes the canvas
- Note: Tried 2026-11-27 (N434), not landed: drag frames drawn in a share of the canvas's own drawing buffer, copied into a FramebufferTexture of the buffer's size (allocated on mount and resize) and stretched back with a full-screen quad, so the canvas kept its size and pixel ratio (mid-drag screenshot correct). `node tools/mobile-middle/drag-perf.mjs` (SwiftShader, 390 x 844, machine load average 6.6-8.6 on 2 cores shared with other agents), 6 runs each, runs 4-6 interleaved: drag 4x fps before 32.3/35.1/17.4/38.5/43.9/33.8 (mean 33.5), after 31.4/50.0/31.5/23.7/23.9/32.8 (mean 32.2); first long task (first 300 ms after the press, new `firstLongTask` field) before 79/0/67/106/0/64 ms, after 149/0/0/79/76/93 ms; main ms per frame before mean 30.9, after 31.4; drag 1x fps before 53.8-56.1, after 48.6-55.3. No gain, slightly worse (the full-size quad draw and the full-size canvas composite each frame cost what the avoided resize saved), so the change was reverted. A retry needs a quiet machine or a real phone GPU to tell the 11 ms resize apart from the noise.
- Note 2026-12-07: re-measured on a quiet machine (load average 0.4 to 0.9), production preview, `node tools/mobile-middle/drag-perf.mjs --json`, 10 runs: drag 4x 51.9 to 56.5 fps; no long task in 8 runs, a 55 ms first-drag task (59 ms held) in 2 runs. The long task is rarer than on 2026-11-27 but not gone; the suggested pick already measured worse (N434), so no change is made until a real phone GPU shows where the 55 ms goes (G-596).
- Note 2026-12-07 (goal "auto accept recommended"): not auto-accepted; the suggested pick was built and measured worse (N434), so confidence in it is below 85%. Open for the user's choice: close as acceptable (8 of 10 runs meet the target) or wait for G-596.
- Work: Medium
- Impact: Low-medium
- Necessity: Medium

### G-604: Phone middle ground: layouts not measured (320 px edit bar, room drawings in short landscape)

- Status: Done (N385: `tools/mobile-middle/find-it.mjs` 73/73, 320x640 edit bar and 844x390 room drawings passes; found G-601)
- Origin: ADR-295, code review round 1
- Missing: find-it runs at 390x844 and 844x390 only; the edit bar at 320 px and the room drawings view at 844x390 are not measured by a script
- Request: ADR-295 decision 8
- Questions: None
- Suggested pick: Add 320x640 and a room-drawings pass to tools/mobile-middle/find-it.mjs
- Work: Low
- Impact: Low
- Necessity: Low-medium

### G-605: 3D drag review leftovers: FloorShadow and press-tracking glue untested, StrictMode twins, thin-line width

- Status: Done (N495, 2026-12-07: paid earlier: tests/drag-glue.test.tsx covers orbitEvents, the presses (Fit), the floor shadow freeze and the thin twins built in an effect, 13 passed; the 1 device px twin is a WebGL limit recorded in src/viewer/panelResources.ts)
- Origin: ADR-295, code-reviewer re-review of c61d8d0
- Missing: No test for the FloorShadow freeze/thaw, the orbitEvents buttons filter or the Fit press wiring; in dev StrictMode the thin twins are emptied by the simulated unmount; the thin twin is 1 device px while the fat line is 1 CSS px
- Request: User 2026-11-26: review reports no open issues
- Questions: None (touch slop answered 2026-11-26: a wobbling touch tap still selects; built, mouse-only slop)
- Suggested pick: Add jsdom tests for the glue; build twins in an effect
- Work: Low-medium
- Impact: Low
- Necessity: Medium

### G-607: Stale browser scripts: ui-polish and control-rule

- Status: Done (N404)
- Origin: N402 regress check 2026-11-26
- Missing: pnpm regress: tools/control-rule/find-it.mjs waits for the radio 'Build & Preview' (now 'Cut List'); tools/ui-polish/find-it.mjs fails 'phone bar shows Furniture Builder', 'brand visible on the Catalog page', 'Projects rows: buttons on the row line' and 'Hardware: Item column >= 30 %' (21 %: the items table header cells fill half the fixed-layout table at 390 px). critique-bugs and shapes were fixed in N402.
- Request: Low-work gaps with their suggested picks (user 2026-11-23); scripts found stale while checking G-028
- Questions: Update the two scripts to the current labels and layout, or retire the checks the newer editor replaced?
- Suggested pick: Update both scripts to the current UI; investigate the Hardware header widths as a layout bug
- Work: Low-medium
- Impact: Low
- Necessity: Low-medium

### G-609: Leftover sheets on a project's Sheets tab

- Status: Done (ADR-317, N540: `tests/project-leftovers.test.ts` 3/3 and `tests/find-it/project-sheets-leftovers.test.tsx` 2/2, 2026-12-09)
- Origin: ADR-302 (N429)
- Missing: A project's Sheets tab lays out full sheets only; leftovers are edited and used per piece in design mode
- Request: User 2026-11-27: reuse a leftover on the Sheets tab
- Questions: Should project leftovers belong to the project (shared by all pieces) or to each piece's board?
- Suggested pick: Leftovers on the project, by merged board
- Work: Medium
- Impact: Medium
- Necessity: Low-medium

### G-610: Project editor 1035 px wide at 844x390 on a phone

- Status: Done (N447)
- Origin: G-601 build (N415), 2026-11-27
- Missing: In the project editor at 844x390 with mobile emulation the page is 1035 px wide; the top bar runs off the right edge and redo is cut off. tools/mobile-middle/find-it.mjs compares against innerWidth, which the emulation widens, so its no-sideways-scroll check passes
- Request: User 2026-11-27: "Also do the medium work"
- Questions: Fix the phone landscape top bar so it fits 844 px?
- Suggested pick: Wrap or collapse the top bar tools at short landscape widths, and make the script compare against the viewport meta width
- Work: Low-medium
- Impact: Medium
- Necessity: Medium

### G-612: Door swing check: handle depth and the diagonal corner door

- Status: Done (ADR-330)
- Origin: G-011 remainder (N421), 2026-11-27
- Missing: The swing arc ignores handle depth because the handle schedule has no depth field (a types.ts change, ADR); the diagonal corner door still uses the stricter box. Angled pieces use their arcs since N650.
- Request: Opening clearance for doors, drawers, flaps
- Questions: Add a handle depth field to the handle schedule (ADR)?
- Suggested pick: Add an optional user-entered handle depth (ADR)
- Work: Medium
- Impact: Low
- Necessity: Low

### G-613: Type-only import cycle types.ts, diagnosticCodes.ts, catalog/types.ts

- Status: Done (N450)
- Origin: G-485 remainder (N419), 2026-11-27
- Missing: The cycle guard allow-lists a type-only cycle between src/core/types.ts, diagnosticCodes.ts and catalog/types.ts; breaking it changes types.ts
- Request: User 2026-11-27: "Also do the medium work"
- Questions: Break it as part of the G-548 types.ts split?
- Suggested pick: Break it in the G-548 split
- Work: Low
- Impact: Low
- Necessity: Low

### G-614: Row-button body repeated in 9 UI files

- Status: Done (N542: `RowButton` in `src/ui/controls.tsx` replaces 19 row-button bodies in 9 files; tests/row-button.test.tsx 3/3 compares its markup with the old inline markup; vitest related 168 files, 909 tests passed, 2026-12-09)
- Origin: G-570 remainder (N441), 2026-11-27
- Missing: The row-button body (glyph, title, sub line, chevron) repeats 17 times in 9 UI files with variants (picture or icon, number sub lines, extra lines, drag props); it may be what the original reuse M6 meant
- Request: Reuse health check round 1
- Questions: Extract one RowButton with slots?
- Suggested pick: Extract RowButton with slots for the glyph and sub lines, no visible change
- Work: Medium
- Impact: Low
- Necessity: Low

### G-615: Old backlog notes with no seed gap (N15, N17, N21, N28, N30, N33, N34)

- Status: Done (N448)
- Origin: G-049 remainder (N437), 2026-11-27
- Missing: Old gap notes on N15, N17, N21, N28, N30 (printed tiles), N33 (PDF papers) and N34 (legs) match no seed gap G-001 to G-048
- Request: G ids on pre-ADR-082 notes
- Questions: Give each its own gap, or mark them obsolete?
- Suggested pick: Re-check each against the code; give the still-open ones a gap, mark the rest obsolete in the row
- Work: Low
- Impact: Low
- Necessity: Low

### G-616: Diagonal corner doors are not an exact split

- Status: Done (N445)
- Origin: G-534 architecture check D1 (N439), 2026-11-27
- Missing: src/core/corner.ts:341 gives all leftover millimetres to the right end gap: width 901 with two doors gives leaves 238 + 238 on a 477 mm opening, right gap 2 mm, left 1 mm (ADR-003 exact splits)
- Request: Integer millimetres, exact splits (ADR-003)
- Questions: Spread the leftover like other splits?
- Suggested pick: Use the shared exact-split helper so leftovers spread as elsewhere; fuzz
- Work: Low
- Impact: Low
- Necessity: Medium

### G-617: Project commit takes 13-24 ms on a 60-item project

- Status: Done (N510, 2026-12-08: `openingChecks` tests each clearance against one box per owner's panels first; `G487_LOG=1 pnpm exec vitest run tests/project-edit-time.test.ts --silent=false --reporter=verbose` three runs: commit 4.49, 4.06, 4.12 ms and after 5.98, 5.75, 5.39 ms, against 12.88-14.23 and 14.09-15.83 ms on origin/main; tests/project-model-cache.test.ts 7 passed; goals/reports/project-edit-speed-2026-12-08.md)
- Origin: G-487 remainder (N435), 2026-11-27
- Missing: After one view per state (N435), commitProject with buildProjectModel alone takes 13-24 ms for a 60-item edit, over the 10 ms target
- Request: Architecture review I-03
- Questions: Profile buildProjectModel and cache per item?
- Suggested pick: Profile first; cache unchanged items' built models across commits
- Work: Medium
- Impact: Low-medium
- Necessity: Low

### G-619: 3D more-actions menu clipped at 390 px

- Status: Done (N446)
- Origin: UI audit F-31 (G-589, N443), 2026-11-27
- Missing: At 390 px the 3D view's more-actions menu (Export for AR, Export scene) opens but cannot be seen or tapped: the phone rule .three-tools { overflow-x: auto } in src/styles.css clips the panel; fine at 1280 px
- Request: UI review
- Questions: Render the menu outside the scrolling tool row?
- Suggested pick: Portal the menu panel out of .three-tools on phones
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-620: Catalog copy: what differs from the original

- Status: Done (N521, 2026-12-09, user pick "Build all three": a folded "Differs from original (N)" list under the piece's template line, in Project › Selected piece and the piece editor, from `differsFromOriginal` in `src/core/ownEdits.ts`; tests/differs-from-original.test.ts 5 passed, tests/find-it/differs-from-original.test.tsx 2 passed at 390 and 1280 px)
- Origin: G-615 re-check of N15 (N448), 2026-11-27
- Missing: A catalog piece keeps its origin (ADR-028) and Replace and a newer revision carry its own edits (src/core/ownEdits.ts:109), but no screen lists what a piece changed from the item it was taken from (the N15 note's Differs from original)
- Request: Catalog metadata and origin link kept on edited copies (N15)
- Questions: Show a list of the piece's own changes against its catalog item?
- Suggested pick: A Differs from original list under the piece's template line, from ownEdits, no model change
- Work: Low-medium
- Impact: Low
- Necessity: Low

### G-621: Drawers built into a frame

- Status: Done (ADR-331)
- Origin: G-615 re-check of N28 (N448), 2026-11-27
- Missing: The catalog's bed item 2 drawers under requires frame:under-storage, which no product provides, so it cannot be made (packages/core/src/catalog/furniture.ts:947); ADR-038 lists it as not built
- Request: Frame root with drawers under a bed or in a table (N28, ADR-038)
- Questions: Build drawers in a frame by holding a cabinet under the bed or table (a model change, ADR)?
- Suggested pick: A frame holds a cabinet for under-storage, built with buildCabinet (ADR-007), through a new ADR
- Work: Medium
- Impact: Low
- Necessity: Low

### G-624: tools/mobile-middle/find-it.mjs: 16 checks fail at 390x844 and 320x640

- Status: Done (N495, 2026-12-07: tools/mobile-middle/find-it.mjs 67/67 in Chromium on the production preview)
- Origin: G-610 build (N447), 2026-11-27
- Missing: 16 checks fail before and after G-610: at 390x844 the editor flow, the Edit panel, Settings, Results, Jump-to-section order, five section-reachable checks and the quick-count card (23 px below the viewport); at 320x640 'edit bar exists'. Most are 10 s timeouts finding controls (stale selectors after the canvas editor became the phone default)
- Request: User 2026-11-27: "Also do the medium work"
- Questions: Repair the script's phone steps for the canvas editor, and check the quick-count card position?
- Suggested pick: Repair the phone steps against the canvas chip rail (as G-589 did for flows3); keep any check that shows a real bug failing and record it
- Work: Low-medium
- Impact: Low
- Necessity: Low

### G-625: prompt-to-goal skill is written but not run

- Status: Done (N510, 2026-12-08: the skill ran end to end on two prompts; goals/project-edit-speed.md and goals/phone-drag-speed.md merged in PR #445, and goals/project-edit-speed.md was driven by goal-runner to its report)
- Origin: N455, PR #376, user 2026-11-29
- Missing: The prompt-to-goal skill has not been run end to end on a prompt or in another repository
- Request: a clean skill that can be used on any repo and on any user prompt
- Questions: none
- Suggested pick: Run prompt-to-goal on one prompt here, then run goal-runner on the goal it writes on the user's word
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-627: No numeric entry while dragging a wall

- Status: Done (user 2026-12-14 "Move by is enough": no number entry during a wall drag)
- Origin: ADR-308, 2026-11-29
- Missing: While a wall is dragged on the plan or in 3D only the snapped distance moved is shown; a value cannot be typed mid-drag. The typed Move by field in Edit wall does the exact case.
- Request: Research list 2026-11-29: numeric entry while dragging.
- Questions: Is the typed Move by field enough, or should a drag open an inline field?
- Suggested pick: Keep the typed field (works on a phone keyboard without a hovering input). (estimate: effort +0 %, value +0 %)
- Work: Low-medium
- Impact: Low
- Necessity: Low
- Issue: No inline typing during a wall drag.
- Fix: Keep Move by; add an inline field only if asked.

### G-628: 3D wall drag not checked on a real phone

- Status: Done (user 2026-12-12 "Accept emulation": closed on the Chromium emulation check of ADR-308; reopen if the user's phone shows a problem)
- Origin: ADR-308, 2026-11-29
- Missing: Move walls in 3D is checked in Chromium emulation only; one finger on the wall versus orbit and two-finger pan on a real phone is not.
- Request: Research list 2026-11-29: how a wall drag avoids clashing with orbit and pan on touch.
- Questions: Can you try Move walls on your phone and say if a finger drag orbits or moves the wall?
- Suggested pick: You test on the device; Claude fixes what you report. (estimate: effort +5 %, value +10 %)
- Work: Low
- Impact: Medium
- Necessity: Medium
- Issue: Touch behaviour of the 3D wall drag is unverified on a device.
- Fix: Check on a phone, adjust the pointer handling if needed.

### G-629: Room from 3D model: wall picture render not proven in a real browser

- Status: Done (N495: tools/room-glb/find-it.mjs, synthetic box-room GLB, checks every wall picture; 36/36 on the production preview and the live URL 2026-12-07)
- Origin: N457, room GLB import, 2026-11-29
- Missing: renderWallImage (src/persist/gltfRoom.ts) is mocked in tests/find-it/room-glb.test.tsx because jsdom has no WebGL; the 0.5 m camera near/far values and the 100 px/m size are untested on a real scan.
- Request: gbl importer for the room. Also allly wall background.
- Questions: Is a real scan file available to test with?
- Suggested pick: Add tools/room-glb/find-it.mjs against the production build in Chromium with a synthetic box-room GLB; check the wall picture pixels.
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-631: Room from 3D model: height heuristic, large-scan speed, silent drops, held scan not saved

- Status: Done (N538: the unclear-levels warning, counts of dropped points, triangles and wall pieces, the scaled-down picture note, a linear mergeCollinear and the replaced scene freed; tests/room-glb.test.ts and tests/room-glb-glue.test.ts, 6 new cases that fail on the old code, 2026-12-09. Not part of the pick: a worker, only if a measured scan freezes the page, and storing the held scan, which needs an ADR and a Dexie version)
- Origin: N457, room GLB import, review 2026-11-29
- Missing: Floor and ceiling are the two largest vertex-height groups, so an open-top scan or a big shelf can give a wrong height that is shown but not flagged (src/core/roomScan.ts:92-101); mergeCollinear is O(n^2) and scanToRoom runs synchronously on up to 500k triangles, unmeasured (roomScan.ts:150-173, gltfRoom.ts:38-85); NaN vertices, bad indices and degenerate segments are dropped without a count; the held scan is memory only so the wall-picture button disappears after a reload or project switch and the replaced scene is not disposed (src/ui/roomScanHold.ts); pictures above 4096 px are scaled down without telling the user.
- Request: gbl importer for the room. Also allly wall background.
- Questions: Are scans above a few hundred thousand triangles expected? Should the scan be kept on the device (needs an ADR and a Dexie version)?
- Suggested pick: Warn when the two levels are not clear; move the scan to a worker if a measured scan freezes the page; leave storing the scan out until asked.
- Work: Medium
- Impact: Low-medium
- Necessity: Low-medium

### G-634: tests/find-it/mesh-edit.test.tsx failed once in the full suite, passes alone

- Status: Done (N495, 2026-12-07: not reproduced: tests/find-it/mesh-edit.test.tsx passed 12/12 in three runs at the same time under load, and CI has been green on main since (run 47868811254); reopen with a CI run id if it fails again)
- Origin: N461, 2026-11-29
- Missing: 'Download started: Cabinet-edited.glb' was not found in one full-suite run (agent report); the same file passes alone (12 of 12) and the next full run passed (348 files). Cause not found: a timing race under load is suspected, unproven.
- Request: Fix this error (living-room-v11-contrast.glb)
- Questions: Does it fail in CI? A waitFor timeout, or a real race in the download note?
- Suggested pick: If it fails again in CI, find the race in src/ui/MeshEditDialog.tsx (download note) before raising the test timeout.
- Work: Low
- Impact: Low
- Necessity: Low

### G-635: Room from 3D model: wall ring height rule, fallback to other loops, slice speed

- Status: Done (N538: roomWallLoop takes the first fraction in preference order whose loop makes an outline, trying the loops at a height from the largest down; meshes outside a height are not sliced, triangles on one side are skipped first, and the slice loop allocates no arrays per triangle; tests/room-walls.test.ts 3 new cases that fail on the old code, 2026-12-09. Speed on a 500k-triangle phone scan not measured)
- Origin: N461, review 2026-11-29
- Missing: The ring height is the fraction whose biggest hole loop has the largest area, so a model with recesses can pick a non-representative height (src/core/roomWalls.ts); if the best loop fails footprintFromSegments (an off-axis bay) no other loop or height is tried; slicing is 9 height passes over every triangle with per-triangle allocations and no y-range culling, likely seconds on a phone for 500k triangles (unmeasured).
- Request: Fix this error (living-room-v11-contrast.glb)
- Questions: Is the first valid fraction in preference order better than the largest area? Are 500k-triangle room files expected on phones?
- Suggested pick: Take the first fraction in preference order whose loop passes footprintFromSegments, then try the next loop; cull meshes by y-range before slicing.
- Work: Medium
- Impact: Low-medium
- Necessity: Low-medium

### G-636: Three browser find-it scripts fail on main: editor-nav, piece-safety, texts-and-controls

- Status: Done (N463: the three scripts updated to the current UI; `pnpm regress editor-nav piece-safety texts-and-controls --no-build` 3/3 passed 2026-11-29)
- Origin: N462 goal run 2026-11-29 (pnpm regress on the branch and on main d06ca71)
- Missing: tools/editor-nav (waits for button /^Gaps/), tools/piece-safety (dialog .start-group .row-btn), tools/texts-and-controls (radiogroup 'Group by') time out at 30 s on the production build of main d06ca71 and of this branch alike; stale against UI changes before ADR-310
- Request: keep every browser find-it script green (R3)
- Questions: none
- Suggested pick: update each script to the current UI in its own change
- Work: Low-medium
- Impact: Medium
- Necessity: Medium

### G-637: Main-pages critique: items not fixed (Editor Compose panel, tile density, find-it, visual check)

- Status: Done (N537: Compose panel fitted in src/styles.css; tile density and phone bar shown resolved; tools/critique-fixes/find-it.mjs 35/35 on the production preview, 2026-12-09)
- Origin: N466, user 2026-11-30: 'Fix all' after the main-pages design critique
- Missing: Left Compose panel at 1280 px is still one card with empty space; Catalog tile density (stale capture, not re-checked); six-icon phone editor bar not reduced; no find-it test or fresh capture for the changed pages
- Request: Fix all critique priorities in one pull request
- Questions: Fresh browser:capture was not run (user answered Stop to the capture question, then Fix all)
- Suggested pick: Fix from code; capture and find-it after merge on request
- Work: Medium
- Impact: Low-medium
- Necessity: Low

### G-638: Catalog: the room chips fix (N466) is not visible; the default page is the finder grid

- Status: Done (N468: the room filter is the finder's own 'All rooms' select; the grouped-page chips stay for the grouped page; fresh capture 2026-11-30 shows the finder)
- Origin: Fresh capture of all pages (390 and 1280 px), user 2026-11-30: 'Run it on all pages, the output issues, save them all as gaps'
- Missing: The sticky room chips added in N466 sit in the grouped catalog page, but the finder grid is the default, so users never see them
- Request: Make Catalog room chips sticky and one scrolling row
- Questions: Fixed only from the screenshots and the code, not run in a browser after the fix.
- Suggested pick: Move the change to the finder page or drop it from the grouped page; fresh capture to confirm
- Work: Low
- Impact: Low-medium
- Necessity: Low

### G-639: Editor desktop: the Checks tab still wraps to a second row at 1280 px

- Status: Done (N468: --out 440px from 1200 px; capture 2026-11-30 shows all six result tabs on one row at 1280)
- Origin: Fresh capture of all pages (390 and 1280 px), user 2026-11-30: 'Run it on all pages, the output issues, save them all as gaps'
- Missing: The results tabs (Parts, Sheets, Hardware, Assembly, Shopping, Checks) still wrap in the right column after N466's smaller type
- Request: Keep all six result tabs on one row beside the drawing
- Questions: Fixed only from the screenshots and the code, not run in a browser after the fix.
- Suggested pick: Shorten labels, widen the column, or scroll the row; deliberate wrap since N82 on phones
- Work: Low
- Impact: Low-medium
- Necessity: Low

### G-640: Editor parts table: 'I own this...' text next to each part name reads as clutter

- Status: Done (N468: 'I own this…' is a small underlined text action under the part name (fine pointer); capture 2026-11-30)
- Origin: Fresh capture of all pages (390 and 1280 px), user 2026-11-30: 'Run it on all pages, the output issues, save them all as gaps'
- Missing: Each Part cell shows a grey name plus a link-like 'I own this...' that wraps and has no label or column
- Request: Parts table readable at a glance
- Questions: Fixed only from the screenshots and the code, not run in a browser after the fix.
- Suggested pick: Move it into a labelled column or an icon button with a tooltip
- Work: Low-medium
- Impact: Medium
- Necessity: Low-medium

### G-641: Editor phone: top row holds a lone save dot and icons, the name row below looks like plain text

- Status: Done (N468: the name row has a visible field border on a phone; capture 2026-11-30 at 390 px)
- Origin: Fresh capture of all pages (390 and 1280 px), user 2026-11-30: 'Run it on all pages, the output issues, save them all as gaps'
- Missing: At 390 px the first bar row has the save dot at the far left and five icons, the project name is on a separate row with no edit affordance
- Request: Name clearly editable, bar balanced
- Questions: Fixed only from the screenshots and the code, not run in a browser after the fix.
- Suggested pick: Show the name beside the dot or give it an underline and pencil; group Settings and Material in one menu
- Work: Low-medium
- Impact: Medium
- Necessity: Low

### G-642: Editor desktop: 'No prices yet' pill, Compose/Cut List switch and the results tabs stack three navigation levels

- Status: Done (N468: the estimate chip carries a chevron, so it reads as a button that opens Shopping; capture 2026-11-30)
- Origin: Fresh capture of all pages (390 and 1280 px), user 2026-11-30: 'Run it on all pages, the output issues, save them all as gaps'
- Missing: The bar has a filled pill that reads like a button, the mode switch, and the results tabs beside the drawing
- Request: One clear place to switch views
- Questions: Fixed only from the screenshots and the code, not run in a browser after the fix.
- Suggested pick: Decide the pill's role (status or button) and fold the mode switch and tabs into one pattern
- Work: Medium
- Impact: Medium
- Necessity: Low-medium

### G-643: Editor Compose panel (1280 px) leaves two thirds of the left column empty

- Status: Done (N469: the Compose panel has a 'See the parts' row (part count) that opens Build & Preview, Parts; capture 2026-11-30 at 1280)
- Origin: Fresh capture of all pages (390 and 1280 px), user 2026-11-30: 'Run it on all pages, the output issues, save them all as gaps'
- Missing: After Structure and 'Edit the interior' the column is blank down to the bottom
- Request: Use the column for the piece's key facts or shrink it
- Questions: Fixed only from the screenshots and the code, not run in a browser after the fix.
- Suggested pick: Show size, material and part count there, or narrow the column; needs the user's pick of content
- Work: Medium
- Impact: Low-medium
- Necessity: Low

### G-644: Optimizer: inputs stretch across the full 1280 px, the page has no cards and an empty Result

- Status: Done (N468: Optimizer capped at 960 px with framed sections; capture 2026-11-30 at 1280)
- Origin: Fresh capture of all pages (390 and 1280 px), user 2026-11-30: 'Run it on all pages, the output issues, save them all as gaps'
- Missing: Fields run 300 to 1250 px wide, sections have no frames unlike Projects and Catalog, and Result shows only one grey line; Back sits top-right at 1280 and under the intro at 390
- Request: Optimizer feels like the other pages
- Questions: Fixed only from the screenshots and the code, not run in a browser after the fix.
- Suggested pick: Cap the width near 960 px, frame Board, Parts and Result as cards, keep Back in one place
- Work: Low-medium
- Impact: Medium
- Necessity: Low

### G-645: Optimizer, Information and Gaps: no place is highlighted in the top bar or bottom nav

- Status: Done (N468: the bar names Optimizer, Information and Gaps; capture 2026-11-30 at 1280 and 390)
- Origin: Fresh capture of all pages (390 and 1280 px), user 2026-11-30: 'Run it on all pages, the output issues, save them all as gaps'
- Missing: On these three pages Projects, Catalog and Editor all look inactive, so the user cannot tell where they are
- Request: A current place is always marked
- Questions: Fixed only from the screenshots and the code, not run in a browser after the fix.
- Suggested pick: Mark the place they were reached from, or show the page name in the bar
- Work: Low
- Impact: Medium
- Necessity: Low-medium

### G-646: Information page: feature counts touch their labels, entries are long and show ADR ids

- Status: Done (N469: ADR numbers hidden behind 'Show ADR numbers'; capture 2026-11-30; the long entry text is the feature tree, changed only when the user asks (CLAUDE.md))
- Origin: Fresh capture of all pages (390 and 1280 px), user 2026-11-30: 'Run it on all pages, the output issues, save them all as gaps'
- Missing: Counts now have a gap (N468); still open: at 1280 px long paragraphs end in lists such as 'ADR-173, ADR-177, ADR-193'
- Request: Readable feature list for users
- Questions: Fixed only from the screenshots and the code, not run in a browser after the fix.
- Suggested pick: Add a gap before the count, shorten entries, hide ADR ids behind a toggle
- Work: Low-medium
- Impact: Low-medium
- Necessity: Low

### G-647: Catalog (1280 px): Templates, Saved, Brands, Highlights stretch across the whole page

- Status: Done (N468: the source switch is as wide as its labels; capture 2026-11-30 at 1280)
- Origin: Fresh capture of all pages (390 and 1280 px), user 2026-11-30: 'Run it on all pages, the output issues, save them all as gaps'
- Missing: The source switch fills the full width and the selected pill covers only a quarter of it, with large empty click areas
- Request: Compact segmented control
- Questions: Fixed only from the screenshots and the code, not run in a browser after the fix.
- Suggested pick: Size the control to its labels and left-align it
- Work: Low
- Impact: Low
- Necessity: Low

### G-648: Projects on a phone: the backup banner pushes Create a new project down about 290 px

- Status: Done (N468: the backup banner sits under the actions and the duplicate 'Single pieces' heading is gone; capture 2026-11-30 at 390)
- Origin: Fresh capture of all pages (390 and 1280 px), user 2026-11-30: 'Run it on all pages, the output issues, save them all as gaps'
- Missing: With saved pieces, the 'Back up to a folder' banner sits above the title and the primary action starts near y=270
- Request: Primary action visible without scrolling past a banner
- Questions: Fixed only from the screenshots and the code, not run in a browser after the fix.
- Suggested pick: Collapse the banner to one line or move it under the list; also merge 'Choose a project' with 'Single pieces'
- Work: Low
- Impact: Medium
- Necessity: Low-medium

### G-649: Catalog on a phone: some tile pictures looked blank in the full-page capture (unverified)

- Status: Done (not a fault: pictures load when scrolled into view (scrolled capture 2026-11-30 at 390 shows Desk, Nightstand, Coffee table, End table); the blank tiles came from the full-page capture)
- Origin: Fresh capture of all pages (390 and 1280 px), user 2026-11-30: 'Run it on all pages, the output issues, save them all as gaps'
- Missing: Desk, Nightstand, Coffee table and End table show empty picture areas at 390 px; may be lazy loading in the capture, not a real fault
- Request: Every tile shows its picture
- Questions: Fixed only from the screenshots and the code, not run in a browser after the fix.
- Suggested pick: Check by scrolling in a real browser; add a placeholder while pictures load
- Work: Low
- Impact: Low
- Necessity: Low

### G-650: Architecture audit goal written, audit not run

- Status: Done (2026-12-05: the three stages ran; `python3 -I tools/architecture-audit/check.py stage3` prints `stage3: OK` and checks C1–C9 exit 0 with `AUDIT_STAGE=3`; five review passes by separate subagents, 0 critical defects; report `goals/reports/architecture-audit-stage3-2026-12-05.md`; what stays unbuilt is in G-651 and G-653 to G-658)
- Origin: goals/architecture-audit.md (N470)
- Missing: The rest of stage 3 of the audit: findings, roadmap, review passes 3 to 5, the executive summary and the stage 3 gate. Stages 1 and 2 passed their gates (2026-12-05); splitability and the target architecture are written, not reviewed; progress: `python3 -I tools/architecture-audit/check.py status`.
- Request: Run it now (build the goal file); goal-runner runs only on the user's word
- Questions: none
- Suggested pick: Run stage 1 with: goal-runner goals/architecture-audit.md (AUDIT_STAGE=1)
- Work: High
- Impact: High
- Necessity: Medium

### G-651: Audit diagrams are linted, not rendered

- Status: Done (user 2026-12-14 "Yes, one-off run": mermaid 11 in headless Chromium rendered 24/24 `.mmd` diagrams under docs/research/2026-12-04-architecture-audit; nothing added to the repo)
- Origin: goals/architecture-audit.md (N470)
- Missing: Mermaid syntax validation by a renderer; tools/architecture-audit/check.py checks the diagram type, brackets and node references only
- Request: Tooling: in-repo scripts only (user 2026-12-04); Mermaid is not in the repo
- Questions: Allow a one-off Mermaid run to validate the diagrams?
- Suggested pick: Structural lint, limit stated in limitations.md
- Work: Low
- Impact: Low
- Necessity: Low

### G-652: Repository auto-merge setting is off

- Status: Done (the user turned it on 2026-12-04; `gh api repos/chiriacsergiucs-v2/furniture-builder` returns `allow_auto_merge: true`, and ruleset "Am" on `main` requires the check `verify`)
- Origin: user 2026-12-04 (N471)
- Missing: allow_auto_merge on the GitHub repository, and a branch protection rule on main with required checks so auto-merge waits for CI
- Request: Enable auto-merge fully on this repo
- Questions: none
- Suggested pick: The session proxy refuses repository settings writes (HTTP 403); the user turns it on in GitHub Settings
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-654: Audit: no per-module bundle contribution

- Status: Done (user 2026-12-14 "Close as declined": no bundle analyser; coverage only, N556)
- Origin: docs/research/2026-12-04-architecture-audit/limitations.md L18 (N470, review pass 1)
- Missing: Bytes each source module adds to each chunk. No bundle analyser is in the repository.
- Request: Architecture audit specification, requirement 11 (metrics)
- Questions: May a bundle analyser be added as a dev dependency?
- Suggested pick: Add an analyser only if the performance phase of the roadmap is picked up
- Work: Low-medium
- Impact: Low
- Necessity: Low

### G-655: Audit: no test coverage percentage

- Status: Done (user 2026-12-12 "Coverage only": @vitest/coverage-v8 4.1.12 (MIT) and `pnpm coverage`, N556; a run over tests/core.test.ts printed the summary; the full-suite run was killed for memory in the sandbox)
- Origin: docs/research/2026-12-04-architecture-audit/limitations.md L23 (N470, review pass 1)
- Missing: Line and branch coverage per file. No coverage provider is installed.
- Request: Architecture audit specification, requirement 11 (metrics)
- Questions: May @vitest/coverage-v8 be added as a dev dependency?
- Suggested pick: Add the provider in the baseline-protection phase of the roadmap
- Work: Low-medium
- Impact: Low
- Necessity: Low

### G-656: Audit: no runtime measurement

- Status: Done (N496: `tools/perf-measure/measure.mjs` in Chromium against the dev server 2026-12-07, `docs/research/2026-12-04-architecture-audit/runtime-measurement.md`: buildModel median 0 to 0.2 ms per template, buildProjectModel 0.5 ms for 11 pieces, one model rebuild per action, long tasks 81 to 231 ms in rendering; React render counts, the 3D view and a production build are left to MU-24)
- Origin: docs/research/2026-12-04-architecture-audit/limitations.md L24 (N470, review pass 1)
- Missing: Render frequency, recalculation frequency and buildModel timings from a real browser run.
- Request: Architecture audit specification, requirement 11 (metrics)
- Questions: none
- Suggested pick: Measure in the performance phase of the roadmap, with the browser-on-demand toggle
- Work: Medium
- Impact: Low
- Necessity: Low

### G-657: Audit: corrections after review passes 3 to 5 not re-reviewed

- Status: Done (N495: review pass 6, `docs/research/2026-12-04-architecture-audit/review/pass-6.md`, a separate subagent re-checked the 52 corrections of passes 3 to 5 from all eleven duties against baseline ddd58af: 47 hold, 5 in part, none false; its five minor defects corrected and logged under '## Pass 6' of `review/iteration-log.md`; three of them re-checked by the main session (`git grep -c 'buildModel(' ddd58af -- src/store/designStore.ts` gives 12); `check.py stage3` OK)
- Origin: docs/research/2026-12-04-architecture-audit/limitations.md L63, L64, L72 (N470, review/specification-diff.md)
- Missing: A further review of the corrections made after passes 3, 4 and 5. Passes 4 and 5 ran at the same time, and each reviewer applied one perspective to a sample, not all eleven duties to the whole package.
- Request: Architecture audit specification, requirement 18 (review passes)
- Questions: none
- Suggested pick: Re-review the corrected synthesis documents before the first roadmap unit is built
- Work: Medium
- Impact: Low
- Necessity: Low

### G-658: Audit: partial cross-links and proposed-state diagrams

- Status: Done (N495, suggested pick: the first roadmap units are built (MU-12, MU-33), so `diagrams/target/migration-dependencies.mmd` was redrawn 2026-12-07 from `data/migration-plan.json` by unit id, MU-01 to MU-33 with every `dependsOn` edge and the gated units marked; README, roadmap and limitations L61 updated; `tools/architecture-audit/check.py stage3` OK. The rest is left, as the pick says)
- Origin: docs/research/2026-12-04-architecture-audit/limitations.md L61, L69, L70, L71 (N470, review/specification-diff.md)
- Missing: Finding-to-diagram links in the findings register; proposed-state diagrams beyond the five drawn; the per-file facts in human-readable tables (they are complete in JSON only); the migration-dependencies diagram redrawn for units MU-01 to MU-33.
- Request: Architecture audit specification, requirement 14 and 17 (diagrams, documentation package)
- Questions: none
- Suggested pick: Redraw the migration-dependencies diagram when the first roadmap unit is picked; leave the rest
- Work: Low-medium
- Impact: Low
- Necessity: Low

### G-659: Board from a seller in Material: find-it and live check not run

- Status: Done (N495, 2026-12-07: tools/material/find-it-seller.mjs 16/16 at 1280 and 390 px on the production preview and on the published URL: Material › "Board from a seller" opens the seller picker (30 products), a pick closes it; project Settings › "Choose a board for parts…" opens Material)
- Origin: N472
- Missing: No find-it test for Material → Board from a seller and project Settings → Choose a board for parts…; no live check after deploy
- Request: User 2026-12-05: Add to Material dialog, add material dialog to settings of project
- Questions: None
- Suggested pick: None
- Work: Medium
- Impact: Low
- Necessity: Low-medium
- Issue: Burst skipped the find-it test (the jsdom test needs the seller catalog in the product picker) and the live check
- Fix: tests/find-it test at 390 and 1280 px finding both texts; open the live URL after the deploy

### G-660: MU-04 editor characterization tests not built

- Status: Done (N473; 5 test files, 152 tests pass, run 2026-12-06)
- Origin: N473
- Missing: MU-04 editor characterization tests (size L): Inspector, Project panel, EditorWork, CanvasEditor
- Request: Tests only, per audit roadmap MU-04 (user pick: Tests first)
- Questions: none; scope: size L, separate session
- Suggested pick: build in its own session
- Work: High
- Impact: Medium
- Necessity: Medium

### G-661: MU-01 remaining store and commit tests not built

- Status: Done (N473; store-surface, commit-project golden and 3 preview cases, 16 tests pass, run 2026-12-06)
- Origin: N473
- Missing: MU-01 rest: tests/store-surface.test.ts and tests/commit-project-golden.test.ts (size M), and the autosave cases 1 and 8 with fake timers (RC-10)
- Request: Tests only, per audit roadmap MU-01 (user pick: Tests first)
- Questions: none; scope: size M
- Suggested pick: build in next session
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-662: Browser find-it scripts not updated for Room mode

- Status: Done (N495, 2026-12-07: run by me in Chromium on the production preview: clearances 44, connections-typed 44, ensemble 40 and 80, exploded-why 14 (exit 0), kitchen-follow-ups 54, move-to 24, room-edit 55, room-services 52, room-surfaces 64, side-panel 16, variables 25, wall-background 22, wall-picture-fit 42, all pass)
- Origin: N474
- Missing: 14 browser find-it scripts still click 'Add the room', 'Move walls', 'Adjust wall picture' or 'Solid walls' without turning Room mode on: tools/{clearances,connections-typed,ensemble,exploded-why,kitchen-follow-ups,move-to,room-edit,room-services,room-surfaces,side-panel,variables,wall-background,wall-picture-fit}/find-it*.mjs and tools/capture/flows3.mjs
- Request: Move entire room editing feature into a separate place, still in the editor (user 2026-12-06)
- Questions: none
- Suggested pick: Room mode toggle
- Work: Medium
- Impact: Low-medium
- Necessity: Medium
- Fix: Click the Room switch before each room step and off before each piece step, then run pnpm regress for those scripts; blocker: each needs a browser run, cost M

### G-665: Backup leaves out four tables, decision D8 open

- Status: Done (ADR-311; tests/backup-all-tables.test.ts 6 passed, run 2026-12-06)
- Origin: N475
- Missing: Decision D8: which of settings, accountLinks, bands, recentlyDeleted belong in the backup; tests/backup-tables.test.ts pins them as left out
- Request: MU-03 open question (audit roadmap)
- Questions: Which of the four tables should the backup carry?
- Suggested pick: user decides
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-666: Piece-editor edits leave projectModel stale

- Status: Done (N495, 2026-12-07: src/store/designStore.ts rebuilds projectModel on piece-editor edits and in syncItem; tests/store-model-invariant.test.ts has no known breaks left and checks the invariant during the editor session; related suite 1964 passed)
- Origin: N475
- Missing: An edit made in the piece editor (rename, updateCabinet, resizePiece, redo) updates the project's copy but does not rebuild projectModel until backToProject; pinned as a known exception in tests/store-model-invariant.test.ts
- Request: Found by MU-33 invariant test
- Questions: none; fix is a store change (MU-14 territory)
- Suggested pick: fix in the store write-contract unit
- Work: Low-medium
- Impact: Medium
- Necessity: Medium

### G-667: Upgrade matrix lacks version-specific fields for six versions

- Status: Done (N479; five extra fixtures v5, v7, v10, v11, v13; version 2 already carried its stock sheets; tests/upgrade-matrix.test.ts 5 passed, run 2026-12-06)
- Origin: N475
- Missing: Upgrade matrix fixtures for versions 2, 5, 7, 10, 11, 13 carry no field of their own (seller products, corner mount, stagger, open both sides, merged steps need shapes the sideboard fixture lacks)
- Request: MU-02 upgrade matrix (audit roadmap)
- Questions: none; scope
- Suggested pick: add fixtures from pieces that carry those fields
- Work: Medium
- Impact: Low-medium
- Necessity: Low-medium

### G-668: Wardrobe walls with TV: no picture on the tile and no add to the open project

- Status: Done (N499, 2026-12-08: Add to project under each wardrobe wall with a project open; tests/find-it/tv-walls.test.tsx 4 passed)
- Origin: N476
- Missing: Catalog › Highlights lists the four walls as text rows with no 3D picture, and a tap always makes a new project; it cannot add the pieces to the open project.
- Request: Add to the highlighted templates the possibility, the furniture of a L shape, C shape, G shape, and U shape furniture made of wardrobes and generally applied to the bedroom
- Questions: Should a wall join the open project, at which wall?
- Suggested pick: Tile picture from the built project model; Add to project beside Create project
- Work: Medium
- Impact: Medium
- Necessity: Low

### G-669: Wardrobe walls with TV: layout not checked in a real browser

- Status: Done (N476; `node tools/tv-walls/find-it.mjs` against the production preview: 12 of 12 PASS at 390 and 1280 px, run 2026-12-06)
- Origin: N476
- Missing: The Highlights section was checked in jsdom only; no browser find-it at 390 and 1280 px, so page scroll and row layout are unverified.
- Request: Add to the highlighted templates the possibility, the furniture of a L shape, C shape, G shape, and U shape furniture made of wardrobes and generally applied to the bedroom
- Questions: None
- Suggested pick: tools/tv-walls/find-it.mjs against the production preview
- Work: Low
- Impact: Low
- Necessity: Low

### G-670: Changes to the newly backed-up tables do not trigger an automatic backup

- Status: Done (user 2026-12-06: "Keep as is"; these changes go into the next backup, no automatic trigger)
- Origin: ADR-311
- Missing: A change to only settings, bands, Recently deleted or account links does not start an automatic folder backup by itself; it goes into the next backup (after a saved-work change, Back up now or the .zip)
- Request: Backup includes all tables (user 2026-12-06, G-665)
- Questions: Should these changes start an automatic backup too?
- Suggested pick: user decides
- Work: Low
- Impact: Low
- Necessity: Low

### G-671: Browser acceptance for the one phone editor (ADR-312)

- Status: Done (N485: `node tools/one-phone-editor/find-it.mjs` against `vite preview` of this branch's `pnpm build`, 40/40 PASS at 360 and 390 px with touch, 2026-12-06: a space tap opens Half (338 px, 40 % of 844), the drawing's svg re-frames above the half sheet, a touch drag on the handle gives Full screen covering the drawing, Home gives Collapsed with the drawing whole, a drag down collapses, peek-row targets ≥ 44 × 44 px, no sideways scroll at each stop and in a project whose peek row holds the Checks chip and the four project actions, keyboard focus outline on the handle; the in-space picks over an empty space are `tools/space-picks/find-it.mjs`, passing under N483)
- Origin: ADR-312, N480
- Missing: A Chromium check at 390x844 and 360 px of what jsdom cannot see: the drawing re-framing above the half-open sheet (--lens-h), the sheet heights at Half (40dvh) and Full, the handle drag, 44 px targets and no sideways scroll in the peek row with the Checks chip and the project actions, the in-space picks over an empty space
- Request: User decision D5 2026-12-06: Merge into one; orchestrator design: the drawing re-frames to keep the selected part in view above the sheet
- Questions: none
- Suggested pick: Write tools/one-phone-editor/find-it.mjs from tools/mobile-middle and run it against pnpm build && pnpm preview
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-672: Browser scripts still drive the removed canvas editor (ADR-312)

- Status: Done (N483: the 13 find-it scripts rewritten against the sheet; `pnpm regress --no-build` mobile-middle size-tags divide-handles divide-lens space-picks problem-pins output-lenses pin-and-deep tool-row touch-targets exploded-why nesting-package wizard-rework 13/13 PASS and `node tools/catch-up/live-verify.mjs` 79 passed, 0 failed, 2026-12-06; capture/flows3 had stale comments only, not run: on request only)
- Origin: ADR-312, N480
- Missing: tools/mobile-middle, size-tags, divide-handles, divide-lens, space-picks, problem-pins, output-lenses, pin-and-deep, tool-row, touch-targets, exploded-why, nesting-package, wizard-rework, capture/flows3 and catch-up/live-verify still look for the edit bar, the selection ladder, the card head (Taller card, Jump to section) or Find an action, which ADR-312 removed; they need rewriting against the sheet (peek row, handle slider, Results fold). Not run: no browser run in this session
- Request: Repo rule 2026-11-10: a change that makes tests or scripts stale fixes them in the same pull request, or lists each one as a blocker
- Questions: none
- Suggested pick: Rewrite each against the sheet in one pass with pnpm regress <word>
- Work: Medium-high
- Impact: Low-medium
- Necessity: Medium

### G-673: Browser find-it for the 3D Move bar's one-time Move alone button

- Status: Done (N485: `node tools/move-alone/find-it.mjs` against `vite preview` of this branch's `pnpm build`, 30/30 PASS at 1280 and 390 px, 2026-12-06: two connected base cabinets; the Move to group shows the Move alone checkbox; in 3D, Move pressed shows Move alone right after it, not pressed; a 3D drag without it moves both by the same mm, with it pressed moves one piece only, the button turns back to not pressed and the seam tick goes; Move off hides it; 3D drags by mouse on desktop and CDP touch on the phone in software GL)
- Origin: N482
- Missing: The 3D view is mocked in jsdom, so the Move alone button over the 3D view (shown while Move is on) has no find-it; find the button 'Move alone' next to 'Move' at 390 and 1280 px, press it, drag a connected piece, and check the neighbour stays and the button turns off.
- Request: user 2026-12-06: one-time toggle 'move alone' which appears when move is also on
- Questions: none
- Suggested pick: browser script tools/move-alone/find-it.mjs
- Work: Low-medium
- Impact: Medium
- Necessity: Medium

### G-674: Align has no room-wall bound

- Status: Done (N484: `keepOutOfWalls`/`intoWalls` in `src/core/wallStop.ts`; `alignSelection` keeps a piece that would cross a wall where it was and names it; `tests/align-wall-bound.test.ts` fails without the fix, passes with it)
- Origin: N482
- Missing: alignSelection (src/core/align.ts) moves the other selected pieces to the first one with no room-wall check; whether it can put a piece into a wall is unverified (research 01-reasoning.md:142-143). User 2026-12-06: 'clicking the align button also moves all the other … into the wall'.
- Request: user 2026-12-06 editor UX complaint (4)
- Questions: Which button did the user mean: Align (selection) or Move to?
- Suggested pick: reproduce first, then bound Align by the room walls as Move to is
- Work: Medium
- Impact: Medium-high
- Necessity: High

### G-675: Browser scripts still pick catalog rows by the removed .start-group .row-btn

- Status: Done (N488 moved 48 scripts to `pickCatalogRow`/`catalogRows`; 46 passed in that run; editor-nav passes 67/67 after N489 (G-678 fixed, and a touch tap on the sheet handle no longer clicks what rises under it); stage-card is left to G-677, a layout question, not a stale selector)
- Origin: N483 (G-672 pass, 2026-12-06)
- Missing: N488 (2026-12-06) moved all 48 find-it scripts that picked catalog rows, and tools/capture/flows3.mjs, to one helper, `pickCatalogRow`/`catalogRows` in tools/lib/steps.mjs (the list 'Start from', or the grouped rows with the finder off), plus `addRoom`/`roomMode` for the Room switch (N474) and the phone hints skipped by default in tools/lib/harness.mjs; 46 of 48 scripts pass (pnpm regress --no-build, 2026-12-06). Still failing for other reasons: tools/editor-nav/find-it.mjs at 390 px (app bug G-678: the grouped Catalog page is 930 px wide on a phone) and tools/stage-card/find-it.mjs at 1280 px (G-679: the plan toolbar wraps Clear. since Move alone). Closes when both pass
- Request: Repo rule 2026-11-10: a change that makes tests or scripts stale fixes them or lists each one as a blocker; keep every browser find-it script green (R3)
- Questions: none
- Suggested pick: Replace the selector with getByRole('list', { name: 'Start from' }).getByRole('button') in every script, then pnpm regress --no-build
- Work: Low-medium
- Impact: Low-medium
- Necessity: Medium

### G-676: Drawer groups: browser find-it script

- Status: Done (N495, 2026-12-07: tools/drawer-groups/find-it.mjs 28/28 at 360 and 390 px with the app's default (groups on) on the production preview and on the published URL: groups on by default, row sticky, fits or scrolls itself, buttons 44 px, no page sideways scroll, Settings opens Construction with the sheet at Full screen, a project offers Room, picking it hides the pieces list)
- Origin: ADR-313, N486 (burst)
- Missing: tools/drawer-groups/find-it.mjs against the production build at 360 and 390 px: the group row's sticky position and sideways scroll, 44 px targets, no page scroll at 390 px, Settings opening the sheet full on a phone
- Request: user 2026-12-06: build the drawer groups rework as one PR (ui-rework, step 13 browser script per slice)
- Questions: none
- Suggested pick: write the script on catch-up; cost M
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-677: Drawer groups: notch and rail sizes in Contents

- Status: Done (goal 2026-12-07 "auto accept recommended": suggested pick accepted, notch sizes and rail drop stay in Contents as built, no code change; reopen if the user's phone review wants them in Sizing)
- Origin: ADR-313, N486
- Missing: notch sizes and rail drop stay in Contents. (Done: the pieces list hides while a project group is shown, user 2026-12-06 "hide pieces list in project groups", N486; Room is a project group, user pick 2026-12-06, N487; both in `tests/find-it/drawer-groups.test.tsx`.)
- Request: user 2026-12-06: if I click the sizing button it will only show the resizes of the chosen piece ... extrapolate and define the groups
- Questions: Should notch and rail sizes move to Sizing?
- Suggested pick: keep as built until the user reviews it on the phone
- Note 2026-12-07 (goal "auto accept recommended"): the suggested pick is applied, the sizes stay in Contents as built; the gap stays Open because the pick itself waits for the user's review on the phone.
- Work: Low-medium
- Impact: Low-medium
- Necessity: Low

### G-678: Grouped Catalog page is 930 px wide on a 390 px phone

- Status: Done (N489: `.catalog-page` gets `grid-template-columns: minmax(0, 1fr)`; `node tools/editor-nav/find-it.mjs` 67/67 at 390 and 1280 px against a production build, 2026-12-06)
- Origin: N488 (G-675 pass, 2026-12-06)
- Missing: With the catalog finder off (More switch, ADR-291), the grouped Catalog page lays out 930 px wide on a 390 px phone (Chromium, isMobile): document scrollWidth 930, header, switches and the sticky toolbar's room chips (.catalog-toolbar .group-index, nowrap with overflow-x auto) all 914 px; the page scrolls sideways and the New piece dialog opens off screen, so tools/editor-nav/find-it.mjs fails at 390 px on New piece › Open shelving (the dialog intercepts the tap). Likely a flex or grid child without min-width: 0 around the chip row (N466 sticky chips). Not fixed: app code was out of scope for the script pass
- Request: Hard rule: no horizontal page scroll at 390 px (CLAUDE.md, Engineering conventions); keep every browser find-it script green (R3)
- Questions: none
- Suggested pick: Give the toolbar's chip row container min-width: 0 so the chips scroll inside it, then rerun pnpm regress --no-build editor-nav
- Work: Low
- Impact: Medium
- Necessity: Medium-high

### G-679: Desktop plan toolbar wraps Clear. to a second row (Move alone in the row since ADR-251)

- Status: Done (N496, suggested pick A: on a desktop Move alone sits behind the plan toolbar's Options menu; `tools/stage-card/find-it.mjs` 61/61, `tools/move-alone/find-it.mjs` 30/30, `tools/ui-audit-3d/find-it.mjs` 28/28 on the production preview 2026-12-07)
- Origin: N488 (G-675 pass, 2026-12-06)
- Missing: At 1280 px the project plan's toolbar is Fronts, Select, Snap, Move alone (ADR-251, PR #332, 2026-11-26) and Clear.; Clear. now wraps to a second row (y 135 vs 100), so tools/stage-card/find-it.mjs fails its check '"Fronts", "Snap", "Select" and "Clear." on one row' (G-269, ADR-144). Either the row should fit (Move alone behind Options, or shorter labels) or the one-row rule no longer holds and the check changes
- Request: Keep every browser find-it script green (R3); the one-row toolbar came from ADR-144 / G-269
- Questions: Should the desktop plan toolbar stay on one row now that it has Move alone? A: yes, fit the row (app change); B: no, two rows are fine (change the script's check)
- Suggested pick: A: keep one row; move Move alone into the toolbar's Options menu on desktop as on a phone, then rerun pnpm regress --no-build stage-card
- Work: Low
- Impact: Low
- Necessity: Low-medium

### G-680: Browser find-it scripts still use the removed UI (breadcrumb, Up one level, Fronts checkbox, Look, Section, Isolate, Export scene, bar Settings/Material)

- Status: Done (N491, 2026-12-07: scripts rewritten for PR #416; ran by me in Chromium on the production preview: drill-select, editor-nav, material (2), one-phone-editor, drawer-shell, mobile-middle, piece-size all PASS; catch-up 101/101 on a test-backend build. Subagent full pass reported 85/102 (24/102 before); the rest are G-682, G-683, G-684)
- Origin: N490, UI trim (user 2026-12-07)
- Missing: tools/lib/steps.mjs selectionDepth reads the removed 'Where this space sits' path; about 47 `tools/*/find-it*.mjs` scripts query removed controls (grep list in N490). They were not run or updated in this burst.
- Request: user 2026-12-07: remove breadcrumb, Up one level, realistic, section, isolate, exports; move Settings/Material/theme/account into the menu; Fronts as a button
- Questions: none
- Suggested pick: Rewrite selectionDepth from the drawer title and selection state, then run pnpm regress and fix each script
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-681: Browser find-it and live-verify for the UI trim (N490)

- Status: Done (N493, 2026-12-07: new tools/ui-trim/find-it.mjs, 42/42 at 390 and 1280 px on the local production preview and 42/42 on the live site https://chiriacsergiucs-v2.github.io/furniture-builder/ at main 61800e7, Deploy run 47764018353; View in AR by tools/ar 94/94; the account item by tools/catch-up 101/101 in N491)
- Origin: N490, burst 2026-12-07
- Missing: No browser run at 390 and 1280 px of: More menu Settings, Material, Light/Dark theme, Sign in/Account; the smaller project name in the bar; the Fronts button and the lower Plan/3D/Both row; Render beside Client sheet; View in AR button; rectangular What to change buttons. Not live-verified.
- Request: user 2026-12-07 UI trim, delivery pick: One PR, burst
- Questions: none
- Suggested pick: Run on catch-up
- Work: Low-medium
- Impact: Medium
- Necessity: Medium

### G-682: Phone view row below the 44 px touch target after N490

- Status: Done (N492, 2026-12-07: user picked "Keep 32 px everywhere"; touch-targets, control-rule and ui-critique exempt the View row and PASS in Chromium on the production preview)
- Origin: N491 browser run (touch-targets, control-rule, ui-critique), 2026-12-07
- Missing: At 390 px the View row buttons (Front, 3D, Both, Fronts) are 32 px tall and the segmented box 24.8 px; touch-targets wants 44 px, control-rule 38 or 30 px. Passes on the build before PR #416.
- Request: User 2026-12-07: Plan/3d/both height smaller (N490)
- Questions: Keep the smaller row and relax the touch-target rule for it, or restore 44 px taps on phones?
- Suggested pick: Restore 44 px tap height on coarse pointers, keep the slim look on desktop
- Work: Low
- Impact: Medium
- Necessity: Medium-high

### G-683: Quick counts card over 3D fails at 1280 px after N490

- Status: Done (N493, 2026-12-07: stale script, not an app bug: ui-polish clicked at 70 % of the svg height, which landed on the floor line once the view row got slimmer; it now clicks inside the carcass. ui-polish 52/52 in Chromium on the production preview)
- Origin: N491 browser run (ui-polish), 2026-12-07
- Missing: ui-polish: FAIL 1280px Quick counts card over 3D, twice on the current build; 52/52 on the build before PR #416. Cause not found.
- Request: G-680 cleanup scripts
- Questions: None
- Suggested pick: Debug the card's placement with the trimmed view tools
- Work: Low-medium
- Impact: Low-medium
- Necessity: Medium

### G-684: Browser scripts failing before N490 (room mode, catalog, stage card, gaps)

- Status: Done (N493, 2026-12-07: run by me in Chromium on the production preview: gaps 40, ui-audit-3d 28, shell 119, divide-lens 12, project-actions 24, room-services 52, room-edit 55, room-surfaces 64, room-glb 36, stage-card 61/61, all pass. Stale scripts updated for N463, N468, N474, N482, ADR-291 and ADR-313; two app fixes: the plan tool row fits the 448 px plan, and the catalog family scrolls below the taller sticky search row. Left open: catalog-flows page height G-685, look-render run time G-686)
- Origin: N491 browser run, 2026-12-07
- Missing: Failing on main before PR #416 too: stage-card one-row check; gaps Gaps in More; ui-audit-3d waits for Move alone; project-actions .room-fold; room-surfaces Sideboard; catalog-flows page height; room-edit, room-glb, room-services, shell; divide-lens Divide this space region. look-render 1280 px hits the 300 s software-GPU cap.
- Request: G-680 cleanup scripts
- Questions: None
- Suggested pick: Fix per script against current UI (room mode N474, drawer groups)
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-685: Catalog page at 390 px is 20641 px tall as it opens, over the 17 000 px check

- Status: Done (N497, 2026-12-07: user pick "Raise the limit"; catalog-flows checks under 22 000 px, 35/35 in Chromium on the production preview)
- Origin: N493 browser run (catalog-flows), 2026-12-07
- Missing: catalog-flows: FAIL 390px page under 17 000 px tall as it opens (paged, N311) — 20641 px. Paging works (at most 4 families per room group); groups are taller (Kitchen 3605 px, Hallway 3424). N311 measured 15996 px; the 17 000 limit was an agent's pick.
- Request: User 2026-12-07: Fix it (G-684)
- Questions: Shorten the catalog page at 390 px, or raise the limit to fit the current catalog?
- Suggested pick: Ask the user
- Note 2026-12-07 (goal "auto accept recommended"): the suggested pick is "Ask the user", so there is nothing to auto-accept; asked in the session reply.
- Work: Low-medium
- Impact: Low
- Necessity: Low-medium

### G-686: look-render at 1280 px exceeds the 300 s browser-run cap

- Status: Done (N495, 2026-12-07: run by me in the background with no 300 s cap: tools/look-render/find-it.mjs at 1280 px 16/16 in Chromium on the production preview, the whole 1280 × 720 render and Save PNG (render.png 1280×720), no requests leave the device; 390 px passed 16/16 before. The cap was the agent run's, not pnpm regress, which reads the script's regress-timeout: 3300)
- Origin: N491 browser run, 2026-12-07
- Missing: look-render 1280 px: every check passes up to the sample count; the software-GPU path trace then runs about 25 minutes and hits the 300 s cap in pnpm regress. 390 px passes 16/16.
- Request: G-680 cleanup scripts
- Questions: None
- Suggested pick: Lower the render target size or sample goal in the script at 1280 px
- Work: Low
- Impact: Low
- Necessity: Low

### G-687: Split piece: jsdom find-it test

- Status: Done (N494, 2026-12-07: tests/find-it/split-piece.test.tsx, 2 passed at 390 and 1280 px: Sideboard → More: clearance, merge → "Split at divider 2: 2 left, 1 right" → Split → All pieces (2))
- Origin: N494 (burst, 2026-12-07)
- Missing: tests/find-it test finding 'Split at divider 2: 2 left, 1 right' at 390 and 1280 px
- Request: split it into 2 pieces. One would take 2 places and the second one would take 1
- Questions: None
- Suggested pick: Write the jsdom find-it on catch-up
- Work: Low
- Impact: Low-medium
- Necessity: Medium

### G-688: Split piece: live-verify after deploy

- Status: Done (N494, 2026-12-07: live-verified by me in Chromium on the published URL with tools/split/find-it.mjs at 1440 and 375 px: 16/16, Sideboard A 1059 mm + Sideboard B 541 mm = 1600 mm, no sideways scroll, no page errors)
- Origin: N494 (burst, 2026-12-07)
- Missing: Open the published app and find 'Split at divider'
- Request: split it into 2 pieces. One would take 2 places and the second one would take 1
- Questions: None
- Suggested pick: Live-verify on catch-up
- Work: Low
- Impact: Low
- Necessity: Medium

### G-689: Room from 3D model: the user's own GLB files not checked on the live URL

- Status: Done (N500, 2026-12-08: the user's living-room-v12-contrast.glb on the published URL, tools/room-glb/find-it.mjs with ROOM_GLB 46/46)
- Origin: N458, N459 burst debt, 2026-12-07
- Missing: Import room from 3D model and Use this room were proven live with a synthetic box-room GLB (tools/room-glb/find-it.mjs 36/36); the user's living-room-v5-contrast.glb was never loaded on the published site.
- Request: The 3d model is complete.
- Questions: Can the user attach the GLB file to a session, or check it on the live site?
- Suggested pick: User loads the file on the live site and reports, or attaches it so tools/room-glb/find-it.mjs can run with it.
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-690: Live-verify the 3D-first view and the Each section / Whole space question (N501)

- Status: Done (2026-12-08: live site, Chromium: tools/section-fronts/find-it.mjs 11/11 at 390 and 1280 px; tools/ui-trim/find-it.mjs 46/46, opens on 3D, Front · 3D)
- Origin: N501 burst, 2026-12-08
- Missing: Not opened on the live URL: View switch Front · 3D opening on 3D; a front on a divided space asking Each section or Whole space.
- Request: User 2026-12-08: Remove the both, 3d is the default one always; flaps should apply for each of the divided spaces
- Questions: none
- Suggested pick: Run tools/ui-trim and the find-it steps on the live site after merge
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-691: Browser find-it and live-verify of the Hardware tab product choice (N502)

- Status: Done (2026-12-08: live site, Chromium: tools/hardware-product/find-it.mjs 11/11 at 390 and 1280 px, single piece and the All pieces / Only this piece question)
- Origin: N502 burst, 2026-12-08
- Missing: No Chromium run or live check of: a Hardware line opening the product picker; All pieces / Only this piece in a project.
- Request: User 2026-12-08: In the hardware tab, add possibility to click on an entry and choose a product, choice can be applied to any or all
- Questions: none
- Suggested pick: Browser script on the production preview, then the live site after merge
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-692: Drawer bloat fixes from the 2026-12-08 audit not picked

- Status: Done (2026-12-08, N504: all 21 findings D1-D21 fixed; Chromium on the production preview: tools/drawer-groups, tools/editor-nav 66/66, tools/multi-select-views pass at 390 and 1280 px; pnpm test 3024 passed)
- Origin: N503, docs/research/2026-12-08-drawer-ux-audit.md
- Missing: None of the findings D1-D21 is fixed; the audit was read-only by request
- Request: identify what is bloating the UX/UI unnecessarily
- Questions: Which findings to fix, and in which order?
- Suggested pick: Fix the five summary items first (D1, D2, D14, D5-D8, D3-D4), one PR in burst
- Work: Medium
- Impact: High
- Necessity: Medium-high

### G-693: Live scripts cannot reach a cut-sheet print window or a project's wall-picture Shopping CSV

- Status: Done (N508, 2026-12-08: tools/prints-exports/find-it-warnings.mjs 34/34 on the live URL, run in this session: the print window shows the "De verificat" heading with the Romanian door-width warning, and a project with a Wall 1 picture exports a Shopping CSV with the Romanian header, the board row and no picture data. The run also found English hardware, band and board text in the Romanian Shopping CSV; fixed in the same change, tests/shopping-csv.test.ts)
- Origin: N324/N388-era burst debt, backlog rows at lines 384 and 413; catch-up 2026-12-08
- Missing: No live run opens the print window with a cut-sheet warning, or exports Shopping CSV from a project with wall pictures; jsdom tests cover the print text only
- Request: catch up (user 2026-12-08)
- Questions: none
- Suggested pick: Extend tools/print and the Shopping CSV script to a project with a wall picture, then run them on the live URL
- Work: Low-medium
- Impact: Low
- Necessity: Low

### G-694: Flow components: order-free flows not played in a browser

- Status: Done (N507, 2026-12-08: tools/flow-cost/run.mjs played all 30 flows at 1280 and 390 px in Chromium on the production preview, 60 runs; docs/research/2026-12-08-flow-cost-audit.md)
- Origin: N505, docs/research/2026-12-08-flow-components.md
- Missing: No browser run plays a size-first, room-first, project and revisit flow; flows 12, 17, 23 and 25 (resize after later steps, a run after a resize, shrinking the room under placed pieces) are inferred, not run
- Request: define all of the components that could define an entire flow (user 2026-12-08)
- Questions: none
- Suggested pick: One browser script per section of the doc, four flows, on the production preview
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-695: Flow cost plan P1-P14 not picked

- Status: Done (2026-12-08: P1-P4 built in N509; P5, P7-P9, P10 for the Contents reset, P11-P14 built in N514; P6 is G-698 and P10's front question is G-699)
- Origin: N507, docs/research/2026-12-08-flow-cost-audit.md
- Missing: P5-P14 are not built; P1-P4 were picked and built in N509 (user 2026-12-08: "P1–P4", "Place right away")
- Request: come up with a plan how to adjust the switching between groups and the overall usage of the UI (user 2026-12-08)
- Questions: Which of P5-P14 to build next, and in which order?
- Suggested pick: P5-P8 next, in the audit's order
- Work: Medium-high
- Impact: High
- Necessity: Medium-high

### G-696: Placing state unreachable after P4

- Status: Done (N512, 2026-12-08, user pick "Remove after #449": the placing state, `placeAt`, `stopPlacing`, the placing banner, the place-on-tap branch and their three texts with their Russian entries removed; `pnpm exec vitest related` on the changed source 362 files, 3025 passed; the 21 changed test files 203 passed; typecheck, lint, format:check exit 0)
- Origin: N509
- Missing: addPiece and insertTemplate no longer set placingItemId; the placing banner, placeAt, stopPlacing, the tapMode place branch and their texts (with ru entries) remain as unreachable code
- Request: Place right away (user 2026-12-08, P4)
- Questions: None
- Suggested pick: Remove the placing state, banner and texts in one cleanup change
- Work: Medium
- Impact: Low
- Necessity: Low-medium

### G-697: one-phone-editor script needs a new overlap setup

- Status: Done (2026-12-08: the second chest's From left set to 0 makes the overlap; `node tools/one-phone-editor/find-it.mjs` 40/40 PASS on the production preview)
- Origin: N509
- Missing: tools/one-phone-editor/find-it.mjs made an overlap by tapping the plan while placing the second chest; with P4 the chest is placed beside the first, so its Checks chip check fails until the overlap is made another way (for example From left in Position)
- Request: Place right away (user 2026-12-08, P4)
- Questions: None
- Suggested pick: Set the second chest's From left to 0 in the sheet, then check the Checks chip
- Work: Low-medium
- Impact: Low
- Necessity: Medium

### G-698: Phone Cut list results inside the drawer (flow cost P6)

- Status: Done (2026-12-09, N526, ADR-314: the Cut list place stays; a Results button in the phone peek row opens the results card, checked at 360 and 390 px on the preview build)
- Origin: N514
- Missing: On a phone the results are still their own place (Cut list); the next edit first goes back to Editor (+2 per flow). The Results group already opens each output as a card over the drawing (ADR-288); P6 would route Cut list there or drop the place
- Request: Flow cost plan P1-P14 (user 2026-12-08)
- Questions: Keep the Cut list place and also open results in the drawer, or remove the place from the phone bar?
- Suggested pick: Keep the place; add a Results shortcut in the peek row
- Work: Medium
- Impact: Medium
- Necessity: Low-medium

### G-699: Front on a divided space: default instead of the question (flow cost P10, P-b)

- Status: Done (2026-12-09, N526, ADR-314: one front across the whole space at once, with Undo and "Put one on each section" in the notice; tools/section-fronts/find-it.mjs 11/11)
- Origin: N514
- Missing: Pair, Sliding or Door on a divided space still asks 'each section, or one across the whole space?'; P10 asked for Undo instead of the prompt, which needs a default choice
- Request: Flow cost plan P10 (user 2026-12-08)
- Questions: Which default: one front across the whole space, or one on each section?
- Suggested pick: One across the whole space, with Undo and a 'Put one on each section' link in the notice
- Work: Low-medium
- Impact: Low-medium
- Necessity: Low-medium

### G-700: Phone drawing labels and in-space picks too small (F3, F4)

- Status: Done (2026-12-09: F3 in N518; F4 in N527, plan labels at least 11 px and hidden when they do not fit, user pick "Floor + hide overflow"; measured on the production preview: labels 13 px high, were 3 px on the live site at 390 px; the plan height left as G-709)
- Origin: N515
- Missing: Elevation in-space picks over a narrow space read 'She'/'Dra' at 39 px and overlap the divider handle; plan labels are 3 px tall (F3, F4)
- Request: user 2026-12-08 goal: mobile is hard to work with; mobile review 2026-12-09
- Questions: none
- Suggested pick: Move narrow-space picks to the sheet; fit the plan to the pieces with an 11 px label floor
- Work: Medium
- Impact: High
- Necessity: Medium-high

### G-701: Phone sheet hides primary actions and fields (F5, F6, F13)

- Status: Done (2026-12-09, N526, ADR-314 with N517: Half sheet at 60 %, body 448 px at 390 x 844; Apply pinned and search sticky since N517; tools/one-phone-editor/find-it.mjs 40/40)
- Origin: N515
- Missing: Half sheet body is 280 px; Apply material and the Width field sit below the bottom nav; catalog search is below the fold and the keyboard hides results (F5, F6, F13)
- Request: user 2026-12-08 goal: mobile is hard to work with; mobile review 2026-12-09
- Questions: Raise Half to ~60 % or pin the primary action?
- Suggested pick: Pin primary actions to the sheet bottom; search first and sticky
- Work: Medium-high
- Impact: High
- Necessity: High

### G-702: Phone quick counts and Cut List place lose room to the stage and sheet (F9, F16)

- Status: Done (2026-12-09, N519: in Compose the quick-count card docks above the view with 44 × 44 steppers, each hit-testing to itself; with a results tab open the Build stage is 28vh, so the Sheets layout starts at y 659, before 777; measured on the preview build at 390 px)
- Origin: N515
- Missing: Quick-count card sits under the Half sheet and cannot be tapped; the Cut List place keeps the 400 px stage so results start at y 777 (F9, F16)
- Request: user 2026-12-08 goal: mobile is hard to work with; mobile review 2026-12-09
- Questions: none
- Suggested pick: Anchor the card under the view switch; collapse the stage in the Cut List place
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-703: Sheet layout labels overflow on a phone (F15)

- Status: Done (2026-12-09, N516: clipLabel cuts a part name to its rect; tests/sheet-label-clip.test.ts 3/3; 0 overflowing labels at 390 px on the preview build)
- Origin: N515
- Missing: Sheet layout part labels overflow their rects and collide (F15)
- Request: user 2026-12-08 goal: mobile is hard to work with; mobile review 2026-12-09
- Questions: none
- Suggested pick: Clip labels to the part rect; drop the piece prefix when narrow
- Work: Low-medium
- Impact: Medium
- Necessity: Medium

### G-704: Whole-project material takes 7 taps on a phone (F18)

- Status: Done (2026-12-09: suggested pick auto-accepted; Whole project now starts with every part ticked (`src/ui/MaterialDialog.tsx`); the board select already had the name Board; `tests/find-it/board-choices.test.tsx` 2/2, fails 2/2 without the change; row N528)
- Origin: N515
- Missing: Whole-project material still needs a part filter; the board select has no accessible name; Apply below the fold (F18)
- Request: user 2026-12-08 goal: mobile is hard to work with; mobile review 2026-12-09
- Questions: Default parts to All when Whole project is picked?
- Suggested pick: Default to all parts; label the select Board
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-705: Tab row and Move toolbar overflow with no cue (F19)

- Status: Done (2026-12-09, N516: edge shade on the phone group row; 3D tool row fades its end until scrolled there, measured on the preview build)
- Origin: N515
- Missing: Project piece tabs overflow sideways with no cue; the 3D Move toolbar cuts 'Snap' at 360 px (F19)
- Request: user 2026-12-08 goal: mobile is hard to work with; mobile review 2026-12-09
- Questions: none
- Suggested pick: Edge fade on the tab row; wrap the toolbar at 360
- Work: Low-medium
- Impact: Medium
- Necessity: Medium

### G-706: Touch selection and Move drag imprecise (F8, F20, F21)

- Status: Done (2026-12-09, N526, ADR-314: a touch Move drag moves only the selected piece (CDP touch drag on the preview build); taps stop at the deepest space (drill-select 26/26, selection-look 21/21); the rest is G-708)
- Origin: N515
- Missing: Move drag on touch grabs the piece under the finger, moves 80 px to 1090 mm and leaves the frame; 3D taps wrap between whole and space; drawing taps wrap back to Whole cabinet on the 3rd tap; editor opens on 3D (F8, F20, F21)
- Request: user 2026-12-08 goal: mobile is hard to work with; mobile review 2026-12-09
- Questions: Open a single piece on Front by default?
- Suggested pick: Drag only the selected piece; lower touch gain; stop drill-in at the deepest space
- Work: Medium-high
- Impact: High
- Necessity: Medium-high

### G-707: Phone review questions: Front view doors, notices, first-run modal (F10, F24, F25)

- Status: Done (2026-12-09: F10 door swing marks in N544; F24 one "I own some of these…" button per parts list in N545 (user pick "Show once per list"); F25 the first-run modal stays (user pick "Keep it"); tests/find-it/owned-parts.test.tsx 2/2)
- Origin: N515
- Missing: 'I own this' notice noise; first-run modal (F24, F25). F10 (doors in the Front view) is built in N544: a swing mark on each hinged door; knobs show where a handle is chosen
- Request: user 2026-12-08 goal: mobile is hard to work with; mobile review 2026-12-09
- Questions: Quieter 'I own this' notices? Keep the first-run modal?
- Suggested pick: Ask the user
- Work: Low-medium
- Impact: Low-medium
- Necessity: Low

### G-708: Touch Move gain and frame; editor opens on 3D (F8, F21 rest)

- Status: Done (2026-12-09: user pick; row N531: a finger drag in 3D slides on the plane through the pressed point and stops at the view edge; a single piece opens on Front on a phone; unit and jsdom tests; a real-phone check is G-711)
- Origin: N526
- Missing: A touch Move drag of the selected piece still moves about 1090 mm for 80 px and can leave the frame; a single piece opens the editor on 3D (F8). The G-706 picks (drag only the selected piece, stop at the deepest space) are built
- Request: user 2026-12-08 goal: mobile is hard to work with; mobile review 2026-12-09
- Questions: Open a single piece on Front by default on a phone?
- Suggested pick: Lower the touch gain; keep the piece inside the frame; open on Front
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-709: Phone plan is about 100 px tall, so no piece label fits

- Status: Done (2026-12-09: user pick "Taller phone plan"; row N532: each phone view is at least 260 px high and scrolls inside the stage; plan 358 × 210 px, was 358 × 49; "Desk with pedestal" now shows at 14 px on a phone; narrow pieces stay hidden, G-712)
- Origin: G-700 / N527 (mobile review F4)
- Missing: On a 390 px phone the plan draws a 2.6 m run about 100 px tall; with the 11 px label floor every piece label is hidden there (measured 2026-12-09, production preview)
- Request: user 2026-12-08 goal: mobile is hard to work with; G-700 suggested pick: fit the plan to the pieces
- Questions: Fit the phone plan to the pieces only (drops the room outline, set rooms and plan picture from the frame, against ADR-167 and ADR-208), give the plan more height on a phone, or keep labels hidden there?
- Suggested pick: Ask the user
- Work: Medium
- Impact: Medium
- Necessity: Low-medium
- Conflicts: ADR-167 and ADR-208 frame the room, set rooms and plan picture

### G-710: catch-up and ui-trim browser scripts fail on main

- Status: Done (N533: ui-trim 46/46, catch-up 41/41 on the production preview, 2026-12-09)
- Origin: N531 check run (G-708), 2026-12-09
- Missing: tools/catch-up/find-it.mjs crashes at its More › Account step (TimeoutError at steps.mjs:105) and tools/ui-trim/find-it.mjs fails 'More menu shows Settings' and 'More menu shows Material' at 390 px, on a clean origin/main build too
- Request: R3 find-it scripts must pass
- Questions: Fix the two scripts to the current More menu now, or leave them until pnpm regress is next run?
- Suggested pick: Fix them to the current menu (Work Low-medium)
- Work: Low-medium
- Impact: Low
- Necessity: Low-medium

### G-711: Touch Move drag not tried on a real phone

- Status: Done (user 2026-12-12 "Accept emulation": closed on the Chromium touch-emulation drag, live on Deploy 48425510339, an 80 px drag stops at the back wall, "From back 0 mm"; reopen if the user's phone shows a problem)
- Origin: N531 (G-708)
- Missing: No real touch drag was run on a phone. Chromium touch emulation (390 x 844, preview build, 2026-12-09): an 80 px finger drag of the selected piece in 3D Move moved it from 'From left 600, From back 0' to 'From left 1220, From back -400 mm', so it follows the finger along the pressed-point plane, but screen-right also moved it 400 mm behind the back wall (a drag now stops at the walls, N547); a press off the selected piece moved nothing
- Request: user 2026-12-08 goal: mobile is hard to work with
- Questions: Can you drag a piece in 3D Move mode on your phone and say whether it now follows your finger?
- Suggested pick: You try it on the phone; Claude fixes what you report
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-712: Narrow pieces keep no plan label on a phone

- Status: Done (user decision 2026-12-09 "Keep hidden", N534)
- Origin: G-709 / N532
- Missing: On a 390 px phone the plan of a 2.6 m run draws at most 0.111 px/mm whatever its height, so an 11 px label of a 600 mm piece ('Base cabinet, 1 door', about 100 px) does not fit and is hidden; only wide pieces (a desk) show a name
- Request: user 2026-12-08 goal: mobile is hard to work with; G-700, G-709
- Questions: Let the phone plan pan sideways inside its frame (page still does not scroll), fit the phone plan to the pieces only (against ADR-167 and ADR-208), shorten labels on a phone, or keep narrow labels hidden?
- Suggested pick: Ask the user
- Work: Medium
- Impact: Medium
- Necessity: Low-medium
- Conflicts: ADR-167 and ADR-208 frame the room, set rooms and plan picture

### G-713: A mirrored sink drawer's notch is 1 mm off the reflected place

- Status: Done (ADR-316, N535: tests/arrange.test.ts and the mirror fuzz test with notches, 9/9 at FUZZ_N=30000, 2026-12-09)
- Origin: ADR-315 fuzz, 2026-12-09
- Missing: A sink drawer's U-cut notch is centred with floor((box width - notch width) / 2), so on an odd width the extra 1 mm is always on the right; a mirrored copy puts its notch, back parts and trap sides 1 mm from the reflected place. The mirror fuzz test leaves designs with a U-cut out of its reflection check
- Request: ADR-205 Decision G-032: mirrored copies match the original to the mm
- Questions: Add a mirrored marker to the U-cut (a design-document change, new ADR), or accept the 1 mm?
- Suggested pick: Ask the user
- Work: Low-medium
- Impact: Low
- Necessity: Low

### G-714: Project leftovers are lost from view when a board is renamed

- Status: Done (N543: tests/project-leftovers.test.ts and tests/find-it/project-sheets-leftovers.test.tsx pass, 2026-12-09)
- Origin: ADR-317, N540, 2026-12-09
- Missing: Project leftovers are keyed by the merged board key (name, thickness, grain); renaming a board in a piece changes the key, so the old list stays saved but unused and does not show on the Sheets tab
- Request: G-609: leftovers on the project, by merged board
- Questions: Move the list to the new key on rename, or show orphaned lists for the user to reassign?
- Suggested pick: Show orphaned lists on the Sheets tab with a Move to board choice
- Work: Low-medium
- Impact: Low
- Necessity: Low

### G-715: Material: 'defaults to sheets' answer unclear after N528

- Status: Done (2026-12-09, N545: user pick "After Apply, show Sheets": a board on the whole project closes Material, opens the Cut list on its Sheets tab and shows the result as a notice; tests/find-it/board-choices.test.tsx 2/2)
- Origin: N544
- Missing: The user answered 'Open on Sheets tab' for whole-project material (2026-12-09), after N528 already made Whole project tick every part; what the Sheets tab should do in the material flow is not settled
- Request: user 2026-12-09 pick 'Matrtial: defaults to sheets', then 'Open on Sheets tab'
- Questions: After Apply on Whole project, open the Cut list Sheets tab? Or start whole-project material from the Sheets tab?
- Suggested pick: Ask the user
- Work: Low-medium
- Impact: Low
- Necessity: Low

### G-716: Run-length rail and corner rail for wall-hung pieces

- Status: Done (ADR-319)
- Origin: ADR-318 (2026-12-09, scope)
- Missing: One rail across a run of wall-hung pieces, and a scheduled rail for wall-hung corner units (they keep the line asking to choose brackets).
- Request: they're gonna be using Rails
- Questions: One rail per run (length = run width) or one per piece; which rail for an L-shaped corner?
- Suggested pick: One rail per piece as today
- Work: Medium
- Impact: Medium
- Necessity: Low-medium

### G-717: Bracket warning measured against the project rail gap

- Status: Done (ADR-319)
- Origin: ADR-318 (2026-12-09, scope)
- Missing: The bracket warning still checks a 15 mm back inset; it does not compare with the project rail gap (the generator sees one piece, not its project).
- Request: we need to adapt the back space to accommodate the Rails
- Questions: Warn when a wall-hung piece's back inset is under the project rail gap?
- Suggested pick: A project-level warning per wall-hung piece under the gap
- Work: Low-medium
- Impact: Low
- Necessity: Low

### G-718: Common top/bottom cannot take its own edge band

- Status: Done (ADR-329)
- Origin: Project-file review session 2026-12-15 (mobila living)
- Missing: A common top or bottom (ADR-165) takes only its board's band; commonPanels copies no per-part band (packages/core/src/common.ts:370-380), so a 2 mm band on its exposed front edge and end cannot be stored.
- Request: Update banded edges to have all banded as required
- Questions: Should the common panel take the widest band of the parts it replaces, or its own partBands entry?
- Suggested pick: Recommended (closest to the request): let the common panel carry its own band, set under Material → Part like other parts. Confirm. (estimate: effort +5%, value +5%)
- Work: Low-medium
- Impact: Low-medium
- Necessity: Low-medium

### G-720: Cabinet cannot be built without a top

- Status: Done (ADR-321, 2026-12-16: Top made of → None; tests/no-top.test.ts 6 passed, tests/find-it/no-top.test.tsx 2 passed, FUZZ_N=30000 9 passed; the living v14 project validates with 0 errors and nests 58 D143 parts on 3 sheets)
- Origin: Living project-file review 2026-12-16 (base units under a separate worktop)
- Missing: A cabinet's top is always a panel or two rails (productTypes.ts:162-164); there is no 'none', so a unit covered by a separate worktop still lists its own top in the cut list and nesting.
- Request: User 2026-12-16: remove the base-unit tops, a separate worktop goes on top (cuts the D143 order from 4 to 3 sheets).
- Questions: How are the sides tied at the top without a top (rails, worktop screwed from below)? Should the worktop be a project piece?
- Suggested pick: Add top: 'none' only with a worktop or rails decision; until then edit the cut list by hand.
- Work: Low-medium
- Impact: Medium
- Necessity: Medium

### G-721: Export the cut list into a seller's cutting-order template (Regency)

- Status: Done (N559)
- Origin: Living project-file review 2026-12-16
- Missing: The app bundles Regency products (src/core/sellers/regency.json) but cannot write its cut list into Regency's cutting-order template; the template's format is not in the repo.
- Request: User 2026-12-16: 'Can we export it into a Regency template?' then picked 'Upload + add to the app'.
- Questions: Which file is Regency's blank order template (xlsx or csv) and which columns does it need?
- Suggested pick: User uploads the template; build a 'Regency order' export from projectCutlist.
- Work: Medium
- Impact: Medium
- Necessity: Medium
- Closed 2026-12-16 (N559): template uploaded by the user (SABLON_DEBITARE_NOU_1.xlsx); Results → Regency order writes its columns; `tests/regency-order.test.ts` 5/5 and the v10 export opened with openpyxl.

### G-722: Applied back cannot be cut larger than the carcass

- Status: Done (ADR-327)
- Origin: Living project-file review 2026-12-16 (v12 order)
- Missing: An applied (nailed-on) back is always cut to the carcass width and height; there is no oversize, so the original orders' backs at body width + 2 mm (1060 for 1058, 570 for 568) must be edited by hand in the order file.
- Request: User 2026-12-16: 'Update the pfl backs to match', picked 'All nailed-on, body +2 mm'.
- Questions: Is the +2 mm always on the width only, or per edge (1 mm each side)? Should the oversize be a board setting or per piece?
- Suggested pick: Add a back oversize (mm on width and height) to the cabinet, default 0.
- Work: Low-medium
- Impact: Low-medium
- Necessity: Medium

### G-723: No mount for a wall unit anchored through a wall cover

- Status: Done (ADR-328)
- Origin: Living project-file review 2026-12-16 (v14)
- Missing: A cabinet off the floor either hangs on brackets and a rail (mount wall, both scheduled as hardware) or stands; a unit fixed through a wall cover has no mount, so it keeps the placement-not-hung warning and no fixing line in the hardware.
- Request: User 2026-12-16: 'Also remove the rails and brackets from the hardware, mounting will be done via wall cover anchoring'.
- Questions: Which fixing does the wall cover use (screws through the back into the cover, cleats, other) and should it be scheduled as hardware?
- Suggested pick: Add mount 'wall-fixed' (anchored to a wall cover): no brackets or rail, one guidance fixing line, no placement-not-hung warning.
- Work: Low-medium
- Impact: Low-medium
- Necessity: Medium

### G-725: Audit server limits are not applied to the live Supabase project

- Status: Done (2026-12-24: applied to project nllwhcxvcbtjfkdhsyse; checked by SQL: cron purge-trash active, no direct insert for authenticated, no anon execute on create_share or purge_all_trash, daily_cap 500)
- Origin: N562 security audit 2026-12-23
- Missing: supabase/migrations/20261223000000_limits.sql (row cap, share-open cap, anon revoke, 500/day assistant budget) is in the repo but not applied to the live project.
- Request: run a security audit and a design review and fix all findings
- Questions: Apply the migration now? Is 500 assistant requests a day the right project cap?
- Suggested pick: Apply the migration after merge and keep the 500 cap (assistant_budget.daily_cap)
- Work: Low
- Impact: High
- Necessity: High

### G-726: Untouched wizard still counts one problem in the header

- Status: Done (N585: nothing is counted before a type is chosen, `tests/find-it/wizard-rework.test.tsx`, 2026-12-23)
- Origin: N563 design review V12
- Missing: The new-piece wizard shows 'Checks: 1 problem' before the user touched it; the red alert is already a hint.
- Request: run a security audit and a design review and fix all findings
- Questions: Change ADR-310 so that not-yet-filled fields are not counted?
- Suggested pick: Do not count unfilled required fields until Next is pressed (needs a change to ADR-310)
- Work: Low
- Impact: Low
- Necessity: Low

### G-727: Four browser find-it scripts fail on main

- Status: Done (already fixed on main: count-stepper 44/44, stage-card 61/61, divide-lens 12/12, piece-list-drag 37/37, all exit 0 on the production build, 2026-12-23)
- Origin: N563 design review checks
- Missing: tools find-it scripts count-stepper, stage-card, divide-lens and piece-list-drag print FAIL lines on a build of e68416b, before the audit fixes (reported by the fix agent, not re-run by the orchestrator).
- Request: run a security audit and a design review and fix all findings
- Questions: Fix the scripts or the behaviour they test?
- Suggested pick: Run pnpm regress on the four, fix whichever side is wrong
- Work: Low-medium
- Impact: Medium
- Necessity: Medium

### G-728: Saved work can be lost by sync, backup folder choice or model delete

- Status: Done (N566, 2026-12-23: typecheck, lint, format:check, build, docs:check exit 0; related tests 3164 passed)
- Origin: Cleanup sweep 2026-12-23 (docs/research/2026-12-23-cleanup-sweep.md)
- Missing: Rows M1, M2, M3.
- Request: cleanup-sweep: full project, apply safe rows
- Questions: May the first backup into a chosen folder remove files?
- Suggested pick: Fix M1 and M3; ask before removing in M2
- Work: Low-medium
- Impact: High
- Necessity: High

### G-729: Making a project from a set or removing a piece leaves invalid references

- Status: Done (N566, 2026-12-23: typecheck, lint, format:check, build, docs:check exit 0; related tests 3164 passed)
- Origin: Cleanup sweep 2026-12-23 (docs/research/2026-12-23-cleanup-sweep.md)
- Missing: Rows M4, M5, M6.
- Request: cleanup-sweep: full project, apply safe rows
- Questions: none
- Suggested pick: Remap or clear the ids and keep referenced boards, with tests
- Work: Low-medium
- Impact: High
- Necessity: High

### G-730: Shopping price and quantity boxes can save stale or empty values

- Status: Done (N566, 2026-12-23: typecheck, lint, format:check, build, docs:check exit 0; related tests 3164 passed)
- Origin: Cleanup sweep 2026-12-23 (docs/research/2026-12-23-cleanup-sweep.md)
- Missing: Rows M7, M8.
- Request: cleanup-sweep: full project, apply safe rows
- Questions: none
- Suggested pick: Key the inputs and treat empty as invalid, with tests
- Work: Low-medium
- Impact: High
- Necessity: High

### G-731: Browser find-it scripts can pass on a control the user cannot click

- Status: Done (N566, 2026-12-23: typecheck, lint, format:check, build, docs:check exit 0; related tests 3164 passed)
- Origin: Cleanup sweep 2026-12-23 (docs/research/2026-12-23-cleanup-sweep.md)
- Missing: Rows M9 and the Should rows for tools.
- Request: cleanup-sweep: full project, apply safe rows
- Questions: none
- Suggested pick: One strict click helper in tools/lib, then fix what fails
- Work: Low-medium
- Impact: High
- Necessity: High

### G-732: Cleanup sweep findings that need a decision, consent or another worker

- Status: Done (N657)
- Origin: Cleanup sweep 2026-12-23 (docs/research/2026-12-23-cleanup-sweep.md)
- Missing: Built (N640): the per-material layout cache. Left: a failed assistant call still spends the allowance
- Request: cleanup-sweep: full project, apply safe rows
- Questions: Should a failed assistant call give the allowance back?
- Suggested pick: Give it back
- Work: Low-medium
- Impact: Medium
- Necessity: Medium
- Note: 2026-12-28: a failed provider call gives the request back (`assistant_give`, migration 20261228000000, SQL test). The owner applies the migration and deploys the function.

### G-733: Choosing a backup folder overwrites same-named files without asking

- Status: Done (N569)
- Evidence: tests/backup-session.test.ts "a same-named file with other text is asked about first" (keep and remove) passes; kept files are copied to .kept.json names
- Origin: Must fixes 2026-12-23 (N566)
- Missing: On a fresh device, old settings, prices or bands backup files with the same name are replaced.
- Request: All Must rows
- Questions: none
- Suggested pick: Include them in the ask-first question
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-734: Project made from a set drops run parts

- Status: Done (N569)
- Evidence: tests/project-refs.test.ts "keeps them over the new ids, sized to the set" failed before the fix, passes after (N569)
- Origin: Must fixes 2026-12-23 (N566)
- Missing: projectFromSet discards runParts; with automatic run parts off, remapped worktop joints and edges would likely be pruned (inferred, untested).
- Request: All Must rows
- Questions: none
- Suggested pick: Test it, then keep and remap run parts
- Work: Low
- Impact: Medium
- Necessity: Medium

### G-736: ADR-295 flat groups replaced by ADR-312

- Status: Done (obsolete: replaced by ADR-312, the user's later decision D5)
- Origin: ADR-295, 2026-12-23, replaced by a later decision
- Missing: ADR-295 Done-when box 'No details inside the phone panel or the Settings and Material sheets' no longer holds: ADR-312 brought back the sheet with folds.
- Request: Not a quote: ADR-295 box 3, replaced by the user's decision D5 'Merge into one' (ADR-312).
- Questions: none
- Suggested pick: Close as obsolete.

### G-738: No islands outside rectangle rooms

- Status: Done (N636)
- Origin: ADR-210, 2026-12-24; split from G-445 (its pick names the peninsula only)
- Missing: Fill the room offers an island in rectangle rooms only (ADR-210 item 5); none in L or U rooms.
- Request: “Fill the room” (user 2026-11-04)
- Questions: Offer islands in L and U rooms too? ADR-210 settled rectangle rooms only.
- Suggested pick: Yes: place the island with the peninsula's room and walkway checks, in any room shape (estimate: effort +10%, value +5%).

### G-739: Shelf pin holes differ between left and right side

- Status: Done (N597)
- Evidence: 2026-12-24, `tests/pin-rows.test.ts` failed before the fix (right side 16 mm higher, a divider 6 mm off as well) and passes with it; `FUZZ_N=30000` fuzz checks every row
- Origin: G-421 work, 2026-12-24, found and not fixed
- Missing: Adjustable-shelf pin holes sit 16 mm higher on a cabinet's right side than on its left (from the code and its tests), so a shelf may not sit level.
- Request: Not a quote: found while building G-421.
- Questions: none
- Suggested pick: Prove with a test on the pin positions of both sides, then make both sides use the same floor reference.

### G-740: Shared-side pin rows with a common bottom

- Status: Done (N598)
- Evidence: 2026-12-24, before the fixes a shared side's holes for its left neighbour stood 128 mm higher than on that cabinet's other side with a common bottom; the common bottom and common top cases of `tests/pin-rows.test.ts` pass now
- Origin: G-421 work, 2026-12-24, found and not fixed
- Missing: Pin rows of a shared side ignore a common bottom, so their heights would be off when both are on (from reading only).
- Request: Not a quote: found while building G-421.
- Questions: none
- Suggested pick: Prove with a test, then offset by the common bottom.

### G-741: No diagnostic when adjustable shelves outnumber hole heights

- Status: Done (N601: tests/pin-note.test.ts "fewer hole heights than adjustable shelves" passes; full pnpm test exit 0)
- Origin: N599 review of shelf-pin rows, 2026-12-24
- Missing: A space where only one shelf-pin hole height fits (src/core/cabinet.ts, addPinRows) raises no diagnostic when it holds several adjustable shelves: only no height at all is an error (pin-rows-short). The shelves cannot all rest on pins at different heights.
- Request: "record with pnpm gaps add (do not fix)" (coordinator's task for N599, 2026-12-24)
- Questions: Should fewer hole heights than adjustable shelves be an error, or a warning?
- Suggested pick: An error naming the space, its hole count and its shelf count, like pin-rows-short.
- Work: Low
- Impact: Medium
- Necessity: Medium
- Issue: Several adjustable shelves share one hole height with no warning.
- Fix: Compare the number of hole heights with the number of adjustable shelves of the space in addPinRows.
- Conflicts: none

### G-745: Measure, hide and isolate parts in 3D

- Status: Done (N657)
- Origin: ADR-322
- Missing: Measuring works on the 2D drawings only; the 3D view cannot hide or isolate a board
- Request: Snap to box corners in the viewer; a hide and show list
- Questions: None
- Suggested pick: 2D measuring built (ADR-322)
- Work: Medium-high
- Impact: Medium
- Necessity: Medium
- Note: 2026-12-26 (N642): hide and isolate boards and corner measuring built; unit tests only, not seen in a browser.
- Note: closed on the N642 build (hide, isolate, corner measuring) and its unit tests; not seen in a browser.

### G-749: Android app: quick-count card covers pieces on small screens

- Status: Done (N628: Android run 51925113839, device find-it 97/97)
- Origin: ADR-322
- Missing: On a small phone the quick-count card covers part of the room's front view, so a piece behind it cannot be tapped there; its − and + are smaller than 48 px. Built (N628), not yet verified: upright, the card docks under the drawing with 48 px buttons; its Vitest test passed 2026-12-26; script not run, no phone
- Request: Let the card fold away or dock below the drawing in the Android app; the counts are also in the sheet
- Questions: None
- Suggested pick: None
- Work: Medium
- Impact: Medium
- Necessity: Medium

### G-751: Two browser scripts fail on main

- Status: Done (N647: `pnpm regress drill-select`, `divide-handles` and `size-tags --no-build` against this change's `pnpm build`, all pass, 2026-12-27)
- Origin: N621
- Missing: tools/drill-select/find-it.mjs (4 checks) and tools/divide-handles/find-it.mjs (stops) fail on main too; both were run on the commit before the Android work with the same result. Read on 2026-12-26 without running (N628): no cause found in the diff since the scripts last passed; the failing check names are needed
- Request: Update the two scripts to today's editor, or fix what they show
- Questions: None
- Suggested pick: None
- Work: Low-medium
- Impact: Low
- Necessity: Medium

### G-752: Templates still drop worktop edges, groups and products

- Status: Done (ADR-324)
- Origin: N630
- Missing: Project templates still drop worktop edges, groups and run-part products; inserting a template into an open project drops its clearance zones, definition lists and seller items
- Request: Not a quote: found by the fix-and-clean run of 2026-12-26
- Questions: None
- Suggested pick: Keep them in templates as ADR-323 did for the others

### G-753: Android share counted as backup

- Status: Done (N633)
- Origin: Audit 2026-12-26
- Missing: Android: cancelling the share chooser still records a backup as done (DevicePlugin.java shareFile/openFile, src/android/AndroidLayer.tsx)
- Request: Not a quote: found by the fix-and-clean run of 2026-12-26
- Questions: Should a backup sent to another app ever count?
- Suggested pick: Count only Save to this phone

### G-754: Clean-up choices that need the owner

- Status: Done (N637; the rest, dependency majors and three 0.188, is G-737)
- Origin: Audit 2026-12-26
- Missing: Built (N637): stepper wizard, one-off scripts and screenshots deleted. Left: dependency majors and three 0.188
- Request: Not a quote: found by the fix-and-clean run of 2026-12-26
- Questions: Retire the old wizard? Delete the scripts and screenshots?
- Suggested pick: Retire the stepper wizard; delete the one-off scripts

### G-756: Dependency update checks

- Status: Done (N642: .github/dependabot.yml for github-actions and gradle; pnpm stays 12.30.1)
- Origin: Fix-and-clean run 2026-12-26
- Missing: Dependabot for GitHub Actions and Gradle is not set up (audit A26-10); pnpm 12.31.0 not taken, one day old (A26-11)
- Request: Not a quote: found by the run's audit
- Questions: Add Dependabot?
- Suggested pick: Add it for github-actions and gradle

### G-757: Shared pictures have no project-wide download limit

- Status: Done (N657)
- Origin: Fix-and-clean run 2026-12-26, audit
- Missing: open_share_pictures has a per-link and per-owner limit but no project-wide limit; the migration is not applied (A-SEC-1)
- Request: Not a quote: found by the run's audit
- Questions: What daily download budget for the whole project?
- Suggested pick: Add a project-wide daily byte budget before applying the migration
- Note: 2026-12-28: a project daily limit and a per-owner half of it (migration 20261228000100, SQL test). The owner applies the migration.

### G-759: Bought run parts still appear in cut outputs

- Status: Done (N657)
- Origin: Fix-and-clean run 2026-12-26, audit
- Missing: Bought run parts are still in Sheets, the parts CSV and the Regency order (A-CORE-6); solid and sheet boards of one name still share one price entry
- Request: Not a quote: found by the run's audit
- Questions: Should a bought run part leave the cut outputs?
- Suggested pick: Mark such rows rather than drop them
- Note: 2026-12-28: bought parts are marked in every cut output, listed beside layouts, left out of m² and band totals; solid stock has its own price key and still reads the old one.

### G-765: Native app has no language setting

- Status: Done (N650)
- Origin: ADR-326 UI audits 2026-12-27
- Missing: The native app shows English only; no Russian switch
- Request: UI and design audits (user 2026-12-27)
- Questions: none
- Suggested pick: Add the language setting with the next native slice
- Work: Low-medium

### G-767: Native app: advisories under react-native-svg

- Status: Done (obsolete: pnpm-workspace.yaml overrides react-native-svg>css-select to 7; `pnpm audit` found no known vulnerabilities 2026-12-28)
- Origin: Repository pass 2026-12-28 audit
- Missing: pnpm audit reports 9 advisories (2 high) under react-native-svg 15.16.0 > css-select > domutils and css-what; the app draws only Svg, Rect and Path
- Request: Not a quote: found by the audit
- Questions: Override to new majors, or wait for react-native-svg?
- Suggested pick: Wait for react-native-svg
- Work: Low
- Impact: Low
- Necessity: Low

### G-769: Native app, rest of slice 2: moving and turning in 3D, the optimizer, the wizard

- Status: Done (N652: built, unit tests and gates in the sandbox; device proof is G-762)
- Origin: ADR-326 (N652), docs/native/inventory.md
- Missing: Moving and turning pieces in the 3D view, project sheet layouts, optimizer options, the new-piece wizard
- Request: generate mobile UI for Furniture Builder, both iOS and Android native versions
- Questions: none
- Suggested pick: Next slice of ADR-326, its own pull request (ADR-326 point 9)
- Work: High
- Impact: High
- Necessity: Medium

### G-770: Native app slice 3: catalog, project, room, walls, fills

- Status: Done (N652: built, unit tests and gates in the sandbox; device proof is G-762)
- Origin: ADR-326 (N652), docs/native/inventory.md
- Missing: Catalog and template pages, project editing, room plans, walls and fills
- Request: generate mobile UI for Furniture Builder, both iOS and Android native versions
- Questions: none
- Suggested pick: Next slice of ADR-326, its own pull request (ADR-326 point 9)
- Work: High
- Impact: High
- Necessity: Medium

### G-773: Native app: smaller differences from the web app

- Status: Done (N652: the listed differences are built; unit tests and gates in the sandbox; device proof is G-762)
- Origin: ADR-326 (N652)
- Missing: Dragging and wall drawing on the room plan; run parts editing; budget ceiling; seller catalogs and seller prices; template .json export and import; project templates and versions; template design mode; client and assembly sheets, review pack, Regency xlsx; space labels on the printed front view; leftover editing; drawer, runner, desk and corner settings, decor and band lists; project settings; licences and Gaps pages
- Request: generate mobile UI for Furniture Builder, both iOS and Android native versions
- Questions: none
- Suggested pick: Device run first, then by use
- Work: High
- Impact: Medium
- Necessity: Low-medium

### G-774: Native app: details the web app has that the phone does not

- Status: Done (N655: built; unit tests and gates in the sandbox; device proof is G-762)
- Origin: ADR-326 (N652), left after G-773
- Missing: Board colour, finish, maker, type, sheet size, stock and pictures; front edge band and typed band fields; cabinet top layers; bays and shelves quick layout; binding sizes or run-part values to variables; linking boards and bands to seller products; client sheet with a 3D picture; assembly step pictures; profile grid tapping; multi-select drag
- Request: generate mobile UI for Furniture Builder, both iOS and Android native versions
- Questions: none
- Suggested pick: Device run first, then by use
- Work: High
- Impact: Low-medium
- Necessity: Low

### G-777: Back oversize: corner units and shaped-back templates

- Status: Done (ADR-327)
- Origin: ADR-327, 2026-12-28; agent scoped it out
- Missing: On a back cut around pipes the printed cut template keeps the carcass outline while the cut list states the larger blank (corner units have the oversize since N672)
- Request: Not a quote: G-722 asked for the oversize on the cabinet
- Questions: How should the template of a shaped back grow?
- Suggested pick: Grow the template with the blank (estimate: effort +4%, value +2%)

### G-778: Wizard has no wall-cover anchoring choice

- Status: Done (ADR-328)
- Origin: ADR-328, 2026-12-28; agent scoped it out
- Missing: The new-piece wizard offers plinth, floor or wall-hung only; a unit anchored to a wall cover is chosen afterwards under Stands on
- Request: Not a quote: G-723 asked for the mount
- Questions: Should the wizard offer it too?
- Suggested pick: Add it as a fourth base choice when asked (estimate: effort +2%, value +2%)

### G-782: CLAUDE.md layout paths are out of date

- Status: Done (2027-01-01, N690: CLAUDE.md, `.claude/rules` and docs/wiki name `packages/core`; `pnpm docs:check`)
- Origin: Audit run 7
- Missing: CLAUDE.md layout section and ADR trigger still name src/core (now packages/core/src), omit the core package and apps/mobile, and list drawingZoom.ts in src/shared; its Language section names src/ui/info/features.ts (now packages/core/src/features.ts)
- Request: Not a quote: found by the run's architecture audit
- Questions: Update CLAUDE.md? Editing it needs your request
- Suggested pick: Yes, paths only

### G-789: A wall can be moved through the opposite wall

- Status: Done (2027-01-01, N690: `moveWall` refuses a move that would mirror the room; tests/room-edit.test.ts)
- Origin: test writer, N689
- Missing: moveWall (packages/core/src/roomEdit.ts) accepts a wall moved past the opposite wall: a 3000x2000 room with wall 0 moved 4000 commits a mirrored outline
- Request: Not a quote: found while testing
- Questions: Refuse the move with a reason, or allow the flipped room?
- Suggested pick: Refuse with a reason
- Work: Low
- Impact: Medium
- Necessity: Medium
