import { GameProvider } from "@/context/GameContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { GameViewer } from "@/components/game/GameViewer";
import { Header } from "@/components/layout/Header";
import gameData from "@/data/games/game-01.json";
import { Game } from "@/types/game";

const game = gameData as Game;

export default function Home() {
  return (
    <ThemeProvider>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 transition-colors duration-300">
        <Header metadata={game.metadata} />
        <main className="py-6">
          <GameProvider game={game}>
            <GameViewer />
          </GameProvider>
        </main>
      </div>
    </ThemeProvider>
  );
}
