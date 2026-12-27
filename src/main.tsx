// First: the chosen language, before any module makes its texts (ADR-153); its dictionary loads before the app
// (ADR-229).
import { langReady } from './langInit';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow-semi-condensed/500.css';
import '@fontsource/barlow-semi-condensed/600.css';
// Barlow has no Cyrillic: Fira Sans covers Russian text, loaded only for those letters (ADR-153).
import '@fontsource/fira-sans/cyrillic-400.css';
import '@fontsource/fira-sans/cyrillic-500.css';
import '@fontsource/fira-sans/cyrillic-600.css';
import '@fontsource/fira-sans-condensed/cyrillic-500.css';
import '@fontsource/fira-sans-condensed/cyrillic-600.css';
import './styles.css';
import { t } from '@furniture-builder/i18n';
import { applyTheme } from './store/useTheme';
import { applyThemeVars } from './store/themeVars';
import { applyThemeColours } from './store/themeColours';
import { installCutTitles } from './ui/cutTitle';
import { isFramed } from './ui/framed';
import { registerSW } from 'virtual:pwa-register';

applyTheme();
applyThemeVars();
applyThemeColours();
installCutTitles();

/**
 * The app is imported only after the language's dictionary has loaded (ADR-229): its modules call `t()` at load, and
 * the Russian dictionary is a lazy chunk English users never fetch.
 */
async function start(): Promise<void> {
  await langReady;
  if (isFramed(window)) {
    const open = Object.assign(document.createElement('a'), {
      href: window.location.href,
      target: '_blank',
      rel: 'noopener',
      textContent: t('Furniture Builder does not run inside another page. Open it in its own tab.'),
    });
    document.getElementById('root')!.append(open);
    return;
  }
  // The Android app (ADR-322): its device functions and its own touch layer, in a build of their own. The web build
  // drops this branch, so it ships none of that code.
  const android = import.meta.env.MODE === 'android' ? await import('./android/start') : null;
  await android?.startAndroid();
  const { App } = await import('./ui/App');
  const { AppBoundary } = await import('./ui/LoadBoundary');
  const { startAutosave } = await import('./store/autosave');
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AppBoundary>
        <App />
        {android && <android.AndroidLayer />}
      </AppBoundary>
    </StrictMode>,
  );
  // The start-up reopen and the autosave run once, beside the app, not inside a component (MU-12).
  startAutosave();
}
// The app's own chunks can fail to load (a new version replaced them, a broken cache): say so, never a blank page.
start().catch((e: unknown) => {
  console.error(e);
  const msg = Object.assign(document.createElement('p'), {
    className: 'alert error',
    textContent: t('This part of the app could not be loaded.'),
  });
  msg.setAttribute('role', 'alert');
  const reload = Object.assign(document.createElement('button'), {
    textContent: t('Reload'),
    type: 'button',
    className: 'btn sm',
  });
  reload.onclick = () => window.location.reload();
  document.getElementById('root')!.replaceChildren(msg, reload);
});

// Offline support. New versions wait for the user instead of reloading mid-edit. Only the tab where `Update now` was
// clicked reloads, after its edits are written; another tab keeps running and reloads on its own click.
// A framed page starts nothing, so it caches nothing either (P2-18).
let updateClicked = false;
let newWorkerActive = false;
async function reloadAfterSaving() {
  const { flushAutosave } = await import('./store/autosave');
  await flushAutosave().finally(() => window.location.reload());
}
const updateSW = (isFramed(window) ? () => async () => {} : registerSW)({
  onNeedReload() {
    newWorkerActive = true;
    if (updateClicked) void reloadAfterSaving();
  },
  onNeedRefresh() {
    const bar = document.createElement('div');
    bar.className = 'toast';
    bar.setAttribute('role', 'status');
    const msg = document.createElement('span');
    bar.append(msg);
    const btn = Object.assign(document.createElement('button'), {
      textContent: t('Update now'),
      type: 'button',
      className: 'btn primary sm',
    });
    btn.onclick = () => {
      updateClicked = true;
      // Already taken over from another tab: no worker is waiting, so reload directly.
      if (newWorkerActive) void reloadAfterSaving();
      else void updateSW();
    };
    bar.append(btn);
    const later = Object.assign(document.createElement('button'), {
      textContent: t('Later'),
      type: 'button',
      className: 'btn sm',
    });
    later.onclick = () => bar.remove();
    bar.append(later);
    document.body.append(bar);
    // Filled after the status region is in the page, so it is announced (WCAG 4.1.3).
    setTimeout(() => (msg.textContent = t('A new version is ready.')), 100);
  },
});
