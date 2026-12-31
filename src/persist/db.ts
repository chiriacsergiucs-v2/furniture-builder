import Dexie, { type Table } from 'dexie';
import { newId, upgradeDesign, validateDesign } from '@furniture-builder/core/design';
import { PROJECT_SCHEMA, validateProject, type Project } from '@furniture-builder/core/project';
import { validateLocalTemplate, type LocalTemplate } from '@furniture-builder/core/catalog/local';
import type { Design } from '@furniture-builder/core/types';
import { validateBand, type Band, type Decor } from '@furniture-builder/core/materials';
import type { ModelFormat, ModelSize } from '@furniture-builder/core/model3d';
import { validatePrice, type PriceEntry } from '@furniture-builder/core/prices';
import {
  validFastenerChoice,
  type FastenerChoice,
  type JointType,
} from '@furniture-builder/core/fasteners';
import {
  validateProjectTemplate,
  type ProjectTemplate,
} from '@furniture-builder/core/projectTemplate';
import { validateGapMark, type GapMark } from '@furniture-builder/core/gaps';
import { validateVersion, type ProjectVersion } from '@furniture-builder/core/projectVersion';
import { isDeviceSetting, purgeDue, type BackupTable } from '@furniture-builder/core/backup';
import { emitSavedChange, markDirty } from './events';
import type { AccountLink } from '@furniture-builder/core/sync';
import { repairTwoFaced } from '@furniture-builder/core/twoFaced';
import { t } from '@furniture-builder/i18n';
import { readLocal, writeLocal } from './localPrefs';

/** A device setting kept in IndexedDB (ADR-133): values that localStorage cannot hold, like a folder handle. */
interface SettingRow {
  key: string;
  value: unknown;
}

export interface StoredDesign {
  id: string;
  name: string;
  updatedAt: string;
  design: Design;
}
export interface StoredProject {
  id: string;
  name: string;
  updatedAt: string;
  project: Project;
}
interface StoredProjectTemplate {
  id: string;
  name: string;
  updatedAt: string;
  template: ProjectTemplate;
}
interface StoredTemplate {
  id: string;
  updatedAt: string;
  template: LocalTemplate;
}
/**
 * A project or single piece deleted on the Projects page (ADR-305): its stored row exactly as it was, readable or not,
 * kept until it is restored, deleted forever, or purged at start-up 30 days later.
 */
export interface RecentlyDeleted {
  /** `<table>:<id>`. */
  key: string;
  table: 'designs' | 'projects';
  id: string;
  name: string;
  deletedAt: string;
  row: StoredDesign | StoredProject;
}
/** A picture added to a material (ADR-048), already scaled down. Bytes, not a Blob: every browser stores those. */
export interface StoredImage {
  id: string;
  name: string;
  type: string;
  width: number;
  height: number;
  bytes: ArrayBuffer;
  createdAt: string;
}

/** A 3D model file from the device (ADR-076), kept as it was picked; projects refer to it by id. */
export interface StoredModel {
  id: string;
  name: string;
  format: ModelFormat;
  bytes: ArrayBuffer;
  /** Size in mm from the model's bounds (glTF metres × 1000). */
  size: ModelSize;
  triangles: number;
  /** A small rendered picture (PNG) for the library list; absent when it could not be drawn. */
  thumb?: ArrayBuffer;
  createdAt: string;
}

/**
 * Local-only storage (IndexedDB). Nothing leaves the device. New database name: the rebuild is a clean
 * break, so old `mobila-cutlist-build-kit` data is neither read nor touched.
 */
