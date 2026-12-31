import { newId, validateDesign } from './design';
import { sizeProblem } from './sizeBudget';
import { isObj } from './guards';
import { validateProject } from './projectValidate';
import { type Project } from './projectDoc';
import { templateProblemTexts, validateLocalTemplate, type LocalTemplate } from './catalog/local';
import { repairTwoFaced } from './twoFaced';
import type { Design } from './types';
import { validateGapMark } from './gaps';
import { validateBand, validateDecor } from './materials';
import { modelRowProblems } from './model3d';
import { validatePrice } from './prices';
import { validateProjectTemplate } from './projectTemplate';
import { validateVersion } from './projectVersion';
import { imageRowProblems } from './surface';
import { t } from '@furniture-builder/i18n';

/**
 * Folder backup of everything saved on this device (ADR-133). Pure: the persist layer reads the tables and writes
 * the files. One file per item, in a folder per table (G-241). Designs and projects are written as the same JSON
 * the app's Import reads; every other row is written as it is stored, with binary fields as base64.
 */

/**
 * Every saved table, in backup order, with its key field (the fields of a compound key for `accountLinks`). Settings,
 * bands, Recently deleted and account links joined in ADR-311.
 */
export const BACKUP_TABLES = [
  ['designs', 'id'],
  ['projects', 'id'],
  ['templates', 'id'],
  ['projectTemplates', 'id'],
  ['projectVersions', 'id'],
  ['images', 'id'],
  ['models', 'id'],
  ['decors', 'id'],
  ['prices', 'id'],
  ['gapMarks', 'gapId'],
  ['researchMarks', 'id'],
  ['researchDocs', 'key'],
  ['settings', 'key'],
  ['bands', 'id'],
  ['recentlyDeleted', 'key'],
  ['accountLinks', ['accountId', 'table', 'localId']],
] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number][0];
type KeyPath = string | readonly string[];

/** The largest backup restored or imported (.zip or folder): far above a real library (S11). */
export const MAX_BACKUP_BYTES = 1_000_000_000;
/** How long a deleted project or piece stays in Recently deleted before the start-up purge may remove it (ADR-305). */
const RECENTLY_DELETED_DAYS = 30;
/** The start-up purge's age test: deleted more than that before `now`. A date that cannot be read is never due. */
export function purgeDue(deletedAt: unknown, now: Date): boolean {
  const at = typeof deletedAt === 'string' ? Date.parse(deletedAt) : NaN;
  return Number.isFinite(at) && at < now.getTime() - RECENTLY_DELETED_DAYS * 24 * 60 * 60 * 1000;
}
export const BACKUP_PREFIX = 'furniture-builder-backup-';
/** The name of a backup .zip saved on `now` (the UTC date). The web and the native app write the same one. */
export const backupName = (now: Date): string =>
  `${BACKUP_PREFIX}${now.toISOString().slice(0, 10)}.zip`;
export const keyOf = (t: BackupTable): KeyPath => BACKUP_TABLES.find(([n]) => n === t)![1];

/**
 * A row's key as text: its key field, or the fields of a compound key as a JSON array (`["acc","designs","d1"]`).
 * Undefined when a key field is not text.
 */
export function rowKey(table: BackupTable, row: unknown): string | undefined {
  if (!isObj(row)) return undefined;
  const key = keyOf(table);
  if (typeof key === 'string') return typeof row[key] === 'string' ? row[key] : undefined;
  const parts = key.map((k) => row[k]);
  return parts.every((p) => typeof p === 'string') ? JSON.stringify(parts) : undefined;
}

/**
 * Settings that describe this device and its own backup, never written to a backup nor restored from one (ADR-311):
 * restoring them would bring back another device's backup state.
 */
