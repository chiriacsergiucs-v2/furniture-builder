/**
 * Pieces the room drawings (RoomDrawings.tsx) share with the project editor (Project.tsx): in their own module so
 * neither file imports the other in a cycle (G-485).
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { t, tr } from '@furniture-builder/i18n';
import { boxCentre } from '@furniture-builder/core/geometry';
import {
  pieceBoxToRoom,
  rotationOf,
  type PlacedPiece,
  type Project,
} from '@furniture-builder/core/project';
import { connectionSeams } from '@furniture-builder/core/connections';
import { selectionBox } from '@furniture-builder/core/selectPath';
import {
  wallEnds,
  wallInward,
  wallLength,
  type Room,
  type WallFinish,
} from '@furniture-builder/core/room';
import { snapStep } from '@furniture-builder/core/roomEdit';
import { useDesign } from '../store/designStore';
import { turnedFootprint, type TurnGesture } from '../shared/planDrag';
import { InfoTip } from './controls';

/** The arrow keys as directions on the plan (x right, z down). */
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** No wall backgrounds: a stable empty list for the hooks that read them. */
export const NO_WALLS: WallFinish[] = [];

/**
 * The round turn handle on a stem from the selected piece's front (ADR-169): dragging it turns the piece about its
 * centre to any whole degree (snapping to quarter turns, Shift steps by 15°), with the turned outline and the angle
 * shown while dragging. A 44 px touch target around a small visible knob.
 */
export function TurnHandle({
  pc,
  fs,
  min,
  turn,
  onPress,
  onMove,
  onRelease,
  onCancel,
  onStep,
}: {
  pc: PlacedPiece;
  fs: number;
  /** The smallest label size, in drawing units. */
  min: number;
  turn: TurnGesture | null;
  onPress: (e: React.PointerEvent<SVGGElement>) => void;
  onMove: (e: React.PointerEvent<SVGGElement>) => void;
  onRelease: (e: React.PointerEvent<SVGGElement>) => void;
  onCancel: () => void;
  /** Turn by this many degrees from the keyboard. */
  onStep: (deg: number) => void;
}) {
  const b = pc.bounds;
  const { x: cx, z: cz } = boxCentre(b);
  const [fx1, fz1, fx2, fz2] = pc.front;
  const mx = (fx1 + fx2) / 2,
    mz = (fz1 + fz2) / 2;
  const len = Math.hypot(mx - cx, mz - cz) || 1;
  const ux = (mx - cx) / len,
    uz = (mz - cz) / len;
  const stem = fs * 2.8;
  const hx = mx + ux * stem,
    hz = mz + uz * stem;
  const current = rotationOf(pc.item);
  const ghost =
    turn && !turn.cancelled ? turnedFootprint(pc.footprint, cx, cz, turn.angle - current) : null;
  return (
    <g className={`turn-handle ${turn ? 'turning' : ''}`}>
      {ghost && <polygon className="turn-ghost" points={ghost.map((p) => p.join(',')).join(' ')} />}
      <line className="turn-stem" x1={mx} y1={mz} x2={hx} y2={hz} />
      <g
        role="slider"
        tabIndex={0}
        aria-label={t('Turn {name}', { name: tr(pc.item.design.name) })}
        aria-valuenow={turn?.angle ?? current}
        aria-valuemin={0}
        aria-valuemax={359}
        aria-valuetext={t('{deg}°', { deg: turn?.angle ?? current })}
        onPointerDown={onPress}
        onPointerMove={onMove}
        onPointerUp={onRelease}
        onPointerCancel={onCancel}
        onKeyDown={(e) => {
          const dir = ARROWS[e.key];
          if (!dir || e.ctrlKey || e.metaKey || e.altKey) return;
          e.preventDefault();
          e.stopPropagation();
          // Right and Up add, Left and Down subtract, as on any slider.
          onStep((dir[0] - dir[1]) * (e.shiftKey ? 15 : 1));
        }}
      >
        <title>
          {t(
            'Drag to turn to any degree; Shift steps by 15°. Pieces at an angle do not join runs or snap side by side.',
          )}
        </title>
        {/* About 44 px round the knob on a phone (fs is about a 40th of the drawing's width). */}
        <circle className="turn-hit" cx={hx} cy={hz} r={fs * 3.4} />
        <circle className="turn-knob" cx={hx} cy={hz} r={fs * 1.1} />
      </g>
      {turn && !turn.cancelled && (
        <text
          className="turn-label"
          x={hx + fs * 1.6}
          y={hz - fs * 1.6}
          fontSize={Math.max(fs * 1.2, min)}
        >
          {t('{deg}°', { deg: turn.angle })}
        </text>
      )}
    </g>
  );
}

