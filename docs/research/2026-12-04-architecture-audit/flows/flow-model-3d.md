# Flow: imported 3D models (GLB in, GLB and USDZ out)

- Status: confirmed (verified by reading).
- Entry point: `src/ui/Models3D.tsx:378` `importFiles`; export buttons in `src/viewer/ViewerScene.tsx:220` (USDZ) and `src/viewer/ViewerScene.tsx:242` (GLB).
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain (import a model and place it)

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/Models3D.tsx:378` | `importFiles` | The user picks `.glb` files. |
| handler | `src/persist/models.ts:24` | `importModelFile` | Reads the file, loads the reader on demand, parses, measures, saves. |
| calculation | `src/persist/gltf.ts:21` | `parseGltf` | three's GLTFLoader, imported by a persist file (`src/persist/gltf.ts:19`). |
| persistence | `src/persist/models.ts:24` | `importModelFile` | The bytes and a thumbnail go to the models table. |
| state | `src/ui/Models3D.tsx:394` | `add` | Placing: `makeModelItem` then `updateProject` puts a display-only item in the project. |
| domain | `src/core/projectModel.ts:72` | `buildProjectModel` | The model's box joins the project extent; it has no parts. |
| side-effect | `src/persist/models.ts:100` | `loadModelScene` | The viewer loads the scene by id, cached in a module map. |
| rendering | `src/viewer/ViewerScene.tsx:706` | scene clone | The model is cloned into the project scene. |
| feedback | `src/ui/Models3D.tsx:385` | import notes | "Imported {name}." or the problem, per file. |

Export: `exportSceneGlb` (`src/viewer/exportScene.ts:13`) serialises the mounted scene; the file embeds or strips models through `withModels` / `takeModels` on project files (`src/persist/models.ts:155`, `src/persist/models.ts:188`).

## Failure path

- Unreadable file, reader chunk not loaded, not a 3D model, or storage refused: four separate catches with four messages (`src/persist/models.ts:38`, `src/persist/models.ts:46`, `src/persist/models.ts:71`, `src/persist/models.ts:86`).
- Export with the 3D view closed: "Open the 3D view first." (`src/viewer/exportScene.ts:15`), shown through the app notice (`src/viewer/ViewerScene.tsx:253`).
- Models inside an imported project file that cannot be read: the project opens without them and the problems are listed (`src/persist/models.ts:197`).

## Issues

1. **`src/persist` depends on three** (boundary; verified by reading): `src/persist/gltf.ts:19` imports the loader and `src/persist/models.ts:94` types a field as a three object, so the storage layer carries a rendering dependency (loaded on demand).
2. **Export needs the viewer mounted** (coordination; verified by reading): the GLB is produced from the live scene through `renderBridge`, not from the model (`src/viewer/exportScene.ts:15`).
3. **The in-use list for a delete is gathered in the component** (coordination; verified by reading): the handler collects model ids from the open project and its undo and redo stacks (`src/ui/Models3D.tsx:417`, `src/ui/Models3D.tsx:418`) and passes them to `deleteModelIfUnused` (`src/ui/Models3D.tsx:422`); the rule that undo history counts as use lives in a UI file.
