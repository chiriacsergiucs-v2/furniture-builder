# Migration roadmap (batch S3-D)

Baseline: commit `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Every `path:line` below is valid for that commit, except citations of the audit's own scripts under `tools/architecture-audit/`, which are read from the working tree.

This is a **proposal**. Nothing in it is decided or scheduled: the repository builds a refactor only when the user
asks (ADR-016), so each of the 33 units below is something the user may pick, in whole, and each lands the way
CLAUDE.md says work lands (one row in `docs/backlog.md`; an ADR only for a change to the model, the design document,
the Dexie schema or the network boundary; the checks of _Verify before done_). No unit in this plan needs an ADR as
written; each unit's non-goals name the neighbouring change that would.

The machine-readable plan is [data/migration-plan.json](data/migration-plan.json): one object per unit with the
contract fields of `tools/architecture-audit/CONTRACTS.md` (`id`, `phase`, `scope`, `files`, `preconditions`,
`dependsOn`, `changes`, `nonGoals`, `acceptance`, `tests`, `improvement`, `rollback`, `findings`) and these extra
fields: `title`, `size`, `parallelGroup`, `gated`, `newFiles`, `editsProposed`, `userDecisions`, `candidates`,
`decisions`, `adr`, `ownProtection` (empty unless the unit edits production code with no baseline-protection unit
before it; see 'Protection of the units that edit production code').

Ids: `MU-NN` are units of this roadmap (MU-33 was added in review pass 5 and keeps the next free number, so the
ids are not in phase order at that one place); `AUD-NNN` are findings of [findings-register.md](findings-register.md);
`RC-NN` are candidates of [editor-splitability.md](editor-splitability.md); `AD-NN` are decisions of
[architectural-decisions.md](architectural-decisions.md); `BLOAT-NNN` are rows of
[code-bloat-audit.md](code-bloat-audit.md); `D1` to `D11` are the user decisions listed in this document. None of
them is a backlog id, a gap id or an ADR number of the repository.

## How to read a unit

- **Affected files** (`files`): paths that exist at the baseline and that the unit edits. Files the unit would
  create are listed apart (`newFiles`) and written "(proposed)" in the changes; their names are placeholders.
  `editsProposed` names files that an earlier unit of this plan creates and this unit edits. Every unit also adds
  one row to `docs/backlog.md`; that file is left out of the lists and of the overlap check.
- **Size** S, M or L is a judgement, with the meaning the findings register gives effort: S a few files or tests
  only; M one pull request that needs characterization tests first or touches one module widely; L a large test
  port or a pull request that touches many files. No size was checked by building anything.
- **Feasibility.** A unit says what would be written; whether it can be written that way is unproven until it is.
  Where the audit knows a specific doubt (fake timers with the fake IndexedDB, ids in a golden, the canvas editor
  in jsdom), the unit's preconditions name it.
- **Gated** means the unit's preconditions open with `user decision:`. A gated unit is never on the critical path.
- **Expected improvement** names a number and how to count it. "Redistributes" means the unit moves complexity
  without removing any, as batch S3-A's verdict says. No unit promises a run-time gain: such statements are
  "theoretical" unless the measurement unit MU-24 comes first.
- **Statements about what a change will do are theoretical.** This batch ran no test, build or browser script. The
  baseline numbers quoted are measured (stage 1 data) or counted with `git grep` on the baseline in this batch, and
  say which.

### How improvement is measured

`node tools/architecture-audit/run.mjs` computes fan-in, fan-out, cycles, sizes and complexity, but it reads the
commit to analyse from `data/baseline.json` (tools/architecture-audit/run.mjs:69) and writes into this package. To
measure a unit's effect, run it in a throw-away worktree whose `data/baseline.json` names the unit's merge commit and
compare the regenerated `data/metrics.json` and `data/dependency-graph.json` with the committed ones; the committed
package is not re-baselined (the goal file allows that only on the user's word). Whether the script runs cleanly
against a later commit was not tried in this batch. Counts given as `git grep` commands need no tool.

## Summary

| Unit | Phase | Title | Findings | RC | AD | Depends on | Size | Group | Gate |
| ---- | ----- | ----- | -------- | -- | -- | ---------- | ---- | ----- | ---- |
| MU-01 | baseline-protection | Store and saving characterization tests | AUD-020, AUD-001, AUD-002, AUD-003, AUD-005 | RC-10, RC-11, RC-12 | AD-16, AD-07, AD-10 | none | M | P1 | no |
| MU-02 | baseline-protection | Core goldens: full model, validation messages, upgrade matrix | AUD-023, AUD-028 | RC-15, RC-16, RC-17 | AD-16, AD-18 | none | M | P1 | no |
| MU-03 | baseline-protection | Persistence pins: shipped Dexie versions and the backup table list | AUD-031, AUD-017 | RC-28 | AD-16 | none | S | P1 | no |
| MU-04 | baseline-protection | Editor characterization tests (jsdom) | AUD-020, AUD-027, AUD-011 | RC-01, RC-02, RC-03, RC-04 | AD-16, AD-11 | none | L | P1 | no |
| MU-05 | baseline-protection | Find-it helper tests the app's default UI | AUD-021, AUD-025, AUD-020 | RC-27 | AD-16, AD-17 | none | L | P1 | no |
| MU-06 | baseline-protection | Record the browser scripts' pass state once | AUD-021 | none | AD-16 | none | S | P1 | D9 |
| MU-33 | baseline-protection | Stored-model invariant and undo property tests | AUD-004, AUD-003, AUD-020 | RC-14, RC-11 | AD-16, AD-09, AD-10 | none | L | P1 | no |
| MU-07 | safe-cleanup | UI cleanup: the Dialog re-export, one export gate, named small rules | AUD-010, AUD-014, AUD-032, AUD-030 | RC-06, RC-08 | AD-02, AD-12, AD-10 | MU-04 | M | P5 | no |
| MU-08 | safe-cleanup | Failure handling: one shell error boundary, typed failure kinds | AUD-018, AUD-019 | none | AD-11 | none | S | P1 | no |
| MU-09 | dependency-untangling | Core cycles shrink in two ordered steps; the id leaf lowers a hub's fan-in | AUD-008, AUD-035 | RC-23, RC-22, RC-15 | AD-03 | MU-02 | M | P2 | no |
| MU-10 | dependency-untangling | Workflow functions: create or import, save, then open | AUD-015, AUD-034 | RC-09 | AD-06 | MU-01 | M | P2 | no |
| MU-11 | dependency-untangling | Core contracts named for their callers: panel ids and the safety confirmation | AUD-013, AUD-007 | none | AD-05 | none | S | P1 | no |
| MU-12 | state-ownership | Autosave and start-up reopen move to a store-level module | AUD-002, AUD-003 | RC-10 | AD-07, AD-10 | MU-01 | M | P2 | no |
| MU-13 | state-ownership | A failed reopen no longer overwrites the last-open pointers | AUD-001 | RC-10 | AD-07 | MU-12 | S | P3 | D1 |
| MU-14 | state-ownership | The store's write contract: actions only, a scan case, refusals as values | AUD-003, AUD-012 | RC-11 | AD-10, AD-13, AD-01 | MU-01, MU-12, MU-33 | M | P3 | no |
| MU-15 | state-ownership | The selection context has one owner | AUD-029, AUD-003 | RC-13 | AD-08 | MU-01, MU-12, MU-33 | S | P4 | no |
| MU-16 | state-ownership | Action families move behind the existing helper seam | AUD-003 | RC-11 | AD-10 | MU-14, MU-15 | M | P6 | no |
| MU-17 | state-ownership | Flush pending saves when the page is hidden | AUD-002 | RC-10 | AD-07 | MU-12 | S | P4 | D2 |
| MU-18 | domain-extraction | Validation in its own file, validators in sections | AUD-028 | RC-15, RC-16 | AD-18 | MU-02 | M | P3 | D10 |
| MU-19 | domain-extraction | The drawers branch of the cabinet generator becomes a function | AUD-028, AUD-023 | RC-17 | AD-18 | MU-02 | M | P2 | D10 |
| MU-20 | editor-decomposition | One file per product editor | AUD-027, AUD-020 | RC-01 | AD-11 | MU-04, MU-08 | M | P2 | no |
| MU-21 | editor-decomposition | The project panel file in four files, the room scan as a function | AUD-027, AUD-010, AUD-020 | RC-02 | AD-11, AD-02 | MU-04, MU-08 | M | P2 | no |
| MU-22 | editor-decomposition | The phone sheet and card controller as one hook with typed inputs | AUD-027, AUD-020, AUD-025 | RC-03 | AD-11, AD-17 | MU-04, MU-08, MU-28 | M | P6 | D5 |
| MU-23 | editor-decomposition | The catalog page: the file import as a function | AUD-027, AUD-025 | RC-07 | AD-11, AD-17 | MU-27 | S | P3 | D4 |
| MU-24 | performance | Measure run-time cost before any optimisation | AUD-006, AUD-004, AUD-005, AUD-033 | none | AD-09 | none | M | P1 | no (part: D9) |
| MU-25 | performance | Only the optimisations the measurement supports | AUD-004, AUD-005, AUD-006, AUD-033 | RC-14 | AD-09 | MU-24, MU-33 | M | P7 | D11, D9 |
| MU-26 | legacy-removal | One New-piece wizard | AUD-025, AUD-021, AUD-007 | RC-27 | AD-17, AD-05 | MU-05 | M | P6 | D3 |
| MU-27 | legacy-removal | One catalog layout | AUD-025, AUD-021 | RC-07 | AD-17 | MU-05 | M | P2 | D4 |
| MU-28 | legacy-removal | One phone editor presentation | AUD-025, AUD-021 | RC-03 | AD-17 | MU-05, MU-06 | L | P4 | D5, D9 |
| MU-29 | legacy-removal | Test-only and unused code leaves production source; the guard sees it | AUD-030 | RC-08 | none | MU-07 | S | P6 | no |
| MU-30 | architecture-enforcement | Guard cases for the layer directions that already hold | AUD-009 | none | AD-01 | none | S | P1 | no |
| MU-31 | architecture-enforcement | CI never skips the suite for a mixed pull request | AUD-024 | none | AD-16 | none | S | P1 | D6 |
| MU-32 | architecture-enforcement | The written architecture matches the code | AUD-026, AUD-016, AUD-033, AUD-011 | none | AD-19, AD-14 | MU-09, MU-12, MU-14, MU-15, MU-30 | S | P5 | no (part: D7) |

Units per phase: baseline-protection 7; safe-cleanup 2; dependency-untangling 3; state-ownership 6; domain-extraction 2; editor-decomposition 4; performance 2; legacy-removal 4; architecture-enforcement 3. Total 33; gated on a user decision: 12 (MU-06, MU-13, MU-17, MU-18, MU-19, MU-22, MU-23, MU-25, MU-26, MU-27, MU-28, MU-31).

## Sequencing rules applied

1. **Severity first, then dependency, then the weighted total.** The register says the total ranks benefit, not
   urgency. After review pass 3 two findings are high: AUD-020 (served by MU-01, MU-33 and MU-04) and AUD-002 (MU-01, then
   MU-12). They decide the start of the plan. AUD-001 and AUD-021 were high when this roadmap was first written and
   are medium now, so MU-05 is no longer one of the first three pull requests.
2. **AUD-001 is not a first unit.** Its correction is step 3 of AD-07: a behaviour change of the data-safety path,
   on the user's decision, after the characterization cases (step 1) and after the identical move (step 2). MU-13
   is therefore gated on D1 and depends on MU-12. What comes first for AUD-001 is the test that pins today's
   behaviour (MU-01).
3. **Tests before moves, without exception** (ordering constraint 1 of editor-splitability.md). Every unit that
   edits production code either has a baseline-protection unit before it in `dependsOn`, or writes its own pin
   first, against the unchanged code, and says why that is enough; no golden is regenerated in the pull request
   that moves the code it pins. No acceptance line is conditional on whether another unit has merged (review pass
   5 found two that were). The generator of this file fails when a unit that edits production code has neither;
   the result is the table 'Protection of the units that edit production code'.
4. **Units gated on a user decision stay off the critical path.** They are sized and ordered so they are ready; the
   plan does not wait for them.
5. **No optimisation before a measurement.** MU-24 measures; MU-25 builds only what MU-24's record supports.
6. **Legacy removal needs proof first.** No bloat candidate is `removable: yes`; each removal unit starts with the
   proof step its row asks for.
7. **Do nothing stays do nothing.** Where S3-A or S3-B chose it (RC-04, RC-05, RC-12, RC-14, RC-19, RC-20, RC-21,
   RC-24, RC-25, RC-26, RC-28, RC-29; AD-02, AD-04, AD-09, AD-14, AD-15 and the 'A' parts of AD-18), there is no
   unit that changes the code; at most a test or a text.
8. **Grouped deliveries.** Units are grouped by area so that fewer, larger pull requests land; inside a unit the
   steps are separate commits where a step should be revertible alone.
9. **No big-bang step.** The largest units are tests and test ports (MU-04, MU-05, MU-33, MU-28); no unit rewrites
   a module.

## Phase 1: Baseline protection and characterization tests

Tests and records only. Nothing under `src/` changes in this phase. The six test units touch no common file and can all be open at once. None of them was written or run by the audit: that each can be written as described, and passes on the unchanged code, is unproven until it is built, and the sizes are judgement. MU-33 was split from MU-01 in review pass 5 and keeps the next free id, so it is listed last in this phase.

### MU-01: Store and saving characterization tests

Phase `baseline-protection` · size M · parallel group P1 · not gated · findings AUD-020, AUD-001, AUD-002, AUD-003, AUD-005 · candidates RC-10, RC-11, RC-12 · decisions AD-16, AD-07, AD-10

- **Scope.** Tests only, written against the unchanged code: the save and reopen path, the store's public surface and the commit pipeline of a project. Nothing under `src/` changes. The stored-model invariant and the undo property test were part of this unit until review pass 5; they are MU-33 now, because they need a hand-made call for every store action and no unit of the saving track waits for them.
- **Affected files.** No existing file is edited.
  - Proposed new files: `tests/autosave-characterization.test.tsx`, `tests/store-surface.test.ts`, `tests/commit-project-golden.test.ts`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). No other precondition: this is the first unit of the critical path. Feasibility is unproven: nothing in this unit was written or run by the audit, and its size is a judgement (review pass 5). What is not known until the first run: which of the two set-ups below the autosave cases can use.
- **Dependencies.** none.
- **Proposed changes.**
  - (proposed) `tests/autosave-characterization.test.tsx`: the eight cases of RC-10 against the rendered `SaveStatus` component, with time and storage controlled in one of the two ways of the next entry: (1) nothing is written before the reopen settles; (2) the placeholder is never saved when nothing is remembered; (3) one write per burst of edits, 400 ms after the last; (4) a piece inside a project is not written to the library; (5) the project write also asks for a session version; (6) a failed write yields the failed state; (7) the last-project pointer during a template edit; (8) the assistant preview: after `previewPlan` on an open piece and on an open project (src/store/assistantRun.ts:63 to src/store/assistantRun.ts:80), with the timers run out, no row was written and no pointer changed, whether the document had unsaved edits before the preview or not (in the first case exactly the pre-preview document is written, once).
  - How time and storage are controlled in that file (theoretical: neither set-up was built or run; testing-audit.md section 6.4). The combination has no precedent in the repository: two test files use fake timers (tests/drag-glue.test.tsx:73, tests/orbiting.test.ts:99) and neither opens a database. The fake IndexedDB schedules its work through `setImmediate`, which fake timers replace unless told otherwise, so under `vi.useFakeTimers()` with no options every Dexie call would wait for the clock (read in `node_modules`, not run). Approach 1: `vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })` with the real store and the fake IndexedDB, for the cases that count stored rows and pointers (2, 3, 4, 5, 7, 8); it works only if the fake IndexedDB still finds a real `setImmediate`. Approach 2: `src/store/libraryStore.ts` mocked with promises the test resolves or rejects itself (the way tests/audit-saving.test.tsx:11 mocks `src/persist/db.ts` and keeps the original), with default fake timers. Case 1 (nothing written before the reopen settles), case 6 (a failed write) and the failed-reopen case need a load or save promise the test controls, so they can only be written with the mocked `libraryStore`; they then pin the calls made to the library store, not what reaches IndexedDB. If approach 1 stalls on the unchanged code, every case uses approach 2 and the pull request says so.
  - (proposed) in the same file, one further case outside RC-10's eight, which records today's behaviour after a FAILED reopen (`loadProject` or `loadDesign` rejects, src/ui/shell/SaveStatus.tsx:46): what is written and which pointers change (AUD-001). It is a pin of known behaviour; MU-13 is the unit that changes it, after the move and on the user's decision.
  - (proposed) `tests/store-surface.test.ts`: the sorted state keys and action names of `useDesign` against a committed list.
  - (proposed) `tests/commit-project-golden.test.ts`: the committed project of a sample project after a fixed list of edits that exercise links, sets, bindings, groups, connections, shared panels and run parts together (RC-12), and an edit refused by a lock leaves the project identical.
  - (proposed) in `tests/autosave-characterization.test.tsx`, a ninth case for the assistant preview: `previewPlan` commits on the live store and then restores it (src/store/assistantRun.ts:60 to src/store/assistantRun.ts:80), so `dirtyAt` and `pristine` change in between; the case pins that a preview followed by the 400 ms delay writes nothing (review pass 3, major 2).
  - Goldens are written by an explicit switch, never by the checking run (the rule AUD-023 asks for).
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No change to `src/ui/shell/SaveStatus.tsx`, the store or any production file.
  - No fix of the failed-reopen behaviour here: it is pinned as it is (MU-13 changes it after the move, on the user's decision).
  - No coverage provider and no new dependency.
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - Every new test passes on the commit before any later unit (the characterization rule of testing-audit.md section 6).
  - `pnpm exec vitest run tests/autosave-characterization.test.tsx tests/store-surface.test.ts tests/commit-project-golden.test.ts` exits 0.
  - The pull request states, per autosave case, which of the two set-ups it uses.
  - `git diff --stat` of the pull request names no file under `src/`, `packages/` or `supabase/`.
- **Required tests.**
  - New (this unit): the three proposed files above.
  - Existing, must stay green: `tests/store-shape.test.ts`, `tests/project-undo.test.ts`, `tests/place-and-undo.test.ts`, `tests/back-to-project-commit.test.ts`, `tests/assistant.test.ts`, `tests/find-it/library-saves.test.tsx`, `tests/audit-saving.test.tsx`, `tests/editing-flows.test.ts`, `tests/lock.test.ts`, `tests/param-locks.test.ts`, `tests/project-edit-time.test.ts`.
- **Expected architectural improvement.** No structural number changes (tests only). Measurable: test files that import `src/ui/shell/SaveStatus.tsx` rise from 0 (measured, `data/test-map.json`) to 1; the store surface and the pass order of `commitProject` each get their first pin (0 to 1 test each). Re-measure the first with `node tools/architecture-audit/run.mjs` against the merge commit (see 'How improvement is measured').
- **Rollback.** Revert the one pull request; only test files go. Independently revertible as long as no later unit has merged; after MU-12 or MU-10 a revert removes its proof, so revert that first.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-02: Core goldens: full model, validation messages, upgrade matrix

Phase `baseline-protection` · size M · parallel group P1 · not gated · findings AUD-023, AUD-028 · candidates RC-15, RC-16, RC-17 · decisions AD-16, AD-18

- **Scope.** Tests and fixtures only for `src/core`: the pins that RC-15 step 2, RC-16 and RC-17 name as missing. Nothing under `src/` changes.
- **Affected files.** `package.json`
  - Proposed new files: `tests/model-golden.test.ts`, `tests/validate-design-golden.test.ts`, `tests/validate-project-golden.test.ts`, `tests/upgrade-matrix.test.ts`, `tests/fixtures/designs/`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). Independent of every other unit. Feasibility is unproven: nothing in this unit was written or run by the audit, and its size is a judgement (review pass 5). The golden's determinism in particular is unproven until the test has run twice (see the acceptance).
- **Dependencies.** none.
- **Proposed changes.**
  - (proposed) `tests/model-golden.test.ts`: the full ordered panel list (id, normalised as the next entry says, role, label, box, material, bands, front and drawer fields) of every template, catalog variant and sample project, compared with a committed JSON.
  - Ids in the model golden (proposed, not built; testing-audit.md section 6.6). A panel id is built from the id of its space (src/core/cabinet.ts:310) and space ids come from `newId`, which is random (src/core/design.ts:28), so every call of a template or a catalog variant gives new ids and the list cannot be committed as the model gives it. Proposed: normalise ids by order of appearance before writing and before comparing, which is what the repository already does (tests/panel-front-kind.test.ts:74 replaces them by `#1`, `#2` and so on; tests/project-rows-golden.test.ts:56 replaces item, run and node ids by their place). The golden then pins the structure of an id and which panels share a space, not the id text. The other options, both weaker here: stubbing `crypto.randomUUID` with a counter makes the golden depend on the number and order of `newId` calls, so a refactor that creates a space earlier fails it while the model is the same; committed fixture documents with fixed ids do not follow a template that changes.
  - (proposed) `tests/validate-design-golden.test.ts` and `tests/validate-project-golden.test.ts`: a corpus of broken documents and the exact ordered message list each validator returns.
  - (proposed) `tests/upgrade-matrix.test.ts` with `tests/fixtures/designs/v<N>.json`: one stored design per `schemaVersion` upgrades to a committed result; upgrading a current document changes nothing.
  - `package.json`: one script that writes the goldens (the pattern of `catalog:snapshots`), so the checking run in CI never rewrites them (AUD-023).
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No change to a validator rule, a generator or `SCHEMA_VERSION` (that would be a model change, ADR-011).
  - The existing goldens that rewrite themselves (`tests/project-rows-golden.test.ts`, `tests/diagnostic-golden.test.ts`, `tests/panel-front-kind.test.ts`, `tests/snapshots.test.ts`) are not changed here; changing how they are written is a separate, later choice of the user.
  - No project fixtures per schema version unless the corpus needs them (RC-16 names it; sized here as optional).
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - The new tests pass on unchanged code; a deliberate one-millimetre change to one box in a scratch branch makes `tests/model-golden.test.ts` fail (shown in the pull request, not committed).
  - Determinism is checked by running the test twice on the unchanged code, in two separate processes, with the write switch off the second time: the golden written by the first run passes in the second (shown in the pull request).
  - `FUZZ_N=30000 pnpm exec vitest run tests/fuzz.test.ts` exits 0 (no geometry changes, run once to record the baseline the later core units compare with).
  - `git diff --stat` names no file under `src/`.
