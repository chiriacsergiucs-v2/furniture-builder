# UI design system — audit, direction, tokens, components, screens, rollout

Date 2026-10-22. Scope: `src/styles.css`, `src/ui/**`, `src/viewer/Viewer3D.tsx`. Every feature in the inventory at the
end is kept; nothing was removed. Core paths are unchanged in length (same clicks for new piece, edit a space, export).

Inputs that were not provided and the assumptions made:

| Input               | Assumption                                                                                                                                                                                                     |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Users and top tasks | Hobby cabinetmakers and small panel shops. Top tasks: start from a template → set size → fill/divide spaces → clear Checks → Parts CSV / Print; place several pieces in a project. (README, ADR-014, ADR-020.) |
| Brand assets        | The existing palette is the brand: graphite ink, cutting-mat green, tape-measure yellow, Barlow. Kept and systematised, not replaced.                                                                          |
| Pain points         | Taken from the audit below, not from user reports.                                                                                                                                                             |
| Platform            | Web PWA, phone → wide desktop (ADR-002, F18). No new dependencies.                                                                                                                                             |

## 1. Audit (before: commit b2c6f0f, screenshots at 360 / 390 / 1280 / 1600 px)

| #   | Issue                                                                                                                                     | Location                       | Impact                                                                           | Effort | Fix                                                                                                            |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | -------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------- |
| A1  | Save status (incl. "Not saved — storage unavailable") hidden on phones (`.save { display: none }`)                                        | top bar ≤ 760 px               | High: data-loss warning invisible on the device most likely to lack storage      | S      | Status dot always visible; text shown on phones only for the failed state                                      |
| A2  | Eight unrelated button styles (`.actions`, `.secondary`, `.split-actions`, `.mini`, `.link`, `.file-btn`, `.piece-banner`, `.update-bar`) | everywhere                     | Med: inconsistent affordance; hover inverted to solid black on secondary buttons | M      | One `.btn` with variants (primary, solid, outline, ghost, danger, link, icon, sm)                              |
| A3  | Text-only actions; "Saved" names the library but reads like a status                                                                      | top bar                        | Med: scanning, confusion with the "Saved on this device" status next to it       | S      | Icons + labels; "Library"; labels collapse to icons below 1320 px with `aria-label`                            |
| A4  | Inspector is a flat list of 10+ fields with no grouping (Contents / Doors / Handles / Divide run together)                                | space editor                   | High: hierarchy; users scroll to find "Divide"                                   | M      | Three titled sections: Contents, Doors and handles, Divide this space                                          |
| A5  | No map of the stages of a piece; no wizard primitive for coming flows (catalog N14, guided start)                                         | whole-piece editor             | Med                                                                              | M      | Steps rail (size → inside → build → boards → cut) with live status; same component carries a guided flow later |
| A6  | Long parts tables lose their header while scrolling                                                                                       | Parts, Hardware, Sheets        | Med                                                                              | S      | Sticky `thead` inside the tab panel                                                                            |
| A7  | Template chooser: 10 identical rows, no visual differentiation                                                                            | New, Add a piece               | Med: slow recognition                                                            | S      | Two-column grid with a glyph per template                                                                      |
| A8  | Dialogs have no footer; primary actions ("Add a material", "Import") sit at the end of a scrolling body                                   | Materials, Library             | Med                                                                              | S      | Header / body / sticky footer                                                                                  |
| A9  | Materials dialog: rows run together; four-column sheet fields clip "2800" at 560 px                                                       | Materials                      | Med                                                                              | S      | One card per material; sheet fields in two columns                                                             |
| A10 | Export menu cannot be closed with Escape or a click outside                                                                               | top bar                        | Med (keyboard access)                                                            | S      | Escape closes and returns focus; outside click closes                                                          |
| A11 | No dark theme; `color-scheme: light` only                                                                                                 | global                         | Med: workshop/evening use, OLED phones                                           | M      | Token set for dark, `prefers-color-scheme` + manual toggle, print forced light                                 |
| A12 | 3D canvas background and drawing colours hard-coded                                                                                       | Viewer3D, elevation, sheets    | Low (blocks A11)                                                                 | S      | Read `--stage-3d`; drawing colours as tokens; text on material fills fixed dark                                |
| A13 | Empty / loading states are bare sentences                                                                                                 | Hardware, Checks, Library, 3D  | Low                                                                              | S      | `.empty` with icon, `.loading` with spinner                                                                    |
| A14 | Disclosure sections use "+ / −", which reads as increment next to counters                                                                | Construction, Materials groups | Low                                                                              | S      | Chevron                                                                                                        |
| A15 | Diagnostics inline in the inspector are coloured bars without an icon                                                                     | space editor                   | Low                                                                              | S      | `.alert` with icon; same component in Output, Sheets, Library                                                  |
| A16 | Hint text 12.3 px                                                                                                                         | everywhere                     | Low (passes contrast)                                                            | S      | 13 px `--fs-xs`                                                                                                |
| A17 | Native `confirm()` for delete / remove / replace                                                                                          | Library, Project               | Low: inconsistent look, but accessible and modal                                 | —      | Done: the styled dialog replaced it (`src/store/confirmStore.ts`)                                              |

