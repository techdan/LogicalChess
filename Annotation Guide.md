# Annotation Guide

This is the canonical guide for turning a chapter of *Logical Chess: Move By Move* into the learner-facing per-game annotation file. It supersedes `docs/archive/root/llm-annotation-guide.md` (which was written for the abandoned Codex-vs-Claude split).

This guide should be readable as a self-contained spec: the rubric, the data shape, the prompt, the validation, and the workflow are all here.

Pair this with:

- `Logical Chess Spec.md` — product direction (what the experience should feel like).
- `AGENTS.md` — agent working rules and non-negotiables.

If those documents disagree with this guide, **they win** and this guide is the one that needs updating.

---

## 1. Audience and Voice

The learner is a bright young intermediate player who:

- already knows how the pieces move,
- can follow a multi-step idea if the wording is clear,
- is **not** fluent in algebraic notation yet,
- benefits from boards and notation glosses, not from baby talk.

This means:

| Do | Don't |
|---|---|
| Direct, teacher-like sentences. | Talk down or strip ideas to "5th-grade reading level." |
| Modernize Chernev's voice. | Preserve archaic phrasing for nostalgia. |
| Keep every chess idea the book mentions (alternatives, side lines, positional claims). | Omit content because it feels advanced. |
| Pair SAN with a readable gloss: `Nf3 (Knight to f3)`. | Strip SAN out entirely. |
| Reuse the book's paragraph structure. | Explode every paragraph into micro-segments. |

The previous guide's "5th-grade" target is retired. The spec says explicitly: "the right simplification is not 'make it babyish.'"

---

## 2. Output Shape (Canonical)

Annotation files live at `app/src/data/games/game-NN.annotation.json` and match `GameAnnotations` in `app/src/types/game.ts`:

```ts
interface GameAnnotations {
  gameId: number;
  opening?: HalfMoveAnnotation;        // text before the first move
  moves: MoveAnnotation[];             // one entry per move pair
}

interface MoveAnnotation {
  moveNumber: number;
  white?: HalfMoveAnnotation;
  black?: HalfMoveAnnotation;
}

interface HalfMoveAnnotation {
  segments: AnnotationSegment[];
}

type AnnotationSegment =
  | { type: "text";    original: string; text: string; newParagraph?: boolean; notationGloss?: string; sourceRefs?: SourceRef[] }
  | { type: "preview"; original: string; text: string; newParagraph?: boolean; notationGloss?: string; sourceRefs?: SourceRef[];
      preview: PreviewPayload };

interface SourceRef {
  paragraphIndex: number;              // index in explanation.source.paragraphs
  start: number;                       // offset after normalizeBookText
  end: number;                         // exclusive offset after normalizeBookText
}

interface PreviewPayload {
  mode: "single" | "stack";
  items: PreviewItem[];
}

interface PreviewItem {
  id: string;
  category: PreviewCategory;           // NEW — see §4
  title: string;                       // short teaching caption
  description: string;                 // 1–2 sentences explaining what to look at
  fen: string;                         // chess.js-validated; abstract diagrams still include kings
  highlights: string[];                // a1..h8
  arrows?: { from: string; to: string }[];
}
```

### Implementation note

`PreviewItem.category` is required in `app/src/types/game.ts`. Any builder, adapter, or writer that creates preview items must emit it. The runtime UI can ignore the field at first; later it can switch on it (e.g., dashed arrow for pins, different background for counterfactuals).

`sourceRefs` are required for preview segments in completed game files. They point into the parsed book paragraphs in `game-NN.json`, after `normalizeBookText` is applied. The `Original` view renders those source paragraphs directly and wraps the referenced ranges with the same preview payloads used by `Modern`. Do not make `Original` render from generated or modernized segment text.

---

## 3. Per-Half-Move Structural Rule

Each half-move's `segments` array begins with whichever segment matches the
first beat of the prose — a plain `text` segment for the intro sentence, or a
`preview` segment when the very first sentence already makes a board claim.

**There is no longer a mandatory played-move preview.** The main board already
renders the position after the played move with the from/to squares
highlighted, so a duplicate replay preview added nothing the reader could not
already see. The `played-move` category is retired and the validator errors on
any item that still uses it.

What this means in practice:

- A move whose prose is "This develops the bishop and clears the way to
  castle" becomes a `text` segment (no preview). The reader sees the move on
  the main board.
- A move whose prose opens with a board claim — "Bc4 attacks f7 along the
  diagonal" — becomes a `preview` segment of category `piece-action`,
  anchored on the claim phrase.
- The explanation panel header already shows the played move; `text` must
  never begin by repeating the played SAN (`1.e4`, `1...e5`, etc.).

For castling, capture, promotion, and check, the panel header's gloss handles
the wording. Do not duplicate it in `text`.

Evaluation lead-ins such as "best move", "strongest developing move", or
"logical move" stay as plain `text`. The concrete board reason — the support,
the attack, the diagonal, the planned advance — becomes its own preview
segment of the matching category.

---

## 4. The 11-Category Taxonomy

Every `PreviewItem` carries one of these `category` values. The category determines the visual idiom and lets the validator check that the right thing is being shown.

```ts
type PreviewCategory =
  | "san-reference"        // 1
  | "square-reference"     // 2
  | "piece-action"         // 3
  | "geometric-line"       // 4
  | "plan"                 // 5
  | "alternative-move"     // 6  (typical stack member)
  | "variation-step"       // 7  (typical stack member)
  | "tactical-motif"       // 8
  | "weakness-map"         // 9
  | "counterfactual"       // 10
  | "comparative-diagram"; // 11
```

The 11 categories below. Each one has: a one-line definition, the trigger phrase shape, the FEN to use, the visual idiom, and a real Game 1 example. (The retired `played-move` category lived here before Phase 2; see §3.)

### (1) `san-reference` — a SAN token in the prose that is not the played move

A move number + SAN written in the explanation: `2 d4`, `2...f6`, `Nxe5`, `Qxe4+`.

- **FEN:** position after the referenced move, replayed from the position where that move is being considered. For an alternative at the current decision point, start from that half-move's `beforeFen`. For a future same-side plan such as "if allowed, White will play 2.d4," start from the current game FEN, set the side-to-move to the actor if necessary, and replay only the named move. Do not insert an unnamed waiting move.
- **Idiom:** arrow `from→to` for the referenced move; highlight both squares.
- **Stack membership:** if there are ≥ 3 consecutive SAN tokens forming a single line ("13 Nxe4 Qxe4 14 Re1"), this becomes a `variation-step` stack instead (see §10).
- **Example (Game 1, move 1 white):** `"His next move, if he is allowed, will be 2 d4."` → category `san-reference`, FEN after the explicitly named 2.d4 idea, with no invented Black move.

