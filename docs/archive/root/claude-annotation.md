# Claude Annotation Guide (LLM-First)

> **See also:** [`llm-annotation-guide.md`](llm-annotation-guide.md) - the unified annotation guide with complete rules for all annotators.

Use this guide to generate Claude Sonnet annotations for Logical Chess move explanations.

Claude annotations are stored in **separate files** from Codex annotations, allowing each annotator to have independent segment boundaries, clickable regions, and board visualizations.

**Claude-specific notes:**
- Claude uses LLM-first annotation only (no deterministic fallback)
- Runs via Task agents (Claude Sonnet), NOT direct API calls
- Writes to `game-XX.claude.json`

All core rules (segmentation, link density, text simplification, board visualization) are defined in the unified guide. This file provides Claude-specific workflow details.

## File Structure

```
app/src/data/games/
|-- game-01.json              # Base game data (moves, FEN, original text)
|-- game-01.codex.json        # Codex annotations (independent segments)
|-- game-01.claude.json       # Claude annotations (independent segments)
`-- ...
```

**Base file** (`game-01.json`): Contains metadata, moves, FEN positions, and `explanation.original` text.

**Claude annotation file** (`game-01.claude.json`):
```json
{
  "gameId": 1,
  "annotator": "claude",
  "opening": {
    "segments": [...]
  },
  "moves": [
    {
      "moveNumber": 1,
      "white": { "segments": [...] },
      "black": { "segments": [...] }
    }
  ]
}
```

## Segment Format

Each segment in the Claude annotation file:
```json
{
  "type": "text" | "clickable",
  "original": "Original book text for this segment",
  "text": "Claude's 5th-grade simplified text",
  "board": {
    "description": "Short teaching caption",
    "fen": "FEN position",
    "highlights": ["e4", "d4"],
    "arrows": [{ "from": "e4", "to": "e5" }]
  },
  "newParagraph": true
}
```

**Key difference from embedded format:** Uses `text` field (not `claude` field) since the file is Claude-specific.

## CRITICAL: No API Calls in Scripts

**IMPORTANT**: We do NOT use the Anthropic API directly in parser scripts.

**The correct workflow is:**
1. Run `npx tsx scripts/annotate-game-claude.ts <gameNumber>` to coordinate annotation
2. This spawns Task agents (Claude Sonnet) to generate segments
3. Task agents write results to `game-XX.claude.json`

**DO NOT** add `@anthropic-ai/sdk` or API key code to scripts.

## Model Choice
- **Claude Sonnet** (via Task agents, not direct API)
- Rationale: Sonnet is more selective and pedagogically aware (avoids linking abstract words like "center" with no concrete board value).

## Independent Segmentation

Claude annotations have **completely independent segment boundaries** from Codex:
- Claude decides what text chunks to group together
- Claude decides what's clickable vs plain text
- Claude creates its own board visualizations
- The two annotators may segment the same paragraph differently

This allows comparing annotation approaches and lets users choose their preferred style.

## Scope (Must Include)
- Intro text before the first move: `opening`
- Every move explanation: `moves[n].white` and `moves[n].black`
- Final resign explanation when present

## Single-Pass Rule (Required)
Modernization and annotation must happen together:
- Do not send the same text twice
- Do not modernize in a second step
- Generate BOTH `text` field AND board annotations in ONE pass

## Link Density (Medium) + Context-Rich Boards

**Default: Medium** - Balance pedagogical value with restraint.

Clickable only when there is concrete board info, *and* make the board show the context that the text implies:
- Explicit squares: "e5", "d4", "f7"
- Explicit move notation: "2...f6", "3.Bc4"
- Piece-square claims: "bishop on c4 attacks f7"
- Clear geometric lines: "f1-bishop can reach a6"
- Plans and goals with a named square: "bring the queen to b3", "pressure on f7"

When a sentence implies *why* a square matters, the board must show that why:
- If text says "pressure/attack/guard", show the attacker(s) with arrows to the target
- If text says "bring the queen to b3", show the queen move (arrow from d1 to b3) and the resulting position
- If text says "intensifying the pressure on f7", show the pieces that add that pressure
- If text says "this square is for the knight", show the knight's path/arrow to that square
- If text mentions a piece by name **and** ties it to a square, line, or action, show that piece on the board

**Avoid clicks for:**
- Abstract ideas without squares ("control the center" alone)
- General principles without position references
- Text where visualization adds no pedagogical value
- Piece mentions that are purely abstract (no square, line, or action)

**Alternate densities:**
- Low: only explicit squares or SAN
- High: also link implied tactical claims

## Segment Rules

**Priority order (resolve conflicts in this order):**
1. **Hard rules (must):** one segment = one board; if a sentence references multiple moves/positions, split into multiple segments in order; every move notation in text must appear in a clickable segment; any explicit board reference must be covered by a clickable segment.
2. **Soft rules (prefer):** minimize segment count and keep concept chunks intact *after* hard rules are satisfied.

**Structural rules:**
- Preserve paragraphs with `newParagraph` on the first segment of each paragraph after the first
- **Readability line breaks:** You may add extra `newParagraph` flags to improve readability when a paragraph contains a run of 2+ long segments (6+ words). Do not split a single sentence, and do not add extra breaks inside move-by-move sequences (SAN-only or <=5 word segments).
- If a sentence references multiple moves, split into separate segments (one board per move)
- Any explicit board reference must be covered by a clickable segment (even without notation)
- Preserve italics from the original text

**Move sequences (CRITICAL):**
- When text describes a **sequence of moves** (e.g., "5 d4 exd4 6 cxd4 Qxe4+"), each move notation gets its **own clickable segment** with its own board
- Readers must be able to "step through" the sequence by clicking each move
- The board for each move shows the position **after** that move is played
- Use arrows to show the move that just happened (from -> to)
- Never consolidate a move sequence into one segment - walkability is essential for learning
- Example: "5 d4 exd4 6 cxd4 Qxe4+" becomes 4 clickable segments, not 1

**Concept chunking (for NON-sequences):**
- Prefer *concept chunks* over tiny links when describing a **static position**
- If one sentence mentions multiple squares for the same idea, use **one clickable segment** showing all squares on a single board
  - Example: "controls c5, d5, e5 and f5" -> ONE board with all 4 squares highlighted
- If a move is immediately explained (same position), keep **one clickable segment** with the move and its explanation
- Avoid splitting a single idea into multiple adjacent clickable pieces

**Sequence vs. Concept - how to decide:**
- **Sequence:** Text walks through moves chronologically (different positions) -> split into one segment per move
- **Concept:** Text describes one position with multiple features -> one segment showing all features

**Sentence evaluation:**
- Evaluate each **sentence as a block** before deciding what to make clickable
- First decide: is this a sequence (multiple positions) or a concept (one position)?
- For concepts: make the *smallest number of clickable segments* that still teach the full idea
- For sequences: make one clickable segment per move, preserving walkability

**Lead-in handling:**
- When a sentence transitions into a move sequence, keep the start adjacent to the first move
- Prefer a **non-clickable** lead-in segment
- The lead-in must stop **before** the first move token

## Text Simplification (5th Grade)
- Write in short, clear sentences
- Use simple words; avoid archaic or formal phrasing
- Keep all chess details intact (moves, squares, tactical ideas)
- Preserve *italics* emphasis
- Must be comfortably readable by a 5th grader
- Avoid bookish words like "precept," "cogency," "wherefore," or "thus"
- Use straight quotes and ASCII punctuation

## Prompt Template (Used by Task Agents)

```
You are analyzing chess move explanations for an interactive learning app.

