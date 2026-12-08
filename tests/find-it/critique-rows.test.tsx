// @vitest-environment jsdom
// Find-it for N469 (G-643, G-646), in jsdom (ADR-108), from the bare app at 390 and 1280 px: a single piece's Compose
// panel had a "See the parts" row (removed by the drawer audit 2026-12-08, D2: the Results group, the Cut List tab and
// the Checks chip reach the parts), and the Information page has a "Show ADR numbers" switch.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { composePanel, renderApp, WIDTHS } from './setup';

describe.each(WIDTHS)('critique rows at %ipx (find-it, N469)', (width) => {
  it('no "See the parts" row in Compose; "Show ADR numbers" on the Information page', async () => {
    const { user } = await renderApp(width);
    await user.click(await screen.findByRole('button', { name: 'New single piece' }));
    await user.click(
      within(await screen.findByRole('dialog')).getAllByRole('button', {
        name: /Chest of drawers/,
      })[0],
    );
    await within(composePanel()).findByRole('button', { name: /^Edit the interior/ });
    expect(within(composePanel()).queryByRole('button', { name: /See the parts/ })).toBeNull();

    await user.click(screen.getByLabelText('More'));
    await user.click(screen.getByRole('button', { name: /^Information and guides/ }));
    const page = await screen.findByRole('main', { name: 'Information and guides' });
    const sw = within(page).getByRole('checkbox', { name: 'Show ADR numbers' });
    expect((sw as HTMLInputElement).checked).toBe(false);
    await user.click(sw);
    await waitFor(() => expect((sw as HTMLInputElement).checked).toBe(true));
  });
});
