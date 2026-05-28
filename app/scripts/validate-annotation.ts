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
import { normalizeBookText } from "../src/lib/text";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Phase 2 retired the `played-move` category: the main board already renders
// the played move with from/to highlights, so a duplicate replay preview was
// redundant. Any annotation item that still uses it is a stale artifact that
// the validator now flags as an error.
const VALID_CATEGORIES = new Set<string>([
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

const KNIGHT_DELTAS: Array<[number, number]> = [
  [1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2],
];
const BISHOP_DIRS: Array<[number, number]> = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ROOK_DIRS: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const QUEEN_DIRS: Array<[number, number]> = [...BISHOP_DIRS, ...ROOK_DIRS];

function squareToCoord(square: string): [number, number] {
  return [square.charCodeAt(0) - "a".charCodeAt(0), parseInt(square[1], 10) - 1];
}

function coordToSquare(file: number, rank: number): string | null {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return String.fromCharCode("a".charCodeAt(0) + file) + String(rank + 1);
}

const PIECE_NAMES: Record<string, string> = {
  k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn",
};

interface AttackResult {
  attacks: boolean;
  reason: string;
  blocker?: string;
}

// Returns whether the piece on `from` legally attacks `to` in the given FEN.
// "Attacks" means the square is in the piece's standard attack set with
// blockers honored. A slider that hits a blocker still attacks the blocker
// (capture is legal). Pinned pieces still attack along their pin.
function pieceAttacks(fen: string, from: string, to: string): AttackResult {
  const chess = loadChess(fen);
  if (!chess) return { attacks: false, reason: "FEN failed to load" };
  if (!isSquare(from) || !isSquare(to)) return { attacks: false, reason: "invalid square" };
  if (from === to) return { attacks: false, reason: "from equals to" };

  const piece = chess.get(from as Square);
  if (!piece) return { attacks: false, reason: `no piece on ${from}` };

  const pieceName = PIECE_NAMES[piece.type] ?? piece.type;
  const [ff, fr] = squareToCoord(from);
  const [tf, tr] = squareToCoord(to);
  const dFile = tf - ff;
  const dRank = tr - fr;

  if (piece.type === "n") {
    const ok = KNIGHT_DELTAS.some(([df, dr]) => df === dFile && dr === dRank);
    return ok
      ? { attacks: true, reason: "" }
      : { attacks: false, reason: `${pieceName} on ${from} does not jump to ${to}` };
  }

  if (piece.type === "k") {
    const ok = Math.max(Math.abs(dFile), Math.abs(dRank)) === 1;
    return ok
      ? { attacks: true, reason: "" }
      : { attacks: false, reason: `${pieceName} on ${from} is not adjacent to ${to}` };
  }

  if (piece.type === "p") {
    const dir = piece.color === "w" ? 1 : -1;
    const ok = dRank === dir && Math.abs(dFile) === 1;
    const colorName = piece.color === "w" ? "white" : "black";
    return ok
      ? { attacks: true, reason: "" }
      : { attacks: false, reason: `${colorName} ${pieceName} on ${from} does not attack ${to}` };
  }

  // Sliders
  const dirs = piece.type === "b" ? BISHOP_DIRS : piece.type === "r" ? ROOK_DIRS : QUEEN_DIRS;
  const isDiagonal = Math.abs(dFile) === Math.abs(dRank) && dFile !== 0;
  const isOrthogonal = (dFile === 0) !== (dRank === 0); // exactly one is zero
  if (piece.type === "b" && !isDiagonal) {
    return { attacks: false, reason: `${pieceName} on ${from} is not on a diagonal with ${to}` };
  }
  if (piece.type === "r" && !isOrthogonal) {
    return { attacks: false, reason: `${pieceName} on ${from} is not on the same rank or file as ${to}` };
  }
  if (piece.type === "q" && !isDiagonal && !isOrthogonal) {
    return { attacks: false, reason: `${pieceName} on ${from} is not on the same rank, file, or diagonal as ${to}` };
  }

  const stepFile = Math.sign(dFile);
  const stepRank = Math.sign(dRank);
  if (!dirs.some(([df, dr]) => df === stepFile && dr === stepRank)) {
    return { attacks: false, reason: `${pieceName} on ${from} cannot move toward ${to}` };
  }

  let f = ff + stepFile;
  let r = fr + stepRank;
  while (f !== tf || r !== tr) {
    const sq = coordToSquare(f, r);
    if (!sq) return { attacks: false, reason: "ray left the board" };
    const blocker = chess.get(sq as Square);
    if (blocker) {
      return {
        attacks: false,
        reason: `${pieceName} on ${from} is blocked at ${sq} on the way to ${to}`,
        blocker: sq,
      };
    }
    f += stepFile;
    r += stepRank;
  }
  return { attacks: true, reason: "" };
}

// Categories whose arrows are factual "this piece attacks/controls this
// square" claims in the depicted position. Mismatches here are real bugs
// and should error.
//
// The other arrow-bearing categories are teaching visualizations that
// intentionally tolerate non-attack arrows:
//   - tactical-motif: pin/X-ray chains, "f2 is pinned, line continues to g1"
//   - geometric-line: showing a slider's full diagonal/file/rank, including
//     squares beyond a current blocker
//   - counterfactual: showing future-state arrows on the current FEN
//   - plan: future intent, not current attack
// These are excluded from the attack-legality check.
const ATTACK_ARROW_CATEGORIES = new Set([
  "piece-action",
  "weakness-map",
]);

const WORD_TO_NUMBER: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  twice: 2, thrice: 3,
};

// Match phrases that genuinely describe an attacker/defender count. We
// require an attack/defense verb in the same phrase — bare "two pieces"
// matches things like "frees two pieces" / "releases two pieces" and used
// to be a major source of false positives.
const ATTACKER_COUNT_REGEX =
  /\b(one|two|three|four|five|six|seven|eight|twice|thrice|\d+)\s+(?:attackers?|defenders?|pieces?\s+(?:attack|defend|guard|protect|cover|threaten|hit))\b/gi;
const ATTACK_VERB_COUNT_REGEX =
  /\b(?:attack|defend|guard|protect|cover|threaten|hit)(?:s|ed|ing)?\b[^.;]*?\b(one|two|three|four|five|six|seven|eight|twice|thrice|\d+)\s+times?\b/gi;

// Returns the highest count of arrows converging on a single `to` square in
// the preview, or 0 if no arrows.
function maxConvergenceCount(
  items: PreviewItem[]
): { count: number; square: string | null } {
  const tally = new Map<string, number>();
  for (const item of items) {
    for (const arrow of item.arrows ?? []) {
      if (!isSquare(arrow.to)) continue;
      tally.set(arrow.to, (tally.get(arrow.to) ?? 0) + 1);
    }
  }
  let best: { count: number; square: string | null } = { count: 0, square: null };
  for (const [square, count] of tally) {
    if (count > best.count) best = { count, square };
  }
  return best;
}

function parseCountWord(word: string): number | null {
  const lower = word.toLowerCase();
  if (lower in WORD_TO_NUMBER) return WORD_TO_NUMBER[lower];
  const n = Number(lower);
  return Number.isInteger(n) && n > 0 && n <= 8 ? n : null;
}

// Compare two FENs ignoring halfmove and fullmove counters (last two fields).
// The position/side/castling/ep portion is what matters for "same board state".
function fensEquivalent(a: string, b: string): boolean {
  const head = (fen: string) => fen.trim().split(/\s+/).slice(0, 4).join(" ");
  return head(a) === head(b);
}

// Replays the arrow as a chess.js move on the predecessor FEN, returning the
// resulting FEN or null if the move is illegal. Promotions are guessed
// (Q) — the actual promotion piece comes from the SAN, not the arrow.
function replayArrow(
  predecessorFen: string,
  arrow: { from: string; to: string }
): { fen: string | null; reason: string } {
  const chess = loadChess(predecessorFen);
  if (!chess) return { fen: null, reason: "predecessor FEN failed to load" };
  try {
    const result = chess.move({ from: arrow.from, to: arrow.to, promotion: "q" });
    if (!result) return { fen: null, reason: "move rejected by chess.js" };
    return { fen: chess.fen(), reason: "" };
  } catch (err) {
    return { fen: null, reason: err instanceof Error ? err.message : String(err) };
  }
}

function validateVariationChain(
  segment: AnnotationSegment,
  half: string,
  segmentIndex: number,
  playedMove: HalfMove | null
): Issue[] {
  const issues: Issue[] = [];
  if (segment.type !== "preview") return issues;
  if (segment.preview.mode !== "stack") return issues;
  const items = segment.preview.items;
  if (items.length < 2) return issues;
  const isVariation = items.every(
    (it) => it.category === "variation-step" || it.category === "tactical-motif"
  );
  if (!isVariation) return issues;

  // Try to anchor item 0 to the played move's fenAfter (the most common case:
  // a variation explored from the position after the half-move just played).
  let anchorFen: string | null = playedMove?.fenAfter ?? null;
  if (items[0].arrows && items[0].arrows[0] && anchorFen) {
    const replay = replayArrow(anchorFen, items[0].arrows[0]);
    if (replay.fen && fensEquivalent(replay.fen, items[0].fen)) {
      // Chain anchored at fenAfter — item 0 verified.
    } else {
      // Item 0 might branch off some other context (rare). Don't error on
      // item 0 alone; check chain integrity from item 1 onward.
      anchorFen = null;
    }
  }

  for (let i = 1; i < items.length; i++) {
    const prev = items[i - 1];
    const cur = items[i];
    if (!cur.arrows || cur.arrows.length === 0) continue;
    const replay = replayArrow(prev.fen, cur.arrows[0]);
    if (!replay.fen) {
      issues.push({
        level: "error",
        half,
        segment: segmentIndex,
        item: i,
        message:
          `variation-step ${i} arrow ${cur.arrows[0].from}->${cur.arrows[0].to} is illegal on the previous step's FEN: ${replay.reason}`,
      });
      continue;
    }
    if (!fensEquivalent(replay.fen, cur.fen)) {
      issues.push({
        level: "error",
        half,
        segment: segmentIndex,
        item: i,
        message:
          `variation-step ${i} FEN does not match replay of previous step + arrow ${cur.arrows[0].from}->${cur.arrows[0].to}`,
      });
    }
  }

  return issues;
}

// "the b6 bishop", "f6 knight", "d3-bishop", "e4 pawn"
const PIECE_AT_SQUARE_REGEX =
  /\b([a-h][1-8])[\s-]+(king|queen|rook|bishop|knight|pawn|piece)\b/gi;
// "bishop on b6", "knight at f6", "the queen on e7"
const PIECE_ON_SQUARE_REGEX =
  /\b(?:king|queen|rook|bishop|knight|pawn|piece)\s+(?:on|at)\s+([a-h][1-8])\b/gi;

// Drop everything after a comparative connector — squares mentioned in a
// comparison ("just as e4 frees the queen and f1 bishop") aren't claims
// about the current item.
const COMPARATIVE_CUTOFF_REGEX =
  /,?\s+(?:just\s+as|similar\s+to|like\s+|whereas|while\s+|as\s+(?:does|did|in)\b|compared\s+to|in\s+contrast\s+to)\b/i;

function stripComparativeClauses(text: string): string {
  const match = text.match(COMPARATIVE_CUTOFF_REGEX);
  if (match && match.index !== undefined) return text.slice(0, match.index);
  return text;
}

function findNamedPieceSquares(text: string): Set<string> {
  const stripped = stripComparativeClauses(text);
  const squares = new Set<string>();
  PIECE_AT_SQUARE_REGEX.lastIndex = 0;
  for (const match of stripped.matchAll(PIECE_AT_SQUARE_REGEX)) {
    squares.add(match[1].toLowerCase());
  }
  PIECE_ON_SQUARE_REGEX.lastIndex = 0;
  for (const match of stripped.matchAll(PIECE_ON_SQUARE_REGEX)) {
    squares.add(match[1].toLowerCase());
  }
  return squares;
}

function previewVisualizesSquare(item: PreviewItem, square: string): boolean {
  if ((item.highlights ?? []).includes(square)) return true;
  if ((item.arrows ?? []).some((a) => a.from === square || a.to === square)) return true;
  return false;
}

// Per §8/§9: one teaching idea per sentence, one preview per teaching idea.
// Detect compound-modernized text in a preview that joins two distinct board
// claims with a contrast connector. The fix is to split the modernization
// into two sentences and emit two separate previews. Warn-only because the
// fix requires prose rewriting plus a new preview, which is beyond
// auto-proposal scope.
const CONTRAST_CONNECTOR_REGEX =
  /(?:;\s+|,\s+(?:but|while|whereas|although|yet|though)\s+)/i;

function hasChessReference(text: string): boolean {
  return /\b[a-h][1-8]\b/.test(text) || /\b(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8])\b/.test(text);
}

