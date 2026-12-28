import type { RecordKind, RemoteRecord } from './account';
import { t } from '@furniture-builder/i18n';

/**
 * What a sync does, decided from three lists: the items saved on this device, the account's records and the links
 * between them (ADR-129). Pure; `src/online/client.ts` carries the actions out. Rules:
 * - an item with no link is uploaded (G-224: everything, silently; G-255: automatic), unless kept on this device only,
 *   by this account or by any other account on this device;
 * - an item changed here since the last sync is uploaded when the account still has the revision it started from,
 *   else both are kept (G-226);
 * - an item unchanged here takes the account's newer revision;
 * - an item deleted here moves its record to the account Trash (G-228);
 * - a record trashed or gone from the account leaves the item here, now only on this device.
 * A row saved here that this app cannot read gets no action at all (ADR-012): its key is in `unreadable`.
 * No action ever deletes a saved row on this device, and only an item unchanged since the last sync is replaced.
 */

export type LocalTable = 'designs' | 'templates' | 'images';
export const TABLE_OF: Record<RecordKind, LocalTable> = {
  design: 'designs',
  template: 'templates',
  image: 'images',
};

export interface LocalItem {
  table: LocalTable;
  id: string;
  name: string;
  body: unknown;
  bodySchema: number;
  /** `contentHash(body)`. */
  hash: string;
}

/** One row of the `accountLinks` table: a saved item and its record in one account (ADR-128, G-222). */
export interface AccountLink {
  accountId: string;
  table: LocalTable;
  localId: string;
  remoteId?: string;
  /** The record's revision when last in step. */
  revision?: number;
  /** The item's hash when last in step. */
  syncedHash?: string;
  /** "Keep on this device only" (G-255): never uploaded. */
  deviceOnly?: boolean;
}

type SyncAction =
  | { type: 'create'; item: LocalItem }
  | { type: 'relink'; item: LocalItem; remote: RemoteRecord }
  | { type: 'update'; item: LocalItem; link: AccountLink; remote: RemoteRecord }
  | { type: 'pull'; item: LocalItem; link: AccountLink; remote: RemoteRecord }
  | { type: 'conflict'; item: LocalItem; link: AccountLink; remote: RemoteRecord }
  | { type: 'trash'; link: AccountLink }
  | { type: 'unlink'; link: AccountLink };

/** FNV-1a over the JSON text: enough to tell "changed since the last sync". */
export function contentHash(body: unknown): string {
  const s = JSON.stringify(body) ?? '';
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0') + s.length.toString(16);
}

/** JSON text with sorted keys: the server does not keep key order. */
const canonical = (v: unknown): string =>
  JSON.stringify(v, (_k, x: unknown) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)))
      : x,
  ) ?? '';

const linkKey = (table: string, id: string) => `${table}:${id}`;

/**
 * The items some account on this device keeps "on this device only" (G-255). Another account that has no link of its
 * own for one does not upload it; "Save to account" gives it that link.
 */
export const keptOnDevice = (links: AccountLink[]): Set<string> =>
  new Set(links.filter((l) => l.deviceOnly).map((l) => linkKey(l.table, l.localId)));

export function planSync(
  locals: LocalItem[],
  remotes: RemoteRecord[],
  links: AccountLink[],
  accountId: string,
  unreadable: Iterable<string> = [],
): SyncAction[] {
  const actions: SyncAction[] = [];
  const kept = keptOnDevice(links);
  const mine = links.filter((l) => l.accountId === accountId);
  const byLocal = new Map(mine.map((l) => [linkKey(l.table, l.localId), l]));
  const byRemote = new Map(remotes.map((r) => [r.id, r]));
  // `unreadable` holds `<table>:<id>` keys: those rows are here, so they are never taken as deleted.
  const present = new Set([...locals.map((i) => linkKey(i.table, i.id)), ...unreadable]);
  // Records no link points at: one equal to an unlinked item is its upload whose reply was lost.
  const linked = new Set(mine.map((l) => l.remoteId));
  const loose = remotes.filter((r) => !r.deletedAt && !linked.has(r.id));
  for (const item of locals) {
    const link = byLocal.get(linkKey(item.table, item.id));
    if (link?.deviceOnly || (!link && kept.has(linkKey(item.table, item.id)))) continue;
    if (!link?.remoteId) {
      const at = loose.length ? canonical(item.body) : '';
      const i = loose.findIndex((r) => TABLE_OF[r.kind] === item.table && canonical(r.body) === at);
      if (i >= 0) actions.push({ type: 'relink', item, remote: loose.splice(i, 1)[0] });
      else actions.push({ type: 'create', item });
      continue;
    }
    const remote = byRemote.get(link.remoteId);
    if (!remote || remote.deletedAt) {
      actions.push({ type: 'unlink', link });
      continue;
    }
    const changedHere = item.hash !== link.syncedHash;
    const changedThere = remote.revision !== link.revision;
    if (changedHere && !changedThere) actions.push({ type: 'update', item, link, remote });
    else if (changedHere && changedThere && canonical(remote.body) === canonical(item.body))
      actions.push({ type: 'relink', item, remote });
    else if (changedHere && changedThere) actions.push({ type: 'conflict', item, link, remote });
    else if (changedThere) actions.push({ type: 'pull', item, link, remote });
  }
  for (const link of mine) {
    if (!link.remoteId || link.deviceOnly || present.has(linkKey(link.table, link.localId)))
      continue;
    const remote = byRemote.get(link.remoteId);
    if (remote && !remote.deletedAt) actions.push({ type: 'trash', link });
    else actions.push({ type: 'unlink', link });
  }
  return actions;
}

/** The badge an item shows while signed in (ADR-137, ADR-139). */
export type ItemSyncState = 'in-account' | 'waiting' | 'device-only' | 'conflict';

export function itemState(item: LocalItem, link: AccountLink | undefined): ItemSyncState {
  if (link?.deviceOnly) return 'device-only';
  if (!link?.remoteId || item.hash !== link.syncedHash) return 'waiting';
  return 'in-account';
}

export const STATE_LABEL: Record<ItemSyncState, string> = {
  get 'in-account'() {
    return t('In your account');
  },
  get waiting() {
    return t('Waiting to upload');
  },
  get 'device-only'() {
    return t('Only on this device');
  },
  get conflict() {
    return t('Conflict');
  },
};

/** What the open editor tells a pull (audit 2026-12-24, P1-06). `rowHash` is the stored row's hash before the pull. */
export interface EditorHooks {
  /** Write the waiting edits, so the sync sees them. */
  flush(): Promise<void>;
  /** The item is open with edits its stored row lacks: it is not pulled over them. */
  unsaved(table: LocalTable, id: string, rowHash: string): boolean;
  /** The pulled version is stored: show it. False when an edit arrived meanwhile. */
  pulled(table: LocalTable, id: string, body: unknown, rowHash: string): boolean;
}

export interface SyncStatus {
  state: 'idle' | 'syncing' | 'offline' | 'error';
  /** Items saved here and not yet in the account. */
  waiting: number;
  conflicts: string[];
  lastSyncAt?: string;
  error?: string;
  /** Per saved item (`table:id`), its badge. */
  items: Record<string, ItemSyncState>;
  /** Account records not on this device (ADR-137 "In your account"). */
  elsewhere: RemoteRecord[];
}
