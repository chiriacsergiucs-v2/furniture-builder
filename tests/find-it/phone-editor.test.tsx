// @vitest-environment jsdom
// Find-it for ADR-241, in jsdom (ADR-108): from the bare app, by role and visible text, at 1280 and 390 px.
// - Edit this piece edits the piece inside the project: the project stays open with its pieces and the piece's
//   own editor in place (its "Inside this piece" title was removed, user 2026-12-07); the piece editor screen is under More actions › Open in the piece editor.
// - On a phone the Cut list place (bottom nav) opens the results; on a desktop there is no such place.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  composePanel,
  openMenu,
  openSheet,
  PHONE_WIDTH,
  projectWithTwoPieces,
  renderApp,
  selectRows,
  WIDTHS,
} from './setup';

const places = () => within(screen.getByRole('navigation', { name: 'Places' }));

describe.each(WIDTHS)('phone editor structure at %ipx (find-it, ADR-241)', (width) => {
  it('Edit this piece stays in the project; Open in the piece editor leaves it; Cut list on a phone', async () => {
    const { user } = await renderApp(width);
    await projectWithTwoPieces(user);
    await openSheet(user);
    await selectRows(user, [0], false);
    const card = await screen.findByRole('region', { name: /^Selected piece: / });

    // Edit this piece: still the project (its name field, its pieces), with the piece's inside in place.
    await user.click(within(card).getByRole('button', { name: 'Edit this piece' }));
    // The section lost its "Inside this piece" title and name (user 2026-12-07); it keeps its id.
    await waitFor(() => expect(document.getElementById('inside-piece')).not.toBeNull());
    expect(screen.getByLabelText('Name of this project')).toBeTruthy();
    expect(within(composePanel()).getByRole('button', { name: /^All pieces \(2\)$/ })).toBeTruthy();

    // Cut list: a phone place only, opening the results on Parts or Checks.
    if (width === PHONE_WIDTH) {
      await user.click(places().getByRole('link', { name: /Cut List/ }));
      await waitFor(() =>
        expect(
          screen.getAllByRole('tab').some((tab) => tab.getAttribute('aria-selected') === 'true'),
        ).toBe(true),
      );
      expect(
        places()
          .getByRole('link', { name: /Cut List/ })
          .getAttribute('aria-current'),
      ).toBe('page');
      // Editor brings the drawing back.
      await user.click(places().getByRole('link', { name: 'Editor' }));
      expect(places().getByRole('link', { name: 'Editor' }).getAttribute('aria-current')).toBe(
        'page',
      );
    } else {
      expect(places().queryByRole('link', { name: /Cut List/ })).toBeNull();
    }

    // The piece editor screen is one step away under More actions.
    await openSheet(user);
    const again = await screen.findByRole('region', { name: /^Selected piece: / });
    const menu = await openMenu(user, again);
    await user.click(within(menu).getByRole('button', { name: 'Open in the piece editor' }));
    expect(await screen.findByLabelText('Name of this piece')).toBeTruthy();
  });

  it('Settings and Material open inside the Compose sheet on a phone, over the page on a desktop (ADR-247)', async () => {
    const { user } = await renderApp(width);
    await user.click(await screen.findByRole('button', { name: 'New single piece' }));
    await user.click(
      within(await screen.findByRole('dialog')).getAllByRole('button', { name: /Sideboard/ })[0],
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    for (const [button, title] of [
      ['Settings', /^Settings: /],
      ['Material', /^Material$/],
    ] as const) {
      await user.click(screen.getByRole('button', { name: button }));
      const dlg = await screen.findByRole('dialog', { name: title });
      expect(composePanel().contains(dlg)).toBe(width === PHONE_WIDTH);
      await user.click(within(dlg).getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: title })).toBeNull());
      // Esc right after opening closes the sheet form too: it takes the focus like a modal does (the modal's Esc is
      // the browser's own, which jsdom lacks).
      if (width === PHONE_WIDTH) {
        await user.click(screen.getByRole('button', { name: button }));
        await screen.findByRole('dialog', { name: title });
        await user.keyboard('{Escape}');
        await waitFor(() => expect(screen.queryByRole('dialog', { name: title })).toBeNull());
      }
    }
  });

  it('in the Cut list place on a phone, Settings opens over the page, not in the hidden sheet (ADR-247)', async () => {
    const { user } = await renderApp(width);
    await user.click(await screen.findByRole('button', { name: 'New single piece' }));
    await user.click(
      within(await screen.findByRole('dialog')).getAllByRole('button', { name: /Sideboard/ })[0],
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    if (width === PHONE_WIDTH) await user.click(places().getByRole('link', { name: /Cut List/ }));
    else await user.click(screen.getByRole('radio', { name: /Cut List/ }));
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    const dlg = await screen.findByRole('dialog', { name: /^Settings: / });
    expect(composePanel().contains(dlg)).toBe(false);
  });
});
