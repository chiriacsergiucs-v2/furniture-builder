// @vitest-environment jsdom
// The phone editor complaints (docs/research/2026-12-06-editor-ux/02-parity.md), pinned as TODAY's behaviour in jsdom
// (ADR-108) for both phone editors: the canvas editor (the app default, ADR-283, ADR-295) and the sheet editor (the
// old side of `fb:canvasEditor`, `renderApp(390, { old: ['canvasEditor'] })`). Every count here is a tap measured by
// driving the bare app; nothing says the behaviour is right, and a change to it must change these tests on purpose.
//
// Phone only (390 px): both editors differ only below 761 px (`useCanvas`, EditorWork `phone`); at 1280 px the two
// sides render the same desktop editor (tests/find-it/canvas-editor.test.tsx pins that).
//
// What counts as a tap: one `user.click`, or Enter on a drawn space (the drawing's tap needs SVG geometry in jsdom, so
// the space is selected with Enter, the same tap path, ADR-269). The piece is created first (New single piece ›
// "Base cabinet, doors: 1 door + shelf") and the canvas editor's first-run hints are skipped; neither is counted.
// "Shown" for a control in the editor panel: the sheet's peek row reads aria-expanded=true (sheet editor), or the edit
// bar's Edit chip reads aria-expanded=true (canvas editor). jsdom keeps the panel in the page either way, so the panel
// state is read from those attributes, as tests/find-it/canvas-editor.test.tsx does.
//
// Browser only (jsdom has no layout or CSS), recorded in the report instead:
// - the pixel height of the ladder row, the view-tool row, the edit bar and the card (CSS: src/styles.css, the
//   `.work.canvas.mode-compose` block), and how much drawing is left above the card;
// - which of the two breadcrumbs is visible: in the canvas editor the panel's "Where this space sits" path is in the
//   page but hidden by CSS ("The ladder replaces the space editor's breadcrumb");
// - the in-space picks "Fill this space" over an empty space (placed from getBoundingClientRect, so never drawn here);
// - the sheet handle's drag and the card's tap-on-empty-drawing close;
// - the drag and align bugs (owned elsewhere: src/core/align.ts), not reproduced here.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { composePanel, PHONE_WIDTH, projectWithTwoPieces, renderApp } from './setup';

type User = Awaited<ReturnType<typeof renderApp>>['user'];
type Editor = 'canvas' | 'sheet';
const EDITORS: Editor[] = ['canvas', 'sheet'];

