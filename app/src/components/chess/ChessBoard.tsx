"use client";

import { Chessboard } from "react-chessboard";
import { useGame } from "@/context/GameContext";

import { useTheme } from "@/context/ThemeContext";

export function ChessBoard() {
  const { currentFen, lastMove } = useGame();
  const { colorTheme } = useTheme();

  const customSquareStyles: Record<string, React.CSSProperties> = {};

  if (lastMove) {
    const highlightColor =
      colorTheme === "orange"
        ? "rgba(255, 170, 0, 0.5)" // Golden Orange
        : "rgba(99, 102, 241, 0.5)"; // Indigo-500

    customSquareStyles[lastMove.from] = { backgroundColor: highlightColor };
    customSquareStyles[lastMove.to] = { backgroundColor: highlightColor };
  }

  return (
    <div className="w-full max-w-[500px] aspect-square shadow-xl rounded-lg overflow-hidden ring-1 ring-black/5 dark:ring-white/10">
      <Chessboard
        options={{
          position: currentFen,
          allowDragging: false,
          boardOrientation: "white",
          squareStyles: customSquareStyles,
          darkSquareStyle: colorTheme === "orange" ? undefined : { backgroundColor: "#64748b" }, // Default vs Slate-500
          lightSquareStyle: colorTheme === "orange" ? undefined : { backgroundColor: "#e2e8f0" }, // Default vs Slate-200
          animationDurationInMs: 200,
        }}
      />
    </div>
  );
}
