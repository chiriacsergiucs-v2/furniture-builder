// @vitest-environment jsdom
// Audit 2026-12-24, batch 2, what the user sees (A24-008, 010, 037, 068, 074), at 1280 and 390 px.
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp, WIDTHS } from './setup';

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://test-project.supabase.co');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'sb_publishable_test');
});
afterEach(() => vi.unstubAllEnvs());

const huge = {
  family: {
    variants: [
      {
        design: {
          product: {
            kind: 'split',
            children: Array.from({ length: 300 }, () => ({ kind: 'empty' })),
          },
        },
      },
    ],
  },
};

describe.each(WIDTHS)('audit 2026-12-24 batch 2 at %ipx (find-it)', (width) => {
  it('Import templates refuses a file that is too large, by name, and stores nothing (A24-008)', async () => {
    const { user } = await renderApp(width);
    await user.click(screen.getByRole('link', { name: /Catalog/ }));
    await screen.findByRole('heading', { level: 1, name: 'Catalog' });
    await user.upload(
      screen.getByLabelText('Import templates'),
      new File([JSON.stringify({ kind: 'mobila-templates', templates: [huge] })], 'big.json', {
        type: 'application/json',
      }),
    );
    expect(await screen.findByText(/“big\.json” was not opened\./)).toBeTruthy();
    const db = await import('../../src/persist/db');
    expect(await db.listTemplates()).toEqual([]);
  });

  it('the account shows a refused upload and the privacy notice names every recipient', async () => {
    const { user } = await renderApp(width);
    localStorage.clear();
    const { fakeBackend, fakeServer } = await import('../../src/online/fake');
    const client = await import('../../src/online/client');
    const { rememberAccount, useAccount } = await import('../../src/store/accountStore');
    const server = fakeServer();
    const backend = fakeBackend(server);
    client.setBackend(backend);
    const res = await backend.signUp('a@example.com', 'long-password-1');
    if (!res.ok) throw new Error('sign up');
    rememberAccount(res.user);
    useAccount.setState({
      sync: {
        state: 'error',
        waiting: 1,
        conflicts: [],
        items: {},
        elsewhere: [],
        error: '“Chest” did not upload: Your account is full.',
      },
      dialog: 'account',
    });
    const dlg = within(await screen.findByRole('dialog', { name: 'Account' }));
    expect(dlg.getByRole('alert').textContent).toContain('Your account is full.');
    await user.click(dlg.getByRole('button', { name: 'Privacy notice' }));
    const notice = within(await screen.findByRole('dialog', { name: 'Privacy notice' }));
    expect(notice.getByText(/loads them from regencycompany\.ro/)).toBeTruthy();
    expect(notice.getByText(/Anthropic, the AI model provider/)).toBeTruthy();
    expect(notice.getByText(/counts your requests per day/)).toBeTruthy();
    expect(notice.getByText(/removed by a daily job on the server/)).toBeTruthy();
  });
});
