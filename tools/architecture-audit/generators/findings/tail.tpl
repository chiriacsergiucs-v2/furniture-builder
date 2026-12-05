## Not findings

Things considered and rejected, with the reason. None has a live `AUD` id; one retired id is listed under
[Retired ids](#retired-ids).

### Do-nothing candidates of batch S3-A with no consequence of their own

| Candidate | Subject | Why it is not a finding |
| --------- | ------- | ----------------------- |
| RC-04 | Splitting `src/ui/CanvasEditor.tsx` | Small by every stage 1 number; a split would make files of one hook each. Its label and event contracts are part of AUD-011, not a reason to split the file. |
| RC-05 | Splitting `src/ui/Elevation.tsx` and `src/ui/RoomDrawings.tsx` | The testable maths is already in pure modules; the rest is bound to layout, which CI cannot check (ADR-015; see [Retired ids](#retired-ids)). Size alone is not a consequence. |
| RC-14 | Restructuring `src/store/useView.ts` | One job and the single place results are derived (ADR-004). Only the invariant test and the per-item rebuild are in AUD-004. |
| RC-19 | The `src/core/types.ts` barrel | The barrel is what lets files move without touching their importers; the guard keeps type files out of cycles (`tests/core-boundary.test.ts:411`). |
| RC-20, RC-21 | Core value cycles (a) and (b) | Named in AUD-008 as deliberately left alone: one algorithm, and no consumer needs one member alone. |
| RC-24, RC-25 | The size of `src/viewer/ViewerScene.tsx` and `src/viewer/Viewer3D.tsx` | Isolated behind the lazy boundary; a split has no proof of equivalence in CI. The viewer's contract is AUD-016; its missing tests are part of AUD-020. `src/viewer/Viewer3D.tsx` (RC-25) was not evaluated: its body was not read, so the row records "no finding made", not "no problem". |
| RC-26 | The viewer drag hooks | As RC-24. The two inline document edits they hold are in AUD-016. |
| RC-28 | The length of `src/persist/db.ts` | Its length is the schema history, which may not be edited (ADR-012). The missing pin test is AUD-031. |
| RC-29 | Eleven large single-purpose files | Not evaluated: the bodies were not read in batch S3-A or here, so no consequence was looked for. Fan-in is 1 to 5 for nine of the eleven (stage 1). The row records "no finding made", not "no problem". |
| RC-12 (structure only) | Reordering or tabulating `commitProject` | The structure stays; only the missing order test is a finding (AUD-005). |

### Only unmeasured: limitations, not findings

| Subject | What is known | Why it is not a finding |
| ------- | ------------- | ----------------------- |
| Render frequency and wide selectors | 57 selectors of the form `useDesign((s) => s.project)` in 30 files (counted in this batch with `git grep`; the same numbers as ST-08) | No render count was taken. Wide selectors are a candidate for measurement; without a measurement there is no shown cost. |
| Bundle bytes per module | Stage 1 measured chunks, not modules | Not measurable with the tools in the repository. Only the one static table of AUD-033 is cited, with its stage 1 figure. |
| Run-time order of the Escape handling | Counted with `git grep`: 23 lines in 21 files of `src` test for `'Escape'`, and 16 lines register a `keydown` listener; the number of distinct handlers and their order were not established | The order dependence is recorded inside AUD-011 as theoretical; it is not a finding of its own. |
| Loss of an edit inside the 400 ms autosave window | No flush exists (searched) | Recorded inside AUD-002 as theoretical; no reproduction. |
| Cost of the nineteen passes per project edit | Not measured by this audit. Recorded in the repository, not re-run: `docs/backlog.md:489` (N435, 2026-11-27) gives "commit 12.6-18.5 ms" for one move in a 60-piece project and "the commit itself stays over 10 ms"; the harness is `tests/project-edit-time.test.ts:26`, with one wall-clock assertion (`tests/project-edit-time.test.ts:83`, 150 ms) | Quoted inside AUD-004 and AUD-005 with its date and what changed since. It is a dated record of the whole commit, not of any pass; a current number is MU-24's first target. |
| A project commit per step of the wall drag | Verified by reading: `src/viewer/wallDrag.ts:101` calls `editRoomWall` with `amend` on each changed 10 mm step, and `src/store/designRoomActions.ts:103` commits | A named, code-evident part of AUD-005 (its highest-frequency caller). The cost of a step is not measured: a measurement target of MU-24 and a conditional item of MU-25, not a finding of its own. |
| Viewer geometry caches that cannot hit across a commit | Verified by reading: the caches are keyed by `Panel` object (`src/viewer/sceneGeometry.tsx:31`, `src/viewer/sceneGeometry.tsx:77`); `buildModel` makes new panels on every call (`src/core/build.ts:42`) and `buildProjectModel` copies every panel on every call (`src/core/projectModel.ts:130`) | A named, code-evident part of AUD-004 (a consequence of rebuilding the stored models). How much geometry is rebuilt, and whether GPU memory is held, was not measured: a measurement target of MU-24 and a conditional item of MU-25. |
| Parse of the seller catalogue | The catalogue is one script chunk of 2 705 567 bytes (stage 1, audit build) loaded by a dynamic import as one string (`src/core/sellers/index.ts:21`, the `?raw` form) and parsed once with `JSON.parse` on the main thread (`src/core/sellers/index.ts:29`); the promise is kept (`src/core/sellers/index.ts:24`), so later uses do not parse again | Only its bytes are known. The main-thread time of that one parse, when a seller product is first needed, was not measured: a measurement target of MU-24. No correction is proposed. |
| No deferred rendering on the edit path | Searched in review pass 4: `git grep -n "useDeferredValue\|startTransition" -- src packages` gives one use, `src/ui/wizardParts.tsx:546` | An absence, not a defect: the derived view is made inside the first render after an edit (`src/store/useView.ts:132`), and whether deferring any consumer would help is unknown until MU-24. |

### Retired ids

An `AUD` id is never reused. A retired id stays listed here with its reason and is absent from
[data/findings.json](data/findings.json).

| Id | Was | Why it was retired (review pass 3, minor defect 9) | Where its content is now |
| -- | --- | --------------------------------------------------- | ------------------------ |
| AUD-022 | "Layout, CSS, WebGL and the 3D view are checked only by 101 browser scripts that no CI job runs" (medium) | It recorded a consequence of a user decision, not a defect: ADR-015 says there is no committed browser or end-to-end suite, and its own recommendation was "no change to the policy". | The facts stay true and are cited where they matter: 101 files match `tools/*/find-it*.mjs` (counted in batch S3-C), `pnpm regress` is their only entry point (`package.json:31`, `tools/regress.mjs:1`), the CI `test` job runs vitest only (`.github/workflows/ci.yml:177`), and jsdom computes no layout and never renders the real 3D view (`tests/find-it/setup.tsx:24`, `tests/find-it/setup.tsx:29`). The pass state of the scripts at the baseline is unknown: none was run. The one action it named, a single `pnpm regress` run on the user's request before any unit that touches layout or the viewer, is a precondition for the roadmap, not a correction. The coverage gap for the default phone editor is in AUD-021; the missing proof of equivalence for viewer and drawing splits is the reason RC-05, RC-24 and RC-26 are do-nothing. |

### Considered and rejected

| Subject | Source | Reason |
| ------- | ------ | ------ |
| `three-mesh-bvh` and `xatlas-web` declared but never imported | BLOAT-030 | They are peer dependencies of the path tracer (resolved in [architecture-current.md](architecture-current.md) section 18, row 3; `removable: no`). Not re-read in the lockfile here. |
| `@anthropic-ai/sdk` in devDependencies; `@react-three/drei` for four components; the path tracer's two engines | BLOAT-033, BLOAT-032, BLOAT-031 | A development script, a small use of a library already paid for, and a lazy feature the user asked for. `removable` is `no` or `unverified`; no consequence shown. |
| 322 generated capture files under `docs/research/ui-capture` | BLOAT-041 | Counted in this batch: 322 tracked files, 25 710 118 bytes. CLAUDE.md says the capture output "may be committed", so this is a user decision; the cost is repository weight only. |
| Imported agent files that name another stack | BLOAT-042 | CLAUDE.md _Orchestration_ rule 2 already says such steps are skipped. Outside the product architecture. |
| `src/store/libraryStore.ts` forwards the persist functions one to one | BLOAT-024 | Counted here: 97 lines mention a `stored_` alias in a 159-line file. The file is the enforcement point of the rule that the UI does not import the database (`tests/layering.test.ts:55`); removing it would remove the rule. AD-15 keeps it. |
| The `src/core/project.ts` barrel and five `export *` pass-throughs | BLOAT-035, BLOAT-036 | They let files move behind a stable path (the same reason as RC-19). Not re-verified importer by importer. |
| `src/ui/Account.tsx` with `src/ui/AccountDialog.tsx`; the `packages/i18n` type cycle | [editor-splitability.md](editor-splitability.md), flagged items left out | The first is the lazy-loading pattern of the online layer; the second is type-only and erased at build. |
| The UI imports `src/viewer/renderBridge.ts` statically (`src/ui/Assembly.tsx:41`, `src/ui/Output.tsx:25`) | [architecture-current.md](architecture-current.md) section 14, row 7 | Read here: the bridge imports only types from three (`src/viewer/renderBridge.ts:2`), so the static edge does not pull three into the entry. Its module variables belong to the family of AUD-011 but have a single writer and are not scored. |
| `src/persist` imports three; the store directory holds eleven stores | [architecture-current.md](architecture-current.md) section 14, rows 3 and 4 | Laziness holds (stage 1). The only defect is the wording of the layout lines, which is AUD-026. |
| The `MoreMenu` export gate tests the piece model, not the merged view | [workflow-catalog.md](workflow-catalog.md) observation 5 | Checked here: its two gated buttons render only outside a project (`src/ui/shell/MoreMenu.tsx:220`), where the piece model is the right object. Kept as a remark inside AUD-014, not as a defect. |
| Circular update mechanisms | [workflow-catalog.md](workflow-catalog.md) observation 11 | None was found by reading in batch S2-E; the two selection effects re-read here (AUD-029) each stop after one render. |
| Language must be read before translated modules evaluate | [architecture-current.md](architecture-current.md) section 16, row 1 | By design (ADR-229) and expressed in code (`src/main.tsx:35`). The missing catch on that start-up promise is in AUD-018. |
| View flags (`showFronts`, `exploded`, `tab`, `resultsOpen`) kept in the document store | ST-10 | Stage 2 calls moving them optional and names no harm. |
| Four on/off device stores written out in full | BLOAT-015 | Three of them go with the flags of AUD-025; what remains is two short files. Not a finding of its own. |

### Dropped because the evidence was not confirmed in this batch

These stay as rows of the earlier documents. They are not findings here because their evidence was not read or
recomputed by this batch.

| Subject | Source | What was not done |
| ------- | ------ | ----------------- |
| Legacy `.woff` font files shipped beside `.woff2` | BLOAT-034 | Needs the build output or the font packages' style sheets; neither was read. `src/main.tsx:6` to `src/main.tsx:15` only show the ten imports. |
| `Dialog.tsx` renders its header twice; dark-theme tokens declared twice; shared pointer plumbing of two viewer drags; `legacy()` catalog variants; unused exports of the backend prompt module | BLOAT-016, BLOAT-018, BLOAT-020, BLOAT-029, BLOAT-006 | Not re-read. Only the duplicated CSS block of BLOAT-017 was confirmed (with `diff`) and is in AUD-032. |
| A pulled copy of the open design can be overwritten by the next autosave | [workflow-catalog.md](workflow-catalog.md) observation 10 | `src/online/client.ts` was read only at the two lines cited in AUD-019. Theoretical in the source document too; no network request was made in the audit. |
| A second origin list (`src/online/sellerOrigins.ts:5`) beside `src/online/origins.ts` | [architecture-current.md](architecture-current.md) section 14, row 11 | The line was read; whether the network-boundary test covers the second list was not checked. |
| The find-it project runs without isolation; one wall-clock assertion; no migration test for Dexie versions 3 and 5 | [testing-audit.md](testing-audit.md) section 8, items 7, 9 and 10 | Not re-verified. The version gap is adjacent to AUD-031 but is a different property. |
| 156 exports used only in their own file and by tests; the lists of unused exports | BLOAT-009, BLOAT-005, BLOAT-007 | Only the four items named in AUD-030 were confirmed by search. |
| Sync does not cover projects; a sync round reads the library twice | [workflow-catalog.md](workflow-catalog.md) observation 10 | Not read. |

### The `inProject` count: 17 or 10

[editor-architecture.md](editor-architecture.md) says the piece-or-project test is "derived again in 17 selectors
across 11 files"; [editor-splitability.md](editor-splitability.md) re-measured "10 declarations" and left the
difference unresolved. Both numbers are right; they count different things. Counted in this batch at the baseline:

| Count | What it counts | Command |
| ----: | -------------- | ------- |
| 17 lines in 11 files | Lines of `src/ui` that contain the literal text `s.project && !s.editingItemId` (the selector form). This is the stage 2 number. | `git grep -nF 's.project && !s.editingItemId' -- src/ui` |
| 20 lines in 14 files | The same literal in all of `src` | the same with `-- src` |
| 10 | Declarations `const inProject =` in `src`. This is the S3-A number. Eight compute the test (`src/ui/shell/EditorWork.tsx:210`, `src/ui/shell/MoreMenu.tsx:58`, `src/ui/MaterialDialog.tsx:117`, `src/ui/Settings.tsx:22`, `src/ui/shell/AppBar.tsx:70`, `src/ui/shell/AppBar.tsx:187`, `src/ui/shell/useEditorShortcuts.ts:13`, `src/ui/shell/useEditorShortcuts.ts:25`); two are in the viewer and compute `view.mode === 'project'` (`src/viewer/Viewer3D.tsx:192`, `src/viewer/ViewerScene.tsx:1457`). | `git grep -n "const inProject =" -- src` |
| 33 lines in 20 files | Every line of `src` with `project && !editingItemId` under any receiver (`s.`, `st.`, none), including lines that add further conditions | `git grep -nE "project && !\w*\.?editingItemId" -- src` |

So 17 counts uses of the expression in selectors of the UI, most of which are never named `inProject`; 10 counts
variables of that name, two of which are a different expression. The widest honest number is 33 lines in 20 files.
The duplication is part of AUD-032.

## Not verified in this batch

- Nothing was run: no test, no build, no browser. Every run-time consequence is theoretical. The one timing quoted
  (N435, in AUD-004 and AUD-005) is the repository's own record, not re-run here.
- Stage 1 numbers quoted without recomputation: cyclomatic numbers and function lengths (AUD-027, AUD-028), "no
  direct test import" (AUD-020), the 83 209-byte
  chunk (AUD-033), the duplicate-block count of the two wizards (AUD-025), 103 test files importing the store
  (AUD-003).
- Absences established by search only: no pin of shipped Dexie blocks (AUD-031), no full-model golden (AUD-023), no
  test of the pass order (AUD-005), no test of the lens event (AUD-011), no other error boundary (AUD-018).
- The eleven viewer edit paths (AUD-016) are from [modules/viewer.md](modules/viewer.md); two were read here.
- Recomputed in review pass 3 from `data/dependency-graph.json`, which is itself stage 1 data and was not rebuilt
  from source: the cycle sets and their simulation (AUD-008; `python3 -I tools/architecture-audit/closure.py --scc`),
  the layer directions that hold (AUD-009), the importers of `src/core/design.ts` (AUD-035).
- The guards named for the proposed autosave subscriber (AUD-002) and every simulated cycle result (AUD-008) are
  theoretical: no code was changed and nothing was run.
- Which storage failures reach the failed-reopen path on real devices, and how often (AUD-001): not established.
- No mutation was run to see which autosave behaviours the app-level tests would catch (AUD-020).
- Whether the design and project JSON files are meant to be outside ADR-008 (AUD-014), and whether `bands` and
  `recentlyDeleted` are meant to be outside the backup (AUD-017): not found in the repo; questions for the user.
- The number of distinct Escape handlers and their run-time order (AUD-011): not established.

