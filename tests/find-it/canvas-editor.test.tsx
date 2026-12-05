// @vitest-environment jsdom
// Find-it for the phone canvas editor (ADR-283, ADR-290, ADR-295), in jsdom (ADR-108): from the bare app at 390 px with
// no device flag set, so the editor a first visit gets. Found by role and visible text only; jsdom applies no CSS, so
// where the card sits and how the drawing re-frames stay with the browser script (tools/canvas-editor/find-it.mjs).
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PHONE_WIDTH, renderApp } from './setup';

type User = Awaited<ReturnType<typeof renderApp>>['user'];

/** Projects › Create a new project, with the first-visit hints skipped when they show. */
async function newProject(user: User) {
  await user.click(await screen.findByRole('button', { name: 'Create a new project' }));
  const create = await screen.findByRole('dialog');
  await user.click(within(create).getByRole('button', { name: 'Create project' }));
  const bar = await screen.findByRole('toolbar', { name: 'Editor bar' });
  const hints = screen.queryByRole('dialog', { name: 'Getting started' });
  if (hints) await user.click(within(hints).getByRole('button', { name: 'Skip' }));
  return bar;
}

describe(`canvas editor at ${PHONE_WIDTH}px, the app default (find-it, ADR-290)`, () => {
  it('no flag is stored and the editor shows the edit bar and the selection path', async () => {
    const { user } = await renderApp(PHONE_WIDTH);
    expect(localStorage.getItem('fb:canvasEditor')).toBeNull();
    const bar = await newProject(user);

    expect(within(bar).getByRole('button', { name: 'Find an action' })).toBeTruthy();
    const edit = within(bar).getByRole('button', { name: /^Edit/ });
    expect(edit.getAttribute('aria-expanded')).toBe('false');

    const path = screen.getByRole('navigation', { name: 'Selection path' });
    const crumbs = within(path).getAllByRole('button');
    expect(crumbs.length).toBeGreaterThan(0);
    expect(crumbs[crumbs.length - 1].getAttribute('aria-current')).toBe('location');
    expect(screen.getByRole('button', { name: 'Up one level' })).toBeTruthy();
  });

  it('Edit opens the card with its height, jump index and close controls; Close the card shuts it', async () => {
    const { user } = await renderApp(PHONE_WIDTH);
    const bar = await newProject(user);
    const edit = within(bar).getByRole('button', { name: /^Edit/ });

    await user.click(edit);
    await waitFor(() => expect(edit.getAttribute('aria-expanded')).toBe('true'));
    const taller = await screen.findByRole('button', { name: 'Taller card' });
    const jump = screen.getByRole('combobox', { name: 'Jump to section' });
    expect(within(jump).getByRole('option', { name: 'Results' })).toBeTruthy();

    await user.click(taller);
    expect(await screen.findByRole('button', { name: 'Shorter card' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Close the card' }));
    await waitFor(() => expect(edit.getAttribute('aria-expanded')).toBe('false'));
  });

  it('More lists the "Canvas editor (preview)" switch, on', async () => {
    const { user } = await renderApp(PHONE_WIDTH);
    await newProject(user);
    await user.click(screen.getByLabelText('More'));
    const toggle = await screen.findByRole('button', { name: /Canvas editor \(preview\)/ });
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
  });
});