Quick wins: A1, A3, A6, A7, A8, A10, A13–A16. Structural: A2, A4, A5, A11/A12.

## 2. Direction: "workshop"

A tool, not a brochure. Ground is melamine white; controls sit on white sheets; ink is graphite; the one primary action
(Parts CSV) is tape-measure yellow like the dimension pills on the drawing, so the thing you read on the drawing and the
thing you take to the shop share a colour. Cutting-mat green marks selection and the current state. Numerals are
Barlow Semi Condensed, tabular, so columns of millimetres line up.

### Tokens (`src/styles.css`, section 1)

| Group    | Tokens                                                                                                                  | Light                                           | Dark                                                         |
| -------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------ |
| Surfaces | `--bg` `--surface` `--surface-2`                                                                                        | #eef0ee / #fff / #f6f7f6                        | #15181a / #1e2326 / #252b2e                                  |
| Ink      | `--ink` `--ink-2` (`--ink-3` decorative only)                                                                           | #22272a / #5a625e                               | #e8ebe9 / #a8b1ac                                            |
| Lines    | `--line` `--line-control` `--line-2`                                                                                    | #cdd3cf / #7f8883 / #e1e5e2                     | #343c3f / #6f7873 / #2a3134                                  |
| Primary  | `--primary` `--primary-hover` `--primary-soft` `--on-primary` `--link`                                                  | #2d5b4c … #dbe7e1, link #2d5b4c                 | #3a7260 … #24403a, link #8fc7b2                              |
| Accent   | `--accent` `--accent-hover` `--accent-soft` `--on-accent`                                                               | #f2c230 / #ebb81c / #fdf3cf / #3a2e00           | same, soft #3d3415                                           |
| Feedback | `--error` `--error-fill` `--error-soft`; `--warn` …; `--ok` …                                                           | #b3261e / #b3261e / #f8e1df; #9a5b00 …; #2d5b4c | text #ff9a90, fill unchanged, soft #3a1f1d; #f0b55a; #8fc7b2 |
| Top bar  | `--bar-bg` `--bar-ink` `--bar-ink-2` `--bar-line` `--bar-hover`                                                         | #22272a …                                       | #0f1213 …                                                    |
| Drawings | `--floor` `--el-back` `--stage-3d` `--sheet-bg` `--sheet-usable` `--on-material`                                        | #b9c0bb …                                       | #3a4347 … (text on material fills stays #22272a)             |
| Type     | `--font` Barlow, `--num` Barlow Semi Condensed; `--fs-xs/sm/md/lg/xl/2xl` = 13 / 14 / 15 / 17 / 20 / 24 px; `--lh` 1.45 |                                                 |                                                              |
| Space    | `--s-1…8` = 4 8 12 16 20 24 32                                                                                          |                                                 |                                                              |
| Shape    | `--r-sm` 4, `--r` 6, `--r-lg` 10, `--r-pill`                                                                            |                                                 |                                                              |
| Depth    | `--shadow-1/2/3` (card, menu, dialog); `--backdrop`                                                                     |                                                 |                                                              |
| Motion   | `--t-fast` 120 ms, `--t-base` 180 ms, ease-out; everything off under `prefers-reduced-motion`                           |                                                 |                                                              |
| Layout   | `--side` 360, `--out` 400, `--control-h` 38, `--control-h-sm` 30 (both 44 under `pointer: coarse`, ADR-114)             |                                                 |                                                              |

