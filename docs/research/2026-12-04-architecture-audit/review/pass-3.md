# Review pass 3

Verdict: CONDITIONAL PASS
Perspective: maintainability
Reviewer context: separate subagent (ecc-code-reviewer)

No fabricated element and no missing required deliverable was found, so there are no critical defects. Most of the evidence holds when re-read. The four high findings are mostly real, all 33 totals recompute, and the numbers I rebuilt from the graph agree with the documents. The defects are mainly cross-document contradictions and some recommendations that would mislead a maintainer. A maintainer following AUD-003, AUD-011, AUD-015 or AUD-018 would act on something an AD or the target contradicts. Majors 1 to 8 need correcting before the roadmap is built on these files.

## Critical defects

None.

## Major defects

1. **AUD-001 contradicts AD-07, the target and the migration diagram on the failed-reopen fix.**
   - Files: `data/findings.json` and `findings-register.md` (AUD-001 recommendation); `architectural-decisions.md` (AD-07 "Chosen"); `architecture-target.md` section 10.1; `diagrams/target/migration-dependencies.mmd` (`AD07B`).
   - AUD-001 says the fix "is step 2 of AD-07 ... can land inside `SaveStatus` before any move", with effort S and risk low.
   - AD-07 says step 2 is "the move, behaviour identical". The failed-reopen change is step 3, "only on the user's decision", after the move.
   - The target says it "is a decision for the user" and "kept as its own step". The diagram node `AD07B` says "user decides".
   - A maintainer would ship the fix first, on their own initiative, in a different order from the decision. This is the one data-safety behaviour change.
   - Fix: make AUD-001 say "step 3 of AD-07, user's decision". Either say the order is open, or change AD-07 if fix-first is meant. Make effort and ordering agree across the four places.

2. **The target's explanation of why a store subscriber ignores assistant-preview states is wrong.**
   - Files: `architecture-target.md` section 10.1 ("compares `dirtyAt` and `projectDirtyAt`, so the intermediate states of the assistant preview ... do not trigger a write"); `editor-splitability.md` RC-10 risks (item 11); AD-07 table ("one subscriber that compares two numbers").
   - `previewPlan` runs the plan synchronously on the live store (`src/store/assistantRun.ts:60-80`). It goes through `commit`, which sets `dirtyAt: Date.now()` and `pristine: false` (`src/store/designStore.ts:183-188`). It then restores everything with `setState(start, true)`.
   - A zustand subscriber fires on every `set`, including the intermediate one. Comparing `dirtyAt` detects that state; it does not skip it.
   - Today the pristine check and the captured `design` live in an effect that only sees committed renders (`src/ui/shell/SaveStatus.tsx:72-77`). A naive subscriber that checks `pristine` when it schedules would write the previewed design 400 ms later, although "the preview leaves no trace".
   - RC-10 itself calls this "theoretical". Its mitigation does not work, and the target presents it as the design.
   - Fix: state it as an open design problem. Name a real guard, for example deferring the check to timer-fire time against the current store, or ignoring writes while a preview is running. Add it as characterization case 8 of RC-10.

3. **AUD-018 says "No RC or AD covers this", but AD-11 and the target do cover the error boundary.**
   - Files: `data/findings.json` and `findings-register.md` AUD-018 (`relatedDecisions: []`, and the "Findings with no decision" list at the end); `architectural-decisions.md` AD-11 ("Chosen ... an error boundary around the editor panels and pages"); `architecture-target.md` section 4 ("part of AD-11").
   - Scope also differs. AUD-018 puts one boundary at the page area in `App.tsx`, keeps the top bar mounted, and adds a catch on `start()`. AD-11 ties the boundary to the editor file moves, around "editor panels and pages".
   - Fix: link AUD-018 to AD-11. Reconcile where the boundary goes and whether the `start()` catch is in scope. Remove AUD-018 from the "no decision" list.

