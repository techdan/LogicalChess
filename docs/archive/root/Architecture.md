# Architecture.md

## A Human Tour of LogicalChess

Think of this project like a chess coach with a film room. The book is the game footage, the parsers are the editors who cut it into teachable clips, and the app is the coach who pauses at the right moment and says, "look here."

The core idea is simple: we precompute everything expensive (parsing, FENs, annotations) so the app can stay fast and deterministic at runtime. There are no LLM calls at runtime. The JSON files are the contract.

---

## The Big Picture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              BUILD TIME                                      │
│                                                                              │
│  ┌──────────────┐     ┌──────────────┐     ┌────────────────────────────┐   │
│  │ epub HTML    │────▶│ Parser       │────▶│ game-0X.json               │   │
│  │ (source)     │     │ (chess.js)   │     │ (FENs, original text)      │   │
│  └──────────────┘     └──────────────┘     └────────────────────────────┘   │
│                                                       │                      │
│                              ┌────────────────────────┴────────────────────┐ │
│                              ▼                                             ▼ │
│                  ┌───────────────────────┐               ┌─────────────────────────┐
│                  │ Codex Annotator       │               │ Claude Annotator        │
│                  │ (LLM or deterministic)│               │ (LLM via Task agents)   │
│                  └───────────────────────┘               └─────────────────────────┘
│                              │                                             │ │
│                              ▼                                             ▼ │
│                  ┌───────────────────────┐               ┌─────────────────────────┐
│                  │ game-0X.codex.json    │               │ game-0X.claude.json     │
│                  │ (Codex segments)      │               │ (Claude segments)       │
│                  └───────────────────────┘               └─────────────────────────┘
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                              RUNTIME                                         │
│                                                                              │
│  ┌──────────────┐     ┌──────────────┐     ┌────────────────────────────┐   │
│  │ page.tsx     │────▶│ GameContext  │────▶│ ChessBoard + Explanation   │   │
│  │ (load JSONs) │     │ (state)      │     │ (render based on toggle)   │   │
│  └──────────────┘     └──────────────┘     └────────────────────────────┘   │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

If you keep that flow in your head, the rest of the system reads naturally.

---

## File Structure: Separate Annotation Files

**Key architectural decision**: Codex and Claude annotations are stored in **separate files**, allowing each annotator to have completely independent segment boundaries, clickable regions, and board visualizations.

```
app/src/data/games/
├── game-01.json              # Base game data (metadata, moves, FEN, original text)
├── game-01.codex.json        # Codex annotations (independent segments)
├── game-01.claude.json       # Claude annotations (independent segments)
├── game-02.json
├── game-02.codex.json
└── game-02.claude.json
```

### Base File (`game-01.json`)
Contains everything EXCEPT annotation segments:
- `metadata` (players, year, opening, result)
- `opening.original`, `opening.summary`, `opening.keyPrinciples`
- `moves[].white/black` (san, from, to, fen, explanation.original, summary, keyPrinciples)
- `explanation.source` (hash + paragraphs for reuse detection)
- No modernized text or annotations live here (legacy embedded format retired).

