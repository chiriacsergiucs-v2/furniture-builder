# Flow: language switch (app language and print language)

- Status: confirmed (verified by reading).
- Entry point: `src/ui/shell/LanguageMenu.tsx:21` `switchLang`; `src/ui/shell/LanguageMenu.tsx:32` `choosePrintLang`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/shell/LanguageMenu.tsx:21` | `switchLang` | More → Language. |
| handler | `src/ui/shell/LanguageMenu.tsx:23` | `writeLocal` | The choice goes to local storage. |
| side-effect | `src/ui/shell/LanguageMenu.tsx:24` | `page.reload` | The page reloads: translated text is resolved at module load, so there is no live switch. |
| state | `src/langInit.ts:29` | `langReady` | At start the dictionary and the print language load first. |
| domain | `packages/i18n/src/index.ts:54` | `loadDictionary` | Russian is a lazy chunk. |
| calculation | `src/main.tsx:35` | `start` | The app module is imported only after `langReady`. |
| persistence | `src/ui/shell/LanguageMenu.tsx:23` | `writeLocal` | Local storage, not IndexedDB; the print language is a setting (`src/ui/shell/LanguageMenu.tsx:32`). |
| rendering | `src/main.tsx:35` | `start` | The whole app renders in the chosen language. |
| feedback | `src/ui/shell/LanguageMenu.tsx:69` | `langFailed` | An alert when the choice could not be stored. |

## Failure path

- Local storage refuses the write: `switchLang` returns false and the menu shows the alert (`src/ui/shell/LanguageMenu.tsx:23`, `src/ui/shell/LanguageMenu.tsx:69`).
- The Russian chunk fails to load at start: `loadDictionary` awaits the dynamic import with no catch (`packages/i18n/src/index.ts:56`), `langReady` adds none (`src/langInit.ts:29`), and `start` is called as `void start()` (`src/main.tsx:43`); the rejection is unhandled, the app module is never imported and the page stays empty with no message (verified by reading; not reproduced). English users are not affected: the function returns before the import (`packages/i18n/src/index.ts:55`).
- Unsaved edits at the reload: the reload happens at once (`src/ui/shell/LanguageMenu.tsx:24`); an edit inside the 400 ms autosave window is lost (theoretical, see [flow-autosave](flow-autosave.md) issue 2).

## Issues

1. **A language change is a full reload** (verified by reading): `src/ui/shell/LanguageMenu.tsx:24`; undo history, selection and unsaved dialog input are dropped.
2. **Two storage places for two language settings** (coordination; verified by reading): the app language in local storage (`src/ui/shell/LanguageMenu.tsx:23`), the print language through an async setting (`src/ui/shell/LanguageMenu.tsx:32`).
3. **Start-up depends on an unguarded await** (verified by reading; the failure itself is theoretical): see the failure path.
