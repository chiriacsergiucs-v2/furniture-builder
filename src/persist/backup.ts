import {
  BACKUP_TABLES,
  inBackup,
  planBackup,
  planRestore,
  rowKey,
  rowText,
  safeName,
  tableFiles,
  type BackupFile,
  type BackupStatus,
  type BackupTable,
  type RestorePlan,
  MAX_BACKUP_BYTES,
  backupName,
} from '@furniture-builder/core/backup';
import { validateDesign } from '@furniture-builder/core/design';
import { validateProject } from '@furniture-builder/core/project';
import { validateLocalTemplate } from '@furniture-builder/core/catalog/local';
import { unzipStore, zipStore } from '@furniture-builder/core/zip';
import { repairTwoFaced } from '@furniture-builder/core/twoFaced';
import type { Design } from '@furniture-builder/core/types';
import type { Project } from '@furniture-builder/core/project';
import type { LocalTemplate } from '@furniture-builder/core/catalog/local';
import { db, getSetting, savedRows, setSetting } from './db';
import { encodePicture, type PictureEncoder } from './images';
import { readLocal, writeLocal } from './localPrefs';
import { hasDirty, onSavedChange, takeDirty } from './events';
import { t } from '@furniture-builder/i18n';
import { platform } from '../shared/platform';

/**
 * Persistent storage and the folder backup (ADR-133). Browser APIs only: what to write and what to restore is decided
 * in `packages/core/src/backup.ts`.
 */

// File System Access types this app uses (not all are in TypeScript's DOM library yet).
type Permission = 'granted' | 'denied' | 'prompt';
interface DirHandle {
  kind: 'directory';
  name: string;
  getDirectoryHandle(name: string, o?: { create?: boolean }): Promise<DirHandle>;
  getFileHandle(name: string, o?: { create?: boolean }): Promise<FileHandleLike>;
  removeEntry(name: string): Promise<void>;
  values(): AsyncIterable<DirHandle | FileHandleLike>;
  queryPermission?(o: { mode: 'readwrite' }): Promise<Permission>;
  requestPermission?(o: { mode: 'readwrite' }): Promise<Permission>;
}
interface FileHandleLike {
  kind: 'file';
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<{
    write(d: string | Uint8Array): Promise<void>;
    close(): Promise<void>;
  }>;
}

export { MAX_BACKUP_BYTES };
/** The largest single file in a backup (`MAX_BACKUP_BYTES` limits the whole). */
const MAX_BACKUP_FILE_BYTES = 100_000_000;

/** A restore refused unread, said like any other skipped file. */
const tooLarge = (path: string): RestorePlan => ({
  actions: [],
  identical: 0,
  skipped: [{ path, reason: t('too large to be a backup of this app') }],
});

const FOLDER_KEY = 'backup-folder';
const STATUS_KEY = 'backup-status';
/** Paths in the chosen folder that backups leave alone: the user chose to keep them when choosing the folder. */
const KEPT_KEY = 'backup-kept';
const PERSIST_ASKED_KEY = 'persist-asked';
/** In localStorage, written at once: a saved change no backup has taken yet. A new value per change. */
const DUE_KEY = 'furniture-builder:backup-due';
const due = () => readLocal(DUE_KEY, (v) => v, null);

export interface StorageState {
  /** The browser offers persistent storage at all. */
  supported: boolean;
  /** The browser will not clear saved data on its own. */
  persisted: boolean;
  usage?: number;
  quota?: number;
}

export async function storageState(): Promise<StorageState> {
  const s = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  if (!s?.persisted) return { supported: false, persisted: false };
  try {
    const [persisted, est] = await Promise.all([
      s.persisted(),
      s.estimate?.().catch(() => ({}) as StorageEstimate) ?? Promise.resolve({} as StorageEstimate),
    ]);
    return { supported: true, persisted, usage: est.usage, quota: est.quota };
  } catch {
    return { supported: true, persisted: false };
  }
}

