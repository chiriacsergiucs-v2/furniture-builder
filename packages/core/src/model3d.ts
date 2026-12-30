/**
 * 3D models from the user's device as display-only project items (ADR-076): a fridge, a sink, a chair. Pure code:
 * the file check run before anything parses a file, the item shape and its validation, the box an item takes in the
 * room and the checks on that box. Model items are never cut, priced, bought or nested: they live in
 * `Project.models`, apart from the pieces, so nothing that reads `Project.items` can reach them.
 */
import { t } from '@furniture-builder/i18n';
import { clamp } from './clamp';
import { overlaps } from './geometry';
import type { Box, Diagnostic, Mm } from './types';
import { isObj, isInt } from './guards';
import { base64ToBytes, MAX_IMAGE_PIXELS, pictureHeaderSize, sniffPictureType } from './surface';

/** Default limits (ADR-076, open question: the user may change them). */
export const MODEL_LIMITS = { bytes: 30 * 1024 * 1024, triangles: 500_000 } as const;

/** The most elements (vertices, indices, accessor entries) a model within the triangle limit may hold or draw. */
export const elementLimitOf = (triangles: number): number => triangles * 40;

export type ModelFormat = 'glb' | 'gltf';
export type ModelTurn = 0 | 90 | 180 | 270;
/** The side of the model, as it is in the file, that is its front. */
export type ModelFront = 'front' | 'right' | 'back' | 'left';
export interface ModelSize {
  w: Mm;
  h: Mm;
  d: Mm;
}

/** A display-only item in a project: a reference to a stored model, its size, where it stands and how it is turned. */
export interface ModelItem {
  id: string;
  /** Row id in the device's `models` table. */
  modelId: string;
  name: string;
  /** Size in mm before turning: w along the file's x, h up, d along the file's z (each side its own, ADR-102). */
  size: ModelSize;
  /** The lowest corner (min x, y, z) of its turned box in the room. */
  position: { x: Mm; y: Mm; z: Mm };
  /** Quarter turn about the vertical axis, as for pieces: 90 turns its front to face +x. */
  rotationY: ModelTurn;
  /** Absent = 'front': the file's +z side is the front (the glTF convention). */
  front?: ModelFront;
  /**
   * How it is placed (ADR-208, project schemaVersion 21), as a piece is (ADR-031): on the floor, on the wall at a
   * height, or on a piece (never on another model). `resolvePlacements` keeps `position` in line. Absent = free.
   */
  placement?: ModelPlacement;
}

/** A model's placement (ADR-208): the piece placements of ADR-031; the base of `above` is always a piece. */
export type ModelPlacement =
  | { kind: 'floor' }
  | { kind: 'wall'; height: Mm }
  | { kind: 'above'; baseId: string; gap: Mm; offsetX: Mm };

/** A placement read from a file is well formed (its base is checked against the pieces by the project). */
export function validModelPlacement(pl: unknown): boolean {
  if (!isObj(pl)) return false;
  if (pl.kind === 'floor') return true;
  if (pl.kind === 'wall') return isInt(pl.height, 0);
  return (
    pl.kind === 'above' &&
    typeof pl.baseId === 'string' &&
    !!pl.baseId &&
    isInt(pl.gap, 0) &&
    isInt(pl.offsetX)
  );
}

/** The turn that brings the named side of the file's model to the front (+z). */
export const FRONT_TURN: Record<ModelFront, ModelTurn> = {
  front: 0,
  left: 90,
  back: 180,
  right: 270,
};

/** Total turn of the model in the room: its own front fix, then the item's turn. */
export const modelYaw = (m: Pick<ModelItem, 'rotationY' | 'front'>): ModelTurn =>
  ((FRONT_TURN[m.front ?? 'front'] + m.rotationY) % 360) as ModelTurn;

/** The box the item takes in the room (whole mm): its size turned by quarter turns, placed at its position. */
export function modelBox(m: ModelItem): Box {
  const across = modelYaw(m) % 180 !== 0;
  return {
    ...m.position,
    w: across ? m.size.d : m.size.w,
    h: m.size.h,
    d: across ? m.size.w : m.size.d,
  };
}

