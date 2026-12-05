# Flow: rendered picture (path tracing)

- Status: confirmed (verified by reading; not run).
- Entry point: `src/ui/RenderDialog.tsx:73` `start`, opened from the editor (`src/ui/App.tsx:202`).
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/RenderDialog.tsx:73` | `start` | "Render" in the dialog. |
| handler | `src/ui/RenderDialog.tsx:79` | dynamic import | The path tracer loads on demand. |
| state | `src/viewer/renderBridge.ts:38` | `setRendering` | A module flag switches the viewer to the realistic look (`src/viewer/Viewer3D.tsx:95`). |
| domain | `src/viewer/renderBridge.ts:18` | `getStage` | The live scene and camera of the mounted viewer. |
| calculation | `src/viewer/pathtrace.ts:49` | `startRender` | Progressive samples on the scene. |
| side-effect | `src/viewer/renderBridge.ts:30` | `captureStill` | A still for the client print sheet (`src/ui/Output.tsx:205`). |
| persistence | `src/ui/RenderDialog.tsx:111` | PNG download | None in the app. |
| rendering | `src/ui/RenderDialog.tsx:187` | state view | Progress, the picture, or the failure. |
| feedback | `src/ui/RenderDialog.tsx:106` | `failed` | The exception's message. |

## Failure path

- The tracer cannot start (no WebGL 2, the viewer not mounted, a shader error): caught, the dialog shows the message (`src/ui/RenderDialog.tsx:103`, `src/ui/RenderDialog.tsx:106`).
- The dialog closes mid-render: `stop` cancels the run (`src/ui/RenderDialog.tsx:74`).

## Issues

1. **The render depends on the mounted viewer through module state** (coordination; verified by reading): `getStage` and `setRendering` (`src/viewer/renderBridge.ts:18`, `src/viewer/renderBridge.ts:38`); a UI dialog under `src/ui` drives a `src/viewer` module by dynamic import (`src/ui/RenderDialog.tsx:79`).
2. **The raw exception text is shown to the user** (verified by reading): `src/ui/RenderDialog.tsx:106` shows `e.message` untranslated.
