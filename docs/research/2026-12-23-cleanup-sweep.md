# Cleanup sweep: full project, 2026-12-23

Map mode of the `cleanup-sweep` skill over `faa9e9f`: 8 read-only readers, about 600 files (tests read only to check
coverage claims). Must rows were re-read in the code by the orchestrator. Should and Nice rows come from the readers and
are unverified unless applied. Nothing below was reproduced in a browser.

## Summary

| Area | Must | Should | Nice |
| --- | --- | --- | --- |
| src/core (2 readers) | 4 | 7 | 21 |
| src/ui (2 readers) | 2 | 12 | 24 |
| store, persist, online, shared, viewer | 3 | 6 | 10 |
| packages, supabase, scripts | 0 | 5 | 11 |
| tools (2 readers) | 2 | 9 | 17 |

## Must

| # | Where | Case | Smallest fix | Route |
| --- | --- | --- | --- | --- |
| M1 | `online/client.ts` `localItems`, `core/sync.ts` `planSync` | A linked design or template that does not validate is left out, so sync sends the account copy to Trash (ADR-012). | Count unreadable rows as present. | build |
| M2 | `persist/backup.ts` `writeFolder` | Choosing a folder backs up at once and removes `.json` files this device does not have; a fresh device can delete the old backup before restoring. | Owner: ask before removing, or keep. | owner |
| M3 | `persist/db.ts` `deleteModelIfUnused` | Looks only in projects and project templates, not versions or Recently deleted; restore then shows a box. | Search both tables. | build |
| M4 | `core/sets.ts` `projectFromSet` | Item ids change, but common tops/bottoms, shared sides, hobs and model placements keep the old ones. Reader reproduced an invalid project and lost hobs. | Map those ids. | build |
| M5 | `core/projectMove.ts` `removeProjectItem` | A 3D model placed on the removed piece keeps its `baseId`; the project turns invalid. | Clear that placement. | build |
| M6 | `core/ownEdits.ts` `carryEdits` | Boards referenced only by `roleMaterials` or `partMaterials` are dropped on replace. | Keep those ids; match exactly. | build |
| M7 | `ui/Shopping.tsx` price input | No `key`: after a unit change or price import, blur saves the old amount. | Key on unit and value. | build |
| M8 | `ui/Shopping.tsx` quantity input | Emptied box reads as 0 and removes the added product. | Treat empty as invalid. | build |
| M9 | `tools/*/find-it*.mjs` `click` | Falls back to `dispatchEvent('click')`, so a covered or hidden control still passes. | One strict `click` in `tools/lib`. | build |
| M10 | `tools/regress.mjs` | A busy port lets the run test an old server. | Fail if the child exits. | auto |

## Should (by route)

- **build:** table-leg labels in `cutlist.ts` `lengthsList`; `design.ts` `newId` fallback repeats ids; `nameRo` not
  validated in `catalog/local.ts`; untranslated run reasons, style names, run-request piece names; `variableCore.ts`
  tests translated text for "circle"; `tr()` returns a function for a piece named `constructor`; assistant: oversized
  document answers 400 not 413, truncated plan not detected; optimizer quantity unbounded; export file names drop
  non-Latin letters; emptied price keeps the old one; seller quantity inputs stale after undo; "Keep set?" removes on
  Esc; Escape in `MmField` closes the dialog; dead nesting worker stays; owned-count and "Applied to N items" messages go
  to the wrong notice; failed model read looks like "no models"; record list not paged past 1000 rows; `setLinkAll` in an
  assistant preview persists; autosave drops an edit when another project opens within 400 ms; backup folder switch skips
  same-named files; capture scripts click buttons that moved; `regress.mjs` ignores FAIL lines on exit 0.
- **owner:** templates drop hobs, common panels, shared sides and worktop joints; sign-out deletes unsynced edits; a
  failed assistant call still spends the daily allowance.
- **arch:** two nesting workers run for the same job.

## Owner questions

1. M2: ask before the first backup removes files? Recommended: yes.
2. Templates: keep hobs and shared panels? Recommended: yes.
3. Sign-out with waiting edits: keep them? Recommended: keep and say how many.
4. `tools/catalog`, `tools/catch-up/live-verify.mjs`, `tools/architecture-audit` leftovers: keep? Recommended: remove.

## Dropped or downgraded

`auto` rows that delete tested code (`materialLabel`, `compatRule`, `turnAboutCentre`, `applyEdit`), and the
`config.toml` seed and `validate.ts` export rows, are left out: not worth a behaviour or deploy risk.

## Not checked

Catalog data files, `features.ts`, most of `styles.css`, dictionaries line by line, parts of the large UI files and
find-it bodies. See the "not checked" notes: readers stripped comments in `src/core`.

## Applied

31 behaviour-neutral rows: duplicate helpers and markup merged (`src/core`, `src/ui`, `src/viewer`, `src/persist`), two
unused icons and unused exports removed, duplicate Russian entries removed, `regress.mjs` now refuses a busy port (M10),
and small fixes in `tools/`. Skipped: reusing `unreadable` in `ProjectsPage.tsx`, because it would change a hook's
dependencies.
