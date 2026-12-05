# Generator for batch S3-D: data/migration-plan.json and migration-roadmap.md.
import json, re, subprocess, sys, copy
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import units as UM

REPO = str(Path(__file__).resolve().parents[3])
PKG = REPO + "/docs/research/2026-12-04-architecture-audit"
BASE = "ddd58af97be690e57ab149caecd7488cc2e07fe9"
PHASES = ["baseline-protection", "safe-cleanup", "dependency-untangling", "state-ownership", "domain-extraction",
          "editor-decomposition", "performance", "legacy-removal", "architecture-enforcement"]
PHASE_TITLE = {
    "baseline-protection": "Baseline protection and characterization tests",
    "safe-cleanup": "Safe cleanup",
    "dependency-untangling": "Dependency untangling",
    "state-ownership": "State ownership",
    "domain-extraction": "Domain extraction",
    "editor-decomposition": "Editor decomposition",
    "performance": "Performance",
    "legacy-removal": "Legacy removal",
    "architecture-enforcement": "Architecture enforcement",
}
PHASE_NOTE = {
    "baseline-protection": "Tests and records only. Nothing under `src/` changes in this phase. The five test "
        "units touch no common file and can all be open at once.",
    "safe-cleanup": "MU-08 is three corrections the type checker or one new table test proves. MU-09 adds "
        "behaviour (an error message where there is none); AD-11 places it before the editor file moves. No "
        "structure moves in this phase.",
    "dependency-untangling": "Import edges and implicit contracts. MU-10 is the only unit that edits the guard's "
        "allowed-cycle list.",
    "state-ownership": "The critical path of the plan: who owns saving, the store's write contract and the "
        "selection context. MU-13 is the gate for everything else here; the two behaviour changes of AD-07 step 3 "
        "(MU-07, MU-17) come after it and only on the user's decision.",
    "domain-extraction": "Both units are 'on trigger' in AD-18: they are sized and ordered here so that they are "
        "ready when a feature next needs the code, not scheduled.",
    "editor-decomposition": "File moves along existing seams, tests first. MU-22 and MU-23 are the two units "
        "whose execution comes after a legacy-removal unit, because the removal deletes part of what the split "
        "would move (ordering constraint 2 of editor-splitability.md). The phase list is the order of "
        "requirement 16; the execution order is `dependsOn`.",
    "performance": "Begins with a measurement unit. Nothing was measured at run time in this audit (limitations.md "
        "L24, gap G-656), so no optimisation is planned before MU-24 and every gain in MU-25 is theoretical until "
        "then.",
    "legacy-removal": "Only what the bloat audit can make removable. `removable` is 'yes' for none of the 43 "
        "candidates on current evidence (code-bloat-audit.md, Summary), so each unit names the proof step it "
        "needs first.",
    "architecture-enforcement": "Guards and the written architecture. MU-30 can land at any time, first "
        "included; MU-32 closes the roadmap.",
}
EDITS_PROPOSED = {  # files a unit edits that an earlier unit of this plan creates
    "MU-13": ["tests/autosave-characterization.test.tsx", "tests/store-surface.test.ts"],
    "MU-07": ["src/store/autosave.ts", "tests/autosave-characterization.test.tsx"],
    "MU-17": ["src/store/autosave.ts", "tests/autosave-characterization.test.tsx"],
    "MU-14": ["tests/store-surface.test.ts"],
    "MU-15": ["tests/store-surface.test.ts"],
    "MU-28": ["tests/editor-sheet-triggers.test.tsx"],
    "MU-25": ["tests/model-build-count.test.ts", "tests/nesting-run-count.test.tsx"],
}
SHORT = {  # one-line statement of what each decision is
    "D0": "Which units to build at all, and when (every unit is a proposal: ADR-016).",
    "D1": "After a failed start-up reopen: change the behaviour or leave it; if changed, what the app says.",
    "D2": "Whether pending saves are flushed when the page is hidden.",
    "D3": "Which New-piece wizard stays: the step-by-step wizard or the one form.",
    "D4": "Which catalog layout stays: the finder or the grouped page.",
    "D5": "Which phone editor presentation stays: the canvas editor or the Compose sheet.",
    "D6": "Whether CI's test skip rule changes (it is a user rule).",
    "D7": "Whether CLAUDE.md's layout lines and viewer exception list are edited.",
    "D8": "Which of the four tables outside the backup belong in it, and whether the backup format counts as a "
          "document shape (an ADR under ADR-011 if it does).",
    "D9": "A browser run on request (`pnpm regress`, the viewer profile, a phone-width check); toggle "
          "`browser-on-demand`.",
    "D10": "Build the 'on trigger' core units now, or wait for the feature that next changes that code.",
    "D11": "After reading the measurement record: which optimisations, if any, are worth building.",
}

units = copy.deepcopy(UM.U)
by_old = {u["id"]: u for u in units}
by_old["MU-22"]["findings"] = [f for f in by_old["MU-22"]["findings"] if f != "AUD-011"]
by_old["MU-28"]["findings"] = [f for f in by_old["MU-28"]["findings"] if f != "AUD-011"]
by_old["MU-17"]["files"] = []
by_old["MU-12"]["decisions"] = ["AD-05"]
for k, v in EDITS_PROPOSED.items():
    by_old[k]["editsProposed"] = v
for u in units:
    u.setdefault("editsProposed", [])

# ---- renumber in phase order
units.sort(key=lambda u: (PHASES.index(u["phase"]), UM.U.index(next(x for x in UM.U if x["id"] == u["id"]))))
MAP = {u["id"]: "MU-%02d" % (i + 1) for i, u in enumerate(units)}


