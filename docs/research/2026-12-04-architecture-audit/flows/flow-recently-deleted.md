# Flow: delete, Recently deleted, restore, delete forever

- Status: confirmed (verified by reading).
- Entry point: `src/ui/shell/ProjectsPage.tsx:150` `remove`; `src/ui/shell/RecentlyDeleted.tsx:22`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/shell/ProjectsPage.tsx:150` | `remove` | Delete on a saved design or project, after a confirm. |
| handler | `src/ui/shell/ProjectsPage.tsx:176` | versions question | For a project with saved versions, a second question. |
| state | `src/ui/shell/ProjectsPage.tsx:164` | open-item swap | When the deleted item is the open one, the editor is given a fresh project. |
| domain | `src/persist/db.ts:372` | `moveToRecentlyDeleted` | The row moves to the recently-deleted table with its date. |
| calculation | `src/persist/db.ts:439` | `purgeRecentlyDeleted` | At start, rows older than 30 days are removed (`src/ui/App.tsx:102`). |
| side-effect | `src/persist/db.ts:276` | `savedRows` | The delete is announced to backup and sync. |
| persistence | `src/persist/db.ts:407` | `restoreRecentlyDeleted` | Restore puts the row back; `deleteForever` at `src/persist/db.ts:433`. |
| rendering | `src/ui/shell/RecentlyDeleted.tsx:22` | `RecentlyDeletedList` | The list, from `listRecentlyDeleted` (`src/persist/db.ts:397`). |
| feedback | `src/ui/App.tsx:105` | `setNotice` | "… removed from Recently deleted." after a purge. |

## Failure path

- Restore when the row is gone or its id is taken again: `restoreRecentlyDeleted` returns a result that is not `ok` and the list shows its message (`src/ui/shell/RecentlyDeleted.tsx:80`).
- A storage error while listing or acting: caught, a message is shown in the panel (`src/ui/shell/RecentlyDeleted.tsx:70`).
- A failed purge at start: swallowed (`src/ui/App.tsx:113`).

## Issues

1. **Deleting the open item builds a replacement project in the page component** (coordination; verified by reading): `src/ui/shell/ProjectsPage.tsx:164` repeats the "new project → save → open" sequence that exists in three other places (see [flow-project-create-open](flow-project-create-open.md)).
2. **A 65-line handler mixes confirm, storage, store and navigation** (verified by reading): `remove` spans `src/ui/shell/ProjectsPage.tsx:150` to `src/ui/shell/ProjectsPage.tsx:215`.
3. **The start-up purge error is swallowed** (verified by reading): `.catch(() => {})` at `src/ui/App.tsx:113`; a database that cannot be opened gives no message here (the reopen path reports separately, see [flow-startup-reopen](flow-startup-reopen.md)).
