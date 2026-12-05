# Limitations

What this audit could not do, or did with a known weakness, and what follows from each. Audited commit
`ddd58af97be690e57ab149caecd7488cc2e07fe9`. A limitation listed here is not hidden anywhere else in the package:
where a document depends on one, it says so next to the number. Method details are in
[methodology.md](methodology.md).

## Stage 1

### History and churn

| # | Limitation | Evidence | Consequence |
| - | ---------- | -------- | ----------- |
| L1 | Churn was first measured on a shallow clone (253 commits reachable, oldest 2026-11-23). On 2026-12-05 `git fetch --unshallow origin main` succeeded and `run.mjs --with-history` recomputed it over the full history: 1 776 commits reachable from the baseline, all counted, oldest dated 2026-10-10 | `data/metrics.json` `method.history` (`shallow` = false, `commitsReachable` = 1776, `boundaryCommitsExcluded` = 0) | Churn and the hotspots now cover the 55 days of history the repository has. Every file has a churn of at least 1, because the commit that creates a file counts. Stage 2 documents written before the recomputation quoted the shallow-window numbers; they were updated to these |
| L2 | Renames are not followed (`--no-renames`); merge commits list no files | `data/metrics.json` `method.churn` | A renamed or split file starts at zero churn, so recently extracted files look quieter than their content is |
| L3 | `run.mjs --verify` recomputes only what comes from the tree and the file contents of the commit: `baseline.json` (read back), `file-inventory.json`, `symbol-inventory.json`, `dependency-graph.json`, and in `metrics.json` the per-file size, complexity and fan values, `totals`, `topFunctions`, `method` (except `method.history`) and `unavailable`. It carries over from the stored files, and so compares with themselves: per-file `churn`, `churnAdded`, `churnDeleted`, `hotspots` (the churn part of each score), `method.history`, `tools`, `bundle`, `duplication` and the `analyzed` map of `coverage-manifest.json` | `tools/architecture-audit/run.mjs:17`, `tools/architecture-audit/run.mjs:382`, `tools/architecture-audit/run.mjs:601`, `tools/architecture-audit/run.mjs:681` (lines of the audit branch; the tool is not in the audited commit) | A passing `--verify` says nothing about churn, the hotspot ranking, the tool versions, the bundle sizes, the duplication counts or the document mapping. It passes at any history depth. Churn can be checked separately with `run.mjs --verify --with-history`, which recomputes it from the history the clone holds (run on 2026-12-05 on the full history: OK). Bundle and duplication can only be re-measured (`--with-build`), not verified |

### Parsing and the dependency graph

