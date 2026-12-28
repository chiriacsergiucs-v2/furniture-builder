import type { Incoming } from '@furniture-builder/android-bridge';
import { t } from '@furniture-builder/i18n';
import { SHARE_KEY } from '@furniture-builder/core/account';
import { LINK_KEY } from '@furniture-builder/core/shareCode';
import { lostWork, releaseSafetyCopy, restoreFromZip, restoreSafetyCopy } from '../persist/backup';
import { finishSignIn } from '../store/accountActions';
import { flushAutosave } from '../store/autosave';
import { useUi } from '../store/uiStore';
import { askConfirm } from '../ui/Confirm';
import { restoreText } from '../ui/SavedData';
import { openCode } from '../ui/ShareCode';
import { importFile, type ImportResult } from '../ui/shell/importFile';
import { device, sayFailed, SIGN_IN_RETURN } from './first';

const showEditor = () => {
  if (location.hash !== '#editor') location.hash = 'editor';
};
function said(r: ImportResult) {
  if (r.message) useUi.getState().setNotice(r.message);
  if (r.opened) showEditor();
}

async function takeFile(i: { file: string; name: string }) {
  const file = await device.readIncoming(i);
  if (!/\.zip$/i.test(file.name)) {
    if (
      !(await askConfirm(
        t('Open {name}? It is saved on this device as a new copy.', { name: file.name }),
        { confirmLabel: t('Open') },
      ))
    )
      return;
    // The edit under way is saved before another document takes its place.
    await flushAutosave();
    said(await importFile(file));
    return;
  }
  if (
    !(await askConfirm(
      t('Restore from {name}? What is saved here stays; other items are added beside it.', {
        name: file.name,
      }),
      { confirmLabel: t('Restore') },
    ))
  )
    return;
  await flushAutosave();
  const p = await restoreFromZip(file);
  const none = !p.actions.length && !p.identical && !p.skipped.length;
  useUi.getState().setNotice({
    ok: !none && !p.skipped.length,
    text: none
      ? t('No backup files found in {name}. Choose a backup .zip made by this app.', {
          name: file.name,
        })
      : restoreText(p),
  });
}

async function takeLink(url: string) {
  if (url.startsWith(SIGN_IN_RETURN)) {
    await finishSignIn(url);
    return;
  }
  const part = url.includes('#') ? url.slice(url.indexOf('#')) : '';
  // The app's own pages and share links: the page's listeners read them from the address.
  if (part && !part.startsWith(LINK_KEY)) location.hash = part;
  else if (part) await takeCode(part);
}

async function takeCode(text: string) {
  const ok = await askConfirm(
    t('Open the design from this link? It is saved on this device as a new copy.'),
    { confirmLabel: t('Open') },
  );
  if (!ok) return;
  await flushAutosave();
  said(await openCode(text));
}

/** A file, link or text from another app. One at a time: each may ask something. */
function startIncoming(): void {
  let last: Promise<void> = Promise.resolve();
  device.onIncoming((i: Incoming) => {
    last = last.then(async () => {
      try {
        if (i.file !== undefined) await takeFile(i);
        else if (i.url !== undefined) await takeLink(i.url);
        else {
          // A shared message may hold a link among its words.
          const link = /https:\/\/\S+/.exec(i.text)?.[0];
          if (link && (link.includes(LINK_KEY) || link.includes(SHARE_KEY))) await takeLink(link);
          else await takeCode(i.text.trim());
        }
      } catch (e) {
        if (i.file !== undefined && (e as { code?: unknown } | null)?.code === 'TOO_LARGE')
          sayFailed(
            /\.zip$/i.test(i.name)
              ? t('{name} is too large to open this way. Restore it in More › Saved data and backup, with Restore a .zip.', {
                  name: i.name,
                })
              : t('{name} is too large to open.', { name: i.name }),
          );
        else sayFailed(t('What the other app sent could not be opened.'));
      }
    });
  });
}

/** Android cleared the app's storage, but not its safety copy: offer it before anything writes over it. */
async function offerLostWork(): Promise<void> {
  const n = await lostWork();
  if (!n) return;
  const yes = await askConfirm(
    t('Android cleared the saved work, but the app kept a copy of {n|# item|# items}. Bring it back?', {
      n,
    }),
    { confirmLabel: t('Bring it back'), cancelLabel: t('Start empty') },
  );
  if (!yes) {
    // Back and a tap beside the question also mean "no" to it, and the copy is the only one: dropping it is its own
    // question. Until then the copy stays as it is and the next start asks again.
    if (
      await askConfirm(t('Drop the copy for good? It cannot be brought back.'), {
        confirmLabel: t('Drop the copy'),
        cancelLabel: t('Keep the copy'),
        danger: true,
        cancelFirst: true,
      })
    )
      await releaseSafetyCopy();
    return;
  }
  const p = await restoreSafetyCopy();
  if (p) useUi.getState().setNotice({ ok: !p.skipped.length, text: restoreText(p) });
}

/** After the app is on screen: these may ask the user something. */
export async function afterStart(): Promise<void> {
  // The copy stays as it is after a failure, and the next start asks again.
  await offerLostWork().catch(() =>
    sayFailed(t('The copy of the saved work could not be brought back. It is kept; open the app again to retry.')),
  );
  startIncoming();
}
