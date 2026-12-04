# Flow: import a design or project file

- Status: confirmed (verified by reading).
- Entry point: `src/ui/shell/importFile.ts:26` `importFile`, called from `src/ui/shell/ProjectsPage.tsx:133` and `src/ui/shell/MoreMenu.tsx:300`; share codes reuse `importDocument` (`src/ui/ShareCode.tsx:116`).
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/shell/MoreMenu.tsx:300` | file input | The user picks a `.json` file. |
| handler | `src/ui/shell/importFile.ts:26` | `importFile` | Size limit (`src/ui/shell/importFile.ts:28`, limit at `src/ui/shell/importFile.ts:12`), text read, `JSON.parse` in a try (`src/ui/shell/importFile.ts:36`). |
| domain | `src/ui/shell/importFile.ts:49` | `importDocument` | Kind detection, then `validateProject` or `validateDesign` (`src/ui/shell/importFile.ts:78`). |
| calculation | `src/ui/shell/importFile.ts:94` | `takePictures` | Embedded pictures and 3D models are moved into their tables (`src/ui/shell/importFile.ts:96`); the copy gets new ids. |
| persistence | `src/ui/shell/importFile.ts:101` | `saveProject` | Or `saveDesign` (`src/ui/shell/importFile.ts:105`). |
| state | `src/ui/shell/importFile.ts:102` | `openProject` | Or `load` (`src/ui/shell/importFile.ts:106`). |
| side-effect | `src/persist/db.ts:276` | `savedRows` | Backup and sync listeners. |
| rendering | `src/ui/shell/ProjectsPage.tsx:133` | `onOpened` | The page switches to the editor. |
| feedback | `src/ui/shell/importFile.ts:117` | error text | The caller shows the returned text (`setMsg` in the Projects page, `setNotice` in More). |

## Failure path

- Too large: refused before reading (`src/ui/shell/importFile.ts:28`).
- Not JSON: refused (`src/ui/shell/importFile.ts:36`).
- Invalid document: refused with the first validation messages (`src/ui/shell/importFile.ts:78`).
- Any exception after validation — storage, but also a bug in picture or model handling or in `load`: the catch-all returns "That file could not be saved on this device." (`src/ui/shell/importFile.ts:117`).

## Issues

1. **The catch-all mislabels every error as a storage failure** (verified by reading): `src/ui/shell/importFile.ts:117` wraps validation-passed processing, saving and store loading in one catch with one message.
2. **Import logic lives under `src/ui/shell`** (coordination, testability; verified by reading): the file validates, re-identifies, persists and drives the store; three UI callers show its result in three different ways (`src/ui/shell/ProjectsPage.tsx:133`, `src/ui/shell/MoreMenu.tsx:300`, `src/ui/ShareCode.tsx:116`).
3. **A third copy of "new id → save → load"** (duplication; verified by reading): `src/ui/ShareDialogs.tsx:215` to `src/ui/ShareDialogs.tsx:217` does the same for a shared item without `importDocument`.
4. **A design is saved twice** (verified by reading): see [flow-autosave](flow-autosave.md) issue 3.
5. **Save before load** (theoretical): the row is written (`src/ui/shell/importFile.ts:105`) before the store accepts it (`src/ui/shell/importFile.ts:106`); if `load` threw, the row would stay saved while the user is told it could not be saved. Not reproduced.
