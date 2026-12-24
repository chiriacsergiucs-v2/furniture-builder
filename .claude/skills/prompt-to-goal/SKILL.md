---
name: prompt-to-goal
description: Turn any simple user prompt into a goal file that a goal runner can drive to verified completion, in any repository. Reads the project's current definitions first (instructions, skills, agents, checks, modes, ledgers), then compiles the prompt once, self-critiques it, grounds it in the code, chooses the project's own skills and agents, asks on the first run (research opt in/out, overrides, unknown facts), derives ordered checks with fix agents, self-validates, dry-runs on a random sample and writes the goal file, pushes it and opens a ready pull request, and delivers the goal as text. Use when the user says "prompt to goal", "make this a goal", "turn this prompt into a goal file" or gives a prompt and asks for goal-runner structure. Do not use when a goal file already exists (run it), or when the input is a question, a lookup, a typo or a one-file change (answer or do it directly).
---

# Prompt to goal — any prompt in, goal file out, in any repository

This skill carries no project knowledge. Everything about how a project builds, checks, reviews, records and lands
work is read from the project at the start of every run (step 2) and never reused from an earlier run or from
memory, because those definitions change. The project's own instructions win over this skill.

Two rules exist because of past lapses: the goal file is written to disk, committed and pushed when the run ends, without its own pull request (user 2026-12-24;
it goes out with the first item's pull request). The earlier rule was (user 2026-11-29: "Update the skill to actually write the prompt and open a pr set to ready
when done"; before that the goal was only text and nothing was saved); the goal runner is never run without the user's
word; and a function or file is cited only after it has been read. A run never edits this file.

## Input

A user prompt of any size or kind, from one line to a few paragraphs.

## Output

A goal file, written to the goal path (step 15) and also given as text in the reply. If the project's goal runner defines its own format, use that format;
otherwise this one:

```text
# Goal: <title>
## Context
  - Request (date, the user's words) and objective, in order
  - Project profile used (step 2): where each definition was read from, or "not found"
  - Build skill: <primary> (+ <supporting>) — rule <#>: <reason>; approved overrides
  - Research: opted in | opted out by the user <date>
  - Orchestration: who runs the loop; the Agents table replaces separate agent picking
  - Dependency order of the checks
  - New files the agents create, fixed names, machine-readable markers
  - Read first + starting points (file:line, each read; "not found in the repo")
  - Phases → the file each one produces (required sections, slices)
  - Hard rules (only those the work touches, with the project's ids for them)
  - Stop conditions
  - Mode (the project's modes, if any, and what they skip)
## Agents   table: Step | Agent | Why
## Checks   Cn: statement / - Command: (exit 0) | - Evidence: / - Fix agent:
## Limits   Max loops: N
## Report   path + final reply format
## How to run   (only when the project has no goal runner; see step 15)
```

## Steps

1. **Triage.** Exit without a goal when the input is a question, a lookup, a typo or a one-file change (answer or do
   it directly), or is already a goal file (run it). A request for several deliverables that the project ships
   separately gives one goal file per deliverable, ordered when dependent.
2. **Discover the project (every run, fresh).** Read, in this order, and write a short **project profile** with the
   source file of each entry or "not found":
   - **Instructions:** agent instruction files at the root and in the touched directories (`CLAUDE.md`, `AGENTS.md`,
     `.cursorrules`, `CONTRIBUTING.md`, `README.md`) and anything they tell you to read first.
   - **Skills and flows:** the skills directory (for example `.claude/skills/`) — name, trigger and steps of each;
     which one is the default build flow; whether a goal runner exists and its goal-file format.
   - **Agents:** the agents directory (for example `.claude/agents/`) — the names that exist and what each is for.
   - **Checks:** what "passing" means — the CI configuration, the package manifest or task runner (`package.json`,
     `Makefile`, `justfile`, `pyproject.toml`, `Cargo.toml`, …), and the commands the instructions require before
     work is called done. CI is the tie-breaker when sources disagree.
   - **Automation:** hooks and settings that block or rewrite actions (pre-commit, agent hooks, permission lists).
   - **Modes and toggles:** named ways of working, what each one skips or gates, and which are on now.
   - **Records:** where work is tracked (backlog, issues, changelog), whether design records exist (ADRs, RFCs) and
     when one is required, how ids are allocated, how unbuilt items are logged.
   - **Landing:** branch, commit, pull-request and merge rules; what needs the user's approval.
   - **Reply format:** the shape the project requires for a final reply.
   - **Hard rules:** constraints that are never relaxed.

   Anything not found is marked "not found" and falls back to the default named in the step that needs it. If no
   check command at all can be found, ask the user how the project is verified; never invent one.

3. **Input.** Take the user's prompt verbatim; keep their words for the Context "Request" line.
4. **Compile once.** Turn it into a full prompt: objective, context, invariants, procedure, verification, output,
   defaults, done-when. Use the user's prompt-compiling skill when one is installed (for example a self-critiquing
   prompt compiler), one round only.
