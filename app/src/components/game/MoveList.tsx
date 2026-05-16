"use client";

import React, { useEffect, useRef } from "react";
import { useGame } from "@/context/GameContext";
import { useTheme } from "@/context/ThemeContext";
import { getHalfMoveGloss } from "@/lib/chessNotation";
import { HalfMove } from "@/types/game";

interface MoveListProps {
  dense?: boolean;
  onMoveSelected?: () => void;
}

export function MoveList({ dense = false, onMoveSelected }: MoveListProps) {
  const { state, dispatch } = useGame();
  const { game, currentMoveIndex } = state;
  const activeMoveRef = useRef<HTMLButtonElement>(null);

  let halfMoveIndex = -1;

  // Auto-scroll to active move when it changes
  useEffect(() => {
    if (activeMoveRef.current) {
      activeMoveRef.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [currentMoveIndex]);

  return (
    <div className={`overflow-y-auto ${dense ? "max-h-[min(65vh,34rem)] px-3 py-2" : "max-h-[300px] p-2"}`}>
      <table className="w-full text-sm">
        <tbody>
          {game.moves.map((move) => {
            const whiteIndex = move.white ? ++halfMoveIndex : null;
            const blackIndex = move.black ? ++halfMoveIndex : null;

            return (
              <tr key={move.moveNumber} className="align-top hover:bg-gray-50 dark:hover:bg-gray-700/60">
                <td
                  className={`font-mono text-right text-gray-500 dark:text-gray-400 ${
                    dense ? "w-10 pr-2 py-0.5 text-xs" : "w-8 pr-2 py-1"
                  }`}
                >
                  {move.moveNumber}.
                </td>
                <td className={dense ? "w-1/2 py-0.5 pr-1" : "w-1/2 py-1"}>
                  {move.white && (
                    <MoveButton
                      move={move.white}
                      isActive={currentMoveIndex === whiteIndex}
                      onClick={() => {
                        dispatch({ type: "GO_TO_MOVE", index: whiteIndex! });
                        onMoveSelected?.();
                      }}
                      ref={currentMoveIndex === whiteIndex ? activeMoveRef : null}
                      dense={dense}
                    />
                  )}
                </td>
                <td className={dense ? "w-1/2 py-0.5 pl-1" : "w-1/2 py-1"}>
                  {move.black && (
                    <MoveButton
                      move={move.black}
                      isActive={currentMoveIndex === blackIndex}
                      onClick={() => {
                        dispatch({ type: "GO_TO_MOVE", index: blackIndex! });
                        onMoveSelected?.();
                      }}
                      ref={currentMoveIndex === blackIndex ? activeMoveRef : null}
                      dense={dense}
                    />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}


const MoveButton = React.forwardRef<
  HTMLButtonElement,
  {
    move: HalfMove;
    isActive: boolean;
    onClick: () => void;
    dense?: boolean;
  }
>(({ move, isActive, onClick, dense = false }, ref) => {
  const { colorTheme } = useTheme();
  const gloss = getHalfMoveGloss(move);

  const themeClasses =
    colorTheme === "orange"
      ? "border-orange-500 dark:border-orange-400 text-orange-700 dark:text-orange-200"
      : "border-indigo-500 dark:border-indigo-400 text-indigo-700 dark:text-indigo-200";

  return (
    <button
      ref={ref}
      onClick={onClick}
      className={`w-full cursor-pointer rounded px-2 py-1 text-left font-mono transition-all ${
        isActive
          ? `bg-white dark:bg-slate-700 border ${themeClasses} font-bold shadow-sm scale-[1.01]`
          : "border border-transparent text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
      }`}
    >
      <span className={`block ${dense ? "text-[13px]" : ""}`}>{move.san}</span>
      <span
        className={`mt-0.5 block font-sans font-medium leading-tight text-slate-500 dark:text-slate-400 ${
          dense ? "text-[10px]" : "text-[11px]"
        }`}
      >
        {gloss}
      </span>
    </button>
  );
});

MoveButton.displayName = "MoveButton";
