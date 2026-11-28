# ADR-0011: The earlier caption or narration clip gives way when a clip command makes them overlap

- Status: Active
- Date: 2026-11-28
- Decision makers: The user and Planner
- Supersedes in part: [ADR-0004](0004-soft-anchors-for-captions-and-narration.md), the overlap
  clauses of its *Captions never overlap* and *Narration clips never overlap* bullets. The rest of
  ADR-0004 stays Active.

## Context

Captions, and separately narration clips, never overlap
([ADR-0004](0004-soft-anchors-for-captions-and-narration.md)). They are soft-anchored, so a clip
command that inserts, removes, reorders, or resizes clips can move one onto another. ADR-0004
resolves this in two sentences: a clip command that pushes a caption onto the next one shortens it,
and one pushed entirely under another is removed with a warning; narration follows the same rule.

When one item ends up entirely inside another, the two sentences disagree: shortening the earlier,
outer item resolves the overlap, and so does removing the later, inner one. The commands of Phase 1
stage 1.3 (rule A4) need one rule, and the functional specification (§3, §8) states it to the user.
The user decided it on 2026-11-28 (Phase 1 Q1.10).

## Decision

- After a clip command has re-anchored captions and narration clips, the captions, and separately
  the narration clips, are taken in order of timeline start, ties in their stored order. **Each
  item that overlaps the next one is shortened to end where the next one starts**: a caption's
  duration, a narration clip's out point. The earlier item always gives way, also when the next one
  lies entirely inside it.
- **An item is removed, with a warning, only when it would become empty**, because it starts at the
  same time as the next one.
- Items that only touch do not overlap. No start changes, so the outcome does not depend on the
  order in which pairs are handled, and no two items overlap afterwards.
- As ADR-0004 requires, every shortening and removal happens in the same command, is reported to
  the user, and is reverted by one undo.

## Alternatives Considered

- **Remove every item lying entirely inside another, then shorten the rest** (ADR-0004's literal
  reading). The longer item stays whole, but text or narration the user made disappears although it
  still has a start of its own.
- **Shorten or move the later item.** Either changes a start the user chose, and a moved item can
  push the next one, cascading along the whole track.
- **Reject the clip command.** It blocks a plain edit of the pictures because of a caption or
  narration clip the user did not touch.

## Consequences

### Positive

- One predictable rule for both tracks, applied in a single pass.
- An item is never deleted while it keeps a start of its own.

### Negative

- A long caption or narration clip can be cut down to a short piece ahead of a short item that now
  lies inside it; the user undoes, or lengthens it again after moving the other item.
- Items that re-anchoring moves to the same start, such as several past the end of the movie, are
  all removed but the last in stored order.
- ADR-0004 stays Active with its overlap clauses superseded, so a reader needs both records; the ADR
  index says so.

## References

- [ADR-0004](0004-soft-anchors-for-captions-and-narration.md)
- Functional specification §3, §8
- Architecture §5.2
- [Phase 1](../design/phase-1-core-model.md) stage 1.3, rule A4, and Q1.10
- Glossary: *Anchor*, *Caption*, *Narration*, *Notice*
