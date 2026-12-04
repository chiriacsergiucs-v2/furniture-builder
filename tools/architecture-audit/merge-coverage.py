import json,glob,pathlib
A=pathlib.Path('docs/research/2026-12-04-architecture-audit')
p=A/'data/coverage-manifest.json';m=json.loads(p.read_text())
for f in sorted(glob.glob('/tmp/claude-0/s/042823644353/scratchpad/coverage-S2-*.json')):
    for k,v in json.load(open(f)).items():
        if (A/v.split('#')[0]).is_file(): m['analyzed'][k]=v
m['analyzed']=dict(sorted(m['analyzed'].items()))
m['unanalyzed']=[u for u in m['unanalyzed'] if u['path'] not in m['analyzed']]
p.write_text(json.dumps(m,indent=2)+'\n');print(len(m['analyzed']),'analyzed',len(m['unanalyzed']),'unanalyzed')
