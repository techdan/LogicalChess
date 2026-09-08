import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { Chess } from "chess.js";
import type { Game, GameAnnotations, PreviewItem } from "../src/types/game";
import { annotationRecords, replayGame, resolvePosition, sourceHash, validateSourceFirst } from "./lib/annotation-engine";
import { validateAnnotation } from "./validate-annotation";

function load(id = "01") {
  return {
    game: JSON.parse(readFileSync(`src/data/games/game-${id}.json`, "utf8")) as Game,
    annotation: JSON.parse(readFileSync(`src/data/games/game-${id}.annotation.json`, "utf8")) as GameAnnotations,
  };
}
function previews(annotation: GameAnnotations): PreviewItem[] {
  return [annotation.opening, ...annotation.moves.flatMap((move) => [move.white, move.black])]
    .flatMap((half) => half?.segments.flatMap((segment) => segment.type === "preview" ? segment.preview.items : []) ?? []);
}

test("all published games preserve their source and reproduce every board", () => {
  let paragraphs = 0;
  for (const file of readdirSync("src/data/games").filter((file) => file.endsWith(".annotation.json"))) {
    const id = file.match(/^game-(\d+)\.annotation\.json$/)![1];
    const { game, annotation } = load(id);
    assert.deepEqual(validateAnnotation(game, annotation), []);
    if (Number(id) <= 3) paragraphs += annotationRecords(game, annotation).reduce((sum, record) => sum + (record.explanation?.source?.paragraphs.length ?? 0), 0);
  }
  assert.equal(paragraphs, 225);
});

test("changed source fails even if existing offsets remain in bounds", () => {
  const { game, annotation } = load();
  game.opening!.source!.paragraphs[0] = game.opening!.source!.paragraphs[0].replace(/./, "X");
  assert.ok(validateSourceFirst(game, annotation).some((message) => message.includes("source changed")));
});

test("absent parsed source cannot masquerade as an empty explanation", () => {
  const { game, annotation } = load();
  delete game.opening!.source;
  assert.ok(validateSourceFirst(game, annotation).some((message) => message.includes("missing parsed source")));
});

test("omitted, overlapping, and reordered source content fails", () => {
  for (const mutation of ["omit", "overlap", "reorder"]) {
    const { game, annotation } = load();
    const half = annotation.moves.find((move) => move.moveNumber === 6)!.black!;
    if (mutation === "omit") half.segments.splice(0, 1);
    if (mutation === "overlap") half.segments.splice(1, 0, structuredClone(half.segments[0]));
    if (mutation === "reorder") [half.segments[0], half.segments[1]] = [half.segments[1], half.segments[0]];
    assert.ok(validateSourceFirst(game, annotation).some((message) => /gap|overlap|out-of-order|not fully covered/.test(message)), mutation);
  }
});

test("altered original, missing modern prose, and paragraph drift fail", () => {
  const { game, annotation } = load();
  const segment = annotation.opening!.segments[0];
  segment.original = "A different source sentence.";
  segment.text = "";
  segment.newParagraph = true;
  const errors = validateSourceFirst(game, annotation);
  for (const phrase of ["exact selected source", "no modern explanation", "paragraph break"]) assert.ok(errors.some((message) => message.includes(phrase)));
});

test("missing recipes, duplicate ids, and hand-edited FENs fail", () => {
  const { game, annotation } = load();
  const items = previews(annotation);
  items[0].fen = new Chess().fen();
  items[1].id = items[0].id;
  delete items[2].position;
  const errors = validateSourceFirst(game, annotation);
  for (const phrase of ["FEN does not match", "duplicate preview id", "lacks a position recipe"]) assert.ok(errors.some((message) => message.includes(phrase)), phrase);
});

test("illegal moves and invalid anchors fail instead of fabricating a position", () => {
  const positions = [new Chess().fen()];
  assert.throws(() => resolvePosition({ kind: "line", ply: 0, moves: ["Qh5"] }, positions));
  assert.throws(() => resolvePosition({ kind: "game", ply: -1 }, positions));
  assert.throws(() => resolvePosition({ kind: "line", ply: 0, moves: [], hypothetical: { turn: "w", moveNumber: 1, reason: "", afterMoves: 2 } }, positions));
  const { game } = load();
  game.moves[0].white!.fenAfter = new Chess().fen();
  assert.throws(() => replayGame(game), /disagrees with replay/);
});

test("a stated threat after a branch needs no invented waiting move", () => {
  const { game } = load("03");
  const prefix = ["Nxf7", "Rxf7", "Qxg6+", "Rg7", "Qxh6", "Nxd4"];
  const fen = resolvePosition({ kind: "line", ply: 28,
    moves: [...prefix, "Ne2+", "Kh1", "Bxg2#"],
    hypothetical: { turn: "b", moveNumber: 18, reason: "The book describes Black's threat after Nxd4.", afterMoves: prefix.length },
  }, replayGame(game));
  assert.equal(new Chess(fen).isCheckmate(), true);
});

test("attack arrows use actual geometry, including friendly defense", () => {
  const { game, annotation } = load("02");
  const segment = annotation.moves.find((move) => move.moveNumber === 12)!.black!.segments[0];
  assert.equal(segment.type, "preview");
  if (segment.type !== "preview") return;
  const item = segment.preview.items[0];
  assert.ok(item.arrows!.some((arrow) => arrow.from === "e2" && arrow.to === "g4"));
  item.arrows!.push({ from: "d3", to: "g4" });
  assert.ok(validateAnnotation(game, annotation).some((issue) => issue.message.includes("d3->g4")));
});

test("a legal FEN cannot disguise an unrelated move arrow", () => {
  const { game, annotation } = load();
  const item = previews(annotation).find((item) => item.category === "alternative-move")!;
  item.highlights = [];
  item.arrows = [{ from: "a1", to: "h8" }];
  const errors = validateAnnotation(game, annotation);
  assert.ok(errors.some((issue) => issue.message.includes("actual origin and destination")));
  assert.ok(errors.some((issue) => issue.message.includes("arrow disagrees")));
});

test("minimal diagrams require an explicit reason and valid unique pieces", () => {
  assert.throws(() => resolvePosition({ kind: "diagram", pieces: [], reason: "" }, []));
  assert.throws(() => resolvePosition({ kind: "diagram", pieces: [
    { square: "e1", color: "w", type: "k" }, { square: "e1", color: "b", type: "k" },
  ], reason: "Compare knight reach" }, []));
  assert.equal(sourceHash(["a", "b"]), sourceHash(["a", "b"]));
  assert.notEqual(sourceHash(["a", "b"]), sourceHash(["ab"]));
});
