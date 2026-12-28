import { repairTwoFaced } from '@furniture-builder/core/twoFaced';
import { newId, validateDesign } from '@furniture-builder/core/design';
import { sizeProblem } from '@furniture-builder/core/sizeBudget';
import { t } from '@furniture-builder/i18n';
import type { Design } from '@furniture-builder/core/types';
import { validateProject, type Project } from '@furniture-builder/core/project';
import { saveDesign, saveProject, saveProjectTemplate } from '../../store/libraryStore';
import { readProjectTemplateFile } from '../../persist/projectTemplateFile';
import { takePictures } from '../../persist/images';
import { takeModels } from '../../persist/models';
import { useDesign } from '../../store/designStore';
import { confirmLeaveTemplate } from '../leaveTemplate';

/** The largest design, project or template file the importer reads. */
export const MAX_IMPORT_BYTES = 20_000_000;

export interface ImportResult {
  /** A design or project was saved as a new copy and is now open in the editor. */
  opened: boolean;
  /** The user stayed in the template being edited: nothing was saved or opened. */
  stayed?: true;
  /** What to tell the user; absent when the file opened cleanly. */
  message?: { ok: boolean; text: string };
}

/**
 * Import a design, project or project-template file chosen on this device (ADR-011, ADR-048, ADR-060). The file is
 * validated before anything is stored; designs and projects get new ids and open in the editor; a project template
 * is stored as a template. One importer for every place that offers "Import a file" (ADR-078).
 */
export async function importFile(f: File): Promise<ImportResult> {
  // Refuse an oversized file before reading it into memory (security scan M-2).
  if (f.size > MAX_IMPORT_BYTES)
    return {
      opened: false,
      message: { ok: false, text: t('That file is too large to import (over 20 MB).') },
    };
  let parsed: unknown;
  try {
    parsed = JSON.parse(await f.text());
  } catch {
    return {
      opened: false,
      message: { ok: false, text: t('That file could not be read as JSON.') },
    };
  }
  return importDocument(parsed, f.name);
}

/**
 * Import a parsed document — a file's contents or a design code's (ADR-124): validated before anything is stored,
 * saved under a new id and opened.
 */
export async function importDocument(input: unknown, name?: string): Promise<ImportResult> {
  try {
    // A file saved while a piece could be both Open both sides and hung still opens (N570).
    const parsed = repairTwoFaced(input);
    const tooLarge = sizeProblem(parsed, name);
    if (tooLarge) return { opened: false, message: { ok: false, text: tooLarge } };
    if (
      parsed &&
      typeof parsed === 'object' &&
      (parsed as { kind?: unknown }).kind === 'project-template'
    ) {
      const r = await readProjectTemplateFile(parsed);
      if (!r.ok) return { opened: false, message: { ok: false, text: r.error } };
      try {
        await saveProjectTemplate(r.template);
      } catch {
        return {
          opened: false,
          message: {
            ok: false,
            text: t('The project template could not be saved on this device.'),
          },
        };
      }
      return {
        opened: false,
        message: {
          ok: true,
          text: `${t('Project template “{name}” imported. Use it from Projects → Create from a project template.', { name: r.template.name })}${r.problems.length ? ` ${r.problems.slice(0, 3).join(' ')}` : ''}`,
        },
      };
    }
    const isProject = !!parsed && typeof parsed === 'object' && 'items' in parsed;
    const errs = isProject ? validateProject(parsed) : validateDesign(parsed);
    if (errs.length)
      return {
        opened: false,
        message: {
          ok: false,
          text: isProject
            ? t(
                'That file is not a valid project: it is damaged or was made by a newer version of the app. Update the app or save the file again, then import it. Details: {errors}.',
                {
                  errors: errs.slice(0, 3).join('; '),
                },
              )
            : t(
                'That file is not a valid design: it is damaged or was made by a newer version of the app. Update the app or save the file again, then import it. Details: {errors}.',
                {
                  errors: errs.slice(0, 3).join('; '),
                },
              ),
        },
      };
    if (!(await confirmLeaveTemplate())) return { opened: false, stayed: true };
    // Pictures carried in the file go to this device (ADR-048); a bad one is reported, the file still opens.
    const pics = await takePictures(parsed);
    // 3D models carried in a project file (ADR-076) are stored again under new ids; a bad one is reported.
    const { data, problems: modelProblems } = await takeModels(pics.data);
    const problems = [...pics.problems, ...modelProblems];
    const now = new Date().toISOString();
    if (isProject) {
      const p = { ...(data as Project), id: newId(), updatedAt: now };
      await saveProject(p);
      useDesign.getState().openProject(p);
    } else {
      const copy = { ...(data as Design), id: newId(), updatedAt: now };
      await saveDesign(copy);
      useDesign.getState().load(copy);
    }
    return problems.length
      ? {
          opened: true,
          message: {
            ok: false,
            text: t('Opened, but {problems}', { problems: problems.slice(0, 3).join(' ') }),
          },
        }
      : { opened: true };
  } catch {
    return {
      opened: false,
      message: { ok: false, text: t('That file could not be saved on this device.') },
    };
  }
}
