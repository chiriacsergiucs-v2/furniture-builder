# Generator of findings-register.md and data/findings.json (batch S3-C and its corrections), and of the `findings`
# arrays of data/refactoring-candidates.json. Run after ../candidates/gen.py:
#   python3 tools/architecture-audit/generators/findings/gen.py [package directory]
# With no argument it writes into the audit package. Order of the data: f1.py, f2.py, f3.py, then fix3.py (review
# pass 3), fix4.py (review pass 4), fix5.py (review pass 5).
import json, sys, subprocess, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from f3 import F
import fix3
import fix4
import fix5
REPO = pathlib.Path(__file__).resolve().parents[4]
PKG = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else REPO / 'docs/research/2026-12-04-architecture-audit'
BASE = 'ddd58af97be690e57ab149caecd7488cc2e07fe9'
W = dict(maintainability=.25, complexity=.20, testability=.20, coupling=.15, bloat=.10, performance=.10)
KEYS = list(W)
SEV = {'critical': 0, 'high': 1, 'medium': 2, 'low': 3}

by0 = {f['id']: f for f in F}
by0['AUD-022']['rc'] = []
# nested backticks in two evidence notes
for f in F:
    f['evidence'] = [(a, b, c, d.replace('`id: `${item.id}:${p.id}``', 'the id is the item id, a colon, then the panel id')) for a, b, c, d in f['evidence']]

# every evidence line exists at the baseline
tree = set(subprocess.run(['git', '-C', str(REPO), 'ls-tree', '-r', '--name-only', BASE], capture_output=True, text=True).stdout.split('\n'))
nl = {}
def lines(p):
    if p not in nl:
        nl[p] = subprocess.run(['git', '-C', str(REPO), 'show', f'{BASE}:{p}'], capture_output=True, text=True).stdout.count('\n') + 1
    return nl[p]
fix3.apply(F)
fix4.apply(F)
fix5.apply(F)
ids = [f['id'] for f in F]
assert len(ids) == len(set(ids))
for f in F:
    for (p, l, s, n) in f['evidence']:
        assert p in tree, (f['id'], p)
        assert l <= lines(p), (f['id'], p, l)
    for d in f['dependsOn']:
        assert d in ids, (f['id'], d)
    assert f['severity'] in SEV and f['confidence'] in ('high', 'medium', 'low')
    assert f['effort'] in ('S', 'M', 'L', 'XL') and f['migrationRisk'] in ('low', 'medium', 'high')

out = []
for f in F:
    sc = dict(zip(KEYS, f['scores']))
    sc['total'] = round(sum(sc[k] * W[k] for k in KEYS), 2)
    f['_sc'] = sc
    out.append({
        'id': f['id'], 'title': f['title'], 'severity': f['severity'], 'confidence': f['confidence'],
        'confidenceBasis': f['confidenceBasis'],
        'evidence': [dict(file=p, line=l, **({'symbol': s} if s else {}), note=n) for (p, l, s, n) in f['evidence']],
        'rootCause': f['rootCause'], 'affectedFunctionality': f['affectedFunctionality'],
        'consequences': f['consequences'], 'recommendation': f['recommendation'], 'alternatives': f['alternatives'],
        'effort': f['effort'], 'migrationRisk': f['migrationRisk'], 'expectedBenefit': f['expectedBenefit'],
        'testing': f['testing'], 'dependsOn': f['dependsOn'],
        'relatedCandidates': f['rc'], 'relatedDecisions': f['ad'],
        'scores': sc, 'scoreBasis': 'judgement', 'scoreReasoning': f['scoreReasoning'],
    })
(PKG / 'data/findings.json').write_text(json.dumps(out, indent=2, ensure_ascii=False) + '\n')

ranked = sorted(F, key=lambda f: (-f['_sc']['total'], SEV[f['severity']], f['id']))
rank = {f['id']: i + 1 for i, f in enumerate(ranked)}
count = {s: sum(1 for f in F if f['severity'] == s) for s in SEV}

