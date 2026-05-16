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
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 pb-4 pt-0.5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
          <div className="flex flex-col items-center">
            <ChessBoard />
            <CapturedPieces />
          </div>

          <div className="mx-auto w-full max-w-[500px]">
            <BoardPreview />
          </div>
        </div>

        <ExplanationPanel />
      </div>
    </PreviewBoardProvider>
  );
}