5. **Self-critique** against this rubric: every ask is explicit; nothing is invented; no domain or physical fact is
   assumed; scope order is clear; the output is verifiable.
6. **Apply changes** from step 5.
7. **Ask ledger.** Number every distinct ask (A1…An), deliverables included. Each one must map to at least one check
   (step 14).
8. **Ground in the code.** Search for the prompt's domain terms; record starting points as file:line, or "not found
   in the repo". Read each cited function, type or file before citing it and state what it does in one line; a name
   match is not a citation. Mark each feature the prompt names `exists (file:line)` or `gap`. Find helpers to reuse
   (test harnesses, preview or server wrappers, report checkers, existing acceptance tests).
9. **Classify and choose the build skill** from the profile.
   a. Facts: a mode word in the prompt; whether the project's rules require a design record for this change, and
   whether a pending one already covers it; scope.
   b. Primary skill: the first rule that matches, mapped to the project's skill for that kind of work. No matching
   skill → the project's default flow; no flow at all → implement → check → review.

   | #   | When                                          | Kind of skill               |
   | --- | --------------------------------------------- | --------------------------- |
   | 1   | debt or follow-ups the project has logged     | catch-up / follow-up        |
   | 2   | read-only ask (review, audit, compare)        | review / audit (read-only)  |
   | 3   | repository-wide scan and fix                  | health / scan-and-fix       |
   | 4   | known bug or failing check                    | debug / root cause          |
   | 5   | a pending design record covers the work       | implement the design record |
   | 6   | redesign of a whole screen, flow or subsystem | rework / redesign           |
   | 7   | build from a design reference or screenshot   | implement design            |
   | 8   | anything else                                 | the default build flow      |

   c. Supporting skills, when their trigger is in scope and the project has them, in dependency order: write the
   design record → change stored data or its schema → change the domain model → add tests → mark the design record
   done.
   d. Record: `Build skill: <primary> (+ <supporting>) — rule <#>: <reason>`.
   e. Mode: the user's mode word wins, else the project's default. A mode with an approval gate adds an evidence
   check for that approval before landing. A mode that allows no questions makes step 11 take the recommended
   options and list them as decisions; an unknown fact is then a stop. For each step a mode or toggle skips that the
   prompt needs, mark it required in the goal or log it as debt in the project's format.

10. **Orchestration and overrides.**
    - The project's goal runner runs the goal. No goal runner → the goal carries its own `## How to run` (step 15).
    - The Agents table replaces separate agent picking; obvious choices are made and listed as decisions instead of
      asked, where the project's rules allow it.
    - Read the instructions of every chosen skill. Compare the prompt with each of their steps (counts, sizes, flags,
      order, outputs). A conflict becomes an override question (step 11); a step with no conflict runs as written.
    - Agents by kind, using only names found in step 2: build or rework → an implementer, a test writer, a reviewer;
      debug → an investigator, a fixer, a test writer; scan-and-fix → the project's finder and fixer; read-only →
      the matching reviewer. No agents directory → `general-purpose` and `main session`.
11. **Ask (first run).** One batch with the interactive question tool when there is one, else plain text;
    recommended option first:
    - **Research: opt in / opt out** — always the first question on the first run for a prompt. Recommend "in" when
      the prompt asks to research or compare, or the primary skill has a research step; otherwise "out". A rerun on
      the same prompt reuses the answer.
    - Skill-step overrides; unknown domain or physical facts; mode conflicts; where a new user-facing control or
      entry point lives when the prompt does not say and nothing in the project decides it; how the project is
      verified, when step 2 found no check.

    More questions than one batch allows → a second batch. Record answers as "approved by the user <date>"; opting
    out of a skill's research step is the user's word for that skip.

12. **Phases.** Follow the primary skill's own stages (for example debug: reproduce → cause → fix → regression test;
    rework: findings → concept → slices; build: build → check → bookkeeping), with each supporting skill at its
    place. Research in → a research phase first, producing a report in the project's research location (else
    `docs/research/<date>-<topic>.md`) with Inventory, Research (one `###` per source, a URL each, `unverified` where
    unconfirmed), Comparison, Recommendation. Research out → no research phase; the inventory from step 8 still goes
    in Context. Each phase names the file it produces and its required sections or slice.
13. **Rules and agents.**
    - Copy only the project's hard rules the work touches, with their ids.
    - Stop conditions: an unknown domain or physical fact; deleting or rewriting user data; anything the project
      forbids without approval (network, secrets, publishing, landing); a check failing for a cause outside the work.
    - Agents table: step → agent → why. Reviewers never write the code they review. Read-only primary skill: the fix
      agent of every check is the same reviewer, re-run on new evidence; nothing is written.
