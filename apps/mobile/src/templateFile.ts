// ADR-326: the templates file of the web app's Catalog (ADR-034): export, and import with the same choices when a
// template is already here (ADR-203, ADR-262). No screen code, so the root tests can cover it.
import { catalogFamilies } from '@furniture-builder/core/catalog';
import { validateLocalTemplate, type LocalTemplate } from '@furniture-builder/core/catalog/local';
import { newId } from '@furniture-builder/core/design';
import { isObj } from '@furniture-builder/core/guards';
import { sizeProblem } from '@furniture-builder/core/sizeBudget';
import { repairTwoFaced } from '@furniture-builder/core/twoFaced';
import { t, tr } from '@furniture-builder/i18n';

export const TEMPLATE_FILE = 'mobila-templates.json';

export const templateFileText = (templates: LocalTemplate[]) =>
  JSON.stringify({ kind: 'mobila-templates', templates }, null, 2);

/** The valid templates of a file and how many are not; or why the whole file is refused. */
export function readTemplateFile(
  name: string,
  text: string,
): { error: string } | { templates: LocalTemplate[]; bad: number } {
  const unreadable = { error: t('That file could not be read as a templates file.') };
  try {
    const data: unknown = JSON.parse(text);
    if (!isObj(data) || !Array.isArray(data.templates)) return unreadable;
    // Too large a file is refused whole, before anything is stored.
    const tooLarge = sizeProblem(data, name);
    if (tooLarge) return { error: tooLarge };
    const templates: LocalTemplate[] = [];
    let bad = 0;
    for (const entry of data.templates) {
      const raw = repairTwoFaced(entry);
      if (validateLocalTemplate(raw).length) bad++;
      else templates.push(raw as LocalTemplate);
    }
    return { templates, bad };
  } catch {
    return unreadable;
  }
}

export interface Question {
  message: string;
  use: string;
  keep: string;
}

export interface TemplateStore {
  /** The readable templates saved now. */
  templates: () => LocalTemplate[];
  /** Every id a template row holds, unreadable rows too. */
  usedIds: () => Set<string>;
  save: (template: LocalTemplate) => boolean;
  remove: (id: string) => boolean;
}

/**
 * Adds each template; one that would replace something is asked about, and only `use` replaces it. `ask` resolves true
 * for the imported one.
 */
export async function importTemplates(
  list: LocalTemplate[],
  store: TemplateStore,
  ask: (q: Question) => Promise<boolean>,
): Promise<{ ok: number; kept: number; failed: number }> {
  let ok = 0,
    kept = 0,
    failed = 0;
  const use = t('Use the imported one');
  // Read once: re-reading after every save freezes the phone on a large file.
  let locals = store.templates();
  const taken = store.usedIds();
  for (const tpl of list) {
    const edited = tpl.shadows ? locals.filter((l) => l.shadows === tpl.shadows) : [];
    if (edited.length) {
      const message = t(
        '“{name}” is already edited on this device. Keep yours or use the imported one?',
        { name: tr(tpl.family.name) },
      );
      if (!(await ask({ message, use, keep: t('Keep mine') }))) {
        kept++;
        continue;
      }
    }
    const shipped = tpl.shadows ? catalogFamilies.find((f) => f.id === tpl.shadows) : undefined;
    if (shipped && !edited.length) {
      const message = t(
        '“{name}” in the file replaces the built-in template. Use it or keep the built-in one?',
        { name: tr(shipped.name) },
      );
      if (!(await ask({ message, use, keep: t('Keep the built-in one') }))) {
        kept++;
        continue;
      }
    }
    // The file's id may be a saved template here: different content is asked about. A row the app cannot read is
    // never replaced (ADR-012): the import gets a new id.
    let id = tpl.id;
    if (!edited.some((l) => l.id === id)) {
      const same = locals.find((l) => l.id === id);
      if (same && JSON.stringify(same) !== JSON.stringify(tpl)) {
        const message = t(
          '“{name}” is already saved on this device. Keep yours or use the imported one?',
          { name: tr(same.family.name) },
        );
        if (!(await ask({ message, use, keep: t('Keep mine') }))) {
          kept++;
          continue;
        }
      } else if (!same && taken.has(id)) id = newId();
    }
    // The device's other edits of the family go only once the imported one is saved (ADR-262).
    if (!store.save({ ...tpl, id })) {
      failed++;
      continue;
    }
    ok++;
    taken.add(id);
    const gone = new Set<string>();
    for (const l of edited) if (l.id !== id && store.remove(l.id)) gone.add(l.id);
    locals = [...locals.filter((l) => l.id !== id && !gone.has(l.id)), { ...tpl, id }];
  }
  return { ok, kept, failed };
}
