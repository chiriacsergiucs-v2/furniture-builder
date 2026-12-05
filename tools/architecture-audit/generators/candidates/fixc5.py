# Review pass 5 (testing) corrections to the candidates (applied after fixc by gen.py). Nothing here was built or run.
TA = "[testing-audit.md](testing-audit.md)"


def apply(C):
    by = {c["id"]: c for c in C}

    def sub(i, field, old, new):
        assert by[i][field].count(old) == 1, (i, field, old)
        by[i][field] = by[i][field].replace(old, new)

    # RC-10 (major 3): how time and storage are controlled
    sub("RC-10", "testsMissing", "With fake timers and the real store: (1)",
        "With time and storage controlled in one of two ways, both theoretical and not run (" + TA + " section 6.4): a "
        "`toFake` list (`setTimeout`, `clearTimeout`, `Date`) with the real store and the fake IndexedDB, or a mocked "
        "`src/store/libraryStore.ts` with promises the test settles itself; cases 1 and 6 need a promise the test "
        "controls and can only be written the second way. The cases: (1)")

    # RC-11 (minor 9): the limits of the undo property test
    sub("RC-11", "testsMissing", "section 6.4. Not found in the repo.",
        "section 6.4. The property test has to name its sequence length and the flows it leaves out: the history is "
        "capped at 100 steps (`src/store/designStore.ts:116`, `src/store/designStore.ts:185`), and an edit to a piece "
        "drilled into from the project editor does not push to `past` (`src/store/designStore.ts:181`). Not found in "
        "the repo.")

    # RC-17 (major 1, minor 4): ids in the model golden, determinism, the importer count
    sub("RC-17", "testsExisting", "about 72 test files reach it through `buildModel`",
        "73 test files import `src/core/build.ts` and reach it through `buildModel` (measured, `data/test-map.json`)")
    sub("RC-17", "testsMissing",
        "the full ordered panel list (id, role, label, box, material, bands) of every template, catalog variant and "
        "sample project.",
        "the full ordered panel list (id, role, label, box, material, bands) of every template, catalog variant and "
        "sample project (proposed, not built). Ids cannot be committed as the model gives them: a panel id is built "
        "from the id of its space (`src/core/cabinet.ts:310`) and space ids are random (`src/core/design.ts:28`). "
        "Proposed: normalise ids by order of appearance before writing and comparing, as "
        "`tests/panel-front-kind.test.ts:74` already does; the other options (a stub of `crypto.randomUUID`, committed "
        "fixture documents) are weighed in " + TA + " section 6.6.")
    sub("RC-17", "acceptance", "The model golden is byte-identical;",
        "The model golden is byte-identical, and its determinism was checked first by running the test twice on the "
        "unchanged code, in two separate processes, the second time with the write switch off;")
