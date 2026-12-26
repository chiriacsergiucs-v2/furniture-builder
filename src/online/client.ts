import {
  newShareId,
  plainError,
  SHARE_PICTURES_MAX,
  UserError,
  trashList,
  type AccountUser,
  type TrashedRecord,
  type AuthResult,
  type Backend,
  type RemoteRecord,
  type ShareLink,
  type SharedItem,
} from '../core/account';
import { decodeRow, encodeRow } from '../core/backup';
import { t } from '@furniture-builder/i18n';
import { newId, validateDesign } from '../core/design';
import { validateLocalTemplate, type LocalTemplate } from '../core/catalog/local';
import { repairTwoFaced } from '../core/twoFaced';
import type { Design } from '../core/types';
import {
  contentHash,
  itemState,
  keptOnDevice,
  planSync,
  TABLE_OF,
  type AccountLink,
  type EditorHooks,
  type ItemSyncState,
  type LocalItem,
  type LocalTable,
} from '../core/sync';
import { sizeProblem } from '../core/sizeBudget';
import { imageRowProblems, MAX_FILE_PICTURES } from '../core/surface';
import { encodePicture } from '../persist/images';
import { zipStore } from '../core/zip';
import {
  accountLinksOf,
  allAccountLinks,
  deleteAccountLink,
  deleteDesign,
  deleteTemplate,
  designRows,
  imageRows,
  loadAccountLink,
  saveAccountLink,
  saveDesign,
  saveImage,
  saveTemplate,
  templateRows,
  type StoredImage,
} from '../persist/db';
import { onSavedChange } from '../persist/events';
import { onlineConfigured } from './origins';
import { browserPlatform, platform } from '../shared/platform';

/**
 * Everything online, in one lazily loaded chunk (ADR-126, G-215): sign-in (ADR-134, ADR-135, ADR-136), saving pieces,
 * templates and their pictures to the account (ADR-137) with the sync rules of ADR-129, share links (ADR-138) and
 * the privacy actions (ADR-130). The app reaches it only through `import('../online/client')`.
 */

let backend: Backend | null = null;

/** Tests and the fake backend set it; the app makes the Supabase one on first use. */
export function setBackend(b: Backend | null): void {
  backend = b;
}

/** Where the mail links and the browser sign-in come back to: the published app, also from the Android app. */
const appUrl = () =>
  platform() !== browserPlatform
    ? platform().publicUrl()
    : typeof location === 'undefined'
      ? ''
      : `${location.origin}${import.meta.env.BASE_URL ?? '/'}`;

export async function getBackend(): Promise<Backend> {
  if (backend) return backend;
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!onlineConfigured(url) || !key)
    throw new UserError(t('Accounts are not set up in this build.'));
  const { supabaseBackend } = await import('./supabase');
  backend = supabaseBackend(url!, key, appUrl(), platform().signIn);
  return backend;
}

// ---- Sync status, read by the account store (ADR-139) --------------------------------------------------------------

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
let status: SyncStatus = { state: 'idle', waiting: 0, conflicts: [], items: {}, elsewhere: [] };
const statusListeners = new Set<(s: SyncStatus) => void>();
export function onSyncStatus(l: (s: SyncStatus) => void): () => void {
  statusListeners.add(l);
  l(status);
  return () => statusListeners.delete(l);
}
const setStatus = (s: Partial<SyncStatus>) => {
  status = { ...status, ...s };
  for (const l of statusListeners) l(status);
};

// ---- Local items -----------------------------------------------------------------------------------------------------

const imageIdsIn = (v: unknown, out: Set<string>): Set<string> => {
  if (Array.isArray(v)) for (const x of v) imageIdsIn(x, out);
  else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) {
      if (
        k === 'image' &&
        x &&
        typeof x === 'object' &&
        typeof (x as { id?: unknown }).id === 'string'
      )
        out.add((x as { id: string }).id);
      else imageIdsIn(x, out);
    }
  }
  return out;
};

const imageBody = (img: StoredImage): unknown => JSON.parse(encodeRow(img));

/**
 * Library pieces, local templates and the pictures they use (G-221). Unreadable rows, and the pictures only they use,
 * are left out of `items` and named in `unreadable` (`<table>:<id>`), so sync does not take them as deleted (ADR-012).
 */
