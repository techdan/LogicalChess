import { createHash } from "node:crypto";
import { Chess, type Square } from "chess.js";
import { normalizeBookText } from "../../src/lib/text";
import type { Game, GameAnnotations, HalfMoveAnnotation, MoveExplanation, PreviewPosition } from "../../src/types/game";

export function sourceHash(paragraphs: string[]): string {
  return createHash("sha256").update(JSON.stringify(paragraphs.map(normalizeBookText))).digest("hex");
}

export function replayGame(game: Game): string[] {
  const chess = new Chess();
  const positions = [chess.fen()];
  for (const move of game.moves) for (const half of [move.white, move.black]) {
    if (!half || half.san === "Resigns") continue;
    chess.move(half.san);
    if (chess.fen() !== half.fenAfter) throw new Error(`Game ${game.id}: stored position disagrees with replay at ${move.moveNumber} ${half.san}`);
    positions.push(chess.fen());
  }
  return positions;
}

export function resolvePosition(position: PreviewPosition, gamePositions: string[]): string {
  if (position.kind === "diagram") {
    if (!position.reason.trim()) throw new Error("Abstract diagram needs a teaching reason");
    const chess = new Chess();
    chess.clear();
    const occupied = new Set<string>();
    for (const piece of position.pieces) {
      if (!/^[a-h][1-8]$/.test(piece.square) || occupied.has(piece.square)) throw new Error("Invalid or duplicate diagram square");
      if (!chess.put({ type: piece.type, color: piece.color }, piece.square as Square)) throw new Error("Invalid diagram piece");
      occupied.add(piece.square);
    }
    return new Chess(chess.fen()).fen();
  }
  if (!Number.isInteger(position.ply) || !gamePositions[position.ply]) throw new Error(`Invalid game ply ${position.ply}`);
  if (position.kind === "game") return gamePositions[position.ply];
  let chess = new Chess(gamePositions[position.ply]);
  const switchAfter = position.hypothetical?.afterMoves ?? 0;
  if (!Number.isInteger(switchAfter) || switchAfter < 0 || switchAfter > position.moves.length) throw new Error("Invalid hypothetical boundary");
  for (let index = 0; index <= position.moves.length; index++) {
    if (position.hypothetical && index === switchAfter) {
      const { turn, moveNumber, reason } = position.hypothetical;
      if (!reason.trim() || !["w", "b"].includes(turn) || !Number.isInteger(moveNumber) || moveNumber < 1) throw new Error("Invalid hypothetical anchor");
      const fields = chess.fen().split(" ");
      fields[1] = turn;
      fields[3] = "-"; // An omitted reply cannot grant en-passant rights.
      fields[5] = String(moveNumber);
      chess = new Chess(fields.join(" "));
    }
    if (index < position.moves.length) chess.move(position.moves[index]);
  }
  return chess.fen();
}

export function annotationRecords(game: Game, annotation: GameAnnotations) {
  const records: { key: string; annotation?: HalfMoveAnnotation; explanation?: MoveExplanation }[] = [];
  if (game.opening || annotation.opening) records.push({ key: "opening", annotation: annotation.opening, explanation: game.opening });
  for (const move of game.moves) {
    const record = annotation.moves.find((candidate) => candidate.moveNumber === move.moveNumber);
    for (const color of ["white", "black"] as const) if (move[color]) {
      records.push({ key: `${move.moveNumber}${color[0]}`, annotation: record?.[color], explanation: move[color]?.explanation });
    }
  }
  return records;
}

/** Validate source identity, complete ordered coverage, and board provenance. */
export function validateSourceFirst(game: Game, annotation: GameAnnotations): string[] {
  const issues: string[] = [];
  let positions: string[];
  try { positions = replayGame(game); } catch (error) { return [String(error)]; }
  const ids = new Set<string>();
  for (const record of annotationRecords(game, annotation)) {
    const half = record.annotation;
    if (!Array.isArray(record.explanation?.source?.paragraphs)) {
      issues.push(`${record.key}: missing parsed source paragraphs`); continue;
    }
    const paragraphs = record.explanation.source.paragraphs.map(normalizeBookText);
    if (!half) { issues.push(`${record.key}: missing annotation`); continue; }
    if (half.sourceHash !== sourceHash(paragraphs)) issues.push(`${record.key}: source changed or sourceHash missing; review anchors before compiling`);
    const cursors = paragraphs.map(() => 0);
    let lastParagraph = -1;
    half.segments.forEach((segment, index) => {
      const label = `${record.key} segment ${index}`;
      const ref = segment.sourceRefs?.[0];
      if (segment.sourceRefs?.length !== 1 || !ref) { issues.push(`${label}: select one exact source range`); return; }
      const paragraph = paragraphs[ref.paragraphIndex];
      if (paragraph === undefined || !Number.isInteger(ref.paragraphIndex) || !Number.isInteger(ref.start) || !Number.isInteger(ref.end) || ref.start < 0 || ref.end <= ref.start || ref.end > paragraph.length) {
        issues.push(`${label}: invalid source range`); return;
      }
      if (ref.paragraphIndex < lastParagraph || ref.start !== cursors[ref.paragraphIndex]) issues.push(`${label}: source gap, overlap, or out-of-order range`);
      const startsParagraph = ref.paragraphIndex !== lastParagraph;
      if (Boolean(segment.newParagraph) !== (startsParagraph && index > 0)) issues.push(`${label}: paragraph break disagrees with source`);
      if (segment.original !== paragraph.slice(ref.start, ref.end)) issues.push(`${label}: original is not the exact selected source`);
      if (!segment.text.trim()) issues.push(`${label}: source content has no modern explanation`);
      cursors[ref.paragraphIndex] = ref.end;
      lastParagraph = ref.paragraphIndex;
      if (segment.type !== "preview") return;
      for (const item of segment.preview.items) {
        if (ids.has(item.id)) issues.push(`${label}: duplicate preview id ${item.id}`);
        ids.add(item.id);
        if (!item.position) { issues.push(`${label}: preview lacks a position recipe`); continue; }
        try {
          if (resolvePosition(item.position, positions) !== item.fen) issues.push(`${label}: ${item.id} FEN does not match deterministic replay`);
        } catch (error) { issues.push(`${label}: ${item.id}: ${String(error)}`); }
      }
    });
    paragraphs.forEach((paragraph, index) => {
      if (cursors[index] !== paragraph.length) issues.push(`${record.key}: paragraph ${index} is not fully covered`);
    });
  }
  return issues;
}
