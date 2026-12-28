import { useEffect, useMemo, useRef, useState } from 'react';
import { onSavedChange } from '../../persist/events';
import { newProject } from '@furniture-builder/core/project';
import {
  copyDesign,
  copyProject,
  deleteProjectVersions,
  listDesigns,
  listProjectVersions,
  listProjects,
  loadDesign,
  loadProject,
  moveToRecentlyDeleted,
  saveProject,
  type DesignListing,
  type ProjectListing,
} from '../../store/libraryStore';
import { flushAutosave, hasUnsaved } from '../../store/autosave';
import { useDesign } from '../../store/designStore';
import { askConfirm, askText } from '../Confirm';
import { ProjectTemplateList } from '../ProjectTemplates';
import { InfoTip } from '../controls';
import { Icon, type IconName } from '../icons';
import { templateGlyph } from '../Templates';
import { importFile } from './importFile';
import { OpenFromCode, useOpenLink } from '../ShareCode';
import { catalogFamilies } from '@furniture-builder/core/catalog';
import { newerCount, newerText, templateStatus } from '@furniture-builder/core/templateRevision';
import { useLocalTemplates } from '../Catalog';
import { updatedText } from '../TemplateRevision';
import { useUi } from '../../store/uiStore';
import { OrphanVersions } from '../History';
import { DeviceOnlyNotice } from '../SavedData';
import { RecentlyDeletedList } from './RecentlyDeleted';
import { AccountBadge, AccountRowActions, InYourAccount } from '../Account';
import { useAccount } from '../../store/accountStore';
import { useMediaQuery } from '../../store/useMediaQuery';
import { t, tr } from '@furniture-builder/i18n';
import { dateText } from '../when';
import { confirmLeaveTemplate, leavingTemplate } from '../leaveTemplate';

/** Where a saved row's three buttons fold into one menu (ADR-120). */
const NARROW = '(max-width: 520px)';

const KIND_TEXT = {
  desk: t('Desk'),
  corner: t('Corner unit'),
  cabinet: t('Cabinet'),
  panel: t('Front panel'),
  frame: t('Frame'),
  panels: t('Loose panels'),
};

/**
 * Projects (ADR-078): everything saved on this device in one place — the former Home page and Library dialog.
 * Create, open, duplicate, delete, import a file, clean up pictures; project templates too.
 */
