# Decisions taken without the user

Reversible choices an autonomous run made, with what would undo them.

## 2026-12-28, repository pass

| Id    | Decision                                                                        | Why                                                                                                | Confidence |
| ----- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------- |
| DEC-1 | The native app turns Android cloud backup off and drops the storage permissions | Data leaves the device only on opt-in (ADR-002); the import picks a file through the system picker | 85%        |
| DEC-2 | A backup entry with a wrong checksum is left out and reported, on web and phone | A damaged file must not restore as if whole                                                        | 90%        |
| DEC-3 | The native app calls a single item a piece, in English and Russian              | "Project" meant both a piece and a project                                                         | 80%        |
| DEC-4 | G-718, G-722 and G-723 are not built                                            | Each needs a new ADR, which the user agrees                                                        | 95%        |
| DEC-5 | The G-732 allowance refund is not built                                         | It deploys the live assistant function and a migration                                             | 95%        |

## 2026-12-28, repository pass 3

| Id     | Decision                                                                                                    | Why and how to undo                                                                          | Confidence |
| ------ | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------- |
| DEC-6  | Bought run parts are marked, not dropped; sheet layouts list them beside the layout instead of cutting them | The gap's suggested pick; the shopping list already gives them no sheet                      | 70%        |
| DEC-7  | The Regency order keeps a bought row's quantity, with the mark in the name                                  | Same pick. A shop cutting by quantity alone would cut them; subtracting is a one-line change | 60%        |
| DEC-8  | Shared pictures: 200 requests a day for the project, half of it per owner                                   | Change in `share_picture_budget`                                                             | 70%        |
| DEC-9  | The assistant gives the request back on any failed provider call, timeouts included                         | A provider answer of any kind stays counted                                                  | 75%        |
| DEC-10 | Phone model textures: at most 64 textures, 256 M source and 64 M drawn pixels a model                       | App limits in `modelTextures.ts`                                                             | 70%        |
| DEC-11 | Solid stock is priced under its own key and reads the earlier shared key when it has none                   | One price per unit for a sheet and a solid board of one name                                 | 85%        |
