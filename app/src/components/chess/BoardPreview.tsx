"use client";

import { Chessboard } from "react-chessboard";
import { X } from "lucide-react";
import { usePreviewBoard } from "@/context/PreviewBoardContext";

export function BoardPreview() {
  const { previewBoard, hidePreview } = usePreviewBoard();

  if (!previewBoard) {
    return null;
  }

  const squareStyles: Record<string, React.CSSProperties> = {};
  for (const square of previewBoard.highlights || []) {
    squareStyles[square] = {
      backgroundColor: "rgba(99, 102, 241, 0.5)", // Indigo-500
    };
  }

  // Use Indigo for arrows
  const arrows = (previewBoard.arrows || []).map((arrow) => ({
    startSquare: arrow.from,
    endSquare: arrow.to,
    color: "rgba(99, 102, 241, 0.8)", // Indigo-500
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
            darkSquareStyle: { backgroundColor: "#64748b" }, // Slate-500
            lightSquareStyle: { backgroundColor: "#e2e8f0" }, // Slate-200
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
