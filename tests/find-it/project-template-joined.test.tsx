// @vitest-environment jsdom
// Find-it for templates that keep hobs and common panels (ADR-323), in jsdom (ADR-108): a project with a common top
// and a hob → Save as project template → Projects → Create from a project template → the new project has both.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  addPiece,
  composePanel,
  newProjectNamed,
  openSheet,
  renderApp,
  selectRows,
  toProjects,
  WIDTHS,
} from './setup';

type User = Awaited<ReturnType<typeof renderApp>>['user'];

/** The project's Settings dialog. */
async function settings(user: User) {
  await user.click(screen.getByRole('button', { name: 'Settings' }));
  return screen.findByRole('dialog', { name: /^Settings: / });
}

/** Selects the two pieces and returns the Common top checkbox. */
async function commonTop(user: User) {
  await selectRows(user, [0, 1]);
  const card = within(composePanel()).getByRole('region', { name: /^2 pieces selected/ });
  const group = within(card).getByRole('group', { name: 'Common top, bottom and sides' });
  return within(group).getByRole('checkbox', { name: 'Common top' }) as HTMLInputElement;
}

describe.each(WIDTHS)('templates keep hobs and common tops at %ipx (find-it, ADR-323)', (width) => {
  it('common top and hob → Save as project template → Create from it → the new project has both', async () => {
    const { user } = await renderApp(width);
    await newProjectNamed(user, 'Kitchen');
    await openSheet(user);
    await addPiece(user);
    await openSheet(user);
    await addPiece(user);
    await openSheet(user);
    const top = await commonTop(user);
    await user.click(top);
    await waitFor(() => expect(top.checked).toBe(true));

    const dlg = await settings(user);
    await user.click(within(dlg).getByRole('button', { name: 'Add hob…' }));
    const hob = within(dlg).getByRole('group', { name: 'Hob over a base unit' });
    await user.type(within(hob).getByLabelText('Cut-out width'), '560');
    await user.type(within(hob).getByLabelText('Cut-out depth'), '480');
    await user.click(within(hob).getByRole('button', { name: 'Add hob' }));
    expect(within(dlg).getByText(/^Hob over /)).toBeTruthy();

    await user.click(within(dlg).getByRole('button', { name: 'Save as project template' }));
    const name = await screen.findByRole('dialog', { name: 'Save as project template' });
    await user.click(within(name).getByRole('button', { name: 'Save template' }));
    await within(dlg).findByText(/Saved as project template/);
    await user.click(within(dlg).getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await toProjects(user);
    const main = screen.getByRole('main', { name: 'Projects' });
    const section = await within(main).findByRole('region', {
      name: 'Create from a project template',
    });
    await user.click(within(section).getByRole('button', { name: /Kitchen/ }));
    const create = await screen.findByRole('dialog', { name: 'Create project' });
    const box = within(create).getByLabelText('Name of the new project');
    await user.clear(box);
    await user.type(box, 'From template');
    await user.click(within(create).getByRole('button', { name: 'Create project' }));
    await screen.findByRole('complementary', { name: 'Compose' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    const again = await settings(user);
    expect(within(again).getByText(/^Hob over /)).toBeTruthy();
    expect(within(again).getByText('cut-out 560 × 480')).toBeTruthy();
    await user.click(within(again).getByRole('button', { name: 'Done' }));
    await openSheet(user);
    expect((await commonTop(user)).checked).toBe(true);
  });
});
