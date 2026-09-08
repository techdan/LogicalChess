/** Compile a compact editorial draft into the unchanged runtime annotation format. */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { authorGame, draftSourceHash, type GameDraft } from "./lib/authoring";
import type { Game } from "../src/types/game";

async function main() {
  const id = process.argv[2];
  if (!id || !/^[1-9]\d*$/.test(id)) throw new Error("Usage: npx tsx scripts/author-game.ts <game> [--check|--source-hash]");
  const padded = id.padStart(2, "0");
  const game: Game = JSON.parse(readFileSync(`src/data/games/game-${padded}.json`, "utf8"));
  if (process.argv.includes("--source-hash")) { console.log(draftSourceHash(game)); return; }
  const draftPath = path.resolve(`scripts/authoring/game-${padded}.ts`);
  const draft: GameDraft = (await import(pathToFileURL(draftPath).href)).default;
  const annotation = authorGame(game, draft);
  const outputPath = `src/data/games/game-${padded}.annotation.json`;
  const output = `${JSON.stringify(annotation, null, 2)}\n`;
  if (process.argv.includes("--check")) {
    if (readFileSync(outputPath, "utf8") !== output) throw new Error(`Game ${id}: compiled annotation is stale; rerun author-game.ts ${id}`);
  } else {
    // Avoid touching a locked reference when the compiled content already matches.
    let current: string | undefined;
    try { current = readFileSync(outputPath, "utf8"); } catch { /* New game. */ }
    if (current !== output) writeFileSync(outputPath, output);
  }
  console.log(`Game ${id}: source coverage, replay, and annotation checks passed${process.argv.includes("--check") ? "; output is current" : "; compiled"}.`);
}
main().catch((error) => { console.error(String(error)); process.exitCode = 1; });
