# Decision ledger

Material decisions of the autonomous Android run of 2026-12-25. No one was asked while it ran, so **every entry is
pending retrospective acknowledgment**. "Reversible" says what undoing it costs. Research entries cite the documents in
this folder.

| ID | Decision | Evidence | Alternatives not taken | Consequence | Reversible | Files |
| --- | --- | --- | --- | --- | --- | --- |
| AD-01 | The Android app is this web app in a WebView (Capacitor 9 runtime) | viewer-editor-comparison.md §1–4: SVG drawings, three.js and Dexie work as they are | Native rewrite, React Native, Trusted Web Activity | Same results as the web; depends on the phone's WebView | Costly | `android/`, `packages/android-bridge` |
| AD-02 | Capacitor's command-line tool is not used | It carries telemetry (repo rule: none) | The CLI with telemetry switched off | A copy script of ours; Gradle files kept by hand | Easy | `scripts/android-assets.mjs` |
| AD-03 | One plugin of our own instead of the official ones | None writes to a folder the user chose; five packages otherwise | `@capacitor/filesystem`, `share`, `app`, `haptics`, `browser` | About 950 lines of Java to look after | Medium | `android/app/src/main/java` |
| AD-04 | Android 8 (API 26) and up; target API 37 | Reach against the WebView needed (Chrome 111) | API 24 | Phones before 2017 are out | Easy | `android/build.gradle` |
| AD-05 | Id `io.github.chiriacsergiucsv2.furniturebuilder` | The published address, reversed | A new domain | Fixed once published | Only before the first release | `android/app/build.gradle` |
| AD-06 | No service worker in the app | All files are in the APK; a worker could serve old ones | Keep it | Updates come with the APK | Easy | `vite.config.ts` |
| AD-07 | Android's cloud backup off, transfer to a new phone on | The offline rule (ADR-002): nothing leaves the phone unasked | Both on | A lost phone without a backup folder loses its designs | Easy | `res/xml/` |
| AD-08 | A safety copy inside the app, offered back when the storage is empty | WebView storage can be cleared (comparison §5 e) | Rely on the user's folder only | Uses storage twice | Easy | `src/persist/backup.ts` |
| AD-09 | Declining the safety copy is not deleting it; that is a second question | Back also means "no", and it is the only copy | One question | One more dialog in a rare case | Easy | `src/android/incoming.ts` |
| AD-10 | Back is taken only while something is open | Android's preview of the home screen works only then | Take it always | The page tells Android at each change | Easy | `src/android/back.ts` |
| AD-11 | Google sign-in in the phone's browser, back by the app's own link | Google refuses sign-in in a WebView | None that works | The owner must add the address in Supabase (G-747) | Easy | `src/online/supabase.ts` |
| AD-12 | Links made in the app point to the published web app | Whoever gets one may not have the app | App-only links | Opens in a browser unless the app is chosen | Easy | `src/ui/appBase.ts` |
| AD-13 | Accounts, seller pictures and the assistant stay opt-in, with the same origins | ADR-126, ADR-161, ADR-239 | – | The assistant function also accepts `https://localhost` | Easy | `supabase/functions/assistant` |
| AD-14 | AR is handed to the web app in the browser | WebView has no WebXR (comparison §5 a) | ARCore natively; Scene Viewer cannot open local files | A copy of the design opens in the browser; needs the network | Easy | `src/android/AndroidLayer.tsx` |
| AD-15 | The sheet stays low when something is selected; an adjust bar carries the common changes | editing-audit.md 5: the target shrank from 138 × 72 to 32 × 17 px | Sheet at half, as on the web | One more tap for rare fields | Easy | `EditorWork.tsx`, `AdjustBar.tsx` |
| AD-16 | Holding a step button makes one change, on release | One Undo should take it back | A change for each step | The drawing follows on release; the number counts meanwhile | Easy | `AdjustBar.tsx` |
| AD-17 | When no part of a row can stretch, the part beside gives the difference, in the web's drag too | The drag could leave a split that does not add up | Refuse the change | A small change of the web app, and a defect fixed | Easy | `packages/core/src/partSize.ts` |
| AD-18 | A long press lists what is under the finger | domain-research.md §4: how others reach covered parts | A magnifier | 0.5 s wait | Easy | `gestures.ts` |
| AD-19 | Zoom by the drawing's view box, not by scaling the page | Lines and handles keep their size; text stays sharp | A pan-zoom library (comparison §4) | Redraws on zoom | Medium | `drawingZoom.ts` |
| AD-20 | Measuring on the 2D drawings only | Exact there; in 3D a tap is on a slanted face | Both | 3D measuring is a gap (G-745) | Easy | `Measure.tsx` |
| AD-21 | The app says "phone" where the web says "browser", by replacing words | About a dozen texts, two languages | A second set of texts | A new text with "browser" must read well both ways | Easy | `packages/i18n/src/index.ts` |
| AD-22 | No row of commands on the screen | ADR-312 took it off the phone | A search of commands | Rare commands stay in menus | Easy | – |
| AD-23 | A phone held sideways gets the phone editor with a side panel | editing-audit.md 9: 23 % of the screen for the drawing | The desktop page | The app only; the web is as before | Easy | `EditorWork.tsx`, `android.css` |
| AD-24 | The pull request is left as a draft, not merged | Repository rule: an ADR or a network change stops the automatic merge | Merge when green | Merging also deploys the assistant function | – | – |
| AD-25 | Native behaviour tested with Robolectric here and an emulator in CI | This machine has no hardware acceleration for an emulator | Only one of them | A CI job of its own | Easy | `.github/workflows/android.yml` |
| AD-26 | An old WebView gets a page that says so | It would show a blank screen | Support older ones with a second build | – | Easy | `scripts/android-assets.mjs` |
| AD-27 | The safety copy is not overwritten until the user has answered for it, also after a restart | The final audit: a new piece after "Not now" would have replaced the only copy | Ask once | An unanswered copy keeps new work out of it; the app asks again at the next start | Easy | `src/persist/backup.ts` |
| AD-28 | The copy inside the app never counts as the user's backup | It goes with the app or the phone | Count it | The reminder to back up stays until a folder is chosen or a .zip is saved | Easy | `src/persist/backup.ts` |
| AD-29 | "Last backup" and "Saved" are set after a file was really written, on the web too | The save dialog can be cancelled | Set them when asked | A small change of the web app: a download that fails is no longer shown as a backup | Easy | `SavedData.tsx`, `ReviewPack.tsx` |
| AD-30 | A long press opens its list when the finger lifts, if what is under it can be dragged | A drag often begins with a rest | Open at once | Resting and then moving drags as before | Easy | `gestures.ts` |
| AD-31 | While measuring and in Look only, a drawing takes no edit at all | The final audit: a point also selected the piece under it | Leave the handles in sight | Handles, counts and the adjust bar are hidden in Look only | Easy | `gestures.ts`, `android.css` |
| AD-32 | A picture field asks "Take a photo" or "Choose a picture"; other file fields let any file be chosen | Android's picker has no camera, and greys out `.glb` | Android's picker as it is | The app says so when a file is not one it reads, as before | Easy | `pickers.ts` |
| AD-33 | The app is built with the public backend address and publishable key | They are public in `deploy.yml`; without them accounts are missing | Secrets in CI | A build from the repository has accounts | Easy | `.env.android` |
| AD-34 | Files sent as unknown data are offered to the app when shared, not when opened | "Open with" would list the app for every unknown file | Both | A `.zip` or `.json` with the right type opens either way | Easy | `AndroidManifest.xml` |
| AD-35 | The stand-in for file downloads in `tests/find-it/accounts.test.tsx` is always used | The one of the test tool throws on every file there; the old code hid it by saying "Last backup" first | Restore the old order | The check itself is unchanged | Easy | `accounts.test.tsx` |
