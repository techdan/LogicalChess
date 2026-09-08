import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { parseBookGame, sourcePacket } from "./lib/book-parser";

// Example (from app): npx tsx scripts/parse-game.ts 4 ../book/epub_extracted/OEBPS/text00008.html "The Kingside Attack"
const [number, source, section] = process.argv.slice(2);
if (!number || !source || !section) throw new Error('Usage: parse-game.ts <game-number> <source-path relative to cwd> <section>');
if (Number(number) <= 3) throw new Error("Games 1–3 are protected; use their explicitly authorized workflows");
const game = parseBookGame(readFileSync(resolve(source), "utf8"), section);
if (game.id !== Number(number)) throw new Error("Requested game number differs from source metadata");
const stem = `game-${String(game.id).padStart(2, "0")}`;
writeFileSync(resolve(__dirname, `../src/data/games/${stem}.json`), JSON.stringify(game, null, 2) + "\n");
mkdirSync(resolve(__dirname, "authoring"), { recursive: true });
writeFileSync(resolve(__dirname, `authoring/${stem}.source.txt`), sourcePacket(game));
console.log(`Parsed Game ${game.id}: ${game.moves.reduce((n, m) => n + Number(!!m.white) + Number(!!m.black), 0)} half-moves, ${game.diagrams.length} diagrams`);
