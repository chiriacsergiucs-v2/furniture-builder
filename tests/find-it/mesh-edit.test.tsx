// @vitest-environment jsdom
// Find-it for "Edit meshes" (ADR-309), in jsdom (ADR-108), at 1280 and 390 px, from the bare app by role and visible
// text: Add a piece → My 3D models → Edit meshes → the node list → a typed move, Undo, Reset, bad values → Download.
// jsdom has no WebGL, so the tool says so and the list still works; picking a mesh by a tap on the 3D view is therefore
// NOT tested here (it is in tools/mesh-edit/find-it.mjs, in Chromium). The file reading, the edits and the export are real.
// G-633: Hide node, Show node, Delete node and Base colour, and what the downloaded file then holds.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WIDTHS, openSheet, renderApp } from './setup';

/**
 * A model with named nodes: "Cabinet" (no mesh) holding "Door" (x 0.5 m) and an unnamed mesh node (y 0.3 m), and a
 * second top-level node "Shelf". Every mesh node draws one 0.2 m cube (8 vertices, 12 triangles).
 */
function modelGlb(doorName = 'Door'): Uint8Array {
  const s = 0.2;
  const pos = new Float32Array(
    [
      [0, 0, 0],
      [s, 0, 0],
      [s, s, 0],
      [0, s, 0],
      [0, 0, s],
      [s, 0, s],
      [s, s, s],
      [0, s, s],
    ].flat(),
  );
  const idx = new Uint16Array([
    0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 6, 2, 3, 7, 6, 0, 4, 7, 0, 7, 3, 1, 2,
    6, 1, 6, 5,
  ]);
  const bin = new Uint8Array(pos.byteLength + idx.byteLength);
  bin.set(new Uint8Array(pos.buffer), 0);
  bin.set(new Uint8Array(idx.buffer), pos.byteLength);
  const json = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0, 3] }],
    nodes: [
      { name: 'Cabinet', children: [1, 2] },
      { name: doorName, mesh: 0, translation: [0.5, 0, 0] },
      { mesh: 0, translation: [0, 0.3, 0] },
      { name: 'Shelf', mesh: 0, translation: [0, 0, 0.4] },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 8,
        type: 'VEC3',
        min: [0, 0, 0],
        max: [s, s, s],
      },
      { bufferView: 1, componentType: 5123, count: idx.length, type: 'SCALAR' },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: pos.byteLength },
      { buffer: 0, byteOffset: pos.byteLength, byteLength: idx.byteLength },
    ],
    buffers: [{ byteLength: bin.byteLength }],
  };
  const pad = (b: Uint8Array, fill: number) => {
    const o = new Uint8Array(b.byteLength + ((4 - (b.byteLength % 4)) % 4)).fill(fill);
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
  return out;
}

/** The JSON chunk of a GLB. */
function glbJson(bytes: Uint8Array): {
  nodes: { name?: string; translation?: number[]; matrix?: number[]; mesh?: number }[];
  meshes?: { primitives: { material?: number }[] }[];
  materials?: { pbrMetallicRoughness?: { baseColorFactor?: number[] } }[];
} {
  const len = new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + len)));
}

/** A node's offset in metres: three's exporter writes a matrix (translation in 12-14) or a translation. */
const offset = (n: { translation?: number[]; matrix?: number[] }) =>
  n.matrix ? n.matrix.slice(12, 15) : (n.translation ?? [0, 0, 0]);

const readBlob = (blob: Blob) =>
  new Promise<Uint8Array>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(new Uint8Array(r.result as ArrayBuffer));
    r.onerror = () => rej(r.error);
    r.readAsArrayBuffer(blob);
  });

async function start(width: number) {
  const { user } = await renderApp(width);
  Object.defineProperty(ArrayBuffer, Symbol.hasInstance, {
    configurable: true,
    value: (v: unknown) => Object.prototype.toString.call(v) === '[object ArrayBuffer]',
  });
  URL.revokeObjectURL = () => {};
  await user.click(await screen.findByRole('button', { name: 'Create a new project' }));
  const create = await screen.findByRole('dialog');
  await user.click(within(create).getByRole('button', { name: 'Create project' }));
  const panel = await screen.findByRole('complementary', { name: 'Compose' });
  const bytes = modelGlb();
  const { saveModel } = await import('../../src/persist/db');
  await saveModel({
    id: 'mdl-cabinet',
    name: 'Cabinet',
    format: 'glb',
    bytes: bytes.slice().buffer,
    size: { w: 700, h: 500, d: 600 },
    triangles: 36,
    createdAt: '2026-11-29T10:00:00.000Z',
  });
  await openSheet(user, panel);
  await user.click(within(panel).getByRole('button', { name: 'Add a piece' }));
  const lib = await screen.findByRole('dialog', { name: 'Add a piece' });
  return { user, lib };
}

