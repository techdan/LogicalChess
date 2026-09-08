# CLAUDE.md

Read `AGENTS.md` for working rules and `Logical Chess Spec.md` for product direction. `Annotation Guide.md` is the operational guide for selecting passages, authoring position recipes, and validating annotations. Archived documents are historical, not instructions for the current reader.

The app lives in `app/` and loads Games 1–4 from per-game source and annotation JSON. It uses Next.js, React, TypeScript, `chess.js`, and `react-chessboard`. There are no runtime LLM calls.

Game 4 pilots compact authoring: edit `scripts/authoring/game-NN.ts`, then run `author-game.ts N` to regenerate runtime annotations. Use the reusable `parse-game.ts` for new chapters. See the Annotation Guide; do not hand-edit generated annotations for games with compact drafts.

Every source paragraph is partitioned into exact ranges, including plain text. Each annotation half records its source hash; each preview records a deterministic position recipe. The runtime still renders `segments`, `preview.items`, FEN, highlights, arrows, and captions. Do not recreate the token-based generator, guessed source links, heuristic repair dashboard, or model-comparison annotation files.

Games 1–3 were rebuilt with explicit user authorization. Game 1 is again the read-only reference; further edits require explicit instruction.

Run commands from `app/`:

```bash
npm run dev
npm run build
npm run lint
npx tsc --noEmit
npx tsx scripts/compile-annotation.ts all --check
npx tsx --test scripts/*.test.ts scripts/*.test.tsx tests/*.test.tsx
```

Use the Annotation Guide's per-game workflow when editing data. Tests use the existing Node test runner through tsx; no additional runner is needed. Review complete passages against their displayed boards in both Modern and Original. Passing structural checks does not certify teaching quality.
