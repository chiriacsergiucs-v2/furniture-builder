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
| domain | `src/persist/backup.ts:356` | `existing` | Reads the rows; every design and project is validated before it is written (`src/persist/backup.ts:375`). |
| calculation | `src/persist/backup.ts:323` | `backupZip` | The zip variant builds one archive of everything. |
| side-effect | `src/persist/backup.ts:296` | `backupNow` | Writes one file per row into the chosen folder (File System Access API). |
| persistence | `src/persist/db.ts:854` | `setSetting` | The folder handle and the last backup time are kept in the settings table. |
| rendering | `src/ui/SavedData.tsx:83` | `SavedDataPanel` | Folder, last backup, buttons. |
| feedback | `src/ui/SavedData.tsx:448` | `BackupReminder` | A reminder when saves are older than the last backup; the change clock that feeds it is `src/ui/SavedData.tsx:53`. |

Restore: `restoreFromFolder` (`src/persist/backup.ts:458`) or `restoreFromZip` (`src/persist/backup.ts:478`) → `restoreFiles` (`src/persist/backup.ts:392`): each file is parsed and validated, then written with `db.designs.put` (`src/persist/backup.ts:433`); the panel's `run` wrapper shows the result (`src/ui/SavedData.tsx:107`, `src/ui/SavedData.tsx:116`).

## Failure path

- Folder permission lost, or a write fails: the background backup stops silently until the panel is opened; the panel's `run` shows the error text (`src/ui/SavedData.tsx:116`).
- A file that is not valid: skipped and counted.
- A storage failure during restore: the catch throws `RestoreStopped(0)` (`src/persist/backup.ts:449`), so the message always reports 0 items restored, whatever was written before the failure.

## Issues

1. **Restore reports 0 items on a mid-way failure** (verified by reading): `src/persist/backup.ts:449` and `src/persist/backup.ts:450` pass the literal 0 although rows written before the failure stay in the database.
2. **Restore bypasses the save functions** (duplicated persistence path; verified by reading): `restoreFiles` writes rows directly (`src/persist/backup.ts:433`) instead of through `saveDesign` (`src/persist/db.ts:286`); the row shape `{ id, name, updatedAt, design }` is therefore written in two places and must change together.
3. **The change clock does three settings operations per save** (theoretical cost): one `getSetting` and two `setSetting` per saved row (`src/ui/SavedData.tsx:57` to `src/ui/SavedData.tsx:59`), on every autosave.
4. **A persistence listener lives in a UI file** (coordination; verified by reading): `startChangeClock` is in `src/ui/SavedData.tsx:53` and is started from `src/ui/App.tsx:97` next to `startAutoBackup`, which lives in `src/persist`.
5. **Backup validates every row on each run** (theoretical cost): `existing` validates all designs and projects (`src/persist/backup.ts:375`), not only the dirty ones. Not measured.
