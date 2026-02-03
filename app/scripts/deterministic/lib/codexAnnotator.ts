import { Chess, Square } from "chess.js";
import {
  Game,
  MoveExplanation,
  AnnotationSegment,
  BoardVisualization,
  GameAnnotations,
  HalfMoveAnnotation,
  MoveAnnotation,
} from "../../../src/types/game";

type Side = "w" | "b";

export type AnnotateMode = "fill-missing" | "overwrite";

export interface AnnotateOptions {
  mode?: AnnotateMode;
}

export interface AnnotateStats {
  halfMoves: number;
  annotatedHalfMoves: number;
  clickableSegments: number;
  missingTextSegments: number;
}

interface HalfMoveContext {
  key: string; // e.g., "5w"
  moveNumber: number;
  side: Side;
  san: string;
  from: string;
  to: string;
  beforeFen: string;
  afterFen: string;
  explanation: MoveExplanation;
}

interface MoveReferenceMatch {
  type: "move";
  start: number;
  end: number;
  raw: string;
  moveNumber: number;
  side: Side;
  sanToken: string;
}

interface BareSanCandidateMatch {
  type: "bare";
  start: number;
  end: number;
  raw: string;
  sanToken: string;
}

interface SquareReferenceMatch {
  type: "square";
  start: number;
  end: number;
  raw: string;
  square: string;
}

type ReferenceMatch = MoveReferenceMatch | SquareReferenceMatch;

interface RangeLike {
  start: number;
  end: number;
}

interface AttackCandidate {
  from: string;
  to: string;
  color: Side;
  piece: string;
}

const INITIAL_FEN = new Chess().fen();
const CONTEXT_WINDOW_CHARS = 96;

const PIECE_HINT_RULES: Array<{ pattern: RegExp; pieces: string[] }> = [
  { pattern: /\bbishop(s)?\b/i, pieces: ["b"] },
  { pattern: /\bknight(s)?\b/i, pieces: ["n"] },
  { pattern: /\brook(s)?\b/i, pieces: ["r"] },
  { pattern: /\bqueen(s)?\b/i, pieces: ["q"] },
  { pattern: /\bking(s)?\b/i, pieces: ["k"] },
  { pattern: /\bpawn(s)?\b/i, pieces: ["p"] },
  { pattern: /\bpiece(s)?\b/i, pieces: ["p", "n", "b", "r", "q", "k"] },
];

const GENERIC_CONTEXT_CUES =
  /\b(attack|attacks|attacked|attacking|pressure|pressures|pressured|threat|threatens|threatened|aim|aims|aimed|target|targets|targeted|strike|strikes|struck|hit|hits|defend|defends|defended|guard|guards|guarded|cover|covers|covered|control|controls|controlled|pin|pins|pinned|fork|forks|forked|skewer|skewers|skewered|range|line|diagonal|file|rank|straight|lead|leads|leading)\b/i;

const RANGE_CONTEXT_CUES =
  /\b(range|scope|reach|reaches|reaching|extended|extends|increase|increased|open|opened|line|diagonal|file|rank|longer|lengthened|clear|cleared)\b/i;

function extendEndForCheckMarkers(paragraph: string, end: number): number {
  const next = paragraph[end];
  return next === "+" || next === "#" ? end + 1 : end;
}

function parseFenMeta(fen: string): { moveNumber: number; side: Side } {
  const parts = fen.split(" ");
  const turn = parts[1] === "b" ? "b" : "w";
  const fullMove = Number(parts[5] ?? "1");
  return { moveNumber: Number.isFinite(fullMove) ? fullMove : 1, side: turn };
}

function normalizeSanToken(token: string): string {
  return token
    .replace(/\u2026/g, "...")
    .replace(/\s+/g, "")
    .replace(/[.,;:]+$/g, "")
    .trim();
}

function simplifyForCodex(text: string): string {
  // Keep meaning intact, but normalize spaced SAN like "N c3" -> "Nc3".
  return text
    .replace(/\b([KQRBN])\s+([a-h][1-8])\b/g, "$1$2")
    .replace(/\b([a-h])\s*x\s*([a-h][1-8])\b/gi, "$1x$2")
    .replace(/\u2026/g, "...");
}

