# Review pass 1

Verdict: CONDITIONAL PASS
Perspective: reliability
Reviewer context: separate subagent (ecc-silent-failure-hunter)

I found no Critical defect. Every number I recomputed independently matched the JSON and the documents. The defects are in what `--verify` actually proves, in unrecorded or unmeasured inputs, and in requirements the plan could silently drop.

## Critical defects

None found. LOC, fan-in, edge lists, cyclomatic complexity, churn, cycles, depth, the layer matrix and the inventory all reproduced (see Evidence).

## Major defects

1. **`--verify` is weaker than the documents say, and three documents state the opposite of what the code does.**
   - Files: `tools/architecture-audit/run.mjs:17`, `:382-385`, `:601-603`, `:681-684`. Contradicting text: `methodology.md:176-177`, `limitations.md` L3, `README.md:133-134` and `:147-148`.
   - What the code does: `--verify` takes churn, `churnAdded`, `churnDeleted`, `hotspots`, `method.history`, `tools`, `bundle`, `duplication` and the manifest `analyzed` map from the stored files. Those parts are compared with themselves, so they can never differ.
   - What the documents say: that "a clone with a different depth gives different churn and will not pass `--verify`", and that all six data files are "derived from the audited commit through git". Both are false. Verify passes at any history depth because it never recomputes churn.
   - Impact: check C3 ("stage 1 data reproducible from the baseline commit") proves less than claimed. The churn × complexity hotspots, `metrics.json` `tools`, `bundle`, `duplication` and `analyzed` are unverified by the script.
   - Mitigation I confirmed: I recomputed churn by hand for 5 files and it matched (see Evidence).
   - Fix: state in methodology, L3 and README exactly which sections `--verify` covers. Add a `--verify --with-history` mode, or say plainly that churn is not verified.

2. **Churn rests on an 11-day window, and no attempt to deepen the history is recorded.**
   - Files: `data/metrics.json` `method.history` (253 commits reachable, 248 counted, oldest 2026-11-23); `limitations.md` L1; `unavailable` entry "full history churn".
   - Evidence: `.git/shallow` lists 5 boundary commits.
   - Problem: the reason given, "history may not be fetched" (`metrics.json` `unavailable`, repeated in `complexity-metrics.md:509`), is speculation. Nothing shows `git fetch --unshallow` was tried or was impossible. CLAUDE.md "Skips and proof" asks for the cheapest proof first. Requirement 11 "change hotspots from Git history" is met for under two weeks only. The 127 files with churn 0 mix "unchanged in the window" with "unknown".
   - Fix: record the attempt and its outcome. If the network is a hard blocker, say that, not "may not".

