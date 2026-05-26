"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { MoveBrowser } from "@/components/game/MoveBrowser";
import { GameMetadata } from "@/types/game";
import { ThemeToggle } from "./ThemeToggle";
import { ThemeSelector } from "./ThemeSelector";

interface HeaderProps {
  metadata: GameMetadata;
  games: Array<{ id: number; metadata: GameMetadata }>;
  selectedGameId: number;
  onSelectGame: (gameId: number) => void;
}

export function Header({ metadata, games, selectedGameId, onSelectGame }: HeaderProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const selectedLabel = useMemo(() => {
    return `${metadata.white} vs ${metadata.black}`;
  }, [metadata.black, metadata.white]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!dropdownRef.current) return;
      if (!dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <header className="lc-app-header border-b border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
      <div className="lc-header-inner mx-auto max-w-7xl px-3 py-2 sm:px-4 lg:py-3">
        <div className="flex min-w-0 flex-nowrap items-center justify-between gap-2 lg:gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-2 lg:gap-4">
            <div className="lc-header-title min-w-0 shrink">
              <h1 className="truncate text-base font-bold text-gray-900 sm:text-lg lg:text-xl dark:text-gray-100">
                Logical Chess: Move By Move
              </h1>
              <p className="text-xs text-gray-500 sm:text-sm dark:text-gray-400">
                Game {metadata.gameNumber} of 33
              </p>
            </div>

            <div className="hidden min-w-0 flex-1 md:flex md:justify-center">
              <MoveBrowser compact />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 lg:gap-3">
            <div className="relative min-w-0" ref={dropdownRef}>
              <button
                type="button"
                className="inline-flex max-w-[11.5rem] cursor-pointer items-start gap-1.5 rounded-md px-2 py-1.5 text-left text-xs text-gray-600 transition-colors hover:bg-gray-50 sm:max-w-[14rem] md:max-w-[13rem] lg:max-w-none lg:gap-2 lg:px-3 lg:py-2 lg:text-sm dark:text-gray-300 dark:hover:bg-gray-700"
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                aria-controls="game-selector-listbox"
                onClick={() => setIsOpen((open) => !open)}
              >
                <span className="min-w-0">
                  <p className="truncate font-medium">{selectedLabel}</p>
                  <p className="truncate">
                    {metadata.location} {metadata.year} - {metadata.opening}
                  </p>
                </span>
                <ChevronDown
                  className={`mt-0.5 h-4 w-4 text-gray-400 transition-transform ${
                    isOpen ? "rotate-180" : "rotate-0"
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isOpen && (
                <div
                  id="game-selector-listbox"
                  role="listbox"
                  tabIndex={-1}
                  className="absolute right-0 mt-2 w-80 max-w-[min(90vw,20rem)] rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-lg z-50 overflow-hidden"
                >
                  {games.map((game) => {
                    const isSelected = game.id === selectedGameId;
                    const label = `Game ${game.metadata.gameNumber}: ${game.metadata.white} vs ${game.metadata.black}`;
                    const details = `${game.metadata.location} ${game.metadata.year} - ${game.metadata.opening}`;
                    return (
                      <button
                        key={game.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onSelectGame(game.id);
                          setIsOpen(false);
                        }}
                        className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-200"
                            : "text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/60"
                        }`}
                      >
                        <div className="text-sm font-semibold">{label}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          {details}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <ThemeSelector />
            <ThemeToggle />
          </div>
        </div>

        <div className="mt-2 md:hidden">
          <MoveBrowser compact />
        </div>
      </div>
    </header>
  );
}
