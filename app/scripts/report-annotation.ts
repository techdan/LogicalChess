/** Informational source/preview counts; link quantity is not a quality score. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Game, GameAnnotations } from "../src/types/game";
import { annotationRecords } from "./lib/annotation-engine";
import { validateAnnotation } from "./validate-annotation";

const target = process.argv[2];
if (!target) throw new Error("Usage: npx tsx scripts/report-annotation.ts <gameNumber|annotationPath>");
const annotationPath = /^\d+$/.test(target)
  ? path.join(path.dirname(fileURLToPath(import.meta.url)), `../src/data/games/game-${target.padStart(2, "0")}.annotation.json`)
  : path.resolve(target);
const game: Game = JSON.parse(readFileSync(annotationPath.replace(/\.annotation\.json$/, ".json"), "utf8"));
const annotation: GameAnnotations = JSON.parse(readFileSync(annotationPath, "utf8"));
const rows = annotationRecords(game, annotation).map((record) => {
  const segments = record.annotation?.segments ?? [];
  const previews = segments.filter((segment) => segment.type === "preview");
  return {
    move: record.key,
    paragraphs: record.explanation?.source?.paragraphs.length ?? 0,
    segments: segments.length,
    links: previews.length,
    boards: previews.reduce((sum, segment) => sum + segment.preview.items.length, 0),
  };
});
console.table(rows);
console.log(`Game ${game.id}: ${rows.reduce((sum, row) => sum + row.paragraphs, 0)} source paragraphs, ${rows.reduce((sum, row) => sum + row.links, 0)} links, ${rows.reduce((sum, row) => sum + row.boards, 0)} boards`);
const issues = validateAnnotation(game, annotation);
console.log(`${issues.length} validation issues; teaching quality requires passage-and-board review.`);
