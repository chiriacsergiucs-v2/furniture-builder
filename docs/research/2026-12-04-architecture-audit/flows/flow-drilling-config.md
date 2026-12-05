# Flow: drilling configuration (fastener edge distance and spacing → drilling positions)

- Status: confirmed, in a narrow form (verified by reading). There is no drilling editor. Drilling shows up three ways, all derived: shelf-pin rows as text in the cut list (`src/core/cutlist.ts:10` `drillingText`), handle holes on fronts (`src/core/cabinet.ts:129`), and positions for carcass joints and back fixings once the user types an edge distance (and a spacing for backs) on a fastener (`src/core/fasteners.ts:361` `fixingPositions`, `src/core/fasteners.ts:428` `backFixingPositions`). A screen that sets hole diameters, depths or patterns is not found in the repo.
- Entry point: `src/ui/Fasteners.tsx:37` `FastenersPanel`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/Fasteners.tsx:118` | `commit` | The user types a name, a count per joint and "From each end (mm)" (`src/ui/Fasteners.tsx:196`). |
| handler | `src/ui/Fasteners.tsx:137` | `setChoice` | Field checks first (`src/ui/Fasteners.tsx:125`, `src/ui/Fasteners.tsx:126`). |
| state | `src/store/fastenerStore.ts:39` | `set` | The fastener list is its own Zustand store, optimistic. |
| domain | `src/core/fasteners.ts:313` | `fastenerEdgeOk` | Whole number 0–5000. |
| calculation | `src/store/useView.ts:148` | `makeView` (fixings) | Positions are derived per piece and added to cut rows as notes (`src/store/useView.ts:158`). |
| side-effect | `src/store/fastenerStore.ts:52` | `failed` | On a failed write the list is read again from storage. |
| persistence | `src/store/fastenerStore.ts:41` | `saveFastener` | Device-level (`src/persist/db.ts:719`), not part of the design. |
| rendering | `src/ui/Output.tsx:458` | `FixingSketch` | Dots on the part outline in the parts list. |
| feedback | `src/ui/Fasteners.tsx:209` | edge hint / `field-error` | An invalid distance is marked at the field. |

## Failure path

- Invalid count or distance: `commit` returns without saving (`src/ui/Fasteners.tsx:125`, `src/ui/Fasteners.tsx:126`); the field shows the error class (`src/ui/Fasteners.tsx:209`).
- Storage refuses the write: "The fastener could not be saved on this device." and the list is re-read so no view counts an unsaved fastener (`src/store/fastenerStore.ts:41`, `src/store/fastenerStore.ts:54`).
- The list cannot be read: "Your fastener list could not be read from this browser." (`src/store/fastenerStore.ts:35`).

## Issues

1. **Every project piece is built again for the notes** (redundant calculation; verified by reading): `makeView` calls `buildModel(item.design)` per item (`src/store/useView.ts:150`) although `projectModel.pieces` already holds each piece's model (`src/core/projectModel.ts:80`).
2. **Drilling positions depend on device settings, not on the document** (verified by reading): the same project prints different notes on another device because the fastener list is device data (`src/store/fastenerStore.ts:8`); `useView` therefore mixes document state and device state in one derived object (`src/store/useView.ts:207`).
3. **The store imports `src/persist/db` directly** (verified by reading): `src/store/fastenerStore.ts:5` and `src/store/priceStore.ts:7`, beside the `libraryStore` facade whose header says it is "the one way" to the saved lists (`src/store/libraryStore.ts:2`) — the facade rule is for `src/ui`, so this is consistent but there are two access styles.
