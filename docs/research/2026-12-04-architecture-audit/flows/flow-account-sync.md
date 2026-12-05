# Flow: account sign-in and sync (opt-in, online)

- Status: confirmed (verified by reading; no request was made — the backend was not exercised). Sub-item **not found in the repo**: sync of projects. `LocalTable` is `'designs' | 'templates' | 'images'` (`src/core/sync.ts:16`), so a project is never uploaded.
- Entry point: `src/store/accountActions.ts:38` `initAccount` (start, `src/ui/App.tsx:117`); `src/store/accountActions.ts:72` `signInWithPassword`; `src/online/client.ts:356` `startAutoSync`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain (a local save is synced)

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/persist/events.ts:30` | `emitSavedChange` | A design, template or picture row was saved. |
| handler | `src/online/client.ts:363` | `onSavedChange` listener | Debounce 3 s (`src/online/client.ts:356`), then `sync`. |
| state | `src/online/client.ts:197` | `sync` | One round at a time; a call during a round asks for one more (`src/online/client.ts:199`). |
| domain | `src/core/sync.ts:68` | `planSync` | Pure plan: create, update, pull, conflict, trash, unlink. |
| calculation | `src/online/client.ts:119` | `localItems` | Reads every local design, template and picture and hashes each (`src/core/sync.ts:56`). |
| side-effect | `src/online/client.ts:213` | `syncOnce` | Backend calls: `listRecords` (`src/online/client.ts:223`), `saveRecord`, `trashRecord`. Origins are fixed in `src/online/origins.ts:8`. |
| persistence | `src/online/client.ts:166` | `storeLocal` | A pulled record is validated and saved with `saveDesign` (`src/online/client.ts:175`); links are stored per account. |
| rendering | `src/store/accountStore.ts:115` | `online` | The account store loads the online module by dynamic import and mirrors its status. |
| feedback | `src/online/client.ts:330` | `refreshStatus` | Counts and conflicts for the Account dialog; state `offline` or `error` on failure (`src/online/client.ts:315`). |

## Failure path

- Offline or a failed request: caught in `syncOnce` (`src/online/client.ts:312`); the items stay on the device and the status says offline or error. Offline is recognised by `navigator.onLine`, by `/connection/i` on the error text, or by comparing with a translated sentence (`src/online/client.ts:313`, `src/online/client.ts:318`, `src/online/client.ts:319`).
- A pulled record that fails validation: `storeLocal` returns null and no link is written (`src/online/client.ts:174`); the record is skipped without a message (the `if (stored)` branch at `src/online/client.ts:261` has no else).
- A revision conflict: both versions are kept, the account's as a copy named "… (from your account)" (`src/online/client.ts:267`).
- The online module fails to load at start: `initAccount` catches (`src/store/accountActions.ts:52`).

## Issues

1. **Each round reads and hashes the whole local library twice and lists the remote twice** (redundant work; verified by reading, not measured): `syncOnce` calls `localItems` and `listRecords` (`src/online/client.ts:222`, `src/online/client.ts:223`), then `refreshStatus` calls both again (`src/online/client.ts:332`, `src/online/client.ts:347`). A round runs 3 s after every autosave while signed in.
2. **A pull triggers the next round** (circular update that terminates; verified by reading): `storeLocal` → `saveDesign` → `savedRows` → the sync listener (`src/online/client.ts:175`, `src/online/client.ts:363`). The loop ends when hashes match, at the cost of one extra full round.
3. **A pulled design does not reach the open editor** (theoretical lost update; verified by reading and search): the only `onSavedChange` listeners are `src/ui/History.tsx:271`, `src/ui/SavedData.tsx:54`, `src/persist/backup.ts:345` and `src/online/client.ts:363`; none reloads `useDesign`. If the open design is pulled, the editor keeps the old copy and its next autosave overwrites the pulled row. Not reproduced.
4. **Offline detection by message text** (verified by reading): `src/online/client.ts:318` and `src/online/client.ts:319` match an error string, one of them a translated sentence, so the result depends on the UI language and wording.
5. **Projects are outside sync and outside the data export of the account** (verified by reading for sync): `src/core/sync.ts:16`. Whether the UI tells the user was not checked.
6. **Module-level sync state** (testability; verified by reading): `running`, `again` (`src/online/client.ts:193`, `src/online/client.ts:194`) and the status object are module variables.
