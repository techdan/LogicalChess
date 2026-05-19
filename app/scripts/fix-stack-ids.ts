/**
 * Repair malformed PreviewItem.id values in an annotation file.
 *
 * The IDs follow §13 of Annotation Guide.md:
 *   game-<NN>-<move><color>-<category>-<index>
 *
 * Several Game 2 stacks were written with description-text concatenations as
 * IDs. This script rewrites any non-conforming ID to the canonical shape
 * while leaving conforming ones (and every other field) untouched.
 *
 * Usage: npx tsx scripts/fix-stack-ids.ts <gameNumber>
 */
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import type { GameAnnotations, AnnotationSegment, HalfMoveAnnotation } from "../src/types/game";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const target = process.argv[2];
if (!target) {
  console.error("Usage: npx tsx scripts/fix-stack-ids.ts <gameNumber>");
  process.exit(2);
}
const id = String(Number(target)).padStart(2, "0");
const filePath = path.join(__dirname, `../src/data/games/game-${id}.annotation.json`);
const ann: GameAnnotations = JSON.parse(fs.readFileSync(filePath, "utf-8"));

const ID_RE = /^game-\d{2}-(?:opening|\d+[wb])-[a-z-]+-\d+$/;

const fixHalf = (half: HalfMoveAnnotation | undefined, key: string) => {
  if (!half) return 0;
  let fixes = 0;
  half.segments.forEach((segment: AnnotationSegment) => {
    if (segment.type !== "preview") return;
    segment.preview.items.forEach((item, idx) => {
      if (!ID_RE.test(item.id)) {
        const next = `game-${id}-${key}-${item.category}-${idx + 1}`;
        item.id = next;
        fixes++;
      }
    });
  });
  return fixes;
};

let total = 0;
total += fixHalf(ann.opening, "opening");
for (const moveAnn of ann.moves) {
  total += fixHalf(moveAnn.white, `${moveAnn.moveNumber}w`);
  total += fixHalf(moveAnn.black, `${moveAnn.moveNumber}b`);
}

fs.writeFileSync(filePath, JSON.stringify(ann, null, 2) + "\n", "utf-8");
console.log(`Fixed ${total} malformed id(s) in ${path.basename(filePath)}`);
