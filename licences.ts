/**
 * The licence notices of the third-party code and fonts the build ships (A24-022): `third-party-licences.txt`, written
 * from the installed production dependencies and linked from the Information page.
 */
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Plugin } from 'vite';

const NOTICES_FILE = 'third-party-licences.txt';

interface Manifest {
  name: string;
  version: string;
  license?: string;
  author?: string | { name?: string };
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
}

const manifest = (dir: string) =>
  JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as Manifest;

/** The folder of the package `name` as seen from `from` (pnpm links resolve to the real folder), or undefined. */
function packageDir(name: string, from: string): string | undefined {
  for (let at = from; ; at = dirname(at)) {
    const dir = join(at, 'node_modules', name);
    if (existsSync(join(dir, 'package.json'))) return realpathSync(dir);
    if (dirname(at) === at) return undefined;
  }
}

/** Dev dependencies of the app whose code still ships: the preload helper and the service-worker registration. */
const BUILD_TOOLS = ['vite', 'vite-plugin-pwa'];

const MIT = `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

/**
 * The licence text for a package that ships none: the standard one of the licence it states, with the author its
 * manifest names. Apache-2.0 is read from TypeScript's copy.
 */
function standardText(m: Manifest, root: string): string | undefined {
  const author = typeof m.author === 'string' ? m.author : m.author?.name;
  const by = `The package ships no licence file. Author: ${author ?? `the ${m.name} authors`}.`;
  if (m.license === 'MIT') return `${by}\n\n${MIT}`;
  const typescript = m.license === 'Apache-2.0' && packageDir('typescript', root);
  return typescript
    ? `${by}\n\n${readFileSync(join(typescript, 'LICENSE.txt'), 'utf8').trim()}`
    : undefined;
}

/**
 * The service worker is built from these: dev dependencies of the app whose code still ships. They are found through
 * the tool that bundles them.
 */
const SERVICE_WORKER = [
  'workbox-core',
  'workbox-precaching',
  'workbox-routing',
  'workbox-strategies',
  'workbox-window',
];

export function licenceNotices(root: string): string {
  const found = new Map<string, { manifest: Manifest; dir: string }>();
  const add = (name: string, from: string) => {
    const dir = packageDir(name, from);
    if (!dir) return;
    const m = manifest(dir);
    const key = `${m.name}@${m.version}`;
    if (found.has(key)) return;
    // The app's own packages carry the app's licence; only their dependencies are third-party.
    if (!m.name.startsWith('@furniture-builder/')) found.set(key, { manifest: m, dir });
    // An optional peer is not shipped unless someone depends on it: the native app's Expo (ADR-326) is installed
    // beside the web app and would otherwise be listed as a peer of the 3D libraries.
    const peers = Object.keys(m.peerDependencies ?? {}).filter(
      (p) => !m.peerDependenciesMeta?.[p]?.optional,
    );
    for (const dep of [...Object.keys(m.dependencies ?? {}), ...peers]) add(dep, dir);
  };
  for (const name of Object.keys(manifest(root).dependencies ?? {})) add(name, root);
  // The tools themselves only: their own dependencies run at build time and do not ship.
  for (const name of BUILD_TOOLS) {
    const dir = packageDir(name, root);
    if (dir) found.set(name, { manifest: manifest(dir), dir });
  }
  const pwa = packageDir('vite-plugin-pwa', root);
  const builder = pwa && packageDir('workbox-build', pwa);
  if (builder) for (const name of SERVICE_WORKER) add(name, builder);

  // Packages with the same text share one copy of it: the file is precached, so its size counts (ADR-234).
  const sections = new Map<string, { names: string[]; body: string }>();
  for (const [, { manifest: m, dir }] of [...found].sort(([a], [b]) => a.localeCompare(b))) {
    const texts = readdirSync(dir)
      .filter((f) => /^(licen[cs]e|copying|notice|ofl)/i.test(f))
      .sort()
      .map((f) => readFileSync(join(dir, f), 'utf8').trim());
    const body =
      texts.join('\n\n') || standardText(m, root) || 'The package ships no licence text.';
    const same = body.replace(/\s+/g, ' ');
    const section = sections.get(same) ?? { names: [], body };
    section.names.push(`${m.name}@${m.version} (${m.license ?? 'licence not stated'})`);
    sections.set(same, section);
  }
  const notices = [...sections.values()].map((x) => `${x.names.join('\n')}\n\n${x.body}`);
  return `Third-party notices for Furniture Builder\n\n${notices.join(`\n\n${'-'.repeat(72)}\n\n`)}\n`;
}

export const licences = (): Plugin => ({
  name: 'furniture-builder-licences',
  apply: 'build',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: NOTICES_FILE,
      source: licenceNotices(process.cwd()),
    });
  },
});