def rn(x):
    if isinstance(x, str):
        return re.sub(r"MU-\d\d", lambda m: MAP[m.group(0)], x)
    if isinstance(x, list):
        return [rn(i) for i in x]
    if isinstance(x, dict):
        return {k: rn(v) for k, v in x.items()}
    return x


units = [rn(u) for u in units]
U = {u["id"]: u for u in units}
ids = [u["id"] for u in units]

# ---- validation against the package
findings = json.load(open(PKG + "/data/findings.json"))
FID = {f["id"]: f for f in findings}
cands = json.load(open(PKG + "/data/refactoring-candidates.json"))
CID = {c["id"]: c for c in cands}
tree = set(subprocess.run(["git", "ls-tree", "-r", "--name-only", BASE], cwd=REPO, capture_output=True,
                          text=True).stdout.splitlines())
problems = []
for u in units:
    for d in u["dependsOn"]:
        if d not in U:
            problems.append(f"{u['id']} depends on unknown {d}")
    for f in u["findings"]:
        if f not in FID:
            problems.append(f"{u['id']} unknown finding {f}")
    for c in u["candidates"]:
        if c not in CID:
            problems.append(f"{u['id']} unknown candidate {c}")
        elif CID[c]["verdict"] == "do-nothing" and c not in ("RC-04", "RC-12", "RC-14", "RC-28"):
            problems.append(f"{u['id']} names do-nothing {c}")
    for p in u["files"]:
        if p not in tree:
            problems.append(f"{u['id']} file not at baseline: {p}")
    for p in u["newFiles"]:
        if p in tree:
            problems.append(f"{u['id']} proposed file exists at baseline: {p}")
    for d in u["userDecisions"]:
        if d not in SHORT:
            problems.append(f"{u['id']} unknown decision {d}")

# ---- order, levels, cycle check
level, left = {}, set(ids)
while left:
    ready = [i for i in ids if i in left and all(d in level for d in U[i]["dependsOn"])]
    if not ready:
        problems.append("dependency cycle among " + ", ".join(sorted(left)))
        break
    for i in ready:
        level[i] = 1 + max([level[d] for d in U[i]["dependsOn"]], default=0)
        left.discard(i)


def touched(u):
    return set(u["files"]) | set(u["newFiles"]) | set(u["editsProposed"])


for u in units:
    u["gated"] = u["preconditions"].startswith("user decision:")
after = {i: 0 for i in ids}  # how many units come after each one (direct and indirect)
for i in ids:
    seen, todo = set(), list(U[i]["dependsOn"])
    while todo:
        d = todo.pop()
        if d not in seen:
            seen.add(d)
            todo += U[d]["dependsOn"]
    for d in seen:
        after[d] += 1
group, members = {}, {}
for u in units:
    if not u["gated"] and any(U[d]["gated"] for d in u["dependsOn"]):
        problems.append(f"{u['id']} is not gated but depends on a gated unit")
for i in sorted(ids, key=lambda i: (U[i]["gated"], -after[i], level[i], i)):
    g = max([group[d] for d in U[i]["dependsOn"]], default=0) + 1
    while any(touched(U[i]) & touched(U[j]) for j in members.get(g, [])):
        g += 1
    group[i] = g
    members.setdefault(g, []).append(i)
for u in units:
    u["parallelGroup"] = "P%d" % group[u["id"]]

# longest chain
memo = {}


def chain(i):
    if i not in memo:
        best = max((chain(d) for d in U[i]["dependsOn"]), key=len, default=[])
        memo[i] = best + [i]
    return memo[i]


longest = max((chain(i) for i in ids), key=len)
longest_free = max((chain(i) for i in ids if not any(U[j]["gated"] for j in chain(i))), key=len)

# ---- JSON
KEYS = ["id", "title", "phase", "size", "parallelGroup", "gated", "scope", "files", "newFiles", "editsProposed",
        "preconditions", "userDecisions", "dependsOn", "changes", "nonGoals", "acceptance", "tests", "improvement",
        "rollback", "findings", "candidates", "decisions", "adr"]
out = [{k: u[k] for k in KEYS} for u in units]
open(PKG + "/data/migration-plan.json", "w").write(json.dumps(out, indent=2, ensure_ascii=False) + "\n")

# ---- Markdown
L = []
w = L.append


def lst(xs):
    return ", ".join(xs) if xs else "none"


def bullets(xs):
    for x in xs:
        w(f"  - {x}")


NP = len(units)
phase_units = {p: [u for u in units if u["phase"] == p] for p in PHASES}
gated = [u["id"] for u in units if u["gated"]]

w("# Migration roadmap (batch S3-D)")
w("")
w(f"Baseline: commit `{BASE}`. Every `path:line` below is valid for that commit, except citations of the audit's "
  "own scripts under `tools/architecture-audit/`, which are read from the working tree.")
