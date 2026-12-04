# Flow: share link through the backend (opt-in, online)

- Status: confirmed (verified by reading; no request was made).
- Entry point: `src/ui/Share.tsx:14` `ShareLinkDialog` (create); `src/ui/Share.tsx:24` `useShareLink` (open, mounted at `src/ui/App.tsx:120`).
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/Share.tsx:14` | `ShareLinkDialog` | "Share a link" for a synced design. |
| handler | `src/online/client.ts:506` | `createShare` | Creates the share row for the item's remote record. |
| state | `src/ui/Share.tsx:24` | `useShareLink` | On the receiving side: reads the token from the URL fragment and opens the preview dialog. |
| domain | `src/online/client.ts:540` | `openShare` | Fetches the shared item. |
| calculation | `src/ui/ShareDialogs.tsx:146` | `validateDesign` | The shared body is validated before it is shown. |
| side-effect | `src/ui/ShareDialogs.tsx:215` | `newId` | "Open a copy": a new id and date. |
| persistence | `src/ui/ShareDialogs.tsx:216` | `saveDesign` | The copy is saved, then loaded (`src/ui/ShareDialogs.tsx:217`). |
| rendering | `src/ui/Share.tsx:43` | `SharedItemDialog` | The preview with its cut list. |
| feedback | `src/ui/ShareDialogs.tsx:282` | error gate | A note when the shared design has errors. |

## Failure path

- Offline when opening: `openShare` returns the offline message (`src/online/client.ts:549`).
- A share that is gone, or a body that is not a valid design: the dialog shows that it cannot be opened (`src/ui/ShareDialogs.tsx:146`).
- A storage failure on "Open a copy": caught with a message in the dialog (`src/ui/ShareDialogs.tsx:226`).

## Issues

1. **A separate copy of the import sequence** (duplication; verified by reading): `src/ui/ShareDialogs.tsx:215` to `src/ui/ShareDialogs.tsx:217` re-implements "new id → save → load" beside `importDocument` (`src/ui/shell/importFile.ts:49`), without its picture and model handling.
2. **The fragment has several readers**: see [flow-share-code](flow-share-code.md) issue 1.
3. **A sixth copy of the error gate** (`src/ui/ShareDialogs.tsx:282`): see [flow-validation](flow-validation.md) issue 1.
