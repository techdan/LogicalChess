# Codex Annotation Guide (LLM-First)

> **See also:** [`llm-annotation-guide.md`](llm-annotation-guide.md) - the unified annotation guide with complete rules for all annotators.

Use this guide to generate modernized, clickable explanations for a full game using Codex. The parser only extracts original book text. The LLM does all modernization and annotation in a single pass.

**Codex-specific notes:**
- Codex can use either LLM-first annotation OR deterministic script-based annotation
- Deterministic annotator: `npx tsx scripts/deterministic/annotate-game-codex.ts <gameNumber>`
- All approaches write to `game-XX.codex.json`
 - Deterministic scripts (alternative, not used in practice) live under `app/scripts/deterministic/`:
   - `annotate-game-codex.ts` (CLI), `lib/codexAnnotator.ts` (core rules), `eval-codex-annotator.ts` (regression checks)
   - Details: `docs/deterministic/codex-annotator.md`

All core rules (segmentation, link density, text simplification, board visualization) are defined in the unified guide. This file provides Codex-specific workflow details.

## Output
Codex annotations are written directly to the production file:
- `app/src/data/games/game-XX.codex.json`

Top-level format:
```json
{
  "gameId": 1,
  "annotator": "codex",
  "opening": { "segments": [...] },
  "moves": [
    { "moveNumber": 1, "white": { "segments": [...] }, "black": { "segments": [...] } }
  ]
}
```

Each segment:
```json
{
  "type": "text" | "clickable",
  "original": "Original book text for this segment",
  "text": "Codex's 5th-grade simplified text",
  "board": {
    "description": "Short teaching caption",
    "fen": "FEN position",
    "highlights": ["e4", "d4"],
    "arrows": [{ "from": "e4", "to": "e5" }]
  },
  "newParagraph": true
}
```

Use `text` (not `codex`) and do not write embedded `explanation.annotated` anywhere.

## Scope (Must Include)
- Intro text before the first move: `game.opening`.
- Every move explanation: `moves[n].white` and `moves[n].black`.
- Final resign explanation when present: the half-move whose SAN is `Resigns`.

## Single-Pass Rule (Required)
Modernization and annotation must happen together:
- Do not send the same text twice.
- Do not modernize in a second step.

## Link Density (Medium) + Context-Rich Boards
Clickable only when there is concrete board info, *and* make the board show the context that the text implies:
- Explicit squares: "e5", "d4", "f7".
- Explicit move notation: "2...f6", "3.Bc4".
- Piece-square claims: "bishop on c4 attacks f7".
- Clear geometric lines: "f1-bishop can reach a6".
- Plans and goals with a named square: "bring the queen to b3", "pressure on f7".

When a sentence implies *why* a square matters, the board must show that why:
- If text says "pressure/attack/guard", show the attacker(s) with arrows to the target.
- If text says "bring the queen to b3", show the queen move (arrow from d1 to b3) and the resulting position.
- If text says "intensifying the pressure on f7", show the pieces that add that pressure (e.g., queen on b3 + bishop on c4, arrows to f7).
- If text says "this square is for the knight", show the knight's path/arrow to that square.
- If text mentions a piece by name **and** ties it to a square, line, or action, show that piece on the board:
  - Highlight the piece's current square, and
  - If the text implies a line or diagonal, add an arrow that illustrates the line.

Avoid clicks for:
- Abstract ideas without squares.
- General principles without position references.
- Piece mentions that are purely abstract (no square, line, or action).

## Plan Visualization Safety (Required)
- **No unmentioned moves:** Do not add any move that is not explicitly mentioned in the segment text.
- **Plans use the current position:** When text says a plan like "bring the queen to b3," use the position **after the move being explained** (the current FEN) and draw an arrow from the piece to the target square.
- **Do not insert opponent moves** to make a planned move legal. If the plan is not legal immediately, still show it as a plan arrow on the current position.
- **If a plan depends on an unmentioned opponent reply:** Do not invent the opponent's move. Instead, you may keep the same piece placement and flip the FEN side-to-move purely to visualize the planned move sequence. Do not move any unmentioned pieces.

Alternate densities:
- Low: only explicit squares or SAN.
- High: also link implied tactical claims.

## Segment Rules
- **Priority order (resolve conflicts in this order):**
  1. **Hard rules (must):** one segment = one board; if a sentence references multiple moves/positions, split into multiple segments in order; every move notation in text must appear in a clickable segment; any explicit board reference must be covered by a clickable segment.
  2. **Soft rules (prefer):** minimize segment count and keep concept chunks intact *after* hard rules are satisfied.
- Preserve paragraphs with `newParagraph` on the first segment of each paragraph after the first.
- **Readability line breaks:** You may add extra `newParagraph` flags to improve readability when a paragraph contains a run of 2+ long segments (6+ words). Do not split a single sentence, and do not add extra breaks inside move-by-move sequences (SAN-only or <=5 word segments).
- If a sentence references multiple moves, split into separate segments (one board per move).
- When multiple moves are listed, split into multiple segments in order (one board per move).
- Any explicit board reference must be covered by a clickable segment (even without notation).
- Preserve italics from the original text.
- Prefer *concept chunks* over tiny links:
  - If one sentence mentions multiple squares for the same idea (e.g., "the knight pressures e5 and d4"), use **one clickable segment** that covers the full sentence and shows both squares (and arrows) on a single board.
  - If a move is immediately explained ("2...Qf6: bad because the knight belongs on f6"), keep **one clickable segment** that includes the move *and* its explanation, with one board that shows the move and highlights any squares referenced in the explanation.
  - Avoid splitting a single idea into multiple adjacent clickable pieces just because multiple squares or notations appear.