w("")
w(rn(f"""This is a **proposal**. Nothing in it is decided or scheduled: the repository builds a refactor only when the user
asks (ADR-016), so each of the {NP} units below is something the user may pick, in whole, and each lands the way
CLAUDE.md says work lands (one row in `docs/backlog.md`; an ADR only for a change to the model, the design document,
the Dexie schema or the network boundary; the checks of _Verify before done_). No unit in this plan needs an ADR as
written; each unit's non-goals name the neighbouring change that would.

The machine-readable plan is [data/migration-plan.json](data/migration-plan.json): one object per unit with the
contract fields of `tools/architecture-audit/CONTRACTS.md` (`id`, `phase`, `scope`, `files`, `preconditions`,
`dependsOn`, `changes`, `nonGoals`, `acceptance`, `tests`, `improvement`, `rollback`, `findings`) and these extra
fields: `title`, `size`, `parallelGroup`, `gated`, `newFiles`, `editsProposed`, `userDecisions`, `candidates`,
`decisions`, `adr`.

Ids: `MU-NN` are units of this roadmap; `AUD-NNN` are findings of [findings-register.md](findings-register.md);
`RC-NN` are candidates of [editor-splitability.md](editor-splitability.md); `AD-NN` are decisions of
[architectural-decisions.md](architectural-decisions.md); `BLOAT-NNN` are rows of
[code-bloat-audit.md](code-bloat-audit.md); `D1` to `D11` are the user decisions listed in this document. None of
them is a backlog id, a gap id or an ADR number of the repository.

## How to read a unit

- **Affected files** (`files`): paths that exist at the baseline and that the unit edits. Files the unit would
  create are listed apart (`newFiles`) and written "(proposed)" in the changes; their names are placeholders.
  `editsProposed` names files that an earlier unit of this plan creates and this unit edits. Every unit also adds
  one row to `docs/backlog.md`; that file is left out of the lists and of the overlap check.
- **Size** S, M or L is a judgement, with the meaning the findings register gives effort: S a few files or tests
  only; M one pull request that needs characterization tests first or touches one module widely; L a large test
  port or a pull request that touches many files.
- **Gated** means the unit's preconditions open with `user decision:`. A gated unit is never on the critical path.
- **Expected improvement** names a number and how to count it. "Redistributes" means the unit moves complexity
  without removing any, as batch S3-A's verdict says. No unit promises a run-time gain: such statements are
  "theoretical" unless the measurement unit MU-24 comes first.
- **Statements about what a change will do are theoretical.** This batch ran no test, build or browser script. The
  baseline numbers quoted are measured (stage 1 data) or counted with `git grep` on the baseline in this batch, and
  say which.

### How improvement is measured

`node tools/architecture-audit/run.mjs` computes fan-in, fan-out, cycles, sizes and complexity, but it reads the
commit to analyse from `data/baseline.json` (tools/architecture-audit/run.mjs:69) and writes into this package. To
measure a unit's effect, run it in a throw-away worktree whose `data/baseline.json` names the unit's merge commit and
compare the regenerated `data/metrics.json` and `data/dependency-graph.json` with the committed ones; the committed
package is not re-baselined (the goal file allows that only on the user's word). Whether the script runs cleanly
against a later commit was not tried in this batch. Counts given as `git grep` commands need no tool."""))
w("")
w("## Summary")
w("")
w("| Unit | Phase | Title | Findings | RC | AD | Depends on | Size | Group | Gate |")
w("| ---- | ----- | ----- | -------- | -- | -- | ---------- | ---- | ----- | ---- |")
for u in units:
    gate = ", ".join(u["userDecisions"]) if u["gated"] else ("no" + (" (part: " + ", ".join(u["userDecisions"]) + ")" if u["userDecisions"] else ""))
    w(f"| {u['id']} | {u['phase']} | {u['title']} | {lst(u['findings'])} | {lst(u['candidates'])} | "
      f"{lst(u['decisions'])} | {lst(u['dependsOn'])} | {u['size']} | {u['parallelGroup']} | {gate} |")
w("")
w("Units per phase: " + "; ".join(f"{p} {len(phase_units[p])}" for p in PHASES) + f". Total {NP}; gated on a user "
  f"decision: {len(gated)} ({lst(gated)}).")
w("")
w(rn("""## Sequencing rules applied

1. **Severity first, then dependency, then the weighted total.** The register says the total ranks benefit, not
   urgency. After review pass 3 two findings are high: AUD-020 (served by MU-01 and MU-04) and AUD-002 (MU-01, then
   MU-13). They decide the start of the plan. AUD-001 and AUD-021 were high when this roadmap was first written and
   are medium now, so MU-05 is no longer one of the first three pull requests.
2. **AUD-001 is not a first unit.** Its correction is step 3 of AD-07: a behaviour change of the data-safety path,
   on the user's decision, after the characterization cases (step 1) and after the identical move (step 2). MU-07
   is therefore gated on D1 and depends on MU-13. What comes first for AUD-001 is the test that pins today's
   behaviour (MU-01).
3. **Tests before moves, without exception** (ordering constraint 1 of editor-splitability.md). Every unit that
   moves code names the characterization test that merged before it, and no golden is regenerated in the pull
   request that moves the code it pins.
4. **Units gated on a user decision stay off the critical path.** They are sized and ordered so they are ready; the
   plan does not wait for them.
5. **No optimisation before a measurement.** MU-24 measures; MU-25 builds only what MU-24's record supports.
6. **Legacy removal needs proof first.** No bloat candidate is `removable: yes`; each removal unit starts with the
   proof step its row asks for.
7. **Do nothing stays do nothing.** Where S3-A or S3-B chose it (RC-04, RC-05, RC-12, RC-14, RC-19, RC-20, RC-21,
   RC-24, RC-25, RC-26, RC-28, RC-29; AD-02, AD-04, AD-09, AD-14, AD-15 and the 'A' parts of AD-18), there is no
   unit that changes the code; at most a test or a text.
8. **Grouped deliveries.** Units are grouped by area so that fewer, larger pull requests land; inside a unit the
   steps are separate commits where a step should be revertible alone.
9. **No big-bang step.** The largest units are test ports (MU-04, MU-05, MU-28); no unit rewrites a module."""))
w("")

