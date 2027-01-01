// @vitest-environment jsdom
// Find-it (ADR-108, ADR-308) at 1280 and 390 px: the reason a wall could not move belongs to that wall, and goes when
// another wall is selected.
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WIDTHS, projectWithRoom, renderApp } from './setup';

const REASON = 'A wall cannot move past the other walls.';
const pick = (n: number) => fireEvent.pointerDown(screen.getByText(`Tap to edit wall ${n}`));

describe.each(WIDTHS)('wall refusal at %ipx (find-it)', (width) => {
  it('is dropped when another wall is selected', async () => {
    const { user } = await renderApp(width);
    await projectWithRoom(user);
    pick(1);
    const handle = screen.getByRole('slider', { name: 'Move wall 1' });
    // 10 mm once, then 100 mm a step into the room: the last step would jump past the opposite wall, not onto it.
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    for (let i = 0; i < 200 && screen.queryAllByText(REASON).length === 0; i++)
      fireEvent.keyDown(handle, { key: 'ArrowDown', shiftKey: true });
    expect(screen.getAllByText(REASON).length).toBeGreaterThan(0);
    pick(2);
    expect(screen.getByRole('slider', { name: 'Move wall 2' })).toBeTruthy();
    expect(screen.queryAllByText(REASON)).toEqual([]);
  });
});
