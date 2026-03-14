# LLM Annotation Guide (Unified)

This is the canonical guide for generating modernized, annotated chess explanations using an LLM. It consolidates the best practices from both Codex and Claude annotation approaches into a single, consistent process.

## Overview

The annotation process transforms original book text into interactive segments with:
- **Modernized text** (5th-grade readability)
- **Board visualizations** (FEN, highlights, arrows) for clickable segments
- **Proper segmentation** that enables "walkable" move sequences

## Output Format

All annotators write to `app/src/data/games/game-XX.<annotator>.json`:

```json
{
  "gameId": 1,
  "annotator": "codex" | "claude",
  "opening": { "segments": [...] },
  "moves": [
    {
      "moveNumber": 1,
      "white": { "segments": [...] },
      "black": { "segments": [...] }
    }
  ]
}
```

### Segment Structure

```json
{
  "type": "text" | "clickable",
  "original": "Original book text for this segment",
  "text": "Modernized 5th-grade text",
  "board": {
    "description": "Short teaching caption",
    "fen": "FEN position",
    "highlights": ["e4", "d4"],
    "arrows": [{ "from": "e4", "to": "e5" }]
  },
  "newParagraph": true
}
```

- Use `text` field (not `codex` or `claude`)
- `board` is required for `"type": "clickable"`, omitted for `"type": "text"`
- `newParagraph: true` starts a new paragraph before this segment

## Scope (Required Coverage)

Every annotation must include:
- **Opening intro** (`opening` section) - text before the first move
- **Every move explanation** (`moves[n].white` and `moves[n].black`)
- **Resign explanation** when present (the half-move whose SAN is `Resigns`; use the position after the last played move for board context)

## Single-Pass Rule

Modernization and annotation happen together in ONE pass:
- Do NOT send the same text twice
- Do NOT modernize in a separate step
- Generate BOTH `text` field AND board annotations together

---

## What to Make Clickable

### MAKE CLICKABLE (Medium Density Default)

Link text when there is **concrete board information** that teaches something:

| Category | Examples | Board Shows |
|----------|----------|-------------|
| **Explicit squares** | "e5", "d4", "f7" | Highlight the square(s) |
| **Move notation** | "2 d4", "Nxe5", "2...f6" | Position after move, arrow showing move |
| **Piece-square claims** | "bishop on c4 attacks f7" | Highlight c4, arrow to f7 |
| **Geometric lines** | "f1-bishop can reach a6" | Arrow showing the diagonal |
| **Plans with squares** | "bring the queen to b3" | Arrow from current to target square |
| **Pressure/attack/guard** | "intensifying pressure on f7" | Arrows from all attackers to target |
| **Piece + action** | "the knight controls the center" | Highlight knight, arrows to controlled squares |
| **Square mentions without notation** | "guard h2", "the g3-square" | Highlight the square |

### DO NOT MAKE CLICKABLE

- **Abstract ideas** without squares: "control the center" alone
- **General principles** without position references: "develop your pieces"
- **Piece mentions without action**: "the bishop" with no square or target
- **Text where visualization adds no pedagogical value**

### Link Density Options

- **Low**: Only explicit squares or SAN notation
- **Medium** (default): Squares + piece-square claims + plans with named squares
- **High**: Also link implied tactical claims and piece role mentions

---

## Segmentation Rules

### Priority Order (resolve conflicts this way)

1. **Hard rules (MUST follow):**
   - One segment = one board position
   - Move sequences get one segment per move (walkability)
   - Every move notation in text MUST be in a clickable segment
   - Every explicit board reference MUST be in a clickable segment

2. **Soft rules (PREFER when hard rules allow):**
   - Minimize segment count
   - Keep concept chunks intact
   - Maintain sentence flow

### CRITICAL: Sequence vs Concept Decision

Before segmenting, ask: **Is this a sequence or a concept?**

| Type | Definition | Segmentation |
|------|------------|--------------|
| **Sequence** | Text walks through moves chronologically (different positions) | ONE segment per move - readers must "step through" |
| **Concept** | Text describes one position with multiple features | ONE segment showing all features together |

**Sequence Example:**
> "5 d4 exd4 6 cxd4 Qxe4+"

-> 4 clickable segments: `5 d4` -> `exd4` -> `6 cxd4` -> `Qxe4+`
Each shows position AFTER that move with arrow showing what moved.

**Concept Example:**
> "The two pawns control four squares: c5, d5, e5, and f5"

-> 1 clickable segment with all 4 squares highlighted and arrows from pawns to targets.

### Sentence-Level Rules

**Evaluate each sentence as a block before deciding:**
1. Is this a sequence (multiple positions) or concept (one position)?
2. What's the minimum number of segments that teaches the full idea?
3. Do any parts need splitting due to different board positions?

**Forward-referencing sentences:**
If a sentence sets up ideas explained in following sentences, keep it with those explanations. Don't attach it to the prior segment.