n = 0
for p in PHASES:
    n += 1
    w(f"## Phase {n}: {PHASE_TITLE[p]}")
    w("")
    w(rn(PHASE_NOTE[p]))
    w("")
    for u in phase_units[p]:
        w(f"### {u['id']}: {u['title']}")
        w("")
        w(f"Phase `{u['phase']}` · size {u['size']} · parallel group {u['parallelGroup']} · "
          f"{'gated: ' + ', '.join(u['userDecisions']) if u['gated'] else 'not gated'} · findings "
          f"{lst(u['findings'])} · candidates {lst(u['candidates'])} · decisions {lst(u['decisions'])}")
        w("")
        w(f"- **Scope.** {u['scope']}")
        w("- **Affected files.** " + (", ".join(f"`{f}`" for f in u["files"]) if u["files"] else
                                      "No existing file is edited."))
        if u["newFiles"]:
            w("  - Proposed new files: " + ", ".join(f"`{f}`" for f in u["newFiles"]) + ".")
        if u["editsProposed"]:
            w("  - Edits files created earlier in this plan: " + ", ".join(f"`{f}`" for f in u["editsProposed"]) + ".")
        w(f"- **Preconditions.** {u['preconditions']}")
        w(f"- **Dependencies.** {lst(u['dependsOn'])}.")
        w("- **Proposed changes.**")
        bullets(u["changes"])
        w("- **Explicit non-goals.**")
        bullets(u["nonGoals"])
        w("- **Acceptance criteria.**")
        bullets(u["acceptance"])
        w("- **Required tests.**")
        bullets(u["tests"])
        w(f"- **Expected architectural improvement.** {u['improvement']}")
        w(f"- **Rollback.** {u['rollback']}")
        w(f"- **ADR.** {u['adr']}.")
        w("")

# ---- dependencies
w("## Dependencies")
w("")
w(rn("""In words (the `dependsOn` arrays of the JSON are the same statements):

- **The store and saving track is the critical path.** MU-01 (tests) comes before MU-13 (the identical move of
  autosave). MU-13 comes before MU-14 (write contract) and MU-15 (selection context), because it replaces a direct
  store write with an action and both change the surface that MU-01 pins. MU-14 and MU-15 share store files, so one
  follows the other, in either order. MU-16 (action families) needs both, so the surface is still while code moves.
  The two behaviour changes of saving, MU-07 and MU-17, hang off MU-13 and wait for the user.
- **The core track is independent of the store track.** MU-02 (goldens) comes before MU-18 and MU-19. MU-10 needs
  nothing before it; inside it RC-23 must precede RC-22 (under the guard's rule RC-22 alone leaves groups of 12 and
  3), and the id leaf (AUD-035) is an unrelated third commit. MU-18 and MU-10 both edit `src/core/design.ts`, so they are not
  open at the same time.
- **The editor track starts with MU-04 and MU-09.** AD-11 places the error boundary (MU-09) before the editor file
  moves. MU-20 and MU-21 need only those two and are independent of each other and of
  the store track. MU-22 and MU-23 come after the user's decision on their flag and after the removal unit for that
  flag (MU-28, MU-27).
- **The removal track starts with MU-05,** which makes the find-it helper test the default UI and turns each old
  side into an explicit opt-in. MU-26, MU-27 and MU-28 each need MU-05 and their decision; MU-28 also needs the
  browser record MU-06. All three edit `tests/find-it/setup.tsx`, so they land one after another; the audit
  recommends the order wizard, catalog, phone editor (smallest first, AUD-025).
- **Independent of everything before them:** MU-03, MU-06, MU-08, MU-09, MU-11, MU-12, MU-24, MU-30, MU-31. MU-29 needs MU-08
  (which gives `hasErrors` its production callers). MU-25 needs MU-24 and MU-01.
- **MU-32 closes the roadmap:** it describes what MU-10, MU-13, MU-14, MU-15 and MU-30 changed.

The diagram [diagrams/target/migration-dependencies.mmd](diagrams/target/migration-dependencies.mmd) was drawn by
batch S3-B from AD and RC ids. This roadmap follows it; the differences are:

| Diagram | This roadmap | Why |
| ------- | ------------ | --- |
| `TESTS`, `SURF` and `GOLDV` are three nodes | MU-01 holds the save cases and the surface list; MU-02 the goldens; MU-04 the editor tests | grouped by area so that three sessions can write them at once |
| `RC10 --> AD07B` (one node for both behaviour changes) | MU-13, then MU-07 (failed reopen, D1) and MU-17 (`pagehide`, D2) as two units | two separate decisions; the order is the diagram's |
| `USERFLAGS --> RC03` and `USERFLAGS --> RC07` directly; a removal node only for the wizard (`RC27`) | the removal units MU-28 and MU-27 sit between the decision and MU-22, MU-23 | ordering constraint 2: the removal deletes part of what the split would move; AUD-025 names all three flags |
| `RC27 --> AD05` | the wizard half of AD-05 is inside MU-26; the catalog safety flag half is in MU-12, not gated | the two halves touch different files and only the wizard half waits for D3 |
| `INDEP` holds the AD-13 refusal value | AD-13 is inside MU-14, after MU-13 | file grouping, not a logical dependency: it edits the same store file and the same notice writes |
| `INDEP` holds RC-15 step 1; `RC23 --> RC22` | all three are commits of MU-10, in the order RC-23, RC-22, id leaf | one pull request for the import-only core steps; the id leaf stays independent as a commit and is not counted as a cycle change |
| `GOLDV --> RC15B --> RC16` | one unit, MU-18, with RC-15 step 2 as its first commit | same order, one delivery |
| `INDEP -.-> RC10` (RC-09 first is convenient) | no dependency between MU-11 and MU-13 | they share no file; either order |
| not drawn | MU-03, MU-05, MU-06, MU-09, MU-12 (panel id), MU-24, MU-25, MU-27, MU-28, MU-29, MU-31 | the diagram draws AD and RC ids; these units come from findings with no candidate or decision, or from the bloat audit |

### Critical path
"""))
w(f"Longest chain of units with no user decision on it: {' → '.join(longest_free)} "
  f"({len(longest_free)} pull requests in sequence). " + rn("MU-14 and MU-15 share store files, so in practice the "
  "chain is one longer: MU-01, MU-13, MU-14 and MU-15 (in either order), then MU-16. MU-32 can follow the later of "
  "MU-14 and MU-15."))
