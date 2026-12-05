# Methodology

Stage 1 of the architecture audit (goal: [goals/architecture-audit.md](../../../goals/architecture-audit.md),
requirements: [requirements.md](requirements.md), sections 2, 3, 5 and 11). This document says how every number in
the stage 1 documents was produced, so that a reader can reproduce it or reject it. Statements carry one of three
labels: **measured** (computed by a script or a command, named next to it), **verified by reading** (a person or
agent read the cited lines of the audited commit), **theoretical** (reasoned from the code, not observed).

## 1. Baseline

| Fact                 | Value                                                                  | How it was resolved                                                                   |
| -------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Default branch       | `main`                                                                 | `data/baseline.json` `branch`; the generator hard-codes `main` for `origin/main`      |
| Audited commit       | `ddd58af97be690e57ab149caecd7488cc2e07fe9`                             | `git rev-parse origin/main`, run once by `run.mjs`, then reused from `baseline.json`  |
| Commit subject, time | "Merge pull request #392 …", 2026-12-04T22:35:16+02:00                 | `git log -1 --format='%H %cI %s' <commit>` (run for this document)                    |
| Audit date           | 2026-12-04                                                             | `data/baseline.json` `date`: the date of the audit request, not a clock reading       |
| Tracked files        | 3 358                                                                  | `git ls-tree -r --name-only <commit> \| wc -l` (run for this document); equals the inventory |
| Drift                | none (checked 2026-12-05)                                              | after `git fetch --unshallow origin main`, `git rev-parse origin/main` = the commit   |

- The data files are read from the commit through git (`git ls-tree`, `git cat-file --batch`, `git log`), never from
  the working tree (verified by reading the header comments of `tools/architecture-audit/run.mjs` and `git.mjs`).
- `node tools/architecture-audit/run.mjs --verify` regenerates in memory the parts that come from the tree and the
  file contents of the commit and exits 1 on any difference; section 7 lists what it recomputes and what it carries
  over from the stored files. Run on 2026-12-05 after the churn recomputation (measured):
  `verify: OK (6 files match commit ddd58af97be690e57ab149caecd7488cc2e07fe9)`.
- Working tree versus commit (measured for this document): `git diff --name-only <commit> -- src packages supabase
  tests tools scripts eslint.config.js docs/architecture.md CLAUDE.md AGENTS.md .claude .github` lists only the new
  files under `tools/architecture-audit/` and the two gap ledgers, so a `path:line` citation in this package is valid
  both for the commit and for the working tree of the audit branch.
- The goal file's own "Grounding" block was written at an earlier commit (`a74936382038f829767f93f6fba8c3fdf92cf70e`,
  3 354 tracked files). The numbers in this package come from the audited commit above and replace that block.

## 2. Instructions and conventions read

| Source                               | What it is                                                                 | Evidence                                    |
| ------------------------------------ | -------------------------------------------------------------------------- | ------------------------------------------- |
| `AGENTS.md`                          | A four-line pointer to `CLAUDE.md` and to the skills                       | read in full (verified by reading)          |
| `CLAUDE.md`                          | The project guide: stack, layout, commands, hard rules, process            | read in full; layout at `CLAUDE.md` "Repository layout" |
| `docs/architecture.md`               | The intended architecture (123 lines)                                   | read in full; checked in [dependency-analysis.md](dependency-analysis.md) |
| `eslint.config.js`                   | The layer rules enforced by `pnpm lint` (line 61 onwards)                  | read in full                                |
| `tests/core-boundary.test.ts`        | The same rules scanned on the source, the package rules, the cycle guard   | read in full (`tests/core-boundary.test.ts:7`) |
| `docs/adr/`, `docs/adr-done/`        | 3 pending ADR files and 307 implemented or rejected ADR files              | `git ls-tree -r --name-only <commit> -- docs/adr docs/adr-done` (measured) |
| `.claude/skills/`                    | 38 skills (38 `SKILL.md` files in 38 folders, 50 files)                    | `git ls-tree` filtered on `SKILL.md` (measured) |
| `.claude/agents/`                    | 41 files: 26 kit agents in 8 areas, 14 `ecc-*` agents and their `LICENSE`  | `git ls-tree` grouped by folder (measured)  |
| `.github/workflows/`                 | 5 workflows: `ci`, `deploy`, `deploy-assistant`, `seller-pictures`, `seller-prices` | `git ls-tree` (measured)           |
| `.prettierignore`                    | Names the generated and vendored paths the classifier relies on            | read in full                                |

