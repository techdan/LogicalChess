# Annotation Bug Log

Running list of annotation issues spotted in `game-NN.annotation.json`. Phase 1
landed 5 new validator checks; this log tracks both the bugs that prompted
each check and the larger set the checks surfaced.

## Phase 1 known-bug coverage

All three bugs that motivated Phase 1 are now caught:

| Logged bug | Caught by |
|---|---|
| game-02 12...Rg8 wrong attackers (`e7->g5`, `b6->g1`) | check 1 (arrow legality) + check 2 (attacker-count) |
| game-02 12...Rg8 counterfactual `b6->g1` through occupied `f2` | check 3 (counterfactual blocked-line) |
| game-02 13.Bxh6 / Be3 names "b6 bishop's diagonal" without showing it | check 5 (in-preview claim coverage) |

## Phase 1 total surfacing

| Game | Errors | Warnings |
|---|---|---|
| game-01 | 16 | 6 |
| game-02 | 19 | 13 |
| game-03 | 15 | 0 |
| **Total** | **50** | **19** |

## Recurring patterns to fix

These are the bug *classes* visible across the surfaced list. Most need a
content fix in the JSON, not a code fix.

1. **`tactical-motif` previews on the wrong FEN.** Most "no piece on X" errors
   are the model using a position from later in the game where the threatening
   piece has already moved. Fix: use the FEN where the motif actually exists.
   Concentrated in game-03 (15/15 errors) and parts of game-01.
2. **Motion arrows in non-motion categories.** `piece-action` previews drawing
   arrows from a piece's pre-move square (e.g., `e7->e5` after `1...e5`). Fix:
   redraw from the piece's current square to its attack targets, or change the
   category.
3. **Blocked-slider claims.** `Bb6->g1` through `f2`, `Qe7->g5` through `f6`,
   etc. Fix: pick the right piece (the actually-attacking one) or correct the
   target square.
4. **Pawn diagonal/forward confusion.** Arrows like `f2->g1` or `g2->g1` on
   pawn pieces (pawns don't capture down toward the first rank). Usually the
   model conflated the pawn with the king or rook on g1.
5. **Named-piece-square not visualized.** Prose says "the b6 bishop's
   diagonal", "the e5 pawn", "the g1 knight" — preview ignores the named
   square. Fix: extend highlights/arrows or fix the prose if it referenced
   a stale square.
6. **Attacker-count mismatch.** "Black attacks three times" with only one
   arrow. Fix: add the missing attacker arrows or correct the count.

## Open

After Phase 1 surfaces are addressed, this section should list anything new
that user-spots but the validator doesn't yet catch.

## Resolved (by Phase 1 surfacing)

- game-02 12...Rg8 — wrong attackers (check 1 + check 2).
- game-02 12...Rg8 — counterfactual through occupied square (check 3).
- game-02 13.Bxh6 / Be3 — missing b6 diagonal (check 5).
