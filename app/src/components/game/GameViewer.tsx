"use client";

import { ChessBoard } from "@/components/chess/ChessBoard";
import { BoardControls } from "@/components/chess/BoardControls";
import { MoveList } from "@/components/game/MoveList";
import { ExplanationPanel } from "@/components/game/ExplanationPanel";
import { useAutoPlay } from "@/hooks/useAutoPlay";
import { useKeyboardNavigation } from "@/hooks/useKeyboardNavigation";

export function GameViewer() {
  useAutoPlay();
  useKeyboardNavigation();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 p-4 max-w-6xl mx-auto">
      {/* Left column: Board and controls */}
      <div className="flex flex-col items-center">
        <ChessBoard />
        <BoardControls />
      </div>

      {/* Right column: Move list and explanations */}
      <div className="space-y-4">
        <MoveList />
        <ExplanationPanel />
      </div>
    </div>
  );
}
