# Logical Chess Spec

## Purpose

Logical Chess turns Irving Chernev's "Logical Chess: Move By Move" into an interactive chess lesson. The goal is not to summarize the book into trivia. The goal is to preserve the book's ideas while making them easier to follow with modern language and accurate board previews.

This document is now the single root spec for the project. Older architecture and annotation docs have been moved to `docs/archive/`.

Operational guide for generating annotations: see `Annotation Guide.md` (rubric, preview categories, prompt template, validators).

## Product Goal

Build an interactive reading experience for a bright young intermediate player who can follow multi-step reasoning but is not yet comfortable with chess notation.

The product should:

- Keep the full instructional content of the book, including alternative moves and side lines discussed in the text.
- Explain ideas in clear, modern language rather than preserving Chernev's voice.
- Make notation easier to read without hiding the original SAN.
- Show boards for the ideas that need visual help.
- Keep the page readable and stable instead of constantly reflowing text.

The product should not:

- Turn the learner-facing UI into a model comparison tool.
- Omit book content because it feels advanced.
- Explode every paragraph into tiny micro-lessons if the original structure already works.
- Insert runtime LLM calls.

## Audience

Assume the learner:

- already knows how the pieces move
- is roughly intermediate in chess understanding
- is weak on notation fluency
- can follow several connected ideas in one explanation if the wording is clear

This means the right simplification is not "make it babyish." The right simplification is:

- clearer wording
- better notation support
- better board support
- less fragmentation

## Core Experience

The experience is centered on four synchronized surfaces:

1. Main board
   - Shows the current game position.
   - Uses `chess.js`-verified FEN only.

2. Move list
   - Lets the user jump through the game.
   - Should eventually display SAN with a more readable gloss when useful.

3. Explanation text
   - Keeps the book's flow at the paragraph and sentence level.
   - Uses modernized text by default.
   - Can show original text as a comparison view.

4. Preview area
   - Shows sentence-linked board previews without pushing the text around.
   - Must feel anchored to the clicked sentence.
   - May show multiple preview cards at once for dense passages or alternative move lists.

## Teaching Model

### Preserve the Book's Structure

The book's paragraph flow is a useful teaching scaffold. Keep that structure unless there is a strong reason to split it.

Do not optimize for the maximum possible number of clickable moments. Optimize for a readable explanation with targeted visual support.

### Include All Book Content

If the book discusses:

- the played move
- a rejected candidate move
- a short variation
- a positional claim tied to squares, pieces, lines, or targets

then it belongs in the product.

### Modernize the Language

Rewrite for clarity, not for imitation. Prefer direct, teacher-like wording.

Good:

- "Black must protect the e5 pawn first."
- "The bishop can cross the whole diagonal in one move."

Avoid:

- archaic phrasing
- ornamental writing
- formal or bookish vocabulary when a plain version says the same thing

### Make Notation Easier to Read

Keep SAN, but pair it with a readable gloss.

Preferred display format:

- `Nf3 (Knight to f3)`
- `Qxe4+ (Queen takes on e4, check)`
- `Bxf2+ (Bishop takes on f2, check)`

This is a core product requirement. The learner should gradually learn notation by seeing it translated, not by having it removed.

### Use Boards Where They Earn Their Space

Boards should appear when they help explain:

- a move
- a target square
- pressure, attack, defense, or control
- a geometric line such as a diagonal, file, or rank
- an alternative move discussed in the book
- a sequence the learner benefits from stepping through visually

Boards should not be added just because a sentence contains a chess noun.

### Avoid Text Reflow

Do not expand boards inline inside the paragraph if that causes the surrounding text to jump. The preview area is the preferred interaction model because it keeps the reading surface stable.

When a sentence is clicked:

- the linked preview should open in the preview area
- the clicked text should be visually active
- the preview should feel aligned with the clicked sentence
- the persistent bottom bar walks through the move explanation, each linked passage and all of its diagrams, then the next move; its labels show the next action. Direct diagram pagination remains available beside the board.

