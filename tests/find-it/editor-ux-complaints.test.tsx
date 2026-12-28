// @vitest-environment jsdom
// The phone editor complaints (docs/research/2026-12-06-editor-ux/02-parity.md), measured on the one phone editor that
// replaced the canvas editor and the sheet editor (ADR-312, user decision D5 2026-12-06 "Merge into one"), in jsdom
// (ADR-108) at 390 px. Until ADR-312 this file pinned both editors side by side; each complaint now pins the merged
// editor's answer, and every count here is a tap measured by driving the bare app.
//
// What counts as a tap: one `user.click`, or Enter on a drawn space (the drawing's tap needs SVG geometry in jsdom, so
// the space is selected with Enter, the same tap path, ADR-269). The piece is created first (New single piece ›
// "Base cabinet, doors: 1 door + shelf") and the first-run hints are skipped; neither is counted. "Shown" for a control
// in the sheet: the peek row reads aria-expanded=true. jsdom keeps the sheet in the page either way.
//
// Browser only (jsdom has no layout or CSS), recorded as gaps instead:
// - the drawing re-framing above the half-open sheet (`--lens-h`, a ResizeObserver) and the pixel heights of the rows;
// - the in-space picks "Fill this space" over an empty space (placed from getBoundingClientRect, so never drawn here);
// - the sheet handle's drag;
// - the drag and align bugs (owned elsewhere: packages/core/src/align.ts), not reproduced here.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { composePanel, PHONE_WIDTH, projectWithTwoPieces, renderApp } from './setup';

type User = Awaited<ReturnType<typeof renderApp>>['user'];

/** The bare app at 390 px. */
async function open(webgl = false) {
  return renderApp(PHONE_WIDTH, {
    // A WebGL stand-in, so the 3D view can be chosen (the viewer itself is mocked in setup.tsx).
    seed: webgl
      ? () => {
          HTMLCanvasElement.prototype.getContext = ((k: string) =>
            k.startsWith('webgl') ? {} : null) as never;
        }
      : undefined,
  });
}

/** Counts taps: one per click, one per Enter on a drawn space. */
function counter(user: User) {
  const c = {
    n: 0,
    async tap(el: HTMLElement) {
      c.n++;
      await user.click(el);
    },
    async enter(el: HTMLElement) {
      c.n++;
      el.focus();
      await user.keyboard('{Enter}');
    },
  };
  return c;
}