Move: [SAN]
FEN after move: [FEN]

Explanation ([N] paragraphs):
P1: [paragraph 1 text]
P2: [paragraph 2 text]
...

Alternative analysis (optional):
A1: [san] | [fen] | [assessment] | [quote]
A2: [san] | [fen] | [assessment] | [quote]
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
- Piece mentions tied to a square, line, or action (show the piece and the target)

DO NOT MAKE CLICKABLE:
- Abstract words without specific squares: "the center" alone
- Generic principles without showing HOW
- Text where visualization adds no pedagogical value

BOARD CONTEXT:
- Default to full game positions (use the real FEN after the referenced move/line)
- Use simplified/minimal boards ONLY for abstract comparisons (e.g., center vs edge)
- Every move notation shown in text must be clickable
- If text says "pressure/attack/guard", show the attacker(s) and the target with arrows
- If a piece is mentioned without any square/action, keep it non-clickable
- Coverage checklist: Every SAN token, square, or piece+square/action mention must be in a clickable segment
- For alternative moves, use the provided alternative FEN; if none is provided, keep the alternative text non-clickable

MOVE SEQUENCES (CRITICAL):
- When text describes a sequence like "5 d4 exd4 6 cxd4 Qxe4+", each move gets its OWN clickable segment
- Readers must be able to step through the sequence move by move
- NEVER consolidate a sequence into one segment - walkability is essential for learning
- Example: "5 d4 exd4 6 cxd4 Qxe4+" -> 4 separate clickable segments, one per move
- Each segment's board shows the position AFTER that move, with arrows showing what moved

