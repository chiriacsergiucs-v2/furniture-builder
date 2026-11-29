# Research: build a room from a scanned GLB (footprint, height, wall pictures)

Date: 2026-11-29. Question: can the app take a `.glb` of a real room (a phone scan) and produce a `Room` (outline,
height) plus a picture for each wall, offline, in integer mm, without breaking the axis-parallel rule?

## Inventory

What the repo already has. Citations are `file:line` from this session's reads.

- **glTF reader.** `src/persist/gltf.ts:21-26` `parseGltf(bytes)` runs three's `GLTFLoader.parseAsync`; the loading
  manager at `gltf.ts:23` turns every URL that is not `data:` or `blob:` into `data:,`, so nothing is requested
  (ADR-002). `gltf.ts:29-40` `measure(scene)` returns the `Box3` size and centre in the file's units (metres) and the
  triangle count. `gltf.ts:43-73` `thumbnail(scene, px)` is the offscreen pattern: a `canvas`, a `WebGLRenderer`
  (`:48`), a cloned scene on a stage with lights (`:52-58`), a camera (`:59`), `renderer.render` (`:64`),
  `canvas.toBlob('image/png')` (`:65`), and `dispose` plus `forceContextLoss` in `finally` (`:70-71`). It returns
  `undefined` on any failure (`:67-68`). It uses a `PerspectiveCamera`; there is no orthographic render yet (not found
  in the repo).
- **File check.** `src/core/model3d.ts:260-364` `checkGltf(fileName, bytes, limits)`: empty file, size limit,
  GLB magic and version 2 (`:276-287`), `.gltf` JSON (`:288-292`), `asset.version` 2.x (`:296`), external URIs
  refused (`:298-308`, helper `externalUris` at `:250`), buffers with no data (`:309`), required decoders that would
  need a download (`:313-`). Limits are `MODEL_LIMITS` 30 MB and 500 000 triangles (`:15`). It never throws and
  messages go through `t()`. `countTriangles` is at `:226-247`. Model items are display-only and never cut (file
  header, `:1-6`). A phone scan is likely to hit the 30 MB or 500 000 triangle limit (unverified, depends on the
  scan).
- **Room model.** `src/core/room.ts:48-68` `Room { height, outline: Pt[], features, shape?, walls?, floor?,
  outletDistances? }`; `outline` is "every wall is parallel to x or z (ADR-059)" (`:50`). `DEFAULT_ROOM_HEIGHT` 2500
  (`:18`). `WallFinish { wall, colour, image? }` (`:114-119`), `WallImage { id, name, fit?, straighten?, tileWidth?,
  tileHeight? }` (`:124-136`), `WallRect { x, y, w, h }` in mm, `x` from the wall's left end seen from inside, `y` up
  from the floor (`:138-143`). `FloorFinish` (`:77-80`).
- **Outline check.** `src/core/room.ts:375-401` `outlineIssues(outline)`: fewer than four corners (`:377`); a wall
  with both x and z different gets the message "Wall {n} is not straight along the room" with the two offsets in mm
  (`:381-385`); zero-length wall (`:388`); non-neighbour walls that touch or cross (`:392-399`, `segmentsMeet`
  `:402`). Room checks are skipped while it reports anything (ADR-008). So an off-axis outline is already reported,
  never snapped, by existing code.
- **Room validation.** `src/core/room.ts:938-1026` `validateRoom(r)`: whole-mm `height` (`:941`), at least four
  whole-mm corners (`:942-947`), features (`:948-966`), `walls` entries with a unique `wall` index below
  `outline.length`, a hex colour and a valid image (`:979-1009`), `floor` (`:1010-1014`). It does not check axis
  alignment (that is `outlineIssues`).
