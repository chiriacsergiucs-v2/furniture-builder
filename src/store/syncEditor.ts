/**
 * The open editor as account sync sees it (audit 2026-12-24, P1-06): a pull reaches the open piece, and never lands
 * over edits its stored row does not have yet.
 */
import { contentHash, type LocalTable } from '../core/sync';
import type { Design } from '../core/types';
import type { EditorHooks } from '../online/client';
import { flushAutosave, hasUnsaved } from './autosave';
import { useDesign } from './designStore';
import { useTemplates } from './templatesStore';

/** The open library piece of this id, or the one a template edit returns to. */
function openPiece(id: string): Design | undefined {
  const s = useDesign.getState();
  if (s.templateEdit)
    return s.templateEdit.returnTo.id === id ? s.templateEdit.returnTo : undefined;
  return !s.project && s.design.id === id ? s.design : undefined;
}

function unsaved(table: LocalTable, id: string, rowHash: string): boolean {
  const s = useDesign.getState();
  if (table === 'templates') return s.templateEdit?.template.id === id;
  if (table !== 'designs') return false;
  if (hasUnsaved(id)) return true;
  const open = openPiece(id);
  if (!open) return false;
  // A template edit holds the piece it returns to: the pull waits until it is on screen again.
  if (s.templateEdit) return true;
  // Opened from storage and untouched: nothing of the user's to lose, whatever an upgrade changed on reading.
  if (s.pristine) return false;
  return contentHash(open) !== rowHash;
}

export const editorHooks: EditorHooks = {
  flush: flushAutosave,
  unsaved,
  pulled(table, id, body, rowHash) {
    if (unsaved(table, id, rowHash)) return false;
    if (table === 'templates') void useTemplates.getState().refresh();
    else if (table === 'designs' && openPiece(id))
      useDesign.getState().load(body as Design, { fromStorage: true });
    return true;
  },
};
