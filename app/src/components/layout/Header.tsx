import { GameMetadata } from "@/types/game";
import { ThemeToggle } from "./ThemeToggle";
import { ThemeSelector } from "./ThemeSelector";

interface HeaderProps {
  metadata: GameMetadata;
}

export function Header({ metadata }: HeaderProps) {
  return (
    <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
      <div className="max-w-6xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 flex-1">
            <div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">
                Logical Chess: Move By Move
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Game {metadata.gameNumber} of 33
              </p>
            </div>
            <div className="text-sm text-gray-600 dark:text-gray-300">
              <p className="font-medium">
                {metadata.white} vs {metadata.black}
              </p>
              <p>
                {metadata.location} {metadata.year} · {metadata.opening}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeSelector />
            <ThemeToggle />
          </div>
        </div>
      </div>
    </header>
  );
}