- **Required tests.**
  - New (this unit): the four proposed test files and the fixtures.
  - Existing, must stay green: `tests/fuzz.test.ts`, `tests/constructions.test.ts`, `tests/diagnostic-golden.test.ts`, `tests/project-rows-golden.test.ts`, `tests/panel-front-kind.test.ts`, `tests/snapshots.test.ts`, `tests/security-fixes.test.ts`.
- **Expected architectural improvement.** No structural number changes (tests only). Measurable: goldens that pin every panel's box rise from 0 (testing-audit.md section 6.6: none found) to 1; validators with a message golden rise from 0 to 2; schema versions with a stored fixture rise from 0 to the number of readable versions.
- **Rollback.** Revert the pull request (tests, fixtures and one script line). Independently revertible until MU-09, MU-18 or MU-19 merges; they rely on these goldens.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-03: Persistence pins: shipped Dexie versions and the backup table list

Phase `baseline-protection` · size S · parallel group P1 · not gated · findings AUD-031, AUD-017 · candidates RC-28 · decisions AD-16

- **Scope.** Two tests beside `src/persist`: the shipped version blocks of the database, and the tables the backup names against the tables of the current schema. Nothing under `src/` changes.
- **Affected files.** No existing file is edited.
  - Proposed new files: `tests/dexie-versions-snapshot.test.ts`, `tests/backup-tables.test.ts`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). Independent of every other unit. The backup test pins today's list; it does not need the user's answer on which tables belong in a backup (decision D8). Feasibility is unproven: nothing in this unit was written or run by the audit, and its size is a judgement (review pass 5). Whether the declared stores of every shipped version can be read from the database class without opening thirteen databases was not tried.
- **Dependencies.** none.
- **Proposed changes.**
  - (proposed) `tests/dexie-versions-snapshot.test.ts`: reads the declared stores of every version of the database class and compares them with a committed snapshot, so an edit to a shipped block fails and a new version is an explicit snapshot addition (AUD-031).
  - The snapshot is not the only place a new version edits, and the test's header comment says so: 14 assertions in 11 test files hard-code the current version number (`git grep -n "verno).toBe(13)" -- tests` at the baseline, for example tests/backup.test.ts:387, tests/band-list.test.ts:134 and tests/history.test.ts:256). The pull request that adds version 14 also edits those lines. This unit does not change them.
  - (proposed) `tests/backup-tables.test.ts`: every table of the current schema is either in `BACKUP_TABLES` or in a short commented exclusion list inside the test; the four tables outside the backup today are listed there as 'not in the backup at the baseline, decision open' (AUD-017).
  - One open question in `docs/backlog.md` (which of the four tables belong in the backup), as CLAUDE.md asks for an undecided fact.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No change to `src/persist/db.ts`, to `src/core/backup.ts` or to what a backup contains (RC-28 and AD-15: do nothing; the two tests themselves belong to AD-16, review pass 3 minor 3). Adding a table to the backup waits for decision D8 and the user's ruling on whether the backup format is a document shape (ADR-011).
  - No new Dexie version.
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - Both tests pass on unchanged code; editing one index of a shipped version in a scratch branch makes the snapshot test fail (shown in the pull request, not committed).
- **Required tests.**
  - New (this unit): the two proposed files.
  - Existing, must stay green: `tests/backup.test.ts`, `tests/band-list.test.ts`, `tests/recently-deleted.test.ts`, `tests/layering.test.ts`.
- **Expected architectural improvement.** No structural number changes. Measurable: the rule 'never edit a shipped Dexie version' goes from a comment to 1 failing test; schema tables with no stated backup decision go from 4 (AUD-017: 12 of 16 named) to 0 unlisted.
- **Rollback.** Revert the pull request; test files only. Independently revertible.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-04: Editor characterization tests (jsdom)

Phase `baseline-protection` · size L · parallel group P1 · not gated · findings AUD-020, AUD-027, AUD-011 · candidates RC-01, RC-02, RC-03, RC-04 · decisions AD-16, AD-11

- **Scope.** Tests only for the editor files that have no importing test or no sections pin: `src/ui/Inspector.tsx`, `src/ui/Project.tsx`, `src/ui/shell/EditorWork.tsx`, `src/ui/CanvasEditor.tsx`. Components are rendered directly with preset stores, not through the find-it helper, so this unit does not wait for MU-05.
- **Affected files.** No existing file is edited.
  - Proposed new files: `tests/inspector-sections.test.tsx`, `tests/project-panel-sections.test.tsx`, `tests/editor-sheet-triggers.test.tsx`, `tests/lens-requests.test.tsx`, `tests/sheet-slot-contract.test.tsx`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). Independent of every other unit. Feasibility is unproven: nothing in this unit was written or run by the audit, and its size is a judgement (review pass 5). Unproven in particular: the rows of `tests/editor-sheet-triggers.test.tsx` that render `EditorWork` with the canvas editor. `src/ui/CanvasEditor.tsx` reads element boxes (`getBoundingClientRect`, src/ui/CanvasEditor.tsx:122, src/ui/CanvasEditor.tsx:374) and observes sizes when `ResizeObserver` exists (src/ui/CanvasEditor.tsx:342); jsdom computes no layout and returns zero boxes, so what the canvas editor renders there, and whether a sheet stop can be observed with the canvas flag on, is not known until the test is written. A row that cannot be observed in jsdom is listed in the pull request as 'browser only' and stays with the browser record of MU-06; it is not dropped without a word.
- **Dependencies.** none.
- **Proposed changes.**
  - (proposed) `tests/inspector-sections.test.tsx`: for each product kind x selection x mode, the ordered list of headings and field labels (accessible names) against a committed list, and the field to store action table (testing-audit.md section 6.1).
  - (proposed) `tests/project-panel-sections.test.tsx`: the project panel for no selection, one piece, several, a group and a locked piece; the room field to room action table; the piece menu entries with the stated reason of each disabled entry per lock state (section 6.2).
  - (proposed) `tests/editor-sheet-triggers.test.tsx`: the rendered `EditorWork` at phone width, with the canvas flag on and off: for each trigger (selection change, placing, drawing the room, a tapped problem, the sheet request counter, the keep-closed flag) the resulting sheet stop; and the peek text and breadcrumb for piece, project, multi-selection and drilled states (the behaviour RC-03 would move).
  - (proposed) `tests/lens-requests.test.tsx`: `openLens` followed by a mounted `useLensRequests` focuses the named control (the label contract of RC-04 and the `fb:lens` channel, which the target keeps as a named contract).
  - (proposed) `tests/sheet-slot-contract.test.tsx`: a dialog opened while the phone sheet is mounted lands in the sheet slot, and outside it when the slot is absent (the `#sheet-slot` lookup, which the target also keeps); and a shortcut is ignored while a dialog is open (the `dialog[open]` test). These are the contract tests of AUD-011, one per channel that jsdom can see: the channels are documented and pinned, not replaced (architecture-target.md section 5).
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No production change; no split of any of the four files.
  - Layout, CSS and pointer geometry are not pinned here (jsdom computes no layout): they stay with the browser scripts (MU-06).
  - No test of `src/viewer/ViewerScene.tsx`: WebGL is not available in jsdom and a react-three test renderer would be a new dependency.
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - The five new tests pass on unchanged code at 390 and 1280 px where the component differs by width.
  - `tests/app-render-count.test.tsx` stays green (no extra renders from the test set-up).
  - `git diff --stat` names no file under `src/`.
- **Required tests.**
  - New (this unit): the five proposed files.
  - Existing, must stay green: `tests/enter-and-focus.test.tsx`, `tests/pin-and-deep.test.tsx`, `tests/size-lock-note.test.tsx`, `tests/app-render-count.test.tsx`, `tests/find-it/piece-editor-inputs.test.tsx`, `tests/find-it/selected-piece.test.tsx`, `tests/find-it/audit-room.test.tsx`, `tests/find-it/param-locks.test.tsx`, `tests/canvas-editor.test.ts`.
- **Expected architectural improvement.** No structural number changes (tests only). Measurable: test files importing `src/ui/Project.tsx` and `src/ui/shell/EditorWork.tsx` rise from 0 each (measured, `data/test-map.json`) to at least 1 each; re-measure with `node tools/architecture-audit/run.mjs` against the merge commit.
- **Rollback.** Revert the pull request; test files only. Independently revertible until MU-20, MU-21 or MU-22 merges; they rely on these pins.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-05: Find-it helper tests the app's default UI

Phase `baseline-protection` · size L · parallel group P1 · not gated · findings AUD-021, AUD-025, AUD-020 · candidates RC-27 · decisions AD-16, AD-17

- **Scope.** `tests/find-it/setup.tsx` and the find-it tests that today depend on its three forced flags. The interim step of AUD-021, which needs no decision on which variant stays.
- **Affected files.** `tests/find-it/setup.tsx`, `tests/find-it/wizard-rework.test.tsx`
  - Proposed new files: `tests/find-it/canvas-editor.test.tsx`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). No decision on the variants is needed: both sides stay tested, the old side by explicit opt-in. Which existing tests pass at the default is not known until the helper is switched (not verified in the audit), so the size is an upper bound. Feasibility is unproven: nothing in this unit was written or run by the audit, and its size is a judgement (review pass 5). For scale only, an estimate by `git grep -l` over the 120 `tests/find-it/*.test.tsx` files at the baseline, made in the correction of review pass 5 (a file that mentions a word is not a file that fails): 25 mention `catalog` (case ignored); 15 mention `New piece`, `wizard` or `startNew`; 66 mention `Compose`, `sheet` or `Sheet`, 27 of them call `openSheet`; 83 mention at least one of these; 119 use both widths (`WIDTHS`). The reviewer's own figures for the second and third group (36 and 54) were not reproduced with these patterns. Also unproven: that `tests/find-it/canvas-editor.test.tsx` can find the canvas editor's controls by role in jsdom, for the reason given in MU-04 (no layout, zero boxes).
- **Dependencies.** none.
- **Proposed changes.**
  - `tests/find-it/setup.tsx`: remove the three unconditional overrides (tests/find-it/setup.tsx:97, tests/find-it/setup.tsx:99, tests/find-it/setup.tsx:102) from `renderApp`; add an explicit option (for example `renderApp(width, { old: ['canvasEditor'] })`) that sets a named flag to its old side.
  - Each find-it test file that fails at the default either passes after a port to the default UI, or opts in to the old side explicitly, one area at a time (wizard, catalog, phone editor). The opt-in calls are the measurable remainder.
  - (proposed) `tests/find-it/canvas-editor.test.tsx`: the phone canvas editor found by visible text at 390 px at the app default (testing-audit.md section 6.1, fourth row).
  - The viewer stub stays (tests/find-it/setup.tsx:29): jsdom has no WebGL.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No production change and no deletion of a variant (MU-26, MU-27, MU-28, each on the user's decision).
  - No change to the browser harness default (`tools/lib/harness.mjs`).
  - Other find-it files under `tests/find-it/` are edited only when they fail at the default; they are not listed in `files` because the list is unknown until the run (120 test files and two helper files exist there at the baseline).
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - `git grep -n "fb:canvasEditor\|fb:catalogFinder\|fb:newWizard" -- tests/find-it/setup.tsx` shows the flags only inside the opt-in option, not in the default path.
  - The count of opt-in calls is stated in the pull request (`git grep -c "old:" -- tests/find-it`), per flag.
  - `tests/find-it/canvas-editor.test.tsx` finds the canvas editor's controls by role and visible text at 390 px with no flag set.
- **Required tests.**
  - New (this unit): `tests/find-it/canvas-editor.test.tsx`.
  - Existing, must stay green: the whole `tests/find-it` project (120 test files at the baseline), among them `tests/find-it/wizard-rework.test.tsx`, `tests/find-it/wizard.test.tsx`, `tests/find-it/catalog.test.tsx`, `tests/find-it/catalog-pagination.test.tsx`, `tests/find-it/library-saves.test.tsx`.
- **Expected architectural improvement.** Measurable: flags forced off for every find-it test fall from 3 to 0; the remaining explicit opt-ins are counted per flag with `git grep -c` and fall to 0 as MU-26 to MU-28 land. No production metric changes.
- **Rollback.** Revert the pull request; test files only. Not independently revertible once MU-26, MU-27 or MU-28 has merged (they delete the old sides the reverted helper would force).
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-06: Record the browser scripts' pass state once

Phase `baseline-protection` · size S · parallel group P1 · gated: D9 · findings AUD-021 · candidates none · decisions AD-16

- **Scope.** Two recorded runs of the on-request browser scripts, one per phone editor side, so every later unit that touches layout, CSS or the 3D view has a before list for the side it keeps. No code changes. It serves the part of AUD-021 that jsdom cannot see (the canvas editor's layout at phone width); the policy that no CI job runs these scripts (ADR-015) is not a finding and does not change.
- **Affected files.** No existing file is edited.
  - Proposed new files: `docs/research/<date>-regress-baseline/summary-sheet.json`, `docs/research/<date>-regress-baseline/summary-canvas.json`, `docs/research/<date>-regress-baseline/README.md`.
- **Preconditions.** user decision: D9, the user asks for the browser run (`pnpm regress` runs on request only; toggle `browser-on-demand`). Needs a Chromium the harness can start.
- **Dependencies.** none.
- **Proposed changes.**
  - Run `pnpm regress` twice on the then-current `main`, because one run sees one side only. The harness starts every page with the sheet editor and the step-by-step wizard unless the script chose for itself (tools/lib/harness.mjs:39 to tools/lib/harness.mjs:48); a script that passes `appDefault`, or any script when `CANVAS_DEFAULT=1` is set, gets the app's own defaults (tools/lib/harness.mjs:58). Run 1, the sheet record: the default harness mode. Run 2, the canvas record: `CANVAS_DEFAULT=1 pnpm regress` (the runner starts each script with no `env` option, so its own environment is passed on, tools/regress.mjs:180; read, not run).
  - Copy each run's `regress-report/summary.json` and failure list into (proposed) `docs/research/<date>-regress-baseline/`, with the commit sha, the script count and the number of scripts that pass, per run.
  - The canvas record is expected to be largely red, and that is its content: the harness comment says that 70 of 94 scripts timed out behind the canvas editor in the run of 2026-11-26 (tools/lib/harness.mjs:35). That figure is the repository's comment, not a run of this audit. Scripts that fail in either run are listed as failing-before for that side, not fixed here.
  - The sheet record is also the before list for everything that is not the phone editor (the 3D view, the plan, prints): those scripts do not depend on the side.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No browser suite in CI (ADR-015 stands).
  - No fix of a failing script.
  - No change under `src/`, `tests/` or `tools/`.
- **Acceptance criteria.**
  - `pnpm docs:check` exits 0.
  - Each of the two records names the commit, the harness mode, the number of scripts run (101 `find-it*.mjs` files at the audited baseline), a PASS or FAIL per script and the pass count.
- **Required tests.**
  - None added. The run itself is the evidence: `tools/regress.mjs` and every `tools/*/find-it*.mjs`.
- **Expected architectural improvement.** Measurable: browser scripts with a known pass state at a named commit go from 0 (not verified in the audit, limitations.md) to the number run, once per side. Nothing structural changes.
- **Rollback.** Revert the pull request (documentation only). Independently revertible.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-33: Stored-model invariant and undo property tests

Phase `baseline-protection` · size L · parallel group P1 · not gated · findings AUD-004, AUD-003, AUD-020 · candidates RC-14, RC-11 · decisions AD-16, AD-09, AD-10

- **Scope.** Tests only, written against the unchanged code: the stored models equal the models built from their sources after every store action, and undo and redo return the same documents. Split from MU-01 in review pass 5 (its id continues after the last unit; no other id changed). Nothing under `src/` changes.
- **Affected files.** No existing file is edited.
  - Proposed new files: `tests/store-model-invariant.test.ts`, `tests/store-undo-property.test.ts`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). Independent of every other unit. Feasibility is unproven: nothing in this unit was written or run by the audit, and its size is a judgement (review pass 5). What is not known until it is written: how many actions need state that one fixture cannot reach (a room, a run, a kit lock), and so how long the action table and its skip list are. The size L is for the hand-made calls: one per action.
- **Dependencies.** none.
- **Proposed changes.**
  - (proposed) `tests/store-model-invariant.test.ts`: after each action of the test's own action table `model` deep-equals `buildModel(design)`, `projectModel` equals `buildProjectModel(project)`, and the drilled piece equals its project item (AUD-004).
  - The action table is written by hand. The assistant catalogue has 108 entries (src/store/assistantActions.ts:93); an entry carries the name and type of each argument, not a value, so each of the 108 needs a valid call made for the fixture (the id of a piece, of a space, of a run part). Argument fixtures come from the test itself: a project of template pieces built the way `twoPieces` builds one (tests/assistant.test.ts:19), an open piece loaded from a template (tests/assistant.test.ts:56), and one function per action that takes the current state and returns the arguments.
  - The excluded actions are added by hand. `EXCLUDED` (src/store/assistantActions.ts:473) has 47 names the assistant may not call, and they include the paths that commit a whole document: `updateProject`, `addPiece`, `addPieceAt`, `insertTemplate`, `replaceItem`, `linkTemplate`, `fillRoom`, `editItem`, `backToProject`, `dropItemAt`, `placeAt`, `replaceDesign` and `restoreProjectTo`. Each gets a call in the table; `load` and `openProject` set the fixture up and are checked after they run. The history actions (`undo`, `redo`, `undoProject`, `redoProject`, `jumpProject`) are checked for the invariant after each step of the undo test below. Every other excluded name (view state, gestures, internals) gets either a call or one line in a skip list inside the test, with its reason; which of those write a document was not read in this audit.
  - A completeness case: the test fails when a function-valued key of the store (listed the way tests/assistant.test.ts:28 lists them) is in neither the table nor the skip list. From the merge of this unit on, a pull request that adds a store action therefore adds its line here; that holds for any work in the repository, not only for units of this plan.
  - (proposed) `tests/store-undo-property.test.ts`: a sequence of actions drawn from the same table by a seeded generator written in the test (no new dependency; the seed is printed on failure), then undo all and redo all. It compares `design` and `project`, not the whole state: `dirtyAt` and the history arrays differ by construction.
  - Sequence length and the flows left out are named in the test. The history is capped at 100 steps (`HISTORY`, src/store/designStore.ts:116; the piece history at src/store/designStore.ts:185, the project history at src/store/designStore.ts:375), so a sequence is shorter than the cap (proposed: 30 steps) and the number of undo calls is read from the length of the history array, not from the number of actions (an amended commit, src/store/designStore.ts:366, adds no step). An edit to a piece drilled into from the project editor does not push to `past` (src/store/designStore.ts:181, src/store/designStore.ts:185); it is one project step, so the piece sequence (undone with `undo`) and the project sequence (undone with `undoProject`) are separate cases and drilled edits run only in the second. Left out, each with its reason in the test: actions that open or replace a document (`load`, `openProject`, `replaceDesign`, `restoreProjectTo`; what they do to the history was not read), and the assistant's `applyPlan`, which writes `past` itself (src/store/assistantRun.ts:98).
  - One further case pins the cap as it is (theoretical, from reading src/store/designStore.ts:185): after 101 one-step edits of a piece, undoing all returns the design as it was after the first edit, not the start.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No production change. `src/store/useView.ts` and the build sites stay as they are (RC-14, AD-09: do nothing).
  - No property-testing library and no other new dependency.
  - No change to `CATALOG` or `EXCLUDED` and none to `tests/assistant.test.ts`.
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - Both tests pass on the commit before any later unit (the characterization rule of testing-audit.md section 6).
  - `pnpm exec vitest run tests/store-model-invariant.test.ts tests/store-undo-property.test.ts` exits 0, and the undo test run twice with the same seed makes the same sequence.
  - The pull request states the number of actions in the table and in the skip list.
  - A model rebuild skipped in one action in a scratch branch makes the invariant test fail (shown in the pull request, not committed).
  - `git diff --stat` of the pull request names no file under `src/`, `packages/` or `supabase/`.
- **Required tests.**
  - New (this unit): the two proposed files above.
  - Existing, must stay green: `tests/assistant.test.ts`, `tests/store-shape.test.ts`, `tests/project-undo.test.ts`, `tests/place-and-undo.test.ts`, `tests/back-to-project-commit.test.ts`.
- **Expected architectural improvement.** No structural number changes (tests only). Measurable: the stored-model invariant gets its first pin (0 to 1 test); store actions run by an invariant test go from 0 to the number in the table, stated in the pull request; undo is checked over sequences instead of one action at a time (0 to 1 test).
- **Rollback.** Revert the one pull request; only test files go. Independently revertible until MU-14, MU-15, MU-16 or MU-25 merges; they rely on these pins.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

## Phase 2: Safe cleanup

MU-07 is three corrections the type checker or one new table test proves; its third commit edits editor files, so the unit comes after MU-04. MU-08 adds behaviour (an error message where there is none); AD-11 places it before the editor file moves. No structure moves in this phase.

### MU-07: UI cleanup: the Dialog re-export, one export gate, named small rules

Phase `safe-cleanup` · size M · parallel group P5 · not gated · findings AUD-010, AUD-014, AUD-032, AUD-030 · candidates RC-06, RC-08 · decisions AD-02, AD-12, AD-10

- **Scope.** Three mechanical corrections in `src/ui` that the type checker proves: RC-06, RC-08 and the named rules of AUD-032. One pull request, one commit per correction. It touches many UI files by one line each, so it should be short-lived.
- **Affected files.** `src/ui/Dialogs.tsx`, `src/ui/AccountDialog.tsx`, `src/ui/App.tsx`, `src/ui/Appearance.tsx`, `src/ui/Assistant.tsx`, `src/ui/CatalogPage.tsx`, `src/ui/History.tsx`, `src/ui/MaterialDialog.tsx`, `src/ui/PieceSettings.tsx`, `src/ui/ProjectTemplates.tsx`, `src/ui/RenderDialog.tsx`, `src/ui/Replace.tsx`, `src/ui/ReviewPack.tsx`, `src/ui/RoomFill.tsx`, `src/ui/SaveToCatalog.tsx`, `src/ui/SavedData.tsx`, `src/ui/Settings.tsx`, `src/ui/ShareCode.tsx`, `src/ui/ShareDialogs.tsx`, `src/ui/StraightenPhoto.tsx`, `src/ui/Variables.tsx`, `src/ui/WallFill.tsx`, `src/ui/Wizard.tsx`, `tests/find-it/shell-shortcuts.test.tsx`, `src/core/build.ts`, `src/ui/Output.tsx`, `src/ui/Shopping.tsx`, `src/ui/Assembly.tsx`, `src/ui/shell/MoreMenu.tsx`, `src/ui/useNesting.ts`, `src/ui/shell/AppBar.tsx`, `src/ui/shell/EditorWork.tsx`, `src/ui/shell/useEditorShortcuts.ts`, `src/ui/Inspector.tsx`, `src/ui/RoomDrawings.tsx`, `src/store/designStore.ts`, `src/store/assistantRun.ts`
  - Proposed new files: `tests/export-gate.test.tsx`, `tests/in-project-selector.test.ts`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). MU-04 merged: commit 3 replaces expressions in `src/ui/shell/EditorWork.tsx`, which no test imports at the baseline, and in `src/ui/Inspector.tsx`; MU-04's pins are their protection (review pass 5, major 4). Commits 1 and 2 do not need it and may be split off as an earlier pull request if the user wants them first.
