import { GameProvider } from "@/context/GameContext";
import { GameViewer } from "@/components/game/GameViewer";
import { Header } from "@/components/layout/Header";
import gameData from "@/data/games/game-01.json";
import { Game } from "@/types/game";

const game = gameData as Game;

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <Header metadata={game.metadata} />
      <main className="py-6">
        <GameProvider game={game}>
          <GameViewer />
        </GameProvider>
      </main>
    </div>
  );
}