export const DEVICE_SETTINGS: Readonly<Record<string, string>> = {
  'backup-folder':
    "the chosen backup folder's handle: this device's folder, and not JSON (ADR-133)",
  'backup-kept': "files in this device's chosen folder that the user chose to keep",
  'backup-status': "this device's last backup time or failure (ADR-133)",
  'safety-copy-owned': "the Android app's own copy belongs to this device's database (ADR-322)",
  'safety-copy-kept': 'files of that copy a restore could not bring back (ADR-322)',
  'persist-asked': 'whether this browser was asked to keep saved data (G-239)',
  'first-save-at': "the backup reminder's clock on this device: first save (ADR-141)",
  'last-change-at': "the backup reminder's clock on this device: last change (ADR-141)",
  'backup-reminder-later-at': "the backup reminder's Later on this device (ADR-141)",
  'device-notice-dismissed-at':
    'the "only on this device" notice dismissed on this device (ADR-140)',
};
export const isDeviceSetting = (key: unknown): boolean =>
  typeof key === 'string' && Object.hasOwn(DEVICE_SETTINGS, key);

/** Plain JSON (with binary data, written as base64): what a backup file can hold. */
function isPlainData(v: unknown, depth = 0): boolean {
  if (depth > 64) return false;
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return true;
  if (typeof v === 'number') return Number.isFinite(v);
  if (v instanceof ArrayBuffer || ArrayBuffer.isView(v)) return true;
  if (Array.isArray(v)) return v.every((x) => isPlainData(x, depth + 1));
  if (typeof v !== 'object') return false;
  const proto = Object.getPrototypeOf(v) as unknown;
  if (proto !== Object.prototype && proto !== null) return false;
  return Object.values(v).every((x) => x === undefined || isPlainData(x, depth + 1));
}

/**
 * Whether a stored row goes into a backup. Every row does (unreadable ones as they are, ADR-012) except a setting of
 * this device (`DEVICE_SETTINGS`) or one whose value is not plain JSON, such as a folder handle (ADR-311).
 */
export function inBackup(table: BackupTable, row: unknown): boolean {
  if (table !== 'settings') return true;
  if (!isObj(row)) return true;
  return !isDeviceSetting(row.key) && (row.value === undefined || isPlainData(row.value));
}

