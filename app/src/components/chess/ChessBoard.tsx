"use client";
import { Chessboard } from "react-chessboard";
import { useGame } from "@/context/GameContext";
import { getHalfMoveGloss, getMoveNotation } from "@/lib/chessNotation";

export function ChessBoard() {
  const { state, currentFen, currentHalfMove, lastMove } = useGame();
  const squareStyles: Record<string, React.CSSProperties> = {};
  if (lastMove) {
    squareStyles[lastMove.from] = { backgroundColor: "rgba(206, 168, 75, .58)" };
    squareStyles[lastMove.to] = { backgroundColor: "rgba(206, 168, 75, .72)" };
  }
  return <div className="lc-board-card">
    <div className="lc-board-surface" role="img" aria-label={currentHalfMove ? `Game position after ${getMoveNotation(currentHalfMove, state.currentMoveIndex)}: ${getHalfMoveGloss(currentHalfMove)}` : "Game board in the starting position"}>
      {/* Remount instant position changes: a hidden tablet board cannot measure animation squares. */}
      <Chessboard key={currentFen} options={{ id: "played-game-board", position: currentFen, allowDragging: false, allowDrawingArrows: false, boardOrientation: "white", squareStyles,
        darkSquareStyle: { backgroundColor: "#708878" }, lightSquareStyle: { backgroundColor: "#ece9da" }, animationDurationInMs: 0 }} />
    </div>
    <div className="lc-board-caption"><span>{currentHalfMove ? getMoveNotation(currentHalfMove, state.currentMoveIndex) : "Starting position"}</span><span>{currentHalfMove ? getHalfMoveGloss(currentHalfMove) : "White moves first"}</span></div>
  </div>;
}
