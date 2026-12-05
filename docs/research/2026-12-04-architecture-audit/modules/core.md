# Module analysis: `src/core`

Batch S2-A of the architecture audit ([goal](../../../../goals/architecture-audit.md), requirements 3, 4 and 5 of
[requirements.md](../requirements.md)). Baseline commit `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Read-only: no
production file was changed. The two workspace packages are in [packages.md](packages.md). The pipelines are traced in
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
the full history reachable from the audited commit (1 776 commits, oldest 2026-10-10; recomputed on 2026-12-05,
renames not followed), so "churn" below means commits over that history. "Low" and "high" churn are stated against
the distribution over the 381 files of `data/metrics.json` (computed for the 2026-12-05 revision from
`files[*].churn`): minimum 1, first quartile 2, median 5, third quartile 10, ninth decile 16, maximum 116; 82 files
have more than 10. Over the 148 files of `src/core` alone: first quartile 2, median 6, third quartile 11, maximum 76.
A churn of 1 can also mean a new file, not a settled one (renames are not followed).
Fan-in and fan-out count distinct files over every edge kind, tests included in fan-in of the per-file tables' last
column only where said; the "Production consumers" column excludes tests and tools.

## Contents

1. [Scope and size](#scope-and-size)
2. [The intended rules and whether they hold](#the-intended-rules-and-whether-they-hold)
3. [Domain model as coded](#domain-model-as-coded)
4. [Engines](#engines)
5. [Sub-domain clusters and the dependencies between them](#sub-domain-clusters-and-the-dependencies-between-them)
6. [Hotspots](#hotspots)
7. [Runtime and behavioural dependencies that imports do not show](#runtime-and-behavioural-dependencies-that-imports-do-not-show)
8. [Intended versus actual](#intended-versus-actual)
9. [Per-file map](#per-file-map)
10. [Refactoring candidates and where "do nothing" is right](#refactoring-candidates-and-where-do-nothing-is-right)
11. [Limitations of this document](#limitations-of-this-document)

## Scope and size

Measured (`data/metrics.json` → `totals.byLayer.core`, `data/file-inventory.json`):

- 148 `.ts` files, 44 032 lines (36 796 with code), 3 892 functions, cyclomatic sum 13 089. No `.tsx` file.
- 2 more tracked files in the folder: `src/core/sellers/regency.json` (2.7 MB of seller data, inventory-only, loaded
  lazily at `src/core/sellers/index.ts:21`) and `src/core/catalog/brands/README.md`.
- Sub-folders: `catalog/` (15 files with `brands/`), `wizard/` (6), `nesting/` (2), `sellers/` (3 `.ts`); the other 122
  files are flat in `src/core/`.
- Imports from third-party packages: **none** (measured: `data/dependency-graph.json` holds no edge from a
  `src/core` file to an external target). The only non-core imports are the two workspace packages: 85 static and 7
  type-only edges to `@furniture-builder/i18n`, 2 static and 5 type-only edges to `@furniture-builder/nesting`.
- `src/core` is the largest layer of the repository by lines (44 032 against 37 904 for `src/ui`) and by cyclomatic
  sum (13 089 against 9 135).

## The intended rules and whether they hold

| Rule | Where it is written | Enforced by | State at the baseline |
|---|---|---|---|
| Core imports nothing from React, three, Dexie, Zustand, Supabase | `docs/architecture.md:22`, CLAUDE.md | `tests/core-boundary.test.ts:38`, `eslint.config.js` `CORE` | **Holds** (measured: zero external edges). |
| Core imports no app layer (`store`, `ui`, `persist`, `viewer`, `online`) | CLAUDE.md | `tests/core-boundary.test.ts:39` | **Holds** (measured: no edge from `src/core` to those layers). |
| The 13 model files import no project, room, design, catalog, nesting, wizard or sellers file, nor `i18n/print` | `tests/core-boundary.test.ts:23` | same test, lines 40 and 59; lint | **Holds**, with the one written allowance `desk.ts` → `./design` (`src/core/desk.ts:4`, `tests/core-boundary.test.ts:60`). |
| No model file reaches the project layer even through other files | `tests/core-boundary.test.ts:433` | same | **Holds**, with two written allowances: `design.ts` and `catalog/types.ts` may be reached (`tests/core-boundary.test.ts:325`). They are reached: `build.ts` → `variableCore.ts` → `design.ts` (`src/core/build.ts:11`, `src/core/variableCore.ts:8`) → `catalog/types.ts` (`src/core/design.ts:21`). |
| No core file imports the barrel `project.ts` | `docs/architecture.md:91` | `tests/core-boundary.test.ts:411` | **Holds** (measured: every importer of `src/core/project.ts` is outside core). |
| No type file is in an import cycle | `docs/architecture.md:85` | `tests/core-boundary.test.ts:411` | **Holds** (measured: no type file in `cyclesWithTypes`). |
| Every import cycle in `src/` is the one allowed 16-file group | `tests/core-boundary.test.ts:300` | same | **Holds** (measured: `cyclesWithTypes` has exactly that group for `src/core`). |
| `import.meta.glob` and `?raw` only in `catalog/brands` and `sellers` | `tests/core-boundary.test.ts:45` | same; lint | **Holds** (`src/core/catalog/brands/index.ts:9`, `src/core/sellers/index.ts:21`). |
| User input never throws (ADR-008) | CLAUDE.md | not enforced by a tool | **Holds as far as `throw` goes**: two `throw` statements in all of `src/core` (measured with `grep -rn "throw " src/core`): `src/core/shareCode.ts:40`, caught in the same file, and `src/core/sellers/index.ts:32`, a rethrow of a failed lazy load. |
| Integer millimetres (ADR-003) | CLAUDE.md | checked at build time, `src/core/build.ts:95` | A non-integer panel is an error diagnostic. `Mm` is an alias of `number` (`src/core/kernelTypes.ts:11`), so the type system does not carry the rule. |

No violation of an enforced rule was found. The findings of this document are about what the rules do not cover:
the size and shape of a few files, mutual dependencies between sub-domains, module state, and documentation that no
longer matches.

## Domain model as coded

Verified by reading the type files; each relation below names the field that carries it.

```
Design (designTypes.ts:73) ─ the saved document of one piece
 ├─ materials: Material[] (materialTypes.ts:4)          boards; each may carry band, frontBand, sheet, leftovers, image
 ├─ product: Product (productTypes.ts:401)              one of six kinds, each { kind, id, params }
 │    ├─ cabinet → CabinetParams (productTypes.ts:142)  holds the recursive Space tree (productTypes.ts:124)
 │    ├─ desk    → DeskParams (productTypes.ts:192)     pedestals are cabinets
 │    ├─ corner  → CornerParams (productTypes.ts:217)
 │    ├─ panel   → PanelParams (productTypes.ts:267)
 │    ├─ frame   → FrameParams (productTypes.ts:281)
 │    └─ panels  → PanelSetParams (productTypes.ts:393)
 ├─ overrides by generated id: partMaterials, roleMaterials, partBands, roleBands, ownedParts
 ├─ catalog?: CatalogMeta (designTypes.ts:29)           origin of the copy, kit lock
 ├─ variables?, bindings?                               a piece's own formulas
 └─ assembly?, wizard?, hardwareProducts?, sellerItems?, settings?, cutting?

        buildModel(design)  (build.ts:22)   never saved
                │
                ▼
FurnitureModel (modelTypes.ts:173)
 ├─ panels: Panel[] (modelTypes.ts:49)                  id = `${nodeId}/${role}[/${index}]`, box, axes, banded faces
 ├─ spaces: SpaceOpening[] (modelTypes.ts:160)          the clear interiors, for selection
 ├─ hardware: HardwareItem[] (modelTypes.ts:144)
 ├─ diagnostics: Diagnostic[] (diagnosticCodes.ts:5)
 └─ bounds: Box (kernelTypes.ts:16)

Project (projectDoc.ts:385) ─ the saved document of a room of pieces
 ├─ items: ProjectItem[] (projectDoc.ts:35)             each EMBEDS its own Design copy, plus position, rotationY,
 │                                                      placement, locks, linkId, bindings, set, list
 ├─ room?: Room (room.ts:48)                            outline, height, features, wall and floor finishes
 ├─ runParts?, runRequests?, runHandles?, sinks?, hobs?, worktopJoints?, worktopEdges?
 ├─ common?, sharedSides?, connections?, groups?        links between items, by item id
 ├─ variables?, variableSets?, definitionLists?, settings?
 └─ models?: ModelItem[] (model3d.ts:28), planPicture?, ownedParts?, sellerItems?, runProducts?

        buildProjectModel(project)  (projectModel.ts:72)   never saved
                │
                ▼
ProjectModel (projectModel.ts:42)
 ├─ pieces: PlacedPiece[] (projectPlace.ts:74)          one per item: its model moved into the room
 ├─ model: FurnitureModel                               all panels in room coordinates, ids prefixed `${itemId}:`
 ├─ materials: Material[]                               merged across pieces by materialKey (projectModel.ts:39)
 └─ diagnostics, blocked, models, extent, zones
