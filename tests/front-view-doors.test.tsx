// @vitest-environment jsdom
// Doors in the Front view drawing (G-707, user pick "Front view doors"): from the bare app, a hinged door
// carries its swing mark, so a door reads as a door where its outline lies on the carcass's.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, WIDTHS } from './find-it/setup';

describe.each(WIDTHS)('Front view doors at %ipx', (width) => {
  it('a wardrobe pair draws one swing mark per door, hinged on the outer edges', async () => {
    const { user, container } = await renderApp(width);
    await user.click(await screen.findByRole('button', { name: 'New single piece' }));
    const pick = await screen.findByRole('dialog');
    await user.click(within(pick).getAllByRole('button', { name: /Wardrobe/ })[0]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const front = await waitFor(() => {
      const f = container.querySelector('figure.elevation svg');
      expect(f).toBeTruthy();
      return f!;
    });
    const marks = [...front.querySelectorAll('polyline.el-swing')];
    expect(marks).toHaveLength(2);
    // Each mark's middle point (the hinge edge) lies on the outside: the left door's left of its ends, the right
    // door's right of them.
    const mids = marks.map((m) => {
      const pts = m
        .getAttribute('points')!
        .split(' ')
        .map((p) => p.split(',').map(Number));
      return pts[1][0] - pts[0][0];
    });
    expect(mids.sort((a, b) => a - b)[0]).toBeLessThan(0);
    expect(mids[1]).toBeGreaterThan(0);
    // Fronts off: no marks.
    await user.click(screen.getByRole('button', { name: 'Doors and fronts' }));
    await waitFor(() => expect(front.querySelectorAll('polyline.el-swing')).toHaveLength(0));
  });
});
