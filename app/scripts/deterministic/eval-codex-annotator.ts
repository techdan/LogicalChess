import * as fs from "fs";
import * as path from "path";
import { Game, GameAnnotations, HalfMoveAnnotation } from "../../src/types/game";
import { annotateGameCodex } from "./lib/codexAnnotator";

type SideKey = "white" | "black";
type SideLetter = "w" | "b";

interface ArrowExpectation {
  from?: string;
  to?: string | string[];
}

interface SegmentExpectation {
  gamePath: string;
  label: string;
  moveNumber: number;
  side: SideKey;
  segmentOriginal: string;
  arrow?: ArrowExpectation;
}

const GAME_PATHS: Record<string, string> = {
  game01: path.join(__dirname, "../../src/data/games/game-01.json"),
  game02: path.join(__dirname, "../../src/data/games/game-02.json"),
};

// Targeted regression checks for known tricky cases.
const EXPECTATIONS: SegmentExpectation[] = [
  {
    gamePath: GAME_PATHS.game02,
    label: "Game 2: 2...Nc6 should show b8 -> c6",
    moveNumber: 2,
    side: "black",
    segmentOriginal: "b8",
    arrow: { from: "b8", to: "c6" },
  },
  {
    gamePath: GAME_PATHS.game02,
    label: "Game 2: 3.Bc4 should show c4 -> f7",
    moveNumber: 3,
    side: "white",
    segmentOriginal: "f7",
    arrow: { from: "c4", to: "f7" },
  },
  {
    gamePath: GAME_PATHS.game02,
    label: "Game 2: 7.d5 range from b6 bishop should show a forward ray",
    moveNumber: 7,
    side: "white",
    segmentOriginal: "b6",
    arrow: { from: "b6", to: ["f2", "g1"] },
  },
];

function loadGame(gamePath: string): Game {
  return JSON.parse(fs.readFileSync(gamePath, "utf8")) as Game;
}

function cloneGame(game: Game): Game {
  return JSON.parse(JSON.stringify(game)) as Game;
}

function getAnnotation(
  annotations: GameAnnotations,
  moveNumber: number,
  side: SideKey
): HalfMoveAnnotation | null {
  const move = annotations.moves.find((m) => m.moveNumber === moveNumber);
  if (!move) return null;
  return side === "white" ? move.white ?? null : move.black ?? null;
}

function sideToLetter(side: SideKey): SideLetter {
  return side === "white" ? "w" : "b";
}

function arrowMatches(expectation: ArrowExpectation | undefined, arrows: { from: string; to: string }[]): boolean {
  if (!expectation) return true;
  if (arrows.length === 0) return false;

  return arrows.some((a) => {
    const fromOk = expectation.from ? a.from === expectation.from : true;
    const toOk = expectation.to
      ? Array.isArray(expectation.to)
        ? expectation.to.includes(a.to)
        : a.to === expectation.to
      : true;
    return fromOk && toOk;
  });
}

function runExpectations(annotations: GameAnnotations, gamePath: string): string[] {
  const failures: string[] = [];
  const scoped = EXPECTATIONS.filter((e) => path.resolve(e.gamePath) === path.resolve(gamePath));

  for (const exp of scoped) {
    const annotation = getAnnotation(annotations, exp.moveNumber, exp.side);
    const moveLabel = `${exp.moveNumber}${sideToLetter(exp.side)}`;

    if (!annotation?.segments) {
      failures.push(`${exp.label}: missing segments at ${moveLabel}`);
      continue;
    }

    const segment = annotation.segments.find(
      (s) => (s.original ?? "").trim() === exp.segmentOriginal
    );

    if (!segment) {
      failures.push(`${exp.label}: segment "${exp.segmentOriginal}" not found at ${moveLabel}`);
      continue;
    }

    const arrows = segment.board?.arrows ?? [];
    if (!arrowMatches(exp.arrow, arrows)) {
      failures.push(
        `${exp.label}: arrows ${JSON.stringify(arrows)} did not match expectation ${JSON.stringify(exp.arrow)}`
      );
    }
  }

  return failures;
}

function countSuspiciousCastlingArrows(annotations: GameAnnotations): number {
  let suspicious = 0;

  const scan = (
    segments: Array<{ original?: string; board?: { arrows?: { from: string; to: string }[] } }> | undefined
  ): void => {
    if (!segments) return;
    for (const s of segments) {
      const arrows = s.board?.arrows ?? [];
      const hasCastleArrow = arrows.some(
        (a) =>
          (a.from === "e1" && a.to === "g1") ||
          (a.from === "e8" && a.to === "g8") ||
          (a.from === "e1" && a.to === "c1") ||
          (a.from === "e8" && a.to === "c8")
      );
      if (hasCastleArrow && !(s.original ?? "").includes("O-O")) {
        suspicious++;
      }
    }
  };

  if (annotations.opening?.segments) {
    scan(annotations.opening.segments);
  }

  for (const move of annotations.moves) {
    scan(move.white?.segments);
    scan(move.black?.segments);
  }

  return suspicious;
}

function summarize(annotations: GameAnnotations): { halfMoves: number; clickable: number; missingText: number } {
  let halfMoves = 0;
  let clickable = 0;
  let missingText = 0;

  const scan = (half: HalfMoveAnnotation | null | undefined): void => {
    if (!half?.segments) return;
    for (const s of half.segments) {
      if (s.type === "clickable") clickable++;
      if (!s.text || !s.text.trim()) missingText++;
    }
  };

  scan(annotations.opening ?? null);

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

  return { halfMoves, clickable, missingText };
}

function main(): void {
  const games = [GAME_PATHS.game01, GAME_PATHS.game02]
    .filter((p) => fs.existsSync(p))
    .map((p) => ({ path: p, game: loadGame(p) }));

  if (games.length === 0) {
    console.error("No game JSON files found to evaluate.");
    process.exitCode = 1;
    return;
  }

  console.log("Evaluating Codex annotator in-memory (no writes)...");

  let totalFailures = 0;

  for (const entry of games) {
    const clone = cloneGame(entry.game);
    const { annotations, stats } = annotateGameCodex(clone, undefined, { mode: "overwrite" });
    const summary = summarize(annotations);
    const failures = runExpectations(annotations, entry.path);
    const castlingIssues = countSuspiciousCastlingArrows(annotations);

    totalFailures += failures.length;

    console.log(`\nGame: ${path.basename(entry.path)}`);
    console.log(`Half-moves: ${summary.halfMoves}`);
    console.log(`Clickable segments: ${summary.clickable}`);
    console.log(`Missing text: ${summary.missingText}`);
    console.log(`Suspicious castling arrows: ${castlingIssues}`);
    console.log(`Half-moves updated (overwrite mode): ${stats.annotatedHalfMoves}`);

    if (failures.length > 0) {
      console.log("Expectation failures:");
      for (const f of failures) console.log(`- ${f}`);
    }
  }

  if (totalFailures > 0) {
    process.exitCode = 1;
    return;
  }

  console.log("\nAll expectations passed.");
}

main();
