# Flow: AR view (WebXR)

- Status: confirmed (verified by reading; not run — no XR device in this environment).
- Entry point: the AR button in `src/viewer/ViewerScene.tsx:208`, calling `enterAR` (`src/viewer/AR.tsx:498`).
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/viewer/ViewerScene.tsx:208` | AR button | Shown where WebXR is offered. |
| handler | `src/viewer/AR.tsx:498` | `enterAR` | Requests an `immersive-ar` session with hit-test. |
| state | `src/viewer/AR.tsx:498` | `enterAR` | Session, anchors and placement are module-level variables of the AR file. |
| domain | `src/store/useView.ts:199` | `useView` | The same panels as the 3D view; no model change. |
| calculation | `src/viewer/AR.tsx:498` | `enterAR` | Hit-test, depth and light estimation are set up from the session. |
| side-effect | `src/viewer/AR.tsx:674` | `exitAR` | Ends the session and restores the renderer. |
| persistence | `src/viewer/AR.tsx:674` | `exitAR` | None. |
| rendering | `src/viewer/Viewer3D.tsx:271` | `Canvas` | The same canvas renders through the XR camera; contact shadows are off in AR (`src/viewer/Viewer3D.tsx:98`). |
| feedback | `src/viewer/AR.tsx:501` | message | "AR is not available on this device." or "AR could not start on this device." (`src/viewer/AR.tsx:574`). |

## Failure path

- No XR system or no live renderer: the first message (`src/viewer/AR.tsx:501`).
- The session request is refused or setup throws: the session is ended, the renderer restored, the second message returned (`src/viewer/AR.tsx:571`).
- Optional features that fail are swallowed with `.catch(() => null)` (`src/viewer/AR.tsx:539`).

## Issues

1. **Session state in module variables** (testability; verified by reading): `enterAR`/`exitAR` work on module-level `session` and `live` (`src/viewer/AR.tsx:499`, `src/viewer/AR.tsx:675`); the file is about 1,200 lines (a download helper sits at `src/viewer/AR.tsx:1192`).
2. **One catch, one message** (verified by reading): every failure after the session request gives "AR could not start on this device." (`src/viewer/AR.tsx:571`), with no cause.
