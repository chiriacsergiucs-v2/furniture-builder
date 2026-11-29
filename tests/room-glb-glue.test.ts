// @vitest-environment jsdom
// The lazy glue (src/persist/gltfRoom.ts) with the file reader stood in: hidden meshes are skipped, instanced meshes
// are refused with a problem, the frame decides whether wall pictures are offered, and drawing without WebGL says so.
import {
  BufferGeometry,
  BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
} from 'three';
import { describe, expect, it, vi } from 'vitest';

const scene = vi.hoisted(() => ({ current: undefined as unknown }));
vi.mock('../src/persist/gltf', () => ({ parseGltf: async () => scene.current }));
vi.mock('../src/core/model3d', async (orig) => ({
  ...(await orig<typeof import('../src/core/model3d')>()),
  checkGltf: () => ({ ok: true }),
}));

function geo(poly: [number, number][], floor: number, ceiling: number) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const [x, z] of poly) pos.push(x, floor, z, x, ceiling, z);
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const [b0, t0, b1, t1] = [2 * i, 2 * i + 1, 2 * ((i + 1) % n), 2 * ((i + 1) % n) + 1];
    idx.push(b0, b1, t1, b0, t1, t0);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3));
  g.setIndex(idx);
  return g;
}
const RECT: [number, number][] = [
  [0, 0],
  [4, 0],
  [4, 3],
  [0, 3],
];
const mat = new MeshBasicMaterial();

describe('room scan glue', () => {
  it('skips a hidden mesh, offers wall pictures, and drawing without WebGL names the cause', async () => {
    const root = new Group();
    root.add(new Mesh(geo(RECT, 0, 2.5), mat));
    // A hidden second room that would otherwise make two loops.
    const hidden = new Group();
    hidden.visible = false;
    hidden.add(
      new Mesh(
        geo(
          [
            [10, 10],
            [12, 10],
            [12, 12],
            [10, 12],
          ],
          0,
          2.5,
        ),
        mat,
      ),
    );
    root.add(hidden);
    scene.current = root;
    const { scanToRoom, drawWall } = await import('../src/persist/gltfRoom');
    const r = await scanToRoom(new ArrayBuffer(8), 'room.glb');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.wallPictures).toBe(true);
    expect(r.straightened).toEqual([]);
    expect(r.room.height).toBe(2500);
    const d = await drawWall(r.scene, r.room, 0, r.rotationDeg);
    expect(d).toEqual({
      ok: false,
      problem: 'Drawing a wall from the 3D model needs WebGL, which is not available here.',
    });
  });

  it('refuses an instanced mesh with its own problem', async () => {
    const root = new Group();
    root.add(new Mesh(geo(RECT, 0, 2.5), mat));
    root.add(new InstancedMesh(geo(RECT, 0, 1), mat, 2));
    scene.current = root;
    const { scanToRoom } = await import('../src/persist/gltfRoom');
    const r = await scanToRoom(new ArrayBuffer(8), 'room.glb');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.problems.join(' ')).toMatch(/instanced or skinned/);
  });
});
