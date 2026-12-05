# Architectural decisions (batch S3-B)

Baseline: commit `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Every `path:line` below is valid for that commit.

One section per proposed change of [architecture-target.md](architecture-target.md). These are proposals of an
audit, not ADRs of the repository: none is decided until the user picks it, and each says whether building it would
need an ADR under CLAUDE.md (a change to `src/core/types.ts`, the design document or model shape, the Dexie schema
or the network boundary).

How each section is built:

- **Context**: what the code shows, with citations. Measured numbers come from the stage 1 data, from
  [editor-splitability.md](editor-splitability.md) or from a count made in this batch.
- **Alternatives**: where meaningful, the three of requirement 13: (A) preserve the existing architecture, which
  includes **do nothing**; (B) incrementally extract or reorganise; (C) introduce a stronger boundary. Each is
  weighed on the six criteria of requirement 13: maintainability, complexity, testing, performance, migration risk
  and implementation effort.
- The cells are **judgement**, in words, relative to today ("same", "better", "worse"). No cell is a measurement.
  Every performance cell is theoretical: nothing was run in a browser in this audit. Effort uses S, M and L as
  [editor-splitability.md](editor-splitability.md) does.
- **Chosen**, **Reason**, **Relates to** (the `AUD` ids of [findings-register.md](findings-register.md) first, then
  the `RC` ids of [data/refactoring-candidates.json](data/refactoring-candidates.json)), **ADR**, and **What would
  change this decision**. The finding ids were added in review pass 3 and agree with `relatedDecisions` in
  [data/findings.json](data/findings.json) in both directions (checked by script).

Summary:

| Id | Subject | Chosen | Candidates | Findings | ADR |
| -- | ------- | ------ | ---------- | -------- | --- |
| AD-01 | Layer directions that hold but are not enforced | B: add them to the existing scan and lint | none | AUD-009 | no ADR needed |
| AD-02 | Feature boundaries in the UI | A, plus removing two accidental edges | RC-06, RC-02 | AUD-010 | no ADR needed |
| AD-03 | Core cycles and leaf modules | B: for the cycles, a type leaf then the cheap back edges; separately, an id leaf | RC-23, RC-22, RC-15, RC-20, RC-21 | AUD-008, AUD-035 | no ADR needed |
| AD-04 | Further workspace packages | A: do nothing now; ADR-279 stands | RC-21, RC-23, RC-22 | AUD-008 | one ADR per package (ADR-279) |
| AD-05 | Core state written by the UI | B: arguments, when the files are next changed | none | AUD-007 | no ADR needed |
| AD-06 | Where workflows live | B: workflow functions in `src/store` | RC-09 | AUD-015, AUD-034 | no ADR needed |
| AD-07 | Owner of autosave and start-up reopen | B: a store-level module | RC-10 | AUD-001, AUD-002 | no ADR needed |
| AD-08 | Owner of the selection context; one store or two | B: two fields move into `useDesign` | RC-13 | AUD-029 | no ADR needed |
| AD-09 | Derived state and the working copy | A: do nothing, plus one invariant test | RC-14, RC-12 | AUD-004, AUD-005 | no ADR needed |
| AD-10 | The store's write contract and file structure | B: actions only, a surface test, slices on the existing seam | RC-11, RC-10, RC-12 | AUD-003, AUD-005, AUD-032 | no ADR needed |
| AD-11 | Editor decomposition | B: file moves along existing seams, tests first | RC-01, RC-02, RC-03, RC-07, RC-04, RC-05 | AUD-011, AUD-018, AUD-027 | no ADR needed |
| AD-12 | The export error gate | B: one predicate, six gate sites | RC-08 | AUD-014 | no ADR needed |
| AD-13 | Edit refusals as text | B: the reason as a value beside the text | none | AUD-012 | no ADR needed |
| AD-14 | The viewer boundary | A: do nothing in code; write the contract down | RC-24, RC-25, RC-26 | AUD-016 | no ADR needed |
| AD-15 | Access to persistence; adapters | A: do nothing | RC-28 | none | no ADR needed |
| AD-16 | Testing boundary | B: the characterization tests the candidates name | all moving candidates | AUD-011, AUD-017, AUD-020, AUD-021, AUD-023, AUD-024, AUD-031 | no ADR needed |
| AD-17 | Variants behind device flags | the user decides; then delete one side | RC-27, RC-03, RC-07 | AUD-021, AUD-025 | no ADR needed |
| AD-18 | Large core functions and files | A for most; B for validation and the drawers branch, on trigger | RC-15, RC-16, RC-17, RC-18, RC-19, RC-29 | AUD-028 | no ADR needed |
| AD-19 | The written architecture | B: correct the documents | none | AUD-011, AUD-016, AUD-026 | no ADR needed |

Seven of the nineteen choose (A) in whole or in part: AD-02, AD-04, AD-09, AD-14, AD-15, AD-17 (until the user
decides) and AD-18. "Do nothing" is weighed in every section.

---

## AD-01 — Layer directions that hold but are not enforced

**Context.** Counted in this batch from the edges of [data/dependency-graph.json](data/dependency-graph.json)
(production files, by top-level directory): `src/store` has no edge to `src/ui` or `src/viewer`; `src/persist` has
none to `src/store`, `src/ui`, `src/viewer` or `src/online`; `src/online` has none to `src/store`, `src/ui` or
`src/viewer`; `src/shared` imports nothing. None of these four facts is enforced: the scan's rule function covers
core, packages and viewer → ui only (`tests/core-boundary.test.ts:49` to `tests/core-boundary.test.ts:69`), and the
lint blocks name `src/core`, the packages and `src/viewer` (`eslint.config.js:61` to `eslint.config.js:75`).
`src/shared` is named in no lint block although ADR-219 states its rule
([architecture-current.md](architecture-current.md) section 14, row 9).

| | A: do nothing | B: add four cases to the existing scan and lint | C: packages or a dependency tool as the boundary |
| --- | --- | --- | --- |
| Maintainability | same; a first wrong import lands unnoticed | better; the direction is a failing test | better for the cut-out part only |
| Complexity | same | a few lines in two files that already hold such rules | much higher: manifests, configs, or a new tool |
| Testing | same | the self-test (`tests/core-boundary.test.ts:89`) gains one planted import per case | per-package suites |
| Performance | same | same | same |
| Migration risk | none | none expected: zero edges to fix today | high: moves files, touches every importer |
| Effort | none | S | L per layer; a tool is a new dependency |

**Chosen: B.** **Reason.** The rules are already true, so pinning them is judged one small change with no allowance
(effort S; not measured),
and it uses the two means ADR-219 chose. (C) is ADR-279's road and is weighed in AD-04; a dependency tool is a new
dependency, which the audit may not assume.

**Relates to.** Findings: AUD-009. No candidate; roadmap phase architecture-enforcement. Also carries the scan case of AD-10.
**ADR.** No ADR needed (ADR-219 already decides "lint rules and a source-scan test"; this extends its list).
**What would change this decision.** An edge that the regenerated graph or the new scan finds and that has a good
reason to exist: then that rule gets a named allowance instead of being dropped.

## AD-02 — Feature boundaries in the UI

**Context.** `src/ui` is flat except `shell/` and `info/`; features are file-name groups with eight mutual pairs
([architecture-current.md](architecture-current.md) section 3). The cross-feature edges found by reading are listed
in [editor-splitability.md](editor-splitability.md) ("Cross-feature dependencies"). One is accidental at scale: 21
of the 22 importers of `src/ui/Dialogs.tsx` want only the shell it re-exports (`src/ui/Dialogs.tsx:44`), which
makes a file with churn 56 a dependency of files that never use it (RC-06). Another is a whole-module re-export
(`src/ui/Project.tsx:2247`).

| | A: keep layers and flat files (do nothing structural) | B: A plus remove the accidental edges | C: feature folders with one public index each and an allow-list |
| --- | --- | --- | --- |
| Maintainability | same | better: the false hotspot goes, importers name what they use | unclear: the editor, project and room features are one screen and would need wide indexes |
| Complexity | same | lower (fewer edges) | higher: a feature map that does not exist today, plus a rule file |
| Testing | same | the type checker proves an import-path change | a new scan to write and keep |
| Performance | same | same (both files are in the main bundle; theoretical) | same |
| Migration risk | none | low | high: about 113 files move, every relative import and many test imports change |
| Effort | none | S | L |

**Chosen: B.** **Reason.** The measured cost of the missing feature boundaries is small: the UI hotspots have 6 to
13 transitive production dependents ([editor-splitability.md](editor-splitability.md), "Transitive impact"). The
one edge that distorts the graph is removed by changing import lines. (C) would be this audit inventing a feature
map; `docs/architecture.md:97` says the existing grouping comes from file names, not from the import graph.

**Relates to.** Findings: AUD-010. RC-06 (reduces), RC-02 (the barrel line goes with the split). **ADR.** No ADR needed.
**What would change this decision.** A second team or a second app consuming part of the UI; or a regenerated
feature graph, after RC-01 and RC-02, that still shows mutual pairs costing review time.

## AD-03 — Core cycles and leaf modules

**Context.** Three value cycles in core, allowed as one exact 16-file group by the guard
(`tests/core-boundary.test.ts:300`, `tests/core-boundary.test.ts:405`). The document file joins them through two
type-only imports (`src/core/projectDoc.ts:9`, `src/core/projectDoc.ts:11`). Cycle (c) is closed by three back
edges, two of which exist because a general helper sits in a specific file (RC-22). `newId`
(`src/core/design.ts:28`) is the only thing 18 files want from a 1662-line file with churn 52 (RC-15); that file is
in no import cycle, so the id leaf is a fan-in matter (AUD-035) and is kept apart from the cycle work below.
`docs/architecture.md:90` says the parts import each other one way, which is false today.

| | A: do nothing | B: type leaf, two helper moves, output functions above the builder; separately an id leaf | C: break all three cycles; one directory per cluster |
| --- | --- | --- | --- |
| Maintainability | same; the sentence in the document stays false | better: "depends on the project shape" stops meaning "depends on move, placement and model code" | best on paper |
| Complexity | same | lower: fewer edges, a smaller allowed group | mixed: cycles (a) and (b) would need injected functions (RC-20, RC-21) |
| Testing | same | the guard is edited to the smaller group and proves it; the row golden (`tests/project-rows-golden.test.ts:1`) pins output | same guard; much more to re-verify |
| Performance | same | same (type and import moves; theoretical) | same |
| Migration risk | none | low: behind the barrel and re-exports | high in a cluster that is still settling (churn 1 on two recently split files, RC-22) |
| Effort | none | S each | L |

**Chosen: B**, in two parts that do not depend on each other.

1. **Cycles (AUD-008).** RC-23 first, then RC-22. The order is required, not only convenient. Computed with
   `python3 -I tools/architecture-audit/closure.py --scc` from the audit's graph (edges changed as the candidates
   describe; no code changed, so theoretical): under the guard's rule, which counts type edges, RC-23 alone turns the
   16-file group into groups of 5, 5 and 3; RC-23 then RC-22 gives 5, 3 and 3; RC-22 alone gives 12 and 3, with
   `src/core/variables.ts` still inside the group of 12. Cycles (a) and (b) stay (RC-20, RC-21: do nothing).
2. **Leaf module (AUD-035).** RC-15 step 1, the id leaf, at any time. It changes no cycle: its reason is that 18
   files import a large file for one helper.

**Reason.** Each move removes import edges without putting a parameter or a callback in their place; what each adds
is small and named (RC-23: one re-export; RC-22: one output file above the builder; RC-15 step 1: one leaf file). The
guard turns each cycle step into a checked one. (C) trades visible imports for invisible parameters in two cycles
that are one algorithm each. Why RC-22 and RC-23 are recommended and RC-21 is not, although its first cut would also
shrink a value cycle from five files to three: a cycle cut is recommended only when its effect was computed, it
moves declarations or stateless helpers at cost S, and it serves a written rule or precondition
([editor-splitability.md](editor-splitability.md), RC-21). RC-21 meets the first condition only.

**Relates to.** Findings: AUD-008, AUD-035. RC-23, then RC-22 (reduce; RC-22 depends on RC-23); RC-20, RC-21 (do nothing); RC-15 step 1 (reduces fan-in, independent). **ADR.** No ADR needed: `Connection`
keeps every field, so the saved project shape and `PROJECT_SCHEMA` (`src/core/projectDoc.ts:307`) do not change.
**What would change this decision.** `src/core/variableCore.ts` importing the document file by value (the edge
would only move; not checked beyond the graph); or the guard, once edited after both steps, still finding the builder or `src/core/variables.ts` in a cycle.
For (a) and (b): a package cut that needs one member without the others (AD-04).

## AD-04 — Further workspace packages

**Context.** ADR-279 is implemented and decides that the domains become private workspace packages, one ADR each,
in the order kernel, catalog, model, cutlist, hardware, room, shopping, persist, online, viewer
(`docs/adr-done/ADR-279-split-the-app-into-workspace-packages-starting-with-the-nest.md:52`); two exist. Gap G-549
tracks the rest (`docs/adr/GAPS.md:1480`). Measured in [modules/core.md](modules/core.md): the kernel cluster (17
files) imports no other cluster; the model cluster imports the kernel plus four edges into the design cluster;
above the model every cluster pair with edges has them in both directions.

| | A: do nothing now; keep ADR-279 as the direction | B: extract the kernel next | C: extract the model and the clusters above it now |
| --- | --- | --- | --- |
| Maintainability | same | slightly better: the bottom layer gets a manifest | better only after the mutual cluster edges are gone |
| Complexity | same | one more `package.json` and `tsconfig.json`; the kernel's rule is already "imports nothing" | high: a package may not import upward, so every mutual edge must be cut first |
| Testing | same | the kernel's tests move to the package | large test moves |
| Performance | same | same (source packages, no build step; theoretical) | same |
| Migration risk | none | medium for little: `src/core/types.ts` re-exports kernel types to 158 importers (RC-19) | high |
| Effort | none | M | L, repeated per package |

**Chosen: A.** The audit proposes no package. It records readiness: the kernel is extractable by the measured
graph; nothing above it is until AD-03 and further untangling are done. **Reason.** What a kernel package would
enforce ("imports nothing above it") can be enforced today by one more case in the existing scan at a fraction of
the cost, and no measured problem is caused by the kernel living in `src/core`. The order of ADR-279 is not
contradicted: its next step is the kernel, and this decision says only that the audit found no evidence to do it
now.

**Relates to.** Findings: AUD-008. RC-23, RC-22 (prerequisites of any model or project package); RC-21 (cycle (b) is reconsidered only
here). **ADR.** Building any package needs its own ADR by ADR-279's own rule. Stopping or reordering the programme
would change a settled decision and need a new ADR that links ADR-279; this decision does neither.
**What would change this decision.** The user asking for the next package (G-549 is their request); or a second
consumer of core code outside this app.

## AD-05 — Core state written by the UI

**Context.** "Core is pure" has two behavioural exceptions (verified by reading). The wizard engine's `check` keys
its cache on a board version held in module state (`src/core/wizard/engine.ts:207` to
`src/core/wizard/engine.ts:209`, state at `src/core/wizard/steps.ts:145`), which a component sets during render
inside `useMemo` (`src/ui/wizardParts.tsx:702`, `src/ui/wizardParts.tsx:705`). The catalog's availability check
reads a flag (`src/core/catalog/types.ts:141`, `src/core/catalog/types.ts:147`) that a UI module sets at import
(`src/ui/Catalog.tsx:46`). The import guards pass, because the coupling is by call order, not by import. No
candidate of batch S3-A covers these two; they are listed there under "Dependency-inversion violations".

| | A: do nothing | B: pass the value as an argument when the file is next changed | C: forbid module-level `let` in `src/core` by a scan, now |
| --- | --- | --- | --- |
| Maintainability | same; a core function answers by caller history | better: the dependency is in the signature | best, at once |
| Complexity | same | slightly lower | higher now: the placement `WeakMap` (`src/core/projectPlace.ts:179`) and any counter need allowances |
| Testing | tests must set module state first | tests pass a value | a new scan |
| Performance | same | same if the cache key takes the argument (theoretical) | same |
| Migration risk | none | low to medium: the wizard has two live variants behind a flag (AD-17) | medium: forces both changes immediately |
| Effort | none | S each | M |

**Chosen: B**, opportunistically: after AD-17 for the wizard, and with the next catalog change for the flag. Until
then both are written down as named exceptions (AD-19). **Reason.** The exceptions are real but have no reported
failure; changing the wizard before the user picks a variant would be done twice. A blanket scan (C) would need
allowances on its first day.

**Relates to.** Findings: AUD-007. No candidate (a decision this batch adds; it does not contradict batch S3-A, which lists the two
facts without a verdict). Depends on AD-17. **ADR.** No ADR needed: function signatures inside core and the UI; no
document type.
**What would change this decision.** A reproduced wrong answer from `check` or from the availability check caused
by call order: then it is a bug fix and goes first.

## AD-06 — Where workflows live

**Context.** "Save a new document, open it only if the save worked" is written at twelve UI sites (counted in
review pass 3 with `git grep -n "saveProject(\|saveDesign(" -- src`, each site read; the same list as RC-09 and
AUD-015). Nine are for a project: `src/ui/shell/ProjectsPage.tsx:122`, `src/ui/shell/ProjectsPage.tsx:167`,
`src/ui/Dialogs.tsx:106`, `src/ui/Dialogs.tsx:237`, `src/ui/ProjectTemplates.tsx:404`, `src/ui/WallFill.tsx:199`,
`src/ui/RoomFill.tsx:393`, `src/ui/History.tsx:312`, `src/ui/shell/importFile.ts:101`. Three are for a piece:
`src/ui/shell/importFile.ts:105`, `src/ui/ShareDialogs.tsx:216`, `src/ui/wizardParts.tsx:751`. Not a site:
`src/ui/Variables.tsx:499` saves a copy and does not open it. The first version of this decision counted five. A
new piece is also written twice, by its caller and by autosave (AUD-034). `src/store` already holds state-less workflow
modules (`src/store/saveToCatalog.ts:1`, `src/store/versions.ts:1`).

| | A: do nothing | B: one workflow module in `src/store`, one function per document kind | C: a named application layer (`src/app`) with use-case modules |
| --- | --- | --- | --- |
| Maintainability | same; the rule is remembered a thirteenth time | better: one implementation of a rule that protects user data | better, with a new directory to explain |
| Complexity | same | lower (twelve sequences become twelve calls) | higher: a new layer, new lint cases, moved files |
| Testing | only through the app | a unit test with a failing save | same as B |
| Performance | same | same | same |
| Migration risk | none | low; the copies differ, so only the common steps move, one site per change | medium: `saveToCatalog`, `versions`, the facade would move too |
| Effort | none | S to M (nine UI files) | M to L |

**Chosen: B**, with the scope of AUD-015: `createAndOpenProject(make)` **(proposed)** for the nine project sites and
`saveAndLoadDesign(design)` **(proposed)** for the three piece sites, in one module. The piece function loads with
`fromStorage` after its own save, which is the correction of AUD-034. **Reason.** The place exists and already has
two modules of this kind. A new layer (C) would be a
rename of part of `src/store` and add a boundary nothing measured asks for.

**Relates to.** Findings: AUD-015, AUD-034. RC-09 (reduces). Convenient before AD-07. **ADR.** No ADR needed.
**What would change this decision.** `src/store` gaining so many workflow modules that its stores are hard to find;
then a sub-directory inside `src/store` is the next step, still not a new layer.

## AD-07 — Owner of autosave and start-up reopen

**Context.** A status badge reopens the last document, autosaves and shows the result
(`src/ui/shell/SaveStatus.tsx:38`, `src/ui/shell/SaveStatus.tsx:66`, `src/ui/shell/SaveStatus.tsx:86`), mounted in
the bar (`src/ui/shell/AppBar.tsx:377`). It writes the store without an action (`src/ui/shell/SaveStatus.tsx:60`).
No unit test imports it (measured, RC-10). After a failed reopen the placeholder can be saved and the pointers
overwritten (verified by reading, not run: `src/ui/shell/SaveStatus.tsx:46`, `src/ui/shell/SaveStatus.tsx:47`,
`src/ui/shell/SaveStatus.tsx:70`, `src/ui/shell/SaveStatus.tsx:80`, `src/ui/shell/SaveStatus.tsx:88`, with
`pristine` false at `src/store/designStore.ts:470`). No page-hide flush exists.

| | A: do nothing, but write the characterization tests | B: a store-level module started once; the badge only reads | C: saving inside the commit, or as store middleware |
| --- | --- | --- | --- |
| Maintainability | same; saving stays a side effect of a badge | better: the policy has an owner that is not a component | mixed: the commit paths gain a side effect |
| Complexity | same | same logic, one module; one UI → store write removed | higher: `commit` is synchronous and pure of storage today (`src/store/designStore.ts:150`) |
| Testing | tests through a rendered component; time and storage set up as described below the table | the module tested with no rendering; the same set-up question (below the table) | every store test would need storage stubbed |
| Performance | same | same expected; one store subscriber and the two timers (theoretical, not run) | unknown |
| Migration risk | none | medium: the data-safety path; one commit switches, never two savers | high: touches the path every edit takes; ADR-231 describes that path |
| Effort | S (tests only) | M, mostly tests | L |

**How the save tests control time and storage (theoretical; nothing was built or run; review pass 5).** An earlier
version of the table said "fake timers and the real store". The repository has no test that combines fake timers
with the fake IndexedDB (`tests/drag-glue.test.tsx:73` and `tests/orbiting.test.ts:99` use fake timers and open no
database), and the fake IndexedDB schedules its work through `setImmediate`, which fake timers replace unless told
otherwise ([testing-audit.md](testing-audit.md) section 6.4). Two approaches, for (A) and for (B) alike:

1. `vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })` with the real store and the fake
   IndexedDB, for the cases that count stored rows and pointers.
2. `src/store/libraryStore.ts` mocked with promises the test resolves or rejects itself, the way
   `tests/audit-saving.test.tsx:11` mocks `src/persist/db.ts`. The cases that need a load or save promise the test
   controls (nothing written before the reopen settles; a failing save; the failed reopen of AUD-001) can only be
   written this way; they pin the calls made to the library store, not what reaches IndexedDB.

Which one each case uses is decided by the first run on the unchanged code (MU-01 of
[migration-roadmap.md](migration-roadmap.md)).

**Chosen: B**, in three separate steps: (1) the eight characterization cases of RC-10 against the unchanged
component; (2) the move, behaviour identical (AUD-002); (3) only on the user's decision, the two behaviour changes:
what happens after a failed reopen (AUD-001) and a flush on `pagehide`. AUD-001 names the same step and order.

**Open design problem of step 2** (verified by reading; behaviour not run, theoretical). How the module decides that
a store notification is a change to save is not settled. An earlier version of this section said "one subscriber
that compares two numbers"; that does not work. The assistant preview runs its plan on the live store and then
restores the state (`src/store/assistantRun.ts:63`, `src/store/assistantRun.ts:80`); each previewed call sets a new
`dirtyAt` and `pristine: false` (`src/store/designStore.ts:187`, `src/store/designStore.ts:188`), and a store
subscriber is called for each of those states. Comparing `dirtyAt` detects them; it does not skip them. Guards that
would work, by reading only: decide when the timer fires, against the store as it is then, and write only a document
that differs from the one last written or loaded; or let the preview mark itself and ignore notifications while the
mark is set. Case 8 of RC-10 (a preview that is not applied writes nothing) is written first and decides. **Reason.** It removes a component-lifetime dependency, a
direct store write and a UI-side storage sequence, and makes the most important side effect testable. It adds one module with a subscriber and the open problem above.
(A) is acceptable only with step 1, which is worth doing in every case.

**Relates to.** Findings: AUD-001, AUD-002. RC-10 (reduces). Before AD-08 and before the later slices of AD-10 (ordering constraint 5 of
[editor-splitability.md](editor-splitability.md)). **ADR.** No ADR needed: no document shape and no Dexie schema
changes. Step 3 changes when rows are written; it is the user's decision, still not a schema change.
**What would change this decision.** The characterization tests showing that the effects' timing cannot be
reproduced by a subscriber (for example a write that today waits for a React commit); then (A) with the tests.

## AD-08 — Owner of the selection context; one store or two

**Context.** `useDesign` holds the document, the models, the selection, the histories, gestures and view flags in
one object (`src/store/designState.ts:61`). The pinned and entered space ids live in `useUi` with a twin design id
each (`src/store/uiStore.ts:96` to `src/store/uiStore.ts:102`), are invalidated after the fact by effects
(`src/store/useEntered.ts:20`) and are read through `useUi.getState()` inside a `useDesign` selector
(`src/store/useEntered.ts:13`). Requirement 8 asks not to add stores to increase the number of modules.

| | A: do nothing | B: move `pinnedId` and `enteredId` beside `selectedId` | C: split `useDesign` into a document store and a session store |
| --- | --- | --- | --- |
| Maintainability | same; the pattern is copied for the next per-design id | better: two fields, two effects and two cross-store reads go | clearer classes, at the price of a transaction between stores |
| Complexity | same | lower | higher: every commit sets document, model, selection and history in one `set` (`src/store/designStore.ts:203`) |
| Testing | component tests only | store-level tests without a component | 103 test files import the store (RC-11) |
| Performance | same | one render window with a stale id closes (theoretical; not reproduced) | unknown; two notifications per edit unless batched |
| Migration risk | none | low; the assistant catalogue test must list the moved actions (`tests/assistant.test.ts:31`) | high: 83 production importers; undo, autosave and the assistant restore assume one state object |
| Effort | none | S | L |

**Chosen: B.** `hoverId` stays in `useUi`. No store is added or split. **Reason.** It removes state and effects
instead of adding a boundary. (C) answers a classification concern, not a measured defect, and would undo the
one-set property that `tests/store-shape.test.ts:35` pins.

**Relates to.** Findings: AUD-029. RC-13 (reduces). After AD-07; changes the surface that AD-10 pins. **ADR.** No ADR needed for B
(memory-only fields, `src/store/uiStore.ts:95`). (C) would change ADR-231 and need a new ADR.
**What would change this decision.** A measured render or correctness problem that only a split fixes; none was
measured in this audit.

## AD-09 — Derived state and the working copy

**Context.** Models are stored in the commit that changes their source (`src/store/designStore.ts:184`,
`src/store/designStore.ts:370`); the view is derived once per state in a single memo slot
(`src/store/useView.ts:123`, `src/store/useView.ts:129`). Some piece models are built more than once per edit
(`src/store/designStore.ts:126`, `src/store/designStore.ts:176`, `src/store/useView.ts:150`;
[modules/store.md](modules/store.md) ST-03): the cost is not measured by this audit. The repository records one
earlier timing, not re-run here: `docs/backlog.md:489` (N435, 2026-11-27) gives "commit 12.6-18.5 ms plus 1.2-1.6 ms
per mounted `useView()`" for one move in a 60-piece project, over the user's 10 ms threshold of that row; its harness
(`tests/project-edit-time.test.ts:26`) sets no fastener edge, so the per-piece build of `src/store/useView.ts:150` is
not in it. The piece open from a project is a second
copy kept equal by three code paths (`src/store/designStore.ts:204`, `src/store/designStore.ts:265`,
`src/store/designStore.ts:292`; ST-01): no divergence was found by reading.

| | A: do nothing, plus an invariant test | B: reuse built piece models between the commit and the view | C: derive everything by selector; make the open piece a selector of the project |
| --- | --- | --- | --- |
| Maintainability | same; the equality rule becomes a test | slightly better | one source of truth, at the price of rewriting how every editor reads `design` |
| Complexity | same | a cache or a wider model type to keep correct | high |
| Testing | better: a seeded action sequence asserts the copy equals its project piece | needs equivalence tests | very large |
| Performance | same | fewer builds (theoretical; the saving is not measured; the builds B would remove are conditional: staggered rows, or a typed fastener edge) | a build per subscriber unless memoised |
| Migration risk | none | medium: `buildModel` has no cache today by design | high: 495 `useDesign` call sites in 60 files outside the store ([architecture-current.md](architecture-current.md) section 6) |
| Effort | S (the test) | M | L |

**Chosen: A.** **Reason.** ADR-004's rule is met by one build per edit shared by every view, and
`src/store/useView.ts` is the single place results are derived (RC-14: do nothing). The duplicate builds are a
performance hypothesis without a measurement; the working copy is a risk for future actions, which an invariant
test covers without changing code.

**Relates to.** Findings: AUD-004, AUD-005. RC-14 (do nothing), RC-12 (its pass-order golden sits in the same test file family). **ADR.** No ADR
needed.
**What would change this decision.** A measured commit time on a large project that points at the repeated builds
(needs a browser profile or a benchmark; the user's word under `browser-on-demand`); or the invariant test finding
a divergence.

## AD-10 — The store's write contract and file structure

**Context.** The contract "every edit goes through `commit` or `commitProject`" is a comment
(`src/store/designStore.ts:148`). Four UI files write the store directly (`src/ui/Output.tsx:132`,
`src/ui/ProjectSettings.tsx:39`, `src/ui/DefinitionLists.tsx:65`, `src/ui/shell/SaveStatus.tsx:60`; counted with
`grep -rn "useDesign.setState" src`), touching `notice` and `pristine` only. No `useDesign` action sets or clears `notice` on its own today (it is set
inside other actions, for example `src/store/designStore.ts:162`); the only action named `setNotice` belongs to
`useUi` (`src/store/uiStore.ts:143`) and writes the other notice channel, which stays separate
([architecture-target.md](architecture-target.md) section 6), so the notice action is a new one. The store file is one 1238-line
creator with 97 action entries; three action families already live in slice files behind a helper type
(`src/store/designStore.ts:739`, `src/store/designStore.ts:1112`, `src/store/designStore.ts:1113`,
`src/store/designState.ts:535`). 83 production files import the store (RC-11).

| | A: do nothing | B: two small actions, one scan case, a surface-list test; further slices on the existing seam | C: several stores, or a store whose `setState` is not exported |
| --- | --- | --- | --- |
| Maintainability | same | better: the contract is a test; review size falls per slice | mixed |
| Complexity | same | same per function (the file is long, not tangled: cyclomatic maximum 23, RC-11) | higher |
| Testing | same | a lost or added key is a visible diff | 103 importing test files; many use `setState` to arrange state |
| Performance | same | same | unknown |
| Migration risk | none | low per step; the file has churn 107, so one family per change | high |
| Effort | none | S for the contract; S per family, M in total | L |

**Chosen: B.** The commit paths, `settle`, `drillView`, the two closure variables and the three actions that use
them stay in the creator (RC-11 "must remain"); `commitProject` is not split (RC-12). **Reason.** The seam exists
and is used three times; the contract costs two actions and one scan case. Hiding `setState` (C) would break the
tests' way of arranging state for no production benefit.

**Relates to.** Findings: AUD-003, AUD-005, AUD-032. RC-11 (redistributes), RC-12 (do nothing), RC-10 (replaces the `pristine` write). Order: surface
test, AD-07, AD-08, then further slices. **ADR.** No ADR needed.
**What would change this decision.** The helper object growing past what a reader can hold (it has 13 members
today, RC-11): then stop slicing and leave the remaining families where they are.

## AD-11 — Editor decomposition

**Context.** Three files carry most of the editor: `src/ui/Inspector.tsx` 2354 lines, `src/ui/Project.tsx` 2247,
`src/ui/shell/EditorWork.tsx` with one 430-line component of cyclomatic 86 (measured, RC-01 to RC-03). Their
transitive production dependents are 8, 6 and 2. `src/ui/Project.tsx` and `src/ui/shell/EditorWork.tsx` have no
importing test. The only error boundary is around the 3D view (`src/ui/shell/ViewerSlot.tsx:25`).

| | A: do nothing | B: file moves along existing seams; logic that can be tested leaves the components | C: feature modules with props-only presenters and container components |
| --- | --- | --- | --- |
| Maintainability | same: large diffs and merge conflicts on files with churn 69 and 116 | better review size; no function gets simpler by moving (RC-01) | best separation on paper |
| Complexity | same | same per function; lower where a function leaves a component (room scan, sheet controller, crumbs) | higher: a second component per editor and prop types for everything the stores give today |
| Testing | two files unreachable without the whole app | hook and function tests become possible | best, after rewriting how about 130 store-hook call sites read state (55 and 77 in the two files) |
| Performance | same | same if no hook turns render-time rules into effects (theoretical risk named in RC-03) | unknown |
| Migration risk | none | low per move when each is its own short-lived change behind its test | high |
| Effort | none | S per editor; M per file | L |

**Chosen: B**, in this order: characterization tests; RC-01 and RC-02 independently; RC-03 and RC-07 only after the
flag decisions of AD-17. Two additions that are not splits:

- **An error boundary (AUD-018)**, placed once for both documents: one component of the shape of `ViewerBoundary`
  (`src/ui/shell/ViewerSlot.tsx:23`), used inside `App` around the page area (`src/ui/App.tsx:135`,
  `src/ui/App.tsx:137`) and around the editor (`src/ui/App.tsx:157`), below the top bar (`src/ui/App.tsx:126`), so
  the bar and the saving component stay mounted. Its text goes through `t()`. A catch on `start()`
  (`src/main.tsx:43`) is in scope as a second small change, since no boundary exists before the first render. Both
  come before the file moves.
- **The editor's runtime channels (AUD-011) stay**, as [architecture-target.md](architecture-target.md) section 5
  lists them: they are written down (AD-19) and get one contract test each where jsdom can see them (AD-16). The
  only channel replaced is the keep-sheet-closed module flag, which becomes an argument inside RC-03. The `fb:lens`
  event, the `#sheet-slot` lookup and focus by label are not replaced.

