import { MODEL_LIMITS } from '@furniture-builder/core/model3d';
import { POSITION_MAX, POSITION_MIN } from '@furniture-builder/core/limits';
import { DEFAULT_MOUNT_HEIGHT } from '@furniture-builder/core/design';
import { isSizeLocked, lockedAxes } from '@furniture-builder/core/sizeLock';
import { RoomFront, RoomPlan } from './RoomDrawings';
import { SelectTip } from './RoomDrawingParts';
import { formatNumber, t, tr } from '@furniture-builder/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { bedSizeFields, sizeFields } from '@furniture-builder/core/pieceSize';
import { touchingRun } from '@furniture-builder/core/arrange';
import { identicalPieces, linkCount } from '@furniture-builder/core/linked';
import { mergeCandidates } from '@furniture-builder/core/merge';
import { splitIssues, splitPoints } from '@furniture-builder/core/split';
import {
  isLocked,
  leftNeighbour,
  LOCKED_HINT,
  moveBlocked,
  placementBases,
  planRuns,
  rotationOf,
  pieceName,
  type Placement,
  type ProjectItem,
  type Project,
  type QuarterTurn,
  isTurnLocked,
  SIZE_AXES,
} from '@furniture-builder/core/project';
import { isBoardsLocked, isConstructionLocked } from '@furniture-builder/core/pieceLocks';
import { droppedWallConnections, keptVariables } from '@furniture-builder/core/insertTemplate';
import { connectionsOf, kindName, wallAgainst, wallsOf } from '@furniture-builder/core/connections';
import type { Design, Diagnostic } from '@furniture-builder/core/types';
import {
  listDesigns,
  readableDesign,
  listProjectTemplates,
  loadDesign,
  type DesignListing,
} from '../store/libraryStore';
import type { ProjectTemplate } from '@furniture-builder/core/projectTemplate';
import { useAccount } from '../store/accountStore';
import { useDesign } from '../store/designStore';
import {
  ErrorAlert,
  Group,
  InfoTip,
  MmField,
  RowButton,
  Segmented,
  Select,
  Toggle,
} from './controls';
import type { ScanResult } from '../persist/gltfRoom';
import { heldScanFor, holdScan } from './roomScanHold';
import { wallsFromModel } from './wallFromModel';
import { WallBackground } from './WallBackground';
import { RoomFeatures } from './RoomFeatures';
import { OutletDistanceFields } from './OutletDistances';
import { MoveToButtons } from './MoveTo';
import { keepSheetClosedOnce, useUi } from '../store/uiStore';
import { PHONE, useMediaQuery } from '../store/useMediaQuery';
import { CompatRules } from './CompatRules';
import { consumeDragClick, dragSource } from './pieceDrag';
import { usePieceList } from '../store/pieceListStore';
import {
  DEFAULT_ROOM_HEIGHT,
  keepWallFinishes,
  outlineIssues,
  checkRoomSizes,
  setWallLength,
  shapeOutline,
  suggestRoomSize,
  wallLength,
  type Room,
  type RoomShape,
  type ShapeSizes,
} from '@furniture-builder/core/room';
import { Icon } from './icons';
import { InsideEditor } from './Inspector';
import { PieceSize } from './PieceSize';
import { PieceSettingsDialog } from './PieceSettings';
import { templateGlyph } from './Templates';
import { StartFrom } from './Catalog';
import { askConfirm, askText } from './Confirm';
import { SaveProjectTemplate } from './ProjectTemplates';
import { ModelFields, ModelList, MyModels } from './Models3D';
import {
  AskRunParts,
  RunHandlesAndSinks,
  TrimEdit,
  WorktopCorners,
  WorktopEdgeEdit,
  WorktopOverhang,
} from './RunRequests';
import { FastenersPanel } from './Fasteners';
import { ClearanceFields } from './Clearances';
import { ProblemBanner } from './ProblemBanner';
import { useFocusedProblem } from '../store/focusedProblem';
import { useProblem } from '../store/problemStore';
import { ReplaceDialog } from './Replace';
import { SavedToCatalog, SaveToCatalogDialog } from './SaveToCatalog';
import { NewerTemplates, TemplateNotice } from './TemplateRevision';
import { DiffersFromOriginal } from './DiffersFromOriginal';
import { GroupList, SelectionCard, SelectionSize } from './Selection';
import { PieceProjectSettings, ProjectSettingsPanel } from './ProjectSettings';
import { DefinitionListsPanel, PieceDefinitionList } from './DefinitionLists';
import { effectiveSettings } from '@furniture-builder/core/projectSettings';
import { BindButton, bindingHint, VariablesPanel, VariablesStrip } from './Variables';
import { ProjectHistory } from './History';
import { setRoomMode, useRoomMode } from '../store/useRoomMode';
import { InGroup, useAnyGroupOpen, useGroupsOn } from './DrawerGroups';
import type { DrawerGroup } from '../store/drawerGroups';

/**
 * Clearance and merge share one fold (ADR-160). In the drawer groups (ADR-313) it is the Piece group's alone: shown in
 * Position too it was the same 16 controls twice (drawer audit 2026-12-08, D5).
 */
const CLEARANCE_GROUPS: readonly DrawerGroup[] = ['lifecycle'];
import { FloorBackground, PlanPictureSection } from './RoomSurfaces';

const FRONT_SIDE: Record<QuarterTurn, string> = {
  0: t('front faces you'),
  90: t('front faces right'),
  180: t('front faces the back wall'),
  270: t('front faces left'),
};

/** Left panel in the project view: the pieces, and the one selected (ADR-022). */
/**
 * The project editor for one editor mode (ADR-079). Compose: the pieces, where they stand and the room. Settings:
 * what applies to the whole project (run parts, saw cut, saving it as a template).
 */
