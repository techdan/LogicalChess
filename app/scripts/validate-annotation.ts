/**
 * Annotation validator — see Annotation Guide.md §11.
 *
 * Usage:
 *   npx tsx scripts/validate-annotation.ts <gameNumber|annotationPath>
 *
 * Exits 0 if no errors, 1 if any errors. Warnings do not affect exit code.
 */

import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import { Chess, Square } from "chess.js";
import type {
  AnnotationSegment,
  Game,
  GameAnnotations,
  HalfMove,
  HalfMoveAnnotation,
  PreviewItem,
  SourceRef,
} from "../src/types/game";
import { getHalfMoveGloss } from "../src/lib/chessNotation";
import { normalizeBookText } from "../src/lib/text";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_CATEGORIES = new Set<string>([
  "played-move",
  "san-reference",
  "square-reference",
  "piece-action",
  "geometric-line",
  "plan",
  "alternative-move",
  "variation-step",
  "tactical-motif",
  "weakness-map",
  "counterfactual",
  "comparative-diagram",
]);

const SQUARE_REGEX = /\b[a-h][1-8]\b/g;
// Matches castle, piece moves, and pawn captures. Avoids matching bare squares
// (those are handled by SQUARE_REGEX so we don't double-report).
const SAN_REGEX =
  /\b(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?)\b/g;