- **Wall thickness.** Not modelled: `docs/adr/GAPS.md:1986` G-626 "Room walls have no thickness", Open; walls are
  lines, and `roomDisplayBoxes` draws a fixed 20 mm shell (`GAPS.md:1990`). A scan's inner surface is therefore the
  right outline to import (the room's inside size).
- **Wall picture UI.** `src/ui/WallBackground.tsx:58-72` `pick(file)`: `importImage(file)` (`:63`), stale-operation
  guard (`:66`), a new picture covers the whole wall (`:71-72`, ADR-146), applied through `applyWallFinish`
  (`:53-57`). Colour fallback `WALL_GREY` (`:14`).
- **Picture import.** `src/persist/images.ts:84-117` `importImage(file: File)`: `imageFileProblem(file)` (`:85`),
  `file.arrayBuffer()` (`:88`), `encodePicture(bytes, type, name)` (`:93`, defined `:42`: decode and redraw, at most
  the texture size, with an average colour), then `saveImage` to Dexie with id `img-...` (`:96-105`). Returns
  `{ ok, image: { id, name, ...defaultTile }, color }` (`:106-110`). It accepts a `File`, so a rendered PNG blob
  wrapped in a `File` reuses all of it.
- **Axis rule origin.** `docs/adr-done/ADR-059-draw-the-floor-plan-in-2d-axis-aligned-l-u-and-alcove-rooms.md`
  (Decision: outline is a closed list of whole-mm corners, every wall parallel to x or z).

## Research

Every source below is marked `unverified`: the fetch tool returned only a navigation index, a title, an HTTP 403 or a
404 for each of these URLs in this session, so the page text was not read. The summaries are from general knowledge
and must be checked against the pages before an ADR relies on them.

### Khronos glTF 2.0 specification (unverified)

URL: https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html (fetch returned 403). Mirror:
https://github.com/KhronosGroup/glTF/tree/main/specification/2.0 (opened, but it holds only the README and links).
Expected content: linear distances are in metres, +Y is up, +Z is the front of an asset, the system is right-handed.
Consequence: `round(metres * 1000)` gives integer mm. Plan x maps to glTF X. Plan z (depth from back, ADR-003) is a
free choice of glTF Z or -Z; the corner order must keep the outline direction the app expects (to check against
`wallInward`, `room.ts:416`). A node's `scale` or a unit-less exporter can still make a scan the wrong size, so the
imported size must be shown to the user before it is accepted.

### three.js OrthographicCamera (unverified)

URL: https://threejs.org/docs/#api/en/cameras/OrthographicCamera (opened; only the docs index came back, the
parameters are from general knowledge). `new OrthographicCamera(left, right, top, bottom, near, far)`, extents in
world units, no perspective, so a wall photographed square-on keeps true proportions. For wall `i`: place the camera
inside the room on the wall's inward normal looking at the wall, set `left/right` to the wall length and
`top/bottom` to the room height in metres, `near/far` to cut the geometry of the other walls and the ceiling
(clipping planes on the renderer, or hide meshes whose centre is on the camera side). The size of the output image
follows from the wall's mm size and a chosen pixels-per-metre, capped at the texture limit in `encodePicture`.

### three.js WebGLRenderTarget and readback (unverified)

URL: https://threejs.org/docs/#api/en/renderers/WebGLRenderTarget (opened; index only). Expected content: render to a
target with `setRenderTarget`, read pixels with `readRenderTargetPixels`. For this feature the existing `thumbnail()`
pattern is enough (canvas, `render`, `toBlob`, `dispose` in `finally`); a render target is only needed for images
larger than the canvas size limit of the device. Reuse the canvas path first.

### Apple RoomPlan (unverified)

URL: https://developer.apple.com/documentation/roomplan (opened; title only). `CapturedRoom`:
https://developer.apple.com/documentation/roomplan/capturedroom (title only). Expected content: a scan result of
parametric walls, doors, windows and openings, each with a transform and dimensions, exported as USDZ or as `Codable`
JSON; needs a LiDAR device. Consequence: a RoomPlan USDZ is not a GLB, so it is outside `checkGltf` (which accepts
only `.glb` and `.gltf`, `model3d.ts:289`); the user would convert it first. RoomPlan walls are flat boxes, so slicing
a converted file gives clean straight runs, but the walls are not guaranteed to be axis-parallel in the scan's frame.

### Polycam export formats (unverified)

