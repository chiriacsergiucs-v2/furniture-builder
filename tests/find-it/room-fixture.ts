// A CAD-style room for the GLB room tests: separate wall pieces (the walls do not close at mid-height because of the
// window gap), a floor, 4000 x 3000 x 2500 mm, one window in the wall along z = 0 from x 1000 to 2000, sill 900,
// top 2100. Triangles are nine numbers each (x, y, z for three corners, metres).

/** Two triangles for a quad given as four corners in order. */
function quad(a: number[], b: number[], c: number[], d: number[]): number[] {
  return [...a, ...b, ...c, ...a, ...c, ...d];
}

/** `windowEnd` is where the window gap ends along x (2 m: a window 1000 mm wide; 1.2 m: a 200 mm crack). */
export function cadRoomTriangles(windowEnd = 2): number[] {
  const [w, d, h] = [4, 3, 2.5];
  const t: number[] = [];
  // Wall along z = 0 with the window gap: left, right, below, above.
  t.push(...quad([0, 0, 0], [1, 0, 0], [1, h, 0], [0, h, 0]));
  t.push(...quad([windowEnd, 0, 0], [w, 0, 0], [w, h, 0], [windowEnd, h, 0]));
  t.push(...quad([1, 0, 0], [windowEnd, 0, 0], [windowEnd, 0.9, 0], [1, 0.9, 0]));
  t.push(...quad([1, 2.1, 0], [windowEnd, 2.1, 0], [windowEnd, h, 0], [1, h, 0]));
  // The other three walls, whole.
  t.push(...quad([w, 0, 0], [w, 0, d], [w, h, d], [w, h, 0]));
  t.push(...quad([w, 0, d], [0, 0, d], [0, h, d], [w, h, d]));
  t.push(...quad([0, 0, d], [0, 0, 0], [0, h, 0], [0, h, d]));
  // Floor, facing up, and ceiling.
  t.push(...quad([0, 0, 0], [0, 0, d], [w, 0, d], [w, 0, 0]));
  t.push(...quad([0, h, 0], [w, h, 0], [w, h, d], [0, h, d]));
  return t;
}

/** A GLB (one mesh, non-indexed) from triangles of nine numbers each. */
export function glbFromTriangles(tris: number[], name = 'cad-room.glb'): File {
  const pos = new Float32Array(tris);
  const bin = new Uint8Array(pos.buffer.slice(0));
  const xs = tris.filter((_, i) => i % 3 === 0),
    ys = tris.filter((_, i) => i % 3 === 1),
    zs = tris.filter((_, i) => i % 3 === 2);
  const json = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: tris.length / 3,
        type: 'VEC3',
        min: [Math.min(...xs), Math.min(...ys), Math.min(...zs)],
        max: [Math.max(...xs), Math.max(...ys), Math.max(...zs)],
      },
    ],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: bin.byteLength }],
    buffers: [{ byteLength: bin.byteLength }],
  };
  const pad = (b: Uint8Array, fill: number) => {
    const n = (4 - (b.byteLength % 4)) % 4;
    const o = new Uint8Array(b.byteLength + n).fill(fill);
    o.set(b);
    return o;
  };
  const j = pad(new TextEncoder().encode(JSON.stringify(json)), 0x20);
  const b = pad(bin, 0);
  const out = new Uint8Array(12 + 8 + j.byteLength + 8 + b.byteLength);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, out.byteLength, true);
  dv.setUint32(12, j.byteLength, true);
  dv.setUint32(16, 0x4e4f534a, true);
  out.set(j, 20);
  dv.setUint32(20 + j.byteLength, b.byteLength, true);
  dv.setUint32(24 + j.byteLength, 0x004e4942, true);
  out.set(b, 28 + j.byteLength);
  return new File([out], name, { type: 'model/gltf-binary' });
}