const PAWN_PUSH_REF_REGEX = /(?:\b\d+\s*(?:\.{1,3}|\u2026)?\s*|\.\.\.)[a-h][1-8][+#]?/g;
const LONG_PREVIEW_SPAN_CHARS = 120;
const PARAGRAPH_COVERAGE_RATIO = 0.7;
const PARAGRAPH_COVERAGE_MIN_CHARS = 120;
const PLAYED_MOVE_SCOPE_REGEX =
  /\b(?:attack(?:s|ing)?|control(?:s|ling)?|command(?:s|ing)?|pressure|pin(?:s|ning)?|diagonal|weak|support(?:s|ing)?|defend(?:s|ing)?|block(?:s|ing)?|open(?:s|ing)?|free(?:s|ing)?|guard(?:s|ing)?|target(?:s|ing)?|point(?:s|ing)?\s+at|advance)\b/i;
const HARD_PLAYED_MOVE_SCOPE_REGEX =
  /\b(?:free(?:s|ing|d)?|release(?:s|d)?|open(?:s|ing)?\s+(?:lines?|paths?)|diagonal|support(?:s|ing)?.*\badvance|point(?:s|ing)?\s+at)\b/i;
// Pin/pinned matches deliberately require a concrete target word. Bare
// "a pin" / "the pin" without a follow-on object reads as rhetoric ("fear of a
// pin", "submit to the pin", "ward off a pin") and was the dominant source of
// false-positive coverage warnings; we only flag pin claims when the prose
// actually names what is pinned or what the pin does.
const SOURCE_CLAIM_REGEX =
  /\bwith attack\b|\b(?:free(?:s|d|ing)?|liberate(?:s|d|ing)?|release(?:s|d|ing)?)\s+(?:two pieces|(?:the\s+)?(?:queen|bishop|rook|knight|[a-h][1-8][- ]?pawn|[a-h]-pawn))|\bsupport(?:s|ed|ing)?\s+(?:an?\s+)?(?:advance|pawn advance|[a-h][1-8])|\b(?:attacks?|threatens?|defends?|protects?)\s+(?:the\s+)?(?:[a-h][1-8]|[a-h][1-8][- ]?pawn|[a-h]-pawn|pawn|queen|bishop|knight|rook|king)|\b(?:commands?|seizes?|takes)\s+(?:an?\s+)?(?:important\s+|valuable\s+|active\s+|long\s+|open\s+)?diagonal\b|\b(?:pins?|pinning)\s+(?:the\s+|an?\s+|its?\s+|enemy\s+|two\s+)?(?:piece|pieces|queen|bishop|knight|rook|king|pawn|pawns|[a-h][1-8]|[a-h]-pawn)\b|\bpinned\s+(?:piece|pieces|pawn|pawns|knight|bishop|queen|rook|king|[a-h][1-8]|[a-h]-pawn)\b|\bthe\s+pin\s+(?:wins?|destroys|decides|captures|finishes|kills|seals)\b/gi;

type IssueLevel = "error" | "warn";

interface Issue {
  level: IssueLevel;
  half: string; // "opening", "1w", "1b", ...
  segment?: number;
  item?: number;
  message: string;
}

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

function isSquare(s: string): boolean {
  return typeof s === "string" && /^[a-h][1-8]$/.test(s);
}

function loadChess(fen: string): Chess | null {
  try {
    return new Chess(fen);
  } catch {
    return null;
  }
}

function pieceOnSquare(fen: string, square: string): string | null {
  const chess = loadChess(fen);
  if (!chess || !isSquare(square)) return null;
  const piece = chess.get(square as Square);
  return piece ? `${piece.color}${piece.type}` : null;
}

function collectHalfMoves(game: Game): { key: string; move: HalfMove }[] {
  const out: { key: string; move: HalfMove }[] = [];
  for (const m of game.moves) {
    if (m.white) out.push({ key: `${m.moveNumber}w`, move: m.white });
    if (m.black) out.push({ key: `${m.moveNumber}b`, move: m.black });
  }
  return out;
}

function arrowsEqual(
  a: { from: string; to: string }[] | undefined,
  b: { from: string; to: string }[] | undefined
): boolean {
  const aa = a ?? [];
  const bb = b ?? [];
  if (aa.length !== bb.length) return false;
  return aa.every((arrow, i) => arrow.from === bb[i].from && arrow.to === bb[i].to);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function formatMoveNotation(moveNumber: string, side: "w" | "b", san: string): string {
  return side === "w" ? `${moveNumber}.${san}` : `${moveNumber}...${san}`;
}

function startsWithPlayedMoveLabel(text: string, half: string, playedMove: HalfMove | null): boolean {
  if (!playedMove) {
    return false;
  }

  const match = half.match(/^(\d+)([wb])$/);
  if (!match) {
    return false;
  }

  const notation = formatMoveNotation(match[1], match[2] as "w" | "b", playedMove.san);
  const spacedNotation = match[2] === "w"
    ? `${match[1]} ${playedMove.san}`
    : `${match[1]} ... ${playedMove.san}`;
  const pattern = new RegExp(
    `^\\s*(?:${escapeRegExp(notation)}|${escapeRegExp(spacedNotation)})(?:\\s|[.:;!?]|$)`
  );

  return pattern.test(text);
}

function collectReferenceRanges(text: string): Array<{ start: number; end: number }> {
  const ranges: Array<{ start: number; end: number }> = [];

  for (const regex of [SAN_REGEX, PAWN_PUSH_REF_REGEX, SQUARE_REGEX]) {
    regex.lastIndex = 0;
    for (const match of text.matchAll(regex)) {
      const start = match.index ?? 0;
      ranges.push({ start, end: start + match[0].length });
    }
  }

  return mergeRanges(ranges);
}

function mergeRanges(ranges: Array<{ start: number; end: number }>): Array<{ start: number; end: number }> {
  const sorted = ranges
    .filter((range) => Number.isInteger(range.start) && Number.isInteger(range.end) && range.end > range.start)
    .sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: Array<{ start: number; end: number }> = [];

  for (const range of sorted) {
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end) {
      last.end = Math.max(last.end, range.end);
    } else {
      merged.push({ ...range });
    }
  }

  return merged;
}

function countChessReferences(text: string): number {
  return collectReferenceRanges(text).length;
}

function sentenceCount(text: string): number {
  return normalizeBookText(text)
    .split(/[.!?]+(?:\s+|$)/)
    .filter((sentence) => sentence.trim().length > 0).length;
}

function isPlayedMovePreview(segment: AnnotationSegment): boolean {
  return segment.type === "preview" && segment.preview.items.some((item) => item.category === "played-move");
}

function validateClickTargetGranularity(
  segment: AnnotationSegment,
  half: string,
  index: number,
  sourceParagraphs: string[]
): Issue[] {
  if (segment.type !== "preview" || isPlayedMovePreview(segment)) {
    return [];
  }

  const issues: Issue[] = [];
  const clickableText = normalizeBookText(segment.original || segment.text).trim();
  const referenceCount = countChessReferences(clickableText);

  if (referenceCount === 0) {
    return issues;
  }

  if (clickableText.length > LONG_PREVIEW_SPAN_CHARS && referenceCount <= 2) {
    issues.push({
      level: "warn",
      half,
      segment: index,
      message: `preview span is ${clickableText.length} chars for ${referenceCount} chess reference(s); annotate the token, tight clause, or compact line instead`,
    });
  }

  if (sentenceCount(clickableText) > 1 && referenceCount <= 2) {
    issues.push({
      level: "warn",
      half,
      segment: index,
      message: `preview span covers multiple sentences for ${referenceCount} chess reference(s); annotate the smallest useful phrase instead`,
    });
  }

  const rangesByParagraph = new Map<number, Array<{ start: number; end: number }>>();
  for (const ref of segment.sourceRefs ?? []) {
    if (!Number.isInteger(ref.paragraphIndex) || ref.paragraphIndex < 0 || ref.paragraphIndex >= sourceParagraphs.length) {
      continue;
    }
    const paragraph = sourceParagraphs[ref.paragraphIndex];
    if (!Number.isInteger(ref.start) || !Number.isInteger(ref.end) || ref.start < 0 || ref.end <= ref.start || ref.end > paragraph.length) {
      continue;
    }
    const ranges = rangesByParagraph.get(ref.paragraphIndex) ?? [];
    ranges.push({ start: ref.start, end: ref.end });
    rangesByParagraph.set(ref.paragraphIndex, ranges);
  }

  for (const [paragraphIndex, ranges] of rangesByParagraph) {
    const paragraph = sourceParagraphs[paragraphIndex];
    const coveredChars = mergeRanges(ranges).reduce((sum, range) => sum + range.end - range.start, 0);
    const coverage = coveredChars / paragraph.length;

    if (
      paragraph.length >= PARAGRAPH_COVERAGE_MIN_CHARS &&
      coverage >= PARAGRAPH_COVERAGE_RATIO &&
      referenceCount <= 2
    ) {
      issues.push({
        level: "error",
        half,
        segment: index,
        message: `sourceRef covers ${Math.round(coverage * 100)}% of paragraph for ${referenceCount} chess reference(s); Original click target is probably too broad`,
      });
    }
  }

  return issues;
}

function validatePlayedMoveScope(
  segment: AnnotationSegment,
  half: string,
  playedMove: HalfMove | null,
  sourceParagraphs: string[]
): Issue[] {
  if (segment.type !== "preview" || !playedMove) {
    return [];
  }

  const issues: Issue[] = [];
  const text = normalizeBookText(segment.text).trim();
  if (!text) {
    return issues;
  }

  if (sentenceCount(text) > 1) {
    issues.push({
      level: "warn",
      half,
      segment: 0,
      message:
        "played-move text has multiple sentences; keep segment 1 to the move replay and split reasons into later previews",
    });
  }

  const allowedSquares = new Set([playedMove.from, playedMove.to].filter(Boolean));
  const extraSquares = [...new Set(text.match(SQUARE_REGEX) ?? [])].filter((sq) => !allowedSquares.has(sq));
  if (extraSquares.length > 0) {
    issues.push({
      level: "warn",
      half,
      segment: 0,
      message:
        `played-move text names square(s) outside the move ${extraSquares.join(", ")}; use a separate concept preview for that board claim`,
    });
  }

  if (PLAYED_MOVE_SCOPE_REGEX.test(text) && (extraSquares.length > 0 || sentenceCount(text) > 1)) {
    issues.push({
      level: "warn",
      half,
      segment: 0,
      message:
        "played-move text appears to include support/attack/pressure/line reasoning; segment 1 should only replay the move",
    });
  }

  if (HARD_PLAYED_MOVE_SCOPE_REGEX.test(text) && extraSquares.length > 0) {
    issues.push({
      level: "error",
      half,
      segment: 0,
      message:
        "played-move text combines a separate board claim with another square; split the claim into a later preview",
    });
  }

  for (const ref of segment.sourceRefs ?? []) {
    if (!Number.isInteger(ref.paragraphIndex) || ref.paragraphIndex < 0 || ref.paragraphIndex >= sourceParagraphs.length) {
      continue;
    }
    const paragraph = sourceParagraphs[ref.paragraphIndex];
    if (!Number.isInteger(ref.start) || !Number.isInteger(ref.end) || ref.start < 0 || ref.end <= ref.start || ref.end > paragraph.length) {
      continue;
    }
    const snippet = paragraph.slice(ref.start, ref.end).trim();
    if (snippet.length > LONG_PREVIEW_SPAN_CHARS && PLAYED_MOVE_SCOPE_REGEX.test(snippet)) {
      issues.push({
        level: "warn",
        half,
        segment: 0,
        message:
          "played-move sourceRef covers a broad explanatory claim; link only the move label or neutral replay phrase",
      });
    }
  }

  return issues;
}

function validatePreviewItem(
  item: PreviewItem,
  half: string,
  segment: number,
  index: number
): Issue[] {
  const issues: Issue[] = [];

  if (!item.id || typeof item.id !== "string") {
    issues.push({ level: "warn", half, segment, item: index, message: "missing or invalid id" });
  } else if (!/^game-\d{2}-(?:opening|\d+[wb])-[a-z-]+-\d+$/.test(item.id)) {
    issues.push({
      level: "warn",
      half,
      segment,
      item: index,
      message:
        `id "${item.id}" does not match game-NN-<move><color>-<category>-N (see Annotation Guide.md §13); run scripts/fix-stack-ids.ts to repair`,
    });
  }
  if (!item.title) {
    issues.push({ level: "warn", half, segment, item: index, message: "missing title" });
  }
  if (typeof item.description !== "string" || item.description.trim().length < 12) {
    issues.push({
      level: "warn",
      half,
      segment,
      item: index,
      message:
        `description is missing or implausibly short ("${item.description ?? ""}"); a single character is a known truncation bug — run scripts/fix-stack-descriptions.ts`,
    });
  }

  if (!item.category || !VALID_CATEGORIES.has(item.category)) {
    issues.push({
      level: "error",
      half,
      segment,
      item: index,
      message: `invalid or missing category "${item.category}" (see Annotation Guide.md §4)`,
    });
  }

  if (!loadChess(item.fen)) {
    issues.push({
      level: "error",
      half,
      segment,
      item: index,
      message: `FEN does not load in chess.js: ${item.fen}`,
    });
    return issues; // downstream checks need a valid FEN
  }

  if (!Array.isArray(item.highlights)) {
    issues.push({
      level: "error",
      half,
      segment,
      item: index,
      message: "highlights must be an array",
    });
  } else {
    for (const sq of item.highlights) {
      if (!isSquare(sq)) {
        issues.push({
          level: "error",
          half,
          segment,
          item: index,
          message: `invalid square in highlights: "${sq}"`,
        });
      }
    }
  }

  if (item.arrows) {
    for (const arrow of item.arrows) {
      if (!isSquare(arrow.from)) {
        issues.push({
          level: "error",
          half,
          segment,
          item: index,
          message: `arrow.from invalid: "${arrow.from}"`,
        });
        continue;
      }
      if (!isSquare(arrow.to)) {
        issues.push({
          level: "error",
          half,
          segment,
          item: index,
          message: `arrow.to invalid: "${arrow.to}"`,
        });
        continue;
      }
      // An arrow is phantom only when BOTH endpoints are empty. For a
      // just-played move on the after-FEN, the `from` square is empty by
      // design — the piece is now on `to`.
      if (!pieceOnSquare(item.fen, arrow.from) && !pieceOnSquare(item.fen, arrow.to)) {
        issues.push({
          level: "error",
          half,
          segment,
          item: index,
          message: `phantom arrow ${arrow.from}->${arrow.to}: neither square has a piece in the item FEN`,
        });
      }
    }
  }

  return issues;
}

function validateStackRule(segment: AnnotationSegment, half: string, index: number): Issue[] {
  const issues: Issue[] = [];
  if (segment.type !== "preview") return issues;
  const { mode, items } = segment.preview;

  if (mode !== "single" && mode !== "stack") {
    issues.push({
      level: "error",
      half,
      segment: index,
      message: `invalid preview mode "${mode}"`,
    });
    return issues;
  }

  if (!Array.isArray(items) || items.length === 0) {
    issues.push({ level: "error", half, segment: index, message: "preview has no items" });
    return issues;
  }

  if (mode === "stack") {
    if (items.length < 2) {
      issues.push({
        level: "error",
        half,
        segment: index,
        message: "stack mode requires at least 2 items (see Annotation Guide.md §5)",
      });
    }
    const categories = items.map((it) => it.category);
    const allAlt = categories.every((c) => c === "alternative-move");
    const allVar = categories.every((c) => c === "variation-step" || c === "tactical-motif");
    const allThreat = categories.every((c) => c === "tactical-motif");
    const allCompare = categories.every((c) => c === "comparative-diagram");

    if (!allAlt && !allVar && !allThreat && !allCompare) {
      issues.push({
        level: "warn",
        half,
        segment: index,
        message: `stack mixes categories ${JSON.stringify([...new Set(categories)])}; expected one of: alternative-move*, variation-step*[+tactical-motif], tactical-motif*, comparative-diagram*`,
      });
    }
    if (allAlt && items.length < 3) {
      issues.push({
        level: "warn",
        half,
        segment: index,
        message: `alternative-move stack has ${items.length} item(s); §5 reserves stacks for ≥3 candidates — consider mode "single"`,
      });
    }
    if (allVar && items.length < 3) {
      issues.push({
        level: "warn",
        half,
        segment: index,
        message: `variation-step stack has ${items.length} item(s); §5 reserves stacks for ≥3 plies`,
      });
    }
  }

  if (mode === "single" && items.length > 1) {
    issues.push({
      level: "error",
      half,
      segment: index,
      message: `mode "single" must have exactly 1 item, found ${items.length}`,
    });
  }

  return issues;
}

function coverageChecks(segments: AnnotationSegment[], half: string): Issue[] {
  const issues: Issue[] = [];
  const previewOriginals = segments
    .filter((s) => s.type === "preview")
    .map((s) => s.original)
    .join(" ");
  const allOriginals = segments.map((s) => s.original).join(" ");

  const squaresAll = new Set(allOriginals.match(SQUARE_REGEX) ?? []);
  const squaresPreviews = new Set(previewOriginals.match(SQUARE_REGEX) ?? []);
  for (const sq of squaresAll) {
    if (!squaresPreviews.has(sq)) {
      issues.push({
        level: "warn",
        half,
        message: `square "${sq}" appears in text but not in any preview segment's original`,
      });
    }
  }

  const sanAll = new Set(allOriginals.match(SAN_REGEX) ?? []);
  const sanPreviews = new Set(previewOriginals.match(SAN_REGEX) ?? []);
  for (const san of sanAll) {
    if (!sanPreviews.has(san)) {
      issues.push({
        level: "warn",
        half,
        message: `SAN "${san}" appears in text but not in any preview segment's original`,
      });
    }
  }

  return issues;
}

function validateSourceRefShape(
  ref: SourceRef,
  sourceParagraphs: string[],
  half: string,
  segment: number,
  refIndex: number
): Issue[] {
  const issues: Issue[] = [];
  const paragraph = sourceParagraphs[ref.paragraphIndex];

  if (!Number.isInteger(ref.paragraphIndex) || ref.paragraphIndex < 0 || ref.paragraphIndex >= sourceParagraphs.length) {
    issues.push({
      level: "error",
      half,
      segment,
      message: `sourceRefs[${refIndex}].paragraphIndex is out of range: ${ref.paragraphIndex}`,
    });
    return issues;
  }

  if (!Number.isInteger(ref.start) || !Number.isInteger(ref.end)) {
    issues.push({
      level: "error",
      half,
      segment,
      message: `sourceRefs[${refIndex}] must use integer start/end offsets`,
    });
    return issues;
  }

  if (ref.start < 0 || ref.end <= ref.start || ref.end > paragraph.length) {
    issues.push({
      level: "error",
      half,
      segment,
      message: `sourceRefs[${refIndex}] range ${ref.start}-${ref.end} is invalid for paragraph ${ref.paragraphIndex}`,
    });
  }

  return issues;
}

function validateSourceRefs(
  segments: AnnotationSegment[],
  half: string,
  sourceParagraphs: string[]
): Issue[] {
  const issues: Issue[] = [];

  if (sourceParagraphs.length === 0) {
    return issues;
  }

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];

    if (segment.sourceRefs !== undefined && !Array.isArray(segment.sourceRefs)) {
      issues.push({
        level: "error",
        half,
        segment: i,
        message: "sourceRefs must be an array when present",
      });
      continue;
    }

    if (segment.type === "preview" && (!segment.sourceRefs || segment.sourceRefs.length === 0)) {
      issues.push({
        level: "warn",
        half,
        segment: i,
        message: "preview segment has no sourceRefs, so Original view cannot link this annotation",
      });
    }

    segment.sourceRefs?.forEach((ref, refIndex) => {
      issues.push(...validateSourceRefShape(ref, sourceParagraphs, half, i, refIndex));
    });
  }

  return issues;
}

