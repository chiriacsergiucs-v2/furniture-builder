# Findings register (batch S3-C)

Baseline: commit `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Every `path:line` below is valid for that commit.
Machine-readable copy: [data/findings.json](data/findings.json). Requirement: section 15 of
[requirements.md](requirements.md).

This register holds 34 findings, `AUD-001` to `AUD-035`: 0 critical, 2 high, 20 medium, 12 low. `AUD-022`
is retired and is not counted (see [Retired ids](#retired-ids)); `AUD-034` and `AUD-035` were added in review pass 3. One finding
is one root cause; symptoms of the same cause are merged. The identifiers are stable and belong to this audit only:
an `AUD` id is never a backlog (F, N, D) or gap (G) id.

Nothing was run in a browser and no production code was changed. Every statement about what happens at run time is
derived from reading the code and is labelled **theoretical**. Things that are only unmeasured (how often a component
renders, bytes per module) are limitations, not findings; they are listed under [Not findings](#not-findings).

## Method

**How a finding was admitted.** The earlier documents of this package
([architecture-current.md](architecture-current.md), the [modules](modules/core.md) documents,
[editor-architecture.md](editor-architecture.md), [editor-state-map.md](editor-state-map.md),
[workflow-catalog.md](workflow-catalog.md), [testing-audit.md](testing-audit.md),
[code-bloat-audit.md](code-bloat-audit.md), [dependency-analysis.md](dependency-analysis.md),
[complexity-metrics.md](complexity-metrics.md), [editor-splitability.md](editor-splitability.md),
[architecture-target.md](architecture-target.md), [architectural-decisions.md](architectural-decisions.md)) were
treated as claims. A claim became a finding only after its evidence lines were read at the baseline in this batch, or
counted with a command run in this batch. Where a number comes from stage 1 or stage 2 and was not recomputed, the
finding says so. A claim that could not be confirmed here was dropped to [Not findings](#not-findings).

**Severity** (one rule, applied to every finding):

| Level | Rule |
| ----- | ---- |
| critical | The code read shows a path that destroys or corrupts saved user data, or breaks a hard rule of CLAUDE.md with a user-visible effect, with no guard. None was found. |
| high | The code read shows a path on which the user's work itself can be lost or silently replaced; or the cause leaves a data-safety path or the shipped default UI without an automatic check, so that other corrections cannot be proved (see the tie-break below). |
| medium | The cause raises the cost or risk of change in a hotspot, or leaves a stated rule of the repository unenforced; or the code read shows a user-visible defect that loses no work (for example a lost last-open pointer while the rows stay intact and listed). |
| low | Contained: local duplication, stale documentation, confirmed unused code, or a contract with one producer and few consumers. |

**Tie-break for a missing check** (added in review pass 3, applied to AUD-020, AUD-021, AUD-031 and the retired
AUD-022). A missing automatic check is **high** only when both hold: (1) no test that CI runs exercises the behaviour
at all, which is more than "no test names the file"; and (2) at least one other correction in this register waits for
that check (`dependsOn`). It is **medium** when CI exercises the behaviour without pinning it by name, or exercises
part of it, or when no other correction waits for it. A gap that is a recorded user decision (ADR-015: no committed
browser suite) is not a finding. Result: AUD-020 stays high (no test was found for the failure paths of saving, and
AUD-001, AUD-002 and AUD-027 wait for its tests); AUD-021 is medium (part of each default is exercised in CI, and
nothing waits for it); AUD-031 is medium (upgrades are exercised per version, and nothing waits for it); AUD-022 is
retired.

**Confidence** (how the evidence was obtained):

| Level | Rule |
| ----- | ---- |
| high | Every evidence line was read in this batch, any count was made by a command run in this batch, and the stated consequence follows from the code alone. |
| medium | The evidence was read, but the consequence depends on run-time behaviour that nobody ran (theoretical), or part of the evidence is a stage 1 or stage 2 measurement or an absence found by search, not recomputed or proved here. |
| low | Part of the evidence could not be read and is inferred. No finding is at this level: such claims were dropped. |

**Scores.** Each finding has six scores from 0 to 10, in whole numbers. A score is the **benefit of making the
recommended correction** on that dimension: 0 means the correction changes nothing on it, 10 means the largest
improvement on that dimension that any single correction in this repository could bring. The dimensions and weights
are those of requirement 15: maintainability 25%, complexity reduction 20%, testability 20%, coupling reduction 15%,
bloat reduction 10%, performance 10%. `total` is the weighted sum, rounded to two decimals. **Every score is a
judgement of this batch (`scoreBasis: "judgement"`); none is a measurement.** Each finding gives one line of reasoning
for its scores. A performance score above 0 is always a ceiling on an unmeasured effect, because this audit timed
nothing; each such line says so, and names the mechanism the score rests on. A correction with no mechanism that
could change run time or load size scores 0 on performance (review pass 4 lowered AUD-002, AUD-003, AUD-005, AUD-010
and AUD-027 to 0 on this rule, and re-reasoned AUD-004, AUD-006, AUD-025 and AUD-033). The one timing that exists is
not this audit's: the repository records a measurement of a 60-piece project edit in `docs/backlog.md:489` (N435,
2026-11-27), quoted in AUD-004 and AUD-005 as recorded in the repository, not re-run.

**Effort and migration risk** are stated apart and are not part of the total. Effort counts the finding's own
correction: work that belongs to a finding it depends on is counted there. A question for the user that gates one
small change (AUD-001, AUD-014, AUD-017) is named in the recommendation and does not by itself make the effort L; the
user-decision clause of L is for a decision that selects which body of code stays (AUD-025).

| Effort | Meaning |
| ------ | ------- |
| S | One small pull request: a few files, or tests only. |
| M | One pull request that needs new characterization tests first, or touches one module widely. |
| L | Several pull requests in sequence, or a decision by the user before the first. |
| XL | A programme of many pull requests across layers. None is at this level. |

| Migration risk | Meaning |
| -------------- | ------- |
| low | Behaviour is unchanged or the change is local, and the type checker or an existing test proves it. |
| medium | Behaviour on a user path could change; characterization tests written first can prove it has not. |
| high | Behaviour could change in ways only goldens that do not exist yet, or the on-request browser scripts, could detect. |

**References.** `RC` ids are the candidates of [editor-splitability.md](editor-splitability.md) and
[data/refactoring-candidates.json](data/refactoring-candidates.json); `AD` ids are the decisions of
[architectural-decisions.md](architectural-decisions.md); `BLOAT` ids are rows of
[data/bloat-candidates.json](data/bloat-candidates.json). A recommendation that would change `src/core/types.ts`, the
design document, the Dexie schema or the network boundary says so; none of the recommended corrections does.
No recommendation states a hardware or physical fact.


## Ranked summary

Rank is by `total` (highest first); ties are broken by severity, then by id. The total is a judgement of the benefit of the correction on the six weighted dimensions; it is not an order of urgency. **Why rank is not urgency:** the six dimensions reward structural benefit, so a wide clean-up or a correction that touches many dimensions scores above a small local fix, even when the small fix is the one a user could notice (AUD-001, the only defect on the save path a user could see, is at rank 11 of 34). Read the severity column for urgency: the high findings are AUD-002 and AUD-020.

| Rank | Id | Title | Severity | Confidence | Total | Effort | Migration risk | RC | AD |
| ---: | -- | ----- | -------- | ---------- | ----: | ------ | -------------- | -- | -- |
| 1 | [AUD-025](#aud-025) | Three device flags keep two implementations of the wizard, the catalog and the phone editor alive, with the old sides still the tested ones | medium | high | 6.20 | L | medium | RC-27, RC-03, RC-07 | AD-17 |
| 2 | [AUD-002](#aud-002) | Autosave and start-up reopen are effects of a status badge in the top bar | high | medium | 5.55 | M | medium | RC-10 | AD-07 |
| 3 | [AUD-015](#aud-015) | "Save a new document, then open it" is written out at twelve UI sites: nine for a project, three for a piece | medium | high | 4.95 | M | low | RC-09 | AD-06 |
| 4 | [AUD-027](#aud-027) | Four editor files hold many components and concerns each: `Inspector.tsx`, `Project.tsx`, `EditorWork.tsx` and `CatalogPage.tsx` | medium | medium | 4.75 | L | medium | RC-01, RC-02, RC-03, RC-07 | AD-11 |
| 5 | [AUD-020](#aud-020) | The code that saves and reopens the user's work, and three large editor files (`EditorWork.tsx`, `Project.tsx`, `ViewerScene.tsx`), are not pinned by any test that names them | high | medium | 4.70 | M | low | RC-10, RC-03, RC-01, RC-02 | AD-16 |
| 6 | [AUD-003](#aud-003) | The design store has no enforced write contract: direct `setState` from outside, closure state beside the store, several `set` calls per action | medium | high | 4.70 | M | medium | RC-11 | AD-10 |
| 7 | [AUD-014](#aud-014) | The "errors block export" rule is written out at five blocking gates and one warning in the UI while the core predicate has no production caller; the document files are not gated | medium | high | 4.50 | S | low | RC-08 | AD-12 |
| 8 | [AUD-008](#aud-008) | Sixteen core files form one allowed import-cycle group while the written architecture says they import one way | medium | high | 4.25 | M | low | RC-23, RC-22, RC-20, RC-21 | AD-03, AD-04 |
| 9 | [AUD-012](#aud-012) | Edit refusals travel as translated sentences that the UI recognises with regular expressions; some refusals are dropped | medium | high | 4.10 | S | low | none | AD-13 |
| 10 | [AUD-007](#aud-007) | Core modules hold state that the UI writes: the wizard's offered boards (set during render) and the catalog safety flag (set at import) | medium | high | 4.05 | S | low | none | AD-05 |
| 11 | [AUD-001](#aud-001) | A failed start-up reopen is swallowed; the placeholder piece is then saved and the last-open pointers are rewritten | medium | medium | 3.85 | M | medium | RC-10 | AD-07 |
| 12 | [AUD-028](#aud-028) | Document validation and the cabinet generator are single very large functions | medium | medium | 3.85 | L | high | RC-15, RC-16, RC-17, RC-18 | AD-18 |
| 13 | [AUD-004](#aud-004) | Built models and the open piece's working copy are stored beside their sources and kept in step by hand; some edits build a piece model more than once | medium | medium | 3.75 | S | low | RC-14 | AD-09 |
| 14 | [AUD-029](#aud-029) | The selection context is split between two stores and repaired after the fact by effects | low | high | 3.70 | M | low | RC-13 | AD-08 |
| 15 | [AUD-021](#aud-021) | The jsdom acceptance helper tests the non-default variant of the phone editor (at phone width), of the wizard and of the catalog page, and stubs the 3D view | medium | high | 3.45 | M | low | RC-27 | AD-16, AD-17 |
| 16 | [AUD-023](#aud-023) | No golden pins the full generated model (every panel's id, role and box); the existing goldens are rewritten by the tests that check them | medium | medium | 3.45 | M | low | RC-17 | AD-16 |
| 17 | [AUD-009](#aud-009) | Layer directions that hold today are not enforced for `src/store`, `src/persist`, `src/online` and `src/shared` | medium | high | 3.35 | S | low | none | AD-01 |
| 18 | [AUD-005](#aud-005) | `commitProject` runs up to nineteen ordered passes on every project change and the order is an untested contract | medium | medium | 3.10 | S | low | RC-12 | AD-10, AD-09 |
| 19 | [AUD-010](#aud-010) | Two re-exports in `src/ui` create dependencies that are not real (the missing feature folders are a separate matter, left as they are by AD-02) | low | high | 2.95 | S | low | RC-06, RC-02 | AD-02 |
| 20 | [AUD-017](#aud-017) | The backup's table list is a hand-kept constant: it names 12 of the 16 tables of the current schema | medium | medium | 2.90 | S | low | none | AD-16 |
| 21 | [AUD-019](#aud-019) | Catch-all handlers report one fixed cause for any failure, and one decides "offline" by matching error text | low | high | 2.80 | S | low | none | none |
| 22 | [AUD-011](#aud-011) | Editor components coordinate through untyped runtime channels: a window event, DOM ids, classes and labels, module flags and listener order | medium | medium | 2.70 | S | low | RC-03, RC-04 | AD-11, AD-19, AD-16 |
| 23 | [AUD-016](#aud-016) | The 3D view edits the document on more paths than the written exception list names, and two of them build the next document value inside the viewer | low | medium | 2.40 | S | low | RC-24, RC-26 | AD-14, AD-19 |
| 24 | [AUD-030](#aud-030) | Test-only and unused code sits in production source, and the dead-code guard cannot see two kinds of it | low | medium | 2.35 | S | low | RC-08 | none |
| 25 | [AUD-013](#aud-013) | Project panel ids are composite strings (`<item id>:<panel id>`) that the 3D view takes apart with `split(':')` | low | high | 2.25 | S | low | none | none |
| 26 | [AUD-018](#aud-018) | One error boundary exists, around the 3D view; a render error or a failed lazy page anywhere else has no handler | medium | medium | 2.20 | S | low | none | AD-11 |
| 27 | [AUD-024](#aud-024) | CI can skip the test suite for a pull request: by the subject of its last commit, and by import-based selection for core-only changes | medium | medium | 2.20 | S | low | none | AD-16 |
| 28 | [AUD-031](#aud-031) | "Never edit a shipped Dexie version" is a comment: no test pins the shipped version blocks | medium | medium | 2.20 | S | low | RC-28 | AD-16 |
| 29 | [AUD-032](#aud-032) | Small rules are repeated instead of named: the piece-or-project test, the phone breakpoint, the history cap, undo and redo, a block of CSS | low | high | 2.15 | S | low | none | AD-10 |
| 30 | [AUD-026](#aud-026) | `docs/architecture.md` and the layout lines of CLAUDE.md describe an earlier code base | low | high | 2.05 | S | low | none | AD-19 |
| 31 | [AUD-035](#aud-035) | `newId` lives in the 1662-line `src/core/design.ts`: 18 production files import that file for the id helper alone | low | medium | 1.95 | S | low | RC-15 | AD-03 |
| 32 | [AUD-006](#aud-006) | The estimate chip starts a sheet-layout run after each settled change of the derived view (250 ms debounce, in a worker), with one worker per hook instance | low | medium | 1.90 | S | low | none | none |
| 33 | [AUD-033](#aud-033) | A core file imports one Russian text table statically, so core print names depend on a language table and the table ships to every session | low | medium | 1.80 | S | low | none | none |
| 34 | [AUD-034](#aud-034) | A created or imported piece is written to the library twice: once by its caller and once by autosave | low | medium | 1.45 | S | low | RC-09 | AD-06 |

Scores per dimension (judgement, 0 to 10; see Method):

| Id | Maintainability (25%) | Complexity (20%) | Testability (20%) | Coupling (15%) | Bloat (10%) | Performance (10%) | Total |
| -- | --: | --: | --: | --: | --: | --: | --: |
| AUD-025 | 8 | 7 | 6 | 4 | 9 | 1 | 6.20 |
| AUD-002 | 7 | 5 | 9 | 6 | 1 | 0 | 5.55 |
| AUD-015 | 6 | 5 | 6 | 5 | 5 | 0 | 4.95 |
| AUD-027 | 7 | 6 | 5 | 4 | 2 | 0 | 4.75 |
| AUD-020 | 8 | 2 | 10 | 2 | 0 | 0 | 4.70 |
| AUD-003 | 6 | 5 | 6 | 6 | 1 | 0 | 4.70 |
| AUD-014 | 6 | 4 | 6 | 4 | 4 | 0 | 4.50 |
| AUD-008 | 6 | 5 | 3 | 7 | 1 | 0 | 4.25 |
| AUD-012 | 5 | 4 | 5 | 5 | 3 | 0 | 4.10 |
| AUD-007 | 5 | 3 | 6 | 6 | 1 | 0 | 4.05 |
| AUD-001 | 6 | 3 | 6 | 3 | 1 | 0 | 3.85 |
| AUD-028 | 5 | 6 | 5 | 2 | 1 | 0 | 3.85 |
| AUD-004 | 4 | 4 | 5 | 3 | 3 | 2 | 3.75 |
| AUD-029 | 4 | 4 | 5 | 4 | 3 | 0 | 3.70 |
| AUD-021 | 5 | 2 | 7 | 2 | 1 | 0 | 3.45 |
| AUD-023 | 6 | 1 | 8 | 1 | 0 | 0 | 3.45 |
| AUD-009 | 6 | 1 | 3 | 7 | 0 | 0 | 3.35 |
| AUD-005 | 4 | 2 | 7 | 2 | 0 | 0 | 3.10 |
| AUD-010 | 4 | 3 | 2 | 5 | 2 | 0 | 2.95 |
| AUD-017 | 5 | 1 | 5 | 3 | 0 | 0 | 2.90 |
| AUD-019 | 4 | 3 | 4 | 2 | 1 | 0 | 2.80 |
| AUD-011 | 4 | 1 | 6 | 2 | 0 | 0 | 2.70 |
| AUD-016 | 4 | 2 | 2 | 4 | 0 | 0 | 2.40 |
| AUD-030 | 3 | 2 | 1 | 2 | 6 | 1 | 2.35 |
| AUD-013 | 3 | 2 | 2 | 4 | 1 | 0 | 2.25 |
| AUD-018 | 5 | 1 | 3 | 1 | 0 | 0 | 2.20 |
| AUD-024 | 4 | 1 | 5 | 0 | 0 | 0 | 2.20 |
| AUD-031 | 4 | 0 | 6 | 0 | 0 | 0 | 2.20 |
| AUD-032 | 3 | 2 | 1 | 2 | 5 | 0 | 2.15 |
| AUD-026 | 6 | 1 | 0 | 1 | 2 | 0 | 2.05 |
| AUD-035 | 3 | 2 | 1 | 4 | 0 | 0 | 1.95 |
| AUD-006 | 2 | 2 | 1 | 2 | 2 | 3 | 1.90 |
| AUD-033 | 2 | 1 | 1 | 4 | 2 | 1 | 1.80 |
| AUD-034 | 2 | 1 | 2 | 1 | 1 | 1 | 1.45 |

## Findings

### AUD-001

**A failed start-up reopen is swallowed; the placeholder piece is then saved and the last-open pointers are rewritten**

Rank 11 of 34. Candidates: RC-10. Decisions: AD-07.

1. **Severity:** medium.
2. **Confidence:** medium. Every line of the chain was read; the outcome is derived from the code and was not run, so it is theoretical. Review pass 3 read the two loaders to see which outcomes reach the path: each resolves with nothing when the row is missing or does not validate, and can reject only when the database read itself fails (`src/persist/db.ts:323`, `src/persist/db.ts:354`). Not established: which of these happen on real devices and how often, and whether a failed read can be followed by a successful write in the same session.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/ui/shell/SaveStatus.tsx:46` (`SaveStatus`): the project reopen swallows a rejection: `.catch(() => {})`
   - `src/ui/shell/SaveStatus.tsx:47` (`SaveStatus`): `.finally(done)` sets `started` whatever the outcome
   - `src/ui/shell/SaveStatus.tsx:44` (`SaveStatus`): when `loadProject` resolves with nothing (`p` falsy), nothing opens and nothing is said
   - `src/ui/shell/SaveStatus.tsx:56` (`SaveStatus`): the piece reopen swallows a rejection the same way
   - `src/ui/shell/SaveStatus.tsx:60` (`SaveStatus`): only the nothing-to-reopen branch sets `pristine: true`
   - `src/store/designStore.ts:470` (`useDesign`): the store starts with `pristine: false`
   - `src/store/designStore.ts:469` (`useDesign`): and `dirtyAt: 0`
   - `src/ui/shell/SaveStatus.tsx:70` (`SaveStatus`): with `started` true and no project, the last-design pointer is moved to the placeholder
   - `src/ui/shell/SaveStatus.tsx:72` (`SaveStatus`): the `pristine` test passes because it is false
   - `src/ui/shell/SaveStatus.tsx:80` (`SaveStatus`): the delay is 0 ms when `dirtyAt` is 0, so the placeholder is saved at once
   - `src/ui/shell/SaveStatus.tsx:88` (`SaveStatus`): the project effect writes `null` to the last-project pointer
   - `src/persist/db.ts:354` (`loadProject`): resolves with nothing when the row is missing or fails `validateProject` (line 356); the only await that can reject is the database read on line 355
   - `src/persist/db.ts:323` (`loadDesign`): the same for a piece (lines 324 and 325)
   - `src/persist/db.ts:353` (`loadProject`): "corrupt rows are skipped, never deleted": the row of the earlier work is not touched by a failed load
   - `src/persist/db.ts:841` (`rememberLastProject`): both pointers are localStorage values (lines 841 to 845), written whether or not IndexedDB works
   - `src/ui/shell/SaveStatus.tsx:78` (`SaveStatus`): a failed placeholder save sets the badge to `failed`: the only message the path can give