Dense passages may open a vertical stack of preview cards rather than one oversized board.

## Annotation Strategy

### Canonical Direction

The long-term direction is one learner-facing annotation file per game, not per model.

Recommended target file shape:

- `app/src/data/games/game-01.json`
  - base game data
- `app/src/data/games/game-01.annotation.json`
  - learner-facing annotations for that game

This keeps each game isolated and avoids giant global files.

### Current Reality

The current runtime loads Games 1–4:

- `app/src/data/games/game-01.json`
- `app/src/data/games/game-01.annotation.json`
- `app/src/data/games/game-02.json`
- `app/src/data/games/game-02.annotation.json`
- `app/src/data/games/game-03.json`
- `app/src/data/games/game-03.annotation.json`
- `app/src/data/games/game-04.json`
- `app/src/data/games/game-04.annotation.json`

The learner-facing UI has one modernized annotation track plus `Original` as a
comparison view. `Original` must render from the parsed book source in
`game-NN.json` (`explanation.source.paragraphs`), not from modernized annotation
segments. Annotation `sourceRefs` link those exact source ranges back to the
generated preview payloads so the book text can remain clickable.

The old Codex-vs-Claude model comparison files, `*.claude.json` annotation
files, and legacy Game 2 data have been removed.

The active annotation target is:

- one annotation source per game
- one default modernized explanation set
- optional developer-only comparison tooling later if needed

### Segmentation Rules

Use paragraph-first, sentence-aware segmentation:

- Preserve original paragraph breaks.
- Keep meaningful clauses together when they describe one idea.
- Split when the reader needs a different board state to understand the next step.
- Avoid over-fragmenting a paragraph into dozens of tiny clicks unless the passage is truly a move-by-move sequence.
- Select `sourceRefs` before rewriting a preview's passage, so the exact
  original book text and modern explanation retain the same board connection.

Good segmentation:

- one sentence or clause linked to one preview
- one compact list of alternatives linked to a grouped preview stack

Bad segmentation:

- splitting every few words because each token could theoretically be clickable

### Alternative Moves and Side Lines

Alternative moves described in the book must be included.

Display guidance:

- If a paragraph lists several candidate moves, a preview stack in the preview area is preferable to injecting many boards into the text flow.
- If a short line is best understood step-by-step, separate previews are acceptable.
- Coverage matters, but readability matters too.

## Board Rules

### Chess Correctness

All real positions must come from deterministic move replay with `chess.js`.

Never trust LLM-generated board states without validation.

### Preview Payload

Every preview should be able to render:

- FEN
- highlights
- arrows
- short caption

If a preview highlights a moved piece, the learner should also be able to see where that piece came from by an origin highlight or an arrow.

### Full Positions vs Minimal Boards

Default to the real game position.

Minimal boards are allowed only when the explanation is truly abstract and the simplified position teaches the idea more clearly than the full board.

### Plans and Hypotheticals

Do not invent unmentioned moves just to make a plan legal. If the text describes a plan, show that plan from the relevant current position or from the explicitly described hypothetical position.

## Data Model

The current shared game types live in `app/src/types/game.ts`.

The learner-facing annotation format uses this shape:

```ts
interface GameAnnotations {
  gameId: number;
  opening?: HalfMoveAnnotation;
  moves: MoveAnnotation[];
}

interface MoveAnnotation {
  moveNumber: number;
  white?: HalfMoveAnnotation;
  black?: HalfMoveAnnotation;
}

interface HalfMoveAnnotation {
  sourceHash: string; // Required by the compiler; identifies normalized source paragraphs.
  segments: AnnotationSegment[];
}

interface AnnotationSegment {
  type: "text" | "preview";
  original: string;
  text: string;
  newParagraph?: boolean;
  notationGloss?: string;
  sourceRefs?: SourceRef[];
  preview?: PreviewPayload;
}

interface SourceRef {
  paragraphIndex: number;
  start: number;
  end: number;
}

interface PreviewPayload {
  mode: "single" | "stack";
  items: PreviewItem[];
}

interface PreviewItem {
  id: string;
  title: string;
  description: string;
  fen: string;
  highlights: string[];
  arrows?: { from: string; to: string }[];
  position: PreviewPosition; // Explicit game ply, replayed line, or justified abstract diagram.
}
```

