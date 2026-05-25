/**
 * Build the review-bugs data file consumed by /review.
 *
 * Workflow:
 *   1. Run the validator across each game.
 *   2. Classify each issue into a bug class (tactical-motif wrong FEN,
 *      blocked slider, pawn direction, etc.).
 *   3. Attach prose context (the half-move's source paragraphs) and the
 *      current preview state.
 *   4. Where mechanically possible, compute a proposed fix.
 *   5. Write app/src/data/review-bugs.json.
 *
 * Usage:
 *   npx tsx scripts/build-review-data.ts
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
} from "../src/types/game";
import { validateAnnotation, type Issue } from "./validate-annotation";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GAMES_DIR = path.join(__dirname, "../src/data/games");
const OUTPUT_PATH = path.join(__dirname, "../src/data/review-bugs.json");
const GAME_IDS = [1, 2, 3];

const SAN_REGEX =
  /\b(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?|[a-h][1-8](?:=[QRBN])?[+#]?)\b/g;

interface BoardSnapshot {
  fen: string;
  highlights: string[];
  arrows: { from: string; to: string }[];
  title: string;
  description: string;
  category: string;
}

interface ProposedFix extends BoardSnapshot {
  rationale: string;
  // When true, applyProposed promotes the segment at bug.segmentIndex from
  // `type: "text"` to `type: "preview"` and attaches the proposed item.
  // Used by the san-square-coverage proposer: when prose names a bare
  // square that no preview anchors, the fix is to promote the text
  // segment carrying that square into a square-reference preview.
  promoteFromText?: boolean;
  // Id to assign to the newly created PreviewItem on a promotion.
  proposedItemId?: string;
}

interface ReviewBug {
  id: string;
  gameId: number;
  half: string;
  san: string | null;
  segmentIndex: number | null;
  itemIndex: number | null;
  bugClass: string;
  severity: "error" | "warn";
  validatorMessage: string;
  prose: string[];
  // The segment's modernized text + source-original text as it appears in
  // the explanation panel today. Critical context for any review decision —
  // especially compound-preview-text bugs where the prose itself is what
  // needs splitting.
  segmentText: string | null;
  segmentOriginal: string | null;
  segmentType: "text" | "preview" | null;
  current: BoardSnapshot | null;
  proposed: ProposedFix | null;
  needsHumanCall: boolean;
}

interface ReviewClass {
  id: string;
  label: string;
  description: string;
  fixRecipe: string | null;
  bugs: ReviewBug[];
}

interface ReviewData {
  generatedAt: string;
  totalBugs: number;
  classes: ReviewClass[];
}

const CLASS_META: Record<string, Omit<ReviewClass, "bugs">> = {
  "tactical-motif-stale-fen": {
    id: "tactical-motif-stale-fen",
    label: "Tactical motif on wrong FEN",
    description:
      "Tactical-motif preview's FEN no longer has the threatening piece on its from-square. The motif was meant to be shown in an earlier (or hypothetical) position.",
    fixRecipe:
      "Find a half-move (played or hypothetical from the prose) whose move lands the piece on the arrow's from-square. Use the FEN after that move as the item FEN.",
  },
  "piece-action-stale-from": {
    id: "piece-action-stale-from",
    label: "Piece-action drawn from empty square",
    description:
      "Piece-action preview's arrow originates from a square that's empty in the depicted FEN. Often the piece has already moved to the arrow's to-square (the from is the piece's pre-move square).",
    fixRecipe:
      "Decide whether the prose is about the piece's motion or its attack. If motion, change category to san-reference or alternative-move. If attack, draw the arrow from the piece's current square.",
  },
  "blocked-slider": {
    id: "blocked-slider",
    label: "Slider arrow blocked in the depicted FEN",
    description:
      "A bishop/rook/queen arrow is blocked by an intervening piece in the depicted FEN. Either the FEN is wrong or the named piece is not actually the attacker.",
    fixRecipe:
      "Identify the correct attacking piece in the FEN (a different piece may be on the right line) or, if the prose implies a hypothetical position, adjust the FEN to clear the blocker.",
  },
  "pawn-direction": {
    id: "pawn-direction",
    label: "Pawn drawn attacking the wrong direction",
    description:
      "An arrow originates from a pawn that doesn't attack the target (e.g., a white pawn drawing toward the first rank). Usually a different piece was meant.",
    fixRecipe:
      "Replace the pawn with the actual attacker on the relevant ray (often a bishop or rook), or correct the target square.",
  },
  "knight-geometry": {
    id: "knight-geometry",
    label: "Knight drawn to a square it can't reach",
    description:
      "A knight arrow's from/to squares don't match a knight's L-shape. Usually the wrong piece was named.",
    fixRecipe:
      "Replace the named piece with the actual attacker on the relevant geometry.",
  },
  "slider-geometry": {
    id: "slider-geometry",
    label: "Slider drawn off its rank/file/diagonal",
    description:
      "A bishop on the wrong color, a rook off-file/off-rank, or a queen off any ray.",
    fixRecipe:
      "Replace with the correct attacker, or change the from/to squares.",
  },
  "attacker-count": {
    id: "attacker-count",
    label: "Attacker/defender count mismatch",
    description:
      "Prose says N attackers but the preview has a different number of arrows converging on the target.",
    fixRecipe:
      "Identify the actual N attackers in the FEN (chess.js can list attackers) and replace the arrows accordingly.",
  },
  "claim-coverage": {
    id: "claim-coverage",
    label: "Named piece-square not visualized",
    description:
      "Prose mentions a piece by square (e.g., 'b6 bishop') but the preview's highlights/arrows don't include that square.",
    fixRecipe:
      "Add the named square to highlights, or add an arrow that involves it.",
  },
  "variation-chain": {
    id: "variation-chain",
    label: "Variation chain integrity broken",
    description:
      "A variation-step's arrow doesn't replay to the next step's FEN.",
    fixRecipe:
      "Re-derive each step's FEN by replaying the chain from the half-move's beforeFen.",
  },
  "san-square-coverage": {
    id: "san-square-coverage",
    label: "Bare square or SAN not anchored to a preview",
    description:
      "A square or SAN appears in the prose but no preview segment's `original` contains it. Per §4(2), bare squares should fall back to a `square-reference` preview that highlights them.",
    fixRecipe:
      "Promote the text segment containing the named square into a square-reference preview highlighting that square.",
  },
  "compound-preview-text": {
    id: "compound-preview-text",
    label: "Preview joins two board ideas",
    description:
      "A preview segment's modernized text joins two distinct board ideas with `while`, `whereas`, `; `, `, but `, etc. Per §8/§9 each idea should be its own preview.",
    fixRecipe:
      "Split the modernization into two sentences and emit two separate preview segments, each with its own visualization. Manual edit — no auto-fix.",
  },
  "unstack-variation": {
    id: "unstack-variation",
    label: "Single-mode preview references multiple moves",
    description:
      "A single-mode preview's text/original references more than one distinct move-numbered token (e.g., `16.Re1` + `16...Bxf2#`). Per §5 every multi-ply variation needs a `variation-step` stack so each ply gets its own board.",
    fixRecipe:
      "Convert the preview from `mode: \"single\"` to `mode: \"stack\"`. Add one item per ply: each step is a `variation-step` (final ply may be `tactical-motif`). FEN of each item is computed by replaying the ply on the previous item's FEN. Manual edit — the structural change isn't auto-proposable.",
  },
  "other": {
    id: "other",
    label: "Other",
    description: "Bugs that don't fit a known class.",
    fixRecipe: null,
  },
};

function loadJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

function classify(message: string): string {
  if (/tactical-motif preview is not a legal attack: no piece on/.test(message))
    return "tactical-motif-stale-fen";
  if (/piece-action preview is not a legal attack: no piece on/.test(message))
    return "piece-action-stale-from";
  if (/(?:weakness-map|geometric-line|counterfactual) preview is not a legal attack: no piece on/.test(message))
    return "tactical-motif-stale-fen"; // same root cause: wrong FEN
  if (/blocked at .* on the way to/.test(message)) return "blocked-slider";
  if (/(?:white|black) pawn on .* does not attack/.test(message)) return "pawn-direction";
  if (/knight on .* does not jump to/.test(message)) return "knight-geometry";
  if (/(?:bishop|rook|queen) on .* (?:is not on|cannot move toward|is blocked)/.test(message))
    return "slider-geometry";
  if (/prose claims .* attackers\/defenders/.test(message)) return "attacker-count";
  if (/prose names a piece on|preview item names a piece on/.test(message)) return "claim-coverage";
  if (/variation-step .* arrow/.test(message) || /variation-step .* FEN does not match/.test(message))
    return "variation-chain";
  if (/appears in text but not in any preview/.test(message)) return "san-square-coverage";
  if (/preview text joins two board ideas/.test(message)) return "compound-preview-text";
  if (/single-mode preview references \d+ distinct move tokens/.test(message)) return "unstack-variation";
  return "other";
}

function getHalfMoveByKey(game: Game, half: string): HalfMove | null {
  if (half === "opening") return null;
  const match = half.match(/^(\d+)([wb])$/);
  if (!match) return null;
  const moveNumber = Number(match[1]);
  const side = match[2] as "w" | "b";
  const move = game.moves.find((m) => m.moveNumber === moveNumber);
  return side === "w" ? move?.white ?? null : move?.black ?? null;
}

function getAnnotationByKey(ann: GameAnnotations, half: string): HalfMoveAnnotation | null {
  if (half === "opening") return ann.opening ?? null;
  const match = half.match(/^(\d+)([wb])$/);
  if (!match) return null;
  const moveNumber = Number(match[1]);
  const side = match[2] as "w" | "b";
  const moveAnn = ann.moves.find((m) => m.moveNumber === moveNumber);
  return side === "w" ? moveAnn?.white ?? null : moveAnn?.black ?? null;
}

function extractSnapshot(item: PreviewItem | null): BoardSnapshot | null {
  if (!item) return null;
  return {
    fen: item.fen,
    highlights: item.highlights ?? [],
    arrows: item.arrows ?? [],
    title: item.title,
    description: item.description,
    category: item.category as string,
  };
}

// Attempt to compute a proposed fix for tactical-motif-stale-fen and
// piece-action-stale-from. The heuristic: parse the prose for an SAN that
// lands a piece on the arrow's from-square (the missing piece). Replay that
// SAN starting from the half-move's fenAfter (or fenBefore for piece-action).
// If exactly one prose SAN qualifies, propose its resulting FEN.
function proposeFix(
  bugClass: string,
  message: string,
  item: PreviewItem,
  playedMove: HalfMove | null,
  prose: string[],
  game: Game
): ProposedFix | null {
  if (bugClass === "claim-coverage") {
    return proposeClaimCoverageFix(message, item);
  }
  if (bugClass === "attacker-count") {
    return proposeAttackerCountFix(message, item, prose);
  }
  if (bugClass === "san-square-coverage") {
    return null; // handled by proposeBareSquareFix at the half-move level
  }
  if (bugClass === "piece-action-stale-from") {
    return proposeDropStaleArrow(message, item);
  }
  if (bugClass === "blocked-slider" && item.category === "piece-action") {
    // Same root cause as attacker-count: the prose names a target square that
    // is attacked by N pieces, but the wrong pieces are drawn. Use chess.js
    // to find the actual attackers.
    const fromAttackerCount = proposeAttackerCountFix(message, item, prose);
    if (fromAttackerCount) return fromAttackerCount;
  }
  if (!playedMove) return null;
  if (bugClass !== "tactical-motif-stale-fen") {
    return null;
  }

  const matchSquare = message.match(/no piece on ([a-h][1-8])/);
  if (!matchSquare) return null;
  const missingFromSquare = matchSquare[1];

  // We need a FEN where the missing piece is on missingFromSquare. Start from
  // a candidate anchor and try replaying each SAN in the prose.
  const proseText = prose.join("\n");
  const sanCandidates = Array.from(new Set(proseText.match(SAN_REGEX) ?? []))
    .filter((san) => san !== playedMove.san)
    .map((san) => san.replace(/[?!]+$/, ""));

  // For tactical-motif on a wrong FEN: typically the prose names a hypothetical
  // move that lands the piece on missingFromSquare. Replay from played fenAfter.
  // For piece-action-stale-from: the piece has already moved from missingFromSquare
  // to elsewhere. The "right" FEN is one where the piece is still on missingFromSquare,
  // which is the previous half-move's fenAfter (i.e., the played fenBefore).

  // Build candidate base FENs to try replaying from.
  const candidates: Array<{ base: string; rationale: string }> = [];
  // Played fenAfter: hypothetical line branches from here.
  candidates.push({ base: playedMove.fenAfter, rationale: "replayed from current position" });
  // fenBefore (= the prior half-move's fenAfter): rolls one move back.
  const prior = priorHalfMoveFenAfter(game, playedMove);
  if (prior) candidates.push({ base: prior, rationale: "rolled back one half-move" });

  for (const { base, rationale } of candidates) {
    for (const san of sanCandidates) {
      const replayed = replaySan(base, san);
      if (!replayed) continue;
      const chess = new Chess(replayed);
      const piece = chess.get(missingFromSquare as Square);
      if (piece) {
        // Found a FEN where the missing piece exists on missingFromSquare.
        return {
          fen: replayed,
          highlights: item.highlights ?? [],
          arrows: item.arrows ?? [],
          title: item.title,
          description: item.description,
          category: item.category as string,
          rationale: `${rationale}, then ${san}`,
        };
      }
    }
  }
  return null;
}

// Propose: drop the redundant arrow whose `from` is empty in the depicted
// FEN. The user's review pattern: piece-action previews shouldn't carry the
// move's own arrow — only consequences/alternatives. If the preview has
// OTHER arrows that survive, dropping the stale one is mechanical. Otherwise
// the user needs to decide what to show instead.
function proposeDropStaleArrow(
  message: string,
  item: PreviewItem
): ProposedFix | null {
  const arrows = item.arrows ?? [];
  if (arrows.length < 2) return null;

  const matchSquare = message.match(/no piece on ([a-h][1-8])/);
  if (!matchSquare) return null;
  const staleSquare = matchSquare[1];

  const chess = new Chess(item.fen);
  const kept = arrows.filter((a) => {
    if (a.from !== staleSquare) return true;
    return !!chess.get(a.from as Square);
  });
  if (kept.length === arrows.length || kept.length === 0) return null;

  const survivingSquares = new Set<string>();
  for (const a of kept) {
    survivingSquares.add(a.from);
    survivingSquares.add(a.to);
  }
  const newHighlights = (item.highlights ?? []).filter((sq) => survivingSquares.has(sq));

  return {
    fen: item.fen,
    highlights: newHighlights,
    arrows: kept,
    title: item.title,
    description: item.description,
    category: item.category as string,
    rationale: `drop the redundant ${staleSquare}-> motion arrow (the move itself doesn't need a preview arrow)`,
  };
}

// Propose: add the named square to highlights. Cheap, mechanical, almost
// always the right move. Validator message is "prose names a piece on X" or
// "preview item names a piece on X".
function proposeClaimCoverageFix(
  message: string,
  item: PreviewItem
): ProposedFix | null {
  const match = message.match(/names a piece on ([a-h][1-8])/);
  if (!match) return null;
  const sq = match[1];
  if ((item.highlights ?? []).includes(sq)) return null;
  return {
    fen: item.fen,
    highlights: [...(item.highlights ?? []), sq],
    arrows: item.arrows ?? [],
    title: item.title,
    description: item.description,
    category: item.category as string,
    rationale: `add highlight on ${sq} (the named piece's square)`,
  };
}

// Propose: replace arrows with the actual attackers of the target square in
// the depicted FEN. Heuristic: target square is the most-converged-on square
// in the current arrows.
function proposeAttackerCountFix(
  message: string,
  item: PreviewItem,
  prose: string[]
): ProposedFix | null {
  const tally = new Map<string, number>();
  for (const arrow of item.arrows ?? []) {
    tally.set(arrow.to, (tally.get(arrow.to) ?? 0) + 1);
  }
  let bestTarget: string | null = null;
  let bestCount = 0;
  for (const [sq, count] of tally) {
    if (count > bestCount) {
      bestCount = count;
      bestTarget = sq;
    }
  }
  if (!bestTarget) return null;

  // Default to the side that JUST moved (= opposite of side-to-move). After
  // a move that creates an attack pattern, the prose narrates the moving
  // side as the attacker, so this is right most of the time.
  const chess = new Chess(item.fen);
  let attackerColor: "w" | "b" = chess.turn() === "w" ? "b" : "w";

  // Override only on an unambiguous prose signal of the OTHER color attacking.
  const proseText = prose.join(" ").toLowerCase();
  const blackAttacks = /black[\s\w,]{0,40}attacks?/.test(proseText);
  const whiteAttacks = /white[\s\w,]{0,40}attacks?/.test(proseText);
  if (blackAttacks && !whiteAttacks) attackerColor = "b";
  else if (whiteAttacks && !blackAttacks) attackerColor = "w";

  const attackerSquares: string[] = chess.attackers(bestTarget as Square, attackerColor);
  if (attackerSquares.length === 0) return null;

  const newArrows = attackerSquares.map((from) => ({ from, to: bestTarget! }));
  const newHighlights = Array.from(
    new Set([...(item.highlights ?? []), bestTarget, ...attackerSquares])
  );

  return {
    fen: item.fen,
    highlights: newHighlights,
    arrows: newArrows,
    title: item.title,
    description: item.description,
    category: item.category as string,
    rationale: `redraw arrows from the ${attackerColor === "w" ? "white" : "black"} pieces that actually attack ${bestTarget}: ${attackerSquares.join(", ")}`,
  };
}

function priorHalfMoveFenAfter(game: Game, current: HalfMove): string | null {
  let prev: HalfMove | null = null;
  for (const move of game.moves) {
    if (move.white) {
      if (move.white === current) return prev?.fenAfter ?? new Chess().fen();
      prev = move.white;
    }
    if (move.black) {
      if (move.black === current) return prev?.fenAfter ?? new Chess().fen();
      prev = move.black;
    }
  }
  return null;
}

function replaySan(fen: string, san: string): string | null {
  try {
    const chess = new Chess(fen);
    const result = chess.move(san);
    return result ? chess.fen() : null;
  } catch {
    return null;
  }
}

// Short content hash for stable bug ids that survive regeneration as long as
// the underlying issue (segment + item + message) hasn't changed.
function shortHash(input: string): string {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = ((h << 5) - h + input.charCodeAt(i)) | 0;
  }
  return Math.abs(h).toString(36).slice(0, 6);
}

// Bare-square coverage proposer. Runs at the half-move level (no specific
// item). When the validator reports "square X appears in text but not in any
// preview", find the text segment that mentions X in its `original` or
// `text`, and propose promoting it to a square-reference preview that
// highlights X. Returns the segment index alongside the fix so the apply
// script knows which segment to convert.
function proposeBareSquareFix(
  message: string,
  annotation: HalfMoveAnnotation,
  playedMove: HalfMove | null,
  gameId: number,
  half: string
): { segmentIndex: number; fix: ProposedFix } | null {
  if (!playedMove?.fenAfter) return null;
  const match = message.match(/square "([a-h][1-8])" appears/);
  if (!match) return null;
  const square = match[1];
  const segments = annotation.segments;
  // Find the first text segment whose original or text mentions the square
  // as a stand-alone token. Prefer text segments over previews so we don't
  // overwrite an existing visualization.
  const squareRegex = new RegExp(`\\b${square}\\b`);
  let segIdx = -1;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg.type !== "text") continue;
    if (squareRegex.test(seg.original) || squareRegex.test(seg.text)) {
      segIdx = i;
      break;
    }
  }
  if (segIdx === -1) return null;

  return {
    segmentIndex: segIdx,
    fix: {
      fen: playedMove.fenAfter,
      highlights: [square],
      arrows: [],
      title: `${square} (named in prose)`,
      description: `The prose names ${square} as a key square in this position.`,
      category: "square-reference",
      rationale: `promote text segment to a square-reference preview highlighting ${square}`,
      promoteFromText: true,
      proposedItemId: `game-${String(gameId).padStart(2, "0")}-${half}-square-reference-${segIdx + 1}`,
    },
  };
}

function buildBugForIssue(
  game: Game,
  ann: GameAnnotations,
  issue: Issue,
  _bugIndex: number
): ReviewBug | null {
  const playedMove = getHalfMoveByKey(game, issue.half);
  const annotation = getAnnotationByKey(ann, issue.half);

  let segment: AnnotationSegment | null = null;
  let item: PreviewItem | null = null;
  if (annotation && issue.segment !== undefined) {
    segment = annotation.segments[issue.segment] ?? null;
    if (segment?.type === "preview" && issue.item !== undefined) {
      item = segment.preview.items[issue.item] ?? null;
    } else if (segment?.type === "preview") {
      item = segment.preview.items[0] ?? null;
    }
  }

  const bugClass = classify(issue.message);
  const prose: string[] = playedMove?.explanation?.source?.paragraphs ?? [];
  const current = extractSnapshot(item);
  let proposed = item
    ? proposeFix(bugClass, issue.message, item, playedMove, prose, game)
    : null;

  // Bare-square coverage runs at the half-move level (no item index) and
  // returns a segment-promotion proposal that the apply script handles
  // specially.
  let resolvedSegmentIndex: number | null = issue.segment ?? null;
  if (!proposed && bugClass === "san-square-coverage" && annotation) {
    const bareSquare = proposeBareSquareFix(
      issue.message,
      annotation,
      playedMove,
      game.id,
      issue.half
    );
    if (bareSquare) {
      proposed = bareSquare.fix;
      resolvedSegmentIndex = bareSquare.segmentIndex;
    }
  }

  // Look up the (possibly resolved) segment for display context.
  const displaySegment =
    resolvedSegmentIndex !== null && annotation
      ? annotation.segments[resolvedSegmentIndex] ?? null
      : null;

  return {
    id: `g${game.id}-${issue.half}-${resolvedSegmentIndex ?? "x"}-${issue.item ?? "x"}-${shortHash(issue.message)}`,
    gameId: game.id,
    half: issue.half,
    san: playedMove?.san ?? null,
    segmentIndex: resolvedSegmentIndex,
    itemIndex: issue.item ?? null,
    bugClass,
    severity: issue.level,
    validatorMessage: issue.message,
    prose,
    segmentText: displaySegment?.text ?? null,
    segmentOriginal: displaySegment?.original ?? null,
    segmentType: displaySegment?.type ?? null,
    current,
    proposed,
    needsHumanCall: proposed === null && bugClass !== "san-square-coverage",
  };
}

function main(): void {
  const bugs: ReviewBug[] = [];
  let counter = 0;
  for (const id of GAME_IDS) {
    const pad = String(id).padStart(2, "0");
    const game = loadJson<Game>(path.join(GAMES_DIR, `game-${pad}.json`));
    const ann = loadJson<GameAnnotations>(path.join(GAMES_DIR, `game-${pad}.annotation.json`));
    const issues = validateAnnotation(game, ann);
    for (const issue of issues) {
      const bug = buildBugForIssue(game, ann, issue, counter++);
      if (bug) bugs.push(bug);
    }
  }

  // Group into classes in the canonical order from CLASS_META.
  const classOrder = Object.keys(CLASS_META);
  const classes: ReviewClass[] = classOrder.map((classId) => {
    const meta = CLASS_META[classId];
    return {
      id: classId,
      label: meta.label,
      description: meta.description,
      fixRecipe: meta.fixRecipe,
      bugs: bugs.filter((b) => b.bugClass === classId),
    };
  });

  const data: ReviewData = {
    generatedAt: new Date().toISOString(),
    totalBugs: bugs.length,
    classes: classes.filter((c) => c.bugs.length > 0),
  };

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(data, null, 2) + "\n", "utf-8");
  console.log(`Wrote ${bugs.length} bugs across ${data.classes.length} class(es) to ${path.relative(process.cwd(), OUTPUT_PATH)}`);
  for (const cls of data.classes) {
    const withProposed = cls.bugs.filter((b) => b.proposed !== null).length;
    console.log(`  ${cls.label}: ${cls.bugs.length} (${withProposed} with proposed fix)`);
  }
}

main();