4. **Files and symbols:** `src/ui/shell/SaveStatus.tsx`, `src/store/designStore.ts`, `src/persist/db.ts`. Symbols: `SaveStatus`, `useDesign`, `loadProject`, `loadDesign`, `rememberLastProject`.
5. **Root cause:** The reopen promise chains treat three outcomes (opened, nothing to open, failed) as two: a rejection and a row that does not load both fall through to `done()`, and the flag that keeps the placeholder out of the library (`pristine`) is set only on the nothing-to-reopen branch. The guard comment at `src/ui/shell/SaveStatus.tsx:35` describes a protection the failed branch does not have.
6. **Affected functionality:** Start-up on a device whose last-open pointer names a row that is missing, does not validate in this build, or cannot be read (reopen of the last project or the last piece).
7. **Architectural consequences:** By reading, not run. What happens, case by case: (1) the row is missing: the pointer pointed at nothing, so nothing is lost; a placeholder piece is saved to the library. (2) The row exists but does not validate in this build: the row stays as it is, the pointer to it is cleared (project) or moved to the placeholder (piece), and a placeholder piece is saved. (3) The database read rejects: both pointers are still rewritten, because they are in localStorage; the placeholder save goes to the same database, and if it fails too the badge shows the failed state. In no case does this path overwrite or delete a saved row of the earlier work: the work stays in the Projects list. What is lost is the automatic return to it, with no message, and in cases 1 and 2 the library gains a stray piece. The `started` guard therefore does not do what its comment says on this path. Architecturally, the last-open pointers (localStorage) and the rows (IndexedDB) are two stores kept in step only by this component. **Severity.** Medium under the rule above: a user-visible defect derived by reading that loses no work. It was graded high before review pass 3 through the words "or the pointer to it"; that clause was removed from the high rule, because a pointer whose rows are intact and listed is not lost work.
8. **Recommended correction:** Give the failed outcome its own branch: leave both pointers as they are, set `pristine: true` so the placeholder is not saved until edited, and say that the last work could not be opened. This is **step 3 of AD-07, on the user's decision**: it comes after the characterization cases (step 1, AUD-020) and after the move to a store-level module with identical behaviour (step 2, AUD-002, RC-10), as [architecture-target.md](architecture-target.md) section 10.1 and the node `AD07B` of the migration diagram (node `MU13` since its 2026-12-07 redraw by unit id) say. It changes what is written at start-up, so it is not done on the maintainer's own initiative.
9. **Alternatives:** (a) Do nothing: the cost is that a failed reopen silently replaces the pointer to the last work and may add a stray piece; the work itself stays in the Projects list. (b) Only add a message and keep the pointer logic: the user learns of it, the stray piece and the moved pointer remain. (c) Fix it first, inside `SaveStatus`, before the move: possible once the characterization case exists, and it would shorten the life of the defect; it is not the order AD-07 chose (tests, then a move with identical behaviour, then behaviour changes), and it would change the component that step 2 must move unchanged. Choosing this order is the user's decision too.
10. **Effort:** M.
11. **Migration risk:** medium.
12. **Expected benefit:** The pointer to the last work survives a failed reopen and the failure is visible. Removes the one path found where the start-up guard does not hold.
13. **Testing requirements:** First, against the unchanged code, the RC-10 cases, with time and storage controlled in one of the two ways described under AUD-002 (theoretical, not run), among them: (1) nothing is written before the reopen settles; (2) the placeholder is never saved when there is nothing to reopen; and a case that pins today's behaviour when `loadProject` or `loadDesign` rejects or returns nothing (it records the stray save and the pointer writes). The fix flips that one case. No such test exists: no test imports `src/ui/shell/SaveStatus.tsx` and no test names the last-project pointer (searched with `git grep`). Case (1) and the rejecting case need a load promise the test controls, so they are written with a mocked `src/store/libraryStore.ts`, not with the real store and IndexedDB; they pin the calls made to the library store.
14. **Depends on:** AUD-020, AUD-002.

Scores (judgement): maintainability 6, complexity 3, testability 6, coupling 3, bloat 1, performance 0; total 3.85. A small, local fix: maintainability and testability gain on the save path (the outcome becomes explicit and pinned), little structural change, no performance effect. The total is not near the top although this is the one defect on the save path a user could see: the total measures structural benefit, not urgency (see the note above the ranked table). Effort is M and risk medium because the change needs its characterization case first and changes behaviour on a user path on purpose.

### AUD-002

**Autosave and start-up reopen are effects of a status badge in the top bar**

Rank 2 of 34. Candidates: RC-10. Decisions: AD-07.

1. **Severity:** high.
2. **Confidence:** medium. Placement, timers and the absence of a flush were read and searched in this batch; the loss window and the dependence on mounting are consequences derived from the code, not run (theoretical).
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/ui/shell/SaveStatus.tsx:28` (`SaveStatus`): the component that reopens, autosaves and shows the save state
   - `src/ui/shell/SaveStatus.tsx:38` (`SaveStatus`): effect 1: start-up reopen
   - `src/ui/shell/SaveStatus.tsx:66` (`SaveStatus`): effect 2: piece autosave
   - `src/ui/shell/SaveStatus.tsx:86` (`SaveStatus`): effect 3: project autosave and the last-project pointer
   - `src/ui/shell/SaveStatus.tsx:97` (`SaveStatus`): 400 ms timer; cleared on unmount with nothing flushed (`src/ui/shell/SaveStatus.tsx:98`)
   - `src/ui/shell/AppBar.tsx:377` (`AppBar`): the only mount point
   - `src/ui/Gaps.tsx:110`: the only `pagehide` listener in `src`; none for autosave, and no `visibilitychange` or `beforeunload` listener at all
   - `src/ui/shell/SaveStatus.tsx:88` (`SaveStatus`): `rememberLastProject(project?.id ?? null)` runs for every state without a project, a template edit included
   - `src/store/assistantRun.ts:63` (`previewPlan`): the assistant preview runs the plan on the live store (`runCalls`), then restores the whole state at line 80
   - `src/store/designStore.ts:187` (`commit`): each previewed call goes through `commit`, which sets `dirtyAt: Date.now()` and `pristine: false` (line 188): a store subscriber sees these intermediate states
   - `src/ui/shell/SaveStatus.tsx:83` (`SaveStatus`): today the autosave is a React effect keyed on `design` and `dirtyAt`; whether it ever sees a previewed state was not run
4. **Files and symbols:** `src/ui/shell/SaveStatus.tsx`, `src/ui/shell/AppBar.tsx`, `src/ui/Gaps.tsx`, `src/store/assistantRun.ts`, `src/store/designStore.ts`. Symbols: `SaveStatus`, `AppBar`, `previewPlan`, `commit`.
5. **Root cause:** Persistence of the open document is owned by a React component's lifetime instead of by the layer that owns the document. The store exposes `dirtyAt` and `projectDirtyAt`; the code that reacts to them was placed in the UI (the comment at `src/ui/shell/SaveStatus.tsx:26` records that it was moved out of `App` once already).
6. **Affected functionality:** Saving of every edit to a piece or a project, reopening the last work at start, the two last-open pointers, the save status text.
7. **Architectural consequences:** Verified by reading: the only writer of the open document exists while one component is mounted; removing or conditionally rendering it stops saving without any error. Theoretical (not run): an edit made in the last 400 ms before the tab is closed or hidden is not written, because no flush exists; the logic can be tested only by rendering the app shell, which is why no test imports it (AUD-020). The order "reopen settles, then autosave" is a `useState` flag local to the component.
8. **Recommended correction:** AD-07 choice B, RC-10 (verdict reduces): move the three effects into a store-level module that subscribes to the store (the place where `src/store/versions.ts` already lives), started once from the entry; `SaveStatus` keeps only the badge. This is step 2 of AD-07 and keeps behaviour identical, the failed-reopen chain of AUD-001 included. One design problem is open: a store subscriber is called for every `set`, so it sees the intermediate states of the assistant preview, which the preview then restores. Comparing `dirtyAt` does not skip them (it changes in them). Guards that would work, by reading and not run (theoretical): decide at the moment the timer fires, against the store as it is then, and write only if the document differs from the one last written or loaded; or have the preview mark itself and let the module ignore notifications while the mark is set. Which one is chosen is settled by the characterization case below. Add a flush when the page is hidden as a separate, later step. No ADR is needed (no model, schema or network change).
9. **Alternatives:** (a) Do nothing: the cost is that the data-safety path stays untestable below the app shell and bound to the top bar. (b) Keep the component and add only the hidden-page flush: closes the 400 ms window, keeps the ownership problem. (c) A persistence service behind an interface with the store unaware of it: stronger boundary, more code than the two effects justify (AD-15 chooses no ports).
10. **Effort:** M.
11. **Migration risk:** medium.
12. **Expected benefit:** Saving no longer depends on what is rendered; the reopen and autosave rules become unit-testable without rendering (with fake timers; the set-up is unproven, see item 13); one owner for the two pointers.
13. **Testing requirements:** The eight characterization cases of RC-10 against the unchanged component first (nothing written before the reopen settles; the placeholder is never saved; one write per burst, 400 ms after the last edit; a piece inside a project is not written to the library; the project path; the pointers; a failing save shows the failed state; an assistant preview that is not applied writes nothing). The same cases must pass unchanged after the move. **How time and storage are controlled (theoretical; nothing was built or run; [testing-audit.md](testing-audit.md) section 6.4).** No test in the repository combines fake timers with the fake IndexedDB: `tests/drag-glue.test.tsx:73` and `tests/orbiting.test.ts:99` use fake timers and open no database. The fake IndexedDB schedules its work through `setImmediate`, which fake timers replace unless told otherwise, so with default fake timers every Dexie call would wait for the clock (read, not run). Two approaches: (1) `vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })` with the real store and the fake IndexedDB; (2) `src/store/libraryStore.ts` mocked with promises the test resolves or rejects itself, the way `tests/audit-saving.test.tsx:11` mocks `src/persist/db.ts`. The cases that need a load or save promise the test controls (nothing written before the reopen settles; a failing save; the failed reopen of AUD-001) can only be written with the mocked `libraryStore`, and then pin the calls made to it, not what reaches IndexedDB. Which approach each case uses is decided by the first run on the unchanged code (MU-01 of the roadmap).
14. **Depends on:** AUD-020.

Scores (judgement): maintainability 7, complexity 5, testability 9, coupling 6, bloat 1, performance 0; total 5.55. The largest testability gain in the register (a data-safety path becomes testable without the shell), with a clear ownership and coupling gain; a small bloat effect. Performance 0 (was 1 before review pass 4): moving the three effects to a store-level module changes where the work runs, not how much of it runs.

### AUD-003

**The design store has no enforced write contract: direct `setState` from outside, closure state beside the store, several `set` calls per action**

Rank 6 of 34. Candidates: RC-11. Decisions: AD-10.

1. **Severity:** medium.
2. **Confidence:** high. Every cited line was read in this batch; the count of external `setState` writers was made with `git grep`.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/store/designStore.ts:140` (`useDesign`): one store object for documents, built models, selection, both histories and view flags
   - `src/store/designStore.ts:148` (`commit`): the stated contract: "Every edit goes through here"
   - `src/store/designStore.ts:203` (`commit`): the stated contract: one `set` per edit (ADR-231)
   - `src/ui/shell/SaveStatus.tsx:60` (`SaveStatus`): UI writes `pristine` with `useDesign.setState`
   - `src/ui/Output.tsx:132`: UI writes `notice` with `useDesign.setState`
   - `src/ui/ProjectSettings.tsx:39`: UI clears `notice` with `useDesign.setState`
   - `src/ui/DefinitionLists.tsx:65`: UI clears `notice` with `useDesign.setState`
   - `src/store/assistantRun.ts:80`: the assistant preview runs a plan on the live store, then restores the whole state with `setState(start, true)`
   - `src/store/assistantRun.ts:98`: history written with `setState` and the cap repeated as the literal 100 (`HISTORY` is `src/store/designStore.ts:116`)
   - `src/store/designStore.ts:277` (`projectBeforeEdit`): session state in a closure variable, outside the store
   - `src/store/designStore.ts:308` (`txDepth`): transaction depth in a closure variable
   - `src/store/designStore.ts:584` (`addPiece`): a second `set` after `commitProject` in one action
   - `src/store/designStore.ts:865` (`selectItem`): two `set` calls in one action (the second at `src/store/designStore.ts:868` or `src/store/designStore.ts:869`)
   - `src/store/designStore.ts:1359` (`undo`): `syncItem()` after the `set` of piece undo
   - `src/store/keepProportions.ts:13`: a subscriber attached at import time
   - `src/store/uiStore.ts:143` (`setNotice`): the only action named `setNotice`; it belongs to `useUi` and sets a different field (`{ ok, text }`, `src/store/uiStore.ts:61`)
4. **Files and symbols:** `src/store/designStore.ts`, `src/ui/shell/SaveStatus.tsx`, `src/ui/Output.tsx`, `src/ui/ProjectSettings.tsx`, `src/ui/DefinitionLists.tsx`, `src/store/assistantRun.ts`, `src/store/keepProportions.ts`, `src/store/uiStore.ts`. Symbols: `useDesign`, `commit`, `SaveStatus`, `projectBeforeEdit`, `txDepth`, `addPiece`, `selectItem`, `undo`, `setNotice`.
5. **Root cause:** The store's rules (every edit through `commit` or `commitProject`, one `set` per edit) are comments. Zustand's `setState` is public, nothing lists the allowed writers, and the file grew to 1377 lines with helper state kept in closures because the actions that share it live in one function body.
6. **Affected functionality:** Every edit, undo and redo, selection, the autosave trigger, the assistant preview.
7. **Architectural consequences:** Verified by reading: four UI sites and one store-side module write state without an action. Because the built models are stored beside the documents (AUD-004), a direct `set` of a document would leave a stale model; today the direct writes touch `pristine`, `notice` and history only. Subscribers see intermediate states in the multi-`set` actions (`src/viewer/ViewerScene.tsx:391` guards for one of them, per the selector read there). Theoretical: splitting the actions over files changes undo granularity unless the two closure variables move with them.
8. **Recommended correction:** AD-10 choice B and RC-11 (verdict redistributes): (1) a surface test that pins the sorted state keys and action names; (2) replace the four UI `setState` calls with two new `useDesign` actions, as AD-10 proposes: one that marks the start-up placeholder pristine, and one that sets or clears `useDesign.notice` (no such action exists today: `notice` is only set inside other actions, for example `src/store/designStore.ts:162`). Do not use `useUi.setNotice` (`src/store/uiStore.ts:143`) for this: it writes the other notice channel, a result object of an import or export, which the target keeps separate ([architecture-target.md](architecture-target.md) section 6) and add a scan test that `useDesign.setState` appears only inside `src/store`; (3) only then move action families behind the helper seam that already exists (`src/store/designRunActions.ts`, `src/store/designRoomActions.ts`, `src/store/designVariables.ts`), keeping the commit paths and the closure variables in one module.
9. **Alternatives:** (a) Do nothing: the cost is that the write contract stays a comment and the next direct write of a document field produces a stale model with no failing test. (b) Only the scan test and the four action replacements, no file moves: most of the benefit, least risk. (c) Separate stores per concern (document, selection, view flags): option C of AD-08 weighs it and keeps one store, because the single `set` per edit and undo folding assume one.
10. **Effort:** M.
11. **Migration risk:** medium.
12. **Expected benefit:** The contract becomes a failing test; the hotspot file can be split along an existing seam without changing behaviour.
13. **Testing requirements:** Before any move: the surface list (sorted state keys and action names against a committed list), the existing `tests/store-shape.test.ts:35` family (one notification per edit) extended to the actions that set twice so today's counts are pinned, and the scan test for `setState`. 103 test files import the store (stage 1 count, not recounted here) and act as the regression net. The undo property test of [testing-audit.md](testing-audit.md) section 6.4 (proposed, not built; MU-33 of the roadmap) has two limits it must name. The history is capped at 100 steps (`src/store/designStore.ts:116`; the piece history at `src/store/designStore.ts:185`, the project history at `src/store/designStore.ts:375`), so a sequence has to be shorter than the cap for "undo all" to reach the start. An edit to a piece drilled into from the project editor does not push to `past` (`src/store/designStore.ts:181`); it is one project step, so piece sequences and project sequences are separate cases.
14. **Depends on:** none.

Scores (judgement): maintainability 6, complexity 5, testability 6, coupling 6, bloat 1, performance 0; total 4.70. Benefit is even across maintainability, complexity, testability and coupling because the store is the most depended-on module; nothing is deleted and nothing gets faster, so performance is 0 (was 1 before review pass 4, which contradicted this sentence).

### AUD-004

**Built models and the open piece's working copy are stored beside their sources and kept in step by hand; some edits build a piece model more than once**

Rank 13 of 34. Candidates: RC-14. Decisions: AD-09.

1. **Severity:** medium.
2. **Confidence:** medium. The fields, the build sites and the repeated builds were read; the builder call lines were counted with `git grep` at the baseline: 12 `buildModel(` and 4 `buildProjectModel(` lines in `src/store/designStore.ts`, 13 and 4 in `src/store` (the thirteenth is `src/store/useView.ts:150`), 17 in all. Stage 2 wrote "14 and 4, 18 call sites"; that count could not be reproduced and was corrected in review pass 4. How many builds an edit makes is a fact read from the code (the calculated table is in [modules/store.md](modules/store.md), ST-03); what they cost was not measured by this audit. A prior measurement of this path is recorded in the repository and was **not re-run by this audit**: `docs/backlog.md:489` (row N435, dated 2026-11-27) states, for a project of 60 pieces with one piece moved through the store (median of 21 edits), "commit 12.6-18.5 ms plus 1.2-1.6 ms per mounted `useView()` (one-mount total median of 5 runs 18.65 ms), over 10 ms", where 10 ms is the threshold of the user's pick quoted in the same row, and after the shared view was built "the commit itself stays over 10 ms". The harness is `tests/project-edit-time.test.ts:26` (`project60`); it prints its medians when `G487_LOG` is set (`tests/project-edit-time.test.ts:77`). The figure is a dated record from a shared machine (`docs/adr/GAPS-archive.md:3812`), not a current measurement. Since the commit that added the harness (a956bccd, 2026-11-27), `git log` to the baseline shows `src/store/useView.ts` and the test unchanged, one line added to `src/store/designStore.ts`, the placement code moved from `src/core/project.ts` to `src/core/projectPlace.ts` (commit 3378a946, ADR-306) and 24 commits that touch `src/core`, which were not compared pass by pass. That harness passes no fastener choice (`tests/project-edit-time.test.ts:42`), so the per-piece rebuild in `makeView` is outside the recorded figure.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/store/designState.ts:63` (`State`): `model` is a state field beside `design`
   - `src/store/designState.ts:84` (`State`): `projectModel` is a state field beside `project`
   - `src/store/designStore.ts:184` (`commit`): the model is set by hand at the write
   - `src/store/designStore.ts:176` (`commit`): a staggered piece is built once here to refresh the rule, then again at line 184; a piece with no staggered rows skips this build (the `hasStagger` test on line 175)
   - `src/store/designStore.ts:370` (`commitProject`): the project model is set by hand at the write
   - `src/store/designStore.ts:126` (`restagger`): `buildModel` per staggered item before the project engine runs; items with no staggered rows are skipped on line 125
   - `src/store/designStore.ts:198` (`commit`): the drilled piece is copied into the project's embedded item
   - `src/store/designStore.ts:271`: the piece editor's copy is written back into the project item
   - `src/store/designStore.ts:297` (`drillView`): the two copies are compared by identity to decide whether to reload: when they are the same object `drillView` returns here and builds nothing; the build on line 300 runs only when the project commit changed the piece again
   - `src/store/useView.ts:123` (`shared`): one memo slot for the derived view
   - `src/store/useView.ts:150` (`makeView`): `buildModel(item.design)` for every project item, uncached, on every new view while a fastener edge distance is typed (the condition is on line 148); with no edge typed the loop does not run
   - `src/ui/MaterialDialog.tsx:65` (`partRows`): a UI file calls `buildModel` for a part list. It is one of four UI callers at the baseline, with `src/ui/Catalog.tsx:477`, `src/ui/CatalogPage.tsx:81` and `src/ui/ShareDialogs.tsx:185` (review pass 6, Minor 4); no unit moves the other three
   - `src/core/projectPlace.ts:197` (`placeItem`): the project engine's piece build is cached by item object and options (ADR-221): a piece whose item object did not change is not built again; a moved piece is a new item object, so it is built again although its design is the same
   - `src/core/projectRuns.ts:437` (`applyRunHandles`): a piece that a run handle covers gets a new item object inside every `buildProjectModel` call, so the cache cannot hit for it
   - `src/core/sizeLock.ts:105` (`resizeBlocked`): the size-lock check builds the old and the new design only when the piece has locked axes; line 116 builds them only when a locked piece sits on it
   - `src/core/build.ts:42` (`buildModel`): each call makes a new panel array from the generator's new panels: no panel object is shared between two builds
   - `src/core/projectModel.ts:130` (`buildProjectModel`): every placed panel is copied into a new object on every call, cached pieces included
   - `src/viewer/sceneGeometry.tsx:31` (`geoCache`): the viewer caches profile extrusions by `Panel` object (and shaped edges on line 77); with new panel objects after every commit these caches can hit only between commits
