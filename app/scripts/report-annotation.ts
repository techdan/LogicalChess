/**
 * Annotation coverage report — see Annotation Guide.md §12.
 *
 * Usage:
 *   npx tsx scripts/report-annotation.ts <gameNumber|annotationPath>
 *
 * Prints a per-half-move table. Exits 0 always (informational).
 */

import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import type {
  Game,
  GameAnnotations,
  HalfMove,
  HalfMoveAnnotation,
  PreviewCategory,
} from "../src/types/game";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PARAGRAPH_BREAK = /\n\s*\n/;
const HEAVY_PREVIEW_THRESHOLD = 10;

function loadJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

function resolvePaths(target: string): { gamePath: string; annotationPath: string } {
  const numeric = Number(target);
  if (Number.isFinite(numeric) && !target.includes(path.sep) && !target.includes("/")) {
    const id = String(numeric).padStart(2, "0");
    const dir = path.join(__dirname, "../src/data/games");
    return {
      gamePath: path.join(dir, `game-${id}.json`),
      annotationPath: path.join(dir, `game-${id}.annotation.json`),
    };
  }
  const annotationPath = path.isAbsolute(target) ? target : path.resolve(target);
  const gamePath = annotationPath.replace(/\.annotation\.json$/, ".json");
  return { gamePath, annotationPath };
}

interface Row {
  key: string;
  san: string;
  segments: number;
  previews: number;
  sourceLinkedPreviews: number;
  stacks: number;
  totalItems: number;
  categories: (PreviewCategory | undefined)[];
  notes: string[];
}

function categoriesOf(ann: HalfMoveAnnotation): (PreviewCategory | undefined)[] {
  const cats: (PreviewCategory | undefined)[] = [];
  for (const seg of ann.segments) {
    if (seg.type === "preview") {
      for (const item of seg.preview.items) {
        cats.push(item.category);
      }
    }
  }
  return cats;
}

function labelOf(category: PreviewCategory | undefined): string {
  return category ?? "(unset)";
}

function previewCount(ann: HalfMoveAnnotation): number {
  return ann.segments.filter((s) => s.type === "preview").length;
}

function sourceLinkedPreviewCount(ann: HalfMoveAnnotation): number {
  return ann.segments.filter(
    (s) => s.type === "preview" && Array.isArray(s.sourceRefs) && s.sourceRefs.length > 0
  ).length;
}

function stackCount(ann: HalfMoveAnnotation): number {
  return ann.segments.filter((s) => s.type === "preview" && s.preview.mode === "stack").length;
}

function itemCount(ann: HalfMoveAnnotation): number {
  let n = 0;
  for (const seg of ann.segments) {
    if (seg.type === "preview") n += seg.preview.items.length;
  }
  return n;
}

function paragraphCountFromOriginal(original: string | undefined): number {
  if (!original) return 0;
  return original.split(PARAGRAPH_BREAK).filter((p) => p.trim().length > 0).length;
}

function notesFor(
  ann: HalfMoveAnnotation,
  played: HalfMove | null,
  bookParagraphs: number
): string[] {
  const notes: string[] = [];
  const previews = previewCount(ann);
  const cats = categoriesOf(ann);
  const nonPlayedPreviews = cats.filter((c) => c !== "played-move").length;

  if (previews > HEAVY_PREVIEW_THRESHOLD) {
    notes.push(`${previews} previews (heavy)`);
  }
  const linkedPreviews = sourceLinkedPreviewCount(ann);
  if (linkedPreviews < previews) {
    notes.push(`${previews - linkedPreviews} preview(s) not linked in Original`);
  }
  if (played && bookParagraphs >= 2 && nonPlayedPreviews === 0) {
    notes.push(`${bookParagraphs} paragraphs but no non-played previews`);
  }
  if (played && played.san !== "Resigns") {
    const first = ann.segments[0];
    const firstCat = first?.type === "preview" ? first.preview.items[0]?.category : undefined;
    if (firstCat !== "played-move") {
      notes.push(`missing played-move at seg 0`);
    }
  }
  return notes;
}

function buildRow(
  key: string,
  san: string,
  ann: HalfMoveAnnotation,
  played: HalfMove | null,
  bookOriginal: string | undefined
): Row {
  return {
    key,
    san,
    segments: ann.segments.length,
    previews: previewCount(ann),
    sourceLinkedPreviews: sourceLinkedPreviewCount(ann),
    stacks: stackCount(ann),
    totalItems: itemCount(ann),
    categories: categoriesOf(ann),
    notes: notesFor(ann, played, paragraphCountFromOriginal(bookOriginal)),
  };
}