RC_MAP = {
 'RC-01': ['AUD-027', 'AUD-020'], 'RC-02': ['AUD-027', 'AUD-010', 'AUD-020'], 'RC-03': ['AUD-027', 'AUD-011', 'AUD-020', 'AUD-025'],
 'RC-04': ['AUD-011'], 'RC-05': [], 'RC-06': ['AUD-010'], 'RC-07': ['AUD-027', 'AUD-025'], 'RC-08': ['AUD-014', 'AUD-030'],
 'RC-09': ['AUD-015', 'AUD-034'], 'RC-10': ['AUD-001', 'AUD-002', 'AUD-020'], 'RC-11': ['AUD-003'], 'RC-12': ['AUD-005'],
 'RC-13': ['AUD-029'], 'RC-14': ['AUD-004'], 'RC-15': ['AUD-028', 'AUD-035'], 'RC-16': ['AUD-028'],
 'RC-17': ['AUD-028', 'AUD-023'], 'RC-18': ['AUD-028'], 'RC-19': [], 'RC-20': ['AUD-008'], 'RC-21': ['AUD-008'],
 'RC-22': ['AUD-008'], 'RC-23': ['AUD-008'], 'RC-24': ['AUD-016'], 'RC-25': [], 'RC-26': ['AUD-016'],
 'RC-27': ['AUD-025', 'AUD-021'], 'RC-28': ['AUD-031'], 'RC-29': [],
}
RC_NOTE = {
 'RC-04': 'do-nothing for the file; only its lens test serves AUD-011',
 'RC-05': 'do-nothing; no finding (see Not findings): no proof of equivalence in CI (ADR-015; see Retired ids)',
 'RC-12': 'do-nothing for the structure; its golden is the correction of AUD-005',
 'RC-14': 'do-nothing; the invariant test of AUD-004 is beside it',
 'RC-19': 'do-nothing; no finding', 'RC-20': 'do-nothing; named in AUD-008 as left alone',
 'RC-21': 'do-nothing; named in AUD-008 as left alone',
 'RC-24': 'do-nothing for the file; the contract text is AUD-016', 'RC-25': 'not evaluated (body not read), recorded as do-nothing; no finding',
 'RC-26': 'do-nothing; holds the two inline edits of AUD-016',
 'RC-28': 'do-nothing for the file; the pin test of AUD-031 is beside it', 'RC-29': 'not evaluated (bodies not read), recorded as do-nothing; no finding',
}
AD_MAP = {
 'AD-01': ['AUD-009'], 'AD-02': ['AUD-010'], 'AD-03': ['AUD-008', 'AUD-035'], 'AD-04': ['AUD-008'], 'AD-05': ['AUD-007'],
 'AD-06': ['AUD-015', 'AUD-034'], 'AD-07': ['AUD-001', 'AUD-002'], 'AD-08': ['AUD-029'], 'AD-09': ['AUD-004', 'AUD-005'],
 'AD-10': ['AUD-003', 'AUD-005', 'AUD-032'], 'AD-11': ['AUD-027', 'AUD-011', 'AUD-018'], 'AD-12': ['AUD-014'], 'AD-13': ['AUD-012'],
 'AD-14': ['AUD-016'], 'AD-15': [], 'AD-16': ['AUD-020', 'AUD-021', 'AUD-023', 'AUD-024', 'AUD-011', 'AUD-017', 'AUD-031'],
 'AD-17': ['AUD-025', 'AUD-021'], 'AD-18': ['AUD-028'], 'AD-19': ['AUD-026', 'AUD-016', 'AUD-011'],
}
by0x = {f['id']: f for f in F}
# consistency: each finding's rc/ad lists agree with the maps, in both directions
for f in F:
    for r in f['rc']: assert f['id'] in RC_MAP[r], (f['id'], r)
    for a in f['ad']: assert f['id'] in AD_MAP[a], (f['id'], a)
for r, fs in RC_MAP.items():
    for x in fs: assert x in ids and r in by0x[x]['rc'], (r, x)
for a, fs in AD_MAP.items():
    for x in fs: assert x in ids and a in by0x[x]['ad'], (a, x)

# refactoring-candidates.json: only the findings arrays
cp = PKG / 'data/refactoring-candidates.json'
cands = json.loads(cp.read_text())
for c in cands:
    c['findings'] = RC_MAP[c['id']]
cp.write_text(json.dumps(cands, indent=2, ensure_ascii=False) + '\n')

def join(xs): return ', '.join(xs) if xs else 'none'
by = {f['id']: f for f in F}
md = []
A = md.append
A(open(pathlib.Path(__file__).parent / 'head.tpl').read().replace('{N}', str(len(F))).replace('{LAST}', F[-1]['id']).replace('{CRIT}', str(count['critical'])).replace('{HIGH}', str(count['high'])).replace('{MED}', str(count['medium'])).replace('{LOW}', str(count['low'])))
A('## Ranked summary\n')
A('Rank is by `total` (highest first); ties are broken by severity, then by id. The total is a judgement of the benefit of the correction on the six weighted dimensions; it is not an order of urgency. **Why rank is not urgency:** the six dimensions reward structural benefit, so a wide clean-up or a correction that touches many dimensions scores above a small local fix, even when the small fix is the one a user could notice (AUD-001, the only defect on the save path a user could see, is at rank ' + str(rank['AUD-001']) + ' of ' + str(len(F)) + '). Read the severity column for urgency: the high findings are ' + ' and '.join(f['id'] for f in F if f['severity'] == 'high') + '.\n')
A('| Rank | Id | Title | Severity | Confidence | Total | Effort | Migration risk | RC | AD |')
A('| ---: | -- | ----- | -------- | ---------- | ----: | ------ | -------------- | -- | -- |')
for f in ranked:
    A(f"| {rank[f['id']]} | [{f['id']}](#{f['id'].lower()}) | {f['title'].replace('|', '/')} | {f['severity']} | {f['confidence']} | {f['_sc']['total']:.2f} | {f['effort']} | {f['migrationRisk']} | {join(f['rc'])} | {join(f['ad'])} |")
