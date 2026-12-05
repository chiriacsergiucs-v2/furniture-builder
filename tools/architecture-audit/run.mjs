#!/usr/bin/env node
// Stage 1 data of the architecture audit (goal: goals/architecture-audit.md, batch S1-A; shapes: CONTRACTS.md).
//
//   node tools/architecture-audit/run.mjs               write the six data files
//   node tools/architecture-audit/run.mjs --verify      regenerate in memory, exit 1 and name each file that differs
//   node tools/architecture-audit/run.mjs --with-build  also run `pnpm build` and `pnpm dups` and store their numbers
//   node tools/architecture-audit/run.mjs --with-history  recompute churn from the history this clone holds
//
// Everything except three sections of metrics.json is derived from the audited commit through git (the tree,
// `git cat-file`, `git log`), never from the working tree, and is deterministic: sorted keys, sorted arrays, no clock.
// The commit is resolved once (`git rev-parse origin/main`) and then reused from data/baseline.json.
//
// The three environment sections of metrics.json are `tools` (versions of node, typescript and git on the machine
// that ran the script), `bundle` (chunk sizes read from dist/ after `pnpm build`) and `duplication` (the output of
// `pnpm dups`). They depend on the machine and the working tree, so they are measured only by an explicit run
// (`tools` on every writing run, the other two with --with-build), stored, and carried over unchanged by later runs.
// --verify compares the git-derived parts only and takes these three sections from the stored file.
// Churn is a fourth environment section: it depends on how much history the clone holds (a shallow clone sees only
// part of it). The per-file `churn`, `churnAdded` and `churnDeleted`, the `hotspots` built from them and the window
// they came from (`method.history`: commits reachable, oldest commit date, shallow or not) are measured on the first
// run and with --with-history, stored, and carried over by later runs; --verify takes them from the stored file.
// `--verify --with-history` together recompute churn from this clone's history and compare it too.
// The `analyzed` map of coverage-manifest.json is written by stages 2 and 3 and is also carried over, not verified.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { gzipSync } from 'node:zlib';
import ts from 'typescript';
import {
  METHOD,
  collectFunctions,
  collectImports,
  collectSymbols,
  logicalLines,
  parse,
} from './ast.mjs';
import { classify, ext, isBinaryExt, isProduction, isSupportScript } from './classify.mjs';
import { REPO, churn, git, listTree, readBlobs } from './git.mjs';
import { GRAPH_METHOD, cyclesOf, depths, expandGlob, makeResolver } from './graph.mjs';

const DATA = join(REPO, 'docs/research/2026-12-04-architecture-audit/data');
const AUDIT_DATE = '2026-12-04'; // the date of the audit request (goals/architecture-audit.md), not the clock
const SCRIPT_VERSION = '1';
const flags = new Set(process.argv.slice(2));
for (const f of flags)
  if (!['--verify', '--with-build', '--with-history'].includes(f)) {
    console.error(`unknown flag ${f}; usage: run.mjs [--verify] [--with-build] [--with-history]`);
    process.exit(2);
  }

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const sortKeys = (v) =>
  Array.isArray(v)
    ? v.map(sortKeys)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, sortKeys(v[k])]),
        )
      : v;
const serialise = (v) => `${JSON.stringify(sortKeys(v), null, 2)}\n`;
const readStored = (name) =>
  existsSync(join(DATA, name)) ? JSON.parse(readFileSync(join(DATA, name), 'utf8')) : null;
const countLines = (text) =>
  text.length === 0 ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0);

// ---- baseline ------------------------------------------------------------------------------------------------
const storedBaseline = readStored('baseline.json');
const baseline = storedBaseline ?? {
  commit: git(['rev-parse', 'origin/main']).toString().trim(),
  branch: 'main',
  date: AUDIT_DATE,
};
const { commit } = baseline;

// ---- tree and contents ---------------------------------------------------------------------------------------
const tree = listTree(commit);
const treeSet = new Set(tree.map((f) => f.path));
const blobs = readBlobs(
  commit,
  tree.filter((f) => !isBinaryExt(f.path)).map((f) => f.path),
);
const textOf = new Map();
for (const [path, buf] of blobs) if (!buf.includes(0)) textOf.set(path, buf.toString('utf8'));

