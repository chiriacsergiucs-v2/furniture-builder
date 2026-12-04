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
| <a id="f-viewerscene"></a>`src/viewer/ViewerScene.tsx` | 31 scene and overlay components in one file: the ⋯ menu and AR overlay, panels, edges, room, models, handles, ghosts, notes, lights, camera fit, quality control | 25 exported components and 2 label tables (list in section 3) | `Viewer3D.tsx` only (`src/viewer/Viewer3D.tsx:2`) | Scene mutation (`scene.environment`, clipping planes, pixel ratio), DOM writes per frame, object URL for the .glb download (`src/viewer/ViewerScene.tsx:249`), writes to three stores | `tests/view-store.test.ts:28` reads its source text only | 2009 lines; 259 functions; `Panels` 314 lines; `cc` max 31 (the per-panel callback at `src/viewer/ViewerScene.tsx:1535`) | Yes: the first split candidate (section 20, V2–V5) |
| <a id="f-ar"></a>`src/viewer/AR.tsx` | WebXR session, placement state machine, placing outline, grounding shadow, size labels, depth occlusion, light estimate, USDZ export | `useARState`, `useARFloorFound`, `useARUi`, `keepTapsForButtons`, `useARSupported`, `enterAR`, 12 overlay actions (`src/viewer/AR.tsx:579` to `src/viewer/AR.tsx:674`), `ARBridge`, `previewPlacement`, `currentPlacement`, `dimensionText`, `sizeLabels`, `arInternals`, `exportUsdz` | `ViewerScene.tsx` (`src/viewer/ViewerScene.tsx:100`), `Viewer3D.tsx` (`src/viewer/Viewer3D.tsx:62`) | About 30 module-level mutable variables (`src/viewer/AR.tsx:231` to `src/viewer/AR.tsx:274`); mutates the live scene's matrix, visibility and background; XR session; object URL (`src/viewer/AR.tsx:1192`) | `tests/ar-placement.test.tsx`, `tests/ar-walls.test.tsx`, `tests/room-surfaces-ar.test.tsx` | 1210 lines; `cc` 23 in the `useFrame` callback (`src/viewer/AR.tsx:702`); `enterAR` 79 lines | Yes (section 20, V6); "do nothing" is defensible, see there |
| <a id="f-arplace"></a>`src/viewer/arPlace.ts` | Pure AR placement maths in metres (placement, corner, wall gap, floor tracking, shadow pixels, labels, light) | 30 named exports from `src/viewer/arPlace.ts:13` to `src/viewer/arPlace.ts:309` | `AR.tsx` (`src/viewer/AR.tsx:37`) | None (pure) | `tests/ar-placement.test.tsx`, `tests/ar-walls.test.tsx` | 320 lines; `cc` 7 | No. Already the pure part of AR |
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