Contrast (computed, WCAG 2.2 AA ≥ 4.5:1 for text): ink-2 on surface-2 5.85, on bg 5.48; white on primary 7.74
(dark 5.59); white on warn fill 5.43; white on error fill 6.54; bar-ink-2 on bar 7.0; dark ink-2 on surface 7.21;
dark link 8.3; dark error 7.76; dark warn 8.66; on-accent on accent 7.98; error on error-soft 5.24; warn on warn-soft
4.63; dark error/warn on their soft fills 7.4. `--ink-3` is never used for text.

Dark mode rules: follows the system; the toggle in the title row stores a choice in `localStorage` (`fb:theme`, this
device only — ADR-002). `@media print` always uses the light set (dark overrides are wrapped in `@media screen`),
checked: body #fff / #000, panel stroke #22272a while the page is in dark mode. The 3D canvas reads `--stage-3d`.
Material swatches keep their real colours in both themes; text drawn on them is always dark.

Iconography: inline SVG, 24-unit grid, 1.75 stroke, round caps — the same construction as the brand mark. 59 icons in
`src/ui/icons.tsx` (actions, feedback, template glyphs). No icon font, no dependency.

## 3. Components and states (`src/styles.css` sections 3–6, `src/ui/controls.tsx`)

| Component                             | Class / export                                                                                                                           | States covered                                                                                                                                               |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Button                                | `.btn` + `primary` (one per screen: Parts CSV) / `solid` / `outline` / `ghost` / `danger` / `link` / `icon` / `sm` / `block` / `loading` | default, hover, active, focus-visible (2 px ring, accent on dark bar), disabled (50 %), loading (spinner, text hidden)                                       |
| Millimetre field                      | `MmField` → `.mm`                                                                                                                        | default, hover, focus-within ring, invalid (red border + message linked by `aria-describedby`), hint                                                         |
| Select / text input                   | `select`, `.input`, `.mat-name`                                                                                                          | default, hover, focus; custom chevron; dark variant                                                                                                          |
| Segmented (radio group)               | `Segmented` → `.segmented`                                                                                                               | on (primary fill), hover, focus-visible inside; `--control-h` tall (`.small`: `--control-h-sm`); labels never wrap                                           |
| Counter                               | `Counter` → `.counter`                                                                                                                   | hover, disabled at min/max, live `output`                                                                                                                    |
| Toggle                                | `Toggle` → `.toggle`                                                                                                                     | native checkbox, accent colour                                                                                                                               |
| Steps rail                            | `Steps`, `Step` → `.steps`                                                                                                               | per step: `done` (green number), tone `ok` / `warn` / `error`, `aria-current="step"`, `disabled`; wizard: jump index, commit button in `.wizard-footer`      |
| Section card                          | `Section` → `.section` + `.card-title`                                                                                                   | —                                                                                                                                                            |
| Collapsible group                     | `Group` (with `id`) → `.group`, `revealGroup(id)`                                                                                        | open / closed chevron; opened and scrolled to from the rail                                                                                                  |
| Row button (template, library, piece) | `.row-btn` with `.glyph` `.sub` `.chev`                                                                                                  | hover, `on` / `aria-pressed` / `aria-current` (primary border + soft fill)                                                                                   |
| Alert                                 | `.alert.error` / `.warning` / `.info` / `.ok`                                                                                            | icon + text; used inline, in tabs, in lists                                                                                                                  |
| Badge                                 | `.badge.error` / `.warning` / `.neutral`                                                                                                 | —                                                                                                                                                            |
| Tabs                                  | `.tabs`                                                                                                                                  | on (primary underline), hover, focus-visible; `--control-h` tall; the six result tabs fit one row at 390 px ("Shopping")                                     |
| Status                                | `.status.saving` / `.saved` / `.failed`                                                                                                  | dot (pulse while saving), text, failed always visible                                                                                                        |
| Empty / loading                       | `.empty` (+ `.ok`, `.center`), `.loading`                                                                                                | icon or spinner                                                                                                                                              |
| Table                                 | `table.cut`                                                                                                                              | sticky head (desktop), row hover / `on` (accent-soft), focus ring                                                                                            |
| Menu                                  | `.menu` (details)                                                                                                                        | open, hover, Escape, outside click                                                                                                                           |
| Dialog                                | `Dialog` with `footer` → `.dialog`, `.dialog-body`, `.dialog-footer`                                                                     | open animation (not under reduced motion), backdrop, Escape, close button                                                                                    |
| Toast                                 | `.toast`                                                                                                                                 | update prompt                                                                                                                                                |

