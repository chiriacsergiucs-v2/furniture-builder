import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { t } from '@furniture-builder/i18n';
import { codeLink, encodeCode } from '@furniture-builder/core/shareCode';
import { useDesign } from '../store/designStore';
import { useEntered } from '../store/useEntered';
import { useProblem } from '../store/problemStore';
import { SIDEWAYS, useTouchShell } from '../store/touchShell';
import { useMediaQuery } from '../store/useMediaQuery';
import { useUi } from '../store/uiStore';
import { findInProduct } from '@furniture-builder/core/design';
import { selectionBox } from '@furniture-builder/core/selectPath';
import type { ViewRect } from '@furniture-builder/core/drawingZoom';
import { revealBox } from '@furniture-builder/core/drawingZoom';
import { Dialog } from '../ui/Dialogs';
import { Icon } from '../ui/icons';
import { upOneLevel } from '../ui/upLevel';
import { AdjustBar } from './AdjustBar';
import { useAway } from './away';
import { baseOf, keyOf, shownDrawing, shownDrawings } from './drawing';
import { device, PUBLIC_URL, sayFailed } from './first';
import { panBy, zoomBy } from './gestures';
import { afterStart } from './incoming';
import { MeasureLines } from './Measure';
import { openPicker } from './pickers';

/** An element of the app the layer adds to, once the app has drawn it. */
function useSlot(find: string): Element | null {
  const [el, setEl] = useState<Element | null>(null);
  useEffect(() => {
    let frame = 0;
    const look = () => {
      const at = document.querySelector(find);
      if (at) setEl(at);
      else frame = requestAnimationFrame(look);
    };
    look();
    return () => cancelAnimationFrame(frame);
  }, [find]);
  return el;
}

/** The whole layer: the extra tools of the drawing, the bar that adjusts the selection, and its dialogs. */
export function AndroidLayer() {
  const tools = useSlot('.stage > .stage-tools');
  const stage = useSlot('.work > .stage');
  const full = useTouchShell((s) => s.full);
  const zooming = useAway((s) => s.zooming);
  const mode = useUi((s) => s.mode);
  // Upright only: a phone held sideways has no height to give the quick counts.
  const sideways = useMediaQuery(SIDEWAYS);
  const setCountsDock = useTouchShell((s) => s.setCountsDock);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void afterStart();
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('fb-full', full);
    device.setFullScreen(full);
  }, [full]);
  useEffect(() => {
    document.documentElement.classList.toggle('fb-zooming', zooming);
  }, [zooming]);
  // Full screen is the editor's own: it ends when another place opens.
  useEffect(() => {
    const on = () => location.hash !== '#editor' && useTouchShell.getState().setFull(false);
    window.addEventListener('hashchange', on);
    window.addEventListener('popstate', on);
    return () => {
      window.removeEventListener('hashchange', on);
      window.removeEventListener('popstate', on);
    };
  }, []);
  const look = useTouchShell((s) => s.look);
  useEffect(() => {
    document.documentElement.classList.toggle('fb-look', look);
  }, [look]);
  useMeasureEnds();
  // A check asked to be shown on the drawing gets the whole drawing, not the strip above the results.
  const tapped = useProblem((s) => s.tapped);
  useEffect(() => {
    if (tapped && location.hash === '#editor') useUi.getState().setMode('compose');
  }, [tapped]);
  useFeedback();
  useKeepInSight();
  return (
    <>
      {tools && createPortal(<ViewButtons />, tools)}
      {stage && mode === 'compose' && createPortal(<AdjustBar />, stage)}
      {stage &&
        mode === 'compose' &&
        !sideways &&
        createPortal(<div ref={setCountsDock} className="android-counts" />, stage)}
      <Bubble />
      <MeasureLines />
      <OutgoingDialog />
      <UnderDialog />
      <LicencesDialog />
      <PictureDialog />
      <Said />
    </>
  );
}

/** Measuring belongs to the drawing it began on; a point set before an edit may be on nothing now. */
function useMeasureEnds() {
  useEffect(() => {
    const drop = () => useAway.getState().measure && useAway.setState({ measure: null });
    const again = () => {
      if (useAway.getState().measure?.points.length)
        useAway.setState({ measure: { key: '', points: [] } });
    };
    const offs = [
      useTouchShell.subscribe((s, was) => {
        if (s.view !== was.view) (s.view === '3d' ? drop : again)();
      }),
      useDesign.subscribe((s, was) => {
        if (s.model !== was.model || s.project !== was.project) again();
      }),
      useUi.subscribe((s, was) => {
        if (s.mode !== was.mode) drop();
      }),
    ];
    window.addEventListener('hashchange', drop);
    return () => {
      offs.forEach((off) => off());
      window.removeEventListener('hashchange', drop);
    };
  }, []);
}

