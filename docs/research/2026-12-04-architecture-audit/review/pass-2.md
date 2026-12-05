# Review pass 2

Verdict: CONDITIONAL PASS
Perspective: usability
Reviewer context: separate subagent (ecc-a11y-architect)

## Critical defects

None. I found no fabricated element and no missing required stage-2 file. Every stage-2 file named in the goal and CONTRACTS exists, and I found no flow stage invented. The failure paths I checked are real. The most serious problems are listed as Major.

## Major defects

1. **The S2-H "resolved contradictions" were not applied to the original documents.** `architecture-current.md:453-462` says each contradiction was resolved. All of these original statements are still in the tree:
   - `modules/store.md:25` says "Zustand stores | 10". Code: 11 `create<` calls (`src/store/designStore.ts:140`, `src/store/uiStore.ts:111`, `accountStore.ts:74`, `assistantStore.ts:63`, `confirmStore.ts:19`, `fastenerStore.ts:21`, `pieceListStore.ts:24`, `priceStore.ts:20`, `problemStore.ts:21`, `templatesStore.ts:27`, `viewStore.ts:18`). The same document's own table at lines 155-168 lists 11.
   - `modules/store.md:124` says "seven prune and refresh passes". Code: nine nested calls (`src/store/designStore.ts:351-360`).
   - The same wrong count appears in two further places. `workflow-catalog.md:83` and `data/workflow-catalog.json:640` say "about fourteen" or "about 14". `flows/flow-geometry-recalc.md:31` says "14-step pipeline" and "seven prune/refresh passes". `architecture-current.md:457` names only two of the four carriers of the wrong count. A third number, "about nineteen", appears at `architecture-current.md:434`. Three numbers (7, 14, 19) for one function, with no enumerated list, is not actionable.
   - `editor-state-map.md:58` still cites `src/viewer/ViewerScene.tsx:1436` and `:1437` as the 3D tap writes. The code shows these are selector subscriptions (`ViewerScene.tsx:1436-1437`). The calls are at `ViewerScene.tsx:1591-1593`, as `flows/flow-selection.md:21` says correctly. The wrong cite is the editor-state-map row for the 3D scene, which is the place a reader checks when asking who writes the store.
   - `testing-audit.md:291`, `:455` and `:457` still say 2248 (Project) and 2355 and 2010 (Inspector, ViewerScene). `wc -l` gives 2247, 2354 and 2009, per `architecture-current.md:456`.
   - `modules/ui.md:256` still carries `src/ui/Project.tsx:1830` as a dynamic import. It is an `import()` type; the call is at line 1838 (`src/ui/Project.tsx:1830, 1838`).
   - `code-bloat-audit.md` BLOAT-030 (around line 339-346) is still `unverified`. Its own evidence already says the packages are peers, and `limitations.md:68` (L30) is unchanged.
   - Fix: edit the originals, not only the synthesis. `architecture-current.md:468-469` also admits that unread documents may hold more contradictions, and they do.

2. **`diagrams/current/sequence-dimension-change.mmd:22` is wrong for the case it says it draws (a piece inside a project).** It shows `PiecePipe->>ProjectPipe: syncItem writes the piece into the project`, followed by `commitProject` with nine prune passes and `buildProjectModel`.
   - `syncItem` is only called after undo and redo (`src/store/designStore.ts:265, 1359, 1374`). `commit` does not call it.
   - With the piece editor open (`editingItemId`), `commit` makes one `set` that rewrites the embedded copy. It does not call `commitProject`, so the nine prune passes and `buildProjectModel` do not run (`src/store/designStore.ts:204-217`).
   - `commitProject` is reached only on the drilled path (`designStore.ts:194-202`), where `syncItem` is not used.
   - `render-recalc-pipeline.mmd:41-45` has a related problem. It draws locks before `propagateLinks`, but `commitProject` runs `propagateLinks` and `syncRef` first (`designStore.ts:321-327`).
   - Effect: the diagram overstates the cost of a piece-editor edit and hides the real ST-01 dual-write.
   - Fix: split the diagram into editing-item and drill cases. Correct the order in the pipeline diagram.

