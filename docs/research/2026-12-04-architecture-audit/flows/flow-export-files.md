# Flow: export files (design or project JSON, front SVG, Fusion script, review pack)

- Status: confirmed (verified by reading).
- Entry point: `src/ui/shell/MoreMenu.tsx:192` (project file), `src/ui/shell/MoreMenu.tsx:224` (design file), `src/ui/shell/MoreMenu.tsx:244` (front SVG), `src/ui/shell/MoreMenu.tsx:256` (Fusion), `src/ui/shell/MoreMenu.tsx:215` (review pack).
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain (design file)

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/shell/MoreMenu.tsx:224` | menu item | More → export. |
| handler | `src/ui/shell/MoreMenu.tsx:59` | `blocked` | The error gate, on the piece model, for the SVG and Fusion items only; the JSON files are not gated. |
| state | `src/ui/shell/MoreMenu.tsx:54` | `useDesign((s) => s.design)` | The menu reads `design`, `model` and `project` (`src/ui/shell/MoreMenu.tsx:56`). |
| domain | `src/persist/models.ts:155` | `withModels` | A project file gets its 3D models and pictures embedded (`src/persist/images.ts:123` `withPictures`). |
| calculation | `src/core/fusion.ts:47` | `exportFusionPython` | Fusion: a Python script from the model. Review pack: `src/core/reviewPack.ts:96`, zipped by `src/core/zip.ts:37`. |
| side-effect | `src/ui/shell/files.ts:5` | `download` | A Blob URL and a temporary link. |
| persistence | `src/ui/shell/files.ts:5` | `download` | None in the app: the file goes to the user's downloads. |
| rendering | `src/ui/shell/files.ts:49` | `downloadFrontSvg` | The SVG export copies the drawing already in the page (`src/ui/shell/files.ts:50`). |
| feedback | `src/ui/shell/MoreMenu.tsx:59` | `blocked` | Disabled items with the reason; `setNotice` when a file cannot be made (`src/ui/shell/MoreMenu.tsx:205`). |

## Failure path

- Errors in the piece: the SVG and Fusion items are disabled with the reason (`src/ui/shell/MoreMenu.tsx:59`).
- A JSON file that cannot be made (pictures or models unreadable): caught, the app notice says so (`src/ui/shell/MoreMenu.tsx:205`, `src/ui/shell/MoreMenu.tsx:232`).
- The front view is not mounted: `downloadFrontSvg` returns false and the notice says "Open the piece in the editor first." (`src/ui/shell/MoreMenu.tsx:245`).
- The Fusion export has no `try`/`catch` (`src/ui/shell/MoreMenu.tsx:256`): an exception in `exportFusionPython` would give no message (theoretical; not reproduced).

## Issues

1. **The SVG export depends on what is mounted** (verified by reading): `downloadFrontSvg` selects `.view.front .elevation svg` from the document (`src/ui/shell/files.ts:50`) instead of rendering from the model, so the export is a projection of the DOM, not of `buildModel()`.
2. **The export gate in the menu tests the piece model only** (verified by reading): `src/ui/shell/MoreMenu.tsx:59` uses `model.diagnostics`, while other gates use the view's merged diagnostics (`src/ui/Output.tsx:138`); in a project the two can differ.
3. **The menu subscribes to whole objects** (unnecessary rendering — theoretical, not measured): `design`, `model` and `project` selectors at `src/ui/shell/MoreMenu.tsx:54` to `src/ui/shell/MoreMenu.tsx:56` re-render the menu component on every edit, open or not.
4. **The Blob-download pattern is repeated** (duplication; verified by search): `URL.createObjectURL` appears in `src/ui/shell/files.ts:6` and again in `src/ui/Models3D.tsx:350`, `src/ui/ReviewPack.tsx:16`, `src/ui/Shopping.tsx:89`, `src/ui/SavedData.tsx:246`, `src/ui/CatalogPage.tsx:244`, `src/ui/RenderDialog.tsx:111`, `src/ui/ProjectTemplates.tsx:340`, `src/viewer/ViewerScene.tsx:249` and `src/store/accountActions.ts:154`, among others.
5. **No error path on Fusion export** (verified by reading): see the failure path.