/** The bare app at 390 px with `editor` (the canvas editor is the default; the sheet is its old side). */
async function open(editor: Editor, webgl = false) {
  return renderApp(PHONE_WIDTH, {
    old: editor === 'sheet' ? ['canvasEditor'] : [],
    // A WebGL stand-in, so the 3D and Both views can be chosen (the viewer itself is mocked in setup.tsx).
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

/** New single piece › Base cabinet, 1 door + shelf (not counted); skips the canvas hints when they show. */
async function freshPiece(user: User) {
  await user.click(await screen.findByRole('button', { name: 'New single piece' }));
  const dlg = await screen.findByRole('dialog', { name: 'Start something new' });
  await user.click(within(dlg).getAllByRole('button', { name: /Base cabinet, doors: 1 door/ })[0]);
  await screen.findByRole('complementary', { name: 'Compose' });
  const hints = screen.queryByRole('dialog', { name: 'Getting started' });
  if (hints) {
    await user.click(within(hints).getByRole('button', { name: 'Skip' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Getting started' })).toBeNull(),
    );
  }
}

/** The drawn spaces (the elevation's space buttons). */
const spaces = () => screen.getAllByRole('button', { name: / space, \d+ by \d+ mm$/ });
const drawing = () => screen.getByRole('region', { name: 'Drawing' });
const editBar = () => screen.queryByRole('toolbar', { name: 'Editor bar' });
const editChip = () => within(editBar()!).getByRole('button', { name: /^Edit/ });
/** The sheet's peek row button: the panel's one expanding button with no label (it reads the selection). */
const peekRow = () =>
  within(composePanel())
    .queryAllByRole('button')
    .find((b) => b.hasAttribute('aria-expanded') && !b.hasAttribute('aria-label'));
/** Whether the editor panel is up: the peek row (sheet) or the Edit chip (canvas) reads expanded. */
const panelUp = (editor: Editor) =>
  (editor === 'canvas' ? editChip() : peekRow()!).getAttribute('aria-expanded') === 'true';
/** Contents › What goes here, present once a space is selected. */
const whatGoesHere = () =>
  within(composePanel()).queryByRole('radiogroup', { name: 'What goes here' });
const ladder = () => screen.queryByRole('navigation', { name: 'Selection path' });
const ladderCrumbs = () =>
  within(ladder()!)
    .getAllByRole('button')
    .map((b) => b.textContent);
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

/** Contents › Drawers, then Change in the reset question (a shelves space has settings to lose, ADR-246). */
async function chooseDrawers(c: ReturnType<typeof counter>) {
  await c.tap(within(whatGoesHere()!).getByRole('radio', { name: 'Drawers' }));
  const ask = await screen.findByRole('dialog', { name: 'Confirm' });
  expect(ask.textContent).toContain('Change what goes here?');
  await c.tap(within(ask).getByRole('button', { name: 'Change' }));
  await waitFor(() =>
    expect(screen.getAllByRole('button', { name: /^3 drawers space, / })).toHaveLength(1),
  );
}

describe('complaint (a): taps from a fresh piece to Contents › Drawers at 390 px', () => {
  it('sheet editor, on the drawing: 2 taps to Contents (the sheet opens itself), 4 to drawers', async () => {
    const { user } = await open('sheet');
    await freshPiece(user);
    const c = counter(user);
    await c.enter(spaces()[0]);
    // Tap 1 selects the whole piece; the sheet stays down (only a space or a project piece opens it).
    expect(peekRow()!.textContent).toBe('Selected: Whole cabinet');
    expect(panelUp('sheet')).toBe(false);
    expect(await tapUntilContents(c)).toBe(2);
    expect(panelUp('sheet')).toBe(true);
    // The breadcrumb: the peek row names the level, the panel's path has Up one level and the whole piece.
    expect(peekRow()!.textContent).toBe('Selected: Interior');
    const where = within(composePanel()).getByRole('navigation', { name: 'Where this space sits' });
    expect(within(where).getAllByRole('button').map(label)).toEqual([
      'Up one level',
      'Whole cabinet',
    ]);
    expect(ladder()).toBeNull();
    await chooseDrawers(c);
    expect(c.n).toBe(4);
  });

  it('sheet editor, from the panel: peek row › Edit the interior = 2 taps to Contents, 4 to drawers', async () => {
    const { user } = await open('sheet');
    await freshPiece(user);
    const c = counter(user);
    expect(peekRow()!.textContent).toBe('Tap a space to edit it');
    await c.tap(peekRow()!);
    await c.tap(within(composePanel()).getByRole('button', { name: /^Edit the interior/ }));
    expect(whatGoesHere()).not.toBeNull();
    expect(panelUp('sheet')).toBe(true);
    expect(c.n).toBe(2);
    await chooseDrawers(c);
    expect(c.n).toBe(4);
  });

  it('canvas editor, on the drawing: 2 taps select the space but the card stays closed; Edit = 3, drawers = 5', async () => {
    const { user } = await open('canvas');
    await freshPiece(user);
    const c = counter(user);
    await c.enter(spaces()[0]);
    expect(ladderCrumbs()).toEqual(['Base cabinet, 1 door']);
    expect(await tapUntilContents(c)).toBe(2);
    // The space is selected (the ladder reads piece › space) but the card does not open on a tap (ADR-283).
    expect(ladderCrumbs()).toEqual(['Base cabinet, 1 door', 'Interior']);
    expect(panelUp('canvas')).toBe(false);
    await c.tap(editChip());
    expect(panelUp('canvas')).toBe(true);
    expect(c.n).toBe(3);
    // Two breadcrumbs and two Up one level buttons are in the page: the ladder on the drawing and the panel's path
    // (the panel's is hidden by CSS on phones: browser only).
    expect(
      within(composePanel()).getByRole('navigation', { name: 'Where this space sits' }),
    ).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Up one level' })).toHaveLength(2);
    await chooseDrawers(c);
    expect(c.n).toBe(5);
  });

  it('canvas editor, from the panel: Edit › Edit the interior = 2 taps to Contents, 4 to drawers', async () => {
    const { user } = await open('canvas');
    await freshPiece(user);
    const c = counter(user);
    expect(editChip().textContent).toContain('Base cabinet, 1 door');
    await c.tap(editChip());
    await c.tap(within(composePanel()).getByRole('button', { name: /^Edit the interior/ }));
    expect(whatGoesHere()).not.toBeNull();
    expect(panelUp('canvas')).toBe(true);
    expect(c.n).toBe(2);
    await chooseDrawers(c);
    expect(c.n).toBe(4);
  });

  it('canvas editor, through Find an action: Contents is offered only once a space is selected (4 taps)', async () => {
    const { user } = await open('canvas');
    await freshPiece(user);
    const c = counter(user);
    await c.tap(within(editBar()!).getByRole('button', { name: 'Find an action' }));
    let find = await screen.findByRole('dialog', { name: 'Find an action' });
    const here = () =>
      within(within(find).getByRole('region', { name: 'Open here' }))
        .getAllByRole('button')
        .map(label);
    expect(here()).toEqual([
      'Overview',
      'Structure',
      'Results',
      'Parts',
      'Sheets',
      'Hardware',
      'Assembly',
      'Shopping',
    ]);
    await c.tap(within(find).getByRole('button', { name: 'Close' }));
    c.n = 0;
    await tapUntilContents(c);
    await c.tap(within(editBar()!).getByRole('button', { name: 'Find an action' }));
    find = await screen.findByRole('dialog', { name: 'Find an action' });
    expect(here()).toContain('Contents');
    await c.tap(within(find).getByRole('button', { name: 'Contents' }));
    expect(panelUp('canvas')).toBe(true);
    expect(c.n).toBe(4);
  });

  it.each(EDITORS)(
    '%s editor: a third tap on the same spot goes back to the whole piece',
    async (editor) => {
      const { user } = await open(editor);
      await freshPiece(user);
      const c = counter(user);
      await tapUntilContents(c);
      await c.enter(spaces()[0]);
      expect(whatGoesHere()).toBeNull();
      if (editor === 'canvas') expect(ladderCrumbs()).toEqual(['Base cabinet, 1 door']);
      else expect(peekRow()!.textContent).toBe('Selected: Whole cabinet');
    },
  );

  it.each(EDITORS)(
    '%s editor: the quick counts on the drawing change the shelves in one tap from a selected space',
    async (editor) => {
      const { user } = await open(editor);
      await freshPiece(user);
      await tapUntilContents(counter(user));
      const counts = within(drawing()).getByRole('group', { name: 'Quick counts' });
      await user.click(within(counts).getByRole('button', { name: 'More shelves' }));
      await waitFor(() =>
        expect(screen.getAllByRole('button', { name: /^2 shelves space, / })).toHaveLength(1),
      );
    },
  );
});

describe('complaint (b): Find an action on a phone at 390 px', () => {
  it('canvas editor: the stage stacks the ladder, the view tools, the drawing and the edit bar; Find leads the bar', async () => {
    const { user } = await open('canvas');
    await freshPiece(user);
    const stage = drawing();
    // Rows of the stage in page order (CSS gives each its own row; their heights are browser only).
    expect(within(stage).getByRole('navigation', { name: 'Selection path' })).toBeTruthy();
    expect(within(stage).getByRole('radiogroup', { name: 'View' })).toBeTruthy();
    expect(within(stage).getByRole('toolbar', { name: 'Editor bar' })).toBeTruthy();
    // The bar on a piece: Find an action, then Edit (names the selection); the Checks chip only with errors.
    expect(within(editBar()!).getAllByRole('button').map(label)).toEqual([
      'Find an action',
      'Edit Base cabinet, 1 door',
    ]);
    // Find opens a modal dialog: a search box over the blocks here and every feature.
    await user.click(within(editBar()!).getByRole('button', { name: 'Find an action' }));
    const find = await screen.findByRole('dialog', { name: 'Find an action' });
    const box = within(find).getByRole('searchbox', { name: 'Search actions and features' });
    await user.type(box, 'drawers');
    const all = within(find).getByRole('region', { name: 'All features' });
    expect(within(all).getAllByRole('button').length).toBeGreaterThan(0);
    // A feature row only opens its description; it does not take the user to the control.
    const row = within(all).getAllByRole('button')[0];
    await user.click(row);
    expect(row.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('dialog', { name: 'Find an action' })).toBeTruthy();
  });

  it('canvas editor in a project: the bar adds Add, Edit, Duplicate and Turn after Find and Edit', async () => {
    const { user } = await open('canvas');
    await projectWithTwoPieces(user);
    const hints = screen.queryByRole('dialog', { name: 'Getting started' });
    if (hints) await user.click(within(hints).getByRole('button', { name: 'Skip' }));
    const place = screen.queryByRole('button', { name: 'Place to the right' });
    if (place) await user.click(place);
    expect(within(editBar()!).getAllByRole('button').map(label)).toEqual([
      'Find an action',
      'Edit Base cabinet, 1 door',
      'Add a piece to the project',
      'Edit Base cabinet, 1 door',
      'Duplicate Base cabinet, 1 door',
      'Turn Base cabinet, 1 door 90° clockwise',
    ]);
    // The Edit chip (opens the card) and the pencil (edits the piece in place) share one accessible name.
    expect(
      within(editBar()!).getAllByRole('button', { name: 'Edit Base cabinet, 1 door' }),
    ).toHaveLength(2);
  });

  it('sheet editor: no edit bar, no selection path and no Find an action anywhere', async () => {
    const { user } = await open('sheet');
    await freshPiece(user);
    expect(editBar()).toBeNull();
    expect(ladder()).toBeNull();
    expect(screen.queryByRole('button', { name: 'Find an action' })).toBeNull();
  });
});

describe('complaint (c): what the sheet (drawer) does that the canvas card does not, at 390 px', () => {
  it('sheet: a space tap opens the sheet to Half; the handle slider steps Collapsed, Half, Full screen', async () => {
    const { user } = await open('sheet');
    await freshPiece(user);
    const slider = () => screen.getByRole('slider', { name: 'Resize the sheet' });
    expect(slider().getAttribute('aria-valuetext')).toBe('Collapsed');
    await tapUntilContents(counter(user));
    expect(slider().getAttribute('aria-valuetext')).toBe('Half');
    slider().focus();
    await user.keyboard('{ArrowUp}');
    expect(slider().getAttribute('aria-valuetext')).toBe('Full screen');
    await user.keyboard('{Home}');
    expect(slider().getAttribute('aria-valuetext')).toBe('Collapsed');
    expect(panelUp('sheet')).toBe(false);
  });

  it('canvas: a space tap leaves the card closed; no handle slider (hidden), Taller card / Close the card instead', async () => {
    const { user } = await open('canvas');
    await freshPiece(user);
    await tapUntilContents(counter(user));
    expect(panelUp('canvas')).toBe(false);
    expect(screen.queryByRole('slider', { name: 'Resize the sheet' })).toBeNull();
    expect(peekRow()).toBeUndefined();
    const panel = composePanel();
    expect(within(panel).getByRole('button', { name: 'Taller card' })).toBeTruthy();
    expect(within(panel).getByRole('button', { name: 'Close the card' })).toBeTruthy();
  });

  it('the panel holds the same editor in both; only the chrome around it differs', async () => {
    const seen: Record<Editor, string[]> = { canvas: [], sheet: [] };
    for (const editor of EDITORS) {
      const { user, unmount } = await open(editor);
      await freshPiece(user);
      await tapUntilContents(counter(user));
      const panel = composePanel();
      seen[editor] = (['button', 'radio', 'checkbox', 'slider', 'combobox', 'spinbutton'] as const)
        .flatMap((r) => within(panel).queryAllByRole(r))
        .map((b) => `${b.getAttribute('role') ?? b.tagName}:${label(b).slice(0, 24)}`);
      unmount();
    }
    const only = (a: string[], b: string[]) => a.filter((x) => !b.includes(x));
    expect(only(seen.canvas, seen.sheet)).toEqual([
      'BUTTON:Taller card',
      'BUTTON:Close the card',
      'BUTTON:Parts',
      'BUTTON:Sheets',
      'BUTTON:Hardware',
      'BUTTON:Assembly',
      'BUTTON:Shopping',
      'SELECT:Jump to section',
    ]);
    expect(only(seen.sheet, seen.canvas)).toEqual([
      'BUTTON:Selected: Interior',
      'slider:Resize the sheet',
    ]);
  });

  it.each(EDITORS)(
    '%s: Structure and Layouts are folds in the sheet, flat blocks in the canvas card',
    async (editor) => {
      const { user } = await open(editor);
      await freshPiece(user);
      await tapUntilContents(counter(user));
      const panel = composePanel();
      for (const block of ['Structure', 'Layouts']) {
        expect(within(panel).getAllByText(block).length).toBeGreaterThan(0);
        expect(!!within(panel).queryByRole('region', { name: block })).toBe(editor === 'canvas');
      }
    },
  );

  it.each(EDITORS)(
    '%s: the outputs are a Results block in the canvas card; both reach them from Cut List',
    async (editor) => {
      const { user } = await open(editor);
      await freshPiece(user);
      const panel = composePanel();
      expect(!!within(panel).queryByRole('region', { name: 'Results' })).toBe(editor === 'canvas');
      await user.click(screen.getByRole('radio', { name: /^Cut List/ }));
      expect(screen.getAllByRole('tab').map((x) => x.textContent?.replace(/\d+$/, ''))).toEqual([
        'Parts',
        'Sheets',
        'Hardware',
        'Assembly',
        'Shopping',
        'Checks',
      ]);
      // In Cut List the canvas editor drops its ladder and edit bar.
      expect(editBar()).toBeNull();
      expect(ladder()).toBeNull();
    },
  );

  it('canvas only: size tags and divide handles on the drawing, each one tap', async () => {
    const { user } = await open('canvas');
    await freshPiece(user);
    const c = counter(user);
    // Width on the drawing opens the card on the whole piece (its field is focused once it shows: browser only).
    await c.tap(within(drawing()).getByRole('button', { name: 'Width 600 mm' }));
    expect(panelUp('canvas')).toBe(true);
    expect(within(composePanel()).getByRole('button', { name: 'Decrease Width' })).toBeTruthy();
    expect(c.n).toBe(1);
    await tapUntilContents(c);
    await c.tap(within(drawing()).getByRole('button', { name: 'Divide side by side' }));
    await waitFor(() => expect(spaces()).toHaveLength(2));
  });

  it('sheet: no size tags or divide handles on the drawing; the size is in the panel (2 taps)', async () => {
    const { user } = await open('sheet');
    await freshPiece(user);
    expect(within(drawing()).queryByRole('button', { name: 'Width 600 mm' })).toBeNull();
    const c = counter(user);
    await c.enter(spaces()[0]);
    await c.tap(peekRow()!);
    expect(within(composePanel()).getByRole('button', { name: 'Decrease Width' })).toBeTruthy();
    expect(c.n).toBe(2);
    await tapUntilContents(c);
    expect(within(drawing()).queryByRole('button', { name: 'Divide side by side' })).toBeNull();
  });
});

describe('complaint (d): the 2D / 3D / Both buttons at 390 px', () => {
  it.each(EDITORS)(
    '%s: without WebGL, 2D is chosen and 3D and Both are off with a reason',
    async (editor) => {
      const { user } = await open(editor);
      await freshPiece(user);
      const view = within(drawing()).getByRole('radiogroup', { name: 'View' });
      const radios = within(view).getAllByRole('radio');
      expect(radios.map((r) => r.textContent)).toEqual(['2D', '3D', 'Both']);
      expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false']);
      expect(radios.map((r) => (r as HTMLButtonElement).disabled)).toEqual([false, true, true]);
      expect(
        screen.getAllByText(
          '3D preview is not available in this browser. The front view and parts list still work.',
        ).length,
      ).toBeGreaterThan(0);
    },
  );

  it.each(EDITORS)(
    '%s: with WebGL, 3D and Both mount the 3D view and add Reset view and Render; 2D unmounts it',
    async (editor) => {
      const { user } = await open(editor, true);
      await freshPiece(user);
      const radio = (n: string) => screen.getByRole('radio', { name: n });
      expect(screen.queryAllByTestId('viewer3d')).toHaveLength(0);
      expect(within(drawing()).queryByRole('button', { name: 'Reset view' })).toBeNull();
      await user.click(radio('3D'));
      expect(await screen.findAllByTestId('viewer3d')).toHaveLength(1);
      expect(within(drawing()).getByRole('button', { name: 'Reset view' })).toBeTruthy();
      expect(within(drawing()).getByRole('button', { name: 'Render' })).toBeTruthy();
      // The 2D drawing stays mounted under 3D (CSS hides it: browser only); its spaces are still in the page.
      expect(spaces().length).toBeGreaterThan(0);
      await user.click(radio('Both'));
      expect(screen.getAllByTestId('viewer3d')).toHaveLength(1);
      await user.click(radio('2D'));
      await waitFor(() => expect(screen.queryAllByTestId('viewer3d')).toHaveLength(0));
    },
  );

  it('in a project, 2D draws the plan (and a front strip), not the front view alone', async () => {
    const { user } = await open('canvas');
    await projectWithTwoPieces(user);
    expect(within(drawing()).getByRole('button', { name: 'About the plan' })).toBeTruthy();
    expect(within(drawing()).getByRole('button', { name: 'About the front view' })).toBeTruthy();
    expect(
      within(drawing()).getAllByRole('button', { name: /^Base cabinet, 1 door, 600 by 578 mm$/ })
        .length,
    ).toBeGreaterThan(0);
  });
});

describe('parity rows measured at 390 px (shared app bar and panel)', () => {
  it.each(EDITORS)(
    '%s: Undo, Redo, Settings and Material are one tap on the app bar',
    async (editor) => {
      const { user } = await open(editor);
      await freshPiece(user);
      for (const name of ['Undo', 'Redo', 'Settings', 'Material'])
        expect(screen.getByRole('button', { name })).toBeTruthy();
      await user.click(screen.getByRole('button', { name: 'Settings' }));
      expect(await screen.findByRole('dialog', { name: /Settings/ })).toBeTruthy();
    },
  );

  it.each(EDITORS)(
    '%s in a project: the selected piece offers Add, Edit, Duplicate and Turn in one tap',
    async (editor) => {
      const { user } = await open(editor);
      await projectWithTwoPieces(user);
      const hints = screen.queryByRole('dialog', { name: 'Getting started' });
      if (hints) await user.click(within(hints).getByRole('button', { name: 'Skip' }));
      const place = screen.queryByRole('button', { name: 'Place to the right' });
      if (place) await user.click(place);
      // Canvas: on the edit bar; sheet: on the peek row of the Compose panel.
      const host = editor === 'canvas' ? editBar()! : composePanel();
      for (const name of [
        'Add a piece to the project',
        'Edit Base cabinet, 1 door',
        'Duplicate Base cabinet, 1 door',
        'Turn Base cabinet, 1 door 90° clockwise',
      ])
        expect(within(host).getAllByRole('button', { name }).length).toBeGreaterThan(0);
      // The project panel is the same: Position (a flat block in the card, a fold in the sheet), Move to, Turn.
      const panel = composePanel();
      expect(within(panel).getAllByText('Position').length).toBeGreaterThan(0);
      expect(!!within(panel).queryByRole('region', { name: 'Position' })).toBe(editor === 'canvas');
      expect(within(panel).getByRole('group', { name: 'Move to' })).toBeTruthy();
      expect(
        within(panel).getByRole('button', { name: 'Turn 90° clockwise about its centre' }),
      ).toBeTruthy();
    },
  );
});