async function localItems(): Promise<{ items: LocalItem[]; unreadable: Set<string> }> {
  const items: LocalItem[] = [];
  const unreadable = new Set<string>();
  const pics = new Set<string>();
  const held = new Set<string>();
  for (const r of (await designRows()).map(repairTwoFaced)) {
    if (validateDesign(r.design).length) {
      unreadable.add(`designs:${r.id}`);
      imageIdsIn(r.design, held);
      continue;
    }
    items.push({
      table: 'designs',
      id: r.id,
      name: r.design.name,
      body: r.design,
      bodySchema: r.design.schemaVersion,
      hash: contentHash(r.design),
    });
    imageIdsIn(r.design, pics);
  }
  for (const r of (await templateRows()).map(repairTwoFaced)) {
    if (validateLocalTemplate(r.template).length) {
      unreadable.add(`templates:${r.id}`);
      imageIdsIn(r.template, held);
      continue;
    }
    items.push({
      table: 'templates',
      id: r.id,
      name: r.template.family.name,
      body: r.template,
      bodySchema: 1,
      hash: contentHash(r.template),
    });
    imageIdsIn(r.template, pics);
  }
  for (const img of await imageRows([...pics])) {
    if (!img) continue;
    const body = imageBody(img);
    items.push({
      table: 'images',
      id: img.id,
      name: img.name,
      body,
      bodySchema: 1,
      hash: contentHash(body),
    });
  }
  for (const id of held) unreadable.add(`images:${id}`);
  return { items, unreadable };
}

/** The stored row's hash now, as `localItems` computes it; undefined when the row is gone. */
async function rowHash(table: LocalTable, id: string): Promise<string | undefined> {
  if (table === 'designs') {
    const r = (await designRows()).find((x) => x.id === id);
    return r && contentHash(repairTwoFaced(r).design);
  }
  if (table === 'templates') {
    const r = (await templateRows()).find((x) => x.id === id);
    return r && contentHash(repairTwoFaced(r).template);
  }
  const img = (await imageRows([id]))[0];
  return img && contentHash(imageBody(img));
}

const links = (accountId: string) => accountLinksOf(accountId);
const putLink = (l: AccountLink) => saveAccountLink(l);
const dropLink = (l: AccountLink) => deleteAccountLink(l);

/** Store a downloaded body as a local row; validated first, never thrown. Returns the stored body or null. */
async function storeLocal(
  table: LocalTable,
  localId: string,
  body: unknown,
  name?: string,
): Promise<unknown | null> {
  if (table === 'designs') {
    const d = { ...repairTwoFaced(body as Design), id: localId, ...(name ? { name } : {}) };
    if (validateDesign(d).length) return null;
    await saveDesign(d);
    return d;
  }
  if (table === 'templates') {
    const t = { ...repairTwoFaced(body as LocalTemplate), id: localId };
    if (validateLocalTemplate(t).length) return null;
    await saveTemplate(t);
    return t;
  }
  // A picture from the account passes the checks of one from a file: type, size, and drawn again (A24-040).
  const img = decodeRow(JSON.stringify(body)) as StoredImage;
  if (imageRowProblems(img).length) return null;
  // Pictures keep their id: designs refer to them by it. One already here is never overwritten.
  const here = (await imageRows([img.id]))[0];
  if (here) return JSON.parse(encodeRow(here));
  const pic = await encodePicture(img.bytes, img.type, img.name);
  if (!pic.ok) return null;
  const clean: StoredImage = {
    id: img.id,
    name: img.name,
    type: pic.type,
    width: pic.width,
    height: pic.height,
    bytes: pic.bytes,
    createdAt: img.createdAt,
  };
  await saveImage(clean);
  return JSON.parse(encodeRow(clean));
}

/**
 * A conflict copy of the user's own template is a family of its own, or the two share one id. A copy that shadows a
 * shipped family keeps it: what to do with two shadows is the owner's decision (audit 2026-12-24, P1-41).
 */
function withNewFamily(body: unknown): unknown {
  const tpl = body as LocalTemplate | null;
  return tpl?.family && !tpl.shadows
    ? { ...tpl, family: { ...tpl.family, id: `own-${newId()}` } }
    : body;
}

