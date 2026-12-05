# Dependency analysis

Stage 1 of the architecture audit. Audited commit `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Source of every number:
[data/dependency-graph.json](data/dependency-graph.json), queried with `python3 -I` scripts; the edge rules are in
[methodology.md](methodology.md#67-dependency-graph-edges-resolution-nodes-fan-cycles-depth). Import lines were read
at the commit with `git show <commit>:<path> | sed -n '<line>p'`.

**Scope: static structure only.** This document covers what one file names in an `import`, `export … from`,
`import()` or `import.meta` expression. It says nothing about runtime behavioural coupling: store subscriptions,
events, callbacks passed as props, module-level state and initialisation order are not in the import graph. They
are analysed from source in the stage 2 documents ([editor-state-map.md](editor-state-map.md),
[modules/store.md](modules/store.md), the `flows/` files). A file with low fan-in can still be a runtime hub.

Labels: **measured** = computed from the data file; **verified by reading** = the cited lines were read at the
commit; **theoretical** = reasoning, not observed.

## 1. Summary

- 861 nodes: 381 production files and 480 test, tool and config script files that are parsed only to show who
  uses production code. 5 497 edges (measured).
- Between production files: 1 851 static, 682 type-only and 26 dynamic edges. No production file
  imports a non-production file (`summary.productionImportsNonProduction` is empty).
- Value cycles (static and dynamic edges): 4. Three are in `src/core` (5, 3 and 5 files) and survive
  without dynamic edges; one is a lazy-chunk pair in `src/ui`. With type-only edges added the three core cycles
  merge into one component of 16 files, which is exactly the group the repository's own cycle guard allows
  (`tests/core-boundary.test.ts:300`).
- Layer rules: no edge violates a rule that `eslint.config.js` or `tests/core-boundary.test.ts` states (section 8).
  Six observations concern edges that no rule covers, or documentation that no longer matches the code.
- Longest dependency chain: depth 34, from `src/main.tsx` down to a Russian text table (section 10).

## 2. Graph levels

The data file holds the graph at five levels. Section numbers say where each is read.

| Level               | Where in `data/dependency-graph.json`                             | Size (measured)                            | Section     |
| ------------------- | ----------------------------------------------------------------- | ------------------------------------------ | ----------- |
| Repository (layers) | `packages.byLayer` (`groups`, `edges`, `cycles`)                  | 11 layers, 28 layer pairs with an edge     | 3, 8        |
| Package             | derived from the file edges (app, two packages, backend function) | 4 units, 2 cross-unit pairs                | 4           |
| Directory (module)  | `packages.byDirectory`                                            | 19 directories, 63 directory pairs         | 5           |
| File                | `nodes`, `edges`                                                  | 861 nodes, 5 497 edges                     | 6, 7, 9, 10 |
| Symbol              | `edges[].symbols`, `data/symbol-inventory.json`                   | 2 222 distinct (file, imported name) pairs | 2.2         |

### 2.1 Edge counts by kind

All 861 nodes:

| From scope | Nodes | static |  type | dynamic | Total | to a node file | to an external package | to a resource |
| ---------- | ----: | -----: | ----: | ------: | ----: | -------------: | ---------------------: | ------------: |
| production |   381 |  2 029 |   733 |      28 | 2 790 |          2 559 |                    228 |             3 |
| test       |   358 |  1 888 |   305 |     203 | 2 396 |          1 697 |                    691 |             8 |
| tool       |   119 |    297 |     0 |       3 |   300 |            174 |                    124 |             2 |
| config     |     3 |     10 |     1 |       0 |    11 |              2 |                      9 |             0 |
| **Total**  |   861 |  4 224 | 1 039 |     234 | 5 497 |          4 432 |                  1 052 |            13 |

Edges that start in a production file:

| Kind      | to a production file | to an external package | to a resource | Total |
| --------- | -------------------: | ---------------------: | ------------: | ----: |
| static    |                1 851 |                    176 |             2 | 2 029 |
| type      |                  682 |                     51 |             0 |   733 |
| dynamic   |                   26 |                      1 |             1 |    28 |
| **Total** |                2 559 |                    228 |             3 | 2 790 |

Why the three kinds are kept apart:

- A **static** edge is a value import evaluated at module load. It decides what lands in the same chunk, the order
  modules initialise in, and whether a cycle can produce an undefined binding at load time.
- A **type** edge (`import type`, a `type` specifier, an `import("…")` type) is erased by the compiler. It costs
  nothing at run time and cannot break initialisation, but it still means one file cannot be read, moved or
  type-checked without the other. 682 of the 2 559 production-to-production edges (27 %) are type-only.
- A **dynamic** edge (`import()`, a non-eager glob, a worker URL) is a lazy-chunk boundary: the target loads when the
  expression runs. A cycle closed only by a dynamic edge is not an initialisation hazard.

`src/core/types.ts` shows the difference: fan-in 158, of which 2 are value imports (it only re-exports types,
`docs/architecture.md:81`).

### 2.2 Symbol level

Each edge lists the names it imports (`symbols`; `default`, or `*` for a namespace or whole-module import). The data
supports "which files import this exported name". It does not hold calls: the parser has no type checker, so use
through an object, a prop or the store is not followed (`data/metrics.json` `unavailable`: type-aware call graph).
The 20 most imported names, production importers only (measured):

| Symbol           | Exported at                      | Kind      | Importing production files |
| ---------------- | -------------------------------- | --------- | -------------------------: |
| `t`              | `packages/i18n/src/index.ts:122` | function  |                        197 |
| `useDesign`      | `src/store/designStore.ts:140`   | const     |                         83 |
| `Design`         | `src/core/types.ts:59`           | re-export |                         72 |
| `tr`             | `packages/i18n/src/index.ts:195` | function  |                         60 |
| `Icon`           | `src/ui/icons.tsx:73`            | component |                         60 |
| `Mm`             | `src/core/types.ts:7`            | re-export |                         50 |
| `Project`        | `src/core/projectDoc.ts:385`     | interface |                         46 |
| `newId`          | `src/core/design.ts:28`          | function  |                         43 |
| `Material`       | `src/core/types.ts:8`            | re-export |                         43 |
| `Box`            | `src/core/types.ts:7`            | re-export |                         42 |
| `Diagnostic`     | `src/core/types.ts:22`           | re-export |                         33 |
| `useUi`          | `src/store/uiStore.ts:111`       | const     |                         32 |
| `Room`           | `src/core/room.ts:48`            | interface |                         31 |
| `Panel`          | `src/core/types.ts:23`           | re-export |                         31 |
| `InfoTip`        | `src/ui/controls.tsx:519`        | component |                         30 |
| `ProjectItem`    | `src/core/projectDoc.ts:35`      | interface |                         29 |
| `FurnitureModel` | `src/core/types.ts:23`           | re-export |                         23 |
| `askConfirm`     | `src/ui/Confirm.tsx:10`          | function  |                         23 |
| `writeLocal`     | `src/persist/localPrefs.ts:17`   | function  |                         21 |
| `Dialog`         | `src/ui/Dialogs.tsx:44`          | re-export |                         21 |

`t` is the translation function; its count shows that the i18n package is a compile-time dependency of more than half of the
production files (see fan-in, section 7).

### 2.3 What has no edge: unresolved specifiers and the resolver fallback

`unresolved` in the data holds 4 entries (measured). All four are `new URL('…', import.meta.url)` in tests, naming a
folder, which the graph cannot express as an edge (lines verified by reading):

| Test                                | Specifier            | What it names                              |
| ----------------------------------- | -------------------- | ------------------------------------------ |
| `tests/diagnostic-codes.test.ts:16` | `../src/`            | the whole `src` folder                     |
| `tests/network-boundary.test.ts:11` | `../src`             | the whole `src` folder                     |
| `tests/store-locations.test.ts:14`  | `../src`             | the whole `src` folder                     |
| `tests/snapshots.test.ts:12`        | `../public/catalog/` | the catalog pictures, no production source |

Consequence: the three `src` tests read production files without importing them, so `fanInTests` undercounts for
every file they read, and a file with `fanInTests` 0 may still be covered by one of them. Which files each test
reads was not traced in stage 1 (not measured); the testing audit must read these tests before it calls a file
untested ([limitations.md](limitations.md), L34).

The resolver has a silent fallback (verified by reading `tools/architecture-audit/graph.mjs`, lines 54 to 81 of the
audit branch): a specifier that is not relative and not a known workspace package becomes an external package and
is never listed in `unresolved`. A mistyped package name or a path alias would be counted as an external package.
The 16 external packages of production files (section 11) were compared with `package.json` in review pass 1 and
nothing unexpected was found ([limitations.md](limitations.md), L35).

## 3. Repository level: layers

Cells are `static/type/dynamic` edge counts between production files of two layers; a dot means no edge. The diagonal,
in parentheses, counts edges inside the layer. Rows import columns (measured).

| from ↓ / to →       | app     | ui         | viewer   | store    | persist  | online  | shared | core        | i18n     | nesting | backend |
| ------------------- | ------- | ---------- | -------- | -------- | -------- | ------- | ------ | ----------- | -------- | ------- | ------- |
| **app**             | (1/0/0) | 1/0/1      | ·        | 3/0/0    | ·        | ·       | ·      | ·           | 3/0/0    | ·       | ·       |
| **ui**              | 1/0/0   | (371/13/7) | 2/2/4    | 214/17/1 | 25/3/3   | 0/0/2   | 6/4/0  | 235/146/0   | 101/5/0  | 2/5/0   | ·       |
| **viewer**          | ·       | ·          | (40/8/2) | 30/1/0   | ·        | ·       | 5/1/0  | 37/19/0     | 8/0/0    | ·       | ·       |
| **store**           | ·       | ·          | ·        | (35/6/0) | 19/3/0   | 0/0/1   | ·      | 77/64/0     | 11/0/0   | 0/1/0   | ·       |
| **persist**         | ·       | ·          | ·        | ·        | (11/3/1) | ·       | ·      | 29/25/0     | 6/0/0    | ·       | ·       |
| **online**          | ·       | ·          | ·        | ·        | 2/1/0    | (3/0/1) | ·      | 7/6/0       | 3/0/0    | ·       | ·       |
| **shared**          | ·       | ·          | ·        | ·        | ·        | ·       | ·      | ·           | ·        | ·       | ·       |
| **core**            | ·       | ·          | ·        | ·        | ·        | ·       | ·      | (443/328/0) | 85/7/0   | 2/5/0   | ·       |
| **package:i18n**    | ·       | ·          | ·        | ·        | ·        | ·       | ·      | ·           | (27/4/2) | ·       | ·       |
| **package:nesting** | ·       | ·          | ·        | ·        | ·        | ·       | ·      | ·           | ·        | (5/4/1) | ·       |
| **backend**         | ·       | ·          | ·        | ·        | ·        | ·       | ·      | ·           | ·        | ·       | (1/1/0) |

The same as a list (the 28 layer pairs of `packages.byLayer.edges`):

| From    | To              | static | type | dynamic |
| ------- | --------------- | -----: | ---: | ------: |
| app     | ui              |      1 |    0 |       1 |
| app     | store           |      3 |    0 |       0 |
| app     | package:i18n    |      3 |    0 |       0 |
| ui      | app             |      1 |    0 |       0 |
| ui      | viewer          |      2 |    2 |       4 |
| ui      | store           |    214 |   17 |       1 |
| ui      | persist         |     25 |    3 |       3 |
| ui      | online          |      0 |    0 |       2 |
| ui      | shared          |      6 |    4 |       0 |
| ui      | core            |    235 |  146 |       0 |
| ui      | package:i18n    |    101 |    5 |       0 |
| ui      | package:nesting |      2 |    5 |       0 |
| viewer  | store           |     30 |    1 |       0 |
| viewer  | shared          |      5 |    1 |       0 |
| viewer  | core            |     37 |   19 |       0 |
| viewer  | package:i18n    |      8 |    0 |       0 |
| store   | persist         |     19 |    3 |       0 |
| store   | online          |      0 |    0 |       1 |
| store   | core            |     77 |   64 |       0 |
| store   | package:i18n    |     11 |    0 |       0 |
| store   | package:nesting |      0 |    1 |       0 |
| persist | core            |     29 |   25 |       0 |
| persist | package:i18n    |      6 |    0 |       0 |
| online  | persist         |      2 |    1 |       0 |
| online  | core            |      7 |    6 |       0 |
| online  | package:i18n    |      3 |    0 |       0 |
| core    | package:i18n    |     85 |    7 |       0 |
| core    | package:nesting |      2 |    5 |       0 |

Reading (measured):

- `core`, `shared` and the two packages import no application layer. `core` imports only the two packages.
- `backend` (the Supabase function) has no edge to or from any other layer: it is a separate program.
- Layer-level cycle: `app` ↔ `ui` (`packages.byLayer.cycles`). `src/main.tsx:36` loads `src/ui/App.tsx`, and
  `src/ui/shell/LanguageMenu.tsx:11` imports two storage-key constants from `src/langInit.ts`. No rule forbids it
  (observation O-4).
- `ui` is the only layer that imports every other application layer.

## 4. Package level

The workspace has two packages besides the app (`@furniture-builder/i18n` and `@furniture-builder/nesting`); the Supabase function is deployed apart.

| From                       | To                         | static | type | dynamic |
| -------------------------- | -------------------------- | -----: | ---: | ------: |
| @furniture-builder/i18n    | @furniture-builder/i18n    |     27 |    4 |       2 |
| @furniture-builder/nesting | @furniture-builder/nesting |      5 |    4 |       1 |
| app (src/)                 | @furniture-builder/i18n    |    217 |   12 |       0 |
| app (src/)                 | @furniture-builder/nesting |      4 |   11 |       0 |
| app (src/)                 | app (src/)                 |  1 597 |  650 |      23 |
| supabase function          | supabase function          |      1 |    1 |       0 |

Both packages have no outgoing edge to the app and no external import (measured: `packages.byLayer.groups` lists no
external for them). The app reaches them through their `exports` (`@furniture-builder/i18n`, `…/print`, `…/ru/*`,
`@furniture-builder/nesting`, `…/client`); the graph shows the resolved file, not the specifier. One edge reaches a
single Russian table from core: `src/core/catalog/printName.ts:7` imports `@furniture-builder/i18n/ru/data-catalog`
statically (observation O-6).

## 5. Directory (module) level

All 63 directory pairs with at least one edge between production files (measured, `packages.byDirectory.edges`):

| From                      | To                        | static | type | dynamic |
| ------------------------- | ------------------------- | -----: | ---: | ------: |
| `packages/i18n/src`       | `packages/i18n/src/ru`    |      0 |    1 |       1 |
| `src`                     | `packages/i18n/src`       |      3 |    0 |       0 |
| `src`                     | `src/store`               |      3 |    0 |       0 |
| `src`                     | `src/ui`                  |      1 |    0 |       1 |
| `src/core`                | `packages/i18n/src`       |     79 |    6 |       0 |
| `src/core`                | `packages/nesting/src`    |      1 |    3 |       0 |
| `src/core`                | `src/core/catalog`        |     12 |    6 |       0 |
| `src/core`                | `src/core/nesting`        |      2 |    2 |       0 |
| `src/core`                | `src/core/sellers`        |      1 |    1 |       0 |
| `src/core/catalog`        | `packages/i18n/src`       |      3 |    0 |       0 |
| `src/core/catalog`        | `packages/i18n/src/ru`    |      1 |    0 |       0 |
| `src/core/catalog`        | `src/core`                |     18 |   16 |       0 |
| `src/core/catalog/brands` | `src/core`                |      1 |    1 |       0 |
| `src/core/nesting`        | `packages/nesting/src`    |      1 |    2 |       0 |
| `src/core/nesting`        | `src/core`                |      2 |    3 |       0 |
| `src/core/sellers`        | `src/core`                |      3 |    3 |       0 |
| `src/core/wizard`         | `packages/i18n/src`       |      2 |    1 |       0 |
| `src/core/wizard`         | `src/core`                |      7 |    4 |       0 |
| `src/core/wizard`         | `src/core/catalog`        |      1 |    0 |       0 |
| `src/online`              | `packages/i18n/src`       |      3 |    0 |       0 |
| `src/online`              | `src/core`                |      6 |    5 |       0 |
| `src/online`              | `src/core/catalog`        |      1 |    1 |       0 |
| `src/online`              | `src/persist`             |      2 |    1 |       0 |
| `src/persist`             | `packages/i18n/src`       |      6 |    0 |       0 |
| `src/persist`             | `src/core`                |     27 |   23 |       0 |
| `src/persist`             | `src/core/catalog`        |      2 |    2 |       0 |
| `src/store`               | `packages/i18n/src`       |     11 |    0 |       0 |
| `src/store`               | `packages/nesting/src`    |      0 |    1 |       0 |
| `src/store`               | `src/core`                |     71 |   57 |       0 |
| `src/store`               | `src/core/catalog`        |      3 |    6 |       0 |
| `src/store`               | `src/core/nesting`        |      1 |    0 |       0 |
| `src/store`               | `src/core/sellers`        |      2 |    0 |       0 |
| `src/store`               | `src/core/wizard`         |      0 |    1 |       0 |
| `src/store`               | `src/online`              |      0 |    0 |       1 |
| `src/store`               | `src/persist`             |     19 |    3 |       0 |
| `src/ui`                  | `packages/i18n/src`       |     89 |    2 |       0 |
| `src/ui`                  | `packages/nesting/src`    |      2 |    5 |       0 |
| `src/ui`                  | `src/core`                |    187 |  117 |       0 |
| `src/ui`                  | `src/core/catalog`        |     21 |   11 |       0 |
| `src/ui`                  | `src/core/catalog/brands` |      1 |    0 |       0 |
| `src/ui`                  | `src/core/nesting`        |      3 |    0 |       0 |
| `src/ui`                  | `src/core/sellers`        |      5 |    7 |       0 |
| `src/ui`                  | `src/core/wizard`         |      7 |    7 |       0 |
| `src/ui`                  | `src/online`              |      0 |    0 |       2 |
| `src/ui`                  | `src/persist`             |     19 |    3 |       3 |
| `src/ui`                  | `src/shared`              |      6 |    4 |       0 |
| `src/ui`                  | `src/store`               |    176 |   13 |       1 |
| `src/ui`                  | `src/ui/info`             |      2 |    2 |       0 |
| `src/ui`                  | `src/ui/shell`            |     15 |    1 |       0 |
| `src/ui`                  | `src/viewer`              |      2 |    2 |       3 |
| `src/ui/info`             | `packages/i18n/src`       |      0 |    1 |       0 |
| `src/ui/shell`            | `packages/i18n/src`       |     12 |    2 |       0 |
| `src/ui/shell`            | `src`                     |      1 |    0 |       0 |
| `src/ui/shell`            | `src/core`                |      9 |    4 |       0 |
| `src/ui/shell`            | `src/core/catalog`        |      2 |    0 |       0 |
| `src/ui/shell`            | `src/persist`             |      6 |    0 |       0 |
| `src/ui/shell`            | `src/store`               |     38 |    4 |       0 |
| `src/ui/shell`            | `src/ui`                  |     47 |    4 |       0 |
| `src/ui/shell`            | `src/viewer`              |      0 |    0 |       1 |
| `src/viewer`              | `packages/i18n/src`       |      8 |    0 |       0 |
| `src/viewer`              | `src/core`                |     37 |   19 |       0 |
| `src/viewer`              | `src/shared`              |      5 |    1 |       0 |
| `src/viewer`              | `src/store`               |     30 |    1 |       0 |

Directory-level cycles (`packages.byDirectory.cycles`, measured):

- `src` ↔ `src/ui` ↔ `src/ui/shell`: the `app` ↔ `ui` cycle above, plus the two-way traffic between `src/ui/` and
  `src/ui/shell/` (15 static edges down, 47 static edges back up). `src/ui/shell/` is not a layer below `src/ui/`: it
  composes the components that sit beside it.
- `src/core` ↔ `src/core/catalog` ↔ `src/core/nesting` ↔ `src/core/sellers`: each sub-folder imports the flat core
  files and is imported by them. `src/core/wizard/` and `src/core/catalog/brands/` are imported only from outside
  core and are not in the cycle.

Sub-folders of `src/core` and `src/ui` are therefore naming groups, not modules with a one-way dependency
(measured; consistent with `docs/architecture.md:97`, which says the grouping comes from file names).

## 6. File level: cycles

`cycles` are strongly connected components with more than one production file (Tarjan), computed three ways.

| Set (field)        | Edges used              | Components | Files |
| ------------------ | ----------------------- | ---------: | ----: |
| `cyclesStaticOnly` | static                  |          3 |    13 |
| `cycles`           | static + dynamic        |          4 |    15 |
| `cyclesWithTypes`  | static + dynamic + type |          4 |    23 |

### 6.1 Value cycle A — move and selection (5 files, `src/core`)

Members: `arrange.ts`, `connections.ts`, `groupMove.ts`, `projectMove.ts`, `selection.ts`.
Every edge inside the component (measured; lines verified by reading):

| Import line                  | Imports from     | Kind   | Names                                                                                                                                                                |
| ---------------------------- | ---------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/arrange.ts:9`      | `projectMove.ts` | static | LOCKED_HINT, TURN_LOCKED_HINT, boundsOf, carriedBy, mirroredRotation, moveBlocked, pieceName, quarterTurn, resolvePlacements, rotationOf, splitRotation, turnBlocked |
| `src/core/arrange.ts:9`      | `projectMove.ts` | type   | MoveResult                                                                                                                                                           |
| `src/core/arrange.ts:27`     | `groupMove.ts`   | static | withGroups                                                                                                                                                           |
| `src/core/connections.ts:13` | `groupMove.ts`   | static | carryGroups                                                                                                                                                          |
| `src/core/connections.ts:14` | `selection.ts`   | static | groupOf                                                                                                                                                              |
| `src/core/connections.ts:15` | `projectMove.ts` | static | pieceName                                                                                                                                                            |
| `src/core/connections.ts:15` | `projectMove.ts` | type   | MoveResult                                                                                                                                                           |
| `src/core/groupMove.ts:9`    | `selection.ts`   | static | groupOf, movedTo                                                                                                                                                     |
| `src/core/groupMove.ts:10`   | `projectMove.ts` | static | moveBlocked, pieceName, resolvePlacements                                                                                                                            |
| `src/core/groupMove.ts:10`   | `projectMove.ts` | type   | MoveResult                                                                                                                                                           |
| `src/core/projectMove.ts:4`  | `connections.ts` | static | pruneConnections                                                                                                                                                     |
| `src/core/selection.ts:7`    | `arrange.ts`     | static | mirrorSet                                                                                                                                                            |
| `src/core/selection.ts:10`   | `projectMove.ts` | static | carriedBy, liftOff, moveBlocked, quarterTurn, resolvePlacements, turnBlocked                                                                                         |
| `src/core/selection.ts:10`   | `projectMove.ts` | type   | MoveResult                                                                                                                                                           |

Closing edges: `projectMove.ts` is imported by the other four and imports back only once, at
`src/core/projectMove.ts:4` (`pruneConnections` from `connections.ts`). `selection.ts` imports `arrange.ts`
(`src/core/selection.ts:7`) and `arrange.ts` reaches `selection.ts` back through `src/core/arrange.ts:27` →
`src/core/groupMove.ts:9`. Removing the single import at `src/core/projectMove.ts:4` would take `projectMove.ts`
out of the component (theoretical: derived from the edge list, not tried).

### 6.2 Value cycle B — placement and shared panels (3 files, `src/core`)

Members: `common.ts`, `projectPlace.ts`, `shared.ts`.

| Import line                   | Imports from      | Kind   | Names                        |
| ----------------------------- | ----------------- | ------ | ---------------------------- |
| `src/core/common.ts:9`        | `projectPlace.ts` | static | placeItem                    |
| `src/core/projectPlace.ts:18` | `common.ts`       | static | commonDesign, commonTopRole  |
| `src/core/projectPlace.ts:18` | `common.ts`       | type   | CommonBuild                  |
| `src/core/projectPlace.ts:19` | `shared.ts`       | static | sharedDesign, withSharedPins |
| `src/core/projectPlace.ts:19` | `shared.ts`       | type   | SharedBuild                  |
| `src/core/shared.ts:12`       | `projectPlace.ts` | static | placeItem                    |

Closing edges: `src/core/common.ts:9` and `src/core/shared.ts:12` import `placeItem` from `projectPlace.ts`, which
imports both back at `src/core/projectPlace.ts:18` and `src/core/projectPlace.ts:19`.

### 6.3 Value cycle C — project model, runs, profiles, worktops, variables (5 files, `src/core`)

Members: `projectModel.ts`, `projectProfiles.ts`, `projectRuns.ts`, `projectWorktops.ts`, `variables.ts`.

| Import line                      | Imports from         | Kind   | Names                                                                                            |
| -------------------------------- | -------------------- | ------ | ------------------------------------------------------------------------------------------------ |
| `src/core/projectModel.ts:2`     | `projectWorktops.ts` | static | planRuns, requestName, worktopJointChecks, worktopJointCuts                                      |
| `src/core/projectModel.ts:3`     | `projectProfiles.ts` | static | trimProfileChecks, worktopEdgeChecks                                                             |
| `src/core/projectModel.ts:9`     | `variables.ts`       | static | variableDiagnostics                                                                              |
| `src/core/projectModel.ts:23`    | `projectRuns.ts`     | static | applyRunHandles, cutoutChecks, cutoutOutlines, followUpPanel, plinthCovered, runPanel            |
| `src/core/projectProfiles.ts:20` | `projectRuns.ts`     | static | applyRunHandles, cutoutOutlines, plinthCovered, runPanel                                         |
| `src/core/projectProfiles.ts:20` | `projectRuns.ts`     | type   | CutoutOutline                                                                                    |
| `src/core/projectProfiles.ts:27` | `projectModel.ts`    | static | buildProjectModel, materialKey, runMaterial                                                      |
| `src/core/projectProfiles.ts:27` | `projectModel.ts`    | type   | ProjectModel                                                                                     |
| `src/core/projectProfiles.ts:29` | `projectWorktops.ts` | static | planRuns, requestName, runPartKey, runPartNames, worktopJointCuts                                |
| `src/core/projectRuns.ts:2`      | `projectWorktops.ts` | static | facesPlusX                                                                                       |
| `src/core/projectRuns.ts:3`      | `projectProfiles.ts` | static | trimSection, worktopEdgeOf, worktopFront                                                         |
| `src/core/projectWorktops.ts:4`  | `projectProfiles.ts` | static | planRepairFiller, profileBounds                                                                  |
| `src/core/projectWorktops.ts:15` | `projectRuns.ts`     | static | FILLER_MAX_GAP, RUN_MAX_HEIGHT, WORKTOP_OVERHANG, groupRunLegs, runFrame, spans, worktopMaterial |
| `src/core/projectWorktops.ts:32` | `projectModel.ts`    | static | materialKey                                                                                      |
| `src/core/variables.ts:22`       | `projectWorktops.ts` | static | requestName                                                                                      |

Closing edges: `projectModel.ts` imports the other four (`src/core/projectModel.ts:2`, `src/core/projectModel.ts:3`,
`src/core/projectModel.ts:9`, `src/core/projectModel.ts:23`) and is imported back at
`src/core/projectProfiles.ts:27` (`buildProjectModel`, `materialKey`, `runMaterial`) and
`src/core/projectWorktops.ts:32` (`materialKey`). `projectRuns.ts`, `projectProfiles.ts` and `projectWorktops.ts`
import each other in all six directions (`src/core/projectRuns.ts:2`, `src/core/projectRuns.ts:3`,
`src/core/projectProfiles.ts:20`, `src/core/projectProfiles.ts:29`, `src/core/projectWorktops.ts:4`,
`src/core/projectWorktops.ts:15`). `variables.ts` joins through one name: `src/core/variables.ts:22` imports
`requestName` from `projectWorktops.ts`.

### 6.4 Value cycle D — account dialog (2 files, `src/ui`), closed by a dynamic import

| Import line                   | Imports from        | Kind    | Names              |
| ----------------------------- | ------------------- | ------- | ------------------ |
| `src/ui/Account.tsx:208`      | `AccountDialog.tsx` | dynamic | (whole module)     |
| `src/ui/AccountDialog.tsx:25` | `Account.tsx`       | static  | initial, useOnline |

`src/ui/Account.tsx:208` loads the dialog lazily and `src/ui/AccountDialog.tsx:25` imports two names back. The
cycle is absent from `cyclesStaticOnly`: at run time the dialog chunk loads after `Account.tsx` has initialised, so
this is a chunk boundary, not an initialisation cycle (theoretical for the run-time order; the edge kinds are
measured).

### 6.5 Type-inclusive component — the project model as one unit (16 files, `src/core`)

Adding type-only edges merges A, B and C with 3 more files (`compat.ts`, `projectDoc.ts`, `sizeLock.ts`) into
one component: the 13 files of A, B and C plus those three.

Two type-only imports do the merging (measured: with them removed, the strongly connected components of the static
and type graph fall back to exactly A, B and C, and `projectDoc.ts`, `compat.ts` and `sizeLock.ts` are in no cycle;
lines verified by reading):

| Import line                 | Imports from     | Kind | Names                    |
| --------------------------- | ---------------- | ---- | ------------------------ |
| `src/core/projectDoc.ts:9`  | `variables.ts`   | type | Binding, ProjectVariable |
| `src/core/projectDoc.ts:11` | `connections.ts` | type | Connection               |

`projectDoc.ts` declares the project document and takes three types from two behaviour files that import
`projectDoc.ts` themselves. The other two extra files are on value paths between the cycles: `compat.ts` is imported
by `src/core/connections.ts:12` and imports `projectDoc.ts` (`src/core/compat.ts:20`); `sizeLock.ts` is imported by
`src/core/variables.ts:23` and imports `projectMove.ts` (`src/core/sizeLock.ts:9`). The full edge list of the
component (97 edges) is in the data file.

This component is the one group the repository allows: `tests/core-boundary.test.ts:300` lists the same 16 files
("the project model … is one unit", G-485, G-548) and `tests/core-boundary.test.ts:405` fails on any other static
cycle in `src/`. The guard treats value and type imports alike and ignores `import()`.

### 6.6 Type-inclusive cycles outside the guard

| Component | Closing edges (verified by reading) | Why the guard does not see it |
| --------- | ----------------------------------- | ----------------------------- |
| `index.ts`, `print.ts`, `warning-text.ts` | `packages/i18n/src/index.ts:15` (value: `WARNING_RO`), `packages/i18n/src/warning-text.ts:10` (type: `PrintKey`), `packages/i18n/src/print.ts:8` (value: `format`, type: `Params`) | the guard scans `src/` only (`tests/helpers/sourceFiles.ts:12`); `packages/` is outside it |
| `pathtrace.ts`, `pathtraceGpu.ts` | `src/viewer/pathtrace.ts:67` (dynamic `import()`), `src/viewer/pathtraceGpu.ts:3` (type: `RenderEngine`) | the guard does not count `import()` as an edge (`tests/core-boundary.test.ts:294`) |

Neither is a value cycle (both are absent from `cycles` computed without type edges, measured). The i18n one has no
value path back from `warning-text.ts`, so load order is unaffected (theoretical).

### 6.7 What `docs/architecture.md` says about these files

`docs/architecture.md:89` states that the project parts "import each other one way (Doc ← Place ← Move ← Runs ←
Model)". Measured: the 17 direct edges among those five files all point that way. The sentence leaves out that
`projectRuns.ts` and `projectModel.ts` are in value cycle C through `projectProfiles.ts` and `projectWorktops.ts`,
that `projectMove.ts` is in value cycle A and `projectPlace.ts` in value cycle B. As a description of the five
files alone it holds; as a description of the project model it is incomplete (observation O-1).

## 7. File level: fan-in and fan-out

Fan-in counts distinct production files that import the file (any edge kind); "of which value" leaves type-only
importers out; "test importers" counts non-production node files. Distribution over the 381 production files
(measured): median fan-in 2, median fan-out 4; 18 files have fan-in of 20 or more and 19 have fan-out of 20 or
more.

### 7.1 Top 25 by fan-in

|  # | File                         | Layer        | Fan-in | of which value | Test importers | Fan-out | Depth |
| -: | ---------------------------- | ------------ | -----: | -------------: | -------------: | ------: | ----: |
|  1 | `packages/i18n/src/index.ts` | package:i18n |    204 |            203 |             19 |       2 |     2 |
|  2 | `src/core/types.ts`          | core         |    158 |              2 |             99 |       6 |     1 |
|  3 | `src/store/designStore.ts`   | store        |     83 |             83 |            103 |      41 |    17 |
|  4 | `src/core/design.ts`         | core         |     75 |             75 |            154 |       9 |     4 |
|  5 | `src/ui/icons.tsx`           | ui           |     61 |             60 |              0 |       0 |     0 |
|  6 | `src/ui/controls.tsx`        | ui           |     54 |             54 |              4 |       5 |    20 |
|  7 | `src/core/projectDoc.ts`     | core         |     51 |             23 |              0 |      10 |     5 |
|  8 | `src/core/geometry.ts`       | core         |     44 |             44 |             11 |       1 |     0 |
|  9 | `src/core/room.ts`           | core         |     43 |             32 |             29 |       6 |     4 |
| 10 | `src/core/project.ts`        | core         |     39 |             27 |            125 |       8 |    14 |
| 11 | `src/store/uiStore.ts`       | store        |     32 |             32 |             14 |       4 |     3 |
| 12 | `src/store/libraryStore.ts`  | store        |     29 |             28 |              3 |      10 |    17 |
| 13 | `src/core/projectPlace.ts`   | core         |     28 |             20 |              0 |      12 |     8 |
| 14 | `src/ui/Confirm.tsx`         | ui           |     25 |             25 |              1 |       3 |     3 |
| 15 | `src/ui/Dialogs.tsx`         | ui           |     22 |             22 |              1 |      22 |    24 |
| 16 | `src/core/projectMove.ts`    | core         |     21 |             21 |              0 |       9 |    10 |
| 17 | `src/persist/localPrefs.ts`  | persist      |     21 |             21 |              1 |       0 |     0 |
| 18 | `src/core/build.ts`          | core         |     20 |             20 |             72 |      16 |     6 |
| 19 | `src/core/materials.ts`      | core         |     19 |             16 |             10 |       4 |     3 |
| 20 | `src/core/catalog/types.ts`  | core         |     18 |              8 |              0 |       4 |     3 |
| 21 | `src/core/catalog/index.ts`  | core         |     17 |             17 |             37 |       7 |     8 |
| 22 | `src/core/cutlist.ts`        | core         |     17 |             14 |             26 |       4 |     4 |
| 23 | `src/core/projectModel.ts`   | core         |     17 |             13 |              0 |      23 |    12 |
| 24 | `src/core/catalog/local.ts`  | core         |     16 |             10 |             12 |       5 |     5 |
| 25 | `packages/i18n/src/print.ts` | package:i18n |     15 |             14 |             21 |       3 |     3 |

Reading: two files are compile-time dependencies of a large share of the code — `packages/i18n/src/index.ts`
(204 of 381 production files, 54 %) and the type barrel `src/core/types.ts` (158 files, 2 by value). Among files
with behaviour, `src/store/designStore.ts` (83) and `src/core/design.ts` (75) are the hubs: a change to their exports
reaches the most files. Seven of the 25 are `src/ui` files used as a shared component kit (`icons.tsx`,
`controls.tsx`, `Confirm.tsx`, `Dialogs.tsx`) or `src/store` files; they are imported by value.

### 7.2 Top 25 by fan-out

|  # | File                            | Layer        | Fan-out | of which value | External packages | Fan-in | Depth |
| -: | ------------------------------- | ------------ | ------: | -------------: | ----------------: | -----: | ----: |
|  1 | `src/ui/Project.tsx`            | ui           |      59 |             57 |                 1 |      4 |    30 |
|  2 | `src/store/designStore.ts`      | store        |      41 |             40 |                 1 |     83 |    17 |
|  3 | `src/ui/RoomDrawings.tsx`       | ui           |      36 |             34 |                 1 |      1 |    27 |
|  4 | `src/viewer/ViewerScene.tsx`    | viewer       |      36 |             33 |                 5 |      1 |    21 |
|  5 | `src/ui/Inspector.tsx`          | ui           |      33 |             31 |                 1 |      4 |    28 |
|  6 | `src/ui/App.tsx`                | ui           |      30 |             29 |                 1 |      1 |    33 |
|  7 | `src/ui/CatalogPage.tsx`        | ui           |      28 |             27 |                 1 |      1 |    26 |
|  8 | `src/ui/shell/EditorWork.tsx`   | ui           |      26 |             25 |                 1 |      1 |    32 |
|  9 | `packages/i18n/src/ru/index.ts` | package:i18n |      24 |             24 |                 0 |      1 |     1 |
| 10 | `src/core/projectModel.ts`      | core         |      23 |             22 |                 0 |     17 |    12 |
| 11 | `src/ui/shell/MoreMenu.tsx`     | ui           |      23 |             23 |                 2 |      1 |    26 |
| 12 | `src/viewer/Viewer3D.tsx`       | viewer       |      23 |             23 |                 3 |      2 |    22 |
| 13 | `src/ui/Dialogs.tsx`            | ui           |      22 |             21 |                 1 |     22 |    24 |
| 14 | `src/ui/shell/ProjectsPage.tsx` | ui           |      22 |             22 |                 1 |      1 |    26 |
| 15 | `src/ui/Elevation.tsx`          | ui           |      21 |             20 |                 1 |      5 |    21 |
| 16 | `src/ui/Output.tsx`             | ui           |      21 |             20 |                 1 |      1 |    24 |
| 17 | `src/core/projectProfiles.ts`   | core         |      20 |             18 |                 0 |      7 |    12 |
| 18 | `src/ui/MaterialDialog.tsx`     | ui           |      20 |             19 |                 1 |      1 |    26 |
| 19 | `src/ui/Shopping.tsx`           | ui           |      20 |             19 |                 1 |      1 |    23 |
| 20 | `src/store/designState.ts`      | store        |      19 |              0 |                 0 |      6 |     0 |
| 21 | `src/ui/Models3D.tsx`           | ui           |      18 |             17 |                 1 |      2 |    22 |
| 22 | `src/ui/ShareDialogs.tsx`       | ui           |      18 |             16 |                 1 |      1 |    25 |
| 23 | `src/core/repairs.ts`           | core         |      17 |             15 |                 0 |      4 |    13 |
| 24 | `src/ui/wizardParts.tsx`        | ui           |      17 |             14 |                 1 |      2 |    21 |
| 25 | `src/core/build.ts`             | core         |      16 |             15 |                 0 |     20 |     6 |

Reading: high fan-out marks files that assemble many others. `src/ui/Project.tsx` imports 59 production files,
`src/store/designStore.ts` 41 (it is also third by fan-in, so it is both a hub and an assembler), and five
components (`RoomDrawings.tsx`, `ViewerScene.tsx`, `Inspector.tsx`, `App.tsx`, `CatalogPage.tsx`) import between 28
and 36. `src/store/designState.ts` has fan-out 19 with value fan-out 0: it is a
type-only declaration of the store shape. Stage 2 explains why each hotspot depends on what it does and what would
break if it were extracted; this table only ranks them.

### 7.3 Files nothing imports

4 production files have fan-in 0 (measured): `src/core/catalog/markdown.ts`, `src/main.tsx`, `src/online/fake.ts`, `supabase/functions/assistant/index.ts`. `src/main.tsx` is the entry
(`index.html` loads it) and the Supabase function is an entry of its own. The other two are candidates for the
bloat audit, not conclusions: fan-in counts production importers only, and
`src/online/fake.ts` has 8 test importers, `src/core/catalog/markdown.ts` 1
(see [code-bloat-audit.md](code-bloat-audit.md)).

## 8. Layer matrix against the intended rules

The intended rules were read in three places at the commit: `eslint.config.js` (the blocks from line 61, which apply
the pattern lists declared at lines 10–46), `tests/core-boundary.test.ts` and `docs/architecture.md`. Each rule was
then checked against the graph. The graph is stricter than the repository's own scan in one respect: it also sees
`import("…")` type nodes and resolves package specifiers to files.

| # | Rule | Stated in | Check (measured unless noted) | Result |
| - | ---- | --------- | ----------------------------- | ------ |
| 1 | `src/core` imports no app layer (`store`, `ui`, `persist`, `viewer`, `online`) | `eslint.config.js` line 61 (`CORE`), `tests/core-boundary.test.ts:58` | the `core` row of the matrix has edges only to the two packages | no violation |
| 2 | `src/core` imports no framework, 3D, storage or online package | `eslint.config.js` line 61, `tests/core-boundary.test.ts:57`, `docs/architecture.md:22` | `packages.byLayer.groups.core.external` is empty | no violation |
| 3 | The 13 model files import no `project*`, `room`, `design`, `catalog/`, `nesting/`, `wizard/`, `sellers/`, the nesting package or `i18n/print`; `desk.ts` may import `./design` | `eslint.config.js` lines 62–67, `tests/core-boundary.test.ts:59` | every outgoing edge of the 13 files listed: the only match is `src/core/desk.ts:4` → `design.ts`, the stated allowance | no violation |
| 4 | No model file reaches the project layer through other files, except `design.ts` and `catalog/types.ts` | `tests/core-boundary.test.ts:433`, `tests/core-boundary.test.ts:325` | breadth-first reach over static and type edges from each model file: inside `src/` only `design.ts` and `catalog/types.ts` are reached | no violation; see O-2 |
| 5 | The nesting package imports only its own files | `eslint.config.js` line 68, `tests/core-boundary.test.ts:158` | no outgoing layer edge, no external package | no violation |
| 6 | The i18n package imports only its own files | `eslint.config.js` line 69, `tests/core-boundary.test.ts:158` | no outgoing layer edge, no external package | no violation |
| 7 | A package is reached by its name and exports, never by its files | `eslint.config.js` lines 10–13 (`DEEP`), `tests/core-boundary.test.ts:64` | `git grep -nE "from '(\.\./)+packages/\|@furniture-builder/[a-z0-9]+/(src\|tests)" <commit> -- src packages` prints nothing | no violation |
| 8 | `src/viewer` imports nothing from `src/ui` | `eslint.config.js` line 75, `tests/core-boundary.test.ts:67` | the `viewer` row has no `ui` cell | no violation |
| 9 | `import.meta.glob` and `?raw` only in `src/core/catalog/brands/`, `src/core/sellers/` and `src/ui/Gaps.tsx` | `eslint.config.js` lines 78–98, `tests/core-boundary.test.ts:45` | `globs` has one entry (`src/core/catalog/brands/index.ts:9`); two `?raw` edges (`src/core/sellers/index.ts:21`, `src/ui/Gaps.tsx:2`) | no violation |
| 10 | `src/shared` imports nothing from the app | `docs/architecture.md:22` | both files have fan-out 0 | no violation; not enforced, see O-3 |
| 11 | `src/online` is imported only dynamically | `docs/architecture.md:24`, `tests/network-boundary.test.ts:45` | production edges into `online` from another layer: 3, all dynamic (`src/store/accountStore.ts:115`, `src/ui/ProductPicker.tsx:22`, `src/ui/SellerLinks.tsx:51`) | no violation |
| 12 | The 3D viewer stays lazy | `CLAUDE.md` (ADR-014), `tests/bundle-boundary.test.ts:26` | `ui` → `viewer`: 4 dynamic, 2 type, 2 static edges; the static ones go to `src/viewer/renderBridge.ts`, which imports `react` by value and `three` by type only; the static value closure of `src/ui/App.tsx` (294 files) reaches `dexie` and no `three`, `@react-three/*` or `@supabase/*` import | no violation; see O-5 |
| 13 | Every static cycle in `src/` is the allowed 16-file group | `tests/core-boundary.test.ts:405` | section 6.5 | no violation |
| 14 | The eight type files are in no cycle | `tests/core-boundary.test.ts:411`, `docs/architecture.md:85` | none of them is in `cycles`, `cyclesStaticOnly` or `cyclesWithTypes` | no violation |
| 15 | No core file imports the barrel `src/core/project.ts` | `tests/core-boundary.test.ts:427`, `docs/architecture.md:91` | 0 edges from `src/core/` to `project.ts` | no violation |
| 16 | Code outside core imports the barrels, not the parts | `docs/architecture.md:91` | 0 edges from outside core to the eight files `project.ts` re-exports or to the five type parts | no violation |

**Result: no edge in the graph violates a rule that the lint configuration or the boundary tests state.** How this
was checked: the matrix and the per-rule queries above, over all 2 790 edges that start in a production file. Limits
of the check: the graph has no type checker, so a dependency that exists only through a value passed at run time is
invisible here (stage 2).

### 8.1 Observations: edges or statements that no rule covers

These are not violations. They are places where the code, the rules and the documentation do not say the same
thing. Each is handed to stage 2 or stage 3 as input, not as a finding with a score.

| # | Observation | Evidence | Label |
| - | ----------- | -------- | ----- |
| O-1 | `docs/architecture.md:89` describes the project parts as importing "one way"; three value cycles run through them | section 6.7 | measured |
| O-2 | Model files reach `packages/i18n/src/print.ts` through the i18n package: `packages/i18n/src/index.ts:15` → `warning-text.ts` → `packages/i18n/src/warning-text.ts:10` (type-only). The direct rule bans `@furniture-builder/i18n/print` for model files; the transitive check scans `src/` only | reach query; `tests/helpers/sourceFiles.ts:12` | measured; type-only, no run-time effect (theoretical) |
| O-3 | The `src/shared` rule is documented but not enforced: the lint block for app layers names `ui`, `store`, `persist`, `viewer`, `online` and not `shared`, and the boundary test has no `shared` case | `eslint.config.js` line 72; `tests/core-boundary.test.ts:50` | verified by reading |
| O-4 | `app` ↔ `ui` layer cycle: a UI file imports storage keys from the entry-level `src/langInit.ts` | `src/ui/shell/LanguageMenu.tsx:11`, `src/main.tsx:36` | measured |
| O-5 | `src/persist` imports `three` in 3 of 9 files (glTF reading). The two value importers are reached only through `import()` (`src/persist/models.ts:21`, `src/ui/MeshEditDialog.tsx:67`, `src/ui/Project.tsx:1838`, `src/ui/wallFromModel.ts:27`) and one static edge between themselves (`src/persist/gltfRoom.ts:34`), so laziness holds. `CLAUDE.md` and `docs/architecture.md:19` describe `src/persist` as Dexie storage only | section 11 | measured |
| O-6 | A core file imports one Russian text table statically: `src/core/catalog/printName.ts:7` → `packages/i18n/src/ru/data-catalog.ts`. The other 24 Russian tables load through one dynamic import (`packages/i18n/src/index.ts:56`) | edge list; bundle effect in [complexity-metrics.md](complexity-metrics.md#7-bundle) | measured |

### 8.2 Other statements of `docs/architecture.md` checked on the way

| Statement | At the commit | Label |
| --------- | ------------- | ----- |
| `docs/architecture.md:19`: Dexie `furniture-builder` v12, `db.ts` lines 96–208 | the highest version is 13 (`src/persist/db.ts:242`); version 1 starts at `src/persist/db.ts:111` | verified by reading |
| `docs/architecture.md:46`: `type Page` and `pageFromHash` in `App.tsx` at lines 159–185; five places | `src/ui/App.tsx` has 212 lines; the type is at `src/ui/shell/usePage.ts:3` with six places (`optimizer` added) | verified by reading |
| `docs/architecture.md:48`: Catalog, Gaps and Info are lazy chunks at `App.tsx` lines 72–74 | four lazy pages at `src/ui/App.tsx:30` to `src/ui/App.tsx:33` (Optimizer is the fourth) | verified by reading |
| `docs/architecture.md:50`: `MODES` at `src/store/uiStore.ts:18` | `src/store/uiStore.ts:19` | verified by reading |
| `docs/architecture.md:53` to `docs/architecture.md:58`: editor layout and sheet stops cited at `App.tsx` lines 274–926 | those line numbers are past the end of the 212-line file; where the code moved is traced in [editor-architecture.md](editor-architecture.md) | verified by reading |
| `docs/architecture.md:96`: `src/core` 149 files, `src/ui` 82, `src/store` 34 | 148, 113 and 41 deep files (the statement is dated 2026-11-15) | measured |

## 9. Dynamic-import boundaries

All 28 dynamic edges that start in a production file (26 to a production file, 1 to a resource, 1 to an
external package). Each is a point where the bundler may cut a lazy chunk (measured; the chunks that result are in
[complexity-metrics.md](complexity-metrics.md#7-bundle)).

| Import line                        | Target                            | Form                                       | Names                       |
| ---------------------------------- | --------------------------------- | ------------------------------------------ | --------------------------- |
| `packages/i18n/src/index.ts:56`    | `packages/i18n/src/ru/index.ts`   | `import()`                                 | (whole module)              |
| `packages/i18n/src/print.ts:19`    | `packages/i18n/src/print-text.ts` | `import()`                                 | (whole module)              |
| `packages/nesting/src/client.ts:9` | `packages/nesting/src/worker.ts`  | worker URL (`new URL(…, import.meta.url)`) | (whole module)              |
| `src/core/sellers/index.ts:21`     | `src/core/sellers/regency.json`   | `import()` of a `?raw` text resource       | default                     |
| `src/main.tsx:36`                  | `src/ui/App.tsx`                  | `import()`                                 | App                         |
| `src/online/client.ts:66`          | `src/online/supabase.ts`          | `import()`                                 | supabaseBackend             |
| `src/persist/models.ts:21`         | `src/persist/gltf.ts`             | `import()`                                 | (whole module)              |
| `src/store/accountStore.ts:115`    | `src/online/client.ts`            | `import()`                                 | (whole module)              |
| `src/ui/Account.tsx:168`           | `src/store/libraryStore.ts`       | `import()`                                 | loadDesign                  |
| `src/ui/Account.tsx:208`           | `src/ui/AccountDialog.tsx`        | `import()`                                 | (whole module)              |
| `src/ui/App.tsx:30`                | `src/ui/CatalogPage.tsx`          | `import()`                                 | CatalogPage                 |
| `src/ui/App.tsx:31`                | `src/ui/Gaps.tsx`                 | `import()`                                 | GapsPage                    |
| `src/ui/App.tsx:32`                | `src/ui/Info.tsx`                 | `import()`                                 | InfoPage                    |
| `src/ui/App.tsx:33`                | `src/ui/Optimizer.tsx`            | `import()`                                 | OptimizerPage               |
| `src/ui/MeshEditDialog.tsx:60`     | `src/viewer/meshEditScene.ts`     | `import()`                                 | (whole module)              |
| `src/ui/MeshEditDialog.tsx:67`     | `src/persist/gltf.ts`             | `import()`                                 | parseGltf                   |
| `src/ui/Models3D.tsx:44`           | `src/ui/MeshEditDialog.tsx`       | `import()`                                 | (whole module)              |
| `src/ui/ProductPicker.tsx:22`      | `src/online/SellerPicture.tsx`    | `import()`                                 | (whole module)              |
| `src/ui/Project.tsx:1838`          | `src/persist/gltfRoom.ts`         | `import()`                                 | scanToRoom                  |
| `src/ui/RenderDialog.tsx:79`       | `src/viewer/pathtrace.ts`         | `import()`                                 | startRender                 |
| `src/ui/SellerLinks.tsx:51`        | `src/online/sellerPictureFile.ts` | `import()`                                 | fetchSellerPicture          |
| `src/ui/Share.tsx:7`               | `src/ui/ShareDialogs.tsx`         | `import()`                                 | ShareLinkFor, SharedItemFor |
| `src/ui/ShareDialogs.tsx:21`       | `src/viewer/Viewer3D.tsx`         | `import()`                                 | (whole module)              |
| `src/ui/shell/ViewerSlot.tsx:7`    | `src/viewer/Viewer3D.tsx`         | `import()`                                 | (whole module)              |
| `src/ui/wallFromModel.ts:27`       | `src/persist/gltfRoom.ts`         | `import()`                                 | drawWall                    |
| `src/viewer/AR.tsx:1180`           | `three`                           | `import()`                                 | USDZExporter                |
| `src/viewer/ViewerScene.tsx:245`   | `src/viewer/exportScene.ts`       | `import()`                                 | exportSceneGlb              |
| `src/viewer/pathtrace.ts:67`       | `src/viewer/pathtraceGpu.ts`      | `import()`                                 | webgpuEngine                |

Grouped by what they defer (verified by reading the cited lines):

- **The whole UI**: `src/main.tsx:36` imports `App` after the language is ready.
- **Pages**: Catalog, Gaps, Info, Optimizer (`src/ui/App.tsx:30` to `src/ui/App.tsx:33`).
- **3D**: the viewer (`src/ui/shell/ViewerSlot.tsx:7`, `src/ui/ShareDialogs.tsx:21`), the mesh editor scene
  (`src/ui/MeshEditDialog.tsx:60`), path tracing (`src/ui/RenderDialog.tsx:79`, `src/viewer/pathtrace.ts:67`),
  scene export (`src/viewer/ViewerScene.tsx:245`), the USDZ exporter from `three` (`src/viewer/AR.tsx:1180`), glTF
  reading (`src/persist/models.ts:21`, `src/ui/MeshEditDialog.tsx:67`, `src/ui/Project.tsx:1838`,
  `src/ui/wallFromModel.ts:27`).
- **Online**: `src/store/accountStore.ts:115`, `src/ui/ProductPicker.tsx:22`, `src/ui/SellerLinks.tsx:51`, and
  inside the layer the backend client (`src/online/client.ts:66`).
- **Text and data**: the Russian dictionary (`packages/i18n/src/index.ts:56`), the print tables
  (`packages/i18n/src/print.ts:19`), the seller catalogue (`src/core/sellers/index.ts:21`).
- **Dialogs**: `src/ui/Account.tsx:208`, `src/ui/Models3D.tsx:44`, `src/ui/Share.tsx:7`; one lazily loaded store
  function (`src/ui/Account.tsx:168`).
- **Worker**: the nesting worker URL (`packages/nesting/src/client.ts:9`).

Not literal, so not an edge: one `import()` with a computed argument exists outside production
(`nonLiteralDynamicImports`: `scripts/sync-pending.mjs:140`). The one `import.meta.glob`
(`src/core/catalog/brands/index.ts:9`) is eager and matches 0 tracked files: `src/core/catalog/brands/` holds
only `index.ts` and a `README.md` at the commit, so the brand list is empty in this build (measured).

## 10. Dependency depth

Depth is the length in edges of the longest chain below a file in the condensed static-plus-dynamic production
graph; members of a cycle share one depth. Maximum 34 (32 without dynamic edges). Distribution (measured):

| Depth | Files |
| ----- | ----: |
| 0     |    85 |
| 1–5   |    88 |
| 6–10  |    26 |
| 11–15 |    40 |
| 16–20 |    65 |
| 21–25 |    56 |
| 26–30 |    15 |
| 31–34 |     6 |

Per layer:

| Layer           | Files | Min | Median | Max |
| --------------- | ----: | --: | -----: | --: |
| app             |     2 |   4 |     34 |  34 |
| ui              |   113 |   0 |     21 |  33 |
| viewer          |    22 |   0 |     19 |  22 |
| store           |    41 |   0 |     15 |  20 |
| persist         |     9 |   0 |     16 |  18 |
| online          |     7 |   0 |      1 |  16 |
| shared          |     2 |   0 |      0 |   0 |
| core            |   148 |   0 |      5 |  19 |
| package:i18n    |    29 |   0 |      0 |   3 |
| package:nesting |     6 |   0 |      2 |   3 |
| backend         |     2 |   0 |      1 |   1 |

The longest chain (`depth.longestChain`, 37 files; it passes through cycles C and A, whose members share one
depth, which is why 37 files give depth 34):

`src/main.tsx` → `src/ui/App.tsx` → `src/ui/shell/EditorWork.tsx` → `src/ui/PieceList.tsx` → `src/ui/Project.tsx` → `src/ui/PieceSettings.tsx` → `src/ui/Inspector.tsx` → `src/ui/Editors.tsx` → `src/ui/DimensionField.tsx` → `src/ui/Variables.tsx` → `src/ui/Dialogs.tsx` → `src/ui/BoardBand.tsx` → `src/ui/SellerLinks.tsx` → `src/ui/ProductPicker.tsx` → `src/ui/controls.tsx` → `src/ui/CanvasEditor.tsx` → `src/ui/upLevel.ts` → `src/store/designStore.ts` → `src/store/designVariables.ts` → `src/core/defLists.ts` → `src/core/projectSettings.ts` → `src/core/finish.ts` → `src/core/projectModel.ts` → `src/core/variables.ts` → `src/core/sizeLock.ts` → `src/core/projectMove.ts` → `src/core/connections.ts` → `src/core/compat.ts` → `src/core/catalog/index.ts` → `src/core/catalog/custom.ts` → `src/core/build.ts` → `src/core/desk.ts` → `src/core/design.ts` → `src/core/catalog/types.ts` → `packages/i18n/src/index.ts` → `packages/i18n/src/ru/index.ts` → `packages/i18n/src/ru/account.ts`

Reading (measured): 16 of the 37 files are in `src/ui`, where components import each other in a long line
(`Project.tsx` → `PieceSettings.tsx` → `Inspector.tsx` → `Editors.tsx` → … → `CanvasEditor.tsx`) before the chain
reaches the store at `src/store/designStore.ts`; 15 are in `src/core`. A deep chain means a change low in it can
invalidate many modules above it for the type checker and the bundler. Whether it costs anything at run time was
not measured.

## 11. External packages per layer

Production files only. "Files per layer" counts distinct importing files (measured, from the edges with
`target: external`; the totals per package equal `packages.external`).

| Package                             | Files per layer                             | static | type | dynamic |
| ----------------------------------- | ------------------------------------------- | -----: | ---: | ------: |
| `@fontsource/barlow`                | app 1                                       |      1 |    0 |       0 |
| `@fontsource/barlow-semi-condensed` | app 1                                       |      1 |    0 |       0 |
| `@fontsource/fira-sans`             | app 1                                       |      1 |    0 |       0 |
| `@fontsource/fira-sans-condensed`   | app 1                                       |      1 |    0 |       0 |
| `@react-three/drei`                 | viewer 1                                    |      1 |    0 |       0 |
| `@react-three/fiber`                | viewer 9                                    |      9 |    2 |       0 |
| `@supabase/supabase-js`             | online 1                                    |      1 |    1 |       0 |
| `dexie`                             | persist 1                                   |      1 |    1 |       0 |
| `npm:@anthropic-ai/sdk`             | backend 1                                   |      1 |    0 |       0 |
| `npm:@supabase/supabase-js`         | backend 1                                   |      1 |    0 |       0 |
| `react`                             | app 1, ui 90, viewer 15, store 19, online 1 |    124 |   33 |       0 |
| `react-dom`                         | app 1, ui 2, viewer 2                       |      5 |    0 |       0 |
| `three`                             | viewer 16, persist 3                        |     15 |   14 |       1 |
| `three-gpu-pathtracer`              | viewer 2                                    |      2 |    0 |       0 |
| `virtual:pwa-register`              | app 1                                       |      1 |    0 |       0 |
| `zustand`                           | store 11                                    |     11 |    0 |       0 |

Reading against the stack rules (verified by reading the cited lines):

- `react` is imported in five layers. Besides `ui` and `viewer`: 19 `src/store` files import React hooks
  (for example `src/store/useView.ts:1`), one `src/online` file is a component (`src/online/SellerPicture.tsx:1`),
  and `src/main.tsx` mounts the app. `src/core`, `src/persist`, `src/shared` and both packages import no React.
- `zustand` is imported only in `src/store` (11 files, for example `src/store/designStore.ts:4`).
- `dexie` is imported by one file (`src/persist/db.ts:1`).
- `@supabase/supabase-js` is imported by one file (`src/online/supabase.ts:1`), itself loaded dynamically
  (`src/online/client.ts:66`). The backend function imports its own copy through a Deno `npm:` specifier.
- `three` is imported in `viewer` (16 files) and `persist` (3 files, O-5); `@react-three/*` and
  `three-gpu-pathtracer` only in `viewer`.
- Declared in `package.json` `dependencies` but imported by no production file (measured: absent from
  `packages.external`; `git grep` for the names in `src`, `packages` and `vite.config.ts` prints nothing):
  `three-mesh-bvh` and `xatlas-web`. They are the peer dependencies of `three-gpu-pathtracer`
  (`pnpm-lock.yaml:2835`, `pnpm-lock.yaml:2836`; added after review pass 2, see BLOAT-030 in
  [code-bloat-audit.md](code-bloat-audit.md)), so they are required, not unused.

## 12. What this document does not cover

- **Runtime coupling.** Which components subscribe to which store slice, which callbacks cross layers, what order
  modules initialise in, and what one user action touches: stage 2 (`editor-state-map.md`, `modules/store.md`,
  `flows/`).
- **Transitive impact per hotspot** ("what breaks if it is extracted"): not in the stage 1 data, which holds only
  `depth` per file. Assigned to stage 3, batch S3-A: the section "Coupling kinds" of `editor-splitability.md`
  (planned).
- **The other coupling kinds of requirement 5 that an import graph cannot show**: cross-feature dependencies,
  dependency-inversion violations, temporal coupling, callback propagation, event-driven communication and implicit
  behavioural contracts. Same batch and section (S3-A), each with cited evidence or "not found in the repo"
  ([limitations.md](limitations.md), L33).
- **Call-level dependencies.** Not available without a type checker (see [limitations.md](limitations.md)).
