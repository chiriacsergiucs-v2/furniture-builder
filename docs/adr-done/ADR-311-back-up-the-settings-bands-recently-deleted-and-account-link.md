# ADR-311: Back up the settings, bands, recently deleted and account links tables

- Status: Implemented
- Date: 2026-12-06
- Implemented: 2026-12-06
- Depends on: ADR-128, ADR-133, ADR-235, ADR-305
- Design: n/a
- Backlog: N475

## Context

User decision 2026-12-06 (gap G-665, audit decision D8): "the backup includes all four tables it leaves out today:
settings, bands, recentlyDeleted, accountLinks." The folder and .zip backup of
[ADR-133](../adr-done/ADR-133-keep-saved-data-persistent-and-back-it-up-to-a-folder.md) wrote twelve tables
(`BACKUP_TABLES`, `src/core/backup.ts`); `tests/backup-tables.test.ts` (MU-03) pinned the four others as left out,
decision open. The backup is an export file shape, so the change needs an ADR (ADR-011). It also changes two lines of
implemented ADRs, which stay unedited: [ADR-305](../adr-done/ADR-305-move-deleted-projects-and-pieces-to-a-30-day-recently-delete.md)
says "`recentlyDeleted` is not in the folder backup or the account (`BACKUP_TABLES` unchanged)" (it stays out of the
account), and account links ([ADR-128](../adr-done/ADR-128-store-account-records-linked-to-the-device-s-saved-data.md))
were never backed up. No Dexie schema change, no network change.

## Decision

Decided (by Claude, from the user's defaults of 2026-12-06; the user can override any number):

1. `BACKUP_TABLES` gains, after the twelve, `settings` (key `key`), `bands` (`id`), `recentlyDeleted` (`key`) and
   `accountLinks` (the compound key `accountId`, `table`, `localId`). A compound key is written and compared as the
   JSON array of its fields (`rowKey`); the file name is that text made safe, as for any key.
2. **Old readers kept.** A backup without the four folders restores exactly as before: restore reads only the folders it
   finds. An older app reading a new backup lists the four folders' files as "not part of a backup" and restores the rest.
3. **Settings of this device are left out** of every backup and refused on restore (`DEVICE_SETTINGS`), so a restore
   never brings back another device's backup state: `backup-folder` (the folder handle: this device's, and not JSON),
   `backup-status` (this device's last backup), `persist-asked` (this browser's storage answer, G-239), `first-save-at`,
   `last-change-at` and `backup-reminder-later-at` (the backup reminder's clock on this device, ADR-141) and
   `device-notice-dismissed-at` (the "only on this device" notice, ADR-140). A setting whose value is not plain JSON is
   left out under any key. Every other setting (today `backup-reminder-days`) is backed up.
4. **Restore** treats the four tables as the other row tables: a row is added only when its key is free (never
   overwritten, ADR-012) and only when it has its table's shape (`validateBand` for bands; a checked shape for settings,
   Recently deleted rows and links); an invalid file is listed with its reason.
5. **Account links** are restored only when the item they name (`table`, `localId`) is brought back by the same restore
   under its own id (a design or template kept its id, a picture was stored). A link to an item that is not on the device
   would make the next sync move the account's record to its Trash (`planSync`, `src/core/sync.ts`), and a link to a
   different item under the same id could overwrite the account's record; both are skipped with the reason "links an item
   this restore did not bring back". Links of another account restored on this device stay unused until that account
   signs in (`planSync` reads only the signed-in account's links).
6. **Dirty tracking** (ADR-235) covers the four tables: their write functions mark the changed rows for the next folder
   backup (`markDirty`, `src/persist/events.ts`) without reporting a saved-data change, so the listeners (automatic backup,
   change clock, account upload, History) behave as before. A change to these tables alone starts no automatic backup;
   it is written by the next backup (automatic after any saved-work change, Back up now, or the .zip).

## Alternatives considered

- **Back up only bands and Recently deleted** — not what the user decided (all four).
- **Restore account links as any other row** — a dangling link sends the account's record to its Trash at the next
  sync; the item check costs one set lookup.
- **Report the four tables as saved changes** — the account upload, the change clock and History would react to
  settings and link writes made by the sync itself.

## Scope

- In scope: the table list, the device-settings filter, the restore shapes and link rule, dirty marking, tests.
- Out of scope: a change to these tables alone starting an automatic backup (decision 6); no gap, the next backup writes it.

## Consequences

- Positive: a restore on a new device brings back the band list, the reminder interval, Recently deleted and the
  account links, so signing in again does not upload every item as a new record.
- Negative / risks: a restored Recently deleted row older than 30 days is purged at the next start (ADR-305); restored
  bands are added to the device's list, never replacing it.
- Harder to change later: the backup file shape now has four more folders; a reader must keep accepting them.

## Done when

- [x] A new backup restored on an empty device brings the four tables back, and restoring it again adds nothing
      (`tests/backup-all-tables.test.ts`)
- [x] A backup without the four folders restores as before (`tests/backup-all-tables.test.ts`)
- [x] The excluded settings keys are not in a backup, and a backup file for one is skipped on restore with its reason
      (`tests/backup-all-tables.test.ts`)
- [x] An account link is restored only with the item it names, under its own id (`tests/backup-all-tables.test.ts`)
- [x] A write to each new table is marked dirty with no change reported, and an incremental folder backup picks up a
      changed row of each (`tests/backup-all-tables.test.ts`)
- [x] `tests/backup-tables.test.ts` (MU-03) pins the new list with an empty exclusion list; the existing backup, persist,
      band and Recently deleted tests pass
