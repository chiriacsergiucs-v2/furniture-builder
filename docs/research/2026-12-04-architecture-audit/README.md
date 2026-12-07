# Architecture audit — Furniture Builder

A read-only, source-grounded audit of the whole repository, with emphasis on the editor. It ends in a findings
register, a target architecture and a migration roadmap. No production code is changed by the audit, and the roadmap
is a proposal: nothing in it is built unless the user asks.

- **Audited commit:** `ddd58af97be690e57ab149caecd7488cc2e07fe9` (branch `main`, audit date 2026-12-04), recorded in
  `data/baseline.json`. Every `path:line` in this package refers to that commit.
- **Status: stage 3 of 3: synthesis written, review passes 3 to 5 done (each CONDITIONAL PASS), corrections applied
  2026-12-05; stages 1 and 2 merged in pull requests #393 and #394.** No review pass found a critical defect. The
  corrections made after passes 3, 4 and 5 were not reviewed by a further pass (`limitations.md` L63). The audit is
  complete only when the stage 3 gate passes (`python3 -I tools/architecture-audit/check.py stage3`) and the main
  session has set `complete` in `data/coverage-manifest.json`; this index does not claim either. What was not
  measured, not read or not built is in the executive summary and in `limitations.md`.
- **Goal and requirements:** [goals/architecture-audit.md](../../../goals/architecture-audit.md) (batches, checks,
  progress) and the original specification, kept verbatim, indexed below.
- **Data contracts and gate:** `tools/architecture-audit/CONTRACTS.md` and `tools/architecture-audit/check.py`.

## How to read this package

1. The executive summary: what was inspected, measured, verified, excluded, blocked and left unresolved, the top
   findings and the first pull requests of the roadmap. Two pages.
2. The findings register: 34 findings, each with its evidence, its recommended correction and its scores. Read the
   "Method" section first: every score is a judgement.
3. The migration roadmap: 33 pull-request-sized units in nine phases, the decisions the user has to take, and what
   is deliberately not planned.
4. The target architecture and the architectural decisions, for the reasoning behind a unit; the splitability
   document, for one candidate in detail.
5. The current architecture, then the module, editor, workflow, testing and bloat documents, for the evidence.
6. The limitations and the review folder, before relying on any single statement.

Every statement in the package is labelled measured, verified by reading, or theoretical. A number that could not
be produced is written "not measured" with its reason and is listed in `data/metrics.json` under `unavailable`.

## Index

Every file of the package is linked once below.

### Summary and synthesis (stage 3)

- [executive-summary.md](executive-summary.md): the final statement of the audit, under the six headings the
  specification asks for
- [findings-register.md](findings-register.md): findings `AUD-001` to `AUD-035` (34; `AUD-022` is retired), ranked
  by a weighted score, with method, cross-reference tables and what is not a finding
- [migration-roadmap.md](migration-roadmap.md): units `MU-01` to `MU-33`, their order, the parallel groups and the
  user decisions `D0` to `D11`
- [architecture-target.md](architecture-target.md): the proposed target, "the present layers made true and
  enforced", in the eleven definitions of requirement 13
- [architectural-decisions.md](architectural-decisions.md): decisions `AD-01` to `AD-19`, each with its
  alternatives, "do nothing" included
- [editor-splitability.md](editor-splitability.md): candidates `RC-01` to `RC-29` with a verdict each, the coupling
  kinds an import graph cannot show, the cycle simulation and the ordering constraints
- [limitations.md](limitations.md): every known limitation `L1` to `L72` with its consequence, per stage
- [requirements.md](requirements.md): the original specification, verbatim, 20 sections

### Baseline and measurements (stage 1)

- [methodology.md](methodology.md): baseline, tools and versions, counting rules, classification, exclusions, what
  was not measured
- [repository-inventory.md](repository-inventory.md): all tracked files by kind and layer, the deep-analysis set,
  exclusions with reasons, the 30 largest files, symbols
- [dependency-analysis.md](dependency-analysis.md): layer, package, directory, file and symbol graphs; every cycle
  with its closing imports; fan-in and fan-out; the layer rules checked; lazy boundaries; depth; external packages
- [complexity-metrics.md](complexity-metrics.md): per-layer size and complexity; top files and functions; churn ×
  complexity hotspots; duplication; bundle chunks; what was not measured

### Analyses (stage 2)

- [architecture-current.md](architecture-current.md): the architecture as built, intended against actual,
  violations, undocumented dependencies, hotspots; the synthesis of the documents below