- Evaluate each **sentence as a block** before deciding what to make clickable:
  - First decide which concepts in the sentence belong together (same idea, same board context).
  - Then make the *smallest number of clickable segments* that still teach the full idea.
  - A sentence can be **one clickable segment**, or split into a few segments if it contains multiple distinct ideas or different positions.
  - Do not auto-split just because there are multiple squares or SAN tokens; merge them if they serve the same teaching point.
- **Forward-referencing sentences:** If a sentence sets up ideas that are explained in the next sentences, keep it with those explanations instead of attaching it to the prior board-anchored segment. Start a new segment for the setup line and group it with what follows.
- **Sentence continuity:** When you must split a single sentence across multiple segments, keep the full meaning intact by preserving both the lead-in and the closing clause in text that remains adjacent to the related move(s).
- **Context-preserving split:** If a sentence mixes moves and explanation, split only where needed for boards, but keep supporting words with the move they explain (clickable if they directly describe that move). Maintain the sentence flow with adjacent segments and no paragraph breaks.
- **Lead-in handling (generic):** When a sentence transitions into a move sequence, keep the *start of that same sentence* adjacent to the first move. Do not pull in the previous sentence unless it supplies essential context for the sequence. Prefer a **non-clickable** lead-in segment; only attach it to the first clickable move when it directly explains that move.
  - The lead-in must stop **before** the first move token so that move remains clickable.
- **Action-to-target visualization:** When text claims a piece attacks, pressures, guards, or targets something, the board should make the target explicit (highlight/arrow) and show the attacker. If the target cannot be identified with high confidence, disregard.

## Text Simplification (5th Grade)
- Write in short, clear sentences.
- Use simple words; avoid archaic or formal phrasing.
- Keep all chess details intact (moves, squares, tactical ideas).
- Preserve *italics* emphasis.
- Must be comfortably readable by a 5th grader.
- Avoid bookish words like "precept," "cogency," "wherefore," or "thus." Use modern equivalents (rule, strength, so).
- Prefer everyday verbs ("use," "show," "need," "want") over formal ones ("exhibit," "require," "desire").
- Use straight quotes and ASCII punctuation; avoid smart quotes, em dashes, ellipses, and accented letters to prevent ? substitutions.

## Prompt Template (Batch)
Use this for a full-game batch.

Batch input (JSON):
```json
{
  "gameId": 1,
  "linkDensity": "Low" | "Medium" | "High",
  "opening": {
    "fenAfter": "FEN position",
    "original": "Paragraphs with *italics*. Use \\n\\n between paragraphs."
  },
  "moves": [
    {
      "moveNumber": 5,
      "color": "white" | "black",
      "san": "Nf3",
      "fenAfter": "FEN position",
      "original": "Paragraphs with *italics*. Use \\n\\n between paragraphs.",
      "alternativeAnalysis": [
        {
          "san": "2...f6",
          "fen": "FEN position",
          "assessment": "bad",
          "quote": "Short quote from the book"
        }
      ]
    }
  ]
}
```

Batch output (JSON):
```json
{
  "gameId": 1,
  "annotator": "codex",
  "opening": { "segments": [...] },
  "moves": [
    { "moveNumber": 5, "white": { "segments": [...] } }
  ]
}
```

Rules:
- Populate `text` for every segment (5th-grade readability).
- Keep meaning intact and preserve chess detail.
- Preserve *italics* emphasis in `text`.
- Every move notation shown in text must be clickable.
- Boards must reflect the position after each referenced step.
- Use full positions; only use simplified boards for abstract comparisons.
- If a line describes "attack/pressure/diagonal/file/rank," show the appropriate arrow *and the attacking piece(s)*.
- If a sentence describes a plan (e.g., "bring the queen to b3"), show the move arrow and the resulting position.
- For alternative moves, use the provided alternative FEN; if none is provided, keep the alternative text non-clickable.
- **Coverage checklist:** Every SAN token, square, or piece+square/action mention must be in a clickable segment. If the mention is abstract (no square/action), keep it non-clickable.
- **Sentence-split checklist:** If you split a single sentence across segments, ensure:
  - the lead-in clause remains adjacent to its related move(s),
  - the closing clause remains adjacent to the final move it completes,
  - supporting words that explain a move stay with that move and remain clickable.
- Output valid JSON only (no markdown, no commentary).

## Workflow

### Interactive Annotation (No Script Required)

For most annotation work, no script is needed. Just work in conversation:

1. Read `game-XX.json` to get original text, FEN, and alternative analysis
2. Follow this guide to generate segments (use batch input format above for full games)
3. Write output directly to `game-XX.codex.json`

Tell Codex:
1. Which game to annotate (include intro + resign text)
2. Link density (Low, Medium, High)
3. Regenerate all segments or only missing ones

### Script-Based (Deterministic Alternative)

The deterministic annotator uses pattern matching instead of LLM judgment:
```bash
npx tsx scripts/deterministic/annotate-game-codex.ts 1           # Fill missing
npx tsx scripts/deterministic/annotate-game-codex.ts 1 --mode overwrite  # Regenerate all
```

Details: `docs/deterministic/codex-annotator.md`

## Notes
- This guide is LLM-first and assumes the parser only extracts original text.
- The deterministic script is an alternative approach, not a requirement.
