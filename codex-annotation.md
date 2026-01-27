# Codex Annotation Guide (LLM-First)

Use this guide to generate modernized, clickable explanations for a full game. The parser only extracts original book text. The LLM does all modernization and annotation in a single pass.

## Output
For each explanation block:
- `explanation.original` from the book text.
- `explanation.annotated.segments` with `codex` text and clickable spans.
- Each clickable segment includes a `board` payload:

```json
{
  "description": "Short teaching caption",
  "fen": "FEN position",
  "highlights": ["e4", "d4"],
  "arrows": [{ "from": "e4", "to": "e5" }]
}
```

## Scope (Must Include)
- Intro text before the first move: `game.opening`.
- Every move explanation: `moves[n].white` and `moves[n].black`.
- Final resign explanation when present: the half-move whose SAN is `Resigns`.

## Single-Pass Rule (Required)
Modernization and annotation must happen together:
- Do not send the same text twice.
- Do not modernize in a second step.

## Link Density (Medium)
Clickable only when there is concrete board info:
- Explicit squares: "e5", "d4", "f7".
- Explicit move notation: "2...f6", "3.Bc4".
- Piece-square claims: "bishop on c4 attacks f7".
- Clear geometric lines: "f1-bishop can reach a6".

Avoid clicks for:
- Abstract ideas without squares.
- General principles without position references.

Alternate densities:
- Low: only explicit squares or SAN.
- High: also link implied tactical claims.

## Segment Rules
- Preserve paragraphs with `newParagraph` on the first segment of each paragraph after the first.
- If a sentence references multiple moves, split into separate segments (one board per move).
- When multiple moves are listed, boards must progress in order.
- Any explicit board reference is clickable, even without notation.
- Preserve italics from the original text.

## Prompt Template (Batch)
Use this for a full-game batch.

Batch input (JSON):
```json
{
  "linkDensity": "Low" | "Medium" | "High",
  "moves": [
    {
      "key": "intro" | "5w" | "5b" | "result",
      "san": "Nf3",
      "fenAfter": "FEN position",
      "original": "Paragraphs with *italics*. Use \\n\\n between paragraphs."
    }
  ]
}
```

Batch output (JSON):
```json
{
  "moves": [
    {
      "key": "intro" | "5w" | "5b" | "result",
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
- Populate `codex` for every segment.
- Keep meaning intact and preserve chess detail.
- Preserve *italics* emphasis in `codex`.
- Every move notation shown in text must be clickable.
- Boards must reflect the position after each referenced step.
- Use full positions; only use simplified boards for abstract comparisons.
- If a line describes "attack/pressure/diagonal/file/rank," show the appropriate arrow.

## How to Request Full-Game Work
Tell Codex:
1. Which game to annotate (include intro + resign text).
2. Link density (Low, Medium, High).
3. Regenerate all segments or only missing ones.

## Notes
- This guide is LLM-first and assumes the parser only extracts original text.
- Script-based deterministic annotation lives in `docs/codex-LLM-annotator.md`.
