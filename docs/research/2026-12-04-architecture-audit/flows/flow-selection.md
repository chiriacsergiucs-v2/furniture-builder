# Flow: selection (front elevation, plan, 3D)

- Status: confirmed (verified by reading). Editor-critical.
- Entry point: `src/ui/Elevation.tsx:358` `onTap`; `src/viewer/ViewerScene.tsx:1583` `onClick`; `src/ui/Project.tsx:296` (piece list).
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain (tap on the front view)

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/Elevation.tsx:395` | `onClick={onTap}` | A tap on the SVG drawing. |
| handler | `src/ui/Elevation.tsx:351` | `pointAt` | Screen point → model millimetres through the SVG matrix, rounded (`src/ui/Elevation.tsx:355`). |
| state | `src/store/designStore.ts:519` | `tapPiece` | Sets `selectedId` (`src/store/designStore.ts:527`). |
| domain | `src/core/selectPath.ts:30` | `drill` | Outside in, one level per tap; `deepestAt` with Ctrl (`src/core/selectPath.ts:52`), `drillIn` when a space is entered (`src/core/selectPath.ts:62`). |
| calculation | `src/core/selectPath.ts:17` | `pathAt` | The chain of spaces under the point, from `model.spaces`. |
| side-effect | `src/store/designStore.ts:142` | `withIds` | For project selections: setting `selectedItemId` alone also sets `selectedItemIds`. |
| persistence | `src/store/designStore.ts:527` | `selectedId` | None: selection is session state and is never saved. |
| rendering | `src/ui/Inspector.tsx:134` | `useShownId` | The Inspector shows the selected space's editor; the elevation and 3D outline it (`src/viewer/ViewerScene.tsx:402` `SelectionOutline`). |
| feedback | `src/ui/Inspector.tsx:304` | "Selected: {name}" | Plus breadcrumbs (`src/ui/Inspector.tsx:485`). |

3D: `onClick` turns the hit point into millimetres (`src/viewer/ViewerScene.tsx:1588` `hitToMm`, `src/core/selectPath.ts:129`), then `toggleItem`, `tapItem` or `tapPiece` (`src/viewer/ViewerScene.tsx:1591` to `src/viewer/ViewerScene.tsx:1593`). In a project the first tap selects the piece and loads it for edits: `selectItem` → `loadDrill` (`src/store/designStore.ts:862`, `src/store/designStore.ts:868`, `src/store/designStore.ts:279`). Clicking empty 3D space clears (`src/viewer/Viewer3D.tsx:281`). Keyboard: Ctrl+A (`src/ui/shell/useEditorShortcuts.ts:87`), Esc goes up one level (`src/ui/shell/useEditorShortcuts.ts:101`). A space on the piece drawing is a focusable `role="button"`: Enter or Space selects it and Shift+Enter goes up one level (`src/ui/Elevation.tsx:433`, `src/ui/Elevation.tsx:441` to `src/ui/Elevation.tsx:453`); a plan piece is selected with Enter or Space (`src/ui/RoomDrawings.tsx:571`, `src/ui/RoomDrawingParts.tsx:162`); a structure-tree row with Enter or Space, the arrows only move focus (`src/ui/StructureTree.tsx:76`). The 3D canvas has no keyboard path to a selection: not found in the repo (`git grep -n "tabIndex\|onKeyDown\|onKeyUp" -- src/viewer` prints nothing). Added after review pass 2; detail in [editor-architecture.md](../editor-architecture.md) sections 4 and 5.3.

## Failure path

- A tap outside the piece: ignored (`src/store/designStore.ts:521`).
- A selection whose space disappears after an edit or undo: reset to the whole piece (`src/store/designStore.ts:113` `keepSelection`, `src/store/designStore.ts:191`).
- A selected project piece that was removed: dropped from the selection (`src/store/designStore.ts:393` `keepSelected`); `drillView` unloads it (`src/store/designStore.ts:296`).
- No error path produces a message; selection never fails loudly.

## Issues

1. **Selecting a project piece rebuilds its model** (redundant calculation; verified by reading): `loadDrill` runs `upgradeDesign` and `buildModel` on every first tap of a piece (`src/store/designStore.ts:280`, `src/store/designStore.ts:284`) although `projectModel.pieces` already holds that piece's model; it also clears the piece undo stack (`src/store/designStore.ts:287`).
2. **`selectItem` makes two `set` calls** (verified by reading): `set({ selectedItemId })` then `loadDrill` or `set({ drillItemId: null })` (`src/store/designStore.ts:865`, `src/store/designStore.ts:868`, `src/store/designStore.ts:869`); subscribers see an intermediate state where the selected piece is not yet the loaded one. `src/viewer/ViewerScene.tsx:391` guards for exactly that mismatch.
3. **Three selection vocabularies** (coordination; verified by reading): `selectedId` (a space, `null` = whole piece, `undefined` = nothing), `selectedItemId` + `selectedItemIds` (pieces), `drillItemId` (the piece loaded for edits), plus `highlight` (parts) and, in `useUi`, `enteredId` and `pinnedId` (`src/ui/Inspector.tsx:553`, `src/viewer/ViewerScene.tsx:1593`). `withIds` (`src/store/designStore.ts:142`) patches one invariant between two of them on every `set`.
4. **Tri-state selection encoded as `string | null | undefined`** (verified by reading): callers convert between the states by hand (`src/store/designStore.ts:546`, `src/store/designStore.ts:547`).
5. **Hit-testing is duplicated per view by design** (verified by reading): the elevation uses the SVG matrix (`src/ui/Elevation.tsx:352`), the 3D view `hitToMm`; both then call the same core `drill`, which is the shared part.
