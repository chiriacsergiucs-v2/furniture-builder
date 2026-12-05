# Architecture audit — Furniture Builder

A read-only, source-grounded audit of the whole repository, with emphasis on the editor. It ends in a findings
register, a target architecture and a migration roadmap. No production code is changed by the audit.

- **Audited commit:** `ddd58af97be690e57ab149caecd7488cc2e07fe9` (branch `main`, audit date 2026-12-04), recorded in
  [data/baseline.json](data/baseline.json). Every `path:line` in this package refers to that commit.
- **Status: stage 1 of 3: data and documents written, review pass 1 pending; stages 2 and 3 in progress.** The audit is not complete. A stage is done only
  when its gate passes (`python3 -I tools/architecture-audit/check.py stage<N>`); files of later stages that already
  exist below are partial work and claim nothing. `data/coverage-manifest.json` has `complete` =
  false (381 of 381 deep files mapped to a document at the time this index was written).
- **Goal and requirements:** [goals/architecture-audit.md](../../../goals/architecture-audit.md) (batches, checks,
  progress) and [requirements.md](requirements.md) (the original specification, verbatim, 20 sections).
- **Data contracts and gate:** `tools/architecture-audit/CONTRACTS.md` and `tools/architecture-audit/check.py`.

## How to read it

Start with [methodology.md](methodology.md) and [limitations.md](limitations.md), then the stage 1 documents. Every
statement is labelled measured, verified by reading, or theoretical. A number that could not be produced is written
"not measured" with its reason and is listed in `data/metrics.json` under `unavailable`.

## Index

Entries without a link are planned and not written yet.

### Stage 1 — baseline and machine data

- [methodology.md](methodology.md) — baseline, tools and versions, counting rules, classification, exclusions, what was not measured
- [repository-inventory.md](repository-inventory.md) — all tracked files by kind and layer, the deep-analysis set, exclusions with reasons, the 30 largest files, symbols
- [dependency-analysis.md](dependency-analysis.md) — layer, package, directory, file and symbol graphs; every cycle with its closing imports; fan-in and fan-out; the layer rules checked; lazy boundaries; depth; external packages
- [complexity-metrics.md](complexity-metrics.md) — per-layer size and complexity; top files and functions; churn × complexity hotspots; duplication; bundle chunks; what was not measured
- [limitations.md](limitations.md) — every known limitation and its consequence, per stage
- review/iteration-log.md (planned, not written yet) — how each review perspective was drawn and what was corrected
- review/pass-1.md (planned, not written yet) — review pass 1 (closes stage 1)

Data:

- [data/baseline.json](data/baseline.json) — audited commit, branch, date
- [data/file-inventory.json](data/file-inventory.json) — one row per tracked file
- [data/symbol-inventory.json](data/symbol-inventory.json) — exports and internal symbols per deep file
- [data/dependency-graph.json](data/dependency-graph.json) — nodes, edges, cycles, depth, aggregates
- [data/metrics.json](data/metrics.json) — per-file metrics, top functions, hotspots, bundle, duplication, unavailable
- [data/coverage-manifest.json](data/coverage-manifest.json) — which document analyses each deep file

### Stage 2 — domain analyses

- architecture-current.md (planned, not written yet) — the architecture as built, intended versus actual
- [editor-architecture.md](editor-architecture.md) — the editor from `src/ui/App.tsx` down
- [editor-component-map.md](editor-component-map.md) — every editor component with its facts
- [editor-state-map.md](editor-state-map.md) — state owners, subscribers, persistence
- workflow-catalog.md (planned, not written yet) — the catalogue of user workflows
- [testing-audit.md](testing-audit.md) — test map, gaps, tests to add before any extraction
- [code-bloat-audit.md](code-bloat-audit.md) — dead code and duplication candidates, classified
- [modules/core.md](modules/core.md) — `src/core`
- [modules/packages.md](modules/packages.md) — `packages/i18n`, `packages/nesting`
- [modules/store.md](modules/store.md) — `src/store`
- [modules/persist-online.md](modules/persist-online.md) — `src/persist`, `src/online`, `supabase/`
- [modules/ui.md](modules/ui.md) — `src/ui`, `src/shared`, entry files
- [modules/viewer.md](modules/viewer.md) — `src/viewer`
- [modules/tooling.md](modules/tooling.md) — `tools/`, `scripts/`, CI, build configuration
- review/pass-2.md (planned, not written yet) — review pass 2 (closes stage 2)

Data and diagrams:

