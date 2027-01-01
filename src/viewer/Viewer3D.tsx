import { Canvas, events, useThree } from '@react-three/fiber';
import {
  CountsAnchor,
  DragNote,
  Fit,
  FloorShadow,
  HeightHandle,
  HeightNote,
  KeyLight,
  LockAnchors,
  ModelItems,
  Occlusion,
  OrbitQuality,
  Panels,
  PictureNote,
  WallNote,
  ProblemBoxes,
  ResizeNote,
  RoomLight,
  RoomWalls,
  SeamLines,
  SetRoomWalls,
  ShadowCatcher,
  Stage,
  ThreeMore,
  ZoneBoxes,
} from './ViewerScene';
import { CatalogDrop } from './catalogDrop';
import { skipDragMoves } from './dragGlue';
import {
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { explode } from '@furniture-builder/core/explode';
import { t } from '@furniture-builder/i18n';
import { useViewStore, type ViewStep } from '../store/viewStore';
import { useUi } from '../store/uiStore';
import { setPictureFit, useAdjustMode, useAdjustWall } from './wallPictureDrag';
import { useMoveWalls } from './wallDrag';
import { union } from '@furniture-builder/core/geometry';
import { aabbOf } from '@furniture-builder/core/shape';
import { useDesign } from '../store/designStore';
import { useView, ViewOverride } from '../store/useView';
import { useTheme } from '../store/useTheme';
import { useMediaQuery } from '../store/useMediaQuery';
import { setSolidWalls, useSolidWalls } from '../store/useSolidWalls';
import { setRoomMode, useRoomMode } from '../store/useRoomMode';
import { useRendering } from './renderBridge';
import { useClearances } from '../store/clearances';
import { useSnap } from '../store/useSnap';
import { useMoveAlone } from '../store/useMoveAlone';
import { SELECT } from './panelResources';
import { SNAP_RANGE } from '@furniture-builder/core/snap';
import { S, useMoveMode } from './pieceDrag';
import { TurnRing } from './turnRing';
import { ExplodedWhy } from './ExplodedWhy';
import { ARBridge, useARState } from './AR';
import { BoardButtons, useCornerAim } from './boardView';
import { MeasureMarks, MeasureNote } from './measure';
import type { V3 } from '@furniture-builder/core/shape';

/**
 * Non-authoritative preview: renders the model's panels exactly as built, never edits them.
 * A tap selects the whole piece, then one level smaller per tap at the hit point (ADR-083).
 * The ring turn gizmo in Move mode (ADR-332) turns the selected piece, as the Plan's handle does.
 * One exception (ADR-093): in a project, the Move button lets a piece be dragged across the floor and the turn
 * buttons or R / Shift+R turn it; both go through the same store actions as the Plan.
 */
/**
 * What the app draws inside the 3D view (ADR-230): the viewer imports nothing from `src/ui`, so the ui pieces it shows
 * come in as render props. Without them (a shared item's preview) nothing is drawn there.
 */
interface Viewer3DProps {
  /** A phone or short screen: Room and Clearances sit in the view row's Options instead (ADR-144). */
  slimTools?: boolean;
  /** The quick-count card (ADR-085) with this class. */
  countCard?: (className: string) => ReactNode;
  /** The one-tap Move to buttons (ADR-147) for a piece or a block of pieces, with this class. */
  moveTo?: (id: string | readonly string[], className: string) => ReactNode;
  /** On a phone, the slot under the view where the card docks (G-070); null floats it over the view. */
  countDock?: HTMLElement | null;
}

/** The canvas's pointer events, without the hover raycast while a pointer is down or the view turns (dragGlue.ts). */
const orbitEvents: typeof events = (store) => skipDragMoves(events(store));

/** Reports a lost WebGL context and draws again once it is back (frames are on demand, so nothing else would). */
function ContextWatch({ onLost }: { onLost: (lost: boolean) => void }) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = (e: Event) => {
      // Without this the browser does not restore the context.
      e.preventDefault();
      onLost(true);
    };
    const restored = () => {
      onLost(false);
      invalidate();
    };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
    };
  }, [gl, invalidate, onLost]);
  return null;
}

