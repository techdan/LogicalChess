"use client";

import React, { useEffect, useRef } from "react";
import { useGame } from "@/context/GameContext";
import { useTheme } from "@/context/ThemeContext";

export function MoveList() {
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
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div className="px-4 py-3 bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
        <h3 className="font-semibold text-gray-900 dark:text-gray-100">Moves</h3>
      </div>
      <div className="max-h-[300px] overflow-y-auto p-2">
        <table className="w-full text-sm">
          <tbody>
            {game.moves.map((move) => {
              const whiteIndex = move.white ? ++halfMoveIndex : null;
              const blackIndex = move.black ? ++halfMoveIndex : null;

              return (
                <tr key={move.moveNumber} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                  <td className="w-8 text-gray-500 dark:text-gray-400 font-mono text-right pr-2 py-1">
                    {move.moveNumber}.
                  </td>
                  <td className="w-1/2 py-1">
                    {move.white && (
                      <MoveButton
                        san={move.white.san}
                        isActive={currentMoveIndex === whiteIndex}
                        onClick={() =>
                          dispatch({ type: "GO_TO_MOVE", index: whiteIndex! })
                        }
                        ref={currentMoveIndex === whiteIndex ? activeMoveRef : null}
                      />
                    )}
                  </td>
                  <td className="w-1/2 py-1">
                    {move.black && (
                      <MoveButton
                        san={move.black.san}
                        isActive={currentMoveIndex === blackIndex}
                        onClick={() =>
                          dispatch({ type: "GO_TO_MOVE", index: blackIndex! })
                        }
                        ref={currentMoveIndex === blackIndex ? activeMoveRef : null}
                      />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}


const MoveButton = React.forwardRef<
  HTMLButtonElement,
  {
    san: string;
    isActive: boolean;
    onClick: () => void;
  }
>(({ san, isActive, onClick }, ref) => {
  const { colorTheme } = useTheme();

  const themeClasses =
    colorTheme === "orange"
      ? "border-orange-500 dark:border-orange-400 text-orange-700 dark:text-orange-200"
      : "border-indigo-500 dark:border-indigo-400 text-indigo-700 dark:text-indigo-200";

  return (
    <button
      ref={ref}
      onClick={onClick}
      className={`px-2 py-1 rounded font-mono text-left w-full transition-all cursor-pointer ${isActive
        ? `bg-white dark:bg-slate-700 border ${themeClasses} font-bold shadow-sm scale-[1.02]`
        : "hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 border border-transparent"
        }`}
    >
      {san}
    </button>
  );
});

MoveButton.displayName = "MoveButton";
