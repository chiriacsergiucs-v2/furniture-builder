// @vitest-environment jsdom
// Audit 2026-12-26 A-SEC-6, from the bare app at 1280 and 390 px: a templates file that replaces a built-in template not
// yet edited on this device asks first.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { openCatalog, renderApp, WIDTHS } from './find-it/setup';

describe.each(WIDTHS)('Import templates that shadow a built-in, at %ipx', (width) => {
  it('asks; Keep the built-in one stores nothing, Use the imported one saves it', async () => {
    const { user } = await renderApp(width);
    const { db } = await import('../src/persist/db');
    await db.templates.clear();
    const { findFamily } = await import('@furniture-builder/core/catalog');
    const { shadowOf } = await import('@furniture-builder/core/catalog/local');
    const imported = shadowOf(findFamily('sideboard')!);
    imported.family.name = 'Their sideboard';
    const file = () =>
      new File([JSON.stringify({ templates: [imported] })], 'templates.json', {
        type: 'application/json',
      });

    await openCatalog(user);
    const input = screen.getByLabelText('Import templates');
    const question = /in the file replaces the built-in template/;

    await user.upload(input, file());
    let ask = await screen.findByRole('dialog', { name: 'Confirm' });
    expect(within(ask).getByText(question)).toBeTruthy();
    await user.click(within(ask).getByRole('button', { name: 'Keep the built-in one' }));
    await screen.findByText(/1 kept as they were/);
    expect(await db.templates.count()).toBe(0);

    await user.upload(input, file());
    ask = await screen.findByRole('dialog', { name: 'Confirm' });
    await user.click(within(ask).getByRole('button', { name: 'Use the imported one' }));
    await waitFor(async () => expect(await db.templates.count()).toBe(1));
  });
});
