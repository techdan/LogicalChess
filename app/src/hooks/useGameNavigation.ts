"use client";

import { useCallback } from "react";
import { useGame } from "@/context/GameContext";
import { usePreviewBoard } from "@/context/PreviewBoardContext";

/**
 * The single source of truth for "go next" / "go previous" navigation.
 * Used by both `useKeyboardNavigation` (arrow keys) and the iPad/touch
 * tap zones so they stay in lockstep.
 *
 * Navigation order:
 *  - Within an open stack, advance/back the stack item.
 *  - At a stack boundary, jump to the next/prev preview group on this
 *    half-move.
 *  - With no preview open, open the first/last preview on this half-move.
 *  - At the very edge (last preview's last item, or first preview's first
 *    item), close the preview and advance/back the move.
 *  - On a half-move with no previews, jump directly to next/prev move.
 */
export function useGameNavigation() {
  const { dispatch } = useGame();
  const {
    activeGroup,
    canGoToNextPreviewItem,
    canGoToPreviousPreviewItem,
    goToNextPreviewItem,
    goToPreviousPreviewItem,
    goToNextPreviewGroup,
    goToPreviousPreviewGroup,
    previewSequence,
    clearPreviews,
  } = usePreviewBoard();

  const goNext = useCallback(() => {
    if (activeGroup && canGoToNextPreviewItem) {
      goToNextPreviewItem();
      return;
    }
    if (activeGroup && goToNextPreviewGroup()) return;
    if (!activeGroup && previewSequence.length > 0 && goToNextPreviewGroup()) return;
    clearPreviews();
    dispatch({ type: "NEXT_MOVE" });
  }, [
    activeGroup,
    canGoToNextPreviewItem,
    clearPreviews,
    dispatch,
    goToNextPreviewGroup,
    goToNextPreviewItem,
    previewSequence,
  ]);

  const goPrevious = useCallback(() => {
    if (activeGroup && canGoToPreviousPreviewItem) {
      goToPreviousPreviewItem();
      return;
    }
    if (activeGroup && goToPreviousPreviewGroup()) return;
    if (!activeGroup && previewSequence.length > 0 && goToPreviousPreviewGroup()) return;
    clearPreviews();
    dispatch({ type: "PREV_MOVE" });
  }, [
    activeGroup,
    canGoToPreviousPreviewItem,
    clearPreviews,
    dispatch,
    goToPreviousPreviewGroup,
    goToPreviousPreviewItem,
    previewSequence,
  ]);

  return { goNext, goPrevious };
}
