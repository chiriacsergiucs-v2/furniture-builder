/**
 * The ring turn gizmo of 3D Move mode (ADR-332): the Plan's turn handle (ADR-169) laid around the selected piece.
 * The pointer is only turned into a floor point here; the angle, its snap and Shift steps are `shared/planDrag`, and
 * the release is the Plan's `setRotation` (one undo step). Esc, a second finger or a cancelled pointer drop it.
 */
import { Html } from '@react-three/drei';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Mesh, Raycaster, Vector2, type Intersection } from 'three';
import { floorPoint } from '@furniture-builder/core/drag3d';
import { boxCentre } from '@furniture-builder/core/geometry';
import { isLocked, isTurnLocked, rotationOf } from '@furniture-builder/core/project';
import { t } from '@furniture-builder/i18n';
import { useDesign } from '../store/designStore';
import {
  bracketTurn,
  cancelTurn,
  moveTurn,
  pressTurn,
  releaseTurn,
  type PointerAt,
  type TurnGesture,
} from '../shared/planDrag';
import { S } from './pieceDrag';

/** How far outside the piece's corners the ring runs, mm. */
const MARGIN = 100;
/** The ring as drawn and the wider invisible one that takes the pointer, mm. */
const TUBE = 10,
  HIT_TUBE = 45;
const COLOUR = '#f5b301';

/** The ring is drawn over everything, so it takes the pointer first too: its hits count as the nearest. */
function hitFirst(this: Mesh, raycaster: Raycaster, hits: Intersection[]) {
  const own: Intersection[] = [];
  Mesh.prototype.raycast.call(this, raycaster, own);
  for (const hit of own) hits.push({ ...hit, distance: 0 });
}

