# Codex Annotation Guide

This guide explains how to use Codex (this interface) to manually annotate Logical Chess explanations with modern text and clickable board links. No external API required.

## Default Model + Level
- **Agent:** GPT-5.2 Codex
- **Level:** Medium
- **Why:** Medium balances pedagogical value with restraint (only link text that references concrete board information).

## What Gets Produced
For each half-move we update:
- `explanation.modernized` (5th-grade reading level, keep all chess details)
- `explanation.annotated.segments` (text + clickable spans)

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

## Annotation Workflow
1) You specify the moves to annotate.
2) Codex generates modernized text + annotated segments.
3) Codex writes updates into `app/src/data/games/game-01.json`.
4) Codex reports what changed.

## Prompt Template (Used Internally by Codex)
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
  "modern": "...",  // 5th-grade reading level
  "board": {         // only for clickable
    "description": "...",
    "fen": "...",
    "highlights": ["e4", "d4"],
    "arrows": [{ "from": "e4", "to": "e5" }]
  },
  "newParagraph": true // for each paragraph start (except the very first)
}

Clickable when:
- Explicit squares or move notation
- Piece‑square claims with clear targets
- Concrete geometric references

For comparative examples (knight center vs edge), create SEPARATE segments:
- "knight in the center hits eight squares" → board with knight at d4 showing 8 moves
- "On the side of the board, the knight hits only four squares" → separate board with knight at a4 showing 4 moves

Use minimal FEN positions (just kings + the relevant piece) to keep focus on the concept.
This keeps each visualization clean and focused - no clutter, no confusing arrows.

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
