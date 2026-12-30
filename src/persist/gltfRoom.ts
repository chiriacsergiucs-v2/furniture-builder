/**
 * A GLB as the room (glue only, loaded only when a room model is imported): the file is checked, read with three's
 * loader (src/persist/gltf.ts), walked into world space and handed to the pure core (packages/core/src/roomScan.ts), which
 * decides the outline and height. `drawWall` draws one wall of the same model as a flat picture for the wall
 * background (ADR-145, ADR-146). Nothing here is stored; nothing is requested from the network (ADR-002).
 */
import {
  DirectionalLight,
  Group,
  HemisphereLight,
  Matrix4,
  Mesh,
  OrthographicCamera,
  Scene,
  WebGLRenderer,
  type InstancedMesh,
  type Object3D,
} from 'three';
import { t } from '@furniture-builder/i18n';
import { checkGltf, elementLimitOf, MODEL_LIMITS } from '@furniture-builder/core/model3d';
import type { Room } from '@furniture-builder/core/room';
import {
  roomFromMeshes,
  type MeshScanResult,
  type ScanMesh,
} from '@furniture-builder/core/roomMeshes';
import { wallView, type ScanFrame } from '@furniture-builder/core/roomScanFrame';
import { parseGltf } from './gltf';

export type ScanResult =
  | (Omit<Extract<MeshScanResult, { ok: true }>, 'frame'> & { scene: Object3D })
  | { ok: false; problems: string[] };

/** What the wall renderer needs besides the scene: kept per scene, never saved. */
const frames = new WeakMap<Object3D, ScanFrame>();

export async function scanToRoom(bytes: ArrayBuffer, fileName: string): Promise<ScanResult> {
  try {
    const ok = checkGltf(fileName, new Uint8Array(bytes));
    if (!ok.ok) return { ok: false, problems: [ok.problem] };
    let scene: Object3D;
    try {
      scene = await parseGltf(bytes);
    } catch {
      return {
        ok: false,
        problems: [t('{file} could not be read as a 3D model.', { file: fileName })],
      };
    }
    scene.updateMatrixWorld(true);
    const meshes: ScanMesh[] = [];
    let skinned = false;
    // Totals with every instance expanded: nothing past the limits is copied (the core refuses it).
    let vertices = 0;
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      // A hidden mesh (or one under a hidden node) is not part of the room.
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
      if (vertices > elementLimitOf(MODEL_LIMITS.triangles)) {
        vertices = Infinity;
        return;
      }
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
    if (vertices === Infinity && !skinned)
      return {
        ok: false,
        problems: [
          t('{file} declares more data than a model within the limits needs.', { file: fileName }),
        ],
      };
    const made = roomFromMeshes(meshes, fileName, skinned);
    if (!made.ok) return made;
    const { frame, ...result } = made;
    if (frame) frames.set(scene, frame);
    return { ...result, scene };
  } catch (e) {
    console.error('scanToRoom failed', e);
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

/** Longest picture side in pixels, before the graphics card's own limits. */
const MAX_SIDE = 4096;
/** Camera distance in front of the wall and depth drawn behind it, in metres: the wall and what stands against it. */
const IN_FRONT_M = 0.5;
const BEHIND_M = 0.5;
const CLEAR = '#c9cdc8';

/**
 * The picture, and when it had to be drawn smaller than asked (a wall larger than the longest side allowed), the
 * pixels per metre used and that longest side, so the user is told (G-631).
 */
type WallDrawing =
  | {
      ok: true;
      file: File;
      scaledDown?: { pxPerMetre: number; askedPxPerMetre: number; maxPx: number };
    }
  | { ok: false; problem: string };

/** True when some sampled pixel differs from the clear colour: the model was drawn into the picture. */
function drawn(gl: WebGLRenderingContext | WebGL2RenderingContext, w: number, h: number): boolean {
  const px = new Uint8Array(4);
  const [r, g, b] = [0xc9, 0xcd, 0xc8];
  const steps = 24;
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < steps; j++) {
      gl.readPixels(
        Math.min(w - 1, Math.floor(((i + 0.5) * w) / steps)),
        Math.min(h - 1, Math.floor(((j + 0.5) * h) / steps)),
        1,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        px,
      );
      if (Math.abs(px[0] - r) > 2 || Math.abs(px[1] - g) > 2 || Math.abs(px[2] - b) > 2)
        return true;
    }
  return false;
}

/**
 * Wall `wall` of the room seen from inside as a PNG: its left end at the left edge, the floor at the bottom, so the
 * picture covers the whole wall exactly (ADR-146, no fit). `pxPerMetre` is 100 unless the wall is too large for one
 * canvas or the graphics card; then `scaledDown` says so. A problem names the cause: no frame, no WebGL, nothing drawn, or an unknown failure.
 */
export async function drawWall(
  scene: Object3D,
  room: Room,
  wall: number,
  rotationDeg: number,
  pxPerMetre = 100,
): Promise<WallDrawing> {
  const fail = (problem: string): WallDrawing => ({ ok: false, problem });
  const frame = frames.get(scene);
  if (!frame || wall < 0 || wall >= room.outline.length)
    return fail(t('The 3D model could not draw this wall.'));
  const view = wallView(room, wall);
  const canvas = document.createElement('canvas');
  let renderer: WebGLRenderer | undefined;
  try {
    try {
      renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    } catch {
      return fail(t('Drawing a wall from the 3D model needs WebGL, which is not available here.'));
    }
    const gl = renderer.getContext();
    const limit = Math.min(
      MAX_SIDE,
      Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)) || MAX_SIDE,
      Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || MAX_SIDE,
    );
    const scale = Math.min(pxPerMetre, limit / Math.max(view.widthM, view.heightM));
    const w = Math.max(1, Math.floor(view.widthM * scale)),
      hpx = Math.max(1, Math.floor(view.heightM * scale));
    renderer.setSize(w, hpx, false);
    renderer.setClearColor(CLEAR, 1);
    const stage = new Scene();
    stage.add(new HemisphereLight('#ffffff', '#9aa09a', 2));
    // Plan frame: turn the model like the footprint was turned (three's rotation.y is the same turn), shift its
    // corner to the plan's 0, 0 and its floor to y 0.
    const holder = new Group();
    holder.add(scene.clone(true));
    holder.rotation.y = ((rotationDeg ?? frame.rotationDeg) * Math.PI) / 180;
    holder.position.set(-frame.originM[0], -frame.floorM, -frame.originM[1]);
    stage.add(holder);
    const [cx, cy, cz] = view.centre;
    // The sun shines from inside the room onto this wall, whatever its direction.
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
    renderer.render(stage, cam);
    if (!drawn(gl, w, hpx)) return fail(t('Nothing of the 3D model was drawn on this wall.'));
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
    if (!blob) return fail(t('The 3D model could not draw this wall.'));
    return {
      ok: true,
      file: new File([blob], `wall-${wall + 1}.png`, { type: 'image/png' }),
      ...(scale < pxPerMetre
        ? {
            scaledDown: {
              pxPerMetre: Math.floor(scale),
              askedPxPerMetre: pxPerMetre,
              maxPx: Math.floor(limit),
            },
          }
        : {}),
    };
  } catch (e) {
    console.error('drawWall failed', e);
    return fail(t('The 3D model could not draw this wall.'));
  } finally {
    renderer?.dispose();
    renderer?.forceContextLoss();
  }
}
