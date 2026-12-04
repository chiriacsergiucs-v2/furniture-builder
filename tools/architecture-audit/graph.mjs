// Import resolution and graph algorithms (strongly connected components, dependency depth). No file access:
// everything works on the set of tracked paths of the audited commit.
import { posix } from 'node:path';

export const GRAPH_METHOD =
  'Edges come from the syntax tree of every node file at the audited commit (TypeScript compiler API, no type checker): ' +
  'import declarations, `export … from`, `import x = require()`, `import("…")` type nodes, `import()` calls with a ' +
  'literal argument, `import.meta.glob` (patterns expanded against the tracked files of the commit) and ' +
  '`new URL("./file", import.meta.url)` (a worker or asset URL, recorded as dynamic with `via`). ' +
  'kind: "type" for `import type`/`export type`, type-only specifiers and import() types; "dynamic" for import() calls, ' +
  'non-eager globs and import.meta.url URLs; "static" for everything else, side-effect imports and eager globs ' +
  'included. A declaration that mixes value and `type` specifiers gives one static and one type edge. One edge per ' +
  '(from, to, kind); `symbols` are the imported names ("default", "*" for a namespace or whole module), `line` the ' +
  'first importing line, `via` any special form. ' +
  'Resolution: a query suffix (?raw, ?url, ?worker…) is dropped and kept in `via`; a relative specifier is tried as ' +
  'written, then with .ts, .tsx, .mts, .mjs, .js, .json, then /index.ts, /index.tsx, /index.mjs, /index.js, and a ' +
  '.js/.mjs specifier is tried as .ts/.tsx/.mts; `@furniture-builder/<pkg>[/sub]` is resolved through the `exports` ' +
  'of packages/<pkg>/package.json at the commit; anything else is an external package (`to` = package name, ' +
  '`node:` and Deno `npm:` prefixes kept, versions dropped). `target`: "file" = a node, "resource" = a tracked file ' +
  'that is not a node (CSS, JSON, markdown), "external". Relative specifiers that match no tracked file are listed ' +
  'in `unresolved`, not in `edges` (today only `new URL("../dir/", import.meta.url)` in tests, which names a folder). ' +
  'Nodes: every deep production file (scope "production") plus the test, tool, script and build-config script files ' +
  '(.ts, .tsx, .mts, .mjs, .js outside .claude/), which are parsed only so that the graph shows who uses production code. ' +
  'fanIn = distinct production files with an edge of any kind to the node; fanInValue = the same over static and ' +
  'dynamic edges only; fanInTests = distinct non-production node files importing it. fanOut = distinct node files ' +
  'the node imports (any kind); fanOutValue = static and dynamic only; fanOutExternal = distinct external packages. ' +
  'cycles = strongly connected components with more than one node (Tarjan) over production nodes and their static ' +
  'and dynamic edges; cyclesStaticOnly leaves dynamic edges out; cyclesWithTypes adds type edges. Each component and ' +
  'the list are sorted by path. depth = length in edges of the longest chain below a production node in the ' +
  'condensation of the static+dynamic production graph (a file that imports no production file has depth 0; the ' +
  'members of a cycle share one depth). `packages` aggregates production file edges by layer and by directory.';

const EXTENSIONS = ['.ts', '.tsx', '.mts', '.mjs', '.js', '.json'];
const INDEXES = ['/index.ts', '/index.tsx', '/index.mjs', '/index.js'];

export function makeResolver(tree, packageExports) {
  const tryPath = (p) => {
    if (tree.has(p)) return p;
    for (const e of EXTENSIONS) if (tree.has(p + e)) return p + e;
    for (const i of INDEXES) if (tree.has(p + i)) return p + i;
    const js = /^(.*)\.(m?)js$/.exec(p);
    if (js)
      for (const e of js[2] ? ['.mts'] : ['.ts', '.tsx']) if (tree.has(js[1] + e)) return js[1] + e;
    return null;
  };
  return (from, rawSpec) => {
    const q = /^(.+?)(\?[\w&=-]+)$/.exec(rawSpec);
    const spec = q ? q[1] : rawSpec;
    const query = q ? q[2] : null;
    if (/^\.\.?(\/|$)/.test(spec)) {
      const to = tryPath(posix.normalize(posix.join(posix.dirname(from), spec)));
      return to ? { to, query } : { unresolved: rawSpec };
    }
    for (const [name, pkg] of packageExports) {
      if (spec !== name && !spec.startsWith(`${name}/`)) continue;
      const sub = `.${spec.slice(name.length)}`;
      for (const [key, target] of Object.entries(pkg.exports)) {
        if (typeof target !== 'string') continue;
        let file = null;
        if (key === sub) file = target;
        else if (key.includes('*')) {
          const [pre, post] = key.split('*');
          if (sub.startsWith(pre) && sub.endsWith(post) && sub.length >= pre.length + post.length)
            file = target.replace('*', sub.slice(pre.length, sub.length - post.length));
        }
        if (file) {
          const to = posix.normalize(posix.join(pkg.dir, file));
          return tree.has(to) ? { to, query } : { unresolved: rawSpec };
        }
      }
      return { unresolved: rawSpec };
    }
    if (/^(node|https?|jsr|data):/.test(spec)) return { external: spec };
    const npm = spec.startsWith('npm:');
    const bare = npm ? spec.slice(4) : spec;
    const parts = bare.split('/');
    const name = (bare.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]).replace(
      /(?<=.)@[^/@]*$/,
      '',
    );
    return { external: (npm ? 'npm:' : '') + name };
  };
}