### Annotation Files (`game-01.codex.json`, `game-01.claude.json`)
```json
{
  "gameId": 1,
  "annotator": "codex",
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

### Annotation Segment Structure
Each segment in the annotation file:
```json
{
  "type": "text" | "clickable",
  "original": "Original book text for this segment",
  "text": "Modernized text (5th-grade level)",
  "board": {
    "description": "Short teaching caption",
    "fen": "FEN position",
    "highlights": ["e4", "d4"],
    "arrows": [{ "from": "e4", "to": "e5" }]
  },
  "newParagraph": true
}
```

`newParagraph` starts a new paragraph before the segment. Use it for original paragraph boundaries and optional readability breaks when many long clickable segments appear in a row.

**Why separate files?**
- Codex and Claude can have **different segment boundaries** (different clickable regions)
- Each annotator can make different decisions about what's worth visualizing
- Users can compare annotation quality by toggling between styles
- Independent evolution - improving one doesn't require touching the other

---

## Stage 1: Source Extraction

The raw book lives under `book/epub_extracted/OEBPS/` as HTML files and images.

**The HTML is messy:**
- Piece symbols are inline images (`Image00003.jpg` = Knight). The parser replaces them with letters (N, B, R, Q, K).
- Move notation is inconsistent. Black moves sometimes span multiple `<b>` tags.
- Paragraph boundaries are marked by `<p>` tags, but some explanations span multiple paragraphs.

**What the parser does:**
- Reads the HTML with jsdom.
- Replaces piece images with letters.
- Fixes mojibake (corrupted Unicode from cp1252/UTF-8 mixups).
- Converts `<i>` and `<em>` to `*asterisks*` for emphasis.

---

## Stage 2: Parsing and JSON Generation

Parsing is required for all annotation approaches. The LLM annotates *after* parsing, so the parsers remain the backbone that turn messy HTML into strict, replayable data.

**Files:**
- `app/scripts/parse-game1.ts` - Game 1 parser
- `app/scripts/parse-game2.ts` - Game 2 parser

**Why we use known move lists:**
The epub HTML is too unreliable for automatic move extraction. The parser uses a hardcoded move list (verified against the book) and matches explanations to move numbers by scanning centered paragraphs.

**What the parser produces:**
```typescript
{
  id: 1,
  metadata: { white: "von Scheve", black: "Teichmann", ... },
  opening: { original: "...", summary: "...", source: { hash: "...", paragraphs: [...] } },
  moves: [
    {
      moveNumber: 1,
      white: {
        san: "e4",
        from: "e2", to: "e4",
        fenAfter: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
        explanation: {
          original: "This is an excellent opening move...",
          summary: "...",
          keyPrinciples: ["Control the center", "Develop pieces"],
          source: { hash: "c3ef20a6...", paragraphs: [...] }
        }
      },
      black: { ... }
    }
  ]
}
```

**Hash-based reuse:**
Each explanation stores `source.paragraphs` (the original text) and `source.hash` (a SHA-1 of the paragraphs). When you re-run the parser:
- If the hash matches the previous JSON, existing annotations can be preserved.
- If the hash differs (source text changed), annotations should be regenerated.

---

## Stage 3: Annotation Generation

Annotation turns raw paragraphs into structured segments with clickable text and board visualizations. There are two annotators (Codex and Claude), and multiple generation approaches.

### LLM-First Annotation (Primary Method)

The primary method for both Codex and Claude annotations is LLM-based. An LLM receives the original text, FEN context, and move metadata, then produces segments with:
- Modernized text (5th-grade readability)
- Board payloads with FEN, highlights, and arrows
- Decisions about what should be clickable

Outputs are written directly to `game-XX.codex.json` and `game-XX.claude.json` and used by the production app.

**Guides:**
- `llm-annotation-guide.md` - **Unified annotation guide** (canonical source for all rules)
- `codex-annotation.md` - Codex-specific workflow details
- `claude-annotation.md` - Claude-specific workflow details

**Single-pass rule:**
Modernization and segmentation happen together. Do not send the same text twice.

**When do you need a script?**

| Scenario | Script needed? | Approach |
|----------|---------------|----------|
| Interactive annotation (conversation with LLM) | No | Follow the guide, read game JSON, generate segments, write to annotation file |
| Batch automation (process many moves) | Optional | Script helps track progress and automate file I/O |
| Task agent coordination (subprocesses) | Yes | Script generates prompts and accepts output via stdin |
| Deterministic annotation (regex-based) | Yes | Script applies pattern matching rules |

For most interactive work, **no script is required** - just follow the annotation guide directly.

### Codex Annotation

**Interactive (no script):**
1. Read the game JSON (`game-XX.json`) to get original text, FEN, and alternative analysis
2. Follow `codex-annotation.md` to generate segments in conversation
3. Write output directly to `game-XX.codex.json`

**Deterministic (script-based, alternative):**
```bash
npx tsx scripts/deterministic/annotate-game-codex.ts 1           # Fill missing
npx tsx scripts/deterministic/annotate-game-codex.ts 1 --mode overwrite  # Regenerate all
```

The deterministic annotator uses pattern matching (not LLM judgment):
- Scans text for move references (e.g., "2 d4", "Nxe5")
- Detects square references (e.g., "the e4 square", "c5, d5, e5 and f5")
- Builds clickable segments with boards showing referenced positions
- Uses `chess.js` to validate FENs and compute positions

**Files:**
- `app/scripts/deterministic/annotate-game-codex.ts` - CLI entry point
- `app/scripts/deterministic/lib/codexAnnotator.ts` - Core logic

### Claude Annotation

**Interactive (no script):**
1. Read the game JSON (`game-XX.json`) to get original text, FEN, and alternative analysis
2. Follow `claude-annotation.md` to generate segments in conversation
3. Write output directly to `game-XX.claude.json`

**Script-assisted (optional):**
The coordinator script provides convenience tooling for tracking progress and automating file I/O:
```bash
npx tsx scripts/annotate-game-claude.ts 1 --list                 # See annotation status
npx tsx scripts/annotate-game-claude.ts 1 --prompt 1w            # Generate prompt for move
echo '[...]' | npx tsx scripts/annotate-game-claude.ts 1 --write 1w  # Write segments
```

**When to use the script:**
- Spawning Task agents (subprocesses) that need structured input/output
- Tracking which moves have annotations vs which are missing
- Batch processing multiple moves

**When to skip the script:**
- Interactive annotation in conversation (just follow the guide)
- Manual editing of annotation files

**Key difference from Codex:**
Claude's approach is LLM-first only (no deterministic fallback). It uses judgment about what's "pedagogically valuable" rather than pattern matching.

### Comparison

| Aspect | Codex | Claude |
|--------|-------|--------|
| Primary method | LLM (interactive or batch) | LLM (interactive or batch) |
| Fallback | Deterministic script | None |
| Script required? | No (optional deterministic) | No (optional coordinator) |
| Storage | `game-XX.codex.json` | `game-XX.claude.json` |
| Guide | `codex-annotation.md` | `claude-annotation.md` |

---

## Stage 4: Runtime App (Next.js)

The app never calls an LLM. It reads JSON files and renders.

**Entry point:** `app/src/app/page.tsx`
- Loads base game JSON and both annotation files
- Passes them to `GameProvider`

```typescript
import game01Data from "@/data/games/game-01.json";
import game01CodexAnnotations from "@/data/games/game-01.codex.json";
import game01ClaudeAnnotations from "@/data/games/game-01.claude.json";

