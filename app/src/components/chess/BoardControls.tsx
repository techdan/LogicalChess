"use client";

import {
  ChevronsLeft,
  ChevronLeft,
  Play,
  Pause,
  ChevronRight,
  ChevronsRight,
} from "lucide-react";
import { useGame } from "@/context/GameContext";
import { useTheme } from "@/context/ThemeContext";

export function BoardControls() {
  const { state, dispatch, totalHalfMoves } = useGame();
  const { currentMoveIndex, isPlaying } = state;

  const isAtStart = currentMoveIndex === -1;
  const isAtEnd = currentMoveIndex === totalHalfMoves - 1;

  return (
    <div className="flex items-center justify-center gap-1 mt-4">
      <ControlButton
        onClick={() => dispatch({ type: "FIRST_MOVE" })}
        disabled={isAtStart}
        aria-label="Go to start"
      >
        <ChevronsLeft className="w-5 h-5" />
      </ControlButton>

      <ControlButton
        onClick={() => dispatch({ type: "PREV_MOVE" })}
        disabled={isAtStart}
        aria-label="Previous move"
      >
        <ChevronLeft className="w-5 h-5" />
      </ControlButton>

      <ControlButton
        onClick={() => dispatch({ type: "TOGGLE_PLAY" })}
        disabled={isAtEnd && !isPlaying}
        aria-label={isPlaying ? "Pause" : "Play"}
      >
        {isPlaying ? (
          <Pause className="w-5 h-5" />
        ) : (
          <Play className="w-5 h-5" />
        )}
      </ControlButton>

      <ControlButton
        onClick={() => dispatch({ type: "NEXT_MOVE" })}
        disabled={isAtEnd}
        aria-label="Next move"
      >
        <ChevronRight className="w-5 h-5" />
      </ControlButton>

      <ControlButton
        onClick={() => dispatch({ type: "LAST_MOVE" })}
        disabled={isAtEnd}
        aria-label="Go to end"
      >
        <ChevronsRight className="w-5 h-5" />
      </ControlButton>
    </div>
  );
}

function ControlButton({
  children,
  onClick,
  disabled,
  "aria-label": ariaLabel,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  "aria-label": string;
}) {
  const { colorTheme } = useTheme();

  const themeHoverClasses =
    colorTheme === "orange"
      ? "hover:bg-orange-50 dark:hover:bg-slate-700 hover:text-orange-600 dark:hover:text-orange-300"
      : "hover:bg-indigo-50 dark:hover:bg-slate-700 hover:text-indigo-600 dark:hover:text-indigo-300";

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={`p-2.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 ${themeHoverClasses} active:scale-95 disabled:opacity-40 disabled:pointer-events-none transition-all duration-200 cursor-pointer`}
    >
      {children}
    </button>
  );
}