function collectNonPlayedSourceRanges(
  segments: AnnotationSegment[]
): Map<number, Array<{ start: number; end: number }>> {
  const ranges = new Map<number, Array<{ start: number; end: number }>>();

  for (const segment of segments) {
    if (segment.type !== "preview" || isPlayedMovePreview(segment)) {
      continue;
    }

    for (const ref of segment.sourceRefs ?? []) {
      const paragraphRanges = ranges.get(ref.paragraphIndex) ?? [];
      paragraphRanges.push({ start: ref.start, end: ref.end });
      ranges.set(ref.paragraphIndex, paragraphRanges);
    }
  }

  return ranges;
}

function validateSourceClaimCoverage(
  segments: AnnotationSegment[],
  half: string,
  sourceParagraphs: string[]
): Issue[] {
  const issues: Issue[] = [];
  const rangesByParagraph = collectNonPlayedSourceRanges(segments);

  for (let paragraphIndex = 0; paragraphIndex < sourceParagraphs.length; paragraphIndex++) {
    const paragraph = sourceParagraphs[paragraphIndex];
    const ranges = mergeRanges(rangesByParagraph.get(paragraphIndex) ?? []);

    SOURCE_CLAIM_REGEX.lastIndex = 0;
    for (const match of paragraph.matchAll(SOURCE_CLAIM_REGEX)) {
      const start = match.index ?? 0;
      const end = start + match[0].length;
      const covered = ranges.some((range) => range.start < end && range.end > start);

      if (!covered) {
        const contextStart = Math.max(0, start - 35);
        const contextEnd = Math.min(paragraph.length, end + 55);
        issues.push({
          level: "warn",
          half,
          message:
            `source claim "${match[0]}" in paragraph ${paragraphIndex} is not covered by a non-played preview: ` +
            `"${paragraph.slice(contextStart, contextEnd)}"`,
        });
      }
    }
  }

  return issues;
}

