/**
 * Populate annotation sourceRefs from the parsed book source paragraphs.
 *
 * Usage:
 *   npx tsx scripts/sync-source-refs.ts 1
 *   npx tsx scripts/sync-source-refs.ts 2
 *   npx tsx scripts/sync-source-refs.ts all
 */

import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import type {
  AnnotationSegment,
  Game,
  GameAnnotations,
  HalfMoveAnnotation,
  MoveExplanation,
  SourceRef,
} from "../src/types/game";
import { normalizeBookText } from "../src/lib/text";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, "../src/data/games");

const STOP_WORDS = new Set([
  "about",
  "after",
  "again",
  "also",
  "another",
  "because",
  "before",
  "being",
  "black",
  "board",
  "could",
  "does",
  "from",
  "have",
  "into",
  "move",
  "moves",
  "only",
  "over",
  "pawn",
  "piece",
  "pieces",
  "same",
  "than",
  "that",
  "their",
  "then",
  "there",
  "these",
  "this",
  "those",
  "when",
  "where",
  "which",
  "while",
  "white",
  "will",
  "with",
  "would",
]);

const WORD_NORMALIZATIONS: Record<string, string> = {
  centre: "center",
  centres: "centers",
  defence: "defense",
  defences: "defenses",
  favoured: "favored",
  judgement: "judgment",
  manoeuvre: "maneuver",
  manoeuvres: "maneuvers",
  monopolise: "monopolize",
  monopolising: "monopolizing",
};

const CHESS_TOKEN_REGEX =
  /(?:\d+\s*(?:\.{1,3}|\u2026)?\s*)?(?:O-O-O|O-O|[KQRBN]\s*[a-h]?\s*[1-8]?\s*x?\s*[a-h]\s*[1-8](?:\s*=\s*[QRBN])?[+#]?|[a-h]\s*x\s*[a-h]\s*[1-8](?:\s*=\s*[QRBN])?[+#]?|[a-h][1-8](?:[+#])?)/gi;

type AnchorMethod = "exact" | "token" | "word" | "ordered";

interface SourceRange extends SourceRef {
  method: AnchorMethod;
  score: number;
}

interface SourceOccurrence extends SourceRef {
  token: string;
}

interface SourceIndex {
  paragraphs: string[];
  sentenceRanges: SourceRef[];
  tokenOccurrences: SourceOccurrence[];
}

interface HalfRecord {
  key: string;
  annotation: HalfMoveAnnotation;
  explanation?: MoveExplanation;
}

interface SyncStats {
  gameId: number;
  previewSegments: number;
  anchoredPreviewSegments: number;
  methods: Record<AnchorMethod, number>;
}

function loadJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

function writeJson(filePath: string, value: unknown) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

function resolveGameIds(target: string): number[] {
  if (target === "all") {
    return fs
      .readdirSync(DATA_DIR)
      .map((file) => file.match(/^game-(\d+)\.annotation\.json$/)?.[1])
      .filter((id): id is string => Boolean(id))
      .map((id) => Number(id))
      .sort((a, b) => a - b);
  }

  const id = Number(target);
  if (!Number.isInteger(id) || id < 1) {
    throw new Error(`Invalid target "${target}". Use a game number or "all".`);
  }
  return [id];
}

function gamePaths(gameId: number) {
  const id = String(gameId).padStart(2, "0");
  return {
    gamePath: path.join(DATA_DIR, `game-${id}.json`),
    annotationPath: path.join(DATA_DIR, `game-${id}.annotation.json`),
  };
}

function collectHalfRecords(game: Game, annotations: GameAnnotations): HalfRecord[] {
  const records: HalfRecord[] = [];

  if (annotations.opening) {
    records.push({
      key: "opening",
      annotation: annotations.opening,
      explanation: game.opening,
    });
  }

  for (const moveAnnotation of annotations.moves) {
    const move = game.moves.find((candidate) => candidate.moveNumber === moveAnnotation.moveNumber);

    if (moveAnnotation.white) {
      records.push({
        key: `${moveAnnotation.moveNumber}w`,
        annotation: moveAnnotation.white,
        explanation: move?.white?.explanation,
      });
    }

    if (moveAnnotation.black) {
      records.push({
        key: `${moveAnnotation.moveNumber}b`,
        annotation: moveAnnotation.black,
        explanation: move?.black?.explanation,
      });
    }
  }

  return records;
}

function canonicalWord(word: string) {
  const clean = word
    .toLowerCase()
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]/g, "");

  return WORD_NORMALIZATIONS[clean] ?? clean;
}

