import { Chess } from "chess.js";
import type { AnnotationSegment, Game, GameAnnotations, HalfMoveAnnotation, PreviewCategory, PreviewItem, PreviewPosition } from "../../src/types/game";
import { getHalfMoveGloss } from "../../src/lib/chessNotation";
import { normalizeBookText } from "../../src/lib/text";
import { annotationRecords, replayGame, resolvePosition, sourceHash } from "./annotation-engine";
import { validateAnnotation } from "../validate-annotation";

export interface BoardSpec {
  title: string;
  description: string;
  category?: PreviewCategory;
  at?: number | PreviewPosition;
  highlights?: string[];
  arrows?: [string, string][];
}
export interface LineSpec {
  line: string;
  at?: number;
  /** Only explicitly stated moves establishing this branch. */
  prefix?: string;
  captions: string[];
  hypothetical?: { turn: "w" | "b"; moveNumber: number; reason: string };
  category?: "alternative-move" | "variation-step";
  label?: string;
}
export interface PassageSpec {
  text: string;
  /** Exact unique ending phrase, or explicit exclusive character offset. */
  until?: string | number;
  show?: BoardSpec | LineSpec | (BoardSpec | LineSpec)[];
}
export type ParagraphSpec = string | PassageSpec | PassageSpec[];
export interface GameDraft {
  sourceHash: string;
  halves: Record<string, ParagraphSpec[]>;
}

function records(game: Game) {
  return annotationRecords(game, { gameId: game.id, moves: [] });
}

/** Pins both the text and its played-move context before an editor starts work. */
export function draftSourceHash(game: Game): string {
  return sourceHash([String(game.id), ...records(game).map((record) => {
    const match = record.key.match(/^(\d+)([wb])$/);
    const move = match ? game.moves.find((move) => move.moveNumber === Number(match[1])) : undefined;
    const san = match ? move?.[match[2] === "w" ? "white" : "black"]?.san : "opening";
    return JSON.stringify([record.key, san, record.explanation?.source?.paragraphs.map(normalizeBookText)]);
  })]);
}

function moves(text: string): string[] {
  return text.trim() ? text.trim().split(/\s+/) : [];
}

function compileBoards(specs: PassageSpec["show"], ply: number, positions: string[], idPrefix: string): PreviewItem[] {
  const items: PreviewItem[] = [];
  for (const spec of specs ? Array.isArray(specs) ? specs : [specs] : []) {
    if ("line" in spec) {
      const sans = moves(spec.line);
      const prefix = moves(spec.prefix ?? "");
      if (!sans.length || spec.captions.length !== sans.length) throw new Error(`${idPrefix}: every line move needs one caption`);
      const recipe: Extract<PreviewPosition, { kind: "line" }> = {
        kind: "line", ply: spec.at ?? ply, moves: prefix,
        ...(spec.hypothetical ? { hypothetical: { ...spec.hypothetical, afterMoves: prefix.length } } : {}),
      };
      for (const [index, san] of sans.entries()) {
        const chess = new Chess(resolvePosition(recipe, positions));
        const number = chess.fen().split(" ")[5];
        const turn = chess.turn();
        const move = chess.move(san);
        recipe.moves = [...recipe.moves, move.san];
        const gloss = getHalfMoveGloss({ ...move, isCheck: chess.isCheck(), isCheckmate: chess.isCheckmate(),
          isCastle: move.isKingsideCastle() ? "kingside" : move.isQueensideCastle() ? "queenside" : null });
        items.push({
          id: "", category: spec.category ?? "variation-step",
          title: `${spec.label ? `${spec.label}: ` : ""}${number}${turn === "w" ? "." : "..."}${move.san} (${gloss})`,
          description: spec.captions[index], fen: chess.fen(),
          position: structuredClone(recipe), highlights: [move.from, move.to], arrows: [{ from: move.from, to: move.to }],
        });
      }
    } else {
      const position: PreviewPosition = typeof spec.at === "object" ? spec.at : { kind: "game", ply: spec.at ?? ply };
      items.push({ id: "", category: spec.category ?? "piece-action", title: spec.title, description: spec.description,
        position, fen: resolvePosition(position, positions), highlights: spec.highlights ?? [],
        arrows: (spec.arrows ?? []).map(([from, to]) => ({ from, to })),
      });
    }
  }
  return items.map((item, index) => ({ ...item, id: `${idPrefix}-b${index}` }));
}

