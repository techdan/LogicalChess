## General Rules

Everything clickable (buttons, links, expandable text, etc) should have a pointer cursor to indicate it is clickable.


## Architecture Quick Reference

**See `Logical Chess Spec.md` for full technical documentation.**

### Project Structure
```
LogicalChess/
|-- book/epub_extracted/OEBPS/    # Source book content (HTML + images)
|-- Logical Chess Spec.md         # Full technical spec
`-- app/                          # Next.js application
    |-- scripts/parse-game1.ts    # Data extraction script
    `-- src/
        |-- app/page.tsx          # Entry point, loads game data
        |-- types/game.ts         # TypeScript interfaces (Game, Move, HalfMove, etc.)
        |-- context/GameContext.tsx  # State management (useReducer)
        |-- hooks/                # useAutoPlay, useKeyboardNavigation
        |-- data/games/game-01.json  # Preprocessed game data
        `-- components/
            |-- chess/ChessBoard.tsx     # react-chessboard wrapper
            |-- chess/BoardControls.tsx  # Navigation buttons
            |-- game/GameViewer.tsx      # Main layout orchestrator
            |-- game/MoveList.tsx        # Clickable move table
            |-- game/ExplanationPanel.tsx # Summary + principles + full text
            `-- layout/Header.tsx        # Game metadata
```

### Key Technologies
- **Next.js 16 + React 19 + TypeScript** - Core framework
- **react-chessboard v5** - Board rendering (uses `options` prop API, NOT v4 individual props)
- **chess.js** - Game logic and FEN generation
- **Tailwind CSS v4** - Styling
- **lucide-react** - Icons

### State Management
GameContext provides:
- `currentMoveIndex` (-1 = start, 0-33 = half-move index)
- `currentFen` - Board position at current move
- `currentHalfMove` - Move object with san, from, to, fenAfter, explanation
- `lastMove` - For arrow display on board

### Data Model (see types/game.ts)
```typescript
HalfMove {
  san: string;           // "Nf3"
  from: string;          // "g1"
  to: string;            // "f3"
  fenAfter: string;      // FEN position after move
  explanation: {
    original: string;    // Full book text
    summary: string;     // 1-2 sentence condensed
    keyPrinciples: string[];  // Chess principles
  }
}
```

### react-chessboard v5 Usage
```tsx
<Chessboard
  options={{
    position: fenString,
    allowDragging: false,
    arrows: [{ startSquare: "e2", endSquare: "e4", color: "rgba(255,170,0,0.8)" }],
    customSquareStyles: { e4: { backgroundColor: "rgba(255,255,0,0.4)" } },
  }}
/>
```

### Running the App
```bash
cd app
npm install
npm run dev              # Dev server at localhost:3000
npx tsx scripts/parse-game1.ts  # Regenerate game data
```

### Adding New Features
1. **New component**: Add to appropriate folder under `components/`
2. **New state**: Add action type to GameContext reducer
3. **New game data field**: Update types/game.ts, then parse-game1.ts, then regenerate JSON
4. **Styling**: Use Tailwind utility classes

### Planned Features (Phase 5)
See `Logical Chess Spec.md` -> "Phase 5: Enhanced Explanations" for full details:
1. **Visual Mini-Boards**: Inline boards showing highlighted squares, alternative moves
2. **Modernized Text Toggle**: Simplified 5th-grade-readable explanations (default) with original text option


## Architecture Guide

For every project, write a detailed FOR[yourname].md file that explains the whole project in plain language.

Explain the technical architecture, the structure of the codebase and how the various parts are connected, the technologies used, why we made these technical decisions, and lessons I can learn from it (this should include the bugs we ran into and how we fixed them, potential pitfalls and how to avoid them in the future, new technologies used, how good engineers think and work, best practices, etc).

It should be very engaging to read; don't make it sound like boring technical documentation/textbook. Where appropriate, use analogies and anecdotes to make it more understandable and memorable.