async function skipHints(user: User) {
  const hints = screen.queryByRole('dialog', { name: 'Getting started' });
  if (hints) {
    await user.click(within(hints).getByRole('button', { name: 'Skip' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Getting started' })).toBeNull(),
    );
  }
}

/** New single piece › Base cabinet, 1 door + shelf (not counted); skips the first-run hints. */
async function freshPiece(user: User) {
  await user.click(await screen.findByRole('button', { name: 'New single piece' }));
  const dlg = await screen.findByRole('dialog', { name: 'Start something new' });
  await user.click(within(dlg).getAllByRole('button', { name: /Base cabinet, doors: 1 door/ })[0]);
  await screen.findByRole('complementary', { name: 'Compose' });
  await skipHints(user);
}

/** The drawn spaces (the elevation's space buttons). */
const spaces = () => screen.getAllByRole('button', { name: / space, \d+ by \d+ mm$/ });
const drawing = () => screen.getByRole('region', { name: 'Drawing' });
/** The sheet's peek row button: the panel's one expanding button with no label (it reads the selection). */
const peekRow = () =>
  within(composePanel())
    .queryAllByRole('button')
    .find((b) => b.hasAttribute('aria-expanded') && !b.hasAttribute('aria-label'));
const panelUp = () => peekRow()!.getAttribute('aria-expanded') === 'true';
const slider = () => screen.getByRole('slider', { name: 'Resize the sheet' });
/** Contents › What goes here, present once a space is selected. */
const whatGoesHere = () =>
  within(composePanel()).queryByRole('radiogroup', { name: 'What goes here' });
/** A control's name: its aria-label, a select's <label>, else its text. */
const label = (b: HTMLElement) =>
  b.getAttribute('aria-label') ??
  (b instanceof HTMLSelectElement ? b.labels?.[0]?.textContent : null) ??
  (b.textContent ?? '').trim();

/** Taps the drawn space until Contents shows (at most 3); returns the taps it took. */
async function tapUntilContents(c: ReturnType<typeof counter>) {
  for (let i = 0; i < 3 && !whatGoesHere(); i++) await c.enter(spaces()[0]);
  expect(whatGoesHere()).not.toBeNull();
  return c.n;
}

/** Contents › Drawers: done at once, the notice offers Undo (flow cost audit P10; was a question, ADR-246). */
async function chooseDrawers(c: ReturnType<typeof counter>) {
  await c.tap(within(whatGoesHere()!).getByRole('radio', { name: 'Drawers' }));
  expect(screen.queryByRole('dialog', { name: 'Confirm' })).toBeNull();
  expect(await screen.findByText('The shelves settings of this space were reset.')).toBeTruthy();
  await waitFor(() =>
    expect(screen.getAllByRole('button', { name: /^3 drawers space, / })).toHaveLength(1),
  );
}

describe('complaints (1) and (3): breadcrumb and Contents at 390 px (ADR-312)', () => {
  it('on the drawing: the sheet opens itself on the space, Contents first; 2 taps to Contents, 3 to drawers', async () => {
    const { user } = await open();
    await freshPiece(user);
    const c = counter(user);
    await c.enter(spaces()[0]);
    // Tap 1 selects the whole piece; a piece just made starts with the sheet at Half (flow cost audit P1).
    expect(peekRow()!.textContent).toBe('Selected: Whole cabinet');
    expect(panelUp()).toBe(true);
    expect(await tapUntilContents(c)).toBe(2);
    expect(panelUp()).toBe(true);
    expect(slider().getAttribute('aria-valuetext')).toBe('Half');
    // Contents is the sheet's first block, so What goes here is the first choice after the title.
    expect(within(composePanel()).getAllByRole('region')[0].getAttribute('aria-label')).toBe(
      'Contents',
    );
    // The path and Up one level were removed (user 2026-12-07); the peek row names the space.
    expect(peekRow()!.textContent).toBe('Selected: Interior');
    // From the tapped space: Drawers is 1 tap; no reset confirm, the notice offers Undo (flow cost audit P10).
    c.n = 0;
    await chooseDrawers(c);
    expect(c.n).toBe(1);
  });

  it('from the panel: peek row › Edit the interior = 2 taps to Contents, 3 to drawers', async () => {
    const { user } = await open();
    await freshPiece(user);
    const c = counter(user);
    expect(peekRow()!.textContent).toBe('Tap a space to edit it');
    await c.tap(peekRow()!);
    await c.tap(within(composePanel()).getByRole('button', { name: /^Edit the interior/ }));
    expect(whatGoesHere()).not.toBeNull();
    expect(panelUp()).toBe(true);
    expect(c.n).toBe(2);
    await chooseDrawers(c);
    expect(c.n).toBe(3);
  });

  // "A deeper space reads piece / … / level, and a tapped crumb selects" removed (user 2026-12-07): no path.

  it('a third tap on the same spot stays on the space (ADR-314)', async () => {
    const { user } = await open();
    await freshPiece(user);
    const c = counter(user);
    await tapUntilContents(c);
    const before = peekRow()!.textContent;
    await c.enter(spaces()[0]);
    expect(whatGoesHere()).not.toBeNull();
    expect(peekRow()!.textContent).toBe(before);
  });

  it('the quick counts on the drawing change the shelves in one tap from a selected space', async () => {
    const { user } = await open();
    await freshPiece(user);
    await tapUntilContents(counter(user));
    const counts = within(drawing()).getByRole('group', { name: 'Quick counts' });
    await user.click(within(counts).getByRole('button', { name: 'More shelves' }));
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /^2 shelves space, / })).toHaveLength(1),
    );
  });
});