Not read for stage 1: the 310 ADR files one by one, the skills and the agent files (they are inventoried, not
analysed; stage 2 batches read the ADRs their scope cites).

## 3. Tools and versions

| Tool                             | Version  | Used for                                                                              |
| -------------------------------- | -------- | ------------------------------------------------------------------------------------- |
| node                             | v22.23.5 | runs `tools/architecture-audit/run.mjs`; also ran `pnpm build` for the bundle section |
| typescript (compiler API)        | 5.9.3    | parses every node file (`ts.createSourceFile`, syntax only)                           |
| git                              | 2.43.0   | reads the tree, the file contents and the history of the audited commit               |
| tools/architecture-audit/run.mjs | 1        | the generator of the six stage 1 data files (script version)                          |

Also used for this document and its siblings: `python3 -I` 3.13.18 (queries over the JSON files and
`tools/architecture-audit/check.py`), `pnpm` 12.6.0 (`pnpm build`, `pnpm dups`; versions from `python3 --version` and
`pnpm -v`, measured). From `package.json` at the commit (verified by reading): `vite` 7.3.7, `vitest` 4.1.12,
`typescript` 5.9.3, `eslint` 10.15.0.

Environment mismatch (measured): the repository asks for Node `>=24.15 <25` (`package.json` `engines`, `.nvmrc` = 24)
and the data was produced with Node v22.23.5. The git-derived data does not depend on the Node version; the
bundle sizes might (see [limitations.md](limitations.md)).

No dependency was installed and nothing was downloaded. The repository has no dependency-graph tool, no complexity
tool, no coverage provider and no Mermaid (not found in the repo: `package.json` lists none of them).

## 4. How files are classified

Source: `tools/architecture-audit/classify.mjs` (verified by reading), which takes its rules from `CLAUDE.md`
"Repository layout", `.prettierignore` and `tools/architecture-audit/CONTRACTS.md:22`. Classification is by path only.

- **kind** — one of production, test, tool, doc, config, asset, generated, fixture, vendored. The vendored rules are
  tried first, then the production rule, then rules per top-level folder.
- **layer** — `src/<core|store|persist|ui|viewer|shared|online>/…` gives that name; any other file under `src/` is
  `app`; `packages/<name>/…` is `package:<name>`; `supabase/` is `backend`; `.github/` is `ci`; `.claude/` is
  `agent-config`; `tests`, `tools`, `scripts`, `docs`, `public`, `goals` are their own layers; everything else is `root`.
- **domain** — the sub-directory under the layer when there is one (`src/core/catalog/…` → `catalog`); for the flat
  folders the first camel-case word of the file name (`roomWalls.ts` → `room`). The second form is a naming heuristic,
  not a statement about ownership; stage 2 assigns responsibility by reading.
- **analysis** — `deep` exactly when the file is production TypeScript: `.ts` or `.tsx`, not `.d.ts`, under `src/`,
  `packages/*/src/` or `supabase/functions/` (the same rule as `tools/architecture-audit/check.py:131`). Every other
  file is `inventory-only` and carries an `exclusionReason`.
- **loc** is `null` for binary files; **bytes** is the blob size.

Result (measured from `data/file-inventory.json`): 3 358 files inventoried, 381 deep, 2 977 inventory-only.
The tables are in [repository-inventory.md](repository-inventory.md).

## 5. Exclusions and their justification

