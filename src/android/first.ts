/**
 * What must be in place before any other module of the app loads: the words that name the phone (texts are made at
 * module load) and the device functions behind `platform()`. Imported first by `start.ts`.
 */
import { setPhoneWording, t } from '@furniture-builder/i18n';
import {
  createDevice,
  isFolderToken,
  SAFETY_COPY,
  type FolderToken,
} from '@furniture-builder/android-bridge';
import { setPlatform } from '../shared/platform';
import { useTouchShell } from '../store/touchShell';
import { useUi } from '../store/uiStore';
import { useAway } from './away';

export const device = createDevice(undefined, () => ({
  saved: t('Saved {name}.'),
  failed: t('The file could not be saved. Export it again.'),
}));

/** Where the web app is published: links other people open. */
export const PUBLIC_URL = 'https://chiriacsergiucs-v2.github.io/furniture-builder/';
/** The way back from signing in in the browser; also in AndroidManifest.xml and the backend's allowed redirects. */
export const SIGN_IN_RETURN = 'io.github.chiriacsergiucsv2.furniturebuilder://auth';

export const sayFailed = (text: string) => useUi.getState().setNotice({ ok: false, text });

setPhoneWording(true);
useTouchShell.setState({ on: true });
setPlatform({
  // The user picks what to do with the file (`OutgoingDialog`); the answer comes back through the store.
  saveFile: (name, data) =>
    new Promise((resolve) => {
      useAway.getState().outgoing?.resolve(false);
      useAway.setState({ outgoing: { name, data, resolve } });
    }),
  printPage: async (name) => {
    try {
      await device.print(name);
    } catch {
      sayFailed(t('This phone could not print.'));
    }
  },
  printHtml: (name, html) => {
    device.print(name, html).catch(() => sayFailed(t('This phone could not print.')));
    return true;
  },
  publicUrl: () => PUBLIC_URL,
  folder: {
    safetyCopy: device.folder(SAFETY_COPY),
    async pick(keep) {
      const p = await device.pickFolder(keep);
      return p && { handle: p.handle, stored: p.token };
    },
    revive: (stored) => (isFolderToken(stored) ? device.folder(stored) : undefined),
    chosen: (stored) => device.useFolder(stored as FolderToken),
  },
  signIn: { returnTo: SIGN_IN_RETURN, open: (url) => device.openUrl(url) },
});
