// @vitest-environment jsdom
// Find-it for "Import room from 3D model" (GLB as the room), in jsdom (ADR-108), at 1280 and 390 px, from the bare app
// by role and visible text: Room → Import room from 3D model → the measured size and "Use this room" → the room is
// set → Wall 1 → "Use the model's wall as background". jsdom has no WebGL, so `renderWallImage` is mocked at the
// module boundary (src/persist/gltfRoom) with a small PNG; the scan itself (checkGltf, GLTFLoader, the core) is real.
import { act, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WIDTHS, openSheet, renderApp, roomMode } from './setup';
import { cadRoomTriangles, glbFromTriangles } from './room-fixture';

const gate = vi.hoisted(() => ({
  wait: undefined as Promise<void> | undefined,
  calls: [] as number[],
  fail: undefined as number | undefined,
  scaled: undefined as number | undefined,
}));

vi.mock('../../src/persist/gltfRoom', async (orig) => ({
  ...(await orig<typeof import('../../src/persist/gltfRoom')>()),
  drawWall: async (_s: unknown, _r: unknown, wall: number) => {
    gate.calls.push(wall);
    if (gate.fail === wall)
      return { ok: false, problem: 'Nothing of the 3D model was drawn on this wall.' };
    return {
      ok: true,
      ...(gate.scaled === wall
        ? { scaledDown: { pxPerMetre: 80, askedPxPerMetre: 100, maxPx: 4096 } }
        : {}),
      file: await (async () => {
        await gate.wait;
        return new File(
          [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0])],
          `wall-${wall + 1}.png`,
          {
            type: 'image/png',
          },
        );
      })(),
    };
  },
}));

/** A box room 4000 × 3000 × 2500 mm as a GLB: 8 vertices, 12 triangles (floor, ceiling and four walls). */
function roomGlb(): File {
  const [w, d, h] = [4, 3, 2.5];
  const v = [
    [0, 0, 0],
    [w, 0, 0],
    [w, 0, d],
    [0, 0, d],
    [0, h, 0],
    [w, h, 0],
    [w, h, d],
    [0, h, d],
  ].flat();
  const q = (i: number, j: number, k: number, l: number) => [i, j, k, i, k, l];
  const idx = [
    ...q(0, 1, 2, 3),
    ...q(4, 5, 6, 7),
    ...q(0, 1, 5, 4),
    ...q(1, 2, 6, 5),
    ...q(2, 3, 7, 6),
    ...q(3, 0, 4, 7),
  ];
  const pos = new Float32Array(v);
  const ind = new Uint16Array(idx);
  const bin = new Uint8Array(pos.byteLength + ind.byteLength);
  bin.set(new Uint8Array(pos.buffer), 0);
  bin.set(new Uint8Array(ind.buffer), pos.byteLength);
  const json = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 8,
        type: 'VEC3',
        min: [0, 0, 0],
        max: [w, h, d],
      },
      { bufferView: 1, componentType: 5123, count: idx.length, type: 'SCALAR' },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: pos.byteLength },
      { buffer: 0, byteOffset: pos.byteLength, byteLength: ind.byteLength },
    ],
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
  return new File([out], 'box-room.glb', { type: 'model/gltf-binary' });
}

