// @vitest-environment jsdom
// Shopping list inputs never save a stale or empty value: a price or currency box follows the unit and the stored
// price (after a unit switch or a CSV import), and an emptied quantity box keeps the added product.
import { act, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { addPiece, openSheet, renderApp, WIDTHS } from './setup';

async function shoppingTab(width: number) {
  const { user } = await renderApp(width);
  await user.click(await screen.findByRole('button', { name: 'Create a new project' }));
  const create = await screen.findByRole('dialog');
  await user.click(within(create).getByRole('button', { name: 'Create project' }));
  const panel = await screen.findByRole('complementary', { name: 'Compose' });
  await openSheet(user, panel);
  await addPiece(user);
  const build = screen.queryByRole('radio', { name: /Cut List/ });
  if (build) await user.click(build);
  await user.click(screen.getByRole('tab', { name: /Shopping/ }));
  return { user, list: await screen.findByRole('tabpanel') };
}

describe.each(WIDTHS)('Shopping list inputs at %ipx', (width) => {
  it('price and currency boxes follow the unit and an import', async () => {
    const { user, list } = await shoppingTab(width);
    await user.click(within(list).getByRole('button', { name: 'Prices' }));
    const boards = within(list).getByRole('region', { name: 'Boards' });
    const unit = () => within(boards).getAllByLabelText(/^Price unit of /)[0] as HTMLSelectElement;
    const price = () => within(boards).getAllByLabelText(/^Price of /)[0] as HTMLInputElement;

    await user.selectOptions(unit(), 'm2');
    await user.type(price(), '45');
    await user.tab();
    expect(price().value).toBe('45.00');

    // Another unit has no price yet: the box is empty, and a blur saves nothing.
    await user.selectOptions(unit(), 'sheet');
    expect(price().value).toBe('');
    await user.click(price());
    await user.tab();
    await user.selectOptions(unit(), 'm2');
    expect(price().value).toBe('45.00');

    // An import that changes the unit, the amount and the currency shows in the boxes, and a blur keeps it.
    const { listPrices } = await import('../../src/persist/db');
    const { pricesCsv, CURRENCY_ID } = await import('@furniture-builder/core/prices');
    const [saved] = await listPrices();
    const csv = pricesCsv([
      { ...saved, unit: 'sheet', amount: 30000 },
      { id: CURRENCY_ID, unit: 'piece', amount: 0, text: 'EUR' },
    ]);
    await user.upload(
      within(list).getByLabelText('Import prices'),
      new File([csv], 'prices.csv', { type: 'text/csv' }),
    );
    await within(list).findByText('2 prices imported.');
    expect(unit().value).toBe('sheet');
    expect(price().value).toBe('300.00');
    const currency = within(list).getByLabelText('Currency') as HTMLInputElement;
    expect(currency.value).toBe('EUR');
    await user.click(price());
    await user.click(currency);
    await user.tab();
    await act(async () => {});
    const after = await listPrices();
    expect(after.find((p) => p.id === saved.id)).toMatchObject({ unit: 'sheet', amount: 30000 });
    expect(after.find((p) => p.id === CURRENCY_ID)?.text).toBe('EUR');
  });

  it('an emptied quantity box keeps the added product and is marked invalid', async () => {
    const { user, list } = await shoppingTab(width);
    await user.click(within(list).getByRole('button', { name: 'Add seller product' }));
    const picker = await screen.findByRole('dialog', { name: 'Add seller product' });
    await user.type(within(picker).getByRole('searchbox'), '230M2500.21');
    await user.click(
      (await within(picker).findAllByRole('button', { name: 'Use this' }, { timeout: 15000 }))[0],
    );
    const qty = await within(list).findByRole('spinbutton', { name: /^Quantity of / });
    await user.clear(qty);
    await user.tab();
    const box = within(list).getByRole('spinbutton', { name: /^Quantity of / });
    expect(box.getAttribute('aria-invalid')).toBe('true');
    expect(within(list).getByText('Whole number from 0 to 9999.')).toBeTruthy();
  });

  it('an emptied price box forgets the price', async () => {
    const { user, list } = await shoppingTab(width);
    await user.click(within(list).getByRole('button', { name: 'Prices' }));
    const price = () => within(list).getAllByLabelText(/^Price of /)[0] as HTMLInputElement;
    const { listPrices } = await import('../../src/persist/db');
    await user.type(price(), '45');
    await user.tab();
    expect(await listPrices()).toHaveLength(1);
    await user.clear(price());
    await user.tab();
    await act(async () => {});
    expect(price().value).toBe('');
    expect(await listPrices()).toHaveLength(0);
  });
});
