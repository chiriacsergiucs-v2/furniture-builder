// @vitest-environment jsdom
// Find-it for closed cells (ADR-293), in jsdom (ADR-108): from the bare app, a bookcase open on both sides, a tapped
// space, Contents › Closed panel › Both; the panels are in Parts and their fixing in Hardware.
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { composePanel, openSheet, renderApp, WIDTHS } from './setup';

describe.each(WIDTHS)('closed panel at %ipx (find-it, ADR-293)', (width) => {
  it('bare app → New single piece → Bookcase › tap a space › Contents › Closed panel › Both', async () => {
    const { user } = await renderApp(width);
    await user.click(await screen.findByRole('button', { name: 'New single piece' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getAllByRole('button', { name: /Bookcase/ })[0]);
    // A bookcase has a back: Rear and Both come with an open piece.
    await user.click(await screen.findByRole('button', { name: 'Settings' }));
    const back = await screen.findByRole('radiogroup', { name: 'Back' });
    await user.click(within(back).getByRole('radio', { name: 'Open both sides' }));

    await user.click(await screen.findByRole('radio', { name: 'Compose' }));
    // Enter runs the same tap (ADR-108): one level in per tap, until the panel asks what goes in the space.
    const asks = () => within(composePanel()).queryByRole('radiogroup', { name: 'What goes here' });
    for (let n = 0; n < 3 && !asks(); n++) {
      screen.getAllByRole('button', { name: / space, \d+ by \d+ mm$/ })[0].focus();
      await user.keyboard('{Enter}');
    }
    await openSheet(user);
    const side = composePanel();
    const what = await within(side).findByRole('radiogroup', { name: 'What goes here' });
    expect(within(side).queryByRole('radiogroup', { name: 'Closed panel' })).toBeNull();
    await user.click(within(what).getByRole('radio', { name: 'Empty' }));
    const panel = await within(side).findByRole('radiogroup', { name: 'Closed panel' });
    expect(
      within(panel)
        .getAllByRole('radio')
        .map((r) => r.textContent),
    ).toEqual(['None', 'Front', 'Rear', 'Both']);
    const both = within(panel).getByRole('radio', { name: 'Both' });
    await user.click(both);
    expect(both.getAttribute('aria-checked')).toBe('true');
    // The drawing names the closed cell.
    expect(screen.getAllByRole('button', { name: /^Closed panel space/ }).length).toBe(1);

    await user.click(await screen.findByRole('button', { name: 'Settings' }));
    const results = screen.getByRole('region', { name: 'Results' });
    const open = async (name: RegExp) => {
      const tab = within(results).getByRole('tab', { name });
      if (tab.getAttribute('aria-selected') !== 'true') await user.click(tab);
    };
    await open(/^Parts/);
    expect((await within(results).findAllByText(/Infill panel/)).length).toBeGreaterThan(0);
    await open(/^Hardware/);
    expect((await within(results).findAllByText(/Infill fixing — choose/)).length).toBeGreaterThan(
      0,
    );
  });
});
