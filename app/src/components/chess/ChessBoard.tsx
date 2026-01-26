"use client";

import { Chessboard } from "react-chessboard";
import { useGame } from "@/context/GameContext";

export function ChessBoard() {
  const { currentFen, lastMove } = useGame();

  const customSquareStyles: Record<string, React.CSSProperties> = {};

  if (lastMove) {
    const highlightColor = "rgba(99, 102, 241, 0.5)"; // Indigo-500 with opacity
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
          darkSquareStyle: { backgroundColor: "#64748b" }, // Slate-500
          lightSquareStyle: { backgroundColor: "#e2e8f0" }, // Slate-200
          animationDurationInMs: 200,
        }}
      />
    </div>
  );
}
