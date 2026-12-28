// ADR-326: one design, project or project template from a .json file or a code, as the web importer reads it
// (ADR-011, ADR-048, ADR-060, ADR-076). Validated and given a new id before anything is stored; the pictures and 3D
// models it carries become the web app's `images` and `models` rows. Pure: nothing is written here.
import { MAX_STORED_MODELS } from './media';
import { decodeRow, encodeRow } from '@furniture-builder/core/backup';
import { newId, validateDesign } from '@furniture-builder/core/design';
import { isObj } from '@furniture-builder/core/guards';
import { checkGltf } from '@furniture-builder/core/model3d';
import type { Project } from '@furniture-builder/core/projectDoc';
import {
  validateProjectTemplate,
  type ProjectTemplate,
} from '@furniture-builder/core/projectTemplate';
import { validateProject } from '@furniture-builder/core/projectValidate';
import { sizeProblem } from '@furniture-builder/core/sizeBudget';
import {
  base64ToBytes,
  MAX_FILE_PICTURES,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_PIXELS,
  pictureFileProblems,
  pictureHeaderSize,
  sniffPictureType,
  type PictureFile,
} from '@furniture-builder/core/surface';
import { repairTwoFaced } from '@furniture-builder/core/twoFaced';
import type { Design } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import type { BackupItem } from './library';

type Doc =
  | { kind: 'design'; design: Design }
  | { kind: 'project'; project: Project }
  | { kind: 'template'; template: ProjectTemplate };

export type ImportedDoc = Doc & {
  ok: true;
  /** The picture and model rows to store with it. */
  items: BackupItem[];
  problems: string[];
};

export type Imported = ImportedDoc | { ok: false; error: string };

/** What the phone holds already. */
export interface Held {
  imageIds: ReadonlySet<string>;
  /** The stored `models` rows, as text. */
  modelRows: readonly string[];
}

const MAX_FILE_MODELS = 100;

const NOTHING: Held = { imageIds: new Set(), modelRows: [] };

function takePictures(list: unknown, held: Held, at: string) {
  const items: BackupItem[] = [];
  const problems: string[] = [];
  if (!Array.isArray(list))
    return { items, problems: [t('The pictures in the file could not be read.')] };
  if (list.length > MAX_FILE_PICTURES)
    problems.push(
      t('The file holds {n} pictures; {over} over the limit of {max} were skipped.', {
        n: list.length,
        over: list.length - MAX_FILE_PICTURES,
        max: MAX_FILE_PICTURES,
      }),
    );
  const skipped = (why: string) =>
    problems.push(t('A picture was skipped: {problems}.', { problems: why }));
  const seen = new Set(held.imageIds);
  for (const p of list.slice(0, MAX_FILE_PICTURES)) {
    const errs = pictureFileProblems(p);
    if (errs.length) {
      skipped(errs.join(', '));
      continue;
    }
    const f = p as PictureFile;
    if (seen.has(f.id)) continue;
    try {
      const bytes = base64ToBytes(f.data);
      if (bytes.byteLength > MAX_IMAGE_BYTES || sniffPictureType(bytes) !== f.type) {
        skipped(t('picture bytes do not match its type'));
        continue;
      }
      // The phone cannot draw a picture again, so its header is what bounds it.
      const size = pictureHeaderSize(bytes);
      if (!size || size.w * size.h > MAX_IMAGE_PIXELS) {
        problems.push(t('{name} could not be read as a picture.', { name: f.name }));
        continue;
      }
      seen.add(f.id);
      const { id, name, type, width, height } = f;
      items.push({
        table: 'images',
        key: id,
        text: encodeRow({ id, name, type, width, height, bytes, createdAt: at }),
      });
    } catch {
      problems.push(t('{name} could not be saved on this device.', { name: f.name }));
    }
  }
  return { items, problems };
}