### (2) `square-reference` — a bare square or set of squares with no SAN

`c5, d5, e5 and f5`, `the g3-square`, `attack on f7`, `guard h2`, `the c8-bishop`, `7 a4 move`.

- **FEN:** current game FEN (the position after the move being explained).
- **Idiom:** highlight the named squares. No arrows unless a directional claim is being made (then promote to `piece-action`).
- **Default-on rule.** When the prose names a square (`h2`, `c8`, `a4`) and that square is not already covered by another preview, add a `square-reference` preview that simply highlights the named square (plus any companion square the prose pairs it with). This applies even when the square reference is part of a passive SAN-shaped reference ("White's 7 a4 move") that doesn't otherwise become a `san-reference` preview — the goal is that no named square is left without a clickable visualization.
- **Example (Game 1, move 1 white):** `"Two center pawns control four key squares: c5, d5, e5, and f5."` → highlights `[c5, d5, e5, f5, d4, e4]`.
- **Example (Game 1, move 16 white):** `"To guard h2"` → highlight `[h2, f3]` (the guarded square plus the defender).

### (3) `piece-action` — a piece on a square doing something to a target

"Bishop on c4 attacks f7," "the c3 pawn takes the knight's natural developing square," "the f3 knight controls e5 and d4."

- **FEN:** current game FEN.
- **Idiom:** highlight the actor's square; one arrow per (actor → target). Multiple attackers → multiple arrows converging on target.
- **Never include the played move's own arrow.** The arrow `e2→e4` inside a piece-action preview about what `1.e4` frees is redundant — the main board already shows the move. Show only the consequences (`d1→h5`, `f1→c4`). The validator (check 1) errors when an arrow's `from` square is empty, which is the usual symptom.
- **For "N attackers on X" prose, all N must be drawn.** If the prose says "Black attacks the g-pawn three times," the preview must have three arrows converging on the target. Use the actual attackers from the position (`chess.attackers(target, color)`), not the named pieces — the prose often names pieces implicitly and the model can pick the wrong ones.
- **Distinct from `tactical-motif`:** a piece-action is just "X presses Y." If the claim is "this is a pin / fork / skewer" by name, use `tactical-motif`.
- **Example (Game 1, move 4 white):** `"the c4 bishop attacks f7 along the diagonal"` → highlight `c4`, arrow `c4→f7`.

### (4) `geometric-line` — diagonal, file, or rank as a geometric fact

"The f1-bishop can reach a6 in one move," "the long diagonal," "the open g-file."

- **FEN:** current game FEN (= position after the move being explained).
- **Idiom:** one arrow tracing the line from the piece to the far end of the relevant ray; highlight intermediate squares only if the text names them.
- **Distinct from `piece-action`:** geometric-line teaches *range*. Piece-action teaches *target*.
- **Example (Game 1, move 2 white):** `"the f1-bishop can reach all the way to a6"` → arrow `f1→a6`.

### (5) `plan` — a stated future intention with a named target square

"Bring the queen to b3," "swing the rook to the h-file," "push d4 to build a strong center."

- **FEN:** position after the move being explained (the plan is read from the current position; do **not** insert opponent moves to make the plan legal).
- **Idiom:** dashed-arrow convention (visual layer can render `plan` arrows dashed); highlight the destination square.
- **Hypothetical legality:** if the plan is not legal immediately (e.g., the path is blocked or it's not the side's turn), still show the arrow on the current FEN. If the plan is two plies away, do **not** invent the opponent's move; the arrow alone is enough.
- **Example (Game 1, move 1 white):** `"If Black lets him, White will play 2.d4 next."` is borderline — when the plan is itself stated as an SAN move, prefer `san-reference`. Reserve `plan` for prose plans without a SAN.

### (6) `alternative-move` — one of several candidate moves the book lists

Used inside a `stack` segment when the book enumerates options: `2...f6; 2...Qf6; 2...Qe7; 2...Bd6; 2...d6; and 2...Nc6`.

- **FEN:** position after the alternative move, replayed via `chess.js` from the `beforeFen` of the move being explained.
- **Idiom:** title `"<SAN> (gloss)"`; one arrow `from→to`; highlight destination square.
- **Stack rule (see §10):** any list of ≥ 3 candidate moves → `mode: "stack"`. A single mentioned alternative ("instead 2 d3 would be passive") → `mode: "single"` with category still `alternative-move`.

### (7) `variation-step` — one ply inside a multi-ply variation the book walks through

For lines like `13 Nxe4 Qxe4 14 Re1, and the pin wins the queen` — each ply is one stack item.

- **FEN:** position after that ply, chained from the start of the variation.
- **Idiom:** title `"<SAN> (gloss)"`; arrow `from→to`; highlight last-move squares plus any tactical anchor (king square if check; pinned piece for the final pin).
- **Stack rule:** any variation of ≥ 3 plies → `mode: "stack"`. A ≤ 2-ply tactic ("Nxe4 Re1!") may stay as two `san-reference` items in a stack — judgment call, prefer stack for readability if the plies depend on each other.

### (8) `tactical-motif` — a named tactic

Pin, fork, skewer, discovered attack, removal-of-the-guard, overloaded defender, double attack, X-ray, deflection, decoy, zugzwang. The book names these often; the visual idiom should match the motif.

- **FEN:** current game FEN or the FEN after the move that creates the motif.
- **Idiom by motif:**
  - **pin / skewer:** arrow attacker → pinned/skewered piece, plus arrow pinned/skewered piece → piece behind it (same direction). Highlight all three squares.
  - **fork / double attack:** highlight forking piece, arrow from forker to *each* target.
  - **discovered attack:** highlight the moving piece, the unmasked attacker, and the target; arrow from unmasked attacker → target.
  - **removal of the guard / overload:** arrow capturing piece → guard; arrow guard → square it *was* guarding (now indefensible).
- **Title convention:** lead with the motif name, e.g. `"Re1 pins the queen on e4 to the king on e8"`.
- **Example (Game 1, move 12 white variation):** the final `Re1` ply of the 12...Nxe4 line is a `tactical-motif` (`category: "tactical-motif"`), not a plain `variation-step`.

### (9) `weakness-map` — squares that lack a defender or form a weak complex

"f3 should have a knight defending the king — but it's empty," "the dark squares around the king," "h2 has no guard."

- **FEN:** current game FEN.
- **Idiom:** highlight the weak square(s); optional arrows from would-be defenders that aren't there, or from invading pieces that exploit the hole.
- **Distinct from `piece-action`:** weakness-map is about *absence* — a square that *should* be controlled but isn't. Piece-action is about presence.
- **Example (Game 1, move 17 black setup):** `"The f3 square is empty - the king's best defender is gone"` → highlight `f3`; optional arrow from `g4` knight showing what's left.

