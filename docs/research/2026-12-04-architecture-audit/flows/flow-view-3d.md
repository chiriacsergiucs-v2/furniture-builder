# Flow: visualization and rendering (front elevation and the lazy 3D view)

- Status: confirmed (verified by reading; frame rate, render counts and draw calls are "not measured" — no browser run in this batch).
- Entry point: `src/ui/shell/EditorWork.tsx:550` `ViewerSlot`; `src/viewer/Viewer3D.tsx:87`; the front view is `src/ui/Elevation.tsx:358` and its SVG.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/shell/EditorWork.tsx:336` | `mount3d` | The 3D view is asked for: the device has WebGL, the chosen view shows 3D and the editor page is active. |
| handler | `src/ui/shell/ViewerSlot.tsx:42` | `ViewerSlot` | Mounts the lazy chunk (`src/ui/shell/ViewerSlot.tsx:7`). |
| state | `src/store/useView.ts:199` | `useView` | The viewer reads the same derived view as the lists (`src/viewer/Viewer3D.tsx:88`). |
| domain | `src/core/build.ts:22` | `buildModel` | The panels come from the model; the viewer computes no geometry of the furniture. |
| calculation | `src/viewer/Viewer3D.tsx:119` | `panels` | Exploded positions or the model's panels, filtered when isolating. |
| side-effect | `src/viewer/renderBridge.ts:15` | `setStage` | The scene and camera are published to a module variable for export, AR and renders. |
| persistence | `src/viewer/Viewer3D.tsx:87` | `Viewer3D` | None. |
| rendering | `src/viewer/ViewerScene.tsx:1413` | `Panels` | One component maps every visible panel to a mesh (`src/viewer/ViewerScene.tsx:1530`); the canvas renders on demand (`src/viewer/Viewer3D.tsx:274`). |
| feedback | `src/ui/shell/ViewerSlot.tsx:32` | `NoViewer` | "3D preview is not available in this browser. The front view and parts list still work." |

## Failure path

- No WebGL: `webglAvailable` is false (`src/ui/shell/ViewerSlot.tsx:14`) and the 3D options are not offered.
- An exception while rendering the viewer: `ViewerBoundary` shows `NoViewer` (`src/ui/shell/ViewerSlot.tsx:25`). The boundary has no reset: after one failure the 3D view stays off until the slot is unmounted (verified by reading; the class has no retry).
- The lazy chunk fails to load (offline before it was cached): the import rejects inside `lazy`; it is caught by the same boundary (theoretical; not reproduced).

## Issues

1. **`Panels` is one component with about twenty store subscriptions** (unnecessary rendering — theoretical, not measured): it reads the view, selection, highlight, fronts, multi-select, exploded, the drilled model and UI focus state (`src/viewer/ViewerScene.tsx:1428` to `src/viewer/ViewerScene.tsx:1443`), and builds every mesh element in one `map` (`src/viewer/ViewerScene.tsx:1530`). A selection change re-runs the whole map and React reconciles every mesh; no per-panel memoised component was found (`memo(` has no match in `src/viewer/ViewerScene.tsx`).
2. **`view` as a dependency** (theoretical): the `panels` memo depends on the whole `view` object (`src/viewer/Viewer3D.tsx:124`), which is a new object whenever any of its inputs change, including fastener and price inputs that do not affect geometry (`src/store/useView.ts:131`).
3. **Module-level bridges between the viewer and the UI** (coordination; verified by reading): `renderBridge` holds the stage, a capture function and a rendering flag as module variables (`src/viewer/renderBridge.ts:15`, `src/viewer/renderBridge.ts:26`, `src/viewer/renderBridge.ts:38`); export, AR and the print sheet read them and fail with "Open the 3D view first." when the viewer is not mounted (`src/viewer/exportScene.ts:15`).
4. **A 2,000-line scene file** (verified by reading): selection, drag, ghosts, room, walls, models, outlines and notes live in `src/viewer/ViewerScene.tsx` (cited lines run from 208 to 1992).
5. **The error boundary cannot recover** (verified by reading): see the failure path.
