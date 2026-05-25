"use client";

import { useEffect } from "react";
import { useGame } from "@/context/GameContext";
import { usePreviewBoard } from "@/context/PreviewBoardContext";

export function useKeyboardNavigation() {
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

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      // Ignore if typing in an input
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      switch (event.key) {
        case "ArrowRight": {
          event.preventDefault();
          // Within an open stack, advance to the next item.
          if (activeGroup && canGoToNextPreviewItem) {
            goToNextPreviewItem();
            break;
          }
          // Move to the next preview group on this half-move.
          if (activeGroup && goToNextPreviewGroup()) {
            break;
          }
          // No preview open yet — open the first preview group of this
          // half-move so the next press walks through it.
          if (!activeGroup && previewSequence.length > 0 && goToNextPreviewGroup()) {
            break;
          }
          // At the last preview (or this half-move has none): close any
          // preview and advance the move.
          clearPreviews();
          dispatch({ type: "NEXT_MOVE" });
          break;
        }
        case "ArrowLeft": {
          event.preventDefault();
          if (activeGroup && canGoToPreviousPreviewItem) {
            goToPreviousPreviewItem();
            break;
          }
          if (activeGroup && goToPreviousPreviewGroup()) {
            break;
          }
          if (!activeGroup && previewSequence.length > 0 && goToPreviousPreviewGroup()) {
            break;
          }
          clearPreviews();
          dispatch({ type: "PREV_MOVE" });
          break;
        }
        case "Home":
          event.preventDefault();
          clearPreviews();
          dispatch({ type: "FIRST_MOVE" });
          break;
        case "End":
          event.preventDefault();
          clearPreviews();
          dispatch({ type: "LAST_MOVE" });
          break;
        case " ":
          event.preventDefault();
          dispatch({ type: "TOGGLE_PLAY" });
          break;
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    activeGroup,
    canGoToNextPreviewItem,
    canGoToPreviousPreviewItem,
    clearPreviews,
    dispatch,
    goToNextPreviewGroup,
    goToNextPreviewItem,
    goToPreviousPreviewGroup,
    goToPreviousPreviewItem,
    previewSequence,
  ]);
}
