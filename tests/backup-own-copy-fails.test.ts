// ADR-322: the Android app's own safety copy has its own try; its failure never stops the backup to the chosen folder.
import 'fake-indexeddb/auto';
import { expect, it, vi } from 'vitest';
import { createDevice, SAFETY_COPY, type DevicePlugin } from '@furniture-builder/android-bridge';
import { templates } from '@furniture-builder/core/design';
import { backupNow } from '../src/persist/backup';
import { db, saveDesign } from '../src/persist/db';
import { browserPlatform, setPlatform } from '../src/shared/platform';

const written: string[] = [];
const plugin = {
  folderAllowed: () => Promise.resolve({ allowed: true }),
  listFolder: () => Promise.resolve({ entries: [] }),
  makeFolder: () => Promise.resolve(),
  writeFolderFile: ({ uri, dir, file }) =>
    uri === SAFETY_COPY.androidFolder
      ? Promise.reject(new Error('disk full'))
      : Promise.resolve(void written.push(`${uri}/${dir}/${file}`)),
  deleteFolderFile: () => Promise.resolve(),
} as Partial<DevicePlugin> as DevicePlugin;

it('still writes the chosen folder, and warns, when the safety copy fails', async () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
  setPlatform({
    ...browserPlatform,
    folder: {
      safetyCopy: createDevice(plugin).folder(SAFETY_COPY),
      pick: vi.fn(),
      revive: () => createDevice(plugin).folder({ androidFolder: 'picked', name: 'Picked' }),
      chosen: vi.fn(),
    },
  });
  await db.settings.put({ key: 'backup-folder', value: 'picked' });
  await saveDesign(templates[0].create());
  const status = await backupNow();
  expect(written.some((p) => p.startsWith('picked/designs'))).toBe(true);
  expect(status.error).toBeUndefined();
  expect(status.items).toBeGreaterThan(0);
  expect(status.warning).toContain('safety copy failed');
  quiet.mockRestore();
});
