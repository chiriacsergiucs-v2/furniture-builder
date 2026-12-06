// @vitest-environment jsdom
// Find-it for the phone canvas editor (ADR-283, ADR-290, ADR-295) at the app default, in jsdom (ADR-108; MU-05,
// testing-audit.md section 6.1): from the bare app, no device flag set, by role and visible text. At 390 px a first
// visit opens the canvas editor: its first-run hints, the selection path, the edit bar, the card opened from Edit with
// its jump index, Find an action, Esc and Up one level, and the More switch back to the sheet. At 1280 px the same
// default shows no canvas editor (phones only).
//
// Rows of tools/canvas-editor/find-it.mjs that jsdom cannot observe (no layout, no CSS, no SVG geometry), browser only:
// - "no sheet: card hidden", "Esc closes the open card", "a tap on empty drawing closes the card": the card is shown or
//   hidden by CSS and stays in the page either way, so here the card's state is read from Edit's aria-expanded instead
//   (the peek row is checked here: it carries the `hidden` attribute);
// - "block … shows in the panel" as visible (`:visible`) and "no folded group in the panel": here the block titles are
//   only found as text;
// - "selected space in sight with the card compact / tall" and "card points at the selection": boxes;
// - a pointer tap on a space or on empty drawing: the drawing's tap needs SVG geometry (`getScreenCTM`), so the space is
//   selected here with Enter, the same tap path (ADR-269);
// - "edit bar and ladder buttons are at least 44 px" and "no horizontal page scroll";
// - the 360 px run (the same code path as 390 px here, since jsdom has no layout).
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { composePanel, PHONE_WIDTH, renderApp, WIDTHS } from './setup';

type User = Awaited<ReturnType<typeof renderApp>>['user'];

/** Bare app → New single piece → Chest of drawers: the piece editor. */
async function newChest(user: User) {
  await user.click(await screen.findByRole('button', { name: 'New single piece' }));
  await user.click(
    within(await screen.findByRole('dialog')).getAllByRole('button', {
      name: /Chest of drawers/,
    })[0],
  );
  await screen.findByRole('complementary', { name: 'Compose' });
}

