# Generator of editor-splitability.md and data/refactoring-candidates.json (batch S3-A and its corrections).
# Run from anywhere: python3 tools/architecture-audit/generators/candidates/gen.py [output directory]
# With no argument it writes into the audit package. The `findings` arrays of the JSON are filled by
# ../findings/gen.py, so run that one after this one. Order of the data: cands_a.py + cands_b.py, then fixc.py
# (review pass 3), then fixc5.py (review pass 5).
import json, re, subprocess, sys, os
from collections import defaultdict, deque, Counter
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
AUD = ROOT + '/docs/research/2026-12-04-architecture-audit/'
OUT = (sys.argv[1].rstrip('/') + '/') if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else AUD
def load_c(name):
    ns = {}
    exec(open(os.path.join(HERE, name)).read(), ns)
    return ns['C']
C = load_c('cands_a.py') + load_c('cands_b.py')
sys.path.insert(0, HERE)
import fixc
import fixc5
fixc.apply(C)
fixc5.apply(C)
m = json.load(open(AUD + 'data/metrics.json'))
g = json.load(open(AUD + 'data/dependency-graph.json'))
inv = {r['path']: r for r in json.load(open(AUD + 'data/file-inventory.json'))}
tm = json.load(open(AUD + 'data/test-map.json'))
F = m['files']
rank = {h['path']: i + 1 for i, h in enumerate(m['hotspots'])}
score = {h['path']: h['score'] for h in m['hotspots']}
nodes = {n['id'] for n in g['nodes']}
prod = {p for p in nodes if inv.get(p, {}).get('kind') == 'production'}
def rev(kinds):
    r = defaultdict(set)
    for e in g['edges']:
        if e['kind'] in kinds and e['to'] in nodes and e['from'] in nodes and e['from'] != e['to']:
            r[e['to']].add(e['from'])
    return r
def closure(r, s):
    seen = {s}; q = deque([s])
    while q:
        x = q.popleft()
        for y in r[x]:
            if y not in seen: seen.add(y); q.append(y)
    seen.discard(s); return seen
VAL = rev({'static', 'dynamic'}); ALL = rev({'static', 'dynamic', 'type'})
def imp(p):
    dv, tv, da, ta = VAL[p], closure(VAL, p), ALL[p], closure(ALL, p)
    return (len(dv & prod), len(tv & prod), len(da & prod), len(ta & prod), len(tv), len(ta))
ntests = lambda p: sum(1 for v in tm['tests'].values() if p in v['protects'])
def nums(p):
    x = F[p]; i = imp(p)
    r = f"hotspot rank {rank[p]} (score {score[p]})" if p in rank else "not in the top 40 hotspots"
    return (f"`{p}`: {x['loc']} lines, cyclomatic max {x.get('cyclomaticMax')}, cognitive max {x.get('cognitiveMax')}, "
            f"longest function {x.get('longestFunction')}, fan-in {x['fanIn']}, fan-out {x['fanOut']}, churn {x.get('churn')}, {r}; "
            f"dependents (production files): {i[0]} direct and {i[1]} transitive by value edges, {i[2]} and {i[3]} with type edges; "
            f"{ntests(p)} importing test files")