export function ProjectsPage({
  onOpened,
  onNewPiece,
}: {
  onOpened: () => void;
  onNewPiece: () => void;
}) {
  const load = useDesign((s) => s.load);
  const openProject = useDesign((s) => s.openProject);
  // While a template is edited no row is the open one: what was open before waits behind it (audit A-UI-1).
  const currentId = useDesign((s) => (s.templateEdit ? null : (s.project ?? s.design).id));
  const [projects, setProjects] = useState<ProjectListing[] | null>(null);
  // Accounts (ADR-137, ADR-142): another account's copies are hidden here, never removed.
  const hidden = useAccount((s) => s.hidden);
  const configured = useAccount((s) => s.configured);
  const signedIn = useAccount((s) => !!s.user);
  const setAccountDialog = useAccount((s) => s.setDialog);
  const lastSync = useAccount((s) => s.sync?.lastSyncAt);
  const [pieces, setPieces] = useState<DesignListing[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // Read Recently deleted again after a delete (ADR-305).
  const [deletedRead, setDeletedRead] = useState(0);
  const unreadable = t('Saved work could not be read from this browser.');
  // Saved designs and projects say when a piece's template has a newer revision (ADR-096, "Library too").
  // Worked out once per list (not per render); nothing until this device's templates are read.
  const locals = useLocalTemplates();
  const notices = useMemo(() => {
    const out = new Map<string, string>();
    if (!locals) return out;
    for (const r of pieces) {
      if (!r.design) continue;
      const s = templateStatus({ design: r.design }, catalogFamilies, locals);
      if (s.kind === 'newer') out.set(r.id, ` · ${updatedText(s)}`);
    }
    for (const r of projects ?? []) {
      if (!r.project) continue;
      const n = newerCount(r.project.items, catalogFamilies, locals);
      if (n) out.set(r.id, ` · ${newerText(n)}`);
    }
    return out;
  }, [pieces, projects, locals]);
  const refresh = () => {
    listProjects()
      .then(setProjects)
      .catch(() => {
        setProjects([]);
        setMsg({ ok: false, text: t('Saved work could not be read from this browser.') });
      });
    listDesigns()
      .then(setPieces)
      .catch(() =>
        setMsg({ ok: false, text: t('Saved work could not be read from this browser.') }),
      );
  };
  // Read on arrival; settings changed from this list are saved by the autosave, so read again once the dialog closes.
  const settingsOpen = useUi((s) => s.settingsOpen);
  const setSettingsOpen = useUi((s) => s.setSettingsOpen);
  const narrow = useMediaQuery(NARROW);
  // Read again when Settings close (once their last edit is stored), and after a sync that may bring or change items (ADR-137).
  useEffect(() => {
    if (!settingsOpen) void flushAutosave().then(refresh);
  }, [settingsOpen, lastSync]);
  // A restore from Saved data, or a file another app sent, brings items while this list is on screen (ADR-322).
  const refreshNow = useRef(refresh);
  useEffect(() => {
    refreshNow.current = refresh;
  });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = onSavedChange((c) => {
      if (c.table !== 'designs' && c.table !== 'projects') return;
      clearTimeout(timer);
      timer = setTimeout(() => refreshNow.current(), 400);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);

  const create = async () => {
    const name = await askText(t('Name of the new project'), t('New project'), t('Create project'));
    if (name === null) return;
    // The prefilled default is stored in English and shown translated (ADR-265); a typed name stays as typed.
    if (!(await confirmLeaveTemplate())) return;
    const typed = name.trim();
    const p = newProject(typed && typed !== t('New project') ? typed : undefined);
    // Saved before it opens; a failed save is said here and nothing opens (ADR-193, ADR-248).
    try {
      await saveProject(p);
    } catch {
      setMsg({ ok: false, text: t('The project could not be saved in this browser’s storage.') });
      return;
    }
    openProject(p);
    onOpened();
  };
  // A link with a design code (ADR-124) opens here, after asking.
  useOpenLink(onOpened, setMsg);
  const onImport = async (f: File) => {
    const r = await importFile(f);
    if (r.opened && !r.message) {
      onOpened();
      return;
    }
    setMsg(r.message ?? null);
    refresh();
  };
  // Copied through the validating path (ADR-227): a row that cannot be read is refused and left as it is.
  const duplicate = async (r: DesignListing | ProjectListing, kind: 'piece' | 'project') => {
    const name = t('{name} (copy)', { name: r.name });
    const res = await (kind === 'project' ? copyProject(r.id, name) : copyDesign(r.id, name)).catch(
      () => ({ ok: false as const, reason: '' }),
    );
    if (!res.ok) setMsg({ ok: false, text: t('Saved work could not be read from this browser.') });
    refresh();
  };
  const remove = async (r: DesignListing | ProjectListing, kind: 'piece' | 'project') => {
    // What a template edit returns to is not the open item, so it would go unreplaced and be lost on return (G-760).
    const te = useDesign.getState().templateEdit;
    if (te && r.id === (te.returnProject?.project ?? te.returnTo).id) {
      setMsg({
        ok: false,
        text: t(
          '“{name}” cannot be deleted while you edit a template: you return to it afterwards. Leave the template first.',
          { name: tr(r.name) },
        ),
      });
      return;
    }
    setMsg(null);
    if (
      !(await askConfirm(
        kind === 'project'
          ? t('Delete project “{name}”? It stays in Recently deleted for 30 days.', {
              name: r.name,
            })
          : t('Delete “{name}”? It stays in Recently deleted for 30 days.', { name: r.name }),
        { confirmLabel: t('Delete'), danger: true },
      ))
    )
      return;
    // Edits that storage refused are written first; a row that lacks them is not deleted over them (P1-05).
    if (hasUnsaved(r.id)) await flushAutosave();
    if (hasUnsaved(r.id)) {
      setMsg({
        ok: false,
        text:
          kind === 'project'
            ? t('The project could not be saved in this browser’s storage.')
            : t('The piece could not be deleted from this browser’s storage.'),
      });
      return;
    }
    // The open item is replaced first by a new empty project, so nothing keeps editing it and autosave cannot write
    // it back; opening resets the undo history (open-delete). The list stays in view.
    if (r.id === currentId) {
      const fresh = newProject();
      try {
        await saveProject(fresh);
      } catch {
        setMsg({ ok: false, text: t('The project could not be saved in this browser’s storage.') });
        return;
      }
      openProject(fresh);
      // Its last edit is stored before it moves to Recently deleted, so it is neither lost nor written back after.
      await flushAutosave();
    }
    if (kind === 'project') {
      // Its kept versions (ADR-123) are asked about apart; Keep (also Esc) deletes none (ADR-203, G-190, ADR-012).
      const versions = await listProjectVersions(r.id).catch(() => []);
      const dropVersions =
        versions.length > 0 &&
        (await askConfirm(
          t('Also delete its {n|# kept version|# kept versions}?', { n: versions.length }),
          {
            confirmLabel: t('Delete versions'),
            cancelLabel: t('Keep them'),
            danger: true,
            cancelFirst: true,
          },
        ));
      // A failed delete is said; the list is read again either way (ADR-261). It moves to Recently deleted (ADR-305).
      try {
        await moveToRecentlyDeleted('projects', r.id);
      } catch {
        setMsg({
          ok: false,
          text: t('The project could not be deleted from this browser’s storage.'),
        });
        refresh();
        return;
      }
      if (dropVersions)
        await deleteProjectVersions(versions.map((v) => v.id)).catch(() =>
          setMsg({
            ok: false,
            text: t('The project was deleted; its kept versions could not be deleted.'),
          }),
        );
    } else
      await moveToRecentlyDeleted('designs', r.id).catch(() =>
        setMsg({
          ok: false,
          text: t('The piece could not be deleted from this browser’s storage.'),
        }),
      );
    refresh();
    setDeletedRead((n) => n + 1);
  };
  // The open item may be newer on screen (an edit not yet stored) or in storage (a sync pulled it): store the edit,
  // then take the stored copy if it differs. The list's own copy may be older than both, so it is not used.
  const reopenStored = async (id: string, kind: 'piece' | 'project') => {
    await flushAutosave();
    // The stored row is older than the screen: keep the screen.
    if (hasUnsaved(id)) return;
    const stored =
      kind === 'project'
        ? await loadProject(id).catch(() => undefined)
        : await loadDesign(id).catch(() => undefined);
    const { project, design } = useDesign.getState();
    const shown = project ?? design;
    if (!stored || shown.id !== id || JSON.stringify(stored) === JSON.stringify(shown)) return;
    if ('items' in stored) openProject(stored);
    else load(stored, { fromStorage: true });
  };
  // Read when tapped: leaving a template puts the work behind it back first.
  const openId = () => {
    const { project, design } = useDesign.getState();
    return (project ?? design).id;
  };
  const row = (
    r: DesignListing | ProjectListing,
    kind: 'piece' | 'project',
    glyph: IconName,
    sub: string,
    open: () => void,
  ) => {
    // A built-in name in the user's language (ADR-265); a name the user typed stays as typed.
    const name = tr(r.name);
    // Settings edit the open copy (ADR-080): this row becomes the one open now, and autosave writes it back.
    const settings = () =>
      leavingTemplate(() => {
        if (r.id !== openId()) open();
        setSettingsOpen(true);
      });
    return (
      <li key={r.id} className={r.id === currentId ? 'current' : ''}>
        <button
          type="button"
          className="row-btn"
          aria-current={r.id === currentId ? 'true' : undefined}
          onClick={() =>
            leavingTemplate(() => {
              if (r.id === openId()) void reopenStored(r.id, kind);
              else open();
              onOpened();
            })
          }
        >
          <span className="glyph">
            <Icon name={glyph} />
          </span>
          <span>
            <strong>{name}</strong>
            <span className="sub">{sub}</span>
          </span>
          {r.id === currentId && <span className="chip">{t('Open now')}</span>}
          {kind === 'piece' && <AccountBadge table="designs" id={r.id} />}
        </button>
        {kind === 'piece' && <AccountRowActions table="designs" id={r.id} name={name} />}
        {/* A small phone folds the three buttons into one ⋯ menu, so the name keeps its line (ADR-120). */}
        {narrow ? (
          <RowMenu
            name={name}
            onSettings={settings}
            onDuplicate={() => void duplicate(r, kind)}
            onDelete={() => void remove(r, kind)}
          />
        ) : (
          <>
            <button
              type="button"
              className="btn sm icon"
              aria-label={t('Settings for {name}', { name })}
              title={t('Settings')}
              onClick={settings}
            >
              <Icon name="sliders" className="sm" />
            </button>
            <button
              type="button"
              className="btn sm icon"
              onClick={() => void duplicate(r, kind)}
              aria-label={t('Duplicate {name}', { name })}
              title={t('Duplicate')}
            >
              <Icon name="copy" className="sm" />
            </button>
            <button
              type="button"
              className="btn sm icon danger"
              aria-label={t('Delete {name}', { name })}
              title={t('Delete')}
              onClick={() => void remove(r, kind)}
            >
              <Icon name="trash" className="sm" />
            </button>
          </>
        )}
      </li>
    );
  };

  return (
    <main className="home-page projects-page" aria-label={t('Projects')}>
      <header className="home-hero">
        <div className="info-row">
          <h1>{t('Projects')}</h1>
          <InfoTip label={t('About projects')} align="start">
            {t(
              'Everything you design is saved on this device only. Start a project, a single piece, or open what you made before.',
            )}
          </InfoTip>
        </div>
        <div className="home-start">
          <button type="button" className="btn primary lg" onClick={() => void create()}>
            <Icon name="plus" />
            {t('Create a new project')}
          </button>
          <button type="button" className="btn outline lg" onClick={onNewPiece}>
            <Icon name="cube" />
            {t('New single piece')}
          </button>
          {/* Beside New (ADR-120); "Fill a wall" is in the New dialog only. */}
          <label className="btn outline lg file-btn">
            <Icon name="upload" />
            {t('Import a file')}
            <input
              type="file"
              accept="application/json,.json"
              aria-label={t('Import a file: design, project or project template')}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onImport(f);
                e.target.value = '';
              }}
            />
          </label>
          <OpenFromCode onOpened={onOpened} onMessage={setMsg} />
        </div>
      </header>

      {/* Under the actions, so the banner never pushes Create a new project off a phone screen (G-648). */}
      <DeviceOnlyNotice
        signIn={configured && !signedIn ? () => setAccountDialog('sign-in') : undefined}
      />
      <section className="home-section" aria-labelledby="home-projects">
        <div className="home-section-head">
          <h2
            id="home-projects"
            className={projects?.length === 0 && pieces.length === 0 ? 'sr-only' : undefined}
          >
            {t('Choose a project')}
          </h2>
        </div>
        {msg && (
          <p className={`alert ${msg.ok ? 'info' : 'error'}`} role={msg.ok ? 'status' : 'alert'}>
            <Icon name={msg.ok ? 'info' : 'alert-circle'} className="sm" />
            <span>{msg.text}</span>
          </p>
        )}
        {projects === null ? (
          <p className="loading">{t('Loading…')}</p>
        ) : projects.length === 0 && pieces.length === 0 ? (
          <p className="empty center first-run">
            <Icon name="folder" />
            {t('No projects saved yet. Create a new project or a single piece, or import a file.')}
          </p>
        ) : (
          <>
            {projects.length > 0 && (
              <>
                {/* No "Projects" label here: the page title says it (ADR-116). */}
                <ul className="library" aria-label={t('Projects')}>
                  {projects.map((r) =>
                    row(
                      r,
                      'project',
                      'project',
                      r.project
                        ? `${t('{n|# piece|# pieces} · edited {date}', { n: r.project.items.length, date: dateText(r.updatedAt) })}${notices.get(r.id) ?? ''}`
                        : unreadable,
                      // A row the app cannot read is listed and kept (ADR-012), never opened (G-493).
                      () =>
                        r.project
                          ? openProject(r.project)
                          : setMsg({ ok: false, text: unreadable }),
                    ),
                  )}
                </ul>
              </>
            )}
            {pieces.length > 0 && (
              <>
                {projects.length > 0 && <h3 className="list-head">{t('Single pieces')}</h3>}
                <ul className="library">
                  {pieces
                    .filter((r) => !hidden.has(`designs:${r.id}`))
                    .map((r) =>
                      row(
                        r,
                        'piece',
                        templateGlyph(r.design?.product.kind ?? ''),
                        r.design
                          ? `${t('{kind} · edited {date}', { kind: KIND_TEXT[r.design.product.kind], date: dateText(r.updatedAt) })}${notices.get(r.id) ?? ''}`
                          : unreadable,
                        () =>
                          r.design
                            ? load(r.design, { fromStorage: true })
                            : setMsg({ ok: false, text: unreadable }),
                      ),
                    )}
                </ul>
              </>
            )}
          </>
        )}
        {/* Versions of deleted projects stay reachable with no project open (G-454). */}
        <RecentlyDeletedList reload={deletedRead} onRestored={refresh} />
        <OrphanVersions reload={0} />
        <ProjectTemplateList onOpened={onOpened} />
      </section>
      <InYourAccount onOpened={onOpened} />
    </main>
  );
}

