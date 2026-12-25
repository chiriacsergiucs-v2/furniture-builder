import { useThree } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Raycaster, Vector2 } from 'three';
import { wallInward, wallLength, type Room } from '../core/room';
import { snapStep } from '../core/roomEdit';
import { useDesign } from '../store/designStore';
import { onRoomModeOff } from '../store/useRoomMode';
import { DRAG_THRESHOLD_PX } from '../shared/planDrag';
import { S } from './pieceDrag';
import { store } from './wallPictureDrag';

// Move walls (ADR-308): on until tapped off, this page only, never saved. A named exception to ADR-014 (the viewer
// only selects), like Adjust wall picture (ADR-146): the geometry is `moveWall` in core, committed through the store.
const mode = store(false);
// Leaving Room mode turns the tool off and forgets the chosen wall (N474).
onRoomModeOff(() => {
  mode.set(false);
  useDesign.getState().selectRoomWall(null);
});
/** The wall being dragged, how far it has moved (mm along its inward normal) and its length, live. */
const live = store<{ wall: number; by: number; len: number; why: string | null } | null>(null);

/** Move walls on, and the switch for it; turning it off forgets the chosen wall. */
export function useMoveWalls(): [boolean, (on: boolean) => void] {
  return [
    mode.use(),
    (on: boolean) => {
      mode.set(on);
      if (!on) useDesign.getState().selectRoomWall(null);
    },
  ];
}
/** The wall being dragged right now, or null. */
export const useWallLive = () => live.use();

/**
 * Dragging a room wall across the floor in the 3D view (ADR-308). The pointer is turned into a point on the floor
 * plane (y = 0); the wall moves by its displacement along the wall's inward normal (as the plan's handle), in 10 mm
 * steps, whole mm with Alt. Each change is `editRoomWall('move', …)` from the room as it was at the press, amending
 * one undo step. Esc, a second finger or a cancelled pointer put the base room back. The camera does not orbit.
 */
export function useWallDrag() {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const raycaster = useMemo(() => new Raycaster(), []);
  const ndc = useMemo(() => new Vector2(), []);
  const cleanup = useRef<(() => void) | null>(null);
  const orbit = useCallback(
    (on: boolean) => {
      const c = get().controls as { enabled: boolean } | null;
      if (c) c.enabled = on;
    },
    [get],
  );
  const end = useCallback(() => {
    cleanup.current?.();
    cleanup.current = null;
    live.set(null);
    orbit(true);
  }, [orbit]);
  useEffect(() => end, [end]);

  /** Screen point → point on the floor in room mm (x, z), or null when the ray does not meet it. */
  const onFloor = useCallback(
    (clientX: number, clientY: number): [number, number] | null => {
      const r = gl.domElement.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return null;
      ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const { origin: o, direction: d } = raycaster.ray;
      if (Math.abs(d.y) < 1e-6) return null;
      const k = -o.y / d.y;
      if (k <= 0) return null;
      return [(o.x + d.x * k) / S, (o.z + d.z * k) / S];
    },
    [gl, camera, raycaster, ndc],
  );

  return useCallback(
    (
      e: {
        clientX: number;
        clientY: number;
        pointerId: number;
        pointerType: string;
        button: number;
        altKey: boolean;
      },
      wall: number,
    ) => {
      if ((e.pointerType === 'mouse' && e.button !== 0) || cleanup.current) return false;
      const base: Room | undefined = useDesign.getState().project?.room;
      const from = onFloor(e.clientX, e.clientY);
      if (!base || !from) return false;
      const [ix, iz] = wallInward(base, wall);
      const len = wallLength(base, wall);
      const { pointerId } = e;
      const sx = e.clientX,
        sy = e.clientY;
      let dragging = false,
        by = 0,
        made = false,
        alt = e.altKey,
        last = from;
      const apply = (p: [number, number]) => {
        last = p;
        const raw = (p[0] - from[0]) * ix + (p[1] - from[1]) * iz;
        const v = alt ? Math.round(raw) : snapStep(raw);
        if (v === by) return;
        const why = useDesign.getState().editRoomWall('move', wall, v, { base, amend: made });
        live.set({ wall, by: why ? by : v, len, why });
        if (why) return;
        by = v;
        made ||= v !== 0;
      };
      const restore = () => {
        // The base room back, in the same undo step; nothing to put back when nothing was committed.
        if (made) useDesign.getState().editRoomWall('move', wall, 0, { base, amend: true });
      };
      orbit(false);
      live.set({ wall, by: 0, len, why: null });
      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        // A shaky tap only chooses the wall.
        dragging ||= Math.hypot(ev.clientX - sx, ev.clientY - sy) > DRAG_THRESHOLD_PX;
        if (!dragging) return;
        // Along a floor seen edge-on, keep the last readable point.
        apply(onFloor(ev.clientX, ev.clientY) ?? last);
      };
      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId === pointerId) end();
      };
      const cancel = (ev: Event) => {
        if (ev instanceof PointerEvent) {
          // The press itself reaches here only in the capture phase before it starts; ignore the dragging pointer.
          if (ev.pointerId === pointerId) {
            if (ev.type === 'pointercancel') {
              restore();
              end();
            }
            return;
          }
          // A second finger or another pointer: drop the drag and put the wall back.
          if (ev.type === 'pointerdown') {
            restore();
            end();
          }
          return;
        }
        if (ev instanceof KeyboardEvent) {
          if (ev.key === 'Alt') {
            alt = ev.type === 'keydown';
            apply(last);
            return;
          }
          if (ev.type !== 'keydown' || ev.key !== 'Escape') return;
          // Esc cancels the drag only; the app's Esc (clear the selection) does not run too.
          ev.preventDefault();
          ev.stopPropagation();
          restore();
          end();
        }
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', cancel);
      window.addEventListener('pointerdown', cancel, true);
      window.addEventListener('keydown', cancel, true);
      window.addEventListener('keyup', cancel, true);
      cleanup.current = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', cancel);
        window.removeEventListener('pointerdown', cancel, true);
        window.removeEventListener('keydown', cancel, true);
        window.removeEventListener('keyup', cancel, true);
      };
      return true;
    },
    [onFloor, orbit, end],
  );
}