### (10) `counterfactual` — a position the text explicitly describes that isn't reached in the game

"Black's pawn structure after a hypothetical 5...d5 would be weak," "if the bishop were on e2 instead, it could not reach a6."

- **FEN:** a `chess.js`-validated FEN built from the current position via *only the moves the text explicitly names*. If the text describes a static configuration (no moves), build the FEN by setting pieces; validate it loads in `chess.js`.
- **Side-to-move:** if the counterfactual is purely for visualization, flip the side-to-move to make the next described move legal.
- **Hard rule:** **never** insert unmentioned moves to make the position reachable. If you can't construct the FEN from the text, drop the segment to plain `text`.
- **Idiom:** title leads with `"If..."` or `"Hypothetical: ..."` so the reader knows this is not the real game position; otherwise normal arrows/highlights.

### (11) `comparative-diagram` — minimal-board teaching position

Used only for genuinely abstract claims: "a centered knight attacks 8 squares; an edge knight attacks 4." The book uses these sparingly and so should we.

- **FEN:** minimal board with only the pieces needed for the claim, plus quiet kings so `chess.js` accepts the position (for example `4k3/8/8/3N4/8/8/8/4K3 w - - 0 1`).
- **Idiom:** highlight every square the piece attacks; no arrows unless contrasting two positions.
- **Default to off:** if the same idea can be taught on the real board, prefer that. Reserve `comparative-diagram` for "this is geometry, not a game position."
- **Example (Game 1, move 2 white):** the `"A centered knight attacks 8 squares"` vs `"An edge knight attacks only 4 squares"` pair — two `comparative-diagram` items, ideally in a `stack`.

---

## 5. Stack vs Single — Codified

`mode: "single"` is the default. Switch to `mode: "stack"` if and only if one of:

1. **Alternative-move list:** the paragraph names ≥ 3 candidate moves at the same decision point. Stack contains one `alternative-move` item per candidate, in book order.
2. **Multi-ply variation:** the paragraph walks ≥ 2 plies of a single line. Stack contains one `variation-step` item per ply (the final ply may be a `tactical-motif`). This includes the common 2-ply "X fails to Y" / "X runs into Y" / "X is met by Y" idioms — the user needs to see the board after X before the refutation lands on Y, so each ply is its own item.
3. **Mating-net / threat fan:** the paragraph describes ≥ 2 distinct threats from one position (`...Qh3+ Qxh2#` *and* `Rxf2 Nxf2#`). Stack contains one item per threat or refutation.
4. **Two-position comparison:** comparing the same idea on two boards (`comparative-diagram` × 2: centered knight vs edge knight).

Otherwise: `mode: "single"`. A single mentioned alternative, a single named square, a single piece-action — all `single`.

The decision rule is mechanical: ≥ 3 candidates, ≥ 2 plies, ≥ 2 threats, or a pairwise comparison. The annotator should not invent stacks for stylistic reasons.

**Anti-pattern to avoid:** a single-mode preview whose `text` or `original` walks through more than one ply (e.g., "16.Re1 fails to 16...Bxf2#"). The validator warns on this (counts distinct move-numbered tokens in `text` + `original`); the fix is to split into a `variation-step` stack ending in a `tactical-motif`.

### Edge cases (codified after the Game 2/3 split pass)

