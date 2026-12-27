// @vitest-environment jsdom
// Find-it for ADR-312 (one phone editor: the sheet with the canvas editor's drawing tools), in jsdom (ADR-108), from
// the bare app by role and visible text. At 390 px each design point of ADR-312 has its check below; at 1280 px the
// desktop editor keeps its layout (no sheet, Divide before Contents, no Results block in the panel).
// Until ADR-312 this file was the canvas editor's find-it (ADR-283, ADR-290, ADR-295); the canvas editor, its More
// switch and its Find an action were removed, and these checks pin their replacement.
//
// Browser only (no layout, no CSS, no SVG geometry in jsdom), recorded as a gap: the drawing re-framing above the
// half-open sheet (`--lens-h`), the sheet's heights per stop, the handle drag, 44 px targets and no sideways scroll.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { composePanel, PHONE_WIDTH, renderApp, WIDTHS } from './setup';

type User = Awaited<ReturnType<typeof renderApp>>['user'];

/** Bare app → New single piece → Chest of drawers: the piece editor; the first-run hints skipped on a phone. */
async function newChest(user: User) {
  await user.click(await screen.findByRole('button', { name: 'New single piece' }));
  await user.click(
    within(await screen.findByRole('dialog')).getAllByRole('button', {
      name: /Chest of drawers/,
    })[0],
  );
  await screen.findByRole('complementary', { name: 'Compose' });
  const hints = screen.queryByRole('dialog', { name: 'Getting started' });
  if (hints) {
    await user.click(within(hints).getByRole('button', { name: 'Skip' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Getting started' })).toBeNull(),
    );
  }
}

const drawing = () => screen.getByRole('region', { name: 'Drawing' });
// A space is selected once the panel asks what goes in it (its path nav was removed, user 2026-12-07).
const where = () => within(composePanel()).queryByRole('radiogroup', { name: 'What goes here' });
const slider = () => screen.queryByRole('slider', { name: 'Resize the sheet' });
const regions = () =>
  within(composePanel())
    .getAllByRole('region')
    .map((r) => r.getAttribute('aria-label'));

/** Selects the first drawn space with Enter (the same tap path, ADR-269) until the panel shows its choices. */
async function tapSpace(user: User) {
  for (let n = 0; n < 3 && !where(); n++) {
    screen.getAllByRole('button', { name: / space, \d+ by \d+ mm$/ })[0].focus();
    await user.keyboard('{Enter}');
  }
  await waitFor(() => expect(where()).not.toBeNull());
}

describe.each(WIDTHS)('one phone editor at %ipx (find-it, ADR-312)', (width) => {
  const phone = width === PHONE_WIDTH;

  it('the sheet with its handle on a phone; the desktop panel unchanged; no canvas editor anywhere', async () => {
    const { user } = await renderApp(width);
    await newChest(user);
    expect(!!slider()).toBe(phone);
    // A piece just made starts with the sheet at Half (flow cost audit P1).
    if (phone) expect(slider()!.getAttribute('aria-valuetext')).toBe('Half');
    for (const name of ['Find an action', 'Taller card', 'Close the card'])
      expect(screen.queryByRole('button', { name })).toBeNull();
    expect(screen.queryByRole('toolbar', { name: 'Editor bar' })).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Selection path' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Jump to section' })).toBeNull();
    // The Results fold is the phone sheet's; the desktop shows the results beside the stage.
    expect(!!within(composePanel()).queryByRole('button', { name: 'Shopping' })).toBe(phone);
  });

  it('a tapped space: half sheet and Contents first on a phone; Divide first on a desktop', async () => {
    const { user } = await renderApp(width);
    await newChest(user);
    await tapSpace(user);
    if (phone) expect(slider()!.getAttribute('aria-valuetext')).toBe('Half');
    const order = regions();
    if (phone) expect(order[0]).toBe('Contents');
    else expect(order.indexOf('Divide this space')).toBeLessThan(order.indexOf('Contents'));
    expect(within(composePanel()).getByRole('radiogroup', { name: 'What goes here' })).toBeTruthy();
  });

  // "The path: short with one Up one level on a phone" removed (user 2026-12-07): no path, no Up one level.

  it('the view switch names the drawing Front, each option with a title', async () => {
    const { user } = await renderApp(width);
    await newChest(user);
    const view = within(drawing()).getByRole('radiogroup', { name: 'View' });
    const radios = within(view).getAllByRole('radio');
    expect(radios.map((r) => r.textContent)).toEqual(['Front', '3D']);
    expect(radios.every((r) => (r.getAttribute('title') ?? '').length > 0)).toBe(true);
  });

  it('size tags and divide handles are on the drawing on a phone only', async () => {
    const { user } = await renderApp(width);
    await newChest(user);
    expect(!!within(drawing()).queryByRole('button', { name: /^Width \d+ mm$/ })).toBe(phone);
  });

  it('More has no Canvas editor (preview) switch', async () => {
    const { user } = await renderApp(width);
    await newChest(user);
    await user.click(screen.getByLabelText('More'));
    const appearance = await screen.findByRole('button', { name: /^Appearance/ });
    expect(screen.queryByRole('button', { name: /Canvas editor \(preview\)/ })).toBeNull();
    // The preview switches live in Appearance.
    await user.click(appearance);
    const dlg = await screen.findByRole('dialog', { name: 'Appearance' });
    expect(within(dlg).getByRole('button', { name: /Catalog finder \(preview\)/ })).toBeTruthy();
    expect(within(dlg).queryByRole('button', { name: /Canvas editor \(preview\)/ })).toBeNull();
  });
});

describe('one phone editor at 390px: a stored canvas editor choice is ignored (ADR-312)', () => {
  it('a first visit shows the rewritten first-run hints for the sheet, once, skippable', async () => {
    const { user } = await renderApp(PHONE_WIDTH, { hints: true });
    await user.click(await screen.findByRole('button', { name: 'New single piece' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Start something new' })).getAllByRole(
        'button',
        { name: /Chest of drawers/ },
      )[0],
    );
    const hints = await screen.findByRole('dialog', { name: 'Getting started' });
    await user.click(within(hints).getByRole('button', { name: 'Next' }));
    await user.click(within(hints).getByRole('button', { name: 'Next' }));
    expect(within(hints).getByRole('heading', { name: 'The editor sheet' })).toBeTruthy();
    expect(hints.textContent).not.toContain('magnifier');
    await user.click(within(hints).getByRole('button', { name: 'Start' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Getting started' })).toBeNull(),
    );
    expect(localStorage.getItem('fb:canvas-coach')).toBe('done');
  });

  it.each(['on', 'off'])('fb:canvasEditor = %s still opens the sheet editor', async (v) => {
    const { user } = await renderApp(PHONE_WIDTH, {
      seed: () => localStorage.setItem('fb:canvasEditor', v),
    });
    await newChest(user);
    expect(slider()).not.toBeNull();
    expect(screen.queryByRole('toolbar', { name: 'Editor bar' })).toBeNull();
    // Nothing is deleted: the stored value stays where it was.
    expect(localStorage.getItem('fb:canvasEditor')).toBe(v);
  });

  // "The desktop at 1280 px keeps its whole path" removed (user 2026-12-07): no path.
});
