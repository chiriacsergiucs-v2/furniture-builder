# Review pass 3 corrections to the findings data (applied on top of f1..f3 by gen.py).
SS = "src/ui/shell/SaveStatus.tsx"
DS = "src/store/designStore.ts"
SCC = "`python3 -I tools/architecture-audit/closure.py --scc`"


def apply(F):
    by = {f["id"]: f for f in F}

    def sub(i, field, old, new):
        assert old in by[i][field], (i, field, old)
        by[i][field] = by[i][field].replace(old, new)

    def ev_note(i, path, line, new):
        f = by[i]
        hit = [k for k, e in enumerate(f["evidence"]) if e[0] == path and e[1] == line]
        assert len(hit) == 1, (i, path, line)
        e = f["evidence"][hit[0]]
        f["evidence"][hit[0]] = (e[0], e[1], e[2], new)

    # ---- AUD-001 (correction 1, minor 4, unsupported claim 1)
    f = by["AUD-001"]
    f["title"] = "A failed start-up reopen is swallowed; the placeholder piece is then saved and the last-open pointers are rewritten"
    f["severity"] = "medium"
    f["confidenceBasis"] = (
        "Every line of the chain was read; the outcome is derived from the code and was not run, so it is theoretical. "
        "Review pass 3 read the two loaders to see which outcomes reach the path: each resolves with nothing when the row is "
        f"missing or does not validate, and can reject only when the database read itself fails (`src/persist/db.ts:323`, "
        "`src/persist/db.ts:354`). Not established: which of these happen on real devices and how often, and whether a failed "
        "read can be followed by a successful write in the same session.")
    ev_note("AUD-001", SS, 44, "when `loadProject` resolves with nothing (`p` falsy), nothing opens and nothing is said")
    f["evidence"] += [
        ("src/persist/db.ts", 354, "loadProject", "resolves with nothing when the row is missing or fails `validateProject` (line 356); the only await that can reject is the database read on line 355"),
        ("src/persist/db.ts", 323, "loadDesign", "the same for a piece (lines 324 and 325)"),
        ("src/persist/db.ts", 353, "loadProject", "\"corrupt rows are skipped, never deleted\": the row of the earlier work is not touched by a failed load"),
        ("src/persist/db.ts", 841, "rememberLastProject", "both pointers are localStorage values (lines 841 to 845), written whether or not IndexedDB works"),
        (SS, 78, "SaveStatus", "a failed placeholder save sets the badge to `failed`: the only message the path can give"),
    ]
    f["affectedFunctionality"] = "Start-up on a device whose last-open pointer names a row that is missing, does not validate in this build, or cannot be read (reopen of the last project or the last piece)."
    f["consequences"] = (
        "By reading, not run. What happens, case by case: (1) the row is missing: the pointer pointed at nothing, so nothing is "
        "lost; a placeholder piece is saved to the library. (2) The row exists but does not validate in this build: the row "
        "stays as it is, the pointer to it is cleared (project) or moved to the placeholder (piece), and a placeholder piece is "
        "saved. (3) The database read rejects: both pointers are still rewritten, because they are in localStorage; the "
        "placeholder save goes to the same database, and if it fails too the badge shows the failed state. In no case does "
        "this path overwrite or delete a saved row of the earlier work: the work stays in the Projects list. What is lost is "
        "the automatic return to it, with no message, and in cases 1 and 2 the library gains a stray piece. The `started` "
        "guard therefore does not do what its comment says on this path. Architecturally, the last-open pointers "
        "(localStorage) and the rows (IndexedDB) are two stores kept in step only by this component. **Severity.** Medium "
        "under the rule above: a user-visible defect derived by reading that loses no work. It was graded high before review "
        "pass 3 through the words \"or the pointer to it\"; that clause was removed from the high rule, because a pointer "
        "whose rows are intact and listed is not lost work.")
    f["recommendation"] = (
        "Give the failed outcome its own branch: leave both pointers as they are, set `pristine: true` so the placeholder is "
        "not saved until edited, and say that the last work could not be opened. This is **step 3 of AD-07, on the user's "
        "decision**: it comes after the characterization cases (step 1, AUD-020) and after the move to a store-level module "
        "with identical behaviour (step 2, AUD-002, RC-10), as [architecture-target.md](architecture-target.md) section 10.1 "
        "and the node `AD07B` of the migration diagram say. It changes what is written at start-up, so it is not done on the "
        "maintainer's own initiative.")
    f["alternatives"] = (
        "(a) Do nothing: the cost is that a failed reopen silently replaces the pointer to the last work and may add a stray "
        "piece; the work itself stays in the Projects list. (b) Only add a message and keep the pointer logic: the user "
        "learns of it, the stray piece and the moved pointer remain. (c) Fix it first, inside `SaveStatus`, before the move: "
        "possible once the characterization case exists, and it would shorten the life of the defect; it is not the order "
        "AD-07 chose (tests, then a move with identical behaviour, then behaviour changes), and it would change the component "
        "that step 2 must move unchanged. Choosing this order is the user's decision too.")
    f["effort"] = "M"
    f["migrationRisk"] = "medium"
    f["testing"] = (
        "First, against the unchanged code, the RC-10 cases with fake timers, the real store and an in-memory IndexedDB, "
        "among them: (1) nothing is written before the reopen settles; (2) the placeholder is never saved when there is "
        "nothing to reopen; and a case that pins today's behaviour when `loadProject` or `loadDesign` rejects or returns "
        "nothing (it records the stray save and the pointer writes). The fix flips that one case. No such test exists: no "
        "test imports `src/ui/shell/SaveStatus.tsx` and no test names the last-project pointer (searched with `git grep`).")
    f["dependsOn"] = ["AUD-020", "AUD-002"]
    f["scoreReasoning"] = (
        "A small, local fix: maintainability and testability gain on the save path (the outcome becomes explicit and "
        "pinned), little structural change, no performance effect. The total is not near the top although this is the one defect on the "
        "save path a user could see: the total measures structural benefit, not urgency (see the note above the ranked "
        "table). Effort is M and risk medium because the change needs its characterization case first and changes "
        "behaviour on a user path on purpose.")

    # ---- AUD-002 (corrections 1 and 2)
    f = by["AUD-002"]
    f["dependsOn"] = ["AUD-020"]
    f["evidence"] += [
        ("src/store/assistantRun.ts", 63, "previewPlan", "the assistant preview runs the plan on the live store (`runCalls`), then restores the whole state at line 80"),
        (DS, 187, "commit", "each previewed call goes through `commit`, which sets `dirtyAt: Date.now()` and `pristine: false` (line 188): a store subscriber sees these intermediate states"),
        (SS, 83, "SaveStatus", "today the autosave is a React effect keyed on `design` and `dirtyAt`; whether it ever sees a previewed state was not run"),
    ]
    sub("AUD-002", "recommendation",
        "started once from the entry; `SaveStatus` keeps only the badge.",
        "started once from the entry; `SaveStatus` keeps only the badge. This is step 2 of AD-07 and keeps behaviour "
        "identical, the failed-reopen chain of AUD-001 included. One design problem is open: a store subscriber is called for "
        "every `set`, so it sees the intermediate states of the assistant preview, which the preview then restores. Comparing "
        "`dirtyAt` does not skip them (it changes in them). Guards that would work, by reading and not run (theoretical): "
        "decide at the moment the timer fires, against the store as it is then, and write only if the document differs from "
        "the one last written or loaded; or have the preview mark itself and let the module ignore notifications while the "
        "mark is set. Which one is chosen is settled by the characterization case below.")
    f["testing"] = (
        "The eight characterization cases of RC-10 against the unchanged component first (nothing written before the reopen "
        "settles; the placeholder is never saved; one write per burst, 400 ms after the last edit; a piece inside a project "
        "is not written to the library; the project path; the pointers; a failing save shows the failed state; an assistant "
        "preview that is not applied writes nothing). The same cases must pass unchanged after the move.")

    # ---- AUD-003 (correction 6, correction 11)
    f = by["AUD-003"]
    sub("AUD-003", "recommendation",
        "replace the four UI `setState` calls with named actions (`setPristine` for start-up, the existing notice action for the three others)",
        "replace the four UI `setState` calls with two new `useDesign` actions, as AD-10 proposes: one that marks the "
        "start-up placeholder pristine, and one that sets or clears `useDesign.notice` (no such action exists today: "
        "`notice` is only set inside other actions, for example `src/store/designStore.ts:162`). Do not use "
        "`useUi.setNotice` (`src/store/uiStore.ts:143`) for this: it writes the other notice channel, a result object of an "
        "import or export, which the target keeps separate ([architecture-target.md](architecture-target.md) section 6)")
    sub("AUD-003", "alternatives", "AD-08 weighs it and keeps one store", "option C of AD-08 weighs it and keeps one store")
    f["evidence"] += [("src/store/uiStore.ts", 143, "setNotice", "the only action named `setNotice`; it belongs to `useUi` and sets a different field (`{ ok, text }`, `src/store/uiStore.ts:61`)")]
    f["ad"] = ["AD-10"]

    # ---- AUD-005, AUD-011 (minor 8)
    sub("AUD-005", "alternatives", "R20 prefers the simpler golden",
        "section 20 of [requirements.md](requirements.md) (\"Prefer simplification over new abstraction\") prefers the simpler golden")

    # ---- AUD-008 (correction 8)
    f = by["AUD-008"]
    f["confidenceBasis"] = (
        "The closing imports of the three value cycles and the guard's allow-list were read. The cycle sets were recomputed "
        f"in review pass 3 from `data/dependency-graph.json` with {SCC}: three value cycles of 5, 5 and 3 files, one "
        "16-file group when type edges count (the guard counts them), and `src/core/design.ts` in none.")
    f["recommendation"] = (
        "AD-03 choice B, cycle part, in the order RC-23 (make `src/core/projectDoc.ts` a type leaf), then RC-22 (move the "
        "cheap back edges of the model cycle: `materialKey`, `requestName`, the output functions), each with the guard's "
        "allow-list edited in the same change. RC-22 needs RC-23 first for its effect on the guard's group. RC-20 and RC-21 "
        "are do-nothing: placement with shared and common panels is one algorithm, and no consumer needs a member of the "
        "move group alone. The id leaf (RC-15 step 1) is not part of this correction: `src/core/design.ts` is in no cycle; "
        "its reason is fan-in and is AUD-035.")
    f["expectedBenefit"] = (
        f"A smaller allowed group. Computed with {SCC}, which changes the edges as the candidates describe and changes no "
        "code: after RC-23 the 16-file group falls apart into the three value cycles (5, 5 and 3 files; `projectDoc`, "
        "`compat` and `sizeLock` are in none); after RC-23 and RC-22 the groups are 5, 3 and 3. RC-22 without RC-23 leaves "
        "groups of 12 and 3 under the guard's rule. Theoretical until the guard runs on changed code. The guard then fails "
        "on new back edges in the freed files, and the architecture sentence can be made true.")
    f["rc"] = ["RC-23", "RC-22", "RC-20", "RC-21"]

    # ---- AUD-009 (correction 10, unsupported claim "free today")
    f = by["AUD-009"]
    f["confidenceBasis"] = (
        "The lint blocks and both scans' rule functions were read. That the directions hold today was recomputed in review "
        "pass 3 from the edges of `data/dependency-graph.json` (production files): 0 edges of any kind from `src/store` to "
        "`src/ui` or `src/viewer`, from `src/persist` to `src/store`, `src/ui`, `src/viewer` or `src/online`, from "
        "`src/online` to `src/store`, `src/ui` or `src/viewer`, and from `src/shared` to anything.")
    f["evidence"] = [e for e in f["evidence"] if e[0] != "tests/layering.test.ts"] + [
        ("tests/layering.test.ts", 55, "violation", "a second scan, rule 1: `src/ui` may not import `src/persist/db`"),
        ("tests/layering.test.ts", 57, "violation", "rule 2: no file outside `src/persist` may import the raw `db` handle (lines 57 to 62)"),
        ("tests/layering.test.ts", 63, "violation", "rule 3: `src/persist` may not import React"),
        ("tests/layering.test.ts", 82, None, "its second test: `src/viewer` imports nothing from `src/persist`"),
    ]
    f["consequences"] = (
        "Verified by reading: nothing fails if `src/store` imports `src/ui`, if `src/persist` or `src/online` imports the "
        "store or the UI, or if `src/shared` imports the app (ADR-219 states that last rule). The persist and viewer sides "
        "are partly covered by `tests/layering.test.ts`: the UI cannot import `src/persist/db`, nobody outside "
        "`src/persist` can import the raw database handle, `src/persist` cannot import React, and the viewer cannot import "
        "`src/persist`. None of those four is one of the missing directions. The first wrong import would land unnoticed "
        "and each later one makes the direction harder to restore.")
    sub("AUD-009", "alternatives", "(a) Do nothing: free today, and the cost arrives with the first wrong import.",
        "(a) Do nothing: no cost was measured today (there is no such edge to fix); the cost would arrive with the first wrong import.")

    # ---- AUD-010 (minor 10)
    f = by["AUD-010"]
    f["title"] = "Two re-exports in `src/ui` create dependencies that are not real (the missing feature folders are a separate matter, left as they are by AD-02)"
    f["recommendation"] = (
        "Two parts, kept apart. (1) The correction: RC-06 (verdict reduces: importers of the shell import "
        "`src/ui/Dialog.tsx` directly, then the re-export is deleted) and the re-export part of RC-02. The scores, the "
        "effort and the risk of this finding describe this part only. (2) Not a correction: `src/ui` has no feature "
        "folders. AD-02 chooses to leave that (its measured cost is small); it is the context in which the two edges "
        "appeared, and this finding does not ask to change it.")
    sub("AUD-010", "consequences", "The missing feature folders themselves have a small measured cost (AD-02) and are not proposed.",
        "The missing feature folders themselves have a small measured cost (AD-02); changing them is not part of this finding.")

    # ---- AUD-011 (correction 4, minor 8, unsupported claim 3)
    f = by["AUD-011"]
    f["confidenceBasis"] = (
        "Each channel's producer and consumer lines were read. Counted with `git grep` in review pass 3: 23 lines in 21 "
        "files of `src` test for `'Escape'`, and 16 lines register a `keydown` listener with `addEventListener`. How many "
        "distinct handlers that makes, and the order in which they run, was not established. What breaks is derived from "
        "the code; nothing was run, so every breakage statement is theoretical.")
    sub("AUD-011", "consequences", "23 Escape handlers depend on capture and registration order.",
        "the Escape handling (23 lines that test for the key, 16 `keydown` listeners) depends on capture and registration order.")
    f["recommendation"] = (
        "The same position as [architecture-target.md](architecture-target.md) section 5 and AD-11: the channels stay, as "
        "named contracts. Each has one producer and one consumer, no failing case was found in the documents read, and the "
        "code read gives no reason to replace them. (1) Write them down in `docs/architecture.md` (AD-19): the `fb:lens` "
        "window event, the `#sheet-slot` lookup, focus by label text, the `dialog[open]` test and the Escape order. (2) Add "
        "one contract test per channel that jsdom can see (AD-16): `openLens` with a mounted `useLensRequests` focuses the "
        "named control (the lens test of RC-04); a dialog opened while the sheet slot is shown renders inside it; a "
        "shortcut is ignored while a dialog is open. (3) One channel is replaced, as the target already says: the "
        "keep-sheet-closed module flag, which is read and cleared during render, becomes an argument of the action that "
        "makes the selection, inside RC-03 (AUD-027) and not before it. Replacing the window event, the slot id or the "
        "label lookup with store fields, refs or keys is not recommended: it would add a mechanism without removing a "
        "measured problem. Do not build a general event bus.")
    f["alternatives"] = (
        "(a) Do nothing: the cost is that six silent contracts stay silent; each has broken nothing that is recorded in the "
        "repository documents read. (b) Replace the channels: store fields for the lens request and the flag (the store "
        "already has a request counter, `sheetAsk`, read at `src/ui/shell/EditorWork.tsx:320`), a ref or context for the "
        "sheet slot, a stable key for focus targets. This was the recommendation before review pass 3; it is typed and "
        "testable, but it changes three working mechanisms for no measured defect, and the target keeps them. (c) A central "
        "command or event bus for the editor: a new abstraction for a handful of requests; section 20 of "
        "[requirements.md](requirements.md) (\"Prefer simplification over new abstraction\") speaks against it.")
    f["effort"] = "S"
    f["migrationRisk"] = "low"
    f["expectedBenefit"] = "The contracts between editor parts are written down and a broken one fails a test; a render no longer has a side effect on module state once the flag is an argument."
    f["testing"] = (
        "The contract tests are the correction; each is written against the unchanged code. Layout-bound parts (the class "
        "queries `.output` and `.selected`) cannot be pinned in jsdom: only the on-request browser scripts see them, and no "
        "CI job runs those (ADR-015; see Retired ids). The flag change is covered by the hook test of RC-03.")
    f["dependsOn"] = []
    f["scores"] = (4, 1, 6, 2, 0, 0)
    f["scoreReasoning"] = (
        "Documentation and protection: the contracts become written and tested, which is mostly a testability and "
        "maintainability gain. Only one channel is removed, so coupling and complexity barely move. Re-scored in review "
        "pass 3 when the recommendation changed from replacing the channels to documenting them.")
    f["ad"] = ["AD-11", "AD-19", "AD-16"]

    # ---- AUD-014 (correction 9)
    f = by["AUD-014"]
    f["title"] = "The \"errors block export\" rule is written out at five blocking gates and one warning in the UI while the core predicate has no production caller; the document files are not gated"
    f["confidenceBasis"] = (
        "Every site was read, and the list was made with `git grep -n \"severity === 'error'\" -- src packages` in review "
        "pass 3; the absence of a production caller of `hasErrors` was confirmed with `git grep`.")
    ev_note("AUD-014", "src/ui/Output.tsx", 138, "blocking gate 1, on the merged view: `disabled={blocked}` at lines 166, 188 and 198")
    ev_note("AUD-014", "src/ui/Shopping.tsx", 197, "blocking gate 2, on the merged view (lines 257 and 278)")
    ev_note("AUD-014", "src/ui/Assembly.tsx", 188, "blocking gate 3, on the main view (line 273)")
    ev_note("AUD-014", "src/ui/useNesting.ts", 24, "blocking gate 4, on the merged view: no layout run starts (line 27)")
    ev_note("AUD-014", "src/ui/shell/MoreMenu.tsx", 59, "blocking gate 5, on the piece model")
    ev_note("AUD-014", "src/ui/ShareDialogs.tsx", 282, "the one warning: the same test shows a note about a shared design and blocks nothing")
    ev_note("AUD-014", "src/ui/ReviewPack.tsx", 80, "a counter, not a gate: the number of errors for a note (line 136)")
    f["evidence"] += [
        ("src/ui/Output.tsx", 39, None, "counter: errors and warnings of the results header"),
        ("src/ui/CatalogPage.tsx", 82, None, "counter: errors of a catalog variant's built model"),
        ("src/ui/Inspector.tsx", 404, None, "counter: errors and warnings of the open piece"),
        ("src/ui/ShareDialogs.tsx", 285, None, "counter: the number inside the warning"),
        ("src/ui/shell/checkCounts.ts", 15, "useCheckCounts", "counter: the shell's error count, as a stable selector"),
    ]
    sub("AUD-014", "consequences", "Verified by reading: a new output surface",
        "Two words are used with one meaning each. A **gate** is a yes-or-no test, \"is there any diagnostic of severity "
        "error\", whose result disables an output or shows a warning: six sites, of which five block (cut list and prints, "
        "shopping list, assembly sheet, sheet layout, the piece's SVG and Fusion files) and one only warns (the shared "
        "design dialog). A **counter** is a number of errors shown to the user: six sites, none of which blocks anything. "
        "Verified by reading: a new output surface")
    sub("AUD-014", "recommendation",
        "called by the five gates and the two counters;",
        "called by the six gate sites (the five blocking gates and the warning). The six counters are left as they are: a "
        "count is not this predicate and blocks nothing. Add")
    sub("AUD-014", "alternatives", "than five one-line gates need", "than six one-line tests need")

    # ---- AUD-015 (correction 5): the duplicated sequence only; the double write is AUD-034
    f = by["AUD-015"]
    f["title"] = "\"Save a new document, then open it\" is written out at twelve UI sites: nine for a project, three for a piece"
    f["confidenceBasis"] = (
        "All twelve sites were read at the baseline in review pass 3, the two piece sites that the first version took from "
        "the workflow catalogue included, and the list was made with `git grep -n \"saveProject(\\|saveDesign(\" -- src`. "
        "The statement is about the code as written, so it follows from reading alone.")
    f["evidence"] = [
        ("src/ui/shell/ProjectsPage.tsx", 122, None, "project site 1: new project (made at line 119), saved, opened at line 127, own error text"),
        ("src/ui/shell/ProjectsPage.tsx", 167, None, "project site 2: a fresh project after deleting the open one (line 165), opened at line 172"),
        ("src/ui/Dialogs.tsx", 106, None, "project site 3: new project (line 104) with a `saving` latch, opened at line 113"),
        ("src/ui/Dialogs.tsx", 237, None, "project site 4: project from a template, kept for a retry (line 236), opened at line 240"),
        ("src/ui/ProjectTemplates.tsx", 404, None, "project site 5: project from a template, opened through `useDesign.getState()` at line 406"),
        ("src/ui/WallFill.tsx", 199, None, "project site 6: wall fill, opened at line 200"),
        ("src/ui/RoomFill.tsx", 393, None, "project site 7: room fill, opened at line 394"),
        ("src/ui/History.tsx", 312, None, "project site 8: a version restored as a new project (copy made at line 305), opened at line 313"),
        ("src/ui/shell/importFile.ts", 101, "importDocument", "project site 9: an imported project with a new id, opened at line 102"),
        ("src/ui/shell/importFile.ts", 105, "importDocument", "piece site 1: an imported piece with a new id, then `load(copy)` at line 106"),
        ("src/ui/ShareDialogs.tsx", 216, None, "piece site 2: a shared design saved as a copy, then `load(copy)` at line 217"),
        ("src/ui/wizardParts.tsx", 751, None, "piece site 3: the wizard's result, then `load` at line 753 (or `addPiece` into the open project at line 752)"),
        ("src/ui/Variables.tsx", 499, None, "not a site: a project copy is saved and not opened (the user is asked about the set at line 511)"),
        ("src/ui/shell/importFile.ts", 117, "importDocument", "one `catch` reports any failure after validation as a storage failure"),
    ]
    f["rootCause"] = (
        "There is no workflow function for \"make a new document current\": the store has `openProject` and `load`, the "
        "facade has `saveProject` and `saveDesign`, and each UI entry point composes them itself with its own latch, error "
        "text and ordering.")
    f["affectedFunctionality"] = "New project (two entry points), project from a template (two), wall fill, room fill, deleting the open project, restoring a version as a new project, file import, opening a shared design, the wizard's result."
    f["consequences"] = (
        "Verified by reading: the rule \"saved before it opens; a failed save opens nothing\" (ADR-193, ADR-248, per the "
        "comment at `src/ui/shell/ProjectsPage.tsx:120`) is re-implemented per site, with different guards against a double "
        "tap and different error handling. The sites that were not in batch S3-A's count of five (wall fill, room fill, "
        "version restore, import and the three piece sites) carry the same rule. Theoretical: a new entry point that opens "
        "before saving would let autosave race the first save. The second write of a new piece is a different cause and is "
        "AUD-034.")
    f["recommendation"] = (
        "AD-06 choice B, RC-09 (verdict reduces), with the scope of this finding: one workflow function per document kind in "
        "`src/store`, in one module beside the facade. `createAndOpenProject(make)` (proposed) serves the nine project "
        "sites; `saveAndLoadDesign(design)` (proposed; its home is the same module, RC-09 and AD-06) serves the three piece "
        "sites. Each returns a result that the caller turns into its own message. What differs per site stays in the "
        "caller: asking for a name, the in-flight latch, the project kept for a retry, and the wizard's branch that adds "
        "the piece to the open project. `src/ui/Variables.tsx:499` is out of scope: it saves and does not open. No ADR is "
        "needed.")
    f["alternatives"] = (
        "(a) Do nothing: the cost is twelve copies of a data-safety ordering. (b) Only the five sites of the first RC-09 "
        "(the two in `ProjectsPage`, the two in `Dialogs`, `ProjectTemplates`): smaller, and it leaves seven copies of the "
        "same rule, which is why the scope was widened. (c) A command layer between UI and store for every workflow: AD-06 "
        "rejects a new layer; the place (`src/store`) already holds two modules of this kind.")
    f["effort"] = "M"
    f["expectedBenefit"] = "One implementation of the save-before-open rule per document kind, unit-testable with a failing save."
    f["scores"] = (6, 5, 6, 5, 5, 0)
    f["scoreReasoning"] = (
        "Removes real duplication on a data-safety ordering: solid gains on five dimensions and no performance effect (the "
        "saved write moved to AUD-034). Effort is M, not S: nine UI files change, one site at a time.")

    sub("AUD-016", "testing", "the on-request browser scripts (AUD-022).", "the on-request browser scripts, which no CI job runs (ADR-015; see Retired ids).")

    # ---- AUD-017, AUD-031 (correction 11)
    sub("AUD-017", "recommendation", "No RC covers this (RC-28 is do-nothing for `src/persist/db.ts`); it sits beside AD-15.",
        "No RC covers this (RC-28 is do-nothing for `src/persist/db.ts`). The test below is a structure test and belongs to AD-16; AD-15 (no change to how the UI reaches persistence) does not cover it.")
    by["AUD-017"]["ad"] = ["AD-16"]
    sub("AUD-031", "recommendation", "Beside RC-28 (do-nothing for `src/persist/db.ts`) and AD-15: one test",
        "Beside RC-28 (do-nothing for `src/persist/db.ts`), under AD-16 (it is a structure test; AD-15 does not cover it): one test")
    by["AUD-031"]["ad"] = ["AD-16"]
    sub("AUD-031", "consequences", "The rule is one of the repository's hard rules about saved data.",
        "The rule is one of the repository's hard rules about saved data. **Severity.** Medium by the tie-break of the "
        "severity table: upgrades are exercised in CI by per-version tests (`tests/backup.test.ts:365`, "
        "`tests/band-list.test.ts:222`), and no other correction in this register waits for this pin.")

    # ---- AUD-018 (correction 3)
    f = by["AUD-018"]
    f["recommendation"] = (
        "Part of AD-11, with the place stated once for both documents: one boundary component of the same shape as "
        "`ViewerBoundary`, used inside `App` in two places, around the page area (the Projects page at "
        "`src/ui/App.tsx:135` and the `Suspense` of the lazy pages at `src/ui/App.tsx:137`) and around the editor "
        "(`src/ui/App.tsx:157`). Both sit below the top bar (`src/ui/App.tsx:126`), so the bar stays mounted, and with it "
        "the component that saves (AUD-002). It shows a short message with a reload control; its text goes through `t()` "
        "with its Russian entry. The dialogs are not wrapped in this step. Also in scope, as a second small change: a catch "
        "on `start()` (`src/main.tsx:43`) that writes a plain message into the root, because no React boundary exists "
        "before the first render. AD-11 places the boundary before the editor file moves, since a move is when a render "
        "error is most likely to be introduced.")
    f["evidence"] += [
        ("src/ui/App.tsx", 126, None, "the top bar, which holds the save badge, is rendered above the pages"),
        ("src/ui/App.tsx", 157, None, "the always-mounted editor, with no boundary"),
    ]
    sub("AUD-018", "consequences", "Autosave lives inside the tree (AUD-002), so it stops with it.",
        "Autosave lives inside the tree (AUD-002), so it stops with it; a boundary below the bar would keep it mounted (theoretical).")
    f["ad"] = ["AD-11"]

    # ---- AUD-020 (unsupported claim 2, severity tie-break)
    f = by["AUD-020"]
    f["title"] = "The code that saves and reopens the user's work, and three large editor files (`EditorWork.tsx`, `Project.tsx`, `ViewerScene.tsx`), are not pinned by any test that names them"
    f["consequences"] = (
        "Found by search, not by mutation: no test pins by name the reopen-then-autosave order, the 400 ms debounce, the "
        "pointer writes or the failed-reopen behaviour. That is weaker than \"no test would fail\". App-level tests "
        "exercise autosave end to end: one waits for the autosaved row (`tests/find-it/accounts.test.tsx:44`), one waits "
        "past the delay and checks that a deleted project is not written back "
        "(`tests/find-it/projects-delete-open.test.tsx:41`), one waits for the autosaved project to be listed "
        "(`tests/find-it/catch-up-editor.test.tsx:73`), and one reads the saved names back "
        "(`tests/find-it/library-saves.test.tsx:1`). Some changes to these behaviours would therefore fail a test; which "
        "ones was not established, because nobody ran a mutation. For the failed-reopen path no test was found at all. "
        "Every correction in this register that moves code out of these files (AUD-001, AUD-002, AUD-027) has no proof of "
        "equivalence until characterization tests exist; this is the reason AD-16 puts the tests first. **Severity.** High "
        "by the second clause of the rule and its tie-break: the failure paths of saving and the start-up gate are "
        "exercised by no CI test found, and three other corrections wait for these tests.")
    f["evidence"] += [
        ("tests/find-it/accounts.test.tsx", 44, None, "an app-level test that waits for the autosaved row"),
        ("tests/find-it/projects-delete-open.test.tsx", 41, None, "an app-level test that waits past the autosave delay"),
        ("tests/find-it/catch-up-editor.test.tsx", 73, None, "an app-level test that waits for the autosaved project"),
    ]
    sub("AUD-020", "recommendation", "the seven cases of RC-10", "the eight cases of RC-10")
    sub("AUD-020", "alternatives", "they do not run in CI (AUD-022).", "they do not run in CI (ADR-015; see Retired ids).")

    # ---- AUD-021 (correction 7)
    f = by["AUD-021"]
    f["title"] = "The jsdom acceptance helper tests the non-default variant of the phone editor (at phone width), of the wizard and of the catalog page, and stubs the 3D view"
    f["severity"] = "medium"
    f["confidenceBasis"] = (
        "The helper, the browser harness, the three flag modules and `useCanvas` were read. Counted with `git grep` in "
        "review pass 3: the three flag keys are set in two files under `tests/`, the helper and one test file.")
    f["evidence"] += [
        ("src/ui/CanvasEditor.tsx", 382, "useCanvas", "the canvas editor runs only when the flag is on and the screen is a phone (line 384): the helper's `off` changes nothing at 1280 px"),
        ("tests/find-it/wizard-rework.test.tsx", 26, None, "the only test file that sets a flag to `on` (the one-form wizard)"),
        ("tests/canvas-editor.test.ts", 1, None, "the canvas editor's own logic tests, outside find-it"),
        ("tests/catalog-finder.test.ts", 1, None, "the catalog finder's own logic tests, outside find-it"),
    ]
    f["consequences"] = (
        "Verified by reading. The claim is narrower than \"CI tests non-default UI\": at 1280 px the canvas-editor flag has "
        "no effect, so the desktop half of the find-it runs tests the default editor. What is on the non-default side is "
        "the phone editor at 390 px, and the wizard and the catalog page at both widths, except in the one test file that "
        "turns the one-form wizard on. The default sides are not untested: the wizard has that find-it file, and the canvas "
        "editor and the catalog finder have logic tests; their rendered behaviour at phone width is covered only by the "
        "on-request browser scripts, which no CI job runs (ADR-015; see Retired ids). Theoretical: a regression in the "
        "rendered default phone editor or catalog finder passes CI. **Severity.** Medium by the tie-break of the severity "
        "table: CI exercises part of each default, the helper's choice is deliberate and commented, and no other correction "
        "waits for this one (it waits for AUD-025).")
    sub("AUD-021", "alternatives", "keeps describing UI most users do not see",
        "keeps describing, for the phone editor, the wizard and the catalog, the side users reach only through a switch")
    f["scores"] = (5, 2, 7, 2, 1, 0)
    f["scoreReasoning"] = "A testability gain for little structural change, scored lower in review pass 3 because the gap is narrower than first stated; the small bloat score is the override code that goes."

    # ---- AUD-027 (correction 12: dependsOn inside a shared RC)
    by["AUD-027"]["dependsOn"] = ["AUD-020", "AUD-025", "AUD-011"]

    # ---- AUD-029 (correction 12, minor 4)
    f = by["AUD-029"]
    f["effort"] = "M"
    f["scores"] = (4, 4, 5, 4, 3, 0)
    f["scoreReasoning"] = (
        "Moderate gains from removing two fields, two effects and a cross-store read; small in scope. Re-graded in review "
        "pass 3: effort M, because the store-level tests come first (the register's own table), and lower scores, because "
        "no wrong behaviour was found and no speed gain was shown.")

    # ---- Retire AUD-022 (minor 9)
    F[:] = [x for x in F if x["id"] != "AUD-022"]

    # ---- New findings
    F.append(dict(
        id="AUD-034",
        title="A created or imported piece is written to the library twice: once by its caller and once by autosave",
        severity="low", confidence="medium",
        confidenceBasis="The three callers, `load` and the autosave effect were read in review pass 3. That a second write follows is derived from the code and was not run (theoretical). Split from AUD-015 in review pass 3, so that each finding has one cause.",
        evidence=[
            ("src/ui/shell/importFile.ts", 106, "importDocument", "`load(copy)` right after `saveDesign(copy)` (line 105), without `fromStorage`"),
            ("src/ui/ShareDialogs.tsx", 217, None, "the same after `saveDesign(copy)` at line 216"),
            ("src/ui/wizardParts.tsx", 753, None, "the same after `saveDesign(res.design)` at line 751"),
            (DS, 504, "load", "`pristine` becomes true only when the caller passes `fromStorage`; `dirtyAt` is set to 0 (line 503)"),
            (SS, 72, "SaveStatus", "autosave skips only a pristine piece"),
            (SS, 80, "SaveStatus", "with `dirtyAt` 0 the delay is 0 ms, so the piece is saved again at once"),
            (SS, 65, "SaveStatus", "the comment names the case this path exists for: a freshly opened template, which no caller has saved"),
        ],
        rootCause="`load` has one flag for \"this document is already in storage\", named after one caller (`fromStorage`). The three callers that have just saved the piece themselves do not pass it, so the store treats the piece as unsaved.",
        affectedFunctionality="Importing a piece file, opening a shared design as a copy, finishing the New-piece wizard outside a project.",
        consequences="By reading, not run (theoretical): one extra IndexedDB write of the same piece and one extra saved-change notification per created or imported piece. No wrong data was found: both writes hold the same piece. The cost was not measured.",
        recommendation="Inside `saveAndLoadDesign(design)` (proposed, RC-09 and AD-06; see AUD-015): after its own successful save, load the piece with `{ fromStorage: true }`. `load` keeps its default, because a freshly opened template relies on the autosave write. A piece from an older file is then upgraded in storage only when it is next edited, as a reopened piece is today (`src/ui/shell/SaveStatus.tsx:71`).",
        alternatives="(a) Do nothing: the cost is one redundant write per new piece. (b) Pass `{ fromStorage: true }` at the three sites without the workflow function: removes the write and keeps the three copies of AUD-015; it needs nothing else first. (c) Make `load` detect an already saved piece itself: it would have to read storage inside a synchronous store action.",
        effort="S", migrationRisk="low",
        expectedBenefit="One write instead of two for a new or imported piece.",
        testing="In the unit test of `saveAndLoadDesign`: after a succeeding save the piece is opened once and saved once (the autosave timer is advanced and no second write happens).",
        dependsOn=["AUD-015"], rc=["RC-09"], ad=["AD-06"], scores=(2, 1, 2, 1, 1, 1),
        scoreReasoning="A contained redundancy: small gains everywhere; the performance point is one saved write and is a theoretical ceiling."))
    F.append(dict(
        id="AUD-035",
        title="`newId` lives in the 1662-line `src/core/design.ts`: 18 production files import that file for the id helper alone",
        severity="low", confidence="medium",
        confidenceBasis="Counted in review pass 3 from the imported names on the edges of `data/dependency-graph.json` (stage 1 data, not re-derived from source): 75 production files import `src/core/design.ts`, 43 of them import `newId`, 18 import nothing else. The file's numbers are from `data/metrics.json`. `newId` and the catalog import were read.",
        evidence=[
            ("src/core/design.ts", 28, "newId", "an 8-character id from the platform random source; it uses nothing else of the file"),
            ("src/core/design.ts", 21, None, "the file imports the catalog's room list, so every importer reaches `src/core/catalog/types.ts` through it"),
            ("src/core/design.ts", 1185, "validateDesign", "the file's largest function (cyclomatic 156, stage 1), unrelated to ids"),
            ("tests/core-boundary.test.ts", 325, None, "the transitive model rule lists `src/core/design.ts` and the catalog types file as allowances"),
        ],
        rootCause="The id helper was written in the first document file and stayed there while the file grew to hold defaults, templates, tree operations and validation.",
        affectedFunctionality="No behaviour. Affects what 18 files depend on in the import graph, and the fan-in of a hotspot (churn 52, stage 1).",
        consequences=f"Measured: fan-in 75, the second highest in `src/core` after the types barrel. The 18 id-only importers depend, in the graph and for a reader, on a file that changes for four unrelated reasons, and through it on catalog module state. This is a fan-in matter, not a cycle: `src/core/design.ts` is in no import cycle ({SCC}, first line). The file's 219 transitive production dependents (value edges) do not change with the correction; what the 18 files pull in does. No run-time or bundle effect was measured.",
        recommendation="RC-15 step 1, under the leaf-module part of AD-03: `newId` in a leaf file with no imports, re-exported from `src/core/design.ts` so that no other import has to change; the 18 files import the leaf. It is independent of the cycle work of AUD-008 and of RC-15 step 2 (AUD-028).",
        alternatives="(a) Do nothing: the cost is a hub whose fan-in overstates how many files need the document code. (b) Move it and update all 43 importers: more churn for the same graph result. (c) Split the whole file by concern: that is RC-15 step 2 and AUD-028, which needs goldens first.",
        effort="S", migrationRisk="low",
        expectedBenefit="18 files stop depending on the document file; its fan-in falls to 57 if all 18 switch (75 less 18; theoretical until a graph is regenerated).",
        testing="None new: an import-path change is proved by `pnpm typecheck` and `pnpm lint`; the allowance at `tests/core-boundary.test.ts:325` is reviewed in the same change.",
        dependsOn=[], rc=["RC-15"], ad=["AD-03"], scores=(3, 2, 1, 4, 0, 0),
        scoreReasoning="A small, mechanical coupling reduction on a hub; little effect elsewhere."))
    F.sort(key=lambda x: x["id"])
