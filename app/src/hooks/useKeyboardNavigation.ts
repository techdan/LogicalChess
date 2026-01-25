"use client";

import { useEffect } from "react";
import { useGame } from "@/context/GameContext";

export function useKeyboardNavigation() {
  const { dispatch } = useGame();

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
        case "ArrowLeft":
          event.preventDefault();
          dispatch({ type: "PREV_MOVE" });
          break;
        case "ArrowRight":
          event.preventDefault();
          dispatch({ type: "NEXT_MOVE" });
          break;
        case "Home":
          event.preventDefault();
          dispatch({ type: "FIRST_MOVE" });
          break;
        case "End":
          event.preventDefault();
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
  }, [dispatch]);
}
