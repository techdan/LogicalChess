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
npm run dev          # http://localhost:3000
npm run build
npm run lint
npx tsc --noEmit     # typecheck only
```

## Annotation pipeline (per game N)

```bash
npx tsx scripts/parse-game<N>.ts                  # writes game-NN.json
npx tsx scripts/fix-stack-ids.ts <N>              # repair script
npx tsx scripts/fix-stack-descriptions.ts <N>     # repair script
npx tsx scripts/strip-played-move-previews.ts <N> # retire stale played-move segments
npx tsx scripts/validate-annotation.ts <N>        # exits non-zero on error
npx tsx scripts/report-annotation.ts <N>          # coverage table
npx tsx scripts/build-review-data.ts              # writes review-bugs.json for /review
```

See **§14 Workflow** in `Annotation Guide.md` for the full generate → validate → review → fix loop.

## Routes

- `/` — the main reader: board, captures, preview board, explanation panel, move browser.
- `/review` — internal validator-bug review tool. Loads `src/data/review-bugs.json`; export decisions and apply with `scripts/apply-review-decisions.ts`.
