# Logical Chess Interactive Learning App - Technical Specification

## Project Overview

Transform Irving Chernev's "Logical Chess: Move By Move" into an interactive web application that makes chess education accessible to beginners through:
- Interactive chess board with move visualization (arrows)
- Move-by-move navigation with keyboard support
- AI-condensed explanations with expandable original book text
- Key chess principles highlighted as tags

---

## Source Material

### Book Structure
- **33 annotated games** organized in 3 sections:
  1. "The Kingside Attack" (Games 1-16)
  2. "The Queen's Pawn Opening" (Games 17-23)
  3. "The Chess Master Explains his Ideas" (Games 24-33)

### Content Format (from epub extraction)
- Games stored as HTML files: `epub_extracted/OEBPS/text00005.html` (Game 1), etc.
- Chess notation uses inline images for piece symbols
- Move explanations interspersed with notation
- Board diagrams marked with `(D)` in text
- Static diagram images: `Image00011.jpg`, etc.

### Piece Symbol Image Mapping
| Image File | Piece | Symbol |
|------------|-------|--------|
| Image00003.jpg | Knight | N |
| Image00004.jpg | King | K |
| Image00005.jpg | Queen | Q |
| Image00006.jpg | Rook | R |
| Image00007.jpg | Bishop | B |

---

## Scope

### MVP (Phase 1) - COMPLETE
- **Game 1 only:** von Scheve vs Teichmann, Berlin 1907
- 17 move pairs + final resignation (35 half-moves) with detailed explanations
- 9 board diagrams at key positions
- Core features: board display, navigation, explanations, keyboard controls

### Future Phases
- Remaining 32 games
- Game selector
- Practice mode (guess the move)
- Progress tracking
- Dark mode
- Mobile responsive layout with tabs

---

## Tech Stack

### Core Framework
- **Next.js 16.1.4** (App Router) - React framework with SSR/SSG
- **React 19** - UI components
- **TypeScript 5** - Type safety