// Detect single-mode previews that reference more than one distinct move.
// Per §5, a multi-ply variation belongs in a variation-step stack so each
// ply gets its own board. We count move tokens that carry a move-number
// prefix ("16.Re1", "16...Bxf2#", "2 d4"); bare SAN without a number is
// usually an inline reference to the played move or a single claim and
// would create too many false positives.
const MOVE_NUMBERED_REF_REGEX =
  /\b\d+\s*(?:\.{1,3}|…)?\s*(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|[a-h][1-8])(?:=[QRBN])?[+#]?/g;

function normalizeMoveToken(raw: string): string {
  // Drop the move-number separator entirely so the book style ("16 Re1"), the
  // dotted white style ("16.Re1"), and the dotted black style ("16...Re1") all
  // collapse to one token. We only count distinct positions, and these forms
  // can name the same move — e.g. a preview whose `original` is "17 Bxh6" and
  // whose modernized `text` is "17.Bxh6" must not read as two moves.
  return raw
    .replace(/\s+/g, "")
    .replace(/…/g, "")
    .replace(/\.+/g, "")
    .toLowerCase();
}

function validateUnstackVariation(
  segment: AnnotationSegment,
  half: string,
  segmentIndex: number
): Issue[] {
  const issues: Issue[] = [];
  if (segment.type !== "preview") return issues;
  if (segment.preview.mode !== "single") return issues;
  // A `plan` depicts intentions on ONE position (arrows to several destination
  // squares), not a sequence of positions. The §13a rationale — "a single board
  // can't depict more than one position" — does not apply, so a same-side
  // development plan ("Qc7 followed by Bb7 and Rd8") legitimately names several
  // moves on one board. Only variations (sequences) must become stacks.
  if (segment.preview.items.every((it) => it.category === "plan")) return issues;

  const combinedText = `${segment.text ?? ""} ${segment.original ?? ""}`;
  const matches = combinedText.match(MOVE_NUMBERED_REF_REGEX) ?? [];
  const distinct = new Set(matches.map(normalizeMoveToken));
  if (distinct.size < 2) return issues;

  issues.push({
    level: "warn",
    half,
    segment: segmentIndex,
    message:
      `single-mode preview references ${distinct.size} distinct move tokens (${[...distinct].join(", ")}); ` +
      `per §5 multi-ply variations should be a variation-step stack so each ply is its own board`,
  });
  return issues;
}

// Destination squares named in a clause, from both bare squares and SAN moves.
// Boundary-free on purpose so the "f3" inside "Nf3" is caught alongside a bare
// "e5"; over-matching is safe because we only act on squares the board misses.
function squaresInClause(text: string): string[] {
  return text.match(/[a-h][1-8]/g) ?? [];
}

function validateCompoundPreviewText(
  segment: AnnotationSegment,
  half: string,
  segmentIndex: number
): Issue[] {
  const issues: Issue[] = [];
  if (segment.type !== "preview") return issues;
  // A stack already shows one board per ply, so its summary text legitimately
  // names several moves ("17.g3, but Black mates"). Only single-mode previews —
  // one board for one idea — can wrongly bundle two distinct board ideas.
  if (segment.preview.mode !== "single") return issues;

  const text = (segment.text ?? "").trim();
  if (!text) return issues;

  const match = text.match(CONTRAST_CONNECTOR_REGEX);
  if (!match || match.index === undefined) return issues;

  const left = text.slice(0, match.index);
  const right = text.slice(match.index + match[0].length);
  if (!hasChessReference(left) || !hasChessReference(right)) return issues;

  // The contrast is a *second* board idea only when the right clause points at a
  // square the single preview's board does not already show. When every square
  // the right clause names is already highlighted or on an arrow (e.g. "Nc3
  // develops, but does not attack e5" — e5 is already on the Nc3 board), both
  // clauses describe the same position and one preview is correct.
  const item = segment.preview.items[0];
  const covered = new Set<string>(item?.highlights ?? []);
  for (const a of item?.arrows ?? []) {
    covered.add(a.from);
    covered.add(a.to);
  }
  const hasUncovered = squaresInClause(right).some((sq) => !covered.has(sq));
  if (!hasUncovered) return issues;

  issues.push({
    level: "warn",
    half,
    segment: segmentIndex,
    message:
      `preview text joins two board ideas with "${match[0].trim()}"; ` +
      `per §8/§9, modernize as two sentences and emit two separate previews`,
  });
  return issues;
}

function validateInPreviewClaimCoverage(
  segment: AnnotationSegment,
  half: string,
  segmentIndex: number,
  playedMove: HalfMove | null
): Issue[] {
  const issues: Issue[] = [];
  if (segment.type !== "preview") return issues;
  if (isPlayedMovePreview(segment)) return issues;

  // Squares that don't need a per-preview highlight because the reader can
  // already see them from context:
  //   - the played move's to-square (visible on the main board, highlighted)
  //   - any sibling alternative-move's to-square (a sibling item already
  //     visualizes it; descriptions reference siblings contrastively)
  const exemptSquares = new Set<string>();
  if (playedMove?.to) exemptSquares.add(playedMove.to);
  const items = segment.preview.items;
  const isAlternativeStack = items.every((it) => it.category === "alternative-move");
  if (isAlternativeStack) {
    for (const it of items) {
      for (const arrow of it.arrows ?? []) {
        if (isSquare(arrow.to)) exemptSquares.add(arrow.to);
      }
    }
  }

  // Segment-level claims (the panel text and the original prose) should be
  // visualized in at least one of the preview's items.
  const segText = `${segment.text ?? ""} ${segment.original ?? ""}`;
  const segSquares = findNamedPieceSquares(segText);
  for (const sq of segSquares) {
    if (exemptSquares.has(sq)) continue;
    const visualized = items.some((it) => previewVisualizesSquare(it, sq));
    if (!visualized) {
      issues.push({
        level: "warn",
        half,
        segment: segmentIndex,
        message:
          `prose names a piece on ${sq} but no item in this preview highlights or arrows ${sq}`,
      });
    }
  }

  // Item-level claims (title/description) must be visualized in the same item.
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const itemText = `${item.title ?? ""} ${item.description ?? ""}`;
    const itemSquares = findNamedPieceSquares(itemText);
    for (const sq of itemSquares) {
      if (exemptSquares.has(sq)) continue;
      if (!previewVisualizesSquare(item, sq)) {
        issues.push({
          level: "warn",
          half,
          segment: segmentIndex,
          item: i,
          message:
            `preview item names a piece on ${sq} but neither highlights nor arrows include ${sq}`,
        });
      }
    }
  }

  return issues;
}