describe('complaint (5): no search on a phone at 390 px (ADR-312)', () => {
  it('no Find an action, no edit bar and no selection ladder; the stage is the view tools and the drawing', async () => {
    const { user } = await open();
    await freshPiece(user);
    expect(screen.queryByRole('button', { name: 'Find an action' })).toBeNull();
    expect(screen.queryByRole('dialog', { name: 'Find an action' })).toBeNull();
    expect(screen.queryByRole('toolbar', { name: 'Editor bar' })).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Selection path' })).toBeNull();
    expect(within(drawing()).getByRole('radiogroup', { name: 'View' })).toBeTruthy();
  });

  it('in a project with a piece selected the peek row holds Parts, Edit and Duplicate, each name once', async () => {
    const { user } = await open();
    await projectWithTwoPieces(user);
    await skipHints(user);
    const row = peekRow()!.closest('.sheet-peek-row') as HTMLElement;
    expect(
      within(row)
        .getAllByRole('button')
        .map(label)
        .filter((n) => !n.startsWith('Selected') && n !== 'Resize the sheet'),
      // Add and Turn left this row (user 2026-12-07); Parts opens the results card (ADR-314).
      // The sheet handle's expand button (audit P5-72) sits beside the slider.
    ).toEqual([
      'Expand the sheet',
      'Parts and other results',
      'Edit Base cabinet, 1 door',
      'Duplicate Base cabinet, 1 door',
    ]);
    expect(screen.getAllByRole('button', { name: 'Edit Base cabinet, 1 door' })).toHaveLength(1);
  });
});

