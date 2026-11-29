# New-piece wizard rework: findings and concepts (2026-11-29)

[long] Findings and concepts for the rework of the New-piece wizard dialog (`ui-rework` phases 1 and 2,
`goals/wizard-rework.md`). Web research was opted out by the user on 2026-11-29: every concept below comes from repo
evidence, `docs/ui-design.md` and the earlier wizard critiques ADR-191 and ADR-194. Scope is the wizard dialog only
(`src/ui/Wizard.tsx` and what it renders); the entry points stay as they are. Line numbers refer to the working tree
read on 2026-11-29. Tap counts and screen shares are task analysis from code and CSS, not timed measurements. Card
labels were read from a Vitest probe of `suggestions()` run in this session (scratch file, not committed).

## Inventory

Everything the wizard does today, from code. "Spatial" means the row acts on a place in the piece (a compartment, a
door, the base) rather than on the piece as a whole.

### Dialog, steps and types

Construction types and their steps: `visibleSteps` always puts Type and Size first and Review last, with the type's
own steps between them (`src/core/wizard/engine.ts:56-62`, ids at `src/core/wizard/engine.ts:58`). No step has its own
`visible` predicate in `src/core/wizard/steps.ts` (only fields do, `src/core/wizard/steps.ts:397`,
`src/core/wizard/steps.ts:409`, `src/core/wizard/steps.ts:503`, `src/core/wizard/steps.ts:562`,
`src/core/wizard/steps.ts:566`, `src/core/wizard/steps.ts:648`, `src/core/wizard/steps.ts:697`,
`src/core/wizard/steps.ts:762`), so the step count per type is fixed.

| Type     | Registry entry                       | Steps (ids)                                                 | Count |
| -------- | ------------------------------------ | ----------------------------------------------------------- | ----- |
| Cabinet  | `src/core/wizard/registry.ts:57-61`  | type, basics, divisions, contents, fronts, base, carcass, review | 8     |
| Shelving | `src/core/wizard/registry.ts:97-101` | type, basics, divisions, contents, base, carcass, review    | 7     |
| Wardrobe | `src/core/wizard/registry.ts:130-134`| type, basics, divisions, contents, fronts, base, carcass, review | 8     |
| Bed      | `src/core/wizard/registry.ts:165-171`| type, basics, bed, review (width and depth hidden)          | 4     |
| Table    | `src/core/wizard/registry.ts:190-193`| type, basics, frame, review                                 | 4     |
| Bench    | `src/core/wizard/registry.ts:218-222`| type, basics, frame, review                                 | 4     |
| Desk     | `src/core/wizard/registry.ts:247-251`| type, basics, desk, review                                  | 4     |

The step list was confirmed by the probe (`visibleSteps({ type })` for every entry of `CONSTRUCTION_TYPES`,
`src/core/wizard/registry.ts:55`).

### Parity matrix

