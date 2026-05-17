import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import { Chess } from "chess.js";
import type {
  AnnotationSegment,
  Game,
  GameAnnotations,
  HalfMove,
  HalfMoveAnnotation,
  MoveAnnotation,
  PreviewCategory,
  PreviewItem,
  PreviewAnnotationSegment,
} from "../src/types/game";
import { getHalfMoveGloss } from "../src/lib/chessNotation";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GAME_ID = 3;
const GAME_PATH = path.join(__dirname, "../src/data/games/game-03.json");
const OUTPUT_PATH = path.join(__dirname, "../src/data/games/game-03.annotation.json");
const START_FEN = new Chess().fen();
const SQUARE_REGEX = /\b[a-h][1-8]\b/g;
const PAWN_PUSH_REFERENCE_REGEX =
  /(?:\d+\s*(?:\.{1,3}|\u2026)?\s*|\.\.\.)[a-h][1-8][+#]?/g;
const SAN_REFERENCE_REGEX =
  /(?:\d+\s*(?:\.{1,3}|\u2026)?\s*)?(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?)/g;

interface ReferenceMatch {
  start: number;
  end: number;
  token: string;
  kind: "san" | "square";
}

interface ReferenceSpan {
  start: number;
  end: number;
  text: string;
}

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

function writeJson(filePath: string, value: unknown) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

function formatMoveNotation(moveNumber: number, side: "w" | "b", san: string): string {
  return side === "w" ? `${moveNumber}.${san}` : `${moveNumber}...${san}`;
}

function modernizeParagraph(paragraph: string): string {
  return paragraph
    .replace(/\bcentre\b/g, "center")
    .replace(/\bCentre\b/g, "Center")
    .replace(/\bdefence\b/g, "defense")
    .replace(/\bDefence\b/g, "Defense")
    .replace(/\bdefences\b/g, "defenses")
    .replace(/\bfavourable\b/g, "favorable")
    .replace(/\bfavoured\b/g, "favored")
    .replace(/\bjudgement\b/g, "judgment")
    .replace(/\bmanoeuvre\b/g, "maneuver")
    .replace(/\bmanoeuvres\b/g, "maneuvers")
    .replace(/\b0-0-0\b/g, "O-O-O")
    .replace(/\b0-0\b/g, "O-O");
}

function compactSan(raw: string): string {
  return raw
    .replace(/^\s*\d+\s*(?:\.{1,3}|\u2026)?\s*/g, "")
    .replace(/\s+/g, "")
    .replace(/[?!]+$/g, "");
}

function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

function extractSanReferences(text: string): string[] {
  return unique(
    [...text.matchAll(SAN_REFERENCE_REGEX), ...text.matchAll(PAWN_PUSH_REFERENCE_REGEX)]
      .map((match) => compactSan(match[0]))
      .filter((san) => san.length > 0)
  );
}

function extractSquares(text: string): string[] {
  return unique([...(text.match(SQUARE_REGEX) ?? [])]);
}

function overlaps(a: Pick<ReferenceMatch, "start" | "end">, b: Pick<ReferenceMatch, "start" | "end">): boolean {
  return a.start < b.end && b.start < a.end;
}

function extractReferenceMatches(text: string): ReferenceMatch[] {
  const matches: ReferenceMatch[] = [];

  for (const match of [...text.matchAll(SAN_REFERENCE_REGEX), ...text.matchAll(PAWN_PUSH_REFERENCE_REGEX)]) {
    const raw = match[0];
    const start = match.index ?? 0;
    const token = compactSan(raw);
    if (!token) {
      continue;
    }

    matches.push({
      start,
      end: start + raw.length,
      token,
      kind: "san",
    });
  }

  const sanMatches = matches.filter((match) => match.kind === "san");
  for (const match of text.matchAll(SQUARE_REGEX)) {
    const start = match.index ?? 0;
    const candidate = {
      start,
      end: start + match[0].length,
      token: match[0],
      kind: "square" as const,
    };

    if (!sanMatches.some((sanMatch) => overlaps(candidate, sanMatch))) {
      matches.push(candidate);
    }
  }

  return matches.sort((a, b) => a.start - b.start || a.end - b.end);
}

function trimSpan(text: string, span: Pick<ReferenceSpan, "start" | "end">): ReferenceSpan {
  let start = span.start;
  let end = span.end;

  while (start < end && /\s/.test(text[start])) {
    start++;
  }
  while (end > start && /\s/.test(text[end - 1])) {
    end--;
  }

  return {
    start,
    end,
    text: text.slice(start, end),
  };
}

function referenceSpansForParagraph(paragraph: string): ReferenceSpan[] {
  const matches = extractReferenceMatches(paragraph);
  if (matches.length === 0) {
    return [];
  }

  const groups: Array<{ start: number; end: number }> = [];
  let current = { start: matches[0].start, end: matches[0].end };

  for (const match of matches.slice(1)) {
    const gap = paragraph.slice(current.end, match.start);
    const shouldMerge =
      gap.length <= 24 &&
      !/[.!?]/.test(gap.replace(/\.{2,3}/g, "")) &&
      !/\b(?:but|however|whereas)\b/i.test(gap);

    if (shouldMerge) {
      current.end = match.end;
    } else {
      groups.push(current);
      current = { start: match.start, end: match.end };
    }
  }

  groups.push(current);

  return groups.map((group) => trimSpan(paragraph, group)).filter((span, index, all) => {
    return span.text && all.findIndex((candidate) => candidate.start === span.start && candidate.end === span.end) === index;
  });
}

function categoryForParagraph(paragraph: string, sanReferences: string[], squares: string[]): PreviewCategory {
  const lower = paragraph.toLowerCase();

  if (/mate|check|sacrifice|overworked|discovered|threat|decisive|wins?|loses?/.test(lower)) {
    return "tactical-motif";
  }
  if (sanReferences.length === 0 && /weakness|guard|protected|defence|defense|support|breach|cordon/.test(lower)) {
    return "weakness-map";
  }
  if (sanReferences.length === 0 && /plan|prepares|headed|followed|\bwill\b/.test(lower)) {
    return "plan";
  }
  if (sanReferences.length === 0 && squares.length > 0) {
    return "square-reference";
  }
  if (sanReferences.length >= 2) {
    return "variation-step";
  }
  if (
    sanReferences.length === 1 &&
    /\bequal\b|\balternative\b|\bbetter\b|\bstronger\b|\bnot\b|certainly not|\bif\b|\bor\b|\bcould\b|\bintended\b|\brather\b/.test(lower)
  ) {
    return "alternative-move";
  }
  if (sanReferences.length === 1) {
    return "san-reference";
  }
  if (/weakness|guard|protected|defence|defense|support|breach|cordon/.test(lower)) {
    return "weakness-map";
  }
  if (/plan|prepares|headed|followed|will |threat/.test(lower)) {
    return "plan";
  }
  if (squares.length > 0) {
    return "square-reference";
  }

  return "plan";
}

function titleForCategory(category: PreviewCategory, sanReferences: string[], squares: string[]): string {
  if (sanReferences.length > 0) {
    const line = sanReferences.slice(0, 4).join(" ");
    const suffix = sanReferences.length > 4 ? " ..." : "";

    if (category === "alternative-move") {
      return `Alternative: ${line}${suffix}`;
    }
    if (category === "tactical-motif") {
      return `Tactical idea: ${line}${suffix}`;
    }
    if (category === "variation-step") {
      return `Variation: ${line}${suffix}`;
    }
    return `Reference: ${line}${suffix}`;
  }

  if (category === "weakness-map") {
    return `Weak squares: ${squares.join(", ")}`;
  }
  if (category === "plan") {
    return `Plan around ${squares.join(", ")}`;
  }

  return `Squares: ${squares.join(", ")}`;
}

function descriptionForCategory(category: PreviewCategory, sanReferences: string[], squares: string[]): string {
  const squareList = squares.length > 0 ? `: ${squares.join(", ")}` : "";

  if (sanReferences.length > 0) {
    if (category === "variation-step") {
      return "This preview anchors the side line Chernev discusses in the paragraph.";
    }
    if (category === "alternative-move") {
      return "This preview shows the alternative or rejected move mentioned in the note.";
    }
    if (category === "tactical-motif") {
      return "This preview anchors the forcing move or tactical threat in the paragraph.";
    }
    return "This preview shows the referenced move from the prose.";
  }

  if (category === "weakness-map") {
    return `These highlighted squares are the targets or defensive points named in the explanation${squareList}.`;
  }

  return `These highlighted squares are the board locations named in the explanation${squareList}.`;
}

function destinationFromSan(san: string): string | null {
  const match = san.match(/([a-h][1-8])(?!.*[a-h][1-8])/);
  return match?.[1] ?? null;
}

function safeChess(fen: string): Chess {
  try {
    return new Chess(fen);
  } catch {
    return new Chess();
  }
}

function tryReferencedMove(san: string, candidateFens: string[]) {
  for (const fen of candidateFens) {
    const chess = safeChess(fen);
    try {
      const result = chess.move(san);
      if (result) {
        return {
          fen: chess.fen(),
          highlights: unique([result.from, result.to]),
          arrows: [{ from: result.from, to: result.to }],
        };
      }
    } catch {
      // Try the next plausible context.
    }
  }

  return null;
}

function referencedParagraphSegment(
  gameId: number,
  key: string,
  spanText: string,
  contextText: string,
  paragraphIndex: number,
  spanIndex: number,
  move: HalfMove,
  beforeFen: string,
  newParagraph: boolean
): PreviewAnnotationSegment | null {
  const sanReferences = extractSanReferences(spanText);
  const squares = extractSquares(spanText);

  if (sanReferences.length === 0 && squares.length === 0) {
    return null;
  }

  const category = categoryForParagraph(contextText, sanReferences, squares);
  const candidateFens = unique([beforeFen, move.fenAfter, START_FEN]);
  const firstMovePreview = sanReferences[0]
    ? tryReferencedMove(sanReferences[0], candidateFens)
    : null;
  const sanDestinations = sanReferences
    .map(destinationFromSan)
    .filter((square): square is string => Boolean(square));
  const highlights = unique([
    ...(firstMovePreview?.highlights ?? []),
    ...squares,
    ...sanDestinations,
  ]).filter((square) => /^[a-h][1-8]$/.test(square));

  const item: PreviewItem = {
    id: `game-${String(gameId).padStart(2, "0")}-${key}-ref-${paragraphIndex + 1}-${spanIndex + 1}`,
    category,
    title: titleForCategory(category, sanReferences, highlights),
    description: descriptionForCategory(category, sanReferences, highlights),
    fen: firstMovePreview?.fen ?? move.fenAfter,
    highlights,
    arrows: firstMovePreview?.arrows,
  };

  return {
    type: "preview",
    original: spanText,
    text: modernizeParagraph(spanText),
    newParagraph,
    preview: {
      mode: "single",
      items: [item],
    },
  };
}

function playedMoveSegment(
  gameId: number,
  moveNumber: number,
  side: "w" | "b",
  move: HalfMove
): PreviewAnnotationSegment {
  const notation = formatMoveNotation(moveNumber, side, move.san);
  const gloss = getHalfMoveGloss(move);
  const highlights = [move.from, move.to].filter(Boolean);

  return {
    type: "preview",
    original: notation,
    text: "",
    notationGloss: gloss,
    preview: {
      mode: "single",
      items: [
        {
          id: `game-${String(gameId).padStart(2, "0")}-${moveNumber}${side}-played-move-1`,
          category: "played-move",
          title: `${notation} (${gloss})`,
          description: `The board after ${notation}.`,
          fen: move.fenAfter,
          highlights,
          arrows: move.from && move.to ? [{ from: move.from, to: move.to }] : undefined,
        },
      ],
    },
  };
}

function textSegmentsForSource(
  gameId: number,
  key: string,
  move: HalfMove,
  beforeFen: string
): AnnotationSegment[] {
  const paragraphs = move.explanation.source?.paragraphs ?? [];

  return paragraphs.flatMap((paragraph, paragraphIndex) => {
    const spans = referenceSpansForParagraph(paragraph);

    if (spans.length === 0) {
      return [
        {
          type: "text",
          original: paragraph,
          text: modernizeParagraph(paragraph),
          newParagraph: true,
        },
      ];
    }

    const segments: AnnotationSegment[] = [];
    let cursor = 0;

    spans.forEach((span, spanIndex) => {
      if (span.start > cursor) {
        const text = paragraph.slice(cursor, span.start);
        if (text.trim()) {
          segments.push({
            type: "text",
            original: text,
            text: modernizeParagraph(text),
            newParagraph: segments.length === 0,
          });
        }
      }

      const referencedSegment = referencedParagraphSegment(
        gameId,
        key,
        span.text,
        paragraph,
        paragraphIndex,
        spanIndex,
        move,
        beforeFen,
        segments.length === 0
      );

      if (referencedSegment) {
        segments.push(referencedSegment);
      }

      cursor = span.end;
    });

    if (cursor < paragraph.length) {
      const text = paragraph.slice(cursor);
      if (text.trim()) {
        segments.push({
          type: "text",
          original: text,
          text: modernizeParagraph(text),
          newParagraph: segments.length === 0,
        });
      }
    }

    return segments;
  });
}

function annotationForHalfMove(
  gameId: number,
  moveNumber: number,
  side: "w" | "b",
  move: HalfMove,
  beforeFen: string
): HalfMoveAnnotation {
  const key = `${moveNumber}${side}`;

  return {
    segments: [
      playedMoveSegment(gameId, moveNumber, side, move),
      ...textSegmentsForSource(gameId, key, move, beforeFen),
    ],
  };
}

function buildAnnotations(game: Game): GameAnnotations {
  const moves: MoveAnnotation[] = [];
  let beforeFen = START_FEN;

  for (const move of game.moves) {
    const annotation: MoveAnnotation = { moveNumber: move.moveNumber };

    if (move.white) {
      annotation.white = annotationForHalfMove(
        game.id,
        move.moveNumber,
        "w",
        move.white,
        beforeFen
      );
      beforeFen = move.white.fenAfter;
    }

    if (move.black) {
      annotation.black = annotationForHalfMove(
        game.id,
        move.moveNumber,
        "b",
        move.black,
        beforeFen
      );
      beforeFen = move.black.fenAfter;
    }

    moves.push(annotation);
  }

  return {
    gameId: game.id,
    moves,
  };
}

function main() {
  const game = readJson<Game>(GAME_PATH);
  if (game.id !== GAME_ID) {
    throw new Error(`Expected game id ${GAME_ID}, found ${game.id}`);
  }

  const annotations = buildAnnotations(game);
  writeJson(OUTPUT_PATH, annotations);
  console.log(`Game ${GAME_ID} baseline annotation written: ${OUTPUT_PATH}`);
}

main();
