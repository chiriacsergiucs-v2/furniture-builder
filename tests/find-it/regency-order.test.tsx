// @vitest-environment jsdom
// Find-it for N559 at 1280 and 390 px: bare app → a chest of drawers → Results → Parts → "Regency order" downloads
// the parts list as an .xlsx named after the piece. The file's columns are tested in tests/regency-order.test.ts.
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PHONE_WIDTH, renderApp, WIDTHS } from './setup';

describe.each(WIDTHS)('Regency order at %ipx (find-it, N559)', (width) => {
  it('the Results button downloads the order as an .xlsx file', async () => {
    const { user } = await renderApp(width);
    await user.click(await screen.findByRole('button', { name: 'New single piece' }));
    await user.click(
      within(await screen.findByRole('dialog')).getAllByRole('button', {
        name: /Chest of drawers/,
      })[0],
    );
    if (width === PHONE_WIDTH) {
      const cutList = screen.queryByRole('radio', { name: /Cut List/ });
      if (cutList) await user.click(cutList);
    }
    await user.click(screen.getByRole('tab', { name: /^Parts/ }));
    const button = within(screen.getByRole('tabpanel')).getByRole('button', {
      name: 'Regency order',
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    // A new piece names no edge band, so its banded rows have no Regency code: said beside the button (F4).
    expect(
      within(screen.getByRole('tabpanel')).getByText(
        /^Regency order: \d+ rows? (has|have) banded edges without a Regency code/,
      ),
    ).toBeTruthy();

    const blobs: Blob[] = [];
    const names: string[] = [];
    URL.createObjectURL = vi.fn((b: Blob) => {
      blobs.push(b);
      return 'blob:regency';
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    await user.click(button);

    expect(names).toHaveLength(1);
    expect(names[0]).toMatch(/chest.*-regency\.xlsx$/i);
    expect(blobs[0].type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(blobs[0].size).toBeGreaterThan(0);
  });
});
