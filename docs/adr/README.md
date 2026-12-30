# ADRs — Furniture Builder

Architecture Decision Records for **Furniture Builder**, a phone-first offline PWA for designing casework and
getting a cut list. Each ADR is a self-contained unit of work: a decision plus everything needed to implement
it, sized to build without loading the rest of the plan.

Stack: React 19, TypeScript strict, Vite 7, Zustand, react-three-fiber (lazy), Dexie; static site on GitHub
Pages (ADR-002, ADR-013); the only backend is the opt-in `supabase/` one (ADR-126, ADR-239).

## Conventions

- **Location:** pending and deferred ADRs live in `docs/adr/`; implemented and rejected ones move to `docs/adr-done/`.
- **File name:** `ADR-NNN-short-kebab-title.md` (3-digit number, next free one).
- **Template:** copy [`_template.md`](_template.md), or run the `new-adr` skill.
- **Status:** `Pending` (agreed, waiting for implementation), `Deferred (<reason>)`,
  `Implemented` or `Rejected (<reason>)`. Never set `Implemented` by hand; the `ship-adr` skill does it.
  `Rejected` records the user's decision not to build it; the ADR moves to `docs/adr-done/` by hand, gets a
  `- Rejected: YYYY-MM-DD` line, and never counts as a met dependency (ADR-217).
- **Recommendations are suggestions.** A recommended option is never applied until the user
  picks it; an unanswered open question blocks building what it affects.
- **An ADR is agreed by the user.** Defaults the user has not confirmed stay listed under
  _Open questions_ in the ADR; an ADR whose open questions block building is `Deferred`.
- **Authority:** explicit user decision › implemented ADR › code and tests › earlier discussion › proposal.
- **Implemented ADRs are not edited.** If a decision changes, write a new ADR that links
  the old one in its Context.
- **Links:** pending ADRs link siblings as `[ADR-XXX](ADR-XXX-slug.md)`; once an ADR is in
  `adr-done/`, link it as `[ADR-XXX](../adr-done/ADR-XXX-slug.md)` (the `ship-adr` skill
  rewrites these automatically). Plain ids (`ADR-012`) in code comments and docs are fine;
  `pnpm docs:check` makes sure each one exists.
- **Backlog:** an ADR names its `docs/backlog.md` items on a `- Backlog:` line.
- **Size:** up to ~110 lines, ~6.5 KB and 8 `Done when` items. Bigger means split it.

ADR-001 to ADR-049 were written before ADR-050 adopted this layout. They keep their original
sections (Context, Decision, Alternatives, Consequences, Evidence, Compliance check, answers and
amendments); of them only ADR-027, ADR-029 and ADR-047 have a `Done when` list. The evidence of the others is in
`docs/backlog.md`.

## Workflow

1. `new ADR` — the `new-adr` skill writes the ADR from the template and adds its row below.
2. The user answers its open questions and agrees.
3. `next ADR` — the `next-adr` skill picks the lowest-numbered pending ADR whose
   dependencies are all implemented, and builds it.