Notes:

- `notationGloss` exists to support displays like `Nf3 (Knight to f3)`.
- `sourceRefs` are character offsets into `explanation.source.paragraphs` after
  `normalizeBookText` is applied. The `Original` view uses these ranges to wrap
  exact book text with the matching preview payload.
- `mode: "stack"` supports grouped preview cards for alternatives.
- Every segment has one exact source range. All ranges together partition each paragraph without omissions, overlaps, or reordering.
- `position` and `sourceHash` are build-time metadata. The reader renders the existing FEN and preview payload; it does not infer boards or source links.
- This is the current annotation shape. Deprecated `clickable` + single-board
  annotation files are not part of the active app.

## Runtime Architecture

### Current Stack

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS v4
- `react-chessboard` v5
- `chess.js`

### Build-Time Pipeline

1. Parse the epub HTML.
2. Convert piece-symbol images to letters.
3. Extract explanation text.
4. Replay moves with `chess.js` to generate legal positions.
5. Produce base per-game JSON.
6. Select exact source ranges, preserve every passage in modern prose, and author explicit position recipes.
7. Compile preview FENs and validate complete source coverage, replay, schema, and attack geometry before publishing annotation JSON.

New games use the reusable `parse-game.ts` and compact `scripts/authoring/game-NN.ts` draft. `author-game.ts` expands editorial choices into the unchanged runtime JSON format. It generates repeated source text, exact offsets, hashes, IDs, board states, and move glosses, while rejecting source drift and ambiguous boundaries. Game 4 is the first completed pilot: 35 half-moves and 79 source paragraphs. Games 1–3 retain their reviewed runtime files. See the Annotation Guide for the per-game commands and review procedure.

There should be no runtime LLM dependency.

### Runtime Flow

The app loads precomputed JSON and renders:

- game metadata
- move list
- current board
- explanation text
- preview area

## File Layout

Current important paths:

```text
LogicalChess/
|-- AGENTS.md
|-- Logical Chess Spec.md
|-- docs/
|   `-- archive/
|       |-- root/
|       `-- docs/
|-- book/epub_extracted/OEBPS/
`-- app/
    |-- scripts/
    |   |-- parse-game1.ts
    |   |-- parse-game2.ts
    |   |-- validate-annotation.ts
    |   `-- report-annotation.ts
    `-- src/
        |-- app/page.tsx
        |-- components/
        |   |-- chess/
        |   `-- game/
        |-- context/
        |-- data/games/
        `-- types/game.ts