- **Dependencies.** MU-04.
- **Proposed changes.**
  - Commit 1 (RC-06): the 22 production importers and one test that take `Dialog` from `src/ui/Dialogs.tsx` import `src/ui/Dialog.tsx` directly; the re-export is deleted.
  - Commit 2 (RC-08), test first: (proposed) `tests/export-gate.test.tsx`, a table that with an error diagnostic in the open piece and in the open project each export, print and share control is disabled or carries the note 'Fix the problems listed under Checks first'. Then `hasErrors` (src/core/build.ts:276) is widened to anything with `diagnostics` and called by the six gate sites: the five that block (src/ui/Output.tsx:138, src/ui/Shopping.tsx:197, src/ui/Assembly.tsx:188, src/ui/useNesting.ts:24, src/ui/shell/MoreMenu.tsx:59) and the one that warns (src/ui/ShareDialogs.tsx:282). The blocked-reason text gets one home.
  - Commit 3 (AUD-032): one exported selector for 'a project is open and no piece is drilled into' used at the 8 sites that spell `!!project && !editingItemId`; one undo and redo helper; `PHONE` at the 7 sites that write the media query literally; `HISTORY` (src/store/designStore.ts:116) exported and used by `src/store/assistantRun.ts`. (proposed) `tests/in-project-selector.test.ts` for the selector and the helper.
  - No visible text is added, changed or deleted (the blocked-reason text keeps its key).
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - The duplicated CSS block of AUD-032 (`src/styles.css`) is not touched: it needs a browser comparison at 390 and 1280 px (BLOAT-017, removable: unverified).
  - The six counters (a number shown, for example src/ui/Output.tsx:39 and src/ui/ReviewPack.tsx:80) are out of scope: a count is not this predicate and blocks nothing.
  - No decision on whether the JSON document files should be gated by errors (AUD-014 leaves it to the user); the table records today's answer.
  - The two `view.mode === 'project'` declarations in `src/viewer` are a different rule and stay.
  - No feature folders in `src/ui` (AD-02: keep the flat layout).
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - `git grep -n "from './Dialogs'" -- src/ui` lists only the files that use the New dialog or the boards panel.
  - `git grep -n "diagnostics.some((d) => d.severity === 'error')" -- src/ui` prints nothing (6 lines at the baseline: the six gate sites, five that block and one that warns).
  - `git grep -n "'(max-width: 760px)'" -- src/ui` prints nothing (7 lines at the baseline).
  - `tests/export-gate.test.tsx` passes before commit 2's production change and unchanged after it.
  - Find-it: `tests/find-it/shell-shortcuts.test.tsx` and `tests/prints-exports-ui.test.tsx` pass; the blocked note is found by the text 'Fix the problems listed under Checks first'.
- **Required tests.**
  - Protection, commit by commit. Commit 1 changes import paths only: the type checker and the build prove it, and a behaviour test adds nothing. Commit 2: `tests/export-gate.test.tsx` is written first inside this unit and passes on the unchanged code; it is the pin of what the six gate sites block or warn about. Commit 3: before (MU-04) `tests/editor-sheet-triggers.test.tsx` and `tests/inspector-sections.test.tsx`, because the replaced expressions sit in the editor files; `tests/in-project-selector.test.ts` covers the new selector and helper only, which do not exist before, so it is not a characterization test. The store part of commit 3 exports a constant that exists and adds one selector: no action and no state key changes, so MU-01 is not a dependency.
  - Existing, must stay green: `tests/find-it/shell-shortcuts.test.tsx`, `tests/prints-exports-ui.test.tsx`, `tests/dead-code.test.ts`, the whole find-it project.
- **Expected architectural improvement.** Reduces. Fan-in of `src/ui/Dialogs.tsx` falls from 22 (measured, `data/metrics.json`) to the number of real users (3 expected by RC-06, theoretical until run); production callers of `hasErrors` rise from 0 to 6 (the six gate sites); spelled-out gate expressions in `src/ui` fall from 6 to 0, piece-or-project expressions from 8 to 0 and media-query literals from 7 to 0 (counts made with `git grep` at the baseline in this batch). Fan-in is re-measured with `node tools/architecture-audit/run.mjs`.
- **Rollback.** Revert the pull request, or one of its three commits: they are independent of each other. No stored value is involved.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-08: Failure handling: one shell error boundary, typed failure kinds

Phase `safe-cleanup` · size S · parallel group P1 · not gated · findings AUD-018, AUD-019 · candidates none · decisions AD-11

- **Scope.** Two contained corrections of how failures are reported: a boundary around the page area and the editor, and a catch on start-up (AUD-018, part of AD-11); a typed error kind in the online client and a narrower `try` in the file import (AUD-019).
- **Affected files.** `src/ui/App.tsx`, `src/main.tsx`, `src/online/client.ts`, `src/ui/shell/importFile.ts`, `packages/i18n/src/ru/shell.ts`
  - Proposed new files: `tests/find-it/shell-error.test.tsx`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). Independent of every other unit. AD-11 places the boundary before the editor file moves (a move is when a render error is most likely to be introduced), so MU-20, MU-21 and MU-22 come after it. It adds visible text; the wording is listed under Decided in the building session's reply for the user to override.
- **Dependencies.** none.
- **Proposed changes.**
  - `src/ui/App.tsx`: one boundary component of the same shape as `ViewerBoundary`, used in two places: around the page area (the Projects page at src/ui/App.tsx:135 and the `Suspense` of the lazy pages at src/ui/App.tsx:137) and around the editor (src/ui/App.tsx:157). Both sit below the top bar (src/ui/App.tsx:126), so the bar stays mounted, and with it the component that saves. It shows a short message with a reload control.
  - `src/main.tsx`: a catch on `start()` (src/main.tsx:43) that writes a plain message into the root, because no React boundary exists before the first render.
  - `src/online/client.ts`: the source throws or returns a small error with a `kind` field; the two text tests (src/online/client.ts:318) are replaced by a switch on the kind.
  - `src/ui/shell/importFile.ts`: the `try` is narrowed so only the save is reported as a storage failure (src/ui/shell/importFile.ts:117).
  - New texts go through `t()` with Russian entries in the same change (translation rule).
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No error boundary per component, no error-reporting service, no telemetry (offline core). The dialogs are not wrapped in this step.
  - The other catch-all handlers stay until their files are next changed (AUD-019).
  - No change to the origins the online client contacts (network boundary untouched).
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - (proposed) `tests/find-it/shell-error.test.tsx`: a page component that throws and a lazy import that rejects each show the message, found by role and visible text at 390 and 1280 px, with the top bar still present; the same for a throwing editor.
  - Unit: the sync status is `offline` for the typed offline error and `error` for any other, as the cases recorded first say; an import whose open step throws reports today's message (recorded first).
  - `tests/network-boundary.test.ts` passes unchanged.
- **Required tests.**
  - Written first inside this unit, passing on the unchanged code before a production line changes: an import test where the open step throws, recording today's message; unit cases that record today's sync status for the offline error and for any other error (the two text tests, src/online/client.ts:318). Both pass unchanged after the change.
  - New: `tests/find-it/shell-error.test.tsx`.
  - Existing, must stay green: `tests/sync.test.ts`, `tests/supabase-adapter.test.ts`, `tests/network-boundary.test.ts`, `tests/bundle-boundary.test.ts`.
  - Protection without a baseline unit: No baseline unit covers `src/online/client.ts`, `src/ui/shell/importFile.ts` or the shell's start-up, so the unit carries its own pins: the import case and the sync-status cases, written first against the unchanged code. They are judged enough for the two corrections of AUD-019, which change how a decision is made and not its result. The boundary and the start-up catch add a handler where there is none, so there is no earlier handler behaviour to pin; what they must leave alone is the app with no error, which the find-it project renders. The catch in `src/main.tsx` is not reached by the find-it helper, which renders the app without the entry file: it stays unpinned.
- **Expected architectural improvement.** Behaviour, not structure: render errors with a handler outside the 3D view go from 0 places to 2 (page area, editor); decisions made by matching error text in `src/online/client.ts` fall from 2 to 0 (`git grep`). No metric of the audit scripts is expected to move.
- **Rollback.** Revert the pull request. Independently revertible; no stored value is involved.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

## Phase 3: Dependency untangling

Import edges and implicit contracts. MU-09 is the only unit that edits the guard's allowed-cycle list.

### MU-09: Core cycles shrink in two ordered steps; the id leaf lowers a hub's fan-in

Phase `dependency-untangling` · size M · parallel group P2 · not gated · findings AUD-008, AUD-035 · candidates RC-23, RC-22, RC-15 · decisions AD-03

- **Scope.** Import-only steps in `src/core`. Two of them shrink the type-inclusive cycle group and must come in the order RC-23 then RC-22 (RC-22 is not independent). The third, RC-15 step 1, touches no cycle: `src/core/design.ts` is in none; it lowers the fan-in of a hub. One commit each; the guard's exact allow-list is edited to the smaller groups in the commit that makes them smaller.
- **Affected files.** `src/core/projectDoc.ts`, `src/core/connections.ts`, `src/core/variables.ts`, `src/core/variableCore.ts`, `src/core/projectModel.ts`, `src/core/projectProfiles.ts`, `src/core/projectRuns.ts`, `src/core/projectWorktops.ts`, `src/core/design.ts`, `tests/core-boundary.test.ts`
  - Proposed new files: `src/core/id.ts`, `src/core/projectOutput.ts`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). MU-02 merged (review pass 5, major 4): files of the model move, and the model golden is the one pin that sees a panel that moves but keeps its size; the row golden cannot (testing-audit.md section 6.6). The result of each step was derived from the edge list and not confirmed by regenerating the graph (editor-splitability.md, 'Not verified'), so each commit re-measures before the next.
- **Dependencies.** MU-02.
- **Proposed changes.**
  - Commit 1 (RC-23): `src/core/projectDoc.ts` imports the two variable types from the file that defines them and declares the `Connection` interface beside the document; `src/core/connections.ts` re-exports it. No field changes.
  - Commit 2 (RC-22, only after commit 1): `materialKey` moves beside the material helpers, `requestName` beside the run request type, the three output functions into a (proposed) project output file above the builder; the allowed cycle list (tests/core-boundary.test.ts:300) is edited to the remaining three-file group.
  - Commit 3 (RC-15 step 1, AUD-035, unrelated to the cycles): `newId` moves to a (proposed) leaf file with no imports; `src/core/design.ts` re-exports it, so no importer has to change; the files that import `design.ts` only for `newId` are pointed at the leaf.
  - The proposed file names are placeholders; the building session picks names that fit `src/core`.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - RC-20 and RC-21 (placement with shared and common panels; move, selection, groups, connections): do nothing, as S3-A chose.
  - No new workspace package (AD-04: one ADR per package, on the user's request).
  - No change to a type's fields, to `src/core/types.ts` shapes or to the design document: a type declaration moves, nothing else. A changed field would need an ADR (ADR-011).
  - No change to the `src/core/project.ts` barrel or to how tests import (BLOAT-035).
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - `pnpm exec vitest run tests/core-boundary.test.ts` passes after each commit with the allow-list equal to the smaller group, never a superset.
  - `tests/project-rows-golden.test.ts` and `tests/model-golden.test.ts` (MU-02) pass with their goldens identical (no golden regenerated in this pull request).
  - `FUZZ_N=30000 pnpm exec vitest run tests/fuzz.test.ts` exits 0 (files of the model move).
  - Every importing test passes unchanged (157 test files import `src/core/design.ts`, measured).
- **Required tests.**
  - Before (MU-02): `tests/model-golden.test.ts`.
  - No new test in this unit: moves behind re-exports are proved by the type checker and the cycle guard (RC-22, RC-23); the golden is there for what those two cannot see.
  - Existing, must stay green: `tests/core-boundary.test.ts`, `tests/project-rows-golden.test.ts`, `tests/fuzz.test.ts`, `tests/arrange.test.ts`, `tests/connections-typed.test.ts`.
- **Expected architectural improvement.** Reduces. Cycles under the guard's rule (type edges counted, tests/core-boundary.test.ts:292): one group of 16 files as it is; after commit 1 (RC-23) groups of 5, 5 and 3 (13 files: `projectDoc`, `compat` and `sizeLock` are in none); after commit 2 (RC-22) groups of 5, 3 and 3 (11 files: `projectModel` and `variables` also leave). RC-23 changes no value cycle: it removes the type join, so the guard's one group becomes the three value cycles (5, 5, 3). By value edges RC-22 alone already turns the 5-file model cycle into 3, but under the guard's rule RC-22 alone gives 12 and 3, so it depends on RC-23. Source: the table 'Cycle simulation' of editor-splitability.md, computed with `python3 -I tools/architecture-audit/closure.py --scc`; theoretical until the code is changed and the guard run. Separately, not a cycle number (AUD-035): commit 3 lowers the fan-in of `src/core/design.ts`, which is in no cycle: 75 production importers, 43 of them import `newId`, 18 import nothing else and can leave.
- **Rollback.** Revert the pull request, or its commits in reverse order: commit 2 is not revertible alone in the other direction (it needs commit 1), and commit 3 is independent of both. Documents and stored data are untouched.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-10: Workflow functions: create or import, save, then open

Phase `dependency-untangling` · size M · parallel group P2 · not gated · findings AUD-015, AUD-034 · candidates RC-09 · decisions AD-06

- **Scope.** The sequence 'make a document, save it, open it on success' becomes one function per document kind in `src/store`, at all twelve sites: nine for a project, three for a piece (AUD-015). The piece double write is a separate finding (AUD-034), fixed in its own commit.
- **Affected files.** `src/ui/shell/ProjectsPage.tsx`, `src/ui/Dialogs.tsx`, `src/ui/ProjectTemplates.tsx`, `src/ui/WallFill.tsx`, `src/ui/RoomFill.tsx`, `src/ui/shell/importFile.ts`, `src/ui/History.tsx`, `src/ui/ShareDialogs.tsx`, `src/ui/wizardParts.tsx`, `src/store/libraryStore.ts`
  - Proposed new files: `src/store/openDocument.ts`, `tests/open-document.test.ts`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). MU-01 merged (review pass 5, major 4): commit 2 changes how often a piece is written, so the save path is pinned on the unchanged code first; if this unit landed before MU-01, MU-01 would record the changed behaviour as the baseline. It shares files with MU-07 and MU-08, so it is not in their parallel group.
- **Dependencies.** MU-01.
- **Proposed changes.**
  - (proposed) `src/store/openDocument.ts` (beside `src/store/saveToCatalog.ts` and `src/store/versions.ts`, which are workflows already): `createAndOpenProject(project)` and `saveAndLoadDesign(design)`, each returning a result the caller turns into its own message.
  - Commit 1 (AUD-015), the duplicated sequence. Project sites (9): src/ui/Dialogs.tsx:106, src/ui/Dialogs.tsx:237, src/ui/History.tsx:312, src/ui/ProjectTemplates.tsx:404, src/ui/RoomFill.tsx:393, src/ui/WallFill.tsx:199, src/ui/shell/ProjectsPage.tsx:122, src/ui/shell/ProjectsPage.tsx:167, src/ui/shell/importFile.ts:101. Piece sites (3): src/ui/ShareDialogs.tsx:216, src/ui/shell/importFile.ts:105, src/ui/wizardParts.tsx:751. Each calls the function; what differs per site stays in the caller: asking for a name, the in-flight latch, the project kept for a retry, and the wizard's branch that adds the piece to the open project.
  - Commit 2 (AUD-034), the separate cause: a created or imported piece is written twice, once by its caller and once by autosave. Inside `saveAndLoadDesign`, after its own successful save, the piece is loaded with `{ fromStorage: true }` (pristine is set from it at src/store/designStore.ts:504). `load` keeps its default, because a freshly opened template relies on the autosave write. Its own test is written first against the unchanged code, where it records two writes per created or imported piece; commit 2 changes that expectation to one, and the diff of the test shows only that.
  - (proposed) `tests/open-document.test.ts`, written first: with a failing save nothing opens and the result says so; with a succeeding save the document is opened once and saved once.
  - No visible text changes.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No rule that all persistence goes through the facade (that would extend ADR-223 and need an ADR).
  - Saves that are not followed by an open are not touched: autosave, and src/ui/Variables.tsx:499, which saves and does not open (not a site).
  - No move of autosave (MU-12).
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - Each entry point still shows the same message on a failed save and opens nothing; one tap makes one project (the existing guards stay).
  - `tests/open-document.test.ts` passes; `tests/find-it/library-saves.test.tsx` passes unchanged.
  - `tests/autosave-characterization.test.tsx` (MU-01) passes with unchanged expectations after both commits: none of its cases creates or imports a piece through the twelve sites.
- **Required tests.**
  - Before (MU-01): `tests/autosave-characterization.test.tsx`.
  - New, first: `tests/open-document.test.ts`, and in it the write-count case of commit 2.
  - Existing, must stay green: `tests/find-it/library-saves.test.tsx`, `tests/project-undo.test.ts`, `tests/layering.test.ts`.
- **Expected architectural improvement.** Reduces. UI sites that write the save-then-open sequence fall from 12 (nine project, three piece) to 0; `git grep -n "saveProject(\|saveDesign(" -- src/ui` prints 15 lines at the baseline: the twelve sites, the two autosave writes and `src/ui/Variables.tsx`. Separately (AUD-034): writes per created or imported piece fall from 2 to 1, shown by the test of commit 2.
- **Rollback.** Revert the pull request or either commit. Independently revertible; the write functions do not change, so saved rows are untouched.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-11: Core contracts named for their callers: panel ids and the safety confirmation

Phase `dependency-untangling` · size S · parallel group P1 · not gated · findings AUD-013, AUD-007 · candidates none · decisions AD-05

- **Scope.** Two implicit contracts between core and its callers: the composite panel id that the 3D view takes apart (AUD-013), and the catalog safety flag that the UI writes into a core module variable (the catalog half of AUD-007).
- **Affected files.** `src/core/projectPlace.ts`, `src/viewer/Viewer3D.tsx`, `src/viewer/ViewerScene.tsx`, `src/core/catalog/types.ts`, `src/ui/Catalog.tsx`, `src/ui/CatalogPage.tsx`
  - Proposed new files: `tests/panel-item-id.test.ts`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). Independent of every other unit. The core callers of the capability check were not enumerated in this batch, so the catalog half may touch more files in `src/core/catalog` than listed.