4. Review, merge (only on the user's instruction) and deploy.
5. `ship ADR-NNN` — the `ship-adr` skill marks it Implemented, moves it to
   `docs/adr-done/`, fixes links and sets the status below.

Steps 1–3 can run together: `new-adr` asks the user to approve the new ADR, and on explicit
approval `next-adr` builds that ADR at once, in the same branch and pull request (user rule
2026-10-27).

## Index

The **last column is the status**: the `ship-adr` skill rewrites it to
`✅ Implemented` when an ADR ships.

<!-- Add one row per ADR at the end of the table, in number order. Example row:
| [ADR-NNN](ADR-NNN-short-title.md) | Short title | — | Pending |
-->

| ADR | Title | Depends on | Status |
| --- | --- | --- | --- |
| [ADR-001](../adr-done/ADR-001-rebuild-from-zero-with-a-clean-break-from-the-previous-app-a.md) | Rebuild from zero with a clean break from the previous app and its data | — | ✅ Implemented |
| [ADR-002](../adr-done/ADR-002-static-offline-pwa-on-github-pages-no-backend-accounts-cloud.md) | Static offline PWA on GitHub Pages; no backend, accounts, cloud or remote services | — | ✅ Implemented |
| [ADR-003](../adr-done/ADR-003-integer-millimetres-and-one-coordinate-system-everywhere.md) | Integer millimetres and one coordinate system everywhere | — | ✅ Implemented |
| [ADR-004](../adr-done/ADR-004-every-part-is-an-axis-aligned-box-one-furnituremodel-feeds-e.md) | Every part is an axis-aligned box; one FurnitureModel feeds every view and list | — | ✅ Implemented |
| [ADR-005](../adr-done/ADR-005-furniture-is-a-recursive-subdivision-of-spaces.md) | Furniture is a recursive subdivision of spaces | — | ✅ Implemented |
| [ADR-006](../adr-done/ADR-006-full-overlay-fronts-with-exact-gap-arithmetic.md) | Full-overlay fronts with exact gap arithmetic | — | ✅ Implemented |
| [ADR-007](../adr-done/ADR-007-specialist-product-roots-share-the-cabinet-generator-a-desk.md) | Specialist product roots share the cabinet generator; a desk pedestal is a cabinet | — | ✅ Implemented |
| [ADR-008](../adr-done/ADR-008-problems-are-diagnostics-checked-independently-of-the-genera.md) | Problems are diagnostics, checked independently of the generators; errors block export | — | ✅ Implemented |
| [ADR-009](../adr-done/ADR-009-cut-list-lists-finished-sizes-banded-edges-are-annotated-gra.md) | Cut list lists finished sizes; banded edges are annotated, grain sets length | — | ✅ Implemented |
| [ADR-010](../adr-done/ADR-010-hardware-is-a-schedule-with-labelled-guidance-never-invented.md) | Hardware is a schedule with labelled guidance, never invented specifications | — | ✅ Implemented |
| [ADR-011](../adr-done/ADR-011-a-design-is-a-self-contained-validated-json-document.md) | A design is a self-contained, validated JSON document | — | ✅ Implemented |
| [ADR-012](../adr-done/ADR-012-local-persistence-in-indexeddb-with-autosave-corrupt-rows-ar.md) | Local persistence in IndexedDB with autosave; corrupt rows are skipped, never deleted | — | ✅ Implemented |
| [ADR-013](../adr-done/ADR-013-stack-react-19-typescript-strict-vite-7-zustand-react-three.md) | Stack: React 19, TypeScript strict, Vite 7, Zustand, react-three-fiber (lazy), Dexie | — | ✅ Implemented |
| [ADR-014](../adr-done/ADR-014-the-front-elevation-is-the-editing-surface-3d-is-a-non-autho.md) | The front elevation is the editing surface; 3D is a non-authoritative preview | — | ✅ Implemented |
| [ADR-015](../adr-done/ADR-015-verification-pure-core-unit-tests-plus-seeded-fuzz-invariant.md) | Verification: pure-core unit tests plus seeded fuzz invariants; screenshots for UI; no E2E suite by default | — | ✅ Implemented |
| [ADR-016](../adr-done/ADR-016-process-smallest-slice-evidence-only-status-explicit-skipped.md) | Process: smallest slice, evidence-only status, explicit "Skipped this iteration" | — | ✅ Implemented |
| [ADR-017](../adr-done/ADR-017-agent-contracts-stay-runtime-neutral-no-third-party-agent-runtime.md) | Agent contracts stay runtime-neutral; no third-party agent runtime is adopted | — | ✅ Implemented |
| [ADR-018](../adr-done/ADR-018-sheet-nesting-seeded-guillotine-heuristic-with-an-independen.md) | Sheet nesting: seeded guillotine heuristic with an independent layout validator | — | ✅ Implemented |
| [ADR-019](../adr-done/ADR-019-stock-sheets-trim-and-kerf-live-in-the-design-document-schem.md) | Stock sheets, trim and kerf live in the design document (schemaVersion 2) | — | ✅ Implemented |
| [ADR-020](../adr-done/ADR-020-printing-and-drawings-svg-from-the-model-plus-a-print-styles.md) | Printing and drawings: SVG from the model plus a print stylesheet, no PDF library | — | ✅ Implemented |
| [ADR-021](../adr-done/ADR-021-fusion-360-export-a-python-script-that-rebuilds-the-model-as.md) | Fusion 360 export: a Python script that rebuilds the model as named solid boxes, unverified until run in Fusion | — | ✅ Implemented |
| [ADR-022](../adr-done/ADR-022-projects-several-pieces-placed-in-one-room-with-combined-par.md) | Projects: several pieces placed in one room, with combined parts and storage version 2 | — | ✅ Implemented |
| [ADR-023](../adr-done/ADR-023-more-space-options-chosen-drawer-heights-and-adjustable-shel.md) | More space options: chosen drawer heights and adjustable shelves with 32 mm pin rows | — | ✅ Implemented |
| [ADR-024](../adr-done/ADR-024-front-styles-overlay-half-overlay-inset-and-handles-as-a-sch.md) | Front styles (overlay, half overlay, inset) and handles as a scheduled item with a position | — | ✅ Implemented |
| [ADR-025](../adr-done/ADR-025-wall-and-corner-cabinets-as-new-product-roots-built-from-the.md) | Wall and corner cabinets as new product roots built from the cabinet generator | — | ✅ Implemented |
| [ADR-026](../adr-done/ADR-026-desk-pedestals-become-editable-spaces.md) | Desk pedestals become editable spaces | — | ✅ Implemented |
| [ADR-027](../adr-done/ADR-027-catalog-page-browse-furniture-by-category-brand-and-saved-on.md) | Catalog page: browse furniture by category, brand and "Saved on this device" | ADR-052 | Rejected (won't do: the brand facet needs the ADR-029 feed; the Catalog page built under ADR-032 stays — user decisions 2026-10-25 and 2026-11-07, ADR-217) |
| [ADR-028](../adr-done/ADR-028-catalog-metadata-and-origin-link-live-in-the-design-document.md) | Catalog metadata and origin link live in the design document | — | ✅ Implemented |
| [ADR-029](../adr-done/ADR-029-the-catalog-is-fed-by-a-scheduled-search-and-extract-job-wit.md) | The catalog is fed by a scheduled search-and-extract job with a local PDF extraction script, gated by PR | — | Rejected (won't do: no access to IKEA data — user decisions 2026-10-24 and 2026-11-07, ADR-217) |
| [ADR-030](../adr-done/ADR-030-one-token-set-with-light-and-dark-themes-a-component-layer-a.md) | One token set with light and dark themes, a component layer, and a wizard-ready steps rail | — | ✅ Implemented |
| [ADR-031](../adr-done/ADR-031-pieces-in-a-project-are-placed-on-the-floor-on-the-wall-or-o.md) | Pieces in a project are placed on the floor, on the wall, or on/above another piece | — | ✅ Implemented |
| [ADR-032](../adr-done/ADR-032-the-template-catalog-is-a-set-of-families-of-complete-design.md) | The template catalog is a set of families of complete design snapshots, copied on insert, grouped by room or function | — | ✅ Implemented |
| [ADR-033](../adr-done/ADR-033-every-template-family-ships-1-5-default-variants-interior-on.md) | Every template family ships 1–5 default variants; interior-only variants double as layout presets | — | ✅ Implemented |
| [ADR-034](../adr-done/ADR-034-templates-are-editable-on-the-catalog-page-edits-are-saved-a.md) | Templates are editable on the Catalog page; edits are saved as local templates, shipped ones never change | — | ✅ Implemented |
| [ADR-035](../adr-done/ADR-035-construction-guidance-is-a-rules-registry-keyed-by-part-role.md) | Construction guidance is a rules registry keyed by part role and product, producing labelled warnings | — | ✅ Implemented |
| [ADR-036](../adr-done/ADR-036-kitchen-modules-tall-units-construction-flags-on-the-cabinet.md) | Kitchen modules: tall units, construction flags on the cabinet root, appliance niches and run-level parts | — | ✅ Implemented |
| [ADR-037](../adr-done/ADR-037-new-front-kinds-sliding-doors-and-lift-up-flaps-with-user-sp.md) | New front kinds: sliding doors and lift-up flaps, with user-specified hardware | — | ✅ Implemented |
| [ADR-038](../adr-done/ADR-038-a-frame-root-for-tables-benches-stools-and-beds-with-solid-l.md) | A frame root for tables, benches, stools and beds, with solid (linear) stock alongside sheet stock | — | ✅ Implemented |
| [ADR-039](../adr-done/ADR-039-upholstered-mechanised-and-shaped-pieces-are-catalog-referen.md) | Upholstered, mechanised and shaped pieces are catalog reference entries until a shaped-part ADR exists | — | ✅ Implemented |
| [ADR-040](../adr-done/ADR-040-shaped-parts-angled-boxes-and-profiled-panels-still-exact-in.md) | Shaped parts: angled boxes and profiled panels, still exact in whole millimetres | — | ✅ Implemented |
| [ADR-041](../adr-done/ADR-041-parts-known-only-by-their-cut-sizes-are-a-panel-set-never-an.md) | Parts known only by their cut sizes are a panel set, never an invented assembly | — | ✅ Implemented |
| [ADR-042](../adr-done/ADR-042-catalog-pictures-are-svg-snapshots-of-the-built-model-made-b.md) | Catalog pictures are SVG snapshots of the built model, made before the app runs | — | ✅ Implemented |
| [ADR-043](../adr-done/ADR-043-research-papers-become-a-traceable-feature-catalog-decisions.md) | Research papers become a traceable feature catalog; decisions are stored apart from the research | — | ✅ Implemented |
| [ADR-044](../adr-done/ADR-044-new-piece-is-a-data-driven-wizard-a-step-library-and-a-const.md) | "New piece" is a data-driven wizard: a step library and a construction-type registry map answers to a design | — | ✅ Implemented |
| [ADR-045](../adr-done/ADR-045-suggested-combinations-come-from-generator-axes-declared-per.md) | Suggested combinations come from generator axes declared per type, kept only when buildModel() has no errors | — | ✅ Implemented |
| [ADR-046](../adr-done/ADR-046-a-wizard-result-is-an-ordinary-saved-design-in-the-existing.md) | A wizard result is an ordinary saved design in the existing `designs` table; no Dexie version | — | ✅ Implemented |
| [ADR-047](../adr-done/ADR-047-two-touching-cabinets-in-a-project-merge-into-one-cabinet-an.md) | Two touching cabinets in a project merge into one cabinet; any other difference refuses the merge | — | ✅ Implemented |
| [ADR-048](../adr-done/ADR-048-a-material-can-show-any-picture-from-the-user-s-device-the-p.md) | A material can show any picture from the user's device; the picture is kept on the device, the design keeps a reference | — | ✅ Implemented |
| [ADR-049](../adr-done/ADR-049-materials-carry-optional-manufacturer-and-type-labels-the-us.md) | Materials carry optional manufacturer and type labels; the user's own decor list enables a decor choice | — | ✅ Implemented |
| [ADR-050](../adr-done/ADR-050-adopt-the-reserv-adr-layout-claude-skills-and-ci-conventions.md) | Adopt the reserv ADR layout, Claude skills and CI conventions | — | ✅ Implemented |
| [ADR-051](../adr-done/ADR-051-add-undo-and-redo-for-project-changes.md) | Add undo and redo for project changes | ADR-022, ADR-047 | ✅ Implemented |
| [ADR-052](../adr-done/ADR-052-run-the-catalog-feed-job-search-reconstruct-and-publish-bran.md) | Run the catalog feed job: search, reconstruct and publish brand entries through a pull request | ADR-029 | Rejected (won't do: depends on ADR-029 — user decisions 2026-10-25 and 2026-11-07, ADR-217) |
| [ADR-053](../adr-done/ADR-053-use-pnpm-prettier-and-node-24-the-same-tooling-as-reserv.md) | Use pnpm, Prettier and Node 24, the same tooling as reserv | ADR-050 | ✅ Implemented |
| [ADR-054](../adr-done/ADR-054-run-plinth-replaces-piece-plinths-filler-scribe-sink-false-fr.md) | Run plinth replaces the pieces' own plinths; filler scribe allowance; sink false front | ADR-036 | ✅ Implemented |
| [ADR-055](../adr-done/ADR-055-apply-a-board-to-this-piece-this-run-or-the-whole-project.md) | Apply a board to this piece, this run or the whole project (finish scope) | ADR-022, ADR-036, ADR-049 | ✅ Implemented |
| [ADR-056](../adr-done/ADR-056-place-a-chosen-catalog-item-where-the-user-taps-on-the-plan.md) | Place a chosen catalog item where the user taps on the plan | ADR-022, ADR-032, ADR-051 | ✅ Implemented |
| [ADR-057](../adr-done/ADR-057-opening-clearance-doors-drawers-and-flaps-need-free-space-in.md) | Opening clearance — doors and drawers need free space in front; warnings in projects | ADR-022, ADR-031, ADR-037 | ✅ Implemented |
| [ADR-058](../adr-done/ADR-058-the-project-has-a-room-walls-doors-windows-and-obstacles-chec.md) | The project has a room: walls, doors, windows and obstacles, checked against the pieces | ADR-022, ADR-031, ADR-057 | ✅ Implemented |
| [ADR-059](../adr-done/ADR-059-draw-the-floor-plan-in-2d-axis-aligned-l-u-and-alcove-rooms.md) | Draw the floor plan in 2D: rooms made of axis-aligned wall runs (L, U and alcove shapes) | ADR-058 | ✅ Implemented |
| [ADR-060](../adr-done/ADR-060-save-a-project-as-a-reusable-project-template.md) | Save a project as a reusable project template (new Dexie table `projectTemplates`) | ADR-012, ADR-022, ADR-032, ADR-054 | ✅ Implemented |
| [ADR-061](../adr-done/ADR-061-run-parts-stay-up-to-date-the-user-s-removals-are-remembered.md) | Run parts stay up to date by themselves; the user's removals are remembered | ADR-036, ADR-051, ADR-054 | ✅ Implemented |
| [ADR-062](../adr-done/ADR-062-cost-estimate-from-the-user-s-own-price-list-no-supplier-serv.md) | Cost estimate from the user's own price list (no supplier service) | ADR-002, ADR-010, ADR-012, ADR-018 | ✅ Implemented |
| [ADR-063](../adr-done/ADR-063-supplier-price-feeds-live-stock-and-online-ordering.md) | Supplier price feeds, live stock and online ordering | ADR-002, ADR-062 | Rejected (won't do: prices stay the user's list and seller exports, orders stay the shopping-list file — user decision 2026-11-07, ADR-217) |
| [ADR-064](../adr-done/ADR-064-one-shopping-list-for-a-project-including-what-is-still-to-ch.md) | One shopping list for a project: boards, banding, hardware, run parts and what is still to choose | ADR-010, ADR-018, ADR-020, ADR-036 | ✅ Implemented |
| [ADR-065](../adr-done/ADR-065-drag-a-piece-on-the-plan-to-move-it.md) | Drag a piece on the plan to move it | ADR-051, ADR-056 | ✅ Implemented |
| [ADR-066](../adr-done/ADR-066-light-acceptance-an-adr-may-ship-without-a-find-it-test-caug.md) | Light acceptance: an ADR may ship without a find-it test, caught up later | ADR-050 | ✅ Implemented |
| [ADR-067](../adr-done/ADR-067-give-the-3d-view-a-realistic-look-board-finishes-room-light.md) | Give the 3D view a realistic look: board finishes, room light and soft shadows | ADR-014, ADR-048 | ✅ Implemented |
| [ADR-068](../adr-done/ADR-068-render-a-photo-quality-still-of-the-3d-view-on-a-laptop-and.md) | Render a photo-quality still of the 3D view on a laptop and save it as PNG | ADR-002, ADR-067 | ✅ Implemented |
| [ADR-069](../adr-done/ADR-069-duplicate-mirror-and-turn-a-piece-about-its-centre-in-a-proj.md) | Duplicate, mirror and turn a piece about its centre in a project | ADR-031, ADR-051, ADR-065 | ✅ Implemented |
| [ADR-070](../adr-done/ADR-070-snap-a-dragged-piece-to-neighbours-and-walls-with-a-preview.md) | Snap a dragged piece to neighbours and walls with a preview and an override | ADR-058, ADR-065 | ✅ Implemented |
| [ADR-071](../adr-done/ADR-071-select-the-problem-and-offer-previewed-repairs-for-diagnosti.md) | Select the problem and offer previewed repairs for diagnostics | ADR-008, ADR-057, ADR-058 | ✅ Implemented |
| [ADR-072](../adr-done/ADR-072-pipes-and-outlets-in-the-room-checked-against-the-pieces.md) | Pipes and outlets in the room, checked against the pieces | ADR-058 | ✅ Implemented |
| [ADR-073](../adr-done/ADR-073-chair-installation-and-service-clearances-drawn-on-the-plan.md) | Chair, installation and service clearances, drawn on the plan | ADR-057, ADR-058 | ✅ Implemented |
| [ADR-074](../adr-done/ADR-074-count-fasteners-from-the-model-as-labelled-guidance.md) | Count fasteners from the model as labelled guidance | ADR-010, ADR-064 | ✅ Implemented |
| [ADR-075](../adr-done/ADR-075-trims-and-a-worktop-over-part-of-a-run.md) | Trims and a worktop over part of a run | ADR-036, ADR-054, ADR-061 | ✅ Implemented |
| [ADR-076](../adr-done/ADR-076-import-3d-models-from-the-device-as-display-only-items.md) | Import 3D models from the device as display-only items | ADR-002, ADR-011, ADR-012, ADR-048 | ✅ Implemented |
| [ADR-077](../adr-done/ADR-077-each-board-names-its-edge-band-material-thickness-and-width.md) | Each board names its edge band: material, thickness and width, on the cut list and shopping list | ADR-009, ADR-010, ADR-049, ADR-064 | ✅ Implemented |
| [ADR-078](../adr-done/ADR-078-rebuild-the-app-shell-projects-catalog-and-editor-as-separat.md) | Rebuild the app shell: Projects, Catalog and Editor as separate places, with files in one menu | ADR-030 | ✅ Implemented |
| [ADR-079](../adr-done/ADR-079-split-the-editor-into-compose-configure-and-build-preview-ph.md) | Split the editor into Compose, Configure and Build & Preview, phone first | ADR-078 | ✅ Implemented |
| [ADR-080](../adr-done/ADR-080-move-configure-into-a-settings-modal-and-view-captions-behind.md) | Move Configure into a settings modal and view captions behind an info icon | ADR-079 | ✅ Implemented |
| [ADR-081](../adr-done/ADR-081-show-the-drawing-and-3d-side-by-side-from-the-view-switch.md) | Show the drawing and 3D side by side from the view switch | ADR-014, ADR-079 | ✅ Implemented |
| [ADR-082](../adr-done/ADR-082-record-every-unbuilt-item-in-a-gaps-ledger-kept-in-step-with.md) | Record every unbuilt item in a gaps ledger kept in step with main | ADR-050, ADR-066 | ✅ Implemented |
| [ADR-083](../adr-done/ADR-083-select-from-the-whole-piece-inwards-one-level-per-tap.md) | Select from the whole piece inwards, one level per tap | ADR-014, ADR-079 | ✅ Implemented |
| [ADR-084](../adr-done/ADR-084-change-counts-with-a-plus-minus-stepper-above-the-selected-s.md) | Change counts with a plus-minus stepper above the selected space | ADR-051, ADR-079 | ✅ Implemented |
| [ADR-085](../adr-done/ADR-085-show-the-count-stepper-over-the-3d-view-too.md) | Show the count stepper over the 3D view too | ADR-014, ADR-084 | ✅ Implemented |
| [ADR-086](../adr-done/ADR-086-quick-counts-change-only-the-selected-section.md) | Quick counts change only the selected section | ADR-083, ADR-084 | ✅ Implemented |
| [ADR-087](../adr-done/ADR-087-make-the-selected-space-obvious-in-3d-and-in-the-drawing.md) | Make the selected space obvious in 3D and in the drawing | ADR-083, ADR-085 | ✅ Implemented |
| [ADR-088](../adr-done/ADR-088-drill-into-a-piece-without-leaving-the-project-editor.md) | Drill into a piece without leaving the project editor | ADR-083, ADR-086 | ✅ Implemented |
| [ADR-089](../adr-done/ADR-089-a-new-divided-part-starts-empty-not-with-two-shelves.md) | A new divided part starts empty, not with two shelves | ADR-086 | ✅ Implemented |
| [ADR-090](../adr-done/ADR-090-edit-a-project-piece-s-size-boards-and-construction-from-the.md) | Edit a project piece's size, boards and construction from the project editor | ADR-080, ADR-088 | ✅ Implemented |
| [ADR-091](../adr-done/ADR-091-keep-the-results-tabs-collapsed-until-tapped-so-the-views-st.md) | Keep the results tabs collapsed until tapped so the views stay main | ADR-079, ADR-081 | ✅ Implemented |
| [ADR-092](../adr-done/ADR-092-mark-research-features-the-app-has-built-and-merge-the-remai.md) | Mark research features the app has built and merge the remaining duplicates | ADR-043 | ✅ Implemented |
| [ADR-093](../adr-done/ADR-093-move-and-turn-project-pieces-in-the-3d-view.md) | Move and turn project pieces in the 3D view | ADR-014, ADR-065, ADR-069, ADR-070 | ✅ Implemented |
| [ADR-094](../adr-done/ADR-094-drag-a-catalog-item-from-a-piece-list-onto-the-plan.md) | Drag a catalog item from a piece list onto the plan | ADR-056, ADR-065, ADR-078 | ✅ Implemented |
| [ADR-095](../adr-done/ADR-095-lock-a-piece-so-automatic-moves-and-repairs-leave-it-alone.md) | Lock a piece so automatic moves and repairs leave it alone | ADR-065, ADR-069, ADR-070, ADR-071 | ✅ Implemented |
| [ADR-096](../adr-done/ADR-096-saved-projects-say-when-a-piece-s-template-has-a-newer-revis.md) | Saved projects say when a piece's template has a newer revision | ADR-028, ADR-034 | ✅ Implemented |
| [ADR-097](../adr-done/ADR-097-select-several-pieces-and-keep-them-as-groups.md) | Select several pieces and keep them as groups | ADR-051, ADR-065, ADR-069 | ✅ Implemented |
| [ADR-098](../adr-done/ADR-098-replace-a-piece-with-a-compatible-catalog-alternative.md) | Replace a piece with a compatible catalog alternative | ADR-028, ADR-055, ADR-061 | ✅ Implemented |
| [ADR-099](../adr-done/ADR-099-align-centres-and-distribute-pieces-evenly.md) | Align centres and distribute pieces evenly | ADR-070, ADR-097 | ✅ Implemented |
| [ADR-100](../adr-done/ADR-100-compatibility-rules-as-data-checked-when-snapping-and-in-pro.md) | Compatibility rules as data, checked when snapping and in project checks | ADR-035, ADR-070 | ✅ Implemented |
| [ADR-101](../adr-done/ADR-101-show-the-gaps-ledger-in-the-app-and-hand-marked-decisions-to.md) | Show the gaps ledger in the app and hand marked decisions to Claude | ADR-043, ADR-078, ADR-082 | ✅ Implemented |
| [ADR-102](../adr-done/ADR-102-edit-an-imported-3d-model-s-width-height-and-depth-separatel.md) | Edit an imported 3D model's width, height and depth separately | ADR-076, ADR-093 | ✅ Implemented |
| [ADR-103](../adr-done/ADR-103-fill-a-wall-width-with-a-suggested-mix-of-pieces-reverse-bui.md) | Fill a wall width with a suggested mix of pieces (reverse build wizard) | ADR-022, ADR-035, ADR-042, ADR-044, ADR-046 | ✅ Implemented |
| [ADR-104](../adr-done/ADR-104-add-a-row-of-wall-cabinets-to-the-fill-a-wall-mixes.md) | Add a row of wall cabinets to the fill-a-wall mixes | ADR-103 | ✅ Implemented |
| [ADR-105](../adr-done/ADR-105-doubled-top-two-body-panels-glued-as-the-cabinet-top.md) | Doubled top: two body panels glued as the cabinet top | ADR-036 | ✅ Implemented |
| [ADR-106](../adr-done/ADR-106-change-a-whole-piece-s-width-and-depth-where-it-is-selected.md) | Change a whole piece's width and depth where it is selected | ADR-083, ADR-085, ADR-088 | ✅ Implemented |
| [ADR-107](../adr-done/ADR-107-save-a-project-piece-to-the-catalog-and-make-new-pieces-insi.md) | Save a project piece to the catalog, and make new pieces inside a project | ADR-034, ADR-044, ADR-088, ADR-096 | ✅ Implemented |
| [ADR-108](../adr-done/ADR-108-run-find-it-acceptance-in-vitest-and-jsdom-by-default-keep-t.md) | Run find-it acceptance in Vitest and jsdom by default; keep the browser script as a flag | ADR-015, ADR-066 | ✅ Implemented |
| [ADR-109](../adr-done/ADR-109-show-the-quick-count-card-over-the-project-drawing-and-put-d.md) | Show the quick-count card over the project drawing and put Doors and fronts beside Snap | ADR-106 | ✅ Implemented |
| [ADR-110](../adr-done/ADR-110-trim-the-research-page-to-features-and-competitors.md) | Trim the research page to Features and Competitors | ADR-043, ADR-092 | ✅ Implemented |
| [ADR-111](../adr-done/ADR-111-linked-copies-of-a-piece-in-a-project.md) | Linked copies of a piece in a project: change one, all change | ADR-069, ADR-088, ADR-106 | ✅ Implemented |
| [ADR-112](../adr-done/ADR-112-keep-the-drawing-its-full-size-and-show-a-compact-count-card.md) | Keep the drawing its full size and show a compact count card inside it | ADR-109 | ✅ Implemented |
| [ADR-113](../adr-done/ADR-113-move-static-intro-text-behind-an-info-button.md) | Move static intro text behind an info button | — | ✅ Implemented |
| [ADR-114](../adr-done/ADR-114-apply-one-control-height-and-never-wrap-button-labels.md) | Apply one control height and never wrap button labels | ADR-112 | ✅ Implemented |
| [ADR-115](../adr-done/ADR-115-fix-the-high-severity-layout-bugs-from-the-2026-10-27-critiq.md) | Fix the high-severity layout bugs from the 2026-10-27 critique | — | ✅ Implemented |
| [ADR-116](../adr-done/ADR-116-use-one-heading-scale-and-the-spacing-tokens-everywhere.md) | Use one heading scale and the spacing tokens everywhere | ADR-114 | ✅ Implemented |
| [ADR-117](../adr-done/ADR-117-put-the-pieces-list-first-and-fold-the-selected-piece-s-sect.md) | Put the pieces list first and fold the selected piece's sections | — | ✅ Implemented |
| [ADR-118](../adr-done/ADR-118-make-the-catalog-compact-on-a-phone-and-put-the-wizard-form.md) | Make the catalog compact on a phone and put the wizard form first | — | ✅ Implemented |
| [ADR-119](../adr-done/ADR-119-compact-catalog-on-desktop-and-full-card-text-on-demand.md) | Compact catalog on desktop and full card text on demand | ADR-118 | ✅ Implemented |
| [ADR-120](../adr-done/ADR-120-fix-the-lower-severity-items-from-the-2026-10-27-critique.md) | Fix the lower-severity items from the 2026-10-27 critique | ADR-114 | ✅ Implemented |
| [ADR-121](../adr-done/ADR-121-research-batch-1-render-3d-on-demand-review-pack-typed-rotat.md) | Research batch 1: render 3D on demand, review pack, typed rotation, mirror a selection | ADR-069, ADR-093, ADR-097 | ✅ Implemented |
| [ADR-122](../adr-done/ADR-122-research-batch-2-align-heights-lock-sizes-height-drag-in-3d.md) | Research batch 2: align heights, lock sizes, height drag in 3D, section view | ADR-093, ADR-095, ADR-099 | ✅ Implemented |
| [ADR-123](../adr-done/ADR-123-research-batch-3-insert-a-project-template-version-history-n.md) | Research batch 3: insert a project template, version history, named undo steps, style suggestions | ADR-051, ADR-055, ADR-060 | ✅ Implemented |
| [ADR-124](../adr-done/ADR-124-research-batch-4-design-codes-keep-edits-on-replace-template.md) | Research batch 4: design codes, keep edits on replace, template references, project-wide settings | ADR-055, ADR-096, ADR-098 | ✅ Implemented |
| [ADR-125](../adr-done/ADR-125-research-batch-5-run-sinks-and-handles-spatial-query-engine.md) | Research batch 5: run sinks and handles, spatial query engine trial | ADR-061, ADR-075 | ✅ Implemented |
| [ADR-126](../adr-done/ADR-126-keep-the-core-offline-and-allow-opt-in-online-features.md) | Keep the core offline and allow opt-in online features | — | ✅ Implemented |
| [ADR-127](../adr-done/ADR-127-choose-the-backend-sign-in-provider-and-database.md) | Choose the backend, sign-in provider and database | ADR-126 | ✅ Implemented |
| [ADR-128](../adr-done/ADR-128-store-account-records-linked-to-the-device-s-saved-data.md) | Store account records linked to the device's saved data | ADR-127 | ✅ Implemented |
| [ADR-129](../adr-done/ADR-129-move-device-designs-into-an-account-offline-use-and-conflict.md) | Move device designs into an account, offline use and conflicts | ADR-128 | ✅ Implemented |
| [ADR-130](../adr-done/ADR-130-privacy-notice-data-export-and-account-deletion.md) | Privacy notice, data export and account deletion | ADR-127 | ✅ Implemented |
| [ADR-131](../adr-done/ADR-131-secure-sessions-content-security-policy-and-online-requests.md) | Secure sessions, content security policy and online requests | ADR-127 | ✅ Implemented |
| [ADR-132](../adr-done/ADR-132-share-link-access-model.md) | Share-link access model | ADR-128, ADR-131 | ✅ Implemented |
| [ADR-133](../adr-done/ADR-133-keep-saved-data-persistent-and-back-it-up-to-a-folder.md) | Keep saved data persistent and back it up to a folder | ADR-012 | ✅ Implemented |
| [ADR-134](../adr-done/ADR-134-login-using-the-persistent-storage.md) | Login using the persistent storage | ADR-127, ADR-131, ADR-133 | ✅ Implemented |
| [ADR-135](../adr-done/ADR-135-sign-in-with-google.md) | Sign in with Google | ADR-127, ADR-130, ADR-131 | ✅ Implemented |
| [ADR-136](../adr-done/ADR-136-sign-in-screens-log-in-log-out-forgot-and-reset-password.md) | Sign-in screens: log in, log out, forgot and reset password | ADR-127, ADR-130, ADR-131, ADR-135 | ✅ Implemented |
| [ADR-137](../adr-done/ADR-137-save-your-templates-and-pieces-in-your-account.md) | Save your templates and pieces in your account | ADR-128, ADR-129, ADR-136 | ✅ Implemented |
| [ADR-138](../adr-done/ADR-138-share-links-to-templates-and-pieces.md) | Share links to templates and pieces | ADR-132, ADR-137 | ✅ Implemented |
| [ADR-139](../adr-done/ADR-139-show-the-sync-status.md) | Show the sync status | ADR-137 | ✅ Implemented |
| [ADR-140](../adr-done/ADR-140-say-when-designs-are-only-on-this-device.md) | Say when designs are only on this device | ADR-133 | ✅ Implemented |
| [ADR-141](../adr-done/ADR-141-remind-the-user-to-back-up.md) | Remind the user to back up | ADR-133 | ✅ Implemented |
| [ADR-142](../adr-done/ADR-142-switch-between-accounts-on-one-device.md) | Switch between accounts on one device | ADR-129, ADR-136 | ✅ Implemented |
| [ADR-143](../adr-done/ADR-143-preview-a-shared-item-before-opening-a-copy.md) | Preview a shared item before opening a copy | ADR-138 | ✅ Implemented |
| [ADR-144](../adr-done/ADR-144-use-one-view-container-with-2d-3d-and-both-in-compose-and-bu.md) | Use one view container with 2D, 3D and Both in Compose and Build & Preview | ADR-079, ADR-081 | ✅ Implemented |
| [ADR-145](../adr-done/ADR-145-set-a-colour-or-picture-as-the-background-of-each-room-wall.md) | Set a colour or picture as the background of each room wall | ADR-048, ADR-058, ADR-059 | ✅ Implemented |
| [ADR-146](../adr-done/ADR-146-fit-shift-and-straighten-a-wall-picture-in-the-3d-view.md) | Fit, shift and straighten a wall picture in the 3D view | ADR-093, ADR-145 | ✅ Implemented |
| [ADR-147](../adr-done/ADR-147-one-tap-move-to-actions-that-snap-a-piece-to-walls-ceiling-f.md) | One-tap Move to actions that snap a piece to walls, ceiling, floor and neighbours | ADR-058, ADR-070, ADR-093 | ✅ Implemented |
| [ADR-148](../adr-done/ADR-148-size-a-group-as-a-whole-and-keep-its-pieces-moving-together.md) | Size a group as a whole and keep its pieces moving together | ADR-097, ADR-106, ADR-122 | ✅ Implemented |
| [ADR-149](../adr-done/ADR-149-re-check-research-features-and-delete-the-built-ones-from-th.md) | Re-check research features and delete the built ones from the data | ADR-043, ADR-092, ADR-110 | ✅ Implemented |
| [ADR-150](../adr-done/ADR-150-delete-the-research-tests-and-the-code-only-they-used.md) | Delete the research tests and the code only they used | ADR-110, ADR-149 | ✅ Implemented |
| [ADR-151](../adr-done/ADR-151-give-any-single-part-of-a-piece-its-own-board.md) | Give any single part of a piece its own board | ADR-011 | ✅ Implemented |
| [ADR-152](../adr-done/ADR-152-delete-research-features-built-by-the-research-batches.md) | Delete research features built by the research batches | ADR-149, ADR-121, ADR-122, ADR-123, ADR-124, ADR-125 | ✅ Implemented |
| [ADR-153](../adr-done/ADR-153-switch-the-app-between-english-and-russian.md) | Switch the app between English and Russian | ADR-002, ADR-020 | ✅ Implemented |
| [ADR-154](../adr-done/ADR-154-translate-every-screen-into-russian.md) | Translate every screen into Russian | ADR-153 | ✅ Implemented |
| [ADR-155](../adr-done/ADR-155-translate-the-built-in-catalog-wizard-and-research-text-into.md) | Translate the built-in catalog, wizard and research text into Russian | ADR-153 | ✅ Implemented |
| [ADR-156](../adr-done/ADR-156-translate-the-problem-messages-into-russian.md) | Translate the problem messages into Russian | ADR-153 | ✅ Implemented |
| [ADR-157](../adr-done/ADR-157-choose-the-language-of-printed-sheets-and-the-parts-csv.md) | Choose the language of printed sheets and the parts CSV | ADR-020, ADR-153 | ✅ Implemented |
| [ADR-158](../adr-done/ADR-158-add-an-information-and-guides-page-with-the-feature-tree.md) | Add an Information and guides page with the feature tree | ADR-153 | ✅ Implemented |
| [ADR-159](../adr-done/ADR-159-select-several-pieces-in-the-front-view-the-3d-view-and-the.md) | Select several pieces in the front view, the 3D view and the piece list | ADR-097 | ✅ Implemented |
| [ADR-160](../adr-done/ADR-160-reorder-the-compose-side-panel-by-how-often-each-action-is-u.md) | Reorder the Compose side panel by how often each action is used | — | ✅ Implemented |
| [ADR-161](../adr-done/ADR-161-bundle-seller-product-catalogs-and-match-products-to-boards.md) | Bundle seller product catalogs and match products to boards, edge bands and hardware | ADR-049, ADR-062, ADR-077 | ✅ Implemented |
| [ADR-162](../adr-done/ADR-162-ship-regency-board-pictures-with-the-app-so-seller-boards-re.md) | Ship Regency board pictures with the app so seller boards render their decor | ADR-161 | ✅ Implemented |
| [ADR-163](../adr-done/ADR-163-one-material-control-everywhere-part-item-group-or-project-s.md) | One Material control everywhere: part, item, group or project scope on any part roles | ADR-055, ADR-124, ADR-151 | ✅ Implemented |
| [ADR-164](../adr-done/ADR-164-one-pal-18-board-for-every-part-by-default-board-choices-com.md) | One PAL 18 board for every part by default; board choices come from the project's boards | ADR-049, ADR-163 | ✅ Implemented |
| [ADR-165](../adr-done/ADR-165-a-common-top-or-bottom-panel-across-touching-items-in-a-row.md) | A common top or bottom panel across touching items in a row | ADR-105, ADR-163 | ✅ Implemented |
| [ADR-166](../adr-done/ADR-166-project-variables-and-formulas-that-drive-piece-sizes.md) | Project variables and formulas that drive piece sizes | ADR-124 | ✅ Implemented |
| [ADR-167](../adr-done/ADR-167-value-sets-duplicate-variable-pieces-with-their-room-and-sav.md) | Value sets duplicate variable pieces with their room and save a set as a separate project | ADR-111, ADR-166 | ✅ Implemented |
| [ADR-168](../adr-done/ADR-168-store-connections-between-touching-pieces-that-re-check-and.md) | Store connections between touching pieces that re-check and move together | ADR-097, ADR-100, ADR-123, ADR-165 | ✅ Implemented |
| [ADR-169](../adr-done/ADR-169-turn-a-piece-to-any-whole-degree-with-a-handle-on-the-plan.md) | Turn a piece to any whole degree with a handle on the plan | ADR-065, ADR-121, ADR-160 | ✅ Implemented |
| [ADR-170](../adr-done/ADR-170-project-templates-keep-connections-variables-and-bindings-an.md) | Project templates keep connections, variables and bindings and take the project settings | ADR-060, ADR-123, ADR-124, ADR-166, ADR-168 | ✅ Implemented |
| [ADR-171](../adr-done/ADR-171-lock-a-piece-s-turn-and-each-of-its-sizes-one-by-one.md) | Lock a piece's turn and each of its sizes one by one | ADR-095, ADR-122, ADR-148, ADR-166 | ✅ Implemented |
| [ADR-172](../adr-done/ADR-172-a-running-cost-estimate-in-the-editor-and-a-seller-price-ref.md) | A running cost estimate in the editor and a seller price refresh from a new export | ADR-062, ADR-064, ADR-161, ADR-162 | ✅ Implemented |
| [ADR-173](../adr-done/ADR-173-fill-the-room-suggested-mixes-for-every-wall-of-the-drawn-ro.md) | Fill the room: suggested mixes for every wall of the drawn room with corner cabinets | ADR-025, ADR-058, ADR-100, ADR-103, ADR-104 | ✅ Implemented |
| [ADR-174](../adr-done/ADR-174-step-by-step-assembly-list-per-piece-with-the-steps-lit-in-t.md) | Step-by-step assembly list per piece with the steps lit in the exploded 3D view | ADR-010, ADR-074, ADR-122, ADR-157 | ✅ Implemented |
| [ADR-175](../adr-done/ADR-175-set-duplicates-keep-set-1-s-run-requests-run-handles-and-sin.md) | Set duplicates keep set 1's run requests, run handles and sinks in step | ADR-167, ADR-036, ADR-075, ADR-125 | ✅ Implemented |
| [ADR-176](../adr-done/ADR-176-automatic-repairs-and-mirror-the-run-carry-a-piece-s-whole-g.md) | Automatic repairs and Mirror the run carry a piece's whole group | ADR-148 | ✅ Implemented |
| [ADR-177](../adr-done/ADR-177-fill-the-room-wall-corner-cabinets-and-wall-rows-beside-wind.md) | Fill the room: wall corner cabinets and wall rows beside windows | ADR-173, ADR-025, ADR-011 | ✅ Implemented |
| [ADR-178](../adr-done/ADR-178-project-level-assembly-order-before-the-per-piece-steps.md) | Project-level assembly order before the per-piece steps | ADR-174 | ✅ Implemented |
| [ADR-179](../adr-done/ADR-179-show-connections-in-the-room-front-view-and-the-3d-view.md) | Show connections in the room front view and the 3D view | ADR-168 | ✅ Implemented |
| [ADR-180](../adr-done/ADR-180-snap-ranking-prefers-a-locked-neighbour-on-a-tie.md) | Snap ranking prefers a locked neighbour on a tie | ADR-070, ADR-171 | ✅ Implemented |
| [ADR-181](../adr-done/ADR-181-unit-price-and-line-total-on-each-shopping-list-row.md) | Unit price and line total on each Shopping list row | ADR-172 | ✅ Implemented |
| [ADR-182](../adr-done/ADR-182-move-to-moves-a-multi-selection-as-one-block.md) | Move to moves a multi-selection as one block | ADR-147 | ✅ Implemented |
| [ADR-183](../adr-done/ADR-183-complete-seven-feature-tree-details.md) | Complete seven feature-tree details | ADR-158 | ✅ Implemented |
| [ADR-184](../adr-done/ADR-184-delete-the-built-research-rows-from-the-research-data.md) | Delete the built research rows from the research data | ADR-149, ADR-168 | ✅ Implemented |
| [ADR-185](../adr-done/ADR-185-assembly-steps-print-language-drawings-fasteners-and-hardwar.md) | Assembly steps: print language, drawings, fasteners and hardware at the right step | ADR-174, ADR-074, ADR-157 | ✅ Implemented |
| [ADR-186](../adr-done/ADR-186-assembly-steps-grouped-drawers-an-instruction-per-step-a-pre.md) | Assembly steps: grouped drawers, an instruction per step, a preparation step and a square check | ADR-174, ADR-185 | ✅ Implemented |
| [ADR-187](../adr-done/ADR-187-gaps-page-work-impact-and-necessity-ratings-an-issue-and-a-f.md) | Gaps page: work, impact and necessity ratings, an issue and a fix line, and an ADR check per gap | ADR-082, ADR-101 | ✅ Implemented |
| [ADR-188](../adr-done/ADR-188-material-dialog-reaches-run-parts-and-sets-an-edge-band-per.md) | Material dialog reaches run parts and sets an edge band per role | ADR-077, ADR-163 | ✅ Implemented |
| [ADR-189](../adr-done/ADR-189-a-common-top-or-bottom-across-a-gap-over-corner-units-and-de.md) | A common top or bottom across a gap, over corner units and desks | ADR-040, ADR-165 | ✅ Implemented |
| [ADR-190](../adr-done/ADR-190-neighbours-share-one-side-panel.md) | Neighbours share one side panel | ADR-165 | ✅ Implemented |
| [ADR-191](../adr-done/ADR-191-fix-the-fourteen-findings-of-the-new-piece-wizard-critique.md) | Fix the fourteen findings of the New-piece wizard critique | ADR-044, ADR-045, ADR-046 | ✅ Implemented |
| [ADR-192](../adr-done/ADR-192-build-drawer-boxes-without-an-inner-front.md) | Build drawer boxes without an inner front | — | ✅ Implemented |
| [ADR-193](../adr-done/ADR-193-fix-the-start-something-new-fill-a-wall-and-fill-the-room-fl.md) | Fix the Start something new, Fill a wall and Fill the room flows | ADR-078, ADR-103, ADR-104, ADR-173 | ✅ Implemented |
| [ADR-194](../adr-done/ADR-194-fix-the-eight-remaining-findings-of-the-new-piece-wizard.md) | Fix the eight remaining findings of the New-piece wizard | ADR-044, ADR-045, ADR-046, ADR-191 | ✅ Implemented |
| [ADR-195](../adr-done/ADR-195-fix-the-catalog-and-template-flows.md) | Fix the catalog and template flows | ADR-034, ADR-096, ADR-107, ADR-118 | ✅ Implemented |
| [ADR-196](../adr-done/ADR-196-build-only-what-the-user-set-and-say-why-a-part-cannot-be-bu.md) | Build only what the user set, and say why a part cannot be built | ADR-008, ADR-023, ADR-025, ADR-037 | ✅ Implemented |
| [ADR-197](../adr-done/ADR-197-speed-up-ci-parallel-jobs-test-shards-docs-only-runs-caches.md) | Speed up CI: parallel jobs, test shards, docs-only runs, caches and a deploy that waits on CI | — | ✅ Implemented |
| [ADR-198](../adr-done/ADR-198-fix-the-shell-and-navigation-design-findings.md) | Fix the shell and navigation design findings | ADR-078, ADR-079, ADR-080 | ✅ Implemented |
| [ADR-199](../adr-done/ADR-199-fix-the-piece-editor-design-findings.md) | Fix the piece editor design findings | ADR-079, ADR-080, ADR-112, ADR-117 | ✅ Implemented |
| [ADR-200](../adr-done/ADR-200-fix-the-project-composition-design-findings.md) | Fix the project composition design findings | ADR-022, ADR-093, ADR-107, ADR-160 | ✅ Implemented |
| [ADR-201](../adr-done/ADR-201-fix-the-failing-and-missing-acceptance-checks.md) | Fix the failing and missing acceptance checks | ADR-008, ADR-064, ADR-093, ADR-108, ADR-122, ADR-168 | ✅ Implemented |
| [ADR-202](../adr-done/ADR-202-fix-phone-layout-false-texts-translations-and-segmented-controls.md) | Fix the phone layout, false texts, translations and segmented controls | ADR-048, ADR-074, ADR-157, ADR-185, ADR-191 | ✅ Implemented |
| [ADR-203](../adr-done/ADR-203-keep-project-pieces-safe-while-editing-them.md) | Keep project pieces safe while editing them | ADR-093, ADR-095, ADR-123, ADR-125 | ✅ Implemented |
| [ADR-204](../adr-done/ADR-204-complete-templates-and-the-fill-a-wall-and-fill-the-room-wizards.md) | Complete templates and the Fill a wall and Fill the room wizards | ADR-060, ADR-100, ADR-103, ADR-193 | ✅ Implemented |
| [ADR-205](../adr-done/ADR-205-kitchen-cut-outs-worktop-corners-and-placement-precision.md) | Kitchen cut-outs, worktop corners and placement precision | ADR-040, ADR-069, ADR-070, ADR-072, ADR-073, ADR-125 | ✅ Implemented |
| [ADR-206](../adr-done/ADR-206-prints-exports-and-seller-matching.md) | Prints, exports and seller matching | ADR-048, ADR-121, ADR-161, ADR-166, ADR-172, ADR-174 | ✅ Implemented |
| [ADR-207](../adr-done/ADR-207-connect-pieces-with-typed-and-stacked-connections-and-editab.md) | Connect pieces with typed and stacked connections and editable assembly steps | ADR-069, ADR-111, ADR-168, ADR-174, ADR-185, ADR-190 | ✅ Implemented |
| [ADR-208](../adr-done/ADR-208-room-surfaces-plan-tracing-placed-3d-models-and-ar.md) | Room surfaces, plan tracing, placed 3D models and AR | ADR-059, ADR-068, ADR-076, ADR-093, ADR-145 | ✅ Implemented |
| [ADR-209](../adr-done/ADR-209-kitchen-run-follow-ups.md) | Kitchen run follow-ups: mouldings, cut-out positions, edge profiles, formulas and fasteners | ADR-071, ADR-075, ADR-202, ADR-204, ADR-205, ADR-206 | ✅ Implemented |
| [ADR-210](../adr-done/ADR-210-catalog-families-template-variables-room-presets-and-room-mixes.md) | Catalog families, template variables, room presets and room-mix filters | ADR-100, ADR-170, ADR-173, ADR-193, ADR-204 | ✅ Implemented |
| [ADR-211](../adr-done/ADR-211-editor-and-navigation-follow-ups.md) | Editor and navigation follow-ups | ADR-079, ADR-171, ADR-194, ADR-203 | ✅ Implemented |
| [ADR-212](../adr-done/ADR-212-ledger-tooling-find-it-runs-print-names-band-import.md) | Ledger tooling, faster find-it runs, print names and band-list import | ADR-077, ADR-092, ADR-101, ADR-108, ADR-201, ADR-202 | ✅ Implemented |
| [ADR-213](../adr-done/ADR-213-ground-ar-furniture-on-the-real-floor.md) | Ground AR furniture on the real floor | ADR-208 | ✅ Implemented |
| [ADR-214](../adr-done/ADR-214-place-ar-furniture-by-a-corner-or-into-a-room-corner.md) | Place AR furniture by a corner or into a room corner | ADR-208, ADR-213 | ✅ Implemented |
| [ADR-215](../adr-done/ADR-215-fine-tune-ar-placement-and-show-its-dimensions.md) | Fine-tune AR placement and show its dimensions | ADR-208, ADR-213 | ✅ Implemented |
| [ADR-216](../adr-done/ADR-216-fill-l-and-u-room-corners-and-show-template-descriptions-in.md) | Fill L and U room corners and show template descriptions in Start from | ADR-032, ADR-173, ADR-177, ADR-193, ADR-196 | ✅ Implemented |
| [ADR-217](../adr-done/ADR-217-add-a-rejected-status-and-close-the-four-won-t-do-adrs.md) | Add a Rejected status and close the four won't-do ADRs | ADR-050, ADR-082 | ✅ Implemented |
| [ADR-218](../adr-done/ADR-218-ar-walls-wall-gap-occlusion-light-finger-drag-and-per-piece.md) | AR walls, wall gap, occlusion, light, finger drag and per-piece sizes | ADR-213, ADR-214, ADR-215 | ✅ Implemented |
| [ADR-219](../adr-done/ADR-219-enforce-layer-boundaries-with-lint-rules-and-a-source-scan-t.md) | Enforce layer boundaries with lint rules and a source-scan test | — | ✅ Implemented |
| [ADR-220](../adr-done/ADR-220-turn-on-incremental-type-checking-and-cache-its-state-in-ci.md) | Turn on incremental type-checking and cache its state in CI | ADR-197 | ✅ Implemented |
| [ADR-221](../adr-done/ADR-221-memoise-placed-pieces-and-read-the-project-model-for-cut-lis.md) | Memoise placed pieces and read the project model for cut list and hardware | — | ✅ Implemented |
| [ADR-222](../adr-done/ADR-222-split-the-bundle-with-manual-chunks-lazy-pages-and-lazy-rese.md) | Split the bundle with manual chunks, lazy pages and lazy research data | — | ✅ Implemented |
| [ADR-223](../adr-done/ADR-223-put-persistence-behind-the-store-and-hide-the-raw-database-h.md) | Put persistence behind the store and hide the raw database handle | — | ✅ Implemented |
| [ADR-224](../adr-done/ADR-224-share-find-it-helpers-and-assert-by-role-and-text-instead-of.md) | Share find-it helpers and assert by role and text instead of class names | — | ✅ Implemented |
| [ADR-225](../adr-done/ADR-225-give-every-diagnostic-a-stable-code.md) | Give every diagnostic a stable code | — | ✅ Implemented |
| [ADR-226](../adr-done/ADR-226-route-backtoproject-and-setrunrequest-through-commitproject.md) | Route backToProject and setRunRequest through commitProject | — | ✅ Implemented |
| [ADR-227](../adr-done/ADR-227-validate-saved-rows-before-duplicating-a-design-or-project.md) | Validate saved rows before duplicating a design or project | — | ✅ Implemented |
| [ADR-228](../adr-done/ADR-228-make-the-nesting-engine-an-internal-module-with-seeded-golde.md) | Make the nesting engine an internal module with seeded golden layouts | — | ✅ Implemented |
| [ADR-229](../adr-done/ADR-229-load-the-language-dictionary-before-the-app-and-keep-russian.md) | Load the language dictionary before the app and keep Russian lazy for English | — | ✅ Implemented |
| [ADR-230](../adr-done/ADR-230-keep-the-3d-viewer-free-of-ui-imports-and-dom-side-channels.md) | Keep the 3D viewer free of ui imports and DOM side channels | — | ✅ Implemented |
| [ADR-231](../adr-done/ADR-231-simplify-the-design-store-one-set-per-commit-and-shared-acti.md) | Simplify the design store: one set per commit and shared action helpers | ADR-226 | ✅ Implemented |
| [ADR-232](../adr-done/ADR-232-move-room-and-seating-sizing-rules-out-of-components-into-co.md) | Move room and seating sizing rules out of components into core | — | ✅ Implemented |
| [ADR-233](../adr-done/ADR-233-extend-the-network-boundary-test-and-share-one-https-origin.md) | Extend the network boundary test and share one https origin rule | — | ✅ Implemented |
| [ADR-234](../adr-done/ADR-234-keep-offline-before-first-use-and-put-a-budget-on-the-precac.md) | Keep offline before first use and put a budget on the precache | ADR-222 | ✅ Implemented |
| [ADR-235](../adr-done/ADR-235-make-autosave-explicit-and-back-up-only-changed-rows.md) | Make autosave explicit and back up only changed rows | — | ✅ Implemented |
| [ADR-236](../adr-done/ADR-236-housekeeping-dead-code-misplaced-modules-type-cycle-and-stor.md) | Housekeeping: dead code, misplaced modules, type cycle and store locations | — | ✅ Implemented |
| [ADR-237](../adr-done/ADR-237-declare-the-browser-test-dependency-and-tidy-test-hygiene.md) | Declare the browser test dependency and tidy test hygiene | — | ✅ Implemented |
| [ADR-238](../adr-done/ADR-238-share-viewer-materials-and-geometries-and-merge-panel-edges.md) | Share viewer materials and geometries and merge panel edges | ADR-230 | ✅ Implemented |
| [ADR-239](../adr-done/ADR-239-allow-an-opt-in-ai-assistant-through-the-backend.md) | Allow an opt-in AI assistant through the backend | ADR-126, ADR-127 | ✅ Implemented |
| [ADR-240](../adr-done/ADR-240-let-the-assistant-run-every-editor-action-as-a-previewed-cha.md) | Let the assistant run every editor action as a previewed change | ADR-239 | ✅ Implemented |
| [ADR-241](../adr-done/ADR-241-keep-piece-editing-in-the-project-and-make-the-phone-results.md) | Keep piece editing in the project and make the phone results a Cut list place | ADR-079, ADR-080, ADR-088, ADR-091 | ✅ Implemented |
| [ADR-242](../adr-done/ADR-242-restore-the-room-fill-100-ms-timing-check.md) | Restore the room-fill 100 ms timing check | ADR-193 | ✅ Implemented |
| [ADR-243](../adr-done/ADR-243-keep-locks-in-force-in-every-editing-flow.md) | Keep locks in force in every editing flow | — | ✅ Implemented |
| [ADR-244](../adr-done/ADR-244-report-every-refused-edit-truthfully.md) | Report every refused edit truthfully | ADR-243 | ✅ Implemented |
| [ADR-245](../adr-done/ADR-245-keep-editing-state-across-template-edits-reloads-and-piece-r.md) | Keep editing state across template edits, reloads and piece renames | — | ✅ Implemented |
| [ADR-246](../adr-done/ADR-246-ask-before-an-edit-drops-contents-and-hold-the-assistant-to.md) | Ask before an edit drops contents and hold the assistant to the field limits | — | ✅ Implemented |
| [ADR-247](../adr-done/ADR-247-open-settings-and-material-inside-the-phone-sheet.md) | Open Settings and Material inside the phone sheet | ADR-080, ADR-163, ADR-241 | ✅ Implemented |
| [ADR-248](../adr-done/ADR-248-ui-audit-creating-one-tap-one-saved-checked-thing.md) | UI audit — Creating: one tap makes one saved thing, checked against what is there | — | ✅ Implemented |
| [ADR-249](../adr-done/ADR-249-ui-audit-composition-ask-before-dropping-contents.md) | UI audit — Composition: ask before any edit drops contents, and fill in no appliance size | — | ✅ Implemented |
| [ADR-250](../adr-done/ADR-250-ui-audit-moving-groups-turn-together-refusals-said.md) | UI audit — Moving: a group turns as one, fields fit every place, refusals are said where asked | — | ✅ Implemented |
| [ADR-251](../adr-done/ADR-251-ui-audit-aligning-along-each-wall-alone-on-a-phone.md) | UI audit — Aligning and arranging: along each piece's own wall, and alone on a phone | — | ✅ Implemented |
| [ADR-252](../adr-done/ADR-252-ui-audit-selection-groups-named-one-tap-one-group.md) | UI audit — Selection and groups: groups named in the user's language, one tap makes one group | — | ✅ Implemented |
| [ADR-253](../adr-done/ADR-253-ui-audit-sizing-typed-size-kept-locks-named.md) | UI audit — Sizing: a typed size stays until it is valid, locks name what they lock | — | ✅ Implemented |
| [ADR-254](../adr-done/ADR-254-ui-audit-construction-typed-sizes-kept-as-typed.md) | UI audit — Construction: a typed size is kept as typed or refused out loud | — | ✅ Implemented |
| [ADR-255](../adr-done/ADR-255-ui-audit-boards-every-board-change-told-truly.md) | UI audit — Boards and edges: every board change is told truly and every field names its board | — | ✅ Implemented |
| [ADR-256](../adr-done/ADR-256-ui-audit-hardware-typed-counts-and-names-kept.md) | UI audit — Hardware: typed counts and names are kept as typed, in every language | — | ✅ Implemented |
| [ADR-257](../adr-done/ADR-257-ui-audit-room-name-the-field-one-tap-one-corner.md) | UI audit — Room and walls: name the field, one tap one corner, names in the user's language | — | ✅ Implemented |
| [ADR-258](../adr-done/ADR-258-ui-audit-checks-piece-guidance-listed-repairs-told.md) | UI audit — Checks and problems: every piece's guidance listed, repairs told truly | — | ✅ Implemented |
| [ADR-259](../adr-done/ADR-259-ui-audit-views-render-stops-models-keep-range.md) | UI audit — Views: a render stops when closed, one 3D menu, model sizes stay in range | — | ✅ Implemented |
| [ADR-260](../adr-done/ADR-260-ui-audit-output-exports-blocked-said-one-language.md) | UI audit — Output: every export blocked on errors, every failure said, one print language | — | ✅ Implemented |
| [ADR-261](../adr-done/ADR-261-ui-audit-projects-failures-said-no-false-updated.md) | UI audit — Projects: a failed write is said, a refused update is never called done | — | ✅ Implemented |
| [ADR-262](../adr-done/ADR-262-ui-audit-catalog-keep-edits-name-every-button.md) | UI audit — Catalog and templates: an import never loses an edit, every failure and button is named | — | ✅ Implemented |
| [ADR-263](../adr-done/ADR-263-ui-audit-saving-every-failure-said-nothing-lost.md) | UI audit — Saving, backup and sharing: every failure said, nothing lost, one tap one copy | — | ✅ Implemented |
| [ADR-264](../adr-done/ADR-264-ui-audit-account-failures-said-sync-kept-running.md) | UI audit — Account: a failed account action is said, and uploads keep running | — | ✅ Implemented |
| [ADR-265](../adr-done/ADR-265-ui-audit-language-one-language-per-screen-and-sheet.md) | UI audit — Language: one language per screen and per printed sheet | — | ✅ Implemented |
| [ADR-266](../adr-done/ADR-266-ui-audit-information-honest-pages-and-banners.md) | UI audit — Information: the pages say only what is true and offer only what works | — | ✅ Implemented |
| [ADR-267](../adr-done/ADR-267-keep-the-drawer-still-named-path-fixed-shell-change-cue.md) | Keep the drawer still: named path, fixed shell, change cue | ADR-083, ADR-087, ADR-203, ADR-211 | ✅ Implemented |
| [ADR-268](../adr-done/ADR-268-show-the-piece-as-a-structure-tree-that-follows-the-selectio.md) | Show the piece as a structure tree that follows the selection | ADR-267 | ✅ Implemented |
| [ADR-269](../adr-done/ADR-269-preview-on-hover-jump-deep-with-a-key-pin-the-drawer.md) | Preview on hover, jump deep with a key, pin the drawer | ADR-267, ADR-268 | ✅ Implemented |
| [ADR-270](../adr-done/ADR-270-enter-a-container-to-edit-inside-it-stronger-focus-on-the-re.md) | Enter a container to edit inside it; stronger focus on the rest | ADR-267, ADR-269 | ✅ Implemented |
| [ADR-271](../adr-done/ADR-271-mark-cut-list-parts-as-already-owned.md) | Mark cut-list parts as already owned | ADR-011, ADR-012 | ✅ Implemented |
| [ADR-272](../adr-done/ADR-272-repair-browser-find-it-scripts-batch-1-of-7.md) | Repair browser find-it scripts, batch 1 of 7 | — | ✅ Implemented |
| [ADR-273](../adr-done/ADR-273-repair-browser-find-it-scripts-batch-2-of-7.md) | Repair browser find-it scripts, batch 2 of 7 | — | ✅ Implemented |
| [ADR-274](../adr-done/ADR-274-repair-browser-find-it-scripts-batch-3-of-7.md) | Repair browser find-it scripts, batch 3 of 7 | — | ✅ Implemented |
| [ADR-275](../adr-done/ADR-275-repair-browser-find-it-scripts-batch-4-of-7.md) | Repair browser find-it scripts, batch 4 of 7 | — | ✅ Implemented |
| [ADR-276](../adr-done/ADR-276-repair-browser-find-it-scripts-batch-5-of-7.md) | Repair browser find-it scripts, batch 5 of 7 | — | ✅ Implemented |
| [ADR-277](../adr-done/ADR-277-repair-browser-find-it-scripts-batch-6-of-7.md) | Repair browser find-it scripts, batch 6 of 7 | — | ✅ Implemented |
| [ADR-278](../adr-done/ADR-278-repair-browser-find-it-scripts-batch-7-of-7.md) | Repair browser find-it scripts, batch 7 of 7 | — | ✅ Implemented |
| [ADR-279](../adr-done/ADR-279-split-the-app-into-workspace-packages-starting-with-the-nest.md) | Split the app into workspace packages, starting with the nesting engine | ADR-053, ADR-219 | ✅ Implemented |
| [ADR-280](../adr-done/ADR-280-extract-the-i18n-package.md) | Extract the i18n package | ADR-279 | ✅ Implemented |
| [ADR-281](../adr-done/ADR-281-raise-the-family-variant-cap-to-12-and-add-six-variants-to-n.md) | Raise the family variant cap to 12 and add six variants to six families | ADR-033 | ✅ Implemented |
| [ADR-282](../adr-done/ADR-282-staggered-rows-from-three-span-widths.md) | Staggered rows from three span widths | ADR-011, ADR-205 | ✅ Implemented |
| [ADR-283](../adr-done/ADR-283-edit-on-the-canvas-on-phones-selection-ladder-chip-rail-and.md) | Edit on the canvas on phones: selection ladder, chip rail and lens card | ADR-078, ADR-112, ADR-144, ADR-211, ADR-241, ADR-247 | ✅ Implemented |
| [ADR-284](../adr-done/ADR-284-size-tags-on-the-drawing-open-the-matching-size-field.md) | Size tags on the drawing open the matching size field | ADR-283 | ✅ Implemented |
| [ADR-285](../adr-done/ADR-285-divide-handles-and-dividers-on-the-drawing.md) | Divide handles and dividers on the drawing | ADR-284 | ✅ Implemented |
| [ADR-286](../adr-done/ADR-286-fill-an-empty-space-from-picks-on-the-drawing.md) | Fill an empty space from picks on the drawing | ADR-285 | ✅ Implemented |
| [ADR-287](../adr-done/ADR-287-problem-pins-on-the-drawing-and-a-checks-chip.md) | Problem pins on the drawing and a Checks chip | ADR-286 | ✅ Implemented |
| [ADR-288](../adr-done/ADR-288-output-lenses-in-the-canvas-editor.md) | Output lenses in the canvas editor | ADR-287 | ✅ Implemented |
| [ADR-289](../adr-done/ADR-289-find-an-action-and-first-run-hints-in-the-canvas-editor.md) | Find an action and first-run hints in the canvas editor | ADR-288 | ✅ Implemented |
| [ADR-290](../adr-done/ADR-290-turn-the-canvas-editor-on-by-default-on-phones.md) | Turn the canvas editor on by default on phones | ADR-289 | ✅ Implemented |
| [ADR-291](../adr-done/ADR-291-catalog-finder-search-first-catalog-and-product-picker.md) | Catalog finder: a search-first catalog and product picker behind a switch | ADR-032, ADR-161, ADR-195, ADR-283 | ✅ Implemented |
| [ADR-292](../adr-done/ADR-292-open-both-sides-rear-edge-banding-and-a-free-standing-fixing.md) | Open both sides: rear edge banding and a free-standing fixing | ADR-011, ADR-035 | ✅ Implemented |
| [ADR-293](../adr-done/ADR-293-closed-cells-a-fixed-infill-panel-on-the-front-rear-or-both.md) | Closed cells: a fixed infill panel on the front, rear or both faces | ADR-011, ADR-282, ADR-292 | ✅ Implemented |
| [ADR-294](../adr-done/ADR-294-rear-elevation-and-a-room-divider-catalog-family.md) | Rear elevation and a Room divider catalog family | ADR-292, ADR-293 | ✅ Implemented |
| [ADR-295](../adr-done/ADR-295-phone-editor-middle-ground-one-scroll-panel.md) | Phone editor middle ground: one scrolling panel, no chip rail, no folded groups | ADR-283, ADR-288, ADR-289, ADR-290 | ✅ Implemented |
| [ADR-296](../adr-done/ADR-296-split-outside-room-and-room-island-diagnostic-codes.md) | Split outside-room and room-island diagnostic codes | ADR-225 | ✅ Implemented |
| [ADR-297](../adr-done/ADR-297-move-the-desktop-mode-switch-into-the-top-bar.md) | Move the desktop mode switch into the top bar | ADR-079 | ✅ Implemented |
| [ADR-298](../adr-done/ADR-298-highlights-tab-and-kits-highlighted-catalog-items-and-locked.md) | Highlights tab and kits: highlighted catalog items and locked build templates | ADR-032, ADR-034, ADR-282, ADR-292 | ✅ Implemented |
| [ADR-299](../adr-done/ADR-299-outlet-distances-the-user-sets-checked-against-sinks-hobs-an.md) | Outlet distances the user sets, checked against sinks, hobs and pipes | ADR-072, ADR-205 | ✅ Implemented |
| [ADR-300](../adr-done/ADR-300-merge-an-assembly-step-with-the-next-one.md) | Merge an assembly step with the next one | ADR-207 | ✅ Implemented |
| [ADR-301](../adr-done/ADR-301-band-tolerances-and-edgebander-settings-typed-by-the-user.md) | Band tolerances and edgebander settings typed by the user | ADR-077, ADR-212 | ✅ Implemented |
| [ADR-302](../adr-done/ADR-302-leftover-sheets-on-the-sheets-tab.md) | Leftover sheets on the Sheets tab | ADR-011, ADR-018, ADR-019 | ✅ Implemented |
| [ADR-303](../adr-done/ADR-303-drop-a-catalog-item-from-the-piece-list-onto-the-3d-view.md) | Drop a catalog item from the piece list onto the 3D view | ADR-014, ADR-093, ADR-094 | ✅ Implemented |
| [ADR-304](../adr-done/ADR-304-key-front-and-drawer-checks-on-panel-fields-not-english-labe.md) | Key front and drawer checks on panel fields, not English labels | ADR-011, ADR-225 | ✅ Implemented |
| [ADR-305](../adr-done/ADR-305-move-deleted-projects-and-pieces-to-a-30-day-recently-delete.md) | Move deleted projects and pieces to a 30-day Recently deleted list | ADR-012, ADR-078 | ✅ Implemented |
| [ADR-306](../adr-done/ADR-306-split-the-types-and-project-hubs-into-domain-files.md) | Split the types and project hubs into domain files | ADR-279 | ✅ Implemented |
| [ADR-307](../adr-done/ADR-307-definition-lists-of-variables-and-materials-a-piece-links-to.md) | Definition lists of variables and materials a piece links to | ADR-124, ADR-166, ADR-170 | ✅ Implemented |
| [ADR-308](../adr-done/ADR-308-type-the-walls-to-make-a-room-and-move-split-and-join-walls.md) | Type the walls to make a room, and move, split and join walls (plan and 3D) | ADR-014, ADR-058, ADR-059, ADR-146 | ✅ Implemented |
| [ADR-309](../adr-done/ADR-309-edit-an-imported-3d-model-s-meshes-in-a-separate-tool-and-do.md) | Edit an imported 3D model's meshes in a separate tool and download a new glb | ADR-014, ADR-076, ADR-102 | ✅ Implemented |
| [ADR-310](../adr-done/ADR-310-rework-the-new-piece-wizard-dialog.md) | Rework the New-piece wizard dialog as one live form | ADR-044, ADR-046, ADR-107, ADR-118, ADR-191, ADR-194 | ✅ Implemented |
| [ADR-311](../adr-done/ADR-311-back-up-the-settings-bands-recently-deleted-and-account-link.md) | Back up the settings, bands, recently deleted and account links tables | ADR-128, ADR-133, ADR-235, ADR-305 | ✅ Implemented |
| [ADR-312](../adr-done/ADR-312-one-phone-editor-the-sheet-with-the-canvas-editor-s-drawing.md) | One phone editor: the sheet with the canvas editor's drawing tools | ADR-283, ADR-284, ADR-285, ADR-286, ADR-287, ADR-288, ADR-289, ADR-290 | ✅ Implemented |
| [ADR-313](../adr-done/ADR-313-drawer-groups-one-kind-of-change-at-a-time.md) | Drawer groups: one kind of change at a time | ADR-312 | ✅ Implemented |
| [ADR-314](../adr-done/ADR-314-phone-editor-touch-picks.md) | Phone editor touch picks: taller sheet, fronts at once, taps stop at the deepest space | ADR-083, ADR-093, ADR-112, ADR-312 | ✅ Implemented |
| [ADR-315](../adr-done/ADR-315-mirror-sliding-doors-as-a-true-mirror-image.md) | Mirror sliding doors as a true mirror image | ADR-037, ADR-069, ADR-205 | ✅ Implemented |
| [ADR-316](../adr-done/ADR-316-mirror-a-sink-drawer-s-notch-to-the-millimetre.md) | Mirror a sink drawer's notch to the millimetre | ADR-040, ADR-315 | ✅ Implemented |
| [ADR-317](../adr-done/ADR-317-leftover-sheets-on-a-project-s-sheets-tab.md) | Leftover sheets on a project's Sheets tab | ADR-302 | ✅ Implemented |
| [ADR-318](../adr-done/ADR-318-wall-hung-pieces-on-a-rail-with-a-project-rail-gap.md) | Wall-hung pieces on a rail, with a project rail gap | ADR-025, ADR-124, ADR-177 | ✅ Implemented |
| [ADR-319](../adr-done/ADR-319-wall-rails-for-runs-and-hung-corner-units.md) | Wall rails for runs and hung corner units | ADR-177, ADR-318 | ✅ Implemented |
| [ADR-320](../adr-done/ADR-320-seller-pictures-off-until-the-user-opts-in.md) | Seller pictures off until the user opts in | ADR-002, ADR-126, ADR-161 | ✅ Implemented |
| [ADR-321](../adr-done/ADR-321-build-a-cabinet-with-no-top-under-a-separate-worktop.md) | Build a cabinet with no top under a separate worktop | ADR-036 | ✅ Implemented |
| [ADR-322](ADR-322-android-app-around-the-web-app.md) | An Android app around the web app | ADR-002, ADR-012, ADR-014, ADR-126, ADR-133, ADR-279, ADR-312 | Pending |
| [ADR-323](../adr-done/ADR-323-project-templates-keep-hobs-common-panels-shared-sides-and.md) | Project templates keep hobs, common panels, shared sides, worktop joints, settings and kerf | ADR-011, ADR-060, ADR-123, ADR-124, ADR-165, ADR-190, ADR-204, ADR-205 | ✅ Implemented |
| [ADR-324](../adr-done/ADR-324-templates-keep-worktop-edges-groups-run-products.md) | Project templates keep worktop edges, groups and run-part products | ADR-011, ADR-060, ADR-073, ADR-097, ADR-123, ADR-206, ADR-209, ADR-210, ADR-307, ADR-323 | ✅ Implemented |
| [ADR-325](ADR-325-share-links-carry-board-pictures.md) | Share links carry board pictures | ADR-126, ADR-128, ADR-132, ADR-138 | Pending |
| [ADR-326](ADR-326-native-ios-and-android-app-with-its-own-ui.md) | Native iOS and Android app with its own UI | ADR-002, ADR-011, ADR-012, ADR-279 | Pending |
| [ADR-327](../adr-done/ADR-327-applied-back-oversize.md) | Cut an applied back larger than the carcass | ADR-011 | ✅ Implemented |
| [ADR-328](../adr-done/ADR-328-wall-unit-anchored-to-a-wall-cover.md) | Mount a wall unit anchored to a wall cover | ADR-011, ADR-177 | ✅ Implemented |
| [ADR-329](../adr-done/ADR-329-common-panel-edge-band.md) | Give a common top or bottom its own edge band | ADR-011, ADR-165, ADR-188 | ✅ Implemented |
| [ADR-330](../adr-done/ADR-330-door-swing-with-handle-depth-and-the-diagonal-corner-door.md) | Count a handle depth in the door swing and swing the diagonal corner door | ADR-011, ADR-024, ADR-057 | ✅ Implemented |
| [ADR-331](../adr-done/ADR-331-drawers-held-by-a-bed-or-table-frame.md) | Hold a cabinet of drawers in a bed or table frame | ADR-007, ADR-011, ADR-038 | ✅ Implemented |
| [ADR-332](ADR-332-turn-ring-in-3d-move-mode.md) | Turn a piece with a ring in 3D Move mode | ADR-093, ADR-121, ADR-169 | Pending |
