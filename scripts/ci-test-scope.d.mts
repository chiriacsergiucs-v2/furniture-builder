/** Types for tests; the script itself is plain JavaScript (scripts/ci-test-scope.mjs). */
export const FORCE_ALL: RegExp;
export function greenBase(
  shas: string[],
  head: string,
  isAncestor: (sha: string) => boolean,
): string | undefined;
export function mergedHead(pulls: object[]): string | undefined;
export function isVerified(input: {
  tree: string;
  head: string | undefined;
  artifacts: object[];
  runOf: (id: number) => object;
}): boolean;
export function decideScope(input: {
  event: string | undefined;
  base: string | undefined;
  before: string | undefined;
  changed: (base: string) => string[];
  verified: () => boolean;
}): { scope: 'none' | 'changed' | 'all'; base?: string };
