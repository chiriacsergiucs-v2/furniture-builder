// @vitest-environment jsdom
// Find-it for MU-13 (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, decision D1, AUD-001), in jsdom
// (ADR-108): when the start-up reopen of the last piece fails, the app says so and keeps the last-open pointer. The
// device is seeded with a pointer to a piece and a database left at a newer version without the app's tables, so
// reading the piece rejects.
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, WIDTHS } from './setup';

const LAST_DESIGN = 'furniture-builder:last-design';

/** A database at a version above the app's, with none of its tables: every read of a row rejects. */
const newerDatabase = () =>
  new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('furniture-builder', 99999999);
    open.onsuccess = () => {
      open.result.close();
      resolve();
    };
    open.onerror = () => reject(open.error);
  });

describe.each(WIDTHS)('a failed reopen at %ipx (find-it, MU-13)', (width) => {
  it('says the last work could not be reopened and keeps the pointer to it', async () => {
    await renderApp(width, {
      seed: async () => {
        localStorage.setItem(LAST_DESIGN, 'd1');
        await newerDatabase();
      },
    });
    expect(
      await screen.findByText('Could not reopen your last work. Nothing was overwritten.'),
    ).toBeTruthy();
    // With any waiting autosave written now, the pointer still names the piece that could not be read.
    const { flushAutosave } = await import('../../src/store/autosave');
    await flushAutosave();
    expect(localStorage.getItem(LAST_DESIGN)).toBe('d1');
  });
});