async function start(width: number) {
  gate.calls.length = 0;
  gate.fail = undefined;
  gate.scaled = undefined;
  gate.wait = undefined;
  const { user } = await renderApp(width);
  // Picture import without a real canvas (as tests/find-it/room-surfaces.test.tsx does).
  (globalThis as { createImageBitmap?: unknown }).createImageBitmap = async () => ({
    width: 800,
    height: 600,
    close() {},
  });
  HTMLCanvasElement.prototype.getContext = (() => ({
    drawImage() {},
    getImageData: () => ({ data: new Uint8ClampedArray([120, 130, 140, 255]) }),
  })) as never;
  HTMLCanvasElement.prototype.toBlob = function (cb: BlobCallback) {
    cb(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' }));
  };
  Object.defineProperty(ArrayBuffer, Symbol.hasInstance, {
    configurable: true,
    value: (v: unknown) => Object.prototype.toString.call(v) === '[object ArrayBuffer]',
  });

  let n = 0;
  URL.createObjectURL = (() => `blob:picture-${++n}`) as never;
  URL.revokeObjectURL = () => {};
  await user.click(await screen.findByRole('button', { name: 'Create a new project' }));
  const create = await screen.findByRole('dialog');
  await user.click(within(create).getByRole('button', { name: 'Create project' }));
  const panel = await screen.findByRole('complementary', { name: 'Compose' });
  await openSheet(user, panel);
  await roomMode(user);
  return { user, panel };
}

describe.each(WIDTHS)('room from a 3D model at %ipx (find-it)', (width) => {
  it('Import room from 3D model → measured size → Use this room → wall background from the model', async () => {
    const { user, panel } = await start(width);
    expect(within(panel).getByRole('button', { name: 'Import room from 3D model' })).toBeTruthy();
    await user.upload(within(panel).getByLabelText('3D model file for the room'), roomGlb());

    const group = await screen.findByRole('group', { name: 'Room from the 3D model' });
    expect(within(group).getByText('box-room.glb: 4000 × 3000 × 2500 mm')).toBeTruthy();
    expect(
      within(group).getByText(
        "Measured from the model's walls 1250 mm above the floor. Walls are straight lines; wall thickness is ignored.",
      ),
    ).toBeTruthy();
    expect(within(group).queryByText(/do not close/)).toBeNull();
    const { useDesign } = await import('../../src/store/designStore');
    expect(useDesign.getState().project!.room).toBeUndefined();

    await user.click(within(group).getByRole('button', { name: 'Use this room' }));
    await waitFor(() => expect(useDesign.getState().project!.room?.height).toBe(2500));
    const room = useDesign.getState().project!.room!;
    expect(room.outline).toHaveLength(4);
    expect(Math.max(...room.outline.map((p) => p[0]))).toBe(4000);
    expect(Math.max(...room.outline.map((p) => p[1]))).toBe(3000);

    // Every wall is drawn on confirm, one after another, and the notice counts them.
    expect(
      await screen.findByText(/Room made from the 3D model\. 4 of 4 wall pictures drawn\./),
    ).toBeTruthy();
    expect(gate.calls).toEqual([0, 1, 2, 3]);
    for (let w = 0; w < 4; w++)
      expect(
        useDesign.getState().project!.room!.walls?.find((x) => x.wall === w)?.image,
      ).toBeTruthy();
    // The four pictures are one step (G-632): one undo takes them all off, the room stays.
    act(() => useDesign.getState().undoProject());
    expect(useDesign.getState().project!.room?.walls ?? []).toEqual([]);
    expect(useDesign.getState().project!.room?.height).toBe(2500);
    act(() => useDesign.getState().redoProject());
    expect(useDesign.getState().project!.room!.walls).toHaveLength(4);

    // The per-wall button still redraws one wall.
    gate.calls.length = 0;
    await openSheet(user, panel);
    await user.click(
      await screen.findByRole('button', { name: "Use the model's wall as background for Wall 3" }),
    );
    await waitFor(() => expect(gate.calls).toEqual([2]));
  });

  it('a wall button is freed when the background is changed while the wall is still being drawn', async () => {
    const { user, panel } = await start(width);
    await user.upload(within(panel).getByLabelText('3D model file for the room'), roomGlb());
    const group = await screen.findByRole('group', { name: 'Room from the 3D model' });
    await user.click(within(group).getByRole('button', { name: 'Use this room' }));
    await screen.findByText(/4 of 4 wall pictures drawn/);
    await openSheet(user, panel);
    let release!: () => void;
    gate.wait = new Promise<void>((r) => (release = r));
    const name = "Use the model's wall as background for Wall 1";
    await user.click(await screen.findByRole('button', { name }));
    await waitFor(() =>
      expect((screen.getByRole('button', { name }) as HTMLButtonElement).disabled).toBe(true),
    );
    await user.selectOptions(screen.getByLabelText('Wall 1 background'), 'Colour');
    expect((screen.getByRole('button', { name }) as HTMLButtonElement).disabled).toBe(false);
    release();
    gate.wait = undefined;
  });

  it('the preview is dropped when the room is made another way', async () => {
    const { user, panel } = await start(width);
    await user.upload(within(panel).getByLabelText('3D model file for the room'), roomGlb());
    await screen.findByRole('group', { name: 'Room from the 3D model' });
    await user.click(within(panel).getByRole('button', { name: 'Add the room' }));
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: 'Room from the 3D model' })).toBeNull(),
    );
  });

  it('a project with a room can import another one, replaced only after a confirmation (G-630)', async () => {
    const { user, panel } = await start(width);
    await user.click(within(panel).getByRole('button', { name: 'Add the room' }));
    const { useDesign } = await import('../../src/store/designStore');
    const before = useDesign.getState().project!.room!;
    await user.upload(await screen.findByLabelText('3D model file for the room'), roomGlb());
    const group = await screen.findByRole('group', { name: 'Room from the 3D model' });
    await user.click(within(group).getByRole('button', { name: 'Use this room' }));
    const ask = (await screen.findByText(/Replace the room with the one/)).closest('dialog')!;
    await user.click(within(ask).getByRole('button', { name: 'Cancel' }));
    expect(useDesign.getState().project!.room).toBe(before);
    expect(gate.calls).toEqual([]);
    await user.click(within(group).getByRole('button', { name: 'Use this room' }));
    await user.click(await screen.findByRole('button', { name: 'Replace' }));
    await waitFor(() => expect(useDesign.getState().project!.room?.height).toBe(2500));
    expect(await screen.findByText(/4 of 4 wall pictures drawn/)).toBeTruthy();
  });

  it('a wall that cannot be drawn keeps its background and says why; the others still get pictures', async () => {
    const { user, panel } = await start(width);
    gate.fail = 1;
    await user.upload(within(panel).getByLabelText('3D model file for the room'), roomGlb());
    const group = await screen.findByRole('group', { name: 'Room from the 3D model' });
    await user.click(within(group).getByRole('button', { name: 'Use this room' }));
    expect(await screen.findByText(/3 of 4 wall pictures drawn/)).toBeTruthy();
    expect(gate.calls).toEqual([0, 1, 2, 3]);
    const alert = await screen.findByText(
      /Wall 2: Nothing of the 3D model was drawn on this wall\./,
    );
    expect(alert.textContent).toMatch(/Wall 2 keeps its current background\./);
    const { useDesign } = await import('../../src/store/designStore');
    const walls = useDesign.getState().project!.room!.walls ?? [];
    expect(walls.find((x) => x.wall === 1)).toBeUndefined();
    for (const w of [0, 2, 3]) expect(walls.find((x) => x.wall === w)?.image).toBeTruthy();
  });

  it('the preview names the doors and windows found, and that pictures come from shapes and colours', async () => {
    const { user, panel } = await start(width);
    await user.upload(
      within(panel).getByLabelText('3D model file for the room'),
      glbFromTriangles(cadRoomTriangles()),
    );
    const group = await screen.findByRole('group', { name: 'Room from the 3D model' });
    expect(within(group).getByText('0 doors and 1 window found in the model.')).toBeTruthy();
    expect(
      within(group).getByText(
        'Wall pictures are drawn from the shapes and colours of the model, because a 3D file carries no images.',
      ),
    ).toBeTruthy();
    await user.click(within(group).getByRole('button', { name: 'Use this room' }));
    const { useDesign } = await import('../../src/store/designStore');
    await waitFor(() => expect(useDesign.getState().project!.room?.features).toHaveLength(1));
    expect(useDesign.getState().project!.room!.features[0].kind).toBe('window');
  });

  it('the preview says where the outline came from when the walls do not close: the floor, with a warning', async () => {
    const { user, panel } = await start(width);
    // The CAD room without its west wall (the seventh quad, 18 numbers): no ring closes at any height.
    const open = cadRoomTriangles();
    open.splice(6 * 18, 18);
    await user.upload(
      within(panel).getByLabelText('3D model file for the room'),
      glbFromTriangles(open),
    );
    const group = await screen.findByRole('group', { name: 'Room from the 3D model' });
    expect(
      within(group).getByText(
        "Taken from the model's floor. Walls are straight lines; wall thickness is ignored.",
      ),
    ).toBeTruthy();
    expect(
      within(group).getByText(
        'The walls of the model do not close, so the outline was taken from its floor. Check the sizes before you use it.',
      ),
    ).toBeTruthy();
  });

  it('the preview warns when the floor and ceiling are not clear levels; a smaller wall picture is told (G-631)', async () => {
    const { user, panel } = await start(width);
    // Sixty down-facing triangles on the floor level (not a floor surface): many more vertices at 0 than at 2.5 m.
    const extra: number[] = [];
    for (let i = 0; i < 60; i++) extra.push(0.1, 0, 0.1, 0.2, 0, 0.1, 0.1, 0, 0.2);
    await user.upload(
      within(panel).getByLabelText('3D model file for the room'),
      glbFromTriangles([...cadRoomTriangles(), ...extra]),
    );
    const group = await screen.findByRole('group', { name: 'Room from the 3D model' });
    expect(
      within(group).getByText(
        'The floor and ceiling of the model are not clearly separate levels, so the height of 2500 mm may be wrong. Check it before you use the room.',
      ),
    ).toBeTruthy();
    gate.scaled = 0;
    await user.click(within(group).getByRole('button', { name: 'Use this room' }));
    expect(
      await screen.findByText(
        /Wall 1 was drawn at 80 pixels per metre instead of 100, because its picture would be longer than 4096 pixels\./,
      ),
    ).toBeTruthy();
  });

  it('the preview says when a shape looked like an opening but was not a clear rectangle', async () => {
    const { user, panel } = await start(width);
    await user.upload(
      within(panel).getByLabelText('3D model file for the room'),
      glbFromTriangles(cadRoomTriangles(1.2)),
    );
    const group = await screen.findByRole('group', { name: 'Room from the 3D model' });
    expect(within(group).getByText('0 doors and 0 windows found in the model.')).toBeTruthy();
    expect(
      within(group).getByText('1 shape looked like an opening but was not a clear rectangle.'),
    ).toBeTruthy();
  });

  it('stops quietly when the project changes during the run, names what was drawn, and drops the unused picture', async () => {
    const { user, panel } = await start(width);
    await user.upload(within(panel).getByLabelText('3D model file for the room'), roomGlb());
    const group = await screen.findByRole('group', { name: 'Room from the 3D model' });
    const { useDesign } = await import('../../src/store/designStore');
    const { db } = await import('../../src/persist/db');
    let release!: () => void;
    gate.wait = new Promise<void>((r) => (release = r));
    await user.click(within(group).getByRole('button', { name: 'Use this room' }));
    await waitFor(() => expect(gate.calls).toEqual([0]));
    // Another project is open when the first wall finishes.
    const project = useDesign.getState().project!;
    act(() => useDesign.setState({ project: { ...project, id: 'other-project' } }));
    release();
    gate.wait = undefined;
    expect(
      await screen.findByText(
        /The wall pictures were not drawn because the room changed\. None were drawn before that\./,
      ),
    ).toBeTruthy();
    expect(gate.calls).toEqual([0]);
    await waitFor(async () => expect(await db.images.count()).toBe(0));
  });
});