function validateHalfMoveAnnotation(
  ann: HalfMoveAnnotation,
  half: string,
  playedMove: HalfMove | null,
  sourceParagraphs: string[] = []
): Issue[] {
  const issues: Issue[] = [];
  const segments = ann.segments;
  const normalizedSourceParagraphs = sourceParagraphs.map(normalizeBookText);

  if (!Array.isArray(segments) || segments.length === 0) {
    issues.push({ level: "error", half, message: "annotation has no segments" });
    return issues;
  }

  const isResigns = playedMove?.san === "Resigns";
  const expectsPlayedMove = playedMove !== null && !isResigns;

  if (expectsPlayedMove) {
    const first = segments[0];
    if (first.type !== "preview") {
      issues.push({
        level: "error",
        half,
        segment: 0,
        message: "segment 1 must be a preview with category played-move (§3)",
      });
    } else {
      const item = first.preview?.items?.[0];
      if (!item) {
        issues.push({
          level: "error",
          half,
          segment: 0,
          message: "segment 1 preview has no items",
        });
      } else {
        if (item.category !== "played-move") {
          issues.push({
            level: "error",
            half,
            segment: 0,
            item: 0,
            message: `segment 1 item 0 must have category "played-move", got "${item.category}"`,
          });
        }
        if (playedMove && item.fen !== playedMove.fenAfter) {
          issues.push({
            level: "error",
            half,
            segment: 0,
            item: 0,
            message: `played-move FEN does not match move.fenAfter`,
          });
        }
        if (playedMove?.from && playedMove?.to) {
          const expected = [{ from: playedMove.from, to: playedMove.to }];
          if (!arrowsEqual(item.arrows, expected)) {
            issues.push({
              level: "warn",
              half,
              segment: 0,
              item: 0,
              message: `played-move arrows should be [{${playedMove.from}->${playedMove.to}}]`,
            });
          }
        }
      }

      if (playedMove && first.notationGloss) {
        const expected = getHalfMoveGloss(playedMove);
        if (first.notationGloss !== expected) {
          issues.push({
            level: "error",
            half,
            segment: 0,
            message: `notationGloss "${first.notationGloss}" != getHalfMoveGloss "${expected}"`,
          });
        }
      }

      if (startsWithPlayedMoveLabel(first.text, half, playedMove)) {
        issues.push({
          level: "error",
          half,
          segment: 0,
          message:
            "played-move segment text must not repeat the move label; the panel header already shows the move",
        });
      }

      issues.push(...validatePlayedMoveScope(first, half, playedMove, normalizedSourceParagraphs));
    }
  }

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];

    if (seg.type !== "text" && seg.type !== "preview") {
      issues.push({
        level: "error",
        half,
        segment: i,
        message: `invalid segment type "${(seg as { type: string }).type}"`,
      });
      continue;
    }

    if (typeof seg.original !== "string" || typeof seg.text !== "string") {
      issues.push({
        level: "error",
        half,
        segment: i,
        message: "segment must have string original and text",
      });
    }

    if (seg.type === "preview") {
      if (!seg.preview) {
        issues.push({
          level: "error",
          half,
          segment: i,
          message: "preview segment is missing preview field",
        });
        continue;
      }
      issues.push(...validateStackRule(seg, half, i));
      issues.push(...validateClickTargetGranularity(seg, half, i, normalizedSourceParagraphs));
      for (let j = 0; j < seg.preview.items.length; j++) {
        issues.push(...validatePreviewItem(seg.preview.items[j], half, i, j));
      }
    }
  }

  issues.push(...coverageChecks(segments, half));
  issues.push(...validateSourceRefs(segments, half, normalizedSourceParagraphs));
  issues.push(...validateSourceClaimCoverage(segments, half, normalizedSourceParagraphs));

  return issues;
}

