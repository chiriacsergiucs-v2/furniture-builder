import { lazy, useEffect, useState } from 'react';
import { useDesign } from '../store/designStore';
import type { Design } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import { NewDialog } from './Dialogs';
import { Notice } from './Notice';
import { LazyPart } from './LoadBoundary';
import { SettingsDialog } from './Settings';
import { MaterialDialog } from './MaterialDialog';
import { ConfirmHost } from './Confirm';
import { ProjectsPage } from './shell/ProjectsPage';
import { useUi } from '../store/uiStore';
import { useAssistant } from '../store/assistantStore';
import { BackupReminder, SavedDataDialog, startChangeClock } from './SavedData';
import { allowFolder, backupNow, startAutoBackup } from '../persist/backup';
import { purgeRecentlyDeleted } from '../store/libraryStore';
import { AccountDialog } from './Account';
import { ShareLinkDialog, SharedItemDialog, useShareLink } from './Share';
import { initAccount } from '../store/accountActions';
import { AppBar } from './shell/AppBar';
import { EditorWork } from './shell/EditorWork';
import { PrintHost } from './shell/PrintHost';
import { useEditorShortcuts } from './shell/useEditorShortcuts';
import { usePage, type Page } from './shell/usePage';

// Pages opened on demand load on first use (ADR-222).
const CatalogPage = lazy(() => import('./CatalogPage').then((m) => ({ default: m.CatalogPage })));
const GapsPage = lazy(() => import('./Gaps').then((m) => ({ default: m.GapsPage })));
const InfoPage = lazy(() => import('./Info').then((m) => ({ default: m.InfoPage })));
const OptimizerPage = lazy(() => import('./Optimizer').then((m) => ({ default: m.OptimizerPage })));
// Rarely opened dialogs load on their first opening (audit P6-20).
const WizardDialog = lazy(() => import('./Wizard').then((m) => ({ default: m.WizardDialog })));
const WallFillDialog = lazy(() =>
  import('./WallFill').then((m) => ({ default: m.WallFillDialog })),
);
const RoomFillDialog = lazy(() =>
  import('./RoomFill').then((m) => ({ default: m.RoomFillDialog })),
);
const RenderDialog = lazy(() =>
  import('./RenderDialog').then((m) => ({ default: m.RenderDialog })),
);
const AssistantDialog = lazy(() =>
  import('./Assistant').then((m) => ({ default: m.AssistantDialog })),
);
/** True from the first opening on: a dialog then stays mounted, so closing it works as before (focus, its state). */
function useOpened(open: boolean): boolean {
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  return opened || open;
}
const PageLoading = () => (
  <p className="loading" role="status">
    {t('Loading…')}
  </p>
);

/**
 * The shell (G-500): the bar, the page shown, the editor (kept mounted, hidden on the other pages), the dialogs and the
 * print sheet. Each part reads the store itself, so a change re-renders only the parts that show it; the shell itself
 * holds the page, the open dialog and the start-up work.
 */
/** The browser title names the place shown (WCAG 2.4.2). */
function usePageTitle(page: Page) {
  const name = useDesign((s) => (s.project && !s.editingItemId ? s.project.name : s.design.name));
  useEffect(() => {
    const place = {
      projects: t('Projects'),
      editor: name,
      catalog: t('Catalog'),
      optimizer: t('Cut list optimizer'),
      info: t('Information and guides'),
      gaps: 'Gaps',
    }[page];
    document.title = `${place} · Furniture Builder`;
  }, [page, name]);
}

