#!/usr/bin/env python3
"""Gate checker for the architecture audit goal (goals/architecture-audit.md).

Usage: python3 -I tools/architecture-audit/check.py <stage1|stage2|stage3|scope|status>

  stage1  baseline, inventory, symbols, dependency graph, metrics, review pass 1
  stage2  stage1 + module, editor, state, workflow, testing and bloat analyses, current diagrams, review pass 2
  stage3  stage2 + splitability, target architecture, findings, roadmap, target diagrams, review passes 3-5
  scope   the branch changed only files the audit may change (no production code)
  status  one line per batch: pending / in progress / files complete (always exits 0)

Exit code 0 only when the stage has no error. The data contracts are in tools/architecture-audit/CONTRACTS.md.
Written with the goal, before the audit, so the audit cannot move its own gates. Standard library only.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
PKG = "docs/research/2026-12-04-architecture-audit"
AUDIT = REPO / PKG
errors = []

# Paths a stage branch may touch (scope). Everything else is production code or unrelated.
ALLOWED = (PKG + "/", "tools/architecture-audit/", "goals/", "docs/backlog.md", "docs/adr/GAPS.md", "docs/adr/GAPS-archive.md")

# Batch -> files it owns, relative to the audit package. One owner per file, so batches of a stage run in parallel.
BATCHES = {
    "S1-A": ["data/baseline.json", "data/file-inventory.json", "data/symbol-inventory.json", "data/dependency-graph.json",
             "data/metrics.json", "data/coverage-manifest.json"],
    "S1-B": ["README.md", "methodology.md", "repository-inventory.md", "dependency-analysis.md", "complexity-metrics.md",
             "limitations.md"],
    "S1-R": ["review/iteration-log.md", "review/pass-1.md"],
    "S2-A": ["modules/core.md", "modules/packages.md"],
    "S2-B": ["modules/store.md", "modules/persist-online.md", "editor-state-map.md", "data/state-ownership.json"],
    "S2-C": ["modules/ui.md", "editor-architecture.md", "editor-component-map.md", "data/component-tree.json"],
    "S2-D": ["modules/viewer.md"],
    "S2-E": ["workflow-catalog.md", "data/workflow-catalog.json"],
    "S2-F": ["testing-audit.md", "modules/tooling.md", "data/test-map.json"],
    "S2-G": ["code-bloat-audit.md", "data/bloat-candidates.json"],
    "S2-H": ["architecture-current.md", "diagrams/index.json"],
    "S2-R": ["review/pass-2.md"],
    "S3-A": ["editor-splitability.md", "data/refactoring-candidates.json"],
    "S3-B": ["architecture-target.md", "architectural-decisions.md"],
    "S3-C": ["findings-register.md", "data/findings.json"],
    "S3-D": ["migration-roadmap.md", "data/migration-plan.json"],
    "S3-R": ["review/pass-3.md", "review/pass-4.md", "review/pass-5.md", "review/specification-diff.md",
             "review/finding-disposition.md", "executive-summary.md"],
}
CURRENT_DIAGRAMS = ["system-architecture", "module-hierarchy", "feature-dependencies", "cycle-clusters",
                    "editor-component-hierarchy", "editor-state-ownership", "editor-data-flow", "editor-event-flow",
                    "domain-model", "persistence-boundaries", "render-recalc-pipeline", "testing-boundaries"]
TARGET_DIAGRAMS = ["system-architecture", "proposed-module-extraction", "migration-dependencies"]
MERMAID = ("flowchart", "graph", "sequenceDiagram", "classDiagram", "stateDiagram", "erDiagram")
SCORE_WEIGHTS = {"maintainability": 0.25, "complexity": 0.20, "testability": 0.20, "coupling": 0.15, "bloat": 0.10,
                 "performance": 0.10}
FINDING_FIELDS = ["id", "title", "severity", "confidence", "evidence", "rootCause", "affectedFunctionality",
                  "consequences", "recommendation", "alternatives", "effort", "migrationRisk", "expectedBenefit",
                  "testing", "dependsOn", "scores", "scoreBasis"]
CANDIDATE_FIELDS = ["id", "files", "symbols", "currentResponsibilities", "proposedResponsibilities", "mustMove",
                    "mustRemain", "publicInterface", "stateChanges", "sideEffects", "adapters", "requiredTests",
                    "risks", "complexity", "independentlyDeployable", "rollback", "verdict", "findings"]
UNIT_FIELDS = ["id", "phase", "scope", "files", "preconditions", "dependsOn", "changes", "nonGoals", "acceptance",
               "tests", "improvement", "rollback", "findings"]
PHASES = ["baseline-protection", "safe-cleanup", "dependency-untangling", "state-ownership", "domain-extraction",
          "editor-decomposition", "performance", "legacy-removal", "architecture-enforcement"]
VERDICTS = ("PASS", "CONDITIONAL PASS", "FAIL")
REVIEW_HEADINGS = ["Critical defects", "Major defects", "Minor defects", "Unsupported claims", "Missing requirements",
                   "Required corrections", "Evidence"]
CITE = re.compile(r"(?<![\w/.-])((?:src|packages|tests|tools|scripts|supabase|docs|\.github|\.claude)/[\w./@-]+\.\w+):(\d+)")
SOURCE = re.compile(r"\.(ts|tsx)$")


def err(msg):
    errors.append(msg)


def git(*args):
    return subprocess.run(["git", *args], cwd=REPO, capture_output=True, text=True)


def load(rel):
    """Parse a JSON deliverable; record an error and return None when it is missing or invalid."""
    p = AUDIT / rel
    if not p.is_file():
        err(f"{rel}: missing")
        return None
    try:
        return json.loads(p.read_text())
    except ValueError as e:
        err(f"{rel}: does not parse ({e})")
        return None


def need(obj, fields, where):
    for f in fields:
        if not isinstance(obj, dict) or f not in obj or obj[f] in ("", None):
            err(f"{where}: field '{f}' missing or empty")


def files_exist(batches):
    for b in batches:
        for rel in BATCHES[b]:
            if not (AUDIT / rel).is_file():
                err(f"{rel}: missing (batch {b})")


class Baseline:
    """The audited commit and its tree. Every citation and inventory row is checked against it."""

    def __init__(self):
        self.commit, self.tree, self._lines = None, set(), {}
        data = load("data/baseline.json")
        if not data:
            return
        need(data, ["commit", "branch", "date"], "data/baseline.json")
        commit = str(data.get("commit", ""))
        if not re.fullmatch(r"[0-9a-f]{40}", commit) or git("cat-file", "-e", commit + "^{commit}").returncode:
            err("data/baseline.json: 'commit' is not a full sha that exists in this clone")
            return
        self.commit = commit
        self.tree = set(git("ls-tree", "-r", "--name-only", commit).stdout.splitlines())

    def lines(self, path):
        if path not in self._lines:
            self._lines[path] = git("show", f"{self.commit}:{path}").stdout.count("\n") + 1
        return self._lines[path]

    def production(self):
        """In-scope production source: the app, the packages' sources and the backend function."""
        return sorted(f for f in self.tree if SOURCE.search(f) and not f.endswith(".d.ts") and (
            f.startswith("src/") or re.match(r"packages/[^/]+/src/", f) or f.startswith("supabase/functions/")))