export function ProjectPanel({
  onAdd,
  mode,
}: {
  onAdd: () => void;
  mode: 'compose' | 'configure';
}) {
  const project = useDesign((s) => s.project)!;
  const setSettingsOpen = useUi((s) => s.setSettingsOpen);
  const setMaterialOpen = useUi((s) => s.setMaterialOpen);
  const pm = useDesign((s) => s.projectModel);
  const selectedId = useDesign((s) => s.selectedItemId);
  const drillId = useDesign((s) => s.drillItemId);
  const select = useDesign((s) => s.selectItem);
  const toggleItem = useDesign((s) => s.toggleItem);
  const selectedIds = useDesign((s) => s.selectedItemIds);
  const multi = useDesign((s) => s.multiSelect);
  const setMulti = useDesign((s) => s.setMultiSelect);
  const update = useDesign((s) => s.updateItem);
  const setRotation = useDesign((s) => s.setRotation);
  const updateProject = useDesign((s) => s.updateProject);
  const setGap = useDesign((s) => s.setGap);
  const setLocked = useDesign((s) => s.setLocked);
  const resizeItem = useDesign((s) => s.resizeItem);
  // A space, shelf or side inside the drilled piece is selected: its size is not the piece's (ADR-106).
  const insideSelected = useDesign(
    (s) => s.drillItemId !== null && typeof s.selectedId === 'string',
  );
  const [gapMsg, setGapMsg] = useState<{ id: string | null; text: string | null }>({
    id: null,
    text: null,
  });
  // Kept with its piece, so it never shows on another one.
  const [libState, setLibState] = useState<{ id: string; text: string } | null>(null);
  const libMsg = libState && libState.id === selectedId ? libState.text : null;
  /** The piece just saved to the catalog (ADR-107): its card shows the confirmation. */
  const [savedId, setSavedId] = useState<string | null>(null);
  const [pieceSettings, setPieceSettings] = useState(false);
  /** The piece whose typed rotation field is shown (ADR-121, G-311): folded by default, for one piece at a time. */
  const [exactAngleFor, setExactAngleFor] = useState<string | null>(null);
  const [moveRight, setMoveRight] = useState(true);
  // Room mode (N474): the panel adds the room while it is on (P3: the pieces list stays), and no room entry but its switch while off.
  const roomMode = useRoomMode();
  // Drawer groups (ADR-313): the piece's blocks show under their groups.
  const groupsOn = useGroupsOn();
  const phone = useMediaQuery(PHONE);
  const groupShown = useAnyGroupOpen();
  const item = project.items.find((i) => i.id === selectedId);
  const left = useMemo(
    () => (selectedId ? leftNeighbour(project, selectedId) : null),
    [project, selectedId],
  );
  const piece = pm?.pieces.find((p) => p.item.id === selectedId);
  // A locked piece, or one carrying a locked piece, is not moved or turned from the card either (ADR-095).
  const blocked = useMemo(
    () => (selectedId ? moveBlocked(project, [selectedId]) : null),
    [project, selectedId],
  );
  const model3d = project.models?.find((m) => m.id === selectedId);
  const diagnostics = pm?.diagnostics;
  const positionErrors = useMemo(
    () => pieceErrors(diagnostics, selectedId, POSITION_ERRORS),
    [diagnostics, selectedId],
  );
  const clearanceErrors = useMemo(
    () => pieceErrors(diagnostics, selectedId, CLEARANCE_ERRORS),
    [diagnostics, selectedId],
  );

  const updateFromLibrary = async () => {
    if (!item?.libraryId) return;
    const say = (text: string) => setLibState({ id: item.id, text });
    let d: Awaited<ReturnType<typeof loadDesign>>;
    try {
      d = await loadDesign(item.libraryId);
    } catch (e) {
      console.error('saved piece read failed', e);
      say(t('The saved piece could not be read from this device. Try again.'));
      return;
    }
    if (!d) {
      say(t('The saved piece this came from no longer exists.'));
      return;
    }
    if (
      !(await askConfirm(
        t(
          'Replace “{name}” in this project with the current saved version? Position, turn and quantity stay.',
          { name: tr(item.design.name) },
        ),
        { confirmLabel: t('Replace') },
      ))
    )
      return;
    // Said as done only when the store took it (ADR-261); a refusal shows its reason.
    const why = update(item.id, { design: structuredClone(d) });
    say(why ? tr(why) : t('Updated from the saved piece.'));
  };

  if (mode === 'configure')
    return (
      // Titled by the Settings dialog, which carries its info button (ADR-116: one h2 per dialog).
      <div className="inspector">
        {/* The Material control from project Settings too, as a piece's Boards panel has it (N472). */}
        <button
          type="button"
          className="btn outline"
          onClick={() => {
            setSettingsOpen(false);
            setMaterialOpen(true);
          }}
        >
          <Icon name="swatch" className="sm" />
          {t('Choose a board for parts…')}
        </button>
        <RunParts />
        <ProjectSettingsPanel />
        <VariablesPanel />
        <DefinitionListsPanel />
        {/* The project's fastener counts and the user's fasteners (ADR-209, ADR-074). */}
        <FastenersPanel />
        <MmField
          label={t('Saw cut (kerf) for this project')}
          value={project.cutting?.kerf ?? 4}
          min={0}
          max={20}
          step={1}
          onChange={(v) => updateProject((p) => ({ ...p, cutting: { kerf: v } }))}
        />
        <SaveProjectTemplate />
        <CompatRules />
      </div>
    );

  const single = !!item && selectedIds.length === 1 && !multi;
  const at = item ? project.items.indexOf(item) : -1;
  const step = (by: 1 | -1) => {
    const n = project.items.length;
    if (at >= 0 && n > 1) select(project.items[(at + by + n) % n].id);
  };
  return (
    <div className="inspector">
      <header className="insp-head">
        <div className="info-row">
          <h2>{t('Project')}</h2>
          <InfoTip label={t('About the project')} align="start">
            {t(
              'Pieces are cut and bought together. Each piece is a copy; editing it here never changes your saved pieces.',
            )}
          </InfoTip>
        </div>
      </header>
      {/* The pieces header and its Add a piece stay whatever group is open (flow cost audit 2026-12-08, P13). */}
      <div className="list-head-row">
        <h3 className="list-head" id="pieces-head">
          {t('Pieces')}
        </h3>
        {/* The views' Select (ADR-097), shared: a tap on a row adds or removes the piece (ADR-159). */}
        {project.items.length > 0 && (
          <>
            <Toggle label={t('Select')} checked={multi} onChange={setMulti} />
            <SelectTip />
          </>
        )}
        {/* A group hides the list: a visible way back to it from a piece, besides Esc (flow cost audit, P5). */}
        {groupShown && !roomMode && selectedIds.length > 0 && (
          <button
            type="button"
            className="btn ghost sm"
            onClick={() => {
              select(null);
              useUi.getState().setDrawerGroup(null);
            }}
          >
            <Icon name="chevron-left" className="sm" />
            {t('Back to the pieces')}
          </button>
        )}
        {/* The most used action of a room's day sits at the top of the panel (ADR-160). */}
        <button type="button" className="btn sm primary add-piece" onClick={onAdd}>
          <Icon name="plus" className="sm" />
          {t('Add a piece')}
        </button>
      </div>
      {/* The pieces list is the project's summary: a group shown hides it (user 2026-12-06, G-677), Room excepted:
          Room only adds the room tools, so the list stays (flow cost audit 2026-12-08, P3). */}
      {/* With no pieces the empty text stays, whatever group is open. */}
      {(!groupShown || roomMode || project.items.length === 0) && (
        <>
          {project.items.length === 0 ? (
            <p className="empty center">
              <Icon name="project" />
              {t('No pieces yet. Add a cabinet, a corner unit or a desk to start.')}
            </p>
          ) : single ? (
            // One piece selected: its editor replaces the list, which comes back from "All pieces" (ADR-160).
            <nav className="piece-nav" aria-label={t('Pieces')}>
              <button type="button" className="btn ghost sm" onClick={() => select(null)}>
                <Icon name="chevron-left" className="sm" />
                {t('All pieces ({n})', { n: project.items.length })}
              </button>
              <span className="piece-nav-step">
                <button
                  type="button"
                  className="btn icon outline sm"
                  aria-label={t('Previous piece')}
                  disabled={project.items.length < 2}
                  onClick={() => step(-1)}
                >
                  <Icon name="chevron-left" className="sm" />
                </button>
                <span className="num">
                  {at + 1} / {project.items.length}
                </span>
                <button
                  type="button"
                  className="btn icon outline sm"
                  aria-label={t('Next piece')}
                  disabled={project.items.length < 2}
                  onClick={() => step(1)}
                >
                  <Icon name="chevron-right" className="sm" />
                </button>
              </span>
            </nav>
          ) : (
            <ul className="pieces" aria-labelledby="pieces-head">
              {project.items.map((i) => {
                const b = pm?.pieces.find((p) => p.item.id === i.id)?.bounds;
                return (
                  <li key={i.id}>
                    <button
                      type="button"
                      className={`row-btn ${selectedIds.includes(i.id) ? 'on' : ''}`}
                      aria-pressed={selectedIds.includes(i.id)}
                      onClick={(e) =>
                        multi || e.shiftKey || e.ctrlKey || e.metaKey
                          ? toggleItem(i.id)
                          : select(i.id)
                      }
                    >
                      <strong>
                        {i.quantity > 1 ? `${i.quantity} × ` : ''}
                        {tr(i.design.name)}
                      </strong>
                      {b && (
                        <span className="sub num">
                          {t('{w} × {h} × {d} mm', { w: b.w, h: b.h, d: b.d })}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      {!roomMode && (
        <>
          <InGroup g="selection">
            <SelectionCard />
          </InGroup>
          <InGroup g="sizing">
            <SelectionSize />
          </InGroup>
          {item && (
            <section
              className="piece-edit"
              aria-label={t('Selected piece: {name}', { name: tr(item.design.name) })}
            >
              <div className="piece-title">
                <h3>
                  {item.quantity > 1 ? `${item.quantity} × ` : ''}
                  {tr(item.design.name)}
                  <LockChip item={item} />
                </h3>
                {/* Lock keeps the piece where it is (ADR-095); its size and boards stay editable. */}
                <button
                  type="button"
                  className="btn icon outline sm"
                  aria-pressed={isLocked(item)}
                  aria-label={isLocked(item) ? t('Unlock') : t('Lock')}
                  title={
                    isLocked(item)
                      ? t('Let the piece be moved and turned again')
                      : t('Keep the piece where it is: nothing moves or turns it')
                  }
                  onClick={() => setLocked(item.id, !isLocked(item))}
                >
                  <Icon name="lock" className="sm" />
                </button>
                <PieceMenu
                  key={item.id}
                  item={item}
                  onSaved={() => setSavedId(item.id)}
                  onUpdate={item.libraryId ? updateFromLibrary : undefined}
                />
              </div>
              {piece && (
                <p className="hint num piece-floor">
                  {t('{w} × {d} mm of floor, {h} mm high', {
                    w: piece.bounds.w,
                    d: piece.bounds.d,
                    h: piece.bounds.h,
                  })}
                </p>
              )}
              <TemplateNotice item={item} />
              <DiffersFromOriginal item={item} />
              <SetNote item={item} />
              <LinkedCopies item={item} />
              {!(drillId === item.id && insideSelected) && (
                <InGroup g="sizing">
                  <PieceSize
                    // Not the bare item id: ArrangeFields below already uses it in this list (duplicate keys left stale rows).
                    key={`size-${item.id}`}
                    product={item.design.product}
                    onChange={(k, v) => resizeItem(item.id, k, v)}
                    locked={isSizeLocked(item) || !!item.set}
                    lockedKeys={lockedAxes(item)}
                    lockedHint={
                      item.set ? t('A copy of the set-1 piece: change the size there.') : undefined
                    }
                    bind={(k) => ({
                      button: <BindButton itemId={item.id} target={k} />,
                      hint: bindingHint(project, item, k),
                    })}
                  />
                </InGroup>
              )}
              {/* A phone's peek row has Edit already (user 2026-12-07); Contents does not repeat it (audit D6). */}
              {!item.set && !(phone && groupsOn) && (
                <InGroup g="contents">
                  <button
                    type="button"
                    className="btn solid block"
                    onClick={() => editInPlace(item.id)}
                  >
                    <Icon name="pencil" className="sm" />
                    {t('Edit this piece')}
                  </button>
                </InGroup>
              )}
              {groupsOn ? (
                <>
                  <InGroup g="lifecycle">
                    <ArrangeFields key={item.id} item={item} only="copy" />
                  </InGroup>
                  <InGroup g="position">
                    <ArrangeFields key={item.id} item={item} only="turn" />
                  </InGroup>
                </>
              ) : (
                <ArrangeFields key={item.id} item={item} />
              )}
              {libMsg && (
                <p className="hint" role="status">
                  {libMsg}
                </p>
              )}
              {savedId === item.id && <SavedToCatalog />}
              {drillId === item.id && (
                // The piece's own editor, with no "Inside this piece" title (user 2026-12-07).
                <section id="inside-piece" className="inside-piece">
                  {/* Drawer groups (ADR-313): Construction holds these settings, so the dialog's button goes. */}
                  {!groupsOn && (
                    <button
                      type="button"
                      className="btn outline"
                      onClick={() => setPieceSettings(true)}
                    >
                      <Icon name="sliders" className="sm" />
                      {t('Size, boards and construction')}
                    </button>
                  )}
                  <InsideEditor />
                  <PieceSettingsDialog
                    open={pieceSettings}
                    onClose={() => setPieceSettings(false)}
                  />
                </section>
              )}
              {/* The most used group opens with the piece (ADR-160); the toolbar turns it. */}
              <Group
                title={t('Position')}
                openOn={openKey(item.id, positionErrors)}
                drawerGroup="position"
              >
                <GroupErrors messages={positionErrors} />
                <ConnectedTo project={project} id={item.id} />
                <AgainstWall project={project} id={item.id} />
                {blocked && (
                  <p className="hint" role="note">
                    {isLocked(item) ? `${LOCKED_HINT}.` : blocked}{' '}
                    {t(
                      'It stays {x} mm from the left and {z} mm from the back, {side}; turn, place and gap are off until it is unlocked. Its size and boards can still be changed.',
                      { x: item.position.x, z: item.position.z, side: FRONT_SIDE[item.rotationY] },
                    )}
                  </p>
                )}
                {/* Any whole degree, about the piece's centre (ADR-121): folded behind a link so the card stays as
                    ADR-160 left it until the link is used (G-311). */}
                {!blocked && exactAngleFor !== item.id && (
                  <button type="button" className="link" onClick={() => setExactAngleFor(item.id)}>
                    {t('Exact angle…')}
                  </button>
                )}
                {!blocked && exactAngleFor === item.id && (
                  <MmField
                    label={t('Rotation (°)')}
                    unit="°"
                    value={rotationOf(item)}
                    min={0}
                    max={359}
                    step={15}
                    onChange={(v) => setRotation(item.id, v)}
                    info={
                      <InfoTip label={t('About rotation')} align="start">
                        {t(
                          "Whole degrees, 0 to 359, about the piece's centre. Overlaps, the room and door clearances are checked on the turned piece. A piece at an angle is not part of a run, so it gets no shared worktop or plinth.",
                        )}
                      </InfoTip>
                    }
                  />
                )}
                {!blocked && <PlacementFields item={item} />}
                {/* One-tap Move to: walls, ceiling, floor and neighbours, from the piece's own front (ADR-147). */}
                <MoveToButtons key={`move-to-${item.id}`} id={item.id} onlyWorking />
                {item.placement?.kind === 'above' || blocked ? null : left ? (
                  <>
                    <MmField
                      label={t('Gap to {name} on the left', { name: tr(left.item.design.name) })}
                      value={left.gap}
                      min={0}
                      max={POSITION_MAX}
                      onChange={(v) =>
                        setGapMsg({ id: item.id, text: setGap(item.id, v, moveRight) })
                      }
                    />
                    <Toggle
                      label={t('Move the pieces on its right too')}
                      checked={moveRight}
                      onChange={setMoveRight}
                    />
                    {gapMsg.id === item.id && gapMsg.text && (
                      <p className="hint" role="status">
                        {gapMsg.text}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="hint">
                    {t('No piece on its left at this height; set “From left” to place it.')}
                  </p>
                )}
              </Group>
              {(project.definitionLists?.length ?? 0) > 0 && (
                <Group
                  title={t('Definition list')}
                  defaultOpen={!!item.list}
                  drawerGroup="construction"
                >
                  <PieceDefinitionList item={item} />
                </Group>
              )}
              {effectiveSettings(project, item) && (
                <Group title={t('Project settings')} defaultOpen={false} drawerGroup="construction">
                  <PieceProjectSettings item={item} />
                </Group>
              )}
              {/* Rarely used: clearance and merge share one fold; a clearance error opens it (ADR-160, ADR-008). */}
              <Group
                title={t('More: clearance, merge')}
                defaultOpen={false}
                drawerGroup={CLEARANCE_GROUPS}
                openOn={openKey(item.id, clearanceErrors)}
              >
                <h4 className="list-head">{t('Clearance')}</h4>
                <GroupErrors messages={clearanceErrors} />
                <ClearanceFields item={item} />
                <h4 className="list-head">{t('Merge')}</h4>
                <MergeFields item={item} />
                <h4 className="list-head">{t('Split')}</h4>
                <SplitFields item={item} />
              </Group>
            </section>
          )}
          {model3d && <ModelFields item={model3d} />}
          <NewerTemplates items={project.items} />
          <GroupList />
          <ModelList pm={pm} />
          <VariablesStrip />
        </>
      )}
      {/* Drawer groups (ADR-313): Room is a group in the row (user 2026-12-06, G-677), so its switch goes. */}
      {!groupsOn && (
        <button
          type="button"
          className="btn outline room-mode"
          aria-pressed={roomMode}
          title={t('Edit the room and its walls; the piece tools come back when it is off')}
          onClick={() => setRoomMode(!roomMode)}
        >
          <Icon name={roomMode ? 'chevron-left' : 'sliders'} className="sm" />
          {t('Room')}
        </button>
      )}
      <RoomSection open={roomMode} />
      {!roomMode && <ProjectHistory />}
    </div>
  );
}

/**
 * The phone sheet's peek row actions (ADR-160): with one piece selected, edit and duplicate it with the sheet closed;
 * with none, add a piece.
 */
/**
 * Edit this piece without leaving the project (ADR-241, replaces ADR-088's "the only way into the piece editor"): the
 * piece is selected and loaded for edits in place, the phone sheet opens full and its own editor
 * comes into view. The piece editor screen stays one step away under More actions › Open in the piece editor.
 */
function editInPlace(id: string) {
  const st = useDesign.getState();
  if (st.selectedItemId !== id || st.drillItemId !== id || st.selectedItemIds.length !== 1)
    st.selectItem(id);
  useUi.getState().askSheet('full');
  const show = () => document.getElementById('inside-piece')?.scrollIntoView({ block: 'start' });
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(show);
  else show();
}

export function PeekActions({ onAdd, sheetOpen }: { onAdd: () => void; sheetOpen?: boolean }) {
  const project = useDesign((s) => s.project);
  const selectedId = useDesign((s) => s.selectedItemId);
  const count = useDesign((s) => s.selectedItemIds.length);
  const duplicate = useDesign((s) => s.duplicateItem);
  const item = project?.items.find((i) => i.id === selectedId);
  if (!project || count > 1) return null;
  // An open sheet shows the panel's own Add a piece: one Add control at a time.
  if (!item)
    return sheetOpen ? null : (
      <span className="peek-actions">
        <button
          type="button"
          className="btn sm primary"
          aria-label={t('Add a piece to the project')}
          onClick={onAdd}
        >
          <Icon name="plus" className="sm" />
          {t('Add')}
        </button>
      </span>
    );
  const name = tr(item.design.name);
  // With a piece selected: Edit and Duplicate only; Add and Turn left this row (user 2026-12-07).
  return (
    <span className="peek-actions">
      <button
        type="button"
        className="btn icon outline sm"
        aria-label={t('Edit {name}', { name })}
        onClick={() => editInPlace(item.id)}
      >
        <Icon name="pencil" className="sm" />
      </button>
      <button
        type="button"
        className="btn icon outline sm"
        aria-label={t('Duplicate {name}', { name })}
        onClick={() => {
          keepSheetClosedOnce();
          duplicate(item.id);
        }}
      >
        <Icon name="copy" className="sm" />
      </button>
    </span>
  );
}

/** One chip naming what is locked on the piece (ADR-095, ADR-122, ADR-171): "Locked: place, turn, width". */
function LockChip({ item }: { item: ProjectItem }) {
  const what: string[] = [];
  if (isLocked(item)) what.push(t('place@@lock'));
  if (isTurnLocked(item)) what.push(t('turn@@lock'));
  if (isSizeLocked(item)) what.push(t('size@@lock'));
  else
    what.push(
      ...lockedAxes(item).map(
        (a) => ({ width: t('width'), height: t('height'), depth: t('depth') })[a],
      ),
    );
  // Boards and construction locks show too (ADR-244).
  if (item.boardsLocked) what.push(t('boards@@lock'));
  if (item.constructionLocked) what.push(t('construction@@lock'));
  if (!what.length) return null;
  return (
    <span className="chip lock-chip">
      <Icon name="lock" className="sm" />
      {t('Locked: {what}', { what: what.join(', ') })}
    </span>
  );
}

/** What this piece is connected to (ADR-168), each with its kind (ADR-207), under Position. */
function ConnectedTo({ project, id }: { project: Project; id: string }) {
  const names = connectionsOf(project, id).map((c) =>
    c.other
      ? t('{name} ({kind})', { name: tr(pieceName(project, c.other)), kind: kindName(c.kind) })
      : kindName(c.kind, c.wall),
  );
  if (!names.length) return null;
  return (
    <p className="hint connected-to" role="note">
      {t('Connected to {names}', { names: names.join(', ') })}
    </p>
  );
}

/**
 * Against the wall (ADR-207): on when the piece is connected against a wall of the room; it then slides along that
 * wall. Disabled with the reason when its back lies on no wall.
 */
function AgainstWall({ project, id }: { project: Project; id: string }) {
  const setAgainstWall = useDesign((s) => s.setAgainstWall);
  const pieces = useDesign((s) => s.projectModel?.pieces);
  const on = wallsOf(project, id).length > 0;
  const why = useMemo(
    () => (on ? null : wallAgainst(project, id, pieces).reason),
    [project, id, pieces, on],
  );
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="connect-toggle">
      <Toggle
        label={t('Against the wall')}
        checked={on}
        disabled={!!why}
        onChange={(v) => setMsg(setAgainstWall(id, v) || null)}
        info={
          <InfoTip label={t('About against the wall')} align="start">
            {t(
              'The piece stays against its wall: dragging it slides it along the wall. Alt while dragging or Move alone moves it away and takes it off the wall.',
            )}
          </InfoTip>
        }
      />
      {why && <p className="hint">{why}</p>}
      {msg && (
        <p className="hint" role="status">
          {msg}
        </p>
      )}
    </div>
  );
}

/** Asks, then removes a project piece; from More actions and the Delete key (ADR-160). */
export async function askRemove(item: ProjectItem, remove: (id: string) => void) {
  if (
    await askConfirm(
      t('Remove “{name}” from this project? Undo brings it back.', { name: tr(item.design.name) }),
      {
        confirmLabel: t('Remove'),
        danger: true,
        // Enter keeps the piece; removing takes a deliberate tap (ADR-246).
        cancelFirst: true,
      },
    )
  )
    remove(item.id);
}

/**
 * The selected piece's rarely used actions behind ⋯ (ADR-160): Replace…, Save to catalog, Update from saved piece,
 * Lock size, Mirror the run and Remove from project. The dialogs live outside the menu, so closing it keeps them.
 */
function PieceMenu({
  item,
  onSaved,
  onUpdate,
}: {
  item: ProjectItem;
  onSaved: () => void;
  onUpdate?: () => void;
}) {
  const project = useDesign((s) => s.project)!;
  const pm = useDesign((s) => s.projectModel);
  const remove = useDesign((s) => s.removeItem);
  const editItem = useDesign((s) => s.editItem);
  const setSizeLocked = useDesign((s) => s.setSizeLocked);
  const setTurnLocked = useDesign((s) => s.setTurnLocked);
  const setAxisLocked = useDesign((s) => s.setAxisLocked);
  const setBoardsLocked = useDesign((s) => s.setBoardsLocked);
  const setConstructionLocked = useDesign((s) => s.setConstructionLocked);
  const mirrorRun = useDesign((s) => s.mirrorRun);
  const updateProject = useDesign((s) => s.updateProject);
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<'replace' | 'save' | null>(null);
  // The header names the project; a project piece is renamed here (ADR-245).
  const rename = async () => {
    const v = (await askText(t('Name of this piece'), item.design.name))?.trim();
    if (!v || v === item.design.name) return;
    updateProject((p) => ({
      ...p,
      items: p.items.map((i) =>
        i.id === item.id ? { ...i, design: { ...i.design, name: v } } : i,
      ),
    }));
  };
  const [msg, setMsg] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  // The sizes this piece shows (a bed: its mattress; a panel: no depth), for Lock {axis} (ADR-253).
  const lockableAxes = useMemo(() => {
    const bed = bedSizeFields(item.design.product);
    return (bed.length ? bed : sizeFields(item.design.product)).map((f) => f.key);
  }, [item.design.product]);
  const run = useMemo(
    () =>
      touchingRun(
        project,
        item.id,
        pm ? new Map(pm.pieces.map((pc) => [pc.item.id, pc.bounds])) : undefined,
      ),
    [project, pm, item.id],
  );
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: { key: string; stopPropagation: () => void }) => {
      // Esc closes the menu only; the piece stays selected.
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  const pick = (f: () => void) => () => {
    setOpen(false);
    setMsg(null);
    // Back to ⋯ first, so a dialog the choice opens returns focus there.
    trigger.current?.focus();
    f();
  };
  return (
    <div className="piece-menu-wrap" ref={ref}>
      <button
        ref={trigger}
        type="button"
        className="btn icon outline sm"
        aria-label={t('More actions')}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="more" className="sm" />
      </button>
      {open && (
        <div className="piece-menu" role="group" aria-label={t('More actions')}>
          {!item.set && (
            <button type="button" onClick={pick(() => editItem(item.id))}>
              <Icon name="pencil" className="sm" />
              {t('Open in the piece editor')}
            </button>
          )}
          <button type="button" onClick={pick(() => void rename())}>
            <Icon name="pencil" className="sm" />
            {t('Rename…')}
          </button>
          {/* A set copy follows its set-1 piece, so a replacement here would be undone (ADR-167). */}
          {item.set ? (
            <p className="hint">
              {t('A copy of the set-1 piece: replace or update that piece instead.')}
            </p>
          ) : (
            <button type="button" onClick={pick(() => setDialog('replace'))}>
              <Icon name="catalog" className="sm" />
              {t('Replace…')}
            </button>
          )}
          <button type="button" onClick={pick(() => setDialog('save'))}>
            <Icon name="catalog" className="sm" />
            {t('Save to catalog')}
          </button>
          {onUpdate && !item.set && (
            <button type="button" onClick={pick(onUpdate)}>
              <Icon name="refresh" className="sm" />
              {t('Update from saved piece')}
            </button>
          )}
          {/* Lock size keeps its width, height and depth (ADR-122); separate from Lock (placement). */}
          <button
            type="button"
            aria-pressed={isSizeLocked(item)}
            title={
              isSizeLocked(item)
                ? t('Let the piece be resized again')
                : t('Keep its width, height and depth: nothing resizes it')
            }
            onClick={pick(() => setSizeLocked(item.id, !isSizeLocked(item)))}
          >
            <Icon name="lock" className="sm" />
            {isSizeLocked(item) ? t('Unlock size') : t('Lock size')}
          </button>
          {/* Turn and single sizes, one by one (ADR-171). */}
          <button
            type="button"
            aria-pressed={isTurnLocked(item)}
            title={
              isTurnLocked(item)
                ? t('Let the piece be turned again')
                : t('Keep its turn: nothing turns or mirrors it; it still moves')
            }
            onClick={pick(() => setTurnLocked(item.id, !isTurnLocked(item)))}
          >
            <Icon name="lock" className="sm" />
            {isTurnLocked(item) ? t('Unlock turn') : t('Lock turn')}
          </button>
          {/* Boards and construction, each on its own (ADR-211, G-337); size and place stay free. */}
          <button
            type="button"
            aria-pressed={isBoardsLocked(item)}
            title={t('Keep the boards and edge bands of this piece as they are')}
            onClick={pick(() => setBoardsLocked(item.id, !isBoardsLocked(item)))}
          >
            <Icon name="lock" className="sm" />
            {isBoardsLocked(item) ? t('Unlock boards') : t('Lock boards')}
          </button>
          <button
            type="button"
            aria-pressed={isConstructionLocked(item)}
            title={t('Keep how this piece is built as it is')}
            onClick={pick(() => setConstructionLocked(item.id, !isConstructionLocked(item)))}
          >
            <Icon name="lock" className="sm" />
            {isConstructionLocked(item) ? t('Unlock construction') : t('Lock construction')}
          </button>
          {!isSizeLocked(item) &&
            SIZE_AXES.map((axis) => {
              const on = (item.sizeLocks ?? []).includes(axis);
              // Only the sizes the piece shows are offered (ADR-253); a stored lock stays unlockable.
              if (!on && !lockableAxes.includes(axis)) return null;
              const label = { width: t('Width'), height: t('Height'), depth: t('Depth') }[axis];
              return (
                <button
                  key={axis}
                  type="button"
                  aria-pressed={on}
                  aria-label={
                    on ? t('Unlock {axis}', { axis: label }) : t('Lock {axis}', { axis: label })
                  }
                  title={
                    on
                      ? t('Let this size change again')
                      : t('Keep this one size; the other two still change')
                  }
                  onClick={pick(() => setAxisLocked(item.id, axis, !on))}
                >
                  <Icon name="lock" className="sm" />
                  {on ? t('Unlock {axis}', { axis: label }) : t('Lock {axis}', { axis: label })}
                </button>
              );
            })}
          {run.length > 1 && (
            <button
              type="button"
              onClick={pick(() => {
                const res = mirrorRun(item.id);
                setMsg(
                  res.refused ??
                    (res.reasons.length
                      ? t('Moved, nothing to mirror inside: {reasons}.', {
                          reasons: res.reasons.join('; '),
                        })
                      : null),
                );
              })}
            >
              <Icon name="mirror" className="sm" />
              {t('Mirror the run ({n} pieces)', { n: run.length })}
            </button>
          )}
          <hr />
          <button type="button" className="danger" onClick={pick(() => askRemove(item, remove))}>
            <Icon name="trash" className="sm" />
            {t('Remove from project')}
          </button>
        </div>
      )}
      {msg && (
        <p className="hint piece-menu-msg" role="status">
          {msg}
        </p>
      )}
      {dialog === 'replace' && <ReplaceDialog item={item} onClose={() => setDialog(null)} />}
      <SaveToCatalogDialog
        item={item}
        open={dialog === 'save'}
        onClose={() => setDialog(null)}
        onSaved={onSaved}
      />
    </div>
  );
}

/** Error codes about where a piece stands, shown and opened in its Position group (ADR-117, ADR-008). */
const POSITION_ERRORS = new Set([
  'placement-cycle',
  'pieces-overlap',
  'below-floor',
  'outside-room',
  'taller-than-room',
  'hits-obstacle',
]);
/** Error codes about a piece's clearances, shown and opened in its Clearance group (ADR-117, ADR-008). */
const CLEARANCE_ERRORS = new Set(['installation-height']);

/** The messages of the project's error diagnostics about piece `id` with one of `codes`. */
function pieceErrors(
  diagnostics: Diagnostic[] | undefined,
  id: string | null,
  codes: Set<string>,
): string[] {
  if (!diagnostics || !id) return [];
  return diagnostics
    .filter(
      (d) =>
        d.severity === 'error' &&
        codes.has(d.code) &&
        (d.nodeId === id || (d.itemIds?.includes(id) ?? false)),
    )
    .map((d) => d.message);
}

/** Opens a group again for each piece and each new error; empty (stays as the user left it) without errors. */
const openKey = (id: string, errors: string[]) => (errors.length ? [id, ...errors].join('\n') : '');

/** The errors a folded group of the selected piece holds; the group opens itself while there are any. */
function GroupErrors({ messages }: { messages: string[] }) {
  return messages.map((m) => (
    <p key={m} className="field-error" role="alert">
      {m}
    </p>
  ));
}

/** A value set's duplicate (ADR-167): which set, and which set-1 piece it copies. */
function SetNote({ item }: { item: ProjectItem }) {
  const project = useDesign((s) => s.project)!;
  const select = useDesign((s) => s.selectItem);
  if (!item.set) return null;
  const set = project.variableSets?.find((s) => s.id === item.set!.id);
  const of = project.items.find((i) => i.id === item.set!.of);
  return (
    <p className="hint set-note" role="note">
      {t('{set} of {name}', {
        set: set?.name ?? t('Set'),
        name: tr(of?.design.name ?? item.design.name),
      })}
      {'. '}
      {t('Edit the set-1 piece; this copy follows it.')}
      {of && (
        <>
          {' '}
          <button type="button" className="btn sm outline" onClick={() => select(of.id)}>
            {t('Go to it')}
          </button>
        </>
      )}
    </p>
  );
}

/**
 * Linked copies (ADR-111): how many copies share this piece's design, and whether a change reaches all of them.
 */
function LinkedCopies({ item }: { item: ProjectItem }) {
  const project = useDesign((s) => s.project)!;
  const linkAll = useDesign((s) => s.linkAll);
  const setLinkAll = useDesign((s) => s.setLinkAll);
  const linkIdentical = useDesign((s) => s.linkIdentical);
  const n = useMemo(() => linkCount(project, item.id), [project, item.id]);
  // Other pieces identical to this one and not in its link group (ADR-207): one tap links them all.
  const same = useMemo(() => identicalPieces(project, item.id).length, [project, item.id]);
  if (n < 2 && !same) return null;
  return (
    <div className="linked-copies" role="group" aria-label={t('Linked copies')}>
      {n >= 2 && (
        <>
          <p className="hint">
            <strong>{t('Linked: {n} copies', { n })}</strong>.{' '}
            {linkAll
              ? t('A change to this piece changes every copy, inside too.')
              : t('A change to this piece changes it alone and unlinks it.')}
          </p>
          <Toggle label={t('Change all copies')} checked={linkAll} onChange={setLinkAll} />
        </>
      )}
      {same > 0 && (
        <button
          type="button"
          className="btn outline block"
          title={t('These pieces are the same; linked, a change to one changes them all.')}
          onClick={() => linkIdentical(item.id)}
        >
          <Icon name="link" className="sm" />
          {t('Link {n} identical pieces', { n: same })}
        </button>
      )}
    </div>
  );
}

/**
 * Duplicate, turn about the centre and mirror the selected piece (ADR-069), as one toolbar of icons with short labels
 * (ADR-160); Mirror the run is in More actions. Each is one undo step. Keys: Ctrl/Cmd+D duplicates, R / Shift+R turn
 * the piece focused on the plan.
 */
function ArrangeFields({ item, only }: { item: ProjectItem; only?: 'copy' | 'turn' }) {
  const copy = only !== 'turn';
  const turns = only !== 'copy';
  // A phone's peek row has Duplicate already (user 2026-12-07); the Piece group does not repeat it (audit D7).
  const phone = useMediaQuery(PHONE);
  const duplicate = useDesign((s) => s.duplicateItem);
  const addLinked = useDesign((s) => s.addLinkedCopy);
  const turn = useDesign((s) => s.turnItem);
  const mirror = useDesign((s) => s.mirrorItem);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="arrange" role="group" aria-label={t('Arrange this piece')}>
      <div className="arrange-tools">
        {copy && !(phone && only === 'copy') && (
          <button
            type="button"
            className="btn outline"
            title={t('Duplicate (Ctrl+D)')}
            onClick={() => {
              setMsg(null);
              duplicate(item.id);
            }}
          >
            <Icon name="copy" className="sm" />
            <span>{t('Duplicate')}</span>
          </button>
        )}
        {copy && (
          <button
            type="button"
            className="btn outline"
            aria-label={t('Add a linked copy')}
            title={t('A copy that changes with this piece')}
            onClick={() => {
              setMsg(null);
              addLinked(item.id);
            }}
          >
            <Icon name="link" className="sm" />
            <span>{t('Linked')}</span>
          </button>
        )}
        {turns && (
          <button
            type="button"
            className="btn outline"
            aria-label={t('Turn 90° anticlockwise about its centre')}
            title={t('Turn about its centre (R)')}
            onClick={() => setMsg(turn(item.id, 1))}
          >
            <Icon name="turn-left" className="sm" />
            <span>{t('Turn ↺')}</span>
          </button>
        )}
        {turns && (
          <button
            type="button"
            className="btn outline"
            aria-label={t('Turn 90° clockwise about its centre')}
            title={t('Turn about its centre (Shift+R)')}
            onClick={() => setMsg(turn(item.id, -1))}
          >
            <Icon name="turn-right" className="sm" />
            <span>{t('Turn ↻')}</span>
          </button>
        )}
        {turns && (
          <button type="button" className="btn outline" onClick={() => setMsg(mirror(item.id))}>
            <Icon name="mirror" className="sm" />
            <span>{t('Mirror')}</span>
          </button>
        )}
      </div>
      {msg && (
        <p className="hint" role="status">
          {msg}
        </p>
      )}
    </div>
  );
}

/** Merge the selected piece with a cabinet touching it on the left or right (ADR-047). */
function MergeFields({ item }: { item: ProjectItem }) {
  const project = useDesign((s) => s.project)!;
  const merge = useDesign((s) => s.mergeItems);
  const candidates = useMemo(() => mergeCandidates(project, item.id), [project, item.id]);
  return (
    <div className="merge-fields">
      {candidates.length === 0 ? (
        <p className="hint">
          {t(
            'Nothing touches it on the left or right. Set the gap to 0 next to another cabinet to merge the two.',
          )}
        </p>
      ) : (
        candidates.map((c) => (
          <div key={c.item.id}>
            <button
              type="button"
              className="btn outline stack"
              disabled={c.issues.length > 0}
              title={
                c.side === 'right'
                  ? t('Merge with {name} on the right', { name: tr(c.item.design.name) })
                  : t('Merge with {name} on the left', { name: tr(c.item.design.name) })
              }
              onClick={async () => {
                const [l, r] = c.side === 'right' ? [item, c.item] : [c.item, item];
                if (
                  !(await askConfirm(
                    t(
                      'Merge “{a}” and “{b}” into one cabinet? The two sides that meet become one divider; each keeps its contents and fronts. Undo brings the two pieces back.',
                      { a: tr(l.design.name), b: tr(r.design.name) },
                    ),
                    { confirmLabel: t('Merge') },
                  ))
                )
                  return;
                merge(item.id, c.item.id);
              }}
            >
              <span className="lbl">
                {c.side === 'right' ? t('Merge with right piece') : t('Merge with left piece')}
              </span>{' '}
              <span className="sub">{tr(c.item.design.name)}</span>
            </button>
            {c.issues.length > 0 && (
              <ul className="hint" role="note">
                {c.issues.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            )}
          </div>
        ))
      )}
    </div>
  );
}

/** Split the selected cabinet into two at one of its top-level dividers or fixed shelves. */
function SplitFields({ item }: { item: ProjectItem }) {
  const split = useDesign((s) => s.splitItem);
  const issues = useMemo(() => splitIssues(item), [item]);
  const points = useMemo(() => splitPoints(item), [item]);
  if (points.length === 0)
    return (
      <p className="hint">
        {t('It has no divider or fixed shelf across the whole piece to split at.')}
      </p>
    );
  return (
    <div className="merge-fields">
      {points.map((sp) => {
        const label =
          sp.axis === 'x'
            ? t('Split at divider {n}: {a} left, {b} right', {
                n: sp.index + 1,
                a: sp.first,
                b: sp.second,
              })
            : t('Split at fixed shelf {n}: {a} top, {b} bottom', {
                n: sp.index + 1,
                a: sp.first,
                b: sp.second,
              });
        return (
          <button
            key={sp.index}
            type="button"
            className="btn outline stack"
            disabled={issues.length > 0}
            onClick={async () => {
              if (
                !(await askConfirm(
                  t(
                    'Split “{name}” into two pieces? The divider goes and each piece gets its own board there; the outside size stays the same. Undo brings the piece back.',
                    { name: tr(item.design.name) },
                  ),
                  { confirmLabel: t('Split') },
                ))
              )
                return;
              split(item.id, sp.index);
            }}
          >
            <span className="lbl">{label}</span>
          </button>
        );
      })}
      {issues.length > 0 && (
        <ul className="hint" role="note">
          {issues.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

type PlacementKind = Placement['kind'] | 'free';

/** Where the selected piece sits: on the floor, on the wall, on or above another piece, or anywhere (ADR-031). */
function PlacementFields({ item }: { item: ProjectItem }) {
  const project = useDesign((s) => s.project)!;
  const updateItem = useDesign((s) => s.updateItem);
  // A refused change is said here, under the fields it came from (ADR-244, ADR-250), not only on the plan.
  const [refused, setRefused] = useState<{ id: string; text: string } | null>(null);
  const update = (id: string, patch: Partial<ProjectItem>) => {
    const why = updateItem(id, patch);
    setRefused(why ? { id, text: why } : null);
  };
  const bases = useMemo(() => placementBases(project, item.id), [project, item.id]);
  const pl = item.placement;
  const kind: PlacementKind = pl?.kind ?? 'free';
  const pos = item.position;
  const setPlacement = (next: PlacementKind) => {
    if (next === 'free') {
      update(item.id, { placement: undefined });
      return;
    }
    if (next === 'floor') update(item.id, { placement: { kind: 'floor' } });
    else if (next === 'wall')
      update(item.id, {
        placement: { kind: 'wall', height: pos.y > 0 ? pos.y : DEFAULT_MOUNT_HEIGHT },
      });
    else if (bases.length)
      update(item.id, { placement: { kind: 'above', baseId: bases[0].id, gap: 0, offsetX: 0 } });
  };
  // A bound axis follows its variable (ADR-166): the field is off and says what it follows.
  const hint = (target: string) => bindingHint(project, item, target);
  const xzFields = (
    <>
      <MmField
        label={t('From left')}
        value={pos.x}
        min={POSITION_MIN}
        max={POSITION_MAX}
        onChange={(v) => update(item.id, { position: { ...pos, x: v } })}
        disabled={!!hint('x')}
        hint={hint('x')}
        trailing={<BindButton itemId={item.id} target="x" />}
      />
      <MmField
        label={t('From back')}
        value={pos.z}
        min={POSITION_MIN}
        max={POSITION_MAX}
        onChange={(v) => update(item.id, { position: { ...pos, z: v } })}
        disabled={!!hint('z')}
        hint={hint('z')}
        trailing={<BindButton itemId={item.id} target="z" />}
      />
    </>
  );
  const xz = <div className="dims2">{xzFields}</div>;
  return (
    <>
      <Segmented<PlacementKind>
        label={t('Placed')}
        value={kind}
        onChange={setPlacement}
        options={placementOptions(bases.length > 0)}
      />
      {kind === 'floor' && xz}
      {kind === 'wall' && pl?.kind === 'wall' && (
        <>
          {xz}
          <MmField
            label={t('Underside above the floor')}
            value={pl.height}
            min={0}
            max={POSITION_MAX}
            onChange={(v) => update(item.id, { placement: { ...pl, height: v } })}
            disabled={!!hint('mountHeight')}
            hint={hint('mountHeight')}
            trailing={<BindButton itemId={item.id} target="mountHeight" />}
          />
        </>
      )}
      {kind === 'above' && pl?.kind === 'above' && (
        <>
          <Select
            label={t('On or above')}
            value={pl.baseId}
            options={bases.map((b) => ({ value: b.id, label: tr(b.design.name) }))}
            onChange={(v) => update(item.id, { placement: { ...pl, baseId: v } })}
            info={
              <InfoTip label={t('About on or above')} align="start">
                {t('Backs line up; it moves with the piece below.')}
              </InfoTip>
            }
          />
          <div className="dims2">
            <MmField
              label={t('Gap above it')}
              value={pl.gap}
              min={0}
              max={3000}
              onChange={(v) => update(item.id, { placement: { ...pl, gap: v } })}
              hint={t('0 = stands on it')}
            />
            <MmField
              label={t('From its left edge')}
              value={pl.offsetX}
              min={-5000}
              max={5000}
              onChange={(v) => update(item.id, { placement: { ...pl, offsetX: v } })}
            />
          </div>
        </>
      )}
      {kind === 'free' && (
        <div className="dims3">
          {xzFields}
          <MmField
            label={t('Above floor')}
            value={pos.y}
            min={0}
            max={POSITION_MAX}
            onChange={(v) => update(item.id, { position: { ...pos, y: v } })}
            disabled={!!hint('y')}
            hint={hint('y')}
            trailing={<BindButton itemId={item.id} target="y" />}
          />
        </div>
      )}
      {refused?.id === item.id && (
        <p className="hint" role="status">
          {refused.text}
        </p>
      )}
    </>
  );
}

/** The project drawing: the plan from above, and the whole room seen from the front below it. */
export function PlanView({ fronts, card }: { fronts?: boolean; card?: boolean }) {
  const pm = useDesign((s) => s.projectModel);
  const ref = useRef<HTMLDivElement>(null);
  const drawing = useDesign((s) => s.drawingRoom);
  const hasRoom = useDesign((s) => !!s.project?.room);
  const finishDraw = useDesign((s) => s.finishDrawRoom);
  const cancelDraw = useDesign((s) => s.cancelDrawRoom);
  // Setting the plan picture's scale (ADR-208): two taps on the plan.
  const scaling = useDesign((s) => s.scalingPlan);
  const scaleSame = useDesign((s) => s.scaleSamePoint);
  const cancelScale = useDesign((s) => s.cancelScalePlan);
  const hasPicture = useDesign((s) => !!s.project?.planPicture);
  useEffect(() => {
    if (drawing) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [drawing]);
  // A check tapped under Checks (ADR-071): bring the plan, with the problem and its repairs, into view.
  const problem = useFocusedProblem();
  const tapped = useProblem((s) => s.tapped);
  const seenTap = useRef(tapped);
  useEffect(() => {
    if (tapped === seenTap.current) return;
    seenTap.current = tapped;
    ref.current?.scrollIntoView({ block: 'start' });
  }, [tapped]);
  // With the piece list open the plan is shown even when empty: items are dropped onto it (ADR-094).
  const listOpen = usePieceList((s) => s.open);
  if (
    !pm ||
    (!pm.pieces.length && !pm.models.length && !hasRoom && !hasPicture && !drawing && !listOpen)
  )
    return (
      <div className="no-3d">
        <p>{t('Add pieces to see them on the plan.')}</p>
      </div>
    );
  return (
    <div className={`plan-views ${drawing || scaling ? 'placing' : ''}`} ref={ref}>
      {scaling && (
        <div className="place-banner" role="status">
          <span>
            {t('Tap a corner of the plan, then the other end of a wall you know.')}{' '}
            {t('{n} of 2', { n: scaling.length })}
            {scaleSame ? ` ${t('Tap a different point.')}` : ''}
          </span>
          <button type="button" className="btn sm ghost" onClick={cancelScale}>
            {t('Cancel')}
          </button>
        </div>
      )}
      {drawing && (
        <div className="place-banner" role="status">
          <span>
            {t(
              'Tap the corners of the room, going round it ({n} so far). Walls snap along the room.',
              { n: drawing.length },
            )}
          </span>
          <button
            type="button"
            className="btn sm"
            disabled={drawing.length < 3}
            onClick={finishDraw}
          >
            {t('Close the room')}
          </button>
          <button type="button" className="btn sm ghost" onClick={cancelDraw}>
            {t('Cancel')}
          </button>
        </div>
      )}
      {problem && !drawing && <ProblemBanner problem={problem} />}
      <RoomPlan pm={pm} problem={problem} fronts={fronts} />
      {/* While a problem is shown the plan takes the room the front view had (ADR-071). */}
      {(pm.pieces.length > 0 || pm.models.length > 0) && !(problem && !drawing) && (
        <RoomFront pm={pm} card={card} />
      )}
    </div>
  );
}

/**
 * Top-down plan of the room: x to the right, the back wall at the top. Tap a piece to select it; drag it, or use
 * the arrow keys on it, to move it (ADR-065).
 */
/** Choose a starting piece or a saved piece to add to the project. */
export function AddPieceList({
  onDone,
  onBrowse,
  onWizard,
  drag,
}: {
  onDone: () => void;
  onBrowse?: () => void;
  /** "New piece, step by step": the wizard, adding its piece to this project (ADR-107). */
  onWizard?: () => void;
  /** Items can also be dragged onto the plan (ADR-094: the piece list beside the plan). */
  drag?: boolean;
}) {
  const addPiece = useDesign((s) => s.addPiece);
  // A click that ends a drag from the list is not also a tap-pick (ADR-094).
  const add = (d: Design, libraryId?: string) => {
    if (drag && consumeDragClick()) return false;
    addPiece(d, libraryId);
    return true;
  };
  const [saved, setSaved] = useState<(DesignListing & { design: Design })[]>([]);
  // Another account's pieces are hidden in every list, never removed (ADR-142).
  const hidden = useAccount((s) => s.hidden);
  const shown = saved.filter((r) => !hidden.has(`designs:${r.id}`));
  // A read the device refuses is said, not shown as an empty list (ADR-261).
  const [readFailed, setReadFailed] = useState(false);
  useEffect(() => {
    listDesigns()
      // A row the app cannot read is not offered to add (G-493).
      .then((r) => setSaved(r.filter(readableDesign)))
      .catch(() => {
        setSaved([]);
        setReadFailed(true);
      });
  }, []);
  // Saved project templates go in as a block of pieces (ADR-123, research "paste ensemble").
  const insertTemplate = useDesign((s) => s.insertTemplate);
  const project = useDesign((s) => s.project);
  const [projectTemplates, setProjectTemplates] = useState<ProjectTemplate[]>([]);
  useEffect(() => {
    listProjectTemplates()
      .then(setProjectTemplates)
      .catch(() => {
        setProjectTemplates([]);
        setReadFailed(true);
      });
  }, []);
  return (
    <>
      {readFailed && (
        <p className="alert error" role="alert">
          {t('Saved work could not be read from this browser.')}
        </p>
      )}
      {onWizard && (
        <RowButton
          onClick={() => {
            onDone();
            onWizard();
          }}
          icon="plus"
          heading={t('New piece, step by step')}
          sub={t('The wizard; the piece is saved on this device and added to this project.')}
        />
      )}
      <StartFrom
        onPick={(d) => {
          if (add(d)) onDone();
        }}
        onBrowse={onBrowse}
        dragFor={
          drag
            ? (make) =>
                dragSource(() => {
                  const design = make();
                  return design ? { design } : null;
                })
            : undefined
        }
      />
      <MyModels onDone={onDone} />
      {shown.length > 0 && (
        <>
          <h3 className="list-head">{t('Your saved pieces')}</h3>
          <ul className="template-list">
            {shown.map((r) => (
              <li key={r.id}>
                <RowButton
                  {...(drag ? dragSource(() => ({ design: r.design, libraryId: r.id })) : {})}
                  onClick={() => {
                    if (add(r.design, r.id)) onDone();
                  }}
                  icon={templateGlyph(r.design.product.kind)}
                  heading={r.name}
                  sub={t('A copy is added; “Update from saved piece” pulls later changes.')}
                />
              </li>
            ))}
          </ul>
        </>
      )}
      {projectTemplates.length > 0 && (
        <>
          <h3 className="list-head" id="project-templates-head">
            {t('Project templates')}
          </h3>
          <ul className="template-list" aria-labelledby="project-templates-head">
            {projectTemplates.map((tpl) => (
              <li key={tpl.id}>
                <RowButton
                  onClick={() => {
                    // A variable the project already has keeps its value; the inserted pieces follow it (ADR-170).
                    const kept = project ? keptVariables(project, tpl) : [];
                    // A wall connection to a wall this room lacks is dropped (ADR-207); the notice says so.
                    const dropped = project ? droppedWallConnections(project, tpl) : 0;
                    if (!insertTemplate(tpl).length) return;
                    const notes = [
                      ...(kept.length
                        ? [
                            t('Kept the project’s {names}; the inserted pieces follow it.', {
                              names: kept.map((n) => `“${n}”`).join(', '),
                            }),
                          ]
                        : []),
                      ...(dropped
                        ? [
                            t(
                              '{n|# wall connection was|# wall connections were} left out: this room has no such wall.',
                              { n: dropped },
                            ),
                          ]
                        : []),
                    ];
                    if (notes.length)
                      useUi.getState().setNotice({ ok: true, text: notes.join(' ') });
                    onDone();
                  }}
                  icon="project"
                  heading={tpl.name}
                  sub={t('{n|# piece|# pieces}, added together; tap the plan to place them.', {
                    n: tpl.items.length,
                  })}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/**
 * Worktop, plinth, fillers and cover panels along runs of base units (ADR-036, ADR-054): suggested, listed with a
 * reason, removable; kept up to date when pieces change (ADR-061).
 */
function RunParts() {
  const project = useDesign((s) => s.project)!;
  const suggestParts = useDesign((s) => s.suggestRunParts);
  const removeRunPart = useDesign((s) => s.removeRunPart);
  const setRunSettings = useDesign((s) => s.setRunSettings);
  const parts = project.runParts ?? [];
  const removed = project.runPartsRemoved ?? [];
  const settings = project.runSettings;
  const asked = useDesign((s) => s.projectModel?.diagnostics);
  const notes = useMemo(
    () =>
      (parts.length || settings?.auto ? planRuns(project).notes : []).filter(
        // Requests that could not be made are listed with a way to remove them (ADR-075).
        (n) => !asked?.some((d) => d.code === 'run-request' && d.message === n),
      ),
    [project, parts.length, settings?.auto, asked],
  );
  const suggest = async () => {
    if (
      (parts.length || removed.length) &&
      !(await askConfirm(
        t('Suggest the run parts again for where the pieces are now? Parts you removed come back.'),
        { confirmLabel: t('Suggest again') },
      ))
    )
      return;
    suggestParts();
  };
  return (
    <section className="section run-parts" aria-label={t('Run parts')}>
      <div className="card-title">
        <span className="info-row">
          <span>{t('Run parts')}</span>
          <InfoTip label={t('About run parts')} align="start">
            {t(
              'For rows of base units side by side: one worktop, a filler in each gap, a cover panel on each open end, and one plinth along the run when the cabinets stand on their bottoms (it replaces their own plinths). Add a worktop over chosen pieces, or a crown, pelmet or ceiling filler over wall and tall units.',
            )}
          </InfoTip>
        </span>
      </div>
      {parts.length > 0 && (
        <ul className="run-list">
          {parts.map((rp) => (
            <li key={rp.id}>
              <span>
                <strong>{tr(rp.label)}</strong>{' '}
                <span className="num">
                  {rp.box.w} × {rp.box.h} × {rp.box.d}
                </span>
                <span className="sub">
                  {tr(rp.reason)}
                  {rp.changed ? ` · ${t('updated: {what}', { what: tr(rp.changed) })}` : ''}
                </span>
              </span>
              <button
                type="button"
                className="btn icon ghost sm"
                aria-label={t('Remove {name}', { name: tr(rp.label) })}
                onClick={() => removeRunPart(rp.id)}
              >
                <Icon name="trash" />
              </button>
              {rp.kind === 'worktop' && <WorktopOverhang part={rp} />}
              {rp.kind === 'worktop' && <WorktopEdgeEdit part={rp} />}
              {(rp.kind === 'crown' || rp.kind === 'pelmet') && <TrimEdit part={rp} />}
            </li>
          ))}
        </ul>
      )}
      {notes.map((n) => (
        <p key={n} className="hint warn">
          {n}
        </p>
      ))}
      {!project.items.length && (
        <p id="run-parts-why" className="hint">
          {t('Add a piece first: run parts are made over pieces.')}
        </p>
      )}
      <WorktopCorners />
      <AskRunParts />
      <RunHandlesAndSinks />
      {removed.length > 0 && (
        <p className="hint">
          {t('{n|# removed part stays|# removed parts stay} removed.', { n: removed.length })}
        </p>
      )}
      <MmField
        label={t('Scribe allowance for fillers')}
        value={settings?.scribe ?? 0}
        min={0}
        max={200}
        onChange={(v) => setRunSettings({ scribe: v })}
        hint={t('Cut fillers this much wider to scribe them to fit; 0 = exact')}
      />
      {(parts.length > 0 || settings?.auto) && (
        <Toggle
          label={t('Keep run parts up to date')}
          checked={!!settings?.auto}
          onChange={(v) => setRunSettings({ auto: v })}
        />
      )}
      <button
        type="button"
        className="btn outline block"
        onClick={suggest}
        disabled={!project.items.length}
        title={t('Suggest worktop, plinth, fillers and covers')}
      >
        <Icon name="refresh" className="sm" />
        {parts.length ? t('Suggest again') : t('Suggest run parts')}
      </button>
    </section>
  );
}

const SHAPES: { value: RoomShape; label: string }[] = [
  { value: 'rectangle', label: t('Rectangle') },
  { value: 'l-shape', label: t('L-shape') },
  { value: 'u-shape', label: t('U-shape') },
  { value: 'alcove', label: t('Alcove') },
];
/** The room (ADR-058/0056): shape and walls, height, doors, windows and obstacles, checked against the pieces. */
/** The room's editor. Closed (Room mode off, N474) it shows only its warnings, never the fields. */
function RoomSection({ open }: { open: boolean }) {
  const project = useDesign((s) => s.project)!;
  const pm = useDesign((s) => s.projectModel);
  const setRoom = useDesign((s) => s.setRoom);
  const startDraw = useDesign((s) => s.startDrawRoom);
  const room = project.room;
  const [shapeChoice, setShape] = useState<RoomShape>('rectangle');
  const shape = room?.shape?.kind ?? shapeChoice;
  // Sizes typed for this project; until then they follow the pieces.
  const [typed, setTyped] = useState<{ id: string; sizes: ShapeSizes } | null>(null);
  const sizes = typed?.id === project.id ? typed.sizes : suggestRoomSize(pm?.pieces ?? []);
  const [walking, setWalking] = useState(false);
  const [scanning, setScanning] = useState(false);
  type Scanned = {
    file: string;
    room: Room;
    scene: Parameters<typeof holdScan>[2];
    rotationDeg: number;
    straightened: { wall: number; deg: number }[];
    wallPictures: boolean;
    source: 'walls' | 'floor';
    sliceMm: number | null;
    warnings: string[];
    openings: Extract<ScanResult, { ok: true }>['openings'];
  };
  // A preview or its problems belong to one project and one room: they show only while both are unchanged, and a read
  // that finishes after either changed is dropped.
  const [scan, setScan] = useState<{
    id: string;
    room: Room | undefined;
    scanned: Scanned | null;
    problems: string[];
  } | null>(null);
  const live = scan && scan.id === project.id && scan.room === room ? scan : null;
  const scanned = live?.scanned ?? null;
  const scanProblems = live?.problems ?? [];
  const scanToken = useRef(0);
  // Walls drawn from the model after "Use this room": progress and the reason each failed wall gives. A project switch
  // or unmount stops the loop (the stale checks, as in WallBackground).
  // Kept with their project id, so another project's room section never shows them.
  const [wallRunState, setWallRun] = useState<{ id: string; n: number; of: number } | null>(null);
  const [wallProblemState, setWallProblems] = useState<{ id: string; list: string[] }>({
    id: '',
    list: [],
  });
  const wallRun = wallRunState?.id === project.id ? wallRunState : null;
  const wallProblems = wallProblemState.id === project.id ? wallProblemState.list : [];
  const wallRunToken = useRef(0);
  useEffect(
    () => () => {
      wallRunToken.current++;
    },
    [],
  );
  const drawAllWalls = async () => {
    const projectId = project.id;
    const made = t('Room made from the 3D model.');
    const now = useDesign.getState().project?.room;
    const held = now && heldScanFor(projectId, now);
    if (!now || !held) {
      useUi.getState().setNotice({
        ok: false,
        text: `${made} ${t('The wall pictures were not drawn because the model is no longer held for this room.')}`,
      });
      return;
    }
    const token = ++wallRunToken.current;
    const stale = () =>
      token !== wallRunToken.current || useDesign.getState().project?.id !== projectId;
    setWallProblems({ id: projectId, list: [] });
    const r = await wallsFromModel(projectId, now, held, stale, (n, of) =>
      setWallRun({ id: projectId, n, of }),
    );
    if (token === wallRunToken.current) setWallRun(null);
    // The reasons of the walls that failed stay visible even when the run stopped.
    setWallProblems({ id: projectId, list: r.problems });
    if (r.stopped) {
      useUi.getState().setNotice({
        ok: false,
        text: `${t('The wall pictures were not drawn because the room changed.')} ${
          r.done.length
            ? t('Drawn before that: {walls}.', {
                walls: r.done.map((w) => t('Wall {n}', { n: w })).join(', '),
              })
            : t('None were drawn before that.')
        }`,
      });
      return;
    }
    useUi.getState().setNotice({
      ok: r.drawn === r.total,
      text: [
        made,
        t('{n} of {m} wall pictures drawn.', { n: r.drawn, m: r.total }),
        ...r.notes,
      ].join(' '),
    });
  };
  const latest = useRef({ id: project.id, room });
  useEffect(() => {
    latest.current = { id: project.id, room };
  });
  const scanInput = useRef<HTMLInputElement>(null);
  // A 3D model as the room: read lazily, measured and shown; the room is made only when the user confirms.
  const readScan = async (file: File) => {
    const from = { id: project.id, room };
    const token = ++scanToken.current;
    setScanning(true);
    setScan(null);
    let bytes: ArrayBuffer | undefined;
    let problems: string[] = [];
    let result: Awaited<ReturnType<typeof import('../persist/gltfRoom').scanToRoom>> | undefined;
    // Refuse an oversize file before reading it into memory.
    if (file.size > MODEL_LIMITS.bytes)
      problems = [
        t('{name} is {size} MB; the limit is {limit} MB.', {
          name: file.name,
          size: formatNumber(file.size / 1024 / 1024, 1),
          limit: MODEL_LIMITS.bytes / 1024 / 1024,
        }),
      ];
    else
      try {
        bytes = await file.arrayBuffer();
      } catch {
        problems = [t('{file} could not be read as a 3D model.', { file: file.name })];
      }
    if (bytes) {
      try {
        const { scanToRoom } = await import('../persist/gltfRoom');
        result = await scanToRoom(bytes, file.name);
      } catch (e) {
        console.error('room scan failed', e);
        problems = [
          t(
            'The 3D model could not be turned into a room. Try another .glb or .gltf file, or draw the room.',
          ),
        ];
      }
    }
    if (token !== scanToken.current) return;
    setScanning(false);
    if (latest.current.id !== from.id || latest.current.room !== from.room) return;
    setScan({
      ...from,
      scanned: result?.ok ? { file: file.name, ...result } : null,
      problems: result && !result.ok ? result.problems : problems,
    });
  };
  const wallPick = useDesign((s) => s.roomWall);
  const pickWall = useDesign((s) => s.selectRoomWall);
  const make = (sh: RoomShape, sz: ShapeSizes) => {
    const outline = shapeOutline(sh, sz);
    // Everything else the room holds stays; wall finishes only for walls the new outline has.
    const { walls, ...kept } = room ?? { height: DEFAULT_ROOM_HEIGHT, features: [] };
    setRoom({
      ...kept,
      outline,
      shape: { kind: sh, sizes: sz },
      ...keepWallFinishes(walls, outline),
    });
  };
  const shown = room?.shape?.sizes ?? sizes;
  const setSize = (k: keyof ShapeSizes, v: number) => {
    const next = { ...shown, [k]: v };
    setTyped({ id: project.id, sizes: next });
    if (room) make(shape, next);
  };
  const issues = room ? outlineIssues(room.outline) : [];
  // A ready shape's sizes are checked by field and named there (ADR-193 item 2, ADR-257); the outline is still set.
  const sizeIssues = room?.shape ? checkRoomSizes(shape, shown, room.height) : [];
  const sizeError = (f: string) =>
    sizeIssues
      .filter((i) => i.field === f)
      .map((i) => i.message)
      .join(' ') || undefined;
  const walls = room ? room.outline.map((_, i) => i) : [];
  // Room mode is the fold now (N474): its body is a plain block there.
  const flat = open;
  const Fold = flat ? 'div' : 'details';
  const Sum = flat ? 'div' : 'summary';
  const importButton = (
    <>
      <input
        ref={scanInput}
        type="file"
        accept=".glb,model/gltf-binary"
        hidden
        aria-label={t('3D model file for the room')}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void readScan(f);
        }}
      />
      <button
        type="button"
        className="btn ghost"
        disabled={scanning}
        onClick={() => scanInput.current?.click()}
      >
        <Icon name="upload" className="sm" />
        {scanning ? t('Reading the 3D model…') : t('Import room from 3D model')}
      </button>
    </>
  );
  const importResult = (
    <>
      {scanProblems.map((p, k) => (
        <ErrorAlert key={`${k}-${p}`} message={p} />
      ))}
      {scanned && (
        <div className="room-scan" role="group" aria-label={t('Room from the 3D model')}>
          <p>
            {t('{file}: {w} × {d} × {h} mm', {
              file: scanned.file,
              w: Math.max(...scanned.room.outline.map((p) => p[0])),
              d: Math.max(...scanned.room.outline.map((p) => p[1])),
              h: scanned.room.height,
            })}
          </p>
          <p className="hint">
            {scanned.source === 'floor'
              ? t(
                  "Taken from the model's floor. Walls are straight lines; wall thickness is ignored.",
                )
              : t(
                  "Measured from the model's walls {n} mm above the floor. Walls are straight lines; wall thickness is ignored.",
                  { n: scanned.sliceMm ?? 0 },
                )}
          </p>
          {scanned.source === 'floor' && (
            <p className="hint warn">
              {t(
                'The walls of the model do not close, so the outline was taken from its floor. Check the sizes before you use it.',
              )}
            </p>
          )}
          {scanned.warnings.map((w, k) => (
            <p key={`${k}-${w}`} className="hint warn">
              {w}
            </p>
          ))}
          {scanned.openings.failed ? (
            <p className="hint warn" role="status">
              {t('The search for doors and windows failed.')}
            </p>
          ) : (
            <p>
              {scanned.wallPictures
                ? t('{d|# door|# doors} and {w|# window|# windows} found in the model.', {
                    d: scanned.openings.doors,
                    w: scanned.openings.windows,
                  })
                : t(
                    'No doors or windows were looked for: the model could not be matched to this room.',
                  )}
            </p>
          )}
          {scanned.openings.rejected > 0 && (
            <p className="hint warn">
              {t(
                '{n|# shape looked like an opening but was not a clear rectangle.|# shapes looked like openings but were not clear rectangles.}',
                { n: scanned.openings.rejected },
              )}
            </p>
          )}
          {scanned.openings.unread > 0 && (
            <p className="hint warn">
              {t(
                '{n|# wall could not be searched for openings.|# walls could not be searched for openings.}',
                {
                  n: scanned.openings.unread,
                },
              )}
            </p>
          )}
          {scanned.openings.dropped.map((d, k) => (
            <p key={`${k}-${d}`} className="hint warn">
              {d}
            </p>
          ))}
          {scanned.wallPictures && (
            <p className="hint">
              {t(
                'Wall pictures are drawn from the shapes and colours of the model, because a 3D file carries no images.',
              )}
            </p>
          )}
          {scanned.straightened.map((w) => (
            <p key={w.wall} className="hint warn">
              {t('Wall {n} turned {a}° onto its axis.', { n: w.wall, a: w.deg })}
            </p>
          ))}
          {!scanned.wallPictures && (
            <p className="hint">
              {t(
                "The model's walls cannot be matched to this room, so wall pictures from it are not offered.",
              )}
            </p>
          )}
          <div className="split-actions">
            <button
              type="button"
              className="btn"
              onClick={async () => {
                // An existing room is replaced only on the user's word (G-630).
                if (
                  room &&
                  !(await askConfirm(
                    t(
                      'Replace the room with the one from the 3D model? Its doors, windows, outlets and backgrounds go too. The pieces stay.',
                    ),
                    { confirmLabel: t('Replace'), danger: true },
                  ))
                )
                  return;
                setRoom(scanned.room);
                if (scanned.wallPictures)
                  holdScan(project.id, scanned.room, scanned.scene, scanned.rotationDeg);
                setScan(null);
                setWallProblems({ id: project.id, list: [] });
                if (scanned.wallPictures) void drawAllWalls();
                else
                  useUi.getState().setNotice({
                    ok: true,
                    text: t('Room made from the 3D model.'),
                  });
              }}
            >
              {t('Use this room')}
            </button>
            <button type="button" className="btn ghost" onClick={() => setScan(null)}>
              {t('Cancel')}
            </button>
          </div>
        </div>
      )}
    </>
  );
  // Closed: the warnings stay in sight (ADR-008), the fields do not.
  if (!open) {
    if (!wallRun && wallProblems.length === 0 && scanProblems.length === 0 && issues.length === 0)
      return null;
    return (
      <section className="section room" aria-label={t('Room')}>
        {wallRun && (
          <p className="hint" role="status">
            {t('Drawing wall {n} of {m}', { n: wallRun.n, m: wallRun.of })}
          </p>
        )}
        {[...scanProblems, ...wallProblems].map((p, k) => (
          <ErrorAlert key={`${k}-${p}`} message={p} />
        ))}
        {issues.map((m) => (
          <p key={m} className="hint warn">
            {m}
          </p>
        ))}
      </section>
    );
  }
  return (
    <section className="section room" aria-label={t('Room')}>
      {walking && <WalkWalls start={sizes} onDone={() => setWalking(false)} />}
      {!room ? (
        // Not set: one hint and the two ways in (ADR-160); the shape is chosen once the room exists.
        <>
          <div className="card-title">
            <span>{t('Room')}</span>
          </div>
          <p className="hint">
            {t(
              'Add the room to check the pieces against its walls, doors, windows, obstacles, pipes and outlets.',
            )}
          </p>
          <div className="split-actions">
            <button type="button" className="btn outline" onClick={() => make(shape, sizes)}>
              <Icon name="plus" className="sm" />
              {t('Add the room')}
            </button>
            <button type="button" className="btn ghost" onClick={startDraw}>
              <Icon name="pencil" className="sm" />
              {t('Draw the room')}
            </button>
            <button type="button" className="btn ghost" onClick={() => setWalking(true)}>
              <Icon name="sliders" className="sm" />
              {t('Type the walls')}
            </button>
            {importButton}
          </div>
          {importResult}
        </>
      ) : (
        <>
          {/* Set once, edited rarely: a closed fold whose summary names the room (ADR-160). Wall warnings stay
              outside it. */}
          {wallRun && (
            <p className="hint" role="status">
              {t('Drawing wall {n} of {m}', { n: wallRun.n, m: wallRun.of })}
            </p>
          )}
          {wallProblems.map((p, k) => (
            <ErrorAlert key={`${k}-${p}`} message={p} />
          ))}
          <Fold className={`group room-fold${flat ? ' flat' : ''}`}>
            <Sum className={flat ? 'group-title' : undefined}>
              <span className="room-sum">
                <span className="card-title">
                  <span>{t('Room')}</span>
                </span>
                <strong className="num">
                  {room.shape
                    ? t('{shape} · {w} × {d} × {h} mm', {
                        shape: SHAPES.find((x) => x.value === room.shape!.kind)?.label ?? '',
                        w: room.shape.sizes.width,
                        d: room.shape.sizes.depth,
                        h: room.height,
                      })
                    : t('Drawn wall by wall · {h} mm high', { h: room.height })}
                </strong>
                <span className="hint">
                  {t('{w|# wall|# walls} · {n|# item|# items}', {
                    w: room.outline.length,
                    n: room.features.length,
                  })}
                </span>
              </span>
              {!flat && <Icon name="chevron-down" className="chev" />}
            </Sum>
            <div className="group-body">
              {room.shape ? (
                <>
                  <Segmented<RoomShape>
                    label={t('Shape')}
                    value={shape}
                    options={SHAPES}
                    onChange={(v) => {
                      setShape(v);
                      make(v, shown);
                    }}
                  />
                  <div className="room-sizes">
                    <MmField
                      label={t('Room width')}
                      value={shown.width}
                      min={500}
                      max={30000}
                      onChange={(v) => setSize('width', v)}
                      error={sizeError('width')}
                    />
                    <MmField
                      label={t('Room depth')}
                      value={shown.depth}
                      min={500}
                      max={30000}
                      onChange={(v) => setSize('depth', v)}
                      error={sizeError('depth')}
                    />
                    {shape !== 'rectangle' && (
                      <>
                        <MmField
                          label={
                            shape === 'alcove'
                              ? t('Alcove width')
                              : shape === 'u-shape'
                                ? t('Notch width')
                                : t('Cut-out width')
                          }
                          value={shown.cutWidth}
                          min={100}
                          max={POSITION_MAX}
                          onChange={(v) => setSize('cutWidth', v)}
                          error={sizeError('cutWidth')}
                        />
                        <MmField
                          label={
                            shape === 'alcove'
                              ? t('Alcove depth')
                              : shape === 'u-shape'
                                ? t('Notch depth')
                                : t('Cut-out depth')
                          }
                          value={shown.cutDepth}
                          min={100}
                          max={POSITION_MAX}
                          onChange={(v) => setSize('cutDepth', v)}
                          error={sizeError('cutDepth')}
                        />
                        {shape !== 'l-shape' && (
                          <MmField
                            label={
                              shape === 'alcove'
                                ? t('Alcove from the left')
                                : t('Notch from the left')
                            }
                            value={shown.offset}
                            min={0}
                            max={POSITION_MAX}
                            onChange={(v) => setSize('offset', v)}
                            error={sizeError('offset')}
                          />
                        )}
                      </>
                    )}
                  </div>
                </>
              ) : (
                <p className="hint">
                  {t('Drawn or edited wall by wall.')}{' '}
                  <button type="button" className="link" onClick={() => make(shapeChoice, sizes)}>
                    {t('Use a ready shape instead')}
                  </button>
                </p>
              )}
              <MmField
                label={t('Room height')}
                value={room.height}
                min={1000}
                max={10000}
                onChange={(v) => setRoom({ ...room, height: v })}
                hint={t('Measure your ceiling')}
              />
              <h4 className="list-head">{t('Walls')}</h4>
              <ul className="wall-list">
                {walls.map((i) => (
                  <li key={i}>
                    <MmField
                      label={t('Wall {n}', { n: i + 1 })}
                      value={wallLength(room, i)}
                      min={100}
                      max={30000}
                      onChange={(v) => setRoom(setWallLength(room, i, v))}
                    />
                    <button
                      type="button"
                      className="btn ghost"
                      aria-pressed={wallPick === i}
                      onClick={() => pickWall(wallPick === i ? null : i)}
                    >
                      {wallPick === i
                        ? t('Done editing wall {n}', { n: i + 1 })
                        : t('Edit wall {n}', { n: i + 1 })}
                    </button>
                    {wallPick === i && <WallTools room={room} wall={i} />}
                    <WallBackground room={room} wall={i} projectId={project.id} />
                  </li>
                ))}
              </ul>
              <FloorBackground room={room} />
              <button type="button" className="btn ghost" onClick={startDraw}>
                <Icon name="pencil" className="sm" />
                {t('Draw the room again')}
              </button>
              <button type="button" className="btn ghost" onClick={() => setWalking(true)}>
                <Icon name="sliders" className="sm" />
                {t('Type the walls')}
              </button>
              {importButton}
              {importResult}
              <RoomFeatures room={room} onChange={setRoom} />
              {room.features.some((f) => f.kind === 'outlet') && (
                <OutletDistanceFields room={room} onChange={setRoom} />
              )}
              <button
                type="button"
                className="danger-link"
                onClick={async () => {
                  if (
                    await askConfirm(t('Remove the room? The pieces stay.'), {
                      confirmLabel: t('Remove'),
                      danger: true,
                    })
                  )
                    setRoom(undefined);
                }}
              >
                {t('Remove the room')}
              </button>
            </div>
          </Fold>
          {issues.map((m) => (
            <p key={m} className="hint warn">
              {m}
            </p>
          ))}
        </>
      )}
      <PlanPictureSection />
    </section>
  );
}

import { WalkWalls, WallTools } from './RoomWalls';
import { placementOptions } from './placementOptions';
