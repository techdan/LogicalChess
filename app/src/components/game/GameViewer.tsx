"use client";

import { ChessBoard } from "@/components/chess/ChessBoard";
import { BoardPreview } from "@/components/chess/BoardPreview";
import { CapturedPieces } from "@/components/chess/CapturedPieces";
import { ExplanationPanel } from "@/components/game/ExplanationPanel";
import { TapZones } from "@/components/game/TapZones";
import { UrlSync } from "@/components/game/UrlSync";
import { useAutoPlay } from "@/hooks/useAutoPlay";
import { useKeyboardNavigation } from "@/hooks/useKeyboardNavigation";

export function GameViewer() {
  useAutoPlay();
  useKeyboardNavigation();

  return (
    <>
      <UrlSync />
      <TapZones />
      <div className="lc-game-viewer mx-auto grid max-w-7xl grid-cols-1 gap-3 px-3 pb-3 pt-0.5 sm:px-4 md:h-full md:min-h-0 md:grid-cols-2 md:items-start md:overflow-hidden lg:gap-4 lg:pb-4">
        <div className="lc-main-board flex min-w-0 flex-col items-center">
          <ChessBoard />
          <CapturedPieces />
        </div>

        <div className="lc-preview-board flex min-w-0 flex-col items-center">
          <BoardPreview />
        </div>

        <div className="lc-narrative min-w-0 md:col-span-2">
          <ExplanationPanel />
        </div>
      </div>
    </>
  );
}
