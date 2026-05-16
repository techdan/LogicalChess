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
    <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
      <div className="max-w-7xl mx-auto px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <div className="shrink-0">
              <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">
                Logical Chess: Move By Move
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Game {metadata.gameNumber} of 33
              </p>
            </div>

            <div className="hidden min-w-0 flex-1 lg:flex lg:justify-center">
              <MoveBrowser compact />
            </div>
          </div>

          <div className="flex min-w-0 items-center gap-3">
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                className="text-sm text-gray-600 dark:text-gray-300 text-left rounded-md px-3 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer inline-flex items-start gap-2"
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                aria-controls="game-selector-listbox"
                onClick={() => setIsOpen((open) => !open)}
              >
                <span>
                  <p className="font-medium">{selectedLabel}</p>
                  <p>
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

        <div className="mt-3 lg:hidden">
          <MoveBrowser compact />
        </div>
      </div>
    </header>
  );
}
