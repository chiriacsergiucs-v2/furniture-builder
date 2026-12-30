// ADR-326: a room from a 3D model, and pictures of its walls (ADR-146). The reading of the room is the shared core's
// (roomMeshes.ts); this walks three's scene and draws a wall off the screen.
import '@react-three/fiber/native';
import {
  DirectionalLight,
  Group,
  HemisphereLight,
  Matrix4,
  Mesh,
  OrthographicCamera,
  Scene,
  type InstancedMesh,
  type Object3D,
} from 'three';
import { checkGltf, elementLimitOf, MODEL_LIMITS } from '@furniture-builder/core/model3d';
import type { Room } from '@furniture-builder/core/room';
import {
  roomFromMeshes,
  type MeshScanResult,
  type ScanMesh,
} from '@furniture-builder/core/roomMeshes';
import { wallView } from '@furniture-builder/core/roomScanFrame';
import { t } from '@furniture-builder/i18n';
import { renderToFile } from './glRender';
import { parseModel } from './modelStore';
import { storePicture, type Picture } from './pictures';

type Made = Extract<MeshScanResult, { ok: true }>;
export type Scan = Made & { scene: Object3D; file: string };

export async function scanRoom(
  bytes: Uint8Array,
  fileName: string,
): Promise<Scan | { ok: false; problems: string[] }> {
  try {
    const ok = checkGltf(fileName, bytes);
    if (!ok.ok) return { ok: false, problems: [ok.problem] };
    let scene: Object3D;
    try {
      scene = await parseModel(bytes, true);
    } catch {
      return {
        ok: false,
        problems: [t('{file} could not be read as a 3D model.', { file: fileName })],
      };
    }
    scene.updateMatrixWorld(true);
    const meshes: ScanMesh[] = [];
    let skinned = false;
    let vertices = 0;
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      for (let a: Object3D | null = o; a; a = a.parent) if (!a.visible) return;
      if ((o as { isSkinnedMesh?: boolean }).isSkinnedMesh) {
        skinned = true;
        return;
      }
      const g = o.geometry;
      const p = g.attributes.position;
      if (!p || !p.count) return;
      const copies = (o as InstancedMesh).isInstancedMesh ? (o as InstancedMesh).count : 1;
      // No copies draws nothing, and would be read into memory without counting against the limit.
      if (copies < 1) return;
      vertices += p.count * copies;
      // Nothing past the limit is copied.
      if (vertices > elementLimitOf(MODEL_LIMITS.triangles)) return;
      const positions = new Float64Array(p.count * 3);
      for (let i = 0; i < p.count; i++) positions.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3);
      const index = g.index
        ? Array.from({ length: g.index.count }, (_, i) => g.index!.getX(i))
        : null;
      const instance = new Matrix4();
      meshes.push({
        positions,
        index,
        worlds: Array.from({ length: copies }, (_, n) => {
          const world = o.matrixWorld.clone();
          if ((o as InstancedMesh).isInstancedMesh) {
            (o as InstancedMesh).getMatrixAt(n, instance);
            world.multiply(instance);
          }
          return world.elements;
        }),
      });
    });
    if (vertices > elementLimitOf(MODEL_LIMITS.triangles) && !skinned)
      return {
        ok: false,
        problems: [
          t('{file} declares more data than a model within the limits needs.', { file: fileName }),
        ],
      };
    const made = roomFromMeshes(meshes, fileName, skinned);
    return made.ok ? { ...made, scene, file: fileName } : made;
  } catch {
    return {
      ok: false,
      problems: [
        t(
          'The 3D model could not be turned into a room. Try another .glb or .gltf file, or draw the room.',
        ),
      ],
    };
  }
}

/**
 * The model the room was made from, held for this session only (never saved), so each wall can take its picture from
 * it. It applies only while the project's room still has the outline it was made with.
 */
let held: { projectId: string; scan: Scan } | undefined;

export function holdScan(projectId: string, scan: Scan) {
  held = { projectId, scan };
}

export function heldScanFor(projectId: string, room: Room): Scan | undefined {
  const same = held?.scan.room;
  return held &&
    held.projectId === projectId &&
    same &&
    same.height === room.height &&
    same.outline.length === room.outline.length &&
    same.outline.every((p, i) => p[0] === room.outline[i]![0] && p[1] === room.outline[i]![1])
    ? held.scan
    : undefined;
}

/** Longest picture side drawn; the stored picture is at most the texture size anyway. */
const MAX_SIDE = 2048;
const IN_FRONT_M = 0.5;
const BEHIND_M = 0.5;
const CLEAR = '#c9cdc8';

export type WallDrawn = Picture & { note?: string };

/** Wall `wall` seen from inside as a stored picture that covers the whole wall exactly (ADR-146). Never throws. */
export async function drawWall(scan: Scan, room: Room, wall: number): Promise<WallDrawn> {
  const fail = (problem: string): WallDrawn => ({ ok: false, problem });
  const frame = scan.frame;
  if (!frame || wall < 0 || wall >= room.outline.length)
    return fail(t('The 3D model could not draw this wall.'));
  try {
    const view = wallView(room, wall);
    const pxPerMetre = 100;
    const scale = Math.min(pxPerMetre, MAX_SIDE / Math.max(view.widthM, view.heightM));
    const w = Math.max(1, Math.floor(view.widthM * scale)),
      h = Math.max(1, Math.floor(view.heightM * scale));
    const stage = new Scene();
    stage.add(new HemisphereLight('#ffffff', '#9aa09a', 2));
    const holder = new Group();
    holder.add(scan.scene.clone(true));
    holder.rotation.y = (scan.rotationDeg * Math.PI) / 180;
    holder.position.set(-frame.originM[0], -frame.floorM, -frame.originM[1]);
    stage.add(holder);
    const [cx, cy, cz] = view.centre;
    const sun = new DirectionalLight('#ffffff', 1.5);
    sun.position.set(cx + view.inward[0] * 2, cy + 2, cz + view.inward[1] * 2);
    sun.target.position.set(cx, cy, cz);
    stage.add(sun, sun.target);
    const cam = new OrthographicCamera(
      -view.widthM / 2,
      view.widthM / 2,
      view.heightM / 2,
      -view.heightM / 2,
      0.001,
      IN_FRONT_M + BEHIND_M,
    );
    cam.position.set(cx + view.inward[0] * IN_FRONT_M, cy, cz + view.inward[1] * IN_FRONT_M);
    cam.up.set(0, 1, 0);
    cam.lookAt(cx, cy, cz);
    const uri = await renderToFile(stage, cam, w, h, CLEAR);
    const picture = await storePicture(uri, `wall-${wall + 1}.png`);
    if (!picture.ok || scale >= pxPerMetre) return picture;
    return {
      ...picture,
      note: t(
        '{name} was drawn at {p} pixels per metre instead of {q}, because its picture would be longer than {max} pixels.',
        {
          name: t('Wall {n}', { n: wall + 1 }),
          p: Math.floor(scale),
          q: pxPerMetre,
          max: MAX_SIDE,
        },
      ),
    };
  } catch {
    return fail(t('The 3D model could not draw this wall.'));
  }
}
