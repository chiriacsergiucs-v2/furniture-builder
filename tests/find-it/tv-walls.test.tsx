// @vitest-environment jsdom
// Find-it for the wardrobe walls with a TV (N476), in jsdom (ADR-108): from the bare app, Catalog › Highlights lists
// the L, C, G and U shapes; the search finds them by "TV"; a tap opens a project of separate pieces.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { openCatalog, openSheet, piecesList, renderApp, WIDTHS } from './setup';

const NAMES = ['L', 'C', 'G', 'U'].map((s) => `${s}-shape wardrobe with TV`);

describe.each(WIDTHS)('Wardrobe walls with TV at %ipx (find-it, N476)', (width) => {
  it('Catalog › Highlights lists the four shapes; one opens as a project of several pieces', async () => {
    const { user } = await renderApp(width);
    await openCatalog(user);
    await user.click(screen.getByRole('tab', { name: 'Highlights' }));
    const group = await screen.findByRole('region', { name: 'Wardrobe walls with TV' });
    for (const name of NAMES)
      expect(within(group).getByRole('button', { name: `Create project ${name}` })).toBeTruthy();
    expect(within(group).getAllByText(/3000 × 2400 × 550 mm, TV area 1500 × 900 mm/)).toHaveLength(
      4,
    );
    await user.type(screen.getByRole('searchbox'), 'G-shape');
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: `Create project ${NAMES[0]}` })).toBeNull(),
    );
    await user.click(screen.getByRole('button', { name: `Create project ${NAMES[2]}` }));
    // The project opens with its four separate pieces.
    const panel = await screen.findByRole('complementary', { name: 'Compose' });
    await openSheet(user, panel);
    const pieces = await piecesList(user, panel);
    expect(within(pieces).getAllByRole('listitem')).toHaveLength(4);
    expect(pieces.textContent).toMatch(/Wardrobe tower/);
    expect(pieces.textContent).toMatch(/TV unit/);
    expect(pieces.textContent).toMatch(/Bridge over the TV/);
    expect(pieces.textContent).toMatch(/Open shelf column/);
  });
});
