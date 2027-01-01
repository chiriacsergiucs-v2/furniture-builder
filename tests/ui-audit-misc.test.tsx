// @vitest-environment jsdom
// UI audit: a fresh visit leaves no last-open pointer (so no reload notice), Shopping Enter/Esc, empty states with
// "Add a piece", the Export menu and the skip link.
import { act, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { addPiece, openSheet, renderApp, WIDTHS } from './find-it/setup';

async function emptyProject(width: number) {
  const { user } = await renderApp(width);
  await user.click(await screen.findByRole('button', { name: 'Create a new project' }));
  const create = await screen.findByRole('dialog');
  await user.click(within(create).getByRole('button', { name: 'Create project' }));
  const panel = await screen.findByRole('complementary', { name: 'Compose' });
  return { user, panel };
}

async function results(user: Awaited<ReturnType<typeof renderApp>>['user'], tab: RegExp) {
  const build = screen.queryByRole('radio', { name: /Cut List/ });
  if (build) await user.click(build);
  await user.click(screen.getByRole('tab', { name: tab }));
  return screen.findByRole('tabpanel');
}

describe.each(WIDTHS)('UI audit at %ipx', (width) => {
  it('a fresh visit remembers no piece, so a reload has nothing it cannot reopen', async () => {
    await renderApp(width);
    const { flushAutosave } = await import('../src/store/autosave');
    await act(async () => {
      await flushAutosave();
    });
    expect(localStorage.getItem('furniture-builder:last-design')).toBeNull();
  });

  it('the skip link moves focus to the shown page', async () => {
    const { user } = await renderApp(width);
    await screen.findByRole('button', { name: 'Create a new project' });
    await user.click(screen.getByRole('button', { name: 'Skip to content' }));
    expect(document.activeElement).toBe(screen.getByRole('main'));
  });

  for (const [tab, text] of [
    [/^Parts/, 'Add a piece to see its parts.'],
    [/^Checks/, 'Nothing to check yet. Add a piece first.'],
  ] as const)
    it(`the empty ${tab.source.slice(1)} tab offers Add a piece, which opens the list`, async () => {
      const { user } = await emptyProject(width);
      const panel = await results(user, tab);
      expect(within(panel).getByText(text)).toBeTruthy();
      await user.click(within(panel).getByRole('button', { name: 'Add a piece' }));
      expect(await screen.findByRole('dialog', { name: 'Add a piece' })).toBeTruthy();
    });

  it('Parts keeps CSV and Print visible; the rest sit in an Export menu that closes', async () => {
    const { user, panel } = await emptyProject(width);
    await openSheet(user, panel);
    await addPiece(user);
    URL.createObjectURL = () => 'blob:x';
    URL.revokeObjectURL = () => {};
    const parts = await results(user, /^Parts/);
    const menu = within(parts).getByText('Export').closest('details')!;
    for (const name of ['Download CSV', 'Print'])
      expect(menu.contains(within(parts).getByRole('button', { name }))).toBe(false);
    for (const name of ['Regency order', 'Client sheet', 'Render'])
      expect(menu.contains(within(parts).getByText(name))).toBe(true);

    const summary = within(parts).getByText('Export');
    await user.click(summary);
    expect(menu.open).toBe(true);
    await user.keyboard('{Escape}');
    expect(menu.open).toBe(false);
    expect(document.activeElement).toBe(summary.closest('summary'));

    await user.click(summary);
    await user.click(document.body);
    expect(menu.open).toBe(false);

    await user.click(summary);
    await user.click(within(menu).getByRole('button', { name: 'Regency order' }));
    await waitFor(() => expect(menu.open).toBe(false));
  });

  it('Shopping: Enter saves, Escape restores, an emptied currency comes back', async () => {
    const { user, panel } = await emptyProject(width);
    await openSheet(user, panel);
    await addPiece(user);
    const list = await results(user, /Shopping/);
    await user.click(within(list).getByRole('button', { name: 'Prices' }));
    const price = () => within(list).getAllByLabelText(/^Price of /)[0] as HTMLInputElement;
    const { listPrices } = await import('../src/persist/db');

    await user.type(price(), '45{Enter}');
    await waitFor(async () => expect(await listPrices()).toHaveLength(1));
    expect(price().value).toBe('45,00');

    await user.clear(price());
    await user.type(price(), '99{Escape}');
    expect(price().value).toBe('45,00');
    await user.tab();
    await act(async () => {});
    expect((await listPrices())[0].amount).toBe(4500);

    const currency = within(list).getByLabelText('Currency') as HTMLInputElement;
    const stored = currency.value;
    await user.clear(currency);
    await user.tab();
    expect(currency.value).toBe(stored);
  });
});
