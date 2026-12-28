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
  Vector3,
  WebGLRenderer,
  type InstancedMesh,
  type Object3D,
} from 'three';
import { t } from '@furniture-builder/i18n';
import { newId } from '@furniture-builder/core/design';
import { checkGltf, elementLimitOf, MODEL_LIMITS } from '@furniture-builder/core/model3d';
import type { Pt } from '@furniture-builder/core/outline';
import { validateRoom, type Room, type RoomFeature } from '@furniture-builder/core/room';
import { openingsFromTriangles, type OpeningsResult } from '@furniture-builder/core/roomOpenings';
import { footprintFromFloor } from '@furniture-builder/core/roomFloor';
import { ringMatchesFloor, roomWallLoop } from '@furniture-builder/core/roomWalls';
import {
  degenerateSegments,
  footprintFromSegments,
  heightFromVertices,
  roomFromScan,
  sliceTriangles,
  type Segment,
} from '@furniture-builder/core/roomScan';
import { scanOrigin, wallView, type ScanFrame } from '@furniture-builder/core/roomScanFrame';
import { parseGltf } from './gltf';

export type ScanResult =
  | {
      ok: true;
      room: Room;
      scene: Object3D;
      rotationDeg: number;
      /** Walls turned onto their axis (outline numbering, from 1) and by how many degrees. */
      straightened: { wall: number; deg: number }[];
      /** False when the scan's frame could not be found: the room is fine, wall pictures are not offered. */
      wallPictures: boolean;
      /**
       * Doors and windows found in the model and kept as room features; the reasons the room checks refused some
       * (`dropped`); and what the search could not tell: shapes that were not clear rectangles (`rejected`), walls it
       * could not search (`unread`), or the search itself failing (`failed`).
       */
      openings: Pick<OpeningsResult, 'rejected' | 'unread' | 'failed'> & {
        doors: number;
        windows: number;
        dropped: string[];
      };
      /** Where the outline came from: the walls, or the floor when the walls do not close. */
      source: 'walls' | 'floor';
      /** Height above the floor (whole mm) where the walls were read; null when the outline is from the floor. */
      sliceMm: number | null;
      /** What the user should check or what the scan left out: unclear levels, dropped points, triangles, pieces. */
      warnings: string[];
    }
  | { ok: false; problems: string[] };

/** Floor surfaces are looked for this many metres above and below the measured floor level (software parameter). */
const FLOOR_WINDOW_M = 0.05;

/** What the wall renderer needs besides the scene: kept per scene, never saved. */
const frames = new WeakMap<Object3D, ScanFrame>();

type FootResult =
  | { ok: true; outline: Pt[]; rotationDeg: number; straightened: { wall: number; deg: number }[] }
  | { ok: false; problems: string[] };

/** Up-facing flat triangles near the floor level, as `footprintFromFloor` wants them: y, x1, z1, x2, z2, x3, z3. */
function floorTriangles(positions: Float32Array, idx: number[], floorM: number): number[] {
  const out: number[] = [];
  for (let i = 0; i + 2 < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    const y = positions[a + 1];
    if (Math.abs(positions[b + 1] - y) > 1e-5 || Math.abs(positions[c + 1] - y) > 1e-5) continue;
    if (Math.abs(y - floorM) > FLOOR_WINDOW_M) continue;
    // Normal y of (b - a) x (c - a): positive faces up.
    const ny =
      (positions[b + 2] - positions[a + 2]) * (positions[c] - positions[a]) -
      (positions[b] - positions[a]) * (positions[c + 2] - positions[a + 2]);
    if (ny > 0)
      out.push(
        y,
        positions[a],
        positions[a + 2],
        positions[b],
        positions[b + 2],
        positions[c],
        positions[c + 2],
      );
  }
  return out;
}

/** World triangles, nine numbers each, from the walked vertices and indices. */
function worldTriangles(positions: Float32Array, idx: number[]): Float32Array {
  const out = new Float32Array(Math.floor(idx.length / 3) * 9);
  for (let i = 0; i + 2 < idx.length; i += 3)
    for (let k = 0; k < 3; k++)
      for (let c = 0; c < 3; c++) out[i * 3 + k * 3 + c] = positions[idx[i + k] * 3 + c];
  return out;
}

/**
 * The openings as room features (ids, labels and depth as the room editor makes them). One that the room checks refuse
 * is left out and counted, never thrown.
 */