def check_markdown(base):
    """Relative links resolve, and every path:line citation names a real line of the audited commit."""
    for md in sorted(AUDIT.rglob("*.md")):
        rel = md.relative_to(AUDIT).as_posix()
        text = md.read_text()
        for target in re.findall(r"\]\(([^)\s]+)\)", text):
            if re.match(r"[a-z]+:|#", target):
                continue
            if not (md.parent / target.split("#")[0]).resolve().exists():
                err(f"{rel}: link does not resolve: {target}")
        if rel == "requirements.md" or not base.commit:
            continue
        for path, line in set(CITE.findall(text)):
            if path.startswith(PKG):
                continue
            if path.startswith("tools/architecture-audit/") and path not in base.tree:
                # The audit's own scripts were written after the audited commit: check the working tree.
                own = REPO / path
                if not own.is_file():
                    err(f"{rel}: cites {path}, not in the audited commit or the working tree")
                elif int(line) > own.read_text().count("\n") + 1:
                    err(f"{rel}: cites {path}:{line}, past the end of the file")
                continue
            if path not in base.tree:
                err(f"{rel}: cites {path}, not in the audited commit")
            elif int(line) > base.lines(path):
                err(f"{rel}: cites {path}:{line}, past the end of the file")


def min_cites(rel, n):
    p = AUDIT / rel
    if p.is_file() and len(set(CITE.findall(p.read_text()))) < n:
        err(f"{rel}: fewer than {n} distinct path:line citations")