class FurnitureDb extends Dexie {
  designs!: Table<StoredDesign, string>;
  projects!: Table<StoredProject, string>;
  templates!: Table<StoredTemplate, string>;
  /** Rows of the retired Feature Research page: kept in the shipped schema and in backups, no longer read or written. */
  researchDocs!: Table<Record<string, unknown>, string>;
  researchMarks!: Table<Record<string, unknown>, string>;
  images!: Table<StoredImage, string>;
  decors!: Table<Decor, string>;
  projectTemplates!: Table<StoredProjectTemplate, string>;
  prices!: Table<PriceEntry, string>;
  models!: Table<StoredModel, string>;
  gapMarks!: Table<GapMark, string>;
  projectVersions!: Table<ProjectVersion, string>;
  settings!: Table<SettingRow, string>;
  accountLinks!: Table<AccountLink, [string, string, string]>;
  bands!: Table<Band, string>;
  recentlyDeleted!: Table<RecentlyDeleted, string>;
  constructor(name = 'furniture-builder') {
    super(name);
    // Never edit a shipped version block; add a new version for any change (ADR-012).
    this.version(1).stores({ designs: 'id, updatedAt, name' });
    // v2 (ADR-022): projects with several pieces. Designs untouched.
    this.version(2).stores({ designs: 'id, updatedAt, name', projects: 'id, updatedAt, name' });
    // v3 (ADR-034): templates edited on this device. Designs and projects untouched (additive table).
    this.version(3).stores({
      designs: 'id, updatedAt, name',
      projects: 'id, updatedAt, name',
      templates: 'id, updatedAt',
    });
    // v4 (ADR-043): research papers (one row per edition) and the user's decisions on them, kept apart so a
    // re-import never touches a decision. Earlier tables untouched (additive).
    this.version(4).stores({
      designs: 'id, updatedAt, name',
      projects: 'id, updatedAt, name',
      templates: 'id, updatedAt',
      researchDocs: 'key, docId',
      researchMarks: 'id, updatedAt',
    });
    // v5 (ADR-048): pictures for materials, referenced by id from a design's material. Earlier tables untouched.
    this.version(5).stores({
      designs: 'id, updatedAt, name',
      projects: 'id, updatedAt, name',
      templates: 'id, updatedAt',
      researchDocs: 'key, docId',
      researchMarks: 'id, updatedAt',
      images: 'id',
    });
    // v6 (ADR-049): the decor list the user imported. Earlier tables untouched.
    this.version(6).stores({
      designs: 'id, updatedAt, name',
      projects: 'id, updatedAt, name',
      templates: 'id, updatedAt',
      researchDocs: 'key, docId',
      researchMarks: 'id, updatedAt',
      images: 'id',
      decors: 'id',
    });
    // v7 (ADR-060, ADR-062): project templates and the user's own price list. Earlier tables untouched.
    this.version(7).stores({
      designs: 'id, updatedAt, name',
      projects: 'id, updatedAt, name',
      templates: 'id, updatedAt',
      researchDocs: 'key, docId',
      researchMarks: 'id, updatedAt',
      images: 'id',
      decors: 'id',
      projectTemplates: 'id, updatedAt, name',
      prices: 'id',
    });
    // v8 (ADR-076): 3D model files for display-only project items. Earlier tables untouched (additive).
    this.version(8).stores({
      designs: 'id, updatedAt, name',
      projects: 'id, updatedAt, name',
      templates: 'id, updatedAt',
      researchDocs: 'key, docId',
      researchMarks: 'id, updatedAt',
      images: 'id',
      decors: 'id',
      projectTemplates: 'id, updatedAt, name',
      prices: 'id',
      models: 'id, createdAt',
    });
    // v9 (ADR-101): the user's marks on gaps (acknowledge, make an ADR, a note). Earlier tables untouched (additive).
    this.version(9).stores({
      designs: 'id, updatedAt, name',
      projects: 'id, updatedAt, name',
      templates: 'id, updatedAt',
      researchDocs: 'key, docId',
      researchMarks: 'id, updatedAt',
      images: 'id',
      decors: 'id',
      projectTemplates: 'id, updatedAt, name',
      prices: 'id',
      models: 'id, createdAt',
      gapMarks: 'gapId, updatedAt',
    });
    // v10 (ADR-123): kept versions of projects, kept until the user deletes them. Earlier tables untouched (additive).
    this.version(10).stores({
      designs: 'id, updatedAt, name',
      projects: 'id, updatedAt, name',
      templates: 'id, updatedAt',
      researchDocs: 'key, docId',
      researchMarks: 'id, updatedAt',
      images: 'id',
      decors: 'id',
      projectTemplates: 'id, updatedAt, name',
      prices: 'id',
      models: 'id, createdAt',
      gapMarks: 'gapId, updatedAt',
      projectVersions: 'id, projectId, savedAt',
    });
    // v11 (ADR-133, ADR-128): device settings that are not localStorage-safe, e.g. the backup folder handle, kept by
    // key; and the links between saved items and account records. Earlier tables untouched (additive).
    this.version(11).stores({
      designs: 'id, updatedAt, name',
      projects: 'id, updatedAt, name',
      templates: 'id, updatedAt',
      researchDocs: 'key, docId',
      researchMarks: 'id, updatedAt',
      images: 'id',
      decors: 'id',
      projectTemplates: 'id, updatedAt, name',
      prices: 'id',
      models: 'id, createdAt',
      gapMarks: 'gapId, updatedAt',
      projectVersions: 'id, projectId, savedAt',
      settings: 'key',
      // ADR-128 (G-222): which saved item is which record in which account; kept apart from the documents, so the
      // link never travels in exported files or design codes.
      accountLinks: '[accountId+table+localId], accountId, remoteId',
    });
    // v12 (ADR-212, G-038): the band list the user imported. Earlier tables untouched (additive).
    this.version(12).stores({
      designs: 'id, updatedAt, name',
      projects: 'id, updatedAt, name',
      templates: 'id, updatedAt',
      researchDocs: 'key, docId',
      researchMarks: 'id, updatedAt',
      images: 'id',
      decors: 'id',
      projectTemplates: 'id, updatedAt, name',
      prices: 'id',
      models: 'id, createdAt',
      gapMarks: 'gapId, updatedAt',
      projectVersions: 'id, projectId, savedAt',
      settings: 'key',
      accountLinks: '[accountId+table+localId], accountId, remoteId',
      bands: 'id',
    });
    // v13 (ADR-305, G-014): projects and pieces deleted on the Projects page, kept 30 days. Earlier tables untouched
    // (additive, no upgrade function).
    this.version(13).stores({
      designs: 'id, updatedAt, name',
      projects: 'id, updatedAt, name',
      templates: 'id, updatedAt',
      researchDocs: 'key, docId',
      researchMarks: 'id, updatedAt',
      images: 'id',
      decors: 'id',
      projectTemplates: 'id, updatedAt, name',
      prices: 'id',
      models: 'id, createdAt',
      gapMarks: 'gapId, updatedAt',
      projectVersions: 'id, projectId, savedAt',
      settings: 'key',
      accountLinks: '[accountId+table+localId], accountId, remoteId',
      bands: 'id',
      recentlyDeleted: 'key, deletedAt',
    });
  }
}