w("")
if longest == longest_free:
    w("No chain that includes a gated unit is longer, so no user decision lengthens the plan; a decision only "
      "decides whether its own branch is built.")
else:
    w(f"Longest chain when gated units are counted: {' → '.join(longest)}. It is longer only because of a user "
      "decision, which is why it is not the critical path.")
w("")

# ---- parallel pickup
w("## Parallel pickup")
w("")
w(rn("""Two units can be open at the same time when neither depends on the other and they touch no common file. The groups
below were computed, not judged: each unit gets the first group after all of its dependencies in which no other
member shares a path in `files`, `newFiles` or `editsProposed`. Units are placed in this order: ungated before
gated (so a decision that never comes blocks nothing), then the unit that most other units wait for (which
also places every unit after its dependencies), then fewest dependencies first. Run from this directory:

```sh
python3 -I - <<'EOF'
import json
U = {u["id"]: u for u in json.load(open("data/migration-plan.json"))}
T = {i: set(u["files"]) | set(u["newFiles"]) | set(u["editsProposed"]) for i, u in U.items()}
level, group, members = {}, {}, {}
while len(level) < len(U):
    ready = [i for i in U if i not in level and all(d in level for d in U[i]["dependsOn"])]
    assert ready, "dependency cycle"
    for i in ready:
        level[i] = 1 + max([level[d] for d in U[i]["dependsOn"]], default=0)
after = {i: 0 for i in U}
for i in U:
    seen, todo = set(), list(U[i]["dependsOn"])
    while todo:
        d = todo.pop()
        if d not in seen:
            seen.add(d)
            todo += U[d]["dependsOn"]
    for d in seen:
        after[d] += 1
for i in sorted(U, key=lambda i: (U[i]["gated"], -after[i], level[i], i)):
    g = max([group[d] for d in U[i]["dependsOn"]], default=0) + 1
    while any(T[i] & T[j] for j in members.get(g, [])):
        g += 1
    group[i] = g
    members.setdefault(g, []).append(i)
    assert U[i]["parallelGroup"] == "P%d" % g, i
for g in sorted(members):
    print("P%d:" % g, " ".join(m + ("*" if U[m]["gated"] else "") for m in sorted(members[g])))
EOF
```

It prints (a star marks a unit gated on a user decision):
"""))
w("```text")
for g in sorted(members):
    w("P%d: " % g + " ".join(m + ("*" if U[m]["gated"] else "") for m in sorted(members[g])))
w("```")
w("")
w("| Group | Units that can be open together | Notes |")
w("| ----- | ------------------------------- | ----- |")
NOTES = {}
for g in sorted(members):
    free = [m for m in members[g] if not U[m]["gated"]]
    gat = [m for m in members[g] if U[m]["gated"]]
    note = []
    if free:
        note.append("no decision needed: " + ", ".join(free))
    if gat:
        note.append("when their decision is in: " + ", ".join(f"{m} ({', '.join(U[m]['userDecisions'])})" for m in gat))
    w(f"| P{g} | {', '.join(sorted(members[g]))} | {'; '.join(note)} |")
w("")
w(rn("""The three removal units (MU-26, MU-27, MU-28) all edit `tests/find-it/setup.tsx`, so they fall into three different
groups; the computed placement follows who is waited for, while the recommended order among them is by size: wizard,
catalog, phone editor (AUD-025). MU-08 (the UI cleanup) shares a line or two with MU-09, MU-13, MU-14 and MU-15, which other units wait for, so the
computation places it after them; it can equally go first, before MU-09, and then MU-09 moves one group later.
A group is the earliest point a unit can start, not a deadline: a unit may land later than its group, and then
only has to avoid the files of whatever is open at that time. The check uses the listed paths only. Three known
blind spots: MU-05 edits whichever find-it tests fail at the default (unknown until run), so new find-it tests in
other units should not be written against the old sides while it is open; a unit that adds visible text edits a
Russian table, and the table named is the likely one; and every unit adds a backlog row, which conflicts only
textually."""))
w("")

# ---- decisions
w("## User decisions needed")
w("")
w("| Id | Decision | Units it unblocks | Until then |")
w("| -- | -------- | ----------------- | ---------- |")
UNTIL = {
    "D0": "nothing is built; the audit package stands as a description",
    "D1": "the behaviour stays as pinned by the failed-reopen case of MU-01",
    "D2": "saving stays debounced; the last 400 ms of edits can be unsaved when the page is hidden (theoretical)",
    "D3": "both wizards stay; MU-05 keeps both tested",
    "D4": "both layouts stay; MU-23 waits",
    "D5": "both presentations stay; MU-22 waits",
    "D6": "the skip stays as it is",
    "D7": "MU-32 corrects `docs/architecture.md` only",
    "D8": "MU-03 pins today's list; no unit changes the backup",
    "D9": "layout, CSS and 3D effects of any unit are 'unverified in a browser' and the reply says so",
    "D10": "the goldens of MU-02 exist and the code stays as it is (AD-18's choice A)",
    "D11": "nothing is optimised",
}
for d in SHORT:
    if d == "D0":
        us = "all"
    else:
        gate_units = [u["id"] for u in units if d in u["userDecisions"] and u["gated"]]
        part = [u["id"] for u in units if d in u["userDecisions"] and not u["gated"]]
        us = lst(gate_units) if gate_units else "none"
        if part:
            us += "; part of " + ", ".join(part)
        if d == "D9":
            us += rn("; optional acceptance step of MU-12, MU-17, MU-21, MU-22")
        if d == "D8":
            us = "no unit of this plan (a later request, with the ADR ruling)"
    w(f"| {d} | {SHORT[d]} | {us} | {rn(UNTIL[d])} |")