def check_review(n):
    """A review pass states who reviewed, from which perspective, and a structured verdict."""
    p = AUDIT / f"review/pass-{n}.md"
    if not p.is_file():
        return None
    text = p.read_text()
    verdict = re.search(r"^Verdict: (.+)$", text, re.M)
    if not verdict or verdict.group(1).strip() not in VERDICTS:
        err(f"review/pass-{n}.md: needs a line 'Verdict: PASS | CONDITIONAL PASS | FAIL'")
    if not re.search(r"^Perspective: \S", text, re.M):
        err(f"review/pass-{n}.md: needs a line 'Perspective: <discipline>'")
    if not re.search(r"^Reviewer context: (separate subagent \(\S+\)|simulated in the main context)$", text, re.M):
        err(f"review/pass-{n}.md: needs 'Reviewer context: separate subagent (<agent>)' or "
            "'Reviewer context: simulated in the main context'")
    for h in REVIEW_HEADINGS:
        if not re.search(rf"^## {re.escape(h)}", text, re.M):
            err(f"review/pass-{n}.md: heading '## {h}' missing")
    log = AUDIT / "review/iteration-log.md"
    if log.is_file() and not re.search(rf"^## Pass {n}\b", log.read_text(), re.M):
        err(f"review/iteration-log.md: heading '## Pass {n}' missing")
    return verdict.group(1).strip() if verdict else None


def check_diagrams(base, names_by_state):
    """Structural lint only (no Mermaid renderer in the repo): a known diagram type, and every node listed in
    diagrams/index.json points at real code or is marked proposed."""
    index = load("diagrams/index.json")
    if index is None:
        return
    seen = {(d.get("state"), d.get("name")): d for d in index if isinstance(d, dict)}
    for state, names in names_by_state.items():
        for name in names:
            d = seen.get((state, name))
            if not d:
                err(f"diagrams/index.json: no entry for {state}/{name}")
                continue
            mmd = AUDIT / "diagrams" / state / f"{name}.mmd"
            if not mmd.is_file():
                err(f"diagrams/{state}/{name}.mmd: missing")
                continue
            body = [ln.strip() for ln in mmd.read_text().splitlines() if ln.strip() and not ln.strip().startswith("%%")]
            if not body or not body[0].startswith(MERMAID):
                err(f"diagrams/{state}/{name}.mmd: first line is not a Mermaid diagram type {MERMAID}")
            text = "\n".join(body)
            if any(text.count(a) != text.count(b) for a, b in ("[]", "()", "{}")):
                err(f"diagrams/{state}/{name}.mmd: unbalanced brackets")
            nodes = d.get("nodes") or []
            if not nodes:
                err(f"diagrams/index.json: {state}/{name} lists no nodes")
            for node in nodes:
                where = f"diagrams/index.json: {state}/{name} node {node.get('id')}"
                if not re.search(rf"(?<![\w]){re.escape(str(node.get('id')))}(?![\w])", text):
                    err(f"{where}: id not found in the diagram")
                if node.get("proposed"):
                    if state == "current":
                        err(f"{where}: a current-state diagram cannot hold a proposed node")
                elif not node.get("ref") or str(node["ref"]).split("#")[0].rstrip("/") not in base.tree | dirs(base.tree):
                    err(f"{where}: 'ref' is not a path of the audited commit and the node is not marked proposed")
    if not any(s == "current" and str(n).startswith("sequence-") for s, n in seen):
        err("diagrams/index.json: no current workflow sequence diagram (name 'sequence-<workflow>')")


def dirs(tree):
    out = set()
    for f in tree:
        parts = f.split("/")
        out.update("/".join(parts[:i]) for i in range(1, len(parts)))
    return out


