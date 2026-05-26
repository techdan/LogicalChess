"use client";

import { Chessboard } from "react-chessboard";
import { useGame } from "@/context/GameContext";
import { useTheme } from "@/context/ThemeContext";
import { useSwipe } from "@/hooks/useSwipe";
import { getMoveNotation } from "@/lib/chessNotation";

export function ChessBoard() {
  const { state, currentFen, currentHalfMove, lastMove, dispatch } = useGame();
  const { colorTheme } = useTheme();

  const customSquareStyles: Record<string, React.CSSProperties> = {};

  if (lastMove) {
    const highlightColor =
      colorTheme === "orange"
        ? "rgba(255, 170, 0, 0.5)"
        : "rgba(99, 102, 241, 0.5)";

    customSquareStyles[lastMove.from] = { backgroundColor: highlightColor };
    customSquareStyles[lastMove.to] = { backgroundColor: highlightColor };
  }

  const headerLabel =
    state.currentMoveIndex === -1 || !currentHalfMove
      ? "Introduction"
      : getMoveNotation(currentHalfMove, state.currentMoveIndex);

  const swipeRef = useSwipe<HTMLDivElement>({
    onSwipeLeft: () => dispatch({ type: "NEXT_MOVE" }),
    onSwipeRight: () => dispatch({ type: "PREV_MOVE" }),
  });

  return (
    <div
      ref={swipeRef}
      className="lc-board-card w-full max-w-[450px] touch-pan-y select-none overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl ring-1 ring-black/5 md:max-w-full lg:max-w-[450px] dark:border-slate-700 dark:bg-slate-800 dark:ring-white/10"
    >
      <div className="flex h-9 items-center border-b border-slate-200 bg-slate-50 px-3 lg:h-10 dark:border-slate-700 dark:bg-slate-700">
        <span className="truncate text-sm font-semibold text-slate-900 lg:text-base dark:text-slate-100">
          {headerLabel}
        </span>
      </div>
      <div className="aspect-square w-full">
        <Chessboard
          options={{
            position: currentFen,
            allowDragging: false,
            boardOrientation: "white",
            squareStyles: customSquareStyles,
            darkSquareStyle: colorTheme === "orange" ? undefined : { backgroundColor: "#64748b" },
            lightSquareStyle: colorTheme === "orange" ? undefined : { backgroundColor: "#e2e8f0" },
            animationDurationInMs: 200,
          }}
        />
      </div>
    </div>
  );
}