- [editor-architecture.md](editor-architecture.md): the editor from `src/ui/App.tsx` down: layout, selection, event
  routing, keyboard and focus, dialogs, flags, feedback
- [editor-component-map.md](editor-component-map.md): every editor component with its facts, the UI tree, the
  components with several concerns
- [editor-state-map.md](editor-state-map.md): state owners, readers and writers, initialisation order, channels
  that bypass the stores
- [workflow-catalog.md](workflow-catalog.md): the catalogue of 35 user workflows and the cross-flow observations
- [testing-audit.md](testing-audit.md): what runs where, the test inventory by type, files with no direct test,
  what is hard to test, the tests to write before any extraction
- [code-bloat-audit.md](code-bloat-audit.md): candidates `BLOAT-001` to `BLOAT-043`, classified, none marked
  removable
- [modules/core.md](modules/core.md): `src/core`: domain model, engines, hotspots, per-file map
- [modules/packages.md](modules/packages.md): `packages/i18n` and `packages/nesting`
- [modules/store.md](modules/store.md): `src/store`: state owners, the commit pipelines, findings `ST-01` onward
- [modules/persist-online.md](modules/persist-online.md): `src/persist`, `src/online`, `supabase/`: storage, the
  network boundary, the backend
- [modules/ui.md](modules/ui.md): `src/ui`, `src/shared` and the entry files, file by file
- [modules/viewer.md](modules/viewer.md): `src/viewer`: what selects and what edits, re-render and rebuild,
  resources, drag handlers, AR, path tracing
- [modules/tooling.md](modules/tooling.md): `tools/`, `scripts/`, CI and build configuration

### Review

- [review/iteration-log.md](review/iteration-log.md): how the five perspectives were drawn, and the outcome of
  every correction, pass by pass
- [review/pass-1.md](review/pass-1.md): reliability, reviewer `ecc-silent-failure-hunter`, stage 1: CONDITIONAL PASS
- [review/pass-2.md](review/pass-2.md): usability, reviewer `ecc-a11y-architect` (no shell), stage 2: CONDITIONAL
  PASS
- [review/pass-3.md](review/pass-3.md): maintainability, reviewer `ecc-code-reviewer`, the first stage 3 documents:
  CONDITIONAL PASS
- [review/pass-4.md](review/pass-4.md): performance, reviewer `ecc-performance-optimizer`: CONDITIONAL PASS
- [review/pass-5.md](review/pass-5.md): testing and the final gates, reviewer `ecc-pr-test-analyzer`: CONDITIONAL
  PASS
- [review/finding-disposition.md](review/finding-disposition.md): the fate of every defect of the five passes, with
  counts per pass
- [review/specification-diff.md](review/specification-diff.md): each requirement and each ask of the goal against
  what the package delivers, and the gaps that had no record

The pass files are the reviewers' reports, saved verbatim; their line references point at the text as it was when
the pass ran (`limitations.md` L65).

### Data

Shapes are in `tools/architecture-audit/CONTRACTS.md`.

- [data/baseline.json](data/baseline.json): audited commit, branch, date
- [data/file-inventory.json](data/file-inventory.json): one row per tracked file (3358), with kind, layer and the
  reason when it is inventory-only
- [data/symbol-inventory.json](data/symbol-inventory.json): exports and internal symbols of each of the 381 deep
  files
- [data/dependency-graph.json](data/dependency-graph.json): nodes, edges by kind, cycles, depth, aggregates
- [data/metrics.json](data/metrics.json): per-file metrics, top functions, hotspots, bundle, duplication, and the
  list of metrics that could not be produced
- [data/coverage-manifest.json](data/coverage-manifest.json): which document analyses each deep file
- [data/component-tree.json](data/component-tree.json): 357 components with their facts (`renderedBy` is the field
  for "who renders this")
- [data/state-ownership.json](data/state-ownership.json): 74 state owners with class, scope and persistence
- [data/workflow-catalog.json](data/workflow-catalog.json): 35 workflows with their stages and failure paths
- [data/test-map.json](data/test-map.json): 349 test files, the production files each imports, the files with no
  direct test, the Python tests
- [data/bloat-candidates.json](data/bloat-candidates.json): 43 bloat candidates
- [data/findings.json](data/findings.json): the 34 findings
- [data/refactoring-candidates.json](data/refactoring-candidates.json): the 29 candidates
- [data/migration-plan.json](data/migration-plan.json): the 33 units
- [diagrams/index.json](diagrams/index.json): every node of every diagram with the file it stands for, or
  `proposed`

