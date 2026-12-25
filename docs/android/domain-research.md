# Android domain research: phone apps for furniture, CAD and canvas editing

Date: 2026-12-25. Purpose: decide how the Android app should show, select, move and size things on a phone. All sources
were accessed on **2026-12-25**. This file does not repeat `docs/research/diy-configurator-approaches.md` (product
model, catalogue) or `docs/research/2026-12-06-editor-ux/` (why the phone editor changed).

## 1. How far to trust this

- **Nothing here was observed hands-on.** No app was installed and no phone was used. "Documented" means that a vendor,
  a standard or a store page says so. "User report" means one person's review or forum post.
- Evidence codes: **[F]** the page itself was fetched and read; **[S]** the page refused the fetch (HTTP 403) or was
  not opened, so only a search summary of it was read; **[I]** inference by the author; **[R]** read in this repo.
- The Google Play pages show only three reviews each, chosen by Google. They show that a complaint exists, not how
  common it is. No statistics on complaints were found.
- Pages that refused the fetch: Autodesk's AutoCAD Mobile tutorial, Shapr3D support, Canva help, JustUseApp, Android
  Developers on Medium (gesture conflicts). IKEA's page on planners in the app loaded without its answer text.
- No documentation of Moblo's touch controls, and no Reddit thread about furniture apps on phones, was found.

## 2. What exists on Android

Ratings, downloads and update dates are from the US Google Play pages [F].