/** Store these pictures from the account's records, and link them. One already here is never overwritten. */
async function fetchPictures(
  want: Set<string>,
  records: RemoteRecord[],
  accountId: string,
): Promise<void> {
  for (const r of records) {
    if (r.kind !== 'image' || r.deletedAt) continue;
    const pid = (r.body as { id?: string })?.id;
    if (!pid || !want.has(pid)) continue;
    const s = await storeLocal('images', pid, r.body);
    if (s)
      await putLink({
        accountId,
        table: 'images',
        localId: pid,
        remoteId: r.id,
        revision: r.revision,
        syncedHash: contentHash(s),
      });
  }
}

/** The pictures these bodies use that are not on this device, fetched from the account (P1-09). */
async function fetchMissingPictures(
  bodies: unknown[],
  records: RemoteRecord[],
  accountId: string,
): Promise<void> {
  const want = imageIdsIn(bodies, new Set());
  for (const img of await imageRows([...want])) if (img) want.delete(img.id);
  if (want.size) await fetchPictures(want, records, accountId);
}

// ---- Sync (ADR-129) --------------------------------------------------------------------------------------------------

let editor: EditorHooks | null = null;
export function setEditorHooks(h: EditorHooks | null): void {
  editor = h;
}

let running: Promise<void> | null = null;
let again = false;
/** Set while signing out: no new sync starts and the running one does not repeat. */
let stopping = false;

/** One tab at a time syncs or removes copies; without Web Locks the guard is per tab only. */
const withSyncLock = <T>(f: () => Promise<T>): Promise<T> =>
  typeof navigator !== 'undefined' && navigator.locks
    ? (navigator.locks.request('furniture-builder-sync', f) as Promise<T>)
    : f();

/** One sync now; a call during a sync runs one more after it. Offline or failing, the items wait here (G-225). */
export function sync(): Promise<void> {
  if (stopping) return running ?? Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await withSyncLock(syncOnce);
    } while (again && !stopping);
  })().finally(() => {
    running = null;
  });
  return running;
}

