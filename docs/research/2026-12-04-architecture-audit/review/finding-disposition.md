# Finding disposition register

What became of every defect the five review passes reported: each numbered critical, major and minor defect, each
unsupported claim, each missing requirement and each required correction of [pass-1.md](pass-1.md),
[pass-2.md](pass-2.md), [pass-3.md](pass-3.md), [pass-4.md](pass-4.md) and [pass-5.md](pass-5.md). Requirement 18
of [requirements.md](../requirements.md) asks for this register; the goal file names it as the place where each
critical defect is marked.

How it was made. The writer of this file (a technical-writer subagent that wrote none of the reviewed documents and
is not one of the five reviewers) read the five pass files in full and the correction tables of
[iteration-log.md](iteration-log.md). Each row below takes its outcome from the log, which was written by the
main session (pass 1) and by the correction agents (passes 2 to 5). "(log)" marks an outcome taken from the log
without re-checking the corrected document. "Checked by the writer of this file" marks the rows where the log had
no entry, or where the writer opened the corrected document or data file itself. This register is a record of
what was done. It is not a further review: **the corrections made after passes 3, 4 and 5 were not reviewed by any
later pass** ([limitations.md](../limitations.md) L63), and passes 4 and 5 ran at the same time (L64).

Disposition words:

- **corrected**: the document was changed as the reviewer asked; the row says where.
- **corrected in part**: part was changed; the row says what was left, or which point of the reviewer the
  repository contradicted.
- **not corrected**: left as it is, with the reason and the limitation that records it.
- **rejected**: the repository contradicted the reviewer on the whole item; the row cites what the correction
  agent found.
- **deferred**: not done in the audit; the row names the limitation (`L` id), gap (`G` id) or roadmap unit (`MU`
  id) that carries it.
- **no action asked**: the reviewer listed the item and asked for nothing (a confirmation, or a limit it accepted).

The pass files are verbatim and keep the line numbers of the text as it was when the pass ran; this register
names sections instead (L65).

## Critical defects

**Critical defects found in the five passes: 0.** Each pass file was read for this: pass 1 says "None found",
passes 2, 3, 4 and 5 say "None". **No critical defect is open,** so `limitations.md` has no `## Blockers` section
and none is needed. The nearest cases, by the reviewers' own words: the failed start-up reopen (pass 2, Major 3,
now finding AUD-001), and the model-golden ids and the fake-timer feasibility (pass 5, Major 1 and 3), which would
be caught by the "passes on unchanged code" acceptance of units MU-01 and MU-02 before any production move.

## Verdict history

| Pass | Scope | Perspective | Reviewer context | Verdict |
| ---- | ----- | ----------- | ---------------- | ------- |
| [1](pass-1.md) | stage 1 | reliability | separate subagent (`ecc-silent-failure-hunter`) | CONDITIONAL PASS |
| [2](pass-2.md) | stage 2 | usability | separate subagent (`ecc-a11y-architect`), Read, Grep and Glob only (no shell) | CONDITIONAL PASS |
| [3](pass-3.md) | stage 3, first synthesis | maintainability | separate subagent (`ecc-code-reviewer`) | CONDITIONAL PASS |
| [4](pass-4.md) | stage 3, performance claims | performance | separate subagent (`ecc-performance-optimizer`) | CONDITIONAL PASS |
| [5](pass-5.md) | stage 3, testing and the whole package | testing and the final gates | separate subagent (`ecc-pr-test-analyzer`) | CONDITIONAL PASS |

The perspectives were drawn once, at random and without repeats, before pass 1; the command and its output are in
the iteration log. Passes 1 to 3 ran one after another. Passes 4 and 5 ran at the same time.

## Counts

Computed from the rows of this file by the script that wrote it. A required correction repeats one or more defects
of the same pass, so the "required" column is not added to the others when counting distinct problems.

Rows by class:

| Pass | Critical | Major | Minor | Unsupported claims | Missing requirements | Required corrections | Rows |
| ---- | -------- | ----- | ----- | ------------------ | -------------------- | -------------------- | ---- |
| 1 | 0 | 5 | 8 | 5 | 6 | 8 | 32 |
| 2 | 0 | 7 | 12 | 7 | 7 | 10 | 43 |
| 3 | 0 | 8 | 10 | 5 | 4 | 13 | 40 |
| 4 | 0 | 6 | 8 | 8 | 3 | 10 | 35 |
| 5 | 0 | 8 | 9 | 3 | 3 | 11 | 34 |
| all | 0 | 34 | 47 | 28 | 23 | 52 | 184 |

Rows by disposition:

| Pass | Corrected | Corrected in part | Not corrected | Rejected | Deferred | No action asked | Rows |
| ---- | --------- | ----------------- | ------------- | -------- | -------- | --------------- | ---- |
| 1 | 23 | 2 | 2 | 0 | 2 | 3 | 32 |
| 2 | 38 | 1 | 0 | 0 | 0 | 4 | 43 |
| 3 | 32 | 6 | 0 | 0 | 0 | 2 | 40 |
| 4 | 23 | 8 | 0 | 0 | 0 | 4 | 35 |
| 5 | 32 | 0 | 0 | 1 | 0 | 1 | 34 |
| all | 148 | 17 | 2 | 1 | 2 | 14 | 184 |

Defects only (critical, major and minor rows), by disposition:

| Pass | Corrected | Corrected in part | Not corrected | Rejected | Deferred | No action asked | Defects |
| ---- | --------- | ----------------- | ------------- | -------- | -------- | --------------- | ------- |
| 1 | 8 | 2 | 2 | 0 | 1 | 0 | 13 |
| 2 | 18 | 1 | 0 | 0 | 0 | 0 | 19 |
| 3 | 15 | 3 | 0 | 0 | 0 | 0 | 18 |
| 4 | 8 | 4 | 0 | 0 | 0 | 2 | 14 |
| 5 | 16 | 0 | 0 | 1 | 0 | 0 | 17 |
| all | 65 | 10 | 2 | 1 | 1 | 2 | 81 |

Reading the counts:

