# Lessons

Running log of corrections from the user and the rule each one produces, so the
same mistake does not recur. Review relevant entries at the start of annotation
work.

---

## L1 — Prose may not name pieces the arrows don't show (Game 2, 12...Rg8)

**Date:** 2026-05-27

**What happened.** The book text for 12...Rg8 says only *"Black attacks the
g-pawn three times"* — it names no pieces. The annotation's arrows were
generated correctly from `chess.attackers('g4','b')` → the c8 bishop, g8 rook,
and f6 knight. But the *modernized prose* drifted and named the wrong set:
*"the rook joins the **queen** and bishop."* The queen on e7 is blocked by its
own f6 knight and does not attack g4; the real third attacker is the knight.
Separately, the item's `highlights` included strays that weren't attackers at
all — `e7` (the queen), `b6` (the *other*, non-attacking bishop), and `g1` (the
white king) — instead of just the three attacker squares + target.

**Why it happened.** Arrows are deterministic; free-text prose and hand-picked
highlights are not. When the book leaves the attackers unnamed, the generator
guessed the piece names from the position and guessed wrong. The existing
attacker-*count* check (3 arrows = "three times") passed, so nothing flagged the
mismatch between the named pieces and the arrows.

**Why it matters.** A correct board with wrong prose teaches the reader the
wrong thing, and it's the kind of error that reads as plausible — exactly what
slips past review.

**How to apply.**
1. **Never name specific attacker pieces in prose unless they match
   `chess.attackers(target, color)` on the item FEN.** If the book doesn't name
   them, either name the actual attackers or stay generic ("Black's three
   pieces converge on g4").
2. **Highlights and arrows must agree.** In a multi-attacker `piece-action` /
   `weakness-map` preview, highlight the attacker squares + the target. Don't
   highlight context pieces (the king, an unrelated bishop) as if they were part
   of the action.
3. **The validator now enforces (1).** `validateAttackerPieceNames` (Annotation
   Guide §11, check 18) warns when a single-mode piece-action/weakness-map
   preview with ≥2 arrows converging on one target names a piece type in its
   prose that isn't on an arrow's `from` or `to` square. It's a warning (the
   prose scan is a net, not a proof) and excludes "king" (it's almost always
   target context, never an attacker, so including it was all false positives).
   Highlight-vs-arrow drift (2) is not yet auto-checked — eyeball it on
   `/review`.

---

## L2 — Mid-variation previews must re-establish their position (Game 2, 13...Nxg4)

**Date:** 2026-05-28

**What happened.** The annotation for `13...Nxg4` split the book's single `If
14.Nxg4 Bxg4 15.Qc2 Bf3 (threatening 16...Rxg2+ 17.Kh1 Qh4#) 16.g3 Qh4!` line
into three separate previews: the main-line stack (which showed the bishop
travel **c8→g4→f3**), a separate "threat" stack opening on `16...Rxg2+`, and a
"pinned pawns" single — both of the latter two starting with the bishop already
on f3. Each FEN was chess-correct, but to a reader looking at the real game (Bc8
on the main board), the bishop just *appeared* on f3 with no transition. Worse,
the threat stack opened on Black's move (`16...Rxg2+`) right after Black's
previous move in the same line (`15...Bf3`), so the user reasonably asked *"what
did White do in the middle?"* — the omitted-White-move is the whole point of
threat notation (the flipped-anchor convention in §10 / line 274), but the
boards alone never communicated that.

**Why it happened.** When splitting one book variation across multiple previews,
the second and third previews silently inherited "you remember where the bishop
is" from the *previous* preview. They don't — each preview is opened
independently from a position where the bishop is on c8. The flipped-anchor
trick makes the chess legal but doesn't explain itself to the reader.

**Why it matters.** A learner-facing reader who can't see how a piece got to its
square reads the diagram as wrong, not as a continuation. The whole point of
linked boards is to remove that kind of cognitive gap.

**How to apply.**
1. **Every mid-variation preview must be self-grounding.** If a preview branches
   from a position the reader hasn't just seen on this preview's own boards,
   prepend a `variation-step` item that shows the branching position (with an
   arrow for the move that produced it) so the piece visibly arrives.
2. **Name the skipped move in threat notation.** When a stack uses the
   side-to-move flip for a `Black threatens X / Y / Z` line, the item that
   contains the side-to-move toggle must say so explicitly — e.g., *"Whatever
   White tries on move N, Black plays …"* The chess legality is handled by the
   FEN flip; the reader's understanding is handled by the prose.
3. **Keep `id`s unique across a half-move.** When sibling stacks both run
   `…-variation-step-1/-2/…`, collisions accumulate silently (the validator
   doesn't parse IDs). Continue numbering across the whole half-move
   (`-7, -8, …`) rather than restarting per preview.