- **Two candidates, not three.** A bare "X or Y" choice (two candidate moves, e.g. "3...c5 or 3...Bf5", "17.Bxh6 or 17.Qxe6+") is **two separate single-mode `alternative-move` previews**, *not* a 2-item stack. A `stack` of `alternative-move` items is reserved for ≥ 3 candidates; the validator warns on a 2-item alternative stack.
- **Same-side plans are `plan`, never `variation-step` stacks.** A development plan that walks the *same* side's moves ("10...Qc7 followed by 11...Bb7 and 12...Rd8", "...Qf6 followed by ...Rh8") is one `plan` preview on the current position, with one arrow per intended move. Chess can't make consecutive same-side moves into a legal alternating line, so it can't be a chain-validated `variation-step` stack — and a plan depicts *intentions on one board*, not a sequence of positions. The unstack validator therefore exempts `plan`-category previews from the multi-token warning.
- **Threats / forward plans need a flipped anchor.** When a line shows the side-to-move playing "next" out of turn (a threat like "16...Rxg2+ 17.Kh1 Qh4#", or a forward idea like White's "12.Nxf6+ ..." quoted at move 11w), build the stack from an **anchor with the side-to-move toggled** to the moving side (Guide §7: adjust side-to-move rather than inventing a waiting move). The remaining plies then alternate legally because the checks force the replies. `scripts/build-variation-stack.ts` produces these FENs deterministically; `scripts/convert-game3-previews.ts` is the worked example (base FEN + optional `prefix` moves + `flip`).
- **Stacks are never "compound."** A `mode: "stack"` summary `text` legitimately names several moves (it summarizes the whole line). The compound-text validator only fires on `mode: "single"`.

---

## 6. Notation Glosses

`notationGloss` is **default-on** for any segment whose `original` or `text` contains SAN.

- Glosses for the played move come from `getHalfMoveGloss(move)` in `app/src/lib/chessNotation.ts`. Do not invent a different gloss.
- Glosses for SAN inside the prose (categories 2, 7, 8) come from the same helper, called against the `chess.js` `Move` result of replaying that SAN.
- The UI renders the gloss inline: `Nf3 (Knight to f3)`. If the segment text already spells the move out in plain English ("the knight goes to f3"), the gloss is redundant and may be omitted — but only then.

Castles, promotions, captures, check, and checkmate all flow through `getHalfMoveGloss`; do not re-implement.

---

## 7. Board Visualization Rules

### FEN selection (one table)

| Situation | FEN |
|---|---|
| `san-reference` (other move mentioned in prose) | After the referenced move, replayed from the relevant base position; for future same-side plans, adjust side-to-move rather than inventing a waiting move. |
| `square-reference`, `piece-action`, `geometric-line`, `weakness-map` | Current game FEN (= after the move being explained). |
| `plan` | Current game FEN; arrow shows intention; do not advance the position. |
| `alternative-move` (stack item) | After the alternative move, replayed from the `beforeFen` of the move being explained. |
| `variation-step` (stack item) | Chained from the start of the variation, one ply at a time. |
| `tactical-motif` | After the move that creates the motif (or current FEN if the motif already exists). |
| `counterfactual` | Built from the text's explicit description; `chess.js`-validated; never inserts unnamed moves. |
| `comparative-diagram` | Minimal board with only the teaching pieces, plus quiet kings so the FEN is chess.js-valid. |

### Highlights and arrows

- **Highlights** mark squares the reader should look at. Always include both `from` and `to` of any move you're showing.
- **Arrows** show motion or attack lines. One arrow = one claim. Don't draw arrows just because a piece *could* go somewhere — only when the text says so.
- **Multiple attackers:** all arrows converge on the same target square.
- **Plans and counterfactuals:** dashed (the UI may render `plan` and `counterfactual` arrows dashed; the data is identical).
- **No phantom arrows:** the validator (§11) rejects arrows when both endpoints are empty in the item FEN. For after-move FENs, the `from` square is often empty by design, so the moved piece must be visible on `to`.

### Plan-safety hard rules (carry-over from spec)

- Do **not** add any move the text does not mention.
- For multi-ply plans, the arrow on the current FEN is enough — do not show the post-plan position unless the text describes it.
- For genuine hypotheticals, see `counterfactual` — and even there, only moves the text names.

---

## 8. Text Modernization

Goal: a teacher's voice. Short, clear, no archaic phrasing. **Not** baby-talk.

| Avoid | Prefer |
|---|---|
| `precept` | `rule` |
| `cogency` | `strength`, `force` |
| `wherefore`, `thus` | `so`, `that's why` |
| `exhibit`, `manifest` | `show` |
| Sentences with three clauses joined by semicolons | Two short sentences |
| Smart quotes (`"` `'` `—` `…`) | ASCII (`"`, `'`, `-`, `...`) — UTF-8 encoding bugs are persistent |
| Naming pieces redundantly (`the Knight piece on f3`) | `the f3 knight` |

Preserve `*asterisks*` for italics from the source.

Preserve chess content: every move, every alternative, every positional claim the book makes must survive into the modernized text. The job is to clarify the *prose*, not to filter the *ideas*.

Sentence length target: ~20 words. Never run a single sentence longer than ~35 words — split it.

### One idea per sentence

When the source joins two distinct board ideas with `while`, `whereas`, `but`, a semicolon, or a comma+contrast, modernize them as **separate sentences**. Each board idea wants its own preview with its own visualization, and segmentation is much easier when one sentence = one idea = one preview segment.

| Avoid | Prefer |
|---|---|
| "The f1 bishop can reach a6 in one move, while a knight needs several hops to reach b5." | "The f1 bishop can reach a6 in one move." + "A knight needs several hops to reach b5." |
| "Five are awkward in some way; 2...Nc6 develops and defends at the same time." | "Each of these five has a real cost." + "2...Nc6 develops and defends in one move." |
| "Black attacks the g-pawn three times, while only two pieces defend it." | "Black attacks the g-pawn three times." + "Only two White pieces defend it." (if each side wants its own visual) — or one sentence if a single preview shows both. |

The test: if you'd want the reader to be able to click each clause and see a *different* board, those clauses belong in different sentences. Modernizing into separate sentences is what makes the §9 "one preview per idea" rule mechanical instead of a judgement call.

**Split only when the contrast is a *different* board.** The mechanical test the validator now applies to a single-mode preview: split when the clause after the connector names a square the preview's board does **not** already show (its highlights ∪ arrow endpoints). If both clauses are about the *same* move/position, keep one preview.

| Contrast | Verdict |
|---|---|
| "2.Nc3 develops a knight, **but** it does not attack e5" | **Keep single** — e5 is already on the Nc3 board; one idea. |
| "2.Bc4 develops a bishop, **but** Black has more freedom than after Nf3" | **Split** — Nf3 (f3) is a different move/board than the Bc4 preview shows. |

When you split a cross-move contrast, the second clause often just compares to the *played* move (already on the main board); that half becomes a plain `type: "text"` segment, not a second preview.

---

## 9. Segmentation

### Sequence vs concept

Ask first: is this passage a sequence (different positions step by step) or a concept (one position with multiple features)?

- **Sequence** → one segment per board position (a stack, usually).
- **Concept** → one segment showing all features at once.

`5 d4 exd4 6 cxd4 Qxe4+` is a sequence: 4 segments (or a 4-item `variation-step` stack).
`"The two pawns control c5, d5, e5, and f5"` is a concept: 1 segment with 4 highlights.

### Sentence-level rules

- **One preview per teaching idea.** If a clause contrasts two board ideas (`bishop is fast, knight is slow`; `five alternatives are awkward, but Nc6 is best`), each idea needs its own preview with its own visual. Modernize the sentence into two sentences (§8) so the segmentation reads naturally as one preview per sentence. Inside a single stack, the same logic applies — if one stack item wears two hats (e.g., develops AND defends), give it its own single-mode preview instead of grouping it with sibling alternatives.
- **Use the smallest useful clickable span.** A single move or square reference becomes the clickable preview span by itself: `1 e4`, `1...Nf6`, `the e4-square`, `c3 and f3`.
- **Keep compact dependent lines together.** If several moves form one line or one choice list, the clickable span is the compact line, not the whole paragraph: `10...Qc7 followed by 11...Bb7 and 12...Rd8`.
- **Don't shatter prose-only context.** Lead-in and closing prose stays as `text` unless it is necessary to understand the exact board idea. For example, `It is equal in value to ` is text, `1 e4` is preview, and the explanatory comparison after it returns to text.
- **Full sentences are allowed only when the whole sentence is the board idea.** A full sentence with one embedded SAN token is usually too broad. Use the token or a tight clause instead.
- **Separate evaluation from evidence.** "This is best/strongest/logical" is not a board idea by itself. If the evidence is a target, line, support point, or future advance, make that evidence the clickable preview instead.
- **Lead-ins stay non-clickable.** `"As we saw earlier, "` is `type: "text"`, even when followed by `"5 d4"`.
- **Forward-referencing clauses** ("Here is what might go through his mind:") stay with the upcoming items, not the preceding paragraph.
- **Closing clauses** ("and the pin wins the queen") stay with the final ply they refer to.

### Paragraph rules

- Set `newParagraph: true` on the first segment of each paragraph after the first.
- Do **not** insert paragraph breaks inside a sequence (variation walks, SAN-only segments).
- Do **not** split a sentence with a paragraph break.
- Add a readability break (extra `newParagraph: true`) only when ≥ 2 segments of ≥ 6 words appear consecutively *and* the original paragraph break would otherwise be lost.

---

## 10. Coverage Requirements (per half-move)

Every half-move must satisfy:

1. **Every SAN token** in the original text appears in some segment's `original`, *and* if that token introduces a new position, in a `preview` segment with category `san-reference`, `alternative-move`, `variation-step`, or `tactical-motif`.
2. **Every explicit square reference** (`[a-h][1-8]`) in the original text appears in some segment's `original`, *and* in a preview segment with category `square-reference`, `piece-action`, `geometric-line`, or `weakness-map` (whichever fits the claim).
3. **Every named alternative, side line, plan, threat, or tactical motif** discussed in the book is present as a preview segment of the corresponding category. Coverage of book content is non-negotiable — the spec says so.
4. **Every preview segment** has at least one `sourceRefs` entry once the game file is finished, so the same board preview is available in `Original`.
5. **Paragraph structure** from `original` is preserved via `newParagraph`.

A half-move may have **zero** previews — that is the correct outcome when the prose is purely explanatory and makes no board claim that needs a separate visual. The main board's after-move position is the visual.

For the opening section (`opening`), the same rule holds: previews only when the introductory text makes a board-specific claim.

For the resignation half-move (SAN `Resigns`):

- The half-move's first preview shows the **main threat** that forced resignation, starting from the FEN after the *last actually played* half-move.
- If the threat is a line such as `18...Qh3+ 19 Nh2 Qxh2#`, use a stack of `variation-step` items ending in `tactical-motif`; do not draw arrows from future squares that are empty in the current FEN.

---

## 11. Validation Pass

Every generated annotation file must pass `app/scripts/validate-annotation.ts`. It checks:

1. **Schema:** every segment matches `AnnotationSegment`; every preview item matches `PreviewItem`; `category` is one of the 11 values (the retired `played-move` value errors).
2. **FEN legality:** every `fen` loads in `chess.js` without throwing.
3. **Square validity:** every `highlights` entry and every `arrows.{from,to}` is in `a1..h8`.
4. **Arrow non-phantom:** for every arrow, at least one endpoint is occupied in the item FEN. This allows after-move arrows whose origin square is empty while still catching arrows drawn entirely through empty future squares.
5. **Arrow geometric legality (Phase 1).** For categories whose arrows assert "this piece attacks/controls this square" — `piece-action`, `geometric-line`, `tactical-motif`, `weakness-map`, `counterfactual` — the piece on `from` must legally attack `to` in the item FEN. Knight L-shape, slider rays with blockers honored, pawn diagonals, king adjacency. Errors on mismatch.
6. **Attacker-count consistency (Phase 1).** When the prose says "attacks N times" or "N attackers/defenders/pieces", the preview's arrows converging on a single target square must equal N. Warns otherwise.
7. **Counterfactual blocked-line (Phase 1).** Counterfactuals use the same arrow-legality check as #5; a blocked diagonal/file/rank means either the FEN is still the real position (should be the hypothetical) or the arrow is wrong.
8. **Variation-step chain integrity (Phase 1).** For a `mode: "stack"` of `variation-step` items, replaying each item's arrow on the previous item's FEN must reproduce the item's FEN.
9. **In-preview claim coverage (Phase 1).** Square-anchored piece references in the segment text or item title/description (`b6 bishop`, `knight on f6`) must appear in `highlights` or `arrows` of at least one item in the preview.
10. **Gloss correctness:** every `notationGloss` on an SAN-reference segment equals `getHalfMoveGloss(...)` for that move.
11. **SAN coverage:** every SAN token in the half-move's combined `original` text appears in some segment's `original`, and if it's a position-introducing token, in a preview segment of an SAN-bearing category.
12. **Square coverage:** every `[a-h][1-8]` in the combined `original` text appears in some segment's `original`.
13. **Stack-rule sanity:** for every `mode: "stack"`, the items match the trigger (≥ 3 alternatives / ≥ 2 plies / ≥ 2 threats / pairwise comparison). Reject single-item stacks.
13a. **Unstack-variation:** for every `mode: "single"` preview, count distinct move-numbered tokens in the combined `text` + `original` (e.g., `16.Re1`, `16...Bxf2#`, `2 d4`). If ≥ 2 distinct tokens are referenced, warn: a single board can't depict more than one position, so the preview should be a `variation-step` stack with one item per ply (final ply may be `tactical-motif`). **Exemptions:** (a) `plan`-category previews are not flagged — a plan shows intentions on one board, not a sequence (see §5 edge cases); (b) token normalization drops the move-number separator, so book style `17 Bxh6`, dotted `17.Bxh6`, and `17...Bxh6` collapse to one token and don't read as a multi-move line.
13b. **Compound preview text:** for every `mode: "single"` preview whose `text` joins two clauses with a contrast connector (`, but`, `while`, `whereas`, `; `, …), warn only when the clause after the connector names a square the item's board does not already cover (highlights ∪ arrow endpoints). Same-move contrasts ("Nc3 develops, but does not attack e5") stay single; cross-move contrasts ("Bc4 develops, but Black has more freedom than after Nf3") split. Stacks are never flagged (see §5).
14. **Counterfactual FEN sanity:** every `counterfactual` FEN must round-trip through `new Chess(fen).fen()` and any move referenced in the segment's `text` must be legal in that FEN.
15. **Source refs:** every preview segment has `sourceRefs`, and every range is valid for the corresponding normalized source paragraph.
16. **Click-target granularity:** preview spans should be the smallest useful SAN/square span or compact line. The validator warns when a single preview wraps multiple sentences, most of a paragraph, or a long text span with only one or two chess references.
17. **Source claim coverage:** high-confidence source phrases such as `with attack`, `frees two pieces`, `supports an advance`, `attacks the e5 pawn`, `seizes an important diagonal`, `pins the queen`, `pinned pawns`, and `the pin wins` should be covered by a preview `sourceRef`. The validator warns when such a phrase has no preview coverage. Bare-noun pin references with no follow-on object (`fear of a pin`, `submit to the pin`, `ward off a pin`) are treated as rhetorical and do not trigger the warning. The intended fix for a real warning is almost always one of:
    - **Extend an existing preview's `sourceRef`** to span the claim phrase, not just the SAN/square token. If a `piece-action` preview already shows "Bc4 attacks f7", its `sourceRef` must also cover the words "seizes a valuable diagonal" so the preview lights up on the actual claim, not only on the bare `f7`.
    - **Promote a trailing text segment to a preview.** Sentences like "and the pin wins the queen", "the knight attacks queen and rook", or "Black exploits the pinned pawns" are board claims, not narration. Each becomes a `tactical-motif` preview anchored to that sentence.
18. **Attacker piece-name consistency (Phase 2).** The piece *types* the prose names as attackers must match the pieces the arrows actually come from. Arrows are generated deterministically from `chess.attackers`, so when the free-text prose disagrees with them it has drifted off a correct board. Scoped to single-mode `piece-action`/`weakness-map` previews with ≥ 2 arrows converging on one target (the "X joins Y and Z on T" enumeration, where naming errors live). The check collects the piece types on the arrows' `from` squares (attackers) and `to` square (victim), then warns if the prose names any other piece type as an attacker. `king` is excluded — it is almost always target context ("near the king"), never an attacker. Example caught: 12...Rg8 prose said "the rook joins the **queen** and bishop" while the arrows correctly came from the rook, bishop, and **knight** (the queen is blocked by its own knight and doesn't attack g4). Warn-only — a prose scan is a net, not a proof. The fix is to name the real attackers, not to redraw the arrows.