- No whole item was rejected. Where the repository contradicted a reviewer, it contradicted one point of an item
  whose other points were corrected; those rows are "corrected in part" and name the point. The iteration log
  lists them under "Where the reviewer and the code disagree" (pass 3), "Where the code contradicted the reviewer"
  (pass 4) and "Where the repository contradicted the reviewer" (pass 5).
- Pass 4 lists its minor defects as bullets without numbers; they are lettered a to h here in the order of the
  pass file. Two of the eight (g and h) are remarks that found nothing wrong, so pass 4 raised six minor defects.
- Pass 1 numbers eight required corrections for five major and eight minor defects; the minor defects without a
  required correction have rows of their own in the log.

## Pass 1: reliability, stage 1

Corrections by the main session and batches S1-A and S1-B on 2026-12-05. The log has one row per major and minor defect; the unsupported claims and missing requirements were matched to those rows by the writer of this file.

| Id in the pass file | Class | Summary | Disposition | Where, why, and the source of the outcome |
| ------------------- | ----- | ------- | ----------- | ----------------------------------------- |
| Major 1 | major | `run.mjs --verify` proves less than three documents said: churn, hotspots, tools, bundle, duplication and the `analyzed` map are compared with themselves | **corrected** | `methodology.md` section 7.1, `limitations.md` L3 and the "How to reproduce" notes of `README.md` name what is recomputed and what is carried over (log). |
| Major 2 | major | Churn rested on an 11-day shallow window and no attempt to deepen the history was recorded | **corrected** | The main session ran `git fetch --unshallow origin main`; churn and hotspots were recomputed with `run.mjs --with-history` (log). Checked by the writer of this file: `data/metrics.json` `method.history` holds `shallow` false and 1776 commits; `limitations.md` L1 says the same. |
| Major 3 | major | Bundle sizes describe a build without the two deploy variables, and no limitation said so | **corrected** | `limitations.md` L32 and `complexity-metrics.md` section 7 label every total "audit build" (log). No rebuild was made: the size of the deployed build stays unmeasured (L32). |
| Major 4 | major | Seven coupling kinds of requirement 5 had no batch and no stage 1 data | **corrected** | Assigned to batch S3-A in the goal file (log). Checked by the writer of this file: `editor-splitability.md` has the section "Coupling kinds" with one heading per kind and "Transitive impact of the top hotspots". |
| Major 5 | major | Unmet stage 1 items had no gap id; G-650 was stale | **corrected** | G-653, G-654, G-655 and G-656 were recorded and are cited in `limitations.md` L16, L18, L23 and L24; G-650 was rewritten then (log). Note by the writer of this file: the text of G-650 in `docs/adr/GAPS.md` is stale again today (it still says the findings, the roadmap and passes 3 to 5 are missing); the main session owns that ledger. |
| Minor 1 | minor | Duplication was scanned for `src/` only | **corrected** | `pnpm dups -- packages supabase` was run (0 blocks); the result is in `complexity-metrics.md` section 5 and `limitations.md` L22 (log). |
| Minor 2 | minor | The four `unresolved` graph entries were discussed nowhere | **corrected** | `dependency-analysis.md` section 2.3 and `limitations.md` L34 (log). |
| Minor 3 | minor | The resolver turns any unknown bare specifier into an external package without reporting it | **deferred** | The resolver is unchanged; the weakness is `limitations.md` L35 (log). The reviewer had checked the 16 production externals and found nothing wrong. |
| Minor 4 | minor | The gate drops link anchors, caps errors at 20 per check and reads later-stage files | **corrected in part** | The goal text now says the gate reads every markdown file present (log). The dropped anchors and the cap were left as they are. The log says they are recorded in L26; checked by the writer of this file: L26 does not name them, so they are now row L68 of `limitations.md`. |
| Minor 5 | minor | The tables of the stage 1 documents cannot be regenerated: the scripts were not kept | **not corrected** | The scripts are gone and were not rewritten. `methodology.md` section 9 now says so (log); the limit is `limitations.md` L27. |
| Minor 6 | minor | Per-function data is thin: one longest function per file, nesting for 61 functions | **not corrected** | Left as it is on purpose (log); `limitations.md` L14. Stage 2 measured hooks and components itself where it ranks them. |
| Minor 7 | minor | An inference about `packages/i18n/src/ru/core2.ts` sat under a "measured" heading | **corrected** | Relabelled as an inference in `complexity-metrics.md` section 4 (log). |
| Minor 8 | minor | Other disclosed items: Node 22 against the required Node 24, non-blob entries skipped, drift not re-checked | **corrected in part** | Drift was checked by fetch on 2026-12-05 (`limitations.md` L31). The Node version mismatch stays, disclosed as L19. The skipped non-blob entries needed no change: none exist (log). |
| Unsupported 1 | unsupported | "A different history depth will not pass `--verify`" | **corrected** | Same change as Major 1. |
| Unsupported 2 | unsupported | "The six stage 1 data files are derived from the audited commit through git" | **corrected** | Same change as Major 1 (`README.md`). |
| Unsupported 3 | unsupported | "History may not be fetched", with no attempt recorded | **corrected** | Same change as Major 2. Checked by the writer of this file: the phrase occurs nowhere in the package outside `review/`, and `data/metrics.json` `unavailable` no longer lists full-history churn. |
| Unsupported 4 | unsupported | "No number was typed by hand" could not be confirmed | **corrected** | Not found in the log. Checked by the writer of this file: `methodology.md` section 9 now says the statement cannot be checked from the package. |
| Unsupported 5 | unsupported | "An installed app therefore downloads all 7 732 211 bytes" holds for the audit build only | **corrected** | Same change as Major 3; review pass 4 (M5) later corrected the precache figure itself. |
| Missing 1 | missing | Requirement 5 sub-items not assigned or delivered | **corrected** | Same as Major 4. |
| Missing 2 | missing | Requirement 3: per-file imports and consumers are human-readable only for the top 25 files | **no action asked** | The reviewer called it "not yet a defect". Checked by the writer of this file: the `modules/` documents give consumers per file; direct imports per file are in `data/dependency-graph.json` only. Recorded as row L69 of `limitations.md`. |
| Missing 3 | missing | Requirement 11 cohesion indicators: not measured, no gap id | **deferred** | Gap G-653, `limitations.md` L16 (log, under Major 5). |
| Missing 4 | missing | Coverage %, render and recalculation frequency, per-module bundle contribution: labelled not measured | **no action asked** | The reviewer found the labelling honest. They are G-655, G-656 and G-654. |
| Missing 5 | missing | The goal step "resolve the default branch with `git fetch origin main`" was not run | **corrected** | Same as Minor 8: fetched on 2026-12-05, `origin/main` was the baseline commit. |
| Missing 6 | missing | No requirement section dropped from the plan | **no action asked** | A confirmation, not a defect. |
| Required 1 | required | Rewrite the `--verify` description | **corrected** | See Major 1. |
| Required 2 | required | Record an unshallow attempt | **corrected** | See Major 2. |
| Required 3 | required | Add the bundle limitation or rebuild | **corrected** | See Major 3. |
| Required 4 | required | Assign the requirement 5 sub-items | **corrected** | See Major 4. |
| Required 5 | required | Add gap ids; update G-650 | **corrected** | See Major 5. |
| Required 6 | required | Mention the four `unresolved` entries | **corrected** | See Minor 2. |
| Required 7 | required | Run the duplicate finder on `packages` and `supabase` | **corrected** | See Minor 1. |
| Required 8 | required | Relabel the `core2.ts` sentence | **corrected** | See Minor 7. |