4. **AUD-011 recommends replacing the channels that the target says stay.**
   - Files: AUD-011 recommendation and scoring; `architecture-target.md` section 5 ("Stays, as named contracts"); RC-04.
   - AUD-011 (rank 4, medium, coupling 7, "highest coupling score outside the cycles") says to replace the module flag and the `fb:lens` window event with store fields, pass the sheet slot as a ref instead of an id, and use stable keys instead of label text.
   - The target lists the `fb:lens` event and the `#sheet-slot` lookup as channels that stay, to be written down only, "replacing them would add a mechanism without removing a measured problem". RC-04 is do-nothing for the lens file. AD-11 never mentions replacing them.
   - The same text says "23 Escape handlers depend on capture and registration order". I counted 23 code lines containing `'Escape'` and 16 `keydown` registrations (`git grep` in `src`), so "23 handlers" is the wrong unit.
   - Fix: pick one position. Either demote AUD-011 to "document and add contract tests", which is its own alternative (b), or add the replacement to AD-11 and the target. Re-score the finding to match. Correct "23 handlers" to "23 lines naming Escape, 16 keydown listeners".

5. **The save-then-open count disagrees across the three deliverables, and AUD-015's confidence breaks the register's own rule.**
   - Files: `editor-splitability.md` RC-09 (title "five times"); `architectural-decisions.md` AD-06 ("five"); `architecture-target.md` section 7; `findings-register.md` AUD-015 ("ten").
   - RC-09 and AD-06 cover five sites. AUD-015 counts seven project sites, one import site (two lines) and two piece sites. It recommends `saveAndLoadDesign(design)`, which no RC or AD defines. A maintainer doing RC-09 converts five and leaves the rest.
   - AUD-015 is rated confidence `high`. Its own text says `src/ui/ShareDialogs.tsx:216` and `src/ui/wizardParts.tsx:751` "were not re-read". The register's rule for `high` is "every evidence line was read".
   - My `git grep -n "saveProject(\|saveDesign("` found at least one more site that is not counted: `src/ui/History.tsx:312-313` does `saveProject(copy); openProject(copy)`. `src/ui/Variables.tsx:499` also saves a project and then asks about it.
   - The finding also joins two causes: the duplicated sequence, and the piece double write (`load` without `fromStorage`, `src/store/designStore.ts:504`). The register claims one cause per finding.
   - Fix: lower AUD-015 to `medium`. Give one count with the list of sites and add History. Make RC-09, AD-06 and the target use the same scope, or say why five. Give the piece variant an RC/AD home.

6. **AUD-003 recommends an "existing notice action" that does not exist, and contradicts AD-10.**
   - Files: AUD-003 recommendation step 2; `architectural-decisions.md` AD-10; `architecture-target.md` section 5 (row "The UI writes the store without an action").
   - AUD-003 says `setPristine` for start-up plus "the existing notice action for the three others".
   - A search of `src/store/designState.ts` and `designStore.ts` finds no action that sets or clears `notice`. The only `setNotice` is `useUi.setNotice` in `src/store/uiStore.ts:143`. That is the other notice channel, which target section 6 says must stay separate.
   - AD-10 and the target say two new actions are proposed.
   - Fix: say "a new action that sets or clears `useDesign.notice`", matching AD-10. Warn against `useUi.setNotice`.

7. **AUD-021's headline and "high" severity are overstated, and the severity rule is applied unevenly.**
   - File: AUD-021, evidence `tests/find-it/setup.tsx:97-102`.
   - The canvas editor is on only when `useMediaQuery(PHONE) && flag` (`src/ui/CanvasEditor.tsx:382-385`). The helper's `canvasEditor: off` therefore changes nothing at the 1280 px width, where half the find-it runs happen. The helper's comment says the choice is deliberate.
   - "CI tests non-default UI" is true for the wizard, the catalog finder and the 390 px editor only. The finding says "How many find-it tests override the flags was not counted".
   - Only one test file sets `fb:newWizard` (`tests/find-it/wizard-rework.test.tsx:26`). The canvas editor and catalog finder have their own logic tests (`tests/canvas-editor.test.ts`, `tests/catalog-finder.test.ts`).
   - By the register's own "high" rule (a data-safety path or default UI "without any automatic check"), AUD-022 (layout, CSS and 3D checked by nothing in CI) and AUD-031 (the Dexie "never edit" rule unpinned) qualify as much as AUD-021. Both are `medium`.
   - Fix: narrow the AUD-021 title to "at phone width, and for the wizard and catalog". Either demote it or promote AUD-022 and AUD-031 under the same rule, and state the tie-break in the severity table.

