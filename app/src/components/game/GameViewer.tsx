"use client";

import { ChessBoard } from "@/components/chess/ChessBoard";
import { BoardControls } from "@/components/chess/BoardControls";
import { BoardPreview } from "@/components/chess/BoardPreview";
import { CapturedPieces } from "@/components/chess/CapturedPieces";
import { MoveList } from "@/components/game/MoveList";
import { ExplanationPanel } from "@/components/game/ExplanationPanel";
import { UrlSync } from "@/components/game/UrlSync";
import { PreviewBoardProvider } from "@/context/PreviewBoardContext";
import { useAutoPlay } from "@/hooks/useAutoPlay";
import { useKeyboardNavigation } from "@/hooks/useKeyboardNavigation";

export function GameViewer() {
  useAutoPlay();
  useKeyboardNavigation();

  return (
    <PreviewBoardProvider>
      <UrlSync />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 p-4 max-w-6xl mx-auto">
        {/* Left column: Board, controls, and preview */}
        <div className="flex flex-col items-center">
          <ChessBoard />
          <CapturedPieces />
          <BoardControls />
          <BoardPreview />
        </div>

        {/* Right column: Move list and explanations */}
        <div className="space-y-4">
          <MoveList />
          <ExplanationPanel />
        </div>
      </div>
    </PreviewBoardProvider>
  );
}
