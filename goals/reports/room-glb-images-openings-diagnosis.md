# Diagnosis: Room from 3D model does not read the wall images

Date 2026-11-29. Phase 1 / check C1 of `goals/room-glb-images-openings.md`. Evidence comes from Chromium on the production build
(`pnpm build`, `pnpm preview --port 4173`), the user's private file, driven like a user by throwaway scripts kept outside the repo
(`/tmp/claude-0/-home-user-furniture-builder/833c8496-3676-5a6b-9223-d6ce6aa5e0a1/scratchpad/diag/`: `diag.mjs`, `diag2.mjs`, `diag3.mjs`).

## Reproduction

- WebGL available: yes. `canvas.getContext('webgl2')` is non-null: "WebGL 2.0 (OpenGL ES 3.0 Chromium), ANGLE (Vulkan, SwiftShader)",
  with launch args `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`.
- Flow: bare app, Create a new project, Create project, the empty Room card, "Import room from 3D model" (file input labelled
  "3D model file for the room"), the preview group "Room from the 3D model", "Use this room", then each wall's "Use the model's wall as
  background for Wall n".
- Preview text: "2fab4c99-living-room-v5-contrast.glb: 6969 × 6698 × 2600 mm", "Measured at mid-height ... wall thickness is ignored.",
  "The walls of the model do not close, so the outline was taken from its floor. Check the sizes before you use it." No alerts, no
  "wall pictures cannot be matched" line (so `scanned.wallPictures` is true and the frame was found).
- Notices after Use this room: "Saved on this device", "Room made from the 3D model." Nothing about pictures.
- What the user sees right after Use this room: 8 walls (5418, 6698, 5418, 3569, 1551, 1400, 1551, 1729 mm), every one with
  "Wall n background = None", and "8 walls · 0 items" (no door or window features). Screenshot `2-after-use.png`. No wall picture
  exists anywhere: the plan, the room card and the 3D view show nothing taken from the model.
- The per-wall button exists and is visible for all 8 walls (count 8, not hidden, no click needed to reveal it), but it is below the
  fold of the room card, once per wall, and nothing tells the user to press it.
- Pressing each button (this is the only way a picture arrives), observed per wall:

  | Wall | Alert | Picture applied | Size px | Share of pixels equal to #c9cdc8 | Distinct 4-bit colour buckets |
  | ---- | ----- | --------------- | ------- | -------------------------------- | ----------------------------- |
  | 1 | none | yes ("Covers: W 5418 × H 2600 mm") | 541×260 | 0.000 | 98 |
  | 2 | none | yes | 669×260 | 0.000 | 67 |
  | 3 | none | yes | 541×260 | 0.000 | 76 |
  | 4 | none | yes | 356×260 | 0.000 | 27 |
  | 5 | none | yes | 155×260 | 0.000 | 9 |
  | 6 | none | yes | 140×260 | 0.000 | 26 |
  | 7 | none | yes | 155×260 | 0.000 | 15 |
  | 8 | none | yes | 172×260 | 0.488 | 36 |

  The pictures read back from the saved image (decoded `img.mat-thumb`, canvas `getImageData`) show real model content: wall 1 an air
  conditioner, a tall unit, a tank and two chairs; wall 2 two glazed openings with dark frames and a dark low unit
  (`wall-1.png`, `wall-2.png` in the scratchpad `diag/` folder). Wall 8 is half clear colour because its picture is half empty plan
  space (the hall alcove side); it is still "drawn" by the code's own test.
- Console: only warnings, no errors: "Service Worker registration blocked by Playwright" (test harness), "GPU stall due to ReadPixels"
  (the `drawn()` readback, harmless), three deprecation warnings. No `drawWall failed`, no `scanToRoom failed`.
- The GLB has no images: JSON chunk lists scenes 1, accessors 541, meshes 487, materials 186, nodes 488, no `images`, no `textures`,
  extensions used only `KHR_materials_unlit`. So there is no image design to read; the only "image" the app can offer is the wall picture it
  renders from the geometry.
- After the pictures were applied: editing Wall 1's length (5418 to 5420) made all 8 per-wall buttons disappear (8 before, 0 after);
  a page reload also leaves 0 buttons while the 8 saved pictures remain (8 thumbnails). So a wall cannot be redrawn after any room edit or
  after a reload.
- Not verified: the 3D view with the pictures on the walls. In this sandbox the 3D view of a room with the cabinet is zoomed on the
  cabinet (`4b-3d.png`) and a room with no pieces renders flat grey even for a plain rectangle room (`base-3d.png`), so the 3D check proves
  nothing either way. Mirroring or left-right order of the pictures against the plan was not measured.

## Cause

The pipeline is not broken; the wall pictures are never made unless the user finds and presses one button per wall, and the model has no
images to read.