**Control rule (ADR-114, 2026-10-27).** One height: `--control-h` (38 px with a mouse, 44 under `pointer: coarse`) for
buttons, fields, segmented controls, steppers and tabs; `--control-h-sm` (30 px, 44 with touch) only in toolbars and
tables (`.btn.sm` takes it there and `--control-h` elsewhere). Labels never wrap: `white-space: nowrap` and an
ellipsis, with the full text in `title` when cut (`src/ui/cutTitle.ts`). Button rows (`.split-actions`,
`.arrange-actions`, `.out-actions`, `.run-ask-actions`, `.btn-row`) are a 2-column equal grid; a single action fills
its row. Icon buttons are square with an `aria-label`. A two-line button (`.btn.stack`) carries a name and a `.sub`
line. Acceptance: `tools/control-rule/find-it.mjs`.

## 4. Screens, before → after (screenshots in the session log; same paths at 360 / 390 / 1280 / 1600 px, light and dark)

**Top bar.** Before: name, text status, nine text buttons wrapping into two rows on phones; "Saved" ambiguous. After:
name + status dot (A1), undo/redo as icon buttons, New / Library / Materials with icons, Export menu with icons and
sub-labels, Print, Parts CSV (the only yellow), theme toggle on the title row. Labels collapse to icons under 1320 px
(A3). Phone: this layout was replaced by the shell below (ADR-078, ADR-241): a one-row app bar and a bottom nav, with
no separate row for the modes.

**Whole-piece inspector.** Before: title, three sizes, link, segmented, then groups with + / −. After: the steps rail
on top (A5) — _1 Size 800×900×450 · 2 Inside 4 drawers · 3 Build Overlay · 4 Boards PAL 18 white · 5 Cut Ready_ — each
jumps to its section or tab; "Inside" turns amber when the interior is empty, "Cut" red with the number of problems.
Groups use chevrons (A14) and have ids so the rail can open them.

**Space editor.** Before: a flat list. After: three sections — Contents, Doors and handles (with a hint when there are
no fronts yet), Divide this space (A4); diagnostics as alerts with icons (A15); breadcrumb kept.

**Output.** Parts tab shows the part count; sticky headers (A6); blocked state as an alert; Checks empty state with a
tick; each check row has an icon (same colours as before, nothing softened — ADR-008).

**New / Add a piece.** Project card on top, then a two-column grid of templates with glyphs (A7); footer carries the
"already saved" note. Library: rows with glyphs, Duplicate / Delete as small icon-labelled buttons, Import in the footer
(A8). Materials: one card per board, sheet fields in two columns, Add in the footer (A9).

**Project panel.** Pieces as row buttons with chevrons; the selected piece in a titled card with "Edit this piece" as
the solid action.

**Drawings.** Unchanged geometry (ADR-004 / 0014); colours via tokens so they follow the theme (A12). Print sheet
unchanged.

**Render (ADR-067, ADR-068, 2026-10-24).** The 3D toolbar has a **Render** button (camera icon) that opens _Render a
picture_: size segmented, hint, a `.status.saving` progress line, the picture in `.render-frame`, Start / Cancel /
Render again / **Save PNG** in the footer, and an error alert when WebGL 2 is missing. The realistic look is used for
renders only: the selection there is the green tint (no outline). The 3D view has no Look switch. Materials has
**Finish** (_Matte · Satin · Gloss_) under _Has grain_.

**Shell and editor modes (ADR-078, ADR-079, 2026-10-24).** These replace the top bar and the phone action bar
described above. Audit and wireframes are in `docs/research/2026-10-24-ui-redesign-audit.md`.

- _Places._ **Projects** (the bare address and `#projects`: Home and the Library dialog merged, with Import a
  file and Clean up unused pictures), **Catalog** and **Editor**. They are tabs in the top bar (`nav.places`) on
  wider screens and a fixed one-row bottom nav at ≤ 760 px.