export function authorGame(game: Game, draft: GameDraft): GameAnnotations {
  if (draft.sourceHash !== draftSourceHash(game)) throw new Error("Draft source changed: review passages and move context before updating its sourceHash");
  const positions = replayGame(game);
  const expected = records(game);
  for (const key of Object.keys(draft.halves)) if (!expected.some((record) => record.key === key)) throw new Error(`Unknown draft half ${key}`);
  const compiled = new Map<string, HalfMoveAnnotation>();
  for (const record of expected) {
    const paragraphs = record.explanation?.source?.paragraphs.map(normalizeBookText);
    if (!paragraphs) throw new Error(`${record.key}: missing parsed source`);
    const authored = draft.halves[record.key];
    if (!authored || authored.length !== paragraphs.length) throw new Error(`${record.key}: expected ${paragraphs.length} paragraph entries, got ${authored?.length ?? "none"}`);
    const match = record.key.match(/^(\d+)([wb])$/);
    const ply = match ? Math.min((Number(match[1]) - 1) * 2 + (match[2] === "w" ? 1 : 2), positions.length - 1) : 0;
    const segments: AnnotationSegment[] = [];
    paragraphs.forEach((paragraph, paragraphIndex) => {
      const spec = authored[paragraphIndex];
      const parts: PassageSpec[] = typeof spec === "string" ? [{ text: spec }] : Array.isArray(spec) ? spec : [spec];
      let start = 0;
      parts.forEach((part, partIndex) => {
        let end = paragraph.length;
        if (typeof part.until === "number") end = part.until;
        else if (typeof part.until === "string") {
          const first = paragraph.indexOf(part.until, start);
          if (!part.until.length || first < 0 || paragraph.indexOf(part.until, first + 1) !== -1) throw new Error(`${record.key} paragraph ${paragraphIndex}: boundary quote missing or ambiguous`);
          end = first + part.until.length;
        } else if (partIndex !== parts.length - 1) throw new Error(`${record.key}: nonfinal passage needs an exact boundary`);
        if (!Number.isInteger(end) || end <= start || end > paragraph.length) throw new Error(`${record.key}: invalid passage boundary ${end}`);
        const base = { original: paragraph.slice(start, end), text: part.text,
          sourceRefs: [{ paragraphIndex, start, end }],
          ...(paragraphIndex > 0 && partIndex === 0 ? { newParagraph: true } : {}),
        };
        let items: PreviewItem[];
        try {
          items = compileBoards(part.show, ply, positions, `game-${String(game.id).padStart(2, "0")}-${record.key}-p${paragraphIndex}-s${partIndex}`);
        } catch (error) { throw new Error(`${record.key} paragraph ${paragraphIndex} passage ${partIndex}: ${String(error)}`); }
        segments.push(items.length ? { ...base, type: "preview", preview: { mode: items.length === 1 ? "single" : "stack", items } } : { ...base, type: "text" });
        start = end;
      });
      if (start !== paragraph.length) throw new Error(`${record.key}: paragraph ${paragraphIndex} is not fully covered`);
    });
    compiled.set(record.key, { sourceHash: sourceHash(paragraphs), segments });
  }
  const annotation: GameAnnotations = { gameId: game.id,
    ...(game.opening ? { opening: compiled.get("opening") } : {}),
    moves: game.moves.map((move) => ({ moveNumber: move.moveNumber,
      ...(move.white ? { white: compiled.get(`${move.moveNumber}w`) } : {}),
      ...(move.black ? { black: compiled.get(`${move.moveNumber}b`) } : {}),
    })),
  };
  const errors = validateAnnotation(game, annotation).filter((issue) => issue.level === "error");
  if (errors.length) throw new Error(errors.map((issue) => `${issue.half} ${issue.segment ?? ""} ${issue.item ?? ""}: ${issue.message}`).join("\n"));
  return annotation;
}