export default function Viewer3D({
  countCard,
  moveTo,
  countDock = null,
  slimTools,
}: Viewer3DProps = {}) {
  const view = useView();
  const [contextLost, setContextLost] = useState(false);
  // A shared item's preview (ADR-143): shown only, nothing selected, no tools or cards.
  const preview = !!useContext(ViewOverride);
  const exploded = useDesign((s) => s.exploded);
  const theme = useTheme();
  // Only a render (ADR-068) uses the realistic look; the Look switch is gone (user 2026-12-07).
  const rendering = useRendering();
  const realistic = rendering;
  const wide = useMediaQuery('(min-width: 1024px)');
  // In AR, drei's contact shadows would render their depth pass through the XR camera: a wrong blob under the pieces.
  const arOn = useARState() !== 'off';
  // Stage colours come from the stylesheet tokens so the canvas matches the light or dark theme.
  const bg = useMemo(() => {
    void theme;
    return (
      getComputedStyle(document.documentElement).getPropertyValue('--stage-3d').trim() || '#e7eae7'
    );
  }, [theme]);
  // Connection seams (ADR-179) in the primary colour, the plan's tick colour.
  const primary = useMemo(() => {
    void theme;
    return (
      getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || SELECT
    );
  }, [theme]);
  const designId = `${preview ? `preview:${view.title}` : view.mode === 'project' ? 'project' : `design:${useDesign.getState().design.id}`}:${exploded ? 'exploded' : 'built'}`;
  // Exploded: positions only, for looking; parts, sheets and checks always use the built model.
  const selectedIds = useDesign((s) => s.selectedItemIds);
  const panels = useMemo(
    () => (exploded ? explode(view.pieces) : view.model.panels),
    [exploded, view],
  );
  // Hidden boards (G-745) last as long as the same design or project is shown.
  const boardScope = designId.slice(0, designId.lastIndexOf(':'));
  const scopeBoards = useViewStore((s) => s.scopeBoards);
  useEffect(() => scopeBoards(boardScope), [boardScope, scopeBoards]);
  const isolating = useViewStore((s) => s.isolatedBoard !== null);
  // A project's display-only 3D models (ADR-076) are framed too.
  const extent = useDesign((s) => (view.mode === 'project' ? s.projectModel?.extent : undefined));
  const bounds = useMemo(
    () => (exploded ? union(panels.map(aabbOf)) : (extent ?? view.model.bounds)),
    [exploded, panels, view, extent],
  );
  // A project piece drilled into from the project editor (ADR-088) gets the card too.
  const drillOn = useDesign(
    (s) => !!s.project && !s.editingItemId && !!s.drillItemId && s.drillItemId === s.selectedItemId,
  );
  const counts =
    (view.mode === 'design' || (view.mode === 'project' && drillOn)) && !rendering && !preview;
  // On a phone the short 3D view would be mostly covered by a floating card: it docks under the view (G-070).
  // The slot under the view, which App renders on phones and passes in; floating when it is missing.
  const dock = countDock;
  const docked = !!dock;
  // A project with nothing in it yet says so over the empty stage (G-059).
  const emptyProject = useDesign(
    (s) =>
      view.mode === 'project' &&
      !!s.projectModel &&
      !s.projectModel.pieces.length &&
      !s.projectModel.models.length &&
      !s.project?.room,
  );
  const cardRef = useRef<HTMLDivElement>(null);
  // Locked project pieces (ADR-095) get a "Locked" label over them: DOM spans placed each frame, as the counts card.
  const projectPieces = useDesign((s) =>
    view.mode === 'project' ? s.projectModel?.pieces : undefined,
  );
  const locked = useMemo(
    () => (projectPieces ?? []).filter((pc) => pc.item.locked),
    [projectPieces],
  );
  const showLocks = !exploded && !rendering && locked.length > 0;
  // AR per-piece sizes (ADR-218): each project piece's box and own size; a single design is one piece.
  const arPieces = useMemo(
    () =>
      projectPieces
        ? projectPieces.map((pc) => ({
            box: pc.bounds,
            w: pc.outline.w,
            h: pc.outline.h,
            d: pc.outline.d,
          }))
        : [{ box: bounds, w: bounds.w, h: bounds.h, d: bounds.d }],
    [projectPieces, bounds],
  );
  const lockBadges = useRef(new Map<string, HTMLSpanElement>());
  // Bottom centre of the card at the anchor, kept inside the view (the anchor's screen point, or null to hide).
  const placeCard = useCallback((at: { x: number; y: number } | null) => {
    const el = cardRef.current,
      box = el?.parentElement;
    if (!el || !box) return;
    if (!at) {
      el.style.visibility = 'hidden';
      return;
    }
    const w = el.offsetWidth,
      h = el.offsetHeight,
      gap = 6;
    const left = Math.max(gap, Math.min(at.x - w / 2, box.clientWidth - w - gap));
    const top = Math.max(gap, Math.min(at.y - h - gap, box.clientHeight - h - gap));
    el.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    el.style.visibility = 'visible';
  }, []);
  // Placing project pieces from 3D (ADR-093).
  const inProject = view.mode === 'project';
  // 3D models count too: in Move mode their size can be dragged (ADR-102).
  const hasPieces = useDesign(
    (s) => inProject && !!(s.projectModel?.pieces.length || s.projectModel?.models.length),
  );
  const [moveOn, setMoveOn] = useMoveMode();
  const [moveAlone, setMoveAlone] = useMoveAlone();
  const roomModeOn = useRoomMode() && inProject;
  // Drawing the room on the Plan turns moving and turning off, as on the Plan (ADR-059).
  const tapping = useDesign((s) => !!s.drawingRoom);
  // Measure mode (G-745): taps pick two board corners; Move, the room tools and selection are off meanwhile.
  const [measureOn, setMeasureOn] = useState(false);
  const measuring = measureOn && !exploded && !rendering && !preview && !arOn;
  const [measured, setMeasured] = useState<{ of: unknown; at: V3[] }>({ of: null, at: [] });
  // An edit moves the boards, so the old points are dropped.
  const corners = measured.of === panels ? measured.at : [];
  const addCorner = (c: V3) =>
    setMeasured({ of: panels, at: corners.length === 1 ? [corners[0], c] : [c] });
  const aim = useCornerAim(panels, addCorner);
  const moving =
    moveOn && !roomModeOn && hasPieces && !exploded && !rendering && !tapping && !measuring;
  // The views' shared Select (ADR-097, ADR-159): taps add and remove whole pieces.
  const multi = useDesign((s) => s.multiSelect);
  const setMulti = useDesign((s) => s.setMultiSelect);
  const [snapOn, setSnapOn] = useSnap();
  // Adjusting a wall picture from 3D (ADR-146): only one of Move and Adjust wall picture is on.
  // The room's tools show only in Room mode (N474); leaving it turns them off.
  const roomMode = roomModeOn;
  const hasPicture = useDesign((s) => inProject && !!s.project?.room?.walls?.some((f) => f.image));
  const [adjustOn, setAdjustOn] = useAdjustMode();
  const adjusting =
    adjustOn && roomMode && hasPicture && !exploded && !rendering && !tapping && !measuring;
  const [adjustWall] = useAdjustWall();
  // Moving a room wall from 3D (ADR-308): only one of Move, Adjust wall picture and Move walls is on.
  const hasWalls = useDesign((s) => inProject && !!s.project?.room);
  const [wallsOn, setWallsOn] = useMoveWalls();
  const movingWalls =
    wallsOn && roomMode && hasWalls && !exploded && !rendering && !tapping && !measuring;
  const turnId = useDesign((s) =>
    inProject && s.selectedItemId && s.project?.items.some((i) => i.id === s.selectedItemId)
      ? s.selectedItemId
      : null,
  );
  const turnItem = useDesign((s) => s.turnItem);
  const [moveToOpen, setMoveToOpen] = useState(false);
  // Several pieces selected: Move to moves them as one block (ADR-182).
  const pieceItems = useDesign((s) => s.project?.items);
  const moveToIds = useMemo(() => {
    const ids = selectedIds.filter((id) => pieceItems?.some((i) => i.id === id));
    return ids.length >= 2 ? ids : turnId;
  }, [selectedIds, pieceItems, turnId]);
  // R / Shift+R turn the selected piece about its centre (ADR-069), as on the Plan; not while typing or in a dialog.
  useEffect(() => {
    if (!turnId || rendering || tapping) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'r' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented)
        return;
      const t = e.target as HTMLElement | null;
      // A single-character shortcut works only while the 3D view or its tools have focus (WCAG 2.1.4).
      if (!t?.closest?.('.three-canvas, .three-tools')) return;
      if (t?.closest?.('input, textarea, select, [contenteditable], dialog, .plan-piece')) return;
      if (document.querySelector('dialog[open]')) return;
      e.preventDefault();
      // Holding the key turns once (each turn is an undo step).
      if (!e.repeat) turnItem(turnId, e.shiftKey ? -1 : 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [turnId, rendering, tapping, turnItem]);
  const hasRoom = useDesign((s) => !!s.project?.room);
  const solidWalls = useSolidWalls();
  // The plan's Clearances switch also draws the zones in 3D (ADR-205).
  const [zonesOn, setZonesOn] = useClearances();
  const measureButtons = !preview && !rendering && (
    <>
      <button
        type="button"
        className="btn sm outline measure-toggle"
        aria-pressed={measuring}
        disabled={exploded}
        title={exploded ? t('Turn off Exploded 3D to measure') : t('Measure between two points')}
        onClick={() => {
          setMeasureOn(!measuring);
          setMeasured({ of: null, at: [] });
          if (measuring) return;
          aim.start();
          setMoveOn(false);
          setMoveAlone(false);
          setAdjustOn(false);
          setWallsOn(false);
        }}
      >
        {t('Measure')}
      </button>
      <ExplodedWhy tool="measure" />
      {measuring && aim.buttons}
      {measuring && corners.length > 0 && (
        <button
          type="button"
          className="btn sm outline"
          onClick={() => setMeasured({ of: null, at: [] })}
        >
          {t('Clear')}
        </button>
      )}
    </>
  );
  return (
    <>
      <Canvas
        className="three-canvas"
        // The stage colour behind a frame that leaves the background transparent (the occlusion pass).
        style={{ background: bg }}
        tabIndex={0}
        role="group"
        aria-label={t('3D view. Arrow keys turn it, plus and minus zoom')}
        onKeyDown={(e) => {
          const step = VIEW_KEYS[e.key];
          if (!step || rendering || preview || e.ctrlKey || e.metaKey || e.altKey) return;
          e.preventDefault();
          useViewStore.getState().turnView(step);
        }}
        onPointerDown={(e) => e.currentTarget.focus({ preventScroll: true })}
        camera={{ fov: 32, near: 0.01, far: 100 }}
        // Draw only when something changes (ADR-121): orbiting, a change in the scene, a drag. Idle = no frames.
        frameloop="demand"
        dpr={[1, 2]}
        events={orbitEvents}
        shadows={realistic}
        onPointerMissed={() => {
          if (preview || measuring) return;
          useViewStore.getState().pickBoard(null);
          const st = useDesign.getState();
          if (st.project && !st.editingItemId) st.selectItem(null);
          else st.select(undefined);
        }}
      >
        <color attach="background" args={[bg]} />
        <ContextWatch onLost={setContextLost} />
        <Stage />
        <OrbitQuality />
        {/* Ambient occlusion (ADR-067): wide screens only, so phones stay fast; a render draws itself. */}
        {wide && !rendering && <Occlusion />}
        {realistic ? (
          <>
            <RoomLight />
            <KeyLight bounds={bounds} />
            <ShadowCatcher bounds={bounds} />
          </>
        ) : (
          <>
            <hemisphereLight args={['#ffffff', '#b9bdb6', 1.1]} />
            <directionalLight position={[2.5, 4, 3]} intensity={1.6} />
            <directionalLight position={[-3, 2, -1]} intensity={0.35} />
            {!arOn && (
              <FloorShadow
                position={[
                  bounds.x * S + (bounds.w * S) / 2,
                  -0.0005,
                  bounds.z * S + (bounds.d * S) / 2,
                ]}
                scale={Math.max(bounds.w, bounds.d) * S * 2.2}
                blur={2.4}
                opacity={0.38}
                far={1.2}
              />
            )}
          </>
        )}
        <Panels
          panels={panels}
          realistic={realistic}
          plain={rendering}
          moving={moving}
          snapOn={snapOn}
          onMeasure={measuring ? addCorner : undefined}
        />
        {measuring && <MeasureMarks points={corners} aimed={aim.marker} />}
        {counts && !docked && (
          <CountsAnchor place={placeCard} inProject={view.mode === 'project'} />
        )}
        {view.mode === 'project' && !exploded && (
          <>
            <RoomWalls adjusting={adjusting} movingWalls={movingWalls} snapOn={snapOn} />
            <SetRoomWalls />
          </>
        )}
        {view.mode === 'project' && !exploded && (rendering || !isolating) && (
          <ModelItems plain={rendering} moving={moving} snapOn={snapOn} measuring={measuring} />
        )}
        {view.mode === 'project' && !exploded && !rendering && !preview && !isolating && (
          <SeamLines color={primary} />
        )}
        {/* A catalog item dragged from the piece list lands on the floor here too (ADR-303). */}
        {view.mode === 'project' && !exploded && !rendering && !preview && !arOn && (
          <CatalogDrop snapOn={snapOn} />
        )}
        {moving && turnId && <HeightHandle id={turnId} />}
        {moving && turnId && <TurnRing id={turnId} />}
        {view.mode === 'project' && zonesOn && !exploded && !rendering && <ZoneBoxes />}
        {view.mode === 'project' && !exploded && !rendering && !preview && <ProblemBoxes />}
        {showLocks && <LockAnchors pieces={locked} badges={lockBadges} />}
        <Fit key={designId} bounds={bounds} />
        {!preview && <ARBridge bounds={bounds} pieces={arPieces} />}
      </Canvas>
      {contextLost && (
        <span className="plan-drag-note three-drag-note" role="status">
          {t(
            'The 3D view stopped: the graphics context was lost. It comes back by itself; if it does not, reload the page.',
          )}
        </span>
      )}
      {showLocks && (
        <div className="lock-badges" aria-hidden="true">
          {locked.map((pc) => (
            <span
              key={pc.item.id}
              className="lock-badge-3d"
              style={{ visibility: 'hidden' }}
              ref={(el) => {
                if (el) lockBadges.current.set(pc.item.id, el);
                else lockBadges.current.delete(pc.item.id);
              }}
            >
              {t('Locked')}
            </span>
          ))}
        </div>
      )}
      {!(hasPieces || hasPicture || hasWalls) && !rendering && !preview && (
        <div className="three-tools" role="toolbar" aria-label={t('3D view tools')}>
          <ThreeMore />
          {measureButtons}
          <BoardButtons panels={panels} />
          {inProject && !slimTools && (
            <button
              type="button"
              className="btn sm outline room-toggle"
              aria-pressed={roomMode}
              title={t('Edit the room and its walls; the piece tools come back when it is off')}
              onClick={() => setRoomMode(!roomMode)}
            >
              {t('Room')}
            </button>
          )}
        </div>
      )}
      {(hasPieces || hasPicture || hasWalls) && !rendering && (
        <div className="three-tools" role="toolbar" aria-label={t('Place pieces in 3D')}>
          {!preview && <ThreeMore />}
          {measureButtons}
          {!preview && <BoardButtons panels={panels} />}
          {inProject && !preview && !slimTools && (
            <button
              type="button"
              className="btn sm outline room-toggle"
              aria-pressed={roomMode}
              title={t('Edit the room and its walls; the piece tools come back when it is off')}
              onClick={() => setRoomMode(!roomMode)}
            >
              {t('Room')}
            </button>
          )}
          {hasPieces && !roomMode && (
            <button
              type="button"
              className="btn sm outline move-toggle"
              aria-pressed={moving}
              disabled={exploded}
              title={
                exploded
                  ? t('Turn off Exploded 3D to move pieces')
                  : t('Drag a piece to move it; dragging empty space turns the view')
              }
              // A tap flips what the button shows (G-181): Move can be on but not in effect (placing a piece or drawing the
              // room), and flipping the stored value then changed nothing on screen, so the first tap seemed lost.
              onClick={() => {
                setMeasureOn(false);
                setMoveOn(!moving);
                // Move alone is for the next move in Move mode only; leaving Move mode turns it off.
                if (moving) setMoveAlone(false);
                setAdjustOn(false);
                setWallsOn(false);
              }}
            >
              {t('Move')}
            </button>
          )}
          {hasPieces && !roomMode && <ExplodedWhy tool="move" />}
          {/* Move alone (ADR-251, N482): shown while Move is on; the next move leaves the connected pieces where
              they are and turns it off again. */}
          {moving && (
            <button
              type="button"
              className="btn sm outline move-alone-toggle"
              aria-pressed={moveAlone}
              title={t(
                'The next move leaves the connected pieces where they are; then it turns off',
              )}
              onClick={() => setMoveAlone(!moveAlone)}
            >
              {t('Move alone')}
            </button>
          )}
          {hasPieces && !roomMode && (
            <button
              type="button"
              className="btn sm outline select-toggle"
              aria-pressed={multi}
              title={t('Tap pieces to add them to the selection or take them out')}
              onClick={() => setMulti(!multi)}
            >
              {t('Select')}
            </button>
          )}
          {roomMode && hasPicture && (
            <button
              type="button"
              className="btn sm outline adjust-toggle"
              aria-pressed={adjusting}
              disabled={exploded}
              title={
                exploded
                  ? t('Turn off Exploded 3D to adjust a wall picture')
                  : t(
                      'Tap a wall with a picture, then drag the picture to shift it or its handles to stretch it',
                    )
              }
              onClick={() => {
                setMeasureOn(false);
                setAdjustOn(!adjusting);
                setMoveOn(false);
                setWallsOn(false);
              }}
            >
              {t('Adjust wall picture')}
            </button>
          )}
          {roomMode && hasPicture && <ExplodedWhy tool="picture" />}
          {roomMode && hasWalls && (
            <button
              type="button"
              className="btn sm outline walls-toggle"
              aria-pressed={movingWalls}
              disabled={exploded}
              title={
                exploded
                  ? t('Turn off Exploded 3D to move walls')
                  : t(
                      'Tap a wall to choose it, then drag it across the floor to move the wall. Pieces and openings stay where they are; problems show in the checks',
                    )
              }
              onClick={() => {
                setMeasureOn(false);
                setWallsOn(!movingWalls);
                setMoveOn(false);
                setAdjustOn(false);
              }}
            >
              {t('Move walls')}
            </button>
          )}
          {roomMode && hasWalls && <ExplodedWhy tool="walls" />}
          {adjusting && adjustWall !== null && (
            <button
              type="button"
              className="btn sm outline"
              title={t('Make the picture cover the whole wall')}
              onClick={() => setPictureFit(adjustWall, null)}
            >
              {t('Fill wall')}
            </button>
          )}
          {(moving || adjusting) && (
            <button
              type="button"
              className="btn sm outline snap-toggle"
              aria-pressed={snapOn}
              title={t('Snap within {n} mm to walls and neighbours; hold Alt to place freely', {
                n: SNAP_RANGE,
              })}
              onClick={() => setSnapOn(!snapOn)}
            >
              {t('Snap')}
            </button>
          )}
          {/* One-tap Move to over the 3D view while Move is on (ADR-147), behind a toggle so it does not cover it. */}
          {moving && turnId && (
            <button
              type="button"
              className="btn sm outline"
              aria-expanded={moveToOpen}
              onClick={() => setMoveToOpen(!moveToOpen)}
            >
              {t('Move to…')}
            </button>
          )}
          {moving && turnId && moveToOpen && moveTo && (
            <Fragment key={typeof moveToIds === 'string' ? moveToIds : moveToIds?.join(',')}>
              {moveTo(moveToIds ?? turnId, 'three-move-to')}
            </Fragment>
          )}
          {view.mode === 'project' && roomMode && hasRoom && (
            <button
              type="button"
              className="btn sm outline walls-toggle"
              aria-pressed={solidWalls}
              title={t('Show the room walls solid or see-through')}
              onClick={() => setSolidWalls(!solidWalls)}
            >
              {t('Solid walls')}
            </button>
          )}
          {view.mode === 'project' && hasPieces && !slimTools && (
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
        </div>
      )}
      {!rendering && !preview && !emptyProject && <TurnView />}
      {adjusting && <PictureNote />}
      {movingWalls && <WallNote />}
      {moving && <DragNote snapOn={snapOn} />}
      {moving && <ResizeNote />}
      {measuring && <MeasureNote points={corners} aimed={aim.line} />}
      {moving && <HeightNote />}
      {emptyProject && (
        <div className="no-3d empty-3d">
          <p>{t('Add a piece to see it in 3D.')}</p>
          {!preview && (
            <button
              type="button"
              className="btn primary"
              onClick={() => useUi.getState().askAddPiece()}
            >
              {t('Add a piece')}
            </button>
          )}
        </div>
      )}
      {/* The docked card (G-070) folds to one row on a phone (G-058). */}
      {counts && countCard && dock && createPortal(countCard('in-3d docked'), dock)}
      {counts && countCard && !docked && (
        <div ref={cardRef} className="count-anchor" style={{ visibility: 'hidden' }}>
          {countCard('in-3d')}
        </div>
      )}
    </>
  );
}

export * from './ViewerScene';

const VIEW_KEYS: Partial<Record<string, ViewStep>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  '+': 'in',
  '=': 'in',
  '-': 'out',
};

const STEPS: { step: ViewStep; label: () => string; face: string }[] = [
  { step: 'left', label: () => t('Turn the view left'), face: '←' },
  { step: 'right', label: () => t('Turn the view right'), face: '→' },
  { step: 'up', label: () => t('Tilt the view up'), face: '↑' },
  { step: 'down', label: () => t('Tilt the view down'), face: '↓' },
  { step: 'in', label: () => t('Zoom in'), face: '+' },
  { step: 'out', label: () => t('Zoom out'), face: '−' },
];

/** Turn and zoom by tap or keyboard, for those who cannot drag (accessibility review A7). Folded by default. */
function TurnView() {
  const [open, setOpen] = useState(false);
  const turnView = useViewStore((s) => s.turnView);
  return (
    <div className="view-turn" role="group" aria-label={t('Turn the view')}>
      {open &&
        STEPS.map((x) => (
          <button
            key={x.step}
            type="button"
            className="btn icon outline sm"
            aria-label={x.label()}
            title={x.label()}
            onClick={() => turnView(x.step)}
          >
            {x.face}
          </button>
        ))}
      <button
        type="button"
        className="btn icon outline sm"
        aria-label={t('Turn the view')}
        title={t('Turn the view')}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        ⟳
      </button>
    </div>
  );
}