async function syncOnce(): Promise<void> {
  let user: AccountUser | null = null;
  try {
    const b = await getBackend();
    user = await b.currentUser();
    if (!user) {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      setStatus(
        offline
          ? { state: 'offline', error: undefined }
          : { state: 'error', error: t('Your session has ended. Sign in again.') },
      );
      return;
    }
    setStatus({ state: 'syncing', error: undefined });
    await editor?.flush();
    await b.purgeTrash().catch(() => 0);
    // Items that belong to another account on this device are not this account's to upload (ADR-142).
    const [{ items: all, unreadable }, remotes, ls, others] = await Promise.all([
      localItems(),
      b.listRecords(),
      // Every account's links: another account's "device only" mark holds too.
      allAccountLinks(),
      otherAccountsItems(user.id),
    ]);
    const locals = all.filter((i) => !others.has(`${i.table}:${i.id}`));
    // Items kept twice stay listed until the user has seen them in Account (G-226).
    const conflicts = [...status.conflicts];
    // The first upload the server refused (A24-010): the sync then ends failed, not idle.
    let refused: string | undefined;
    const refuse = (name: string, error?: string) => {
      if (error) refused ??= t('“{name}” did not upload: {why}', { name, why: error });
    };
    // Records this round moves to the Trash: they no longer hold on to their pictures.
    const trashed = new Set<string>();
    /** A picture a live record still uses, perhaps one that is not on this device (P1-08). */
    const usedByRecord = (pictureId: string) =>
      remotes.some(
        (r) =>
          r.kind !== 'image' &&
          !r.deletedAt &&
          !trashed.has(r.id) &&
          imageIdsIn(r.body, new Set()).has(pictureId),
      );
    const isPicture = (a: { type: string; link?: AccountLink }) =>
      a.type === 'trash' && a.link?.table === 'images' ? 1 : 0;
    const plan = planSync(locals, remotes, ls, user.id, unreadable);
    // Pictures are trashed last, after the pieces that used them.
    for (const a of plan.sort((x, y) => isPicture(x) - isPicture(y))) {
      if (a.type === 'create') {
        const r = await b.saveRecord({
          kind: kindOf(a.item.table),
          name: a.item.name,
          body: a.item.body,
          bodySchema: a.item.bodySchema,
        });
        if (r.ok)
          await putLink({
            accountId: user.id,
            table: a.item.table,
            localId: a.item.id,
            remoteId: r.record.id,
            revision: r.record.revision,
            syncedHash: a.item.hash,
          });
        else refuse(a.item.name, r.conflict ? undefined : r.error);
      } else if (a.type === 'relink') {
        await putLink({
          accountId: user.id,
          table: a.item.table,
          localId: a.item.id,
          remoteId: a.remote.id,
          revision: a.remote.revision,
          syncedHash: a.item.hash,
        });
      } else if (a.type === 'update') {
        const r = await b.saveRecord({
          id: a.link.remoteId,
          kind: kindOf(a.item.table),
          name: a.item.name,
          body: a.item.body,
          bodySchema: a.item.bodySchema,
          baseRevision: a.link.revision,
        });
        if (r.ok)
          await putLink({ ...a.link, revision: r.record.revision, syncedHash: a.item.hash });
        else if (r.conflict)
          again = true; // the next round sees the newer revision and keeps both
        else refuse(a.item.name, r.error);
      } else if (a.type === 'pull') {
        // Edits not stored yet: left for the next save, which then differs on both sides and keeps both (G-226).
        if (editor?.unsaved(a.item.table, a.item.id, a.item.hash)) continue;
        // `locals` was read before the network calls: a row saved or deleted since is planned again (P1-07).
        if ((await rowHash(a.item.table, a.item.id)) !== a.item.hash) {
          again = true;
          continue;
        }
        // Before the piece is shown, so it shows with its pictures.
        await fetchMissingPictures([a.remote.body], remotes, user.id);
        const stored = await storeLocal(a.item.table, a.item.id, a.remote.body);
        if (!stored) {
          refused ??= cannotStore(a.item.name);
          continue;
        }
        if (editor && !editor.pulled(a.item.table, a.item.id, stored, a.item.hash)) {
          // The link stays behind, so the edit that arrived meanwhile is a conflict, not a clean upload.
          again = true;
          continue;
        }
        await putLink({
          ...a.link,
          revision: a.remote.revision,
          syncedHash: contentHash(stored),
        });
      } else if (a.type === 'conflict') {
        // Keep both (G-226): the account's version becomes a new copy here, linked to its record; this device's
        // version is uploaded as a new record on the next round.
        const copyId = a.item.table === 'images' ? a.item.id : newId();
        await fetchMissingPictures([a.remote.body], remotes, user.id);
        const stored =
          a.item.table === 'images'
            ? a.item.body
            : await storeLocal(
                a.item.table,
                copyId,
                a.item.table === 'templates' ? withNewFamily(a.remote.body) : a.remote.body,
                a.item.table === 'designs'
                  ? t('{name} (from your account)', { name: a.remote.name })
                  : undefined,
              );
        // The link stays while the account's version cannot be stored: nothing is kept twice yet.
        if (!stored) {
          refused ??= cannotStore(a.item.name);
          continue;
        }
        await dropLink(a.link);
        if (a.item.table !== 'images')
          await putLink({
            accountId: user.id,
            table: a.item.table,
            localId: copyId,
            remoteId: a.remote.id,
            revision: a.remote.revision,
            syncedHash: contentHash(stored),
          });
        conflicts.push(a.item.name);
        again = true;
      } else if (a.type === 'trash') {
        // The link stays, so the picture is trashed once nothing uses it (pieces are planned first).
        if (a.link.table === 'images' && usedByRecord(a.link.localId)) continue;
        await b.trashRecord(a.link.remoteId!, true);
        trashed.add(a.link.remoteId!);
        await dropLink(a.link);
      } else {
        // Trashed or gone from the account: the item stays here, now only on this device.
        const here = locals.some((i) => i.table === a.link.table && i.id === a.link.localId);
        if (here)
          await putLink({
            accountId: a.link.accountId,
            table: a.link.table,
            localId: a.link.localId,
            deviceOnly: true,
          });
        else await dropLink(a.link);
      }
    }
    // A picture uploaded after its piece was taken arrives on a later sync.
    const kept = (await localItems()).items.filter((i) => i.table !== 'images');
    await fetchMissingPictures(
      kept.filter((i) => !others.has(`${i.table}:${i.id}`)).map((i) => i.body),
      remotes,
      user.id,
    );
    await refreshStatus(user, conflicts);
    if (refused) {
      // A lost connection is said as offline, like a thrown one.
      const offline = refused.includes(t('Check your connection and try again.'));
      setStatus({ state: offline ? 'offline' : 'error', error: refused });
    } else setStatus({ state: 'idle', lastSyncAt: new Date().toISOString() });
  } catch (e) {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (user) await refreshStatus(user, status.conflicts, false).catch(() => {});
    setStatus({
      state:
        offline ||
        /connection/i.test(String(e)) ||
        String(e).includes(t('Check your connection and try again.'))
          ? 'offline'
          : 'error',
      error: plainError(e),
    });
  }
}

