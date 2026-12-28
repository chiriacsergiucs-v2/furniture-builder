// @vitest-environment jsdom
// G-760: during a template edit, the saved piece the edit returns to cannot be deleted from Projects.
import { describe, expect, it } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import { renderApp, WIDTHS } from './setup';

describe.each(WIDTHS)('deleting what a template edit returns to, at %i px', (width) => {
  it('is refused with the reason, and the piece stays', async () => {
    const { user } = await renderApp(width);
    const { useDesign } = await import('../../src/store/designStore');
    const { listDesigns } = await import('../../src/persist/db');
    const { findFamily } = await import('@furniture-builder/core/catalog');
    const { shadowOf } = await import('@furniture-builder/core/catalog/local');
    await act(async () => {
      useDesign.getState().updateCabinet({ height: 1500 });
    });
    await waitFor(async () => expect(await listDesigns()).toHaveLength(1));
    const [saved] = await listDesigns();
    const draft = shadowOf(findFamily('bookcase')!);
    await act(async () => {
      useDesign.getState().editTemplateVariant(draft, draft.family.variants[0].id);
    });
    await user.click(screen.getAllByRole('link', { name: /^Projects/ })[0]);
    const main = await screen.findByRole('main', { name: 'Projects' });
    const direct = () => within(main).queryByRole('button', { name: `Delete ${saved.name}` });
    const menu = () => within(main).queryByLabelText(`Actions for ${saved.name}`);
    await waitFor(() => expect(direct() ?? menu()).not.toBeNull());
    const button = direct();
    if (button) await user.click(button);
    else {
      await user.click(menu()!);
      await user.click(within(main).getByRole('button', { name: 'Delete' }));
    }
    const alert = await screen.findByRole('alert');
    within(alert).getByText(/cannot be deleted while you edit a template/);
    expect(await listDesigns()).toHaveLength(1);
  });
});