/**
 * The raw database handle. Used only inside `src/persist` and by tests (ADR-223): the app goes through the named
 * functions below (the ui through `src/store/libraryStore.ts`); `tests/layering.test.ts` refuses any other import.
 */
export const db = new FurnitureDb();
/** The database type, for functions that take another instance (tests). */
export type Database = FurnitureDb;

/**
 * Report saved rows after their write succeeded (ADR-235): the folder backup, the account upload and the lists that
 * follow saves listen (`src/persist/events.ts`). Every write function below calls it itself; no Dexie hook does, so a
 * `put` never reads the row first. `tests/persist.test.ts` lists every write function and checks that it reports.
 */
export function savedRows(table: BackupTable, keys: Iterable<unknown>, deleted = false): void {
  for (const key of keys) emitSavedChange({ table, key: String(key), deleted });
}
/**
 * Rows of settings, bands, Recently deleted and account links changed (ADR-311): marked for the next folder backup
 * only, with no change reported, so the listeners above behave as before.
 */
function backedUpRows(table: BackupTable, keys: Iterable<unknown>): void {
  for (const key of keys) markDirty(table, String(key));
}
const saved =
  <T>(table: BackupTable, keys: Iterable<unknown>, deleted = false) =>
  (r: T): T => {
    savedRows(table, keys, deleted);
    return r;
  };

/** Why an open document was not written over its row (audit 2026-12-24, P1-21). */
export class SaveClash extends Error {
  constructor(readonly reason: 'changed' | 'deleted') {
    super(`save clash: ${reason}`);
  }
}

/** What this tab knows of the stored rows, by `<table>:<id>`: the rows it saw, and the `updatedAt` of its own writes. */
interface TabRows {
  seen: Set<string>;
  own: Map<string, Set<string>>;
}
const tabRows = new WeakMap<Database, TabRows>();
function rowsOf(database: Database): TabRows {
  let r = tabRows.get(database);
  if (!r) tabRows.set(database, (r = { seen: new Set(), own: new Map() }));
  return r;
}
const sawRows = (table: 'designs' | 'projects', ids: Iterable<string>, database: Database) => {
  for (const id of ids) rowsOf(database).seen.add(`${table}:${id}`);
};

/**
 * Put a design or project. With `base` (the `updatedAt` it was opened with), the stored row must still be that version,
 * or one this tab wrote itself; else another tab changed or deleted it, nothing is written and `SaveClash` is thrown.
 * The check and the write share one transaction, so two tabs cannot pass it together.
 */
async function putDocument(
  table: 'designs' | 'projects',
  row: StoredDesign | StoredProject,
  database: Database,
  base?: string,
): Promise<void> {
  const rows = database.table<StoredDesign | StoredProject, string>(table);
  const key = `${table}:${row.id}`;
  const { seen, own } = rowsOf(database);
  // Added before the put, inside the transaction: this tab's next write may start before the put is reported.
  const put = () => {
    const mine = own.get(key) ?? new Set<string>();
    own.set(key, mine.add(row.updatedAt));
    return rows.put(row);
  };
  if (base === undefined) await put();
  else
    await database.transaction('rw', rows, async () => {
      const stored = await rows.get(row.id);
      if (!stored) {
        if (seen.has(key)) throw new SaveClash('deleted');
      } else if (
        stored.updatedAt !== base &&
        stored.updatedAt !== row.updatedAt &&
        !own.get(key)?.has(stored.updatedAt)
      )
        throw new SaveClash('changed');
      await put();
    });
  seen.add(key);
  savedRows(table, [row.id]);
}

/** `base`: only over the version it was opened with (`putDocument`). */
export const saveDesign = (d: Design, database = db, base?: string): Promise<void> =>
  putDocument(
    'designs',
    { id: d.id, name: d.name, updatedAt: d.updatedAt, design: d },
    database,
    base,
  );

/**
 * A saved design as a list shows it (G-493): its id, name and date, and the design only when it still validates, so
 * no caller can show or re-save an unvalidated row. A row the app cannot read is still listed (it is kept, ADR-012).
 */
export interface DesignListing {
  id: string;
  name: string;
  updatedAt: string;
  design?: Design;
}
/** A listed design that the app can read. */
export const readableDesign = (r: DesignListing): r is DesignListing & { design: Design } =>
  r.design !== undefined;
/** A saved project as a list shows it (G-493): the project only when it still validates. */
export interface ProjectListing {
  id: string;
  name: string;
  updatedAt: string;
  project?: Project;
}

