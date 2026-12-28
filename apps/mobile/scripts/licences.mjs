// Writes `src/licences.json`: the licence notices of the third-party packages whose code is in the exported app.
// Run after `expo export --platform ios --platform android --source-maps --output-dir dist`; the packages are read
// from the bundles' source maps, so build tools that do not ship are not listed, plus the Expo modules autolinked into
// the native app, which may have no JavaScript in a bundle. Libraries the native build itself downloads are not read.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(app, '../..');

const maps = readdirSync(join(app, 'dist'), { recursive: true }).filter((f) => f.endsWith('.map'));
if (!maps.length) throw new Error('No source maps in dist: export with --source-maps first.');

/** The package folders the bundled modules come from. */
const dirs = new Set();
for (const map of maps)
  for (const source of JSON.parse(readFileSync(join(app, 'dist', map), 'utf8')).sources) {
    const found = /^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(source);
    if (!found) continue;
    const dir = [found[1], join(root, found[1]), join(app, found[1])].find((d) =>
      existsSync(join(d, 'package.json')),
    );
    if (!dir) throw new Error(`Package folder not found: ${found[1]}`);
    dirs.add(dir);
  }

const fromExpo = createRequire(
  createRequire(join(app, 'package.json')).resolve('expo/package.json'),
);
const autolinking = join(
  dirname(fromExpo.resolve('expo-modules-autolinking/package.json')),
  'bin/expo-modules-autolinking.js',
);
for (const platform of ['apple', 'android']) {
  const out = execFileSync(process.execPath, [autolinking, 'resolve', '-p', platform, '--json'], {
    cwd: app,
    encoding: 'utf8',
  });
  for (const module of JSON.parse(out).modules) {
    let dir = (module.pods?.[0]?.podspecDir ?? module.projects?.[0]?.sourceDir) || '';
    while (dirname(dir) !== dir && !existsSync(join(dir, 'package.json'))) dir = dirname(dir);
    if (!existsSync(join(dir, 'package.json')))
      throw new Error(`Package folder not found: ${module.packageName}`);
    dirs.add(dir);
  }
}

const MIT = readFileSync(join(root, 'node_modules/react/LICENSE'), 'utf8')
  .replace(/^[\s\S]*?(?=Permission is hereby granted)/, '')
  .trim();

const found = new Map();
for (const dir of dirs) {
  const m = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  if (!m.name || m.name.startsWith('@furniture-builder/')) continue;
  const texts = readdirSync(dir)
    .filter((f) => /^(licen[cs]e|copying|notice|ofl)/i.test(f))
    .sort()
    .map((f) => readFileSync(join(dir, f), 'utf8').trim());
  const author = typeof m.author === 'string' ? m.author : m.author?.name;
  const by = `The package ships no licence file. Author: ${author ?? `the ${m.name} authors`}.`;
  found.set(`${m.name}@${m.version}`, {
    licence: m.license ?? 'licence not stated',
    body: texts.join('\n\n') || (m.license === 'MIT' ? `${by}\n\n${MIT}` : by),
  });
}

/** Packages with the same text share one copy of it. */
const sections = new Map();
for (const [name, { licence, body }] of [...found].sort(([a], [b]) => a.localeCompare(b))) {
  const same = body.replace(/\s+/g, ' ');
  const section = sections.get(same) ?? { names: [], body };
  section.names.push(`${name} (${licence})`);
  sections.set(same, section);
}
writeFileSync(
  join(app, 'src/licences.json'),
  `${JSON.stringify([...sections.values()], null, 2)}\n`,
);
console.log(`${found.size} packages, ${sections.size} texts`);
