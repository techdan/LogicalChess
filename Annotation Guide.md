# Annotation Guide

This is the operational guide for source-first annotations. Games 1–3 use reviewed runtime JSON; Game 4 pilots the compact authoring format below. Product direction lives in `Logical Chess Spec.md`; agent constraints live in `AGENTS.md`.

## Start with the passage

The learner knows how pieces move but is not fluent in notation. Preserve every instructional idea, alternative, side line, and conclusion. Rewrite into clear teaching prose, keep SAN visible, and add readable glosses such as `Nf3 (Knight to f3)`.

Read the complete explanation before choosing links:

1. Identify a question a board answers: where is the relevant piece, why does the idea work, or what happens after an alternative?
2. Select the exact source sentence or clause containing that idea. Include the conclusion when it belongs to the same demonstration.
3. Keep the rest as plain text. A square or SAN token is not, by itself, a reason for a link. Do not duplicate the played move when the main board already explains it.
4. Choose the relevant game position or replay the stated alternative. Add only the highlights and arrows needed for the selected passage.
5. Rewrite the selected source while keeping its meaning and original paragraph boundaries.
6. Read Modern and Original with their boards. Confirm that the link predicts what opens and that the reader can resume the paragraph.

A coherent comparison can occupy a whole paragraph. Split when the subject or branch changes enough to need a different explanation. Do not split to satisfy a character limit, category quota, or token count. Two alternatives can share one group. A move sequence can have as many boards as the explanation needs.

## One file per game

Use `app/src/data/games/game-NN.annotation.json`, matching `GameAnnotations` in `app/src/types/game.ts`. The parsed `game-NN.json` remains the source of truth for the book and played game.

The runtime contract remains:

- `segments`: ordered plain-text or preview passages.
- `preview.mode`: `single` for one board, `stack` for two or more.
- `preview.items`: stable unique IDs, category, title, explanatory caption, FEN, highlights, and optional arrows.
- `newParagraph`: true only at the start of a new source paragraph after the first segment.
- Modern renders `text`; Original renders the parsed source and uses the same preview payload for the selected `sourceRefs`.

The compiler additionally requires `sourceHash` on each half-move annotation and `position` on every preview item. They remain optional in TypeScript for rendering compatibility with isolated UI fixtures, but are mandatory in published annotation data.

## Exact source coverage

Every segment, including plain text, has exactly one source range:

```ts
sourceRefs: [{ paragraphIndex: 0, start: 0, end: 42 }]
```

Offsets are JavaScript UTF-16 string offsets into `normalizeBookText(explanation.source.paragraphs[paragraphIndex])`. The end is exclusive. `original` must equal that exact slice, including boundary spaces and emphasis markers.

Within each paragraph, segments partition the source from beginning to end with no gaps, overlaps, or reordering. Every paragraph must be covered, including paragraphs with no preview. An explanation with no source paragraphs has an empty segment array.

`sourceHash` is SHA-256 of `JSON.stringify(normalizedParagraphs)`. The inspector prints it. A changed hash requires reviewing the source ranges; the compiler never silently refreshes it. This detects stale offsets even when they are still in bounds.

`sync-source-refs.ts` only fills absent ranges from a unique exact quote. Existing ranges must still match `original`; stale and ambiguous choices are reported without replacement. It does not infer links from modern text, shared words, chess tokens, or sentence order. Use the compiler to verify complete coverage.

Exact coverage proves that every source passage is accounted for. An editor still checks that the modern wording preserves its teaching content.

## Reproducible boards

Author a position recipe; let `compile-annotation.ts` derive its FEN with `chess.js`.

```ts
// Starting position is ply 0; each played half-move advances one ply.
position: { kind: "game", ply: 3 }

// An alternative starts BEFORE the move it replaces.
position: { kind: "line", ply: 3, moves: ["d6"] }

// A continuation includes its full branch prefix.
position: { kind: "line", ply: 3, moves: ["d6", "d4"] }
```