/**
 * A short tick across the seam of every connection that still holds (ADR-168), on the plan. A broken one has its
 * warning in the checks instead. The seams come from `connectionSeams` (ADR-179).
 */
export function ConnectionTicks({
  project,
  pieces,
  fs,
}: {
  project: Project;
  pieces: PlacedPiece[];
  fs: number;
}) {
  const seams = useMemo(() => connectionSeams(project, pieces), [project, pieces]);
  if (!seams.length) return null;
  const half = fs * 0.6;
  return (
    <g
      className="plan-connections"
      role="img"
      aria-label={t('Connection ticks')}
      aria-hidden="true"
    >
      {seams.map((s) => {
        // Across the seam at its middle: a seam along z (x1 === x2) gets a tick along x, and the other way round.
        const xm = (s.x1 + s.x2) / 2,
          zm = (s.z1 + s.z2) / 2;
        return s.x1 === s.x2 ? (
          <line key={s.id} x1={xm - half} y1={zm} x2={xm + half} y2={zm} />
        ) : (
          <line key={s.id} x1={xm} y1={zm - half} x2={xm} y2={zm + half} />
        );
      })}
    </g>
  );
}

/**
 * The same tick in the room front view (ADR-179): across every seam seen from the front (pieces side by side along
 * x), at the middle of the height both pieces stand over. Seams along z face the viewer edge-on and show nothing.
 */
export function FrontConnectionTicks({
  project,
  pieces,
  fs,
}: {
  project: Project;
  pieces: PlacedPiece[];
  fs: number;
}) {
  const seams = useMemo(
    () => connectionSeams(project, pieces).filter((s) => s.x1 === s.x2),
    [project, pieces],
  );
  if (!seams.length) return null;
  const half = fs * 0.6;
  return (
    <g
      className="plan-connections front-connections"
      role="img"
      aria-label={t('Connection ticks')}
      aria-hidden="true"
    >
      {seams.map((s) => {
        const ym = -(s.y1 + s.y2) / 2;
        return <line key={s.id} x1={s.x1 - half} y1={ym} x2={s.x1 + half} y2={ym} />;
      })}
    </g>
  );
}

export const onKey = (f: () => void) => (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    f();
  }
};

/**
 * The space selected inside the project piece drilled into (ADR-088), placed in the room; nothing while the whole
 * piece is selected (the piece itself is marked then). Outlined on the plan and the room front view (G-071).
 */
export function useSpaceInRoom() {
  const project = useDesign((s) => s.project);
  const model = useDesign((s) => s.model);
  const sel = useDesign((s) => s.selectedId);
  const id = useDesign((s) =>
    s.project && !s.editingItemId && s.drillItemId === s.selectedItemId ? s.drillItemId : null,
  );
  return useMemo(() => {
    const item = id ? project?.items.find((i) => i.id === id) : undefined;
    const box = item && typeof sel === 'string' ? selectionBox(model, sel) : undefined;
    return item && box ? pieceBoxToRoom(item, model, box) : undefined;
  }, [project, model, sel, id]);
}

/** What Select does (ADR-211, G-148), beside each of the three Select toggles; the views add the drag box. */
export function SelectTip({ box = false }: { box?: boolean }) {
  return (
    <InfoTip label={t('About Select')}>
      {t(
        'With Select on, each tap adds or removes a piece; with a mouse, Shift, Ctrl or Cmd-click does the same.',
      )}
      {box && t(' A drag on empty space selects every piece it touches.')}
    </InfoTip>
  );
}

/**
 * The handle of the selected room wall on the plan (ADR-308): drag it across the room to move the wall, in 10 mm
 * steps, with the wall's new distance shown. A drag is one undo step. A 44 px touch target round the knob; the page
 * does not scroll while it is held (`touch-action: none`).
 */