// ---- file inventory ------------------------------------------------------------------------------------------
const inventory = tree.map(({ path, bytes }) => {
  const row = classify(path);
  const text = textOf.get(path);
  if (text === undefined && !isBinaryExt(path))
    row.exclusionReason = `binary content; ${row.exclusionReason}`;
  return { ...row, bytes, loc: text === undefined ? null : countLines(text) };
});
const rowOf = new Map(inventory.map((r) => [r.path, r]));
const production = inventory.filter((r) => isProduction(r.path)).map((r) => r.path);
const support = inventory
  .filter((r) => isSupportScript(r.path) && textOf.has(r.path))
  .map((r) => r.path);
const scopeOf = (path) => {
  if (isProduction(path)) return 'production';
  const kind = rowOf.get(path).kind;
  return kind === 'test' || kind === 'fixture' ? 'test' : kind === 'tool' ? 'tool' : 'config';
};

// ---- parse ---------------------------------------------------------------------------------------------------
const nodeIds = [...production, ...support].sort(cmp);
const nodeSet = new Set(nodeIds);
const sources = new Map(nodeIds.map((p) => [p, parse(p, textOf.get(p))]));

const symbols = {};
for (const p of production) symbols[p] = collectSymbols(sources.get(p));

// ---- dependency graph ----------------------------------------------------------------------------------------
const packageExports = new Map();
for (const { path } of tree) {
  const m = /^(packages\/[^/]+)\/package\.json$/.exec(path);
  if (!m) continue;
  const pkg = JSON.parse(textOf.get(path));
  if (pkg.name && pkg.exports)
    packageExports.set(pkg.name, {
      dir: m[1],
      exports: typeof pkg.exports === 'string' ? { '.': pkg.exports } : pkg.exports,
    });
}
const resolve = makeResolver(treeSet, packageExports);
const edgeMap = new Map();
const unresolved = [];
const globs = [];
const nonLiteralDynamicImports = [];
const addEdge = (from, to, kind, target, rec, via) => {
  const key = `${from}\0${to}\0${kind}`;
  const e = edgeMap.get(key) ?? {
    from,
    to,
    kind,
    target,
    symbols: new Set(),
    line: rec.line,
    via: new Set(),
  };
  for (const s of rec.symbols) e.symbols.add(s);
  e.line = Math.min(e.line, rec.line);
  for (const v of via) if (v) e.via.add(v);
  edgeMap.set(key, e);
};
for (const from of nodeIds) {
  const found = collectImports(sources.get(from));
  for (const rec of found.records) {
    const r = resolve(from, rec.spec);
    if (r.unresolved)
      unresolved.push({
        from,
        line: rec.line,
        specifier: rec.spec,
        kind: rec.kind,
        ...(rec.via ? { via: rec.via } : {}),
      });
    else if (r.external) addEdge(from, r.external, rec.kind, 'external', rec, [rec.via]);
    else
      addEdge(from, r.to, rec.kind, nodeSet.has(r.to) ? 'file' : 'resource', rec, [
        rec.via,
        r.query,
      ]);
  }
  for (const g of found.globs) {
    const matches = expandGlob(from, g.patterns, treeSet);
    globs.push({
      from,
      line: g.line,
      patterns: g.patterns,
      eager: g.eager,
      matches: matches.length,
    });
    for (const to of matches)
      addEdge(
        from,
        to,
        g.eager ? 'static' : 'dynamic',
        nodeSet.has(to) ? 'file' : 'resource',
        { symbols: ['*'], line: g.line },
        ['glob'],
      );
  }
  for (const n of found.nonLiteral) nonLiteralDynamicImports.push({ from, ...n });
}
const edges = [...edgeMap.values()]
  .map((e) => ({
    from: e.from,
    to: e.to,
    kind: e.kind,
    target: e.target,
    symbols: [...e.symbols].sort(cmp),
    line: e.line,
    ...(e.via.size ? { via: [...e.via].sort(cmp) } : {}),
  }))
  .sort((a, b) => cmp(a.from, b.from) || cmp(a.to, b.to) || cmp(a.kind, b.kind));