| #   | What it does                                                                                                                                                  | Evidence                                                                                              | Spatial |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------- |
| I1  | Wide modal titled "New piece", or "Wizard: {name}" for a reopened piece                                                                                       | `src/ui/Wizard.tsx:636-642`, `src/ui/Wizard.tsx:639`                                                  | no      |
| I2  | A backdrop click never closes it; Esc and × go through the owner's close guard                                                                                | `src/ui/Wizard.tsx:641`, `src/ui/Dialog.tsx:27-28`, `src/ui/Dialog.tsx:169-172`                       | no      |
| I3  | Dirty check: answers differ from `resolve({})`                                                                                                                | `src/ui/Wizard.tsx:750-756`                                                                           | no      |
| I4  | Close guard: reopened piece asks "Discard the answers?"; new piece asks "Close the wizard? Your answers stay as a draft…" and keeps the draft                  | `src/ui/Wizard.tsx:611-634`, `src/ui/Wizard.tsx:630`                                                  | no      |
| I5  | Session draft (answers, step, done steps, memory only) offered on Type: "Continue where you left off" / "Start over"                                           | `src/store/uiStore.ts:7-12`, `src/ui/Wizard.tsx:757-774`, `src/ui/Wizard.tsx:879-892`                 | no      |
| I6  | Steps rail: every visible step, jump to any step, done only without errors, error tone except on untouched Type                                                | `src/ui/Wizard.tsx:850-861`                                                                           | no      |
| I7  | Step change focuses the step heading (announces it) and scrolls the dialog body to the top                                                                    | `src/ui/Wizard.tsx:725-730`, `src/ui/Wizard.tsx:782-786`                                              | no      |
| I8  | Step title with an "About this step" info tip                                                                                                                 | `src/ui/Wizard.tsx:893-906`                                                                           | no      |
| I9  | Reopen notice on the first step; a warning when the piece was edited in the editor since                                                                       | `src/ui/Wizard.tsx:865-878`, `src/core/wizard/engine.ts:306-310`                                      | no      |
| I10 | Type picker: 7 types as a radiogroup with roving tabindex and arrow, Home and End keys; Space or Enter chooses                                                | `src/ui/Wizard.tsx:145-220`, `src/core/wizard/engine.ts:73-75`                                        | no      |
| I11 | Type change keeps only the Size answers the new type can use; done steps reset                                                                                | `src/ui/Wizard.tsx:776-781`, `src/core/wizard/engine.ts:93-113`                                       | no      |
| I12 | Untouched Type step only hints "Choose a construction type." (error once left)                                                                                | `src/ui/Wizard.tsx:747-748`, `src/ui/Wizard.tsx:916`                                                  | no      |
| I13 | Text field (Name)                                                                                                                                             | `src/ui/Wizard.tsx:257-270`, `src/core/wizard/steps.ts:331`                                           | no      |
| I14 | Whole-number field: typed box with "(min–max mm)" label when it has a unit or a range over 20, else a − / + counter                                            | `src/ui/Wizard.tsx:271-296`, `src/core/wizard/engine.ts:81-84`                                        | no      |
| I15 | Typed box keeps any entry and commits on blur or Enter, so a bad value becomes a problem, never a silent clamp                                                | `src/ui/Wizard.tsx:61-121`, `src/ui/Wizard.tsx:89-92`                                                 | no      |
| I16 | Choice field: radios when options have help, segmented control up to five (wraps at five), dropdown above five                                                | `src/ui/Wizard.tsx:297-338`                                                                           | no      |
| I17 | Help that follows the chosen value (handle hole guidance), announced politely                                                                                 | `src/ui/Wizard.tsx:250-254`, `src/ui/Wizard.tsx:321-325`, `src/core/wizard/steps.ts:515-519`          | no      |
| I18 | Compartments: one dropdown per compartment (Open, Shelves, Drawers, Hanging rail, Shelves over drawers) with shelves and drawers counters; "Apply compartment 1 to all" | `src/ui/Wizard.tsx:339-396`, `src/core/wizard/steps.ts:273-279`                                     | yes     |
| I19 | Doors per compartment: one segmented control per compartment, with "Apply compartment 1 to all"                                                               | `src/ui/Wizard.tsx:397-433`, `src/core/wizard/steps.ts:488-504`                                       | yes     |
| I20 | Compartment widths: one typed box per compartment (0 shares the rest)                                                                                         | `src/ui/Wizard.tsx:434-459`, `src/core/wizard/steps.ts:399-410`                                       | yes     |
| I21 | Dividers count, equal or custom spacing                                                                                                                       | `src/core/wizard/steps.ts:375-411`                                                                    | yes     |
| I22 | Doors (whole piece), handles; base (plinth, floor, wall) with plinth height or underside height; back panel                                                   | `src/core/wizard/steps.ts:470-543`, `src/core/wizard/steps.ts:544-585`, `src/core/wizard/steps.ts:586-609` | yes (doors, base) |
| I23 | Frame (top, stretchers, lower shelf, leg section), desk (support, drawers per pedestal, modesty), bed (mattress, slat height, footboard)                       | `src/core/wizard/steps.ts:610-672`, `src/core/wizard/steps.ts:673-741`, `src/core/wizard/steps.ts:742-789` | no      |
| I24 | Board choice: the project's boards, then the decor list, starting on the project's carcass board; a reopened piece also offers its own board (ADR-164, ADR-194) | `src/ui/Wizard.tsx:697-715`, `src/core/wizard/engine.ts:292-300`, `src/core/wizard/steps.ts:342-348`  | no      |
| I25 | A field's problems under the field with `aria-invalid` and `aria-describedby`; the step's other problems in a list                                            | `src/ui/Wizard.tsx:123-142`, `src/ui/Wizard.tsx:241-243`, `src/ui/Wizard.tsx:742-745`, `src/ui/Wizard.tsx:919` | no      |
| I26 | Suggested combinations on every step a generator names: 4 cards first, "Show more (n)", "Continue by hand", an info tip, an empty message                     | `src/ui/Wizard.tsx:540-587`, `src/core/wizard/suggest.ts:11`, `src/core/wizard/suggest.ts:28-29`     | no      |
| I27 | Card: picture with see-through fronts, "Default" badge, warning count and up to 3 warning messages, "Use this: {label}"                                        | `src/ui/Wizard.tsx:503-538`, `src/ui/Wizard.tsx:58-59`                                                | no      |
| I28 | Using a card stores only the keys its axes write, marks the covered steps done and jumps to the next open step                                                | `src/ui/Wizard.tsx:804-811`, `src/core/wizard/suggest.ts:113-118`, `src/core/wizard/engine.ts:319-323` | no      |
| I29 | Preview: memoised picture, overall size and part count; "Choose a type to see the piece." or "Fix the marked fields."                                          | `src/ui/Wizard.tsx:463-475`, `src/ui/Wizard.tsx:998-1011`                                             | no      |
| I30 | Preview panel lists up to 3 problems of other steps, "…and n more on Review."                                                                                 | `src/ui/Wizard.tsx:1013-1015`, `src/ui/Wizard.tsx:496-498`                                            | no      |
| I31 | Review › Answers: one row per step, "Label: value", Edit opens the step                                                                                       | `src/ui/Wizard.tsx:931-961`, `src/ui/Wizard.tsx:657-680`                                              | no      |
| I32 | Review › Parts: counts from the cut list, first 12 rows, "…and n more in the parts list after creating."                                                      | `src/ui/Wizard.tsx:962-987`                                                                           | no      |
| I33 | Review › Checks: every problem, errors first, or "No problems found."                                                                                         | `src/ui/Wizard.tsx:988-993`, `src/ui/Wizard.tsx:477-487`                                              | no      |
| I34 | Footer: Back; "Use defaults" (on Type "Use {first type}", only while no type is chosen); Next (disabled on Type without a type)                               | `src/ui/Wizard.tsx:1021-1049`, `src/ui/Wizard.tsx:792-803`                                            | no      |
| I35 | Commit button: "Create piece", "Add to project" or "Update piece"; disabled with errors; the reason as visible text and a `title`                             | `src/ui/Wizard.tsx:1050-1061`, `src/ui/Wizard.tsx:1018-1020`                                          | no      |
| I36 | One tap makes one piece (in-flight guard)                                                                                                                     | `src/ui/Wizard.tsx:812-816`                                                                           | no      |
| I37 | Create: `createPiece` stores the answers on the piece; saves, then loads it or adds it to the open project; clears the draft; save error shown                | `src/ui/Wizard.tsx:828-842`, `src/core/wizard/engine.ts:251-277`, `src/core/wizard/engine.ts:264`     | no      |
| I38 | Update a project piece: `replaceDesign` in the project's copy only; a lock refuses with its message                                                           | `src/ui/Wizard.tsx:819-827`, `src/store/designStore.ts:1220`                                          | no      |
| I39 | Phone layout: one column, fields before the preview, footer in two rows (Back / Next, defaults under them)                                                    | `src/styles.css:4319-4345`                                                                            | no      |

