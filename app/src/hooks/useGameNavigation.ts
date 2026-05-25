"use client";

import { useCallback } from "react";
import { useGame } from "@/context/GameContext";
import { usePreviewBoard } from "@/context/PreviewBoardContext";

/**
 * The single source of truth for "go next" / "go previous" navigation.
 * Used by both `useKeyboardNavigation` (arrow keys) and the iPad/touch
 * tap zones so they stay in lockstep.
 *
 * Asymmetric by design: Right always advances cleanly (no auto-open on
 * the new move), Left always re-opens the previous move's last preview.
 * This makes alternating L/R toggle cleanly between two adjacent moves:
 *
 *   move N last preview   -- R -->   move N+1 (no preview)
 *   move N+1 (no preview) -- L -->   move N last preview
 *
 * Order of resolution:
 *  - In an open stack, advance/back the stack item.
 *  - At a stack boundary, jump to the next/prev preview group on this
 *    half-move.
 *  - Otherwise: close any preview and dispatch the move. On Left, also
 *    request the new move's last preview to auto-open once its sequence
 *    is registered.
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
    clearPreviews,
    requestOpenLastOnNextSequence,
  } = usePreviewBoard();

  const goNext = useCallback(() => {
    if (activeGroup && canGoToNextPreviewItem) {
      goToNextPreviewItem();
      return;
    }
    if (activeGroup && goToNextPreviewGroup()) return;
    // Exiting previews on this move OR none open: just advance the move.
    // No auto-open of the next move's previews.
    clearPreviews();
    dispatch({ type: "NEXT_MOVE" });
  }, [
    activeGroup,
    canGoToNextPreviewItem,
    clearPreviews,
    dispatch,
    goToNextPreviewGroup,
    goToNextPreviewItem,
  ]);

  const goPrevious = useCallback(() => {
    if (activeGroup && canGoToPreviousPreviewItem) {
      goToPreviousPreviewItem();
      return;
    }
    if (activeGroup && goToPreviousPreviewGroup()) return;
    // Exiting previews on this move OR none open: step back AND open the
    // previous move's last preview at its last item so the L/R cycle
    // between adjacent moves is one keypress in each direction.
    clearPreviews();
    requestOpenLastOnNextSequence();
    dispatch({ type: "PREV_MOVE" });
  }, [
    activeGroup,
    canGoToPreviousPreviewItem,
    clearPreviews,
    dispatch,
    goToPreviousPreviewGroup,
    goToPreviousPreviewItem,
    requestOpenLastOnNextSequence,
  ]);

  return { goNext, goPrevious };
}
