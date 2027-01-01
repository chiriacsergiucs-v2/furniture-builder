// @vitest-environment jsdom
// Find-it (ADR-108) at 1280 and 390 px: a failed read of the saved pieces says so, and does not also claim that
// nothing is saved.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WIDTHS, renderApp } from './setup';

const NONE = /No projects saved yet/;

describe.each(WIDTHS)('Projects when a read fails at %ipx (find-it)', (width) => {
  it.each(['listDesigns', 'listProjects'] as const)('%s fails', async (read) => {
    await renderApp(width, {
      seed: async () => {
        const dbm = await import('../../src/persist/db');
        vi.spyOn(dbm, read).mockRejectedValue(new Error('broken'));
      },
    });
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Saved work could not be read from this browser.',
    );
    const main = screen.getByRole('main', { name: 'Projects' });
    await waitFor(() => expect(within(main).queryAllByText('Loading…')).toHaveLength(0));
    expect(within(main).queryByText(NONE)).toBeNull();
  });
  it('says nothing is saved when both reads work', async () => {
    await renderApp(width);
    expect(await screen.findByText(NONE)).toBeTruthy();
  });
});