Store actions and services the dialog uses: `useDesign` `load` (`src/store/designStore.ts:494`), `addPiece`
(`src/store/designStore.ts:578`), `replaceDesign` (`src/store/designStore.ts:1220`), `project` and `editingItemId`
(`src/ui/Wizard.tsx:695-698`, `src/ui/Wizard.tsx:821-822`); `useUi` `wizardDraft` and `setWizardDraft`
(`src/store/uiStore.ts:73-74`, `src/store/uiStore.ts:150-151`); `saveDesign` and `listDecors`
(`src/store/libraryStore.ts:87`, `src/store/libraryStore.ts:131`); `askConfirm` (`src/ui/Confirm.tsx:10`).

Entry points (unchanged by this rework): `openWizard` (`src/ui/App.tsx:82-86`) mounts `WizardDialog`
(`src/ui/App.tsx:184-193`) from New… "New piece, step by step" (`src/ui/Dialogs.tsx:133`), a project's Add a piece
(`src/ui/Project.tsx:1489`), the Catalog's "New piece" (`src/ui/CatalogPage.tsx:527`) and Settings' "Open in wizard"
(`src/ui/Settings.tsx:63`).

Feature tree lines (ADR-158) that name the wizard: "New-piece wizard" (`src/ui/info/features.ts:38`), "Suggested
combinations in the wizard" (`src/ui/info/features.ts:45`), "Reopen a piece in the wizard"
(`src/ui/info/features.ts:51`), "Keep a closed wizard as a draft" (`src/ui/info/features.ts:57`), "Reopen a project
piece in the wizard" (`src/ui/info/features.ts:64`), and the board line "One PAL 18 board for every part by default"
(`src/ui/info/features.ts:655-657`).

Translation coverage: `src/ui/Wizard.tsx` has 68 `t(` calls and 16 `tr(` calls (grep count); field, step and option
labels come from the step library through `tr()` (`src/ui/Wizard.tsx:245-254`). Keyboard handlers: the type radios'
arrow keys (`src/ui/Wizard.tsx:164-180`) and Enter on a typed box (`src/ui/Wizard.tsx:107-109`); no wizard entry in
`src/ui/editorShortcuts.ts` was found in the repo.

## Baseline

### Steps per type

Cabinet and Wardrobe take 8 steps, Shelving 7, Bed, Table, Bench and Desk 4 (table above). Every step is one screen;
Create exists only on Review (`src/ui/Wizard.tsx:1050-1061`).

### Taps per top task (task analysis)

The top tasks in `docs/ui-design.md:10` start from a template and set the size, then fill and divide the spaces. For
the wizard that is "make a default cabinet" and "make a cabinet of three drawers". Every type builds from its defaults
without errors (`tests/wizard.test.ts:35`), so no fix-up taps are counted.