const isProd = (id) => nodeSet.has(id) && isProduction(id);
const sets = () => new Map(nodeIds.map((id) => [id, new Set()]));
const [inAll, inValue, inTests, outAll, outValue, outExternal] = [
  sets(),
  sets(),
  sets(),
  sets(),
  sets(),
  sets(),
];
for (const e of edges) {
  if (e.target === 'external') outExternal.get(e.from).add(e.to);
  if (e.target !== 'file' || e.from === e.to) continue;
  const value = e.kind !== 'type';
  outAll.get(e.from).add(e.to);
  if (value) outValue.get(e.from).add(e.to);
  if (isProd(e.from)) {
    inAll.get(e.to).add(e.from);
    if (value) inValue.get(e.to).add(e.from);
  } else inTests.get(e.to).add(e.from);
}
const adjacency = (kinds) => {
  const next = new Map(production.map((id) => [id, []]));
  for (const e of edges)
    if (
      e.target === 'file' &&
      kinds.includes(e.kind) &&
      isProd(e.from) &&
      isProd(e.to) &&
      e.from !== e.to &&
      !next.get(e.from).includes(e.to)
    )
      next.get(e.from).push(e.to);
  return next;
};
const valueNext = adjacency(['static', 'dynamic']);
const cycles = cyclesOf(production, valueNext);
const cyclesStaticOnly = cyclesOf(production, adjacency(['static']));
const cyclesWithTypes = cyclesOf(production, adjacency(['static', 'dynamic', 'type']));
const depthInfo = depths(production, valueNext);
const depthStaticInfo = depths(production, adjacency(['static']));

const nodes = nodeIds.map((id) => ({
  id,
  layer: rowOf.get(id).layer,
  scope: scopeOf(id),
  fanIn: inAll.get(id).size,
  fanInValue: inValue.get(id).size,
  fanInTests: inTests.get(id).size,
  fanOut: outAll.get(id).size,
  fanOutValue: outValue.get(id).size,
  fanOutExternal: outExternal.get(id).size,
  ...(isProd(id)
    ? { depth: depthInfo.depth.get(id), depthStaticOnly: depthStaticInfo.depth.get(id) }
    : {}),
}));

/** Production file edges grouped by a key of the file (layer or directory). */
function aggregate(keyOf) {
  const groups = new Map();
  const pairs = new Map();
  const group = (k) => groups.get(k) ?? groups.set(k, { files: 0, external: new Set() }).get(k);
  for (const p of production) group(keyOf(p)).files += 1;
  for (const e of edges) {
    if (!isProd(e.from)) continue;
    const a = keyOf(e.from);
    if (e.target === 'external') group(a).external.add(e.to);
    if (e.target !== 'file' || !isProd(e.to)) continue;
    const b = keyOf(e.to);
    if (a === b) continue;
    const key = `${a}\0${b}`;
    const row = pairs.get(key) ?? { from: a, to: b, static: 0, dynamic: 0, type: 0 };
    row[e.kind] += 1;
    pairs.set(key, row);
  }
  const groupEdges = [...pairs.values()].sort((x, y) => cmp(x.from, y.from) || cmp(x.to, y.to));
  const ids = [...groups.keys()].sort(cmp);
  const next = (pick) =>
    new Map(
      ids.map((id) => [id, groupEdges.filter((e) => e.from === id && pick(e)).map((e) => e.to)]),
    );
  return {
    groups: Object.fromEntries(
      ids.map((id) => [
        id,
        { files: groups.get(id).files, external: [...groups.get(id).external].sort(cmp) },
      ]),
    ),
    edges: groupEdges,
    cycles: cyclesOf(
      ids,
      next((e) => e.static + e.dynamic > 0),
    ),
    cyclesStaticOnly: cyclesOf(
      ids,
      next((e) => e.static > 0),
    ),
    cyclesWithTypes: cyclesOf(
      ids,
      next(() => true),
    ),
  };
}
const deepest = [...production].sort(
  (a, b) => depthInfo.depth.get(b) - depthInfo.depth.get(a) || cmp(a, b),
)[0];
const deepestStatic = [...production].sort(
  (a, b) => depthStaticInfo.depth.get(b) - depthStaticInfo.depth.get(a) || cmp(a, b),
)[0];
const histogram = (info) => {
  const h = {};
  for (const p of production) h[info.depth.get(p)] = (h[info.depth.get(p)] ?? 0) + 1;
  return h;
};
const external = {};
for (const e of edges)
  if (e.target === 'external' && isProd(e.from)) {
    external[e.to] ??= { files: 0, layers: new Set() };
    external[e.to].files += 1;
    external[e.to].layers.add(rowOf.get(e.from).layer);
  }
