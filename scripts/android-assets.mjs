// Copies the Android web build (`dist-android`) into the Android project's assets, with Capacitor's settings. It does
// what `cap sync` does for an app whose one plugin is its own; Capacitor's CLI is not used because it carries
// telemetry (CLAUDE.md, Engineering conventions; ADR-322).
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const from = `${root}dist-android`;
const assets = `${root}android/app/src/main/assets`;

if (!existsSync(`${from}/index.html`)) {
  console.error('dist-android is missing: run "pnpm android:web".');
  process.exit(1);
}

const config = {
  appId: 'io.github.chiriacsergiucsv2.furniturebuilder',
  appName: 'Furniture Builder',
  webDir: 'public',
  // Shown instead of the app when the phone's WebView is older than `minWebViewVersion`.
  server: { errorPath: 'update-webview.html' },
  // The console of a release build stays out of the phone's log.
  loggingBehavior: 'debug',
  // The build's own target (Vite's default browsers) needs Chrome 111; an older WebView is told to update.
  android: {
    backgroundColor: '#22272a',
    minWebViewVersion: 111,
    // The app has no service worker: all its files are in the app.
    resolveServiceWorkerRequests: false,
  },
  // The app's bars are dark in both themes, so the clock and the battery are light.
  plugins: { SystemBars: { style: 'DARK' } },
};

rmSync(assets, { recursive: true, force: true });
mkdirSync(assets, { recursive: true });
cpSync(from, `${assets}/public`, { recursive: true });
const UPDATE = [
  'Furniture Builder needs a newer Android System WebView. Update it in the Play Store, then open the app again.',
  'Для Furniture Builder нужна более новая версия Android System WebView. Обновите её в Play Маркете и откройте приложение снова.',
];
writeFileSync(
  `${assets}/public/${config.server.errorPath}`,
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Furniture Builder</title>
<body style="margin:15vh 24px;font:18px/1.5 sans-serif;color:#eee;background:#22272a">
${UPDATE.map((p) => `<p>${p}</p>`).join('\n')}
`,
);
writeFileSync(`${assets}/capacitor.config.json`, `${JSON.stringify(config, null, 2)}\n`);
writeFileSync(`${assets}/capacitor.plugins.json`, '[]\n');
console.log(`Copied dist-android to ${assets.slice(root.length)}.`);
