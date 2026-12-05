# Core pipeline: design → `buildModel()` → `FurnitureModel`

Batch S2-A. Baseline `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Labels as in
[modules/core.md](../modules/core.md#how-to-read-this-document). This is the calculation engine every view and list
projects (ADR-004); the project-level engine built on it is in [core-project-model.md](core-project-model.md).

## Chain

| Step | Where | What happens (verified by reading) |
|---|---|---|
| 1. Input | `src/core/designTypes.ts:73` | A `Design`: materials, one `Product`, optional overrides (`partMaterials`, `roleMaterials`, `partBands`, `roleBands`), variables and bindings. Nothing generated is stored in it. |
| 2. Dispatch | `src/core/build.ts:25` | A conditional chain over `product.kind` picks one generator: `buildCabinet`, `buildCorner`, `buildPanel`, `buildFrame`, `buildPanelSet`, else `buildDesk`. |
| 3. Generate | `src/core/cabinet.ts:264`, `src/core/corner.ts:446`, `src/core/desk.ts:38`, `src/core/panel.ts:18`, `src/core/frame.ts:63`, `src/core/panelset.ts:45` | Each returns a `PartialModel` (`src/core/cabinet.ts:72`): panels, spaces, hardware and the generator's own diagnostics. Corner and desk call `buildCabinet` for their carcasses (`src/core/desk.ts:3`), as ADR-007 asks. |
| 4. Board overrides | `src/core/build.ts:42` | A part's own board, else its role's board, replaces the generated `materialId` when the id exists in the design. |
| 5. Band overrides | `src/core/build.ts:55` | A part's own band, else its role's band (`rolesOf`, `src/core/roles.ts:67`). |
| 6. Lost overrides | `src/core/build.ts:66` | Overrides naming a part the piece no longer builds become warnings `part-band-lost` and `part-board-lost`; they are kept, not dropped. |
| 7. Per-panel checks | `src/core/build.ts:93` | Integer millimetres (`non-integer`), positive size (`zero-size`), narrow part warning, shape problems (`src/core/shape.ts:168`), thickness against the board. |
| 8. Overlap | `src/core/build.ts:153` | Every pair of panels is tested with `panelsOverlap` (`src/core/shape.ts:154`). |
| 9. Envelope | `src/core/build.ts:171` | Cabinets only: carcass parts inside W×H×D, fronts inside a deeper front envelope. |
| 10. Band width | `src/core/build.ts:207` | A band narrower than its board is an error, grouped per board, band and thickness. |
| 11. Worktop label | `src/core/build.ts:234` | Guidance warning when a worktop board is used for other parts. |
| 12. Assemble | `src/core/build.ts:257` | `FurnitureModel` with `bounds = union(panels)`. |
| 13. Rules | `src/core/build.ts:266`, `src/core/rules.ts:285` | The guidance registry runs on the finished model and may add diagnostics and hardware (for example a wall fixing). |
| 14. Variables, stagger | `src/core/build.ts:268`, `src/core/build.ts:270` | `designVariableDiagnostics` (`src/core/variableCore.ts:663`) and `staggerDiagnostics` (`src/core/stagger.ts:213`), both checked apart from the generators. |
| 15. Gate | `src/core/build.ts:276` | `hasErrors(model)`: any diagnostic of severity `error`. Callers use it to block export (ADR-008). |

## Who runs it

Measured with `grep -rnE "\bbuildModel\(" src packages` at the baseline: 13 files in `src/core` call it (among them
`src/core/projectPlace.ts:197` through `placeItemOnce`, `src/core/wizard/engine.ts:207`, `src/core/wallfill.ts`,
`src/core/replace.ts`, `src/core/finish.ts`, `src/core/sizeLock.ts`, `src/core/kit.ts`), 2 files in `src/store`
(12 call sites in `src/store/designStore.ts`, 1 in `src/store/useView.ts`) and 4 files in `src/ui`
(`src/ui/Catalog.tsx`, `src/ui/CatalogPage.tsx`, `src/ui/MaterialDialog.tsx`, `src/ui/ShareDialogs.tsx`). The UI
calls are builds of a design other than the open one (a catalog variant, a shared design); they call the engine and
do not compute geometry themselves, so ADR-004 holds for them (verified by reading the import lines only; the call
sites are the UI batch's scope).

## Properties

- **Pure and deterministic for a given design** (verified by reading): `build.ts` and the six generators read no
  clock, storage or random source. The one indirect effect is `t()`/`tr()`: diagnostic messages are rendered in the
  UI language at build time and `t()` records warning texts in a module map
  (`packages/i18n/src/index.ts:122`). A model built before a language switch keeps its old-language messages
  (theoretical; `src/main.tsx` loads the language before the app, see [packages.md](../modules/packages.md)).
- **No memo in `buildModel` itself** (verified by reading `src/core/build.ts:22`). Callers memoise: `placeItem`
  keeps a `WeakMap` per item object (`src/core/projectPlace.ts:179`), fastener counts per design object
  (`src/core/fasteners.ts:225`), the wizard per answers (`src/core/wizard/engine.ts:200`).
- **Cost shape** (theoretical): the overlap check at `src/core/build.ts:153` is quadratic in the panel count of one
  piece. How often `buildModel` runs per edit is not measured by a run (`data/metrics.json` → `unavailable`); it was
  calculated by reading for each store action in review pass 4 ([modules/store.md](../modules/store.md), ST-03).

## Failure path

Generators and checks never throw on user input by design (ADR-008); a problem is a `Diagnostic`
(`src/core/diagnosticCodes.ts:5`) with a code from the closed list (`src/core/diagnosticCodes.ts:27`). The wizard
still wraps the build in `try`/`catch` and turns an exception into a `build-failed` problem
(`src/core/wizard/engine.ts:207`); no other core caller of `buildModel` was found doing so (verified by reading the
callers listed above in `src/core`; store and UI callers not read by this batch).

## Observations

1. Two kinds of diagnostics come out of one build: the generator's own (`partial.diagnostics`,
   `src/core/build.ts:37`) and the independent checks. The independent checks do re-derive from the panels and do
   not trust the generator, as `docs/architecture.md:23` states (verified by reading steps 7 to 10).
2. Diagnostic messages are final strings, not key plus parameters. The printed sheet recovers key and parameters
   from the string through the i18n package's record map ([core-print-export.md](core-print-export.md)). This is an
   implicit contract between `build.ts`, `t()` and `src/core/ro.ts:480`.
3. Adding a product kind touches the union (`src/core/productTypes.ts:401`), the dispatch (`src/core/build.ts:25`),
   validation (`src/core/design.ts:1185`) and the space helpers in `design.ts`; the repo skill `add-model-feature`
   lists the steps. The dispatch chain is short and exhaustive by its final `else`; replacing it with a registry
   would add indirection for six entries. **Do nothing is right here.**
