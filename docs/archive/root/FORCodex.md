# FORCodex.md

## A Friendly Tour of LogicalChess

Imagine a chess coach with a replay system. The book is the raw game tape. The parsers are the editors who slice the tape into teachable moments. The app is the coach who pauses on the right frame and says, "look here."

LogicalChess turns a classic book into an interactive lesson by precomputing everything that is expensive or error-prone. The app never calls an LLM at runtime. It just reads JSON and renders.

## The Two Worlds: Build Time vs Runtime

Think of the system as a kitchen:

- Build time is the prep station. We clean the ingredients, measure, and pre-cook. This is where parsing, FEN generation, and LLM annotation happen.
- Runtime is the dining room. Everything is plated. The app simply serves it quickly and consistently.

This separation keeps the UI fast and makes chess correctness non-negotiable.

## The Data Flow (Plain-English Version)

1) The book text lives in messy HTML (with inline images for piece symbols).
2) A parser cleans the HTML, fixes weird encoding issues, and pairs each paragraph with the correct move.
3) That output is saved in `game-XX.json` with:
   - Original text
   - Move data (SAN, from/to, FEN)
   - Summary and key principles
4) An annotator (Codex or Claude) reads the original text and produces:
   - Simplified text
   - Clickable segments
   - Board visualizations with highlights and arrows
5) Those annotations are written to separate files:
   - `game-XX.codex.json`
   - `game-XX.claude.json`
6) The app loads the base game file plus the annotation file chosen by the user.

In short: base file = original truth, annotation files = teaching overlays.

## Key Architecture Choices (And Why They Matter)

### 1) Separate annotation files
We store Codex and Claude annotations in separate JSON files. This lets them diverge freely. You can improve one annotator without touching the other, and users can compare styles side-by-side.

### 2) Deterministic chess state
Every board shown to the user comes from `chess.js` and verified FENs. We do not trust LLMs to make up positions. If the board is wrong, the lesson is wrong.

### 3) Precompute everything
LLM calls, parsing, and FEN generation happen ahead of time. The runtime app is purely a renderer. This makes the app fast and stable, and it works offline.

### 4) Hash-based reuse
Each explanation stores a hash of its original paragraphs. If the text has not changed, we can safely reuse existing annotations. This prevents accidental loss of work when parsers are re-run.

## The Codebase Structure (In One Breath)

- `book/epub_extracted/OEBPS/` is the source text.
- `app/scripts/` is the build-time pipeline (parsing and annotation tools).
- `app/src/data/games/` is the output data (base game plus annotations).
- `app/src/components/` is the UI.
- `app/src/context/` manages game state.
- `app/src/types/` defines the data contract between steps.

If you remember only one rule: the JSON files are the contract. Everything else serves them.

## Bugs We Hit (And How We Fixed Them)

- Mojibake in the HTML: The epub had mixed encodings. We added a cleanup step in the parser to normalize text and convert piece images to letters.
- Move extraction inconsistencies: The HTML formatting is too unreliable to trust. We switched to a known, verified move list per game and match paragraphs to move numbers.
- Wrong boards from LLM output: Early versions trusted LLM FEN output. We replaced it with `chess.js` generated FENs so every board is correct.
- Over-linking: Linking every noun makes the text unreadable. We added link-density rules and now only link when there is a concrete board teaching moment.

## Pitfalls and How to Avoid Them

- Do not let LLMs invent positions. Always compute FENs from the move list.
- Do not merge annotation formats. Use separate files for each annotator.
- Do not break move sequences into a single link. Users need step-by-step walkability.
- Do not flatten paragraphs blindly. `newParagraph` is your friend for readability.

## How Good Engineers Think in This Project

- Protect the invariants: FEN correctness and move order are sacred.
- Keep data contracts tight: if JSON changes, update types and scripts together.
- Make errors visible early: parsing and annotation tools should fail fast when data is missing or inconsistent.
- Prefer explicitness over cleverness: readability beats magic.

## Best Practices That Make This Work

- Use `chess.js` to verify every move.
- Keep modernized text at a consistent reading level.
- Use one board per segment. If there are multiple positions, split the segment.
- Keep clickable text meaningful. Links should teach, not distract.

## How to Extend the System

Add a new game:
1) Create or update a parser.
2) Emit `game-XX.json`.
3) Generate `game-XX.codex.json` and/or `game-XX.claude.json`.
4) Register the files in `page.tsx`.

Add a new annotator:
1) Reuse the annotation segment format.
2) Write a new `game-XX.<annotator>.json`.
3) Add a toggle in the UI.

## Final Mental Model

This project is a film editor for chess. We cut raw text into scenes, stitch the right boards to the right sentences, and let the reader scrub through the story one click at a time. The discipline is to keep the boards honest and the text simple. Everything else is garnish.