describe('complaint (2): the sheet (drawer) keeps its functions at 390 px (ADR-312)', () => {
  it('a space tap opens the sheet to Half; the handle slider steps Collapsed, Half, Full screen', async () => {
    const { user } = await open();
    await freshPiece(user);
    // A piece just made starts at Half (flow cost audit P1).
    expect(slider().getAttribute('aria-valuetext')).toBe('Half');
    await tapUntilContents(counter(user));
    expect(slider().getAttribute('aria-valuetext')).toBe('Half');
    slider().focus();
    await user.keyboard('{ArrowUp}');
    expect(slider().getAttribute('aria-valuetext')).toBe('Full screen');
    await user.keyboard('{Home}');
    expect(slider().getAttribute('aria-valuetext')).toBe('Collapsed');
    expect(panelUp()).toBe(false);
    // The canvas card's own head is gone.
    for (const name of ['Taller card', 'Shorter card', 'Close the card'])
      expect(screen.queryByRole('button', { name })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Jump to section' })).toBeNull();
  });

  it('Structure, Layouts and Results are folds in the sheet', async () => {
    const { user } = await open();
    await freshPiece(user);
    await tapUntilContents(counter(user));
    const panel = composePanel();
    for (const block of ['Structure', 'Layouts', 'Results']) {
      const title = within(panel).getAllByText(block)[0];
      expect(title.closest('details')).not.toBeNull();
    }
  });

  it('the Results fold opens each output as a card over the drawing; Cut List keeps the same tabs', async () => {
    const { user } = await open();
    await freshPiece(user);
    const panel = composePanel();
    for (const out of ['Parts', 'Sheets', 'Hardware', 'Assembly', 'Shopping'])
      expect(within(panel).getByRole('button', { name: out })).toBeTruthy();
    await user.click(within(panel).getByRole('button', { name: 'Parts' }));
    expect(screen.getByRole('main').classList.contains('out-lens')).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Close the card' }));
    expect(screen.getByRole('main').classList.contains('out-lens')).toBe(false);
    await user.click(screen.getByRole('radio', { name: /^Cut List/ }));
    expect(screen.getAllByRole('tab').map((x) => x.textContent?.replace(/\d+$/, ''))).toEqual([
      'Parts',
      'Sheets',
      'Hardware',
      'Assembly',
      'Shopping',
      'Checks',
    ]);
  });

  it('size tags and divide handles on the drawing, each one tap; the size tag opens the sheet', async () => {
    const { user } = await open();
    await freshPiece(user);
    const c = counter(user);
    // Width on the drawing opens the sheet on the whole piece (its field is focused once it shows: browser only).
    await c.tap(within(drawing()).getByRole('button', { name: 'Width 600 mm' }));
    expect(panelUp()).toBe(true);
    expect(within(composePanel()).getByRole('button', { name: 'Decrease Width' })).toBeTruthy();
    expect(c.n).toBe(1);
    await tapUntilContents(c);
    await c.tap(within(drawing()).getByRole('button', { name: 'Divide side by side' }));
    await waitFor(() => expect(spaces()).toHaveLength(2));
  });
});

describe('G-751: a size tag does not take the taps meant for the piece', () => {
  it('the height tag is hit only left of the piece', async () => {
    const { user } = await open();
    await freshPiece(user);
    const tag = within(drawing()).getByRole('button', { name: /^Height \d+ mm$/ });
    // The bare rect is the tag's transparent hit area; jsdom has no layout, so its drawing units are read.
    const hit = tag.firstElementChild!;
    const right = Number(hit.getAttribute('x')) + Number(hit.getAttribute('width'));
    // The piece's left edge is x = 0 in the front view.
    expect(right).toBeLessThanOrEqual(0);
  });
});

describe('complaint (6): the view buttons say what they show at 390 px (ADR-312)', () => {
  it('without WebGL: Front is chosen and explained; 3D is off with a reason', async () => {
    const { user } = await open();
    await freshPiece(user);
    const view = within(drawing()).getByRole('radiogroup', { name: 'View' });
    const radios = within(view).getAllByRole('radio');
    expect(radios.map((r) => r.textContent)).toEqual(['Front', '3D']);
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['true', 'false']);
    expect(radios.map((r) => (r as HTMLButtonElement).disabled)).toEqual([false, true]);
    expect(radios[0].getAttribute('title')).toBe(
      'Front: the piece drawn face on, to select and size its spaces',
    );
    expect(
      screen.getAllByText(
        '3D preview is not available in this browser. The front view and parts list still work.',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('with WebGL, a piece opens on Front on a phone (G-708); 3D mounts the 3D view and Front unmounts it', async () => {
    const { user } = await open(true);
    await freshPiece(user);
    const radio = (n: string) => screen.getByRole('radio', { name: n });
    expect(radio('3D').getAttribute('title')).toBe(
      '3D: the whole model in 3D, to turn and look at it',
    );
    expect(screen.queryByRole('radio', { name: 'Both' })).toBeNull();
    expect(radio('Front').getAttribute('aria-checked')).toBe('true');
    expect(screen.queryAllByTestId('viewer3d')).toHaveLength(0);
    await user.click(radio('3D'));
    expect(await screen.findAllByTestId('viewer3d')).toHaveLength(1);
    expect(within(drawing()).getByRole('button', { name: 'Reset view' })).toBeTruthy();
    await user.click(radio('Front'));
    await waitFor(() => expect(screen.queryAllByTestId('viewer3d')).toHaveLength(0));
  });

  it('in a project the drawing is named Plan and draws the plan', async () => {
    const { user } = await open();
    await projectWithTwoPieces(user);
    const view = within(drawing()).getByRole('radiogroup', { name: 'View' });
    expect(
      within(view)
        .getAllByRole('radio')
        .map((r) => r.textContent),
    ).toEqual(['Plan', '3D']);
    expect(within(view).getByRole('radio', { name: 'Plan' }).getAttribute('title')).toBe(
      'Plan: the room seen from above, to place and select pieces',
    );
    expect(within(drawing()).getByRole('button', { name: 'About the plan' })).toBeTruthy();
  });
});

describe('parity rows measured at 390 px (shared app bar and panel)', () => {
  it('Undo, Redo, Settings and Material are one tap on the app bar', async () => {
    const { user } = await open();
    await freshPiece(user);
    for (const name of ['Undo', 'Redo', 'Settings', 'Material'])
      expect(screen.getByRole('button', { name })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(await screen.findByRole('dialog', { name: /Settings/ })).toBeTruthy();
  });

  it('in a project the panel keeps Position (a fold), Move to and Turn', async () => {
    const { user } = await open();
    await projectWithTwoPieces(user);
    await skipHints(user);
    const panel = composePanel();
    expect(within(panel).getAllByText('Position')[0].closest('details')).not.toBeNull();
    expect(within(panel).getByRole('group', { name: 'Move to' })).toBeTruthy();
    expect(
      within(panel).getByRole('button', { name: 'Turn 90° clockwise about its centre' }),
    ).toBeTruthy();
  });
});
