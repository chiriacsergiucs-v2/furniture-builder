# Specification diff

The requirements of [requirements.md](../requirements.md), read against the package as it stood on 2026-12-05, after
the corrections of the five review passes. One row per requirement section and per sub-bullet that asks for
something distinct. The requirement text was not changed during the audit: `requirements.md` is the user's text of
2026-12-04, verbatim, so this file records no changed requirement, only what was delivered against each one.

How the rows were made. The writer of this file (a technical-writer subagent, not one of the five reviewers and not
the author of any analysis) opened the file named in each "delivered" row and looked for the thing the requirement
asks for. Counts are computed by script from the `data/` files on 2026-12-05; none is copied from a prose document.
This file judges presence and stated limits. It does not judge whether an analysis is right: that was the work of
the review passes, on samples ([finding-disposition.md](finding-disposition.md)).

Status words:

- **delivered**: the item is in the package, at the place linked.
- **partly delivered**: part of it is missing or weaker than asked; the row names the limitation (`L` id of
  [limitations.md](../limitations.md)) or the gap (`G` id of `docs/adr/GAPS.md`).
- **not delivered**: it is not in the package; the row says why and where that is recorded.
- **not applicable**: the requirement does not apply to this repository; the row says why.

`L` ids are rows of `limitations.md`; `G` ids are entries of the repository's gaps ledger; `AUD`, `RC`, `AD` and
`MU` ids belong to this audit only.

## Unrecorded gaps

Items the requirements ask for that were missing or weaker than asked and that, before this file was written, had
no row in `limitations.md` and no gap id. Each now has a row in the stage 3 section of `limitations.md`. **None has
a `G` id**: the gaps ledger is the main session's to write (`pnpm gaps add`), and this file invents no id.

| # | Requirement | What is missing or weaker | Recorded now as |
| - | ----------- | ------------------------- | --------------- |
| U1 | 18: "five sequential investigation and refinement passes"; "the next pass must incorporate corrections" | Passes 4 and 5 ran at the same time, on the same text. Pass 5 read the package before the corrections of pass 4. The corrections made after passes 3, 4 and 5 were reviewed by no later pass. The iteration log says all of this; no limitation row or gap did | L63, L64 |
| U2 | 18: the eleven duties of each reviewer | Each reviewer worked from one drawn perspective and on a sample. No pass challenged every requirement across the whole package, and some parts were read by no reviewer (33 of the 41 flows, most of four module documents, the body of the component map: L52) | L72 |
| U3 | 14: "current-state and proposed-state diagrams" | Proposed-state diagrams exist for five subjects (system architecture, editor state ownership, persistence boundaries, module extraction, migration dependencies). The other mandatory subjects have a current-state diagram only. The target document says the structure of those subjects stays, but no document says the diagrams were left out on purpose | L70 |
| U4 | 17: "cross-links between findings, diagrams, source files and roadmap tasks"; "commit-pinned source references" | Findings, candidates, decisions and units link each other in both directions. No finding links a diagram, and only one diagram names a finding. Source references are `path:line` text made valid for the audited commit by a statement and by the gate; they are not links that carry the commit hash. The README now has a finding-to-diagram table by subject, written for this index | L71 |
| U5 | 3: thirteen facts "for every relevant file", human-readable | The human-readable per-file tables (`modules/*.md`) carry responsibility, exports, consumers, tests, complexity and a refactoring note for each of the 381 deep files. Direct imports, external dependencies, major internal symbols, layer and state ownership per file are in the JSON only, or are described per layer, per store or per component, not per file. Review pass 1 noticed the imports part and did not call it a defect | L69 |
| U6 | 19: "documentation links resolve"; goal check C1 | The gate drops the anchor of a link and stops listing after 20 errors per check. The iteration log says this is recorded in L26; L26 does not name either | L68 |
| U7 | 2: "a reproducible baseline"; 20: "do not hide ... incomplete work" | The generators of the findings register and of the candidates document were kept in the repository only in the correction of review pass 5 (`tools/architecture-audit/generators/`); `architectural-decisions.md`, `architecture-target.md` and the tables of the stage 1 and stage 2 documents have no generator. `tools/architecture-audit/merge-coverage.py`, which is in the repository, reads a session-private folder and cannot be rerun by a reader | L67 |
| U8 | 20: "using a draft pull request" | Whether pull requests #393 and #394 were opened as drafts is not found in the repository; both are merged on `origin/main`. The stage 3 pull request did not exist when this file was written | none: for the main session, which opens the pull request |
| U9 | Gap G-650 (the ledger entry for the audit itself) | Its text still says the findings, the roadmap, review passes 3 to 5 and the executive summary are missing. It is stale and was not edited here (the ledger is outside the five files this batch may write) | closed by the main session with the stage 3 delivery (status Done, archived) |

