"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { GameProvider } from "@/context/GameContext";
import { PreviewBoardProvider } from "@/context/PreviewBoardContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { GameViewer } from "@/components/game/GameViewer";
import { Header } from "@/components/layout/Header";
import game01Data from "@/data/games/game-01.json";
import game01Annotations from "@/data/games/game-01.annotation.json";
import game02Data from "@/data/games/game-02.json";
import game02Annotations from "@/data/games/game-02.annotation.json";
import game03Data from "@/data/games/game-03.json";
import game03Annotations from "@/data/games/game-03.annotation.json";
import { Game, GameAnnotations } from "@/types/game";

const games: Game[] = [game01Data as Game, game02Data as Game, game03Data as Game];
const gameSummaries = games.map((game) => ({ id: game.id, metadata: game.metadata }));

const annotationsMap: Record<number, GameAnnotations> = {
  1: game01Annotations as GameAnnotations,
  2: game02Annotations as GameAnnotations,
  3: game03Annotations as GameAnnotations,
};

function HomeContent() {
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
      <div className="lc-app-shell min-h-screen bg-slate-50 transition-colors duration-300 md:flex md:h-dvh md:flex-col md:overflow-hidden dark:bg-slate-900">
        <GameProvider
          key={selectedGame.id}
          game={selectedGame}
          annotations={annotationsMap[selectedGame.id] ?? null}
          initialMoveIndex={providerInitialMoveIndex}
        >
          <PreviewBoardProvider>
            <Header
              metadata={selectedGame.metadata}
              games={gameSummaries}
              selectedGameId={selectedGame.id}
              onSelectGame={handleSelectGame}
            />
            <main className="lc-app-main relative pb-3 pt-1.5 md:min-h-0 md:flex-1 md:overflow-hidden lg:pb-5 lg:pt-2">
              <GameViewer />
            </main>
          </PreviewBoardProvider>
        </GameProvider>
      </div>
    </ThemeProvider>
  );
}

export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeContent />
    </Suspense>
  );
}