The validator outputs a JSON report. Build fails on any error; warnings (e.g., "high segment count for one paragraph") print but don't block.

---

## 12. Coverage Report

In addition to validation, `app/scripts/report-annotation.ts` prints a per-half-move table:

```
Move    Segs   Previews   Src   Categories
1w      2      1          1     san-reference
1b      1      0          0
2w      7      6          6     comparative-diagram×2, alternative-move×6 (stack)
...
```

Eyeball checks: any half-move with 0 previews and >1 paragraph of original text is suspicious — the prose probably has a board claim that wasn't anchored. Any half-move with >10 previews is also suspicious — probably over-fragmented. The `Src` column must match the preview count before a game is considered done.

Run `app/scripts/sync-source-refs.ts <gameNumber>` after generating or editing annotations, then validate and report again.

---

## 13. Prompt Template (Single-Pass)

Use this once per half-move. Generate text + categorized previews in one pass. Return strict JSON. Do not modernize first and annotate second.

```
You are annotating one half-move of "Logical Chess: Move By Move" for an
interactive learning app aimed at a bright young intermediate player.

GAME CONTEXT
- Game: <gameNumber> — <white> vs <black>, <location> <year>
- Move played: <moveNumber>.<color> <SAN>  (gloss: <getHalfMoveGloss>)
- Move coordinates: <from> -> <to>
- FEN before this move: <fenBefore>
- FEN after this move:  <fenAfter>
- Previous half-move (for context): <prevSAN or "start">
- Alternative analyses provided in the source data (if any):
    A1: <san> | <fen> | <assessment> | <quote>
    A2: ...

ORIGINAL TEXT (paragraphs preserved):
P1: <paragraph 1>
P2: <paragraph 2>
...

TASK
Return a JSON array of AnnotationSegment objects covering the entire
original text. Every paragraph break in the original must be marked
with newParagraph: true on the first segment of that paragraph (after
the first paragraph).

RULES
- The played move itself does NOT need its own preview. The main board
  already renders the position after the played move with the from/to
  squares highlighted. Make a preview only when the prose makes a
  separate board claim (attack, plan, alternative, variation, weakness,
  etc.). A half-move with zero previews is valid when the prose is
  purely explanatory.
- Segment 1 is whichever segment matches the first beat of the prose.
  Use a plain "text" segment for the intro sentence; use a "preview"
  segment only when that first sentence is itself a board claim.
- Segment 1's "text" must not begin by repeating the played move label
  (`1.e4`, `1...e5`, etc.); the panel header already shows the move.
- Every PreviewItem.id MUST follow `game-<NN>-<move><color>-<category>-<index>`
  (e.g. `game-02-13b-variation-step-3`). Do NOT use stack item descriptions or
  any prose as the id. Every PreviewItem.description MUST be a full sentence
  describing what the board shows. Never emit single-character placeholders
  ("g", "a", "m", "e", "-", "0") for description fields — those are repair
  artifacts the validator now rejects.
- For each later segment, decide its type:
    "text"     — prose with no clickable concept.
    "preview"  — prose that introduces a board claim.
- One preview per teaching idea. When the source joins two board ideas
  with "while", "whereas", "but", a semicolon, or "X; Y", split the
  modernized text into separate sentences and emit one preview per
  sentence. Examples:
    "bishop reaches a6 in one move, while knight needs several hops to b5"
      -> two previews: a geometric-line for the bishop and a
      square-reference for the knight.
    "five are awkward; 2...Nc6 develops and defends at the same time"
      -> a stack of five alternative-move items, then a separate
      single-mode preview for 2...Nc6.
  The clickable span for each preview should be the single modernized
  sentence — not the joined original sentence.
- For every "preview" segment, choose ONE of these categories per item:
  san-reference | square-reference | piece-action |
  geometric-line | plan | alternative-move | variation-step |
  tactical-motif | weakness-map | counterfactual | comparative-diagram.
- Use mode "stack" only when:
  (a) ≥3 candidate moves at the same decision point — items are
      alternative-move, in book order.
  (b) ≥2 plies of a single variation — items are variation-step
      (last ply may be tactical-motif). This includes the common
      2-ply "X fails to Y" / "X runs into Y" / "X is met by Y"
      idiom: the reader needs to see the board after X before the
      refutation lands, so X is one item and Y is the next.
  (c) ≥2 distinct threats from one position — items are
      tactical-motif.
  (d) Pairwise comparison — two comparative-diagram items.
  Otherwise mode "single".
- Hard rule: a single-mode preview must not reference more than ONE
  move-numbered token in its text/original. If you find yourself
  writing "16.Re1 fails to 16...Bxf2#" inside a single preview,
  STOP — that's two boards and needs a 2-item variation-step stack.
  The validator (§11 check 13a) surfaces these as warnings.
- Every SAN token in the original prose must end up inside a preview
  segment's "original" field. Every [a-h][1-8] square reference must
  also end up inside a preview segment.
- Before returning, audit the original source for high-confidence board
  claims: "with attack", "frees/liberates pieces", "supports an advance",
  "attacks/defends/protects a pawn or square", "seizes/commands a diagonal",
  "pins <piece>", "pinned <pieces>", and "the pin wins/decides". Each such
  claim needs a non-played preview unless it is bare-noun rhetoric
  ("fear of a pin", "submit to the pin"). Trailing-sentence conclusions
  ("...and the pin wins the queen", "...attacks queen and rook", "Black
  exploits the pinned pawns") are NOT narration — promote them to
  tactical-motif previews.
- Bare-square coverage:
    - Every `[a-h][1-8]` square named in the prose that is NOT already covered
      by another preview must be wrapped in a small `square-reference`
      preview that highlights it. The preview's `text` and `original` should
      be the tight clause that names the square (one short sentence, not a
      paragraph). This applies even when the square reads like a pawn SAN
      ("White's 7 a4 move") — if you don't make it a `san-reference`,
      a `square-reference` is the fallback.
- Piece-action arrow discipline:
    - In a `piece-action` preview, NEVER include an arrow whose `from`
      square is the played move's `from` (the move-arrow itself is
      redundant — the main board shows the move). Show only the
      consequences: pieces freed, lines opened, targets newly attacked.
    - When the prose says "attacks the X-pawn three times" (or any
      "N attackers" / "N defenders" claim), draw exactly N arrows
      converging on that pawn's square, and pick the arrow sources from
      `chess.attackers(target, color)` against the post-move FEN. Do not
      guess the attacker pieces from the prose — the book often leaves
      the implicit attackers unnamed.
- Anchor coverage: a preview's `sourceRefs` must cover the **claim phrase**,
  not just the SAN/square token. If you have a `piece-action` for "Bc4
  attacks f7", the range must span "seizes a valuable diagonal" or "attacks
  f7" — not only the bare "f7". A `variation-step` stack that ends with a
  tactical-motif pin must include the closing words like "the pin wins the
  queen" in its anchor. The validator (§11 step 15) treats missing claim
  coverage as the manual review queue.
- Do not hand-author sourceRefs unless the sync script cannot find a reasonable
  range. After saving the annotation file, run
  `npx tsx scripts/sync-source-refs.ts <gameNumber>` so Original links point
  into the exact parsed book paragraphs.
- Boards:
    FEN follows the table in §7 of the Annotation Guide.
    Always include both from and to squares in highlights for any
    move you're showing.
    Never invent moves that the text does not mention.
    For "counterfactual", build a chess.js-legal FEN from the text's
    explicit description only.
- Text: clear teacher voice, ~20 words per sentence, no archaic
  vocabulary. Preserve *italics* and every chess idea in the original.
  Use ASCII punctuation only.
- Notation gloss: include "notationGloss" on every segment whose
  text or original contains SAN, unless the text already spells the
  move out in plain English.

OUTPUT
Return ONLY the JSON array. No prose, no markdown fence. Each item:

{
  "type": "text" | "preview",
  "original": "...",
  "text": "...",
  "newParagraph": true,            // optional
  "notationGloss": "Knight to f3", // optional
  "preview": {                      // only for type=preview
    "mode": "single" | "stack",
    "items": [
      {
        "id": "<gameId>-<moveNumber><color>-<category>-<idx>",
        "category": "piece-action",
        "title": "...",
        "description": "...",
        "fen": "...",
        "highlights": ["c4","f7"],
        "arrows": [{ "from": "c4", "to": "f7" }]
      }
    ]
  }
}
```

