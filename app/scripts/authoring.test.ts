import assert from "node:assert/strict";
import { test } from "node:test";
import type { Game } from "../src/types/game";
import { authorGame, draftSourceHash, type GameDraft, type PassageSpec } from "./lib/authoring";

function fixture() {
  const game: Game = { id: 99, metadata: { gameNumber: 99, white: "A", black: "B", location: "Test", year: 1900, opening: "Test", result: "1-0", section: "Test" },
    opening: { original: "First. Second. Repeat. Repeat. The line.", summary: "", keyPrinciples: [],
      source: { hash: "", paragraphs: ["First. Second.", "Repeat. Repeat.", "The line."] } }, moves: [], diagrams: [] };
  const draft: GameDraft = { sourceHash: draftSourceHash(game), halves: { opening: [
    [{ until: "First.", text: "The first idea." }, { text: " The second idea." }],
    "A repeated idea.",
    { text: "Advance both central pawns.", show: { line: "e4 e5", captions: ["White occupies the center.", "Black matches White's central space."] } },
  ] } };
  return { game, draft };
}

test("compact prose and lines compile to exact source spans and legal move cards", () => {
  const { game, draft } = fixture();
  const result = authorGame(game, draft);
  const segments = result.opening!.segments;
  assert.equal(segments[1].original, " Second.");
  assert.deepEqual(segments[1].sourceRefs, [{ paragraphIndex: 0, start: 6, end: 14 }]);
  assert.equal(segments[1].newParagraph, undefined);
  assert.equal(segments[2].newParagraph, true);
  const line = segments[3];
  assert.equal(line.type, "preview");
  if (line.type !== "preview") return;
  assert.equal(line.preview.mode, "stack");
  assert.match(line.preview.items[0].title, /1\.e4 \(Pawn to e4\)/);
  assert.deepEqual(line.preview.items[1].position, { kind: "line", ply: 0, moves: ["e4", "e5"] });
  assert.notEqual(line.preview.items[0].id, line.preview.items[1].id);
});

test("compact draft cannot silently adopt changed source or omit a paragraph", () => {
  const { game, draft } = fixture();
  game.opening!.source!.paragraphs[0] += " Changed.";
  assert.throws(() => authorGame(game, draft), /Draft source changed/);
  draft.sourceHash = draftSourceHash(game);
  draft.halves.opening.pop();
  assert.throws(() => authorGame(game, draft), /expected 3 paragraph entries/);
});

test("ambiguous boundaries require explicit offsets and incomplete slices fail", () => {
  const { game, draft } = fixture();
  draft.halves.opening[1] = [{ until: "Repeat.", text: "One." }, { text: " Two." }];
  assert.throws(() => authorGame(game, draft), /boundary quote missing or ambiguous/);
  (draft.halves.opening[1] as PassageSpec[])[0].until = 7;
  assert.doesNotThrow(() => authorGame(game, draft));
  draft.halves.opening[1] = [{ until: 7, text: "Only one." }];
  assert.throws(() => authorGame(game, draft), /not fully covered/);
});

test("line cards require actual source moves and a caption for every step", () => {
  const { game, draft } = fixture();
  draft.halves.opening[2] = { text: "A line.", show: { line: "e4 e5", captions: ["One caption."] } };
  assert.throws(() => authorGame(game, draft), /every line move needs one caption/);
  draft.halves.opening[2] = { text: "A line.", show: { line: "Qh5", captions: ["Cannot jump the pawn."] } };
  assert.throws(() => authorGame(game, draft), /Invalid move/);
});