| Task                     | Linear path (Next only)                                                                                                                        | Shortest path                                                                                                                                                                                    |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Default cabinet          | 8: "Use Cabinet (closed box)" (`src/ui/Wizard.tsx:1033-1039`), Next × 6, "Create piece"                                                        | 3: "Use Cabinet (closed box)", the rail's "Review" (`src/ui/Wizard.tsx:853`), "Create piece"; at 390 px the rail scrolls sideways (`src/styles.css:4099-4101`, `src/styles.css:4333-4335`), so Review may need a swipe first (unverified) |
| Cabinet of three drawers | 9: tap "Cabinet (closed box)", "Use this" on the fourth card "no dividers · 3 drawers · no doors · no plinth" (probe), Next × 6, "Create piece" | 4: the same two taps, the rail's "Review", "Create piece"                                                                                                                                       |

After a card, Next walks through the steps the card already covered: `next()` goes to the following step by index
(`src/ui/Wizard.tsx:802`), while `use()` jumps to the next open step (`src/ui/Wizard.tsx:810`). The card used here is
inside the first four shown (`src/core/wizard/suggest.ts:11`); the probe found 51 valid cabinet cards on Type, the
default first (`tests/wizard.test.ts:259-262`).

### Share of the dialog the preview keeps

- **390 px.** The dialog is `calc(100vw - 16px)` wide (`src/styles.css:2861-2864`, `src/styles.css:3223-3225`) with
  16 px side padding. The body is one column and the preview comes after the fields and the cards, not sticky, its
  picture at most 160 px tall (`src/styles.css:4330-4345`, `src/ui/Wizard.tsx:998`; ADR-118 put the form first,
  `docs/adr-done/ADR-118-make-the-catalog-compact-on-a-phone-and-put-the-wizard-form.md:26`). On Type, seven radio
  rows of at least 44 px each (`src/styles.css:5970-6001`) plus the card grid sit above it, so the first screen shows
  none of the preview; on every other step it is reached only by scrolling past the step's fields. Share of the first
  screen: 0 % on Type (task analysis; other steps depend on the field count and were not measured).
- **1280 px.** The dialog is `min(1180px, 100vw - 32px)` wide (`src/styles.css:2881-2883`) with 20 px padding
  (`src/styles.css:1301-1302`, `src/styles.css:70`). The preview is a sticky 280 px column (`src/styles.css:4103-4108`,
  `src/styles.css:4121-4123`) with a picture drawn at 260 px and capped at 260 px tall (`src/ui/Wizard.tsx:473`,
  `src/styles.css:4132-4136`): 280 of 1140 px, about 25 % of the body width, always in view.

### Pain points

1. **The phone hides the result.** At 390 px the preview is below the form, static, at most 160 px tall
   (`src/styles.css:4339-4345`); the answer's effect is out of sight while the user answers, and the problems of
   other steps live in that same hidden panel (`src/ui/Wizard.tsx:1013-1015`).
2. **Too many screens for a default piece.** Cabinet and wardrobe walk 8 steps (`src/core/wizard/engine.ts:58`,
   `src/core/wizard/registry.ts:61`), Create sits only on Review (`src/ui/Wizard.tsx:1050-1061`), and the rail that
   could skip ahead scrolls sideways on a phone (`src/styles.css:4333-4335`).
3. **Next ignores what a card already answered.** `next()` steps by index (`src/ui/Wizard.tsx:802`); after a card
   covers Dividers, Contents, Doors and Base, Next still opens each of them.
4. **Problems are split across three places.** Field errors under fields (`src/ui/Wizard.tsx:908-918`), other-step
   problems capped at three in the preview panel (`src/ui/Wizard.tsx:1013-1015`), the full list only on Review
   (`src/ui/Wizard.tsx:988-993`).
5. **Review repeats the answers to reach one button.** Review lists every step's answers with Edit
   (`src/ui/Wizard.tsx:931-961`) before the only commit button; the user re-reads what they just set.
6. **Cards come before the size is known.** Type comes before Size (`src/core/wizard/engine.ts:58`), so Type cards are
   built with the type's default size (`src/core/wizard/suggest.ts:98-106`); a later size change can make a used card
   invalid, and the cards only appear once a type is chosen (`src/ui/Wizard.tsx:846`).
7. **Per-compartment contents are dropdowns.** One native select per compartment (`src/ui/Wizard.tsx:365-370`), up to
   8 compartments (`src/core/design.ts:578`), each a two-tap choice with no picture of which compartment is which.

## Concepts

