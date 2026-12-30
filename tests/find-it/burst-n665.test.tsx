// @vitest-environment jsdom
// Catch-up of the find-it debt of N665–N672 (ADR-327 to ADR-332), in jsdom (ADR-108), at 1280 and 390 px: a back cut
// larger than the carcass, a unit anchored to a wall cover, a common top's own edge band, a handle depth, drawers held
// by a bed frame. Not covered: the turn ring (ADR-332). The 3D view, its Move switch and the ring are the WebGL viewer,
// which jsdom stands in with an empty box (tests/gap-batch.test.ts covers which pieces get a ring).
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  addPiece,
  composePanel,
  openSheet,
  printedSheet,
  projectWithTwoPieces,
  renderApp,
  retype,
  selectRows,
  WIDTHS,
} from './setup';

type User = Awaited<ReturnType<typeof renderApp>>['user'];

/** New single piece › the first item named `name`. */
async function singlePiece(user: User, name: RegExp) {
  await user.click(await screen.findByRole('button', { name: 'New single piece' }));
  const picker = await screen.findByRole('dialog');
  await user.click(within(picker).getAllByRole('button', { name })[0]);
}

async function settings(user: User) {
  await user.click(await screen.findByRole('button', { name: 'Settings' }));
  return screen.findByRole('dialog', { name: /^Settings/ });
}

async function done(user: User, dlg: HTMLElement) {
  await user.click(within(dlg).getByRole('button', { name: 'Done' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Settings/ })).toBeNull());
}

/** A results tab, behind "Cut List" where the screen shows one view at a time. */
async function results(user: User, name: RegExp) {
  const cutList = screen.queryByRole('radio', { name: 'Cut List' });
  if (cutList) await user.click(cutList);
  const tab = await screen.findByRole('tab', { name });
  // Phones: a tap on the open tab folds the results away (ADR-091).
  if (tab.getAttribute('aria-selected') !== 'true' || !screen.queryByRole('tabpanel'))
    await user.click(tab);
  return screen.findByRole('tabpanel');
}

/** Back to the Compose view, where the screen shows one view at a time. */
async function compose(user: User) {
  const radio = screen.queryByRole('radio', { name: 'Compose' });
  if (radio && radio.getAttribute('aria-checked') !== 'true') await user.click(radio);
}

/** The cells of every parts row whose Part column matches `part`. */
function rows(panel: HTMLElement, part: RegExp) {
  return within(panel)
    .getAllByRole('row')
    .map((r) =>
      within(r)
        .queryAllByRole('cell')
        .map((c) => c.textContent ?? ''),
    )
    .filter((cells) => cells.some((c) => part.test(c)));
}

/** Length and width of the back in the parts list. */
async function backSize(user: User) {
  const panel = await results(user, /^Parts/);
  const [cells] = rows(panel, /Back/);
  return [Number(cells[1]), Number(cells[2])];
}

