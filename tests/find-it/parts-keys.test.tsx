// @vitest-environment jsdom
// The parts list is one tab stop and the arrows, Home and End move between its rows (audit A-A11Y-13, G-760).
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PHONE_WIDTH, renderApp, WIDTHS } from './setup';

describe.each(WIDTHS)('parts list keys at %ipx', (width) => {
  it('moves the focus between rows with one tab stop', async () => {
    const { user } = await renderApp(width);
    await user.click(await screen.findByRole('button', { name: 'New single piece' }));
    await user.click(
      within(await screen.findByRole('dialog')).getAllByRole('button', {
        name: /Chest of drawers/,
      })[0],
    );
    if (width === PHONE_WIDTH) {
      const cutList = screen.queryByRole('radio', { name: /Cut List/ });
      if (cutList) await user.click(cutList);
    }
    await user.click(screen.getByRole('tab', { name: /^Parts/ }));
    const panel = screen.getByRole('tabpanel');
    const rows = () =>
      within(panel)
        .getAllByRole('row')
        .filter((r) => r.hasAttribute('tabindex'));
    const stops = () => rows().filter((r) => r.tabIndex === 0);
    expect(rows().length).toBeGreaterThan(2);
    expect(stops()).toEqual([rows()[0]]);
    rows()[0].focus();
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(rows()[1]);
    await user.keyboard('{End}');
    expect(document.activeElement).toBe(rows().at(-1));
    expect(stops()).toEqual([rows().at(-1)]);
    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(rows()[0]);
  });
});