/**
 * The model turned a quarter (ADR-203, G-105), `dir` 1 as a piece's Turn ↺ (ADR-069): its turn changes by 90° and its
 * box keeps its centre, in whole mm rounded the way a piece's turn rounds it so turning back returns it exactly.
 */
export function turnModelItem(m: ModelItem, dir: 1 | -1): ModelItem {
  const b = modelBox(m);
  const rotationY = ((((m.rotationY + dir * 90) % 360) + 360) % 360) as ModelTurn;
  const half = (n: number) => (rotationY % 180 === 0 ? Math.ceil(n / 2) : Math.floor(n / 2));
  return {
    ...m,
    rotationY,
    position: {
      ...m.position,
      x: m.position.x + half(b.w - b.d),
      z: m.position.z + half(b.d - b.w),
    },
  };
}

/** The largest side a model can be given by typing or dragging (mm), as the size fields allow. */
export const MODEL_SIDE_MAX: Mm = 10_000;

/**
 * The size with one side set to `value` (ADR-102). With `keep` (Keep proportions), the other two sides scale by the
 * same factor from `size`; without, only that side changes. Every side stays at least 1 mm.
 */
export function resizeModel(
  size: ModelSize,
  side: keyof ModelSize,
  value: Mm,
  keep: boolean,
): ModelSize {
  if (!keep) return { ...size, [side]: value };
  const k = value / size[side];
  const scaled = (v: Mm) => Math.max(1, Math.round(v * k));
  return { w: scaled(size.w), h: scaled(size.h), d: scaled(size.d), [side]: value };
}

/**
 * The values `side` can take (whole mm) so that every side stays 1 to `MODEL_SIDE_MAX` (ADR-259): without `keep`, that
 * full range; with Keep proportions, the range in which the other two sides, scaled with it, stay inside it too.
 */
export function modelSideRange(
  size: ModelSize,
  side: keyof ModelSize,
  keep: boolean,
): { min: Mm; max: Mm } {
  if (!keep) return { min: 1, max: MODEL_SIDE_MAX };
  const v = size[side];
  let min = 1,
    max = MODEL_SIDE_MAX;
  for (const o of ['w', 'h', 'd'] as const) {
    if (o === side) continue;
    // o * value / v must round to 1 .. MAX: value ≥ v * 0.5 / o and value ≤ v * (MAX + 0.5) / o.
    min = Math.max(min, Math.ceil((v * 0.5) / size[o]));
    max = Math.min(max, Math.floor((v * (MODEL_SIDE_MAX + 0.5)) / size[o] - 1e-9));
  }
  return { min, max: Math.max(min, max) };
}

/** The side of the model's own size that lies along a room axis, after its turn: x and z swap at 90° and 270°. */
export function roomSide(m: Pick<ModelItem, 'rotationY' | 'front'>, axis: 'x' | 'y' | 'z') {
  if (axis === 'y') return 'h';
  const across = modelYaw(m) % 180 !== 0;
  return (axis === 'x') !== across ? 'w' : 'd';
}

/**
 * The size after dragging a resize handle in 3D (ADR-102) `by` mm along a room axis from the size the drag started
 * with: the right handle widens along x, the top raises y, the front deepens z; the left, bottom and back stay put
 * (the position is the box's lowest corner). Whole mm, held between 1 mm and `MODEL_SIDE_MAX` while dragging.
 */
export function dragResize(
  m: Pick<ModelItem, 'rotationY' | 'front'>,
  start: ModelSize,
  axis: 'x' | 'y' | 'z',
  by: number,
  keep: boolean,
): ModelSize {
  const side = roomSide(m, axis);
  // Held to the range that keeps every side 1 to MODEL_SIDE_MAX (ADR-259).
  const r = modelSideRange(start, side, keep);
  const value = clamp(Math.round(start[side] + by), r.min, r.max);
  return resizeModel(start, side, value, keep);
}

/** Whole-mm size from a model's bounds in metres (glTF units); a flat side becomes 1 mm. */
export const sizeFromMetres = (x: number, y: number, z: number): ModelSize => ({
  w: Math.max(1, Math.round(x * 1000)),
  h: Math.max(1, Math.round(y * 1000)),
  d: Math.max(1, Math.round(z * 1000)),
});

