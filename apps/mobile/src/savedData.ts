// ADR-326: the backup reminder (ADR-141) and the fastener list (ADR-074) as the phone keeps them, one setting each.
import {
  daysSince,
  DEFAULT_REMINDER_DAYS,
  reminderDue,
} from '@furniture-builder/core/backupReminder';
import {
  validFastenerChoice,
  type FastenerChoice,
  type JointType,
} from '@furniture-builder/core/fasteners';
import type { Design } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';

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
export function backupNotice(store: Settings, designs: Design[], now: Date): string | undefined {
  const dates = (key: 'createdAt' | 'updatedAt') =>
    designs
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

const fastenerKey = (joint: JointType) => `fastener:${joint}`;

/** The stored choice for a joint; a value this app cannot read stays stored and is not shown. */
export function fastenerOf(store: Settings, joint: JointType): FastenerChoice | undefined {
  try {
    const value: unknown = JSON.parse(store.setting(fastenerKey(joint)) ?? 'null');
    return validFastenerChoice(value) && value.joint === joint ? value : undefined;
  } catch {
    return undefined;
  }
}

/** An empty name removes the choice. False: nothing was saved. */
export function saveFastener(
  store: Settings,
  joint: JointType,
  name: string,
  per: number,
): boolean {
  const choice = { joint, name: name.trim(), per };
  if (!choice.name) return store.saveSetting(fastenerKey(joint), null);
  return validFastenerChoice(choice)
    ? store.saveSetting(fastenerKey(joint), JSON.stringify(choice))
    : false;
}
