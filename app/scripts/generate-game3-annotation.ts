import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import type {
  AnnotationSegment,
  Game,
  GameAnnotations,
  HalfMove,
  HalfMoveAnnotation,
  MoveAnnotation,
  PreviewAnnotationSegment,
} from "../src/types/game";
import { getHalfMoveGloss } from "../src/lib/chessNotation";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GAME_ID = 3;
const GAME_PATH = path.join(__dirname, "../src/data/games/game-03.json");
const OUTPUT_PATH = path.join(__dirname, "../src/data/games/game-03.annotation.json");

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

function writeJson(filePath: string, value: unknown) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

function formatMoveNotation(moveNumber: number, side: "w" | "b", san: string): string {
  return side === "w" ? `${moveNumber}.${san}` : `${moveNumber}...${san}`;
}

function modernizeParagraph(paragraph: string): string {
  return paragraph
    .replace(/\bcentre\b/g, "center")
    .replace(/\bCentre\b/g, "Center")
    .replace(/\bdefence\b/g, "defense")
    .replace(/\bDefence\b/g, "Defense")
    .replace(/\bdefences\b/g, "defenses")
    .replace(/\bfavourable\b/g, "favorable")
    .replace(/\bfavoured\b/g, "favored")
    .replace(/\bjudgement\b/g, "judgment")
    .replace(/\bmanoeuvre\b/g, "maneuver")
    .replace(/\bmanoeuvres\b/g, "maneuvers")
    .replace(/\b0-0-0\b/g, "O-O-O")
    .replace(/\b0-0\b/g, "O-O");
}

function playedMoveSegment(
  gameId: number,
  moveNumber: number,
  side: "w" | "b",
  move: HalfMove
): PreviewAnnotationSegment {
  const notation = formatMoveNotation(moveNumber, side, move.san);
  const gloss = getHalfMoveGloss(move);
  const highlights = [move.from, move.to].filter(Boolean);

  return {
    type: "preview",
    original: notation,
    text: `${notation}.`,
    notationGloss: gloss,
    preview: {
      mode: "single",
      items: [
        {
          id: `game-${String(gameId).padStart(2, "0")}-${moveNumber}${side}-played-move-1`,
          category: "played-move",
          title: `${notation} (${gloss})`,
          description: `The board after ${notation}.`,
          fen: move.fenAfter,
          highlights,
          arrows: move.from && move.to ? [{ from: move.from, to: move.to }] : undefined,
        },
      ],
    },
  };
}

function textSegmentsForSource(move: HalfMove): AnnotationSegment[] {
  const paragraphs = move.explanation.source?.paragraphs ?? [];

  return paragraphs.map((paragraph) => ({
    type: "text",
    original: paragraph,
    text: modernizeParagraph(paragraph),
    newParagraph: true,
  }));
}

function annotationForHalfMove(
  gameId: number,
  moveNumber: number,
  side: "w" | "b",
  move: HalfMove
): HalfMoveAnnotation {
  return {
    segments: [
      playedMoveSegment(gameId, moveNumber, side, move),
      ...textSegmentsForSource(move),
    ],
  };
}

function buildAnnotations(game: Game): GameAnnotations {
  const moves: MoveAnnotation[] = game.moves.map((move) => ({
    moveNumber: move.moveNumber,
    white: move.white
      ? annotationForHalfMove(game.id, move.moveNumber, "w", move.white)
      : undefined,
    black: move.black
      ? annotationForHalfMove(game.id, move.moveNumber, "b", move.black)
      : undefined,
  }));

  return {
    gameId: game.id,
    moves,
  };
}

function main() {
  const game = readJson<Game>(GAME_PATH);
  if (game.id !== GAME_ID) {
    throw new Error(`Expected game id ${GAME_ID}, found ${game.id}`);
  }

  const annotations = buildAnnotations(game);
  writeJson(OUTPUT_PATH, annotations);
  console.log(`Game ${GAME_ID} baseline annotation written: ${OUTPUT_PATH}`);
}

main();
