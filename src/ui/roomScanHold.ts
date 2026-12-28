import type { Room } from '@furniture-builder/core/room';
import type { ScanResult } from '../persist/gltfRoom';

type Scene = Extract<ScanResult, { ok: true }>['scene'];

/**
 * The model a room was made from, held in memory for this session only (never saved, no schema change) so each wall
 * can take its picture from it. It applies only while the project's room still has the outline it was made with.
 */
let held: { projectId: string; room: Room; scene: Scene; rotationDeg: number } | undefined;

type Disposable = { dispose?: () => void };

/**
 * Free the graphics memory of a model that is no longer held (G-631): its geometries, materials and their textures.
 * Duck-typed so this file does not pull three into the main bundle; a part that fails to free is skipped.
 */
function release(scene: Scene) {
  const seen = new Set<unknown>();
  const free = (x: unknown) => {
    if (!x || typeof x !== 'object' || seen.has(x)) return;
    seen.add(x);
    try {
      (x as Disposable).dispose?.();
    } catch (e) {
      console.error('could not free part of a 3D model', e);
    }
  };
  try {
    scene.traverse((o) => {
      const m = o as { geometry?: unknown; material?: unknown };
      free(m.geometry);
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        if (!mat || typeof mat !== 'object') continue;
        for (const v of Object.values(mat as Record<string, unknown>))
          if ((v as { isTexture?: boolean } | null)?.isTexture) free(v);
        free(mat);
      }
    });
  } catch (e) {
    console.error('could not free a 3D model', e);
  }
}

export function holdScan(projectId: string, room: Room, scene: Scene, rotationDeg: number) {
  const before = held?.scene;
  held = { projectId, room, scene, rotationDeg };
  if (before && before !== scene) release(before);
}

const same = (a: Room, b: Room) =>
  a.height === b.height &&
  a.outline.length === b.outline.length &&
  a.outline.every((p, i) => p[0] === b.outline[i][0] && p[1] === b.outline[i][1]);

/** The held model when it is the one this project's room came from, unchanged. */
export function heldScanFor(projectId: string, room: Room) {
  return held && held.projectId === projectId && same(held.room, room) ? held : undefined;
}