## Requirements

Counts by status are at the end of the table and are computed from its rows.

| # | Requirement | Status | Where, or what is missing |
| - | ----------- | ------ | ------------------------- |
| 1 | **Mission** | | |
| 1.1 | Exhaustive, source-grounded investigation of the whole repository, emphasis on the editor | partly delivered | All 3358 tracked files are inventoried and all 381 in-scope production files are mapped to a document ([coverage-manifest.json](../data/coverage-manifest.json)). Reading depth is uneven: about a third of `src/ui` was read by lines, 78 of 357 component responsibilities were not checked against the body, and several large files were not read in full (L40, L41, L42, L56) |
| 1.2 | Identify opportunities to reduce complexity, improve modularity, simplify dependency flows, remove code | delivered | [findings-register.md](../findings-register.md) (34 findings), [editor-splitability.md](../editor-splitability.md) (29 candidates), [code-bloat-audit.md](../code-bloat-audit.md) (43 candidates) |
| 1.3 | No production refactoring during the investigation | delivered | Goal check C2 (`check.py scope`) passed for stages 1 and 2 (stage reports); the output of the same command for the stage 3 working tree is in the report of this batch. No file under `src/`, `packages/`, `supabase/` or `tests/` was written |
| 2 | **Repository initialization** | | |
| 2.1 | Resolve the default branch and commit | delivered | [baseline.json](../data/baseline.json): `main`, `ddd58af97be690e57ab149caecd7488cc2e07fe9`, 2026-12-04; drift checked once by fetch (L31) |
| 2.2 | Read AGENTS.md, CLAUDE.md and repository instructions | delivered | [methodology.md](../methodology.md) section 2 |
| 2.3 | Discover decisions, documentation, skills, workflows, agents and conventions | partly delivered | Inventoried and counted in `methodology.md` section 2 and [repository-inventory.md](../repository-inventory.md) section 7. The 310 ADR files were not read one by one, and the skills and agent files were inventoried, not analysed (L29) |
| 2.4 | Inventory the complete tracked repository | delivered | [file-inventory.json](../data/file-inventory.json): 3358 rows for 3358 tracked files (checked by the gate; review pass 1 compared the sets) |
| 2.5 | Identify generated files, dependencies, assets, fixtures and production source | delivered | The `kind` field of the inventory (1480 asset, 479 generated, 386 production, 382 doc, 365 test, 138 tool, 64 config, 54 vendored, 10 fixture); `repository-inventory.md` section 2 |
| 2.6 | Document every exclusion with its justification | delivered | 2977 inventory-only rows, each with `exclusionReason`; `repository-inventory.md` section 4; `methodology.md` section 5 |
| 2.7 | A reproducible baseline tied to the commit | partly delivered | `node tools/architecture-audit/run.mjs --verify` regenerates the tree-derived stage 1 data. Churn, bundle and duplication are carried over (L3); the stage 2 data files and the stage 1 tables have no kept script (L27, L49); the stage 3 generators of the findings, the candidates and the roadmap are kept, the decisions and the target are hand-edited (L67) |
| 2.8 | Verify documentation against the implementation | delivered | [architecture-current.md](../architecture-current.md) section 14, [dependency-analysis.md](../dependency-analysis.md) section 8, `repository-inventory.md` section 7; finding AUD-026 |
| 3 | **Complete repository code map** | | |
| 3.1 | Thirteen facts for every relevant file | partly delivered | Per-file tables in [modules/core.md](../modules/core.md), [modules/packages.md](../modules/packages.md), [modules/store.md](../modules/store.md), [modules/persist-online.md](../modules/persist-online.md), [modules/ui.md](../modules/ui.md) and [modules/viewer.md](../modules/viewer.md). Several facts are per file only in the JSON (L69, U5); the file "domain" is a naming heuristic (L17) |
| 3.2 | Every tracked file in the inventory, even when excluded from deeper analysis | delivered | See 2.4 and 2.6 |
| 3.3 | Human-readable and machine-readable code maps | delivered | `repository-inventory.md` and the six module documents; [file-inventory.json](../data/file-inventory.json), [symbol-inventory.json](../data/symbol-inventory.json), [dependency-graph.json](../data/dependency-graph.json), [metrics.json](../data/metrics.json) |
| 4 | **Architecture reconstruction** | | |
| 4.1 | The thirteen topics, from entry points to testing architecture | delivered | `architecture-current.md` sections 1 to 13, one per topic |
| 4.2 | Violations, inconsistent patterns and undocumented dependencies | delivered | `architecture-current.md` sections 15 and 16 |
| 4.3 | Intended against actual architecture | delivered | `architecture-current.md` section 14; `modules/core.md` "Intended versus actual"; [editor-architecture.md](../editor-architecture.md) section 12 |
| 5 | **Dependency and interdependency analysis** | | |
| 5.1 | Directed graphs at repository, package, module, file and symbol level | partly delivered | `dependency-analysis.md` sections 3, 4, 5, 6 to 7 and 2.2; `dependency-graph.json` (861 nodes, 5497 edges). The symbol level stops at imported names: there is no call graph (L4) |
| 5.2 | Incoming, outgoing and transitive dependencies; circular dependencies | delivered | `dependency-analysis.md` sections 6, 7 and 10; "Transitive impact of the top hotspots" and "Cycle simulation" in `editor-splitability.md`; `tools/architecture-audit/closure.py` |
| 5.3 | Cross-feature, domain-to-UI and UI-to-infrastructure coupling | delivered | `dependency-analysis.md` section 8 (layer matrix); `editor-splitability.md` "Cross-feature dependencies" |
| 5.4 | Shared state, runtime subscriptions, callback propagation, event-driven communication, dependency inversion, temporal coupling, initialisation order, implicit contracts | partly delivered | Read from source with cited lines, in `editor-splitability.md` "Coupling kinds", [editor-state-map.md](../editor-state-map.md) sections 2 and 3.1 and `modules/core.md` "Runtime and behavioural dependencies". None was measured or observed at run time (L5, L33, L36) |
| 5.5 | Strongly connected components, fan-in and fan-out | delivered | `dependency-graph.json` `cycles` (four value cycles of 5, 3, 5 and 2 files), `cyclesWithTypes`; fan values per node |
| 5.6 | For every major hotspot: who depends on it, what it depends on, why, what breaks if extracted | delivered | `modules/core.md` "Hotspots" (eight), `architecture-current.md` section 17, `editor-splitability.md` facts 4, 5 and 11 of each candidate |
| 5.7 | Static imports distinguished from runtime behavioural dependencies | delivered | Edge kinds `static`, `dynamic`, `type` in the graph; the runtime kinds are kept apart in "Coupling kinds" |
| 6 | **Editor screen investigation** | | |
| 6.1 | The component hierarchy and every discovered element of the sixteen kinds | delivered | [component-tree.json](../data/component-tree.json): 357 components; every one of the sixteen kinds was found at least once (1 screen, 11 toolbars, 46 panels, 1 sidebar, 5 inspectors, 30 dialogs, 2 modals, 6 menus, 5 wizards, 9 canvases, 7 viewports, 26 overlays, 8 selection mechanisms, 45 controls, 47 forms, 31 feedback elements; 77 more are helpers, pages or the shell); [editor-component-map.md](../editor-component-map.md) |
| 6.2 | Discovered and verified from source, not assumed | partly delivered | Found by script from the source and listed with file and line. "Verified" holds for part: 249 responsibilities quote the component's own comment, 73 are inferred, 30 were verified by reading, 5 were not read (L41) |
| 6.3 | Fourteen facts per editor component | partly delivered | All fourteen fields are present on all 357 components. Rendering cost is theoretical (G-656), test coverage is by import and file name (L47), and the facts of unread bodies come from a script, not from reading (L40, L41) |
| 6.4 | Components responsible for several unrelated concerns | delivered | `editor-component-map.md` section 4; findings AUD-027 and AUD-002 |
| 6.5 | Complete UI tree, state-ownership map, event-routing map, interaction dependency graph | delivered | `editor-component-map.md` section 3; `editor-state-map.md` and [state-ownership.json](../data/state-ownership.json); `editor-architecture.md` sections 5 and 7; five editor diagrams in [diagrams/current](../diagrams/index.json). The tree's `parent` is a heuristic; `renderedBy` is the field to use (L45) |
| 7 | **End-to-end flow decomposition** | | |
| 7.1 | Discover and catalogue every implemented workflow | delivered | [workflow-catalog.md](../workflow-catalog.md) and [workflow-catalog.json](../data/workflow-catalog.json): 35 workflows, all confirmed; 41 flow documents (35 user flows, 6 engine traces). "Every" cannot be proved; the search is described in the catalogue |
| 7.2 | The fifteen named candidates treated as discovery targets | delivered | `workflow-catalog.md` "Requirement 7 candidates": each confirmed, with three parts marked "not found in the repo" (a free-form panel editor, a drilling-pattern editor, project sync) |
| 7.3 | Each flow traced through the nine stages with exact files and symbols | partly delivered | Every catalogue entry has stages with file and symbol. The flows were read at uneven depth: AR, the path-traced render, the fill engines and the backend function at entry points and error paths only (L42) |
| 7.4 | Redundant transformations, duplicated validation, circular updates, unnecessary rendering, excessive coordination | delivered | `workflow-catalog.md`, cross-flow observations 1 to 11. The circular-update search was not exhaustive (L44); "unnecessary rendering" is theoretical (G-656) |
| 7.5 | Successful and failure paths | delivered | `failurePath` on all 35 entries. Two failure paths are verified by reading only and were not reproduced (L37) |
| 8 | **State architecture audit** | | |
| 8.1 | Every state owner and whether its scope is appropriate | delivered | `state-ownership.json`: 74 owners; `modules/store.md` "State owners"; `editor-state-map.md` |
| 8.2 | The seven classes | delivered | 27 persistent, 12 rendering, 11 transient UI, 10 editor session, 7 server, 5 derived, 2 domain |
| 8.3 | Duplicated state, synchronisation, stale derived values, needless global state, over-broad subscriptions, conflicting sources of truth | delivered | `modules/store.md` "Findings" (ST ids), `editor-state-map.md` section 4; findings AUD-003, AUD-004 and AUD-029 |
| 8.4 | A state ownership model with explicit boundaries and contracts | delivered | [architecture-target.md](../architecture-target.md) section 6; AD-07 to AD-10 |
| 8.5 | No new stores, contexts or reducers for their own sake | delivered | `architecture-target.md` section 0: the target adds no store, context or reducer |
| 9 | **Splitability analysis** | | |
| 9.1 | Fourteen facts for every extraction candidate | partly delivered | [refactoring-candidates.json](../data/refactoring-candidates.json): 29 candidates, every field filled. RC-25 and RC-29 were not evaluated: the bodies were not read (L56) |
| 9.2 | Whether an extraction reduces coupling or only redistributes it | delivered | A verdict per candidate: 9 reduce, 8 redistribute, 10 do nothing, 2 not evaluated (recorded as do-nothing in the JSON, which gives 12 there) |
| 9.3 | No arbitrary size targets, fragmentation or utility dumping grounds | delivered | `editor-splitability.md` "Candidate selection" and "Flagged items left out, and why" |
| 10 | **Code bloat and cleanup audit** | | |
| 10.1 | The eighteen kinds investigated | delivered | `code-bloat-audit.md`: one section per kind, 43 candidates; four kinds end in "none found" or "none confirmed" (BLOAT-022, BLOAT-026, BLOAT-027, BLOAT-028) |
| 10.2 | Each finding classified confirmed, probable or unverified | delivered | [bloat-candidates.json](../data/bloat-candidates.json): 19 confirmed, 17 probable, 7 unverified |
| 10.3 | No deletion on a static report alone; dynamic use checked | delivered | `dynamicUseChecked` on every row; no candidate is `removable: yes` (14 are `no`, 29 `unverified`). The re-checks are word searches and graph look-ups (L48) |
| 10.4 | Reduction quantified where evidence permits | delivered | 16 of the 43 rows carry a line count; the others say why none is given |
| 11 | **Complexity and performance measurements** | | |
| 11.1 | LOC and logical LOC | delivered | `metrics.json`, 381 files; [complexity-metrics.md](../complexity-metrics.md) section 1 |
| 11.2 | Cyclomatic complexity | delivered | Same; the counting rule includes JSX conditions (L12) |
| 11.3 | Cognitive complexity | partly delivered | An approximation of the SonarSource rules, usable for ranking inside this audit only (L11) |
| 11.4 | Nesting depth; function and component size | partly delivered | Per file for all 381 files; per function only for the top functions, and one longest function per file (L13, L14) |
| 11.5 | Import fan-in and fan-out; circular dependencies; dependency depth | delivered | `dependency-graph.json`; `dependency-analysis.md` sections 6, 7 and 10 |
| 11.6 | Coupling and cohesion indicators | partly delivered | Coupling: fan-in, fan-out, cycles, depth. Cohesion: not measured, no tool in the repository defines an index (L16, G-653) |
| 11.7 | Code duplication | delivered | `pnpm dups` on `src/` (216 blocks, overlapping) and on `packages` and `supabase` (0); not for `tests/` or `tools/` (L22) |
| 11.8 | Bundle contribution | partly delivered | Chunk sizes of one local build made without the deploy variables (L32). Per-module contribution: not measured (L18, G-654) |
| 11.9 | Render frequency | not delivered | Not measured: it needs a browser run, which the goal allows only on the user's request. Listed in `metrics.json` `unavailable`; L24, G-656 |
| 11.10 | Recalculation frequency | partly delivered | Calculated by reading: a table of model builds per store action (`modules/store.md`, ST-03). Not measured (L24, G-656). The repository's own earlier timing, backlog row N435, is quoted and was not re-run (L62) |
| 11.11 | Test coverage | not delivered | No coverage percentage: no provider is installed and nothing may be installed (L23, G-655). In its place: which test imports which file ([test-map.json](../data/test-map.json)) |
| 11.12 | Change hotspots from Git history | delivered | Churn over the full history, 1776 commits; 40 hotspots in `metrics.json`; `complexity-metrics.md` section 4. Renames are not followed (L2) |
| 11.13 | Exact method, tool version and limitations documented | delivered | `methodology.md` sections 3, 6 and 7; `metrics.json` `tools` and `method` |
| 11.14 | No fabricated measurement | delivered | Five metrics are listed under `unavailable` with reasons; review passes 1 and 4 found no fabricated number |
| 11.15 | Observed performance problems distinguished from theoretical risks | delivered | `complexity-metrics.md` section 9; every run-time statement is labelled theoretical. No problem was observed by the audit, because nothing was run (L24, L36) |
| 12 | **Testing architecture and modularity** | | |
| 12.1 | Every existing test mapped to the code and behaviour it protects | delivered | `test-map.json`: 349 test files and 10 Python test files. "Protects" means "imports" (L47) |
| 12.2 | The ten test kinds evaluated | delivered | [testing-audit.md](../testing-audit.md) section 3 (thirteen types). End-to-end: no committed suite exists, by the repository's rule ADR-015; the 101 on-request browser scripts were not run (L55) |
| 12.3 | Modules that are hard to test alone, and why | delivered | `testing-audit.md` section 5; 16 `hardToTest` entries |
| 12.4 | Characterization tests required before extraction | partly delivered | Defined in `testing-audit.md` section 6 and in units MU-01 to MU-06. None was written or run, and three feasibility questions are open (L58) |
| 12.5 | Contract, invariant, property-based and golden proposals | delivered | `testing-audit.md` section 7 |
| 12.6 | A behaviour-preservation strategy and regression acceptance criteria for every proposal | partly delivered | Fact 10 of each candidate and the acceptance and tests fields of each unit. RC-25 and RC-29 say "not applicable", because nothing is proposed for them (L56) |
| 13 | **Proposed target architecture** | | |
| 13.1 | The eleven definitions | delivered | `architecture-target.md` sections 1 to 11 |
| 13.2 | At least three alternatives per change where meaningful | delivered | [architectural-decisions.md](../architectural-decisions.md): 19 decisions, each with the three columns. AD-17 chooses "the user decides" |
| 13.3 | "Do nothing" included where its cost-benefit is better | delivered | Weighed in every section; chosen in whole or in part in seven |
| 13.4 | Alternatives weighed on the six criteria | delivered | One table per decision. Every cell is judgement, and every performance cell is theoretical (L57) |
| 14 | **Architecture diagrams** | | |
| 14.1 | Current-state and proposed-state diagrams in a machine-readable format | partly delivered | 19 current and 5 target Mermaid files, indexed in [diagrams/index.json](../diagrams/index.json). Ten mandatory subjects have no proposed-state diagram (L70, U3) |
| 14.2 | The fifteen mandatory diagrams | delivered | System architecture, module hierarchy, feature dependencies, cycle clusters, editor component hierarchy, editor state ownership, editor data flow, editor event flow (and keyboard flow), domain model, persistence boundaries, five sequence diagrams, the recalculation and paint pipelines, testing boundaries (all current); proposed module extraction and migration dependencies (target) |
| 14.3 | Several focused diagrams, not one large graph | delivered | 24 diagrams; two dense ones were split after review pass 2; one keeps 39 nodes (L51) |
| 14.4 | Diagram syntax validated | partly delivered | Linted by the gate (type, brackets, node ids against the index), not rendered: no Mermaid in the repository (L25, L50, L61, G-651) |
| 14.5 | Every named component is real code or labelled proposed | delivered | Each index node has a `ref` in the commit or `proposed: true`; checked by the gate |
| 15 | **Findings and prioritization** | | |
| 15.1 | A stable identifier per finding | delivered | AUD-001 to AUD-035; AUD-022 is retired and its id is not reused |
| 15.2 | The fourteen facts per finding | delivered | [findings.json](../data/findings.json): 34 findings, 300 evidence entries, every field present (gate) |
| 15.3 | Ranking by the weighted model (25, 20, 20, 15, 10, 10) | delivered | `scores.total` is recomputed by the gate; `findings-register.md` "Ranked summary" |
| 15.4 | Effort and migration risk scored apart | delivered | Separate fields, outside the total |
| 15.5 | Subjective scores not presented as measurements | delivered | `scoreBasis: "judgement"` on all 34; stated in the register's method (L57) |
| 16 | **Incremental migration roadmap** | | |
| 16.1 | A dependency-aware roadmap | delivered | [migration-roadmap.md](../migration-roadmap.md), [migration-plan.json](../data/migration-plan.json): 33 units, no dependency cycle (gate) |
| 16.2 | The nine phases kept apart | delivered | 7 baseline protection, 2 safe cleanup, 3 dependency untangling, 6 state ownership, 2 domain extraction, 4 editor decomposition, 2 performance, 4 legacy removal, 3 architecture enforcement |
| 16.3 | Independently reviewable, pull-request-sized units | partly delivered | Sizes are judgement (12 S, 17 M, 4 L), and the size of MU-05 and of the ports in MU-26 to MU-28 is unknown until the helper is switched (L60) |
| 16.4 | The ten facts per unit | delivered | All contract fields on all 33 units (gate) |
| 16.5 | No big-bang rewrite | delivered | The largest units are test ports; no unit rewrites a module |
| 17 | **Deliverables** | | |
| 17.1 | A dedicated package following the repository's conventions | delivered | `docs/research/2026-12-04-architecture-audit/`, indexed by [README.md](../README.md) |
| 17.2 | The nineteen named documents | delivered | All exist; [executive-summary.md](../executive-summary.md) was the last |
| 17.3 | The folders `diagrams/`, `flows/`, `modules/`, `data/` | delivered | 24 diagrams and their index, 41 flows, 7 module documents, 14 data files |
| 17.4 | The eleven machine-readable files | delivered | All eleven exist and parse; four more exist (`baseline.json`, `test-map.json`, `bloat-candidates.json`, `diagrams/index.json`) |
| 17.5 | A navigable index and cross-links between findings, diagrams, source files and roadmap tasks | partly delivered | The README links every file. Findings, candidates, decisions and units are cross-linked by tables in both directions. Findings and diagrams are joined only by a subject table in the README (L71, U4) |
| 17.6 | Commit-pinned source references wherever possible | partly delivered | Every `path:line` is checked by the gate against the audited commit. The references are text, not links with the commit hash (L71) |
| 18 | **Five-pass adversarial review** | | |
| 18.1 | Five sequential passes, a reviewer after each | partly delivered | Five passes ran, each with a reviewer. Passes 4 and 5 ran at the same time (L64, U1) |
| 18.2 | A separate reviewer context | delivered | Each pass file states `Reviewer context: separate subagent (<agent>)`. A file cannot prove it; the goal file lists this as evidence-only |
| 18.3 | The perspective drawn at random | delivered | One unseeded draw before pass 1; command and output in [iteration-log.md](iteration-log.md) |
| 18.4 | Each reviewer receives the requirements and the current output | delivered | Stated in the iteration log; each pass file cites requirement sections. The briefs themselves are not in the package |
| 18.5 | The eleven reviewer duties | partly delivered | Each was performed by at least one pass, on a sample and from one perspective; no pass performed all eleven on the whole package (L52, L72, U2) |
| 18.6 | A structured verdict | delivered | [pass-1.md](pass-1.md) to [pass-5.md](pass-5.md): verdict, the seven headings (gate) |
| 18.7 | The next pass incorporates corrections and preserves the rest | partly delivered | Passes 1, 2 and 3 were corrected before the next pass read the text. Pass 5 read the text before the corrections of pass 4, and nothing reviewed the corrections after passes 3, 4 and 5 (L63, L64) |
| 18.8 | Iteration log, verdict history, specification diff, finding disposition register | delivered | [iteration-log.md](iteration-log.md); the verdict history is its table and the first table of [finding-disposition.md](finding-disposition.md); this file |
| 18.9 | Reviewers not called independent if simulated; no fabricated reviewer | delivered | No pass was simulated in the main context, by the pass files and the log. Stated limits: pass 2 had no shell; passes 4 and 5 overlapped |
| 19 | **Completion gates** | | |
| 19.1 | Every tracked file inventoried | delivered | 3358 of 3358 |
| 19.2 | Every in-scope production source file analysed | partly delivered | 381 of 381 mapped to a document, 0 unanalysed. "Analysed" means described from the source; for part of the files it does not mean the body was read (L40, L41, L56) |
| 19.3 | Every discovered editor component mapped | delivered | 357 components; 28 files without a component are listed apart |
| 19.4 | Every discovered major workflow documented | delivered | 35 workflows, each with a flow document |
| 19.5 | Dependency graphs reconcile with the analysed source | delivered | `run.mjs --verify` printed OK in stages 1 and 2 (stage reports); review pass 1 recomputed samples |
| 19.6 | Confirmed cycles and major coupling hotspots documented | delivered | `dependency-analysis.md` section 6; `architecture-current.md` section 17; AUD-008 |
| 19.7 | Findings have traceable source evidence | delivered | 300 evidence entries, each a file and line of the commit (gate) |
| 19.8 | Refactoring candidates include testing and migration strategies | partly delivered | 27 of 29; RC-25 and RC-29 were not evaluated (L56) |
| 19.9 | Current and target diagrams validated | partly delivered | Linted, not rendered (G-651) |
| 19.10 | Machine-readable deliverables parse | delivered | All 15 JSON files parse (14 in `data/`, and `diagrams/index.json`) |
| 19.11 | Documentation links resolve | delivered | Checked by the gate for every markdown file, without anchors (L68) |
| 19.12 | Critical reviewer findings resolved or reported as blockers | delivered | The five passes report no critical defect ([finding-disposition.md](finding-disposition.md)); `limitations.md` needs no `## Blockers` section |
| 19.13 | All exclusions recorded | delivered | See 2.6 |
| 19.14 | The final coverage manifest reconciles discovered and analysed files | partly delivered | 3358 discovered, 3358 inventoried, 381 deep, 381 analysed, 0 unanalysed. The `complete` flag was still `false` when this file was written: the main session sets it after its own checks |
| 20 | **Final execution rules** | | |
| 20.1 | Preserve existing behaviour | delivered | No code changed; every unit that moves code names the test that must pass unchanged |
| 20.2 | Prefer simplification over new abstraction | delivered | `architecture-target.md` section 0 lists what the target does not add |
| 20.3 | File count not conflated with complexity | delivered | The verdict "redistributes" exists for this purpose (8 candidates) |
| 20.4 | No split recommended without analysing dependencies | delivered | Facts 4 and 5 of each candidate; the two unevaluated rows recommend nothing |
| 20.5 | Missing tests not read as broken functionality | delivered | "Untested" is defined once as "no direct test import" (`testing-audit.md` section 1) |
| 20.6 | Existing documentation not assumed accurate | delivered | See 2.8 |
| 20.7 | Unsupported conclusions, unavailable metrics and incomplete work not hidden | delivered | `limitations.md` L1 to L72; `metrics.json` `unavailable`; the nine items above that had no record until this file |
| 20.8 | No production application code modified | delivered | See 1.3 |
| 20.9 | Delivered through the repository's workflow, with a draft pull request | partly delivered | Stages 1 and 2 are merged on `origin/main` as pull requests #393 and #394. The stage 3 pull request did not exist when this file was written, and whether the first two were drafts is not found in the repository (U8) |
| 20.10 | The final report states what was inspected, measured, verified, excluded, blocked and unresolved | delivered | [executive-summary.md](../executive-summary.md), six headings with those names |