1. Primary (the "does not read the wall images" the user sees): `src/ui/Project.tsx:1910-1920`. The "Use this room" handler only calls
   `setRoom(scanned.room)` and `holdScan(project.id, scanned.room, scanned.scene, scanned.rotationDeg)`; it never calls `drawWall` for any
   wall. Observed: right after confirming, 8 of 8 walls have background None and 0 pictures. The only trigger is `fromModel` in
   `src/ui/WallBackground.tsx:78-99`, behind the button at `WallBackground.tsx:171-181`, one per wall inside the room card, with no hint.
   `drawWall` itself (`src/persist/gltfRoom.ts:215-284`) works in Chromium on this file: 8 of 8 walls drew, no error, pixel check passed
   (7 walls with 0 % clear colour, wall 8 with 49 %).
2. The file has no image data: 0 images and 0 textures, 186 flat unlit materials (above). A user who expects "the images in the model"
   gets nothing, because the app only renders the geometry as a picture, and does not say so in the preview.
3. Contributing (makes the button unreliable): `src/ui/roomScanHold.ts:12-22`. The model is held in one module variable, in memory only,
   and `heldScanFor` returns it only while `same(held.room, room)` (height and every outline point equal). Observed: a 2 mm edit to one
   wall, or a reload, removes all 8 buttons (`WallBackground.tsx:171`, `held &&`). After that no wall can be drawn from the model again.
4. Also true and relevant to the goal's A3: nothing reads doors or windows. `scanToRoom` (`gltfRoom.ts:164-172`) returns a room with no
   `features`; the room card says "0 items" although the node names show doors and windows.

Suspects ruled out, each with the observed value:

| Suspect | Observed | Verdict |
| ------- | -------- | ------- |
| The per-wall button is hidden or only shown after a click | 8 buttons visible right after Use this room, no click needed | ruled out as hidden; it is only undiscoverable and manual |
| `drawWall` returns nothing-drawn, camera frame wrong | 8 of 8 walls applied, 0 alerts, 7 walls with 0.0 % clear colour and 9 to 98 colour buckets, real content in the PNGs | ruled out |
| `preserveDrawingBuffer` or readback gives a blank canvas | PNG decoded back has content; `drawn()` readback works (only a perf warning) | ruled out |
| `scene.clone(true)` shares materials so unlit colours vanish | Pictures show distinct colours (dark frames, blue chairs, ochre line) | ruled out |
| The glue holds the scan only in memory | True: lost after a 2 mm wall edit or a reload (8 buttons to 0) | confirmed, contributing (cause 3) |
| 0.14 m wall boxes, camera inside them | Camera is 0.5 m inside the plan wall line (`IN_FRONT_M`); pictures show the room side, no black screen | ruled out |
| Wall index against `wallView` mismatch for the floor source | Picture sizes equal the wall sizes in the "Covers" lines (5418, 6698, 5418, 3569, 1551, 1400, 1551, 1729); content plausible for walls 1 and 2 | not seen; left-right order not measured |
| The 3D view does not show the wall picture | Not measurable in this sandbox (see Reproduction) | unverified |

## Fix

Smallest change: draw every wall's picture inside "Use this room", and keep the model for as long as the project needs it.

1. `src/ui/Project.tsx:1910-1920` ("Use this room"): after `setRoom(scanned.room)` and `holdScan(...)`, when `scanned.wallPictures`,
   import `drawWall` dynamically (as `WallBackground.tsx:85` does) and, for each wall `0..outline.length-1`, call
   `drawWall(scanned.scene, scanned.room, i, scanned.rotationDeg)`, then add the picture with the same path as `pick` (`importImage`,
   then `applyWallFinish(project.id, room, wall, { colour, image })`, `src/ui/wallFinishTarget.ts`). Walls are drawn one at a time (each
   call creates and disposes one WebGL context, `gltfRoom.ts:231`, `:281-282`; eight in a row worked in the run above). A wall that
   returns `{ ok: false, problem }` keeps its background and its reason is shown (a notice naming the wall), as goal check A2 requires.
   Extract the shared "file to wall picture" step from `WallBackground.pick` (`WallBackground.tsx:60-75`) so both call sites use it.
   Why here: it is the only place with the scene and the confirmed room together, and the wall index equals the outline index.
2. Make the confirm notice and the preview say what happens ("wall pictures are drawn from the model's geometry; the file has no
   images"), through `t()` with Russian entries (`packages/i18n/src/ru/`), so the user is not waiting for embedded images.
3. Optional hardening of cause 3, `src/ui/roomScanHold.ts:20-22`: relax `same()` so that a length edit or a reload does not strand the model
   (for example key the hold by project id and keep it until the user chooses Draw the room again), or at least show a hint on the wall
   control that the model is no longer held. Without it, auto drawing on confirm is correct but a later redraw is impossible; this is
   a separate small change, not needed for A2.
4. Doors and windows (goal A3) are a separate feature (`src/core/roomOpenings.ts`, then `features` in the room built at
   `gltfRoom.ts:159`); they are not part of this fix.

No change to `Room`, schemaVersion, Dexie or the network boundary is needed (no ADR). Check afterwards in Chromium: after Use this room,
8 of 8 walls show a picture with 0 alerts, and the same pixel check per wall (clear-colour share below 1, more than one colour bucket)
as in the table above.
