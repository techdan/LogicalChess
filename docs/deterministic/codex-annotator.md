# Codex Hybrid LLM Annotator (Deterministic + Advisory LLM)

This document explains a safer hybrid approach for chess explanation annotations:
- Keep chess correctness and structure deterministic.
- Use an LLM only for semantic interpretation.
- Validate everything against `chess.js` before writing JSON.

It also contrasts this with the current fully deterministic annotator so you can choose the right tool for the job.

---

## TL;DR

If you want reliability, keep the deterministic pipeline as the source of truth and add the LLM as an advisory layer:
1. Deterministic parser builds moves, FENs, and paragraph sources.
2. Deterministic annotator can still run end-to-end.
3. Optional LLM proposes better clickable spans and board “intent.”
4. Deterministic validation resolves proposals into legal, concrete board states.
5. A deterministic evaluation harness catches regressions.

This avoids “LLM drift” while still benefiting from semantic understanding.

---

## Deterministic Script Workflow (No LLM)

Use this when you want repeatable, script-driven annotation without any LLM text generation.

What the scripts do:
- Parse book HTML into structured JSON with stable `source.hash`.
- Generate clickable segments from move and square references.
- Build board payloads with validated FEN, highlights, and arrows.
- Preserve prior annotations when hashes match.

Key behavior rules in the shared annotator:
- Variation chaining advances step-by-step in a paragraph.
- If the sequence breaks, the chain resets to the position before the new reference.
- If prose skips an opponent reply but continues on the same side, the chain still advances. Example: `7...Na5 8 Bd3 ... 9 b4`.
- Bare SAN without a move number is detected anywhere in the paragraph.
- If bare SAN follows a numbered move, it continues the chain. Otherwise it anchors to the current position.
- Check and mate markers (`+` / `#`) stay attached to the move.

Recommended commands:
```
npx tsx scripts/parse-game2.ts
npx tsx scripts/annotate-game-codex.ts 2
npx tsx scripts/annotate-game-codex.ts 2 --mode overwrite
```

Game-specific wrappers:
```
npx tsx scripts/annotate-game1-codex.ts
npx tsx scripts/annotate-game2-codex.ts
```

## What We Were Doing Before (Deterministic Only)

### Current deterministic components
- Parsing and structure:
  - `app/scripts/parse-game1.ts`
  - `app/scripts/parse-game2.ts`
- Shared annotator:
  - `app/scripts/lib/codexAnnotator.ts`
- CLI wrappers:
  - `app/scripts/annotate-game-codex.ts`
  - `app/scripts/annotate-game1-codex.ts`
  - `app/scripts/annotate-game2-codex.ts`
- Regression/evaluation harness:
  - `app/scripts/eval-codex-annotator.ts`

### What deterministic scripts do well
- Always produce legal boards (because we replay moves with `chess.js`).
- Reproducible output for the same input.
- Easy to debug and fix locally.
- Fast and cheap to run.

### Where deterministic heuristics struggle
- Natural-language variety (“range,” “aims,” “pressure,” “weak point,” etc.).
- Cross-sentence intent (“this opens a line to ...”).
- Phrases where the important chess concept is implied but not explicitly notated.

This leads to gradual heuristic growth and rule interactions that can feel brittle.

---

## The Hybrid Model: Deterministic Core + LLM Advisory

The key design decision is: **the LLM never gets to be the referee.**

### Deterministic responsibilities (must remain script-driven)
These are the non-negotiable “ground truth” tasks:
- Game structure and metadata.
- Move list and FEN generation.
- Variation chaining logic.
- Legality checks and move resolution.
- Final board payload construction:
  - `fen`
  - `highlights`
  - `arrows`
- Caching and reuse rules (via `source.hash`).
- Regression checks.

In practice, this means the following stays deterministic:
- Parsing:
  - `parse-game*.ts` creates `source.paragraphs` and a stable `source.hash`.
- Board state and legality:
  - `chess.js` is the source of truth.
- Validation:
  - Any move or arrow must be validated against a real position.
- Final JSON writing:
  - Scripts decide what gets written.

