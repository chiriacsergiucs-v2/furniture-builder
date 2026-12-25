# ADR-322: An Android app around the web app

- Status: Pending
- Date: 2026-12-25
- Depends on: ADR-002, ADR-012, ADR-014, ADR-126, ADR-133, ADR-279, ADR-312
- Design: docs/android/navigation-and-editing.md
- Backlog: N621
- Acceptance: browser

## Context

The user asked (2026-12-25) for a complete Android-first app from this repository: every existing capability, viewing
and editing reworked for a phone, no data loss, and the web app unchanged. The run was autonomous; the decisions are in
[docs/android/decisions.md](../android/decisions.md) and wait for the user's acknowledgment.

It touches the network boundary (the app's own origin, links into and out of the app) and adds a second storage place
(a copy of the saved work inside the app), so it needs an ADR.

## Decision

1. **One code base.** The Android app is the production build of this web app (`vite build --mode android`) in a WebView,
   run by the Capacitor runtime (`@capacitor/core`, `@capacitor/android`). The model, checks, cut list, nesting and file
   formats are the same code, so results cannot drift.
2. **A thin native part.** One activity and one plugin of our own (`android/app`), reached only through
   `packages/android-bridge`: save, share, open and print files, the backup folder, files and links from other apps,
   Back, touch feedback, full screen. It holds no furniture logic.
3. **A seam, not forks.** Shared code asks `src/shared/platform.ts`; the browser's way is the default and
   `src/android/` replaces it. `src/android/` is loaded only when `import.meta.env.MODE === 'android'`, so the web build
   does not contain it.
4. **Offline and quiet.** All files are in the app; there is no service worker, telemetry, analytics or remote font. The
   Capacitor command-line tool is not used, because it sends usage data: `scripts/android-assets.mjs` copies the build.
   The content security policy and the lists of allowed origins stay those of the web app.
5. **A safety copy.** Android can clear a WebView's storage. The automatic backup (ADR-133) is also written to a folder
   private to the app, and offered back when the storage comes up empty. Nothing is deleted or replaced without an
   answer from the user. Cloud backup of the app's data is off; transfer to a new phone is on.
6. **Signing in** with Google happens in the phone's browser and comes back through the app's own link
   (`io.github.chiriacsergiucsv2.furniturebuilder://auth`). The backend must list that address (docs/supabase-setup.md).
   The `assistant` function accepts the app's origin `https://localhost`.
7. **Touch editing** as in [docs/android/navigation-and-editing.md](../android/navigation-and-editing.md): zoom and pan
   on the drawings, an adjust bar with 1, 10 and 100 mm steps and exact numbers, a list of what lies under a long press,
   measuring, full screen.

## Alternatives considered

- **A native rewrite (Kotlin, Compose)** — two implementations of the model, checks and nesting that must agree to the
  millimetre, for ever.
- **React Native** — three.js, the SVG drawings, print sheets and Dexie storage would all be replaced.
- **Trusted Web Activity** — needs the published site and Chrome; no backup folder, no Back or share control, and its
  storage is the browser's.
- **Capacitor's official plugins** — five packages for what one small plugin does; none writes to a chosen folder.

More, with sources: [docs/android/viewer-editor-comparison.md](../android/viewer-editor-comparison.md).

## Scope

- In scope: the app, its build, tests, and the documents in `docs/android/`.
- Out of scope: publishing to a store and signing a release (G-743); AR inside the app (G-744); measuring and hiding
  parts in 3D (G-745).

## Consequences

- Positive: every capability of the web app is there on the first day, and a later one arrives in both.
- Negative / risks: behaviour depends on the phone's WebView; one older than Chrome 111 gets a message to update it. The
  app's saved work is separate from the browser's on the same phone; a backup `.zip` moves it.
- Harder to change later: the application id and the app's link scheme.

## Done when

- [x] `pnpm android:web` and Gradle build an installable APK
- [x] The web build holds nothing of `src/android/` and its tests still pass
- [x] Zoom, pan, exact and stepped sizes, long press, measure, Back, files in and out, and coming back after being
      ended pass from the bare app at phone sizes (`tools/android/find-it.mjs`)
- [x] The native part passes on simulated Android 8 and 15 (`:app:testDebugUnitTest`) and Android lint has no error
- [x] The app passes `tools/android/device-check.mjs` on a running Android (21/21 on an Android 16 emulator, run 51771420430)
- [ ] The backend accepts the app's sign-in address
