/**
 * Phase-2 migration: remove segment-1 played-move previews from every
 * annotation file.
 *
 * Rationale: the main board already renders the position after the played
 * move with the played-move squares highlighted. A preview segment that
 * re-shows that same board adds no information.
 *
 * Behaviour per half-move:
 *   - If segments[0] is a preview whose first item has category
 *     "played-move" AND text is empty: drop the segment entirely.
 *   - If segments[0] is a played-move preview AND text is non-empty:
 *     convert it to a plain text segment, preserving original, text,
 *     notationGloss, newParagraph, and sourceRefs.
 *   - Otherwise: leave the segment alone.
 *
 * The script is idempotent — re-running it on an already-migrated file
 * makes no changes.
 *
 * Usage:
 *   npx tsx scripts/strip-played-move-previews.ts <gameNumber|annotationPath>
 *   npx tsx scripts/strip-played-move-previews.ts --all   # game-01..03
 */

import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import type {
  AnnotationSegment,
  GameAnnotations,
  HalfMoveAnnotation,
} from "../src/types/game";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface MigrationStats {
  dropped: number;
  demoted: number;
  unchanged: number;
}

function isPlayedMoveSegment(segment: AnnotationSegment): boolean {
  return (
    segment.type === "preview" &&
    segment.preview.items.length > 0 &&
    (segment.preview.items[0].category as string) === "played-move"
  );
}

function demoteToText(segment: AnnotationSegment): AnnotationSegment {
  if (segment.type !== "preview") return segment;
  const demoted: AnnotationSegment = {
    type: "text",
    original: segment.original,
    text: segment.text,
  };
  if (segment.newParagraph) demoted.newParagraph = segment.newParagraph;
  if (segment.notationGloss) demoted.notationGloss = segment.notationGloss;
  if (segment.sourceRefs && segment.sourceRefs.length > 0) {
    demoted.sourceRefs = segment.sourceRefs;
  }
  return demoted;
}

function migrateHalfMove(ann: HalfMoveAnnotation, stats: MigrationStats): void {
  if (!ann.segments || ann.segments.length === 0) return;
  const first = ann.segments[0];
  if (!isPlayedMoveSegment(first)) {
    stats.unchanged++;
    return;
  }

  const textHasContent = (first.text ?? "").trim().length > 0;
  if (!textHasContent) {
    ann.segments.shift();
    stats.dropped++;
    return;
  }

  ann.segments[0] = demoteToText(first);
  // If a later segment was the first of a new paragraph, it stays so. The
  // demoted segment retains its own newParagraph flag if it had one.
  stats.demoted++;
}

function migrateAnnotation(annotation: GameAnnotations): MigrationStats {
  const stats: MigrationStats = { dropped: 0, demoted: 0, unchanged: 0 };
  if (annotation.opening) {
    migrateHalfMove(annotation.opening, stats);
  }
  for (const move of annotation.moves) {
    if (move.white) migrateHalfMove(move.white, stats);
    if (move.black) migrateHalfMove(move.black, stats);
  }
  return stats;
}

function resolveAnnotationPath(target: string): string {
  const numeric = Number(target);
  if (Number.isFinite(numeric) && !target.includes(path.sep) && !target.includes("/")) {
    const id = String(numeric).padStart(2, "0");
    return path.join(__dirname, `../src/data/games/game-${id}.annotation.json`);
  }
  return path.isAbsolute(target) ? target : path.resolve(target);
}

function processFile(filePath: string): MigrationStats {
  const raw = fs.readFileSync(filePath, "utf-8");
  const annotation = JSON.parse(raw) as GameAnnotations;
  const stats = migrateAnnotation(annotation);

  if (stats.dropped === 0 && stats.demoted === 0) {
    console.log(`${path.basename(filePath)}: no changes (already migrated)`);
    return stats;
  }

  fs.writeFileSync(filePath, JSON.stringify(annotation, null, 2) + "\n", "utf-8");
  console.log(
    `${path.basename(filePath)}: dropped=${stats.dropped} demoted=${stats.demoted} unchanged=${stats.unchanged}`
  );
  return stats;
}

function main(): void {
  const target = process.argv[2];
  if (!target) {
    console.error(
      "Usage: npx tsx scripts/strip-played-move-previews.ts <gameNumber|annotationPath|--all>"
    );
    process.exit(2);
  }

  if (target === "--all") {
    const dir = path.join(__dirname, "../src/data/games");
    const files = fs
      .readdirSync(dir)
      .filter((f) => /^game-\d{2}\.annotation\.json$/.test(f))
      .map((f) => path.join(dir, f));
    for (const f of files) processFile(f);
    return;
  }

  const filePath = resolveAnnotationPath(target);
  if (!fs.existsSync(filePath)) {
    console.error(`Annotation file not found: ${filePath}`);
    process.exit(2);
  }
  processFile(filePath);
}

main();
