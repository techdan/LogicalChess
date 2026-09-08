import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Chess } from "chess.js";
import { parseBookGame, sourcePacket } from "./lib/book-parser";

const html = readFileSync(resolve(__dirname, "../../book/epub_extracted/OEBPS/text00008.html"), "utf8");
test("Game 4 retains source paragraphs, italic passages, alternatives, diagrams and exact mainline", () => {
  const game = parseBookGame(html, "The Kingside Attack");
  assert.equal(game.metadata.white, "Blackburne");
  assert.equal(game.metadata.black, "Blanchard");
  assert.equal(game.metadata.year, 1891);
  const halves = game.moves.flatMap(m => [m.white, m.black]).filter(m => m !== null);
  assert.equal(halves.length, 35);
  assert.equal(halves.at(-1)!.san, "Qxf7#");
  assert.equal(game.diagrams.length, 7);
  assert.equal(halves[0].explanation.source!.paragraphs.length, 6);
  assert.match(halves[0].explanation.source!.paragraphs[1], /^\*Stories began/);
  assert.match(halves[4].explanation.original, /3 fxe5/);
  assert.match(halves.at(-1)!.explanation.original, /blindfolded/);
  const chess = new Chess();
  for (const half of halves) { chess.move(half.san); assert.equal(half.fenAfter, chess.fen()); }
  for (const diagram of game.diagrams) {
    assert.equal(diagram.fen, halves[diagram.afterMoveIndex].fenAfter);
    assert.match(diagram.originalImagePath!, /^Image\d+\.jpg$/);
  }
  assert.match(sourcePacket(game), /18w Qxf7#\n\[0\]/);
});

test("parser rejects unrecognized headings, invalid moves, ordering gaps and absent results", () => {
  assert.throws(() => parseBookGame(html.replace("1   e4", "1   nonsense"), "test"), /Unrecognized move heading/);
  assert.throws(() => parseBookGame(html.replace("1   e4", "1   e5"), "test"), /Invalid move/);
  assert.throws(() => parseBookGame(html.replace("1   ...     e5", "2   ...     e5"), "test"), /Out-of-order/);
  assert.throws(() => parseBookGame(html.replace("(1-0)", ""), "test"), /Missing mainline or result/);
});