out = []
W = out.append
W('''# Editor splitability and refactoring candidates

Stage 3, batch S3-A of the architecture audit ([requirements.md](requirements.md) sections 9, 12 and the coupling
kinds of section 5 that stage 1 did not measure). Audited commit: `ddd58af97be690e57ab149caecd7488cc2e07fe9`
([data/baseline.json](data/baseline.json)). Machine-readable rows: [data/refactoring-candidates.json](data/refactoring-candidates.json),
one per `RC-NN` heading below.

This is a plan. No production file was changed, and no refactoring here is requested work: CLAUDE.md allows a
refactor only when the user asks for one (ADR-016).

## How to read this document

- **Measured** means a number taken from [data/metrics.json](data/metrics.json),
  [data/dependency-graph.json](data/dependency-graph.json), [data/test-map.json](data/test-map.json) or a command
  run in this batch (the command is named where it is used).
- **Verified by reading** means the cited lines were read in this batch. A stage 2 statement that was not re-read is
  attributed to its document.
- **Theoretical** marks anything about run-time behaviour, or about the result of a change, that nobody ran.
- **Judgement** marks the complexity estimates (S, M, L) and every verdict. They are opinions built on the measured
  and read facts beside them.
- Verdicts: **reduces** (the change removes a dependency, a duplicate or a piece of state), **redistributes** (the
  same decisions and couplings end up in more files) and **do-nothing** (leaving it is the better choice now). A
  "redistributes" verdict does not mean "do not do it"; it means the change must be justified by review size,
  conflicts or testability, and not sold as lower complexity.
- "reduces" and "redistributes" say what a change would do; **do-nothing is a recommendation and takes precedence**.
  A candidate whose change would reduce something but is not recommended now is recorded as do-nothing, and its text
  says what it would reduce (RC-21 is the example; the conditions for recommending a cycle cut are stated there).
- **Not evaluated** is not a verdict. Two rows (RC-25, RC-29) cover files whose bodies were not read in this batch.
  The JSON contract has three verdict values, so those rows carry `do-nothing` there, with the words "not evaluated"
  in `verdictReason` and in a `verdictNote` field; in this document they are labelled "not evaluated".
- Proposed file and function names are suggestions and are marked "proposed".

## Candidate selection

Rule (a file or subsystem is a candidate when any line applies):

1. It is in the first ten of `hotspots` in `data/metrics.json` (score = churn × cyclomatic sum).
2. It has 1000 lines or more and holds logic (cyclomatic max above 1; data tables are left out).
3. Its most complex function has a cyclomatic value of 50 or more.
4. It is a member of an import cycle (`cycles` in `data/dependency-graph.json`).
5. `data/state-ownership.json` gives it an issue of mixed classes, duplicated state or state written from another
   layer.
6. A stage 2 document names it as an extraction or consolidation candidate ([architecture-current.md](architecture-current.md)
   section 17, [editor-architecture.md](editor-architecture.md) section 15, [modules/core.md](modules/core.md)
   candidates table and its 2026-12-05 revision, [modules/store.md](modules/store.md) findings,
   [workflow-catalog.md](workflow-catalog.md) cross-flow observations, [code-bloat-audit.md](code-bloat-audit.md)
   oversized components and hooks).

The thresholds in lines 2 and 3 select what to look at. They are not targets: no verdict below is "split because it
is long".

Files selected by lines 1 to 4 (measured; `tests` = test files that import the file; dependents are production
files, by value edges, direct / transitive):

| File | Lines | Cyclomatic max | Longest function | Fan-in | Churn | Hotspot rank | Dependents | Tests | Rule | Candidate |
| ---- | ----- | -------------- | ---------------- | ------ | ----- | ------------ | ---------- | ----- | ---- | --------- |''')
SEL = [
 ('src/ui/Project.tsx', '1, 2', 'RC-02'), ('src/store/designStore.ts', '1, 2, 5', 'RC-11, RC-12, RC-13'),
 ('src/ui/Inspector.tsx', '1, 2', 'RC-01'), ('src/core/design.ts', '1, 2, 3', 'RC-15, RC-16'),
 ('src/viewer/Viewer3D.tsx', '1, 3', 'RC-25'), ('src/ui/Elevation.tsx', '1, 2, 3', 'RC-05'),
 ('src/core/cabinet.ts', '1, 2, 3', 'RC-17'), ('src/viewer/ViewerScene.tsx', '1, 2', 'RC-24'),
 ('src/ui/Dialogs.tsx', '1', 'RC-06'), ('src/core/roomfill.ts', '1, 2', 'RC-29'),
 ('src/core/room.ts', '2, 3', 'RC-18'), ('src/ui/CatalogPage.tsx', '2', 'RC-07'),
 ('src/ui/RoomDrawings.tsx', '2, 3', 'RC-05'), ('src/core/wallfill.ts', '2, 3', 'RC-29'),
 ('src/core/assembly.ts', '2, 3', 'RC-29'), ('src/ui/RunRequests.tsx', '2', 'RC-29'),
 ('src/viewer/AR.tsx', '2', 'RC-29'), ('src/core/projectValidate.ts', '3', 'RC-16'),
 ('src/core/projectTemplate.ts', '3', 'RC-16'), ('src/core/roomFloor.ts', '3', 'RC-29'),
 ('src/ui/shell/EditorWork.tsx', '3, 6', 'RC-03'), ('src/core/frame.ts', '3', 'RC-29'),
 ('src/core/moveTo.ts', '3', 'RC-29'), ('src/ui/MaterialDialog.tsx', '3', 'RC-29'),
 ('src/core/build.ts', '3', 'RC-29'), ('src/core/projectModel.ts', '3, 4', 'RC-22, RC-29'),
 ('src/core/common.ts', '3, 4', 'RC-20'), ('src/core/projectPlace.ts', '4', 'RC-20'), ('src/core/shared.ts', '4', 'RC-20'),
 ('src/core/projectMove.ts', '4', 'RC-21'), ('src/core/connections.ts', '4', 'RC-21'), ('src/core/groupMove.ts', '4', 'RC-21'),
 ('src/core/selection.ts', '4', 'RC-21'), ('src/core/arrange.ts', '4', 'RC-21'),
 ('src/core/projectProfiles.ts', '4', 'RC-22'), ('src/core/projectRuns.ts', '4', 'RC-22'),
 ('src/core/projectWorktops.ts', '4', 'RC-22'), ('src/core/variables.ts', '4', 'RC-22'),
 ('src/core/projectDoc.ts', '6', 'RC-23'),
 ('src/store/uiStore.ts', '5', 'RC-13'), ('src/store/useView.ts', '5, 6', 'RC-14'),
 ('src/ui/shell/SaveStatus.tsx', '5, 6', 'RC-10'), ('src/ui/CanvasEditor.tsx', '6', 'RC-04'),
 ('src/core/types.ts', '6', 'RC-19'), ('src/persist/db.ts', '6', 'RC-28'),
 ('src/viewer/pieceDrag.ts', '6', 'RC-26'), ('src/ui/Wizard.tsx', '6', 'RC-27'), ('src/ui/WizardForm.tsx', '6', 'RC-27'),
]
# completeness of rules 1-3 against the data
r1 = [h['path'] for h in m['hotspots'][:10]]
r2 = [p for p in F if F[p]['loc'] >= 1000 and (F[p].get('cyclomaticMax') or 0) > 1]
r3 = [p for p in F if (F[p].get('cyclomaticMax') or 0) >= 50]
r4 = [p for c in g['cycles'] for p in c]
have = {p for p, _, _ in SEL}
missing = [p for p in set(r1 + r2 + r3 + r4) if p not in have and p not in ('src/ui/Account.tsx', 'src/ui/AccountDialog.tsx')]
assert not missing, missing
for p, rule, rc in SEL:
    x = F[p]; i = imp(p)
    W(f"| `{p}` | {x['loc']} | {x.get('cyclomaticMax')} | {x.get('longestFunction')} | {x['fanIn']} | {x.get('churn')} | {rank.get(p, '–')} | {i[0]} / {i[1]} | {ntests(p)} | {rule} | {rc} |")
