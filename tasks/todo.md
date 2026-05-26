# Task: Split compound/multi-move previews; lock Game 1

Source: `annotation-review-decisions-1779748318681.json` (6 reviewer decisions).
Goal: extrapolate the reviewer's rule to all 26 flagged warnings, fix Games 2 & 3,
codify the rule for future games, and lock Game 1.

## The rule (extrapolated from the 6 decisions)

- **Compound preview text** (`, but` / `while` / `;` etc.): split into two segments
  **only when the contrast clause is a different board idea** — i.e. it names a
  square/move the single preview's board does not already show. Same-move contrast
  ("Nc3 develops, but does not attack e5" — e5 already on that board) stays single.
- **Stacks are never compound**: a stack already shows one board per ply, so its
  summary text may name several moves.
- **Multi-move single previews**: convert to the category that fits —
  forced line -> `variation-step` stack (final ply may be `tactical-motif`);
  "X or Y" choice -> `alternative-move` items; same-side plan -> `variation-step`.
- Reviewer choices for this run: **full per-ply stacks + modernized prose**;
  **categorize each line by what it actually is**.

## Plan

- [x] A. Lock Game 1: read-only attribute set; "done/locked" notes in CLAUDE.md + AGENTS.md + Annotation Guide §14.
- [x] B. Codify the rule: refined `validateCompoundPreviewText` (skip stacks; fire only on uncovered-square contrast),
      exempted `plan` from unstack, fixed move-token normalizer; documented in Annotation Guide §5/§8/§11 + decisions log.
- [x] C. `scripts/build-variation-stack.ts` (deterministic FEN replay) + `scripts/convert-game3-previews.ts` (one-shot specs).
- [x] D. Game 2 → 0/0: 2w seg2 (cleared by refine), 2w seg3 (split), 4w/5b/13b (stacks), 7b (merged stack), 17w (cleared by refine).
- [x] E. Game 3 → 0/0: 18 previews converted (2 split-to-alternatives, 2 plans, 14 variation-step stacks incl. two deep mates).
- [x] F. Validator 0/0/0 across games 1-3; review-bugs.json now empty (0 bugs); production build passes.

## Review

- **Outcome:** all three games validate clean; nothing remains in the review queue after applying the rule.
- **Rule (codified):** compound-text splits only when the contrast clause names a square the single board doesn't show;
  stacks are never "compound"; multi-move single previews convert by what they are — forced line → `variation-step` stack,
  "X or Y" → two single `alternative-move` previews, same-side plan → one `plan` preview.
- **Not mine:** the 6 modified UI files (globals.css, GameViewer.tsx, ChessBoard.tsx, BoardPreview.tsx, CapturedPieces.tsx,
  ExplanationPanel.tsx) are pre-existing/parallel working-tree edits — untouched by this task.
- **What could break / suggested checks:** (1) the validator refinements are behavioral — the unstack `plan` exemption could
  in principle mask a genuine variation mislabeled as `plan` (mitigated: category must reflect intent); (2) deep Game 3 stacks
  rely on flipped-anchor FENs for threats — covered by the chain-integrity validator; (3) recommend a dev-server spot check of a
  converted stack (e.g. `?game=3&move=...` for 13b/14b) to confirm each ply renders its own board with sensible arrows.
