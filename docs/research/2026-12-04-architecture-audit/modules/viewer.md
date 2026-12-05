# Module audit: `src/viewer` (3D view, AR, path tracing, drag handlers, mesh editor)

Batch S2-D of the architecture audit (`goals/architecture-audit.md`). Baseline commit
`ddd58af97be690e57ab149caecd7488cc2e07fe9` (`data/baseline.json`). Read-only: no production file was changed.

How to read the labels in this document:

- **measured** — a number taken from the stage 1 data (`data/metrics.json`, `data/dependency-graph.json`; TypeScript
  compiler API, no type checker).
- **verified by reading** — the cited lines were read in this batch at the baseline commit.
- **theoretical (from reading)** — a consequence reasoned from the code. Nothing in this batch was run in a browser:
  no render count, frame time, memory or bundle size was observed. No statement here is an observed performance problem.
- **not found in the repo** — searched for and absent.

## Contents

1. [Scope and size](#1-scope-and-size)
2. [Per-file table](#2-per-file-table)
3. [Structure inside `ViewerScene.tsx`](#3-structure-inside-viewerscenetsx)
4. [Structure inside `Viewer3D.tsx`](#4-structure-inside-viewer3dtsx)
5. [Structure inside `AR.tsx`](#5-structure-inside-artsx)
6. [What selects and what edits (ADR-014 and its exceptions)](#6-what-selects-and-what-edits-adr-014-and-its-exceptions)
7. [The bridge to the stores](#7-the-bridge-to-the-stores)
8. [Re-render, rebuild and per-frame work](#8-re-render-rebuild-and-per-frame-work)
9. [Resources: creation and disposal](#9-resources-creation-and-disposal)
10. [Lazy loading and chunk boundaries](#10-lazy-loading-and-chunk-boundaries)
11. [Pipeline: from a store change to pixels](#11-pipeline-from-a-store-change-to-pixels)
12. [Event flow of each drag handler](#12-event-flow-of-each-drag-handler)
13. [AR flow](#13-ar-flow)
14. [Path-trace flow](#14-path-trace-flow)
15. [Export flows](#15-export-flows)
16. [The mesh editor (ADR-309)](#16-the-mesh-editor-adr-309)
17. [Geometry computed in the viewer (ADR-004)](#17-geometry-computed-in-the-viewer-adr-004)
18. [Duplication inside the module](#18-duplication-inside-the-module)
19. [Performance notes (all theoretical)](#19-performance-notes-all-theoretical)
20. [Extraction feasibility of the largest pieces](#20-extraction-feasibility-of-the-largest-pieces)
21. [Intended versus actual](#21-intended-versus-actual)
22. [Limitations and unverified items](#22-limitations-and-unverified-items)

## 1. Scope and size

- 22 files, 7059 lines (measured: `loc` summed over `src/viewer/*` in `data/metrics.json`). Two files hold 46 % of it:
  `src/viewer/ViewerScene.tsx` (2009) and `src/viewer/AR.tsx` (1210).
- Outside importers of the module (measured, `data/dependency-graph.json`; each also verified by reading):
  `src/ui/shell/ViewerSlot.tsx:7` (dynamic, `Viewer3D`), `src/ui/ShareDialogs.tsx:21` (dynamic, `Viewer3D`),
  `src/ui/RenderDialog.tsx:79` (dynamic, `pathtrace`; type-only at `src/ui/RenderDialog.tsx:3`),
  `src/ui/MeshEditDialog.tsx:60` (dynamic, `meshEditScene`; type-only at `src/ui/MeshEditDialog.tsx:16`),
  `src/ui/Assembly.tsx:41` and `src/ui/Output.tsx:25` (static, `renderBridge` only).
- No import cycle contains a viewer file (measured: `cycles` in `data/dependency-graph.json` has none with a
  `src/viewer/` node). `sceneGeometry.tsx` exists to keep it so (`src/viewer/sceneGeometry.tsx:1`).
- Boundaries enforced by tooling (verified by reading): the viewer imports nothing from `src/ui`
  (`eslint.config.js:42`, `tests/core-boundary.test.ts:66`) and nothing from `src/persist` (`tests/layering.test.ts:82`).
  It reaches stored data only through `src/store` (for example `src/store/libraryStore.ts:84`).

## 2. Per-file table

Columns: responsibility; exports; consumers (inside the module unless a path is given); side effects; tests that import or
read the file (`tests/` only; browser scripts under `tools/` are S2-F's scope); complexity (measured: lines, largest
cyclomatic value `cc`, longest function `fn`); refactoring candidate.

| File | Responsibility | Exports | Consumers | Side effects | Tests | Complexity (measured) | Refactoring candidate |
| ---- | -------------- | ------- | --------- | ------------ | ----- | --------------------- | --------------------- |
| <a id="f-viewer3d"></a>`src/viewer/Viewer3D.tsx` | The lazy entry: the `<Canvas>`, which scene parts mount, and the whole DOM toolbar over it (Move, Select, Adjust wall picture, Move walls, Snap, Turn, Move to, Section, Isolate, Solid walls, Clearances) | default `Viewer3D` (`src/viewer/Viewer3D.tsx:87`); re-exports everything of `ViewerScene` (`src/viewer/Viewer3D.tsx:610`) | `src/ui/shell/ViewerSlot.tsx:7`, `src/ui/ShareDialogs.tsx:21` | `window` keydown listener for R / Shift+R (`src/viewer/Viewer3D.tsx:239`); `getComputedStyle` reads (`src/viewer/Viewer3D.tsx:100`); portal into the count dock (`src/viewer/Viewer3D.tsx:600`) | `tests/view-store.test.ts:28` reads its source text; `tests/find-it/setup.tsx:29` replaces it with a stub, so no jsdom test runs it | 610 lines; one function of 522 lines with `cc` 122 (`Viewer3D`) | Yes: split toolbar from canvas composition (section 20, V1) |
| <a id="f-viewerscene"></a>`src/viewer/ViewerScene.tsx` | 36 scene and overlay components in one file (25 exported, 11 internal): the ⋯ menu and AR overlay, panels, edges, room, models, handles, ghosts, notes, lights, camera fit, quality control | 25 exported components and 2 label tables (list in section 3) | `Viewer3D.tsx` only (`src/viewer/Viewer3D.tsx:2`) | Scene mutation (`scene.environment`, clipping planes, pixel ratio), DOM writes per frame, object URL for the .glb download (`src/viewer/ViewerScene.tsx:249`), writes to three stores | `tests/view-store.test.ts:28` reads its source text only | 2009 lines; 259 functions; `Panels` 314 lines; `cc` max 31 (the per-panel callback at `src/viewer/ViewerScene.tsx:1535`) | Yes: the first split candidate (section 20, V2–V5) |
| <a id="f-ar"></a>`src/viewer/AR.tsx` | WebXR session, placement state machine, placing outline, grounding shadow, size labels, depth occlusion, light estimate, USDZ export | `useARState`, `useARFloorFound`, `useARUi`, `keepTapsForButtons`, `useARSupported`, `enterAR`, 12 overlay actions (`src/viewer/AR.tsx:579` to `src/viewer/AR.tsx:674`), `ARBridge`, `previewPlacement`, `currentPlacement`, `dimensionText`, `sizeLabels`, `arInternals`, `exportUsdz` | `ViewerScene.tsx` (`src/viewer/ViewerScene.tsx:100`), `Viewer3D.tsx` (`src/viewer/Viewer3D.tsx:62`) | About 30 module-level mutable variables (`src/viewer/AR.tsx:231` to `src/viewer/AR.tsx:274`); mutates the live scene's matrix, visibility and background; XR session; object URL (`src/viewer/AR.tsx:1192`) | `tests/ar-placement.test.tsx`, `tests/ar-walls.test.tsx`, `tests/room-surfaces-ar.test.tsx` | 1210 lines; `cc` 23 in the `useFrame` callback (`src/viewer/AR.tsx:702`); `enterAR` 79 lines | Yes (section 20, V6); "do nothing" is defensible, see there |
| <a id="f-arplace"></a>`src/viewer/arPlace.ts` | Pure AR placement maths in metres (placement, corner, wall gap, floor tracking, shadow pixels, labels, light) | 35 export statements from `src/viewer/arPlace.ts:13` to `src/viewer/arPlace.ts:309` | `AR.tsx` (`src/viewer/AR.tsx:37`) | None (pure) | `tests/ar-placement.test.tsx`, `tests/ar-walls.test.tsx` | 320 lines; `cc` 7 | No. Already the pure part of AR |
| <a id="f-axisdrag"></a>`src/viewer/axisDrag.ts` | A drag along one room axis for a DOM handle; the `previewStore` helper | `previewStore`, `useAxisDrag`, type `Axis` | `heightDrag.ts`, `modelResize.ts` | `window` pointer and key listeners while dragging (`src/viewer/axisDrag.ts:113`) | None found | 128 lines; `cc` 9 | Merge target for the shared gesture scaffold (section 18) |
| <a id="f-catalogdrop"></a>`src/viewer/catalogDrop.tsx` | Makes the 3D view a drop target of the piece list: screen point to floor point, landing preview box | `catalogDropPoint`, `CatalogDrop` | `Viewer3D.tsx` (`src/viewer/Viewer3D.tsx:339`) | Registers a module-level callback in `src/store/pieceListStore.ts:37` while mounted (`src/viewer/catalogDrop.tsx:50`) | `tests/catalog-drop-3d.test.ts` | 85 lines; `cc` 7 | No |
| <a id="f-dragglue"></a>`src/viewer/dragGlue.ts` | Glue between components and `orbiting.ts`, written to be tested without WebGL: pointer-move filter, press tracking, shadow freeze, thin edge twins | `skipDragMoves`, `trackPresses`, `useShadowFreeze`, `useThinTwins` | `Viewer3D.tsx` (`src/viewer/Viewer3D.tsx:32`), `ViewerScene.tsx` (`src/viewer/ViewerScene.tsx:133`) | Canvas and `window` listeners (`src/viewer/dragGlue.ts:67`); timers (`src/viewer/dragGlue.ts:128`) | `tests/drag-glue.test.tsx` | 174 lines; `cc` 3 | No |
| <a id="f-exportscene"></a>`src/viewer/exportScene.ts` | Export scene (.glb) from a clone of the live scene | `exportSceneGlb` | `ViewerScene.tsx` by dynamic import (`src/viewer/ViewerScene.tsx:245`) | Toggles the global rendering flag (`src/viewer/exportScene.ts:17`) | None found | 48 lines; `cc` 11 | No |
| <a id="f-explodedwhy"></a>`src/viewer/ExplodedWhy.tsx` | One visible line saying why a tool is off while Exploded 3D is on | `ExplodedWhy` | `Viewer3D.tsx` (`src/viewer/Viewer3D.tsx:396`) | None | `tests/find-it/disabled-reasons.test.tsx` | 21 lines | No |
| <a id="f-heightdrag"></a>`src/viewer/heightDrag.ts` | Height handle drag of a wall-placed piece (ADR-122) | `useHeightPreview`, `useHeightDrag` | `ViewerScene.tsx` (`src/viewer/ViewerScene.tsx:119`) | Module-level preview store (`src/viewer/heightDrag.ts:16`); calls `setItemHeight` | None found | 51 lines | No |
| <a id="f-mesheditscene"></a>`src/viewer/meshEditScene.ts` | The mesh editor's session (parse, edit, undo, export) and its own imperative canvas | `openSession`, `mountCanvas` | `src/ui/MeshEditDialog.tsx:60` | Own `WebGLRenderer`, `ResizeObserver`, canvas listeners; no store access | `tests/find-it/mesh-edit.test.tsx` (session); `tests/mesh-edit.test.ts` covers the core part | 445 lines; `openSession` 143 lines; `cc` 11 | No. Self-contained; could split session from canvas, low value |
| <a id="f-modelresize"></a>`src/viewer/modelResize.ts` | Resize handles of a display-only 3D model (ADR-102) | `useResizePreview`, `useModelResize`, type `HandleAxis` | `ViewerScene.tsx` (`src/viewer/ViewerScene.tsx:99`) | Module-level preview store; writes the project through `updateProject` (`src/viewer/modelResize.ts:45`) | None found | 54 lines | Small: replace the inline project mapping with a named store action (section 6) |
| <a id="f-orbiting"></a>`src/viewer/orbiting.ts` | "Is the camera turning" state and the orbit quality budget (what a slow drag may give up) | `setOrbiting`, `orbitMoved`, `orbitReleased`, `pressDown`, `pressMoved`, `pressWasDrag`, `isOrbiting`, `useOrbiting`, `useCameraMoving`, budget constants, `nextBudget`, `occlusionMounted`, `edgesMounted`, `orbitFrame`, `orbitStartDpr`, `orbitSkipsOcclusion`, `orbitThinEdges`, `shadowSignature`, `sameSignature`, `resetOrbitBudget` | `ViewerScene.tsx` (`src/viewer/ViewerScene.tsx:120`), `dragGlue.ts` (`src/viewer/dragGlue.ts:4`) | Module-level state: `orbiting`, `moving`, `press`, `budget`, counters (`src/viewer/orbiting.ts:14`, `src/viewer/orbiting.ts:219`); timers | `tests/orbiting.test.ts`, `tests/drag-glue.test.tsx` | 312 lines; `nextBudget` `cc` 20 | No. Pure core (`nextBudget`) already separated from state |
| <a id="f-panelresources"></a>`src/viewer/panelResources.ts` | Shared three.js objects for boards: keyed pools, material factory, merged edge lines, thin twins | `Pool`, `BoardLook`, `lookKey`, `makeMaterial`, `sizeKey`, `boxOf`, `edgePositions`, `panelMatrix`, `EdgeItem`, `SELECT`, `MergedEdges`, `ThinTwins` | `ViewerScene.tsx` (`src/viewer/ViewerScene.tsx:84`), `Viewer3D.tsx`, `catalogDrop.tsx`, `dragGlue.ts` | Allocates GPU-backed objects; owns their disposal | `tests/viewer-resources.test.ts`, `tests/orbiting.test.ts`, `tests/drag-glue.test.tsx`, `tests/enter-and-focus.test.tsx` | 303 lines; `cc` 9 | Small: `panelMatrix` repeats the JSX placement (section 18) |
| <a id="f-pathtrace"></a>`src/viewer/pathtrace.ts` | Start a path-traced still: prepare a scene copy, pick the engine, the WebGL 2 engine | types `RenderJob`, `RenderEngine`; `startRender` | `src/ui/RenderDialog.tsx:79`; `pathtraceGpu.ts` (type) | Own `WebGLRenderer`; toggles the rendering flag (`src/viewer/pathtrace.ts:55`) | `tests/audit-views.test.tsx:16` replaces it with a mock; no test runs it | 180 lines; `cc` 4 | No |
| <a id="f-pathtracegpu"></a>`src/viewer/pathtraceGpu.ts` | The WebGPU engine | `webgpuEngine` | `pathtrace.ts` by dynamic import (`src/viewer/pathtrace.ts:67`) | Own `WebGPURenderer` | None found | 76 lines | No |
| <a id="f-piecedrag"></a>`src/viewer/pieceDrag.ts` | Move mode: drag a piece or model across the floor; the scene scale `S`; the ghost and Move stores | `S`, `PieceGhost`, `useGhost`, `useMoveMode`, `usePieceDrag` | 10 viewer files import it (measured fan-in 10), most only for `S` | Module-level `ghostNow`, `moveNow` (`src/viewer/pieceDrag.ts:27`, `src/viewer/pieceDrag.ts:43`); 6 `window` listeners per gesture (`src/viewer/pieceDrag.ts:266`) | None found | 292 lines; `usePieceDrag` 213 lines; `cc` 14 | Yes, small: move `S` to its own file (section 20, V7) |
| <a id="f-renderbridge"></a>`src/viewer/renderBridge.ts` | Module-level hand-off of the live scene, a still-capture function and the "rendering" flag; imports only types from three | `SHADOW_CATCHER`, `setStage`, `getStage`, `setCapture`, `hasStill`, `captureStill`, `setRendering`, `useRendering` | 7 importers (measured), 2 of them in `src/ui` statically: `src/ui/Assembly.tsx:41`, `src/ui/Output.tsx:25` | Module-level `stage`, `capture`, `rendering` (`src/viewer/renderBridge.ts:11`) | `tests/room-surfaces-ar.test.tsx` (uses `setStage`) | 52 lines | Location only: it is app-wide bridge state living in the viewer folder (section 21) |
| <a id="f-scenegeometry"></a>`src/viewer/sceneGeometry.tsx` | Board geometry that is not a plain box (profile extrusion, crown/pelmet section, shaped worktop edge), picture UVs, the texture hook | `FRONT`, `HIGHLIGHT`, `profileGeometry`, `followUpGeometry`, `PictureGeometry`, `useTextures` | `ViewerScene.tsx` (`src/viewer/ViewerScene.tsx:138`) | Two module-level `WeakMap` caches (`src/viewer/sceneGeometry.tsx:31`, `src/viewer/sceneGeometry.tsx:77`); texture loads | None found | 269 lines; `followUpGeometry` 106 lines, `cc` 18, nesting 4 | Yes: the outline arithmetic of `followUpGeometry` is the clearest ADR-004 item (section 17) |
| <a id="f-section"></a>`src/viewer/section.ts` | Section and Isolate settings (view-only) | type `SectionAxis`, `setSection`, `useSection`, `cutAt`, `AXIS_LABEL` | `Viewer3D.tsx` (`src/viewer/Viewer3D.tsx:63`), `ViewerScene.tsx` (type) | Module-level `now` (`src/viewer/section.ts:22`) | None found | 41 lines | No |
| <a id="f-walldrag"></a>`src/viewer/wallDrag.ts` | Move walls: drag a room wall along its inward normal (ADR-308) | `useMoveWalls`, `useWallLive`, `useWallDrag` | `Viewer3D.tsx` (`src/viewer/Viewer3D.tsx:47`), `ViewerScene.tsx` (`src/viewer/ViewerScene.tsx:71`) | Module-level `mode`, `live`; commits on every step during the drag (`src/viewer/wallDrag.ts:101`) | None found in `tests/` | 170 lines; `cc` 9 | Small: use the core's `floorPoint` (section 17) |
| <a id="f-wallpicturedrag"></a>`src/viewer/wallPictureDrag.ts` | Adjust wall picture: drag the picture or a handle (ADR-146); the generic `store` helper | `store`, `useAdjustMode`, `useAdjustWall`, `usePicturePreview`, `setPictureFit`, `usePictureDrag` | `Viewer3D.tsx` (`src/viewer/Viewer3D.tsx:46`), `ViewerScene.tsx` (`src/viewer/ViewerScene.tsx:70`), `wallDrag.ts` (`src/viewer/wallDrag.ts:8`) | Module-level `adjust`, `chosen`, `preview` (`src/viewer/wallPictureDrag.ts:33`); writes the room through `setRoom` (`src/viewer/wallPictureDrag.ts:64`) | None found in `tests/` | 209 lines; `cc` 12 | Small: `store` belongs with `previewStore` (section 18) |

Test coverage in per cent is not measured (no coverage provider in the repo; `unavailable` in `data/metrics.json`).
Files with no importing test in `tests/` (verified by a search for `viewer/<name>` in `tests/` and `packages/*/tests/`):
`axisDrag`, `exportScene`, `heightDrag`, `modelResize`, `pathtraceGpu`, `pieceDrag`, `sceneGeometry`, `section`,
`wallDrag`, `wallPictureDrag`; and `Viewer3D`, `ViewerScene`, `pathtrace` are only read as text or mocked. The core
functions these files call are a separate question (S2-A, S2-F).

## 3. Structure inside `ViewerScene.tsx`

All line ranges verified by reading. The file header says the parts were "moved out of Viewer3D.tsx unchanged"
(`src/viewer/ViewerScene.tsx:1`), so the file is a container, not a design: nothing in it depends on the parts being
together except four private helpers (`useDrillItem`, `YawGroup`, `onWallAt`, `boxSegments`).

| Lines | Symbol | Concern | Reads | Writes or side effect |
| ----- | ------ | ------- | ----- | --------------------- |
| 152–385 | `sceneFileName`, `ThreeMore` | DOM: the ⋯ menu (View in AR, Export for AR, Export scene) and the whole AR overlay with its 17 buttons, portalled to `document.body` (`src/viewer/ViewerScene.tsx:275`) | `useARSupported`, `useARUi` | AR actions; `useUi.getState().setNotice` (`src/viewer/ViewerScene.tsx:226`); dynamic import of `exportScene` (`src/viewer/ViewerScene.tsx:245`); object URL create and revoke (`src/viewer/ViewerScene.tsx:249`) |
| 388–394 | `useDrillItem` | Store hook: the project piece drilled into | `project`, `editingItemId`, `drillItemId`, `selectedItemId` | none |
| 402–432 | `SelectionOutline` | Scene: 12 box edges, 3 mm outside the box | props | none |
| 440–478 | `SeamLines` | Scene: connection seams from `connectionSeams` (core) | `project`, `projectModel.pieces` | `setSeams` in the view store (`src/viewer/ViewerScene.tsx:450`) |
| 485–509 | `CountsAnchor` | Per-frame DOM placement of the count card | `selectedId`, `model`, drill item | calls `place` each frame (`src/viewer/ViewerScene.tsx:503`) |
| 512–529 | `Stage` | Bridge: hands scene and camera to `renderBridge`, registers still capture | three state | `setStage`, `setCapture` (`src/viewer/ViewerScene.tsx:515`) |
| 532–608 | `RoomLight`, `KeyLight`, `ShadowCatcher` | Realistic look: environment, sun, shadow floor | bounds | sets `scene.environment` (`src/viewer/ViewerScene.tsx:539`) |
| 611–641 | `Occlusion` | Post-processing: owns the frame's draw call at priority 1 | three state, orbit budget | `EffectComposer` (`src/viewer/ViewerScene.tsx:616`) |
| 644–765 | `ModelItems`, `ModelItemMesh` | Scene: display-only glTF models, selection and Move drag | `projectModel.models`, selection, resize preview | `selectItem`, `toggleItem` (`src/viewer/ViewerScene.tsx:741`); `loadModelScene` (`src/viewer/ViewerScene.tsx:698`) |
| 767–783 | `HANDLES`, `CUT_ACROSS`, `CUT_POSITION` | Label tables (two of them belong to the Section toolbar in `Viewer3D.tsx`) | — | `t()` at module load |
| 789–819 | `ResizeHandles` | DOM handles in the scene (drei `Html`) for model resize | box | starts `useModelResize` |
| 825–876 | `HeightHandle`, `HeightNote` | DOM handle and note for the height drag | `project`, one piece, height preview | starts `useHeightDrag` |
| 882–897 | `SectionClip` | Renderer clipping plane | props | sets `renderer.clippingPlanes` (`src/viewer/ViewerScene.tsx:888`) |
| 900–909 | `ResizeNote` | DOM note | resize preview | none |
| 915–945 | `LockAnchors` | Per-frame DOM placement of "Locked" labels | props | DOM style writes each frame (`src/viewer/ViewerScene.tsx:923`) |
| 954–1305 | `RoomWalls`, `ChosenWallBar`, `onWallAt`, `wallTurn`, `WallPatchMesh`, `PictureHandles`, `WallNote`, `SetRoomWalls`, `PictureNote`, `RoomFloor` | The room subsystem: walls with pictures, floor, obstacles, picking for two edit modes, handles, notes, value-set room copies | `project.room`, `roomWall`, solid walls, picture URLs, two preview stores | `selectRoomWall` (`src/viewer/ViewerScene.tsx:1017`); starts wall drag and picture drag |
| 1307–1366 | `Fit` | Camera: initial framing, fit requests, `OrbitControls`, press tracking | bounds, `fitRequest` | camera moves; `invalidate` |
| 1373–1411 | `OrbitQuality`, `FloorShadow` | Quality control while the camera moves | orbit state | pixel ratio, shadow-map auto update (`src/viewer/ViewerScene.tsx:1383`) |
| 1413–1726 | `Panels` | The boards: material and geometry choice, fade and focus rules, selection tint, tap and press handlers, pooling, edges | `useView`, 12 `useDesign` selectors, 2 `useUi` selectors, picture URLs | `tapPiece`, `tapItem`, `toggleItem` (`src/viewer/ViewerScene.tsx:1590`); `setLit` (`src/viewer/ViewerScene.tsx:1496`); pool sweeps |
| 1732–1766 | `PanelEdges`, `YawGroup` | Merged edge lines; yaw wrapper | props | line resolution writes (`src/viewer/ViewerScene.tsx:1738`) |
| 1768–1890 | `ZONE_COLOR`, `ZoneBoxes`, `boxSegments`, `ProblemBoxes` | Overlays from checks: clearance zones, focused problem and repair preview | `projectModel.zones`, focused problem | none |
| 1896–1904 | `yawed` | JSX helper: yaw wrapper for one panel | — | none |
| 1910–2009 | `MoveGhost`, `GhostBoxes`, `DragNote` | Move mode feedback: ghost boxes and the DOM note | ghost store, `notice` | none |

Concerns mixed in this one file (verified by reading): DOM overlay UI (`ThreeMore`, five `*Note` components, three
handle components), three.js scene content, renderer configuration, camera control, post-processing, store selection
writes, file download, and feature-specific logic for eight features (AR menu, counts, models, height, section, locks,
room, problems). `Panels` alone mixes five decisions per board: visibility (`src/viewer/ViewerScene.tsx:1531`), selection
and tint (`src/viewer/ViewerScene.tsx:1538`), fade (`src/viewer/ViewerScene.tsx:1519`), geometry kind
(`src/viewer/ViewerScene.tsx:1558`, `src/viewer/ViewerScene.tsx:1616`, `src/viewer/ViewerScene.tsx:1659`) and input
handlers (`src/viewer/ViewerScene.tsx:1583`).

## 4. Structure inside `Viewer3D.tsx`

One component, `Viewer3D`, 522 lines, cyclomatic 122 (measured). Verified by reading:

| Lines | Concern |
| ----- | ------- |
| 88–113 | View data, theme colours read from CSS (`src/viewer/Viewer3D.tsx:100`), the look, the rendering flag, the AR state, the `Fit` key (`src/viewer/Viewer3D.tsx:113`) |
| 116–130 | What is drawn: exploded or built panels, the Isolate filter (`src/viewer/Viewer3D.tsx:119`), the framed bounds (`src/viewer/Viewer3D.tsx:127`) |
| 132–190 | Count-card conditions, lock labels, AR piece sizes, the card placement callback (`src/viewer/Viewer3D.tsx:175`) |
| 192–237 | Mode flags: Move, Select, Snap, Adjust wall picture, Move walls, turn targets, Move-to ids. `moving`, `adjusting` and `movingWalls` are each a five-term condition (`src/viewer/Viewer3D.tsx:200`, `src/viewer/Viewer3D.tsx:208`, `src/viewer/Viewer3D.tsx:213`) |
| 239–253 | R / Shift+R key listener |
| 255–268 | Section span and cut, room and zones flags |
| 271–348 | The `<Canvas>` and about 20 conditionally mounted scene parts |
| 349–606 | DOM: lock labels, two toolbars (one or the other is shown) with up to 15 buttons, five notes, the empty-project message, the count card (docked or floating) |

Mixed concerns: mode arbitration between three edit modes is done by hand in three click handlers that each switch the
other two off (`src/viewer/Viewer3D.tsx:387`, `src/viewer/Viewer3D.tsx:421`, `src/viewer/Viewer3D.tsx:444`); the three
mode flags live in three different module stores (`src/viewer/pieceDrag.ts:43`, `src/viewer/wallPictureDrag.ts:33`,
`src/viewer/wallDrag.ts:12`). Nothing enforces "only one is on" except those handlers.

Props (the whole public contract of the 3D view, `src/viewer/Viewer3D.tsx:75`): `countCard`, `moveTo` (render props
supplied by `src/ui/shell/ViewerSlot.tsx:9`, so the viewer imports nothing from `src/ui`, ADR-230) and `countDock`.
Everything else comes from stores and from the `ViewOverride` context (`src/store/useView.ts:100`).

## 5. Structure inside `AR.tsx`

Verified by reading. The file marks its own sections with comment rules; the ranges below follow them.

| Lines | Concern |
| ----- | ------- |
| 85–136 | Hand-written WebXR interface types (the DOM library has none) |
| 138–219 | UI state: one `ARUi` object replaced on change (`src/viewer/AR.tsx:182`), three hooks, the `beforexrselect` handler, the support probe (`src/viewer/AR.tsx:205`) |
| 221–300 | Session state: about 30 module-level `let` variables (`src/viewer/AR.tsx:231` to `src/viewer/AR.tsx:274`), anchors |
| 302–405 | Scene surgery: hide and show scene children (`src/viewer/AR.tsx:308`, `src/viewer/AR.tsx:319`), move the scene to the placement (`src/viewer/AR.tsx:339`), place (`src/viewer/AR.tsx:350`), labels, disposal |
| 407–492 | Tap handling (`src/viewer/AR.tsx:408`), session events, `restore` (`src/viewer/AR.tsx:456`) |
| 494–677 | The exported actions: `enterAR` (`src/viewer/AR.tsx:498`) and the overlay buttons' functions |
| 679–758 | `ARBridge`: the only React component; its `useFrame` is the per-frame state machine (`src/viewer/AR.tsx:702`) |
| 760–907 | `Preview` class: the footprint outline meshes |
| 909–997 | Grounding shadow, label text, label sprites drawn on 2D canvases (`src/viewer/AR.tsx:957`) |
| 999–1156 | One-finger drag, the depth occluder with two GLSL shaders (`src/viewer/AR.tsx:1020`), light estimate |
| 1158–1210 | `exportUsdz` (`src/viewer/AR.tsx:1176`): unrelated to the session; needs only `getStage` and `displayOnly` |

Mixed concerns: (a) session lifecycle, (b) placement state machine, (c) three.js object factories, (d) GLSL, (e) a
file export. The pure maths is already out in `arPlace.ts`. State is module-level, not React: one AR session per page is
assumed, and `ARBridge` overwrites `live` on every mount (`src/viewer/AR.tsx:693`). Two mounted viewers (the editor's and
a shared item's preview) cannot both own it; the preview does not mount `ARBridge` (`src/viewer/Viewer3D.tsx:347`), which
is what keeps that safe.

The AR overlay's JSX is not in this file: it is in `ThreeMore` (`src/viewer/ViewerScene.tsx:276`), which imports 15
functions from `AR.tsx` (`src/viewer/ViewerScene.tsx:100`).

## 6. What selects and what edits (ADR-014 and its exceptions)

ADR-014: the 3D view "selects the owning space on click, but never edits geometry"
(`docs/adr-done/ADR-014-the-front-elevation-is-the-editing-surface-3d-is-a-non-autho.md:18`). Every store write in
`src/viewer` was listed by reading each file; the table is complete for the baseline commit.

### Selection and view-state writes (allowed by ADR-014)

| Write | Where | Trigger |
| ----- | ----- | ------- |
| `select(undefined)` / `selectItem(null)` | `src/viewer/Viewer3D.tsx:281` | tap on empty space |
| `tapPiece`, `tapItem`, `toggleItem` | `src/viewer/ViewerScene.tsx:1590` to `src/viewer/ViewerScene.tsx:1593` | click on a board |
| `selectItem`, `toggleItem` | `src/viewer/ViewerScene.tsx:741` | click on a model |
| `selectItem` on press in Move mode | `src/viewer/pieceDrag.ts:175` | press on a piece |
| `selectRoomWall` | `src/viewer/ViewerScene.tsx:1017`, `src/viewer/wallDrag.ts:22` | tap on a wall in Move walls; leaving the mode |
| `setMultiSelect` | `src/viewer/Viewer3D.tsx:403` | Select button |
| `setSeams`, `setLit` (view store) | `src/viewer/ViewerScene.tsx:450`, `src/viewer/ViewerScene.tsx:1496` | counts for the find-it scripts (ADR-230) |
| `setNotice` (ui store) | `src/viewer/ViewerScene.tsx:226`, `src/viewer/ViewerScene.tsx:252` | export result messages |
| `setSection`, `setSolidWalls`, `setZonesOn`, `setSnapOn` | `src/viewer/Viewer3D.tsx:520`, `src/viewer/Viewer3D.tsx:543`, `src/viewer/Viewer3D.tsx:554`, `src/viewer/Viewer3D.tsx:472` | view toggles, never saved (`src/viewer/section.ts:12`) |

### Edit paths (each needs an exception)

| # | Edit | Viewer entry | Store action | Core function | Exception ADR | Listed in CLAUDE.md |
| - | ---- | ------------ | ------------ | ------------- | ------------- | ------------------- |
| E1 | Change a count from the card over 3D | card passed in as a render prop (`src/viewer/Viewer3D.tsx:603`); the viewer only positions it (`src/viewer/ViewerScene.tsx:485`) | inside `CountStepper` in `src/ui` (not viewer code) | — | ADR-085 | yes |
| E2 | Move a piece | `src/viewer/pieceDrag.ts:223` | `dropItemAt` (`src/store/designStore.ts:626`) | `floorDrop` (`src/core/drag3d.ts:77`) | ADR-093 | yes |
| E3 | Move several selected pieces | `src/viewer/pieceDrag.ts:217` | `moveSelectionBy` (`src/store/designStore.ts:895`) | in the store action | ADR-093 extended by ADR-097 and ADR-250 (named in the code comment, `src/viewer/pieceDrag.ts:215`) | ADR-093 yes; the extension is not named |
| E4 | Turn a piece 90° (buttons, R key) | `src/viewer/Viewer3D.tsx:228`, `src/viewer/Viewer3D.tsx:249` | `turnItem` (`src/store/designStore.ts:804`) | in the store action | ADR-093 | yes |
| E5 | Move a display-only model | `src/viewer/pieceDrag.ts:212` | `dropModel` (`src/store/designRoomActions.ts:125`) | `modelDrop` (`src/core/drag3d.ts:105`) | ADR-203, item 9 (`docs/adr-done/ADR-203-keep-project-pieces-safe-while-editing-them.md:58`) | **no** |
| E6 | Turn a display-only model | `src/viewer/Viewer3D.tsx:229` | `turnModel` (`src/store/designStore.ts:783`) | `turnModelItem` (`src/core/model3d.ts:95`), unverified which the action calls | ADR-203, item 9 | **no** |
| E7 | Resize a model by handles | `src/viewer/modelResize.ts:45` | `updateProject` (`src/store/designStore.ts:574`) with a mapping written in the viewer | `dragResize` (`src/core/model3d.ts:163`) | ADR-102 | yes |
| E8 | Height of a wall-placed piece | `src/viewer/heightDrag.ts:46` | `setItemHeight` (`src/store/designStore.ts:669`) | `dragHeight`, `snapWallHeight` (core `height`), `setWallHeight` in the action | ADR-122 | yes |
| E9 | Fit or shift a wall picture; Fill wall | `src/viewer/wallPictureDrag.ts:171`, `src/viewer/Viewer3D.tsx:459` | `setRoom` (`src/store/designRoomActions.ts:52`) with a room value built in the viewer (`src/viewer/wallPictureDrag.ts:64`) | `dragPicture`, `setWallFinish` (core) | ADR-146 | yes |
| E10 | Move a room wall | `src/viewer/wallDrag.ts:101` | `editRoomWall` (`src/store/designRoomActions.ts:91`) | `moveWall` in the action; `snapStep` (core `roomEdit`) | ADR-308, decision 4: "3D drag, a new exception to ADR-014" (`docs/adr-done/ADR-308-type-the-walls-to-make-a-room-and-move-split-and-join-walls.md:31`) | **no** |
| E11 | Add a catalog item by dropping it on the 3D view | the viewer supplies only the floor point (`src/viewer/catalogDrop.tsx:50`); the add happens in `src/ui/pieceDrag.ts:6` through `viewDropHit` (`src/store/pieceListStore.ts:40`) | outside the viewer | `dropNewPiece` (core `snap`) for the preview (`src/viewer/catalogDrop.tsx:67`) | ADR-303: "Adding a piece from 3D is a new exception" (`docs/adr-done/ADR-303-drop-a-catalog-item-from-the-piece-list-onto-the-3d-view.md:19`) | **no** |

Findings (verified by reading):

1. **Every edit path has an ADR that names it an exception or widens one.** No edit path without an ADR was found.
2. **CLAUDE.md's list of exceptions is behind the code.** It names ADR-085, 093, 102, 122, 146 and 169. Three ADRs
   whose code is in the viewer are missing from it: ADR-308 (E10), ADR-303 (E11) and ADR-203 item 9 (E5, E6).
   The file `docs/architecture.md:23` is further behind: it says the viewer "only places project pieces with Move and
   Turn (ADR-093)".
3. **ADR-169 is listed as a viewer exception but has no code in the viewer.** A search of `src/viewer` for "169" and
   for "G-332" finds nothing. ADR-169 is the plan's turn handle; it lists turning by dragging in 3D as not built
   (`docs/adr-done/ADR-169-turn-a-piece-to-any-whole-degree-with-a-handle-on-the-plan.md:49`). A turn handle in
   `src/viewer`: not found in the repo.
4. **ADR-014's own verification line is stale** (`docs/adr-done/ADR-014-the-front-elevation-is-the-editing-surface-3d-is-a-non-autho.md:44`:
   "Viewer has no write path"). Implemented ADRs are not edited, so this is a note, not a defect.
5. **Two edits build the next document value inside the viewer** instead of calling a named action: E7 maps
   `proj.models` inline (`src/viewer/modelResize.ts:45` to `src/viewer/modelResize.ts:48`) and E9 rebuilds the wall
   finish (`src/viewer/wallPictureDrag.ts:57` to `src/viewer/wallPictureDrag.ts:67`). The geometry is still core's
   (`dragResize`, `setWallFinish`), so ADR-004 holds; the point is that the viewer knows the shape of `Project.models`
   and of a wall finish.
6. **E10 commits during the drag, the others commit once on release.** `editRoomWall` is called on every 10 mm step
   with `amend` (`src/viewer/wallDrag.ts:101`), so each step runs `commitProject` and a new project model; Esc restores
   by one more commit (`src/viewer/wallDrag.ts:109`). E2, E7, E8 and E9 keep the drag in a preview store and commit on
   pointer up. Recorded since review pass 4 as a named part of AUD-005 ([findings-register.md](../findings-register.md)),
   as a measured flow of MU-24 and as a conditional item of MU-25 ([migration-roadmap.md](../migration-roadmap.md));
   what a step costs was not measured.
7. **AR, export and path tracing do not edit.** AR moves and hides objects of the live three.js scene
   (`src/viewer/AR.tsx:344`, `src/viewer/AR.tsx:314`) and puts them back in `restore` (`src/viewer/AR.tsx:456`); it calls
   no store action (no `useDesign` import in `src/viewer/AR.tsx:1` to `src/viewer/AR.tsx:75`). Both exports and the path
   tracer work on a clone or on new meshes (`src/viewer/exportScene.ts:21`, `src/viewer/AR.tsx:1187`,
   `src/viewer/pathtrace.ts:81`).
8. **"Stays lazy" and "mounts only when visible" hold.** The two mount sites are `lazy(() => import(...))`
   (`src/ui/shell/ViewerSlot.tsx:7`, `src/ui/ShareDialogs.tsx:21`); the editor mounts it only while a 3D view is shown
   and the editor is the active page (`src/ui/shell/EditorWork.tsx:336`); the shared-item dialog mounts it after a
   button press (`src/ui/ShareDialogs.tsx:296`).

## 7. The bridge to the stores

The viewer has no single adapter: 12 of its 22 files import from `src/store` directly (verified by reading the imports).

### `useDesign` (the design store)

| File | Selectors (reactive) | `getState()` reads | Actions |
| ---- | -------------------- | ------------------ | ------- |
| `Viewer3D.tsx` | 18: `exploded` (`src/viewer/Viewer3D.tsx:91`), `selectedItemIds` (`src/viewer/Viewer3D.tsx:117`), `projectModel.extent`, `drillOn`, `emptyProject`, `projectModel.pieces` (`src/viewer/Viewer3D.tsx:152`), `hasPieces`, `tapping`, `multiSelect`, `setMultiSelect`, `hasPicture`, `hasWalls`, `turnId`, `turnItem`, `modelTurnId`, `turnModel`, `project.items` (`src/viewer/Viewer3D.tsx:233`), `hasRoom` | `design.id` during render (`src/viewer/Viewer3D.tsx:113`); selection on a missed tap (`src/viewer/Viewer3D.tsx:280`) | `select`, `selectItem`, `turnItem`, `turnModel`, `setMultiSelect` |
| `ViewerScene.tsx` | `Panels`: 12 (`src/viewer/ViewerScene.tsx:1431` to `src/viewer/ViewerScene.tsx:1442`, `src/viewer/ViewerScene.tsx:1455`, `src/viewer/ViewerScene.tsx:1491`); others: `project` (5 components), `projectModel.pieces`, `.models`, `.zones`, `model`, `selectedId`, `roomWall`, `notice`, one piece by id (`src/viewer/ViewerScene.tsx:828`), one item by id (`src/viewer/ViewerScene.tsx:1956`) | — | `tapPiece`, `tapItem`, `toggleItem`, `selectItem`, `selectRoomWall` |
| `pieceDrag.ts` | none | all of it (`src/viewer/pieceDrag.ts:133`, `src/viewer/pieceDrag.ts:155`, `src/viewer/pieceDrag.ts:209`) | `selectItem`, `dropModel`, `moveSelectionBy`, `dropItemAt` |
| `heightDrag.ts`, `modelResize.ts`, `wallDrag.ts`, `wallPictureDrag.ts` | none | all of it | `setItemHeight`; `updateProject`; `editRoomWall`, `selectRoomWall`; `setRoom` |
| `catalogDrop.tsx` | `project`, `projectModel.pieces` (`src/viewer/catalogDrop.tsx:62`) | — | none |
| `ExplodedWhy.tsx` | `exploded` | — | none |

All reactive selectors return a store value, a found element or a boolean; none builds an array or object inside the
selector (the `.filter` at `src/viewer/Viewer3D.tsx:156` is inside `useMemo`). This matches the "stable references" rule
of CLAUDE.md. Breadth: five components subscribe to the whole `project` object (`src/viewer/ViewerScene.tsx:389`,
`src/viewer/ViewerScene.tsx:441`, `src/viewer/ViewerScene.tsx:827`, `src/viewer/ViewerScene.tsx:1225`,
`src/viewer/catalogDrop.tsx:62`), so they re-render on any project change, including ones that do not concern them
(theoretical; each is small).

### `useView()` (the derived view)

`Viewer3D` and `Panels` both call `useView()` (`src/viewer/Viewer3D.tsx:88`, `src/viewer/ViewerScene.tsx:1428`). It
subscribes to `design`, `model`, `project`, `projectModel`, `editingItemId` and the fastener choices
(`src/store/useView.ts:201` to `src/store/useView.ts:207`) and returns one shared object per input set
(`src/store/useView.ts:129`). The viewer uses five of its fields: `mode`, `title`, `model`, `pieces`, `materials`. The
same call also derives the cut list, owned split, hardware and fixings (`src/store/useView.ts:156` to
`src/store/useView.ts:175`). Theoretical consequence: when the 3D view is the first or only mounted consumer after a
change, mounting or re-rendering the viewer pays for the cut list too; when a result panel is mounted as well, the
memo means it is derived once for both.

### Other stores read by the viewer

`useViewStore` (`fitRequest`, `setSeams`, `setLit`; `src/store/viewStore.ts:18`), `useUi` (`enteredId`, `focusLook`,
`setNotice`), `useTheme`, `useLook`, `useSolidWalls`, `useClearances`, `useSnap` and `snapIsOn`, `useFocusedProblem`,
`usePieceList` and `registerViewHit`, `useImageUrls`, `useWallPictureUrls`, `loadModelScene` (`libraryStore`),
`moveAloneIsOn`, `keepProportionsNow`, `createListeners` (`deviceValue`).

### State owned by the viewer itself (module-level, outside React and outside `src/store`)

| Owner | State | Class (requirement 8) |
| ----- | ----- | --------------------- |
| `src/viewer/pieceDrag.ts:27`, `src/viewer/pieceDrag.ts:43` | drag ghost; Move mode on/off | transient-ui |
| `src/viewer/heightDrag.ts:16`, `src/viewer/modelResize.ts:13` | drag previews | transient-ui |
| `src/viewer/wallPictureDrag.ts:33` to `src/viewer/wallPictureDrag.ts:36` | Adjust mode, chosen wall, picture preview | transient-ui |
| `src/viewer/wallDrag.ts:12`, `src/viewer/wallDrag.ts:14` | Move walls mode, live wall move | transient-ui |
| `src/viewer/section.ts:22` | Section and Isolate | transient-ui |
| `src/viewer/renderBridge.ts:11`, `src/viewer/renderBridge.ts:12`, `src/viewer/renderBridge.ts:25` | live scene and camera, rendering flag, capture function | rendering |
| `src/viewer/orbiting.ts:14`, `src/viewer/orbiting.ts:61`, `src/viewer/orbiting.ts:93`, `src/viewer/orbiting.ts:219` | orbiting, camera moving, last press, quality budget | rendering |
| `src/viewer/AR.tsx:179`, `src/viewer/AR.tsx:231` to `src/viewer/AR.tsx:274` | AR UI state and session state | rendering / transient-ui |
| `src/viewer/sceneGeometry.tsx:31`, `src/viewer/sceneGeometry.tsx:77`, `src/viewer/panelResources.ts:117` | geometry caches keyed by `Panel` or geometry | derived |

These survive unmounting the 3D view on purpose (for example Move stays on, `src/viewer/pieceDrag.ts:41`). They are
also reachable from `src/ui`: `renderBridge` is imported statically by two ui files (section 1). S2-B owns the
state-ownership JSON; these rows are for it.

## 8. Re-render, rebuild and per-frame work

Everything in this section is verified by reading for what the code does, and **theoretical (from reading)** for any
cost. Render frequency and recalculation frequency are not measured (`unavailable` in `data/metrics.json`; a browser
measurement is outside this batch).

### What re-renders `Viewer3D`

Any change of: the 18 `useDesign` selectors of section 7; the `useView` inputs; theme, look, rendering flag, AR state
(`src/viewer/Viewer3D.tsx:92` to `src/viewer/Viewer3D.tsx:98`); Section (`src/viewer/Viewer3D.tsx:116`); Move, Snap,
Adjust, chosen wall, Move walls, Solid walls, Clearances (`src/viewer/Viewer3D.tsx:197` to
`src/viewer/Viewer3D.tsx:268`); local `moveToOpen`. No child of `Viewer3D` is wrapped in `React.memo` (a search of
`src/viewer` for `memo(` finds nothing), so each re-render of `Viewer3D` re-runs every mounted scene component,
`Panels` included.

Pointer moves during a drag do **not** re-render `Viewer3D`: the ghost and the previews are module stores read only by
the ghost and note components (`src/viewer/pieceDrag.ts:26`, `src/viewer/axisDrag.ts:10`). Orbiting does not either:
the orbit state is read by `OrbitQuality` and `FloorShadow` only (`src/viewer/ViewerScene.tsx:1374`,
`src/viewer/ViewerScene.tsx:1406`), and the pixel ratio is set on the renderer, not through canvas state, for that reason
(`src/viewer/ViewerScene.tsx:1378`).

### What rebuilds geometry and materials

| Object | Built at | Rebuilt when | Key |
| ------ | -------- | ------------ | --- |
| The panel list | `src/viewer/Viewer3D.tsx:119` | `exploded`, the whole `view` object, `isolating`, `selectedIds` change. Exploded: `explode(view.pieces)` runs again on every new view object | `useMemo` deps |
| Board box geometry | `src/viewer/panelResources.ts:112` | a size not in the pool appears; unused sizes are disposed after each commit (`src/viewer/ViewerScene.tsx:1692`) | `w x h x d` (`src/viewer/panelResources.ts:109`) |
| Board material | `src/viewer/panelResources.ts:85` | a look not in the pool appears (colour, map, fade, finish, side, back); a selection tint is a different key (`src/viewer/ViewerScene.tsx:1552`) | `lookKey` (`src/viewer/panelResources.ts:77`) |
| Profile extrusion | `src/viewer/sceneGeometry.tsx:34` | a new `Panel` object (the cache is keyed by object identity, `src/viewer/sceneGeometry.tsx:31`) | `WeakMap<Panel>` |
| Crown, pelmet, shaped worktop edge | `src/viewer/sceneGeometry.tsx:123` | a new `Panel` object | `WeakMap<Panel>` (`src/viewer/sceneGeometry.tsx:77`) |
| Picture geometry (own UVs) | `src/viewer/sceneGeometry.tsx:232` | `p` or `img` identity changes | `useMemo` |
| Textures | `src/viewer/sceneGeometry.tsx:253` | the URL map identity or `repeat` changes | `useMemo` |
| Merged edge lines | `src/viewer/panelResources.ts:204` | `panels` identity, `showFronts`, or the per-panel style string changes (`src/viewer/ViewerScene.tsx:1715`) | hand-rolled deps compare (`src/viewer/panelResources.ts:205`) |
| Thin twins of the edges | `src/viewer/dragGlue.ts:163` | the `lines` array identity changes | effect deps |
| Wall patch plane | `src/viewer/ViewerScene.tsx:1100` | patch width, height or picture rectangle changes | `useMemo` |
| Room floor shape | `src/viewer/ViewerScene.tsx:1268` | outline identity or the picture rectangle's four numbers change | `useMemo` (deps written by hand, `src/viewer/ViewerScene.tsx:1284`) |
| Model outline | `src/viewer/ViewerScene.tsx:712` | model size changes | `useMemo` |
| Model scene clone | `src/viewer/ViewerScene.tsx:706` | the loaded scene changes | `useMemo` |
| Occlusion composer | `src/viewer/ViewerScene.tsx:615` | renderer, scene or camera changes | `useMemo` |
| Seam points | `src/viewer/ViewerScene.tsx:443`, `src/viewer/ViewerScene.tsx:453` | `project`, `pieces` or `only` change; the `Line` is re-keyed by all its points (`src/viewer/ViewerScene.tsx:470`) | `useMemo` + key |

Whether `buildModel` and `buildProjectModel` return new `Panel` objects for unchanged boards was left open by this
batch. Answered in review pass 4 by reading (the reviewer's answer for the project case was checked against the code
and is corrected here):

- **A single piece.** `buildModel` has no cache and returns new objects on every call: the generators build the
  panels and `src/core/build.ts:42` maps them into a new array (`src/core/build.ts:22` is the function). Every
  `commit` stores a new model (`src/store/designStore.ts:184`), so after each edit of a piece every profiled board
  misses `geoCache` (`src/viewer/sceneGeometry.tsx:31`) and every crown, pelmet or shaped worktop edge misses
  `followCache` (`src/viewer/sceneGeometry.tsx:77`), and its extruded geometry is made again.
- **A project.** `placeItem` keeps the placed piece of an unchanged item (`src/core/projectPlace.ts:179`,
  `src/core/projectPlace.ts:197`), but the panels the viewer gets are not those objects: `buildProjectModel` copies
  every placed panel into a new object on every call to give it the project's material key
  (`src/core/projectModel.ts:130`), and the viewer draws `view.model.panels` or `view.pieces`
  (`src/viewer/Viewer3D.tsx:120`), which are those copies. So the placement cache saves the build, not the panel
  identity: after every project commit, a wall-drag step included, every profiled and shaped board of every piece
  misses both caches. (Review pass 4 stated that in project mode the caches can hit for unchanged items; the copy
  on `src/core/projectModel.ts:130` shows they cannot.)
- **What the caches still do.** They hit on every re-render that happens between two commits (a selection, a toolbar
  toggle, a hover), which is the case P1 of section 19 relies on.
- **Disposal.** No `dispose()` call for a replaced cached geometry was found in `src/viewer/sceneGeometry.tsx` (its
  two calls, on lines 247 and 267, are for picture geometry and textures). The mesh keeps its key
  (`src/viewer/ViewerScene.tsx:1632`), so the replaced geometry is not freed by an unmount either; whether the
  renderer library frees a geometry that is no longer drawn was not read (section 22).

This is a code-evident fact; its cost (time to extrude again per commit, GPU buffers held) was not measured. It is
recorded as a named part of AUD-004, as a count and a browser measurement of MU-24 and as a conditional item of MU-25.
Box-shaped boards are not affected: their geometry comes from the pool by size (`src/viewer/panelResources.ts:109`).

### What runs per drawn frame (`useFrame`)

The canvas is `frameloop="demand"` (`src/viewer/Viewer3D.tsx:274`): a frame is drawn only after `invalidate()` or a
React commit inside the canvas. Seven `useFrame` callbacks exist:

| Callback | Work per frame |
| -------- | -------------- |
| `CountsAnchor` (`src/viewer/ViewerScene.tsx:503`) | one vector projection, then DOM reads (`offsetWidth`, `clientWidth`) and a style write in `placeCard` (`src/viewer/Viewer3D.tsx:183`) |
| `Occlusion` (`src/viewer/ViewerScene.tsx:635`, priority 1) | draws the frame: composer with GTAO, or a plain render in AR or when the budget skips it |
| `LockAnchors` (`src/viewer/ViewerScene.tsx:923`) | one projection and a style write per locked piece; sizes read once (`src/viewer/ViewerScene.tsx:934`) |
| `OrbitQuality` (`src/viewer/ViewerScene.tsx:1389`) | while orbiting: `orbitFrame` and possibly `setPixelRatio` |
| `FloorShadow` (`src/viewer/ViewerScene.tsx:1409`) | runs a queued thaw callback (`src/viewer/dragGlue.ts:136`) |
| `PanelEdges` (`src/viewer/ViewerScene.tsx:1747`) | toggles `visible` on the edge lines and twins |
| `ARBridge` (`src/viewer/AR.tsx:702`) | only in an XR frame: hit tests, anchor pose, drag, depth upload, light estimate |

In addition drei's `ContactShadows` with `frames={Infinity}` (`src/viewer/ViewerScene.tsx:1410`) redraws the floor
shadow in every drawn frame unless frozen; the freeze exists for that reason (`src/viewer/ViewerScene.tsx:1399`).

## 9. Resources: creation and disposal

Verified by reading. "Disposed" means a `dispose()` call exists on the path; whether GPU memory is actually freed was
not observed.

| Resource | Created | Disposed | Verdict |
| -------- | ------- | -------- | ------- |
| Pooled board materials and box geometries | `src/viewer/ViewerScene.tsx:1500` | swept after every commit (`src/viewer/ViewerScene.tsx:1692`), cleared on unmount (`src/viewer/ViewerScene.tsx:1696`); `Pool.sweep` (`src/viewer/panelResources.ts:44`) | covered; tested by `tests/viewer-resources.test.ts` |
| Merged edge lines | `src/viewer/panelResources.ts:222` | on rebuild and on unmount (`src/viewer/panelResources.ts:234`, `src/viewer/ViewerScene.tsx:1736`) | covered |
| Thin twins | `src/viewer/panelResources.ts:257` | effect cleanup (`src/viewer/dragGlue.ts:167`) | covered |
| Edge outlines (`EdgesGeometry` temp) | `src/viewer/panelResources.ts:121` | at once (`src/viewer/panelResources.ts:123`) | covered |
| Picture geometry | `src/viewer/sceneGeometry.tsx:232` | `src/viewer/sceneGeometry.tsx:247` | covered |
| Textures (boards, walls, floor) | `src/viewer/sceneGeometry.tsx:259` | `src/viewer/sceneGeometry.tsx:267` | covered |
| Object URLs for stored pictures | `src/store/useImageUrls.ts:15` | ref-counted: revoked when the last user releases (`src/store/refCountedUrls.ts:39`), or right after loading when already released (`src/store/refCountedUrls.ts:27`) | covered |
| Wall patch plane, floor shape, model outline | `src/viewer/ViewerScene.tsx:1101`, `src/viewer/ViewerScene.tsx:1269`, `src/viewer/ViewerScene.tsx:712` | `src/viewer/ViewerScene.tsx:1113`, `src/viewer/ViewerScene.tsx:1285`, `src/viewer/ViewerScene.tsx:713` | covered (the inner `BoxGeometry` at `src/viewer/ViewerScene.tsx:712` is never disposed; it is never drawn, so it holds no GPU buffer: JS memory only) |
| Environment texture | `src/viewer/ViewerScene.tsx:538` | `src/viewer/ViewerScene.tsx:546` | covered |
| **Profile extrusions** | `src/viewer/sceneGeometry.tsx:49` | **no `dispose()` found**; held only by a `WeakMap` (`src/viewer/sceneGeometry.tsx:31`) | **gap (theoretical)**: garbage collection frees the JS object but a drawn geometry's GPU buffers are released by `dispose()`; a design with profiled boards leaves one undisposed geometry per replaced `Panel` |
| **Crown / pelmet / shaped-edge geometry** | `src/viewer/sceneGeometry.tsx:129`, `src/viewer/sceneGeometry.tsx:223` | **no `dispose()` found**, including the three parts merged at `src/viewer/sceneGeometry.tsx:223` (never drawn themselves) | **gap (theoretical)**, same reasoning |
| Occlusion composer | `src/viewer/ViewerScene.tsx:616` | `composer.dispose()` (`src/viewer/ViewerScene.tsx:630`) | partial (theoretical): three 0.187's `EffectComposer.dispose` frees its two render targets and copy pass (read in `node_modules/three/examples/jsm/postprocessing/EffectComposer.js`, lines 354–361) and does not call `dispose` on the added `GTAOPass` and `OutputPass` |
| Model scene clone | `src/viewer/ViewerScene.tsx:706` | none needed: the clone shares geometry and materials with the cached parse (`src/persist/models.ts:98`) | covered here; the cache's own lifetime is S2-B's scope |
| Inline JSX geometries and materials (`<boxGeometry>`, `<meshBasicMaterial>` …) | many, for example `src/viewer/ViewerScene.tsx:855` | by react-three-fiber on unmount (library behaviour, not read in this batch) | unverified |
| AR preview, shadow, labels, occluder, depth texture | `src/viewer/AR.tsx:552`, `src/viewer/AR.tsx:914`, `src/viewer/AR.tsx:957`, `src/viewer/AR.tsx:1048` | `src/viewer/AR.tsx:392`, `src/viewer/AR.tsx:478`, `src/viewer/AR.tsx:895`, `src/viewer/AR.tsx:1092` | covered |
| .glb and .usdz object URLs | `src/viewer/ViewerScene.tsx:249`, `src/viewer/AR.tsx:1192` | timed revoke: 1 s and 60 s (`src/viewer/ViewerScene.tsx:251`, `src/viewer/AR.tsx:1203`) | covered |
| Path-trace renderer and tracer | `src/viewer/pathtrace.ts:129`, `src/viewer/pathtraceGpu.ts:15` | `job.dispose` (`src/viewer/pathtrace.ts:172`, `src/viewer/pathtraceGpu.ts:69`), called by the dialog (`src/ui/RenderDialog.tsx:62`) | covered. The WebGL engine also forces context loss (`src/viewer/pathtrace.ts:177`); the WebGPU one does not |
| Path-trace scene extras: gradient environment, floor material | `src/viewer/pathtrace.ts:82`, `src/viewer/pathtrace.ts:114` | no `dispose()` found | small gap (theoretical): one texture and one material per render |
| Last render object URL | `src/ui/RenderDialog.tsx:101` | revoked when replaced (`src/store/uiStore.ts:130`) | covered |
| Mesh editor: parsed model, renderer, helper | `src/viewer/meshEditScene.ts:172`, `src/viewer/meshEditScene.ts:331`, `src/viewer/meshEditScene.ts:423` | `src/viewer/meshEditScene.ts:303`, `src/viewer/meshEditScene.ts:428` to `src/viewer/meshEditScene.ts:443`; the dialog calls both (`src/ui/MeshEditDialog.tsx:82`, `src/ui/MeshEditDialog.tsx:131`) | covered |
| Window listeners of the four drag hooks | `src/viewer/pieceDrag.ts:266`, `src/viewer/axisDrag.ts:113`, `src/viewer/wallDrag.ts:152`, `src/viewer/wallPictureDrag.ts:191` | a `cleanup` ref run on end and on unmount (`src/viewer/pieceDrag.ts:125`, `src/viewer/axisDrag.ts:52`, `src/viewer/wallDrag.ts:55`, `src/viewer/wallPictureDrag.ts:99`) | covered. One exception path: the second-finger `resume` listeners of `pieceDrag` remove themselves only on the first finger's up or cancel (`src/viewer/pieceDrag.ts:239`); an unmount in between leaves them until then |

## 10. Lazy loading and chunk boundaries

Verified by reading the imports. Chunk sizes were not measured by this batch but are measured in stage 1
([complexity-metrics.md](../complexity-metrics.md), section 7.2; corrected in review pass 4, which found this
paragraph saying they were not measured at all): in the audit build ([limitations.md](../limitations.md), L32)
`three` is 1 661 533 bytes (444 995 gzip), `react-three` 180 333 (57 574), `Viewer3D` 82 834 (29 734) and `Line2`
43 959 (13 306), together 1 968 659 bytes, 545 609 gzip; `pathtrace` is 208 432 and `pathtraceGpu` 280 802. Only the
per-module contribution inside a chunk is `unavailable` in `data/metrics.json`. "The 3D view is first shown" in the
first row below is at once on a wide screen: from 1500 px the editor opens with 3D beside the drawing
(`src/ui/viewChoice.ts:30`, `src/ui/shell/EditorWork.tsx:336`). All of these chunks are precached by the service
worker (`vite.config.ts:47`; the repository's test asserts it for three of them, `tests/precache.test.ts:34` to
`tests/precache.test.ts:36`).

| Boundary | Where | Loaded when |
| -------- | ----- | ----------- |
| The viewer (`Viewer3D` and everything it imports statically: `ViewerScene`, `AR`, all drag files, `panelResources`, `sceneGeometry`, drei, fiber, three and five `three/examples` modules, `src/viewer/ViewerScene.tsx:39`) | `src/ui/shell/ViewerSlot.tsx:7`, `src/ui/ShareDialogs.tsx:21` | the 3D view is first shown |
| `exportScene` (GLTFExporter) | `src/viewer/ViewerScene.tsx:245` | Export scene is pressed |
| `USDZExporter` | `src/viewer/AR.tsx:1180` | Export for AR is pressed |
| `pathtrace` (three-gpu-pathtracer) | `src/ui/RenderDialog.tsx:79` | Start in the render dialog |
| `pathtraceGpu` (`three/webgpu`, `three-gpu-pathtracer/webgpu`) | `src/viewer/pathtrace.ts:67` | a render starts with the WebGPU engine |
| `meshEditScene` | `src/ui/MeshEditDialog.tsx:60`; the dialog itself is lazy (`src/ui/Models3D.tsx:44`) | Edit meshes opens |
| glTF reader (`GLTFLoader`) | `src/persist/models.ts:21`, `src/ui/MeshEditDialog.tsx:67` | a model is imported, shown or edited |

- Named vendor chunks: every module under `node_modules/three/` goes to `three`, `@react-three/*` (fiber and drei) to
  `react-three` (`vite.config.ts:9`, `vite.config.ts:10`). Theoretical consequence, not checked against a build: the
  dynamically imported `three/examples` exporters and `three/webgpu` match the same pattern, so they would be placed in
  the one `three` chunk rather than in chunks of their own, and the dynamic imports above then defer only the app-side
  wrapper code. `three-gpu-pathtracer` and `three-mesh-bvh` match no pattern and follow their importer.
- The guard `tests/bundle-boundary.test.ts:26` checks that the `index` chunk has no `WebGLRenderer` and no static import
  of a `three-` or `react-three-` chunk (`tests/bundle-boundary.test.ts:30`). It runs only when `dist/` exists
  (`tests/bundle-boundary.test.ts:21`). It does not check the path tracer or the mesh editor chunk.
- `renderBridge.ts` is statically imported by `src/ui/Assembly.tsx:41` and `src/ui/Output.tsx:25`. It imports only
  types from three (`src/viewer/renderBridge.ts:2`), so this does not pull three into `index` (verified by reading the
  import; the built chunk was not inspected).
- `xatlas-web` is a dependency (`package.json:50`) with **no import found in the repo**: a search of all `.ts`, `.tsx`,
  `.mjs` and `.js` files outside `node_modules` finds the name only in `package.json`. It is a peer dependency of
  `three-gpu-pathtracer` (`pnpm-lock.yaml:2836`; corrected after review pass 2, see BLOAT-030 in
  [../code-bloat-audit.md](../code-bloat-audit.md)), so it stays declared while the path tracer stays.
- Version drift in a comment: `src/viewer/pathtraceGpu.ts:6` says three-gpu-pathtracer 0.0.27; `package.json:48`
  pins 0.0.28.

## 11. Pipeline: from a store change to pixels

Ordered, with `file:symbol` at each step, for the usual case "a design or project value changes". Verified by reading;
this list is the source for the `render-recalc-pipeline` diagram.

1. **Action.** A store action computes the next document and model synchronously: `src/store/designStore.ts:commitProject`
   (`src/store/designStore.ts:310`) calls `buildProjectModel`; design actions call `buildModel`
   (`src/core/build.ts:22`). The store now holds `design`, `model`, `project`, `projectModel` (S2-B has the detail).
2. **Subscription.** Zustand notifies the selectors. In the viewer: `src/store/useView.ts:useView`
   (`src/store/useView.ts:199`) inside `Viewer3D` and `Panels`, plus the direct selectors of section 7.
3. **View derivation.** `src/store/useView.ts:viewOf` (`src/store/useView.ts:129`) returns the shared `ViewData` or
   calls `makeView` (`src/store/useView.ts:137`), which also derives cut list and hardware.
4. **Viewer render.** `src/viewer/Viewer3D.tsx:Viewer3D` re-renders: `panels` memo (`src/viewer/Viewer3D.tsx:119`,
   `explode` when exploded), `bounds` memo (`src/viewer/Viewer3D.tsx:127`), mode flags, and the JSX of the canvas
   children (`src/viewer/Viewer3D.tsx:271`).
5. **Panel mapping.** `src/viewer/ViewerScene.tsx:Panels` (`src/viewer/ViewerScene.tsx:1413`) runs for every panel:
   visibility filter (`src/viewer/ViewerScene.tsx:1531`), look → `materialFor` → `Pool.get` / `makeMaterial`
   (`src/viewer/ViewerScene.tsx:1506`), geometry choice → `boxFor` / `profileGeometry` / `followUpGeometry` /
   `PictureGeometry` (`src/viewer/ViewerScene.tsx:1558`, `src/viewer/ViewerScene.tsx:1598`), an edge item with
   `panelMatrix` (`src/viewer/ViewerScene.tsx:1572`), and one `<mesh>` element wrapped by `yawed`
   (`src/viewer/ViewerScene.tsx:1896`).
6. **Edges.** `src/viewer/ViewerScene.tsx:PanelEdges` → `src/viewer/panelResources.ts:MergedEdges.update`
   (`src/viewer/panelResources.ts:204`): returns the old lines when the deps are equal, else disposes and merges again.
7. **Other scene parts** render from their own selectors: `RoomWalls` (`src/viewer/ViewerScene.tsx:954`, geometry from
   `roomDisplayBoxes`, `splitSpan`), `ModelItems` (`src/viewer/ViewerScene.tsx:644`), `SeamLines`, `ZoneBoxes`,
   `ProblemBoxes`, `CatalogDrop`.
8. **Reconcile.** react-three-fiber's reconciler applies the element diff to the three.js scene graph (create, update,
   remove objects) and asks for a frame (library behaviour, not read in this batch).
9. **Commit effects.** Pool sweep (`src/viewer/ViewerScene.tsx:1692`); thin twins rebuilt when the lines changed
   (`src/viewer/dragGlue.ts:160`); line resolution set and `invalidate()` (`src/viewer/ViewerScene.tsx:1737`);
   `setSeams`, `setLit`; `ARBridge` stores the new bounds (`src/viewer/AR.tsx:692`); `KeyLight` target
   (`src/viewer/ViewerScene.tsx:561`).
10. **Async arrivals** each call `invalidate()` or set state: textures (`src/viewer/sceneGeometry.tsx:259`), picture
    URLs (`src/store/useImageUrls.ts:33`), model scenes (`src/viewer/ViewerScene.tsx:698`).
11. **Frame, before draw.** The `useFrame` callbacks of section 8 run: `OrbitQuality`, `CountsAnchor`, `LockAnchors`,
    `FloorShadow`, `PanelEdges`.
12. **Draw.** Realistic look and not rendering a picture: `src/viewer/ViewerScene.tsx:Occlusion` draws through the
    composer (`src/viewer/ViewerScene.tsx:635`). Otherwise react-three-fiber's default render draws; in the Simple look
    drei `ContactShadows` draws its own pass (`src/viewer/ViewerScene.tsx:1410`).
13. **Idle.** No further frame until the next `invalidate()` (`src/viewer/Viewer3D.tsx:274`).

Variants: camera orbit skips steps 1–10 (OrbitControls `onChange` → `src/viewer/dragGlue.ts:79` →
`src/viewer/orbiting.ts:68`, then frames). A drag preview skips steps 1–5: the module store notifies only the ghost and
note components (`src/viewer/ViewerScene.tsx:1911`, `src/viewer/ViewerScene.tsx:1983`).

## 12. Event flow of each drag handler

Verified by reading. Common to all: the press handler adds listeners on `window`, the pointer is turned into a ray with
a `Raycaster` and into millimetres, a core function computes the result, a module store shows the preview, a store action
commits. Esc, a second pointer and `pointercancel` drop the drag.

| Drag | Pointer event → handler | Screen → mm | Core function | Preview | Store action | Commit timing |
| ---- | ----------------------- | ----------- | ------------- | ------- | ------------ | ------------- |
| Move piece | mesh `onPointerDown` (`src/viewer/ViewerScene.tsx:1595`) → `press` (`src/viewer/pieceDrag.ts:147`) → `onMove` (`src/viewer/pieceDrag.ts:191`) → `onUp` (`src/viewer/pieceDrag.ts:202`) | `toFloor` (`src/viewer/pieceDrag.ts:104`) → `floorPoint` (`src/core/drag3d.ts:36`) | `floorDrop` (`src/core/drag3d.ts:77`), `isLocked`, `moveBlocked` for the ghost (`src/viewer/pieceDrag.ts:141`) | `setGhost` → `MoveGhost`, `DragNote` | `dropItemAt` (`src/viewer/pieceDrag.ts:223`), which calls `floorDrop` again (`src/store/designStore.ts:631`) | once, on release |
| Move several | same | same | none in the viewer for the block | ghost of the pressed piece only | `moveSelectionBy` (`src/viewer/pieceDrag.ts:217`) | once |
| Move model | group `onPointerDown` (`src/viewer/ViewerScene.tsx:733`) → same `press` | same | `modelDrop` (`src/core/drag3d.ts:105`) | ghost box (`src/viewer/ViewerScene.tsx:1915`) | `dropModel` (`src/viewer/pieceDrag.ts:212`), which calls `modelDrop` again (`src/store/designRoomActions.ts:129`) | once |
| Resize model | DOM button `onPointerDown` (`src/viewer/ViewerScene.tsx:811`) → `useModelResize` (`src/viewer/modelResize.ts:26`) → `useAxisDrag` (`src/viewer/axisDrag.ts:67`) | `along` (`src/viewer/axisDrag.ts:55`) → `axisPoint` (`src/core/drag3d.ts:51`) | `dragResize` (`src/core/model3d.ts:163`) | `preview.set` → `ModelItems`, `ResizeNote` | `updateProject` (`src/viewer/modelResize.ts:45`) | once |
| Height | DOM button (`src/viewer/ViewerScene.tsx:844`) → `useHeightDrag` (`src/viewer/heightDrag.ts:26`) → `useAxisDrag` | same | `dragHeight`, `snapWallHeight` (`src/viewer/heightDrag.ts:35`) | `preview.set` → `HeightHandle`, `HeightNote` | `setItemHeight` (`src/viewer/heightDrag.ts:46`) | once |
| Wall picture | wall patch `onPointerDown` (`src/viewer/ViewerScene.tsx:1020`) or DOM handle (`src/viewer/ViewerScene.tsx:1185`) → `usePictureDrag` (`src/viewer/wallPictureDrag.ts:75`) | `onWall` (`src/viewer/wallPictureDrag.ts:102`) → `wallPlanePoint` (core) | `dragPicture` (`src/viewer/wallPictureDrag.ts:149`) | `preview.set` → `RoomWalls`, `PictureNote` | `setPictureFit` → `setRoom` (`src/viewer/wallPictureDrag.ts:64`) | once |
| Move wall | wall patch `onPointerDown` (`src/viewer/ViewerScene.tsx:1018`) → `useWallDrag` (`src/viewer/wallDrag.ts:35`) | `onFloor` (`src/viewer/wallDrag.ts:58`): ray and floor plane intersected **in the viewer**, not through `floorPoint` | `wallInward`, `wallLength`, `snapStep`; `moveWall` inside the action | `live.set` → `WallNote` | `editRoomWall('move', …, { base, amend })` (`src/viewer/wallDrag.ts:101`) | **on every step**; restore by another commit |
| Catalog drop | the piece list's drag (in `src/ui`) → `viewDropHit` (`src/store/pieceListStore.ts:40`) → the registered callback (`src/viewer/catalogDrop.tsx:50`) | `catalogDropPoint` (`src/viewer/catalogDrop.tsx:26`) → `floorPoint` | `dropNewPiece` for the preview (`src/viewer/catalogDrop.tsx:67`) | box mesh (`src/viewer/catalogDrop.tsx:75`) | in `src/ui/pieceDrag.ts` (not viewer code) | once |
| Orbit (not an edit) | OrbitControls on the canvas (`src/viewer/ViewerScene.tsx:1351`) → `trackPresses` (`src/viewer/dragGlue.ts:47`) | — | — | — | none | — |

Notes: `dropItemAt` and `dropModel` repeat the core call the ghost already made, from the same inputs (a redundant
computation by design: the action does not trust the caller). The click that follows a press is suppressed by
`drag.clicked()` and `pressWasDrag()` (`src/viewer/ViewerScene.tsx:1587`). While a pointer is down, the canvas does not
raycast on move (`src/viewer/dragGlue.ts:36`).

## 13. AR flow

Verified by reading.

1. `ARBridge` mounts inside the canvas and stores `gl`, `scene`, `bounds`, `pieces` in the module variable `live`
   (`src/viewer/AR.tsx:692`). Not mounted in a shared item's preview (`src/viewer/Viewer3D.tsx:347`).
2. `useARSupported` asks `navigator.xr.isSessionSupported('immersive-ar')` once per page (`src/viewer/AR.tsx:205`); the
   ⋯ menu shows View in AR only then (`src/viewer/ViewerScene.tsx:204`).
3. **Enter**: `enterAR(overlay)` (`src/viewer/AR.tsx:498`) requests the session with `hit-test` required and
   `dom-overlay`, `anchors`, `depth-sensing`, `light-estimation` optional (`src/viewer/AR.tsx:503`), hands it to
   `renderer.xr` (`src/viewer/AR.tsx:522`), requests hit-test sources (centre, two side rays, touch), adds the
   `Preview`, hides every scene child that is not AR's own (`src/viewer/AR.tsx:308`), clears the background, sets state
   `placing`.
4. **Placing, per XR frame** (`src/viewer/AR.tsx:723`): nearest hit → `isFloorPose` → `trackFloor` / `steady` →
   smoothed `spot`; in corner mode the wall rays → `wallsCorner`; `preview.update`; a queued tap → `onTap`
   (`src/viewer/AR.tsx:408`).
5. **Tap**: `placeAt` or `cornerPlacement` + `withWallGap` (all in `arPlace.ts`) → `place` (`src/viewer/AR.tsx:350`):
   shows the scene, hides display-only meshes, adds shadow, labels and occluder, calls `apply` which writes the scene's
   matrix (`src/viewer/AR.tsx:345`); state `placed`.
6. **Placed, per XR frame** (`src/viewer/AR.tsx:707`): anchor pose → `anchorDelta` → `apply`; `dragFrame`
   (`src/viewer/AR.tsx:1006`); `occlusionFrame` (`src/viewer/AR.tsx:1077`); `lightFrame` (`src/viewer/AR.tsx:1126`).
7. **Overlay buttons** (`src/viewer/ViewerScene.tsx:281`) call `nudgeAR`, `turnAR`, `turnARStep`, `stepARWallGap`,
   `cycleARSizes`, `toggleAROcclusion`, `placeARAgain`, `exitAR`; each changes `placement` or `ui` and calls `apply`.
8. **Exit**: `exitAR` ends the session; the session's `end` event calls `restore` (`src/viewer/AR.tsx:563`), which
   cancels sources, drops anchors, removes and disposes AR objects, shows what was hidden, resets the scene matrix and
   state (`src/viewer/AR.tsx:456`). `ARBridge` unmounting also exits (`src/viewer/AR.tsx:697`).

Coupling to the rest of the viewer: AR decides what is "display only" by whether an object has its own `raycast`
property (`src/viewer/AR.tsx:305`); the path tracer uses the same test (`src/viewer/pathtrace.ts:100`). So
`raycast={() => null}` on a mesh in `ViewerScene.tsx` carries two meanings: "not pickable" and "not furniture". This
convention is undocumented outside those two comments and is not enforced by a type or a test found in this batch.
While AR is on, `Occlusion` and `OrbitQuality` step aside by checking `gl.xr.isPresenting`
(`src/viewer/ViewerScene.tsx:637`, `src/viewer/ViewerScene.tsx:1383`) and `FloorShadow` is unmounted
(`src/viewer/Viewer3D.tsx:300`).

## 14. Path-trace flow

Verified by reading.

1. `RenderDialog` is statically part of the app (`src/ui/App.tsx:13`); it detects the engine with
   `detectEngine` (`src/shared/renderSupport.ts:36`) and WebGL 2 with `hasWebGL2` (`src/shared/renderSupport.ts:13`).
2. Start → `import('../viewer/pathtrace')` → `startRender` (`src/ui/RenderDialog.tsx:79`).
3. `startRender` (`src/viewer/pathtrace.ts:49`): `getStage()` (throws "Open the 3D view first." without a mounted
   viewer), `setRendering(true)`, two animation frames so the viewer re-renders in the realistic look with no selection
   (`src/viewer/Viewer3D.tsx:96`, `src/viewer/Viewer3D.tsx:318`).
4. `prepareScene` (`src/viewer/pathtrace.ts:76`): clones the live scene, replaces lights with one sun aimed at the
   furniture's bounding box, turns the shadow catcher into a real floor, clones the camera with the picture's aspect.
5. Engine: WebGL 2 (`src/viewer/pathtrace.ts:125`) or, by dynamic import, WebGPU (`src/viewer/pathtraceGpu.ts:10`); each
   makes its own renderer, renders one sample per animation frame, reports progress, resolves a PNG blob.
6. `setRendering(false)` in `finally` (`src/viewer/pathtrace.ts:71`): the live view goes back to its look.
7. The dialog shows the canvas, stores the PNG's object URL (`src/ui/RenderDialog.tsx:101`), disposes the job on stop,
   close and unmount (`src/ui/RenderDialog.tsx:60`, `src/ui/RenderDialog.tsx:71`).

The rendering flag is global and has two writers that set it to `false` unconditionally (`src/viewer/pathtrace.ts:71`,
`src/viewer/exportScene.ts:46`); an export started during the two-frame wait of a render (or the reverse) would end the
other's flag early (theoretical; both are user-started and short).

## 15. Export flows

- **Export scene (.glb)**: `ThreeMore` button → dynamic import → `exportSceneGlb` (`src/viewer/exportScene.ts:13`):
  rendering flag on, two frames, clone the scene, drop lights, cameras, lines, points, the shadow catcher and invisible
  meshes (`src/viewer/exportScene.ts:24`), `GLTFExporter.parseAsync` binary → `Blob` → download in `ThreeMore`
  (`src/viewer/ViewerScene.tsx:247`). Reads the scene only. Unlike the USDZ export it does not drop the room's
  display-only meshes: it filters by type and visibility, not by the `raycast` convention.
- **Export for AR (.usdz)**: `exportUsdz` (`src/viewer/AR.tsx:1176`): new `Mesh` objects sharing geometry and material,
  baked to world matrices, display-only and non-standard materials skipped (`src/viewer/AR.tsx:1185`); AR Quick Look
  link or download.
- **Stills for prints**: `Stage` registers a capture function that draws one frame and reads the canvas as PNG
  (`src/viewer/ViewerScene.tsx:517`); `src/ui/Assembly.tsx:41` and `src/ui/Output.tsx:25` call `captureStill`.
- File names: three different sanitizers (`src/viewer/ViewerScene.tsx:152`, `src/viewer/AR.tsx:1163`,
  `src/shared/renderSupport.ts:24`), see section 18.

## 16. The mesh editor (ADR-309)

CLAUDE.md: the mesh editor "is its own lazy dialog and scene, never the project's 3D view, and writes only a downloaded
file". Each part checked by reading:

| Claim | Evidence | Result |
| ----- | -------- | ------ |
| Its own lazy dialog | `src/ui/Models3D.tsx:44` (`lazy(() => import('./MeshEditDialog'))`), mounted at `src/ui/Models3D.tsx:522` | holds |
| Its own scene, loaded on demand | `src/ui/MeshEditDialog.tsx:60` imports `meshEditScene` dynamically; `mountCanvas` creates its own `WebGLRenderer`, `Scene`, camera and `OrbitControls` (`src/viewer/meshEditScene.ts:331`, `src/viewer/meshEditScene.ts:342`, `src/viewer/meshEditScene.ts:356`) | holds |
| Never the project's 3D view | `meshEditScene.ts` imports three, i18n and `src/core/meshEdit` only (`src/viewer/meshEditScene.ts:8` to `src/viewer/meshEditScene.ts:29`): no react-three-fiber, no `renderBridge`, no store | holds |
| Edits come from the pure core | `apply` → `tryEdit` (`src/viewer/meshEditScene.ts:234`, `src/core/meshEdit.ts:153`); the dialog parses typed text with `parseEdit` (`src/core/meshEdit.ts:110`) | holds |
| Works on a copy of the bytes | `parse(bytes.slice(0))` (`src/viewer/meshEditScene.ts:172`) | holds |
| Writes only a downloaded file | the one output path is `exportGlb` (`src/viewer/meshEditScene.ts:289`) → `checkGltf` again → `Blob` → `<a download>` (`src/ui/MeshEditDialog.tsx:178` to `src/ui/MeshEditDialog.tsx:193`). `MeshEditDialog.tsx` imports no store action and no persist writer (`src/ui/MeshEditDialog.tsx:1` to `src/ui/MeshEditDialog.tsx:7`); its only persist import is the reader `parseGltf` (`src/ui/MeshEditDialog.tsx:67`) | holds |
| Undo and redo are its own | two arrays inside the session (`src/viewer/meshEditScene.ts:201`); the app's undo is not involved | holds |

Observations:

- ADR-309 names the glue file `src/viewer/meshEditor.tsx`
  (`docs/adr-done/ADR-309-edit-an-imported-3d-model-s-meshes-in-a-separate-tool-and-do.md:42`). That file is not in the
  repo; the code is `src/viewer/meshEditScene.ts` plus `src/ui/MeshEditDialog.tsx`.
- `src/ui/MeshEditDialog.tsx:67` imports `src/persist/gltf` directly from `src/ui`, passed into the viewer as a function
  because the viewer may not import persist (`src/viewer/meshEditScene.ts:163`). Whether ui → persist is allowed there
  is S2-C's question.
- `tests/find-it/mesh-edit.test.tsx` imports the session; `mountCanvas` needs WebGL and returns `null` without it
  (`src/viewer/meshEditScene.ts:331`), so the canvas half is not exercised in jsdom (theoretical: the test file's
  content was not read line by line).
- The session mixes metres and millimetres at one seam only: fields are shown ×1000 (`src/viewer/meshEditScene.ts:218`).

## 17. Geometry computed in the viewer (ADR-004)

ADR-004: every view is a projection of `buildModel()`; never compute geometry in UI code. Most of what the viewer
computes is a projection (mm → metres with `S`, `src/viewer/pieceDrag.ts:12`; box centre; yaw group). The items below
go further. Verified by reading; the judgement of each is this batch's.

| # | Where | What is computed | Judgement |
| - | ----- | ---------------- | --------- |
| G1 | `src/viewer/sceneGeometry.tsx:140` to `src/viewer/sceneGeometry.tsx:224` (`followUpGeometry`, worktop branch) | From `p.edgeProfile` it derives the worktop's outline, which outline points are "front" (`src/viewer/sceneGeometry.tsx:157`), a pulled-back top slab (`src/viewer/sceneGeometry.tsx:158`), clamped holes (`src/viewer/sceneGeometry.tsx:160`), the edge strip's extent along the front (`src/viewer/sceneGeometry.tsx:166`) and its section with a 12-step arc (`src/viewer/sceneGeometry.tsx:191`) | **The clearest case.** This is shape derivation from model parameters, not tessellation of a shape the core supplied. The comment calls it "display only" (`src/viewer/sceneGeometry.tsx:119`). No test imports the file. If the plan, a print or the cut list ever needs the same edge, it would be computed twice |
| G2 | `src/viewer/wallDrag.ts:58` to `src/viewer/wallDrag.ts:69` and `src/viewer/wallDrag.ts:98` | Ray and floor-plane intersection, then the displacement projected on the wall's inward normal | Duplicates `floorPoint` (`src/core/drag3d.ts:36`) without its finite-number and reach checks (`src/core/drag3d.ts:40`, `src/core/drag3d.ts:42`); the three other floor drags use the core function. The projection on the normal is drag arithmetic that ADR-308 leaves to core `moveWall` for the result |
| G3 | `src/viewer/ViewerScene.tsx:715` to `src/viewer/ViewerScene.tsx:726` | Per-axis scale of an imported model to fill its box, with a rule for flat sides | Presentation of a foreign mesh; the box is core's (`modelBox`). ADR-102 places this in the viewer. Acceptable; note that the rule is untested |
| G4 | `src/viewer/ViewerScene.tsx:792`, `src/viewer/ViewerScene.tsx:834` | Anchor points of resize and height handles from a box | Projection |
| G5 | `src/viewer/ViewerScene.tsx:1959` to `src/viewer/ViewerScene.tsx:1961` | Ghost offset = core drop position − item position, with `landingY` (core) | Projection (subtraction of two core values) |
| G6 | `src/viewer/ViewerScene.tsx:404`, `src/viewer/ViewerScene.tsx:455` to `src/viewer/ViewerScene.tsx:459` | Selection outline 3 mm outside the box; seam line 2 mm in front, with the side chosen from the seam's ends | Display offsets. The seam's side rule reads core data but encodes which way is "front" in the viewer |
| G7 | `src/viewer/ViewerScene.tsx:1063` to `src/viewer/ViewerScene.tsx:1077` | Wall coordinates → scene position and the wall's turn | Projection through core `wallToRoom`, `wallAxes` |
| G8 | `src/viewer/ViewerScene.tsx:1268` to `src/viewer/ViewerScene.tsx:1281`, `src/viewer/ViewerScene.tsx:1106` | UVs of the floor and of a wall patch from core rectangles | Rendering |
| G9 | `src/viewer/Viewer3D.tsx:256` to `src/viewer/Viewer3D.tsx:263`, `src/viewer/section.ts:34` | Section span and cut position | View-only (ADR-122) |
| G10 | `src/viewer/Viewer3D.tsx:123`, `src/viewer/ViewerScene.tsx:1541`, `src/viewer/ViewerScene.tsx:1591`, `src/viewer/ViewerScene.tsx:1592`, `src/viewer/ViewerScene.tsx:1595`, `src/viewer/ViewerScene.tsx:1948` | The owning piece of a panel, by `nodeId.split(':')[0]` or a `startsWith` prefix | Not geometry, but a model convention (the id format of project panels) re-derived six times in the viewer instead of read from one core helper. A change of the id format breaks selection, isolate, drag and the ghost silently |
| G11 | `src/viewer/arPlace.ts:1` to `src/viewer/arPlace.ts:320` | AR placement maths in metres | Not model geometry: it never reaches the design. Pure and tested; right place |
| G12 | `src/viewer/panelResources.ts:134` to `src/viewer/panelResources.ts:157` | A panel's world matrix (yaw, tilt pivot) for the merged edges | Projection, but a second implementation of what the JSX does (section 18) |

Not found: any viewer code that changes panel sizes, positions or counts of the built model, or feeds a computed value
back into the design other than through the actions of section 6.

## 18. Duplication inside the module

Verified by reading. `pnpm dups` was not run by this batch (duplication is `unavailable` in `data/metrics.json`); S2-G
owns the quantified list.

| # | Duplicated thing | Copies |
| - | ---------------- | ------ |
| D1 | Pointer → normalized device coordinates → `Raycaster` → ray in mm | 5: `src/viewer/pieceDrag.ts:104`, `src/viewer/axisDrag.ts:55`, `src/viewer/wallDrag.ts:58`, `src/viewer/wallPictureDrag.ts:102`, `src/viewer/catalogDrop.tsx:26` (a sixth, in its own scene, at `src/viewer/meshEditScene.ts:396`) |
| D2 | Gesture scaffold: add six `window` listeners, a `cleanup` ref, Esc / second pointer / cancel handling, Alt tracking | 4: `src/viewer/pieceDrag.ts:266`, `src/viewer/axisDrag.ts:113`, `src/viewer/wallDrag.ts:152`, `src/viewer/wallPictureDrag.ts:191`. They differ in real ways (commit timing, restore, what a second finger does), so a merge needs care |
| D3 | Pause and resume OrbitControls through `get().controls` | 3: `src/viewer/pieceDrag.ts:85`, `src/viewer/wallDrag.ts:42`, `src/viewer/wallPictureDrag.ts:86` |
| D4 | A tiny external store (value, listeners, `useSyncExternalStore`) | 7 shapes: `src/viewer/wallPictureDrag.ts:11` (`store`), `src/viewer/axisDrag.ts:13` (`previewStore`), `src/viewer/pieceDrag.ts:27` and `src/viewer/pieceDrag.ts:43` (two by hand), `src/viewer/renderBridge.ts:13` (by hand), and three on `createListeners` from `src/store/deviceValue` (`src/viewer/section.ts:23`, `src/viewer/orbiting.ts:17`, `src/viewer/AR.tsx:181`) |
| D5 | "Turn children about a piece's vertical line" | 4 in JSX: `src/viewer/ViewerScene.tsx:1759` (`YawGroup`), `src/viewer/ViewerScene.tsx:1896` (`yawed`), `src/viewer/ViewerScene.tsx:1803` (inline in `ZoneBoxes`); 1 as a matrix: `src/viewer/panelResources.ts:138` |
| D6 | Tilted panel placement about its pivot | 2: JSX at `src/viewer/ViewerScene.tsx:1660`, matrix at `src/viewer/panelResources.ts:146`. They must agree for edges to sit on their boards; nothing checks it |
| D7 | Twelve edges of a box | 2: `src/viewer/ViewerScene.tsx:403`, `src/viewer/ViewerScene.tsx:1820` |
| D8 | Translucent box mesh at a box centre | 6 or more: `src/viewer/ViewerScene.tsx:850`, `src/viewer/ViewerScene.tsx:983`, `src/viewer/ViewerScene.tsx:1787`, `src/viewer/ViewerScene.tsx:1853`, `src/viewer/ViewerScene.tsx:1918`, `src/viewer/ViewerScene.tsx:1967`, `src/viewer/catalogDrop.tsx:75` |
| D9 | File-name sanitizer | 3: `src/viewer/ViewerScene.tsx:152`, `src/viewer/AR.tsx:1163`, `src/shared/renderSupport.ts:24` (the last two share one rule; the first uses another, so the same design name gives differently formed file names for .glb and .usdz) |
| D10 | Extrude an outline with holes and place it by a matrix | 2: `src/viewer/sceneGeometry.tsx:39` to `src/viewer/sceneGeometry.tsx:71` and `src/viewer/sceneGeometry.tsx:79` (`placedExtrude`); the first could call the second |
| D11 | `disposeTree` | 2: `src/viewer/AR.tsx:383`, `src/viewer/meshEditScene.ts:90` (different rules: the second also frees textures of any material slot) |
| D12 | Path-trace job loop (`tick`, `cancel`, `dispose`, `done`) | 2: `src/viewer/pathtrace.ts:148` to `src/viewer/pathtrace.ts:179`, `src/viewer/pathtraceGpu.ts:36` to `src/viewer/pathtraceGpu.ts:75` |

## 19. Performance notes (all theoretical)

Every item is **theoretical (from reading)**. None was measured; none is claimed as an observed problem. The repo has
one measuring script for this area, `tools/mobile-middle/drag-perf.mjs`, cited by the code's own comments
(`src/viewer/orbiting.ts:59`); it was not run.

| # | Risk | Evidence | What already limits it |
| - | ---- | -------- | ---------------------- |
| P1 | `Panels` re-runs for every panel on every `Viewer3D` re-render, including ones that change no board (a toolbar toggle, `moveToOpen`, Snap) | no `memo` in `src/viewer`; `Panels` is called with fresh props each time (`src/viewer/Viewer3D.tsx:315`); the per-panel body is `src/viewer/ViewerScene.tsx:1530` to `src/viewer/ViewerScene.tsx:1690` | Materials and box geometries come from pools, profile geometries from caches, so the reconciler sees unchanged props for unchanged boards. Cost left: element creation and diff, O(panels) |
| P2 | In the Simple look each render allocates several `Matrix4` objects per panel for the edge items, even when the merged lines are reused | `src/viewer/ViewerScene.tsx:1574` to `src/viewer/ViewerScene.tsx:1580` builds items before `MergedEdges.update` decides (`src/viewer/panelResources.ts:205`); `panelMatrix` allocations at `src/viewer/panelResources.ts:136` to `src/viewer/panelResources.ts:155` | The expensive merge is skipped. `update` already takes a function for the items (`src/viewer/panelResources.ts:204`) but the caller builds the array eagerly |
| P3 | Selecting a piece re-renders `Viewer3D` (it subscribes to `selectedItemIds`, `src/viewer/Viewer3D.tsx:117`) and so all of P1; tinted boards get new material keys | `src/viewer/ViewerScene.tsx:1552` | pool reuse for the untinted rest |
| P4 | A tinted board creates two `Color` objects per render | `src/viewer/ViewerScene.tsx:1555` | only for selected boards |
| P5 | `useView()` in the viewer derives cut list and hardware it does not use | section 7 | shared memo (`src/store/useView.ts:129`) |
| P6 | Exploded view recomputes `explode` on every new view object | `src/viewer/Viewer3D.tsx:120` | only while Exploded is on |
| P7 | Move walls runs a full project commit and model build on each 10 mm step of the drag | `src/viewer/wallDrag.ts:101` | steps, not every pointer move (`src/viewer/wallDrag.ts:100`) |
| P8 | Per-frame layout reads in `placeCard` (`offsetWidth`, `offsetHeight`, `clientWidth`) | `src/viewer/Viewer3D.tsx:183`; called from `useFrame` (`src/viewer/ViewerScene.tsx:503`) | frames are on demand; `LockAnchors` already caches its sizes (`src/viewer/ViewerScene.tsx:934`) |
| P9 | `shadowSignature` walks the whole scene and copies 16 numbers per mesh at each freeze and thaw | `src/viewer/orbiting.ts:294` | twice per camera move, not per frame |
| P10 | Undisposed profile and shaped-edge geometries accumulate over a long session: one new geometry per such board per commit, because no `Panel` object survives a commit (section 8) | section 9; `src/core/build.ts:42`, `src/core/projectModel.ts:130` | only designs with such boards; the old geometry is unreachable from the `WeakMap` once its panel is gone, so JS memory can be collected; GPU buffers: not read |
| P11 | `SeamLines` is re-keyed by a string of all its points on every render | `src/viewer/ViewerScene.tsx:470` | small arrays |
| P12 | Wall patches: a new mesh key when a texture arrives remounts the mesh | `src/viewer/ViewerScene.tsx:1008` | once per picture |
| P13 | A click on a board raycasts every board | react-three-fiber default; the move raycast is already skipped during drags (`src/viewer/dragGlue.ts:26`) | edges and overlays opt out with `raycast={() => null}` |

Already built against performance risks (verified by reading, effect not measured here): on-demand frames, pooled
materials and geometries (ADR-238), merged edge lines, the orbit budget (`src/viewer/orbiting.ts:187`), shadow freeze
(`src/viewer/dragGlue.ts:94`), thin edge twins with pre-warmed shaders (`src/viewer/panelResources.ts:270`), drag
previews outside React state.

## 20. Extraction feasibility of the largest pieces

Proposals only (ADR-016: no refactor without the user's word). "Do nothing" is weighed for each. None changes the model,
the design document, the Dexie schema or the network boundary, so none needs an ADR by CLAUDE.md's rule; V8 would add a
store action and should be checked against that rule when planned.

| # | Piece | Must move | Must stay | What would break or needs care | Tests needed first | Verdict |
| - | ----- | --------- | --------- | ------------------------------ | ------------------ | ------- |
| V1 | `Viewer3D` toolbar (`src/viewer/Viewer3D.tsx:349` to `src/viewer/Viewer3D.tsx:598`) into a `ViewerTools` component | the two toolbars, the notes, mode-flag derivation (`src/viewer/Viewer3D.tsx:192` to `src/viewer/Viewer3D.tsx:237`), the R-key effect | the `<Canvas>` and what it mounts; `moving`, `adjusting`, `movingWalls` are needed on both sides, so they must be computed once (a hook) and passed to both | class names and visible text are what the browser find-it scripts look for; they must not change. The toolbar would re-render without re-rendering the canvas children, which is the gain (P1) | a jsdom test of the toolbar with a stubbed canvas (none exists: the viewer is mocked in `tests/find-it/setup.tsx:29`) | **reduces** (splits a 522-line function; removes a cause of P1). Low risk |
| V2 | `ViewerScene.tsx` → one file per subsystem: room (`src/viewer/ViewerScene.tsx:954` to `src/viewer/ViewerScene.tsx:1305`), panels (`src/viewer/ViewerScene.tsx:1413` to `src/viewer/ViewerScene.tsx:1766`), models and handles (`src/viewer/ViewerScene.tsx:644` to `src/viewer/ViewerScene.tsx:876`), stage and lights and quality (`src/viewer/ViewerScene.tsx:512` to `src/viewer/ViewerScene.tsx:641`, `src/viewer/ViewerScene.tsx:1307` to `src/viewer/ViewerScene.tsx:1411`), overlays | the components, unchanged | the barrel: `Viewer3D.tsx` re-exports `ViewerScene` (`src/viewer/Viewer3D.tsx:610`) | `tests/view-store.test.ts:28` reads the two files' text and must read the new ones; the four shared helpers (`useDrillItem`, `YawGroup`/`yawed`, `onWallAt`, `boxSegments`) need a home; chunking is unchanged (all static imports of the same lazy entry) | none strictly (a move), but there is no test that renders any of it | **redistributes**: no logic is removed. Worth it only as the first step of V3–V5 or to cut merge conflicts; on its own "do nothing" is equal |
| V3 | `Panels` per-board decisions → a pure function `boardLooks(panels, selection, focus, …)` returning plain data (visible, look, geometry kind, selected, faded) | `src/viewer/ViewerScene.tsx:1517` to `src/viewer/ViewerScene.tsx:1569` | JSX, pools, handlers | the fade rules read four sources (`fadeBox`, `litSet`, `focusLook`, `exploded`); the function's inputs must be exactly these or behaviour drifts | characterization test of the current rules first (which boards are faded, hidden, tinted for a fixed model and selection) | **reduces** complexity and makes the rules testable without WebGL. Medium risk; highest value in this module |
| V4 | `ThreeMore` (`src/viewer/ViewerScene.tsx:159` to `src/viewer/ViewerScene.tsx:385`) → `AROverlay` + `ThreeMenu` | the overlay JSX next to `AR.tsx`'s actions | the menu | the overlay element must exist before `enterAR` is called with it (`src/viewer/ViewerScene.tsx:210`) and stays mounted while AR is off (`hidden`, `src/viewer/ViewerScene.tsx:276`) | `tests/room-surfaces-ar.test.tsx` covers the state, not this JSX | **redistributes**; small; do with V2 or not at all |
| V5 | Room subsystem behind one component with its own file | as V2 | — | it reads two preview stores and two mode flags as props; `RoomWalls` is reused for value-set copies with flags off (`src/viewer/ViewerScene.tsx:1230`) | none exists | **redistributes** |
| V6 | `AR.tsx` → session (`src/viewer/AR.tsx:221` to `src/viewer/AR.tsx:758`), objects (`src/viewer/AR.tsx:760` to `src/viewer/AR.tsx:1156`), `exportUsdz` | `exportUsdz` moves cleanly (it uses only `getStage`, `displayOnly`, `fileName`); object factories move if `ui`, `autoCorner`, `cornerSpot` are passed in instead of read from module scope (`src/viewer/AR.tsx:845`, `src/viewer/AR.tsx:862`) | the module-level session state | three test files import `AR` and read `arInternals`, `previewPlacement`, `currentPlacement` (`src/viewer/AR.tsx:905`, `src/viewer/AR.tsx:1156`); module state shared across files needs an explicit object | the existing AR tests are the safety net | **redistributes**, except moving `exportUsdz` beside `exportScene.ts` (**reduces** coupling: an export no longer lives in the session file). "Do nothing" is reasonable for the rest: the file is cohesive around one session and has measured churn 10 |
| V7 | `S` out of `pieceDrag.ts` into a tiny `scale.ts` | the constant (`src/viewer/pieceDrag.ts:12`) | — | 10 importers change one line each; removes the reason `panelResources`, `sceneGeometry`, `arPlace`, `AR` import a drag file | none | **reduces** coupling (fan-in 10 on a drag hook becomes fan-in on a constant). Trivial |
| V8 | One pointer-ray helper and one gesture scaffold (D1–D3) | the ray maths into one function; listeners into one hook | each drag's own rules | the four drags differ on purpose (section 18, D2); a wrong merge changes Esc, Alt or second-finger behaviour, which only browser scripts cover | per-drag behaviour tests in jsdom with a stub camera, before merging | D1 and D3: **reduces**. D2: **do nothing** until tests exist |
| V9 | Worktop edge outline (G1) into `src/core` as plain polygons, the viewer only extruding | `src/viewer/sceneGeometry.tsx:141` to `src/viewer/sceneGeometry.tsx:221` minus the three.js calls | `placedExtrude`, merge, normals | must give the same triangles; integer mm in core versus the arc's fractional points (ADR-003: the arc is display tessellation, so it stays in the viewer or the core returns the control shape only) | a golden test of the current vertex positions for one worktop per face and kind | **reduces** an ADR-004 gap and makes it testable. Medium risk. "Do nothing" is acceptable while no other view draws the edge |
| V10 | `renderBridge.ts` to `src/shared` or `src/store` | the file | — | 7 importers; `src/ui` would stop importing from `src/viewer` statically | none | **redistributes** (boundary clarity only) |

## 21. Intended versus actual

| Intended (source) | Actual (verified by reading) |
| ----------------- | ---------------------------- |
| "The viewer never edits a design; it only places project pieces with Move and Turn (ADR-093)" (`docs/architecture.md:23`) | Nine store-writing edit paths (E2–E10 of section 6): pieces, models, model size, height, wall picture, walls; plus the count card (E1) and the drop target (E11) |
| CLAUDE.md's exception list: ADR-085, 093, 102, 122, 146, 169 | Code also implements ADR-203 item 9, ADR-303, ADR-308; ADR-169 has no viewer code (section 6) |
| "`src/ui/Elevation.tsx`, …, `src/viewer/Viewer3D.tsx`" is the viewer (`docs/adr-done/ADR-014-the-front-elevation-is-the-editing-surface-3d-is-a-non-autho.md:33`) | 22 files; `Viewer3D.tsx` is the entry and toolbar; the scene is in `ViewerScene.tsx` |
| The viewer imports nothing from `src/ui` (ADR-230) | Holds; enforced (`eslint.config.js:42`). The reverse static edge exists: `src/ui` → `src/viewer/renderBridge.ts` (2 files) |
| The viewer imports nothing from `src/persist` | Holds; enforced (`tests/layering.test.ts:82`). It reaches persist through `src/store/libraryStore.ts:84` and through a function passed in by the dialog (`src/viewer/meshEditScene.ts:167`) |
| Views never generate geometry (ADR-004) | Holds for the model; G1 and G2 of section 17 are computed in the viewer |
| Mesh editor glue in `src/viewer/meshEditor.tsx` (ADR-309) | `src/viewer/meshEditScene.ts` and `src/ui/MeshEditDialog.tsx` |
| Stays lazy, mounts only when visible (ADR-014) | Holds (section 6, finding 8) |

Undocumented dependencies found: the `raycast`-property convention shared by AR and the path tracer (section 13); the
panel id format `<pieceId>:<nodeId>` assumed in six places (G10); the mesh name `fb-shadow-catcher`
(`src/viewer/renderBridge.ts:5`) matched by three consumers; the `controls` object of react-three-fiber's state used to
pause orbiting (D3), which depends on `OrbitControls makeDefault` (`src/viewer/ViewerScene.tsx:1353`).

## 22. Limitations and unverified items

- No runtime observation of any kind: no frame times, render counts, memory or GPU resource counts. Every
  performance statement is theoretical (requirement 11; goal stop condition on browser measurement). Chunk sizes are
  measured in stage 1 and quoted in section 10.
- Stage 1 data used: `data/baseline.json`, `data/metrics.json`, `data/dependency-graph.json` (present when this batch
  finished). `data/symbol-inventory.json` was not used; the export lists in section 2 come from reading the files.
- Not read in this batch, so stated as unverified where used: react-three-fiber's disposal of JSX-created objects and its
  invalidate-on-commit behaviour; the body of the test files (only their imports and, for two, a few lines were read);
  the browser find-it scripts under `tools/` that drive the 3D tools; `src/core` functions beyond their signatures,
  except `floorPoint`; the store actions beyond the lines cited.
- `EffectComposer.dispose` was read in the installed three 0.187 package to support one row of section 9; that file is
  outside the repo's tracked tree.
- The mesh editor's "writes only a downloaded file" was verified by reading both files' imports and the single export
  path, not by running it.
- Counts given as "about" (AR module variables, scene parts mounted) are approximate by design; exact counts are
  marked measured.
- `pnpm dups` was not run; section 18 is from reading.
