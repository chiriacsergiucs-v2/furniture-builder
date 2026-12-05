# Review pass 3 corrections to the candidates (applied on top of cands_a/cands_b by gen.py).
SCC = "`python3 -I tools/architecture-audit/closure.py --scc`"


def apply(C):
    by = {c["id"]: c for c in C}

    def sub(i, field, old, new):
        assert old in by[i][field], (i, field, old)
        by[i][field] = by[i][field].replace(old, new)

    # RC-06: unmeasured cost claim
    sub("RC-06", "doNothing", "the change is too cheap to defer.",
        "the change is judged small (S; its cost was not measured), so nothing was found that argues for deferring it.")

    # RC-08: one definition, one count
    c = by["RC-08"]
    c["title"] = "The export error test written at six UI sites: five blocking gates and one warning"
    c["files"] = ["src/core/build.ts", "src/ui/Output.tsx", "src/ui/Shopping.tsx", "src/ui/Assembly.tsx", "src/ui/shell/MoreMenu.tsx",
                  "src/ui/useNesting.ts", "src/ui/ShareDialogs.tsx", "src/ui/ReviewPack.tsx", "src/ui/shell/checkCounts.ts"]
    c["cur"] = (
        "Verified by reading; the list was made with `git grep -n \"severity === 'error'\" -- src packages` in review pass 3. "
        "Two things are told apart. A **gate** is the yes-or-no test \"any diagnostic of severity error\", used to disable an "
        "output or to show a warning. It is spelled out at six sites in six files. Five block: `src/ui/Output.tsx:138`, "
        "`src/ui/Shopping.tsx:197`, `src/ui/Assembly.tsx:188`, `src/ui/shell/MoreMenu.tsx:59` and `src/ui/useNesting.ts:24`. "
        "One only warns and blocks nothing: `src/ui/ShareDialogs.tsx:282`. A **counter** is a number of errors shown to the "
        "user; it blocks nothing. There are six: `src/ui/Output.tsx:39`, `src/ui/ReviewPack.tsx:80`, "
        "`src/ui/CatalogPage.tsx:82`, `src/ui/Inspector.tsx:404`, `src/ui/ShareDialogs.tsx:285` and the shell's "
        "`src/ui/shell/checkCounts.ts:15`. The core helper for the gate (`src/core/build.ts:276`) has no caller in `src` or "
        "`packages` (grep for `hasErrors(`: no result). Five of the six gate sites read the shared view; the one in the More "
        "menu reads the piece model, because it gates the piece-only SVG and Fusion exports.")
    c["prop"] = (
        "One predicate, `hasErrors`, widened to take anything with `diagnostics`, used by the six gate sites (five blocking, "
        "one warning); the blocked reason text (repeated at `src/ui/Shopping.tsx:199` and `src/ui/shell/MoreMenu.tsx:60`) "
        "beside it. The six counters are out of scope: a count is not this predicate.")
    c["mustMove"] = "nothing moves; six expressions become six calls."
    c["mustRemain"] = ("Which diagnostics each site passes (view or piece model): the More menu case is deliberate and must not be "
                       "unified by accident. The six counters, as they are.")
    c["acceptance"] = ("The table passes before and after; a grep for the spelled-out `some(...)` expression in `src/ui` finds none of "
                       "the six gate sites (the counters, which use `filter` or `reduce`, remain).")
    sub("RC-08", "risks", "when a seventh export is added", "when another export is added")
    c["reason"] = ("Six copies of one yes-or-no rule become one, and a helper that is exported only for tests gets a production caller. "
                   "No new abstraction is added; the helper exists.")
    sub("RC-08", "doNothing", "six one-line copies", "six one-line copies")

    # RC-09: the scope of AUD-015
    c = by["RC-09"]
    c["title"] = "\"Save a new document, then open it\" written at twelve UI sites"
    c["files"] = ["src/ui/shell/ProjectsPage.tsx", "src/ui/Dialogs.tsx", "src/ui/ProjectTemplates.tsx", "src/ui/WallFill.tsx",
                  "src/ui/RoomFill.tsx", "src/ui/History.tsx", "src/ui/shell/importFile.ts", "src/ui/ShareDialogs.tsx",
                  "src/ui/wizardParts.tsx", "src/store/libraryStore.ts", "src/store/designStore.ts"]
    c["symbols"] = ["newProject", "projectFromTemplate", "saveProject", "openProject", "saveDesign", "load", "importDocument"]
    c["cur"] = (
        "Verified by reading every site in review pass 3; the list was made with `git grep -n \"saveProject(\\|saveDesign(\" -- "
        "src`. The sequence \"save a new document, and open it only if the save worked\" (ADR-193, ADR-248 in the comments) is "
        "written out at twelve sites. Nine are for a project: `src/ui/shell/ProjectsPage.tsx:122`, "
        "`src/ui/shell/ProjectsPage.tsx:167`, `src/ui/Dialogs.tsx:106`, `src/ui/Dialogs.tsx:237`, "
        "`src/ui/ProjectTemplates.tsx:404`, `src/ui/WallFill.tsx:199`, `src/ui/RoomFill.tsx:393`, `src/ui/History.tsx:312` "
        "and `src/ui/shell/importFile.ts:101`. Three are for a piece: `src/ui/shell/importFile.ts:105`, "
        "`src/ui/ShareDialogs.tsx:216` and `src/ui/wizardParts.tsx:751`. Not a site: `src/ui/Variables.tsx:499` saves a "
        "project copy and does not open it. The first version of this candidate counted five (the two in `ProjectsPage`, the "
        "two in `Dialogs`, `ProjectTemplates`); the other seven carry the same rule. Callers also carry their own guard "
        "against a second tap (`src/ui/Dialogs.tsx:102`, `src/ui/Dialogs.tsx:235`, `src/ui/ProjectTemplates.tsx:403`).")
    c["prop"] = (
        "One workflow module in `src/store` (the directory already holds workflows: `src/store/saveToCatalog.ts`, "
        "`src/store/versions.ts`) with one function per document kind: proposed `createAndOpenProject(make)` for the nine "
        "project sites and proposed `saveAndLoadDesign(design)` for the three piece sites. Each saves, opens on success and "
        "returns a result the caller shows. The piece function loads with `fromStorage` after its own save, which removes "
        "the second write of a new piece (AUD-034).")
    c["mustRemain"] = (
        "Asking for a name (`src/ui/shell/ProjectsPage.tsx:115`), closing a dialog, the in-flight guard of each dialog, which "
        "also keeps the made project for a retry (`src/ui/Dialogs.tsx:234`), the wizard's branch that adds the piece to the "
        "open project instead of loading it (`src/ui/wizardParts.tsx:752`), and the import's handling of pictures and models "
        "before the save (`src/ui/shell/importFile.ts:94`): these differ per caller.")
    c["iface"] = (
        "`createAndOpenProject(make: () => Project): Promise<{ ok: true } | { ok: false }>` and "
        "`saveAndLoadDesign(design: Design): Promise<{ ok: true } | { ok: false }>` (both proposed); the failure texts stay "
        "`t()` keys used by the callers.")
    c["side"] = "The IndexedDB write and the store `openProject` or `load` call move from nine UI files into one module."
    c["testsMissing"] = ("A unit test of each function with a failing save (nothing opens, the result says so) and with a succeeding "
                         "save (opened once, saved once, no second write by autosave for a piece). Not found in the repo for any of "
                         "the twelve copies as a unit.")
    c["acceptance"] = ("Each of the twelve entry points still shows the same message on a failed save and opens nothing; one tap makes "
                       "one document (the existing guards stay).")
    c["risks"] = (
        "The copies are not identical: one replaces the open item before a delete (`src/ui/shell/ProjectsPage.tsx:161`), two "
        "reuse a project made by an earlier failed attempt, the import has one `catch` for every failure after validation "
        "(`src/ui/shell/importFile.ts:117`), and the wizard either loads the piece or adds it to the open project. A function "
        "that hides those differences would be wrong; each must cover only the common steps.")
    c["complexity"] = "S to M (judgement): the functions are small; nine UI files change, one site at a time."
    c["deploy"] = "yes; each site can switch in its own change."
    c["reason"] = ("A persistence rule that protects user data (never open what was not saved) gets one implementation per document "
                   "kind and a unit test, and nine UI files stop calling storage and the store in sequence.")
    c["doNothing"] = "Weighed. The copies work; the cost is that the rule has to be remembered a thirteenth time."

    # RC-10: the subscriber and the preview
    c = by["RC-10"]
    c["files"] = c["files"] + ["src/store/assistantRun.ts"]
    c["prop"] = (
        "A store-level module (proposed `src/store/autosave.ts`) that subscribes to `useDesign`, owns the start-up reopen, the "
        "timers and a small `saveState` value; `SaveStatus` only reads that value. How the subscriber decides that a "
        "notification is a change to save is an **open design problem** (see fact 11): it is not solved by comparing "
        "`dirtyAt`. A flush on `pagehide` becomes possible once the timers are not tied to a component.")
    sub("RC-10", "testsMissing", "(7) the last-project pointer during a template edit (ST-07 in [modules/store.md](modules/store.md)).",
        "(7) the last-project pointer during a template edit (ST-07 in [modules/store.md](modules/store.md)); (8) the "
        "assistant preview: after `previewPlan` on an open piece and on an open project, with the timers run out, no row "
        "was written and no pointer changed, whether the document had unsaved edits before the preview or not (in the "
        "first case exactly the pre-preview document is written, once).")
    sub("RC-10", "acceptance", "The seven cases", "The eight cases")
    c["risks"] = (
        "This is the data-safety path: a mistake loses work. The start-up gate is an implicit contract "
        "(`src/ui/shell/SaveStatus.tsx:37`). **Open design problem (verified by reading; behaviour not run, theoretical).** "
        "The assistant preview runs its plan on the live store and then restores the whole state "
        "(`src/store/assistantRun.ts:63`, `src/store/assistantRun.ts:80`). Each previewed call goes through `commit`, which "
        "sets a new `dirtyAt` and `pristine: false` (`src/store/designStore.ts:187`, `src/store/designStore.ts:188`). A store "
        "subscriber is called for every `set`, so it sees these intermediate states; comparing `dirtyAt` detects them, it does "
        "not skip them. Today the autosave is a React effect keyed on `design` and `dirtyAt` "
        "(`src/ui/shell/SaveStatus.tsx:83`) that reads `pristine` when it runs (`src/ui/shell/SaveStatus.tsx:72`) and captures "
        "the `design` of that render (`src/ui/shell/SaveStatus.tsx:76`); the preview is synchronous, so the effect is expected "
        "to see only the restored state (not run). A subscriber that schedules a write when it is notified, with the document "
        "of that notification, would save the previewed document 400 ms later although \"the preview leaves no trace\". "
        "Guards that would work, by reading only: (a) the subscriber only starts or restarts a timer, and the decision is "
        "made when the timer fires, against the store as it is then: write only if the document object differs from the one "
        "last written or loaded, and never from a captured intermediate state; (b) the preview sets a module mark for its "
        "duration and the autosave module ignores notifications while it is set, which adds a contract between two store "
        "modules. Neither was built or run; case 8 of fact 10 decides between them. Adding a `pagehide` flush is a behaviour "
        "change and a separate step.")
    c["reason"] = (
        "It removes a component-lifetime dependency (no bar, no saving), a UI → store direct write and a UI → persistence "
        "orchestration, and it makes the most important side effect of the app testable without rendering. What is added: "
        "one module with a store subscriber and the two timers it takes over from the component, and with them the open "
        "question of fact 11.")

    # RC-15: the id leaf is a fan-in matter
    sub("RC-15", "reason", "Step 1 removes a real dependency:",
        "Step 1 is about fan-in, not cycles (the file is in no import cycle; AUD-035). It removes a real dependency:")

    # RC-21, RC-22, RC-23: simulated results and the criterion
    c = by["RC-21"]
    sub("RC-21", "risks", "moving one function may leave a three-file cycle. Not tried.",
        f"moving one function leaves a three-file cycle. Simulated in review pass 3 ({SCC}, last block): without the edge "
        "from `projectMove.ts` to `connections.ts`, the value cycle of five becomes one of three (`arrange`, `groupMove`, "
        "`selection`); the guard's 16-file group does not change, because the type edges still join it. No code was changed "
        "(theoretical).")
    c["reason"] = (
        "The change would reduce: the simulation shows the five-file value cycle becoming a three-file one. It is still not "
        "recommended, and `do-nothing` is the recommendation, not a claim that nothing would get smaller. A cycle cut is "
        "recommended here only when three things hold: (1) its effect on the graph was computed; (2) it moves declarations or "
        "stateless helpers only, at cost S; (3) it serves a rule or a precondition that is written down. RC-23 and RC-22 "
        "meet all three (see there). RC-21 meets the first only: the cut moves the function that removes a piece (cost M), "
        "its second cut point was not tried, and no rule asks for it: the group is hidden behind the barrel, no consumer "
        "needs one member without the others (21 production files import `projectMove.ts`, all inside features that move "
        "pieces), and AD-04 notes that an internal cycle would not block a package cut.")
    c = by["RC-22"]
    c["prop"] = (
        "`materialKey` beside the material helpers; `requestName` beside the run request type; the three output functions "
        "(with their helper `piecesOf`, `src/core/projectProfiles.ts:492`) in a project output file above the builder. "
        f"Effect, computed with {SCC} (edges changed, no code changed; theoretical): by value edges the five-file cycle "
        "becomes a three-file cycle of runs, worktops and profiles, with or without RC-23. Under the guard's rule, which "
        "also counts type edges, the result depends on RC-23: after RC-23 the groups are 5, 3 and 3 and both the builder and "
        "`variables.ts` are in none; without RC-23 the groups are 12 and 3, the builder is out and `variables.ts` stays in "
        "the group of 12 through its type edges with the document file.")
    sub("RC-22", "acceptance", "The cycle guard is edited to the smaller group and passes;",
        "After RC-23: the cycle guard is edited to the groups of 5, 3 and 3 and passes;")
    c["risks"] = (
        "The effect was computed from the edge list, not by running the guard on changed code (theoretical). The simulation "
        "assumes that the whole import of the builder leaves the profiles file; that holds if `piecesOf` moves with the "
        "output functions, since every use of that import is at or after `src/core/projectProfiles.ts:354` (read in review "
        "pass 3). `src/core/projectModel.ts` and `src/core/projectRuns.ts` have churn 1 because they were split out "
        "recently: the cluster is still settling.")
    c["deploy"] = ("no: after RC-23. Alone it changes the value cycle as described, but the guard's allowed group would have to "
                   "be rewritten as groups of 12 and 3, with `variables.ts` still inside; with RC-23 first, each change shrinks the "
                   "group cleanly.")
    c["reason"] = (
        "It meets the three conditions for a recommended cycle cut (stated under RC-21): the effect was computed; it moves "
        "two stateless helpers and three output functions, cost S to M; and it serves written rules: a general helper "
        "should not sit in a specific file, and \"output is a projection of the model\" (ADR-004) becomes the import "
        "direction. Edges are removed without a parameter or a callback taking their place. The remaining three-file cycle "
        "is mutual recursion and is left alone. This is a structural gain only; no consumer observes it at run time.")
    c = by["RC-23"]
    sub("RC-23", "acceptance", "a regenerated graph shows the document file outside the type-inclusive component (16 → at most 15 files; theoretical until run).",
        f"a regenerated graph shows the 16-file group gone and three groups of 5, 5 and 3 files in its place, the document "
        f"file, `compat.ts` and `sizeLock.ts` in none (computed with {SCC}; theoretical until the guard runs on changed code). "
        "The guard's allow-list is edited to those three groups in the same change.")
    c["reason"] = (
        "It meets the three conditions for a recommended cycle cut (stated under RC-21): the effect was computed (the 16-file "
        "group falls apart into the three value cycles, 13 files); it moves one interface and one import specifier, cost S; "
        "and it serves written rules: the guard already demands that document types are in no cycle for the other type files "
        "(`tests/core-boundary.test.ts:411`), and AD-04 names it as the precondition of any model or project package. The "
        "document type is the most imported file of the cluster; as a leaf, \"depends on the project shape\" stops implying "
        "\"depends on the move, placement and model code\". No run-time behaviour is involved.")
    sub("RC-23", "doNothing", "the gain is structural only.", "the gain is structural only, as for RC-22.")

    # RC-25, RC-29: not evaluated
    for i in ("RC-25", "RC-29"):
        by[i]["label"] = "not evaluated (body not read); recorded as `do-nothing` in the JSON, which has no fourth value"
    by["RC-25"]["reason"] = (
        "Not evaluated (body not read): only the head of the component and its measured numbers were looked at, so no "
        "verdict on a split is given. The JSON value `do-nothing` means \"no change is proposed now\", not \"judged and "
        "found fine\". What is known: its churn is the strongest argument for a split in the viewer, and the absence of any "
        "test, even a stubbed one, is the argument against doing one now.")
    by["RC-25"]["doNothing"] = ("Not weighed as a verdict. No change is proposed before the viewer has a gate; this is the candidate most "
                                "likely to get a real verdict once RC-24's precondition is met and the body is read.")
    by["RC-29"]["title"] = "Eleven large single-purpose files with few importers (not evaluated)"
    by["RC-29"]["reason"] = (
        "Not evaluated (bodies not read): this row is a list of files that met a size or complexity threshold and were not "
        "read in this batch, not a judgement of them, and it is kept as one row for that reason. The JSON value "
        "`do-nothing` means \"no change is proposed now\". What is measured: fan-in is 1 to 5 for all but the two builders, "
        "and none is in a cycle of its own making. Low fan-in does not show that a file is fine inside (RC-17 looks at "
        "`src/core/cabinet.ts`, fan-in 8, for what is inside it); it only says who pays for its size. Churn is above the "
        "third quartile for several (22 for the two fill files), which makes them the first to read.")
    by["RC-29"]["doNothing"] = ("Not weighed file by file. Stage 2 read these files and proposed no split after its churn revision "
                                "([modules/core.md](modules/core.md)); this batch did not repeat that reading.")