w("")
w(rn("""D3, D4 and D5 are product decisions the repository holds no evidence for (there is no telemetry, by rule); AD-17
recommends asking them in the order wizard, catalog, phone editor."""))
w("")

# ---- findings map
w("## Findings and the units that address them")
w("")
FNOTE = {
    "AUD-001": "MU-01 pins today's behaviour; MU-13 moves it unchanged; MU-07 changes it (AD-07 step 3), on D1, after the move",
    "AUD-034": "the second commit of MU-11, inside `saveAndLoadDesign`",
    "AUD-035": "the id-leaf commit of MU-10; a fan-in change, independent of the cycle commits",
    "AUD-015": "twelve sites (nine project, three piece) in the first commit of MU-11",
    "AUD-014": "six gate sites (five block, one warns) in MU-08; the counters are out of scope",
    "AUD-002": "MU-17 (the flush) only on D2",
    "AUD-003": "MU-01 is the surface list; MU-14 the contract; MU-16 redistributes",
    "AUD-004": "structure: do nothing (AD-09, RC-14); MU-01 adds the invariant test; MU-25 only if MU-24 measures a cost",
    "AUD-005": "structure: do nothing (RC-12); MU-01 adds the pass-order golden",
    "AUD-006": "measurement first (MU-24); a change only on D11",
    "AUD-007": "catalog safety flag in MU-12; wizard boards in MU-26 (D3)",
    "AUD-008": "RC-23 then RC-22 in MU-10 (RC-22 depends on RC-23 under the guard's rule); RC-20 and RC-21 stay (do nothing)",
    "AUD-010": "the two accidental edges go (MU-08, MU-21); feature boundaries in `src/ui`: no unit (AD-02 keeps the flat layout)",
    "AUD-011": "the channels stay: contract tests in MU-04, the written contracts in MU-32; only the render-time module flag is replaced, inside MU-22",
    "AUD-016": "code: no unit (AD-14 do nothing; RC-24, RC-25, RC-26 do nothing); the true exception list is written down in MU-32",
    "AUD-017": "MU-03 pins the list and forces the decision for the next table; changing what the backup holds: no unit (D8 and an ADR ruling)",
    "AUD-018": "MU-09, part of AD-11: the page area and the editor, plus the start-up catch; before the editor file moves",
    "AUD-019": "the two named places in MU-09; the other catch-alls: no unit (left until touched, as the finding says)",
    "AUD-020": "`src/viewer/ViewerScene.tsx` stays without a vitest pin (no WebGL in jsdom; a test renderer would be a new dependency): limitation",
    "AUD-021": "MU-05 needs no decision; the opt-ins go with MU-26, MU-27, MU-28; MU-06 records, on request (D9), what jsdom cannot see",
    "AUD-025": "complete only when D3, D4 and D5 are answered",
    "AUD-027": "MU-20 and MU-21 ungated; MU-22 and MU-23 after D5 and D4",
    "AUD-028": "MU-02 goldens; MU-18 and MU-19 on trigger (D10); RC-18 (`src/core/room.ts`): no unit, AD-18 chose do nothing",
    "AUD-030": "MU-08 gives `hasErrors` its callers; MU-29 moves and guards",
    "AUD-031": "MU-03, under AD-16",
    "AUD-032": "named rules in MU-08; the duplicated CSS block: no unit until a browser comparison exists (BLOAT-017)",
    "AUD-033": "measured in MU-24; changed in MU-25 only if it matters; otherwise recorded as a known exception in MU-32",
}
w("| Finding | Severity | Units | Note |")
w("| ------- | -------- | ----- | ---- |")
no_unit = []
for f in findings:
    us = [u["id"] for u in units if f["id"] in u["findings"]]
    if not us:
        no_unit.append(f["id"])
    w(f"| {f['id']} | {f['severity']} | {lst(us) if us else 'no unit'} | {rn(FNOTE.get(f['id'], ''))} |")
w("")
w(f"Findings with no unit at all: {lst(no_unit)}. Every finding has at least one unit; the parts of findings that "
  "get no unit are named in the notes above and again under 'Not planned'. Severities are read from "
  "`data/findings.json` after the corrections of review pass 3 (34 findings, two high). `AUD-022` (browser scripts "
  "that no CI job runs) was retired in that pass and is in no unit: it recorded a consequence of ADR-015, not a "
  "defect; its facts are under 'Retired ids' of findings-register.md, and the one recorded `pnpm regress` run it "
  "asked for is " + MAP["MU-06"] + ".")