const cannotStore = (name: string) =>
  t('“{name}” could not be updated from your account. Update the app.', { name });

const kindOf = (t: LocalTable) =>
  t === 'designs' ? 'design' : t === 'templates' ? 'template' : 'image';

async function refreshStatus(user: AccountUser, conflicts: string[], online = true): Promise<void> {
  const [{ items: all }, every, others] = await Promise.all([
    localItems(),
    allAccountLinks(),
    otherAccountsItems(user.id),
  ]);
  const ls = every.filter((l) => l.accountId === user.id);
  const kept = keptOnDevice(every);
  const locals = all.filter((i) => !others.has(`${i.table}:${i.id}`));
  const byKey = new Map(ls.map((l) => [`${l.table}:${l.localId}`, l]));
  const items: Record<string, ItemSyncState> = {};
  let waiting = 0;
  for (const i of locals) {
    const key = `${i.table}:${i.id}`;
    const own = byKey.get(key);
    const s = !own && kept.has(key) ? 'device-only' : itemState(i, own);
    items[`${i.table}:${i.id}`] = s;
    if (s === 'waiting') waiting++;
  }
  let elsewhere = status.elsewhere;
  if (online) {
    const remotes = await (await getBackend()).listRecords();
    const linked = new Set(ls.map((l) => l.remoteId));
    elsewhere = remotes.filter((r) => !r.deletedAt && r.kind !== 'image' && !linked.has(r.id));
  }
  setStatus({ items, waiting, conflicts, elsewhere });
}

let stopAuto: (() => void) | null = null;
/** Sync after saves (debounced), when the connection comes back, and once now. */
export function startAutoSync(delayMs = 3000): void {
  stopAuto?.();
  let t: ReturnType<typeof setTimeout> | undefined;
  const later = () => {
    clearTimeout(t);
    t = setTimeout(() => void sync(), delayMs);
  };
  const off = onSavedChange((c) => {
    if (c.table === 'designs' || c.table === 'templates' || c.table === 'images') later();
  });
  const onOnline = () => void sync();
  if (typeof window !== 'undefined') window.addEventListener('online', onOnline);
  stopAuto = () => {
    off();
    clearTimeout(t);
    if (typeof window !== 'undefined') window.removeEventListener('online', onOnline);
  };
  void sync();
}
/** The user has seen the items kept twice (the Account panel closed). */
export function clearConflicts(): void {
  if (status.conflicts.length) setStatus({ conflicts: [] });
}

export function stopAutoSync(): void {
  stopAuto?.();
  stopAuto = null;
}

/** "Keep on this device only" (G-255), and back. */
export async function setDeviceOnly(
  accountId: string,
  table: LocalTable,
  localId: string,
  on: boolean,
): Promise<void> {
  const cur = await loadAccountLink(accountId, table, localId);
  if (on) {
    if (cur?.remoteId) await (await getBackend()).trashRecord(cur.remoteId, true);
    await putLink({ accountId, table, localId, deviceOnly: true });
  } else if (keptOnDevice(await allAccountLinks()).has(`${table}:${localId}`))
    // Saved to this account on purpose, although an account on this device keeps it local.
    await putLink({ accountId, table, localId });
  else if (cur) await dropLink(cur);
  void sync();
}

const KIND_WORD: Record<RemoteRecord['kind'], string> = {
  design: t('design'),
  template: t('template'),
  image: t('image'),
};

