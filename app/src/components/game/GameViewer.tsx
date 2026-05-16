"use client";

import { ChessBoard } from "@/components/chess/ChessBoard";
import { BoardPreview } from "@/components/chess/BoardPreview";
import { CapturedPieces } from "@/components/chess/CapturedPieces";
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
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-3 pb-3 pt-0.5 sm:px-4 md:h-full md:min-h-0 md:overflow-hidden lg:gap-4 lg:pb-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:items-start lg:gap-4">
          <div className="flex flex-col items-center">
            <ChessBoard />
            <CapturedPieces />
          </div>

          <div className="flex flex-col items-center">
            <BoardPreview />
          </div>
        </div>

        <ExplanationPanel />
      </div>
    </PreviewBoardProvider>
  );
}
