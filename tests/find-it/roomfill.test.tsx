// @vitest-environment jsdom
// Find-it for Fill the room (ADR-173, N176), in jsdom (ADR-108): More → New… → Fill the room → Room (rectangle)
// → Walls → Show suggestions → cards → Use this mix → the project opens with its room and pieces; in that project
// the ⋯ menu offers "Fill the room…", whose mixes are checked against the project's pieces (ADR-248). ADR-177 (N180): the mix's piece list shows
// the wall corner (Wall blind corner) above the corner cabinet.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { openSheet, renderApp, step, WIDTHS } from './setup';

describe.each(WIDTHS)('fill the room at %ipx (find-it, ADR-173)', (width) => {
  it.each(['U', 'Alcove'])(
    'a %s room starts with a cut offset that passes (G-462)',
    async (shape) => {
      const { user } = await renderApp(width);
      await user.click(screen.getByLabelText('More'));
      await user.click(await screen.findByRole('button', { name: /New…/ }));
      const start = await screen.findByRole('dialog', { name: 'Start something new' });
      await user.click(within(start).getByRole('button', { name: /^Fill the room/ }));
      const dlg = await screen.findByRole('dialog', { name: 'Fill the room' });
      await user.click(within(dlg).getByRole('radio', { name: new RegExp(`^${shape}`) }));
      expect((within(dlg).getByLabelText('Cut offset') as HTMLInputElement).value).toBe('1000');
      await user.click(within(dlg).getByRole('button', { name: 'Next' }));
      expect(within(dlg).getByRole('group', { name: 'Walls to fill' })).toBeTruthy();
    },
  );

  it('Room type → Bedroom fills the walls with wardrobes; the kitchen choices are not asked (G-446)', async () => {
    const { user } = await renderApp(width);
    await user.click(screen.getByLabelText('More'));
    await user.click(await screen.findByRole('button', { name: /New…/ }));
    const start = await screen.findByRole('dialog', { name: 'Start something new' });
    await user.click(within(start).getByRole('button', { name: /^Fill the room/ }));
    const dlg = await screen.findByRole('dialog', { name: 'Fill the room' });
    const type = within(dlg).getByRole('radiogroup', { name: 'Room type' });
    expect(within(type).getByRole('radio', { name: 'Kitchen' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    await user.click(within(type).getByRole('radio', { name: 'Bedroom' }));
    await user.click(within(dlg).getByRole('button', { name: 'Next' }));
    expect((within(dlg).getByLabelText('Depth') as HTMLInputElement).value).toBe('600');
    expect(within(dlg).queryByLabelText('Tall cabinet depth')).toBeNull();
    const walls = within(dlg).getByRole('group', { name: 'Walls to fill' });
    for (const name of [/^Wall 2,/, /^Wall 3,/, /^Wall 4,/])
      await user.click(within(walls).getByRole('checkbox', { name }));
    await user.click(within(dlg).getByRole('button', { name: 'Show suggestions' }));
    expect((await within(dlg).findAllByText(/^Wall 1: \d wardrobes$/)).length).toBeGreaterThan(0);
    await user.click(within(dlg).getAllByRole('button', { name: 'Refine' })[0]);
    expect(within(dlg).getByLabelText('Tall cabinet height')).toBeTruthy();
    expect(within(dlg).queryByRole('radiogroup', { name: 'Corner cabinet' })).toBeNull();
    expect(within(dlg).queryByRole('checkbox', { name: 'Add an island' })).toBeNull();
    await user.click(within(dlg).getByRole('button', { name: 'Suggest again' }));
    await user.click((await within(dlg).findAllByRole('button', { name: 'Use this mix' }))[0]);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Fill the room' })).toBeNull());
    const { useDesign } = await import('../../src/store/designStore');
    const items = useDesign.getState().project!.items;
    expect(items.length).toBeGreaterThan(1);
    expect(items.every((i) => /^Wardrobe \d+$/.test(i.design.name))).toBe(true);
  });

  it('New… → Fill the room → suggestions → Use this mix → a project with a room; ⋯ → Fill the room… adds a mix', async () => {
    const { user } = await renderApp(width);
    await user.click(screen.getByLabelText('More'));
    await user.click(await screen.findByRole('button', { name: /New…/ }));
    const start = await screen.findByRole('dialog', { name: 'Start something new' });
    await user.click(within(start).getByRole('button', { name: /^Fill the room/ }));
    const dlg = await screen.findByRole('dialog', { name: 'Fill the room' });
    expect(within(dlg).getByRole('heading', { name: 'Room' })).toBeTruthy();
    await user.click(within(dlg).getByRole('button', { name: 'Next' }));
    const walls = within(dlg).getByRole('group', { name: 'Walls to fill' });
    expect(within(walls).getAllByRole('checkbox')).toHaveLength(4);
    // Two walls only: the back wall and the right wall.
    await user.click(within(walls).getByRole('checkbox', { name: /^Wall 3,/ }));
    await user.click(within(walls).getByRole('checkbox', { name: /^Wall 4,/ }));
    await user.click(within(dlg).getByRole('button', { name: 'Show suggestions' }));
    const cards = await within(dlg).findAllByRole('button', { name: 'Use this mix' });
    expect(cards.length).toBeGreaterThan(0);
    expect(within(dlg).getAllByText(/corner cabinet/).length).toBeGreaterThan(0);
    await user.click(cards[0]);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Fill the room' })).toBeNull());

    // The project is open with its room and pieces.
    const panel = await screen.findByRole('complementary', { name: 'Compose' });
    await openSheet(user, panel);
    const all = within(panel).queryByRole('button', { name: /^All pieces \(\d+\)$/ });
    if (all) await user.click(all);
    const pieces = within(within(panel).getByRole('list', { name: 'Pieces' }));
    const before = pieces.getAllByRole('button').length;
    expect(before).toBeGreaterThan(2);
    // ADR-177: the corner of the two walls gets a wall corner above its corner cabinet (blind by default).
    expect(pieces.getAllByRole('button', { name: /Wall blind corner/ }).length).toBeGreaterThan(0);
    expect(screen.getByRole('figure', { name: /Room plan, seen from above/ })).toBeTruthy();

    // In the project: ⋯ → Fill the room… → Walls (the project's room) → suggestions → Add this mix.
    await user.click(screen.getByLabelText('More'));
    await user.click(await screen.findByRole('button', { name: /^Fill the room…/ }));
    const again = await screen.findByRole('dialog', { name: 'Fill the room' });
    expect(within(again).getByText(/This project’s room/)).toBeTruthy();
    const walls2 = within(again).getByRole('group', { name: 'Walls to fill' });
    for (const name of [/^Wall 1,/, /^Wall 2,/, /^Wall 4,/])
      await user.click(within(walls2).getByRole('checkbox', { name }));
    await user.click(within(again).getByRole('button', { name: 'Show suggestions' }));
    // Wall 3 meets the filled wall 2 at their corner: every mix would overlap a piece already there, so none is offered
    // and the dialog says why (ADR-248; Add this mix is checked against the open project).
    expect(
      await within(again).findByText(/No mix fits beside the pieces already in this project/),
    ).toBeTruthy();
    expect(within(again).queryAllByRole('button', { name: 'Add this mix' })).toHaveLength(0);
    const all2 = within(panel).queryByRole('button', { name: /^All pieces \(\d+\)$/ });
    if (all2) await user.click(all2);
    expect(
      within(within(panel).getByRole('list', { name: 'Pieces' })).getAllByRole('button').length,
    ).toBe(before);
  });
});

describe.each(WIDTHS)('fill the room, island then another shape, at %ipx (G-738)', (width) => {
  it('the island tick stays, with its walkway, for an L-shaped room', async () => {
    const { user } = await renderApp(width);
    await user.click(screen.getByLabelText('More'));
    await user.click(await screen.findByRole('button', { name: /New…/ }));
    const start = await screen.findByRole('dialog', { name: 'Start something new' });
    await user.click(within(start).getByRole('button', { name: /^Fill the room/ }));
    const dlg = await screen.findByRole('dialog', { name: 'Fill the room' });
    await user.click(within(dlg).getByRole('button', { name: 'Next' }));
    await user.click(within(dlg).getByRole('button', { name: 'Show suggestions' }));
    await user.click(within(dlg).getAllByRole('button', { name: 'Refine' })[0]);
    const island = () =>
      within(dlg).getByRole('checkbox', { name: 'Add an island' }) as HTMLInputElement;
    await user.click(island());
    await user.click(step(dlg, 'Fill the room steps', 'Room'));
    await user.click(within(dlg).getByRole('radio', { name: 'L' }));
    // A larger room than the default: runs on all six walls still leave the walkway round an island.
    for (const [label, mm] of [
      [/^Width/, '6000'],
      [/^Depth/, '5000'],
    ] as const) {
      await user.clear(within(dlg).getByRole('textbox', { name: label }));
      await user.type(within(dlg).getByRole('textbox', { name: label }), mm);
    }
    await user.click(step(dlg, 'Fill the room steps', 'Refine'));
    expect(island().checked).toBe(true);
    expect(island().disabled).toBe(false);
    await user.type(within(dlg).getByLabelText('Walkway width'), '900');
    await user.click(within(dlg).getByRole('button', { name: 'Suggest again' }));
    // Suggestions show with an island: no island error kept the user on Refine.
    expect((await within(dlg).findAllByText(/^Island: /)).length).toBeGreaterThan(0);
  });
});
