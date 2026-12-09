// @vitest-environment jsdom
// Find-it for G-708 (mobile review 2026-12-09, F8; user pick "open on Front"): with WebGL, a single piece opened on a
// phone starts on Front; on a desktop it starts on 3D as before (N501), and a project on a phone still opens on 3D.
// jsdom has no WebGL, so a stand-in context lets 3D be chosen (the viewer itself is mocked in setup.tsx).
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PHONE_WIDTH, renderApp, startNew, WIDTHS } from './setup';

const withWebgl = () => {
  HTMLCanvasElement.prototype.getContext = ((k: string) =>
    k.startsWith('webgl') ? {} : null) as never;
};

const checked = (name: string) =>
  within(screen.getByRole('region', { name: 'Drawing' }))
    .getByRole('radio', { name })
    .getAttribute('aria-checked');

describe.each(WIDTHS)('the view a piece opens on at %ipx (find-it, G-708)', (width) => {
  it('a new single piece opens on Front on a phone and on 3D on a desktop', async () => {
    const { user } = await renderApp(width, { seed: withWebgl });
    await user.click(await screen.findByRole('button', { name: 'New single piece' }));
    const dlg = await screen.findByRole('dialog', { name: 'Start something new' });
    await user.click(
      within(dlg).getAllByRole('button', { name: /Base cabinet, doors: 1 door/ })[0],
    );
    await screen.findByRole('complementary', { name: 'Compose' });
    const phone = width === PHONE_WIDTH;
    await waitFor(() => expect(checked('Front')).toBe(phone ? 'true' : 'false'));
    expect(checked('3D')).toBe(phone ? 'false' : 'true');
    if (phone) expect(screen.queryAllByTestId('viewer3d')).toHaveLength(0);
    else expect(await screen.findAllByTestId('viewer3d')).toHaveLength(1);
  });

  it('a new project opens on 3D at both widths', async () => {
    const { user } = await renderApp(width, { seed: withWebgl });
    const start = await startNew(user);
    await user.click(within(start).getByRole('button', { name: /Project with several pieces/ }));
    await waitFor(() => expect(checked('3D')).toBe('true'));
    expect(checked('Plan')).toBe('false');
  });
});