// Piece-type nouns named in prose: "rook", "the queen", "two bishops". The
// king is deliberately excluded — it is essentially never an attacker in an
// "X joins Y and Z" enumeration, but "the king" / "near the king" appears
// constantly as context for the target, so including it is all false positives.
const PIECE_NOUN_REGEX = /\b(queen|rook|bishop|knight|pawn)s?\b/gi;
const NOUN_TO_TYPE: Record<string, string> = {
  queen: "q", rook: "r", bishop: "b", knight: "n", pawn: "p",
};

// Cut the prose at the first defensive verb or contrast/comparison connector so
// only the attacker clause is scanned. Without this, "...attack g4, but the
// queen defends" or "...the queen cannot guard g4" would read the defender's
// piece name as if it were an attacker.
const DEFENDER_OR_CONTRAST_CUTOFF =
  /(?:;\s|,?\s+(?:but|while|whereas|although|yet|though)\s|\b(?:defend(?:s|ed|ing)?|guard(?:s|ed|ing)?|protect(?:s|ed|ing)?|support(?:s|ed|ing)?)\b)/i;

function attackerClause(text: string): string {
  const stripped = stripComparativeClauses(text);
  const m = stripped.match(DEFENDER_OR_CONTRAST_CUTOFF);
  if (m && m.index !== undefined) return stripped.slice(0, m.index);
  return stripped;
}

