// ADR-326: the pictures inside an imported glTF, found for the phone (G-775). React Native cannot make a Blob from an
// ArrayBuffer, which three's own picture loading needs, so the bytes are read here and the textures made from files.
// Pure: no expo or react-native here.
import {
  base64ToBytes,
  MAX_IMAGE_PIXELS,
  pictureHeaderSize,
  sniffPictureType,
} from '@furniture-builder/core/surface';
import {
  ClampToEdgeWrapping,
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearMipmapNearestFilter,
  MirroredRepeatWrapping,
  NearestFilter,
  NearestMipmapLinearFilter,
  NearestMipmapNearestFilter,
  RepeatWrapping,
  Texture,
  type MagnificationTextureFilter,
  type MinificationTextureFilter,
  type Wrapping,
} from 'three';
import { writeGlb, type Gltf } from './glbEdit';

interface GltfImage {
  uri?: string;
  bufferView?: number;
}
interface GltfTexture {
  source?: number;
  sampler?: number;
  extensions?: { EXT_texture_webp?: { source?: number } };
}
export interface GltfSampler {
  magFilter?: number;
  minFilter?: number;
  wrapS?: number;
  wrapT?: number;
}

/** A picture of the file: its bytes, its kind and the size its header declares. */
export interface EmbeddedImage {
  bytes: Uint8Array;
  type: 'image/png' | 'image/jpeg' | 'image/webp';
  width: number;
  height: number;
}

/** The picture and sampler of texture `index`; `image` is undefined when the texture names none this app reads. */
export function textureOf({ json }: Gltf, index: number) {
  const texture = (json.textures as GltfTexture[] | undefined)?.[index];
  return {
    image: texture?.extensions?.EXT_texture_webp?.source ?? texture?.source,
    sampler: (json.samplers as GltfSampler[] | undefined)?.[texture?.sampler ?? -1] ?? {},
  };
}

/** Picture `index` from the file itself; undefined when it is not one that can be drawn. Never throws. */
export function embeddedImage({ json, bin }: Gltf, index: number): EmbeddedImage | undefined {
  try {
    const image = (json.images as GltfImage[] | undefined)?.[index];
    if (!image) return undefined;
    let bytes: Uint8Array;
    if (image.bufferView !== undefined) {
      const view = json.bufferViews?.[image.bufferView];
      const from = view?.byteOffset ?? 0;
      if (!view || from < 0 || from + view.byteLength > bin.length) return undefined;
      bytes = bin.slice(from, from + view.byteLength);
    } else {
      const data = /^data:[^,]*;base64,/i.exec(image.uri ?? '');
      if (!data) return undefined;
      bytes = new Uint8Array(base64ToBytes(image.uri!.slice(data[0].length)));
    }
    const buffer = bytes.buffer as ArrayBuffer;
    const type = sniffPictureType(buffer);
    const size = pictureHeaderSize(buffer);
    if (!type || !size || !(size.w > 0 && size.h > 0) || size.w * size.h > MAX_IMAGE_PIXELS)
      return undefined;
    return { bytes, type, width: size.w, height: size.h };
  } catch {
    return undefined;
  }
}

/** The file as it is loaded with its pictures: no animations, and no picture formats three would load itself. */
export function texturedGlb({ json, bin }: Gltf): Uint8Array {
  const rest = { ...json };
  delete rest.animations;
  // Three's own WebP, AVIF and KTX2 readers would take these textures before the app's reader does.
  const drop = (list: unknown) =>
    (list as string[] | undefined)?.filter((e) => !/webp|avif|basisu/i.test(e));
  return writeGlb({
    json: {
      ...rest,
      ...(json.textures
        ? {
            textures: (json.textures as GltfTexture[]).map((x) => {
              const plain = { ...x };
              delete plain.extensions;
              return plain;
            }),
          }
        : {}),
      extensionsUsed: drop(json.extensionsUsed),
      extensionsRequired: drop(json.extensionsRequired),
    },
    bin,
  });
}

const MAG: Record<number, MagnificationTextureFilter> = { 9728: NearestFilter, 9729: LinearFilter };
const MIN: Record<number, MinificationTextureFilter> = {
  9728: NearestFilter,
  9729: LinearFilter,
  9984: NearestMipmapNearestFilter,
  9985: LinearMipmapNearestFilter,
  9986: NearestMipmapLinearFilter,
  9987: LinearMipmapLinearFilter,
};
const WRAP: Record<number, Wrapping> = {
  33071: ClampToEdgeWrapping,
  33648: MirroredRepeatWrapping,
  10497: RepeatWrapping,
};

/**
 * A texture expo-gl reads from a picture file, the shape `@react-three/fiber/native` gives the board pictures, set
 * up as three's glTF reader sets one (not flipped, the file's sampler).
 */
export function fileTexture(
  localUri: string,
  width: number,
  height: number,
  sampler: GltfSampler,
): Texture {
  const texture = new Texture();
  texture.image = { data: { localUri }, width, height };
  texture.flipY = false;
  texture.magFilter = MAG[sampler.magFilter!] ?? LinearFilter;
  texture.minFilter = MIN[sampler.minFilter!] ?? LinearMipmapLinearFilter;
  texture.wrapS = WRAP[sampler.wrapS!] ?? RepeatWrapping;
  texture.wrapT = WRAP[sampler.wrapT!] ?? RepeatWrapping;
  texture.generateMipmaps =
    texture.minFilter !== NearestFilter && texture.minFilter !== LinearFilter;
  texture.needsUpdate = true;
  asDataTexture(texture);
  return texture;
}

/** Makes three hand `image.data` to expo-gl. `Texture.clone()` drops this mark, so it is set again after a load. */
export function asDataTexture(texture: Texture) {
  (texture as Texture & { isDataTexture: boolean }).isDataTexture = true;
}
