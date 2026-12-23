// @vitest-environment jsdom
// G-573: find-it checks for boxes of ADR-080, 081, 137 and 142 that no run had shown (the per-box record is
// docs/research/2026-11-20-g573-adr-box-recheck.md), from the bare app by role and visible text at 1280 and 390 px.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PHONE_WIDTH, projectWithTwoPieces, renderApp, retype, toProjects, WIDTHS } from './setup';

type User = Awaited<ReturnType<typeof renderApp>>['user'];

async function sideboard(user: User) {
  await user.click(await screen.findByRole('button', { name: 'New single piece' }));
  const pick = await screen.findByRole('dialog');
  await user.click(within(pick).getAllByRole('button', { name: /Sideboard/ })[0]);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

describe.each(WIDTHS)('settings, info buttons and the View switch at %ipx (G-573)', (width) => {
  it('ADR-080: the plan note closes on Esc and on a tap outside', async () => {
    const { user } = await renderApp(width);
    await projectWithTwoPieces(user);
    const about = await screen.findByRole('button', { name: 'About the plan' });
    await user.click(about);
    expect(about.getAttribute('aria-expanded')).toBe('true');
    await user.keyboard('{Escape}');
    expect(about.getAttribute('aria-expanded')).toBe('false');
    await user.click(about);
    expect(about.getAttribute('aria-expanded')).toBe('true');
    await user.click(screen.getByRole('radio', { name: 'Compose' }));
    expect(about.getAttribute('aria-expanded')).toBe('false');
  });

  it('ADR-080: a Width typed in Settings redraws; a wrong one stays as typed with its error', async () => {
    const { user } = await renderApp(width);
    await sideboard(user);
    const { useDesign } = await import('../../src/store/designStore');
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    const dlg = await screen.findByRole('dialog');
    await retype(user, dlg, 'Width', '1400[Tab]');
    expect(useDesign.getState().model!.bounds.w).toBe(1400);
    await retype(user, dlg, 'Width', '99999[Tab]');
    expect((within(dlg).getByLabelText('Width') as HTMLInputElement).value).toBe('99999');
    expect(within(dlg).getByLabelText('Width').getAttribute('aria-invalid')).toBe('true');
  });

  it('ADR-080: a value changed from the Projects row is there when the piece is opened again', async () => {
    const { user } = await renderApp(width);
    await sideboard(user);
    const { useDesign } = await import('../../src/store/designStore');
    const { db } = await import('../../src/persist/db');
    const name = useDesign.getState().design!.name;
    const id = useDesign.getState().design!.id;
    await waitFor(async () => expect(await db.designs.get(id)).toBeTruthy(), { timeout: 5000 });
    await toProjects(user);
    const row = await screen.findByText(name, { selector: 'strong' }, { timeout: 5000 });
    const li = within(row.closest('li')!);
    if (width === PHONE_WIDTH) {
      await user.click(li.getByLabelText(`Actions for ${name}`));
      await user.click(li.getByRole('button', { name: 'Settings' }));
    } else await user.click(li.getByRole('button', { name: `Settings for ${name}` }));
    const dlg = await screen.findByRole('dialog');
    await retype(user, dlg, 'Width', '1300[Tab]');
    await user.click(within(dlg).getByRole('button', { name: 'Done' }));
    await user.click(await screen.findByText(name, { selector: 'strong' }));
    await screen.findByRole('radio', { name: 'Compose' });
    await waitFor(() => expect(useDesign.getState().model!.bounds.w).toBe(1300));
  });

  it('the Open now row takes a newer stored copy, as a sync leaves it', async () => {
    const { user } = await renderApp(width);
    await sideboard(user);
    const { useDesign } = await import('../../src/store/designStore');
    const { db } = await import('../../src/persist/db');
    const open = useDesign.getState().design;
    await toProjects(user);
    await waitFor(async () => expect(await db.designs.get(open.id)).toBeTruthy());
    const row = (await db.designs.get(open.id))!;
    const design = structuredClone(row.design);
    (design.product.params as { width: number }).width = 1300;
    await db.designs.put({ ...row, design });
    await user.click(await screen.findByText(open.name, { selector: 'strong' }));
    await waitFor(() => expect(useDesign.getState().model!.bounds.w).toBe(1300));
  });

  it('ADR-081: a project switches between Plan and 3D; the 3D view leaves the page with Plan', async () => {
    // A WebGL stand-in, so 3D can be chosen (the viewer itself is mocked in setup.tsx).
    const { user } = await renderApp(width, {
      seed: () => {
        HTMLCanvasElement.prototype.getContext = ((k: string) =>
          k.startsWith('webgl') ? {} : null) as never;
      },
    });
    await projectWithTwoPieces(user);
    const view = await screen.findByRole('radiogroup', { name: 'View' });
    await user.click(within(view).getByRole('radio', { name: '3D' }));
    expect(await screen.findByTestId('viewer3d')).toBeTruthy();
    await user.click(within(view).getByRole('radio', { name: 'Plan' }));
    await waitFor(() => expect(screen.queryByTestId('viewer3d')).toBeNull());
  });
});

describe.each(WIDTHS)('two accounts and one piece kept on the device at %ipx (G-573)', (width) => {
  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://test-project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'sb_publishable_test');
  });
  afterEach(() => vi.unstubAllEnvs());

  const account = () => screen.getByRole('button', { name: /^Account(, .*)?$/ });
  async function signUp(user: User, email: string) {
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Sign in' })).getByRole('button', {
        name: 'Create account',
      }),
    );
    const dlg = await screen.findByRole('dialog', { name: 'Create account' });
    await retype(user, dlg, 'Email', email);
    await user.type(within(dlg).getByLabelText('Password'), 'pw-123456');
    await user.click(within(dlg).getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  }

  it('ADR-137, ADR-142: Save to account; Add another account, switch, and back', async () => {
    const { user } = await renderApp(width);
    const { fakeBackend, fakeServer } = await import('../../src/online/fake');
    (await import('../../src/online/client')).setBackend(fakeBackend(fakeServer()));
    const { db } = await import('../../src/persist/db');
    await sideboard(user);
    await waitFor(async () => expect(await db.designs.count()).toBe(1), { timeout: 5000 });
    await toProjects(user);
    await user.click(account());
    await signUp(user, 'one@example.com');

    const badge = (text: string) =>
      screen.findByText(text, { selector: '.badge' }, { timeout: 15000 });
    await badge('In your account');
    await user.click(screen.getByLabelText(/^Account actions for /));
    await user.click(screen.getByRole('button', { name: /^Keep on this device only/ }));
    await badge('Only on this device');
    await user.click(await screen.findByRole('button', { name: 'Save to account' }));
    await badge('In your account');

    await user.click(account());
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Account' })).getByRole('button', {
        name: 'Add another account',
      }),
    );
    await signUp(user, 'two@example.com');
    const { useAccount } = await import('../../src/store/accountStore');
    expect(useAccount.getState().user?.email).toBe('two@example.com');
    await user.click(account());
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Account' })).getByRole('button', {
        name: 'Switch to one@example.com',
      }),
    );
    const back = await screen.findByRole('dialog', { name: 'Sign in' });
    expect((within(back).getByLabelText('Email') as HTMLInputElement).value).toBe(
      'one@example.com',
    );
    await user.type(within(back).getByLabelText('Password'), 'pw-123456');
    await user.click(within(back).getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(useAccount.getState().user?.email).toBe('one@example.com'));
  });
});
