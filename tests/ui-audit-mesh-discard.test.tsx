// @vitest-environment jsdom
// UI audit: the mesh editor asks before dropping changes that were not downloaded, and only then.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { openSheet, renderApp, WIDTHS } from './find-it/setup';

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

async function openTool(width: number) {
  const { user } = await renderApp(width);
  Object.defineProperty(ArrayBuffer, Symbol.hasInstance, {
    configurable: true,
    value: (v: unknown) => Object.prototype.toString.call(v) === '[object ArrayBuffer]',
  });
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  await user.click(await screen.findByRole('button', { name: 'Create a new project' }));
  const create = await screen.findByRole('dialog');
  await user.click(within(create).getByRole('button', { name: 'Create project' }));
  const panel = await screen.findByRole('complementary', { name: 'Compose' });
  const { saveModel } = await import('../src/persist/db');
  await saveModel({
    id: 'mdl-cabinet',
    name: 'Cabinet',
    format: 'glb',
    bytes: modelGlb().slice().buffer,
    size: { w: 700, h: 500, d: 600 },
    triangles: 36,
    createdAt: '2026-11-29T10:00:00.000Z',
  });
  await openSheet(user, panel);
  await user.click(within(panel).getByRole('button', { name: 'Add a piece' }));
  const lib = await screen.findByRole('dialog', { name: 'Add a piece' });
  await user.click(await within(lib).findByRole('button', { name: 'Edit meshes' }));
  const dlg = await screen.findByRole('dialog', { name: 'Edit meshes: Cabinet' });
  const list = await within(dlg).findByRole('list', { name: 'Nodes of the model' });
  await user.click(within(list).getByRole('button', { name: 'Door' }));
  return { user, dlg };
}

const footerClose = (dlg: HTMLElement) => within(dlg).getAllByRole('button', { name: 'Close' })[1];
const gone = () =>
  waitFor(() => expect(screen.queryByRole('dialog', { name: /Edit meshes/ })).toBeNull());
const unloadAsks = () => {
  const e = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(e);
  return e.defaultPrevented;
};

describe.each(WIDTHS)('mesh edit discard at %ipx (UI audit)', (width) => {
  it('a typed or applied change asks; Cancel keeps the editor; Discard closes it', async () => {
    const { user, dlg } = await openTool(width);
    expect(unloadAsks()).toBe(false);
    await user.type(within(dlg).getByLabelText('Move x'), '100');
    expect(unloadAsks()).toBe(true);
    await user.click(within(dlg).getByRole('button', { name: 'Apply' }));
    await user.click(footerClose(dlg));
    const ask = await screen.findByRole('dialog', { name: 'Confirm' });
    expect(within(ask).getByText('Discard the changes to this model?')).toBeTruthy();
    await user.click(within(ask).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('dialog', { name: 'Edit meshes: Cabinet' })).toBeTruthy();
    await user.click(footerClose(dlg));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Confirm' })).getByRole('button', {
        name: 'Discard',
      }),
    );
    await gone();
    expect(unloadAsks()).toBe(false);
  });

  it('after a download, or after undoing everything, it closes without asking', async () => {
    const { user, dlg } = await openTool(width);
    await user.type(within(dlg).getByLabelText('Move x'), '100');
    await user.click(within(dlg).getByRole('button', { name: 'Apply' }));
    await user.click(within(dlg).getByRole('button', { name: 'Undo' }));
    expect(unloadAsks()).toBe(false);
    await user.click(within(dlg).getByRole('button', { name: 'Redo' }));
    await user.click(within(dlg).getByRole('button', { name: /^Download/ }));
    await within(dlg).findByText(/^Download started/);
    await waitFor(() => expect(unloadAsks()).toBe(false));
    await user.click(footerClose(dlg));
    await gone();
  });
});