### Diagrams

Mermaid source, linted and not rendered (`limitations.md` L25, L50, L61; gap G-651).

Current state (19 files):

- [diagrams/current/system-architecture.mmd](diagrams/current/system-architecture.mmd): System architecture: layers, packages, storage and the opt-in backend
- [diagrams/current/module-hierarchy.mmd](diagrams/current/module-hierarchy.mmd): Repository module hierarchy: directories and their deep-analysis file counts
- [diagrams/current/feature-dependencies.mmd](diagrams/current/feature-dependencies.mmd): Feature dependency graph of src/ui and the 3D view, from import edges
- [diagrams/current/cycle-clusters.mmd](diagrams/current/cycle-clusters.mmd): Circular dependency clusters: the 16-file project model component and the three small cycles
- [diagrams/current/editor-component-hierarchy.mmd](diagrams/current/editor-component-hierarchy.mmd): Editor component hierarchy: from App down to the panels, drawings and the 3D view
- [diagrams/current/editor-state-ownership.mmd](diagrams/current/editor-state-ownership.mmd): Editor state ownership: who holds which class of state and where it is persisted
- [diagrams/current/editor-data-flow.mmd](diagrams/current/editor-data-flow.mmd): Editor data flow: from an edit to the views and to storage
- [diagrams/current/editor-event-flow.mmd](diagrams/current/editor-event-flow.mmd): Editor event flow: pointer and field events and the channels that are not props or selectors
- [diagrams/current/editor-keyboard-flow.mmd](diagrams/current/editor-keyboard-flow.mmd): Editor keyboard and navigation flow: every Esc consumer, the shortcut guard, hash and history
- [diagrams/current/domain-model.mmd](diagrams/current/domain-model.mmd): Domain model: saved documents, derived models and their relations
- [diagrams/current/persistence-boundaries.mmd](diagrams/current/persistence-boundaries.mmd): Persistence boundaries: who may reach which storage and through which module
- [diagrams/current/render-recalc-pipeline.mmd](diagrams/current/render-recalc-pipeline.mmd): Recalculation pipeline: what runs between one committed edit and the store update, and the derived view
- [diagrams/current/render-paint-pipeline.mmd](diagrams/current/render-paint-pipeline.mmd): Paint pipeline: what repaints in 2D and 3D after one store update
- [diagrams/current/testing-boundaries.mmd](diagrams/current/testing-boundaries.mmd): Testing boundaries: which test kind reaches which layer and what runs in CI
- [diagrams/current/sequence-dimension-change.mmd](diagrams/current/sequence-dimension-change.mmd): Sequence: the user changes one dimension of a piece
- [diagrams/current/sequence-autosave.mmd](diagrams/current/sequence-autosave.mmd): Sequence: autosave and what follows a saved row
- [diagrams/current/sequence-undo-redo.mmd](diagrams/current/sequence-undo-redo.mmd): Sequence: undo and redo for a piece and for a project
- [diagrams/current/sequence-wizard-create.mmd](diagrams/current/sequence-wizard-create.mmd): Sequence: creating a piece with the wizard
- [diagrams/current/sequence-startup-reopen.mmd](diagrams/current/sequence-startup-reopen.mmd): Sequence: start-up and reopening the last work

Target state (5 files; proposed nodes are marked):

- [diagrams/target/system-architecture.mmd](diagrams/target/system-architecture.mmd): System architecture, target state: the same layers and directions, the unenforced directions pinned, three proposed modules
- [diagrams/target/proposed-module-extraction.mmd](diagrams/target/proposed-module-extraction.mmd): Proposed module extraction: which responsibility leaves which existing file, and where it goes
- [runtime-measurement.md](runtime-measurement.md) and [data/runtime-measurement.json](data/runtime-measurement.json): first run-time numbers (buildModel, buildProjectModel, rebuilds and long tasks per store action), 2026-12-07, gap G-656
- [diagrams/target/migration-dependencies.mmd](diagrams/target/migration-dependencies.mmd): Migration dependencies: the order between the roadmap units MU-01 to MU-33 (redrawn 2026-12-07 from `data/migration-plan.json`, G-658)
- [diagrams/target/editor-state-ownership.mmd](diagrams/target/editor-state-ownership.mmd): Editor state ownership, target model: one writer per fact, no new store
- [diagrams/target/persistence-boundaries.mmd](diagrams/target/persistence-boundaries.mmd): Persistence and autosave boundary, target state: saving owned by a store-level module, schema and facade unchanged

