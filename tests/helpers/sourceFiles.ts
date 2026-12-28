import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Every `.ts` and `.tsx` file under `dir`, recursively, without `node_modules` (the boundary tests scan with it). */
export const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    if (n === 'node_modules') return [];
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });

/** The source folder of each app under `apps/` (the native app, ADR-326). */
export const appSources = (root: string): string[] =>
  readdirSync(join(root, 'apps'))
    .map((n) => join(root, 'apps', n, 'src'))
    .filter((d) => existsSync(d));

/** Each source file of the web app (`src`), the model package and the apps: repo-relative path and text. */
export const sourceTexts = (root: string) =>
  [join(root, 'src'), join(root, 'packages/core/src'), ...appSources(root)]
    .flatMap(files)
    .map((f) => ({
      file: relative(root, f).split(/[\\/]/).join('/'),
      text: readFileSync(f, 'utf8'),
    }));
