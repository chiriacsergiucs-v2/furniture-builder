# Module analysis: src/persist, src/online, supabase (batch S2-B)

Baseline commit `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Owners as data:
[../data/state-ownership.json](../data/state-ownership.json). The stores that sit on top of this layer:
[store.md](store.md). The editor view: [../editor-state-map.md](../editor-state-map.md).

## Scope and method

- Scope: `src/persist/` (9 files, 2 430 lines), `src/online/` (7 files, 1 123 lines) and `supabase/` (2 TypeScript
  files, 3 SQL migrations, `config.toml`, `.gitignore`). Sizes are measured (`data/metrics.json`, `wc -l` for SQL).
- The backend was audited **from the files only**. No remote project, dashboard or MCP tool was called. Whether the
  migrations are applied anywhere is not known from the repository, except for the migration that says about itself
  that it is not (supabase/migrations/20261127000000_records_writes_via_functions.sql:4).
- Labels: **measured** (stage 1 data or a named grep), **verified by reading**, **theoretical** (not run).

<a id="per-file-table"></a>

## Per-file table

Consumers and tests are direct importers from `data/dependency-graph.json`; "(dyn)" is an `import()`.

| File | Responsibility | Exports | Consumers | Side effects | Tests | Complexity | Refactoring candidate |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `src/persist/backup.ts` | Persistent-storage request and the folder backup: choose and allow a folder, write changed rows as files, back up to a zip, restore from a folder or zip as new copies. | `StorageState`, `storageState`, `askPersist`, `folderAccess`, `FolderState`, `folderState` and 12 more | src/ui 3 | File System Access API; IndexedDB `settings` rows; `navigator.storage.persist`; a 4 s timer after saved changes (src/persist/backup.ts:344). | 6: audit-reminder.test.tsx, audit-saving.test.tsx, backup-session.test.ts … | 486 lines, cyclomatic max 14, longest function 64. Six module variables hold session state (src/persist/backup.ts:92, src/persist/backup.ts:116, src/persist/backup.ts:180, src/persist/backup.ts:228, src/persist/backup.ts:339). | Low: cohesive; imported by the UI directly, not through `libraryStore`. |
| `src/persist/db.ts` | The Dexie database: 13 versions, 16 tables, and every named read and write function (designs, projects, recently deleted, versions, templates, pictures, decors, bands, prices, fasteners, models, account links, settings); the last-open pointers. | `StoredDesign`, `StoredProject`, `RecentlyDeleted`, `StoredImage`, `StoredModel`, `db` and 73 more | src/online 2, src/persist 5, src/store 7 | IndexedDB; localStorage (src/persist/db.ts:839); emits saved-row events (src/persist/db.ts:276); creates the database object at import (src/persist/db.ts:267). | 70: account-ui.test.tsx, audit-account.test.tsx, audit-output.test.tsx … | 856 lines, cyclomatic max 5, longest function 153. Low branching (cyclomatic max 5) but 856 lines and 70 direct test importers; the constructor is 153 lines of repeated schema text. | Medium: one file for every table; a split by table family is possible but each function is already small. "Do nothing" is defensible. |
| `src/persist/events.ts` | In-memory bus for "a saved row changed" and the set of rows changed since the last folder backup. | `onSavedChange`, `takeDirty`, `emitSavedChange` | src/online 1, src/persist 2, src/ui 2 | Module variables; `setTimeout(0)` delivery (src/persist/events.ts:35). | 3: backup.test.ts, persist.test.ts, recently-deleted.test.ts | 44 lines, cyclomatic max 3, longest function 15. 44 lines. | None. |
| `src/persist/gltf.ts` | glTF reader (three.js `GLTFLoader`), bounds and triangle count, thumbnail render. | `parseGltf`, `measure`, `thumbnail` | src/persist 1, src/persist(dyn) 1, src/ui(dyn) 1 | Creates a `WebGLRenderer` for the thumbnail and disposes it (src/persist/gltf.ts:48, src/persist/gltf.ts:70); blocks non-`data:`/`blob:` URLs (src/persist/gltf.ts:23). | 1: mesh-edit.test.tsx | 73 lines, cyclomatic max 4, longest function 31. Imports `three` from the persistence layer. | Low: rendering code under `src/persist`; lazy (`import()` in src/persist/models.ts:21). |
| `src/persist/gltfRoom.ts` | Turn a scanned room model (glTF) into a `Room`: floor outline, walls, openings; draw a wall picture from the model. | `ScanResult`, `scanToRoom`, `drawWall`, `renderWallImage` | src/ui 2, src/ui(dyn) 2 | WebGL draws to an off-screen canvas (src/persist/gltfRoom.ts:344); `WeakMap` of scan frames (src/persist/gltfRoom.ts:67). | 2: room-glb.test.tsx, room-glb-glue.test.ts | 425 lines, cyclomatic max 20, longest function 156. `scanToRoom` is 156 lines, cyclomatic 20. | Medium: geometry glue and rendering, not persistence; it stores nothing. |
| `src/persist/images.ts` | Material and wall pictures: scale and re-encode a picked picture, store it, embed pictures in exported files and take them from imported files. | `ImportResult`, `PictureEncoder`, `encodePicture`, `importImage`, `withPictures`, `takePictures` | src/persist 4, src/ui 8 | Canvas encode; IndexedDB `images`. | 8: audit-rest.test.tsx, seller-pictures.test.tsx, look-render.test.ts … | 207 lines, cyclomatic max 12, longest function 59. 207 lines. | None. |
| `src/persist/localPrefs.ts` | `readLocal` and `writeLocal`: guarded localStorage access. | `readLocal`, `writeLocal` | src/persist 1, src/store 13, src/ui 7 | localStorage. | 1: local-prefs.test.ts | 25 lines, cyclomatic max 3, longest function 9. 25 lines; fan-in 21. | None. |
| `src/persist/models.ts` | 3D model library: import a file, parse once per id, embed models in exported files and take them from imported files. | `importModelFile`, `ModelScene`, `loadModelScene`, `forgetModelScene`, `withModels`, `takeModels` | src/persist 1, src/store 2, src/ui 4 | IndexedDB `models`; module cache of parsed scenes (src/persist/models.ts:98). | 3: audit-output.test.tsx, audit-saving.test.tsx, model3d.test.ts | 256 lines, cyclomatic max 21, longest function 69. `importModelFile` cyclomatic 21. | Low: the scene cache is rendering state held in `src/persist`. |
| `src/persist/projectTemplateFile.ts` | Export and import of project-template files with their pictures and models. | `projectTemplateFile`, `readProjectTemplateFile` | src/ui 2 | IndexedDB through `images` and `models`. | 3: project-actions.test.tsx, room-surfaces.test.ts, templates-prices-shopping.test.ts | 58 lines, cyclomatic max 3, longest function 32. 58 lines. | None. |
| `src/online/SellerPicture.tsx` | A seller product picture as an `<img>`, only from an allowed seller origin. | `default` | src/ui(dyn) 1 | A network image load (src/online/SellerPicture.tsx:12). | no direct import | 23 lines, cyclomatic max 3, longest function 16. 23 lines. | None. |
| `src/online/client.ts` | The online chunk: backend selection, sync engine and status, open from account, auth pass-throughs, sign out, share links, privacy export and delete, assistant request. | `setBackend`, `getBackend`, `SyncStatus`, `onSyncStatus`, `sync`, `startAutoSync` and 20 more | src/store(dyn) 1 | Network through the `Backend`; IndexedDB reads and writes; a `window` `online` listener and a 3 s timer (src/online/client.ts:356). | 8: account-ui.test.tsx, assistant.test.ts, audit-account.test.tsx … | 612 lines, cyclomatic max 23, longest function 113. 612 lines, `syncOnce` 113 lines with cyclomatic 23; six module variables. | Medium: sync, auth, share, privacy and assistant in one module; they share only `getBackend`. |
| `src/online/fake.ts` | An in-memory `Backend` for tests. | `FakeServer`, `fakeServer`, `fakeBackend` | none in production | None outside its own object. | 8: account-ui.test.tsx, assistant.test.ts, audit-account.test.tsx … | 214 lines, cyclomatic max 6, longest function 173. No production importer (measured fan-in 0; 8 test importers). | Low: a test double under `src/`; batch S2-G decides whether it is bloat. |
| `src/online/origins.ts` | The backend origin the app may contact, from the build value. | `onlineOrigins`, `onlineConfigured` | src/online 1 | Reads `import.meta.env`. | 1: network-boundary.test.ts | 16 lines, cyclomatic max 3, longest function 6. 16 lines. | None. |
| `src/online/sellerOrigins.ts` | The seller origins pictures may load from. | `SELLER_IMAGE_ORIGINS`, `sellerImageAllowed` | csp.ts 1, src/online 2 | None. | 1: security.test.ts | 15 lines, cyclomatic max 3, longest function 8. 15 lines; also imported by `csp.ts` at build time. | None. |
| `src/online/sellerPictureFile.ts` | Fetch one seller picture as a file for a board. | `fetchSellerPicture` | src/ui(dyn) 1 | `fetch` (src/online/sellerPictureFile.ts:11). | no direct import | 32 lines, cyclomatic max 6, longest function 16. 32 lines. | None. |
| `src/online/supabase.ts` | The Supabase implementation of `Backend`: auth, records, shares, account deletion, the assistant function call. | `supabaseBackend` | src/online(dyn) 1 | Creates the Supabase client (src/online/supabase.ts:62); network. | 1: supabase-adapter.test.ts | 211 lines, cyclomatic max 8, longest function 151. One factory of 151 lines. | None. |
| `supabase/functions/assistant/index.ts` | Edge function: checks the session, body size and shape, takes one request from the daily allowance, calls the model provider, returns a question or a plan. | none | none in production | Network to the model provider (supabase/functions/assistant/index.ts:134); one RPC with the service role (supabase/functions/assistant/index.ts:106). | no direct import | 167 lines, cyclomatic max 25, longest function 89. Handler of 89 lines, cyclomatic 25; no importer and no Vitest test (measured). | Low. |
| `supabase/functions/assistant/prompt.ts` | The fixed system prompt, tool definitions and how the document and action list are written for the model. | `DEFAULT_MODEL`, `MAX_TOKENS`, `EFFORT`, `ArgSpec`, `ActionSpec`, `SYSTEM` and 3 more | supabase 2 | None. | no direct import | 146 lines, cyclomatic max 6, longest function 25. 146 lines; also read by `scripts/assistant-eval.mjs` (per its header comment, supabase/functions/assistant/prompt.ts:2). | None. |
| `supabase/migrations/20261028000000_accounts.sql` | Tables `records`, `shares`, `share_opens`; row-level security; functions `save_record`, `trash_record`, `purge_trash`, `create_share`, `stop_share`, `open_share`, `delete_my_account`; size caps trigger. | SQL objects | `src/online/supabase.ts` by name (RPC and table names) | Server data | `tools/supabase/test-sql.sh` (a shell script on a local PostgreSQL; not part of `pnpm test`, **not run in this audit**) | 182 lines. | None. |
| `supabase/migrations/20261109000000_assistant.sql` | Table `assistant_usage` and function `assistant_take` (daily allowance), service role only. | SQL objects | `supabase/functions/assistant/index.ts` | Server data | as above | 31 lines. | None. |
| `supabase/migrations/20261127000000_records_writes_via_functions.sql` | Narrows the first migration: the three write functions become `security definer` and direct table writes are revoked. | SQL statements | none | Server grants | as above | 22 lines. | None; it follows the "never edit a shipped migration" rule. |
| `supabase/config.toml` | Local Supabase CLI configuration (`project_id = "furniture-builder"`, auth `site_url`). | none | Supabase CLI | none | none | 420 lines, mostly CLI defaults (not compared with the CLI template: unverified). | None. |
| `supabase/.gitignore` | Ignores CLI temp folders and local env files. | none | git | none | none | 8 lines. | None. |

## IndexedDB: the persistent owner

Verified by reading src/persist/db.ts.

- One database, `furniture-builder`, created at module load (src/persist/db.ts:107, src/persist/db.ts:267). The
  constructor declares versions 1 to 13; each version repeats every earlier table and adds one or two
  (src/persist/db.ts:110 for version 1, src/persist/db.ts:242 for version 13). No version has an upgrade function:
  every change so far was an added table (comments at each version, for example src/persist/db.ts:240).
- Tables at version 13 (16):

| Table | Key and indexes | Holds | Written by |
| --- | --- | --- | --- |
| `designs` | `id, updatedAt, name` | one row per single piece: `{ id, name, updatedAt, design }` | autosave, import, copy (src/persist/db.ts:285) |
| `projects` | `id, updatedAt, name` | one row per project with its pieces embedded | autosave (src/persist/db.ts:340) |
| `templates` | `id, updatedAt` | local catalog templates | `useTemplates` (src/persist/db.ts:570) |
| `projectTemplates` | `id, updatedAt, name` | project templates | src/persist/db.ts:664 |
| `projectVersions` | `id, projectId, savedAt` | kept versions of projects | src/persist/db.ts:520 |
| `images` | `id` | scaled pictures as bytes | src/persist/db.ts:600 |
| `models` | `id, createdAt` | 3D model files as bytes | src/persist/db.ts:779 |
| `decors`, `bands` | `id` | imported decor and band lists | src/persist/db.ts:619, src/persist/db.ts:648 |
| `prices` | `id` | price entries and, under the id prefix `fastener:`, the fastener list | src/persist/db.ts:735, src/persist/db.ts:719 |
| `gapMarks` | `gapId, updatedAt` | the user's marks on the Gaps page | src/persist/db.ts:582 |
| `settings` | `key` | device values localStorage cannot hold (folder handle) and small device records | src/persist/db.ts:854 |
| `accountLinks` | `[accountId+table+localId], accountId, remoteId` | which saved item is which account record | src/persist/db.ts:835 |
| `recentlyDeleted` | `key, deletedAt` | deleted rows kept 30 days | src/persist/db.ts:372 |
| `researchDocs`, `researchMarks` | `key, docId` / `id, updatedAt` | rows of a retired page: kept, no longer read or written (src/persist/db.ts:95) | nothing |

- **Validation on read.** `loadDesign`, `loadProject` and the list functions return a document only when it
  validates; unreadable rows are listed but never deleted (src/persist/db.ts:325, src/persist/db.ts:354).
- **Change events.** Every write function calls `savedRows` after its write (src/persist/db.ts:276); no Dexie hook
  is used. `emitSavedChange` records the key in `dirty` and calls listeners on the next task
  (src/persist/events.ts:30). Listeners: the folder backup (src/persist/backup.ts:345), the change clock
  (src/ui/SavedData.tsx:54), the versions list (src/ui/History.tsx:271) and, when signed in, the account sync
  (src/online/client.ts:363). Account-link and settings writes do not report (src/persist/db.ts:824,
  src/persist/db.ts:854).
- **Synchronisation with the stores.** The open document is written by the autosave effect only
  (src/ui/shell/SaveStatus.tsx:76, src/ui/shell/SaveStatus.tsx:94). The cache stores (`useTemplates`, `usePrices`,
  `useFastenerList`) read their table once and then mirror their own writes; they do not listen to `onSavedChange`
  (not found in src/store), so a restore from backup or a download from the account does not refresh them until the
  next explicit `refresh` or reload (theoretical; not run).

## localStorage keys (device values)

Measured by grep for `readLocal(`, `writeLocal(` and `localStorage`; 22 keys.

| Key | Owner | Evidence |
| --- | --- | --- |
| `furniture-builder:last-design`, `furniture-builder:last-project` | what to reopen | src/persist/db.ts:839, src/persist/db.ts:840 |
| `furniture-builder:catalog-group`, `furniture-builder:safety-confirmed` | catalog grouping; safety confirmation | src/ui/Catalog.tsx:40, src/ui/Catalog.tsx:41 |
| `fb:lang`, `fb:print-lang` | UI and print language | src/langInit.ts:10, src/langInit.ts:11 |
| `fb:mode` | editor mode | src/store/uiStore.ts:25 |
| `fb:link-all-off` | "change all copies" | src/store/designStore.ts:135 |
| `fb:account`, `fb:accounts` | remembered account, known accounts | src/store/accountStore.ts:58, src/store/accountStore.ts:59 |
| `fb:assistant`, `fb:assistant-consent` | assistant switch and consent | src/store/assistantStore.ts:19, src/store/assistantStore.ts:20 |
| `fb:theme`, `fb:theme-vars`, `fb:theme-colours` | theme | src/store/useTheme.ts:9, src/store/themeVars.ts:105, src/store/themeColours.ts:46 |
| `fb:look`, `fb:plan-snap`, `fb:solid-walls` | 3D look, snapping, walls | src/store/useLook.ts:10, src/store/useSnap.ts:10, src/store/useSolidWalls.ts:9 |
| `fb:canvasEditor`, `fb:catalogFinder`, `fb:newWizard` | feature flags | src/store/useCanvasEditor.ts:10, src/store/useCatalogFinder.ts:10, src/store/useNewWizard.ts:10 |
| `fb:canvas-coach`, `fb:counts3d` | coach seen; count card folded | src/ui/FindAction.tsx:140, src/ui/CountStepper.tsx:12 |
| `fb.optimizer.v1`, `fb.sellerPictures` | optimizer input; seller pictures switch | src/ui/Optimizer.tsx:21, src/ui/ProductPicker.tsx:23 |

All but two go through `readLocal`/`writeLocal` (src/persist/localPrefs.ts:8); the language keys are read with
`localStorage.getItem` directly (src/langInit.ts:16). The Supabase SDK also keeps its session in browser storage
(`persistSession: true`, src/online/supabase.ts:64); its key name is the SDK's and is not in the repo. None of these
keys is part of the folder backup: the backup covers the twelve tables of `BACKUP_TABLES` only
(src/core/backup.ts:22), which also leaves out the `settings`, `accountLinks`, `bands` and `recentlyDeleted` tables
(verified by reading the list).

## The network boundary

Verified by reading.

- **What may be contacted.** The backend origin from the build value (src/online/origins.ts:8) and one hard-coded
  seller origin for pictures (src/online/sellerOrigins.ts:5). The store repeats the "https backend configured" rule
  without importing `src/online` (src/store/accountStore.ts:67); a test checks that the two agree
  (tests/network-boundary.test.ts:121).
- **How the app reaches `src/online`.** Three dynamic imports, no static one:
  `online()` for the account, sync, share and assistant chunk (src/store/accountStore.ts:115); the lazy
  `SellerPicture` component (src/ui/ProductPicker.tsx:22); `fetchSellerPicture` (src/ui/SellerLinks.tsx:51). Inside
  the chunk the Supabase SDK is a second dynamic import (src/online/client.ts:66). Measured: the dependency graph
  shows only dynamic edges from outside into `src/online` (`fan-in` rows above), plus the build-time import in
  `csp.ts`.
- **What crosses it.** To the backend: credentials (auth), saved designs, templates and pictures as JSON bodies
  (`saveRecord`, src/online/supabase.ts:123), share ids, and for the assistant the open design or project JSON, the
  selection, the chat history and the action catalog (src/store/assistantStore.ts:50). Projects are not synced:
  `LocalTable` is `'designs' | 'templates' | 'images'` (src/core/sync.ts:16), the sync listener ignores other tables
  (src/online/client.ts:364) and the server accepts only those three kinds
  (supabase/migrations/20261028000000_accounts.sql:9). To the seller: an image request without credentials or
  referrer (src/online/sellerPictureFile.ts:11).
- **The guard.** `tests/network-boundary.test.ts` scans every file under `src` outside `src/online` for request
  APIs, static imports of `src/online`, remote loads and the service worker (tests/network-boundary.test.ts:11,
  tests/network-boundary.test.ts:14, tests/network-boundary.test.ts:41). It is a text scan: it does not cover
  `packages/` (its file list starts at `src`, tests/network-boundary.test.ts:11) and it reads source text, not the
  built bundle (`tests/bundle-boundary.test.ts` exists for the bundle; analysed by batch S2-F).

## The backend (server state)

Verified by reading the files; nothing was executed.

- `records` holds one JSON body per saved item with a revision; `save_record` refuses an update whose base revision
  is not current (supabase/migrations/20261028000000_accounts.sql:64). Reads are limited to the owner by row-level
  security (supabase/migrations/20261028000000_accounts.sql:23).
- Share links are opened by anyone through `open_share`, rate-limited per link
  (supabase/migrations/20261028000000_accounts.sql:155).
- The assistant function authenticates with the caller's token, checks the body, takes one request from the daily
  allowance and only then calls the model (supabase/functions/assistant/index.ts:89,
  supabase/functions/assistant/index.ts:106, supabase/functions/assistant/index.ts:134).
- Deployment of the function is a workflow that runs when its secrets are set
  (.github/workflows/deploy-assistant.yml:26). Whether a live project exists: not found in the repo; the third
  migration states there is none (supabase/migrations/20261127000000_records_writes_via_functions.sql:4).

## Findings

Ids are local to this batch (`PO-nn`).

### PO-01 Two records of "who is signed in"

Verified by reading. The UI shows the account remembered under `fb:account` at once, with no request
(src/store/accountStore.ts:76); the Supabase SDK keeps its own session (src/online/supabase.ts:64). They are
reconciled only by `initAccount` at start, which forgets the remembered account when the SDK has no session and the
browser reports online (src/store/accountActions.ts:45). Between a session expiry and the next start the two can
disagree (theoretical). The sync status is likewise kept twice: `status` in the chunk (src/online/client.ts:85) and
`useAccount.sync`, a copy made in a listener (src/store/accountActions.ts:23).

### PO-02 Cache stores do not follow writes made elsewhere

Verified by reading; not run. `restoreFiles` and `openFromAccount` write tables that `useTemplates`, `usePrices` and
`useFastenerList` cache (src/persist/backup.ts:392, src/online/client.ts:407). Those stores have no `onSavedChange`
listener, although the event carries the table name (src/persist/events.ts:7). Whether each restore path triggers a
reload of the page or an explicit refresh: unverified.

### PO-03 The UI reaches persistence by two routes

Measured: 27 import lines from `src/ui` into `src/persist` (grep), by module: `images` 8, `localPrefs` 7, `models`
4, `gltfRoom` 2, `backup` 2, `events` 2, `projectTemplateFile` 2. Only `src/persist/db` is forbidden to the UI
(tests/layering.test.ts:55); everything else is imported directly, while `src/store/libraryStore.ts` re-exports some
of the same modules' functions (src/store/libraryStore.ts:84). The rule "the store is the one way to saved data" is
therefore true for `db.ts` only. `docs/architecture.md` was not compared line by line here (batch S2-H).

### PO-04 Rendering and geometry code under src/persist

Verified by reading. `gltf.ts` and `gltfRoom.ts` import `three`, render to WebGL canvases and build a room from
triangles (src/persist/gltf.ts:19, src/persist/gltfRoom.ts:151, src/persist/gltfRoom.ts:344); `gltfRoom.ts` stores
nothing. `models.ts` keeps parsed scenes in a module cache that is only ever shortened by `forgetModelScene`
(src/persist/models.ts:98, src/persist/models.ts:126); disposal of geometries and textures of a forgotten scene:
not found in `src/persist` (the viewer may do it; see batch S2-D). `tests/layering.test.ts` forbids React in
`src/persist` but not `three` (tests/layering.test.ts:71).

### PO-05 `client.ts` groups five online features

Measured: 612 lines, fan-out 12, `syncOnce` cyclomatic 23. Verified by reading: sync (src/online/client.ts:197),
auth pass-throughs (src/online/client.ts:464), share links (src/online/client.ts:506), privacy
(src/online/client.ts:562) and the assistant (src/online/client.ts:600) share only `getBackend`. They ship as one
lazy chunk on purpose (src/online/client.ts:45). A split would be a file reorganisation with the same chunk; "do
nothing" is acceptable until the sync logic needs to change.

### PO-06 Values repeated on both sides of the boundary

Verified by reading. The assistant's limits exist in the store (20 turns, 8 000 characters:
src/store/assistantStore.ts:16, src/store/assistantStore.ts:17) and in the function
(supabase/functions/assistant/index.ts:30, supabase/functions/assistant/index.ts:35); `ArgSpec` and `ActionSpec`
are declared again in the function (supabase/functions/assistant/prompt.ts:11) because the Deno function cannot
import `src/core`. The comment in the store names the server file as the source
(src/store/assistantStore.ts:15). No test ties the two: not found in the repo.

### PO-07 Backend details

Verified by reading; none was run against a database.
- The allowance is taken before the model call, so a provider failure still uses one request
  (supabase/functions/assistant/index.ts:106, supabase/functions/assistant/index.ts:137).
- `create_share` counts the caller's links before it checks that there is a caller
  (supabase/migrations/20261028000000_accounts.sql:125, supabase/migrations/20261028000000_accounts.sql:128); with
  no caller the count is zero and the next check refuses, so the order has no effect.
- The first migration grants direct writes on `records` that the third one revokes
  (supabase/migrations/20261028000000_accounts.sql:100,
  supabase/migrations/20261127000000_records_writes_via_functions.sql:22). A project with only the first two applied
  would allow a client to skip the revision check (stated by the migration itself, line 2 of that file).
- The function and the SQL have no Vitest test (measured: no test importer); `tools/supabase/test-sql.sh` and
  `scripts/assistant-eval.mjs` exist and were not run here.

### PO-08 Documentation and comment drift

Verified by reading.
- `CLAUDE.md` says online features "contact only the origins in `src/online/origins.ts`"; the seller picture origin
  is in a second file (src/online/sellerOrigins.ts:5) and in the CSP (csp.ts:27).
- A comment in the boundary test names `ui/wallPictures.ts` (tests/network-boundary.test.ts:16); the file is
  `src/store/wallPictures.ts`.
- `fake.ts` is production-kind code with test importers only (measured).

### PO-09 Small storage observations

Verified by reading.
- Fasteners are rows of the `prices` table told apart by an id prefix, to avoid a Dexie version
  (src/persist/db.ts:697, src/persist/db.ts:691). Two stores cache one table.
- The `settings` table mixes a non-serialisable handle with plain timestamps that localStorage could hold
  (src/persist/backup.ts:55, src/ui/SavedData.tsx:46); they are device values, not saved work, and are excluded from
  change events on purpose (src/persist/backup.ts:346).
- `dirty` is drained only by a folder backup (src/persist/backup.ts:305); without a folder it keeps every key saved
  during the visit. The size is bounded by the number of rows.
- The version blocks repeat the whole schema 13 times (about 140 lines, src/persist/db.ts:110 to
  src/persist/db.ts:259). Dexie allows a version to list only changed tables; whether to rely on that is a storage
  decision (ADR-012: shipped versions are never edited), so "do nothing" for the existing blocks.

## What is sound (do nothing)

- Writes report themselves (ADR-235) and a test lists every write function (`tests/persist.test.ts`, named in
  src/persist/db.ts:274).
- Unreadable rows are kept and skipped, never deleted (src/persist/db.ts:323).
- Nothing outside `src/online` makes a request; the SDK is two dynamic imports away from the core.
- Generated geometry is never stored: rows hold documents only (src/persist/db.ts:286).

## Not found, not verified

- Whether the migrations are applied to any project; the SDK's storage key; a test linking client and server
  assistant limits: not found in the repo.
- `tools/supabase/test-sql.sh` and `scripts/assistant-eval.mjs`: present, not run.
- Bundle contents of the online chunk: see `data/metrics.json` `bundle` (stage 1); not re-measured here.
