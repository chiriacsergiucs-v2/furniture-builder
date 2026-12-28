// ADR-326: the backup reminder (ADR-141) and the fastener list (ADR-074) as the phone keeps them.
import {
  daysSince,
  DEFAULT_REMINDER_DAYS,
  reminderDue,
} from '@furniture-builder/core/backupReminder';
import { decodeRow } from '@furniture-builder/core/backup';
import {
  validFastenerChoice,
  type FastenerChoice,
  type JointType,
} from '@furniture-builder/core/fasteners';
import { isObj } from '@furniture-builder/core/guards';
import type { PriceEntry } from '@furniture-builder/core/prices';
import { t } from '@furniture-builder/i18n';
import { readPriceRows } from './storedPrices';

export const LAST_BACKUP_KEY = 'last-backup-at';
export const REMINDER_KEY = 'backup-reminder-days';

interface Settings {
  setting(key: string): string | undefined;
  saveSetting(key: string, value: string | null): boolean;
}

export function reminderDays(store: Settings): number {
  const stored = store.setting(REMINDER_KEY);
  const days = stored === undefined ? NaN : Number(stored);
  return Number.isInteger(days) && days >= 0 ? days : DEFAULT_REMINDER_DAYS;
}

/** What to say at the start when a backup is due, else undefined. */
export function backupNotice(
  store: Settings,
  /** Everything with dates that a backup holds. */
  saved: { createdAt?: unknown; updatedAt?: unknown }[],
  now: Date,
): string | undefined {
  const dates = (key: 'createdAt' | 'updatedAt') =>
    saved
      .map((d) => d[key])
      .filter((x): x is string => typeof x === 'string')
      .sort();
  const lastBackupAt = store.setting(LAST_BACKUP_KEY);
  const at = now.toISOString();
  const due = reminderDue({
    intervalDays: reminderDays(store),
    lastBackupAt,
    firstSaveAt: dates('createdAt')[0],
    lastChangeAt: dates('updatedAt').at(-1),
    now: at,
  });
  if (!due) return undefined;
  return lastBackupAt
    ? t('Last backup: {n|# day|# days} ago.', { n: daysSince(lastBackupAt, at) })
    : t('No backup yet.');
}

/** The `prices` rows, where the web app keeps fasteners, so the outputs and a backup have them. */
interface PriceRows {
  priceRows(): string[];
  savePrices(entries: PriceEntry[]): boolean;
  removePrice(id: string): boolean;
}

export const fastenerOf = (store: PriceRows, joint: JointType): FastenerChoice | undefined =>
  readPriceRows(store.priceRows()).fasteners.find((c) => c.joint === joint);

/** An empty name removes the choice. False: nothing was saved. */
export function saveFastener(
  store: PriceRows,
  joint: JointType,
  name: string,
  per: number,
  /** Given: the drilling distances (absent ones are cleared). Not given: the stored ones are kept. */
  distances?: { edge?: number; spacing?: number },
): boolean {
  const id = `fastener:${joint}`;
  const stored = fastenerOf(store, joint);
  // A row of this id that cannot be read is never written over or removed (ADR-012).
  const unreadable =
    !stored &&
    store.priceRows().some((text) => {
      try {
        const row: unknown = decodeRow(text);
        return isObj(row) && row.id === id;
      } catch {
        return false;
      }
    });
  if (unreadable) return false;
  const text = name.trim();
  if (!text) return store.removePrice(id);
  const choice = { ...stored, joint, name: text, per, ...distances };
  if (!validFastenerChoice(choice)) return false;
  const { edge, spacing } = choice;
  return store.savePrices([
    {
      id,
      unit: 'piece',
      amount: 0,
      text,
      per,
      ...(edge !== undefined ? { edge } : {}),
      ...(spacing !== undefined ? { spacing } : {}),
    } as PriceEntry,
  ]);
}
