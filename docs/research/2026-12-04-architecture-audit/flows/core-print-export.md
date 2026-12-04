# Core pipeline: print wording and exports

Batch S2-A. Baseline `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Labels as in
[modules/core.md](../modules/core.md#how-to-read-this-document). Everything here is a projection of a built model or
of cut rows; none of it computes geometry (verified by reading the functions cited).

## Exports found

| Output | Entry | Input | Notes (verified by reading) |
|---|---|---|---|
| Parts CSV | `src/core/ro.ts:442` `cutlistCsvRo` | `CutRow[]` | Semicolon separated, BOM, CRLF, cells escaped by `csvCell` (`src/core/prices.ts:203`); headers and words through `pt()` in the print language (`src/core/ro.ts:409`). |
| Shopping CSV | `src/core/shopping.ts:399` `shoppingCsvRo` | shopping lines | Built from `shoppingList` (`src/core/shopping.ts:139`). |
| Price list CSV | `src/core/prices.ts:241` `pricesCsv`, `src/core/prices.ts:253` `parsePricesCsv` | the user's prices | Round trip; import starts with `csvLines` (`src/core/csv.ts:4`). |
| Fusion 360 script | `src/core/fusion.ts:47` `exportFusionPython` | design and model | A Python script, one solid box per panel; strings written with `JSON.stringify`, line breaks stripped; the header carries the current time (`src/core/fusion.ts:99`), so two exports of the same model differ in that line. |
| Still 3D picture | `src/core/snapshot.ts:288` `snapshotSvg`, `src/core/snapshot.ts:335` `frontSvg` | model and materials | Deterministic SVG; used for catalog pictures and the review pack. |
| Paper templates | `src/core/template.ts:41` `profileTemplates` | model | 1:1 outlines tiled on A4 with 10 mm overlap. |
| Assembly | `src/core/assembly.ts:441` `assemblySteps`, `src/core/assembly.ts:1142` `projectOrderPrint` | model, design | Steps, their wording and the project order. |
| Review pack | `src/core/reviewPack.ts:96` `reviewPackFiles`, `src/core/reviewPack.ts:132` `reviewPackZip` | project and project model | Summary HTML, parts CSV, plan SVG, 3D SVG, project JSON, zipped by `zipStore` (`src/core/zip.ts:37`). |
| Design code | `src/core/shareCode.ts:70` `encodeCode`, `src/core/shareCode.ts:89` `decodeCode` | the saved document | Deflate with the browser's `CompressionStream` and base64url; size limits on both sides. |
| Folder backup | `src/core/backup.ts:86` `planBackup`, `src/core/backup.ts:199` `planRestore` | table rows | Core plans the files; `src/persist` reads and writes them. |
| Catalog markdown | `src/core/catalog/markdown.ts:32` `catalogMarkdown` | the catalog | Generates the tables of `docs/catalog.md`. |

Not found in the repo within this scope: a PDF writer (printing is the browser's, outside core), a DXF or other CAD
export besides the Fusion script.

## How print wording works

Three text channels exist (verified by reading `packages/i18n/src/index.ts:122`, `packages/i18n/src/index.ts:195`,
`packages/i18n/src/print.ts:54`):

1. `t(key)` — UI language, typed key (English text).
2. `tr(text)` — UI language for text that comes from data (part labels, board names).
3. `pt(roKey)` — print language (Romanian by default), key is the Romanian text.

The model stores labels and diagnostic messages already rendered by channels 1 and 2. Printing therefore has to go
*back* from rendered text to a key:

| Step | Where | What happens |
|---|---|---|
| 1 | `packages/i18n/src/index.ts:122` | `t()` records text → (key, params) in a module map when the key is listed in `WARNING_RO`; the map holds at most 5000 entries, oldest dropped (`packages/i18n/src/index.ts:98`). |
| 2 | `packages/i18n/src/index.ts:195` | `tr()` records translated text → English text in a second bounded map. |
| 3 | `src/core/ro.ts:480` | `warningText(message)` looks the message up, takes the Romanian key from `WARNING_RO` and prints it with `pt()`, translating message-valued parameters recursively. A message with no record "is printed as it is, in the app language". |
| 4 | `src/core/ro.ts:185` | `partRo(label)` maps a generated part label to print wording by pattern. |

Consequences:

- **Verified by reading:** correctness of a printed warning depends on the message having been produced by `t()` in
  the same JavaScript realm, recently enough to still be in the map. The comment at `src/core/ro.ts:480` names the
  test that guards the list of keys (`tests/warning-print.test.ts`).
- **Theoretical:** a diagnostic older than 5000 later recorded messages, or one restored from a serialised model,
  would print in the app language. Models are never saved (ADR-011), which keeps the second case out today.
- **Verified by reading:** `src/core/catalog/printName.ts:7` imports the Russian catalog table directly so a
  catalog piece's name prints in Russian "whatever the UI language"; it is the one static import of a `ru/*` table
  from `src/core` (measured: one edge in `data/dependency-graph.json`).

## Boundary rule and its state

`eslint.config.js` forbids `@furniture-builder/i18n/print` in the thirteen model files
(`tests/core-boundary.test.ts:41`). Measured: the files of `src/core` that import it are `src/core/ro.ts:8`,
`src/core/assembly.ts:26`, `src/core/fasteners.ts:8`, `src/core/shopping.ts:17`, `src/core/reviewPack.ts:6` and
`src/core/catalog/printName.ts:6`; none is a model file. The rule holds.

## Failure path

- `pt()` throws when the print language is Russian or English and the tables were not loaded
  (`packages/i18n/src/print.ts:56`). Every export above that calls `pt()` inherits this; the app awaits
  `loadPrintTables()` before switching (`packages/i18n/src/print.ts:18`). This is the one place where a core
  output function can throw on a state the user reached through settings (verified by reading; whether every call
  path awaits the load is the UI batch's scope).
- `decodeCode` returns `{ ok: false, error }` for every bad input (`src/core/shareCode.ts:89`).
