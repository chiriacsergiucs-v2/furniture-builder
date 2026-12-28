# Viewer, editor and app stack for Android: comparison

All web sources were accessed on 2026-12-25. Labels: **Fact** = read in a primary source or in this repo;
**Reported** = a third party's claim; **Inference** = our reasoning, not tested. Nothing here was run on an Android device.

## 1. Recommendation

**Build a Capacitor 9 Android app that keeps the existing TypeScript core, SVG editor and three.js viewer, and add native
plugins for what the WebView cannot do.** The working hypothesis holds, with three corrections:

1. **AR cannot be reused.** WebXR is switched off in Android System WebView. The AR in `src/viewer/AR.tsx` would hide its own
   button. AR needs a native ARCore screen that loads a GLB file exported by the app, or it must be listed as missing.
2. **Printing and file saving need native plugins from day one.** `window.print()` does nothing and `blob:` downloads are
   dropped. The cut list is the product, so this is not optional.
3. **IndexedDB cannot be the only copy of a user's designs.** WebView refuses persistent storage. Write native backups too.

The deciding reason is migration cost. The repo has about 116,000 lines of TypeScript in `src` and `packages`: 47,800 in
`packages/core/src`, 39,800 in `src/ui` and 7,000 in `src/viewer`. A native editor would rewrite or bridge most of that.

What would change this decision: a measured, unacceptable frame rate in WebView on a mid-range phone after reducing pixel
ratio, shadows and ambient occlusion. We found no recent controlled benchmark, so measure early.

## 2. What the current code does

| Area         | Fact (file)                                                                                                | Meaning for Android                                                                    |
| ------------ | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 3D view      | React Three Fiber canvas, `frameloop="demand"`, pixel ratio 1 to 2 (`src/viewer/Viewer3D.tsx:255`)         | No frames when idle, good for battery                                                  |
| Picking      | Pointer handlers on meshes, plus axis, height, wall and picture drags (`src/viewer/*Drag.ts`)              | Works through DOM pointer events; every native engine would need it rebuilt            |
| Elevation    | SVG with ARIA roles, a slider role on dividers and pointer capture (`src/ui/Elevation.tsx:1252`)           | Already exposed to accessibility; a canvas rewrite would lose this                     |
| AR           | `immersive-ar` with hit test, optional depth, anchors, light, DOM overlay (`src/viewer/AR.tsx:495`)        | Not available in WebView. Placement maths in `arPlace.ts` is pure and portable         |
| Path tracing | WebGL 2, or WebGPU when an adapter exists (`src/viewer/pathtrace.ts:67`, `src/shared/renderSupport.ts:35`) | Falls back safely; heavy on phones                                                     |
| GLB export   | `GLTFExporter` in the mesh editor only (`src/viewer/meshEditScene.ts:435`)                                 | The library is present; exporting a whole project is new work                          |
| Print        | `window.print()` and cleanup on `afterprint` (`src/ui/shell/PrintHost.tsx:9`); shopping uses `window.open` | Both need a native path                                                                |
| Save file    | `<a download>` on a `blob:` URL (`src/ui/shell/files.ts:5`), with more copies in several UI files          | One shared save function is needed                                                     |
| Back         | History entries for open cards (`src/ui/shell/useCardHistory.ts`)                                          | Can be connected to the Android back button                                            |
| Size         | Existing `dist`: 76 MB, of which 67 MB is `sellers/regency` (1,453 files); app assets are 8.3 MB           | Bundling everything gives about 69 MB compressed; without pictures and catalog, 2.7 MB |

Precision: the model uses integer millimetres in the core, so the renderer's 32-bit floats affect only the picture, not the
cut list (ADR-003, ADR-004). This is true for every option that keeps the core.

## 3. App shell options

