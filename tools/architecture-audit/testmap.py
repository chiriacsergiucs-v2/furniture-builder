#!/usr/bin/env python3
"""Recompute the mechanical fields of the audit's test map from the baseline commit (standard library only).

Usage, from the repository root:
  python3 -I tools/architecture-audit/testmap.py            compare and print the numbers; nothing is written
  python3 -I tools/architecture-audit/testmap.py --write    also rewrite data/test-map.json

Every source file is read from the baseline commit of data/baseline.json through `git ls-tree` and `git show`, never
from the working tree. The output depends only on that commit and on the hand-written fields of the map.

Recomputed per test file (`*.test.ts` / `*.test.tsx`):
  lines     newline count of the file, the number `git show <commit>:<path> | wc -l` prints
  helpers   non-production, non-test source files the test imports
  mocks     production modules replaced whole by `vi.mock` / `vi.doMock` (no `importActual` of the same module)
  protects  production files the test names in an import, `export … from`, `import()`, `import('…')` type,
            `vi.importActual` or a partial `vi.mock`, plus the production files its helpers import, minus `mocks`,
            plus the hand-written `reads`
Recomputed for the whole map:
  untestedProduction, untestedProductionDetail (path, lines, reach), pythonTests (path, lines, `def test_` count)
Never touched: `type`, `behaviour`, `project`, `cases`, `tags`, `reads`, `method`, `hardToTest`. `reach` is not
derived here: it is kept from the existing detail entry of the same path, and the script stops if a path has none.

Specifiers are found with regular expressions, not a parser. A relative specifier resolves against the importing
file; `@furniture-builder/<name>[/<subpath>]` resolves through the `exports` of `packages/<name>/package.json`,
including patterns with one `*`. "Production" is every `.ts` / `.tsx` file under `src/`, `packages/*/src/` and
`supabase/functions/` that is not a `.d.ts` or a test file.
"""
import json
import pathlib
import posixpath
import re
import subprocess
import sys
from collections import Counter

ROOT = pathlib.Path(__file__).resolve().parents[2]
AUDIT = ROOT / "docs/research/2026-12-04-architecture-audit"
MAP = AUDIT / "data/test-map.json"
SCOPE = "@furniture-builder/"
TEST = re.compile(r"\.test\.tsx?$")
PRODUCTION = re.compile(r"^(src|packages/[^/]+/src|supabase/functions)/.*\.tsx?$")
PYTHON_TEST = re.compile(r"^(scripts|tools/catalog)/test_[^/]*\.py$")
EXTENSIONS = ("", ".ts", ".tsx", ".mjs", ".js", "/index.ts", "/index.tsx")
Q = r"""['"]([^'"\n]+)['"]"""
# A statement: the line starts with import, export, "}" or from, so code quoted inside a string is not counted.
STATEMENT = re.compile(r"^[ \t]*(?:import\b|export\b|\}|from\b)[^'\"\n]*?(?:\bfrom\s*|\bimport\s*)" + Q, re.M)
DYNAMIC = re.compile(r"\bimport\(\s*" + Q + r"|\bimportActual\s*(?:<[^()]*(?:\([^()]*\)[^()]*)*>)?\s*\(\s*" + Q)
MOCK = re.compile(r"\bvi\.(?:mock|doMock)\(\s*" + Q)
# A mock that keeps the real module: its factory takes the original as a parameter or calls importActual, or the
# second argument is { spy: true }.
PARTIAL = re.compile(r"\bimport(?:Actual|Original)\b|^[^,]*,\s*(?:async\s*)?\(\s*\w|^[^,]*,\s*\{\s*spy:\s*true")


def call(text, start):
    """The text of the call that opens at the first "(" after start, by bracket depth (quotes are not parsed)."""
    depth = 0
    for i in range(text.index("(", start), len(text)):
        depth += {"(": 1, ")": -1}.get(text[i], 0)
        if depth == 0:
            return text[start : i + 1]
    return text[start:]


def git(*args):
    return subprocess.run(["git", "-C", str(ROOT), *args], check=True, capture_output=True).stdout