/** A new item for a stored model, standing on the floor `right` mm from the left, against the back wall. */
export function makeModelItem(
  id: string,
  model: { id: string; name: string; size: ModelSize },
  right: Mm,
): ModelItem {
  return {
    id,
    modelId: model.id,
    name: model.name,
    size: { ...model.size },
    position: { x: right, y: 0, z: 0 },
    rotationY: 0,
  };
}

// ---------------------------------------------------------------------------
// The file check (before any parser sees the file)
// ---------------------------------------------------------------------------

type GltfCheck =
  | { ok: true; format: ModelFormat; triangles: number; name: string }
  | { ok: false; problem: string };

const MB = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;
const GLB_MAGIC = 0x46546c67; // 'glTF'
const JSON_CHUNK = 0x4e4f534a; // 'JSON'
const BIN_CHUNK = 0x004e4942; // 'BIN'
/** Extensions that need a decoder fetched from elsewhere: refused, so nothing is ever downloaded (ADR-002). */
const NEEDS_DECODER: Record<string, string> = {
  get KHR_draco_mesh_compression() {
    return t('Draco compression');
  },
  get EXT_meshopt_compression() {
    return t('meshopt compression');
  },
  get KHR_meshopt_compression() {
    return t('meshopt compression');
  },
  get KHR_texture_basisu() {
    return t('Basis Universal textures');
  },
};

const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** The name shown for a model: the file name without its extension, at most 80 characters. */
const modelName = (fileName: string) =>
  (fileName.replace(/\.(glb|gltf)$/i, '').trim() || '3D model').slice(0, 80);

const count = (acc: unknown): number =>
  isObj(acc) && typeof acc.count === 'number' && acc.count > 0 ? acc.count : 0;

/** Far above a furniture model; each is 64 bytes and, in a room, a shape of its own. */
const MAX_INSTANCES = 100_000;

/** Copies a node draws of its mesh: 1, or the instance count of `EXT_mesh_gpu_instancing`. */
function instances(node: Record<string, unknown>, accessors: unknown[]): number {
  const ext = isObj(node.extensions) ? node.extensions.EXT_mesh_gpu_instancing : undefined;
  const attrs = isObj(ext) && isObj(ext.attributes) ? Object.values(ext.attributes) : [];
  return attrs.reduce<number>(
    (n, ref) => Math.max(n, typeof ref === 'number' ? count(accessors[ref]) : 0),
    1,
  );
}

/** How often each mesh is drawn, by mesh index: once per node that shows it, times that node's instances. */
function meshUses(json: Record<string, unknown>): Map<number, number> {
  const accessors = arr(json.accessors);
  const uses = new Map<number, number>();
  for (const n of arr(json.nodes))
    if (isObj(n) && typeof n.mesh === 'number')
      uses.set(n.mesh, (uses.get(n.mesh) ?? 0) + instances(n, accessors));
  return uses;
}

/** Triangles drawn: every primitive of every mesh, times its uses (at least once). */
export function countTriangles(json: Record<string, unknown>): number {
  const accessors = arr(json.accessors);
  const uses = meshUses(json);
  let total = 0;
  arr(json.meshes).forEach((mesh, i) => {
    if (!isObj(mesh)) return;
    let own = 0;
    for (const p of arr(mesh.primitives)) {
      if (!isObj(p)) continue;
      const attrs = isObj(p.attributes) ? p.attributes : {};
      const ref = typeof p.indices === 'number' ? p.indices : attrs.POSITION;
      const n = typeof ref === 'number' ? count(accessors[ref]) : 0;
      const mode = typeof p.mode === 'number' ? p.mode : 4;
      own += mode === 4 ? Math.floor(n / 3) : mode === 5 || mode === 6 ? Math.max(0, n - 2) : 0;
    }
    total += own * Math.max(1, uses.get(i) ?? 0);
  });
  return total;
}

/**
 * Elements drawn: what every primitive (triangles, lines or points) walks, its indices or else its vertices, times
 * its uses. An accessor shared by many primitives or copies is counted each time.
 */
function drawnElements(json: Record<string, unknown>): number {
  const accessors = arr(json.accessors);
  const uses = meshUses(json);
  return arr(json.meshes).reduce<number>((total, mesh, i) => {
    if (!isObj(mesh)) return total;
    const own = arr(mesh.primitives).reduce<number>((n, p) => {
      if (!isObj(p)) return n;
      const attrs = isObj(p.attributes) ? p.attributes : {};
      const ref = typeof p.indices === 'number' ? p.indices : attrs.POSITION;
      return n + (typeof ref === 'number' ? count(accessors[ref]) : 0);
    }, 0);
    return total + own * Math.max(1, uses.get(i) ?? 0);
  }, 0);
}

