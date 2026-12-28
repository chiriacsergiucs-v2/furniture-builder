import type { Zoom } from '@furniture-builder/core/drawingZoom';
import { readLocal, writeLocal } from '../persist/localPrefs';
import { flushAutoBackup } from '../persist/backup';
import { flushAutosave } from '../store/autosave';
import { useDesign } from '../store/designStore';
import { useTouchShell } from '../store/touchShell';
import { device } from './first';

/**
 * Where the user was, for when Android stops the app in the background and brings it back (ADR-322). The work itself is
 * in storage; this is only the place, the view and the selection, kept on this device.
 */
interface Place {
  hash: string;
  doc: string;
  view: string;
  zoom: Record<string, Zoom>;
  editing: string | null;
  items: string[];
  /** The space selected in the open piece; undefined (absent) = nothing. */
  space?: string | null;
}
const KEY = 'fb:android-place';

const docId = () => {
  const st = useDesign.getState();
  return st.project ? `p:${st.project.id}` : `d:${st.design.id}`;
};

export function notePlace(): void {
  const st = useDesign.getState();
  const { view, zoom } = useTouchShell.getState();
  const place: Place = {
    hash: location.hash,
    doc: docId(),
    view,
    zoom,
    editing: st.editingItemId,
    items: st.selectedItemIds,
    // In a project the selected space belongs to the piece being edited or looked into, if any.
    space: st.project && !st.editingItemId && !st.drillItemId ? undefined : st.selectedId,
  };
  writeLocal(KEY, JSON.stringify(place));
}

export function readPlace(text: string | null | undefined): Place | null {
  try {
    const p = JSON.parse(text ?? '') as Place | null;
    return p && typeof p.hash === 'string' && typeof p.doc === 'string' && Array.isArray(p.items)
      ? p
      : null;
  } catch {
    return null;
  }
}

function goBackTo(p: Place) {
  const st = useDesign.getState();
  const has = (id: string) => !!useDesign.getState().project?.items.some((i) => i.id === id);
  if (p.editing && has(p.editing)) st.editItem(p.editing);
  else if (p.items.length > 1) st.selectItems(p.items.filter(has));
  else if (p.items.length && has(p.items[0])) st.selectItem(p.items[0]);
  // A space that is gone leaves nothing selected. In a project the model is a piece's only while one is open, so a
  // piece that did not come back never gets another's space.
  const { project, editingItemId, drillItemId, model } = useDesign.getState();
  const open = !project || !!editingItemId || !!drillItemId;
  const ids = model.spaces.map((s) => s.nodeId);
  if (open && (p.space === null || (p.space && ids.includes(p.space))))
    useDesign.getState().select(p.space);
  useTouchShell.setState({ zoom: p.zoom ?? {} });
  if (p.view) useTouchShell.getState().askView(p.view);
}

/** Go back to the noted place once the last work is open again; the user's own first tap ends the wait. */
export function returnToPlace(): void {
  const p = readLocal(KEY, readPlace, null);
  if (!p) return;
  if (/^#(editor|catalog|info|optimizer)$/.test(p.hash)) history.replaceState(null, '', p.hash);
  let off = () => {};
  const end = () => {
    off();
    clearTimeout(timer);
    window.removeEventListener('pointerdown', end, true);
  };
  const timer = setTimeout(end, 10_000);
  window.addEventListener('pointerdown', end, true);
  off = useDesign.subscribe(() => {
    if (docId() !== p.doc) return;
    end();
    // After the store has settled on the reopened document.
    setTimeout(() => goBackTo(p), 0);
  });
}

/** The app leaves the screen and may never come back: a number being typed, the waiting save and the copy go now. */
export function startSession(): void {
  device.onPause(() => {
    const at = document.activeElement;
    if (at instanceof HTMLInputElement || at instanceof HTMLTextAreaElement) {
      // Fields commit on blur; a dialog's own fields keep their text and wait.
      if (!at.closest('dialog')) at.blur();
    }
    notePlace();
    void flushAutosave()
      .then(flushAutoBackup)
      .catch(() => undefined);
  });
}