URL: https://learn.poly.cam/hc/en-us/articles/360057527631-Export-Formats (fetch returned 403). Expected content: a
photogrammetry or LiDAR scan exports as a textured mesh (GLB, OBJ, others) with a texture atlas, not as separate wall
objects. Consequence: one mesh, no wall semantics, noisy surfaces, furniture and holes in the mesh, an arbitrary
orientation about Y, and an unknown floor level. The footprint must be derived from geometry, and the wall picture can
come only from rendering the textured mesh.

### Manhattan-world assumption (unverified)

URL: https://ieeexplore.ieee.org/document/790349 (Coughlan and Yuille, "Manhattan World", ICCV 1999; not opened, the
Wikipedia page returned 404). Expected content: man-made scenes are dominated by three mutually orthogonal
directions. Consequence: estimate the room's dominant horizontal direction as the main direction of the wall-slice
segments (a histogram of segment angles weighted by length), rotate the footprint so that direction is x, then test
every segment against x and z. This rotation is a detected whole-room rotation, shown to the user, not a silent snap
of single walls. Whether the app should apply it, or only report it, is a design choice for the user (see
Recommendation, Open question 1).

### Footprint by slicing at mid-height (technique; no single source)

Intersect every triangle with the horizontal plane `y = floor + height/2` and collect the segments (a standard
plane-triangle intersection; three.js `Plane` and `Triangle` classes do not need to be used, the arithmetic is a few
lines and can live in core on plain arrays). At mid-height the segments mostly belong to walls; furniture adds noise
below about 1 to 2 m and windows and doors add gaps. Chain segments into closed loops, take the largest loop, merge
collinear runs, and the corners are the outline. Floor level and ceiling are found from the vertex y values (lowest
and highest large horizontal-normal clusters); with a plain `Box3` (`measure`, `gltf.ts:29-40`) the height is only
right when the scan has no furniture above the ceiling, a hole at the top or a stray floor. No invented value is
needed: the height is measured. Slice height is a derived choice, not a physical fact; it is labelled in the UI.

## Comparison

| Approach                                                                                                 | What it does                                                                                           | Strengths                                                                 | Weaknesses                                                                                                    | Fit with constraints                                                                    |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| A. Bounding box only                                                                                     | `measure()` size gives width, depth, height; a rectangle room                                          | Trivial, uses existing `measure` and `shapeOutline('rectangle')`          | Wrong for L, U and alcove rooms; furniture and holes distort it; scan rotation unknown                        | Axis rule holds by construction; but it can silently give a wrong room (ADR-008 risk)   |
| B. Mid-height slice, Manhattan outline, diagnostics for off-axis walls (recommended)                     | Slice at mid-height, chain loops, detect main direction, build outline, report off-axis walls          | Handles L, U and alcove; real walls; ceiling height measured; no silent snapping | More code (a pure core function plus tests and fuzz); noisy scans can fail with a diagnostic, not a room     | Offline; integer mm by rounding at the boundary; off-axis gives a diagnostic; no physical value invented |
| C. Render a top-down orthographic image and let the user trace the outline in the plan editor (ADR-308)  | Ortho render of the floor from above as a plan background; the user draws or types the walls           | No geometry derivation; user decides every corner; works for any noise    | Manual work per room; needs a plan-background feature that does not exist (not found in the repo)             | Constraints hold trivially; slower for the user, and a new background layer is a new UI |

Wall pictures are the same in A, B and C: one orthographic render per wall with the camera on the inward normal
(`thumbnail()` pattern), wrapped in a `File` and sent through `importImage`.

## Recommendation

Approach B, in three pieces, with no change to `Room`, `schemaVersion` or Dexie.

