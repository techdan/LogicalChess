/**
 * Print normalized source paragraphs for a half-move, with character offsets.
 * Usage: npx tsx scripts/inspect-paragraphs.ts <game> <half>   e.g. 2 9w
 */
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import type { Game } from "../src/types/game";
import { normalizeBookText } from "../src/lib/text";
import { sourceHash } from "./lib/annotation-engine";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const [gameArg, halfArg] = process.argv.slice(2);
if (!gameArg || !halfArg) {
  console.error("Usage: npx tsx scripts/inspect-paragraphs.ts <game> <half>");
  process.exit(2);
}
const id = String(Number(gameArg)).padStart(2, "0");
const game: Game = JSON.parse(
  fs.readFileSync(path.join(__dirname, `../src/data/games/game-${id}.json`), "utf-8")
);

let paragraphs: string[] = [];
if (halfArg === "opening") {
  paragraphs = game.opening?.source?.paragraphs ?? [];
} else {
  const m = halfArg.match(/^(\d+)([wb])$/);
  if (!m) throw new Error(`bad half: ${halfArg}`);
  const move = game.moves.find((mv) => mv.moveNumber === Number(m[1]));
  const side = m[2] === "w" ? move?.white : move?.black;
  paragraphs = side?.explanation.source?.paragraphs ?? [];
}

console.log(`sourceHash: ${sourceHash(paragraphs)}`);
paragraphs.forEach((raw, idx) => {
  const norm = normalizeBookText(raw);
  console.log(`\n--- paragraph ${idx} (len=${norm.length}) ---`);
  // Print with a column ruler every 10 chars.
  let ruler = "";
  for (let i = 0; i < norm.length; i += 10) ruler += String(i).padEnd(10);
  console.log(ruler);
  console.log(norm);
});