function validateAnnotation(game: Game, ann: GameAnnotations): Issue[] {
  const issues: Issue[] = [];

  if (ann.gameId !== game.id) {
    issues.push({
      level: "error",
      half: "(file)",
      message: `gameId ${ann.gameId} does not match game.id ${game.id}`,
    });
  }

  if (ann.opening) {
    issues.push(
      ...validateHalfMoveAnnotation(
        ann.opening,
        "opening",
        null,
        game.opening?.source?.paragraphs ?? []
      )
    );
  }

  const seen = new Set<string>();
  for (const moveAnn of ann.moves) {
    if (moveAnn.white) {
      const key = `${moveAnn.moveNumber}w`;
      seen.add(key);
      const played = game.moves.find((m) => m.moveNumber === moveAnn.moveNumber)?.white ?? null;
      if (!played) {
        issues.push({
          level: "error",
          half: key,
          message: `annotation present but game has no white move at ${moveAnn.moveNumber}`,
        });
      }
      issues.push(
        ...validateHalfMoveAnnotation(
          moveAnn.white,
          key,
          played,
          played?.explanation.source?.paragraphs ?? []
        )
      );
    }
    if (moveAnn.black) {
      const key = `${moveAnn.moveNumber}b`;
      seen.add(key);
      const played = game.moves.find((m) => m.moveNumber === moveAnn.moveNumber)?.black ?? null;
      if (!played) {
        issues.push({
          level: "error",
          half: key,
          message: `annotation present but game has no black move at ${moveAnn.moveNumber}`,
        });
      }
      issues.push(
        ...validateHalfMoveAnnotation(
          moveAnn.black,
          key,
          played,
          played?.explanation.source?.paragraphs ?? []
        )
      );
    }
  }

  for (const { key } of collectHalfMoves(game)) {
    if (!seen.has(key)) {
      issues.push({
        level: "error",
        half: key,
        message: "missing annotation for played half-move",
      });
    }
  }

  return issues;
}

