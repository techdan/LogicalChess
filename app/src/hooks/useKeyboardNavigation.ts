"use client";

import { useEffect } from "react";
import { useGame } from "@/context/GameContext";
import { usePreviewBoard } from "@/context/PreviewBoardContext";
import { useGameNavigation } from "@/hooks/useGameNavigation";

export function useKeyboardNavigation() {
  const { dispatch } = useGame();
  const { clearPreviews } = usePreviewBoard();
  const { goNext, goPrevious } = useGameNavigation();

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
        case "ArrowRight":
          event.preventDefault();
          goNext();
          break;
        case "ArrowLeft":
          event.preventDefault();
          goPrevious();
          break;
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
  }, [clearPreviews, dispatch, goNext, goPrevious]);
}