export async function listDesigns(database = db): Promise<DesignListing[]> {
  const rows = await database.designs.orderBy('updatedAt').reverse().toArray();
  sawRows(
    'designs',
    rows.map((r) => r.id),
    database,
  );
  return rows.map(repairTwoFaced).map((r) => ({
    id: r.id,
    name: r.name,
    updatedAt: r.updatedAt,
    ...(validateDesign(r.design).length ? {} : { design: r.design }),
  }));
}

/** Returns the design only if it still validates; corrupt rows are skipped, never deleted. */
export async function loadDesign(id: string, database = db): Promise<Design | undefined> {
  const row = repairTwoFaced(await database.designs.get(id));
  if (!row || validateDesign(row.design).length) return undefined;
  sawRows('designs', [id], database);
  return row.design;
}

export const deleteDesign = (id: string, database = db) =>
  database.designs.delete(id).then(saved('designs', [id], true));

/** How many design and project rows are saved (readable or not), e.g. for the device-only notice (ADR-140). */
export const countDesigns = (database = db): Promise<number> => database.designs.count();
export const countProjects = (database = db): Promise<number> => database.projects.count();
/** Every stored design and template row as it is, unread rows included, for the account upload (ADR-128). */
export const designRows = (database = db): Promise<StoredDesign[]> => database.designs.toArray();
export const templateRows = (database = db): Promise<StoredTemplate[]> =>
  database.templates.toArray();

/** `base`: only over the version it was opened with (`putDocument`). */
export const saveProject = (p: Project, database = db, base?: string): Promise<void> =>
  putDocument(
    'projects',
    { id: p.id, name: p.name, updatedAt: p.updatedAt, project: p },
    database,
    base,
  );
export async function listProjects(database = db): Promise<ProjectListing[]> {
  const rows = await database.projects.orderBy('updatedAt').reverse().toArray();
  sawRows(
    'projects',
    rows.map((r) => r.id),
    database,
  );
  return rows.map(repairTwoFaced).map((r) => ({
    id: r.id,
    name: r.name,
    updatedAt: r.updatedAt,
    ...(validateProject(r.project).length ? {} : { project: r.project }),
  }));
}
/** Returns the project only if it still validates; corrupt rows are skipped, never deleted. */
export async function loadProject(id: string, database = db): Promise<Project | undefined> {
  const row = repairTwoFaced(await database.projects.get(id));
  if (!row || validateProject(row.project).length) return undefined;
  sawRows('projects', [id], database);
  return row.project;
}
export const deleteProject = (id: string, database = db) =>
  database.projects.delete(id).then(saved('projects', [id], true));

// ---- Recently deleted (ADR-305, G-014) -------------------------------------------------------------------------------

/**
 * Delete on the Projects page (ADR-305): the stored row, as it is, moves to Recently deleted in one transaction, and
 * the design or project is reported deleted as `deleteDesign`/`deleteProject` report it (ADR-235). A missing row moves
 * nothing.
 */
export async function moveToRecentlyDeleted(
  table: 'designs' | 'projects',
  id: string,
  now = new Date(),
  database = db,
): Promise<void> {
  const src = database.table<StoredDesign | StoredProject, string>(table);
  const moved = await database.transaction('rw', src, database.recentlyDeleted, async () => {
    const row = await src.get(id);
    if (!row) return false;
    await database.recentlyDeleted.put({
      key: `${table}:${id}`,
      table,
      id,
      name: typeof row.name === 'string' ? row.name : '',
      deletedAt: now.toISOString(),
      row,
    });
    await src.delete(id);
    return true;
  });
  if (moved) {
    savedRows(table, [id], true);
    backedUpRows('recentlyDeleted', [`${table}:${id}`]);
  }
}

/** Every Recently deleted row, newest first; rows the app cannot fully read are listed too (ADR-012). */
export async function listRecentlyDeleted(database = db): Promise<RecentlyDeleted[]> {
  const rows = await database.recentlyDeleted.toArray();
  const at = (r: RecentlyDeleted) => (typeof r.deletedAt === 'string' ? r.deletedAt : '');
  return rows.sort((a, b) => at(b).localeCompare(at(a)));
}

/**
 * Restore (ADR-305): the stored row goes back under its own id, unchanged, and is reported saved. Refused, with
 * nothing written, when the row is gone, its id is taken again, or the row or its document names another id. A row
 * the app cannot read is restored as it is (ADR-012).
 */
export async function restoreRecentlyDeleted(
  key: string,
  database = db,
): Promise<{ ok: true } | { ok: false; reason: 'missing' | 'taken' | 'mismatch' }> {
  const r = await database.transaction(
    'rw',
    database.designs,
    database.projects,
    database.recentlyDeleted,
    async () => {
      const del = await database.recentlyDeleted.get(key);
      if (!del || (del.table !== 'designs' && del.table !== 'projects'))
        return { ok: false as const, reason: 'missing' as const };
      // Put goes by the inner row's id: another one there would overwrite a different item.
      const row = del.row as Partial<StoredDesign & StoredProject> | undefined;
      const doc = (del.table === 'designs' ? row?.design : row?.project) as
        { id?: unknown } | undefined;
      if (row?.id !== del.id || (typeof doc?.id === 'string' && doc.id !== del.id))
        return { ok: false as const, reason: 'mismatch' as const };
      const dest = database.table<StoredDesign | StoredProject, string>(del.table);
      if (await dest.get(del.id)) return { ok: false as const, reason: 'taken' as const };
      await dest.put(del.row);
      await database.recentlyDeleted.delete(key);
      return { ok: true as const, table: del.table, id: del.id };
    },
  );
  if (!r.ok) return r;
  savedRows(r.table, [r.id]);
  backedUpRows('recentlyDeleted', [key]);
  return { ok: true };
}