function buildHalfMoveContexts(game: Game): {
  contexts: HalfMoveContext[];
  byKey: Map<string, HalfMoveContext>;
  beforeByKey: Map<string, string>;
} {
  const chess = new Chess();
  const contexts: HalfMoveContext[] = [];
  const byKey = new Map<string, HalfMoveContext>();
  const beforeByKey = new Map<string, string>();

  for (const move of game.moves) {
    if (move.white) {
      const key = `${move.moveNumber}w`;
      const beforeFen = chess.fen();
      beforeByKey.set(key, beforeFen);
      const result =
        move.white.san === "Resigns" ? null : chess.move(move.white.san);
      const ctx: HalfMoveContext = {
        key,
        moveNumber: move.moveNumber,
        side: "w",
        san: move.white.san,
        from: result?.from ?? "",
        to: result?.to ?? "",
        beforeFen,
        afterFen: chess.fen(),
        explanation: move.white.explanation,
      };
      contexts.push(ctx);
      byKey.set(key, ctx);
    }

    if (move.black) {
      const key = `${move.moveNumber}b`;
      const beforeFen = chess.fen();
      beforeByKey.set(key, beforeFen);
      const result =
        move.black.san === "Resigns" ? null : chess.move(move.black.san);
      const ctx: HalfMoveContext = {
        key,
        moveNumber: move.moveNumber,
        side: "b",
        san: move.black.san,
        from: result?.from ?? "",
        to: result?.to ?? "",
        beforeFen,
        afterFen: chess.fen(),
        explanation: move.black.explanation,
      };
      contexts.push(ctx);
      byKey.set(key, ctx);
    }
  }

  return { contexts, byKey, beforeByKey };
}

function getMoveContext(
  moveNumber: number,
  side: Side,
  byKey: Map<string, HalfMoveContext>
): HalfMoveContext | undefined {
  return byKey.get(`${moveNumber}${side}`);
}

function positionBeforeMove(
  moveNumber: number,
  side: Side,
  beforeByKey: Map<string, string>
): string | undefined {
  return beforeByKey.get(`${moveNumber}${side}`);
}

function resolveMoveReference(
  ref: MoveReferenceMatch,
  current: HalfMoveContext,
  byKey: Map<string, HalfMoveContext>,
  beforeByKey: Map<string, string>
): { fen: string; from?: string; to?: string } {
  const mainline = getMoveContext(ref.moveNumber, ref.side, byKey);
  if (mainline && normalizeSanToken(mainline.san) === ref.sanToken) {
    return { fen: mainline.afterFen, from: mainline.from, to: mainline.to };
  }

  const beforeFen =
    positionBeforeMove(ref.moveNumber, ref.side, beforeByKey) ?? current.beforeFen;
  const chess = new Chess(beforeFen);
  try {
    const attempted = chess.move(ref.sanToken, { strict: false });
    if (attempted) {
      return { fen: chess.fen(), from: attempted.from, to: attempted.to };
    }
  } catch {
    // Some references are illustrative variations that are not legal in the
    // exact mainline position. In that case we fall back below.
  }

  if (mainline) {
    return { fen: mainline.afterFen, from: mainline.from, to: mainline.to };
  }

  return { fen: current.afterFen, from: current.from, to: current.to };
}

function tryApplyMove(
  fen: string,
  sanToken: string,
  turnOverride?: Side
): { fen: string; from?: string; to?: string } | null {
  const fenToUse = turnOverride ? fenWithTurn(fen, turnOverride) : fen;
  const chess = new Chess(fenToUse);
  try {
    const result = chess.move(sanToken, { strict: false });
    if (!result) return null;
    return { fen: chess.fen(), from: result.from, to: result.to };
  } catch {
    return null;
  }
}

function nextExpected(moveNumber: number, side: Side): { moveNumber: number; side: Side } {
  return side === "w"
    ? { moveNumber, side: "b" }
    : { moveNumber: moveNumber + 1, side: "w" };
}

function buildBoardFromMove(
  ref: MoveReferenceMatch,
  current: HalfMoveContext,
  byKey: Map<string, HalfMoveContext>,
  beforeByKey: Map<string, string>,
  resolvedOverride?: { fen: string; from?: string; to?: string }
): BoardVisualization {
  const resolved = resolvedOverride ?? resolveMoveReference(ref, current, byKey, beforeByKey);
  const highlights = new Set<string>();
  const arrows: { from: string; to: string }[] = [];

  if (resolved.from && resolved.to) {
    highlights.add(resolved.from);
    highlights.add(resolved.to);
    arrows.push({ from: resolved.from, to: resolved.to });
  }

  // Also highlight any explicit squares in the reference text.
  const squareMatches = ref.raw.match(/\b[a-h][1-8]\b/gi) ?? [];
  for (const sq of squareMatches) {
    highlights.add(sq.toLowerCase());
  }

  return {
    description: `Show ${ref.raw.trim()}`,
    fen: resolved.fen,
    highlights: [...highlights],
    arrows: arrows.length > 0 ? arrows : undefined,
  };
}

function fenWithTurn(fen: string, turn: Side): string {
  const parts = fen.split(" ");
  if (parts.length < 2) return fen;
  parts[1] = turn;
  return parts.join(" ");
}