## Pass 2: usability, stage 2

Corrections by one correction agent on 2026-12-05, which re-read the cited code for each row and ran no test, build or app. The log has one row per required correction and per minor defect. These corrections were not reviewed again as a set (L53); review pass 5 sampled some of them and found them applied.

| Id in the pass file | Class | Summary | Disposition | Where, why, and the source of the outcome |
| ------------------- | ----- | ------- | ----------- | ----------------------------------------- |
| Major 1 | major | Contradictions "resolved" in the synthesis were still in the original documents (store count, pass count, 3D tap lines, three line counts, a dynamic import line, BLOAT-030) | **corrected** | Required 1, 2 and 3 of the log: `modules/store.md`, `workflow-catalog.md`, `data/workflow-catalog.json`, `flows/flow-geometry-recalc.md`, `architecture-current.md`, `editor-state-map.md`, `testing-audit.md`, `data/test-map.json`, `modules/ui.md`, `code-bloat-audit.md`, `data/bloat-candidates.json`, `limitations.md` L30. |
| Major 2 | major | `sequence-dimension-change.mmd` drew a `syncItem` edge and a `commitProject` run that the code does not make; the pipeline diagram had the wrong pass order | **corrected** | Required 4 of the log: both diagrams redrawn, `render-paint-pipeline.mmd` split out, `diagrams/index.json` updated. |
| Major 3 | major | The synthesis understated the failed start-up reopen that a flow document had traced | **corrected** | Required 5 of the log: `architecture-current.md` sections 8, 16 (row 3) and 17, labelled verified by reading, not run (`limitations.md` L37). |
| Major 4 | major | `README.md` was stale as the entry point and `limitations.md` had no stage 2 section | **corrected** | Required 6 of the log: status line, index, stage 2 section L36 to L55. The README went stale again for stage 3 (pass 5, Major 6). |
| Major 5 | major | BLOAT-036 claimed no production file imports the nesting package directly | **corrected** | Required 7 of the log: nine production files are listed (the reviewer said at least eight) in `code-bloat-audit.md` and `data/bloat-candidates.json`. |
| Major 6 | major | No statement that the editor has no error boundary outside the 3D view | **corrected** | Required 8 of the log: `architecture-current.md` section 7 and `editor-architecture.md` section 3.2. It became finding AUD-018 in stage 3. |
| Major 7 | major | Keyboard, focus and announcement wiring only partly described | **corrected** | Required 8 of the log: `architecture-current.md` section 7.1, `editor-architecture.md` sections 4, 5.2, 5.3 and 5.5, new diagram `editor-keyboard-flow.mmd`. Read, not exercised (`limitations.md` L38); a keyboard path into the 3D canvas was not found. |
| Minor 1 | minor | Esc-listener count inconsistent ("four listeners") | **corrected** | `architecture-current.md` section 15, `editor-architecture.md` section 5.3 (log). |
| Minor 2 | minor | Row 18: a translated notice was said to stop matching | **corrected** | `architecture-current.md` section 16 row 18 (log). |
| Minor 3 | minor | The export gate was left "unverified" although a flow traces it | **corrected** | `architecture-current.md` section 11, section 14 row 13 and section 20 (log). |
| Minor 4 | minor | Wrong provenance labels ("stage 1 component tree", "stage 1 test map") and three component counts | **corrected** | `architecture-current.md` sections 7 and 13 (log). |
| Minor 5 | minor | `editor-architecture.md` said `SaveStatus` was not read | **corrected** | `editor-architecture.md` sections 10 and 16 (log). |
| Minor 6 | minor | `parent` in `data/component-tree.json` is the first renderer and misleads for shared components | **corrected** | Field `renderedBy` added on the 84 components with several renderers; `parent` kept because the gate requires the name (log). `limitations.md` L45. |
| Minor 7 | minor | Three diagrams are dense; `H_PAGE` has no edge; Esc handlers unordered | **corrected in part** | `editor-event-flow.mmd` and `render-recalc-pipeline.mmd` were split. Not corrected: `editor-component-hierarchy.mmd` keeps 39 nodes (`limitations.md` L51), and the order of the Esc handlers was not established (log). |
| Minor 8 | minor | `sequence-undo-redo.mmd` routed the Undo button through the shortcut guard | **corrected** | Diagram redrawn (log). |
| Minor 9 | minor | `sequence-autosave.mmd` drew `keepSessionVersion` through the library facade | **corrected** | Diagram corrected (log). |
| Minor 10 | minor | `flow-autosave.md`: the failed text "stays in the bar"; a swallowed error not listed | **corrected** | `flows/flow-autosave.md`, `data/workflow-catalog.json`, `architecture-current.md` section 17 (log). |
| Minor 11 | minor | Bloat classification mixed "the fact is true" with "removable"; BLOAT-017 counted a line twice; templated "dynamic use checked" text | **corrected** | New `removable` field, BLOAT-017 is 134 lines, 17 entries rewritten (log). BLOAT-009 was not recomputed (`limitations.md` L48). |
| Minor 12 | minor | Sloppy names ("unverified search", "stage 1 component tree") | **corrected** | `architecture-current.md` section 14 row 15 and section 7 (log). |
| Unsupported 1 | unsupported | "Theoretical" and "never saved" against a chain the audit itself had read | **corrected** | Same as Major 3. |
| Unsupported 2 | unsupported | Row 18 (translation breaks the match) | **corrected** | Same as Minor 2. |
| Unsupported 3 | unsupported | BLOAT-036 | **corrected** | Same as Major 5. |
| Unsupported 4 | unsupported | "None of the contradictions found stayed unresolved" | **corrected** | Not found in the log as its own row. Checked by the writer of this file: `architecture-current.md` section 18 now says the rows had been resolved there only and that the originals were corrected on 2026-12-05. |
| Unsupported 5 | unsupported | "Each was checked against the code at the baseline" | **corrected** | Same check as Unsupported 4; the originals now agree (Major 1). |
| Unsupported 6 | unsupported | "No selector returns a new reference" rests on a scan cut at 140 characters | **no action asked** | Disclosed, as the reviewer says; `limitations.md` L46. |
| Unsupported 7 | unsupported | No bloat candidate recommends deletion on static evidence alone | **no action asked** | A confirmation, not a defect. |
| Missing 1 | missing | Requirement 6: keyboard, focus and announcements partial | **corrected** | Same as Major 7. |
| Missing 2 | missing | Requirements 6 and 7: no app-level error boundary recorded | **corrected** | Same as Major 6. |
| Missing 3 | missing | Requirement 7: no verdict on circular update mechanisms | **corrected** | `workflow-catalog.md` cross-flow observation 11: nine candidates, each with the guard that ends it (log, Required 9). The search was not exhaustive (`limitations.md` L44). |
| Missing 4 | missing | Stage 2 limitations pending | **corrected** | Same as Major 4. |
| Missing 5 | missing | Requirement 4: the data-risk understatement and row 13 "unverified" | **corrected** | Same as Major 3 and Minor 3. |
| Missing 6 | missing | Requirement 6: 73 of 357 responsibilities inferred without reading the body | **no action asked** | The reviewer accepts the labelled inference; `limitations.md` L41. |
| Missing 7 | missing | Requirement 12: `testing-audit.md` after line 340 not reviewed | **no action asked** | A limit of the review, `limitations.md` L52; review pass 5 later covered the testing audit. |
| Required 1 | required | Store count and one enumerated pass count | **corrected** | See Major 1. |
| Required 2 | required | 3D tap write lines | **corrected** | See Major 1. |
| Required 3 | required | Line counts, the dynamic import line, BLOAT-030 | **corrected** | See Major 1 (wider than asked: all 169 detail line counts were recomputed). |
| Required 4 | required | Redraw two diagrams | **corrected** | See Major 2. |
| Required 5 | required | The failed-reopen chain in the synthesis | **corrected** | See Major 3. |
| Required 6 | required | README and the stage 2 limitations | **corrected** | See Major 4. |
| Required 7 | required | BLOAT-036, the classification, BLOAT-017 | **corrected** | See Major 5 and Minor 11. |
| Required 8 | required | Error boundary, keyboard and focus rows, Esc counts, rows 13 and 18, provenance | **corrected** | See Major 6, Major 7, Minors 1 to 4. |
| Required 9 | required | A circular-update verdict | **corrected** | See Missing 3. |
| Required 10 | required | `parent` in the component tree; the `SaveStatus` wording | **corrected** | See Minor 5 and Minor 6 (a field was added, not renamed). |

