# Claude Annotation Guide

This guide captures the original Claude/Sonnet-based approach for generating annotated segments and modernized text.

## Model Choice
- **Claude Sonnet** (not Haiku)
- Rationale: Sonnet is more selective and pedagogically aware (avoids linking abstract words like "center" with no concrete board value).

## Core Workflow (Build Time)
1. Parse game data with `scripts/parse-game1.ts` (or equivalent) to extract paragraphs and base segments.
2. For each half-move, call the LLM once with:
   - Move SAN
   - FEN after the move
   - Explanation paragraphs
3. The LLM returns a JSON array of segments with both original and modern text plus board payloads.
4. Write segments into `game-XX.json` under `explanation.annotated.segments` and update `modernized`.

## Prompt (Claude Sonnet)
```
You are analyzing chess move explanations for an interactive learning app.

Move: [SAN]
FEN after move: [FEN]

Explanation ([N] paragraphs):
P1: [paragraph 1 text]
P2: [paragraph 2 text]
...

Return ONLY a valid JSON array with segments. Make text clickable when it provides PEDAGOGICALLY VALUABLE board visualizations:

MAKE CLICKABLE:
- Specific squares: "c5, d5, e5 and f5"
- Move notations: "h6 or a6"
- Comparative examples: "A knight in the center attacks 8 squares, at the side only 4"
- Future positions: "2 d4"
- Piece power demonstrations with specific squares/positions
- Diagonal/file/rank references: "the f1-bishop can reach a6"
- Alternative move quotes: "2...f6: 'Terrible!...'"

DO NOT MAKE CLICKABLE:
- Abstract words without specific squares: "the center" alone
- Generic principles without showing HOW
- Text where visualization adds no pedagogical value

CRITICAL: For comparative examples (knight center vs edge, etc.), create SEPARATE clickable segments for each comparison point. Do NOT try to show both on one board.

Example from Game 1, Move 1.e4:
```json
{
  "type": "clickable",
  "original": "A knight, for example, posted in the centre, reaches out in eight directions and attacks eight squares.",
  "modern": "A knight in the center hits eight squares.",
  "board": {
    "description": "A knight in the center has 8 moves",
    "fen": "4k3/8/8/8/3N4/8/8/4K3 w - - 0 1",
    "highlights": ["d4", "b5", "b3", "c6", "c2", "e6", "e2", "f5", "f3"]
  }
},
{
  "type": "clickable",
  "original": "Standing at the side of the board, its range of attack is limited to four squares.",
  "modern": "On the side of the board, the knight hits only four squares.",
  "board": {
    "description": "A knight on the edge has only 4 moves",
    "fen": "4k3/8/8/8/N7/8/8/4K3 w - - 0 1",
    "highlights": ["a4", "b6", "c5", "c3", "b2"]
  }
}
```

This creates clean, focused visualizations instead of cluttered boards with multiple pieces.

Segment structure:
{
  "type": "text" | "clickable",
  "original": "original text",
  "modern": "5th-grade simplified text (keep ALL chess content, just simpler words)",
  "board": {  // only for clickable
    "description": "what this visualization teaches",
    "fen": "accurate FEN position",
    "highlights": ["e4", "d4"],
    "arrows": []
  },
  "newParagraph": true  // true for P2+ or paragraph starts
}

Return ONLY the JSON array, no markdown code blocks or explanations.
```

## Key Design Decision: Parallel Segments
Each segment contains BOTH original and modern text with shared board data:
- Clickable regions identified once, apply to both versions
- Original and modern text stay aligned by concept
- Toggle simply switches which text field to render

## Scaling Across Games
- Each game follows the same parsing + annotation flow.
- No game-specific logic required beyond metadata and move list.

## Quality Checks
After generation, verify:
- All clickable segments have valid FEN positions
- Highlights/arrows use valid squares (a1-h8)
- Modern text is simplified but preserves chess content
- Paragraph breaks match the original book structure