// Map game IDs to their annotation files
const annotationsMap = {
  1: { codex: game01CodexAnnotations, claude: game01ClaudeAnnotations },
  2: { codex: game02CodexAnnotations, claude: game02ClaudeAnnotations },
};
```

**State management:** `app/src/context/GameContext.tsx`
- Uses `useReducer` for state
- Tracks `currentMoveIndex` (-1 = starting position, 0+ = half-move index)
- Stores both `codexAnnotations` and `claudeAnnotations`
- Exposes annotations through context for components to consume

**Components:**
```
GameViewer
├── ChessBoard (react-chessboard v5)
│   └── Shows position, arrows, highlights
├── BoardControls
│   └── First, Prev, Play/Pause, Next, Last
├── MoveList
│   └── Clickable move table, highlights current
└── ExplanationPanel
    ├── Summary text
    ├── Principle tags
    ├── Text toggle (Original / Claude / Codex)
    └── AnnotatedText (renders segments based on toggle)
```

**Text style toggle:**
The UI provides a 3-way toggle:
- **Original** - Irving Chernev's original 1957 book text
- **Claude** - Claude's modernization (from `game-XX.claude.json`)
- **Codex** - Codex's modernization (from `game-XX.codex.json`)

Each toggle loads segments from the corresponding annotation file.

---

## The Data Model

**Core types:** `app/src/types/game.ts`

### Base Game Types
```typescript
interface Game {
  id: number;
  metadata: GameMetadata;
  opening?: MoveExplanation;      // Intro text
  moves: Move[];
}

interface HalfMove {
  san: string;                    // "Nf3"
  from: string; to: string;       // "g1" -> "f3"
  fenAfter: string;               // Position after move
  explanation: MoveExplanation;
}

interface MoveExplanation {
  original: string;               // Full book text
  summary: string;                // 1-2 sentence extract
  keyPrinciples: string[];        // ["Control the center", "Develop pieces"]
  source?: ExplanationSource;     // Hash + paragraphs for cache
}
```

### Separate Annotation Types
```typescript
interface GameAnnotations {
  gameId: number;
  annotator: "codex" | "claude";
  opening?: HalfMoveAnnotation;
  moves: MoveAnnotation[];
}

interface MoveAnnotation {
  moveNumber: number;
  white?: HalfMoveAnnotation;
  black?: HalfMoveAnnotation;
}

interface HalfMoveAnnotation {
  segments: AnnotationSegment[];
}

interface AnnotationSegment {
  type: "text" | "clickable";
  original: string;               // Book text for this segment
  text: string;                   // Modernized text
  board?: BoardVisualization;     // For clickable segments
  newParagraph?: boolean;         // Start new <p> before this
}

