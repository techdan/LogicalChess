"use client";

import { useGame } from "@/context/GameContext";
import { useTheme } from "@/context/ThemeContext";
import { PieceType } from "@/types/game";
import { useMemo } from "react";

const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const PIECE_SYMBOLS: Record<PieceType, string> = {
  p: "♟\uFE0E",
  n: "♞\uFE0E",
  b: "♝\uFE0E",
  r: "♜\uFE0E",
  q: "♛\uFE0E",
  k: "♚\uFE0E",
};

interface CapturedPiecesData {
  whiteCaptured: PieceType[];
  blackCaptured: PieceType[];
  whitePoints: number;
  blackPoints: number;
  advantage: number; // positive = white ahead, negative = black ahead
}

export function CapturedPieces() {
  const { state } = useGame();
  const { colorTheme } = useTheme();
  const { game, currentMoveIndex } = state;

  const themeClasses =
    colorTheme === "orange"
      ? "text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/30"
      : "text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30";

  const capturedData = useMemo((): CapturedPiecesData => {
    const whiteCaptured: PieceType[] = [];
    const blackCaptured: PieceType[] = [];

    // Collect all captures up to current move
    let halfMoveCount = 0;
    for (const move of game.moves) {
      if (move.white) {
        if (halfMoveCount <= currentMoveIndex && move.white.captured) {
          whiteCaptured.push(move.white.captured);
        }
        halfMoveCount++;
      }
      if (move.black) {
        if (halfMoveCount <= currentMoveIndex && move.black.captured) {
          blackCaptured.push(move.black.captured);
        }
        halfMoveCount++;
      }
    }

    // Calculate points
    const whitePoints = whiteCaptured.reduce(
      (sum, piece) => sum + PIECE_VALUES[piece],
      0
    );
    const blackPoints = blackCaptured.reduce(
      (sum, piece) => sum + PIECE_VALUES[piece],
      0
    );

    return {
      whiteCaptured,
      blackCaptured,
      whitePoints,
      blackPoints,
      advantage: whitePoints - blackPoints,
    };
  }, [game, currentMoveIndex]);

  // Sort pieces by value (highest first)
  const sortedWhiteCaptured = [...capturedData.whiteCaptured].sort(
    (a, b) => PIECE_VALUES[b] - PIECE_VALUES[a]
  );
  const sortedBlackCaptured = [...capturedData.blackCaptured].sort(
    (a, b) => PIECE_VALUES[b] - PIECE_VALUES[a]
  );

  if (sortedWhiteCaptured.length === 0 && sortedBlackCaptured.length === 0) {
    return null;
  }

  return (
    <div className="mt-1 flex w-full max-w-[450px] items-center justify-between px-1 text-sm">
      {/* White's captures (Pieces White captured -> Black pieces) */}
      <div className="flex items-center gap-1">
        <div className="flex items-center gap-0.5 min-h-[1.5rem]">
          {sortedWhiteCaptured.map((piece, idx) => (
            <span key={idx} className="text-black dark:text-gray-200 text-xl leading-none select-none filter drop-shadow-sm">
              {PIECE_SYMBOLS[piece]}
            </span>
          ))}
        </div>
        {capturedData.advantage > 0 && (
          <span className={`ml-2 font-bold text-xs px-1.5 py-0.5 rounded ${themeClasses}`}>
            +{capturedData.advantage}
          </span>
        )}
      </div>

      {/* Black's captures (Pieces Black captured -> White pieces) */}
      <div className="flex items-center gap-1">
        {capturedData.advantage < 0 && (
          <span className={`mr-2 font-bold text-xs px-1.5 py-0.5 rounded ${themeClasses}`}>
            +{Math.abs(capturedData.advantage)}
          </span>
        )}
        <div className="flex items-center gap-0.5 min-h-[1.5rem]">
          {sortedBlackCaptured.map((piece, idx) => (
            <span key={idx} className="text-gray-400 dark:text-gray-500 text-xl leading-none select-none filter drop-shadow-sm">
              {PIECE_SYMBOLS[piece]}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