- _App bar, one row._ It shows the path to what is open: the name; `‹ Project › piece` for a piece in a project;
  or the variant plus **Save to template** / **Cancel** for a template variant. The template's family name is
  hidden on phones. It also holds the status dot, Undo, Redo and ⋯ **More**; Settings, Material, the theme and the
  account items are in More (N490).
  On a phone the bar wraps to a second row only while a project piece or a template variant is open: the path takes
  the full width under the tools (`src/styles.css`, `src/ui/shell/AppBar.tsx`).
- _⋯ More._ New…, **Files** (Design or Project file, Front view drawing, Fusion 360 script, Import a file).
  Catalog template import/export sits in its own _Template files_ menu. The banners are gone.
- _Modes._ A segmented control in the bar: **Compose · Cut List** (ADR-080, ADR-297; remembered per device in
  `fb:mode`, an old `configure` opens Compose). Cut List carries the Checks count. On a phone the control is not
  shown; the bottom nav's Editor and Cut List places switch the mode instead (ADR-241).
  - Compose: the space or piece editor.
  - Cut List: 3D plus the outputs.
- _Settings (ADR-080)._ ⋯ More › **Settings**, and _Settings for <name>_ on each Projects and Single
  pieces row, open the **Settings** dialog (full screen on phones): what was Configure — the whole-piece editor
  with the steps rail, _Boards, sheets and saw cut_ and Fasteners; for a project: run parts, saw cut and save as a
  template. Changes apply at once. From the list, the row becomes the one open now.
- _View captions (ADR-080)._ The plan's and the front view's captions, and the plan's Snap line, sit behind an
  info button at the view's top-right (_About the plan_, _About the front view_): hover or focus with a mouse,
  tap on touch; outside tap or Esc closes. While dragging, the live snap note shows over the plan.
- _Piece list (ADR-094)._ In a project's Compose, **Add a piece** opens the piece list (closed by default; its
  search, Room/Type grouping and pictures are Start from's): a side panel left of the plan on a desktop, a bottom
  sheet on a phone. Press and drag an item onto the plan (a phone: hold it 300 ms; the sheet folds away); its
  dashed outline follows the pointer, snapped as a dragged piece, with "From left … · From back …". Release on
  the plan adds it (one undo step); release elsewhere or Esc adds nothing. A tap on an item keeps "Tap the plan to
  place" and closes the list. × or Esc closes it.
- _View switch (ADR-081, ADR-144, N501)._ One view container in Compose and Cut List: `.segmented.small` _View_ in
  the stage tools reads **Front · 3D** (**Plan · 3D** in a project) at every width. The editor opens on 3D, on the
  drawing without WebGL, where 3D is disabled (_3D preview is not available in this browser_). There is no Both view.
- _Side drawn (ADR-294)._ On a single piece open on both sides, while the drawing shows, the stage tools add a
  **Front · Rear** switch (radio group _Side drawn_). **Rear** draws the piece as seen from behind: left and right are
  swapped, rear panels solid and front panels dashed.
  On a phone **Fronts**, **Select**, **Move** and **Turn 90°** stay in sight and every other view tool sits behind
  **Options** (`inOptions`), **Room** and **Clearances** of the 3D view included. The plan's Fronts and Select are
  checkboxes drawn as pressed buttons, like Fronts in the other views.
- _Turn the view._ A ⟳ button in the 3D view's lower right corner unfolds turn, tilt and zoom buttons, the tap and
  keyboard way to what a drag does. The viewer still only selects.
- _Desktop._ The left panel shows Compose. Build is always the right column. The centre shows the chosen view.
- _Phone._
  - Compose: the drawing fills the screen, with a bottom sheet over the nav. Its peek row reads _Selected: …_ or
    _Tap a space to edit it_; the sheet steps aside while placing or drawing. A piece chosen in a project opens
    the sheet, and so does a space of a single piece: choosing either opens the sheet from peek to half (user
    2026-11-14; `src/ui/shell/EditorWork.tsx`, replaces the 2026-10-26 rule that a space did not). A peek-row action such
    as Duplicate asks to keep it closed once (`takeKeepSheetClosed`). The sheet has three stops: the 56 px peek row, half
    (60 % of the window height, ADR-314) and full (down from the bar to the bottom nav), set by the handle on the peek row
    (drag to the nearest stop, tap toggles peek and half, arrow keys, Home and End step through them;
    `src/ui/SheetHandle.tsx`). At half the sheet takes at most 60 dvh (`.work.mode-compose.sheet-open .side` in
    `src/styles.css`), and the quick-counts card hides (the editor has the same
    counters).
  - Both modes (ADR-144): the View switch, **Doors and fronts** and an **Options** menu in one row (Exploded 3D,
    Reset view, Room, Clearances; on the plan, Snap, Move alone and Clearances), Fronts and Select on the plan.
