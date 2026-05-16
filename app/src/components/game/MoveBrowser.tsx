"use client";

import { useEffect, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { MoveList } from "@/components/game/MoveList";
import { useGame } from "@/context/GameContext";
import { useTheme } from "@/context/ThemeContext";
import { getHalfMoveGloss, getMoveNotation } from "@/lib/chessNotation";

export function MoveBrowser({ compact = false }: { compact?: boolean }) {
  const { state, currentHalfMove, dispatch } = useGame();
  const { colorTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen]);

  const currentMoveLabel =
    state.currentMoveIndex === -1 || !currentHalfMove
      ? "Introduction"
      : getMoveNotation(currentHalfMove, state.currentMoveIndex);

  const currentMoveGloss =
    state.currentMoveIndex === -1 || !currentHalfMove
      ? "Starting position and opening notes"
      : getHalfMoveGloss(currentHalfMove);

  const buttonAccentClasses =
    colorTheme === "orange"
      ? "hover:border-orange-300 hover:bg-orange-50/70 dark:hover:border-orange-500 dark:hover:bg-orange-900/20"
      : "hover:border-indigo-300 hover:bg-indigo-50/70 dark:hover:border-indigo-500 dark:hover:bg-indigo-900/20";

  const badgeClasses =
    colorTheme === "orange"
      ? "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-100"
      : "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-100";

  if (compact) {
    return (
      <>
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          className={`inline-flex w-full shrink-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left shadow-sm transition-colors md:w-[12rem] lg:w-[18rem] lg:gap-3 lg:px-3 lg:py-2 dark:border-slate-700 dark:bg-slate-800 ${buttonAccentClasses}`}
        >
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500 lg:text-[11px] dark:text-slate-400">
              Move
            </p>
            <p className="truncate text-xs font-semibold text-slate-900 lg:text-sm dark:text-slate-100">
              {currentMoveLabel}
            </p>
          </div>
          <span className={`hidden shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold lg:inline-flex ${badgeClasses}`}>
            All moves
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        </button>

        {isOpen ? (
          <MoveBrowserDialog
            currentMoveLabel={currentMoveLabel}
            currentMoveGloss={currentMoveGloss}
            currentMoveIndex={state.currentMoveIndex}
            onClose={() => setIsOpen(false)}
            onSelectIntroduction={() => {
              dispatch({ type: "FIRST_MOVE" });
              setIsOpen(false);
            }}
          />
        ) : null}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className={`flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left shadow-sm transition-colors dark:border-slate-700 dark:bg-slate-800 ${buttonAccentClasses}`}
      >
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
            Current Move
          </p>
          <p className="mt-1 truncate text-lg font-semibold text-slate-900 dark:text-slate-100">
            {currentMoveLabel}
          </p>
          <p className="mt-1 truncate text-sm text-slate-500 dark:text-slate-400">{currentMoveGloss}</p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${badgeClasses}`}>All moves</span>
          <ChevronDown className="h-5 w-5 text-slate-400" aria-hidden="true" />
        </div>
      </button>

      {isOpen ? (
        <MoveBrowserDialog
          currentMoveLabel={currentMoveLabel}
          currentMoveGloss={currentMoveGloss}
          currentMoveIndex={state.currentMoveIndex}
          onClose={() => setIsOpen(false)}
          onSelectIntroduction={() => {
            dispatch({ type: "FIRST_MOVE" });
            setIsOpen(false);
          }}
        />
      ) : null}
    </>
  );
}

function MoveBrowserDialog({
  currentMoveLabel,
  currentMoveGloss,
  currentMoveIndex,
  onClose,
  onSelectIntroduction,
}: {
  currentMoveLabel: string;
  currentMoveGloss: string;
  currentMoveIndex: number;
  onClose: () => void;
  onSelectIntroduction: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 px-4 py-6 sm:px-6 sm:py-10">
      <button
        type="button"
        aria-label="Close move browser"
        className="absolute inset-0 cursor-pointer bg-slate-950/70"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Browse moves"
        className="relative mx-auto flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-800"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
              Move Browser
            </p>
            <h2 className="mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100">
              {currentMoveLabel}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{currentMoveGloss}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
            aria-label="Close move browser"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-slate-200 px-5 py-3 dark:border-slate-700">
          <button
            type="button"
            onClick={onSelectIntroduction}
            className={`w-full cursor-pointer rounded-lg border px-3 py-2 text-left transition-colors ${
              currentMoveIndex === -1
                ? "border-slate-300 bg-slate-100 text-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                : "border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-700"
            }`}
          >
            <span className="block text-sm font-semibold">Introduction</span>
            <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
              Starting position and opening notes
            </span>
          </button>
        </div>

        <MoveList dense onMoveSelected={onClose} />
      </div>
    </div>
  );
}