### Flows

41 files. `flow-*` traces one user workflow each, from the action to the feedback, with its failure path;
`core-*` traces one engine of `src/core`. Review pass 2 read 8 of them.

- [flows/core-build-model.md](flows/core-build-model.md): design → `buildModel()` → `FurnitureModel`
- [flows/core-cut-list.md](flows/core-cut-list.md): model → cut list → nesting jobs → sheet layouts
- [flows/core-print-export.md](flows/core-print-export.md): print wording and exports
- [flows/core-project-model.md](flows/core-project-model.md): project → `buildProjectModel()` → `ProjectModel`
- [flows/core-validation.md](flows/core-validation.md): validating documents before load or import
- [flows/core-wizard.md](flows/core-wizard.md): wizard answers → design → suggestions
- [flows/flow-account-sync.md](flows/flow-account-sync.md): account sign-in and sync (opt-in, online)
- [flows/flow-ar.md](flows/flow-ar.md): AR view (WebXR)
- [flows/flow-assistant.md](flows/flow-assistant.md): assistant (opt-in, signed in, through the backend)
- [flows/flow-autosave.md](flows/flow-autosave.md): persistence — autosave of the open design or project
- [flows/flow-backup-restore.md](flows/flow-backup-restore.md): backup to a folder or a zip, and restore
- [flows/flow-catalog-insert.md](flows/flow-catalog-insert.md): catalog insert (a catalog or saved piece into a design or project)
- [flows/flow-cutlist-nesting.md](flows/flow-cutlist-nesting.md): cut list, sheet layouts (nesting) and the stand-alone optimizer
- [flows/flow-dimension-change.md](flows/flow-dimension-change.md): change a dimension (width, height, depth and other sizes)
- [flows/flow-drilling-config.md](flows/flow-drilling-config.md): drilling configuration (fastener edge distance and spacing → drilling positions)
- [flows/flow-export-csv-print.md](flows/flow-export-csv-print.md): cut-list CSV and printing
- [flows/flow-export-files.md](flows/flow-export-files.md): export files (design or project JSON, front SVG, Fusion script, review pack)
- [flows/flow-geometry-recalc.md](flows/flow-geometry-recalc.md): geometry recalculation (design → model → project model → derived views)
- [flows/flow-hardware-config.md](flows/flow-hardware-config.md): hardware configuration (handles, hardware products, fasteners)
- [flows/flow-import-file.md](flows/flow-import-file.md): import a design or project file
- [flows/flow-language-switch.md](flows/flow-language-switch.md): language switch (app language and print language)
- [flows/flow-material-select.md](flows/flow-material-select.md): material (board and edge band) selection
- [flows/flow-model-3d.md](flows/flow-model-3d.md): imported 3D models (GLB in, GLB and USDZ out)
- [flows/flow-move-drag.md](flows/flow-move-drag.md): manipulation — move mode, drags, turn, height (plan and 3D)
- [flows/flow-project-create-open.md](flows/flow-project-create-open.md): create, open, duplicate a project or piece (Projects page, New dialog)
- [flows/flow-project-templates.md](flows/flow-project-templates.md): project templates and piece templates
- [flows/flow-project-versions.md](flows/flow-project-versions.md): project versions (History panel: save, restore, delete)
- [flows/flow-recently-deleted.md](flows/flow-recently-deleted.md): delete, Recently deleted, restore, delete forever
- [flows/flow-render.md](flows/flow-render.md): rendered picture (path tracing)
- [flows/flow-room-wall-fill.md](flows/flow-room-wall-fill.md): fill a wall or a room with suggested pieces
- [flows/flow-room-walls.md](flows/flow-room-walls.md): room and walls (draw, edit, presets)
- [flows/flow-selection.md](flows/flow-selection.md): selection (front elevation, plan, 3D)
- [flows/flow-share-code.md](flows/flow-share-code.md): share by code or link fragment (offline)
- [flows/flow-share-link.md](flows/flow-share-link.md): share link through the backend (opt-in, online)
- [flows/flow-shopping-prices.md](flows/flow-shopping-prices.md): shopping list, prices and the estimate
- [flows/flow-space-edit.md](flows/flow-space-edit.md): panel and space editing (divide, shelves, drawers, doors, handles)
- [flows/flow-startup-reopen.md](flows/flow-startup-reopen.md): start-up and reopening the last work
- [flows/flow-undo-redo.md](flows/flow-undo-redo.md): undo and redo (piece and project)
- [flows/flow-validation.md](flows/flow-validation.md): validation (model checks, document checks, feedback)
- [flows/flow-view-3d.md](flows/flow-view-3d.md): visualization and rendering (front elevation and the lazy 3D view)
- [flows/flow-wizard-create.md](flows/flow-wizard-create.md): guided creation (the New-piece wizard)

