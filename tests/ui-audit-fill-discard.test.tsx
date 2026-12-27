// @vitest-environment jsdom
// UI audit: a changed fill form asks before it closes and a backdrop click never drops it; an untouched one closes.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, startNewWith, WIDTHS } from './find-it/setup';

const backdrop = (dlg: HTMLElement) => {
  const at = { pointerId: 1, clientX: 5, clientY: 5 };
  fireEvent.pointerDown(dlg, at);
  fireEvent.pointerUp(dlg, at);
  fireEvent.click(dlg, at);
};

describe.each(WIDTHS)('fill dialogs discard at %ipx (UI audit)', (width) => {
  for (const [row, title, field] of [
    [/^Fill a wall/, 'Fill a wall', 'Height'],
    [/^Fill the room/, 'Fill the room', 'Room height'],
  ] as const) {
    it(`${title}: untouched closes on Cancel without asking`, async () => {
      const { user } = await renderApp(width);
      const dlg = await startNewWith(user, row, title);
      await user.click(within(dlg).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: title })).toBeNull());
      expect(screen.queryByRole('dialog', { name: 'Confirm' })).toBeNull();
    });

    it(`${title}: changed asks, keeps on Cancel, closes on Discard`, async () => {
      const { user } = await renderApp(width);
      const dlg = await startNewWith(user, row, title);
      const input = within(dlg).getByLabelText(field) as HTMLInputElement;
      await user.clear(input);
      await user.type(input, '2345');
      backdrop(dlg);
      expect(screen.getByRole('dialog', { name: title })).toBeTruthy();
      expect(screen.queryByRole('dialog', { name: 'Confirm' })).toBeNull();

      await user.click(within(dlg).getByRole('button', { name: 'Cancel' }));
      let ask = await screen.findByRole('dialog', { name: 'Confirm' });
      expect(within(ask).getByText('Discard the answers?')).toBeTruthy();
      await user.click(within(ask).getByRole('button', { name: 'Cancel' }));
      expect(input.value).toBe('2345');

      await user.click(within(dlg).getByRole('button', { name: 'Close' }));
      ask = await screen.findByRole('dialog', { name: 'Confirm' });
      await user.click(within(ask).getByRole('button', { name: 'Discard' }));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: title })).toBeNull());
    });
  }
});