8. **AUD-008, AD-03 and RC-15 link the id leaf to the cycles, but `design.ts` is in no cycle. RC-22 and RC-23 are described with the wrong effect and the wrong independence.**
   - Files: AUD-008 recommendation and `relatedCandidates` (RC-15); AD-03 "Chosen: B ... id leaf"; RC-22 (item 13 "Independently deployable: yes"); RC-23 acceptance ("16 → at most 15").
   - I computed the strongly connected components (SCCs) from `data/dependency-graph.json`. `src/core/design.ts` is in no cycle. The id leaf (RC-15 step 1) cannot reduce a cycle. It reduces fan-in on a hub. No finding states that problem. "Also helps AUD-008" has no mechanism.
   - Simulation, cutting edges as the RC text describes:
     - RC-23 alone gives groups of 5, 3 and 5 (13 files). `projectDoc`, `compat` and `sizeLock` all leave. The document says "at most 15".
     - RC-22 alone gives groups of 12 and 3. `variables` stays in the 12 through `projectDoc` type edges, although RC-22 says the builder "and `variables.ts`" leave.
     - Both together give 5, 3 and 3, which matches the three-file claim.
     - So the order RC-23 then RC-22 is required, not just convenient.
   - There is a verdict-criterion inconsistency. RC-21 is do-nothing because untangling "produces a tidier graph and no change a consumer can observe". RC-23 admits "the gain is structural only" and RC-22 is "low" priority, and both are `reduces`.
   - Fix: take RC-15 out of AUD-008 and AD-03, and give it its own finding or attach it to a fan-in statement. Rewrite RC-23's expected result as 5, 3 and 5. State that RC-22 needs RC-23 first, so it is not independent. Say which test makes "tidier graph" worth a change in RC-22/23 but not RC-21.

## Minor defects

1. **RC-08 count mismatch.**
   - Files: RC-08 (title "six UI files", "used by all six sites", proposed interface); `architecture-target.md` section 7 ("six UI sites"); AD-12 ("six callers"); AUD-014 ("five gates plus two counters").
   - RC-08 counts `ShareDialogs.tsx:282` as a gate. AUD-014 says it is "used for a warning, not a block". RC-08 omits `ReviewPack.tsx:80`.
   - Other error counters also exist: `Output.tsx:39`, `CatalogPage.tsx:82`, `Inspector.tsx:404`.
   - Fix: use one definition (gate or counter) and one number.

2. **AUD-009 evidence misdescribes `tests/layering.test.ts`.**
   - The evidence at `tests/layering.test.ts:55` calls the ui→`persist/db` rule "the one further rule". The file also enforces "no raw `db` outside `src/persist`", "persist imports React" and "`src/viewer` imports nothing from `src/persist`" (lines 57-62, plus the viewer test).
   - The conclusion survives. The zero-edge claims check out by script: store to ui and viewer, persist to store, ui, viewer and online, online to store, ui and viewer, and `src/shared` as source all have 0 edges.
   - Fix: list the real rules, and say the persist and viewer cases are partly covered.

3. **AUD-017 and AUD-031 map to AD-15, but AD-15 does not cover them.** AD-15 is about the persistence facade and says nothing about the backup table list or a schema snapshot test. The tests they recommend belong in no AD. No AD section cites an `AUD-` id (0 matches in `architectural-decisions.md`, `architecture-target.md` and `editor-splitability.md`), so the AD to AUD links exist only in `findings.json` and the register. AD-08 does not list RC-11 although AUD-003 lists AD-08 with RC-11. Fix: put the two tests under AD-16, and add finding ids to the AD "Relates to" lines.

4. **Effort S contradicts the register's own table.**
   - AUD-001 and AUD-029 need characterization or store-level tests first (their `testing` field and RC-13 item 10). The register's table says that is M.
   - Their scores are also generous. AUD-029 (low, "no wrong behaviour found", "already handled") scores 5/5/5/5 and 4.40, ranking 9th, above AUD-021 and AUD-008. AUD-001 (high) ranks 15th.
   - The register says rank is not urgency, so this is calibration only. Fix: re-grade effort, and add one sentence explaining why a data-loss defect ranks below documentation work.

