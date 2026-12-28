// ADR-326: the 3D views' screen-free part beyond the boards: which board a tap meets (G-745), where a wall picture's
// part stands (ADR-146) and a board's picture coordinates (ADR-048). Every size comes from the model (ADR-004); no expo
// or react-native here.
import { inPlaneAxes } from '@furniture-builder/core/geometry';
import { wallLength, type Room, type WallRect } from '@furniture-builder/core/room';
import { planeUvs } from '@furniture-builder/core/surface';
import type { MaterialImage, Panel } from '@furniture-builder/core/types';
import {
  wallAxes,
  wallPlanePoint,
  wallToRoom,
  type PictureHandle,
} from '@furniture-builder/core/wallPicture';
import { DoubleSide, Mesh, MeshBasicMaterial, Plane, Raycaster, Vector3, type Ray } from 'three';
import { geometryOf, type BoardUv } from './boards3d';
import type { Board } from './scene3d';

/** The nearest board the ray meets, and where (mm). */
export function hitBoard(boards: readonly Board[], ray: Ray) {
  const caster = new Raycaster(ray.origin, ray.direction);
  const material = new MeshBasicMaterial({ side: DoubleSide });
  let best: { id: string; far: number; point: [number, number, number] } | undefined;
  for (const board of boards) {
    const { solid, edges } = geometryOf(board);
    const [hit] = caster.intersectObject(new Mesh(solid, material));
    if (hit && (!best || hit.distance < best.far))
      best = { id: board.id, far: hit.distance, point: hit.point.toArray() };
    solid.dispose();
    edges.dispose();
  }
  material.dispose();
  return best;
}

/** The picture coordinates of a panel's board; none for a moulding, whose outline is its cross-section. */
export function boardUv(panel: Panel, img: MaterialImage): BoardUv | undefined {
  if (panel.section) return undefined;
  const [s, t] = inPlaneAxes(panel.thicknessAxis);
  return (points) => planeUvs(panel, img, s, t, points);
}

/** A point of wall `wall`'s inner face, `u` mm from its left end and `y` up, `out` mm into the room. */
export function onWall(
  room: Room,
  wall: number,
  u: number,
  y: number,
  out = 0,
): [number, number, number] {
  const [x, z] = wallToRoom(room, wall, u);
  const [nx, nz] = wallAxes(room, wall).inward;
  return [x + nx * out, y, z + nz * out];
}

/** The turn about y that makes a plane facing +z face into the room from the wall; its +x then runs to the right. */
export function wallTurn(room: Room, wall: number): number {
  const [nx, nz] = wallAxes(room, wall).inward;
  return nz > 0 ? 0 : nz < 0 ? Math.PI : nx > 0 ? Math.PI / 2 : -Math.PI / 2;
}

export const coreRay = (ray: Ray) => ({
  origin: ray.origin.toArray(),
  dir: ray.direction.toArray(),
});

/** The nearest wall the ray meets from inside the room, and where on it (mm from its left end, and up). */
export function wallAt(room: Room, ray: Ray) {
  let best: { wall: number; u: number; y: number; far: number } | undefined;
  room.outline.forEach((_, wall) => {
    const at = wallPlanePoint(coreRay(ray), room, wall);
    if (!at || at.u < 0 || at.u > wallLength(room, wall) || at.y < 0 || at.y > room.height) return;
    const [x, y, z] = onWall(room, wall, at.u, at.y);
    const [nx, nz] = wallAxes(room, wall).inward;
    if ((ray.origin.x - x) * nx + (ray.origin.z - z) * nz <= 0) return;
    const far = Math.hypot(ray.origin.x - x, ray.origin.y - y, ray.origin.z - z);
    if (!best || far < best.far) best = { wall, ...at, far };
  });
  return best;
}

/** What a drag starting at a wall point takes: an edge or corner within `slop`, else the whole picture. */
export function handleAt(r: WallRect, u: number, y: number, slop: number): PictureHandle {
  const near = (a: number, b: number) => Math.abs(a - b) <= slop;
  const ns = near(y, r.y + r.h) ? 'n' : near(y, r.y) ? 's' : '';
  const ew = near(u, r.x + r.w) ? 'e' : near(u, r.x) ? 'w' : '';
  return ((ns + ew) as PictureHandle) || 'move';
}

/** The height (mm) the ray reaches on the upright plane through `point` that faces the camera. */
export function heightAt(ray: Ray, point: [number, number, number]): number | undefined {
  const normal = new Vector3(ray.direction.x, 0, ray.direction.z).normalize();
  const plane = new Plane().setFromNormalAndCoplanarPoint(normal, new Vector3(...point));
  return ray.intersectPlane(plane, new Vector3())?.y;
}