Every concept keeps the engine as the only source of geometry and problems (ADR-004, ADR-008): answers go through
`resolve`, `visibleSteps`, `visibleFields`, `fieldOptions`, `fieldRange`, `check`, `createPiece`, `reopenAnswers`,
`editedSinceWizard`, `withType` and `nextOpenStep` (`src/core/wizard/engine.ts:43-323`), cards through `suggestions`
and `generatorAt` (`src/core/wizard/suggest.ts:28-29`, `src/core/wizard/suggest.ts:95-148`). The stored answer shape
(`src/core/wizard/engine.ts:264`) and the draft shape (`src/store/uiStore.ts:8-12`) stay as they are; no concept needs
a change to `src/core/types.ts`, the design document or Dexie. No concept adds a size, a hardware value or a physical
fact (ADR-010): every value still comes from the step library and the registry.

### B0: the current stepper

A rail of steps, one step per screen, cards under the fields, a preview beside (desktop) or below (phone), Back /
Use defaults / Next, Create on Review (inventory above). Reuses everything by definition. Risks: the pain points above.

### C1: one live form with a sticky preview

All visible steps of the chosen type render as sections of one scrolling form, in step order, each with its title and
info tip. The commit button ("Create piece" / "Add to project" / "Update piece") is in the footer from the first
moment a type is chosen, disabled with its visible reason while `check()` has errors. The preview is sticky: the
side column on desktop as today, a compact strip at the top of the body on a phone (picture, overall size, error and
warning counts). The rail becomes a jump index: tapping a step scrolls to its section; tones stay (done, error).
Checks and the parts summary become the last section. Reuses `FieldInput`, `Card`, `Suggestions`, `ProblemList` and
`PreviewPicture` unchanged (`src/ui/Wizard.tsx:226-587`), and the `Steps` control (`src/ui/controls.tsx:463-495`).
Risks: a long page for cabinet and wardrobe (5 sections plus Size); the sticky strip competes with the soft keyboard;
"done" no longer means "Next pressed", so rail tones need a new rule (touched or answered by a card).

### C2: preview first, tap a region to edit

A large front view fills the top of the dialog; each compartment, the doors and the base are tap targets that open
that step's fields in a panel below; non-spatial steps (Size, Back, Board, Name) are chips beside the picture. The
front view would reuse `PieceElevation` (`src/ui/Elevation.tsx:834`), drawn from the model, and the model's space
boxes (`src/core/modelTypes.ts:160-176`). Mapping a tapped space to a compartment index needs a new pure helper in
`src/core/wizard` (ordering leaves as `withLeaves` does in `src/core/wizard/steps.ts:453-460`), never hit-testing in
UI code. Risks: Bed, Table, Bench and Desk have no compartments, so most of their questions are chips anyway; up to
8 compartments (`src/core/design.ts:578`) across a 342 px wide picture can give targets under 44 px; the region
affordance is invisible on first run; the existing preview is an isometric picture (`src/core/snapshot.ts:1-4`), so
tap regions need the separate front view.

### C3: type, then a gallery of cards, then refine

After the type, the main surface is a two-column gallery of suggestion cards (bigger pictures, labels as today);
picking one opens a Refine panel with every field grouped by step and a live preview; "Suggest again" re-runs the
cards from the refined answers. The repo already uses this pattern in Fill a wall ("Show suggestions" → cards →
Refine → "Use this mix", `src/ui/WallFill.tsx:3`, `src/ui/WallFill.tsx:254-261`, `src/ui/WallFill.tsx:322`). Reuses
`suggestions` with its 64-candidate cap (`src/core/wizard/suggest.ts:10`), `Card` and `FieldInput`. Risks: a wanted
combination may not be among the cards (the axes are fixed per type, `src/core/wizard/registry.ts:10-53`); a bigger
gallery means more pictures and more `check()` builds per screen (`src/core/wizard/suggest.ts:112-122`).

### C4: one question at a time

Each visible field is one full-screen question with big options and auto-advance; a progress bar replaces the rail;
"Use defaults for the rest" ends early. Reuses `visibleSteps` and `visibleFields` flattened to a field list, and
`FieldInput` per field. Risks: a default cabinet asks 13 visible fields (Size 6, Dividers 1, Contents 1, Doors 2, Base
2, Back 1, from `src/core/wizard/steps.ts:330-348`, `src/core/wizard/steps.ts:379-410`,
`src/core/wizard/steps.ts:442-452`, `src/core/wizard/steps.ts:474-520`, `src/core/wizard/steps.ts:548-567`,
`src/core/wizard/steps.ts:590-601`), so the walk is longer than today; the compartment list does not fit one
question per screen.

### C5: Quick and Advanced

The dialog opens on Quick: type radios, the Size fields, one row of cards and the commit button on one screen with the
preview. "Advanced" opens the current stepper (B0) with those answers. Reuses B0 unchanged for Advanced and the same
engine calls for Quick. Risks: two layouts to keep in parity; Advanced keeps every B0 pain point; a user on Advanced
never sees Quick's preview placement.

## Scores

Weights from `ui-rework` step 5 (parity 25, task efficiency 20, model visibility 15, precision 15, accessibility 10,
discoverability 10, rendering cost 5). Scores are 1–5; the total is the weighted sum over 500, as a percentage.

