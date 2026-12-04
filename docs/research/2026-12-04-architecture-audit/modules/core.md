# Module analysis: `src/core`

Batch S2-A of the architecture audit ([goal](../../../../goals/architecture-audit.md), requirements 3, 4 and 5 of
[requirements.md](../requirements.md)). Baseline commit `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Read-only: no
production file was changed. The two workspace packages are in [packages.md](packages.md); the pipelines are traced in
[flows/core-build-model.md](../flows/core-build-model.md), [flows/core-project-model.md](../flows/core-project-model.md),
[flows/core-cut-list.md](../flows/core-cut-list.md), [flows/core-validation.md](../flows/core-validation.md),
[flows/core-print-export.md](../flows/core-print-export.md) and [flows/core-wizard.md](../flows/core-wizard.md).

## How to read this document

Every statement carries one of three labels:

- **measured** — a number from the stage 1 data (`data/metrics.json`, `data/dependency-graph.json`,
  `data/symbol-inventory.json`, produced by `tools/architecture-audit/run.mjs` on the TypeScript syntax tree; counting
  rules in `data/metrics.json` under `method`), or from a command run for this batch and named beside the number.
- **verified by reading** — the cited lines were read at the baseline commit.
- **theoretical** — reasoning about what would happen (cost, breakage, risk); nothing was run to show it.

Not measured anywhere in this audit, and therefore never stated as fact here: test coverage %, how often
`buildModel()` runs at runtime, bundle contribution per module (`data/metrics.json` → `unavailable`). Churn covers
only the 248 commits reachable in the shallow clone (oldest 2026-11-23), so "churn" below means churn in that window.

Status of this file: written section by section; a section that is still to come is listed under
[Sections still to write](#sections-still-to-write) at the end until it lands.

## Sections still to write

- everything below the reading guide (in progress)