/** Closes the first-run hints (ADR-289) with Skip when they show. */
async function skipHints(user: User) {
  const hints = await screen.findByRole('dialog', { name: 'Getting started' });
  await user.click(within(hints).getByRole('button', { name: 'Skip' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Getting started' })).toBeNull());
}

/**
 * The sheet's peek row button: the panel's expanding button named by its text (the project or the selection), not by a
 * label as the card's height button and the info buttons are.
 */
const peekRow = () =>
  within(composePanel())
    .queryAllByRole('button')
    .filter((b) => b.hasAttribute('aria-expanded') && !b.hasAttribute('aria-label'));

/** The ladder's ↑ on the drawing (the panel has its own Up one level once a space is selected). */
const ladderUp = () =>
  within(screen.getByRole('region', { name: 'Drawing' })).getByRole('button', {
    name: 'Up one level',
  });

const bar = () => screen.getByRole('toolbar', { name: 'Editor bar' });
const editButton = () => within(bar()).getByRole('button', { name: /^Edit/ });
const crumbs = () =>
  within(screen.getByRole('navigation', { name: 'Selection path' }))
    .getAllByRole('button')
    .map((b) => b.textContent);

/**
 * Selects the first space of the drawing from the keyboard (Enter on the space, the same tap path, ADR-269) until the
 * path reads piece › space: the first tap selects the piece, the next the space inside it (ADR-083).
 */
async function tapSpace(user: User) {
  for (let n = 0; n < 3 && crumbs().length < 2; n++) {
    screen.getAllByRole('button', { name: / space, \d+ by \d+ mm$/ })[0].focus();
    await user.keyboard('{Enter}');
  }
  await waitFor(() => expect(crumbs()).toHaveLength(2));
}

describe.each(WIDTHS)(
  'canvas editor at the app default at %ipx (find-it, ADR-290, MU-05)',
  (width) => {
    it('a first visit opens the canvas editor on a phone only', async () => {
      const { user } = await renderApp(width);
      await newChest(user);
      if (width === PHONE_WIDTH) {
        await skipHints(user);
        expect(bar()).toBeTruthy();
        expect(within(bar()).getByRole('button', { name: 'Find an action' })).toBeTruthy();
        expect(editButton().getAttribute('aria-expanded')).toBe('false');
        expect(screen.getByRole('navigation', { name: 'Selection path' })).toBeTruthy();
        expect(ladderUp()).toBeTruthy();
        // The card's head is there and the sheet's peek row is hidden (`hidden`, so out of the accessibility tree).
        expect(within(composePanel()).getByRole('button', { name: 'Taller card' })).toBeTruthy();
        expect(peekRow()).toEqual([]);
      } else {
        expect(screen.queryByRole('dialog', { name: 'Getting started' })).toBeNull();
        expect(screen.queryByRole('toolbar', { name: 'Editor bar' })).toBeNull();
        expect(screen.queryByRole('navigation', { name: 'Selection path' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Taller card' })).toBeNull();
      }
    });
  },
);

describe('canvas editor at the app default at 390px (find-it, ADR-283, ADR-295, MU-05)', () => {
  it('a space tap: the path reads piece › space; Edit opens the card with its blocks and jump index', async () => {
    const { user } = await renderApp(PHONE_WIDTH);
    await newChest(user);
    await skipHints(user);
    await tapSpace(user);
    expect(crumbs()[0]).toBe('Chest of drawers');
    expect(editButton().textContent).toContain(crumbs()[1]);

    await user.click(editButton());
    expect(editButton().getAttribute('aria-expanded')).toBe('true');
    const panel = composePanel();
    for (const block of [
      'Divide this space',
      'Contents',
      'Doors and handles',
      'Layouts',
      'Results',
    ])
      expect(within(panel).getAllByText(block).length).toBeGreaterThan(0);
    const jump = within(panel).getByRole('combobox', { name: 'Jump to section' });
    const offered = within(jump)
      .getAllByRole('option', { hidden: true })
      .filter((o) => !(o as HTMLOptionElement).disabled)
      .map((o) => o.textContent);
    for (const want of ['Overview', 'Contents', 'Results']) expect(offered).toContain(want);
    // The card's height: Taller, then Shorter; the arrow keys step it too.
    await user.click(within(panel).getByRole('button', { name: 'Taller card' }));
    const shorter = within(panel).getByRole('button', { name: 'Shorter card' });
    expect(shorter.getAttribute('aria-expanded')).toBe('true');
    shorter.focus();
    await user.keyboard('{ArrowDown}');
    expect(within(panel).getByRole('button', { name: 'Taller card' })).toBeTruthy();
    // The Results block opens each output.
    for (const out of ['Parts', 'Sheets', 'Hardware', 'Assembly', 'Shopping'])
      expect(within(panel).getByRole('button', { name: out })).toBeTruthy();
  });

  it('Esc closes the card and keeps the level; Close the card collapses Edit; Up one level and Esc agree', async () => {
    const { user } = await renderApp(PHONE_WIDTH);
    await newChest(user);
    await skipHints(user);
    await tapSpace(user);
    const before = crumbs();
    await user.click(editButton());
    await user.keyboard('{Escape}');
    await waitFor(() => expect(editButton().getAttribute('aria-expanded')).toBe('false'));
    expect(crumbs()).toEqual(before);

    await user.click(editButton());
    await user.click(within(composePanel()).getByRole('button', { name: 'Close the card' }));
    expect(editButton().getAttribute('aria-expanded')).toBe('false');

    await user.click(ladderUp());
    const afterUp = crumbs();
    expect(afterUp).toHaveLength(1);
    await tapSpace(user);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(crumbs()).toEqual(afterUp));
  });

  it('Find an action opens its search from the edit bar', async () => {
    const { user } = await renderApp(PHONE_WIDTH);
    await newChest(user);
    await skipHints(user);
    await user.click(within(bar()).getByRole('button', { name: 'Find an action' }));
    const find = await screen.findByRole('dialog', { name: 'Find an action' });
    expect(
      within(find).getByRole('searchbox', { name: 'Search actions and features' }),
    ).toBeTruthy();
    await user.click(within(find).getByRole('button', { name: 'Close' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Find an action' })).toBeNull(),
    );
  });

  it('More › Canvas editor (preview) reads on and switches to the sheet, then back', async () => {
    const { user } = await renderApp(PHONE_WIDTH);
    await newChest(user);
    await skipHints(user);
    await user.click(screen.getByLabelText('More'));
    const sw = await screen.findByRole('button', { name: /Canvas editor \(preview\)/ });
    expect(sw.getAttribute('aria-pressed')).toBe('true');
    expect(sw.textContent).toContain('on: edit on the drawing');
    await user.click(sw);
    await waitFor(() => expect(screen.queryByRole('toolbar', { name: 'Editor bar' })).toBeNull());
    expect(screen.queryByRole('navigation', { name: 'Selection path' })).toBeNull();
    // The sheet's peek row is back.
    expect(peekRow()).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Taller card' })).toBeNull();
    await user.click(screen.getByLabelText('More'));
    await user.click(await screen.findByRole('button', { name: /Canvas editor \(preview\)/ }));
    expect(await screen.findByRole('toolbar', { name: 'Editor bar' })).toBeTruthy();
  });
});