acc = [p for p in missing]
W(f'''
Counts behind the rule (measured): {len(r1)} files by line 1, {len(r2)} by line 2, {len(r3)} by line 3, {len(r4)} cycle members
in {len(g['cycles'])} cycles by line 4. Cross-cutting candidates that are not one file come from line 6: the export
error gate (RC-08), "save a new document, then open it" (RC-09), autosave and start-up reopen (RC-10) and the selection
context split between two stores (RC-13).

### Flagged items left out, and why

| Item | Where it was flagged | Why it is not a candidate here |
| ---- | -------------------- | ------------------------------ |
| `src/ui/Account.tsx` and `src/ui/AccountDialog.tsx` (the fourth cycle in `cycles`) | rule line 4 | One of the two edges is a dynamic import (`src/ui/Account.tsx:208`), the other a static import of two names (`src/ui/AccountDialog.tsx:25`): the dialog is loaded lazily by the file it reads from. This is the lazy-loading pattern of the online layer (ADR-126), not a knot to untangle. |
| `packages/i18n` type cycle and `src/viewer/pathtrace.ts` with `src/viewer/pathtraceGpu.ts` | `cyclesWithTypes` | Type-only edges; erased at build. No run-time or extraction consequence was found. |
| `src/ui/info/features.ts`, the i18n tables, the catalog data files | 1000 lines or more | Cyclomatic max 1: data, no logic. |
| `src/ui/App.tsx` | hotspot rank {rank['src/ui/App.tsx']} | {F['src/ui/App.tsx']['loc']} lines; the rank comes from churn {F['src/ui/App.tsx']['churn']} alone. Stage 2 calls it already thin ([editor-architecture.md](editor-architecture.md) section 15, item 4). |
| `src/ui/Output.tsx`, `src/ui/Catalog.tsx`, `src/ui/controls.tsx`, `src/ui/shell/ProjectsPage.tsx`, `src/ui/Shopping.tsx` and the other files ranked 11 to 40 | `hotspots` beyond the first ten | Below every threshold of the rule; `src/ui/Output.tsx`, `src/ui/Shopping.tsx` and `src/ui/shell/ProjectsPage.tsx` take part in RC-08 and RC-09. |
| The seven device-flag modules, `src/store/libraryStore.ts` as a forwarding facade | [code-bloat-audit.md](code-bloat-audit.md) BLOAT-015, BLOAT-024 | Consolidations of repeated lines, owned by the bloat audit; nothing to split. |
| `src/ui/Dialog.tsx` and its `#sheet-slot` lookup | [architecture-current.md](architecture-current.md) section 17 | 215 lines, cyclomatic max 7. The coupling is recorded under Coupling kinds; it is a contract to make explicit, not a file to split. |
| `src/styles.css` | [architecture-current.md](architecture-current.md) section 17 | Not a TypeScript module; no metrics row. Out of this batch's method. |
| `packages/nesting`, `supabase/functions/assistant` | stage 2 module documents | No stage 2 extraction flag; both already sit behind an enforced boundary. |
| Undo and redo written twice, the `inProject` expression repeated | [editor-architecture.md](editor-architecture.md) section 15, item 2 | Small duplicate removals; left to the findings batch. The `inProject` count was re-measured here as 10 declarations (`grep -rn "const inProject" src`), against the 17 copies stage 2 states; the difference was not resolved. |
''')
if acc:
    W('Files that meet lines 1 to 4 and are missing from the table (generator check): ' + ', '.join(f'`{p}`' for p in sorted(acc)) + '\n')

