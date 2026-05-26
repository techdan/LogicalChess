## Mission

Build a readable, board-assisted version of "Logical Chess: Move By Move" for a bright young intermediate player who can follow multi-step ideas but is not fluent in notation yet.

The root source of truth is `Logical Chess Spec.md`. Operational annotation rubric (categories, prompt, validators) is in `Annotation Guide.md`.

Legacy architecture and annotation docs have been moved to `docs/archive/`.

## Non-Negotiables

- Everything clickable must have a pointer cursor.
- Chess correctness comes first. All real board states must come from deterministic move replay with `chess.js`.
- Keep all instructional content from the book, including alternative moves and side lines discussed in the text.
- Prefer clearer explanations over preserving Chernev's voice.
- Keep SAN visible, but make it easier to read with a gloss such as `Nf3 (Knight to f3)`.
- Do not add runtime LLM calls.

## Product Direction

- The learner-facing product should have one default annotation track, not a `Codex` vs `Claude` comparison.
- `Original` text can remain as a comparison view.
- `Original` must render from the parsed book source in `game-NN.json`, with `sourceRefs` reusing generated preview annotations for clickable spans.
- Avoid inline board expansion that pushes the explanation text around.
- Prefer the preview area for sentence-linked boards.
- The preview area should eventually support multiple cards at once for dense passages and alternative-move lists.
- Preserve the book's paragraph structure unless a split is necessary for understanding.
- Do not over-fragment passages just because many words could be clickable.

## Current Transitional State

The current app now loads the clean Game 1, Game 2, and Game 3 paths:

- `app/src/data/games/game-01.json`
- `app/src/data/games/game-01.annotation.json`
- `app/src/data/games/game-02.json`
- `app/src/data/games/game-02.annotation.json`
- `app/src/data/games/game-03.json`
- `app/src/data/games/game-03.annotation.json`
- a learner-facing text-style toggle for `Modern / Original`

The old Codex-vs-Claude annotation split is deprecated. Do not recreate `*.codex.json`
Do not recreate `game-01.claude.json` or any `*.claude.json` annotation file.
The only active annotation path is `game-NN.annotation.json`.

## Important Paths

```text
LogicalChess/
|-- AGENTS.md
|-- Logical Chess Spec.md
|-- docs/archive/
|-- book/epub_extracted/OEBPS/
`-- app/
    |-- scripts/
    |   |-- parse-game1.ts
    |   |-- parse-game2.ts
    |   |-- parse-game3.ts
    |   |-- sync-source-refs.ts
    |   |-- validate-annotation.ts
    |   `-- report-annotation.ts
    `-- src/
        |-- app/page.tsx
        |-- context/GameContext.tsx
        |-- types/game.ts
        |-- data/games/
        `-- components/
            |-- chess/
            |-- game/
            `-- layout/
```

## Key Technical Notes

- Framework: Next.js 16 + React 19 + TypeScript
- Board library: `react-chessboard` v5 using the `options` prop API
- Chess engine/state: `chess.js`
- Styling: Tailwind CSS v4

`GameContext` is the runtime state hub. It currently exposes:

- `currentMoveIndex`
- `currentFen`
- `currentHalfMove`
- `lastMove`

If you change the explanation or annotation model, update:

1. `app/src/types/game.ts`
2. parser or annotation scripts under `app/scripts/`
3. data files under `app/src/data/games/`
4. UI consumers such as `page.tsx`, `GameContext.tsx`, `ExplanationPanel.tsx`, and `AnnotatedText.tsx`

## Working Rules

- **Game 1 is done and locked.** `app/src/data/games/game-01.annotation.json` is the golden, validator-clean reference and is set read-only on disk. Do not regenerate or edit it without explicit instruction. Games 2 and 3 are also validator-clean (0/0/0).
- Use per-game files. Do not create one giant cross-game annotation file.
- Use the real game position by default for previews.
- Only use minimal boards for truly abstract concepts.
- If the text describes a plan or hypothetical, do not invent unmentioned moves just to make the position legal-looking.
- If a sentence, clause, or move reference opens a preview, the preview must clearly correspond to that exact text.
- Keep alternative moves from the book in the product, but prefer stacked preview cards over text reflow.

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

## Documentation Hygiene

- Update `Logical Chess Spec.md` when the product direction changes.
- Keep old docs in `docs/archive/`; do not scatter new spec fragments across the root.
- If you create personal exploratory notes, put them outside the root spec set so the root stays clean.