ID convention for `PreviewItem.id`: `game-<NN>-<move><color>-<category>-<index>`, e.g. `game-01-2w-alternative-move-3`. **Never** write descriptive text or concatenated stack-item descriptions as the `id` — past generations have done this and produced ids like `"White grabs the bishop.,Black opens the a-file..."` which the repair script `scripts/fix-stack-ids.ts` exists to undo. The validator does not parse the ID — it's for human grep — but consistency makes diffs readable.

---

## 14. Workflow

### Implementation preflight

The old `scripts/annotate-game-claude.ts` and deterministic Codex annotator have
been removed. They wrote model-named legacy files with `type: "clickable"` and
`board`, which fail this guide's canonical schema. Any new annotation helper
must write `game-NN.annotation.json` directly and emit the shape in section 2.

For Game `N`:

1. **Parse the chapter** (one-time, deterministic):
   ```bash
   cd app
   npx tsx scripts/parse-game<N>.ts        # writes game-NN.json (base game data)
   ```

2. **Annotate each half-move** (one generation pass per half-move):
   - Use the prompt template in section 13.
   - Write strict `AnnotationSegment[]` output into `game-NN.annotation.json`
     directly. Do not create model-named intermediate files.

3. **Repair + validate**:
   ```bash
   npx tsx scripts/fix-stack-ids.ts <N>                 # repairs malformed PreviewItem.id values
   npx tsx scripts/fix-stack-descriptions.ts <N>        # rewrites truncated PreviewItem.description fields
   npx tsx scripts/strip-played-move-previews.ts <N>    # drops retired played-move segments
   npx tsx scripts/validate-annotation.ts <N>           # exits non-zero on any error
   npx tsx scripts/report-annotation.ts <N>             # prints the coverage table
   ```

   Run the three repair scripts **before** the validator: each cleans up a
   recurring generation artifact (truncated descriptions; ids written as
   concatenated sentence descriptions; legacy `played-move` segment-1
   previews). The validator now flags every artifact, so a clean validator
   output is evidence the repair scripts already ran successfully.

