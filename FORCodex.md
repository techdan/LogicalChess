# FORCodex.md

## A human tour of LogicalChess

Think of this project as a museum guide that does more than read the plaque. It points at the artwork, shines a light on the brushstrokes, and lets you step closer to see why each move matters. The book is the museum. The app is the guide. The data pipeline is the backstage crew that prepares each room.

At a high level:
- The book is the source of truth (HTML pulled from the epub).
- A parser converts the book text and move list into structured JSON.
- The app reads that JSON and drives a chessboard, move list, and explanations.
- Explanations can be "modernized" and annotated so board highlights appear inline.

## The big pieces (architecture overview)

1) Source content
- The original book is extracted into HTML and images under `book/epub_extracted/OEBPS/`.
- The HTML is messy (piece symbols are images, black moves can be split across tags), so the parser is custom.

2) Data pipeline
- `app/scripts/parse-game1.ts` reads the HTML, replaces piece images with letters, and walks the paragraphs.
- `app/scripts/parse-game2.ts` follows the same approach for Game 2, but keeps Claude/Codex text empty so the UI falls back to the original.
- A known move list is used to replay the game and generate FENs via chess.js.
- The output is `app/src/data/games/game-01.json` and `app/src/data/games/game-02.json` (metadata, moves, explanations, and diagrams).

3) App runtime
- Next.js (App Router) renders the UI.
- The game JSON is loaded in `app/src/app/page.tsx`, which now keeps a small "game registry" and switches between games on the client.
- A React context (`app/src/context/GameContext.tsx`) keeps the current move index, FEN, and derived values.
- Components render the board, move list, and explanations.

If you want a mental model: the JSON is a script, the context is the stage manager, and the UI components are the actors reading their lines on cue.

## Code map (how the pieces connect)

- `app/src/app/page.tsx`
  - Entry point. Holds the selected game id, feeds the header dropdown, and keys `GameProvider` so state resets cleanly when you switch games.

- `app/src/components/layout/Header.tsx`
  - Now a client component with a compact dropdown in the upper-right game metadata area.
  - The dropdown is clickable (with a pointer cursor) and lists available games by number.

- `app/scripts/parse-game2.ts`
  - Builds `game-02.json` from `text00006.html`.
  - Keeps Claude/Codex fields blank in annotated segments, so the UI gracefully falls back to the original book text.

- `app/src/context/GameContext.tsx`
  - Holds the current move index and derives current FEN and last move.
  - All navigation (first/prev/next/last, autoplay) flows through here.

- `app/src/components/chess/ChessBoard.tsx`
  - A thin wrapper around `react-chessboard` v5.
  - Receives the current FEN and last move for arrows.

- `app/src/components/game/MoveList.tsx`
  - Clickable move table. Updates the current move index in context.

- `app/src/components/game/ExplanationPanel.tsx`
  - Renders the explanation for the current half-move.
  - Supports a Modern vs Original toggle.
  - Uses `AnnotatedText` when annotations exist.

- `app/src/components/game/AnnotatedText.tsx`
  - Renders paragraphs and inline clickable spans.
  - Clickable spans can open a mini-board preview for a specific concept.

- `app/src/context/PreviewBoardContext.tsx`
  - Stores the preview board state (fen + highlights) when a user clicks a link.

## The data model (why the JSON is shaped this way)

Each half-move stores:
- The chess move (SAN, from, to, piece)
- The FEN after the move
- An explanation object

The explanation object is the key to the learning experience:
- `original`: full text from the book
- `modernized`: simpler text for beginners
- `annotated.segments`: a sequence of text and clickable chunks
- `board` info for clickable segments (FEN + highlights + arrows)

This structure lets the UI do something important: keep original and modern text aligned, while using the same clickable board visualizations for both. You can switch text styles without losing the concept links.

## Why these technical choices

- Next.js + React
  - A component model is perfect for the chessboard + move list + explanation trio.
  - App Router keeps the layout simple and future-proofs multi-game routing.

- chess.js
  - Reliable FEN generation and legal move handling. You want the computer to be the referee.

- react-chessboard v5
  - Built-in arrows and easy styling through the `options` prop.

- LLM-assisted preprocessing
  - Humans describe chess with meaning ("the bishop aims at f7"), not just coordinates.
  - Regex cannot reliably detect those meanings.
  - A model can identify which phrases deserve clickable boards and also modernize the language.

## Lessons learned (and the bugs that taught them)

1) Regex is not enough for meaning
- Early attempts tried to detect "clickable" text by matching patterns like "2...f6".
- That failed on descriptive text such as "the knight attacks e5 and d4" or "the bishop can reach a6".
- Fix: use LLM-based annotation so the model decides what should be clickable.

2) Parallel text streams prevent drift
- If you generate modern text separately from annotations, they drift apart.
- Fix: store both original and modern text per segment so they stay aligned concept-by-concept.

3) FEN must be correct or the lesson collapses
- The UI trusts the data. If the FEN is wrong, the clickable board teaches the wrong idea.
- Fix: generate FENs using chess.js during parsing, and validate whenever new clickable segments are added.

4) Explanation density matters
- Long paragraphs become walls of text.
- Split into segments with `newParagraph` flags to keep the reading flow.

5) Switching datasets needs a hard reset
- When you change games, the move index from the old game can point past the end of the new one.
- Fix: key the provider (`<GameProvider key={game.id} ... />`) so React remounts it and resets internal state.

6) Variations must advance their own board state
- A line like "5 d4, 5...exd4, 6 cxd4" is a *variation*, not the mainline.
- The first version of the Game 2 auto-annotator tried each reference against the mainline position for that move number. When a variation move was illegal there, it fell back to the mainline move (e.g., castling), producing obviously wrong boards.
- Fix: within each paragraph, maintain a "variation FEN" that chains sequential move references. If the sequence breaks, reset to the position before the referenced move and start a new chain.

## Common pitfalls (and how to avoid them)

- Mixing react-chessboard v4 and v5 APIs
  - v5 uses a single `options` prop. Do not pass v4 style props.

- Accidentally losing italics
  - The parser converts `<i>` and `<em>` to `*asterisks*` so Markdown-style emphasis survives.

- Over-highlighting
  - If every word becomes clickable, users stop clicking.
  - Keep it pedagogical: only highlight when a board view teaches something real.

- Forgetting cursor styles on interactive text
  - Every clickable element should look clickable. The UI uses `cursor-pointer` for this.

## Best practices this codebase reinforces

- Precompute expensive work at build time
  - LLM analysis happens once in the parser, not on every page load.

- Make state explicit
  - All move navigation is a reducer action. No hidden side-effects.

- Design for alignment
  - Store original and modern text side-by-side to avoid drift and preserve meaning.

## How to extend the project cleanly

- Add another game
  - Copy the parser flow, update the known moves list, and output `game-0X.json`.
  - Add the new JSON to the `games` registry in `app/src/app/page.tsx`.
  - The header dropdown will pick it up automatically once it is in that registry.
  - Keep explanation hashes so LLM results can be reused across parses.

- Add more clickable boards
  - Update the annotated segments in JSON for the relevant moves.
  - Keep `fen`, `highlights`, and `arrows` accurate.

- Add new UI features
  - Create a component and wire it through context if it needs game state.

## Final takeaway

This project is a reminder that teaching is not just about showing moves - it is about showing why. The code is a pipeline that turns prose into positions, and positions into understanding. If you keep that in mind, every new feature you add will pull in the same direction.
