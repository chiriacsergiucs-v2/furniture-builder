// @vitest-environment jsdom
// Find-it for N566 at 1280 and 390 px: bare app → ⋯ → Saved data and backup → Choose backup folder, on a folder with a
// backup file this device does not have, asks "Remove files" / "Keep files"; each answer is checked on the folder.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, WIDTHS } from './setup';

/** An in-memory folder with the File System Access calls the backup uses (a class, so IndexedDB can store it). */
class MemDir {
  readonly kind = 'directory';
  dirs = new Map<string, MemDir>();
  files = new Map<string, string>();
  constructor(readonly name = 'backup') {}
  async getDirectoryHandle(n: string): Promise<MemDir> {
    if (!this.dirs.has(n)) this.dirs.set(n, new MemDir(n));
    return this.dirs.get(n)!;
  }
  async getFileHandle(n: string) {
    const files = this.files;
    return {
      kind: 'file',
      name: n,
      async getFile() {
        return { text: async () => files.get(n) ?? '' };
      },
      async createWritable() {
        let text = '';
        return {
          async write(d: string) {
            text = d;
          },
          async close() {
            files.set(n, text);
          },
        };
      },
    };
  }
  async removeEntry(n: string) {
    this.files.delete(n);
  }
  async *values(): AsyncGenerator<MemDir | Awaited<ReturnType<MemDir['getFileHandle']>>> {
    yield* this.dirs.values();
    for (const n of [...this.files.keys()]) yield await this.getFileHandle(n);
  }
  async queryPermission() {
    return 'granted' as const;
  }
}

afterEach(() => {
  delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker;
});

describe.each(WIDTHS)('choosing a backup folder at %ipx (find-it, N566)', (width) => {
  it.each([
    ['Keep files', true],
    ['Remove or replace', false],
  ] as const)('"%s" answers what happens to a file unknown here', async (answer, stays) => {
    const { user } = await renderApp(width);
    const root = new MemDir();
    const designs = await root.getDirectoryHandle('designs');
    designs.files.set('gone.json', 'old backup');
    Object.assign(window, { showDirectoryPicker: async () => root });

    await user.click(screen.getByLabelText('More'));
    await user.click(await screen.findByRole('button', { name: /Saved data and backup/ }));
    const dlg = await screen.findByRole('dialog', { name: 'Saved data and backup' });
    await user.click(within(dlg).getByRole('button', { name: 'Choose backup folder' }));

    const ask = await screen.findByRole('dialog', { name: 'Confirm' });
    expect(within(ask).getByText(/This folder has 1 backup file that this device/)).toBeTruthy();
    expect(within(ask).getByRole('button', { name: 'Keep files' })).toBeTruthy();
    expect(within(ask).getByRole('button', { name: 'Remove or replace' })).toBeTruthy();
    expect(designs.files.has('gone.json')).toBe(true);
    await user.click(within(ask).getByRole('button', { name: answer }));

    // The backup that follows the choice has run once "Last backup" shows.
    expect(await within(dlg).findByText(/^Last backup:/)).toBeTruthy();
    await waitFor(() => expect(designs.files.has('gone.json')).toBe(stays));
  });

  it('"Keep files" first copies a file held in another version to .kept.json (N569)', async () => {
    let path = '';
    const { user } = await renderApp(width, {
      seed: async () => {
        const { templates } = await import('@furniture-builder/core/design');
        const { planBackup } = await import('@furniture-builder/core/backup');
        const { saveDesign } = await import('../../src/persist/db');
        const d = templates[0].create();
        await saveDesign(d);
        path = planBackup({
          designs: [{ id: d.id, name: d.name, updatedAt: d.updatedAt, design: d }],
        })[0].path;
      },
    });
    const [table, file] = path.split('/');
    const root = new MemDir();
    const dir = await root.getDirectoryHandle(table);
    dir.files.set(file, 'other version');
    Object.assign(window, { showDirectoryPicker: async () => root });

    await user.click(screen.getByLabelText('More'));
    await user.click(await screen.findByRole('button', { name: /Saved data and backup/ }));
    const dlg = await screen.findByRole('dialog', { name: 'Saved data and backup' });
    await user.click(within(dlg).getByRole('button', { name: 'Choose backup folder' }));
    const ask = await screen.findByRole('dialog', { name: 'Confirm' });
    expect(within(ask).getByText(/copied to a name ending in \.kept\.json/)).toBeTruthy();
    await user.click(within(ask).getByRole('button', { name: 'Keep files' }));

    expect(await within(dlg).findByText(/^Last backup:/)).toBeTruthy();
    await waitFor(() => expect(dir.files.get(file)).not.toBe('other version'));
    expect(dir.files.get(file.replace(/\.json$/, '.kept.json'))).toBe('other version');
  });
});