/** A short tap of the motor when something is selected, and a different one when a change is refused. */
function useFeedback() {
  useEffect(() => {
    const offs = [
      useDesign.subscribe((s, was) => {
        if (s.selectedId !== was.selectedId || s.selectedItemIds !== was.selectedItemIds)
          device.haptic('tick');
        if (s.notice && s.notice !== was.notice) device.haptic('reject');
      }),
      useUi.subscribe((s, was) => {
        if (s.notice && s.notice !== was.notice && !s.notice.ok) device.haptic('reject');
      }),
    ];
    return () => offs.forEach((off) => off());
  }, []);
}

/** What is selected from a list or the bar while a drawing is zoomed in moves into view. */
function useKeepInSight() {
  const selectedId = useDesign((s) => s.selectedId);
  const itemIds = useDesign((s) => s.selectedItemIds);
  useEffect(() => {
    const st = useDesign.getState();
    const { zoom, setZoom } = useTouchShell.getState();
    for (const svg of shownDrawings()) {
      const key = keyOf(svg);
      if (!zoom[key]) continue;
      const [kind, , side] = key.split(':');
      let at: ViewRect | undefined;
      if (kind === 'front') {
        const box = selectedId ? selectionBox(st.model, selectedId) : undefined;
        const b = st.model.bounds;
        if (box)
          at = {
            x: side === 'rear' ? 2 * b.x + b.w - box.x - box.w : box.x,
            y: -(box.y + box.h),
            w: box.w,
            h: box.h,
          };
      } else {
        const b = st.projectModel?.pieces.find((p) => p.item.id === itemIds[0])?.bounds;
        if (b)
          at =
            kind === 'plan'
              ? { x: b.x, y: b.z, w: b.w, h: b.d }
              : { x: b.x, y: -(b.y + b.h), w: b.w, h: b.h };
      }
      if (at) setZoom(key, revealBox(baseOf(svg), zoom[key], at));
    }
  }, [selectedId, itemIds]);
}

/** Fit, full screen and the tools menu, at the end of the view row. */
function ViewButtons() {
  // In 3D the Options menu has Reset view already; the row stays one row on a small phone.
  const three = useTouchShell((s) => s.view === '3d');
  const full = useTouchShell((s) => s.full);
  const look = useTouchShell((s) => s.look);
  const measure = useAway((s) => s.measure);
  const [open, setOpen] = useState(false);
  const fit = () => {
    for (const svg of shownDrawings()) useTouchShell.getState().setZoom(keyOf(svg), null);
  };
  return (
    <div className="android-view" role="group" aria-label={t('Drawing on the screen')}>
      {!three && (
        <button
          type="button"
          className="btn icon outline sm"
          aria-label={t('Show the whole drawing')}
          onClick={fit}
        >
          <Glyph name="fit" />
        </button>
      )}
      <button
        type="button"
        className="btn icon outline sm"
        aria-label={full ? t('Leave full screen') : t('Full screen')}
        aria-pressed={full}
        onClick={() => useTouchShell.getState().setFull(!full)}
      >
        <Glyph name={full ? 'small' : 'full'} />
      </button>
      <button
        type="button"
        className={`btn icon outline sm ${(look && !three) || measure ? 'on' : ''}`}
        aria-label={
          look && !three && measure
            ? t('Drawing tools: Look only and Measure are on')
            : look && !three
              ? t('Drawing tools: Look only is on')
              : measure
                ? t('Drawing tools: Measure is on')
                : t('Drawing tools')
        }
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Icon name="sliders" className="sm" />
      </button>
      <ToolsDialog open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

function ToolsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title={t('Drawing tools')}>
      {open && <Tools onClose={onClose} />}
    </Dialog>
  );
}

const FOCUS = {
  fade: () => t('Fade'),
  strong: () => t('Strong'),
  hide: () => t('Hide'),
};

