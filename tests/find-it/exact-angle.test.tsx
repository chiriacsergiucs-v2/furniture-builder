// @vitest-environment jsdom
// Find-it for the typed rotation brought back behind a link (ADR-121, G-311), in jsdom (ADR-108): the selected piece's
// Position group shows "Exact angle…" and no Rotation (°) field; a tap reveals the field, and typing 30 stores 30°.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  composePanel,
  openSheet,
  projectWithTwoPieces,
  renderApp,
  selectRows,
  WIDTHS,
} from './setup';

describe.each(WIDTHS)('exact angle at %ipx (find-it, ADR-121, G-311)', (width) => {
  it('bare app → project → piece selected → Exact angle… → 30° stored', async () => {
    const { user } = await renderApp(width);
    await projectWithTwoPieces(user);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await openSheet(user);
    await selectRows(user, [0], false);

    const card = within(composePanel()).getByRole('region', { name: /^Selected piece: / });
    const position = within(card)
      .getByText('Position', { selector: 'summary' })
      .closest('details')!;
    expect(position.open).toBe(true);

    // Folded by default: the card looks as before, with only the link.
    expect(within(card).queryByLabelText('Rotation (°)')).toBeNull();
    await user.click(within(position).getByRole('button', { name: 'Exact angle…' }));
    expect(within(position).queryByRole('button', { name: 'Exact angle…' })).toBeNull();

    const field = within(position).getByLabelText('Rotation (°)');
    await user.clear(field);
    await user.type(field, '30{Enter}');

    const { useDesign } = await import('../../src/store/designStore');
    const { rotationOf } = await import('@furniture-builder/core/projectMove');
    await waitFor(() => {
      const s = useDesign.getState();
      const item = s.project!.items.find((i) => i.id === s.selectedItemId)!;
      expect(rotationOf(item)).toBe(30);
    });
  });
});