## Pass 3: maintainability, the first stage 3 documents

Corrections by one correction agent on 2026-12-05. The log has one row per required correction, per minor defect and per unsupported claim, and a list of four points where the code disagreed with the reviewer. Not reviewed by a later pass, except for the sample of pass 5.

| Id in the pass file | Class | Summary | Disposition | Where, why, and the source of the outcome |
| ------------------- | ----- | ------- | ----------- | ----------------------------------------- |
| Major 1 | major | AUD-001 said "step 2 of AD-07, before any move"; AD-07, the target and the diagram said step 3, on the user's decision | **corrected** | `findings-register.md` and `data/findings.json` AUD-001, `architectural-decisions.md` AD-07, `architecture-target.md` section 10.1, node `AD07B` of `diagrams/target/migration-dependencies.mmd` (log, Required 1). |
| Major 2 | major | The target claimed a store subscriber that compares `dirtyAt` would ignore assistant-preview states; it would not | **corrected** | Restated as an open design problem with two guards that would work by reading only, in `architecture-target.md` section 10.1, AD-07 and RC-10; characterization case 8 added (log, Required 2). Neither guard was built or run (`limitations.md` L58). |
| Major 3 | major | AUD-018 said no decision covers the error boundary; AD-11 does | **corrected** | AUD-018 linked to AD-11; one place for the boundary in the three documents (log, Required 3). |
| Major 4 | major | AUD-011 recommended replacing channels the target keeps; "23 Escape handlers" was the wrong unit | **corrected** | AUD-011 now documents and tests the channels, re-scored 4.85 to 2.70; the count is "23 lines in 21 files, 16 `keydown` listeners" (log, Required 4). |
| Major 5 | major | The save-then-open count differed across three documents (five, ten); AUD-015 was "high" confidence with two sites unread | **corrected in part** | One list of twelve sites in AUD-015, RC-09, AD-06 and the target; the double write became AUD-034 (log, Required 5). Rejected: lowering the confidence. The correction agent read all twelve sites, so by the register's rule it stays high (log, "Where the reviewer and the code disagree"). |
| Major 6 | major | AUD-003 named an "existing notice action" that does not exist | **corrected** | Two new `useDesign` actions as in AD-10, with a warning against `useUi.setNotice` (log, Required 6). |
| Major 7 | major | AUD-021 headline and "high" overstated; the severity rule applied unevenly | **corrected** | AUD-021 narrowed and lowered to medium; a tie-break for a missing check added to the severity table; AUD-022 retired (log, Required 7). |
| Major 8 | major | The id leaf (RC-15) was tied to cycles `design.ts` is not in; RC-22 and RC-23 had the wrong effect and independence | **corrected in part** | RC-15 left AUD-008 and became AUD-035; the simulation is in the repository (`tools/architecture-audit/closure.py --scc`) with its result table in `editor-splitability.md`; RC-22 is marked dependent on RC-23 (log, Required 8). Rejected, two points: by value edges RC-22 alone does what its text says (the reviewer's 12 and 3 holds under the guard's rule, which counts type edges); and the first cut of RC-21 would shrink a value cycle, so it is not only "a tidier graph". Its verdict stays do-nothing with the criterion stated. |
| Minor 1 | minor | RC-08 count mismatch (gates against counters) | **corrected** | One definition in RC-08, AD-12, the target and AUD-014: six gate sites, five block and one warns (log, Required 9). |
| Minor 2 | minor | AUD-009 misdescribed `tests/layering.test.ts` | **corrected** | The four rules are listed (log, Required 10). |
| Minor 3 | minor | AUD-017 and AUD-031 mapped to AD-15, which does not cover them; no AD cited an AUD id | **corrected** | Their tests are under AD-16; every "Relates to" starts with finding ids; checked by script in both directions (log, Required 11). |
| Minor 4 | minor | Effort S for AUD-001 and AUD-029 against the register's own table | **corrected** | Both are M; AUD-029 re-scored 4.40 to 3.70 (log, Required 12). The agent notes the table read literally would give L for AUD-001 and says how a gating question is counted. |
| Minor 5 | minor | RC-25 and RC-29 gave a do-nothing verdict on bodies that were not read | **corrected in part** | Both are labelled "not evaluated (body not read)". RC-29 was not split, because its files were not judged (log, Required 13). The files stay unevaluated: `limitations.md` L56. |
| Minor 6 | minor | RC-10 and the target said a new module "adds nothing" | **corrected** | Both now say what is added (log, Required 2). |
| Minor 7 | minor | A reproduction command pointed at a session-private path | **corrected** | `tools/architecture-audit/closure.py` is in the repository and was rerun with the same numbers (log, Required 13). |
| Minor 8 | minor | "R20" undefined in the register | **corrected** | Written out as section 20 of the requirements (log, Required 12). |
| Minor 9 | minor | AUD-022 records a consequence of ADR-015, not a defect | **corrected** | Retired, with its facts under "Retired ids" of `findings-register.md` (log). |
| Minor 10 | minor | AUD-010 bundled AD-02's do-nothing with a real fix | **corrected** | Title and text separate the two (log, Required 12). |
| Unsupported 1 | unsupported | AUD-001 rated "high" on a theoretical failure with mild loss | **corrected** | Lowered to medium; the finding says case by case what is lost (log). |
| Unsupported 2 | unsupported | AUD-020: "no test fails if ..." from an import search alone | **corrected** | Now "not pinned by name", with the app-level tests cited and the statement that no mutation was run (log). |
| Unsupported 3 | unsupported | The Escape line without "theoretical" | **corrected** | Same as Major 4. |
| Unsupported 4 | unsupported | "Too cheap to defer" (RC-06), "free today" | **corrected** | "Judged small (S; its cost was not measured)"; the second phrase was in AUD-009, not AD-01 (log). |
| Unsupported 5 | unsupported | The Escape order "is two lines"; "no failing case was reproduced" | **corrected** | `architecture-target.md` section 5 says the question is untested (log). |
| Missing 1 | missing | Section 13: the "six sites" count in the service-interfaces table | **corrected** | Same as Minor 1. |
| Missing 2 | missing | Section 13: AD-17 picks "the user decides" instead of a design option | **no action asked** | Left on purpose (log, "Left as they are"): the reviewer calls it honest and asks for no change. |
| Missing 3 | missing | Section 15: 23 of 33 findings had an empty `dependsOn` | **corrected** | `dependsOn` added where one finding must precede another: AUD-001 on AUD-002, AUD-027 on AUD-011, AUD-034 on AUD-015 (log, Required 12). |
| Missing 4 | missing | Sections 9, 13 and 15 otherwise complete; no missing deliverable | **no action asked** | A confirmation, not a defect. |
| Required 1 | required | AUD-001 against AD-07 | **corrected** | See Major 1. |
| Required 2 | required | The autosave subscriber and the preview | **corrected** | See Major 2 and Minor 6. |
| Required 3 | required | AUD-018 and AD-11 | **corrected** | See Major 3. |
| Required 4 | required | AUD-011 against the target | **corrected** | See Major 4. |
| Required 5 | required | One save-then-open count and list | **corrected in part** | See Major 5. |
| Required 6 | required | AUD-003: a new action | **corrected** | See Major 6. |
| Required 7 | required | AUD-021 and the severity tie-break | **corrected** | See Major 7. |
| Required 8 | required | The cycles, RC-15, RC-22, RC-23 | **corrected in part** | See Major 8. |
| Required 9 | required | One definition of gate and counter | **corrected** | See Minor 1. |
| Required 10 | required | AUD-009 and the layering test | **corrected** | See Minor 2. |
| Required 11 | required | Finding ids on the decisions; AUD-017 and AUD-031 under AD-16 | **corrected** | See Minor 3. |
| Required 12 | required | Effort of AUD-001 and AUD-029; "R20"; AUD-022 | **corrected** | See Minors 4, 8, 9 and 10. |
| Required 13 | required | The closure script in the repository; RC-25 and RC-29 | **corrected in part** | See Minors 5 and 7. |