5. **RC-25 and RC-29 are do-nothing on bodies that were not read.**
   - Both say so honestly ("The body was not read in full"). RC-29 is a catch-all of 11 heterogeneous files.
   - Requirement 9 warns against dumping grounds. The reasoning "fan-in 1 to 5, so the size is paid by whoever edits" is the opposite of RC-17's logic for `cabinet.ts`.
   - Fix: label them "not evaluated" rather than a verdict, or split RC-29.

6. **RC-10 and the target claim a new module "adds nothing".** RC-10 says "Nothing is added except the module that owns it" while introducing a global subscriber with timers. This is cosmetic, but it is the same item as Major 2.

7. **A reproduction command points outside the repository.** `editor-splitability.md:1017` cites `python3 -I /tmp/claude-0/s/.../scratchpad/closure.py`, a session-private path. The numbers do reproduce (see Evidence), but a maintainer cannot rerun them. Fix: store the script in `tools/architecture-audit/` or inline the algorithm.

8. **"R20" is undefined.** `findings-register.md` AUD-005 and AUD-011 (alternatives) say "R20 prefers ...". CLAUDE.md uses R2, R3 and R4 for its own rules. R20 means requirements section 20 and is never defined in the register. Fix: write "requirements rule 20 (prefer simplification)".

9. **AUD-022 is a finding whose recommendation is "no change to the policy".** It records a consequence of ADR-015, not a defect. It is also the same coverage hole as AUD-021's consequence. Fix: move it to the "Not findings" section, or merge it into AUD-021 and AUD-020.

10. **AUD-010 bundles AD-02's do-nothing with a real fix.** The title claims "no feature boundaries" (AD-02 chooses to leave that) and also removes two edges. The score and effort describe only the two edges.

## Unsupported claims

- **AUD-001 is rated "high", but the failure is theoretical and the pointer loss is mild.**
  - The finding says nothing was run, and it did not establish which storage errors reach the path.
  - When `loadProject` returns nothing (the row is missing or invalid), the cleared pointer pointed at nothing anyway.
  - When IndexedDB itself fails, `saveDesign` also rejects (`SaveStatus.tsx:76`), so only localStorage pointers move.
  - The finding's own alternative (a) admits "the work itself stays in the Projects list".
  - It qualifies only through the register's wording "or the pointer to it". Say that explicitly, or use `medium`.
- **AUD-020: "no test fails if the reopen-then-autosave order, the 400 ms debounce, the pointer writes or the failed-reopen behaviour change".**
  - This is an absolute claim from an import search alone. The find-it tests exercise autosave through the whole app: `tests/find-it/accounts.test.tsx:44`, `tests/find-it/projects-delete-open.test.tsx:41` ("the deleted project is not written back"), `tests/find-it/catch-up-editor.test.tsx:73`, `tests/find-it/library-saves.test.tsx`.
  - Nobody ran a mutation. Say "not pinned by name", not "no test fails".
- **The "theoretical" label is applied to some consequences but not to the AUD-011 line on 23 Escape handlers.** See Major 4.
- **"The change is too cheap to defer" (RC-06) and "free today" (AD-01).** These cost claims were not measured. They are plausible and low risk.
- **The target says the Escape order "is two lines" and that no failing case was reproduced.** Nothing was run in this audit, so "was reproduced" is untested rather than disproved.

## Missing requirements

- **Section 9 (splitability).** All 14 facts exist for all 29 RCs. No required field is empty (checked by script). Each RC states a verdict and weighs doing nothing. The question "reduces or redistributes" is answered, with the consistency problems listed in Major 8 and Minor 5.
- **Section 13 (target architecture).** All eleven definitions are present as sections 1 to 11 of `architecture-target.md`. All 19 ADs give a do-nothing, an incremental and a stronger-boundary column, and each weighs doing nothing. Proposed items are marked `(proposed)` in the text and with `:::proposed` in the diagrams. Gaps:
  - Section 7, "Service interfaces", correctly records that no port exists. The "six sites" count in its table is inconsistent (Minor 1).
  - AD-17 picks "the user decides" instead of a design option. That is honest, but it is not an alternative comparison.
