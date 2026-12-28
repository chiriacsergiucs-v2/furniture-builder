// The share link and shared item dialogs (ADR-138, ADR-143), split from Share.tsx so they load on first use (ADR-222).
import { lazy, useEffect, useMemo, useRef, useState } from 'react';
import { LazyPart } from './LoadBoundary';
import { repairTwoFaced } from '@furniture-builder/core/twoFaced';
import {
  plainError,
  shareLink,
  type SharedItem,
  type ShareLink,
} from '@furniture-builder/core/account';
import { t } from '@furniture-builder/i18n';
import type { LocalTable } from '@furniture-builder/core/sync';
import { buildModel, hasErrors } from '@furniture-builder/core/build';
import { cutlist, hardwareSummary } from '@furniture-builder/core/cutlist';
import { applyOwned } from '@furniture-builder/core/owned';
import { kerfOf, newId, validateDesign } from '@furniture-builder/core/design';
import { validateLocalTemplate, type LocalTemplate } from '@furniture-builder/core/catalog/local';
import { frontSvg, svgDataUrl } from '@furniture-builder/core/snapshot';
import type { Design } from '@furniture-builder/core/types';
import { saveDesign, saveTemplate } from '../store/libraryStore';
import { online, useAccount } from '../store/accountStore';
import { useDesign } from '../store/designStore';
import { useUi } from '../store/uiStore';
import { appBase } from './appBase';
import { Dialog } from './Dialogs';
import { ErrorAlert } from './controls';
import { Icon } from './icons';
import { ViewOverride, type ViewData } from '../store/useView';
import { confirmLeaveTemplate } from './leaveTemplate';

const Viewer3D = lazy(() => import('../viewer/Viewer3D'));

export function ShareLinkFor({ item }: { item: { table: LocalTable; id: string; name: string } }) {
  const set = useAccount((s) => s.set);
  const [links, setLinks] = useState<ShareLink[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [round, setRound] = useState(0);
  const [pictures, setPictures] = useState<string | null>(null);
  // What the link does with the board pictures (ADR-325); unknown (offline, say) shows nothing.
  useEffect(() => {
    let live = true;
    void online()
      .then((c) => c.sharePictures(item.table, item.id))
      .then((p) => {
        if (!live) return;
        setPictures(
          !p.total
            ? null
            : !p.supported
              ? t(
                  'Its board pictures do not go with the link yet: the server needs an update. A copy opened from the link shows plain colours.',
                )
              : p.left
                ? t(
                    '{n|# board picture does|# board pictures do} not go with the link: not in your account yet, or too large together.',
                    { n: p.left },
                  )
                : t('Its board pictures go with the link.'),
        );
      })
      .catch(() => live && setPictures(null));
    return () => {
      live = false;
    };
  }, [item, round]);
  useEffect(() => {
    let live = true;
    (async () => {
      const c = await online();
      const rid = await c.remoteIdOf(item.table, item.id);
      return rid ? (await c.listShares()).filter((s) => s.recordId === rid && !s.stoppedAt) : [];
    })().then(
      (l) => live && setLinks(l),
      (e: unknown) => {
        if (!live) return;
        setError(plainError(e));
        setLinks([]);
      },
    );
    return () => {
      live = false;
    };
  }, [item, round]);
  const load = () => setRound((n) => n + 1);
  const close = () => set({ shareFor: null });
  // A failure (the online part not loading, the server refusing) is said here; busy always clears (ADR-263).
  const make = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await (await online()).createShare(item.table, item.id);
      if (!r.ok) setError(r.error);
      else load();
    } catch {
      setError(t('Check your connection and try again.'));
    } finally {
      setBusy(false);
    }
  };
  const stop = async (id: string) => {
    setError(null);
    try {
      await (await online()).stopShare(id);
    } catch (e) {
      setError(plainError(e));
    }
    load();
  };
  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
    } catch {
      setError(t('This browser did not allow copying. Select the link and copy it.'));
    }
  };
  return (
    <Dialog
      open
      onClose={close}
      title={t('Share link: {name}', { name: item.name })}
      footer={
        <button type="button" className="btn solid" onClick={close}>
          {t('Done')}
        </button>
      }
    >
      <div className="share-dialog">
        <p className="hint">
          {t(
            'Anyone with the link can open a copy of the latest saved version. Your item never changes. Stop sharing turns a link off.',
          )}
        </p>
        {pictures && (
          <p className="hint" role="status">
            {pictures}
          </p>
        )}
        {links === null ? (
          <p className="loading">{t('Loading…')}</p>
        ) : (
          links.map((s) => {
            const url = shareLink(appBase(), s.id);
            return (
              <div key={s.id} className="share-row">
                <input
                  className="input"
                  readOnly
                  value={url}
                  aria-label={t('Share link')}
                  onFocus={(e) => e.target.select()}
                />
                <button type="button" className="btn sm" onClick={() => void copy(url)}>
                  <Icon name="copy" className="sm" />
                  {copied === url ? t('Copied') : t('Copy link')}
                </button>
                <button type="button" className="btn sm" onClick={() => void stop(s.id)}>
                  {t('Stop sharing')}
                </button>
              </div>
            );
          })
        )}
        <ErrorAlert message={error} />
        <button
          type="button"
          className={`btn${busy ? ' loading' : ''}`}
          disabled={busy}
          onClick={() => void make()}
        >
          <Icon name="link" className="sm" />
          {links?.length ? t('Make another link') : t('Make a link')}
        </button>
      </div>
    </Dialog>
  );
}