const graph = {
  method: GRAPH_METHOD,
  nodes,
  edges,
  cycles,
  cyclesStaticOnly,
  cyclesWithTypes,
  unresolved,
  globs,
  nonLiteralDynamicImports,
  packages: {
    byLayer: aggregate((p) => rowOf.get(p).layer),
    byDirectory: aggregate((p) => posix.dirname(p)),
    external: Object.fromEntries(
      Object.entries(external).map(([k, v]) => [
        k,
        { files: v.files, layers: [...v.layers].sort(cmp) },
      ]),
    ),
  },
  depth: {
    max: depthInfo.depth.get(deepest),
    // Inside a cycle two neighbours of the chain may be joined through other members of the cycle, not by one edge.
    longestChain: depthInfo.chain(deepest),
    histogram: histogram(depthInfo),
    maxStaticOnly: depthStaticInfo.depth.get(deepestStatic),
    longestChainStaticOnly: depthStaticInfo.chain(deepestStatic),
    histogramStaticOnly: histogram(depthStaticInfo),
  },
  summary: {
    nodes: nodes.length,
    productionNodes: production.length,
    edges: edges.length,
    edgesByKind: Object.fromEntries(
      ['static', 'dynamic', 'type'].map((k) => [k, edges.filter((e) => e.kind === k).length]),
    ),
    edgesByTarget: Object.fromEntries(
      ['file', 'resource', 'external'].map((k) => [k, edges.filter((e) => e.target === k).length]),
    ),
    productionToProductionByKind: Object.fromEntries(
      ['static', 'dynamic', 'type'].map((k) => [
        k,
        edges.filter((e) => e.kind === k && e.target === 'file' && isProd(e.from) && isProd(e.to))
          .length,
      ]),
    ),
    productionImportsNonProduction: edges
      .filter((e) => e.target === 'file' && isProd(e.from) && !isProd(e.to))
      .map((e) => `${e.from} -> ${e.to}`),
  },
};

// ---- metrics -------------------------------------------------------------------------------------------------
const storedMetrics = readStored('metrics.json');
// Churn is carried over from the stored file (see the header); a file the stored data does not know counts 0.
const storedChurn = () => ({
  files: new Map(
    Object.entries(storedMetrics.files).map(([p, f]) => [
      p,
      { commits: f.churn, added: f.churnAdded, deleted: f.churnDeleted },
    ]),
  ),
  history: storedMetrics.method.history,
});
const churnData =
  storedMetrics?.method?.history && storedMetrics.files && !flags.has('--with-history')
    ? storedChurn()
    : churn(commit);
const metricFiles = {};
const allFunctions = [];
for (const p of production) {
  const sf = sources.get(p);
  const { functions, module } = collectFunctions(sf);
  const scored = [...functions, module];
  const top = (key) =>
    scored.reduce((best, f) =>
      f[key] > best[key] || (f[key] === best[key] && f.line < best.line) ? f : best,
    );
  const cyc = top('cyclomatic');
  const cog = top('cognitive');
  const longest = functions.length
    ? functions.reduce((best, f) =>
        f.lines > best.lines || (f.lines === best.lines && f.line < best.line) ? f : best,
      )
    : null;
  const ch = churnData.files.get(p) ?? { commits: 0, added: 0, deleted: 0 };
  const node = nodes.find((n) => n.id === p);
  metricFiles[p] = {
    loc: rowOf.get(p).loc,
    lloc: logicalLines(sf),
    functions: functions.length,
    cyclomaticMax: cyc.cyclomatic,
    cyclomaticMaxName: cyc.name,
    cyclomaticMaxLine: cyc.line,
    cyclomaticSum: scored.reduce((s, f) => s + f.cyclomatic, 0),
    cognitiveMax: cog.cognitive,
    cognitiveMaxName: cog.name,
    cognitiveMaxLine: cog.line,
    cognitiveSum: scored.reduce((s, f) => s + f.cognitive, 0),
    nestingMax: scored.reduce((m, f) => Math.max(m, f.nesting), 0),
    longestFunction: longest ? longest.lines : 0,
    longestFunctionName: longest ? longest.name : null,
    longestFunctionLine: longest ? longest.line : null,
    fanIn: node.fanIn,
    fanOut: node.fanOut,
    churn: ch.commits,
    churnAdded: ch.added,
    churnDeleted: ch.deleted,
  };
  for (const f of functions) allFunctions.push({ file: p, ...f });
}
const topFunctions = (key) =>
  [...allFunctions]
    .sort((a, b) => b[key] - a[key] || cmp(a.file, b.file) || a.line - b.line)
    .slice(0, 50);