| Option                               | Version and date                                        | Licence               | Min Android  | Verdict                                                                                                                                                                                                            |
| ------------------------------------ | ------------------------------------------------------- | --------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Capacitor**                        | 9.2.1, 2026-12-22 [1]; 9.0.0 was 2026-11-30             | MIT                   | API 26       | **Accepted.** Bundled assets work offline from first launch; has file chooser, back, insets and a plugin bridge. The major version is under a month old                                                            |
| Trusted Web Activity (Bubblewrap)    | Bubblewrap 1.28.1, 2026-12-01; helper library 2.8.0 [2] | Apache-2.0            | Not verified | Rejected as the main app. Offline first launch shows an error page [3]; the host app cannot read page storage [4]; no in-page native bridge. Advantage: it runs in Chrome, so WebXR and print can work (inference) |
| Plain WebView + `WebViewAssetLoader` | androidx.webkit 1.18.0, 2026-10-21 [5]                  | Apache-2.0 (AndroidX) | API 24       | Fallback. Same engine and limits as Capacitor, but we would write the bridge, chooser, back and insets ourselves                                                                                                   |
| React Native + react-native-webview  | RN 0.89.1, 2026-12-15; webview 17.2.0, 2026-12-23       | MIT                   | API 24 [6]   | Rejected. A second framework around the same WebView with no gain                                                                                                                                                  |

## 4. Viewer and editor options

Versions are from npm, Google Maven, Maven Central or the project's release page. "Migration" is measured against this repo
and is our estimate (inference).

| Option                                     | Version, date, maintenance                                                                                        | Licence and terms                                                                    | Min Android                | Touch and hit testing                                   | Offline and size                                   | Accessibility                                 | Migration                | Verdict                                                                                                   |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------- | ------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------- |
| **three.js + SVG in WebView**              | three 0.188.0, 2026-12-21 (repo: 0.187.0); R3F 9.8.2, 2026-10-14; active                                          | MIT                                                                                  | API 26 through Capacitor   | Exists already                                          | Full offline; three chunk 434 kB gzip              | SVG and HTML exposed; 3D canvas is not        | Small                    | **Accepted**                                                                                              |
| Filament (native)                          | 1.82.0, 2026-12-14; active [7]                                                                                    | Apache-2.0                                                                           | Not verified               | Picking exists; drags, handles and selection to rebuild | Offline; `filament-android` AAR 5.0 MB             | Needs manual semantics                        | Very large               | Rejected as main viewer                                                                                   |
| SceneView / ARSceneView                    | 4.82.1, 2026-12-19; active [8]                                                                                    | Apache-2.0; project says the SDK collects nothing [9]                                | API 24                     | Compose gestures; app editing to rebuild                | Offline for local models; adds Filament and ARCore | Compose semantics, manual for 3D content      | Large; small for AR only | Rejected as main viewer. **First candidate for the AR screen**                                            |
| React Native + expo-gl                     | expo-gl 59.0.0, 2026-12-09; expo-three 8.0.0 is from 2024-07                                                      | MIT                                                                                  | API 24 for RN              | three.js raycasting, new gesture layer                  | Offline                                            | HTML/SVG UI must become native                | Very large               | Rejected. Several WebGL 2 methods are unimplemented and invalid arguments can crash the app [10]          |
| react-native-webgpu                        | 0.30.0, 2026-12-21; active, still 0.x                                                                             | MIT                                                                                  | Not verified               | As above                                                | Offline                                            | As above                                      | Very large               | Rejected: rewrites the UI for a young renderer                                                            |
| react-native-filament                      | 1.11.0, 2026-05-27                                                                                                | MIT                                                                                  | Not verified               | Rebuild                                                 | Offline                                            | As above                                      | Very large               | Rejected: UI and scene both rewritten                                                                     |
| Babylon.js in WebView                      | 9.40.0, 2026-12-14; active                                                                                        | Apache-2.0                                                                           | As WebView                 | Good, but every drag must be ported                     | Full offline                                       | Same as three.js                              | Medium to large          | Rejected: same WebView limits, no user gain                                                               |
| Babylon Native                             | No packaged release; last commit 2026-12-24 [11]                                                                  | MIT                                                                                  | Android 5.0, GLES 3.0 [12] | Single pointer only                                     | Offline                                            | None for the scene                            | Very large               | Rejected: described as preview; single-pointer input rules out pinch                                      |
| Compose Canvas editor                      | Compose BOM 2026.12.00, 2026-12-02; active                                                                        | Apache-2.0                                                                           | Not verified               | Excellent gestures; geometry hit test to write          | Offline                                            | "You have to manually provide" semantics [13] | Very large               | Rejected: needs a Kotlin copy of the core or a JS bridge, giving two sources of truth                     |
| Godot embedded                             | 4.8.0, 2026-12-10; active                                                                                         | MIT (from general knowledge, not re-checked)                                         | Not verified               | Rebuild                                                 | Offline; adds an engine                            | Not assessed                                  | Very large               | Rejected: one instance per process, and automatic resize and orientation events are unsupported [14]      |
| Unity embedded                             | Not checked                                                                                                       | Personal is for "gaming and entertainment applications only", under 200,000 USD [15] | Not checked                | Rebuild                                                 | Adds an engine                                     | Not assessed                                  | Very large               | Rejected on licence terms and the no-spending rule                                                        |
| OpenCASCADE (native or WASM)               | OCCT 8.0.2, 2026-11-22 [16]; opencascade.js stable 1.1.1 from 2020, beta from 2023-03; replicad 1.2.2, 2026-12-09 | LGPL-2.1 with exception [17]; replicad MIT                                           | Not verified               | A kernel, not a viewer                                  | opencascade.js beta is 64 MB unpacked              | Not applicable                                | Large                    | Rejected: the app cuts rectangular panels in integer mm. Reconsider only for STEP export or curved solids |
| **Hybrid: WebView app + native AR screen** | ARCore 1.58.0, 2026-12-07                                                                                         | ARCore terms and disclosure apply [18]                                               | API 24 for AR [19]         | Native plane taps, move and turn                        | Local GLB file; ARCore itself must be installed    | Native buttons can be labelled                | Medium                   | **Accepted for AR only, as an optional feature**                                                          |

