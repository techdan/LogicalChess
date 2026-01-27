# Claude Annotation Guide

This guide explains how to generate Claude Sonnet annotations for Logical Chess move explanations.

## CRITICAL: No API Calls in Scripts

**IMPORTANT**: We do NOT use the Anthropic API directly in `parse-game1.ts` or any other scripts.

**The correct workflow is:**
1. Run `parse-game1.ts` to extract paragraphs and create basic structure (NO LLM calls)
2. Spawn Task agents in conversation to annotate moves
3. Task agents read the JSON, generate annotations, and write back to the JSON

**DO NOT** add `@anthropic-ai/sdk` or API key code to the parser scripts.

## Model Choice
- **Claude Sonnet** (via Task agents, not direct API)
- Rationale: Sonnet is more selective and pedagogically aware (avoids linking abstract words like "center" with no concrete board value).

## Link Density Guidelines

**Default: Medium** - Balance pedagogical value with restraint.

**When to make text clickable:**
- **Always (Low density):** Explicit squares ("e5", "d4"), SAN moves ("2...f6", "3.Bc4")
- **Medium density (default):** Clear piece-square claims ("bishop on c4 attacks f7"), concrete geometric lines ("f1-bishop can reach a6")
- **High density:** Descriptive tactical claims even if squares are implied

**Avoid making clickable:**
- Purely abstract ideas without squares ("control the center" alone)
- General principles without position references
- Text where visualization adds no pedagogical value

Use **Medium** density unless there's a specific reason to go higher or lower.

## Core Workflow
1. **Parse** - Run `npx tsx scripts/parse-game1.ts` to extract paragraphs and create basic segments (no LLM)
2. **Annotate** - Spawn Task agents in conversation to generate annotations:
   - Read game-01.json
   - For each move, generate segments with `claude` field
   - Write segments back to game-01.json
3. **Verify** - Check that segments have proper structure and valid FENs

## Single-Pass Batch Workflow (CRITICAL)

**Goal:** One LLM pass per batch that outputs final, render-ready segments.

**Rules:**
- Generate BOTH `claude` field AND board annotations in ONE pass
- DO NOT send the same text twice (once for modernization, once for annotations)
- Batch multiple moves together for efficiency
- Each Task agent processes its assigned moves and writes directly to game-01.json

**Why this matters:**
- More efficient (one API call instead of two)
- Ensures consistency between modernization and clickable spans
- Reduces cost and latency

## How to Spawn Task Agents

**Batch Processing (Recommended):**
Process multiple moves at once for efficiency:
```
Generate Claude Sonnet annotations for moves 1-4 of Game 1.

For each move:
1. Read game-01.json
2. Extract the source paragraphs
3. Use the prompt template below to generate segments (claude field + boards in ONE pass)
4. Update the JSON with segments containing the `claude` field
```

**Single Move (for testing/debugging):**
```
Generate Claude Sonnet annotations for move 2.Nf3 (white) only.
```

The Task agent will:
- Use `model: sonnet` parameter
- Read the current game data
- Generate segments following the prompt (single-pass: both `claude` text and board annotations)
- Write the updated segments back to game-01.json

**Important:** Each request should process complete moves (don't split a move across multiple agents).

## Prompt Template (Used by Task Agents)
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
- Square/action mentions even without notation: "guard h2", "the g3-square"
- Pawn/piece file references that imply a square: "the f-pawn" (infer f2/f7 from the position)
- Concrete attack/defense claims on a named target: "the f-pawn is attacked by ... and defended by ..."

DO NOT MAKE CLICKABLE:
- Abstract words without specific squares: "the center" alone
- Generic principles without showing HOW
- Text where visualization adds no pedagogical value

BOARD CONTEXT:
- Default to full game positions (use the real FEN after the referenced move/line).
- Use simplified/minimal boards ONLY for abstract comparisons (e.g., center vs edge), and treat that as the exception.
- If a sentence references multiple moves/plies, split it into separate segments (one per move) with its own board for each step.
- Every move notation shown in text must be clickable (SAN, move numbers, or “...”, e.g., “8...Bxa5”, “9 d5”, “10 Qa4+”).
- Walk the reader through every described step (no implied moves left unshown). If the text describes a sequence (e.g., pawn trade), include clickable steps that show each move in the line.
- For multi-step descriptions, boards must progress with the line. If a sentence describes a result after earlier moves, the board must show the position AFTER those moves.
- Treat any explicit board reference as clickable, even without notation (squares, piece-square claims, file-referenced pawns, and concrete attack/defense descriptions).

CRITICAL: For comparative examples (knight center vs edge, etc.), create SEPARATE clickable segments for each comparison point. Do NOT try to show both on one board.

Example from Game 1, Move 1.e4 (exception case for abstract comparison):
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
  "claude": "Claude's 5th-grade simplified text (keep ALL chess content, just simpler words)",
  "board": {  // only for clickable
    "description": "what this visualization teaches",
    "fen": "accurate FEN position",
    "highlights": ["e4", "d4"],
    "arrows": []
  },
  "newParagraph": true  // true for P2+ or paragraph starts
}

Note: Populate the `claude` field (not `modern`). The app supports three text styles:
- `original` - Original book text
- `claude` - Claude Sonnet's modernization
- `codex` - Codex's modernization (if available)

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
