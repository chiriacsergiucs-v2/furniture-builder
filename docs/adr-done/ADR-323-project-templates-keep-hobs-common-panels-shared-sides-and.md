# ADR-323: Project templates keep hobs, common panels, shared sides, worktop joints, settings and kerf

- Status: Implemented
- Date: 2026-12-26
- Implemented: 2026-12-26
- Depends on: ADR-011, ADR-060, ADR-123, ADR-124, ADR-165, ADR-190, ADR-204, ADR-205
- Design: n/a
- Backlog: N630

## Context

A project template (ADR-060) keeps the pieces, variables and connections (ADR-170), run handles and sinks (ADR-204), run
requests, 3D models and definition lists. It silently drops four things the project stores over its pieces: hobs
(ADR-205), common tops and bottoms (ADR-165), shared sides (ADR-190) and worktop corner joints (ADR-205). A kitchen made
from its template loses its hob cut-out, gets separate tops and doubled sides back, and shows the corner error again.
The cleanup sweep found it ([ledger](../research/2026-12-23-cleanup-sweep.md), gap G-732). The owner decided on
2026-12-26: "Keep them, via ADR".

The audit of 2026-12-24 (P1-40, [goal file](../../goals/audit-2026-12-24-full.md)) found the same for the project
settings (ADR-124) and the saw kerf: a new project gets the default kerf and no settings, so its sheet layouts differ and
later pieces no longer follow the project's boards, handles, plinth or rail gap.

A joint names its two worktops by run-part key. Run parts are not stored in a template; they are planned again on use,
and a run along a side wall is planned only when it already has parts or was asked for (`planRuns`). So copying the joint
alone would not keep it: its side worktop would not exist, and the next edit would remove the joint.

## Decision

- **Template document:** four optional fields over template refs, without ids: `hobs`, `common`, `sharedSides` and
  `worktopJoints` (`a` and `b` are run-part keys over refs). `TEMPLATE_SCHEMA` becomes 5. A template with any of them is
  written at 5; so is one with either field below. One without them keeps the lowest version that
  fits (1 to 4), so an older app still reads it.
- **Settings and kerf:** `settings` is a copy of the project's; `cutting` is stored only when the kerf is not the
  default. A project made from the template gets both. An insert keeps the open project's own settings and kerf, as
  inserted pieces already follow them (ADR-170). A template file carries the pictures of the settings' boards too.
- **Old readers (ADR-011):** versions 1 to 4 load unchanged. Nothing saved is rewritten. An older app refuses version 5.
- **Saving:** a piece that is not in the template (a value-set duplicate) leaves its common panel or shared sides; one
  left with fewer than two pieces is dropped, as is a hob or a joint over a piece that is gone.
- **Using:** a new project and an insert into an open project both map the refs to the new pieces and give every record a
  new id. An insert adds to the project's own records and never changes them.
- **Joints:** `planRuns` takes `sidesOf`, the pieces whose side-wall runs are planned too. A new project plans the
  runs under the joints' worktops this way. An insert adds the worktops the joints name to the project's run parts, also
  when the automatic refresh is off. If an inserted run continues over a piece of the project, its worktop is another
  one, so the joint goes and the existing corner error asks for a new choice (ADR-008).
- **Validation (ADR-008):** a field in a version below 5, a ref that is not a template piece, a panel with fewer than two
  pieces and a joint key over an unknown piece are errors. The rest of each shape is checked, as before, on the project
  the template makes. Import and restore already run this check.
- **Storage:** a template is stored as a whole document; no Dexie version changes (ADR-012).

## Alternatives considered

- **Store the run parts in the template** — keeps the joints' worktops, but breaks the ADR-060 rule that run parts are
  planned again so they fit the pieces.
- **Plan every side-wall run on use** — simpler, but adds run parts the source project never had.
- **Stay at version 4** — an older app would accept the file and drop the new fields without a word.

## Scope

- In scope: the four lists, the settings and the kerf when saving, exporting, importing, restoring, using and inserting a
  project template.
- Out of scope: the other project fields a template does not keep (worktop edges, groups, products linked to run parts,
  owned parts, leftovers, value sets).

## Consequences

- Positive: a kitchen template gives back the kitchen that was saved, corner joint and hob included.
- Negative / risks: templates saved before this change do not regain what they dropped; they must be saved again.
- Harder to change later: the saved fields and the run-part keys inside `worktopJoints`.

## Done when

- [x] A project with a hob (with `x` and `z`), a common top, shared sides and a worktop joint saves as a template at
      schemaVersion 5 that validates; a template with none of them keeps its earlier version (1 to 4).
      A value-set duplicate in the common top is left out.
- [x] Templates at versions 1 to 4 still validate and load; each new field below version 5 is an error, and so are an
      unknown ref, a panel of one piece and a joint key over an unknown piece.
- [x] A project made from the template has all four over its new piece ids with new record ids, and validates.
- [x] An L kitchen whose side-wall worktop came from Suggest keeps its joint in a project made from the template: both
      worktops exist, there is no `worktop-corner-joint` error, and the joint is still there after the next edit.
- [x] Inserting the template into an open project adds all four beside the project's own, with the automatic refresh on
      and off; one Undo removes them.
- [x] A project with a kerf of 3 mm and project settings saves them in a template at version 5; a project made from it has
      both, and an insert leaves the open project's kerf and settings as they were.
- [x] Export and import of a version 5 template file, and a backup and restore, keep every new field.
- [x] Find-it: Project → Save as project template, then Projects → Create from a project template; the new project
      shows the hob and the common top, at 390 and 1280 px.