export interface BackupFile {
  path: string;
  text: string;
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromBase64(b64: string): ArrayBuffer {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out.buffer;
}

/** JSON with ArrayBuffers as `{ "$bytes": base64 }`, so pictures and 3D models survive as text files. */
export const encodeRow = (row: unknown): string =>
  JSON.stringify(
    row,
    function (this: unknown, _k, v: unknown) {
      if (v instanceof ArrayBuffer) return { $bytes: toBase64(new Uint8Array(v)) };
      if (ArrayBuffer.isView(v))
        return { $bytes: toBase64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
      return v;
    },
    2,
  );
export const decodeRow = (text: string): unknown =>
  JSON.parse(text, (_k, v: unknown) =>
    isObj(v) && typeof v.$bytes === 'string' && Object.keys(v).length === 1
      ? fromBase64(v.$bytes)
      : v,
  );

/** A file name from a key: letters, digits, dot, dash and underscore only; never empty. */
export const safeName = (key: string): string =>
  (key.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 120) || 'item').replace(/^\.+/, '_');

/**
 * The files of a backup, one per row. Unreadable rows are copied as they are (ADR-012): nothing is validated on the
 * way out; only the settings of this device are left out (`inBackup`, ADR-311). Two keys that map to the same file
 * name get a numbered suffix.
 */
export function planBackup(tables: Partial<Record<BackupTable, unknown[]>>): BackupFile[] {
  const files: BackupFile[] = [];
  for (const [table] of BACKUP_TABLES)
    files.push(
      ...tableFiles(
        table,
        (tables[table] ?? [])
          .filter((row) => inBackup(table, row))
          .map((row) => ({ key: rowKey(table, row), text: rowText(table, row) })),
      ),
    );
  return files;
}

/** A row's backup text: designs and projects as the documents Import reads; the stored row when it has no document. */
export function rowText(table: BackupTable, row: unknown): string {
  const doc =
    table === 'designs' && isObj(row) && 'design' in row
      ? row.design
      : table === 'projects' && isObj(row) && 'project' in row
        ? row.project
        : row;
  return encodeRow(doc);
}

/**
 * The files of one table from its rows' keys and texts, in stored order (ADR-235: the folder backup keeps the texts
 * between runs and rebuilds the names here, so a backup of changed rows names its files as a full one does).
 */
export function tableFiles(
  table: BackupTable,
  rows: readonly { key: unknown; text: string }[],
): BackupFile[] {
  const used = new Set<string>();
  return rows.map((row, i) => {
    const k = typeof row.key === 'string' ? row.key : `row-${i}`;
    let name = safeName(k);
    for (let n = 2; used.has(name); n++) name = `${safeName(k)}-${n}`;
    used.add(name);
    return { path: `${table}/${name}.json`, text: row.text };
  });
}

type RowTable = Exclude<BackupTable, 'designs' | 'projects' | 'templates'>;

/** The size limits of a project file (sizeBudget), for the rows that hold one. */
function tooLarge(doc: unknown): string[] {
  const why = sizeProblem(doc);
  return why ? [why] : [];
}

/**
 * Problems of the document inside a Recently deleted row (ADR-305): it goes back into the saved work as it is, so it
 * must pass the size limits and its validator, under the id the row names.
 */
function deletedDocProblems(row: Record<string, unknown>): string[] {
  const inner = isObj(row.row) ? row.row : {};
  const doc = repairTwoFaced(row.table === 'designs' ? inner.design : inner.project);
  const large = tooLarge(doc);
  if (large.length) return large;
  const bad = [t('not a valid recently deleted item')];
  if (!isObj(doc) || doc.id !== row.id) return bad;
  return (row.table === 'designs' ? validateDesign(doc) : validateProject(doc)).length ? bad : [];
}

/**
 * Problems of a stored row read from a backup, against its table's shape (G-542). Empty = it may be restored. The
 * retired research tables have no shape in the code (nothing reads them), so only their key is checked.
 */
function rowProblems(table: RowTable, row: Record<string, unknown>): string[] {
  switch (table) {
    case 'images':
      return imageRowProblems(row);
    case 'models':
      return modelRowProblems(row);
    case 'prices':
      return validatePrice(row);
    case 'decors':
      return validateDecor(row) ? [] : [t('not a valid decor')];
    case 'gapMarks':
      return validateGapMark(row) ? [] : [t('not a valid gap mark')];
    case 'projectVersions':
      return [...validateVersion(row), ...tooLarge(row.project)];
    case 'projectTemplates':
      return typeof row.name === 'string' && typeof row.updatedAt === 'string'
        ? [...validateProjectTemplate(row.template), ...tooLarge(row.template)]
        : [t('Missing template id or name')];
    case 'researchMarks':
    case 'researchDocs':
      return [];
    case 'settings':
      if (isDeviceSetting(row.key)) return [t("a setting of this device's backup")];
      return 'value' in row && isPlainData(row.value) ? [] : [t('not a valid setting')];
    case 'bands':
      return validateBand(row) ? [] : [t('not a valid band')];
    case 'recentlyDeleted':
      return (row.table === 'designs' || row.table === 'projects') &&
        typeof row.id === 'string' &&
        row.key === `${row.table}:${row.id}` &&
        typeof row.name === 'string' &&
        typeof row.deletedAt === 'string' &&
        isObj(row.row) &&
        row.row.id === row.id
        ? []
        : [t('not a valid recently deleted item')];
    case 'accountLinks':
      return LINK_TABLES.includes(row.table as string) &&
        (row.remoteId === undefined || typeof row.remoteId === 'string') &&
        (row.revision === undefined || Number.isSafeInteger(row.revision)) &&
        (row.syncedHash === undefined || typeof row.syncedHash === 'string') &&
        (row.deviceOnly === undefined || typeof row.deviceOnly === 'boolean')
        ? []
        : [t('not a valid account link')];
  }
}

/** The tables an account link can name (`LocalTable`, ADR-128). */
const LINK_TABLES: readonly string[] = ['designs', 'templates', 'images'];

/** The copy number of a file "Keep files" set aside (`X.kept.json` = 1, `X.kept-2.json` = 2 …); 0 for every other file. */
const keptCopy = (path: string): number => {
  const m = /\.kept(?:-(\d+))?\.json$/.exec(path);
  return m ? Number(m[1] ?? 1) : 0;
};

/** What a restore stores: whole documents for designs, projects and templates, stored rows for the rest. */
type RestoreAction =
  | { table: 'designs'; design: Design }
  | { table: 'projects'; project: Project }
  | { table: 'templates'; template: LocalTemplate }
  | { table: RowTable; row: Record<string, unknown>; path: string };

export interface RestorePlan {
  actions: RestoreAction[];
  /** Files that were not restored, with the reason, by path. */
  skipped: { path: string; reason: string }[];
  /** Items already saved exactly as in the backup. */
  identical: number;
}

interface Existing {
  designs: Design[];
  projects: Project[];
  templates: LocalTemplate[];
  /** Keys already stored in every other table. */
  keys: Partial<Record<BackupTable, Set<string>>>;
  /** Every id stored for designs, projects and templates, unreadable rows included (never overwritten, ADR-012). */
  ids?: Partial<Record<'designs' | 'projects' | 'templates', Set<string>>>;
  /** The phone keeps a Recently deleted row with a broken document for its own next backup, without showing it. */
  keepBrokenDeleted?: boolean;
}

/** An item's content without its id and save time: a restored copy of it counts as the same item. */
const print = (doc: unknown): string => {
  if (!isObj(doc)) return JSON.stringify(doc);
  return JSON.stringify({ ...doc, id: undefined, updatedAt: undefined });
};

/**
 * Restore never deletes or overwrites a saved row (ADR-012). An item identical to a saved one is skipped; every
 * other design, project or template is restored as a copy (G-244) that keeps its id while nothing on the device (or
 * earlier in the same restore) uses it, so kept versions and template links find it again (G-282), and gets a new
 * id otherwise (ADR-011). Other rows (pictures, 3D models, prices …) are added only when their key is free, so
 * designs still find their pictures, and only when they have their table's shape (G-542). Invalid files are listed
 * by name, never thrown. An account link (ADR-311) is restored only when the item it names was restored by this same
 * restore under its own id: a link to an item that is not here, or to another item under the same id, would make the
 * next sync move the account's record to its Trash or overwrite it. A copy set aside by "Keep files" (`X.kept.json`)
 * loses to the current file, whatever the order the files are read in (N573).
 */
export function planRestore(files: BackupFile[], existing: Existing): RestorePlan {
  const plan: RestorePlan = { actions: [], skipped: [], identical: 0 };
  const seen = {
    designs: new Set(existing.designs.map(print)),
    projects: new Set(existing.projects.map(print)),
    templates: new Set(existing.templates.map(print)),
  };
  const taken = {
    designs: new Set([...existing.designs.map((d) => d.id), ...(existing.ids?.designs ?? [])]),
    projects: new Set([...existing.projects.map((d) => d.id), ...(existing.ids?.projects ?? [])]),
    templates: new Set([
      ...existing.templates.map((d) => d.id),
      ...(existing.ids?.templates ?? []),
    ]),
  };
  const keys = new Map<string, Set<string>>(
    Object.entries(existing.keys).map(([t, s]) => [t, new Set(s)]),
  );
  /** Items this restore brings back under their own id, by table (`designs:<id>`): what an account link may name. */
  const restoredHere = new Set<string>();
  const links: { row: Record<string, unknown>; path: string; key: string }[] = [];
  // A folder is read in any order: the files a backup writes come first, so one set aside by "Keep files" never takes
  // the key or the id of the current one (N573); of those set aside, the latest copy comes first.
  const rank = (f: BackupFile) => {
    const n = keptCopy(f.path);
    return n ? 1 / n : 0;
  };
  for (const f of [...files].sort((a, b) => rank(a) - rank(b))) {
    const table = BACKUP_TABLES.find(([t]) => f.path.startsWith(`${t}/`))?.[0];
    if (!table || !f.path.endsWith('.json')) {
      plan.skipped.push({ path: f.path, reason: t('not part of a backup') });
      continue;
    }
    let value: unknown;
    try {
      value = repairTwoFaced(decodeRow(f.text));
    } catch {
      plan.skipped.push({ path: f.path, reason: t('not readable as JSON') });
      continue;
    }
    if (table === 'designs' || table === 'projects' || table === 'templates') {
      // A piece template is written as its stored row (`rowText`), so the template is inside it; every backup made so
      // far has that shape.
      if (table === 'templates' && isObj(value) && isObj(value.template)) value = value.template;
      // The same size limits as an import, checked before the validators walk the document.
      const tooLarge = sizeProblem(value);
      if (tooLarge) {
        plan.skipped.push({ path: f.path, reason: tooLarge });
        continue;
      }
      const errs =
        table === 'designs'
          ? validateDesign(value)
          : table === 'projects'
            ? validateProject(value)
            : templateProblemTexts(validateLocalTemplate(value));
      if (errs.length) {
        plan.skipped.push({ path: f.path, reason: errs.slice(0, 2).join('; ') });
        continue;
      }
      const doc = value as { id: string };
      if (seen[table].has(print(doc))) {
        plan.identical++;
        continue;
      }
      seen[table].add(print(doc));
      const copy = { ...doc, id: taken[table].has(doc.id) ? newId() : doc.id };
      taken[table].add(copy.id);
      if (copy.id === doc.id) restoredHere.add(`${table}:${doc.id}`);
      if (table === 'designs') plan.actions.push({ table, design: copy as Design });
      else if (table === 'projects') plan.actions.push({ table, project: copy as Project });
      else plan.actions.push({ table, template: copy as LocalTemplate });
      continue;
    }
    const rk = rowKey(table, value);
    if (!isObj(value) || rk === undefined) {
      const key = keyOf(table);
      plan.skipped.push({
        path: f.path,
        reason: t('no {key}', { key: typeof key === 'string' ? key : key.join(', ') }),
      });
      continue;
    }
    let errs = rowProblems(table, value);
    if (!errs.length && table === 'recentlyDeleted' && !existing.keepBrokenDeleted)
      errs = deletedDocProblems(value);
    if (errs.length) {
      plan.skipped.push({ path: f.path, reason: errs.slice(0, 2).join('; ') });
      continue;
    }
    if (table === 'accountLinks') {
      links.push({ row: value, path: f.path, key: rk });
      continue;
    }
    const set = keys.get(table) ?? new Set<string>();
    keys.set(table, set);
    if (set.has(rk)) {
      plan.identical++;
      continue;
    }
    set.add(rk);
    if (table === 'images') restoredHere.add(`images:${rk}`);
    plan.actions.push({ table, row: value, path: f.path });
  }
  // Account links last, once every item of the restore is known (ADR-311).
  const linkKeys = keys.get('accountLinks') ?? new Set<string>();
  for (const l of links) {
    if (linkKeys.has(l.key)) {
      plan.identical++;
      continue;
    }
    if (!restoredHere.has(`${l.row.table as string}:${l.row.localId as string}`)) {
      plan.skipped.push({
        path: l.path,
        reason: t('links an item this restore did not bring back'),
      });
      continue;
    }
    linkKeys.add(l.key);
    plan.actions.push({ table: 'accountLinks', row: l.row, path: l.path });
  }
  return plan;
}

/** "Last backup: 28 Oct 2026, 14:05 — 23 items", or the failure. */
export interface BackupStatus {
  at: string;
  items: number;
  error?: string;
  /** The backup was made, but something beside it failed. */
  warning?: string;
}
