# State

At most 60 lines: a session reads this page after a compaction. Remove what is no longer true. A fact owned by a ledger
or an ADR is linked, not copied.

## Decisions in force

- Decisions: [`docs/product/product-context.md`](../product/product-context.md); settled designs: [`docs/adr-done/`](../adr-done/).
- Agent tooling uses free tools only (user, 2026-12-30): this wiki instead of a hosted memory server, and no
  Supercompress, which sends session content to a paid service.
- CI tests only what a change affects and never the same files twice (N686, [`checks-and-hooks.md`](checks-and-hooks.md)).
- `maker` has its picks checked by `maker-counter` when it assigns agents to three or more tasks of a goal (user,
  2026-12-31). The check suggests; `maker` decides; nobody edits an agent file from its log without the user's approval.

## Failed approaches

- RTK rewrites `pnpm lint` and `npm run lint` to its own ESLint call, which is not the repository's check.
  `.claude/hooks/rtk.mjs` keeps lint, format, type-check, build and diffs away from it.
- Skipping an unusable leftover in `packages/nesting/src/place.ts` breaks the existing invalid-job test (G-793, run 9).
- The occlusion pass darkens every pixel with no geometry: it composes over a transparent background and the canvas's
  CSS colour shows (`Occlusion`, run 9). Browser find-it scripts are not in CI, so they go stale between audit runs.

## Next steps

- Work: [`docs/backlog.md`](../backlog.md). Not built: [`docs/adr/GAPS.md`](../adr/GAPS.md).
- Confirm in a session opened on this repository alone that the hooks and `.mcp.json` servers load. They were only run by
  hand (2026-12-30).
