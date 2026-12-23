# Design review, accessibility half (2026-12-23)

Standard: WCAG 2.2 AA, plus the project's own rules where named (`CLAUDE.md`, `docs/ui-design.md`). Measured with
Playwright (Chromium) on the production preview at `http://localhost:4173/furniture-builder/`, at 390x844 (touch) and
1280x800, light and dark, with a 320 px reflow pass. The preview build was not rebuilt, and other work had uncommitted
changes in the tree, so line numbers are from the working tree and the measurements are from the running build.

## Findings

| ID | Severity | Place (screen, text, width) | File:line | Expected / actual | Evidence | Proposed fix | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A1 | High | Editor, Cut list: quick-count card **V. dividers / H. dividers** − and +, 390 and 320 | `src/styles.css:6216` | 2.5.8: target at least 24x24, or 24 px spacing. Actual: too small, rows too close. | Buttons 29x18; the + buttons fail the spacing circle. | Keep the 11 px text and give the buttons a 24 px high hit area. The 18 px height was a user request (N121, comment at `src/styles.css:6214`), so confirm the change. | fixed: − + are 29x24 at 390 and 360 (user decision 2026-12-23, replaces the 18 px of N121) |
| A2 | Medium | Project, piece selected: group row **Sizing · Contents · Position · Piece · Material · Construction** (wraps to two rows), 1280 | `src/styles.css:727`, `src/styles.css:8341` | 2.5.8 / actual: stacked targets under 24 px high. | Buttons 20 px high; five of six fail the spacing circle. One-row cases (20 px) pass by spacing. | `min-height: 24px` on `.segmented.small button`, or a row gap. | fixed: group buttons are 24 px high at 1280 |
| A3 | Medium | Cut list, Sheets: narrow parts on **Sheet 1** (Drawer side, Drawer back, Plinth), 390 and 1280 | `src/ui/Sheets.tsx:507` | 2.5.8 / actual: thin parts crowd each other. The to-scale "essential" exception may apply; judgement needed. | 14x64, 64x14, 72x14 (390); 16x73, 73x16 (1280); spacing circle fails. | Add invisible hit padding, or a part list beside the sheet that does the same pick. | fixed: a sheet with thin parts has a "Pick a part on sheet N" list (358x44 at 390) that picks the same part; the drawing stays to scale |
| A4 | Medium | All editor forms: size steppers and **2D/3D** control borders, light and dark, both widths | `src/styles.css:16`, `:123`, `:610` | 1.4.11: control boundary at least 3:1. Actual: faint. | `.mm` and `.segmented` border against surface: 1.52:1 light, 1.41:1 dark. | Use a `--line` of at least 3:1 for control borders; keep `--line-2` for hairlines. | fixed: fields, steppers and switches use --line-control (#7f8883 light, #6f7873 dark; computed at least 3:1 on the surfaces) |
| A5 | Medium | Information page section rows (**Projects 25**, **Construction 38**); Assembly and Shopping buttons, keyboard, 390 | `src/styles.css:5080` | 2.4.11: the focused control is not entirely hidden. Actual: it sits under the fixed bottom nav. | **Projects 25** focused at y 800–844 while the nav starts at y 784. **Construction 38** was 83 % covered. | `scroll-padding-bottom` of the nav height on the root scroller at 760 px and below. | fixed: scroll-padding-bottom 68 px at 390; after 25 Tabs on Information the focused control ends at y 690, nav starts at y 784 |
| A6 | Medium | **⋯ More › Appearance**, close with Esc, both widths | `src/ui/shell/MoreMenu.tsx:435`, `:452` | 2.4.3: focus returns to **More**. Actual: it goes to `body`. | `document.activeElement` is `BODY` after Esc, at both widths and themes. | `run` already focuses **More**; the dialog is unmounted while open (`appearance && …`), so keep it mounted and pass `open={appearance}`, letting `dialog.close()` restore focus. | fixed: after Esc in Appearance the focus is on the More summary, 390 and 1280 |
| A7 | Medium | Editor, **3D** view, both widths | `src/viewer/ViewerScene.tsx:1247` | 2.1.1 and 2.5.7: turning the view works by keyboard and by single taps. Actual: drag only. | Canvas `tabindex=-1`; no turn or zoom control found; **Reset view** is the only button. The single-piece toolbar "3D view tools" has no items. | Add turn and zoom buttons (they also serve keyboard users). | fixed: a ⟳ "Turn the view" button unfolds turn, tilt and zoom buttons (44x44 at 390, 38x38 at 1280) |
| A8 | Medium | Project plan: **Back wall**, dimension numbers; piece drawing, 390 and 1280 | `src/ui/RoomDrawings.tsx:335`, `:511`, `src/ui/Elevation.tsx:55` | Project rule: no text below 13 px; the plan's own floor is 11 px (`src/ui/labelFloor.ts`). Actual: much smaller. | On screen at 390: **Back wall** 3.8 px, dimensions 4.1–7.5 px, front view 8 px. At 1280: 6.1–10.6 px. | Apply `labelFloorMm` to every plan text, and raise `MIN_LABEL_PX`. | fixed: plan text at least 11 px (was 3.8), front view 11 px (was 8) |
| A9 | Low | **New single piece**, **Open from code**, **Copy code** dialogs, both widths | `src/ui/Dialogs.tsx:131`, `src/ui/controls.tsx:524` | Opening a dialog shows its content. Actual: first focus is the info button, its tip covers the first choice, and Esc must be pressed twice. | New: one Esc leaves the dialog open, the second closes it. The tip covers **New piece, step by step** at 390. | Autofocus the dialog or the close button. | fixed: New piece and Open a code start on Close; one Esc closes |
| A10 | Low | Cut list, Sheets drawing, both widths | `src/ui/Sheets.tsx:474` | 4.1.2: `role="img"` makes its children presentational, yet it holds 15 buttons. | Chromium still exposes them as buttons (accessibility tree); other browsers and screen readers: unverified. | `role="group"`, as the front view uses. | fixed: sheet drawings are role="group" |
| A11 | Low | Editor (piece and project), both widths | `src/ui/shell/EditorWork.tsx:1` | 1.3.1 (best practice): one `h1` per screen. Actual: none. | Headings: only `h2 Compose` at 1280; none on the phone's first view. | A visually hidden `h1` with the piece or project name. | fixed: one screen-reader h1 with the project or piece name |
| A12 | Low | **#catalog**, **#optimizer**, **#info**, **#gaps**, both widths | `index.html:12` | 2.4.2: the title describes the page. Actual: the same on all. | `document.title` is "Furniture Builder" on all five addresses. | Set the title per place. | fixed: titles are "Projects", "Catalog", "Cut list optimizer", "Information and guides", "Gaps" or the open name, then "· Furniture Builder" |
| A13 | Low | Phone, **Front / 3D / Fronts**; catalog and item search; Gaps filter chips, 390 | `src/styles.css:727` | Project rule: 44x44 under a coarse pointer (ADR-114). AA 24 px is met. | Front 60x32, 3D 44x32, Fronts 67x32, search fields 42 high, Gaps chips 32 high, Appearance ±5 % 44x28. | Make the small segmented button fill the 44 px control. | fixed: view row keeps its 32 px look and takes taps above and below (hit test true), search 44, Gaps chips 44, Appearance ± 44x44 |
| A14 | Low | Front view, focused space, both widths | `src/styles.css:1591` | 2.4.7 is met; the indicator is hard to see (2.4.13 is AAA). | A 2 px primary stroke that lies on the dark panel edges. | A thicker or inset ring with a light halo. | fixed: focus ring 4 px with a light halo |

## Checked, no finding

- Text contrast (computed, HTML text; SVG and disabled text excluded): no failure on the screens measured, light and dark.
- Accessible names: no unnamed focusable control found.
- No horizontal page scroll at 320, 390, 640 (200 % of 1280 by viewport) or 1280 px on the screens measured. The WCAG
  text-spacing override on the piece editor cut nothing off.
- Dialogs measured have names, take focus, and close with Esc; focus returns to the opener except in A6.
- Result and catalog tabs work with arrow keys. A project plan piece moves with the arrow keys.
- The **Import a file** button shows a focus ring on its label.
- No duplicate ids; `main` landmark present.

## Not reached

- Signed-in or backend features: Assistant, Account, share links.
- 3D model import and mesh editor, plan and wall pictures (straighten, trace), room walls after **Add the room**,
  **Draw the room** and **Type the walls**, TV walls, room openings.
- Result steps of **Fill a wall**, **Fill the room** and **Room preset**; later steps of the new-piece form.
- Variables, History, Recently deleted, template revision, replace, compatibility rules, Fasteners, Move mode in 3D.
- Print output, the update toast, the Russian interface, the optimizer with a result.
- A real screen reader, a real phone, Firefox and Safari.