/** URIs that point outside the file: anything but an embedded `data:` URI. */
function externalUris(json: Record<string, unknown>): string[] {
  return [...arr(json.buffers), ...arr(json.images)].flatMap((b) =>
    isObj(b) && typeof b.uri === 'string' && !/^data:/i.test(b.uri.trim()) ? [b.uri] : [],
  );
}

/** The bytes of a `data:` URI as the loader's fetch reads it; undefined when it cannot be read. */
function dataUriBytes(uri: unknown): Uint8Array | undefined {
  if (typeof uri !== 'string') return undefined;
  const comma = uri.indexOf(',');
  if (comma < 0) return undefined;
  const body = uri
    .slice(comma + 1)
    .replace(/%([0-9a-f]{2})/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16)));
  try {
    return /;\s*base64\s*$/i.test(uri.slice(0, comma))
      ? new Uint8Array(base64ToBytes(body))
      : Uint8Array.from(body, (c) => c.charCodeAt(0));
  } catch {
    return undefined;
  }
}

/** Most pictures a file may list. An app limit, far past what a furniture model needs; not a glTF rule. */
const MAX_IMAGES = 1024;
/** Most picture bytes whose headers are read, so overlapping ranges cannot repeat the work. An app limit too. */
const MAX_HEADER_SCAN_BYTES = 4 * MODEL_LIMITS.bytes;

/**
 * What is wrong with the embedded pictures (`bin` = the GLB's binary chunk): `'huge'` when a header declares more
 * pixels than may be decoded, `'many'` when the file lists more pictures or picture bytes than the limits allow.
 * Reads views of the bytes, each range once.
 */
function imageProblem(
  json: Record<string, unknown>,
  bin: Uint8Array | undefined,
): 'huge' | 'many' | undefined {
  const images = arr(json.images);
  if (images.length > MAX_IMAGES) return 'many';
  const views = arr(json.bufferViews);
  const buffers = arr(json.buffers);
  const read = new Map<number, Uint8Array | undefined>();
  const seen = new Set<string>();
  let scanned = 0;
  for (const image of images) {
    if (!isObj(image)) continue;
    let data = dataUriBytes(image.uri);
    const view = typeof image.bufferView === 'number' ? views[image.bufferView] : undefined;
    if (!data && isObj(view) && typeof view.buffer === 'number') {
      const n = view.buffer;
      const buffer = buffers[n];
      if (!read.has(n))
        read.set(n, isObj(buffer) && buffer.uri !== undefined ? dataUriBytes(buffer.uri) : bin);
      const from = typeof view.byteOffset === 'number' ? view.byteOffset : 0;
      if (typeof view.byteLength === 'number') {
        const range = `${n}:${from}:${view.byteLength}`;
        if (seen.has(range)) continue;
        seen.add(range);
        data = read.get(n)?.subarray(from, from + view.byteLength);
      }
    }
    if (!data) continue;
    scanned += data.length;
    if (scanned > MAX_HEADER_SCAN_BYTES) return 'many';
    const size = pictureHeaderSize(data);
    if (size && size.w * size.h > MAX_IMAGE_PIXELS) return 'huge';
  }
  return undefined;
}

/**
 * Checks a file the user picked before any parser reads it (ADR-076): GLB or glTF 2.0, within the size and triangle
 * limits, every buffer and image inside the file, no decoder that would have to be downloaded. Never throws.
 */