/** `import.meta.glob` patterns (relative to the importing file, `!` negates) matched against the tracked files. */
export function expandGlob(from, patterns, tree) {
  const toRegex = (pattern) => {
    const abs = posix.normalize(posix.join(posix.dirname(from), pattern));
    const src = abs
      .split(/(\*\*\/|\*\*|\*)/)
      .map((part) =>
        part === '**/'
          ? '(?:.*/)?'
          : part === '**'
            ? '.*'
            : part === '*'
              ? '[^/]*'
              : part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'),
      )
      .join('');
    return new RegExp(`^${src}$`);
  };
  const include = patterns.filter((p) => !p.startsWith('!')).map(toRegex);
  const exclude = patterns.filter((p) => p.startsWith('!')).map((p) => toRegex(p.slice(1)));
  return [...tree]
    .filter((f) => include.some((r) => r.test(f)) && !exclude.some((r) => r.test(f)))
    .sort();
}

/** Strongly connected components (Tarjan, iterative). `next` maps a node to its successors. Returns all components. */
export function components(ids, next) {
  const index = new Map();
  const low = new Map();
  const onStack = new Set();
  const stack = [];
  const out = [];
  let counter = 0;
  for (const root of ids) {
    if (index.has(root)) continue;
    const work = [[root, 0]];
    index.set(root, counter);
    low.set(root, counter);
    counter += 1;
    stack.push(root);
    onStack.add(root);
    while (work.length) {
      const frame = work[work.length - 1];
      const [v] = frame;
      const succ = next.get(v) ?? [];
      if (frame[1] < succ.length) {
        const w = succ[frame[1]];
        frame[1] += 1;
        if (!index.has(w)) {
          index.set(w, counter);
          low.set(w, counter);
          counter += 1;
          stack.push(w);
          onStack.add(w);
          work.push([w, 0]);
        } else if (onStack.has(w)) low.set(v, Math.min(low.get(v), index.get(w)));
      } else {
        work.pop();
        if (work.length) {
          const parent = work[work.length - 1][0];
          low.set(parent, Math.min(low.get(parent), low.get(v)));
        }
        if (low.get(v) === index.get(v)) {
          const comp = [];
          let w;
          do {
            w = stack.pop();
            onStack.delete(w);
            comp.push(w);
          } while (w !== v);
          out.push(comp.sort());
        }
      }
    }
  }
  return out;
}

export const cyclesOf = (ids, next) =>
  components(ids, next)
    .filter((c) => c.length > 1)
    .sort((a, b) => (a[0] < b[0] ? -1 : 1));

/**
 * Longest chain below each node, in edges of the condensed graph. Returns { depth: Map, chain(id): [ids] }.
 * Tarjan emits a component only after every component it reaches, so one pass in emission order is enough.
 */
export function depths(ids, next) {
  const comps = components(ids, next);
  const compOf = new Map();
  comps.forEach((c, i) => c.forEach((id) => compOf.set(id, i)));
  const depth = new Array(comps.length).fill(0);
  const via = new Array(comps.length).fill(null);
  comps.forEach((c, i) => {
    for (const id of c)
      for (const w of next.get(id) ?? []) {
        const j = compOf.get(w);
        if (j === i) continue;
        if (
          depth[j] + 1 > depth[i] ||
          (depth[j] + 1 === depth[i] && via[i] !== null && w < via[i][1])
        ) {
          depth[i] = depth[j] + 1;
          via[i] = [id, w];
        }
      }
  });
  const byId = new Map();
  for (const id of ids) byId.set(id, depth[compOf.get(id)]);
  const chain = (id) => {
    const out = [id];
    let i = compOf.get(id);
    while (via[i]) {
      if (out[out.length - 1] !== via[i][0]) out.push(via[i][0]);
      out.push(via[i][1]);
      i = compOf.get(via[i][1]);
    }
    return out;
  };
  return { depth: byId, chain };
}
