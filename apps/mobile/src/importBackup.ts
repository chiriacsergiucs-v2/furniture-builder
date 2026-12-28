// ADR-326: what a web backup .zip (ADR-133) brings to the phone. Every rule is the web restore's own (`planRestore`);
// only single pieces are taken, as the phone app holds nothing else yet. Pure: nothing is written here.
import {
  BACKUP_TABLES,
  decodeRow,
  planRestore,
  type BackupFile,
  type BackupTable,
} from '@furniture-builder/core/backup';
import { newId, validateDesign } from '@furniture-builder/core/design';
import { isObj } from '@furniture-builder/core/guards';
import { repairTwoFaced } from '@furniture-builder/core/twoFaced';
import type { Design } from '@furniture-builder/core/types';
import { unzipStore } from '@furniture-builder/core/zip';
import { t } from '@furniture-builder/i18n';
import type { StoredRows } from './library';

type DeletedPiece = StoredRows['deleted'][number];

/** The backup files of deleted pieces; deleted projects stay with what is not imported. */
const DELETED_PIECES = 'recentlyDeleted/designs_';

interface ImportPlan {
  /** Valid designs not saved yet, each with a new id. */
  designs: Design[];
  /** Files that could not be imported, with the reason. */
  skipped: { path: string; reason: string }[];
  /** Pieces already saved exactly as in the backup. */
  identical: number;
  /** Recently deleted pieces not on this phone yet, under their own ids: a second import skips them. */
  deleted: DeletedPiece[];
  /** What else the backup holds, which the phone app does not import: how many of each kind. */
  others: { what: string; n: number }[];
}

/** The name of what a backup table holds; designs are what is imported. */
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

function otherKinds(names: string[]): ImportPlan['others'] {
  const counts = new Map<string, number>();
  for (const [table] of BACKUP_TABLES) {
    if (table === 'designs') continue;
    const n = names.filter(
      (x) => x.startsWith(`${table}/`) && !x.startsWith(DELETED_PIECES),
    ).length;
    const what = kindName(table);
    if (n) counts.set(what, (counts.get(what) ?? 0) + n);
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

export function planImport(
  name: string,
  bytes: Uint8Array,
  existing: { designs: Design[]; ids: Set<string> },
): ImportPlan {
  // Only the pieces are read; the other entries are counted by name.
  const zip = unzipStore(bytes, (x) => x.startsWith('designs/') || x.startsWith(DELETED_PIECES));
  const dec = new TextDecoder();
  const own: BackupFile[] = [];
  const undated: ImportPlan['skipped'] = [];
  for (const f of zip.files) {
    const file = { path: f.name, text: dec.decode(f.data) };
    if (badDates(file))
      undated.push({ path: f.name, reason: t('its dates are missing or not text') });
    else own.push(file);
  }
  const plan = planRestore(own, {
    designs: existing.designs,
    projects: [],
    templates: [],
    keys: {},
    ids: { designs: existing.ids },
  });
  const skipped = [...undated, ...plan.skipped];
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
  const deleted: DeletedPiece[] = [];
  const used = new Set(existing.ids);
  for (const a of plan.actions) {
    if (a.table !== 'recentlyDeleted') continue;
    const piece = deletedPiece(a.row);
    if (!piece) skipped.push({ path: a.path, reason: t('not a valid recently deleted item') });
    else if (!used.has(piece.id)) {
      used.add(piece.id);
      deleted.push(piece);
    }
  }
  return {
    designs: plan.actions.flatMap((a) =>
      a.table === 'designs' ? [{ ...a.design, id: newId() }] : [],
    ),
    deleted,
    skipped,
    identical: plan.identical,
    others: otherKinds(zip.names),
  };
}
