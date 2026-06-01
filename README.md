# Logical Chess

An interactive, board-assisted reader for Irving Chernev's *Logical Chess: Move by Move*.

The project keeps the book's instructional flow while making it easier to follow for readers who understand chess but are still learning notation. Each explanation stays synchronized with a replayed game position, and selected passages open board previews for moves, plans, and variations.

## Features

- Synchronized chessboard, move list, and explanations
- Modernized learner-facing text with an `Original` comparison view
- Sentence-linked board previews that do not interrupt the reading flow
- SAN notation with readable glosses such as `Nf3 (Knight to f3)`
- Deterministic position replay with `chess.js`
- Per-game annotation files with validation and coverage reports

The current app includes Games 1, 2, and 3.

## Tech Stack

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS v4
- `react-chessboard`
- `chess.js`

## Getting Started

```bash
cd app
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

For a production check:

```bash
cd app
npm run lint
npx tsc --noEmit
npm run build
```

## Annotation Pipeline

Game data and learner-facing annotations live in `app/src/data/games/`. The active annotation format is one `game-NN.annotation.json` file per game.

Run the parser, source-reference sync, validator, and report scripts from `app/`:

```bash
npx tsx scripts/parse-game1.ts
npx tsx scripts/sync-source-refs.ts 1
npx tsx scripts/validate-annotation.ts 1
npx tsx scripts/report-annotation.ts 1
```

Replace `1` with the game number as needed. Parser filenames currently follow the `parse-game1.ts`, `parse-game2.ts`, and `parse-game3.ts` pattern.

## Project Principles

- Chess correctness comes first. Real board states must come from deterministic move replay with `chess.js`.
- Preserve the book's instructional content, including alternative moves and side lines.
- Prefer clear modern explanations over preserving the original prose style.
- Keep SAN visible while helping readers learn to interpret it.
- Do not add runtime LLM calls.
- Make every clickable element visibly clickable with a pointer cursor.

## Documentation

- [`Logical Chess Spec.md`](./Logical%20Chess%20Spec.md): product direction and architecture
- [`Annotation Guide.md`](./Annotation%20Guide.md): annotation rubric, workflow, and validators
- [`AGENTS.md`](./AGENTS.md): repository working rules
- [`app/README.md`](./app/README.md): app-specific commands and internal review tooling

## Book Source

The extracted book source is intentionally excluded from version control. This repository contains the application and generated per-game data needed for development.