w("")
w("## Candidates and the units that carry them")
w("")
CNOTE = {
    "RC-04": "do-nothing for the file; its lens test is in MU-04",
    "RC-05": "do-nothing: no unit",
    "RC-12": "do-nothing for the structure; its golden is in MU-01",
    "RC-14": "do-nothing; the invariant test beside it is in MU-01",
    "RC-15": "step 1 (id leaf, AUD-035) in MU-10; step 2 in MU-18 behind MU-02's golden",
    "RC-09": "MU-11: twelve sites, then the piece double write (AUD-034)",
    "RC-25": "not evaluated (body not read); recorded as do-nothing: no unit",
    "RC-18": "verdict redistributes, but AD-18 chose do nothing for `src/core/room.ts`: no unit",
    "RC-19": "do-nothing: no unit", "RC-20": "do-nothing: no unit", "RC-21": "do-nothing: no unit",
    "RC-22": "second commit of MU-10; needs RC-23 first",
    "RC-23": "first commit of MU-10",
    "RC-24": "do-nothing: no unit", "RC-26": "do-nothing: no unit",
    "RC-28": "do-nothing for the file; the pin test beside it is in MU-03",
    "RC-29": "not evaluated (body not read); recorded as do-nothing: no unit",
    "RC-07": "the import function in MU-23; the layout half is answered by the removal MU-27",
    "RC-03": "MU-04 tests, MU-28 removal, MU-22 the hook; channels stay, one module flag becomes an argument",
    "RC-10": "MU-01 tests, MU-13 the move, MU-07 and MU-17 the behaviour changes",
    "RC-11": "MU-01 surface list, MU-14 contract, MU-16 the slices",
    "RC-17": "MU-02 golden, MU-19 the drawers branch only",
    "RC-08": "MU-08; MU-29 relies on it",
}
w("| Candidate | Verdict | Units | Note |")
w("| --------- | ------- | ----- | ---- |")
for c in cands:
    us = [u["id"] for u in units if c["id"] in u["candidates"]]
    if c["verdict"] != "do-nothing" and not us and c["id"] != "RC-18":
        problems.append(f"{c['id']} ({c['verdict']}) has no unit")
    w(f"| {c['id']} | {c['verdict']} | {lst(us) if us else 'no unit'} | {rn(CNOTE.get(c['id'], ''))} |")
w("")

w(rn("""## Not planned, and why

- **Viewer restructuring** (RC-24, RC-25, RC-26; AD-14): do nothing. CI cannot see what the scene draws, and no
  before-and-after browser run exists as a routine. MU-06 is the first step toward one; any viewer split would be a
  new request after it.
- **Named store actions for the viewer's two inline edits** (AUD-016): only when those files are next changed for a
  feature (AD-14).
- **Feature folders or feature boundaries in `src/ui`** (AD-02): do nothing; only the two accidental edges go.
- **Further workspace packages** (AD-04): do nothing now; ADR-279 asks for one ADR per package, on the user's
  request.
- **Splitting `useDesign`, hiding `setState`, saving inside `commit`** (alternatives C of AD-08, AD-10, AD-07):
  rejected by S3-B; the first would need an ADR (it changes ADR-231).
- **A persistence adapter or a rule that all storage goes through the facade** (AD-15): do nothing; it would extend
  ADR-223 and need an ADR.
- **`commitProject`'s pass list** (RC-12) and **`src/store/useView.ts`** (RC-14): do nothing; they get tests only.
- **Core value cycles (a) and (b)** (RC-20, RC-21) and **the type barrel** (RC-19): do nothing.
- **`src/core/room.ts` in three files** (RC-18): AD-18 chose do nothing.
- **Other branches of `buildCabinet`, a generator pipeline, a schema-driven validator** (AD-18): not planned; one
  branch on trigger only.
- **Drawings with gestures** (RC-05: `src/ui/Elevation.tsx`, `src/ui/RoomDrawings.tsx`) and the large
  single-purpose files of RC-29: do nothing.
- **Replacing the `fb:lens` event, the `#sheet-slot` lookup or label-based focus** (AUD-011): the target keeps
  them as named contracts; they are documented and pinned, not replaced. No event bus.
- **What a backup contains** (AUD-017): the user's decision D8, and possibly an ADR; MU-03 only pins today's list.
- **The duplicated CSS block** in `src/styles.css` (AUD-032, BLOAT-017): needs a rule-by-rule browser comparison
  at 390 and 1280 px that nobody ran; it is a one-commit change after MU-06 if the user asks.
- **Bloat rows with no finding behind them:** the catalog feed and brand loader (BLOAT-003, the user's decision);
  exports used only by tests or their own file (BLOAT-005, BLOAT-006, BLOAT-008, BLOAT-009, BLOAT-025); the four
  on/off device stores written out in full, the dialog header and the dark-theme tokens (BLOAT-015, BLOAT-016,
  BLOAT-018); the wall drag plumbing (BLOAT-020); the pass-through `libraryStore` (BLOAT-024); the `legacy()`
  catalog variants (BLOAT-029); dependencies (BLOAT-030 to BLOAT-034: two are required peer dependencies, the rest
  unverified); the `src/core/project.ts` barrel and the other pass-throughs (BLOAT-035, BLOAT-036: a choice between
  two consistent import rules, about 206 test imports would change); the capture files under
  `docs/research/ui-capture` (BLOAT-041: deleting files is the user's decision); the imported agent files
  (BLOAT-042). None is `removable: yes`, and no finding recommends acting on them now.
- **A coverage threshold, a browser suite in CI, a react-three test renderer, a dependency-graph tool, a bundle
  analyser:** each is a new dependency or conflicts with ADR-015; "not measured" stays the answer for coverage
  percent and per-module bundle contribution.
- **Changing how the existing self-rewriting goldens are written** (AUD-023, second half): MU-02 adds the new
  goldens with a separate write command; converting the old ones is left to the user.
- **Generating `docs/architecture.md` from the audit data** (AD-19 alternative C): not planned.
- **Any change to `src/core/types.ts` shapes, the design document, `SCHEMA_VERSION`, the Dexie schema or the
  network boundary.** No unit makes one. The neighbouring changes that would need an ADR are named in the units'
  non-goals: an `itemId` field on placed panels or a validator rule on id separators (ADR-011, MU-12); a refusal
  kind inside `Diagnostic` (ADR-011, MU-14); a changed validator rule (ADR-011, MU-18); a table added to the backup
  if the backup counts as a document shape (ADR-011, D8); a package (ADR-279); a split of `useDesign` (ADR-231); a
  facade rule (ADR-223); a change to the viewer's edit rule (ADR-014).

## The first three pull requests

Two findings are high after review pass 3, AUD-020 and AUD-002, and both start with tests. Recommended start:

1. **MU-01, store and saving characterization tests.** It serves both high findings (AUD-020, AUD-002), it is the
   first unit of the critical path, and it is worth having even if nothing after it is ever built (AD-07:
   alternative A is acceptable only with these tests). Its case 8 also decides the open design problem of the
   autosave move, and its failed-reopen case pins what AUD-001 describes.
2. **MU-04, editor characterization tests,** open at the same time as MU-01 (group P1, no common file, no
   production code). It completes AUD-020 for the two editor files with no importing test, holds the contract tests
   of AUD-011, and unblocks the two ungated editor moves (MU-20, MU-21).
3. **MU-13, the autosave move,** as soon as MU-01 has merged. It is the correction of the other high finding
   (AUD-002), the gate of the whole store track, and the precondition of the failed-reopen change (MU-07).

What changed from the first version of this roadmap: MU-05 (the find-it helper) was the second of the three while
AUD-021 was high. AUD-021 is medium now, so MU-05 gives its place to the move that corrects a high finding. MU-05 is
still the best unit to run beside the first three (group P1, no decision needed), because until it lands every new
find-it test is written against a UI that is not the default; MU-09 and MU-30 are the other cheap, independent
ones. AUD-001 is medium now as well; D1 is still worth asking early, so that MU-07 can follow MU-13 without waiting,
and D3 is the smallest of the three variant decisions.

## Not verified in this batch

- No test, build, lint, fuzz or browser script was run for this roadmap. Every statement about what a unit will
  change, and every "expected" number, is theoretical until the unit is built and measured as its improvement says.
- The cycle results of MU-10 (5, 5, 3 and then 5, 3, 3) and the import counts of `src/core/design.ts` (75, 43, 18)
  come from editor-splitability.md ("Cycle simulation", `tools/architecture-audit/closure.py`) and the findings
  register; this batch did not recompute them, and they are a simulation on the edge list.
- Which existing find-it tests fail at the default flags (the size of MU-05 and of the ports in MU-26 to MU-28) is
  unknown until the helper is switched.
- Which of the two guards makes case 8 pass in a store subscriber without changing another case (MU-13) is an
  open design problem; neither guard was built or run, and the unit has a stop rule for it.
- The core callers of the catalog capability check (MU-12), and the Russian table each new or deleted text lives in
  (MU-07, MU-09, MU-26 to MU-28) were not read.
- Whether `src/online/client.ts` or the build refers to the fake backend at run time (MU-29) was not checked; the
  unit's proof step does.
- Whether `tools/architecture-audit/run.mjs` runs cleanly against a commit later than the baseline was not tried.
- The proposed file names are placeholders and were checked only for not existing at the baseline.
- Sizes (S, M, L) and the choice of what shares a pull request are judgement.
- This file was regenerated after the corrections of review pass 3 landed in the findings register, the
  candidates, the decisions and the target (34 findings; `AUD-022` retired; `AUD-034` and `AUD-035` new). Its
  cross-references were checked by the generator against `data/findings.json` and
  `data/refactoring-candidates.json` as they stood then; a later change of an id needs the same edit here.
- Regenerated again after review pass 4 (performance): MU-24 and MU-25 were rewritten, and the performance scores
  of nine findings changed in the register. No finding id, unit id or dependency changed. The thresholds named in
  MU-24 are proposals except the one the repository records (10 ms, docs/backlog.md:489); nothing in either unit
  was run."""))
