#!/usr/bin/env python3
"""Transitive dependents and cycle simulations from the audit's dependency graph (standard library only).

Usage, from the repository root:
  python3 -I tools/architecture-audit/closure.py [path ...]   the dependents table
  python3 -I tools/architecture-audit/closure.py --scc        the cycle simulation of RC-21, RC-22 and RC-23

Both modes only read docs/research/2026-12-04-architecture-audit/data/*.json; nothing is written.

Table mode. For the first ten `hotspots` of data/metrics.json and every path given, it prints how many files import
the file directly and transitively. An edge A -> B means "A imports B"; the script reverses the edges and walks them
breadth-first from the file, so the result is every file that reaches it. Three edge sets are used: value edges
(`static` and `dynamic`), all kinds (value and `type`) and `static` only. Each cell is "production files / all graph
files" (the graph also holds test and tool files).

--scc mode. It lists the strongly connected components with more than one file (Tarjan's algorithm, iterative) of
the production files under src/core, for five graphs: the graph as it is, with the edge changes of RC-23, with those
of RC-22, with both, and with the first cut RC-21 names. Each graph is reported twice: over value edges only, and with type edges added. The edge
changes are the ones in CUTS below; each removed edge is printed with the names it imports, so a reader can see that
the whole edge goes. The result says what the import graph would look like; no code was changed and no guard was run.
"""
import json
import pathlib
import sys
from collections import defaultdict, deque

DATA = pathlib.Path(__file__).resolve().parents[2] / "docs/research/2026-12-04-architecture-audit/data"
VALUE = {"static", "dynamic"}
CORE = "src/core/"

# The edge changes each candidate describes in editor-splitability.md: (from, to, kinds removed).
CUTS = {
    "RC-23": {
        # projectDoc.ts takes Binding and ProjectVariable from variableCore.ts and declares Connection itself.
        "remove": [("projectDoc", "variables", {"type"}), ("projectDoc", "connections", {"type"})],
        "add": [("projectDoc", "variableCore", "type")],
    },
    "RC-22": {
        # materialKey leaves projectModel.ts, requestName leaves projectWorktops.ts, and the output functions of
        # projectProfiles.ts (from projectCutlist on, the only users of its projectModel imports) move above the builder.
        "remove": [
            ("projectWorktops", "projectModel", {"static"}),
            ("variables", "projectWorktops", {"static"}),
            ("projectProfiles", "projectModel", {"static", "type"}),
        ],
        "add": [],
    },
    "RC-21": {
        # Only the first cut the candidate names: the removal function that calls pruneConnections moves above the
        # five files. Its second cut point (selection, arrange, groupMove) is left as it is.
        "remove": [("projectMove", "connections", {"static"})],
        "add": [],
    },
}


def load(name):
    return json.loads((DATA / name).read_text())


def production(graph):
    return {n["id"] for n in graph["nodes"] if n.get("scope") == "production"}


def table(paths):
    graph, metrics = load("dependency-graph.json"), load("metrics.json")
    nodes, prod = {n["id"] for n in graph["nodes"]}, production(graph)

    def reverse(kinds):
        r = defaultdict(set)
        for e in graph["edges"]:
            if e["kind"] in kinds and e["to"] in nodes and e["from"] in nodes and e["from"] != e["to"]:
                r[e["to"]].add(e["from"])
        return r

    def closure(r, start):
        seen, queue = {start}, deque([start])
        while queue:
            for y in r[queue.popleft()]:
                if y not in seen:
                    seen.add(y)
                    queue.append(y)
        return seen - {start}

    val, every, static = reverse(VALUE), reverse(VALUE | {"type"}), reverse({"static"})
    print("production files", len(prod), "| all graph files", len(nodes))
    print("path | direct value (prod/all) | transitive value (prod/all) | direct all kinds (prod/all) | "
          "transitive all kinds (prod/all) | transitive static only (prod)")
    for p in [h["path"] for h in metrics["hotspots"][:10]] + paths:
        if p not in nodes:
            print(p, "| not a file of the graph")
            continue
        cell = lambda s: f"{len(s & prod)}/{len(s)}"
        print(p, "|", cell(val[p]), "|", cell(closure(val, p)), "|", cell(every[p]), "|", cell(closure(every, p)),
              "|", len(closure(static, p) & prod))


def components(nodes, edges):
    """Strongly connected components with more than one node (Tarjan, iterative)."""
    out = defaultdict(set)
    for a, b in edges:
        if a in nodes and b in nodes and a != b:
            out[a].add(b)
    index, low, on, stack, found, n = {}, {}, set(), [], [], 0
    for root in sorted(nodes):
        if root in index:
            continue
        work = [(root, iter(sorted(out[root])))]
        index[root] = low[root] = n
        n += 1
        stack.append(root)
        on.add(root)
        while work:
            v, it = work[-1]
            for w in it:
                if w not in index:
                    index[w] = low[w] = n
                    n += 1
                    stack.append(w)
                    on.add(w)
                    work.append((w, iter(sorted(out[w]))))
                    break
                if w in on:
                    low[v] = min(low[v], index[w])
            else:
                work.pop()
                if work:
                    low[work[-1][0]] = min(low[work[-1][0]], low[v])
                if low[v] == index[v]:
                    comp = []
                    while True:
                        w = stack.pop()
                        on.discard(w)
                        comp.append(w)
                        if w == v:
                            break
                    if len(comp) > 1:
                        found.append(sorted(comp))
    return sorted(found, key=lambda c: (-len(c), c))


def scc():
    graph = load("dependency-graph.json")
    nodes = {p for p in production(graph) if p.startswith(CORE)}
    base = [e for e in graph["edges"] if e["from"] in nodes and e["to"] in nodes]
    name = lambda p: p[len(CORE):-3]
    full = lambda s: f"{CORE}{s}.ts"
    print("src/core/design.ts in a component of the graph as it is (type edges counted):",
          any(full("design") in c for c in components(nodes, [(e["from"], e["to"]) for e in base])))
    for label, applied in (("as it is", []), ("RC-23 alone", ["RC-23"]), ("RC-22 alone", ["RC-22"]),
                           ("RC-23 and RC-22", ["RC-23", "RC-22"]), ("RC-21, first cut only", ["RC-21"])):
        edges = list(base)
        print(f"\n== {label}")
        for rc in applied:
            for a, b, kinds in CUTS[rc]["remove"]:
                gone = [e for e in edges if e["from"] == full(a) and e["to"] == full(b) and e["kind"] in kinds]
                for e in gone:
                    print(f"  {rc} removes {a} -> {b} ({e['kind']}: {', '.join(e.get('symbols') or [])})")
                edges = [e for e in edges if e not in gone]
            for a, b, kind in CUTS[rc]["add"]:
                print(f"  {rc} adds {a} -> {b} ({kind})")
                edges.append({"from": full(a), "to": full(b), "kind": kind})
        for title, kinds in (("value edges", VALUE), ("with type edges", VALUE | {"type"})):
            comps = components(nodes, [(e["from"], e["to"]) for e in edges if e["kind"] in kinds])
            sizes = ", ".join(str(len(c)) for c in comps) or "none"
            print(f"  {title}: {len(comps)} component(s) of sizes {sizes}; {sum(len(c) for c in comps)} files")
            for c in comps:
                print("    " + ", ".join(name(p) for p in c))


if __name__ == "__main__":
    if "--scc" in sys.argv[1:]:
        scc()
    else:
        table([a for a in sys.argv[1:] if not a.startswith("--")])