function openingFeatures(
  room: Room,
  found: OpeningsResult['openings'],
): { room: Room; doors: number; windows: number; dropped: string[] } {
  let next = room;
  let doors = 0,
    windows = 0;
  const dropped: string[] = [];
  // A problem the room already has is not the opening's fault.
  const base = new Set(validateRoom(room));
  for (const o of found) {
    const n = (o.kind === 'door' ? doors : windows) + 1;
    const label = `${o.kind === 'door' ? 'Door' : 'Window'} ${n}`;
    const f: RoomFeature = {
      id: newId(),
      kind: o.kind,
      wall: o.wall,
      from: o.from,
      width: o.width,
      sill: o.kind === 'door' ? 0 : o.sill,
      height: o.height,
      depth: 0,
      label,
    };
    const trial = { ...next, features: [...next.features, f] };
    const added = validateRoom(trial).filter((d) => !base.has(d));
    if (added.length)
      dropped.push(
        t('{label} on wall {n} was left out: {why}', { label, n: o.wall + 1, why: added[0] }),
      );
    else {
      next = trial;
      if (o.kind === 'door') doors++;
      else windows++;
    }
  }
  return { room: next, doors, windows, dropped };
}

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
    // The visible meshes and how many copies of each are drawn: 1, or an instanced mesh's instances.
    const meshes: { o: Mesh; copies: number }[] = [];
    let skinned = false;
    // Totals with every instance expanded, held to the model limits before anything is allocated.
    let vertexTotal = 0,
      triangleTotal = 0;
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
      meshes.push({ o, copies });
      vertexTotal += p.count * copies;
      triangleTotal += Math.floor((g.index ? g.index.count : p.count) / 3) * copies;
    });
    if (skinned)
      return {
        ok: false,
        problems: [t('The model uses skinned meshes, which a room import does not support.')],
      };
    if (triangleTotal > MODEL_LIMITS.triangles)
      return {
        ok: false,
        problems: [
          t('{file} has {n} triangles; the limit is {limit}.', {
            file: fileName,
            n: triangleTotal.toLocaleString('en'),
            limit: MODEL_LIMITS.triangles.toLocaleString('en'),
          }),
        ],
      };
    if (vertexTotal > elementLimitOf(MODEL_LIMITS.triangles))
      return {
        ok: false,
        problems: [
          t('{file} declares more data than a model within the limits needs.', { file: fileName }),
        ],
      };
    // World-space vertices of every mesh, one triangle list.
    const positions = new Float32Array(vertexTotal * 3);
    let used = 0;
    const idx: number[] = [];
    // Each mesh's triangles, [from, to) in `idx`, so a mesh (each instance on its own) can be sliced alone.
    const ranges: [number, number][] = [];
    // Each mesh's lowest and highest vertex (metres), so a height outside it is not sliced at all (G-635).
    const yRanges: [number, number][] = [];
    // What the scan leaves out, counted and told to the user (G-631).
    let badVertices = 0,
      badTriangles = 0;
    const v = new Vector3();
    const world = new Matrix4();
    const instance = new Matrix4();
    for (const { o, copies } of meshes) {
      const g = o.geometry;
      const p = g.attributes.position;
      const count = g.index ? g.index.count : p.count;
      // An index outside this mesh's own vertices would reach into another mesh: the triangle is left out and counted.
      const at = (i: number) => (g.index ? g.index.getX(i) : i);
      const fits = (k: number) => Number.isInteger(k) && k >= 0 && k < p.count;
      for (let n = 0; n < copies; n++) {
        world.copy(o.matrixWorld);
        if ((o as InstancedMesh).isInstancedMesh) {
          (o as InstancedMesh).getMatrixAt(n, instance);
          world.multiply(instance);
        }
        const base = used / 3;
        let lo = Infinity,
          hi = -Infinity;
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(world);
          positions[used++] = v.x;
          positions[used++] = v.y;
          positions[used++] = v.z;
          if (Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)) {
            if (v.y < lo) lo = v.y;
            if (v.y > hi) hi = v.y;
          } else badVertices++;
        }
        // A mirrored node or instance turns every triangle inside out: swap two corners so up-facing means up in the
        // world.
        const flip = world.determinant() < 0;
        const from = idx.length / 3;
        for (let i = 0; i + 2 < count; i += 3) {
          const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
          if (!fits(a) || !fits(b) || !fits(c)) {
            badTriangles++;
            continue;
          }
          if (flip) idx.push(base + a, base + c, base + b);
          else idx.push(base + a, base + b, base + c);
        }
        // Nothing to slice without triangles.
        if (idx.length / 3 === from) continue;
        ranges.push([from, idx.length / 3]);
        yRanges.push([lo, hi]);
      }
    }
    const ys = new Float32Array(positions.length / 3);
    for (let i = 0; i < ys.length; i++) ys[i] = positions[i * 3 + 1];
    const h = heightFromVertices(ys);
    if (!h.ok) return { ok: false, problems: [h.problem] };
    const indices = Uint32Array.from(idx);
    let segments: Segment[] = [];
    let foot: FootResult = { ok: false, problems: [] };
    let floorOrigin: [number, number] | undefined;
    let source: 'walls' | 'floor' = 'walls';
    let sliceMm: number | null = null;
    const problems: string[] = [];
    // The floor, computed once and only when it is needed.
    let floorFoot: ReturnType<typeof footprintFromFloor> | undefined;
    const floorOf = () =>
      (floorFoot ??= footprintFromFloor(floorTriangles(positions, idx, h.floorM)));
    // A wall outline is taken only when it is about as large as the floor, when there is one (roomWalls.ts header).
    const check = (segs: Segment[]): FootResult => {
      const f = footprintFromSegments(segs);
      if (!f.ok) return f;
      const fl = floorOf();
      if (fl.ok && !ringMatchesFloor(f.outline, fl.outline))
        return {
          ok: false,
          problems: [
            t(
              'The wall ring found in the model does not match its floor, so it was not used as the outline.',
            ),
          ],
        };
      return f;
    };
    const take = (segs: Segment[], mm: number, f: FootResult) => {
      if (!f.ok) {
        problems.push(...f.problems);
        return;
      }
      foot = f;
      segments = segs;
      sliceMm = mm;
    };
    // (a) The wall ring of one mesh, its inner face: the first height in the order of preference with a loop that
    // makes an outline, the larger loops first (G-635). A mesh that does not reach a height is not sliced there.
    let accepted = undefined as FootResult | undefined;
    let firstRefusal = undefined as FootResult | undefined;
    const ring = roomWallLoop(
      h.floorM,
      h.ceilingM,
      (y) =>
        ranges.map((r, k) =>
          y <= yRanges[k][0] || y > yRanges[k][1] ? [] : sliceTriangles(positions, indices, y, r),
        ),
      (segs) => {
        const f = check(segs);
        if (f.ok) accepted = f;
        else firstRefusal ??= f;
        return f.ok;
      },
    );
    if (ring && accepted) take(ring.segments, ring.aboveFloorMm, accepted);
    else if (firstRefusal) take([], 0, firstRefusal);
    // (b) Every mesh together at mid-height (a closed shell).
    if (!foot.ok) {
      const mid = sliceTriangles(positions, indices, h.floorM + (h.ceilingM - h.floorM) / 2);
      take(mid, Math.round((h.ceilingM - h.floorM) * 500), check(mid));
    }
    if (!foot.ok) {
      // (c) The walls do not close (separate wall boxes, open sides): the floor still shows the room.
      const fl = floorOf();
      if (!fl.ok) return { ok: false, problems: [...new Set([...problems, ...fl.problems])] };
      foot = fl;
      floorOrigin = fl.originM;
      source = 'floor';
    }
    const made = roomFromScan(h.floorM, h.ceilingM, foot.outline);
    if (!made.ok) return { ok: false, problems: made.problems };
    // Where the plan's corner sits in the scan; without it the wall pictures are simply not offered.
    const originM = floorOrigin ?? scanOrigin(segments, foot.outline, foot.rotationDeg);
    const frame: ScanFrame | undefined = originM
      ? { rotationDeg: foot.rotationDeg, originM, floorM: h.floorM }
      : undefined;
    if (frame) frames.set(scene, frame);
    // Doors and windows from the model's shapes; with no frame the model cannot be placed on the plan, so none.
    const search = frame
      ? openingsFromTriangles(
          worldTriangles(positions, idx),
          frame,
          foot.outline,
          h.floorM,
          h.ceilingM,
        )
      : undefined;
    const withOpenings = search
      ? openingFeatures(made.room, search.openings)
      : { room: made.room, doors: 0, windows: 0, dropped: [] as string[] };
    // What the user should check, and what was left out (never silent, ADR-008, G-631).
    const warnings: string[] = [];
    if (h.unclear)
      warnings.push(
        t(
          'The floor and ceiling of the model are not clearly separate levels, so the height of {h} mm may be wrong. Check it before you use the room.',
          { h: made.room.height },
        ),
      );
    if (badVertices)
      warnings.push(
        t(
          '{n|# point of the model is not a number and was left out.|# points of the model are not numbers and were left out.}',
          { n: badVertices },
        ),
      );
    if (badTriangles)
      warnings.push(
        t(
          '{n|# triangle of the model refers to a point it does not have and was left out.|# triangles of the model refer to points they do not have and were left out.}',
          { n: badTriangles },
        ),
      );
    const tiny = source === 'walls' ? degenerateSegments(segments) : 0;
    if (tiny)
      warnings.push(
        t(
          '{n|# wall piece shorter than 0.5 mm at the measured height was left out.|# wall pieces shorter than 0.5 mm at the measured height were left out.}',
          { n: tiny },
        ),
      );
    return {
      warnings,
      ok: true,
      room: withOpenings.room,
      openings: {
        doors: withOpenings.doors,
        windows: withOpenings.windows,
        dropped: withOpenings.dropped,
        rejected: search?.rejected ?? 0,
        unread: search?.unread ?? 0,
        failed: search?.failed ?? false,
      },
      scene,
      rotationDeg: foot.rotationDeg,
      straightened: foot.straightened,
      wallPictures: !!originM,
      source,
      sliceMm,
    };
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