4. **Review surfaced bugs interactively**:
   ```bash
   npx tsx scripts/build-review-data.ts                 # writes app/src/data/review-bugs.json
   # Then open http://localhost:3000/review in a browser.
   ```
   The `/review` page groups every validator error and high-signal warning by
   bug class, shows the offending preview as a board with arrows and
   highlights, and lets you mark each one as `apply` (use the auto-proposed
   fix), `skip` (false positive), `hold` (revisit later), or `manual`
   (describe the fix in the notes field).

   When done, click **Export decisions** in the page header. That downloads a
   JSON file. Apply it with:
   ```bash
   npx tsx scripts/apply-review-decisions.ts <path-to-decisions.json>
   ```
   The script writes auto-proposed fixes into the annotation files and prints
   a manual queue listing the bugs that still need a human-written fix.

   The acceptance bar:
   - 0 errors after the final pass through `validate-annotation.ts`.
   - The /review page shows 0 `pending` decisions for the bugs that remain.
   - `manual` queue entries have been resolved by direct edits to the
     annotation JSON, with their corresponding sourceRefs preserved.

   Two scripts help when triaging:
   - `scripts/inspect-paragraphs.ts <N> <half>` — prints the normalized source
     paragraphs for a half-move with a column ruler so you can find offsets.
   - `scripts/find-phrase.ts <N> <half> <paragraphIndex> <phrase>…` — reports
     the `start`/`end` offsets of one or more phrases inside a paragraph. Use
     these when extending a `sourceRef` rather than guessing offsets.

5. **Eyeball Game 1** as the golden file. If a prompt change regenerates Game 1 with surprising diffs, decide: is the prompt now better, or worse? Update the golden file deliberately.

### The generate → validate → review → fix loop

This is the canonical workflow for any new game (and for cleaning up an
existing game when the prompt or guide changes):

1. **Generate** — produce `game-NN.annotation.json` per §13.
2. **Repair** — run the three repair scripts (step 3 above).
3. **Validate** — run `validate-annotation.ts`. Some errors will surface.
4. **Review** — build the review data, open `/review`, mark decisions.
5. **Fix** — run `apply-review-decisions.ts`. Then hand-fix the manual queue.
6. **Re-validate** — back to step 3 until clean.

The review tool is the safety net for the rare case where the prompt's
self-validation rules slip. The validator is the strong filter; review is the
resolution UI. Don't try to make generation handle every edge case
interactively — keep generation deterministic and let the validate→review
loop catch what it catches.

### Re-running Game 1 against this guide

> **Game 1 is complete and locked.** Its annotation file is the golden reference
> (validator-clean) and is set read-only. Do not regenerate or edit it without
> explicit instruction; clear the read-only flag deliberately if you must.

