// @vitest-environment jsdom
// Find-it for ADR-313 (drawer groups), in jsdom (ADR-108), from the bare app by role and visible text, at 390 and
// 1280 px. On by default (user 2026-12-06); the Appearance switch "Group editing controls" gives the full drawer back. A group button
// shows only its blocks; the group that fits the selection opens with it (drawer audit 2026-12-08, D14).
// Browser only, recorded as debt: the row's sticky position, sideways scroll and 44 px targets.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { addPiece, composePanel, renderApp, WIDTHS } from './setup';

type User = Awaited<ReturnType<typeof renderApp>>['user'];

async function newChest(user: User) {
  await user.click(await screen.findByRole('button', { name: 'New single piece' }));
  await user.click(
    within(await screen.findByRole('dialog')).getAllByRole('button', {
      name: /Chest of drawers/,
    })[0],
  );
  await screen.findByRole('complementary', { name: 'Compose' });
  const hints = screen.queryByRole('dialog', { name: 'Getting started' });
  if (hints) {
    await user.click(within(hints).getByRole('button', { name: 'Skip' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Getting started' })).toBeNull(),
    );
  }
}

async function toggle(user: User) {
  await user.click(screen.getByLabelText('More'));
  await user.click(await screen.findByRole('button', { name: /^Appearance/ }));
  const dlg = await screen.findByRole('dialog', { name: 'Appearance' });
  await user.click(within(dlg).getByRole('button', { name: /Group editing controls/ }));
  await user.click(within(dlg).getByRole('button', { name: 'Done' }));
}

const row = () => within(composePanel()).queryByRole('toolbar', { name: 'What to change' });
// A space is selected once its own group (Contents) is offered; the path nav was removed (user 2026-12-07).
const where = () => {
  const bar = row();
  return bar ? within(bar).queryByRole('button', { name: 'Contents' }) : null;
};

async function tapSpace(user: User) {
  for (let n = 0; n < 3 && !where(); n++) {
    screen.getAllByRole('button', { name: / space, \d+ by \d+ mm$/ })[0].focus();
    await user.keyboard('{Enter}');
  }
  await waitFor(() => expect(where()).not.toBeNull());
}

describe.each(WIDTHS)('drawer groups at %ipx (find-it, ADR-313)', (width) => {
  it('on by default; the Appearance switch gives the full drawer back', async () => {
    const { user } = await renderApp(width, { drawerGroups: true });
    await newChest(user);
    await waitFor(() => expect(row()).not.toBeNull());
    await toggle(user);
    await waitFor(() => expect(row()).toBeNull());
  });

  it('on: the whole piece opens Sizing; Results only on a phone (audit D2, D14, D17)', async () => {
    const { user } = await renderApp(width, { drawerGroups: true });
    await newChest(user);
    const bar = await waitFor(() => row()!);
    const names = within(bar)
      .getAllByRole('button')
      .map((b) => b.textContent);
    expect(names).toEqual(
      width < 500
        ? ['Sizing', 'Material', 'Construction', 'Results']
        : ['Sizing', 'Material', 'Construction'],
    );
    // The fitting group opens with the selection, so the size shows at once.
    expect(within(bar).getByRole('button', { name: 'Sizing' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(within(composePanel()).getByLabelText('Width')).toBeTruthy();
    // Pressing the shown group keeps it: the summary alone was a dead end.
    await user.click(within(bar).getByRole('button', { name: 'Sizing' }));
    expect(within(bar).getByRole('button', { name: 'Sizing' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('on: a space offers its groups; Contents shows What goes here, Sizing does not', async () => {
    const { user } = await renderApp(width, { drawerGroups: true });
    await newChest(user);
    await tapSpace(user);
    const bar = await waitFor(() => row()!);
    expect(within(bar).getByRole('button', { name: 'Contents' })).toBeTruthy();
    await user.click(within(bar).getByRole('button', { name: 'Contents' }));
    const panel = composePanel();
    expect(within(panel).getByRole('region', { name: 'Contents' })).toBeTruthy();
    expect(within(panel).queryByRole('region', { name: 'Doors and handles' })).toBeNull();
    await user.click(within(bar).getByRole('button', { name: 'Sizing' }));
    expect(within(panel).queryByRole('region', { name: 'Contents' })).toBeNull();
    expect(within(panel).getByRole('region', { name: 'Size of this space' })).toBeTruthy();
  });

  it('on: More does not repeat Construction and Material while the row offers them (audit D16)', async () => {
    const { user } = await renderApp(width, { drawerGroups: true });
    await newChest(user);
    const bar = await waitFor(() => row()!);
    expect(screen.queryByRole('button', { name: 'Settings' })).toBeNull();
    await user.click(within(bar).getByRole('button', { name: 'Construction' }));
    expect(within(composePanel()).getByRole('region', { name: 'Construction' })).toBeTruthy();
    // Construction holds the piece only: this device's saved data stays in More (audit D1).
    expect(
      within(composePanel()).queryByRole('button', { name: 'Restore from backup' }),
    ).toBeNull();
    expect(screen.queryByRole('dialog', { name: /Settings:/ })).toBeNull();
  });

  it('on: a project group hides the pieces list, not its header (P13); the summary shows it (G-677)', async () => {
    const { user } = await renderApp(width, { drawerGroups: true });
    await user.click(screen.getByLabelText('More'));
    await user.click(await screen.findByRole('button', { name: /New…/ }));
    const start = await screen.findByRole('dialog');
    await user.click(within(start).getByRole('button', { name: /^Project with several pieces/ }));
    const bar = await waitFor(() => row()!);
    // With no pieces the empty line stays whatever group is open.
    const empty = () => within(composePanel()).queryByText(/^No pieces yet\. Add a piece/);
    await user.click(within(bar).getByRole('button', { name: 'Material' }));
    expect(empty()).not.toBeNull();
    await user.click(within(bar).getByRole('button', { name: 'Material' }));
    await addPiece(user);
    // The new piece is selected, which replaces the list (ADR-160): back to the whole list.
    const all = within(composePanel()).queryByRole('button', { name: /^All pieces \(\d+\)$/ });
    if (all) await user.click(all);
    const head = () => within(composePanel()).queryByRole('list', { name: 'Pieces' });
    expect(head()).not.toBeNull();
    await user.click(within(bar).getByRole('button', { name: 'Material' }));
    expect(head()).toBeNull();
    // Add a piece stays in the header whatever group is open (flow cost audit 2026-12-08, P13).
    expect(within(composePanel()).getByRole('button', { name: 'Add a piece' })).toBeTruthy();
    await user.click(within(bar).getByRole('button', { name: 'Material' }));
    expect(head()).not.toBeNull();
  });

  it('on: Room is a project group; it shows the room and keeps the pieces list (G-677, flow cost P3)', async () => {
    const { user } = await renderApp(width, { drawerGroups: true });
    await user.click(screen.getByLabelText('More'));
    await user.click(await screen.findByRole('button', { name: /New…/ }));
    const start = await screen.findByRole('dialog');
    await user.click(within(start).getByRole('button', { name: /^Project with several pieces/ }));
    const bar = await waitFor(() => row()!);
    const panel = () => composePanel();
    const head = () => within(panel()).queryByRole('heading', { name: 'Pieces' });
    // The Room switch is the group now.
    expect(within(panel()).getAllByRole('button', { name: 'Room' })).toHaveLength(1);
    await user.click(within(bar).getByRole('button', { name: 'Room' }));
    expect(within(bar).getByRole('button', { name: 'Room' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(head()).not.toBeNull();
    expect(within(panel()).getByRole('button', { name: 'Add a piece' })).toBeTruthy();
    await user.click(within(bar).getByRole('button', { name: 'Material' }));
    expect(within(bar).getByRole('button', { name: 'Room' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
    await user.click(within(bar).getByRole('button', { name: 'Material' }));
    expect(head()).not.toBeNull();
  });
});
