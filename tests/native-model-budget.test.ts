import { describe, expect, it } from 'vitest';
import { checkGltf } from '@furniture-builder/core/model3d';

const gltf = (instances: number) =>
  new TextEncoder().encode(
    JSON.stringify({
      asset: { version: '2.0' },
      accessors: [{ count: instances }, { count: 3 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 1 } }] }],
      nodes: [
        {
          mesh: 0,
          extensions: { EXT_mesh_gpu_instancing: { attributes: { TRANSLATION: 0 } } },
        },
      ],
    }),
  );

describe('a crafted model', () => {
  it('cannot ask for millions of copies', () => {
    expect(checkGltf('a.gltf', gltf(10)).ok).toBe(true);
    expect(checkGltf('a.gltf', gltf(6_000_000)).ok).toBe(false);
  });
});