function collectSquaresInContext(contextWindow: string, target: string): string[] {
  const squares = new Set<string>();
  const squareRegex = /\b([a-h][1-8])\b/gi;
  let match: RegExpExecArray | null;
  while ((match = squareRegex.exec(contextWindow)) !== null) {
    const sq = match[1].toLowerCase();
    if (sq !== target) squares.add(sq);
  }
  return [...squares];
}

function collectPieceHints(contextWindow: string): Set<string> {
  const hinted = new Set<string>();
  for (const rule of PIECE_HINT_RULES) {
    if (rule.pattern.test(contextWindow)) {
      for (const piece of rule.pieces) hinted.add(piece);
    }
  }
  return hinted;
}

function movesToTarget(
  fen: string,
  turn: Side,
  target: string,
  pieceHints?: Set<string>
): AttackCandidate[] {
  const chess = new Chess(fenWithTurn(fen, turn));
  const verbose = chess.moves({ verbose: true });
  return verbose
    .filter((m) => m.to === target)
    .filter((m) => !pieceHints || pieceHints.size === 0 || pieceHints.has(m.piece))
    .map((m) => ({
      from: m.from,
      to: m.to,
      color: turn,
      piece: m.piece,
    }));
}

function canArrowFromSquare(fen: string, from: string, to: string): boolean {
  const chess = new Chess(fen);
  const piece = chess.get(from as Square);
  if (!piece) return false;
  const candidates = movesToTarget(fen, piece.color as Side, to);
  return candidates.some((c) => c.from === from);
}

function detectFocusColor(
  contextWindow: string,
  current: HalfMoveContext,
  pieceColorAtSquare?: Side
): Side {
  const hasBlack = /\bblack\b/i.test(contextWindow);
  const hasWhite = /\bwhite\b/i.test(contextWindow);
  if (hasBlack && hasWhite && pieceColorAtSquare) {
    return pieceColorAtSquare;
  }
  if (hasBlack && !hasWhite) return "b";
  if (hasWhite && !hasBlack) return "w";
  return current.side;
}

function findKingSquare(fen: string, color: Side): string | null {
  const chess = new Chess(fen);
  const board = chess.board();
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const piece = board[rank][file];
      if (piece && piece.type === "k" && piece.color === color) {
        const fileChar = String.fromCharCode("a".charCodeAt(0) + file);
        const rankChar = String(8 - rank);
        return `${fileChar}${rankChar}`;
      }
    }
  }
  return null;
}

function squareToCoords(square: string): { file: number; rank: number } {
  const file = square.charCodeAt(0) - "a".charCodeAt(0);
  const rank = Number(square[1]) - 1;
  return { file, rank };
}

function coordsToSquare(file: number, rank: number): string {
  const fileChar = String.fromCharCode("a".charCodeAt(0) + file);
  const rankChar = String(rank + 1);
  return `${fileChar}${rankChar}`;
}

function pieceSupportsLine(type: string, df: number, dr: number): boolean {
  const absDf = Math.abs(df);
  const absDr = Math.abs(dr);
  const isDiagonal = absDf === absDr && absDf !== 0;
  const isOrthogonal = (df === 0 && dr !== 0) || (dr === 0 && df !== 0);
  if (type === "b") return isDiagonal;
  if (type === "r") return isOrthogonal;
  if (type === "q") return isDiagonal || isOrthogonal;
  return false;
}

function squaresBetweenOnLine(from: string, to: string): string[] | null {
  const a = squareToCoords(from);
  const b = squareToCoords(to);
  const df = b.file - a.file;
  const dr = b.rank - a.rank;

  const stepFile = Math.sign(df);
  const stepRank = Math.sign(dr);

  const absDf = Math.abs(df);
  const absDr = Math.abs(dr);
  const aligned = (absDf === absDr && absDf !== 0) || (df === 0 && dr !== 0) || (dr === 0 && df !== 0);
  if (!aligned) return null;

  const steps = Math.max(absDf, absDr);
  const squares: string[] = [];
  for (let i = 1; i < steps; i++) {
    const file = a.file + stepFile * i;
    const rank = a.rank + stepRank * i;
    squares.push(coordsToSquare(file, rank));
  }
  return squares;
}

function isSlidingPieceType(type: string): boolean {
  return type === "b" || type === "r" || type === "q";
}

function slidingDirections(type: string): Array<{ df: number; dr: number }> {
  const bishopDirs = [
    { df: 1, dr: 1 },
    { df: 1, dr: -1 },
    { df: -1, dr: 1 },
    { df: -1, dr: -1 },
  ];
  const rookDirs = [
    { df: 1, dr: 0 },
    { df: -1, dr: 0 },
    { df: 0, dr: 1 },
    { df: 0, dr: -1 },
  ];
  if (type === "b") return bishopDirs;
  if (type === "r") return rookDirs;
  if (type === "q") return [...bishopDirs, ...rookDirs];
  return [];
}

