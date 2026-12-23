// @vitest-environment jsdom
// Find-it for the New-piece wizard as one live form (ADR-310), in jsdom (ADR-108): from the bare app, by role and
// visible text, at 390 and 1280 px. Flag off (opted in with `renderApp(width, { old: ['newWizard'] })`, MU-05): the step-by-step wizard as before. Flag on
// (the app default, no flag set): the
// sections by heading, every construction type created from the footer button, the strip's size and problem count, the
// type's cards and a later section's cards, the draft, a reopened piece's "Update piece" and Add to project.
// Layout (the sticky strip, no sideways scroll) is checked in the browser script `tools/wizard-rework/find-it.mjs`.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ru_shell } from '@furniture-builder/i18n/ru/shell';
import { renderApp, startNewWith, WIDTHS } from './setup';

type User = Awaited<ReturnType<typeof renderApp>>['user'];

const TYPES = [
  /^Cabinet \(closed box\)/,
  /^Open shelving/,
  /^Wardrobe/,
  /^Bed/,
  /^Table/,
  /^Bench/,
  /^Desk/,
];

/** The bare app with the one-form wizard: the app default since ADR-310, so no flag is set (MU-05). */
const renderWithForm = (width: number) => renderApp(width);

/** ⋯ › New… › New piece, step by step. */
const openWizard = (user: User) => startNewWith(user, /New piece, step by step/, 'New piece');

/** The form's section titled `name`. */
const section = (wiz: HTMLElement, name: string) => within(wiz).getByRole('region', { name });

const closed = (name: string | RegExp) =>
  waitFor(() => expect(screen.queryByRole('dialog', { name })).toBeNull());