### Performance evidence

- **Reported:** Capacitor users describe Android WebView as slower than Chrome for the same page, in a thread running from
  2020 to 2024. One cause given is that a running accessibility service makes WebView build an accessibility tree on the main
  thread [20]. The reports concern mostly CSS animation, not three.js, and are old.
- **Fact:** WebView 160 disables the GPU shader disk cache and the GPU persistent cache [21]. **Inference:** shaders compile
  again after each cold start, so the first 3D frame may be slower than in Chrome.
- **Not found:** a recent, controlled three.js comparison of WebView and Chrome, or memory figures for a scene like ours.

## 5. Answers from primary sources

Chromium answers below were read in the source tagged 160.0.8195.60, which Chromium's release service lists as stable for
WebView today [22].

### (a) WebXR `immersive-ar` in Android System WebView: no

**Fact.** WebView disables the feature in code: "WebXR is not yet supported on WebView", bug 40652382 [21]. The development
branch (162) has the same line. The AR permission is also denied [23], and MDN's data lists `navigator.xr` as unsupported in
WebView [24]. The bug page requires sign-in, so its discussion was not read.

### (b) Web features in WebView

| Feature                     | Result                            | Evidence and consequence                                                                                                                                                                                                              |
| --------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `window.print()`            | **Does not work**                 | Fact: scripted print is hard-coded to off [25]; Android's guide says JavaScript cannot trigger printing [26]. MDN's data suggests support and is wrong here. Use `WebView.createPrintDocumentAdapter` with `PrintManager`             |
| `<a download>` with `blob:` | **Nothing is saved by default**   | Fact: WebView passes the URL to the app's download listener [27]; Capacitor's `Bridge.java` sets none [28]. Inference: a listener alone is not enough, because native code cannot read a page's blob. Send the bytes through a plugin |
| `<input type=file>`         | Works in Capacitor                | Fact: `BridgeWebChromeClient.onShowFileChooser` handles single, multiple and capture [29]. Test unusual extensions such as `.glb` and the app's own project files                                                                     |
| IndexedDB                   | Works, but is **best effort**     | Fact: a persistent storage request is always denied [23]. See (e)                                                                                                                                                                     |
| Module workers              | Supported                         | MDN data: since version 80 [24]. The nesting worker needs no change (inference)                                                                                                                                                       |
| Service workers             | Supported                         | MDN data; Capacitor also routes their requests [28]. Do not register one in the app: files are already local and a stale cache could hide an update (inference)                                                                       |
| WebGL 2                     | Supported, depending on the GPU   | MDN data: since version 58 [24]                                                                                                                                                                                                       |
| WebGPU                      | Probably, depending on the device | MDN data mirrors Chrome Android 121 [24]; the service is on by default for Android in the development source [30]. Not tested. Keep the adapter check and the WebGL 2 fallback                                                        |
| `navigator.share`           | **Not supported**                 | MDN data [24]. Use the Capacitor Share plugin                                                                                                                                                                                         |
| `showDirectoryPicker`       | Uncertain                         | Fact: WebView turns on file system access by the app's target SDK, from Android 16 on [31]. Inference: the backup-folder button may appear and not survive a restart. Hide it and use a native backup                                 |