1. **Pure core (offline, no three, no React).** New file `src/core/roomScan.ts` (name proposed):
   - `sliceTriangles(positions: Float32Array, indices: Uint32Array | null, y: number): [number, number, number, number][]`
     returns segments in metres (x, z, x, z).
   - `footprintFromSegments(segments, opts): { ok: true; outline: Pt[]; rotationDeg: number } | { ok: false; problems: string[] }`
     chains loops, finds the main direction, merges collinear runs, rounds corners to whole mm (`Math.round(m * 1000)`)
     and returns `Pt[]` as in `src/core/outline.ts`. Every wall that stays more than a tolerance off x or z is
     reported with its measured angle through `t()`; the function never snaps a single wall (constraint ADR-059,
     ADR-008). It reuses `outlineIssues` (`room.ts:375`) on the result as the final gate.
   - `roomFromScan(heightM: number, footprint): Room` builds `{ height: Math.round(heightM * 1000), outline, features: [] }`;
     the result goes through `validateRoom` (`room.ts:938`) before it is returned.
   - Ceiling height: `heightFromVertices` takes the floor and ceiling levels from the largest horizontal-normal
     clusters, not from the raw box; when it cannot, it returns a problem and the room is not built, with the field
     left for the user to type. The default 2500 (`room.ts:18`) is not used silently.
   - Tests in `tests/` (a synthetic box room, an L room, a room rotated 20 degrees, a room with a 3-degree wall) and
     `FUZZ_N` fuzz only if the function feeds geometry (it does not touch `buildModel`, so the geometry fuzz is not
     required).
2. **Lazy glue (`src/persist`, dynamic import only).** New `src/persist/gltfRoom.ts`:
   - `scanToRoom(bytes: ArrayBuffer, fileName: string)` runs `checkGltf` first (`model3d.ts:260`), then `parseGltf`
     (`gltf.ts:21`), walks the meshes with `updateMatrixWorld(true)` and `applyMatrix4` into world space (the same
     traversal as `measure`, `gltf.ts:31-37`), passes arrays to the core functions, and returns the core result.
   - `renderWallImage(scene, room, wall, pxPerMetre): Promise<File | undefined>` builds an `OrthographicCamera` per
     wall from `wallEnds`/`wallInward` (`room.ts:295`, `:416`), renders on a canvas as `thumbnail()` does
     (`gltf.ts:43-73`, same `finally` cleanup), and returns `new File([blob], 'wall-n.png', { type: 'image/png' })`.
     The caller then uses `importImage` (`images.ts:84`) and `applyWallFinish`, exactly as `WallBackground.pick`
     (`WallBackground.tsx:58-72`) does. The picture covers the whole wall (default, ADR-146), so no `fit` is needed.
   - The viewer stays lazy and selects only (ADR-014): this glue lives in `persist`, not in the viewer, and mounts
     nothing.
3. **UI (smallest slice).** One button in the project room panel, "Room from scan", next to the shape picker; it reads
   a file, shows the measured width, depth, height and any diagnostics, and creates the room only after the user
   confirms. Every new text goes through `t()` with its Russian entry (translation rule). The feature tree is not
   touched (user 2026-11-07).

**Does `Room` change?** No. The result is `outline`, `height`, optional `walls[].image`, all existing fields
(`room.ts:48-68`). **`schemaVersion`?** No bump: nothing new is saved in the document. **Dexie?** No: pictures reuse
the images table through `saveImage` (`images.ts:97`). The scan file itself is not stored, so the models table
(ADR-076) is not touched. **ADR required?** No under CLAUDE.md ("ADRs", only model, document, Dexie schema or network
boundary): no type in `src/core/types.ts` changes, no Dexie version is added, no network request is made. An ADR
becomes required if the work later (a) keeps the scan or its footprint in the project, (b) adds wall thickness
(G-626, `GAPS.md:1986`, needs a user-given value) or (c) adds any online step. Worth confirming with the user because
the feature is large; the build flow still asks nothing else.

**Open questions for the user (ADR-010, not decided here).**

1. May the tool rotate the whole footprint by the detected main direction, and what tolerance (degrees) counts as
   "off-axis" for a single wall? No value is picked here; with no tolerance every real scan would be refused. Until
   answered, the function reports the angle of each off-axis wall and builds nothing.
2. Which pixel size per metre for wall pictures (the texture limit in `encodePicture` caps it anyway)?
3. Is the 30 MB and 500 000-triangle limit (`model3d.ts:15`) acceptable for room scans, or does a scan import get its
   own limit?
4. Which side is plan z (glTF +Z or -Z) for the scan frame; this is checked against `wallInward` and a test, not
   guessed.