function Tools({ onClose }: { onClose: () => void }) {
  const look = useTouchShell((s) => s.look);
  const measure = useAway((s) => s.measure);
  const focusLook = useUi((s) => s.focusLook);
  const entered = useEntered();
  const st = useDesign();
  const drawing = shownDrawing();
  const zoomed = useTouchShell((s) => !!drawing && !!s.zoom[keyOf(drawing)]);
  const inProject = !!st.project && !st.editingItemId;
  const selected = inProject ? st.selectedItemIds.length > 0 : st.selectedId !== undefined;
  const space =
    typeof st.selectedId === 'string' ? findInProduct(st.design.product, st.selectedId) : undefined;
  const canEnter = space?.space.kind === 'split' && space.space.id !== space.root.id && !entered;
  const pinnedId = useUi((s) => s.pinnedId);
  /** Do it and leave the menu. */
  const row = (icon: ReactNode, label: string, run: () => void, on?: boolean) => (
    <button
      type="button"
      className={`btn outline block ${on ? 'on' : ''}`}
      aria-pressed={on}
      onClick={() => {
        run();
        onClose();
      }}
    >
      {icon}
      {label}
    </button>
  );
  return (
    <div className="android-tools">
      {drawing && (
        <div className="android-zoom" role="group" aria-label={t('Zoom')}>
          <button type="button" className="btn outline" onClick={() => zoomBy(drawing, 1 / 1.5)}>
            {t('Zoom out')}
          </button>
          <button type="button" className="btn outline" onClick={() => zoomBy(drawing, 1.5)}>
            {t('Zoom in')}
          </button>
          {(
            [
              ['chevron-left', t('Look further left'), -1, 0],
              ['chevron-right', t('Look further right'), 1, 0],
              ['chevron-up', t('Look further up'), 0, -1],
              ['chevron-down', t('Look further down'), 0, 1],
            ] as const
          ).map(([icon, label, dx, dy]) => (
            <button
              key={icon}
              type="button"
              className="btn outline pan"
              aria-label={label}
              disabled={!zoomed}
              onClick={() => panBy(drawing, dx, dy)}
            >
              <Icon name={icon} className="sm" />
            </button>
          ))}
        </div>
      )}
      {drawing &&
        row(
          <Glyph name="look" />,
          t('Look only: one finger moves the drawing, nothing is edited'),
          () => useTouchShell.getState().setLook(!look),
          look,
        )}
      {drawing &&
        row(
          <Glyph name="measure" />,
          t('Measure between two points'),
          () => useAway.setState({ measure: measure ? null : { key: '', points: [] } }),
          !!measure,
        )}
      {selected && row(<Icon name="chevron-up" className="sm" />, t('Up one level'), upOneLevel)}
      {inProject &&
        row(<Icon name="check" className="sm" />, t('Select all pieces'), () =>
          useDesign.getState().selectAll(),
        )}
      {canEnter &&
        row(<Icon name="box" className="sm" />, t('Edit inside this space'), () =>
          useUi.getState().enter(space!.space.id, st.design.id),
        )}
      {entered &&
        row(<Icon name="x" className="sm" />, t('Leave this space'), () =>
          useUi.getState().exitEntered(),
        )}
      {space &&
        row(
          <Icon name="star" className="sm" />,
          pinnedId ? t('Let the sheet follow the selection') : t('Keep the sheet on this space'),
          () =>
            pinnedId
              ? useUi.getState().unpin()
              : useUi.getState().pin(st.selectedId as string, st.design.id),
          !!pinnedId,
        )}
      {selected && (
        <button
          type="button"
          className="btn outline block"
          onClick={() => useUi.getState().cycleFocus()}
        >
          <Icon name="layers" className="sm" />
          {t('Everything else: {look}', { look: FOCUS[focusLook]() })}
        </button>
      )}
      {row(<Icon name="camera" className="sm" />, t('View in AR with the web app'), () => void openAr())}
      <p className="hint">
        {t(
          'AR runs in the web version: the design opens there as a copy, without pictures and 3D models. Choose AR in its 3D view.',
        )}
      </p>
    </div>
  );
}

/** Android's WebView has no AR; the published app in the browser does. The design travels in the link itself. */
async function openAr() {
  const st = useDesign.getState();
  try {
    const code = await encodeCode(st.project && !st.editingItemId ? st.project : st.design);
    await device.openUrl(codeLink(PUBLIC_URL, code));
  } catch {
    sayFailed(t('The web version could not open this design: it may be too large for a link.'));
  }
}

