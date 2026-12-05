# Review pass 5 (testing) corrections to the findings data (applied after fix4 by gen.py). Each statement about the
# repository was checked against the baseline commit before it was written; nothing here was built or run.
TA = "[testing-audit.md](testing-audit.md)"


def apply(F):
    by = {f["id"]: f for f in F}

    def sub(i, field, old, new):
        assert by[i][field].count(old) == 1, (i, field, old)
        by[i][field] = by[i][field].replace(old, new)

    def add(i, field, text):
        by[i][field] = by[i][field] + " " + text

    # ---- AUD-001, AUD-002 (major 3): how time and storage are controlled in the autosave pins
    sub("AUD-001", "testing",
        "the RC-10 cases with fake timers, the real store and an in-memory IndexedDB, among them:",
        "the RC-10 cases, with time and storage controlled in one of the two ways described under AUD-002 "
        "(theoretical, not run), among them:")
    add("AUD-001", "testing",
        "Case (1) and the rejecting case need a load promise the test controls, so they are written with a mocked "
        "`src/store/libraryStore.ts`, not with the real store and IndexedDB; they pin the calls made to the library "
        "store.")
    add("AUD-002", "testing",
        "**How time and storage are controlled (theoretical; nothing was built or run; " + TA + " section 6.4).** No "
        "test in the repository combines fake timers with the fake IndexedDB: `tests/drag-glue.test.tsx:73` and "
        "`tests/orbiting.test.ts:99` use fake timers and open no database. The fake IndexedDB schedules its work "
        "through `setImmediate`, which fake timers replace unless told otherwise, so with default fake timers every "
        "Dexie call would wait for the clock (read, not run). Two approaches: (1) "
        "`vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })` with the real store and the fake "
        "IndexedDB; (2) `src/store/libraryStore.ts` mocked with promises the test resolves or rejects itself, the way "
        "`tests/audit-saving.test.tsx:11` mocks `src/persist/db.ts`. The cases that need a load or save promise the "
        "test controls (nothing written before the reopen settles; a failing save; the failed reopen of AUD-001) can "
        "only be written with the mocked `libraryStore`, and then pin the calls made to it, not what reaches IndexedDB. "
        "Which approach each case uses is decided by the first run on the unchanged code (MU-01 of the roadmap).")
    sub("AUD-002", "expectedBenefit", "become unit-testable with fake timers;",
        "become unit-testable without rendering (with fake timers; the set-up is unproven, see item 13);")

    # ---- AUD-003 (minor 9): the limits the undo property test must name
    add("AUD-003", "testing",
        "The undo property test of " + TA + " section 6.4 (proposed, not built; MU-33 of the roadmap) has two limits "
        "it must name. The history is capped at 100 steps (`src/store/designStore.ts:116`; the piece history at "
        "`src/store/designStore.ts:185`, the project history at `src/store/designStore.ts:375`), so a sequence has to "
        "be shorter than the cap for \"undo all\" to reach the start. An edit to a piece drilled into from the project "
        "editor does not push to `past` (`src/store/designStore.ts:181`); it is one project step, so piece sequences "
        "and project sequences are separate cases.")

    # ---- AUD-004 (major 2): the invariant test's action list and fixtures
    sub("AUD-004", "testing",
        "The invariant test above, driven by the assistant action catalogue (`tests/assistant.test.ts:27` already "
        "enumerates the actions).",
        "The invariant test above (proposed, not built; MU-33 of the roadmap). The assistant catalogue is where its "
        "action list starts, not the whole list. `tests/assistant.test.ts:27` checks that every store action is in the "
        "catalogue (108 entries, `src/store/assistantActions.ts:93`) or in `EXCLUDED` (47 names, "
        "`src/store/assistantActions.ts:473`), and the excluded names include the paths that commit a whole document: "
        "`updateProject`, `addPiece`, `addPieceAt`, `insertTemplate`, `replaceItem`, `linkTemplate`, `fillRoom`, "
        "`editItem`, `backToProject`, `dropItemAt`, `placeAt`, `replaceDesign` and `restoreProjectTo`. The test adds "
        "those by hand; a test driven by the catalogue alone would skip them. A catalogue entry carries the name and "
        "type of each argument, not a value, so each action needs a hand-made valid call; the argument fixtures are a "
        "project of template pieces and an open piece built in the test (the pattern of `tests/assistant.test.ts:19`). "
        "The effort S of this finding was set before review pass 5 and does not count that action table; the roadmap "
        "sizes the unit that holds the test L (a judgement).")

    # ---- AUD-023 (major 1): ids in the model golden, determinism
    add("AUD-023", "testing",
        "Panel ids cannot be committed as the model gives them: an id is built from the id of its space "
        "(`src/core/cabinet.ts:310`) and space ids are random (`src/core/design.ts:28`), so two runs give different "
        "ids. Proposed, not built: normalise ids by order of appearance before writing and before comparing, as "
        "`tests/panel-front-kind.test.ts:74` already does; the other options, a stub of `crypto.randomUUID` and "
        "committed fixture documents with fixed ids, are weighed in " + TA + " section 6.6. \"Every panel's id\" in the "
        "title therefore means the structure of the id and which panels share a space, not its text. Determinism is "
        "checked by running the test twice on the unchanged code, in two separate processes, the second time with the "
        "write switch off.")

    # ---- AUD-031 (minor 7): the hard-coded version assertions
    add("AUD-031", "testing",
        "A new Dexie version edits more than that snapshot: 14 assertions in 11 test files hard-code the current "
        "version number (`git grep -n \"verno).toBe(13)\" -- tests` at the baseline; `tests/backup.test.ts:387`, "
        "`tests/band-list.test.ts:134` and `tests/history.test.ts:256` are three of them), so the pull request that "
        "adds version 14 changes those lines too.")