The correction agent also left a hand-over for the roadmap, which was being written while pass 3 ran (iteration
log, "Follow-up for the roadmap"). Checked by the writer of this file against `data/migration-plan.json` and
`migration-roadmap.md` on 2026-12-05: the retired `AUD-022` is in no unit; `AUD-034` is in MU-10 and `AUD-035` in
MU-09; MU-01 speaks of eight autosave cases; MU-12 states the subscriber as an open design problem; the roadmap
uses twelve save-then-open sites and six gate sites; RC-22 follows RC-23 inside MU-09; the failed-reopen fix is
MU-13, gated on decision D1 after MU-12; `AUD-001` and `AUD-021` are medium. All six points of the hand-over were
applied.

## Pass 4: performance

Corrections by one correction agent on 2026-12-05, which ran no build, test or app. The log has one row per required correction, minor bullet, unsupported claim and missed mechanism, and a list of five points where the code contradicted the reviewer. Not reviewed by any later pass.

| Id in the pass file | Class | Summary | Disposition | Where, why, and the source of the outcome |
| ------------------- | ----- | ------- | ----------- | ----------------------------------------- |
| M1 | major | A recorded measurement of the commit path (backlog row N435, `tests/project-edit-time.test.ts`) was never cited; the target said the repository has no benchmark | **corrected in part** | N435 is quoted as recorded in the repository and not re-run, in fourteen documents (log, Required 1 and 2); the counts were fixed to 495 calls in 60 files and 12 `buildModel(` in `designStore.ts`. Rejected, one point: the figure is not from "before ADR-221's placement cache"; the cache was in the code at the commit that added the harness (log, "Where the code contradicted the reviewer"). The measurement itself was not re-run: `limitations.md` L24 and L62, gap G-656. |
| M2 | major | "Two callers with different overrides evict each other" is wrong | **corrected** | `architecture-current.md` section 16 row 20 now says no eviction was found and why (log, Required 3). |
| M3 | major | "The model is built several times per edit" omitted the item cache and three conditions | **corrected** | `workflow-catalog.md` section 1, `modules/store.md` ST-03, AUD-004, two flow documents, `data/workflow-catalog.json`, BLOAT-021 (log, Required 4). |
| M4 | major | The nesting claim omitted the debounce, the worker, the exclusive chips and the main-thread parts | **corrected** | `workflow-catalog.md` section 2 (retitled), AUD-006, `flows/flow-cutlist-nesting.md`, `data/workflow-catalog.json` (log, Required 5). |
| M5 | major | Bundle and precache statements incomplete: 3D chunks at 1500 px, the precache composition, three "not read" items | **corrected in part** | `complexity-metrics.md` sections 7.1, 7.2 and 9, `architecture-current.md` section 14 row 7, AUD-033, `modules/viewer.md` section 10, BLOAT-031 and BLOAT-034 (log, Required 6). Rejected, one detail: the precache glob is on line 47 of `vite.config.ts`, not 46. |
| M6 | major | Several performance scores contradicted the register's own rule or had no mechanism | **corrected** | Nine scores lowered or re-reasoned and the totals regenerated (log, Required 7). Checked by the writer of this file against `data/findings.json`: AUD-002 5.55, AUD-006 1.90, AUD-033 1.80, AUD-025 6.20. |
| Minor a | minor | Counts: "495 hook calls in 73 files"; 14 `buildModel(` in `designStore.ts`; ST-02's 18 call sites | **corrected** | See M1 (log, "Minor: counts"). |
| Minor b | minor | "Every subscriber re-renders on every edit" is too strong | **corrected** | `architecture-current.md` section 6, `modules/store.md` ST-08, `flows/flow-geometry-recalc.md` issue 6 (log). |
| Minor c | minor | `commitProject`: "all nineteen run for any change"; "cost grows with project size" not established per pass | **corrected in part** | AUD-005 says "up to nineteen"; growth is claimed only where read (log). Rejected, one detail: `setSizeLocked`, which the reviewer named, is not one of the nineteen passes. The bodies of the passes stay unread (`limitations.md` L43). |
| Minor d | minor | The per-pointer wall-drag commit path was in no finding or unit | **corrected** | A named part of AUD-005, a measured flow of MU-24 and a conditional item of MU-25 (log). |
| Minor e | minor | An open question the code answers: does `buildModel` return new `Panel` objects; geometry caches | **corrected in part** | `modules/viewer.md` section 8 answers it; it is a named part of AUD-004 and of MU-24 and MU-25 (log, Required 10). Rejected, one point: the reviewer wrote that in a project the placement cache keeps `Panel` identity; `buildProjectModel` copies every placed panel on every call, so the caches miss in both modes. |
| Minor f | minor | Two statements labelled "theoretical" though the code proves the structure | **corrected** | `flows/flow-geometry-recalc.md` issue 5, `workflow-catalog.md` section 9, AUD-004 (log). |
| Minor g | minor | "91 whole-object selectors are stable but wide" | **no action asked** | The reviewer found it fine (log, "no change"). |
| Minor h | minor | AUD-006 and AUD-033 evidence lines match their files | **no action asked** | A confirmation, not a defect. |
| Unsupported 1 | unsupported | "Needs a browser or a benchmark the repository does not have" | **corrected** | `architecture-target.md` section 6.2 (log, Required 2). |
| Unsupported 2 | unsupported | "Two callers with different overrides evict each other" | **corrected** | See M2. |
| Unsupported 3 | unsupported | "495 hook calls in 73 files" | **corrected** | See M1. |
| Unsupported 4 | unsupported | "14 `buildModel(` in `designStore.ts`" | **corrected** | See M1. |
| Unsupported 5 | unsupported | `sizeLock.ts:81` listed as an unconditional caller | **corrected** | See M3. |
| Unsupported 6 | unsupported | "Chunk sizes are not measured" in `modules/viewer.md` | **corrected** | See M5. |
| Unsupported 7 | unsupported | "`buildProjectModel` has already built the same pieces" | **corrected** | See M3. |
| Unsupported 8 | unsupported | The three-column bundle sums | **no action asked** | Not a defect, as the reviewer says. The blind spot of the method for side-effect-only imports was added to `complexity-metrics.md` section 7.1 (log). |
| Missing 1 | missing | Requirement 11 "measure or calculate": no static table of builds per store action | **corrected** | `modules/store.md` ST-03: a table derived by reading and labelled calculated (log). |
| Missing 2 | missing | Missed structure, eight mechanisms (the recorded measurement, the cache asymmetry, the precache, the 3D mount at 1500 px, the seller catalogue parse, no `useDeferredValue` on the edit path, the wall drag, the geometry caches) | **corrected in part** | All eight are recorded (log, eight "Missed structure" rows). Rejected, one detail: the seller catalogue is loaded as a string and parsed once with `JSON.parse`, not "parsed as a JS module". |
| Missing 3 | missing | The other performance sub-bullets of sections 10, 11, 12, 15 and 16: delivered or honestly recorded as not measured | **no action asked** | A confirmation; the unmeasured ones are G-654 and G-656. |
| Required 1 | required | Cite N435; fix the counts | **corrected in part** | See M1. |
| Required 2 | required | `architecture-target.md` section 6.2 | **corrected** | See M1. |
| Required 3 | required | The "overrides evict" row | **corrected** | See M2. |
| Required 4 | required | The three conditions | **corrected** | See M3. |
| Required 5 | required | Nesting: debounce, worker, exclusivity, main-thread parts | **corrected** | See M4. |
| Required 6 | required | 3D chunks at 1500 px, the precache, three "not read" items | **corrected in part** | See M5. |
| Required 7 | required | Performance scores, totals and ranks | **corrected** | See M6. |
| Required 8 | required | MU-24: flows, fixture, device class, thresholds, decision rule | **corrected** | See the log, Required 8: rewritten in `tools/architecture-audit/roadmap/units.py` and regenerated; every threshold except the repository's 10 ms is labelled proposed. |
| Required 9 | required | MU-25: add or exclude the viewer caches, the wall drag, the deferral | **corrected** | See the log, Required 9; the unit now also needs D9. |
| Required 10 | required | The `Panel` identity question | **corrected in part** | See Minor e. |