function wordSet(text: string): Set<string> {
  const words = normalizeBookText(text).match(/[A-Za-z0-9]+(?:['\u2019][A-Za-z0-9]+)?/g) ?? [];
  return new Set(
    words
      .map(canonicalWord)
      .filter((word) => word.length > 2 && !STOP_WORDS.has(word))
  );
}

function canonicalChessToken(raw: string): string | null {
  const token = raw
    .replace(/0-0/gi, "O-O")
    .replace(/^\s*\d+\s*(?:\.{1,3}|\u2026)?\s*/g, "")
    .replace(/\s+/g, "")
    .replace(/[?!]+$/g, "")
    .replace(/[+#]+$/g, "")
    .toLowerCase();

  if (
    /^o-o(?:-o)?$/.test(token) ||
    /^[kqrbn]?[a-h]?[1-8]?x?[a-h][1-8](?:=[qrbn])?$/.test(token) ||
    /^[a-h][1-8]$/.test(token)
  ) {
    return token;
  }

  return null;
}

function chessTokens(text: string): Set<string> {
  const tokens = new Set<string>();

  for (const match of normalizeBookText(text).matchAll(CHESS_TOKEN_REGEX)) {
    const token = canonicalChessToken(match[0]);
    if (token) {
      tokens.add(token);
    }
  }

  return tokens;
}

function segmentSearchText(segment: AnnotationSegment) {
  if (segment.type === "preview") {
    return [
      segment.original,
      segment.text,
      ...segment.preview.items.flatMap((item) => [item.title, item.description]),
    ].join(" ");
  }

  return `${segment.original} ${segment.text}`;
}

function stripLeadingMoveLabel(text: string) {
  return text.replace(/^\s*\d+\.(?:\.\.)?\s*[A-Za-z0-9+#=x-]+\.\s*/, "");
}

function sentenceRanges(paragraph: string, paragraphIndex: number): SourceRef[] {
  const ranges: SourceRef[] = [];
  const regex = /[^.!?]+(?:[.!?]+|$)/g;

  for (const match of paragraph.matchAll(regex)) {
    const rawStart = match.index ?? 0;
    const rawEnd = rawStart + match[0].length;
    const range = trimRange(paragraph, {
      paragraphIndex,
      start: rawStart,
      end: rawEnd,
    });

    if (range) {
      ranges.push(range);
    }
  }

  if (ranges.length === 0 && paragraph.trim().length > 0) {
    const range = trimRange(paragraph, {
      paragraphIndex,
      start: 0,
      end: paragraph.length,
    });
    if (range) {
      ranges.push(range);
    }
  }

  return ranges;
}

function buildSourceIndex(explanation?: MoveExplanation): SourceIndex {
  const paragraphs = (explanation?.source?.paragraphs ?? []).map(normalizeBookText);
  const sentenceRangesList: SourceRef[] = [];
  const tokenOccurrences: SourceOccurrence[] = [];

  paragraphs.forEach((paragraph, paragraphIndex) => {
    sentenceRangesList.push(...sentenceRanges(paragraph, paragraphIndex));

    for (const match of paragraph.matchAll(CHESS_TOKEN_REGEX)) {
      const token = canonicalChessToken(match[0]);
      if (!token) {
        continue;
      }

      tokenOccurrences.push({
        token,
        paragraphIndex,
        start: match.index ?? 0,
        end: (match.index ?? 0) + match[0].length,
      });
    }
  });

  return {
    paragraphs,
    sentenceRanges: sentenceRangesList,
    tokenOccurrences,
  };
}

function trimRange(paragraph: string, ref: SourceRef): SourceRef | null {
  let start = ref.start;
  let end = ref.end;

  while (start < end && /\s/.test(paragraph[start])) {
    start++;
  }
  while (end > start && /\s/.test(paragraph[end - 1])) {
    end--;
  }

  if (start >= end) {
    return null;
  }

  return { paragraphIndex: ref.paragraphIndex, start, end };
}

function isOverlap(a: SourceRef, b: SourceRef) {
  return a.paragraphIndex === b.paragraphIndex && a.start < b.end && b.start < a.end;
}

function hasOverlap(ref: SourceRef, used: Map<number, SourceRef[]>) {
  return (used.get(ref.paragraphIndex) ?? []).some((candidate) => isOverlap(ref, candidate));
}

function markUsed(ref: SourceRef, used: Map<number, SourceRef[]>) {
  const refs = used.get(ref.paragraphIndex) ?? [];
  refs.push(ref);
  refs.sort((a, b) => a.start - b.start);
  used.set(ref.paragraphIndex, refs);
}

function findExactRange(segment: AnnotationSegment, source: SourceIndex, used: Map<number, SourceRef[]>): SourceRange | null {
  const needles = [
    normalizeBookText(segment.original).trim(),
    stripLeadingMoveLabel(normalizeBookText(segment.original)).trim(),
  ].filter((needle, index, all) => needle.length > 0 && all.indexOf(needle) === index);

  for (const needle of needles) {
    for (let paragraphIndex = 0; paragraphIndex < source.paragraphs.length; paragraphIndex++) {
      const paragraph = source.paragraphs[paragraphIndex];
      const start = paragraph.indexOf(needle);

      if (start === -1) {
        continue;
      }

      const ref = { paragraphIndex, start, end: start + needle.length };
      if (!hasOverlap(ref, used)) {
        return { ...ref, method: "exact", score: 1 };
      }
    }
  }

  return null;
}

function findTokenRange(segment: AnnotationSegment, source: SourceIndex, used: Map<number, SourceRef[]>): SourceRange | null {
  const tokens = chessTokens(segmentSearchText(segment));

  if (tokens.size === 0) {
    return null;
  }

  const candidates: SourceRange[] = [];

  for (let paragraphIndex = 0; paragraphIndex < source.paragraphs.length; paragraphIndex++) {
    const occurrences = source.tokenOccurrences
      .filter((occurrence) => occurrence.paragraphIndex === paragraphIndex && tokens.has(occurrence.token))
      .filter((occurrence) => !hasOverlap(occurrence, used))
      .sort((a, b) => a.start - b.start);

    if (occurrences.length === 0) {
      continue;
    }

    const matchedTokens = new Set(occurrences.map((occurrence) => occurrence.token));
    const start = Math.min(...occurrences.map((occurrence) => occurrence.start));
    const end = Math.max(...occurrences.map((occurrence) => occurrence.end));
    const ref = trimRange(source.paragraphs[paragraphIndex], { paragraphIndex, start, end });

    if (!ref || hasOverlap(ref, used)) {
      continue;
    }

    candidates.push({
      ...ref,
      method: "token",
      score: matchedTokens.size / tokens.size,
    });
  }

  return candidates.sort((a, b) => b.score - a.score || (a.end - a.start) - (b.end - b.start))[0] ?? null;
}

function findWordRange(segment: AnnotationSegment, source: SourceIndex, used: Map<number, SourceRef[]>): SourceRange | null {
  const segmentWords = wordSet(segmentSearchText(segment));

  if (segmentWords.size === 0) {
    return null;
  }

  const candidates: SourceRange[] = [];

  for (const range of source.sentenceRanges) {
    if (hasOverlap(range, used)) {
      continue;
    }

    const text = source.paragraphs[range.paragraphIndex].slice(range.start, range.end);
    const sourceWords = wordSet(text);
    let overlap = 0;

    segmentWords.forEach((word) => {
      if (sourceWords.has(word)) {
        overlap++;
      }
    });

    const score = overlap / segmentWords.size;
    if (score > 0) {
      candidates.push({ ...range, method: "word", score });
    }
  }

  return candidates.sort((a, b) => b.score - a.score || (a.end - a.start) - (b.end - b.start))[0] ?? null;
}

function findOrderedRange(source: SourceIndex, used: Map<number, SourceRef[]>): SourceRange | null {
  const range = source.sentenceRanges.find((candidate) => !hasOverlap(candidate, used));
  return range ? { ...range, method: "ordered", score: 0 } : null;
}

function findSourceRange(segment: AnnotationSegment, source: SourceIndex, used: Map<number, SourceRef[]>): SourceRange | null {
  return (
    findExactRange(segment, source, used) ??
    findTokenRange(segment, source, used) ??
    findWordRange(segment, source, used) ??
    findOrderedRange(source, used)
  );
}

function syncHalf(record: HalfRecord, stats: SyncStats) {
  const source = buildSourceIndex(record.explanation);
  const used = new Map<number, SourceRef[]>();

  for (const segment of record.annotation.segments) {
    delete segment.sourceRefs;

    if (segment.type !== "preview" || source.paragraphs.length === 0) {
      continue;
    }

    stats.previewSegments++;
    const range = findSourceRange(segment, source, used);

    if (!range) {
      continue;
    }

    segment.sourceRefs = [
      {
        paragraphIndex: range.paragraphIndex,
        start: range.start,
        end: range.end,
      },
    ];

    if ((segment.preview.items[0]?.category as string) !== "played-move") {
      markUsed(range, used);
    }

    stats.anchoredPreviewSegments++;
    stats.methods[range.method]++;
  }
}

function syncGame(gameId: number): SyncStats {
  const { gamePath, annotationPath } = gamePaths(gameId);
  const game = loadJson<Game>(gamePath);
  const annotations = loadJson<GameAnnotations>(annotationPath);
  const stats: SyncStats = {
    gameId,
    previewSegments: 0,
    anchoredPreviewSegments: 0,
    methods: {
      exact: 0,
      token: 0,
      word: 0,
      ordered: 0,
    },
  };

  for (const record of collectHalfRecords(game, annotations)) {
    syncHalf(record, stats);
  }

  writeJson(annotationPath, annotations);
  return stats;
}

function main() {
  const target = process.argv[2];

  if (!target) {
    console.error("Usage: npx tsx scripts/sync-source-refs.ts <gameNumber|all>");
    process.exit(2);
  }

  const stats = resolveGameIds(target).map(syncGame);

  for (const stat of stats) {
    console.log(
      `game ${stat.gameId}: ${stat.anchoredPreviewSegments}/${stat.previewSegments} preview segments anchored ` +
        `(exact ${stat.methods.exact}, token ${stat.methods.token}, word ${stat.methods.word}, ordered ${stat.methods.ordered})`
    );
  }
}

main();
