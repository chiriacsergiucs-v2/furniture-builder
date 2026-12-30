#!/usr/bin/env node
// Which tests a CI run needs (user 2026-12-30: check only what was touched, no repeats). Prints one line for
// $GITHUB_OUTPUT, `scope=<none|changed|all>`, and `base=<commit>` for `changed`:
//   none     a push to main whose files are exactly those its pull request's green run tested, on a verified commit and
//            with nothing changed that defines a check (a pull request cannot vouch for its own weaker checks);
//   changed  a pull request against its base, or a push to main against the last main commit whose CI passed;
//   all      a weekly or manual run, a change that no import shows (FORCE_ALL), and any error or doubt.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const SHA = /^[0-9a-f]{40}$/;
// `vitest --changed` follows imports, so these need every test: the lockfile, configs, the setup file and CI itself.
export const FORCE_ALL =
  /^(?:pnpm-lock\.yaml|pnpm-workspace\.yaml|patches\/|(?:.+\/)?package\.json$|(?:.+\/)?tsconfig[^/]*\.json$|(?:.+\/)?vite(?:st)?\.config\.|tests\/setup-print\.ts$|\.github\/workflows\/ci\.yml$|scripts\/ci-test-scope\.mjs$)/;

// What decides, defines or runs the checks.
const CI_FILES =
  /^(?:\.github\/|scripts\/|tools\/supabase\/|\.claude\/hooks\/|\.npmrc$|\.prettier|pnpm-|patches\/|(?:.+\/)?(?:package|tsconfig[^/]*)\.json$|(?:.+\/)?[^/]+\.config\.[cm]?[jt]s$)/;

/** The newest green main commit that is an ancestor of HEAD, not HEAD itself. */
export const greenBase = (shas, head, isAncestor) =>
  shas.find((sha) => SHA.test(sha) && sha !== head && isAncestor(sha));

/** The head of the one pull request merged into main by a commit, or undefined. */
export function mergedHead(pulls) {
  const [pull] = pulls;
  return pulls.length === 1 && pull.merged_at && pull.base.ref === 'main'
    ? pull.head.sha
    : undefined;
}

/** Whether one of `artifacts` proves that a green CI run on the merged pull request's `head` tested `tree`. */
export function isVerified({ tree, head, artifacts, runOf }) {
  if (!SHA.test(head ?? '')) return false;
  return artifacts.some((artifact) => {
    const run = artifact.workflow_run ?? {};
    if (artifact.name !== `verified-tree-${tree}` || artifact.expired !== false || !run.id)
      return false;
    if (run.repository_id !== run.head_repository_id) return false;
    const { head_sha: tested, conclusion, event, path } = runOf(run.id);
    return (
      tested === head &&
      conclusion === 'success' &&
      event === 'pull_request' &&
      path?.split('@')[0] === '.github/workflows/ci.yml'
    );
  });
}

/** Pure decision; `changed` and `verified` are only asked for once there is a base. */
export function decideScope({ event, base, before, changed, verified }) {
  if (event !== 'pull_request' && event !== 'push') return { scope: 'all' };
  if (!SHA.test(base ?? '')) return { scope: 'all' };
  const files = changed(base);
  // Only on top of a green commit: a failure between the base and this push must be tested again.
  const mayTrust = event === 'push' && base === before && files.length > 0;
  if (mayTrust && !files.some((file) => CI_FILES.test(file)) && verified())
    return { scope: 'none' };
  if (files.length === 0 || files.some((file) => FORCE_ALL.test(file))) return { scope: 'all' };
  return { scope: 'changed', base };
}

function fromEnvironment(env) {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  const api = (path) =>
    JSON.parse(
      execFileSync('gh', ['api', `repos/${env.GITHUB_REPOSITORY}/${path}`], {
        encoding: 'utf8',
      }),
    );
  const isAncestor = (sha) => {
    try {
      execFileSync('git', ['merge-base', '--is-ancestor', sha, 'HEAD'], { stdio: 'ignore' });
      return true;
    } catch {
      return false;
    }
  };
  let base;
  if (env.EVENT === 'pull_request') base = git('rev-parse', 'HEAD^1');
  if (env.EVENT === 'push' && env.PUSH_FORCED === 'false') {
    const runs = api(
      'actions/workflows/ci.yml/runs?branch=main&event=push&status=success&per_page=20',
    ).workflow_runs;
    base = greenBase(
      runs.map((run) => run.head_sha),
      env.GITHUB_SHA,
      isAncestor,
    );
  }
  return {
    event: env.EVENT,
    base,
    before: env.PUSH_BEFORE,
    // --no-renames: a moved file counts under both names. -z: no quoting of non-ASCII paths.
    changed: (from) =>
      git('diff', '--name-only', '--no-renames', '-z', from, 'HEAD').split('\0').filter(Boolean),
    verified: () => {
      const tree = git('rev-parse', 'HEAD^{tree}');
      const { artifacts } = api(`actions/artifacts?name=verified-tree-${tree}&per_page=20`);
      const head = mergedHead(api(`commits/${env.GITHUB_SHA}/pulls`));
      return isVerified({ tree, head, artifacts, runOf: (id) => api(`actions/runs/${id}`) });
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let result = { scope: 'all' };
  try {
    result = decideScope(fromEnvironment(process.env));
  } catch (error) {
    console.error(String(error));
  }
  for (const [key, value] of Object.entries(result)) console.log(`${key}=${value}`);
}