/** Open an account record that is not on this device: a validated local copy, linked to it (ADR-137). */
export async function openFromAccount(
  remote: RemoteRecord,
): Promise<{ ok: true; table: LocalTable; id: string } | { ok: false; error: string }> {
  const b = await getBackend();
  const user = await b.currentUser();
  if (!user) return { ok: false, error: t('Sign in first.') };
  const table = TABLE_OF[remote.kind];
  // Pictures it uses come too, when they are in the account and missing here.
  const want = imageIdsIn(remote.body, new Set());
  if (want.size) await fetchPictures(want, await b.listRecords(), user.id);
  const id = newId();
  const stored = await storeLocal(table, id, remote.body);
  if (!stored)
    return {
      ok: false,
      error: t('“{name}” could not be opened: it is not a valid {kind}.', {
        name: remote.name,
        kind: KIND_WORD[remote.kind],
      }),
    };
  await putLink({
    accountId: user.id,
    table,
    localId: id,
    remoteId: remote.id,
    revision: remote.revision,
    syncedHash: contentHash(stored),
  });
  await refreshStatus(user, status.conflicts).catch(() => {});
  return { ok: true, table, id };
}

// ---- Account Trash (G-228, G-279) -----------------------------------------------------------------------------------

/** Pieces and templates in the account Trash, not yet due, most recently deleted first. */
export async function listTrash(now = Date.now()): Promise<TrashedRecord[]> {
  return trashList(await (await getBackend()).listRecords(), now);
}

/**
 * Restore an item from the account Trash, with the trashed pictures it uses. It comes back to the account, where
 * "In your account" lists it to open on this device (ADR-137); nothing on this device changes.
 */
export async function restoreFromTrash(id: string): Promise<void> {
  const b = await getBackend();
  const records = await b.listRecords();
  const rec = records.find((r) => r.id === id);
  if (!rec)
    throw new UserError(t('This item was already removed for good. It cannot be restored.'));
  await b.trashRecord(id, false);
  const pics = imageIdsIn(rec.body, new Set());
  if (pics.size)
    for (const r of records)
      if (r.kind === 'image' && r.deletedAt) {
        const pid = (r.body as { id?: string })?.id;
        if (pid && pics.has(pid)) await b.trashRecord(r.id, false);
      }
  void sync();
}

// ---- Sign-in (ADR-134, ADR-135, ADR-136) -----------------------------------------------------------------------------

/** Throws when the session cannot be checked (a weak network): null means signed out. */
export async function currentUser(): Promise<AccountUser | null> {
  return (await getBackend()).currentUser();
}
export const signIn = async (email: string, password: string): Promise<AuthResult> =>
  (await getBackend()).signInWithPassword(email, password);
export const signUp = async (email: string, password: string): Promise<AuthResult> =>
  (await getBackend()).signUp(email, password);
export const signInWithGoogle = async () => (await getBackend()).signInWithGoogle();
/** The Android app came back from the browser sign-in with this address (ADR-322). */
export const finishSignIn = async (address: string) =>
  (await getBackend()).finishSignIn?.(address) ?? {
    ok: false as const,
    error: t('Google sign-in did not finish. Try again.'),
  };
export const sendReset = async (email: string) => (await getBackend()).sendPasswordReset(email);
export const updatePassword = async (password: string) =>
  (await getBackend()).updatePassword(password);

/**
 * Sign out. With `removeCopies`, this device's copies of the account's items go too (G-227; default keep), except the
 * ones with changes the account does not have yet: those stay, linked, and upload at the next sign-in. Returns how
 * many stayed for that reason.
 */
export async function signOut(accountId: string, removeCopies = false): Promise<number> {
  stopAutoSync();
  stopping = true;
  try {
    again = false;
    await running?.catch(() => {});
    return await withSyncLock(() => removeAndSignOut(accountId, removeCopies));
  } finally {
    stopping = false;
  }
}

async function removeAndSignOut(accountId: string, removeCopies: boolean): Promise<number> {
  let stayed = 0;
  let removalFailed = false;
  if (removeCopies) {
    try {
      const ls = await links(accountId);
      const { items, unreadable } = await localItems();
      const here = new Map(items.map((i) => [`${i.table}:${i.id}`, i]));
      for (const l of ls) {
        if (!l.remoteId) continue;
        if (l.table !== 'images') {
          const key = `${l.table}:${l.localId}`;
          const item = here.get(key);
          // A row this app cannot read is never deleted (ADR-012).
          if (unreadable.has(key) || (item && item.hash !== l.syncedHash)) {
            stayed++;
            continue;
          }
        }
        if (l.table === 'designs') await deleteDesign(l.localId);
        else if (l.table === 'templates') await deleteTemplate(l.localId);
        await dropLink(l);
      }
    } catch (e) {
      console.error('could not remove the account’s copies', e);
      removalFailed = true;
    }
  }
  await (await getBackend()).signOut();
  setStatus({ state: 'idle', waiting: 0, conflicts: [], items: {}, elsewhere: [] });
  if (removalFailed)
    throw new UserError(
      t('Some copies of your account’s items could not be removed from this device.'),
    );
  return stayed;
}

