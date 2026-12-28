// @vitest-environment jsdom
// Catch-up of the burst debt of 2026-12-23/24, in jsdom (ADR-108): what rows N563, N582, N586, N590, N597, N598 and
// N602 changed on screen, at 1280 and 390 px. Sizes, colours and places (CSS) are not checked here.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fr, templates } from '@furniture-builder/core/design';
import type { Project, QuarterTurn } from '@furniture-builder/core/project';
import type { Space } from '@furniture-builder/core/types';
import { withCab } from '../helpers/cabinet';
import { openCatalog, renderApp, startNewWith, step, WIDTHS } from './setup';

type User = Awaited<ReturnType<typeof renderApp>>['user'];

const design = (id: string) => templates.find((x) => x.id === id)!.create();

/** The app at `width` with one saved project of the given pieces, opened from the Projects page. */
async function openSeeded(
  width: number,
  pieces: { id: string; x?: number; z?: number; turn?: QuarterTurn; interior?: Space }[],
  extra: (p: Project) => Partial<Project> = () => ({}),
) {
  const app = await renderApp(width, {
    seed: async () => {
      const { makeItem, newProject } = await import('@furniture-builder/core/project');
      const { saveProject } = await import('../../src/persist/db');
      const p = newProject('Seeded');
      p.items = pieces.map(({ id, x = 0, z = 0, turn, interior }) => ({
        ...makeItem(p, interior ? withCab(design(id), { interior }) : design(id)),
        position: { x, y: 0, z },
        ...(turn ? { rotationY: turn } : {}),
      }));
      await saveProject({ ...p, ...extra(p) });
    },
  });
  await app.user.click(await screen.findByText('Seeded', { selector: 'strong' }));
  return app;
}

/** A results tab, behind "Cut List" where the screen shows one view at a time. */
async function resultsTab(user: User, name: RegExp) {
  const cutList = screen.queryByRole('radio', { name: /Cut List|Список деталей/ });
  if (cutList) await user.click(cutList);
  await user.click(await screen.findByRole('tab', { name }));
  return screen.getByRole('tabpanel');
}

async function newPiece(user: User, item: RegExp) {
  await user.click(await screen.findByRole('button', { name: 'New single piece' }));
  const picker = await screen.findByRole('dialog');
  await user.click(within(picker).getAllByRole('button', { name: item })[0]);
}

/** The first hole of every pin row named in the Parts rows of the sides. */
const firstHoles = (panel: HTMLElement) =>
  within(panel)
    .getAllByRole('row')
    .map((r) => r.textContent ?? '')
    .filter((text) => /(Left|Right) side/.test(text))
    .flatMap((text) =>
      [...text.matchAll(/at (\d+)[\d–, ]* mm from bottom edge/g)].map((m) => Number(m[1])),
    );

const loose: Space = { id: 'i', kind: 'shelves', count: 2, adjustable: true };
/** Two such bays with a divider between them: its two faces are the ones the drilling note names. */
const bays: Space = {
  id: 'r',
  kind: 'split',
  axis: 'x',
  sizes: [fr(), fr()],
  children: [
    { ...loose, id: 'a' },
    { ...loose, id: 'b' },
  ],
};

