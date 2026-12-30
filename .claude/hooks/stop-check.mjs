// Stop hook: before the session ends a turn, checks the files changed since HEAD with the
// repository's own formatter and linter (Biome, or Prettier with ESLint or Oxlint). A failure blocks
// the stop once (exit 2) and shows the output; the second stop passes (`stop_hook_active`), so a
// broken environment cannot loop the session. Skips when dependencies are not installed. Type-check
// and tests stay in the Commands table: too slow here.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const LINTED = /\.[cm]?[jt]sx?$/;

let raw = '';
for await (const chunk of process.stdin) raw += chunk;

let input = {};
try {
  input = JSON.parse(raw);
} catch {
  process.exit(0);
}
if (input.stop_hook_active) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const bin = (name) => path.join(root, 'node_modules/.bin', name);
const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout ?? '';

const changed =
  git('diff', '--name-only', '--relative', '-z', 'HEAD') +
  git('ls-files', '--others', '--exclude-standard', '-z');
const files = [...new Set(changed.split('\0'))]
  .filter((file) => file && existsSync(path.join(root, file)))
  // `./` keeps a file whose name starts with a dash from being read as an option.
  .map((file) => `./${file}`);
if (files.length === 0) process.exit(0);

const problems = [];
const run = (label, name, args) => {
  const result = spawnSync(bin(name), args, { cwd: root, encoding: 'utf8' });
  if (!result.status) return;
  const output = (result.stdout + result.stderr).trim().split('\n').slice(-30).join('\n');
  problems.push(`${label}:\n${output}`);
};

if (existsSync(bin('biome'))) {
  const flags = ['--files-ignore-unknown=true', '--no-errors-on-unmatched'];
  run('Format and lint', 'biome', ['check', ...flags, ...files]);
} else {
  if (existsSync(bin('prettier'))) {
    run('Format', 'prettier', ['--check', '--ignore-unknown', ...files]);
  }
  const linted = files.filter((file) => LINTED.test(file));
  if (linted.length > 0 && existsSync(bin('eslint'))) {
    // Warnings fail here only where the repository's own lint script makes them fail.
    const manifest = path.join(root, 'package.json');
    const script = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')).scripts : {};
    const strict = /--max-warnings[ =]0/.test(script?.lint ?? '') ? ['--max-warnings', '0'] : [];
    run('Lint', 'eslint', [...strict, '--no-warn-ignored', ...linted]);
  } else if (linted.length > 0 && existsSync(bin('oxlint'))) {
    run('Lint', 'oxlint', ['--no-error-on-unmatched-pattern', ...linted]);
  }
}

if (problems.length > 0) {
  process.stderr.write(
    `Changed files fail the fast checks. Fix them, or say why they cannot be fixed.\n\n${problems.join('\n\n')}\n`,
  );
  process.exit(2);
}
