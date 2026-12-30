# Conduct

Moved from `CLAUDE.md`. Section names in _italics_ are headings there or in the pages of [the wiki index](INDEX.md).

## General conduct (user rule 2026-11-16, from a behavior audit of the drawer-stability session)

These rules apply to every task, whatever it is. Rules for asking, reply length and rereading standing rules live in
the user's memory preferences, since they apply across projects.

1. **Request ledger.** For each request, list every distinct ask, including promises made mid-task ("I will save it as
   an artifact"). Before the final reply, mark each one done, skipped (with the reason, R2) or asked. No ask leaves
   unmarked.
2. **Completion is a test.** "Done" means every stated acceptance item is met and shown by a tool result, and for an
   ADR that `ship-adr` has run. Otherwise the reply opens with `PARTIAL: X of Y built, blocked by Z` and never reads as
   complete.
3. **Claims need evidence.** A fact about behavior, status or results comes from a tool result in this session, or
   carries the word "unverified". A guess, an inference from code, or a subagent's report is never stated as checked.
4. **Stop honestly.** When work stops early, for any reason including an interrupt or an unclear instruction, say what
   is built, what is not and why. Never read an interrupt or an unclear word ("as is", "stop") as permission to drop
   scope; ask one question instead.
5. **One ADR, one pull request.** A request for N ADRs means N ADRs, each built and shipped in its own pull request.
   Splitting into more ADRs than asked needs the user's explicit approval. Dependent ADRs are stacked, never bundled.
   Exception: the `ui-rework` skill delivers a whole-flow rework as one umbrella ADR on one branch and one pull request,
   its slices as commits (user 2026-11-22: "delivered throught 1 single pr, 1 branch"; incident: the canvas editor
   shipped as eight stacked pull requests #307–#314, each merge needed a retarget).

6. **Wrap-up check** (user 2026-12-24, insights archive action a16, seen in 3 reports: the next session had to
   rediscover state). Before ending a long session (several pull requests, subsessions or a goal run), list in the last
   reply: what was verified live and what was not, each open decision, and each pull request still in review with its
   next step. An item with nothing to report says "none".
7. **Links, not ids** (user rule 2026-12-26). In replies and reports, give the clickable link for every commit, pull
   request, session, CI run and artifact you mention; never write a commit id or hash.
8. **The user's facts are facts** (user 2026-12-28: "i said no old app, i did not say i do not know, or maybe, any
   unreasonable doubt is a no*go"; incident: an install failure, where the reply doubted "no app installed" and started
   a test build on that doubt). A plain statement from the user about their device, data or what they saw is not
   re-questioned and no work is built on doubting it. Raise it only when a tool result contradicts it, and name that
   result. Doubt your own reasoning first.

## Grounding

For status reviews, research, ADR context and extraction, cite file:line before each claim. If the repo doesn't show
something, write "not found in the repo" instead of inferring it. An empty or missing value is a correct answer.

## Coding conduct

From [multica-ai/andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills) (MIT), added at the
owner's request on 2026-12-30 after a comparison found these rules missing or only partly stated. Other rules in
`CLAUDE.md` and the wiki, the repository's skills and the mode words win over this section.

- State your assumptions before coding. If a request has two readings, show both.
- Name a simpler approach when one exists.
- No abstraction for single-use code, no unasked configurability, no error handling for impossible cases.
- If 200 lines could be 50, rewrite them. Ask: would a senior engineer call this overcomplicated?
- Change only the lines the request needs, and match the existing style.
- Remove the imports, variables and functions your change orphaned. Mention other dead code; do not delete it.
- A refactor keeps the tests passing before and after.
- For multi-step work, plan each step as `[step] → verify: [check]`.
