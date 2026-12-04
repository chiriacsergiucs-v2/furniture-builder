# Flow: start-up and reopening the last work

- Status: confirmed (verified by reading; nothing here was run in a browser).
- Entry point: `src/main.tsx:34` `start`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/main.tsx:43` | `start` | The page loads; `void start()` runs after theme and cut-title setup (`src/main.tsx:25`). |
| handler | `src/main.tsx:35` | `langReady` | The language dictionary is awaited before the app module is imported (`src/main.tsx:36`). |
| state | `src/store/designStore.ts:456` | `templates[0].create` | The store is created with a placeholder piece and its model (`src/store/designStore.ts:459`). |
| domain | `src/persist/db.ts:354` | `loadProject` | `SaveStatus` asks for the last project id (`src/ui/shell/SaveStatus.tsx:40`), else the last design id (`src/ui/shell/SaveStatus.tsx:50`). |
| calculation | `src/store/designStore.ts:549` | `openProject` | `resolvePlacements` then `buildProjectModel` (`src/store/designStore.ts:552`, `src/store/designStore.ts:555`); a piece goes through `load` → `upgradeDesign` → `buildModel` (`src/store/designStore.ts:495`). |
| side-effect | `src/ui/App.tsx:96` | `startAutoBackup` | Start-up effects: auto backup and change clock (`src/ui/App.tsx:97`), the 30-day purge (`src/ui/App.tsx:102`), the account (`src/ui/App.tsx:117`), share links (`src/ui/App.tsx:120`), the service worker (`src/main.tsx:46`). |
| persistence | `src/persist/db.ts:841` | `rememberLastProject` | After `started`, the open ids are written to `localStorage` (`src/ui/shell/SaveStatus.tsx:70`, `src/ui/shell/SaveStatus.tsx:88`). |
| rendering | `src/ui/App.tsx:157` | `EditorWork` | The editor stays mounted on every page; pages are lazy (`src/ui/App.tsx:30`). |
| feedback | `src/ui/App.tsx:105` | `setNotice` | Only the purge says something ("… removed from Recently deleted"). A reopened project or piece shows no message. |

## Failure path

- A stored row that no longer validates makes `loadProject`/`loadDesign` return `undefined` (`src/persist/db.ts:356`, `src/persist/db.ts:325`); the `if (p)` guard skips it and the placeholder piece stays (`src/ui/shell/SaveStatus.tsx:44`). The user is told nothing.
- A storage error is swallowed: `.catch(() => {})` at `src/ui/shell/SaveStatus.tsx:46` and `src/ui/shell/SaveStatus.tsx:56`. Same result: the placeholder, no message.
- In both failure cases `pristine` is not set to `true` (that happens only in the "nothing to reopen" branch, `src/ui/shell/SaveStatus.tsx:60`; the store starts with `pristine: false`, `src/store/designStore.ts:470`). The autosave effect then runs with `dirtyAt` 0 and saves the placeholder at once (`src/ui/shell/SaveStatus.tsx:72`, `src/ui/shell/SaveStatus.tsx:76`) and `rememberLast` overwrites the remembered id (`src/ui/shell/SaveStatus.tsx:70`). When the failed reopen was a project, the project effect also runs with `project` null and clears the remembered project id (`src/ui/shell/SaveStatus.tsx:88`), so the next start no longer tries it. The comment at `src/ui/shell/SaveStatus.tsx:35` says the placeholder "never lands in the library"; for a failed reopen the code does not hold that. Verified by reading; not reproduced.
- The purge failure is swallowed (`src/ui/App.tsx:113`); `initAccount` swallows offline (`src/store/accountActions.ts:52`).

## Issues

1. **Silent failed reopen, then the placeholder is saved** (reliability; verified by reading): see the failure path above.
2. **Start-up work is spread over four owners** (coordination; verified by reading): `src/main.tsx:25` (theme), `src/ui/App.tsx:96` (backup, purge, account, share link) and `src/ui/shell/SaveStatus.tsx:38` (reopen) each start part of it; the reopen lives in a status-badge component.
3. **The start-up model is built and thrown away** (theoretical cost): the placeholder's `buildModel` at `src/store/designStore.ts:459` runs on every start even when a project is reopened a moment later.