### Chess Libraries
- **react-chessboard** (v5.8.6) - Interactive board with arrow support
  - Note: v5 uses an `options` prop API (different from v4's individual props)
- **chess.js** (v1.0.0) - Game logic, FEN generation, move validation

### Styling
- **Tailwind CSS v4** - Utility-first CSS (via @tailwindcss/postcss)
- **lucide-react** - Icons (ChevronsLeft, ChevronLeft, Play, Pause, etc.)

### Build Tools
- **jsdom** - HTML parsing for content extraction
- **tsx** - TypeScript script execution
- **@types/jsdom** - TypeScript definitions for jsdom

---

## Data Model

### TypeScript Interfaces

```typescript
// src/types/game.ts

export interface Game {
  id: number;                          // Game number (1-33)
  metadata: GameMetadata;
  opening?: MoveExplanation;           // Intro text shown at starting position
  moves: Move[];
  diagrams: DiagramPosition[];
}

// Note: Game-ending moves like "Resigns" use san: "Resigns" or "0-1"
// with explanation text about why the game ended

export interface GameMetadata {
  gameNumber: number;
  white: string;                       // "von Scheve"
  black: string;                       // "Teichmann"
  location: string;                    // "Berlin"
  year: number;                        // 1907
  opening: string;                     // "Giuoco Piano"
  result: "1-0" | "0-1" | "1/2-1/2";
  section: string;                     // "The Kingside Attack"
}

export interface Move {
  moveNumber: number;                  // 1, 2, 3...
  white: HalfMove | null;
  black: HalfMove | null;
}

export interface HalfMove {
  san: string;                         // Standard Algebraic: "e4", "Nf3", "O-O"
  uci: string;                         // UCI format: "e2e4", "g1f3"
  from: string;                        // "e2"
  to: string;                          // "e4"
  piece: PieceType;                    // "p", "n", "b", "r", "q", "k"
  captured?: PieceType;
  promotion?: PieceType;
  isCheck: boolean;
  isCheckmate: boolean;
  isCastle: "kingside" | "queenside" | null;
  fenAfter: string;                    // Position after this move
  diagramId?: string;                  // If "(D)" appears after this move
  explanation: MoveExplanation;
}

export interface MoveExplanation {
  original: string;                    // Full original text (plain text, piece symbols preserved)
  summary: string;                     // Condensed (1-2 sentences)
  keyPrinciples: string[];             // Extracted chess principles
  alternatives?: AlternativeMove[];    // Legacy/simple alternatives
  alternativeAnalysis?: AlternativeAnalysis[];
  source?: ExplanationSource;          // Optional hash + paragraphs for LLM reuse
}

export interface ExplanationSource {
  hash: string;                        // Stable hash of original paragraphs
  paragraphs: string[];                // Original paragraphs (after italics conversion)
}

export interface BoardVisualization {
  description: string;                 // Caption shown with the board
  fen: string;                         // Position to show
  highlights: string[];                // Squares to highlight (e.g., ["e5", "d4"])
  arrows?: { from: string; to: string }[];
}

export interface AlternativeAnalysis {
  san: string;
  fullNotation: string;
  fen: string;
  assessment: "best" | "good" | "dubious" | "bad";
  quote: string;
}

export interface AlternativeMove {
  san: string;
  assessment: "good" | "bad" | "inferior" | "interesting";
  explanation: string;
}

export interface DiagramPosition {
  id: string;
  afterMoveIndex: number;
  fen: string;
  originalImagePath?: string;
}

export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";
```

---

## Component Architecture

### Component Tree (Implemented)

```
App (page.tsx)
├── Header
│   └── Game metadata display
└── GameProvider (context)
    └── GameViewer
        ├── ChessBoard (react-chessboard wrapper)
        ├── BoardControls
        │   ├── FirstMoveButton (ChevronsLeft)
        │   ├── PrevMoveButton (ChevronLeft)
        │   ├── PlayPauseButton (Play/Pause)
        │   ├── NextMoveButton (ChevronRight)
        │   └── LastMoveButton (ChevronsRight)
        ├── MoveList
        │   └── MoveButton (clickable, highlights current)
        └── ExplanationPanel
            ├── Move header (SAN notation)
            ├── Summary text
            ├── PrincipleTags (blue pills)
            ├── ExpandToggle (ChevronDown/Up)
            └── FullExplanation (collapsible original text)
```

### State Management

Using React Context + useReducer:

```typescript
// src/context/GameContext.tsx

interface GameState {
  game: Game;
  currentMoveIndex: number;      // -1 = starting position, 0+ = half-move index
  isPlaying: boolean;            // Auto-play mode
  showFullExplanation: boolean;
}

type GameAction =
  | { type: 'GO_TO_MOVE'; index: number }
  | { type: 'NEXT_MOVE' }
  | { type: 'PREV_MOVE' }
  | { type: 'FIRST_MOVE' }
  | { type: 'LAST_MOVE' }
  | { type: 'TOGGLE_PLAY' }
  | { type: 'STOP_PLAY' }
  | { type: 'TOGGLE_EXPLANATION' };

// Context provides:
interface GameContextValue {
  state: GameState;
  dispatch: React.Dispatch<GameAction>;
  currentFen: string;           // Computed from game data
  currentHalfMove: HalfMove | null;
  totalHalfMoves: number;
  lastMove: { from: string; to: string } | null;  // For arrow display
}
```

---

## react-chessboard v5 API

The library changed significantly from v4 to v5. All props are now passed via an `options` object:

```typescript
// Arrow type (v5)
type Arrow = {
  startSquare: string;
  endSquare: string;
  color: string;
};

// Usage
<Chessboard
  options={{
    position: fenString,
    allowDragging: false,
    arrows: [{ startSquare: "e2", endSquare: "e4", color: "rgba(255, 170, 0, 0.8)" }],
    boardOrientation: "white",
    boardStyle: { borderRadius: "4px", boxShadow: "..." },
  }}
/>
```

---

## UI/UX Design

### Desktop Layout (1024px+) - Implemented

```
+------------------------------------------------------------------+
|  Header: "Logical Chess: Move By Move" | Game 1 of 33            |
|          von Scheve vs Teichmann · Berlin 1907 · Giuoco Piano    |
+------------------------------------------------------------------+
|                              |                                    |
|                              |  Move List (scrollable, 300px max) |
|      Chess Board             |  +------------------------------+  |
|      (500x500px max)         |  | 1. e4    e5                  |  |
|                              |  | 2. Nf3   Nc6  ← highlighted  |  |
|      [Orange arrow showing   |  | 3. Bc4   Bc5                 |  |
|       last move]             |  | ...                          |  |
|                              |  +------------------------------+  |
|  +------------------------+  |                                    |
|  | ⏮ | ◀ | ▶/⏸ | ▶ | ⏭ |  |  Explanation Panel                 |
|  +------------------------+  |  +------------------------------+  |
|                              |  | Nf3                           |  |
|                              |  |                                |  |
|                              |  | Summary text here...          |  |
|                              |  |                                |  |
|                              |  | [Control center] [Develop...]  |  |
|                              |  |                                |  |
|                              |  | ▼ Show full explanation        |  |
|                              |  +------------------------------+  |
+------------------------------------------------------------------+
```

### Keyboard Navigation (Implemented)

| Key | Action |
|-----|--------|
| ← | Previous move |
| → | Next move |
| Home | Go to start |
| End | Go to final position |
| Space | Toggle auto-play |

---

## Project Structure (Actual)

```
LogicalChess/
├── epub_extracted/              # Source epub content
│   └── OEBPS/
│       ├── text00005.html       # Game 1 HTML
│       └── Image*.jpg           # Piece symbols & diagrams
├── Logical Chess Spec.md        # This file
├── Architecture.md              # Detailed architecture guide
├── codex-annotation.md          # Codex LLM annotation guide
├── claude-annotation.md         # Claude LLM annotation guide
└── app/                         # Next.js application
    ├── scripts/
    │   ├── parse-game1.ts         # Game 1 parser (uses known moves)
    │   ├── parse-game2.ts         # Game 2 parser (uses known moves)
    │   ├── annotate-game-claude.ts # Claude annotation coordinator
    │   ├── extract-annotations.js # Extract annotations to separate files
    â   âââ deterministic/          # Deterministic annotator (alternative)
    â       âââ annotate-game-codex.ts # Codex annotator CLI (deterministic)
    â       âââ eval-codex-annotator.ts # Regression harness
    â       âââ lib/codexAnnotator.ts  # Shared annotation logic (variation chaining)
    ├── src/
    │   ├── app/
    │   │   ├── layout.tsx
    │   │   ├── page.tsx         # Home page - loads game + annotation files
    │   │   └── globals.css
    │   ├── components/
    │   │   ├── chess/
    │   │   │   ├── ChessBoard.tsx
    │   │   │   └── BoardControls.tsx
    │   │   ├── game/
    │   │   │   ├── GameViewer.tsx
    │   │   │   ├── MoveList.tsx
    │   │   │   ├── ExplanationPanel.tsx
    │   │   │   └── AnnotatedText.tsx  # Renders segments from annotation files
    │   │   └── layout/
    │   │       └── Header.tsx
    │   ├── context/
    │   │   └── GameContext.tsx    # Stores game + codex/claude annotations
    │   ├── hooks/
    │   │   ├── useAutoPlay.ts
    │   │   └── useKeyboardNavigation.ts
    │   ├── types/
    │   │   └── game.ts            # Includes GameAnnotations types
    │   └── data/
    │       └── games/
    │           ├── game-01.json        # Base game data
    │           ├── game-01.codex.json  # Codex annotations (separate)
    │           ├── game-01.claude.json # Claude annotations (separate)
    │           ├── game-02.json
    │           ├── game-02.codex.json
    │           └── game-02.claude.json
    ├── package.json
    ├── tsconfig.json
    └── tailwind.config.ts
```

---

## Content Processing Pipeline

### Parsing (Deterministic, required for all approaches)

Due to the complex HTML structure where black moves are split across multiple `<b>` tags, we use a hybrid parsing strategy (known moves + HTML extraction), but the parser itself stays deterministic:

1. **Known Moves Array**: The game moves are defined explicitly (verified against the book)
2. **Explanation Extraction**: Parse HTML to extract explanation text keyed by move number
   - **Intro text**: All paragraphs before the first move are stored as `game.opening` and shown at the start position
   - **Result text**: Paragraphs after a centered result marker (`1-0`, `0-1`, `1/2-1/2`) are stored as a final resign pseudo-move
   - **Reuse**: The explanation hash is used to decide whether existing annotation files (`game-XX.codex.json`, `game-XX.claude.json`) can be reused; the parser should not modify them
3. **FEN Generation**: Use chess.js to replay moves and generate FEN strings
4. **Summary Generation**: Currently uses heuristic extraction (first 1-2 sentences)
5. **Principle Extraction**: Pattern matching for common chess principles

### Annotation approaches (choose one; LLM-first is primary)

1. **LLM-first (primary)**: Use the workflow in `codex-annotation.md` or `claude-annotation.md`.
   - The LLM produces `game-XX.codex.json` or `game-XX.claude.json` with segments and board payloads.
   - This runs *after* parsing. The parser does not call an API.
2. **Deterministic annotator (alternative, not used in practice)**:
   - CLI: `npx tsx scripts/deterministic/annotate-game-codex.ts <gameNumber>`
   - Purpose: pattern-matching baseline that writes `game-XX.codex.json` with clickable segments + boards.
   - Related tools live under `app/scripts/deterministic/` (including the regression harness).
3. **Hybrid LLM advisory (alternative)**: Follow `docs/deterministic/codex-annotator.md`.
   - LLM proposes intent/spans; deterministic validation builds legal boards.

**Variation Chaining Rule (Deterministic/Hybrid Annotators)**
- Variation lines must advance their own board state within a paragraph.
- Example: a sequence like `5 d4, 5...exd4, 6 cxd4` should show the position after each prior step, not the mainline position for move 6.
- The shared annotator keeps a variation FEN and advances it across sequential references. When the sequence breaks, it resets to the position before the newly referenced move.
- If prose skips an opponent reply but continues the variation on the same side (for example, `7...Na5 8 Bd3 ... 9 b4`), the annotator treats it as a chained variation and applies the move from the referenced side.
- Bare SAN references (like `Qxe4+`) are detected even when no move number is present. If they follow a numbered reference, they continue the variation chain; otherwise they anchor to the current position.
- Check and mate markers (`+` / `#`) are treated as part of the move reference so they remain clickable.

**LLM Cache / Reuse Behavior**
- Each explanation stores a stable `source.hash` derived from the original paragraphs.
- On re-parse, if the hash matches the previous JSON, keep the prior annotation files and skip regeneration (no LLM call).
- To force re-generation: edit the source HTML text (changes the hash) or delete `source` from the JSON.

```typescript
// scripts/parse-game1.ts

const GAME1_MOVES = [
  "e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Qe7",
  "O-O", "d6", "d4", "Bb6", "a4", "a6", "a5", "Ba7",
  "h3", "Nf6", "dxe5", "Nxe5", "Nxe5", "Qxe5", "Nd2", "Bxh3",
  "gxh3", "Qg3+", "Kh1", "Qxh3+", "Kg1", "Ng4", "Nf3", "Qg3+",
  "Kh1", "Bxf2"
];

// Extract explanations from HTML by matching centered <p> elements
// with move numbers, then collecting subsequent non-centered paragraphs
```

### Principle Detection Patterns

```typescript
const principles = [];
if (/centre|center/.test(text) && /control|occupy/.test(text)) {
  principles.push("Control the center");
}
if (/develop/.test(text) && /piece/.test(text)) {
  principles.push("Develop pieces");
}
if (/castle/.test(text) && /early|king|safe/.test(text)) {
  principles.push("Castle early");
}
if (/knight.*before.*bishop/.test(text)) {
  principles.push("Knights before bishops");
}
// ... more patterns
```

---

## Dependencies (Actual)

```json
{
  "dependencies": {
    "next": "^16.1.4",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "react-chessboard": "^5.8.6",
    "chess.js": "^1.0.0",
    "lucide-react": "^0.469.0"
  },
  "devDependencies": {
    "typescript": "^5.7.3",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@types/node": "^22.0.0",
    "@types/jsdom": "^21.0.0",
    "tailwindcss": "^4.0.0",
    "@tailwindcss/postcss": "^4.0.0",
    "jsdom": "^26.0.0",
    "tsx": "^4.0.0",
    "eslint": "^9.0.0",
    "eslint-config-next": "^16.0.0"
  }
}
```

---

## Implementation Status

### Phase 1: Data Preparation ✅
1. ✅ TypeScript type definitions created
2. ✅ HTML parser script for Game 1 (hybrid approach)
3. ✅ FEN generation using chess.js
4. ⏳ AI summaries (currently using heuristic extraction)
5. ✅ Output `data/games/game-01.json` (35 half-moves, 9 diagrams)

### Phase 2: Core UI ✅
1. ✅ Next.js 16 project with Tailwind v4
2. ✅ GameContext with reducer
3. ✅ ChessBoard component with react-chessboard v5
4. ✅ BoardControls component
5. ✅ Keyboard navigation (arrows, Home, End, Space)

### Phase 3: Content Display ✅
1. ✅ MoveList with click navigation and highlighting
2. ✅ ExplanationPanel with expand/collapse
3. ✅ Principle tags (blue pills)
4. ✅ Auto-play functionality (2 second interval)

### Phase 4: Polish ⏳
1. ⏳ Mobile responsive layout with tabs
2. ⏳ Accessibility improvements
3. ⏳ Loading states
4. ⏳ Error handling

### Phase 5: Enhanced Explanations ⏳

#### Feature 1: Visual Mini-Boards in Explanations
Show inline chess boards that illustrate the explanation text.

**Examples:**
- "The knight exerts pressure on e5 and d4" → Mini-board showing knight + highlighted squares
- "Choose from: 2...f6; 2...Qf6; 2...Qe7" → Grid of mini-boards showing each alternative
- "2...f6: Terrible!" → Mini-board with the bad move highlighted

**New Types:**
```typescript
interface HalfMoveAnnotation {
  segments: AnnotationSegment[];
}

interface AnnotationSegment {
  type: "text" | "clickable";        // 'clickable' = text that shows a board when clicked
  original: string;                  // Original book text for this segment
  text: string;                      // 5th-grade modernization
  board?: BoardVisualization;        // Board visualization (for clickable types)
  newParagraph?: boolean;            // If true, start a new <p> before this segment
}

interface BoardVisualization {
  description: string;           // Caption shown with the board
  fen: string;                   // Position to show
  highlights: string[];          // Squares to highlight (e.g., ["e5", "d4"])
  arrows?: { from: string; to: string }[];
}

interface AlternativeAnalysis {
  san: string;                   // "f6", "Qf6", etc.
  fullNotation: string;          // "2...f6"
  fen: string;                   // Position after this move
  assessment: 'best' | 'good' | 'dubious' | 'bad';
  quote: string;                 // The explanation quote for this move
}
```

**Key Design Decision: Parallel Text Segments**

Each segment contains THREE text versions (original, claude, codex), with board data shared:
- Identifies clickable regions once, applies to all text versions
- Toggle switches which text field to render
- Ensures all three versions stay aligned by concept
- Allows direct quality comparison between Claude and Codex annotations

**Paragraph Structure Preservation**

The parser automatically preserves the original book's paragraph structure:
1. **HTML parsing**: Each `<p>` tag in the epub becomes a separate segment
2. **Italics conversion**: `<i>` and `<em>` tags are converted to `*asterisks*` for emphasis
3. **newParagraph flag**: Set to `true` for all segments except the first (creates `<p>` breaks in rendering)
4. **Automatic segmentation**: If no manual annotations exist, parser creates segments from paragraphs

**Example from epub HTML:**
```html
<p>This is an excellent opening move.</p>
<p>How shall Black reply to White's first move?</p>
<p><i>Black must fight for an equal share of the good squares.</i></p>
```

**Becomes:**
```json
{
  "segments": [
    {
      "type": "text",
      "original": "This is an excellent opening move.",
      "modern": "This is a great opening move."
    },
    {
      "type": "text",
      "original": "How shall Black reply to White's first move?",
      "modern": "How should Black respond?",
      "newParagraph": true
    },
    {
      "type": "text",
      "original": "*Black must fight for an equal share of the good squares.*",
      "modern": "*Black must fight for an equal share of the good squares.*",
      "newParagraph": true
    }
  ]
}
```

**Board Context Rules**
- Default to full game positions for boards (use the real FEN after the referenced move/line).
- Use simplified/minimal boards ONLY for abstract comparisons (e.g., center vs edge), and treat that as the exception.
- Prefer highlights/arrows to focus attention rather than removing pieces from the position.

**Multi-move Segmentation Rule**
- If a sentence references multiple moves/plies, split it into separate segments (one per move) with its own board for each step.
- Do not compress multi-move lines into a single clickable segment.

**Clickable Move Rule**
- Every move notation shown in text must be clickable (SAN, move numbers, or “...”, e.g., “8...Bxa5”, “9 d5”, “10 Qa4+”).
- Walk the reader through every described step (no implied moves left unshown). If the text describes a sequence (e.g., pawn trade), include clickable steps that show each move in the line.
- Any explicit board reference should be clickable, even without notation:
  - Square mentions like “guard h2” or “the g3-square”
  - Piece/pawn square claims like “bishop on a7” or “queen at e5”
  - Pawn/piece file references like “the f-pawn” (infer the correct square from the position, e.g., f2/f7)
  - Concrete attack/defense claims on a named target (e.g., “the f-pawn is attacked by ... and defended by ...”)

**Progressive Position Rule**
- When a sentence describes a sequence and then a resulting position (e.g., “After the trade, White has a strong center”), the board for the result must show the position AFTER the preceding steps, not the current position.
- In other words: each board should reflect the most recent step described in the text, progressing forward through the line.

**New Components:**
- `MiniBoard.tsx` - Small (120-150px) board with highlights via `customSquareStyles`
- `AlternativesPanel.tsx` - Grid of alternative moves with mini-boards and assessment badges
- `AnnotatedText.tsx` - Renders explanation with inline board visualizations

#### Feature 2: Modernized Text Toggle (3-Way)
Provide simplified, 5th-grade-readable versions of explanations from two different annotation approaches.

**Requirements:**
- Remove archaic phrases: "in compliance with the precept", "cogency of this principle"
- Use simple words: "because" not "since", "helps" not "facilitates"
- Keep ALL chess details and thought process intact
- Target: 5th grade reading level (~10-11 years old)
- Default: Show Claude's modernization
- Toggle: Switch between "Claude" | "Codex" | "Original"
- Persist preference in localStorage

**Three Text Styles:**
1. **Original** - Irving Chernev's original 1957 book text
2. **Claude** - Claude Sonnet's modernization (5th-grade level)
3. **Codex** - Codex's modernization (5th-grade level)

This allows direct comparison of annotation quality between LLMs.

**Example transformation:**
- **Original**: "The knight comes into play early in the game, in compliance with the precept: develop knights before bishops! One reason for the cogency of this principle is that the knight takes shorter steps than the bishop."
- **Modernized**: "The knight comes out early, following the rule: develop knights before bishops! Why? Because knights move in short hops while bishops can zoom across the whole board in one move."

**Data Model Update:**
```typescript
interface MoveExplanation {
  original: string;                      // Original book text
  summary: string;
  keyPrinciples: string[];
  alternatives?: AlternativeMove[];      // Legacy/simple alternatives
  alternativeAnalysis?: AlternativeAnalysis[];
  source?: ExplanationSource;            // Hash + paragraphs for safe reuse
}
```

**Annotation Workflow (LLM-first primary):**
1. Run the parser for the target game to extract base structure (no LLM). Example: `npx tsx scripts/parse-game2.ts`
2. Use the LLM-first workflow in `codex-annotation.md` (or `claude-annotation.md`) to generate `game-XX.codex.json` / `game-XX.claude.json`.
5. Re-run the parser as needed; matching `source.hash` lets you reuse existing annotation files.

**UI Updates (`ExplanationPanel.tsx`):**
1. Add toggle state: `const [showOriginalText, setShowOriginalText] = useState(false)`
2. Show toggle switch at top of expanded explanation
3. Render appropriate text version based on toggle
4. Persist to localStorage

#### Problem: Semantic Analysis Required for Clickable Text

Initial implementation used regex patterns to identify clickable move notations (e.g., "2...f6"). However, this approach fails for:

1. **Descriptive text that implies board positions**: "The knight exerts pressure on two of the strategically important squares in the centre, e5 and d4" - the entire sentence should be clickable, not just a separate "[View: ...]" link
2. **Extended move descriptions**: "2...f6: 'Terrible! My f-pawn occupies a square...'" - the whole quote should be clickable, not just "f6"
3. **Conceptual references**: "the f1-bishop can reach all the way to a6" - requires understanding that this describes a diagonal and should show the bishop's range

**Root cause**: Identifying which text spans describe board positions requires semantic understanding, not pattern matching.

#### Solution: LLM-Powered Preprocessing

Use an LLM after parsing (still build time) to:

1. **Identify clickable spans**: Find text that describes board positions, piece movements, or tactical concepts
2. **Generate board visualizations**: For each span, determine FEN, highlights, and arrows
3. **Modernize text**: Simplify archaic language while preserving chess content
4. **Preserve formatting**: Maintain paragraph breaks and italics for readability

**Benefits**:
- Runtime rendering stays fast (no LLM calls)
- Semantic understanding enables rich annotations
- Single call handles both annotation and modernization
- Cost is only at build time

**Annotation Guides (agent-agnostic)**
- `codex-annotation.md` - Primary LLM-first workflow using Codex in this repo (no API required)
- `claude-annotation.md` - Alternate LLM-first workflow using Task agents (no API keys in scripts)

**CRITICAL ARCHITECTURE NOTE:**
- `parse-game*.ts` never calls an LLM API.
- Parsers only extract paragraphs and create base structure + FENs.
- LLM annotation happens outside the parser (manual workflows or separate annotator tools).
- Do not add API key code to parser scripts.

#### Implementation Order for Phase 5 (LLM-first)
1. Types (`types/game.ts`) - Add new interfaces
2. MiniBoard (`components/chess/MiniBoard.tsx`) - Reusable component
3. AnnotatedText - Inline boards with text, render paragraphs and italics
4. Update ExplanationPanel - Toggle + integrate components
5. AlternativesPanel - Alternative moves grid
6. Regenerate JSON - Run parser
7. Run LLM-first annotation (`codex-annotation.md`) to generate `game-XX.codex.json` / `game-XX.claude.json`

#### Optional alternatives
- **Deterministic annotator (alternative)**: `app/scripts/deterministic/` contains the CLI (`annotate-game-codex.ts`), core rules (`lib/codexAnnotator.ts`), and regression harness (`eval-codex-annotator.ts`).
- **Hybrid advisory workflow**: `docs/deterministic/codex-annotator.md` describes an LLM advisory layer validated by the deterministic annotator.

---

## Running the Application

```bash
# Install dependencies
cd app
npm install

# Parse game data (choose a game)
npx tsx scripts/parse-game2.ts

# LLM-first annotation (primary; see codex-annotation.md)
# - Generate game-XX.codex.json / game-XX.claude.json with modern text and segments.

# Deterministic annotation (optional alternative)
# Force a full refresh after annotator fixes
npx tsx scripts/deterministic/annotate-game-codex.ts 2 --mode overwrite

# Development server
npm run dev
# Open http://localhost:3000

# Production build
npm run build
npm start
```

---

## Design Decisions

### Why react-chessboard v5?
- Latest version with active maintenance
- TypeScript support
- Arrow visualization via `arrows` option
- Note: API changed significantly from v4 (options prop pattern)

### Why hybrid parsing (known moves + HTML extraction)?
- The epub HTML splits black moves across multiple `<b>` tags
- Fully automatic parsing proved unreliable
- Known moves ensure 100% accuracy for game state
- Explanations still extracted automatically from HTML

### Why heuristic summaries vs AI?
- MVP simplicity - first 1-2 sentences work reasonably well
- Can upgrade to Claude API for better summaries later
- Avoids API costs and latency for initial development

### Why Context + useReducer vs Redux?
- Simpler for single-game MVP scope
- Less boilerplate
- React 19 built-in, no extra dependencies
- Easy to upgrade later if needed

---

## Key Source Files

| File | Purpose |
|------|---------|
| `epub_extracted/OEBPS/text00005.html` | Game 1 content (moves + explanations) |
| `app/scripts/parse-game1.ts` | Parser that generates `game-01.json` |
| `app/scripts/parse-game2.ts` | Parser that generates `game-02.json` |
| `app/scripts/deterministic/annotate-game-codex.ts` | Shared Codex annotator CLI |
| `app/scripts/deterministic/lib/codexAnnotator.ts` | Shared annotation logic with variation chaining |
| `app/src/data/games/game-01.json` | Preprocessed game 1 data |
| `app/src/data/games/game-02.json` | Preprocessed game 2 data |
| `app/src/context/GameContext.tsx` | State management |
| `app/src/components/chess/ChessBoard.tsx` | Board display with arrows |
| `app/src/components/game/GameViewer.tsx` | Main game interface |

