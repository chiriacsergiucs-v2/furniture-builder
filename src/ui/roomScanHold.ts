import type { Room } from '../core/room';
import type { ScanResult } from '../persist/gltfRoom';

type Scene = Extract<ScanResult, { ok: true }>['scene'];

/**
 * The model a room was made from, held in memory for this session only (never saved, no schema change) so each wall
 * can take its picture from it. It applies only while the project's room still has the outline it was made with.
 */
let held: { projectId: string; room: Room; scene: Scene; rotationDeg: number } | undefined;

export function holdScan(projectId: string, room: Room, scene: Scene, rotationDeg: number) {
  held = { projectId, room, scene, rotationDeg };
}

const same = (a: Room, b: Room) =>
  a.height === b.height &&
  a.outline.length === b.outline.length &&
  a.outline.every((p, i) => p[0] === b.outline[i][0] && p[1] === b.outline[i][1]);

/** The held model when it is the one this project's room came from, unchanged. */
export function heldScanFor(projectId: string, room: Room) {
  return held && held.projectId === projectId && same(held.room, room) ? held : undefined;
}