def main():
    write = "--write" in sys.argv[1:]
    commit = json.loads((AUDIT / "data/baseline.json").read_text())["commit"]
    tree = git("ls-tree", "-r", "--name-only", commit).decode().splitlines()
    tracked = set(tree)
    cache = {}

    def show(path):
        if path not in cache:
            cache[path] = git("show", f"{commit}:{path}")
        return cache[path]

    def lines(path):
        return show(path).count(b"\n")

    production = sorted(p for p in tree if PRODUCTION.match(p) and not p.endswith(".d.ts") and not TEST.search(p))
    is_production = set(production)
    tests = sorted(p for p in tree if TEST.search(p))

    exports = {}
    for p in tree:
        m = re.match(r"^(packages/[^/]+)/package\.json$", p)
        if m:
            pkg = json.loads(show(p))
            exp = pkg.get("exports") or {}
            exports[pkg["name"]] = (m.group(1), {".": exp} if isinstance(exp, str) else exp)

    def pick(base):
        for ext in EXTENSIONS:
            if base + ext in tracked:
                return base + ext
        if base.endswith(".js") and base[:-3] + ".ts" in tracked:
            return base[:-3] + ".ts"
        return None

    def resolve(spec, importer):
        spec = spec.split("?")[0]
        if spec.startswith("."):
            return pick(posixpath.normpath(posixpath.join(posixpath.dirname(importer), spec)))
        if not spec.startswith(SCOPE):
            return None
        parts = spec.split("/")
        name, sub = "/".join(parts[:2]), "./" + "/".join(parts[2:]) if parts[2:] else "."
        if name not in exports:
            return None
        folder, table = exports[name]
        for key, target in table.items():
            if not isinstance(target, str):
                continue
            if key == sub:
                return pick(posixpath.normpath(posixpath.join(folder, target)))
            if "*" in key:
                head, tail = key.split("*")
                if sub.startswith(head) and sub.endswith(tail) and len(sub) > len(head) + len(tail):
                    star = sub[len(head) : len(sub) - len(tail)]
                    return pick(posixpath.normpath(posixpath.join(folder, target.replace("*", star))))
        return None

    def imports(path):
        """(resolved import targets, modules mocked whole) of one file."""
        text = show(path).decode("utf-8", "replace")
        found = [*STATEMENT.finditer(text), *DYNAMIC.finditer(text)]
        named = {resolve(s, path) for m in found for s in m.groups() if s}
        whole = set()
        for m in MOCK.finditer(text):
            target = resolve(m.group(1), path)
            if not target:
                continue
            if PARTIAL.search(call(text, m.start())):
                named.add(target)
            else:
                whole.add(target)
        return {p for p in named if p}, whole

    data = json.loads(MAP.read_text())
    entries = data["tests"]
    if sorted(entries) != tests:
        sys.exit("testmap: the keys of tests are not the test files of the baseline commit")

    changed, direct_importers, mocked_whole = Counter(), Counter(), set()
    for path in tests:
        entry = entries[path]
        direct, whole = imports(path)
        helpers = sorted(p for p in direct if p not in is_production and not TEST.search(p))
        protects = {p for p in direct if p in is_production}
        direct_importers.update(protects - whole)
        for helper in helpers:
            via, helper_whole = imports(helper)
            protects |= {p for p in via if p in is_production}
            whole |= helper_whole
        mocks = sorted(p for p in whole if p in is_production)
        mocked_whole.update(mocks)
        kept = {p for p in entry["protects"] if p not in is_production or p in entry.get("reads", [])}
        protects = sorted((protects - set(mocks)) | kept)
        new = {"protects": protects, "lines": lines(path), "helpers": helpers, "mocks": mocks}
        for key, value in new.items():
            if entry.get(key) != value:
                changed[key] += 1
                if key != "lines":
                    old = entry.get(key) or []
                    gone, come = sorted(set(old) - set(value)), sorted(set(value) - set(old))
                    print(f"  {path}: {key} -{gone} +{come}")
                entry[key] = value

    protected = {p for e in entries.values() for p in e["protects"]}
    untested = [p for p in production if p not in protected]
    reach = {d["path"]: d["reach"] for d in data.get("untestedProductionDetail", [])}
    missing = [p for p in untested if p not in reach]
    if missing:
        sys.exit(f"testmap: no reach recorded for {missing}; classify by hand in untestedProductionDetail")
    detail = [{"path": p, "lines": lines(p), "reach": reach[p]} for p in untested]
    detail.sort(key=lambda d: (-d["lines"], d["path"]))
    python_tests = [
        {"path": p, "lines": lines(p), "cases": len(re.findall(rb"^\s*def test_", show(p), re.M))}
        for p in tree
        if PYTHON_TEST.match(p)
    ]
    for key, value in (
        ("untestedProduction", untested),
        ("untestedProductionDetail", detail),
        ("pythonTests", python_tests),
    ):
        if data.get(key) != value:
            changed[key] += 1
            data[key] = value

    print("changed fields:", dict(changed) or "none")
    print(f"test files {len(tests)}, lines {sum(e['lines'] for e in entries.values())}", end="")
    print(f", it sites {sum(e['cases'] for e in entries.values())}")
    by_type = {}
    for e in entries.values():
        by_type.setdefault(e["type"], Counter()).update(files=1, lines=e["lines"], cases=e["cases"])
    for kind, c in sorted(by_type.items(), key=lambda kv: (-kv[1]["files"], -kv[1]["lines"])):
        print(f"  {kind}: {c['files']} files, {c['lines']} lines, {c['cases']} it sites")
    total = sum(lines(p) for p in production)
    print(f"production files {len(production)}, lines {total}")
    print(f"no direct test import: {len(untested)} files, {sum(d['lines'] for d in detail)} lines")
    print("  reach:", dict(Counter(d["reach"] for d in detail)))
    area = lambda p: "/".join(p.split("/")[:2])  # noqa: E731
    files, bare, size = Counter(map(area, production)), Counter(map(area, untested)), Counter()
    for d in detail:
        size[area(d["path"])] += d["lines"]
    for a in sorted(files, key=lambda a: (-size[a], a)):
        print(f"  {a}: {bare[a]} / {files[a]}, {size[a]} lines")
    print("  largest:", ", ".join(f"{d['path']} ({d['lines']})" for d in detail[:15]))
    print("  of them mocked whole by a test:", ", ".join(p for p in untested if p in mocked_whole) or "none")
    importers = Counter(p for e in entries.values() for p in e["protects"])
    for p in ("src/core/design.ts", "src/core/project.ts", "src/core/build.ts", "src/store/designStore.ts"):
        print(f"test files with {p} in protects: {importers[p]} (imported by the test file itself: {direct_importers[p]})")
    print(f"python unit tests: {len(python_tests)} files, {sum(t['lines'] for t in python_tests)} lines", end="")
    print(f", {sum(t['cases'] for t in python_tests)} test methods")

    if write:
        MAP.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
        print("wrote", MAP.relative_to(ROOT))


if __name__ == "__main__":
    main()