Nothing is left out of the inventory: all 3 358 tracked files have a row. "Excluded" means "not analysed
deeply" (no symbol inventory, no complexity metrics). The groups, each with its count and reason, are listed in
[repository-inventory.md](repository-inventory.md#4-files-not-analysed-deeply-and-why). In short (measured):

| Kind                  | Files | Why it is not deep                                                                                                           |
| --------------------- | ----: | ---------------------------------------------------------------------------------------------------------------------------- |
| asset                 |  1480 | binary pictures; nothing to parse                                                                                            |
| generated             |   479 | written by a script (`pnpm catalog:docs`, `pnpm catalog:snapshots`, `pnpm browser:capture`, the seller export, the lockfile) |
| doc                   |   382 | prose; read where a stage needs it                                                                                           |
| test                  |   365 | parsed for the dependency graph (who imports production code) and mapped in stage 2, not complexity-audited                  |
| tool                  |   138 | not shipped; script files parsed for the graph only                                                                          |
| config                |    64 | configuration; the three root build-config scripts are parsed for the graph                                                  |
| vendored              |    54 | agent and skill files copied from other repositories                                                                         |
| fixture               |    10 | test data and goldens                                                                                                        |
| production (5 of 386) |     5 | not TypeScript: `src/styles.css`, `index.html`, three SQL migrations; counted by lines, read in stage 2                      |

Graph nodes are wider than the deep set on purpose: 861 nodes = 381 production files plus
358 test, 119 tool and 3 config script files, parsed only so the graph shows who uses production code.
Script files under `.claude/` are not nodes.

## 6. Counting rules

The rules below are copied verbatim from the `method` fields of `data/metrics.json` and
`data/dependency-graph.json`, which the generator writes from its own constants.

### 6.1 Parser

> ts.createSourceFile per file (ScriptTarget.Latest, setParentNodes), syntax only: no type checker, no program. .tsx is parsed as TSX, .ts/.mts as TS, .mjs/.js as JS.

### 6.2 Lines

> loc = number of lines of the file at the audited commit (a trailing newline does not start a line).

> lloc = lines holding at least one non-whitespace character of a syntax token (leaves of node.getChildren(), JSDoc nodes skipped). Comment-only and blank lines are not counted; every non-blank line of a multi-line template literal or JSX text is counted.

### 6.3 Functions, cyclomatic and cognitive complexity, nesting, function length

> A function is a FunctionDeclaration, FunctionExpression, ArrowFunction, MethodDeclaration, Constructor, GetAccessor or SetAccessor with a body. Each is measured alone: a nested function is its own function and adds nothing to the function around it. Code outside any function is measured as the pseudo-function "(module)", which counts in the complexity sums and maxima but not in `functions` or `longestFunction`.

> Per function: 1 + one for each if, conditional expression (?:), for, for-in, for-of, while, do, case clause (not default), catch clause, and each &&, ||, ??, &&=, ||=, ??= operator. Optional chaining is not counted. cyclomaticMax is the largest function value of the file, cyclomaticSum the sum over its functions and "(module)".

> Approximation of SonarSource cognitive complexity, per function: +1 plus the current nesting level for if, ?:, switch, for/for-in/for-of, while, do and catch; +1 (no nesting penalty) for each else-if and each else; +1 for each run of the same logical operator (&&, ||, ??) in a logical expression; +1 for a labelled break or continue. Nesting grows inside the bodies of if/else, ?: branches, switch, loops and catch. Deviations from the Sonar rules: a nested function starts at nesting 0 and is scored on its own instead of adding to its parent; recursion is not detected; parentheses start a new operator run.

> nestingMax = deepest nesting of control-flow statements inside one function: if (an else-if stays on the level of its if), for/for-in/for-of, while, do, switch and try (catch and finally are on the level of the try). Conditional expressions and nested functions do not add a level.

> Lines from the first token of the function to its last (inclusive). The name is the declared name, else the variable or property it is assigned to, else "(callback of <callee>)", else "(anonymous)".

> The 50 functions with the highest cyclomatic and cognitive complexity over all deep production files; "(module)" code is not a function.

### 6.4 Symbols

> Top-level statements of each deep production file. kind: function | hook | component | class | const | variable (let/var) | type | interface | enum | namespace | re-export. A function declaration, or a const whose initialiser is an arrow/function expression, is a "hook" when its name matches /^use[A-Z0-9]/; else a "component" when the file is .tsx, the name is PascalCase and the function body contains JSX; else a "function". A PascalCase const in a .tsx file initialised by a call to memo, forwardRef or lazy (optionally React.x) is a "component". `export { a as b }` lists the local declaration under the exported name with `localName`; `export … from` and `export *` are kind "re-export" with `from`; a re-exported import binding is "re-export"; `export default <expr>` is named "default". `internal` holds the top-level declarations that are not exported (imports are not symbols).

### 6.5 Inventory

> data/file-inventory.json: kind, layer, domain and exclusionReason come from path rules in tools/architecture-audit/classify.mjs (CLAUDE.md "Repository layout", .prettierignore). domain is the sub-directory under the layer, or for flat folders the first camel-case word of the file name (a naming heuristic). loc is null for binary files; bytes is the blob size.

### 6.6 Fan-in, fan-out, churn, hotspots

> fanIn and fanOut are copied from data/dependency-graph.json (distinct files, every edge kind; see its `method`).

> churn = commits that changed the file, churnAdded/churnDeleted = lines, from one `git log --numstat --no-renames <baseline>`. Merge commits list no files; renames are not followed (a renamed file starts at 0); shallow-boundary commits are excluded.

> score = churn (commits) × cyclomaticSum of the file; the 40 highest are listed.

### 6.7 Dependency graph: edges, resolution, nodes, fan, cycles, depth

> Edges come from the syntax tree of every node file at the audited commit (TypeScript compiler API, no type checker): import declarations, `export … from`, `import x = require()`, `import("…")` type nodes, `import()` calls with a literal argument, `import.meta.glob` (patterns expanded against the tracked files of the commit) and `new URL("./file", import.meta.url)` (a worker or asset URL, recorded as dynamic with `via`). kind: "type" for `import type`/`export type`, type-only specifiers and import() types; "dynamic" for import() calls, non-eager globs and import.meta.url URLs; "static" for everything else, side-effect imports and eager globs included. A declaration that mixes value and `type` specifiers gives one static and one type edge. One edge per (from, to, kind); `symbols` are the imported names ("default", "*" for a namespace or whole module), `line` the first importing line, `via` any special form. Resolution: a query suffix (?raw, ?url, ?worker…) is dropped and kept in `via`; a relative specifier is tried as written, then with .ts, .tsx, .mts, .mjs, .js, .json, then /index.ts, /index.tsx, /index.mjs, /index.js, and a .js/.mjs specifier is tried as .ts/.tsx/.mts; `@furniture-builder/<pkg>[/sub]` is resolved through the `exports` of packages/<pkg>/package.json at the commit; anything else is an external package (`to` = package name, `node:` and Deno `npm:` prefixes kept, versions dropped). `target`: "file" = a node, "resource" = a tracked file that is not a node (CSS, JSON, markdown), "external". Relative specifiers that match no tracked file are listed in `unresolved`, not in `edges` (today only `new URL("../dir/", import.meta.url)` in tests, which names a folder). Nodes: every deep production file (scope "production") plus the test, tool, script and build-config script files (.ts, .tsx, .mts, .mjs, .js outside .claude/), which are parsed only so that the graph shows who uses production code. fanIn = distinct production files with an edge of any kind to the node; fanInValue = the same over static and dynamic edges only; fanInTests = distinct non-production node files importing it. fanOut = distinct node files the node imports (any kind); fanOutValue = static and dynamic only; fanOutExternal = distinct external packages. cycles = strongly connected components with more than one node (Tarjan) over production nodes and their static and dynamic edges; cyclesStaticOnly leaves dynamic edges out; cyclesWithTypes adds type edges. Each component and the list are sorted by path. depth = length in edges of the longest chain below a production node in the condensation of the static+dynamic production graph (a file that imports no production file has depth 0; the members of a cycle share one depth). `packages` aggregates production file edges by layer and by directory.

## 7. What depends on the environment

> `tools`, `bundle` and `duplication` are measured on the machine and working tree that ran the script (bundle and duplication only with --with-build) and are carried over unchanged by later runs; --verify does not recompute them. Churn (`churn`, `churnAdded`, `churnDeleted` per file, `hotspots`, `method.history`) is carried over the same way, because it depends on how much history the clone holds; it is measured on the first run and with --with-history, over the window recorded in `method.history`.

| Section       | Depends on                                         | State in the data (measured)                                                                 |
| ------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `tools`       | the machine                                        | the versions in section 3                                                                    |
| `bundle`      | Node, the installed `node_modules`, the working tree | `pnpm build (tsc -b && vite build)`; `workingTreeMatchesBaseline` = true                            |
| `duplication` | the working tree, `scripts/dups.py`                | `pnpm dups (python3 -I scripts/dups.py)`; `workingTreeMatchesBaseline` = true                               |
| churn         | how much history the clone holds                   | full history: 1 776 commits reachable from the baseline, all counted, 0 boundary commits excluded, oldest 2026-10-10 |

- The bundle check that ties the build to the commit is recorded in the data: `git diff --quiet ddd58af97be690e57ab149caecd7488cc2e07fe9 -- src packages public index.html vite.config.ts csp.ts package.json pnpm-lock.yaml tsconfig.app.json`.
- The bundle is the audit build, not the deployed build: it ran without the `VITE_SUPABASE_URL` and
  `VITE_SUPABASE_ANON_KEY` variables that `.github/workflows/deploy.yml:55` and `.github/workflows/deploy.yml:56`
  set, so the Supabase client chunk is absent ([limitations.md](limitations.md), L32).
- History window (measured). The first run was on a shallow clone (`git rev-parse --is-shallow-repository` = true;
  253 commits reachable, oldest 2026-11-23). On 2026-12-05 `git fetch --unshallow origin main` succeeded, and
  `node tools/architecture-audit/run.mjs --with-history` recomputed churn from the full history. `churn()` in
  `tools/architecture-audit/git.mjs` runs `git log --numstat --no-renames <baseline commit>`, so it counts the
  commits reachable from the audited commit, not from the branch head: 1 776, the oldest dated 2026-10-10. The
  audit branch itself has 1 796 (`git rev-list --count HEAD`); its 20 extra commits are not counted.

### 7.1 What `--verify` covers

Read from `tools/architecture-audit/run.mjs` (lines of the audit branch: the header at lines 9 to 23, the churn
choice at line 382, the environment sections at line 601, the manifest at line 681).

| Part of the data                                                                                                                                                                                                  | `--verify`                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `baseline.json`                                                                                                                                                                                                   | read back from the stored file (the commit is resolved once, then reused); compared with itself |
| `file-inventory.json`, `symbol-inventory.json`, `dependency-graph.json`                                                                                                                                           | recomputed from `git ls-tree` and `git cat-file` of the commit; compared                        |
| `metrics.json`: per-file `loc`, `lloc`, `functions`, the cyclomatic, cognitive, nesting and longest-function fields, `fanIn`, `fanOut`; `totals`; `topFunctions`; `method` except `method.history`; `unavailable` | recomputed; compared                                                                            |
| `metrics.json`: per-file `churn`, `churnAdded`, `churnDeleted`; `hotspots` (score = stored churn × recomputed cyclomatic sum); `method.history`                                                                   | carried over from the stored file; not verified                                                 |
| `metrics.json`: `tools`, `bundle`, `duplication`                                                                                                                                                                  | carried over from the stored file; not verified                                                 |
| `coverage-manifest.json`: `discovered`, `inventoried`, `deep`, `unanalyzed`                                                                                                                                       | recomputed; compared                                                                            |
| `coverage-manifest.json`: `analyzed` (and `complete`, which depends on it)                                                                                                                                        | carried over from the stored file; not verified                                                 |

- `--verify` therefore passes at any history depth: it never recomputes churn. `run.mjs --verify --with-history`
  does recompute churn from the history the clone holds and compares it (run on 2026-12-05 on the full history:
  `verify: OK`); on a shallow clone that combined run would differ from the stored full-history numbers.
- `bundle` and `duplication` can only be measured again (`--with-build`), which overwrites them; no mode compares
  them. `tools` is measured again by every writing run.

## 8. What was not measured, and why

From `data/metrics.json` `unavailable` (verbatim):

| Metric                         | Reason                                                                                                                                               |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| per-module bundle contribution | no bundle analyser is in the repository; only chunk-level file sizes are recorded (`bundle`)                                                         |
| recalculation frequency        | needs a runtime trace of buildModel() and store selectors in a browser; not allowed in this audit                                                    |
| render frequency               | needs a browser run with a React profiler; no browser run is allowed in this audit, and static analysis cannot count renders                         |
| test coverage %                | no coverage provider is installed (package.json has no @vitest/coverage-* dependency) and nothing may be installed for the audit                     |
| type-aware call graph          | the script parses syntax only (no type checker), so symbol edges stop at imported names; calls through objects, props and the store are not followed |

Recorded in the repository and not re-run by this audit (added in review pass 4): one timing of a project edit
(`docs/backlog.md:489`, N435, with the harness `tests/project-edit-time.test.ts:26`) and one precache size
(`tests/precache.test.ts:15`). They are quoted in [modules/store.md](modules/store.md) (ST-03) and
[complexity-metrics.md](complexity-metrics.md) (section 7.2) as the repository's figures; they do not change the
table above, which lists what this audit's own tooling could not measure.

Also outside stage 1, by design:

- **Runtime behaviour.** No browser was run. Store subscriptions, events, callbacks and initialisation order are read
  from source in stage 2; they are not in the import graph.
- **Type-level facts.** The parser has no type checker: an edge exists because a file names a module, not because a
  call resolves to a function.
- **Coupling and cohesion indices** (requirement 11) are reported only as fan-in, fan-out, cycles and depth; no
  cohesion metric (such as LCOM) was computed, because the code is module- and function-based and no in-repo tool
  defines one. Not measured.
- **Coupling kinds an import graph cannot show** (requirement 5): cross-feature dependencies, dependency-inversion
  violations, temporal coupling, callback propagation, event-driven communication, implicit behavioural contracts
  and the transitive impact of the hotspots. Stage 1 has no data for them; they are assigned to stage 3, batch S3-A
  (`editor-splitability.md`, section "Coupling kinds", planned) ([limitations.md](limitations.md), L33).
- **Quality of the analysis.** `tools/architecture-audit/check.py:137` checks links and citations, and
  `tools/architecture-audit/check.py:158` a minimum number of citations; neither judges whether a statement is right.

## 9. How the stage 1 documents were written

Every table in [repository-inventory.md](repository-inventory.md), [dependency-analysis.md](dependency-analysis.md)
and [complexity-metrics.md](complexity-metrics.md) was printed by a `python3 -I` script that reads the JSON files
and formats the rows. Those scripts were scratch files and were not kept, so the tables cannot be regenerated by a
script of the package, and the statement that no number was typed by hand cannot be checked from the package.
Review pass 1 sampled about 40 numbers against the JSON and found no mismatch ([review/pass-1.md](review/pass-1.md)).
Three measured claims come from one-off commands and are in no script either: the 294-file static closure of
`src/ui/App.tsx`, the cycle components without the two type-only imports, and the `grep` of `dist/`.
The corrections of 2026-12-05 (the churn tables of [complexity-metrics.md](complexity-metrics.md), the merge-commit
count, the duplication run on `packages` and `supabase`) were produced the same way, by one-off `python3 -I` scripts
and commands that are named next to the numbers. Import lines cited as closing a cycle were read with
`git show <commit>:<path> | sed -n '<line>p'`. Claims about rules were checked against `eslint.config.js`,
`tests/core-boundary.test.ts` and `docs/architecture.md` at the commit.
