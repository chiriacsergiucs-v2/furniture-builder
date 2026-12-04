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
| 1413–1726 | `Panels` | The boards: material and geometry choice, fade and focus rules, selection tint, tap and press handlers, pooling, edges | `useView`, 10 `useDesign` selectors, 2 `useUi` selectors, picture URLs | `tapPiece`, `tapItem`, `toggleItem` (`src/viewer/ViewerScene.tsx:1590`); `setLit` (`src/viewer/ViewerScene.tsx:1496`); pool sweeps |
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
   pointer up.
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
| `ViewerScene.tsx` | `Panels`: 10 (`src/viewer/ViewerScene.tsx:1431` to `src/viewer/ViewerScene.tsx:1442`, `src/viewer/ViewerScene.tsx:1455`, `src/viewer/ViewerScene.tsx:1491`); others: `project` (5 components), `projectModel.pieces`, `.models`, `.zones`, `model`, `selectedId`, `roomWall`, `notice`, one piece by id (`src/viewer/ViewerScene.tsx:828`), one item by id (`src/viewer/ViewerScene.tsx:1956`) | — | `tapPiece`, `tapItem`, `toggleItem`, `selectItem`, `selectRoomWall` |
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