const isSize = (s: unknown): s is { w: number; h: number; d: number } =>
  isObj(s) &&
  ['w', 'h', 'd'].every((k) => {
    const v = s[k];
    return typeof v === 'number' && Number.isSafeInteger(v) && v >= 1 && v <= 1e7;
  });

const sameBytes = (a: ArrayBuffer, b: ArrayBuffer) => {
  if (a.byteLength !== b.byteLength) return false;
  const y = new Uint8Array(b);
  return new Uint8Array(a).every((x, i) => x === y[i]);
};

/** A stored model of the same name and bytes, so a second import does not store it twice. */
function sameModel(name: string, bytes: ArrayBuffer, rows: readonly string[]): string | undefined {
  for (const text of rows) {
    try {
      const row = decodeRow(text);
      if (
        isObj(row) &&
        row.name === name &&
        typeof row.id === 'string' &&
        row.bytes instanceof ArrayBuffer &&
        sameBytes(row.bytes, bytes)
      )
        return row.id;
    } catch {
      // An unreadable row matches nothing and is left as it is.
    }
  }
  return undefined;
}

function takeModels(list: unknown, held: Held, at: string) {
  const items: BackupItem[] = [];
  const problems: string[] = [];
  const ids = new Map<string, string>();
  if (!Array.isArray(list))
    return { items, ids, problems: [t('The 3D models in the file could not be read.')] };
  if (list.length > MAX_FILE_MODELS)
    return { items, ids, problems: [t('The 3D models in the file could not be read.')] };
  // The phone's total for stored models holds for carried ones too; their stored size is close to the text's.
  let total = held.modelRows.reduce((n, text) => n + text.length * 0.75, 0);
  for (const f of list as Record<string, unknown>[]) {
    const label = typeof f?.name === 'string' ? f.name.slice(0, 80) : t('a 3D model');
    if (
      !isObj(f) ||
      typeof f.id !== 'string' ||
      typeof f.name !== 'string' ||
      (f.format !== 'glb' && f.format !== 'gltf') ||
      typeof f.data !== 'string' ||
      !isSize(f.size)
    ) {
      problems.push(t('{name} was skipped: it is not a valid 3D model entry.', { name: label }));
      continue;
    }
    try {
      const bytes = base64ToBytes(f.data);
      const check = checkGltf(`${f.name}.${f.format}`, new Uint8Array(bytes));
      if (!check.ok) {
        problems.push(t('{name} was skipped: {problem}', { name: label, problem: check.problem }));
        continue;
      }
      const same = sameModel(check.name, bytes, held.modelRows);
      if (same) {
        ids.set(f.id, same);
        continue;
      }
      total += bytes.byteLength;
      if (total > MAX_STORED_MODELS) {
        problems.push(t('{name} could not be saved on this device.', { name: label }));
        continue;
      }
      let thumb: ArrayBuffer | undefined;
      try {
        thumb = typeof f.thumb === 'string' ? base64ToBytes(f.thumb) : undefined;
      } catch {
        thumb = undefined;
      }
      if (thumb && sniffPictureType(thumb) !== 'image/png') thumb = undefined;
      const id = `mdl-${newId()}${newId()}`;
      items.push({
        table: 'models',
        key: id,
        text: encodeRow({
          id,
          name: check.name,
          format: check.format,
          bytes,
          size: f.size,
          triangles: check.triangles,
          ...(thumb ? { thumb } : {}),
          createdAt: at,
        }),
      });
      ids.set(f.id, id);
    } catch {
      problems.push(t('{name} could not be saved on this device.', { name: label }));
    }
  }
  return { items, ids, problems };
}