### (c) Capacitor 9 requirements

**Fact**, from the upgrade guide and template [32][33]:

- Minimum SDK 26; compile and target SDK 37. Google Play has required target 36 since 2026-08-31 [34], so 37 passes.
- Android Gradle Plugin 9.4.1, Gradle 9.8.2, Node 24 and Android Studio 2026.1.4 or newer. The library compiles for Java 21
  [35], so use JDK 21.
- New apps build releases with R8 on. Test the release build, not only debug.
- `MainActivity` calls `EdgeToEdge.enable(this)`. The System Bars plugin is built into `@capacitor/core`.
- `insetsHandling` now defaults to `native`: on WebView 140 or newer, `env(safe-area-inset-*)` is correct when the page has
  `viewport-fit=cover`. On older versions the WebView is padded and the values are 0. The old `--safe-area-inset-*` variables
  are injected only with `css` [36]. This page already has `viewport-fit=cover` (`index.html:5`).
- Back: with `@capacitor/app` 9.0.3, a `backButton` listener replaces the default behaviour. Predictive back events are opt-in
  through `enableEdgeGestureHandler`, need Android 14, and suppress `backButton` while active [37].
- The documented minimum WebView is version 60 [38]. Vite 7's default build target includes `chrome107`, so set
  `android.minWebViewVersion` to at least 107.

### (d) Scene Viewer as an AR fallback: not for local designs

- **Fact:** the `file` parameter is "a valid URL", and every example is an `https` address. The guide does not mention
  `file:` or `content:` URIs [39]. The recommended model size is 10 MB.
- **Fact:** Google's own model-viewer code says Scene Viewer "cannot securely read browser-generated `blob:` URIs" and may crash
  or fail silently [40].
- **Not proven:** that a granted `content://` URI fails. No primary source confirms or excludes it.
- **Conclusion (inference):** it would need the user's design uploaded to a public address, which breaks the offline rule
  (ADR-002). Do not use it.

### (e) Origin, persistence and Android backup

- **Fact:** Capacitor defaults to the `https` scheme and the `localhost` host [41]. Browser storage belongs to an origin, so
  data sits under `https://localhost`. **Inference:** changing the scheme, host or port later makes saved designs disappear
  from the app. Freeze these values before the first release.
- **Fact:** the PWA's data belongs to `https://chiriacsergiucs-v2.github.io` in the browser. The app cannot see it. Users need
  to export a backup there and import it in the app.
- **Fact:** WebView may evict data when free space falls below the smaller of 2 GB and 10 % of storage [42]. It skips this when
  its total usage is less than half the shortage [43]. Our origin is the only one, so it would be the one evicted (inference).
  Capacitor's guide says to treat local storage as transient, but wrongly suggests the persistent storage API solves this on
  Android [44].
