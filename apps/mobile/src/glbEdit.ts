// The mesh editor's file side (ADR-326, ADR-309): a glTF read into its JSON and one binary chunk, edited there and
// written back as a .glb, so what the editor does not touch (textures, animations, extensions) stays as it was.
// The values and their rules are the shared core's (meshEdit.ts). Pure: no expo or react-native here.
import { MODEL_LIMITS } from '@furniture-builder/core/model3d';
import {
  leftOut,
  panelBox,
  parseColour,
  tryEdit,
  type MeshEdit,
} from '@furniture-builder/core/meshEdit';
import { base64ToBytes } from '@furniture-builder/core/surface';
import { t } from '@furniture-builder/i18n';
import { BoxGeometry, Color, Matrix4, Quaternion, Vector3 } from 'three';

type Obj = Record<string, unknown>;

interface GltfNode extends Obj {
  name?: string;
  mesh?: number;
  skin?: number;
  children?: number[];
  matrix?: number[];
  translation?: number[];
  rotation?: number[];
  scale?: number[];
}
interface Primitive extends Obj {
  attributes: Record<string, number>;
  indices?: number;
  material?: number;
  mode?: number;
}
interface Material extends Obj {
  pbrMetallicRoughness?: Obj & { baseColorFactor?: number[] };
}
interface Json extends Obj {
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: GltfNode[];
  meshes?: { primitives: Primitive[] }[];
  materials?: Material[];
  accessors?: (Obj & { min?: number[]; max?: number[] })[];
  bufferViews?: (Obj & { buffer: number; byteOffset?: number; byteLength: number })[];
  buffers?: { uri?: string; byteLength: number }[];
}

export interface Gltf {
  json: Json;
  bin: Uint8Array;
}

/** One change, kept in order: undo drops the last one. */
export type Op =
  | { kind: 'move'; node: number; edit: MeshEdit }
  | { kind: 'hide'; node: number; hidden: boolean }
  | { kind: 'delete'; node: number }
  | { kind: 'colour'; node: number; hex: string }
  | { kind: 'panel'; node: number };

const GLB = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;
const pad = (n: number) => (n + 3) & ~3;

/** The parts joined, each on a multiple of 4; `at` says where each one starts. */
function join(parts: Uint8Array[]): { bytes: Uint8Array; at: number[] } {
  const at: number[] = [];
  let length = 0;
  for (const p of parts) {
    at.push(length);
    length += pad(p.length);
  }
  const bytes = new Uint8Array(length);
  parts.forEach((p, i) => bytes.set(p, at[i]));
  return { bytes, at };
}

/** A .glb, or a .gltf with embedded data, that passed `checkGltf`; its buffers joined into one. Throws when not. */
export function readGltf(bytes: Uint8Array): Gltf {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const dec = new TextDecoder();
  let json: Json;
  let chunk: Uint8Array | undefined;
  if (bytes.length >= 20 && view.getUint32(0, true) === GLB) {
    const length = view.getUint32(12, true);
    json = JSON.parse(dec.decode(bytes.subarray(20, 20 + length))) as Json;
    const at = 20 + length;
    if (at + 8 <= bytes.length && view.getUint32(at + 4, true) === BIN_CHUNK)
      chunk = bytes.subarray(at + 8, at + 8 + view.getUint32(at, true));
  } else json = JSON.parse(dec.decode(bytes)) as Json;
  const parts = (json.buffers ?? []).map((b, i) => {
    if (b.uri === undefined) {
      // Only the first buffer is the file's own data: each further copy of it would cost its size again.
      if (!chunk || i) throw new Error('no data');
      return chunk.subarray(0, b.byteLength);
    }
    const data = /^data:[^,]*;base64,/i.exec(b.uri);
    if (!data) throw new Error('data');
    return new Uint8Array(base64ToBytes(b.uri.slice(data[0].length)));
  });
  if (parts.reduce((n, p) => n + p.length, 0) > MODEL_LIMITS.bytes) throw new Error('too large');
  const { bytes: bin, at } = join(parts);
  for (const v of json.bufferViews ?? []) {
    v.byteOffset = (v.byteOffset ?? 0) + at[v.buffer]!;
    v.buffer = 0;
  }
  json.buffers = bin.length ? [{ byteLength: bin.length }] : [];
  // The tree is walked while drawing, where a throw ends the app: walk it once here, inside the caller's `try`.
  nodesOf({ json, bin });
  return { json, bin };
}

