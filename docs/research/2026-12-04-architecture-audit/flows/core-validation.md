# Core pipeline: validating documents before load or import

Batch S2-A. Baseline `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Labels as in
[modules/core.md](../modules/core.md#how-to-read-this-document). ADR-011: designs are validated before load or
import. This is the validation engine; the calculation engine's diagnostics are in
[core-build-model.md](core-build-model.md).

## Two separate error shapes

Verified by reading:

- **Document validation** returns `string[]` (translated sentences), empty when the document may be used:
  `validateDesign` (`src/core/design.ts:1185`), `validateProject` (`src/core/projectValidate.ts:191`),
  `validateRoom` (`src/core/room.ts:938`), `validateModelItems` (`src/core/model3d.ts:381`),
  `validateProjectTemplate` (`src/core/projectTemplate.ts:434`), `validateVersion`
  (`src/core/projectVersion.ts:39`), `validatePrice` (`src/core/prices.ts:183`).
- **Model diagnostics** are `Diagnostic` objects with a severity and a code from a closed list
  (`src/core/diagnosticCodes.ts:5`, `src/core/diagnosticCodes.ts:27`).
- A third shape exists for local templates: `validateLocalTemplate` returns coded problems
  (`src/core/catalog/local.ts:210`) that `templateProblemTexts` turns into text (`src/core/catalog/local.ts:311`).
- Type guards for small rows: `validateDecor`, `validateBand` (`src/core/materials.ts:501`,
  `src/core/materials.ts:520`), `validateGapMark` (`src/core/gaps.ts:201`).

The first shape has no codes: a caller can show a validation sentence but cannot branch on which rule failed
(verified by reading the return types). Callers in core use only "empty or not" and the first sentence
(`src/core/projectValidate.ts:347`, `src/core/backup.ts:233`).

## Chain

| Step | Where | What happens (verified by reading) |
|---|---|---|
| 1. Untrusted value | `src/core/guards.ts:4` | `isObj`, `isInt`, `isHexColour`: the leaf guards every validator starts from. |
| 2. Design | `src/core/design.ts:1185` | Schema version in 1 to 15; features gated by the version that introduced them (for example band tolerances need 14); materials, product parameters per kind, the space tree (`validateSpace`), overrides, owned parts, variables and bindings. |
| 3. Project | `src/core/projectValidate.ts:191` | Schema version in `PROJECT_SCHEMAS` (`src/core/projectDoc.ts:308`); each item's fields, each gated by its `*_SINCE` constant (`src/core/projectDoc.ts:357`); each item's design through `validateDesign` (`src/core/projectValidate.ts:347`); run parts, room, models, groups, variables, connections, lists. |
| 4. Upgrade | `src/core/design.ts:71` | `upgradeDesign` brings an older design to the current version in memory; versions 2 to 15 add optional fields only, so the upgrade fills sheets and kerf and sets the number. |
| 5. Use | — | The validated document is given new ids on import by the caller (ADR-011); `newId` is `src/core/design.ts:28`. |

## Who runs it

Measured with `grep -rnE "\bvalidate(Design|Project)\(" src`:

- `src/persist/db.ts:318`, `src/persist/db.ts:325`, `src/persist/db.ts:350`, `src/persist/db.ts:356`: every list
  and load of saved designs and projects validates the row and skips it when it fails ("corrupt rows are skipped,
  never deleted", `src/persist/db.ts:322`).
- `src/ui/shell/importFile.ts:78`, `src/ui/ShareDialogs.tsx:146`, `src/persist/backup.ts:375`,
  `src/online/client.ts:123`, `src/online/client.ts:174`, `src/store/designStore.ts:1328`: import, share, restore,
  account download.
- In core: `src/core/backup.ts:233` (restore plan), `src/core/catalog/local.ts:259`,
  `src/core/catalog/brands/index.ts:21`, `src/core/ownEdits.ts:205`, `src/core/wizard/engine.ts:219`,
  `src/core/projectTemplate.ts:468`, `src/core/projectVersion.ts:49`.

## Observations

1. **The three largest functions of the repository by cyclomatic complexity are validators** (measured,
   `data/metrics.json` → `topFunctions.byCyclomatic`): `validateProject` 380 (620 lines), `validateDesign` 156
   (332 lines), `validateProjectTemplate` 156 (217 lines). They are long lists of independent field checks, nesting
   depth 4 to 5. The complexity number reflects length, not tangled control flow (verified by reading
   `src/core/projectValidate.ts:191` to its end and `src/core/design.ts:1185`).
2. **Version gates are hand-written twice** (verified by reading): a field's first version is a constant in
   `src/core/projectDoc.ts:357` and a separate `if` in `validateProject`; for designs the number is a literal in
   the `if` (`src/core/design.ts:1191`). Eight project constants share the value 21
   (`src/core/projectDoc.ts:374`). A table of field → first version would remove the repetition; it would also be a
   new abstraction over code that changes only when the schema does. **Do nothing is defensible**; splitting
   `validateProject` into one function per section (as `validateVariables` and `validateLists`,
   `src/core/projectValidate.ts:812`, already are) is the smaller step.
3. **Validation is not memoised** (verified by reading the two functions; cost theoretical): listing saved
   designs validates every row on every list (`src/persist/db.ts:318`). How long that takes is not measured.
4. **`validateDesign` is called by `validateProject` for every item** and reports only the first problem of each
   (`src/core/projectValidate.ts:347`).

## Failure path

Validators do not throw: only two `throw` statements exist in all of `src/core` (measured with
`grep -rn "throw " src/core`): `src/core/shareCode.ts:40` (caught in the same file,
`src/core/shareCode.ts:89`) and `src/core/sellers/index.ts:32` (rethrows a failed lazy load after clearing the
cached promise). A failing document yields sentences; the persist layer skips the row and never deletes it.