describe.each(WIDTHS)('N665–N672 at %ipx (find-it)', (width) => {
  it('Back cut larger by 2 lists a cabinet back 2 mm larger each way', async () => {
    const { user } = await renderApp(width);
    await singlePiece(user, /Base cabinet, doors: 1 door/);
    const before = await backSize(user);
    await compose(user);
    const dlg = await settings(user);
    await retype(user, dlg, 'Back cut larger by', '2');
    await user.tab();
    await done(user, dlg);
    const after = before.map((v) => v + 2);
    expect(await backSize(user)).toEqual(after);
    // The printed sheet lists the same size.
    window.print = vi.fn();
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: { load: () => Promise.resolve([]), ready: Promise.resolve() },
    });
    await user.click(screen.getByRole('button', { name: 'Print' }));
    const sheet = await printedSheet();
    const printed = within(sheet)
      .getAllByRole('row', { hidden: true })
      .map((r) => r.textContent ?? '');
    expect(
      printed.some((r) => after.every((v) => r.includes(String(v))) && /Back|Spate/i.test(r)),
    ).toBe(true);
  });

  it('Back cut larger by 2 lists the applied backs of a corner unit 2 mm larger each way', async () => {
    const { user } = await renderApp(width);
    await singlePiece(user, /Blind corner/);
    const sizes = async () => {
      const panel = await results(user, /^Parts/);
      return rows(panel, /Back/)
        .map((c) => [Number(c[1]), Number(c[2])])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    };
    const before = await sizes();
    expect(before.length).toBeGreaterThan(0);
    await compose(user);
    const dlg = await settings(user);
    await retype(user, dlg, 'Back cut larger by', '2');
    await user.tab();
    await done(user, dlg);
    expect(await sizes()).toEqual(before.map(([l, w]) => [l + 2, w + 2]));
  });

  it('Stands on › Anchored to a wall cover lists one fixing line and no rail or brackets', async () => {
    const { user } = await renderApp(width);
    await singlePiece(user, /Base cabinet, doors: 1 door/);
    const dlg = await settings(user);
    const stands = within(dlg).getByRole('radiogroup', { name: 'Stands on' });
    await user.click(within(stands).getByRole('radio', { name: 'Anchored to a wall cover' }));
    expect(within(dlg).getByLabelText('Underside above the floor')).toBeTruthy();
    expect(within(dlg).queryByLabelText('Plinth height')).toBeNull();
    await done(user, dlg);
    const hardware = await results(user, /^Hardware/);
    expect(rows(hardware, /^Fixing through the wall cover/)).toHaveLength(1);
    expect(within(hardware).queryByText(/Wall rail|hanging bracket/i)).toBeNull();
  });

  it('the new-piece wizard offers Anchored to a wall cover under Base', async () => {
    const { user } = await renderApp(width, { old: ['catalogFinder'] });
    await user.click(await screen.findByRole('link', { name: /Catalog/ }));
    await user.click(await screen.findByRole('button', { name: 'New piece' }));
    const wiz = await screen.findByRole('dialog', { name: 'New piece' });
    await user.click(within(wiz).getByRole('button', { name: 'Use Cabinet (closed box)' }));
    const base = within(wiz).getByRole('region', { name: 'Base' });
    const anchored = within(base).getByRole('radio', { name: 'Anchored to a wall cover' });
    await user.click(anchored);
    expect(anchored.getAttribute('aria-checked')).toBe('true');
    expect(within(base).getByRole('textbox', { name: /^Underside above the floor/ })).toBeTruthy();
    expect(within(base).queryByRole('textbox', { name: /^Plinth height/ })).toBeNull();
  });

  it('a common top takes its own edge band under Material › Part, and gives it back', async () => {
    const { user } = await renderApp(width);
    await projectWithTwoPieces(user);
    await openSheet(user);
    await selectRows(user, [0, 1]);
    const card = within(composePanel()).getByRole('region', { name: /^2 pieces selected/ });
    await user.click(within(card).getByRole('checkbox', { name: 'Common top' }));

    const material = async () => {
      await compose(user);
      await user.click(screen.getByRole('button', { name: 'Material' }));
      const md = await screen.findByRole('dialog', { name: 'Material' });
      await user.click(within(md).getByRole('radio', { name: /^Part/ }));
      const part = within(md).getByRole('combobox', { name: 'Part' });
      const option = within(part).getByRole('option', { name: /^Common top/ });
      await user.selectOptions(part, option);
      return md;
    };
    const close = async (md: HTMLElement) => {
      await user.click(within(md).getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Material' })).toBeNull());
    };

    let md = await material();
    const reset = () => within(md).queryByRole('button', { name: "Use the board's band again" });
    expect(reset()).toBeNull();
    await user.selectOptions(
      within(md).getByRole('combobox', { name: 'Edge band' }),
      'Your own band…',
    );
    await retype(user, md, 'Band thickness (mm)', '2');
    await user.click(within(md).getByRole('button', { name: 'Apply material' }));
    expect(await within(md).findByText('Common top: edge band set.')).toBeTruthy();
    expect(reset()).toBeTruthy();
    await close(md);
    let parts = await results(user, /^Parts/);
    expect(within(parts).getAllByText(/ABS 2 × 22 mm/).length).toBeGreaterThan(0);
    // The printed sheet names the band too, on the common top's row only.
    window.print = vi.fn();
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: { load: () => Promise.resolve([]), ready: Promise.resolve() },
    });
    await user.click(screen.getByRole('button', { name: 'Print' }));
    const printed = within(await printedSheet())
      .getAllByRole('row', { hidden: true })
      .map((r) => r.textContent ?? '')
      .filter((r) => /\(cant ABS 2 × 22 mm\)/.test(r));
    expect(printed).toHaveLength(1);

    md = await material();
    await user.click(reset()!);
    expect(reset()).toBeNull();
    await close(md);
    parts = await results(user, /^Parts/);
    expect(within(parts).queryByText(/ABS 2 × 22 mm/)).toBeNull();
  });

  it('the doors’ handles take a Handle depth', async () => {
    const { user } = await renderApp(width);
    await singlePiece(user, /Base cabinet, doors: 1 door/);
    const dlg = await settings(user);
    await user.click(within(dlg).getByRole('button', { name: 'Edit the interior' }));
    const handles = screen.getByRole('radiogroup', { name: /^Handles on the/ });
    await user.click(within(handles).getByRole('radio', { name: 'Bar' }));
    const depth = () => screen.getByLabelText('Handle depth') as HTMLInputElement;
    expect(depth().value).toBe('0');
    await user.clear(depth());
    await user.type(depth(), '35');
    await user.tab();
    expect(depth().value).toBe('35');
    expect(screen.getByText('How far the handle stands out. 0 = not set.')).toBeTruthy();
  });

  it('2 drawers under can be added from the piece list and its drawer parts are listed', async () => {
    const { user } = await renderApp(width);
    await user.click(await screen.findByRole('button', { name: 'Create a new project' }));
    const create = await screen.findByRole('dialog');
    await user.click(within(create).getByRole('button', { name: 'Create project' }));
    await screen.findByRole('complementary', { name: 'Compose' });
    await openSheet(user);
    await addPiece(user, /2 drawers under/, '2 drawers under');
    const parts = await results(user, /^Parts/);
    const quantity = (part: RegExp) =>
      rows(parts, part).reduce((n, cells) => n + Number(cells[0]), 0);
    expect(quantity(/Bed with drawers: Drawer front/)).toBe(2);
    expect(quantity(/Bed with drawers: Drawer bottom/)).toBe(2);
    expect(quantity(/Bed with drawers: Drawer side/)).toBe(4);
  });
});
