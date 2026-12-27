// @vitest-environment jsdom
// Find-it for saving a project piece to the catalog and the wizard inside a project (ADR-107, N105), in jsdom
// (ADR-108): from the bare app, by role and visible text, at desktop and phone widths.
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, WIDTHS, composePanel } from './setup';

type User = Awaited<ReturnType<typeof renderApp>>['user'];

/** Bare app → ⋯ › New… › Project with several pieces → Compose. */
async function openProject(user: User) {
  await user.click(screen.getByLabelText('More'));
  await user.click(await screen.findByRole('button', { name: /New…/ }));
  const dlg = await screen.findByRole('dialog', { name: 'Start something new' });
  await user.click(within(dlg).getByRole('button', { name: /Project with several pieces/ }));
  await user.click(await screen.findByRole('radio', { name: 'Compose' }));
}

describe.each(WIDTHS)('save a project piece to the catalog at %ipx (find-it, ADR-107)', (width) => {
  it('project › a piece › Save to catalog › name, room › Save › Catalog › Templates lists it', async () => {
    const { user } = await renderApp(width);
    await openProject(user);
    await user.click(within(composePanel()).getByRole('button', { name: 'Add a piece' }));
    const list = await screen.findByRole('dialog', { name: 'Add a piece' });
    await user.click(within(list).getAllByRole('button', { name: /Base cabinet/ })[0]);

    // Save to catalog is in the selected piece's More actions (ADR-160).
    await user.click(await screen.findByRole('button', { name: 'More actions' }));
    await user.click(await screen.findByRole('button', { name: 'Save to catalog' }));
    const dlg = await screen.findByRole('dialog', { name: 'Save to catalog' });
    const name = within(dlg).getByLabelText('Name');
    await user.clear(name);
    expect(within(dlg).getByRole('button', { name: 'Save' })).toHaveProperty('disabled', true);
    await user.type(name, 'Hall cabinet');
    await user.selectOptions(within(dlg).getByLabelText('Room'), 'Hallway');
    await user.click(within(dlg).getByRole('button', { name: 'Save' }));

    expect(await screen.findByText(/Saved to the catalog/)).toBeTruthy();
    expect(screen.getByText(/revision 1/).textContent).toContain('Hall cabinet');
    await user.click(screen.getByRole('link', { name: 'Open in Catalog' }));
    await user.click(await screen.findByRole('tab', { name: 'Templates' }));
    expect((await screen.findAllByText('Hall cabinet')).length).toBeGreaterThan(0);
  });

  it('project › Add a piece › New piece, step by step › Add to project adds one piece', async () => {
    const { user } = await renderApp(width);
    await openProject(user);
    const side = screen.getByRole('complementary', { name: 'Compose' });
    expect(within(side).getByText(/No pieces yet/)).toBeTruthy();
    await user.click(within(composePanel()).getByRole('button', { name: 'Add a piece' }));
    const list = await screen.findByRole('dialog', { name: 'Add a piece' });
    await user.click(within(list).getByRole('button', { name: /New piece, step by step/ }));
    const wiz = await screen.findByRole('dialog', { name: 'New piece' });
    // "Use Cabinet (closed box)" on the type step takes the first type (ADR-191); Next keeps each step's defaults up to the review.
    await user.click(within(wiz).getByRole('button', { name: 'Use Cabinet (closed box)' }));
    for (let i = 0; i < 20 && !within(wiz).queryByRole('button', { name: 'Add to project' }); i++)
      await user.click(within(wiz).getByRole('button', { name: 'Next' }));
    await user.click(within(wiz).getByRole('button', { name: 'Add to project' }));

    // The project stays open, now with one piece, selected; the piece is also saved on this device.
    const card = await within(side).findByRole('region', { name: /^Selected piece: / });
    const name = card.getAttribute('aria-label')!.replace('Selected piece: ', '');
    expect(within(side).getByRole('heading', { name: 'Project' })).toBeTruthy();
    expect(within(side).queryByText(/No pieces yet/)).toBeNull();
    // One piece, selected: its card is shown in place of the list (ADR-160).
    expect(within(card).getByRole('heading', { name: new RegExp(name) })).toBeTruthy();
    expect(within(side).getByRole('button', { name: 'All pieces (1)' })).toBeTruthy();
    const { listDesigns } = await import('../../src/persist/db');
    expect((await listDesigns()).map((r) => r.name)).toContain(name);
  });
});