- **Section 15 (findings).** All required fields are present for the 33 findings. `scoreBasis` is `judgement` for all. The register's two tables match `findings.json` for severity, confidence, effort, risk and total (checked by script).
  - 23 of 33 findings have `dependsOn: []`. That is acceptable but sparse. For example, AUD-011 and AUD-027 both depend on RC-03, and neither lists the other.
  - 5 findings (AUD-016, 022, 024, 026, 033) carry no `symbol` in any evidence line. They are about config, docs and tests, so this is acceptable.
- **No missing deliverable.** The roadmap and pass 4 and 5 are out of scope. `check.py stage3` fails only on those and on `coverage-manifest.json` `complete`, as expected.

## Required corrections

1. `findings-register.md` and `data/findings.json` AUD-001: change "step 2" to "step 3 of AD-07, on the user's decision". Reconcile ordering and effort with AD-07, the target section 10.1 and the `AD07B` node. Re-grade the confidence basis.
2. `architecture-target.md` section 10.1, `architectural-decisions.md` AD-07 and `editor-splitability.md` RC-10: replace "compares `dirtyAt`, so preview states do not trigger a write". Name a guard that works against `src/store/assistantRun.ts:60-80`. Add a characterization case for the preview.
3. `data/findings.json` and `findings-register.md` AUD-018: link it to AD-11 and reconcile the boundary location and the `start()` catch. Remove it from "Findings with no decision".
4. `findings-register.md` and `data/findings.json` AUD-011, with `architecture-target.md` section 5 and `architectural-decisions.md` AD-11: choose between replacing the `fb:lens` event, `#sheet-slot` and label focus, or documenting them with contract tests. Make the three documents agree and re-score. Fix "23 Escape handlers".
5. `findings-register.md`, `data/findings.json`, `editor-splitability.md` RC-09, `architectural-decisions.md` AD-06 and `architecture-target.md`: give one save-then-open count and site list (include `src/ui/History.tsx:312`). Align the scope of RC-09 and AD-06 with AUD-015, home `saveAndLoadDesign`, lower AUD-015's confidence, and separate the double-write cause.
6. `findings-register.md` and `data/findings.json` AUD-003: replace "the existing notice action" with a new `useDesign` action as in AD-10. Warn against `useUi.setNotice`.
7. `findings-register.md` and `data/findings.json` AUD-021: narrow the claim to phone width and the wizard and catalog flags. State the severity tie-break so AUD-021, AUD-022 and AUD-031 are graded consistently.
8. `findings-register.md`, `data/findings.json` AUD-008, `architectural-decisions.md` AD-03 and `editor-splitability.md` RC-15, RC-22 and RC-23: remove RC-15 from the cycle recommendation. Record the 5/3/5 and 5/3/3 results and the RC-23-before-RC-22 dependence. Explain why RC-22 and RC-23 differ from RC-21.
9. `editor-splitability.md` RC-08, `architectural-decisions.md` AD-12, `architecture-target.md` section 7: one count and one definition of "gate" versus "counter".
10. `findings-register.md` AUD-009: list the rules `tests/layering.test.ts` really enforces.
11. `architectural-decisions.md`: add AUD ids to each "Relates to". Re-home the AUD-017 and AUD-031 tests under AD-16 (or add an AD). Add RC-11 to AD-08 or remove AD-08 from AUD-003.
12. `findings-register.md` and `data/findings.json`: re-grade the effort of AUD-001 and AUD-029. Define "R20". Reconsider AUD-022 as a "Not finding".
13. `editor-splitability.md`: replace the `/tmp/.../closure.py` reproduction path with a script in the repository. Label RC-25 and RC-29 "not evaluated" or split RC-29.

## Evidence

