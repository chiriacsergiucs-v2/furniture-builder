import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { t, tr } from '@furniture-builder/i18n';
import type { Tab } from '../../store/designState';
import { useDesign } from '../../store/designStore';
import { usePieceList } from '../../store/pieceListStore';
import { useProblem } from '../../store/problemStore';
import { PHONE, useMediaQuery } from '../../store/useMediaQuery';
import { takeKeepSheetClosed, useUi } from '../../store/uiStore';
import { setRoomMode, useRoomMode } from '../../store/useRoomMode';
import { useClearances } from '../../store/clearances';
import { useTouchShell } from '../../store/touchShell';
import { useViewStore } from '../../store/viewStore';
import {
  scrollToBlock,
  setOutLens,
  useKeyboardInset,
  useLensHeight,
  useLensRequests,
  usePhoneEditor,
} from '../drawingTools';
import { Group, rovingKeys, rovingTab } from '../controls';
import { EditorHints } from '../EditorHints';
import { Elevation } from '../Elevation';
import { Icon } from '../icons';
import { Inspector } from '../Inspector';
import { selectionLabel } from '../selectionLabel';
import { Output } from '../Output';
import { PieceList } from '../PieceList';
import { PeekActions, PlanView, ProjectPanel } from '../Project';
import { SheetHandle, type SheetStop } from '../SheetHandle';
import {
  bringDrawingForward,
  defaultView,
  inOptions,
  shows3d,
  showsDrawing,
  viewOptions,
  type StageView,
} from '../viewChoice';
import { ViewOptions } from '../ViewOptions';
import { useCheckCounts } from './checkCounts';
import { EstimateChip } from './EstimateChip';
import { useCardHistory } from './useCardHistory';
import { ViewerSlot, webglAvailable } from './ViewerSlot';
import { DrawerGroupsFrame, useGroupOpen } from '../DrawerGroups';
import { SettingsBody } from '../Settings';
import { PieceSettingsBody } from '../PieceSettings';
import { productRoots } from '@furniture-builder/core/design';
import { hasRearView } from '@furniture-builder/core/rearView';
import { MaterialsPanel } from '../Dialogs';
import { MaterialFields } from '../MaterialDialog';

// The heavy children read the store themselves and take only stable props: the editor's own re-renders (the sheet,
// the selection text, the cards) pass them by (G-500).
const PanelInspector = memo(Inspector);
const PanelProject = memo(ProjectPanel);
const DrawingPlan = memo(PlanView);
const DrawingFront = memo(Elevation);
const Results = memo(Output);

/** The view switch and the view tools above the drawing (ADR-081, ADR-144). */
function StageTools({
  shown,
  setView,
  has3d,
  inProject,
  frontsInPlan,
  compact,
}: {
  shown: StageView;
  setView: (v: StageView) => void;
  has3d: boolean;
  /** The 2D drawing is the plan in a project and the front view of a piece (ADR-312). */
  inProject: boolean;
  frontsInPlan: boolean;
  compact: boolean;
}) {
  const showFronts = useDesign((s) => s.showFronts);
  const setShowFronts = useDesign((s) => s.setShowFronts);
  const exploded = useDesign((s) => s.exploded);
  const setExploded = useDesign((s) => s.setExploded);
  const requestFit = useViewStore((s) => s.requestFit);
  return (
    <div className="stage-tools">
      <div
        className="segmented small"
        role="radiogroup"
        aria-label={t('View')}
        onKeyDown={rovingKeys}
      >
        {viewOptions(has3d, inProject).map((o, i, all) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={shown === o.id}
            tabIndex={rovingTab(
              shown === o.id,
              i,
              all.some((x) => x.id === shown),
            )}
            className={shown === o.id ? 'on' : ''}
            disabled={o.disabled}
            title={o.reason ?? o.about}
            aria-describedby={o.reason ? 'no-3d-why' : undefined}
            onClick={() => setView(o.id)}
          >
            {o.label}
          </button>
        ))}
      </div>
      {/* Why 3D is off, as visible text beside the switch (ADR-081, ADR-259). */}
      {!has3d && (
        <p id="no-3d-why" className="hint">
          {t(
            '3D preview is not available in this browser. The front view and parts list still work.',
          )}
        </p>
      )}
      {/* Fronts is a button in the view row, on a phone too (G-269; user 2026-12-07). */}
      {!frontsInPlan && (
        <div className="segmented small multi">
          <button
            type="button"
            aria-pressed={showFronts}
            aria-label={t('Doors and fronts')}
            onClick={() => setShowFronts(!showFronts)}
          >
            {t('Doors')}
          </button>
        </div>
      )}
      {!inProject && showsDrawing(shown) && <SideDrawn />}
      <ViewOptions menu={inOptions('exploded', compact)}>
        {shows3d(shown) && (
          <label className="toggle small">
            <input
              type="checkbox"
              checked={exploded}
              onChange={(e) => setExploded(e.target.checked)}
            />
            <span>{t('Exploded 3D')}</span>
          </label>
        )}
        {shows3d(shown) && (
          <button type="button" className="btn sm" onClick={requestFit}>
            <Icon name="refresh" className="sm" />
            {t('Reset view')}
          </button>
        )}
        {/* The 3D view's own Room and Clearances, off the model on a small screen (layout review V21). */}
        {compact && inProject && shows3d(shown) && !showsDrawing(shown) && <Tools3d />}
      </ViewOptions>
    </div>
  );
}

