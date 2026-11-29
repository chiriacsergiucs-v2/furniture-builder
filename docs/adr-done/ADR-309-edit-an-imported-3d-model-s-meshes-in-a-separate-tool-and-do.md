# ADR-309: Edit an imported 3D model's meshes in a separate tool and download a new glb

- Status: Implemented
- Date: 2026-11-29
- Implemented: 2026-11-29 (built and verified on branch; CI run 46277092716 green on ccf6032; Chromium script 46 of 46)
- Depends on: ADR-014, ADR-076, ADR-102
- Design: docs/ui-design.md (Add a piece, My 3D models)
- Acceptance: browser
- Backlog: N460

## Context

The user, 2026-11-29: "Can the 3d editor edit directly in gbl?" Answers: edit **the GLB's own meshes**; **move, turn
and scale** first; the result is **a new .glb to download**; a **separate tool**, not part of the room.

Today a `.glb` is read once. A model kept in the library is display-only and can only be resized as a whole
([ADR-076](../adr-done/ADR-076-import-3d-models-from-the-device-as-display-only-items.md),
[ADR-102](../adr-done/ADR-102-edit-an-imported-3d-model-s-width-height-and-depth-separatel.md)); the project's 3D view
"never edits geometry" ([ADR-014](../adr-done/ADR-014-the-front-elevation-is-the-editing-surface-3d-is-a-non-autho.md)).
Nothing changes a mesh inside a file.

## Decision

- **A separate tool, so ADR-014 stands.** It is its own dialog with its own lazy three scene, opened from **Add a
  piece → My 3D models → Edit meshes** on a model kept on this device (decided by Claude: the bytes are there, the
  entry point is where models already live). The project's 3D view, design, cut list, rooms and saved designs are never
  touched; nothing is stored: no Dexie change, no schema change.
- **Pick a mesh:** a list of the model's named nodes (the tree, for phones) and a tap on the mesh in the tool's 3D
  view; the picked mesh is highlighted.
- **Move, turn, scale** the picked node, by typed values: move in whole mm along the x, y and z axes of the node's
  parent, turn in whole degrees about the node's own vertical axis, scale as a factor above 0 along the node's own axes
  (one value, or per axis). Wrong input (not a number, 0 or less, over the software limit) is a diagnostic next to the
  field and changes nothing (ADR-008). The node's position, rotation and scale are edited one by one, never as a matrix
  product, so the result never has shear; a node that already has shear or a zero-size axis is refused with a message.
  Children follow the node. The tool shows the node's position (mm), its rotation as Euler angles (order YXZ) and its
  scale, never a single "turn" number.
- **Undo, redo and Reset** within the tool session (a plain list of applied edits holding each node's position, rotation and scale, restored exactly; nothing persisted). An edit that changes nothing is not recorded.
- **Download:** **Download edited .glb** writes a new file with three's own GLTFExporter (already used for
  Export scene, ADR-206), binary, embedded buffers. The original file and the stored model are never overwritten.
  Hidden nodes are exported too. After the download the dialog lists what the new file lacks (animations, skins, changed node names, counts that differ). The result passes `checkGltf` ([ADR-076](../adr-done/ADR-076-import-3d-models-from-the-device-as-display-only-items.md)) again.
- **Pure core** `src/core/meshEdit.ts`: composes move, turn and scale into one node matrix in glTF units and mm,
  validates input, never throws. The tool glue is lazy (`src/viewer/meshEditor.tsx`, dynamic import only).

## Alternatives considered

- **Edit in the project's 3D view** — breaks ADR-014 and mixes a file edit with the design; rejected.
- **Re-read changes from a source file into the room** — needs the file stored and linked (G-630); out of scope.
- **Delete, recolour, replace a mesh** — the user picked move, turn, scale first; kept as gaps.

## Scope

- In scope: the dialog, node list and picking, the three transforms, undo/redo/Reset, download, i18n (English and
  Russian), the browser script.
- Out of scope: delete or hide a mesh, recolour a material, replace with a panel, store the edited model, link it to
  a room, edit instanced or skinned meshes (refused as in ADR-076). Each is recorded as a gap on build (ADR-082).

## Consequences

- Positive: a file can be tidied or re-posed before use, offline, with no data model change.
- Negative / risks: GLTFExporter may drop what three does not load (unknown extensions); the dialog says so.
- Harder to change later: the exporter output is three's, not a byte-for-byte edit of the source file.
- CLAUDE.md lists the ADR-014 exceptions; this tool is not one (own scene), so the list stays, with a line naming it.

## Done when

- [x] `tests/mesh-edit.test.ts`: move, turn and scale compose to the expected matrix; bad input gives a diagnostic and no throw.
- [x] `tests/find-it/mesh-edit.test.tsx` (390 and 1280 px): My 3D models shows **Edit meshes**, the dialog lists the nodes, a typed move changes the picked node's fields, Undo and Reset restore it.
- [x] A bad value (text, 0 or less) shows its diagnostic and changes nothing (covered by the find-it test).
- [x] The downloaded file is a valid `.glb`: `checkGltf` accepts it and the picked node has the typed offset (covered by a test with a synthetic model).
- [x] The stored model, the project and the Dexie tables are unchanged after editing and downloading (covered by a test).
- [x] The tool and three stay lazy: `tests/bundle-boundary.test.ts` passes.
- [x] `tools/mesh-edit/find-it.mjs` in Chromium: import a model, pick a mesh by tap, move it, download, re-read the file and find the offset.
- [x] Every new text has its Russian entry (`pnpm typecheck`).
