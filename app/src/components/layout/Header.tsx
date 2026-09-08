"use client";
import { BookOpen } from "lucide-react";
import { GameMetadata } from "@/types/game";
import { ThemeToggle } from "./ThemeToggle";
interface HeaderProps {
  metadata: GameMetadata;
  games: Array<{ id: number; metadata: GameMetadata }>;
  selectedGameId: number;
  onSelectGame: (gameId: number) => void;
}
export function Header({ games, selectedGameId, onSelectGame }: HeaderProps) {
  return <header className="lc-app-header">
    <a className="lc-skip-link" href="#book-reading">Skip to the book</a>
    <div className="lc-header-inner">
      <div className="lc-brand"><BookOpen size={26} strokeWidth={1.4} aria-hidden="true" /><div><h1>Logical Chess</h1><p>MOVE BY MOVE <span> / </span> IRVING CHERNEV</p></div></div>
      <div className="lc-header-actions">
        <label className="lc-game-picker"><span className="lc-eyebrow">Contents</span>
          <select aria-label="Choose a game" value={selectedGameId} onChange={(event) => onSelectGame(Number(event.target.value))}>
            {games.map(({ id, metadata }) => <option key={id} value={id}>Game {metadata.gameNumber} · {metadata.white} — {metadata.black}</option>)}
          </select>
        </label>
        <ThemeToggle />
      </div>
    </div>
  </header>;
}