/** Delete forever (ADR-305): only on the user's confirm. Marked for the next backup only (ADR-311). */
export const deleteForever = (key: string, database = db) =>
  database.recentlyDeleted.delete(key).then(() => backedUpRows('recentlyDeleted', [key]));

/**
 * The 30-day purge (ADR-305), run once at app start: removes the rows deleted more than 30 × 24 h before `now` whose
 * date and document the app can read, and returns how many. A row the app cannot read is kept (ADR-012).
 */
export async function purgeRecentlyDeleted(now = new Date(), database = db): Promise<number> {
  const readable = (r: RecentlyDeleted): boolean => {
    try {
      if (r.table === 'designs')
        return !validateDesign(repairTwoFaced((r.row as StoredDesign).design)).length;
      if (r.table === 'projects')
        return !validateProject(repairTwoFaced((r.row as StoredProject).project)).length;
      return false;
    } catch {
      return false;
    }
  };
  const gone = await database.transaction('rw', database.recentlyDeleted, async () => {
    const old = (await database.recentlyDeleted.toArray()).filter(
      (r) => purgeDue(r.deletedAt, now) && readable(r),
    );
    await database.recentlyDeleted.bulkDelete(old.map((r) => r.key));
    return old.map((r) => r.key);
  });
  backedUpRows('recentlyDeleted', gone);
  return gone.length;
}

/** The result of copying a saved row (ADR-227): the new id, or why the row could not be copied. */
export type CopyResult = { ok: true; id: string } | { ok: false; reason: string };

/** The validation problems of a stored document; one that throws on the way is a problem too (ADR-008). */
const problems = (check: (v: unknown) => string[], doc: unknown): string[] => {
  try {
    return check(doc);
  } catch (e) {
    return [(e as Error).message || t('unknown error')];
  }
};
const refused = (errs: string[]): CopyResult => ({
  ok: false,
  reason: errs.length
    ? errs.slice(0, 2).join('; ')
    : t('Saved work could not be read from this browser.'),
});

/**
 * Duplicate a saved design (ADR-227): read through the same validating path as `loadDesign` (older versions upgraded
 * in memory), then save a copy with a new id, `name` and the current `schemaVersion`. A row that does not validate is
 * refused and left as it is (ADR-011, ADR-012).
 */
export async function copyDesign(id: string, name: string, database = db): Promise<CopyResult> {
  const row = repairTwoFaced(await database.designs.get(id));
  if (!row) return refused([]);
  const errs = problems(validateDesign, row.design);
  if (errs.length) return refused(errs);
  const now = new Date().toISOString();
  const copy: Design = {
    ...upgradeDesign(row.design),
    id: newId(),
    name,
    createdAt: now,
    updatedAt: now,
  };
  await saveDesign(copy, database);
  return { ok: true, id: copy.id };
}

/** Duplicate a saved project (ADR-227), as `copyDesign`: validated first, written at `PROJECT_SCHEMA`. */
export async function copyProject(id: string, name: string, database = db): Promise<CopyResult> {
  const row = repairTwoFaced(await database.projects.get(id));
  if (!row) return refused([]);
  const errs = problems(validateProject, row.project);
  if (errs.length) return refused(errs);
  const now = new Date().toISOString();
  const copy: Project = {
    ...row.project,
    schemaVersion: PROJECT_SCHEMA,
    id: newId(),
    name,
    createdAt: now,
    updatedAt: now,
  };
  await saveProject(copy, database);
  return { ok: true, id: copy.id };
}

/** Whether a stored value passes its validator; one that makes the validator throw does not. */
function usable(validate: (v: unknown) => string[], v: unknown) {
  try {
    return !validate(v).length;
  } catch {
    return false;
  }
}

/** Keep a version of a project (ADR-123); a version is never rewritten. */
export async function saveProjectVersion(v: ProjectVersion, database = db): Promise<void> {
  await database.projectVersions.add(v);
  savedRows('projectVersions', [v.id]);
}
/** A project's kept versions, newest first; unreadable rows are skipped and kept (ADR-012). */
export async function listProjectVersions(
  projectId: string,
  database = db,
): Promise<ProjectVersion[]> {
  const rows = await database.projectVersions.where('projectId').equals(projectId).toArray();
  return rows
    .map(repairTwoFaced)
    .filter((v) => usable(validateVersion, v))
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}
/**
 * Kept versions whose project is gone (ADR-211, G-389): readable versions whose `projectId` has no project row, newest
 * first. Unreadable rows are skipped and kept (ADR-012); nothing here deletes anything.
 */
