/**
 * Deterministic variation-step stack builder.
 *
 * Per the hard constraint "board positions must come from deterministic chess.js
 * replay," this helper takes a game ply plus an ordered list of SAN plies and
 * prints, for each ply, the chess.js-derived `{ fen, from, to, title }`. The
 * annotator pastes these into a `mode: "stack"` preview and supplies the
 * modernized `description` prose; the board data is never hand-typed.
 *
 * Usage:
 *   npx tsx scripts/build-variation-stack.ts <game> <ply> <idPrefix> "<SAN SAN ...>"
 *
 * Example:
 *   npx tsx scripts/build-variation-stack.ts 2 8 game-02-example "d4 exd4 cxd4"
 *
 * Every item carries its replay recipe. Captions are intentionally empty:
 * an editor must explain the point before the validator accepts the output.
 */

import { Chess } from "chess.js";
import { readFileSync } from "node:fs";
import { replayGame, resolvePosition } from "./lib/annotation-engine";
import type { Game } from "../src/types/game";

const PIECE_NAMES: Record<string, string> = {
  p: "Pawn",
  n: "Knight",
  b: "Bishop",
  r: "Rook",
  q: "Queen",
  k: "King",
};

interface Move {
  from: string;
  to: string;
  piece: string;
  captured?: string;
  promotion?: string;
  san: string;
  flags: string;
}

function gloss(move: Move, isCheck: boolean, isMate: boolean): string {
  if (move.flags.includes("k")) {
    return isMate ? "Castle kingside, checkmate" : isCheck ? "Castle kingside, check" : "Castle kingside";
  }
  if (move.flags.includes("q")) {
    return isMate ? "Castle queenside, checkmate" : isCheck ? "Castle queenside, check" : "Castle queenside";
  }
  let g = move.captured
    ? `${PIECE_NAMES[move.piece]} takes on ${move.to}`
    : `${PIECE_NAMES[move.piece]} to ${move.to}`;
  if (move.promotion) g += `, promotes to ${PIECE_NAMES[move.promotion]}`;
  if (isMate) g += ", checkmate";
  else if (isCheck) g += ", check";
  return g;
}

function main(): void {
  const [gameId, plyArg, idPrefix, sanList] = process.argv.slice(2);
  if (!gameId || !plyArg || !idPrefix || !sanList || !/^\d+$/.test(gameId)) {
    console.error('Usage: npx tsx scripts/build-variation-stack.ts <game> <ply> <idPrefix> "<SAN SAN ...>"');
    process.exit(2);
  }

  const sans = sanList.trim().split(/\s+/);
  const game: Game = JSON.parse(readFileSync(`src/data/games/game-${gameId.padStart(2, "0")}.json`, "utf8"));
  const ply = Number(plyArg);
  const chess = new Chess(resolvePosition({ kind: "game", ply }, replayGame(game)));
  const items: unknown[] = [];

  sans.forEach((san, i) => {
    const turn = chess.turn(); // side about to move
    const fullmove = Number(chess.fen().split(" ")[5]);
    const prefix = turn === "w" ? `${fullmove}.` : `${fullmove}...`;

    let move: Move;
    try {
      move = chess.move(san) as unknown as Move;
    } catch {
      console.error(`\nILLEGAL: "${san}" is not legal in ${chess.fen()}`);
      process.exit(1);
    }
    if (!move) {
      console.error(`\nILLEGAL: "${san}" returned null in ${chess.fen()}`);
      process.exit(1);
    }

    const isMate = chess.isCheckmate();
    const isCheck = chess.inCheck();
    const category = "variation-step";

    items.push({
      id: `${idPrefix}-${category}-${i + 1}`,
      category,
      title: `${prefix}${move.san} (${gloss(move, isCheck, isMate)})`,
      description: "",
      position: { kind: "line", ply, moves: sans.slice(0, i + 1) },
      fen: chess.fen(),
      highlights: [move.from, move.to],
      arrows: [{ from: move.from, to: move.to }],
    });
  });

  console.log(JSON.stringify(items, null, 2));
}

main();