Each card has its own complete recipe. Adjacent cards need not form one uninterrupted line: a comparison can restart from the same anchor. Label separate branches clearly in titles. Do not infer continuity from item order.

For a plan with unstated replies, prefer intention arrows on the relevant position. If the source explicitly analyzes a threat as though the opponent does nothing, a recipe can declare that hypothetical boundary:

```ts
position: {
  kind: "line",
  ply: 28,
  moves: ["Nxf7", "Rxf7", "Qxg6+", "Rg7", "Qxh6", "Nxd4",
          "Ne2+", "Kh1", "Bxg2#"],
  hypothetical: {
    afterMoves: 6,
    turn: "b",
    moveNumber: 18,
    reason: "The book describes Black's threat after Nxd4."
  }
}
```

This preserves the pieces after the stated prefix, explicitly sets whose threat is being analyzed, clears en-passant rights, and replays only the specified continuation. It is a hypothetical position, not an assertion that an omitted reply was played. The caption must make the threat or assumption clear. Never insert a waiting move to make a sequence alternate.

Only genuinely abstract lessons use `kind: "diagram"`, with explicit pieces and a teaching reason. Real positions always originate in game replay.

## Visual meaning and categories

Categories describe an authored board; they do not decide which prose becomes clickable.

| Category | Use |
|---|---|
| `piece-action`, `geometric-line`, `tactical-motif` | Current attacks, defenses, lines, and tactical relationships. Arrows must be actual attack/defense geometry on the displayed board. |
| `alternative-move`, `variation-step` | A move that has been replayed. Show its origin and destination; explain the consequence. |
| `plan` | Intended routes or pawn changes, with assumptions clear in the caption. Arrows may show a future route rather than an immediate legal move. |
| `weakness-map` | Relevant weak squares or pawns. |
| `comparative-diagram` | A comparison, including an explicitly justified abstract board. |
| `san-reference`, `square-reference`, `counterfactual` | Retained for compatibility; use only when they answer a real reading question. |

A checkmating variation step remains a move preview. A separate diagram explaining its mating relationships can be a tactical motif. Do not label a move arrow as a current attack when its origin is now empty.

Captions explain the position's point. Avoid generic “look at the position” captions or merely repeating the selected passage. SAN titles need readable glosses. Keep the exact Original source unchanged even when it uses older notation.

## Authoring and validation

### Adding another game efficiently

Use the reusable parser and compact draft for new games. Keep model work focused on selecting passages and explaining chess. Code supplies copied source, offsets, paragraph flags, stable IDs, hashes, FENs, and move-card titles/glosses.

```bash
# Parse explicit mainline headings, metadata, paragraphs, and diagram references.
npx tsx scripts/parse-game.ts 4 ../book/epub_extracted/OEBPS/text00008.html "The Kingside Attack"
npx tsx scripts/author-game.ts 4 --source-hash

# Author scripts/authoring/game-04.ts from the generated game-04.source.txt packet.
npx tsx scripts/author-game.ts 4
npx tsx scripts/author-game.ts 4 --check
npx tsx scripts/compile-annotation.ts all --check
```

The parser rejects unknown or illegal headings instead of guessing and protects the existing Games 1–3. New EPUB layout variants may need a focused parser change. Generated `.source.txt` packets are ignored by Git; the compact `.ts` draft and generated runtime JSON are retained. Add the new game's source and annotation imports to `src/app/page.tsx`; validation and reading tests discover published games automatically.

A compact draft is a `GameDraft` exported from `scripts/authoring/game-NN.ts`:

```ts
import type { GameDraft } from '../lib/authoring';
export default {
  sourceHash: 'paste the inspected digest here',
  halves: {
    '1w': [
      'Modern wording for the first source paragraph.',
      { text: 'Modern wording for the next paragraph.', show: {
        title: 'The pawn controls two squares',
        description: 'The e4-pawn controls d5 and f5.',
        arrows: [['e4', 'd5'], ['e4', 'f5']],
      } },
    ],
    // Include every source half and exactly one entry per source paragraph.
  },
} satisfies GameDraft;
```