- **Fact:** WebView keeps its data in the directory from `Context.getDir("webview")` [45]. Auto Backup includes `getDir()`
  directories by default, up to 25 MB per app. Above that, the cloud backup stops completely [46]. Capacitor's template sets
  `allowBackup="true"`.
- **Inference:** WebView data is included by default, but pictures and imported models can pass 25 MB, and copying live
  database files is fragile. No Google page naming WebView data was found; test with `bmgr`.

## 6. Risks that should change the implementation

1. **Data loss.** Save a validated project backup to the app's own files directory after changes, keep several copies, and offer
   a restore when IndexedDB is empty. In the backup rules, include only that directory for cloud backup.
2. **Persistence message.** `askPersist()` in `src/persist/backup.ts` will always return false. Show native backup status instead.
3. **Printing.** Print through a plugin and clean up from the native result: `afterprint` may never fire (inference). Android's
   guide says CSS landscape is not supported and page numbers cannot be added [26]. That page may be dated, so test the `@page` rules.
   Replace the `window.open` print in `src/ui/Shopping.tsx:157`.
4. **One file-saving function.** Route every `blob:` download through one function that uses the system file picker or share sheet.
5. **AR scope.** The native screen replaces WebXR. Corner detection, depth and light features need separate parity checks. Keep
   ARCore optional, show Google's disclosure, and hide AR on unsupported phones.
6. **AR build conflict.** SceneView asks for Kotlin 2.3.20 [8], while Capacitor's guide says its Gradle plugin bundles Kotlin
   2.2.10 [32]. Prove the build before promising AR. If it fails, use ARCore and Filament directly.
7. **Renderer crash.** Capacitor returns false from `onRenderProcessGone` unless a listener handles it [47], and Android then
   closes the app (inference). Add a listener, save often, lower the pixel ratio on weak devices and handle WebGL context loss
   (no handler was found in `src`).
8. **App size.** Do not bundle the 67 MB seller picture folder by accident. Decide on a smaller set or a packaged asset plan.
9. **Security policy.** The page allows only its own scripts. Capacitor injects its bridge at document start and uses HTML
   injection only as a fallback [28]; that fallback would be blocked on an old WebView (inference). Test with the policy on.
10. **Base path and sign-in.** Build with `BASE_PATH=/`. If sign-in ships, the backend must accept the `https://localhost`
    origin and an app link for redirects (inference).
11. **New major version.** Capacitor 9 is weeks old. Pin exact versions and commit the lockfile.

## 7. Checks to run on real devices

- Orbit and drag frame rate, cold start and memory with a large project, on a mid-range phone, against Chrome on the same phone.
- The same test with TalkBack on, because of the reported accessibility cost.
- Print to PDF: page size, margins, Romanian and Russian letters. Save and share of CSV, SVG, PNG, ZIP and GLB.
- Kill the app during an edit, fill the storage, then update and reinstall. Confirm that designs survive or can be restored.
- Back gesture with a card, a dialog and the 3D view open.

## 8. Sources

Accessed 2026-12-25. `[CR]` = `https://chromium.googlesource.com/chromium/src/+/refs/tags/160.0.8195.60/`,
`[CAP]` = `https://raw.githubusercontent.com/ionic-team/capacitor/main/`,
`[CAPD]` = `https://raw.githubusercontent.com/ionic-team/capacitor-docs/main/docs/`.

