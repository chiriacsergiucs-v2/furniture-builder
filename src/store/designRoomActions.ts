import { modelDrop, moveModelTo } from '@furniture-builder/core/modelPlace';
import {
  closeOutline,
  DEFAULT_ROOM_HEIGHT,
  keepWallFinishes,
  snapCorner,
} from '@furniture-builder/core/room';
import { mergeWalls, moveWall, splitWall, walkOutline } from '@furniture-builder/core/roomEdit';
import { PROJECT_SCHEMA } from '@furniture-builder/core/project';
import type { State, StoreHelpers } from './designState';

type RoomActions = Pick<
  State,
  | 'setRoom'
  | 'startDrawRoom'
  | 'addRoomCorner'
  | 'finishDrawRoom'
  | 'cancelDrawRoom'
  | 'selectRoomWall'
  | 'editRoomWall'
  | 'markRoomDrag'
  | 'setRoomFromWalls'
  | 'dropModel'
  | 'startScalePlan'
  | 'addScalePoint'
  | 'cancelScalePlan'
>;

/** The room-drawing and plan-scale actions, split out of designStore.ts. */
export function roomActions(h: StoreHelpers): RoomActions {
  const { set, get, commitProject } = h;
  return {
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
    startDrawRoom: () => set({ drawingRoom: [] }),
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
    markRoomDrag: () => {
      const s = get();
      const before = {
        project: s.project,
        projectModel: s.projectModel,
        projectPast: s.projectPast,
        projectPastNames: s.projectPastNames,
        projectFuture: s.projectFuture,
        projectFutureNames: s.projectFutureNames,
        projectHistoryTrimmed: s.projectHistoryTrimmed,
        notice: s.notice,
      };
      // Dirty again: the dragged room may already have been saved.
      return () => set({ ...before, projectDirtyAt: Date.now() });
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
    startScalePlan: () => set({ scalingPlan: [], scaleSamePoint: false, drawingRoom: null }),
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