```

Paths in the diagram are relative to `src/core/`; in full: `src/core/designTypes.ts:73`,
`src/core/materialTypes.ts:4`, `src/core/productTypes.ts:401`, `src/core/productTypes.ts:124`,
`src/core/modelTypes.ts:173`, `src/core/modelTypes.ts:49`, `src/core/diagnosticCodes.ts:5`,
`src/core/kernelTypes.ts:16`, `src/core/projectDoc.ts:385`, `src/core/projectDoc.ts:35`, `src/core/room.ts:48`,
`src/core/model3d.ts:28`, `src/core/projectModel.ts:42`, `src/core/projectPlace.ts:74`.

Relations worth stating, each verified by reading:

1. **A project item owns a full copy of its design** ("Embedded copy; edited inside the project only",
   `src/core/projectDoc.ts:37`). Sharing is expressed on top of copies, never by reference: linked copies by
   `linkId` (`src/core/linked.ts:71` propagates a change), template references by `ref.overrides`
   (`src/core/ownEdits.ts:296`), value sets by `set` (`src/core/sets.ts:196`), definition lists by `list`.
   Four mechanisms keep copies in step with something else; each is a function the store must call after an edit
   (who calls them is the store batch's scope).
2. **Generated ids are the join key between the document and the model.** Overrides (`partMaterials`,
   `partBands`, `ownedParts`) are keyed by panel id or cut-row key, which the generators derive from node ids and
   roles (`src/core/modelTypes.ts:50`). When a piece changes shape the key may stop matching; the design keeps the
   entry and `buildModel` warns (`src/core/build.ts:66`). This is deliberate (ADR-008) and is an implicit contract:
   a generator that renames a role or re-indexes panels silently orphans saved overrides (theoretical).
3. **Two schema version lines.** A design is at version 15 (`src/core/design.ts:63`), a project at 23
   (`src/core/projectDoc.ts:307`). Design versions upgrade in memory (`src/core/design.ts:71`); project fields are
   gated by `*_SINCE` constants (`src/core/projectDoc.ts:357`).
4. **The catalog is a list of functions that make designs** (`create?: () => Design`,
   `src/core/catalog/types.ts:98`); inserting is a deep copy with a new id and the origin recorded
   (`src/core/catalog/index.ts:36`). The document type names a catalog concept only through the `Room` list type,
   which lives in `src/core/designTypes.ts:15` so that no type file imports the catalog.
5. **`Room` means two things.** `Room` in `src/core/designTypes.ts:15` is a catalog grouping (living, kitchen…);
   `Room` in `src/core/room.ts:48` is the geometry of a project's room. Both are exported under the same name;
   `src/core/catalog/types.ts:6` re-exports the first. No production file imports both (measured: in
   `data/dependency-graph.json` 31 production files import the name `Room` from `src/core/room.ts` and 7 from the
   catalog or `designTypes.ts`; the two sets do not intersect).
6. **Diagnostics are the only error channel of the engines**, and they are rendered text plus a code
   (`src/core/diagnosticCodes.ts:5`). Document validation uses a different channel, `string[]`
   ([flows/core-validation.md](../flows/core-validation.md)).

## Engines

| Engine | Entry | Flow document |
|---|---|---|
| Calculation: one piece | `src/core/build.ts:22` `buildModel` | [core-build-model.md](../flows/core-build-model.md) |
| Calculation: a room of pieces | `src/core/projectModel.ts:72` `buildProjectModel` | [core-project-model.md](../flows/core-project-model.md) |
| Cut list and nesting bridge | `src/core/cutlist.ts:63`, `src/core/nesting/index.ts:19` | [core-cut-list.md](../flows/core-cut-list.md) |
| Document validation | `src/core/design.ts:1185`, `src/core/projectValidate.ts:191` | [core-validation.md](../flows/core-validation.md) |
| Print wording and exports | `src/core/ro.ts:442`, `src/core/fusion.ts:47`, `src/core/reviewPack.ts:96` | [core-print-export.md](../flows/core-print-export.md) |
| Wizard | `src/core/wizard/engine.ts:207` | [core-wizard.md](../flows/core-wizard.md) |

Further engines without a flow document of their own, each a pure function over the documents (verified by reading
the entry and its header):

- **Generators** (six): `src/core/cabinet.ts:264`, `src/core/corner.ts:446`, `src/core/desk.ts:38`,
  `src/core/panel.ts:18`, `src/core/frame.ts:63`, `src/core/panelset.ts:45`. Corner and desk reuse `buildCabinet`
  (ADR-007).
- **Checks**: independent checks inside `buildModel`; the guidance registry `src/core/rules.ts:285`; project
  checks listed in the project flow; compatibility rules as a data table `src/core/compat.ts:78`; repairs that are
  only offered when a rebuild proves them (`src/core/repairs.ts:489`).
- **Formula evaluator** for variables: tokenizer and evaluator in `src/core/variableCore.ts:158` and
  `src/core/variableCore.ts:228`; project scope in `src/core/variables.ts:50`.
- **Suggestion engines**: fill a wall `src/core/wallfill.ts:839`, fill a room `src/core/roomfill.ts:714`, wizard
  suggestions `src/core/wizard/suggest.ts:95`. All three generate candidates and keep those the calculation engine
  accepts.
- **Geometry from a scan**: `src/core/roomScan.ts:336`, `src/core/roomFloor.ts:57`, `src/core/roomWalls.ts:183`,
  `src/core/roomOpenings.ts:236` turn triangle arrays (read by `src/persist`) into a `Room`.
- **Shopping and price**: `src/core/shopping.ts:139`, `src/core/prices.ts:146`, `src/core/projectEstimate.ts:24`.
- **Sync and backup planners**: `src/core/sync.ts:68`, `src/core/backup.ts:86`: they decide, the persist and online
  layers act.

## Sub-domain clusters and the dependencies between them

`src/core` is one flat folder with four sub-folders. The clusters below are this batch's grouping of the 148 files
by what they import and what imports them (the per-file map gives every file's cluster). They are an analysis aid,
not a structure that exists in the repository. `docs/architecture.md:94` proposes a different, name-based grouping;
the two are compared under [Intended versus actual](#intended-versus-actual).

Measured: files and lines per cluster, and the number of distinct file-to-file import edges (any kind) from the row's
cluster to the column's cluster (`data/dependency-graph.json` joined with the cluster of each file).

| from ↓ / to → | files | lines | kernel | model | design | project | room | output | catalog | wizard | sellers | device |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| kernel | 17 | 1 444 | – | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| model | 15 | 6 309 | 27 | – | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| design | 11 | 3 070 | 15 | 4 | – | 6 | 0 | 1 | 3 | 0 | 0 | 0 |
| project | 40 | 14 675 | 45 | 38 | 22 | – | 21 | 4 | 5 | 0 | 0 | 0 |
| room | 15 | 6 289 | 16 | 7 | 6 | 17 | – | 2 | 4 | 0 | 0 | 0 |
| output | 17 | 4 552 | 21 | 15 | 3 | 18 | 2 | – | 2 | 0 | 2 | 1 |
| catalog | 15 | 4 147 | 14 | 4 | 7 | 3 | 3 | 0 | – | 0 | 0 | 0 |
| wizard | 6 | 1 760 | 4 | 1 | 4 | 1 | 0 | 1 | 1 | – | 0 | 0 |
| sellers | 3 | 455 | 2 | 1 | 1 | 1 | 0 | 0 | 0 | – | – | 0 |
| device | 9 | 1 331 | 2 | 1 | 2 | 4 | 1 | 1 | 1 | 0 | 0 | – |

What the matrix shows:

1. **Two real layers exist at the bottom** (measured). The kernel cluster imports nothing from any other cluster,
   and the model cluster imports only the kernel plus four edges into the design cluster: `src/core/desk.ts:4`
   (`pedestalRoot`), `src/core/stagger.ts:2` (`productRoots`), `src/core/variableCore.ts:8` (tree helpers and
   `newId`) and `src/core/variableCore.ts:10` (`sizeFields` from `pieceSize.ts`). The lint rule covers the 13 named
   model files; `stagger.ts` and `variableCore.ts` are not on that list (`tests/core-boundary.test.ts:23`), which is
   why their imports of `./design` are allowed.
2. **Above the model there is no layering** (measured). Every pair among design, project, room, output and catalog
   that has edges has them in both directions: design ⇄ project (6 / 22), project ⇄ room (21 / 17), project ⇄
   output (4 / 18), project ⇄ catalog (5 / 3), room ⇄ catalog (4 / 3), design ⇄ catalog (3 / 7), room ⇄ output
   (2 / 2). These are cluster-level mutual dependencies, not file-level cycles (the only file-level cycles are the
   three inside the project cluster).
3. **Leaf clusters** (measured): nothing in the flat core imports `wizard/`; `sellers/` is imported by two output
   files (`src/core/prices.ts:8`, type only, and `src/core/projectEstimate.ts:12`); `device` is imported by one
   output file. These three can be reasoned about, tested and moved alone.
4. **The edges that make the upper clusters mutual are few and nameable** (verified by reading each line):
   - design → project: `src/core/styles.ts:10` and `src/core/styles.ts:11` (styles apply through finish scope and
     read `materialKey`), `src/core/ownEdits.ts:14` (`materialKey`), and three type-only imports of `Project`.
   - design → catalog: `src/core/design.ts:21` (the `ROOMS` list, for validating an origin's rooms) and
     `src/core/ownEdits.ts:11`.
   - project → output: `src/core/projectProfiles.ts:7` and `src/core/projectProfiles.ts:15` (the project cut list
     and nesting jobs live in the project cluster), `src/core/projectValidate.ts:25` (`validOwned`), and the empty
     import at `src/core/projectValidate.ts:22`.
   - catalog → project and room: all six edges come from one file, `src/core/catalog/roomPresets.ts:7`, which
     builds room presets from catalog families.
   - room → catalog: `src/core/wallfill.ts:28` and `src/core/roomfill.ts:18` read the kitchen families to fill
     walls.
   A package split along these clusters (the plan in `docs/architecture.md:76`) has to decide, for each of these
   lines, which side owns the function. That is the real work of such a split; the bulk of the files would follow
   their cluster without change (theoretical).

## Hotspots

Ranked by fan-in, size and complexity (all measured, `data/metrics.json`). "Reached by" is the transitive closure
over static and type edges among production files (computed for this batch from `data/dependency-graph.json`).

| File | Lines | Fan-in | Fan-out | Max cyclomatic | Reached by (production files) | Why it is a hotspot |
|---|---|---|---|---|---|---|
| `src/core/types.ts` | 68 | 158 | 6 | – | 265 | the type barrel |
| `src/core/design.ts` | 1 662 | 75 | 9 | 156 | 220 | four concerns, fourth-highest churn × complexity in the repository |
| `src/core/projectDoc.ts` | 510 | 51 | 10 | – | 194 | the project document; in the cycle through two type imports |
| `src/core/geometry.ts` | 300 | 44 | 1 | – | 248 | box arithmetic |
| `src/core/room.ts` | 1 089 | 43 | 6 | 62 | 203 | types, geometry, checks and validation of the room |
| `src/core/project.ts` | 18 | 39 | 8 | – | 133 | the project barrel |
| `src/core/projectPlace.ts` | 483 | 28 | 12 | – | 194 | `placeItem` and its cache |
| `src/core/build.ts` | 276 | 20 | 16 | 52 | 201 | the calculation engine |
| `src/core/projectModel.ts` | 672 | 17 | 23 | 54 | 194 | highest fan-out in core |
| `src/core/cabinet.ts` | 1 585 | 8 | 4 | 133 | 207 | one 1 225-line function |
| `src/core/projectValidate.ts` | 858 | 4 | 16 | 380 | 139 | the most complex function of the repository |
| `src/core/roomfill.ts` | 1 310 | 3 | 14 | 37 | 42 | size; third-highest churn × complexity score in core |
| `src/core/assembly.ts` | 1 165 | 1 | 14 | 68 | 5 | size |

### Hotspot: `src/core/types.ts` and the type files

- **Who depends on it** (measured): 158 production files, through 160 import edges: 105 from core files, 34 from
  `src/ui`, 11 from `src/store`, 6 from `src/viewer`, 3 from `src/persist`, 1 from `src/online`; plus 99 edges from
  tests. The names most imported, by edges: `Design` (72), `Mm` (50), `Material` (43), `Box` (42), `Diagnostic` (33),
  `Panel` (31), `FurnitureModel` (23).
- **Why**: it is the vocabulary. All but two of the 160 import edges are type-only; the two value edges import
  `KIT_EDITS` (`src/core/types.ts:58`).
- **What it depends on**: six type files, no cycle (`tests/core-boundary.test.ts:411`).
- **What would break if it were extracted**: nothing at runtime, since type imports are erased. Moving the type
  files into a package would change up to 158 import specifiers unless `src/core/types.ts` stays as a re-export,
  which is exactly its present job (verified by reading `src/core/types.ts:1`). The split of the old single file
  into six is already done (ADR-306). **Do nothing.**
- One wrinkle (verified by reading): the barrel exports a value (`KIT_EDITS`) from a file named for types, and
  `src/core/designTypes.ts:59` is therefore not types-only.

### Hotspot: `src/core/design.ts`

- **Who depends on it** (measured): 75 production files — 45 core, 18 ui, 6 persist, 5 store, 1 online — and 155
  test files; only the barrel `project.ts` has more test importers (206). By symbol: `newId` 43 files (18 of them import nothing
  else from it), `validateDesign` 13, `findInProduct` 9, `productRoots` 7, `upgradeDesign`, `sheetOf`,
  `SCHEMA_VERSION` and `DEFAULT_MOUNT_HEIGHT` 6 each.
- **Why**: the file holds four things (verified by reading): identity and defaults (`newId`
  `src/core/design.ts:28`, default boards and sheets `src/core/design.ts:46`, schema version and upgrade
  `src/core/design.ts:63`); product defaults and the built-in templates (`src/core/design.ts:125`,
  `src/core/design.ts:356`); operations on the space tree (`src/core/design.ts:519` to
  `src/core/design.ts:757`); and validation (`src/core/design.ts:1185`, with its helpers the second half of the
  file).
- **What it depends on**: `surface`, `materials`, `roles`, `owned`, `varLimits`, `guards`, `types`, i18n, and
  `catalog/types` for `ROOMS` (`src/core/design.ts:21`). The last is an upward dependency of the document on the
  catalog, written down as an allowance (`tests/core-boundary.test.ts:323`).
- **Measured complexity**: `validateDesign` 332 lines, cyclomatic 156; `validateSpace` cyclomatic 61
  (`src/core/design.ts:1086`); churn 52, the highest in `src/core` after the barrel `project.ts` (76) and ahead of
  `types.ts` (48); churn × complexity score 38 168, fourth in the repository.
- **What would break if it were extracted**:
  - Moving `newId` to a leaf file: 43 importers change one import line, or none if `design.ts` re-exports it. It
    would let 18 files stop depending on a 1 662-line module that pulls in `catalog/types.ts` and its module state
    (theoretical benefit: smaller transitive closure for those files; measured closure of `design.ts`: 47
    production files).
  - Moving validation out: its 13 callers span persist, online, store, ui and core
    ([flows/core-validation.md](../flows/core-validation.md)); the function needs only leaf helpers, so the move is
    mechanical, and the 155 test files keep working through a re-export (theoretical).
  - The tree operations are imported by the model cluster (`src/core/desk.ts:4`, `src/core/stagger.ts:2`,
    `src/core/variableCore.ts:8`), so they are the part that must stay below the model if packages are cut.
- **Verdict**: a real candidate, because of churn and because one file mixes a leaf utility, document rules and
  catalog data. It is also the best-tested file by importer count, which lowers the risk of a mechanical split.

### Hotspot: the project model cycle

- **What it is** (measured): three cycles of value imports —
  (a) `common.ts` ⇄ `projectPlace.ts` ⇄ `shared.ts`;
  (b) `arrange.ts`, `connections.ts`, `groupMove.ts`, `projectMove.ts`, `selection.ts`;
  (c) `projectModel.ts`, `projectProfiles.ts`, `projectRuns.ts`, `projectWorktops.ts`, `variables.ts` —
  joined into one 16-file component by type-only imports, with `compat.ts`, `projectDoc.ts` and `sizeLock.ts`.
  7 315 lines in all (measured sum of the 16 files' lines).
- **The edges that close each cycle** (verified by reading):
  - (a) `src/core/projectPlace.ts:18` and `src/core/projectPlace.ts:19` import `commonDesign` and `sharedDesign`;
    `src/core/common.ts:9` and `src/core/shared.ts:12` import `placeItem` back.
  - (b) `src/core/projectMove.ts:4` imports `pruneConnections`; `src/core/connections.ts:15` imports from
    `projectMove`; `src/core/connections.ts:13` and `src/core/connections.ts:14` import `groupMove` and
    `selection`, which import `projectMove` and `arrange`.
  - (c) `src/core/projectRuns.ts:2` and `src/core/projectRuns.ts:3` import from `projectWorktops` and
    `projectProfiles`; `src/core/projectWorktops.ts:32` and `src/core/projectProfiles.ts:27` import from
    `projectModel`; `src/core/projectModel.ts:9` imports `variableDiagnostics`; `src/core/variables.ts:22` imports
    `requestName` from `projectWorktops`.
  - The join: `src/core/projectDoc.ts:9` (`Binding`, `ProjectVariable` types) and `src/core/projectDoc.ts:11`
    (`Connection` type). `Binding` and `ProjectVariable` are defined in `src/core/variableCore.ts:22` and
    re-exported by `variables.ts` (`src/core/variables.ts:43`).
- **Who depends on it** (measured): every file that imports any of the 16 reaches all 16; `projectDoc.ts` is reached
  by 194 production files. Outside core the cycle is hidden behind the barrel `src/core/project.ts:11`.
- **Why it exists**: the files were cut out of one `project.ts` "unchanged" (`src/core/projectProfiles.ts:3`,
  `src/core/projectValidate.ts:2`); the test accepts the group as "one unit" (`tests/core-boundary.test.ts:302`).
- **What would break if a part were extracted**: nothing can be extracted alone; the 16 files load, test and move
  together. That is the stated position of the repository, so this is a known and accepted cost, not a hidden one.
- **Cheap reductions that change no behaviour** (theoretical, each from a line read):
  1. `src/core/projectDoc.ts:9` could import the two types from `variableCore.ts`, where they are defined. That
     removes `variables.ts` → … from the type join, though `variables.ts` stays in cycle (c) by value.
  2. `Connection` is a type defined in `src/core/connections.ts:24`; defining it beside the document would remove
     the second type join and take `projectDoc.ts` out of the cycle, leaving it a leaf that the other 15 import.
     `projectDoc.ts` is the file with 51 direct importers, so this is the single change with the widest effect.
  3. Cycle (c) closes through the output functions in `projectProfiles.ts` (see
     [flows/core-cut-list.md](../flows/core-cut-list.md), observation 2) and through one helper,
     `materialKey` (`src/core/projectModel.ts:39`), which nine files import. `materialKey` reads only a `Material`;
     it does not need to live in the file that builds the room.
  None of these is required. **Do nothing is acceptable** while the 16 files are treated as one module; the
  reductions matter only if the project cluster is to be split into packages.

### Hotspot: `src/core/build.ts`

- **Who depends on it** (measured): 20 production files (14 core, 4 ui, 2 store), 72 test files; reached by 201.
- **Depends on** (measured): 16 files — the six generators, `geometry`, `shape`, `materials`, `rules`, `roles`,
  `panelRoles`, `variableCore`, `stagger`, `types`, i18n.
- **What would break if it were extracted**: `buildModel` is the seam ADR-004 defines; it has one exported function
  besides `hasErrors`. Extracting the model cluster as a package would carry `design.ts` with it through
  `variableCore.ts` and `desk.ts` (see cluster finding 1), and `design.ts` carries `catalog/types.ts`. So a "model"
  package cannot be cut before the tree helpers and `newId` are separated from the rest of `design.ts`
  (theoretical, from the measured edges).
- **Verdict**: do nothing to the file itself.

### Hotspot: `src/core/cabinet.ts`

- **Measured**: `buildCabinet` spans 1 225 lines from `src/core/cabinet.ts:264`; its inner arrow function `visit`
  spans 839 lines from `src/core/cabinet.ts:610` with cyclomatic 133 and cognitive 241: fourth in the repository by
  cyclomatic complexity, second by cognitive. Churn 32 over the full history: high, more than three times the
  third quartile (10); only 14 of the 381 files have more, and in `src/core` only `project.ts` (76), `design.ts`
  (52) and `types.ts` (48). Lines added 2 214, deleted 656, for a file of 1 585 lines, so it grew mostly by
  addition. Churn × complexity score 11 200: seventh in the repository, second in core after `design.ts`. Of the
  lines now inside `visit`, 23 commits touched them (`git log --no-patch --format=%h -L610,1448:src/core/cabinet.ts`
  at the baseline, run for the 2026-12-05 revision; line tracing counts differently from file churn, so 23 and 32
  are not a ratio).
- **Who depends on it** (measured): `build.ts`, `corner.ts`, `desk.ts`, `frame.ts`, `panel.ts`, `panelset.ts`
  (the last three for the `PartialModel` type), and two UI files that import constants and a default from the
  generator: `src/ui/Editors.tsx:4` (`DEFAULT_SLIDING_OVERLAP`, `DEFAULT_SLIDING_TRACK`) and
  `src/ui/Inspector.tsx:28` (`defaultHandlePosition`).
- **Why it is shaped this way** (verified by reading `src/core/cabinet.ts:264` to `src/core/cabinet.ts:348`): the
  function sets up closures (`err`, `warn`, `add`, `placeHandle`, `hw`, `edgePanels`) over one output object, an id
  prefix and the material map, and `visit` uses all of them while walking the space tree.
- **What would break if it were extracted**: splitting `visit` by space kind means passing that shared context
  explicitly to each part; every generated panel id, label and order must stay identical, because saved overrides
  are keyed by them (domain relation 2) and the fuzz and golden tests compare output. It is a behaviour-preserving
  rewrite of the central generator. The risk does not depend on churn and stands: it comes from the keyed ids
  and the shared closures (theoretical; nothing was run).
- **Verdict** (changed 2026-12-05): **a real candidate, second in core after `design.ts`**. The earlier verdict,
  "do nothing unless a feature needs to change the visitor", rested on a churn of 1 from an 11-day window. With 32
  commits over the full history that condition is the normal case, not an exception, so it no longer defers
  anything: each of those changes was made inside a 1 225-line function. What still holds is that a one-step
  rewrite is high risk. The two together support small behaviour-preserving extractions (one space kind at a
  time, output compared by the fuzz and golden tests) made when the visitor is next changed, not a rewrite and
  not "do nothing" (theoretical; stage 3 ranks it). The two UI imports of defaults are a small coupling worth noting for the UI batch: moving those three
  names to a constants file would let the UI stop importing the generator.

### Hotspot: `src/core/projectValidate.ts`

- **Measured**: `validateProject` 620 lines from `src/core/projectValidate.ts:191`, cyclomatic 380, cognitive 470,
  nesting 5: first in the repository on both complexity measures. Fan-out 16; four importers.
- **Why**: one function checks every optional list of the project document in sequence, each with its version gate.
- **Empty imports** (verified by reading): `src/core/projectValidate.ts:4`, `src/core/projectValidate.ts:5`,
  `src/core/projectValidate.ts:18`, `src/core/projectValidate.ts:21`, `src/core/projectValidate.ts:22` and
  `src/core/projectValidate.ts:23` import no name (`import {} from './build'` and the like): four are empty value imports and two
  are empty type imports. With `verbatimModuleSyntax` on (root `tsconfig.app.json`), an empty value import is kept as a
  side-effect import, so part of the file's measured fan-out of 16 carries no symbol. The same leftovers are in
  `src/core/projectProfiles.ts:5`, `src/core/projectProfiles.ts:6`, `src/core/projectProfiles.ts:10`,
  `src/core/projectProfiles.ts:13`, `src/core/projectWorktops.ts:5`, `src/core/projectWorktops.ts:6`,
  `src/core/projectWorktops.ts:9` and `src/core/projectWorktops.ts:11` (measured with
  `grep -n "import {} from\|import type {} from" -r src/core`: 14 lines in three files). They make validation
  depend on the calculation engine and the nesting package for no symbol. Removing them is safe by reading (no
  imported module has load-time effects that these files need) but was not run.
- **What would break if it were extracted**: nothing; it is a leaf consumer of types and small validators.
  Splitting it into one function per section is mechanical and already begun (`validateVariables`,
  `validateLists`).

### Hotspot: `src/core/room.ts`

- **Who depends on it** (measured): 43 production files (import edges: 34 from core files, 24 from ui, 6 from
  viewer, 3 from store, 2 from persist); 11 of the 43 import types only. Most used, by edges: the `Room` type (31),
  `wallLength` (15), `WallFinish` (10), `wallInward` (9).
- **What is inside** (verified by reading the export list): the types (`src/core/room.ts:29`,
  `src/core/room.ts:48`), wall and floor finishes (`src/core/room.ts:114`), room shapes and size checks
  (`src/core/room.ts:164`), wall geometry (`src/core/room.ts:295`), `roomChecks` (`src/core/room.ts:531`),
  `serviceChecks` (`src/core/room.ts:724`), `validateRoom` (`src/core/room.ts:938`).
- **What would break if it were extracted**: `projectDoc.ts` imports the `Room` type, so the type must sit below
  the project document; the checks import piece boxes and belong beside the project checks. A split into types,
  geometry and checks follows those two facts.
- **Measured change** (2026-12-05): churn 22, more than twice the third quartile (10); 20 of the 381 files have
  more, and it shares sixth place in `src/core` with four other files (behind `ro.ts`, 26). Lines added 1 107, deleted 88, for a file of
  1 089 lines: it grew by addition. Churn × complexity score 8 250, eleventh in the repository.
- **Verdict** (changed 2026-12-05): **a candidate for the split described above**, no longer "do nothing unless
  the room becomes a package". That verdict rested on a churn of 3 from an 11-day window; at 22 the file is among
  the most changed in core, and each change lands in a file that 43 production files import. "No rule broken"
  still holds and is why this is not urgent. The smallest step is the types: 11 importers need nothing else, and
  `room.ts` can re-export them so no import line changes (theoretical; nothing was run).

### Hotspot: `src/core/projectModel.ts`, `src/core/roomfill.ts`, `src/core/wallfill.ts`, `src/core/assembly.ts`

- `projectModel.ts` (measured: fan-out 23, the highest in core; `buildProjectModel` 370 lines, cyclomatic 54) is an
  orchestrator: it calls checks that live in their own files. Its length is the list of checks. Do nothing.
- `roomfill.ts` and `wallfill.ts` (measured: 1 310 and 1 090 lines; 3 and 5 production importers; churn 22 and 22)
  are self-contained suggestion engines. They reach most of core (measured: `roomfill.ts` reaches 76 core files)
  but almost nothing reaches them (42 production files, 40 of them in `src/ui` through the screens that offer the
  feature). They are the easiest large files to move or lazy-load. Their churn is high, not low: 22 each, more
  than twice the third quartile (10), with churn × complexity scores of 8 470 and 7 590 (tenth and fourteenth in
  the repository). **Do nothing, kept (2026-12-05) on fan-in alone**: with 3 and 5 importers a change inside them
  stays inside them, and their largest functions (`roomProject` 212 lines, cyclomatic 37; `suggestMixes` 229
  lines, cyclomatic 53) are far below `visit`. The frequent changes do pay for the file size, so "least urgent to
  split" is withdrawn; among the large files with few importers these two are the first to look at again.
- `assembly.ts` (measured: 1 165 lines, fan-out 14; reached by 5 production files, all in `src/ui`) mixes step
  derivation (`src/core/assembly.ts:441`), step edits (`src/core/assembly.ts:356`), wording
  (`src/core/assembly.ts:707`) and project order (`src/core/assembly.ts:1009`). A split would help reading only.
  Kept (2026-12-05): churn 13 is above the third quartile (10), so it is not a low-churn file, but with one
  importer the judgement never rested on churn.

## Runtime and behavioural dependencies that imports do not show

Requirement 5 asks to separate static imports from runtime behaviour. Verified by reading unless marked.

### Module state inside the "pure" core

| Where | State | Written by | Read by | Risk |
|---|---|---|---|---|
| `src/core/wizard/steps.ts:145` | boards the wizard offers, default, version | `setWizardBoards`, called from `src/ui/wizardParts.tsx:705` | every `resolve`, `check`, `suggestions` | call order ([core-wizard.md](../flows/core-wizard.md)) |
| `src/core/catalog/types.ts:141` | `safetyConfirmed` | `setSafetyConfirmed`, called at module load in `src/ui/Catalog.tsx:46` and from `src/ui/CatalogPage.tsx:234` | `insertable` (`src/core/catalog/types.ts:149`) | a core predicate depends on a UI module having loaded; a second copy of the flag lives in `localStorage` |
| `src/core/sellers/index.ts:24` | the load promise of the seller catalog | `loadSellerCatalogs` | same | none found; cleared on failure |
| `src/core/projectMove.ts:215` | `PIECE_WARNINGS`, a `WeakSet` of diagnostic objects | project build | `isPieceWarning` | lost when a diagnostic is copied (theoretical) |
| `packages/i18n/src/index.ts:25` | UI language, dictionaries, recorded messages | `setLang`, `loadDictionary`, every `t`/`tr` | every `t`/`tr`, `warningText` | see [packages.md](packages.md) |

### Identity caches

`src/core/projectPlace.ts:179`, `src/core/fasteners.ts:225`, `src/core/sets.ts:157`, `src/core/ownEdits.ts:293`,
`src/core/replace.ts:54` are `WeakMap`s keyed by a document object. They are correct only while documents are
replaced, never mutated in place; the comment at `src/core/projectPlace.ts:175` states it. The store keeps that
promise (not verified by this batch; store scope). `src/core/wizard/engine.ts:200`,
`src/core/wizard/suggest.ts:87` and `src/core/catalog/printName.ts:13` are bounded or key-complete string-keyed
memos.

### Clocks and randomness

Functions that read the clock take it as a defaulted parameter in most places (`now = new Date()`), which keeps
them testable: `src/core/catalog/index.ts:40`, `src/core/projectVersion.ts:28`, `src/core/sets.ts:491`,
`src/core/wizard/engine.ts:253`, `src/core/zip.ts:37`. Six read it directly: `src/core/projectDoc.ts:495`,
`src/core/design.ts:323`, `src/core/merge.ts:199`, `src/core/groupSize.ts:60`, `src/core/projectTemplate.ts:207`
and the Fusion header `src/core/fusion.ts:99`. Random sources: `newId` (`src/core/design.ts:28`),
`src/core/optimizer.ts:39`, `src/core/stagger.ts:30`, `src/core/account.ts:98` (defaulted parameter). None of these
is inside `buildModel` or `buildProjectModel` (verified by reading their import lists), so the engines stay
deterministic.

### Platform APIs

`CompressionStream` (`src/core/shareCode.ts:72`), `crypto` (`src/core/design.ts:28`, `src/core/account.ts:98`),
`import.meta.glob` (`src/core/catalog/brands/index.ts:9`), a dynamic `?raw` import
(`src/core/sellers/index.ts:21`). "Pure TypeScript" in CLAUDE.md is true in the sense of "no framework"; these
four files need a browser or a Vite build.

### Implicit contracts

1. Diagnostic text is the lookup key for print translation ([core-print-export.md](../flows/core-print-export.md)).
2. Panel ids and cut-row keys are persisted indirectly through overrides (domain relation 2).
3. After an edit the store must run the keep-in-step functions (links, refs, sets, bindings); core offers them, it
   cannot make the caller call them.
4. `placeItem` options are part of the cache key through `JSON.stringify` (`src/core/projectPlace.ts:181`), the
   room included when a piece has back cuts: a large room object is serialised for each such piece on each build
   (theoretical cost, not measured).

## Intended versus actual

| Intended (source) | Actual at the baseline | Label |
|---|---|---|
| "`src/core` imports nothing from React, three or Dexie" (`docs/architecture.md:22`) | True; in fact no third-party import at all. | measured |
| The project parts "import each other one way (Doc ← Place ← Move ← Runs ← Model)" (`docs/architecture.md:90`) | Not so. `projectDoc.ts` imports types from `variables.ts` and `connections.ts` (`src/core/projectDoc.ts:9`, `src/core/projectDoc.ts:11`); `projectPlace.ts` and `common.ts` import each other (`src/core/projectPlace.ts:18`, `src/core/common.ts:9`); `projectRuns.ts` imports `projectWorktops.ts`, which imports `projectModel.ts` (`src/core/projectRuns.ts:2`, `src/core/projectWorktops.ts:32`). The test file documents the true state (one allowed 16-file cycle); the architecture document does not. | verified by reading |
| The diagram lists six core files (`docs/architecture.md:12`) | 148 files. The diagram shows the original nucleus and still describes the main path correctly. | measured |
| "the flat `src/core` (149 files)" (`docs/architecture.md:96`) | 148 `.ts` files, 150 tracked files. | measured |
| A 12-domain grouping "from file names, not from the import graph" (`docs/architecture.md:97`) | 26 of the 148 files are named in no domain of that list: `clamp`, `common`, `csv`, `defLists`, `escapeHtml`, `guards`, `kit`, `limits`, `listValues`, `meshEdit`, `optimizer`, `origin`, `owned`, `panelRoles`, `placement`, `roomEdit`, `roomFloor`, `roomOpenings`, `roomScan`, `roomScanFrame`, `roomWalls`, `shared`, `spaceNames`, `spaceTree`, `stagger`, `variableCore` (measured by a script comparing the names in that section with the file list). By imports, several listed files sit elsewhere: `variables` is listed under "cabinet" but is inside the project cycle; `selection`, `snap`, `align`, `arrange`, `moveTo`, `merge`, `replace`, `linked`, `sets` are listed under "design" but operate on `Project` (verified by reading their headers and imports). | measured / verified |
| "New product families reuse `buildCabinet` where a carcass exists" (ADR-007) | Corner and desk do (`src/core/corner.ts:446`, `src/core/desk.ts:3`). | verified by reading |
| "Checks in `build.ts` do not trust generators" (`docs/architecture.md:23`) | True for the independent checks; the generator's own diagnostics are also passed through unchanged (`src/core/build.ts:37`). | verified by reading |
| Core is "pure" (CLAUDE.md, many file headers) | Pure of frameworks. It holds module state in five places and uses four platform APIs (previous section). | verified by reading |
| Upgrade comment: "Older versions → 14 in memory" (`src/core/design.ts:66`) | `SCHEMA_VERSION` is 15 (`src/core/design.ts:63`); the comment above it says "1 to 14 still load" and is right. A stale number in one comment. | verified by reading |
| Brand products "Shipped with the app" (`src/core/catalog/brands/index.ts:1`) | The glob at `src/core/catalog/brands/index.ts:9` matches no file at the baseline (measured: `data/dependency-graph.json` → `globs`, `matches: 0`; the folder holds only `index.ts` and a README). The Brands list in the UI is therefore empty unless the user's decor brands fill it (UI scope, not read). | measured |
| File headers of `projectProfiles.ts`, `projectValidate.ts`, `projectWorktops.ts`: "moved out of project.ts unchanged" | Unchanged includes 14 empty import statements that import no name. | measured |

Undocumented dependencies found: the UI importing generator defaults from `cabinet.ts`; the UI setting two core
module variables; `catalog/printName.ts` importing a Russian table statically; the print layer's dependence on the
i18n record maps. None is written in `docs/architecture.md`.

## Per-file map

Every `.ts` file of `src/core` appears once below, by full path. Columns: responsibility (verified by reading the
file's header comment and export list); key exports (measured, `data/symbol-inventory.json`); production consumers
by layer (measured, distinct importing files, tests and tools excluded); side effects and module state (verified by
reading the cited line; "none found" means the pattern scan described under Limitations found nothing); tests that
import the file directly (measured by a regex scan of `tests/` and `packages/*/tests/` at the baseline; behaviour may
also be covered through a barrel or a caller, which this column does not show — see `testing-audit.md` of batch
S2-F); complexity (measured); refactoring candidate (judgement, with the reason).

### Kernel and shared types

17 files, 1444 lines (measured).

| File | Responsibility | Key exports | Production consumers (files by layer) | Side effects and module state | Tests importing it | Complexity (measured) | Refactoring candidate |
|---|---|---|---|---|---|---|---|
| `src/core/clamp.ts` | `clamp(v, lo, hi)` for documented ranges. | `clamp` | core 2, ui 1, viewer 1, store 1 | none found | no test imports it directly | 2 lines; max cyclomatic 1 (`clamp`, line 2); longest function 1 lines; fan-in 5, fan-out 0; churn 1 | no - two lines |
| `src/core/csv.ts` | Shared first step of every CSV import: lines and separator. | `csvLines`, `csvSeparator` | core 2 | none found | 1: `csv.test.ts` | 12 lines; max cyclomatic 4 (`csvSeparator`, line 11); longest function 5 lines; fan-in 2, fan-out 0; churn 1 | no - leaf |
| `src/core/designTypes.ts` | The design document `Design`, `CatalogMeta`, kit edits, assembly edits, wizard answers, the catalog `Room` list type. | `Room`, `CatalogMeta`, `KitEdit`, `KIT_EDITS`, `RuleSettings`, `Design` (+4) | core 2 | none found | no test imports it directly | 183 lines; fan-in 2, fan-out 3; churn 1 | no - types only; a change needs an ADR (ADR-011) |
| `src/core/diagnosticCodes.ts` | `Diagnostic`, `Severity`, the closed list `DIAGNOSTIC_CODES` and the `errorDiag`/`warnDiag` makers. | `Severity`, `Diagnostic`, `DIAGNOSTIC_CODES`, `DiagnosticCode`, `isDiagnosticCode`, `errorDiag` (+1) | core 10 | none found | 1: `diagnostic-codes.test.ts` | 229 lines; max cyclomatic 2 (`isDiagnosticCode`, line 215); longest function 5 lines; fan-in 10, fan-out 1; churn 9 | no - one list, checked by a test |
| `src/core/escapeHtml.ts` | Escapes text for HTML and SVG output. | `escapeHtml` | core 1, ui 1 | none found | no test imports it directly | 6 lines; max cyclomatic 1 (`escapeHtml`, line 2); longest function 5 lines; fan-in 2, fan-out 0; churn 1 | no - leaf |
| `src/core/guards.ts` | `isObj`, `isInt`, `isHexColour` for untrusted input; imports nothing. | `isObj`, `isInt`, `isHexColour` | core 12 | none found | 1: `guards.test.ts` | 13 lines; max cyclomatic 4 (`isInt`, line 8); longest function 2 lines; fan-in 12, fan-out 0; churn 2 | no - leaf |
| `src/core/kernelTypes.ts` | `Mm`, `Axis`, `Box`, `Yaw`, `Face` and the coordinate system; imports nothing. | `Mm`, `Axis`, `Box`, `Yaw`, `Face` | core 7 | none found | no test imports it directly | 39 lines; fan-in 7, fan-out 0; churn 1 | no - leaf |
| `src/core/limits.ts` | Position range constants shared by `src/ui` fields and `variables.ts`. | `POSITION_MIN`, `POSITION_MAX` | ui 4, core 1 | none found | no test imports it directly | 6 lines; fan-in 5, fan-out 0; churn 1 | no - leaf |
| `src/core/materialTypes.ts` | Board, edge band, picture, leftover and seller-product reference types. | `Material`, `ProductRef`, `HardwareProduct`, `SellerItem`, `EdgeBandKind`, `EdgeBand` (+6) | core 3 | none found | no test imports it directly | 122 lines; fan-in 3, fan-out 1; churn 1 | no - types only |
| `src/core/modelTypes.ts` | The built model: `Panel`, `PanelRole`, `HardwareItem`, `SpaceOpening`, `FurnitureModel`. | `PanelRole`, `Panel`, `PanelShape`, `PinRows`, `HardwareKind`, `HardwareItem` (+2) | core 1 | none found | no test imports it directly | 185 lines; fan-in 1, fan-out 4; churn 1 | no - types only |
| `src/core/panelRoles.ts` | Role sets: frame roles, front roles, drawer-box roles. | `FRAME_ROLES`, `FRONT_WITH_BLIND_ROLES`, `DRAWER_BOX_ROLES`, `FRONT_ROLES` | core 3, ui 2, viewer 1 | none found | no test imports it directly | 33 lines; fan-in 6, fan-out 1; churn 1 | no - data |
| `src/core/placement.ts` | The `Placement` type (floor, wall, above) of a project piece. | `Placement` | core 7 | none found | no test imports it directly | 14 lines; fan-in 7, fan-out 1; churn 1 | no - one type |
| `src/core/productTypes.ts` | Product parameter types: spaces, fronts, cabinet, desk, corner, panel, frame, panel set, the `Product` union. | `SplitSize`, `DoorsFront`, `FlapFront`, `Front`, `Handle`, `FrontStyle` (+17) | core 4 | none found | no test imports it directly | 407 lines; fan-in 4, fan-out 1; churn 1 | no - types only |
| `src/core/roles.ts` | Material-dialog roles and the generated part roles each covers (`rolesOf`). | `MaterialRole`, `MATERIAL_ROLES`, `MaterialScope`, `ROLE_PANELS`, `rolesOf` | core 3, ui 1, store 1 | none found | no test imports it directly | 70 lines; max cyclomatic 2 (`rolesOf`, line 67); longest function 4 lines; fan-in 5, fan-out 1; churn 1 | no - data |
| `src/core/shopping-types.ts` | `ShopLine` on its own so fasteners and prices do not import the shopping list. | `ShopSection`, `ShopUnit`, `ShopLine` | core 3 | none found | no test imports it directly | 41 lines; fan-in 3, fan-out 1; churn 1 | no - exists to break a cycle (ADR-236) |
| `src/core/types.ts` | Barrel: re-exports the domain types (and the value `KIT_EDITS`) for code outside core. | re-exports only | core 103, ui 34, store 11, viewer 6, persist 3, online 1 | none found | 99: `angled-outline.test.ts`, `arrange.test.ts` … | 68 lines; fan-in 158, fan-out 6; churn 48 | no - a facade with a fixed import path; extracting anything behind it does not change its 158 importers. The file itself changes often (churn 48, third in core), so "stable" would be wrong for its content; the verdict rests on fan-in |
| `src/core/varLimits.ts` | Limits and the name pattern of variables and bindings, kept import-free to avoid a cycle with `design.ts`. | `MAX_VARIABLE_NAME`, `MAX_EXPR`, `MAX_VARIABLES`, `SPLIT_TARGET`, `NAME_RE`, `isDesignTarget` | core 2 | none found | no test imports it directly | 14 lines; max cyclomatic 3 (`isDesignTarget`, line 12); longest function 3 lines; fan-in 2, fan-out 0; churn 2 | no - exists to break a cycle |

### Model: generators and independent checks

15 files, 6309 lines (measured).

| File | Responsibility | Key exports | Production consumers (files by layer) | Side effects and module state | Tests importing it | Complexity (measured) | Refactoring candidate |
|---|---|---|---|---|---|---|---|
| `src/core/build.ts` | `buildModel`: dispatches to the generator, applies board and band overrides, runs the independent checks, rules, variable and stagger diagnostics. | `buildModel`, `hasErrors` | core 14, ui 4, store 2 | none found | 72: `angled-outline.test.ts`, `arrange.test.ts` … | 276 lines; max cyclomatic 52 (`buildModel`, line 22); longest function 253 lines; fan-in 20, fan-out 16; churn 20 | no - it is the single entry ADR-004 wants; 253 lines of sequential checks read top to bottom |
| `src/core/cabinet.ts` | The carcass generator: sides, top, bottom, back, plinth, the recursive space visitor (shelves, drawers, hanging, splits), fronts, handles, hinges, pin rows. | `PartialModel`, `INTERNAL_DRAWER_SETBACK`, `DEFAULT_SLIDING_OVERLAP`, `DEFAULT_SLIDING_TRACK`, `slidingTrackDepth`, `noFrontRoomMessage` (+7) | core 6, ui 2 | none found | 3: `constructions.test.ts`, `fuzz.test.ts` … | 1585 lines; max cyclomatic 133 (`visit`, line 610); longest function 1225 lines; fan-in 8, fan-out 4; churn 32 | yes - `buildCabinet` is one 1225-line function whose inner `visit` closure is 839 lines; the closures share `out`, ids and materials, so a one-step split is a rewrite of the generator; churn 32 is high (third quartile 10; 14 of 381 files have more), so "do nothing until it must change" no longer defers anything; see the hotspot section (verdict changed 2026-12-05) |
| `src/core/clearance.ts` | Opening clearances of doors, drawers and flaps as boxes in the piece's coordinates. | `Clearance`, `reachesArc`, `localClearances` | core 2 | none found | 3: `clearance.test.ts`, `diagnostic-golden.test.ts` … | 114 lines; max cyclomatic 12 (`localClearances`, line 67); longest function 48 lines; fan-in 2, fan-out 1; churn 5 | no |
| `src/core/corner.ts` | Corner cabinets (blind, L, diagonal) composed from two `buildCabinet` calls. | `buildCorner` | core 1 | none found | no test imports it directly | 615 lines; max cyclomatic 36 (`buildDiagonal`, line 139); longest function 271 lines; fan-in 1, fan-out 5; churn 17 | no - reuses the generator as ADR-007 asks |
| `src/core/desk.ts` | Desk: worktop, gables, modesty panel and pedestals built by `buildCabinet`. | `buildDesk` | core 1 | none found | no test imports it directly | 177 lines; max cyclomatic 31 (`buildDesk`, line 38); longest function 140 lines; fan-in 1, fan-out 6; churn 8 | no - the one allowed `./design` import (G-491) is small |
| `src/core/frame.ts` | Frame furniture (table, bench, stool, chair, bed) from legs, rails, slats and tops. | `seatingDefaults`, `buildFrame` | core 1, ui 1 | none found | 1: `sizing-defaults.test.ts` | 623 lines; max cyclomatic 70 (`buildFrame`, line 63); longest function 341 lines; fan-in 2, fan-out 5; churn 12 | no (weak) - `buildFrame` is 341 lines with one branch per kind; only `build.ts` calls it |
| `src/core/geometry.ts` | Integer box arithmetic: overlap, containment, union, exact `distribute`/`equalParts`, `cutDimensions`. | `isMm`, `box`, `sizeOn`, `startOn`, `endOn`, `boxCentre` (+18) | core 31, viewer 7, ui 6 | none found | 11: `constructions.test.ts`, `core.test.ts` … | 300 lines; max cyclomatic 9 (`cutDimensions`, line 217); longest function 29 lines; fan-in 44, fan-out 1; churn 11 | no - small pure functions, 44 importers use them as intended |
| `src/core/materials.ts` | Material labels, band rules, and the parsers and validators of the user's decor and band lists (CSV). | `MAKERS`, `KINDS`, `makerName`, `kindName`, `materialLabel`, `materialLabelProblems` (+25) | core 11, ui 6, persist 1, store 1 | none found | 10: `band-list.test.ts`, `catalog-families-210.test.ts` … | 574 lines; max cyclomatic 18 (`bandProblems`, line 119); longest function 85 lines; fan-in 19, fan-out 4; churn 15 | no (weak) - two concerns (band rules used by the model; CSV list parsing used by UI and persist) in one file; they share types only |
| `src/core/outline.ts` | Plan outlines of flat panels: exact integer polygon union and shared length. | `Pt`, `footprint`, `rectOf`, `sharedLength`, `unionOutline`, `bounds2` (+1) | core 8, persist 1 | none found | 3: `common-shapes.test.ts`, `room-glb.test.ts` … | 120 lines; max cyclomatic 9 (`unionOutline`, line 75); longest function 31 lines; fan-in 9, fan-out 1; churn 2 | no |
| `src/core/panel.ts` | A front with no carcass (appliance door, cover panel, filler). | `buildPanel` | core 1 | none found | no test imports it directly | 103 lines; max cyclomatic 19 (`buildPanel`, line 18); longest function 86 lines; fan-in 1, fan-out 4; churn 5 | no |
| `src/core/panelset.ts` | Loose panels placed by lie and position, with screwed joints. | `placedBox`, `buildPanelSet` | core 2 | none found | no test imports it directly | 167 lines; max cyclomatic 15 (`buildPanelSet`, line 45); longest function 123 lines; fan-in 2, fan-out 4; churn 6 | no |
| `src/core/rules.ts` | Construction guidance registry (shelf span, door width, hanger depth, tip-over) run after the checks. | `RULE_DEFAULTS`, `runRules` | core 1, ui 1 | none found | 1: `wallfill.test.ts` | 298 lines; max cyclomatic 12 (`check`, line 225); longest function 56 lines; fan-in 2, fan-out 3; churn 13 | no - already a registry |
| `src/core/shape.ts` | Shaped parts: tilt and profile solids, their bounds, overlap test and shape problems. | `V3`, `rotateAbout`, `profileWorld`, `Solid`, `solidOf`, `aabbOf` (+8) | core 10, viewer 2, ui 1 | none found | 3: `fuzz.test.ts`, `run-parts.test.ts` … | 325 lines; max cyclomatic 11 (`shapeProblems`, line 168); longest function 57 lines; fan-in 13, fan-out 3; churn 9 | no |
| `src/core/stagger.ts` | Staggered rows of a split: seeded divider positions and their independent diagnostics. | `DEFAULT_STAGGER_WIDTHS`, `seeded`, `newSeed`, `dividerPositions`, `staggerRows`, `rowSpans` (+3) | core 2, ui 1, store 1 | random seed (`src/core/stagger.ts:30`) | 3: `highlights.test.ts`, `stagger-project.test.ts` … | 255 lines; max cyclomatic 13 (`staggerRows`, line 75); longest function 43 lines; fan-in 4, fan-out 3; churn 1 | no |
| `src/core/variableCore.ts` | Formula tokenizer and evaluator, binding targets on one piece, a piece's own variables and their diagnostics. | `ProjectVariable`, `Binding`, `isBindTarget`, `nameProblem`, `FUNCTIONS`, `isFunctionName` (+21) | core 4 | none found | no test imports it directly | 777 lines; max cyclomatic 30 (`primary`, line 243); longest function 122 lines; fan-in 4, fan-out 7; churn 2 | no - split from `variables.ts` on purpose so the model never reaches the project |

### Design document and editing one piece

11 files, 3070 lines (measured).

| File | Responsibility | Key exports | Production consumers (files by layer) | Side effects and module state | Tests importing it | Complexity (measured) | Refactoring candidate |
|---|---|---|---|---|---|---|---|
| `src/core/counts.ts` | Quick counts for the selected space and one step up or down. | `CountKey`, `MAX_DIVIDERS`, `MAX_SHELVES`, `MAX_DRAWERS`, `countSubject`, `countRows` (+2) | ui 3, store 3, core 1 | none found | 3: `audit-extra.test.ts`, `counts.test.ts` … | 164 lines; max cyclomatic 20 (`stepCount`, line 124); longest function 52 lines; fan-in 7, fan-out 4; churn 10 | no |
| `src/core/design.ts` | Ids (`newId`), default boards and sheets, product defaults and built-in templates, space-tree operations, schema upgrade, `validateDesign`. | `newId`, `renew`, `DEFAULT_KERF`, `DEFAULT_MOUNT_HEIGHT`, `defaultSheetFor`, `sheetOf` (+41) | core 45, ui 18, persist 6, store 5, online 1 | random id (`src/core/design.ts:31`); clock (`src/core/design.ts:323`) | 154: `account-ui.test.tsx`, `align.test.ts` … | 1662 lines; max cyclomatic 156 (`validateDesign`, line 1185); longest function 332 lines; fan-in 75, fan-out 9; churn 52 | yes - four concerns in 1662 lines; `validateDesign` (332 lines, cyclomatic 156) and its helpers are about half the file and are imported by 13 call sites, while 43 of its 75 importing files import `newId` and 18 import nothing else |
| `src/core/history.ts` | Names an undo step from the difference between two project states. | `describeChange` | store 1 | none found | 4: `connections.test.ts`, `drag.test.ts` … | 88 lines; max cyclomatic 41 (`describeChange`, line 18); longest function 71 lines; fan-in 1, fan-out 2; churn 8 | no |
| `src/core/kit.ts` | Kit lock checks the store runs before an edit. | `kitBlocked`, `unlockKit` | store 1 | none found | 1: `kits.test.ts` | 48 lines; max cyclomatic 6 (`kitBlocked`, line 28); longest function 13 lines; fan-in 1, fan-out 2; churn 1 | no |
| `src/core/ownEdits.ts` | A piece's own edits against its catalog template and carrying them to another design. | `settingsDiff`, `ownEdits`, `carryEdits`, `carryText`, `resolveItem`, `syncRef` | store 1 | WeakMap cache (`src/core/ownEdits.ts:293`) | 3: `fuzz.test.ts`, `own-edits-proto.test.ts` … | 306 lines; max cyclomatic 20 (`setPath`, line 162); longest function 40 lines; fan-in 1, fan-out 9; churn 9 | no |
| `src/core/pieceSize.ts` | The outside size fields of a product and resizing it. | `SizeField`, `sizeFields`, `resizeProduct`, `bedSizeFields`, `resizeBed` | core 3, store 3, ui 2 | none found | 8: `audit-checks.test.ts`, `audit-extra.test.ts` … | 96 lines; max cyclomatic 10 (`sizeFields`, line 18); longest function 48 lines; fan-in 8, fan-out 2; churn 6 | no |
| `src/core/selectPath.ts` | Tap selection from the outside in, focus looks, selection box. | `Selection`, `pathAt`, `drill`, `insidePiece`, `deepestAt`, `drillIn` (+8) | ui 6, store 3, viewer 2, core 1 | none found | 4: `angled-outline.test.ts`, `enter-and-focus.test.tsx` … | 143 lines; max cyclomatic 13 (`drillIn`, line 62); longest function 23 lines; fan-in 12, fan-out 2; churn 6 | no |
| `src/core/spaceNames.ts` | Where a space sits among its siblings, in words. | `spacePlace`, `placed`, `KIND_LABEL`, `WHOLE_LABEL`, `spaceName`, `nameOfSpace` | ui 3, core 1 | none found | 1: `space-names.test.ts` | 63 lines; max cyclomatic 9 (`spacePlace`, line 10); longest function 19 lines; fan-in 4, fan-out 3; churn 4 | no |
| `src/core/spaceTree.ts` | Rows of the structure tree and ancestor ids. | `structureRows`, `ancestorIds` | ui 1 | none found | 1: `space-tree.test.ts` | 62 lines; max cyclomatic 7 (`walk`, line 35); longest function 30 lines; fan-in 1, fan-out 4; churn 3 | no |
| `src/core/styles.ts` | Style suggestions: built-in and user styles applied through finish scope. | `Style`, `HANDLE_NAMES`, `builtInStyles`, `handleKindOf`, `withHandleKind`, `yourStyles` (+1) | ui 2, store 2, core 1 | none found | 3: `history.test.ts`, `i18n-data.test.ts` … | 174 lines; max cyclomatic 9 (`yourStyles`, line 96); longest function 35 lines; fan-in 5, fan-out 6; churn 6 | no |
| `src/core/surface.ts` | Pictures on boards: accepted files, size limits, face mapping, UVs, base64 helpers. | `MAX_FILE_PICTURES`, `MAX_IMAGE_BYTES`, `MAX_TILE`, `FINISHES`, `isFinish`, `finishLook` (+17) | core 5, ui 4, persist 2, viewer 2, store 1 | none found | 7: `guards.test.ts`, `look-render.test.ts` … | 264 lines; max cyclomatic 18 (`pictureFileProblems`, line 193); longest function 25 lines; fan-in 14, fan-out 4; churn 13 | no |

### Project: pieces in a room

40 files, 14675 lines (measured).

| File | Responsibility | Key exports | Production consumers (files by layer) | Side effects and module state | Tests importing it | Complexity (measured) | Refactoring candidate |
|---|---|---|---|---|---|---|---|
| `src/core/align.ts` | Align and distribute selected pieces. | `AlignHow`, `alignItems`, `distributeItems`, `skippedText` | store 2 | none found | 3: `align.test.ts`, `audit-aligning.test.ts` … | 352 lines; max cyclomatic 14 (`liftEach`, line 68); longest function 80 lines; fan-in 2, fan-out 6; churn 15 | no |
| `src/core/arrange.ts` | Duplicate, mirror and turn a piece about its centre. | `HANDED_FIELDS`, `mirrorSpace`, `NOTHING_TO_MIRROR`, `mirrorDesign`, `duplicateItem`, `turnAboutCentre` (+6) | core 2, ui 1, store 1 | none found | 15: `arrange.test.ts`, `audit-aligning.test.ts` … | 458 lines; max cyclomatic 21 (`mirrorDesign`, line 87); longest function 78 lines; fan-in 4, fan-out 9; churn 21 | no |
| `src/core/common.ts` | A common top or bottom across pieces: how members are built, the joined panel, its checks. | `CommonBuild`, `commonDesign`, `commonTopRole`, `commonPanelCheck`, `pruneCommon`, `commonBuilds` (+1) | core 4, store 2, ui 1 | none found | 2: `common-panel.test.ts`, `common-shapes.test.ts` | 392 lines; max cyclomatic 54 (`commonPanelCheck`, line 111); longest function 149 lines; fan-in 7, fan-out 5; churn 7 | no |
| `src/core/compat.ts` | Compatibility rules as a data table and their evaluation for pieces that touch. | `Mount`, `JoinKind`, `CompatRule`, `COMPAT_RULES`, `compatRule`, `mountOf` (+5) | core 7, ui 1 | none found | 7: `catalog-families-210.test.ts`, `compat.test.ts` … | 403 lines; max cyclomatic 11 (`evaluate`, line 314); longest function 20 lines; fan-in 8, fan-out 5; churn 14 | no - already data-driven |
| `src/core/connections.ts` | Stored connections between pieces and to walls: kinds, checks, moving sets. | `ConnectionKind`, `Connection`, `isConnected`, `connectedTo`, `wallsOf`, `connectionsOf` (+18) | core 8, ui 3, store 2, viewer 1 | none found | 5: `connections-typed.test.ts`, `connections.test.ts` … | 578 lines; max cyclomatic 24 (`settleConnections`, line 354); longest function 52 lines; fan-in 14, fan-out 10; churn 7 | no |
| `src/core/defLists.ts` | Definition lists: add, rename, link, override. | `listNameProblem`, `addList`, `renameList`, `setListValue`, `removeList`, `listUsers` (+2) | ui 1, store 1 | none found | 1: `definition-lists.test.ts` | 149 lines; max cyclomatic 6 (`items (callback of map)`, line 112); longest function 22 lines; fan-in 2, fan-out 6; churn 2 | no |
| `src/core/drag3d.ts` | Turns a pointer ray into a floor point and the same drop a plan drag gives. | `FloorPoint`, `Ray`, `MAX_REACH`, `floorPoint`, `axisPoint`, `floorDrop` (+2) | viewer 4, store 2, core 1 | none found | 4: `drag3d.test.ts`, `model-move-3d.test.ts` … | 125 lines; max cyclomatic 8 (`axisPoint`, line 51); longest function 21 lines; fan-in 7, fan-out 6; churn 5 | no |
| `src/core/envelopes.ts` | Chair, installation and service clearance boxes and their checks. | `ServiceSide`, `SERVICE_SIDES`, `MAX_ZONE_DEPTH`, `ItemZones`, `Envelope`, `kneeSpan` (+6) | core 5, ui 1, viewer 1 | none found | 1: `envelopes.test.ts` | 244 lines; max cyclomatic 15 (`envelopeChecks`, line 128); longest function 74 lines; fan-in 7, fan-out 7; churn 7 | no |
| `src/core/finish.ts` | Finish scope and the Material dialog writes: boards and bands per role, part, run or project. | `FinishRole`, `FinishScope`, `projectBoards`, `roleBoard`, `putRoleBoard`, `finishTargets` (+13) | ui 4, core 4, store 3 | none found | 6: `defaults.test.ts`, `finish.test.ts` … | 493 lines; max cyclomatic 31 (`writeRole`, line 188); longest function 71 lines; fan-in 11, fan-out 8; churn 12 | no |
| `src/core/groupMove.ts` | Carries a move to the whole group. | `withGroups`, `carryGroups` | core 3, store 1 | none found | 1: `group-size.test.ts` | 114 lines; max cyclomatic 10 (`follow`, line 24); longest function 51 lines; fan-in 4, fan-out 4; churn 5 | no |
| `src/core/groupSize.ts` | The size of a group as a whole and resizing it. | `WidthSplit`, `groupSizeFields`, `resizeGroup` | store 2, ui 1 | clock (`src/core/groupSize.ts:60`) | 2: `group-size.test.ts`, `stagger-project.test.ts` | 225 lines; max cyclomatic 25 (`resizeGroup`, line 116); longest function 110 lines; fan-in 3, fan-out 7; churn 7 | no |
| `src/core/height.ts` | Changing a wall unit's height from the 3D view. | `heightLabel`, `heightDraggable`, `dragHeight`, `setWallHeight`, `snapWallHeight` | viewer 2, ui 1, store 1 | none found | 3: `group-size.test.ts`, `kitchen-corners.test.ts` … | 124 lines; max cyclomatic 18 (`snapWallHeight`, line 75); longest function 50 lines; fan-in 4, fan-out 6; churn 6 | no |
| `src/core/insertTemplate.ts` | Inserts a project template into an open project as fresh copies. | `droppedWallConnections`, `keptVariables`, `insertTemplate` | ui 1, store 1 | none found | 5: `connections-typed.test.ts`, `history.test.ts` … | 126 lines; max cyclomatic 23 (`insertTemplate`, line 52); longest function 75 lines; fan-in 2, fan-out 6; churn 9 | no |
| `src/core/linked.ts` | Linked copies sharing one design. | `linkCount`, `pruneLinks`, `addLinkedCopy`, `propagateLinks`, `sameDesign`, `identicalPieces` (+1) | ui 1, core 1, store 1 | none found | 4: `back-to-project-commit.test.ts`, `connections-typed.test.ts` … | 182 lines; max cyclomatic 13 (`propagateLinks`, line 71); longest function 39 lines; fan-in 3, fan-out 4; churn 5 | no |
| `src/core/listValues.ts` | Values side of definition lists, kept free of the project files to stay out of the cycle. | `listOf`, `dropListValues`, `valueSource`, `listValues`, `listDiagnostics` | core 3 | none found | no test imports it directly | 140 lines; max cyclomatic 16 (`listDiagnostics`, line 94); longest function 47 lines; fan-in 3, fan-out 3; churn 1 | no |
| `src/core/merge.ts` | Merging two touching cabinets into one. | `mergeCandidates`, `mergeItems` | ui 1, store 1 | clock (`src/core/merge.ts:199`) | 3: `editing-flows.test.ts`, `lock.test.ts` … | 267 lines; max cyclomatic 18 (`issuesOf`, line 89); longest function 93 lines; fan-in 2, fan-out 8; churn 14 | no |
| `src/core/moveTo.ts` | One-tap "Move to" actions (wall, floor, neighbour, corner, centre). | `MOVE_TO_ACTIONS`, `MoveToAction`, `MOVE_TO_LABELS`, `moveToOptions`, `moveTo` | store 3, ui 1 | none found | 3: `move-to-block.test.ts`, `move-to.test.ts` … | 681 lines; max cyclomatic 60 (`plan`, line 289); longest function 133 lines; fan-in 4, fan-out 9; churn 7 | no |
| `src/core/pieceLocks.ts` | Board and construction locks. | `BOARDS_LOCKED_HINT`, `CONSTRUCTION_LOCKED_HINT`, `isBoardsLocked`, `isConstructionLocked`, `CONSTRUCTION_KEYS`, `boardsChanged` (+5) | ui 2, store 1 | none found | 2: `editing-flows.test.ts`, `piece-locks.test.ts` | 127 lines; max cyclomatic 7 (`boardsChanged`, line 64); longest function 13 lines; fan-in 3, fan-out 3; churn 3 | no |
| `src/core/project.ts` | Barrel: re-exports the eight project files for code outside core. | re-exports only | ui 26, store 9, viewer 2, persist 2 | none found | 125: `align.test.ts`, `angled-outline.test.ts` … | 18 lines; fan-in 39, fan-out 8; churn 76 | no - facade; no core file may import it (test) |
| `src/core/projectDoc.ts` | The project document: `Project`, `ProjectItem`, run parts, requests, schema versions and their `*_SINCE` constants, `newProject`, pruning. | `QuarterTurn`, `SizeAxis`, `SIZE_AXES`, `ProjectItem`, `DefinitionList`, `ProjectSettings` (+52) | core 51 | clock in `newProject` (`src/core/projectDoc.ts:495`) | no test imports it directly | 510 lines; max cyclomatic 5 (`pictureHolders`, line 460); longest function 13 lines; fan-in 51, fan-out 10; churn 1 | no - types plus version constants; a change needs an ADR |
| `src/core/projectModel.ts` | `buildProjectModel`: places every item, merges materials, runs every project-level check, returns `ProjectModel`. | `materialKey`, `ProjectModel`, `runMaterial`, `buildProjectModel` | core 17 | none found | no test imports it directly | 672 lines; max cyclomatic 54 (`buildProjectModel`, line 72); longest function 370 lines; fan-in 17, fan-out 23; churn 1 | yes (weak) - `buildProjectModel` is 370 lines and imports 23 files; it is an orchestrator of checks already written elsewhere, so a split only moves the list |
| `src/core/projectMove.ts` | Placement resolution, drag and tap positions, turns, placement locks, removal, placement issues. | `placementBases`, `resolvePlacements`, `boundsOf`, `DRAG_STEP`, `dragPosition`, `tapPosition` (+24) | core 21 | WeakSet tagging diagnostics (`src/core/projectMove.ts:215`) | no test imports it directly | 452 lines; max cyclomatic 15 (`placementIssues`, line 391); longest function 62 lines; fan-in 21, fan-out 9; churn 1 | no |
| `src/core/projectPlace.ts` | `placeItem`: builds one item with `buildModel` and moves its panels, clearances and envelopes into the room; cached per item. | `rotateBox`, `PlacedPiece`, `roomToPiece`, `pieceBoxToRoom`, `placeItem`, `placedBounds` (+2) | core 28 | WeakMap cache of placed pieces (`src/core/projectPlace.ts:179`) | no test imports it directly | 483 lines; max cyclomatic 22 (`backCutsOf`, line 396); longest function 114 lines; fan-in 28, fan-out 12; churn 1 | no - the cache contract is the point of the file (ADR-221) |
| `src/core/projectProfiles.ts` | Moulding profiles, repair fillers, worktop edges, and the project cut list, hardware and nesting jobs. | `profileBounds`, `profileValid`, `parseProfile`, `profileText`, `trimSection`, `trimProfileChecks` (+9) | core 7 | none found | no test imports it directly | 535 lines; max cyclomatic 18 (`planRepairFiller`, line 162); longest function 133 lines; fan-in 7, fan-out 20; churn 6 | yes (weak) - `projectCutlist`, `projectHardware` and `projectNestingJobs` are output functions living in a profiles file, and they are what makes this file import `buildProjectModel` |
| `src/core/projectRuns.ts` | Runs of pieces: gaps, run panels, run handles, sinks, hobs and cut-outs. | `spans`, `leftNeighbour`, `trySetGap`, `setGapLeft`, `plinthCovered`, `runPanel` (+18) | core 7 | none found | no test imports it directly | 657 lines; max cyclomatic 17 (`cutoutOutlines`, line 582); longest function 52 lines; fan-in 7, fan-out 10; churn 1 | no (see cycle) |
| `src/core/projectSettings.ts` | Project-wide settings and which pieces follow them. | `SettingKey`, `SETTING_KEYS`, `SETTING_LABEL`, `withSettings`, `Follows`, `effectiveSettings` (+6) | ui 3, store 3, core 2 | none found | 3: `definition-lists.test.ts`, `fuzz.test.ts` … | 284 lines; max cyclomatic 21 (`settingText`, line 160); longest function 35 lines; fan-in 8, fan-out 8; churn 10 | no |
| `src/core/projectTemplate.ts` | Project templates: make from a project, make a project from one, validate. | `TEMPLATE_SCHEMA`, `TEMPLATE_RUN_EXTRAS`, `ProjectTemplate`, `remapRunExtras`, `remapRunRequests`, `remapRunKey` (+5) | core 3, ui 3, store 2, persist 2 | clock (`src/core/projectTemplate.ts:207`) | 14: `backup.test.ts`, `catalog-families-210.test.ts` … | 650 lines; max cyclomatic 156 (`validateProjectTemplate`, line 434); longest function 217 lines; fan-in 10, fan-out 12; churn 15 | yes (weak) - `validateProjectTemplate` is 217 lines, cyclomatic 156; same shape as `validateProject` |
| `src/core/projectValidate.ts` | `validateProject`: structural validation of a saved or imported project document. | `MAX_PROJECT_ITEMS`, `validateProject` | core 4 | none found | 1: `security-fixes.test.ts` | 858 lines; max cyclomatic 380 (`validateProject`, line 191); longest function 620 lines; fan-in 4, fan-out 16; churn 9 | yes - `validateProject` is one 620-line function, cyclomatic 380, the highest in the repository; `validateVariables` and `validateLists` show the section-per-function shape it could take without changing behaviour |
| `src/core/projectVersion.ts` | Kept versions of a project: make, validate, restore. | `ProjectVersion`, `VERSION_KIND_TEXT`, `makeVersion`, `validateVersion`, `restoredProject` | store 2, ui 1, core 1, persist 1 | clock default (`src/core/projectVersion.ts:28`) | 10: `backup.test.ts`, `editor-nav.test.tsx` … | 61 lines; max cyclomatic 12 (`validateVersion`, line 39); longest function 15 lines; fan-in 5, fan-out 4; churn 5 | no |
| `src/core/projectWorktops.ts` | Worktop corners and joints, run planning (`planRuns`), run-part suggestions and requests. | `runPartKey`, `facesPlusX`, `worktopCorners`, `runPartNames`, `worktopJointCuts`, `worktopJointLines` (+7) | core 9 | none found | 1: `run-connections.test.ts` | 765 lines; max cyclomatic 28 (`(callback of forEach)`, line 331); longest function 355 lines; fan-in 9, fan-out 15; churn 5 | no (see cycle) |
| `src/core/repairs.ts` | Repairs offered for project diagnostics, each proven by building the result. | `Repair`, `applicable`, `mayRepair`, `sameProblem`, `settle`, `moveItem` (+2) | ui 2, store 1, core 1 | none found | 7: `audit-extra.test.ts`, `catalog-families-210.test.ts` … | 627 lines; max cyclomatic 44 (`candidates`, line 391); longest function 91 lines; fan-in 4, fan-out 17; churn 15 | no |
| `src/core/replace.ts` | Replacing a piece with a compatible catalog alternative. | `placeKind`, `fitsPlacement`, `ReplaceOption`, `ownWidth`, `replaceOptions`, `designEdited` (+3) | store 2, ui 2 | WeakMap cache (`src/core/replace.ts:54`) | 2: `replace.test.ts`, `template-revision.test.ts` | 237 lines; max cyclomatic 14 (`replaceReport`, line 201); longest function 37 lines; fan-in 4, fan-out 12; churn 10 | no |
| `src/core/selection.ts` | Multi-selection and saved groups: bounds, move, turn, duplicate, mirror, hit tests. | `Group`, `groupOf`, `sameIds`, `selectionBounds`, `movedTo`, `moveItems` (+10) | core 3, ui 2, store 2 | none found | 12: `audit-extra.test.ts`, `connections.test.ts` … | 330 lines; max cyclomatic 5 (`moveItems`, line 85); longest function 32 lines; fan-in 7, fan-out 8; churn 14 | no |
| `src/core/setRoom.ts` | The room of a value set translated to the set origin. | `VariableSet`, `roomAt`, `setRooms` | core 3, ui 1, viewer 1 | none found | no test imports it directly | 42 lines; max cyclomatic 4 (`roomAt`, line 17); longest function 13 lines; fan-in 5, fan-out 1; churn 2 | no |
| `src/core/sets.ts` | Value sets: duplicates per set, syncing them, a project from a set. | `setProgress`, `setComplete`, `addSet`, `updateSet`, `removeSet`, `setMembers` (+2) | store 3, ui 1 | WeakMap cache (`src/core/sets.ts:157`); clock default (`src/core/sets.ts:491`) | 2: `connections.test.ts`, `sets.test.ts` | 583 lines; max cyclomatic 36 (`syncSets`, line 196); longest function 120 lines; fan-in 4, fan-out 8; churn 13 | no |
| `src/core/shared.ts` | Neighbours sharing one side panel: builds, pins, checks. | `SharedBuild`, `sharedDesign`, `sharedSideCheck`, `pruneShared`, `sharedBuilds`, `withSharedPins` | core 4, store 2, ui 1 | none found | 1: `shared-sides.test.ts` | 305 lines; max cyclomatic 31 (`sharedSideCheck`, line 114); longest function 100 lines; fan-in 7, fan-out 4; churn 6 | no |
| `src/core/sizeLock.ts` | Size locks per piece and per axis; what a resize is blocked by. | `SIZE_LOCKED_HINT`, `isSizeLocked`, `lockedAxes`, `hasAnyLock`, `isAxisLocked`, `setAxisLocked` (+5) | ui 5, core 4, store 1 | none found | 7: `back-to-project-commit.test.ts`, `editing-flows.test.ts` … | 139 lines; max cyclomatic 8 (`sameSize`, line 86); longest function 22 lines; fan-in 10, fan-out 5; churn 8 | no |
| `src/core/snap.ts` | Snapping a dragged piece to neighbours and walls; drop targets. | `SNAP_RANGE`, `Axis`, `pieceConnectors`, `roomConnectors`, `connectorsOf`, `SnapResult` (+3) | core 6, viewer 3, ui 2 | none found | 8: `align.test.ts`, `catalog-drop-3d.test.ts` … | 697 lines; max cyclomatic 44 (`snapDrag`, line 256); longest function 239 lines; fan-in 11, fan-out 8; churn 15 | no |
| `src/core/templateRevision.ts` | Whether a piece's template has a newer revision. | `TemplateStatus`, `latestRevision`, `templateStatus`, `newerText`, `newerCount` | ui 2 | none found | 2: `save-to-catalog.test.ts`, `template-revision.test.ts` | 68 lines; max cyclomatic 7 (`templateStatus`, line 42); longest function 16 lines; fan-in 2, fan-out 4; churn 4 | no |
| `src/core/variables.ts` | Project variables and bindings: scope, applying bindings, diagnostics, CRUD. | `scopeFor`, `applyBindings`, `REQUEST_TARGET_LABEL`, `setRequestBinding`, `variableDiagnostics`, `bindingOf` (+7) | core 6, store 3, ui 2 | none found | 12: `back-to-project-commit.test.ts`, `catalog-families-210.test.ts` … | 522 lines; max cyclomatic 26 (`variableDiagnostics`, line 214); longest function 111 lines; fan-in 11, fan-out 8; churn 16 | no (see cycle) |

### Room, room fill and display models

15 files, 6289 lines (measured).

| File | Responsibility | Key exports | Production consumers (files by layer) | Side effects and module state | Tests importing it | Complexity (measured) | Refactoring candidate |
|---|---|---|---|---|---|---|---|
| `src/core/meshEdit.ts` | Typed move, turn and scale of one mesh node as matrix arithmetic. | `MeshEdit`, `EditField`, `NEUTRAL_EDIT`, `isNeutral`, `parseEdit`, `tryEdit` (+1) | viewer 1, ui 1 | none found | 1: `mesh-edit.test.ts` | 216 lines; max cyclomatic 17 (`tryEdit`, line 153); longest function 58 lines; fan-in 2, fan-out 1; churn 2 | no |
| `src/core/model3d.ts` | Display-only 3D models: file check, item shape, validation, box and checks. | `MODEL_LIMITS`, `ModelFormat`, `ModelTurn`, `ModelFront`, `ModelSize`, `ModelItem` (+18) | core 7, persist 3, viewer 2, ui 2, store 1 | none found | 9: `audit-extra.test.ts`, `audit-views.test.tsx` … | 444 lines; max cyclomatic 23 (`checkGltf`, line 260); longest function 85 lines; fan-in 15, fan-out 6; churn 11 | no |
| `src/core/modelPlace.ts` | Dragging and dropping a display-only model like a piece. | `liftModel`, `modelDrop`, `moveModelTo` | core 1, ui 1, store 1 | none found | 2: `model-move-3d.test.ts`, `room-surfaces.test.ts` | 141 lines; max cyclomatic 20 (`modelDrop`, line 57); longest function 67 lines; fan-in 3, fan-out 7; churn 4 | no |
| `src/core/planPicture.ts` | A plan picture to trace over: scale and placement. | `PlanPicture`, `planScale`, `planPictureRect`, `roomToPicture`, `newPlanPicture`, `planPictureProblems` | core 4, ui 2 | none found | 3: `audit-room.test.ts`, `audit-rest.test.tsx` … | 82 lines; max cyclomatic 16 (`planPictureProblems`, line 64); longest function 19 lines; fan-in 6, fan-out 4; churn 4 | no |
| `src/core/room.ts` | The room: types, shapes, wall geometry, wall and floor finishes, room checks, service checks, `validateRoom`. | `DEFAULT_ROOM_HEIGHT`, `isService`, `DEFAULT_PIPE_ZONE`, `DEFAULT_OUTLET_ZONE`, `RoomFeature`, `Room` (+40) | core 22, ui 14, store 3, viewer 3, persist 1 | none found | 29: `assembly.test.ts`, `audit-room.test.ts` … | 1089 lines; max cyclomatic 62 (`validateRoom`, line 938); longest function 151 lines; fan-in 43, fan-out 6; churn 22 | yes - 1089 lines and 43 importers; types, finishes, checks and validation are separable by reading, and 11 of them import types only; churn 22 is high (third quartile 10), so the earlier "weak" is dropped (2026-12-05) |
| `src/core/roomEdit.ts` | Typed walls and wall edits over the outline. | `WALL_STEP`, `snapStep`, `moveWall`, `splitWall`, `canMergeWalls`, `mergeWalls` (+2) | ui 2, store 2, viewer 1 | none found | 1: `room-edit.test.ts` | 220 lines; max cyclomatic 13 (`splitWall`, line 112); longest function 51 lines; fan-in 5, fan-out 3; churn 2 | no |
| `src/core/roomFloor.ts` | Room outline from a scan's floor triangles. | `footprintFromFloor` | persist 1 | none found | 1: `room-floor.test.ts` | 366 lines; max cyclomatic 95 (`footprintFromFloor`, line 57); longest function 310 lines; fan-in 1, fan-out 3; churn 1 | no (weak) - `footprintFromFloor` is 310 lines, nesting 6; one caller in `src/persist` |
| `src/core/roomOpenings.ts` | Door and window openings found from a scan's triangles. | `OpeningsResult`, `openingsFromTriangles` | persist 1 | none found | 2: `room-glb-glue.test.ts`, `room-openings.test.ts` | 304 lines; max cyclomatic 35 (`wallOpenings`, line 101); longest function 128 lines; fan-in 1, fan-out 2; churn 2 | no |
| `src/core/roomScan.ts` | A GLB scan turned into a validated `Room`. | `OFF_AXIS_TOLERANCE_DEG`, `JOIN_M`, `Segment`, `sliceTriangles`, `heightFromVertices`, `footprintFromSegments` (+1) | core 1, persist 1 | none found | 3: `room-glb.test.ts`, `room-scan-frame.test.ts` … | 353 lines; max cyclomatic 30 (`footprintFromSegments`, line 203); longest function 131 lines; fan-in 2, fan-out 3; churn 3 | no |
| `src/core/roomScanFrame.ts` | How a scanned model sits in the room made from it. | `ScanFrame`, `worldToPlan`, `MIN_COVERAGE`, `scanOrigin`, `wallView`, `cameraRight` | persist 1, core 1 | none found | 2: `room-openings.test.ts`, `room-scan-frame.test.ts` | 143 lines; max cyclomatic 25 (`scanOrigin`, line 39); longest function 69 lines; fan-in 2, fan-out 2; churn 2 | no |
| `src/core/roomSurfaces.ts` | The wall behind a piece and the board shown from above, for the 2D views. | `WallBehind`, `wallBehind`, `topBoard` | ui 2 | none found | 1: `room-surfaces.test.ts` | 72 lines; max cyclomatic 12 (`wallBehind`, line 29); longest function 31 lines; fan-in 2, fan-out 7; churn 2 | no |
| `src/core/roomWalls.ts` | The room as the inner face of a wall ring in a scan. | `ringMatchesFloor`, `roomLoopFromSlices`, `roomWallLoop` | persist 1 | none found | 1: `room-walls.test.ts` | 203 lines; max cyclomatic 15 (`(callback of forEach)`, line 107); longest function 100 lines; fan-in 1, fan-out 1; churn 1 | no |
| `src/core/roomfill.ts` | Fill the room: suggested mixes per wall with corners, each built with `buildProjectModel`. | `CornerKind`, `RoomInput`, `Stretch`, `RoomMix`, `RoomFill`, `turnFor` (+11) | core 2, ui 1 | none found | 4: `assembly.test.ts`, `fuzz.test.ts` … | 1310 lines; max cyclomatic 37 (`roomProject`, line 1105); longest function 212 lines; fan-in 3, fan-out 14; churn 22 | no (weak) - 1310 lines, but one suggestion engine with three importers; nothing else depends on its inside. Kept on fan-in; churn 22 is high (third quartile 10), not low |
| `src/core/wallPicture.ts` | Fitted and straightened wall pictures: rectangles, drag handles, perspective map. | `PHOTO_UNITS`, `wholeWall`, `pictureRect`, `rectLabel`, `wallAxes`, `wallToRoom` (+10) | ui 4, viewer 2, core 2, store 1 | none found | 2: `room-scan-frame.test.ts`, `wall-picture-fit.test.ts` | 256 lines; max cyclomatic 11 (`dragPicture`, line 161); longest function 48 lines; fan-in 9, fan-out 7; churn 6 | no |
| `src/core/wallfill.ts` | Fill a wall: exact-width mixes of tall, base and wall cabinets, each built and checked. | `TallPosition`, `WallRow`, `WallInput`, `WallSlot`, `Slot`, `Mix` (+25) | ui 3, core 2 | none found | 2: `roomfill.test.ts`, `wallfill.test.ts` | 1090 lines; max cyclomatic 53 (`suggestMixes`, line 839); longest function 229 lines; fan-in 5, fan-out 12; churn 22 | no (weak) - as `roomfill.ts` |

### Output: cut list, sheets, wording, exports

17 files, 4552 lines (measured).

| File | Responsibility | Key exports | Production consumers (files by layer) | Side effects and module state | Tests importing it | Complexity (measured) | Refactoring candidate |
|---|---|---|---|---|---|---|---|
| `src/core/assembly.ts` | Assembly steps from roles and contacts, the user's step edits, step wording, project assembly order. | `StepPart`, `AssemblyStep`, `STEP_ORDER`, `ASSEMBLY_GUIDANCE`, `stepPanelIds`, `stepLitIds` (+18) | ui 1 | none found | 4: `assembly-merge.test.ts`, `assembly.test.ts` … | 1165 lines; max cyclomatic 68 (`stepInstruction`, line 707); longest function 174 lines; fan-in 1, fan-out 14; churn 13 | yes (weak) - 1165 lines holding derivation, editing and wording; one UI importer, so the gain is readability only |
| `src/core/boards.ts` | Board choices offered by every board select. | `boardLabel`, `boardChoices`, `projectBands` | ui 5, core 1 | none found | 2: `defaults.test.ts`, `wizard-findings.test.ts` | 84 lines; max cyclomatic 11 (`projectBands`, line 65); longest function 20 lines; fan-in 6, fan-out 8; churn 5 | no |
| `src/core/cutlist.ts` | Groups panels into cut rows, hardware summary, areas, band metres and band text. | `baseLabel`, `drillingText`, `CutRow`, `cutlist`, `hardwareSummary`, `areaM2` (+6) | core 10, ui 6, store 1 | none found | 26: `arrange.test.ts`, `catalog-families-210.test.ts` … | 286 lines; max cyclomatic 11 (`cutlist`, line 63); longest function 60 lines; fan-in 17, fan-out 4; churn 15 | no |
| `src/core/explode.ts` | Exploded view positions for the 3D preview. | `explode` | viewer 1 | none found | 2: `explode.test.ts`, `fuzz.test.ts` | 40 lines; max cyclomatic 4 (`explode`, line 24); longest function 17 lines; fan-in 1, fan-out 2; churn 4 | no |
| `src/core/fasteners.ts` | Fastener and joint counts, the user's fastener choices, fixing positions, shop lines. | `JointType`, `JointInfo`, `JOINTS`, `JOINT_BY_ID`, `FastenerCount`, `FastenerChoice` (+18) | ui 4, core 2, store 2, persist 1 | WeakMap cache (`src/core/fasteners.ts:225`) | 8: `assembly-merge.test.ts`, `assembly.test.ts` … | 579 lines; max cyclomatic 14 (`backFixingPositions`, line 428); longest function 96 lines; fan-in 9, fan-out 8; churn 13 | no |
| `src/core/fusion.ts` | Fusion 360 Python script that rebuilds every panel. | `fusionGroups`, `exportFusionPython` | ui 1 | clock in the script header (`src/core/fusion.ts:99`) | 5: `fusion-checklist.test.ts`, `fusion.test.ts` … | 173 lines; max cyclomatic 9 (`exportFusionPython`, line 47); longest function 127 lines; fan-in 1, fan-out 4; churn 9 | no |
| `src/core/nesting/fromDesign.ts` | `nestingJobs`: sheet settings per material of a design, from the cut list. | `nestingJobs` | store 1 | none found | 5: `constructions.test.ts`, `core.test.ts` … | 27 lines; max cyclomatic 3 (`nestingJobs`, line 8); longest function 20 lines; fan-in 1, fan-out 5; churn 6 | no |
| `src/core/nesting/index.ts` | Re-exports the nesting package and adds `jobsFromCutlist`. | `SheetSettings`, `jobsFromCutlist` | ui 3, core 3 | none found | 7: `core.test.ts`, `leftovers.test.ts` … | 50 lines; max cyclomatic 6 (`jobsFromCutlist`, line 19); longest function 32 lines; fan-in 6, fan-out 2; churn 6 | no |
| `src/core/optimizer.ts` | The standalone cut optimizer: typed parts parsed into one nesting job. | `OptimizerPart`, `OptimizerInput`, `OptimizerProblem`, `emptyOptimizerPart`, `defaultOptimizerInput`, `optimizerJob` (+1) | ui 1 | random id (`src/core/optimizer.ts:39`) | 1: `optimizer.test.ts` | 160 lines; max cyclomatic 16 (`parseOptimizerInput`, line 120); longest function 41 lines; fan-in 1, fan-out 2; churn 2 | no |
| `src/core/owned.ts` | Parts the user already owns, taken off the cut list and sheets. | `ownedKey`, `ownedSize`, `validOwned`, `OwnedSplit`, `applyOwned`, `withOwned` | ui 2, store 2, core 2 | none found | 2: `owned.test.ts`, `project-edit-time.test.ts` | 105 lines; max cyclomatic 10 (`applyOwned`, line 65); longest function 28 lines; fan-in 6, fan-out 2; churn 2 | no |
| `src/core/prices.ts` | The user's price list: lookup, estimate, money parsing, CSV. | `PriceEntry`, `CURRENCY_ID`, `DEFAULT_CURRENCY`, `unitsFor`, `runUnitFits`, `SellerLookup` (+13) | ui 6, core 5, store 2, persist 1 | none found | 8: `audit-rest.test.tsx`, `fasteners.test.ts` … | 313 lines; max cyclomatic 22 (`sellerLinePrice`, line 46); longest function 61 lines; fan-in 14, fan-out 5; churn 13 | no |
| `src/core/projectEstimate.ts` | Cost estimate of a whole project from cut list, hardware, run parts and prices. | `projectEstimate` | core 1 | none found | 2: `catalog-families-210.test.ts`, `room-presets.test.ts` | 53 lines; max cyclomatic 4 (`projectEstimate`, line 24); longest function 30 lines; fan-in 1, fan-out 8; churn 6 | no |
| `src/core/reviewPack.ts` | The review pack: plan SVG, summary HTML, parts CSV, zipped. | `PackFile`, `planSvg`, `summaryHtml`, `reviewPackFiles`, `reviewPackZip` | ui 1 | none found | 2: `print-names.test.ts`, `review-pack.test.ts` | 136 lines; max cyclomatic 5 (`planSvg`, line 27); longest function 37 lines; fan-in 1, fan-out 10; churn 8 | no |
| `src/core/ro.ts` | Print-language wording of parts, drilling, hardware and bands; the parts CSV; `warningText`. | `partRo`, `drillingRo`, `hardwareRo`, `boardBandRo`, `boardBandGuideRo`, `CSV_HEADERS_RO` (+3) | ui 2, core 2 | none found | 17: `back-fixings.test.ts`, `corner-mount.test.ts` … | 510 lines; max cyclomatic 27 (`hardwareRo`, line 246); longest function 98 lines; fan-in 4, fan-out 6; churn 26 | no |
| `src/core/shopping.ts` | The shopping list from the model and its print and CSV wording. | `NOT_COUNTED`, `worktopJointList`, `shoppingList`, `UNIT_PRINT`, `shopSectionPrint`, `unitPricePrint` (+1) | ui 2, core 1 | none found | 15: `corner-mount.test.ts`, `edge-band.test.ts` … | 432 lines; max cyclomatic 48 (`shoppingList`, line 139); longest function 221 lines; fan-in 3, fan-out 11; churn 22 | no |
| `src/core/snapshot.ts` | A still orthographic SVG of a built model. | `svgDataUrl`, `snapshotSvg`, `frontSvg` | ui 4, core 1 | none found | 2: `review-pack.test.ts`, `snapshots.test.ts` | 360 lines; max cyclomatic 21 (`paintOrder`, line 224); longest function 112 lines; fan-in 5, fan-out 4; churn 11 | no |
| `src/core/template.ts` | Full-size A4-tiled paper templates for profiled boards. | `PAGE`, `OVERLAP`, `profileTemplates` | ui 1 | none found | 1: `shapes.test.ts` | 79 lines; max cyclomatic 7 (`profileTemplates`, line 41); longest function 39 lines; fan-in 1, fan-out 3; churn 6 | no |

### Catalog

15 files, 4147 lines (measured).

| File | Responsibility | Key exports | Production consumers (files by layer) | Side effects and module state | Tests importing it | Complexity (measured) | Refactoring candidate |
|---|---|---|---|---|---|---|---|
| `src/core/catalog/brands/index.ts` | Loads brand product designs with `import.meta.glob`; at the baseline the glob matches no file. | `brandEntries`, `copyBrandEntry` | ui 1 | `import.meta.glob` (`src/core/catalog/brands/index.ts:9`); clock default (`src/core/catalog/brands/index.ts:32`) | 1: `catalog.test.ts` | 54 lines; max cyclomatic 3 (`copyBrandEntry`, line 29); longest function 26 lines; fan-in 1, fan-out 2; churn 4 | no - the loader is kept for the catalog feed (ADR-029); whether to keep an empty loader is a product question |
| `src/core/catalog/custom.ts` | The room Custom: kit pieces such as the staggered room divider. | `custom` | core 1 | none found | no test imports it directly | 147 lines; longest function 15 lines; fan-in 1, fan-out 6; churn 1 | no |
| `src/core/catalog/decorBrands.ts` | Brands derived from the user's decor list. | `decorBrands`, `usesBrand` | ui 1 | none found | 1: `catalog-families-210.test.ts` | 55 lines; max cyclomatic 8 (`decorBrands`, line 22); longest function 21 lines; fan-in 1, fan-out 2; churn 2 | no |
| `src/core/catalog/furniture.ts` | Tables, seating and sleeping families as data. | `tables`, `seating`, `sleeping` | core 1 | none found | no test imports it directly | 1094 lines; longest function 14 lines; fan-in 1, fan-out 3; churn 5 | no - data |
| `src/core/catalog/helpers.ts` | Small builders for catalog variants (doors, shelves, splits, kitchen bases). | `door`, `sliding`, `flap`, `shelves`, `drawers`, `hanging` (+17) | core 5 | none found | no test imports it directly | 153 lines; max cyclomatic 3 (`shelves`, line 49); longest function 8 lines; fan-in 5, fan-out 2; churn 4 | no |
| `src/core/catalog/index.ts` | The shipped catalog list, `findFamily`, `insertVariant` (deep copy with origin). | `catalogFamilies`, `findFamily`, `startFamilies`, `insertVariant` | ui 10, core 6, store 1 | clock default (`src/core/catalog/index.ts:40`) | 37: `arrange.test.ts`, `audit-rest-components.test.tsx` … | 67 lines; max cyclomatic 6 (`insertVariant`, line 36); longest function 32 lines; fan-in 17, fan-out 7; churn 5 | no |
| `src/core/catalog/kitchen.ts` | Kitchen families as data. | `kitchen` | core 3 | none found | 1: `corner-mount.test.ts` | 897 lines; longest function 10 lines; fan-in 3, fan-out 3; churn 9 | no - data |
| `src/core/catalog/local.ts` | Templates edited on this device: shadowing, merging with the shipped catalog, validation. | `LocalTemplate`, `ViewFamily`, `localRevision`, `fromLocal`, `mergeCatalog`, `shadowOf` (+7) | ui 7, store 4, core 2, persist 2, online 1 | clock default (`src/core/catalog/local.ts:107`) | 12: `catalog-families-210.test.ts`, `catalog-finder.test.ts` … | 313 lines; max cyclomatic 48 (`validateLocalTemplate`, line 210); longest function 54 lines; fan-in 16, fan-out 5; churn 14 | no |
| `src/core/catalog/markdown.ts` | Generates the family tables of `docs/catalog.md`. | `catalogMarkdown`, `CATALOG_BEGIN`, `CATALOG_END` | none in production | none found | 1: `catalog.test.ts` | 60 lines; max cyclomatic 4 (`variantCell`, line 18); longest function 25 lines; fan-in 0, fan-out 3; churn 3 | no - used by the docs script and a test |
| `src/core/catalog/presets.ts` | Layout presets applied to a space. | `layoutPresets`, `applyLayout` | ui 1 | none found | 1: `templates-local.test.ts` | 38 lines; max cyclomatic 7 (`layoutPresets`, line 17); longest function 17 lines; fan-in 1, fan-out 3; churn 5 | no |
| `src/core/catalog/printName.ts` | A catalog piece's name in the print language. | `printPieceNames`, `printPieceName` | ui 5, core 2 | module cache (`src/core/catalog/printName.ts:13`) | 3: `print-names.test.ts`, `texts-and-controls.test.ts` … | 57 lines; max cyclomatic 8 (`printPieceName`, line 45); longest function 14 lines; fan-in 7, fan-out 5; churn 3 | yes (weak) - statically imports the Russian data table `@furniture-builder/i18n/ru/data-catalog`, the one place core reads a `ru/*` table directly |
| `src/core/catalog/ro.ts` | Romanian names of every catalog variant. | `VARIANT_RO` | ui 2, core 1 | none found | 3: `catalog-variants-281.test.ts`, `catalog.test.ts` … | 163 lines; fan-in 3, fan-out 0; churn 5 | no - data |
| `src/core/catalog/roomPresets.ts` | Three shipped room presets built at runtime from shipped families. | `roomPresets` | ui 1 | none found | 1: `room-presets.test.ts` | 161 lines; max cyclomatic 8 (`bedroom`, line 87); longest function 22 lines; fan-in 1, fan-out 9; churn 4 | no |
| `src/core/catalog/storage.ts` | Storage and display families as data. | `storage` | core 1 | none found | no test imports it directly | 736 lines; longest function 15 lines; fan-in 1, fan-out 2; churn 6 | no - data |
| `src/core/catalog/types.ts` | Catalog family and variant types, function and room labels, capabilities, the safety confirmation flag. | `FunctionGroup`, `FUNCTIONS`, `ROOMS`, `FUNCTION_LABEL`, `categoryLabel`, `functionLabel` (+10) | core 15, store 2, ui 1 | module variable `safetyConfirmed` (`src/core/catalog/types.ts:141`) | no test imports it directly | 152 lines; max cyclomatic 3 (`available`, line 146); longest function 3 lines; fan-in 18, fan-out 4; churn 11 | yes (weak) - holds the module variable `safetyConfirmed`, set from outside core; the only settable flag in a types file |

### New-piece wizard

6 files, 1760 lines (measured).

| File | Responsibility | Key exports | Production consumers (files by layer) | Side effects and module state | Tests importing it | Complexity (measured) | Refactoring candidate |
|---|---|---|---|---|---|---|---|
| `src/core/wizard/axes.ts` | Suggestion axes. | `answerAxis`, `dividersAxis`, `mixAxis`, `shelvesAxis`, `drawersAxis`, `frontsAxis` | core 1 | none found | no test imports it directly | 107 lines; max cyclomatic 4 (`current`, line 57); longest function 18 lines; fan-in 1, fan-out 2; churn 4 | no |
| `src/core/wizard/engine.ts` | Generic engine: visible steps, field problems, `toDesign`, memoised `check`, `createPiece`, reopening. | `typeOf`, `resolve`, `visibleSteps`, `visibleFields`, `fieldOptions`, `fieldRange` (+12) | ui 3, core 1 | memo of 64 checks (`src/core/wizard/engine.ts:200`) | 5: `category-labels.test.ts`, `defaults.test.ts` … | 323 lines; max cyclomatic 20 (`fieldProblems`, line 124); longest function 59 lines; fan-in 4, fan-out 7; churn 14 | no |
| `src/core/wizard/registry.ts` | Construction types and their suggestion families as data. | `CONSTRUCTION_TYPES`, `typeById` | core 1 | none found | 3: `i18n-wizard.test.ts`, `wizard-findings.test.ts` … | 275 lines; longest function 8 lines; fan-in 1, fan-out 3; churn 6 | no - data |
| `src/core/wizard/steps.ts` | The step library and the boards the wizard offers. | `str`, `compartmentCount`, `compartmentsOf`, `listOf`, `setWizardBoards`, `boardsVersion` (+10) | core 3, ui 1 | module variables (offered boards) (`src/core/wizard/steps.ts:145`) | 5: `defaults.test.ts`, `i18n-wizard.test.ts` … | 798 lines; max cyclomatic 11 (`putBoard`, line 221); longest function 47 lines; fan-in 4, fan-out 8; churn 22 | yes (weak) - the offered boards are module variables set by the screen that opens the wizard (`setWizardBoards`); state owned by a core module and written by the UI |
| `src/core/wizard/suggest.ts` | Suggested combinations, each built with `buildModel` and kept only without errors. | `CARDS_FIRST`, `Suggestion`, `generatorAt`, `candidatePicks`, `rankByVariety`, `suggestions` | ui 3 | memo (`src/core/wizard/suggest.ts:87`) | 2: `wizard-findings.test.ts`, `wizard.test.ts` | 148 lines; max cyclomatic 11 (`suggestions`, line 95); longest function 54 lines; fan-in 3, fan-out 4; churn 7 | no |
| `src/core/wizard/types.ts` | Answers, field, step, axis and construction-type shapes. | `Compartment`, `AnswerValue`, `Answers`, `Option`, `FieldDef`, `StepDef` (+4) | core 5, ui 3, store 1 | none found | 1: `wizard.test.ts` | 109 lines; fan-in 9, fan-out 1; churn 10 | no - types |

### Seller catalogs

3 files, 455 lines (measured).

| File | Responsibility | Key exports | Production consumers (files by layer) | Side effects and module state | Tests importing it | Complexity (measured) | Refactoring candidate |
|---|---|---|---|---|---|---|---|
| `src/core/sellers/choices.ts` | The user's seller choices written into a design or project. | `withHardwareProduct`, `withSellerItem`, `withSellerItemQuantity`, `projectSellerChoices`, `projectWithSellerItem`, `projectSellerItemQuantity` (+1) | store 2, core 1 | none found | 4: `catalog-families-210.test.ts`, `prints-exports-ui.test.tsx` … | 116 lines; max cyclomatic 11 (`projectSellerChoices`, line 54); longest function 23 lines; fan-in 3, fan-out 3; churn 4 | no |
| `src/core/sellers/index.ts` | Lazy loader of the bundled seller catalog and matching offers to boards, bands and hardware. | `loadSellerCatalogs`, `Offer`, `pictureExt`, `hostedPicture`, `thumbUrl`, `refOf` (+11) | ui 6, core 1 | module promise (`src/core/sellers/index.ts:24`); dynamic `?raw` import (`src/core/sellers/index.ts:21`) | 4: `catalog-finder.test.ts`, `prints-exports.test.ts` … | 262 lines; max cyclomatic 17 (`boardPatch`, line 203); longest function 25 lines; fan-in 7, fan-out 3; churn 10 | no |
| `src/core/sellers/types.ts` | The seller-agnostic bundled product shape. | `ProductKind`, `SellerProduct`, `SellerCatalog` | ui 2, core 1 | none found | 1: `seller-prices.test.ts` | 77 lines; fan-in 3, fan-out 0; churn 5 | no - types |

### Device, account and other pure helpers

9 files, 1331 lines (measured).

| File | Responsibility | Key exports | Production consumers (files by layer) | Side effects and module state | Tests importing it | Complexity (measured) | Refactoring candidate |
|---|---|---|---|---|---|---|---|
| `src/core/account.ts` | Account, record and share-link shapes the app and backend agree on; share ids. | `AccountUser`, `RecordKind`, `RemoteRecord`, `SaveResult`, `ShareLink`, `SharedItem` (+7) | online 3, ui 3, store 2, core 1 | `crypto.getRandomValues` default (`src/core/account.ts:98`) | 1: `sync.test.ts` | 114 lines; max cyclomatic 3 (`shareIdFrom`, line 110); longest function 8 lines; fan-in 9, fan-out 0; churn 3 | no |
| `src/core/assistant.ts` | The assistant's pure side: request and reply shapes, plan checks, change list. | `ArgSpec`, `ActionSpec`, `PlanCall`, `ChatTurn`, `AssistantRequest`, `planProblems` (+5) | store 3 | none found | 1: `assistant.test.ts` | 214 lines; max cyclomatic 23 (`walk`, line 158); longest function 48 lines; fan-in 3, fan-out 1; churn 2 | no |
| `src/core/backup.ts` | Folder backup plan: files per table, encode and decode rows, restore plan. | `BACKUP_TABLES`, `BackupTable`, `keyOf`, `BackupFile`, `encodeRow`, `decodeRow` (+7) | persist 2, online 1, ui 1 | none found | 4: `backup-session.test.ts`, `backup.test.ts` … | 281 lines; max cyclomatic 23 (`planRestore`, line 199); longest function 76 lines; fan-in 4, fan-out 13; churn 11 | no |
| `src/core/backupReminder.ts` | When to remind about backups. | `deviceNoticeShown`, `REMINDER_DAYS`, `DEFAULT_REMINDER_DAYS`, `reminderDue`, `daysSince` | ui 1 | none found | 2: `audit-reminder.test.tsx`, `backup.test.ts` | 54 lines; max cyclomatic 9 (`reminderDue`, line 34); longest function 17 lines; fan-in 1, fan-out 0; churn 2 | no |
| `src/core/gaps.ts` | Parses the gaps ledger text for the Gaps page; rating filters; gap marks file. | `RATING_SCALE`, `GapRating`, `RatingKey`, `RATING_KEYS`, `RATING_LABEL`, `RatingFilter` (+17) | core 1, store 1, persist 1, ui 1 | none found | 2: `gap-marks-file.test.ts`, `gaps-page.test.ts` | 304 lines; max cyclomatic 16 (`(callback of forEach)`, line 80); longest function 50 lines; fan-in 4, fan-out 0; churn 7 | no (weak) - project-management tooling in the domain core; it has no domain dependency (fan-out 0), so it costs nothing where it is |
| `src/core/origin.ts` | The one rule for "an https backend origin"; parses text, contacts nothing. | `isHttpsOrigin` | store 1, online 1 | none found | 1: `network-boundary.test.ts` | 13 lines; max cyclomatic 4 (`isHttpsOrigin`, line 5); longest function 9 lines; fan-in 2, fan-out 0; churn 1 | no - leaf |
| `src/core/shareCode.ts` | Design codes: deflate plus base64url of the saved document. | `LINK_KEY`, `MAX_CODE_CHARS`, `MAX_CODE_BYTES`, `encodeCode`, `codeLink`, `decodeCode` | ui 1 | `CompressionStream` (`src/core/shareCode.ts:72`) | 3: `rotation.test.ts`, `security-fixes.test.ts` … | 107 lines; max cyclomatic 7 (`decodeCode`, line 89); longest function 29 lines; fan-in 1, fan-out 1; churn 6 | no |
| `src/core/sync.ts` | What a sync does, decided from three lists (pure plan). | `LocalTable`, `TABLE_OF`, `LocalItem`, `AccountLink`, `contentHash`, `planSync` (+3) | store 2, ui 2, online 1, persist 1 | none found | 1: `sync.test.ts` | 121 lines; max cyclomatic 17 (`planSync`, line 68); longest function 38 lines; fan-in 6, fan-out 2; churn 5 | no |
| `src/core/zip.ts` | A minimal store-only zip writer and reader. | `ZipEntry`, `crc32`, `zipStore`, `unzipStore` | online 1, persist 1, core 1 | fixed default date (`src/core/zip.ts:37`) | 2: `backup.test.ts`, `review-pack.test.ts` | 123 lines; max cyclomatic 6 (`unzipStore`, line 100); longest function 58 lines; fan-in 3, fan-out 0; churn 2 | no |
## Refactoring candidates and where "do nothing" is right

Judgement, built on the measured and verified facts above. No recommendation here adds a layer or an interface; each
either removes something or moves code to where its importers already expect it. Stage 3 decides and ranks.

| # | Candidate | Evidence | Smallest useful step | Risk | "Do nothing" |
|---|---|---|---|---|---|
| 1 | Empty imports in the three files cut from `project.ts` | 14 lines, for example `src/core/projectValidate.ts:22`, `src/core/projectWorktops.ts:5` | delete them | low; no symbol is imported (not run) | costs a few false fan-out edges and a false dependency of validation on the engine and the nesting package |
| 2 | `projectDoc.ts` in the cycle through two type imports | `src/core/projectDoc.ts:9`, `src/core/projectDoc.ts:11` | import the variable types from `variableCore.ts`; define the `Connection` type beside the document | low; types only | acceptable while the 16 files are one unit |
| 3 | `design.ts` holds four concerns | 1 662 lines, fan-in 75, churn 52; 18 files import only `newId` | move `newId` to a leaf file; then validation to its own file, re-exported | low to medium; 155 test files import it | costs every `newId` user a dependency on the whole file |
| 4 | `validateProject` as one function | 620 lines, cyclomatic 380 | one function per section, as two sections already are | low; pure function, sentences unchanged | readable only top to bottom; no runtime cost |
| 5 | Output functions inside `projectProfiles.ts` | `src/core/projectProfiles.ts:354`, `src/core/projectProfiles.ts:504`, `src/core/projectProfiles.ts:519` | move the three to a project output file | low; the barrel re-exports | keeps one of the three value cycles closed |
| 6 | `materialKey` lives in `projectModel.ts` | nine importers (`src/core/projectModel.ts:39`) | move beside `Material` helpers | low | nine files import the room builder for a string function |
| 7 | Module state written by the UI | `src/core/wizard/steps.ts:145`, `src/core/catalog/types.ts:141` | none proposed here; a state-ownership decision for stage 3 | – | works today; hidden call order |
| 8 | UI imports defaults from the generator | `src/ui/Editors.tsx:4`, `src/ui/Inspector.tsx:28` | move three names to a constants file | low | none beyond coupling |
| 9 | `architecture.md` says the project files import one way | `docs/architecture.md:90` | correct the sentence | none | the document misleads |
| 10 | `buildCabinet` | 1 225 lines, inner `visit` 839 (cyclomatic 133); churn 32, high (third quartile 10; 14 of 381 files have more) | extract one space kind at a time from `visit` when it is next changed, output compared by the fuzz and golden tests | high for a one-step rewrite (ids key saved overrides); lower per extraction (theoretical) | no longer the right choice by churn: the file is changed often, and every change is made inside one 1 225-line function |
| 11 | `roomfill.ts`, `wallfill.ts`, `assembly.ts`, `frame.ts`, `roomFloor.ts` | large, few importers: fan-in 3, 5, 1, 2 and 1. None has low churn as evidence: 22, 22, 13 and 12 are above the third quartile (10), and the 1 of `roomFloor.ts` is a file first committed on 2026-11-29 | none | – | **right choice** on fan-in, not on churn; `roomfill.ts` and `wallfill.ts` are the first to look at again |
| 11a | `room.ts` (moved out of row 11 on 2026-12-05) | 1 089 lines, fan-in 43, churn 22 (high; third quartile 10); 11 importers use types only | move the room types to a leaf file re-exported from `room.ts` | low; types only, no import line changes (theoretical) | every one of its frequent changes lands in a file 43 production files import |
| 12 | Generators' dispatch, rules registry, compat table, wizard registry | already data-driven or six entries | none | – | **right choice**; no abstraction to add |
| 13 | The type barrels `types.ts`, `project.ts` | fan-in 158 and 39 | none | – | **right choice**; they are the facade that makes later moves cheap |

## Limitations of this document

- **Responsibilities** were verified by reading each file's header comment and export list, and in full for
  `build.ts`, `types.ts`, `project.ts`, `kernelTypes.ts`, `modelTypes.ts`, `designTypes.ts`, `nesting/index.ts`,
  `nesting/fromDesign.ts` and the package entry files. The bodies of the other files were read only where a line is
  cited. A responsibility that a header does not mention may be missing from the table.
- **Side effects** come from a pattern scan (`localStorage`, `window.`, `document.`, `fetch(`, `Date.now`,
  `new Date(`, `Math.random`, `crypto.`, `import.meta`, `import(`, `CompressionStream`, `console.`, module-level
  `let`, module-level `new Map`/`WeakMap`/`Set`/`WeakSet`), each hit then read. An effect that uses none of these
  spellings would be missed. Constant lookup sets built at module load are not listed as state.
- **Tests** are counted by direct import. Files reached only through `src/core/project.ts` or `src/core/types.ts`
  show "no test imports it directly" although tests exercise them through the barrel (206 test files import
  `project.ts`). Behavioural coverage is batch S2-F's subject; coverage % is not measured in this audit.
- **Consumers** are import edges; a call through an object, a prop or the store is not followed (no type-aware call
  graph, `data/metrics.json` → `unavailable`).
- **Clusters** are this batch's reading; a file with imports in two directions was put where most of its imports
  point. `materials.ts` (model) and `cutlist.ts` (output) are the closest calls.
- **Not run**: no test, build or script of the repository was executed by this batch; "safe" and "low risk" above
  are readings, not results.
- **Not checked**: whether the store honours the immutability the identity caches need; whether every UI path awaits
  the print tables before `pt()`; how often the engines run. All three belong to other batches or need a runtime
  measurement.

## Revision 2026-12-05

Review pass 1, major defect 2: churn in `data/metrics.json` was recomputed from the full history (1 776 commits,
oldest 2026-10-10) in place of an 11-day shallow window. The numbers in this document were updated then; this
revision re-judges every verdict whose reasoning used churn. Quartiles used, over the 381 files of
`data/metrics.json`: minimum 1, first quartile 2, median 5, third quartile 10, ninth decile 16, maximum 116
(`src/core`, 148 files: 2, 6, 11, maximum 76). "High" below means above the third quartile.

| File | Churn | Other evidence (measured) | Before | Now |
|---|---|---|---|---|
| `src/core/cabinet.ts` | 32 | 1 585 lines; max cyclomatic 133; fan-in 8 | candidate by the numbers, do nothing by the evidence; summary row 10 "right choice" | **changed**: a real candidate; small extractions from `visit` when it is next changed; the high risk of a one-step rewrite is kept |
| `src/core/room.ts` | 22 | 1 089 lines; max cyclomatic 62; fan-in 43 | do nothing unless the room becomes a package; in summary row 11 | **changed**: a candidate for the types, geometry and checks split, types first; own summary row 11a |
| `src/core/roomfill.ts` | 22 | 1 310 lines; max cyclomatic 37; fan-in 3 | do nothing; "least urgent to split"; "low churn" | **kept** on fan-in; "low churn" and "least urgent" withdrawn |
| `src/core/wallfill.ts` | 22 | 1 090 lines; max cyclomatic 53; fan-in 5 | as `roomfill.ts` | **kept** on fan-in; same withdrawals |
| `src/core/assembly.ts` | 13 | 1 165 lines; max cyclomatic 68; fan-in 1 | a split would help reading only | **kept** on fan-in; churn is above the third quartile, not low |
| `src/core/frame.ts` | 12 | 623 lines; max cyclomatic 70; fan-in 2 | summary row 11, "few importers or low churn" | **kept** on fan-in; churn is above the third quartile, not low |
| `src/core/roomFloor.ts` | 1 | 366 lines; max cyclomatic 95; fan-in 1 | summary row 11 | **kept** on fan-in; churn 1 is a file first committed on 2026-11-29 (`git log --no-renames` at the baseline), so it shows nothing about stability |
| `src/core/types.ts` | 48 | 68 lines; fan-in 158 | "a stable facade"; do nothing | **kept** on fan-in; "stable" reworded to "fixed import path", since the file is third in core by churn |
| `src/core/design.ts` | 52 | 1 662 lines; max cyclomatic 156; fan-in 75 | a real candidate, because of churn | **kept**; churn 52 is second in core and eighth of the 381 files, so the reasoning stands |

Not re-judged, because their reasoning cites no churn: `projectValidate.ts`, `projectModel.ts`, the project model
cycle, the barrel `project.ts` and every "no" of the per-file map.
