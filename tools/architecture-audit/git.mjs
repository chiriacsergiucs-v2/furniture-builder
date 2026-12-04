// Reads the audited commit through git only (never the working tree): the tree, file contents and churn.
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const MAX = 2 ** 31 - 1;

export function git(args, input) {
  const r = spawnSync('git', args, { cwd: REPO, input, maxBuffer: MAX });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${String(r.stderr)}`);
  return r.stdout;
}

/** Tracked files of the commit: [{ path, bytes }], sorted by path (byte order). */
export function listTree(commit) {
  const out = git(['ls-tree', '-r', '-l', '-z', commit]).toString('utf8');
  const rows = [];
  for (const rec of out.split('\0')) {
    if (!rec) continue;
    const tab = rec.indexOf('\t');
    const [, type, , size] = rec.slice(0, tab).split(/\s+/);
    if (type !== 'blob') continue; // a submodule (commit) has no content to inventory; none exists today
    rows.push({ path: rec.slice(tab + 1), bytes: Number(size) });
  }
  return rows.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

/** Contents of the given paths at the commit, through one `git cat-file --batch`. Map path -> Buffer. */
export function readBlobs(commit, paths) {
  const out = git(['cat-file', '--batch'], paths.map((p) => `${commit}:${p}\n`).join(''));
  const map = new Map();
  let pos = 0;
  for (const p of paths) {
    const nl = out.indexOf(10, pos);
    const header = out.subarray(pos, nl).toString('utf8').split(' ');
    if (header[1] !== 'blob') throw new Error(`cat-file: ${p}: ${header.join(' ')}`);
    const size = Number(header[2]);
    map.set(p, out.subarray(nl + 1, nl + 1 + size));
    pos = nl + 1 + size + 1;
  }
  return map;
}

/**
 * Churn per path up to the commit, from one `git log --numstat --no-renames`. Merge commits list no files (git's
 * default), so a change is counted on the commit that made it. In a shallow clone the boundary commits (listed by
 * `git rev-parse --is-shallow-repository` / `.git/shallow`) would show every file as added, so they are left out.
 */
export function churn(commit) {
  const shallow = git(['rev-parse', '--is-shallow-repository']).toString().trim() === 'true';
  const boundary = new Set();
  if (shallow) {
    const all = git(['rev-list', '--parents', commit]).toString().trim().split('\n');
    const known = new Set(all.map((l) => l.split(' ')[0]));
    for (const l of all) {
      const [sha, ...parents] = l.split(' ');
      // A boundary commit is one git grafted to have no parents; a real root commit looks the same and is rare.
      if (parents.length === 0 || parents.some((p) => !known.has(p))) boundary.add(sha);
    }
  }
  const log = git(['log', '--numstat', '--no-renames', '--format=%x01%H', commit]).toString('utf8');
  const files = new Map();
  let commits = 0;
  let counted = 0;
  for (const block of log.split('\x01')) {
    if (!block) continue;
    commits += 1;
    const lines = block.split('\n');
    if (boundary.has(lines[0].trim())) continue;
    counted += 1;
    for (const line of lines.slice(1)) {
      const m = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(line);
      if (!m) continue;
      const row = files.get(m[3]) ?? { commits: 0, added: 0, deleted: 0 };
      row.commits += 1;
      if (m[1] !== '-') row.added += Number(m[1]);
      if (m[2] !== '-') row.deleted += Number(m[2]);
      files.set(m[3], row);
    }
  }
  const oldest = git(['log', '--format=%H %cs', commit]).toString().trim().split('\n').pop();
  return {
    files,
    history: {
      shallow,
      commitsReachable: commits,
      commitsCounted: counted,
      boundaryCommitsExcluded: boundary.size,
      oldestReachableCommit: oldest.split(' ')[0],
      oldestReachableDate: oldest.split(' ')[1],
    },
  };
}
