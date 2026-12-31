// ADR-326: what a web backup .zip (ADR-133) brings to the phone. Every rule is the web restore's own (`planRestore`).
// Account links stay out: they belong to the signed-in web device, as do the device settings `planRestore` refuses.
// Pure: nothing is written here.
import {
  BACKUP_TABLES,
  decodeRow,
  encodeRow,
  planRestore,
  rowKey,
  type BackupFile,
  type BackupTable,
  type RestorePlan,
} from '@furniture-builder/core/backup';
import type { LocalTemplate } from '@furniture-builder/core/catalog/local';
import { newId, validateDesign } from '@furniture-builder/core/design';
import { isObj } from '@furniture-builder/core/guards';
import type { Project } from '@furniture-builder/core/projectDoc';
import { validateProject } from '@furniture-builder/core/projectValidate';
import { repairTwoFaced } from '@furniture-builder/core/twoFaced';
import type { Design } from '@furniture-builder/core/types';
import { unzipStore } from '@furniture-builder/core/zip';
import { t } from '@furniture-builder/i18n';
import type { BackupItem, StoredRows } from './library';

/**
 * What a phone imports besides pieces, in bytes of the backup's files: all of it is held in memory at once, and
 * running out of memory there ends the app.
 */
export const MAX_OTHER_BYTES = 100_000_000;

type DeletedPiece = StoredRows['deleted'][number];
type DeletedProject = NonNullable<StoredRows['deletedProjects']>[number];

interface ImportPlan {
  /** Valid designs not saved yet, each with a new id. */
  designs: Design[];
  /** Files that could not be imported, with the reason. */
  skipped: { path: string; reason: string }[];
  /** Pieces already saved exactly as in the backup. */
  identical: number;
  /** Recently deleted pieces not on this phone yet, under their own ids: a second import skips them. */
  deleted: DeletedPiece[];
  /** Recently deleted projects not on this phone yet. */
  deletedProjects: DeletedProject[];
  /** Everything else to keep, each under a key that is free. */
  items: BackupItem[];
  /** How many of each kind are in `items`. */
  kept: { what: string; n: number }[];
  /** What the backup holds that is not imported: how many of each kind. */
  others: { what: string; n: number }[];
}

/** What the phone holds already; what is left out counts as nothing saved. */
interface Existing {
  designs: Design[];
  ids: Set<string>;
  projects?: Project[];
  templates?: LocalTemplate[];
  /** Keys in use by table, unreadable rows included. */
  keys?: Partial<Record<BackupTable, Set<string>>>;
}

/** The name of what a backup table holds; designs are reported as pieces. */
function kindName(table: Exclude<BackupTable, 'designs'>): string {
  switch (table) {
    case 'projects':
      return t('Projects');
    case 'templates':
      return t('Piece templates');
    case 'projectTemplates':
      return t('Project templates');
    case 'projectVersions':
      return t('Kept versions');
    case 'images':
      return t('Pictures');
    case 'models':
      return t('3D models');
    case 'decors':
      return t('Decors');
    case 'prices':
      return t('Prices');
    case 'settings':
      return t('Settings');
    case 'bands':
      return t('Edge bands');
    case 'recentlyDeleted':
      return t('Recently deleted items');
    case 'accountLinks':
      return t('Account links');
    case 'gapMarks':
    case 'researchMarks':
    case 'researchDocs':
      return t('Other app data');
  }
}

function countKinds(tables: Exclude<BackupTable, 'designs'>[]): ImportPlan['kept'] {
  const counts = new Map<string, number>();
  for (const table of tables) {
    const what = kindName(table);
    counts.set(what, (counts.get(what) ?? 0) + 1);
  }
  return [...counts].map(([what, n]) => ({ what, n }));
}

/** A restorable deleted row as the phone keeps it, when its piece is valid. */
function deletedPiece(row: Record<string, unknown>): DeletedPiece | undefined {
  const { id, name, deletedAt } = row;
  const inner = row.row;
  if (row.table !== 'designs' || !isObj(inner)) return undefined;
  const doc = repairTwoFaced(inner.design);
  // The row and its piece must name one id, or Restore would give a piece that cannot be deleted.
  if (
    !isObj(doc) ||
    validateDesign(doc).length ||
    doc.id !== id ||
    typeof doc.createdAt !== 'string' ||
    typeof doc.updatedAt !== 'string'
  )
    return undefined;
  return {
    id: id as string,
    name: name as string,
    deletedAt: deletedAt as string,
    updated: doc.updatedAt,
    doc: JSON.stringify(doc),
  };
}

/** A restorable deleted project row as the phone keeps it, when its project is valid. */
function deletedProject(row: Record<string, unknown>): DeletedProject | undefined {
  const { id, name, deletedAt } = row;
  const inner = row.row;
  if (row.table !== 'projects' || !isObj(inner)) return undefined;
  const doc = inner.project;
  if (!isObj(doc) || validateProject(doc).length || doc.id !== id) return undefined;
  return {
    id: id as string,
    name: name as string,
    deletedAt: deletedAt as string,
    doc: encodeRow(doc),
  };
}

