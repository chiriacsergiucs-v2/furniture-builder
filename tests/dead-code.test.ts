import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// No-regression cleanup guards (docs/research/2026-11-09-cleanup-audit.md, item 14): dead code removed on 2026-11-09
// cannot come back unnoticed. Each check has an allow-list for the cases that are intentional.
const ROOT = new URL('..', import.meta.url).pathname;
const walk = (dir: string, ext: RegExp): string[] =>
  readdirSync(join(ROOT, dir)).flatMap((n) => {
    const p = join(dir, n);
    return statSync(join(ROOT, p)).isDirectory() ? walk(p, ext) : ext.test(n) ? [p] : [];
  });
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = (name: string) => new RegExp(`(?<![\\w$])${escape(name)}(?![\\w$])`);

const SRC = walk('src', /\.(ts|tsx)$/);
/** The workspace packages' sources (ADR-279). */
const PACKAGES = readdirSync(join(ROOT, 'packages')).flatMap((n) =>
  walk(`packages/${n}/src`, /\.(ts|tsx)$/),
);
/** Everything that may use an export: the app, the tests, the find-it scripts and the backend function. */
// The native app (ADR-326) uses the shared code too.
const APPS = walk('apps/mobile/src', /\.(ts|tsx)$/);
const USERS = [
  ...SRC,
  ...PACKAGES,
  ...APPS,
  ...walk('tests', /\.(ts|tsx)$/),
  ...walk('tools', /\.(mjs|ts)$/),
  ...walk('supabase', /\.ts$/),
];
const text = new Map(USERS.map((f) => [f, read(f)]));

describe('dead code guards (cleanup audit 2026-11-09)', () => {
  it('every named export in src and packages is used outside its own file', () => {
    const unused: string[] = [];
    for (const f of [...SRC, ...PACKAGES]) {
      const own = text.get(f)!;
      for (const m of own.matchAll(
        /^export (?:async )?(?:function|const|let|class|type|interface|enum) ([A-Za-z_$][\w$]*)/gm,
      )) {
        const re = word(m[1]);
        if (![...text].some(([g, t]) => g !== f && re.test(t))) unused.push(`${f}: ${m[1]}`);
      }
    }
    // Drop the `export` (used only in its file) or delete the code (used nowhere).
    expect(unused).toEqual([]);
  });

  it('every CSS class in src/styles.css is produced by some code', () => {
    const css = read('src/styles.css').replace(/\/\*[\s\S]*?\*\//g, '');
    const code = [...SRC, ...PACKAGES.filter((f) => f.startsWith('packages/core/'))]
      .map((f) => text.get(f)!)
      .join('\n');
    // Class names built at run time (`page-${page}`, `support-${f.support}`, `mode-${mode}` …): every literal prefix
    // before a `${` in a template string counts, so a class starting with one is kept. Found from the code, not listed.
    const DYNAMIC = [
      ...new Set([...code.matchAll(/([a-z][a-z0-9]*(?:-[a-z0-9]+)*-)\$\{/g)].map((m) => m[1])),
    ];
    const classes = new Set([...css.matchAll(/\.([a-z][a-z0-9-]*)/g)].map((m) => m[1]));
    const dead = [...classes].filter(
      (c) =>
        !DYNAMIC.some((p) => c.startsWith(p)) &&
        !new RegExp(`(?<![\\w-])${escape(c)}(?![\\w-])`).test(code),
    );
    expect(dead).toEqual([]);
  });

  it('every Russian entry for code text still has its English text in the code', () => {
    // The Russian tables hold every key, so they do not count as a use.
    const code = [...SRC, ...PACKAGES, ...APPS]
      .filter((f) => !f.startsWith('packages/i18n/src/ru/'))
      .map((f) => text.get(f)!)
      .join('\n');
    const dir = 'packages/i18n/src/ru';
    const orphans: string[] = [];
    for (const n of readdirSync(join(ROOT, dir))) {
      if (n.startsWith('data-') || n === 'index.ts') continue;
      const src = read(`${dir}/${n}`);
      for (const m of src.matchAll(
        /^\s+(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|([A-Za-z]\w*)):/gm,
      )) {
        const key = (m[1] ?? m[2] ?? m[3]).replace(/\\'/g, "'");
        if (!code.includes(key)) orphans.push(`${relative(dir, join(dir, n))}: ${key}`);
      }
    }
    // A deleted text deletes its entries (CLAUDE.md translation rule).
    expect(orphans).toEqual([]);
  });
});