by = Counter(c['verdict'] for c in C)
W('''### Result

| Candidate | Subject | Verdict |
| --------- | ------- | ------- |''')
for c in C:
    W(f"| [{c['id']}](#{c['id'].lower()}) | {c['title']} | {'not evaluated (recorded as do-nothing)' if c.get('label') else c['verdict']} |")
nev = sum(1 for c in C if c.get('label'))
W(f"\nBy verdict: {by['reduces']} reduce, {by['redistributes']} redistribute, {by['do-nothing'] - nev} do nothing, {nev} not evaluated and recorded as do-nothing in the JSON ({len(C)} candidates).\n")
W('''## Candidates

Each candidate lists the fourteen facts of requirement 9, then the verdict with its reason and the weighing against
doing nothing. Fact 10 carries the behaviour-preservation strategy of requirement 12: the existing tests that protect
the code (from `data/test-map.json`), the characterization tests that are missing, and the regression acceptance
criterion. A characterization test is written against the unchanged code, passes before the change starts and passes
unchanged after it.
''')
LABEL = [('cur', '1. Current responsibilities'), ('prop', '2. Proposed responsibilities'), ('_files', '3. Source files and symbols'),
         ('mustMove', '4. Dependencies that must move'), ('mustRemain', '5. Dependencies that must remain'),
         ('iface', '6. Proposed public interfaces'), ('state', '7. State ownership changes'), ('side', '8. Side-effect migration'),
         ('adapters', '9. Compatibility adapters'), ('_tests', '10. Required tests'), ('risks', '11. Risks and limitations'),
         ('complexity', '12. Estimated complexity'), ('deploy', '13. Independently deployable'), ('rollback', '14. Rollback')]
for c in C:
    W(f'<a id="{c["id"].lower()}"></a>\n')
    W(f"### {c['id']} — {c['title']}\n")
    W('Measured: ' + '. '.join(nums(p) for p in c['files'][:3] if p in F) + '.\n')
    for k, lab in LABEL:
        if k == '_files':
            v = 'Files: ' + ', '.join(f'`{p}`' for p in c['files']) + '. Symbols: ' + ', '.join(f'`{s}`' for s in c['symbols']) + '.'
        elif k == '_tests':
            v = f"Protecting today: {c['testsExisting']} Missing: {c['testsMissing']} Regression acceptance: {c['acceptance']}"
        else:
            v = c[k]
        W(f'- **{lab}.** {v}')
    W(f"\n**Verdict: {c.get('label') or c['verdict']}.** {c['reason']}\n")
    W(f"**Against doing nothing.** {c['doNothing']}\n")