- _Touch and type (N82)._ Under `pointer: coarse` every control is at least 44 × 44 px (buttons, segmented,
  tabs, counters, fields, menu rows, summaries, breadcrumbs); the low view row keeps its look and takes the tap
  height outside it, and the quick-count − + are 24 px high (user 2026-12-23). A mouse keeps `--control-h` 38.
  Control boundaries use `--line-control` (at least 3:1). Drawing labels are at least 11 px. No HTML text is set
  below `--fs-xs` (13 px): badges, chips, tags, step meta and the quick-counts card use it. The result tabs
  wrap to a second row rather than scroll, so Checks is always in sight.
- _Follow-up (N87, user 2026-10-26)._
  - _Yellow:_ one yellow action per screen: Create a new project (Projects), New piece (Catalog), Next / Done in
    dialogs, Download CSV (editor). Catalog variant cards have a green **Open**; the current place tab is green.
  - _Quick counts on a phone_ (G-058): the card docked under the 3D view (G-070) has a **Quick counts** button
    that folds it to one row; open by default, the choice kept on this device (`fb:counts3d`). Wide screens
    show no fold button.
  - _Brand:_ the bar has no mark and no app name; **Projects** is the way home (N404).
  - _Projects:_ **Clean up unused pictures** moved to ⋯ More › Files. Row buttons stay on the row's line; a
    small phone drops the row glyph.
  - _Catalog:_ the sticky filter row takes the page colour; on a phone the safety choice, **Save this piece as
    a template** and **Template files** fold under **Catalog actions**, with **New piece**, at every width; variant kinds read **Interior
    only** / **New construction**; a room lists its own families first; Start from says **N ready items**.
  - _Wizard:_ **Type** comes before **Size**.
  - _Settings:_ on a phone the steps rail runs in rows of three.
  - _Results:_ the Parts summary says **Edge bands are not named yet.** once when no board names one; on a
    phone the Hardware item column takes the room. An empty project says **Add pieces under Compose to see
    them in 3D.** and Checks says **Nothing to check yet.**
  - _Drawing:_ space labels have a wider halo so a door's dashed line does not run through the words.
  - _3D:_ the viewer mounts only while the editor is the page shown (ADR-014).
- _Output actions._ **Download CSV** (the one primary button) and **Print** sit on top of the Parts tab, and
  are still disabled while there are errors (ADR-008).
- _Gaps page (ADR-101)._ ⋯ More › **Gaps** opens `#gaps`: heading **Gaps**, a hint
  saying the ledger is the one built into this version of the app, **Back to the editor**, status tiles (Open,
  Acknowledged, Moved to an ADR, Done, Marked by you), a search box, status filter chips (Open on by default) and
  **Copy decisions (N)**, the page's one yellow button. Each gap is a card that expands to every ledger field, with
  **Acknowledge** and **Make ADR** (pressed state, tap again to clear) and **Your note** for Open and ADR gaps.
  Copy decisions shows the text in **Decisions to paste to Claude** and copies it when the browser allows. At
  ≤ 520 px the field list stacks label over value.
  ADR-187 adds three rating filter groups under the toolbar, **Work**, **Impact** and **Necessity**, each with the
  five chips **Low, Low-medium, Medium, Medium-high, High (N)** (multi-select; none pressed shows all; counts follow
  the status filter and search) and **Clear filters**. Each gap card shows **Issue:** and **Fix:** lines under its
  title and small chips **Work: L**, **Impact: L**, **Necessity: L**; a conflict shows as a warning chip
  **Conflicts: ADR-NNN: why**.