## Cross-link conventions

| Id | What it is | Where it lives | Data |
| -- | ---------- | -------------- | ---- |
| `AUD-NNN` | a finding | `findings-register.md`, one heading per id | `data/findings.json` |
| `RC-NN` | a refactoring candidate with a verdict | `editor-splitability.md` | `data/refactoring-candidates.json` |
| `AD-NN` | a proposed architectural decision with its alternatives | `architectural-decisions.md` | none |
| `MU-NN` | a pull-request-sized unit of the roadmap | `migration-roadmap.md` | `data/migration-plan.json` |
| `D0` to `D11` | a decision the user has to take | `migration-roadmap.md`, "User decisions needed" | `userDecisions` of each unit |
| `ST-NN`, `PO-NN` | a state or persistence finding of stage 2 | `modules/store.md`, `editor-state-map.md`, `modules/persist-online.md` | none |
| `BLOAT-NNN` | a bloat candidate | `code-bloat-audit.md` | `data/bloat-candidates.json` |
| `L1` to `L72` | a limitation | `limitations.md` | none |
| `U1` to `U9` | a requirement gap that had no record | `review/specification-diff.md` | none |

None of these is an id of the repository. `G-NNN` (the gaps ledger `docs/adr/GAPS.md`), `N470` and other backlog
ids (`docs/backlog.md`) and `ADR-NNN` are the repository's own and are cited as such.

Where the links between ids are kept: finding to candidate and decision in `relatedCandidates` and
`relatedDecisions` of `data/findings.json` and in the two tables at the end of `findings-register.md`; unit to
finding, candidate and decision in the summary table of `migration-roadmap.md` and in its two tables "Findings and
the units that address them" and "Candidates and the units that carry them"; diagram node to source file in
`diagrams/index.json`. A source reference is written `path:line` and is valid for the audited commit; it is text,
not a link (`limitations.md` L71).

### Findings and the diagrams that show them

The findings do not link diagrams. This table joins them by subject; it was written for this index and is not
derived from data. Names are files under `diagrams/`, linked in the index above.

| Subject | Findings | Diagrams |
| ------- | -------- | -------- |
| Saving, start-up reopen, the backup | AUD-001, AUD-002, AUD-015, AUD-017, AUD-031, AUD-034 | `current/sequence-autosave`, `current/sequence-startup-reopen`, `current/persistence-boundaries`, `target/persistence-boundaries` |
| The store, derived state, selection | AUD-003, AUD-004, AUD-005, AUD-029 | `current/editor-state-ownership`, `target/editor-state-ownership`, `current/render-recalc-pipeline`, `current/sequence-dimension-change`, `current/sequence-undo-redo` |
| Layers, cycles and accidental edges | AUD-008, AUD-009, AUD-010, AUD-035 | `current/system-architecture`, `current/module-hierarchy`, `current/feature-dependencies`, `current/cycle-clusters`, `target/system-architecture` |
| Editor files, channels and flags | AUD-011, AUD-018, AUD-025, AUD-027 | `current/editor-component-hierarchy`, `current/editor-event-flow`, `current/editor-keyboard-flow`, `current/editor-data-flow`, `target/proposed-module-extraction` |
| The 3D view | AUD-013, AUD-016 | `current/render-paint-pipeline` |
| Tests and CI | AUD-020, AUD-021, AUD-023, AUD-024 | `current/testing-boundaries` |
| The order of the work | all units | `target/migration-dependencies` (by unit id, drawn from `data/migration-plan.json`, `limitations.md` L61) |

## How to reproduce

All commands run from the repository root. None changes production code.