export async function listOrphanVersions(database = db): Promise<ProjectVersion[]> {
  const [ids, rows] = await Promise.all([
    database.projects.toCollection().primaryKeys(),
    database.projectVersions.toArray(),
  ]);
  const live = new Set<string>(ids.map(String));
  return rows
    .map(repairTwoFaced)
    .filter((v) => usable(validateVersion, v) && !live.has(v.projectId))
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}
/** Only on the user's Delete (ADR-123, G-156: nothing removes versions automatically). */
export const deleteProjectVersion = (id: string, database = db) =>
  database.projectVersions.delete(id).then(saved('projectVersions', [id], true));
/**
 * Only on the user's Delete versions when a project is deleted (ADR-203, G-190): the rows `listProjectVersions`
 * returned, by id; rows the app cannot read are never in that list and stay (ADR-012).
 */
export const deleteProjectVersions = (ids: readonly string[], database = db) =>
  database.projectVersions.bulkDelete([...ids]).then(saved('projectVersions', ids, true));

export async function saveTemplate(t: LocalTemplate, database = db): Promise<void> {
  await database.templates.put({ id: t.id, updatedAt: t.updatedAt, template: t });
  savedRows('templates', [t.id]);
}
/** Local templates that still validate; unreadable rows are skipped and kept (ADR-012). */
export async function listTemplates(database = db): Promise<LocalTemplate[]> {
  const rows = await database.templates.orderBy('updatedAt').reverse().toArray();
  return rows
    .map(repairTwoFaced)
    .filter((r) => !validateLocalTemplate(r.template).length)
    .map((r) => r.template);
}
export const deleteTemplate = (id: string, database = db) =>
  database.templates.delete(id).then(saved('templates', [id], true));

export async function saveGapMark(mark: GapMark, database = db): Promise<void> {
  await database.gapMarks.put(mark);
  savedRows('gapMarks', [mark.gapId]);
}
/** Marks read from a gap-marks file (ADR-212), already merged newer-wins by `readGapMarksFile`. */
export async function saveGapMarks(marks: GapMark[], database = db): Promise<void> {
  await database.gapMarks.bulkPut(marks);
  savedRows(
    'gapMarks',
    marks.map((m) => m.gapId),
  );
}
/** Gap marks that still validate; unreadable rows are skipped and kept (ADR-012). */
export async function listGapMarks(database = db): Promise<GapMark[]> {
  const rows = await database.gapMarks.toArray();
  return rows.filter(validateGapMark);
}

export async function saveImage(img: StoredImage, database = db): Promise<void> {
  await database.images.put(img);
  savedRows('images', [img.id]);
}
/** Stored picture rows as they are (unreadable ones too), `undefined` where none (ADR-128). */
export const imageRows = (ids: string[], database = db) => database.images.bulkGet(ids);

/** The stored picture if it is readable; an unreadable row is left in place (ADR-012). */
export async function loadImage(id: string, database = db): Promise<StoredImage | undefined> {
  const row = await database.images.get(id);
  const ok =
    row &&
    row.bytes instanceof ArrayBuffer &&
    row.bytes.byteLength > 0 &&
    typeof row.type === 'string';
  return ok ? row : undefined;
}

/** Replaces the stored decor list with the user's new one (ADR-049). */
export async function replaceDecors(decors: Decor[], database = db): Promise<void> {
  const old = await database.transaction('rw', database.decors, async () => {
    const keys = await database.decors.toCollection().primaryKeys();
    await database.decors.clear();
    await database.decors.bulkPut(decors);
    return keys;
  });
  const kept = new Set(decors.map((d) => d.id));
  savedRows(
    'decors',
    old.filter((k) => !kept.has(k)),
    true,
  );
  savedRows(
    'decors',
    decors.map((d) => d.id),
  );
}
export const listDecors = (database = db): Promise<Decor[]> => database.decors.toArray();
export async function clearDecors(database = db): Promise<void> {
  const keys = await database.transaction('rw', database.decors, async () => {
    const k = await database.decors.toCollection().primaryKeys();
    await database.decors.clear();
    return k;
  });
  savedRows('decors', keys, true);
}

/** A new band-list import replaces the list (ADR-212), as the decor list does. */
export async function replaceBands(bands: Band[], database = db): Promise<void> {
  const old = await database.transaction('rw', database.bands, async () => {
    const k = await database.bands.toCollection().primaryKeys();
    await database.bands.clear();
    await database.bands.bulkPut(bands);
    return k;
  });
  backedUpRows('bands', [...old, ...bands.map((b) => b.id)]);
}
/** Remove the band list from this device (ADR-255); boards keep the bands already picked. */
export async function clearBands(database = db): Promise<void> {
  const old = await database.transaction('rw', database.bands, async () => {
    const k = await database.bands.toCollection().primaryKeys();
    await database.bands.clear();
    return k;
  });
  backedUpRows('bands', old);
}
/** The band list; unreadable rows are skipped and kept (ADR-012). */
export async function listBands(database = db): Promise<Band[]> {
  const rows = await database.bands.toArray();
  return rows.filter(validateBand);
}

