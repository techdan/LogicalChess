/**
 * Claude Annotation Coordinator
 *
 * This script coordinates Claude annotation generation for chess game explanations.
 * It does NOT make API calls - instead it prepares data for Task agents to process.
 *
 * Usage:
 *   npx tsx scripts/annotate-game-claude.ts <gameNumber> [options]
 *
 * Options:
 *   --list              List all moves that need annotation
 *   --prompt <key>      Generate prompt for a specific move (e.g., "intro", "1w", "1b", "2w")
 *   --write <key>       Write annotation data from stdin for a specific move
 *   --mode overwrite    Overwrite existing annotations (default: fill-missing)
 *
 * Examples:
 *   npx tsx scripts/annotate-game-claude.ts 1 --list
 *   npx tsx scripts/annotate-game-claude.ts 1 --prompt 1w
 *   echo '[...]' | npx tsx scripts/annotate-game-claude.ts 1 --write 1w
 */

import * as fs from "fs";
import * as path from "path";
import { Game, AlternativeAnalysis } from "../src/types/game";

interface GameAnnotations {
  gameId: number;
  annotator: "claude";
  opening?: { segments: AnnotationSegment[] };
  moves: MoveAnnotation[];
}

interface MoveAnnotation {
  moveNumber: number;
  white?: { segments: AnnotationSegment[] };
  black?: { segments: AnnotationSegment[] };
}

interface AnnotationSegment {
  type: "text" | "clickable";
  original: string;
  text: string;
  board?: {
    description: string;
    fen: string;
    highlights: string[];
    arrows?: { from: string; to: string }[];
  };
  newParagraph?: boolean;
}

type AnnotateMode = "fill-missing" | "overwrite";

interface MoveInfo {
  key: string;
  san: string;
  fenAfter: string;
  original: string;
  paragraphs: string[];
  hasAnnotation: boolean;
  alternativeAnalysis?: AlternativeAnalysis[];
  isResign: boolean;
}

// Paths
function getGamePath(gameNumber: string): string {
  const paddedNum = gameNumber.toString().padStart(2, "0");
  return path.join(__dirname, `../src/data/games/game-${paddedNum}.json`);
}

function getAnnotationPath(gameNumber: string): string {
  const paddedNum = gameNumber.toString().padStart(2, "0");
  return path.join(__dirname, `../src/data/games/game-${paddedNum}.claude.json`);
}

// Load game data
function loadGame(gameNumber: string): Game {
  const gamePath = getGamePath(gameNumber);
  if (!fs.existsSync(gamePath)) {
    throw new Error(`Game file not found: ${gamePath}`);
  }
  return JSON.parse(fs.readFileSync(gamePath, "utf8")) as Game;
}

// Load or create annotation file
function loadAnnotations(gameNumber: string, gameId: number): GameAnnotations {
  const annotationPath = getAnnotationPath(gameNumber);
  if (fs.existsSync(annotationPath)) {
    return JSON.parse(fs.readFileSync(annotationPath, "utf8")) as GameAnnotations;
  }
  return {
    gameId,
    annotator: "claude",
    moves: [],
  };
}

// Save annotation file
function saveAnnotations(gameNumber: string, annotations: GameAnnotations): void {
  const annotationPath = getAnnotationPath(gameNumber);
  fs.writeFileSync(annotationPath, JSON.stringify(annotations, null, 2));
  console.log(`Saved: ${annotationPath}`);
}

// Split text into paragraphs (fallback if source.paragraphs not available)
function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}

// Get paragraphs from explanation, preferring source.paragraphs
function getParagraphs(explanation: { original: string; source?: { paragraphs: string[] } }): string[] {
  if (explanation.source?.paragraphs?.length) {
    return explanation.source.paragraphs;
  }
  return splitParagraphs(explanation.original);
}

