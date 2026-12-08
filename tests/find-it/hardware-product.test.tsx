// @vitest-environment jsdom
// Find-it for choosing a product from the Hardware tab (N502, user 2026-12-08), in jsdom (ADR-108): a hardware line
// opens the seller product picker, and the product picked shows under the line. No request leaves the test.
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PHONE_WIDTH, renderApp, WIDTHS } from './setup';

afterEach(() => vi.unstubAllGlobals());

describe.each(WIDTHS)('a product from the Hardware tab at %ipx (find-it, N502)', (width) => {
  it('bare app → Chest of drawers → Hardware → tap the runner line → Use this → the product shows', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    );
    const { user } = await renderApp(width);
    await user.click(await screen.findByRole('button', { name: 'New single piece' }));
    const start = await screen.findByRole('dialog');
    await user.click(within(start).getAllByRole('button', { name: /Chest of drawers/ })[0]);
    if (width === PHONE_WIDTH) await user.click(screen.getByRole('radio', { name: /Cut List/ }));
    await user.click(screen.getByRole('tab', { name: /Hardware/ }));
    const line = await screen.findByRole('button', {
      name: /^Choose a product for Ball-bearing side runner pair/,
    });
    await user.click(line);
    const picker = await screen.findByRole('dialog', {
      name: /^Product for Ball-bearing side runner pair/,
    });
    const first = (await within(picker).findAllByRole('listitem', {}, { timeout: 15000 }))[0];
    const name = within(first).getAllByText(/\S/)[0].textContent ?? '';
    await user.click(within(first).getByRole('button', { name: 'Use this' }));
    // A single piece: no project, so no question; the product shows under the line.
    expect(screen.queryByRole('dialog', { name: 'Confirm' })).toBeNull();
    expect(line.querySelector('.hw-product')?.textContent?.length).toBeGreaterThan(0);
    expect(name.length).toBeGreaterThan(0);
  });
});