// §11 check: the piece *types* the prose names as attackers must match the
// pieces the arrows actually come from. The arrows are derived deterministically
// (chess.attackers), so when they disagree with the free-text prose, the prose
// has drifted off a correct board — e.g. naming the "queen" as the third
// attacker on g4 while the real attacker (and the arrow) is the knight.
//
// Scoped tightly to keep the heuristic quiet:
//   - single-mode piece-action / weakness-map previews only,
//   - only the converging-attacker case (>=2 arrows on one target), which is
//     where "X joins Y and Z on T" enumerations — and their naming errors —
//     live. Single-arrow prose names one piece and rarely drifts, and skipping
//     it avoids the "bishop attacks the knight on f6" target-noun false positive.
// Warn-only: a fuzzy prose scan is a net, not a proof, so a rare false positive
// should surface in /review to skip, not break the build.
function validateAttackerPieceNames(
  segment: AnnotationSegment,
  half: string,
  segmentIndex: number
): Issue[] {
  const issues: Issue[] = [];
  if (segment.type !== "preview") return issues;
  if (segment.preview.mode !== "single") return issues;
  const item = segment.preview.items[0];
  if (!item || !ATTACK_ARROW_CATEGORIES.has(item.category)) return issues;

  const { count, square } = maxConvergenceCount(segment.preview.items);
  if (count < 2 || !square) return issues;

  // Pieces the reader is allowed to name: the attackers (arrow `from` squares)
  // and the victim sitting on the target (arrow `to` squares).
  const allowedTypes = new Set<string>();
  for (const arrow of item.arrows ?? []) {
    const from = pieceOnSquare(item.fen, arrow.from);
    if (from) allowedTypes.add(from[1]);
    const to = pieceOnSquare(item.fen, arrow.to);
    if (to) allowedTypes.add(to[1]);
  }
  if (allowedTypes.size === 0) return issues;

  const prose = attackerClause(
    `${segment.text ?? ""} ${item.title ?? ""} ${item.description ?? ""}`
  );
  const named = new Set<string>();
  PIECE_NOUN_REGEX.lastIndex = 0;
  for (const m of prose.matchAll(PIECE_NOUN_REGEX)) {
    named.add(NOUN_TO_TYPE[m[1].toLowerCase()]);
  }

  const nameOf = (t: string) => PIECE_NAMES[t] ?? t;
  const stray = [...named].filter((t) => !allowedTypes.has(t)).map(nameOf);
  if (stray.length === 0) return issues;

  issues.push({
    level: "warn",
    half,
    segment: segmentIndex,
    message:
      `prose names ${stray.join(", ")} among the attackers on ${square}, ` +
      `but the arrows come from ${[...allowedTypes].map(nameOf).join(", ")}; ` +
      `the arrows are deterministic (chess.attackers) — fix the prose to name the real attackers`,
  });
  return issues;
}

