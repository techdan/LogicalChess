"use client";

import { useCallback } from "react";
import { useGame } from "@/context/GameContext";
import { usePreviewBoard } from "@/context/PreviewBoardContext";

/**
 * The single source of truth for "go next" / "go previous" navigation.
 * Used by both `useKeyboardNavigation` (arrow keys) and the iPad/touch
 * tap zones so they stay in lockstep.
 *
 * Direction matters: Right enters previews from the start (item 0 of the
 * first group) and walks forward. Left enters from the end (last item of
 * the last group, including across the previous move's boundary).
 *
 * Resolution order for Right:
 *  - In an open stack, advance the stack item.
 *  - At a stack boundary, jump to the next preview group.
 *  - With no preview open and the current move HAS previews, open the
 *    first preview at item 0.
 *  - Otherwise (at last preview's last item, or no previews on current
 *    move), close any preview and advance the move.
 *
 * Resolution order for Left:
 *  - In an open stack, back up the stack item.
 *  - At a stack boundary, jump to the previous preview group at its last
 *    item.
 *  - Otherwise (no preview open OR at first preview's first item), step
 *    back AND request the previous move's last preview to auto-open at
 *    its last item once its sequence is registered.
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
    requestOpenLastOnNextSequence,
  } = usePreviewBoard();

  const goNext = useCallback(() => {
    if (activeGroup && canGoToNextPreviewItem) {
      goToNextPreviewItem();
      return;
    }
    if (activeGroup && goToNextPreviewGroup()) return;
    // No preview open and the current move has previews — enter at the
    // first preview's first item.
    if (!activeGroup && previewSequence.length > 0 && goToNextPreviewGroup()) {
      return;
    }
    // At the end of this move's previews, or no previews available:
    // advance the move with no preview open on the new move.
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
    // Otherwise step back AND open the previous move's last preview at
    // its last item.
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