3. **The bundle section describes a build that is not the deployed one, and this is not stated as a limitation.**
   - Files: `complexity-metrics.md:403-405`, `:490`, `:498-501`; `limitations.md` L19 and L20.
   - Evidence: `.github/workflows/deploy.yml:55-56` (at the baseline commit) sets `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for the deploy build. The audit build had no backend configured. The `supabase-*.js` chunk is 1 byte and the doc itself calls the reason "theoretical". The 7,732,211-byte JS total, the 1,733,909-byte first-load sum and "an installed app downloads all 7.7 MB" therefore describe a configuration that GitHub Pages never serves.
   - L19 mentions only the Node version mismatch.
   - Not checked: I did not build, so the size of the real difference is unknown.
   - Fix: add a limitation that the sizes exclude the Supabase client and chunk, or rebuild with the deploy environment variables. Do not use the totals for the performance stage until then.

4. **Requirement 5 items have no home in the plan, and stage 1 does not deliver them.**
   - Files: `goals/architecture-audit.md` (Briefs, Batches), `requirements.md:93-101`, `dependency-analysis.md:697-704`.
   - Evidence: a grep of the goal file for temporal, inversion, callback propagation, event-driven, implicit, cross-feature, transitive found 0 hits. Only "initialisation order" (S2-B) is named.
   - Items with no batch and no stage 1 data: cross-feature dependencies, dependency-inversion violations, temporal coupling, callback propagation, event-driven communication, implicit behavioural contracts, and a transitive-dependency dataset. The JSON holds only `depth` and one-off queries; `dependency-analysis.md:702` defers hotspot transitive impact without naming a batch.
   - Stage 1 also has no "feature" unit. The directory level is flat folders, and the `domain` heuristic is explicitly unused.
   - Impact: these can disappear silently before stage 3.
   - Fix: assign each to a batch in the goal (for example S2-H), or list them under "not built" in `limitations.md` with G ids.

5. **Unmet stage 1 items have no G ids, and G-650 is stale.**
   - Files: `limitations.md` (L1, L16, L18, L23, L24, L31 and others cite no G id); `docs/adr/GAPS.md:2132-2139`.
   - Evidence: G-650 still reads "audit not run… Only the goal file, the gate checker and the requirements exist", although stage 1 is written.
   - The goal's C11 requires each unmet item to have a G id and a line in `limitations.md`. The Stop hook (CLAUDE.md "Settings and hooks") depends on those ids being cited.
   - Fix: run `pnpm gaps add` for full-history churn, the cohesion index, per-module bundle contribution and the drift fetch. Update or close G-650.

## Minor defects

1. **Duplication was scanned for `src/` only, although the tool takes any folder.**
   - `scripts/dups.py:3-4` and `:55` (`roots = argv or ["src"]`) accept `pnpm dups -- packages`.
   - `limitations.md` L22 and `complexity-metrics.md:388` say `packages/` has no duplication data; the cheapest proof was skipped.

2. **The 4 `unresolved` entries are never discussed in any document.**
   - They are `new URL('../src/', import.meta.url)` directory idioms in `tests/diagnostic-codes.test.ts:16`, `tests/network-boundary.test.ts:11`, `tests/snapshots.test.ts:12` and `tests/store-locations.test.ts:14`. They appear only inside the `GRAPH_METHOD` text.
   - These tests consume whole directories, which the graph cannot express (`fanInTests` undercounts).

3. **Latent silent fallback in the resolver.**
   - `graph.mjs:54-81`: any bare specifier that is not a known workspace package becomes an "external package". That includes a mistyped `@furniture-builder/x` or an alias such as `@/`. It is never an `unresolved` entry.
   - Today all 16 production externals are plausible; I checked them against `package.json`.

4. **The gate does not check documents against the data.**
   - `check.py:142-146`: link anchors are dropped (`split('#')[0]`). I validated all anchors in the six stage 1 documents myself and found none broken.
   - `check.py:241-272`: errors are capped with `[:20]`.
   - `check.py:137-155` scans stage-2 files too. On my first run `stage1` reported 34 errors, 32 of them stage-2 `flows/*.md` links to `../workflow-catalog.md`. That contradicts the goal ("the gate ignores later-stage partials", `goals/architecture-audit.md:78-79`). On a later run only the 2 review-file errors remained, because stage 2 wrote the file in between.

5. **Document tables and ad hoc measured claims cannot be regenerated.**
   - `methodology.md:207-212`: the scripts that printed the tables are "scratch files, not part of the package".
   - Not in any script: the 294-file static closure of `App.tsx`, "without the two type-only imports the components fall back to A, B and C", and the `grep` of `dist/`.
   - I reproduced the 294-file closure (and its externals dexie, react, react-dom, zustand) myself.

6. **The per-function data is thin.**
   - `metrics.json` keeps one longest function per file, function-level nesting for only 61 functions, and 40 hotspots (`limitations.md` L14, honestly labelled).
   - Later stages cannot rank oversized hooks or components (requirement 10) across all 9,945 functions.

7. **An interpretation sits under a "measured" heading.**
   - `complexity-metrics.md:356-360`, "Reading (measured…)": `packages/i18n/src/ru/core2.ts` "changes with every text change… its churn follows other files" is an inference. Only the 13 commits are measured.

8. **Other disclosed or latent items.**
   - The data was produced on Node v22.23.5 while the repository asks for Node >=24. This is disclosed in L19.
   - `git.mjs:24` silently skips non-blob entries (submodules). None exist: all 3,358 entries are blobs.
   - Drift was not re-checked with a fetch (L31, honestly stated). I confirmed only that the local `origin/main` ref equals the baseline.

## Unsupported claims

1. `methodology.md:176-177`, `limitations.md` L3 and `README.md:147-148`: "a different history depth will not pass `--verify`". Contradicted by `run.mjs:383-385`.
2. `README.md:133-134`: "The six stage 1 data files are derived from the audited commit through git". Not true of churn, `hotspots`, `tools`, `bundle`, `duplication`, or `analyzed`.
3. `metrics.json` `unavailable` and `complexity-metrics.md:509`: "history may not be fetched". No evidence of an attempt.
4. `methodology.md:207-209`: "no number was typed by hand". I could not confirm it, because the scripts were not kept. The numbers I sampled were correct.
5. `complexity-metrics.md:498-501`: "an installed app therefore downloads all 7,732,211 bytes". This holds for the audit build only (Major 3).

## Missing requirements

1. R5 sub-items not assigned or delivered: see Major 4.
2. R3: a human-readable per-file "direct imports and consumers" map exists only for the top-25 fan-in and fan-out files. The per-file detail is JSON only. It is plausible that stage 2 module documents cover the rest, so this is not yet a defect.
3. R11 cohesion indicators: honestly "not measured" (L16). No G id.
4. R11 test coverage %, render frequency, recalculation frequency, per-module bundle contribution: labelled "not measured" in `unavailable`. Nothing was fabricated.
5. Goal step "resolve the default branch and commit with `git fetch origin main`": not run (L31).
6. R14, R9, R13 and R15 to R20 are present in the goal's Ask ledger (A1 to A20). I found no section R1 to R20 dropped from the plan, but see Major 4 for sub-bullets.

## Required corrections

1. Rewrite the `--verify` description in `methodology.md`, `limitations.md` L3 and `README.md` to match `run.mjs`. Optionally add a verify mode for churn.
2. Record an `unshallow` attempt, or state the real blocker. Replace "may not be fetched".
3. Add a limitation that the bundle was built without the deploy environment variables (`deploy.yml:55-56`), or rebuild. Qualify the first-load and precache totals.
4. Assign the R5 sub-items to batches in the goal, or list them as unbuilt with G ids.
5. Add G ids for stage 1 unmet items and cite them in `limitations.md`. Update G-650.
6. Mention the 4 `unresolved` entries in `dependency-analysis.md` or `limitations.md`.
7. Run `pnpm dups -- packages supabase`, or record why not.
8. Relabel `complexity-metrics.md:356-360` as an inference.

## Evidence

Checks I performed, with results.

**Reproducibility and gates**
- `node tools/architecture-audit/run.mjs --verify` returned `verify: OK (6 files match commit ddd58af…)` in about 6 s.
- `python3 -I tools/architecture-audit/check.py stage1` on a first run returned 34 errors (32 stage-2 flow links plus the 2 missing review files). A later run returned 2 errors, both `review/` files, which is expected before this pass is saved. `check.py scope` returned OK.
- `git diff ddd58af -- check.py` shows only `status()` changed; the gates are unchanged. `requirements.md` is unmodified.

**Inventory**
- `git ls-tree -r --name-only -z <commit>` equals the inventory exactly (3,358 paths, set equality). All 3,358 are blobs.
- 381 deep files, and the 5 inventory-only production files are `index.html`, `src/styles.css` and 3 SQL migrations. Wrongly inventory-only: none. Non-ASCII or special-character paths: none.

**Parser and resolver**
- I parsed all 865 candidate script files with the script's `parse()`. `parseDiagnostics` was empty for all of them.
- The 4 `.d.ts` and `.d.mts` files account for 865 minus 861 nodes.
- External packages across all edges, checked against `package.json`: nothing unexpected. `virtual:pwa-register` is counted as an external package.

**Metrics**
- `wc -l` equals `metrics.loc` for `src/ui/Inspector.tsx` (2,354), `src/core/design.ts` (1,662), `src/store/designStore.ts` (1,377), `src/core/build.ts` (276), `src/main.tsx` (63), `src/online/origins.ts` (16) and `packages/i18n/src/index.ts` (214).
- Fan-in by independent import resolution: `design.ts` 75 and `designStore.ts` 83. Both match.
- Import edges read by hand and compared with the graph: `src/main.tsx` (dynamic `./ui/App`, side-effect CSS, `virtual:pwa-register`) and `src/online/origins.ts`. Both match. Mixed value and type specifiers were checked at `projectPlace.ts:18-19` and `projectDoc.ts:9,11`.
- Cyclomatic by hand: `onlineOrigins` = 3 (1 + `?:` + `&&`), cognitive 2, and file sum 5 with the module pseudo-function; `nameFill` = 8, cognitive 13, nesting 3. All match the data (`nameFill` 8, 13, 3). `t` = 4 matches the script's output.
- Churn recomputed independently with `git log --numstat`, boundary commits from `.git/shallow` dropped:

  | File | Commits | Added | Deleted |
  | --- | --- | --- | --- |
  | `src/ui/Project.tsx` | 13 | 360 | 252 |
  | `src/core/design.ts` | 6 | 103 | 20 |
  | `src/ui/CatalogPage.tsx` | 8 | 152 | 108 |
  | `src/core/variables.ts` | 5 | 55 | 778 |
  | `packages/i18n/src/ru/core2.ts` | 13 | 73 | 4 |

  All match; 254 of 381 files have nonzero churn, as the document says.

**Dependency graph**
- Cycle B, cycle A (partly) and the account-dialog cycle were read at the closing import lines. All matched, as did the `pathtrace` and i18n type-closure lines.
- Cycle component sizes: `cycles` 5, 3, 5, 2; `cyclesStaticOnly` 5, 3, 5; `cyclesWithTypes` 3, 16, 2, 2. All match the documents.
- Depth histogram buckets, the layer-pair edge sums, the 294-file static closure of `App.tsx` and the 2,222 distinct symbol pairs all match.

**Document numbers against the JSON**
- About 40 numbers checked across the five documents:
  - 3,358 / 381 / 2,977; 861 nodes (381 + 358 + 119 + 3); 5,497 edges.
  - 9,945 functions; 80, 18, 102 and 47 threshold counts; 59 module-max files; the nesting distribution.
  - Layer table sums (381 files, 108,734 LOC).
  - Inventory by kind and layer; symbol totals 2,381 and 1,835; 180 domains; 122 and 96 flat files; the median fan-in and fan-out.
  - 216 duplication blocks across 13 groups; the entry-chunk sums.
  - Counts of 349 test files, 101 find-it scripts, 105 tool folders, 38 skills and 41 agent files.
- No mismatch found.

**Citations**
- I extracted 270 distinct `path:line` citations from the six stage 1 documents. All point to a file in the commit and a line within it.
- I read about 45 of them against the commit; all were correct. The two with a closing-brace text are duplication-tool examples. All `.md#anchor` targets resolve.

**"Not measured" labelling**
- Coverage %, render and recalculation frequency, per-module bundle contribution, cohesion and the type-aware call graph are labelled and listed in `unavailable`. Nothing fabricated.

**Not checked**
- I did not run `pnpm build` or `pnpm dups`, and did not rerun `run.mjs --with-build` or `--with-history`. No fetch or `ls-remote` was run, so drift is unchecked.
- I did not read `docs/architecture.md` beyond cited lines, and did not check the ADR counts beyond `git ls-tree` file counts.
- I did not verify the `modules/` documents, the `flows/` documents, `editor-*.md`, `testing-audit.md` or `code-bloat-audit.md`; they are stage 2.
- I did not verify the claims about `eslint.config.js` lines 78-98, `tests/core-boundary.test.ts:433`, the 13 model-file rule, or the sample of O-observations beyond the lines cited above.
- I did not check `.github` workflow contents or the `tools/` and `scripts/` counts in `repository-inventory.md` §7 rows 8, 9 and 13 beyond the totals.
- I cannot confirm how the perspective was drawn; that is logged by the main session.
