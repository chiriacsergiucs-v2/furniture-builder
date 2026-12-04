# Flow: guided creation (the New-piece wizard)

- Status: confirmed (verified by reading).
- Entry point: `src/ui/App.tsx:82` `openWizard` → `src/ui/Wizard.tsx:48` `WizardDialog`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/Dialogs.tsx:128` | `onWizard` ("New piece, step by step") | Also from the Catalog (`src/ui/App.tsx:142`), a project's Add a piece (`src/ui/App.tsx:161`) and Settings, which reopens the open piece (`src/ui/App.tsx:194`). |
| handler | `src/ui/Wizard.tsx:186` | `set` | Each answer updates component state `a` (`src/ui/Wizard.tsx:129`); a type change resets the steps (`src/ui/Wizard.tsx:188`). |
| state | `src/ui/Wizard.tsx:129` | `useState<Answers>` | Wizard state is local React state; the draft is mirrored to a ref and, on close, to `useUi.wizardDraft` (`src/ui/Wizard.tsx:87`, `src/ui/Wizard.tsx:172`). |
| domain | `src/core/wizard/engine.ts:185` | `toDesign` | Answers → resolved answers → a `Design` through the type's seed and each visible step's `apply`. |
| calculation | `src/core/wizard/engine.ts:207` | `check` | Field problems, `validateDesign` (`src/core/wizard/engine.ts:219`) and `buildModel` diagnostics (`src/core/wizard/engine.ts:221`), memoised by the answers' JSON (`src/core/wizard/engine.ts:209`). |
| side-effect | `src/ui/wizardParts.tsx:705` | `setWizardBoards` | The offered boards are written to a module-level registry from inside a `useMemo` (`src/ui/wizardParts.tsx:702`). |
| persistence | `src/ui/wizardParts.tsx:751` | `saveDesign` | "Create piece": `createPiece` (`src/core/wizard/engine.ts:251`) then save to the library, then `load` or `addPiece` (`src/ui/wizardParts.tsx:752`). |
| rendering | `src/ui/Wizard.tsx:229` | `Steps` | Step list, fields, problems under fields and suggestion cards (`src/core/wizard/suggest.ts:95`). |
| feedback | `src/ui/Wizard.tsx:378` | commit button `disabled` | The button is off while `check` has errors; on success `onCreated` closes the dialog and shows the editor (`src/ui/App.tsx:189`). |

## Failure path

- Invalid answers: `check` never throws; a build exception becomes the problem `build-failed` (`src/core/wizard/engine.ts:225`); the commit button is disabled (`src/ui/Wizard.tsx:378`). `useCommit` also returns silently when `createPiece` is not ok (`src/ui/wizardParts.tsx:740`) — unreachable while the button guard holds.
- Storage failure: "The piece could not be saved in this browser's storage." and the dialog stays (`src/ui/wizardParts.tsx:758`).
- A reopened project piece with a lock: `replaceDesign` returns the refusal and it is shown as the save error (`src/ui/wizardParts.tsx:743`, `src/store/designStore.ts:1220`).
- The decor list cannot be read: swallowed, the board choice just has fewer options (`src/ui/wizardParts.tsx:700`).

## Issues

1. **The piece is written twice on create** (redundant persistence; verified by reading): `saveDesign` at `src/ui/wizardParts.tsx:751`, then `load(res.design)` without `fromStorage` sets `pristine: false` (`src/store/designStore.ts:504`), so the autosave effect saves the same design again with no delay (`src/ui/shell/SaveStatus.tsx:72`, `src/ui/shell/SaveStatus.tsx:80`).
2. **"Update piece" on a single piece drops its undo history** (verified by reading): the reopened piece is put back with `load` (`src/ui/wizardParts.tsx:753`), which empties `past` and `future` (`src/store/designStore.ts:501`); inside a project the same action goes through `commit` and keeps history (`src/ui/wizardParts.tsx:743`).
3. **A side effect inside `useMemo`** (verified by reading): `setWizardBoards` mutates module state during render (`src/ui/wizardParts.tsx:702`); `check` reads that state through `boardsVersion()` (`src/core/wizard/engine.ts:209`). The wizard engine therefore depends on a hidden global that the UI must set first.
4. **Unmemoised work on each render** (theoretical): `resolve(a)` runs at `src/ui/Wizard.tsx:142`, twice more inside `JSON.stringify` at `src/ui/Wizard.tsx:160`, and again in `check`'s key (`src/core/wizard/engine.ts:209`); not measured.
5. **Two wizard UIs behind a device flag** (duplication; verified by reading): the step wizard and the one-form wizard (`src/ui/WizardForm.tsx:168`) both exist, chosen at `src/ui/Wizard.tsx:66`; both recompute `hasError` (`src/ui/Wizard.tsx:156`, `src/ui/WizardForm.tsx:69`).
6. **Validation runs three times on the way to the editor** (duplicated validation; verified by reading): `validateDesign` in `check` (`src/core/wizard/engine.ts:219`), `upgradeDesign` in `load` (`src/store/designStore.ts:495`) and the model diagnostics again in `buildModel` (`src/store/designStore.ts:498`).