3. **The synthesis understates the start-up data risk that `flows/flow-startup-reopen.md:25` found.** `architecture-current.md:208-209` calls a failed reopen "theoretical", with the user seeing a placeholder and no message. Row 3 of the §16 table (`:404`) presents the `started` guard as protecting the last work.
   - The flow document traces a worse chain. `pristine` starts false (`src/store/designStore.ts:470`). A rejected or invalid reopen still runs `.finally(done)` (`src/ui/shell/SaveStatus.tsx:42-57`). The placeholder is then saved after a 0 ms delay and `rememberLast` overwrites the last-design pointer (`SaveStatus.tsx:70-80`). For a failed project reopen, `rememberLastProject(null)` clears the project pointer (`SaveStatus.tsx:88`).
   - I verified the code path by reading. It has not been run.
   - Fix: carry this into `architecture-current.md` §8, §16 row 3 and §17, with "verified by reading". Say the guard does not hold on this path.

4. **`README.md` is stale as the entry point.**
   - `README.md:50` lists "architecture-current.md (planned, not written yet)". `README.md:73-74` lists `diagrams/index.json` and `diagrams/current/*.mmd` as planned. All three exist. The 17 diagrams are linked nowhere in the README index.
   - `README.md:64` is the only mention of `review/pass-2.md`, as planned.
   - `limitations.md:80-82` has "Stage 2: pending", although `limitations.md:4` promises that no limitation is hidden elsewhere. Stage-2 limits are scattered. The main ones are "nothing was run" (`architecture-current.md:487`), "documents not read" (`:501-505`), and the `editor-architecture.md:484-495` list.
   - Fix: update the README index and status, and write the stage-2 limitations section.

5. **`code-bloat-audit.md:398` (BLOAT-036) and `data/bloat-candidates.json` contain a false claim.** The text says "`export * from '@furniture-builder/nesting'` (src/core/nesting/index.ts:5; no production file imports the package directly)". At least eight production files import the package directly: `src/core/projectEstimate.ts:6`, `src/core/optimizer.ts:7`, `src/core/projectProfiles.ts:16`, `src/store/useView.ts:5`, `src/ui/useNesting.ts:5-6`, `src/ui/Optimizer.tsx:13-14`, `src/ui/Sheets.tsx:5` and `src/core/nesting/fromDesign.ts:5`. The error bears on any later decision about the bridge and ADR-279.

6. **Editor feedback and failure coverage has a gap: no app-level error boundary is recorded.** The only `getDerivedStateFromError` in `src` is in `src/ui/shell/ViewerSlot.tsx:25`. A render exception anywhere else in the editor (for example in the 300 to 500 line `Inspector` or `ProjectPanel` functions) has no boundary. The audit covers the 3D boundary (`editor-architecture.md:116`) and the empty page after a failed Russian dictionary load (`workflow-catalog.md:103`). It does not say either "no other boundary exists" or "not found". This is the main missing failure path for requirement 6 ("feedback and validation mechanism") and requirement 7.

7. **Keyboard, focus and announcement wiring is only partly delivered.** This is the user-experience part of requirement 6. What is missing:
   - The keyboard path on the drawing is one table row marked "not read in full" (`editor-architecture.md:144`). The code is real (`src/ui/Elevation.tsx:429-455`: `role="button"`, `tabIndex`, `aria-pressed`, Enter or Space selects, Shift+Enter goes up one level). `flows/flow-selection.md:21` lists only Ctrl+A and Esc.
   - The StructureTree roving-tab keyboard model (`src/ui/StructureTree.tsx:13-17`) is absent from the §5.3 keyboard table.
   - `SheetDialog` focus handling is absent. It focuses itself on mount, is non-modal, and its Esc handling is scoped to its own element (`src/ui/Dialog.tsx:78-83, 91-98`). Focus return in `MoreMenu` (`src/ui/shell/MoreMenu.tsx:66-71`, "audit F-02") is also absent. `editor-architecture.md:323-325` describes only the render choice.
   - Live-region roles are not catalogued: `Notice` uses `role` status or alert (`src/ui/App.tsx:48`), `SaveStatus` uses `role="status"` (`SaveStatus.tsx:103`), `SizeLockNote` uses `role="status"` (`Inspector.tsx:229`). Only `DrawerHead` is listed (`editor-architecture.md:369`).
   - `MmField` aria and keyboard wiring is missing: `aria-invalid`, `aria-describedby`, Escape restores the saved value, and `role="alert"` is set only for an external error (`src/ui/controls.tsx:93-124`). `editor-architecture.md:185` and `flows/flow-dimension-change.md:25` mention only commit on blur or Enter.
   - There is no statement of whether the 3D canvas has a keyboard alternative. I did not check this either.

## Minor defects