export function checkGltf(
  fileName: string,
  bytes: Uint8Array,
  limits: { bytes: number; triangles: number } = MODEL_LIMITS,
): GltfCheck {
  const name = modelName(fileName);
  const no = (problem: string): GltfCheck => ({ ok: false, problem });
  if (!bytes.byteLength) return no(t('{file} is empty.', { file: fileName }));
  if (bytes.byteLength > limits.bytes)
    return no(
      t('{file} is {size}; the limit is {limit}.', {
        file: fileName,
        size: MB(bytes.byteLength),
        limit: MB(limits.bytes),
      }),
    );
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const glb = bytes.byteLength >= 12 && view.getUint32(0, true) === GLB_MAGIC;
  let json: unknown;
  let bin: Uint8Array | undefined;
  try {
    if (glb) {
      if (view.getUint32(4, true) !== 2)
        return no(t('{file} is not a glTF 2.0 file.', { file: fileName }));
      if (bytes.byteLength < 20 || view.getUint32(16, true) !== JSON_CHUNK)
        return no(t('{file} could not be read as a 3D model.', { file: fileName }));
      const len = view.getUint32(12, true);
      if (20 + len > bytes.byteLength) return no(t('{file} is cut short.', { file: fileName }));
      json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + len)));
      const at = 20 + len;
      if (at + 8 <= bytes.byteLength && view.getUint32(at + 4, true) === BIN_CHUNK)
        bin = bytes.subarray(at + 8, at + 8 + view.getUint32(at, true));
      // The parser reads every chunk and keeps the last of a kind, so a second one would skip these checks.
      for (let i = at; i + 8 <= bytes.byteLength; i += 8 + view.getUint32(i, true)) {
        const kind = view.getUint32(i + 4, true);
        if (kind === JSON_CHUNK || (kind === BIN_CHUNK && i !== at))
          return no(t('{file} could not be read as a 3D model.', { file: fileName }));
      }
    } else {
      if (!/\.gltf$/i.test(fileName) && !/\.glb$/i.test(fileName))
        return no(t('{file} is not a .glb or .gltf file.', { file: fileName }));
      json = JSON.parse(new TextDecoder().decode(bytes));
    }
  } catch {
    return no(t('{file} could not be read as a 3D model.', { file: fileName }));
  }
  if (!isObj(json) || !isObj(json.asset) || !/^2\./.test(String(json.asset.version)))
    return no(t('{file} is not a glTF 2.0 file.', { file: fileName }));
  const outside = externalUris(json);
  if (outside.length)
    return no(
      t(
        '{file} uses files outside it ({list}); export it as one .glb or a .gltf with embedded data.',
        {
          file: fileName,
          list: outside.slice(0, 2).join(', '),
        },
      ),
    );
  if (!glb && arr(json.buffers).some((b) => isObj(b) && b.uri === undefined))
    return no(
      t('{file} has a buffer with no data; export it as one .glb file.', { file: fileName }),
    );
  const needs = arr(json.extensionsRequired).flatMap((e) =>
    typeof e === 'string' && NEEDS_DECODER[e] ? [NEEDS_DECODER[e]] : [],
  );
  if (needs.length)
    return no(
      t('{file} uses {what}, which this app cannot read; export it without.', {
        file: fileName,
        what: needs[0],
      }),
    );
  // A declared count the file cannot back (a sparse accessor, say) would make the parser allocate it all: refuse
  // anything far past what the triangle limit needs, so a crafted file cannot exhaust the tab's memory.
  const declared = arr(json.accessors).reduce<number>((n, a) => n + count(a), 0);
  const elementLimit = elementLimitOf(limits.triangles);
  if (declared > elementLimit)
    return no(
      t('{file} declares more data than a model within the limits needs.', { file: fileName }),
    );
  const pictures = imageProblem(json, bin);
  if (pictures === 'many')
    return no(
      t('{file} declares more data than a model within the limits needs.', { file: fileName }),
    );
  if (pictures === 'huge')
    return no(
      t('{name} has too many pixels; the limit is {n} million.', {
        name: fileName,
        n: MAX_IMAGE_PIXELS / 1_000_000,
      }),
    );
  // Each instance costs a matrix whatever its mesh draws, so copies have a budget of their own.
  if ([...meshUses(json).values()].reduce((n, v) => n + v, 0) > MAX_INSTANCES)
    return no(
      t('{file} declares more data than a model within the limits needs.', { file: fileName }),
    );
  const triangles = countTriangles(json);
  if (triangles > limits.triangles)
    return no(
      t('{file} has {n} triangles; the limit is {limit}.', {
        file: fileName,
        n: triangles.toLocaleString('en'),
        limit: limits.triangles.toLocaleString('en'),
      }),
    );
  // Points and lines add no triangles: budget what every primitive draws as well.
  if (drawnElements(json) > elementLimit)
    return no(
      t('{file} declares more data than a model within the limits needs.', { file: fileName }),
    );
  if (!arr(json.meshes).length) return no(t('{file} has no shapes to show.', { file: fileName }));
  return { ok: true, format: glb ? 'glb' : 'gltf', triangles, name };
}

