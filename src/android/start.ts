/** The Android app's own part (ADR-322): `main.tsx` loads it in `vite build --mode android` only. */
import { device } from './first';
import './android.css';
import { useAway } from './away';
import { startBack } from './back';
import { startGestures } from './gestures';
import { returnToPlace, startSession } from './session';
import { startPickers } from './pickers';
import { startTitles } from './titles';
import { useTouchShell } from '../store/touchShell';

export { AndroidLayer } from './AndroidLayer';

/** Links that would open a tab: the app's own page opens over the app, everything else in the phone's browser. */
function startLinks() {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || !(e.target instanceof Element)) return;
    const a = e.target.closest<HTMLAnchorElement>('a[href]');
    if (!a) return;
    const url = new URL(a.href, location.href);
    if (url.origin === location.origin) {
      if (a.target !== '_blank') return;
      e.preventDefault();
      useAway.setState({ licences: url.href });
    } else {
      e.preventDefault();
      if (url.protocol === 'https:') void device.openUrl(url.href).catch(() => undefined);
    }
  });
}

/** A WebView has no share sheet of its own; the app asks for it by the web's own functions. */
function startShare() {
  Object.assign(navigator, {
    canShare: (d?: ShareData) => !!d?.files?.length || !!d?.url || !!d?.text,
    async share(d: ShareData) {
      const file = d.files?.[0];
      if (file) {
        // As in a browser: a share the user backed out of fails.
        if (!(await device.share(file.name, file)))
          throw new DOMException('Share cancelled.', 'AbortError');
      } else await device.shareText([d.text, d.url].filter(Boolean).join('\n'));
    },
  });
}

/** Android takes the graphics memory of an app in the background: the 3D view starts again instead of staying black. */
function startGraphics() {
  document.addEventListener(
    'webglcontextlost',
    (e) => {
      if (!(e.target instanceof Element) || !e.target.closest('.view.three')) return;
      const again = () => {
        document.removeEventListener('visibilitychange', again);
        if (document.visibilityState === 'visible') useTouchShell.getState().restartViewer();
        else document.addEventListener('visibilitychange', again);
      };
      setTimeout(again, 300);
    },
    true,
  );
}

export async function startAndroid(): Promise<void> {
  document.documentElement.classList.add('android');
  startLinks();
  startShare();
  startGraphics();
  startGestures();
  startTitles();
  startPickers();
  startSession();
  startBack();
  if (await device.restored()) returnToPlace();
}
