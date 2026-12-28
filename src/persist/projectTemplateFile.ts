/**
 * Project-template files (ADR-060) carry their pictures like design and project files do (ADR-048): export puts
 * every picture the pieces' materials use into the file; import checks the template first, then stores the pictures
 * on this device and returns the template without them. Never throws (ADR-008).
 */
import { newId } from '@furniture-builder/core/design';
import {
  validateProjectTemplate,
  type ProjectTemplate,
} from '@furniture-builder/core/projectTemplate';
import { db } from './db';
import { encodePicture, takePictures, withPictures, type PictureEncoder } from './images';
import { takeModels, withModels } from './models';
import { t } from '@furniture-builder/i18n';

/**
 * The template as a file: the template plus `pictures` and, for its 3D models (ADR-208), `models3d` (when they are
 * on this device).
 */
export const projectTemplateFile = async (t: ProjectTemplate) =>
  withPictures(await withModels(t), [
    ...t.items.map((i) => i.design),
    // The project settings' boards (ADR-323).
    { materials: [t.settings?.body, t.settings?.front, t.settings?.back].filter((m) => !!m) },
  ]);

type ProjectTemplateImport =
  { ok: true; template: ProjectTemplate; problems: string[] } | { ok: false; error: string };

/** The problems without the file format's own words: a version mismatch is said once, plainly. */
const plainProblems = (errs: string[]) => [
  ...new Set(
    errs.map((e) =>
      /schema ?version/i.test(e) ? t('it holds something its template version cannot') : e,
    ),
  ),
];

/** A parsed file as a new template (new id) ready to save, or why it cannot be one. */
export async function readProjectTemplateFile(
  parsed: unknown,
  database = db,
  encode: PictureEncoder = encodePicture,
): Promise<ProjectTemplateImport> {
  let errs: string[];
  try {
    errs = validateProjectTemplate(parsed);
  } catch {
    errs = [t('it could not be checked')];
  }
  if (errs.length)
    return {
      ok: false,
      error: t(
        'That file is not a valid project template: {problems}. Update the app, or export the template again.',
        { problems: plainProblems(errs).slice(0, 3).join('; ') },
      ),
    };
  const pics = await takePictures(parsed, database, encode);
  // Model files go to this device under new ids; the template's models point at them (ADR-208).
  const { data, problems: modelProblems } = await takeModels(pics.data, database);
  const problems = [...pics.problems, ...modelProblems];
  return {
    ok: true,
    template: {
      ...(data as ProjectTemplate),
      id: newId(),
      updatedAt: new Date().toISOString(),
    },
    problems,
  };
}
