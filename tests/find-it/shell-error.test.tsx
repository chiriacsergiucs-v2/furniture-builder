// @vitest-environment jsdom
// Find-it for the shell's error boundary (MU-08 of the 2026-12-04 architecture audit, AUD-018), in jsdom (ADR-108): from
// the bare app, by role and visible text, at phone and desktop widths. A page that throws while rendering, a lazy
// page whose import rejects and an editor that throws each leave the message "This part of the app could not be
// shown. Reload the page to try again." with "Reload the page", and the top bar stays.
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp, WIDTHS } from './setup';

const MESSAGE = 'This part of the app could not be shown. Reload the page to try again.';
const PROJECTS = '../../src/ui/shell/ProjectsPage';
const CATALOG = '../../src/ui/CatalogPage';
const EDITOR = '../../src/ui/shell/EditorWork';

/** The message, with its reload control. */
async function shellError() {
  const alert = await screen.findByRole('alert');
  expect(within(alert).getByText(MESSAGE)).toBeTruthy();
  expect(within(alert).getByRole('button', { name: 'Reload the page' })).toBeTruthy();
  return alert;
}
/** The top bar is still there: its places and the More menu. */
function topBar() {
  const places = screen.getByRole('navigation', { name: 'Places' });
  expect(within(places).getAllByRole('link', { name: /^Catalog/ }).length).toBeGreaterThan(0);
  expect(screen.getByLabelText('More')).toBeTruthy();
  return places;
}

describe.each(WIDTHS)('the shell keeps going after a render error at %ipx (find-it)', (width) => {
  afterEach(() => {
    for (const path of [PROJECTS, CATALOG, EDITOR]) vi.doUnmock(path);
  });

  it('with no error there is no message', async () => {
    await renderApp(width);
    expect(await screen.findByRole('button', { name: 'Create a new project' })).toBeTruthy();
    expect(screen.queryByText(MESSAGE)).toBeNull();
    topBar();
  });

  it('a page that throws shows the message with Reload the page; the top bar stays', async () => {
    // React logs the caught error; the test output stays readable.
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.doMock(PROJECTS, () => ({
      ProjectsPage: () => {
        throw new Error('the Projects page failed to render');
      },
    }));
    await renderApp(width);
    await shellError();
    topBar();
  });

  it('a lazy page whose import rejects shows the message; another place still opens', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.doMock(CATALOG, () => {
      throw new Error('the Catalog chunk failed to load');
    });
    const { user } = await renderApp(width);
    await user.click(within(topBar()).getAllByRole('link', { name: /^Catalog/ })[0]);
    await shellError();
    await user.click(within(topBar()).getAllByRole('link', { name: 'Projects' })[0]);
    expect(await screen.findByRole('button', { name: 'Create a new project' })).toBeTruthy();
    expect(screen.queryByText(MESSAGE)).toBeNull();
  });

  it('an editor that throws shows the message on the editor page only; the top bar stays', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.doMock(EDITOR, () => ({
      EditorWork: () => {
        throw new Error('the editor failed to render');
      },
    }));
    const { user } = await renderApp(width);
    // The editor is mounted behind every page: on Projects its failure says nothing.
    await user.click(await screen.findByRole('button', { name: 'Create a new project' }));
    expect(screen.queryByText(MESSAGE)).toBeNull();
    const create = await screen.findByRole('dialog');
    await user.click(within(create).getByRole('button', { name: 'Create project' }));
    await shellError();
    topBar();
  });
});