| App                                                                                     | On an Android phone                                                                                                                                                                                                                                                                                   | Relevance                                                                                                                                           |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Moblo](https://play.google.com/store/apps/details?id=fr.moblo)                         | Yes. 4.0, 1M+ downloads, updated 2026-12-11                                                                                                                                                                                                                                                           | Closest competitor: free 3D assembly of boards, hide/lock parts, AR, parts list, CSV. The listing names no sheet nesting and no parametric interior |
| [Cabsmith](https://play.google.com/store/apps/details?id=com.cabsmith)                  | Yes. 5K+, updated 2026-12-02                                                                                                                                                                                                                                                                          | Closest in function: cabinet templates, live 3D, rooms, nesting, hardware, edge banding, "Workshop mode"                                            |
| [Board Cuts](https://play.google.com/store/apps/details?id=app.boardcuts)               | Yes. 10+, updated 2026-12-11                                                                                                                                                                                                                                                                          | Offline, no account; 100 sized plans, cut list, shop mode, backup file                                                                              |
| [CutList Optimizer](https://play.google.com/store/apps/details?id=com.cutlistoptimizer) | Yes. 4.3, 1M+, updated 2026-10-24                                                                                                                                                                                                                                                                     | Nesting only; "Data is saved online"                                                                                                                |
| [Planner 5D](https://play.google.com/store/apps/details?id=com.planner5d.planner5d)     | Yes. 4.5, 50M+, updated 2026-12-21                                                                                                                                                                                                                                                                    | Rooms and décor, not casework                                                                                                                       |
| [Onshape](https://play.google.com/store/apps/details?id=com.onshape.app)                | Yes. 3.0, 1M+, updated 2026-12-14                                                                                                                                                                                                                                                                     | Full CAD editing on a phone; needs a connection                                                                                                     |
| [AutoCAD](https://play.google.com/store/apps/details?id=com.autodesk.autocadws)         | Yes. 2.9, 10M+, updated 2026-12-01                                                                                                                                                                                                                                                                    | 2D editing, subscription                                                                                                                            |
| [Fusion](https://play.google.com/store/apps/details?id=com.autodesk.fusion)             | Yes. 1.6, 1M+, updated 2026-10-21                                                                                                                                                                                                                                                                     | View and comment only                                                                                                                               |
| [Concepts](https://play.google.com/store/apps/details?id=com.tophatch.concepts)         | Yes. 4.3, 5M+, updated 2026-12-06                                                                                                                                                                                                                                                                     | Not CAD; good reference for touch canvas control                                                                                                    |
| [Canva](https://play.google.com/store/apps/details?id=com.canva.editor)                 | Yes. 4.8, 500M+, updated 2026-12-15                                                                                                                                                                                                                                                                   | Mass-market reference for nudge, lock, layers                                                                                                       |
| [Figma](https://play.google.com/store/apps/details?id=com.figma.mirror)                 | Yes, titled "view. comment. mirror." 4.2                                                                                                                                                                                                                                                              | Not a reference for phone editing                                                                                                                   |
| SketchUp                                                                                | **No.** The Android Viewer left the store on 2025-08-29 and does not support Android 12+ ([requirements](https://help.sketchup.com/en/sketchup-viewer/meeting-hardware-and-software-requirements) [F]); the editor is [iPad only](https://help.sketchup.com/en/sketchup-ipad/system-requirements) [F] | A gap in the market                                                                                                                                 |
| Shapr3D                                                                                 | **No.** "Android tablets, phones, and Chromebooks are not supported" ([devices](https://www.shapr3d.com/compatible-devices) [F])                                                                                                                                                                      | A gap in the market                                                                                                                                 |
| Polyboard                                                                               | No Android app found. A [vendor forum reply from 2013](https://wooddesigner.org/forum/polyboard/is-there-any-way-to-open-polyboard-cabinets-on-mobile-android-or-ios-is-there-any-way-to-have-the-order-of-connecting-these-boards-of-a-cabinet-automatically/) [S] says it needs Windows             | Desktop only                                                                                                                                        |
| OpenCutList                                                                             | A desktop SketchUp extension; no phone version found (no result, not a proof)                                                                                                                                                                                                                         | Desktop only                                                                                                                                        |
| IKEA kitchen planner                                                                    | "not yet suitable for use on a mobile device or a tablet" ([IKEA Belgium](https://www.ikea.com/be/en/planners/detailed-information-about-our-3d-kitchen-planner-pub0e256821) [F])                                                                                                                     | The best-known planner avoids phones                                                                                                                |

**Reading [I]:** no app found combines a parametric interior, a room, nesting and offline work on an Android phone.
Cabsmith is the nearest. Professional CAD on phones scores 1.6 to 3.0; the apps built for touch score 4.0 or more. The
visible CAD complaints are mainly about reliability and access, so the low scores do not prove that phone CAD
interaction is bad.

## 3. Recurring complaints

| Theme                                        | Evidence                                                                                                                                                                                                                                                                                                                                                          | Meaning here                                                                      |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| A drag does the wrong thing                  | Planner 5D: "I select a room and try to drag the corners to resize it but it only scrolls the…" ([copy of a Play review](https://grand-screen.com/apps/planner-5d-home-design-decor/reviews/) [F]). Trustpilot: users must drag corners to get a size ([S](https://ca.trustpilot.com/review/planner5d.com))                                                       | A resize must never turn into a scroll, and a typed size must always be available |
| Placing things is slow                       | "Positioning things takes forever, it's very clunky" (same Planner 5D copy [F])                                                                                                                                                                                                                                                                                   | Steps, snaps and typed gaps matter more than free dragging                        |
| Overlapping parts cannot be picked           | Onshape: "impossible to select what I need in the Android version"; staff: "select other" is not on Android ([forum, January 2019](https://forum.onshape.com/discussion/10944/select-other-android) [F]; may have changed)                                                                                                                                        | Offer a list of what is under the finger                                          |
| Accidental undo                              | Shapr3D: a palm on the screen triggered undo ([forum, 2019](https://discourse.shapr3d.com/t/double-tapping-with-fingers-causing-undo/4208) [F]). Later the gesture was changed to a three-finger swipe ([S](https://discourse.shapr3d.com/t/2-finger-undo-3-finger-redo/19784))                                                                                   | Undo gestures need a visible message and a way back                               |
| Touch rotation is hard to control            | SketchUp iPad: "very difficult to navigate… using only touch" ([forum, 2023](https://forums.sketchup.com/t/touch-gestures-sensitivity/237342) [F])                                                                                                                                                                                                                | Fixed views and buttons beside free orbit                                         |
| Lost work and no backup                      | Moblo: "This App Has NO Cloud Backup Feature!" (2025; version 26.09.2 later "improved project backup and recovery") ([App Store](https://apps.apple.com/us/app/moblo-3d-furniture-modeling/id1549380017) [F]). Planner 5D: "wasting a couple hours of work" after an interface failure ([Trustpilot](https://www.trustpilot.com/review/planner5d.com?page=3) [F]) | Save at once, show it, offer a backup file                                        |
| Crashes, files that do not open, login loops | Fusion reviews of September to December 2026; AutoCAD, November 2026 [F]                                                                                                                                                                                                                                                                                          | Offline use without an account is an advantage                                    |
| A list cannot be edited in place             | CutList Optimizer, October 2026: a new panel "always appears at the bottom" [F]                                                                                                                                                                                                                                                                                   | Insert next to the current row                                                    |
| Missing multi-select                         | Moblo: "MULTI-SELECT is a must" (2021) [F]                                                                                                                                                                                                                                                                                                                        | Keep Select one tap away                                                          |
| Paywalls                                     | Moblo (free limit of about 12 boards), AutoCAD, Planner 5D [F]                                                                                                                                                                                                                                                                                                    | Not a design question here                                                        |

## 4. How they solve the hard phone problems

### Full-screen viewing

- Concepts has a hidden mode that "hides all of your menus to maximize your workspace"; its icon on the canvas brings
  them back ([manual](https://concepts.app/android/manual/yourworkspace) [F]). A multi-finger tap can be set to toggle
  the interface ([settings](https://concepts.app/android/manual/settings) [F]).
- Android says to use immersive mode only when the benefit "goes beyond simply using extra screen space"
  ([immersive](https://developer.android.com/develop/ui/views/layout/immersive) [F]). Hiding the app's own bars is
  therefore the main gain; hiding the system bars belongs to a deliberate presentation view [I].

### Selecting small or overlapping items

- Onshape: touch and hold shows crosshairs away from the finger; drag until the target is highlighted; lift to select;
  lift over nothing to cancel ([selection](https://cad.onshape.com/help/Content/Home/selection.htm) [F]). One user finds
  plain tapping faster when items are well apart ([S](https://forum.onshape.com/discussion/comment/81675)).
- Concepts: tap and hold selects, and an Item Picker adds or removes single items
  ([selection](https://concepts.app/en/android/manual/selection) [F]). Canva lists the layers to pick from
  ([S](https://www.canva.com/help/layer-group-align/)).
- This app has 44 px hit areas for handles [R: `src/ui/Elevation.tsx:178`] and repeated taps that go one level deeper
  [R: `docs/ui-design.md:283`], but no list of what is under the finger was found in the repo.

### Finger occlusion

- The Shift study (Vogel and Baudisch, CHI 2007, [PDF](https://projects.csail.mit.edu/hci-reading/papers/chi2007-vogel.pdf)
  [F]) is the strongest evidence found. A copy of the covered area is shown in a circle of 26 mm, 22 mm above the touch. For
  the smallest targets (2.6 mm) a bare fingertip failed up to 81 % of the time; for the two smallest sizes, Shift and an
  offset cursor failed 4 to 14 %. For large targets plain touch and Shift were faster than a permanent offset. The callout
  appeared at once on small targets and after about 300 ms near finger size. Lifting the finger sometimes moved the
  point, so the authors advise ignoring motion just before release. It was a small study on a 2007 device.
- AutoCAD Mobile shows a small loupe above the finger ([S](https://www.autodesk.com/blogs/autocad/draw-in-autocad-mobile/)).
  ARES Touch opens a loupe on hold to help snapping ([tutorial](https://www.graebert.com/blog/tutorial/ares-touch-drawing-tools/) [F]).
  Android ships a [Magnifier](https://developer.android.com/develop/ui/views/text-and-emoji/magnifier) [F] for any native
  view; inside a web page the loupe must be drawn by the app [I].

### Precise numbers

- Moblo added handles on the canvas whose values "can be edited by clicking their labels" (25.12.1) and its own number
  keyboard with simple maths (25.10.1) [F, App Store]. Concepts edits a selection's measurement in place on tap and hold
  [F]. ARES types absolute or relative coordinates while the loupe is held [F]. Board Cuts puts a fraction row above the
  keyboard [F].
- This app already has size tags that open the matching field (ADR-284) and − / + on every millimetre field
  [R: `src/ui/controls.tsx:93`]. The field accepts whole numbers only and opens the system keyboard, which hides part of
  the drawing.

### Fine nudge and coarse drag

- Canva on phones: tap **Nudge** and use arrow buttons; X and Y are typed under Position
  ([S](https://www.canva.com/en_in/help/moving-elements/)). Concepts' "Nudge" is different: it bends strokes
  ([tutorial](https://concepts.app/en/tutorials/nudge-tool/) [F]), so the word alone is not a pattern.
- This app moves a focused piece 10 mm, or 100 mm with Shift, by keyboard only [R: `src/shared/planDrag.ts:93`], and a
  divider 10 mm by keyboard [R: `src/ui/Elevation.tsx:1279`]. A phone has no equivalent buttons on the drawing.
- WCAG 2.5.7 (AA) requires a way to do every drag "by a single pointer without dragging"
  ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) [F]). Nudge buttons and typed values meet it.

### Accidental touches and view lock

- Moblo locks and hides parts [F]. Canva locks elements against moving, resizing and editing
  ([S](https://www.canva.com/help/lock-and-unlock-elements/)). Concepts can switch off canvas rotation and zoom
  separately and has an adjustable hold time [F].
- SketchUp for iPad lets the user choose what one finger does: draw, select or nothing
  ([settings](https://help.sketchup.com/en/sketchup-ipad/settings-panel) [F]).
- This app has piece locks (ADR-095, ADR-171), a separate Move mode in 3D and a drag threshold of 4 px
  [R: `src/shared/planDrag.ts:8`]. A lock for the view was not found in the repo.

### Context when a sheet opens

- NN/g: sheets suit tasks where the user must still see the main content; support Back; give a visible Close button; do
  not stack sheets; do not use them for long, complex content ([article](https://www.nngroup.com/articles/bottom-sheet/) [F]).
- This app re-frames the drawing above the half sheet (ADR-312). Half is now 60 % of the window (ADR-314), so the
  drawing keeps less than 40 % [I].

### Tool switching and searchable commands

- Onshape uses a two-finger tap for a context menu ([tip](https://www.onshape.com/en/resource-center/tech-tips/tech-tip-mastering-gestures-mobile)
  [F]); Concepts swaps its toolbar for a selection toolbar while something is selected ([S](https://concepts.app/android/manual/selection)).
- No evidence was found that any of these phone apps relies on command search. This app had "Find an action" and
  removed it after the user called it confusing and wasteful of space (ADR-312). The master brief asks for discoverable
  functions, not for that dialog.

### Undo, onboarding, unsaved work

- Two-finger tap to undo and three-finger tap to redo is the Concepts default and can be changed [F]. Procreate
  introduced it to keep the screen clear ([Daring Fireball](https://daringfireball.net/linked/2019/01/10/procreates-undo-gesture) [F]).
  Onshape gives the two-finger tap another meaning, so it is not universal.
- Onboarding: Cabsmith gives the first cabinet free and has "Same as last" to repeat one; Board Cuts starts from a plan
  and a size [F]. No competitor's first-run tour was documented in what was read.
- Shop use: Cabsmith steps through cuts hands-free with the volume keys and takes spoken sizes; Board Cuts reads cuts
  aloud [F, store claims].

## 5. Official Android guidance

| Topic               | Rule                                                                                                                                                                                                 | Source                                                                                                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Edge-to-edge        | Enforced on Android 15+ when targeting SDK 35; no opt-out at target 36 on Android 16                                                                                                                 | [Android 16 changes](https://developer.android.com/about/versions/16/behavior-changes-16) [F]                                                                                               |
| Insets in a WebView | Safe-area CSS values work in full-screen WebViews from M136 and in all from M144; the keyboard resizes the visual viewport from M139. Never blur a field on resize: it closes the keyboard in a loop | [WebView insets](https://developer.android.com/develop/ui/views/layout/webapps/understand-window-insets) [F]                                                                                |
| Back                | At target 36, `onBackPressed` and `KEYCODE_BACK` no longer arrive; use `OnBackPressedCallback`, enabled only while there is something to close                                                       | [predictive back](https://developer.android.com/guide/navigation/predictive-back-gesture) [F]                                                                                               |
| Edge gestures       | Back starts at both side edges. Apps may exclude small areas; at most 200 dp of height counts. The home gesture cannot be excluded                                                                   | [gesture navigation](https://developer.android.com/training/gestures/gesturenav) [F], [API text](https://learn.microsoft.com/dotnet/api/android.views.view.systemgestureexclusionrects) [F] |
| Touch targets       | 48 × 48 dp (about 9 mm), 8 dp apart; the visible part may be smaller                                                                                                                                 | [accessibility help](https://support.google.com/accessibility/android/answer/7101858) [F]                                                                                                   |
| Haptics             | Less is more; use the system constants; prefer none to a buzz; subtle for frequent events, stronger at a snap                                                                                        | [haptics](https://developer.android.com/develop/ui/views/haptics/haptics-principles) [F]                                                                                                    |
| Process death       | Keep work on disk; keep small state (an id, a selection) in saved state                                                                                                                              | [saving state](https://developer.android.com/topic/libraries/architecture/saving-states) [F]                                                                                                |
| WebView renderer    | It can be killed on its own. Handle `onRenderProcessGone`, build a new WebView, return true, or the app closes                                                                                       | [termination](https://developer.android.com/develop/ui/views/layout/webapps/handle-termination) [F]                                                                                         |
| Core quality        | Save state on leaving; same features in both orientations; 60 fps; show progress after 2 s; use the Android share sheet; load local files with `WebViewAssetLoader`; contrast 4.5:1                  | [core quality](https://developer.android.com/docs/quality-guidelines/core-app-quality) [F]                                                                                                  |
| Large screens       | At target 36 a fixed orientation is ignored on displays of 600 dp or wider                                                                                                                           | Android 16 changes [F]                                                                                                                                                                      |
| Backup              | Auto Backup holds up to 25 MB; above that nothing is uploaded. It sends app data to the user's Google Drive                                                                                          | [Auto Backup](https://developer.android.com/identity/data/autobackup) [F]                                                                                                                   |

Web vibration (`navigator.vibrate`) works in Chromium after the first user gesture ([W3C](https://www.w3.org/TR/vibration/)
[F]), but it is a plain timed buzz, the kind Android advises against [I]. In a Capacitor shell the
[Haptics plugin](https://capacitorjs.com/docs/apis/haptics) [F] has `selectionChanged` and `impact`.

## 6. Gaps this shows in the app (read in the repo, not measured on a phone)

1. **No pinch zoom on the 2D drawings.** No zoom or pinch code was found in `src/ui/Elevation.tsx` or
   `src/ui/RoomDrawings.tsx`; only the 3D view zooms. Small targets therefore stay small.
2. **A 400 ms window for losing the last edit.** Autosave waits 400 ms (`src/store/autosave.ts:94`), and no code that
   writes it when the app goes to the background was found: `pagehide` is used only in `src/ui/Gaps.tsx:110`.
3. **Targets are 44 px**, below Android's 48 dp (`docs/ui-design.md`, ADR-114); quick-count − / + are 24 px high (a user
   decision of 2026-12-23).
4. **Safe-area padding appears in one place** in `src/styles.css` (line 5127), at the bottom and sides; none at the top.
5. **Fine moves need a keyboard** (section 4).

## 7. Patterns adopted (recommendation)

| #   | Pattern and evidence                                                                                           | Concrete behaviour in this app                                                                                                                                                                                               |
| --- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | Save at once and survive process death (Android saving state, WebView termination; complaints about lost work) | Write the waiting autosave when the app is hidden. After a kill, reopen the same project, piece, view and selection. The shell rebuilds a dead WebView                                                                       |
| A2  | Pinch and pan on 2D drawings (Android 48 dp targets; users zoom to select in Onshape)                          | Two fingers zoom and pan Front, Plan and sheet layouts; **Fit** resets. Handles keep their finger size at every zoom                                                                                                         |
| A3  | Nudge pad (Canva; WCAG 2.5.7)                                                                                  | With a piece or divider selected, arrows move it 1 or 10 mm; a held arrow repeats, as one undo step. Same rules and checks as a drag                                                                                         |
| A4  | Loupe with hold to aim (Shift, Onshape, AutoCAD, ARES)                                                         | While a divider or piece edge is dragged, a circle above the finger shows the covered area and the live mm value. It moves aside at the top edge. Not shown for large pieces                                                 |
| A5  | Pick from what is under the finger (Onshape's missing "select other"; Canva layers)                            | Hold on the drawing or in 3D: a list such as "Door 1 · Space 2 · Shelf · Whole piece", each highlighted as it is touched                                                                                                     |
| A6  | Edit the number where it stands (Moblo, Concepts, ARES)                                                        | A tap on a size tag opens a compact number pad with − / +, simple sums (`600-36`) and Done, and the drawing stays visible. The result must be a whole millimetre; anything else is shown as an error, never rounded silently |
| A7  | Focus view (Concepts hidden mode)                                                                              | One button hides the app's bars and sheet over the drawing or 3D; one visible button, or Back, brings them back. System bars hide only here                                                                                  |
| A8  | View lock and separate moving (Moblo lock, Concepts gesture switches, Planner 5D complaint)                    | One finger looks or selects; it moves a piece only in Move mode or on a handle. **Lock view** stops orbit and zoom while selecting                                                                                           |
| A9  | Back closes one layer at a time (Android back, NN/g)                                                           | Order: number pad, dialog, sheet, focus view, selection, screen. At the root the system takes over and shows its own preview                                                                                                 |
| A10 | Edge-to-edge with protected edges (Android)                                                                    | Drawings run under the bars, controls stay inside the insets. Drag handles stay clear of the side edges; exclusion only for a handle that must sit there                                                                     |
| A11 | Ticks at snaps (Android haptics)                                                                               | One light tick when a snap or limit is reached, none while moving; follows the system setting, with a switch in Settings                                                                                                     |
| A12 | Two-finger tap undo with a message (Concepts, Procreate; Shapr3D's accidental undo)                            | Undo and Redo stay visible. The gesture shows "Undone: divider moved" with **Redo**. It is ignored during a pinch and can be switched off                                                                                    |
| A13 | Workshop view (Cabsmith, Board Cuts)                                                                           | On the cut list: large rows, tick off cut parts, tap a part to see it on its sheet, screen stays on                                                                                                                          |
| A14 | Backup and share sheet (Moblo complaint; core quality)                                                         | Designs, PDF and CSV go through the Android share sheet; the existing backup and its reminder (ADR-133, ADR-141) stay reachable from Projects                                                                                |

Suggested order: A1, A2, A3, A6, A5, A4, A9, A10, A7, A8, A14, A11, A13, A12.

## 8. Patterns rejected

| Pattern                                                               | Why                                                                                                          | What this app does instead                                                                                                |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| A permanent offset cursor                                             | In the Shift study it affected all target sizes and was slower on larger targets                             | Loupe only on small or edge drags (A4)                                                                                    |
| Gestures as the only way (two-finger context menu, multi-finger undo) | They differ between apps, misfire, and fail WCAG 2.5.7 when they replace a drag                              | Every gesture has a visible button                                                                                        |
| Full CAD tools: sketch constraints, coordinate entry, a CAD menu tree | Belong to other products. Here geometry comes from `buildModel()` (ADR-004)                                  | Spaces, sizes and gaps                                                                                                    |
| A command search as the main route                                    | No competitor evidence, and removed here after user complaints (ADR-312)                                     | Contents first in the sheet, actions for the selection. Reconsider only as search inside a screen, not as a permanent row |
| System bars always hidden                                             | Android limits this to cases beyond extra space                                                              | Focus view only (A7)                                                                                                      |
| Excluding whole drawing edges from Back                               | The system counts only 200 dp, and it breaks a standard gesture                                              | Keep handles away from the edges (A10)                                                                                    |
| Free finger scaling as the only sizing                                | Planner 5D complaints about sizes and scrolling                                                              | Typed value and nudge beside every drag                                                                                   |
| Sheets on top of sheets                                               | NN/g: users lose their place                                                                                 | One sheet that swaps content (ADR-247)                                                                                    |
| Saving only online (CutList Optimizer), login before use              | Breaks the offline core (ADR-002, ADR-126); login loops are a real complaint                                 | Local first, account optional                                                                                             |
| Android Auto Backup switched on without a word                        | It uploads designs to Google Drive, which is a network matter under ADR-002, and stops above 25 MB           | Decide it explicitly; the app's own backup file stays the main route                                                      |
| Portrait only                                                         | Core quality wants the same features in both orientations, and target 36 ignores the lock at 600 dp or wider | Both orientations; in landscape the sheet sits at the side                                                                |
| A long first-run tour                                                 | No evidence that competitors use one or that it helps                                                        | Start from a ready piece, with short hints where they apply                                                               |

## 9. Still open

- Every behaviour above needs a check on a real Android phone: gesture conflicts, loupe speed on a 3D view, keyboard and
  sheet together.
- Whether Android's WebView excludes `touch-action: none` areas from the Back gesture is unknown; only a
  [2019 proposal](https://lists.w3.org/Archives/Public/public-pointer-events/2019JulSep/0038.html) [S] was found.
- The touch controls of Moblo and Cabsmith should be tried by hand; their pages do not describe them.
- The order in section 7 is a judgement from this evidence, not a user test.
