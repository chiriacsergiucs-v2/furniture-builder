# Flow: create, open, duplicate a project or piece (Projects page, New dialog)

- Status: confirmed (verified by reading).
- Entry point: `src/ui/shell/ProjectsPage.tsx:52` `ProjectsPage`; `src/ui/Dialogs.tsx:63` `NewDialog`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain (create a project)

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/shell/ProjectsPage.tsx:308` | `create` (button "Create a new project") | Also `src/ui/Dialogs.tsx:143` ("Project with several pieces"). |
| handler | `src/ui/shell/ProjectsPage.tsx:114` | `create` | Asks the name (`askText`), then `newProject` (`src/ui/shell/ProjectsPage.tsx:119`). |
| domain | `src/core/projectDoc.ts:494` | `newProject` | A new empty project document. |
| persistence | `src/persist/db.ts:340` | `saveProject` | Saved **before** it opens (`src/ui/shell/ProjectsPage.tsx:122`); `savedRows` reports the write (`src/persist/db.ts:342`). |
| state | `src/store/designStore.ts:549` | `openProject` | Replaces the project, clears both undo stacks, sets `sessionBase` (`src/store/designStore.ts:567`). |
| calculation | `src/core/projectModel.ts:72` | `buildProjectModel` | Called from `openProject` (`src/store/designStore.ts:555`). |
| side-effect | `src/persist/events.ts:229` | `emitSavedChange` | Folder backup and account upload listeners are queued. |
| rendering | `src/ui/App.tsx:135` | `onOpened` → `setPage('editor')` | The editor page shows the project. |
| feedback | `src/ui/shell/ProjectsPage.tsx:249` | "Open now" chip | On the next visit to the list; no toast on success. |

Open a saved row: `openProject(r.project)` (`src/ui/shell/ProjectsPage.tsx:378`) or `load(r.design, { fromStorage: true })` (`src/ui/shell/ProjectsPage.tsx:401`). Duplicate: `copyProject`/`copyDesign` (`src/ui/shell/ProjectsPage.tsx:144`, `src/persist/db.ts:483`, `src/persist/db.ts:501`).

## Failure path

- Save fails on create: the message "The project could not be saved in this browser's storage." and nothing opens (`src/ui/shell/ProjectsPage.tsx:124`, `src/ui/Dialogs.tsx:109`).
- The list cannot be read: `listProjects` rejection shows "Saved work could not be read from this browser." and an empty list (`src/ui/shell/ProjectsPage.tsx:95`); a `listDesigns` rejection shows the message but leaves the previous `pieces` state (`src/ui/shell/ProjectsPage.tsx:101`).
- A row that does not validate is listed without its document and cannot be opened (`src/persist/db.ts:318`, `src/ui/shell/ProjectsPage.tsx:375`).
- Duplicate of an unreadable row: refused with a reason (`src/persist/db.ts:487`), but the page replaces the reason with the generic text (`src/ui/shell/ProjectsPage.tsx:147`) — the specific reason built at `src/persist/db.ts:471` is dropped.

## Issues

1. **"new project → save → open" is written four times** (duplication; verified by reading): `src/ui/shell/ProjectsPage.tsx:119`, `src/ui/shell/ProjectsPage.tsx:165`, `src/ui/Dialogs.tsx:104`, `src/ui/Dialogs.tsx:237`, each with its own copy of the error text.
2. **Every list read validates every stored document** (redundant validation; theoretical cost): `listDesigns` and `listProjects` run `validateDesign`/`validateProject` on each row (`src/persist/db.ts:318`, `src/persist/db.ts:350`), `refresh` runs on arrival, after Settings close and after each sync (`src/ui/shell/ProjectsPage.tsx:110`); opening the row then runs `upgradeDesign` again in `load` (`src/store/designStore.ts:495`).
3. **Uneven guarding of validators** (verified by reading): `copyDesign` wraps the validator in `problems` because one "that throws on the way is a problem too" (`src/persist/db.ts:464`); `listDesigns` and `loadDesign` call the same validator bare (`src/persist/db.ts:318`, `src/persist/db.ts:325`), so a throw would reject the whole list. Whether `validateDesign` can throw was not established (theoretical).
4. **The specific copy-refusal reason is discarded** (feedback; verified by reading): see the failure path.
