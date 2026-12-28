// ADR-326: what the phone's room screen needs besides the shared room code: new doors, windows and zones with the web
// app's starting sizes (src/ui/RoomFeatures.tsx), and the plan's frame on screen. No geometry of the model.
import { newId } from '@furniture-builder/core/design';
import {
  DEFAULT_OUTLET_ZONE,
  DEFAULT_PIPE_ZONE,
  type Room,
  type RoomFeature,
} from '@furniture-builder/core/room';

/** A wall edit of `core/roomEdit`: the room, and why nothing changed when it did not. */
export type RoomEdit = { room: Room; reason?: string };

/** Default labels of new room features: stored in the project, so kept in English. */
const LABEL: Record<RoomFeature['kind'], string> = {
  door: 'Door',
  window: 'Window',
  obstacle: 'Obstacle',
  pipe: 'Pipe',
  outlet: 'Outlet',
};

export function newFeature(room: Room, kind: RoomFeature['kind']): RoomFeature {
  // The lowest number its kind does not use yet, so no two features share a name (ADR-257).
  const used = new Set(room.features.map((f) => f.label));
  let n = 1;
  while (used.has(`${LABEL[kind]} ${n}`)) n++;
  const base = { id: newId(), kind, label: `${LABEL[kind]} ${n}`, depth: 0 };
  switch (kind) {
    case 'door':
      return {
        ...base,
        wall: room.outline.length - 1,
        from: 100,
        width: 800,
        sill: 0,
        height: 2000,
      };
    case 'window':
      return { ...base, wall: 0, from: 500, width: 1000, sill: 900, height: 1200 };
    case 'pipe':
    case 'outlet': {
      const size = kind === 'pipe' ? DEFAULT_PIPE_ZONE : DEFAULT_OUTLET_ZONE;
      const from = kind === 'pipe' ? 200 : 400;
      return { ...base, wall: 0, from, width: size, sill: 300, height: size };
    }
    case 'obstacle':
      return { ...base, wall: 0, from: 0, width: 600, sill: 100, height: 600, depth: 100 };
  }
}

/** The part of the plan shown, in room mm. */
export interface PlanFrame {
  x: number;
  z: number;
  w: number;
  d: number;
}

const MARGIN = 250;

/** Everything drawn, with a margin: the walls and the pieces' outlines. */
export function planFrame(points: readonly (readonly [number, number])[]): PlanFrame {
  if (!points.length) return { x: 0, z: 0, w: 3000, d: 3000 };
  const xs = points.map((p) => p[0]),
    zs = points.map((p) => p[1]);
  const x = Math.min(...xs) - MARGIN,
    z = Math.min(...zs) - MARGIN;
  return { x, z, w: Math.max(...xs) + MARGIN - x, d: Math.max(...zs) + MARGIN - z };
}

/** A tap on a drawing of `frame`, fitted and centred in `width` × `height` px, as a room point. */
export function tapPoint(
  frame: PlanFrame,
  size: { width: number; height: number },
  px: number,
  py: number,
): { x: number; z: number } {
  const scale = Math.min(size.width / frame.w, size.height / frame.d);
  return {
    x: Math.round(frame.x + (px - (size.width - frame.w * scale) / 2) / scale),
    z: Math.round(frame.z + (py - (size.height - frame.d * scale) / 2) / scale),
  };
}
