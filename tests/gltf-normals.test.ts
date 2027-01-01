// An imported model without normals gets them: without, ambient occlusion draws it almost black.
import { Mesh } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { parseGltf } from '../src/persist/gltf';

const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
const uri = `data:application/octet-stream;base64,${Buffer.from(positions.buffer).toString('base64')}`;
const gltf = {
  asset: { version: '2.0' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0 }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
  accessors: [
    { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] },
  ],
  bufferViews: [{ buffer: 0, byteLength: 36 }],
  buffers: [{ byteLength: 36, uri }],
};

// three's file loader reports progress with a browser class Node lacks.
vi.stubGlobal('ProgressEvent', class extends Event {});

describe('parseGltf', () => {
  it('computes the normals a model does not carry', async () => {
    const bytes = new TextEncoder().encode(JSON.stringify(gltf)).buffer as ArrayBuffer;
    const meshes: Mesh[] = [];
    (await parseGltf(bytes)).traverse((o) => {
      if (o instanceof Mesh) meshes.push(o);
    });
    expect(meshes).toHaveLength(1);
    expect([...meshes[0]!.geometry.attributes.normal!.array]).toEqual([0, 0, 1, 0, 0, 1, 0, 0, 1]);
  });
});