1. **Esc-listener count is inconsistent.** `architecture-current.md:388` and `editor-architecture.md:218` say "four listeners". `MoreMenu.tsx:74-83` (window keydown) and `Dialog.tsx:91-98` also consume Esc, and `editor-architecture.md:215-216` lists more consumers. State a total, or say "at least".
2. **`architecture-current.md:419` (row 18) is partly wrong.** It says "A reworded or translated notice stops matching". `isSizeLockRefusal` builds its patterns from the same translated templates at the current language (`src/ui/Inspector.tsx:201-213`), so translation does not break it. Only a store-side rewording does.
3. **`architecture-current.md:345` and `:489-491` leave the export gate unverified**, while `flows/flow-export-files.md:12, 23` and `src/ui/shell/MoreMenu.tsx:59, 239-267` trace it. The flow also records that the JSON exports are not gated. ADR-008 row 13 should read "partly holds".
4. **Provenance labels are wrong.**
   - `architecture-current.md:183` says "stage 1 component tree has 354". `data/component-tree.json` is a stage-2 file with 357 `"name"` entries, and `editor-component-map.md:16` says 323 for `src/ui`. Three counts are given with no cross-explanation.
   - `architecture-current.md:312-313` says "(measured, stage 1 test map)". The test map is S2-F's.
5. **`editor-architecture.md:360` and `:494-495` say `SaveStatus` was not read.** The synthesis and the flows cite it line by line.
6. **`data/component-tree.json` `parent` is the first renderer.** It is misleading for shared components: `Viewer3D` has parent `SharedItemFor` and `ViewerSlot` only as another parent (`component-tree.json:16896-16905`); `Dialog` has parent `AccountDialogState`; `MmField` has parent `ListCard`; `Group` has parent `MaterialsPanel`. A consumer filtering on `parent` gets the wrong editor tree. The method line discloses the heuristic, but the field name does not.
7. **Diagram density.** `editor-event-flow.mmd` has 36 nodes and 39 edges, with three arrow kinds and no ordering of the Esc handlers. `editor-component-hierarchy.mmd` has 37 nodes plus 2 subgraphs. `render-recalc-pipeline.mmd` has 37 nodes. All are readable but at the limit. `H_PAGE` in the event flow has no outgoing edge.
8. **`sequence-undo-redo.mmd:12-13` routes "the Undo button" through the shortcut guard.** `editor-state-map.md:52` and `flows/flow-undo-redo.md:11` say the bar calls the store directly. I did not read `AppBar.tsx:195-210`. Also, the `alt` label "a piece is being edited" omits the standalone-piece case.
9. **`sequence-autosave.mmd:17` draws `keepSessionVersion` through the library facade.** It is `src/store/versions.ts` (`SaveStatus.tsx:14`).
10. **`flows/flow-autosave.md:25` says the failed text "stays in the bar".** `SaveStatus` returns null off the editor page (`SaveStatus.tsx:101`, `AppBar.tsx:377`). The `keepSessionVersion` error is swallowed (`SaveStatus.tsx:93`) and is not listed. The text says "browser storage unavailable" for any rejection, including quota.
11. **Bloat classification is inconsistent.**
    - BLOAT-009 is "confirmed" but says "Not bloat in lines" (`code-bloat-audit.md:131-138`).
    - BLOAT-013, 037 and 038 are "confirmed" with "not a removal candidate", so the summary's "18 confirmed" mixes "the fact is true" with "removable".
    - BLOAT-017's 135 lines count line 3555 twice (19 + 116, ranges 3537-3555 and 3555-3670). I read the first 19-line pair and found it identical.
    - The "Dynamic use checked" paragraph is a repeated template on most entries, which weakens trust.
12. **Sloppy names.** `architecture-current.md:347` row 15 "unverified search". `architecture-current.md:183` "stage 1 component tree".

## Unsupported claims

- `architecture-current.md:208-209` and `:404` (see Major 3): "theoretical" and "never saved" against a chain the audit itself verified by reading.
- `architecture-current.md:419`, row 18 (see Minor 2).
- `code-bloat-audit.md:398` (see Major 5).
- `architecture-current.md:468` says "none of the contradictions found stayed unresolved". Resolved in the synthesis only (Major 1).
- `architecture-current.md:451` says "Each was checked against the code at the baseline". I confirmed 1, 2, 4, 5 and 7 myself; the originals still disagree.
- "Measured" labels that are readings: "an edit made inside the last 400 ms ... is lost" is labelled theoretical (correct). The `editor-architecture.md:421` claim "scan of 601 selector calls: none returns a new reference" depends on a scan cut at 140 characters (`editor-architecture.md:491`), which is disclosed.
- No bloat candidate recommends deletion on static evidence alone. I searched for recommendation language and found none.