function inBounds(file: number, rank: number): boolean {
  return file >= 0 && file < 8 && rank >= 0 && rank < 8;
}

function traceSlidingRay(
  chess: Chess,
  from: string,
  dir: { df: number; dr: number },
  contextSquares: Set<string>,
  currentTo?: string
): {
  endSquare: string | null;
  blockerSquare: string | null;
  steps: number;
  passesThroughCurrentTo: boolean;
  passesThroughContext: boolean;
} {
  const start = squareToCoords(from);
  let file = start.file + dir.df;
  let rank = start.rank + dir.dr;
  let lastSquare: string | null = null;
  let steps = 0;
  let passesThroughCurrentTo = false;
  let passesThroughContext = false;

  while (inBounds(file, rank)) {
    const sq = coordsToSquare(file, rank);
    steps += 1;
    if (currentTo && sq === currentTo) passesThroughCurrentTo = true;
    if (contextSquares.has(sq)) passesThroughContext = true;

    const piece = chess.get(sq as Square);
    if (piece) {
      return {
        endSquare: sq,
        blockerSquare: sq,
        steps,
        passesThroughCurrentTo,
        passesThroughContext,
      };
    }

    lastSquare = sq;
    file += dir.df;
    rank += dir.dr;
  }

  return {
    endSquare: lastSquare,
    blockerSquare: null,
    steps,
    passesThroughCurrentTo,
    passesThroughContext,
  };
}

function chooseBestCandidate(
  candidates: AttackCandidate[],
  current: HalfMoveContext
): AttackCandidate | null {
  if (candidates.length === 0) return null;
  const fromCurrentTo = candidates.find((c) => c.from === current.to);
  if (fromCurrentTo) return fromCurrentTo;
  const fromCurrentFrom = candidates.find((c) => c.from === current.from);
  if (fromCurrentFrom) return fromCurrentFrom;
  return candidates[0];
}

