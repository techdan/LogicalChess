"use client";
import { useCallback } from "react";
import { useGame } from "@/context/GameContext";
import { usePreviewBoard } from "@/context/PreviewBoardContext";

/** One reversible reading path: move overview, each passage's diagrams, next move. */
export function useGameNavigation() {
  const { state, dispatch, totalHalfMoves } = useGame();
  const {
    activeGroup, activeItemIndex, activeItemCount, previewSequence,
    canGoToNextPreviewItem, canGoToPreviousPreviewItem,
    goToNextPreviewItem, goToPreviousPreviewItem,
    goToNextPreviewGroup, goToPreviousPreviewGroup,
    hasNextPreviewGroup, hasPreviousPreviewGroup,
    clearPreviews, requestOpenLastOnNextSequence,
  } = usePreviewBoard();
  const index = state.currentMoveIndex;
  const hasNextPassage = activeGroup ? hasNextPreviewGroup : previewSequence.length > 0;
  const canGoNext = canGoToNextPreviewItem || hasNextPassage || index < totalHalfMoves - 1;
  const canGoPrevious = activeGroup !== null || index > -1;
  const nextLabel = canGoToNextPreviewItem ? "Next diagram"
    : hasNextPassage ? "Next passage"
      : index < 0 ? "Begin game" : canGoNext ? "Next move" : "Game complete";
  const previousLabel = canGoToPreviousPreviewItem ? "Previous diagram"
    : hasPreviousPreviewGroup ? "Previous passage" : activeGroup ? "Back to move" : "Previous move";
  const passageIndex = activeGroup ? previewSequence.findIndex(group => group.id === activeGroup.id) : -1;
  const readingStatus = activeGroup
    ? `Passage ${passageIndex + 1} of ${previewSequence.length} · Diagram ${activeItemIndex + 1} of ${activeItemCount}`
    : previewSequence.length > 0 ? `Move explanation · ${previewSequence.length} linked passage${previewSequence.length === 1 ? "" : "s"}` : "Move explanation";

  const goNext = useCallback(() => {
    if (activeGroup && canGoToNextPreviewItem) { goToNextPreviewItem(); return; }
    if (goToNextPreviewGroup()) return;
    if (index >= totalHalfMoves - 1) return;
    clearPreviews();
    dispatch({ type: "NEXT_MOVE" });
  }, [activeGroup, canGoToNextPreviewItem, goToNextPreviewItem, goToNextPreviewGroup, index, totalHalfMoves, clearPreviews, dispatch]);

  const goPrevious = useCallback(() => {
    if (activeGroup) {
      if (canGoToPreviousPreviewItem) { goToPreviousPreviewItem(); return; }
      if (goToPreviousPreviewGroup()) return;
      // The move overview is a real step, so forward and backward are inverses.
      clearPreviews();
      document.querySelector(".lc-move-heading")?.scrollIntoView({ block: "nearest", behavior: "instant" });
      return;
    }
    if (index <= -1) return;
    clearPreviews();
    requestOpenLastOnNextSequence();
    dispatch({ type: "PREV_MOVE" });
  }, [activeGroup, canGoToPreviousPreviewItem, goToPreviousPreviewItem, goToPreviousPreviewGroup, clearPreviews, index, requestOpenLastOnNextSequence, dispatch]);

  return { goNext, goPrevious, canGoNext, canGoPrevious, nextLabel, previousLabel, readingStatus };
}