function validateAttackerCount(
  segment: AnnotationSegment,
  half: string,
  segmentIndex: number
): Issue[] {
  const issues: Issue[] = [];
  if (segment.type !== "preview") return issues;
  if (isPlayedMovePreview(segment)) return issues;
  // Skip stack-mode previews: each item depicts a different position, so
  // summing arrows across items isn't a meaningful "N attackers" check.
  if (segment.preview.mode === "stack") return issues;

  const text = segment.original || segment.text || "";
  if (!text) return issues;

  const claimedCounts = new Set<number>();
  ATTACK_VERB_COUNT_REGEX.lastIndex = 0;
  for (const match of text.matchAll(ATTACK_VERB_COUNT_REGEX)) {
    const n = parseCountWord(match[1]);
    if (n !== null) claimedCounts.add(n);
  }
  ATTACKER_COUNT_REGEX.lastIndex = 0;
  for (const match of text.matchAll(ATTACKER_COUNT_REGEX)) {
    const n = parseCountWord(match[1]);
    if (n !== null) claimedCounts.add(n);
  }
  if (claimedCounts.size === 0) return issues;

  const { count: arrowCount, square } = maxConvergenceCount(segment.preview.items);

  // Prose can mention attacker AND defender counts in the same paragraph
  // ("attacks three times, only two pieces defend"). The preview typically
  // visualizes one side. As long as the arrow count matches AT LEAST ONE
  // of the claimed counts, treat it as consistent.
  if (claimedCounts.has(arrowCount)) return issues;

  const claimedList = [...claimedCounts].sort((a, b) => a - b).join(" or ");
  issues.push({
    level: "warn",
    half,
    segment: segmentIndex,
    message:
      `prose claims ${claimedList} attackers/defenders ` +
      `but preview has ${arrowCount} arrow(s) converging on ${square ?? "any square"}; ` +
      `verify the named pieces are visualized`,
  });

  return issues;
}

