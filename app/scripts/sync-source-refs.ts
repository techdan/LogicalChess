/** Fill missing sourceRefs from unique exact book quotes. Never guess or replace reviewed links. */
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import type { Game, GameAnnotations, HalfMoveAnnotation, MoveExplanation, SourceRef } from "../src/types/game";
import { normalizeBookText } from "../src/lib/text";

const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "../src/data/games");

function validRef(ref: SourceRef, paragraphs: string[]): boolean {
  return Number.isInteger(ref.paragraphIndex) && Number.isInteger(ref.start) &&
    Number.isInteger(ref.end) && ref.start >= 0 && ref.end > ref.start &&
    ref.end <= (paragraphs[ref.paragraphIndex]?.length ?? 0);
}

/** Repeated quotes require an editor to choose an occurrence, even if one is already used. */
export function findExactSourceRef(quote: string, paragraphs: string[]): SourceRef | null {
  const needle = normalizeBookText(quote);
  if (!needle.trim()) return null;
  const matches: SourceRef[] = [];
  paragraphs.forEach((raw, paragraphIndex) => {
    const paragraph = normalizeBookText(raw);
    let start = paragraph.indexOf(needle);
    while (start !== -1) {
      matches.push({ paragraphIndex, start, end: start + needle.length });
      start = paragraph.indexOf(needle, start + 1);
    }
  });
  return matches.length === 1 ? matches[0] : null;
}

export function syncHalf(annotation: HalfMoveAnnotation, explanation?: MoveExplanation) {
  const paragraphs = (explanation?.source?.paragraphs ?? []).map(normalizeBookText);
  const unresolved: number[] = [];
  let added = 0;
  let preserved = 0;
  annotation.segments.forEach((segment, index) => {
    if (segment.sourceRefs?.length) {
      // Never replace a stale editorial choice with a guessed match.
      const ref = segment.sourceRefs[0];
      if (segment.sourceRefs.length === 1 && validRef(ref, paragraphs) &&
          segment.original === paragraphs[ref.paragraphIndex].slice(ref.start, ref.end)) preserved++;
      else unresolved.push(index);
      return;
    }
    const ref = findExactSourceRef(segment.original, paragraphs);
    if (!ref) {
      unresolved.push(index);
      return;
    }
    segment.sourceRefs = [ref];
    added++;
  });
  return { added, preserved, unresolved };
}

function prepareGame(gameId: number) {
  const id = String(gameId).padStart(2, "0");
  const annotationPath = path.join(DATA_DIR, `game-${id}.annotation.json`);
  const game: Game = JSON.parse(fs.readFileSync(path.join(DATA_DIR, `game-${id}.json`), "utf8"));
  const annotations: GameAnnotations = JSON.parse(fs.readFileSync(annotationPath, "utf8"));
  const unresolved: string[] = [];
  let added = 0;
  let preserved = 0;
  function visit(label: string, annotation?: HalfMoveAnnotation, explanation?: MoveExplanation) {
    if (!annotation) return;
    const result = syncHalf(annotation, explanation);
    added += result.added;
    preserved += result.preserved;
    unresolved.push(...result.unresolved.map((index) => `${label} segment ${index}`));
  }
  visit("opening", annotations.opening, game.opening);
  for (const move of annotations.moves) {
    const source = game.moves.find((candidate) => candidate.moveNumber === move.moveNumber);
    visit(`${move.moveNumber}w`, move.white, source?.white?.explanation);
    visit(`${move.moveNumber}b`, move.black, source?.black?.explanation);
  }
  return { gameId, annotationPath, annotations, unresolved, added, preserved };
}

function main() {
  const target = process.argv[2];
  const checkOnly = process.argv.includes("--check");
  if (!target || (target !== "all" && !/^[1-9]\d*$/.test(target))) {
    throw new Error("Usage: npx tsx scripts/sync-source-refs.ts <gameNumber|all> [--check]");
  }
  const ids = target === "all"
    ? fs.readdirSync(DATA_DIR).flatMap((file) => {
        const match = file.match(/^game-(\d+)\.annotation\.json$/);
        return match ? [Number(match[1])] : [];
      }).sort((a, b) => a - b)
    : [Number(target)];
  const results = ids.map(prepareGame);
  for (const result of results) {
    console.log(`game ${result.gameId}: ${result.preserved} preserved, ${result.added} exact matches, ${result.unresolved.length} unresolved`);
    for (const location of result.unresolved) {
      console.error(`  ${location}: select an exact source range; quote is missing/ambiguous or existing offsets are invalid.`);
    }
  }
  // Resolve the whole request before writing any files. Game 1 remains locked.
  if (results.some((result) => result.unresolved.length > 0)) {
    console.error("No files written. Resolve the listed source ranges and rerun.");
    process.exitCode = 1;
    return;
  }
  if (checkOnly) return;
  if (results.some((result) => result.gameId === 1 && result.added > 0)) {
    throw new Error("Game 1 is locked. No files written.");
  }
  for (const result of results) {
    if (result.added === 0) continue;
    fs.writeFileSync(result.annotationPath, `${JSON.stringify(result.annotations, null, 2)}\n`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
