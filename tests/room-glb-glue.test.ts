// @vitest-environment jsdom
// The lazy glue (src/persist/gltfRoom.ts) with the file reader stood in: hidden meshes are skipped, instanced meshes
// are expanded within the limits, skinned ones refused, the frame decides whether wall pictures are offered, and drawing without WebGL says so.
import {
  BoxGeometry,
  BufferGeometry,
  BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  SkinnedMesh,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import { validateRoom } from '@furniture-builder/core/room';
import { cadRoomTriangles } from './find-it/room-fixture';

const scene = vi.hoisted(() => ({ current: undefined as unknown }));
const search = vi.hoisted(() => ({ override: undefined as unknown }));
vi.mock('@furniture-builder/core/roomOpenings', async (orig) => {
  const real = await orig<typeof import('@furniture-builder/core/roomOpenings')>();
  return {
    ...real,
    openingsFromTriangles: (...a: Parameters<typeof real.openingsFromTriangles>) =>
      (search.override as ReturnType<typeof real.openingsFromTriangles> | undefined) ??
      real.openingsFromTriangles(...a),
  };
});
vi.mock('../src/persist/gltf', () => ({ parseGltf: async () => scene.current }));
vi.mock('@furniture-builder/core/model3d', async (orig) => ({
  ...(await orig<typeof import('@furniture-builder/core/model3d')>()),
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
/** The corners in a fixed order: which corner a scan starts from is not what these tests are about. */
const sorted = (pts: number[][]) => pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);

function soup(tris: number[]) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(Float32Array.from(tris), 3));
  return g;
}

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

  it('reads each instance of an instanced mesh as its own mesh', async () => {
    const root = new Group();
    const walls = new InstancedMesh(geo(RECT, 0, 2.5), mat, 1);
    // The one instance stands 1 m along x: the room comes out where the instance is, not where the mesh is.
    walls.setMatrixAt(0, new Matrix4().makeTranslation(1, 0, 0));
    root.add(walls);
    scene.current = root;
    const { scanToRoom } = await import('../src/persist/gltfRoom');
    const r = await scanToRoom(new ArrayBuffer(8), 'room.glb');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.room.height).toBe(2500);
  });

  it('refuses instances that add up to more triangles than the limit', async () => {
    const root = new Group();
    root.add(new InstancedMesh(geo(RECT, 0, 2.5), mat, 100_000));
    scene.current = root;
    const { scanToRoom } = await import('../src/persist/gltfRoom');
    const r = await scanToRoom(new ArrayBuffer(8), 'room.glb');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.problems.join(' ')).toMatch(/triangles/);
  });

  it('counts the vertices of every instance, not only of the mesh', async () => {
    const root = new Group();
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(3000), 3));
    g.setIndex([0, 1, 2]);
    // 20 001 000 vertices over the 20 000 000 allowed; only 20 001 triangles.
    root.add(new InstancedMesh(g, mat, 20_001));
    scene.current = root;
    const { scanToRoom } = await import('../src/persist/gltfRoom');
    const r = await scanToRoom(new ArrayBuffer(8), 'room.glb');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.problems.join(' ')).toMatch(/more data/);
  });

  it('refuses a skinned mesh with its own problem', async () => {
    const root = new Group();
    root.add(new SkinnedMesh(geo(RECT, 0, 1), mat));
    scene.current = root;
    const { scanToRoom } = await import('../src/persist/gltfRoom');
    const r = await scanToRoom(new ArrayBuffer(8), 'room.glb');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.problems.join(' ')).toMatch(/skinned/);
  });

  // A CAD-made room (user 2026-11-29): separate wall boxes with one side open, boards for a floor and furniture at table
  // height. No closed wall ring and more vertices at table height than at the wall tops.
  function cadRoom() {
    const root = new Group();
    const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const m = new Mesh(new BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      root.add(m);
    };
    box(5.28, 2.6, 0.14, 2.5, 1.3, -0.07); // north wall
    box(5.28, 2.6, 0.14, 2.5, 1.3, 4.07); // south wall
    box(0.14, 2.6, 4, -0.07, 1.3, 2); // west wall; the east side is open
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 4; c++) {
        const [x0, x1] = [c * 1.25 + (c ? 0.001 : 0), (c + 1) * 1.25 - (c < 3 ? 0.001 : 0)];
        const [z0, z1] = [r * (4 / 3) + (r ? 0.001 : 0), (r + 1) * (4 / 3) - (r < 2 ? 0.001 : 0)];
        box(x1 - x0, 0.008, z1 - z0, (x0 + x1) / 2, -0.004, (z0 + z1) / 2);
      }
    for (let i = 0; i < 15; i++) box(0.1, 0.1, 0.1, 1 + i * 0.2, 0.9, 1 + (i % 3) * 0.5);
    return root;
  }

  it('takes the room from the floor when the walls do not close, and its height from the wall tops', async () => {
    scene.current = cadRoom();
    const { scanToRoom } = await import('../src/persist/gltfRoom');
    const r = await scanToRoom(new ArrayBuffer(8), 'cad-room.glb');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.source).toBe('floor');
    expect(r.sliceMm).toBeNull();
    expect(r.room.height).toBe(2600);
    expect(r.room.outline).toEqual([
      [0, 0],
      [5000, 0],
      [5000, 4000],
      [0, 4000],
    ]);
    expect(r.wallPictures).toBe(true);
  });

  it('reads the same room when the whole scene is mirrored', async () => {
    const root = cadRoom();
    root.scale.x = -1;
    scene.current = root;
    const { scanToRoom } = await import('../src/persist/gltfRoom');
    const r = await scanToRoom(new ArrayBuffer(8), 'cad-room.glb');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.source).toBe('floor');
    expect(r.room.outline).toEqual([
      [0, 0],
      [5000, 0],
      [5000, 4000],
      [0, 4000],
    ]);
  });

  // A wall ring (user 2026-11-29): one mesh, an outer loop and an inner loop (the inner box has flipped winding), the
  // inner face 6000 x 5000 mm minus 0.2 m walls. Furniture touches the inner wall.
  function prism(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    y0: number,
    y1: number,
    inward: boolean,
  ) {
    // Side faces; (p, q) walked counter-clockwise has its normal on the left (inside), clockwise on the right (outside).
    const walk: [number, number][] = inward
      ? [
          [x0, z0],
          [x1, z0],
          [x1, z1],
          [x0, z1],
        ]
      : [
          [x0, z0],
          [x0, z1],
          [x1, z1],
          [x1, z0],
        ];
    const out: number[] = [];
    for (let i = 0; i < 4; i++) {
      const [p, q] = [walk[i], walk[(i + 1) % 4]];
      out.push(p[0], y0, p[1], q[0], y0, q[1], q[0], y1, q[1]);
      out.push(p[0], y0, p[1], q[0], y1, q[1], p[0], y1, p[1]);
    }
    return out;
  }
  const ringTris = (y0: number, y1: number) => [
    ...prism(0, 0, 6, 5, y0, y1, false),
    ...prism(0.2, 0.2, 5.8, 4.8, y0, y1, true),
  ];
  const INNER = [
    [0, 0],
    [5600, 0],
    [5600, 4600],
    [0, 4600],
  ];
  function furniture(root: Group) {
    const b = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const m = new Mesh(new BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      root.add(m);
    };
    b(1, 0.8, 1, 0.7, 0.4, 0.7); // touches the west and north inner faces
    b(0.8, 2, 0.8, 5.4, 1, 4.4); // a wardrobe in the south-east corner
    b(1.5, 0.45, 0.9, 3, 0.225, 4.35); // a sofa against the south wall
  }

  it('reads the inner face of one wall ring, with furniture against it, at mid-height', async () => {
    const root = new Group();
    root.add(new Mesh(soup(ringTris(0, 2.6)), mat));
    furniture(root);
    scene.current = root;
    const { scanToRoom } = await import('../src/persist/gltfRoom');
    const r = await scanToRoom(new ArrayBuffer(8), 'ring.glb');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.source).toBe('walls');
    expect(r.sliceMm).toBe(1300);
    expect(r.room.height).toBe(2600);
    expect(sorted(r.room.outline)).toEqual(sorted(INNER));
  });

  // Windows cut the ring at mid-height: a low ring, a high ring and pillars between them close nowhere at 1.3 m.
  function windowRoom() {
    const root = new Group();
    root.add(new Mesh(soup(ringTris(0, 0.9)), mat));
    root.add(new Mesh(soup(ringTris(2.1, 2.6)), mat));
    for (const [x, z] of [
      [0.1, 0.1],
      [5.9, 0.1],
      [5.9, 4.9],
      [0.1, 4.9],
      [3, 0.1],
    ]) {
      const m = new Mesh(new BoxGeometry(0.2, 1.2, 0.2), mat);
      m.position.set(x, 1.5, z);
      root.add(m);
    }
    furniture(root);
    return root;
  }

  it('reads the ring at a lower height when the windows break it at mid-height', async () => {
    scene.current = windowRoom();
    const { scanToRoom } = await import('../src/persist/gltfRoom');
    const r = await scanToRoom(new ArrayBuffer(8), 'windows.glb');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.source).toBe('walls');
    expect(r.sliceMm).toBe(390);
    expect(r.room.height).toBe(2600);
    expect(sorted(r.room.outline)).toEqual(sorted(INNER));
  });

  it('reads the same ring under a mirrored parent', async () => {
    const root = windowRoom();
    root.scale.x = -1;
    scene.current = root;
    const { scanToRoom } = await import('../src/persist/gltfRoom');
    const r = await scanToRoom(new ArrayBuffer(8), 'windows.glb');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.source).toBe('walls');
    expect(r.sliceMm).toBe(390);
    expect(sorted(r.room.outline)).toEqual(sorted(INNER));
  });

  // The ring is checked against the floor (packages/core/src/roomWalls.ts): a piece of furniture or a sky box is not the room.
  const floorQuad = (x0: number, z0: number, x1: number, z1: number) => [
    ...[x0, 0, z0, x0, 0, z1, x1, 0, z1],
    ...[x0, 0, z0, x1, 0, z1, x1, 0, z0],
  ];
  async function scanOf(...parts: number[][]) {
    const root = new Group();
    for (const p of parts) root.add(new Mesh(soup(p), mat));
    scene.current = root;
    const { scanToRoom } = await import('../src/persist/gltfRoom');
    return scanToRoom(new ArrayBuffer(8), 'ring.glb');
  }

  it('takes a ring whose area matches the floor', async () => {
    const r = await scanOf(ringTris(0, 2.6), floorQuad(0.2, 0.2, 5.8, 4.8));
    expect(r.ok && r.source).toBe('walls');
  });

  it('does not take a hollow cabinet-sized ring when the floor is much larger', async () => {
    const cabinet = [
      ...prism(1, 1, 2.2, 2.2, 0, 2.6, false),
      ...prism(1.1, 1.1, 2.1, 2.1, 0, 2.6, true),
    ];
    const r = await scanOf(cabinet, floorQuad(0, 0, 6, 5));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.source).toBe('floor');
    expect(r.sliceMm).toBeNull();
    expect(r.room.outline).toEqual([
      [0, 0],
      [6000, 0],
      [6000, 5000],
      [0, 5000],
    ]);
  });

  it('does not take a sky-box-like huge inward box with a normal floor', async () => {
    const r = await scanOf(prism(-10, -10, 10, 10, 0, 2.6, true), floorQuad(0, 0, 6, 5));
    expect(r.ok && r.source).toBe('floor');
  });

  it('reads one outward-faced sheet by the mid-height slice (the second try)', async () => {
    const r = await scanOf(prism(0, 0, 4, 3, 0, 2.5, false));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.source).toBe('walls');
    expect(r.sliceMm).toBe(Math.round(2.5 * 500));
  });

  it('keeps the wall slice when the walls do close', async () => {
    const root = new Group();
    root.add(new Mesh(geo(RECT, 0, 2.5), mat));
    scene.current = root;
    const { scanToRoom } = await import('../src/persist/gltfRoom');
    const r = await scanToRoom(new ArrayBuffer(8), 'room.glb');
    expect(r.ok && r.source).toBe('walls');
    expect(r.ok && r.sliceMm).toBe(1250);
  });

  it('a CAD room with a window gap gives one window with exact wall, from, width, sill and height', async () => {
    const root = new Group();
    root.add(new Mesh(soup(cadRoomTriangles()), mat));
    scene.current = root;
    const { scanToRoom } = await import('../src/persist/gltfRoom');
    const r = await scanToRoom(new ArrayBuffer(8), 'cad.glb');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // One closed shell with a window: its ring is whole below the sill, so the walls are read at 15 % of the height.
    expect(r.source).toBe('walls');
    expect(r.sliceMm).toBe(375);
    expect(r.openings).toEqual({
      doors: 0,
      windows: 1,
      dropped: [],
      rejected: 0,
      unread: 0,
      failed: false,
    });
    expect(r.room.features).toHaveLength(1);
    const f = r.room.features[0];
    expect(f.kind).toBe('window');
    // The wall along z = 0 and the window's distance from that wall's start corner.
    const o = r.room.outline;
    const wall = o.findIndex((a, i) => a[1] === 0 && o[(i + 1) % o.length][1] === 0);
    expect(f.wall).toBe(wall);
    const forward = o[wall][0] < o[(wall + 1) % o.length][0];
    expect([f.from, f.width, f.sill, f.height, f.depth]).toEqual([
      forward ? 1000 : 2000,
      1000,
      900,
      1200,
      0,
    ]);
    expect(f.label).toBe('Window 1');
    expect(validateRoom(r.room)).toEqual([]);
  });

  it("keeps the room check's reason for an opening it refuses, and says when the search failed", async () => {
    const root = new Group();
    root.add(new Mesh(soup(cadRoomTriangles()), mat));
    scene.current = root;
    const { scanToRoom } = await import('../src/persist/gltfRoom');
    try {
      // A width that is not whole millimetres is refused by validateRoom: its reason is kept.
      search.override = {
        openings: [{ wall: 0, from: 100, width: 1000.5, sill: 900, height: 1200, kind: 'window' }],
        rejected: 2,
        unread: 1,
        failed: false,
      };
      const r = await scanToRoom(new ArrayBuffer(8), 'cad.glb');
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.room.features).toEqual([]);
      expect(r.openings.windows).toBe(0);
      expect(r.openings.dropped).toEqual(['Window 1 on wall 1 was left out: Invalid room feature']);
      expect([r.openings.rejected, r.openings.unread, r.openings.failed]).toEqual([2, 1, false]);
      search.override = { openings: [], rejected: 0, unread: 0, failed: true };
      const f = await scanToRoom(new ArrayBuffer(8), 'cad.glb');
      expect(f.ok && f.openings.failed).toBe(true);
    } finally {
      search.override = undefined;
    }
  });
});

