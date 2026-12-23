// @vitest-environment jsdom
// Behaviour fixed after the 2026-12-23 design reviews: the browser title names the place (A12), and closing
// Appearance returns focus to More (A6).
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { openCatalog, openMore, renderApp, WIDTHS } from './setup';

describe.each(WIDTHS)('design review fixes at %ipx', (width) => {
  it('names the place in the title and keeps focus where the user is', async () => {
    const { user } = await renderApp(width);
    await openCatalog(user);
    await waitFor(() => expect(document.title).toBe('Catalog · Furniture Builder'));

    await openMore(user);
    await user.click(screen.getByRole('button', { name: /^Appearance/ }));
    const dlg = await screen.findByRole('dialog', { name: /Appearance/ });
    await user.click(within(dlg).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(document.activeElement?.closest('details.menu')).toBeTruthy());
  });
});