/** What a drag shows under the finger, again above it. */
function Bubble() {
  const b = useAway((s) => s.bubble);
  const ref = useRef<HTMLDivElement>(null);
  // Kept on the screen by its own width: a held label may be a sentence.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !b) return;
    const half = el.offsetWidth / 2 + 8;
    el.style.left = `${Math.max(half, Math.min(b.x, window.innerWidth - half))}px`;
  }, [b]);
  if (!b) return null;
  const y = b.y < 130 ? b.y + 70 : b.y - 90;
  return (
    <div
      ref={ref}
      className="android-bubble"
      aria-hidden="true"
      style={{ top: y }}
    >
      {b.text}
    </div>
  );
}

/** A file on its way out. Dismissing it is a Cancel: nothing was saved. */
function OutgoingDialog() {
  const out = useAway((s) => s.outgoing);
  const [busy, setBusy] = useState(false);
  const done = (saved: boolean) => {
    out?.resolve(saved);
    useAway.setState((s) => (s.outgoing === out ? { outgoing: null } : s));
  };
  const run = async (f: () => Promise<boolean>) => {
    setBusy(true);
    try {
      const ok = await f();
      // Backed out of Android's own screen: the choice is still open.
      if (ok) {
        device.haptic('confirm');
        done(true);
      }
    } catch {
      done(false);
      sayFailed(t('{name} could not be handed over.', { name: out!.name }));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={!!out} onClose={() => done(false)} title={out?.name ?? ''}>
      {out && (
        <div className="android-tools">
          <button
            type="button"
            className="btn primary block"
            disabled={busy}
            onClick={() => run(() => device.save(out.name, out.data))}
          >
            <Icon name="download" className="sm" />
            {t('Save to this phone')}
          </button>
          <button
            type="button"
            className="btn outline block"
            disabled={busy}
            onClick={() => run(() => device.share(out.name, out.data))}
          >
            <Icon name="link" className="sm" />
            {t('Send to another app')}
          </button>
          <button
            type="button"
            className="btn outline block"
            disabled={busy}
            onClick={() => run(() => device.open(out.name, out.data))}
          >
            <Icon name="folder" className="sm" />
            {t('Open in another app')}
          </button>
        </div>
      )}
    </Dialog>
  );
}

/** What lies under a long press, from the outside in: small and covered parts are chosen by name. */
function UnderDialog() {
  const list = useAway((s) => s.under);
  const close = () => useAway.setState({ under: null });
  return (
    <Dialog open={!!list} onClose={close} title={t('What is here')}>
      {list && (
        <div className="android-tools">
          {list.map((u, i) => (
            <button
              key={i}
              type="button"
              className={`btn outline block ${u.selected ? 'on' : ''}`}
              aria-current={u.selected || undefined}
              onClick={() => {
                u.choose();
                close();
              }}
            >
              {u.label}
            </button>
          ))}
        </div>
      )}
    </Dialog>
  );
}

/** Android's own picker offers no camera to an app's page. */
function PictureDialog() {
  const input = useAway((s) => s.picture);
  const close = () => useAway.setState({ picture: null });
  const open = (camera: boolean) => {
    if (!input) return;
    close();
    openPicker(input, camera);
  };
  return (
    <Dialog open={!!input} onClose={close} title={t('Add a picture')}>
      <div className="android-tools">
        <button type="button" className="btn primary block" onClick={() => open(true)}>
          <Icon name="camera" className="sm" />
          {t('Take a photo')}
        </button>
        <button type="button" className="btn outline block" onClick={() => open(false)}>
          <Icon name="folder" className="sm" />
          {t('Choose a picture')}
        </button>
      </div>
    </Dialog>
  );
}

/** Says what a step did: the drawing shows it, a screen reader cannot. */
function Said() {
  const said = useAway((s) => s.said);
  return (
    <div className="sr-only" role="status">
      {said}
    </div>
  );
}

function LicencesDialog() {
  const page = useAway((s) => s.licences);
  return (
    <Dialog
      open={!!page}
      wide
      onClose={() => useAway.setState({ licences: null })}
      title={t('Third-party licences')}
    >
      {page && <iframe className="android-page" src={page} title={t('Third-party licences')} />}
    </Dialog>
  );
}

const PATHS = {
  fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5M9 9h6v6H9z',
  full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  small: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  look: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  measure: 'M3 16 16 3l5 5L8 21zM7 12l2 2M10 9l3 3M13 6l2 2',
};
/** The few signs the app's own set does not have, drawn the same way. */
function Glyph({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon sm" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d={PATHS[name]}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