| # | Limitation | Evidence | Consequence |
| - | ---------- | -------- | ----------- |
| L4 | Syntax-only parsing: `ts.createSourceFile` per file, no type checker, no program | `data/metrics.json` `method.parser` | An edge means "this file names that module". Calls through objects, props, context or the store are not followed, so there is no call graph and symbol-level edges stop at imported names. Unused imports and re-exports count as edges |
| L5 | The graph is static structure only | [dependency-analysis.md](dependency-analysis.md), scope paragraph | Runtime coupling (store subscriptions, events, callbacks, module state, initialisation order) is invisible in stage 1. A file with low fan-in can be a runtime hub. Stage 2 reads these from source; they are not measured |
| L6 | Only literal `import()` arguments, `import.meta.glob` patterns and `new URL(…, import.meta.url)` become dynamic edges | `data/dependency-graph.json` `method`, `nonLiteralDynamicImports` | A computed dynamic import is listed but has no edge (one exists, in `scripts/`, none in production). Dependencies created by string keys (registries, storage keys, hash routes) are not edges |
| L7 | Fan-in counts production importers only; tests are counted apart (`fanInTests`) | `data/dependency-graph.json` `method` | "Fan-in 0" does not mean unused: the bloat audit must check tests, entry points and dynamic use before calling anything dead |
| L8 | Script files under `.claude/` are not graph nodes | `tools/architecture-audit/classify.mjs` (`isSupportScript`) | A skill script that imports production code would not show as a consumer (none was looked for) |
| L9 | The layer of a file is its path | [methodology.md](methodology.md#4-how-files-are-classified) | A file placed in the wrong folder is reported in the folder's layer; the layer matrix checks folder rules, not responsibilities |
| L10 | Depth is computed on the condensed graph | `data/dependency-graph.json` `method` | Members of a cycle share one depth, so the longest chain lists more files than its depth |

### Complexity metrics

| # | Limitation | Evidence | Consequence |
| - | ---------- | -------- | ----------- |
| L11 | Cognitive complexity is an approximation of the SonarSource rules: a nested function starts at nesting 0 and is scored alone, recursion is not detected, parentheses start a new operator run | `data/metrics.json` `method.cognitive` | The numbers are not comparable with Sonar thresholds and are lower than Sonar's for callback-heavy React code. Use them to rank functions inside this audit only |
| L12 | Cyclomatic complexity counts every `?:`, `&&`, `\|\|` and `??`, including those in JSX | `data/metrics.json` `method.cyclomatic` | Components with conditional rendering score high without having branching control flow in the usual sense; validators that check field by field score very high with a regular shape |
| L13 | Each function is measured alone; "function length" of a component is the whole component | `data/metrics.json` `method.functions`, `method.longestFunction` | A long component function contains its nested handlers' lines but not their complexity. Length and complexity of the same function are not on the same basis |
| L14 | The data keeps one longest function per file and function-level nesting only for the 61 functions of `topFunctions` | [complexity-metrics.md](complexity-metrics.md) sections 2.3, 2.4, 3.3 | "Top 25 by length" and "top 25 by nesting" are rankings of what the data holds, not of all 9 945 functions |
| L15 | Only the 381 deep production TypeScript files are measured | `data/coverage-manifest.json` `deep` | No complexity numbers for tests, tools, scripts, SQL or the 8 649-line `src/styles.css` |
| L16 | No cohesion index | not found in the repo: no tool defines one | Requirement 11 "coupling and cohesion indicators" is met for coupling (fan-in, fan-out, cycles, depth) and not for cohesion. Not measured. Gap G-653 |
| L17 | The `domain` of a file in a flat folder is the first word of its name | `tools/architecture-audit/classify.mjs` (`domainOf`) | A naming heuristic, not ownership. No stage 1 conclusion uses it; stage 2 assigns responsibility by reading |

### Bundle and duplication

| # | Limitation | Evidence | Consequence |
| - | ---------- | -------- | ----------- |
| L18 | Chunk-level bundle data only: no bundle analyser is in the repository | `data/metrics.json` `unavailable` | Per-module bundle contribution is not measured. A large chunk cannot be attributed to source files from the data. Gap G-654 |
| L19 | The bundle was built on one machine with Node v22.23.5; the repository asks for Node `>=24.15 <25` | `data/metrics.json` `tools`; `package.json` `engines` | Sizes and hashes may differ slightly from the CI build. They are stored, not recomputed by `--verify` |
| L20 | "When it loads" for a chunk is derived (roles in `index.html`, one `grep` of the built `App` chunk, the dynamic imports in source), not observed | [complexity-metrics.md](complexity-metrics.md#7-bundle) | The first-load byte sum is an estimate from file sizes. No browser network trace confirms it |
| L21 | The gzip column is `node:zlib` level 9 per file | `data/metrics.json` `bundle.command` | It is not what GitHub Pages serves (its compression was not measured) |
| L22 | Duplication blocks overlap, and the stored data covers `src/` only | `data/metrics.json` `duplication.note`, `duplication.folders`; [complexity-metrics.md](complexity-metrics.md#5-duplication) | The block count overstates repeated passages and cannot be turned into a percentage. `packages/` and `supabase/` were scanned on 2026-12-05 (`pnpm dups -- packages supabase`: 0 duplicated blocks); that result is in the document only, not in `metrics.json`. `tests/` and `tools/` have no duplication data |

### Not measured at all

| # | Limitation | Evidence | Consequence |
| - | ---------- | -------- | ----------- |
| L23 | No test coverage percentage: no coverage provider is installed and nothing may be installed | `data/metrics.json` `unavailable` | Coverage is described structurally in stage 2 (which test imports which file); "untested" there means "no test imports it", not "no line executes". Gap G-655 |
| L24 | No runtime measurement: no browser run, no React profiler, no trace of `buildModel()` | `data/metrics.json` `unavailable`; the goal's stop conditions | Render frequency and recalculation frequency are not measured. Every statement about run-time cost in this package is theoretical. No performance problem was observed, and none was ruled out. Gap G-656 |
| L25 | Mermaid diagrams will be linted structurally, not rendered: no Mermaid in the repository | `tools/architecture-audit/check.py:187` | A diagram can pass the gate and still fail to render or be misleading. Rendering has to be checked by a person. Gap G-651 |
| L26 | The gate checks shape and coverage, not correctness | `tools/architecture-audit/check.py:137`, `tools/architecture-audit/check.py:158` | A citation is checked to name an existing line, not to support the sentence it follows. The review passes judge that |

### Process

| # | Limitation | Evidence | Consequence |
| - | ---------- | -------- | ----------- |
| L27 | The stage 1 documents were written by one batch from the data without re-running `run.mjs --verify`; the corrections batch of 2026-12-05 ran `--verify` and `--verify --with-history`, both OK | [methodology.md](methodology.md#1-baseline) | The check covers what L3 lists and no more. The tables of the documents are not regenerated by any kept script ([methodology.md](methodology.md#9-how-the-stage-1-documents-were-written)) |
| L28 | A few facts were measured on the working tree, not through git: the static imports of the built `App` chunk, the strings searched in it, and the file list in `dist/sw.js` | [complexity-metrics.md](complexity-metrics.md#7-bundle) | They hold for the `dist/` present when the documents were written (built from a tree that matched the commit) and are not regenerated by any script |
| L29 | The 310 ADR files were inventoried, not read, in stage 1 | [methodology.md](methodology.md#2-instructions-and-conventions-read) | An intended rule stated only in an ADR, and neither in `eslint.config.js`, the boundary tests, `CLAUDE.md` nor `docs/architecture.md`, was not checked against the graph |
| L30 | `three-mesh-bvh` and `xatlas-web` are declared dependencies with no import in production source. Closed in stage 2 (review pass 2): they are the peer dependencies of `three-gpu-pathtracer` (`pnpm-lock.yaml:2835`, `pnpm-lock.yaml:2836`), so they must stay declared while the path tracer stays (BLOAT-030 in [code-bloat-audit.md](code-bloat-audit.md)) | [dependency-analysis.md](dependency-analysis.md#11-external-packages-per-layer) | None for the "unused" question. Still not traced: whether the path tracer loads `xatlas-web` at run time on the paths this app uses |
| L31 | Drift of `main` after the baseline was checked once, on 2026-12-05: after `git fetch --unshallow origin main`, `git rev-parse origin/main` printed the audited commit | `data/baseline.json` (no `drift` field) | No drift at that time. If `main` moves later, the audit still describes the baseline commit only |

### Added by review pass 1

| # | Limitation | Evidence | Consequence |
| - | ---------- | -------- | ----------- |
| L32 | The bundle was built without `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, which the deploy workflow sets for the deployed build | `.github/workflows/deploy.yml:55`, `.github/workflows/deploy.yml:56`; `src/online/client.ts:63`; the 1-byte `supabase` chunk in `data/metrics.json` `bundle.chunks` | The Supabase client chunk is absent from the audit build. The JavaScript total, the entry and first-load sums and the precache total in [complexity-metrics.md](complexity-metrics.md#7-bundle) describe the audit build, not the site GitHub Pages serves. The deployed build was not built or measured; the size of the difference is not measured. The totals must not be used as the deployed size in the performance findings |
| L33 | Stage 1 has no data for the coupling kinds of requirement 5 that an import graph cannot show: cross-feature dependencies, dependency-inversion violations, temporal coupling, callback propagation, event-driven communication, implicit behavioural contracts and the transitive impact of the hotspots. Stage 1 also has no "feature" unit (folders are flat, and the `domain` heuristic of L17 is unused) | [dependency-analysis.md](dependency-analysis.md#12-what-this-document-does-not-cover); [goals/architecture-audit.md](../../../goals/architecture-audit.md), brief of batch S3-A | They are assigned to stage 3, batch S3-A: a section "Coupling kinds" of `editor-splitability.md` (planned), each kind with cited evidence or "not found in the repo". Until that section is written these items are not delivered |
| L34 | Four tests name a folder through `new URL('…', import.meta.url)`: three name `src` and read source files from it, one names `public/catalog/`. The graph cannot express a folder, so the four are listed in `unresolved` and have no edge | `data/dependency-graph.json` `unresolved`; `tests/diagnostic-codes.test.ts:16`, `tests/network-boundary.test.ts:11`, `tests/store-locations.test.ts:14` (`src`); `tests/snapshots.test.ts:12` (`public/catalog/`) | `fanInTests` undercounts: the production files the three `src` tests read are consumed by a test that the graph does not show. Which files each one reads was not traced in stage 1. "No test imports it" (L7, L23) can be wrong for files these tests cover |
| L35 | The resolver never reports an unknown bare specifier as `unresolved`: anything that is not relative and not a known workspace package becomes an external package | `tools/architecture-audit/graph.mjs:54` to `tools/architecture-audit/graph.mjs:81` (lines of the audit branch) | A mistyped workspace package name or a path alias such as `@/` would be counted as an external package, not flagged. Review pass 1 compared the 16 production externals with `package.json` and found nothing unexpected, so no such case exists at the audited commit |

## Stage 2

pending

## Stage 3

pending