- _Material sheet (ADR-163)._ A **Material** icon button sits in the header bar tools next to Settings on the
  editor page (a piece, a project, Cut List). It opens the **Material** dialog (phone: full-width sheet):
  **Apply to** as a radio row **Part · Item · Group · Whole project** (Group and Whole project only in a project;
  Group disabled with its reason when the piece is in no run and fewer than two are selected), then **Parts** as
  checkable chips (**Fronts, Carcass, Top, Bottom, Sides, Shelves, Dividers, Back, Drawer boxes, Drawer bottoms,
  Worktop**, only the ones the reached pieces have) or, for Part, a **Part** select naming each part with its
  board ("Left side — PAL 18 white, 18 mm"), **Board** (the project's boards then the decor list, "name,
  thickness mm", no maker or type suffix), the yellow **Apply material**, a status line ("Applied to 2 items") and
  **Suggest a style** in a project. The Finish group, Project settings' board selects and Settings' Materials,
  Part boards and drawer board selects are gone.
- _Board choices (ADR-164)._ Every board select (Material, the New-piece wizard's **Board**, a panel set's
  **Board**) lists the project's boards (or the piece's), then the decor list as "maker code name, thickness mm (your
  list)"; the built-in boards only when there is nothing else. The wizard's Board starts on the project's carcass
  board and its help says every part takes it.
- _New-piece wizard (ADR-310, ADR-191, ADR-194)._ One live form (`src/ui/WizardForm.tsx`): the type radios and cards,
  then every visible step as a section, **Checks** last, a jump index over them, and a preview that stays in view (a
  strip on a phone, a side column on a desktop). Before a type is chosen only the type and **Checks** show, with a
  **Use <first type>** button; the missing type is a hint, not an error. Every other section has **Use defaults**.
  Problems sit under their field or in their section, and **Checks** lists them all, then **Answers** (one row per
  step with **Edit**) and the parts summary. The commit button is in the footer from the start, disabled while there
  are errors. A backdrop click never closes the wizard. × and Esc ask before closing a changed form: a new piece's
  answers stay as a draft for the session; a reopened piece asks **Discard the answers?**.
