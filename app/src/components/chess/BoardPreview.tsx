"use client";

import { Chessboard } from "react-chessboard";
import { X } from "lucide-react";
import { usePreviewBoard } from "@/context/PreviewBoardContext";

import { useTheme } from "@/context/ThemeContext";

export function BoardPreview() {
  const { previewBoard, hidePreview } = usePreviewBoard();
  const { colorTheme } = useTheme();

  if (!previewBoard) {
    return null;
  }

  const highlightColor =
    colorTheme === "orange"
      ? "rgba(255, 170, 0, 0.5)" // Golden Orange
      : "rgba(99, 102, 241, 0.5)"; // Indigo-500

  const arrowColor =
    colorTheme === "orange"
      ? "rgba(255, 170, 0, 0.8)"
      : "rgba(99, 102, 241, 0.8)";

  const squareStyles: Record<string, React.CSSProperties> = {};
  for (const square of previewBoard.highlights || []) {
    squareStyles[square] = {
      backgroundColor: highlightColor,
    };
  }

  // Use dynamic color for arrows
  const arrows = (previewBoard.arrows || []).map((arrow) => ({
    startSquare: arrow.from,
    endSquare: arrow.to,
    color: arrowColor,
  }));

  return (
    <div className="mt-4 bg-white dark:bg-gray-800 rounded-lg shadow-xl shadow-slate-900/10 border border-slate-200 dark:border-slate-700 p-4 ring-1 ring-black/5">
      {/* Close button */}
      <div className="flex justify-end mb-2">
        <button
          onClick={hidePreview}
          className="p-1.5 rounded-full text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          aria-label="Close preview"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Board - matches main board size */}
      <div className="w-full max-w-[500px] aspect-square mx-auto rounded overflow-hidden shadow-inner ring-1 ring-black/5 dark:ring-white/10">
        <Chessboard
          options={{
            position: previewBoard.fen,
            allowDragging: false,
            arrows,
            squareStyles: squareStyles,
            boardOrientation: "white",
            boardStyle: {
              borderRadius: "4px",
              boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
            },
            darkSquareStyle: colorTheme === "orange" ? undefined : { backgroundColor: "#64748b" }, // Default vs Slate-500
            lightSquareStyle: colorTheme === "orange" ? undefined : { backgroundColor: "#e2e8f0" }, // Default vs Slate-200
            animationDurationInMs: 200,
          }}
        />
      </div>

      {/* Caption below the board */}
      <p className="mt-4 text-sm font-medium text-slate-700 dark:text-slate-300 text-center whitespace-normal break-words leading-relaxed">
        {previewBoard.caption}
      </p>
    </div>
  );
}
