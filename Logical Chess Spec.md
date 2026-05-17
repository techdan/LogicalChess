# Logical Chess Spec

## Purpose

Logical Chess turns Irving Chernev's "Logical Chess: Move By Move" into an interactive chess lesson. The goal is not to summarize the book into trivia. The goal is to preserve the book's ideas while making them easier to follow with modern language and accurate board previews.

This document is now the single root spec for the project. Older architecture and annotation docs have been moved to `docs/archive/`.

Operational guide for generating annotations: see `Annotation Guide.md` (rubric, 12-category preview taxonomy, prompt template, validators).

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
- preview pagination should live in the explanation header so the board area does not shift between moves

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

The current runtime loads the clean Game 1, Game 2, and Game 3 paths:

- `app/src/data/games/game-01.json`
- `app/src/data/games/game-01.annotation.json`
- `app/src/data/games/game-02.json`
- `app/src/data/games/game-02.annotation.json`
- `app/src/data/games/game-03.json`
- `app/src/data/games/game-03.annotation.json`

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
- Add `sourceRefs` for preview segments after annotation generation so the
  exact original book text can reuse the same board previews.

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

The learner-facing annotation format should converge on something like this:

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
}
```

Notes:

- `notationGloss` exists to support displays like `Nf3 (Knight to f3)`.
- `sourceRefs` are character offsets into `explanation.source.paragraphs` after
  `normalizeBookText` is applied. The `Original` view uses these ranges to wrap
  exact book text with the matching preview payload.
- `mode: "stack"` supports grouped preview cards for alternatives.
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
6. Produce annotation JSON at build time.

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

The explanation panel header is the stable home for move navigation and preview paging. Consecutive linked annotations in the text should be visually separated so they do not read like one long sentence.

These are implementation leftovers from annotation experimentation. They are not the final product direction.

## Near-Term Roadmap

1. Replace model comparison UI with one default learner-facing annotation track.
2. Keep `Original` as a comparison option.
3. Introduce readable notation glosses.
4. Upgrade the preview area to support better sentence anchoring and multiple open preview cards.
5. Migrate to one annotation file per game.
6. Keep all book content while reducing over-fragmentation.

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
```

## Documentation Policy

- This file is the root source of truth.
- Legacy docs live in `docs/archive/`.
- If implementation diverges from this spec, either update the code to match or update this document deliberately.