def stage1(base):
    files_exist(["S1-A", "S1-B", "S1-R"])
    if not base.commit:
        return
    prod = base.production()
    inv = load("data/file-inventory.json") or []
    paths = {r.get("path") for r in inv if isinstance(r, dict)}
    for p in sorted(base.tree - paths)[:20]:
        err(f"data/file-inventory.json: tracked file not inventoried: {p}")
    for p in sorted(paths - base.tree)[:20]:
        err(f"data/file-inventory.json: row for a file not in the audited commit: {p}")
    for r in inv:
        if isinstance(r, dict):
            need(r, ["path", "kind", "layer", "analysis"], f"data/file-inventory.json {r.get('path')}")
            if r.get("analysis") not in ("deep", "inventory-only"):
                err(f"data/file-inventory.json {r.get('path')}: analysis must be deep or inventory-only")
            if r.get("analysis") == "inventory-only" and not r.get("exclusionReason"):
                err(f"data/file-inventory.json {r.get('path')}: inventory-only needs exclusionReason")
    deep = {r["path"] for r in inv if isinstance(r, dict) and r.get("analysis") == "deep"}
    for p in [p for p in prod if p not in deep][:20]:
        err(f"data/file-inventory.json: production source {p} is not marked for deep analysis")
    symbols = load("data/symbol-inventory.json") or {}
    for p in [p for p in prod if p not in symbols][:20]:
        err(f"data/symbol-inventory.json: no entry for {p}")
    graph = load("data/dependency-graph.json") or {}
    need(graph, ["nodes", "edges", "cycles", "method"], "data/dependency-graph.json")
    nodes = {n.get("id") for n in graph.get("nodes", []) if isinstance(n, dict)}
    for p in [p for p in prod if p not in nodes][:20]:
        err(f"data/dependency-graph.json: no node for {p}")
    for e in graph.get("edges", []):
        if e.get("from") not in nodes or e.get("kind") not in ("static", "dynamic", "type"):
            err(f"data/dependency-graph.json: bad edge {e.get('from')} -> {e.get('to')} ({e.get('kind')})")
            break
    for n in graph.get("nodes", [])[:1]:
        need(n, ["id", "fanIn", "fanOut"], "data/dependency-graph.json node")
    metrics = load("data/metrics.json") or {}
    need(metrics, ["tools", "files", "unavailable"], "data/metrics.json")
    for p in [p for p in prod if p not in (metrics.get("files") or {})][:20]:
        err(f"data/metrics.json: no metrics for {p}")
    for u in metrics.get("unavailable") or []:
        need(u, ["metric", "reason"], "data/metrics.json unavailable")
    cover = load("data/coverage-manifest.json") or {}
    if cover.get("discovered") != len(base.tree) or cover.get("inventoried") != len(paths & base.tree):
        err("data/coverage-manifest.json: discovered/inventoried do not match the audited commit and the inventory")
    for rel, n in (("dependency-analysis.md", 10), ("complexity-metrics.md", 10), ("repository-inventory.md", 5)):
        min_cites(rel, n)
    check_review(1)


