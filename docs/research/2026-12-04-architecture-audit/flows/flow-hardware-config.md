# Flow: hardware configuration (handles, hardware products, fasteners)

- Status: confirmed (verified by reading). Hardware is mostly derived: the generators emit hardware items; the user configures handles on a space, picks a seller product per hardware line, and names fasteners. No hardware spec is invented (ADR-010 is cited in the code at `src/core/fasteners.ts:102`).
- Entry point: `src/ui/Inspector.tsx:853` `HandleEditor`; `src/ui/Shopping.tsx:512`; `src/ui/Fasteners.tsx:37` `FastenersPanel`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain (pick a product for a hardware line)

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/Shopping.tsx:647` | `setHardwareProduct` | The user picks a seller product for a shopping line (or clears it, `src/ui/Shopping.tsx:626`). |
| handler | `src/ui/Shopping.tsx:524` | `setHardwareProduct` | Local wrapper around the store action (`src/ui/Shopping.tsx:512`). |
| state | `src/store/designStore.ts:1121` | `setHardwareProduct` | Project view → `commitProject`; otherwise `commit` (`src/store/designStore.ts:1123`, `src/store/designStore.ts:1124`). |
| domain | `src/core/sellers/choices.ts:11` | `withHardwareProduct` | Also `projectWithHardwareProduct` (`src/core/sellers/choices.ts:109`). |
| calculation | `src/core/cutlist.ts:121` | `hardwareSummary` | The hardware list is derived in `makeView` (`src/store/useView.ts:190`; project: `src/store/useView.ts:169`). |
| side-effect | `src/store/designStore.ts:185` | `past` | Undo step. |
| persistence | `src/ui/shell/SaveStatus.tsx:76` | `saveDesign` | Autosave; the choice is part of the design or project document. |
| rendering | `src/ui/Output.tsx:493` | `Hardware` | The Hardware tab and the Shopping list (`src/ui/Shopping.tsx:99`). |
| feedback | `src/ui/shell/EstimateChip.tsx:13` | `useEstimate` | The running estimate changes. |

Handles: `HandleEditor.setH` → `onChange` → `updateSpace` (`src/ui/Inspector.tsx:862`), then as [flow-space-edit](flow-space-edit.md). Fasteners: see [flow-drilling-config](flow-drilling-config.md).

## Failure path

- A locked piece or kit refuses the commit with a `notice` (`src/store/designStore.ts:161`); `setHardwareProduct` returns nothing (`src/store/designStore.ts:1121`), so the Shopping list cannot show the reason itself.
- A handle bar longer than its front: a warning and no holes (`src/core/cabinet.ts:131`).
- Seller catalogs fail to load: not traced in this batch (not verified).

## Issues

1. **Every hardware edit rebuilds the geometry** (redundant calculation; verified by reading): a product choice changes no panel, yet `commit` runs `buildModel` (`src/store/designStore.ts:184`) and, in a project, `buildProjectModel` (`src/store/designStore.ts:370`); the `placeItem` cache (`src/core/projectPlace.ts:197`) only helps pieces whose item object is unchanged.
2. **Where a choice is stored depends on the view** (coordination; verified by reading): the same action writes to the project or to the open design depending on `editingItemId` (`src/store/designStore.ts:1123`); `addSellerItem` repeats the branch (`src/store/designStore.ts:1129`), `setOwnedParts` too (`src/store/designRunActions.ts:302`).
3. **No result from the action** (verified by reading): see the failure path.
