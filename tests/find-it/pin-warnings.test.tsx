// @vitest-environment jsdom
// Find-it for N600 and G-741, in jsdom (ADR-108): a board with shelf-pin holes warns that boards drilled from an older
// cut list will not match, in Parts and in Assembly.
import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { printedSheet, renderApp, WIDTHS } from './setup';

const WARNING = /Shelf-pin hole positions have changed/;
// Printed sheets are in Romanian by default (ADR-157).
const PRINT_WARNING = /Pozițiile găurilor pentru suporți de raft s-au schimbat/;

// jsdom has no print dialog and no font set.
beforeEach(() => {
  window.print = () => {};
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { load: () => Promise.resolve([]), ready: Promise.resolve() },
  });
});

describe.each(WIDTHS)('shelf-pin warning at %ipx (find-it, N600)', (width) => {
  it('Base cabinet › Edit the interior › Adjustable, on shelf pins › Parts, Assembly and the printed sheet warn', async () => {
    const { user } = await renderApp(width);
    await user.click(await screen.findByRole('button', { name: 'New single piece' }));
    const picker = await screen.findByRole('dialog');
    const item = /^Base cabinet, doors: 1 door \+ shelf/;
    await user.click(within(picker).getAllByRole('button', { name: item })[0]);
    await user.click(await screen.findByRole('radio', { name: 'Compose' }));
    await user.click(screen.getByRole('button', { name: /^Edit the interior/ }));
    const pins = screen.getByRole('checkbox', {
      name: 'Adjustable, on shelf pins',
    }) as HTMLInputElement;
    if (!pins.checked) await user.click(pins);

    const results = screen.getByRole('region', { name: 'Results' });
    await user.click(within(results).getByRole('tab', { name: /^Parts/ }));
    expect(within(results).getByText(WARNING)).toBeTruthy();
    await user.click(within(results).getByRole('button', { name: 'Print' }));
    expect((await printedSheet()).textContent).toMatch(PRINT_WARNING);
    await user.click(within(results).getByRole('tab', { name: /^Assembly/ }));
    expect((await within(results).findAllByText(WARNING)).length).toBeGreaterThan(0);
  });
});