describe.each(WIDTHS)('New-piece wizard as one form at %ipx (find-it, ADR-310)', (width) => {
  it('flag off: the step-by-step wizard as before; the More switch reads off', async () => {
    const { user } = await renderApp(width, { old: ['newWizard'] });
    const wiz = await openWizard(user);
    expect(within(wiz).getByRole('list', { name: 'Wizard steps' })).toBeTruthy();
    expect(within(wiz).getByRole('button', { name: 'Next' })).toBeTruthy();
    expect(within(wiz).queryByRole('list', { name: 'Jump to section' })).toBeNull();
    await user.click(within(wiz).getByRole('button', { name: 'Close' }));
    await closed('New piece');
    await user.click(screen.getByLabelText('More'));
    const sw = await screen.findByRole('button', { name: /New piece form \(preview\)/ });
    expect(sw.getAttribute('aria-pressed')).toBe('false');
    expect(sw.textContent).toContain('off: the step-by-step wizard');
    // The switch turns the form on for the next wizard.
    await user.click(sw);
    const form = await openWizard(user);
    expect(within(form).getByRole('list', { name: 'Jump to section' })).toBeTruthy();
    expect(ru_shell['New piece form (preview)']).toBe('Форма нового изделия (предпросмотр)');
  });

  it('flag on: every type renders as sections and is created from the footer', async () => {
    const { user } = await renderWithForm(width);
    for (const type of TYPES) {
      const wiz = await openWizard(user);
      expect(within(wiz).queryByRole('button', { name: 'Next' })).toBeNull();
      const create = within(wiz).getByRole('button', { name: 'Create piece' });
      // In the footer from the start, off until a type is chosen.
      expect(create).toHaveProperty('disabled', true);
      expect(section(wiz, 'Type')).toBeTruthy();
      await user.click(within(section(wiz, 'Type')).getByRole('radio', { name: type }));
      const index = within(wiz).getByRole('list', { name: 'Jump to section' });
      const names = within(index)
        .getAllByRole('button')
        .map((b) => b.textContent?.replace(/^\d+/, ''));
      expect(names[0]).toBe('Type');
      expect(names[1]).toBe('Size');
      expect(names.at(-1)).toBe('Checks');
      // Every section of the index is a section of the form, found by its heading.
      for (const n of names) expect(within(wiz).getByRole('heading', { name: n })).toBeTruthy();
      expect(section(wiz, 'Checks')).toBeTruthy();
      expect(within(section(wiz, 'Checks')).getByText('No problems found.')).toBeTruthy();
      expect(create).toHaveProperty('disabled', false);
      await user.click(create);
      await closed('New piece');
    }
  }, 180_000);

  it('flag on: the strip, field problems, the cards, a later section’s cards, the jump index and the draft', async () => {
    const { user } = await renderWithForm(width);
    let wiz = await openWizard(user);
    const strip = within(wiz).getByRole('complementary', { name: 'Preview' });
    expect(within(strip).getByText('Choose a type to see the piece.')).toBeTruthy();
    // The untouched type only hints; "Use Cabinet (closed box)" takes the first type.
    expect(within(section(wiz, 'Type')).getByText('Choose a construction type.').className).toBe(
      'hint',
    );
    // Before a type is chosen nothing is counted or red (ADR-191, G-726); Checks still lists what is missing (ADR-008).
    expect(within(strip).getByRole('button', { name: 'Checks' }).className).not.toContain(
      'wz-count-error',
    );
    expect(within(section(wiz, 'Checks')).getByText('Choose a construction type.')).toBeTruthy();
    await user.click(within(wiz).getByRole('button', { name: 'Use Cabinet (closed box)' }));
    expect(document.activeElement).toBe(within(wiz).getByRole('heading', { name: 'Size' }));
    // The visible size line, plus a polite twin for screen readers once typing pauses.
    const sizeRe = /^\d+ × \d+ × \d+ mm · \d+ parts$/;
    const visible = within(strip)
      .getAllByText(sizeRe)
      .find((el) => !el.hasAttribute('aria-live'))!;
    const spoken = within(strip).getByRole('status');
    // The polite twin catches up once the answers settle, then holds while the user types.
    await waitFor(() => expect(spoken.textContent).toBe(visible.textContent), { timeout: 3000 });
    const said = spoken.textContent;
    const depth = within(section(wiz, 'Size')).getByRole('textbox', { name: /^Depth/ });
    await user.clear(depth);
    await user.type(depth, '400[Tab]');
    expect(visible.textContent).not.toBe(said);
    expect(spoken.textContent).toBe(said);
    await waitFor(() => expect(spoken.textContent).toBe(visible.textContent), { timeout: 3000 });
    expect(within(strip).getByRole('button', { name: 'No problems found.' })).toBeTruthy();

    // A size typo: one problem under the field, counted in the strip, listed under Checks; the commit waits.
    const widthBox = within(section(wiz, 'Size')).getByRole('textbox', { name: /^Width/ });
    await user.clear(widthBox);
    await user.type(widthBox, 'abc[Tab]');
    const message = 'Width must be a whole number from 200 to 3000 mm.';
    expect(widthBox.getAttribute('aria-invalid')).toBe('true');
    expect(within(section(wiz, 'Size')).getAllByText(message)).toHaveLength(1);
    expect(within(strip).getByRole('button', { name: 'Checks: 1 problem' }).className).toContain(
      'wz-count-error',
    );
    await user.click(within(strip).getByRole('button', { name: 'Checks: 1 problem' }));
    expect(document.activeElement).toBe(within(wiz).getByRole('heading', { name: 'Checks' }));
    expect(within(section(wiz, 'Checks')).getByText(message)).toBeTruthy();
    expect(within(wiz).getByRole('button', { name: 'Create piece' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(within(wiz).getByText('Fix the problems listed under Checks first')).toBeTruthy();
    await user.clear(widthBox);
    await user.type(widthBox, '800[Tab]');
    expect(within(wiz).getByRole('button', { name: 'Create piece' })).toHaveProperty(
      'disabled',
      false,
    );

    // The type's cards sit under the type radios; using one fills the form and moves to the next open section.
    const typeCards = within(section(wiz, 'Type')).getByRole('region', {
      name: 'Suggested combinations',
    });
    const uses = within(typeCards).getAllByRole('button', { name: /^Use this: / });
    expect(uses.length).toBe(4);
    await user.click(
      within(typeCards).getByRole('button', {
        name: 'Use this: no dividers · 2 shelves · pair of doors · on a plinth',
      }),
    );
    expect(document.activeElement?.tagName).toBe('H3');
    expect(
      within(section(wiz, 'Doors'))
        .getByRole('radio', { name: 'Pair' })
        .getAttribute('aria-checked'),
    ).toBe('true');

    // A later section's cards are computed only when its disclosure opens.
    const dividers = section(wiz, 'Dividers');
    expect(within(dividers).queryByRole('region', { name: 'Suggested combinations' })).toBeNull();
    const more = within(dividers).getByRole('button', { name: 'Suggestions for this step' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    await user.click(more);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    const later = within(dividers).getByRole('region', { name: 'Suggested combinations' });
    const laterUses = within(later).getAllByRole('button', { name: /^Use this: / });
    expect(laterUses.length).toBeGreaterThan(0);
    await user.click(laterUses[laterUses.length - 1]);
    expect(within(dividers).queryByRole('region', { name: 'Suggested combinations' })).toBeNull();

    // The jump index moves the focus to a section's heading.
    const index = within(wiz).getByRole('list', { name: 'Jump to section' });
    await user.click(within(index).getByRole('button', { name: 'Base' }));
    expect(document.activeElement).toBe(within(wiz).getByRole('heading', { name: 'Base' }));
    // "Use defaults" on one section names it.
    expect(
      within(section(wiz, 'Base')).getByRole('button', { name: 'Use defaults: Base' }),
    ).toBeTruthy();

    // Closing keeps the answers as the session's draft; reopened, Continue where you left off brings them back.
    await user.click(within(wiz).getByRole('button', { name: 'Close' }));
    const ask = await screen.findByRole('dialog', { name: 'Confirm' });
    await user.click(within(ask).getByRole('button', { name: 'Close' }));
    await closed('New piece');
    wiz = await openWizard(user);
    expect(within(wiz).getByRole('button', { name: 'Start over' })).toBeTruthy();
    await user.click(within(wiz).getByRole('button', { name: 'Continue where you left off' }));
    expect(
      within(section(wiz, 'Type'))
        .getByRole('radio', { name: /^Cabinet \(closed box\)/ })
        .getAttribute('aria-checked'),
    ).toBe('true');
    expect(
      (within(section(wiz, 'Size')).getByRole('textbox', { name: /^Width/ }) as HTMLInputElement)
        .value,
    ).toBe('800');
    expect(ru_shell['Suggestions for this step']).toBe('Предложения для этого шага');
  }, 120_000);

  it('flag on: a reopened piece reads "Update piece"; a project’s Add a piece reads "Add to project"', async () => {
    const { user } = await renderWithForm(width);
    let wiz = await openWizard(user);
    await user.click(within(wiz).getByRole('radio', { name: /^Open shelving/ }));
    await user.click(within(wiz).getByRole('button', { name: 'Create piece' }));
    await closed('New piece');

    // Settings › Open in wizard: the notice, every answer, and "Update piece" in the footer.
    await user.click(await screen.findByRole('button', { name: 'Settings' }));
    const settings = await screen.findByRole('dialog', { name: /^Settings/ });
    await user.click(within(settings).getByRole('button', { name: 'Open in wizard' }));
    const reopened = await screen.findByRole('dialog', { name: /^Wizard: / });
    expect(within(reopened).getByText(/Reopened with the answers it was made from\./)).toBeTruthy();
    expect(
      within(section(reopened, 'Type'))
        .getByRole('radio', { name: /^Open shelving/ })
        .getAttribute('aria-checked'),
    ).toBe('true');
    expect(
      within(reopened).queryByRole('button', { name: 'Continue where you left off' }),
    ).toBeNull();
    const update = within(reopened).getByRole('button', { name: 'Update piece' });
    expect(update).toHaveProperty('disabled', false);
    await user.click(update);
    await closed(/^Wizard: /);

    // A project: Add a piece › New piece, step by step › Add to project adds the piece and keeps the project open.
    await user.click(screen.getByLabelText('More'));
    await user.click(await screen.findByRole('button', { name: /New…/ }));
    const start = await screen.findByRole('dialog', { name: 'Start something new' });
    await user.click(within(start).getByRole('button', { name: /Project with several pieces/ }));
    await user.click(await screen.findByRole('radio', { name: 'Compose' }));
    const side = screen.getByRole('complementary', { name: 'Compose' });
    await user.click(await screen.findByRole('button', { name: 'Add a piece' }));
    const list = await screen.findByRole('dialog', { name: 'Add a piece' });
    await user.click(within(list).getByRole('button', { name: /New piece, step by step/ }));
    wiz = await screen.findByRole('dialog', { name: 'New piece' });
    await user.click(within(wiz).getByRole('radio', { name: /^Desk/ }));
    await user.click(within(wiz).getByRole('button', { name: 'Add to project' }));
    await closed('New piece');
    expect(await within(side).findByRole('region', { name: /^Selected piece: / })).toBeTruthy();
    expect(within(side).getByRole('button', { name: 'All pieces (1)' })).toBeTruthy();
  }, 120_000);
});
