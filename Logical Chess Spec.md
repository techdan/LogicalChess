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
- 17 move pairs (34 half-moves) with detailed explanations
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
  moves: Move[];
  diagrams: DiagramPosition[];
}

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
3. **FEN Generation**: Use chess.js to replay moves and generate FEN strings
4. **Summary Generation**: Currently uses heuristic extraction (first 1-2 sentences)
5. **Principle Extraction**: Pattern matching for common chess principles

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
5. ✅ Output `data/games/game-01.json` (34 half-moves, 9 diagrams)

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
| `app/src/data/games/game-01.json` | Preprocessed game data (34 moves) |
| `app/src/context/GameContext.tsx` | State management |
| `app/src/components/chess/ChessBoard.tsx` | Board display with arrows |
| `app/src/components/game/GameViewer.tsx` | Main game interface |
