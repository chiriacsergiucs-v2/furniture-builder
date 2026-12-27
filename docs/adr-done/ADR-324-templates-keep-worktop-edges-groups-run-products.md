# ADR-324: Project templates keep worktop edges, groups and run-part products; inserting keeps zones, lists and seller items

- Status: Implemented
- Date: 2026-12-26
- Implemented: 2026-12-26
- Depends on: ADR-011, ADR-060, ADR-073, ADR-097, ADR-123, ADR-206, ADR-209, ADR-210, ADR-307, ADR-323
- Design: n/a

## Context

After [ADR-323](../adr-done/ADR-323-project-templates-keep-hobs-common-panels-shared-sides-and.md), a project template still drops worktop
front edges (ADR-209), groups (ADR-097) and seller products linked to run parts (ADR-206). Inserting a template into an
open project also drops its pieces' clearance zones (ADR-073), its definition lists (ADR-307) and its seller items
(ADR-210). Gap G-752.

## Decision

- **Template document:** three optional fields over template refs: `worktopEdges` (keys are run-part keys), `groups`
  (without ids) and `runProducts` (by run-part key). `TEMPLATE_SCHEMA` becomes 6; a template with none of the three
  keeps the lowest version that fits (1 to 5). Versions 1 to 5 load unchanged; an older app refuses 6.
- **Piece fields:** a template piece also keeps the locks (`locked`, `sizeLocked`, `sizeLocks`, `turnLocked`,
  `boardsLocked`, `constructionLocked`), its `ref` as `templateRef` (own values), `libraryId` and, only with the room, `backCuts`. Locks,
  cut-outs and non-empty own values need version 6; `libraryId` and an empty `templateRef` do not raise the version. An insert
  keeps a locked board or construction choice over the project's settings and drops cut-outs for room features the
  project's room lacks.
- **Using:** as ADR-323 does for joints, the runs under the named run parts are planned too (side walls included).
- **Inserting:** zones stay on their pieces. Seller items join the project's; the same product adds its quantity.
  A definition list with the name, values and settings of a project list is that list; the same name with other content
  joins as "name (2)". Edges and products of a run part that is not made as in the template are left out.
- **Validation (ADR-008):** a field below version 6 and a key or group over an unknown piece are errors.
- **Storage:** no Dexie version changes (ADR-012).

## Alternatives considered

- **Keep the project's same-named definition list, as for variables** — the template list's values would be lost.

## Scope

- In scope: the items in the title.
- Out of scope: owned parts, leftovers, value sets, the plan picture (G-752).

## Consequences

- Positive: a saved and reused kitchen keeps what was chosen for it.
- Negative / risks: templates saved before must be saved again to hold the three new fields.
- Harder to change later: the saved fields and the run-part keys inside them.

## Done when

- [x] Saving a project with a worktop edge, a group and a run-part product gives a valid version 6 template; a template
      without them keeps its earlier version.
- [x] Each new field below version 6, an unknown ref and a key over an unknown piece are errors; versions 1 to 5 load.
- [x] A project made from the template has the three over its new piece ids and validates, also for a side-wall worktop.
- [x] Locks, own values, the library id and (with the room) back cut-outs survive save, create and insert.
- [x] Inserting a template adds its zones, definition lists, seller items, groups, edges and products; one Undo removes
      them; a same-named list with other values joins under a numbered name.