export async function saveProjectTemplate(t: ProjectTemplate, database = db): Promise<void> {
  await database.projectTemplates.put({
    id: t.id,
    name: t.name,
    updatedAt: t.updatedAt,
    template: t,
  });
  savedRows('projectTemplates', [t.id]);
}
/** Project templates that still validate; unreadable rows are skipped and kept (ADR-012). */
export async function listProjectTemplates(database = db): Promise<ProjectTemplate[]> {
  const rows = await database.projectTemplates.orderBy('updatedAt').reverse().toArray();
  // Each row on its own: one that cannot be read is skipped (and kept), never the whole list (ADR-012).
  return rows
    .map(repairTwoFaced)
    .filter((r) => usable(validateProjectTemplate, r.template))
    .map((r) => r.template);
}
export const deleteProjectTemplate = (id: string, database = db) =>
  database.projectTemplates.delete(id).then(saved('projectTemplates', [id], true));

/** The user's price list (ADR-062); unreadable rows are skipped and kept. Fastener rows (ADR-074) are not prices. */
export async function listPrices(database = db): Promise<PriceEntry[]> {
  return (await database.prices.toArray()).filter(
    (r) => !r.id.startsWith(FASTENER_PREFIX) && !validatePrice(r).length,
  );
}

/**
 * The user's fastener list (ADR-074): one row per joint type in the existing `prices` table, id
 * `fastener:<joint type>`, so no new Dexie version is needed. Unreadable rows are skipped and kept (ADR-012).
 */
const FASTENER_PREFIX = 'fastener:';
type FastenerRow = PriceEntry & { per?: unknown; edge?: unknown; spacing?: unknown };
export async function listFasteners(database = db): Promise<FastenerChoice[]> {
  const rows = (await database.prices
    .where('id')
    .startsWith(FASTENER_PREFIX)
    .toArray()) as FastenerRow[];
  return rows
    .map((r) => ({
      joint: r.id.slice(FASTENER_PREFIX.length) as JointType,
      name: r.text ?? '',
      per: r.per as number,
      // The edge distance (ADR-209): an extra field on the same row, no new Dexie version or index.
      ...(r.edge !== undefined ? { edge: r.edge as number } : {}),
      // The back-fixing spacing (G-439): one more field on the same row, no new Dexie version or index.
      ...(r.spacing !== undefined ? { spacing: r.spacing as number } : {}),
    }))
    .filter(validFastenerChoice);
}
export const saveFastener = (c: FastenerChoice, database = db) =>
  database.prices
    .put({
      id: FASTENER_PREFIX + c.joint,
      unit: 'piece',
      amount: 0,
      text: c.name,
      per: c.per,
      ...(c.edge !== undefined ? { edge: c.edge } : {}),
      ...(c.spacing !== undefined ? { spacing: c.spacing } : {}),
    } as FastenerRow)
    .then(saved('prices', [FASTENER_PREFIX + c.joint]));
export const deleteFastener = (joint: JointType, database = db) =>
  database.prices
    .delete(FASTENER_PREFIX + joint)
    .then(saved('prices', [FASTENER_PREFIX + joint], true));
export const savePrice = (e: PriceEntry, database = db) =>
  database.prices.put(e).then(saved('prices', [e.id]));
export const savePrices = (list: PriceEntry[], database = db) =>
  database.prices.bulkPut(list).then(
    saved(
      'prices',
      list.map((e) => e.id),
    ),
  );
export const deletePrice = (id: string, database = db) =>
  database.prices.delete(id).then(saved('prices', [id], true));

/**
 * Pictures no stored design, project or template refers to (ADR-048 cleanup). Rows are searched as text, so rows
 * the app cannot read still keep their pictures (ADR-012). `keep`: ids in use by what is open but not yet saved.
 */
export async function unusedImageIds(
  keep: Iterable<string> = [],
  database = db,
): Promise<string[]> {
  const ids = await database.images.toCollection().primaryKeys();
  const text = [
    ...(await database.designs.toArray()),
    ...(await database.projects.toArray()),
    ...(await database.templates.toArray()),
    ...(await database.projectTemplates.toArray()),
    // A kept project version holds a whole project: its pictures are in use too (ADR-263).
    ...(await database.projectVersions.toArray()),
    // So does a project or piece in Recently deleted (ADR-305): it can still be restored.
    ...(await database.recentlyDeleted.toArray()),
  ]
    .map((r) => JSON.stringify(r))
    .join('\n');
  const kept = new Set(keep);
  return ids.filter((id) => !kept.has(id) && !text.includes(`"${id}"`));
}
export const deleteImages = (ids: string[], database = db) =>
  database.images.bulkDelete(ids).then(saved('images', ids, true));

/** A stored model if its row is readable; an unreadable row is left in place (ADR-012). */
export async function loadModel(id: string, database = db): Promise<StoredModel | undefined> {
  const row = await database.models.get(id);
  return row && row.bytes instanceof ArrayBuffer && row.bytes.byteLength > 0 ? row : undefined;
}
export const saveModel = (m: StoredModel, database = db) =>
  database.models.put(m).then(saved('models', [m.id]));