```sh
# 1. Stage 1 data. Regenerate in memory what comes from the tree and the file contents of the audited commit (the
#    inventory, the symbols, the dependency graph, the size, complexity and fan metrics) and compare with the six
#    stored files (exit 1 and the name of each file that differs). Churn, hotspots, tools, bundle, duplication and
#    the manifest's `analyzed` map are taken from the stored files and are not verified by this command:
node tools/architecture-audit/run.mjs --verify

# 1b. The same, and also recompute churn and the hotspots from the history this clone holds (needs the full
#     history: `git fetch --unshallow origin main` on a shallow clone):
node tools/architecture-audit/run.mjs --verify --with-history

# 2. Progress per batch, derived from the files on disk (always exits 0):
python3 -I tools/architecture-audit/check.py status

# 3. The gates. stage1: files, JSON shapes, every tracked file inventoried, every production file in the symbol
#    inventory, the graph and the metrics. stage2 adds the stage 2 files and data, every deep file mapped to a
#    document and the current diagrams. stage3 adds the findings (ids, evidence lines, weighted totals), the
#    candidates, the migration plan (no dependency cycle), the target diagrams, review passes 3 to 5, the six
#    headings of the executive summary and `complete` in the coverage manifest. Every stage checks the links and
#    the path:line citations of every markdown file present:
python3 -I tools/architecture-audit/check.py stage1
python3 -I tools/architecture-audit/check.py stage2
python3 -I tools/architecture-audit/check.py stage3

# 4. The branch changed no production code:
python3 -I tools/architecture-audit/check.py scope

# 5. Transitive dependents of the ten top hotspots (and of any path given), from the stored graph; with --scc the
#    cycle simulation of RC-21, RC-22 and RC-23. Reads only, writes nothing:
python3 -I tools/architecture-audit/closure.py
python3 -I tools/architecture-audit/closure.py --scc

# 6. Recompute the mechanical fields of the test map from the audited commit and print the numbers; nothing is
#    written without --write:
python3 -I tools/architecture-audit/testmap.py

# 7. Regenerate the six generated stage 3 files, in this order. Each command WRITES into the package. The first
#    writes editor-splitability.md and data/refactoring-candidates.json; the second writes findings-register.md and
#    data/findings.json and fills the `findings` arrays of the candidates JSON; the third writes
#    migration-roadmap.md and data/migration-plan.json from tools/architecture-audit/roadmap/units.py and prints
#    its self-checks (the last line must be "PROBLEMS []"). The first two take an output directory as an optional
#    argument (for the second, a copy of the package), which leaves the package untouched:
python3 -I tools/architecture-audit/generators/candidates/gen.py
python3 -I tools/architecture-audit/generators/findings/gen.py
python3 -I tools/architecture-audit/roadmap/mig_gen.py
```

Notes:

- `run.mjs --verify` needs the audited commit in the clone. It recomputes `file-inventory.json`,
  `symbol-inventory.json`, `dependency-graph.json` and, in `metrics.json`, the per-file size, complexity and fan
  values, `totals`, `topFunctions`, `method` (except `method.history`) and `unavailable`. It carries over from the
  stored files, and therefore does not verify: `churn`, `churnAdded`, `churnDeleted`, `hotspots`, `method.history`,
  `tools`, `bundle`, `duplication` and the `analyzed` map of `coverage-manifest.json`. It passes at any history
  depth (`methodology.md` section 7.1, `limitations.md` L3).
- Churn was recomputed on 2026-12-05 from the full history (1776 commits reachable from the audited commit, oldest
  2026-10-10) after `git fetch --unshallow origin main`; `--verify --with-history` checks it on a full clone.
- The `bundle` and `duplication` sections of `data/metrics.json` come from `pnpm build` and `pnpm dups` on the
  machine that ran `node tools/architecture-audit/run.mjs --with-build`; no mode verifies them. The bundle is the
  audit build, without the backend variables of the deployed build (`limitations.md` L32).
- No command recomputes the stage 2 data files other than the test map (`limitations.md` L49). The generators of
  step 7 were added to the repository in the correction of review pass 5. The first two were run into a scratch
  copy of the package on 2026-12-05 by the writer of this file and reproduced their four files byte for byte; the
  roadmap generator was not run by that writer. `architectural-decisions.md`, `architecture-target.md`,
  `review/iteration-log.md` and the tables of the stage 1 and stage 2 documents are edited by hand
  (`limitations.md` L27, L49, L67).
- `tools/architecture-audit/merge-coverage.py` and the four `coverage-S2-*.json` files beside it are leftovers of
  the stage 2 merge of the coverage manifest; the script reads a session-private folder and cannot be rerun as it
  is (`limitations.md` L67).