def stage2(base):
    stage1(base)
    files_exist([b for b in BATCHES if b.startswith("S2-")])
    if not base.commit:
        return
    prod = base.production()
    tree = load("data/component-tree.json") or {}
    need(tree, ["components", "nonComponentFiles"], "data/component-tree.json")
    mapped = {c.get("file") for c in tree.get("components", []) if isinstance(c, dict)}
    mapped |= set(tree.get("nonComponentFiles") or [])
    for p in [p for p in prod if p.endswith(".tsx") and p not in mapped][:20]:
        err(f"data/component-tree.json: {p} is neither a mapped component file nor in nonComponentFiles")
    for c in (tree.get("components") or [])[:1]:
        need(c, ["name", "file", "line", "kind", "parent", "state", "selectors", "tests", "extraction"],
             "data/component-tree.json component")
    state = load("data/state-ownership.json") or {}
    need(state, ["owners"], "data/state-ownership.json")
    owner_files = {o.get("file") for o in state.get("owners", []) if isinstance(o, dict)}
    for p in [p for p in prod if p.startswith("src/store/") and p not in owner_files
              and p not in (state.get("notOwners") or [])][:20]:
        err(f"data/state-ownership.json: {p} is neither an owner nor in notOwners")
    for o in state.get("owners", []):
        if o.get("class") not in ("domain", "editor-session", "persistent", "transient-ui", "derived", "server", "rendering"):
            err(f"data/state-ownership.json: {o.get('file')} has no valid class")
    flows = load("data/workflow-catalog.json") or []
    if len(flows) < 1:
        err("data/workflow-catalog.json: no workflow")
    for w in flows:
        need(w, ["id", "name", "status", "stages", "failurePath", "doc"], f"data/workflow-catalog.json {w.get('id')}")
        for s in w.get("stages") or []:
            if s.get("file") not in base.tree or not s.get("symbol"):
                err(f"data/workflow-catalog.json {w.get('id')}: stage needs a file of the audited commit and a symbol")
                break
        if w.get("doc") and not (AUDIT / str(w["doc"])).is_file():
            err(f"data/workflow-catalog.json {w.get('id')}: doc {w['doc']} missing")
    tests = load("data/test-map.json") or {}
    need(tests, ["tests", "untestedProduction"], "data/test-map.json")
    known = set(tests.get("tests") or {})
    for p in [p for p in base.tree if re.search(r"\.test\.tsx?$", p) and p not in known][:20]:
        err(f"data/test-map.json: test file not mapped: {p}")
    for b in load("data/bloat-candidates.json") or []:
        need(b, ["id", "kind", "files", "classification", "evidence", "dynamicUseChecked"], f"bloat {b.get('id')}")
        if b.get("classification") not in ("confirmed", "probable", "unverified"):
            err(f"data/bloat-candidates.json {b.get('id')}: classification must be confirmed, probable or unverified")
    cover = load("data/coverage-manifest.json") or {}
    analyzed = cover.get("analyzed") or {}
    for p in [p for p in prod if not (analyzed.get(p) and (AUDIT / analyzed[p].split("#")[0]).is_file())][:20]:
        err(f"data/coverage-manifest.json: production source {p} has no existing 'analyzed' document")
    for rel in ("modules/core.md", "modules/store.md", "modules/ui.md", "modules/viewer.md", "editor-architecture.md",
                "editor-component-map.md", "editor-state-map.md", "workflow-catalog.md", "architecture-current.md"):
        min_cites(rel, 20)
    for rel in ("modules/packages.md", "modules/persist-online.md", "modules/tooling.md", "testing-audit.md",
                "code-bloat-audit.md"):
        min_cites(rel, 8)
    check_diagrams(base, {"current": CURRENT_DIAGRAMS})
    check_review(2)


