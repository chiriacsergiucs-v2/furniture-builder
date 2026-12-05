# Findings register (batch S3-C)

Baseline: commit `ddd58af97be690e57ab149caecd7488cc2e07fe9`. Every `path:line` below is valid for that commit.
Machine-readable copy: [data/findings.json](data/findings.json). Requirement: section 15 of
[requirements.md](requirements.md).

This register holds {N} findings, `AUD-001` to `{LAST}`: {CRIT} critical, {HIGH} high, {MED} medium, {LOW} low. `AUD-022`
is retired and is not counted (see [Retired ids](#retired-ids)); `AUD-034` and `AUD-035` were added in review pass 3. One finding
is one root cause; symptoms of the same cause are merged. The identifiers are stable and belong to this audit only:
an `AUD` id is never a backlog (F, N, D) or gap (G) id.

Nothing was run in a browser and no production code was changed. Every statement about what happens at run time is
derived from reading the code and is labelled **theoretical**. Things that are only unmeasured (how often a component
renders, bytes per module) are limitations, not findings; they are listed under [Not findings](#not-findings).

## Method

**How a finding was admitted.** The earlier documents of this package
([architecture-current.md](architecture-current.md), the [modules](modules/core.md) documents,
[editor-architecture.md](editor-architecture.md), [editor-state-map.md](editor-state-map.md),
[workflow-catalog.md](workflow-catalog.md), [testing-audit.md](testing-audit.md),
[code-bloat-audit.md](code-bloat-audit.md), [dependency-analysis.md](dependency-analysis.md),
[complexity-metrics.md](complexity-metrics.md), [editor-splitability.md](editor-splitability.md),
[architecture-target.md](architecture-target.md), [architectural-decisions.md](architectural-decisions.md)) were
treated as claims. A claim became a finding only after its evidence lines were read at the baseline in this batch, or
counted with a command run in this batch. Where a number comes from stage 1 or stage 2 and was not recomputed, the
finding says so. A claim that could not be confirmed here was dropped to [Not findings](#not-findings).

**Severity** (one rule, applied to every finding):

| Level | Rule |
| ----- | ---- |
| critical | The code read shows a path that destroys or corrupts saved user data, or breaks a hard rule of CLAUDE.md with a user-visible effect, with no guard. None was found. |
| high | The code read shows a path on which the user's work itself can be lost or silently replaced; or the cause leaves a data-safety path or the shipped default UI without an automatic check, so that other corrections cannot be proved (see the tie-break below). |
| medium | The cause raises the cost or risk of change in a hotspot, or leaves a stated rule of the repository unenforced; or the code read shows a user-visible defect that loses no work (for example a lost last-open pointer while the rows stay intact and listed). |
| low | Contained: local duplication, stale documentation, confirmed unused code, or a contract with one producer and few consumers. |

**Tie-break for a missing check** (added in review pass 3, applied to AUD-020, AUD-021, AUD-031 and the retired
AUD-022). A missing automatic check is **high** only when both hold: (1) no test that CI runs exercises the behaviour
at all, which is more than "no test names the file"; and (2) at least one other correction in this register waits for
that check (`dependsOn`). It is **medium** when CI exercises the behaviour without pinning it by name, or exercises
part of it, or when no other correction waits for it. A gap that is a recorded user decision (ADR-015: no committed
browser suite) is not a finding. Result: AUD-020 stays high (no test was found for the failure paths of saving, and
AUD-001, AUD-002 and AUD-027 wait for its tests); AUD-021 is medium (part of each default is exercised in CI, and
nothing waits for it); AUD-031 is medium (upgrades are exercised per version, and nothing waits for it); AUD-022 is
retired.

**Confidence** (how the evidence was obtained):

| Level | Rule |
| ----- | ---- |
| high | Every evidence line was read in this batch, any count was made by a command run in this batch, and the stated consequence follows from the code alone. |
| medium | The evidence was read, but the consequence depends on run-time behaviour that nobody ran (theoretical), or part of the evidence is a stage 1 or stage 2 measurement or an absence found by search, not recomputed or proved here. |
| low | Part of the evidence could not be read and is inferred. No finding is at this level: such claims were dropped. |

**Scores.** Each finding has six scores from 0 to 10, in whole numbers. A score is the **benefit of making the
recommended correction** on that dimension: 0 means the correction changes nothing on it, 10 means the largest
improvement on that dimension that any single correction in this repository could bring. The dimensions and weights
are those of requirement 15: maintainability 25%, complexity reduction 20%, testability 20%, coupling reduction 15%,
bloat reduction 10%, performance 10%. `total` is the weighted sum, rounded to two decimals. **Every score is a
judgement of this batch (`scoreBasis: "judgement"`); none is a measurement.** Each finding gives one line of reasoning
for its scores. A performance score above 0 is always a ceiling on an unmeasured effect, because this audit timed
nothing; each such line says so, and names the mechanism the score rests on. A correction with no mechanism that
could change run time or load size scores 0 on performance (review pass 4 lowered AUD-002, AUD-003, AUD-005, AUD-010
and AUD-027 to 0 on this rule, and re-reasoned AUD-004, AUD-006, AUD-025 and AUD-033). The one timing that exists is
not this audit's: the repository records a measurement of a 60-piece project edit in `docs/backlog.md:489` (N435,
2026-11-27), quoted in AUD-004 and AUD-005 as recorded in the repository, not re-run.

**Effort and migration risk** are stated apart and are not part of the total. Effort counts the finding's own
correction: work that belongs to a finding it depends on is counted there. A question for the user that gates one
small change (AUD-001, AUD-014, AUD-017) is named in the recommendation and does not by itself make the effort L; the
user-decision clause of L is for a decision that selects which body of code stays (AUD-025).

| Effort | Meaning |
| ------ | ------- |
| S | One small pull request: a few files, or tests only. |
| M | One pull request that needs new characterization tests first, or touches one module widely. |
| L | Several pull requests in sequence, or a decision by the user before the first. |
| XL | A programme of many pull requests across layers. None is at this level. |

| Migration risk | Meaning |
| -------------- | ------- |
| low | Behaviour is unchanged or the change is local, and the type checker or an existing test proves it. |
| medium | Behaviour on a user path could change; characterization tests written first can prove it has not. |
| high | Behaviour could change in ways only goldens that do not exist yet, or the on-request browser scripts, could detect. |

**References.** `RC` ids are the candidates of [editor-splitability.md](editor-splitability.md) and
[data/refactoring-candidates.json](data/refactoring-candidates.json); `AD` ids are the decisions of
[architectural-decisions.md](architectural-decisions.md); `BLOAT` ids are rows of
[data/bloat-candidates.json](data/bloat-candidates.json). A recommendation that would change `src/core/types.ts`, the
design document, the Dexie schema or the network boundary says so; none of the recommended corrections does.
No recommendation states a hardware or physical fact.