/** Local items that belong to another account than this one (ADR-142): hidden, never removed. */
export async function otherAccountsItems(accountId: string | null): Promise<Set<string>> {
  const all = await allAccountLinks();
  const mine = new Set(
    all.filter((l) => l.accountId === accountId).map((l) => `${l.table}:${l.localId}`),
  );
  return new Set(
    all
      .filter(
        (l) => l.accountId !== accountId && l.remoteId && !mine.has(`${l.table}:${l.localId}`),
      )
      .map((l) => `${l.table}:${l.localId}`),
  );
}

// ---- Share links (ADR-132, ADR-138) ----------------------------------------------------------------------------------

/** The pictures a saved item uses and, of those, the ones its account has no record of yet. */
async function picturesOf(
  accountId: string,
  table: LocalTable,
  localId: string,
): Promise<{ ids: string[]; notUploaded: Set<string> }> {
  const body =
    table === 'designs'
      ? (await designRows()).find((r) => r.id === localId)?.design
      : table === 'templates'
        ? (await templateRows()).find((r) => r.id === localId)?.template
        : undefined;
  const ids = [...imageIdsIn(body, new Set())];
  const notUploaded = new Set<string>();
  for (const id of ids)
    if (!(await loadAccountLink(accountId, 'images', id))?.remoteId) notUploaded.add(id);
  return { ids, notUploaded };
}

/**
 * What a link to this item says of its board pictures (ADR-325): how many it uses, how many stay behind, and whether
 * the server sends pictures at all.
 */
export async function sharePictures(
  table: LocalTable,
  localId: string,
): Promise<{ total: number; left: number; supported: boolean }> {
  const b = await getBackend();
  const user = await b.currentUser();
  const { ids, notUploaded } = user
    ? await picturesOf(user.id, table, localId)
    : { ids: [], notUploaded: new Set<string>() };
  if (!ids.length) return { total: 0, left: 0, supported: true };
  // An empty id names no link: the answer only tells whether the server knows the question.
  if ((await b.openSharePictures('')) === null)
    return { total: ids.length, left: ids.length, supported: false };
  let left = notUploaded.size;
  let sum = 0;
  // The server sends the smallest first, up to its limit.
  const sizes = (await imageRows(ids.filter((id) => !notUploaded.has(id))))
    .map((img) => (img ? JSON.stringify(imageBody(img)).length : 0))
    .sort((x, y) => x - y);
  for (const size of sizes) if ((sum += size) > SHARE_PICTURES_MAX) left++;
  return { total: ids.length, left, supported: true };
}

/**
 * Store the board pictures of a shared item before its copy is saved (ADR-325): only the ones it uses and this device
 * lacks, each checked and drawn again like one from a file. Returns how many are missing after; never throws, so the
 * copy opens without them.
 */
export async function takeSharePictures(shareId: string, body: unknown): Promise<number> {
  const want = imageIdsIn(body, new Set());
  try {
    for (const img of await imageRows([...want])) if (img) want.delete(img.id);
    if (!want.size) return 0;
    const pictures = (await (await getBackend()).openSharePictures(shareId)) ?? [];
    for (const p of pictures.slice(0, MAX_FILE_PICTURES)) {
      const id = (p as { id?: unknown } | null)?.id;
      if (typeof id !== 'string' || !want.has(id)) continue;
      try {
        if (await storeLocal('images', id, p)) want.delete(id);
      } catch {
        /* a picture that cannot be read or stored stays missing */
      }
    }
  } catch {
    /* no connection, or too many opens: the pictures stay missing */
  }
  return want.size;
}