**Sentence continuity:**
When splitting a sentence across segments:
- Keep lead-in text adjacent to the first move
- Keep closing clause adjacent to the final move it completes
- Supporting words that explain a move stay WITH that move (clickable if they describe the move directly)

**Context-preserving split:**
If a sentence mixes moves and explanation:
- Split only where needed for different boards
- Keep supporting words with the move they explain
- Maintain sentence flow with adjacent segments
- No paragraph breaks mid-sentence

**Lead-in handling:**
When a sentence transitions into a move sequence:
- Keep the start of the sentence adjacent to the first move
- Prefer a **non-clickable** lead-in segment
- Lead-in stops BEFORE the first move token

### Paragraph Rules

- Set `newParagraph: true` on the first segment of each paragraph (after the first)
- **Readability breaks**: May add extra `newParagraph` when 2+ long segments (6+ words) appear in a row
- Do NOT add breaks inside move-by-move sequences (SAN-only or <=5 word segments)
- Do NOT split a single sentence with paragraph breaks

### Preserve from Original

- **Italics**: Keep `*asterisks*` for emphasis
- **Paragraph structure**: Match original boundaries (with readability exceptions)

---

## Board Visualization Rules

### FEN Selection

| Situation | FEN to Use |
|-----------|------------|
| Opening intro (before move 1) | Starting position FEN |
| Move just played | Position AFTER that move |
| Discussing current position | Current game FEN |
| Hypothetical "if X then Y" | Hypothetical position after X (or Y) |
| Resign explanation | Position AFTER the last played move |
| Abstract comparison (knight center vs edge) | Minimal board with just the piece |

### Plan Visualization Safety (Required)
- **No unmentioned moves:** Do not add any move that is not explicitly mentioned in the segment text.
  - **Plans use the current position:** When text says a plan like "bring the queen to b3," use the position **after the move being explained** and draw an arrow from the piece to the target square.
  - **Do not insert opponent moves** to make a planned move legal. If the plan is not legal immediately, still show it as a plan arrow on the current position.
  - **If a plan depends on an unmentioned opponent reply:** Do not invent the opponent's move. Instead, you may keep the same piece placement and flip the FEN side-to-move purely to visualize the planned move sequence. Do not move any unmentioned pieces.
  - **Exception - explicit hypotheticals:** When text explicitly describes a future state (e.g., "The two pawns will then control c5, d5, e5, f5"), you MAY show that hypothetical position. The key distinction: show positions the text describes, but don't invent intermediate moves to reach them.

### Action-to-Target Visualization

When text claims a piece **attacks, pressures, guards, or targets** something:
- Show the **attacker** (highlight its square)
- Show the **target** (arrow pointing to it)
- If multiple attackers, show all arrows converging on target

Example: "queen on b3 and bishop on c4 pressure f7"
-> Highlight b3, c4; arrows from both to f7

### Arrows and Highlights

- **Arrows**: Show movement (from -> to) or attack lines
- **Highlights**: Mark important squares being discussed
- When showing a move, highlight BOTH the from-square and to-square

### Alternative Analysis

When text analyzes alternative moves (e.g., "2...f6 is terrible because..."):
- Use the FEN from `alternativeAnalysis` in the game data if available
- If no alternative FEN is provided, keep the alternative text non-clickable
- Show the alternative move with arrow
- Board description should note this is an alternative, not the game move

---

## Text Simplification (5th Grade)

### Style Requirements

- Short, clear sentences
- Simple words (no archaic phrasing)
- All chess details preserved (moves, squares, tactics)
- *Italics* emphasis preserved
- Readable by a 5th grader

### Vocabulary

| Avoid | Use Instead |
|-------|-------------|
| precept | rule |
| cogency | strength, power |
| wherefore | why, so |
| thus | so |
| exhibit | show |
| require | need |
| desire | want |

### Punctuation

- Use straight quotes and ASCII punctuation
- Avoid smart quotes, em dashes, ellipses, accented letters
- These prevent encoding issues (? substitutions)

---

## Prompt Template

Use this template for LLM annotation requests:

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

Generate a JSON array of segments. Follow these rules:

WHAT TO MAKE CLICKABLE:
- Specific squares: "c5, d5, e5 and f5"
- Move notations: "2 d4", "Nxe5", "h6 or a6"
- Piece-square claims: "bishop on c4 attacks f7"
- Geometric lines: "the f1-bishop can reach a6"
- Plans with squares: "bring the queen to b3"
- Pressure/attack/guard mentions with targets
- Square references without notation: "guard h2"

DO NOT MAKE CLICKABLE:
- Abstract words without squares: "the center" alone
- General principles without position references
- Piece mentions with no square/action

MOVE SEQUENCES (CRITICAL):
- When text describes a sequence like "5 d4 exd4 6 cxd4", each move gets its OWN segment
- Readers must step through move by move - this is essential for learning
- Each segment's board shows position AFTER that move, arrow showing what moved
- NEVER consolidate a sequence into one segment