**Checked, with commands and counts**
- Totals: recomputed `total` for all 33 findings with the contract formula in Python. 0 mismatches, rounded to 2 places. All `scoreBasis` values are `judgement`. The register's ranked table matches `findings.json` for severity, confidence, effort, risk and total on all 33 rows. The headline counts 4 high, 19 medium and 10 low are right. There are 29 RCs: 9 reduces, 8 redistributes, 12 do-nothing, matching the text.
- Citations: extracted 1,748 `path:line` strings from the splitability, target, decisions and register documents, `findings.json`, `refactoring-candidates.json` and the five target `.mmd` files, and checked each against the working tree (`wc -l`). 0 missing files, 0 lines beyond the end. All 248 `findings.json` evidence entries also resolve. Every `tests/...` path in the RC JSON exists.
- Findings read against code, evidence line by line: AUD-001, 002 (SaveStatus and store), 003, 004, 005, 006, 007, 008, 009, 010, 011, 012, 013, 014, 015, 016, 017, 018, 019, 020, 021, 022, 023, 024, 025, 026, 027, 028, 029, 030, 031, 032, 033 (all 33 evidence sets at least spot-read, about 20 read in full). The four highs were read in full.
- Counts reproduced: 22 production importers of `Dialogs.tsx`, 21 importing `Dialog` and 3 importing something else. `design.ts` has 75 production importers, 43 importing `newId`, 18 importing only it. Reverse-transitive production dependents (value and all edges) matched the document for `designStore` 117, `design` 219/224, `Dialogs` 39, `ViewerScene` 7, `Inspector` 8, `Project` 6, `EditorWork` 2, `cabinet` 201/211 and `SaveStatus` 3. I also confirmed 16 `keydown` registrations, 23 `'Escape'` lines, 10 `const inProject` declarations (8 + 2 in the viewer), 17 selector lines in 11 `src/ui` files, 7 literal `(max-width: 760px)` sites, identical CSS blocks at `styles.css:3299-3317` and `3537-3555`, 101 `find-it*.mjs` files, 12 of 16 tables in `BACKUP_TABLES`, 97 store action entries and `commitProject`'s 19 passes. These all hold.
- Layer claims: counted production edges between layers from `data/dependency-graph.json`. The "zero edges" claims hold: store to ui and viewer, persist to store, ui, viewer and online, online to store, ui and viewer, and `src/shared` as a source. (store to online has 1 dynamic edge, which is allowed.)
- Cycle simulation: SCCs on core production nodes. Baseline is one group of 16 (type edges counted); RC-22 alone gives 12 and 3; RC-23 alone gives 5, 3 and 5; both give 5, 3 and 3. `design.ts` is in no cycle.
- RCs read in full or in depth: RC-01 (JSON), 04, 06, 08, 09, 10, 11, 12, 13, 14, 15, 17, 20, 21, 22, 23, 24, 25, 28, 29, plus the transitive-impact table and the ordering section headings.
- Cross-references: checked RC to AUD and AUD to RC in both directions by script (consistent). Checked the AD summary table against findings-derived RC sets, and checked whether the AD documents cite AUD ids (they do not).
- Diagrams: for all 5 target diagrams in `diagrams/index.json`, compared node ids in the index with the `.mmd` declarations, and compared `proposed` flags with `:::proposed` classes. They match, except the three subgraph ids in `migration-dependencies` (`CORETRACK` and the like), which are group containers. All non-proposed `ref` paths exist.
- Ran `python3 -I tools/architecture-audit/check.py stage3` (read-only). It fails only on the missing roadmap, pass 3 to 5, the executive summary, the migration plan and the coverage-manifest `complete` flag.
- The review did not write or change any file.

**Not checked**
- I did not render the Mermaid files, so their syntax was not validated.
- I did not run any test, build, lint, fuzz, browser script or `pnpm docs:check`. All behaviour statements above (including Majors 2, 7 and 8) are derived from reading code and graph data, not from running the app.
- I did not re-read every stage 2 document (module files, component map, `flows/`) except where the deliverables cite them. I did not recompute the stage 1 cyclomatic, cognitive, length and churn figures in the RC "Measured" lines.
- I did not verify the ADR texts (for example ADR-193, 231, 248, 279, 283, 290, 310) beyond what CLAUDE.md and the documents quote.
- I did not read RC-02, 03, 05, 07, 16, 18, 19, 26 or 27 bodies in full, and I did not verify the full 12-item `scoreReasoning` set. The AD sections not named above were read only for the "Chosen" and "Relates to" lines.
- I did not test the proposed `startAutosave` subscriber. Major 2 is derived from the store and preview code.
