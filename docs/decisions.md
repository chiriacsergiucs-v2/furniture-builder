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
