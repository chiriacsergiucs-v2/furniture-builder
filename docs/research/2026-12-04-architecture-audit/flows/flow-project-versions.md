# Flow: project versions (History panel: save, restore, delete)

- Status: confirmed (verified by reading).
- Entry point: `src/ui/History.tsx:123` (Save a version), `src/ui/History.tsx:182` (Restore), `src/ui/History.tsx:220` (Delete); automatic session version from autosave (`src/ui/shell/SaveStatus.tsx:93`).
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/History.tsx:182` | Restore | The user restores a saved version. |
| handler | `src/store/versions.ts:32` | `restoreVersion` | Checks the version belongs to the open project. |
| persistence | `src/persist/db.ts:520` | `saveProjectVersion` | The current state is saved first as a "before restore" version. |
| domain | `src/store/versions.ts:38` | `restoredProject` | The version's content under the open project's identity. |
| state | `src/store/designStore.ts:1101` | `restoreProjectTo` | Replaces the project as one undoable step. |
| calculation | `src/core/projectModel.ts:72` | `buildProjectModel` | The restored project is rebuilt. |
| side-effect | `src/store/versions.ts:23` | `keepSessionVersion` | Once per session, at the first change, the project as opened is kept as a version. |
| rendering | `src/ui/History.tsx:271` | saved-change listener | The list refreshes when a version row changes; list read through `listProjectVersions` (`src/persist/db.ts:525`). |
| feedback | `src/ui/History.tsx:182` | restore result | A message when the restore did not happen. |

## Failure path

- The project changed or was switched while the backup version was being written: `restoreVersion` returns false and nothing is replaced (`src/store/versions.ts:37`).
- The version belongs to another project: false (`src/store/versions.ts:34`).
- The automatic session version fails to save: swallowed (`src/ui/shell/SaveStatus.tsx:93`); the project save itself continues.

## Issues

1. **A UI file subscribes to the persistence event bus directly** (boundary; verified by reading): `src/ui/History.tsx:271` uses `onSavedChange` from `src/persist/events.ts:30`'s module instead of a store.
2. **Version logic is split over three layers** (coordination; verified by reading): the session base is store state (`src/store/designStore.ts:1106` `takeSessionBase`), the trigger is in the autosave component (`src/ui/shell/SaveStatus.tsx:93`), the write is in `src/store/versions.ts:23`.
3. **A failed session version is silent** (verified by reading): `.catch(() => {})` at `src/ui/shell/SaveStatus.tsx:93`; the user is not told that the "as opened" snapshot does not exist.