Paragraph entries can be plain strings, a `{ text, show }` passage, or an array of passages. In a split paragraph, each nonfinal passage supplies `until`, an exact unique ending phrase or an explicit exclusive character offset. The final passage consumes the remainder. Ambiguous phrases fail; the helper never guesses a boundary.

For a move sequence, `show` accepts `{ line: 'SAN SAN', at: 4, captions: ['First consequence.', 'Second consequence.'] }`. `at` is the number of played half-moves before the sequence; it defaults to the position after the current move. Alternatives need the earlier anchor. The helper creates one board per move and requires one caption per step. `prefix` supplies explicitly stated setup moves without repeating their cards. `label` distinguishes branches. `hypothetical` has the same turn, move number, and reason rules as above; its boundary follows the prefix. A positional board's `at` can also be a full `PreviewPosition` recipe.

The draft's source hash pins all source paragraphs and mainline SAN. Never compute it dynamically inside the draft: a changed source must trigger editorial review. Treat the compact draft as the editable source for that game and regenerate the runtime JSON after changes; `author-game.ts N --check` detects drift. The reader's JSON contract stays unchanged.

For an Astra Light author, provide one game's packet, the compact type definitions, and a short rubric with two examples. Do not send the whole repository or all previous annotations. Require full passage coverage and preserve every branch. Run local validation, repair only the indicated passages, and review dense lines and unstated-reply plans even when checks pass. The Game 4 pilot passed mechanical checks on its first draft; review refined wording and branch labels. Actual model token totals were not exposed, so file-size savings must not be presented as measured token savings.

### Existing runtime JSON and diagnostics

Run commands from `app/`:

```bash
# Inspect the source and obtain its hash before editing.
npx tsx scripts/inspect-paragraphs.ts 3 14b

# Optional: produce deterministic move cards, then author their captions.
npx tsx scripts/build-variation-stack.ts 2 8 game-02-example "d4 exd4 cxd4"

# Optional: fill absent ranges from unique exact quotes.
npx tsx scripts/sync-source-refs.ts 3 --check

# After authoring ranges, modern text, and position recipes, derive FENs.
npx tsx scripts/compile-annotation.ts 3

# Verify the published files without changing them.
npx tsx scripts/compile-annotation.ts all --check
npx tsx scripts/validate-annotation.ts 3
npx tsx scripts/report-annotation.ts 3

# Source, engine, rendering, and keyboard regression checks.
npx tsx --test scripts/*.test.ts scripts/*.test.tsx tests/*.test.tsx
```

Game 1 was rebuilt with explicit user authorization and is again read-only. Subsequent edits still require explicit instruction, as stated in `AGENTS.md`.

The compiler preflights every requested game's source coverage, schema, replay, and arrow geometry before writing derived FENs. Check mode verifies stored FENs rather than repairing them. Missing recipes, illegal moves, mismatched source, incomplete paragraphs, duplicate IDs, missing captions, and invalid board geometry are errors.

The report presents counts for review, without treating a higher link count as better. No automated score certifies editorial quality. The token-driven generator, arbitrary granularity rules, and heuristic repair dashboard have been removed.

## Prompt for an annotation author

> Read the complete source explanation before annotating. Preserve every instructional idea and every stated alternative, branch, and conclusion. Partition each normalized source paragraph into exact contiguous ranges, including plain text, and store its source hash. Choose links only where a board answers a useful question. Preserve the paragraph structure and keep related clauses together. Rewrite for a capable intermediate learner who needs readable notation glosses. For each preview, provide a relevant game anchor or explicit move recipe, focused highlights/arrows, and a caption explaining the point. Show plans without inventing replies; label hypothetical assumptions. Compile and validate, then compare Modern, Original, and the displayed boards. Report any uncertainty instead of guessing a source anchor or chess position.
