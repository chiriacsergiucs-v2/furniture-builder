import { describe, expect, it } from 'vitest';
import {
  decideScope,
  FORCE_ALL,
  greenBase,
  isVerified,
  mergedHead,
} from '../scripts/ci-test-scope.mjs';

// N686: CI runs only the tests a change can affect, and none again after a merge its pull request already tested.
const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const never = () => {
  throw new Error('not expected');
};
const push = {
  event: 'push',
  base: A,
  before: A,
  changed: () => ['src/x.ts'],
  verified: () => false,
};

describe('decideScope', () => {
  it('runs nothing again for the files a green pull request run tested, on a green commit', () => {
    expect(decideScope({ ...push, verified: () => true })).toEqual({ scope: 'none' });
  });
  it('tests a merge again when the commit before it is not the green one', () => {
    expect(decideScope({ ...push, before: B, verified: never })).toEqual({
      scope: 'changed',
      base: A,
    });
  });
  it('tests again a merge that changes what defines a check', () => {
    for (const file of [
      '.github/workflows/deploy.yml',
      'scripts/check-docs.py',
      'eslint.config.js',
    ])
      expect(decideScope({ ...push, changed: () => ['src/x.ts', file], verified: never })).toEqual({
        scope: 'changed',
        base: A,
      });
    expect(decideScope({ ...push, changed: () => ['package.json'], verified: never })).toEqual({
      scope: 'all',
    });
  });
  it('a pull request never counts as verified', () => {
    expect(decideScope({ ...push, event: 'pull_request', verified: never })).toEqual({
      scope: 'changed',
      base: A,
    });
  });
  it('runs everything without a base, on a schedule or by hand, and for an empty diff', () => {
    expect(decideScope({ ...push, base: undefined, before: undefined })).toEqual({ scope: 'all' });
    for (const event of ['schedule', 'workflow_dispatch', undefined])
      expect(decideScope({ ...push, event })).toEqual({ scope: 'all' });
    expect(decideScope({ ...push, changed: () => [] })).toEqual({ scope: 'all' });
  });
  it('runs everything for files no import shows', () => {
    for (const file of [
      'pnpm-lock.yaml',
      'package.json',
      'packages/i18n/package.json',
      'tsconfig.app.json',
      'vite.config.ts',
      'tests/setup-print.ts',
      '.github/workflows/ci.yml',
    ])
      expect(decideScope({ ...push, changed: () => ['src/x.ts', file] })).toEqual({ scope: 'all' });
    for (const file of ['src/core/types.ts', 'docs/backlog.md', 'supabase/migrations/1.sql'])
      expect(FORCE_ALL.test(file)).toBe(false);
  });
});

describe('greenBase', () => {
  it('is the newest green ancestor other than HEAD', () => {
    expect(greenBase([A, B], A, () => true)).toBe(B);
    expect(greenBase([A, B], 'c', (sha: string) => sha === B)).toBe(B);
    expect(greenBase([A], A, () => true)).toBeUndefined();
  });
});

describe('isVerified', () => {
  const run = {
    head_sha: A,
    conclusion: 'success',
    event: 'pull_request',
    path: '.github/workflows/ci.yml',
  };
  const artifact = {
    name: `verified-tree-${B}`,
    expired: false,
    workflow_run: { id: 1, repository_id: 7, head_repository_id: 7 },
  };
  const check = (over = {}, runOver = {}) =>
    isVerified({
      tree: B,
      head: A,
      artifacts: [{ ...artifact, ...over }],
      runOf: () => ({ ...run, ...runOver }),
    });
  it('accepts only a green pull request run of CI from this repository for the same tree', () => {
    expect(check()).toBe(true);
    expect(isVerified({ tree: A, head: A, artifacts: [artifact], runOf: () => run })).toBe(false);
    expect(check({ expired: true })).toBe(false);
    expect(check({ workflow_run: { id: 1, repository_id: 7, head_repository_id: 8 } })).toBe(false);
    expect(isVerified({ tree: B, head: undefined, artifacts: [artifact], runOf: () => run })).toBe(
      false,
    );
    expect(check({}, { head_sha: B })).toBe(false);
    expect(check({}, { conclusion: 'failure' })).toBe(false);
    expect(check({}, { event: 'push' })).toBe(false);
    expect(check({}, { path: '.github/workflows/deploy.yml' })).toBe(false);
  });
});

describe('mergedHead', () => {
  const pull = { merged_at: '2026-12-30', base: { ref: 'main' }, head: { sha: A } };
  it('is the head of exactly one pull request merged into main', () => {
    expect(mergedHead([pull])).toBe(A);
    expect(mergedHead([])).toBeUndefined();
    expect(mergedHead([pull, pull])).toBeUndefined();
    expect(mergedHead([{ ...pull, merged_at: null }])).toBeUndefined();
    expect(mergedHead([{ ...pull, base: { ref: 'other' } }])).toBeUndefined();
  });
});