1. Keep `app/src/types/game.ts`, `scripts/validate-annotation.ts`, and `scripts/report-annotation.ts` aligned with this guide.
2. Regenerate `app/src/data/games/game-01.annotation.json` directly in the canonical shape.
3. Run the validator and report.
4. Fix the annotation, prompt, or guide until validation is green and report warnings are understood.
5. Promote the result to the golden file.

### Decisions log

- **Game 2/3 split pass (2026-05-25).** Reviewer confirmed the validator's
  compound/unstack flags are mostly real and decided how to resolve them. The
  resulting rules are codified in §5 (edge cases), §8 (split-only-when-different),
  and §11 (rules 13a/13b). Run-specific choices, recorded so future games match:
  - **Fidelity:** convert every flagged multi-move line into a *full* per-ply
    stack and rewrite raw-notation summaries into teacher's-voice prose (no
    capping of deep mating lines).
  - **Categorize per line:** forced line → `variation-step` stack; "X or Y" →
    two single `alternative-move` previews; same-side plan → one `plan` preview.
  - Result: Games 1–3 validate 0/0/0; `review-bugs.json` is empty.

---

## 15. Examples (Game 1, condensed)

These are the patterns to imitate. Field omissions are for brevity; the real JSON has every field per §2.

### 1.e4 (text intro + a san-reference plan)

The played move itself does not get a preview — the main board renders it.
Only the prose claim about the planned `2.d4` becomes a preview.

```json
[
  { "type": "text", "original": "1 e4",
    "text": "White plants a pawn in the center and opens paths for the queen and bishop.",
    "notationGloss": "Pawn to e4" },
  { "type": "preview",
    "original": "His next move, if he is allowed, will be 2 d4.",
    "text": "If Black lets him, White will follow with 2.d4 to double up in the center.",
    "notationGloss": "Pawn to d4",
    "preview": { "mode": "single", "items": [
      { "category": "san-reference", "title": "2.d4 - White's plan to double the center",
        "fen": "<after 1.e4 ... 2.d4>", "highlights": ["d2","d4","e4"],
        "arrows": [{ "from": "d2", "to": "d4" }] }
    ]}}
]
```

### 2.Nf3 (alternative-move stack)

The paragraph listing `2...f6; 2...Qf6; 2...Qe7; 2...Bd6; 2...d6; 2...Nc6` becomes one preview segment:

```json
{ "type": "preview",
  "original": "...2...f6; 2...Qf6; 2...Qe7; 2...Bd6; 2...d6; and 2...Nc6.",
  "text": "Compare the main ways to defend e5. Five of them have a real cost; 2...Nc6 is the clean solution.",
  "preview": { "mode": "stack", "items": [
    { "category": "alternative-move", "title": "2...f6 (Pawn to f6)", "fen": "<after 2...f6>", ... },
    { "category": "alternative-move", "title": "2...Qf6 (Queen to f6)", ... },
    { "category": "alternative-move", "title": "2...Qe7 (Queen to e7)", ... },
    { "category": "alternative-move", "title": "2...Bd6 (Bishop to d6)", ... },
    { "category": "alternative-move", "title": "2...d6 (Pawn to d6)", ... },
    { "category": "alternative-move", "title": "2...Nc6 (Knight to c6)", ... }
  ]}}
```

### Move 12, white (variation-step stack ending in tactical-motif)

The line `12...Nxe4 13 Nxe4 Qxe4 14 Re1`:

```json
{ "type": "preview",
  "original": "12...Nxe4 13 Nxe4 Qxe4 14 Re1, and the pin wins the queen.",
  "text": "If Black takes on e4, White can recapture, invite the queen onto e4, and pin it with Re1.",
  "preview": { "mode": "stack", "items": [
    { "category": "variation-step", "title": "12...Nxe4 (Knight takes on e4)", ... },
    { "category": "variation-step", "title": "13.Nxe4 (Knight takes on e4)",  ... },
    { "category": "variation-step", "title": "14.Qxe4 (Queen takes on e4)",   ... },
    { "category": "tactical-motif", "title": "Re1 pins the queen on e4 to the king on e8",
      "highlights": ["e1","e4","e8"],
      "arrows": [{ "from": "e1", "to": "e4" }, { "from": "e4", "to": "e8" }],
      ... }
  ]}}
```

### Move 17 black aftermath (weakness-map)

```json
{ "type": "preview",
  "original": "The f3 square is empty - the king's best defender is gone",
  "text": "f3 is where the king's knight belongs. With the knight traded, that square is empty, and Black's pieces can land there.",
  "preview": { "mode": "single", "items": [
    { "category": "weakness-map", "title": "f3 has no defender",
      "fen": "<current>", "highlights": ["f3","g1","h2"],
      "arrows": [{ "from": "g4", "to": "f3" }] }
  ]}}
```

### Move 2 white (comparative-diagram pair)

```json
{ "type": "preview",
  "original": "The knight develops towards the centre, which increases the scope of his attack.",
  "text": "A centered knight covers far more ground than an edge knight - eight squares vs four.",
  "preview": { "mode": "stack", "items": [
    { "category": "comparative-diagram", "title": "A centered knight attacks 8 squares",
      "fen": "4k3/8/8/3N4/8/8/8/4K3 w - - 0 1",
      "highlights": ["b4","c3","e3","f4","f6","e7","c7","b6"] },
    { "category": "comparative-diagram", "title": "An edge knight attacks only 4 squares",
      "fen": "4k3/8/8/N7/8/8/8/4K3 w - - 0 1",
      "highlights": ["b3","c4","c6","b7"] }
  ]}}
```

---

## 16. Quality Bar (carry-over from spec)

Every annotation must protect these invariants:

- Chess positions are correct (every FEN replayed via `chess.js`).
- All book ideas discussed for a half-move are still present.
- The explanation is easier to read than the source.
- Notation is more readable, not more intimidating.
- Boards help without making the page chaotic.
- Clickable elements visibly look clickable (UI-side rule, pointer cursor).

If a generated half-move violates one of these, the fix is the prompt or the rubric, not a per-move TypeScript override.

---

## 17. What This Guide Replaces

- `docs/archive/root/llm-annotation-guide.md` — the previous canonical guide. Its taxonomy was looser, its reading-level target was wrong, and it predated the `preview`/`stack` data model.
- `docs/archive/root/codex-annotation.md`, `docs/archive/root/claude-annotation.md` — model-specific variants of the same guide; obsolete now that we ship one annotation track per game.
- Ad-hoc per-move TypeScript annotation builders — removed from the active path. Fix the prompt, guide, or annotation JSON directly instead of adding editorial TypeScript overlays.
