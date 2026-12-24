// ADR-222: the first-paint `index` chunk stays free of the 3D engine and the account backend,
// under a byte budget. It reads the production build in `dist/assets`, so it runs after `pnpm build` (the CI `build`
// job runs it after `pnpm build:ci` with REQUIRE_DIST=1, which turns a missing `dist` into a failure).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ASSETS = join(__dirname, '..', 'dist', 'assets');
const built = existsSync(ASSETS);

/**
 * Raw bytes of the `index` chunk measured 2026-11-07 after ADR-222 (`pnpm build`), + 2 %. Before ADR-222 it was
 * 2 677 213 bytes (800 KB gzip).
 */
const INDEX_BUDGET = Math.round(1_884_648 * 1.02);

/**
 * Raw bytes of everything loaded before first paint: `index`, the `App` and `autosave` chunks `main.tsx` imports at
 * once, and all they import statically. Measured 2026-12-24 (`pnpm build`), + 2 % (audit A24-026).
 */
const STARTUP_BUDGET = Math.round(1_776_696 * 1.02);

/** `roots` and every chunk they reach through static imports and re-exports. */
function closure(files: string[], roots: RegExp[]): string[] {
  const seen = new Set<string>();
  const todo = roots.map((re) => {
    const hits = files.filter((f) => re.test(f));
    expect(hits, String(re)).toHaveLength(1);
    return hits[0];
  });
  while (todo.length) {
    const name = todo.pop()!;
    if (seen.has(name)) continue;
    seen.add(name);
    const code = readFileSync(join(ASSETS, name), 'utf8');
    for (const m of code.matchAll(/(?:\bfrom|\bimport)\s*["']\.\/([^"']+\.js)["']/g))
      todo.push(m[1]);
  }
  return [...seen];
}

describe('ADR-222 bundle boundary', () => {
  it.skipIf(built || !process.env.REQUIRE_DIST)('dist is required here', () => {
    throw new Error('dist/assets is missing: run pnpm build first');
  });
  it.skipIf(!built)('the startup graph (index, App, autosave) has no 3D engine or backend', () => {
    const files = readdirSync(ASSETS);
    const startup = closure(files, [/^index-.*\.js$/, /^App-.*\.js$/, /^autosave-.*\.js$/]);
    expect(startup.filter((f) => /^(three|react-three|supabase)-/.test(f))).toEqual([]);
    for (const name of startup) {
      const code = readFileSync(join(ASSETS, name), 'utf8');
      expect(code.includes('WebGLRenderer'), `three.js in ${name}`).toBe(false);
      expect(code.includes('createClient'), `the Supabase client in ${name}`).toBe(false);
    }
    const bytes = startup.reduce((n, f) => n + statSync(join(ASSETS, f)).size, 0);
    console.log(`startup graph: ${bytes} bytes (budget ${STARTUP_BUDGET}): ${startup.join(', ')}`);
    expect(bytes).toBeLessThanOrEqual(STARTUP_BUDGET);
  });
  it.skipIf(!built)(built ? 'reads dist/assets' : 'skipped: run pnpm build first', () => {
    const files = readdirSync(ASSETS);
    const index = files.filter((f) => /^index-.*\.js$/.test(f));
    expect(index).toHaveLength(1);
    const code = readFileSync(join(ASSETS, index[0]), 'utf8');
    expect(code.includes('WebGLRenderer'), 'three.js in index').toBe(false);
    expect(code.includes('createClient'), 'the Supabase client in index').toBe(false);
    expect(statSync(join(ASSETS, index[0])).size).toBeLessThanOrEqual(INDEX_BUDGET);
    // No static import of the 3D chunks: `index` may only name them for a later `import()`.
    expect(code, 'a static import of a 3D chunk').not.toMatch(
      /(from|import)"\.\/(three|react-three)-/,
    );
    // The named chunks of `manualChunks` (vite.config.ts).
    for (const name of ['three', 'react-three', 'dexie'])
      expect(
        files.some((f) => f.startsWith(`${name}-`) && f.endsWith('.js')),
        `${name} chunk`,
      ).toBe(true);
  });
});
