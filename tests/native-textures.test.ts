import { describe, expect, it } from 'vitest';
import { RepeatWrapping, LinearFilter } from 'three';
import { readGltf, writeGlb } from '../apps/mobile/src/glbEdit';
import {
  embeddedImage,
  fileTexture,
  textureOf,
  texturedGlb,
} from '../apps/mobile/src/gltfTextures';

// ADR-326, G-775: the phone reads a model's pictures itself, because React Native cannot make a Blob from bytes.
// A 2 × 1 PNG header is enough: only the header is read here.
const png = new Uint8Array(33);
png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
png.set([0, 0, 0, 2, 0, 0, 0, 1], 16);

const model = (images: unknown[], extra = {}) =>
  readGltf(
    writeGlb({
      json: {
        asset: { version: '2.0' },
        buffers: [{ byteLength: png.length }],
        bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: png.length }],
        images,
        textures: [{ source: 0, extensions: { EXT_texture_webp: { source: 1 } } }],
        extensionsUsed: ['EXT_texture_webp', 'KHR_materials_unlit'],
        animations: [{}],
        ...extra,
      },
      bin: png,
    }),
  );

describe("the native app's model pictures", () => {
  it('reads a picture from the file and from a data address', () => {
    const uri = `data:image/png;base64,${Buffer.from(png).toString('base64')}`;
    const gltf = model([{ bufferView: 0 }, { uri }]);
    for (const index of [0, 1])
      expect(embeddedImage(gltf, index)).toMatchObject({
        type: 'image/png',
        width: 2,
        height: 1,
      });
  });

  it('leaves out a picture elsewhere, past the data or not a picture', () => {
    const gltf = model([
      { uri: 'wood.png' },
      { bufferView: 7 },
      { uri: 'data:image/png;base64,AAAA' },
    ]);
    for (const index of [0, 1, 2, 3]) expect(embeddedImage(gltf, index)).toBeUndefined();
  });

  it('takes the WebP source of a texture and hides that extension from three', () => {
    const gltf = model([{ bufferView: 0 }, { bufferView: 0 }]);
    expect(textureOf(gltf, 0).image).toBe(1);
    const plain = readGltf(texturedGlb(gltf)).json;
    expect(plain.animations).toBeUndefined();
    expect(plain.extensionsUsed).toEqual(['KHR_materials_unlit']);
    expect(plain.textures).toEqual([{ source: 0 }]);
  });

  it('makes a texture expo-gl reads from a file, set up as the file asks', () => {
    const texture = fileTexture('file:///a.png', 2, 1, { magFilter: 9729 });
    expect(texture.image).toEqual({ data: { localUri: 'file:///a.png' }, width: 2, height: 1 });
    expect(texture.flipY).toBe(false);
    expect(texture.magFilter).toBe(LinearFilter);
    expect(texture.wrapS).toBe(RepeatWrapping);
    expect((texture as { isDataTexture?: boolean }).isDataTexture).toBe(true);
  });
});