export function WallHandle({
  room,
  wall,
  fs,
  min,
  toRoom,
  onWhy,
}: {
  room: Room;
  wall: number;
  fs: number;
  /** The smallest label size, in drawing units. */
  min: number;
  toRoom: (e: { clientX: number; clientY: number }) => { x: number; z: number } | null;
  /** Why the last move was refused, for a live region outside the drawing. */
  onWhy: (why: string | null) => void;
}) {
  const edit = useDesign((s) => s.editRoomWall);
  /** The room and wall as they were when the drag began, and where the pointer was. */
  const g = useRef<{
    base: Room;
    wall: number;
    id: number;
    x: number;
    z: number;
    by: number;
    made: boolean;
  } | null>(null);
  const [by, setBy] = useState<number | null>(null);
  const [why, setWhy] = useState<string | null>(null);
  // A refusal belongs to the wall it was made on: selecting another wall drops it.
  const [whyWall, setWhyWall] = useState(wall);
  if (whyWall !== wall) {
    setWhyWall(wall);
    setWhy(null);
  }
  /** How far the arrow keys have moved this wall; void once anything else changes the room. */
  const [keyed, setKeyed] = useState<{ room?: Room; wall: number; mm: number } | null>(null);
  const nudged = keyed && keyed.room === room && keyed.wall === wall ? keyed.mm : null;
  const say =
    why ??
    (nudged === null
      ? null
      : t('Wall {n} · {len} mm · moved {by} mm', {
          n: wall + 1,
          len: wallLength(room, wall),
          by: nudged,
        }));
  useEffect(() => onWhy(say), [say, onWhy]);
  const [a, b] = wallEnds(room, wall);
  const mx = (a[0] + b[0]) / 2,
    mz = (a[1] + b[1]) / 2;
  const [nx, nz] = wallInward(room, wall);
  const hx = mx + nx * fs * 2.2,
    hz = mz + nz * fs * 2.2;
  return (
    <g className={`wall-handle${by !== null ? ' moving' : ''}`}>
      <line className="wall-selected" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
      <g
        role="slider"
        tabIndex={0}
        aria-label={t('Move wall {n}', { n: wall + 1 })}
        aria-valuemin={-10000}
        aria-valuemax={10000}
        aria-valuenow={by ?? nudged ?? 0}
        aria-valuetext={t('{mm} mm', { mm: by ?? nudged ?? 0 })}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          const p = toRoom(e);
          if (!p) return;
          e.stopPropagation();
          e.currentTarget.setPointerCapture?.(e.pointerId);
          g.current = { base: room, wall, id: e.pointerId, x: p.x, z: p.z, by: 0, made: false };
          setWhy(null);
        }}
        onPointerMove={(e) => {
          const d = g.current;
          const p = toRoom(e);
          if (!d || !p || e.pointerId !== d.id) return;
          const [ix, iz] = wallInward(d.base, d.wall);
          const v = snapStep((p.x - d.x) * ix + (p.z - d.z) * iz);
          if (v === d.by) return;
          const reason = edit('move', d.wall, v, { base: d.base, amend: d.made });
          setWhy(reason);
          if (reason) return;
          d.by = v;
          d.made = d.made || v !== 0;
          setBy(v);
        }}
        onPointerUp={(e) => {
          if (g.current?.id !== e.pointerId) return;
          e.stopPropagation();
          g.current = null;
          setBy(null);
        }}
        onPointerCancel={() => {
          g.current = null;
          setBy(null);
        }}
        onKeyDown={(e) => {
          const dir = ARROWS[e.key];
          if (!dir || e.ctrlKey || e.metaKey || e.altKey) return;
          e.preventDefault();
          e.stopPropagation();
          // The arrow moves the wall as it points on the plan; an arrow along the wall does nothing.
          const v = snapStep((dir[0] * nx + dir[1] * nz) * (e.shiftKey ? 100 : 10));
          if (!v) return;
          const reason = edit('move', wall, v);
          setWhy(reason);
          if (reason) return;
          const now = useDesign.getState();
          setKeyed({
            room: now.project?.room,
            wall: now.roomWall ?? wall,
            mm: (nudged ?? 0) + v,
          });
        }}
      >
        <title>
          {t(
            'Drag to move the wall in 10 mm steps. Undo puts it back. Pieces and openings stay where they are.',
          )}
        </title>
        <circle className="wall-hit" cx={hx} cy={hz} r={fs * 3.4} />
        <circle className="wall-knob" cx={hx} cy={hz} r={fs * 1.1} />
      </g>
      {by !== null && (
        <text
          className="wall-drag-label"
          x={hx + fs * 1.6}
          y={hz - fs * 1.6}
          fontSize={Math.max(fs * 1.2, min)}
        >
          {t('Wall {n} · {len} mm · moved {by} mm', {
            n: wall + 1,
            len: wallLength(room, wall),
            by,
          })}
        </text>
      )}
      {why && (
        <text
          className="wall-drag-label"
          x={mx}
          y={mz}
          fontSize={Math.max(fs, min)}
          textAnchor="middle"
        >
          {why}
        </text>
      )}
    </g>
  );
}