### LLM responsibilities (advisory only)
The LLM should focus on language understanding:
- Identify which spans should be clickable.
- Explain the intent of the span in chess terms:
  - “This is about the bishop’s line.”
  - “This is about pressure on f7.”
  - “This is about opening a diagonal.”
- Suggest board focus targets:
  - Target squares.
  - Candidate pieces or piece squares.
  - Candidate lines (e.g., “bishop from b6 toward g1”).

The LLM should not:
- Invent final FENs.
- Decide legality.
- Override deterministic validation.

---

## Recommended Hybrid Pipeline (Step by Step)

This is a concrete, implementation-ready sequence.

### Step 1: Deterministic parsing (unchanged)
Run the parser first:
- Example: `npx tsx scripts/parse-game2.ts`

This creates:
- Moves.
- FENs after every half-move.
- `source.paragraphs` and `source.hash`.

### Step 2: Deterministic annotation baseline (still available)
You can always run:
- `npx tsx scripts/annotate-game-codex.ts 2`

This gives you a safe baseline and acts as a fallback if LLM output is unavailable or rejected.

### Step 3: LLM advisory pass (new layer)
For each explanation (or paragraph), the LLM receives:
- The move key and SAN.
- Relevant FEN context.
- The original paragraph text (from `source.paragraphs`).

The LLM returns structured “intent,” for example:
- Clickable span boundaries or span text.
- A label for the intent:
  - `attack`
  - `range`
  - `pin`
  - `weak-square`
  - `development`
- Suggested focus:
  - Target squares.
  - Candidate pieces.
  - Candidate directions/lines.

### Step 4: Deterministic validation + resolution (critical)
This is the guardrail that prevents regressions:
- Re-resolve all proposals against real positions.
- Use `chess.js` to:
  - Validate moves.
  - Validate attackers.
  - Trace sliding rays.
  - Handle variation chaining.
- Reject or downgrade any LLM suggestion that is illegal or unresolvable.
- Fall back to deterministic heuristics when validation fails.

### Step 5: Deterministic write + cache
Write only validated results to:
- `app/src/data/games/game-0X.json`

Cache by:
- `source.hash`

This keeps the system deterministic over time even if the LLM model changes later.

### Step 6: Deterministic evaluation
Run the harness to catch regressions:
- `npx tsx scripts/eval-codex-annotator.ts`

This stays valuable whether or not the LLM layer is enabled.

---

## Why This Hybrid Approach Is Safer Than “LLM Everything”

### It limits the blast radius
The LLM is allowed to be “smart” only where we want flexibility: language understanding.

### It preserves determinism where it matters most
Chess legality and board state remain deterministic and testable.

### It makes model changes survivable
Because results are:
- Validated.
- Cached by `source.hash`.

You are not forced to trust a model’s latest behavior on every run.

---

## Practical Implementation Notes

### Where to integrate the LLM layer
Keep the integration outside the core annotator:
- Core:
  - `app/scripts/lib/codexAnnotator.ts`
- Suggested new integration point:
  - `app/scripts/annotate-game-codex-llm.ts`
  - Or a small module under `app/scripts/lib/` that:
    - Calls the LLM.
    - Produces proposals.
    - Hands proposals to deterministic validators.

This preserves the deterministic annotator as a stable fallback.

### Recommended validation primitives
These are the kinds of deterministic tools you already rely on:
- Variation chaining.
- “Current move from/to” preference.
- Move resolution via `chess.move(...)`.
- Attacker detection via legal moves to a target.
- Sliding-ray tracing (line/diagonal/file/rank).
- Board sanity checks (e.g., suspicious castling arrows).

---

## Decision Guide: When to Use Which Mode

### Use deterministic only when:
- You want maximum reproducibility.
- You’re bulk-processing many games.
- The current heuristics are “good enough.”

### Use hybrid LLM + deterministic validation when:
- You’re chasing long-tail language quality.
- You want better clickable span selection.
- You are seeing too many heuristic one-offs.
- You are willing to cache results and validate them.

---

## Summary

You don’t have to choose between:
- “brittle deterministic rules,” and
- “unreliable LLM output.”

The safest path is:
- Deterministic parser + validator as the backbone.
- LLM as a constrained semantic assistant.
- Deterministic caching + evaluation to prevent drift.

That combination gives you better language coverage without giving up correctness.
