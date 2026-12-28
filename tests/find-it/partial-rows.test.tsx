// @vitest-environment jsdom
// Find-it for the drawing and editor rows that were still "find-it pending" (N154, N287, N288, N367 to N371, N563,
// N581, N636), in jsdom (ADR-108): from the bare app, by role and visible text, at 1280 and 390 px. The size tags,
// divider handles, "Fill this space" and problem pins are phone tools (ADR-284 to ADR-288).
import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  composePanel,
  openSheet,
  PHONE_WIDTH,
  projectWithTwoPieces,
  renderApp,
  selectRows,
  skipHints,
  WIDTHS,
} from './setup';

type User = Awaited<ReturnType<typeof renderApp>>['user'];

/** New single piece › the first item named `name`, in Compose. */
async function freshPiece(user: User, name: RegExp = /^Base cabinet, doors: 1 door/) {
  await user.click(await screen.findByRole('button', { name: 'New single piece' }));
  const dlg = await screen.findByRole('dialog', { name: 'Start something new' });
  await user.click(within(dlg).getAllByRole('button', { name })[0]);
  await user.click(await screen.findByRole('radio', { name: 'Compose' }));
  await skipHints(user);
}

const store = async () => (await import('../../src/store/designStore')).useDesign;
const spaces = () => screen.getAllByRole('button', { name: / space, \d+ by \d+ mm$/ });
/** Selects the drawn space `i` with Enter (the tap path; jsdom has no SVG geometry, ADR-269). */
async function enterSpace(user: User, i = 0) {
  spaces()[i].focus();
  await user.keyboard('{Enter}');
}
/** The root interior split into two parts side by side, and the root selected. */
async function splitRoot() {
  const useDesign = await store();
  const { changeKind } = await import('@furniture-builder/core/design');
  const p = useDesign.getState().design.product;
  if (p.kind !== 'cabinet') throw new Error('cabinet expected');
  const id = p.params.interior.id;
  act(() => {
    useDesign.getState().updateSpace(id, (s) => changeKind(s, 'split'));
    useDesign.getState().select(id);
  });
  return id;
}

afterEach(() => vi.unstubAllGlobals());

