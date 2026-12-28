// @vitest-environment jsdom
// Find-it for ADR-318 (N548) in jsdom (ADR-108), from the bare app at 1280 and 390 px: two pieces selected → Hang on
// wall rail hangs both with their backs set in by the rail gap (one undo step); Settings → Rail gap behind the back
// moves the hung pieces to the new gap, saved on the project (schemaVersion 25).
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PROJECT_SCHEMA } from '@furniture-builder/core/project';
import { composePanel, projectWithTwoPieces, renderApp, selectRows, WIDTHS } from './setup';

describe.each(WIDTHS)('wall-hung pieces on a rail at %ipx (find-it, ADR-318)', (width) => {
  it('Hang on wall rail, then Settings › Rail gap behind the back', async () => {
    const { user } = await renderApp(width);
    await projectWithTwoPieces(user);
    await selectRows(user, [0, 1]);
    const { useDesign } = await import('../../src/store/designStore');
    const card = within(composePanel()).getByRole('region', { name: /^2 pieces selected/ });
    const steps = useDesign.getState().projectPast.length;
    await user.click(within(card).getByRole('button', { name: 'Hang on wall rail' }));
    expect(await within(card).findByText('Hung on the wall rail: 2 pieces.')).toBeTruthy();
    expect(useDesign.getState().projectPast.length).toBe(steps + 1);
    const insets = () =>
      useDesign.getState().project!.items.map((it) => {
        const p = it.design.product;
        return p.kind === 'cabinet' ? [p.params.mount, p.params.back, p.params.backInset] : null;
      });
    expect(insets()).toEqual([
      ['wall', 'inset', 18],
      ['wall', 'inset', 18],
    ]);

    await user.click(screen.getByRole('button', { name: 'Settings' }));
    const settings = await screen.findByRole('dialog');
    const gap = within(settings).getByLabelText('Rail gap behind the back');
    await user.clear(gap);
    await user.type(gap, '22');
    await user.tab();
    await waitFor(() =>
      expect(insets()).toEqual([
        ['wall', 'inset', 22],
        ['wall', 'inset', 22],
      ]),
    );
    const p = useDesign.getState().project!;
    expect(p.settings?.railGap).toBe(22);
    expect(p.schemaVersion).toBe(PROJECT_SCHEMA);
  });
});
