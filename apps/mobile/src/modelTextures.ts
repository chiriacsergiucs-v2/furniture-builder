// ADR-326: an imported model read with its own pictures (G-775). Each picture is drawn again into a cache file of at
// most the texture size, as other pictures that come in a file are (G-542), and expo-gl reads that file. A picture
// that cannot be drawn, or is over the model's texture budget, leaves its surface in the material's plain colour.
// Nothing leaves the phone.
import '@react-three/fiber/native';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Mesh, Texture, type Object3D } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { fitWithin } from '@furniture-builder/core/surface';
import { crc32 } from '@furniture-builder/core/zip';
import { previewGlb, type Gltf } from './glbEdit';
import {
  asDataTexture,
  embeddedImage,
  fileTexture,
  texturedGlb,
  textureOf,
  type EmbeddedImage,
  type GltfSampler,
} from './gltfTextures';
import { cacheFile } from './pictures';

interface Drawn {
  uri: string;
  width: number;
  height: number;
}

/** Pictures already drawn in this session, by their content. */
const drawn = new Map<string, Drawn>();
/** One picture is decoded at a time: several large ones at once would exhaust memory. */
let queue: Promise<unknown> = Promise.resolve();

async function draw(image: EmbeddedImage): Promise<Drawn> {
  const key = `${crc32(image.bytes)}-${image.bytes.length}`;
  const known = drawn.get(key);
  // The system may have cleared the cache; expo-gl must not be given a file that is gone.
  if (known && new File(known.uri).exists) return known;
  const source = cacheFile(`fb-model-picture-${key}`, image.bytes);
  try {
    const context = ImageManipulator.manipulate(source);
    const fit = fitWithin(image.width, image.height);
    if (fit.w !== image.width || fit.h !== image.height)
      context.resize({ width: fit.w, height: fit.h });
    const saved = await (
      await context.renderAsync()
    ).saveAsync(
      // PNG and WebP may be see-through.
      image.type === 'image/jpeg'
        ? { format: SaveFormat.JPEG, compress: 0.9 }
        : { format: SaveFormat.PNG },
    );
    const out = { uri: saved.uri, width: saved.width, height: saved.height };
    drawn.set(key, out);
    return out;
  } finally {
    try {
      new File(source).delete();
    } catch {
      // The system clears its cache itself.
    }
  }
}

/** One model's budget, so a file with many pictures cannot exhaust the phone. App limits, not specs. */
const MAX_MODEL_TEXTURES = 64;
/** Pixels of the pictures decoded, each picture once. */
const MAX_MODEL_PIXELS = 256_000_000;
/** Pixels of the drawn textures kept in memory, four bytes each plus mipmaps. */
const MAX_MODEL_TEXTURE_PIXELS = 64_000_000;

/** Where picture `index` is read from: images that name the same bytes are one picture. */
function pictureKey({ json }: Gltf, index: number): string {
  const image = (json.images as { bufferView?: number }[] | undefined)?.[index];
  const view = image?.bufferView === undefined ? undefined : json.bufferViews?.[image.bufferView];
  return view ? `view:${view.byteOffset ?? 0}:${view.byteLength}` : `image:${index}`;
}

/**
 * The texture loader of one model: each picture is read and drawn once, and textures with the same picture and
 * sampler are one. A texture is null when its picture cannot be shown or is over the budget. Never rejects.
 */
function textureLoader(gltf: Gltf) {
  const pictures = new Map<string, Promise<Drawn | null>>();
  const textures = new Map<string, Promise<Texture | null>>();
  let pixels = 0;
  let kept = 0;

  const picture = (key: string, index: number) => {
    let known = pictures.get(key);
    if (!known) {
      const wait = queue.then(() => {
        const found = embeddedImage(gltf, index);
        if (!found || pixels + found.width * found.height > MAX_MODEL_PIXELS) return null;
        pixels += found.width * found.height;
        return draw(found);
      });
      queue = wait.catch(() => null);
      known = wait.catch(() => null);
      pictures.set(key, known);
    }
    return known;
  };

  const make = async (key: string, index: number, sampler: GltfSampler) => {
    try {
      const made = await picture(key, index);
      if (!made || kept + made.width * made.height > MAX_MODEL_TEXTURE_PIXELS) return null;
      kept += made.width * made.height;
      return fileTexture(made.uri, made.width, made.height, sampler);
    } catch {
      return null;
    }
  };

  return (index: number): Promise<Texture | null> => {
    try {
      const { image, sampler } = textureOf(gltf, index);
      if (image === undefined) return Promise.resolve(null);
      const source = pictureKey(gltf, image);
      const { magFilter, minFilter, wrapS, wrapT } = sampler;
      const key = [source, magFilter, minFilter, wrapS, wrapT].join('|');
      let known = textures.get(key);
      if (!known) {
        if (textures.size >= MAX_MODEL_TEXTURES) return Promise.resolve(null);
        known = make(source, image, sampler);
        textures.set(key, known);
      }
      return known;
    } catch {
      return Promise.resolve(null);
    }
  };
}

/** Every texture of the scene, the copies three made of them included. */
export function sceneTextures(scene: Object3D): Texture[] {
  const out = new Set<Texture>();
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    for (const material of Array.isArray(o.material) ? o.material : [o.material])
      for (const value of Object.values(material)) if (value instanceof Texture) out.add(value);
  });
  return [...out];
}

/** The file read by three with its pictures; without them when that fails. Rejects only when the model does. */
export async function loadGltf(gltf: Gltf): Promise<GLTF> {
  const read = (loader: GLTFLoader, glb: Uint8Array) =>
    loader.parseAsync(glb.buffer as ArrayBuffer, '');
  try {
    const load = textureLoader(gltf);
    const loader = new GLTFLoader().register((parser) => ({
      name: 'FB_phone_textures',
      // Null is what three itself gives for a picture it cannot load.
      loadTexture: (index: number) =>
        load(index).then((texture) => {
          if (texture) parser.associations.set(texture, { textures: index });
          return texture as Texture;
        }),
    }));
    const result = await read(loader, texturedGlb(gltf));
    sceneTextures(result.scene).forEach(asDataTexture);
    return result;
  } catch {
    return read(new GLTFLoader(), previewGlb(gltf));
  }
}
