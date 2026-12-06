// @vitest-environment jsdom
// Catch-up find-it (ADR-066, user 2026-10-28 "All find it") for the light rows N75 (ADR-080), N110 (ADR-111) and
// N119 (ADR-120), in jsdom (ADR-108): from the bare app, by role and visible text, at 1280 and 390 px.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { openSheet, PHONE_WIDTH, piecesList, renderApp, WIDTHS } from './setup';

describe.each(WIDTHS)('editor catch-up at %ipx (find-it, N75, N110, N119)', (width) => {
  it('modes, info buttons, Settings, linked copies, turn, plan checkboxes, Projects row, Back to the editor', async () => {
    const phone = width === PHONE_WIDTH;
    const { user } = await renderApp(width, { old: ['canvasEditor', 'catalogFinder'] });
    const name = `Catch-up ${width}`;
    await user.click(await screen.findByRole('button', { name: 'Create a new project' }));
    const create = await screen.findByRole('dialog');
    await user.clear(within(create).getByRole('textbox'));
    await user.type(within(create).getByRole('textbox'), name);
    await user.click(within(create).getByRole('button', { name: 'Create project' }));

    // N75: the two modes and Settings in the bar.
    expect(screen.getByRole('radio', { name: 'Compose' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Cut List/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy();

    const panel = await screen.findByRole('complementary', { name: 'Compose' });
    await openSheet(user, panel);
    await user.click(within(panel).getByRole('button', { name: 'Add a piece' }));
    const dlg = await screen.findByRole('dialog');
    await user.type(within(dlg).getByRole('searchbox', { name: 'Search the items' }), 'Base');
    await user.click(
      within(dlg).getAllByRole('button', { name: /Base cabinet, doors: 1 door/ })[0],
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const placeRight = screen.queryByRole('button', { name: 'Place to the right' });
    if (placeRight) await user.click(placeRight);

    // N75: the plan's and the front view's info buttons.
    expect(await screen.findByRole('button', { name: 'About the plan' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'About the front view' })).toBeTruthy();

    // N119: Select stays in the plan row; Snap is in the row on a desktop, behind Options on a phone (ADR-144).
    // The front view and the piece list have their own Select too (ADR-159): this one is the plan's.
    const plan = screen.getByRole('figure', { name: /Room plan/ });
    expect(within(plan).getByRole('checkbox', { name: 'Select' })).toBeTruthy();
    if (phone) await user.click(within(plan).getByText('Options'));
    expect(screen.getByRole('checkbox', { name: 'Snap' })).toBeTruthy();

    // N110: a linked copy. (N119's "Turn · front faces you" buttons went with ADR-160: the toolbar turns.)
    await user.click(within(await piecesList(user, panel)).getAllByRole('button')[0]);
    const card = within(panel).getByRole('region', { name: /^Selected piece: / });
    expect(within(card).queryByText('Turn · front faces you')).toBeNull();
    await user.click(within(card).getByRole('button', { name: 'Add a linked copy' }));
    await user.click(within(await piecesList(user, panel)).getAllByRole('button')[0]);
    const card2 = within(panel).getByRole('region', { name: /^Selected piece: / });
    expect(await within(card2).findByText('Linked: 2 copies')).toBeTruthy();
    expect(within(card2).getByRole('checkbox', { name: 'Change all copies' })).toBeTruthy();
    // Esc in the plan's Options menu closes the menu only; the piece stays selected (as in a dialog, ADR-160).
    if (phone) {
      const options = within(plan).getByText('Options').closest('details')!;
      await user.click(within(plan).getByText('Options'));
      expect(options.open).toBe(true);
      await user.keyboard('{Escape}');
      expect(options.open).toBe(false);
      expect(within(panel).getByRole('region', { name: /^Selected piece: / })).toBeTruthy();
    }

    // N119: Back to the editor from the Catalog.
    await user.click(screen.getAllByRole('link', { name: /Catalog/ })[0]);
    await user.click(await screen.findByRole('button', { name: /Back to the editor/ }));
    expect(await screen.findByRole('complementary', { name: 'Compose' })).toBeTruthy();

    // N75, N119: Projects row — Settings for <name> on a desktop, the ⋯ Actions menu on a small phone.
    await user.click(screen.getAllByRole('link', { name: /Projects/ })[0]);
    // The project row appears once the autosave has written it.
    const row = await screen.findByText(name, { selector: 'strong' }, { timeout: 5000 });
    const li = within(row.closest('li')!);
    if (phone) {
      await user.click(li.getByLabelText(`Actions for ${name}`));
      expect(li.getByRole('button', { name: 'Settings' })).toBeTruthy();
    } else {
      expect(li.getByRole('button', { name: `Settings for ${name}` })).toBeTruthy();
    }
  });
});