async function openTool(width: number) {
  const { user, lib } = await start(width);
  await user.click(await within(lib).findByRole('button', { name: 'Edit meshes' }));
  const dlg = await screen.findByRole('dialog', { name: 'Edit meshes: Cabinet' });
  await within(dlg).findByRole('list', { name: 'Nodes of the model' });
  return { user, dlg };
}

const node = (dlg: HTMLElement, name: string) =>
  within(within(dlg).getByRole('list', { name: 'Nodes of the model' })).getByRole('button', {
    name,
  });
// The readout is one paragraph: position, Euler rotation (order YXZ) and scale, on three lines.
const now = (dlg: HTMLElement) => within(dlg).getByText(/^Position: /).textContent;
const state = (pos: string, turnY: number, scale: string) =>
  `Position: ${pos} mmRotation (Euler, order YXZ): 0°, ${turnY}°, 0°Scale: ${scale}`;

describe.each(WIDTHS)('Edit meshes at %ipx (find-it)', (width) => {
  it('My 3D models shows Edit meshes; the dialog lists the nodes, unnamed ones numbered', async () => {
    const { lib, user } = await start(width);
    expect(within(lib).getByRole('button', { name: 'Edit meshes' })).toBeTruthy();
    await user.click(within(lib).getByRole('button', { name: 'Edit meshes' }));
    const dlg = await screen.findByRole('dialog', { name: 'Edit meshes: Cabinet' });
    const list = await within(dlg).findByRole('list', { name: 'Nodes of the model' });
    expect(
      within(list)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Cabinet', 'Door', 'Node 3', 'Shelf']);
    // No WebGL in jsdom: the tool says so and the list still works.
    expect(await within(dlg).findByText(/needs WebGL, which is not available here/)).toBeTruthy();
    expect(within(dlg).getByText('Nothing is picked yet.')).toBeTruthy();
    // The × in the header and the Close in the footer both close it.
    await user.click(within(dlg).getAllByRole('button', { name: 'Close' })[1]);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /Edit meshes/ })).toBeNull());
  });

  it('a typed move changes the picked node; Undo, Redo and Reset restore it', async () => {
    const { user, dlg } = await openTool(width);
    await user.click(node(dlg, 'Door'));
    expect(within(dlg).getByRole('heading', { name: 'Picked: Door' })).toBeTruthy();
    expect(now(dlg)).toBe(state('500, 0, 0', 0, '1, 1, 1'));
    expect((within(dlg).getByRole('button', { name: 'Undo' }) as HTMLButtonElement).disabled).toBe(
      true,
    );

    await user.type(within(dlg).getByLabelText('Move x'), '100');
    await user.type(within(dlg).getByLabelText('Move y'), '-50');
    await user.type(within(dlg).getByLabelText('Scale y'), '2');
    await user.click(within(dlg).getByRole('button', { name: 'Apply' }));
    expect(now(dlg)).toBe(state('600, -50, 0', 0, '1, 2, 1'));
    // The fields are empty again after Apply.
    expect((within(dlg).getByLabelText('Move x') as HTMLInputElement).value).toBe('');

    await user.type(within(dlg).getByLabelText('Move x'), '10');
    await user.click(within(dlg).getByRole('button', { name: 'Apply' }));
    expect(now(dlg)).toBe(state('610, -50, 0', 0, '1, 2, 1'));

    await user.click(within(dlg).getByRole('button', { name: 'Undo' }));
    expect(now(dlg)).toBe(state('600, -50, 0', 0, '1, 2, 1'));
    await user.click(within(dlg).getByRole('button', { name: 'Redo' }));
    expect(now(dlg)).toBe(state('610, -50, 0', 0, '1, 2, 1'));

    await user.click(within(dlg).getByRole('button', { name: 'Reset all' }));
    expect(now(dlg)).toBe(state('500, 0, 0', 0, '1, 1, 1'));
    expect((within(dlg).getByRole('button', { name: 'Undo' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    // The other nodes were never touched.
    await user.click(node(dlg, 'Shelf'));
    expect(now(dlg)).toBe(state('0, 0, 400', 0, '1, 1, 1'));
  });

  it('a turn is about the node itself and a value that is not valid shows its problem and changes nothing', async () => {
    const { user, dlg } = await openTool(width);
    await user.click(node(dlg, 'Shelf'));
    await user.type(within(dlg).getByLabelText('Turn'), '90');
    await user.click(within(dlg).getByRole('button', { name: 'Apply' }));
    expect(now(dlg)).toBe(state('0, 0, 400', 90, '1, 1, 1'));

    for (const [label, value, problem] of [
      ['Move x', 'abc', 'Move must be a whole number of millimetres.'],
      ['Move y', '1.5', 'Move must be a whole number of millimetres.'],
      ['Scale z', '0', 'Scale must be a number above 0.'],
    ] as const) {
      const input = within(dlg).getByLabelText(label);
      await user.type(input, value);
      expect(input.getAttribute('aria-invalid')).toBe('true');
      expect(within(dlg).getByRole('alert').textContent).toBe(problem);
      expect(input.getAttribute('aria-describedby')).toBe(within(dlg).getByRole('alert').id);
      await user.click(within(dlg).getByRole('button', { name: 'Apply' }));
      expect(now(dlg)).toBe(state('0, 0, 400', 90, '1, 1, 1'));
      await user.clear(input);
      expect(within(dlg).queryByRole('alert')).toBeNull();
    }
    // A valid field next to a bad one still changes nothing.
    await user.type(within(dlg).getByLabelText('Move x'), '100');
    await user.type(within(dlg).getByLabelText('Scale x'), '-1');
    await user.click(within(dlg).getByRole('button', { name: 'Apply' }));
    expect(now(dlg)).toBe(state('0, 0, 400', 90, '1, 1, 1'));
    expect((within(dlg).getByRole('button', { name: 'Undo' }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });

  it('a turn of 120 degrees reads as 120, not 60; nothing to apply is said; typed text stays across a pick', async () => {
    const { user, dlg } = await openTool(width);
    await user.click(node(dlg, 'Shelf'));
    await user.type(within(dlg).getByLabelText('Turn'), '120');
    await user.click(within(dlg).getByRole('button', { name: 'Apply' }));
    expect(now(dlg)).toBe(state('0, 0, 400', 120, '1, 1, 1'));
    expect(now(dlg)).not.toMatch(/60°, 0°Scale/);

    // Nothing typed, or only neutral values: a message, no undo step.
    await user.click(within(dlg).getByRole('button', { name: 'Reset all' }));
    expect(within(dlg).queryByText('Nothing to apply.')).toBeNull();
    await user.click(within(dlg).getByRole('button', { name: 'Apply' }));
    expect(within(dlg).getByText('Nothing to apply.')).toBeTruthy();
    await user.type(within(dlg).getByLabelText('Scale x'), '1');
    await user.click(within(dlg).getByRole('button', { name: 'Apply' }));
    expect(within(dlg).getByText('Nothing to apply.')).toBeTruthy();
    expect((within(dlg).getByRole('button', { name: 'Undo' }) as HTMLButtonElement).disabled).toBe(
      true,
    );

    // A tap on another mesh keeps what was typed.
    await user.type(within(dlg).getByLabelText('Move x'), '25');
    await user.click(node(dlg, 'Door'));
    expect((within(dlg).getByLabelText('Move x') as HTMLInputElement).value).toBe('25');
    expect(now(dlg)).toBe(state('500, 0, 0', 0, '1, 1, 1'));
  });

  it('Download edited .glb saves a valid file with the typed offset and leaves the stored model, the project and the file alone', async () => {
    const { user, lib } = await start(width);
    const { db } = await import('../../src/persist/db');
    const { useDesign } = await import('../../src/store/designStore');
    const { checkGltf } = await import('@furniture-builder/core/model3d');
    const rows = async () =>
      (await db.models.toArray()).map((r) => ({
        ...r,
        bytes: Array.from(new Uint8Array(r.bytes)),
        thumb: undefined,
      }));
    const before = await rows();
    const projectBefore = JSON.stringify(useDesign.getState().project);
    expect(before).toHaveLength(1);

    await user.click(within(lib).getByRole('button', { name: 'Edit meshes' }));
    const dlg = await screen.findByRole('dialog', { name: 'Edit meshes: Cabinet' });
    await within(dlg).findByRole('list', { name: 'Nodes of the model' });
    await user.click(node(dlg, 'Door'));
    await user.type(within(dlg).getByLabelText('Move x'), '100');
    await user.click(within(dlg).getByRole('button', { name: 'Apply' }));

    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((b: Blob) => {
      blobs.push(b);
      return 'blob:edited';
    });
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    expect(
      within(dlg).getByText(/may leave out parts of the model that three\.js does not load/),
    ).toBeTruthy();
    await user.click(within(dlg).getByRole('button', { name: 'Download edited .glb' }));
    await waitFor(() => expect(names).toEqual(['Cabinet-edited.glb']));
    expect(await within(dlg).findByText('Download started: Cabinet-edited.glb.')).toBeTruthy();

    const out = await readBlob(blobs[0]);
    expect(blobs[0].type).toBe('model/gltf-binary');
    expect(checkGltf('Cabinet-edited.glb', out).ok).toBe(true);
    const json = glbJson(out);
    const door = offset(json.nodes.find((n) => n.name === 'Door')!);
    expect(door[0]).toBeCloseTo(0.6, 6);
    expect(door[1]).toBeCloseTo(0, 6);
    // The untouched nodes keep their offsets.
    expect(offset(json.nodes.find((n) => n.name === 'Shelf')!)[2]).toBeCloseTo(0.4, 6);

    // Nothing was written: the stored model's row and bytes, and the open project, are as they were.
    expect(await rows()).toEqual(before);
    expect(JSON.stringify(useDesign.getState().project)).toBe(projectBefore);
  });
});

describe.each(WIDTHS)('Hide, delete and recolour at %ipx (find-it, G-633)', (width) => {
  it('Hide node, Delete node and Base colour change the list and the downloaded file; Undo brings a node back', async () => {
    const { user, dlg } = await openTool(width);
    const names = () =>
      within(within(dlg).getByRole('list', { name: 'Nodes of the model' }))
        .getAllByRole('button')
        .map((b) => b.textContent);

    await user.click(node(dlg, 'Door'));
    await user.click(within(dlg).getByRole('button', { name: 'Hide node' }));
    expect(names()).toEqual(['Cabinet', 'Door (hidden)', 'Node 3', 'Shelf']);
    expect(
      within(dlg).getByRole('button', { name: 'Show node' }).getAttribute('aria-pressed'),
    ).toBe('true');
    await user.click(within(dlg).getByRole('button', { name: 'Show node' }));
    expect(names()).toEqual(['Cabinet', 'Door', 'Node 3', 'Shelf']);
    await user.click(within(dlg).getByRole('button', { name: 'Hide node' }));

    await user.click(node(dlg, 'Shelf'));
    await user.click(within(dlg).getByRole('button', { name: 'Delete node' }));
    expect(names()).toEqual(['Cabinet', 'Door (hidden)', 'Node 3']);
    expect(within(dlg).getByText('Deleted: Shelf. Undo brings it back.')).toBeTruthy();
    expect(within(dlg).getByText('Nothing is picked yet.')).toBeTruthy();
    await user.click(within(dlg).getByRole('button', { name: 'Undo' }));
    expect(names()).toEqual(['Cabinet', 'Door (hidden)', 'Node 3', 'Shelf']);
    await user.click(within(dlg).getByRole('button', { name: 'Redo' }));
    expect(names()).toEqual(['Cabinet', 'Door (hidden)', 'Node 3']);

    // A node with no mesh has no colour to change.
    await user.click(node(dlg, 'Cabinet'));
    expect(within(dlg).queryByLabelText('Base colour')).toBeNull();
    await user.click(node(dlg, 'Node 3'));
    const colour = within(dlg).getByLabelText('Base colour') as HTMLInputElement;
    expect(colour.value).toBe('#ffffff');
    fireEvent.change(colour, { target: { value: '#ff0000' } });
    await user.click(within(dlg).getByRole('button', { name: 'Apply colour' }));
    expect((within(dlg).getByLabelText('Base colour') as HTMLInputElement).value).toBe('#ff0000');

    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((b: Blob) => {
      blobs.push(b);
      return 'blob:edited';
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await user.click(within(dlg).getByRole('button', { name: 'Download edited .glb' }));
    await waitFor(() => expect(blobs).toHaveLength(1));
    expect(within(dlg).getByText('Deleted nodes left out: 1.')).toBeTruthy();
    expect(within(dlg).getByText('Hidden nodes left out: 1.')).toBeTruthy();
    const json = glbJson(await readBlob(blobs[0]));
    const kept = json.nodes.map((n) => n.name ?? '');
    expect(kept).toContain('Cabinet');
    expect(kept).not.toContain('Door');
    expect(kept).not.toContain('Shelf');
    expect(json.nodes).toHaveLength(2);
    // The one mesh left carries the new colour (linear red is exactly 1, 0, 0).
    const meshNode = json.nodes.find((n) => n.mesh !== undefined)!;
    const mat = json.materials![json.meshes![meshNode.mesh!]!.primitives[0]!.material!]!;
    expect(mat.pbrMetallicRoughness?.baseColorFactor).toEqual([1, 0, 0, 1]);
  });
});

describe.each(WIDTHS)('Replace with panel at %ipx (find-it, G-633)', (width) => {
  it('Replace with panel swaps a mesh for a box of its own size in the downloaded file; Undo brings the shape back', async () => {
    const { user, dlg } = await openTool(width);
    await user.click(node(dlg, 'Cabinet'));
    expect(within(dlg).queryByRole('button', { name: 'Replace with panel' })).toBeNull();
    await user.click(node(dlg, 'Shelf'));
    await user.click(within(dlg).getByRole('button', { name: 'Replace with panel' }));
    const done = within(dlg).getByRole('button', { name: 'Replaced with a panel' });
    expect((done as HTMLButtonElement).disabled).toBe(true);
    await user.click(within(dlg).getByRole('button', { name: 'Undo' }));
    expect(within(dlg).getByRole('button', { name: 'Replace with panel' })).toBeTruthy();
    await user.click(within(dlg).getByRole('button', { name: 'Redo' }));

    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((b: Blob) => {
      blobs.push(b);
      return 'blob:edited';
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await user.click(within(dlg).getByRole('button', { name: 'Download edited .glb' }));
    await waitFor(() => expect(blobs).toHaveLength(1));
    const json = glbJson(await readBlob(blobs[0])) as ReturnType<typeof glbJson> & {
      accessors: { count: number; min?: number[]; max?: number[] }[];
      meshes: { primitives: { attributes: { POSITION: number } }[] }[];
    };
    const shelf = json.nodes.find((n) => n.name === 'Shelf')!;
    const door = json.nodes.find((n) => n.name === 'Door')!;
    const posOf = (m: number) =>
      json.accessors[json.meshes![m]!.primitives[0]!.attributes.POSITION!]!;
    // The panel is a box (24 corners, one per face) with the mesh's own bounds; the other meshes keep theirs (8).
    expect(posOf(shelf.mesh!).count).toBe(24);
    expect(posOf(door.mesh!).count).toBe(8);
    expect(posOf(shelf.mesh!).min).toEqual(posOf(door.mesh!).min);
    expect(posOf(shelf.mesh!).max).toEqual(posOf(door.mesh!).max);
  });
});

describe('the edit session (no WebGL needed)', () => {
  const open = async (bytes: Uint8Array) => {
    await renderApp(1280);
    Object.defineProperty(ArrayBuffer, Symbol.hasInstance, {
      configurable: true,
      value: (v: unknown) => Object.prototype.toString.call(v) === '[object ArrayBuffer]',
    });
    const { openSession } = await import('../../src/viewer/meshEditScene');
    const { parseGltf } = await import('../../src/persist/gltf');
    return openSession(bytes.slice().buffer, parseGltf);
  };

  it('Undo and Redo restore position, rotation and scale bit for bit; a no-op records nothing', async () => {
    const s = await open(modelGlb());
    const o = s.nodeById(1)!;
    const before = [o.position.toArray(), o.quaternion.toArray(), o.scale.toArray()];
    expect(s.apply(1, { move: [0, 0, 0], turnDeg: 0, scale: [1, 1, 1] }).status).toBe('same');
    expect(s.canUndo).toBe(false);
    expect(s.apply(1, { move: [7, 0, 0], turnDeg: 33, scale: [1.3, 1, 0.7] }).status).toBe(
      'applied',
    );
    const after = [o.position.toArray(), o.quaternion.toArray(), o.scale.toArray()];
    expect(after).not.toEqual(before);
    s.undo();
    expect([o.position.toArray(), o.quaternion.toArray(), o.scale.toArray()]).toEqual(before);
    s.redo();
    expect([o.position.toArray(), o.quaternion.toArray(), o.scale.toArray()]).toEqual(after);
    // A refused edit keeps the redo stack.
    s.undo();
    o.scale.set(0, 1, 1);
    expect(s.apply(1, { move: [1, 0, 0], turnDeg: 0, scale: [1, 1, 1] }).status).toBe('problem');
    expect(s.canRedo).toBe(true);
    s.dispose();
  });

  it('lists what differs: a sanitised node name', async () => {
    const s = await open(modelGlb('Left door'));
    const { bytes, lost } = await s.exportGlb();
    const json = glbJson(new Uint8Array(bytes));
    expect(json.nodes.some((n) => n.name === 'Left_door')).toBe(true);
    expect(lost).toContain('Node names changed by three.js: Left door.');
    s.dispose();
  });

  it('hide, delete and recolour are undone, redone and reset like a move (G-633)', async () => {
    const s = await open(modelGlb());
    const door = s.nodeById(1)!;
    expect(s.setHidden(1, true).status).toBe('applied');
    expect(s.setHidden(1, true).status).toBe('same');
    expect([door.visible, s.isHidden(1)]).toEqual([false, true]);
    // Deleting the parent takes its subtree; the hidden child counts as deleted.
    expect(s.remove(0).status).toBe('applied');
    expect(s.remove(0).status).toBe('same');
    expect(s.leftOut()).toEqual({ deleted: [0, 1, 2], hidden: [] });
    s.undo();
    expect(s.leftOut()).toEqual({ deleted: [], hidden: [1] });
    s.undo();
    expect([door.visible, s.isHidden(1)]).toEqual([true, false]);
    s.redo();
    expect(door.visible).toBe(false);

    expect(s.colourOf(3)).toBe('#ffffff');
    expect(s.colourOf(0)).toBeNull();
    expect(s.recolour(0, '#ff0000').status).toBe('problem');
    expect(s.recolour(3, 'red')).toEqual({
      status: 'problem',
      problem: 'A colour must be written as #rrggbb, for example #c8a27a.',
    });
    expect(s.recolour(3, '#FFFFFF').status).toBe('same');
    expect(s.recolour(3, '#ff0000').status).toBe('applied');
    expect(s.colourOf(3)).toBe('#ff0000');
    // The material shared with the other meshes keeps its colour.
    expect(s.colourOf(2)).toBe('#ffffff');
    s.undo();
    expect(s.colourOf(3)).toBe('#ffffff');
    s.redo();
    expect(s.colourOf(3)).toBe('#ff0000');

    // Replace with panel (G-633): a node with no mesh is refused; Undo, Redo and Reset swap the shape back and forth.
    expect(s.replaceWithPanel(0).status).toBe('problem');
    const shelf = s.nodeById(3) as unknown as { geometry: unknown };
    const shape = shelf.geometry;
    expect(s.replaceWithPanel(3).status).toBe('applied');
    expect(s.replaceWithPanel(3).status).toBe('same');
    expect([s.isPanel(3), s.isPanel(2), shelf.geometry === shape]).toEqual([true, false, false]);
    s.undo();
    expect([s.isPanel(3), shelf.geometry === shape]).toEqual([false, true]);
    s.redo();
    expect(s.isPanel(3)).toBe(true);

    s.reset();
    expect([s.isPanel(3), shelf.geometry === shape]).toEqual([false, true]);
    expect(s.leftOut()).toEqual({ deleted: [], hidden: [] });
    expect([door.visible, s.colourOf(3), s.canUndo, s.canRedo]).toEqual([
      true,
      '#ffffff',
      false,
      false,
    ]);
    s.dispose();
  });
});
