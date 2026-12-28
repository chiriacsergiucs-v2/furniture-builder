// ADR-326: the 3D models kept on this phone (ADR-076): chosen from a file, checked by the shared rules before any
// parser sees it, measured with three's reader and stored as `models` rows. Nothing leaves the phone.
import '@react-three/fiber/native';
import { getDocumentAsync } from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Box3, Mesh, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { newId } from '@furniture-builder/core/design';
import {
  checkGltf,
  MODEL_LIMITS,
  sizeFromMetres,
  type ModelSize,
} from '@furniture-builder/core/model3d';
import { t } from '@furniture-builder/i18n';
import { phone } from './device';
import { previewGlb, readGltf } from './glbEdit';
import { MAX_STORED_MODELS, readModel, rowText, type StoredModel } from './media';
import { modelSeen } from './modelsInUse';
import { loadGltf } from './modelTextures';

/** What a list of the stored models shows; the files themselves are read only when drawn. */
export interface ListedModel {
  id: string;
  name: string;
  size: ModelSize;
  bytes: number;
}

const listed = new Map<string, ListedModel | null>();

/** The readable stored models; rows that cannot be read are left out and kept. Throws when unreadable. */
export function listModels(): ListedModel[] {
  return phone.mediaKeys('models').flatMap((key) => {
    let entry = listed.get(key);
    if (entry === undefined) {
      const row = readModel(phone.media('models', key));
      entry = row ? { id: key, name: row.name, size: row.size, bytes: row.bytes.byteLength } : null;
      listed.set(key, entry);
    }
    return entry ? [entry] : [];
  });
}

export const loadModel = (id: string): StoredModel | undefined =>
  readModel(phone.media('models', id));

/** The model read with three's loader, without animations; its pictures only when it is to be drawn. */
export async function parseModel(bytes: Uint8Array, textured = false): Promise<Object3D> {
  if (textured) return (await loadGltf(readGltf(bytes))).scene;
  const glb = previewGlb(readGltf(bytes));
  const gltf = await new GLTFLoader().parseAsync(glb.buffer as ArrayBuffer, '');
  return gltf.scene;
}

/** Bounds in the file's units (metres). */
function measure(scene: Object3D) {
  scene.updateMatrixWorld(true);
  const box = new Box3().setFromObject(scene);
  let triangles = 0;
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const g = o.geometry;
    triangles += Math.floor((g.index ? g.index.count : (g.attributes.position?.count ?? 0)) / 3);
  });
  const empty = box.isEmpty();
  return {
    size: empty ? new Vector3() : box.getSize(new Vector3()),
    center: empty ? new Vector3() : box.getCenter(new Vector3()),
    triangles,
  };
}

export type Imported = { ok: true; name: string } | { ok: false; problem: string };

/** A file the person chooses, checked, measured and stored. Null when they cancel. Never throws. */
export async function importModel(): Promise<Imported | null> {
  const no = (problem: string): Imported => ({ ok: false, problem });
  try {
    const picked = await getDocumentAsync({ copyToCacheDirectory: true });
    if (picked.canceled) return null;
    const asset = picked.assets[0]!;
    const name = asset.name;
    const file = new File(asset.uri);
    let bytes: Uint8Array;
    try {
      // Refuse an oversize file before reading it into memory.
      if (file.size > MODEL_LIMITS.bytes)
        return no(
          t('{name} is {size} MB; the limit is {limit} MB.', {
            name,
            size: (file.size / 1024 / 1024).toFixed(1),
            limit: MODEL_LIMITS.bytes / 1024 / 1024,
          }),
        );
      const total = listModels().reduce((n, m) => n + m.bytes, 0);
      if (total + file.size > MAX_STORED_MODELS)
        return no(
          t('{name} does not fit: the phone keeps up to {limit} MB of 3D models.', {
            name,
            limit: MAX_STORED_MODELS / 1024 / 1024,
          }),
        );
      bytes = await file.bytes();
    } finally {
      try {
        file.delete();
      } catch {
        // The system clears its cache itself.
      }
    }
    const check = checkGltf(name, bytes);
    if (!check.ok) return no(check.problem);
    let m: ReturnType<typeof measure>;
    try {
      m = measure(await parseModel(bytes));
    } catch {
      return no(t('{name} could not be read as a 3D model.', { name }));
    }
    if (
      !(m.size.x > 0 || m.size.y > 0 || m.size.z > 0) ||
      ![m.size.x, m.size.y, m.size.z].every(Number.isFinite)
    )
      return no(t('{name} has no size to show.', { name }));
    if (m.triangles > MODEL_LIMITS.triangles)
      return no(
        t('{name} has {n} triangles; the limit is {limit}.', {
          name,
          n: m.triangles.toLocaleString('en'),
          limit: MODEL_LIMITS.triangles.toLocaleString('en'),
        }),
      );
    const row: StoredModel = {
      id: `mdl-${newId()}${newId()}`,
      name: check.name,
      format: check.format,
      bytes: bytes.slice().buffer as ArrayBuffer,
      size: sizeFromMetres(m.size.x, m.size.y, m.size.z),
      triangles: check.triangles,
      createdAt: new Date().toISOString(),
    };
    if (!phone.addMedia('models', row.id, rowText(row)))
      return no(t('{name} could not be saved on this device.', { name }));
    return { ok: true, name: check.name };
  } catch {
    return no(t('The file could not be opened.'));
  }
}

/** Removes a stored model no project uses; false when one does. Throws when the storage cannot be read. */
export function deleteModel(id: string): boolean {
  // An unreadable row is kept (ADR-012).
  if (!loadModel(id) || modelSeen(id) || phone.mentions(id)) return false;
  if (!phone.removeModel(id)) return false;
  listed.delete(id);
  scenes.delete(id);
  return true;
}

/** A parsed model ready to draw, with its own centre and size in metres. */
export interface ModelScene {
  scene: Object3D;
  center: [number, number, number];
  size: [number, number, number];
}
const scenes = new Map<string, Promise<ModelScene | null>>();
/** How many parsed models are kept. */
const KEPT = 6;

/** The stored model parsed once; null when it is not on this phone or cannot be read. Never rejects. */
export function loadModelScene(id: string): Promise<ModelScene | null> {
  let wait = scenes.get(id);
  if (wait) return wait;
  wait = (async () => {
    try {
      const row = loadModel(id);
      if (!row) return null;
      const bytes = new Uint8Array(row.bytes);
      if (!checkGltf(`${row.name}.${row.format}`, bytes).ok) return null;
      const scene = await parseModel(bytes, true);
      const m = measure(scene);
      return {
        scene,
        center: m.center.toArray(),
        size: m.size.toArray(),
      };
    } catch {
      return null;
    }
  })();
  scenes.set(id, wait);
  // A model not found now may be imported later.
  void wait.then((s) => (s ? undefined : scenes.delete(id)));
  if (scenes.size > KEPT) scenes.delete(scenes.keys().next().value!);
  return wait;
}
