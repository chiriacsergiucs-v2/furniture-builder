# Flow: backup to a folder or a zip, and restore

- Status: confirmed (verified by reading).
- Entry point: `src/ui/SavedData.tsx:83` `SavedDataPanel` (More → Saved data); automatic backup starts in `src/ui/App.tsx:97`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain (automatic folder backup after a save)

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/persist/events.ts:30` | `emitSavedChange` | Any save or delete of a row. |
| handler | `src/persist/backup.ts:344` | `startAutoBackup` | Listener; skips the `settings` table (`src/persist/backup.ts:346`), debounces 4 s. |
| state | `src/persist/backup.ts:305` | `takeDirty` | A module-level set of changed rows. |
| domain | `src/persist/backup.ts:251` | `changedFiles` | Only rows saved since the last backup are read; the first backup of a visit reads everything (`src/persist/backup.ts:240` `fullFiles`). |
| calculation | `src/persist/backup.ts:323` | `backupZip` | The zip variant builds one archive of everything; the file layout is core code (`src/core/backup.ts:199` `planRestore` for the way back). |
| side-effect | `src/persist/backup.ts:296` | `backupNow` | Writes one file per row into the chosen folder (File System Access API). |
| persistence | `src/persist/backup.ts:168` | `record` | The backup status is recorded (`src/persist/backup.ts:168`); settings writes go through `setSetting` (`src/persist/db.ts:854`). |
| rendering | `src/ui/SavedData.tsx:83` | `SavedDataPanel` | Folder, last backup, buttons. |
| feedback | `src/ui/SavedData.tsx:448` | `BackupReminder` | A reminder when saves are older than the last backup; the change clock that feeds it is `src/ui/SavedData.tsx:53`. |

Restore: `restoreFromFolder` (`src/persist/backup.ts:458`) or `restoreFromZip` (`src/persist/backup.ts:478`) → `restoreFiles` (`src/persist/backup.ts:392`): `planRestore` compares the files with what the device holds (`src/persist/backup.ts:396`; `existing` validates the stored designs and projects it compares with, `src/persist/backup.ts:375`), pictures are re-encoded, then one transaction writes the rows (`src/persist/backup.ts:433`); the panel's `run` wrapper shows the result (`src/ui/SavedData.tsx:107`, `src/ui/SavedData.tsx:116`).

## Failure path

- No folder, or permission must be given again: `backupNow` records a status with an error text (`src/persist/backup.ts:299`, `src/persist/backup.ts:302`). The automatic backup runs only while permission is `granted` (`src/persist/backup.ts:351`), so it stops without a message until the panel or the reminder is seen.
- A write error: caught, the cache is dropped and "Backup failed: {why}" is recorded (`src/persist/backup.ts:312`).
- A picture that cannot be decoded during restore: listed as skipped with its reason (`src/persist/backup.ts:407`).
- A storage failure during restore: the transaction rolls back and `RestoreStopped(0)` is thrown (`src/persist/backup.ts:449`); 0 is correct because nothing stays written.

## Issues

1. **Restore writes rows without the save functions** (duplicated persistence path; verified by reading): `restoreFiles` puts rows directly (`src/persist/backup.ts:433`) instead of through `saveDesign` (`src/persist/db.ts:286`, `src/persist/db.ts:287`), because it needs one transaction; the row shape `{ id, name, updatedAt, design }` is written in two files and must change together.
2. **The change clock does three settings operations per save** (theoretical cost): one `getSetting` and two `setSetting` per saved row (`src/ui/SavedData.tsx:57` to `src/ui/SavedData.tsx:59`), on every autosave.
3. **A persistence listener lives in a UI file** (coordination; verified by reading): `startChangeClock` is in `src/ui/SavedData.tsx:53` and is started from `src/ui/App.tsx:97` next to `startAutoBackup`, which lives in `src/persist`.
4. **Module-level mutable state** (testability; verified by reading): `cache`, `timer`, `chosen` and `persistAsked` are module variables (`src/persist/backup.ts:228`, `src/persist/backup.ts:339`, `src/persist/backup.ts:116`, `src/persist/backup.ts:92`); a test must reset the module to get a clean backup state.