// Get all moves that can be annotated
function getAllMoves(game: Game, annotations: GameAnnotations): MoveInfo[] {
  const moves: MoveInfo[] = [];

  // Opening (intro)
  if (game.opening) {
    const hasAnnotation = !!annotations.opening?.segments?.length;
    moves.push({
      key: "intro",
      san: "Introduction",
      fenAfter: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
      original: game.opening.original,
      paragraphs: getParagraphs(game.opening),
      hasAnnotation,
      alternativeAnalysis: undefined,
      isResign: false,
    });
  }

  // Each half-move
  for (const move of game.moves) {
    if (move.white) {
      const moveAnnotation = annotations.moves.find((m) => m.moveNumber === move.moveNumber);
      const hasAnnotation = !!moveAnnotation?.white?.segments?.length;
      moves.push({
        key: `${move.moveNumber}w`,
        san: `${move.moveNumber}. ${move.white.san}`,
        fenAfter: move.white.fenAfter,
        original: move.white.explanation.original,
        paragraphs: getParagraphs(move.white.explanation),
        hasAnnotation,
        alternativeAnalysis: move.white.explanation.alternativeAnalysis,
        isResign: move.white.san === "Resigns",
      });
    }
    if (move.black) {
      const moveAnnotation = annotations.moves.find((m) => m.moveNumber === move.moveNumber);
      const hasAnnotation = !!moveAnnotation?.black?.segments?.length;
      moves.push({
        key: `${move.moveNumber}b`,
        san: `${move.moveNumber}... ${move.black.san}`,
        fenAfter: move.black.fenAfter,
        original: move.black.explanation.original,
        paragraphs: getParagraphs(move.black.explanation),
        hasAnnotation,
        alternativeAnalysis: move.black.explanation.alternativeAnalysis,
        isResign: move.black.san === "Resigns",
      });
    }
  }

  return moves;
}

// Generate prompt for a move
function generatePrompt(moveInfo: MoveInfo): string {
  const paragraphList = moveInfo.paragraphs
    .map((p, i) => `P${i + 1}: ${p}`)
    .join("\n");

  const altList = (moveInfo.alternativeAnalysis || [])
    .map((alt, i) => {
      const quote = alt.quote.replace(/\s+/g, " ").trim();
      return `A${i + 1}: ${alt.san} | ${alt.fen} | ${alt.assessment} | ${quote}`;
    })
    .join("\n");

  const resignNote = moveInfo.isResign
    ? "\nNote: This is a resignation. Use the last played position (FEN above) for any board visuals.\n"
    : "";

  return `You are analyzing chess move explanations for an interactive learning app.

Move: ${moveInfo.san}
FEN after move: ${moveInfo.fenAfter}
${resignNote}

Explanation (${moveInfo.paragraphs.length} paragraphs):
${paragraphList}

${altList ? `Alternative analysis (optional):\n${altList}\n` : ""}

Return ONLY a valid JSON array with segments. Make text clickable when it provides PEDAGOGICALLY VALUABLE board visualizations:

MAKE CLICKABLE:
- Specific squares: "c5, d5, e5 and f5"
- Move notations: "h6 or a6"
- Comparative examples: "A knight in the center attacks 8 squares, at the side only 4"
- Future positions: "2 d4"
- Piece power demonstrations with specific squares/positions
- Diagonal/file/rank references: "the f1-bishop can reach a6"
- Alternative move quotes: "2...f6: 'Terrible!...'"
- Square/action mentions even without notation: "guard h2", "the g3-square"

DO NOT MAKE CLICKABLE:
- Abstract words without specific squares: "the center" alone
- Generic principles without showing HOW
- Text where visualization adds no pedagogical value

BOARD CONTEXT:
- Default to full game positions (use the real FEN after the referenced move/line)
- Use simplified/minimal boards ONLY for abstract comparisons (e.g., center vs edge)
- If a sentence references multiple moves/plies, split it into separate segments
- Every move notation shown in text must be clickable
- Walk the reader through every described step
- For alternative moves, use the provided alternative FEN; if none is provided, keep the alternative text non-clickable

CRITICAL: For comparative examples (knight center vs edge, etc.), create SEPARATE clickable segments for each comparison point.

Segment structure (uses "text" field for modernized text):
{
  "type": "text" | "clickable",
  "original": "original book text for this segment",
  "text": "Claude's 5th-grade simplified text",
  "board": {  // only for clickable
    "description": "what this visualization teaches",
    "fen": "accurate FEN position",
    "highlights": ["e4", "d4"],
    "arrows": [{ "from": "e4", "to": "e5" }]
  },
  "newParagraph": true  // true for P2+ or paragraph starts
}

Return ONLY the JSON array, no markdown code blocks or explanations.`;
}

// Write annotation for a specific move
function writeAnnotation(
  annotations: GameAnnotations,
  key: string,
  segments: AnnotationSegment[]
): void {
  if (key === "intro") {
    annotations.opening = { segments };
    return;
  }

  const match = key.match(/^(\d+)(w|b)$/);
  if (!match) {
    throw new Error(`Invalid move key: ${key}`);
  }

  const moveNumber = parseInt(match[1], 10);
  const side = match[2] as "w" | "b";

  let moveAnnotation = annotations.moves.find((m) => m.moveNumber === moveNumber);
  if (!moveAnnotation) {
    moveAnnotation = { moveNumber };
    annotations.moves.push(moveAnnotation);
    // Keep moves sorted
    annotations.moves.sort((a, b) => a.moveNumber - b.moveNumber);
  }

  if (side === "w") {
    moveAnnotation.white = { segments };
  } else {
    moveAnnotation.black = { segments };
  }
}

