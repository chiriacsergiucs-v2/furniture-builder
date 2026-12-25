import { t } from '@furniture-builder/i18n';
import { useDesign } from '../store/designStore';
import { usePieceList } from '../store/pieceListStore';
import { useTouchShell } from '../store/touchShell';
import { useUi } from '../store/uiStore';
import { askConfirm } from '../ui/Confirm';
import { useAway } from './away';
import { device } from './first';

type Step = () => void;

/** Escape, as a keyboard would send it: menus, tips and sheet dialogs close on it already. */
const escape = (at: EventTarget) =>
  at.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

/** Ask a dialog to close the way Escape does, so what it guards (unsaved work, a running step) still counts. */
function closeDialog(d: HTMLDialogElement) {
  if (!d.matches(':modal')) {
    escape(d);
    return;
  }
  const cancel = new Event('cancel', { cancelable: true });
  d.dispatchEvent(cancel);
  if (!cancel.defaultPrevented && d.open) d.close();
}

const goTo = (hash: string) => {
  history.replaceState(null, '', location.pathname + location.search + hash);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
};

/**
 * What Back does now: the nearest thing that is open closes first, then the place, then the app (ADR-322). Null: there
 * is nothing left to close and Android takes it, with its own preview of the home screen.
 */
export function backStep(): Step | null {
  const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
  const tip = document.querySelector('.info-tip.open');
  if (tip) return () => escape(document);
  if (dialogs.length) return () => closeDialog(dialogs[dialogs.length - 1]);
  const menu = document.querySelector('details.menu[open]');
  if (menu) return () => menu.removeAttribute('open');
  const ui = useUi.getState();
  const shell = useTouchShell.getState();
  const st = useDesign.getState();
  const editor = location.hash === '#editor';
  if (editor) {
    if (useAway.getState().measure) return () => useAway.setState({ measure: null });
    if (shell.full) return () => shell.setFull(false);
    if ((history.state as { fbCard?: number } | null)?.fbCard) return () => history.back();
    const pieces = usePieceList.getState();
    if (pieces.open) return () => pieces.setOpen(false);
    if (st.drawingRoom)
      return () =>
        void askConfirm(t('Stop drawing the room? The corners tapped so far are dropped.'), {
          confirmLabel: t('Stop drawing'),
          danger: true,
          cancelFirst: true,
        }).then((ok) => ok && useDesign.getState().cancelDrawRoom());
    if (st.scalingPlan) return () => st.cancelScalePlan();
    if (st.multiSelect) return () => st.setMultiSelect(false);
    if (ui.mode === 'build') return () => ui.setMode('compose');
    if (st.project && st.editingItemId) return () => st.backToProject();
  }
  const projects = location.hash === '' || location.hash === '#projects';
  return projects ? null : () => goTo('');
}

/** Android asks the page only while there is something to close: it must know before the gesture starts. */
export function startBack(): void {
  let on: boolean | null = null;
  let queued = false;
  const check = () => {
    if (queued) return;
    queued = true;
    // After the change is on screen: a menu or dialog shows a moment after the tap that opens it.
    setTimeout(() => {
      queued = false;
      const now = backStep() !== null;
      if (now !== on) device.setBackHandled((on = now));
    }, 60);
  };
  device.onBack(() => {
    backStep()?.();
    check();
  });
  for (const type of ['click', 'toggle', 'close', 'keyup'])
    document.addEventListener(type, check, true);
  for (const type of ['popstate', 'hashchange']) window.addEventListener(type, check);
  useDesign.subscribe(check);
  useUi.subscribe(check);
  useTouchShell.subscribe(check);
  useAway.subscribe(check);
  // Dialogs opened by the app itself, with no tap: any `open` that appears.
  new MutationObserver(check).observe(document.documentElement, {
    subtree: true,
    attributes: true,
    attributeFilter: ['open'],
  });
  check();
}
