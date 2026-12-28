// ADR-326: the review pack (ADR-121) of a saved project: the core's files in one .zip, with the project file carrying
// its pictures and 3D models as the web app's does. No screen code.
import { decodeRow } from '@furniture-builder/core/backup';
import { isObj } from '@furniture-builder/core/guards';
import { pictureHolders, type Project } from '@furniture-builder/core/projectDoc';
import { buildProjectModel } from '@furniture-builder/core/projectModel';
import { reviewPackFiles, reviewPackZip } from '@furniture-builder/core/reviewPack';
import { bytesToBase64, imageIdsOf } from '@furniture-builder/core/surface';
import { getPrintLang, PRINT_DATE_LOCALE, pt } from '@furniture-builder/i18n/print';
import type { Design } from '@furniture-builder/core/types';
import type { BackupItem } from './library';
import { fileName, type OutputData } from './outputData';

/**
 * The stored rows of `table` among `ids`. Throws when one cannot be read: a file is never silently short. `all`: throws
 * too when one is not on this phone.
 */
function stored(
  items: BackupItem[],
  table: 'images' | 'models',
  ids: Set<string>,
  all: boolean,
): (Record<string, unknown> & { id: string; bytes: ArrayBuffer })[] {
  const found = items.filter((x) => x.table === table && ids.has(x.key));
  if (all && found.length < ids.size) throw new Error('missing row');
  return found.map((x) => {
    const row: unknown = decodeRow(x.text);
    if (!isObj(row) || !(row.bytes instanceof ArrayBuffer)) throw new Error('unreadable row');
    return { ...row, id: x.key, bytes: row.bytes };
  });
}

/** The pictures among `ids` as a design or project file carries them (ADR-048). */
const pictureFiles = (items: BackupItem[], ids: Set<string>, all: boolean) =>
  stored(items, 'images', ids, all).map((r) => ({
    id: r.id,
    name: r.name,
    type: r.type,
    width: r.width,
    height: r.height,
    data: bytesToBase64(r.bytes),
  }));

/** The stored board pictures as data URLs, for a drawing that carries them; a missing or unreadable one is left out. */
export function pictureUrls(items: BackupItem[], ids: Set<string>): Map<string, string> {
  const urls = new Map<string, string>();
  for (const id of ids) {
    try {
      const [p] = pictureFiles(items, new Set([id]), false);
      if (p && typeof p.type === 'string' && /^image\/(jpeg|png|webp)$/.test(p.type))
        urls.set(id, `data:${p.type};base64,${p.data}`);
    } catch {
      // Drawn in the board's plain colour.
    }
  }
  return urls;
}

/** The design file as the web app saves it: a picture not on this phone is left out. */
export function designJson(design: Design, items: BackupItem[]): string {
  const pictures = pictureFiles(items, imageIdsOf([design]), false);
  return JSON.stringify({ ...design, ...(pictures.length ? { pictures } : {}) }, null, 2);
}

/** The project file as the web app saves it. `all`: a picture or model not on this phone is an error. */
export function projectJson(project: Project, items: BackupItem[], all = false): string {
  const pictures = pictureFiles(items, imageIdsOf(pictureHolders(project)), all);
  const used = new Set((project.models ?? []).map((m) => m.modelId));
  const models3d = stored(items, 'models', used, all).map((r) => ({
    id: r.id,
    name: r.name,
    format: r.format,
    size: r.size,
    data: bytesToBase64(r.bytes),
    ...(r.thumb instanceof ArrayBuffer ? { thumb: bytesToBase64(r.thumb) } : {}),
  }));
  return JSON.stringify(
    {
      ...project,
      ...(pictures.length ? { pictures } : {}),
      ...(models3d.length ? { models3d } : {}),
    },
    null,
    2,
  );
}

/** The .zip and its file name. Null for a single piece, or a project with errors: nothing is exported (ADR-008). */
export function projectPack(
  data: OutputData,
  items: BackupItem[],
  now = new Date(),
  bought?: ReadonlySet<string>,
): { name: string; bytes: Uint8Array } | null {
  const { project } = data;
  if (!project || data.blocked) return null;
  const base = fileName(project.name);
  const files = reviewPackFiles(
    project,
    buildProjectModel(project),
    projectJson(project, items, true),
    base,
    now.toLocaleDateString(PRINT_DATE_LOCALE[getPrintLang()]),
    bought,
  );
  return { name: `${base}-${pt('de-verificat')}.zip`, bytes: reviewPackZip(files, now) };
}
