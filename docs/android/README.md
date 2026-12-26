# The Android app: how it is built and how it works

The decision is [ADR-322](../adr/ADR-322-android-app-around-the-web-app.md). Other documents here:

| Document | What it holds |
| --- | --- |
| [navigation-and-editing.md](navigation-and-editing.md) | How viewing, selecting and editing work on a phone |
| [decisions.md](decisions.md) | The decision ledger, waiting for acknowledgment |
| [verification.md](verification.md) | What was checked, the measurements, what is unverified, the limits |
| [capability-register.md](capability-register.md) | The 198 capabilities of the web app and where each stands on Android |
| [domain-research.md](domain-research.md) | How other phone apps solve this |
| [viewer-editor-comparison.md](viewer-editor-comparison.md) | Viewer, editor and shell options compared |
| [editing-audit.md](editing-audit.md) | What was hard on a phone before this work |

## Build

Needs Node 24, pnpm 12, a JDK 21, and the Android SDK with `platforms;android-37.0` and `build-tools;37.0.0`
(`ANDROID_HOME` set). Gradle comes with the project.

```sh
pnpm install --frozen-lockfile
pnpm android:web        # the web app into android/app/src/main/assets
cd android
./gradlew :app:assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

`pnpm android:build` does both steps. The debug build has its own id (`….furniturebuilder.debug`), so it installs beside
a release.

A release is made with `./gradlew :app:assembleRelease` (or `:app:bundleRelease`). It is signed when `FB_KEYSTORE` (the
path of the key store), `FB_KEYSTORE_PASSWORD`, `FB_KEY_ALIAS` and `FB_KEY_PASSWORD` are set, and unsigned otherwise. The
key never goes into the repository; losing it means the app can no longer be updated. The version name comes from
`package.json`; raise `versionCode` in `android/app/build.gradle` for every release.

## Check

| Check | Command | Needs |
| --- | --- | --- |
| The touch layer in a browser, with a stand-in for the phone | `pnpm android:web && pnpm android:find-it` | Chromium |
| The native part on simulated Android 8 and 15, and Android lint | `pnpm android:test` | JDK, SDK |
| The bridge and the layer's logic | `pnpm exec vitest run packages/android-bridge tests/android-app.test.tsx` | – |
| The installed app on a real Android | `node tools/android/device-check.mjs <app-debug.apk>` | a phone with USB debugging, or an emulator |

`.github/workflows/android.yml` runs on a pull request or a push to `main` that touches the app, and by hand
(`workflow_dispatch`). It runs the browser, native and real-Android checks (the last on an emulator); the bridge and
layer tests are part of `pnpm test` in `ci.yml`.

## Parts

```
 android/app (Java)                  the one activity, the Device plugin, files and folders
      ▲ Capacitor's bridge
 packages/android-bridge             the only code that knows Capacitor; typed functions
      ▲
 src/android/                        the app's Android layer (loaded in the android build only)
   first.ts      words and platform, before any other module
   start.ts      links, share, graphics recovery, then the parts below
   gestures.ts   fingers on the drawings           drawing.ts   what a point is on
   AdjustBar     the bar for the selection         AndroidLayer view buttons, tools, dialogs
   back.ts       what Back closes                  session.ts   place kept over process death
   incoming.ts   files, links, safety copy         titles.ts    hover texts by long press
      ▼ sets
 src/shared/platform.ts              what shared code asks of its device; browser by default
 src/shared/drawingZoom.ts           zoom arithmetic of the drawings
 src/store/touchShell.ts             zoom, full screen, Look only
```

- **Web unchanged.** `main.tsx` reaches `src/android/` behind `import.meta.env.MODE === 'android'`, which the web build
  removes.
- **Page address** `https://localhost`, served by Capacitor from the app's assets. The app makes no request until the
  user turns on an online feature, as on the web (ADR-126).
- **Storage** is the same Dexie database, inside the app. The safety copy is in the app's private files.
- **Files in:** `.json`, `.zip`, and text or links shared from other apps. Each asks before it opens anything over the
  work in hand.
- **Too old a WebView** (before Chrome 111) shows `update-webview.html` instead of a blank page.

## Update Capacitor

Raise both `@capacitor/*` versions in `packages/android-bridge/package.json` together, compare the version table in
`android/build.gradle` with Capacitor's own `variables.gradle`, and run the checks above. The WebView's version is the
phone's, not ours.