W(open(os.path.join(HERE, 'tail.tpl')).read().replace('@@IMPACT@@', '\n'.join(
    f"| {i+1} | `{p}` | {imp(p)[0]} | {imp(p)[1]} | {imp(p)[2]} | {imp(p)[3]} | {imp(p)[4]} | {imp(p)[5]} |" for i, p in enumerate(r1))).replace('@@IMPACT2@@', '\n'.join(
    f"| `{p}` | {F[p]['fanIn']} | {imp(p)[0]} | {imp(p)[1]} | {imp(p)[2]} | {imp(p)[3]} |" for p in ['src/core/types.ts', 'src/core/build.ts', 'src/core/projectPlace.ts', 'src/core/projectMove.ts', 'src/core/projectModel.ts', 'src/persist/db.ts', 'src/store/uiStore.ts', 'src/ui/CanvasEditor.tsx', 'src/store/useView.ts', 'src/ui/shell/EditorWork.tsx', 'src/ui/shell/SaveStatus.tsx'])).replace('@@NPROD@@', str(len(prod))).replace('@@NALL@@', str(len(nodes))))
text = '\n'.join(out) + '\n'
# validate citations and links against the audited commit
CITE = re.compile(r"(?<![\w/.-])((?:src|packages|tests|tools|scripts|supabase|docs|\.github|\.claude)/[\w./@-]+\.\w+):(\d+)")
COMMIT = 'ddd58af97be690e57ab149caecd7488cc2e07fe9'
cache = {}
def lines(p):
    if p not in cache:
        r = subprocess.run(['git', '-C', ROOT, 'show', f'{COMMIT}:{p}'], capture_output=True)
        cache[p] = None if r.returncode else r.stdout.count(b'\n')
    return cache[p]
bad = []
alltext = text + json.dumps(C)
for p, l in set(CITE.findall(alltext)):
    if p.startswith('tools/architecture-audit/') and os.path.exists(os.path.join(ROOT, p)): continue  # the audit's own script: working tree, as check.py does
    n = lines(p)
    if n is None or int(l) > n or int(l) < 1: bad.append((p, l, n))
for p in {p for c in C for p in c['files']}:
    if lines(p) is None: bad.append((p, 'file', None))
for mm in re.finditer(r'\]\(([^)#]+)(#[^)]*)?\)', text):
    if not os.path.exists(AUD + mm.group(1)) and mm.group(1) != 'data/refactoring-candidates.json': bad.append((mm.group(1), 'link', None))
print('citations', len(set(CITE.findall(text))), 'bad', bad)
rows = []
for c in C:
    rows.append({
        'id': c['id'], 'title': re.sub('`', '', c['title']), 'files': c['files'], 'symbols': c['symbols'],
        'currentResponsibilities': c['cur'], 'proposedResponsibilities': c['prop'],
        'mustMove': c['mustMove'], 'mustRemain': c['mustRemain'], 'publicInterface': c['iface'],
        'stateChanges': c['state'], 'sideEffects': c['side'], 'adapters': c['adapters'],
        'requiredTests': f"Protecting today: {c['testsExisting']} Missing: {c['testsMissing']} Regression acceptance: {c['acceptance']}",
        'risks': c['risks'], 'complexity': c['complexity'], 'independentlyDeployable': c['deploy'], 'rollback': c['rollback'],
        'verdict': c['verdict'], 'verdictReason': c['reason'], 'doNothingWeighed': c['doNothing'], 'findings': [],
    })
    if c.get('label'): rows[-1]['verdictNote'] = 'not evaluated (body not read)'
for r in rows:
    for k, v in r.items():
        assert v not in ('', None) and (k == 'findings' or v != []), (r['id'], k)
if not bad or '--force' in sys.argv:
    open(OUT + 'editor-splitability.md', 'w').write(text)
    json.dump(rows, open(OUT + 'data/refactoring-candidates.json', 'w'), indent=2, ensure_ascii=False); open(OUT + 'data/refactoring-candidates.json', 'a').write('\n')
    print('written', len(rows), Counter(r['verdict'] for r in rows), len(text.split('\n')), 'lines')
