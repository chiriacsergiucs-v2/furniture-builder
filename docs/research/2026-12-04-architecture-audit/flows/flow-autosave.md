# Flow: persistence — autosave of the open design or project

- Status: confirmed (verified by reading). Editor-critical.
- Entry point: `src/ui/shell/SaveStatus.tsx:28` `SaveStatus`, mounted in the bar (`src/ui/shell/AppBar.tsx:377`).
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/store/designStore.ts:204` | `set` | Any commit gives a new `design` or `project` reference. |
| handler | `src/ui/shell/SaveStatus.tsx:66` | design effect | A React effect on `design`; the project effect is at `src/ui/shell/SaveStatus.tsx:86`. |
| state | `src/ui/shell/SaveStatus.tsx:17` | `SAVE_TEXT` | Component state `save`: saving, saved, failed. |
| domain | `src/ui/shell/SaveStatus.tsx:72` | pristine guard | A design opened from storage and untouched is not written. Pieces inside a project and template edits are skipped (`src/ui/shell/SaveStatus.tsx:69`). |
| calculation | `src/ui/shell/SaveStatus.tsx:80` | 400 ms timer | Debounce; a newer edit cancels the pending save. |
| side-effect | `src/ui/shell/SaveStatus.tsx:70` | `rememberLast` | The last-opened id goes to local storage before the save; `keepSessionVersion` snapshots a project once per session (`src/ui/shell/SaveStatus.tsx:93`). |
| persistence | `src/persist/db.ts:286` | `saveDesign` | One Dexie `put`; `saveProject` at `src/persist/db.ts:340`. Then `savedRows` → `emitSavedChange` (`src/persist/db.ts:276`, `src/persist/events.ts:30`). |
| rendering | `src/ui/shell/SaveStatus.tsx:28` | `SaveStatus` | The status text in the bar. |
| feedback | `src/ui/shell/SaveStatus.tsx:17` | `SAVE_TEXT` | The saving, saved or failed text. |

After a save, four listeners run: folder backup (`src/persist/backup.ts:345`), the change clock (`src/ui/SavedData.tsx:54`), the History panel (`src/ui/History.tsx:271`) and account sync (`src/online/client.ts:363`).

## Failure path

- A rejected `put` (quota, private mode, blocked database): the promise rejects and the status becomes failed (`src/ui/shell/SaveStatus.tsx:78`, `src/ui/shell/SaveStatus.tsx:96`); the edit stays in memory and the next edit tries again (`src/ui/shell/SaveStatus.tsx:76`). There is no retry timer and no app-wide notice.
- The failed text is on screen only on the editor page: `SaveStatus` returns `null` when `shown` is false (`src/ui/shell/SaveStatus.tsx:101`), and `shown` is `page === 'editor'` (`src/ui/shell/AppBar.tsx:377`). The effects keep running on the other pages, so a save that fails there shows nothing; the state is still failed when the user returns to the editor, until the next save. (Corrected after review pass 2: the first version said the text "stays in the bar".)
- One text for every cause: any rejection shows "Not saved — browser storage unavailable" (`src/ui/shell/SaveStatus.tsx:21`), a full disk (quota) included; the error object is not read (`src/ui/shell/SaveStatus.tsx:78`).
- A failed session version is swallowed: `keepSessionVersion` is called without `await` and with an empty `catch` (`src/ui/shell/SaveStatus.tsx:93`). It takes the session base out of the store before it writes (`src/store/versions.ts:24`, `src/store/designStore.ts:1106`), so after a failed write the "project as it was opened" version of that session is not kept and nothing says so (verified by reading; not reproduced).
- A failed reopen at start: see [flow-startup-reopen](flow-startup-reopen.md).

## Issues

1. **Persistence is driven by a UI component** (coordination, testability; verified by reading): the only code that saves the open document is two effects in `SaveStatus` (`src/ui/shell/SaveStatus.tsx:66`, `src/ui/shell/SaveStatus.tsx:86`). If the bar does not mount, nothing is saved; the rule cannot be tested without rendering React.
2. **No flush when the page is hidden or closed** (theoretical data loss; verified by reading and search): a search for `pagehide`, `beforeunload` and `visibilitychange` finds only `src/ui/Gaps.tsx:110`; an edit made in the last 400 ms before the tab closes is not written. Not reproduced.
3. **Double save after create and import** (redundant work; verified by reading): the wizard and the import save the document, then `load` without `fromStorage` leaves `pristine` false (`src/store/designStore.ts:504`), so the effect saves the same design again with a 0 ms delay (`src/ui/shell/importFile.ts:105`, `src/ui/shell/importFile.ts:106`, `src/ui/wizardParts.tsx:751`, `src/ui/shell/SaveStatus.tsx:80`). A project is not saved twice: `openProject` sets `projectDirtyAt: 0` (`src/store/designStore.ts:560`).
4. **Each save fans out to four listeners** (theoretical cost): one keystroke-sized edit leads to a put, a backup debounce, three settings reads/writes in the change clock (`src/ui/SavedData.tsx:57`), a History refresh and, when signed in, a sync round.
5. **Whole-document writes** (verified by reading): every save puts the whole design or project (`src/persist/db.ts:287`); for a project with embedded pictures or models the cost per edit was not measured.
6. **Failure feedback is partial** (feedback; verified by reading): see the failure path — the text is hidden off the editor page, is the same for every cause, and the session-version failure has no feedback at all.