- **Dependencies.** none.
- **Proposed changes.**
  - One exported function beside the producer of the composite id (src/core/projectPlace.ts:256), for example `itemOf(nodeId)`, used at the five `split(':')` sites of `src/viewer/Viewer3D.tsx` and `src/viewer/ViewerScene.tsx`.
  - (proposed) `tests/panel-item-id.test.ts`, written first: the round trip with `placeItem`, and today's behaviour for an imported id that contains the separator (recorded, not changed).
  - The safety confirmation (src/core/catalog/types.ts:141, written at src/ui/Catalog.tsx:46) is passed as an argument, or in one explicit context object, from the caller; the module variable and its setter go.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No `itemId` field on the placed panel: that changes the model shape and would need an ADR (ADR-011).
  - No validator rule that rejects ids containing the separator: a document accepted today must stay accepted; a changed rule is a model change (ADR-011).
  - No named store actions for the viewer's two inline edits and no other change to `src/viewer` (AD-14: do nothing in code; RC-24, RC-25, RC-26: do nothing).
  - The wizard's offered boards (the other half of AUD-007) wait for decision D3 (MU-26).
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - `git grep -n "split(':')" -- src/viewer` prints nothing (5 lines at the baseline).
  - `git grep -n "setSafetyConfirmed" -- src` prints nothing.
  - A catalog test for a safety-regulated item with the confirmation on and off passes before and after.
  - On the user's request only (D9): `pnpm regress move-3d` PASS list equal to MU-06's sheet record (the 3D scripts do not depend on the phone editor side). Without it the viewer's behaviour is unverified and the reply says so.
- **Required tests.**
  - New, first: `tests/panel-item-id.test.ts`; the catalog safety case.
  - Existing, must stay green: `tests/catalog.test.ts`, `tests/drag3d.test.ts`, `tests/model-move-3d.test.ts`, `tests/core-boundary.test.ts`.
  - Protection without a baseline unit: No baseline unit covers `src/viewer`: jsdom has no WebGL, and the browser record (MU-06) is gated on D9, so an ungated unit cannot wait for it. The unit carries its own pins, written first against the unchanged code: `tests/panel-item-id.test.ts` records the id that `placeItem` gives (the item id, the separator, the node id) and what happens to an imported id that contains the separator; the catalog safety case records the answer with the confirmation on and off. They pin the producer and the new function. The five call sites in `src/viewer` are proved by the type checker only; what the 3D view does with them is unverified without D9, and the acceptance says so. Residual risk: a site that takes a different part of the id than the function returns, which the building session reads site by site.
- **Expected architectural improvement.** Reduces. Sites that take the composite id apart by hand fall from 5 to 0 (`git grep`); core module variables written by the UI fall from 2 to 1 (the wizard's stays until MU-26). No cycle or fan-in number is expected to move.
- **Rollback.** Revert the pull request, or either of its two commits. No stored value is involved.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

## Phase 4: State ownership

The critical path of the plan: who owns saving, the store's write contract and the selection context. MU-12 is the gate for everything else here; the two behaviour changes of AD-07 step 3 (MU-13, MU-17) come after it and only on the user's decision.

### MU-12: Autosave and start-up reopen move to a store-level module

Phase `state-ownership` · size M · parallel group P2 · not gated · findings AUD-002, AUD-003 · candidates RC-10 · decisions AD-07, AD-10

- **Scope.** Step 2 of AD-07: the three effects of `src/ui/shell/SaveStatus.tsx` become one module in `src/store` that subscribes to `useDesign` and is started once from the entry. Behaviour identical.
- **Affected files.** `src/ui/shell/SaveStatus.tsx`, `src/main.tsx`, `src/store/designStore.ts`, `src/store/designState.ts`
  - Proposed new files: `src/store/autosave.ts`.
  - Edits files created earlier in this plan: `tests/autosave-characterization.test.tsx`, `tests/store-surface.test.ts`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). MU-01 merged and green on `main`. One commit switches from the component's effects to the module: there are never two savers.
- **Dependencies.** MU-01.
- **Proposed changes.**
  - (proposed) `src/store/autosave.ts`: owns the start-up reopen, the two debounced writes, the pointer updates and a small `saveState` value; `SaveStatus` keeps only the badge and reads that value.
  - The direct write `useDesign.setState({ pristine: true })` (src/ui/shell/SaveStatus.tsx:60) becomes a named action, which adds one name to the surface list of MU-01 in the same commit.
  - The module is started once from the entry after the app is imported; the find-it helper starts it the same way.
  - Open design problem (verified by reading; behaviour not run, theoretical): how the module tells a change to save from a state to ignore is not settled. The preview runs its plan on the live store and then restores the state (src/store/assistantRun.ts:63, src/store/assistantRun.ts:80); each previewed call goes through `commit`, which sets a new `dirtyAt` and `pristine: false` (src/store/designStore.ts:187, src/store/designStore.ts:188); a store subscriber is called for every `set`, the intermediate ones included, so comparing `dirtyAt` detects those states and does not skip them. Today the autosave is a React effect and the preview is synchronous, so the effect is expected to see only the restored state (not run).
  - Guards that would work, by reading only (architecture-target.md section 10.1, RC-10): (a) the subscriber only starts or restarts a timer, and the decision is made when the timer fires, against the store as it is then, writing only a document that differs from the one last written or loaded and never a captured intermediate state; (b) the preview marks itself and the module ignores notifications while the mark is set. Neither was built or run. Characterization case 8 of MU-01, written against today's component first, decides between them.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No behaviour change: no `pagehide` flush (MU-17), no change to the 400 ms delay, to what is written or to when a session version is kept.
  - Saving does not move into `commit` or store middleware (AD-07 alternative C, rejected).
  - No change to the write functions, to `src/persist` or to the Dexie schema.
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - The eight cases of RC-10 in `tests/autosave-characterization.test.tsx`, and the failed-reopen pin, pass with unchanged expectations, case 8 among them (a preview that is not applied writes nothing); the diff of that file is limited to how the saver is started.
  - If neither guard makes case 8 pass without changing another case, the unit stops and reports: AD-07 then falls back to its alternative A (the tests stay, the effects stay in the component).
  - `git grep -n "saveDesign(\|saveProject(" -- src/ui/shell/SaveStatus.tsx` prints nothing.
  - `tests/store-surface.test.ts` differs by exactly the one added action.
  - Find-it: `tests/find-it/library-saves.test.tsx` passes unchanged; the badge's status text is still found by role `status` at 390 and 1280 px.
  - After merge, on the published URL: edit a piece, reload, the piece reopens (R3; live-verified only if someone opens it).
- **Required tests.**
  - Before (MU-01): `tests/autosave-characterization.test.tsx`, `tests/store-surface.test.ts`.
  - Existing, must stay green: `tests/find-it/library-saves.test.tsx`, `tests/audit-saving.test.tsx`, `tests/store-shape.test.ts`, `tests/layering.test.ts`.
- **Expected architectural improvement.** Reduces, and adds one thing: a store subscriber with timers that did not exist before. Storage writes started from a component fall from 2 effects to 0; direct `useDesign.setState` calls in `src/ui` fall from 4 to 3 (`git grep`); `src/ui/shell/SaveStatus.tsx` falls from 112 lines and fan-out 4 (measured) to a badge. Re-measure with `node tools/architecture-audit/run.mjs`. No run-time gain is claimed (theoretical).
- **Rollback.** Revert the one pull request: the effects return to the component. Saved rows are untouched because the write functions do not change. Not independently revertible once MU-14, MU-15 or MU-17 or MU-13 has merged; revert those first.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-13: A failed reopen no longer overwrites the last-open pointers

Phase `state-ownership` · size S · parallel group P3 · gated: D1 · findings AUD-001 · candidates RC-10 · decisions AD-07

- **Scope.** Step 3 of AD-07, the one data-safety behaviour change of the plan: what happens after the start-up reopen fails. It lands in the autosave module after the identical move (MU-12), never before it, and only on the user's decision.
- **Affected files.** `packages/i18n/src/ru/shell.ts`
  - Edits files created earlier in this plan: `src/store/autosave.ts`, `tests/autosave-characterization.test.tsx`.
- **Preconditions.** user decision: D1, whether the behaviour changes at all and what the app says after a failed reopen (the audit's proposal: leave both pointers, treat the placeholder as pristine, say that the last work could not be opened). MU-12 merged, so the change is made once, in the module, with the characterization cases already passing there. Review pass 3 notes the failure is theoretical (nothing was run) and that the work itself stays in the Projects list; the decision may be 'leave it'.
- **Dependencies.** MU-12.
- **Proposed changes.**
  - In (proposed) `src/store/autosave.ts`: the rejected `loadProject` and `loadDesign` get their own branch (at the baseline both end in an empty catch, src/ui/shell/SaveStatus.tsx:46): the two pointers are kept, the placeholder is treated as pristine through the same action the nothing-to-reopen branch uses, and one notice is shown.
  - The new text goes through `t()` with its Russian entry in the same change (translation rule).
  - The known-behaviour case of MU-01 is replaced by the new expectation in the same pull request; every other case is unchanged.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No `pagehide` flush (MU-17).
  - No retry, no recovery screen, no change to what is stored or to the Dexie schema.
  - Not built on the audit's initiative: without D1 the behaviour stays as pinned.
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - Unit: with a rejecting `loadProject`, after the timers run no `saveDesign` or `saveProject` call happened and both pointers are unchanged.
  - Find-it (jsdom, 390 and 1280 px): with storage seeded so the reopen fails, the notice is found by its visible text (the text is fixed by decision D1).
  - All other cases of `tests/autosave-characterization.test.tsx` pass unchanged; the diff of that file shows only the one replaced case.
- **Required tests.**
  - Before: the failed-reopen case of MU-01 (passes on unchanged code and after MU-12).
  - New: the replaced case and one find-it case for the notice.
  - Existing, must stay green: `tests/find-it/library-saves.test.tsx`, `tests/audit-saving.test.tsx`.
- **Expected architectural improvement.** Behaviour, not structure: paths on which a failed reopen can be followed by a write over the pointers go from 1 (verified by reading, not run, AUD-001) to 0, shown by the replaced test. No metric of `tools/architecture-audit/run.mjs` changes.
- **Rollback.** Revert the pull request; the pinned behaviour and its case return. Stored rows are not touched in either direction. Independently revertible.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-14: The store's write contract: actions only, a scan case, refusals as values

Phase `state-ownership` · size M · parallel group P3 · not gated · findings AUD-003, AUD-012 · candidates RC-11 · decisions AD-10, AD-13, AD-01

- **Scope.** Step 2 of AD-10 and AD-13: the remaining direct `setState` calls from `src/ui` become named actions, a scan test keeps it so, and an edit refusal carries its kind beside its text.
- **Affected files.** `src/store/designStore.ts`, `src/store/designState.ts`, `src/ui/Output.tsx`, `src/ui/ProjectSettings.tsx`, `src/ui/DefinitionLists.tsx`, `src/core/sizeLock.ts`, `src/ui/Inspector.tsx`, `src/ui/shell/MoreMenu.tsx`, `tests/core-boundary.test.ts`, `tests/size-lock-note.test.tsx`
  - Proposed new files: `tests/refusal-kinds.test.tsx`.
  - Edits files created earlier in this plan: `tests/store-surface.test.ts`, `tests/store-model-invariant.test.ts`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). MU-01 and MU-12 merged (ordering constraint 5 of editor-splitability.md: surface test, RC-10, then the contract), and MU-33 merged: the unit adds actions and a state key on the paths the invariant test runs.
- **Dependencies.** MU-01, MU-12, MU-33.
- **Proposed changes.**
  - First commit, before any production change: (proposed) `tests/refusal-kinds.test.tsx`, a table of each refusal form of `resizeBlocked`, in English and Russian, and whether `SizeLockNote` recognises it. It is written against the unchanged regular-expression matcher and passes there. The later commit switches recognition from text to kind, and the table's expected column does not change.
  - The three notice writes (`src/ui/Output.tsx`, `src/ui/ProjectSettings.tsx`, `src/ui/DefinitionLists.tsx`) call the store's notice action.
  - A scan case, with one planted call in the scan's self-test: `useDesign.setState` appears only inside `src/store` in production source (tests may still arrange state with it).
  - AD-13: the refusal reason is stored as a value beside the text (a small union such as size-lock, lock, kit, binding, move); `SizeLockNote` tests the kind and the regular-expression matcher in `src/ui/Inspector.tsx` is deleted. Each refusal that is dropped today gets a recorded verdict: notice due or not.
  - The surface list of MU-01 gains the new state key, and the action table of MU-33 the new action, in the same pull request.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No kind carried in `Diagnostic` or in any type of `src/core/types.ts`: that would need an ADR (ADR-011). The kind is store state, memory only.
  - `setState` is not hidden or made private (AD-10 alternative C, rejected: 103 test files arrange state with it).
  - No action family moves (MU-16).
  - No new refusal text unless a dropped refusal is ruled 'notice due'; then it follows the translation rule.
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - `git grep -n "useDesign.setState" -- src/ui src/viewer` prints nothing (4 lines at the baseline, 3 after MU-12).
  - The scan's self-test fails when its planted call is removed from the expected list (the guard catches what it claims).
  - `tests/refusal-kinds.test.tsx` passes on the first commit (recognition by text) and on the last (by kind) with the same expected column.
  - `tests/store-model-invariant.test.ts` and `tests/store-undo-property.test.ts` (MU-33) pass; their diff is the added table line.
  - `tests/store-shape.test.ts` still counts one notification per edit.
- **Required tests.**
  - Before, first commit of this unit: `tests/refusal-kinds.test.tsx` against the unchanged matcher.
  - Before (MU-01): `tests/store-surface.test.ts`. Before (MU-33): `tests/store-model-invariant.test.ts`, `tests/store-undo-property.test.ts`.
  - Existing, must stay green: `tests/size-lock-note.test.tsx`, `tests/lock.test.ts`, `tests/param-locks.test.ts`, `tests/editing-flows.test.ts`, `tests/store-shape.test.ts`, `tests/core-boundary.test.ts`.
- **Expected architectural improvement.** Reduces. Direct store writes from the UI fall to 0 and stay there by a guard case (guard cases for the store contract: 0 to 1); regular expressions that recognise a translated refusal fall from 1 matcher to 0. Counted with `git grep` and the guard's case list.
- **Rollback.** Revert the pull request. Independently revertible until MU-16 merges. No stored value is involved.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-15: The selection context has one owner

Phase `state-ownership` · size S · parallel group P4 · not gated · findings AUD-029, AUD-003 · candidates RC-13 · decisions AD-08

- **Scope.** RC-13 and AD-08: `pinnedId` and `enteredId` move from `useUi` into the selection fields of `useDesign` and are cleared where `selectedId` is cleared.
- **Affected files.** `src/store/uiStore.ts`, `src/store/useEntered.ts`, `src/ui/Inspector.tsx`, `src/store/designStore.ts`, `src/store/designState.ts`
  - Proposed new files: `tests/selection-context.test.ts`.
  - Edits files created earlier in this plan: `tests/store-surface.test.ts`, `tests/store-model-invariant.test.ts`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). MU-01, MU-12 and MU-33 merged (the unit changes the commit, load and undo paths, which the invariant and undo tests of MU-33 run). It shares store files with MU-14, so the two are not in the same parallel group; either order works.
- **Dependencies.** MU-01, MU-12, MU-33.
- **Proposed changes.**
  - (proposed) `tests/selection-context.test.ts`, written first as store-level tests with no component: after an edit that removes the pinned or entered space, after loading another piece and after undo, the id is null in the same notification. Against today's code these are expected to show the repair arriving one effect later; the pull request states what it found.
  - The two ids, with their design ids, join `useDesign`; the commit, load and undo paths clear them in the same `set`; the two repair effects and the cross-store selector go. `hoverId` stays in `useUi`.
  - The surface list of MU-01 gains the two keys and their actions, and the action table of MU-33 the actions, in the same pull request.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No new store and no split of `useDesign` (that would change ADR-231 and need an ADR).
  - The ids are memory-only state: nothing is persisted and the design document does not change.
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - `tests/enter-and-focus.test.tsx` and `tests/pin-and-deep.test.tsx` pass unchanged.
  - `tests/selection-context.test.ts` passes; `tests/store-shape.test.ts` still counts one notification per edit.
  - Find-it: pinning and entering a space is still found by its visible controls in the existing find-it tests at 390 and 1280 px.
- **Required tests.**
  - New, first: `tests/selection-context.test.ts`.
  - Before (MU-33): `tests/store-model-invariant.test.ts`, `tests/store-undo-property.test.ts`, which pass with only the added table lines.
  - Existing, must stay green: `tests/enter-and-focus.test.tsx`, `tests/pin-and-deep.test.tsx`, `tests/store-shape.test.ts`, `tests/app-render-count.test.tsx`.
- **Expected architectural improvement.** Reduces. Stores that hold part of the selection context fall from 2 to 1 (plus pointer hover); effects that repair a stale id after the fact fall from 2 to 0 (RC-13). No fan-in number is promised: `src/store/uiStore.ts` has fan-in 32 (measured) and most importers stay.
- **Rollback.** Revert the pull request. Independently revertible until MU-16 merges. No stored value is involved.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-16: Action families move behind the existing helper seam

Phase `state-ownership` · size M · parallel group P6 · not gated · findings AUD-003 · candidates RC-11 · decisions AD-10

- **Scope.** RC-11: the next action families of `src/store/designStore.ts` (selection, project pieces, the open piece, history) move into slice files on the seam the file already uses three times. One pull request, one family per commit.
- **Affected files.** `src/store/designStore.ts`, `src/store/designState.ts`, `src/store/designVariables.ts`, `src/store/designRunActions.ts`, `src/store/designRoomActions.ts`
  - Proposed new files: `src/store/designSelectionActions.ts`, `src/store/designPieceActions.ts`, `src/store/designHistoryActions.ts`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). MU-14 and MU-15 merged, so the surface no longer changes while code moves.
- **Dependencies.** MU-14, MU-15.
- **Proposed changes.**
  - One commit per family: the actions move into a (proposed) slice file as a function that takes the helper object and returns the actions; the creator keeps `commit`, `commitProject`, `settle`, `drillView`, the two closure variables and the three actions that use them (RC-11 'must remain').
  - Stop rule (AD-10): if the helper object has to grow past what a reader can hold (13 members today), the remaining families stay where they are and the pull request says so.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - `commitProject` is not split and its pass order does not change (RC-12: do nothing).
  - No action is renamed, added or removed; no state key changes.
  - No several stores (AD-10 alternative C, rejected).
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - `tests/store-surface.test.ts`, `tests/commit-project-golden.test.ts`, `tests/store-model-invariant.test.ts` and `tests/store-undo-property.test.ts` pass with no committed list or golden changed in this pull request.
  - The 103 test files that import the store (measured) pass unchanged.
  - The longest function of `src/store/designStore.ts` in a regenerated `data/metrics.json` is shorter than 1238 lines.
- **Required tests.**
  - Before (MU-01): `tests/store-surface.test.ts`, `tests/commit-project-golden.test.ts`. Before (MU-33): `tests/store-model-invariant.test.ts`, `tests/store-undo-property.test.ts`.
  - Existing, must stay green: `tests/store-shape.test.ts`, `tests/project-undo.test.ts`, `tests/place-and-undo.test.ts`, `tests/back-to-project-commit.test.ts`, `tests/assistant.test.ts`.
- **Expected architectural improvement.** Redistributes: the same decisions in more files; no complexity is removed. The one number that changes is review size: the creator function falls from 1238 lines (measured, longest function of `src/store/designStore.ts`); fan-in 83 and cyclomatic maximum 23 are expected to stay. Re-measure with `node tools/architecture-audit/run.mjs`.
- **Rollback.** Revert the pull request, or single commits from the last one back. State shape and saved data are untouched.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-17: Flush pending saves when the page is hidden

Phase `state-ownership` · size S · parallel group P4 · gated: D2 · findings AUD-002 · candidates RC-10 · decisions AD-07

- **Scope.** The second behaviour change of AD-07 step 3: a pending debounced write is written at `pagehide`. Possible only once the timers are not tied to a component (MU-12).
- **Affected files.** No existing file is edited.
  - Edits files created earlier in this plan: `src/store/autosave.ts`, `tests/autosave-characterization.test.tsx`.
- **Preconditions.** user decision: D2, whether a flush on `pagehide` is wanted (it changes when rows are written). MU-12 merged. The file it mostly edits is the module MU-12 creates ((proposed) `src/store/autosave.ts`).
- **Dependencies.** MU-12.
- **Proposed changes.**
  - The autosave module listens for `pagehide` and writes a pending change at once instead of after the delay.
  - One new case in `tests/autosave-characterization.test.tsx`: an edit followed by `pagehide` inside the delay produces exactly one write.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No change to what is written or to the schema; no synchronous storage API; no `beforeunload` prompt.
  - Whether IndexedDB completes a write started at `pagehide` on every phone browser is a run-time fact nobody measured: the unit claims the write is started, not that it always lands.
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - The new case passes; the earlier cases pass unchanged.
  - On the user's request (D9): a browser check on a phone-width profile that an edit followed by closing the tab is present after reopening. Without it the reply says 'unverified in a browser'.
- **Required tests.**
  - New: the `pagehide` case.
  - Existing, must stay green: `tests/autosave-characterization.test.tsx`, `tests/find-it/library-saves.test.tsx`.
- **Expected architectural improvement.** Behaviour, not structure: the window in which the last edit is unsaved when the page is hidden falls from up to 400 ms to the time the write takes (theoretical; nothing was timed).
- **Rollback.** Revert the pull request; saving returns to the debounced behaviour. Independently revertible.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

## Phase 5: Domain extraction

