# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Source of Truth Docs

- `Logical Chess Spec.md` (repo root) is the product/architecture spec. Read it before any non-trivial change.
- `AGENTS.md` (repo root) holds the agent-facing working rules (non-negotiables, important paths, working rules). Honor it in addition to this file.
- `Annotation Guide.md` (repo root) is the operational rubric for generating per-game annotation files — 12-category preview taxonomy, stack-vs-single rules, prompt template, validator + report scripts. Required reading before touching `app/scripts/annotate-*.ts`, `app/scripts/build-game*.ts`, or anything under `app/src/data/games/*.annotation.json`.
- `docs/archive/` holds superseded docs — do not treat as current.

## Commands

All app commands run from `app/`:

```bash
cd app
npm install
npm run dev          # Next.js dev server (http://localhost:3000)
npm run build        # Production build
npm run lint         # ESLint (eslint-config-next)
npx tsc --noEmit     # Typecheck only (no test framework is configured)
```

Build-time data pipeline (no runtime LLM calls — all data is precomputed):

```bash
# Parse the epub HTML for a game into base game JSON (moves, FENs, raw text):
npx tsx scripts/parse-game1.ts
npx tsx scripts/parse-game2.ts

# Generate the unified learner-facing annotation file for Game 1
# (reads game-01.json + the transitional game-01.claude.json, writes game-01.annotation.json):
npx tsx scripts/build-game1-annotation.ts

# Deterministic Codex-side annotation tooling lives under scripts/deterministic/.
# The Claude annotation coordinator (scripts/annotate-game-claude.ts) only prepares
# prompts / writes results — it does not call any API itself.
```

There is no test runner wired up. When asked to "run tests," confirm before adding one.

## Architecture (Big Picture)

This is a single Next.js 16 + React 19 app under `app/` that turns Chernev's *Logical Chess: Move By Move* into an interactive reader. Source of board data is the epub in `book/` (gitignored as copyrighted source).

### The two-stage data pipeline

1. **Parse stage** (`app/scripts/parse-game{N}.ts`):
   - Reads `book/epub_extracted/OEBPS/*.html`, swaps the inline piece-symbol JPEGs for SAN letters, and extracts paragraph text per move.
   - Hard-codes the game's SAN move list and replays it through `chess.js` to get authoritative `fenAfter` for each half-move (any FEN we ship is `chess.js`-verified — never trust LLM-generated FENs).
   - Writes `app/src/data/games/game-0{N}.json` matching the `Game` shape in `src/types/game.ts`.

2. **Annotate stage**: produces the learner-facing per-segment annotation JSON.
   - Target shape: one `game-0{N}.annotation.json` per game with `GameAnnotations` (segments are `{ type: "text" | "preview", original, text, newParagraph?, notationGloss?, preview? }`).
   - **Transitional reality (do not be surprised by it):** Game 1 already has `game-01.annotation.json`. Game 2 still ships as legacy `game-02.claude.json` (with the old `clickable` + single-board model) and is adapted at load time via `adaptLegacyAnnotations` in `src/lib/annotations.ts`. Files named `*.codex.json` are leftovers from an earlier model-comparison experiment that the product has moved away from — keep them out of the learner-facing UI.

### Runtime composition

`src/app/page.tsx` imports all game JSON statically, wraps everything in `ThemeProvider` → `GameProvider`, and renders `<Header>` + `<GameViewer>`. URL params (`?game=`/`?move=`) seed `GameProvider`; `UrlSync` keeps them in sync.

Three React contexts orchestrate the UI:

- **`GameContext`** (`src/context/GameContext.tsx`) — single `useReducer` over `{ game, annotations, currentMoveIndex, isPlaying }`. Index `-1` is the starting position; index `i` is after the `i`-th half-move. Exposes derived `currentFen`, `currentHalfMove`, `lastMove`, `totalHalfMoves`. All move navigation (`NEXT_MOVE`, `GO_TO_MOVE`, etc.) goes through this reducer.
- **`PreviewBoardContext`** (`src/context/PreviewBoardContext.tsx`) — manages the right-hand preview card stack and per-item pagination. Today only one group is open at a time, but the API was designed for an eventual multi-card stack. Previews are toggled by clicking annotated text/notation.
- **`ThemeContext`** — light/dark + color theme for board styling.

`GameViewer` is the layout shell. Left column = `<ChessBoard>` (a `react-chessboard` v5 wrapper — uses the `options` prop API, not v4 individual props) + `<CapturedPieces>`. Right column = `<BoardPreview>`. Below = `<ExplanationPanel>` which renders the per-move annotation through `<AnnotatedText>` / `<PaginatedAnnotatedText>` and owns the move-nav header so the board area doesn't shift when paging.

### Annotation rendering flow

`getAnnotationForMove(annotations, moveIndex)` in `src/lib/annotations.ts` maps the global half-move index to either `annotations.opening` (index `-1`) or the right `white`/`black` segment list. `ExplanationPanel` then walks the segments, rendering `text` segments inline and `preview` segments as clickable triggers that push a `PreviewGroup` into `PreviewBoardContext`. Notation glosses (e.g. `Nf3 (Knight to f3)`) come from `src/lib/chessNotation.ts` — `getHalfMoveGloss` is the single source of truth for the gloss text and is required to stay consistent with the SAN.

### Where things live

- `src/types/game.ts` — all shared types. `GameAnnotations`/`AnnotationSegment` are the current target shape; the `Legacy*` variants exist only for the Game 2 adapter.
- `src/lib/text.ts` — `normalizeBookText` (mojibake/whitespace cleanup); used on both load paths and during annotation build.
- `src/hooks/` — `useAutoPlay`, `useKeyboardNavigation`.
- `src/data/games/` — the only place game/annotation JSON should live.

## When changing the annotation or explanation model

Per `AGENTS.md`, a change here touches at minimum: `src/types/game.ts`, the parser/annotation scripts in `app/scripts/`, the data files in `src/data/games/`, and the UI consumers (`page.tsx`, `GameContext.tsx`, `ExplanationPanel.tsx`, `AnnotatedText.tsx`). If you add a third surface, propagate consistently — don't leave the legacy adapter and the new path diverging.

## Hard constraints (carry-overs from AGENTS.md / spec — do not violate)

- No runtime LLM calls. Annotation is built at build time.
- Board positions ship only after `chess.js` replay verification.
- Keep SAN visible; add the gloss alongside, don't replace it.
- Use the preview area for sentence-linked boards — do not expand boards inline in a way that reflows the paragraph.
- Use one annotation file per game; do not create a cross-game annotation file.
- Everything clickable needs `cursor-pointer`.