describe.each(WIDTHS)('editor rows at %ipx (find-it)', (width) => {
  const phone = width === PHONE_WIDTH;

  it('N154: a grouped selection aligns as one block; two blocks cannot distribute', async () => {
    const { user } = await renderApp(width);
    await projectWithTwoPieces(user);
    await openSheet(user);
    await user.click(within(composePanel()).getByRole('button', { name: 'Add a piece' }));
    const list = await screen.findByRole('dialog', { name: 'Add a piece' });
    await user.click(within(list).getAllByRole('button', { name: /Base cabinet, doors/ })[0]);
    await openSheet(user);
    await selectRows(user, [1, 2]);
    await openSheet(user);
    await user.click(screen.getByRole('button', { name: /^Group$/ }));
    await selectRows(user, [0, 1, 2]);
    await openSheet(user);
    const useDesign = await store();
    const gap = () => {
      const [, one, two] = useDesign.getState().project!.items;
      return [two.position.x - one.position.x, two.position.z - one.position.z];
    };
    const before = gap();
    const align = screen.getByRole('group', { name: 'Align to the first selected piece' });
    await user.click(within(align).getByRole('button', { name: 'Align left' }));
    expect(gap()).toEqual(before);
    // Two blocks (the lone piece and the group) are too few to distribute.
    await user.click(within(align).getByRole('button', { name: 'Distribute evenly' }));
    expect(screen.getByText(/^Distribute needs three /)).toBeTruthy();
  });

  it('N287, N288: Pin the drawer, Edit inside this space and the focus strength', async () => {
    const { user } = await renderApp(width);
    await freshPiece(user);
    await splitRoot();
    await openSheet(user);
    const pin = await screen.findByRole('button', { name: 'Pin the drawer' });
    await user.click(pin);
    expect(screen.getByText(/^Pinned: /)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Edit inside this space' }));
    expect(screen.queryByRole('button', { name: 'Edit inside this space' })).toBeNull();
    const focus = screen.getByRole('button', { name: /^Focus: / });
    const before = focus.textContent;
    await user.click(focus);
    expect(screen.getByRole('button', { name: /^Focus: / }).textContent).not.toBe(before);
  });

  it('N367, N368: depth and part size tags; a divider moves by the arrow keys in one undo step', async () => {
    const { user } = await renderApp(width);
    await freshPiece(user);
    await splitRoot();
    const drawing = screen.getByRole('region', { name: 'Drawing' });
    if (!phone) {
      expect(within(drawing).queryByRole('button', { name: /^Depth \d+ mm$/ })).toBeNull();
      expect(within(drawing).queryByRole('slider', { name: 'Divider 1 of 1' })).toBeNull();
      return;
    }
    expect(within(drawing).getByRole('button', { name: /^Depth \d+ mm$/ })).toBeTruthy();
    await enterSpace(user);
    expect(
      within(drawing).getAllByRole('button', { name: /^(Width|Height) \d+ mm$/ }).length,
    ).toBeGreaterThan(2);
    const useDesign = await store();
    const before = useDesign.getState().design;
    const divider = within(drawing).getByRole('slider', { name: 'Divider 1 of 1' });
    divider.focus();
    await user.keyboard('{ArrowRight}');
    expect(useDesign.getState().design).not.toBe(before);
    act(() => useDesign.getState().undo());
    expect(useDesign.getState().design).toEqual(before);
  });

  it('N369: Fill this space over an empty selected space', async () => {
    const { user } = await renderApp(width);
    await freshPiece(user);
    await splitRoot();
    const useDesign = await store();
    const { changeKind } = await import('@furniture-builder/core/design');
    const leaf = useDesign.getState().model.spaces.find((s) => s.leaf && s.view !== 'side')!.nodeId;
    const box = { left: 0, top: 0, width: 300, height: 300, right: 300, bottom: 300, x: 0, y: 0 };
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(box as DOMRect);
    act(() => {
      useDesign.getState().updateSpace(leaf, (s) => changeKind(s, 'empty'));
      useDesign.getState().select(leaf);
    });
    if (!phone) return expect(screen.queryByRole('group', { name: 'Fill this space' })).toBeNull();
    const picks = await screen.findByRole('group', { name: 'Fill this space' });
    await user.click(within(picks).getByRole('button', { name: 'Shelves' }));
    expect(screen.queryByRole('group', { name: 'Fill this space' })).toBeNull();
  });

  it('N370: a problem pin names the problem and opens Checks', async () => {
    const { user } = await renderApp(width);
    await freshPiece(user);
    const useDesign = await store();
    const { changeKind } = await import('@furniture-builder/core/design');
    const p = useDesign.getState().design.product;
    if (p.kind !== 'cabinet') throw new Error('cabinet expected');
    const id = p.params.interior.id;
    act(() => {
      useDesign.getState().updateSpace(id, (s) => changeKind(s, 'drawers'));
      useDesign.getState().updateSpace(id, (s) => (s.kind === 'drawers' ? { ...s, count: 40 } : s));
    });
    const pins = screen.queryAllByRole('button', { name: /^Problem: / });
    if (!phone) return expect(pins).toHaveLength(0);
    await user.click(pins[0]);
    const callout = screen.getByRole('dialog', { name: 'Problem and repairs' });
    expect(within(callout).getByRole('button', { name: 'Select it' })).toBeTruthy();
    await user.click(within(callout).getByRole('button', { name: 'Open Checks' }));
    expect(screen.getByRole('tab', { name: /^Checks/ }).getAttribute('aria-selected')).toBe('true');
  });

  it('N371: with Parts open, each drawn front shows its cut size', async () => {
    const { user } = await renderApp(width);
    await freshPiece(user);
    if (!phone) return;
    await openSheet(user);
    await user.click(within(composePanel()).getByRole('button', { name: 'Parts' }));
    const drawing = screen.getByRole('region', { name: 'Drawing' });
    await waitFor(() =>
      expect(within(drawing).getAllByText(/^\d+×\d+$/).length).toBeGreaterThan(0),
    );
  });

  it('N563: V17 no empty Parts chips with no piece selected', async () => {
    const { user } = await renderApp(width);
    await projectWithTwoPieces(user);
    const useDesign = await store();
    act(() => useDesign.getState().selectItem(null));
    await user.click(await screen.findByRole('button', { name: 'Material' }));
    const dlg = await screen.findByRole('dialog', { name: 'Material' });
    expect(within(dlg).queryByRole('group', { name: 'Parts' })).toBeNull();
  });

  it('N636: Boards, sheets and saw cut has Add a board', async () => {
    const { user } = await renderApp(width);
    await freshPiece(user);
    await user.click(await screen.findByRole('button', { name: 'Settings' }));
    const settings = await screen.findByRole('dialog');
    await user.click(within(settings).getByText('Boards, sheets and saw cut'));
    await user.click(within(settings).getByRole('button', { name: 'Add a board' }));
    expect(within(settings).getByDisplayValue('New board')).toBeTruthy();
  });
});