## Pass 5: testing and the final gates

Corrections on 2026-12-05 by two correction agents (the testing audit, the test map and the testing diagram; then the roadmap, the findings and the candidates) and by the writer of this file (Major 6 and Major 7). The correction agents ran no test, build or app; nothing they propose was built. The log has one row per corrected item and two lists of points where the repository contradicted the reviewer. These corrections were reviewed by no pass: pass 5 was the last one (`limitations.md` L63). The pass file's "Missing requirements" section is prose; the writer of this file split it into three rows.

| Id in the pass file | Class | Summary | Disposition | Where, why, and the source of the outcome |
| ------------------- | ----- | ------- | ----------- | ----------------------------------------- |
| Major 1 | major | The model golden is specified with random panel ids, so a committed golden cannot be identical between two runs | **corrected** | MU-02, RC-17, AUD-023 and `testing-audit.md` section 6.6 state that ids are normalised by order of appearance and that determinism is checked by running the test twice (log, "Corrections (2026-12-05), part 1", log, "Corrections (2026-12-05), part 2"). Checked by the writer of this file: the wording is in `migration-roadmap.md` and `testing-audit.md`. Proposed, not built. |
| Major 2 | major | The store-model invariant test skips the excluded actions, and nothing says where the argument values of 108 actions come from | **corrected** | The invariant and undo tests left MU-01 and are the new unit MU-33 (size L, a judgement), which names the excluded actions added by hand and the fixtures; MU-14 and MU-15 depend on it (log, "Corrections (2026-12-05), part 2"). Checked by the writer of this file: `data/migration-plan.json` has 33 units and those dependencies. |
| Major 3 | major | The autosave characterization tests rely on fake timers with the fake IndexedDB, a set-up with no precedent in the repository, and the plan does not say so | **corrected** | MU-01, AUD-002, AUD-001, RC-10, AD-07 and `testing-audit.md` section 6.4 give the two approaches, labelled theoretical and not run (log, "Corrections (2026-12-05), part 1", log, "Corrections (2026-12-05), part 2"). The row the reviewer cited belongs to AD-07, not AD-03. Neither approach was tried: `limitations.md` L58. |
| Major 4 | major | MU-09 and MU-10 are not ordered after their protection; MU-07, MU-08, MU-11 and MU-29 have no baseline dependency | **corrected** | MU-09 depends on MU-02, MU-10 on MU-01, MU-07 on MU-04; the conditional wording is gone. MU-08, MU-11 and MU-29 keep no baseline dependency and state their own first pin in a new `ownProtection` field (log, "Corrections (2026-12-05), part 2"). Checked by the writer of this file: the three `dependsOn` values and the three `ownProtection` fields are in `data/migration-plan.json`. That the own pins are enough is the correction agent's judgement. |
| Major 5 | major | The browser baseline of MU-06 covers the sheet side only; MU-28 and MU-22 need the canvas side | **corrected** | MU-06 records two runs (default and `CANVAS_DEFAULT=1`); MU-28, MU-22, MU-11 and MU-21 name the record they compare against; MU-28 and the D9 row say what a refusal of browser runs means (log, "Corrections (2026-12-05), part 2"). Nothing was run. |
| Major 6 | major | `README.md` is stale and does not index the stage 3 package | **corrected** | Rewritten in this batch: the status line, an index that links every file of the package once, the reading order and the cross-link conventions. Checked by the script of the writer of this file: no file of the package is unlinked, none is linked twice in the index, every relative link resolves. |
| Major 7 | major | `limitations.md` has no stage 3 entries | **corrected** | The section "Stage 3" (L56 to L72) was written in this batch. Of the reviewer's nine examples, seven are rows there or in L40 and L41; the test-map resolver gap and the missing Python tests were corrected in the data instead (Minor 1, Minor 3). |
| Major 8 | major | The testing diagram places the SQL tests inside "Runs in CI" | **corrected** | `T_SQL` moved to the on-request group in the diagram and in `diagrams/index.json` (log, "Corrections (2026-12-05), part 1"). Checked by the writer of this file: `diagrams/current/testing-boundaries.mmd` has the node under "Not in CI, on request". |
| Minor 1 | minor | The test-map resolver does not resolve the i18n subpath exports: five files are wrongly "untested" | **corrected** | `tools/architecture-audit/testmap.py` resolves them; 164 files have no direct test import (was 169) (log, "Corrections (2026-12-05), part 1"). Checked by the writer of this file: `data/test-map.json` lists 164. |
| Minor 2 | minor | The `lines` field is one too high in all 349 test entries | **corrected** | Recomputed; the total is 56 442 (log, "Corrections (2026-12-05), part 1"). |
| Minor 3 | minor | `testing-audit.md` omits the Python unit tests that `pnpm docs:check` runs | **corrected** | Ten files, 899 lines, 77 test methods added to the type table, a new section 3.10 and the key `pythonTests` of the map (log, "Corrections (2026-12-05), part 1"). Checked by the writer of this file: the key and the section exist. |
| Minor 4 | minor | Counts for the same fact disagree (152 and 157, 123 and 125, 72 and 73; "121 test files"; "every find-it file runs at two widths") | **corrected** | Reconciled to 157, 125 and 73 in `testing-audit.md`; the single-width file is named (log, "Corrections (2026-12-05), part 1"); MU-05 says 120 test files and two helpers, RC-17 says 73 (log, "Corrections (2026-12-05), part 2"). |
| Minor 5 | minor | Citation drift: `tests/fuzz.test.ts:685` should be line 684 | **rejected** | Not applied: at the baseline line 685 is the `FUZZ_TIMEOUT` line and 684 is its comment, so the citation was correct (log, "Corrections (2026-12-05), part 1"). The reviewer had also said the cited line was still inside the block. |
| Minor 6 | minor | MU-14 names the refusal table as a baseline test but lists no new file | **corrected** | MU-14 names `tests/refusal-kinds.test.tsx` in `newFiles` and makes it the first commit (log, "Corrections (2026-12-05), part 2"). Checked by the writer of this file: the file name is in `data/migration-plan.json`. The file is proposed, not written. |
| Minor 7 | minor | A new Dexie version also edits hard-coded version assertions; MU-03 does not say so | **corrected** | MU-03 and AUD-031 say it: 14 lines in 11 test files (log, "Corrections (2026-12-05), part 2"). The reviewer's exact pattern matches 5 lines in 5 files; the eleven files are reached with the wider pattern the log gives. |
| Minor 8 | minor | The model-golden gap omits the catalog picture snapshots as a partial pin | **corrected** | `testing-audit.md` section 6.6 names `tests/snapshots.test.ts:18` as a partial pin and what it does not pin (log, "Corrections (2026-12-05), part 1"). The code contradicted the reviewer on one point: the pictures leave doors out. |
| Minor 9 | minor | The undo property test names neither the sequence length nor the flows left out | **corrected** | MU-33 names a sequence of 30 steps under the cap of 100, keeps piece and project sequences apart, lists the flows left out and adds a case that pins the cap; AUD-003 and RC-11 name the two limits (log, "Corrections (2026-12-05), part 2"). |
| Unsupported 1 | unsupported | MU-01 to MU-05 are described as writable against the unchanged code and passing; nothing was built or run | **corrected** | MU-01 to MU-05 and MU-33 say in their preconditions that feasibility is unproven and the size a judgement; the roadmap and AD-16 list the unproven set-ups (log, "Corrections (2026-12-05), part 2"). `limitations.md` L58 and L60. The feasibility itself stays unknown. |
| Unsupported 2 | unsupported | MU-05 has no estimate of how many find-it tests change | **corrected** | An estimate by `git grep -l` was added to MU-05, labelled an estimate: 83 of 120 files mention one of the three areas. Two of the reviewer's own figures (36 and 54) were not reproduced; the correction found 15 and 66 (log, "Corrections (2026-12-05), part 2"). |
| Unsupported 3 | unsupported | "No test imports `src/ui/Project.tsx`" is true only as "no direct import" | **no action asked** | The reviewer called it not wrong. "Untested" is now defined once in `testing-audit.md` section 1 and excludes indirect exercise (log, "Corrections (2026-12-05), part 1", row Minor 1). |
| Missing 1 | missing | Requirement 12: the gaps in the test inventory, the map and the characterization plan | **corrected** | The same changes as Minor 1, 2 and 3 and Major 1, 2, 3 and 5. |
| Missing 2 | missing | No record in `limitations.md` of what stays unmeasured in stage 3 | **corrected** | The same change as Major 7. |
| Missing 3 | missing | Final gates: required documents present but not linked | **corrected** | The same change as Major 6. |
| Required 1 | required | Id handling in the model golden and a determinism check | **corrected** | Same as Major 1. |
| Required 2 | required | Excluded actions, argument fixtures and the history cap; re-size or split MU-01 | **corrected** | Same as Major 2 and Minor 9. MU-01 was split; AUD-004 keeps effort S with a sentence that S does not count the action table. |
| Required 3 | required | State the fake-timer approach and label it unproven | **corrected** | Same as Major 3. Applied to AD-07, where the cited row is, not AD-03. |
| Required 4 | required | `dependsOn` for MU-09 and MU-10; review MU-07, MU-08, MU-11 and MU-29 | **corrected** | Same as Major 4. |
| Required 5 | required | Two browser baselines and what a refusal of D9 means | **corrected** | Same as Major 5. |
| Required 6 | required | Update `README.md` | **corrected** | Same as Major 6. |
| Required 7 | required | Write the stage 3 section of `limitations.md` | **corrected** | Same as Major 7. |
| Required 8 | required | Move the SQL tests out of "Runs in CI" | **corrected** | Same as Major 8. |
| Required 9 | required | Resolve the subpaths; recompute the untested list and the test line counts | **corrected** | Same as Minor 1 and Minor 2. |
| Required 10 | required | Add the Python tests; reconcile the counts and the wording | **corrected** | Same as Minor 3 and Minor 4. |
| Required 11 | required | Name the refusal-table file; the version assertions; the picture snapshots | **corrected** | Same as Minor 6, 7 and 8. |

Left open by the corrections of pass 5, and not a defect the pass named: `diagrams/target/migration-dependencies.mmd` was not redrawn for the new unit MU-33 and the new dependency edges (log, last paragraph; `limitations.md` L61). The pass file says that `json.load` succeeded on "all 15 `data/*.json`"; the folder holds 14 (`limitations.md` L65).