A('')
A('Scores per dimension (judgement, 0 to 10; see Method):\n')
A('| Id | Maintainability (25%) | Complexity (20%) | Testability (20%) | Coupling (15%) | Bloat (10%) | Performance (10%) | Total |')
A('| -- | --: | --: | --: | --: | --: | --: | --: |')
for f in ranked:
    s = f['_sc']
    A(f"| {f['id']} | {s['maintainability']} | {s['complexity']} | {s['testability']} | {s['coupling']} | {s['bloat']} | {s['performance']} | {s['total']:.2f} |")
A('')
A('## Findings\n')
for f in F:
    s = f['_sc']
    A(f"### {f['id']}\n")
    A(f"**{f['title']}**\n")
    A(f"Rank {rank[f['id']]} of {len(F)}. Candidates: {join(f['rc'])}. Decisions: {join(f['ad'])}.\n")
    A(f"1. **Severity:** {f['severity']}.")
    A(f"2. **Confidence:** {f['confidence']}. {f['confidenceBasis']}")
    A('3. **Evidence** (each line read at the baseline in this batch unless the confidence note says otherwise):')
    for (p, l, sym, n) in f['evidence']:
        cite = f"`{p}:{l}`"
        A(f"   - {cite}{' (`' + sym + '`)' if sym else ''}: {n}")
    files = []
    for (p, l, sym, n) in f['evidence']:
        if p not in files: files.append(p)
    syms = []
    for (p, l, sym, n) in f['evidence']:
        if sym and sym not in syms: syms.append(sym)
    A(f"4. **Files and symbols:** {', '.join('`' + p + '`' for p in files)}. Symbols: {', '.join('`' + x + '`' for x in syms) if syms else 'none named (module-level statements)'}.")
    A(f"5. **Root cause:** {f['rootCause']}")
    A(f"6. **Affected functionality:** {f['affectedFunctionality']}")
    A(f"7. **Architectural consequences:** {f['consequences']}")
    A(f"8. **Recommended correction:** {f['recommendation']}")
    A(f"9. **Alternatives:** {f['alternatives']}")
    A(f"10. **Effort:** {f['effort']}.")
    A(f"11. **Migration risk:** {f['migrationRisk']}.")
    A(f"12. **Expected benefit:** {f['expectedBenefit']}")
    A(f"13. **Testing requirements:** {f['testing']}")
    A(f"14. **Depends on:** {join(f['dependsOn'])}.")
    A('')
    A(f"Scores (judgement): maintainability {s['maintainability']}, complexity {s['complexity']}, testability {s['testability']}, coupling {s['coupling']}, bloat {s['bloat']}, performance {s['performance']}; total {s['total']:.2f}. {f['scoreReasoning']}\n")
A(open(pathlib.Path(__file__).parent / 'tail.tpl').read())
A('## Cross-references\n')
A('### Candidate to finding (RC → AUD)\n')
A('The same lists are the `findings` arrays of [data/refactoring-candidates.json](data/refactoring-candidates.json). A do-nothing candidate lists a finding only when a test or a text that the candidate itself names is part of that finding\'s correction.\n')
A('| Candidate | Verdict | Findings | Note |')
A('| --------- | ------- | -------- | ---- |')
for c in cands:
    A(f"| {c['id']} | {c['verdict']} | {join(RC_MAP[c['id']])} | {RC_NOTE.get(c['id'], '')} |")
A('')
A('### Decision to finding (AD → AUD)\n')
A('| Decision | Findings |')
A('| -------- | -------- |')
for a in sorted(AD_MAP):
    A(f"| {a} | {join(AD_MAP[a])} |")
A('')
norc = [f['id'] for f in F if not f['rc']]
noad = [f['id'] for f in F if not f['ad']]
A(f"Findings with no candidate: {join(norc)}. Findings with no decision: {join(noad)}. These are corrections the earlier batches did not propose; the roadmap batch decides whether each becomes a unit. Decisions with no finding: {join(sorted(a for a in AD_MAP if not AD_MAP[a]))}. Checked in both directions by the generator of this file: a finding lists a candidate or decision exactly when that candidate or decision lists the finding.\n")
(PKG / 'findings-register.md').write_text('\n'.join(md))
print(len(F), count)
for f in ranked[:10]: print(rank[f['id']], f['id'], f['severity'], f['_sc']['total'], f['title'][:90])
