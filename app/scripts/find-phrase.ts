/**
 * Find character offsets of phrases inside normalized source paragraphs.
 * Usage: npx tsx scripts/find-phrase.ts <game> <half> <paragraphIndex> <phrase> [phrase...]
 */
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import type { Game } from "../src/types/game";
import { normalizeBookText } from "../src/lib/text";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const [gameArg, halfArg, paragraphArg, ...phrases] = process.argv.slice(2);
if (!gameArg || !halfArg || !paragraphArg || phrases.length === 0) {
  console.error("Usage: npx tsx scripts/find-phrase.ts <game> <half> <paragraphIndex> <phrase>...");
  process.exit(2);
}
const id = String(Number(gameArg)).padStart(2, "0");
const game: Game = JSON.parse(
  fs.readFileSync(path.join(__dirname, `../src/data/games/game-${id}.json`), "utf-8")
);

let paragraphs: string[] = [];
if (halfArg === "opening") paragraphs = game.opening?.source?.paragraphs ?? [];
else {
  const m = halfArg.match(/^(\d+)([wb])$/)!;
  const mv = game.moves.find((x) => x.moveNumber === Number(m[1]));
  const side = m[2] === "w" ? mv?.white : mv?.black;
  paragraphs = side?.explanation.source?.paragraphs ?? [];
}
const para = normalizeBookText(paragraphs[Number(paragraphArg)]);
console.log(`paragraph ${paragraphArg} (len ${para.length}):`);
console.log(para);
console.log("---");
for (const phrase of phrases) {
  const idx = para.indexOf(phrase);
  console.log(`"${phrase}" -> start=${idx} end=${idx + phrase.length} (len=${phrase.length})`);
}