/** Ask the browser to keep saved data. The answer is shown, never hidden (ADR-133). */
export async function askPersist(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

/** Whether this device was asked already: read once per visit (ADR-235), not at every save. */
let persistAsked: Promise<boolean> | undefined;
/** At the first save on this device, ask once (G-239); later the button in Settings asks again. */
async function askPersistOnce(): Promise<void> {
  const asked = (persistAsked ??= getSetting<boolean>(PERSIST_ASKED_KEY).then((v) => !!v));
  persistAsked = Promise.resolve(true);
  if (await asked) return;
  await setSetting(PERSIST_ASKED_KEY, true).catch(() => {});
  await askPersist();
}

export const folderAccess = (): boolean => platform().folder !== null;

export interface FolderState {
  name?: string;
  /** 'none': no folder chosen; 'prompt': chosen, but the browser asks again after a restart. */
  permission: Permission | 'none';
}

/**
 * The chosen folder: kept in memory for this visit, read from IndexedDB once after a restart; "no folder" is kept too
 * (ADR-235), until the user chooses one.
 */
let chosen: Promise<DirHandle | undefined> | undefined;
const folder = () =>
  (chosen ??= db.settings.get(FOLDER_KEY).then(
    (r) => (r?.value ? (platform().folder?.revive(r.value) as DirHandle | undefined) : undefined),
    () => {
      // A failed read is not "no folder": the next call reads again.
      chosen = undefined;
      return undefined;
    },
  ));

export async function folderState(): Promise<FolderState> {
  const h = await folder();
  if (!h) return { permission: 'none' };
  try {
    return {
      name: h.name,
      permission: (await h.queryPermission?.({ mode: 'readwrite' })) ?? 'granted',
    };
  } catch {
    return { name: h.name, permission: 'prompt' };
  }
}

/**
 * The Android app's own backup folder (ADR-322), written beside the chosen one: a WebView never gets persistent
 * storage, so the copy the app keeps itself is what survives Android clearing it.
 */
const safetyCopy = () => platform().folder?.safetyCopy as DirHandle | undefined;
const writtenSafely = new Map<string, string>();

/** In the database: the safety copy is this database's own. It goes with the database, so a copy without it is older. */
const COPY_OWNED_KEY = 'safety-copy-owned';
/** Files of the safety copy a restore could not bring back: later backups leave them there. */
const COPY_KEPT_KEY = 'safety-copy-kept';
/** Device settings and links: nobody misses a backup of only these. */
const NOT_WORK = new Set<string>(['settings', 'accountLinks', 'recentlyDeleted']);
async function ownCopy(kept: string[] = []): Promise<void> {
  await setSetting(COPY_KEPT_KEY, kept);
  await setSetting(COPY_OWNED_KEY, true);
}
/** The user gave the safety copy up: the next backup starts it anew. */
export const releaseSafetyCopy = (): Promise<void> => ownCopy();
/**
 * The number of saved items in a safety copy that a cleared database left behind; 0 = the copy is this database's own.
 * No backup writes to such a copy until it was restored or given up, also after a restart and once new work was saved.
 */
export async function lostWork(): Promise<number> {
  const root = safetyCopy();
  if (!root) return 0;
  // Read straight from the table: a failed read must not count as "not owned" or as "nothing there".
  if ((await db.settings.get(COPY_OWNED_KEY))?.value) return 0;
  const tables = new Set<string>(BACKUP_TABLES.map(([name]) => name));
  let n = 0;
  for await (const d of root.values())
    if (d.kind === 'directory' && tables.has(d.name) && !NOT_WORK.has(d.name))
      for await (const f of d.values()) if (f.kind === 'file' && f.name.endsWith('.json')) n++;
  if (!n) await ownCopy();
  return n;
}
export async function restoreSafetyCopy(): Promise<RestorePlan | null> {
  const root = safetyCopy();
  if (!root) return null;
  const plan = await restoreFrom(root);
  // Refused whole: the copy stays held. What could not be brought back one by one stays in the copy.
  if (plan.actions.length || plan.identical || !plan.skipped.length)
    await ownCopy(plan.skipped.map((s) => s.path));
  return plan;
}

/**
 * The folder's backup files that a backup of this device would remove (`gone`: it has no row for them) or replace
 * (`differs`: its row's file has other text, G-733).
 */
async function filesAtRisk(root: DirHandle): Promise<{ gone: string[]; differs: string[] }> {
  const tables = new Set<string>(BACKUP_TABLES.map(([name]) => name));
  const found: [string, FileHandleLike][] = [];
  for await (const d of root.values()) {
    if (d.kind !== 'directory' || !tables.has(d.name)) continue;
    for await (const f of d.values())
      if (f.kind === 'file' && f.name.endsWith('.json')) found.push([`${d.name}/${f.name}`, f]);
  }
  const gone: string[] = [];
  const differs: string[] = [];
  if (!found.length) return { gone, differs };
  const here = new Map(planBackup(await readTables()).map((f) => [f.path, f.text]));
  for (const [path, f] of found) {
    const text = here.get(path);
    if (text === undefined) gone.push(path);
    else if ((await (await f.getFile()).text()) !== text) differs.push(path);
  }
  return { gone, differs };
}

/** Copy a file beside itself under a free `.kept.json` name, which no backup writes; returns the copy's path. */
async function copyAside(root: DirHandle, path: string): Promise<string> {
  const [table, file] = path.split('/');
  const dir = await root.getDirectoryHandle(table);
  const taken = new Set<string>();
  for await (const e of dir.values()) taken.add(e.name);
  const base = file.slice(0, -'.json'.length);
  let name = `${base}.kept.json`;
  for (let n = 2; taken.has(name); n++) name = `${base}.kept-${n}.json`;
  const text = await (await (await dir.getFileHandle(file)).getFile()).text();
  const w = await (await dir.getFileHandle(name, { create: true })).createWritable();
  await w.write(text);
  await w.close();
  return `${table}/${name}`;
}

/**
 * Choose the backup folder (a user gesture). Returns the state after. When the folder holds backup files this device
 * does not have, or has in another version, `mayRemove` is asked first; unless it answers yes, those files are kept,
 * by later backups too: one that the next backup would write over is first copied to a name of its own.
 */
export async function chooseFolder(
  mayRemove: (count: number) => Promise<boolean> = async () => false,
): Promise<FolderState | 'cancelled'> {
  const driver = platform().folder;
  if (!driver) return { permission: 'none' };
  const picked = await driver.pick(true);
  if (!picked) return 'cancelled';
  const h = picked.handle as DirHandle;
  // Answered before the folder is switched to, so no automatic backup reaches it while the question is open.
  const { gone, differs } = await filesAtRisk(h);
  const count = gone.length + differs.length;
  const keep: string[] = [];
  if (count && !(await mayRemove(count))) {
    keep.push(...gone);
    for (const path of differs) keep.push(await copyAside(h, path));
  }
  await setSetting(KEPT_KEY, keep);
  // Nothing is known to be written in this folder yet: every file is written to it again.
  written.clear();
  chosen = Promise.resolve(h);
  await setSetting(FOLDER_KEY, picked.stored);
  await driver.chosen(picked.stored);
  return { name: h.name, permission: 'granted' };
}

/** After a restart the browser asks again: "Allow backup folder" (a user gesture). */
export async function allowFolder(): Promise<FolderState> {
  const h = await folder();
  if (!h) return { permission: 'none' };
  try {
    return {
      name: h.name,
      permission: (await h.requestPermission?.({ mode: 'readwrite' })) ?? 'granted',
    };
  } catch {
    return { name: h.name, permission: 'denied' };
  }
}

/** Every saved table as stored, unreadable rows included (they are copied as they are). */
export async function readTables(database = db): Promise<Partial<Record<BackupTable, unknown[]>>> {
  const out: Partial<Record<BackupTable, unknown[]>> = {};
  for (const [name] of BACKUP_TABLES) out[name] = await database.table(name).toArray();
  return out;
}

export const lastBackup = () => getSetting<BackupStatus>(STATUS_KEY);
const record = async (s: BackupStatus) => {
  await setSetting(STATUS_KEY, s).catch(() => {});
  for (const l of statusListeners) l(s);
  return s;
};
const statusListeners = new Set<(s: BackupStatus) => void>();
export function onBackupStatus(l: (s: BackupStatus) => void): () => void {
  statusListeners.add(l);
  return () => statusListeners.delete(l);
}

/** What was last written per path in this session: unchanged files are not written again. */
const written = new Map<string, string>();

/**
 * Write the files, remove the backup's files of rows deleted since (never one the user chose to keep), and say whether a file this session wrote was
 * missing from the folder (someone removed it, or another folder was chosen): it is written again.
 */
async function writeFolder(
  root: DirHandle,
  files: BackupFile[],
  written: Map<string, string>,
  /** The setting with the paths this folder keeps, whatever the backup holds. */
  keptKey: string,
): Promise<boolean> {
  const byDir = new Map<string, BackupFile[]>();
  for (const f of files) {
    const [dir] = f.path.split('/');
    byDir.set(dir, [...(byDir.get(dir) ?? []), f]);
  }
  let missing = false;
  // Read straight from the table: a failed read must stop the backup, not count as "nothing to keep".
  const stored = ((await db.settings.get(keptKey))?.value ?? []) as string[];
  const kept = new Set(stored);
  // A kept file this device now has a row for is its own again, and goes when that row is deleted. One with other
  // text is copied aside before it is written over (A24-075).
  for (const f of files)
    if (kept.has(f.path)) {
      const [name, file] = f.path.split('/');
      const dir = await root.getDirectoryHandle(name, { create: true });
      let there = false;
      for await (const e of dir.values()) if (e.name === file) there = true;
      if (there && (await (await (await dir.getFileHandle(file)).getFile()).text()) !== f.text)
        kept.add(await copyAside(root, f.path));
      kept.delete(f.path);
    }
  if (kept.size !== stored.length || stored.some((p) => !kept.has(p)))
    await setSetting(keptKey, [...kept]);
  for (const [name] of BACKUP_TABLES) {
    const list = byDir.get(name) ?? [];
    const dir = await root.getDirectoryHandle(name, { create: true });
    const present = new Set<string>();
    for await (const e of dir.values())
      if (e.kind === 'file' && e.name.endsWith('.json')) present.add(e.name);
    const keep = new Set(list.map((f) => f.path.split('/')[1]));
    for (const f of list) {
      const file = f.path.split('/')[1];
      if (!present.has(file) && written.has(f.path)) missing = true;
      else if (written.get(f.path) === f.text) continue;
      const w = await (await dir.getFileHandle(file, { create: true })).createWritable();
      await w.write(f.text);
      await w.close();
      written.set(f.path, f.text);
    }
    // A file for an item deleted since the last backup goes too, so a restore never brings it back. Only the
    // backup's own .json files in its own table folders are touched; saved data never is.
    for (const file of present)
      if (!keep.has(file) && !kept.has(`${name}/${file}`)) {
        await dir.removeEntry(file);
        written.delete(`${name}/${file}`);
      }
  }
  return missing;
}

/**
 * Each table's keys in stored order and each row's backup text, from the last backup in this visit (ADR-235). The next
 * backup reads only the rows saved since (`takeDirty`); a table whose keys are not all text is read whole each time.
 */
interface TableCache {
  keys: unknown[];
  text: Map<string, string>;
}
let cache: Map<BackupTable, TableCache> | undefined;

const cacheTable = (table: BackupTable, all: unknown[]): TableCache | undefined => {
  const rows = all.filter((r) => inBackup(table, r));
  const keys = rows.map((r) => rowKey(table, r));
  if (keys.some((k) => typeof k !== 'string')) return undefined;
  return { keys, text: new Map(rows.map((r, i) => [keys[i] as string, rowText(table, r)])) };
};

/** Every table read whole: the first backup of a visit, and the fallback. Fills the cache. */
async function fullFiles(): Promise<BackupFile[]> {
  const tables = await readTables();
  cache = new Map();
  for (const [name] of BACKUP_TABLES) {
    const c = cacheTable(name, tables[name] ?? []);
    if (c) cache.set(name, c);
  }
  return planBackup(tables);
}

/** The same files as `fullFiles`, reading only the tables and rows saved since the last backup. */
async function changedFiles(
  known: Map<BackupTable, TableCache>,
  dirty: Map<string, Set<string>>,
): Promise<BackupFile[]> {
  const files: BackupFile[] = [];
  for (const [name] of BACKUP_TABLES) {
    const table = db.table(name);
    let c = known.get(name);
    const changed = dirty.get(name);
    if (!c) {
      const rows = await table.toArray();
      c = cacheTable(name, rows);
      if (c) known.set(name, c);
      else {
        files.push(...planBackup({ [name]: rows }));
        continue;
      }
    } else {
      // The keys are read every time: a row another tab added or deleted must never depend on its message arriving
      // (A24 P1-04), or its backup file would be removed here.
      const keys = await table.toCollection().primaryKeys();
      if (keys.some((k) => typeof k !== 'string')) {
        known.delete(name);
        files.push(...planBackup({ [name]: await table.toArray() }));
        continue;
      }
      const live = new Set(keys as string[]);
      for (const k of [...c.text.keys()]) if (!live.has(k) || changed?.has(k)) c.text.delete(k);
      // A changed row is written again even when its text is what this tab last wrote: another tab may have written
      // the file since.
      for (const k of changed ?? []) written.delete(`${name}/${safeName(k)}.json`);
      const need = (keys as string[]).filter((k) => !c!.text.has(k));
      const rows = need.length ? await table.bulkGet(need) : [];
      rows.forEach((r, i) => {
        if (r !== undefined && inBackup(name, r)) c!.text.set(need[i], rowText(name, r));
      });
      c.keys = keys.filter((k) => c!.text.has(k as string));
    }
    const t = c;
    files.push(
      ...tableFiles(
        name,
        t.keys.map((k) => ({ key: k, text: t.text.get(k as string)! })),
      ),
    );
  }
  return files;
}

/** The last backup asked for in this tab, finished or not. */
let queue: Promise<unknown> = Promise.resolve();

/**
 * Back up now to the chosen folder. Without a folder, or without permission, says so. One backup at a time, across
 * tabs where the browser has Web Locks: a later run would remove files an earlier one is still writing (A24 P1-22).
 */
export function backupNow(): Promise<BackupStatus> {
  const run = queue.then(async () => {
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    return locks ? await locks.request('furniture-builder-backup', backUp) : backUp();
  });
  queue = run.catch(() => {});
  return run;
}

async function backUp(): Promise<BackupStatus> {
  const at = new Date().toISOString();
  const h = await folder();
  // The safety copy has its own try: its failure never stops the backup to the chosen folder.
  let ownFailed: string | undefined;
  const failOwn = (e: unknown) => {
    console.error('safety copy failed', e);
    ownFailed = t('The app’s own safety copy failed. Check free disk space, then try again.');
  };
  const fail = (error: string) =>
    record({ at, items: 0, error: ownFailed ? `${error} ${ownFailed}` : error });
  try {
    const taken = due();
    let own: DirHandle | undefined;
    try {
      own = safetyCopy() && !(await lostWork()) ? safetyCopy() : undefined;
    } catch (e) {
      failOwn(e);
    }
    if (!h && !own)
      return record({ at, items: 0, error: ownFailed ?? t('No backup folder chosen.') });
    const refused = !!h && (await h.queryPermission?.({ mode: 'readwrite' })) === 'prompt';
    const again = t('Allow the backup folder again to back up.');
    if (refused && !own) return fail(again);
    // Only the rows saved since the last backup are read (ADR-235); the first backup of a visit reads everything,
    // and so does one that finds a file of its own missing from the folder.
    const dirty = takeDirty();
    let files = cache ? await changedFiles(cache, dirty) : await fullFiles();
    const write = async (root: DirHandle, seen: Map<string, string>, keptKey: string) => {
      if (await writeFolder(root, files, seen, keptKey)) {
        files = await fullFiles();
        await writeFolder(root, files, seen, keptKey);
      }
    };
    if (own) await write(own, writtenSafely, COPY_KEPT_KEY).catch(failOwn);
    if (h && !refused) await write(h, written, KEPT_KEY);
    if (refused) return fail(again);
    // A change saved while this backup ran stays due, and so does one the safety copy missed.
    if (!ownFailed && due() === taken) writeLocal(DUE_KEY, null);
    const done = { at, items: files.length };
    // The copy inside the app goes with the app: it never counts as the user's backup (ADR-322).
    if (!h) return ownFailed ? record({ at, items: 0, error: ownFailed }) : done;
    return record(ownFailed ? { ...done, warning: ownFailed } : done);
  } catch (e) {
    console.error('backup failed', e);
    cache = undefined; // the next backup reads everything again
    return fail(t('Backup failed. Check the backup folder and free disk space, then try again.'));
  }
}

/** The same backup as one .zip download, where folders are not available (G-243). */
export async function backupZip(
  /** `table:id` of another account's items: left out of the download (ADR-142). The folder backup keeps them. */
  hidden: ReadonlySet<string> = new Set(),
): Promise<{
  blob: Blob;
  name: string;
  status: BackupStatus;
  /** Keep the status as the last backup, once the file is really saved. */
  saved: () => Promise<BackupStatus>;
}> {
  const enc = new TextEncoder();
  const tables = await readTables();
  if (hidden.size) {
    const shown = (table: string) => (r: unknown) => {
      const row = r as { id?: unknown; key?: unknown };
      return table === 'recentlyDeleted'
        ? !hidden.has(String(row.key))
        : !hidden.has(`${table}:${String(row.id)}`);
    };
    for (const table of ['designs', 'templates', 'recentlyDeleted'] as const)
      tables[table] = tables[table]?.filter(shown(table));
    // Their account links go too: a link without its item is reported as skipped on restore.
    tables.accountLinks = tables.accountLinks?.filter((r) => {
      const link = r as { table?: unknown; localId?: unknown };
      return !hidden.has(`${String(link.table)}:${String(link.localId)}`);
    });
    // So do their pictures, except those that something left in the download still uses (by text, as in db.ts).
    const used = (
      [
        'designs',
        'projects',
        'templates',
        'projectTemplates',
        'projectVersions',
        'recentlyDeleted',
      ] as const
    )
      .flatMap((table) => tables[table] ?? [])
      .map((r) => JSON.stringify(r))
      .join('\n');
    tables.images = tables.images?.filter((r) => {
      const id = String((r as { id?: unknown }).id);
      return !hidden.has(`images:${id}`) || used.includes(`"${id}"`);
    });
  }
  const files = planBackup(tables);
  const bytes = zipStore(
    files.map((f) => ({ name: f.path, data: enc.encode(f.text) })),
    new Date(),
  );
  const status = { at: new Date().toISOString(), items: files.length };
  return {
    blob: new Blob([bytes as BlobPart], { type: 'application/zip' }),
    name: backupName(new Date()),
    status,
    saved: () => record(status),
  };
}

let timer: ReturnType<typeof setTimeout> | undefined;
let waiting: (() => Promise<void>) | undefined;
/**
 * Back up automatically a few seconds after saved data changes, while a folder is chosen and allowed (G-242).
 * When the browser asks for the folder again, the failure is recorded and `blocked` is called, once.
 * Returns the unsubscribe function.
 */
export function startAutoBackup(delayMs = 4000, blocked: () => void = () => {}): () => void {
  let told = false;
  const later = () => {
    clearTimeout(timer);
    waiting = async () => {
      waiting = undefined;
      clearTimeout(timer);
      const s = await folderState();
      const own = !!safetyCopy();
      if (!own && s.permission !== 'granted' && s.permission !== 'prompt') return;
      await backupNow();
      if (s.permission === 'prompt' && !told) {
        told = true;
        blocked();
      }
    };
    timer = setTimeout(waiting, delayMs);
  };
  // The app closed before the last change was backed up.
  if (due()) later();
  return onSavedChange((c) => {
    if (c.table === 'settings') return;
    void askPersistOnce();
    writeLocal(DUE_KEY, `${Date.now()}-${Math.random()}`);
    later();
  });
}
/**
 * Bring the safety copy up to date now: the Android app is about to go to the background (ADR-322). A save just made
 * has not reached `startAutoBackup` yet, so the changed rows themselves are asked.
 */
export async function flushAutoBackup(): Promise<void> {
  if (waiting) await waiting();
  else if (safetyCopy() && hasDirty()) await backupNow();
}

async function existing() {
  const [designs, projects, templates, deleted] = await Promise.all([
    db.designs.toArray(),
    db.projects.toArray(),
    db.templates.toArray(),
    db.recentlyDeleted.toArray(),
  ]);
  // Recently deleted ids count as taken: a restored item under one would, deleted again, replace that copy.
  const taken = (table: string) => deleted.filter((r) => r.table === table).map((r) => r.id);
  const keys: Partial<Record<BackupTable, Set<string>>> = {};
  for (const [name] of BACKUP_TABLES)
    if (name !== 'designs' && name !== 'projects' && name !== 'templates')
      keys[name] = new Set(
        (await db.table(name).toArray()).map((r: unknown) => String(rowKey(name, r))),
      );
  return {
    // Every stored id, unreadable rows included: a restored item keeps its id only when it is free (G-282).
    ids: {
      designs: new Set([...designs.map((r) => r.id), ...taken('designs')]),
      projects: new Set([...projects.map((r) => r.id), ...taken('projects')]),
      templates: new Set([...templates.map((r) => r.id), ...taken('templates')]),
    },
    designs: designs
      .map((r) => repairTwoFaced(r.design))
      .filter((d) => !validateDesign(d).length) as Design[],
    projects: projects
      .map((r) => repairTwoFaced(r.project))
      .filter((p) => !validateProject(p).length) as Project[],
    templates: templates
      .map((r) => repairTwoFaced(r.template))
      .filter((t) => !validateLocalTemplate(t).length) as LocalTemplate[],
    keys,
  };
}

/** Restore files read from a folder or a .zip: copies only, nothing overwritten (G-244, G-282). */
/** A restore the device's storage stopped part-way (ADR-263): `done` items were restored before it. */
export class RestoreStopped extends Error {
  constructor(readonly done: number) {
    super('restore stopped');
  }
}

export async function restoreFiles(
  files: BackupFile[],
  encode: PictureEncoder = encodePicture,
): Promise<RestorePlan> {
  const plan = planRestore(files, await existing());
  // Pictures are decoded and drawn again before they are stored, as a picked picture is (G-542); one that cannot be
  // is listed with the reason. Done before the transaction, which cannot wait on the browser's decoder.
  const kept: typeof plan.actions = [];
  const dropped = new Set<unknown>();
  for (const a of plan.actions) {
    if (a.table !== 'images') {
      kept.push(a);
      continue;
    }
    const r = a.row;
    const pic = await encode(r.bytes as ArrayBuffer, r.type as string, r.name as string);
    if (!pic.ok) {
      plan.skipped.push({ path: a.path, reason: pic.problem });
      dropped.add(r.id);
    } else
      kept.push({
        ...a,
        row: {
          id: r.id,
          name: r.name,
          type: pic.type,
          width: pic.width,
          height: pic.height,
          bytes: pic.bytes,
          createdAt: r.createdAt,
        },
      });
  }
  // An account link to a picture that could not be restored is not restored either (ADR-311).
  plan.actions = kept.filter((a) => {
    if (a.table !== 'accountLinks' || a.row.table !== 'images' || !dropped.has(a.row.localId))
      return true;
    plan.skipped.push({ path: a.path, reason: t('links an item this restore did not bring back') });
    return false;
  });
  if (!plan.actions.length) return plan;
  // One transaction over the restored tables (G-489): a row the storage refuses rolls the whole restore back, so the
  // library is never left half restored; nothing was restored before the stop, so `done` is 0.
  const tables = [...new Set(plan.actions.map((a) => a.table))].map((n) => db.table(n));
  const saved: [BackupTable, unknown][] = [];
  try {
    await db.transaction('rw', tables, async () => {
      for (const a of plan.actions) {
        if (a.table === 'designs') {
          const d = a.design;
          await db.designs.put({ id: d.id, name: d.name, updatedAt: d.updatedAt, design: d });
          saved.push([a.table, d.id]);
        } else if (a.table === 'projects') {
          const p = a.project;
          await db.projects.put({ id: p.id, name: p.name, updatedAt: p.updatedAt, project: p });
          saved.push([a.table, p.id]);
        } else if (a.table === 'templates') {
          const x = a.template;
          await db.templates.put({ id: x.id, updatedAt: x.updatedAt, template: x });
          saved.push([a.table, x.id]);
        } else {
          await db.table(a.table).add(a.row);
          saved.push([a.table, rowKey(a.table, a.row)]);
        }
      }
    });
  } catch {
    throw new RestoreStopped(0);
  }
  // Said only once the transaction committed, so the backup and the account upload never see a rolled-back row.
  for (const [table, key] of saved) savedRows(table, [key]);
  return plan;
}

/** Read every table folder of a chosen backup folder. */
export async function restoreFromFolder(): Promise<RestorePlan | 'cancelled'> {
  const picked = await platform().folder?.pick(false);
  if (!picked) return 'cancelled';
  return restoreFrom(picked.handle as DirHandle);
}

async function restoreFrom(root: DirHandle): Promise<RestorePlan> {
  const files: BackupFile[] = [];
  let total = 0;
  for await (const d of root.values()) {
    if (d.kind !== 'directory') continue;
    for await (const f of d.values())
      if (f.kind === 'file') {
        const path = `${d.name}/${f.name}`;
        const file = await f.getFile();
        total += file.size;
        // Refused whole: a restore of part of a backup would look complete.
        if (file.size > MAX_BACKUP_FILE_BYTES || total > MAX_BACKUP_BYTES) return tooLarge(path);
        files.push({ path, text: await file.text() });
      }
  }
  return restoreFiles(files);
}

/** Restore a backup .zip (or a set of files picked with their folder names). */
export async function restoreFromZip(file: File): Promise<RestorePlan> {
  if (file.size > MAX_BACKUP_BYTES) return tooLarge(file.name);
  const { files, skipped, corrupt, damaged } = unzipStore(new Uint8Array(await file.arrayBuffer()));
  const dec = new TextDecoder();
  const plan = await restoreFiles(files.map((f) => ({ path: f.name, text: dec.decode(f.data) })));
  plan.skipped.push(
    ...skipped.map((path) => ({ path, reason: t('compressed; not written by this app') })),
    ...corrupt.map((path) => ({ path, reason: t('damaged in the .zip (wrong checksum)') })),
  );
  // A cut download restores what is there, and never looks complete.
  if (damaged)
    plan.skipped.push({
      path: file.name,
      reason: t('the .zip is cut short or damaged; items after the damage were not restored'),
    });
  return plan;
}