export function writeGlb({ json, bin }: Gltf): Uint8Array {
  const text = new TextEncoder().encode(
    JSON.stringify({ ...json, buffers: bin.length ? [{ byteLength: bin.length }] : undefined }),
  );
  const head = pad(text.length);
  const body = pad(bin.length);
  const length = 20 + head + (bin.length ? 8 + body : 0);
  const out = new Uint8Array(length);
  const view = new DataView(out.buffer);
  view.setUint32(0, GLB, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, length, true);
  view.setUint32(12, head, true);
  view.setUint32(16, JSON_CHUNK, true);
  // The JSON chunk is padded with spaces, the binary one with zeros.
  out.fill(0x20, 20, 20 + head);
  out.set(text, 20);
  if (bin.length) {
    view.setUint32(20 + head, body, true);
    view.setUint32(24 + head, BIN_CHUNK, true);
    out.set(bin, 28 + head);
  }
  return out;
}

/** The nodes of the shown scene, in tree order; `id` is the node's index in the file. */
export function nodesOf({ json }: Gltf) {
  const out: { id: number; name: string; depth: number; isMesh: boolean }[] = [];
  const parents: (number | null)[] = (json.nodes ?? []).map(() => null);
  const seen = new Set<number>();
  // A stack, not recursion: a file may nest its nodes past the call stack.
  const next: [id: number, depth: number, parent: number | null][] = [];
  const push = (ids: unknown, depth: number, parent: number | null) => {
    if (ids === undefined) return;
    if (!Array.isArray(ids)) throw new Error('nodes');
    for (let i = ids.length - 1; i >= 0; i--) next.push([ids[i] as number, depth, parent]);
  };
  push(json.scenes?.[json.scene ?? 0]?.nodes, 0, null);
  for (let item = next.pop(); item; item = next.pop()) {
    const [id, depth, parent] = item;
    const n = json.nodes?.[id];
    if (!n || seen.has(id)) continue;
    seen.add(id);
    parents[id] = parent;
    out.push({
      id,
      name: typeof n.name === 'string' ? n.name : '',
      depth,
      isMesh: n.mesh !== undefined,
    });
    push(n.children, depth + 1, id);
  }
  return { list: out, parents };
}

/** Which nodes the new file leaves out, after `ops`. */
export function goneOf(g: Gltf, ops: readonly Op[]) {
  const deleted = new Set<number>();
  const hidden = new Set<number>();
  for (const op of ops)
    if (op.kind === 'delete') deleted.add(op.node);
    else if (op.kind === 'hide') {
      if (op.hidden) hidden.add(op.node);
      else hidden.delete(op.node);
    }
  return leftOut(nodesOf(g).parents, deleted, hidden);
}

const localMatrix = (n: GltfNode): number[] =>
  n.matrix ??
  new Matrix4()
    .compose(
      new Vector3(...((n.translation ?? [0, 0, 0]) as [number, number, number])),
      new Quaternion(...((n.rotation ?? [0, 0, 0, 1]) as [number, number, number, number])),
      new Vector3(...((n.scale ?? [1, 1, 1]) as [number, number, number])),
    )
    .toArray();

