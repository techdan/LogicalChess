# Logical Chess (app)

Next.js 16 + React 19 + TypeScript app for the interactive *Logical Chess: Move by Move* reader.

For product direction, architecture, and the annotation pipeline see the repo root:

- [`../Logical Chess Spec.md`](../Logical%20Chess%20Spec.md) — product spec.
- [`../Annotation Guide.md`](../Annotation%20Guide.md) — annotation rubric, validators, prompt template, workflow.
- [`../AGENTS.md`](../AGENTS.md) — working rules for agents.
- [`../CLAUDE.md`](../CLAUDE.md) — Claude Code project instructions.

## Commands

```bash
npm install
npm run dev          # http://localhost:3100 (dedicated chess port)
npm run build
npm run lint
npx tsc --noEmit     # typecheck only
```

## Annotation pipeline (per game N)

New games use the compact draft workflow (Game 4 is the reference):

```bash
npx tsx scripts/parse-game.ts 4 ../book/epub_extracted/OEBPS/text00008.html "The Kingside Attack"
npx tsx scripts/author-game.ts 4 --source-hash
# Edit scripts/authoring/game-04.ts from the generated source packet.
npx tsx scripts/author-game.ts 4
npx tsx scripts/author-game.ts 4 --check
```

Add the new source/annotation imports to `src/app/page.tsx`. The following diagnostics apply to all published games; the old per-game parsers remain for the protected Games 1–3.

```bash
npx tsx scripts/parse-game<N>.ts                  # writes game-NN.json
npx tsx scripts/inspect-paragraphs.ts <N> <half>  # source ranges and hash
npx tsx scripts/sync-source-refs.ts <N> --check   # audit exact anchors
npx tsx scripts/compile-annotation.ts <N>        # derive FENs from authored recipes
npx tsx scripts/compile-annotation.ts all --check # source, replay, and schema checks
npx tsx scripts/validate-annotation.ts <N>        # exits non-zero on error
npx tsx scripts/report-annotation.ts <N>          # coverage table
npx tsx --test scripts/*.test.ts scripts/*.test.tsx tests/*.test.tsx
```

See **Authoring and validation** in `Annotation Guide.md`. Select exact source passages before rewriting or building boards. Every source paragraph remains accounted for, including plain text. The compiler verifies source hashes, coverage, and board provenance. Game 1 remains read-only unless the user explicitly authorizes edits.

## Routes

- `/` — the main reader: board, captures, preview board, explanation panel, move browser.

The obsolete heuristic repair dashboard and token-based annotation generator have been removed.