const DESIGN_KIND: Record<string, string> = { design: t('Piece'), template: t('Template') };

/** The design a shared piece or template shows: the piece, or the template's first variant. */
function previewDesign(shared: SharedItem): Design | null {
  const item = { ...shared, body: repairTwoFaced(shared.body) };
  if (item.kind === 'design')
    return validateDesign(item.body).length ? null : (item.body as Design);
  if (item.kind === 'template') {
    if (validateLocalTemplate(item.body).length) return null;
    return (item.body as LocalTemplate).family.variants[0]?.design ?? null;
  }
  return null;
}

export function SharedItemFor({ opening, onOpened }: { opening: string; onOpened: () => void }) {
  const set = useAccount((s) => s.set);
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const [state, setState] = useState<{ item?: SharedItem; error?: string } | null>(() =>
    opening === 'invalid'
      ? { error: t('This link no longer works. Ask the owner for a new one.') }
      : offline
        ? { error: t('You are offline. Open this link when you are back online.') }
        : null,
  );
  const [show3d, setShow3d] = useState(false);
  // Retry (audit F-28): a failed fetch is tried again without opening the link anew.
  const [attempt, setAttempt] = useState(0);
  const retry = () => {
    setState(null);
    setAttempt((n) => n + 1);
  };
  useEffect(() => {
    if (opening === 'invalid' || offline) return;
    let live = true;
    void online()
      .then((c) => c.openShare(opening))
      .then((r) => live && setState(r.ok ? { item: r.item } : { error: r.error }))
      .catch((e: unknown) => live && setState({ error: plainError(e) }));
    return () => {
      live = false;
    };
  }, [opening, offline, attempt]);
  const design = useMemo(() => (state?.item ? previewDesign(state.item) : null), [state]);
  const view = useMemo((): ViewData | null => {
    if (!design) return null;
    const model = buildModel(design);
    const rows = cutlist(model, design.materials);
    return {
      mode: 'design',
      title: `shared:${design.id}`,
      model,
      pieces: [model.panels],
      materials: design.materials,
      rows,
      cutRows: rows,
      owned: applyOwned(rows, undefined, design.materials),
      hardware: hardwareSummary(model),
      diagnostics: model.diagnostics,
      kerf: kerfOf(design),
      jobs: () => [],
    };
  }, [design]);
  const close = () => set({ opening: null });
  const parts = view ? view.rows.reduce((n, r) => n + r.quantity, 0) : 0;
  const b = view?.model.bounds;
  // One tap makes one copy, saved before it opens; a failed save is said here and the dialog stays (ADR-263).
  const saving = useRef(false);
  // Closed while the pictures were on their way: nothing is saved or opened.
  const closed = useRef(false);
  useEffect(() => {
    closed.current = false;
    return () => {
      closed.current = true;
    };
  }, []);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const open = async () => {
    const item = state!.item!;
    if (item.kind === 'design' && !(await confirmLeaveTemplate())) return;
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    const now = new Date().toISOString();
    try {
      // Its board pictures first, so the copy shows with them (ADR-325); without them it still opens and says so.
      const missing = await online()
        .then((c) => c.takeSharePictures(opening, item.body))
        .catch(() => 0);
      if (closed.current) return;
      if (item.kind === 'design') {
        const copy = { ...(item.body as Design), id: newId(), updatedAt: now };
        await saveDesign(copy);
        useDesign.getState().load(copy);
        close();
        onOpened();
      } else {
        const tpl = item.body as LocalTemplate;
        // A copy of an edited built-in template is its own family, never a second card under the built-in's id.
        const family = tpl.family.id.startsWith('own-')
          ? tpl.family
          : { ...tpl.family, id: `own-${newId()}` };
        await saveTemplate({ ...tpl, id: newId(), shadows: undefined, family, updatedAt: now });
        set({ opening: null });
        location.hash = '#catalog';
      }
      if (missing)
        useUi.getState().setNotice({
          ok: false,
          text: t(
            '{n|# board picture|# board pictures} did not come with the link. The boards show plain colours.',
            { n: missing },
          ),
        });
    } catch {
      saving.current = false;
      setBusy(false);
      setSaveError(t('The copy could not be saved in this browser’s storage.'));
    }
  };
  return (
    <Dialog
      open
      onClose={close}
      title={state?.item ? state.item.name : t('Shared item')}
      wide
      footer={
        <>
          <button type="button" className="btn ghost" onClick={close}>
            {t('Cancel')}
          </button>
          {state?.error && opening !== 'invalid' && !offline && (
            <button type="button" className="btn primary" onClick={retry}>
              {t('Try again')}
            </button>
          )}
          {state?.item && view && (
            <button
              type="button"
              className={`btn primary${busy ? ' loading' : ''}`}
              disabled={busy}
              onClick={() => void open()}
            >
              {t('Open a copy')}
            </button>
          )}
        </>
      }
    >
      <div className="shared-preview">
        <ErrorAlert message={saveError} />
        {!state ? (
          <p className="loading">{t('Opening the link…')}</p>
        ) : state.error ? (
          <p className="alert error" role="alert">
            <Icon name="alert-circle" className="sm" />
            <span>{state.error}</span>
          </p>
        ) : !view ? (
          <p className="alert error" role="alert">
            {t('This shared item is not a valid piece or template, so it cannot be opened.')}
          </p>
        ) : (
          <>
            <p className="hint">
              {t(
                '{kind} · {w} × {h} × {d} mm · {n|# part|# parts}. Open a copy to save it on this device; the original is not changed.',
                {
                  kind: DESIGN_KIND[state.item!.kind] ?? t('Item'),
                  w: b!.w,
                  h: b!.h,
                  d: b!.d,
                  n: parts,
                },
              )}
            </p>
            {hasErrors(view) && (
              <p className="alert warning" role="status">
                {t('It has problems to fix: {n|# error|# errors}.', {
                  n: view.diagnostics.filter((d) => d.severity === 'error').length,
                })}
              </p>
            )}
            <div className="shared-views">
              <figure className="shared-front" aria-label={t('Front view')}>
                <img
                  alt={t('Front view of {name}', { name: state.item!.name })}
                  src={svgDataUrl(frontSvg(view.model, view.materials))}
                />
              </figure>
              {show3d ? (
                <div className="shared-3d view three active">
                  <ViewOverride.Provider value={view}>
                    <LazyPart fallback={<p className="loading">{t('Loading 3D…')}</p>}>
                      <Viewer3D />
                    </LazyPart>
                  </ViewOverride.Provider>
                </div>
              ) : (
                <button type="button" className="btn" onClick={() => setShow3d(true)}>
                  <Icon name="cube" className="sm" />
                  {t('Show in 3D')}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
