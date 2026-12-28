// @vitest-environment jsdom
// Catch-up of the find-it debt of N650, in jsdom (ADR-108), at 1280 and 390 px: the swing warning of angled pieces and
// the room import of a model with instanced meshes.
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BoxGeometry, Group, InstancedMesh, Matrix4, MeshBasicMaterial } from 'three';
import { templates } from '@furniture-builder/core/design';
import { openSheet, renderApp, roomMode, WIDTHS } from './setup';

const scene = vi.hoisted(() => ({ current: undefined as unknown }));
vi.mock('../../src/persist/gltf', () => ({ parseGltf: async () => scene.current }));
vi.mock('@furniture-builder/core/model3d', async (orig) => ({
  ...(await orig<typeof import('@furniture-builder/core/model3d')>()),
  checkGltf: () => ({ ok: true }),
}));

/** Two door cabinets facing each other across a narrow gap, both turned 10° by a typed angle. */
async function openFacing(width: number, gap: number) {
  const app = await renderApp(width, {
    seed: async () => {
      const { makeItem, newProject } = await import('@furniture-builder/core/project');
      const { saveProject } = await import('../../src/persist/db');
      const p = newProject('Seeded');
      const door = () => templates.find((x) => x.id === 'base-door')!.create();
      p.items = [
        { ...makeItem(p, door()), position: { x: 0, y: 0, z: 0 }, angle: 10 },
        {
          ...makeItem(p, door()),
          position: { x: 0, y: 0, z: gap },
          rotationY: 180,
          angle: 10,
        },
      ];
      await saveProject(p);
    },
  });
  await app.user.click(await screen.findByText('Seeded', { selector: 'strong' }));
  return app;
}

/** The Checks results tab, behind "Cut List" where the screen shows one view at a time. */
async function checks(user: Awaited<ReturnType<typeof renderApp>>['user']) {
  const cutList = screen.queryByRole('radio', { name: 'Cut List' });
  if (cutList) await user.click(cutList);
  await user.click(await screen.findByRole('tab', { name: /^Checks/ }));
  return screen.getByRole('tabpanel');
}

describe.each(WIDTHS)('N650 at %ipx (find-it)', (width) => {
  it('warns that the doors of two angled pieces open into the same space', async () => {
    const { user } = await openFacing(width, 1400);
    const panel = await checks(user);
    expect((await within(panel).findAllByText(/open into the same space/)).length).toBe(1);
  });

  it('does not warn when they stand far apart', async () => {
    const { user } = await openFacing(width, 3000);
    const panel = await checks(user);
    expect(within(panel).queryByText(/open into the same space/)).toBeNull();
  });

  it('measures a room from a model whose walls are instanced', async () => {
    const { user } = await renderApp(width);
    const root = new Group();
    const box = new InstancedMesh(new BoxGeometry(4, 2.5, 3), new MeshBasicMaterial(), 1);
    box.setMatrixAt(0, new Matrix4().makeTranslation(2, 1.25, 1.5));
    root.add(box);
    scene.current = root;
    await user.click(await screen.findByRole('button', { name: 'Create a new project' }));
    const create = await screen.findByRole('dialog');
    await user.click(within(create).getByRole('button', { name: 'Create project' }));
    const panel = await screen.findByRole('complementary', { name: 'Compose' });
    await openSheet(user, panel);
    await roomMode(user);
    await user.upload(
      within(panel).getByLabelText('3D model file for the room'),
      new File([new Uint8Array(8)], 'room.glb', { type: 'model/gltf-binary' }),
    );
    const group = await screen.findByRole('group', { name: 'Room from the 3D model' });
    expect(within(group).getByText(/room\.glb: 4000 × 3000 × 2500 mm/)).toBeTruthy();
  });
});