interface BoardVisualization {
  description: string;            // Caption
  fen: string;                    // Position to show
  highlights: string[];           // ["e4", "d4"]
  arrows?: { from: string; to: string }[];
}
```

---

## Why the Architecture Looks Like This

1. **Separate annotation files enable independent evolution.**
   Codex and Claude can have completely different segment boundaries. Improving one doesn't require touching the other. Users can compare quality.

2. **Determinism keeps chess correctness non-negotiable.**
   If a board is wrong, the lesson is wrong. FENs are computed with `chess.js`, not trusted from LLM output alone.

3. **Precomputation keeps the UI fast and offline-friendly.**
   All expensive work (parsing, LLM calls) happens at build time. Runtime is just JSON reading.

4. **Stable hashes prevent accidental loss of work.**
   Re-running the parser doesn't overwrite annotations unless the source text changed.

5. **Multiple annotation approaches give flexibility.**
   Use deterministic for bulk baseline, LLM-first for polish.

---

## Annotation Workflow Summary

### Interactive Annotation (Recommended)

Both Codex and Claude can annotate interactively in conversation - no scripts required:

1. **Parse the game** (if not already done): `npx tsx scripts/parse-game1.ts`
2. **Read game data** from `game-XX.json` (original text, FEN, alternative analysis)
3. **Follow the annotation guide** (`codex-annotation.md` or `claude-annotation.md`)
4. **Write segments** directly to `game-XX.codex.json` or `game-XX.claude.json`

### Script-Assisted Workflows (Optional)

**Codex deterministic annotator:**
```bash
npx tsx scripts/deterministic/annotate-game-codex.ts 1           # Pattern-based annotation
```

**Claude coordinator script:**
```bash
npx tsx scripts/annotate-game-claude.ts 1 --list                 # See annotation status
npx tsx scripts/annotate-game-claude.ts 1 --prompt 1w            # Generate prompt
echo '[...]' | npx tsx scripts/annotate-game-claude.ts 1 --write 1w  # Write segments
```

Use scripts when you need batch automation, progress tracking, or Task agent coordination.

---

## Where to Look in Code

| What | Where |
|------|-------|
| Parsers | `app/scripts/parse-game1.ts`, `parse-game2.ts` |
| Codex annotator (deterministic) | `app/scripts/deterministic/lib/codexAnnotator.ts` |
| Codex annotator CLI | `app/scripts/deterministic/annotate-game-codex.ts` |
| Claude annotator CLI | `app/scripts/annotate-game-claude.ts` |
| Base game data | `app/src/data/games/game-01.json` |
| Codex annotations | `app/src/data/games/game-01.codex.json` |
| Claude annotations | `app/src/data/games/game-01.claude.json` |
| Types | `app/src/types/game.ts` |
| State | `app/src/context/GameContext.tsx` |
| UI | `app/src/components/game/GameViewer.tsx` |
| Annotation guides | `llm-annotation-guide.md` (unified), `codex-annotation.md`, `claude-annotation.md` |

---

## How to Extend the System

### Add a new game
1. Create a parser (or extract move list to a config file).
2. Emit `game-0X.json`.
3. Add it to the game registry in `page.tsx`.
4. Run annotation workflow for both Codex and Claude.
5. Add annotation file imports to `page.tsx`.

### Improve annotations
- **Codex LLM:** Follow `codex-annotation.md`
- **Codex deterministic:** Update `deterministic/lib/codexAnnotator.ts`
- **Claude:** Follow `claude-annotation.md`, use Task agents

### Add a new annotator
1. Create annotation types if needed (or reuse `AnnotationSegment`)
2. Create `game-XX.<annotator>.json` files
3. Add import and mapping in `page.tsx`
4. Update `GameContext` to store the new annotations
5. Add toggle option in `ExplanationPanel`

---

## Current Weaknesses (Honest Assessment)

1. **Per-game parsers:** Each game needs its own script. A generic parser with a config file would reduce duplication.

2. **Manual move lists:** Moves are hardcoded because HTML is unreliable. This is correct but labor-intensive.

3. **No automated quality checks:** FEN validation happens in the annotator, but there's no CI step to verify segment structure.

4. **Claude annotation is interactive:** You run prompts through Task agents manually. A batch automation would help.

---

## Final Takeaway

This is a pipeline that turns prose into positions, and positions into understanding. The parser extracts structure. The annotators add teaching context. The app renders it all interactively.

The separate annotation file architecture means Codex and Claude can evolve independently, with different pedagogical approaches and segment boundaries. Users see the same original text but can compare how different LLMs choose to explain and visualize it.

Every clickable phrase shows exactly the board it promises. Every move leads to the right position. That's the contract.

