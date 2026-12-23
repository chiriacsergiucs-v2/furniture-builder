// @vitest-environment jsdom
// Find-it for ADR-321 at 1280 and 390 px: Settings → "Top made of" → None leaves the cabinet with no top, hides the
// top joint.
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, WIDTHS } from './setup';

describe.each(WIDTHS)('cabinet with no top at %ipx (find-it, ADR-321)', (width) => {
  it('"Top made of" → None removes the top', async () => {
    const app = await renderApp(width);
    await app.user.click(await screen.findByRole('button', { name: 'New single piece' }));
    await app.user.click(
      within(await screen.findByRole('dialog')).getAllByRole('button', { name: /Sideboard/ })[0],
    );
    await app.user.click(await screen.findByRole('button', { name: 'Settings' }));
    await screen.findByRole('heading', { name: 'Whole cabinet' });
    const joints = screen.getAllByRole('radiogroup', { name: 'Top' }).length;
    await app.user.click(
      within(screen.getByRole('radiogroup', { name: 'Top made of' })).getByRole('radio', {
        name: 'None',
      }),
    );
    const { useDesign } = await import('../../src/store/designStore');
    const params = (
      useDesign.getState().design.product as unknown as { params: Record<string, unknown> }
    ).params;
    expect(params.topKind).toBe('none');
    expect(useDesign.getState().design.schemaVersion).toBe(19);
    const roles = useDesign.getState().model.panels.map((x) => x.role);
    expect(roles).not.toContain('top');
    expect(roles).not.toContain('rail');
    expect(screen.queryAllByRole('radiogroup', { name: 'Top' })).toHaveLength(joints - 1);
  });
});