/** A valid design whose dates are not both text: the library sorts and stores by them. */
function badDates(file: BackupFile): boolean {
  try {
    const doc = repairTwoFaced(decodeRow(file.text));
    return (
      isObj(doc) &&
      validateDesign(doc).length === 0 &&
      (typeof doc.createdAt !== 'string' || typeof doc.updatedAt !== 'string')
    );
  } catch {
    return false;
  }
}

/** An action of the web restore as the row to keep; `texts`: each file's text by path. */
function item(
  a: Exclude<RestorePlan['actions'][number], { table: 'designs' }>,
  texts: Map<string, string>,
): BackupItem | undefined {
  // Projects and templates are written as the web restore would store them, under the id it gave them.
  if (a.table === 'projects')
    return { table: a.table, key: a.project.id, text: encodeRow(a.project) };
  if (a.table === 'templates') {
    const { id, updatedAt } = a.template;
    return { table: a.table, key: id, text: encodeRow({ id, updatedAt, template: a.template }) };
  }
  // Account links are not given to `planRestore`.
  if (a.table === 'accountLinks') return undefined;
  return { table: a.table, key: rowKey(a.table, a.row)!, text: texts.get(a.path)! };
}

export function planImport(
  name: string,
  bytes: Uint8Array,
  existing: Existing,
  maxOtherBytes = MAX_OTHER_BYTES,
): ImportPlan {
  const zip = unzipStore(bytes);
  const dec = new TextDecoder();
  const own: BackupFile[] = [];
  const texts = new Map<string, string>();
  const refused: ImportPlan['skipped'] = [];
  const seen = new Set<string>();
  let room = maxOtherBytes;
  let links = 0;
  for (const f of zip.files) {
    if (f.name.startsWith('accountLinks/')) {
      links++;
      continue;
    }
    // A second file of one name would be stored under the first one's check.
    if (seen.has(f.name)) {
      refused.push({ path: f.name, reason: t('the .zip holds it twice; only the first is read') });
      continue;
    }
    seen.add(f.name);
    if (!f.name.startsWith('designs/')) {
      if (f.data.length > room) {
        refused.push({ path: f.name, reason: t('too large to import on a phone') });
        continue;
      }
      room -= f.data.length;
    }
    const file = { path: f.name, text: dec.decode(f.data) };
    if (f.name.startsWith('designs/') && badDates(file))
      refused.push({ path: f.name, reason: t('its dates are missing or not text') });
    else {
      own.push(file);
      texts.set(file.path, file.text);
    }
  }
  const { projects = [], templates = [], keys = {} } = existing;
  const plan = planRestore(own, {
    designs: existing.designs,
    projects,
    templates,
    keys,
    ids: { designs: existing.ids, projects: keys.projects, templates: keys.templates },
    keepBrokenDeleted: true,
  });
  const skipped = [...refused, ...plan.skipped];
  skipped.push(
    ...zip.skipped.map((path) => ({ path, reason: t('compressed; not written by this app') })),
    ...zip.corrupt.map((path) => ({ path, reason: t('damaged in the .zip (wrong checksum)') })),
  );
  // A cut download imports what is there, and never looks complete.
  if (zip.damaged)
    skipped.push({
      path: name,
      reason: t('the .zip is cut short or damaged; items after the damage were not restored'),
    });
  const backup = zip.names.some((n) => BACKUP_TABLES.some(([x]) => n.startsWith(`${x}/`)));
  if (!backup && !skipped.length) skipped.push({ path: name, reason: t('not part of a backup') });
  const designs: Design[] = [];
  const deleted: DeletedPiece[] = [];
  const items: BackupItem[] = [];
  const deletedProjects: DeletedProject[] = [];
  const usedProjects = new Set(keys.projects);
  for (const a of plan.actions) if (a.table === 'projects') usedProjects.add(a.project.id);
  const used = new Set(existing.ids);
  for (const a of plan.actions) {
    if (a.table === 'designs') {
      designs.push({ ...a.design, id: newId() });
      continue;
    }
    if (a.table === 'recentlyDeleted' && a.row.table === 'designs') {
      const piece = deletedPiece(a.row);
      if (piece && !used.has(piece.id)) {
        used.add(piece.id);
        deleted.push(piece);
        continue;
      }
      // Not shown here, but kept, so the next backup still holds it.
      if (!piece)
        skipped.push({
          path: a.path,
          reason: t('not a valid recently deleted item; it is only kept for this phone’s backup'),
        });
    }
    if (a.table === 'recentlyDeleted' && a.row.table === 'projects') {
      const project = deletedProject(a.row);
      if (project && !usedProjects.has(project.id)) {
        usedProjects.add(project.id);
        deletedProjects.push(project);
        continue;
      }
    }
    const kept = item(a, texts);
    if (kept) items.push(kept);
  }
  return {
    designs,
    deleted,
    deletedProjects,
    items,
    kept: countKinds(items.map((x) => x.table)),
    skipped,
    identical: plan.identical,
    others: countKinds(Array<'accountLinks'>(links).fill('accountLinks')),
  };
}