Both units are 'on trigger' in AD-18: they are sized and ordered here so that they are ready when a feature next needs the code, not scheduled.

### MU-18: Validation in its own file, validators in sections

Phase `domain-extraction` · size M · parallel group P3 · gated: D10 · findings AUD-028 · candidates RC-15, RC-16 · decisions AD-18

- **Scope.** RC-15 step 2 and RC-16, in that order, behind the goldens of MU-02: `validateDesign` moves as it is to its own file, then the validators become one function per document section, called in today's order.
- **Affected files.** `src/core/design.ts`, `src/core/projectValidate.ts`, `src/core/projectTemplate.ts`
  - Proposed new files: `src/core/designValidate.ts`.
- **Preconditions.** user decision: D10, the user picks it now or waits for the trigger AD-18 names (a feature that next needs to change a validator). MU-02 merged. It shares `src/core/design.ts` with MU-09, so it is not in MU-09's parallel group.
- **Dependencies.** MU-02.
- **Proposed changes.**
  - Commit 1 (RC-15 step 2): the validation half of `src/core/design.ts` moves unchanged into a (proposed) file beside `src/core/projectValidate.ts`; `design.ts` re-exports it, so no importer changes.
  - Commit 2 and later (RC-16), one validator per commit: one function per section of the document (items, room, run parts, variables), called in the present order by the same exported function.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No validator rule changes: a document accepted or rejected differently is a model change and needs an ADR (ADR-011). No message text changes, so no translation entry changes.
  - No schema-driven validator and no schema library (a new dependency).
  - `SCHEMA_VERSION` and the upgrade functions do not change.
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - `tests/validate-design-golden.test.ts`, `tests/validate-project-golden.test.ts` and `tests/upgrade-matrix.test.ts` pass with identical message lists, in order, and no golden regenerated in this pull request.
  - The 157 test files that import `src/core/design.ts` (measured) pass unchanged.
  - `FUZZ_N=30000 pnpm exec vitest run tests/fuzz.test.ts` exits 0.
  - `tests/core-boundary.test.ts` passes with no new allowed cycle.
- **Required tests.**
  - Before (MU-02): the two validation goldens and the upgrade matrix.
  - Existing, must stay green: `tests/security-fixes.test.ts`, `tests/fuzz.test.ts`, `tests/core-boundary.test.ts`.
- **Expected architectural improvement.** Commit 1 reduces what `src/core/design.ts` holds (1662 lines and four concerns, measured and RC-15). Commit 2 onward redistributes: the same decisions grouped by section. The per-function maxima should fall from cyclomatic 156 (`validateDesign`) and 380 (`validateProject`) while the per-file sums stay about equal; re-measure with `node tools/architecture-audit/run.mjs`.
- **Rollback.** Revert the pull request, or its commits from the last one back (commit 1 is the base of the others). Documents and stored data are untouched.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-19: The drawers branch of the cabinet generator becomes a function

Phase `domain-extraction` · size M · parallel group P2 · gated: D10 · findings AUD-028, AUD-023 · candidates RC-17 · decisions AD-18

- **Scope.** RC-17, the one branch AD-18 allows: the drawers branch of `visit` inside `buildCabinet` becomes a function in the same file that takes an explicit context object.
- **Affected files.** `src/core/cabinet.ts`
- **Preconditions.** user decision: D10, the natural trigger is the next functional change inside the drawers branch; the extraction lands as its own pull request before that feature. MU-02 merged.
- **Dependencies.** MU-02.
- **Proposed changes.**
  - The drawers branch becomes a function in `src/core/cabinet.ts` with an explicit context object for the names it takes from the enclosing function (about 15 by a regular-expression scan, RC-17: approximate).
  - Panel ids and push order do not change (saved overrides depend on them, AD-18).
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No new file, no new exported name, no other branch (one branch per change, ordering constraint 8).
  - No generator pipeline of passes (AD-18 alternative C, rejected).
  - No change to `src/core/build.ts`, `src/core/corner.ts` or `src/core/desk.ts`.
  - No change to any panel, hardware value or drilling fact (ADR-010).
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - `tests/model-golden.test.ts` is byte-identical: no golden regenerated in this pull request.
  - `FUZZ_N=30000 pnpm exec vitest run tests/fuzz.test.ts` exits 0, before and after.
  - `tests/project-rows-golden.test.ts`, `tests/diagnostic-golden.test.ts`, `tests/constructions.test.ts` and `tests/panel-front-kind.test.ts` pass unchanged.
- **Required tests.**
  - Before (MU-02): `tests/model-golden.test.ts`.
  - Existing, must stay green: `tests/fuzz.test.ts`, `tests/constructions.test.ts`, `tests/diagnostic-golden.test.ts`, `tests/project-rows-golden.test.ts`, `tests/snapshots.test.ts`.
- **Expected architectural improvement.** Redistributes: the same decisions in a named function. The longest function of `src/core/cabinet.ts` falls from 1225 lines (`buildCabinet`, measured) and the cyclomatic maximum from 133 (`visit`) by the branch's share; the file's sum stays about equal. Re-measure with `node tools/architecture-audit/run.mjs`. No run-time change is claimed.
- **Rollback.** Revert the pull request. No stored data changes if the golden held; if a saved override stops matching after the merge, revert at once and report (that would mean the golden missed an id).
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

## Phase 6: Editor decomposition

File moves along existing seams, tests first. MU-22 and MU-23 are the two units whose execution comes after a legacy-removal unit, because the removal deletes part of what the split would move (ordering constraint 2 of editor-splitability.md). The phase list is the order of requirement 16; the execution order is `dependsOn`.

### MU-20: One file per product editor

Phase `editor-decomposition` · size M · parallel group P2 · not gated · findings AUD-027, AUD-020 · candidates RC-01 · decisions AD-11

- **Scope.** RC-01: the editors inside `src/ui/Inspector.tsx` move, unchanged, to one file each beside `src/ui/Editors.tsx`. File moves only.
- **Affected files.** `src/ui/Inspector.tsx`, `src/ui/Editors.tsx`
  - Proposed new files: `src/ui/editors/`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). MU-04 merged. `src/ui/Inspector.tsx` has churn 69 (measured), so the pull request is short-lived and touches nothing else; it shares the file with MU-07, MU-14 and MU-15 and lands after whichever of them is open.
- **Dependencies.** MU-04, MU-08.
- **Proposed changes.**
  - Each product editor moves to its own (proposed) file; `src/ui/Inspector.tsx` keeps the router, `useShownId`, `SizeLockNote` and re-exports, so no importer changes.
  - No component changes its props, its store reads or its texts.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No new abstraction, no shared 'field' component, no change of behaviour or text (so no translation entry changes).
  - No feature folder rule for `src/ui` (AD-02).
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - `tests/inspector-sections.test.tsx` passes with its committed list unchanged.
  - `tests/enter-and-focus.test.tsx`, `tests/pin-and-deep.test.tsx`, `tests/size-lock-note.test.tsx` and `tests/app-render-count.test.tsx` pass unchanged.
  - Find-it: `tests/find-it/piece-editor-inputs.test.tsx` finds the same fields by label at 390 and 1280 px.
  - `pnpm build`: no new chunk boundary is introduced by the move (compare the chunk list in the build output before and after).
- **Required tests.**
  - Before (MU-04): `tests/inspector-sections.test.tsx`.
  - Existing, must stay green: `tests/enter-and-focus.test.tsx`, `tests/pin-and-deep.test.tsx`, `tests/size-lock-note.test.tsx`, `tests/app-render-count.test.tsx`, `tests/find-it/piece-editor-inputs.test.tsx`.
- **Expected architectural improvement.** Redistributes: the same components in more files; no complexity is removed. `src/ui/Inspector.tsx` falls from 2354 lines and 300 functions (measured); the cyclomatic maximum (38, `SpaceEditor`) moves with its component and does not fall. Re-measure with `node tools/architecture-audit/run.mjs`.
- **Rollback.** Revert the pull request. No data, state or stored value is involved.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-21: The project panel file in four files, the room scan as a function

Phase `editor-decomposition` · size M · parallel group P2 · not gated · findings AUD-027, AUD-010, AUD-020 · candidates RC-02 · decisions AD-11, AD-02

- **Scope.** RC-02: `src/ui/Project.tsx` along its existing importer lines: the panel with its piece fields, the piece menu, the plan host with the add-piece list, the room section; the room-scan orchestration becomes a plain async function.
- **Affected files.** `src/ui/Project.tsx`, `src/ui/RoomDrawings.tsx`, `src/ui/PieceList.tsx`
  - Proposed new files: `src/ui/project/`, `tests/room-scan.test.ts`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). MU-04 merged. `src/ui/Project.tsx` has churn 116 (measured): a short-lived pull request that touches nothing else. Independent of MU-20 and of the store units.
- **Dependencies.** MU-04, MU-08.
- **Proposed changes.**
  - Four (proposed) files; `src/ui/Project.tsx` keeps re-exports only where an importer needs them, and the accidental re-export AUD-010 names is removed by pointing its importers at the real file.
  - (proposed) `tests/room-scan.test.ts`, written first against the extracted function's behaviour as the component shows it today: a failing read and a failing conversion each yield today's problem text.
  - No text changes.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - `RoomSection` (518 lines, cyclomatic 43, measured) is moved, not rewritten.
  - No change to drawing or pointer handling in `src/ui/RoomDrawings.tsx` beyond import lines (RC-05: do nothing).
  - No new abstraction and no behaviour change.
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - `tests/project-panel-sections.test.tsx` passes with its committed lists unchanged.
  - Find-it: `tests/find-it/selected-piece.test.tsx`, `tests/find-it/audit-room.test.tsx` and `tests/find-it/param-locks.test.tsx` pass unchanged at 390 and 1280 px.
  - `tests/room-scan.test.ts` passes.
  - On the user's request (D9), since the plan's pointer geometry is invisible to jsdom: the plan drag scripts of `pnpm regress` with a PASS list equal to MU-06's sheet record (the plan does not depend on the phone editor side).
- **Required tests.**
  - Before (MU-04): `tests/project-panel-sections.test.tsx`.
  - New, first: `tests/room-scan.test.ts`.
  - Existing, must stay green: `tests/find-it/selected-piece.test.tsx`, `tests/find-it/audit-room.test.tsx`, `tests/find-it/param-locks.test.tsx`, `tests/editing-flows.test.ts`.
- **Expected architectural improvement.** Redistributes, with one reduction: the scan function becomes testable without rendering (0 to 1 unit test). `src/ui/Project.tsx` falls from 2247 lines and fan-out 59 (measured) to four files whose fan-outs sum to about the same; the cyclomatic maximum (43) moves with `RoomSection`. Re-measure with `node tools/architecture-audit/run.mjs`.
- **Rollback.** Revert the pull request. No stored value is involved.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-22: The phone sheet and card controller as one hook with typed inputs

Phase `editor-decomposition` · size M · parallel group P6 · gated: D5 · findings AUD-027, AUD-020, AUD-025 · candidates RC-03 · decisions AD-11, AD-17

- **Scope.** RC-03 and AUD-011: `EditorWork` keeps layout and mounting; a pure function builds the peek text and breadcrumb; a hook owns the sheet stop, the follow rules, Escape and Back. The runtime channels of AUD-011 stay, documented and pinned by contract tests; only the render-time keep-sheet-closed module flag is replaced, by an argument.
- **Affected files.** `src/ui/shell/EditorWork.tsx`, `src/store/uiStore.ts`, `src/ui/Project.tsx`
  - Proposed new files: `src/ui/shell/useEditorSheet.ts`, `src/ui/shell/editorCrumbs.ts`, `tests/editor-crumbs.test.ts`.
- **Preconditions.** user decision: D5, which phone editor presentation stays (canvas editor or phone sheet). MU-28 merged, because the removal deletes part of what this split would move (ordering constraint 2). MU-04 merged. Convenient after MU-21 (the file reads names from the project panel). Because MU-28 needs the browser record, this unit waits on D9 as well: if the user refuses browser runs, MU-28 is not built and neither is this unit.
- **Dependencies.** MU-04, MU-08, MU-28.
- **Proposed changes.**
  - (proposed) `src/ui/shell/editorCrumbs.ts`: `editorCrumbs(state)` builds the peek text and the breadcrumb from store state; (proposed) `tests/editor-crumbs.test.ts` for piece, project, multi-selection and drilled states.
  - (proposed) `src/ui/shell/useEditorSheet.ts`: owns `sheetStop`, `outOpen`, the four follow rules, Escape and Back, with explicit inputs.
  - AUD-011: the channels stay as named contracts: the `fb:lens` window event, the `#sheet-slot` lookup, focus by label text, the `dialog[open]` test and the Escape order keep working as they do; their contract tests come from MU-04 and their written description from MU-32. One channel is replaced, as the target says: the keep-sheet-closed module flag, which is read and cleared during render, becomes an argument of the action that makes the selection. The hook takes its inputs explicitly.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No general event bus, and no replacement of the `fb:lens` event, the `#sheet-slot` lookup or label-based focus by store fields, refs or keys: the target keeps them ('replacing them would add a mechanism without removing a measured problem').
  - No layout or CSS change.
  - `src/ui/CanvasEditor.tsx` is not split (RC-04: do nothing); only its channel to the sheet changes.
  - No new visible text.
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - `tests/editor-sheet-triggers.test.tsx` (MU-04) passes with its table unchanged for the kept presentation.
  - `tests/editor-crumbs.test.ts` passes; `tests/lens-requests.test.tsx` and `tests/sheet-slot-contract.test.tsx` (MU-04) pass unchanged.
  - `- Acceptance: browser` in the terms of CLAUDE.md, on the user's request (D9): the editor scripts of `pnpm regress` (`canvas-editor`, `editor-nav`, `editor-modes`) with a PASS list equal to the list MU-28 left for the kept side, at 390 px: MU-06's sheet record if the Compose sheet stays, MU-06's canvas record (`CANVAS_DEFAULT=1`) if the canvas editor stays, each as changed by MU-28's port.
- **Required tests.**
  - Before (MU-04): `tests/editor-sheet-triggers.test.tsx`, `tests/lens-requests.test.tsx`, `tests/sheet-slot-contract.test.tsx`.
  - New: `tests/editor-crumbs.test.ts`.
  - Existing, must stay green: `tests/app-render-count.test.tsx`, `tests/canvas-editor.test.ts`, the find-it project.
- **Expected architectural improvement.** Redistributes: the same rules in a hook and a pure function; no complexity is removed. One channel goes (module flags read during render: 1 to 0); the others stay. The `EditorWork` function falls from 430 lines and cyclomatic 86 (measured); the hook is expected to carry most of that. The one reduction is testability: the breadcrumb function gets a unit test without rendering (0 to 1). Re-measure with `node tools/architecture-audit/run.mjs`.
- **Rollback.** Revert the pull request. No stored value is involved. Not independently revertible together with MU-28: reverting MU-28 after this unit needs this unit reverted first.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-23: The catalog page: the file import as a function

Phase `editor-decomposition` · size S · parallel group P3 · gated: D4 · findings AUD-027, AUD-025 · candidates RC-07 · decisions AD-11, AD-17

- **Scope.** RC-07 after the layout decision: the file import of `src/ui/CatalogPage.tsx` (read, validate, report) becomes a plain async function. With one layout deleted (MU-27), the 'two layouts as two components' half of RC-07 has nothing left to do.
- **Affected files.** `src/ui/CatalogPage.tsx`
  - Proposed new files: `src/ui/catalogImport.ts`, `tests/catalog-import.test.ts`.
- **Preconditions.** user decision: D4, which catalog layout stays. MU-27 merged (ordering constraint 2).
- **Dependencies.** MU-27.
- **Proposed changes.**
  - (proposed) `tests/catalog-import.test.ts`, written first: bad JSON, a wrong shape and a valid file, each with today's error text.
  - (proposed) `src/ui/catalogImport.ts`: the import as a plain async function; the page calls it.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No change to the catalog feed or the brand loader (BLOAT-003: the user's decision, ADR-029).
  - No change to import validation rules; no new text.
  - The remaining `CatalogPage` function is not split further.
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - Same error texts for the same bad files (`tests/catalog-import.test.ts`).
  - Find-it: `tests/find-it/catalog-pagination.test.tsx` and `tests/find-it/catalog.test.tsx` pass unchanged at 390 and 1280 px.
- **Required tests.**
  - New, first: `tests/catalog-import.test.ts`.
  - Existing, must stay green: `tests/find-it/catalog-pagination.test.tsx`, `tests/find-it/catalog.test.tsx`, `tests/catalog.test.ts`.
- **Expected architectural improvement.** Redistributes, with one reduction: the import becomes testable without rendering (0 to 1 unit test). The `CatalogPage` function falls from 575 lines and cyclomatic 45 (measured at the baseline; MU-27 changes the starting point). Re-measure with `node tools/architecture-audit/run.mjs`.
- **Rollback.** Revert the pull request. No stored value is involved.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

## Phase 7: Performance

Begins with a measurement unit. Nothing was measured at run time in this audit (limitations.md L24, gap G-656), so no optimisation is planned before MU-24 and every gain in MU-25 is theoretical until then.

### MU-24: Measure run-time cost before any optimisation

Phase `performance` · size M · parallel group P1 · not gated · findings AUD-006, AUD-004, AUD-005, AUD-033 · candidates none · decisions AD-09

- **Scope.** The measurement this audit did not make (limitations.md L24, gap G-656): how often the model is built and a sheet layout is started per edit, how long the named flows take, and what the first load ships. It starts from the measurement the repository already records and this audit did not re-run: docs/backlog.md:489 (N435, 2026-11-27) gives 'commit 12.6-18.5 ms plus 1.2-1.6 ms per mounted `useView()`' for one move in a 60-piece project, against the user's 10 ms threshold of that row, with the harness `tests/project-edit-time.test.ts`. Part A runs in the sandbox with Vitest and gives CPU timings and counts; part B needs a browser. No production code changes.
- **Affected files.** `tests/project-edit-time.test.ts`
  - Proposed new files: `tests/helpers/perf-fixtures.ts`, `tests/model-build-count.test.ts`, `tests/edit-flow-time.test.ts`, `tests/nesting-run-count.test.tsx`, `docs/research/<date>-runtime-measurements.md`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). Part B only: user decision: D9, the user asks for the browser run (toggle `browser-on-demand`). Part A has no precondition.