/** Where a node stands: position in mm, rotation in degrees and scale, as the web editor reads them. */
export function positionOf(g: Gltf, node: number) {
  const p = new Vector3();
  const q = new Quaternion();
  const s = new Vector3();
  new Matrix4().fromArray(localMatrix(g.json.nodes![node]!)).decompose(p, q, s);
  return { position: p.multiplyScalar(1000).toArray().map(Math.round) };
}

const primitivesOf = (json: Json, node: number): Primitive[] => {
  const mesh = json.nodes?.[node]?.mesh;
  return mesh === undefined ? [] : (json.meshes?.[mesh]?.primitives ?? []);
};

/** A mesh node's base colour as `#rrggbb` (the file stores it linear), or null for a node without a mesh. */
export function colourOf({ json }: Gltf, node: number): string | null {
  const first = primitivesOf(json, node)[0];
  if (!first) return null;
  const f =
    first.material === undefined
      ? undefined
      : json.materials?.[first.material]?.pbrMetallicRoughness?.baseColorFactor;
  return `#${new Color(f?.[0] ?? 1, f?.[1] ?? 1, f?.[2] ?? 1).getHexString()}`;
}

/** The material without its textures: a panel has no picture coordinates, and the preview loads no pictures. */
function plain<T>(value: T): T {
  if (Array.isArray(value)) return value.map(plain) as T;
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([k]) => !k.endsWith('Texture'))
      .map(([k, v]) => [k, plain(v)]),
  ) as T;
}

/** Gives the node a mesh of its own, so another node sharing the old one keeps it. */
function ownMesh(json: Json, node: number, primitives: Primitive[]) {
  const meshes = (json.meshes ??= []);
  meshes.push({ ...meshes[json.nodes![node]!.mesh!], primitives });
  json.nodes![node]!.mesh = meshes.length - 1;
}

function recolour(json: Json, node: number, hex: string) {
  const colour = new Color(hex);
  const materials = (json.materials ??= []);
  const made = new Map<number | undefined, number>();
  const primitives = primitivesOf(json, node).map((p) => {
    let index = made.get(p.material);
    if (index === undefined) {
      const old = p.material === undefined ? {} : materials[p.material]!;
      const pbr = old.pbrMetallicRoughness ?? {};
      index = materials.length;
      materials.push({
        ...old,
        pbrMetallicRoughness: {
          ...pbr,
          baseColorFactor: [colour.r, colour.g, colour.b, pbr.baseColorFactor?.[3] ?? 1],
        },
      });
      made.set(p.material, index);
    }
    return { ...p, material: index };
  });
  ownMesh(json, node, primitives);
}

/** Replaces the node's mesh with a box of its own bounding box; the problem when it cannot. */
function toPanel(g: Gltf, node: number): string | null {
  const { json } = g;
  if (json.nodes![node]!.skin !== undefined)
    return t('A skinned or instanced mesh cannot be replaced with a panel.');
  const primitives = primitivesOf(json, node);
  const bounds = primitives.map((p) => json.accessors?.[p.attributes.POSITION!]);
  const edge = (side: 'min' | 'max', pick: (...n: number[]) => number) =>
    bounds.length && bounds.every((a) => a?.[side])
      ? [0, 1, 2].map((i) => pick(...bounds.map((a) => a![side]![i]!)))
      : [];
  const box = panelBox(edge('min', Math.min), edge('max', Math.max));
  if (!box.ok) return box.problem;
  const shape = new BoxGeometry(...box.size).translate(...box.centre);
  const data = [
    new Float32Array(shape.attributes.position!.array),
    new Float32Array(shape.attributes.normal!.array),
    new Uint16Array(shape.index!.array),
  ];
  shape.dispose();
  const added = join([g.bin, ...data.map((a) => new Uint8Array(a.buffer))]);
  const views = (json.bufferViews ??= []);
  const accessors = (json.accessors ??= []);
  const low = box.centre.map((c, i) => c - box.size[i]! / 2);
  const high = box.centre.map((c, i) => c + box.size[i]! / 2);
  const index = data.map((a, i) => {
    views.push({ buffer: 0, byteOffset: added.at[i + 1]!, byteLength: a.byteLength });
    accessors.push({
      bufferView: views.length - 1,
      componentType: i === 2 ? 5123 : 5126,
      count: i === 2 ? a.length : a.length / 3,
      type: i === 2 ? 'SCALAR' : 'VEC3',
      ...(i === 0 ? { min: low, max: high } : {}),
    });
    return accessors.length - 1;
  });
  g.bin = added.bytes;
  let material = primitives[0]?.material;
  if (material !== undefined) {
    const materials = json.materials!;
    materials.push(plain(materials[material]!));
    material = materials.length - 1;
  }
  ownMesh(json, node, [
    {
      attributes: { POSITION: index[0]!, NORMAL: index[1]! },
      indices: index[2]!,
      ...(material === undefined ? {} : { material }),
    },
  ]);
  return null;
}

