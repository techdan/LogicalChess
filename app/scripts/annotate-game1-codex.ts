import * as fs from "fs";
import * as path from "path";
import { Game } from "../src/types/game";
import { annotateGameCodex } from "./lib/codexAnnotator";

const GAME_PATH = path.join(__dirname, "../src/data/games/game-01.json");

function main(): void {
  const game = JSON.parse(fs.readFileSync(GAME_PATH, "utf8")) as Game;
  const { game: annotated, stats } = annotateGameCodex(game, {
    mode: "fill-missing",
  });

  fs.writeFileSync(GAME_PATH, JSON.stringify(annotated, null, 2));

  console.log("Annotated game 1 (Codex):");
  console.log(`Half-moves: ${stats.halfMoves}`);
  console.log(`Half-moves updated: ${stats.annotatedHalfMoves}`);
  console.log(`Clickable segments: ${stats.clickableSegments}`);
  console.log(`Segments missing codex text: ${stats.missingCodexSegments}`);
  console.log(`Updated: ${GAME_PATH}`);
}

main();