function buildBoardFromSquare(
  square: string,
  current: HalfMoveContext,
  fen: string,
  contextWindow: string
): BoardVisualization {
  const highlights = new Set<string>([square]);
  const arrows: { from: string; to: string }[] = [];

  // General rule: if the referenced square is the origin or destination of the
  // current move, prefer showing the current move arrow. This prevents odd
  // "move back to origin" arrows (e.g., b8 after ...Nc6).
  if (current.from && current.to && (square === current.from || square === current.to)) {
    highlights.add(current.from);
    highlights.add(current.to);
    arrows.push({ from: current.from, to: current.to });
    return {
      description: `Show ${current.san}`,
      fen,
      highlights: [...highlights],
      arrows,
    };
  }

  const normalizedContext = contextWindow.toLowerCase();
  const pieceHints = collectPieceHints(normalizedContext);
  const contextSquares = collectSquaresInContext(normalizedContext, square);
  const chess = new Chess(fen);
  const pieceAtSquare = chess.get(square as Square);
  const focusColor = detectFocusColor(
    normalizedContext,
    current,
    pieceAtSquare?.color as Side | undefined
  );
  const mentionsKing = /\bking\b/i.test(normalizedContext);
  const hasRangeCue = RANGE_CONTEXT_CUES.test(normalizedContext);
  const hasContextCue =
    pieceHints.size > 0 || contextSquares.length > 0 || GENERIC_CONTEXT_CUES.test(normalizedContext);

  // Range heuristic (not king-specific): when the text mentions range/line/diagonal
  // and the referenced square contains a sliding piece, show its most relevant ray.
  if (hasRangeCue && pieceAtSquare && isSlidingPieceType(pieceAtSquare.type)) {
    const contextSet = new Set(contextSquares);
    const dirs = slidingDirections(pieceAtSquare.type);
    const rays = dirs
      .map((dir) => {
        const ray = traceSlidingRay(chess, square, dir, contextSet, current.to);
        return { dir, ...ray };
      })
      .filter((r) => r.endSquare && r.steps > 0);

    if (rays.length > 0) {
      const scored = rays.map((r) => {
        const blockerPiece = r.blockerSquare ? chess.get(r.blockerSquare as Square) : null;
        const blockerIsEnemy = blockerPiece && blockerPiece.color !== pieceAtSquare.color;
        const blockerIsOwn = blockerPiece && blockerPiece.color === pieceAtSquare.color;
        const score =
          r.steps +
          (r.passesThroughCurrentTo ? 4 : 0) +
          (r.passesThroughContext ? 2 : 0) +
          (blockerIsEnemy ? 1 : 0) -
          (blockerIsOwn ? 1 : 0);
        return { ...r, score };
      });

      scored.sort((a, b) => b.score - a.score);
      const best = scored[0];
      if (best.endSquare) {
        highlights.add(best.endSquare);
        if (best.blockerSquare) highlights.add(best.blockerSquare);
        if (best.passesThroughCurrentTo && current.to) highlights.add(current.to);
        arrows.push({ from: square, to: best.endSquare });
        return {
          description: `Show range from ${square}`,
          fen,
          highlights: [...highlights],
          arrows,
        };
      }
    }
  }

  // King-target heuristic: if the text mentions a king and we can find a legal
  // attack line from the referenced square (or same-color candidates), show it.
  if (hasContextCue && mentionsKing) {
    const enemyColor: Side = focusColor === "w" ? "b" : "w";
    const kingSquare = findKingSquare(fen, enemyColor);
    if (kingSquare) {
      if (pieceAtSquare && pieceAtSquare.color === focusColor) {
        const raySquares = squaresBetweenOnLine(square, kingSquare);
        const isSlidingPiece = pieceAtSquare.type === "b" || pieceAtSquare.type === "r" || pieceAtSquare.type === "q";
        if (
          isSlidingPiece &&
          raySquares &&
          pieceSupportsLine(pieceAtSquare.type, squareToCoords(kingSquare).file - squareToCoords(square).file, squareToCoords(kingSquare).rank - squareToCoords(square).rank)
        ) {
          for (const sq of raySquares) {
            const blocker = chess.get(sq as Square);
            if (blocker) highlights.add(sq);
          }
          highlights.add(kingSquare);
          arrows.push({ from: square, to: kingSquare });
          return {
            description: `Line toward ${enemyColor === "w" ? "White" : "Black"} king`,
            fen,
            highlights: [...highlights],
            arrows,
          };
        }

        const directToKing = movesToTarget(fen, focusColor, kingSquare, pieceHints).find(
          (c) => c.from === square
        );
        if (directToKing) {
          highlights.add(kingSquare);
          arrows.push({ from: square, to: kingSquare });
          return {
            description: `Attack on ${enemyColor === "w" ? "White" : "Black"} king`,
            fen,
            highlights: [...highlights],
            arrows,
          };
        }
      }

      const kingAttackers =
        movesToTarget(fen, focusColor, kingSquare, pieceHints) ??
        movesToTarget(fen, focusColor, kingSquare);
      const chosenKingAttack = chooseBestCandidate(kingAttackers, current);
      if (chosenKingAttack) {
        highlights.add(chosenKingAttack.from);
        highlights.add(kingSquare);
        arrows.push({ from: chosenKingAttack.from, to: kingSquare });
        return {
          description: `Attack on ${enemyColor === "w" ? "White" : "Black"} king`,
          fen,
          highlights: [...highlights],
          arrows,
        };
      }
    }
  }

  // 1) If another square is mentioned nearby and can legally point at the target, prefer that.
  if (hasContextCue && contextSquares.length > 0) {
    for (const otherSquare of contextSquares) {
      if (canArrowFromSquare(fen, otherSquare, square)) {
        highlights.add(otherSquare);
        arrows.push({ from: otherSquare, to: square });
        break;
      }
    }
  }

  // 2) Otherwise, find an attacker based on context hints and the actual position.
  if (hasContextCue && arrows.length === 0) {
    const hinted = pieceHints;
    const primaryColor = focusColor;
    const primaryCandidates = movesToTarget(fen, primaryColor, square, hinted);
    const fallbackPrimary = movesToTarget(fen, primaryColor, square);
    const secondaryColor: Side = primaryColor === "w" ? "b" : "w";
    const secondaryCandidates = movesToTarget(fen, secondaryColor, square, hinted);
    const fallbackSecondary = movesToTarget(fen, secondaryColor, square);

    const chosen =
      chooseBestCandidate(primaryCandidates, current) ??
      chooseBestCandidate(fallbackPrimary, current) ??
      chooseBestCandidate(secondaryCandidates, current) ??
      chooseBestCandidate(fallbackSecondary, current);

    if (chosen) {
      highlights.add(chosen.from);
      arrows.push({ from: chosen.from, to: square });
    }
  }

  return {
    description: `Focus on ${square}`,
    fen,
    highlights: [...highlights],
    arrows: arrows.length > 0 ? arrows : undefined,
  };
}