/** One op on the file, in place; the problem that stops it. */
function run(g: Gltf, op: Op): string | null {
  const n = g.json.nodes?.[op.node];
  if (!n) return t('The values could not be read.');
  if (op.kind === 'move') {
    const result = tryEdit(localMatrix(n), op.edit);
    if (!result.ok) return result.problem;
    const p = new Vector3();
    const q = new Quaternion();
    const s = new Vector3();
    new Matrix4().fromArray(result.matrix).decompose(p, q, s);
    // As separate values: an animated node may not carry a matrix.
    delete n.matrix;
    n.translation = p.toArray();
    n.rotation = q.toArray();
    n.scale = s.toArray();
  } else if (op.kind === 'colour') {
    const colour = parseColour(op.hex);
    if (!colour.ok) return colour.problem;
    if (n.mesh === undefined) return t('This node has no material colour to change.');
    recolour(g.json, op.node, colour.hex);
  } else if (op.kind === 'panel') {
    if (n.mesh === undefined) return t('Only a mesh can be replaced with a panel.');
    return toPanel(g, op.node);
  }
  return null;
}

/**
 * The file after `ops`, the original untouched. A deleted or hidden node is taken out of the scene with its subtree and
 * draws nothing; its data stays in the file, unused.
 */
export function applyOps(
  source: Gltf,
  ops: readonly Op[],
): { ok: true; gltf: Gltf } | { ok: false; problem: string } {
  const g: Gltf = { json: JSON.parse(JSON.stringify(source.json)) as Json, bin: source.bin };
  for (const op of ops) {
    const problem = run(g, op);
    if (problem) return { ok: false, problem };
  }
  const left = goneOf(source, ops);
  const gone = new Set([...left.deleted, ...left.hidden]);
  if (gone.size) {
    for (const s of g.json.scenes ?? []) s.nodes = s.nodes?.filter((i) => !gone.has(i));
    g.json.nodes?.forEach((n, i) => {
      if (gone.has(i)) delete n.mesh;
      if (n.children) {
        n.children = n.children.filter((c) => !gone.has(c));
        if (!n.children.length) delete n.children;
      }
    });
    // glTF does not allow an empty list.
    for (const s of g.json.scenes ?? []) if (!s.nodes?.length) delete s.nodes;
  }
  return { ok: true, gltf: g };
}

/** The file as the preview loads it: no pictures and no animations, which React Native cannot or need not load. */
export function previewGlb({ json, bin }: Gltf): Uint8Array {
  const rest = { ...json };
  for (const key of ['images', 'textures', 'samplers', 'animations'] as const) delete rest[key];
  const drop = (list: unknown) =>
    (list as string[] | undefined)?.filter((e) => !/texture|webp|avif|basisu/i.test(e));
  return writeGlb({
    json: {
      ...rest,
      ...(json.materials ? { materials: plain(json.materials) } : {}),
      extensionsUsed: drop(json.extensionsUsed),
      extensionsRequired: drop(json.extensionsRequired),
    },
    bin,
  });
}
