// @vitest-environment jsdom
// Find-it for ADR-216 (N221, G-470), in jsdom (ADR-108), from the bare app by role and visible text at 1280 and
// 390 px: More → New… → Start from shows each built-in template's description under its row; the blind corner row
// reads its defaults (610 mm blind section, cornerDefaults('blind')); a row with no built-in template shows none.
// G-484: the size before a description is the one the row builds (its model bounds, plinth included), W × H × D.
// G-584: the rows are tiles of the finder's grid (the list "Start from") whichever way More › Catalog finder is set,
// and keep their description and Romanian name lines.
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { cornerDefaults } from '@furniture-builder/core/design';
import { renderApp, WIDTHS } from './setup';

const MODES = WIDTHS.flatMap((width) => [
  { width, finder: 'on' },
  { width, finder: 'off' },
]);

describe.each(MODES)(
  'Start from template descriptions at $width px, catalog finder $finder (find-it, ADR-216)',
  ({ width, finder }) => {
    it('More → New… → Start from: the blind corner row shows its 610 mm description; Blind right shows none', async () => {
      const { user } = await renderApp(width, finder === 'off' ? { old: ['catalogFinder'] } : {});
      await user.click(screen.getByLabelText('More'));
      await user.click(await screen.findByRole('button', { name: /New…/ }));
      const start = await screen.findByRole('dialog', { name: 'Start something new' });
      expect(within(start).getByRole('heading', { name: /^Start from/ })).toBeTruthy();
      // G-584: the finder's grid and filters, no grouped list.
      const grid = within(start).getByRole('list', { name: 'Start from' });
      expect(within(start).getByRole('group', { name: 'Filters' })).toBeTruthy();
      expect(within(start).queryByRole('radiogroup', { name: 'Group by' })).toBeNull();
      const c = cornerDefaults('blind');
      // The row builds the corner at 820 with its plinth (catalog: height 820), not the template's 720 carcass.
      const text = `${c.width} × 820 × 578, ${c.blindWidth} mm blind section on the left, one door`;
      expect(text).toContain('610 mm blind section');
      const [blind] = within(grid).getAllByRole('button', {
        name: /^Blind corner: Blind left \+ shelf/,
      });
      expect(within(blind).getByText(text)).toBeTruthy();
      // Under its own summary, not in place of it.
      expect(within(blind).getByText('1000 wide, 720 carcass on the plinth')).toBeTruthy();
      const [right] = within(start).getAllByRole('button', {
        name: /^Blind corner: Blind right \+ shelf/,
      });
      expect(right.textContent).not.toMatch(/blind section/);
      // Another built-in template's row: the chest of drawers.
      const [chest] = within(start).getAllByRole('button', { name: /^Chest of drawers: / });
      expect(within(chest).getByText('800 × 900 × 450, four drawers on a plinth')).toBeTruthy();
      // G-484: the base cabinet row says the 820 mm it builds (720 carcass on a 100 plinth), not 720.
      const [base] = within(start).getAllByRole('button', {
        name: /^Base cabinet, doors: 1 door \+ shelf/,
      });
      expect(within(base).getByText('600 × 820 × 578, one shelf behind a door')).toBeTruthy();
      // The Romanian name on its own line (ADR-120).
      expect(within(base).getByText(/^RO: .+: 1 ușă \+ raft$/)).toBeTruthy();
      expect(base.textContent).not.toMatch(/600 × 720 × 560/);
      // G-484: the desk rows read W × H × D like their summaries.
      const [desk] = within(start).getAllByRole('button', { name: /^Desk: Pedestal left/ });
      expect(within(desk).getByText('1400 × 750 × 700, three-drawer pedestal left')).toBeTruthy();
      const [gables] = within(start).getAllByRole('button', { name: /^Desk: Panel desk/ });
      expect(within(gables).getByText('1200 × 750 × 600, two panel gables')).toBeTruthy();
      const [corner] = within(start).getAllByRole('button', {
        name: /^L corner: Base L, folding doors/,
      });
      expect(
        within(corner).getByText(
          '900 × 820 × 900, two wings open to each other, folding door pair',
        ),
      ).toBeTruthy();
    });
  },
);