w("")

md = "\n".join(L)
open(PKG + "/migration-roadmap.md", "w").write(md)

# ---- self-checks
CITE = re.compile(r"(?<![\w/.-])((?:src|packages|tests|tools|scripts|supabase|docs|\.github|\.claude)/[\w./@-]+\.\w+):(\d+)")
alltext = md + json.dumps(out)
for path, line in sorted(set(CITE.findall(alltext))):
    if path.startswith("tools/architecture-audit/"):
        n_lines = open(REPO + "/" + path).read().count("\n") + 1
    elif path not in tree:
        problems.append(f"cite of missing file {path}:{line}")
        continue
    else:
        n_lines = subprocess.run(["git", "show", f"{BASE}:{path}"], cwd=REPO, capture_output=True, text=True).stdout.count("\n") + 1
    if int(line) > n_lines:
        problems.append(f"cite past end {path}:{line}")
for t in sorted(set(re.findall(r"`((?:tests|scripts|tools)/[\w./@-]+\.(?:tsx?|py|mjs))`", alltext))):
    proposed = any(t in u["newFiles"] for u in units) or t.startswith("tools/architecture-audit/")
    if not proposed and t not in tree:
        problems.append(f"named test/script not at baseline and not proposed: {t}")
if re.search(r"MU-\d\d", md) and any(m not in U for m in set(re.findall(r"MU-\d\d", alltext))):
    problems.append("unknown MU id in text")
print("units", NP, "per phase", {p: len(phase_units[p]) for p in PHASES})
print("map", {k: v for k, v in MAP.items() if k != v})
print("groups", {("P%d" % g): members[g] for g in sorted(members)})
print("longest free", longest_free, "longest", longest)
print("no unit findings", no_unit)
print("cites", len(set(CITE.findall(alltext))))
print("PROBLEMS", problems)
