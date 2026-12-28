// ADR-326: what the phone does with an account, without screen or network code: the backend is passed in, so the root
// tests can cover it. Nothing here removes anything from the phone or from the account.
import { plainError, type Backend, type AccountUser } from '@furniture-builder/core/account';
import { newId, validateDesign } from '@furniture-builder/core/design';
import { sizeProblem } from '@furniture-builder/core/sizeBudget';
import { TABLE_OF } from '@furniture-builder/core/sync';
import { repairTwoFaced } from '@furniture-builder/core/twoFaced';
import type { Design } from '@furniture-builder/core/types';
import { zipStore } from '@furniture-builder/core/zip';
import { t } from '@furniture-builder/i18n';

/** Where the phone keeps which record a piece belongs to. */
export interface Links {
  accountLink(account: string, id: string): { remoteId: string; revision: number } | undefined;
  saveAccountLink(account: string, id: string, remoteId: string, revision: number): boolean;
}

export type Saved =
  { ok: true; remoteId: string; keptBoth: boolean } | { ok: false; error: string };

/**
 * Saves the piece to the account, on request only. Its own record is updated; when that changed elsewhere since, a
 * second record is made, so both are kept (ADR-129). A record in the account's Trash is left there.
 */
export async function saveToAccount(
  backend: Backend,
  account: string,
  design: Design,
  links: Links,
): Promise<Saved> {
  try {
    const link = links.accountLink(account, design.id);
    const records = link ? await backend.listRecords() : [];
    const live = records.find((r) => r.id === link?.remoteId && !r.deletedAt);
    const item = {
      kind: 'design' as const,
      name: design.name,
      body: design,
      bodySchema: design.schemaVersion,
    };
    let result = await backend.saveRecord(
      live ? { ...item, id: live.id, baseRevision: link!.revision } : item,
    );
    const keptBoth = !result.ok && !!result.conflict;
    if (keptBoth) result = await backend.saveRecord(item);
    if (!result.ok)
      return {
        ok: false,
        error: result.conflict ? t('Something went wrong. Try again.') : result.error,
      };
    links.saveAccountLink(account, design.id, result.record.id, result.record.revision);
    return { ok: true, remoteId: result.record.id, keptBoth };
  } catch (e) {
    return { ok: false, error: plainError(e) };
  }
}

/** A stored or shared body as a piece this app can open, or undefined. */
export function pieceOf(body: unknown): Design | undefined {
  try {
    const doc = repairTwoFaced(body);
    return validateDesign(doc).length ? undefined : (doc as Design);
  } catch {
    return undefined;
  }
}

/** The piece as a new one of this phone. */
export const asNewPiece = (design: Design, now = new Date()): Design => ({
  ...design,
  id: newId(),
  updatedAt: now.toISOString(),
});

export type Opened = { ok: true; name: string; design: Design } | { ok: false; error: string };

/** What a share link holds, checked before it is shown. */
export async function readShared(backend: Backend, id: string): Promise<Opened> {
  try {
    const item = await backend.openShare(id);
    if (!item)
      return { ok: false, error: t('This link no longer works. Ask the owner for a new one.') };
    const tooLarge = sizeProblem(item.body, item.name);
    if (tooLarge) return { ok: false, error: tooLarge };
    if (item.kind === 'template')
      return { ok: false, error: t('This link holds a template. Open it in the web app.') };
    const design = item.kind === 'design' ? pieceOf(item.body) : undefined;
    return design
      ? { ok: true, name: item.name, design }
      : {
          ok: false,
          error: t('This shared item is not a valid piece or template, so it cannot be opened.'),
        };
  } catch (e) {
    return { ok: false, error: plainError(e) };
  }
}

/** "Export my data" (ADR-130): the same files as the web app's. */
export async function accountExport(
  backend: Backend,
  user: AccountUser,
  now = new Date(),
): Promise<{ name: string; bytes: Uint8Array }> {
  const records = await backend.listRecords();
  const shares = await backend.listShares();
  const assistantUsage = await backend.assistantUsage();
  const enc = new TextEncoder();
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
    name: `furniture-builder-account-${now.toISOString().slice(0, 10)}.zip`,
    bytes: zipStore(files, now),
  };
}