export function TurnRing({ id }: { id: string }) {
  const pc = useDesign((s) => s.projectModel?.pieces.find((x) => x.item.id === id));
  // A grouped piece turns only with its group (ADR-148), and several pieces have no ring, as on the Plan.
  const allowed = useDesign(
    (s) =>
      s.selectedItemIds.length <= 1 && !s.project?.groups?.some((g) => g.itemIds.includes(id)),
  );
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const raycaster = useMemo(() => new Raycaster(), []);
  const ndc = useMemo(() => new Vector2(), []);
  const [turn, setTurn] = useState<TurnGesture | null>(null);
  const cleanup = useRef<(() => void) | null>(null);

  const orbit = useCallback(
    (on: boolean) => {
      const c = get().controls as { enabled: boolean } | null;
      if (c) c.enabled = on;
    },
    [get],
  );
  const end = useCallback(() => {
    if (!cleanup.current) return;
    cleanup.current();
    cleanup.current = null;
    setTurn(null);
    orbit(true);
  }, [orbit]);
  // Leaving Move mode or changing the selection ends a turn in progress.
  useEffect(() => end, [end, id]);

  if (!pc || !allowed || isLocked(pc.item) || isTurnLocked(pc.item)) return null;

  const box = pc.outline;
  const centre = boxCentre(box);
  const radius = Math.hypot(box.w, box.d) / 2 + MARGIN;
  const start = rotationOf(pc.item);
  const angle = turn?.angle ?? start;
  // The knob stands on the ring in front of the piece and goes round with it.
  const [x1, z1, x2, z2] = pc.front;
  const dir =
    Math.atan2((z1 + z2) / 2 - centre.z, (x1 + x2) / 2 - centre.x) -
    ((angle - start) * Math.PI) / 180;
  const y = box.y + TUBE;

  /** The pointer as the gesture reads it: screen pixels and the floor point at the ring's height. */
  const at = (e: PointerEvent): PointerAt => {
    const r = gl.domElement.getBoundingClientRect();
    let room: PointerAt['room'] = null;
    if (r.width > 0 && r.height > 0) {
      ndc.set(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        -((e.clientY - r.top) / r.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      const { origin: o, direction: d } = raycaster.ray;
      room = floorPoint({ origin: [o.x / S, o.y / S, o.z / S], dir: [d.x, d.y, d.z] }, y);
    }
    return { pointerId: e.pointerId, sx: e.clientX, sy: e.clientY, room };
  };

  const press = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (cleanup.current) return;
    let g = pressTurn(id, centre, start, at(e));
    if (!g) return;
    orbit(false);
    setTurn(g);
    const move = (ev: PointerEvent) => {
      const next = moveTurn(g, at(ev), ev.shiftKey);
      if (next && next !== g) {
        g = next;
        setTurn(next);
      }
    };
    const up = (ev: PointerEvent) => {
      if (!g || ev.pointerId !== g.pointerId) return;
      const deg = releaseTurn(g, ev.pointerId);
      end();
      if (deg !== null) useDesign.getState().setRotation(id, deg);
    };
    const drop = (ev: PointerEvent) => {
      if (g && ev.pointerId === g.pointerId) end();
    };
    const other = (ev: PointerEvent) => {
      if (g && ev.pointerId !== g.pointerId) end();
    };
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      // Esc cancels the turn only; the app's Esc (clear the selection) does not run too.
      ev.preventDefault();
      ev.stopPropagation();
      g = cancelTurn(g);
      setTurn(g);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', drop);
    window.addEventListener('pointerdown', other, true);
    window.addEventListener('keydown', key, true);
    cleanup.current = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', drop);
      window.removeEventListener('pointerdown', other, true);
      window.removeEventListener('keydown', key, true);
    };
  };

  const pressRing = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    press(e.nativeEvent);
  };
  const flat: [number, number, number] = [Math.PI / 2, 0, 0];

  return (
    <>
      <group position={[centre.x * S, y * S, centre.z * S]}>
        <mesh rotation={flat} raycast={() => null} renderOrder={6}>
          <torusGeometry args={[radius * S, TUBE * S, 8, 96]} />
          <meshBasicMaterial color={COLOUR} depthTest={false} transparent />
        </mesh>
        <mesh
          rotation={flat}
          raycast={hitFirst}
          onPointerDown={pressRing}
          onClick={(e) => e.stopPropagation()}
        >
          <torusGeometry args={[radius * S, HIT_TUBE * S, 8, 48]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      {/* While turning, a translucent copy shows where the piece would stand. */}
      {turn && turn.angle !== turn.start && (
        <mesh
          position={[centre.x * S, (box.y + box.h / 2) * S, centre.z * S]}
          rotation={[0, (((box.yaw?.deg ?? 0) + turn.angle - turn.start) * Math.PI) / 180, 0]}
          raycast={() => null}
          renderOrder={5}
        >
          <boxGeometry args={[box.w * S, box.h * S, box.d * S]} />
          <meshBasicMaterial color={COLOUR} transparent opacity={0.28} depthWrite={false} />
        </mesh>
      )}
      <Html
        position={[
          (centre.x + radius * Math.cos(dir)) * S,
          y * S,
          (centre.z + radius * Math.sin(dir)) * S,
        ]}
        center
        zIndexRange={[2, 1]}
      >
        <button
          type="button"
          className="model-handle turn-knob"
          aria-label={t('Turn: drag round the piece')}
          title={t('Turn: drag round the piece, or press [ and ] (Shift: 15°)')}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            press(e.nativeEvent);
          }}
          onKeyDown={(e) => {
            // The Plan's turn keys (ADR-169).
            const deg = turn ? null : bracketTurn(e.key, e.shiftKey);
            if (deg === null || e.ctrlKey || e.metaKey || e.altKey) return;
            e.preventDefault();
            e.stopPropagation();
            useDesign.getState().setRotation(id, (((start + deg) % 360) + 360) % 360);
          }}
        >
          {turn ? `${turn.angle}°` : '⟳'}
        </button>
      </Html>
    </>
  );
}