/** `data` without the pictures and models it carried, and the rows to store for them. */
function takeCarried(data: Record<string, unknown>, held: Held, at: string) {
  const { pictures, models3d, ...rest } = data;
  const items: BackupItem[] = [];
  const problems: string[] = [];
  if (pictures !== undefined) {
    const pics = takePictures(pictures, held, at);
    items.push(...pics.items);
    problems.push(...pics.problems);
  }
  if (models3d !== undefined) {
    const models = takeModels(models3d, held, at);
    items.push(...models.items);
    problems.push(...models.problems);
    if (Array.isArray(rest.models))
      rest.models = (rest.models as { modelId: string }[]).map((m) =>
        models.ids.has(m.modelId) ? { ...m, modelId: models.ids.get(m.modelId)! } : m,
      );
  }
  return { data: rest, items, problems };
}

const invalid = (errors: string[], isProject: boolean): Imported => {
  const vars = { errors: errors.slice(0, 3).join('; ') };
  return {
    ok: false,
    error: isProject
      ? t(
          'That file is not a valid project: it is damaged or was made by a newer version of the app. Update the app or save the file again, then import it. Details: {errors}.',
          vars,
        )
      : t(
          'That file is not a valid design: it is damaged or was made by a newer version of the app. Update the app or save the file again, then import it. Details: {errors}.',
          vars,
        ),
  };
};

/** A parsed file or code as a new copy, or why it cannot be one. Never throws. */
export function readDocument(
  input: unknown,
  held: Held = NOTHING,
  name?: string,
  now = new Date(),
): Imported {
  try {
    const parsed = repairTwoFaced(input);
    const tooLarge = sizeProblem(parsed, name);
    if (tooLarge) return { ok: false, error: tooLarge };
    const at = now.toISOString();
    const isTemplate = isObj(parsed) && parsed.kind === 'project-template';
    const isProject = !isTemplate && isObj(parsed) && 'items' in parsed;
    if (isTemplate) {
      const errors = validateProjectTemplate(parsed);
      if (errors.length)
        return {
          ok: false,
          error: t(
            'That file is not a valid project template: {problems}. Update the app, or export the template again.',
            { problems: errors.slice(0, 3).join('; ') },
          ),
        };
    } else {
      const errors = isProject ? validateProject(parsed) : validateDesign(parsed);
      if (errors.length) return invalid(errors, isProject);
    }
    const { data, items, problems } = takeCarried(parsed as Record<string, unknown>, held, at);
    const fresh = { ...data, id: newId(), updatedAt: at };
    const done = { ok: true as const, items, problems };
    if (isTemplate)
      return { ...done, kind: 'template', template: fresh as unknown as ProjectTemplate };
    // The library sorts and stores by the dates, so both are text.
    const doc = {
      ...fresh,
      createdAt: typeof data.createdAt === 'string' ? data.createdAt : at,
    };
    return isProject
      ? { ...done, kind: 'project', project: doc as unknown as Project }
      : { ...done, kind: 'design', design: doc as unknown as Design };
  } catch {
    return { ok: false, error: t('That file could not be saved on this device.') };
  }
}

/** A .json file's text. */
export function readDocumentFile(text: string, held: Held, name: string): Imported {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: t('That file could not be read as JSON.') };
  }
  return readDocument(parsed, held, name);
}

interface Store {
  stored(): { keys: { images?: ReadonlySet<string> } };
  modelRows(): string[];
  add(designs: Design[], deleted: [], items: BackupItem[]): boolean;
}

export function held(store: Store): Held {
  try {
    return { imageIds: store.stored().keys.images ?? new Set(), modelRows: store.modelRows() };
  } catch {
    return NOTHING;
  }
}

/** Stores the document with its pictures and models, all or none. */
export function saveImported(store: Store, read: ImportedDoc): boolean {
  if (read.kind === 'design') return store.add([read.design], [], read.items);
  if (read.kind === 'project')
    return store.add(
      [],
      [],
      [...read.items, { table: 'projects', key: read.project.id, text: encodeRow(read.project) }],
    );
  const { template } = read;
  const { id, name, updatedAt } = template;
  return store.add(
    [],
    [],
    [
      ...read.items,
      { table: 'projectTemplates', key: id, text: encodeRow({ id, name, updatedAt, template }) },
    ],
  );
}
