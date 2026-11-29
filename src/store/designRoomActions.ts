import { modelDrop, moveModelTo } from '../core/modelPlace';
import { moveItems } from '../core/selection';
import { closeOutline, DEFAULT_ROOM_HEIGHT, keepWallFinishes, snapCorner } from '../core/room';
import { mergeWalls, moveWall, splitWall, walkOutline } from '../core/roomEdit';
import { PROJECT_SCHEMA, tapPosition } from '../core/project';
import type { State, StoreHelpers } from './designState';

type RoomActions = Pick<
  State,
  | 'placeAt'
  | 'stopPlacing'
  | 'setRoom'
  | 'startDrawRoom'
  | 'addRoomCorner'
  | 'finishDrawRoom'
  | 'cancelDrawRoom'
  | 'selectRoomWall'
  | 'editRoomWall'
  | 'setRoomFromWalls'
  | 'dropModel'
  | 'startScalePlan'
  | 'addScalePoint'
  | 'cancelScalePlan'
>;

/** The placing, room-drawing and plan-scale actions, split out of designStore.ts. */
export function roomActions(h: StoreHelpers): RoomActions {
  const { set, get, commitProject } = h;
  return {
    placeAt: (x, z) => {
      const { project: p, placingItemId: id, placingIds } = get();
      const it = p?.items.find((i) => i.id === id);
      set({ placingItemId: null, placingIds: [] });
      if (!p || !it) return;
      const position = tapPosition(it, x, z);
      // A just-inserted template moves as a block, in the same undo step as its insert (ADR-123).
      if (placingIds.length) {
        const left = Math.min(
          ...p.items.filter((i) => placingIds.includes(i.id)).map((i) => i.position.x),
        );
        const back = Math.min(
          ...p.items.filter((i) => placingIds.includes(i.id)).map((i) => i.position.z),
        );
        const res = moveItems(p, placingIds, position.x - left, position.z - back);
        if (!res.reason && res.project !== p)
          commitProject(res.project, undefined, { amend: true });
        return;
      }
      commitProject({ ...p, items: p.items.map((i) => (i.id === it.id ? { ...i, position } : i)) });
    },
    stopPlacing: () => set({ placingItemId: null, placingIds: [] }),
    setRoom: (room) => {
      const p = get().project;
      if (!p) return;
      // A room may now hold pipes and outlets (ADR-072): it is saved at the current project version.
      if (room) commitProject({ ...p, room, schemaVersion: PROJECT_SCHEMA });
      else {
        const { room: _r, ...rest } = p;
        void _r;
        commitProject(rest);
      }
    },
    startDrawRoom: () => set({ drawingRoom: [], placingItemId: null }),
    addRoomCorner: (x, z) => {
      const pts = get().drawingRoom;
      if (!pts) return;
      const next = snapCorner(pts[pts.length - 1], x, z, 10, pts.length >= 2 ? pts[0] : undefined);
      // A corner equal to the last one adds no wall (a double tap): ignored (ADR-257).
      const last = pts[pts.length - 1];
      if (last && last[0] === next[0] && last[1] === next[1]) return;
      set({ drawingRoom: [...pts, next] });
    },
    finishDrawRoom: () => {
      const { drawingRoom: pts, project: p } = get();
      if (!p || !pts || pts.length < 3) return false;
      set({ drawingRoom: null });
      commitProject({
        ...p,
        room: {
          height: p.room?.height ?? DEFAULT_ROOM_HEIGHT,
          features: p.room?.features ?? [],
          outline: closeOutline(pts),
          // Wall backgrounds stay on the walls the new outline still has (ADR-145).
          ...keepWallFinishes(p.room?.walls, closeOutline(pts)),
        },
      });
      return true;
    },
    cancelDrawRoom: () => set({ drawingRoom: null }),
    selectRoomWall: (i) => set({ roomWall: i }),
    editRoomWall: (op, i, value, opts) => {
      const p = get().project;
      if (!p?.room) return null;
      const base = opts?.base ?? p.room;
      const res =
        op === 'move'
          ? moveWall(base, i, value)
          : op === 'split'
            ? splitWall(base, i, value)
            : mergeWalls(base, i);
      if (res.reason) return res.reason;
      if (res.room === p.room) return null;
      commitProject({ ...p, room: res.room, schemaVersion: PROJECT_SCHEMA }, undefined, {
        amend: opts?.amend,
        also: { roomWall: res.wall ?? i },
      });
      return null;
    },
    setRoomFromWalls: (steps) => {
      const p = get().project;
      const { outline, issues } = walkOutline(steps);
      if (!p || issues.length) return false;
      commitProject({
        ...p,
        room: {
          height: p.room?.height ?? DEFAULT_ROOM_HEIGHT,
          features: p.room?.features ?? [],
          outline,
          ...keepWallFinishes(p.room?.walls, outline),
        },
        schemaVersion: PROJECT_SCHEMA,
      });
      return true;
    },
    dropModel: (id, dx, dz, snap) => {
      const p = get().project;
      const pieces = get().projectModel?.pieces;
      if (!p || !pieces) return;
      const d = modelDrop(p, pieces, id, dx, dz, snap);
      if (!d) return;
      const next = moveModelTo(p, id, d.position);
      if (next !== p) commitProject(next);
    },
    startScalePlan: () =>
      set({ scalingPlan: [], scaleSamePoint: false, drawingRoom: null, placingItemId: null }),
    addScalePoint: (pt) => {
      const pts = get().scalingPlan;
      const p = get().project;
      if (!pts || !p?.planPicture) return;
      if (!pts.length) return set({ scalingPlan: [pt], scaleSamePoint: false });
      const a = pts[0];
      // Two taps on the same pixel give no distance: Set the scale stays on, waiting for another point (ADR-257).
      if (a[0] === pt[0] && a[1] === pt[1]) return set({ scaleSamePoint: true });
      set({ scalingPlan: null, scaleSamePoint: false });
      commitProject({ ...p, planPicture: { ...p.planPicture, a, b: pt } });
    },
    cancelScalePlan: () => set({ scalingPlan: null, scaleSamePoint: false }),
  };
}
