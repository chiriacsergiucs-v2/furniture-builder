# Flow: assistant (opt-in, signed in, through the backend)

- Status: confirmed (verified by reading; no request was made).
- Entry point: `src/ui/shell/MoreMenu.tsx:316` (More → Assistant) → `src/ui/Assistant.tsx:165` `AssistantDialog` → `src/store/assistantStore.ts:80` `send`.
- Catalog: [workflow-catalog.md](../workflow-catalog.md).

## Chain

| Stage | Where | Symbol | What happens |
| --- | --- | --- | --- |
| action | `src/ui/Assistant.tsx:136` | chat form (`Chat`, `src/ui/Assistant.tsx:81`) | The user sends a message. |
| handler | `src/store/assistantStore.ts:80` | `send` | Guards: enabled, consented, backend configured (`src/store/assistantStore.ts:85`), signed in (`src/store/assistantStore.ts:87`). |
| side-effect | `src/online/client.ts:600` | `askAssistant` | The request goes to the backend function (`supabase/functions/assistant/index.ts:79`), which checks the session and the daily limit (`supabase/functions/assistant/index.ts:111`). |
| domain | `src/store/assistantActions.ts:525` | `actionSpecs` | The whitelist of store actions a plan may call; the reply is parsed and the plan checked against it (`src/store/assistantRun.ts:59`). |
| calculation | `src/store/assistantRun.ts:58` | `previewPlan` | Runs the calls on the live store, diffs before and after, then restores the store (`src/store/assistantRun.ts:80`). |
| state | `src/store/assistantRun.ts:88` | `applyPlan` | On Apply: runs the calls again as one named undo step (`src/store/assistantRun.ts:94`). |
| persistence | `src/ui/shell/SaveStatus.tsx:66` | autosave effect | The applied change is saved like any edit. Chat lines are session state. |
| rendering | `src/ui/Assistant.tsx:33` | `PreviewCard` | The proposed changes and new diagnostics. |
| feedback | `src/store/assistantStore.ts:119` | `previewPlan` result | Chat lines for errors, questions and the summary. |

## Failure path

- Signed out: "Sign in to use the assistant." (`src/store/assistantStore.ts:88`). Not enabled or no consent: `send` returns with no message (`src/store/assistantStore.ts:85`).
- Backend error or limit: the error text becomes a chat line (`src/store/assistantStore.ts:103`); an exception becomes "Check your connection and try again." (`src/store/assistantStore.ts:131`), whatever its cause.
- An unreadable reply, or a plan with unknown actions or bad arguments: rejected, "nothing changed" (`src/store/assistantStore.ts:107`, `src/store/assistantStore.ts:120`).
- The document changed between preview and Apply: `applyPlan` refuses with `'changed'` (`src/store/assistantRun.ts:90`).
- An exception during Apply: the store is put back (`src/store/assistantRun.ts:107`).

## Issues

1. **The preview executes the plan on the live store** (coordination, theoretical side effects; verified by reading): `previewPlan` calls real store actions (`src/store/assistantRun.ts:63`) and then replaces the store state with the saved one (`src/store/assistantRun.ts:80`). Store subscribers are notified for each intermediate `set`; anything an action changes outside the store state — module variables such as `projectBeforeEdit` (`src/store/designStore.ts:277`), `txDepth` (`src/store/designStore.ts:308`), local storage, or a save — is not rolled back. Which whitelisted actions have such effects was not enumerated.
2. **The plan runs twice** (redundant calculation; verified by reading): once for the preview and again on Apply (`src/store/assistantRun.ts:63`, `src/store/assistantRun.ts:94`), each with full model rebuilds per call.
3. **The undo limit is a second literal** (duplication; verified by reading): `.slice(-100)` at `src/store/assistantRun.ts:98` and `src/store/assistantRun.ts:103` against `HISTORY` at `src/store/designStore.ts:116`.
4. **One catch for every exception** (verified by reading): `src/store/assistantStore.ts:131` reports any thrown error, including a bug in `parseReply` or `previewPlan`'s callers, as a connection problem.
5. **A hand-kept action catalogue** (coordination; verified by reading): `src/store/assistantActions.ts:93` lists actions and `src/store/assistantActions.ts:473` the excluded ones; a new store action must be added to one of them by hand. Whether a test enforces it was not checked.
