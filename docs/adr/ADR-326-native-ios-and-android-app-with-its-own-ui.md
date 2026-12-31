# ADR-326: Native iOS and Android app with its own UI

- Status: Pending
- Date: 2026-12-27
- Depends on: ADR-002, ADR-011, ADR-012, ADR-279
- Design: docs/ui-design.md, docs/native/inventory.md
- Backlog: N646

## Context

The user asked (2026-12-27) to "generate mobile UI for Furniture Builder, both iOS and Android native versions".
Today there is a web PWA and a Capacitor Android app that shows it in a WebView (ADR-322); there is no iOS app.

[ADR-322](ADR-322-android-app-around-the-web-app.md) rejected "**React Native** — three.js, the SVG drawings, print
sheets and Dexie storage would all be replaced." This ADR accepts that cost for the sake of native UI and, once
accepted, replaces that rejection. It also adds a framework beside the stack of ADR-013.

## Decision

The user picked points 1, 10 and 11 on 2026-12-27.

1. **Framework:** Expo (React Native) in `apps/mobile`, one code base for both phones, native controls and
   navigation. The workspace gains `apps/*`.
2. **One model.** `src/core` moves to `packages/core` unchanged in behaviour, so the web and the native app build the
   same `buildModel()`. UI code computes no geometry (ADR-004). `packages/i18n` and `packages/nesting` are shared.
3. **Replaced in the native app only** ([inventory](../native/inventory.md)): DOM screens, SVG drawings, three.js
   binding, Dexie storage, HTML printing, browser file and share calls.
4. **Storage.** A device database holds the same validated design and project documents (ADR-011). No new document
   shape, no `schemaVersion` bump. Unreadable rows are never deleted (ADR-012).
5. **Carry-over.** Designs move by the existing backup `.zip`: the app imports it and can write it. The web and
   Capacitor apps keep their own data; nothing is read from them directly, deleted or rewritten.
6. **Offline and quiet.** The network boundary is unchanged: same two origin lists, opt-in only. No telemetry: the
   Expo and EAS command lines send usage data by default, so every script and CI job sets `EXPO_NO_TELEMETRY=1`
   [VERIFY that it covers both, with a network capture, before the first build].
7. **Look.** Tokens of `docs/ui-design.md`, with each platform's own controls. Every text goes through `t()`.
8. **Old apps stay** (decided by Claude). The web app and the Capacitor app keep working; retiring the Capacitor app
   is a later decision of the user.
9. **Delivery** (decided by Claude): slices to full parity, one pull request each, in the order of the inventory.
10. **iOS is not built in CI** (user 2026-12-27, replaces the macOS runner answer). The Android build runs on GitHub
    Actions only by hand, when the user asks.
11. **First slice** after slice 0: open a design, edit the front elevation, see the cut list.

## Technical risks, to prove in slice 0 before any screen

- `packages/core/src/catalog/brands/index.ts` uses Vite's `import.meta.glob`, which Metro does not have: a generated index.
- `packages/core/src/shareCode.ts` uses `CompressionStream` [VERIFY in Hermes]; otherwise a licensed JavaScript deflate.
- `packages/nesting` runs in a Web Worker: needs another off-thread runner [VERIFY].
- 3D: react-three-fiber over `expo-gl` [VERIFY on both phones]; path-traced renders may not run at all.
- iOS builds need macOS with Xcode; this repository's sandbox is Linux and CI does not build iOS (point 10).

## Alternatives considered

- **Swift and Kotlin** — two UIs, and the model either rewritten twice or run through a JavaScript bridge.
- **Hybrid: native navigation, WebView drawings and 3D** — far less work, but the main screens stay web.
- **Add iOS to Capacitor** — cheapest way to an iPhone app; the UI is not native, which is what was asked.
- **Stay with ADR-322** — no iPhone app and no native UI.

## Scope

- In scope: a native app for iOS and Android with every capability of the web app, built in slices.
- Out of scope: store publishing and release signing (G-761).

## Consequences

- Positive: native controls, gestures and navigation; one model, so sizes cannot drift.
- Negative: about 51,000 lines of `src/ui`, `src/viewer` and `src/persist` have no direct reuse. Every later feature
  is built twice, web and native.
- Harder to change later: the application ids, the device database and the framework.

## Done when

- [ ] Slice 0: each technical risk above is proven or has a recorded fallback, on both platforms
- [x] `packages/core` is used by web and app; web tests and model goldens pass unchanged (web `package.json` and `apps/mobile/package.json` depend on it; the move changed only import lines in the golden tests; CI on `main`: https://github.com/chiriacsergiucs-v2/furniture-builder/actions/runs/52370275075)
- [x] A backup `.zip` from the web app opens in the native app with the same cut list (test: `tests/native-web-backup.test.ts`, 2026-12-31)
- [ ] Every row of the inventory is built, or has its own gap
- [ ] No request leaves the app or its build tools while signed out (network capture)
- [x] The app's tests run in CI; the Android build runs there when asked (`ci.yml`: app typecheck and `pnpm test`, which includes `tests/native-*.test.ts`; `native.yml` by hand: https://github.com/chiriacsergiucs-v2/furniture-builder/actions/runs/52370208696)
- [ ] Device check passes on an Android emulator
- [ ] Find-it test: every place is reachable by visible text from the bare app on a phone
