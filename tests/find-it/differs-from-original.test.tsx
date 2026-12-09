// @vitest-environment jsdom
// Find-it for G-620 in jsdom (ADR-108): a catalog piece lists what it changed from the catalog item it was taken from,
// under its template line, as a folded "Differs from original (N)"; nothing shows while it changed nothing.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { addPiece, openSheet, renderApp, WIDTHS } from './setup';

describe.each(WIDTHS)('differs from original at %ipx (find-it, G-620)', (width) => {
  it('bare app → new project → catalog piece → edit its width → Differs from original (1) lists width', async () => {
    const { user } = await renderApp(width);
    await user.click(await screen.findByRole('button', { name: 'Create a new project' }));
    const create = await screen.findByRole('dialog');
    await user.click(within(create).getByRole('button', { name: 'Create project' }));
    const panel = await screen.findByRole('complementary', { name: 'Compose' });
    await openSheet(user, panel);
    await addPiece(user, /Base cabinet, doors: 1 door/, 'Base');
    await openSheet(user, panel);

    const card = await within(panel).findByRole('region', { name: /^Selected piece: / });
    // The template line: "From <template>, revision N".
    await within(card).findByText(
      (_, el) => el?.tagName === 'P' && /^\s*From .+, revision \d+/.test(el.textContent ?? ''),
    );
    // Not edited yet: no list.
    expect(within(card).queryByText(/^Differs from original/)).toBeNull();

    const field = within(card).getByLabelText('Width', { exact: true }) as HTMLInputElement;
    const next = String(Number(field.value) + 100);
    await user.clear(field);
    await user.type(field, `${next}{Enter}`);

    const summary = await within(card).findByText('Differs from original (1)');
    await user.click(summary);
    const list = within(card).getByRole('list', { name: 'Differs from original' });
    await waitFor(() => expect(within(list).getByText('width')).toBeTruthy());
  });
});
