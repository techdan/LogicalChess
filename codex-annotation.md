# Codex Annotation Guide

This guide explains how to use Codex (this interface) to manually annotate Logical Chess explanations with modern text and clickable board links. No external API required.

## Default Model + Level
- **Agent:** GPT-5.2 Codex
- **Level:** Medium
- **Why:** Medium balances pedagogical value with restraint (only link text that references concrete board information).

## What Gets Produced
For each half-move we update:
- `explanation.annotated.segments` (text + clickable spans)
- Each segment gets a `codex` field (5th-grade reading level, keep all chess details)

Each clickable span includes a `board` payload:
```
{
  "description": "Short teaching caption",
  "fen": "FEN position",
  "highlights": ["e4", "d4"],
  "arrows": [{ "from": "e4", "to": "e5" }]
}
```

## Link Density Rules (Medium)
Clickable only when there is **concrete board information**:
- Explicit squares: "e5", "d4", "f7"
- Explicit move notation: "2...f6", "3.Bc4"
- Clear piece‑square claims: "bishop on c4 attacks f7"
- Concrete geometric lines: "f1‑bishop can reach a6"

Avoid links for:
- Purely abstract ideas without squares
- General principles without position references

If you want a different density:
- **Low:** Only link explicit squares or SAN moves.
- **High:** Also link descriptive tactical claims even if squares are implied.

## Single-Pass Batch Workflow (Required)
Goal: one LLM pass per selected batch that outputs final, render-ready segments. No re-sending the same text for separate modernization vs. annotations.
1) You specify the moves to annotate (batch is OK).
2) Codex runs a single-pass transformation for the batch and returns render-ready segments.
3) Codex writes updates into `app/src/data/games/game-01.json`.
4) Codex reports what changed.

## Shared Codex Annotator (Reusable Script)
There is now a shared annotator that extracts move and square references, builds clickable segments, and correctly chains variation lines within a paragraph.

Key rule: variation chaining
- When text lists a sequence like `5 d4, 5...exd4, 6 cxd4`, the annotator advances a variation FEN step-by-step within that paragraph.
- If the sequence breaks, it resets to the position before the newly referenced move and starts a fresh chain.
- If a paragraph skips an opponent reply (for example, `7...Na5 8 Bd3 ... 9 b4`), the annotator keeps the same variation FEN and applies the later move from the referenced side.

Key rule: bare SAN detection
- Bare SAN references without a move number (for example, `Qxe4+` or `Bxf7+`) are now detected anywhere in the paragraph.
- If a bare SAN appears after a numbered reference, it continues the variation chain; otherwise it anchors to the current position.
- Trailing check/mate markers (`+` and `#`) are included in the clickable segment so they are not split into separate text.

Recommended commands:
- Parse or refresh the base game data first: `npx tsx scripts/parse-game2.ts`
- Annotate with the shared script (safe default): `npx tsx scripts/annotate-game-codex.ts 2`
- Force a full refresh (useful after annotator fixes): `npx tsx scripts/annotate-game-codex.ts 2 --mode overwrite`

Game-specific wrappers:
- `npx tsx scripts/annotate-game1-codex.ts`
- `npx tsx scripts/annotate-game2-codex.ts`

## Prompt Template (Used Internally by Codex)
Batch input (JSON):
```
{
  "linkDensity": "Low" | "Medium" | "High",
  "moves": [
    {
      "index": 0,
      "san": "Nf3",
      "fenAfter": "FEN position",
      "original": "Explanation paragraphs (with *italics*). Use \\n\\n between paragraphs."
    }
  ]
}
```

Batch output (JSON):
```
{
  "moves": [
    {
      "index": 0,
      "segments": [
        {
          "type": "text" | "clickable",
          "original": "...",
          "codex": "...",
          "board": {
            "description": "...",
            "fen": "...",
            "highlights": ["e4", "d4"],
            "arrows": [{ "from": "e4", "to": "e5" }]
          },
          "newParagraph": true
        }
      ]
    }
  ]
}
```

Rules:
- Single-pass only. The same text must not be sent again for a separate modernization or annotation step.
- For each segment, populate `codex` (5th-grade reading level, keep all chess details).
- Preserve *italics* in `original` and reflect the same emphasis in `codex`.
- Default to full game context for boards (use the real position after the referenced move/line).
- Use simplified/minimal boards ONLY for clearly abstract comparisons (e.g., knight in center vs edge), and note that this is the exception.
- If a sentence references multiple moves/plies, split it into separate segments (one per move) with its own board for each step.
- Every move notation shown in text must be clickable (SAN, move numbers, or “...”, e.g., “8...Bxa5”, “9 d5”, “10 Qa4+”).
- Any explicit board reference should be clickable, even without notation:
  - Square mentions like “guard h2” or “the g3-square”
  - Piece/pawn square claims like “bishop on a7” or “queen at e5”
  - Pawn/piece file references like “the f-pawn” (infer the correct square from the position, e.g., f2/f7)
  - Concrete attack/defense claims on a named target (e.g., “the f-pawn is attacked by ... and defended by ...”)
- Walk the reader through every described step (no implied moves left unshown). If the text describes a sequence (e.g., pawn trade), include clickable steps that show each move in the line.
- For multi-step descriptions, boards must progress with the line. If a sentence describes a result after earlier moves, the board must show the position AFTER those moves.

Standalone single-move format (only if needed for debugging):
```
You are annotating chess explanations for an interactive app.

Move: [SAN]
FEN after move: [FEN]
Explanation paragraphs (with *italics*):
P1: ...
P2: ...

Return a JSON array of segments:
{
  "type": "text" | "clickable",
  "original": "...",
  "codex": "...",  // Codex's 5th-grade simplified text
  "board": {       // only for clickable
    "description": "...",
    "fen": "...",
    "highlights": ["e4", "d4"],
    "arrows": [{ "from": "e4", "to": "e5" }]
  },
  "newParagraph": true // for each paragraph start (except the very first)
}

Note: Populate the `codex` field (not `modern`). The app supports three text styles:
- `original` - Original book text
- `claude` - Claude Sonnet's modernization (if available)
- `codex` - Codex's modernization

Clickable when:
- Explicit squares or move notation
- Piece‑square claims with clear targets
- Concrete geometric references
- Square/action references without notation (e.g., “guard h2”, “the f-pawn”)
- Concrete attack/defense descriptions tied to a named square or pawn

For comparative examples (knight center vs edge), create SEPARATE segments:
- "knight in the center hits eight squares" → board with knight at d4 showing 8 moves
- "On the side of the board, the knight hits only four squares" → separate board with knight at a4 showing 4 moves

Use simplified boards ONLY for these abstract comparisons. Otherwise, keep the full game position and guide focus with highlights/arrows.

Do NOT click:
- Purely abstract principles
- General statements without board references

Keep modern text aligned to original meaning. Preserve *italics*.
```

## How to Request Work
Tell Codex:
- Which moves to annotate (e.g., "Move 4 white+black" or "Moves 4–6")
- Link density (Low / Medium / High)
- Whether to update modernized text (Yes/No)

## Notes
- This manual process uses Codex to do the semantic thinking, then writes results into JSON.
- Use `AnnotatedText` + `ClickableNotation` for rendering; no runtime LLM calls are needed.
