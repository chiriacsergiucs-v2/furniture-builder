// ADR-326: what a web backup .zip (ADR-133) brings to the phone. Every rule is the web restore's own (`planRestore`);
// only single pieces are taken, as the phone app holds nothing else yet. Pure: nothing is written here.
import { BACKUP_TABLES, planRestore } from '@furniture-builder/core/backup';
import { newId } from '@furniture-builder/core/design';
import type { Design } from '@furniture-builder/core/types';
import { unzipStore } from '@furniture-builder/core/zip';
import { t } from '@furniture-builder/i18n';

interface ImportPlan {
  /** Valid designs not saved yet, each with a new id. */
  designs: Design[];
  /** Files that could not be imported, with the reason. */
  skipped: { path: string; reason: string }[];
  /** Pieces already saved exactly as in the backup. */
  identical: number;
  /** Projects in the backup, which the phone app does not import. */
  projects: number;
}

export function planImport(
  name: string,
  bytes: Uint8Array,
  existing: { designs: Design[]; ids: Set<string> },
): ImportPlan {
  const zip = unzipStore(bytes);
  const dec = new TextDecoder();
  const own = zip.files
    .filter((f) => f.name.startsWith('designs/'))
    .map((f) => ({ path: f.name, text: dec.decode(f.data) }));
  const plan = planRestore(own, {
    designs: existing.designs,
    projects: [],
    templates: [],
    keys: {},
    ids: { designs: existing.ids },
  });
  const skipped = [...plan.skipped];
  skipped.push(
    ...zip.skipped.map((path) => ({ path, reason: t('compressed; not written by this app') })),
  );
  // A cut download imports what is there, and never looks complete.
  if (zip.damaged)
    skipped.push({
      path: name,
      reason: t('the .zip is cut short or damaged; items after the damage were not restored'),
    });
  const backup = zip.files.some((f) => BACKUP_TABLES.some(([x]) => f.name.startsWith(`${x}/`)));
  if (!backup && !skipped.length) skipped.push({ path: name, reason: t('not part of a backup') });
  return {
    designs: plan.actions.flatMap((a) =>
      a.table === 'designs' ? [{ ...a.design, id: newId() }] : [],
    ),
    skipped,
    identical: plan.identical,
    projects: zip.files.filter((f) => f.name.startsWith('projects/')).length,
  };
}