Counted by script from the rows above: 125 rows; 93 delivered, 30 partly delivered, 2 not delivered, 0 not applicable.

## Ask ledger of the goal file

The asks A1 to A23 of [goals/architecture-audit.md](../../../../goals/architecture-audit.md). "Checks" are the goal's
C1 to C13. The main session ran C1 to C9 for stages 1 and 2 (the two stage reports under `goals/reports/`); for
stage 3 they had not been run as a set when this file was written, so the stage 3 evidence below is the files
themselves.

| Ask | What it asks | Evidence | Status |
| --- | ------------ | -------- | ------ |
| A1 | R1: the mission; no production refactoring | Rows 1.1 to 1.3 | partly delivered (reading depth: L40, L41, L56) |
| A2 | R2: baseline, instructions read, inventory, exclusions | Rows 2.1 to 2.8; C1 and C3 passed in stages 1 and 2 | partly delivered (L29, L3, L67) |
| A3 | R3: the code map, human and machine readable | Rows 3.1 to 3.3 | partly delivered (L69) |
| A4 | R4: architecture reconstruction, intended against actual | Rows 4.1 to 4.3; review pass 2 | delivered |
| A5 | R5: dependency graphs, cycles, fan-in and fan-out, hotspots | Rows 5.1 to 5.7 | partly delivered (no call graph, L4; runtime kinds read, not measured, L33) |
| A6 | R6: the editor: tree, state, events, interactions | Rows 6.1 to 6.5; review pass 2 | partly delivered (L40, L41) |
| A7 | R7: the workflow catalogue with success and failure paths | Rows 7.1 to 7.5 | partly delivered (uneven depth, L42) |
| A8 | R8: the state audit and the ownership model | Rows 8.1 to 8.5 | delivered |
| A9 | R9: splitability per candidate | Rows 9.1 to 9.3; review pass 3 | partly delivered (RC-25, RC-29: L56) |
| A10 | R10: the bloat audit, classified, dynamic use checked | Rows 10.1 to 10.4 | delivered |
| A11 | R11: measurements with method, versions and limitations | Rows 11.1 to 11.15; C8 (`pnpm build`) passed in stages 1 and 2 | partly delivered (G-653, G-654, G-655, G-656) |
| A12 | R12: the test map, characterization tests, preservation strategy | Rows 12.1 to 12.6; review pass 5 | partly delivered (nothing written or run, L58) |
| A13 | R13: the target architecture with alternatives, "do nothing" included | Rows 13.1 to 13.4; review pass 3 | delivered |
| A14 | R14: diagrams, current and proposed, validated | Rows 14.1 to 14.5 | partly delivered (G-651, L70) |
| A15 | R15: findings with ids and the weighted ranking | Rows 15.1 to 15.5; review passes 3 and 4 | delivered |
| A16 | R16: the roadmap in pull-request-sized units | Rows 16.1 to 16.5; review pass 5 | partly delivered (sizes unknown until run, L60) |
| A17 | R17: the package, the JSON outputs, the index and cross-links | Rows 17.1 to 17.6 | partly delivered (L71) |
| A18 | R18: five review passes, logs, honest reviewer labelling | Rows 18.1 to 18.9; the five pass files; the iteration log | partly delivered (L63, L64, L72) |
| A19 | R19: the completion gates; an incomplete audit stays incomplete | Rows 19.1 to 19.14 | partly delivered: the `complete` flag and the stage 3 gate are the main session's last step |
| A20 | R20: the execution rules, the draft pull request, the final statement | Rows 20.1 to 20.10 | partly delivered (the stage 3 pull request, U8) |
| A21 | Grouped batches, few pull requests, parallel pickup (user, 2026-12-04) | The Batches table of the goal file; three stages; pull requests #393 and #394 merged, the third pending | partly delivered (third pull request pending) |
| A22 | Agents assigned through maker (user, 2026-12-04) | The Agents table of the goal file; the "Batches run" tables of the two stage reports. Deviations are recorded: writing agents replaced read-only ones for batches that write files (iteration log, "Deviation from the goal file"; stage 2 report) | delivered, with the recorded deviations |
| A23 | Resumable (user, 2026-12-04) | `python3 -I tools/architecture-audit/check.py status` prints one line per batch from the files on disk; checkpoint commits "Audit checkpoint: done X of Y batches" are in the branch history | delivered |

## What was changed in the specification

Nothing. `requirements.md` is byte-for-byte the text the goal was written from; the gate skips it in the citation
check for that reason. The only reading choices made during the audit are these, each recorded where it was made:

- Requirement 5's seven coupling kinds that an import graph cannot show were moved from stage 1 to stage 3 (review
  pass 1, Major 4).
- "End-to-end tests" (requirement 12) is answered with the on-request browser scripts, because the repository's
  rule ADR-015 forbids a committed browser suite.
- "Validated" diagrams (requirements 14 and 19) is answered with a structural lint, because the user chose in-repo
  tooling only and Mermaid is not in the repository (G-651).
- Runtime measurement (requirement 11) is "not measured, theoretical" unless the user asks for a browser run (the
  goal's stop conditions; G-656).
