/** Validate authored source coverage, reproducible boards, and rendering payloads. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Chess, type Square } from "chess.js";
import type { Game, GameAnnotations } from "../src/types/game";
import { annotationRecords, replayGame, resolvePosition, validateSourceFirst } from "./lib/annotation-engine";

export type IssueLevel = "error" | "warn";
export interface Issue {
  level: IssueLevel;
  half: string;
  segment?: number;
  item?: number;
  message: string;
}

const categories = new Set([
  "san-reference", "square-reference", "piece-action", "geometric-line", "plan",
  "alternative-move", "variation-step", "tactical-motif", "weakness-map",
  "counterfactual", "comparative-diagram",
]);
// Plans may show future intentions; move previews show the move just replayed.
// Positional attack arrows must describe the pieces on the displayed board.
const attackCategories = new Set(["piece-action", "geometric-line", "tactical-motif"]);
const isSquare = (value: string) => /^[a-h][1-8]$/.test(value);

export function validateAnnotation(game: Game, annotation: GameAnnotations): Issue[] {
  const issues: Issue[] = [];
  const error = (half: string, message: string, segment?: number, item?: number) =>
    issues.push({ level: "error", half, message, segment, item });
  let gamePositions: string[] = [];
  try { gamePositions = replayGame(game); } catch { /* Source validation reports the replay failure. */ }
  if (annotation.gameId !== game.id) error("game", "Annotation gameId does not match source game");
  const moves = new Set<number>();
  for (const move of annotation.moves) {
    if (moves.has(move.moveNumber)) error("game", `Duplicate annotation move ${move.moveNumber}`);
    moves.add(move.moveNumber);
    const source = game.moves.find((candidate) => candidate.moveNumber === move.moveNumber);
    if (!source) error("game", `Unknown annotation move ${move.moveNumber}`);
    for (const color of ["white", "black"] as const) {
      if (move[color] && !source?.[color]) error(`${move.moveNumber}${color[0]}`, "Annotation has no corresponding source half-move");
    }
  }
  if (annotation.opening && !game.opening) error("opening", "Annotation has no source opening");
  let validShape = true;
  for (const record of annotationRecords(game, annotation)) {
    if (!record.annotation) continue;
    if (!Array.isArray(record.annotation.segments)) {
      error(record.key, "Expected segments array"); validShape = false; continue;
    }
    record.annotation.segments.forEach((segment, index) => {
      if (!["text", "preview"].includes(segment.type) || typeof segment.original !== "string" || typeof segment.text !== "string") {
        error(record.key, "Invalid segment type or prose", index); validShape = false; return;
      }
      if (segment.type !== "preview") return;
      const payload = segment.preview;
      if (!payload || !Array.isArray(payload.items)) {
        error(record.key, "Expected preview items array", index); validShape = false; return;
      }
      if ((payload.mode !== "single" && payload.mode !== "stack") ||
          (payload.mode === "single" ? payload.items.length !== 1 : payload.items.length < 2)) {
        error(record.key, "Use single for one board, stack for two or more boards", index);
      }
      payload.items.forEach((item, itemIndex) => {
        const fail = (message: string) => error(record.key, message, index, itemIndex);
        if (!item || typeof item !== "object") { fail("Invalid preview item"); validShape = false; return; }
        if (!item.id?.trim()) fail("Preview needs a stable nonempty id");
        if (!categories.has(item.category)) fail(`Unknown preview category ${item.category}`);
        if (!item.title?.trim() || !item.description?.trim()) fail("Preview needs a title and explanatory caption");
        if (!Array.isArray(item.highlights) || item.highlights.some((square) => !isSquare(square))) fail("Invalid highlight squares");
        if (item.arrows !== undefined && !Array.isArray(item.arrows)) { fail("Invalid arrows array"); return; }
        let chess: Chess;
        try { chess = new Chess(item.fen); } catch { fail("Invalid preview FEN"); return; }
        if (["alternative-move", "variation-step"].includes(item.category)) {
          const recipe = item.position;
          if (recipe?.kind !== "line" || !recipe.moves.length) fail("Move preview needs a nonempty line recipe");
          else if (gamePositions.length) {
            try {
              const before = resolvePosition({ ...recipe, moves: recipe.moves.slice(0, -1) }, gamePositions);
              const move = new Chess(before).move(recipe.moves[recipe.moves.length - 1]);
              const marked = item.highlights?.includes(move.from) && item.highlights?.includes(move.to);
              const arrowed = item.arrows?.some((arrow) => arrow.from === move.from && arrow.to === move.to);
              if (!marked && !arrowed) fail("Move preview must mark the replayed move's actual origin and destination");
              if (item.arrows?.some((arrow) => {
                if (arrow.from === move.from && arrow.to === move.to) return false;
                if (!isSquare(arrow.from) || !isSquare(arrow.to)) return true;
                const piece = chess.get(arrow.from as Square);
                return !piece || !chess.attackers(arrow.to as Square, piece.color).includes(arrow.from as Square);
              })) fail("Move preview arrow disagrees with both its replayed move and the displayed attack geometry");
            } catch (error) { fail(`Cannot establish the preview's last move: ${String(error)}`); }
          }
        }
        for (const arrow of item.arrows ?? []) {
          if (!isSquare(arrow.from) || !isSquare(arrow.to) || arrow.from === arrow.to) { fail("Invalid arrow squares"); continue; }
          if (!attackCategories.has(item.category)) continue;
          const piece = chess.get(arrow.from as Square);
          if (!piece || !chess.attackers(arrow.to as Square, piece.color).includes(arrow.from as Square)) {
            fail(`Arrow ${arrow.from}->${arrow.to} is not an attack or defense on this board`);
          }
        }
      });
    });
  }
  if (validShape) for (const message of validateSourceFirst(game, annotation)) error("source/replay", message);
  return issues;
}

function main() {
  const target = process.argv[2];
  if (!target) throw new Error("Usage: npx tsx scripts/validate-annotation.ts <gameNumber|annotationPath>");
  const annotationPath = /^\d+$/.test(target)
    ? path.join(path.dirname(fileURLToPath(import.meta.url)), `../src/data/games/game-${target.padStart(2, "0")}.annotation.json`)
    : path.resolve(target);
  const game: Game = JSON.parse(readFileSync(annotationPath.replace(/\.annotation\.json$/, ".json"), "utf8"));
  const annotation: GameAnnotations = JSON.parse(readFileSync(annotationPath, "utf8"));
  const issues = validateAnnotation(game, annotation);
  for (const issue of issues) console.error(`${issue.half} ${issue.segment ?? ""} ${issue.item ?? ""}: ${issue.message}`);
  console.log(`Game ${game.id}: ${issues.filter((issue) => issue.level === "error").length} errors, ${issues.filter((issue) => issue.level === "warn").length} warnings`);
  if (issues.some((issue) => issue.level === "error")) process.exitCode = 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