// Parse command line arguments
function parseArgs(args: string[]): {
  gameNumber: string;
  action: "list" | "prompt" | "write" | "help";
  key?: string;
  mode: AnnotateMode;
} {
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    return { gameNumber: "", action: "help", mode: "fill-missing" };
  }

  const gameNumber = args[0];
  let action: "list" | "prompt" | "write" | "help" = "list";
  let key: string | undefined;
  let mode: AnnotateMode = "fill-missing";

  for (let i = 1; i < args.length; i++) {
    if (args[i] === "--list") {
      action = "list";
    } else if (args[i] === "--prompt" && args[i + 1]) {
      action = "prompt";
      key = args[i + 1];
      i++;
    } else if (args[i] === "--write" && args[i + 1]) {
      action = "write";
      key = args[i + 1];
      i++;
    } else if (args[i] === "--mode" && args[i + 1]) {
      mode = args[i + 1] as AnnotateMode;
      i++;
    }
  }

  return { gameNumber, action, key, mode };
}

// Read stdin
async function readStdin(): Promise<string> {
  return new Promise((resolve) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => (data += chunk));
    process.stdin.on("end", () => resolve(data.trim()));
  });
}

// Main
async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));

  if (args.action === "help") {
    console.log(`
Claude Annotation Coordinator

Usage:
  npx tsx scripts/annotate-game-claude.ts <gameNumber> [options]

Options:
  --list              List all moves and their annotation status
  --prompt <key>      Generate prompt for a specific move
  --write <key>       Write annotation data from stdin for a specific move
  --mode overwrite    Overwrite existing annotations (default: fill-missing)

Move keys:
  intro     Opening/introduction text
  1w        Move 1, white
  1b        Move 1, black
  2w        Move 2, white
  ...

Examples:
  npx tsx scripts/annotate-game-claude.ts 1 --list
  npx tsx scripts/annotate-game-claude.ts 1 --prompt 1w
  echo '[{"type":"text",...}]' | npx tsx scripts/annotate-game-claude.ts 1 --write 1w
`);
    return;
  }

  const game = loadGame(args.gameNumber);
  const annotations = loadAnnotations(args.gameNumber, game.id);
  const allMoves = getAllMoves(game, annotations);

  if (args.action === "list") {
    console.log(`\nGame ${args.gameNumber} - Claude Annotation Status\n`);
    console.log("Key\t\tMove\t\t\t\tAnnotated");
    console.log("-".repeat(60));
    for (const move of allMoves) {
      const status = move.hasAnnotation ? "Yes" : "No";
      const keyPadded = move.key.padEnd(8);
      const sanPadded = move.san.padEnd(24);
      console.log(`${keyPadded}\t${sanPadded}\t${status}`);
    }

    const annotated = allMoves.filter((m) => m.hasAnnotation).length;
    console.log(`\nTotal: ${allMoves.length} moves, ${annotated} annotated, ${allMoves.length - annotated} remaining`);

    if (args.mode === "fill-missing") {
      const missing = allMoves.filter((m) => !m.hasAnnotation);
      if (missing.length > 0) {
        console.log(`\nNext move to annotate: ${missing[0].key} (${missing[0].san})`);
      }
    }
    return;
  }

  if (args.action === "prompt") {
    const moveInfo = allMoves.find((m) => m.key === args.key);
    if (!moveInfo) {
      console.error(`Move not found: ${args.key}`);
      console.error(`Valid keys: ${allMoves.map((m) => m.key).join(", ")}`);
      process.exit(1);
    }

    if (moveInfo.hasAnnotation && args.mode !== "overwrite") {
      console.error(`Move ${args.key} already has annotations. Use --mode overwrite to replace.`);
      process.exit(1);
    }

    console.log(generatePrompt(moveInfo));
    return;
  }

  if (args.action === "write") {
    if (!args.key) {
      console.error("Missing move key for --write");
      process.exit(1);
    }

    const moveInfo = allMoves.find((m) => m.key === args.key);
    if (!moveInfo) {
      console.error(`Move not found: ${args.key}`);
      process.exit(1);
    }

    const input = await readStdin();
    if (!input) {
      console.error("No input received on stdin");
      process.exit(1);
    }

    let segments: AnnotationSegment[];
    try {
      segments = JSON.parse(input);
      if (!Array.isArray(segments)) {
        throw new Error("Expected JSON array");
      }
    } catch (e) {
      console.error(`Invalid JSON input: ${e}`);
      process.exit(1);
    }

    writeAnnotation(annotations, args.key, segments);
    saveAnnotations(args.gameNumber, annotations);
    console.log(`Wrote ${segments.length} segments for ${args.key}`);
    return;
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
