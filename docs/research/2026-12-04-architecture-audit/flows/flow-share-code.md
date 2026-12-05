# Flow: share by code or link fragment (offline)

- Status: confirmed (verified by reading). No network: the design is packed into text.
- Entry point: `src/ui/ShareCode.tsx:30` `CopyCodeDialog`; `src/ui/ShareCode.tsx:120` `OpenFromCode`; `src/ui/ShareCode.tsx:208` `useOpenLink`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/ShareCode.tsx:30` | `CopyCodeDialog` | "Copy a code" for the open design. |
| handler | `src/ui/ShareCode.tsx:15` | `copy` | Clipboard write with a fallback. |
| domain | `src/core/shareCode.ts:70` | `encodeCode` | Compress and encode; size limits at `src/core/shareCode.ts:16`. |
| calculation | `src/core/shareCode.ts:89` | `decodeCode` | The way back, with the same limits. |
| state | `src/ui/ShareCode.tsx:113` | `openCode` | Decodes, then hands the document to `importDocument` (`src/ui/ShareCode.tsx:116`). |
| side-effect | `src/ui/ShareCode.tsx:208` | `useOpenLink` | A link with the code in the URL fragment opens it at start (`src/ui/shell/ProjectsPage.tsx:131`). |
| persistence | `src/ui/shell/importFile.ts:105` | `saveDesign` | The opened copy is saved as a new design. |
| rendering | `src/ui/ShareCode.tsx:120` | `OpenFromCode` | The paste dialog. |
| feedback | `src/ui/ShareCode.tsx:113` | `openCode` | The decode or import message. |

## Failure path

- A code that is too long, damaged or not a design: `decodeCode` returns a problem and the dialog shows it (`src/core/shareCode.ts:89`, `src/ui/ShareCode.tsx:113`).
- After decoding, the failure paths of [flow-import-file](flow-import-file.md) apply.

## Issues

1. **Four independent readers of the URL fragment** (coordination; verified by reading): page routing (`src/ui/shell/usePage.ts:5`), share links (`src/ui/Share.tsx:24`), share codes (`src/ui/ShareCode.tsx:208`) and sign-in parameters (`src/store/accountActions.ts:28`) each parse `location.hash` themselves; nothing owns the fragment or its precedence.
2. **`useOpenLink` is mounted by the Projects page** (verified by reading): `src/ui/shell/ProjectsPage.tsx:131`; a code link is therefore handled only while that page is the one mounted, while `useShareLink` is mounted by the shell (`src/ui/App.tsx:120`).
