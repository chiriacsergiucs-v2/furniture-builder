/**
 * A 3D model's triangles as a room (ADR-146): the pure half of the room import. The caller reads the file with its own
 * glTF reader and hands over each drawn mesh as numbers; this walks them into world space, finds the outline, height,
 * doors and windows (roomScan.ts, roomOpenings.ts) and says what was left out. The web (src/persist/gltfRoom.ts) and
 * the phone (apps/mobile) use it. Nothing is stored; nothing is requested from the network (ADR-002).
 */
import { t } from '@furniture-builder/i18n';
import { newId } from './design';
import { elementLimitOf, MODEL_LIMITS } from './model3d';
import type { Pt } from './outline';
import { validateRoom, type Room, type RoomFeature } from './room';
import { openingsFromTriangles, type OpeningsResult } from './roomOpenings';
import { footprintFromFloor } from './roomFloor';
import { ringMatchesFloor, roomWallLoop } from './roomWalls';
import {
  degenerateSegments,
  footprintFromSegments,
  heightFromVertices,
  roomFromScan,
  sliceTriangles,
  type Segment,
} from './roomScan';
import { scanOrigin, type ScanFrame } from './roomScanFrame';

/** One visible, unskinned mesh of a model. */
export interface ScanMesh {
  /** Vertex positions in the mesh's own coordinates, x y z each, in metres. */
  positions: Float64Array;
  /** Triangle corners as vertex numbers; null: every three vertices are a triangle. */
  index: ArrayLike<number> | null;
  /** One 4 × 4 column-major matrix into world space for each copy drawn (1, or an instanced mesh's instances). */
  worlds: ArrayLike<number>[];
}

/** Floor surfaces are looked for this many metres above and below the measured floor level (software parameter). */
const FLOOR_WINDOW_M = 0.05;

export type MeshScanResult =
  | {
      ok: true;
      room: Room;
      /** Where the room sits in the model, for wall pictures; undefined when it could not be found. */
      frame: ScanFrame | undefined;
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

/** The room of these meshes. `skinned`: the model has skinned meshes, which are refused. Never throws for bad data. */
export function roomFromMeshes(
  meshes: ScanMesh[],
  fileName: string,
  skinned: boolean,
): MeshScanResult {
  if (skinned)
    return {
      ok: false,
      problems: [t('The model uses skinned meshes, which a room import does not support.')],
    };
  // Totals with every instance expanded, held to the model limits before anything is allocated.
  let vertexTotal = 0,
    triangleTotal = 0;
  for (const m of meshes) {
    const vertices = m.positions.length / 3;
    vertexTotal += vertices * m.worlds.length;
    triangleTotal += Math.floor((m.index ? m.index.length : vertices) / 3) * m.worlds.length;
  }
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
  for (const { positions: p, index, worlds } of meshes) {
    const vertices = p.length / 3;
    const count = index ? index.length : vertices;
    // An index outside this mesh's own vertices would reach into another mesh: the triangle is left out and counted.
    const at = (i: number) => (index ? index[i] : i);
    const fits = (k: number) => Number.isInteger(k) && k >= 0 && k < vertices;
    for (const e of worlds) {
      const base = used / 3;
      let lo = Infinity,
        hi = -Infinity;
      for (let i = 0; i < vertices; i++) {
        const [x, y, z] = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
        const w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
        const wx = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
        const wy = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
        const wz = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
        positions[used++] = wx;
        positions[used++] = wy;
        positions[used++] = wz;
        if (Number.isFinite(wx) && Number.isFinite(wy) && Number.isFinite(wz)) {
          if (wy < lo) lo = wy;
          if (wy > hi) hi = wy;
        } else badVertices++;
      }
      // A mirrored node or instance turns every triangle inside out: swap two corners so up-facing means up in the
      // world. The sign of the determinant of an affine matrix is that of its 3 × 3 part.
      const flip =
        e[0] * (e[5] * e[10] - e[9] * e[6]) -
          e[4] * (e[1] * e[10] - e[9] * e[2]) +
          e[8] * (e[1] * e[6] - e[5] * e[2]) <
        0;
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
    frame,
    rotationDeg: foot.rotationDeg,
    straightened: foot.straightened,
    wallPictures: !!originM,
    source,
    sliceMm,
  };
}
