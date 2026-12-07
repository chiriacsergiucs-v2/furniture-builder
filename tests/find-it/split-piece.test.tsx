// @vitest-environment jsdom
// Find-it for splitting a piece (N494, G-687), in jsdom (ADR-108): bare app → new project → a sideboard (three bays,
// two dividers) → its card → More: clearance, merge → "Split at divider 2: 2 left, 1 right" → confirm → two pieces.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { openSheet, renderApp, WIDTHS } from './setup';

describe.each(WIDTHS)('split a piece at %ipx (find-it, N494)', (width) => {
  it('a sideboard with two dividers splits into two pieces', async () => {
    const { user } = await renderApp(width);
    await user.click(await screen.findByRole('button', { name: 'Create a new project' }));
    const create = await screen.findByRole('dialog');
    await user.type(within(create).getByRole('textbox'), 'Split test');
    await user.click(within(create).getByRole('button', { name: 'Create project' }));

    const panel = await screen.findByRole('complementary', { name: 'Compose' });
    await openSheet(user, panel);
    await user.click(within(panel).getByRole('button', { name: 'Add a piece' }));
    const dlg = await screen.findByRole('dialog');
    await user.type(within(dlg).getByRole('searchbox', { name: 'Search the items' }), 'Sideboard');
    await user.click(within(dlg).getAllByRole('button', { name: /^Sideboard/ })[0]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    const card = await within(panel).findByRole('region', { name: /^Selected piece: / });
    await user.click(within(card).getByText('More: clearance, merge', { selector: 'summary' }));
    expect(within(card).getByRole('heading', { name: 'Split' })).toBeTruthy();
    expect(
      within(card).getByRole('button', { name: 'Split at divider 1: 1 left, 2 right' }),
    ).toBeTruthy();
    await user.click(
      within(card).getByRole('button', { name: 'Split at divider 2: 2 left, 1 right' }),
    );
    const confirm = await screen.findByRole('dialog');
    await user.click(within(confirm).getByRole('button', { name: 'Split' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    const nav = await within(panel).findByRole('navigation', { name: 'Pieces' });
    expect(within(nav).getByRole('button', { name: 'All pieces (2)' })).toBeTruthy();
  });
});
