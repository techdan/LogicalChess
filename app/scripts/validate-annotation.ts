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

function validatePreviewItem(
  item: PreviewItem,
  half: string,
  segment: number,
  index: number
): Issue[] {
  const issues: Issue[] = [];

  if (!item.id || typeof item.id !== "string") {
    issues.push({ level: "warn", half, segment, item: index, message: "missing or invalid id" });
  }
  if (!item.title) {
    issues.push({ level: "warn", half, segment, item: index, message: "missing title" });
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

function validateHalfMoveAnnotation(
  ann: HalfMoveAnnotation,
  half: string,
  playedMove: HalfMove | null,
  sourceParagraphs: string[] = []
): Issue[] {
  const issues: Issue[] = [];
  const segments = ann.segments;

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
      for (let j = 0; j < seg.preview.items.length; j++) {
        issues.push(...validatePreviewItem(seg.preview.items[j], half, i, j));
      }
    }
  }

  issues.push(...coverageChecks(segments, half));
  issues.push(...validateSourceRefs(segments, half, sourceParagraphs.map(normalizeBookText)));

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