/** Readable models, newest first (ADR-076). */
export async function listModels(database = db): Promise<StoredModel[]> {
  const rows = await database.models.orderBy('createdAt').reverse().toArray();
  return rows.filter((r) => r.bytes instanceof ArrayBuffer && typeof r.name === 'string');
}
/**
 * Delete a model from the library unless a project, a project template, a kept version or a project in Recently deleted
 * still uses it (ADR-076, ADR-208, ADR-012, ADR-305).
 * Saved rows are searched as text, so a row the app cannot read still keeps its models; `keep` holds ids the open
 * project uses.
 */
export async function deleteModelIfUnused(
  id: string,
  keep: Iterable<string> = [],
  database = db,
): Promise<{ deleted: boolean; usedBy: string[] }> {
  const r = await database.transaction(
    'rw',
    database.models,
    database.projects,
    database.projectTemplates,
    database.projectVersions,
    database.recentlyDeleted,
    async () => {
      const usedBy = [
        ...(await database.projects.toArray())
          .filter((r) => JSON.stringify(r).includes(`"${id}"`))
          .map((r) => (typeof r.name === 'string' ? r.name : t('a saved project'))),
        ...(await database.projectTemplates.toArray())
          .filter((r) => JSON.stringify(r).includes(`"${id}"`))
          .map((r) =>
            typeof r.name === 'string'
              ? t('the project template {name}', { name: r.name })
              : t('a project template'),
          ),
        ...(await database.projectVersions.toArray())
          .filter((r) => JSON.stringify(r).includes(`"${id}"`))
          .map((r) =>
            typeof r.project?.name === 'string'
              ? t('a saved version of {name}', { name: r.project.name })
              : t('a saved version'),
          ),
        ...(await database.recentlyDeleted.toArray())
          .filter((r) => JSON.stringify(r).includes(`"${id}"`))
          .map((r) =>
            typeof r.name === 'string'
              ? t('{name} in Recently deleted', { name: r.name })
              : t('a project in Recently deleted'),
          ),
      ];
      if (new Set(keep).has(id)) usedBy.unshift(t('the open project'));
      if (usedBy.length) return { deleted: false, usedBy };
      await database.models.delete(id);
      return { deleted: true, usedBy };
    },
  );
  if (r.deleted) savedRows('models', [id], true);
  return r;
}

// Links between saved items and account records (ADR-128). Not saved work: no change is reported; marked for the next
// folder backup (ADR-311).
export const accountLinksOf = (accountId: string, database = db): Promise<AccountLink[]> =>
  database.accountLinks.where('accountId').equals(accountId).toArray();
export const allAccountLinks = (database = db): Promise<AccountLink[]> =>
  database.accountLinks.toArray();
/** Local items that belong to another account than this one (ADR-142): hidden, never removed. No request. */
export async function otherAccountsItems(
  accountId: string | null,
  database = db,
): Promise<Set<string>> {
  const all = await allAccountLinks(database);
  const mine = new Set(
    all.filter((l) => l.accountId === accountId).map((l) => `${l.table}:${l.localId}`),
  );
  return new Set(
    all
      .filter(
        (l) => l.accountId !== accountId && l.remoteId && !mine.has(`${l.table}:${l.localId}`),
      )
      .map((l) => `${l.table}:${l.localId}`),
  );
}
export const loadAccountLink = (
  accountId: string,
  table: string,
  localId: string,
  database = db,
): Promise<AccountLink | undefined> => database.accountLinks.get([accountId, table, localId]);
const linkKey = (l: AccountLink) => JSON.stringify([l.accountId, l.table, l.localId]);
export const saveAccountLink = (l: AccountLink, database = db) =>
  database.accountLinks.put(l).then((r) => {
    backedUpRows('accountLinks', [linkKey(l)]);
    return r;
  });
export const deleteAccountLink = (l: AccountLink, database = db) =>
  database.accountLinks
    .delete([l.accountId, l.table, l.localId])
    .then(() => backedUpRows('accountLinks', [linkKey(l)]));

const LAST_KEY = 'furniture-builder:last-design';
const LAST_PROJECT_KEY = 'furniture-builder:last-project';
export const rememberLastProject = (id: string | null) =>
  void writeLocal(LAST_PROJECT_KEY, id || null);
export const lastProjectId = (): string | null => readLocal(LAST_PROJECT_KEY, (v) => v, null);
export const rememberLast = (id: string) => void writeLocal(LAST_KEY, id);
export const lastDesignId = (): string | null => readLocal(LAST_KEY, (v) => v, null);

/** As `getSetting`, but a failed read is thrown, so the caller can say so. */
export const readSetting = async <T>(key: string, database = db): Promise<T | undefined> =>
  (await database.settings.get(key))?.value as T | undefined;
export async function getSetting<T>(key: string, database = db): Promise<T | undefined> {
  try {
    return (await database.settings.get(key))?.value as T | undefined;
  } catch {
    return undefined;
  }
}
/** Settings other than this device's own (`DEVICE_SETTINGS`) are marked for the next folder backup (ADR-311). */
const settingChanged = (key: string) => {
  if (!isDeviceSetting(key)) backedUpRows('settings', [key]);
};
export const setSetting = (key: string, value: unknown, database = db) =>
  database.settings.put({ key, value }).then((r) => {
    settingChanged(key);
    return r;
  });