describe('room scan glue, what it tells the user (G-631)', () => {
  it('warns when the floor and ceiling levels are not clearly separate', async () => {
    const root = new Group();
    root.add(new Mesh(geo(RECT, 0, 2.5), mat));
    // Twelve down-facing triangles on the floor level (not a floor surface): 36 more vertices at 0 than at 2.5 m.
    const flat: number[] = [];
    for (let i = 0; i < 12; i++) flat.push(0.1, 0, 0.1, 0.2, 0, 0.1, 0.1, 0, 0.2);
    root.add(new Mesh(soup(flat), mat));
    scene.current = root;
    const { scanToRoom } = await import('../src/persist/gltfRoom');
    const r = await scanToRoom(new ArrayBuffer(8), 'open.glb');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.room.height).toBe(2500);
    expect(r.warnings).toEqual([
      'The floor and ceiling of the model are not clearly separate levels, so the height of 2500 mm may be wrong. Check it before you use the room.',
    ]);
  });

  it('counts the points and triangles it leaves out instead of dropping them silently', async () => {
    const root = new Group();
    root.add(new Mesh(geo(RECT, 0, 2.5), mat));
    // One point that is not a number, and a triangle that refers to a point the mesh does not have.
    const g = new BufferGeometry();
    g.setAttribute(
      'position',
      new BufferAttribute(Float32Array.from([NaN, 0, 0, 1, 1, 1, 2, 2, 2]), 3),
    );
    g.setIndex([0, 1, 2, 0, 1, 7]);
    root.add(new Mesh(g, mat));
    scene.current = root;
    const { scanToRoom } = await import('../src/persist/gltfRoom');
    const r = await scanToRoom(new ArrayBuffer(8), 'bad.glb');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.source).toBe('walls');
    expect(r.warnings).toEqual([
      '1 point of the model is not a number and was left out.',
      '1 triangle of the model refers to a point it does not have and was left out.',
    ]);
  });

  it('says nothing for a clean room', async () => {
    const root = new Group();
    root.add(new Mesh(geo(RECT, 0, 2.5), mat));
    scene.current = root;
    const { scanToRoom } = await import('../src/persist/gltfRoom');
    const r = await scanToRoom(new ArrayBuffer(8), 'room.glb');
    expect(r.ok && r.warnings).toEqual([]);
  });

  it('frees the model it no longer holds', async () => {
    const { holdScan, heldScanFor } = await import('../src/ui/roomScanHold');
    const room = {
      height: 2500,
      outline: [
        [0, 0],
        [4000, 0],
        [4000, 3000],
        [0, 3000],
      ] as [number, number][],
      features: [],
    };
    const old = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial());
    const next = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial());
    const [g0, m0, g1] = [
      vi.spyOn(old.geometry, 'dispose'),
      vi.spyOn(old.material, 'dispose'),
      vi.spyOn(next.geometry, 'dispose'),
    ];
    holdScan('p', room, old, 0);
    holdScan('p', room, old, 0);
    expect(g0).not.toHaveBeenCalled();
    holdScan('p', room, next, 0);
    expect(g0).toHaveBeenCalledTimes(1);
    expect(m0).toHaveBeenCalledTimes(1);
    expect(g1).not.toHaveBeenCalled();
    expect(heldScanFor('p', room)?.scene).toBe(next);
  });
});
