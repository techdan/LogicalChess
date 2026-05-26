# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with
this repository.

## Source of Truth Docs

- `Logical Chess Spec.md` is the product and architecture spec. Read it before
  any non-trivial change.
- `AGENTS.md` holds the agent-facing working rules and non-negotiables.
- `Annotation Guide.md` is the operational rubric for per-game annotation files:
  preview taxonomy, stack-vs-single rules, prompt template, validators, and
  reports.
- `architecture.html` is a readable architecture overview for humans.
- `docs/archive/` holds superseded docs. Do not treat archived docs as current.

## Commands

All app commands run from `app/`:

```bash
cd app
npm install
npm run dev          # Next.js dev server (http://localhost:3000)
npm run build        # Production build
npm run lint         # ESLint
npx tsc --noEmit     # Typecheck only
```

Build-time data pipeline:

```bash
# Parse the epub HTML for Game 1 into base game JSON.
npx tsx scripts/parse-game1.ts

# Author or regenerate the learner-facing Game 1 annotation file directly:
# app/src/data/games/game-01.annotation.json

# Validate and inspect annotation coverage.
npx tsx scripts/validate-annotation.ts 1
npx tsx scripts/report-annotation.ts 1
```

There is no test runner wired up. When asked to "run tests," confirm before
adding one.

## Architecture

This is a single Next.js 16 + React 19 app under `app/`. It turns Chernev's
*Logical Chess: Move By Move* into an interactive reader. The copyrighted epub
source under `book/` is gitignored and parsed at build time.

### Data Pipeline

1. **Parse stage** (`app/scripts/parse-game1.ts`)
   - Reads `book/epub_extracted/OEBPS/*.html`.
   - Replaces inline piece-symbol images with SAN letters.
   - Extracts paragraph text for each move.
   - Hard-codes the Game 1 SAN move list and replays it through `chess.js`.
   - Writes `app/src/data/games/game-01.json`.

2. **Annotation stage**
   - Target shape: one `game-NN.annotation.json` per game.
   - Active runtime data: `game-01.annotation.json`.
   - Game 2 legacy data and all `*.codex.json` / `*.claude.json` artifacts were
     removed as deprecated model-comparison leftovers.
   - New annotation work writes the canonical annotation JSON directly and then
     runs the validator and coverage report.

No runtime LLM calls are allowed.

### Runtime Composition

`src/app/page.tsx` imports Game 1 JSON statically, wraps the app in
`ThemeProvider` and `GameProvider`, and renders `<Header>` plus `<GameViewer>`.
URL params (`?game=` and `?move=`) seed the provider; `UrlSync` keeps them in
sync.

Contexts:

- `GameContext` owns the current game, annotations, current half-move index,
  autoplay state, derived `currentFen`, `currentHalfMove`, `lastMove`, and
  `totalHalfMoves`.
- `PreviewBoardContext` owns the right-hand preview group and pagination within
  the active preview stack. The current UI opens one group at a time.
- `ThemeContext` owns light/dark mode and board color theme.

`GameViewer` is the layout shell. The left side renders the main board and
captured pieces. The right side renders `BoardPreview`. The explanation panel
renders annotated segments and owns the move and preview navigation controls.

### Annotation Rendering

`getAnnotationForMove(annotations, moveIndex)` maps `-1` to the opening text and
non-negative indexes to the matching white or black half-move annotation.
`ExplanationPanel` renders each segment through `AnnotatedText`. Preview
segments become clickable triggers that open cards in `PreviewBoardContext`.

Notation glosses come from `src/lib/chessNotation.ts`. `getHalfMoveGloss` is
the single source of truth for strings such as `Nf3 (Knight to f3)`.

## Important Files

- `src/types/game.ts` - shared runtime types, including `GameAnnotations`,
  `AnnotationSegment`, `PreviewItem`, and `PreviewCategory`.
- `src/lib/annotations.ts` - runtime annotation lookup.
- `src/lib/text.ts` - book text normalization.
- `src/data/games/` - active game and annotation JSON files.
- `src/components/game/` - explanation, move browser, URL sync, and annotated
  text rendering.
- `src/components/chess/` - main board, preview board, controls, and captured
  pieces.

## Hard Constraints

- Board positions must come from deterministic `chess.js` replay.
- Keep SAN visible and add a readable gloss rather than replacing SAN.
- Use the preview area for sentence-linked boards.
- Use one annotation file per game.
- Everything clickable needs a pointer cursor.

## Game Status

- **Game 1 is DONE and LOCKED.** `src/data/games/game-01.annotation.json` is the
  golden, validator-clean reference and is set read-only on disk. Do not
  regenerate or edit it without explicit instruction (clear the read-only flag
  deliberately if you ever must). Games 2 and 3 also validate clean
  (`npx tsx scripts/validate-annotation.ts {1,2,3}` → 0/0/0).
