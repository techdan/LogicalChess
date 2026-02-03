"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { GameProvider } from "@/context/GameContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { GameViewer } from "@/components/game/GameViewer";
import { Header } from "@/components/layout/Header";
import game01Data from "@/data/games/game-01.json";
import game02Data from "@/data/games/game-02.json";
import game01CodexAnnotations from "@/data/games/game-01.codex.json";
import game01ClaudeAnnotations from "@/data/games/game-01.claude.json";
import game02CodexAnnotations from "@/data/games/game-02.codex.json";
import game02ClaudeAnnotations from "@/data/games/game-02.claude.json";
import { Game, GameAnnotations } from "@/types/game";

const games: Game[] = [game01Data as Game, game02Data as Game];
const gameSummaries = games.map((game) => ({ id: game.id, metadata: game.metadata }));

// Map game IDs to their annotation files
const annotationsMap: Record<number, { codex: GameAnnotations; claude: GameAnnotations }> = {
  1: { codex: game01CodexAnnotations as GameAnnotations, claude: game01ClaudeAnnotations as GameAnnotations },
  2: { codex: game02CodexAnnotations as GameAnnotations, claude: game02ClaudeAnnotations as GameAnnotations },
};

export default function Home() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialGameId = useMemo(() => {
    const raw = searchParams.get("game");
    const parsed = raw ? Number(raw) : NaN;
    const exists = games.some((game) => game.id === parsed);
    return exists ? parsed : games[0]?.id ?? 1;
  }, [searchParams]);

  const initialMoveIndex = useMemo(() => {
    const raw = searchParams.get("move");
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) ? parsed : -1;
  }, [searchParams]);

  const [selectedGameId, setSelectedGameId] = useState<number>(initialGameId);

  const selectedGame = useMemo(() => {
    return games.find((game) => game.id === selectedGameId) ?? games[0];
  }, [selectedGameId]);

  const providerInitialMoveIndex = selectedGameId === initialGameId ? initialMoveIndex : -1;

  const handleSelectGame = (gameId: number) => {
    setSelectedGameId(gameId);

    const params = new URLSearchParams(searchParams.toString());
    params.set("game", String(gameId));
    params.set("move", "-1");
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  if (!selectedGame) {
    return null;
  }

  return (
    <ThemeProvider>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 transition-colors duration-300">
        <Header
          metadata={selectedGame.metadata}
          games={gameSummaries}
          selectedGameId={selectedGame.id}
          onSelectGame={handleSelectGame}
        />
        <main className="py-6">
          <GameProvider
            key={selectedGame.id}
            game={selectedGame}
            codexAnnotations={annotationsMap[selectedGame.id]?.codex ?? null}
            claudeAnnotations={annotationsMap[selectedGame.id]?.claude ?? null}
            initialMoveIndex={providerInitialMoveIndex}
          >
            <GameViewer />
          </GameProvider>
        </main>
      </div>
    </ThemeProvider>
  );
}