const hotspots = production
  .map((p) => ({
    path: p,
    churn: metricFiles[p].churn,
    cyclomaticSum: metricFiles[p].cyclomaticSum,
    loc: metricFiles[p].loc,
    score: metricFiles[p].churn * metricFiles[p].cyclomaticSum,
  }))
  .sort((a, b) => b.score - a.score || cmp(a.path, b.path))
  .slice(0, 40);
const totals = {};
for (const p of production) {
  const t = (totals[rowOf.get(p).layer] ??= {
    files: 0,
    loc: 0,
    lloc: 0,
    functions: 0,
    cyclomaticSum: 0,
    cognitiveSum: 0,
  });
  t.files += 1;
  for (const k of ['loc', 'lloc', 'functions', 'cyclomaticSum', 'cognitiveSum'])
    t[k] += metricFiles[p][k];
}

const version = (cmd, args) => {
  const r = spawnSync(cmd, args, { cwd: REPO, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim().split('\n')[0] : 'not available';
};
const measureTools = () => [
  { name: 'node', version: process.version },
  { name: 'typescript (compiler API)', version: ts.version },
  { name: 'git', version: version('git', ['--version']).replace(/^git version /, '') },
  { name: 'tools/architecture-audit/run.mjs', version: SCRIPT_VERSION },
];

/** `pnpm build`, then the sizes of what it wrote to dist/. Runs only with --with-build (see the header). */
function measureBundle() {
  const inputs = [
    'src',
    'packages',
    'public',
    'index.html',
    'vite.config.ts',
    'csp.ts',
    'package.json',
    'pnpm-lock.yaml',
    'tsconfig.app.json',
  ];
  const matches =
    spawnSync('git', ['diff', '--quiet', commit, '--', ...inputs], { cwd: REPO }).status === 0;
  const build = spawnSync('pnpm', ['build'], { cwd: REPO, stdio: ['ignore', 2, 2] });
  if (build.status !== 0) throw new Error('pnpm build failed; bundle sizes not recorded');
  const dist = join(REPO, 'dist');
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const entry = new Set(
    [...html.matchAll(/<script[^>]+src="[^"]*?assets\/([^"]+)"/g)].map((m) => m[1]),
  );
  const preload = new Set(
    [...html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="[^"]*?assets\/([^"]+)"/g)].map(
      (m) => m[1],
    ),
  );
  const css = new Set(
    [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="[^"]*?assets\/([^"]+)"/g)].map(
      (m) => m[1],
    ),
  );
  const compressible = new Set(['js', 'css', 'html', 'json', 'svg', 'webmanifest']);
  const size = (file) => {
    const buf = readFileSync(file);
    return {
      bytes: buf.length,
      gzipBytes: compressible.has(ext(file)) ? gzipSync(buf, { level: 9 }).length : null,
    };
  };
  const chunks = readdirSync(join(dist, 'assets'))
    .sort(cmp)
    .map((name) => ({
      name,
      type: ext(name),
      ...size(join(dist, 'assets', name)),
      ...(entry.has(name)
        ? { role: 'entry' }
        : preload.has(name)
          ? { role: 'modulepreload' }
          : css.has(name)
            ? { role: 'entry-css' }
            : {}),
    }));
  const other = [];
  const folders = {};
  const walk = (dir, rel) => {
    for (const name of readdirSync(dir).sort(cmp)) {
      const full = join(dir, name);
      const path = rel ? `${rel}/${name}` : name;
      if (statSync(full).isDirectory()) walk(full, path);
      else if (!rel) other.push({ name, ...size(full) });
      else if (!path.startsWith('assets/')) {
        const f = (folders[rel.split('/')[0]] ??= { files: 0, bytes: 0 });
        f.files += 1;
        f.bytes += statSync(full).size;
      }
    }
  };
  walk(dist, '');
  const sum = (rows, key) => rows.reduce((s, r) => s + (r[key] ?? 0), 0);
  const byType = {};
  for (const c of chunks) {
    const t = (byType[c.type] ??= { files: 0, bytes: 0, gzipBytes: 0 });
    t.files += 1;
    t.bytes += c.bytes;
    t.gzipBytes += c.gzipBytes ?? 0;
  }
  return {
    command:
      'pnpm build (tsc -b && vite build), then file sizes of dist/; gzip = node:zlib gzipSync level 9 of js, css, html, json, svg and webmanifest files',
    workingTreeMatchesBaseline: matches,
    workingTreeCheck: `git diff --quiet ${commit} -- ${inputs.join(' ')}`,
    chunks,
    totalsByType: byType,
    entry: {
      files: chunks.filter((c) => c.role).map((c) => c.name),
      bytes: sum(
        chunks.filter((c) => c.role),
        'bytes',
      ),
      gzipBytes: sum(
        chunks.filter((c) => c.role),
        'gzipBytes',
      ),
    },
    rootFiles: other,
    otherFolders: folders,
  };
}

/** `pnpm dups` (scripts/dups.py, default folder src/), parsed from its report. Runs only with --with-build. */
function measureDuplication() {
  const matches =
    spawnSync('git', ['diff', '--quiet', commit, '--', 'src', 'scripts/dups.py'], { cwd: REPO })
      .status === 0;
  const r = spawnSync('python3', ['-I', 'scripts/dups.py'], { cwd: REPO, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`scripts/dups.py failed: ${r.stderr}`);
  const lines = r.stdout.split('\n');
  const head = /^(\d+) duplicated (\d+)-line blocks in (.+); largest groups:$/.exec(lines[0]);
  if (!head) throw new Error(`scripts/dups.py: unexpected first line: ${lines[0]}`);
  const groups = [];
  for (let i = 1; i + 1 < lines.length; i += 2) {
    const g = /^\s*(\d+)\s{2}(.+)$/.exec(lines[i]);
    const eg = /^\s+e\.g\. (.+)$/.exec(lines[i + 1]);
    if (!g || !eg) continue;
    groups.push({ blocks: Number(g[1]), files: g[2].split(' | '), examples: eg[1].split(', ') });
  }
  return {
    command: 'pnpm dups (python3 -I scripts/dups.py), default folder src/',
    rule: `a block is ${head[2]} consecutive non-blank, non-comment, non-trivial lines compared after collapsing whitespace; blocks found in more than one place are grouped by the set of files they appear in (scripts/dups.py)`,
    workingTreeMatchesBaseline: matches,
    duplicatedBlocks: Number(head[1]),
    window: Number(head[2]),
    folders: head[3].split(', '),
    largestGroups: groups,
    note: 'The report prints only the 25 largest groups; overlapping windows of one repeated passage each count as a block, so the block count overstates the number of repeated passages.',
  };
}

const verify = flags.has('--verify');
const environment = {
  tools: verify ? storedMetrics?.tools : measureTools(),
  bundle: flags.has('--with-build') ? measureBundle() : storedMetrics?.bundle,
  duplication: flags.has('--with-build') ? measureDuplication() : storedMetrics?.duplication,
};
const unavailable = [
  {
    metric: 'test coverage %',
    reason:
      'no coverage provider is installed (package.json has no @vitest/coverage-* dependency) and nothing may be installed for the audit',
  },
  {
    metric: 'render frequency',
    reason:
      'needs a browser run with a React profiler; no browser run is allowed in this audit, and static analysis cannot count renders',
  },
  {
    metric: 'recalculation frequency',
    reason:
      'needs a runtime trace of buildModel() and store selectors in a browser; not allowed in this audit',
  },
  {
    metric: 'per-module bundle contribution',
    reason:
      'no bundle analyser is in the repository; only chunk-level file sizes are recorded (`bundle`)',
  },
  {
    metric: 'type-aware call graph',
    reason:
      'the script parses syntax only (no type checker), so symbol edges stop at imported names; calls through objects, props and the store are not followed',
  },
];
if (churnData.history.shallow)
  unavailable.push({
    metric: 'full history churn',
    reason: `the clone that measured churn was shallow: ${churnData.history.commitsReachable} commits were reachable from the baseline (oldest ${churnData.history.oldestReachableDate}) and churn covers only those; run \`git fetch --unshallow origin main\`, then run.mjs --with-history`,
  });
if (!environment.bundle)
  unavailable.push({
    metric: 'bundle chunk sizes',
    reason: 'run.mjs --with-build has not been run',
  });
if (!environment.duplication)
  unavailable.push({ metric: 'duplication', reason: 'run.mjs --with-build has not been run' });

const metrics = {
  ...(environment.tools ? { tools: environment.tools } : {}),
  method: {
    ...METHOD,
    fan: 'fanIn and fanOut are copied from data/dependency-graph.json (distinct files, every edge kind; see its `method`).',
    churn:
      'churn = commits that changed the file, churnAdded/churnDeleted = lines, from one `git log --numstat --no-renames <baseline>`. ' +
      'Merge commits list no files; renames are not followed (a renamed file starts at 0); shallow-boundary commits are excluded.',
    hotspots: 'score = churn (commits) × cyclomaticSum of the file; the 40 highest are listed.',
    topFunctions:
      'The 50 functions with the highest cyclomatic and cognitive complexity over all deep production files; "(module)" code is not a function.',
    inventory:
      'data/file-inventory.json: kind, layer, domain and exclusionReason come from path rules in tools/architecture-audit/classify.mjs ' +
      '(CLAUDE.md "Repository layout", .prettierignore). domain is the sub-directory under the layer, or for flat folders the first ' +
      'camel-case word of the file name (a naming heuristic). loc is null for binary files; bytes is the blob size.',
    environmentSections:
      '`tools`, `bundle` and `duplication` are measured on the machine and working tree that ran the script (bundle and duplication only with ' +
      '--with-build) and are carried over unchanged by later runs; --verify does not recompute them. Churn (`churn`, `churnAdded`, ' +
      '`churnDeleted` per file, `hotspots`, `method.history`) is carried over the same way, because it depends on how much history the ' +
      'clone holds; it is measured on the first run and with --with-history, over the window recorded in `method.history`.',
    history: churnData.history,
  },
  files: metricFiles,
  totals: { byLayer: totals, productionFiles: production.length },
  topFunctions: {
    byCyclomatic: topFunctions('cyclomatic'),
    byCognitive: topFunctions('cognitive'),
  },
  hotspots,
  unavailable: unavailable.sort((a, b) => cmp(a.metric, b.metric)),
  ...(environment.bundle ? { bundle: environment.bundle } : {}),
  ...(environment.duplication ? { duplication: environment.duplication } : {}),
};

// ---- coverage manifest ---------------------------------------------------------------------------------------
// `analyzed` and `complete` are filled by stages 2 and 3 (the main session), so an existing value is kept.
const storedCoverage = readStored('coverage-manifest.json');
const analyzed = Object.fromEntries(
  Object.entries(storedCoverage?.analyzed ?? {}).filter(([p]) => production.includes(p)),
);
const unanalyzed = production
  .filter((p) => !analyzed[p])
  .map((path) => ({ path, reason: 'stage 2 pending' }));
const coverage = {
  discovered: tree.length,
  inventoried: inventory.length,
  deep: production.length,
  analyzed,
  unanalyzed,
  complete: unanalyzed.length === 0 && storedCoverage?.complete === true,
};

// ---- write or verify -----------------------------------------------------------------------------------------
const outputs = {
  'baseline.json': baseline,
  'file-inventory.json': inventory,
  'symbol-inventory.json': symbols,
  'dependency-graph.json': graph,
  'metrics.json': metrics,
  'coverage-manifest.json': coverage,
};
if (verify) {
  let differs = 0;
  for (const [name, value] of Object.entries(outputs)) {
    const file = join(DATA, name);
    if (!existsSync(file)) console.error(`DIFF ${name}: missing`);
    else if (readFileSync(file, 'utf8') !== serialise(value))
      console.error(`DIFF ${name}: stored file differs from the regenerated one`);
    else continue;
    differs += 1;
  }
  console.log(
    differs
      ? `verify: ${differs} file(s) differ`
      : `verify: OK (${Object.keys(outputs).length} files match commit ${commit})`,
  );
  process.exit(differs ? 1 : 0);
}
mkdirSync(DATA, { recursive: true });
for (const [name, value] of Object.entries(outputs))
  writeFileSync(join(DATA, name), serialise(value));
console.log(
  `wrote ${Object.keys(outputs).length} files for ${commit}: ${tree.length} tracked files, ${production.length} deep production files, ` +
    `${nodes.length} nodes, ${edges.length} edges, ${cycles.length} cycle(s) (${cyclesWithTypes.length} with type edges)`,
);
