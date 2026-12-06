# Retro 2026-12-06: recommending "keep as is" on the drag complaint

## What happened

On 2026-12-06 the user reported that, after a snap, dragging or aligning one piece moved every connected piece, and
the Align button moved them "into the wall". In the same session the agent:

1. Fixed only the wall half: connected pieces now stop at the first wall (N481, `src/core/wallStop.ts`, PR #406).
2. At the end of the session asked a picker: "Should a single tap on a snapped piece detach it?", with
   **"Keep together (Recommended)"** first and "Tap detaches" second.

The user answered: "This approach to avoiding the task i asked is unacceptable. Add a one-time toggle 'move alone'
which appears when move is also on, so it moves separately", and asked for the reason behind the avoidance.

## Why it happened (causes, each checked against the record)

1. **The question was too narrow.** It offered only the current behaviour and one alternative, a tap that detaches.
   It did not consider the solution the code already half had: a **Move alone** toggle (ADR-251) that, on a phone,
   sits inside the plan's Options menu and lasts the whole session. The research note recorded exactly that
   (`docs/research/2026-12-06-editor-ux/01-reasoning.md:136-138`), so the material for a suitable answer was
   in hand and was not used.
2. **The implemented ADR outranked the complaint.** "Keep together" was recommended because ADR-168 recorded "move
   together" as a user decision (2026-11-04). That treated an older decision as a reason not to act on a newer
   complaint about the same behaviour. CLAUDE.md says to "recommend the option closest to what the user asked, not
   the simplest" (`CLAUDE.md:402`). The option closest to the ask was the one that changes behaviour; the status quo
   was the simplest.
3. **The fix was scoped to the symptom that had a clear cause.** The wall stop had a clear root cause and a test, so
   it was built. "It moves all the others" had a design answer (move alone), not a bug fix, and was turned into a
   question instead of a proposal. That is the avoidance R2 forbids (`CLAUDE.md:273`): a requirement relabelled as
   "working as designed".
4. **Align was not reproduced.** The research marked "Align moves them into the wall" as an inference from reading
   `src/core/align.ts`, unverified in the app (`01-reasoning.md:142-143`). Nothing was built or recorded for it until
   this retro: G-674.

## What changed

- **Move alone** now lasts one move and turns itself off. It shows as a button in the 3D bar while Move is on, and as
  a toggle in the Move to group for a piece with connected neighbours. Move to honours it (N482, PR #408).
- G-673 (browser find-it for the 3D button) and G-674 (Align has no room-wall bound) record what is still open.

## Rule

No new rule: the existing rules covered it (R2 `CLAUDE.md:273`, Recommended options `CLAUDE.md:402`). The fault was
not applying them. One addition to how a "keep as is" option may be offered: it is recommended only when the user's
own words in this request ask to keep the behaviour, never when the request is a complaint about that behaviour.