1. `[CAP]CHANGELOG.md`
2. <https://dl.google.com/dl/android/maven2/com/google/androidbrowserhelper/androidbrowserhelper/maven-metadata.xml>; npm for all npm packages: `https://registry.npmjs.org/<name>`
3. <https://developer.chrome.com/docs/android/trusted-web-activity/offline-first>
4. <https://developer.chrome.com/docs/android/trusted-web-activity/>
5. <https://developer.android.com/jetpack/androidx/releases/webkit>
6. <https://raw.githubusercontent.com/facebook/react-native/main/packages/react-native/gradle/libs.versions.toml> (development branch)
7. <https://github.com/google/filament/releases>
8. <https://github.com/SceneView/sceneview/releases> and <https://raw.githubusercontent.com/SceneView/sceneview/main/README.md>
9. <https://sceneview.dev/docs/privacy/>
10. <https://docs.expo.dev/versions/latest/sdk/gl-view/>
11. <https://github.com/BabylonJS/BabylonNative> and its `/commits/master` page
12. <https://github.com/BabylonJS/BabylonNative/blob/master/BUILDING.md>
13. <https://developer.android.com/develop/ui/compose/accessibility/semantics>
14. <https://docs.godotengine.org/en/stable/tutorials/platform/android/embedding_in_android_projects.html>
15. <https://unity.com/products/pricing-updates>
16. <https://github.com/Open-Cascade-SAS/OCCT/releases>
17. <https://raw.githubusercontent.com/Open-Cascade-SAS/OCCT/master/README.md>
18. <https://developers.google.com/ar/develop/privacy-requirements>
19. <https://developers.google.com/ar/develop/java/enable-arcore>
20. <https://github.com/ionic-team/capacitor/discussions/3899> (end of the thread was cut off)
21. `[CR]android_webview/browser/aw_field_trials.cc`
22. <https://chromiumdash.appspot.com/fetch_releases?channel=Stable&platform=Webview&num=2>
23. `[CR]android_webview/browser/aw_permission_manager.cc`
24. <https://github.com/mdn/browser-compat-data/tree/main/api> (`Navigator`, `XRSystem`, `Worker`, `ServiceWorker`, `GPU`, `WebGL2RenderingContext`)
25. `[CR]android_webview/renderer/aw_print_render_frame_helper_delegate.cc` and `[CR]components/printing/renderer/print_render_frame_helper.cc`
26. <https://developer.android.com/training/printing/html-docs>
27. `[CR]android_webview/browser/aw_download_manager_delegate.cc`
28. `[CAP]android/capacitor/src/main/java/com/getcapacitor/Bridge.java`
29. `[CAP]android/capacitor/src/main/java/com/getcapacitor/BridgeWebChromeClient.java`
30. <https://chromium.googlesource.com/chromium/src/+/main/gpu/config/gpu_finch_features.cc>
31. <https://chromium.googlesource.com/chromium/src/+/main/android_webview/common/aw_features.cc> (`kWebViewFileSystemAccess`)
32. `[CAPD]main/updating/9-0.md`
33. `[CAP]android-template/variables.gradle` and the template's `MainActivity.java` and `AndroidManifest.xml`
34. <https://developer.android.com/google/play/requirements/target-sdk>
35. `[CAP]android/capacitor/build.gradle`
36. `[CAPD]apis/system-bars.md`
37. <https://raw.githubusercontent.com/ionic-team/capacitor-plugins/main/app/README.md>
38. `[CAPD]main/android/index.md`
39. <https://developers.google.com/ar/develop/scene-viewer> (page last updated 2024-10-31)
40. <https://raw.githubusercontent.com/google/model-viewer/master/packages/model-viewer/src/features/ar.ts>
41. <https://capacitorjs.com/docs/config>
42. <https://chromium.googlesource.com/chromium/src/+/main/storage/browser/quota/quota_settings.cc> and `quota_features.cc`
43. `[CR]storage/browser/quota/quota_temporary_storage_evictor.cc`
44. `[CAPD]main/guides/storage.md`
45. `[CR]base/android/java/src/org/chromium/base/PathUtils.java`; the name `webview` is in `AwBrowserProcess.java` (development branch)
46. <https://developer.android.com/identity/data/autobackup> (page last updated 2026-12-15)
47. `[CAP]android/capacitor/src/main/java/com/getcapacitor/BridgeWebViewClient.java`

Could not be read: Chromium bug 40652382 (sign-in needed), the GitHub release feeds and API (blocked in this environment; the
normal release pages were used), and Maven Central metadata for Filament and SceneView.
