/** Recompute preview FENs from explicit recipes, then validate before writing. */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { annotationRecords, replayGame, resolvePosition } from "./lib/annotation-engine";
import { validateAnnotation } from "./validate-annotation";
import type { Game, GameAnnotations } from "../src/types/game";

const target = process.argv[2];
if (!target || (target !== "all" && !/^[1-9]\d*$/.test(target))) throw new Error("Usage: npx tsx scripts/compile-annotation.ts <gameNumber|all> [--check]");
const ids = target === "all" ? readdirSync("src/data/games").flatMap((file) => {
  const match = file.match(/^game-(\d+)\.annotation\.json$/);
  return match ? [Number(match[1])] : [];
}).sort((a, b) => a - b) : [Number(target)];
const check = process.argv.includes("--check");
const outputs = ids.map((id) => {
  const prefix = `src/data/games/game-${String(id).padStart(2, "0")}`;
  const game: Game = JSON.parse(readFileSync(`${prefix}.json`, "utf8"));
  const annotation: GameAnnotations = JSON.parse(readFileSync(`${prefix}.annotation.json`, "utf8"));
  if (!check) {
    const positions = replayGame(game);
    for (const record of annotationRecords(game, annotation)) for (const segment of record.annotation?.segments ?? []) {
      if (segment.type !== "preview") continue;
      for (const item of segment.preview.items) if (item.position) item.fen = resolvePosition(item.position, positions);
    }
  }
  const errors = validateAnnotation(game, annotation).filter((issue) => issue.level === "error").map((issue) => `${issue.half}: ${issue.message}`);
  console.log(`Game ${id}: ${errors.length} source/replay/schema errors`);
  for (const error of errors) console.error(error);
  return { path: `${prefix}.annotation.json`, annotation, errors };
});
if (outputs.some((output) => output.errors.length)) process.exitCode = 1;
else if (!check) for (const output of outputs) writeFileSync(output.path, `${JSON.stringify(output.annotation, null, 2)}\n`);