/** A link for a saved item that is in the account; the item is uploaded first when needed. */
export async function createShare(
  table: LocalTable,
  localId: string,
): Promise<{ ok: true; share: ShareLink } | { ok: false; error: string }> {
  const b = await getBackend();
  const user = await b.currentUser();
  if (!user) return { ok: false, error: t('Sign in to share a link.') };
  let link = await loadAccountLink(user.id, table, localId);
  // The pictures go with the link too (ADR-325), so they are uploaded first as well.
  if (!link?.remoteId || (await picturesOf(user.id, table, localId)).notUploaded.size) {
    await sync();
    link = await loadAccountLink(user.id, table, localId);
  }
  if (!link?.remoteId) return { ok: false, error: t('Save to account first to share a link.') };
  try {
    return { ok: true, share: await b.createShare(link.remoteId, newShareId()) };
  } catch (e) {
    return { ok: false, error: plainError(e) };
  }
}

export async function listShares(): Promise<(ShareLink & { name: string })[]> {
  const b = await getBackend();
  const [shares, records] = await Promise.all([b.listShares(), b.listRecords()]);
  const names = new Map(records.map((r) => [r.id, r.name]));
  return shares.map((s) => ({ ...s, name: names.get(s.recordId) ?? '' }));
}
export const stopShare = async (id: string) => (await getBackend()).stopShare(id);
/** The local item's record id in the current account, for "Shared links" per item. */
export async function remoteIdOf(table: LocalTable, localId: string): Promise<string | undefined> {
  const user = await currentUser().catch(() => null);
  return user ? (await loadAccountLink(user.id, table, localId))?.remoteId : undefined;
}

/** Open a shared item (anyone with the link, G-236): what the server returns, not yet stored. */
export async function openShare(
  id: string,
): Promise<{ ok: true; item: SharedItem } | { ok: false; error: string }> {
  try {
    const item = await (await getBackend()).openShare(id);
    // A link's content comes from someone else: too large a document is refused before it is shown (S5).
    const tooLarge = item && sizeProblem(item.body, item.name);
    if (tooLarge) return { ok: false, error: tooLarge };
    return item
      ? { ok: true, item }
      : { ok: false, error: t('This link no longer works. Ask the owner for a new one.') };
  } catch (e) {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return {
      ok: false,
      error: offline
        ? t('You are offline. Open this link when you are back online.')
        : plainError(e),
    };
  }
}

// ---- Privacy (ADR-130) -----------------------------------------------------------------------------------------------

/** Every record of the account as the files the app imports, plus the account fields, in one .zip. */
export async function exportMyData(): Promise<{ blob: Blob; name: string }> {
  const b = await getBackend();
  const user = await b.currentUser();
  if (!user) throw new UserError(t('Sign in first.'));
  const enc = new TextEncoder();
  const records = await b.listRecords();
  const shares = await b.listShares();
  const assistantUsage = await b.assistantUsage();
  const files = [
    {
      name: 'account.json',
      data: enc.encode(JSON.stringify({ user, shares, assistantUsage }, null, 2)),
    },
    ...records.map((r) => ({
      name: `${TABLE_OF[r.kind]}/${r.id}.json`,
      data: enc.encode(JSON.stringify(r.body, null, 2)),
    })),
  ];
  return {
    blob: new Blob([zipStore(files, new Date()) as BlobPart], { type: 'application/zip' }),
    name: `furniture-builder-account-${new Date().toISOString().slice(0, 10)}.zip`,
  };
}

/** Delete my account: every record and share link, at once (G-232). This device's rows stay. */
export async function deleteMyAccount(
  accountId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  // The automatic upload stops only once the server confirms the deletion (ADR-264): a failed or thrown request
  // leaves the signed-in user's uploads running.
  const r = await (await getBackend()).deleteAccount();
  if (r.ok) {
    stopAutoSync();
    // "Keep on this device only" outlives the account, so the next account does not upload the item (A24-009).
    for (const l of await links(accountId)) if (!l.deviceOnly) await dropLink(l);
    setStatus({ state: 'idle', waiting: 0, conflicts: [], items: {}, elsewhere: [] });
  }
  return r;
}

// ---- The assistant (ADR-239) ---------------------------------------------------------------------------------------

/** Send one assistant request through the backend; a failure comes back as its message, never thrown. */
export async function askAssistant(
  body: unknown,
): Promise<{ ok: true; reply: unknown } | { ok: false; error: string }> {
  try {
    const b = await getBackend();
    return await b.askAssistant(body);
  } catch (e) {
    return {
      ok: false,
      error: plainError(e),
    };
  }
}