function categorySummary(cats: (PreviewCategory | undefined)[]): string {
  if (cats.length === 0) return "-";
  const counts = new Map<string, number>();
  for (const c of cats) {
    const k = labelOf(c);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([c, n]) => (n === 1 ? c : `${c}x${n}`))
    .join(", ");
}

function pad(s: string, n: number): string {
  return s.length >= n ? s : s + " ".repeat(n - s.length);
}

function printRows(rows: Row[]) {
  const headers = ["Move", "SAN", "Segs", "Prev", "Src", "Stk", "Items", "Categories", "Notes"];
  const widths = [6, 10, 5, 5, 5, 4, 6, 56, 0];

  const fmt = (cells: string[]) =>
    cells.map((c, i) => (widths[i] === 0 ? c : pad(c, widths[i]))).join("  ");

  console.log(fmt(headers));
  console.log(fmt(widths.map((w) => (w === 0 ? "-----" : "-".repeat(w)))));
  for (const r of rows) {
    console.log(
      fmt([
        r.key,
        r.san,
        String(r.segments),
        String(r.previews),
        String(r.sourceLinkedPreviews),
        String(r.stacks),
        String(r.totalItems),
        categorySummary(r.categories),
        r.notes.join("; "),
      ])
    );
  }
}

function printTotals(rows: Row[]) {
  const totalSegs = rows.reduce((n, r) => n + r.segments, 0);
  const totalPreviews = rows.reduce((n, r) => n + r.previews, 0);
  const totalLinkedPreviews = rows.reduce((n, r) => n + r.sourceLinkedPreviews, 0);
  const totalItems = rows.reduce((n, r) => n + r.totalItems, 0);
  const totalStacks = rows.reduce((n, r) => n + r.stacks, 0);
  const totalNotes = rows.filter((r) => r.notes.length > 0).length;

  const catTotals = new Map<string, number>();
  for (const r of rows) {
    for (const c of r.categories) {
      const k = labelOf(c);
      catTotals.set(k, (catTotals.get(k) ?? 0) + 1);
    }
  }

  console.log("");
  console.log(
    `Totals: ${rows.length} half-moves, ${totalSegs} segments, ${totalPreviews} previews ` +
      `(${totalLinkedPreviews} source-linked, ${totalStacks} stacks, ${totalItems} items), ${totalNotes} flagged`
  );
  console.log("Category usage:");
  const sorted = [...catTotals.entries()].sort((a, b) => b[1] - a[1]);
  for (const [c, n] of sorted) {
    console.log(`  ${pad(c, 22)} ${n}`);
  }
}

function main() {
  const target = process.argv[2];
  if (!target) {
    console.error("Usage: npx tsx scripts/report-annotation.ts <gameNumber|annotationPath>");
    process.exit(2);
  }

  const { gamePath, annotationPath } = resolvePaths(target);
  if (!fs.existsSync(gamePath) || !fs.existsSync(annotationPath)) {
    console.error(`Missing file: ${!fs.existsSync(gamePath) ? gamePath : annotationPath}`);
    process.exit(2);
  }

  const game = loadJson<Game>(gamePath);
  const ann = loadJson<GameAnnotations>(annotationPath);

  const rows: Row[] = [];

  if (ann.opening) {
    rows.push(
      buildRow("open", "-", ann.opening, null, game.opening?.original ?? undefined)
    );
  }

  for (const moveAnn of ann.moves) {
    const gameMove = game.moves.find((m) => m.moveNumber === moveAnn.moveNumber);
    if (moveAnn.white) {
      rows.push(
        buildRow(
          `${moveAnn.moveNumber}w`,
          gameMove?.white?.san ?? "?",
          moveAnn.white,
          gameMove?.white ?? null,
          gameMove?.white?.explanation.original
        )
      );
    }
    if (moveAnn.black) {
      rows.push(
        buildRow(
          `${moveAnn.moveNumber}b`,
          gameMove?.black?.san ?? "?",
          moveAnn.black,
          gameMove?.black ?? null,
          gameMove?.black?.explanation.original
        )
      );
    }
  }

  console.log(`Coverage report — game ${ann.gameId} (${path.basename(annotationPath)})`);
  console.log("");
  printRows(rows);
  printTotals(rows);
}

main();