| Criterion (weight)     | B0                                                                                     | C1                                                                    | C2                                                                       | C3                                                                         | C4                                                                   | C5                                                                     |
| ---------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Parity (25)            | 5: it is the inventory                                                                 | 4: every field re-hosted; Review rows and step focus change meaning   | 3: non-spatial steps fall back to chips; Bed/Table/Desk have no regions  | 4: all fields in Refine; later-step cards need a home                      | 4: every field asked; compartment lists awkward                      | 5: Advanced is B0                                                      |
| Task efficiency (20)   | 2: 8 / 9 taps linear, 3 / 4 with a sideways rail                                       | 4: 2 taps default (type, Create), 3 for three drawers; scrolling      | 4: 2 default, about 5 for three drawers (region, select, doors)          | 4: 3 / 3 (type, card, Create)                                              | 1: about 15 for a default cabinet                                    | 4: 2 / 3 on Quick                                                      |
| Model visibility (15)  | 2: 0 % of the first phone screen; 25 % on desktop                                      | 4: sticky strip on phone, column on desktop                           | 5: the picture is the interface                                          | 4: every card is a picture; Refine has the preview                         | 3: picture under each question                                       | 3: Quick shows it; Advanced is B0                                      |
| Precision (15)         | 4: typed mm, counters, no clamping (`src/ui/Wizard.tsx:89-92`)                         | 4: same inputs                                                        | 2: compartment targets can fall under 44 px                              | 3: cards are fixed values until Refine                                     | 4: same inputs                                                       | 4: same inputs                                                         |
| Accessibility (10)     | 4: radios with roving keys, field errors linked, heading focus (ADR-194)               | 4: one form with section headings; same controls                      | 2: SVG regions need a list twin for screen readers and keyboard          | 4: card buttons already named "Use this: {label}" (`src/ui/Wizard.tsx:531`) | 5: one question, linear, big targets                                 | 4: same controls as B0                                                 |
| Discoverability (10)   | 3: rail shows the steps; cards only after a type                                       | 4: everything visible by scrolling                                    | 2: tap regions invisible on first run                                    | 5: pictures first                                                          | 4: obvious next action                                               | 3: Advanced hides the steps                                            |
| Rendering cost (5)     | 4: one memoised picture, 4 card pictures, deferred cards (`src/ui/Wizard.tsx:552`)     | 3: all sections render at once                                        | 3: front view redrawn per change, plus hit mapping                       | 2: more and bigger cards, each a `check()` build                           | 5: one field at a time                                               | 4: as B0                                                               |
| **Total**              | **345 = 69 %**                                                                         | **395 = 79 %**                                                        | **315 = 63 %**                                                           | **385 = 77 %**                                                             | **340 = 68 %**                                                       | **400 = 80 %**                                                         |

Before the doubt rounds C5 leads C1 by 1 point, below the 10 % gate.

## Doubt log

### Round 1: is the leader better than B0 at all?

C5 improves only the Quick path. Anything past a card goes to Advanced, which is B0 with its hidden phone preview
(`src/styles.css:4339-4345`), its Next that ignores card answers (`src/ui/Wizard.tsx:802`) and Create on Review only.
C5's model visibility drops to 2 (Advanced is most of the dialog for any non-default piece): C5 = 385 = 77 %.