STATIC POSITIONS (consolidate):
- Multiple squares for ONE idea = one segment with all squares highlighted
- Example: "controls c5, d5, e5, f5" -> one board showing all 4 squares

BOARD CONTEXT:
- Default to full game positions (real FEN after referenced move)
- Use minimal boards ONLY for abstract comparisons (knight center vs edge)
- Show attackers with arrows to targets when text says "attack/pressure/guard"
- For alternative moves, show the hypothetical position
  - If alternative FEN is provided in the prompt, use it
  - If no alternative FEN is provided, keep the alternative text non-clickable

SENTENCE HANDLING:
- Evaluate each sentence before splitting
- Keep lead-in text adjacent to first move (non-clickable)
- Keep closing clauses with their related moves
- Don't split mid-sentence unless different board positions require it

TEXT SIMPLIFICATION:
- 5th-grade reading level
- Short, clear sentences
- Keep all chess details
- Preserve *italics*
- Use ASCII punctuation only

Segment structure:
{
  "type": "text" | "clickable",
  "original": "original book text",
  "text": "simplified text",
  "board": {  // only for clickable
    "description": "what this teaches",
    "fen": "FEN position",
    "highlights": ["e4"],
    "arrows": [{ "from": "e4", "to": "e5" }]
  },
  "newParagraph": true  // for P2+ or readability breaks
}

Return ONLY the JSON array. No markdown, no explanations.
```

---

## Checklists

### Coverage Checklist (run before submitting)

- [ ] Every SAN token in text is in a clickable segment
- [ ] Every explicit square reference is in a clickable segment
- [ ] Every piece+square/action mention is in a clickable segment
- [ ] All paragraphs from original are preserved with `newParagraph`
- [ ] Opening section is annotated
- [ ] All move explanations are annotated
- [ ] Resign explanation is annotated (if present)

### Sentence-Split Checklist (when splitting sentences)

- [ ] Lead-in clause stays adjacent to first move
- [ ] Closing clause stays adjacent to final move it explains
- [ ] Supporting words stay with the move they describe
- [ ] No paragraph breaks mid-sentence
- [ ] Sentence flow remains readable

### Quality Checklist (after generation)

- [ ] All FENs are valid positions
- [ ] All highlights use valid squares (a1-h8)
- [ ] All arrows use valid from/to squares
- [ ] Text is simplified but preserves chess content
- [ ] Clickable segments have pedagogical value (not over-linked)

---

## Workflow

### Interactive Annotation (Recommended - No Scripts Required)

Both Codex and Claude can annotate interactively in conversation:

1. **Parse the game** (if needed): `npx tsx scripts/parse-game1.ts`
2. **Read game data** from `game-XX.json` (original text, FEN, alternative analysis)
3. **Follow this guide** to generate segments
4. **Write segments** directly to `game-XX.codex.json` or `game-XX.claude.json`

### Script-Assisted (Optional)

**Codex deterministic annotator** (pattern matching, not LLM):
```bash
npx tsx scripts/deterministic/annotate-game-codex.ts 1
```

**Claude coordinator script** (convenience tooling):
```bash
npx tsx scripts/annotate-game-claude.ts 1 --list                 # See status
npx tsx scripts/annotate-game-claude.ts 1 --prompt 1w            # Generate prompt
echo '[...]' | npx tsx scripts/annotate-game-claude.ts 1 --write 1w  # Write segments
```

Use scripts when you need batch automation, progress tracking, or Task agent coordination.

---

## Example: Annotating a Complex Passage

**Original text:**
> "There are several ways to protect the pawn. He must evaluate and choose from these possibilities: 2...f6; 2...Qf6; 2...Qe7; 2...Bd6; 2...d6; and 2...Nc6."

**Analysis:**
- This lists 6 alternative moves - a SEQUENCE of different positions
- Each needs its own clickable segment for walkability
- But the lead-in is NOT about any specific move

**Correct segmentation:**

```json
[
  {
    "type": "text",
    "original": "There are several ways to protect the pawn. He must evaluate and choose from these possibilities:",
    "text": "There are several ways to protect the pawn. Black must choose from these options:"
  },
  {
    "type": "clickable",
    "original": "2...f6",
    "text": "2...f6",
    "board": {
      "description": "After 2...f6 - blocks knight's path",
      "fen": "[FEN after 2...f6]",
      "highlights": ["f6"],
      "arrows": [{ "from": "f7", "to": "f6" }]
    }
  },
  // ... one segment for each alternative move
]
```

---

## Deprecation Notes

This guide supersedes:
- `codex-annotation.md` - Codex-specific instructions (now subset of this guide)
- `claude-annotation.md` - Claude-specific instructions (now subset of this guide)

Those files remain for reference but this guide is the authoritative source.
