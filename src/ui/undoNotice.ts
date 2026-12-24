import { useDesign } from '../store/designStore';
import { type Notice, useUi } from '../store/uiStore';

/** What an edit changes: the open project, or the open piece. */
const edited = () => {
  const st = useDesign.getState();
  return st.project && !st.editingItemId ? st.project : st.design;
};

/**
 * A notice with Undo for the edit just made (A24-024). Undo takes back the last step, so the notice goes away with
 * the next edit: kept longer, its Undo would take back that later edit instead.
 */
export function sayWithUndo(notice: Omit<Notice, 'undo'>): () => void {
  const after = edited();
  const undo = () => {
    if (edited() !== after) return;
    const st = useDesign.getState();
    if (st.project && !st.editingItemId) st.undoProject();
    else st.undo();
  };
  const shown: Notice = { ...notice, undo };
  useUi.getState().setNotice(shown);
  const off = useDesign.subscribe(() => {
    if (useUi.getState().notice !== shown) return off();
    if (edited() === after) return;
    off();
    useUi.getState().setNotice(null);
  });
  return undo;
}