export function App() {
  const [page, setPage] = usePage();
  usePageTitle(page);
  const renderOpen = useUi((s) => s.renderOpen);
  const [dialog, setDialog] = useState<null | 'new' | 'wizard' | 'wallfill' | 'roomfill'>(null);
  const wallFillOpened = useOpened(dialog === 'wallfill');
  const roomFillOpened = useOpened(dialog === 'roomfill');
  const wizardOpened = useOpened(dialog === 'wizard');
  const renderOpened = useOpened(renderOpen);
  const assistantOpened = useOpened(useAssistant((s) => s.open));
  const openCatalog = () => {
    setDialog(null);
    setPage('catalog');
  };
  /** The piece reopened in the wizard, or null for a new one (ADR-046). */
  const [wizardFrom, setWizardFrom] = useState<Design | null>(null);
  /** The wizard was started from a project's Add a piece: its piece joins the project (ADR-107). */
  const [wizardToProject, setWizardToProject] = useState(false);
  const openWizard = (from: Design | null, toProject = false) => {
    setWizardFrom(from);
    setWizardToProject(toProject);
    setDialog('wizard');
  };
  // The start-up placeholder, untouched, is not an open design: the Catalog's "Back to the editor" waits (ADR-120).
  const [placeholderId] = useState(() => useDesign.getState().design.id);
  const designOpen = useDesign((s) => !!s.project || s.design.id !== placeholderId || !s.pristine);
  const renderName = useDesign((s) =>
    s.project && !s.editingItemId ? s.project.name : s.design.name,
  );

  // After any save: ask the browser to keep data once, back up to the chosen folder, and keep the save times for the
  // backup reminder (ADR-133, ADR-141).
  useEffect(() => {
    const allow = async () => {
      await allowFolder();
      const { error } = await backupNow();
      if (error) useUi.getState().setNotice({ ok: false, text: error });
    };
    const blocked = () =>
      useUi.getState().setNotice({
        ok: false,
        text: t('Allow the backup folder again to back up.'),
        alt: { label: t('Allow backup folder'), run: () => void allow() },
      });
    const offs = [startAutoBackup(undefined, blocked), startChangeClock()];
    return () => offs.forEach((off) => off());
  }, []);
  // The 30-day purge of Recently deleted runs once at start, and says how many it removed (ADR-305).
  useEffect(() => {
    purgeRecentlyDeleted()
      .then((n) => {
        if (n)
          useUi.getState().setNotice({
            ok: true,
            text: t(
              '{n|# item deleted more than 30 days ago was|# items deleted more than 30 days ago were} removed from Recently deleted.',
              { n },
            ),
          });
      })
      .catch(() => {});
  }, []);
  // A remembered account shows at once; the session is checked when the online part loads (ADR-134).
  useEffect(() => {
    void initAccount();
  }, []);
  // A share link opens its preview (ADR-138, ADR-143).
  useShareLink();
  useEditorShortcuts(page);

  return (
    <>
      <div className={`app page-${page}`}>
        {/* A button, not a hash link: the hash names the page. */}
        <button
          type="button"
          className="skip-link"
          onClick={() => {
            const main = document.querySelector<HTMLElement>('main:not([hidden])');
            if (!main) return;
            main.tabIndex = -1;
            main.focus();
          }}
        >
          {t('Skip to content')}
        </button>
        <AppBar
          page={page}
          setPage={setPage}
          designOpen={designOpen}
          onNew={() => setDialog('new')}
        />
        <Notice />

        {page === 'projects' && (
          <ProjectsPage onOpened={() => setPage('editor')} onNewPiece={() => setDialog('new')} />
        )}
        <LazyPart key={page} fallback={<PageLoading />}>
          {page === 'catalog' && (
            <CatalogPage
              onDone={() => setPage('editor')}
              designOpen={designOpen}
              onNewPiece={() => openWizard(null)}
            />
          )}
          {page === 'optimizer' && (
            <OptimizerPage onDone={() => setPage('editor')} designOpen={designOpen} />
          )}
          {page === 'gaps' && <GapsPage onDone={() => setPage('editor')} designOpen={designOpen} />}
          {page === 'info' && (
            <InfoPage
              onDone={() => setPage('editor')}
              designOpen={designOpen}
              onGaps={() => setPage('gaps')}
            />
          )}
        </LazyPart>
        <EditorWork
          active={page === 'editor'}
          onCatalog={openCatalog}
          onWizardToProject={() => openWizard(null, true)}
          onWizard={() => openWizard(useDesign.getState().design)}
        />

        {/* Closing one dialog to open another fires its close event after the switch: it may only clear itself. */}
        <NewDialog
          open={dialog === 'new'}
          onClose={() => setDialog((d) => (d === 'new' ? null : d))}
          onBrowse={openCatalog}
          onWizard={() => openWizard(null)}
          onFillWall={() => setDialog('wallfill')}
          onFillRoom={() => setDialog('roomfill')}
          onOpened={() => setPage('editor')}
        />
        {wallFillOpened && (
          <LazyPart toast>
            <WallFillDialog
              open={dialog === 'wallfill'}
              onClose={() => setDialog((d) => (d === 'wallfill' ? null : d))}
              onOpened={() => setPage('editor')}
            />
          </LazyPart>
        )}
        {roomFillOpened && (
          <LazyPart toast>
            <RoomFillDialog
              open={dialog === 'roomfill'}
              onClose={() => setDialog((d) => (d === 'roomfill' ? null : d))}
              onOpened={() => setPage('editor')}
            />
          </LazyPart>
        )}
        {wizardOpened && (
          <LazyPart toast>
            <WizardDialog
              open={dialog === 'wizard'}
              from={wizardFrom}
              toProject={wizardToProject}
              onClose={() => setDialog((d) => (d === 'wizard' ? null : d))}
              onCreated={() => {
                setDialog(null);
                setPage('editor');
              }}
            />
          </LazyPart>
        )}
        <SettingsDialog onWizard={() => openWizard(useDesign.getState().design)} />
        <MaterialDialog />
        <SavedDataDialog />
        <AccountDialog />
        {assistantOpened && (
          <LazyPart toast>
            <AssistantDialog />
          </LazyPart>
        )}
        <ShareLinkDialog />
        <SharedItemDialog onOpened={() => setPage('editor')} />
        <BackupReminder />
        {renderOpened && (
          <LazyPart toast>
            <RenderDialog
              open={renderOpen}
              onClose={() => useUi.getState().setRenderOpen(false)}
              name={renderName}
            />
          </LazyPart>
        )}
      </div>
      <ConfirmHost />
      <PrintHost />
    </>
  );
}
