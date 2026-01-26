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
  alternatives?: AlternativeMove[];
  source?: ExplanationSource;          // Optional hash + paragraphs for LLM reuse
}

export interface ExplanationSource {
  hash: string;                        // Stable hash of original paragraphs
  paragraphs: string[];                // Original paragraphs (after italics conversion)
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
└── app/                         # Next.js application
    ├── scripts/
    │   └── parse-game1.ts       # Game 1 parser (uses known moves)
    ├── src/
    │   ├── app/
    │   │   ├── layout.tsx
    │   │   ├── page.tsx         # Home page with GameViewer
    │   │   └── globals.css
    │   ├── components/
    │   │   ├── chess/
    │   │   │   ├── ChessBoard.tsx
    │   │   │   └── BoardControls.tsx
    │   │   ├── game/
    │   │   │   ├── GameViewer.tsx
    │   │   │   ├── MoveList.tsx
    │   │   │   └── ExplanationPanel.tsx
    │   │   └── layout/
    │   │       └── Header.tsx
    │   ├── context/
    │   │   └── GameContext.tsx
    │   ├── hooks/
    │   │   ├── useAutoPlay.ts
    │   │   └── useKeyboardNavigation.ts
    │   ├── types/
    │   │   └── game.ts
    │   └── data/
    │       └── games/
    │           └── game-01.json  # Preprocessed game data
    ├── package.json
    ├── tsconfig.json
    └── tailwind.config.ts
```

---

## Content Processing Pipeline

### Parsing Approach (Implemented)

Due to the complex HTML structure where black moves are split across multiple `<b>` tags, we use a hybrid approach:

1. **Known Moves Array**: The game moves are defined explicitly (verified against the book)
2. **Explanation Extraction**: Parse HTML to extract explanation text keyed by move number
   - **Intro text**: All paragraphs before the first move are stored as `game.opening` and shown at the start position
   - **Result text**: Paragraphs after a centered result marker (`1-0`, `0-1`, `1/2-1/2`) are stored as a final resign pseudo-move
   - **LLM reuse**: If a previous `game-XX.json` exists and the explanation hash matches, preserve its LLM-generated `modernized` and `annotated` fields
3. **FEN Generation**: Use chess.js to replay moves and generate FEN strings
4. **Summary Generation**: Currently uses heuristic extraction (first 1-2 sentences)
5. **Principle Extraction**: Pattern matching for common chess principles

**LLM Cache / Reuse Behavior**
- Each explanation stores a stable `source.hash` derived from the original paragraphs.
- On re-parse, if the hash matches the previous JSON, keep the prior `modernized` and `annotated` output (no LLM call).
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
interface AnnotatedExplanation {
  segments: ExplanationSegment[];
}

interface ExplanationSegment {
  type: 'text' | 'clickable';    // 'clickable' = text that shows a board when clicked
  original: string;              // Original book text for this segment
  modern: string;                // Simplified 5th-grade text for this segment
  board?: BoardVisualization;    // Only for 'clickable' type
  newParagraph?: boolean;        // If true, start a new <p> before this segment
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

Each segment contains BOTH original and modern text, with board data shared:
- Identifies clickable regions once, applies to both text versions
- Toggle switches which text field to render
- Ensures original/modern stay aligned by concept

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

**New Components:**
- `MiniBoard.tsx` - Small (120-150px) board with highlights via `customSquareStyles`
- `AlternativesPanel.tsx` - Grid of alternative moves with mini-boards and assessment badges
- `AnnotatedText.tsx` - Renders explanation with inline board visualizations

#### Feature 2: Modernized Text Toggle
Provide a simplified, 5th-grade-readable version of explanations.

**Requirements:**
- Remove archaic phrases: "in compliance with the precept", "cogency of this principle"
- Use simple words: "because" not "since", "helps" not "facilitates"
- Keep ALL chess details and thought process intact
- Target: 5th grade reading level (~10-11 years old)
- Default: Show modernized text
- Toggle: Switch between "Modern" (default) and "Original"
- Persist preference in localStorage

**Example transformation:**
- **Original**: "The knight comes into play early in the game, in compliance with the precept: develop knights before bishops! One reason for the cogency of this principle is that the knight takes shorter steps than the bishop."
- **Modernized**: "The knight comes out early, following the rule: develop knights before bishops! Why? Because knights move in short hops while bishops can zoom across the whole board in one move."

**Data Model Update:**
```typescript
interface MoveExplanation {
  original: string;                        // Original book text
  modernized: string;                      // NEW: Simplified text
  summary: string;
  keyPrinciples: string[];
  annotated?: AnnotatedExplanation;        // NEW: Structured with boards
  alternatives?: AlternativeAnalysis[];    // ENHANCED: With FEN
}
```

**Parser Updates (`parse-game1.ts`):**
1. Add `modernizeText(original: string): string` function
2. Add `parseExplanationAnnotations(text: string, fenBefore: string)` function
3. Extract alternative moves and generate FENs with chess.js
4. Map assessment words: "Terrible!" → bad, "Eureka!" → best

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

Use Claude API during data generation (build time) to:

1. **Identify clickable spans**: Find all text that describes board positions, piece movements, or tactical concepts
2. **Generate board visualizations**: For each span, determine FEN, highlights, and arrows
3. **Modernize text**: Simplify archaic language while preserving chess content
4. **Preserve formatting**: Maintain paragraph breaks and italics for readability

**Benefits**:
- Runtime rendering stays fast (no LLM calls)
- Semantic understanding enables rich annotations
- Single API call handles both annotation and modernization
- Cost is only at build time

**LLM Prompt Structure** (using Claude Sonnet for quality):

**Model Choice: Claude Sonnet (not Haiku)**
- Haiku was too literal, linked abstract words like "centre" without pedagogical value
- Haiku missed important examples like knight center vs edge comparison
- Sonnet correctly identifies which board positions are worth visualizing
- Cost: ~$0.015 per move × 36 moves/game = $0.54/game × 33 games = ~$18 total (one-time)
- Quality difference justifies the cost for this educational tool

**Complete Sonnet Prompt:**

```
You are analyzing chess move explanations for an interactive learning app.

Move: [SAN]
FEN after move: [FEN]

Explanation ([N] paragraphs):
P1: [paragraph 1 text]
P2: [paragraph 2 text]
...

Return ONLY a valid JSON array with segments. Make text clickable when it provides PEDAGOGICALLY VALUABLE board visualizations:

✅ MAKE CLICKABLE:
- Specific squares: "c5, d5, e5 and f5" → show highlighted squares
- Move notations: "h6 or a6" → show those move positions
- Comparative examples: "A knight in the centre attacks 8 squares, at the side only 4" → show knight range comparison
- Future positions: "2 d4" → show position after that move
- Piece power demonstrations with specific squares/positions
- Diagonal/file/rank references: "the f1-bishop can reach a6" → show diagonal
- Alternative move quotes: "2...f6: 'Terrible!...'" → show position after that move

❌ DON'T MAKE CLICKABLE:
- Abstract words without specific squares: "the centre" alone
- Generic principles: "control the center" without showing HOW
- Text where visualization adds no pedagogical value

CRITICAL: For comparative examples like the knight (center vs edge), create a clickable segment that shows the visual comparison - this is highly valuable for learning!

Segment structure:
{
  "type": "text" | "clickable",
  "original": "original text",
  "modern": "5th-grade simplified text (keep ALL chess content, just simpler words)",
  "board": {  // only for clickable
    "description": "what this visualization teaches",
    "fen": "accurate FEN position",
    "highlights": ["e4", "d4"],  // all relevant squares
    "arrows": []
  },
  "newParagraph": true  // true for P2-P7, false for P1 and continuations within paragraph
}

Return ONLY the JSON array, no markdown code blocks or explanations.
```

**Additional Examples:**

Example 2 - Square lists:
```
Input: "The two pawns will then control four squares on the fifth rank, c5, d5, e5 and f5"

Output:
{
  "type": "clickable",
  "original": "The two pawns will then control four squares on the fifth rank, c5, d5, e5 and f5",
  "modern": "The two pawns will control c5, d5, e5, and f5",
  "board": {
    "description": "White pawns on e4 and d4 control the fifth rank",
    "fen": "rnbqkbnr/pppppppp/8/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 1",
    "highlights": ["e4", "d4", "c5", "d5", "e5", "f5"],
    "arrows": []
  }
}
```

Example 3 - Piece attacks:
```
Input: "The knight exerts pressure on two of the strategically important squares in the centre, e5 and d4."

Output:
{
  "type": "clickable",
  "original": "The knight exerts pressure on two of the strategically important squares in the centre, e5 and d4.",
  "modern": "The knight attacks two super important central squares: e5 and d4.",
  "board": {
    "description": "Knight on f3 attacks e5 and d4",
    "fen": "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
    "highlights": ["f3", "e5", "d4"],
    "arrows": [{"from": "f3", "to": "e5"}, {"from": "f3", "to": "d4"}]
  }
}
```

Example 4 - Diagonal references:
```
Input: "The bishop can sweep the length of the chessboard in one move (notice how the f1-bishop can reach all the way to a6)."

Output:
{
  "type": "clickable",
  "original": "notice how the f1-bishop can reach all the way to a6",
  "modern": "the f1-bishop could reach all the way to a6 in just one move",
  "board": {
    "description": "The f1-bishop's diagonal reaches from f1 to a6",
    "fen": "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
    "highlights": ["f1", "e2", "d3", "c4", "b5", "a6"],
    "arrows": [{"from": "f1", "to": "a6"}]
  }
}
```

**Key Efficiency: Parallel Segments**

Each segment contains BOTH original and modern text with shared board data:
- Clickable regions identified once, apply to both versions
- No duplication of board visualization work
- Original and modern text stay aligned by concept
- Toggle simply switches which text field to render

#### LLM-Powered Annotation Process

**Using Claude Code to Generate All Annotations:**

Since we don't have an ANTHROPIC_API_KEY, we use **Claude Code's Task tool to spawn Sonnet agents** for all moves in all games.

**Complete Workflow for All 33 Games:**

1. **Extract game data first:**
   ```bash
   cd app
   npx tsx scripts/parse-game1.ts   # Generates basic segments, no LLM yet
   npx tsx scripts/parse-game2.ts   # For each game...
   # etc.
   ```
   - Parser extracts explanations from epub HTML
   - Preserves paragraph structure (`<p>` tags)
   - Converts italics (`<i>` tags) to `*asterisks*`
   - Creates basic text segments without clickable links

2. **Use Claude Code to spawn Sonnet agents:**
   - For each game, spawn one Sonnet agent per move
   - Each agent receives the prompt above with:
     - Move SAN (e.g., "Nf3")
     - FEN after move
     - Explanation paragraphs (separated clearly)
   - Agent returns JSON array of segments
   - Write results back to game JSON file

3. **Why this approach:**
   - No API key needed (uses Claude Code's built-in access)
   - Can process moves in parallel (spawn multiple agents in one message)
   - Sonnet provides quality analysis (pedagogically valuable clickable links)
   - One-time cost: ~$18 for all 33 games

**Process for a Single Game (Example: Game 1):**

```typescript
// After parser generates basic game-01.json:

// For each move in the game:
for (const move of game.moves) {
  // Process white's move
  if (move.white && move.white.explanation) {
    const segments = await analyzeWithSonnet(
      move.white.san,
      move.white.fenAfter,
      move.white.explanation.originalParagraphs
    );
    move.white.explanation.annotated.segments = segments;
  }

  // Process black's move
  if (move.black && move.black.explanation) {
    const segments = await analyzeWithSonnet(
      move.black.san,
      move.black.fenAfter,
      move.black.explanation.originalParagraphs
    );
    move.black.explanation.annotated.segments = segments;
  }
}

// Save updated JSON
fs.writeFileSync('game-01.json', JSON.stringify(game, null, 2));
```

**No Manual Intervention Required:**

The process is fully automated for ALL games:
- Parser handles ALL games identically (no special cases)
- Sonnet prompt works for ANY move explanation
- No game-specific logic needed
- No one-off manual edits

**Parser Integration:**

The `parse-game1.ts` script (template for all games):
1. Extracts explanations from epub HTML (preserving `<p>` tags and `<i>` tags)
2. Creates basic segments from paragraphs automatically:
   - Each `<p>` becomes a segment with `newParagraph: true` (except first)
   - Converts `<i>` tags to `*asterisks*`
3. If ANTHROPIC_API_KEY set: Calls LLM to generate clickable segments
4. If no API key: Basic segments work (no clickable links yet)
5. **In practice**: Use Claude Code Task tool to spawn Sonnet agents and update JSON

**Automatic Paragraph Handling:**

The parser automatically:
- Preserves paragraph structure from epub HTML
- Converts `<i>` and `<em>` tags to `*asterisks*`
- Sets `newParagraph: true` for all segments after the first
- Works for ALL moves in ALL games

**Scaling to All 33 Games:**

To process all games in the book:

1. **Create parsers for each game:**
   - Copy `parse-game1.ts` to `parse-game2.ts`, etc.
   - Update game metadata (game number, players, location, year, result)
   - Update move list (from the book's PGN notation)
   - Update epub HTML source file path (e.g., `text00006.html`, `text00007.html`)

2. **Run all parsers:**
   ```bash
   for i in {1..33}; do
     npx tsx scripts/parse-game$i.ts
   done
   ```

3. **Generate LLM annotations:**
   - Use Claude Code to spawn Sonnet agents for ALL moves
   - Process games sequentially or in batches
   - Each game: spawn agents in parallel for all moves
   - Update each `game-XX.json` with annotated segments

**No Special Cases Required:**

Every game follows the same pattern:
- Same parser structure
- Same explanation extraction logic
- Same paragraph handling
- Same Sonnet prompt
- Same segment structure

The only differences per game:
- Game metadata (players, location, year)
- Move list (from PGN)
- Source HTML file name

**Quality Assurance:**

After generating all annotations, verify:
- All clickable segments have valid FEN positions
- All highlights reference valid squares (a1-h8)
- All arrows have valid from/to squares
- Modern text is simplified but retains chess content
- Paragraph breaks match original book structure

#### Implementation Order for Phase 5
1. Types (`types/game.ts`) - Add new interfaces
2. MiniBoard (`components/chess/MiniBoard.tsx`) - Reusable component
3. Parser (`scripts/parse-game1.ts`) - Add LLM-powered analysis:
   - Call Claude API for each move explanation
   - Extract clickable spans with board visualizations
   - Generate truly modernized text
   - Preserve paragraph breaks and italics
4. Regenerate JSON - Run parser (requires ANTHROPIC_API_KEY)
5. AlternativesPanel - Alternative moves grid
6. AnnotatedText - Inline boards with text, render paragraphs and italics
7. Update ExplanationPanel - Toggle + integrate components

---

## Running the Application

```bash
# Install dependencies
cd app
npm install

# Parse Game 1 data (if needed)
npx tsx scripts/parse-game1.ts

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
| `app/scripts/parse-game1.ts` | Parser that generates game-01.json |
| `app/src/data/games/game-01.json` | Preprocessed game data (35 half-moves incl. resignation) |
| `app/src/context/GameContext.tsx` | State management |
| `app/src/components/chess/ChessBoard.tsx` | Board display with arrows |
| `app/src/components/game/GameViewer.tsx` | Main game interface |
