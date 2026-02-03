import * as fs from "fs";
import * as path from "path";
import { Game } from "../src/types/game";
import { annotateGameCodex, AnnotateMode } from "./lib/codexAnnotator";

const GAME_PATHS: Record<string, string> = {
  "1": path.join(__dirname, "../src/data/games/game-01.json"),
  "2": path.join(__dirname, "../src/data/games/game-02.json"),
};

function parseMode(args: string[]): AnnotateMode {
  const modeFlagIndex = args.findIndex((a) => a === "--mode");
  if (modeFlagIndex >= 0 && args[modeFlagIndex + 1]) {
    const value = args[modeFlagIndex + 1];
    if (value === "overwrite" || value === "fill-missing") {
      return value;
    }
  }

  if (args.includes("--overwrite")) {
    return "overwrite";
  }

  return "fill-missing";
}

function resolveGamePath(target: string | undefined): string {
  if (!target) {
    throw new Error("Usage: npx tsx scripts/annotate-game-codex.ts <gameNumber|path> [--mode overwrite]");
  }

  if (GAME_PATHS[target]) {
    return GAME_PATHS[target];
  }

  const maybePath = path.isAbsolute(target)
    ? target
    : path.join(process.cwd(), target);

  if (fs.existsSync(maybePath)) {
    return maybePath;
  }

  throw new Error(`Unknown game target: ${target}`);
}

function main(): void {
  const args = process.argv.slice(2);
  const target = args[0];
  const mode = parseMode(args);
  const gamePath = resolveGamePath(target);

  const game = JSON.parse(fs.readFileSync(gamePath, "utf8")) as Game;
  const { game: annotated, stats } = annotateGameCodex(game, { mode });

  fs.writeFileSync(gamePath, JSON.stringify(annotated, null, 2));

  console.log("Annotated game (Codex):");
  console.log(`Game path: ${gamePath}`);
  console.log(`Mode: ${mode}`);
  console.log(`Half-moves: ${stats.halfMoves}`);
  console.log(`Half-moves updated: ${stats.annotatedHalfMoves}`);
  console.log(`Clickable segments: ${stats.clickableSegments}`);
  console.log(`Segments missing codex text: ${stats.missingCodexSegments}`);
}

main();