describe.each(WIDTHS)('burst catch-up at %ipx (find-it)', (width) => {
  it('N563 (V16): an empty project says what to add and offers no output', async () => {
    const { user } = await openSeeded(width, []);
    const panel = await resultsTab(user, /^Parts/);
    expect(within(panel).getByText('Add a piece to see its parts.')).toBeTruthy();
    for (const name of ['Print', 'Regency order', 'Client sheet'])
      expect(within(panel).queryByRole('button', { name })).toBeNull();
  });

  it('N563 (A3): a sheet with thin parts has a list that picks a part', async () => {
    const { user } = await renderApp(width);
    await newPiece(user, /Chest of drawers/);
    const panel = await resultsTab(user, /^Sheets/);
    const lists = await within(panel).findAllByRole(
      'combobox',
      { name: /^Pick a part on sheet \d+$/ },
      { timeout: 10_000 },
    );
    const list = lists[0] as HTMLSelectElement;
    const part = list.options[1];
    await user.selectOptions(list, part.value);
    expect(within(panel).getByRole('status').textContent).toContain(
      part.textContent!.split(' · ')[0],
    );
  });

  it('N563 (V19): the catalog source switch comes before the search box', async () => {
    const { user } = await renderApp(width);
    await openCatalog(user);
    const source = screen.getAllByRole('tab', { name: /Templates/ })[0];
    const search = screen.getAllByRole('searchbox')[0];
    expect(source.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('N563 (V4): in Russian one sheet is «1 лист»', async () => {
    localStorage.setItem('fb:lang', 'ru');
    const { user } = await openSeeded(width, [{ id: 'base-door' }]);
    const panel = await resultsTab(user, /Список покупок/);
    await waitFor(() => expect(panel.textContent).toMatch(/1 лист(?!ов)/), { timeout: 10_000 });
    expect(panel.textContent).not.toMatch(/(^|\D)1 листов/);
  });

  it('N582: a door 100 mm from a corner keeps the next wall free of the run', async () => {
    const { user } = await renderApp(width);
    const dlg = await startNewWith(user, /^Fill the room/, 'Fill the room');
    await user.click(within(dlg).getByRole('button', { name: 'Add door' }));
    const door = within(dlg).getByRole('group', { name: 'Door 1' });
    expect((within(door).getByLabelText("From the wall's start") as HTMLInputElement).value).toBe(
      '100',
    );
    await user.click(step(dlg, 'Fill the room steps', 'Room'));
    await user.click(within(dlg).getByRole('button', { name: 'Next' }));
    await user.click(within(dlg).getByRole('button', { name: 'Show suggestions' }));
    const use = await within(dlg).findAllByRole('button', { name: 'Use this mix' });
    await user.click(use[0]);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Fill the room' })).toBeNull());

    const { useDesign } = await import('../../src/store/designStore');
    const { buildProjectModel } = await import('@furniture-builder/core/project');
    const { wallBox } = await import('@furniture-builder/core/room');
    const p = useDesign.getState().project!;
    const f = p.room!.features[0];
    // As deep as the door is wide: its swing, which reaches the neighbouring wall.
    const swing = wallBox(p.room!, f.wall!, f.from, f.width, f.width, 0, 1);
    const pieces = buildProjectModel(p).pieces;
    expect(pieces.length).toBeGreaterThan(0);
    for (const pc of pieces.filter((x) => x.item.placement?.kind !== 'wall')) {
      const b = pc.bounds;
      const apart =
        b.x + b.w <= swing.x ||
        swing.x + swing.w <= b.x ||
        b.z + b.d <= swing.z ||
        swing.z + swing.d <= b.z;
      expect(apart, pc.item.design.name).toBe(true);
    }
  });

  it('N586: project Settings › Rules shows the reworded Russian rules', async () => {
    localStorage.setItem('fb:lang', 'ru');
    const { user } = await openSeeded(width, [{ id: 'base-door' }]);
    await user.click(await screen.findByRole('button', { name: 'Настройки' }));
    const settings = await screen.findByRole('dialog', { name: /^Настройки/ });
    expect(within(settings).getByText('Боковины к боковинам')).toBeTruthy();
    expect(within(settings).getByText('Спиной к стене')).toBeTruthy();
  });

  it('N590: two doors in an L corner whose swings meet are warned about under Checks', async () => {
    const { user } = await openSeeded(width, [
      { id: 'base-door', x: 600 },
      { id: 'base-door', z: 600, turn: 90 },
    ]);
    await resultsTab(user, /^Checks/);
    expect((await screen.findAllByText(/open into the same space\./)).length).toBeGreaterThan(0);
  });

  it('N597: both sides of a cabinet are drilled at the same height', async () => {
    const { user } = await openSeeded(width, [{ id: 'base-door', interior: loose }]);
    const panel = await resultsTab(user, /^Parts/);
    const holes = firstHoles(panel);
    expect(holes.length).toBeGreaterThan(0);
    expect(new Set(holes).size).toBe(1);
  });

  it('N602: a divider drilled on both faces names them as seen from the front', async () => {
    const { user } = await openSeeded(width, [{ id: 'base-door', interior: bays }]);
    const panel = await resultsTab(user, /^Parts/);
    expect(panel.textContent).toContain('left face (seen from the front):');
    expect(panel.textContent).toContain('right face (seen from the front):');
  });

  it('N598: shared sides on a common bottom keep two hole grids, 16 mm apart', async () => {
    const { user } = await openSeeded(
      width,
      [
        { id: 'base-door', interior: loose },
        { id: 'base-door', x: 600, interior: loose },
      ],
      (p) => ({
        sharedSides: [{ id: 's', itemIds: p.items.map((i) => i.id) }],
        common: [{ id: 'c', kind: 'bottom', itemIds: p.items.map((i) => i.id) }],
      }),
    );
    const panel = await resultsTab(user, /^Parts/);
    const grids = [...new Set(firstHoles(panel))].sort((a, b) => a - b);
    expect(grids).toHaveLength(2);
    expect(grids[1] - grids[0]).toBe(16);
  });

  it('N602: a part that fits no sheet marks the sheet count "(incomplete)"', async () => {
    const { user } = await renderApp(width);
    await newPiece(user, /Sideboard/);
    await user.click(await screen.findByRole('button', { name: 'Settings' }));
    const settings = await screen.findByRole('dialog');
    await user.click(within(settings).getByRole('button', { name: /Boards/ }));
    const count = within(settings).getAllByLabelText('Sheet length').length;
    for (let i = 0; i < count; i++)
      for (const name of ['Sheet length', 'Sheet width']) {
        const field = within(settings).getAllByLabelText(name)[i];
        await user.clear(field);
        await user.type(field, '300');
        await user.tab();
      }
    await user.click(within(settings).getAllByRole('button', { name: /^(Done|Close)$/ })[0]);
    const panel = await resultsTab(user, /^Sheets/);
    expect(
      (await within(panel).findAllByText(/\(incomplete\)/, {}, { timeout: 10_000 })).length,
    ).toBeGreaterThan(0);
  });

  it('N605: Information links the third-party licences', async () => {
    const { user } = await renderApp(width);
    await user.click(screen.getByLabelText('More'));
    await user.click(screen.getByRole('button', { name: /^Information and guides/ }));
    const info = await screen.findByRole('main', { name: 'Information and guides' });
    const link = within(info).getByRole('link', { name: 'Third-party licences' });
    expect(link.getAttribute('href')).toMatch(/third-party-licences\.txt$/);
  });
});
