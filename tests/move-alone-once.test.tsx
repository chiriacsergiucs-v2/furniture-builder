// @vitest-environment jsdom
// N482 (user 2026-12-06): "Add a one-time toggle 'move alone' which appears when move is also on, so it moves
// separately". Move alone (ADR-251) now lasts one move: a drag, an arrow-key move or a Move to action. Move to honours
// it too, so the align-style buttons no longer drag the connected pieces along when it is on.
import 'fake-indexeddb/auto';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isConnected } from '@furniture-builder/core/connections';
import { placedBounds, type Project } from '@furniture-builder/core/project';
import { useDesign } from '../src/store/designStore';
import { moveAloneIsOn, takeMoveAlone, useMoveAlone } from '../src/store/useMoveAlone';
import { MoveToButtons } from '../src/ui/MoveTo';
import { moveToProject } from './fixtures/moveToProject';

const st = () => useDesign.getState();
const box = (p: Project, id: string) => placedBounds(p.items.find((i) => i.id === id)!);
const turnOn = () => {
  let set: (v: boolean) => void = () => {};
  function Grab() {
    set = useMoveAlone()[1];
    return null;
  }
  render(<Grab />);
  act(() => set(true));
};

/** p0 flush to the back wall at x 0; p1 beside it, connected; p1 selected. */
beforeEach(() => {
  takeMoveAlone();
  const p = moveToProject([
    { tpl: 'base-door', x: 0 },
    { tpl: 'base-door', x: 0 },
  ]);
  const w = box(p, 'p0').w;
  st().openProject({
    ...p,
    items: p.items.map((i) =>
      i.id === 'p1' ? { ...i, position: { ...i.position, x: w + 500 } } : i,
    ),
  });
  st().moveItemBy('p1', -500, 0, 1, { snapped: true });
  st().selectItems(['p0', 'p1']);
  expect(st().setConnected(true)).toBe('');
  expect(isConnected(st().project!, 'p0', 'p1')).toBe(true);
  st().selectItems(['p1']);
});
afterEach(cleanup);

describe('Move alone lasts one move (N482)', () => {
  it('taking it reads it once and turns it off', () => {
    turnOn();
    expect(takeMoveAlone()).toBe(true);
    expect(moveAloneIsOn()).toBe(false);
    expect(takeMoveAlone()).toBe(false);
  });

  it('Move to with alone moves the piece only; without it the neighbour comes along', () => {
    const p0 = box(st().project!, 'p0');
    expect(st().moveItemTo('p1', 'right', { alone: true })).toBeNull();
    expect(box(st().project!, 'p0')).toEqual(p0);
    expect(box(st().project!, 'p1').x).toBeGreaterThan(p0.x + p0.w);
  });

  it('Move to without alone carries the connected neighbour (ADR-168 unchanged)', () => {
    const p0 = box(st().project!, 'p0');
    expect(st().moveItemTo('p1', 'right')).toBeNull();
    expect(box(st().project!, 'p0').x).toBeGreaterThan(p0.x);
  });

  it('the Move to group shows Move alone for a connected piece; one tap uses it and turns it off', async () => {
    const user = userEvent.setup();
    render(<MoveToButtons id="p1" />);
    const toggle = screen.getByRole('checkbox', { name: 'Move alone' }) as HTMLInputElement;
    expect(toggle.checked).toBe(false);
    await user.click(toggle);
    expect(toggle.checked).toBe(true);
    const p0 = box(st().project!, 'p0');
    await user.click(screen.getByRole('button', { name: /right/i }));
    expect(box(st().project!, 'p0')).toEqual(p0);
    // Used once, then off; the piece let go of its neighbour, so the toggle has nothing left to do and goes.
    expect(moveAloneIsOn()).toBe(false);
    expect(isConnected(st().project!, 'p0', 'p1')).toBe(false);
    expect(screen.queryByRole('checkbox', { name: 'Move alone' })).toBeNull();
  });

  it('no Move alone for a piece with nothing connected', () => {
    st().openProject(moveToProject([{ tpl: 'base-door', x: 0 }]));
    render(<MoveToButtons id="p0" />);
    expect(screen.queryByRole('checkbox', { name: 'Move alone' })).toBeNull();
  });
});