4. **Files and symbols:** `src/store/designState.ts`, `src/store/designStore.ts`, `src/store/useView.ts`, `src/ui/MaterialDialog.tsx`, `src/core/projectPlace.ts`, `src/core/projectRuns.ts`, `src/core/sizeLock.ts`, `src/core/build.ts`, `src/core/projectModel.ts`, `src/viewer/sceneGeometry.tsx`. Symbols: `State`, `commit`, `commitProject`, `restagger`, `drillView`, `shared`, `makeView`, `partRows`, `placeItem`, `applyRunHandles`, `resizeBlocked`, `buildModel`, `buildProjectModel`, `geoCache`.
5. **Root cause:** Derived data has no single place and no cache: `buildModel` is a pure function called wherever a model is needed, the two results that most readers use are stored as state and refreshed by each write path, and the piece being edited inside a project exists twice (the store's `design` and the item's embedded `design`).
6. **Affected functionality:** Every edit (piece and project), undo and redo, the results panels (cut list, hardware, fixings), the material dialog.
7. **Architectural consequences:** Verified by reading: correctness depends on every write path setting the model next to the document (ADR-004 is met by convention, with no invariant test found), and on three paths keeping the two copies of a piece equal. Also verified by reading (a fact of the code; only its cost is unknown): how often a piece model is built depends on three conditions. (1) The size-lock check builds only when the changed piece has locked axes or carries a locked piece (`src/core/sizeLock.ts:105`, `src/core/sizeLock.ts:116`). (2) `drillView` builds only when the project commit changed the drilled piece again (`src/store/designStore.ts:297`). (3) The two project-wide builders are not alike: `buildProjectModel` builds only pieces whose item object changed, because `placeItem` is cached per item (`src/core/projectPlace.ts:197`), while `makeView` builds every piece again, uncached, on every project edit once a fastener edge distance is typed (`src/store/useView.ts:148` to `src/store/useView.ts:150`). The second is the one build count that grows with the number of pieces on every edit. A staggered piece is built twice per piece edit. A further code-evident part: every commit gives the viewer new `Panel` objects, for the open piece because `buildModel` allocates them (`src/core/build.ts:42`) and for a project because `buildProjectModel` copies every panel (`src/core/projectModel.ts:130`), so the viewer's two caches keyed by panel object (`src/viewer/sceneGeometry.tsx:31`, `src/viewer/sceneGeometry.tsx:77`) make the extruded geometry of every profiled or shaped board again after each commit, and no `dispose()` call for the replaced geometry was found in that file (the two calls there, on lines 247 and 267, are for picture geometry and textures; whether the renderer library frees a geometry it no longer draws was not read). Theoretical, not measured by this audit: what any of this costs per edit.
8. **Recommended correction:** AD-09 choice A (do nothing structural) plus one invariant test, and RC-14 (verdict do-nothing for `src/store/useView.ts`): keep the stored models and the single memo slot; add a test that after every catalogued store action `model` deep-equals `buildModel(design)` and `projectModel` equals `buildProjectModel(project)`, and that the drilled piece equals its project item. Separately and only with a measurement (MU-24, then MU-25): reuse the model built for the stagger refresh; reuse the placed pieces' models in `makeView` instead of rebuilding per item; and, if the geometry churn is shown to matter, key the viewer's two geometry caches by something that survives a commit and free the replaced geometry. None of the three is recommended before MU-24.
9. **Alternatives:** (a) Do nothing at all: the cost is that a stale model is possible with no failing test. (b) Derive the models in a selector with a memo instead of storing them: removes the invariant, but every reader then depends on memo identity, and undo would rebuild; AD-09 rejects it as more risk than benefit. (c) A cache inside `buildModel` keyed by design identity (as `src/core/projectPlace.ts:179` does for placed pieces): removes repeated builds, adds module state to core (see AUD-007).
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** The projection rule (ADR-004) and the two-copies rule become tested invariants; the repeated builds and the geometry churn are removed only if a measurement shows they matter.
13. **Testing requirements:** The invariant test above (proposed, not built; MU-33 of the roadmap). The assistant catalogue is where its action list starts, not the whole list. `tests/assistant.test.ts:27` checks that every store action is in the catalogue (108 entries, `src/store/assistantActions.ts:93`) or in `EXCLUDED` (47 names, `src/store/assistantActions.ts:473`), and the excluded names include the paths that commit a whole document: `updateProject`, `addPiece`, `addPieceAt`, `insertTemplate`, `replaceItem`, `linkTemplate`, `fillRoom`, `editItem`, `backToProject`, `dropItemAt`, `placeAt`, `replaceDesign` and `restoreProjectTo`. The test adds those by hand; a test driven by the catalogue alone would skip them. A catalogue entry carries the name and type of each argument, not a value, so each action needs a hand-made valid call; the argument fixtures are a project of template pieces and an open piece built in the test (the pattern of `tests/assistant.test.ts:19`). The effort S of this finding was set before review pass 5 and does not count that action table; the roadmap sizes the unit that holds the test L (a judgement). If the per-item rebuild in `makeView` is changed: a test that fixing notes are identical before and after (RC-14).
14. **Depends on:** none.

Scores (judgement): maintainability 4, complexity 4, testability 5, coupling 3, bloat 3, performance 2; total 3.75. Moderate on the four structural dimensions: the invariant test is the main gain. Performance 2 (was 4 before review pass 4): the recommended correction, do nothing structural plus an invariant test, scores 0 on performance by itself; the 2 scores only the optional step that waits for MU-24, reusing one built model for the stagger refresh and dropping the per-piece rebuild in `makeView`, whose mechanism is read in the code (one uncached `buildModel` per project piece per edit while a fastener edge distance is typed) and whose size is unknown: the harness behind N435 sets no fastener edge, so that rebuild is in no recorded figure. The performance score is a ceiling on an unmeasured effect, not a measured saving.

### AUD-005

**`commitProject` runs up to nineteen ordered passes on every project change and the order is an untested contract**

Rank 18 of 34. Candidates: RC-12. Decisions: AD-10, AD-09.

