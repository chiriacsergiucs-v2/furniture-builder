// @vitest-environment jsdom
// UI audit: catalog search, source tab and an unsaved template draft survive leaving the page; Cancel on a changed
// draft asks first, and the browser asks on leaving only while the draft is changed.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { openCatalog, renderApp, toProjects, WIDTHS } from './find-it/setup';

const unloadAsks = () => {
  const e = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(e);
  return e.defaultPrevented;
};
const search = () => screen.getByRole('searchbox', { name: 'Search the catalog' });

async function openEditor(width: number) {
  const { user } = await renderApp(width, { old: ['catalogFinder'] });
  await openCatalog(user);
  await user.click(
    within(screen.getAllByRole('article', { name: 'Bookcase (with back)' })[0]).getByRole(
      'button',
      {
        name: 'Edit template',
      },
    ),
  );
  return { user, editor: await screen.findByRole('region', { name: /^Edit template / }) };
}

describe.each(WIDTHS)('catalog page state at %ipx (UI audit)', (width) => {
  it('search text and source tab are still there after leaving and returning', async () => {
    const { user } = await renderApp(width, { old: ['catalogFinder'] });
    await openCatalog(user);
    await user.type(search(), 'flap');
    await toProjects(user);
    await openCatalog(user);
    expect((search() as HTMLInputElement).value).toBe('flap');
    await user.click(screen.getByRole('tab', { name: /^Saved/ }));
    await toProjects(user);
    await openCatalog(user);
    expect(screen.getByRole('tab', { name: /^Saved/ }).getAttribute('aria-selected')).toBe('true');
  });

  it('a changed template draft survives navigation; Cancel asks and Discard drops it', async () => {
    const { user, editor } = await openEditor(width);
    expect(unloadAsks()).toBe(false);
    await user.type(within(editor).getByLabelText('Name'), ' 2');
    expect(unloadAsks()).toBe(true);
    await toProjects(user);
    await openCatalog(user);
    const back = await screen.findByRole('region', {
      name: 'Edit template Bookcase (with back) 2',
    });
    await user.click(within(back).getByRole('button', { name: 'Cancel' }));
    let ask = await screen.findByRole('dialog', { name: 'Confirm' });
    expect(within(ask).getByText('Discard the changes to this template?')).toBeTruthy();
    await user.click(within(ask).getByRole('button', { name: 'Cancel' }));
    expect(
      screen.getByRole('region', { name: 'Edit template Bookcase (with back) 2' }),
    ).toBeTruthy();
    await user.click(within(back).getByRole('button', { name: 'Cancel' }));
    ask = await screen.findByRole('dialog', { name: 'Confirm' });
    await user.click(within(ask).getByRole('button', { name: 'Discard' }));
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: /^Edit template / })).toBeNull(),
    );
    expect(unloadAsks()).toBe(false);
  });

  it('an unchanged template editor cancels without asking', async () => {
    const { user, editor } = await openEditor(width);
    await user.click(within(editor).getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: /^Edit template / })).toBeNull(),
    );
    expect(screen.queryByRole('dialog', { name: 'Confirm' })).toBeNull();
  });
});
