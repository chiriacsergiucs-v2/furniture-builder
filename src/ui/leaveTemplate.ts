import { t } from '@furniture-builder/i18n';
import { useDesign } from '../store/designStore';
import { cancelTemplateEdit } from '../store/templatesStore';
import { askConfirm } from './Confirm';

/**
 * Asked before anything opens another piece or project while a template is being edited (audit A-UI-1): true when
 * nothing is being edited, or once the user chose to leave and the edit was cancelled; false to stay in the template.
 * Ask before the new document is saved, so staying leaves nothing behind.
 */
export async function confirmLeaveTemplate(): Promise<boolean> {
  if (!useDesign.getState().templateEdit) return true;
  const leave = await askConfirm(
    t('You are editing a template. Leave it and drop the changes not saved to the template?'),
    {
      confirmLabel: t('Leave and drop changes'),
      cancelLabel: t('Stay in the template'),
      danger: true,
      cancelFirst: true,
    },
  );
  if (leave) cancelTemplateEdit();
  return leave;
}

/** Runs `open` at once, or after the question above when a template is being edited. */
export function leavingTemplate(open: () => void): void {
  if (!useDesign.getState().templateEdit) open();
  else void confirmLeaveTemplate().then((ok) => ok && open());
}