1. **Severity:** medium.
2. **Confidence:** medium. The nineteen calls were read and counted in this batch. That no test pins their order is an absence found by search (`git grep` for the pass order in `tests`), not a proof. How much of the project each pass walks was not read (only `syncRef`, which is mapped over every item on line 323, and the engine's merge loop, `src/core/projectModel.ts:102`, were read as walking every piece), so "cost grows with project size" is established for those two and for the recorded total below, not pass by pass. A prior measurement of this path is recorded in the repository and was **not re-run by this audit**: `docs/backlog.md:489` (row N435, dated 2026-11-27) states, for a project of 60 pieces with one piece moved through the store (median of 21 edits), "commit 12.6-18.5 ms plus 1.2-1.6 ms per mounted `useView()` (one-mount total median of 5 runs 18.65 ms), over 10 ms", where 10 ms is the threshold of the user's pick quoted in the same row, and after the shared view was built "the commit itself stays over 10 ms". The harness is `tests/project-edit-time.test.ts:26` (`project60`); it prints its medians when `G487_LOG` is set (`tests/project-edit-time.test.ts:77`). The figure is a dated record from a shared machine (`docs/adr/GAPS-archive.md:3812`), not a current measurement. Since the commit that added the harness (a956bccd, 2026-11-27), `git log` to the baseline shows `src/store/useView.ts` and the test unchanged, one line added to `src/store/designStore.ts`, the placement code moved from `src/core/project.ts` to `src/core/projectPlace.ts` (commit 3378a946, ADR-306) and 24 commits that touch `src/core`, which were not compared pass by pass.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/store/designStore.ts:310` (`commitProject`): the function
   - `src/store/designStore.ts:321` (`commitProject`): pass 1: `propagateLinks`
   - `src/store/designStore.ts:323` (`commitProject`): pass 2: `syncRef` per item
   - `src/store/designStore.ts:327` (`commitProject`): checks: `sizeLockBlocked`, then `pieceLocksBlocked` on the right of `??`, so it is skipped when the first refuses; a refusal returns on line 338 before passes 5 to 19
   - `src/store/designStore.ts:345` (`commitProject`): `syncSets` then `applyPieceBindings`; the comment at `src/store/designStore.ts:342` states the order rule
   - `src/store/designStore.ts:346` (`commitProject`): `applyBindings`, `remakeAskedParts`
   - `src/store/designStore.ts:347` (`commitProject`): check: `heldByBinding`
   - `src/store/designStore.ts:349` (`commitProject`): `restagger`
   - `src/store/designStore.ts:356` (`commitProject`): five nested prune passes, inside `resolvePlacements`, `refreshRunParts`, `pruneWorktopJoints`, `pruneWorktopEdges` (lines 352 to 355)
   - `src/core/projectMove.ts:3`: three of the prune functions are also imported by the core move module, which closes a core cycle (AUD-008)
   - `src/store/designStore.ts:120` (`restagger`): the pass's contract: "Same project back when no row changes"; the comments above `syncSets` (`src/core/sets.ts:196`), `applyBindings` (`src/core/variables.ts:74`) and `pruneGroups` (`src/core/projectDoc.ts:473`) state the same, so a pass that finds nothing to do returns its input
   - `src/viewer/wallDrag.ts:101` (`useWallDrag`): the one caller found that commits during a drag: `editRoomWall` with `amend` on every changed 10 mm step (1 mm with Alt, line 99)
   - `src/store/designRoomActions.ts:103` (`editRoomWall`): each such step is a whole `commitProject`, with a new project model and a new derived view
4. **Files and symbols:** `src/store/designStore.ts`, `src/core/projectMove.ts`, `src/viewer/wallDrag.ts`, `src/store/designRoomActions.ts`. Symbols: `commitProject`, `restagger`, `useWallDrag`, `editRoomWall`.
5. **Root cause:** The domain rules that must hold after any project change are expressed as a sequence of function calls whose order carries meaning (sets before bindings, piece bindings before project bindings, prunes inside-out); the order is documented in comments beside the calls and nowhere else.
6. **Affected functionality:** Every project edit: add, move, resize, remove, link, bind, group, run and worktop changes, undo steps; and each step of a wall drag in the 3D view (Move walls), the one gesture found that commits while the pointer moves.
7. **Architectural consequences:** Verified by reading: the calls run for any change, whatever it touched, with two exceptions that the code shows: the second lock check is skipped when the first refuses, and a refusal returns before passes 5 to 19. A pass with nothing to do returns the project it was given (the stated contract of `restagger`, and of `syncSets`, `applyBindings`, `applyPieceBindings`, `pruneGroups`, `resolvePlacements` and `refreshRunParts` in the comments above them, found by search in review pass 4; the bodies were not read). Also verified by reading: one gesture, the wall drag of the 3D view, runs the whole pipeline, the engine and a new derived view once per changed 10 mm step (`src/viewer/wallDrag.ts:101`), where the other viewer drags commit once on release ([modules/viewer.md](modules/viewer.md), section 6); it is the highest-frequency caller of this function found. Theoretical: a pass moved, made conditional or made lazy changes which prune sees which state, and the existing per-rule tests may not notice. Cost: not measured by this audit; the repository's own record (N435, see Confidence) puts the commit of one move in a 60-piece project at 12.6-18.5 ms on the machine and date of that record, which, if it still held, would be more than one step of a drag can spend inside a 60 Hz frame (16.7 ms, arithmetic). Whether it still holds, and what a wall-drag step costs, are measurement targets of MU-24, not findings.
8. **Recommended correction:** RC-12 (verdict do-nothing for the structure) with the test it names, under AD-10 and AD-09: keep the 82-line function as it is; add a golden of the committed project for a sample project under a fixed list of edits that exercise links, sets, bindings, groups, connections, shared panels and run parts together. Optionally name the five prunes as one exported function so the store and `src/core/projectMove.ts` share it.
9. **Alternatives:** (a) Do nothing, no test: the cost is that the order stays a comment. (b) A declared pass table (name, needs, provides) run by a small driver: makes the order data, but adds an abstraction for one caller; section 20 of [requirements.md](requirements.md) ("Prefer simplification over new abstraction") prefers the simpler golden. (c) Dirty flags so only affected passes run: a performance change with no current measurement behind it (the one recorded figure, N435, is of the whole commit, not of any pass) and the highest regression risk. (d) Make the wall drag preview in a store of its own and commit on release, as the other viewer drags do: considered only if MU-24 shows a step is too slow (MU-25); it changes what the plan and the other panels show during the drag.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** The order becomes a failing test before anyone touches it; no code moves.
13. **Testing requirements:** The pass-order golden of RC-12, written against the unchanged store. It is also the precondition for any later change to the function.
14. **Depends on:** none.

Scores (judgement): maintainability 4, complexity 2, testability 7, coupling 2, bloat 0, performance 0; total 3.10. Almost entirely a testability gain; the structure is deliberately left alone, so complexity and coupling barely move. Performance 0 (was 1 before review pass 4): the correction is a golden test, and the only alternative that would change run time, dirty flags, is rejected.

### AUD-006

**The estimate chip starts a sheet-layout run after each settled change of the derived view (250 ms debounce, in a worker), with one worker per hook instance**

Rank 32 of 34. Candidates: none. Decisions: none.

1. **Severity:** low.
2. **Confidence:** medium. The unconditional call, the debounce, the worker, the mount conditions of the two chips and the per-instance worker were read. No run count or timing was taken: the cost is theoretical.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/ui/useEstimate.ts:51` (`useEstimate`): `useNesting(true)`: always active
   - `src/ui/useNesting.ts:22` (`useNesting`): a worker reference per hook instance
   - `src/ui/useNesting.ts:56` (`useNesting`): the effect re-runs whenever the derived view changes; the run waits 250 ms (line 54) and the cleanup on line 55 cancels a waiting run, so a burst of edits gives one run after the last one
   - `src/ui/useNesting.ts:16` (`useNesting`): the comment still says "while the Sheets tab is open"
   - `src/ui/shell/AppBar.tsx:379` (`AppBar`): the chip is mounted in the bar on the editor page only when the screen is not a phone (`!phone`; the query is on line 294)
   - `src/ui/shell/EditorWork.tsx:590` (`EditorWork`): the compact chip is mounted only on a phone (`phone` on line 588; the same media query, line 215): the two chips exclude each other, so at most one is mounted
   - `src/ui/Optimizer.tsx:60` (`useOptimize`): a second copy of the worker run (debounce, request number, fallback) for the optimizer page
   - `src/ui/useNesting.ts:27` (`useNesting`): no run while the view has an error diagnostic (`blocked`, line 24)
   - `packages/nesting/src/client.ts:8` (`createNestWorker`): the layout runs in a Web Worker
   - `src/ui/useNesting.ts:29` (`useNesting`): on the main thread, inside the timeout: `view.jobs()` builds the jobs
   - `src/ui/useNesting.ts:32` (`useNesting`): on the main thread: a state change to `running`, and another on line 35 when the result arrives, each re-rendering the hook's consumer
   - `src/ui/useNesting.ts:49` (`useNesting`): where a worker cannot be made, `nest` runs for every job on the main thread
   - `src/ui/useEstimate.ts:93` (`useEstimate`): the shopping list is made again when the sheet counts change (`sheets` in the dependency list on line 110): a second derived pass per settled edit
   - `src/ui/Sheets.tsx:19` (`Sheets`): a second hook instance, with its own worker, while the Sheets tab is mounted; the Shopping tab (`src/ui/Shopping.tsx:108`) and the client print sheet (`src/ui/PrintClient.tsx:24`) add one each through `useEstimate`
4. **Files and symbols:** `src/ui/useEstimate.ts`, `src/ui/useNesting.ts`, `src/ui/shell/AppBar.tsx`, `src/ui/shell/EditorWork.tsx`, `src/ui/Optimizer.tsx`, `packages/nesting/src/client.ts`, `src/ui/Sheets.tsx`. Symbols: `useEstimate`, `useNesting`, `AppBar`, `EditorWork`, `useOptimize`, `createNestWorker`, `Sheets`.
5. **Root cause:** The estimate needs sheet counts, and the only source of sheet counts is the full nesting run; the hook that was written for an open tab was reused with `active` fixed to true.
6. **Affected functionality:** The price and sheet estimate in the editor; the Sheets results; the optimizer page.
7. **Architectural consequences:** Verified by reading: while the editor is open and the view has no error, each settled change of the derived view (250 ms after the last one) starts one layout job per mounted consumer of `useNesting`. On one screen that is one job for the chip, because the bar chip and the compact chip exclude each other by the phone media query; a second, third or fourth worker runs the same jobs only while the Sheets tab, the Shopping tab or the client print sheet is mounted as well. The layout itself is off the main thread. What stays on the main thread per run: building the jobs, two state changes, and the shopping list and estimate made again when the sheet counts arrive; without a worker, the whole layout. Theoretical: background CPU on a phone after each settled edit. Nothing was measured, so this is a candidate for measurement more than a proven cost. The stale comment is a small documentation defect.
8. **Recommended correction:** No RC or AD covers this. First measure (on the user's request, toggle `browser-on-demand`): runs per settled edit, their duration, and the main-thread time of the parts named above, on a mid-size project (MU-24). If it matters: share one nesting result per derived view (the same memo idea as `src/store/useView.ts:129`) so the chip and the Sheets tab use one run, and fix the comment. Deferring the shopping-list recompute that the result triggers (`useDeferredValue` is used once in `src`, at `src/ui/wizardParts.tsx:546`, and nowhere on the edit path) is a separate, conditional item of MU-25: the saving is unmeasured and the estimate would show the earlier value for one more render. The two copies of the worker run (BLOAT-019) can share one helper at the same time.
9. **Alternatives:** (a) Do nothing: the cost is unknown until measured; the comment stays wrong. (b) Compute the estimate from a cheaper sheet-count bound instead of a full layout: changes what the estimate shows, so it is a product decision. (c) Run only while the chip is visible: saves nothing while the editor page is open, which is where the chip shows.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** At most one layout run per settled edit instead of one per mounted consumer (theoretical; it differs from today only while a second consumer is mounted); a correct comment.
13. **Testing requirements:** A hook test that two mounted consumers of the same view start one worker job; the existing nesting golden (`tests/nesting-golden.test.ts:1`) keeps the results fixed.
14. **Depends on:** none.

Scores (judgement): maintainability 2, complexity 2, testability 1, coupling 2, bloat 2, performance 3; total 1.90. Still the finding whose largest score is performance, lowered from 6 in review pass 4: the run is debounced by 250 ms, the layout itself runs in a worker, and on one screen only one estimate chip is mounted, so the correction (one shared run per derived view) saves a second worker run only while the Sheets tab, the Shopping tab or the client print sheet is mounted beside the chip, plus whatever the main-thread parts cost (building the jobs, two state changes per run, the shopping list made again). None of this was timed. The performance score is a ceiling on an unmeasured effect, not a measured saving.

### AUD-007

**Core modules hold state that the UI writes: the wizard's offered boards (set during render) and the catalog safety flag (set at import)**

Rank 10 of 34. Candidates: none. Decisions: AD-05.

1. **Severity:** medium.
2. **Confidence:** high. Both writers and both readers were read in this batch.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/core/wizard/steps.ts:145` (`offered`): module variables for the offered boards, their default and a version counter (lines 145 to 147)
   - `src/ui/wizardParts.tsx:702`: a `useMemo` used for its side effect
   - `src/ui/wizardParts.tsx:705`: `setWizardBoards(...)` called during render
   - `src/core/wizard/engine.ts:208` (`check`): the core check memo is keyed by `boardsVersion()`: its answer depends on who called the setter last
   - `src/core/catalog/types.ts:141` (`safetyConfirmed`): module variable read by catalog availability
   - `src/ui/Catalog.tsx:46`: set at module evaluation from localStorage
4. **Files and symbols:** `src/core/wizard/steps.ts`, `src/ui/wizardParts.tsx`, `src/core/wizard/engine.ts`, `src/core/catalog/types.ts`, `src/ui/Catalog.tsx`. Symbols: `offered`, `check`, `safetyConfirmed`.
5. **Root cause:** Two inputs that belong to the caller (which boards the wizard may offer, whether the user confirmed the safety note on this device) were added as module state in core instead of as arguments, because the functions that read them are called from many places.
6. **Affected functionality:** The New-piece wizard (both variants), catalog availability of safety-regulated items.
7. **Architectural consequences:** Verified by reading: `src/core` is not pure in these two places, against the layout statement in CLAUDE.md; a core function's result depends on call history, and one writer runs inside render (a side effect in `useMemo`, which React may run more than once). Theoretical: a test or a second screen that calls the wizard engine without the setter gets the built-in boards; the safety flag depends on `src/ui/Catalog.tsx` having been imported.
8. **Recommended correction:** AD-05 choice B, opportunistically: pass the offered boards and the safety confirmation as arguments (or one explicit context object) from the caller; for the wizard after the variant decision of AUD-025, for the flag with the next catalog change. No RC covers it.
9. **Alternatives:** (a) Do nothing: the cost is two documented exceptions to core purity and a render-time side effect. (b) Keep the module state but move the writer out of render into an effect or the dialog's open handler: removes the React hazard, keeps the hidden input. (c) A core-level context object created per session: more structure than two values need.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** Core functions depend only on their arguments again; the wizard engine can be tested without priming module state.
13. **Testing requirements:** Before the change: wizard engine tests that fix the offered boards explicitly and assert `check` and the built design for the same answers under two board lists; a catalog test for a safety-regulated item with the flag on and off. After: the same assertions with arguments.
14. **Depends on:** AUD-025.

Scores (judgement): maintainability 5, complexity 3, testability 6, coupling 6, bloat 1, performance 0; total 4.05. Coupling and testability gain most (a hidden cross-layer input becomes an argument); the code volume barely changes.

### AUD-008

**Sixteen core files form one allowed import-cycle group while the written architecture says they import one way**

Rank 8 of 34. Candidates: RC-23, RC-22, RC-20, RC-21. Decisions: AD-03, AD-04.

1. **Severity:** medium.
2. **Confidence:** high. The closing imports of the three value cycles and the guard's allow-list were read. The cycle sets were recomputed in review pass 3 from `data/dependency-graph.json` with `python3 -I tools/architecture-audit/closure.py --scc`: three value cycles of 5, 5 and 3 files, one 16-file group when type edges count (the guard counts them), and `src/core/design.ts` in none.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `tests/core-boundary.test.ts:300` (`ALLOWED_CYCLES`): one allowed group of sixteen files (lines 304 to 319)
   - `tests/core-boundary.test.ts:405`: the guard passes when every cycle found is exactly an allowed group
   - `src/core/projectMove.ts:3`: move imports `pruneCommon` (and `pruneConnections`, `pruneShared` on lines 4 and 5): closes the move and selection cycle
   - `src/core/common.ts:9`: common panels import `placeItem`
   - `src/core/shared.ts:12`: shared panels import `placeItem`
   - `src/core/projectPlace.ts:18`: placement imports common and shared panels back (lines 18 and 19)
   - `src/core/projectProfiles.ts:27`: profiles import the project model builder
   - `src/core/projectWorktops.ts:32`: worktops import `materialKey` from the project model
   - `src/core/variables.ts:22`: variables import `requestName` from worktops
   - `docs/architecture.md:90`: "import each other one way (Doc ← Place ← Move ← Runs ← Model)"
4. **Files and symbols:** `tests/core-boundary.test.ts`, `src/core/projectMove.ts`, `src/core/common.ts`, `src/core/shared.ts`, `src/core/projectPlace.ts`, `src/core/projectProfiles.ts`, `src/core/projectWorktops.ts`, `src/core/variables.ts`, `docs/architecture.md`. Symbols: `ALLOWED_CYCLES`.
5. **Root cause:** The project model was split from one file into many (the barrel `src/core/project.ts` remains) without separating shared leaves first: document types, small helpers (`materialKey`, `requestName`) and the prune functions sit in files that also import their consumers. The guard records the result as an allowance instead of a direction.
6. **Affected functionality:** No behaviour. Affects the ability to layer, test in isolation or extract the project model (ADR-279 packages).
7. **Architectural consequences:** Verified by reading: the guard cannot detect a new back edge inside the group, because the group is allowed as a whole; the sentence in `docs/architecture.md` is false. Theoretical: module evaluation order inside a value cycle is fragile for top-level code; a package cut of the kernel needs the type join broken first (AD-04).
8. **Recommended correction:** AD-03 choice B, cycle part, in the order RC-23 (make `src/core/projectDoc.ts` a type leaf), then RC-22 (move the cheap back edges of the model cycle: `materialKey`, `requestName`, the output functions), each with the guard's allow-list edited in the same change. RC-22 needs RC-23 first for its effect on the guard's group. RC-20 and RC-21 are do-nothing: placement with shared and common panels is one algorithm, and no consumer needs a member of the move group alone. The id leaf (RC-15 step 1) is not part of this correction: `src/core/design.ts` is in no cycle; its reason is fan-in and is AUD-035.
9. **Alternatives:** (a) Do nothing: the cost is a guard that only freezes the knot, and a false sentence in the architecture document (corrected under AUD-026 either way). (b) Break all three value cycles: RC-20 and RC-21 show this would replace visible imports with parameters for no consumer. (c) Extract the kernel as a workspace package now: AD-04 chooses not to; one ADR per package would be needed (ADR-279).
10. **Effort:** M.
11. **Migration risk:** low.
12. **Expected benefit:** A smaller allowed group. Computed with `python3 -I tools/architecture-audit/closure.py --scc`, which changes the edges as the candidates describe and changes no code: after RC-23 the 16-file group falls apart into the three value cycles (5, 5 and 3 files; `projectDoc`, `compat` and `sizeLock` are in none); after RC-23 and RC-22 the groups are 5, 3 and 3. RC-22 without RC-23 leaves groups of 12 and 3 under the guard's rule. Theoretical until the guard runs on changed code. The guard then fails on new back edges in the freed files, and the architecture sentence can be made true.
13. **Testing requirements:** None new for moves behind the barrel: `pnpm typecheck`, the cycle guard (edited to the smaller group in the same change) and `tests/project-rows-golden.test.ts:87` prove it. The model golden of AUD-023 is not required for these moves.
14. **Depends on:** none.

Scores (judgement): maintainability 6, complexity 5, testability 3, coupling 7, bloat 1, performance 0; total 4.25. Mostly a coupling and maintainability gain; behaviour and tests stay as they are, and two of the three cycles are left alone by design.

### AUD-009

**Layer directions that hold today are not enforced for `src/store`, `src/persist`, `src/online` and `src/shared`**

Rank 17 of 34. Candidates: none. Decisions: AD-01.

1. **Severity:** medium.
2. **Confidence:** high. The lint blocks and both scans' rule functions were read. That the directions hold today was recomputed in review pass 3 from the edges of `data/dependency-graph.json` (production files): 0 edges of any kind from `src/store` to `src/ui` or `src/viewer`, from `src/persist` to `src/store`, `src/ui`, `src/viewer` or `src/online`, from `src/online` to `src/store`, `src/ui` or `src/viewer`, and from `src/shared` to anything.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `eslint.config.js:61`: lint blocks name `src/core`, the two packages, the app layers for deep package imports, and `src/viewer` (lines 61 to 75)
   - `eslint.config.js:72`: the app-layer block lists `ui, store, persist, viewer, online`; `shared` is absent, and the block restricts only deep package imports
   - `tests/core-boundary.test.ts:50` (`violation`): the scan's rules: core, deep package imports, viewer to ui (lines 56 to 67); no case for store, persist, online or shared
   - `tests/layering.test.ts:55` (`violation`): a second scan, rule 1: `src/ui` may not import `src/persist/db`
   - `tests/layering.test.ts:57` (`violation`): rule 2: no file outside `src/persist` may import the raw `db` handle (lines 57 to 62)
   - `tests/layering.test.ts:63` (`violation`): rule 3: `src/persist` may not import React
   - `tests/layering.test.ts:82`: its second test: `src/viewer` imports nothing from `src/persist`
4. **Files and symbols:** `eslint.config.js`, `tests/core-boundary.test.ts`, `tests/layering.test.ts`. Symbols: `violation`.
5. **Root cause:** Boundary rules were added one incident at a time (core purity, packages, viewer to ui, ui to the database); the directions nobody has broken yet were never written as rules.
6. **Affected functionality:** No behaviour today. Affects every future import between the app layers.
7. **Architectural consequences:** Verified by reading: nothing fails if `src/store` imports `src/ui`, if `src/persist` or `src/online` imports the store or the UI, or if `src/shared` imports the app (ADR-219 states that last rule). The persist and viewer sides are partly covered by `tests/layering.test.ts`: the UI cannot import `src/persist/db`, nobody outside `src/persist` can import the raw database handle, `src/persist` cannot import React, and the viewer cannot import `src/persist`. None of those four is one of the missing directions. The first wrong import would land unnoticed and each later one makes the direction harder to restore.
8. **Recommended correction:** AD-01 choice B: add the four cases to the existing scan (`tests/core-boundary.test.ts`) and the matching `no-restricted-imports` patterns to `eslint.config.js`, with one planted import per case in the scan's self-test. No RC is involved.
9. **Alternatives:** (a) Do nothing: no cost was measured today (there is no such edge to fix); the cost would arrive with the first wrong import. (b) Only the scan, no lint: enforced in CI but not in the editor. (c) Workspace packages or a dependency tool as the boundary: far more machinery; no new dependency is allowed by the audit's terms.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** Four true statements become failing tests at the cost of a few lines in two files that already hold such rules.
13. **Testing requirements:** The scan's self-test gains one planted violation per new case; no characterization test is needed because no production code changes.
14. **Depends on:** none.

Scores (judgement): maintainability 6, complexity 1, testability 3, coupling 7, bloat 0, performance 0; total 3.35. A pure enforcement change: coupling and maintainability protection, nothing simplified or removed.

### AUD-010

**Two re-exports in `src/ui` create dependencies that are not real (the missing feature folders are a separate matter, left as they are by AD-02)**

Rank 19 of 34. Candidates: RC-06, RC-02. Decisions: AD-02.

1. **Severity:** low.
2. **Confidence:** high. Both re-exports were read; the importer count of `src/ui/Dialogs.tsx` was made with `git grep` in this batch (22 import lines). That 21 of them use only the shell is a stage 3 (S3-A) statement not re-checked importer by importer.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/ui/Dialogs.tsx:44`: `export { Dialog }`: the modal shell re-exported from a file of concrete dialogs
   - `src/ui/Project.tsx:2247`: `export * from './RoomDrawings'`: a whole-module re-export from the project panel file
   - `src/ui/Dialog.tsx:37` (`Dialog`): the generic shell looks up the editor's `#sheet-slot` element (see AUD-011)
4. **Files and symbols:** `src/ui/Dialogs.tsx`, `src/ui/Project.tsx`, `src/ui/Dialog.tsx`. Symbols: `Dialog`.
5. **Root cause:** `src/ui` is a flat directory (plus `shell/` and `info/`) where features are file-name groups; when files were split, the old import paths were kept alive with re-exports instead of updating importers.
6. **Affected functionality:** No behaviour. Affects the measured fan-in of two hotspot files and what a reader concludes from the import graph.
7. **Architectural consequences:** Verified by reading: importers of the generic dialog shell depend on a file of unrelated dialogs, and importers of room drawings can reach them through the project panel. The dependency graph therefore overstates how central `src/ui/Dialogs.tsx` is. The missing feature folders themselves have a small measured cost (AD-02); changing them is not part of this finding.
8. **Recommended correction:** Two parts, kept apart. (1) The correction: RC-06 (verdict reduces: importers of the shell import `src/ui/Dialog.tsx` directly, then the re-export is deleted) and the re-export part of RC-02. The scores, the effort and the risk of this finding describe this part only. (2) Not a correction: `src/ui` has no feature folders. AD-02 chooses to leave that (its measured cost is small); it is the context in which the two edges appeared, and this finding does not ask to change it.
9. **Alternatives:** (a) Do nothing: the cost is a false hotspot and two import paths for the same thing. (b) Feature folders with one public index each and an allow-list: AD-02 rejects it; editor, project and room are one screen and would need wide indexes. (c) Only a lint rule against new imports of the re-exports: stops growth, keeps the edges.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** Fewer edges into a high-churn file; importers name what they use.
13. **Testing requirements:** None new: an import-path change is proved by `pnpm typecheck`, `pnpm lint` and the find-it suite.
14. **Depends on:** none.

Scores (judgement): maintainability 4, complexity 3, testability 2, coupling 5, bloat 2, performance 0; total 2.95. A small, mechanical coupling reduction; little effect elsewhere. Performance 0 (was 1 before review pass 4): removing two re-exports changes no work at run time, and no change of chunk content was shown.

### AUD-011

**Editor components coordinate through untyped runtime channels: a window event, DOM ids, classes and labels, module flags and listener order**

Rank 22 of 34. Candidates: RC-03, RC-04. Decisions: AD-11, AD-19, AD-16.

1. **Severity:** medium.
2. **Confidence:** medium. Each channel's producer and consumer lines were read. Counted with `git grep` in review pass 3: 23 lines in 21 files of `src` test for `'Escape'`, and 16 lines register a `keydown` listener with `addEventListener`. How many distinct handlers that makes, and the order in which they run, was not established. What breaks is derived from the code; nothing was run, so every breakage statement is theoretical.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/ui/CanvasEditor.tsx:407` (`LENS_EVENT`): `'fb:lens'`: a window `CustomEvent` as the request channel (dispatch at line 411, listener at line 422)
   - `src/ui/CanvasEditor.tsx:428` (`controlByLabel`): the control to focus is found by the visible, translated text of its `<label>`
   - `src/ui/Dialog.tsx:37` (`Dialog`): `document.getElementById('sheet-slot')`
   - `src/ui/Dialog.tsx:38` (`Dialog`): and `slot.closest('main')?.hidden === false`
   - `src/ui/shell/EditorWork.tsx:480` (`EditorWork`): the element that owns that id
   - `src/ui/shell/EditorWork.tsx:283` (`EditorWork`): the results panel is found by `querySelector('.output')`
   - `src/ui/CanvasEditor.tsx:369`: the selected part is found by `querySelector('.selected')` (with a `MutationObserver` at line 98)
   - `src/ui/editorShortcuts.ts:11`: "a dialog is open" is `document.querySelector('dialog[open], details.more[open]')`
   - `src/ui/shell/EditorWork.tsx:298` (`EditorWork`): the same DOM test in the Escape handler, registered in the capture phase at line 304
   - `src/ui/Inspector.tsx:419`: the settings editor is found by a CSS path
   - `src/store/uiStore.ts:188` (`keepSheetClosed`): a one-shot module flag
   - `src/ui/shell/EditorWork.tsx:373` (`EditorWork`): read and cleared during render (`takeKeepSheetClosed()` inside the branch at line 370)
   - `src/store/pieceListStore.ts:36` (`viewHit`): a hit-test function registered in a module variable by the 3D view and called by the piece-list drag
4. **Files and symbols:** `src/ui/CanvasEditor.tsx`, `src/ui/Dialog.tsx`, `src/ui/shell/EditorWork.tsx`, `src/ui/editorShortcuts.ts`, `src/ui/Inspector.tsx`, `src/store/uiStore.ts`, `src/store/pieceListStore.ts`. Symbols: `LENS_EVENT`, `controlByLabel`, `Dialog`, `EditorWork`, `keepSheetClosed`, `viewHit`.
5. **Root cause:** The editor shell, the phone card and the dialogs grew as separate components with no shared coordinator for "open this, focus that, is something modal open"; each new need took the nearest global (the window, the DOM, a module variable) instead of a typed store field or prop.
6. **Affected functionality:** The phone canvas editor's card and focus jumps, dialogs shown in the phone sheet, the results lens, keyboard shortcuts and Escape, the piece-list drag onto the plan and 3D view.
7. **Architectural consequences:** Verified by reading: none of these contracts is visible to the type checker or to the import graph, and no contract test was found for them (S3-A, re-checked here only for the lens event: no vitest test of `openLens` with a mounted listener was found). Theoretical: a relabelled or retranslated field stops receiving focus; a class rename in `src/styles.css` desynchronises the lens or the card; a dialog built without `dialog[open]` lets shortcuts through; the module flag read in render behaves differently when a render runs twice (`StrictMode` is on at `src/main.tsx:38`); the Escape handling (23 lines that test for the key, 16 `keydown` listeners) depends on capture and registration order.
8. **Recommended correction:** The same position as [architecture-target.md](architecture-target.md) section 5 and AD-11: the channels stay, as named contracts. Each has one producer and one consumer, no failing case was found in the documents read, and the code read gives no reason to replace them. (1) Write them down in `docs/architecture.md` (AD-19): the `fb:lens` window event, the `#sheet-slot` lookup, focus by label text, the `dialog[open]` test and the Escape order. (2) Add one contract test per channel that jsdom can see (AD-16): `openLens` with a mounted `useLensRequests` focuses the named control (the lens test of RC-04); a dialog opened while the sheet slot is shown renders inside it; a shortcut is ignored while a dialog is open. (3) One channel is replaced, as the target already says: the keep-sheet-closed module flag, which is read and cleared during render, becomes an argument of the action that makes the selection, inside RC-03 (AUD-027) and not before it. Replacing the window event, the slot id or the label lookup with store fields, refs or keys is not recommended: it would add a mechanism without removing a measured problem. Do not build a general event bus.
9. **Alternatives:** (a) Do nothing: the cost is that six silent contracts stay silent; each has broken nothing that is recorded in the repository documents read. (b) Replace the channels: store fields for the lens request and the flag (the store already has a request counter, `sheetAsk`, read at `src/ui/shell/EditorWork.tsx:320`), a ref or context for the sheet slot, a stable key for focus targets. This was the recommendation before review pass 3; it is typed and testable, but it changes three working mechanisms for no measured defect, and the target keeps them. (c) A central command or event bus for the editor: a new abstraction for a handful of requests; section 20 of [requirements.md](requirements.md) ("Prefer simplification over new abstraction") speaks against it.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** The contracts between editor parts are written down and a broken one fails a test; a render no longer has a side effect on module state once the flag is an argument.
13. **Testing requirements:** The contract tests are the correction; each is written against the unchanged code. Layout-bound parts (the class queries `.output` and `.selected`) cannot be pinned in jsdom: only the on-request browser scripts see them, and no CI job runs those (ADR-015; see Retired ids). The flag change is covered by the hook test of RC-03.
14. **Depends on:** none.

Scores (judgement): maintainability 4, complexity 1, testability 6, coupling 2, bloat 0, performance 0; total 2.70. Documentation and protection: the contracts become written and tested, which is mostly a testability and maintainability gain. Only one channel is removed, so coupling and complexity barely move. Re-scored in review pass 3 when the recommendation changed from replacing the channels to documenting them.

### AUD-012

**Edit refusals travel as translated sentences that the UI recognises with regular expressions; some refusals are dropped**

Rank 9 of 34. Candidates: none. Decisions: AD-13.

1. **Severity:** medium.
2. **Confidence:** high. Producer, carrier and consumer lines were read in this batch. Where the three sentences are produced inside `resizeBlocked` was read only at its signature.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/store/designStore.ts:162` (`commit`): a refusal is stored as `notice` text
   - `src/store/designStore.ts:163` (`commit`): and also returned as the same string
   - `src/store/designStore.ts:334` (`commitProject`): the project path stores the refusal text the same way
   - `src/core/sizeLock.ts:101` (`resizeBlocked`): core returns `string | null`: the sentence is the only reason value
   - `src/ui/Inspector.tsx:201` (`isSizeLockRefusal`): the UI rebuilds three `t()` templates (lines 203 to 205) into regular expressions (line 211)
   - `src/ui/Inspector.tsx:225` (`SizeLockNote`): and filters the shared notice with them
   - `src/store/designRoomActions.ts:45` (`placeAt`): a move refused with `res.reason` is dropped with no notice
   - `src/store/designStore.ts:583` (`addPiece`): the result of `commitProject` is ignored
   - `src/ui/shell/MoreMenu.tsx:205`: a second, differently shaped notice channel (`useUi.setNotice({ ok, text })`)
4. **Files and symbols:** `src/store/designStore.ts`, `src/core/sizeLock.ts`, `src/ui/Inspector.tsx`, `src/store/designRoomActions.ts`, `src/ui/shell/MoreMenu.tsx`. Symbols: `commit`, `commitProject`, `resizeBlocked`, `isSizeLockRefusal`, `SizeLockNote`, `placeAt`, `addPiece`.
5. **Root cause:** A refusal has no type: core returns a sentence, the store stores the sentence, and a consumer that needs to know the kind of refusal has only the text to inspect. The single `notice` field is shared by lock refusals, held bindings, refused moves and plan notices (the comment at `src/ui/Inspector.tsx:224` says so).
6. **Affected functionality:** Size-lock and construction-lock refusals in the piece editor, binding holds, refused moves, the note under the size fields.
7. **Architectural consequences:** Verified by reading: the match is built from the same translation templates in the shown language, so a translation does not break it; a refusal sentence reworded in core without the same change to the three templates, or a fourth refusal form, stops matching and the note then shows without the reason (theoretical, not run). One refused action gives the user no message at all (`placeAt`), which sits uneasily with ADR-008's "never clamped silently"; whether that drop is intended was not found in the repo documents read.
8. **Recommended correction:** AD-13 choice B (low priority): return and store the reason as a value beside the text (a small union such as `{ kind: 'size-lock' | 'lock' | 'kit' | 'binding' | 'move', text }`), let `SizeLockNote` test the kind, delete the regular-expression matcher, and decide per dropped result whether a notice is due. This is store and UI state, not the design document, so no ADR is needed; a change to core return types stays inside `src/core/sizeLock.ts` and its callers.
9. **Alternatives:** (a) Do nothing: the cost is a string contract across three layers that only a reader can see. (b) Keep the text and add a test that every sentence `resizeBlocked` can return matches `isSizeLockRefusal` in both UI languages: pins the contract cheaply, keeps the matcher. (c) Model refusals as diagnostics with codes (ADR-008 style): the most uniform, but touches the diagnostics model and would need an ADR.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** A typed reason replaces a text contract and about fifteen lines of matcher; silent drops become a visible decision.
13. **Testing requirements:** Before: a table test that each refusal form of `resizeBlocked` (three templates) is recognised by the note, in English and Russian; `tests/size-lock-note.test.tsx:1` already imports the Inspector for this note. After: the same table on the kind.
14. **Depends on:** none.

Scores (judgement): maintainability 5, complexity 4, testability 5, coupling 5, bloat 3, performance 0; total 4.10. Even, moderate gains: a string contract becomes a type and a matcher is deleted.

### AUD-013

**Project panel ids are composite strings (`<item id>:<panel id>`) that the 3D view takes apart with `split(':')`**

Rank 25 of 34. Candidates: none. Decisions: none.

1. **Severity:** low.
2. **Confidence:** high. Producer and all five consumer lines were read; the consumer count was made with `git grep` (five lines, all in `src/viewer`).
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/core/projectPlace.ts:255` (`placeItem`): the id is the item id, a colon, then the panel id
   - `src/core/projectPlace.ts:256` (`placeItem`): `nodeId` built the same way
   - `src/viewer/Viewer3D.tsx:123`: `p.nodeId.split(':')[0]`
   - `src/viewer/ViewerScene.tsx:1541`: selection test by the split id
   - `src/viewer/ViewerScene.tsx:1591`: `toggleItem(p.nodeId.split(':')[0])`
   - `src/viewer/ViewerScene.tsx:1592`: `tapItem(...)` the same way
   - `src/viewer/ViewerScene.tsx:1595`: the drag press the same way
   - `src/core/design.ts:28` (`newId`): generated ids are eight characters of a UUID or base-36 text, so they hold no colon
4. **Files and symbols:** `src/core/projectPlace.ts`, `src/viewer/Viewer3D.tsx`, `src/viewer/ViewerScene.tsx`, `src/core/design.ts`. Symbols: `placeItem`, `newId`.
5. **Root cause:** The placed model flattens item and panel into one string id and exports no function or field to recover the owning item, so each consumer re-derives it from the format.
6. **Affected functionality:** Selecting, toggling and dragging a project piece from the 3D view.
7. **Architectural consequences:** Verified by reading: the separator is a contract between core and the viewer that no type states. Generated ids cannot contain a colon; whether validation rejects a colon in an imported document's item id was not found (a search of the two validators for such a check found nothing; not read line by line). Theoretical: an imported item id with a colon, or a changed separator, would select the wrong piece or none.
8. **Recommended correction:** No RC or AD covers this. Export one function from core (for example `itemOf(nodeId)`) next to the producer and use it at the five sites; or carry `itemId` as a field on the placed panel. The second option changes the model shape and would need an ADR (ADR-011), so prefer the function.
9. **Alternatives:** (a) Do nothing: the cost is five copies of a format assumption; no failure is recorded. (b) Validate that item ids contain no colon at import: closes the theoretical hole, keeps the copies. (c) A field on the model: needs an ADR.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** The format has one owner; the viewer stops knowing it.
13. **Testing requirements:** A core unit test for the helper (round trip with `placeItem`), and a validation test for an imported id that contains the separator, written first to record today's behaviour.
14. **Depends on:** none.

Scores (judgement): maintainability 3, complexity 2, testability 2, coupling 4, bloat 1, performance 0; total 2.25. Small and local: mainly a coupling fix between core and the viewer.

### AUD-014

**The "errors block export" rule is written out at five blocking gates and one warning in the UI while the core predicate has no production caller; the document files are not gated**

Rank 7 of 34. Candidates: RC-08. Decisions: AD-12.

1. **Severity:** medium.
2. **Confidence:** high. Every site was read, and the list was made with `git grep -n "severity === 'error'" -- src packages` in review pass 3; the absence of a production caller of `hasErrors` was confirmed with `git grep`.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/core/build.ts:276` (`hasErrors`): the predicate; its only importers are `tests/core.test.ts:2` and `tests/wizard.test.ts:4`
   - `src/ui/Output.tsx:138`: blocking gate 1, on the merged view: `disabled={blocked}` at lines 166, 188 and 198
   - `src/ui/Shopping.tsx:197`: blocking gate 2, on the merged view (lines 257 and 278)
   - `src/ui/Assembly.tsx:188`: blocking gate 3, on the main view (line 273)
   - `src/ui/useNesting.ts:24` (`useNesting`): blocking gate 4, on the merged view: no layout run starts (line 27)
   - `src/ui/shell/MoreMenu.tsx:59`: blocking gate 5, on the piece model
   - `src/ui/ShareDialogs.tsx:282`: the one warning: the same test shows a note about a shared design and blocks nothing
   - `src/ui/ReviewPack.tsx:80`: a counter, not a gate: the number of errors for a note (line 136)
   - `src/ui/shell/MoreMenu.tsx:192`: the project JSON file: no gate
   - `src/ui/shell/MoreMenu.tsx:224`: the design JSON file: no gate
   - `src/ui/shell/MoreMenu.tsx:242`: front-view SVG: `disabled={blocked}`; the Fusion script the same at line 254
   - `src/ui/Output.tsx:39`: counter: errors and warnings of the results header
   - `src/ui/CatalogPage.tsx:82`: counter: errors of a catalog variant's built model
   - `src/ui/Inspector.tsx:404`: counter: errors and warnings of the open piece
   - `src/ui/ShareDialogs.tsx:285`: counter: the number inside the warning
   - `src/ui/shell/checkCounts.ts:15` (`useCheckCounts`): counter: the shell's error count, as a stable selector
4. **Files and symbols:** `src/core/build.ts`, `src/ui/Output.tsx`, `src/ui/Shopping.tsx`, `src/ui/Assembly.tsx`, `src/ui/useNesting.ts`, `src/ui/shell/MoreMenu.tsx`, `src/ui/ShareDialogs.tsx`, `src/ui/ReviewPack.tsx`, `src/ui/CatalogPage.tsx`, `src/ui/Inspector.tsx`, `src/ui/shell/checkCounts.ts`. Symbols: `hasErrors`, `useNesting`, `useCheckCounts`.
5. **Root cause:** ADR-008's rule has no single enforcement point: each output surface was built with its own inline test, and the helper written for it in core was never adopted.
6. **Affected functionality:** Cut list and print outputs, shopping list, assembly sheet, sheet layouts, the Files menu (SVG, Fusion script, JSON files), the review pack, shared designs.
7. **Architectural consequences:** Two words are used with one meaning each. A **gate** is a yes-or-no test, "is there any diagnostic of severity error", whose result disables an output or shows a warning: six sites, of which five block (cut list and prints, shopping list, assembly sheet, sheet layout, the piece's SVG and Fusion files) and one only warns (the shared design dialog). A **counter** is a number of errors shown to the user: six sites, none of which blocks anything. Verified by reading: a new output surface gets the rule only if its author copies the expression; the copies test different objects (merged view, main view, piece model). The `MoreMenu` copy tests the piece model, but its two gated buttons render only outside a project (`src/ui/shell/MoreMenu.tsx:220`), where the piece model is the right object, so no wrong result was found there. The design and project JSON files are downloadable with errors; the menu labels them "to open on another device" (`src/ui/shell/MoreMenu.tsx:210`), and whether they count as export under ADR-008 is not found in the repo documents read. That is a question for the user, not a defect stated here.
8. **Recommended correction:** AD-12 choice B, RC-08 (verdict reduces): one predicate in core (keep `hasErrors`, add the merged-view form if needed), called by the six gate sites (the five blocking gates and the warning). The six counters are left as they are: a count is not this predicate and blocks nothing. Add one table test that, with an error in the open piece and in the open project, each export, print and share control is disabled or carries the note. Record the user's answer on the JSON files beside the test.
9. **Alternatives:** (a) Do nothing: the cost is a hard rule enforced by copy and paste, and a dead helper. (b) Only the table test over today's copies: pins behaviour without touching code. (c) A single export service that every output goes through and that refuses on errors: a stronger boundary than six one-line tests need (AD-12 weighs and rejects it).
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** One enforcement point for a hard rule; the test-only helper gets production callers; a new output surface is covered by the table.
13. **Testing requirements:** The table test first, against the unchanged code (it must pass before and after). `tests/prints-exports-ui.test.tsx:1` covers some of the blocking through the app today.
14. **Depends on:** none.

Scores (judgement): maintainability 6, complexity 4, testability 6, coupling 4, bloat 4, performance 0; total 4.50. A hard rule gets one owner and a test: good maintainability and testability for a small change; some duplicate lines go.

### AUD-015

**"Save a new document, then open it" is written out at twelve UI sites: nine for a project, three for a piece**

Rank 3 of 34. Candidates: RC-09. Decisions: AD-06.

1. **Severity:** medium.
2. **Confidence:** high. All twelve sites were read at the baseline in review pass 3, the two piece sites that the first version took from the workflow catalogue included, and the list was made with `git grep -n "saveProject(\|saveDesign(" -- src`. The statement is about the code as written, so it follows from reading alone.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/ui/shell/ProjectsPage.tsx:122`: project site 1: new project (made at line 119), saved, opened at line 127, own error text
   - `src/ui/shell/ProjectsPage.tsx:167`: project site 2: a fresh project after deleting the open one (line 165), opened at line 172
   - `src/ui/Dialogs.tsx:106`: project site 3: new project (line 104) with a `saving` latch, opened at line 113
   - `src/ui/Dialogs.tsx:237`: project site 4: project from a template, kept for a retry (line 236), opened at line 240
   - `src/ui/ProjectTemplates.tsx:404`: project site 5: project from a template, opened through `useDesign.getState()` at line 406
   - `src/ui/WallFill.tsx:199`: project site 6: wall fill, opened at line 200
   - `src/ui/RoomFill.tsx:393`: project site 7: room fill, opened at line 394
   - `src/ui/History.tsx:312`: project site 8: a version restored as a new project (copy made at line 305), opened at line 313
   - `src/ui/shell/importFile.ts:101` (`importDocument`): project site 9: an imported project with a new id, opened at line 102
   - `src/ui/shell/importFile.ts:105` (`importDocument`): piece site 1: an imported piece with a new id, then `load(copy)` at line 106
   - `src/ui/ShareDialogs.tsx:216`: piece site 2: a shared design saved as a copy, then `load(copy)` at line 217
   - `src/ui/wizardParts.tsx:751`: piece site 3: the wizard's result, then `load` at line 753 (or `addPiece` into the open project at line 752)
   - `src/ui/Variables.tsx:499`: not a site: a project copy is saved and not opened (the user is asked about the set at line 511)
   - `src/ui/shell/importFile.ts:117` (`importDocument`): one `catch` reports any failure after validation as a storage failure
4. **Files and symbols:** `src/ui/shell/ProjectsPage.tsx`, `src/ui/Dialogs.tsx`, `src/ui/ProjectTemplates.tsx`, `src/ui/WallFill.tsx`, `src/ui/RoomFill.tsx`, `src/ui/History.tsx`, `src/ui/shell/importFile.ts`, `src/ui/ShareDialogs.tsx`, `src/ui/wizardParts.tsx`, `src/ui/Variables.tsx`. Symbols: `importDocument`.
5. **Root cause:** There is no workflow function for "make a new document current": the store has `openProject` and `load`, the facade has `saveProject` and `saveDesign`, and each UI entry point composes them itself with its own latch, error text and ordering.
6. **Affected functionality:** New project (two entry points), project from a template (two), wall fill, room fill, deleting the open project, restoring a version as a new project, file import, opening a shared design, the wizard's result.
7. **Architectural consequences:** Verified by reading: the rule "saved before it opens; a failed save opens nothing" (ADR-193, ADR-248, per the comment at `src/ui/shell/ProjectsPage.tsx:120`) is re-implemented per site, with different guards against a double tap and different error handling. The sites that were not in batch S3-A's count of five (wall fill, room fill, version restore, import and the three piece sites) carry the same rule. Theoretical: a new entry point that opens before saving would let autosave race the first save. The second write of a new piece is a different cause and is AUD-034.
8. **Recommended correction:** AD-06 choice B, RC-09 (verdict reduces), with the scope of this finding: one workflow function per document kind in `src/store`, in one module beside the facade. `createAndOpenProject(make)` (proposed) serves the nine project sites; `saveAndLoadDesign(design)` (proposed; its home is the same module, RC-09 and AD-06) serves the three piece sites. Each returns a result that the caller turns into its own message. What differs per site stays in the caller: asking for a name, the in-flight latch, the project kept for a retry, and the wizard's branch that adds the piece to the open project. `src/ui/Variables.tsx:499` is out of scope: it saves and does not open. No ADR is needed.
9. **Alternatives:** (a) Do nothing: the cost is twelve copies of a data-safety ordering. (b) Only the five sites of the first RC-09 (the two in `ProjectsPage`, the two in `Dialogs`, `ProjectTemplates`): smaller, and it leaves seven copies of the same rule, which is why the scope was widened. (c) A command layer between UI and store for every workflow: AD-06 rejects a new layer; the place (`src/store`) already holds two modules of this kind.
10. **Effort:** M.
11. **Migration risk:** low.
12. **Expected benefit:** One implementation of the save-before-open rule per document kind, unit-testable with a failing save.
13. **Testing requirements:** A unit test of each function with a failing save (nothing opens, the result says so) and a succeeding save (opened once, saved once). Through the app today: `tests/find-it/library-saves.test.tsx:1` and the store-level `tests/project-undo.test.ts:1`.
14. **Depends on:** none.

Scores (judgement): maintainability 6, complexity 5, testability 6, coupling 5, bloat 5, performance 0; total 4.95. Removes real duplication on a data-safety ordering: solid gains on five dimensions and no performance effect (the saved write moved to AUD-034). Effort is M, not S: nine UI files change, one site at a time.

### AUD-016

**The 3D view edits the document on more paths than the written exception list names, and two of them build the next document value inside the viewer**

Rank 23 of 34. Candidates: RC-24, RC-26. Decisions: AD-14, AD-19.

1. **Severity:** low.
2. **Confidence:** medium. The two inline edits and the ADR comments in `src/viewer` for the three unlisted paths were read in this batch. The full list of eleven edit paths is from `modules/viewer.md` section 6 and was not re-derived.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `CLAUDE.md:259`: the exception list: ADR-085, ADR-093, ADR-102, ADR-122, ADR-146, ADR-169
   - `src/viewer/wallDrag.ts:10`: Move walls (ADR-308) calls itself "a named exception to ADR-014"; not in the list
   - `src/viewer/ViewerScene.tsx:655`: a display model drags in Move mode (ADR-203); not in the list
   - `src/viewer/Viewer3D.tsx:337`: a catalog item dropped from the piece list lands in 3D (ADR-303); not in the list
   - `src/viewer/modelResize.ts:45`: the viewer builds the next `models` array itself inside `updateProject`
   - `src/viewer/wallPictureDrag.ts:64`: the viewer builds the next room value and calls `setRoom`
   - `docs/architecture.md:23`: "it only places project pieces with Move and Turn"
4. **Files and symbols:** `CLAUDE.md`, `src/viewer/wallDrag.ts`, `src/viewer/ViewerScene.tsx`, `src/viewer/Viewer3D.tsx`, `src/viewer/modelResize.ts`, `src/viewer/wallPictureDrag.ts`, `docs/architecture.md`. Symbols: none named (module-level statements).
5. **Root cause:** Each new 3D interaction was approved by its own ADR and built, but the one sentence that summarises the viewer's contract (in CLAUDE.md and in `docs/architecture.md`) was not kept in step; two interactions reached for the generic `updateProject` and `setRoom` instead of a named action.
6. **Affected functionality:** Editing from the 3D view: moving and turning pieces and models, resizing a model, the height drag, wall pictures, moving walls, dropping a catalog item.
7. **Architectural consequences:** Verified by reading: a reader of the hard rule cannot tell which viewer edits are allowed; `src/viewer` knows two document shapes (project models, wall finish). A search of `src/viewer` for ADR-169 found no mention, which agrees with the stage 2 statement that the listed turn-handle exception has no viewer code. No behaviour is wrong.
8. **Recommended correction:** AD-14 choice A: no code change now; write the contract and the true exception list down (in the document corrected under AUD-026 and, on the user's word, in CLAUDE.md). From AD-14 choice B, only when those files are next changed for a feature: named store actions for the two inline edits (the files are in RC-26, verdict do-nothing; RC-24 and RC-25 are do-nothing too).
9. **Alternatives:** (a) Do nothing at all: the cost is a hard rule whose exception list is wrong. (b) Named actions now for the two inline edits: small, but no CI test renders the viewer, so equivalence would be proved only by on-request browser scripts. (c) A command interface passed to the viewer as props with no store import in `src/viewer`: AD-14 rejects it (30 static edges into `src/store` would become props).
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** The rule and the code say the same thing; later, the viewer stops building document values.
13. **Testing requirements:** None for the documentation change. For the two actions: store-level tests of the new actions (resize one model, set a wall picture's fit) written first; the drag itself can only be checked by the on-request browser scripts, which no CI job runs (ADR-015; see Retired ids).
14. **Depends on:** AUD-026.

Scores (judgement): maintainability 4, complexity 2, testability 2, coupling 4, bloat 0, performance 0; total 2.40. Mostly a documentation and contract gain; code changes are optional and small.

### AUD-017

**The backup's table list is a hand-kept constant: it names 12 of the 16 tables of the current schema**

Rank 20 of 34. Candidates: none. Decisions: AD-16.

1. **Severity:** medium.
2. **Confidence:** medium. Both lists were read and compared in this batch. Whether each of the four omissions is intended is not found in the code comments or tests read; the consequence for a restore was not run (theoretical).
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/core/backup.ts:21` (`BACKUP_TABLES`): the comment says "Every saved table"
   - `src/core/backup.ts:22` (`BACKUP_TABLES`): twelve entries (lines 23 to 34)
   - `src/persist/db.ts:242` (`FurnitureDb`): version 13 declares sixteen tables (lines 243 to 258)
   - `src/persist/db.ts:255` (`FurnitureDb`): `settings`: device settings such as the backup folder handle (comment at `src/persist/db.ts:202`)
   - `src/persist/db.ts:256` (`FurnitureDb`): `accountLinks`: kept apart from documents on purpose (comment at `src/persist/db.ts:218`)
   - `src/persist/db.ts:257` (`FurnitureDb`): `bands`: "the band list the user imported" (comment at `src/persist/db.ts:222`), added in version 12
   - `src/persist/db.ts:258` (`FurnitureDb`): `recentlyDeleted`: added in version 13
   - `src/persist/backup.ts:163`: the backup reads exactly the listed tables
4. **Files and symbols:** `src/core/backup.ts`, `src/persist/db.ts`, `src/persist/backup.ts`. Symbols: `BACKUP_TABLES`, `FurnitureDb`.
5. **Root cause:** The backup list was written when the backup was built (ADR-133, schema version 11) and nothing ties it to the schema: a later version can add a table without the backup, and no test compares the two lists.
6. **Affected functionality:** Folder and zip backup, restore on another device.
7. **Architectural consequences:** Verified by reading: four tables are outside the backup. For `settings` and `accountLinks` the schema comments give a reason to keep them on the device. For `bands` (the user's imported band list) and `recentlyDeleted` no reason was found; a restore on a new device would come back without the imported band list (theoretical, not run). The comment "Every saved table" is false as written.
8. **Recommended correction:** No RC covers this (RC-28 is do-nothing for `src/persist/db.ts`). The test below is a structure test and belongs to AD-16; AD-15 (no change to how the UI reaches persistence) does not cover it. Ask the user whether `bands` and `recentlyDeleted` belong in the backup (an open question for `docs/backlog.md`, not decided here), then add a test that every table of the current schema is either in `BACKUP_TABLES` or in a short, commented exclusion list, so the next table forces the decision. Adding a table to the backup changes the backup file set, not the Dexie schema; whether that needs an ADR depends on whether the backup format counts as a document shape (ADR-011): say "needs the user's ruling".
9. **Alternatives:** (a) Do nothing: the cost is a backup that silently omits newer tables and a comment that says otherwise. (b) Only correct the comment and list the exclusions: honest, still unenforced. (c) Derive the backup list from the schema with an exclusion list: the strongest, and the same test in another form.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** The backup's coverage becomes a decision that a test keeps true.
13. **Testing requirements:** The schema-versus-backup test above; `tests/backup.test.ts:390` already asserts that three of the four tables are empty after an upgrade from an older version, which is a different property.
14. **Depends on:** none.

Scores (judgement): maintainability 5, complexity 1, testability 5, coupling 3, bloat 0, performance 0; total 2.90. A data-safety list gets a guard: maintainability and testability only.

### AUD-018

**One error boundary exists, around the 3D view; a render error or a failed lazy page anywhere else has no handler**

Rank 26 of 34. Candidates: none. Decisions: AD-11.

1. **Severity:** medium.
2. **Confidence:** medium. The single boundary and the absence of any other `getDerivedStateFromError`, `componentDidCatch`, `window.onerror` or `unhandledrejection` handler were confirmed with `git grep` in this batch. What the user sees on such an error was not run (theoretical).
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/ui/shell/ViewerSlot.tsx:23` (`ViewerBoundary`): the only error boundary in `src`
   - `src/ui/shell/ViewerSlot.tsx:52` (`ViewerSlot`): it wraps the lazy viewer only
   - `src/main.tsx:37`: the root renders `<App />` inside `StrictMode` with no boundary
   - `src/ui/App.tsx:30`: four pages are `lazy()` imports (lines 30 to 33)
   - `src/ui/App.tsx:137`: under a `Suspense` with a loading fallback and no boundary
   - `src/main.tsx:43`: `void start()`: a rejected language or app import is an unhandled rejection
   - `src/ui/App.tsx:126`: the top bar, which holds the save badge, is rendered above the pages
   - `src/ui/App.tsx:157`: the always-mounted editor, with no boundary
4. **Files and symbols:** `src/ui/shell/ViewerSlot.tsx`, `src/main.tsx`, `src/ui/App.tsx`. Symbols: `ViewerBoundary`, `ViewerSlot`.
5. **Root cause:** Error handling was added where a failure was expected (WebGL), not as a layer of the shell; React unmounts the whole tree on an uncaught render error, and the start-up promise has no catch.
6. **Affected functionality:** Every page and dialog outside the 3D view; start-up; lazy pages (catalog, gaps, info, optimizer).
7. **Architectural consequences:** Theoretical, not run: an exception thrown while rendering any component outside the viewer, or a lazy chunk that fails to load, removes the whole app from the page with no message; a failed dictionary or app import at start leaves an empty page. The saved data is not affected by this path. Autosave lives inside the tree (AUD-002), so it stops with it; a boundary below the bar would keep it mounted (theoretical).
8. **Recommended correction:** Part of AD-11, with the place stated once for both documents: one boundary component of the same shape as `ViewerBoundary`, used inside `App` in two places, around the page area (the Projects page at `src/ui/App.tsx:135` and the `Suspense` of the lazy pages at `src/ui/App.tsx:137`) and around the editor (`src/ui/App.tsx:157`). Both sit below the top bar (`src/ui/App.tsx:126`), so the bar stays mounted, and with it the component that saves (AUD-002). It shows a short message with a reload control; its text goes through `t()` with its Russian entry. The dialogs are not wrapped in this step. Also in scope, as a second small change: a catch on `start()` (`src/main.tsx:43`) that writes a plain message into the root, because no React boundary exists before the first render. AD-11 places the boundary before the editor file moves, since a move is when a render error is most likely to be introduced.
9. **Alternatives:** (a) Do nothing: the cost is a blank page on any render error. (b) A boundary per page and per dialog: finer recovery, more components to keep. (c) A global `error` and `unhandledrejection` listener that shows a toast: catches non-render errors too, but cannot restore an unmounted tree.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** A failure in one page leaves the user with a message and a way back instead of an empty screen.
13. **Testing requirements:** A jsdom test that renders the shell with a page component that throws, and one with a lazy import that rejects, and finds the message by role and text. The new text follows the translation rule.
14. **Depends on:** none.

Scores (judgement): maintainability 5, complexity 1, testability 3, coupling 1, bloat 0, performance 0; total 2.20. A robustness gain that the six dimensions capture only as maintainability and a little testability.

### AUD-019

**Catch-all handlers report one fixed cause for any failure, and one decides "offline" by matching error text**

Rank 21 of 34. Candidates: none. Decisions: none.

1. **Severity:** low.
2. **Confidence:** high. The four cited handlers were read in this batch. The AR handler and other `catch` blocks in the repository were not surveyed exhaustively.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/ui/shell/importFile.ts:117` (`importDocument`): any exception after validation becomes "could not be saved on this device"
   - `src/store/assistantStore.ts:131`: any exception becomes "Check your connection and try again."
   - `src/online/client.ts:318`: offline is detected with `/connection/i.test(String(e))`
   - `src/online/client.ts:319`: or by finding a translated sentence inside the error text
   - `src/ui/shell/SaveStatus.tsx:46` (`SaveStatus`): a failed reopen is swallowed with no message (AUD-001)
4. **Files and symbols:** `src/ui/shell/importFile.ts`, `src/store/assistantStore.ts`, `src/online/client.ts`, `src/ui/shell/SaveStatus.tsx`. Symbols: `importDocument`, `SaveStatus`.
5. **Root cause:** Failures cross layers as thrown values of unknown type; the catching side has no error kinds to switch on, so it either assumes one cause or inspects the message text.
6. **Affected functionality:** File import, the assistant, account sync status, start-up reopen.
7. **Architectural consequences:** Verified by reading: the message shown can name the wrong cause (a bug in the open step after import is reported as a storage failure), and the offline test depends on wording, including a translated sentence that must stay identical in two files. Theoretical: a reworded message changes the sync status shown.
8. **Recommended correction:** No RC or AD covers this. Where a caller needs the kind, throw or return a small typed error (a `kind` field) from the source and switch on it: first in `src/online/client.ts` (replace the two text tests), then narrow the `try` in `importDocument` so only the save is reported as a storage failure. Leave the other catch-alls until they are touched.
9. **Alternatives:** (a) Do nothing: the cost is occasional wrong messages and one more text contract. (b) Log the caught value to the console in each catch-all: helps debugging, changes nothing for the user. (c) A project-wide error type hierarchy: more than four sites justify.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** Messages name the real cause; one text contract fewer.
13. **Testing requirements:** Unit tests for the sync status with a typed offline error and with another error; an import test where the open step throws, recording today's message first.
14. **Depends on:** none.

Scores (judgement): maintainability 4, complexity 3, testability 4, coupling 2, bloat 1, performance 0; total 2.80. Local clarity and testability gains at a few sites.

### AUD-020

**The code that saves and reopens the user's work, and three large editor files (`EditorWork.tsx`, `Project.tsx`, `ViewerScene.tsx`), are not pinned by any test that names them**

Rank 5 of 34. Candidates: RC-10, RC-03, RC-01, RC-02. Decisions: AD-16.

1. **Severity:** high.
2. **Confidence:** medium. "No direct test import" is the stage 1 and S2-F measurement (`data/test-map.json`), not recomputed. Confirmed in this batch by search: no file under `tests/` mentions `SaveStatus`, the last-project pointer functions, or a rejecting `loadProject` or `loadDesign`. It does not say the code is unexecuted by tests: app-level tests mount it.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/ui/shell/SaveStatus.tsx:28` (`SaveStatus`): 112 lines; the only writer of the open document; no importing test
   - `src/ui/shell/EditorWork.tsx:190` (`EditorWork`): 619-line file; no importing test
   - `src/ui/Project.tsx:1314` (`PlanView`): 2247-line file; no importing test
   - `src/viewer/ViewerScene.tsx:1428`: 2009-line file; no importing test
   - `tests/find-it/setup.tsx:29`: its parent `Viewer3D` is replaced by a stub in every app-level test
   - `tests/find-it/setup.tsx:88` (`renderApp`): the app-level entry through which these files are reached
   - `tests/find-it/accounts.test.tsx:44`: an app-level test that waits for the autosaved row
   - `tests/find-it/projects-delete-open.test.tsx:41`: an app-level test that waits past the autosave delay
   - `tests/find-it/catch-up-editor.test.tsx:73`: an app-level test that waits for the autosaved project
4. **Files and symbols:** `src/ui/shell/SaveStatus.tsx`, `src/ui/shell/EditorWork.tsx`, `src/ui/Project.tsx`, `src/viewer/ViewerScene.tsx`, `tests/find-it/setup.tsx`, `tests/find-it/accounts.test.tsx`, `tests/find-it/projects-delete-open.test.tsx`, `tests/find-it/catch-up-editor.test.tsx`. Symbols: `SaveStatus`, `EditorWork`, `PlanView`, `renderApp`.
5. **Root cause:** The test strategy is two-tier: core and storage are tested directly, the UI is tested from the top through the bare app (the find-it rule, R3). Logic that lives inside UI components, such as autosave timers and the sheet controller, is therefore reachable only through whole-app scenarios, and scenarios for failure paths were not written.
6. **Affected functionality:** Autosave, start-up reopen, the phone sheet and card behaviour, the project panel, the 3D scene.
7. **Architectural consequences:** Found by search, not by mutation: no test pins by name the reopen-then-autosave order, the 400 ms debounce, the pointer writes or the failed-reopen behaviour. That is weaker than "no test would fail". App-level tests exercise autosave end to end: one waits for the autosaved row (`tests/find-it/accounts.test.tsx:44`), one waits past the delay and checks that a deleted project is not written back (`tests/find-it/projects-delete-open.test.tsx:41`), one waits for the autosaved project to be listed (`tests/find-it/catch-up-editor.test.tsx:73`), and one reads the saved names back (`tests/find-it/library-saves.test.tsx:1`). Some changes to these behaviours would therefore fail a test; which ones was not established, because nobody ran a mutation. For the failed-reopen path no test was found at all. Every correction in this register that moves code out of these files (AUD-001, AUD-002, AUD-027) has no proof of equivalence until characterization tests exist; this is the reason AD-16 puts the tests first. **Severity.** High by the second clause of the rule and its tie-break: the failure paths of saving and the start-up gate are exercised by no CI test found, and three other corrections wait for these tests.
8. **Recommended correction:** AD-16 choice B: write the characterization tests the candidates name, before the changes they protect: the eight cases of RC-10 for save and reopen; the sheet-controller hook test of RC-03; the sections tests of RC-01 and RC-02 (ordered headings and field labels per selection). All in jsdom with the existing helper; no new dependency.
9. **Alternatives:** (a) Do nothing: the cost is that every later extraction is unproved, and the data-safety path stays unpinned. (b) Add a coverage provider to find unexecuted lines: a new dev dependency, which the audit's terms exclude and CLAUDE.md gates; it would also not pin behaviour. (c) Rely on the on-request browser scripts: they do not run in CI (ADR-015; see Retired ids).
10. **Effort:** M.
11. **Migration risk:** low.
12. **Expected benefit:** The data-safety path and the editor shell get pinned behaviour; the other findings become safe to act on.
13. **Testing requirements:** This finding is the tests: see the recommendation. Each is written against the unchanged code and must pass before any production change.
14. **Depends on:** none.

Scores (judgement): maintainability 8, complexity 2, testability 10, coupling 2, bloat 0, performance 0; total 4.70. The top testability score by definition; maintainability follows because it unlocks the other work; nothing else changes.

### AUD-021

**The jsdom acceptance helper tests the non-default variant of the phone editor (at phone width), of the wizard and of the catalog page, and stubs the 3D view**

Rank 15 of 34. Candidates: RC-27. Decisions: AD-16, AD-17.

1. **Severity:** medium.
2. **Confidence:** high. The helper, the browser harness, the three flag modules and `useCanvas` were read. Counted with `git grep` in review pass 3: the three flag keys are set in two files under `tests/`, the helper and one test file.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `tests/find-it/setup.tsx:97` (`renderApp`): `fb:canvasEditor` set to `off` (the canvas editor is the phone default: `src/store/useCanvasEditor.ts:15`)
   - `tests/find-it/setup.tsx:99` (`renderApp`): `fb:catalogFinder` set to `off` (default on: `src/store/useCatalogFinder.ts:15`)
   - `tests/find-it/setup.tsx:102` (`renderApp`): `fb:newWizard` set to `off` unless the test chose (default on: `src/store/useNewWizard.ts:14`)
   - `tests/find-it/setup.tsx:29`: `Viewer3D` mocked for every test that uses the helper
   - `tools/lib/harness.mjs:41` (`sheetEditorUnlessChosen`): the browser harness also forces the sheet editor unless a script chose
   - `src/ui/CanvasEditor.tsx:382` (`useCanvas`): the canvas editor runs only when the flag is on and the screen is a phone (line 384): the helper's `off` changes nothing at 1280 px
   - `tests/find-it/wizard-rework.test.tsx:26`: the only test file that sets a flag to `on` (the one-form wizard)
   - `tests/canvas-editor.test.ts:1`: the canvas editor's own logic tests, outside find-it
   - `tests/catalog-finder.test.ts:1`: the catalog finder's own logic tests, outside find-it
4. **Files and symbols:** `tests/find-it/setup.tsx`, `tools/lib/harness.mjs`, `src/ui/CanvasEditor.tsx`, `tests/find-it/wizard-rework.test.tsx`, `tests/canvas-editor.test.ts`, `tests/catalog-finder.test.ts`. Symbols: `renderApp`, `sheetEditorUnlessChosen`, `useCanvas`.
5. **Root cause:** Each redesign (canvas editor, catalog finder, one-form wizard) shipped as the new default behind a device flag while the existing acceptance tests were kept on the old side by setting the flag in the shared helper, instead of being ported.
6. **Affected functionality:** The phone editor, the catalog page and the New-piece wizard as a first-time user gets them.
7. **Architectural consequences:** Verified by reading. The claim is narrower than "CI tests non-default UI": at 1280 px the canvas-editor flag has no effect, so the desktop half of the find-it runs tests the default editor. What is on the non-default side is the phone editor at 390 px, and the wizard and the catalog page at both widths, except in the one test file that turns the one-form wizard on. The default sides are not untested: the wizard has that find-it file, and the canvas editor and the catalog finder have logic tests; their rendered behaviour at phone width is covered only by the on-request browser scripts, which no CI job runs (ADR-015; see Retired ids). Theoretical: a regression in the rendered default phone editor or catalog finder passes CI. **Severity.** Medium by the tie-break of the severity table: CI exercises part of each default, the helper's choice is deliberate and commented, and no other correction waits for this one (it waits for AUD-025).
8. **Recommended correction:** AD-16 with AD-17: after the user decides which side of each flag stays (AUD-025), port the acceptance tests to the kept side and delete the override from the helper; until then, make the helper's default the app's default and let the tests that need the old side opt in explicitly, one area at a time. The viewer stub stays (jsdom has no WebGL).
9. **Alternatives:** (a) Do nothing: the cost is that CI's acceptance suite keeps describing, for the phone editor, the wizard and the catalog, the side users reach only through a switch. (b) Run the whole find-it suite twice, once per side: doubles the slowest part of CI and tests a variant that may be deleted. (c) Only add a handful of default-side smoke tests: cheap, partial.
10. **Effort:** M.
11. **Migration risk:** low.
12. **Expected benefit:** CI's acceptance tests describe the shipped default; the flags can then be removed with tests on the kept side.
13. **Testing requirements:** This finding is about tests. The port is itself the work: each area's find-it file passes at the app default before the override is removed for it.
14. **Depends on:** AUD-025.

Scores (judgement): maintainability 5, complexity 2, testability 7, coupling 2, bloat 1, performance 0; total 3.45. A testability gain for little structural change, scored lower in review pass 3 because the gap is narrower than first stated; the small bloat score is the override code that goes.

### AUD-023

**No golden pins the full generated model (every panel's id, role and box); the existing goldens are rewritten by the tests that check them**

Rank 16 of 34. Candidates: RC-17. Decisions: AD-16.

1. **Severity:** medium.
2. **Confidence:** medium. The three golden tests' write switches were read in this batch. The absence of a full-model golden is a search result (test file names and a search for panel or box goldens), not a line-by-line read of the 349 test files.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `tests/project-rows-golden.test.ts:87`: rows and hardware golden; rewritten when `WRITE_GOLDEN` is set
   - `tests/diagnostic-golden.test.ts:143`: diagnostics golden; the same switch
   - `tests/panel-front-kind.test.ts:107`: clearances, drawer boxes and kinds golden
   - `tests/snapshots.test.ts:18`: catalog pictures (SVG) compared to committed files; rewritten when `WRITE_SNAPSHOTS` is set (line 23)
   - `tests/fuzz.test.ts:685`: the fuzz suite checks geometric invariants for random designs, not exact output
   - `src/core/cabinet.ts:264` (`buildCabinet`): the 1225-line generator these would protect (stage 1 length)
4. **Files and symbols:** `tests/project-rows-golden.test.ts`, `tests/diagnostic-golden.test.ts`, `tests/panel-front-kind.test.ts`, `tests/snapshots.test.ts`, `tests/fuzz.test.ts`, `src/core/cabinet.ts`. Symbols: `buildCabinet`.
5. **Root cause:** Output pinning grew per feature (rows, diagnostics, pictures); the model itself was left to invariants and fuzz, which prove validity but not sameness.
6. **Affected functionality:** Every cabinet-based product kind (ADR-007), saved overrides that refer to panel ids, the grouped cut list order.
7. **Architectural consequences:** Verified by reading: a refactoring of `buildCabinet` that reorders or renames panels can keep every invariant and every row golden that does not include the changed field, and still change saved designs' behaviour (overrides are keyed by generated ids, per S3-A; not re-read here). The catalog picture test would catch a visible shift for catalog variants only. The regeneration switches mean a golden protects only if the diff is reviewed.
8. **Recommended correction:** AD-16, as the precondition RC-17 names: a model golden with the full ordered panel list (id, role, label, box, material, bands) for every template and catalog variant, written by a separate command, never by the checking test run in CI. Do it before any change to `src/core/cabinet.ts` (RC-17) and before the validator work of RC-16.
9. **Alternatives:** (a) Do nothing: the cost is that generator refactorings stay proved by invariants only; AD-18 therefore leaves the generator alone. (b) Extend the row golden with panel ids only: smaller files, catches renames and reorders but not box changes. (c) Property tests comparing old and new generator side by side during a refactoring: strong for one change, leaves nothing behind.
10. **Effort:** M.
11. **Migration risk:** low.
12. **Expected benefit:** Generator and validator work becomes provable; the regeneration habit gets a review point.
13. **Testing requirements:** This finding is the test. The golden is generated on the unchanged baseline and committed; integer millimetres make it exact (ADR-003). Panel ids cannot be committed as the model gives them: an id is built from the id of its space (`src/core/cabinet.ts:310`) and space ids are random (`src/core/design.ts:28`), so two runs give different ids. Proposed, not built: normalise ids by order of appearance before writing and before comparing, as `tests/panel-front-kind.test.ts:74` already does; the other options, a stub of `crypto.randomUUID` and committed fixture documents with fixed ids, are weighed in [testing-audit.md](testing-audit.md) section 6.6. "Every panel's id" in the title therefore means the structure of the id and which panels share a space, not its text. Determinism is checked by running the test twice on the unchanged code, in two separate processes, the second time with the write switch off.
14. **Depends on:** none.

Scores (judgement): maintainability 6, complexity 1, testability 8, coupling 1, bloat 0, performance 0; total 3.45. A testability gain that unlocks later core work; no structural effect by itself.

### AUD-024

**CI can skip the test suite for a pull request: by the subject of its last commit, and by import-based selection for core-only changes**

Rank 27 of 34. Candidates: none. Decisions: AD-16.

1. **Severity:** medium.
2. **Confidence:** medium. The workflow lines were read in this batch. No workflow run was inspected, so how often either path is taken, and whether a guard was ever skipped this way, is not known (theoretical).
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `.github/workflows/ci.yml:37`: a pull request whose latest commit subject starts with "Ship ADR-" sets `skip=true`
   - `.github/workflows/ci.yml:118`: `checks` runs only when `skip != 'true'`
   - `.github/workflows/ci.yml:179`: `test` the same; `build` at line 227
   - `.github/workflows/ci.yml:110`: only the docs check runs for such a pull request
   - `.github/workflows/ci.yml:204`: a core-only pull request runs `pnpm test --changed`: tests selected by import
   - `tests/dead-code.test.ts:28`: a guard that scans source as text, so import-based selection may not pick it
   - `CLAUDE.md:199`: the current flow ships an ADR in the same pull request as its build (lines 199 and 200)
4. **Files and symbols:** `.github/workflows/ci.yml`, `tests/dead-code.test.ts`, `CLAUDE.md`. Symbols: none named (module-level statements).
5. **Root cause:** The ship skip was written (user rule 2026-10-29, per the workflow comment at `.github/workflows/ci.yml:19`) when a ship was its own docs-only pull request; the flow later changed to ship inside the build's pull request, and the skip still keys on the last commit's subject alone.
6. **Affected functionality:** CI for any pull request that ends with a ship commit; CI for core-only pull requests.
7. **Architectural consequences:** By reading: a pull request that contains code and ends with a "Ship ADR-NNN" commit runs no lint, type-check, test or build on its head; the run on `main` after the merge is then the first full run. For core-only changes, text-scanning guards can be left out until the push to `main`. Both are theoretical until a workflow run is inspected.
8. **Recommended correction:** No RC or AD covers this; it belongs to the testing boundary of AD-16. Ask the user (the skip is a user rule): make the skip conditional on the pull request's changed files being docs-only (the workflow already has such a matcher at `.github/workflows/ci.yml:55`), not on the last subject; and always run the text-scanning guards in the core-only path.
9. **Alternatives:** (a) Do nothing: the cost is that the gate depends on the order of commits in a pull request. (b) Keep the subject rule and add a check that the ship commit's parent had a green full run: more workflow logic than the file matcher. (c) Remove both shortcuts: slower CI for docs-only ships.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** A pull request with code always gets its checks before merge.
13. **Testing requirements:** The workflow has a script test for its matcher (`scripts/test_ci_docs_only.py`, named at `.github/workflows/ci.yml:46`); extend it with a mixed pull request whose last commit is a ship commit.
14. **Depends on:** none.

Scores (judgement): maintainability 4, complexity 1, testability 5, coupling 0, bloat 0, performance 0; total 2.20. Process protection only: maintainability and testability, nothing in the product code.

### AUD-025

**Three device flags keep two implementations of the wizard, the catalog and the phone editor alive, with the old sides still the tested ones**

Rank 1 of 34. Candidates: RC-27, RC-03, RC-07. Decisions: AD-17.

1. **Severity:** medium.
2. **Confidence:** high. The three flags, their defaults and the switch points were read in this batch. The duplicate-block count for the two wizards (21 blocks) is the stage 2 output of `pnpm dups`, not re-run here.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/store/useNewWizard.ts:14`: `fb:newWizard`: on unless `off` is stored
   - `src/ui/Wizard.tsx:67`: `const Body = newWizard ? WizardForm : Wizard`: two wizard bodies (389 and 421 lines)
   - `src/store/useCatalogFinder.ts:15`: `fb:catalogFinder`: on unless `off`
   - `src/ui/CatalogPage.tsx:111` (`CatalogPage`): one of four components that branch on it (also `src/ui/Catalog.tsx:266`, `src/ui/MaterialDialog.tsx:153`, `src/ui/ProductPicker.tsx:127`)
   - `src/store/useCanvasEditor.ts:15`: `fb:canvasEditor`: on unless `off`
   - `src/ui/shell/EditorWork.tsx:236` (`EditorWork`): `const canvas = canvasFlag && phone`: the canvas editor or the phone sheet
   - `tests/find-it/setup.tsx:97`: acceptance tests default to the off side of all three (AUD-021)
4. **Files and symbols:** `src/store/useNewWizard.ts`, `src/ui/Wizard.tsx`, `src/store/useCatalogFinder.ts`, `src/ui/CatalogPage.tsx`, `src/store/useCanvasEditor.ts`, `src/ui/shell/EditorWork.tsx`, `tests/find-it/setup.tsx`. Symbols: `CatalogPage`, `EditorWork`.
5. **Root cause:** Each redesign was shipped behind a device flag with the previous implementation kept as a fallback one switch away (ADR-283, ADR-290, ADR-291, ADR-310); no step or date removes the fallback, so both sides accumulate changes.
6. **Affected functionality:** New-piece wizard, catalog page and product pickers, the phone editor (canvas editor versus compose sheet).
7. **Architectural consequences:** Verified by reading: every change to these three areas has to be made, or consciously not made, on two implementations; the editor shell carries both phone layouts' state in one component (part of why RC-03 exists); the translation rule applies to both sides' texts. The two wizard files repeat state, effects and alerts (BLOAT-014, stage 2 measurement).
8. **Recommended correction:** AD-17: the user decides, per flag, which side stays; then delete the other side, its flag module, its texts and translations, and port the tests (AUD-021). RC-27 (verdict reduces) is the wizard; the catalog side is part of RC-07 and the phone side of RC-03. Deleting a variant is a product decision, not an audit decision: this finding recommends asking, in the order wizard, catalog, phone editor (smallest first).
9. **Alternatives:** (a) Do nothing: the cost is double maintenance and a shell that serves two layouts, growing with every change. (b) Keep the flags but freeze the old sides (no new features, a banner in More): stops the double work, keeps the code and the tests on it. (c) Remove only the wizard fallback now and revisit the others later: the cheapest first step, same direction.
10. **Effort:** L.
11. **Migration risk:** medium.
12. **Expected benefit:** The largest deletion available in the UI: one implementation per feature, a simpler editor shell, and acceptance tests on what ships.
13. **Testing requirements:** Before deleting a side: a find-it test of the kept variant at the app default (RC-27), for each area. The deletion itself is proved by `pnpm typecheck`, the dead-code guard and the ported find-it tests. Removing texts updates their translations in the same change (translation rule).
14. **Depends on:** none.

Scores (judgement): maintainability 8, complexity 7, testability 6, coupling 4, bloat 9, performance 1; total 6.20. The only finding that removes whole implementations: top bloat and complexity scores and a high maintainability score. Performance 1 (was 2 before review pass 4, with a wrong mechanism): the deleted sides are code of the `App` chunk, which every start loads (1 290 945 bytes in the audit build), and of the lazy `CatalogPage` chunk (30 677 bytes); how many of those bytes the deleted sides are is not measured, because the repository has no per-module bundle data. The performance score is a ceiling on an unmeasured effect, not a measured saving.

### AUD-026

**`docs/architecture.md` and the layout lines of CLAUDE.md describe an earlier code base**

Rank 30 of 34. Candidates: none. Decisions: AD-19.

1. **Severity:** low.
2. **Confidence:** high. Each cited document line and its counterpart in the code were read or counted in this batch.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `docs/architecture.md:19`: Dexie "v12 (db.ts:96-208)"; the schema is at version 13 (`src/persist/db.ts:242`)
   - `docs/architecture.md:46`: five pages cited at `App.tsx:159`; six in `src/ui/shell/usePage.ts:3`, and `src/ui/App.tsx` has 212 lines while lines 46 to 58 of the document cite it up to line 902
   - `docs/architecture.md:50`: `MODES` at `uiStore.ts:18`; it is at `src/store/uiStore.ts:19`
   - `docs/architecture.md:90`: "import each other one way"; three value cycles exist (AUD-008)
   - `docs/architecture.md:96`: file counts 149, 82 and 34; stage 1 measured 148, 113 and 41
   - `docs/architecture.md:23`: the viewer "only places project pieces with Move and Turn" (AUD-016)
   - `CLAUDE.md:46`: `src/store` described as one store; eleven `create<` calls exist in `src` (counted here)
   - `CLAUDE.md:47`: `src/persist` described as Dexie storage; it also holds glTF readers, the saved-change bus and localStorage helpers (stage 2, not re-read)
4. **Files and symbols:** `docs/architecture.md`, `CLAUDE.md`. Symbols: none named (module-level statements).
5. **Root cause:** The architecture document cites line numbers and counts, which go stale with every change, and nothing checks it: `pnpm docs:check` validates ADRs, the index and ids, not this file's citations.
6. **Affected functionality:** No behaviour. Affects every reader and every agent session that reads the document first (CLAUDE.md lists it under the repository layout).
7. **Architectural consequences:** Verified by reading: a reader is sent to lines that no longer exist and is told rules (one-way imports, viewer edits) that the code does not follow. For an agent-driven workflow that is told to read this file, wrong grounding is a direct cost.
8. **Recommended correction:** AD-19 choice B: correct the document from this audit's `architecture-current.md` (the layer diagram and the enforcement table), replace line-number citations by symbol names, and state the viewer's true exception list (AUD-016). Changing CLAUDE.md needs the user's word. Optionally reuse this audit's citation checker for `docs/architecture.md` in `pnpm docs:check`.
9. **Alternatives:** (a) Do nothing: the cost is a misleading first document. (b) Delete the stale sections and link to this audit package: quickest, but the package is a dated snapshot. (c) Generate the counts and tables by script: more tooling for a document that changes rarely.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** The first document a reader opens is true again and stays checkable.
13. **Testing requirements:** None for the text. If the citation check is added: it fails on the current file first, then passes after the correction.
14. **Depends on:** none.

Scores (judgement): maintainability 6, complexity 1, testability 0, coupling 1, bloat 2, performance 0; total 2.05. Documentation only: a maintainability gain and a little dead text removed.

### AUD-027

**Four editor files hold many components and concerns each: `Inspector.tsx`, `Project.tsx`, `EditorWork.tsx` and `CatalogPage.tsx`**

Rank 4 of 34. Candidates: RC-01, RC-02, RC-03, RC-07. Decisions: AD-11.

1. **Severity:** medium.
2. **Confidence:** medium. Line counts were taken with `wc -l` in this batch; function lengths and cyclomatic numbers are stage 1 measurements (`data/metrics.json`), read from the data file and not recomputed; the inventory of what each file holds is S3-A's reading, spot-checked at the cited lines.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/ui/Inspector.tsx:156` (`Inspector`): 2354-line file: the router plus about twenty editors (S3-A), the size-lock matcher (line 201) and a DOM query (line 419)
   - `src/ui/Project.tsx:1314` (`PlanView`): 2247-line file: project panel, piece menu, plan host; ends with a whole-module re-export (line 2247)
   - `src/ui/shell/EditorWork.tsx:190` (`EditorWork`): one 430-line component, cyclomatic 86 (stage 1): layout, navigation, sheet and card state, Escape handling
   - `src/ui/shell/EditorWork.tsx:322` (`EditorWork`): state set during render for the sheet request (also at lines 370 and following)
   - `src/ui/CatalogPage.tsx:100` (`CatalogPage`): 1734-line file; a 575-line page component (stage 2) with import, two layouts and paging
4. **Files and symbols:** `src/ui/Inspector.tsx`, `src/ui/Project.tsx`, `src/ui/shell/EditorWork.tsx`, `src/ui/CatalogPage.tsx`. Symbols: `Inspector`, `PlanView`, `EditorWork`, `CatalogPage`.
5. **Root cause:** The editor grew by adding each new editor, panel and mode to the file that already rendered its neighbours; the files have seams (private components with narrow props) but no rule that turns a seam into a file.
6. **Affected functionality:** The piece editor, the project editor, the editor shell on phone and desktop, the catalog page.
7. **Architectural consequences:** Verified by measurement: these are the highest-churn, highest-complexity UI files (stage 1 hotspot ranks). Theoretical: every editor change touches a file that many other changes touch, so conflicts and review cost concentrate here; `EditorWork` cannot be reasoned about per concern. A split redistributes the lines; it does not remove complexity (RC-01, RC-02, RC-03 and RC-07 all carry the verdict redistributes).
8. **Recommended correction:** AD-11 choice B, in its order: characterization tests first (AUD-020); then RC-01 (one file per product editor beside `src/ui/Editors.tsx`) and RC-02 (project panel, piece menu, plan host, room section) independently; RC-03 (the sheet and card controller as one hook) and RC-07 (catalog page) only after the flag decisions of AUD-025, because both files carry two variants today. File moves only: no behaviour change, no new abstraction.
9. **Alternatives:** (a) Do nothing: the cost is continued concentration of change in four files; nothing breaks. (b) Split only `Inspector.tsx` (the most mechanical, S per editor): the best ratio of benefit to risk. (c) A plugin registry of editors per product kind: an abstraction the code does not need; AD-11 rejects it.
10. **Effort:** L.
11. **Migration risk:** medium.
12. **Expected benefit:** Smaller units of change and review; the shell's phone logic becomes a testable hook. Complexity moves into more files, it does not fall, except what AUD-025 deletes.
13. **Testing requirements:** The sections tests of RC-01 and RC-02 (for each product kind, selection and mode, the ordered headings and field labels) and the hook test of RC-03, all against the unchanged files; `tests/app-render-count.test.tsx:1` guards render counts across the moves.
14. **Depends on:** AUD-020, AUD-025, AUD-011.

Scores (judgement): maintainability 7, complexity 6, testability 5, coupling 4, bloat 2, performance 0; total 4.75. High maintainability and complexity-per-file gain, discounted because the verdicts are redistributes: total complexity stays. Performance 0 (was 1 before review pass 4): moving code between files of the same chunk has no speed mechanism.

### AUD-028

**Document validation and the cabinet generator are single very large functions**

Rank 12 of 34. Candidates: RC-15, RC-16, RC-17, RC-18. Decisions: AD-18.

1. **Severity:** medium.
2. **Confidence:** medium. Function positions were read; lengths and cyclomatic numbers are stage 1 measurements read from `data/metrics.json`, not recomputed.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/core/projectValidate.ts:191` (`validateProject`): 620 lines, cyclomatic 380 (stage 1)
   - `src/core/design.ts:1185` (`validateDesign`): 332 lines, cyclomatic 156 (stage 1)
   - `src/core/projectTemplate.ts:434` (`validateProjectTemplate`): 217 lines, cyclomatic 156 (stage 1)
   - `src/core/cabinet.ts:264` (`buildCabinet`): 1225 lines (stage 1)
   - `src/core/cabinet.ts:610` (`visit`): an inner function of 839 lines, cyclomatic 133 (stage 1)
   - `src/core/design.ts:28` (`newId`): the id helper lives in the 1662-line validation file, which is why many files import it (RC-15 step 1)
4. **Files and symbols:** `src/core/projectValidate.ts`, `src/core/design.ts`, `src/core/projectTemplate.ts`, `src/core/cabinet.ts`. Symbols: `validateProject`, `validateDesign`, `validateProjectTemplate`, `buildCabinet`, `visit`, `newId`.
5. **Root cause:** Validation accepts every readable schema version in one pass (ADR-011 keeps old readers), and the generator handles every cabinet option inside one closure so the options can share local state; both grew by adding branches.
6. **Affected functionality:** Loading and importing designs, projects and templates; generating every cabinet-based piece.
7. **Architectural consequences:** Verified by measurement: these are the largest functions in the repository. Theoretical: a change to one rule is reviewed inside hundreds of lines of neighbours; the validators have no message golden and the generator no model golden (AUD-023), so a restructuring cannot be proved equivalent today. The functions are single-purpose and have few importers, so the measured coupling cost is low.
8. **Recommended correction:** AD-18: do nothing for most; act on a trigger. RC-15 step 1 now (an id leaf out of `src/core/design.ts`, verdict reduces, also helps AUD-008). RC-16 (validators into per-section functions, verdict redistributes) and the drawers branch of RC-17 only when a feature next needs to change them, and only after the goldens exist. RC-18 (`src/core/room.ts`: types, geometry, checks) is a move behind re-exports with no test precondition; RC-19 and RC-29 are do-nothing.
9. **Alternatives:** (a) Do nothing: the cost is review difficulty at each change; the functions work and are fuzzed. (b) Split now without goldens: unprovable, rejected. (c) A schema library for validation: a new dependency, excluded, and the messages are translated product text.
10. **Effort:** L.
11. **Migration risk:** high.
12. **Expected benefit:** Reviewable units for validation and generation when they next change; an id leaf that removes a reason to import the validation file.
13. **Testing requirements:** Before RC-16: a message golden per validator over a corpus of broken documents, and one stored document per readable schema version with its committed result (the upgrade matrix). Before RC-17: the model golden of AUD-023. RC-15 step 1 and RC-18 need only `pnpm typecheck` and the existing tests.
14. **Depends on:** AUD-023.

Scores (judgement): maintainability 5, complexity 6, testability 5, coupling 2, bloat 1, performance 0; total 3.85. Complexity per function would fall most; the gain is discounted because the work is conditional and carries the highest migration risk in the register.

### AUD-029

**The selection context is split between two stores and repaired after the fact by effects**

Rank 14 of 34. Candidates: RC-13. Decisions: AD-08.

1. **Severity:** low.
2. **Confidence:** high. Both stores' fields and both repairing effects were read in this batch.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/store/designState.ts:65` (`State`): `selectedId` lives in `useDesign`
   - `src/store/uiStore.ts:96`: `pinnedId` (with `pinnedDesignId`) lives in `useUi`
   - `src/store/uiStore.ts:101`: `enteredId` lives in `useUi`
   - `src/store/useEntered.ts:20` (`useEntered`): an effect exits the entered space once it no longer exists
   - `src/ui/Inspector.tsx:145` (`useShownId`): an effect unpins once the pinned space no longer exists
   - `src/ui/Inspector.tsx:138` (`useShownId`): a `useDesign` selector that reads `useUi.getState()` inside it
4. **Files and symbols:** `src/store/designState.ts`, `src/store/uiStore.ts`, `src/store/useEntered.ts`, `src/ui/Inspector.tsx`. Symbols: `State`, `useEntered`, `useShownId`.
5. **Root cause:** Pin and enter were added as UI state in the UI store, although their validity depends on the document in the design store; the two stores cannot update in one `set`, so validity is restored by a component effect one render later.
6. **Affected functionality:** Pinned and entered spaces in the piece editor, what the inspector shows after an edit, a load or an undo that removes the space.
7. **Architectural consequences:** Verified by reading: for one render after such a change the stores disagree, and the hooks compute `valid` to hide it; the repair exists only while a component using the hook is mounted. A selector reads another store's state without subscribing to it. No wrong behaviour was found; each effect stops after one extra render (S2-E, re-read here).
8. **Recommended correction:** AD-08 choice B, RC-13 (verdict reduces): move the two ids (with their design ids) into `useDesign` so the commit, load and undo paths clear them in the same `set`; `hoverId` stays in `useUi`; the two effects and the cross-store selector go. No store is added or split.
9. **Alternatives:** (a) Do nothing: the cost is two effects and a transient disagreement that is already handled. (b) Keep the fields in `useUi` and have the design store call a `useUi` action in its commit: one direction more between the stores (`src/store` internal), still two notifications. (c) One merged store: larger than needed.
10. **Effort:** M.
11. **Migration risk:** low.
12. **Expected benefit:** Selection context has one owner and is valid in every notification; two effects and their state are removed.
13. **Testing requirements:** Store-level tests first, with no component: after an edit that removes the pinned or entered space, after loading another piece and after undo, the id is null in the same notification. Today's component tests (`tests/enter-and-focus.test.tsx:45`, `tests/pin-and-deep.test.tsx:1`) must pass unchanged.
14. **Depends on:** AUD-003.

Scores (judgement): maintainability 4, complexity 4, testability 5, coupling 4, bloat 3, performance 0; total 3.70. Moderate gains from removing two fields, two effects and a cross-store read; small in scope. Re-graded in review pass 3: effort M, because the store-level tests come first (the register's own table), and lower scores, because no wrong behaviour was found and no speed gain was shown.

### AUD-030

**Test-only and unused code sits in production source, and the dead-code guard cannot see two kinds of it**

Rank 24 of 34. Candidates: RC-08. Decisions: none.

1. **Severity:** low.
2. **Confidence:** medium. Four items were confirmed with `git grep` in this batch (no production importer). The larger lists of the bloat audit (BLOAT-005, BLOAT-007, BLOAT-009) were not re-checked symbol by symbol; all carry `removable: unverified` or `no` in `data/bloat-candidates.json`.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/online/fake.ts:42` (`fakeBackend`): a test double in production source; imported by eight test files and by no file under `src` (searched here)
   - `src/core/catalog/markdown.ts:32` (`catalogMarkdown`): a documentation generator in core; its only importer is `tests/catalog.test.ts:15` (run by `pnpm catalog:docs`)
   - `src/core/build.ts:276` (`hasErrors`): imported by two test files only (AUD-014)
   - `src/core/catalog/brands/index.ts:9`: a loader whose glob matches no file at the baseline (the directory holds `README.md` and `index.ts` only)
   - `src/core/defLists.ts:14`: a re-export whose names are imported from `./listValues` directly (`src/core/projectSettings.ts:14`, `src/core/variables.ts:41`)
   - `tests/dead-code.test.ts:28`: the guard: "every named export in src is used outside its own file"; it counts test files as users and does not follow `export { } from`
4. **Files and symbols:** `src/online/fake.ts`, `src/core/catalog/markdown.ts`, `src/core/build.ts`, `src/core/catalog/brands/index.ts`, `src/core/defLists.ts`, `tests/dead-code.test.ts`. Symbols: `fakeBackend`, `catalogMarkdown`, `hasErrors`.
5. **Root cause:** The guard defines "used" as "named somewhere outside its file", so a symbol used only by tests, and a re-export nobody imports, both pass; and there is no place outside `src` for test support code that needs the source's types.
6. **Affected functionality:** No behaviour. Bundle content only where a bundler cannot drop the code (not measured per symbol).
7. **Architectural consequences:** Verified by search for the four items above. Whether each is safe to delete is not established (`removable: unverified`): the brands loader is dormant by design until data exists, and `catalogMarkdown` is needed by a script. Theoretical: test doubles in `src/online` are inside the directory the network-boundary rules treat as the online feature.
8. **Recommended correction:** No AD covers this; RC-08 gives `hasErrors` its callers. Move `src/online/fake.ts` under `tests/` (or `tests/helpers`), move `catalogMarkdown` beside the script that uses it, delete the unused re-export, and extend the guard in two small steps: treat `tests/` importers as non-users for files outside an allow-list, and follow `export { } from`. Each deletion is checked by `pnpm typecheck` and the guard, one item per change.
9. **Alternatives:** (a) Do nothing: the cost is small and constant. (b) Only move the two files, leave the guard: removes the visible cases, lets new ones in. (c) Adopt an unused-export tool: a new dependency, excluded.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** Production source holds production code; the guard catches the next case.
13. **Testing requirements:** The guard's own test gains one planted test-only export and one planted unused re-export. The eight tests that import the fake backend must pass from the new path.
14. **Depends on:** AUD-014.

Scores (judgement): maintainability 3, complexity 2, testability 1, coupling 2, bloat 6, performance 1; total 2.35. A bloat finding: the bloat score leads, everything else is small. Performance 1: the items that sit in files the `App` chunk includes are bytes every start loads; whether the bundler already drops them, and how many bytes they are, is not measured. The performance score is a ceiling on an unmeasured effect, not a measured saving.

### AUD-031

**"Never edit a shipped Dexie version" is a comment: no test pins the shipped version blocks**

Rank 28 of 34. Candidates: RC-28. Decisions: AD-16.

1. **Severity:** medium.
2. **Confidence:** medium. The comment and the version blocks were read. The absence of a pinning test is a search result (`git grep` for `.version(` and `verno` under `tests`: every hit builds an old database by hand or asserts the current version number); the files were not read in full.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/persist/db.ts:110` (`FurnitureDb`): the rule, as a comment
   - `src/persist/db.ts:242` (`FurnitureDb`): the current block (version 13)
   - `tests/backup.test.ts:365`: a test builds version 10 by hand to test an upgrade
   - `tests/backup.test.ts:387`: and asserts the upgraded version is 13
   - `tests/band-list.test.ts:222`: the same pattern from version 11
4. **Files and symbols:** `src/persist/db.ts`, `tests/backup.test.ts`, `tests/band-list.test.ts`. Symbols: `FurnitureDb`.
5. **Root cause:** ADR-012's rule protects against a mistake that is easy to make in a 1000-line file of similar blocks, and the tests were written per upgrade, each with its own copy of an old schema, instead of one snapshot of every shipped block.
6. **Affected functionality:** Opening the saved database on any device that has an earlier version.
7. **Architectural consequences:** Theoretical: an edit to an old block (an index added to version 7, say) passes every test found and changes what an upgrading device sees; Dexie's behaviour in that case was not tested here. The rule is one of the repository's hard rules about saved data. **Severity.** Medium by the tie-break of the severity table: upgrades are exercised in CI by per-version tests (`tests/backup.test.ts:365`, `tests/band-list.test.ts:222`), and no other correction in this register waits for this pin.
8. **Recommended correction:** Beside RC-28 (do-nothing for `src/persist/db.ts`), under AD-16 (it is a structure test; AD-15 does not cover it): one test that reads the declared stores of every version of the database class and compares them with a committed snapshot, so an edit to a shipped block fails and a new version is an explicit snapshot addition. No change to `src/persist/db.ts`; no ADR (the schema does not change).
9. **Alternatives:** (a) Do nothing: the cost is that a hard rule depends on review. (b) A lint or text scan that the lines of old blocks are unchanged against `origin/main`: works, but needs git in the test. (c) Move each version block to its own frozen file: an edit to shipped code, which the rule itself discourages.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** A hard data-safety rule becomes a failing test, for one small test file.
13. **Testing requirements:** This finding is the test. It is written against the unchanged file and its first snapshot is the baseline's thirteen blocks. A new Dexie version edits more than that snapshot: 14 assertions in 11 test files hard-code the current version number (`git grep -n "verno).toBe(13)" -- tests` at the baseline; `tests/backup.test.ts:387`, `tests/band-list.test.ts:134` and `tests/history.test.ts:256` are three of them), so the pull request that adds version 14 changes those lines too.
14. **Depends on:** none.

Scores (judgement): maintainability 4, complexity 0, testability 6, coupling 0, bloat 0, performance 0; total 2.20. Protection only: testability and some maintainability; nothing else moves.

### AUD-032

**Small rules are repeated instead of named: the piece-or-project test, the phone breakpoint, the history cap, undo and redo, a block of CSS**

Rank 29 of 34. Candidates: none. Decisions: AD-10.

1. **Severity:** low.
2. **Confidence:** high. Every count was made with `git grep`, `diff` or `wc` in this batch; the counts and what each one counts are given in the consequences.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/ui/shell/EditorWork.tsx:210` (`EditorWork`): `const inProject = !!project && !editingItemId`
   - `src/ui/Settings.tsx:22`: the same test as a selector; one of 17 lines in 11 files of `src/ui` with the literal `s.project && !s.editingItemId`
   - `src/ui/shell/AppBar.tsx:202`: undo chosen by the same test (redo at line 207)
   - `src/ui/shell/useEditorShortcuts.ts:13`: undo and redo chosen by the same test again (lines 13 to 18)
   - `src/store/useMediaQuery.ts:19` (`PHONE`): the breakpoint constant
   - `src/ui/shell/EditorWork.tsx:215`: the literal `'(max-width: 760px)'` instead of the constant; seven files do this
   - `src/store/designStore.ts:116` (`HISTORY`): the history cap
   - `src/store/assistantRun.ts:98`: the cap repeated as the literal 100
   - `src/styles.css:3537`: lines 3537 to 3555 are identical to lines 3299 to 3317 (checked with `diff`)
4. **Files and symbols:** `src/ui/shell/EditorWork.tsx`, `src/ui/Settings.tsx`, `src/ui/shell/AppBar.tsx`, `src/ui/shell/useEditorShortcuts.ts`, `src/store/useMediaQuery.ts`, `src/store/designStore.ts`, `src/store/assistantRun.ts`, `src/styles.css`. Symbols: `EditorWork`, `PHONE`, `HISTORY`.
5. **Root cause:** Each rule is one short expression, so copying it was always cheaper than exporting it; nothing in lint or the duplicate finder flags a one-line repeat.
6. **Affected functionality:** No behaviour today. The piece-or-project test decides which editor, which undo history and which name is shown.
7. **Architectural consequences:** Verified by counting: the piece-or-project expression appears on 33 lines in 20 files of `src` (any receiver), and there are 10 `const inProject` declarations, 8 computing it and 2 in the viewer computing `view.mode === 'project'`. Theoretical: a change to the rule (for example a third editing context) must find every copy; two undo dispatchers can drift apart; the duplicated CSS block must be edited twice.
8. **Recommended correction:** No RC covers these (S3-A left them to this register); they fit inside AD-10's store contract. Export one selector `inProject(state)` and one `undoRedo(state, redo)` helper from `src/store` and use them; use `PHONE` at the seven sites; export `HISTORY`; delete the second CSS block after checking the cascade in a browser (on request). One small change each, no order between them.
9. **Alternatives:** (a) Do nothing: the cost is a search at each rule change. (b) Only the selector and the undo helper (the two with behaviour): most of the benefit. (c) A lint rule against the literal expressions: enforcement without removing the copies.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** Each small rule has one definition; a few dozen duplicate lines go.
13. **Testing requirements:** A unit test for the selector and the undo helper (piece, project, piece open inside a project). The CSS deletion needs a visual check that jsdom cannot give: an on-request capture before and after.
14. **Depends on:** none.

Scores (judgement): maintainability 3, complexity 2, testability 1, coupling 2, bloat 5, performance 0; total 2.15. A bloat and tidiness finding; low on everything except duplicate removal.

### AUD-033

**A core file imports one Russian text table statically, so core print names depend on a language table and the table ships to every session**

Rank 33 of 34. Candidates: none. Decisions: none.

1. **Severity:** low.
2. **Confidence:** medium. The import was read in this batch. The bundle effect (a chunk of 83 209 bytes, 21 015 gzip, statically imported by the `App` chunk) is the stage 1 measurement of the audit build ([limitations.md](limitations.md), L32), not rebuilt here. The size is therefore measured; what it costs on the wire was not.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/core/catalog/printName.ts:7`: `import { data_catalog } from '@furniture-builder/i18n/ru/data-catalog'`
   - `src/core/catalog/printName.ts:6`: with the print language read from the i18n package
   - `packages/i18n/src/index.ts:56`: every other Russian table loads through one dynamic import
   - `vite.config.ts:47`: the precache glob takes every `js`, `css`, `html`, `svg` and `woff2` file up to 4 MiB (line 48), so this chunk is precached whether or not it is a static import
4. **Files and symbols:** `src/core/catalog/printName.ts`, `packages/i18n/src/index.ts`, `vite.config.ts`. Symbols: none named (module-level statements).
5. **Root cause:** Print names need the Russian catalog names whenever the print language is Russian, whatever the UI language, and the print language is not part of the lazy dictionary load; the table was imported directly where it was needed.
6. **Affected functionality:** Catalog names on printed sheets and in the parts CSV (ADR-157); first-load size.
7. **Architectural consequences:** Verified by reading: a core module's output depends on a specific language table, the one static exception to the lazy Russian dictionary. Measured in stage 1 (not here): the table is a separate chunk that the app chunk imports statically, so an English-only session downloads it. The service worker precaches every script chunk (`vite.config.ts:47`), so a returning or installed user has the table either way; the only effect of the static import is 21 015 gzip bytes (audit build) in the first visit's download, 3.9% of the JavaScript needed before the first screen in that build. The 3D chunks are about 26 times that and load at once in the editor on a wide screen ([complexity-metrics.md](complexity-metrics.md), section 7.2), so this table is a small part of the load question.
8. **Recommended correction:** No RC or AD covers this. Only if first-load time is measured to matter (MU-24 part B; the size is already measured): load the table with the print-language dictionary (a dynamic import keyed by the print language, awaited before printing) and pass the names into the core function as an argument, which also removes the core-to-table import. Otherwise record it as a known exception in the architecture document (AUD-026).
9. **Alternatives:** (a) Do nothing: the cost is one static chunk of 83 209 bytes, 21 015 gzip (stage 1 figure, audit build) and one exception to the i18n layering. (b) Document it only. (c) Move print naming out of core into the i18n package's print module: changes a layer boundary for one function.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** One exception fewer in core's dependencies and a smaller first load for sessions that never print in Russian (theoretical).
13. **Testing requirements:** The print-language tests that cover catalog names (`tests/warning-print-names.test.tsx:1`) pinned first; then a test that the names are identical when passed in.
14. **Depends on:** none.

Scores (judgement): maintainability 2, complexity 1, testability 1, coupling 4, bloat 2, performance 1; total 1.80. A narrow coupling and load-size item. Performance 1 (was 4 before review pass 4): the table is 83 209 bytes, 21 015 gzip (stage 1, audit build), which is 3.9% of the 544 640 gzip bytes of JavaScript needed before the first screen in that build, and the service worker precaches it for a returning or installed user either way; only its share of the first visit's download could change, and no load time was measured. The performance score is a ceiling on an unmeasured effect, not a measured saving.

### AUD-034

**A created or imported piece is written to the library twice: once by its caller and once by autosave**

Rank 34 of 34. Candidates: RC-09. Decisions: AD-06.

1. **Severity:** low.
2. **Confidence:** medium. The three callers, `load` and the autosave effect were read in review pass 3. That a second write follows is derived from the code and was not run (theoretical). Split from AUD-015 in review pass 3, so that each finding has one cause.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/ui/shell/importFile.ts:106` (`importDocument`): `load(copy)` right after `saveDesign(copy)` (line 105), without `fromStorage`
   - `src/ui/ShareDialogs.tsx:217`: the same after `saveDesign(copy)` at line 216
   - `src/ui/wizardParts.tsx:753`: the same after `saveDesign(res.design)` at line 751
   - `src/store/designStore.ts:504` (`load`): `pristine` becomes true only when the caller passes `fromStorage`; `dirtyAt` is set to 0 (line 503)
   - `src/ui/shell/SaveStatus.tsx:72` (`SaveStatus`): autosave skips only a pristine piece
   - `src/ui/shell/SaveStatus.tsx:80` (`SaveStatus`): with `dirtyAt` 0 the delay is 0 ms, so the piece is saved again at once
   - `src/ui/shell/SaveStatus.tsx:65` (`SaveStatus`): the comment names the case this path exists for: a freshly opened template, which no caller has saved
4. **Files and symbols:** `src/ui/shell/importFile.ts`, `src/ui/ShareDialogs.tsx`, `src/ui/wizardParts.tsx`, `src/store/designStore.ts`, `src/ui/shell/SaveStatus.tsx`. Symbols: `importDocument`, `load`, `SaveStatus`.
5. **Root cause:** `load` has one flag for "this document is already in storage", named after one caller (`fromStorage`). The three callers that have just saved the piece themselves do not pass it, so the store treats the piece as unsaved.
6. **Affected functionality:** Importing a piece file, opening a shared design as a copy, finishing the New-piece wizard outside a project.
7. **Architectural consequences:** By reading, not run (theoretical): one extra IndexedDB write of the same piece and one extra saved-change notification per created or imported piece. No wrong data was found: both writes hold the same piece. The cost was not measured (one write; MU-24 does not target it).
8. **Recommended correction:** Inside `saveAndLoadDesign(design)` (proposed, RC-09 and AD-06; see AUD-015): after its own successful save, load the piece with `{ fromStorage: true }`. `load` keeps its default, because a freshly opened template relies on the autosave write. A piece from an older file is then upgraded in storage only when it is next edited, as a reopened piece is today (`src/ui/shell/SaveStatus.tsx:71`).
9. **Alternatives:** (a) Do nothing: the cost is one redundant write per new piece. (b) Pass `{ fromStorage: true }` at the three sites without the workflow function: removes the write and keeps the three copies of AUD-015; it needs nothing else first. (c) Make `load` detect an already saved piece itself: it would have to read storage inside a synchronous store action.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** One write instead of two for a new or imported piece.
13. **Testing requirements:** In the unit test of `saveAndLoadDesign`: after a succeeding save the piece is opened once and saved once (the autosave timer is advanced and no second write happens).
14. **Depends on:** AUD-015.

Scores (judgement): maintainability 2, complexity 1, testability 2, coupling 1, bloat 1, performance 1; total 1.45. A contained redundancy: small gains everywhere; the performance point is one saved IndexedDB write per created or imported piece. The performance score is a ceiling on an unmeasured effect, not a measured saving.

### AUD-035

**`newId` lives in the 1662-line `src/core/design.ts`: 18 production files import that file for the id helper alone**

Rank 31 of 34. Candidates: RC-15. Decisions: AD-03.

1. **Severity:** low.
2. **Confidence:** medium. Counted in review pass 3 from the imported names on the edges of `data/dependency-graph.json` (stage 1 data, not re-derived from source): 75 production files import `src/core/design.ts`, 43 of them import `newId`, 18 import nothing else. The file's numbers are from `data/metrics.json`. `newId` and the catalog import were read.
3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):
   - `src/core/design.ts:28` (`newId`): an 8-character id from the platform random source; it uses nothing else of the file
   - `src/core/design.ts:21`: the file imports the catalog's room list, so every importer reaches `src/core/catalog/types.ts` through it
   - `src/core/design.ts:1185` (`validateDesign`): the file's largest function (cyclomatic 156, stage 1), unrelated to ids
   - `tests/core-boundary.test.ts:325`: the transitive model rule lists `src/core/design.ts` and the catalog types file as allowances
4. **Files and symbols:** `src/core/design.ts`, `tests/core-boundary.test.ts`. Symbols: `newId`, `validateDesign`.
5. **Root cause:** The id helper was written in the first document file and stayed there while the file grew to hold defaults, templates, tree operations and validation.
6. **Affected functionality:** No behaviour. Affects what 18 files depend on in the import graph, and the fan-in of a hotspot (churn 52, stage 1).
7. **Architectural consequences:** Measured: fan-in 75, the second highest in `src/core` after the types barrel. The 18 id-only importers depend, in the graph and for a reader, on a file that changes for four unrelated reasons, and through it on catalog module state. This is a fan-in matter, not a cycle: `src/core/design.ts` is in no import cycle (`python3 -I tools/architecture-audit/closure.py --scc`, first line). The file's 219 transitive production dependents (value edges) do not change with the correction; what the 18 files pull in does. No run-time or bundle effect was measured.
8. **Recommended correction:** RC-15 step 1, under the leaf-module part of AD-03: `newId` in a leaf file with no imports, re-exported from `src/core/design.ts` so that no other import has to change; the 18 files import the leaf. It is independent of the cycle work of AUD-008 and of RC-15 step 2 (AUD-028).
9. **Alternatives:** (a) Do nothing: the cost is a hub whose fan-in overstates how many files need the document code. (b) Move it and update all 43 importers: more churn for the same graph result. (c) Split the whole file by concern: that is RC-15 step 2 and AUD-028, which needs goldens first.
10. **Effort:** S.
11. **Migration risk:** low.
12. **Expected benefit:** 18 files stop depending on the document file; its fan-in falls to 57 if all 18 switch (75 less 18; theoretical until a graph is regenerated).
13. **Testing requirements:** None new: an import-path change is proved by `pnpm typecheck` and `pnpm lint`; the allowance at `tests/core-boundary.test.ts:325` is reviewed in the same change.
14. **Depends on:** none.

Scores (judgement): maintainability 3, complexity 2, testability 1, coupling 4, bloat 0, performance 0; total 1.95. A small, mechanical coupling reduction on a hub; little effect elsewhere.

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


## Cross-references

### Candidate to finding (RC → AUD)

The same lists are the `findings` arrays of [data/refactoring-candidates.json](data/refactoring-candidates.json). A do-nothing candidate lists a finding only when a test or a text that the candidate itself names is part of that finding's correction.

| Candidate | Verdict | Findings | Note |
| --------- | ------- | -------- | ---- |
| RC-01 | redistributes | AUD-027, AUD-020 |  |
| RC-02 | redistributes | AUD-027, AUD-010, AUD-020 |  |
| RC-03 | redistributes | AUD-027, AUD-011, AUD-020, AUD-025 |  |
| RC-04 | do-nothing | AUD-011 | do-nothing for the file; only its lens test serves AUD-011 |
| RC-05 | do-nothing | none | do-nothing; no finding (see Not findings): no proof of equivalence in CI (ADR-015; see Retired ids) |
| RC-06 | reduces | AUD-010 |  |
| RC-07 | redistributes | AUD-027, AUD-025 |  |
| RC-08 | reduces | AUD-014, AUD-030 |  |
| RC-09 | reduces | AUD-015, AUD-034 |  |
| RC-10 | reduces | AUD-001, AUD-002, AUD-020 |  |
| RC-11 | redistributes | AUD-003 |  |
| RC-12 | do-nothing | AUD-005 | do-nothing for the structure; its golden is the correction of AUD-005 |
| RC-13 | reduces | AUD-029 |  |
| RC-14 | do-nothing | AUD-004 | do-nothing; the invariant test of AUD-004 is beside it |
| RC-15 | reduces | AUD-028, AUD-035 |  |
| RC-16 | redistributes | AUD-028 |  |
| RC-17 | redistributes | AUD-028, AUD-023 |  |
| RC-18 | redistributes | AUD-028 |  |
| RC-19 | do-nothing | none | do-nothing; no finding |
| RC-20 | do-nothing | AUD-008 | do-nothing; named in AUD-008 as left alone |
| RC-21 | do-nothing | AUD-008 | do-nothing; named in AUD-008 as left alone |
| RC-22 | reduces | AUD-008 |  |
| RC-23 | reduces | AUD-008 |  |
| RC-24 | do-nothing | AUD-016 | do-nothing for the file; the contract text is AUD-016 |
| RC-25 | do-nothing | none | not evaluated (body not read), recorded as do-nothing; no finding |
| RC-26 | do-nothing | AUD-016 | do-nothing; holds the two inline edits of AUD-016 |
| RC-27 | reduces | AUD-025, AUD-021 |  |
| RC-28 | do-nothing | AUD-031 | do-nothing for the file; the pin test of AUD-031 is beside it |
| RC-29 | do-nothing | none | not evaluated (bodies not read), recorded as do-nothing; no finding |

### Decision to finding (AD → AUD)

| Decision | Findings |
| -------- | -------- |
| AD-01 | AUD-009 |
| AD-02 | AUD-010 |
| AD-03 | AUD-008, AUD-035 |
| AD-04 | AUD-008 |
| AD-05 | AUD-007 |
| AD-06 | AUD-015, AUD-034 |
| AD-07 | AUD-001, AUD-002 |
| AD-08 | AUD-029 |
| AD-09 | AUD-004, AUD-005 |
| AD-10 | AUD-003, AUD-005, AUD-032 |
| AD-11 | AUD-027, AUD-011, AUD-018 |
| AD-12 | AUD-014 |
| AD-13 | AUD-012 |
| AD-14 | AUD-016 |
| AD-15 | none |
| AD-16 | AUD-020, AUD-021, AUD-023, AUD-024, AUD-011, AUD-017, AUD-031 |
| AD-17 | AUD-025, AUD-021 |
| AD-18 | AUD-028 |
| AD-19 | AUD-026, AUD-016, AUD-011 |

Findings with no candidate: AUD-006, AUD-007, AUD-009, AUD-012, AUD-013, AUD-017, AUD-018, AUD-019, AUD-024, AUD-026, AUD-032, AUD-033. Findings with no decision: AUD-006, AUD-013, AUD-019, AUD-030, AUD-033. These are corrections the earlier batches did not propose; the roadmap batch decides whether each becomes a unit. Decisions with no finding: AD-15. Checked in both directions by the generator of this file: a finding lists a candidate or decision exactly when that candidate or decision lists the finding.