- _Common top and bottom (ADR-165)._ With two or more pieces selected, the selected-pieces card shows a group
  **Common top, bottom and sides** (ADR-190 renamed it from "Common top and bottom") with the toggles **Common top** and **Common bottom** (each with an info tip). A toggle
  that cannot be switched on is disabled with its reason below it ("Wardrobe is not the same height or floor
  level."). The Parts list shows **Common top** / **Common bottom** as one row of its own.
- _Material: run parts and bands (ADR-188)._ In a project the Parts chips add **Run worktop, Fillers and covers, Run
  plinth, Trims** when a reached item has them; the Part select lists the item's run parts ("Run: Worktop — board").
  Under Board, **Edge band**: Keep the board's band · the project's bands · seller bands for the board · **Your own
  band…** (Band type, Band thickness (mm), Band width, Band code).
- _Common top across gaps, corners, desks (ADR-189)._ The same **Common top / Common bottom** toggles now take a
  corner unit or a desk and pieces in line with a gap; a bridged gap gives the warning "The common top spans a 600 mm
  gap with nothing under it."; a shaped common top shows "cut to template" in the Parts list.
- _Shared sides (ADR-190)._ The same group has a third toggle **Shared sides** (info tip; disabled with its reason).
  On, the Parts list counts one side less per joint; fronts meet over the middle of the shared side.

- _Assistant (ADR-239, ADR-240)._ With a backend in the build, ⋯ More › **Assistant** (_ask for a change in your own
  words_) opens the **Assistant** dialog: the switch **Use the assistant on this device** (off: _The assistant is off.
  Nothing is sent anywhere._), then once the consent (_Before you start_, **Accept and start** / **No, turn it off**),
  then the chat: lines _You:_ / _Assistant:_, _Thinking…_ while waiting, **Your request** with **Send**, and the
  **Proposed change** card: the summary, one line per change (`path before → after`), new problems as error or warning
  alerts, **Apply** and **Discard**. Signed out it says _Sign in to use the assistant._
- _Phone sheet and size fields (user 2026-11-09, sheet part replaced 2026-11-14)._ Choosing a piece or a space opens
  the Compose sheet to half, not only the peek row (`src/ui/shell/EditorWork.tsx`); the 2026-11-09 peek-only rule is gone. A further
  tap drills one level deeper; in a project the peek row names the level reached, _Selected: Wardrobe › Hanging_.
  Three size fields with a binding button (ƒ) give the number the
  whole first column (1200 was cut to "120").

- _Phone editor (ADR-241)._ With a piece or project open, a phone's bottom nav reads **Projects · Catalog · Editor ·
  Cut list**; Cut list shows the results (Checks first when there are errors, else Parts) with a red or amber count,
  headed by the running estimate; the Compose · Cut List control is not shown on phones. In a project, **Edit this
  piece** (card button, peek pencil) keeps the project open, opens the sheet full and shows **Inside this piece**; the
  piece editor screen is **More actions › Open in the piece editor**.

- _Settings and Material in the sheet (ADR-247)._ On a phone in the editor, Settings, Size, boards and construction and
  Material open inside the Compose sheet at its full stop, in place of the sheet's body; × Close or Esc closes them
  and the sheet returns to half height. Desktop and the Projects page keep the modal.

## Android app

The Android build (ADR-322) has its own touch layer over these screens: see
[android/navigation-and-editing.md](android/navigation-and-editing.md).

## 5. Rollout

Shipped as one slice on `ccr-38ebfeec-gnv63w` because the tokens, components and screens share one stylesheet; each
phase below is still separable by file if a revert is needed:

1. Tokens + base (`styles.css` §1–2, `src/store/useTheme.ts`, `src/main.tsx`) — no markup changes required; old class names were
   kept where cheap (`.link`, `.danger-link`, `.hint`, `.group`, `.mm`, `.segmented`, `.counter`, `.tabs`, `.dialog`).
2. Components (§3–6, `controls.tsx`, `icons.tsx`, `Templates.tsx`).
3. Screens (`App.tsx`, `shell/*`, `Inspector.tsx`, `Dialogs.tsx`, `Output.tsx`, `Project.tsx`, `Sheets.tsx` in `src/ui`;
   `Viewer3D.tsx` in `src/viewer`).

Verification run: `pnpm lint && pnpm typecheck && pnpm test && pnpm build` (94 tests). Scripted Chromium at
360 / 390 / 1280 / 1600 px in light and dark: 47 screens each, no page errors, no horizontal page scroll; print emulation
in dark mode renders the light print sheet. Not run: a real phone, a screen reader, the deployed site.

### Open questions (your decision)

- A17 (done): the styled dialog replaced native `confirm()` (`src/store/confirmStore.ts`).
- Keep the theme toggle in the title row, or move it to a settings menu once one exists (catalog N14 may add one).
- The steps rail is a section map today. Should the New dialog become a guided flow (size → inside → boards) for
  first-time users? It would add steps to the frequent path, so it is not done without approval.
- Phone top bar still takes three rows; a bottom action bar would free space but changes the layout users know.

## Feature inventory (every original feature accounted for)

| Feature                                                                                                      | Status                                                    |
| ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| Name field, autosave status                                                                                  | kept; name in the app bar path (ADR-078)                  |
| Undo / Redo (buttons + shortcuts)                                                                            | kept (icon buttons, same titles)                          |
| New, Saved (library), Materials, Parts CSV, Print, Export menu (SVG, Fusion, design / project file)          | kept; ⋯ › New / Files, Projects page, Settings, Parts tab |
| Front / Plan / 3D / Both switch, Doors and fronts, Exploded 3D, Reset view                                   | kept                                                      |
| Elevation: tap spaces, breadcrumb, selection, dimensions                                                     | kept                                                      |
| Inspector: all fields for cabinet, corner, desk, space, split, drawer heights, handles, runner settings      | kept, regrouped                                           |
| Output tabs: Parts, Sheets, Hardware, Checks; row ↔ 3D highlight; CSV blocked by errors                      | kept                                                      |
| Projects: list, add, edit, update from saved, quantity, turn, position, gap, remove, kerf; plan + room front | kept                                                      |
| Library: open, duplicate, delete, import                                                                     | kept                                                      |
| Materials: colour, name, thickness, grain, sheet, trim, stock, add; kerf                                     | kept                                                      |
| Print sheet, update toast, no-WebGL message                                                                  | kept                                                      |
| New: theme toggle (light / dark, device-local)                                                               | added                                                     |