- **Dependencies.** none.
- **Proposed changes.**
  - Fixture, (proposed) `tests/helpers/perf-fixtures.ts`: `project60()` moved unchanged out of the existing harness (tests/project-edit-time.test.ts:26; 60 pieces of six kinds), which imports it back, plus the same builder at two more sizes: a small project of 6 pieces (one of each kind) and a large one of 240 (both sizes are proposed, not taken from the repository). One variant of each size has a piece with staggered rows, a piece with a profiled board and a piece with a locked size, so the conditional builds have something to act on.
  - Flows, the same six in part A and part B: (1) a size edit of one project piece through the piece opened from the project (`commit`, then `commitProject`); (2) a move of one project piece (`updateItem`, the edit the existing harness times); (3) twenty consecutive 10 mm steps of a wall move as the 3D drag makes them (`editRoomWall` with `amend`, src/viewer/wallDrag.ts:101); (4) undo and redo of flow 2 (`undoProject`, `redoProject`); (5) opening the project (`openProject`, with nothing placed yet); (6) flow 2 again with a fastener edge distance typed, so that the per-piece rebuild in `makeView` (src/store/useView.ts:150) is inside the number, which it is not in N435's.
  - Part A, counts, (proposed) `tests/model-build-count.test.ts`: with the core build functions wrapped by a module mock, the number of `buildModel` and `buildProjectModel` calls for each flow at each size, written to the record beside the calculated table of modules/store.md (ST-03); a difference between the two is itself a result. The same test counts, for a piece with a profiled board, how many extruded geometries `profileGeometry` makes anew after a commit (src/viewer/sceneGeometry.tsx:31).
  - Part A, CPU timings, (proposed) `tests/edit-flow-time.test.ts`: the six flows through the real store in Node, timed with `performance.now()` as the existing harness does, split into the commit, `makeView` (through `viewOf`) and `shoppingList` (src/core/shopping.ts:139). Per flow and size: 5 warm-up edits, then 21 timed edits (the existing harness's numbers, tests/project-edit-time.test.ts:71 and tests/project-edit-time.test.ts:72), repeated for 5 runs (the run count N435 reports); the record gives the median and the 90th percentile of the 105 timed edits, and the CPU model, core count, Node version and whether the machine was shared. These are sandbox CPU timings: they show which part of an edit is large and how it grows from 6 to 60 to 240 pieces; they are not phone numbers. The existing harness is re-run with `G487_LOG=1` on the same machine, so today's number stands beside N435's.
  - Part A, (proposed) `tests/nesting-run-count.test.tsx` (jsdom, fake timers, a stub `Worker` that records `postMessage`): layout jobs started per settled change of the derived view, that is after the 250 ms debounce (src/ui/useNesting.ts:54), with the estimate chip alone, with the chip and the Sheets tab, and with the chip, the Sheets tab and the Shopping tab mounted (AUD-006). Without the stub, jsdom has no `Worker` and the hook takes its synchronous fallback (src/ui/useNesting.ts:49), which the test times as the no-worker case. It also times `view.jobs()` (src/ui/useNesting.ts:29), the main-thread part of every run.
  - Part B, on request (D9), in a real browser against `pnpm build && pnpm preview`: the six flows driven through the UI with the shared harness (`tools/lib/harness.mjs`), 21 timed repetitions after 5 warm-ups, median and 90th percentile. Device class: desktop Chromium with its CPU throttle at 4 times slowdown as a stated stand-in for a mid-range phone (proposed; the record names the multiplier and the host CPU and does not call the result a phone number), or a real phone if the user provides one, named by model. Also in part B: frame time during a piece drag and a wall drag (`tools/mobile-middle/drag-perf.mjs`, `tools/viewer-profile/find-it.mjs`); the count of live geometries the renderer reports before and after 50 edits of a piece with a profiled board; the time of the one `JSON.parse` of the seller catalogue at first use (src/core/sellers/index.ts:29); and the main-thread time of the shopping list made again when sheet counts arrive (src/ui/useEstimate.ts:93).
  - Part B, first load: the list of requests and transferred bytes for a first visit with no service worker and for a return visit, at a phone width and at 1500 px or wider, where the editor opens with the 3D view and so fetches the 3D chunks at once (src/ui/viewChoice.ts:30, src/ui/shell/EditorWork.tsx:336). The build is made with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set as the deploy workflow sets them (.github/workflows/deploy.yml:55), or the live site is measured; a number from a build without them is labelled 'audit build' (limitations.md L32). The size of the chunk that carries the Russian print-name table is already measured (83 209 bytes, 21 015 gzip, audit build; AUD-033): only its wire time is open.
  - Thresholds and the decision rule for MU-25, written into the record before any number is read. Recorded in the repository: 10 ms for one edit of a 60-piece project, the threshold of the user's pick in N435 (docs/backlog.md:489). Proposed, for the user to confirm or replace under D11, and labelled proposed in the record: the same 10 ms for flows 1, 2, 4 and 6 at 60 pieces on the part A machine; one frame at 60 Hz (16 ms, proposed) for the 90th percentile of a wall-drag step and of a piece-drag frame on the part B device class; no threshold is proposed for project open or first load (the record gives the numbers and the user decides). Rule: an item of MU-25 is eligible only if the flow it belongs to is over its threshold and the part the item removes, timed by itself in this unit (the per-piece builds of `makeView`, the second stagger build, the second worker run, the shopping-list recompute, the geometry made anew per commit, one wall-drag step), is the largest measured part of that flow or at least a quarter of it (the quarter is proposed). An item whose part was not measured is not eligible.
  - (proposed) `docs/research/<date>-runtime-measurements.md`: N435's figures quoted as the earlier record with their date, then every number of this unit with the machine or device class, the commit, the command, the run count, the median and the 90th percentile; the thresholds marked recorded or proposed; and for each item of MU-25 the verdict 'eligible' or 'not eligible' by the rule above.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No optimisation and no production instrumentation; no telemetry (offline core); no profiler dependency.
  - No budget assertion in CI: the new tests record, they do not gate. The existing 150 ms bound (tests/project-edit-time.test.ts:83) is not tightened.
  - Numbers from a sandbox without a GPU are not presented as phone numbers (the script's own warning), and a throttled desktop browser is not presented as a phone.
  - No threshold is invented as a fact: the only threshold the repository records is N435's 10 ms; every other one in the record is marked proposed until the user confirms it.
- **Acceptance criteria.**
  - `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm docs:check` exit 0; the new tests pass, and `tests/project-edit-time.test.ts` passes with the fixture imported from the helper.
  - The record states for every number: measured where, on which commit, by which command, how many runs, median and 90th percentile.
  - `git diff --stat` names no file under `src/`.
  - The counts of `tests/model-build-count.test.ts` are compared with the calculated table of modules/store.md (ST-03) and every difference is explained in the record.
  - If part B was not run, the record says 'not measured in a browser' for each such number and MU-25 stays blocked for the items that need it (the wall drag, the geometry caches, first load).
- **Required tests.**
  - New (this unit): `tests/model-build-count.test.ts`, `tests/edit-flow-time.test.ts`, `tests/nesting-run-count.test.tsx`.
  - Existing, the starting harness: `tests/project-edit-time.test.ts` (run with `G487_LOG=1` to print its medians). For comparison: `tests/app-render-count.test.tsx`, `tests/nesting-golden.test.ts`, `tests/precache.test.ts` (its recorded precache size, tests/precache.test.ts:17).
- **Expected architectural improvement.** No structural number changes. Measurable: run-time quantities with a measurement made on the audited code go from 0 (`data/metrics.json` `unavailable`; N435 is an earlier record, not re-run) to the numbers recorded; every 'theoretical' performance statement of AUD-004, AUD-005, AUD-006 and AUD-033 gets a measured verdict or stays theoretical by name.
- **Rollback.** Revert the pull request (tests, one helper and one document; the existing harness gets its fixture back). Independently revertible until MU-25 merges.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-25: Only the optimisations the measurement supports

Phase `performance` · size M · parallel group P7 · gated: D11, D9 · findings AUD-004, AUD-005, AUD-006, AUD-033 · candidates RC-14 · decisions AD-09

- **Scope.** Conditional on MU-24's record, item by item: reuse of an already built model in the store (AUD-004, BLOAT-021); one shared nesting result per derived view with one worker-run helper (AUD-006, BLOAT-019); deferring the shopping-list recompute that a nesting result triggers (AUD-006); viewer geometry caches that survive a commit, with the replaced geometry freed (AUD-004); the wall drag committing once instead of once per step (AUD-005); and loading the Russian print-name table with the print language (AUD-033). Each item is its own commit and is built only if MU-24's rule makes it eligible and the user picks it. The parse of the seller catalogue is measured in MU-24 and explicitly not an item here.
- **Affected files.** `src/store/designStore.ts`, `src/store/useView.ts`, `src/ui/useNesting.ts`, `src/ui/useEstimate.ts`, `src/ui/Optimizer.tsx`, `src/core/catalog/printName.ts`, `src/viewer/sceneGeometry.tsx`, `src/viewer/wallDrag.ts`, `src/store/designRoomActions.ts`
  - Edits files created earlier in this plan: `tests/model-build-count.test.ts`, `tests/nesting-run-count.test.tsx`.
- **Preconditions.** user decision: D11, after reading MU-24's record the user confirms or replaces the proposed thresholds and picks which eligible items, if any, are worth building. MU-24 and MU-33 merged. An item whose number MU-24 did not measure is not built. The two viewer items (geometry caches, wall drag) also need MU-24's part B, so D9.
- **Dependencies.** MU-24, MU-33.
- **Proposed changes.**
  - If eligible: the model built for the stagger refresh (src/store/designStore.ts:176) is reused for the store's model (src/store/designStore.ts:184), and `makeView` reuses the placed pieces' models instead of building every piece again (src/store/useView.ts:150).
  - If eligible: the chip and the Sheets tab share one nesting run per derived view (the memo idea `src/store/useView.ts` already uses); the two copies of the worker run share one helper; the stale comment is corrected. This saves a run only while a second consumer is mounted (src/ui/Sheets.tsx:19, src/ui/Shopping.tsx:108, src/ui/PrintClient.tsx:24): one screen mounts one chip (src/ui/shell/AppBar.tsx:379, src/ui/shell/EditorWork.tsx:588).
  - If eligible: the shopping list and the estimate take the sheet counts as a deferred value (src/ui/useEstimate.ts:93, src/ui/useEstimate.ts:110), so the recompute that a nesting result triggers does not block the next edit. React's `useDeferredValue` is already used once (src/ui/wizardParts.tsx:546). The estimate then shows the earlier sheet count for one more render; the pull request says so.
  - If eligible (part B): the viewer's two geometry caches (src/viewer/sceneGeometry.tsx:31, src/viewer/sceneGeometry.tsx:77) are keyed by what the geometry is made from instead of by the `Panel` object, because every commit makes new panel objects (src/core/build.ts:42, src/core/projectModel.ts:130), and a geometry that no panel uses any more is freed, as the pools already do for box geometries (src/viewer/ViewerScene.tsx:1692). `Acceptance: browser`.
  - If eligible (part B): the wall drag keeps its steps in a preview, as the other viewer drags do, and commits once on release, instead of one `commitProject` per changed 10 mm step (src/viewer/wallDrag.ts:101, src/store/designRoomActions.ts:103). During the drag the plan and the result panels then show the room as it was; that is a visible change the user accepts under D11 or the item is not built. `Acceptance: browser`.
  - If first-load time is measured to matter: the print-name table loads with the print-language dictionary and the names are passed into the core function as an argument, which also removes the core-to-table import.
  - Explicitly excluded, with the reason: the seller catalogue's parse. It is one `JSON.parse` of the 2 705 567-byte file per session (src/core/sellers/index.ts:29; the promise is kept, src/core/sellers/index.ts:24), asked for only when a line links a seller product (src/ui/useEstimate.ts:70). Moving it off the main thread would need a new worker and a copy of the parsed data between threads, whose cost is as unknown as the parse's. MU-24 times the parse; if the user finds it too slow, that is a new unit with its own decision, not a commit of this one.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No item without a number from MU-24, and none that MU-24's rule does not make eligible.
  - No structural change to derived state (AD-09: do nothing; RC-14: do nothing for `src/store/useView.ts`'s shape).
  - No change to nesting results, to the model or to any document.
  - No memoisation layer, cache library or new dependency; no cache inside `buildModel`.
  - No change to the seller catalogue's loading (see the exclusion above).
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - `tests/store-model-invariant.test.ts` (MU-33) passes unchanged; fixing notes are identical with and without the model reuse (RC-14's test).
  - `tests/nesting-golden.test.ts` is identical; a hook test shows two mounted consumers of the same view start one worker job.
  - If the deferral is built: a test that the estimate's final lines and totals are identical to today's once the deferred value has settled.
  - If a viewer item is built: `tests/viewer-resources.test.ts` passes, the matching `tools/viewer-profile/find-it.mjs` run is attached, and for the wall drag `tests/project-undo.test.ts` shows one undo step per drag, as today.
  - `tests/warning-print-names.test.tsx` passes; the names are identical when passed in.
  - MU-24's tests are re-run and the record gets an 'after' column: the gain is stated as measured, with the same command, run count and machine or device class.
  - `FUZZ_N=30000 pnpm exec vitest run tests/fuzz.test.ts` exits 0 if any store or core path that builds a model changed.
- **Required tests.**
  - Before: MU-24's counting and timing tests; `tests/store-model-invariant.test.ts` (MU-33); the fixing-notes comparison.
  - Existing, must stay green: `tests/owned-view.test.tsx`, `tests/project-edit-time.test.ts`, `tests/nesting-golden.test.ts`, `tests/warning-print-names.test.tsx`, `tests/bundle-boundary.test.ts`, `tests/viewer-resources.test.ts`, `tests/project-undo.test.ts`.
- **Expected architectural improvement.** Theoretical until MU-24 has run: no gain is promised here. The numbers to compare are MU-24's own: model builds per edit, flow medians and 90th percentiles, worker jobs per settled edit, geometries made per commit, the time of a wall-drag step, and the first-load transfer. If the print-name item is built, the static import from `src/core/catalog/printName.ts` to the language table goes (1 core-to-table edge to 0, `node tools/architecture-audit/run.mjs`).
- **Rollback.** Revert the pull request or a single commit: the items are independent of each other. No stored value is involved.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

## Phase 8: Legacy removal

Only what the bloat audit can make removable. `removable` is 'yes' for none of the 43 candidates on current evidence (code-bloat-audit.md, Summary), so each unit names the proof step it needs first.

### MU-26: One New-piece wizard

Phase `legacy-removal` · size M · parallel group P6 · gated: D3 · findings AUD-025, AUD-021, AUD-007 · candidates RC-27 · decisions AD-17, AD-05

- **Scope.** RC-27 and the wizard half of AD-05: the wizard variant the user does not keep is deleted with its flag, its texts and their translations; the offered boards become an argument of the engine.
- **Affected files.** `src/ui/Wizard.tsx`, `src/ui/WizardForm.tsx`, `src/ui/wizardParts.tsx`, `src/store/useNewWizard.ts`, `src/ui/shell/MoreMenu.tsx`, `src/core/wizard/steps.ts`, `src/core/wizard/engine.ts`, `packages/i18n/src/ru/wizard.ts`, `tests/find-it/setup.tsx`, `tests/find-it/wizard-rework.test.tsx`, `tests/find-it/wizard.test.tsx`
- **Preconditions.** user decision: D3, which wizard stays (the step-by-step wizard or the one form). MU-05 merged. Proof step before any deletion (code-bloat-audit.md BLOAT-010 and BLOAT-014, removable: unverified): the kept variant's find-it tests pass at the app default, and the deleted variant's files are removed in a scratch commit that passes `pnpm typecheck`, `pnpm lint` and `tests/dead-code.test.ts`.
- **Dependencies.** MU-05.
- **Proposed changes.**
  - The non-kept body (`src/ui/Wizard.tsx`, 389 lines, or `src/ui/WizardForm.tsx`, 421 lines, measured), the flag module `src/store/useNewWizard.ts` and the More-menu switch are deleted; every deleted text deletes its Russian entry (translation rule).
  - The find-it tests of the deleted side are deleted or ported; the wizard opt-in of MU-05 goes.
  - AD-05: the offered boards are passed to the engine as an argument instead of being set during render (src/core/wizard/steps.ts:145, set from src/ui/wizardParts.tsx:705). Test first: the engine's `check` and the built design for the same answers under two board lists.
  - The browser scripts under `tools/` that set the deleted flag are updated or listed as blockers in the same pull request (the rule on stale scripts).
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No redesign of the kept wizard.
  - No change to the wizard engine's questions or to a built design.
  - A device that stored the deleted side's flag value simply gets the kept wizard; nothing saved is deleted or rewritten (the flag is a `localStorage` preference, not a design).
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - Find-it at the default, 390 and 1280 px: the kept wizard is opened from the New dialog and its steps are found by their visible text; the deleted variant's switch is no longer found in More.
  - `git grep -n "fb:newWizard" -- src tests` prints nothing.
  - No key of the deleted variant remains in `packages/i18n/src/ru/wizard.ts` (`pnpm typecheck` fails on a missing entry; leftovers are found by a grep of the deleted texts, stated in the pull request).
  - `tests/wizard.test.ts` and `tests/wizard-findings.test.ts` pass; the two-board-list engine test passes before and after the argument change.
- **Required tests.**
  - Before: the kept variant's find-it test at the default (MU-05); the two-board-list engine test.
  - Existing, must stay green: `tests/wizard.test.ts`, `tests/wizard-findings.test.ts`, `tests/i18n-wizard.test.ts`, `tests/dead-code.test.ts`, the kept one of `tests/find-it/wizard.test.tsx` and `tests/find-it/wizard-rework.test.tsx`.
- **Expected architectural improvement.** Reduces. Wizard implementations fall from 2 to 1 and device flags from 3 to 2; 389 or 421 lines leave `src/ui` with the flag module (measured sizes; which one depends on D3); core module variables written by the UI fall by the wizard's. A smaller bundle is theoretical until `pnpm build` is compared before and after.
- **Rollback.** Revert the pull request: the deleted variant, its flag and its texts return. Independently revertible. A user who preferred the deleted side loses it until then (AD-17).
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-27: One catalog layout

Phase `legacy-removal` · size M · parallel group P2 · gated: D4 · findings AUD-025, AUD-021 · candidates RC-07 · decisions AD-17

- **Scope.** The catalog side of AUD-025 (BLOAT-011): the catalog layout the user does not keep is deleted with its flag, its texts and their translations.
- **Affected files.** `src/store/useCatalogFinder.ts`, `src/ui/Catalog.tsx`, `src/ui/CatalogPage.tsx`, `src/ui/ProductPicker.tsx`, `packages/i18n/src/ru/catalog.ts`, `tests/find-it/setup.tsx`
- **Preconditions.** user decision: D4, which catalog layout stays (the finder or the grouped page). MU-05 merged. Proof step first (BLOAT-011, removable: unverified; how much is grouped-only was not measured): the building session lists what only the deleted side uses, deletes it in a scratch commit and shows `pnpm typecheck`, `pnpm lint` and `tests/dead-code.test.ts` green.
- **Dependencies.** MU-05.
- **Proposed changes.**
  - The non-kept layout, `src/store/useCatalogFinder.ts` and the switch are deleted; deleted texts delete their Russian entries.
  - Find-it tests of the deleted layout are deleted or ported; the catalog opt-in of MU-05 goes.
  - Browser scripts under `tools/` that set the flag are updated or listed as blockers.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No change to the catalog data, the feed or the brand loader (BLOAT-003, the user's decision).
  - No split of `src/ui/CatalogPage.tsx` (MU-23).
  - Nothing saved is deleted: saved catalog entries and designs are untouched.
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - Find-it at the default, 390 and 1280 px: the kept layout is reached from the bare app and a product is found by its visible name; the deleted layout's switch is not found.
  - `git grep -n "fb:catalogFinder" -- src tests` prints nothing.
  - `tests/find-it/catalog-pagination.test.tsx` passes or is ported with the same assertions on the kept side.
- **Required tests.**
  - Before: the kept layout's find-it tests at the default (MU-05).
  - Existing, must stay green: `tests/catalog.test.ts`, `tests/catalog-finder.test.ts`, `tests/catalog-flows.test.ts`, `tests/dead-code.test.ts`, the kept ones of `tests/find-it/catalog.test.tsx` and `tests/find-it/catalog-grid.test.tsx`.
- **Expected architectural improvement.** Reduces. Catalog layouts fall from 2 to 1 and device flags by one. Lines removed are not promised: BLOAT-011 carries 56 lines as the confirmed part and says the grouped-only share was not measured; the pull request reports `git diff --shortstat`.
- **Rollback.** Revert the pull request. Not independently revertible once MU-23 has merged (revert MU-23 first).
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-28: One phone editor presentation

Phase `legacy-removal` · size L · parallel group P4 · gated: D5, D9 · findings AUD-025, AUD-021 · candidates RC-03 · decisions AD-17

- **Scope.** The phone side of AUD-025 (BLOAT-012): the phone presentation the user does not keep (the Compose sheet or the canvas editor) is deleted with its flag, its texts and their translations.
- **Affected files.** `src/store/useCanvasEditor.ts`, `src/ui/CanvasEditor.tsx`, `src/ui/shell/EditorWork.tsx`, `src/ui/Elevation.tsx`, `src/ui/shell/MoreMenu.tsx`, `packages/i18n/src/ru/editors.ts`, `tests/find-it/setup.tsx`
  - Edits files created earlier in this plan: `tests/editor-sheet-triggers.test.tsx`.
- **Preconditions.** user decision: D5, which phone presentation stays, and D9, a browser run at 390 px (BLOAT-012, removable: unverified, 'needs a browser at 390 px and the user's decision'). MU-05 and MU-06 merged. If the user refuses browser runs (D9), MU-06 records nothing and the browser acceptance of this unit cannot be met: the unit is then not built and both presentations stay, as does MU-22, which waits for it. Proof step first: the kept side's find-it tests pass at the default; the deleted side removed in a scratch commit passes `pnpm typecheck`, `pnpm lint` and `tests/dead-code.test.ts`; the editor browser scripts pass on that scratch build.
- **Dependencies.** MU-05, MU-06.
- **Proposed changes.**
  - The non-kept presentation, `src/store/useCanvasEditor.ts` and the More-menu switch are deleted; deleted texts delete their Russian entries. The Russian file listed is the likely one; the building session names the files the deleted texts live in.
  - Find-it tests written for the deleted side are ported to the kept side with the same visible-text assertions, or deleted with the feature they tested; the phone opt-in of MU-05 goes. This is the largest port: most find-it tests ran on the phone sheet at the baseline (tests/find-it/setup.tsx:97).
  - Browser scripts under `tools/` that set the flag (the grep at the baseline lists more than twenty) are updated or listed as blockers.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No redesign of the kept presentation; no CSS clean-up beyond rules that only the deleted side used, and those only with the browser comparison.
  - No controller hook yet (MU-22).
  - Desktop layout is untouched.
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - Find-it at 390 px, default flags: every editor feature the ported tests name is found by role and visible text on the kept presentation; at 1280 px the tests pass unchanged.
  - `git grep -n "fb:canvasEditor" -- src tests` prints nothing.
  - `- Acceptance: browser`: `pnpm regress canvas-editor editor-nav editor-modes tool-row touch-targets` compared with the record of MU-06 for the kept side: the sheet record (default harness mode) if the Compose sheet stays, the canvas record (`CANVAS_DEFAULT=1`) if the canvas editor stays. The PASS list is no shorter than that record, and no horizontal page scroll at 390 px.
  - If the canvas editor stays, its record is expected to be largely red (MU-06), so 'no shorter' is a weak bar on its own; the pull request then also lists, script by script, every script that passed in the sheet record: ported to the canvas editor and passing, or deleted with the feature it tested.
  - `tests/editor-sheet-triggers.test.tsx` (MU-04) passes for the kept side; its rows for the deleted side are removed in this pull request and the diff shows only that.
- **Required tests.**
  - Before: MU-04's trigger table for both sides; MU-05's `tests/find-it/canvas-editor.test.tsx`; MU-06's two records, the kept side's as the list to match and the other as the list of scripts to port or delete.
  - Existing, must stay green: `tests/canvas-editor.test.ts`, `tests/app-render-count.test.tsx`, `tests/dead-code.test.ts`, the find-it project after the port.
- **Expected architectural improvement.** Reduces. Phone editor presentations fall from 2 to 1 and device flags by one; the branches of `EditorWork` (cyclomatic 86, measured) that choose a presentation go. Lines removed are not promised: BLOAT-012 carries no number.
- **Rollback.** Revert the pull request. Not independently revertible once MU-22 has merged (revert MU-22 first). The test port is large, so a late revert conflicts with find-it tests written since.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-29: Test-only and unused code leaves production source; the guard sees it

Phase `legacy-removal` · size S · parallel group P6 · not gated · findings AUD-030 · candidates RC-08 · decisions none

- **Scope.** AUD-030 with the proof each bloat row asks for: the fake backend moves beside the tests, the catalog document generator beside the test that uses it, one unused re-export is deleted, and the dead-code guard learns the two kinds it cannot see.
- **Affected files.** `src/online/fake.ts`, `src/core/catalog/markdown.ts`, `src/core/defLists.ts`, `tests/dead-code.test.ts`, `tests/catalog.test.ts`, `tests/sync.test.ts`, `tests/assistant.test.ts`, `tests/account-ui.test.tsx`, `tests/audit-account.test.tsx`, `tests/find-it/accounts.test.tsx`, `tests/find-it/assistant.test.tsx`, `tests/find-it/audit-account.test.tsx`, `tests/find-it/share-retry.test.tsx`
  - Proposed new files: `tests/helpers/fakeBackend.ts`, `tests/helpers/catalogMarkdown.ts`.
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). MU-07 merged (it gives `hasErrors` its production callers, so the guard extension does not flag it). Proof step per item (code-bloat-audit.md BLOAT-001, BLOAT-002, BLOAT-004: removable unverified, 'the move was not tried'): each move or deletion is tried alone and kept only if `pnpm typecheck`, `pnpm build` and the guard pass.
- **Dependencies.** MU-07.
- **Proposed changes.**
  - One commit per item: `src/online/fake.ts` (214 lines, BLOAT-001) moves to a (proposed) test helper and the eight importing tests follow; `catalogMarkdown` (60 lines, BLOAT-002) moves beside `tests/catalog.test.ts`, its one user; the unused re-export of BLOAT-004 is deleted.
  - `tests/dead-code.test.ts`, two small steps with one planted case each in its self-test: importers under `tests/` do not count as users for files outside an allow-list; `export { } from` re-exports are followed.
  - If `src/online/client.ts` or the build refers to the fake backend at run time, the move stops and the item is reported as not removable, with the reference.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No deletion on the static report alone (requirement 10): an item that fails its proof stays.
  - BLOAT-005, BLOAT-006, BLOAT-008, BLOAT-009 and BLOAT-025 (exports used only by tests or by their own file) are not removed: `removable` is 'no' or 'unverified' and no finding recommends it.
  - No change to `pnpm catalog:docs` behaviour: the script still writes the same document.
  - No change to the online adapter or the network boundary.
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - `git ls-files src/online/fake.ts src/core/catalog/markdown.ts` prints nothing for each item that passed its proof.
  - `pnpm catalog:docs` produces no diff in `docs/catalog.md`.
  - The guard's self-test fails when either planted case is removed from its expected list.
  - `tests/network-boundary.test.ts` and `tests/bundle-boundary.test.ts` pass unchanged; the eight tests that import the fake backend pass from the new path.
- **Required tests.**
  - New: the two planted cases of the guard's self-test.
  - Existing, must stay green: `tests/dead-code.test.ts`, `tests/sync.test.ts`, `tests/catalog.test.ts`, `tests/network-boundary.test.ts`, `tests/bundle-boundary.test.ts`.
  - Protection without a baseline unit: The two files that move are recorded as used only by tests (BLOAT-001, BLOAT-002; not re-checked here: the proof step does, and stops the item if a production reference exists), so no production behaviour moves and nothing can be characterized first. The protection is the tests that use the moved code, which pass from the new path, and for the build the two boundary tests named in the acceptance. The guard changes are pinned by their own planted cases.
- **Expected architectural improvement.** Reduces production source, not the repository: up to 274 lines leave `src/` and arrive under `tests/` (net zero, as code-bloat-audit.md says); kinds of dead code the guard cannot see fall from 2 to 0 (guard cases 0 to 2). `node tools/architecture-audit/run.mjs` shows the production file count fall by up to 2.
- **Rollback.** Revert the pull request or a single commit: each item is independent.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

## Phase 9: Architecture enforcement

Guards and the written architecture. MU-30 can land at any time, first included; MU-32 closes the roadmap.

### MU-30: Guard cases for the layer directions that already hold

Phase `architecture-enforcement` · size S · parallel group P1 · not gated · findings AUD-009 · candidates none · decisions AD-01

- **Scope.** AD-01: the four directions that are true today and unenforced (`src/store`, `src/persist`, `src/online`, `src/shared`) become cases of the existing scan and lint rules.
- **Affected files.** `tests/core-boundary.test.ts`, `eslint.config.js`
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). Independent of every other unit and can land first: zero edges need fixing today (counted from `data/dependency-graph.json` in AD-01).
- **Dependencies.** none.
- **Proposed changes.**
  - `tests/core-boundary.test.ts`: four cases in the rule function (tests/core-boundary.test.ts:50): `src/store` imports nothing from `src/ui` or `src/viewer`; `src/persist` nothing from `src/store`, `src/ui`, `src/viewer` or `src/online`; `src/online` nothing from `src/store`, `src/ui` or `src/viewer`; `src/shared` nothing from the app. One planted import per case in the scan's self-test.
  - `eslint.config.js`: the matching `no-restricted-imports` patterns beside the existing blocks (eslint.config.js:61 to eslint.config.js:75); `src/shared` gets its first lint block (ADR-219 states the rule).
  - If the new scan finds an edge the graph missed, that rule gets a named allowance with its reason instead of being dropped (AD-01).
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No dependency tool and no packages as the boundary (AD-01 alternative C; AD-04).
  - No feature boundaries inside `src/ui` (AD-02).
  - The `setState` scan case belongs to MU-14 (it needs the actions first).
- **Acceptance criteria.**
  - Repository checks exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm docs:check`; the full suite (`pnpm test`, not only `vitest related`) is green in CI for the pull request, because the text-scanning guards are not selected by import.
  - `pnpm exec vitest run tests/core-boundary.test.ts` passes; with each planted import removed from the expected list the self-test fails (shown once in the pull request).
  - `pnpm lint` reports an error for a scratch file in `src/persist` that imports from `src/store` (shown, not committed).
- **Required tests.**
  - New: four planted imports in the scan's self-test.
  - Existing, must stay green: `tests/core-boundary.test.ts`, `tests/layering.test.ts`, `tests/network-boundary.test.ts`, `tests/bundle-boundary.test.ts`.
- **Expected architectural improvement.** Enforcement, not structure: layer directions that hold but are not enforced fall from 4 to 0; the scan's layer cases rise by 4. The edge counts themselves are already zero and stay zero (`node tools/architecture-audit/run.mjs`).
- **Rollback.** Revert the pull request (one test file and the lint configuration). Independently revertible.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-31: CI never skips the suite for a mixed pull request

Phase `architecture-enforcement` · size S · parallel group P1 · gated: D6 · findings AUD-024 · candidates none · decisions AD-16

- **Scope.** AUD-024: the test job's skip follows the pull request's changed files (docs only), not the subject of its last commit, and the text-scanning guards run in the core-only path.
- **Affected files.** `.github/workflows/ci.yml`, `scripts/test_ci_docs_only.py`
- **Preconditions.** user decision: D6, the skip is a user rule (CLAUDE.md); the user says whether to change it.
- **Dependencies.** none.
- **Proposed changes.**
  - The skip condition uses the docs-only matcher the workflow already has instead of the 'Ship ADR-' subject test.
  - The core-only path always runs the guards that scan text (`tests/dead-code.test.ts`, `tests/core-boundary.test.ts`, `tests/layering.test.ts`, `tests/network-boundary.test.ts`).
  - `scripts/test_ci_docs_only.py` gains a mixed pull request whose last commit is a ship commit.
  - The rule text in CLAUDE.md that describes the skip is updated only on the user's word, citing AUD-024 as its incident (the repo's rule on rule changes).
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - No browser job in CI (ADR-015).
  - No change to which checks are required for merging.
  - No change to the deploy workflow.
- **Acceptance criteria.**
  - `pnpm docs:check` exits 0 (it runs the script tests, among them the new mixed case).
  - On the pull request itself, which changes a workflow and a script: the `CI` run executes the test job (run id cited).
- **Required tests.**
  - New: the mixed case in `scripts/test_ci_docs_only.py`.
  - Existing: the script's other cases.
- **Expected architectural improvement.** Enforcement: ways a pull request with source changes can merge without the suite fall from 2 (last-subject skip, import-based selection that misses text scans) to 0, shown by the script test. CI time for mixed ship pull requests rises; not measured.
- **Rollback.** Revert the pull request. Independently revertible.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

### MU-32: The written architecture matches the code

Phase `architecture-enforcement` · size S · parallel group P5 · not gated · findings AUD-026, AUD-016, AUD-033, AUD-011 · candidates none · decisions AD-19, AD-14

- **Scope.** AD-19, closing the roadmap: `docs/architecture.md` is corrected from the audit's architecture-current.md and from what the earlier units changed; CLAUDE.md's layout lines and viewer exception list on the user's word.
- **Affected files.** `docs/architecture.md`, `CLAUDE.md`
- **Preconditions.** The user picks this unit (ADR-016: no refactor or polish unless the user asks). The units it describes have merged (MU-09, MU-12, MU-14, MU-15, MU-30); units that are still gated are described as they stand that day. The CLAUDE.md part only: user decision: D7.
- **Dependencies.** MU-09, MU-12, MU-14, MU-15, MU-30.
- **Proposed changes.**
  - `docs/architecture.md`: the layer diagram and enforcement table of architecture-target.md section 8, the state ownership table of its section 6, the named contracts of its section 5, `src/store` described as the application layer, the one-way sentence corrected to the cycle groups that remain, the Dexie version and page count corrected, line-number citations replaced by symbol names.
  - The runtime channels that stay, written down as named contracts (AUD-011): the `fb:lens` event, the `#sheet-slot` lookup, label-based focus, the Escape handling order.
  - The viewer's true exception list (AUD-016) and the known exception of AUD-033 (a core file importing a language table), unless MU-25 removed it.
  - CLAUDE.md, on the user's word only: the layout lines for `src/store` and `src/persist`, the two origins files, the viewer exception list; the change cites this audit as its incident.
  - One row in `docs/backlog.md` (id from `pnpm next-id`).
- **Explicit non-goals.**
  - Implemented ADRs are not edited (ADR-014's stale line stays).
  - No generated architecture document and no wiring of the audit's scripts into `pnpm docs:check` (AD-19 alternative C).
  - No code change: the viewer's inline edits stay as they are (AD-14: do nothing in code).
- **Acceptance criteria.**
  - `pnpm docs:check` and `pnpm format:check` exit 0.
  - Each of the seven disagreements AD-19 lists (architecture-current.md section 14, rows 20 to 26) is either corrected or named as still true, in a table in the pull request.
  - Every path the document names exists (`git ls-files` for each; the audit's citation checker can be run by hand on the file).
- **Required tests.**
  - None added: documentation. `pnpm docs:check` validates ids and links, not facts (AD-19).
- **Expected architectural improvement.** Documentation: known disagreements between `docs/architecture.md` and the code fall from at least 7 (AD-19) to 0 listed. No code metric changes.
- **Rollback.** Revert the pull request; documentation only. Independently revertible.
- **ADR.** none needed (no change to `src/core/types.ts`, the design document, the Dexie schema or the network boundary).

## Dependencies

In words (the `dependsOn` arrays of the JSON are the same statements):

- **The store and saving track is the critical path.** MU-01 (tests) comes before MU-12 (the identical move of
  autosave) and before MU-10 (the workflow functions, whose second commit changes how often a piece is written).
  MU-12 comes before MU-14 (write contract) and MU-15 (selection context), because it replaces a direct
  store write with an action and both change the surface that MU-01 pins. MU-14 and MU-15 also wait for MU-33 (the
  stored-model invariant and the undo property test), because they change the commit, load and undo paths. MU-14
  and MU-15 share store files, so one
  follows the other, in either order. MU-16 (action families) needs both, so the surface is still while code moves.
  The two behaviour changes of saving, MU-13 and MU-17, hang off MU-12 and wait for the user.
- **The core track is independent of the store track.** MU-02 (goldens) comes before MU-09, MU-18 and MU-19. MU-09
  needs the model golden because files of the model move (review pass 5); inside it RC-23 must precede RC-22 (under the guard's rule RC-22 alone leaves groups of 12 and
  3), and the id leaf (AUD-035) is an unrelated third commit. MU-18 and MU-09 both edit `src/core/design.ts`, so they are not
  open at the same time.
- **The editor track starts with MU-04 and MU-08.** AD-11 places the error boundary (MU-08) before the editor file
  moves. MU-07 (the UI cleanup) needs MU-04 for its third commit, which edits editor files. MU-20 and MU-21 need
  only MU-04 and MU-08 and are independent of each other and of
  the store track. MU-22 and MU-23 come after the user's decision on their flag and after the removal unit for that
  flag (MU-28, MU-27).
- **The removal track starts with MU-05,** which makes the find-it helper test the default UI and turns each old
  side into an explicit opt-in. MU-26, MU-27 and MU-28 each need MU-05 and their decision; MU-28 also needs the
  browser record MU-06 (two records, one per side; it compares with the kept side's). All three edit `tests/find-it/setup.tsx`, so they land one after another; the audit
  recommends the order wizard, catalog, phone editor (smallest first, AUD-025).
- **Independent of everything before them:** MU-03, MU-06, MU-08, MU-11, MU-24, MU-30, MU-31, MU-33. Of these MU-08
  and MU-11 edit production code with no baseline unit before them; each writes its own pin first (see the table
  below). MU-29 needs MU-07 (which gives `hasErrors` its production callers). MU-25 needs MU-24 and MU-33.
- **MU-32 closes the roadmap:** it describes what MU-09, MU-12, MU-14, MU-15 and MU-30 changed.

The diagram [diagrams/target/migration-dependencies.mmd](diagrams/target/migration-dependencies.mmd) was drawn by
batch S3-B from AD and RC ids. This roadmap follows it; the differences are:

| Diagram | This roadmap | Why |
| ------- | ------------ | --- |
| `TESTS`, `SURF` and `GOLDV` are three nodes | MU-01 holds the save cases and the surface list; MU-33 the invariant and undo tests; MU-02 the goldens; MU-04 the editor tests | grouped by area so that three sessions can write them at once |
| `RC10 --> AD07B` (one node for both behaviour changes) | MU-12, then MU-13 (failed reopen, D1) and MU-17 (`pagehide`, D2) as two units | two separate decisions; the order is the diagram's |
| `USERFLAGS --> RC03` and `USERFLAGS --> RC07` directly; a removal node only for the wizard (`RC27`) | the removal units MU-28 and MU-27 sit between the decision and MU-22, MU-23 | ordering constraint 2: the removal deletes part of what the split would move; AUD-025 names all three flags |
| `RC27 --> AD05` | the wizard half of AD-05 is inside MU-26; the catalog safety flag half is in MU-11, not gated | the two halves touch different files and only the wizard half waits for D3 |
| `INDEP` holds the AD-13 refusal value | AD-13 is inside MU-14, after MU-12 | file grouping, not a logical dependency: it edits the same store file and the same notice writes |
| `INDEP` holds RC-15 step 1; `RC23 --> RC22` | all three are commits of MU-09, in the order RC-23, RC-22, id leaf | one pull request for the import-only core steps; the id leaf stays independent as a commit and is not counted as a cycle change |
| `GOLDV --> RC15B --> RC16` | one unit, MU-18, with RC-15 step 2 as its first commit | same order, one delivery |
| `INDEP -.-> RC10` (RC-09 first is convenient) | no dependency between MU-10 and MU-12 | they share no file; either order |
| not drawn | the edges MU-02 to MU-09, MU-01 to MU-10 and MU-04 to MU-07 | added in review pass 5 (protection before a move); the diagram was not redrawn |
| not drawn | MU-03, MU-05, MU-06, MU-08, MU-11 (panel id), MU-24, MU-25, MU-27, MU-28, MU-29, MU-31 | the diagram draws AD and RC ids; these units come from findings with no candidate or decision, or from the bloat audit |

### Critical path

Longest chain of units with no user decision on it: MU-01 → MU-12 → MU-14 → MU-16 (4 pull requests in sequence). MU-14 and MU-15 share store files, so in practice the chain is one longer: MU-01, MU-12, MU-14 and MU-15 (in either order), then MU-16. MU-32 can follow the later of MU-14 and MU-15. MU-33 is not on the chain by length (MU-33, MU-14, MU-16 is three), but MU-14 and MU-15 wait for it and it is the largest of the store tests (size L, a judgement), so it is opened beside MU-01, not after MU-12.

No chain that includes a gated unit is longer, so no user decision lengthens the plan; a decision only decides whether its own branch is built.

### Protection of the units that edit production code

Computed by the generator of this file from the JSON (review pass 5, major 4). A unit is listed when `files`, `newFiles` or `editsProposed` names a path under `src/`, `packages/` or `supabase/`. 'Baseline units before it' are the baseline-protection units in the closure of its `dependsOn`; 'own pin' is the unit's `ownProtection` text, printed in full under its required tests. The generator reports a problem when both are empty; none is. Whether a named test really catches a mistake in the move is not shown by this table: no test here exists yet.

| Unit | Baseline units before it | Own pin, written first inside the unit |
| ---- | ------------------------ | -------------------------------------- |
| MU-07 | MU-04 | no |
| MU-08 | none | yes (see its required tests) |
| MU-09 | MU-02 | no |
| MU-10 | MU-01 | no |
| MU-11 | none | yes (see its required tests) |
| MU-12 | MU-01 | no |
| MU-13 | MU-01 | no |
| MU-14 | MU-01, MU-33 | no |
| MU-15 | MU-01, MU-33 | no |
| MU-16 | MU-01, MU-33 | no |
| MU-17 | MU-01 | no |
| MU-18 | MU-02 | no |
| MU-19 | MU-02 | no |
| MU-20 | MU-04 | no |
| MU-21 | MU-04 | no |
| MU-22 | MU-04, MU-05, MU-06 | no |
| MU-23 | MU-05 | no |
| MU-25 | MU-33 | no |
| MU-26 | MU-05 | no |
| MU-27 | MU-05 | no |
| MU-28 | MU-05, MU-06 | no |
| MU-29 | MU-04 | yes (see its required tests) |

By the same script: no unit that is not gated depends on a gated unit (the check that would report it is in the generator and printed no problem).

## Parallel pickup

Two units can be open at the same time when neither depends on the other and they touch no common file. The groups
below were computed, not judged: each unit gets the first group after all of its dependencies in which no other
member shares a path in `files`, `newFiles` or `editsProposed`. Units are placed in this order: ungated before
gated (so a decision that never comes blocks nothing), then the unit that most other units wait for (which
also places every unit after its dependencies), then fewest dependencies first. Run from this directory:

```sh
python3 -I - <<'EOF'
import json
U = {u["id"]: u for u in json.load(open("data/migration-plan.json"))}
T = {i: set(u["files"]) | set(u["newFiles"]) | set(u["editsProposed"]) for i, u in U.items()}
level, group, members = {}, {}, {}
while len(level) < len(U):
    ready = [i for i in U if i not in level and all(d in level for d in U[i]["dependsOn"])]
    assert ready, "dependency cycle"
    for i in ready:
        level[i] = 1 + max([level[d] for d in U[i]["dependsOn"]], default=0)
after = {i: 0 for i in U}
for i in U:
    seen, todo = set(), list(U[i]["dependsOn"])
    while todo:
        d = todo.pop()
        if d not in seen:
            seen.add(d)
            todo += U[d]["dependsOn"]
    for d in seen:
        after[d] += 1
for i in sorted(U, key=lambda i: (U[i]["gated"], -after[i], level[i], i)):
    g = max([group[d] for d in U[i]["dependsOn"]], default=0) + 1
    while any(T[i] & T[j] for j in members.get(g, [])):
        g += 1
    group[i] = g
    members.setdefault(g, []).append(i)
    assert U[i]["parallelGroup"] == "P%d" % g, i
for g in sorted(members):
    print("P%d:" % g, " ".join(m + ("*" if U[m]["gated"] else "") for m in sorted(members[g])))
EOF
```

It prints (a star marks a unit gated on a user decision):

```text
P1: MU-01 MU-02 MU-03 MU-04 MU-05 MU-06* MU-08 MU-11 MU-24 MU-30 MU-31* MU-33
P2: MU-09 MU-10 MU-12 MU-19* MU-20 MU-21 MU-27*
P3: MU-13* MU-14 MU-18* MU-23*
P4: MU-15 MU-17* MU-28*
P5: MU-07 MU-32
P6: MU-16 MU-22* MU-26* MU-29
P7: MU-25*
```

| Group | Units that can be open together | Notes |
| ----- | ------------------------------- | ----- |
| P1 | MU-01, MU-02, MU-03, MU-04, MU-05, MU-06, MU-08, MU-11, MU-24, MU-30, MU-31, MU-33 | no decision needed: MU-01, MU-04, MU-05, MU-33, MU-02, MU-08, MU-24, MU-30, MU-03, MU-11; when their decision is in: MU-06 (D9), MU-31 (D6) |
| P2 | MU-09, MU-10, MU-12, MU-19, MU-20, MU-21, MU-27 | no decision needed: MU-12, MU-09, MU-10, MU-20, MU-21; when their decision is in: MU-27 (D4), MU-19 (D10) |
| P3 | MU-13, MU-14, MU-18, MU-23 | no decision needed: MU-14; when their decision is in: MU-18 (D10), MU-13 (D1), MU-23 (D4) |
| P4 | MU-15, MU-17, MU-28 | no decision needed: MU-15; when their decision is in: MU-28 (D5, D9), MU-17 (D2) |
| P5 | MU-07, MU-32 | no decision needed: MU-07, MU-32 |
| P6 | MU-16, MU-22, MU-26, MU-29 | no decision needed: MU-29, MU-16; when their decision is in: MU-26 (D3), MU-22 (D5) |
| P7 | MU-25 | when their decision is in: MU-25 (D11, D9) |

The three removal units (MU-26, MU-27, MU-28) all edit `tests/find-it/setup.tsx`, so they fall into three different
groups; the computed placement follows who is waited for, while the recommended order among them is by size: wizard,
catalog, phone editor (AUD-025). MU-07 (the UI cleanup) shares a line or two with MU-08, MU-12, MU-14 and MU-15, which other units wait for, so the
computation places it after them; it can equally go earlier, as soon as MU-04 has merged and before MU-08, and
then MU-08 moves one group later.
A group is the earliest point a unit can start, not a deadline: a unit may land later than its group, and then
only has to avoid the files of whatever is open at that time. The check uses the listed paths only. Three known
blind spots: MU-05 edits whichever find-it tests fail at the default (unknown until run), so new find-it tests in
other units should not be written against the old sides while it is open; a unit that adds visible text edits a
Russian table, and the table named is the likely one; and every unit adds a backlog row, which conflicts only
textually.

## User decisions needed

| Id | Decision | Units it unblocks | Until then |
| -- | -------- | ----------------- | ---------- |
| D0 | Which units to build at all, and when (every unit is a proposal: ADR-016). | all | nothing is built; the audit package stands as a description |
| D1 | After a failed start-up reopen: change the behaviour or leave it; if changed, what the app says. | MU-13 | the behaviour stays as pinned by the failed-reopen case of MU-01 |
| D2 | Whether pending saves are flushed when the page is hidden. | MU-17 | saving stays debounced; the last 400 ms of edits can be unsaved when the page is hidden (theoretical) |
| D3 | Which New-piece wizard stays: the step-by-step wizard or the one form. | MU-26 | both wizards stay; MU-05 keeps both tested |
| D4 | Which catalog layout stays: the finder or the grouped page. | MU-23, MU-27 | both layouts stay; MU-23 waits |
| D5 | Which phone editor presentation stays: the canvas editor or the Compose sheet. | MU-22, MU-28 | both presentations stay; MU-22 waits |
| D6 | Whether CI's test skip rule changes (it is a user rule). | MU-31 | the skip stays as it is |
| D7 | Whether CLAUDE.md's layout lines and viewer exception list are edited. | none; part of MU-32 | MU-32 corrects `docs/architecture.md` only |
| D8 | Which of the four tables outside the backup belong in it, and whether the backup format counts as a document shape (an ADR under ADR-011 if it does). | no unit of this plan (a later request, with the ADR ruling) | MU-03 pins today's list; no unit changes the backup |
| D9 | A browser run on request (`pnpm regress`, the viewer profile, a phone-width check); toggle `browser-on-demand`. | MU-06, MU-25, MU-28; part of MU-24; optional acceptance step of MU-11, MU-17, MU-21, MU-22 | layout, CSS and 3D effects of any unit are 'unverified in a browser' and the reply says so; MU-06 records nothing, so MU-28 cannot meet its browser acceptance and is not built, and MU-22 waits with it |
| D10 | Build the 'on trigger' core units now, or wait for the feature that next changes that code. | MU-18, MU-19 | the goldens of MU-02 exist and the code stays as it is (AD-18's choice A) |
| D11 | After reading the measurement record: which optimisations, if any, are worth building. | MU-25 | nothing is optimised |

D3, D4 and D5 are product decisions the repository holds no evidence for (there is no telemetry, by rule); AD-17
recommends asking them in the order wizard, catalog, phone editor.

## Findings and the units that address them

| Finding | Severity | Units | Note |
| ------- | -------- | ----- | ---- |
| AUD-001 | medium | MU-01, MU-13 | MU-01 pins today's behaviour; MU-12 moves it unchanged; MU-13 changes it (AD-07 step 3), on D1, after the move |
| AUD-002 | high | MU-01, MU-12, MU-17 | MU-17 (the flush) only on D2 |
| AUD-003 | medium | MU-01, MU-33, MU-12, MU-14, MU-15, MU-16 | MU-01 is the surface list; MU-33 the undo property test; MU-14 the contract; MU-16 redistributes |
| AUD-004 | medium | MU-33, MU-24, MU-25 | structure: do nothing (AD-09, RC-14); MU-33 adds the invariant test; MU-25 only if MU-24 measures a cost |
| AUD-005 | medium | MU-01, MU-24, MU-25 | structure: do nothing (RC-12); MU-01 adds the pass-order golden |
| AUD-006 | low | MU-24, MU-25 | measurement first (MU-24); a change only on D11 |
| AUD-007 | medium | MU-11, MU-26 | catalog safety flag in MU-11; wizard boards in MU-26 (D3) |
| AUD-008 | medium | MU-09 | RC-23 then RC-22 in MU-09 (RC-22 depends on RC-23 under the guard's rule); RC-20 and RC-21 stay (do nothing) |
| AUD-009 | medium | MU-30 |  |
| AUD-010 | low | MU-07, MU-21 | the two accidental edges go (MU-07, MU-21); feature boundaries in `src/ui`: no unit (AD-02 keeps the flat layout) |
| AUD-011 | medium | MU-04, MU-32 | the channels stay: contract tests in MU-04, the written contracts in MU-32; only the render-time module flag is replaced, inside MU-22 |
| AUD-012 | medium | MU-14 |  |
| AUD-013 | low | MU-11 |  |
| AUD-014 | medium | MU-07 | six gate sites (five block, one warns) in MU-07; the counters are out of scope |
| AUD-015 | medium | MU-10 | twelve sites (nine project, three piece) in the first commit of MU-10 |
| AUD-016 | low | MU-32 | code: no unit (AD-14 do nothing; RC-24, RC-25, RC-26 do nothing); the true exception list is written down in MU-32 |
| AUD-017 | medium | MU-03 | MU-03 pins the list and forces the decision for the next table; changing what the backup holds: no unit (D8 and an ADR ruling) |
| AUD-018 | medium | MU-08 | MU-08, part of AD-11: the page area and the editor, plus the start-up catch; before the editor file moves |
| AUD-019 | low | MU-08 | the two named places in MU-08; the other catch-alls: no unit (left until touched, as the finding says) |
| AUD-020 | high | MU-01, MU-04, MU-05, MU-33, MU-20, MU-21, MU-22 | `src/viewer/ViewerScene.tsx` stays without a vitest pin (no WebGL in jsdom; a test renderer would be a new dependency): limitation |
| AUD-021 | medium | MU-05, MU-06, MU-26, MU-27, MU-28 | MU-05 needs no decision; the opt-ins go with MU-26, MU-27, MU-28; MU-06 records, on request (D9), what jsdom cannot see, once per phone editor side |
| AUD-023 | medium | MU-02, MU-19 |  |
| AUD-024 | medium | MU-31 |  |
| AUD-025 | medium | MU-05, MU-22, MU-23, MU-26, MU-27, MU-28 | complete only when D3, D4 and D5 are answered |
| AUD-026 | low | MU-32 |  |
| AUD-027 | medium | MU-04, MU-20, MU-21, MU-22, MU-23 | MU-20 and MU-21 ungated; MU-22 and MU-23 after D5 and D4 |
| AUD-028 | medium | MU-02, MU-18, MU-19 | MU-02 goldens; MU-18 and MU-19 on trigger (D10); RC-18 (`src/core/room.ts`): no unit, AD-18 chose do nothing |
| AUD-029 | low | MU-15 |  |
| AUD-030 | low | MU-07, MU-29 | MU-07 gives `hasErrors` its callers; MU-29 moves and guards |
| AUD-031 | medium | MU-03 | MU-03, under AD-16; a new Dexie version also edits the 14 hard-coded version assertions in 11 test files |
| AUD-032 | low | MU-07 | named rules in MU-07; the duplicated CSS block: no unit until a browser comparison exists (BLOAT-017) |
| AUD-033 | low | MU-24, MU-25, MU-32 | measured in MU-24; changed in MU-25 only if it matters; otherwise recorded as a known exception in MU-32 |
| AUD-034 | low | MU-10 | the second commit of MU-10, inside `saveAndLoadDesign` |
| AUD-035 | low | MU-09 | the id-leaf commit of MU-09; a fan-in change, independent of the cycle commits |

Findings with no unit at all: none. Every finding has at least one unit; the parts of findings that get no unit are named in the notes above and again under 'Not planned'. Severities are read from `data/findings.json` after the corrections of review pass 3 (34 findings, two high). `AUD-022` (browser scripts that no CI job runs) was retired in that pass and is in no unit: it recorded a consequence of ADR-015, not a defect; its facts are under 'Retired ids' of findings-register.md, and the one recorded `pnpm regress` run it asked for is MU-06.

## Candidates and the units that carry them

| Candidate | Verdict | Units | Note |
| --------- | ------- | ----- | ---- |
| RC-01 | redistributes | MU-04, MU-20 |  |
| RC-02 | redistributes | MU-04, MU-21 |  |
| RC-03 | redistributes | MU-04, MU-22, MU-28 | MU-04 tests, MU-28 removal, MU-22 the hook; channels stay, one module flag becomes an argument |
| RC-04 | do-nothing | MU-04 | do-nothing for the file; its lens test is in MU-04 |
| RC-05 | do-nothing | no unit | do-nothing: no unit |
| RC-06 | reduces | MU-07 |  |
| RC-07 | redistributes | MU-23, MU-27 | the import function in MU-23; the layout half is answered by the removal MU-27 |
| RC-08 | reduces | MU-07, MU-29 | MU-07; MU-29 relies on it |
| RC-09 | reduces | MU-10 | MU-10: twelve sites, then the piece double write (AUD-034) |
| RC-10 | reduces | MU-01, MU-12, MU-13, MU-17 | MU-01 tests, MU-12 the move, MU-13 and MU-17 the behaviour changes |
| RC-11 | redistributes | MU-01, MU-33, MU-14, MU-16 | MU-01 surface list, MU-33 invariant and undo tests, MU-14 contract, MU-16 the slices |
| RC-12 | do-nothing | MU-01 | do-nothing for the structure; its golden is in MU-01 |
| RC-13 | reduces | MU-15 |  |
| RC-14 | do-nothing | MU-33, MU-25 | do-nothing; the invariant test beside it is in MU-33 |
| RC-15 | reduces | MU-02, MU-09, MU-18 | step 1 (id leaf, AUD-035) in MU-09; step 2 in MU-18 behind MU-02's golden |
| RC-16 | redistributes | MU-02, MU-18 |  |
| RC-17 | redistributes | MU-02, MU-19 | MU-02 golden (ids normalised by order of appearance), MU-19 the drawers branch only |
| RC-18 | redistributes | no unit | verdict redistributes, but AD-18 chose do nothing for `src/core/room.ts`: no unit |
| RC-19 | do-nothing | no unit | do-nothing: no unit |
| RC-20 | do-nothing | no unit | do-nothing: no unit |
| RC-21 | do-nothing | no unit | do-nothing: no unit |
| RC-22 | reduces | MU-09 | second commit of MU-09; needs RC-23 first |
| RC-23 | reduces | MU-09 | first commit of MU-09 |
| RC-24 | do-nothing | no unit | do-nothing: no unit |
| RC-25 | do-nothing | no unit | not evaluated (body not read); recorded as do-nothing: no unit |
| RC-26 | do-nothing | no unit | do-nothing: no unit |
| RC-27 | reduces | MU-05, MU-26 |  |
| RC-28 | do-nothing | MU-03 | do-nothing for the file; the pin test beside it is in MU-03 |
| RC-29 | do-nothing | no unit | not evaluated (body not read); recorded as do-nothing: no unit |

## Not planned, and why

- **Viewer restructuring** (RC-24, RC-25, RC-26; AD-14): do nothing. CI cannot see what the scene draws, and no
  before-and-after browser run exists as a routine. MU-06 is the first step toward one; any viewer split would be a
  new request after it.
- **Named store actions for the viewer's two inline edits** (AUD-016): only when those files are next changed for a
  feature (AD-14).
- **Feature folders or feature boundaries in `src/ui`** (AD-02): do nothing; only the two accidental edges go.
- **Further workspace packages** (AD-04): do nothing now; ADR-279 asks for one ADR per package, on the user's
  request.
- **Splitting `useDesign`, hiding `setState`, saving inside `commit`** (alternatives C of AD-08, AD-10, AD-07):
  rejected by S3-B; the first would need an ADR (it changes ADR-231).
- **A persistence adapter or a rule that all storage goes through the facade** (AD-15): do nothing; it would extend
  ADR-223 and need an ADR.
- **`commitProject`'s pass list** (RC-12) and **`src/store/useView.ts`** (RC-14): do nothing; they get tests only.
- **Core value cycles (a) and (b)** (RC-20, RC-21) and **the type barrel** (RC-19): do nothing.
- **`src/core/room.ts` in three files** (RC-18): AD-18 chose do nothing.
- **Other branches of `buildCabinet`, a generator pipeline, a schema-driven validator** (AD-18): not planned; one
  branch on trigger only.
- **Drawings with gestures** (RC-05: `src/ui/Elevation.tsx`, `src/ui/RoomDrawings.tsx`) and the large
  single-purpose files of RC-29: do nothing.
- **Replacing the `fb:lens` event, the `#sheet-slot` lookup or label-based focus** (AUD-011): the target keeps
  them as named contracts; they are documented and pinned, not replaced. No event bus.
- **What a backup contains** (AUD-017): the user's decision D8, and possibly an ADR; MU-03 only pins today's list.
- **The duplicated CSS block** in `src/styles.css` (AUD-032, BLOAT-017): needs a rule-by-rule browser comparison
  at 390 and 1280 px that nobody ran; it is a one-commit change after MU-06 if the user asks.
- **Bloat rows with no finding behind them:** the catalog feed and brand loader (BLOAT-003, the user's decision);
  exports used only by tests or their own file (BLOAT-005, BLOAT-006, BLOAT-008, BLOAT-009, BLOAT-025); the four
  on/off device stores written out in full, the dialog header and the dark-theme tokens (BLOAT-015, BLOAT-016,
  BLOAT-018); the wall drag plumbing (BLOAT-020); the pass-through `libraryStore` (BLOAT-024); the `legacy()`
  catalog variants (BLOAT-029); dependencies (BLOAT-030 to BLOAT-034: two are required peer dependencies, the rest
  unverified); the `src/core/project.ts` barrel and the other pass-throughs (BLOAT-035, BLOAT-036: a choice between
  two consistent import rules, about 206 test imports would change); the capture files under
  `docs/research/ui-capture` (BLOAT-041: deleting files is the user's decision); the imported agent files
  (BLOAT-042). None is `removable: yes`, and no finding recommends acting on them now.
- **A coverage threshold, a browser suite in CI, a react-three test renderer, a dependency-graph tool, a bundle
  analyser:** each is a new dependency or conflicts with ADR-015; "not measured" stays the answer for coverage
  percent and per-module bundle contribution.
- **Changing how the existing self-rewriting goldens are written** (AUD-023, second half): MU-02 adds the new
  goldens with a separate write command; converting the old ones is left to the user.
- **Generating `docs/architecture.md` from the audit data** (AD-19 alternative C): not planned.
- **Any change to `src/core/types.ts` shapes, the design document, `SCHEMA_VERSION`, the Dexie schema or the
  network boundary.** No unit makes one. The neighbouring changes that would need an ADR are named in the units'
  non-goals: an `itemId` field on placed panels or a validator rule on id separators (ADR-011, MU-11); a refusal
  kind inside `Diagnostic` (ADR-011, MU-14); a changed validator rule (ADR-011, MU-18); a table added to the backup
  if the backup counts as a document shape (ADR-011, D8); a package (ADR-279); a split of `useDesign` (ADR-231); a
  facade rule (ADR-223); a change to the viewer's edit rule (ADR-014).

## The first three pull requests

Two findings are high after review pass 3, AUD-020 and AUD-002, and both start with tests. Recommended start:

1. **MU-01, store and saving characterization tests.** It serves both high findings (AUD-020, AUD-002), it is the
   first unit of the critical path, and it is worth having even if nothing after it is ever built (AD-07:
   alternative A is acceptable only with these tests). Its case 8 also decides the open design problem of the
   autosave move, and its failed-reopen case pins what AUD-001 describes. It is also the first place where the
   plan meets an unproven set-up (fake timers with the fake IndexedDB, or a mocked `libraryStore`): what it finds
   on the unchanged code is the first evidence about feasibility the plan gets.
2. **MU-04, editor characterization tests,** open at the same time as MU-01 (group P1, no common file, no
   production code). It completes AUD-020 for the two editor files with no importing test, holds the contract tests
   of AUD-011, and unblocks the two ungated editor moves (MU-20, MU-21).
3. **MU-12, the autosave move,** as soon as MU-01 has merged. It is the correction of the other high finding
   (AUD-002), the gate of the whole store track, and the precondition of the failed-reopen change (MU-13).

What changed from the first version of this roadmap: MU-05 (the find-it helper) was the second of the three while
AUD-021 was high. AUD-021 is medium now, so MU-05 gives its place to the move that corrects a high finding. MU-05 is
still the best unit to run beside the first three (group P1, no decision needed), because until it lands every new
find-it test is written against a UI that is not the default; MU-08 and MU-30 are the other cheap, independent
ones. AUD-001 is medium now as well; D1 is still worth asking early, so that MU-13 can follow MU-12 without waiting,
and D3 is the smallest of the three variant decisions.

What changed in review pass 5 (testing): the three pull requests are the same. MU-01 is smaller: its invariant
and undo tests are MU-33 now (size L), which is best opened beside MU-01 and MU-04 (group P1, no common file),
because MU-14 and MU-15 wait for it. MU-02 (the core goldens) is no longer optional for the core cycles unit: MU-09
depends on it, and MU-10 depends on MU-01. MU-07 (the UI cleanup) is no longer one of the cheap independent units:
it waits for MU-04.

## Not verified in this batch

- No test, build, lint, fuzz or browser script was run for this roadmap. Every statement about what a unit will
  change, and every "expected" number, is theoretical until the unit is built and measured as its improvement says.
- The cycle results of MU-09 (5, 5, 3 and then 5, 3, 3) and the import counts of `src/core/design.ts` (75, 43, 18)
  come from editor-splitability.md ("Cycle simulation", `tools/architecture-audit/closure.py`) and the findings
  register; this batch did not recompute them, and they are a simulation on the edge list.
- Which existing find-it tests fail at the default flags (the size of MU-05 and of the ports in MU-26 to MU-28) is
  unknown until the helper is switched. The grep counts in MU-05's preconditions are a scale, not a forecast.
- **Feasibility of the baseline units (MU-01 to MU-05, MU-33) is unproven.** None was written or run. Named
  doubts: fake timers together with the fake IndexedDB (MU-01; two approaches, both theoretical); the determinism
  of the model golden with random ids (MU-02; normalisation proposed, checked only by running the test twice);
  reading the declared stores of every shipped Dexie version (MU-03); the canvas editor in jsdom, which returns
  zero boxes (MU-04 and the new find-it test of MU-05); the number of store actions that need a fixture of their
  own (MU-33).
- The browser record of MU-06 was not made. That the canvas record is largely red is read from a comment in
  `tools/lib/harness.mjs`, and that `CANVAS_DEFAULT=1` reaches every script through `pnpm regress` is read from
  `tools/regress.mjs`; neither was run.
- Which of the two guards makes case 8 pass in a store subscriber without changing another case (MU-12) is an
  open design problem; neither guard was built or run, and the unit has a stop rule for it.
- The core callers of the catalog capability check (MU-11), and the Russian table each new or deleted text lives in
  (MU-13, MU-08, MU-26 to MU-28) were not read.
- Whether `src/online/client.ts` or the build refers to the fake backend at run time (MU-29) was not checked; the
  unit's proof step does.
- Whether `tools/architecture-audit/run.mjs` runs cleanly against a commit later than the baseline was not tried.
- The proposed file names are placeholders and were checked only for not existing at the baseline.
- Sizes (S, M, L) and the choice of what shares a pull request are judgement.
- This file was regenerated after the corrections of review pass 3 landed in the findings register, the
  candidates, the decisions and the target (34 findings; `AUD-022` retired; `AUD-034` and `AUD-035` new). Its
  cross-references were checked by the generator against `data/findings.json` and
  `data/refactoring-candidates.json` as they stood then; a later change of an id needs the same edit here.
- Regenerated again after review pass 4 (performance): MU-24 and MU-25 were rewritten, and the performance scores
  of nine findings changed in the register. No finding id, unit id or dependency changed. The thresholds named in
  MU-24 are proposals except the one the repository records (10 ms, docs/backlog.md:489); nothing in either unit
  was run.
- Regenerated again after review pass 5 (testing). MU-33 is new (split from MU-01; it keeps the next free id and no
  other id changed). New dependencies: MU-09 on MU-02, MU-10 on MU-01, MU-07 on MU-04, MU-14 and MU-15 on MU-33;
  MU-25 depends on MU-33 instead of MU-01. MU-06 records two runs. The two acceptance lines that were conditional
  on another unit having merged are unconditional. The corrections were made by a correction agent that checked
  each claim of the review against the repository; they were not reviewed by a further pass.