## Missing requirements

- **Req 6, keyboard, focus and announcement wiring:** partial (Major 7).
- **Req 6/7, failure feedback with no app-level error boundary:** not recorded (Major 6).
- **Req 7, "circular update mechanisms":** no flow records a verdict or "none found". Candidates exist but are never named as circular: pin and enter effects that write the store from effects (`src/store/useEntered.ts:20`, `src/ui/Inspector.tsx:145-147`), the sync pull that triggers the next round (`workflow-catalog.md:119`), and setState during render in `EditorWork` (`EditorWork.tsx:322, 362-384`).
- **Stage-2 limitations:** pending (Major 4).
- **Req 4:** all 13 topics are delivered (§1-13), plus intended-versus-actual (§14), violations (§15) and undocumented dependencies (§16). The weak spots are the §8 data-risk understatement and §14 row 13 "unverified" where the flows verify.
- **Req 6:** component facts are delivered for 357 components. 73 of the 357 responsibilities are marked "inferred ... not read in full"; 30 are marked verified by reading. The inference is labelled, which is acceptable. Phone versus desktop variants and device flags are covered well (`editor-architecture.md` §3, §9).
- **Req 8:** classes, duplicated state (ST-01), over-broad subscriptions (ST-08), conflicting sources (ST-09) and "no new stores" (§5) are delivered. "Stale derived values: none found" is recorded.
- **Req 10:** each of the 18 bullets has a section. The classification rule is applied, with the labelling caveats above.
- **Req 12:** I read only `testing-audit.md` up to about line 340. Contract, invariant, property-based and golden proposals and behaviour-preservation strategy (§6 onward) were not reviewed.

## Required corrections

1. `modules/store.md:25` to 11 stores; `modules/store.md:124`, `workflow-catalog.md:83`, `data/workflow-catalog.json:640` and `flows/flow-geometry-recalc.md:31` to one enumerated pass count; `architecture-current.md:434` and `:457` to match that list.
2. `editor-state-map.md:58`: replace the `ViewerScene.tsx:1436/1437` write claim with `:1591-1593`.
3. `testing-audit.md:291, 455, 457` to 2247, 2354 and 2009; `modules/ui.md:256` to `Project.tsx:1838`; `code-bloat-audit.md` BLOAT-030 and `limitations.md` L30 to "peers".
4. `diagrams/current/sequence-dimension-change.mmd`: remove the `syncItem` edge, and draw editing-item and drill as separate paths. `diagrams/current/render-recalc-pipeline.mmd`: correct the pass order.
5. `architecture-current.md` §8, §16 row 3 and §17: add the verified failed-reopen chain (placeholder saved, last-design pointer overwritten, project pointer cleared).
6. `README.md:8, 50, 64, 73-74`: update the status and add `architecture-current.md`, the diagrams and `review/pass-2.md` to the index. Write the stage-2 section of `limitations.md`.
7. `code-bloat-audit.md` BLOAT-036 and `data/bloat-candidates.json`: correct the "no production file imports the package" claim. Reclassify or relabel BLOAT-009, 013, 037 and 038. Recompute BLOAT-017.
8. `architecture-current.md` and `editor-architecture.md`: add the no-error-boundary fact. Add the missing keyboard and focus rows (Minor items 1, 2, 3 and Major 7). Fix Esc counts, row 18, row 13, and the provenance labels at `:183` and `:312`.
9. Add a "circular update mechanisms" verdict, or "none found", to `workflow-catalog.md` cross-flow observations.
10. `data/component-tree.json`: rename `parent` to something like `firstRenderer`, or add an `editorParent` for shared components. Fix the `SaveStatus` "not read" wording in `editor-architecture.md:360, 494`.

## Evidence