`src/ui/CanvasEditor.tsx`, `src/ui/Elevation.tsx` and `src/ui/RoomDrawings.tsx` are not touched (RC-04, RC-05).
**Reason.** The measured problem is file size and missing tests, not coupling: nothing outside notices these
files. (B) is honest about being mostly redistribution; its reducing parts are the extracted functions. (C)
replaces a working pattern ("components read stores"; callbacks at most three deep) with a larger one.

**Relates to.** Findings: AUD-011, AUD-018, AUD-027. RC-01, RC-02, RC-03, RC-07 (redistribute); RC-04, RC-05 (do nothing). The `Dialog` re-export out of `src/ui/Dialogs.tsx` is handled by AD-02. **ADR.**
No ADR needed. An ADR that changes layout would set `- Acceptance: browser`; a pure file move changes no layout.
**What would change this decision.** The user retiring the phone sheet or the canvas editor (half of
`EditorWork`'s branches leave with the flag; then RC-03 is redone or dropped); or churn on these files falling,
which removes the conflict cost that justifies the moves.

## AD-12 — The export error gate

**Context.** ADR-008: errors block export and are never hidden. "Any diagnostic of severity error" is spelled out
as a yes-or-no test at six UI sites in six files (the same list as RC-08 and AUD-014, each site read in review pass
3). Five are blocking gates: `src/ui/Output.tsx:138`, `src/ui/Shopping.tsx:197`, `src/ui/Assembly.tsx:188`,
`src/ui/shell/MoreMenu.tsx:59`, `src/ui/useNesting.ts:24`. One only warns: `src/ui/ShareDialogs.tsx:282`. Six further
sites count errors for display and block nothing (`src/ui/Output.tsx:39`, `src/ui/ReviewPack.tsx:80`,
`src/ui/CatalogPage.tsx:82`, `src/ui/Inspector.tsx:404`, `src/ui/ShareDialogs.tsx:285`,
`src/ui/shell/checkCounts.ts:15`); they are counters, not gates, and are out of scope. The core helper for the gate
has no production caller (`src/core/build.ts:276`; RC-08). The JSON exports are not gated
([review/pass-2.md](review/pass-2.md), minor defect 3).

| | A: do nothing | B: one predicate, six gate sites, one table test | C: a gate inside the export functions themselves |
| --- | --- | --- | --- |
| Maintainability | six one-line copies of a stable rule | one definition of "blocked" | the rule cannot be forgotten by another export |
| Complexity | same | slightly lower | higher: exports would return a refusal that every caller must show |
| Testing | spread over feature tests | one table: each export, print and share control with an error present | same table |
| Performance | same | same | same |
| Migration risk | none | low; the More menu reads the piece model on purpose and must keep doing so | medium: changes each export's signature |
| Effort | none | S | M |

**Chosen: B.** **Reason.** A hard rule gets one enforcement point at the cost of six one-line edits; the table test
is worth having in either case. Whether the JSON exports should be gated is a product question for the user, not
decided here.

**Relates to.** Findings: AUD-014. RC-08 (reduces). **ADR.** No ADR needed: the parameter type is widened; no type of
`src/core/types.ts` changes.
**What would change this decision.** Another export added without the gate before this is done: then (C).

## AD-13 — Edit refusals as text

**Context.** A refused edit travels as a translated sentence: produced in core (`src/core/sizeLock.ts:101`), stored
as `notice` (`src/store/designStore.ts:162`), and recognised in the UI by a regular expression built from the same
translation keys (`src/ui/Inspector.tsx:201` to `src/ui/Inspector.tsx:213`). Translation does not break it; a
reworded sentence on one side does ([review/pass-2.md](review/pass-2.md), minor defect 2). The commit already
returns the refusal to its caller (`src/store/designStore.ts:163`). No candidate of batch S3-A covers it; it is
listed there under "Implicit behavioural contracts".

| | A: do nothing | B: a `noticeKind` value set beside the text in the store | C: refusals as diagnostics with codes, carried by core types |
| --- | --- | --- | --- |
| Maintainability | a silent break when a sentence is reworded | the UI switches on a value | uniform with ADR-008's diagnostics |
| Complexity | same | lower: the matcher and its three templates go | higher: a new diagnostic channel for edits |
| Testing | none found for the matcher's contract | a store test: a locked resize sets the kind | larger |
| Performance | same | same | same |
| Migration risk | none | low: one memory-only store field; core must return the reason, not only the text | medium to high |
| Effort | none | S | M |

**Chosen: B**, low priority. **Reason.** It replaces a string contract with a value and removes code. (C) is the
principled form, but it changes core result types and is not justified by one consumer.

**Relates to.** Findings: AUD-012. No candidate (a decision this batch adds; consistent with batch S3-A's remark that "a typed reason
is available"). **ADR.** No ADR needed for B as described: `resizeBlocked` returning a small object is a function
signature, and `noticeKind` is store state. (C) would add to `src/core/types.ts` and need an ADR (ADR-011).
**What would change this decision.** A second place that needs to tell refusals apart: then (C) is worth its ADR.

## AD-14 — The viewer boundary

**Context.** The viewer is lazy, mounted only when shown, imports nothing from `src/ui` or `src/persist`, and draws
the shared derived view (`src/ui/shell/ViewerSlot.tsx:7`, `src/ui/shell/EditorWork.tsx:336`,
`src/viewer/ViewerScene.tsx:1428`). It edits the document on eleven paths, each named by an ADR
([modules/viewer.md](modules/viewer.md) section 6). CLAUDE.md's exception list omits ADR-203 item 9, ADR-303 and
ADR-308 and names ADR-169, which has no viewer code; `docs/architecture.md:23` names only Move and Turn. Two edits
build the next document value in the viewer (`src/viewer/modelResize.ts:45`, `src/viewer/wallPictureDrag.ts:64`).
No test imports `src/viewer/ViewerScene.tsx` or `src/viewer/Viewer3D.tsx`.

| | A: do nothing in code; write the contract and the true exception list down | B: named store actions for the two inline edits; split `ViewerScene` by component | C: a command interface the viewer receives as props; no store import in `src/viewer` |
| --- | --- | --- | --- |
| Maintainability | better documents, same code | better: the viewer stops knowing two document shapes | strongest isolation |
| Complexity | same | the split redistributes 2009 lines | higher: the viewer's 30 static import edges into `src/store` (stage 1 graph) become props |
| Testing | same (none in CI) | no proof of equivalence in CI for the split | a stubbed viewer could be driven by tests; needs a test renderer the repository does not have |
| Performance | same | unknown; not measurable in CI | unknown |
| Migration risk | none | high for the split (invisible to CI); low for the two actions | high |
| Effort | S | S for the two actions; L for the split | L |

**Chosen: A now.** From (B), only the two named actions, and only when those files are next changed for a
feature. Optional and last: move `src/viewer/renderBridge.ts` to `src/shared` so `src/ui` has no static import of
`src/viewer`. **Reason.** The files are leaves (7 and 6 transitive production dependents) and change less often
than the editor; any restructuring has no CI proof. The cheapest real improvement is a true description.

**Relates to.** Findings: AUD-016. RC-24, RC-26 (do nothing); RC-25 (not evaluated: its body was not read, so it is only "no change proposed now"). **ADR.** No ADR needed for A. Changing the rule itself (what the
viewer may edit) is ADR-014 territory: each new edit path has needed, and would need, its own ADR.
**What would change this decision.** A routine before-and-after browser run for the viewer (the user's word,
toggle `browser-on-demand`): with that gate, the pure part of `Panels` (`src/viewer/ViewerScene.tsx:1413`) as a
tested function is the first step (RC-24).

## AD-15 — Access to persistence; adapters

**Context.** The UI may not import `src/persist/db` (`tests/layering.test.ts:55`); it goes through
`src/store/libraryStore.ts`, about 44 one-line pass-throughs. 22 UI files import other persist modules directly
(`grep -lE "from '(\.\./)+persist/" -r src/ui`: images, local preferences, models, backup, events, glTF, the
template file), which ADR-223 allows. `src/persist/db.ts` holds 13 versions, 16 tables and the row functions
(RC-28). A port or interface type for storage: not found in the repo.

| | A: do nothing | B: route every UI → persist import through the facade | C: storage behind an interface with injected implementations |
| --- | --- | --- | --- |
| Maintainability | two routes to storage, one of them rule-bound | one door; a longer facade of pass-throughs | swappable storage that nothing needs |
| Complexity | same | higher line count, same behaviour | higher |
| Testing | tests already mock `src/persist/db` through the facade (`src/store/libraryStore.ts:8`) | same | fakes become easy; fake-indexeddb tests exist already |
| Performance | same | same | same |
| Migration risk | none | low | high |
| Effort | none | M | L |

**Chosen: A.** **Reason.** The rule that matters (the raw database and its row functions stay behind the store) is
enforced. The other modules are small adapters with their own purpose; passing them through a facade adds lines
and no protection. The schema file is long because history may not be edited (ADR-012).

**Relates to.** Findings: none. RC-28 (do nothing). The two structure tests beside this area, the backup table list (AUD-017) and the pin of shipped Dexie blocks (AUD-031), are not part of this decision; they are tests and sit under AD-16. **ADR.** No ADR needed. Making (B) a rule would extend ADR-223 and need a new
ADR.
**What would change this decision.** A second storage backend, or account sync for projects, needing the same UI
code over two stores: then an interface earns its cost.

## AD-16 — Testing boundary

**Context.** 349 test files; 164 production files have no direct test import (169 before review pass 5 corrected
the test map); two editor files and the save component
among them ([testing-audit.md](testing-audit.md) section 4; RC-02, RC-03, RC-10). Find-it stubs the 3D view and
forces three flags off (`tests/find-it/setup.tsx:29`, `tests/find-it/setup.tsx:97`). The browser scripts run on
request only; a coverage provider is not in the repo.

| | A: do nothing | B: the characterization tests each moving candidate names, merged before its move | C: a coverage threshold or a browser suite in CI |
| --- | --- | --- | --- |
| Maintainability | every move is unproven | each move has a pin | a number to chase |
| Complexity | same | more test files, each tied to one change | new tooling |
| Testing | same | goldens, a surface list, fake-timer and hook tests (see [architecture-target.md](architecture-target.md) section 11) | broad, not targeted |
| Performance | same | longer suite; not measured | much longer CI |
| Migration risk | none for tests; high for every later move | low | conflicts with ADR-015 (no committed browser suite) and needs a new dependency |
| Effort | none | S to L per test unit, a judgement (the roadmap sizes three of the seven baseline units L) | L |

**Chosen: B.** Besides the candidates' characterization tests, three kinds of test that no candidate names belong
here: the contract tests of the editor channels that stay (AUD-011); a test that every table of the current schema
is in the backup list or in a commented exclusion list (AUD-017); and a snapshot of the declared stores of every
shipped Dexie version (AUD-031). None changes production code. **Reason.** The tests are the cheap part of every
other decision and the only thing that makes the "redistributes" candidates safe. (C) is excluded by the repository's own rules.

**What is unproven about these tests (review pass 5; none was written or run).** "Cheap" above is a judgement
about the tests as a share of each change, not a measured cost, and four set-ups have a known doubt:

- **The autosave cases** need time and storage controlled together; the two approaches are under AD-07.
- **The model golden** (AUD-023, RC-17) cannot list panel ids as the model gives them: an id is built from the id of
  its space (`src/core/cabinet.ts:310`) and space ids are random (`src/core/design.ts:28`). Proposed: normalise ids
  by order of appearance, as `tests/panel-front-kind.test.ts:74` already does; the other options (a stub of
  `crypto.randomUUID`, committed fixture documents) are weighed in [testing-audit.md](testing-audit.md) section
  6.6. Determinism is checked by running the test twice on the unchanged code, the second time with the write
  switch off.
- **The stored-model invariant test** (AUD-004) cannot be driven by the assistant catalogue alone: the 47 names in
  `EXCLUDED` (`src/store/assistantActions.ts:473`) include `updateProject`, `addPiece`, `insertTemplate`,
  `replaceItem`, `editItem`, `backToProject` and `fillRoom`, which the test adds by hand, and each of the 108
  catalogue entries (`src/store/assistantActions.ts:93`) needs a hand-made valid call. The undo property test
  names its sequence length (the history is capped at 100 steps, `src/store/designStore.ts:116`) and leaves
  drilled edits to the project sequence (they do not push to `past`, `src/store/designStore.ts:181`).
- **The editor tests that render the canvas editor in jsdom**: `src/ui/CanvasEditor.tsx` reads element boxes
  (`src/ui/CanvasEditor.tsx:122`, `src/ui/CanvasEditor.tsx:374`) and observes sizes
  (`src/ui/CanvasEditor.tsx:342`); jsdom returns zero boxes, so what can be observed there is not known until the
  test is written.

The Dexie snapshot (AUD-031) is not the only file a new version edits: 14 assertions in 11 test files hard-code
the current version number (`git grep -n "verno).toBe(13)" -- tests` at the baseline, for example
`tests/backup.test.ts:387`).

**Relates to.** Findings: AUD-011, AUD-017, AUD-020, AUD-021, AUD-023, AUD-024, AUD-031. Every moving candidate: RC-01, RC-02, RC-03, RC-07, RC-08, RC-09, RC-10, RC-11, RC-13, RC-15,
RC-16, RC-17; RC-12 (golden only). **ADR.** No ADR needed.
**What would change this decision.** The user allowing a browser gate as a routine, which would add layout and 3D
to what can be pinned.

## AD-17 — Variants behind device flags

**Context.** Two wizards, two editor presentations and two catalog layouts are live behind device flags
(`src/ui/Wizard.tsx:67`, `src/ui/shell/EditorWork.tsx:236`, `src/store/useCanvasEditor.ts:10`). The default
find-it path forces all three off (`tests/find-it/setup.tsx:97` to `tests/find-it/setup.tsx:102`). RC-27: removing
one wizard deletes 389 or 421 lines and a flag, more than any split would.

| | A: keep both sides (do nothing) | B: the user picks; the other side and its flag are deleted with their translations | C: a flag registry with typed variants and a test matrix |
| --- | --- | --- | --- |
| Maintainability | every change is made or checked twice | best: code is removed | both sides kept, more formally |
| Complexity | same | lower | higher |
| Testing | one side of each flag is off the default path | one path to test | doubles the find-it matrix |
| Performance | same | smaller bundle (theoretical; not built) | same |
| Migration risk | none | low, after the decision; a user who prefers the removed side loses it | low |
| Effort | none | S per flag | M |

**Chosen: B, but only on the user's decision** (which wizard stays; whether the phone sheet or the canvas editor
stays; which catalog layout stays). Until then (A) holds and RC-03 and RC-07 wait. **Reason.** Removal is the only
change in the whole list that deletes whole components. The choice is a product decision; the audit cannot make it.

**Relates to.** Findings: AUD-021, AUD-025. RC-27 (reduces); gates RC-03 and RC-07 (AD-11) and the wizard half of AD-05. **ADR.** No ADR
needed.
**What would change this decision.** Usage evidence the repository does not hold (there is no telemetry, by rule);
so only the user's word.

## AD-18 — Large core functions and files

**Context.** `validateDesign` (`src/core/design.ts:1185`) and `validateProject`
(`src/core/projectValidate.ts:191`) are single functions with measured cyclomatic values of 156 and 380
([architecture-current.md](architecture-current.md) section 11); `buildCabinet` (`src/core/cabinet.ts:264`) is one
function of about 1225 lines. `src/core/design.ts` has four concerns and churn 52 (RC-15).

| | A: do nothing | B: move validation behind a golden; section validators; extract `visit` branches when next changed | C: a schema-driven validator or a generator pipeline of passes |
| --- | --- | --- | --- |
| Maintainability | correct, well-tested, long | better review size; per-function maxima fall | a different design |
| Complexity | same | same decisions, grouped (RC-16, RC-17: redistributes) | unknown; a new dependency for a schema library is not allowed |
| Testing | rules asserted one by one in feature tests | the validation golden and the model golden are the gain | everything re-proven |
| Performance | same | same (theoretical) | unknown |
| Migration risk | none | medium: message order and panel ids and push order must not change (saved overrides depend on them, RC-17) | high |
| Effort | none | S for the id leaf (AD-03); M for validation; M per branch | L |

**Chosen: A for** `src/core/types.ts` (RC-19), `src/core/room.ts` (RC-18) and the large single-purpose files
(RC-29). **B, on trigger, for** RC-15 step 2 (after its golden), RC-16 (after RC-15 step 2), and RC-17 (only the
drawers branch, when it is next changed for a feature, after the model golden and with `FUZZ_N=30000`).
**Reason.** `src/core/design.ts` and `src/core/cabinet.ts` have 219 and 201 transitive production dependents
([editor-splitability.md](editor-splitability.md), "Transitive impact"), so a mistake costs most here, and
nothing about them is tangled: they are long. The goldens are valuable with or without the
moves.

**Relates to.** Findings: AUD-028. RC-15 step 2 (reduces); RC-16, RC-17, RC-18 (redistribute); RC-19 (do nothing); RC-29 (not evaluated: the bodies of its eleven files were not read in stage 3, so it is only "no change proposed now"). **ADR.** No
ADR needed: no validator rule, no document field, no `SCHEMA_VERSION` (`src/core/design.ts:63`) changes. A
validator that accepted or rejected different documents would be a model change and need one (ADR-011).
**What would change this decision.** The golden corpus showing that message order already varies; or a new product
family that cannot reuse `buildCabinet` without first splitting it (ADR-007).

## AD-19 — The written architecture

**Context.** `docs/architecture.md` disagrees with the code in at least seven places
([architecture-current.md](architecture-current.md) section 14, rows 20 to 26): the "one way" sentence
(`docs/architecture.md:90`), Dexie at version 12 (`docs/architecture.md:19`; the code is at 13,
`src/persist/db.ts:242`), five pages (six in `src/ui/shell/usePage.ts:3`), stale line references and file counts.
CLAUDE.md's viewer exception list is behind the ADRs (AD-14), its layout section describes `src/store` and
`src/persist` more narrowly than they are, and it names one origins file where two exist
(`src/online/origins.ts:8`, `src/online/sellerOrigins.ts:5`).

| | A: do nothing | B: correct the two documents; add the ownership table and the named contracts | C: generate the architecture document from the audit's data files |
| --- | --- | --- | --- |
| Maintainability | readers are misled; the audit package is the only true description | one true description where people look first | always current while the generator runs |
| Complexity | same | none in code | a generator and its inputs to maintain |
| Testing | `pnpm docs:check` validates ids and links, not facts | same | a staleness check could be added |
| Performance | not applicable | not applicable | not applicable |
| Migration risk | none | none in code; rules in CLAUDE.md cite their incident (its own rule) | low |
| Effort | none | S | M |

**Chosen: B.** Content: the layer diagram and enforcement table of
[architecture-target.md](architecture-target.md) section 8, the state ownership table of its section 6, the named
contracts of its section 5, the true viewer exception list, `src/store` described as the application layer.
**Reason.** Several decisions here are "do nothing in code, write it down"; without this step they change nothing.
The audit's scripts stay tools of the audit; wiring them into the document (C) is a build feature nobody asked
for.

**Relates to.** Findings: AUD-011, AUD-016, AUD-026. No candidate; carries the documentation half of AD-01, AD-05, AD-09, AD-14 and AD-15. **ADR.** No
ADR needed. Implemented ADRs are not edited (for example ADR-014's stale verification line stays). Editing
CLAUDE.md is the user's call.
**What would change this decision.** Nothing found; (A) has no advantage except zero effort.
