/**
 * Accounts, account records and share links: the shapes the app and the backend agree on (ADR-128, ADR-132). Pure;
 * the network lives in `src/online` (ADR-126).
 */
import { t } from '@furniture-builder/i18n';

export interface AccountUser {
  id: string;
  email: string;
  name?: string;
  /** How the user signed in (G-249: a Google and a password login with the same email are separate accounts). */
  provider: 'google' | 'email';
}

/** What a server record holds (ADR-128). Kinds: library pieces, local templates and the pictures they use (G-221). */
export type RecordKind = 'design' | 'template' | 'image';

export interface RemoteRecord {
  id: string;
  kind: RecordKind;
  name: string;
  body: unknown;
  bodySchema: number;
  revision: number;
  updatedAt: string;
  /** In the account Trash since then (G-228); purged after 7 days. */
  deletedAt?: string | null;
}

interface SaveRequest {
  /** Absent: a new record. */
  id?: string;
  kind: RecordKind;
  name: string;
  body: unknown;
  bodySchema: number;
  /** The revision the change started from; the server refuses a stale one (a conflict, ADR-129). */
  baseRevision?: number;
}

export type SaveResult =
  | { ok: true; record: RemoteRecord }
  | { ok: false; conflict: true }
  | { ok: false; conflict?: false; error: string };

export interface ShareLink {
  id: string;
  recordId: string;
  createdAt: string;
  stoppedAt?: string | null;
}

/** What opening a share link returns: never the owner or any account field (ADR-132). */
export interface SharedItem {
  name: string;
  kind: RecordKind;
  body: unknown;
  bodySchema: number;
  updatedAt: string;
}

/** An error whose message is already translated and plain enough to show. */
export class UserError extends Error {}

/** What the screen says for a caught error: never the provider's or the browser's own text (audit 2026-12-24, P5-42). */
export function plainError(e: unknown): string {
  if (e instanceof UserError) return e.message;
  const m = e instanceof Error ? `${e.name} ${e.message}` : '';
  return /fetch|network|failed to|import|abort|timeout|timed out/i.test(m)
    ? t('Check your connection and try again.')
    : t('Something went wrong. Try again.');
}

export type AuthResult = { ok: true; user: AccountUser } | { ok: false; error: string };

/** The backend the app talks to: Supabase in the app (`src/online/supabase.ts`), a fake in tests. */
export interface Backend {
  currentUser(): Promise<AccountUser | null>;
  signInWithPassword(email: string, password: string): Promise<AuthResult>;
  signUp(email: string, password: string): Promise<AuthResult>;
  /** Starts the full-page redirect to Google (G-247); the app comes back signed in. */
  signInWithGoogle(): Promise<{ ok: true } | { ok: false; error: string }>;
  /** Finish a sign-in that ran in the system browser, from the address it came back with (ADR-322). */
  finishSignIn?(address: string): Promise<AuthResult>;
  sendPasswordReset(email: string): Promise<{ ok: true } | { ok: false; error: string }>;
  updatePassword(password: string): Promise<AuthResult>;
  signOut(): Promise<void>;
  listRecords(): Promise<RemoteRecord[]>;
  saveRecord(r: SaveRequest): Promise<SaveResult>;
  trashRecord(id: string, trash: boolean): Promise<void>;
  purgeTrash(): Promise<number>;
  createShare(recordId: string, shareId: string): Promise<ShareLink>;
  listShares(): Promise<ShareLink[]>;
  stopShare(shareId: string): Promise<void>;
  /** The account's assistant request counts per day, for "Export my data"; null when the server cannot say. */
  assistantUsage(): Promise<{ day: string; count: number }[] | null>;
  openShare(shareId: string): Promise<SharedItem | null>;
  /**
   * The stored picture rows a shared item's boards use (ADR-325), at most `SHARE_PICTURES_MAX` together; not yet
   * checked. Empty for an unknown or stopped link; null when the server is older than its 20261226 migration.
   */
  openSharePictures(shareId: string): Promise<unknown[] | null>;
  deleteAccount(): Promise<{ ok: true } | { ok: false; error: string }>;
  /**
   * Ask the assistant (ADR-239): the request goes to the backend's `assistant` function, never to the model provider
   * directly. The reply is the function's JSON, read by `parseReply`; a refusal comes back as `{ ok: false }`.
   */
  askAssistant(body: unknown): Promise<{ ok: true; reply: unknown } | { ok: false; error: string }>;
}

/** An account remembered on this device (ADR-134, ADR-142): shown signed in at once, offline too, with no request. */
export interface KnownAccount {
  user: AccountUser;
  /** When it was last used here. */
  usedAt: string;
}

/** An unguessable share id: 128 random bits as base64url, 22 characters (ADR-131, ADR-132). */
export function newShareId(
  rand: (b: Uint8Array) => Uint8Array = (b) => crypto.getRandomValues(b),
): string {
  const bytes = rand(new Uint8Array(16));
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The most bytes of picture rows one link gives (ADR-325); `open_share_pictures` has the same limit. */
export const SHARE_PICTURES_MAX = 12 * 1024 * 1024;

/** The link form (G-258): a fragment, never sent to GitHub Pages. */
export const SHARE_KEY = '#share=';
export const shareLink = (base: string, id: string) =>
  `${base.replace(/#.*$/, '')}${SHARE_KEY}${id}`;
export function shareIdFrom(hash: string): string | null {
  if (!hash.startsWith(SHARE_KEY)) return null;
  const id = hash.slice(SHARE_KEY.length);
  return /^[A-Za-z0-9_-]{22,64}$/.test(id) ? id : null;
}

/** Days an account item stays in the Trash before `purge_trash` removes it (G-228). */
const TRASH_DAYS = 7;
const DAY_MS = 864e5;

/**
 * Whole days left before a trashed record is removed (G-279): rounded up, so an item due later today reads 1; 0 once
 * it is due. An unreadable date reads 0.
 */
export function trashDaysLeft(deletedAt: string, now: number): number {
  const at = Date.parse(deletedAt);
  if (!Number.isFinite(at)) return 0;
  return Math.max(0, Math.ceil((at + TRASH_DAYS * DAY_MS - now) / DAY_MS));
}

/**
 * The account Trash list (G-279): pieces and templates in the Trash and not yet due, most recently deleted first.
 * Pictures are left out: they come back with the item that uses them.
 */
export function trashList(records: RemoteRecord[], now: number): TrashedRecord[] {
  return records
    .filter(
      (r): r is TrashedRecord =>
        r.kind !== 'image' &&
        typeof r.deletedAt === 'string' &&
        trashDaysLeft(r.deletedAt, now) > 0,
    )
    .sort((a, b) => Date.parse(b.deletedAt) - Date.parse(a.deletedAt));
}

export type TrashedRecord = RemoteRecord & { deletedAt: string };