/**
 * A saved row's Settings, Duplicate and Delete in one ⋯ menu on a small phone (ADR-120). Escape and a tap outside
 * close it, as in the More menu.
 */
function RowMenu({
  name,
  onSettings,
  onDuplicate,
  onDelete,
}: {
  name: string;
  onSettings: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => ref.current?.removeAttribute('open');
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && ref.current?.open) {
        ref.current.removeAttribute('open');
        ref.current.querySelector('summary')?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node))
        ref.current.removeAttribute('open');
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, []);
  const run = (fn: () => void) => {
    close();
    fn();
  };
  return (
    <details className="menu row-menu" ref={ref}>
      <summary
        className="btn sm icon"
        aria-label={t('Actions for {name}', { name })}
        title={t('Actions')}
      >
        <Icon name="more" className="sm" />
      </summary>
      <div className="menu-items">
        <button type="button" onClick={() => run(onSettings)}>
          <Icon name="sliders" />
          {t('Settings')}
        </button>
        <button type="button" onClick={() => run(onDuplicate)}>
          <Icon name="copy" />
          {t('Duplicate')}
        </button>
        <button type="button" onClick={() => run(onDelete)}>
          <Icon name="trash" />
          {t('Delete')}
        </button>
      </div>
    </details>
  );
}
