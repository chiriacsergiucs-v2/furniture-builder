// @vitest-environment jsdom
// Find-it for ADR-317 (N540) in jsdom (ADR-108), from the bare app at 1280 and 390 px: a project with two pieces →
// Cut List → Sheets → a merged board's Leftovers → Add leftover lays the board's first sheet out as "leftover",
// saved on the project (schemaVersion 24), and "Sheets to buy" does not count it.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PROJECT_SCHEMA } from '@furniture-builder/core/project';
import { projectWithTwoPieces, renderApp, WIDTHS } from './setup';

describe.each(WIDTHS)("a project's Sheets tab: leftovers at %ipx (find-it, ADR-317)", (width) => {
  it('adds a leftover to a merged board and lays parts on it first', async () => {
    const { user } = await renderApp(width);
    await projectWithTwoPieces(user);
    await user.click(await screen.findByRole('radio', { name: /^Cut List/ }));
    await user.click(screen.getByRole('tab', { name: /^Sheets/ }));
    const panel = screen.getByRole('tabpanel');
    await within(panel).findByText('Sheets to buy', {}, { timeout: 10_000 });
    expect(within(panel).queryByText(/· leftover \d+ × \d+ mm/)).toBeNull();

    const before = Number(within(panel).getAllByRole('cell')[0].textContent);
    await user.click(within(panel).getAllByText('Leftovers')[0]);
    expect(
      within(panel).getAllByText(/Pieces of this board you already have, for the whole project/)
        .length,
    ).toBeGreaterThan(0);
    await user.click(within(panel).getAllByRole('button', { name: 'Add leftover' })[0]);
    await waitFor(
      () =>
        expect(
          within(screen.getByRole('tabpanel')).getByText(/· leftover \d+ × \d+ mm/),
        ).toBeTruthy(),
      { timeout: 10_000 },
    );
    expect(
      Number(within(screen.getByRole('tabpanel')).getAllByRole('cell')[0].textContent),
    ).toBeLessThanOrEqual(before);
    expect(within(screen.getByRole('tabpanel')).getByLabelText('Leftover 1 width')).toBeTruthy();

    // Saved on the project, not on a piece, in the current project shape.
    // Fresh modules per run (renderApp): the app's own store.
    const { useDesign } = await import('../../src/store/designStore');
    const p = useDesign.getState().project!;
    expect(p.schemaVersion).toBe(PROJECT_SCHEMA);
    expect(Object.values(p.leftovers ?? {}).flat()).toHaveLength(1);
    expect(p.items.every((it) => it.design.materials.every((m) => !m.leftovers))).toBe(true);
  });

  it('shows leftovers of a renamed board and moves them to a board in use (G-714)', async () => {
    const { user } = await renderApp(width);
    await projectWithTwoPieces(user);
    const { useDesign } = await import('../../src/store/designStore');
    const { withProjectLeftovers } = await import('@furniture-builder/core/project');
    useDesign
      .getState()
      .updateProject((p) =>
        withProjectLeftovers(p, 'mat:Old oak|18|grain', [{ length: 900, width: 400 }]),
      );
    await user.click(await screen.findByRole('radio', { name: /^Cut List/ }));
    await user.click(screen.getByRole('tab', { name: /^Sheets/ }));
    const panel = screen.getByRole('tabpanel');
    await within(panel).findByText('Leftovers of boards no piece uses', {}, { timeout: 10_000 });
    expect(within(panel).getByText('Old oak, 18 mm: 1 leftover')).toBeTruthy();
    expect(within(panel).getByLabelText('Move to board')).toBeTruthy();
    await user.click(within(panel).getByRole('button', { name: 'Move' }));
    await waitFor(() =>
      expect(
        within(screen.getByRole('tabpanel')).queryByText('Leftovers of boards no piece uses'),
      ).toBeNull(),
    );
    const p = useDesign.getState().project!;
    expect(Object.keys(p.leftovers ?? {})).not.toContain('mat:Old oak|18|grain');
    expect(Object.values(p.leftovers ?? {}).flat()).toEqual([{ length: 900, width: 400 }]);
  });
});