14. **Derive checks**, one or more per ask and per produced file:
    - Prefer `- Command:` (exit 0 = pass). Make outputs checkable: fixed file names, required headings, printed
      markers (for example the screen size an acceptance test ran at), minimum counts (sources, file:line citations).
    - `- Evidence:` only when no command can prove it (review, pull request, bookkeeping, approval).
    - A user-facing ask needs a command check (an acceptance test that finds the feature the way a user would);
      evidence alone is not enough. If a mode skips it, step 16 lists the ask as a coverage hole with its debt entry.
    - Every check has a `- Fix agent:` that exists.
    - Each supporting skill adds its own check: design record exists with a fixed name and its required fields;
      stored data → an old-reader or migration test; domain model → model tests (and property or fuzz tests where the
      project has them); debug → a regression test that failed before and passes after; rework or design → an
      acceptance test per slice or screen; design record done → its done status; scan-and-fix → the scan re-run shows
      the approved items fixed.
    - Research in → a research check (sections, ≥ N sources with URLs, verdicts). Research out → none, and Context
      says "Research: opted out by the user <date>".
    - Standard block = every check command from the profile, in the project's order, plus any id, ledger or docs check
      its CI runs. A command is copied exactly as the project defines it, never rewritten from habit.
    - Order: produced files → model and tests → slices → standard block → review by a non-writer → bookkeeping in
      the project's records → ship → pull request.
15. **Limits, report, how to run.**
    - `Max loops: 5` unless the project sets another.
    - Report path from the goal runner, else `goals/reports/<name>-<YYYY-MM-DD>.md`; goal path from the goal runner,
      else `goals/<name>.md`.
    - Final reply in the project's reply format, else: outcome first, then decisions, then what was not built with
      its record id, and `PARTIAL: X of Y checks pass, blocked by Z` when any check fails.
    - No goal runner in the project → add `## How to run` to the goal: run every `- Command:` in order; for each
      failure brief its fix agent with the check, its output, the files and the hard rules; read the diff and re-run
      the check yourself (an agent's summary is not a pass); loop up to the limit; write the report; land nothing
      without the user's word.
16. **Self-validate completeness.**
    - Every profile entry the goal relies on names its source file; nothing in the goal comes from memory of another
      project or an earlier run.
    - Every A-id maps to a check id; list any that do not, and every ask covered only by `- Evidence:` with the reason
      no command can prove it.
    - Every glob matches a fixed name; `- Command:` / `- Evidence:` / `- Fix agent:` each on its own line.
    - Every skill and agent named exists in the project; every hard rule touched has a check or review evidence.
    - Every chosen skill's required check (step 14) is present.
    - The research choice is recorded in Context and matches the checks.
    - Mode skips are required by the goal or logged as debt.
    - Classify gaps as "breaks the checks" or "coverage hole"; fix them with the user's OK.
17. **Dry run.** Run steps 1–16 on one random sample prompt of a different kind from the input (bug fix, small
    user-facing feature, model change, repository-wide scan, read-only review, whole-flow redesign), grounded with
    real searches in this project. Record the skill the rules picked and whether a person would pick the same, and
    every place a step was vague, missing or wrong (a wrong citation, a check that cannot fail, an entry a project
    check rejects, a question no rule answered). Adjust the real goal automatically with every finding
    that applies to it (a citation, a check, a marker, a stop condition, a question), without asking. The findings
    change only the goal: this file is never edited by a run. Report "Dry run: <kind> → <skill>; N findings; M applied
    to the goal", naming each change.
18. **Deliver.** Write the goal file to its path and run the project's formatter on it. Commit it alone on the
    session branch (the project's attribution and commit rules apply). Open no pull request for the goal file alone:
    it goes out with the first item's pull request. If the user runs the goal in this session, do not push before that
    item is done; otherwise push the branch so the file is not lost. Do not run the goal runner, merge, or enable
    auto-merge without the user's word. Reply with the goal as text and the file path. If a push is refused, say so and
    stop; never work around it.

## Done when

- [ ] Triage ran; a non-task input exited without a goal.
- [ ] The project profile was read in this run and each entry names its source or "not found".
- [ ] The research choice was asked on the first run (or taken as recommended in a no-questions mode) and is recorded.
- [ ] Every ask in the ledger maps to at least one check id.
- [ ] Every skill, agent and check command in the goal exists in the project as written.
- [ ] Every check has its statement, `- Command:` or `- Evidence:`, and `- Fix agent:` on separate lines.
- [ ] Skill-step overrides and unknown facts were asked, not assumed.
- [ ] The dry run ran and every finding that applies is in the goal and named in the reply.
- [ ] The goal file is on disk and committed (pushed unless the goal is run now), with no pull request of its own; the goal runner was not run without the user's word, and this file was not edited by the run.
