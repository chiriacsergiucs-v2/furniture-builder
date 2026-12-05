# Flow: catalog insert (a catalog or saved piece into a design or project)

- Status: confirmed (verified by reading).
- Entry point: `src/ui/CatalogPage.tsx:166` `take`; `src/ui/Project.tsx:1425` `AddPieceList`; drag from the list into 3D: `src/viewer/catalogDrop.tsx:47`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/CatalogPage.tsx:166` | `take` | "Use this" on a catalog variant; in a project, a tap in Add a piece (`src/ui/Project.tsx:1440`). |
| handler | `src/core/catalog/index.ts:36` | `insertVariant` | The variant becomes a design; called by the catalog list (`src/ui/Catalog.tsx:380`). |
| state | `src/store/designStore.ts:578` | `addPiece` | In a project: `makeItem` with the project settings, then `commitProject`. Outside a project: `load` (`src/ui/CatalogPage.tsx:168`). |
| domain | `src/core/insertTemplate.ts:52` | `insertTemplate` | A saved set of pieces is inserted as a block (`src/store/designStore.ts:1091`). |
| calculation | `src/core/drag3d.ts:77` | `floorDrop` | A drag into 3D computes the drop place while moving (`src/viewer/catalogDrop.tsx:67`) and `addPieceAt` commits it (`src/store/designStore.ts:586`). |
| side-effect | `src/store/designStore.ts:584` | `set` | The new piece is selected and marked as being placed. |
| persistence | `src/ui/shell/SaveStatus.tsx:66` | autosave effect | The project or design is saved by autosave. |
| rendering | `src/ui/CatalogPage.tsx:79` | `itemFacts` | The catalog cards show size and part facts computed from a built model per variant (memoised per family, `src/ui/CatalogPage.tsx:902`). |
| feedback | `src/ui/Project.tsx:1449` | `listDesigns` | The saved pieces list, or a read-failure note. |

## Failure path

- No project open: `addPiece` returns silently (`src/store/designStore.ts:580`).
- Saved pieces cannot be read: the list says so instead of showing an empty list (`src/ui/Project.tsx:1449`).
- A template that inserts nothing: `insertTemplate` returns an empty list (`src/store/designStore.ts:1095`); what the caller shows was not traced.
- A refused commit (lock): the commit's return value is not read by `addPiece` (`src/store/designStore.ts:583`), which then selects an item id that was not added (verified by reading; whether a lock can refuse an add was not established).

## Issues

1. **`addPiece` ignores the commit result and then sets selection** (verified by reading): `src/store/designStore.ts:583` and `src/store/designStore.ts:584`; two store updates per add, and the second does not depend on the first succeeding.
2. **`insertTemplate` makes at least three store updates** (verified by reading): commit, `set`, then `selectItems` (`src/store/designStore.ts:1096` to `src/store/designStore.ts:1098`).
3. **The catalog page builds a model per variant to show facts** (redundant calculation — theoretical cost, not measured): `itemFacts` (`src/ui/CatalogPage.tsx:79`) runs for every variant of a shown family.
4. **Three ways to add a piece with three placement rules** (coordination; verified by reading): tap-add then place (`addPiece`), drag-drop (`addPieceAt`), template block (`insertTemplate` then `placeAt`, `src/store/designRoomActions.ts:30`).
