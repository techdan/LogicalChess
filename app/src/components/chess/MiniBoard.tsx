"use client";

import { Chessboard } from "react-chessboard";

interface MiniBoardProps {
  fen: string;
  highlights?: string[];
  arrows?: { from: string; to: string }[];
  caption?: string;
  size?: number;
}

export function MiniBoard({
  fen,
  highlights = [],
  arrows = [],
  caption,
  size = 140,
}: MiniBoardProps) {
  const customSquareStyles: Record<string, React.CSSProperties> = {};
  for (const square of highlights) {
    customSquareStyles[square] = {
      backgroundColor: "rgba(255, 255, 0, 0.5)",
    };
  }

  const boardArrows = arrows.map((arrow) => ({
    startSquare: arrow.from,
    endSquare: arrow.to,
    color: "rgba(255, 170, 0, 0.8)",
  }));

  return (
    <div className="inline-flex flex-col items-center gap-1">
      <div style={{ width: size, height: size }}>
        <Chessboard
          options={{
            position: fen,
            allowDragging: false,
            arrows: boardArrows,
            squareStyles: customSquareStyles,
            boardOrientation: "white",
            boardStyle: {
              borderRadius: "4px",
              boxShadow: "0 2px 4px rgba(0, 0, 0, 0.1)",
            },
          }}
        />
      </div>
      {caption && (
        <span className="text-xs text-gray-600 text-center max-w-[140px]">
          {caption}
        </span>
      )}
    </div>
  );
}
