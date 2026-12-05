# Flow: project templates and piece templates

- Status: confirmed (verified by reading).
- Entry point: `src/ui/ProjectTemplates.tsx:118` `SaveProjectTemplate`; `src/ui/ProjectTemplates.tsx:179` `ProjectTemplateList`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/ProjectTemplates.tsx:118` | `SaveProjectTemplate` | "Save as a template" on the open project. |
| handler | `src/ui/ProjectTemplates.tsx:157` | `templateFromProject` | Core function builds the template, with or without the room. |
| domain | `src/core/projectTemplate.ts:434` | `validateProjectTemplate` | Shape check used on read and import. |
| persistence | `src/persist/db.ts:664` | `saveProjectTemplate` | One row (`src/ui/ProjectTemplates.tsx:161`); list through `listProjectTemplates` (`src/persist/db.ts:674`). |
| calculation | `src/core/projectTemplate.ts:301` | `projectFromTemplate` | A new project with new ids from a template (`src/ui/ProjectTemplates.tsx:400`). |
| state | `src/ui/ProjectTemplates.tsx:406` | `openProject` | After `saveProject` (`src/ui/ProjectTemplates.tsx:404`). |
| side-effect | `src/ui/ProjectTemplates.tsx:340` | template file download | A template can be exported and imported as a file. |
| rendering | `src/ui/ProjectTemplates.tsx:179` | `ProjectTemplateList` | The list on the Projects page. |
| feedback | `src/ui/ProjectTemplates.tsx:163` | `setMsg` | Saved or failed text; list errors through `setError` (`src/ui/ProjectTemplates.tsx:56`). |

Piece templates (catalog families the user saves) go through `src/store/templatesStore.ts:41` `saveTemplate`, `src/store/templatesStore.ts:73` `saveTemplateEdit` and `src/store/saveToCatalog.ts:25`; editing one loads it into the main editor with `editTemplateVariant` (`src/store/designStore.ts:1226`) and leaves with `finishTemplateEdit` (`src/store/designStore.ts:1269`).

## Failure path

- A storage failure while saving or listing: caught, text in the dialog or list (`src/ui/ProjectTemplates.tsx:55`, `src/ui/ProjectTemplates.tsx:207`, `src/ui/ProjectTemplates.tsx:253`).
- The dialog closes before the save returns: the project is saved but not opened (`src/ui/ProjectTemplates.tsx:405`), by design; `created.current` keeps the same project for a retry (`src/ui/ProjectTemplates.tsx:403`).

## Issues

1. **Another copy of "new project → save → open"** (duplication; verified by reading): `src/ui/ProjectTemplates.tsx:400` to `src/ui/ProjectTemplates.tsx:406`.
2. **Template editing reuses the single `design` slot of the store** (coordination; verified by reading): `editTemplateVariant` puts the template into `design` with `templateEdit` set, and autosave must special-case it (`src/ui/shell/SaveStatus.tsx:69`); the store's one document slot serves three meanings (library piece, project piece, template variant).
3. **A 400-line component file owns storage calls, file export and navigation** (verified by reading): `src/ui/ProjectTemplates.tsx:161`, `src/ui/ProjectTemplates.tsx:340`, `src/ui/ProjectTemplates.tsx:406`.