- [data/component-tree.json](data/component-tree.json) — component tree
- [data/state-ownership.json](data/state-ownership.json) — state owners
- [data/workflow-catalog.json](data/workflow-catalog.json) — workflows and their stages
- [data/test-map.json](data/test-map.json) — test file → production files
- [data/bloat-candidates.json](data/bloat-candidates.json) — bloat candidates
- diagrams/index.json (planned, not written yet) — diagram index (current and target diagrams under `diagrams/`)
- diagrams/current/*.mmd (planned, not written yet)

Flows (33 written so far; `core-*` trace the engines of `src/core`, `flow-*` trace one user workflow each):

- [flows/core-build-model.md](flows/core-build-model.md)
- [flows/core-cut-list.md](flows/core-cut-list.md)
- [flows/core-print-export.md](flows/core-print-export.md)
- [flows/core-project-model.md](flows/core-project-model.md)
- [flows/core-validation.md](flows/core-validation.md)
- [flows/core-wizard.md](flows/core-wizard.md)
- [flows/flow-account-sync.md](flows/flow-account-sync.md)
- [flows/flow-ar.md](flows/flow-ar.md)
- [flows/flow-assistant.md](flows/flow-assistant.md)
- [flows/flow-autosave.md](flows/flow-autosave.md)
- [flows/flow-backup-restore.md](flows/flow-backup-restore.md)
- [flows/flow-dimension-change.md](flows/flow-dimension-change.md)
- [flows/flow-drilling-config.md](flows/flow-drilling-config.md)
- [flows/flow-export-csv-print.md](flows/flow-export-csv-print.md)
- [flows/flow-export-files.md](flows/flow-export-files.md)
- [flows/flow-geometry-recalc.md](flows/flow-geometry-recalc.md)
- [flows/flow-hardware-config.md](flows/flow-hardware-config.md)
- [flows/flow-import-file.md](flows/flow-import-file.md)
- [flows/flow-material-select.md](flows/flow-material-select.md)
- [flows/flow-model-3d.md](flows/flow-model-3d.md)
- [flows/flow-move-drag.md](flows/flow-move-drag.md)
- [flows/flow-project-create-open.md](flows/flow-project-create-open.md)
- [flows/flow-recently-deleted.md](flows/flow-recently-deleted.md)
- [flows/flow-render.md](flows/flow-render.md)
- [flows/flow-selection.md](flows/flow-selection.md)
- [flows/flow-share-code.md](flows/flow-share-code.md)
- [flows/flow-share-link.md](flows/flow-share-link.md)
- [flows/flow-space-edit.md](flows/flow-space-edit.md)
- [flows/flow-startup-reopen.md](flows/flow-startup-reopen.md)
- [flows/flow-undo-redo.md](flows/flow-undo-redo.md)
- [flows/flow-validation.md](flows/flow-validation.md)
- [flows/flow-view-3d.md](flows/flow-view-3d.md)
- [flows/flow-wizard-create.md](flows/flow-wizard-create.md)

### Stage 3 — synthesis

- editor-splitability.md (planned, not written yet) — what can be split, with a verdict per candidate
- architecture-target.md (planned, not written yet) — the proposed target architecture
- architectural-decisions.md (planned, not written yet) — alternatives per proposed change, "do nothing" included
- findings-register.md (planned, not written yet) — findings `AUD-NNN`, ranked
- migration-roadmap.md (planned, not written yet) — pull-request-sized migration units
- executive-summary.md (planned, not written yet) — what was inspected, measured, verified, excluded, blocked, unresolved
- review/pass-3.md (planned, not written yet) — review pass 3
- review/pass-4.md (planned, not written yet) — review pass 4
- review/pass-5.md (planned, not written yet) — review pass 5 (final)
- review/specification-diff.md (planned, not written yet) — requirements versus the package
- review/finding-disposition.md (planned, not written yet) — the fate of each review finding

Data:

- data/findings.json (planned, not written yet) — findings
- data/refactoring-candidates.json (planned, not written yet) — refactoring candidates
- data/migration-plan.json (planned, not written yet) — migration units
- diagrams/target/*.mmd (planned, not written yet)

## How to reproduce

```sh
# 1. The six stage 1 data files are derived from the audited commit through git. Regenerate them in memory and
#    compare with the stored files (exit 1 and the name of each file that differs):
node tools/architecture-audit/run.mjs --verify

# 2. Progress per batch, derived from the files on disk (always exits 0):
python3 -I tools/architecture-audit/check.py status

# 3. The stage 1 gate: files present, JSON shapes, every tracked file inventoried, every production file in the
#    symbol inventory, the graph and the metrics, links and path:line citations valid for the audited commit:
python3 -I tools/architecture-audit/check.py stage1
```

Notes:

- `run.mjs --verify` needs the audited commit in the clone and the same history depth: churn depends on how much
  history is present (this audit ran on a shallow clone, see [limitations.md](limitations.md)).
- The `bundle` and `duplication` sections of `data/metrics.json` come from `pnpm build` and `pnpm dups` on the
  machine that ran `node tools/architecture-audit/run.mjs --with-build`; `--verify` does not recompute them.
- `stage2` and `stage3` are the gates of the later stages; `scope` checks that the branch changed no production
  code.