def stage3(base):
    stage2(base)
    files_exist([b for b in BATCHES if b.startswith("S3-")])
    if not base.commit:
        return
    findings = load("data/findings.json") or []
    ids = [f.get("id") for f in findings if isinstance(f, dict)]
    if len(ids) != len(set(ids)) or any(not re.fullmatch(r"AUD-\d{3}", str(i)) for i in ids):
        err("data/findings.json: ids must be unique and shaped AUD-NNN")
    register = (AUDIT / "findings-register.md").read_text() if (AUDIT / "findings-register.md").is_file() else ""
    for f in findings:
        where = f"data/findings.json {f.get('id')}"
        need(f, FINDING_FIELDS, where)
        for ev in f.get("evidence") or [{}]:
            if ev.get("file") not in base.tree or not ev.get("line") or int(ev["line"]) > base.lines(ev["file"]):
                err(f"{where}: evidence needs a file and line of the audited commit")
                break
        scores = f.get("scores") or {}
        if set(scores) != set(SCORE_WEIGHTS) | {"total"}:
            err(f"{where}: scores need {sorted(SCORE_WEIGHTS)} and total")
        elif abs(sum(scores[k] * w for k, w in SCORE_WEIGHTS.items()) - scores["total"]) > 0.01:
            err(f"{where}: total is not the weighted sum (25/20/20/15/10/10)")
        if f.get("scoreBasis") != "judgement":
            err(f"{where}: scoreBasis must be 'judgement' (scores are not measurements)")
        for dep in f.get("dependsOn") or []:
            if dep not in ids:
                err(f"{where}: dependsOn unknown finding {dep}")
        if str(f.get("id")) not in register:
            err(f"findings-register.md: {f.get('id')} not listed")
    cands = load("data/refactoring-candidates.json") or []
    for c in cands:
        need(c, CANDIDATE_FIELDS, f"data/refactoring-candidates.json {c.get('id')}")
        if c.get("verdict") not in ("reduces", "redistributes", "do-nothing"):
            err(f"data/refactoring-candidates.json {c.get('id')}: verdict must be reduces, redistributes or do-nothing")
        for fid in c.get("findings") or []:
            if fid not in ids:
                err(f"data/refactoring-candidates.json {c.get('id')}: unknown finding {fid}")
    plan = load("data/migration-plan.json") or []
    units = {u.get("id"): u for u in plan if isinstance(u, dict)}
    for uid, u in units.items():
        need(u, UNIT_FIELDS, f"data/migration-plan.json {uid}")
        if u.get("phase") not in PHASES:
            err(f"data/migration-plan.json {uid}: phase must be one of {PHASES}")
        for dep in u.get("dependsOn") or []:
            if dep not in units:
                err(f"data/migration-plan.json {uid}: dependsOn unknown unit {dep}")
        for fid in u.get("findings") or []:
            if fid not in ids:
                err(f"data/migration-plan.json {uid}: unknown finding {fid}")
    done, left = set(), dict(units)
    while left:  # the plan has an order: no dependency cycle
        ready = [u for u, v in left.items() if set(v.get("dependsOn") or []) <= done | (set(v.get("dependsOn") or []) - set(units))]
        if not ready:
            err(f"data/migration-plan.json: dependency cycle among {sorted(left)[:5]}")
            break
        done.update(ready)
        for u in ready:
            del left[u]
    decisions = (AUDIT / "architectural-decisions.md").read_text() if (AUDIT / "architectural-decisions.md").is_file() else ""
    if decisions and not re.search(r"do nothing", decisions, re.I):
        err("architectural-decisions.md: no decision weighs the 'do nothing' option")
    check_diagrams(base, {"current": CURRENT_DIAGRAMS, "target": TARGET_DIAGRAMS})
    verdicts = [check_review(n) for n in (3, 4, 5)]
    limits = (AUDIT / "limitations.md").read_text() if (AUDIT / "limitations.md").is_file() else ""
    if verdicts[-1] == "FAIL" and not re.search(r"^## Blockers", limits, re.M):
        err("review/pass-5.md: verdict FAIL and limitations.md has no '## Blockers' section naming what is unresolved")
    for h in ("Inspected", "Measured", "Verified", "Excluded", "Blocked", "Unresolved"):
        summary = AUDIT / "executive-summary.md"
        if summary.is_file() and not re.search(rf"^## {h}", summary.read_text(), re.M):
            err(f"executive-summary.md: heading '## {h}' missing")
    cover = load("data/coverage-manifest.json") or {}
    if cover.get("complete") is not True or cover.get("unanalyzed"):
        err("data/coverage-manifest.json: 'complete' is not true or 'unanalyzed' is not empty; the audit is incomplete")


def scope():
    base = git("merge-base", "origin/main", "HEAD").stdout.strip()
    changed = git("diff", "--name-only", f"{base}..HEAD").stdout.splitlines() + git("ls-files", "-m", "-o", "--exclude-standard").stdout.splitlines()
    for f in sorted(set(changed)):
        if not f.startswith(ALLOWED):
            err(f"scope: {f} changed; the audit may change only {', '.join(ALLOWED)}")


def status():
    """Progress derived from the files on disk, so a new session resumes from a checkpoint commit without redoing
    work. "files complete" means every owned file exists, not that the stage gate passes: run stage<N> for that."""
    done = total = 0
    for batch, files in BATCHES.items():
        have = sum((AUDIT / f).is_file() for f in files)
        done += have == len(files)
        total += have
        state = "pending" if have == 0 else "files complete" if have == len(files) else "in progress"
        print(f"{batch}  {state:14}  {have}/{len(files)}  missing: {', '.join(f for f in files if not (AUDIT / f).is_file()) or '-'}")
    print(f"done {done} of {len(BATCHES)} batches, {total} of {sum(map(len, BATCHES.values()))} files")


def main():
    mode = sys.argv[1] if len(sys.argv) == 2 else ""
    if mode == "status":
        status()
        return 0
    if mode == "scope":
        scope()
    elif mode in ("stage1", "stage2", "stage3"):
        base = Baseline()
        {"stage1": stage1, "stage2": stage2, "stage3": stage3}[mode](base)
        check_markdown(base)
    else:
        print(__doc__)
        return 2
    for e in errors[:200]:
        print("FAIL", e)
    print(f"{mode}: {len(errors)} error(s)" if errors else f"{mode}: OK")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
