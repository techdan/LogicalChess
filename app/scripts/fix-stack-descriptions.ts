/**
 * Backfill truncated stack-item `description` fields.
 *
 * Some generations wrote single-character descriptions (the literal letters of
 * the word "game" plus stray "-" / "0" / "2" continuation chars). This script
 * rewrites any `PreviewItem.description` that is <= 3 characters long with a
 * sentence derived from the item's `title` SAN (and check/mate markers).
 *
 * Untouched fields: titles longer than 3 chars are preserved verbatim. Run
 * before the validator on any freshly generated game.
 *
 * Usage: npx tsx scripts/fix-stack-descriptions.ts <gameNumber>
 */
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import type {
  AnnotationSegment,
  GameAnnotations,
  HalfMoveAnnotation,
  PreviewItem,
} from "../src/types/game";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PIECE_NAMES: Record<string, string> = {
  K: "king",
  Q: "queen",
  R: "rook",
  B: "bishop",
  N: "knight",
};

function describeFromTitle(title: string): string | null {
  const moveMatch = title.match(/^\d+(\.\.\.|\.)\s*([^\s(]+)/);
  if (!moveMatch) return null;

  const isBlack = moveMatch[1] === "...";
  const side = isBlack ? "Black" : "White";
  const sanRaw = moveMatch[2];

  if (sanRaw.startsWith("O-O-O")) {
    const suffix = sanRaw.endsWith("#") ? ", delivering mate" : sanRaw.endsWith("+") ? " with check" : "";
    return `${side} castles queenside${suffix}.`;
  }
  if (sanRaw.startsWith("O-O")) {
    const suffix = sanRaw.endsWith("#") ? ", delivering mate" : sanRaw.endsWith("+") ? " with check" : "";
    return `${side} castles kingside${suffix}.`;
  }

  const isCheck = sanRaw.includes("+");
  const isMate = sanRaw.includes("#");
  const san = sanRaw.replace(/[+#!?]+$/g, "");
  const isCapture = san.includes("x");
  const toMatch = san.match(/([a-h][1-8])(?:=([QRBN]))?$/);
  if (!toMatch) return null;
  const toSq = toMatch[1];
  const promo = toMatch[2];

  let piece = "pawn";
  if (/^[KQRBN]/.test(san)) piece = PIECE_NAMES[san[0]];

  const verb = isCapture ? "captures on" : "moves to";
  let sentence = `${side}'s ${piece} ${verb} ${toSq}`;
  if (promo) sentence += `, promoting to a ${PIECE_NAMES[promo]}`;
  if (isMate) sentence += ", delivering mate";
  else if (isCheck) sentence += " with check";
  sentence += ".";
  return sentence;
}

function fixItem(item: PreviewItem): boolean {
  if (typeof item.description === "string" && item.description.trim().length > 3) return false;
  const replacement = describeFromTitle(item.title ?? "");
  if (!replacement) return false;
  item.description = replacement;
  return true;
}

function fixHalf(half: HalfMoveAnnotation | undefined): number {
  if (!half) return 0;
  let fixes = 0;
  half.segments.forEach((segment: AnnotationSegment) => {
    if (segment.type !== "preview") return;
    segment.preview.items.forEach((item) => {
      if (fixItem(item)) fixes++;
    });
  });
  return fixes;
}

const target = process.argv[2];
if (!target) {
  console.error("Usage: npx tsx scripts/fix-stack-descriptions.ts <gameNumber>");
  process.exit(2);
}
const id = String(Number(target)).padStart(2, "0");
const filePath = path.join(__dirname, `../src/data/games/game-${id}.annotation.json`);
const ann: GameAnnotations = JSON.parse(fs.readFileSync(filePath, "utf-8"));

let total = fixHalf(ann.opening);
for (const moveAnn of ann.moves) {
  total += fixHalf(moveAnn.white);
  total += fixHalf(moveAnn.black);
}

fs.writeFileSync(filePath, JSON.stringify(ann, null, 2) + "\n", "utf-8");
console.log(`Rewrote ${total} short description(s) in ${path.basename(filePath)}`);