**What I did (read-only; I used Read, Grep and Glob only and had no shell, so I ran no script, no test and no app):**
- Read 17 stage-2 documents in whole or large part: `architecture-current.md`, `modules/store.md`, `editor-state-map.md`, `editor-architecture.md`, `workflow-catalog.md`, `README.md`, `limitations.md`, `code-bloat-audit.md` (lines 1-458), `testing-audit.md` (lines 1-340), `modules/core.md` (the hotspot, candidates and revision sections), and 8 flows (`dimension-change`, `undo-redo`, `autosave`, `wizard-create`, `export-files`, `startup-reopen`, `selection`, `validation`, `language-switch`). I also read the requirement sections (4, 6, 7, 8, 10, 12), 8 of the 17 `.mmd` files, all of `diagrams/index.json`, and parts of `component-tree.json` and `state-ownership.json`.
- Verified roughly 130 `path:line` citations against the code, across at least 17 documents. The code files read include `src/main.tsx`, `src/ui/App.tsx`, `src/ui/shell/SaveStatus.tsx`, `EditorWork.tsx`, `MoreMenu.tsx`, `AppBar.tsx`, `useEditorShortcuts.ts`, `src/ui/editorShortcuts.ts`, `src/ui/controls.tsx`, `Dialog.tsx`, `Elevation.tsx`, `StructureTree.tsx`, `Inspector.tsx`, `src/store/designStore.ts`, `src/store/accountStore.ts`, `src/persist/db.ts`, `events.ts`, `backup.ts`, `src/online/client.ts`, `src/core/backup.ts`, `tests/find-it/setup.tsx`, `tests/layering.test.ts`, `tests/core-boundary.test.ts`, `tests/fuzz.test.ts`, `tools/lib/harness.mjs` and `src/styles.css` (3297-3319, 3534-3558). All spot-checked citations pointed at the claimed code except where listed above.
- Flows checked end to end: dimension change, autosave, undo/redo, export files, start-up reopen, selection and language switch. Wizard create I checked only partly (module state at `wizardParts.tsx:705`, `core/catalog/types.ts:141`); I did not read `Wizard.tsx`, `engine.ts` or the `load` and `pristine` lines of the `designStore.ts` wizard path. Cut-list CSV and print (`flow-export-csv-print.md`) I did not read. Failure paths checked: invalid field (`controls.tsx:64-65`), locked size (`designStore.ts:158-164`), failed reopen (`SaveStatus.tsx:42-62`), failed save (`SaveStatus.tsx:76-78`), language storage refusal (`LanguageMenu.tsx:23`). All are real.
- `component-tree.json` against code for 17 components: Notice, ConfirmHost (line range only), Dialog, SizeLockNote, DrawerHead, ModeSwitch, SaveStatus, EstimateChip, MmField, EditorWork, SheetHandle, PeekActions, EditBar, FindAction, CanvasHints, Section, StructureTree and Tree. I compared line range, rendered-when, selectors and parent. The tree entries matched the code except the `parent` heuristic (Minor 6). I also compared selected `parent` values against the component-hierarchy diagram edges, and they agree.
- `state-ownership.json` against `src/store`: counted the 11 `create<` calls and checked the `useDesign` creation, field and line cites. I did not read `uiStore.ts` or the other store files line by line.
- Diagrams: 17 listed in `index.json`, each with its `.mmd`. I compared nodes by eye (not by script) for `editor-component-hierarchy`, `editor-event-flow` and `system-architecture`; they matched `index.json`. Node counts: `editor-component-hierarchy` 37 (+2 subgraphs), `editor-event-flow` 36, `render-recalc-pipeline` 37, `system-architecture` 25. I did not compare `module-hierarchy`, `feature-dependencies`, `cycle-clusters`, `domain-model`, `persistence-boundaries`, `testing-boundaries` or the `sequence-wizard-create` and `sequence-startup-reopen` files against `index.json`.

**What I did NOT check:**
- Anything at runtime: no app run, no render counts, no timing, no listener-order claim.
- `modules/ui.md` (except line 256), `modules/persist-online.md` (except PO-01 and the `db.ts` lines), `modules/tooling.md`, `modules/packages.md`, `modules/viewer.md` (3 cites only), and the body of `editor-component-map.md`.
- The other 33 flows, `data/workflow-catalog.json` stage lines, `data/test-map.json`, `data/coverage-manifest.json`.
- `testing-audit.md` after line 340, `code-bloat-audit.md` after line 458, and `bloat-candidates.json` parity with the document (beyond BLOAT-036).
- `goals/architecture-audit.md` briefs and the Ask ledger; `CONTRACTS.md` was grepped only.
- `core.md` revision claims were not recomputed from git history. I only confirmed the revision section is present and its stated quartiles are internally consistent.
- Whether the 3D canvas has a keyboard alternative; accessibility of `ModalDialog`, `ConfirmHost`, and the plan keyboard handlers.