function validateArrowGeometry(
  item: PreviewItem,
  half: string,
  segment: number,
  index: number
): Issue[] {
  const issues: Issue[] = [];
  if (!item.arrows || item.arrows.length === 0) return issues;
  if (!ATTACK_ARROW_CATEGORIES.has(item.category)) return issues;

  for (const arrow of item.arrows) {
    if (!isSquare(arrow.from) || !isSquare(arrow.to)) continue;
    const result = pieceAttacks(item.fen, arrow.from, arrow.to);
    if (!result.attacks) {
      issues.push({
        level: "error",
        half,
        segment,
        item: index,
        message:
          `arrow ${arrow.from}->${arrow.to} on ${item.category} preview is not a legal attack: ${result.reason}`,
      });
    }
  }
  return issues;
}

function collectHalfMoves(game: Game): { key: string; move: HalfMove }[] {
  const out: { key: string; move: HalfMove }[] = [];
  for (const m of game.moves) {
    if (m.white) out.push({ key: `${m.moveNumber}w`, move: m.white });
    if (m.black) out.push({ key: `${m.moveNumber}b`, move: m.black });
  }
  return out;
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

// Retained for detecting stale "played-move" items in pre-migration data.
// The category is no longer in `PreviewCategory`, so the comparison goes
// through a string cast.
function isPlayedMovePreview(segment: AnnotationSegment): boolean {
  return (
    segment.type === "preview" &&
    segment.preview.items.some((item) => (item.category as string) === "played-move")
  );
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

  issues.push(...validateArrowGeometry(item, half, segment, index));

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
    // Variation-step stacks are allowed at >=2 plies. A 2-ply variation
    // (white move + black refutation) is the common "X fails to Y" idiom
    // and should be a stack so the reader can step through each board.
    // Single-item variation stacks are rejected above as part of the
    // mode === "stack" check.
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

function coverageChecks(
  segments: AnnotationSegment[],
  half: string,
  playedMove: HalfMove | null
): Issue[] {
  const issues: Issue[] = [];
  const previewOriginals = segments
    .filter((s) => s.type === "preview")
    .map((s) => s.original)
    .join(" ");
  const allOriginals = segments.map((s) => s.original).join(" ");

  // The played move's own SAN and from/to squares are rendered by the main
  // board (with from/to highlighted), so the reader sees them without a
  // preview. Exempt them from the "must appear in a preview" coverage rule —
  // it only catches other SANs/squares mentioned in the prose.
  const exemptSquares = new Set<string>();
  if (playedMove?.from) exemptSquares.add(playedMove.from);
  if (playedMove?.to) exemptSquares.add(playedMove.to);
  // SAN_REGEX strips trailing `+`/`#` because of the `\b` boundary (the
  // check-mark is non-word, and so is the punctuation that follows it in
  // prose). Normalize both sides of the comparison so e.g. "Qg3" and
  // "Qg3+" are treated as the same SAN.
  const stripCheck = (san: string) => san.replace(/[+#]+$/, "");
  const exemptSan = new Set<string>();
  if (playedMove?.san) exemptSan.add(stripCheck(playedMove.san));

  const squaresAll = new Set(allOriginals.match(SQUARE_REGEX) ?? []);
  const squaresPreviews = new Set(previewOriginals.match(SQUARE_REGEX) ?? []);
  for (const sq of squaresAll) {
    if (exemptSquares.has(sq)) continue;
    if (!squaresPreviews.has(sq)) {
      issues.push({
        level: "warn",
        half,
        message: `square "${sq}" appears in text but not in any preview segment's original`,
      });
    }
  }

  const sanAll = new Set(allOriginals.match(SAN_REGEX) ?? []);
  const sanPreviews = new Set(
    (previewOriginals.match(SAN_REGEX) ?? []).map(stripCheck)
  );
  for (const san of sanAll) {
    const normalized = stripCheck(san);
    if (exemptSan.has(normalized)) continue;
    if (!sanPreviews.has(normalized)) {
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

  if (!Array.isArray(segments)) {
    issues.push({ level: "error", half, message: "annotation segments must be an array" });
    return issues;
  }
  if (segments.length === 0) {
    // Zero segments is acceptable when the book has no prose for this move
    // (e.g., a final checkmate where the chapter ends without commentary).
    // If the book does have source paragraphs, the half-move is missing
    // its annotation.
    if (sourceParagraphs.some((p) => p.trim().length > 0)) {
      issues.push({
        level: "error",
        half,
        message: `annotation has no segments but the book has ${sourceParagraphs.length} source paragraph(s) of commentary`,
      });
    }
    return issues;
  }

  // Phase 2: half-moves no longer carry a segment-1 played-move preview.
  // The main board renders the played position; previews exist only for
  // prose that makes a separate board claim. If an item's category is still
  // `played-move`, the per-item check below errors via VALID_CATEGORIES.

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
      issues.push(...validateAttackerCount(seg, half, i));
      issues.push(...validateAttackerPieceNames(seg, half, i));
      issues.push(...validateVariationChain(seg, half, i, playedMove));
      issues.push(...validateInPreviewClaimCoverage(seg, half, i, playedMove));
      issues.push(...validateCompoundPreviewText(seg, half, i));
      issues.push(...validateUnstackVariation(seg, half, i));
      for (let j = 0; j < seg.preview.items.length; j++) {
        issues.push(...validatePreviewItem(seg.preview.items[j], half, i, j));
      }
    }
  }

  issues.push(...coverageChecks(segments, half, playedMove));
  issues.push(...validateSourceRefs(segments, half, normalizedSourceParagraphs));
  issues.push(...validateSourceClaimCoverage(segments, half, normalizedSourceParagraphs));

  return issues;
}

export type { Issue, IssueLevel };

export function validateAnnotation(game: Game, ann: GameAnnotations): Issue[] {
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

// Run main() only when invoked directly. When imported (e.g. by
// build-review-data.ts) we just want the exported helpers, not the CLI exit.
const invokedPath = process.argv[1] ?? "";
if (invokedPath.endsWith("validate-annotation.ts") || invokedPath.endsWith("validate-annotation.js")) {
  main();
}