```

## Current Implementation Notes

The codebase today has two remaining transitional concerns:

- Games are being added one at a time through per-game parser and annotation files
- preview area currently shows one preview group at a time

The reader uses a warm paper palette, serif book typography, and a three-column desktop reading desk: the played game on the left, the book in the center, and optional passage diagrams on the right. The text-style control stays in the reading header. The bottom bar, plain arrow keys, and reserved left/right tap gutters share one reversible reading path: move explanation, each linked passage in text order, every diagram in that passage, then the next move. Previous retraces the same steps, including returning to the current move explanation before leaving it. The active passage is brought into view without reflowing the text. Footer labels identify the next action and show passage/diagram progress.

The move picker is one visibly joined control, including its list icon, move label, and dropdown chevron. It and Shift + arrow keys jump directly between played moves. Native dropdown options explicitly set foreground and background colors in both themes. Tablet tap gutters reserve their own space and never cover the book or controls. Escape closes the diagram and returns focus to its passage. Ordinary scrolling remains available for reading the full prose; no wheel gesture is hijacked.

Adjacent links stay in their authored paragraph and wrap as normal inline text. Underlines show what is clickable; a background and stronger underline show the active passage without changing font weight or line wrapping. Passage links support Enter and Space. Opening a diagram never selects an invented move or changes the played position.

On tablet widths, the companion column shows the game board until a passage is selected, then shows that passage's diagram. Closing the diagram returns to the game board. On phones, the book follows the game board and selected diagrams appear in a compact bottom companion panel above navigation. The selected passage is positioned above the panel; the book remains scrollable. Dense passages retain all preview items with explicit previous/next diagram controls and an item selector. The exact triggering passage is available in the diagram's “From the passage” disclosure.

## Source-First Editorial Approach

Choose links before building boards or rewriting the prose:

1. Read a complete source paragraph and identify the question a board would answer: where, why, or what if.
2. Select the exact sentence or clause that asks that question. Keep its explanation and conclusion together. A notation token or square name alone does not require a separate preview.
3. Use the current board with highlights/arrows for a positional idea. Replay only the stated moves for an alternative or variation. Preserve every book idea, whether linked or plain text.
4. Rewrite for clarity while retaining that source anchor and the paragraph structure.
5. Review the passage and board together in Modern and Original. A valid FEN or a high link count does not establish a useful lesson.

Games 1–3 have been rebuilt with explicit user authorization using this approach. Their 225 source paragraphs are fully accounted for, and every preview has a reproducible position recipe. Game 1 is again the read-only reference. The existing per-game rendering contract remains intact.

The sync-source-refs.ts script fills missing ranges only from a unique exact match of segment.original in normalized source paragraphs. Existing ranges must match the selected source exactly. Ambiguous or stale anchors require editorial review. It never uses token similarity, word overlap, or sentence order to assign a board. The --check option audits without writing.

The compiler checks a source hash per half-move, complete ordered paragraph coverage, exact source slices, and deterministic replay of every board. Plans can use intention arrows or an explicitly documented hypothetical turn; they never require invented replies. Each comparison branch carries its own complete replay recipe. The old token generator, character-count rules, and heuristic repair dashboard are removed. The Annotation Guide documents authoring and validation.

Runtime rendering and preview navigation derive from the same ordered text spans. Original always comes from the parsed source. Keep selection optional and the reading surface stable; do not add a separate reading mode or automatic board-selection system to compensate for unclear anchors.

## Near-Term Roadmap

1. Apply source-first selection to the next game, reviewing complete passages before generating previews.
2. Test dense passages with the intended reader: can they spot a link, predict its board, and resume reading without losing their place?
3. Add simultaneous comparison boards only if that reading test demonstrates a need. Do not rebuild the app or migrate the schema merely to change editorial selection.

## Quality Bar

Every change should protect these invariants:

- Chess positions are correct.
- All book ideas discussed for a move are still present.
- The explanation is easier to read than the source.
- Notation is more readable, not more intimidating.
- Boards help without making the page chaotic.
- Clickable elements visibly look clickable.

## Commands

```bash
cd app
npm install
npm run dev
npm run lint
npx tsx scripts/author-game.ts 4 --check
npx tsx scripts/compile-annotation.ts all --check
npx tsx --test scripts/*.test.ts scripts/*.test.tsx tests/*.test.tsx
npx tsx scripts/parse-game1.ts
npx tsx scripts/parse-game2.ts
npx tsx scripts/parse-game3.ts
npx tsx scripts/sync-source-refs.ts 1
npx tsx scripts/sync-source-refs.ts 2
npx tsx scripts/sync-source-refs.ts 3
npx tsx scripts/validate-annotation.ts 1
npx tsx scripts/validate-annotation.ts 2
npx tsx scripts/validate-annotation.ts 3
npx tsx scripts/report-annotation.ts 1
npx tsx scripts/report-annotation.ts 2
npx tsx scripts/report-annotation.ts 3
npx tsx --test scripts/source-refs.test.ts scripts/reading.test.tsx
npx tsx --test tests/reader-navigation.test.tsx
```

## Documentation Policy

- This file is the root source of truth.
- Legacy docs live in `docs/archive/`.
- If implementation diverges from this spec, either update the code to match or update this document deliberately.