function collectMoveReferences(paragraph: string): MoveReferenceMatch[] {
  const matches: MoveReferenceMatch[] = [];

  // Examples matched:
  // "5 d4", "5...exd4", "2 N c3", "2...N f6", "10 O-O"
  const moveRegex =
    /\b(\d+)\s*(\.{3}|\u2026)?\s*(O-O-O|O-O|[KQRBN]?\s*[a-h]?[1-8]?\s*x?\s*[a-h]\s*[1-8](?:\s*=\s*[QRBN])?[+#]?|[a-h]\s*[1-8])\b/gi;

  let match: RegExpExecArray | null;
  while ((match = moveRegex.exec(paragraph)) !== null) {
    const extendedEnd = extendEndForCheckMarkers(paragraph, moveRegex.lastIndex);
    moveRegex.lastIndex = extendedEnd;
    const moveNumber = Number(match[1]);
    const side: Side = match[2] ? "b" : "w";
    const rawMovePart = paragraph.slice(match.index, extendedEnd)
      .replace(/^\d+\s*(?:\.{3}|\u2026)?\s*/i, "");
    const sanToken = normalizeSanToken(rawMovePart);

    matches.push({
      type: "move",
      start: match.index,
      end: extendedEnd,
      raw: paragraph.slice(match.index, extendedEnd),
      moveNumber,
      side,
      sanToken,
    });
  }

  return matches;
}

function collectBareSanCandidates(paragraph: string): BareSanCandidateMatch[] {
  const matches: BareSanCandidateMatch[] = [];

  // Intentionally excludes bare pawn pushes like "e4" to avoid false positives.
  // We only consider castling, piece moves, and captures.
  const bareSanRegex =
    /\b(O-O-O|O-O|[KQRBN]\s*[a-h]?[1-8]?\s*x?\s*[a-h]\s*[1-8](?:\s*=\s*[QRBN])?[+#]?|[a-h]\s*x\s*[a-h]\s*[1-8](?:\s*=\s*[QRBN])?[+#]?)\b/gi;

  let match: RegExpExecArray | null;
  while ((match = bareSanRegex.exec(paragraph)) !== null) {
    const extendedEnd = extendEndForCheckMarkers(paragraph, bareSanRegex.lastIndex);
    bareSanRegex.lastIndex = extendedEnd;
    const raw = paragraph.slice(match.index, extendedEnd);
    matches.push({
      type: "bare",
      start: match.index,
      end: extendedEnd,
      raw,
      sanToken: normalizeSanToken(raw),
    });
  }

  return matches;
}

function inferBareMoveReferences(
  numbered: MoveReferenceMatch[],
  bareCandidates: BareSanCandidateMatch[],
  current: HalfMoveContext
): MoveReferenceMatch[] {
  const combined = [...numbered, ...bareCandidates].sort((a, b) => a.start - b.start);
  const inferred: MoveReferenceMatch[] = [];
  let lastMoveRef: MoveReferenceMatch | null = null;
  const currentAnchor = parseFenMeta(current.afterFen);

  for (const ref of combined) {
    if (ref.type === "move") {
      inferred.push(ref);
      lastMoveRef = ref;
      continue;
    }

    // Only infer a bare move if we have a prior numbered/inferred move
    // to anchor the side-to-move and move number.
    if (!lastMoveRef) {
      const inferredFromCurrent: MoveReferenceMatch = {
        type: "move",
        start: ref.start,
        end: ref.end,
        raw: ref.raw,
        moveNumber: currentAnchor.moveNumber,
        side: currentAnchor.side,
        sanToken: ref.sanToken,
      };
      inferred.push(inferredFromCurrent);
      lastMoveRef = inferredFromCurrent;
      continue;
    }

    const expected = nextExpected(lastMoveRef.moveNumber, lastMoveRef.side);
    const inferredRef: MoveReferenceMatch = {
      type: "move",
      start: ref.start,
      end: ref.end,
      raw: ref.raw,
      moveNumber: expected.moveNumber,
      side: expected.side,
      sanToken: ref.sanToken,
    };
    inferred.push(inferredRef);
    lastMoveRef = inferredRef;
  }

  return inferred;
}

function collectSquareReferences(paragraph: string): SquareReferenceMatch[] {
  const matches: SquareReferenceMatch[] = [];
  const squareRegex = /\b([a-h][1-8])\b/gi;

  let match: RegExpExecArray | null;
  while ((match = squareRegex.exec(paragraph)) !== null) {
    matches.push({
      type: "square",
      start: match.index,
      end: squareRegex.lastIndex,
      raw: match[0],
      square: match[1].toLowerCase(),
    });
  }

  return matches;
}

function overlapsAny(target: RangeLike, ranges: RangeLike[]): boolean {
  return ranges.some((r) => target.start < r.end && r.start < target.end);
}

function buildAnnotatedSegments(
  paragraph: string,
  current: HalfMoveContext,
  byKey: Map<string, HalfMoveContext>,
  beforeByKey: Map<string, string>
): AnnotationSegment[] {
  const numberedMoveRefs = collectMoveReferences(paragraph);
  const bareSanCandidates = collectBareSanCandidates(paragraph).filter(
    (bare) => !overlapsAny(bare, numberedMoveRefs)
  );
  const moveRefs = inferBareMoveReferences(numberedMoveRefs, bareSanCandidates, current);
  const squareRefs = collectSquareReferences(paragraph).filter(
    (sq) => !overlapsAny(sq, moveRefs)
  );
  const refs: ReferenceMatch[] = [...moveRefs, ...squareRefs].sort(
    (a, b) => a.start - b.start
  );

  if (refs.length === 0) {
    const text = simplifyForCodex(paragraph);
    return [
      {
        type: "text",
        original: paragraph,
        text,
      },
    ];
  }

  const segments: AnnotationSegment[] = [];
  let cursor = 0;
  let variationFen: string | null = null;
  let variationMoveNumber: number | null = null;
  let variationSide: Side | null = null;

  for (const ref of refs) {
    if (ref.start > cursor) {
      const textPart = paragraph.slice(cursor, ref.start);
      const trimmed = textPart.trim();
      if (trimmed) {
        segments.push({
          type: "text",
          original: trimmed,
          text: simplifyForCodex(trimmed),
        });
      }
    }

    const refText = paragraph.slice(ref.start, ref.end).trim();
    if (refText) {
      let board: BoardVisualization;

      if (ref.type === "move") {
        const baseFen =
          positionBeforeMove(ref.moveNumber, ref.side, beforeByKey) ?? current.beforeFen;

        if (!variationFen) {
          variationFen = baseFen;
        } else if (variationMoveNumber !== null && variationSide !== null) {
          const expected = nextExpected(variationMoveNumber, variationSide);
          const isDirectChain =
            ref.moveNumber === expected.moveNumber && ref.side === expected.side;
          // Allow skipping the opponent reply in prose like:
          // "7...Na5 8 Bd3 ... 9 b4"
          const isSkippedOpponentChain =
            ref.moveNumber === variationMoveNumber + 1 && ref.side === variationSide;
          const isChained = isDirectChain || isSkippedOpponentChain;
          if (!isChained) {
            variationFen = baseFen;
          }
        }

        const chained: { fen: string; from?: string; to?: string } | null = variationFen
          ? tryApplyMove(variationFen, ref.sanToken, ref.side)
          : null;
        if (chained) {
          board = buildBoardFromMove(ref, current, byKey, beforeByKey, chained);
          variationFen = chained.fen;
          variationMoveNumber = ref.moveNumber;
          variationSide = ref.side;
        } else {
          const resolved = resolveMoveReference(ref, current, byKey, beforeByKey);
          board = buildBoardFromMove(ref, current, byKey, beforeByKey, resolved);
          variationFen = null;
          variationMoveNumber = null;
          variationSide = null;
        }
      } else {
        const fenForSquare = variationFen ?? current.afterFen;
        const contextStart = Math.max(0, ref.start - CONTEXT_WINDOW_CHARS);
        const contextEnd = Math.min(paragraph.length, ref.end + CONTEXT_WINDOW_CHARS);
        const contextWindow = paragraph.slice(contextStart, contextEnd);
        board = buildBoardFromSquare(ref.square, current, fenForSquare, contextWindow);
      }

      segments.push({
        type: "clickable",
        original: refText,
        text: simplifyForCodex(refText),
        board,
      });
    }

    cursor = ref.end;
  }

  if (cursor < paragraph.length) {
    const tail = paragraph.slice(cursor).trim();
    if (tail) {
      segments.push({
        type: "text",
        original: tail,
        text: simplifyForCodex(tail),
      });
    }
  }

  return segments;
}

function applyParagraphBreaks(
  paragraphSegments: AnnotationSegment[],
  paragraphIndex: number
): AnnotationSegment[] {
  if (paragraphSegments.length === 0) return paragraphSegments;

  paragraphSegments[0] = {
    ...paragraphSegments[0],
    newParagraph: paragraphIndex > 0,
  };
  return paragraphSegments;
}

function hasClickables(annotation: HalfMoveAnnotation | undefined): boolean {
  return (annotation?.segments ?? []).some((s) => s.type === "clickable");
}

function hasMissingText(annotation: HalfMoveAnnotation | undefined): boolean {
  return (annotation?.segments ?? []).some((s) => !s.text || !s.text.trim());
}

function shouldAnnotate(existing: HalfMoveAnnotation | undefined, mode: AnnotateMode): boolean {
  if (mode === "overwrite") return true;
  if (!existing?.segments || existing.segments.length === 0) return true;
  if (hasMissingText(existing)) return true;
  if (!hasClickables(existing)) return true;
  return false;
}

function buildHalfMoveAnnotation(
  explanation: MoveExplanation,
  current: HalfMoveContext,
  byKey: Map<string, HalfMoveContext>,
  beforeByKey: Map<string, string>,
  existing: HalfMoveAnnotation | undefined,
  mode: AnnotateMode
): HalfMoveAnnotation {
  if (!shouldAnnotate(existing, mode) && existing) {
    return existing;
  }

  const paragraphs =
    explanation.source?.paragraphs && explanation.source.paragraphs.length > 0
      ? explanation.source.paragraphs
      : explanation.original
          .split(/\n\s*\n/g)
          .map((p) => p.trim())
          .filter(Boolean);

  const segments: AnnotationSegment[] = [];

  paragraphs.forEach((paragraph, index) => {
    const paragraphSegments = buildAnnotatedSegments(paragraph, current, byKey, beforeByKey);
    segments.push(...applyParagraphBreaks(paragraphSegments, index));
  });

  return { segments };
}

function annotateOpening(
  opening: MoveExplanation | undefined,
  byKey: Map<string, HalfMoveContext>,
  beforeByKey: Map<string, string>,
  existing: HalfMoveAnnotation | undefined,
  mode: AnnotateMode
): HalfMoveAnnotation | undefined {
  if (!opening) return undefined;

  const pseudoContext: HalfMoveContext = {
    key: "intro",
    moveNumber: 0,
    side: "w",
    san: "",
    from: "",
    to: "",
    beforeFen: INITIAL_FEN,
    afterFen: INITIAL_FEN,
    explanation: opening,
  };

  return buildHalfMoveAnnotation(opening, pseudoContext, byKey, beforeByKey, existing, mode);
}

function computeStats(annotations: GameAnnotations): AnnotateStats {
  let halfMoves = 0;
  let clickableSegments = 0;
  let missingTextSegments = 0;

  const scan = (half: HalfMoveAnnotation | undefined): void => {
    if (!half?.segments) return;
    for (const segment of half.segments) {
      if (!segment.text || !segment.text.trim()) {
        missingTextSegments++;
      }
      if (segment.type === "clickable") {
        clickableSegments++;
      }
    }
  };

  if (annotations.opening) {
    scan(annotations.opening);
  }

  for (const move of annotations.moves) {
    if (move.white) {
      halfMoves++;
      scan(move.white);
    }
    if (move.black) {
      halfMoves++;
      scan(move.black);
    }
  }

  return {
    halfMoves,
    annotatedHalfMoves: halfMoves,
    clickableSegments,
    missingTextSegments,
  };
}

export function annotateGameCodex(
  game: Game,
  existing: GameAnnotations | undefined,
  options?: AnnotateOptions
): {
  annotations: GameAnnotations;
  stats: AnnotateStats;
} {
  const mode: AnnotateMode = options?.mode ?? "fill-missing";
  const { contexts, byKey, beforeByKey } = buildHalfMoveContexts(game);
  const contextByKey = new Map<string, HalfMoveContext>(
    contexts.map((ctx) => [ctx.key, ctx])
  );

  const existingMoves = new Map<number, MoveAnnotation>();
  if (existing?.moves) {
    for (const move of existing.moves) {
      existingMoves.set(move.moveNumber, move);
    }
  }

  const annotations: GameAnnotations = {
    gameId: game.id,
    annotator: "codex",
    opening: undefined,
    moves: [],
  };

  let annotatedHalfMoves = 0;

  annotations.opening = annotateOpening(
    game.opening,
    byKey,
    beforeByKey,
    existing?.opening,
    mode
  );

  for (const move of game.moves) {
    const existingMove = existingMoves.get(move.moveNumber);
    const next: MoveAnnotation = { moveNumber: move.moveNumber };

    if (move.white) {
      const existingWhite = existingMove?.white;
      const should = shouldAnnotate(existingWhite, mode);
      const ctx = contextByKey.get(`${move.moveNumber}w`);
      if (ctx) {
        next.white = buildHalfMoveAnnotation(
          move.white.explanation,
          ctx,
          byKey,
          beforeByKey,
          existingWhite,
          mode
        );
        if (should) annotatedHalfMoves++;
      }
    }

    if (move.black) {
      const existingBlack = existingMove?.black;
      const should = shouldAnnotate(existingBlack, mode);
      const ctx = contextByKey.get(`${move.moveNumber}b`);
      if (ctx) {
        next.black = buildHalfMoveAnnotation(
          move.black.explanation,
          ctx,
          byKey,
          beforeByKey,
          existingBlack,
          mode
        );
        if (should) annotatedHalfMoves++;
      }
    }

    annotations.moves.push(next);
  }

  const stats = computeStats(annotations);
  stats.annotatedHalfMoves = annotatedHalfMoves;

  return { annotations, stats };
}
