// ADR-326: an imported model read with its own pictures (G-775). Each picture is drawn again into a cache file of at
// most the texture size, as other pictures that come in a file are (G-542), and expo-gl reads that file. A picture
// that cannot be drawn leaves its surface in the material's plain colour. Nothing leaves the phone.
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

/** Texture `index` of the file, or null when its picture cannot be shown. Never rejects. */
async function load(gltf: Gltf, index: number): Promise<Texture | null> {
  try {
    const { image, sampler } = textureOf(gltf, index);
    if (image === undefined) return null;
    const wait = queue.then(() => {
      const found = embeddedImage(gltf, image);
      return found ? draw(found) : null;
    });
    queue = wait.catch(() => null);
    const made = await wait;
    return made && fileTexture(made.uri, made.width, made.height, sampler);
  } catch {
    return null;
  }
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
    const loader = new GLTFLoader().register((parser) => ({
      name: 'FB_phone_textures',
      // Null is what three itself gives for a picture it cannot load.
      loadTexture: (index: number) =>
        load(gltf, index).then((texture) => {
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
