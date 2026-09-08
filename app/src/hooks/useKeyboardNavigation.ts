"use client";
import { useEffect } from "react";
import { useGame } from "@/context/GameContext";
import { usePreviewBoard } from "@/context/PreviewBoardContext";
import { useGameNavigation } from "./useGameNavigation";

export function useKeyboardNavigation() {
  const { dispatch } = useGame();
  const { clearPreviews } = usePreviewBoard();
  const { goNext, goPrevious } = useGameNavigation();
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable=true], dialog")) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      switch (event.key) {
        case "ArrowRight":
          event.preventDefault();
          if (event.shiftKey) { clearPreviews(); dispatch({ type: "NEXT_MOVE" }); } else goNext();
          break;
        case "ArrowLeft":
          event.preventDefault();
          if (event.shiftKey) { clearPreviews(); dispatch({ type: "PREV_MOVE" }); } else goPrevious();
          break;
        case "Home": event.preventDefault(); clearPreviews(); dispatch({ type: "FIRST_MOVE" }); break;
        case "End": event.preventDefault(); clearPreviews(); dispatch({ type: "LAST_MOVE" }); break;
        case "Escape":
          document.querySelector<HTMLElement>('.lc-passage[aria-pressed="true"]')?.focus({ preventScroll: true });
          clearPreviews();
          break;
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [clearPreviews, dispatch, goNext, goPrevious]);
}
