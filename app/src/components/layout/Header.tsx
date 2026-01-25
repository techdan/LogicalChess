import { GameMetadata } from "@/types/game";

interface HeaderProps {
  metadata: GameMetadata;
}

export function Header({ metadata }: HeaderProps) {
  return (
    <header className="bg-white border-b border-gray-200">
      <div className="max-w-6xl mx-auto px-4 py-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-gray-900">
              Logical Chess: Move By Move
            </h1>
            <p className="text-sm text-gray-500">
              Game {metadata.gameNumber} of 33
            </p>
          </div>
          <div className="text-sm text-gray-600">
            <p className="font-medium">
              {metadata.white} vs {metadata.black}
            </p>
            <p>
              {metadata.location} {metadata.year} · {metadata.opening}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
