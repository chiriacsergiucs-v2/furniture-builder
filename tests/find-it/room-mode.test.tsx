// @vitest-environment jsdom
// Find-it for Room mode (N474), in jsdom (ADR-108), at 1280 and 390 px, from the bare app by role and visible text:
// a new project → the Compose panel has the Room switch and no room entry → Room on → the room joins the pieces (flow cost P3) → Room off
// → the pieces stay and the room's fields are gone.
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WIDTHS, openSheet, renderApp, roomMode } from './setup';

describe.each(WIDTHS)('room mode at %ipx (find-it, N474)', (width) => {
  it('Room off: no room entry; Room on: the room joins the pieces; off again: the room goes', async () => {
    const { user } = await renderApp(width);
    await user.click(await screen.findByRole('button', { name: 'Create a new project' }));
    const create = await screen.findByRole('dialog');
    await user.click(within(create).getByRole('button', { name: 'Create project' }));
    const panel = await screen.findByRole('complementary', { name: 'Compose' });
    await openSheet(user, panel);

    const toggle = within(panel).getByRole('button', { name: 'Room' });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(within(panel).queryByRole('button', { name: 'Add the room' })).toBeNull();
    expect(within(panel).getByRole('button', { name: 'Add a piece' })).toBeTruthy();

    await roomMode(user);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(within(panel).getByRole('button', { name: 'Add a piece' })).toBeTruthy();
    await user.click(within(panel).getByRole('button', { name: 'Add the room' }));
    const room = within(panel).getByRole('region', { name: 'Room' });
    expect(within(room).getByLabelText('Room width')).toBeTruthy();
    expect(within(room).getByLabelText('Room height')).toBeTruthy();

    await roomMode(user, false);
    expect(within(panel).queryByLabelText('Room width')).toBeNull();
    expect(within(panel).queryByRole('button', { name: 'Remove the room' })).toBeNull();
    expect(within(panel).getByRole('button', { name: 'Add a piece' })).toBeTruthy();
  });
});