STATIC POSITIONS (consolidate):
- Multiple squares for ONE idea = one board (e.g., "controls c5, d5, e5, f5" -> one segment)
- Comparative examples (knight center vs edge) = SEPARATE segments for each comparison point

Segment structure (NEW FORMAT - uses "text" not "claude"):
{
  "type": "text" | "clickable",
  "original": "original book text for this segment",
  "text": "Claude's 5th-grade simplified text",
  "board": {  // only for clickable
    "description": "what this visualization teaches",
    "fen": "accurate FEN position",
    "highlights": ["e4", "d4"],
    "arrows": [{ "from": "e4", "to": "e5" }]
  },
  "newParagraph": true  // true for P2+ or paragraph starts; optional for readability breaks
}

Return ONLY the JSON array, no markdown code blocks or explanations.
```

## Workflow Options

### Interactive Annotation (No Script Required)

For most annotation work, no script is needed. Just work in conversation:

1. Read `game-XX.json` to get original text, FEN, and alternative analysis
2. Follow this guide to generate segments
3. Write output directly to `game-XX.claude.json`

Example prompt:
```
Generate Claude annotations for Game 1, move 2.Nf3 (white).
Read the original text from game-01.json.
Write segments to game-01.claude.json using the separate annotation file format.
Use the prompt template from claude-annotation.md.
```

### Script-Assisted (Optional)

The coordinator script provides convenience tooling when you need:
- Progress tracking (`--list` shows which moves have annotations)
- Prompt generation (`--prompt` formats input for Task agents)
- Stdin/stdout workflow (`--write` accepts JSON from pipes)

```bash
npx tsx scripts/annotate-game-claude.ts 1 --list                 # See status
npx tsx scripts/annotate-game-claude.ts 1 --prompt 1w            # Generate prompt
echo '[...]' | npx tsx scripts/annotate-game-claude.ts 1 --write 1w  # Write segments
```

**When to use the script:**
- Spawning Task agents (subprocesses) that need structured I/O
- Batch processing multiple moves
- Tracking annotation progress across sessions

**When to skip the script:**
- Interactive annotation in conversation (just follow this guide)
- Manual editing of annotation files

## Quality Checks
After generation, verify:
- All clickable segments have valid FEN positions
- Highlights/arrows use valid squares (a1-h8)
- Text is simplified but preserves chess content
- Paragraph breaks match the original book structure
- Segments are pedagogically valuable (not over-linked)

## Comparison with Codex

| Aspect | Codex | Claude |
|--------|-------|--------|
| Segmentation | LLM or deterministic (script-based) | LLM only (via Task agents) |
| Storage | `game-XX.codex.json` | `game-XX.claude.json` |
| Approach | LLM-first or pattern matching fallback | Selective based on teaching value |
| Density | Tends toward higher link density | More restrained, concept-focused |

Users can toggle between Codex, Claude, and Original text in the UI to compare annotation styles.