/** Front / Rear (ADR-294): the side the 2D drawing shows, on a piece open on both sides. */
function SideDrawn() {
  const designId = useDesign((s) => s.design.id);
  const twoFaced = useDesign((s) => hasRearView(s.design.product));
  const rear = useUi((s) => s.rearOf) === designId;
  const setRearOf = useUi((s) => s.setRearOf);
  if (!twoFaced) return null;
  const sides = [
    { rear: false, label: t('Front@@side'), about: t('The piece seen from the front') },
    {
      rear: true,
      label: t('Rear@@side'),
      about: t('The piece seen from behind: left and right are swapped'),
    },
  ];
  return (
    <div
      className="segmented small"
      role="radiogroup"
      aria-label={t('Side drawn')}
      onKeyDown={rovingKeys}
    >
      {sides.map((o, i) => (
        <button
          key={o.label}
          type="button"
          role="radio"
          aria-checked={rear === o.rear}
          tabIndex={rovingTab(rear === o.rear, i, true)}
          className={rear === o.rear ? 'on' : ''}
          title={o.about}
          onClick={() => setRearOf(o.rear ? designId : null)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Room mode and the clearance zones of the 3D view, as Options rows. */
function Tools3d() {
  const roomMode = useRoomMode();
  const [zonesOn, setZonesOn] = useClearances();
  const hasPieces = useDesign((s) => !!s.project?.items.length);
  return (
    <>
      <button
        type="button"
        className="btn sm outline room-toggle"
        aria-pressed={roomMode}
        title={t('Edit the room and its walls; the piece tools come back when it is off')}
        onClick={() => setRoomMode(!roomMode)}
      >
        {t('Room')}
      </button>
      {hasPieces && (
        <button
          type="button"
          className="btn sm outline zones-toggle"
          aria-pressed={zonesOn}
          title={t('Show clearance zones in 3D')}
          onClick={() => setZonesOn(!zonesOn)}
        >
          {t('Clearances')}
        </button>
      )}
    </>
  );
}

/** The screen's one heading, for a screen reader: the open project's or piece's name (accessibility review A11). */
function EditorTitle() {
  const name = useDesign((s) => (s.project && !s.editingItemId ? s.project.name : s.design.name));
  return <h1 className="sr-only">{name}</h1>;
}

/**
 * The drawer groups that hold what was a dialog or another place (ADR-313): Construction is Settings (a project
 * piece's own settings when one is selected), Material is the Material control and the piece's boards (drawer audit
 * 2026-12-08, D9). Results is the phone's fold below; a desktop shows the outputs beside the drawer (D2).
 */
function GroupBodies({ onWizard }: { onWizard: () => void }) {
  const construction = useGroupOpen('construction');
  const materials = useGroupOpen('materials');
  const projectPiece = useDesign(
    (s) =>
      !!s.project &&
      !s.editingItemId &&
      s.selectedItemIds.length === 1 &&
      s.drillItemId === s.selectedItemId,
  );
  const inProject = useDesign((s) => !!s.project && !s.editingItemId);
  if (construction)
    return (
      <section className="group-body-host" aria-label={t('Construction')}>
        {projectPiece ? <PieceSettingsBody /> : <SettingsBody onWizard={onWizard} />}
      </section>
    );
  if (materials)
    return (
      <section className="group-body-host inspector" aria-label={t('Material')}>
        <MaterialFields />
        {/* The piece's boards, sheets and saw cut (D9): with the material, not in Construction. */}
        {(!inProject || projectPiece) && (
          <div className="inspector boards">
            <MaterialsPanel />
          </div>
        )}
      </section>
    );
  return null;
}

/**
 * The editor page (moved out of App, G-500): the Compose panel, the stage with its drawing and 3D view, the results,
 * and on a phone the editor sheet (ADR-312). It stays mounted, hidden, on the other pages.
 */
export function EditorWork({
  active,
  onCatalog,
  onWizardToProject,
  onWizard = () => {},
}: {
  /** The editor is the page shown. */
  active: boolean;
  /** Opens the open piece in the New-piece wizard (Settings' Open in wizard, ADR-203). */
  onWizard?: () => void;
  onCatalog: () => void;
  onWizardToProject: () => void;
}) {
  const designProduct = useDesign((s) => s.design.product);
  const project = useDesign((s) => s.project);
  const designId = useDesign((s) => s.design.id);
  const editingItemId = useDesign((s) => s.editingItemId);
  const selectedId = useDesign((s) => s.selectedId);
  const drillItemId = useDesign((s) => s.drillItemId);
  const selectedItemId = useDesign((s) => s.selectedItemId);
  const selectedCount = useDesign((s) => s.selectedItemIds.length);
  const inProject = !!project && !editingItemId;

  // Editor modes (ADR-079, ADR-080). Cut List shows 3D; Compose shows the drawing; Settings is a dialog.
  const mode = useUi((s) => s.mode);
  const setMode = useUi((s) => s.setMode);
  // A phone's editor: the sheet and the drawing's own tools, also with the Android app held sideways (ADR-322).
  const phone = usePhoneEditor();
  // The sheet lies over the drawing; sideways it stands beside it.
  const narrow = useMediaQuery(PHONE);
  // A short screen wider than a phone (844 × 390 landscape, a short desktop window, ADR-295): the view tools go behind
  // Options as on a phone, so the tool row stays one row and the 3D view keeps its height, with no sideways scroll.
  const short = useMediaQuery('(min-width: 761px) and (max-height: 500px)');
  // The phone's slot for the 3D view's quick-count card (G-070), handed to the viewer (ADR-230).
  const [countDock, setCountDock] = useState<HTMLDivElement | null>(null);
  // Seams and lit parts the 3D view draws (ADR-230), shown as data attributes for the find-it scripts.
  const seams = useViewStore((s) => s.seams);
  const lit = useViewStore((s) => s.lit);
  const [has3d] = useState(webglAvailable);
  // The View switch (ADR-081, ADR-144): the drawing · 3D, the same in both modes, 3D first (user 2026-12-08, N501).
  // The choice stays when the mode changes (G-266).
  // A single piece opened on a phone switches to Front below (G-708).
  const [view, setView] = useState<StageView>(() => defaultView(has3d));
  // The Android app (ADR-322): it notes the view, asks for it again after Android closed the app, and keeps the drawing
  // large when something is selected (its own bar edits the selection).
  const touchShell = useTouchShell((s) => s.on);
  const noteView = useTouchShell((s) => s.setView);
  useEffect(() => noteView(view), [view, noteView]);
  const viewAsk = useTouchShell((s) => s.viewAsk);
  const [lastViewAsk, setLastViewAsk] = useState(viewAsk);
  if (viewAsk !== lastViewAsk) {
    setLastViewAsk(viewAsk);
    if (viewAsk && viewOptions(has3d, inProject).some((o) => o.id === viewAsk.view && !o.disabled))
      setView(viewAsk.view as StageView);
  }
  // The phone Compose sheet's stop (ADR-211, G-027): peek, half (today's open sheet) or full.
  const [sheetStop, setSheetStop] = useState<SheetStop>('peek');
  const sheetOpen = sheetStop !== 'peek';
  // Read by the memoised openPieces (G-500), which must not change with the stop.
  const stopRef = useRef(sheetStop);
  useLayoutEffect(() => {
    stopRef.current = sheetStop;
  });
  const workRef = useRef<HTMLElement>(null);
  const sideRef = useRef<HTMLElement>(null);
  const sideBodyRef = useRef<HTMLDivElement>(null);
  // Scrolls the panel to a block once it shows (ADR-295); `then` runs after, e.g. to focus a field in it.
  const scrollWhenShown = (key: string, then?: (body: HTMLElement) => boolean) => {
    let tries = 0;
    const go = () => {
      const body = sideBodyRef.current;
      const ready = !!body && body.offsetParent !== null;
      if (ready && scrollToBlock(body, key) && (!then || then(body))) return;
      if (tries++ < 20) requestAnimationFrame(go);
    };
    requestAnimationFrame(go);
  };
  // A new selection starts the sheet at its top, so its first block shows, not the old scroll (mobile review
  // 2026-12-09, F2). A size-tag request scrolls to its block after this, in the next frame.
  useEffect(() => {
    const body = sideBodyRef.current;
    if (phone && body) body.scrollTop = 0;
  }, [phone, selectedId, selectedItemId]);
  // A field focused in the phone sheet scrolls to the middle once the keyboard is up, so it is not left behind the
  // keyboard or the bottom bar (mobile review 2026-12-09, F6, G-701).
  useEffect(() => {
    const body = sideBodyRef.current;
    if (!phone || !body) return;
    let timer = 0;
    const onFocus = (e: FocusEvent) => {
      const el = e.target as HTMLElement;
      if (!el.matches('input:not([type=checkbox]):not([type=radio]), select, textarea')) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        // Only a field under the keyboard or the bottom bar moves; one in sight stays put.
        const seen = (window.visualViewport?.height ?? window.innerHeight) - 72;
        if (el.getBoundingClientRect().bottom > seen) el.scrollIntoView?.({ block: 'center' });
      }, 300);
    };
    body.addEventListener('focusin', onFocus);
    return () => {
      window.clearTimeout(timer);
      body.removeEventListener('focusin', onFocus);
    };
  }, [phone]);
  // The drawing re-frames into the stage left above the half-open sheet, so the selection stays in sight (ADR-312,
  // from the canvas editor's card, ADR-283); the full sheet covers the drawing, which keeps its size.
  useLensHeight(sideRef, workRef, narrow && mode === 'compose' && sheetStop === 'half');
  useKeyboardInset(workRef, narrow);
  // Output lenses (ADR-288): the results shown as a card over the drawing, opened from the sheet's Results fold.
  const [outOpen, setOutOpen] = useState(false);
  // A size tag on the drawing (ADR-284): open the sheet, scroll to its block and focus the field, once it shows.
  useLensRequests((req) => {
    if (!phone) return;
    if (req.group) useUi.getState().setDrawerGroup(req.group);
    setOutOpen(false);
    useTouchShell.getState().setFull(false);
    if (sheetStop === 'peek' || (req.showDrawing && sheetStop === 'full')) setSheetStop('half');
    scrollWhenShown(req.tab, (body) => {
      if (!req.focus) return true;
      const el = req.focus(body);
      if (!el || el.offsetParent === null) return false;
      el.focus();
      return true;
    });
  });
  const openOutput = (tab: Tab) => {
    useDesign.getState().setTab(tab);
    setSheetStop('peek');
    setOutOpen(true);
  };
  const outLensOn = phone && outOpen && mode === 'compose';
  const resultsRef = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    resultsRef.current = workRef.current?.querySelector<HTMLElement>('.output') ?? null;
  });
  useLensHeight(resultsRef, workRef, narrow && outLensOn);
  useEffect(() => setOutLens(outLensOn), [outLensOn]);
  const outputs: [Tab, string][] = [
    ['parts', t('Parts')],
    ['sheets', t('Sheets')],
    ['hardware', t('Hardware')],
    ['assembly', t('Assembly')],
    ['shopping', t('Shopping')],
  ];
  // Esc closes the output card before it goes up a level (ADR-288); captured first, so the level stays.
  useEffect(() => {
    if (!phone || !outOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]'))
        return;
      e.preventDefault();
      setOutOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [phone, outOpen]);
  // Back closes the open sheet or output card (ADR-295, kept by ADR-312).
  const cardUp = phone && mode === 'compose' && (sheetOpen || outOpen);
  useCardHistory(cardUp, () => {
    setSheetStop('peek');
    setOutOpen(false);
  });
  const checkErrors = useCheckCounts().errors;
  // Edit this piece asks for the full sheet in the project (ADR-241).
  const sheetAsk = useUi((s) => s.sheetAsk);
  const [lastAsk, setLastAsk] = useState(sheetAsk);
  if (sheetAsk !== lastAsk) {
    setLastAsk(sheetAsk);
    if (sheetAsk) setSheetStop(sheetAsk.stop);
  }
  const setSheetOpen = (open: boolean) => setSheetStop(open ? 'half' : 'peek');
  // The stop the sheet left to step aside for the plan (placing, the room drawing, the piece list): it goes back there
  // once that is done, so the user does not raise it again (flow cost audit 2026-12-08, P1).
  const [asideFrom, setAsideFrom] = useState<SheetStop | null>(null);
  const stepAside = () => {
    if (sheetStop !== 'peek') setAsideFrom(sheetStop);
    setSheetStop('peek');
  };
  const stepBack = () => {
    if (asideFrom && sheetStop === 'peek') setSheetStop(asideFrom);
    setAsideFrom(null);
  };
  // Picking a group shows its content: a sheet at peek rises to half (P1).
  const drawerGroup = useUi((s) => s.drawerGroup);
  const [lastGroup, setLastGroup] = useState(drawerGroup);
  if (drawerGroup !== lastGroup) {
    setLastGroup(drawerGroup);
    if (phone && drawerGroup && sheetStop === 'peek') setSheetStop('half');
  }
  // A design or project just opened starts with the sheet at half, its controls in reach (P1).
  const openedKey = project ? `p:${project.id}` : `d:${designId}`;
  const [lastOpened, setLastOpened] = useState(openedKey);
  if (openedKey !== lastOpened) {
    setLastOpened(openedKey);
    setAsideFrom(null);
    if (phone && !touchShell && sheetStop === 'peek') setSheetStop('half');
    // On a phone a single piece opens on Front (G-708). A project, and any wider screen, keeps the view: the browser
    // scripts' harness picks the drawing once per page load (tools/lib/harness.mjs) and relies on it staying.
    if (phone && !project) setView(defaultView(has3d, true));
  }
  // 3D mounts only while 3D is shown, in either mode, phone included (ADR-014, G-267).
  const shown = view;
  // A project's drawing has its own tool row (Snap, Select, Clearances): Doors and fronts joins it there (ADR-109).
  const frontsInPlan = inProject && mode === 'compose' && showsDrawing(shown);
  // Mounted only while the editor is the page shown (ADR-014): hidden on Projects or Catalog it kept rendering.
  const mount3d = has3d && shows3d(shown) && active;

  // The piece list beside the plan (ADR-094): opened by Add a piece in Compose, only while the project is shown.
  const piecesOpen = usePieceList((s) => s.open);
  const setPiecesOpen = usePieceList((s) => s.setOpen);
  const piecesShown = piecesOpen && inProject && mode === 'compose' && active;
  useEffect(() => {
    if (piecesOpen && !(inProject && mode === 'compose')) setPiecesOpen(false);
  }, [piecesOpen, inProject, mode, setPiecesOpen]);
  // The piece list closed: the sheet goes back where it was (P1).
  const [lastPieces, setLastPieces] = useState(piecesOpen);
  if (piecesOpen !== lastPieces) {
    setLastPieces(piecesOpen);
    if (!piecesOpen) stepBack();
  }
  // Stable, so the memoised project panel is passed by when the editor re-renders (G-500).
  const openPieces = useCallback(() => {
    setPiecesOpen(true);
    // Items are dropped on the plan: it comes forward, and on a phone the Compose sheet steps aside.
    setView(bringDrawingForward);
    if (stopRef.current !== 'peek') setAsideFrom(stopRef.current);
    setSheetStop('peek');
  }, [setPiecesOpen]);
  // An empty state's "Add a piece" (results, 3D view, Material): Compose with the piece list open.
  useEffect(
    () =>
      useUi.subscribe((s, prev) => {
        if (s.addAsk === prev.addAsk) return;
        s.setMode('compose');
        setOutOpen(false);
        openPieces();
      }),
    [openPieces],
  );

  // A room being drawn (ADR-059) is done on the plan, in Compose.
  const tapMode = useDesign((s) => (s.drawingRoom ? 'draw' : ''));
  // Choosing a piece or a space opens the phone sheet to half so its editor shows (user 2026-11-14, replaces the
  // 2026-11-09 peek-only rule).
  const selKey = inProject ? selectedItemId : selectedId;
  const [lastTap, setLastTap] = useState(tapMode);
  const [lastSel, setLastSel] = useState(selKey);
  if (tapMode !== lastTap) {
    setLastTap(tapMode);
    // Drawing the room needs the plan: on a phone the sheet steps aside.
    if (tapMode) {
      setView(bringDrawingForward);
      stepAside();
    } else stepBack();
  }
  if (selKey !== lastSel) {
    setLastSel(selKey);
    // Choosing something opens the edit sheet to half; a peek-row action (duplicate) asks to keep it closed once.
    const keepClosed = takeKeepSheetClosed();
    if (
      selKey !== null &&
      selKey !== undefined &&
      !keepClosed &&
      !touchShell &&
      !tapMode &&
      sheetStop === 'peek'
    )
      setSheetStop('half');
  }
  // A project check tapped under Checks (ADR-071) is shown on the plan: the drawing comes forward, the sheet steps aside.
  const problemTap = useProblem((s) => s.tapped);
  const [lastProblemTap, setLastProblemTap] = useState(problemTap);
  if (problemTap !== lastProblemTap) {
    setLastProblemTap(problemTap);
    if (inProject) {
      setView(bringDrawingForward);
      setSheetOpen(false);
    }
  }
  useEffect(() => {
    if (tapMode) useUi.getState().setMode('compose');
  }, [tapMode]);

  const selectedItem = project?.items.find((i) => i.id === selectedItemId);
  const selectedModel = project?.models?.find((m) => m.id === selectedItemId);
  // Inside a project piece (ADR-088) the peek row names the level reached too: "Wardrobe › Hanging".
  const drillLevel =
    inProject && selectedItem && drillItemId === selectedItem.id && typeof selectedId === 'string'
      ? selectionLabel(designProduct, selectedId)
      : null;
  const peek = inProject
    ? selectedCount > 1
      ? t('{n} pieces selected', { n: selectedCount })
      : selectedItem || selectedModel
        ? t('Selected: {name}', {
            // Built-in names in the user's language (ADR-265).
            name: drillLevel
              ? `${tr(selectedItem!.design.name)} › ${drillLevel}`
              : tr(String(selectedItem?.design.name ?? selectedModel?.name)),
          })
        : t('{name}: {n|# piece|# pieces}', { name: tr(project!.name), n: project!.items.length })
    : (() => {
        // A piece with no spaces names itself, never "Tap a space" (drawer audit 2026-12-08, D19).
        const l = selectionLabel(
          designProduct,
          productRoots(designProduct).length ? selectedId : null,
        );
        return l ? t('Selected: {name}', { name: l }) : t('Tap a space to edit it');
      })();

  return (
    <main
      ref={workRef}
      className={`work mode-${mode} ${sheetOpen ? 'sheet-open' : ''} ${sheetStop === 'full' ? 'sheet-full' : ''}${outLensOn ? ' out-lens' : ''}`}
      hidden={!active}
    >
      <EditorTitle />
      <aside className="side" aria-label={t('Compose')} ref={sideRef}>
        <div className="sheet-peek-row">
          {phone && <SheetHandle stop={sheetStop} onStop={setSheetStop} />}
          <button
            type="button"
            className="sheet-peek"
            aria-expanded={sheetOpen}
            onClick={() => setSheetOpen(!sheetOpen)}
          >
            {/* One line; a long piece name ends in an ellipsis and shows in full on hover (ADR-114). */}
            <span title={peek}>{peek}</span>
            <Icon name={sheetOpen ? 'chevron-down' : 'chevron-up'} className="sm" />
          </button>
          {/* Checks chip (ADR-287): the error count, one tap to the Checks list. */}
          {phone && checkErrors > 0 && (
            <button
              type="button"
              className="btn chip problem"
              // An icon and the count, so the peek label keeps the room; the name says it in full (mobile
              // review 2026-12-09, F17).
              aria-label={t('Checks: {n|# problem|# problems}', { n: checkErrors })}
              onClick={() => {
                setMode('build');
                useDesign.getState().setTab('checks');
              }}
            >
              <Icon name="alert-circle" className="sm" />
              <span aria-hidden="true">{checkErrors}</span>
            </button>
          )}
          {/* The results card over the drawing in one tap, without leaving for the Cut list place (ADR-314, G-698). */}
          {phone && (
            <button
              type="button"
              className="btn sm outline peek-results"
              aria-label={t('Parts and other results')}
              title={t('Parts and other results')}
              onClick={() => {
                const tab = useDesign.getState().tab;
                openOutput(tab === 'checks' ? 'parts' : tab);
              }}
            >
              <Icon name="layers" className="sm" />
              <span>{t('Parts')}</span>
            </button>
          )}
          {phone && inProject && <PeekActions onAdd={openPieces} sheetOpen={sheetOpen} />}
        </div>
        {/* Phones: Settings and Material open here, the sheet at full height (ADR-247). */}
        <div id="sheet-slot" className="sheet-slot" />
        <div className="side-body" ref={sideBodyRef}>
          <DrawerGroupsFrame>
            <GroupBodies onWizard={onWizard} />
            {inProject ? (
              <PanelProject mode="compose" onAdd={openPieces} />
            ) : (
              <PanelInspector mode="compose" />
            )}
            {/* On a phone the sheet ends with the results as a fold (ADR-295, ADR-312), each opening its output card
              (ADR-288). */}
            {phone && (
              <Group title={t('Results')} id="g-results" drawerGroup="results">
                <div className="results-block">
                  {outputs.map(([k, label]) => (
                    <button key={k} type="button" className="btn" onClick={() => openOutput(k)}>
                      {label}
                    </button>
                  ))}
                </div>
              </Group>
            )}
          </DrawerGroupsFrame>
        </div>
      </aside>
      <section className={`stage ${piecesShown ? 'with-pieces' : ''}`} aria-label={t('Drawing')}>
        {piecesShown && (
          <PieceList
            onBrowse={() => {
              setPiecesOpen(false);
              onCatalog();
            }}
            onWizard={onWizardToProject}
          />
        )}
        <StageTools
          shown={shown}
          setView={setView}
          has3d={has3d}
          inProject={inProject}
          frontsInPlan={frontsInPlan}
          compact={phone || short}
        />
        <div className="views">
          <div className={`view front ${showsDrawing(shown) ? 'active' : ''}`}>
            {inProject ? (
              <DrawingPlan fronts={frontsInPlan} card={!(phone && shows3d(shown))} />
            ) : (
              <DrawingFront />
            )}
          </div>
          <div
            className={`view three ${shows3d(shown) ? 'active' : ''}`}
            role="region"
            aria-label={t('3D view')}
            data-seams={seams ?? undefined}
            data-lit={lit ?? undefined}
          >
            <ViewerSlot
              mount={mount3d}
              has3d={has3d}
              countDock={countDock}
              slimTools={phone || short}
            />
          </div>
        </div>
      </section>
      {/* Phones: the 3D view's quick-count card docks here, under the stage, which keeps its height (G-070). */}
      {narrow && <div id="count-dock" ref={setCountDock} className="count-dock-slot" />}
      {/* Phones: the running estimate heads the Cut list place (ADR-241; was in the mode row). */}
      {narrow && (
        <div className="cut-estimate">
          <EstimateChip compact />
        </div>
      )}
      <Results />
      {phone && <EditorHints on={active && mode === 'compose'} />}
      {outLensOn && (
        <button
          type="button"
          className="btn icon lens-out-close"
          aria-label={t('Close the card')}
          onClick={() => setOutOpen(false)}
        >
          <Icon name="x" />
        </button>
      )}
    </main>
  );
}
