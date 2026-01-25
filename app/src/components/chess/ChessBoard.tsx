"use client";

import { Chessboard } from "react-chessboard";
import { useGame } from "@/context/GameContext";

export function ChessBoard() {
  const { currentFen, lastMove } = useGame();

  const arrows = lastMove
    ? [
        {
          startSquare: lastMove.from,
          endSquare: lastMove.to,
          color: "rgba(255, 170, 0, 0.8)",
        },
      ]
    : [];

  return (
    <div className="w-full max-w-[500px] aspect-square">
      <Chessboard
        options={{
          position: currentFen,
          allowDragging: false,
          arrows,
          boardOrientation: "white",
          boardStyle: {
            borderRadius: "4px",
            boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
          },
        }}
      />
    </div>
  );
}