function formatIssue(issue: Issue): string {
  const tag = issue.level === "error" ? "ERR" : "WRN";
  const loc = [
    issue.half,
    issue.segment !== undefined ? `seg ${issue.segment}` : null,
    issue.item !== undefined ? `item ${issue.item}` : null,
  ]
    .filter(Boolean)
    .join(" ");
  return `[${tag}] ${loc.padEnd(22)}  ${issue.message}`;
}

function main() {
  const target = process.argv[2];
  if (!target) {
    console.error("Usage: npx tsx scripts/validate-annotation.ts <gameNumber|annotationPath>");
    process.exit(2);
  }

  const { gamePath, annotationPath } = resolvePaths(target);
  if (!fs.existsSync(gamePath)) {
    console.error(`Game file not found: ${gamePath}`);
    process.exit(2);
  }
  if (!fs.existsSync(annotationPath)) {
    console.error(`Annotation file not found: ${annotationPath}`);
    process.exit(2);
  }

  const game = loadJson<Game>(gamePath);
  const ann = loadJson<GameAnnotations>(annotationPath);

  const issues = validateAnnotation(game, ann);
  const errors = issues.filter((i) => i.level === "error");
  const warns = issues.filter((i) => i.level === "warn");

  for (const issue of issues) {
    console.log(formatIssue(issue));
  }

  const label = `game ${ann.gameId} (${path.basename(annotationPath)})`;
  console.log("");
  console.log(`Summary: ${errors.length} error(s), ${warns.length} warning(s) — ${label}`);

  process.exit(errors.length > 0 ? 1 : 0);
}

main();