// ---------------------------------------------------------------------------
// Validation and checks
// ---------------------------------------------------------------------------

/** Problems with a project's `models` list; `ids` are the piece ids already taken (ids are unique across both). */
/**
 * Problems of a stored 3D model row read from a backup (G-542): the shape the models table keeps, within the file
 * limits, with a PNG thumbnail when it has one. Empty = usable. Never throws.
 */
export function modelRowProblems(x: unknown): string[] {
  if (!isObj(x)) return [t('3D model row must be an object')];
  const errs: string[] = [];
  if (typeof x.name !== 'string') errs.push(t('3D model name missing'));
  if (x.format !== 'glb' && x.format !== 'gltf')
    errs.push(t('3D model format must be glb or gltf'));
  if (
    !(x.bytes instanceof ArrayBuffer) ||
    x.bytes.byteLength === 0 ||
    x.bytes.byteLength > MODEL_LIMITS.bytes
  )
    errs.push(t('3D model file missing or too large'));
  const s = x.size;
  if (!isObj(s) || !isInt(s.w, 1) || !isInt(s.h, 1) || !isInt(s.d, 1))
    errs.push(t('3D model size must be whole mm'));
  if (!isInt(x.triangles, 0, MODEL_LIMITS.triangles))
    errs.push(t('3D model triangle count invalid'));
  if (
    x.thumb !== undefined &&
    !(x.thumb instanceof ArrayBuffer && sniffPictureType(x.thumb) === 'image/png')
  )
    errs.push(t('3D model thumbnail must be a PNG'));
  if (typeof x.createdAt !== 'string') errs.push(t('3D model date missing'));
  return errs;
}

export function validateModelItems(list: unknown, ids: Set<string>): string[] {
  if (!Array.isArray(list)) return [t('Invalid 3D models')];
  const errs: string[] = [];
  for (const m of list) {
    const ok =
      isObj(m) &&
      typeof m.id === 'string' &&
      !!m.id &&
      !ids.has(m.id) &&
      typeof m.modelId === 'string' &&
      !!m.modelId &&
      typeof m.name === 'string' &&
      m.name.length <= 200 &&
      isObj(m.size) &&
      ['w', 'h', 'd'].every((k) => isInt((m.size as Record<string, unknown>)[k], 1)) &&
      isObj(m.position) &&
      isInt(m.position.x) &&
      isInt(m.position.y, 0) &&
      isInt(m.position.z) &&
      [0, 90, 180, 270].includes(m.rotationY as number) &&
      (m.front === undefined || (m.front as string) in FRONT_TURN) &&
      (m.placement === undefined || validModelPlacement(m.placement));
    if (!ok) {
      errs.push(t('Invalid 3D model item'));
      continue;
    }
    ids.add(m.id as string);
  }
  return errs;
}

/**
 * Checks on model boxes (ADR-076): a model may touch a piece or another model but not take the same space. Errors,
 * like pieces that overlap (ADR-008).
 */
export function modelChecks(
  models: ModelItem[],
  pieces: { id: string; name: string; bounds: Box; hitsPanels: (b: Box) => boolean }[],
): Diagnostic[] {
  const out: Diagnostic[] = [];
  const boxes = models.map(modelBox);
  models.forEach((m, i) => {
    const hit = pieces.find((pc) => overlaps(pc.bounds, boxes[i]) && pc.hitsPanels(boxes[i]));
    if (hit)
      out.push({
        severity: 'error',
        code: 'model-overlap',
        message: t('{a} (3D model) and {b} overlap in the room.', { a: m.name, b: hit.name }),
        nodeId: m.id,
      });
    for (let j = 0; j < i; j++)
      if (overlaps(boxes[j], boxes[i]))
        out.push({
          severity: 'error',
          code: 'model-overlap',
          message: t('{a} and {b} (3D models) overlap in the room.', {
            a: models[j].name,
            b: m.name,
          }),
          nodeId: m.id,
        });
  });
  return out;
}