C1 and C3 attack the same pain points from two ends: C3's gallery is the fastest start, C1's single form is the
fastest refine. Merged as **C1′**: one live form whose first section is the type radios followed by the type's card
gallery (two columns on a phone, as `.wz-cards` already is, `src/styles.css:4346-4348`), then the step sections, a
sticky preview and the commit button always in the footer. C1′ makes Quick unnecessary: Quick is the top of the form.
Task efficiency rises to 5 (default cabinet 2 taps, three drawers 3 taps, against B0's 8 and 9 linear). C1′ =
100 + 100 + 60 + 60 + 40 + 40 + 15 = 415 = 83 %. C1 and C3 leave the table.

### Round 2: the soft keyboard covering the preview on a phone

A typed mm box opens the numeric keyboard (`inputMode="numeric"`, `src/ui/Wizard.tsx:101`). In C1′ the sticky strip
at the top and the sticky footer (`src/styles.css:4297-4304`) both stay while the keyboard takes part of the screen;
the dialog height is in `dvh` (`src/styles.css:1262`), and how each phone browser resizes it under the keyboard is
unverified. Answer: the strip folds to one line (size and problem counts) while a field in the form has focus, and
returns to the picture on blur, when the typed value commits (`src/ui/Wizard.tsx:106`). The fold must be tested in the
browser find-it at 360 and 390 px. C1′ keeps visibility 4 with that condition. C2 suffers most: its picture is the
interface and the keyboard covers it for every typed width; C2 visibility drops to 4: C2 = 300 = 60 %.

### Round 3: small-target precision and a single-tap alternative to every drag

No concept introduces a drag; every value is typed, counted with − / +, or chosen with one tap, so WCAG 2.2 SC 2.5.7
holds as long as that stays true. If a later slice adds dragging on the preview (for example, resizing compartment
widths), the typed widths field (`src/ui/Wizard.tsx:434-459`) must stay as its single-pointer alternative. For
precision, C1′ keeps the typed boxes with no clamping (`src/ui/Wizard.tsx:89-92`) and their range labels
(`src/ui/Wizard.tsx:274-277`). C2's tap regions remain its weak point: 8 compartments (`src/core/design.ts:578`) in a
picture about 342 px wide leave about 40 px per compartment before panel thickness, under the 44 px rule
(`src/styles.css:5970-6001`); a list twin is mandatory, so C2's precision and accessibility stay at 2.

### Round 4: screen reader, 44 px targets and first-run discoverability

A single form loses the per-step announcement B0 gets by focusing the heading (`src/ui/Wizard.tsx:728-730`). C1′
answer: each section is a labelled region with an `h3`, so heading navigation lists the steps; the jump index (the
`Steps` control, `src/ui/controls.tsx:475-493`, which already gets 44 px on touch, `src/styles.css:5992`) moves focus to
the section heading it jumps to, as `go()` does today. The preview's size line becomes a polite live region only for
committed values, so typing does not chatter. Targets: card buttons (`.btn.sm`), counters and segmented buttons are
44 px on touch already (`src/styles.css:5971-5974`, `src/styles.css:6049-6054`). First run: the gallery is the first
thing under the type, the sections below are visible by scrolling, and the commit button is visible from the start
with its reason when disabled, the pattern the 2026-11-15 audit asked for (F-04,
`docs/research/2026-11-15-ui-flow-audit.md:398`). No re-score.

### Round 5: cost on a mid-range phone, and Esc or Back closing with answers

Cost: C1′ renders every visible field at once (13 for a default cabinet, more with compartments) instead of one step.
`check()` is memoised by the resolved answers (`src/core/wizard/engine.ts:200-245`), typed boxes commit only on blur
or Enter (`src/ui/Wizard.tsx:106-109`), the preview picture is memoised on the model (`src/ui/Wizard.tsx:473`) and
cards are deferred (`src/ui/Wizard.tsx:552`), so a keystroke rebuilds nothing. The new cost is the gallery: each
generator evaluates up to 64 candidates with a full `check()` (`src/core/wizard/suggest.ts:10`,
`src/core/wizard/suggest.ts:112-122`). C1′ therefore computes later-step cards (Contents, Doors, Base generators,
`src/core/wizard/registry.ts:81-94`) only when their section's "Suggestions" disclosure is opened, never all at once.
Rendering cost stays 3; the cost on a real mid-range phone is unmeasured and is a check for slice 4.

Closing: Esc already goes through the owner's guard (`src/ui/Dialog.tsx:169-172`) and × asks before discarding a
reopened piece or keeps a new piece's draft (`src/ui/Wizard.tsx:611-634`). A history entry for the wizard, so that the
Android Back gesture asks instead of leaving, was not found in the repo (the card history in
`src/ui/shell/useCardHistory.ts:32` is for editor cards). C1′ keeps the guard unchanged by re-hosting it in the new
frame (slice 1); the draft keeps its shape, storing the first open section as `stepId` and the touched sections as
`done` (`src/store/uiStore.ts:8-12`). No re-score.

### Final scores

| Concept                                   | Parity | Efficiency | Visibility | Precision | A11y | Discover | Cost | Total          |
| ----------------------------------------- | ------ | ---------- | ---------- | --------- | ---- | -------- | ---- | -------------- |
| **C1′ live form with gallery and sticky preview** | 4      | 5          | 4          | 4         | 4    | 4        | 3    | **415 = 83 %** |
| C5 Quick and Advanced                     | 5      | 4          | 2          | 4         | 4    | 3        | 4    | 385 = 77 %     |
| B0 current stepper                        | 5      | 2          | 2          | 4         | 4    | 3        | 4    | 345 = 69 %     |
| C4 one question at a time                 | 4      | 1          | 3          | 4         | 5    | 4        | 5    | 340 = 68 %     |
| C2 preview first, tap regions             | 3      | 4          | 4          | 2         | 2    | 2        | 3    | 300 = 60 %     |

## Recommendation

- **Leader:** C1′, one live form: type radios, the type's card gallery, every step as a section, a sticky preview
  (strip on a phone, column on desktop) and the commit button always in the footer. 83 %.
- **Runner-up:** C5, Quick and Advanced. 77 %.
- **Margin:** 6 percentage points (7.8 % relative), below the 10 % gate in `ui-rework` step 7. The goal also fixes an
  unconditional stop here (`goals/wizard-rework.md`, overrides). **The user must pick the concept before any build.**
- The interactive prototype for the pick is not part of this file; it is still to be published as an Artifact and
  linked from the umbrella ADR's `Design:` line.

Slice plan for C1′, one branch and one pull request, each slice with its browser find-it
(`tools/wizard-rework/find-it.mjs`) and every earlier wizard script re-run:

1. **Flag and frame.** `src/store/useNewWizard.ts` with key `fb:newWizard`, a copy of `src/store/useCanvasEditor.ts:10-31`
   (`readLocal` / `writeLocal`, `createListeners`), off by default; a toggle in More beside the canvas editor's
   (`src/ui/shell/MoreMenu.tsx:324-335`); `WizardDialog` renders a new frame when the flag is on, and the frame re-hosts
   the old `Wizard` unchanged (close guard, draft, reopen, Add to project). Find-it prints `PASS flag-off`.
2. **One form.** Every visible step as a section with `FieldInput` unchanged; the rail as a jump index with tones;
   the commit button in the footer from the first type pick, with the existing guard (`src/ui/Wizard.tsx:812-843`);
   Checks and the parts summary as the last section.
3. **Sticky preview.** The phone strip (picture, size, problem counts) that folds while a field has focus; the
   desktop column as today; other-step problems in the strip's count, listed in Checks (never hidden, ADR-008).
4. **Card gallery.** Type cards right under the type radios; later-step cards behind a per-section "Suggestions"
   disclosure, computed only when opened; using a card keeps today's covered-steps rule
   (`src/ui/Wizard.tsx:804-811`). Cost check on a phone-width build.
5. **Parity of the edges.** Draft offer and draft save in the form (shape unchanged), reopen notice and "Update
   piece", "Add to project", focus to section headings, live-region size line; every row of _Parity_ ticked by the
   jsdom and browser find-it.

The default flip (new form on for everyone) is asked at the end, as the goal fixes (`ui-rework` step 5).

## Parity

How C1′ covers each inventory row. "Same" means the existing code is reused as it is.

- [ ] I1 Title and wide modal: same `Dialog` and titles (`src/ui/Wizard.tsx:636-642`).
- [ ] I2 Backdrop and Esc: same `backdropClose={false}` and guard (`src/ui/Dialog.tsx:169-172`).
- [ ] I3 Dirty check: same comparison with `resolve({})`.
- [ ] I4 Close guard: same `close()`, re-hosted in the new frame.
- [ ] I5 Draft: offered above the type radios; saved with `stepId` = first open section, `done` = touched sections.
- [ ] I6 Rail: the `Steps` control as a jump index; done = touched or covered by a card and no error; error tone kept.
- [ ] I7 Step focus: the jump moves focus to the section heading and scrolls to it.
- [ ] I8 Step info tips: on each section heading.
- [ ] I9 Reopen notice and edited warning: at the top of the form.
- [ ] I10 Type radios: same `RadioOptions` with roving keys.
- [ ] I11 Type change: same `withType`; sections below re-render for the new type.
- [ ] I12 Untouched type hint: hint until a section below is touched, as "left the step" today.
- [ ] I13–I17 Field kinds, typed boxes, ranges, help by value: same `FieldInput`.
- [ ] I18–I21 Compartments, doors per compartment, widths, dividers: same `FieldInput` cases inside their sections.
- [ ] I22–I23 Doors, base, back, frame, desk, bed: same fields in their sections.
- [ ] I24 Board choices: same `setWizardBoards` effect (`src/ui/Wizard.tsx:706-715`).
- [ ] I25 Field problems: same under the field; a section's other problems under its fields.
- [ ] I26–I27 Cards: same `Suggestions` and `Card`; Type cards open, later-step cards behind a disclosure.
- [ ] I28 Using a card: same answers rule; covered sections marked; the form scrolls to the next open section.
- [ ] I29 Preview: same `PreviewPicture` and texts; sticky strip on phone, column on desktop.
- [ ] I30 Other-step problems: counted in the strip, every one listed in Checks.
- [ ] I31 Review › Answers: replaced by the sections themselves; the Checks section keeps a one-line summary per step
      with a jump to it (the user sees every answer without a Review screen).
- [ ] I32 Parts summary: in the Checks section, same cut-list rows.
- [ ] I33 Checks: same `ProblemList` of every problem.
- [ ] I34 Back, Use defaults, Next: Back and Next go (no steps to walk); "Use defaults" moves to each section as a
      reset of that section's answers, same rule as `next(false)` (`src/ui/Wizard.tsx:795-798`); "Use {first type}"
      stays above the type radios while no type is chosen.
- [ ] I35 Commit button: same labels and disabled rule, in the footer from the first type pick, reason as visible text.
- [ ] I36 One tap, one piece: same in-flight guard.
- [ ] I37 Create: same `create()`.
- [ ] I38 Update a project piece: same `replaceDesign` path and refusal message.
- [ ] I39 Phone layout: one column with the sticky strip; footer one row (commit button), no horizontal scroll at 360
      and 390 px.
