# Verification of the Android app

Run on 2026-12-25 in a cloud machine without a phone; the installed app ran on an emulator in CI. **Nothing here ran on a
real phone.** What only a phone can show is listed at the end (G-748).

## Checks

| Check | Result |
| --- | --- |
| `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm docs:check` | Pass |
| `pnpm test`, in six parts | 3559 passed, 4 skipped, 0 failed |
| `pnpm build` (web) | Pass. No code of `src/android` in it; its Russian texts are in the shared language file |
| `pnpm android:web`, `:app:assembleDebug`, `:app:assembleRelease` | Pass. The release APK is unsigned (G-743) |
| `:app:testDebugUnitTest`: the native part on simulated Android 8 and 15 | 29 of 29 |
| `:app:lintDebug` | No errors. Remaining warnings: a repeated label, and links that Android does not verify by itself (on purpose: the app is not tied to the website) |
| `pnpm android:find-it`: the Android build in Chromium with touch and a stand-in for the phone, at 412, 360 and 860 px | 94 of 94 |
| Browser scripts on the web build: size-tags 20/20, one-phone-editor 40/40, count-stepper 44/44, move-alone 30/30 | Pass |
| Browser scripts drill-select (22/26) and divide-handles (stops) | Fail, and fail the same way on the commit before this work (G-751) |
| `tools/android/device-check.mjs` on an emulator | 21 of 21 on commit `bee0ba2` (Android 16, WebView 133, `android.yml` run 51771420430) |

One test had to change: `tests/find-it/accounts.test.tsx` used a stand-in for downloads that never took effect, so the
download in it always failed, and the old code said "Last backup" all the same. The stand-in now works; what the test
expects is unchanged (AD-35).

## What the emulator showed

The check installs the app and touches it through `adb`: select, drag a divider, undo, be ended in the background and come
back, turn, full screen, Back, 3D, share, save, print, take a shared text, leave. It found faults that Chromium had not:

- Full screen held sideways kept the side panel over the drawing. Fixed.
- Printed pages had the app's dark colour in their margins. Fixed; the check reads the colour of the margin.
- A selected space printed its quick count card over the cutting plan and faded the rest of the piece, on the website too.
  Fixed (`tests/print-selection.test.tsx`).

It does not cover: the content of a file after it is saved or received by another app, the camera, the backup folder, the
keyboard, TalkBack, signing in, an older Android or WebView.

## Measurements

Chromium on this machine, 412 × 860 at 2.6 pixels per point. "Slowed" is Chromium's processor limit of 4 times, a rough
stand-in for a modest phone, not a measurement of one.

| What | Full speed | Slowed 4 times |
| --- | --- | --- |
| Open to Projects, median of 5 | 257 ms | 985 ms |
| Pinching the plan of the kitchen preset: median, 95th, worst frame | 17, 17, 17 ms | 17, 17, 33 ms |
| Dragging a piece there: median, 95th, worst frame | 17, 17, 33 ms | 17, 33, 150 ms |

| Size | Bytes |
| --- | --- |
| Debug APK | 75.0 MB |
| Release APK, unsigned | 70.5 MB |

Most of it is the catalog's pictures and models, which are in the app so that it works offline.

On the emulator the app started in 5 to 8 s and drew a drag at about 3 frames a second. It has no graphics hardware, so
this says nothing about a phone; speed on a phone is not known.

The 3D view's speed was not measured: here the processor draws it, which says nothing about a phone.

## Final audit

Independent reviewers read the result before these checks. They found defects, and these were fixed: two ways the safety
copy could be overwritten or lost, "saved" shown before a file was saved, a .zip backup and password reset missing from
the app, accounts missing from the Android build, taps that selected pieces while measuring, edits possible in Look only,
and a held step button that could go on counting. Results for each capability: `capability-register.md`, _Result after the
work_.

## Still to check on a phone

Install the debug APK, then:

1. **Keyboard:** tap a number in the adjust bar and in the sheet; the field stays in sight and Done commits it.
2. **Edges:** gesture bar, camera cut-out, sideways, full screen; no button lies under a system bar.
3. **Files:** save, send and open a parts CSV; import a design, a `.glb` and a CSV; take a photo for a board picture.
4. **Backup folder:** choose one, change a design, look at the files; restart the phone and change another.
5. **Printing:** the cutting sheet and the assembly steps, to PDF.
6. **Coming back:** edit, switch to a heavy app for some minutes, return.
7. **3D:** the largest project you have; orbit and Move mode.
8. **TalkBack:** open a piece, choose a space, change its width, undo.
9. **Accounts:** after the two addresses are added in Supabase (G-747): Google, password reset, sync, assistant.
